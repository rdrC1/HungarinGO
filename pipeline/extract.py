#!/usr/bin/env python3
"""Turn the downloaded érettségi PDFs into HungarinGO task data.

For every exam (subject × level × session) it
  * finds the individual tasks in the feladatlap(ok) by their numbering
    ("1.", "2." … / "Task 1" …) and the exam parts ("I.", "Szövegértés", …),
  * records the exact PDF rectangles of each task (for the "original crop" view),
  * reconstructs formatted text (paragraphs, bold/italic, sup/sub),
  * finds the matching section of the javítási-értékelési útmutató,
  * groups tasks into short lessons,
and writes app/public/data/index.json + app/public/data/exams/<id>.json.

    python3 pipeline/extract.py --raw data/raw --out app/public/data
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import statistics
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

import pymupdf

from hu_keys import history_key
from mat_keys import mat_key

# ---------------------------------------------------------------------------
# PDF line model
# ---------------------------------------------------------------------------

BOLD, ITALIC, SUP, SUB = 1, 2, 4, 8


@dataclass
class Line:
    page: int
    x0: float
    y0: float
    x1: float
    y1: float
    text: str
    runs: list  # [(text, flags)]
    size: float
    bold: bool


@dataclass
class Doc:
    key: str
    path: Path
    pdf: pymupdf.Document
    lines: list[Line] = field(default_factory=list)
    top: dict[int, float] = field(default_factory=dict)  # content top per page
    bottom: dict[int, float] = field(default_factory=dict)  # content bottom per page
    left: float = 50.0
    footer: dict[int, str] = field(default_factory=dict)  # running footer text per page
    skip: set[int] = field(default_factory=set)  # cover / instruction / blank pages


def span_flags(span, line_size: float, baseline: float) -> int:
    f = 0
    fl = span["flags"]
    font = span["font"].lower()
    if fl & 16 or "bold" in font or "black" in font or font.endswith(",b") or "-bd" in font:
        f |= BOLD
    if fl & 2 or "italic" in font or "oblique" in font or font.endswith(",i") or "-it" in font:
        f |= ITALIC
    if span["size"] < line_size * 0.85:
        oy = span["origin"][1]
        if oy < baseline - span["size"] * 0.25:
            f |= SUP
        elif oy > baseline + span["size"] * 0.15:
            f |= SUB
    return f


# ---------------------------------------------------------------------------
# Symbol fonts: PDFs typeset with Symbol / MT Extra / Wingdings put their glyphs in the Private Use Area
# (U+F020-U+F0FF), which no browser font can draw (it shows up as empty boxes). Map them by font.
# ---------------------------------------------------------------------------

_SYMBOL = {  # Adobe Symbol encoding; 0x2D (minus) is set per subject
    0x20: " ", 0x21: "!", 0x26: "&", 0x28: "(", 0x29: ")", 0x2A: "*", 0x2B: "+", 0x2C: ",", 0x2E: ".", 0x2F: "/",
    **{0x30 + i: str(i) for i in range(10)},
    0x3A: ":", 0x3B: ";", 0x3C: "<", 0x3D: "=", 0x3E: ">", 0x3F: "?", 0x40: "≅", 0x44: "Δ", 0x46: "Φ", 0x47: "Γ",
    0x4C: "Λ", 0x50: "Π", 0x53: "Σ", 0x57: "Ω", 0x5B: "[", 0x5D: "]", 0x5E: "⊥", 0x5F: "_",
    0x61: "α", 0x62: "β", 0x63: "χ", 0x64: "δ", 0x65: "ε", 0x66: "φ", 0x67: "γ", 0x68: "η", 0x6C: "λ", 0x6D: "μ",
    0x70: "π", 0x72: "ρ", 0x73: "σ", 0x74: "τ", 0x77: "ω", 0x7B: "{", 0x7C: "|", 0x7D: "}", 0x7E: "∼",
    0xA2: "′", 0xA3: "≤", 0xA5: "∞", 0xAB: "↔", 0xAC: "←", 0xAD: "↑", 0xAE: "→", 0xAF: "↓", 0xB0: "°", 0xB1: "±",
    0xB2: "″", 0xB3: "≥", 0xB4: "×", 0xB5: "∝", 0xB7: "•", 0xB8: "÷", 0xB9: "≠", 0xBA: "≡", 0xBB: "≈", 0xBC: "…",
    0xC6: "∅", 0xC7: "∩", 0xC8: "∪", 0xC9: "⊃", 0xCA: "⊇", 0xCC: "⊂", 0xCD: "⊆", 0xCE: "∈", 0xCF: "∉", 0xD0: "∠",
    0xD6: "√", 0xD7: "·", 0xD8: "¬", 0xD9: "∧", 0xDA: "∨", 0xDB: "⇔", 0xDC: "⇐", 0xDE: "⇒", 0xE5: "∑", 0xF2: "∫",
    # pieces of tall brackets and braces drawn over several lines: on a text line they mean nothing
    **{c: "" for c in (*range(0xE6, 0xF0), *range(0xF3, 0xF5), *range(0xF6, 0xFF))},
}
_MT_EXTRA = {  # MathType's extra symbols: accents and arrows drawn above other glyphs
    0x26: "", 0x29: "", 0x4D: "⋮", 0x53: "∢", 0x61: "↦", 0x72: "", 0x75: "", 0x76: "", 0x7B: "",
}
_WINGDINGS = {0x4C: "☹", 0x76: "•", 0xF3: "↔", 0xFC: "✓"}
_WINGDINGS3 = {0x72: "△"}


def _font_table(font: str) -> dict[int, str] | None:
    f = font.split("+")[-1].lower().replace("-", "").replace(" ", "")
    if f.startswith("symbol"):
        return _SYMBOL
    if f.startswith("mtextra"):
        return _MT_EXTRA
    if f.startswith("wingdings3"):
        return _WINGDINGS3
    if f.startswith("wingdings"):
        return _WINGDINGS
    return None


def map_symbols(text: str, font: str, minus: str) -> str:
    if not any("\ue000" <= ch <= "\uf8ff" for ch in text):
        return text
    table = _font_table(font) or {}
    out = []
    for ch in text:
        cp = ord(ch)
        if 0xF000 <= cp <= 0xF0FF:
            c = cp - 0xF000
            out.append(minus if c == 0x2D and table is _SYMBOL else table.get(c, "") if table else "")
        elif 0xE000 <= cp <= 0xF8FF:
            out.append("")  # unknown private glyph: better nothing than an empty box
        else:
            out.append(ch)
    return "".join(out)


def read_lines(pdf: pymupdf.Document, minus: str = "−") -> list[Line]:
    out: list[Line] = []
    for pno, page in enumerate(pdf):
        d = page.get_text("dict", flags=pymupdf.TEXT_PRESERVE_LIGATURES | pymupdf.TEXT_MEDIABOX_CLIP)
        for block in d["blocks"]:
            if block.get("type") != 0:
                continue
            for ln in block["lines"]:
                spans = [s for s in ln["spans"] if s["text"].strip() or s["text"] == " "]
                if not spans:
                    continue
                if abs(ln["dir"][1]) > 0.3:  # rotated text (margins, stamps)
                    continue
                size = max(s["size"] for s in spans)
                base = statistics.median(s["origin"][1] for s in spans if s["size"] >= size * 0.85)
                runs = []
                for s in spans:
                    t = map_symbols(s["text"], s["font"], minus)
                    if not t:
                        continue
                    fl = span_flags(s, size, base)
                    if runs and runs[-1][1] == fl:
                        runs[-1] = (runs[-1][0] + t, fl)
                    else:
                        runs.append((t, fl))
                text = "".join(r[0] for r in runs)
                if "↦" in text:  # MT Extra stub + Symbol arrow = one "maps to" sign
                    runs = [(re.sub(r"↦\s*→", "↦", r[0]), r[1]) for r in runs]
                    text = "".join(r[0] for r in runs)
                if not text.strip():
                    continue
                x0, y0, x1, y1 = ln["bbox"]
                bold_chars = sum(len(r[0].strip()) for r in runs if r[1] & BOLD)
                out.append(
                    Line(pno, x0, y0, x1, y1, text, runs, size, bold_chars >= max(1, len(text.strip()) * 0.5))
                )
    # merge lines that PyMuPDF split horizontally on the same baseline (e.g. "1." + text)
    out.sort(key=lambda l: (l.page, round(l.y1), l.x0))
    merged: list[Line] = []
    for l in out:
        p = merged[-1] if merged else None
        if p and p.page == l.page and abs(p.y1 - l.y1) < 2.5 and 0 <= l.x0 - p.x1 < 40:
            gap = " " if l.x0 - p.x1 > 1.5 and not p.text.endswith(" ") else ""
            runs = p.runs + ([(gap, p.runs[-1][1])] if gap else []) + l.runs
            merged[-1] = Line(p.page, p.x0, min(p.y0, l.y0), l.x1, max(p.y1, l.y1), p.text + gap + l.text, runs,
                              max(p.size, l.size), p.bold)
        else:
            merged.append(l)
    merged.sort(key=lambda l: (l.page, l.y0, l.x0))
    return merged


def norm(t: str) -> str:
    return re.sub(r"\d+", "#", re.sub(r"\s+", " ", t.strip().lower()))


def find_margins(doc: Doc) -> None:
    """Detect running headers/footers (repeated across pages) and the content box."""
    n = len(doc.pdf)
    cnt: Counter = Counter()
    by_page = defaultdict(list)
    for l in doc.lines:
        by_page[l.page].append(l)
    for p, ls in by_page.items():
        h = doc.pdf[p].rect.height
        keys = {norm(l.text) for l in ls if l.y1 < h * 0.12 or l.y0 > h * 0.88}
        cnt.update(keys)
    repeated = {k for k, c in cnt.items() if c >= max(2, n * 0.4)}
    xs = []
    for p in range(n):
        h = doc.pdf[p].rect.height
        ls = by_page.get(p, [])
        top, bottom = 0.0, h
        foot = []
        for l in ls:
            k = norm(l.text)
            # page numbers only at normal text size (a superscript "2" in a formula is not one)
            is_pageno = l.size >= 8 and re.fullmatch(r"[#/ ]+|#\s*/\s*#|-?\s*#\s*-?", k) is not None
            if k in repeated or is_pageno or re.search(r"írásbeli vizsga|ívásbeli vizsga|név:|osztály:", k):
                if l.y1 < h * 0.12:
                    top = max(top, l.y1 + 1)
                elif l.y0 > h * 0.88:
                    bottom = min(bottom, l.y0 - 1)
                    foot.append(l.text)
        doc.top[p] = top
        doc.bottom[p] = bottom
        doc.footer[p] = " ".join(foot)
        body = [l for l in ls if top <= l.y0 and l.y1 <= bottom]
        if is_skip_page(body, p):
            doc.skip.add(p)
        xs += [l.x0 for l in body]
    if xs:
        xs.sort()
        doc.left = xs[int(len(xs) * 0.05)]


INSTR_RE = re.compile(r"fontos\s+tudnivalók|útmutató\s+a\s+vizsgázók|tisztelt\s+vizsgázó|azonosító\s*jel", re.I)
BLANK_RE = re.compile(r"szándékosan\s+üres|üresen\s+hagyott|oldal\s+üres|page\s+is\s+(?:intentionally\s+)?(?:left\s+)?blank", re.I)


def is_skip_page(body: list[Line], p: int) -> bool:
    """Cover pages, exam instructions ("Fontos tudnivalók") and intentionally blank pages."""
    if not body:
        return True
    head = body[:6]
    if any(INSTR_RE.search(l.text) and (l.bold or l.size >= 14) for l in head):
        return True
    if any(BLANK_RE.search(l.text) for l in body[:4]) and len(body) <= 6:
        return True
    if p == 0 and any(re.search(r"érettségi\s+vizsga", l.text, re.I) and l.size >= 14 for l in body):
        return True
    return False


def body_lines(doc: Doc) -> list[Line]:
    return [
        l for l in doc.lines
        if l.page not in doc.skip and doc.top[l.page] <= l.y0 and l.y1 <= doc.bottom[l.page]
    ]


# ---------------------------------------------------------------------------
# Structure detection
# ---------------------------------------------------------------------------

STOP_RE = re.compile(
    r"maximális\s+pontszám|elért\s+pontszám|javító\s+tanár|egész\s+számra\s+kerekítve|"
    r"szándékosan\s+üres|üresen\s+hagyott|pótlap|fontos\s+tudnivalók|"
    r"programba\s+beírt|a\s+feladatlap\s+(?:végén|vége)|^\s*vége\s*$|"
    # score tables whose header is split over two lines: "pontszám" / "maximális  elért"
    r"^\s*pontszám\s*$|^\s*maximális\s+elért\s*$|^\s*elért\s+pontszám",
    re.I,
)

PART_PATTERNS = {
    "angol": [
        (r"^\s*(?:[IV]+\.\s*)?olvasott\s+sz[öo]veg[ée]rt[ée]s", "Olvasott szövegértés"),
        (r"^\s*(?:[IV]+\.\s*)?nyelvhelyess[ée]g", "Nyelvhelyesség"),
        (r"^\s*(?:[IV]+\.\s*)?hallott\s+sz[öo]veg[ée]rt[ée]s", "Hallott szövegértés"),
        (r"^\s*(?:[IV]+\.\s*)?[íi]r[áa]sk[ée]szs[ée]g", "Íráskészség"),
    ],
    "magyar": [
        (r"^\s*(?:I\.\s*)?sz[öo]veg[ée]rt[ée]s", "I. Szövegértés"),
        (r"^\s*(?:II\.\s*)?sz[öo]vegalkot[áa]s", "II. Szövegalkotás"),
    ],
    "tort": [
        (r"^\s*I\.\s*$|^\s*I\.\s+r[ée]sz|r[öo]vid\s+v[áa]laszt\s+ig[ée]nyl[őo]", "I. rész"),
        (r"^\s*II\.\s*$|^\s*II\.\s+r[ée]sz|sz[öo]veges,?\s+kifejtend[őo]|esszé", "II. rész"),
    ],
    "mat": [
        (r"^\s*I\.\s*$|^\s*I\.\s+r[ée]sz", "I. rész"),
        (r"^\s*II\.?\s*/?\s*A\.?\s*$|^\s*II\.?\s*A\.?\s+r[ée]sz", "II. A rész"),
        (r"^\s*II\.?\s*/?\s*B\.?\s*$|^\s*II\.?\s*B\.?\s+r[ée]sz", "II. B rész"),
        (r"^\s*II\.\s*$|^\s*II\.\s+r[ée]sz", "II. rész"),
    ],
}

TASK_RE = {
    "angol": re.compile(r"^\s*(?:task|feladat)\s*(\d{1,2})\b\.?", re.I),
    "default": re.compile(r"^\s*(\d{1,2})\s*\.(?=\s|$|\s*[a-z]\))"),
}


def find_parts(subject: str, lines: list[Line], left: float) -> list[tuple[int, str]]:
    """Return [(line_index, part_label)] for part headings, in order, first occurrence each."""
    pats = PART_PATTERNS.get(subject, [])
    out: list[tuple[int, str]] = []
    used = set()
    for i, l in enumerate(lines):
        t = l.text.strip()
        if len(t) > 60:
            continue
        for rx, label in pats:
            if label in used:
                continue
            if re.search(rx, t, re.I) and (l.bold or l.size >= 12.5 or t.isupper()):
                # an earlier part (by order in the list) can't appear after a later one
                out.append((i, label))
                used.add(label)
                break
    return out


def longest_chain(cands: list[tuple[int, int]], gap: bool = False,
                  prefer: set[int] | None = None) -> list[tuple[int, int]]:
    """cands: [(line_index, number)] in document order. Longest run with number += 1
    (gap: one number may be missing, e.g. a task number drawn as a picture).
    prefer: line indices (headings) that win a tie against e.g. numbered table rows."""
    best: list[list[tuple[int, int]]] = []
    score = (lambda ch: sum(1 for i, _ in ch if i in prefer)) if prefer else (lambda ch: 0)
    for c in cands:
        chain = [c]
        for prev in best:
            if not (c[1] - prev[-1][1] == 1 or (gap and c[1] - prev[-1][1] == 2)):
                continue
            if len(prev) + 1 > len(chain) or (len(prev) + 1 == len(chain) and score(prev) > score(chain[:-1])):
                chain = prev + [c]
        best.append(chain)
    return max(best, key=len) if best else []


# The history marking guide opens with numbered general instructions ("1. A feladatválasztás",
# "2. A feladatok értékelése, pontozása", …). They would otherwise be taken for solutions 1–4.
GENERAL_HEAD = re.compile(
    r"^\s*\d\.\s*A\s+(?:feladatválasztás|feladatok\s+értékelése|szöveges\s+feladatok\s+(?:terjedelme|pontszám))", re.I)


def find_tasks(subject: str, lines: list[Line], left: float, lo: int, hi: int,
               tight: bool = False) -> list[tuple[int, int]]:
    rx = TASK_RE.get(subject, TASK_RE["default"])
    cands, bold = [], []
    for i in range(lo, hi):
        l = lines[i]
        m = rx.match(l.text)
        if not m or GENERAL_HEAD.match(l.text):
            continue
        # tight: task numbers sit on the margin (indented "1." lists inside a task don't count)
        if l.x0 > left + (20 if tight else 45):
            continue
        if tight and re.match(r"^\s*\d{1,2}\.\s*[–—-]\s", l.text):
            continue  # numbered interview / text paragraphs ("1. – A himnusznak …")
        n = int(m.group(1))
        cands.append((i, n))
        first_bold = bool(l.runs and l.runs[0][1] & BOLD and l.runs[0][0].strip())
        if first_bold or l.bold:
            bold.append((i, n))
    # numbers flush with the margin beat numbered table rows (which sit a few points further in)
    flush = {i for i, _ in cands if lines[i].x0 <= left + 3}
    chain = longest_chain(bold, prefer=flush)
    alt = longest_chain(cands, prefer=flush)
    if tight:
        # sectioned exams: the bold 1..n chain of instructions, unless it is missing its start
        if not (len(chain) >= 2 and chain[0][1] == 1) and len(alt) > len(chain):
            chain = alt
        if chain and chain[0][1] != 1:
            g = longest_chain(cands, gap=True)
            if g and g[0][1] == 1 and len(g) >= len(chain):
                chain = g
    elif len(chain) < 2 or len(alt) >= len(chain) * 2:
        chain = alt
    if tight and chain:
        # a numbered reading text comes before the tasks: take the last "n." before task n+1
        fixed = []
        for k, (i, n) in enumerate(chain):
            stop = chain[k + 1][0] if k + 1 < len(chain) else hi
            later = [c for c in cands if c[1] == n and i <= c[0] < stop and (c in bold) == ((i, n) in bold)]
            fixed.append(later[-1] if later else (i, n))
        chain = fixed
    return chain


# ---------------------------------------------------------------------------
# Text reconstruction
# ---------------------------------------------------------------------------

DOTS_RE = re.compile(r"(?:[.…_]\s?){5,}")
BULLETS = re.compile(r"^\s*(?:[a-h]\)|[–•\-]|\d{1,2}\.|[A-H]\)|\(\d\))\s")


def clean(t: str) -> str:
    t = t.replace("­", "").replace("ﬁ", "fi").replace("ﬂ", "fl")
    t = DOTS_RE.sub("……… ", t)
    return t


def lines_to_blocks(ls: list[Line], right: float, strip_number=None) -> list[dict]:
    blocks: list[dict] = []
    prev: Line | None = None
    cur: list = []
    width = max(1.0, right - min((l.x0 for l in ls), default=0))

    def push(t: str, f: int):
        t = clean(t)
        if not t:
            return
        if cur and isinstance(cur[-1], list) and cur[-1][1] == f:
            cur[-1][0] += t
        elif cur and isinstance(cur[-1], str) and f == 0:
            cur[-1] += t
        else:
            cur.append(t if f == 0 else [t, f])

    def flush(kind="p"):
        nonlocal cur
        # trim whitespace at edges
        if cur:
            if isinstance(cur[0], str):
                cur[0] = cur[0].lstrip()
            else:
                cur[0][0] = cur[0][0].lstrip()
            if isinstance(cur[-1], str):
                cur[-1] = cur[-1].rstrip()
            else:
                cur[-1][0] = cur[-1][0].rstrip()
            cur = [c for c in cur if (c if isinstance(c, str) else c[0])]
        if cur:
            blocks.append({"t": kind, "r": [c if isinstance(c, str) else (c[0], c[1]) for c in cur]})
        cur = []

    for idx, l in enumerate(ls):
        txt = l.text.strip()
        if not txt or re.fullmatch(r"[.…_\s]+", txt):
            continue  # answer lines
        runs = list(l.runs)
        if strip_number is not None and idx == 0:
            first = runs[0][0]
            new = strip_number.sub("", first, count=1)
            runs[0] = (new, runs[0][1])
        new_para = True
        if prev is not None and cur:
            gap = l.y0 - prev.y1
            same_page = l.page == prev.page
            short_prev = prev.x1 < right - width * 0.18
            new_para = (
                not same_page
                and False
                or gap > max(prev.size, l.size) * 0.7
                or short_prev
                or bool(BULLETS.match(l.text))
                or abs(l.x0 - prev.x0) > 30 and l.x0 > prev.x0 + 30
            )
            if not same_page and not short_prev and gap < 0:
                new_para = False
        if new_para:
            flush()
        else:
            # join with previous line: hyphenation or space
            last = cur[-1] if cur else ""
            lt = last if isinstance(last, str) else last[0]
            if lt.endswith("-") and len(lt) > 1 and lt[-2].isalpha() and runs[0][0][:1].islower():
                if isinstance(last, str):
                    cur[-1] = lt[:-1]
                else:
                    last[0] = lt[:-1]
            elif not lt.endswith(" "):
                push(" ", 0)
        for t, f in runs:
            push(t, f)
        prev = l
    flush()
    # convert tuples to lists for JSON and drop formatting on whitespace-only runs
    for b in blocks:
        b["r"] = [r if isinstance(r, str) else ([r[0], r[1]] if r[0].strip() else r[0]) for r in b["r"]]
    return blocks


ODD = re.compile(r"[^\w\s.,;:!?()\[\]{}\"'„”“’‘«»<>=+\-–—−*/\\%°^|&#@$€§~…·×÷±≤≥≠≈√∞∑∫πΔαβγλμσφωΩ²³½¼¾⁄→←↔⇒⇔∈∉⊂⊆∪∩∅ℝℕℤℚ°′″•↦∢⋮✓△∼≅¬∧∨⇔⇒⇐≡∉⊃⊇⊥∝ΣΦΓΛΠεηρτχδ↑↓←]")


PTS_ONLY = re.compile(r"^(?:[a-h]\)\s*)?\d+\s*pont$|^Ö\.:.*$|^[a-h]\)$|^[IVX]{1,4}\.$")
# a lone exponent, index, numerator or operator: what a stacked formula leaves behind on its own line
_TOK = r"[\w+−\-=<>≤≥()·∙π∫∑√,.]{1,4}"
STACK_PIECE = re.compile(rf"^{_TOK}(?:\s+{_TOK}){{0,3}}$")


def _btext(b: dict) -> str:
    return "".join(r if isinstance(r, str) else r[0] for r in b["r"])


def mend_point_cells(blocks: list[dict]) -> list[dict]:
    """In marking-guide tables the points column ("2 pont") is read between two halves of a sentence:
    "…fut az öt nap" / "2 pont" / "alatt." -> join the sentence and put the points after it."""
    out = list(blocks)
    i = 1
    while i + 1 < len(out):
        prev, mid, nxt = out[i - 1], out[i], out[i + 1]
        pt, nt = _btext(prev).rstrip(), _btext(nxt).lstrip()
        if (
            re.fullmatch(r"\d+(?:-\d+)? pont", _btext(mid).strip())
            and pt and nt and pt[-1] not in ".!?:;)"
            and (nt[:1].islower() or nt[:1] == "(")
            and not re.match(r"\d+ pont", nt)
        ):
            runs = list(prev["r"])
            last = runs[-1]
            lt = last if isinstance(last, str) else last[0]
            hyph = lt.rstrip().endswith("-") and nt[:1].islower() and len(lt.rstrip()) > 1 and lt.rstrip()[-2].isalpha()
            lt = lt.rstrip()[:-1] if hyph else lt.rstrip() + " "
            runs[-1] = lt if isinstance(last, str) else [lt, last[1]]
            first = nxt["r"][0]
            ft = (first if isinstance(first, str) else first[0]).lstrip()
            runs += [ft if isinstance(first, str) else [ft, first[1]]] + list(nxt["r"][1:])
            merged: list = []
            for r in runs:
                if merged and isinstance(r, str) and isinstance(merged[-1], str):
                    merged[-1] += r
                else:
                    merged.append(r)
            out[i - 1 : i + 2] = [{**prev, "r": merged}, mid]
            continue
        i += 1
    return out


def garbled(blocks: list[dict], math: bool = False) -> bool:
    text = "".join((r if isinstance(r, str) else r[0]) for b in blocks for r in b["r"])
    if len(text) < 15:
        return True
    odd = len(ODD.findall(text))
    if odd / max(1, len(text)) > 0.02 or "�" in text:
        return True
    if math:
        lines = ["".join((r if isinstance(r, str) else r[0]) for r in b["r"]).strip() for b in blocks]
        pieces = [
            t
            for t in lines
            if not PTS_ONLY.match(t)
            and (
                STACK_PIECE.match(t) and ("=" not in t or not re.search(r"\w", t))  # "n n", "5 6", "= −"
                or re.search(r"[!?.:]\s+\d{1,2}$", t)  # a lone exponent or root index after the sentence
            )
        ]
        if pieces:
            return True
        # marking-guide tables: a points cell followed by text from the next column ("2 pont 1 rossz válasz…")
        if any(re.match(r"\d+(?:-\d+)? pont (?!jár|adható|nem |is |csak |helyett)\S", t) for t in lines):
            return True
        # …or a points cell glued to the end of a sentence that continues on the next line
        for a, b in zip(lines, lines[1:]):
            if (
                re.search(r"\S \d+ pont$", a)
                and not a.startswith("Összesen")
                and not PTS_ONLY.match(a)
                and b[:1].islower()
                and not re.match(r"[a-h]\)", b)
            ):
                return True
        # …or inside a line, between words of two columns ("relatív 2 pont prím", "esetén 1 pont 1458")
        if any(
            re.search(r"\w \d+ pont (?!jár|adható|adjunk|kapjon|nem |is |csak |helyett|levon|az? |\()[\w(]", t)
            or re.match(r"\d+ pont, \w", t)
            for t in lines
        ):
            return True
        # a lone "= …" line: the other half of a stacked formula
        if any(re.fullmatch(r"=\s*\S{1,8}", t) for t in lines):
            return True
        # a root index left in front of its radicand: "( 3 729000 =)"
        if any(re.search(r"(?:^|[(=]) ?\d \d{3,}", t) for t in lines):
            return True
    return False


# ---------------------------------------------------------------------------
# Regions
# ---------------------------------------------------------------------------


def region_rects(doc: Doc, start: Line, end: Line | None, stop_after: list[Line],
                 last_page: int | None = None) -> list[dict]:
    """Rectangles from `start` (inclusive) to `end` (exclusive), page by page.
    With last_page and no end: up to the end of that page's content."""
    forced_last = last_page
    last_page = end.page if end else start.page
    # if no explicit end, go until a STOP marker or end of document
    stop_line = None
    if end is None and forced_last is not None:
        last_page = forced_last
        for l in stop_after:
            if (l.page, l.y0) > (start.page, start.y0) and l.page <= forced_last and STOP_RE.search(l.text):
                stop_line = l
                last_page = l.page
                break
    elif end is None:
        for l in stop_after:
            if (l.page, l.y0) > (start.page, start.y0) and STOP_RE.search(l.text):
                stop_line = l
                break
        last_page = stop_line.page if stop_line else len(doc.pdf) - 1
    rects = []
    for p in range(start.page, last_page + 1):
        if p in doc.skip and p != start.page:
            continue
        page = doc.pdf[p]
        W = page.rect.width
        y0 = start.y0 - 4 if p == start.page else doc.top[p]
        if end is not None and p == end.page:
            y1 = end.y0 - 3
        elif stop_line is not None and p == stop_line.page:
            y1 = stop_line.y0 - 3
        else:
            # last line / drawing on the page within the content box
            ys = [l.y1 for l in doc.lines if l.page == p and doc.top[p] <= l.y0 and l.y1 <= doc.bottom[p]]
            try:
                ys += [d["rect"].y1 for d in page.get_drawings() if d["rect"].y1 <= doc.bottom[p] and d["rect"].y0 >= doc.top[p]]
            except Exception:
                pass
            y1 = (max(ys) + 4) if ys else doc.bottom[p]
        # skip pages that are basically just a stop marker / blank
        body = [l for l in doc.lines if l.page == p and y0 <= l.y0 and l.y1 <= y1]
        if p != start.page and (not body or any(STOP_RE.search(l.text) for l in body[:2])):
            if body:  # a score table / end marker opens the page: the task is over
                break
            continue
        if y1 - y0 < 8:
            continue
        rects.append({"d": doc.key, "p": p, "r": [round(max(0, doc.left - 14), 1), round(y0, 1), round(W - max(0, doc.left - 14), 1), round(y1, 1)]})
    return rects


