#!/usr/bin/env bash
# Run on a machine that can reach oktatas.hu (e.g. at home in Hungary).
# Downloads the official papers + marking guides + English audio, extracts every task and
# answer key into app/public/data, and commits it, so the app no longer depends on oktatas.hu.
#
#   ./pipeline/update_data.sh               # English audio streamed live (keeps the repo small)
#   ./pipeline/update_data.sh --bundle-audio  # also copy the mp3s into the app (fully offline, large)
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m pip install -q -r pipeline/requirements.txt
python3 pipeline/fetch.py --out data/raw --years 10
python3 pipeline/extract.py --raw data/raw --out app/public/data "$@"
du -sh app/public/data/* 2>/dev/null || true
git add app/public/data
git commit -m "Update exam data from oktatas.hu ($(date +%Y-%m-%d))" || echo "No changes."
echo "Done. Push with: git push"
