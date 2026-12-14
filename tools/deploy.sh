#!/bin/zsh
# 发布界面：语法检查 → 冒烟测试 → 版本号 +1 → 装成 App 的本地界面（App 里「重新载入以更新」）→ 网页端 code.paimon.beer（web/，wrangler；界面就是 ui/ 本身）
#   不再往 teyvat-mac-simulator（开源项目）里拷任何东西、不从它上线
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"; WEB="$HERE/web"
cd "$HERE"
case "${1:-}" in
  "") MODE=alpha ;;
  --release) MODE=release ;;
  --site-only) MODE=site ;;
  *) echo "usage: $0 [--release | --site-only]" >&2; exit 2 ;;
esac
SITE_ONLY=0; [ "$MODE" = site ] && SITE_ONLY=1 # 只把已经装好的这一版传到网站（上一次传失败了的时候），版本号不再 +1
setopt null_glob
# iCloud 同步冲突留下的副本（「live 2.js」「Info 2.plist」这种）：不发出去，先挪开（2026-10-15 查出一个 600 KB 的旧 live.js 跟着部署了十天）
DUP=$(find ui app/Sources linux -path '*/node_modules' -prune -o -path ui/downloads -prune -o -name '* [2-9].*' -print 2>/dev/null)
if [ -n "$DUP" ]; then echo "iCloud duplicates (move them to the Trash first):"; print -r -- "$DUP"; exit 1; fi
for f in ui/*.js ui/studio/*.js ui/sim/*.js ui/sim/ios/*.js ui/sim/office/*.js; do case $f in ui/ttu-core.js|ui/sandbox*.js) continue;; esac; node --check "$f" || { echo "SYNTAX $f"; exit 1; }; done
for f in "$WEB"/src/*.js; do node --check "$f" || { echo "SYNTAX $f"; exit 1; }; done
# 冒烟测试：无界面的浏览器打开刚同步的界面（不开任何窗口、不连本地开发服务器），工作台起不来或页面报错就不部署；输出写在 ~/Library/Caches（不进 iCloud）
SMOKE="$HOME/Library/Caches/VibingStudio/smoke"; mkdir -p "$SMOKE"
python3 "$HERE/tools/smoke_headless.py" "$HERE/ui" > "$SMOKE/smoke.out" 2>&1 || { cat "$SMOKE/smoke.out"; exit 1; }
grep -Fx "smoke: OK" "$SMOKE/smoke.out" || { cat "$SMOKE/smoke.out"; exit 1; }
python3 "$HERE/tools/check-sync.py" # 原生和页面里换版本的那几步一样
if [ "$MODE" = site ]; then
  exec python3 tools/version.py verify --run zsh tools/publish-site.sh
fi
version_action=dev
[[ "$MODE" = release ]] && version_action=release
exec python3 tools/version.py "$version_action" --run zsh tools/copy-ui.sh --publish
