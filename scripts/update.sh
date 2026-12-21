#!/usr/bin/env bash
# Run from the cloned private GitHub repository. Requires authenticated Git.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="${1:-$HOME/Downloads/Parle-TCF/extension}"
git -C "$ROOT" fetch origin --tags
# Pick stable version tags from the release pipeline, not an untested main branch.
TAG="$(git -C "$ROOT" tag --list 'v*' --sort=-version:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sed -n '1p')"
[[ -n "$TAG" ]] || { echo "No stable release tags found."; exit 1; }
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git -C "$ROOT" archive "$TAG" | tar -xf - -C "$TMP"
echo "Installing release $TAG"
bash "$TMP/scripts/install.sh" "$TARGET"
