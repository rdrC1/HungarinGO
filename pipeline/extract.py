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


def read_lines(pdf: pymupdf.Document) -> list[Line]:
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
                    t = s["text"]
                    fl = span_flags(s, size, base)
                    if runs and runs[-1][1] == fl:
                        runs[-1] = (runs[-1][0] + t, fl)
                    else:
                        runs.append((t, fl))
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
        keys = {norm(l.text) for l in ls if l.y1 < h * 0.14 or l.y0 > h * 0.86}
        cnt.update(keys)
    repeated = {k for k, c in cnt.items() if c >= max(2, n * 0.4)}
    xs = []
    for p in range(n):
        h = doc.pdf[p].rect.height
        ls = by_page.get(p, [])
        top, bottom = 0.0, h
        for l in ls:
            k = norm(l.text)
            is_pageno = re.fullmatch(r"[#/ ]+|#\s*/\s*#|-?\s*#\s*-?", k) is not None
            if k in repeated or is_pageno or re.search(r"írásbeli vizsga|ívásbeli vizsga|név:|osztály:", k):
                if l.y1 < h * 0.18:
                    top = max(top, l.y1 + 1)
                elif l.y0 > h * 0.82:
                    bottom = min(bottom, l.y0 - 1)
        doc.top[p] = top
        doc.bottom[p] = bottom
        xs += [l.x0 for l in ls if top <= l.y0 and l.y1 <= bottom]
    if xs:
        xs.sort()
        doc.left = xs[int(len(xs) * 0.05)]


def body_lines(doc: Doc) -> list[Line]:
    return [l for l in doc.lines if doc.top[l.page] <= l.y0 and l.y1 <= doc.bottom[l.page]]


# ---------------------------------------------------------------------------
# Structure detection
# ---------------------------------------------------------------------------