def lines_in(doc: Doc, rects: list[dict]) -> list[Line]:
    out = []
    for r in rects:
        x0, y0, x1, y1 = r["r"]
        out += [l for l in doc.lines if l.page == r["p"] and l.y0 >= y0 - 1 and l.y1 <= y1 + 1 and doc.top[l.page] <= l.y0 and l.y1 <= doc.bottom[l.page]]
    return out


def has_figure(doc: Doc, rects: list[dict]) -> bool:
    for r in rects:
        page = doc.pdf[r["p"]]
        rect = pymupdf.Rect(r["r"])
        for img in page.get_image_info():
            b = pymupdf.Rect(img["bbox"])
            if b.intersects(rect) and b.width * b.height > 2500:
                return True
        try:
            paths = [d for d in page.get_drawings() if pymupdf.Rect(d["rect"]).intersects(rect)]
        except Exception:
            paths = []
        curvy = sum(1 for d in paths for it in d["items"] if it[0] in ("c", "qu"))
        if curvy > 3 or len(paths) > 60:
            return True
    return False


# ---------------------------------------------------------------------------
# Segmenting a document into (part, number) -> lines/rects
# ---------------------------------------------------------------------------


@dataclass
class Seg:
    part: str
    n: int
    label: str
    head: Line
    rects: list
    lines: list
    doc: Doc
    sec: int = 0  # section ordinal in the exam (ids, ordering)
    nsec: int = -1  # ordinal among numbered sections (solution matching)
    ek: int = -1  # essay ordinal (solution matching)
    title: str | None = None


