#!/bin/zsh
# 发一版（macOS、Linux、Windows）：一个版本号——同界面的（ui/version.json，tools/deploy.sh 每次 +1），构建号另记（tools/app-build.txt + 1）
#   1. macOS：Apple 芯片、Intel 各编一份（tools/release-mac.sh）→ ui/downloads/ + macos.json（网站上，登录了才能下；装好的 App 自己下载更新）
#   2. Linux：x86_64、ARM64 的 AppImage、deb（linux/build.sh dist）
#   3. 网站上线 macos.json（只上线，不再改版本号）
#   4. GitHub Release v<版本号>：七个文件一个一个传（大文件一起传容易卡住），传不上的重试
# 产物在 ~/Library/Caches/VibingStudio/（不进 iCloud）。正式发版先跑 tools/deploy.sh --release，推送对应的版本标签后再跑这个
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
V="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$HERE/ui/version.json")"
if [ "$(python3 "$HERE/tools/version.py" show)" != "$V" ]; then
  echo "Prepare public $V with tools/deploy.sh --release before packaging." >&2
  exit 1
fi
B=$(( $(cat "$HERE/tools/app-build.txt") + 1 ))
OUT="$HOME/Library/Caches/VibingStudio/release.noindex/$B"
echo "release $V (build $B)"
GH=0 BUILD=$B zsh "$HERE/tools/release-mac.sh"
export VS_LINUX_WORK="$HOME/Library/Caches/VibingStudio/linux-dist"
zsh "$HERE/tools/release-linux.sh"
D="$VS_LINUX_WORK/dist"
cp "$D/Vibing-Studio-$V-x86_64.AppImage" "$OUT/Vibing-Studio-$V-Linux-x86_64.AppImage"
cp "$D/Vibing-Studio-$V-arm64.AppImage" "$OUT/Vibing-Studio-$V-Linux-arm64.AppImage"
cp "$D/Vibing-Studio-$V-amd64.deb" "$OUT/Vibing-Studio-$V-Linux-amd64.deb"
cp "$D/Vibing-Studio-$V-arm64.deb" "$OUT/Vibing-Studio-$V-Linux-arm64.deb"
export VS_WINDOWS_WORK="${VS_WINDOWS_WORK:-$HOME/Library/Caches/VibingStudio/windows-dist}"
zsh "$HERE/tools/release-windows.sh"
cp "$VS_WINDOWS_WORK/dist/Vibing-Studio-$V-Windows-x64-Setup.exe" "$OUT/"
zsh "$HERE/tools/deploy.sh" --site-only # macos.json 上线（界面的版本号不动）
NEXT_ARGS=()
[[ -z "${NEXT_DEV_VERSION:-}" ]] || NEXT_ARGS=(--next-version "$NEXT_DEV_VERSION")
if [ "${GH:-1}" != 1 ]; then python3 "$HERE/tools/version.py" published "$V" "${NEXT_ARGS[@]}"; exit 0; fi
cd "$HERE"
NOTES="$OUT/notes.md"
[ -f "$NOTES" ] || printf '**Windows x64**：运行 Setup.exe 为当前用户安装。\n\n**macOS**：Apple 芯片下载 `Vibing-Studio-%s-macOS-AppleSilicon.zip`，Intel 下载 `Vibing-Studio-%s-macOS-Intel.zip`。装好的 App 会自己更新（⚙ 菜单里「重启以更新 App」）。\n\n**Linux**（x86_64 / ARM64）：AppImage（`chmod +x` 后直接运行）或 deb（`sudo apt install ./Vibing-Studio-%s-Linux-amd64.deb`）。\n\n构建号 %s。\n' "$V" "$V" "$V" "$B" > "$NOTES"
gh release create --draft --verify-tag "v$V" --title "Vibing Studio $V" --notes-file "$NOTES"
for F in macOS-AppleSilicon.zip macOS-Intel.zip Linux-x86_64.AppImage Linux-arm64.AppImage Linux-amd64.deb Linux-arm64.deb Windows-x64-Setup.exe; do
  for T in 1 2 3; do
    if timeout_s=900 gh release upload "v$V" "$OUT/Vibing-Studio-$V-$F" --clobber; then echo "uploaded $F"; break; fi
    [ "$T" -lt 3 ] || exit 1
    echo "retry $F ($T)"; sleep 5
  done
done
gh release edit "v$V" --draft=false --latest
python3 "$HERE/tools/version.py" published "$V" "${NEXT_ARGS[@]}"
gh release view "v$V" --json assets --jq '.assets[].name'
