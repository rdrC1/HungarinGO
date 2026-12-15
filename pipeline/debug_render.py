"""Debug helper: render a task's question + solution crops into one PNG (what the app's crop view shows).

    uv run --no-project --with pymupdf python pipeline/debug_render.py mat-kozep-2023okt 12 out.png
"""
import json
import sys

import pymupdf

exam_id, n, out = sys.argv[1], sys.argv[2], sys.argv[3]
base = "app/public/data/"
e = json.load(open(f"{base}exams/{exam_id}.json"))
files = {d["key"]: base + "pdf/" + d["file"] for d in e["docs"]}
t = next(t for t in e["items"] if t["id"].endswith(":" + n) or t["n"].rstrip(".").split()[-1] == n.rstrip("."))
regions = t["q"] + (t["sol"]["r"] if t.get("sol") else [])
pix = []
for r in regions:
    doc = pymupdf.open(files[r["d"]])
    pix.append(doc[r["p"]].get_pixmap(clip=pymupdf.Rect(r["r"]), dpi=60))
W = max(p.width for p in pix)
H = sum(p.height + 12 for p in pix)
canvas = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, W, H), False)
canvas.clear_with(200)
y = 0
for p in pix:
    p2 = pymupdf.Pixmap(pymupdf.csRGB, p) if p.colorspace.n != 3 or p.alpha else p
    p2.set_origin(0, y)
    canvas.copy(p2, p2.irect)
    y += p.height + 12
canvas.save(out)
print(t["id"], len(t["q"]), "question crops,", len(regions) - len(t["q"]), "solution crops ->", out)