SEC_CAPS = re.compile(r"SZÖVEGALKOTÁS|ALKOTÁSA|ÉRVELÉS|ÉRTELMEZ|SZÖVEGÉRTÉS|FELADATSOR|FELADATLAP|TÉMAKIFEJTŐ|ESSZÉ")
NAMED_FULL = re.compile(  # a whole bold line naming a section, wherever it is on the page
    r"^\s*(?:érvelés|gyakorlati\s+szövegalkotás|műértelmező\s+szövegalkotás(?::.*)?|műértelmező\s+szöveg\s+alkotása.*|"
    r"témakifejtő\s+dolgozat.*|reflektáló\s+szöveg\s+alkotása.*|irodalmi\s+feladatlap|szövegértési-nyelvi\s+feladat(?:lap|sor))\s*$",
    re.I)
ESSAY_SOL = re.compile(r"feladatspecifikus|értékelési\s+szempont|szövegalkotás|érvelés|műértelmez", re.I)


UNDERS = re.compile(r"^[\s_.…]{15,}$")
CHOICE_RE = re.compile(r"\bvagy\b", re.I)
ESSAY_HEAD = re.compile(r"szövegalkotás|szöveg\s+alkotása|érvelés|értelmez|esszé|dolgozat|elemzés|összehasonlító", re.I)


