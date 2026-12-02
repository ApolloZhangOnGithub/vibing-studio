#!/bin/zsh
# 发一版 Linux App：x64、arm64 的 AppImage、deb（linux/build.sh dist）→ 安装包切成 24 MB 一段放进 ui/downloads/linux.nosync/<版本>/（网站上一个文件最多 25 MB；
#   登录了才能下）+ ui/downloads/linux.json（最新的是哪一版、每段的地址、整个文件的 sha256）。tools/deploy.sh 之后，AppImage 装的 Linux App
#   自己下载、核对、换上（linux/main.js 的 updater）；deb 装的通过项目下载页选择对应的架构。
#   ui/downloads/linux.nosync/ 里上一版的挪到 ~/Library/Caches/VibingStudio/release-linux/old/（不删）。产物在 ~/Library/Caches/VibingStudio/linux-dist/
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
V="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$HERE/ui/version.json")"
export VS_LINUX_WORK="$HOME/Library/Caches/VibingStudio/linux-dist"
mkdir -p "$VS_LINUX_WORK"
for A in ${=ARCHS:-x64 arm64}; do bash "$HERE/linux/build.sh" dist $A > "$VS_LINUX_WORK/build-$A.log" 2>&1 || { tail -30 "$VS_LINUX_WORK/build-$A.log"; exit 1; }; done
D="$VS_LINUX_WORK/dist"; DL="$HERE/ui/downloads"; L="$DL/linux.nosync"; OLD="$HOME/Library/Caches/VibingStudio/release-linux/old" # .nosync：项目在 iCloud 里，这一大块不同步
mkdir -p "$L" "$OLD"
STAGED="$(mktemp -d "$VS_LINUX_WORK/assets-XXXXXXXX")"
trap 'rmdir "$STAGED" 2>/dev/null || true' EXIT
python3 "$HERE/tools/linux-release-assets.py" "$D" "$STAGED" "$V" "${ARCHS:-x64 arm64}"
# 先装入新分片，再原子切换索引；重新打包同一版本也保留完整的旧下载，直到索引切换。
mkdir -p "$L/$V"
# 清理索引不再引用的分片时只归档旧文件；同版本重新打包也不会留下可下载的旧内容。
OLD_PARTS=("$L/$V"/*(N.))
mv "$STAGED"/*.part "$L/$V/"
INDEX="$(mktemp "$DL/.linux-index-XXXXXXXX")"
cp "$STAGED/linux.json" "$INDEX"
mv "$INDEX" "$DL/linux.json"
rm "$STAGED/linux.json"
python3 - "$DL/linux.json" "$OLD" "$V" "${OLD_PARTS[@]}" <<'PY'
import json, sys, time
from pathlib import Path
manifest = json.loads(Path(sys.argv[1]).read_text())
packages = [manifest[arch] for arch in ("x64", "arm64") if arch in manifest]
packages.extend(manifest.get("debian", {}).values())
live = {Path(part).name for package in packages for part in package["parts"]}
archive = Path(sys.argv[2]) / (sys.argv[3] + "-" + str(time.time_ns()))
for filename in map(Path, sys.argv[4:]):
    if filename.name not in live:
        archive.mkdir(mode=0o700, exist_ok=True)
        filename.rename(archive / filename.name)
PY
for X in "$L"/*(N/); do [ "$(basename "$X")" = "$V" ] || mv "$X" "$OLD/$(basename "$X")-$(date +%Y%m%d-%H%M%S)"; done
echo "released Linux $V → $L/$V（tools/deploy.sh 之后 AppImage 装的 App 会自己更新）"
