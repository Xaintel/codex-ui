# Cam LAN Viewer (MVP)

Aplicativo local-first para ver en PC las camaras IP de tu misma red LAN/Wi-Fi, sin usar celular.

## Seguridad y alcance

- Solo para camaras propias o autorizadas.
- No hay bypass de autenticacion, exploits, credenciales adivinadas ni acceso a terceros.
- El stream usa credenciales provistas por el usuario.
- La app escucha por defecto en `127.0.0.1`.

## Spec Final (GUARDIAN)

- OS objetivo MVP: Windows 10/11.
- Tipo de app: Web local (backend Node + UI en navegador local).
- Protocolos objetivo: ONVIF Discovery (WS-Discovery), SSDP/UPnP, RTSP y bridge Xiaomi opcional.
- DoD:
  - Descubre camaras LAN o permite agregarlas manualmente.
  - Guarda credenciales por camara (cifrado local AES-256-GCM).
  - Muestra video en vivo desde PC (relay local RTSP->HLS).

## Arquitectura (ARQUITECTO)

Componentes:

- `backend/src/discovery`: descubrimiento ONVIF + SSDP.
- `backend/src/api`: endpoints internos REST.
- `backend/src/streaming`: relay de `ffmpeg` RTSP -> HLS con reconexion.
- `backend/src/storage`: persistencia JSON + credenciales cifradas.
- `frontend/src`: UI local para listar/alta/conexion/visualizacion.

Endpoints internos:

- `GET /api/health`
- `GET /api/cameras`
- `POST /api/cameras`
- `PUT /api/cameras/:id/credentials`
- `POST /api/discovery/run`
- `POST /api/streams/:cameraId/start`
- `POST /api/streams/:cameraId/stop`
- `GET /api/streams/:cameraId/status`
- `GET /api/bridges/xiaomi/health`
- `POST /api/bridges/xiaomi/provision-aw300`
- `GET /hls/:cameraId/index.m3u8`

## Requisitos

- Node.js 20+
- `ffmpeg` disponible en PATH

Windows (PowerShell) ejemplo para verificar:

```powershell
ffmpeg -version
node -v
```

## Ejecutar en modo dev

```bash
npm install
npm run dev
```

Abrir:

- `http://127.0.0.1:43120`

## Build y ejecucion

```bash
npm run build
npm start
```

## Packaging Windows (primero)

```bash
npm run package:win
```

Esto genera carpeta en `release/` con:

- `dist/`
- `backend/data` y `backend/runtime`
- `run.bat`

## Flujo de uso

1. Click en `Discovery ONVIF/SSDP` para detectar camaras LAN.
2. Si no aparece, usar `Agregar Camara Manual`.
3. En la camara, click `Credenciales` e ingresar usuario/password.
4. Click `Conectar` para iniciar stream en vivo.
5. Opcional: activar `Multi-view 2x2`.

## Agregar camara manualmente

- Completa:
  - `Nombre`
  - `Protocolo` (`RTSP` o `ONVIF`)
  - `RTSP URL` (si aplica), por ejemplo: `rtsp://192.168.1.50:554/stream1`
  - `ONVIF endpoint` (si aplica), por ejemplo: `http://192.168.1.50/onvif/device_service`

Nota: para ONVIF sin URL RTSP expuesta, el MVP puede no reproducir video directo hasta definir URL RTSP oficial del dispositivo.

## Limitaciones conocidas

- Algunas camaras son cloud-only y no exponen RTSP/ONVIF local.
- En esos casos, este MVP no hace ingenieria inversa: solo soporta integraciones por APIs oficiales del fabricante con login/token del usuario.
- ONVIF Media Profile para obtener RTSP automaticamente no esta completo en este MVP (se prioriza RTSP conocido/manual).

## Tests (QA)

```bash
npm test
```

Cobertura MVP:

- API base (`health`, alta/listado de camaras, validacion credenciales).
- Discovery con mocks de ONVIF/SSDP.
- Validaciones de configuracion basica.

