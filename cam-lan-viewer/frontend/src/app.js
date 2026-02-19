const state = {
  cameras: [],
  active: [],
  multiview: false,
  pollTimer: null
};

const cameraListEl = document.getElementById('cameraList');
const cameraForm = document.getElementById('cameraForm');
const statusBox = document.getElementById('statusBox');
const viewer = document.getElementById('viewer');
const scanBtn = document.getElementById('scanBtn');
const xiaomiBridgeBtn = document.getElementById('xiaomiBridgeBtn');
const anranPresetBtn = document.getElementById('anranPresetBtn');
const bridgeHealthBtn = document.getElementById('bridgeHealthBtn');
const refreshBtn = document.getElementById('refreshBtn');
const multiViewToggle = document.getElementById('multiViewToggle');

scanBtn.addEventListener('click', runDiscovery);
xiaomiBridgeBtn.addEventListener('click', provisionXiaomiAw300);
anranPresetBtn.addEventListener('click', provisionAnranIndoor24);
bridgeHealthBtn.addEventListener('click', checkXiaomiBridgeHealth);
refreshBtn.addEventListener('click', loadCameras);
multiViewToggle.addEventListener('change', () => {
  state.multiview = multiViewToggle.checked;
  renderViewer();
});

cameraForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(cameraForm);
  const body = Object.fromEntries(formData.entries());
  body.source = 'manual';

  if (!body.name || !body.protocol) {
    setStatus('Nombre y protocolo son obligatorios.', true);
    return;
  }

  const response = await fetch('/api/cameras', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const err = await response.json();
    setStatus(`Error al guardar cámara: ${err.error}`, true);
    return;
  }

  cameraForm.reset();
  setStatus('Cámara guardada.');
  await loadCameras();
});

function setStatus(text, isError = false) {
  statusBox.textContent = text;
  statusBox.classList.toggle('error', isError);
}

async function loadCameras() {
  const response = await fetch('/api/cameras');
  const data = await response.json();
  state.cameras = data.cameras || [];
  renderCameraList();
}

async function runDiscovery() {
  setStatus('Ejecutando discovery ONVIF/SSDP...');
  const response = await fetch('/api/discovery/run', { method: 'POST' });
  const data = await response.json();
  state.cameras = data.cameras || [];
  renderCameraList();
  setStatus(`Discovery finalizado: ${data.results.length} resultado(s).`);
}

function renderCameraList() {
  cameraListEl.innerHTML = '';

  if (state.cameras.length === 0) {
    cameraListEl.innerHTML = '<p>No hay cámaras aún.</p>';
    return;
  }

  for (const camera of state.cameras) {
    const card = document.createElement('article');
    card.className = 'camera-card';

    const title = document.createElement('h3');
    title.textContent = camera.name;

    const meta = document.createElement('p');
    meta.className = 'camera-meta';
    meta.textContent = [
      `ID: ${camera.id}`,
      `Origen: ${camera.source}`,
      `Protocolo: ${camera.protocol}`,
      camera.ip ? `IP: ${camera.ip}` : '',
      camera.manufacturer ? `Fab: ${camera.manufacturer}` : '',
      camera.model ? `Modelo: ${camera.model}` : '',
      camera.bridgeType ? `Bridge: ${camera.bridgeType}` : ''
    ]
      .filter(Boolean)
      .join(' | ');

    const actions = document.createElement('div');
    actions.className = 'camera-actions';

    const credBtn = document.createElement('button');
    credBtn.textContent = 'Credenciales';
    credBtn.onclick = () => askAndSaveCredentials(camera);

    const connectBtn = document.createElement('button');
    connectBtn.textContent = 'Conectar';
    connectBtn.onclick = () => startStream(camera.id);

    const stopBtn = document.createElement('button');
    stopBtn.textContent = 'Detener';
    stopBtn.onclick = () => stopStream(camera.id);

    const alertBtn = document.createElement('button');
    alertBtn.textContent = 'Alerta cama';
    alertBtn.onclick = () => configureBedAlert(camera.id, camera.name);

    const stopAlertBtn = document.createElement('button');
    stopAlertBtn.textContent = 'Stop alerta';
    stopAlertBtn.onclick = () => stopBedAlert(camera.id);

    actions.append(credBtn, connectBtn, stopBtn, alertBtn, stopAlertBtn);
    card.append(title, meta, actions);
    cameraListEl.appendChild(card);
  }
}

