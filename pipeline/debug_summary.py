"""Debug helper: one line per extracted exam: tasks per section, missing solutions, points."""
import glob
import json
import sys

for f in sorted(glob.glob(f"app/public/data/exams/{sys.argv[1] if len(sys.argv) > 1 else ''}*.json")):
    d = json.load(open(f))
    its = [t for t in d["items"] if not t.get("read")]
    secs = {}
    for t in its:
        secs.setdefault(t.get("part"), []).append(t["n"])
    nos = [t["n"] for t in its if not t.get("sol")]
    print(d["id"], len(its), "pts", d.get("pts"), "nosol", nos,
          {k: (len(v), v[0], v[-1]) if len(v) > 1 else v[0] for k, v in secs.items()})