## Configuracion adicional

Variables de entorno opcionales:

- `HOST` (default `127.0.0.1`)
- `PORT` (default `43120`)
- `FFMPEG_PATH` (default `ffmpeg`)
- `DATA_DIR` (default `backend/data`)
- `RUNTIME_DIR` (default `backend/runtime`)
- `EPHEMERAL_STORAGE` (default `false`) -> `1/true/yes/on` para no persistir cámaras, credenciales ni alertas (todo en memoria)
- `HLS_TIME_SEC` (default `2`) -> duración de segmento HLS (menor = menos buffer en disco)
- `HLS_LIST_SIZE` (default `3`) -> cantidad de segmentos a mantener
- `HLS_DELETE_THRESHOLD` (default `1`) -> borrar segmentos antiguos lo antes posible
- `STREAM_HEIGHT` (default `720`) -> altura de salida para el stream HLS (menor = menos CPU/mem)
- `CREDENTIALS_SECRET` (opcional; si no existe, se genera `backend/data/secret.key`)
- `XIAOMI_BRIDGE_HEALTH_URL` (default `http://127.0.0.1:1984`)
- `XIAOMI_BRIDGE_RTSP_URL` (default `rtsp://127.0.0.1:8554/aw300`)
- `XIAOMI_BRIDGE_HEALTH_TIMEOUT_MS` (default `2500`)

## Integracion Xiaomi AW300 (bridge)

La AW300 suele operar con Xiaomi Home/cloud. En este MVP la integracion se hace por bridge local no oficial + go2rtc.

1. Levantar bridge:

```bash
cd scripts
./start-xiaomi-bridge.sh
```

2. Verificar bridge:
- `http://127.0.0.1:1984`
- `rtsp://127.0.0.1:8554/aw300`

3. Completar Miloco/micam:
- Abrir `https://127.0.0.1:8000` (aceptar certificado local).
- Definir password en Miloco y vincular cuenta Xiaomi.
- Obtener `CAMERA_ID` (DID) desde Miloco.
- Editar `scripts/.env`:
  - `MILOCO_PASSWORD` (md5 lower del password de Miloco)
  - `CAMERA_ID`
  - `RTSP_URL=rtsp://go2rtc:8554/aw300`
- Reiniciar micam:
```bash
cd scripts
docker compose --env-file .env -f docker-compose.xiaomi-bridge.yml up -d micam1
```

4. En la app web:
- Click en `Estado Bridge Xiaomi`
- Click en `Config Xiaomi AW300`
- Click en `Conectar`

### Diagnostico rapido Xiaomi/Miloco

Si la sesion Xiaomi esta iniciada pero no aparece camara:

1. Verifica `scripts/.env`:
   - `MILOCO_PASSWORD` (md5 lowercase del password de Miloco)
   - `CAMERA_ID` (DID real de camara en Miloco)
   - `RTSP_URL` (por ejemplo `rtsp://go2rtc:8554/aw300`)
2. Reinicia micam:
```bash
cd scripts
docker compose --env-file .env -f docker-compose.xiaomi-bridge.yml up -d micam1
```
3. En la app, usa `Estado Bridge Xiaomi`: ahora muestra diagnostico de variables faltantes (`/api/bridges/xiaomi/diagnostics`).
4. Si sigue fallando, revisa logs:
```bash
rg -n "Failed to refresh MiOT cameras|Failed to get MiOT camera list" scripts/miloco/log/*.log
```

### Preset ANRAN Indoor 2.4G

En la barra superior puedes usar `Agregar ANRAN 2.4G` para crear una camara con preset:

- Fabricante: `ANRAN`
- Modelo: `Indoor Security Camera 2.4G`
- RTSP por defecto: `rtsp://<IP>:554/live/ch00_0`
- ONVIF por defecto: `http://<IP>/onvif/device_service`

## Legal

Usa esta app solo con dispositivos propios o bajo autorizacion explicita.