STOP_RE = re.compile(
    r"maximális\s+pontszám|elért\s+pontszám|javító\s+tanár|egész\s+számra\s+kerekítve|"
    r"szándékosan\s+üres|üresen\s+hagyott|pótlap|fontos\s+tudnivalók|"
    r"programba\s+beírt|a\s+feladatlap\s+(?:végén|vége)|^\s*vége\s*$",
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


def longest_chain(cands: list[tuple[int, int]]) -> list[tuple[int, int]]:
    """cands: [(line_index, number)] in document order. Longest run with number += 1."""
    best: list[list[tuple[int, int]]] = []
    for c in cands:
        chain = [c]
        for prev in best:
            if prev[-1][1] + 1 == c[1] and len(prev) + 1 > len(chain):
                chain = prev + [c]
        best.append(chain)
    return max(best, key=len) if best else []


def find_tasks(subject: str, lines: list[Line], left: float, lo: int, hi: int) -> list[tuple[int, int]]:
    rx = TASK_RE.get(subject, TASK_RE["default"])
    cands, bold = [], []
    for i in range(lo, hi):
        l = lines[i]
        m = rx.match(l.text)
        if not m:
            continue
        if l.x0 > left + 45:
            continue
        n = int(m.group(1))
        cands.append((i, n))
        first_bold = bool(l.runs and l.runs[0][1] & BOLD and l.runs[0][0].strip())
        if first_bold or l.bold:
            bold.append((i, n))
    chain = longest_chain(bold)
    alt = longest_chain(cands)
    if len(chain) < 2 or len(alt) >= len(chain) * 2:
        chain = alt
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


ODD = re.compile(r"[^\w\s.,;:!?()\[\]{}\"'„”“’‘«»<>=+\-–—−*/\\%°^|&#@$€§~…·×÷±≤≥≠≈√∞∑∫πΔαβγλμσφωΩ²³½¼¾⁄→←↔⇒⇔∈∉⊂⊆∪∩∅ℝℕℤℚ°′″•]")


def garbled(blocks: list[dict]) -> bool:
    text = "".join((r if isinstance(r, str) else r[0]) for b in blocks for r in b["r"])
    if len(text) < 15:
        return True
    odd = len(ODD.findall(text))
    return odd / max(1, len(text)) > 0.02 or "�" in text


# ---------------------------------------------------------------------------
# Regions
# ---------------------------------------------------------------------------


def region_rects(doc: Doc, start: Line, end: Line | None, stop_after: list[Line]) -> list[dict]:
    """Rectangles from `start` (inclusive) to `end` (exclusive), page by page."""
    last_page = end.page if end else start.page
    # if no explicit end, go until a STOP marker or end of document
    stop_line = None
    if end is None:
        for l in stop_after:
            if (l.page, l.y0) > (start.page, start.y0) and STOP_RE.search(l.text):
                stop_line = l
                break
        last_page = stop_line.page if stop_line else len(doc.pdf) - 1
    rects = []
    for p in range(start.page, last_page + 1):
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
        if p != start.page and (not body or all(STOP_RE.search(l.text) for l in body[:3])):
            if body and STOP_RE.search(body[0].text):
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


def segment(subject: str, doc: Doc, part_hint: str | None = None) -> tuple[list[Seg], list[Seg]]:
    """Returns (task segments, reading/source segments that precede a part's first task)."""
    lines = body_lines(doc)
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


def count_points(task_lines: list[Line], sol_lines: list[Line]) -> int | None:
    sol_text = "\n".join(l.text for l in sol_lines)
    tot = TOTAL_RE.findall(sol_text)
    if tot:
        return int(tot[-1])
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
    fls = sorted([f for f in files if f["kind"] == "fl" and f.get("file")], key=lambda f: f["num"])
    uts = sorted([f for f in files if f["kind"] == "ut" and f.get("file")], key=lambda f: f["num"])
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
        d.lines = read_lines(pdf)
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
    for f in uts:
        key = doc_key("ut", f["num"])
        if key in docs:
            s, _ = segment(subject, docs[key])
            sol_segs += s

    def find_sol(seg: Seg, part_idx: int) -> Seg | None:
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
    for s in source_segs:
        tid = f"{exam_id}:{part_order.index(s.part) if s.part in part_order else 0}-src"
        src_ids[s.part] = tid
        blocks = lines_to_blocks(s.lines, s.doc.pdf[s.head.page].rect.width - s.doc.left)
        items.append({
            "id": tid, "n": "Forrásszöveg", "part": s.part or None, "title": "Forrásszöveg",
            "blocks": blocks, "q": s.rects, "read": True, "w": 1,
            **({"fig": True} if garbled(blocks) or has_figure(s.doc, s.rects) else {}),
        })

    for s in task_segs:
        pi = part_order.index(s.part)
        sol = find_sol(s, pi)
        right = s.doc.pdf[s.head.page].rect.width - s.doc.left
        num_re = re.compile(r"^\s*(?:task\s*)?\d{1,2}\s*\.?\s*", re.I)
        blocks = lines_to_blocks(s.lines, right, strip_number=num_re)
        sol_blocks = lines_to_blocks(sol.lines, sol.doc.pdf[sol.head.page].rect.width - sol.doc.left, strip_number=num_re) if sol else []
        chars = sum(len(r if isinstance(r, str) else r[0]) for b in blocks for r in b["r"])
        pts = count_points(s.lines, sol.lines if sol else [])
        it = {
            "id": f"{exam_id}:{pi}-{s.n}",
            "n": s.label,
            "part": s.part or None,
            "title": f"Task {s.n}" if subject == "angol" else f"{s.n}. feladat",
            "pts": pts,
            "blocks": blocks,
            "q": s.rects,
            "sol": {"blocks": sol_blocks if not garbled(sol_blocks) else [], "r": sol.rects} if sol else None,
            "w": 1 if chars < 1400 and len(s.rects) <= 1 else (2 if chars < 3500 and len(s.rects) <= 2 else 4),
        }
        if s.part in src_ids:
            it["ctx"] = src_ids[s.part]
        if subject == "angol" and sol:
            key = parse_key(sol.lines)
            if key:
                it["key"] = key
        if tracks and re.search(r"hallott", s.part or "", re.I):
            it["aud"] = track_for(s.n, tracks)
        if garbled(blocks) or has_figure(s.doc, s.rects):
            it["fig"] = True
        items.append({k: v for k, v in it.items() if v is not None})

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
            if cur[0].get("part"):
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
        "pts": sum(t.get("pts") or 0 for t in graded) or None,
        "lessons": lessons,
    }
    if tracks:
        meta["audio"] = tracks
    meta = {k: v for k, v in meta.items() if v is not None}
    for d in docs.values():
        d.pdf.close()
    return meta, {**meta, "items": items}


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
