"""Answer keys for history tasks, parsed from the marking guide (javítási-értékelési útmutató).

The app checks short answers (names, years, places, numbers, letters) on its own. Answers the guide
accepts "más megfogalmazásban is" (explanations) become self-judged items: the learner writes an
answer, sees the official one and marks it right or wrong. A task whose guide is too irregular to
parse with confidence (cross tables, figures) gets no key and stays self-graded as a whole.

Key item fields (see app/src/types.ts KeyItem):
  n  label ("a", "b", …)          p  points (default 1)
  a  accepted answers              d  the official wording, shown after checking
  g  answer groups for multi-part answers ("2., 5." or "vasút; gőzhajó"), k: how many are needed
  f  1 = self-judged (free text)
"""
from __future__ import annotations

import re

ITEM = re.compile(r"^([a-h])\)\s*(.*)$")
INLINE_ITEM = re.compile(r"(?<=[.)])\s+([a-h])\)\s+")
PTS_ONE = re.compile(r"\((?:összesen\s+)?(\d+(?:,\d+)?)\s*pont\)?", re.I)
EACH = re.compile(r"elemenként\s+(\d+(?:,\d+)?)(?:\s*pont)?", re.I)
NOTE_WORDS = re.compile(r"pont|fogadh|sorrend|megfogalmaz|bármelyik|helyes|értékel|esetén|válasz|csak\b|ha\s", re.I)
OPEN_NOTE = re.compile(r"más\s+megfogalmaz|más\s+helyes\s+válasz|tartalmilag", re.I)
ANY_ORDER = re.compile(r"(?:fordított|más|tetszőleges|bármilyen)\s+sorrendben", re.I)
ANY_K = re.compile(r"bármelyik\s+(egy|kettő|két|három|négy)", re.I)
NUMWORD = {"egy": 1, "kettő": 2, "két": 2, "három": 3, "négy": 4}
TOKEN = r"(?:\d{1,2}\.?|[A-H])"
TOKENS_ONLY = re.compile(rf"^{TOKEN}(?:[\s,;]+{TOKEN})*\.?$")
TOKENS_LEAD = re.compile(rf"^({TOKEN}(?:[\s,]+{TOKEN})*)\s+([a-záéíóöőúüű(„].*)$")
SEQ_HEAD = re.compile(r"^(?:\d\.\s*){2,}$")
LETTER_SEQ = re.compile(r"^(?:[A-Ha-h]\s*){2,}$")


def para_text(b: dict) -> str:
    return "".join(r if isinstance(r, str) else r[0] for r in b["r"]).strip()


def to_num(s: str) -> float:
    return float(s.replace(",", "."))


def split_top(s: str, seps: tuple[str, ...]) -> list[str]:
    """Split on separators outside parentheses."""
    out, depth, cur, i = [], 0, "", 0
    while i < len(s):
        ch = s[i]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        if depth == 0:
            hit = next((sep for sep in seps if s.startswith(sep, i)), None)
            if hit:
                out.append(cur)
                cur = ""
                i += len(hit)
                continue
        cur += ch
        i += 1
    out.append(cur)
    return [x.strip() for x in out if x.strip()]


def paren_groups(s: str) -> list[tuple[int, int]]:
    """(start, end) of top-level parenthesised groups."""
    spans, depth, start = [], 0, -1
    for i, ch in enumerate(s):
        if ch == "(":
            if depth == 0:
                start = i
            depth += 1
        elif ch == ")" and depth:
            depth -= 1
            if depth == 0:
                spans.append((start, i + 1))
    return spans


def take_notes(s: str) -> tuple[str, list[str]]:
    """Remove the guide's remarks "(Elfogadható még: …)", "(1 pont)" … and return them."""
    notes = []
    for a, b in reversed(paren_groups(s)):
        inner = s[a + 1 : b - 1]
        if NOTE_WORDS.search(inner):
            notes.append(inner)
            s = s[:a] + " " + s[b:]
    return re.sub(r"\s+", " ", s).strip(" ."), notes[::-1]


def expand(ans: str) -> list[str]:
    """Optional parts: "(Szent) Pál (apostol)" -> every combination; "zsidó(k / vallás)" -> zsidó, zsidók, zsidó vallás."""
    ans = ans.strip().strip(".").strip().replace("[", "(").replace("]", ")")
    spans = paren_groups(ans)[:3]
    if not spans:
        return [ans]
    outs = [""]
    last = 0
    for a, b in spans:
        opts = [""] + [o.strip() for o in ans[a + 1 : b - 1].split("/") if o.strip()]
        glue = "" if a > 0 and ans[a - 1].isalpha() else " "
        outs = [o + ans[last:a] + (glue + x if x and glue == " " else x) for o in outs for x in opts]
        last = b
    outs = [re.sub(r"\s+", " ", o + ans[last:]).strip(" .") for o in outs]
    return list(dict.fromkeys(o for o in outs if o))