async function askAndSaveCredentials(camera) {
  if (camera.protocol === 'xiaomi_bridge') {
    const wantsCredentials = window.confirm(
      'Xiaomi Bridge normalmente no requiere credenciales en la app. ¿Quieres guardar usuario/password de todas formas?'
    );
    if (!wantsCredentials) {
      setStatus('Sin credenciales: se usará RTSP del bridge.');
      return;
    }
  }

  const username = window.prompt(`Usuario para ${camera.name}:`, 'admin');
  if (!username) return;
  const password = window.prompt(`Password para ${camera.name}:`, '');
  if (!password) return;

  const response = await fetch(`/api/cameras/${camera.id}/credentials`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password })
  });

  if (!response.ok) {
    const err = await response.json();
    setStatus(`No se pudieron guardar credenciales: ${err.error}`, true);
    return;
  }

  setStatus('Credenciales guardadas de forma local y cifrada.');
}

async function startStream(cameraId) {
  const response = await fetch(`/api/streams/${cameraId}/start`, { method: 'POST' });
  const data = await response.json();

  if (!response.ok) {
    setStatus(`No se pudo conectar: ${data.error}`, true);
    return;
  }

  if (!state.active.includes(cameraId)) {
    if (!state.multiview) {
      state.active = [cameraId];
    } else if (state.active.length < 4) {
      state.active.push(cameraId);
    } else {
      setStatus('Multi-view soporta hasta 4 cámaras en este MVP.', true);
      return;
    }
  }

  setStatus(`Conectando cámara ${cameraId}...`);
  renderViewer();
  startPolling();
}

async function stopStream(cameraId) {
  await fetch(`/api/streams/${cameraId}/stop`, { method: 'POST' });
  state.active = state.active.filter((id) => id !== cameraId);
  renderViewer();
  setStatus(`Stream detenido: ${cameraId}`);
}

async function configureBedAlert(cameraId, cameraName) {
  const currentResp = await fetch(`/api/alerts/bed/${cameraId}`);
  const currentPayload = await currentResp.json().catch(() => ({}));
  if (!currentResp.ok) {
    setStatus(`No se pudo leer alerta de cama: ${currentPayload.error || 'error desconocido'}`, true);
    return;
  }

  const current = currentPayload.config || {};
  const subjectName = window.prompt('Nombre del sujeto para alertas:', current.subjectName || 'Ita');
  if (subjectName === null) return;
  const topic = window.prompt(
    `Canal ntfy para ${cameraName} (secreto):`,
    current.ntfyTopic || 'abue-alerta-canal-secreto'
  );
  if (!topic) return;

  const thresholdRaw = window.prompt(
    'Sensibilidad movimiento (2-60, menor=mas sensible):',
    String(current.motionThreshold || 14)
  );
  if (thresholdRaw === null) return;
  const threshold = Number(thresholdRaw);

  const cooldownRaw = window.prompt(
    'Cooldown alerta en segundos (para no spamear):',
    String(current.cooldownSec || 25)
  );
  if (cooldownRaw === null) return;
  const cooldownSec = Number(cooldownRaw);

  const configResponse = await fetch(`/api/alerts/bed/${cameraId}/config`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      enabled: true,
      subjectName: subjectName.trim() || 'Ita',
      ntfyTopic: topic.trim(),
      motionThreshold: Number.isFinite(threshold) ? threshold : 14,
      cooldownSec: Number.isFinite(cooldownSec) ? cooldownSec : 25
    })
  });
  const configData = await configResponse.json().catch(() => ({}));
  if (!configResponse.ok) {
    setStatus(`No se pudo guardar alerta: ${configData.error || 'error desconocido'}`, true);
    return;
  }

  const startResponse = await fetch(`/api/alerts/bed/${cameraId}/start`, { method: 'POST' });
  const startData = await startResponse.json().catch(() => ({}));
  if (!startResponse.ok) {
    setStatus(`No se pudo iniciar alerta de cama: ${startData.error || 'error desconocido'}`, true);
    return;
  }

  setStatus(`Alerta de cama activa para ${subjectName.trim() || 'Ita'} en ${cameraName}.`);
}

