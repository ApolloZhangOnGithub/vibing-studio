#!/bin/bash
# build.sh —— 编出 macOS Simulator.app（网页版 macOS 模拟器，原名 Paimon）/ Vibing Studio.app（MODE=terminal）（不用开 Xcode）：swiftc 编、拼 .app、画图标、签名
#   ./build.sh                 发布版，装在 ~/Applications/Paimon.app（启动台、聚焦搜索里能找到）
#   CONFIG=debug ./build.sh    调试版：Safari 的「开发」菜单能连上页面（WKWebView 的 isInspectable）
#   APP_DIR=<目录> ./build.sh  放到别处。别放进 iCloud 同步的文件夹（「文稿」「桌面」）：那里的文件会被加上 FinderInfo 等属性，codesign 不肯签
#   SIGN_ID=<证书的 SHA-1 或名字> ./build.sh   指定签名证书；默认用本机的签名身份（tools/signing-identity.sh），没有再找 Apple Development / Developer ID Application，都没有就 ad-hoc
#   MODE=terminal ./build.sh   编 Vibing Studio.app（原名 Paimon Terminal；同一套代码：没有网页桌面，shell 和 agent 的工具跑在这台 Mac 上；bundle id 仍是 beer.paimon.terminal）
# 中间产物（图标）在 build/ 里
set -euo pipefail
cd "$(dirname "$0")"

CONFIG="${CONFIG:-release}"
MODE="${MODE:-desktop}"
if [ "$MODE" = terminal ]; then
  python3 ../tools/version.py check-daily
fi
# 版本号：同界面的那一个（ui/version.json，部署一次 +1，如 0.2.424）——一个产品一套号；构建号（CFBundleVersion）另记，比新旧用它
VERSION="${VERSION:-$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$(cd "$(dirname "$0")/../ui" && pwd)/version.json" 2>/dev/null || echo 0.2.0)}"
BUILD="${BUILD:-$(cat ../tools/app-build.txt 2>/dev/null || echo 288)}" # 构建号：tools/app-build.txt 里记着的（发版、待更新时传 BUILD=<比装着的大>；以前按提交数，换成独立仓库后会从 1 重新数，不能再用）
if [ "$MODE" = terminal ]; then NAME="Vibing Studio"; BID="beer.paimon.terminal"; ICON="AppIcon-terminal"; else NAME="macOS Simulator"; BID="beer.paimon.desktop"; ICON="AppIcon"; fi
# DEV=1：测试用的那份——bundle id 加 .dev、显示的名字加 Dev（路径不变），和装在「应用程序」里的那份互不干扰（双击、Dock、登录状态都分开）
if [ "${DEV:-}" = 1 ]; then BID="$BID.dev"; SHOWN="$NAME Dev"; else SHOWN="$NAME"; fi
DEFAULT_APP_DIR="$HOME/Applications"
if [ "$MODE" = terminal ]; then DEFAULT_APP_DIR="$(cd .. && pwd)"; fi
APP="${APP_DIR:-$DEFAULT_APP_DIR}/$NAME.app"
ARCH="${TARGET_ARCH:-$(uname -m)}" # TARGET_ARCH=arm64 / x86_64：发版时 Apple 芯片、Intel 各编一份（各自原生，不用 Rosetta）
# UNIVERSAL=1：两份合成一个（包大一倍；发版不用它，按芯片分开下载）
# 那里已经有一个别的同名 App：不覆盖
if [ -f "$APP/Contents/Info.plist" ] && [ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Contents/Info.plist" 2>/dev/null)" != "$BID" ]; then
  echo "$APP 是别的 App，不覆盖；用 APP_DIR=<目录> 换个地方" >&2; exit 1
fi
# 在同步目录外签名，避免 Finder 在签名过程中添加元数据。
DEST_APP="$APP"
if [ "$MODE" = terminal ]; then
  STAGE="$(mktemp -d "${TMPDIR:-/tmp}/vibing-build.XXXXXXXX")"
  trap 'rm -rf "$STAGE"' EXIT
  APP="$STAGE/$NAME.app"
fi
mkdir -p build "$APP/Contents/MacOS" "$APP/Contents/Resources"