def alternatives(ans: str) -> list[str]:
    alts = []
    for part in split_top(ans, (" / ", " vagy ")):
        alts += expand(part)
    return list(dict.fromkeys(alts))


def accepted_extra(notes: list[str]) -> list[str]:
    out = []
    for n in notes:
        m = re.search(r"elfogadható\s+még\s*:?\s*(.+)$", n, re.I)
        if m:
            for part in re.split(r",\s*|\s+/\s+|;\s*", m.group(1).strip(" .")):
                out += expand(part)
    return out


def tokens(s: str) -> list[str]:
    return re.findall(r"\d{1,2}|[A-H]", s)


class Unparseable(Exception):
    pass


def qnorm(s: str) -> str:
    return " " + re.sub(r"[^\w]+", " ", s.lower()).strip() + " "


def fmt_tokens(toks: list[str]) -> str:
    return ", ".join(t + ("." if t.isdigit() else "") for t in toks)


LOOSE_NOTE = re.compile(r"\(?\s*(?:a\s+)?helyes\s+sorrend(?:\s+esetén)?\s*:?\s*\d+(?:,\d+)?\s*pont\.?\s*\)?", re.I)
PAIRS = re.compile(r"(?:[A-H]\s*[–-]\s*\d{1,2}\.?,?\s*){2,}")


def in_question(text: str, q: str) -> bool:
    plain = [w for w in text.split() if not re.fullmatch(TOKEN + r",?", w)]
    return len(plain) >= 4 and qnorm(" ".join(plain[:4])) in q


def table_row_tokens(text: str, q: str) -> list[str] | None:
    """A table row copied from the question with the answer cell mixed in: the words of the
    statement are in the question, the answer tokens are not."""
    words = text.split()
    if not in_question(text, q):
        return None
    toks = []
    for i, w in enumerate(words):
        if not re.fullmatch(TOKEN + r",?", w):
            continue
        prev = next((x for x in reversed(words[:i]) if not re.fullmatch(TOKEN + r",?", x)), None)
        nxt = next((x for x in words[i + 1 :] if not re.fullmatch(TOKEN + r",?", x)), None)
        probe = " ".join(x for x in (prev, nxt) if x)
        if not probe or qnorm(probe) in q:
            toks += tokens(w)
    return toks or None


