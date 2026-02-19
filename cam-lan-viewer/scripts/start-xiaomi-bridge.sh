#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPTS_DIR="${ROOT_DIR}/scripts"
COMPOSE_FILE="${SCRIPTS_DIR}/docker-compose.xiaomi-bridge.yml"
GO2RTC_FILE="${SCRIPTS_DIR}/go2rtc.yaml"
ENV_FILE="${SCRIPTS_DIR}/.env"

if ! command -v docker >/dev/null 2>&1; then
  echo "docker no encontrado en PATH"
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "docker compose no disponible"
  exit 1
fi

if [ ! -f "${GO2RTC_FILE}" ]; then
  cp "${SCRIPTS_DIR}/go2rtc.example.yaml" "${GO2RTC_FILE}"
  echo "Creado ${GO2RTC_FILE} desde plantilla"
fi

if [ ! -f "${ENV_FILE}" ]; then
  cat > "${ENV_FILE}" <<'EOF'
# Miloco WebUI password in md5 lowercase (required for micam1)
MILOCO_PASSWORD=
# Xiaomi camera DID (required for micam1)
CAMERA_ID=
# go2rtc target stream RTSP (required for micam1)
RTSP_URL=rtsp://go2rtc:8554/aw300
VIDEO_CODEC=hevc
STREAM_CHANNEL=0
TZ=America/Santiago
EOF
  echo "Creado ${ENV_FILE} con plantilla."
fi

docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d miloco go2rtc

MILOCO_PASSWORD_VAL="$(grep -E '^MILOCO_PASSWORD=' "${ENV_FILE}" | cut -d'=' -f2- || true)"
CAMERA_ID_VAL="$(grep -E '^CAMERA_ID=' "${ENV_FILE}" | cut -d'=' -f2- || true)"
RTSP_URL_VAL="$(grep -E '^RTSP_URL=' "${ENV_FILE}" | cut -d'=' -f2- || true)"

if [ -n "${MILOCO_PASSWORD_VAL}" ] && [ -n "${CAMERA_ID_VAL}" ] && [ -n "${RTSP_URL_VAL}" ]; then
  docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d micam1
else
  echo "micam1 no iniciado: faltan MILOCO_PASSWORD/CAMERA_ID/RTSP_URL en ${ENV_FILE}"
fi

echo "Bridge Xiaomi iniciado."
echo "Health go2rtc: http://127.0.0.1:1984"
echo "Miloco WebUI: https://127.0.0.1:8000"
echo "RTSP destino AW300: rtsp://127.0.0.1:8554/aw300"