# ---- 编译 ----
FLAGS=(-swift-version 5 -target "$ARCH-apple-macos14.0" -module-name Paimon -file-prefix-map "$PWD=." -debug-prefix-map "$PWD=." -import-objc-header Sources/Shim.h)
if [ "$CONFIG" = debug ]; then FLAGS+=(-Onone -g -D DEBUG); else FLAGS+=(-O); fi
if [ "${UNIVERSAL:-}" = 1 ]; then
  for A in arm64 x86_64; do
    F2=(); for f in "${FLAGS[@]}"; do F2+=("${f/$ARCH-apple/$A-apple}"); done
    xcrun swiftc "${F2[@]}" Sources/*.swift -o "build/Paimon-$A"
  done
  lipo -create build/Paimon-arm64 build/Paimon-x86_64 -output "$APP/Contents/MacOS/Paimon"
else
  xcrun swiftc "${FLAGS[@]}" Sources/*.swift -o "$APP/Contents/MacOS/Paimon"
fi

# ---- Info.plist、资源 ----
sed -e "s/__VERSION__/$VERSION/" -e "s/__BUILD__/$BUILD/" -e "s/__COPYRIGHT__/© 2026 $NAME/" Info.plist > "$APP/Contents/Info.plist"
if [ "$MODE" = terminal ]; then
  /usr/libexec/PlistBuddy -c "Set :CFBundleName $SHOWN" -c "Set :CFBundleDisplayName $SHOWN" -c "Set :CFBundleIdentifier $BID" -c "Set :CFBundleIconFile $ICON" -c "Add :PaimonMode string terminal" "$APP/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Merge DocTypes.plist" "$APP/Contents/Info.plist" # 能打开的文件（「打开方式」里有它；打开的交给页面，见 AppDelegate 的 application(_:open:)）
  # 在仓库根目录运行的开发版可直接使用旁边的 ui/。
  UIDIR="${UIDIR:-$(cd ../ui && pwd)}" # 独立的 vibing-studio：界面在旁边的 ui/（老地方 teyvat-mac-simulator 里是 ../../public）
  if [ "${RELEASE:-}" != 1 ] && [ "$(dirname "$DEST_APP")/ui" -ef "$UIDIR" ]; then
    plutil -insert VibingSiblingUI -bool YES "$APP/Contents/Info.plist"
  fi
  DEV_NUMBER=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("devBuild", ""))' "$UIDIR/version.json")
  if [ -n "$DEV_NUMBER" ]; then plutil -insert VibingDevBuild -integer "$DEV_NUMBER" "$APP/Contents/Info.plist"; fi
  mkdir -p "$APP/Contents/Resources/web"
  rsync -a --exclude '.DS_Store' --exclude 'downloads' --exclude '__pycache__' --exclude '*.py[co]' "$UIDIR/" "$APP/Contents/Resources/web/"
  mkdir -p "$APP/Contents/Resources/bin"
  cp Resources/bin/paimon Resources/bin/tcb "$APP/Contents/Resources/bin/"
  chmod 755 "$APP/Contents/Resources/bin/paimon" "$APP/Contents/Resources/bin/tcb"
  # 远程桌面的助手（Helpers/vs-rdp.c，FreeRDP 3）：这台 Mac 上有 Homebrew 的 FreeRDP、芯片对得上就编一个带上；源码也带上——
  #   别的 Mac 上带的这个跑不起来（没装 FreeRDP、版本不同、Intel）时，App 用那台 Mac 上的 FreeRDP 现编（RdpPanes.swift 的 RdpHelper）
  cp Helpers/vs-rdp.c "$APP/Contents/Resources/vs-rdp.c"
  #   先用 tools/build-freerdp.sh 编的静态 FreeRDP（OpenSSL、H.264 解码都链进去）：这个助手只靠系统自带的东西，哪台 Mac 都直接能用，不用装 Homebrew、FreeRDP
  FRDP=""; for p in /opt/homebrew/opt/freerdp /usr/local/opt/freerdp; do [ -f "$p/lib/libfreerdp3.dylib" ] && { FRDP="$p"; break; }; done
  FS="$HOME/Library/Caches/VibingStudio/frdp/portable/$ARCH"
  if [ ! -f "$FS/.freerdp-video" ] && [ -f "$HOME/Library/Caches/VibingStudio/frdp/$ARCH/.freerdp-video" ]; then
    ../tools/build-freerdp.sh "$ARCH"
  fi
  if [ -f "$FS/.freerdp-video" ]; then
    xcrun clang -O2 -w -Wl,-S -target "$ARCH-apple-macos14.0" Helpers/vs-rdp.c -I"$FS/include/freerdp3" -I"$FS/include/winpr3" -L"$FS/lib" -L"$FS/lib/freerdp3" \
      -lfreerdp-client3 -lremdesk-common -lrdpsnd-common -lfreerdp3 -lwinpr3 -lavcodec -lswscale -lavutil -lssl -lcrypto -lz \
      -framework CoreFoundation -framework Foundation -framework IOKit -framework Security -framework AudioToolbox -framework CoreAudio -framework AVFoundation \
      -framework CoreServices -framework Carbon -framework Cocoa -framework CoreVideo -framework CoreMedia -framework VideoToolbox -o "$APP/Contents/Resources/bin/vs-rdp"
  elif [ -n "$FRDP" ] && lipo -archs "$FRDP/lib/libfreerdp3.dylib" 2>/dev/null | grep -qw "$ARCH"; then
    xcrun clang -O2 -w -target "$ARCH-apple-macos14.0" Helpers/vs-rdp.c -I"$FRDP/include/freerdp3" -I"$FRDP/include/winpr3" -L"$FRDP/lib" -lfreerdp3 -lfreerdp-client3 -lwinpr3 -o "$APP/Contents/Resources/bin/vs-rdp"
  fi # 编不了（没有 FreeRDP、芯片不对）：不带；App 先试着跑，跑不起来就现编
  if [ -f "$APP/Contents/Resources/bin/vs-rdp" ] && LC_ALL=C grep -aFq "$HOME/" "$APP/Contents/Resources/bin/vs-rdp"; then
    echo "远程桌面助手含有构建机器的主目录，请重新构建可分发依赖。" >&2
    exit 1
  fi
fi
printf 'APPL????' > "$APP/Contents/PkgInfo"
cp Resources/bridge.js Resources/reveal-in-tab.applescript "$APP/Contents/Resources/"

# ---- 图标：make-icon.swift 画一套 iconset，iconutil 合成 .icns（改了脚本或图才重画）----
# Paimon Terminal 的图标是 Icon/terminal-logo.png 那张派蒙：画自己带圆角方块的霓虹外框，按外框裁（ICON_SHAPE 是外框的形状，
# 换了图用 Icon/fit-rim.swift 重新量）；32 像素及以下只取脸（ICON_SMALL）
LOGO=""; SHAPE=""; SMALL=""
if [ "$MODE" = terminal ]; then LOGO="Icon/terminal-logo.png"; SHAPE="623.35,614.17,619.64,618.34,4.059"; SMALL="360,420,480"; else LOGO="Icon/desk-logo.png"; fi # macOS Simulator：手画的 SVG（public/desk-logo.svg，rsvg-convert 出的 1024 图）
if [ ! -f "build/$ICON.icns" ] || [ Icon/make-icon.swift -nt "build/$ICON.icns" ] || { [ -n "$LOGO" ] && [ "$LOGO" -nt "build/$ICON.icns" ]; } || [ build.sh -nt "build/$ICON.icns" ]; then
  xcrun swiftc -swift-version 5 -O Icon/make-icon.swift -o build/make-icon
  ICON_STYLE="$MODE" ICON_IMAGE="${LOGO:+$PWD/$LOGO}" ICON_SHAPE="$SHAPE" ICON_SMALL="$SMALL" build/make-icon "build/$ICON.iconset"
  iconutil -c icns "build/$ICON.iconset" -o "build/$ICON.icns"
fi
cp "build/$ICON.icns" "$APP/Contents/Resources/$ICON.icns"

# ---- 签名：稳定的证书签，系统设置里给的权限（文件夹访问、屏幕录制、辅助功能）更新后还在；ad-hoc 每次编译都算一个新 App，权限要重新给 ----
#   先用本机的签名身份（tools/signing-identity.sh 建的「Vibing Studio Local Signing」，单独的钥匙串）：自签的，一直是这一张、没人能吊销；
#   没有它才找钥匙串里的 Apple Development / Developer ID（会被吊销：2026-10-13 的 296），再没有就 ad-hoc
SKC="$HOME/Library/Keychains/vibing-studio-signing.keychain-db"; KCARG=()
if [ -z "${SIGN_ID:-}" ] && [ -f "$SKC" ]; then
  SKP="$(security find-generic-password -s "Vibing Studio signing keychain" -w 2>/dev/null || true)"
  if [ -n "$SKP" ]; then security unlock-keychain -p "$SKP" "$SKC" 2>/dev/null || true; fi
  LID="$(security find-identity -p codesigning "$SKC" 2>/dev/null | awk '/"Vibing Studio Local Signing"/ { print $2; exit }')"
  if [ -n "$LID" ]; then SIGN_ID="$LID"; KCARG=(--keychain "$SKC"); fi
fi
ID="${SIGN_ID:-$(security find-identity -v -p codesigning 2>/dev/null | awk '/"(Apple Development|Developer ID Application)/ { print $2; exit }')}"
ID="${ID:--}"
# Studio updates must keep a reusable signing identity. Do not publish a
# differently signed build when a keychain is locked or signing times out.
stable_studio=0
if [ "$MODE" = terminal ] && [ "${DEV:-}" != 1 ]; then
  stable_studio=1
  if [ "$ID" = "-" ] || { [ -f "$SKC" ] && [ -z "${SIGN_ID:-}" ]; }; then
    echo "Studio 签名身份不可用，构建已停止。" >&2
    exit 1
  fi
fi
xattr -cr "$APP"
sign() { codesign --force --timestamp=none --options runtime --entitlements Paimon.entitlements --sign "$1" "$APP"; }
# 钥匙串要是弹框问密码（后台跑时没人点）会一直卡着：60 秒没签完就退回 ad-hoc（用 python 的 subprocess 超时等它，不轮询）
SRC=0
python3 -c 'import subprocess, sys
try: sys.exit(subprocess.run(sys.argv[1:], timeout=60).returncode)
except subprocess.TimeoutExpired: sys.exit(124)' codesign --force --timestamp=none --options runtime --entitlements Paimon.entitlements --sign "$ID" ${KCARG[@]+"${KCARG[@]}"} "$APP" || SRC=$?
if [ "$stable_studio" = 1 ] && [ "$SRC" != 0 ]; then
  echo "Studio 签名失败（$SRC），已停止构建。" >&2
  exit 1
fi
if [ "$SRC" = 124 ]; then echo "签名等太久（钥匙串在问？），改用 ad-hoc" >&2; ID="-"; sign -
elif [ "$SRC" != 0 ] && [ "$ID" != "-" ]; then echo "用证书签名失败，改用 ad-hoc" >&2; ID="-"; sign -; fi
# 证书被 Apple 吊销了：这样签的 App，macOS 一打开就当恶意软件扔进废纸篓（2026-10-13 的 296 就是这样）。查一下（要联网），被吊销就改用 ad-hoc——
#   本机、经 App 自己更新的别的 Mac 都能打开（不带隔离标记）；系统设置里给的权限（屏幕录制、辅助功能）要重新给一次。在钥匙串里换上新证书后自动用回证书
SPCTL="$(/usr/sbin/spctl -a -t exec -vv "$APP" 2>&1 || true)" # spctl 对没公证的 App 本来就返回非 0（pipefail 下不能直接接 grep）
if [ "$ID" != "-" ] && printf '%s\n' "$SPCTL" | grep -q REVOKED; then
  if [ "$stable_studio" = 1 ]; then
    echo "Studio 签名证书已被吊销，已停止构建。" >&2
    exit 1
  fi
  ID="-"
  sign -
fi
codesign --verify --strict "$APP"
if [ "$APP" != "$DEST_APP" ]; then
  if [ "$stable_studio" = 1 ] && [ -f "$DEST_APP/Contents/Info.plist" ]; then
    previous_requirement="$(codesign -dr - "$DEST_APP" 2>&1 | sed -n 's/^designated => //p')"
    if [ -z "$previous_requirement" ] || ! codesign --verify -R "=$previous_requirement" "$APP"; then
      echo "Studio 新旧签名身份不一致，已保留原 App。" >&2
      exit 1
    fi
  fi
  if [ -f "$DEST_APP/Contents/MacOS/Paimon" ] && /usr/sbin/lsof -t "$DEST_APP/Contents/MacOS/Paimon" >/dev/null 2>&1; then
    echo "目标 App 正在运行，请将构建放入待更新目录。" >&2
    exit 1
  fi
  mkdir -p "$DEST_APP"
  rsync -a --delete "$APP/" "$DEST_APP/"
  APP="$DEST_APP"
  # 文稿同步服务会重新写入 FinderInfo；此处校验落盘后的签名和封装资源。
  codesign --verify "$APP"
fi
echo "built $APP ($CONFIG, $VERSION ($BUILD), signed with ${ID/#-/ad-hoc})"
