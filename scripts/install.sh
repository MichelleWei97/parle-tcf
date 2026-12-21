#!/usr/bin/env bash
# Run as the logged-in macOS user, not with sudo.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="${1:-$HOME/Downloads/Parle-TCF/extension}"
APP="$HOME/Library/Application Support/Parle TCF"
LABEL="com.michellewei.parletcf"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"
umask 077
[[ "$(uname -s)" == Darwin ]] || { echo "This installer is for macOS."; exit 1; }
[[ "$TARGET" == /* ]] || { echo "Provide an absolute extension folder path."; exit 1; }
[[ -f "$ROOT/extension/manifest.json" ]] || { echo "Missing extension source."; exit 1; }
if ! launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1 && lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 8765 is already in use. Stop the old server manually (Ctrl+C or your own process), then rerun."
  exit 1
fi
mkdir -p "$APP/cloud" "$APP/logs" "$HOME/Library/LaunchAgents" "$TARGET"
# Preserve existing Chrome unpacked path; never remove the old extension or settings.
# Also preserve ~/.parle-tcf, including quota, token and cached audio.
if [[ -f "$TARGET/manifest.json" ]]; then
  python3 - "$TARGET/manifest.json" <<'PY'
import json,sys
m=json.load(open(sys.argv[1]))
if not m.get("name","").startswith("Parle"):
    raise SystemExit("Refusing to overwrite an unrelated extension.")
PY
fi
touch "$APP/logs/server.log" "$APP/logs/server-error.log"
chmod 600 "$APP/logs/server.log" "$APP/logs/server-error.log"
if [[ ! -x "$APP/cloud/.venv/bin/python" ]]; then
  python3 -m venv "$APP/cloud/.venv"
fi
"$APP/cloud/.venv/bin/python" -m pip install -r "$ROOT/cloud/requirements.txt"
# Only stop the named service we own; do not kill unrelated processes.
if launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
  launchctl bootout "$DOMAIN/$LABEL"
fi
cp "$ROOT/cloud/server.py" "$APP/cloud/server.py"
cp "$ROOT/cloud/requirements.txt" "$APP/cloud/requirements.txt"
# Backup only files in the extension tree, never its Google credentials or databases.
if [[ -f "$TARGET/manifest.json" ]]; then
  mkdir -p "$APP/backups"
  cp -R "$TARGET" "$APP/backups/extension-$(date +%Y%m%d-%H%M%S)"
fi
cp -R "$ROOT/extension/." "$TARGET/"
python3 - "$PLIST" "$APP" "$LABEL" <<'PY'
import plistlib, pathlib, sys
plist, app, label = sys.argv[1:]
base=pathlib.Path(app)
config={
  "Label": label,
  "ProgramArguments": [str(base/"cloud/.venv/bin/python"),str(base/"cloud/server.py")],
  "WorkingDirectory": str(base/"cloud"),
  "RunAtLoad": True,
  "KeepAlive": True,
  "ThrottleInterval": 10,
  "StandardOutPath": str(base/"logs/server.log"),
  "StandardErrorPath": str(base/"logs/server-error.log"),
}
with open(plist,"wb") as stream: plistlib.dump(config,stream)
PY
plutil -lint "$PLIST"
launchctl bootstrap "$DOMAIN" "$PLIST"
# Verify service is listening without reading the Token or making a paid request.
for ((i=0;i<20;i++)); do
  if lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Parle service is listening on localhost:8765."
    echo "Chrome: reload the existing extension at $TARGET, then refresh BonTCF."
    echo "Existing Token is unchanged. If needed, read ~/.parle-tcf/token privately."
    exit 0
  fi
  sleep 1
done
echo "Service did not become ready; check $APP/logs/server-error.log." >&2
exit 1
