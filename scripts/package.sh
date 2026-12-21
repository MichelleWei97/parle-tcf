#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version="$(python3 -c 'import json;print(json.load(open("extension/manifest.json"))["version"])')"
mkdir -p dist
python3 - "$version" <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
v=sys.argv[1]
allowed=[Path("README.md"),Path("CHANGELOG.md"),Path("extension"),Path("cloud"),Path("scripts"),Path("tests")]
excluded={".venv","__pycache__",".DS_Store",".git",".env","token"}
def files(path):
    return [path] if path.is_file() else sorted(p for p in path.rglob("*") if p.is_file())
def safe(p):
    return not any(part in excluded or part.startswith(".env") for part in p.parts) and p.suffix not in {".log",".sqlite",".sqlite3",".pyc"}
with ZipFile(f"dist/Parle-TCF-v{v}.zip","w",ZIP_DEFLATED) as z:
    for directory in allowed:
        for p in files(directory):
            if safe(p): z.write(p,Path("Parle-TCF")/p)
with ZipFile(f"dist/Parle-TCF-extension-v{v}.zip","w",ZIP_DEFLATED) as z:
    for p in files(Path("extension")):
        if safe(p): z.write(p,p.relative_to("extension"))
print(f"Packaged v{v}")
PY
