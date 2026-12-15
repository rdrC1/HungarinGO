"""Debug helper: print the segments (tasks/essays/sources) the extractor finds in one PDF."""
import sys

sys.path.insert(0, "pipeline")
import pymupdf  # noqa: E402

from extract import Doc, find_margins, read_lines, segment  # noqa: E402

pdf = pymupdf.open(sys.argv[1])
d = Doc("x", sys.argv[1], pdf)
d.lines = read_lines(pdf)
find_margins(d)
segs, srcs = segment(sys.argv[2], d)
print("skip", sorted(d.skip))
for s in srcs + segs:
    print(f"sec{s.sec} n{s.n} ek{s.ek} p{s.head.page} y{s.head.y0:.0f} {s.part!r} {s.label} rects={[(r['p'], [round(v) for v in r['r']]) for r in s.rects]}")
