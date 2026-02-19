#!/usr/bin/env bash
set -euo pipefail

ROOT="/home/xaint3198/codex-work"

if [ -f "$ROOT/app.pid" ]; then
  kill "$(cat "$ROOT/app.pid")" 2>/dev/null || true
  rm -f "$ROOT/app.pid"
fi

if [ -f "$ROOT/server.pid" ]; then
  kill "$(cat "$ROOT/server.pid")" 2>/dev/null || true
  rm -f "$ROOT/server.pid"
fi

echo "Stopped."
