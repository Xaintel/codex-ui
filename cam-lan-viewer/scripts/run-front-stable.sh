#!/usr/bin/env bash
set -euo pipefail
cd /home/xaint3198/codex-work/cam-lan-viewer
pkill -f 'dist/backend/src/index.js' || true
NODE_BIN="${NODE_BIN:-/home/xaint3198/.nvm/versions/node/v24.13.1/bin/node}"
nohup setsid env HOST=0.0.0.0 PORT=43120 "$NODE_BIN" dist/backend/src/index.js </dev/null >/tmp/cam-lan-viewer.log 2>&1 &
disown || true
echo $! > /tmp/cam-lan-viewer.pid
sleep 1
ss -ltn | grep 43120 || true
