#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for f in extension/*.js; do node --check "$f"; done
node --test tests/auto.test.js
(cd cloud && python3 -m unittest -v)
python3 - <<'PY'
import json, pathlib, re
p = pathlib.Path("extension")
m = json.loads((p/"manifest.json").read_text())
assert m["manifest_version"] == 3
assert re.fullmatch(r"\d+\.\d+\.\d+", m["version"])
paths = [m["background"]["service_worker"], m["action"]["default_popup"], m["options_page"]]
paths += [x for c in m["content_scripts"] for x in c["js"]]
for name in paths:
    assert (p/name).is_file(), f"Missing manifest path: {name}"
print("Manifest version:", m["version"])
PY