def writing_pages(doc: Doc, lines: list[Line]) -> set[int]:
    """Lined answer pages of the essays ("FIGYELEM – csak egyet kell megoldania" + ____ lines)."""
    by = defaultdict(list)
    for l in lines:
        by[l.page].append(l)
    out = set()
    for p, ls in by.items():
        if any(TASK_RE["default"].match(l.text) and l.x0 <= doc.left + 12 and not UNDERS.match(l.text) for l in ls):
            continue
        u = sum(1 for l in ls if UNDERS.match(l.text))
        opens = FIGYELEM.match(ls[0].text) or UNDERS.match(ls[0].text)
        if opens and u >= 15 and u >= 0.5 * len(ls):
            out.add(p)
    return out


FIGYELEM = re.compile(r"^\s*FIGYELEM\s*!?\s*$")


SEC_KEY = re.compile(r"feladatsor|feladatlap|szövegalkotás|szöveg\s+alkotása|műértelmez|^érvelés$|esszé|dolgozat", re.I)


def section_heads(lines: list[Line], doc: Doc) -> dict[int, str]:
    """Section headings -> title: big bold lines at the left margin or centred ("Irodalmi feladatlap",
    "Érvelés"), capitalised essay headings ("MŰÉRTELMEZŐ SZÖVEGALKOTÁS: …", also over two lines), and
    bold section names opening a page ("Szövegértési és nyelvi-irodalmi műveltségi feladatsor")."""
    left = doc.left
    first_on_page = {}
    for i, l in enumerate(lines):
        first_on_page.setdefault(l.page, i)
    heads: dict[int, str] = {}
    prev = None
    for i, l in enumerate(lines):
        t = l.text.strip()
        if not l.bold or not (4 <= len(t) <= 90):
            continue
        if TASK_RE["default"].match(t) or re.fullmatch(r"vagy", t, re.I) or not re.search(r"[^\W\d_]{3}", t):
            continue
        if re.search(r"[!?]\s*$", t):
            continue
        w = doc.pdf[l.page].rect.width
        at_left = l.x0 <= left + 12
        centred = l.x0 > left + 20 and abs((l.x0 + l.x1) / 2 - w / 2) < 30
        caps = t.upper() == t and len(t) > 10 and SEC_CAPS.search(t)
        named = (at_left and NAMED_FULL.match(t)) or (at_left and first_on_page.get(l.page) == i and len(t) <= 70 and not re.search(r"[!?.:]\s*$", t)
                 and SEC_KEY.search(t))
        if (at_left and (l.size >= 13.5 or caps)) or (centred and (caps or SEC_KEY.search(t))) or named:
            if prev is not None and lines[prev].page == l.page and 0 <= l.y0 - lines[prev].y1 < 12 and i == prev + 1:
                heads[prev] = heads[prev].rstrip() + " " + t  # heading broken over two lines
                prev = i
                continue
            heads[i] = t
            prev = i
    return heads


ESSAY_KEYS = {  # keyword -> weight; the specific kinds count more than the generic "műértelmező"
    "érvelés": 2, "gyakorlati": 2, "egy mű": 2, "egy adott mű": 2, "összehasonlító": 2, "témakifejtő": 2,
    "reflektáló": 2, "műértelmező": 1,
}
GENERIC_SOL = re.compile(r"elvei|általános|feladatok\s+értékelés|melléklet|^a\s+műértelmező\s+szövegalkotási\s+feladatok", re.I)
SPECIFIC_SOL = re.compile(r"feladatspecifikus|értékelési\s+szempont", re.I)


def essay_keys(title: str | None) -> set[str]:
    t = (title or "").lower()
    keys = {k for k in ESSAY_KEYS if k in t}
    if "egy adott mű" in keys:
        keys = (keys - {"egy adott mű"}) | {"egy mű"}
    return keys


def merge_essay_sols(sols: list[Seg]) -> list[Seg]:
    """In the útmutató an essay's guide is its heading section plus the "Feladatspecifikus értékelési
    szempontok" section after it (or the same heading twice): join them into one solution segment."""
    out: list[Seg] = []
    for s in sols:
        prev = out[-1] if out else None
        if prev is not None and s.ek >= 0 and prev.ek >= 0 and not GENERIC_SOL.search(prev.title or "") and (
                SPECIFIC_SOL.search(s.title or "") or essay_keys(s.title) == essay_keys(prev.title)):
            out[-1] = Seg(prev.part, prev.n, prev.label, prev.head, prev.rects + s.rects, prev.lines + s.lines,
                          prev.doc, prev.sec, prev.nsec, prev.ek, prev.title)
            continue
        out.append(s)
    return out


def match_essay(seg: Seg, sols: list[Seg]) -> Seg | None:
    want = essay_keys(seg.title)
    best, score = None, 0
    for s in sols:
        if GENERIC_SOL.search(s.title or ""):
            continue
        have = essay_keys(s.title)
        sc = sum(ESSAY_KEYS[k] for k in want & have) - 2 * len({k for k in have - want if ESSAY_KEYS[k] > 1})
        if sc > score:
            best, score = s, sc
    return best


def essay_points(seg: Seg, sol: Seg | None, groups: list[tuple[set, int]]) -> int | None:
    if sol:
        m = re.search(r"(\d{1,2})\s*pont", sol.title or "")
        if m and int(m.group(1)) >= 10:
            return int(m.group(1))
    want = essay_keys(seg.title)
    spec = {k for k in want if ESSAY_KEYS[k] > 1} - {"egy mű", "összehasonlító", "témakifejtő"}
    for keys, tot in groups:  # a group naming this essay kind ("érvelés", "reflektáló")
        if spec & keys:
            return tot
    if "műértelmező" in want or not spec:
        for keys, tot in groups:
            if "műértelmező" in keys and not ({"érvelés", "gyakorlati", "reflektáló"} & keys - want):
                return tot
    return None


def exam_points(subject: str, graded: list[dict]) -> int | None:
    """Total of an exam. Hungarian essays are alternatives (you write one of each kind)."""
    if subject not in SECTIONED:
        return sum(t.get("pts") or 0 for t in graded) or None
    total, fam = 0, {}
    for t in graded:
        if t.get("n") != "Szövegalkotás":
            total += t.get("pts") or 0
            continue
        k = essay_keys(t.get("title"))
        f = "I" if k & {"érvelés", "gyakorlati"} else ("R" if "reflektáló" in k else "M")
        fam[f] = max(fam.get(f, 0), t.get("pts") or 0)
    return (total + sum(fam.values())) or None


def sentence_case(t: str) -> str:
    t = re.sub(r"\s+", " ", t.strip())
    return t[:1] + t[1:].lower() if t.upper() == t else t


