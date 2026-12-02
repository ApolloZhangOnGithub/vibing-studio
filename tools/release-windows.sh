#!/bin/zsh
# Build the per-user x64 installer and stage the website update manifest.
set -eu
HERE="$(cd "$(dirname "$0")/.." && pwd)"
V="$(node -p 'require(process.argv[1]).version' "$HERE/ui/version.json")"
export VS_WINDOWS_WORK="${VS_WINDOWS_WORK:-$HOME/Library/Caches/VibingStudio/windows-dist}"
if [[ "${1:-}" != --stage-only ]]; then node "$HERE/windows/build.mjs"; fi
DL="$HERE/ui/downloads"
PARTS="$DL/windows.nosync/$V"
mkdir -p "$PARTS"
STAGED="$(mktemp -d "$VS_WINDOWS_WORK/assets-XXXXXXXX")"
trap 'rm -rf "$STAGED"' EXIT
python3 "$HERE/tools/linux-release-assets.py" "$VS_WINDOWS_WORK/dist" "$STAGED" "$V" windows
mv "$STAGED"/*.part "$PARTS/"
INDEX="$(mktemp "$DL/.windows-index-XXXXXXXX")"
cp "$STAGED/windows.json" "$INDEX"
mv "$INDEX" "$DL/windows.json"
echo "Windows installer and update manifest ready for $V"