async function stopBedAlert(cameraId) {
  const response = await fetch(`/api/alerts/bed/${cameraId}/stop`, { method: 'POST' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    setStatus(`No se pudo detener alerta: ${data.error || 'error desconocido'}`, true);
    return;
  }
  setStatus(`Alerta detenida para ${cameraId}.`);
}

function renderViewer() {
  viewer.innerHTML = '';
  viewer.className = `viewer ${state.multiview ? 'multi' : 'single'}`;

  const activeIds = state.multiview ? state.active.slice(0, 4) : state.active.slice(0, 1);
  if (activeIds.length === 0) {
    viewer.innerHTML = '<p>Selecciona una cámara y presiona Conectar.</p>';
    return;
  }

  for (const id of activeIds) {
    const camera = state.cameras.find((item) => item.id === id);
    const tile = document.createElement('div');
    tile.className = 'tile';

    const title = document.createElement('h4');
    title.textContent = camera ? camera.name : id;

    const video = document.createElement('video');
    video.autoplay = true;
    video.controls = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', 'true');

    const src = `/hls/${id}/index.m3u8`;
    attachVideo(video, src);

    tile.append(title, video);
    viewer.appendChild(tile);
  }
}

function attachVideo(video, src) {
  if (window.Hls && window.Hls.isSupported()) {
    const hls = new window.Hls({
      lowLatencyMode: true,
      maxBufferLength: 8,
      liveSyncDurationCount: 2,
      liveMaxLatencyDurationCount: 5,
      liveDurationInfinity: true,
      backBufferLength: 30
    });
    let recoverAttempts = 0;
    const keepAtLiveEdge = () => {
      const livePos = hls.liveSyncPosition;
      if (!livePos || !Number.isFinite(video.currentTime)) return;
      const lag = livePos - video.currentTime;
      if (lag > 6) {
        video.currentTime = Math.max(0, livePos - 1);
      }
    };

    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      video.play().catch(() => {});
    });
    hls.on(window.Hls.Events.LEVEL_LOADED, (_event, data) => {
      if (data?.details?.live) {
        keepAtLiveEdge();
      }
    });
    video.addEventListener('waiting', keepAtLiveEdge);
    video.addEventListener('stalled', keepAtLiveEdge);
    video.addEventListener('ended', () => {
      keepAtLiveEdge();
      video.play().catch(() => {});
    });
    hls.on(window.Hls.Events.ERROR, (_event, data) => {
      if (data?.fatal) {
        setStatus('Error de reproducción, intentando reconectar...', true);
        if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
          return;
        }

        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }

        recoverAttempts += 1;
        hls.destroy();
        if (recoverAttempts <= 3) {
          window.setTimeout(() => attachVideo(video, src), 800);
        }
      }
    });
    return;
  }

  video.src = src;
}

function startPolling() {
  if (state.pollTimer) {
    window.clearInterval(state.pollTimer);
  }

  state.pollTimer = window.setInterval(async () => {
    for (const cameraId of state.active) {
      const response = await fetch(`/api/streams/${cameraId}/status`);
      const status = await response.json();
      if (status.status === 'error') {
        setStatus(`Cámara ${cameraId} con error: ${status.lastError}. Reintentando...`, true);
      }
      if (status.status === 'live') {
        setStatus('En vivo');
      }
    }
  }, 3000);
}