def segment_sections(subject: str, doc: Doc) -> tuple[list[Seg], list[Seg]]:
    """Exams made of sections that restart their numbering (Hungarian): split by part (footer) and
    section headings; numbered tasks inside a section, or the whole section as one essay task."""
    lines = body_lines(doc)
    doc.skip |= writing_pages(doc, lines)
    big = Counter(l.page for l in lines if l.size >= 18 and re.search(r"[^\W\d_]{2}", l.text))
    tot = Counter(l.page for l in lines)
    doc.skip |= {p for p in tot if big[p] >= 0.4 * tot[p]}  # cover pages (part covers too)
    lines = body_lines(doc)
    # "FIGYELEM – a feladatok közül csak egyet kell megoldania" below the last essay prompt on a page:
    # keep that line as a boundary, drop the answer-sheet header under it
    cut = set()
    for i, l in enumerate(lines):
        if FIGYELEM.match(l.text) and sum(1 for m in lines[i + 1:i + 9] if UNDERS.match(m.text)) >= 3:
            cut |= {j for j in range(i + 1, len(lines)) if lines[j].page == l.page}
    lines = [l for j, l in enumerate(lines) if j not in cut]
    figy = {i for i, l in enumerate(lines) if FIGYELEM.match(l.text) and (i + 1 == len(lines) or lines[i + 1].page != l.page)}
    labels = page_parts(subject, doc, lines)
    if not any(re.search(r"\b(I{1,2})\.\s*összetevő|irodalom\s+(I{1,2})\.", f) for f in doc.footer.values()):
        labels = {}  # no part footer (emelt): the section headings alone name the sections
    heads = section_heads(lines, doc)
    starts = [0] + [
        i for i in range(1, len(lines))
        if i in heads or i in figy or labels.get(lines[i].page) != labels.get(lines[i - 1].page)
    ]
    segs: list[Seg] = []
    sources: list[Seg] = []
    sec = nsec = ek = 0
    cur_head = ""
    for k, lo in enumerate(starts):
        hi = starts[k + 1] if k + 1 < len(starts) else len(lines)
        if hi - lo < 2 or lo in figy:
            continue
        part = labels.get(lines[lo].page, "")
        head = sentence_case(heads[lo]) if lo in heads else ""
        if head and not part:
            cur_head = head
        label = f"{part} – {head}" if part and head else (part or head or cur_head)
        if head and CHOICE_RE.search(head):
            continue  # "Érvelés vagy Gyakorlati szövegalkotás": a title over the options that follow
        essay = bool(head) and bool(ESSAY_HEAD.search(head))
        chain = [] if essay else find_tasks(subject, lines, doc.left, lo, hi, tight=True)
        if chain:
            first_i = chain[0][0]
            pre = [l for l in lines[lo + (1 if head else 0): first_i] if not STOP_RE.search(l.text)]
            if len(pre) >= 12:
                rects = region_rects(doc, pre[0], lines[first_i], lines)
                sources.append(Seg(label, 0, "Forrásszöveg", pre[0], rects, lines_in(doc, rects), doc, sec, nsec))
            for j, (i, n) in enumerate(chain):
                nxt = lines[chain[j + 1][0]] if j + 1 < len(chain) else (lines[hi] if hi < len(lines) else None)
                rects = region_rects(doc, lines[i], nxt, lines)
                segs.append(Seg(label, n, f"{n}.", lines[i], rects, lines_in(doc, rects), doc, sec, nsec))
            nsec += 1
            sec += 1
        elif head and hi - lo >= 3:
            nxt = lines[hi] if hi < len(lines) else None
            rects = region_rects(doc, lines[lo], nxt, lines)
            segs.append(Seg(label, 100 + ek, "Szövegalkotás", lines[lo], rects, lines_in(doc, rects), doc, sec,
                            -1, ek, head))
            ek += 1
            sec += 1
    return segs, sources


# Subjects whose task numbers run on across the exam parts (maths 1–18, history 1–…)
SECTIONED = {"magyar"}
CONTINUOUS = {"mat", "tort"}


def page_parts(subject: str, doc: Doc, lines: list[Line]) -> dict[int, str]:
    """Part label per page: from the running footer ("I. összetevő" / "II. összetevő"),
    refined by the big "A" / "B" headings of maths part II, else from part headings."""
    out: dict[int, str] = {}
    roman = {}
    for p, f in doc.footer.items():
        m = re.search(r"\b(I{1,2})\.\s*összetevő|irodalom\s+(I{1,2})\.", f)
        if m:
            roman[p] = m.group(1) or m.group(2)
    sub = None
    heads = {}
    for l in lines:
        t = l.text.strip()
        if t in ("A", "B") and l.bold and l.size >= 15:
            heads.setdefault(l.page, t)
    if roman:
        for p in range(len(doc.pdf)):
            r = roman.get(p)
            if r is None:
                continue
            if r == "I":
                sub = None
            elif p in heads:
                sub = heads[p]
            out[p] = f"{r}. {sub} rész" if (r == "II" and sub) else f"{r}. rész"
        return out
    # no footer hint: last part heading seen before each page
    cur = ""
    parts = dict(find_parts(subject, lines, doc.left))
    by_line = {i: lab for i, lab in parts.items()}
    for i, l in enumerate(lines):
        cur = by_line.get(i, cur)
        out.setdefault(l.page, cur)
    return out


def segment(subject: str, doc: Doc, part_hint: str | None = None) -> tuple[list[Seg], list[Seg]]:
    """Returns (task segments, reading/source segments that precede a part's first task)."""
    lines = body_lines(doc)
    if subject in SECTIONED:
        return segment_sections(subject, doc)
    if subject == "angol":
        return segment_english(doc)
    if subject in CONTINUOUS:
        chain = find_tasks(subject, lines, doc.left, 0, len(lines))
        labels = page_parts(subject, doc, lines)
        # a task's part is the part of the page its heading is on; lines from find_parts can
        # also start mid-page, so use the heading line itself when a part heading precedes it
        segs = []
        for k, (i, n) in enumerate(chain):
            nxt = lines[chain[k + 1][0]] if k + 1 < len(chain) else None
            own = labels.get(lines[i].page, "")
            if nxt is not None and labels.get(nxt.page, "") != own:
                # next task is in another part: end on the last content page of this part, and
                # don't run into the next part's cover / heading
                last = max((l for l in lines if labels.get(l.page, "") == own and l.page < nxt.page),
                           key=lambda l: (l.page, l.y1), default=None)
                rects = region_rects(doc, lines[i], None, lines, last_page=last.page if last else lines[i].page)
            else:
                rects = region_rects(doc, lines[i], nxt, lines)
            segs.append(Seg(labels.get(lines[i].page, ""), n, f"{n}.", lines[i], rects, lines_in(doc, rects), doc))
        return segs, []
    parts = find_parts(subject, lines, doc.left)
    if not parts:
        parts = [(0, part_hint or "")]
    elif parts[0][0] > 0 and part_hint and not any(p[1] == part_hint for p in parts):
        parts = [(0, part_hint)] + parts
    bounds = [(p[0], parts[k + 1][0] if k + 1 < len(parts) else len(lines), p[1]) for k, p in enumerate(parts)]
    segs: list[Seg] = []
    sources: list[Seg] = []
    for lo, hi, label in bounds:
        chain = find_tasks(subject, lines, doc.left, lo, hi)
        if not chain:
            continue
        # text before the first task inside the part (instructions / reading text)
        first_i = chain[0][0]
        pre = [l for l in lines[lo + 1 : first_i] if not STOP_RE.search(l.text)]
        if len(pre) >= 12 and subject in ("magyar",):
            start = pre[0]
            rects = region_rects(doc, start, lines[first_i], lines)
            sources.append(Seg(label, 0, "Forrásszöveg", start, rects, lines_in(doc, rects), doc))
        for k, (i, n) in enumerate(chain):
            nxt = lines[chain[k + 1][0]] if k + 1 < len(chain) else (lines[hi] if hi < len(lines) else None)
            rects = region_rects(doc, lines[i], nxt, lines)
            label_txt = f"Task {n}" if subject == "angol" else f"{n}."
            segs.append(Seg(label, n, label_txt, lines[i], rects, lines_in(doc, rects), doc))
    return segs, sources


# ---------------------------------------------------------------------------
# Exams
# ---------------------------------------------------------------------------

DOC_TITLES = {"fl": "Feladatlap", "ut": "Javítási-értékelési útmutató", "ff": "Forrásfájl", "mf": "Melléklet"}
PTS_RE = re.compile(r"(?<![\d,])(\d{1,2})\s*pont\b", re.I)
TOTAL_RE = re.compile(r"(?:összesen|ö\.)\s*:?\s*(\d{1,3})\s*pont", re.I)


ADHATO = re.compile(r"^\s*(?:összesen\s+)?adható:?\s*(?:összesen\s*:?\s*)?(\d{1,2})\s*[,;]", re.I)
ADHATO_TOT = re.compile(r"összesen\s+adható:?\s*(\d{1,2})\s*[,;]|adható\s+összesen:?\s*(\d{1,2})\s*[,;]", re.I)


def adhato_points(sol_lines: list[Line]) -> int | None:
    """Hungarian guides: "Adható 4, 3, 2, 1, 0 pont." per (sub)task; "összesen adható 6, …" wins."""
    tot = [int(m.group(1) or m.group(2)) for l in sol_lines if (m := ADHATO_TOT.search(l.text))]
    if tot:
        return max(tot)
    each = [int(m.group(1)) for l in sol_lines if (m := ADHATO.match(l.text)) and "példa" not in l.text.lower()]
    return sum(each) or None


CRIT_RE = re.compile(r"adható\s+összesen\s*:?\s*(\d{1,2})\s*pont|^\s*(\d{1,2})\s*[–-]\s*0\s*pont", re.I)


