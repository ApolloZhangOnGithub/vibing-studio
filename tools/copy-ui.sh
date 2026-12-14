#!/bin/zsh
# Internal delivery step. The caller holds the version lock.
set -eu
cd "$(dirname "$0")/.."
python3 tools/version.py check-daily
U="$HOME/Library/Application Support/Vibing Studio/ui"
mkdir -p "$U"
rsync -a --delay-updates --exclude downloads --exclude __pycache__ --exclude version.json ui/ "$U/"
rsync -a ui/version.json "$U/"
touch "$U/terminal.html"
defaults write beer.paimon.terminal uiDir "$U"
if [[ "${1:-}" = --publish ]]; then exec zsh tools/publish-site.sh; fi