async function checkXiaomiBridgeHealth() {
  setStatus('Verificando bridge Xiaomi...');
  try {
    const [healthResponse, diagnosticResponse] = await Promise.all([
      fetch('/api/bridges/xiaomi/health'),
      fetch('/api/bridges/xiaomi/diagnostics')
    ]);
    const data = await healthResponse.json().catch(() => ({}));
    const diagnostics = await diagnosticResponse.json().catch(() => ({}));
    const missingHints = Array.isArray(diagnostics?.hints) ? diagnostics.hints.join(' ') : '';

    if (!diagnosticResponse.ok) {
      setStatus('No se pudo obtener diagnóstico de variables Xiaomi.', true);
      return;
    }

    if (!healthResponse.ok) {
      setStatus(
        `Bridge no disponible: ${data.error || 'sin respuesta'} (${data.checkUrl || 'URL no configurada'}). ${missingHints}`,
        true
      );
      return;
    }

    const envOk =
      diagnostics?.required?.MILOCO_PASSWORD &&
      diagnostics?.required?.CAMERA_ID &&
      diagnostics?.required?.RTSP_URL;
    if (!envOk) {
      setStatus(
        `Bridge OK en ${data.checkUrl}, pero faltan variables para micam. ${missingHints}`,
        true
      );
      return;
    }

    setStatus(`Bridge OK en ${data.checkUrl}. RTSP por defecto: ${data.rtspUrl}. ${data.hint || ''}`);
  } catch (err) {
    setStatus(
      `Error de conexión con el bridge/backend: ${err instanceof Error ? err.message : 'falló la petición'}.`,
      true
    );
  }
}

async function provisionXiaomiAw300() {
  const name = window.prompt('Nombre para la cámara Xiaomi AW300:', 'Xiaomi AW300 (Bridge)');
  if (name === null) return;
  const ip = window.prompt('IP local de la cámara Xiaomi (opcional):', '');
  if (ip === null) return;
  const rtspUrl = window.prompt('RTSP del bridge (go2rtc/micam):', 'rtsp://127.0.0.1:8554/aw300');
  if (rtspUrl === null) return;

  setStatus('Provisionando Xiaomi AW300 en modo bridge...');
  const response = await fetch('/api/bridges/xiaomi/provision-aw300', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: name.trim() || 'Xiaomi AW300 (Bridge)',
      ip: ip.trim() || undefined,
      rtspUrl: rtspUrl.trim()
    })
  });
  const payload = await response.json();
  if (!response.ok) {
    setStatus(`No se pudo provisionar AW300: ${payload.error || 'error desconocido'}`, true);
    return;
  }

  setStatus(`AW300 configurada: ${payload.name}. Puedes presionar Conectar.`);
  await loadCameras();
}

async function provisionAnranIndoor24() {
  const name = window.prompt('Nombre para la cámara ANRAN:', 'ANRAN Indoor Security Camera 2.4G');
  if (name === null) return;
  const ip = window.prompt('IP local de la ANRAN (recomendado):', '');
  if (ip === null) return;
  const rtspDefault = ip.trim() ? `rtsp://${ip.trim()}:554/live/ch00_0` : 'rtsp://192.168.1.50:554/live/ch00_0';
  const rtspUrl = window.prompt('RTSP URL de ANRAN:', rtspDefault);
  if (rtspUrl === null) return;
  const onvifDefault = ip.trim() ? `http://${ip.trim()}/onvif/device_service` : 'http://192.168.1.50/onvif/device_service';
  const onvifEndpoint = window.prompt('ONVIF endpoint (opcional):', onvifDefault);
  if (onvifEndpoint === null) return;

  setStatus('Provisionando ANRAN Indoor 2.4G...');
  const response = await fetch('/api/cameras/presets/anran-indoor-24', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: name.trim() || 'ANRAN Indoor Security Camera 2.4G',
      ip: ip.trim() || undefined,
      rtspUrl: rtspUrl.trim(),
      onvifEndpoint: onvifEndpoint.trim() || undefined
    })
  });
  const payload = await response.json();
  if (!response.ok) {
    setStatus(`No se pudo provisionar ANRAN: ${payload.error || 'error desconocido'}`, true);
    return;
  }

  setStatus(`ANRAN configurada: ${payload.name}. Guarda credenciales y presiona Conectar.`);
  await loadCameras();
}

loadCameras();