def essay_point_groups(docs: list[Doc]) -> list[tuple[set, int]]:
    """Runs of essay criteria in the guides ("Tartalmi minőség – adható összesen 25 pont", "4–0 pont" …)
    with the essay kinds named just before them: [(keys, total)]."""
    out = []
    for d in docs:
        ls = [l for l in d.lines if d.top[l.page] <= l.y0 and l.y1 <= d.bottom[l.page]]
        hits = [(i, int(m.group(1) or m.group(2))) for i, l in enumerate(ls)
                if (m := CRIT_RE.search(l.text)) and "rendezett" not in l.text.lower()]
        groups: list[list] = []
        for i, v in hits:
            if groups and i - groups[-1][-1][0] <= 45:
                groups[-1].append((i, v))
            else:
                groups.append([(i, v)])
        for g in groups:
            if len(g) < 2:
                continue
            # the essay kind named closest before (or in) the group's first line
            near, dist = None, 10**9
            for j in range(g[0][0], max(-1, g[0][0] - 80), -1):
                ks = essay_keys(ls[j].text)
                if ks:
                    near, dist = ks, g[0][0] - j
                    break
            if near is None:
                continue
            if near & {"érvelés", "gyakorlati"}:
                near |= {"érvelés", "gyakorlati"}  # the two part-I options share their criteria
            out.append((near, sum(v for _, v in g)))
    return out


def count_points(task_lines: list[Line], sol_lines: list[Line]) -> int | None:
    sol_text = "\n".join(l.text for l in sol_lines)
    # the feladatlap's own score box: "a) 4 pont  b) 4 pont  Ö.: 12 pont"
    box = re.findall(r"(?<!\w)Ö\.\s*:?\s*(\d{1,2})\s*pont", "\n".join(l.text for l in task_lines))
    if box:
        return int(box[-1])
    tot = [int(v) for v in TOTAL_RE.findall(sol_text)]
    if tot:
        # one "Összesen: N pont" per sub-part a), b), c) … unless the last one is already the grand total
        if len(tot) > 1 and tot[-1] == sum(tot[:-1]):
            return tot[-1]
        return sum(tot)
    paren = re.findall(r"\((\d{1,2})\s*pont\)", "\n".join(l.text for l in task_lines))
    if paren:
        return sum(map(int, paren))
    alone = [int(m.group(1)) for l in task_lines if (m := re.fullmatch(r"\s*(\d{1,2})\s*pont\s*", l.text))]
    if alone:
        return sum(alone)
    return None


def doc_key(kind: str, num: str) -> str:
    return f"{kind}{num}"


# ---------------------------------------------------------------------------
# Answer keys (automatic checking in the app)
# ---------------------------------------------------------------------------

KEY_LINE = re.compile(r"^\s*(\d{1,2})\s*[.)]?\s+(.{1,60}?)\s*$")
KEY_PAIRS = re.compile(r"(?<![\d\w])(\d{1,2})\s*[.)]?\s+([A-H])(?![\w])")


def parse_key(sol_lines: list[Line]) -> list[dict] | None:
    """Pull "1. C" / "2. at the station" style answer lists out of an útmutató section.

    Returns [{"n": "1", "a": ["C"]}, ...] only when it clearly is a key: at least 3 items
    numbered consecutively with short answers. Item 0 (the worked example) is skipped.
    """
    pairs: list[tuple[int, str]] = []
    for l in sol_lines:
        t = l.text.strip()
        if re.search(r"\bpont|összesen|feladat|task\b", t, re.I):
            continue
        many = KEY_PAIRS.findall(t)
        # a whole line of letter pairs, e.g. "1. B   2. D   3. A"
        if len(many) >= 2 and len(KEY_PAIRS.sub("", t).strip(" |\t")) <= 2:
            pairs += [(int(n), a) for n, a in many]
            continue
        m = KEY_LINE.match(t)
        if m:
            ans = m.group(2).strip()
            if len(ans.split()) <= 8 and not ans.endswith(":"):
                pairs.append((int(m.group(1)), ans))
    pairs = [p for p in pairs if p[0] > 0]
    if len(pairs) < 3:
        return None
    chain = longest_chain(list(enumerate(n for n, _ in pairs)))
    if len(chain) < 3:
        return None
    out = []
    for idx, n in chain:
        ans = pairs[idx][1]
        alts = [a.strip() for a in re.split(r"\s+/\s+|\s*;\s*|\s+OR\s+|\s+vagy\s+", ans) if a.strip()]
        out.append({"n": str(n), "a": alts})
    return out


# ---------------------------------------------------------------------------
# English: parts by cover page, "Task n" per part; keys from the "Javítási kulcs" tables
# ---------------------------------------------------------------------------

ENG_PARTS = [("olvasott", "I", "Olvasott szöveg értése"), ("nyelvhelyess", "II", "Nyelvhelyesség"),
             ("hallott", "III", "Hallott szöveg értése"), ("íráskész", "IV", "Íráskészség")]
ENG_TASK = re.compile(r"^\s*task\s*(\d)\b", re.I)


def eng_part_name(text: str) -> str | None:
    t = text.lower()
    for key, roman, name in ENG_PARTS:
        if key in t:
            return f"{roman}. {name}"
    return None


def segment_english(doc: Doc) -> tuple[list[Seg], list[Seg]]:
    lines = body_lines(doc)
    # part per page: the cover pages ("I. Olvasott szöveg értése"), else the footer ("I. összetevő")
    cover = {}
    for l in doc.lines:
        if l.size >= 18:
            name = eng_part_name(l.text)
            if name:
                cover.setdefault(l.page, name)
    roman_name = {r: f"{r}. {n}" for _, r, n in ENG_PARTS}
    part_of: dict[int, str] = {}
    cur = ""
    for p in range(len(doc.pdf)):
        if p in cover:
            cur = cover[p]
        elif not cover:
            m = re.search(r"\b(IV|I{1,3})\.\s*összetevő", doc.footer.get(p, ""))
            if m:
                cur = roman_name.get(m.group(1), cur)
        part_of[p] = cur
    heads = [i for i, l in enumerate(lines) if ENG_TASK.match(l.text) and l.x0 <= doc.left + 20]
    # per part: task 1, 2, 3 … in order (the first "Task n" after task n-1)
    chosen: list[tuple[int, int]] = []
    want: dict[str, int] = defaultdict(lambda: 1)
    for i in heads:
        part = part_of.get(lines[i].page, "")
        n = int(ENG_TASK.match(lines[i].text).group(1))
        if n == want[part]:
            chosen.append((i, n))
            want[part] = n + 1
    segs = []
    for k, (i, n) in enumerate(chosen):
        own = part_of.get(lines[i].page, "")
        nxt = lines[chosen[k + 1][0]] if k + 1 < len(chosen) else None
        if nxt is not None and part_of.get(nxt.page, "") != own:
            last = max((l.page for l in lines if part_of.get(l.page, "") == own and l.page >= lines[i].page),
                       default=lines[i].page)
            rects = region_rects(doc, lines[i], None, lines, last_page=last)
        elif nxt is None:
            last = max((l.page for l in lines if part_of.get(l.page, "") == own), default=lines[i].page)
            rects = region_rects(doc, lines[i], None, lines, last_page=last)
        else:
            rects = region_rects(doc, lines[i], nxt, lines)
        segs.append(Seg(own, n, f"Task {n}", lines[i], rects, lines_in(doc, rects), doc))
    return segs, []


def _rows(words: list, tol: float = 3.0) -> list[list]:
    """Words -> rows (by y), each sorted by x."""
    rows: list[list] = []
    for w in sorted(words, key=lambda w: (w[1], w[0])):
        if rows and abs(rows[-1][0][1] - w[1]) <= tol:
            rows[-1].append(w)
        else:
            rows.append([w])
    return [sorted(r, key=lambda w: w[0]) for r in rows]


ALSO_RE = re.compile(r"\(\s*(?:also\s+acceptable|or)\s*:?\s*([^)]*)\)", re.I)
HU_NOTE = re.compile(r"\([^)]*[áéíóöőúüű][^)]*\)|\([^)]*\bnem\b[^)]*\)", re.I)


def eng_answers(text: str) -> list[str]:
    alts = []
    for m in ALSO_RE.finditer(text):
        alts += re.split(r"\s*/\s*|\s+OR\s+|\s*,\s*(?=\w)", m.group(1))
    text = ALSO_RE.sub(" ", text)
    text = re.sub(r"\(\s*not\s+acceptable[^)]*\)", " ", text, flags=re.I)
    text = HU_NOTE.sub(" ", text)
    text = text.replace("\uf0fc", "✓").replace("\u2713", "✓").replace("\u2714", "✓")
    main = re.split(r"\s+/\s+|\s*/\s*(?=\S)|\s+OR\s+", text)
    out = []
    for a in main + alts:
        a = re.sub(r"\s+", " ", a).strip(" .;,")
        if a and a not in out:
            out.append(a)
    if out == ["✓"]:
        out += ["OK", "correct"]  # error-correction tasks: the line is correct
    return out


