#!/usr/bin/env bash
set -euo pipefail

ROOT="/home/xaint3198/codex-work"
NODE_BIN="/home/xaint3198/.nvm/versions/node/v24.13.1/bin"
export PATH="${NODE_BIN}:/usr/bin:/bin"
TMPDIR="${TMPDIR:-${ROOT}/.tmp}"
export TMPDIR
BACKEND_PORT="${BACKEND_PORT:-8787}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
PORT="${PORT:-${BACKEND_PORT}}"
export PORT

if [ ! -x "${NODE_BIN}/node" ]; then
  echo "No se encontro node en ${NODE_BIN}/node"
  exit 1
fi

mkdir -p "${TMPDIR}"

# stop any previous processes if pid files exist
if [ -f "${ROOT}/server.pid" ]; then
  kill "$(cat "${ROOT}/server.pid")" 2>/dev/null || true
  rm -f "${ROOT}/server.pid"
fi
if [ -f "${ROOT}/app.pid" ]; then
  kill "$(cat "${ROOT}/app.pid")" 2>/dev/null || true
  rm -f "${ROOT}/app.pid"
fi

kill_listeners() {
  local port="$1"
  local pids=""
  pids="$(lsof -tiTCP:"${port}" -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "${pids}" ]; then
    echo "Matando procesos en puerto ${port}: ${pids}"
    kill ${pids} 2>/dev/null || true
    sleep 1
  fi
}

kill_listeners "${BACKEND_PORT}"
kill_listeners "${FRONTEND_PORT}"

cd "${ROOT}/server"
# tsx uses IPC sockets that may be blocked; build and run compiled output
"${NODE_BIN}/npm" run build > /tmp/codex-server.log 2>&1 || true
HOST="${HOST:-0.0.0.0}" nohup "${NODE_BIN}/node" dist/index.js >> /tmp/codex-server.log 2>&1 &
echo $! > "${ROOT}/server.pid"

echo "Backend iniciando (log: /tmp/codex-server.log)"

# wait backend
backend_timeout=20
for i in $(seq 1 "${backend_timeout}"); do
  if ss -lnt 2>/dev/null | grep -q ":${BACKEND_PORT}"; then
    break
  fi
  sleep 1
done

if ! ss -lnt 2>/dev/null | grep -q ":${BACKEND_PORT}"; then
  echo "ERROR: backend no levanto en :${BACKEND_PORT}"
  echo "Ultimas lineas del log:"
  tail -n 40 /tmp/codex-server.log || true
  exit 1
fi

# backend may be listening before routes are fully ready
backend_health_timeout=20
for i in $(seq 1 "${backend_health_timeout}"); do
  if curl -fsS "http://127.0.0.1:${BACKEND_PORT}/health" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! curl -fsS "http://127.0.0.1:${BACKEND_PORT}/health" >/dev/null 2>&1; then
  echo "ERROR: backend no responde /health en :${BACKEND_PORT}"
  echo "Ultimas lineas del log:"
  tail -n 40 /tmp/codex-server.log || true
  exit 1
fi

cd "${ROOT}/app"
nohup "${NODE_BIN}/npm" run dev:web > /tmp/codex-app.log 2>&1 &
echo $! > "${ROOT}/app.pid"

echo "Frontend iniciando (log: /tmp/codex-app.log)"

# wait frontend
frontend_timeout=20
actual_frontend_port=""
for i in $(seq 1 "${frontend_timeout}"); do
  if ss -lnt 2>/dev/null | grep -q ":${FRONTEND_PORT}"; then
    actual_frontend_port="${FRONTEND_PORT}"
    break
  fi
  # If Vite picked another port, detect it from the log.
  actual_frontend_port="$(grep -m1 -o "http://localhost:[0-9]\+" /tmp/codex-app.log 2>/dev/null | grep -o "[0-9]\+")"
  if [ -n "${actual_frontend_port}" ]; then
    break
  fi
  sleep 1
done

if [ -z "${actual_frontend_port}" ]; then
  echo "ERROR: frontend no levanto en :${FRONTEND_PORT}"
  echo "Ultimas lineas del log:"
  tail -n 40 /tmp/codex-app.log || true
  exit 1
fi

echo "Listo."
echo "PC: http://127.0.0.1:${actual_frontend_port}"
