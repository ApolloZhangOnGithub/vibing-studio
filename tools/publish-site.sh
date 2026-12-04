#!/bin/zsh
set -e
cd "$(dirname "$0")/../web"
# 上线：直连 Cloudflare 的 API，不通就走系统设置里的 HTTPS 代理（这台 Mac 上的代理 / TUN 抢了路由时常这样，2026-10-13）；
#   网络抖一下（2026-10-14 两条都 fetch failed，过一会儿再上就好了）：两条轮着各再试一次。界面已经装进本机了，这一步失败只是网站没跟上，再跑 tools/deploy.sh --site-only
PX=$(scutil --proxy | awk '/HTTPSEnable : 1/ {e=1} /HTTPSProxy :/ {h=$3} /HTTPSPort :/ {p=$3} END {if (e && h && p) print "http://" h ":" p}')
RC=1; OUT=""
for try in direct proxy direct proxy; do
  [ $try = proxy ] && [ -z "$PX" ] && continue
  RC=0
  if [ $try = proxy ]; then OUT=$(HTTPS_PROXY="$PX" wrangler deploy 2>&1) || RC=$?; else OUT=$(wrangler deploy 2>&1) || RC=$?; fi
  if [ $RC -eq 0 ] && ! print -r -- "$OUT" | grep -q 'fetch failed'; then break; fi
  RC=1; echo "wrangler: $try failed, retrying"
done
print -r -- "$OUT" | tail -2
if [ $RC -ne 0 ]; then echo "wrangler deploy failed (the local UI is installed; run tools/deploy.sh --site-only to publish the website)" >&2; exit 1; fi
