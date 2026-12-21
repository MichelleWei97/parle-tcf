#!/usr/bin/env bash
set -euo pipefail
LABEL=com.michellewei.parletcf
DOMAIN="gui/$(id -u)"
if launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
  launchctl bootout "$DOMAIN/$LABEL"
fi
echo "Parle service stopped. Its LaunchAgent remains configured for future login."
echo "To disable automatic startup, move ~/Library/LaunchAgents/$LABEL.plist out of LaunchAgents."