def english_keys(doc: Doc) -> dict[tuple[str, int], dict]:
    """{(part label, task n): {"key": [...], "rects": [...], "text": [...]}} from the útmutató.

    The keys sit in tables under "Javítási kulcs", one column (or cell) per task headed "Task n"; the
    table ends at "Átszámítási táblázat", possibly on the next page. Listening tasks also get their
    transcript ("SZÖVEGÁTIRAT … TASK n") as extra solution rectangles."""
    pdf = doc.pdf
    out: dict[tuple[str, int], dict] = {}
    part = ""
    table = None  # {"part": …, "heads": [...], "words": [...]}
    tables = []
    transcript = False
    for p in range(len(pdf)):
        top, bottom = doc.top.get(p, 0), doc.bottom.get(p, pdf[p].rect.height)
        words = [w for w in pdf[p].get_text("words") if top <= w[1] and w[3] <= bottom]
        for row in _rows(words):
            text = " ".join(w[4] for w in row)
            up = text.strip()
            name = eng_part_name(up) if up.upper() == up and len(up) < 40 else None
            if name:
                part = name
                transcript = False
                if table:
                    tables.append(table)
                    table = None
                continue
            if re.search(r"szövegátirat", text, re.I):
                transcript = True
                if table:
                    tables.append(table)
                    table = None
                continue
            if transcript:
                continue
            if re.search(r"javítási\s+kulcs", text, re.I) and len(text) < 30:
                if table:
                    tables.append(table)
                table = {"part": part, "heads": [], "words": [], "end": None}
                continue
            hs = [(k, row[k]) for k in range(len(row) - 1)
                  if re.fullmatch(r"task", row[k][4], re.I) and re.fullmatch(r"\d", row[k + 1][4])]
            if table is None and hs and part:
                table = {"part": part, "heads": [], "words": [], "end": None}  # table without a title
            if table is None:
                continue
            if re.search(r"átszámítási\s+táblázat", text, re.I):
                tables.append(table)
                table = None
                continue
            if hs:
                for k, w in hs:
                    table["heads"].append((p, w[1], w[0], int(row[k + 1][4])))
                continue  # the rest of a header row is a note ("(A megoldásért … jár)")
            table["words"] += [(p,) + tuple(w[:5]) for w in row]
    if table:
        tables.append(table)

    for t in tables:
        if not t["heads"]:
            continue
        xs = sorted({round(h[2]) for h in t["heads"]})
        cols: list[float] = []
        for x in xs:
            if not cols or x - cols[-1] > 20:
                cols.append(x)
        for h in t["heads"]:
            p0, y0, x0, n = h
            c = min(range(len(cols)), key=lambda k: abs(cols[k] - x0))
            xlo = cols[c] - 8
            xhi = cols[c + 1] - 8 if c + 1 < len(cols) else pdf[p0].rect.width - doc.left + 20
            below = [g for g in t["heads"] if (g[0], g[1]) > (p0, y0 + 2) and xlo <= g[2] < xhi]
            stop = min(((g[0], g[1]) for g in below), default=(10**6, 0))
            ws = [w for w in t["words"] if (p0, y0) < (w[0], w[2]) < stop and xlo <= w[1] < xhi]
            if not ws:
                continue
            items: list[list] = []  # [n, text]
            texts = []
            for pg in sorted({w[0] for w in ws}):
                for row in _rows([w[1:] for w in ws if w[0] == pg]):
                    line = " ".join(w[4] for w in row)
                    texts.append(line)
                    m = re.match(r"^(\d{1,2})\s*[.)]\s*(.*)$", line)
                    if m:
                        items.append([m.group(1), m.group(2)])
                    elif items:
                        items[-1][1] += " " + line
            key = [{"n": n_, "a": eng_answers(a)} for n_, a in items if n_ != "0" and eng_answers(a)]
            rects = []
            for pg in sorted({w[0] for w in ws}):
                pw = [w for w in ws if w[0] == pg]
                ytop = (y0 - 3) if pg == p0 else min(w[2] for w in pw) - 4
                rects.append({"d": doc.key, "p": pg, "r": [round(xlo - 4, 1), round(ytop, 1), round(xhi - 4, 1),
                                                          round(max(w[4] for w in pw) + 4, 1)]})
            out[(t["part"], n)] = {"key": key, "rects": rects, "text": texts}

    # listening transcripts
    lines = [l for l in doc.lines if doc.top[l.page] <= l.y0 and l.y1 <= doc.bottom[l.page]]
    start = next((i for i, l in enumerate(lines) if re.search(r"szövegátirat", l.text, re.I)), None)
    if start is not None:
        heads = []
        for i in range(start + 1, len(lines)):
            l = lines[i]
            if eng_part_name(l.text.strip()) and l.text.strip().upper() == l.text.strip() or \
                    re.search(r"bázisszövegei|^\s*íráskészség", l.text, re.I):
                heads.append((i, None))
                break
            m = ENG_TASK.match(l.text)
            if m and l.x0 <= doc.left + 20:
                heads.append((i, int(m.group(1))))
        hall = f"III. {ENG_PARTS[2][2]}"
        for k, (i, n) in enumerate(heads):
            if n is None:
                break
            nxt = lines[heads[k + 1][0]] if k + 1 < len(heads) else None
            rects = region_rects(doc, lines[i], nxt, lines)
            e = out.setdefault((hall, n), {"key": [], "rects": [], "text": []})
            e["transcript"] = rects
            e["transcript_lines"] = lines_in(doc, rects)
    return out


# ---------------------------------------------------------------------------
# Audio (English listening)
# ---------------------------------------------------------------------------


def audio_tracks(exam_id: str, files: list[dict], raw: Path, out: Path, bundle: bool) -> list[dict]:
    """mp3 -> streamed live from the official URL (bundled too with --bundle-audio);
    zip -> unpacked into separate tracks (a zip can't be streamed by a browser)."""
    import zipfile

    tracks = []
    for f in sorted((f for f in files if f["ext"] in ("mp3", "zip")), key=lambda f: f["name"]):
        src = raw / f["file"] if f.get("file") else None
        if f["ext"] == "mp3":
            t = {"title": "Hanganyag" + (f" {f['num']}" if f["num"] else ""), "url": f["url"]}
            if bundle and src and src.exists():
                dest = out / "audio" / exam_id / f["name"]
                dest.parent.mkdir(parents=True, exist_ok=True)
                if not dest.exists():
                    shutil.copyfile(src, dest)
                t["file"] = str(dest.relative_to(out))
            tracks.append(t)
        elif src and src.exists():
            try:
                with zipfile.ZipFile(src) as z:
                    names = sorted(n for n in z.namelist() if n.lower().endswith(".mp3") and not n.startswith("__MACOSX"))
                    for k, n in enumerate(names):
                        dest = out / "audio" / exam_id / f"{k + 1:02d}.mp3"
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        if not dest.exists():
                            dest.write_bytes(z.read(n))
                        title = Path(n).stem.replace("_", " ").strip() or f"Sáv {k + 1}"
                        tracks.append({"title": title, "url": f["url"], "file": str(dest.relative_to(out))})
            except zipfile.BadZipFile:
                print(f"   ! bad zip {src}", file=sys.stderr)
        else:
            # not downloaded: still offer the official link
            tracks.append({"title": "Hanganyag (zip)", "url": f["url"]})
    return tracks


def track_for(n: int, tracks: list[dict]) -> int:
    rx = re.compile(rf"(?:task|feladat|track|sáv)?\s*0?{n}(?!\d)", re.I)
    for k, t in enumerate(tracks):
        if rx.search(t["title"]) and re.search(r"\d", t["title"]):
            return k
    return 0


