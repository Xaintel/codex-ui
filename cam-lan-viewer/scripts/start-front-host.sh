#!/usr/bin/env bash
set -e
pkill -f 'dist/backend/src/index.js' || true
cd /home/xaint3198/codex-work/cam-lan-viewer
NODE_BIN="${NODE_BIN:-/home/xaint3198/.nvm/versions/node/v24.13.1/bin/node}"
nohup setsid env HOST=0.0.0.0 PORT=43120 "$NODE_BIN" dist/backend/src/index.js </dev/null >/tmp/cam-lan-viewer.log 2>&1 &
disown || true
sleep 1
ss -ltn | grep 43120 || true
head -n 5 /tmp/cam-lan-viewer.log || true
