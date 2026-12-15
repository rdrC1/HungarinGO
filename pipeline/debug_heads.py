"""Debug helper: print section headings / task-number lines of a document, per page."""
import sys

sys.path.insert(0, "pipeline")
import pymupdf  # noqa: E402

from extract import Doc, body_lines, find_margins, read_lines, section_heads, TASK_RE  # noqa: E402

pdf = pymupdf.open(sys.argv[1])
d = Doc("x", sys.argv[1], pdf)
d.lines = read_lines(pdf)
find_margins(d)
lines = body_lines(d)
heads = section_heads(lines, d)
print("left", round(d.left), "skip", sorted(d.skip), "footers", {p: f[:40] for p, f in list(d.footer.items())[:3]})
for i, l in enumerate(lines):
    if i in heads or (TASK_RE["default"].match(l.text) and l.x0 <= d.left + 45) or (l.bold and l.size >= 12):
        print(f"{'H' if i in heads else ' '} p{l.page} y{l.y0:5.0f} x{l.x0 - d.left:4.0f} {'B' if l.bold else ' '} {l.size:4.1f} | {l.text[:80]}")