def build_exam(subject: str, level: str, year: int, session: str, files: list[dict], raw: Path, out: Path,
               bundle_audio: bool = False):
    pdf_out = out / "pdf"
    exam_id = f"{subject}-{level}-{year}{session}"
    fls = sorted([f for f in files if f["kind"] == "fl" and f.get("file") and f["ext"] == "pdf"], key=lambda f: f["num"])
    uts = sorted([f for f in files if f["kind"] == "ut" and f.get("file") and f["ext"] == "pdf"], key=lambda f: f["num"])
    if not fls:
        return None

    docs: dict[str, Doc] = {}
    meta_docs = []
    for f in fls + uts + [f for f in files if f["kind"] not in ("fl", "ut") and f.get("file") and f["ext"] == "pdf"]:
        key = doc_key(f["kind"], f["num"])
        src = raw / f["file"]
        try:
            pdf = pymupdf.open(src)
        except Exception as e:
            print(f"   ! cannot open {src}: {e}", file=sys.stderr)
            continue
        d = Doc(key, src, pdf)
        d.lines = read_lines(pdf, "−" if subject == "mat" else "–")
        find_margins(d)
        docs[key] = d
        dest = pdf_out / f["file"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        if not dest.exists() or dest.stat().st_size != src.stat().st_size:
            shutil.copyfile(src, dest)
        title = DOC_TITLES.get(f["kind"], f["kind"].upper())
        if f["num"]:
            title += f" {'I' * int(f['num']) if int(f['num']) <= 3 else f['num']}."
        meta_docs.append({"key": key, "title": title, "file": f["file"], "url": f["url"], "pages": len(pdf)})

    # --- tasks from feladatlap(ok)
    task_segs: list[Seg] = []
    source_segs: list[Seg] = []
    for f in fls:
        key = doc_key("fl", f["num"])
        if key not in docs:
            continue
        hint = None
        if subject == "angol" and f["num"]:
            hint = {"1": "Olvasott szövegértés", "2": "Hallott szövegértés"}.get(f["num"])
        s, src = segment(subject, docs[key], hint)
        task_segs += s
        source_segs += src

    # --- solution segments
    sol_segs: list[Seg] = []
    eng: dict = {}
    eng_writing: list[dict] = []
    for f in uts:
        key = doc_key("ut", f["num"])
        if key not in docs:
            continue
        if subject == "angol":
            d = docs[key]
            eng.update(english_keys(d))
            ls = body_lines(d)
            w = next((l for l in ls if re.fullmatch(r"\s*ÍRÁSKÉSZSÉG\s*", l.text)), None)
            if w is not None:
                eng_writing = region_rects(d, w, None, ls, last_page=len(d.pdf) - 1)
            continue
        s, _ = segment(subject, docs[key])
        sol_segs += s

    if subject in SECTIONED:
        sol_segs = merge_essay_sols(sol_segs)

    ess_groups = essay_point_groups([docs[doc_key("ut", f["num"])] for f in uts if doc_key("ut", f["num"]) in docs]) \
        if subject in SECTIONED else []

    def find_sol(seg: Seg, part_idx: int) -> Seg | None:
        if subject in CONTINUOUS:  # task numbers are unique across the exam
            return next((s for s in sol_segs if s.n == seg.n), None)
        if subject in SECTIONED:
            if seg.ek >= 0:
                return match_essay(seg, [s for s in sol_segs if s.ek >= 0])
            same = [s for s in sol_segs if s.n == seg.n and s.nsec == seg.nsec]
            if same:
                return same[0]
            nums = [s for s in sol_segs if s.n == seg.n and s.ek < 0]
            return nums[0] if len(nums) == 1 else None
        same = [s for s in sol_segs if s.n == seg.n and s.part == seg.part]
        if same:
            return same[0]
        # fall back: k-th occurrence of the same number, matching part order
        nums = [s for s in sol_segs if s.n == seg.n]
        if not nums:
            return None
        return nums[min(part_idx, len(nums) - 1)]

    part_order: list[str] = []
    for s in task_segs:
        if s.part not in part_order:
            part_order.append(s.part)

    tracks = audio_tracks(exam_id, files, raw, out, bundle_audio)
    items = []
    src_ids: dict[str, str] = {}
    def order(s: Seg) -> int:
        if subject in SECTIONED:
            return s.sec
        return part_order.index(s.part) if s.part in part_order else 0

    for s in source_segs:
        tid = f"{exam_id}:{order(s)}-src"
        src_ids[order(s)] = tid
        blocks = lines_to_blocks(s.lines, s.doc.pdf[s.head.page].rect.width - s.doc.left)
        items.append({
            "id": tid, "n": "Forrásszöveg", "part": s.part or None, "title": "Forrásszöveg",
            "blocks": blocks, "q": s.rects, "read": True, "w": 1,
            **({"fig": True} if garbled(blocks, subject == "mat") or has_figure(s.doc, s.rects) else {}),
        })

    for s in task_segs:
        pi = order(s)
        sol = find_sol(s, part_order.index(s.part))
        right = s.doc.pdf[s.head.page].rect.width - s.doc.left
        num_re = re.compile(r"^\s*(?:task\s*)?\d{1,2}\s*\.?\s*", re.I)
        blocks = lines_to_blocks(s.lines, right, strip_number=num_re)
        sol_blocks = lines_to_blocks(sol.lines, sol.doc.pdf[sol.head.page].rect.width - sol.doc.left, strip_number=num_re) if sol else []
        sol_blocks = mend_point_cells(sol_blocks)
        chars = sum(len(r if isinstance(r, str) else r[0]) for b in blocks for r in b["r"])
        pts = count_points(s.lines, sol.lines if sol else [])
        if subject == "mat" and ((level == "kozep" and s.n >= 16) or (level == "emelt" and s.n >= 5)):
            pts = 17 if level == "kozep" else 16  # II.B / part II tasks have a fixed maximum
        if subject in SECTIONED and s.ek >= 0:
            pts = essay_points(s, sol, ess_groups)
        elif subject in SECTIONED:
            paren = re.findall(r"\((\d{1,2})\)\s*$", "\n".join(l.text for l in s.lines), re.M)
            pts = (adhato_points(sol.lines) if sol else None) or (int(paren[0]) if len(paren) == 1 else None)
        it = {
            "id": f"{exam_id}:{pi}-{s.n}",
            "n": s.label,
            "part": s.part or None,
            "title": s.title or (f"Task {s.n}" if subject == "angol" else f"{s.n}. feladat"),
            "pts": pts,
            "blocks": blocks,
            "q": s.rects,
            "sol": {"blocks": sol_blocks if not garbled(sol_blocks, subject == "mat") else [], "r": sol.rects} if sol else None,
            "w": 1 if chars < 1400 and len(s.rects) <= 1 else (2 if chars < 3500 and len(s.rects) <= 2 else 4),
        }
        if pi in src_ids:
            it["ctx"] = src_ids[pi]
        if subject == "tort" and sol_blocks and not garbled(sol_blocks, subject == "mat"):
            hkey = history_key(sol_blocks, blocks)
            if hkey:
                it["key"] = hkey
        if subject == "mat" and level == "kozep":
            mkey = mat_key(exam_id.rsplit("-", 1)[1], s.n)
            if mkey:
                it["key"] = mkey
        if subject == "angol":
            e = eng.get((s.part, s.n))
            if e and (e["key"] or e.get("transcript")):
                sb = [{"t": "p", "r": [[ln, 1]]} for ln in e["text"]]
                if e.get("transcript_lines"):
                    sb.append({"t": "p", "r": [["Szövegátirat", 1]]})
                    tl = e["transcript_lines"]
                    sb += lines_to_blocks(tl, tl[0].page and docs[e["transcript"][0]["d"]].pdf[0].rect.width - 71)
                it["sol"] = {"blocks": sb, "r": e["rects"] + e.get("transcript", [])}
                qtext = " ".join(l.text for l in s.lines)
                if re.search(r"incorrect\s+word|wrong\s+word|cross\s+it\s+out", qtext, re.I) and all(
                        len(i["a"]) == 1 and len(i["a"][0].split()) == 2 for i in e["key"]):
                    # "find the incorrect word": the key lists wrong word, correct word; you write the correct one
                    e["key"] = [{"n": i["n"], "a": [i["a"][0].split()[1]]} for i in e["key"]]
                if e["key"]:
                    it["key"] = e["key"]
                    it["pts"] = len(e["key"])
            elif re.search(r"íráskészség", s.part or "", re.I) and eng_writing:
                it["sol"] = {"blocks": [], "r": eng_writing}
        if tracks and re.search(r"hallott", s.part or "", re.I):
            it["aud"] = track_for(s.n, tracks)
        if garbled(blocks, subject == "mat") or has_figure(s.doc, s.rects):
            it["fig"] = True
        items.append({k: v for k, v in it.items() if v is not None})

    # only what can be graded against the official key goes into the app: no essays, no writing
    # tasks, nothing without a solution (the full papers stay available in the archive)
    def gradeable(t: dict) -> bool:
        if t.get("read"):
            return True
        if not t.get("sol"):
            return False
        if subject == "magyar" and t.get("n") == "Szövegalkotás":
            return False
        if subject == "angol" and re.search(r"íráskészség", t.get("part") or "", re.I):
            return False
        if subject == "tort" and (t.get("part") or "").startswith("II."):
            return False  # history part II: essays
        return True

    items = [t for t in items if gradeable(t)]
    used_ctx = {t.get("ctx") for t in items if not t.get("read")}
    items = [t for t in items if not t.get("read") or t["id"] in used_ctx]

    # order: by part, sources first within their part
    items.sort(key=lambda t: (int(t["id"].split(":")[1].split("-")[0]), 0 if t.get("read") else 1))

    # lessons
    lessons, cur, w, part = [], [], 0, None
    def flush():
        nonlocal cur, w
        if cur:
            graded = [t for t in cur if not t.get("read")]
            lab = graded[0]["n"] if graded else cur[0]["n"]
            if len(graded) > 1:
                lab = f"{graded[0]['n']} – {graded[-1]['n']}"
            if graded and all(t.get("n") == "Szövegalkotás" for t in graded) and cur[0].get("part"):
                lab = cur[0]["part"]
            elif cur[0].get("part"):
                lab = f"{cur[0]['part']}: {lab}"
            lessons.append({"label": lab, "ids": [t["id"] for t in cur]})
        cur, w = [], 0
    for t in items:
        tw = t.get("w", 1)
        if cur and (t.get("part") != part or w + tw > 4) and not cur[-1].get("read"):
            flush()
        part = t.get("part")
        cur.append(t)
        w += 0 if t.get("read") else tw
    flush()

    graded = [t for t in items if not t.get("read")]
    meta = {
        "id": exam_id, "subject": subject, "level": level, "year": year, "session": session,
        "docs": meta_docs, "tasks": len(graded),
        "pts": exam_points(subject, graded),
        "lessons": lessons,
    }
    if tracks:
        meta["audio"] = tracks
    meta = {k: v for k, v in meta.items() if v is not None}
    for d in docs.values():
        d.pdf.close()
    return meta, {**meta, "items": items}


def _no_private_glyphs(o):
    """Last pass for text read without font names (English answer keys use plain words):
    their only symbol glyph is the Wingdings tick."""
    if isinstance(o, str):
        if not any("\ue000" <= ch <= "\uf8ff" for ch in o):
            return o
        return "".join("✓" if ch == "\uf0fc" else "" if "\ue000" <= ch <= "\uf8ff" else ch for ch in o)
    if isinstance(o, list):
        return [_no_private_glyphs(x) for x in o]
    if isinstance(o, dict):
        return {k: _no_private_glyphs(v) for k, v in o.items()}
    return o


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw")
    ap.add_argument("--out", default="app/public/data")
    ap.add_argument("--only", help="substring filter on exam id, for debugging")
    ap.add_argument("--bundle-audio", action="store_true",
                    help="copy English mp3s into the app (fully offline; large). Default: stream live from oktatas.hu")
    args = ap.parse_args()
    raw, out = Path(args.raw), Path(args.out)
    manifest = json.loads((raw / "manifest.json").read_text())
    groups = defaultdict(list)
    for f in manifest:
        groups[(f["subject"], f["level"], f["year"], f["session"])].append(f)
    (out / "exams").mkdir(parents=True, exist_ok=True)
    index = []
    for (subj, lvl, yr, sess), files in sorted(groups.items()):
        eid = f"{subj}-{lvl}-{yr}{sess}"
        if args.only and args.only not in eid:
            continue
        try:
            res = build_exam(subj, lvl, yr, sess, files, raw, out, args.bundle_audio)
        except Exception as e:  # keep going; report
            import traceback
            traceback.print_exc()
            print(f" ! {eid}: {e}", file=sys.stderr)
            continue
        if not res:
            continue
        meta, exam = res
        exam = _no_private_glyphs(exam)
        (out / "exams" / f"{eid}.json").write_text(json.dumps(exam, ensure_ascii=False, separators=(",", ":")))
        index.append(meta)
        nsol = sum(1 for t in exam["items"] if t.get("sol"))
        nkey = sum(1 for t in exam["items"] if t.get("key"))
        print(f"{eid:28s} tasks={meta['tasks']:3d} sol={nsol:3d} keys={nkey:3d} audio={len(meta.get('audio', []))} "
              f"pts={meta.get('pts')}", file=sys.stderr)
    if not args.only:
        (out / "index.json").write_text(json.dumps(
            {"generated": datetime.now(timezone.utc).isoformat(), "exams": index},
            ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
