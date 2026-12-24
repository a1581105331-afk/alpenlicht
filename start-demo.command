#!/bin/zsh
set -eu
cd "${0:A:h}"
export HOST=127.0.0.1 PORT=8787 DATA_DIR="$PWD/data"
unset TRUST_PROXY PUBLIC_ORIGIN
url="http://$HOST:$PORT/"
if curl -fsS --max-time 2 "$url" 2>/dev/null | grep -q '雪岭之夜 · Alpenlicht'; then
  print "小镇已经启动。请在浏览器打开 $url"
  exit 0
fi
if [[ ! -f dist/index.html ]]; then
  print '缺少 dist/index.html，请先在完整项目里运行 npm ci 和 npm run build。'
  exit 1
fi
for exe in "${commands[node]-}" "$HOME"/.nvm/versions/node/v*/bin/node(NOn) /opt/homebrew/bin/node /usr/local/bin/node; do
  [[ -x "$exe" ]] || continue
  if "$exe" -e 'let [major,minor]=process.versions.node.split(".").map(Number);process.exit((major>=24 || (major===22 && minor>=13))?0:1)' 2>/dev/null; then
    print "启动后，请在浏览器打开 $url"
    print "保留这个窗口，按 Control+C 即可停止。"
    exec "$exe" server.mjs
  fi
done
print '请先安装 Node.js 24 或 22.13 以上的 22.x 版本。'
exit 1
