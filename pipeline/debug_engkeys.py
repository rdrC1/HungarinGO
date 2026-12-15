"""Debug helper: the English answer keys found in an útmutató, per (part, task)."""
import sys

sys.path.insert(0, "pipeline")
import pymupdf  # noqa: E402

from extract import Doc, english_keys, find_margins, read_lines  # noqa: E402

pdf = pymupdf.open(sys.argv[1])
d = Doc("ut", sys.argv[1], pdf)
d.lines = read_lines(pdf)
find_margins(d)
for (part, n), e in sorted(english_keys(d).items()):
    k = e["key"]
    print(part, n, len(k), [(i["n"], i["a"]) for i in k][:3] if len(sys.argv) < 3 else [(i["n"], i["a"]) for i in k],
          "transcript" if e.get("transcript") else "")