def parse_item(label: str, paras: list[str], each: float | None, q: str = "") -> dict:
    text = " ".join(paras)
    if any(re.fullmatch(r"X|[X\s]+", p) for p in paras) or re.search(r"(?:^|\s)X(?:\s|$)", text):
        raise Unparseable("cross table")
    core, notes = take_notes(text)
    pts = None
    for n in notes:
        m = re.fullmatch(r"\s*(?:összesen\s+)?(\d+(?:,\d+)?)\s*pont\.?\s*", n, re.I)
        if m:
            pts = to_num(m.group(1))
        m = EACH.search(n)
        if m and re.search(r"összesen\s+(\d+(?:,\d+)?)", n):
            pts = to_num(re.search(r"összesen\s+(\d+(?:,\d+)?)", n).group(1))
    note_txt = " ".join(notes)
    item: dict = {"n": label}
    if pts is None and each is not None:
        pts = each
    if pts is not None and pts != 1:
        item["p"] = pts

    # ordering: "1. 2. 3. 4." header, then the letters in order
    rest = [p for p in paras[1:]] if paras and not paras[0] else paras
    seq_letters = [p for p in rest if LETTER_SEQ.fullmatch(p.strip())]
    if any(SEQ_HEAD.fullmatch(p.strip()) for p in rest) and seq_letters:
        seq = " ".join(seq_letters[-1].split()).upper()
        item["a"] = [seq]
        item["d"] = seq
        return item

    # tables flattened into text: the row's statement (from the question) and the answer cell
    if q:
        toks = table_row_tokens(core, q)
        if toks:
            item["g"] = [[t] for t in toks]
            item["d"] = fmt_tokens(toks)
            if len(toks) == 1:
                item["a"] = item.pop("g")[0]
            return item
    # … or a statement, then the answer token(s) on their own line or at the start of the
    # continuation line ("D A eredményezte.")
    first = paras[0] if paras else ""
    statement = len(first.split()) >= 4 and not TOKENS_ONLY.fullmatch(take_notes(first)[0] or "-")
    if statement:
        toks = []
        for p in paras[1:]:
            pc = take_notes(p)[0]
            if TOKENS_ONLY.fullmatch(pc):
                toks += tokens(pc)
            else:
                m = TOKENS_LEAD.match(pc)
                if m:
                    toks += tokens(m.group(1))
        if toks:
            item["g"] = [[t] for t in toks]
            item["d"] = fmt_tokens(toks)
            if len(toks) == 1:
                item["a"] = item.pop("g")[0]
            return item

    core = LOOSE_NOTE.sub(" ", core).strip(" .")
    if not core:
        raise Unparseable("empty answer")
    if q and in_question(core, q):
        raise Unparseable("table row with a complex answer cell")
    extra = accepted_extra(notes)
    if PAIRS.fullmatch(core):  # "A – 4., B – 2., C – 5."
        item["a"] = [re.sub(r"[\s–-]+", "", core).replace(".", "")]
        item["d"] = core
        return item
    if LETTER_SEQ.fullmatch(core) and ANY_ORDER.search(note_txt) is None and len(core.split()) > 1 \
            and re.search(r"sorrend", note_txt + text, re.I):
        item["a"] = [" ".join(core.split()).upper()]
        item["d"] = item["a"][0]
        return item
    if TOKENS_ONLY.fullmatch(core):
        toks = tokens(core)
        if len(toks) == 1:
            item["a"] = toks
        else:
            item["g"] = [[t] for t in toks]
        item["d"] = fmt_tokens(toks)
        return item
    if re.search(r"(?:^|\s)[A-H]\)\s|[A-ZÁÉÍÓÖŐÚÜŰ][\wáéíóöőúüű]+:\s", core):
        raise Unparseable("several labelled cells in one answer")
    if re.search(r"\w-(?:\s|$)", core):
        raise Unparseable("hyphen-broken word: table header or cell mixed into the answer")
    longest = max(len(a.split()) for a in split_top(core, (" / ", ";", " vagy ")))
    if OPEN_NOTE.search(note_txt) or longest > 6:
        item["f"] = 1
        item["d"] = core + (f" (Elfogadható még: {', '.join(extra)}.)" if extra else "")
        return item
    groups = split_top(core, (";",))
    if len(groups) > 1:
        item["g"] = [alternatives(g) for g in groups]
        m = ANY_K.search(note_txt)
        if m:
            item["k"] = NUMWORD[m.group(1).lower()]
        item["d"] = core
        if extra:
            item["g"].append(extra)
        return item
    item["a"] = list(dict.fromkeys(alternatives(core) + extra))
    item["d"] = core + (f" (Elfogadható még: {', '.join(extra)}.)" if extra else "")
    return item


def history_key(sol_blocks: list[dict], task_blocks: list[dict]) -> list[dict] | None:
    paras = [para_text(b) for b in sol_blocks]
    paras = [p for p in paras if p]
    if not paras:
        return None
    # split paragraphs that hold two items ("… (1 pont) g) Visszafogja …")
    flat = []
    for p in paras:
        flat += [x for x in INLINE_ITEM.sub(lambda m: "\n" + m.group(1) + ") ", p).split("\n") if x.strip()]
    header = flat[0]
    m = EACH.search(header)
    each = to_num(m.group(1)) if m else None
    items: list[tuple[str, list[str]]] = []
    trailing_each: list[tuple[int, float]] = []
    for p in flat[1:]:
        m = ITEM.match(p)
        if m:
            items.append((m.group(1), [m.group(2).strip()]))
        elif items:
            items[-1][1].append(p)
        # "(Elemenként 0,5 pont.)" after a table applies to the rows above it
        e = re.fullmatch(r"\(\s*elemenként\s+(\d+(?:,\d+)?)\s*pont\.?\s*\)\.?", p.strip(), re.I)
        if e and items:
            trailing_each.append((len(items), to_num(e.group(1))))
            items[-1][1].pop()
    if len(items) < 2:
        return None
    labels = [l for l, _ in items]
    if labels != [chr(ord("a") + i) for i in range(len(labels))]:
        return None
    # the question must ask the same sub-items
    q = " ".join(para_text(b) for b in task_blocks)
    if task_blocks and not all(re.search(rf"(?:^|\s){l}\)", q) for l in labels):
        return None
    qn = qnorm(q)
    key = []
    for idx, (label, ps) in enumerate(items):
        e = next((v for upto, v in trailing_each if idx < upto), each)
        try:
            key.append(parse_item(label, ps, e, qn))
        except Unparseable:
            return None
    for it in key:
        toks = [t for g in it.get("g", []) for t in g]
        if toks and all(re.fullmatch(r"\d{1,2}|[A-H]", t) for t in toks):
            if len(toks) > 6 or len(set(toks)) < len(toks) or \
                    (any(t.isdigit() for t in toks) and any(t.isalpha() for t in toks)):
                return None  # a flattened grid, not a list of answers
    return key
