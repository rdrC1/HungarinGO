"""Debug helper: print the parsed lines of some pages (position, bold, size, start of text).

    uv run --no-project --with pymupdf python pipeline/debug_lines.py data/raw/2023okt/k_mat_23okt_fl.pdf 1 2 10
"""
import sys

sys.path.insert(0, "pipeline")
import pymupdf  # noqa: E402

from extract import Doc, find_margins, read_lines  # noqa: E402

path = sys.argv[1]
pages = {int(p) for p in sys.argv[2:]}
pdf = pymupdf.open(path)
d = Doc("x", path, pdf)
d.lines = read_lines(pdf)
find_margins(d)
print(f"left margin {d.left:.0f}")
for l in d.lines:
    if l.page in pages:
        inside = d.top[l.page] <= l.y0 and l.y1 <= d.bottom[l.page]
        print(f"p{l.page} y{l.y0:6.1f} x{l.x0:5.1f} {'B' if l.bold else ' '} {l.size:4.1f} {'  ' if inside else 'HF'} | {l.text[:70]}")
