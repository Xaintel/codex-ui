import { initRealtimeVoice } from './realtimeVoice';

const storedBackend = localStorage.getItem('backend_url');
const explicitBackend =
  (window as any).desktopEnv?.backendUrl || (import.meta as any).env?.VITE_BACKEND_URL || '';
const defaultOrigin =
  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
const proxyBase = `${defaultOrigin}/api`;
const directBackend = typeof window !== 'undefined' ? `http://${window.location.hostname}:8787` : 'http://localhost:8787';
const directLocalBackend = 'http://127.0.0.1:8787';
const backendBase = explicitBackend || storedBackend || directLocalBackend;
const realtimeBackendBase = explicitBackend || storedBackend || directLocalBackend;
const themeBtn = document.getElementById('themeBtn') as HTMLButtonElement | null;

const statusDot = document.getElementById('statusDot') as HTMLSpanElement;
const statusText = document.getElementById('statusText') as HTMLSpanElement;
const chatMessages = document.getElementById('chatMessages') as HTMLDivElement;
const emptyState = document.getElementById('emptyState') as HTMLDivElement;
const promptInput = document.getElementById('promptInput') as HTMLTextAreaElement;
const chatPanel = document.getElementById('chatPanel') as HTMLDivElement;
const composer = document.querySelector('.composer') as HTMLDivElement;
const boardPanel = document.getElementById('boardPanel') as HTMLDivElement;
const flowPanel = document.getElementById('flowPanel') as HTMLDivElement;
const boardBtn = document.getElementById('boardBtn') as HTMLButtonElement | null;
const flowBtn = document.getElementById('flowBtn') as HTMLButtonElement | null;
const gitConnectBtn = document.getElementById('gitConnectBtn') as HTMLButtonElement | null;
const gitPushBtn = document.getElementById('gitPushBtn') as HTMLButtonElement | null;
const flowFocusBtn = document.getElementById('flowFocusBtn') as HTMLButtonElement | null;
const flowRouteBtn = document.getElementById('flowRouteBtn') as HTMLButtonElement | null;
const boardAddTaskBtn = document.getElementById('boardAddTaskBtn') as HTMLButtonElement | null;
const boardRefreshBtn = document.getElementById('boardRefreshBtn') as HTMLButtonElement | null;
const agentTaskForm = document.getElementById('agentTaskForm') as HTMLFormElement | null;
const boardTaskTitleInput = document.getElementById('boardTaskTitleInput') as HTMLInputElement | null;
const boardTaskOwnerSelect = document.getElementById('boardTaskOwnerSelect') as HTMLSelectElement | null;
const boardTaskNoteInput = document.getElementById('boardTaskNoteInput') as HTMLInputElement | null;
const threadList = document.getElementById('threadList') as HTMLDivElement;
const shortcutList = document.getElementById('shortcutList') as HTMLDivElement;
const agentList = document.getElementById('agentList') as HTMLDivElement;
const taskQueue = document.getElementById('taskQueue') as HTMLDivElement;
const flowList = document.getElementById('flowList') as HTMLDivElement;
const flowEditor = document.getElementById('flowEditor') as HTMLDivElement;
const flowRunList = document.getElementById('flowRunList') as HTMLDivElement;
const flowInspector = document.getElementById('flowInspector') as HTMLDivElement;
const flowLibraryNodeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('.workflow-lib-item[data-flow-node-type]')
);
const agentBoard = document.getElementById('agentBoard') as HTMLDivElement;
const attachmentTray = document.getElementById('attachmentTray') as HTMLDivElement;
const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const imageInput = document.getElementById('imageInput') as HTMLInputElement;
const cameraInput = document.getElementById('cameraInput') as HTMLInputElement;
const screenShareBtn = document.getElementById('screenShareBtn') as HTMLButtonElement | null;
const screenCaptureBtn = document.getElementById('screenCaptureBtn') as HTMLButtonElement | null;
const screenSharePanel = document.getElementById('screenSharePanel') as HTMLDivElement | null;
const screenSharePreview = document.getElementById('screenSharePreview') as HTMLVideoElement | null;
const screenShareStatus = document.getElementById('screenShareStatus') as HTMLSpanElement | null;
const voiceBtn = document.getElementById('voiceBtn') as HTMLButtonElement | null;
const voiceAutoSend = document.getElementById('voiceAutoSend') as HTMLInputElement | null;
const voiceAutoSpeak = document.getElementById('voiceAutoSpeak') as HTMLInputElement | null;
const voiceStatus = document.getElementById('voiceStatus') as HTMLDivElement | null;
const voiceRealtimeBtn = document.getElementById('voiceRealtimeBtn') as HTMLButtonElement | null;
const voiceLocalMode = document.getElementById('voiceLocalMode') as HTMLInputElement | null;
const voiceProfileSelect = document.getElementById('voiceProfileSelect') as HTMLSelectElement | null;
const voiceStateLabel = document.getElementById('voiceStateLabel') as HTMLSpanElement | null;
const networkBadge = document.getElementById('networkBadge') as HTMLSpanElement | null;
const reconnectBadge = document.getElementById('reconnectBadge') as HTMLSpanElement | null;
const inputMeter = document.getElementById('inputMeter') as HTMLDivElement | null;
const outputMeter = document.getElementById('outputMeter') as HTMLDivElement | null;
const subtitleUser = document.getElementById('subtitleUser') as HTMLSpanElement | null;
const subtitleAssistant = document.getElementById('subtitleAssistant') as HTMLSpanElement | null;
const mobileNavBtn = document.getElementById('mobileNavBtn') as HTMLButtonElement | null;
const mobilePanelsBtn = document.getElementById('mobilePanelsBtn') as HTMLButtonElement | null;
const mobileDrawerBackdrop = document.getElementById('mobileDrawerBackdrop') as HTMLDivElement | null;
const mobileRateCard = document.getElementById('tksIndicatorMobile') as HTMLDivElement | null;
const mobileRateToggle = document.getElementById('mobileRateToggle') as HTMLButtonElement | null;
const themeStorageKey = 'theme_preference';

type RateLimitCardElements = {
  alert: HTMLSpanElement;
  percent: HTMLSpanElement;
  summary: HTMLSpanElement;
  bar: HTMLDivElement;
  note: HTMLDivElement;
  primaryLabel: HTMLSpanElement;
  primaryValue: HTMLSpanElement;
  secondaryLabel: HTMLSpanElement;
  secondaryValue: HTMLSpanElement;
};

function getRateLimitCardElements(suffix = ''): RateLimitCardElements | null {
  const alert = document.getElementById(`tksAlert${suffix}`) as HTMLSpanElement | null;
  const percent = document.getElementById(`tksPercent${suffix}`) as HTMLSpanElement | null;
  const summary = document.getElementById(`tksSummary${suffix}`) as HTMLSpanElement | null;
  const bar = document.getElementById(`tksBar${suffix}`) as HTMLDivElement | null;
  const note = document.getElementById(`tksNote${suffix}`) as HTMLDivElement | null;
  const primaryLabel = document.getElementById(`tksPrimaryLabel${suffix}`) as HTMLSpanElement | null;
  const primaryValue = document.getElementById(`tksPrimaryValue${suffix}`) as HTMLSpanElement | null;
  const secondaryLabel = document.getElementById(`tksSecondaryLabel${suffix}`) as HTMLSpanElement | null;
  const secondaryValue = document.getElementById(`tksSecondaryValue${suffix}`) as HTMLSpanElement | null;

  if (
    !alert ||
    !percent ||
    !summary ||
    !bar ||
    !note ||
    !primaryLabel ||
    !primaryValue ||
    !secondaryLabel ||
    !secondaryValue
  ) {
    return null;
  }

  return {
    alert,
    percent,
    summary,
    bar,
    note,
    primaryLabel,
    primaryValue,
    secondaryLabel,
    secondaryValue
  };
}

const rateLimitCards = [getRateLimitCardElements(), getRateLimitCardElements('Mobile')].filter(
  (card): card is RateLimitCardElements => Boolean(card)
);

type ThemeMode = 'dark' | 'light';

function applyTheme(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme;
  if (themeBtn) {
    themeBtn.textContent = theme === 'dark' ? 'Modo claro' : 'Modo oscuro';
  }
}

function initTheme() {
  const storedTheme = localStorage.getItem(themeStorageKey) as ThemeMode | null;
  const theme: ThemeMode = storedTheme === 'light' ? 'light' : 'dark';
  applyTheme(theme);
}

let currentThreadId: string | null = null;
let cachedAgents: { id: string; name: string; role: string; status: string }[] = [];
let cachedTasks: any[] = [];
let cachedFlows: Flow[] = [];
let selectedFlowId: string | null = null;
let selectedFlowNodeId: string | null = null;
let selectedFlowEdgeId: string | null = null;
let activeMainView: 'chat' | 'board' | 'flows' = 'chat';
let activeFlowRun: FlowRun | null = null;
let flowRunLoading = false;
type PendingAttachment = {
  id: string;
  originalName: string;
  mimetype?: string;
  previewUrl?: string;
};
let pendingAttachments: PendingAttachment[] = [];
let lastHistorySignature = '';
let lastThreadSignature = '';
let syncInFlight = false;
let syncTimer: number | null = null;
let thinkingMessageEl: HTMLDivElement | null = null;
const studioRouteHash = '#/studio';
let speechRecognition: any | null = null;
let voiceListening = false;
let voiceRecorder: MediaRecorder | null = null;
let voiceRecorderStream: MediaStream | null = null;
let voiceRecorderChunks: BlobPart[] = [];
let voiceTranscribing = false;
let voiceSessionFinalText = '';
let voiceSessionInterimText = '';
let voiceSilenceTimer: number | null = null;
let voiceStopRequested = false;
let screenShareStream: MediaStream | null = null;

type ThreadSummary = {
  id: string;
  title: string;
  updatedAt: string;
};

type ThreadDetails = {
  messages: { role: string; content: string }[];
};

type FlowNodeType = 'trigger' | 'agent' | 'condition' | 'output';
type FlowNode = {
  id: string;
  type: FlowNodeType;
  label: string;
  config?: Record<string, string>;
};
type FlowEdge = {
  id: string;
  source: string;
  target: string;
  condition?: 'any' | 'yes' | 'no';
};
type Flow = {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'active';
  nodes: FlowNode[];
  edges: FlowEdge[];
  updatedAt: string;
};
type FlowRunStep = {
  nodeId?: string;
  nodeLabel: string;
  status: string;
  output: string;
};
type FlowRun = {
  id: string;
  flowId: string;
  status: string;
  startedAt: string;
  finishedAt: string;
  steps: FlowRunStep[];
  error?: string;
};

type RateLimitWindow = {
  usedPercent: number;
  resetsAt?: number | null;
  windowDurationMins?: number | null;
};

type RateLimitSnapshot = {
  primary?: RateLimitWindow | null;
  secondary?: RateLimitWindow | null;
};

type RateLimitsResponse = {
  rateLimits?: RateLimitSnapshot | null;
  rateLimitsByLimitId?: Record<string, RateLimitSnapshot> | null;
};

type GitStatus = {
  connected: boolean;
  isRepo: boolean;
  branch: string;
  remote: string;
  dirty: boolean;
};

type GitPushResponse = {
  ok: boolean;
  committed: boolean;
  commit: string;
  branch: string;
  remote: string;
};

function setStatus(ok: boolean, label: string) {
  statusDot.style.background = ok ? '#1fb38a' : '#ff6b6b';
  statusText.textContent = label;
}

function setVoiceStatus(label: string) {
  if (!voiceStatus) return;
  voiceStatus.textContent = `Voz: ${label}`;
}

function clearVoiceSilenceTimer() {
  if (voiceSilenceTimer !== null) {
    window.clearTimeout(voiceSilenceTimer);
    voiceSilenceTimer = null;
  }
}

function resetVoiceSessionTranscript() {
  voiceSessionFinalText = '';
  voiceSessionInterimText = '';
}

function getVoiceSessionTranscript() {
  return `${voiceSessionFinalText} ${voiceSessionInterimText}`.replace(/\s+/g, ' ').trim();
}

function renderVoiceSessionTranscript() {
  const transcript = getVoiceSessionTranscript();
  if (transcript) {
    promptInput.value = transcript;
  }
}

function queueVoiceAutoSendAfterSilence() {
  clearVoiceSilenceTimer();
  if (!voiceAutoSend?.checked) return;
  voiceSilenceTimer = window.setTimeout(() => {
    voiceSilenceTimer = null;
    const transcript = getVoiceSessionTranscript();
    if (!transcript) return;
    if (thinkingMessageEl) {
      queueVoiceAutoSendAfterSilence();
      return;
    }
    promptInput.value = transcript;
    resetVoiceSessionTranscript();
    setVoiceStatus('enviando…');
    void sendMessage();
  }, 900);
}

function setScreenShareStatus(label: string, isError = false) {
  if (!screenShareStatus) return;
  screenShareStatus.textContent = `Pantalla: ${label}`;
  screenShareStatus.classList.toggle('is-error', isError);
}

function setScreenShareActive(active: boolean) {
  if (screenShareBtn) {
    screenShareBtn.textContent = active ? '■ Detener pantalla' : '🖥 Compartir pantalla';
    screenShareBtn.classList.toggle('is-active', active);
  }
  if (screenCaptureBtn) screenCaptureBtn.disabled = !active;
  if (screenSharePanel) {
    if (active) {
      screenSharePanel.classList.remove('hidden');
    } else {
      screenSharePanel.classList.add('hidden');
    }
  }
}

function stopScreenShare(label: string | null = 'detenida') {
  if (screenShareStream) {
    screenShareStream.getTracks().forEach((track) => track.stop());
  }
  screenShareStream = null;
  if (screenSharePreview) {
    screenSharePreview.pause();
    screenSharePreview.srcObject = null;
  }
  setScreenShareActive(false);
  if (label !== null) setScreenShareStatus(label);
}

async function startScreenShare() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setScreenShareStatus('no soportada en este navegador', true);
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        frameRate: { ideal: 15, max: 30 }
      },
      audio: false
    });
    const [videoTrack] = stream.getVideoTracks();
    if (!videoTrack) {
      stream.getTracks().forEach((track) => track.stop());
      setScreenShareStatus('no se pudo abrir la fuente', true);
      return;
    }
    videoTrack.addEventListener('ended', () => {
      stopScreenShare('finalizada');
    });

    screenShareStream = stream;
    if (screenSharePreview) {
      screenSharePreview.srcObject = stream;
      await screenSharePreview.play();
    }
    setScreenShareActive(true);
    setScreenShareStatus('compartiendo');
  } catch (err: any) {
    const code = err?.name || '';
    if (code === 'NotAllowedError') {
      setScreenShareStatus('permiso denegado', true);
    } else if (code === 'NotFoundError') {
      setScreenShareStatus('sin fuente disponible', true);
    } else if (code === 'AbortError') {
      setScreenShareStatus('cancelada');
    } else {
      setScreenShareStatus('error al compartir', true);
    }
    stopScreenShare(null);
  }
}

async function captureScreenFrame() {
  if (!screenSharePreview || !screenShareStream) {
    setScreenShareStatus('inicia compartir primero', true);
    return;
  }
  const width = screenSharePreview.videoWidth;
  const height = screenSharePreview.videoHeight;
  if (!width || !height) {
    setScreenShareStatus('esperando imagen…', true);
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    setScreenShareStatus('no se pudo capturar', true);
    return;
  }
  ctx.drawImage(screenSharePreview, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    setScreenShareStatus('no se pudo capturar', true);
    return;
  }
  const file = new File([blob], `captura-pantalla-${Date.now()}.png`, {
    type: 'image/png'
  });
  await queueAttachments([file], 'Error al capturar pantalla');
  setScreenShareStatus('captura adjuntada');
}

function ensureSpeechRecognition() {
  const SpeechRecognition = (window as any).SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  if (speechRecognition) return speechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = 'es-ES';
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.onstart = () => {
    voiceStopRequested = false;
    voiceListening = true;
    resetVoiceSessionTranscript();
    if (voiceBtn) voiceBtn.textContent = '■ Detener';
    setVoiceStatus('escuchando en vivo…');
  };
  recognition.onerror = (event: any) => {
    clearVoiceSilenceTimer();
    const code = event?.error || 'unknown';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      setVoiceStatus('sin permiso de microfono');
    } else if (code === 'network') {
      setVoiceStatus('sin conexion');
    } else if (code === 'no-speech') {
      setVoiceStatus('no se detecto voz');
    } else {
      setVoiceStatus('error de reconocimiento');
    }
    voiceListening = false;
    if (voiceBtn) voiceBtn.textContent = '🎤 Hablar';
  };
  recognition.onend = () => {
    clearVoiceSilenceTimer();
    if (voiceListening) {
      voiceListening = false;
      if (voiceBtn) voiceBtn.textContent = '🎤 Hablar';
      if (!voiceStopRequested && voiceAutoSend?.checked && getVoiceSessionTranscript()) {
        queueVoiceAutoSendAfterSilence();
      } else {
        setVoiceStatus('lista');
      }
      voiceStopRequested = false;
    }
  };
  recognition.onresult = (event: any) => {
    let interim = '';
    let hasFinal = false;
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = String(result?.[0]?.transcript || '').trim();
      if (!text) continue;
      if (result.isFinal) {
        voiceSessionFinalText = `${voiceSessionFinalText} ${text}`.replace(/\s+/g, ' ').trim();
        hasFinal = true;
      } else {
        interim = `${interim} ${text}`.replace(/\s+/g, ' ').trim();
      }
    }
    voiceSessionInterimText = interim;
    renderVoiceSessionTranscript();
    if (voiceSessionInterimText) setVoiceStatus('transcribiendo en vivo…');
    if (hasFinal) {
      setVoiceStatus('frase detectada');
      queueVoiceAutoSendAfterSilence();
    }
  };
  speechRecognition = recognition;
  return recognition;
}

function stopVoiceRecorderStream() {
  if (!voiceRecorderStream) return;
  voiceRecorderStream.getTracks().forEach((track) => track.stop());
  voiceRecorderStream = null;
}

function getRecorderMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

async function transcribeVoiceBlob(blob: Blob) {
  const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
  const formData = new FormData();
  formData.append('audio', blob, `voice-${Date.now()}.${extension}`);
  const data = await api<{ text?: string }>('/voice/transcribe', {
    method: 'POST',
    body: formData
  });
  return (data.text || '').trim();
}

async function finalizeVoiceRecording() {
  const chunks = voiceRecorderChunks;
  voiceRecorderChunks = [];
  stopVoiceRecorderStream();
  voiceListening = false;
  if (voiceBtn) {
    voiceBtn.textContent = '🎤 Hablar';
  }
  if (chunks.length === 0) {
    setVoiceStatus('no se detecto voz');
    return;
  }

  const blob = new Blob(chunks, { type: getRecorderMimeType() || 'audio/webm' });
  if (blob.size < 1024) {
    setVoiceStatus('no se detecto voz');
    return;
  }

  voiceTranscribing = true;
  if (voiceBtn) {
    voiceBtn.disabled = true;
    voiceBtn.textContent = '…';
  }
  setVoiceStatus('transcribiendo…');

  try {
    const transcript = await transcribeVoiceBlob(blob);
    if (!transcript) {
      setVoiceStatus('no se detecto voz');
      return;
    }
    promptInput.value = transcript;
    setVoiceStatus('transcrito');
    if (voiceAutoSend?.checked) {
      void sendMessage();
    }
  } catch (err: any) {
    setVoiceStatus(err?.message ? `error al transcribir` : 'error al transcribir');
  } finally {
    voiceTranscribing = false;
    if (voiceBtn) {
      voiceBtn.disabled = false;
      voiceBtn.textContent = '🎤 Hablar';
    }
  }
}

async function startVoiceRecorderFallback() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    setVoiceStatus('no soportado en este navegador');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = getRecorderMimeType();
    voiceRecorderStream = stream;
    voiceRecorderChunks = [];
    voiceRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    voiceRecorder.onstart = () => {
      voiceListening = true;
      if (voiceBtn) voiceBtn.textContent = '■ Detener';
      setVoiceStatus('grabando…');
    };
    voiceRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        voiceRecorderChunks.push(event.data);
      }
    };
    voiceRecorder.onerror = () => {
      setVoiceStatus('error de grabacion');
      voiceListening = false;
      stopVoiceRecorderStream();
      if (voiceBtn) voiceBtn.textContent = '🎤 Hablar';
    };
    voiceRecorder.onstop = () => {
      voiceRecorder = null;
      void finalizeVoiceRecording();
    };
    voiceRecorder.start(250);
  } catch (err: any) {
    const code = err?.name || '';
    if (code === 'NotAllowedError' || code === 'PermissionDeniedError') {
      setVoiceStatus('sin permiso de microfono');
    } else if (code === 'NotFoundError') {
      setVoiceStatus('no hay microfono disponible');
    } else {
      setVoiceStatus('no se pudo iniciar voz');
    }
  }
}

function speakText(text: string) {
  if (!voiceAutoSpeak?.checked) return;
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'es-ES';
  utter.rate = 1;
  utter.onstart = () => setVoiceStatus('reproduciendo…');
  utter.onend = () => setVoiceStatus('lista');
  window.speechSynthesis.speak(utter);
}

function setWorkflowFocus(enabled: boolean) {
  document.body.classList.toggle('workflow-focus', enabled);
  if (flowFocusBtn) {
    flowFocusBtn.textContent = enabled ? 'Salir amplia' : 'Vista amplia';
  }
}

function setMainView(view: 'chat' | 'board' | 'flows') {
  activeMainView = view;
  if (view === 'board') {
    chatPanel.classList.add('hidden');
    composer.classList.add('hidden');
    boardPanel.classList.remove('hidden');
    flowPanel.classList.add('hidden');
    if (boardBtn) boardBtn.textContent = 'Chat';
    if (flowBtn) flowBtn.textContent = 'Flujos';
  } else if (view === 'flows') {
    chatPanel.classList.add('hidden');
    composer.classList.add('hidden');
    boardPanel.classList.add('hidden');
    flowPanel.classList.remove('hidden');
    if (boardBtn) boardBtn.textContent = 'Pizarra';
    if (flowBtn) flowBtn.textContent = 'Chat';
  } else {
    chatPanel.classList.remove('hidden');
    composer.classList.remove('hidden');
    boardPanel.classList.add('hidden');
    flowPanel.classList.add('hidden');
    if (boardBtn) boardBtn.textContent = 'Pizarra';
    if (flowBtn) flowBtn.textContent = 'Flujos';
  }
  if (view !== 'flows') setWorkflowFocus(false);
}

function applyRouteFromHash() {
  const route = window.location.hash.replace(/^#/, '');
  if (route === '/studio') {
    setMainView('flows');
    setWorkflowFocus(true);
    renderFlowList();
    renderFlowEditor();
    void loadFlowRuns();
    return;
  }
  if (activeMainView === 'flows') setWorkflowFocus(false);
}

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const doFetch = async (base: string) => {
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers =
      isFormData
        ? { ...(options.headers || {}) }
        : {
            'Content-Type': 'application/json',
            ...(options.headers || {})
          };
    const res = await fetch(`${base}${path}`, {
      headers,
      ...options
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `Error ${res.status}`);
    }
    return res.json();
  };

  const candidates = [backendBase, proxyBase, directBackend, directLocalBackend].filter(
    (value, index, array) => Boolean(value) && array.indexOf(value) === index
  ) as string[];
  let lastErr: any = null;
  for (const base of candidates) {
    try {
      return await doFetch(base);
    } catch (err: any) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function addMessage(role: 'user' | 'assistant', content: string) {
  const msg = document.createElement('div');
  msg.className = `message ${role}`;
  msg.textContent = content;
  chatMessages.appendChild(msg);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function isMobileLayout() {
  return window.matchMedia('(max-width: 900px)').matches;
}

function closeMobileDrawers() {
  document.body.classList.remove('drawer-open-left', 'drawer-open-right');
  if (mobileDrawerBackdrop) mobileDrawerBackdrop.hidden = true;
}

function openMobileDrawer(side: 'left' | 'right') {
  if (!isMobileLayout()) return;
  document.body.classList.remove('drawer-open-left', 'drawer-open-right');
  document.body.classList.add(side === 'left' ? 'drawer-open-left' : 'drawer-open-right');
  if (mobileDrawerBackdrop) mobileDrawerBackdrop.hidden = false;
}

function revokeAttachmentPreview(file: PendingAttachment) {
  if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
}

function clearPendingAttachments() {
  pendingAttachments.forEach(revokeAttachmentPreview);
  pendingAttachments = [];
  renderPendingAttachments();
}

function showThinkingIndicator() {
  if (thinkingMessageEl) return;
  const msg = document.createElement('div');
  msg.className = 'message assistant thinking';
  msg.innerHTML = `
    <span class="thinking-label">Pensando</span>
    <span class="thinking-dots" aria-hidden="true">
      <span></span><span></span><span></span>
    </span>
  `;
  chatMessages.appendChild(msg);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  thinkingMessageEl = msg;
}

function resolveThinkingIndicator(content: string) {
  if (!thinkingMessageEl) {
    addMessage('assistant', content);
    return;
  }
  thinkingMessageEl.className = 'message assistant';
  thinkingMessageEl.textContent = content;
  thinkingMessageEl = null;
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function clearThinkingIndicator() {
  if (!thinkingMessageEl) return;
  thinkingMessageEl.remove();
  thinkingMessageEl = null;
}

async function sendMessage() {
  const content = promptInput.value.trim();
  if (!content && pendingAttachments.length === 0) return;
  const attachmentIds = pendingAttachments.map((file) => file.id);
  promptInput.value = '';
  emptyState.style.display = 'none';
  addMessage('user', content || `[${attachmentIds.length} imagen(es) adjunta(s)]`);
  showThinkingIndicator();

  try {
    const data = await api<{ reply: string; threadId: string }>('/chat', {
      method: 'POST',
      body: JSON.stringify({ content, threadId: currentThreadId, attachmentIds })
    });
    currentThreadId = data.threadId;
    resolveThinkingIndicator(data.reply);
    speakText(data.reply);
    clearPendingAttachments();
    await loadHistory();
    await loadRateLimits();
  } catch (err: any) {
    resolveThinkingIndicator(`Error: ${err.message}`);
  }
}

async function loadHistory(force = false) {
  const data = await api<{ threads: ThreadSummary[] }>('/history');
  const signature = data.threads.map((thread) => `${thread.id}:${thread.updatedAt}`).join('|');
  if (!force && signature === lastHistorySignature) return;
  lastHistorySignature = signature;

  threadList.innerHTML = '';
  data.threads.forEach((thread) => {
    const item = document.createElement('div');
    item.className = 'thread-item';
    item.innerHTML = `
      <div class="thread-title">${thread.title}</div>
      <div class="thread-meta">${new Date(thread.updatedAt).toLocaleString()}</div>
    `;
    item.onclick = () => loadThread(thread.id);
    threadList.appendChild(item);
  });
}

async function loadThread(threadId: string, force = false) {
  const data = await api<ThreadDetails>(`/history/${threadId}`);
  const signature = `${threadId}:${data.messages
    .map((message) => `${message.role}:${message.content}`)
    .join('|')}`;
  if (!force && threadId === currentThreadId && signature === lastThreadSignature) return;

  currentThreadId = threadId;
  lastThreadSignature = signature;
  clearThinkingIndicator();
  chatMessages.innerHTML = '';
  if (data.messages.length === 0) {
    emptyState.style.display = 'block';
  } else {
    emptyState.style.display = 'none';
  }
  data.messages.forEach((m) => addMessage(m.role as any, m.content));
}

async function loadShortcuts() {
  const data = await api<{ shortcuts: any[] }>('/shortcuts');
  shortcutList.innerHTML = '';
  data.shortcuts.forEach((s) => {
    const item = document.createElement('div');
    item.className = 'shortcut-item';
    item.innerHTML = `
      <div class="thread-title">${s.title}</div>
      <div class="shortcut-meta">${s.prompt}</div>
    `;
    item.onclick = () => {
      promptInput.value = s.prompt;
      promptInput.focus();
    };
    shortcutList.appendChild(item);
  });
}

async function loadAgents() {
  const data = await api<{ agents: any[] }>('/agents');
  cachedAgents = data.agents;
  agentList.innerHTML = '';
  data.agents.forEach((agent) => {
    const card = document.createElement('div');
    card.className = 'agent-card';
    card.innerHTML = `
      <div class="thread-title">${agent.name}</div>
      <div class="agent-meta">${agent.role}</div>
      <div class="agent-status"><span class="status-pill">${agent.status}</span></div>
    `;
    card.onclick = async () => {
      const status = window.prompt('Nuevo estado (Idle / Active / Busy / Paused)', agent.status);
      if (!status) return;
      await api(`/agents/${agent.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await loadAgents();
    };
    agentList.appendChild(card);
  });
  syncBoardTaskOwnerOptions();
}

function syncBoardTaskOwnerOptions() {
  if (!boardTaskOwnerSelect) return;
  const current = boardTaskOwnerSelect.value;
  const options = ['Unassigned', ...cachedAgents.map((agent) => agent.name)];
  boardTaskOwnerSelect.innerHTML = options
    .map((name) => `<option value="${name}">${name}</option>`)
    .join('');
  boardTaskOwnerSelect.value = options.includes(current) ? current : 'Unassigned';
}

async function loadTasks() {
  const data = await api<{ tasks: any[] }>('/tasks');
  cachedTasks = data.tasks;
  taskQueue.innerHTML = '';
  data.tasks.forEach((task) => {
    const card = document.createElement('div');
    card.className = 'task-card';
    const agentOptions = ['Unassigned', ...cachedAgents.map((a) => a.name)];
    const statusOptions = ['Queued', 'In Progress', 'In Review', 'Needs Fixes', 'Approved'];
    const modelMeta = task.model ? ` · ${task.model}` : '';
    card.innerHTML = `
      <div class="task-title-row">
        <div class="thread-title">${task.title}</div>
        <span class="task-badge">${task.commentsCount ?? 0} comentarios</span>
      </div>
      <div class="task-meta">${task.owner} · ${task.status}${modelMeta}</div>
      <div class="task-actions">
        <select class="task-select owner-select">
          ${agentOptions.map((name) => `<option ${name === task.owner ? 'selected' : ''}>${name}</option>`).join('')}
        </select>
        <select class="task-select status-select">
          ${statusOptions.map((s) => `<option ${s === task.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="ghost view-btn">Ver</button>
        <button class="ghost review-btn">Revisar</button>
        <button class="ghost comment-btn">Comentar</button>
      </div>
    `;

    const ownerSelect = card.querySelector('.owner-select') as HTMLSelectElement;
    ownerSelect.addEventListener('change', async () => {
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ owner: ownerSelect.value }) });
      await loadTasks();
    });

    const statusSelect = card.querySelector('.status-select') as HTMLSelectElement;
    statusSelect.addEventListener('change', async () => {
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: statusSelect.value }) });
      await loadTasks();
    });

    const viewBtn = card.querySelector('.view-btn') as HTMLButtonElement;
    viewBtn.addEventListener('click', () => {
      const comments = Array.isArray(task.comments) ? task.comments : [];
      if (comments.length === 0) {
        window.alert('Sin comentarios todavía.');
        return;
      }
      const lines = comments
        .slice(0, 5)
        .map((c: any) => `- ${c.author || 'Coordinador'}: ${c.text}`)
        .join('\n');
      window.alert(`Comentarios recientes:\n${lines}`);
    });

    const reviewBtn = card.querySelector('.review-btn') as HTMLButtonElement;
    reviewBtn.addEventListener('click', async () => {
      const decision = window.prompt('Decisión (Approved / Needs Fixes)', 'Approved');
      if (!decision) return;
      const note = window.prompt('Notas de revisión');
      if (note) await api(`/tasks/${task.id}/comments`, { method: 'POST', body: JSON.stringify({ text: note }) });
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: decision }) });
      await loadTasks();
    });

    const commentBtn = card.querySelector('.comment-btn') as HTMLButtonElement;
    commentBtn.addEventListener('click', async () => {
      const note = window.prompt('Comentario');
      if (!note) return;
      await api(`/tasks/${task.id}/comments`, { method: 'POST', body: JSON.stringify({ text: note }) });
      await loadTasks();
    });

    taskQueue.appendChild(card);
  });

  if (activeMainView === 'board') {
    renderAgentBoard();
  }
}

function renderAgentBoard() {
  agentBoard.innerHTML = '';
  if (cachedTasks.length === 0) {
    agentBoard.innerHTML = '<div class="board-empty">No hay tareas. Crea una arriba y asignala a un agente.</div>';
    return;
  }

  const ownerOptions = ['Unassigned', ...cachedAgents.map((agent) => agent.name)];
  const statusOptions = ['Queued', 'In Progress', 'In Review', 'Needs Fixes', 'Approved'];
  const tasks = cachedTasks.slice(0, 20);

  tasks.forEach((task) => {
    const lane = document.createElement('div');
    lane.className = 'agent-lane';

    const sourceNode = document.createElement('div');
    sourceNode.className = 'lane-node lane-node-trigger';
    sourceNode.innerHTML = `
      <div class="lane-node-tag">Input</div>
      <div class="lane-node-title">Nueva solicitud</div>
    `;

    const sourceArrow = document.createElement('div');
    sourceArrow.className = 'lane-arrow';
    sourceArrow.textContent = '→';

    const agentNode = document.createElement('div');
    agentNode.className = 'lane-node lane-node-agent';
    agentNode.innerHTML = `
      <div class="lane-node-tag">Agente</div>
      <div class="lane-node-title">${task.owner || 'Unassigned'}</div>
      <div class="lane-node-meta">${task.status}${task.model ? ` · ${task.model}` : ''}</div>
    `;

    const agentArrow = document.createElement('div');
    agentArrow.className = 'lane-arrow';
    agentArrow.textContent = '→';

    const taskNode = document.createElement('div');
    taskNode.className = 'lane-node lane-node-task';
    taskNode.innerHTML = `
      <div class="lane-node-tag">Task</div>
      <div class="lane-node-title">${task.title}</div>
      <div class="lane-node-meta">${task.commentsCount ?? 0} comentarios</div>
      <div class="lane-controls">
        <select class="task-select owner-select">
          ${ownerOptions
            .map((name) => `<option ${name === (task.owner || 'Unassigned') ? 'selected' : ''}>${name}</option>`)
            .join('')}
        </select>
        <select class="task-select status-select">
          ${statusOptions.map((status) => `<option ${status === task.status ? 'selected' : ''}>${status}</option>`).join('')}
        </select>
        <button class="ghost lane-comment-btn" type="button">Comentar</button>
      </div>
    `;

    const addNode = document.createElement('button');
    addNode.className = 'lane-add';
    addNode.type = 'button';
    addNode.textContent = '+';

    taskNode.querySelector('.owner-select')?.addEventListener('change', async (event) => {
      const target = event.target as HTMLSelectElement;
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ owner: target.value }) });
      await loadTasks();
    });

    taskNode.querySelector('.status-select')?.addEventListener('change', async (event) => {
      const target = event.target as HTMLSelectElement;
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: target.value }) });
      await loadTasks();
    });

    taskNode.querySelector('.lane-comment-btn')?.addEventListener('click', async () => {
      const note = window.prompt('Comentario para el agente');
      if (!note) return;
      await api(`/tasks/${task.id}/comments`, { method: 'POST', body: JSON.stringify({ text: note }) });
      await loadTasks();
    });

    addNode.addEventListener('click', () => {
      if (boardTaskTitleInput) {
        boardTaskTitleInput.value = `Seguimiento: ${task.title}`;
        boardTaskTitleInput.focus();
      }
      if (boardTaskOwnerSelect) {
        const owner = task.owner || 'Unassigned';
        boardTaskOwnerSelect.value = ownerOptions.includes(owner) ? owner : 'Unassigned';
      }
      if (boardTaskNoteInput) {
        boardTaskNoteInput.value = `Continuar sobre: ${task.title}`;
      }
    });

    lane.appendChild(sourceNode);
    lane.appendChild(sourceArrow);
    lane.appendChild(agentNode);
    lane.appendChild(agentArrow);
    lane.appendChild(taskNode);
    lane.appendChild(addNode);
    agentBoard.appendChild(lane);
  });
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

type CanvasPoint = { x: number; y: number };
const flowNodeWidth = 210;
const flowNodeHeight = 84;
const flowCanvasPadding = 44;
const flowGridSize = 18;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function snapToGrid(value: number) {
  return Math.round(value / flowGridSize) * flowGridSize;
}

function getFlowNodeGlyph(type: FlowNodeType) {
  if (type === 'trigger') return '▶';
  if (type === 'output') return '■';
  if (type === 'condition') return '◇';
  return '◈';
}

function getFlowNodeTypeLabel(type: FlowNodeType) {
  if (type === 'trigger') return 'Start';
  if (type === 'output') return 'End';
  if (type === 'condition') return 'Condition';
  return 'Agent';
}

function parseFlowNumber(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getNodePosition(node: FlowNode, fallback: CanvasPoint) {
  const config = node.config || {};
  return {
    x: parseFlowNumber(config._canvasX, fallback.x),
    y: parseFlowNumber(config._canvasY, fallback.y)
  };
}

function setNodePosition(node: FlowNode, point: CanvasPoint) {
  node.config = {
    ...(node.config || {}),
    _canvasX: String(snapToGrid(point.x)),
    _canvasY: String(snapToGrid(point.y))
  };
}

function buildFlowAutoLayout(flow: Flow) {
  const incomingCount = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  flow.nodes.forEach((node) => incomingCount.set(node.id, 0));
  flow.edges.forEach((edge) => {
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, []);
    outgoing.get(edge.source)?.push(edge.target);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
  });

  const startNodes = flow.nodes.filter((node) => node.type === 'trigger' || (incomingCount.get(node.id) || 0) === 0);
  const queue: string[] = startNodes.map((node) => node.id);
  const levelById = new Map<string, number>();
  queue.forEach((id) => levelById.set(id, 0));

  while (queue.length > 0) {
    const current = queue.shift() as string;
    const currentLevel = levelById.get(current) || 0;
    for (const nextId of outgoing.get(current) || []) {
      const nextLevel = Math.max(levelById.get(nextId) || 0, currentLevel + 1);
      levelById.set(nextId, nextLevel);
      queue.push(nextId);
    }
  }

  flow.nodes.forEach((node, index) => {
    if (!levelById.has(node.id)) levelById.set(node.id, index);
  });

  const laneIndex = new Map<number, number>();
  const positionById = new Map<string, CanvasPoint>();
  flow.nodes.forEach((node, index) => {
    const level = levelById.get(node.id) || index;
    const lane = laneIndex.get(level) || 0;
    laneIndex.set(level, lane + 1);
    positionById.set(node.id, {
      x: flowCanvasPadding + level * 290,
      y: flowCanvasPadding + lane * 146
    });
  });
  return positionById;
}

function getFlowEdgeConditionLabel(edge: FlowEdge) {
  if (edge.condition === 'yes') return 'YES';
  if (edge.condition === 'no') return 'NO';
  return '';
}

function getFlowCanvasSize(positions: Map<string, CanvasPoint>) {
  let maxX = 1180;
  let maxY = 720;
  for (const position of positions.values()) {
    maxX = Math.max(maxX, position.x + flowNodeWidth + flowCanvasPadding * 2);
    maxY = Math.max(maxY, position.y + flowNodeHeight + flowCanvasPadding * 2);
  }
  return { width: snapToGrid(maxX), height: snapToGrid(maxY) };
}

function getConnectorPoint(point: CanvasPoint, direction: 'in' | 'out') {
  return {
    x: direction === 'in' ? point.x : point.x + flowNodeWidth,
    y: point.y + flowNodeHeight / 2
  };
}

function buildFlowEdgePath(start: CanvasPoint, end: CanvasPoint) {
  const delta = Math.max(88, Math.abs(end.x - start.x) * 0.4);
  const control1X = start.x + delta;
  const control2X = end.x - delta;
  const path = `M ${start.x} ${start.y} C ${control1X} ${start.y}, ${control2X} ${end.y}, ${end.x} ${end.y}`;
  return path;
}

function wouldCreateFlowCycle(flow: Flow, sourceId: string, targetId: string, ignoreEdgeId?: string) {
  if (sourceId === targetId) return true;
  const adjacency = new Map<string, string[]>();
  for (const edge of flow.edges) {
    if (ignoreEdgeId && edge.id === ignoreEdgeId) continue;
    if (!adjacency.has(edge.source)) adjacency.set(edge.source, []);
    adjacency.get(edge.source)?.push(edge.target);
  }
  if (!adjacency.has(sourceId)) adjacency.set(sourceId, []);
  adjacency.get(sourceId)?.push(targetId);

  const queue = [targetId];
  const visited = new Set<string>();
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (current === sourceId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of adjacency.get(current) || []) {
      queue.push(next);
    }
  }
  return false;
}

function getDefaultEdgeCondition(flow: Flow, sourceNode: FlowNode) {
  if (sourceNode.type !== 'condition') return 'any' as const;
  const outgoing = flow.edges.filter((edge) => edge.source === sourceNode.id).map((edge) => edge.condition || 'any');
  if (!outgoing.includes('yes')) return 'yes' as const;
  if (!outgoing.includes('no')) return 'no' as const;
  return 'any' as const;
}

function addFlowNode(flow: Flow, type: FlowNodeType, label?: string) {
  const autoLayout = buildFlowAutoLayout(flow);
  const fallbackIndex = flow.nodes.length;
  const fallbackPosition = {
    x: flowCanvasPadding + fallbackIndex * 220,
    y: flowCanvasPadding + (fallbackIndex % 3) * 140
  };
  const rightMost = flow.nodes
    .map((node, index) => getNodePosition(node, autoLayout.get(node.id) || fallbackPosition))
    .sort((a, b) => b.x - a.x)[0];
  const point = rightMost
    ? { x: rightMost.x + 250, y: rightMost.y + (fallbackIndex % 2 === 0 ? 0 : 120) }
    : fallbackPosition;
  const node: FlowNode = {
    id: makeId('node'),
    type,
    label: label || (type === 'agent' ? 'My agent' : type === 'condition' ? 'Condition' : type === 'output' ? 'End' : 'Start'),
    config: {}
  };
  setNodePosition(node, point);
  flow.nodes.push(node);
  selectedFlowNodeId = node.id;
  selectedFlowEdgeId = null;
}

function getSelectedFlow() {
  return cachedFlows.find((flow) => flow.id === selectedFlowId) || null;
}

function renderFlowList() {
  flowList.innerHTML = '';
  cachedFlows.forEach((flow) => {
    const item = document.createElement('div');
    item.className = `flow-item ${flow.id === selectedFlowId ? 'active' : ''}`;
    item.innerHTML = `
      <div class="thread-title">${flow.name}</div>
      <div class="flow-meta">${flow.description || 'Sin descripcion'} · ${flow.status}</div>
      <div class="flow-actions">
        <button class="ghost flow-play" type="button">▶ Ejecutar</button>
        <button class="ghost flow-delete" type="button">Eliminar</button>
      </div>
    `;
    item.addEventListener('click', () => {
      selectedFlowId = flow.id;
      selectedFlowNodeId = null;
      selectedFlowEdgeId = null;
      renderFlowList();
      renderFlowEditor();
      void loadFlowRuns();
    });
    item.querySelector('.flow-play')?.addEventListener('click', async (event) => {
      event.stopPropagation();
      selectedFlowId = flow.id;
      selectedFlowNodeId = null;
      selectedFlowEdgeId = null;
      renderFlowList();
      renderFlowEditor();
      await runFlowWithPrompt(flow);
    });
    item.querySelector('.flow-delete')?.addEventListener('click', async (event) => {
      event.stopPropagation();
      const ok = window.confirm(`Eliminar workflow "${flow.name}"?`);
      if (!ok) return;
      await api(`/flows/${flow.id}`, { method: 'DELETE' });
      cachedFlows = cachedFlows.filter((item) => item.id !== flow.id);
      if (selectedFlowId === flow.id) {
        selectedFlowId = cachedFlows[0]?.id || null;
        selectedFlowNodeId = null;
        selectedFlowEdgeId = null;
      }
      renderFlowList();
      renderFlowEditor();
      await loadFlowRuns();
    });
    flowList.appendChild(item);
  });
}

function renderFlowEditor() {
  const flow = getSelectedFlow();
  flowEditor.innerHTML = '';
  if (!flow) {
    flowEditor.innerHTML = '<div class="flow-meta">Selecciona un workflow.</div>';
    if (flowInspector) flowInspector.innerHTML = '<div class="flow-meta">Sin workflow seleccionado.</div>';
    return;
  }

  if (!selectedFlowNodeId || !flow.nodes.some((node) => node.id === selectedFlowNodeId)) {
    selectedFlowNodeId = flow.nodes[0]?.id || null;
  }
  if (selectedFlowEdgeId && !flow.edges.some((edge) => edge.id === selectedFlowEdgeId)) {
    selectedFlowEdgeId = null;
  }

  const autoLayout = buildFlowAutoLayout(flow);
  const positions = new Map<string, CanvasPoint>();
  flow.nodes.forEach((node, index) => {
    const fallback = autoLayout.get(node.id) || {
      x: flowCanvasPadding + index * 240,
      y: flowCanvasPadding + (index % 3) * 150
    };
    const nextPosition = getNodePosition(node, fallback);
    positions.set(node.id, nextPosition);
    setNodePosition(node, nextPosition);
  });
  const canvasSize = getFlowCanvasSize(positions);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));

  const stepByNodeId = new Map<string, FlowRunStep>();
  if (activeFlowRun && activeFlowRun.flowId === flow.id) {
    activeFlowRun.steps.forEach((step) => {
      if (step.nodeId) stepByNodeId.set(step.nodeId, step);
    });
  }

  const viewport = document.createElement('div');
  viewport.className = 'workflow-canvas-viewport';
  const stage = document.createElement('div');
  stage.className = 'workflow-canvas-stage';
  stage.style.width = `${canvasSize.width}px`;
  stage.style.height = `${canvasSize.height}px`;
  const edgeLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  edgeLayer.setAttribute('class', 'workflow-edge-layer');
  edgeLayer.setAttribute('viewBox', `0 0 ${canvasSize.width} ${canvasSize.height}`);
  edgeLayer.setAttribute('width', String(canvasSize.width));
  edgeLayer.setAttribute('height', String(canvasSize.height));
  const nodesLayer = document.createElement('div');
  nodesLayer.className = 'workflow-node-layer';

  stage.appendChild(edgeLayer);
  stage.appendChild(nodesLayer);
  viewport.appendChild(stage);
  flowEditor.appendChild(viewport);

  let draggingNodeId: string | null = null;
  let dragStartPointer: CanvasPoint | null = null;
  let dragStartNode: CanvasPoint | null = null;
  let connectingFromId: string | null = null;
  let connectingPointer: CanvasPoint | null = null;

  const toCanvasPoint = (event: PointerEvent): CanvasPoint => {
    const rect = viewport.getBoundingClientRect();
    return {
      x: event.clientX - rect.left + viewport.scrollLeft,
      y: event.clientY - rect.top + viewport.scrollTop
    };
  };

  const drawEdges = () => {
    edgeLayer.innerHTML = `
      <defs>
        <marker id="workflow-arrow-any" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
          <path d="M0,0 L0,9 L9,4.5 z" fill="#9098ab"></path>
        </marker>
        <marker id="workflow-arrow-yes" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
          <path d="M0,0 L0,9 L9,4.5 z" fill="#30b66f"></path>
        </marker>
        <marker id="workflow-arrow-no" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
          <path d="M0,0 L0,9 L9,4.5 z" fill="#e16d66"></path>
        </marker>
      </defs>
    `;

    flow.edges.forEach((edge) => {
      const sourcePosition = positions.get(edge.source);
      const targetPosition = positions.get(edge.target);
      if (!sourcePosition || !targetPosition) return;
      const start = getConnectorPoint(sourcePosition, 'out');
      const end = getConnectorPoint(targetPosition, 'in');
      const pathValue = buildFlowEdgePath(start, end);

      const hitPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hitPath.setAttribute('d', pathValue);
      hitPath.setAttribute('class', 'workflow-edge-hit');
      hitPath.addEventListener('click', (event) => {
        event.stopPropagation();
        selectedFlowEdgeId = edge.id;
        selectedFlowNodeId = null;
        renderFlowEditor();
      });

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathValue);
      const conditionClass = edge.condition === 'yes' ? 'edge-yes' : edge.condition === 'no' ? 'edge-no' : 'edge-any';
      path.setAttribute(
        'class',
        `workflow-edge-path ${conditionClass} ${edge.id === selectedFlowEdgeId ? 'selected' : ''}`
      );
      const markerId = edge.condition === 'yes' ? 'workflow-arrow-yes' : edge.condition === 'no' ? 'workflow-arrow-no' : 'workflow-arrow-any';
      path.setAttribute('marker-end', `url(#${markerId})`);
      path.addEventListener('click', (event) => {
        event.stopPropagation();
        selectedFlowEdgeId = edge.id;
        selectedFlowNodeId = null;
        renderFlowEditor();
      });

      edgeLayer.appendChild(hitPath);
      edgeLayer.appendChild(path);

      const conditionLabel = getFlowEdgeConditionLabel(edge);
      if (conditionLabel) {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        const middleX = (start.x + end.x) / 2;
        const middleY = (start.y + end.y) / 2 - 8;
        text.setAttribute('x', String(middleX));
        text.setAttribute('y', String(middleY));
        text.setAttribute('class', 'workflow-edge-label');
        text.textContent = conditionLabel;
        edgeLayer.appendChild(text);
      }
    });

    if (connectingFromId && connectingPointer) {
      const sourcePosition = positions.get(connectingFromId);
      if (sourcePosition) {
        const start = getConnectorPoint(sourcePosition, 'out');
        const preview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        preview.setAttribute('d', buildFlowEdgePath(start, connectingPointer));
        preview.setAttribute('class', 'workflow-edge-preview');
        preview.setAttribute('marker-end', 'url(#workflow-arrow-any)');
        edgeLayer.appendChild(preview);
      }
    }
  };

  flow.nodes.forEach((node) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.nodeId = node.id;
    const point = positions.get(node.id) as CanvasPoint;
    const step = stepByNodeId.get(node.id);
    const modelLabel = node.type === 'agent' ? ((node.config?.model || '').trim() || 'auto') : '';
    const stateClass = step ? `flow-node-${step.status}` : '';
    const runningClass = !step && flowRunLoading && node.type === 'trigger' ? 'flow-node-running' : '';
    card.className = `workflow-node ${stateClass} ${runningClass} ${node.id === selectedFlowNodeId ? 'selected' : ''} node-${node.type}`;
    card.style.left = `${point.x}px`;
    card.style.top = `${point.y}px`;
    card.innerHTML = `
      <span class="workflow-node-handle in ${node.type === 'trigger' ? 'hidden' : ''}" data-role="in" data-node-id="${node.id}"></span>
      <div class="workflow-node-icon">${getFlowNodeGlyph(node.type)}</div>
      <div class="workflow-node-copy">
        <div class="workflow-node-title">${node.label}</div>
        <div class="workflow-node-meta">${getFlowNodeTypeLabel(node.type)}${modelLabel ? ` · ${modelLabel}` : ''}</div>
      </div>
      <span class="workflow-node-handle out ${node.type === 'output' ? 'hidden' : ''}" data-role="out" data-node-id="${node.id}"></span>
    `;

    card.addEventListener('click', () => {
      selectedFlowNodeId = node.id;
      selectedFlowEdgeId = null;
      renderFlowInspector(flow);
      drawEdges();
      flowEditor.querySelectorAll('.workflow-node').forEach((item) => item.classList.remove('selected'));
      card.classList.add('selected');
    });

    card.addEventListener('pointerdown', (event) => {
      const target = event.target as HTMLElement;
      const handle = target.closest('.workflow-node-handle') as HTMLElement | null;
      if (handle) {
        if (handle.dataset.role === 'out') {
          connectingFromId = node.id;
          connectingPointer = toCanvasPoint(event);
          drawEdges();
          event.stopPropagation();
          return;
        }
        return;
      }
      draggingNodeId = node.id;
      dragStartPointer = toCanvasPoint(event);
      dragStartNode = { ...(positions.get(node.id) as CanvasPoint) };
      card.setPointerCapture(event.pointerId);
      event.preventDefault();
    });

    nodesLayer.appendChild(card);
  });

  viewport.addEventListener('pointermove', (event) => {
    if (draggingNodeId && dragStartPointer && dragStartNode) {
      const current = toCanvasPoint(event);
      const dx = current.x - dragStartPointer.x;
      const dy = current.y - dragStartPointer.y;
      const next = {
        x: clamp(snapToGrid(dragStartNode.x + dx), flowCanvasPadding / 2, canvasSize.width - flowNodeWidth - flowCanvasPadding / 2),
        y: clamp(snapToGrid(dragStartNode.y + dy), flowCanvasPadding / 2, canvasSize.height - flowNodeHeight - flowCanvasPadding / 2)
      };
      positions.set(draggingNodeId, next);
      const node = nodeById.get(draggingNodeId);
      if (node) setNodePosition(node, next);
      const card = nodesLayer.querySelector(`[data-node-id="${draggingNodeId}"]`) as HTMLButtonElement | null;
      if (card) {
        card.style.left = `${next.x}px`;
        card.style.top = `${next.y}px`;
      }
      drawEdges();
      event.preventDefault();
      return;
    }
    if (connectingFromId) {
      connectingPointer = toCanvasPoint(event);
      drawEdges();
      event.preventDefault();
    }
  });

  viewport.addEventListener('pointerup', (event) => {
    if (draggingNodeId) {
      draggingNodeId = null;
      dragStartPointer = null;
      dragStartNode = null;
      drawEdges();
      return;
    }
    if (!connectingFromId) return;

    const sourceId = connectingFromId;
    const targetHandle = (event.target as HTMLElement).closest('.workflow-node-handle.in') as HTMLElement | null;
    const targetId = targetHandle?.dataset.nodeId || '';
    connectingFromId = null;
    connectingPointer = null;

    if (!targetId || targetId === sourceId) {
      drawEdges();
      return;
    }

    const sourceNode = nodeById.get(sourceId);
    if (!sourceNode) {
      drawEdges();
      return;
    }

    const condition = getDefaultEdgeCondition(flow, sourceNode);
    const exists = flow.edges.some(
      (edge) => edge.source === sourceId && edge.target === targetId && (edge.condition || 'any') === condition
    );
    if (exists) {
      window.alert('Esa conexion ya existe.');
      drawEdges();
      return;
    }
    if (wouldCreateFlowCycle(flow, sourceId, targetId)) {
      window.alert('Esa conexion crearia un ciclo. Este editor usa un DAG (sin ciclos).');
      drawEdges();
      return;
    }

    const newEdge: FlowEdge = { id: makeId('edge'), source: sourceId, target: targetId, condition };
    flow.edges.push(newEdge);
    selectedFlowEdgeId = newEdge.id;
    selectedFlowNodeId = null;
    renderFlowEditor();
  });

  viewport.addEventListener('pointerleave', () => {
    if (connectingFromId) {
      connectingPointer = null;
      drawEdges();
    }
  });

  viewport.addEventListener('scroll', () => drawEdges(), { passive: true });
  drawEdges();

  const controls = document.createElement('div');
  controls.className = 'workflow-canvas-controls';
  controls.innerHTML = `
    <button class="ghost" type="button" id="addAgentNodeBtn">+ Agent</button>
    <button class="ghost" type="button" id="addConditionNodeBtn">+ If/Else</button>
    <button class="ghost" type="button" id="addOutputNodeBtn">+ End</button>
    ${selectedFlowEdgeId ? '<button class="ghost" type="button" id="deleteEdgeBtn">Delete edge</button>' : ''}
    <button class="ghost" type="button" id="saveFlowBtn">Save</button>
  `;
  viewport.appendChild(controls);

  flowEditor.querySelector('#addAgentNodeBtn')?.addEventListener('click', () => {
    addFlowNode(flow, 'agent', 'My agent');
    renderFlowEditor();
  });
  flowEditor.querySelector('#addConditionNodeBtn')?.addEventListener('click', () => {
    addFlowNode(flow, 'condition', 'If / else');
    renderFlowEditor();
  });
  flowEditor.querySelector('#addOutputNodeBtn')?.addEventListener('click', () => {
    addFlowNode(flow, 'output', 'End');
    renderFlowEditor();
  });
  flowEditor.querySelector('#deleteEdgeBtn')?.addEventListener('click', () => {
    if (!selectedFlowEdgeId) return;
    flow.edges = flow.edges.filter((edge) => edge.id !== selectedFlowEdgeId);
    selectedFlowEdgeId = null;
    renderFlowEditor();
  });

  flowEditor.querySelector('#saveFlowBtn')?.addEventListener('click', async () => {
    await saveFlow(flow);
  });

  renderFlowInspector(flow);
}

function renderFlowInspector(flow: Flow) {
  if (!flowInspector) return;
  const selectedEdge = selectedFlowEdgeId ? flow.edges.find((edge) => edge.id === selectedFlowEdgeId) || null : null;
  if (selectedEdge) {
    const sourceNode = flow.nodes.find((node) => node.id === selectedEdge.source);
    const targetNode = flow.nodes.find((node) => node.id === selectedEdge.target);
    const sourceType = sourceNode?.type || 'agent';
    const conditionEnabled = sourceType === 'condition';
    const edgeCondition = selectedEdge.condition || 'any';
    flowInspector.innerHTML = `
      <div class="flow-field">
        <label>Workflow name</label>
        <input id="insFlowName" value="${flow.name}" />
      </div>
      <div class="flow-field">
        <label>Description</label>
        <textarea id="insFlowDesc">${flow.description || ''}</textarea>
      </div>
      <div class="flow-field">
        <label>Status</label>
        <select id="insFlowStatus">
          <option value="draft" ${flow.status === 'draft' ? 'selected' : ''}>draft</option>
          <option value="active" ${flow.status === 'active' ? 'selected' : ''}>active</option>
        </select>
      </div>
      <hr class="ins-sep" />
      <div class="flow-field">
        <label>Source</label>
        <input value="${sourceNode?.label || selectedEdge.source}" disabled />
      </div>
      <div class="flow-field">
        <label>Target</label>
        <input value="${targetNode?.label || selectedEdge.target}" disabled />
      </div>
      <div class="flow-field">
        <label>Condition</label>
        <select id="insEdgeCondition" ${conditionEnabled ? '' : 'disabled'}>
          <option value="any" ${edgeCondition === 'any' ? 'selected' : ''}>any</option>
          <option value="yes" ${edgeCondition === 'yes' ? 'selected' : ''}>yes</option>
          <option value="no" ${edgeCondition === 'no' ? 'selected' : ''}>no</option>
        </select>
      </div>
      <div class="flow-meta">${conditionEnabled ? 'Para nodos condition puedes enrutar yes/no.' : 'Este tipo de nodo solo usa condition "any".'}</div>
      <div class="flow-actions">
        <button id="deleteEdgeInspectorBtn" class="ghost" type="button">Delete edge</button>
        <button id="saveEdgeInspectorBtn" class="pill" type="button">Apply</button>
      </div>
    `;
    flowInspector.querySelector('#deleteEdgeInspectorBtn')?.addEventListener('click', () => {
      flow.edges = flow.edges.filter((edge) => edge.id !== selectedEdge.id);
      selectedFlowEdgeId = null;
      renderFlowEditor();
    });
    flowInspector.querySelector('#saveEdgeInspectorBtn')?.addEventListener('click', async () => {
      flow.name = (flowInspector.querySelector('#insFlowName') as HTMLInputElement | null)?.value.trim() || flow.name;
      flow.description = (flowInspector.querySelector('#insFlowDesc') as HTMLTextAreaElement | null)?.value || flow.description;
      const flowStatus =
        ((flowInspector.querySelector('#insFlowStatus') as HTMLSelectElement | null)?.value as 'draft' | 'active') ||
        flow.status;
      flow.status = flowStatus;
      const nextConditionRaw =
        ((flowInspector.querySelector('#insEdgeCondition') as HTMLSelectElement | null)?.value as 'any' | 'yes' | 'no') ||
        'any';
      const nextCondition = conditionEnabled ? nextConditionRaw : 'any';
      flow.edges = flow.edges.map((edge) => (edge.id === selectedEdge.id ? { ...edge, condition: nextCondition } : edge));
      await saveFlow(flow);
    });
    return;
  }

  const selectedNode = flow.nodes.find((node) => node.id === selectedFlowNodeId) || flow.nodes[0];
  if (!selectedNode) {
    flowInspector.innerHTML = '<div class="flow-meta">No hay nodos en este flujo.</div>';
    return;
  }
  const config = selectedNode.config || {};

  const agentOptions = [''].concat(cachedAgents.map((agent) => agent.id));
  const agentLabels = new Map(cachedAgents.map((agent) => [agent.id, `${agent.name} (${agent.role})`]));
  const agentSelect = agentOptions
    .map((id) => {
      const label = id ? agentLabels.get(id) || id : 'Selecciona agente';
      const selected = (config.agentId || config.agentName || '') === id ? 'selected' : '';
      return `<option value="${id}" ${selected}>${label}</option>`;
    })
    .join('');
  const modelChoices = ['', 'gpt-5', 'gpt-5-mini', 'gpt-4.1', 'gpt-4.1-mini'];
  const selectedModel = (config.model || '').trim();
  const modelSelect = modelChoices
    .map((model) => {
      const label = model || 'Auto (modelo del agente/default)';
      const selected = model === selectedModel ? 'selected' : '';
      return `<option value="${model}" ${selected}>${label}</option>`;
    })
    .join('');
  const effortChoices = ['', 'minimal', 'low', 'medium', 'high'];
  const selectedEffort = (config.effort || '').trim().toLowerCase();
  const effortSelect = effortChoices
    .map((effort) => {
      const label = effort || 'Auto';
      const selected = effort === selectedEffort ? 'selected' : '';
      return `<option value="${effort}" ${selected}>${label}</option>`;
    })
    .join('');
  const isAgentNode = selectedNode.type === 'agent';

  flowInspector.innerHTML = `
    <div class="flow-field">
      <label>Workflow name</label>
      <input id="insFlowName" value="${flow.name}" />
    </div>
    <div class="flow-field">
      <label>Description</label>
      <textarea id="insFlowDesc">${flow.description || ''}</textarea>
    </div>
    <div class="flow-field">
      <label>Status</label>
      <select id="insFlowStatus">
        <option value="draft" ${flow.status === 'draft' ? 'selected' : ''}>draft</option>
        <option value="active" ${flow.status === 'active' ? 'selected' : ''}>active</option>
      </select>
    </div>
    <hr class="ins-sep" />
    <div class="flow-field">
      <label>Node type</label>
      <select id="insNodeType">
        <option value="trigger" ${selectedNode.type === 'trigger' ? 'selected' : ''}>trigger</option>
        <option value="agent" ${selectedNode.type === 'agent' ? 'selected' : ''}>agent</option>
        <option value="condition" ${selectedNode.type === 'condition' ? 'selected' : ''}>condition</option>
        <option value="output" ${selectedNode.type === 'output' ? 'selected' : ''}>output</option>
      </select>
    </div>
    <div class="flow-field">
      <label>Name</label>
      <input id="insNodeLabel" value="${selectedNode.label}" />
    </div>
    <div class="flow-field">
      <label>Instructions</label>
      <textarea id="insNodeInstruction">${config.instruction || config.template || config.prefix || config.keyword || ''}</textarea>
    </div>
    <div class="flow-field">
      <label>Agent</label>
      <select id="insNodeAgent">${agentSelect}</select>
    </div>
    <div class="flow-field">
      <label>Model</label>
      <select id="insNodeModel" ${isAgentNode ? '' : 'disabled'}>${modelSelect}</select>
    </div>
    <div class="flow-field">
      <label>Reasoning effort</label>
      <select id="insNodeEffort" ${isAgentNode ? '' : 'disabled'}>${effortSelect}</select>
    </div>
    <div class="flow-actions">
      <button id="deleteNodeBtn" class="ghost" type="button">Delete node</button>
      <button id="saveInspectorBtn" class="pill" type="button">Apply</button>
    </div>
  `;

  flowInspector.querySelector('#deleteNodeBtn')?.addEventListener('click', () => {
    flow.nodes = flow.nodes.filter((node) => node.id !== selectedNode.id);
    flow.edges = flow.edges.filter((edge) => edge.source !== selectedNode.id && edge.target !== selectedNode.id);
    selectedFlowNodeId = flow.nodes[0]?.id || null;
    selectedFlowEdgeId = null;
    renderFlowEditor();
  });

  flowInspector.querySelector('#saveInspectorBtn')?.addEventListener('click', async () => {
    const flowName = (flowInspector.querySelector('#insFlowName') as HTMLInputElement | null)?.value || flow.name;
    const flowDesc =
      (flowInspector.querySelector('#insFlowDesc') as HTMLTextAreaElement | null)?.value || flow.description;
    const flowStatus =
      ((flowInspector.querySelector('#insFlowStatus') as HTMLSelectElement | null)?.value as
        | 'draft'
        | 'active') || flow.status;
    const nodeType =
      ((flowInspector.querySelector('#insNodeType') as HTMLSelectElement | null)?.value as FlowNodeType) ||
      selectedNode.type;
    const nodeLabel =
      (flowInspector.querySelector('#insNodeLabel') as HTMLInputElement | null)?.value || selectedNode.label;
    const instruction =
      (flowInspector.querySelector('#insNodeInstruction') as HTMLTextAreaElement | null)?.value || '';
    const agentId = (flowInspector.querySelector('#insNodeAgent') as HTMLSelectElement | null)?.value || '';
    const model = (flowInspector.querySelector('#insNodeModel') as HTMLSelectElement | null)?.value.trim() || '';
    const effort = (flowInspector.querySelector('#insNodeEffort') as HTMLSelectElement | null)?.value.trim() || '';

    const patchedNodes = flow.nodes.map((node) => {
      if (node.id !== selectedNode.id) return node;
      const nextConfig: Record<string, string> = { ...(node.config || {}) };
      if (nodeType === 'agent') {
        nextConfig.agentId = agentId;
        nextConfig.instruction = instruction;
        if (model) nextConfig.model = model;
        else delete nextConfig.model;
        if (effort) nextConfig.effort = effort;
        else delete nextConfig.effort;
      } else if (nodeType === 'trigger') {
        nextConfig.prefix = instruction;
        delete nextConfig.model;
        delete nextConfig.effort;
      } else if (nodeType === 'condition') {
        nextConfig.keyword = instruction;
        delete nextConfig.model;
        delete nextConfig.effort;
      } else {
        nextConfig.template = instruction;
        delete nextConfig.model;
        delete nextConfig.effort;
      }
      return {
        ...node,
        type: nodeType,
        label: nodeLabel,
        config: nextConfig
      };
    });

    flow.name = flowName.trim() || flow.name;
    flow.description = flowDesc;
    flow.status = flowStatus;
    flow.nodes = patchedNodes;
    await saveFlow(flow);
  });
}

async function saveFlow(flow: Flow) {
  const data = await api<{ flow: Flow }>(`/flows/${flow.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: flow.name,
      description: flow.description,
      status: flow.status,
      nodes: flow.nodes,
      edges: flow.edges
    })
  });
  const idx = cachedFlows.findIndex((item) => item.id === flow.id);
  if (idx >= 0) cachedFlows[idx] = data.flow;
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
}

async function loadFlows() {
  const data = await api<{ flows: Flow[] }>('/flows');
  cachedFlows = data.flows;
  if (!selectedFlowId && cachedFlows.length > 0) selectedFlowId = cachedFlows[0].id;
  if (!selectedFlowId && cachedFlows.length === 0) {
    selectedFlowNodeId = null;
    selectedFlowEdgeId = null;
  }
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
}

function renderFlowRuns(runs: FlowRun[]) {
  flowRunList.innerHTML = '';
  if (flowRunLoading) {
    const loadingCard = document.createElement('div');
    loadingCard.className = 'flow-run-card is-running';
    loadingCard.innerHTML = `
      <div class="thread-title">Ejecutando flujo…</div>
      <div class="flow-run-meta">Procesando pasos</div>
    `;
    flowRunList.appendChild(loadingCard);
  }

  runs.forEach((run, index) => {
    const card = document.createElement('div');
    card.className = `flow-run-card ${index === 0 ? 'is-latest' : ''}`;
    const steps = run.steps
      .map((step) => `<div class="flow-step ${step.status}">${step.nodeLabel}: ${step.output}</div>`)
      .join('');
    card.innerHTML = `
      <div class="thread-title">Run ${run.id.slice(0, 6)}</div>
      <div class="flow-run-meta">${run.status} · ${new Date(run.startedAt).toLocaleString()}</div>
      <div class="flow-run-steps">${steps || 'Sin pasos'}</div>
      ${run.error ? `<div class="flow-run-meta">Error: ${run.error}</div>` : ''}
    `;
    flowRunList.appendChild(card);
  });
}

async function runFlowWithPrompt(flow: Flow) {
  const input = window.prompt('Input para ejecutar el flujo', '');
  if (input == null) return;
  flowRunLoading = true;
  renderFlowRuns(activeFlowRun ? [activeFlowRun] : []);
  renderFlowEditor();
  try {
    await api(`/flows/${flow.id}/run`, {
      method: 'POST',
      body: JSON.stringify({ input })
    });
  } finally {
    flowRunLoading = false;
    await loadFlowRuns();
  }
}

async function loadFlowRuns() {
  const flow = getSelectedFlow();
  if (!flow) {
    flowRunList.innerHTML = '<div class="flow-meta">Sin flujo seleccionado.</div>';
    return;
  }
  const data = await api<{ runs: FlowRun[] }>(`/flow-runs?flowId=${flow.id}`);
  activeFlowRun = data.runs[0] || null;
  renderFlowRuns(data.runs);
  renderFlowEditor();
}

function normalizeEpochMs(value?: number | null) {
  if (!value) return null;
  return value < 1_000_000_000_000 ? value * 1000 : value;
}

function formatWindowLabel(mins?: number | null, fallback = 'Window') {
  if (!mins || mins <= 0) return fallback;
  if (mins === 10080) return 'Weekly';
  if (mins === 1440) return 'Daily';
  if (mins % 60 === 0 && mins < 1440) return `${mins / 60}h`;
  return `${mins}m`;
}

function formatResetLabel(reset?: number | null) {
  const epochMs = normalizeEpochMs(reset);
  if (!epochMs) return '';
  return new Date(epochMs).toLocaleString([], {
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    day: 'numeric'
  });
}

function renderRateWindow(
  windowData: RateLimitWindow | null | undefined,
  labelEl: HTMLSpanElement,
  valueEl: HTMLSpanElement,
  fallbackLabel: string
) {
  if (!windowData) {
    labelEl.textContent = fallbackLabel;
    valueEl.textContent = '--';
    return null;
  }
  const remaining = Math.max(0, 100 - (windowData.usedPercent || 0));
  const resetLabel = formatResetLabel(windowData.resetsAt);
  labelEl.textContent = formatWindowLabel(windowData.windowDurationMins, fallbackLabel);
  valueEl.textContent = resetLabel ? `${remaining}% · ${resetLabel}` : `${remaining}%`;
  return remaining;
}

function updateRateLimitsCard(data: RateLimitsResponse) {
  if (rateLimitCards.length === 0) return;

  const snapshot =
    data.rateLimitsByLimitId?.codex ||
    data.rateLimitsByLimitId?.default ||
    data.rateLimits ||
    null;

  if (!snapshot) {
    rateLimitCards.forEach((card) => {
      card.percent.textContent = '--';
      card.summary.textContent = 'Sin datos';
      card.primaryLabel.textContent = 'Primary';
      card.primaryValue.textContent = '--';
      card.secondaryLabel.textContent = 'Secondary';
      card.secondaryValue.textContent = '--';
      card.note.textContent = 'No se pudieron leer los rate limits.';
      card.alert.textContent = 'SIN DATOS';
      card.alert.className = 'kpi-pill kpi-warn';
      card.bar.className = 'kpi-bar-fill kpi-warn';
      card.bar.style.width = '0%';
    });
    return;
  }

  const sampleCard = rateLimitCards[0];
  const primaryRemaining = renderRateWindow(
    snapshot.primary,
    sampleCard.primaryLabel,
    sampleCard.primaryValue,
    'Primary'
  );
  const secondaryRemaining = renderRateWindow(
    snapshot.secondary,
    sampleCard.secondaryLabel,
    sampleCard.secondaryValue,
    'Secondary'
  );

  rateLimitCards.slice(1).forEach((card) => {
    renderRateWindow(snapshot.primary, card.primaryLabel, card.primaryValue, 'Primary');
    renderRateWindow(snapshot.secondary, card.secondaryLabel, card.secondaryValue, 'Secondary');
  });

  const values = [primaryRemaining, secondaryRemaining].filter((value): value is number => value !== null);
  const minRemaining = values.length > 0 ? Math.min(...values) : 0;

  let level: 'kpi-ok' | 'kpi-warn' | 'kpi-bad' = 'kpi-ok';
  let label = 'ESTABLE';
  let note = 'Rate limits en buen estado.';
  if (minRemaining <= 15) {
    level = 'kpi-bad';
    label = 'CRITICO';
    note = 'Queda poco margen. Conviene pausar tareas intensivas.';
  } else if (minRemaining <= 35) {
    level = 'kpi-warn';
    label = 'RIESGO';
    note = 'Queda margen limitado en al menos una ventana.';
  }

  rateLimitCards.forEach((card) => {
    card.percent.textContent = `${minRemaining}%`;
    card.summary.textContent = values.length > 1 ? 'Mínimo entre ventanas' : 'Ventana principal';
    card.note.textContent = note;
    card.alert.textContent = label;
    card.alert.className = `kpi-pill ${level}`;
    card.bar.className = `kpi-bar-fill ${level}`;
    card.bar.style.width = `${Math.max(0, minRemaining)}%`;
  });
}

async function loadRateLimits() {
  try {
    const data = await api<RateLimitsResponse>('/rate-limits');
    updateRateLimitsCard(data);
  } catch (err: any) {
    updateRateLimitsCard({});
    rateLimitCards.forEach((card) => {
      card.note.textContent = `No disponible: ${err?.message || 'sin conexión'}`;
    });
  }
}

function updateGitButtons(status: GitStatus | null) {
  if (gitConnectBtn) {
    if (!status) {
      gitConnectBtn.textContent = 'Git';
      gitConnectBtn.title = 'No disponible';
    } else if (status.connected) {
      gitConnectBtn.textContent = `Git: ${status.branch || 'main'}`;
      gitConnectBtn.title = status.remote || 'origin configurado';
    } else {
      gitConnectBtn.textContent = 'Conectar Git';
      gitConnectBtn.title = status.isRepo ? 'Falta configurar remote origin' : 'Repositorio Git no inicializado';
    }
  }

  if (gitPushBtn) {
    const canPush = Boolean(status?.connected);
    gitPushBtn.disabled = !canPush;
    gitPushBtn.title = canPush ? 'Commit y push al remoto' : 'Conecta Git primero';
  }
}

async function loadGitStatus() {
  try {
    const status = await api<GitStatus>('/git/status');
    updateGitButtons(status);
    return status;
  } catch {
    updateGitButtons(null);
    return null;
  }
}

async function connectGit() {
  const current = await loadGitStatus();
  const remoteDefault = current?.remote || '';
  const branchDefault = current?.branch || 'main';
  const remoteUrl = window.prompt('URL remota de Git (origin)', remoteDefault);
  if (remoteUrl == null) return;
  const cleanRemote = remoteUrl.trim();
  if (!cleanRemote) {
    window.alert('Debes ingresar la URL del repositorio remoto.');
    return;
  }

  const branch = window.prompt('Rama principal para subir avances', branchDefault);
  if (branch == null) return;
  const cleanBranch = branch.trim() || 'main';

  try {
    const connected = await api<GitStatus>('/git/connect', {
      method: 'POST',
      body: JSON.stringify({ remoteUrl: cleanRemote, branch: cleanBranch })
    });
    updateGitButtons(connected);
    window.alert(`Git conectado en ${connected.branch || cleanBranch}.`);
  } catch (err: any) {
    window.alert(`No se pudo conectar Git: ${err?.message || 'error desconocido'}`);
    await loadGitStatus();
  }
}

async function pushGitProgress() {
  const status = await loadGitStatus();
  if (!status?.connected) {
    window.alert('Primero conecta Git.');
    return;
  }

  const message = window.prompt('Mensaje del commit', 'chore: avance del proyecto');
  if (message == null) return;
  const branch = window.prompt('Rama para subir', status.branch || 'main');
  if (branch == null) return;

  try {
    const result = await api<GitPushResponse>('/git/push', {
      method: 'POST',
      body: JSON.stringify({
        message: message.trim() || 'chore: avance del proyecto',
        branch: branch.trim() || status.branch || 'main'
      })
    });
    const commitPart = result.commit ? ` Commit: ${result.commit}.` : '';
    const commitAction = result.committed ? 'Cambios confirmados y enviados.' : 'Sin cambios para commit, push ejecutado.';
    window.alert(`${commitAction}${commitPart}`);
  } catch (err: any) {
    window.alert(`No se pudo subir avances: ${err?.message || 'error desconocido'}`);
  } finally {
    await loadGitStatus();
  }
}

async function uploadAttachment(file: File) {
  const form = new FormData();
  form.append('file', file);
  const doUpload = async (base: string) =>
    fetch(`${base}/files`, { method: 'POST', body: form });

  let res: Response;
  try {
    res = await doUpload(backendBase);
  } catch (err) {
    if (backendBase !== proxyBase) {
      res = await doUpload(proxyBase);
    } else {
      throw err;
    }
  }
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as {
    file: { id: string; originalName: string; mimetype?: string };
  };
}

function renderPendingAttachments() {
  attachmentTray.innerHTML = '';
  if (pendingAttachments.length === 0) return;

  pendingAttachments.forEach((file) => {
    const chip = document.createElement('div');
    chip.className = 'attachment-chip';
    if (file.previewUrl) {
      const thumb = document.createElement('img');
      thumb.className = 'attachment-thumb';
      thumb.src = file.previewUrl;
      thumb.alt = file.originalName;
      chip.appendChild(thumb);
    } else {
      const thumbFallback = document.createElement('div');
      thumbFallback.className = 'attachment-thumb';
      chip.appendChild(thumbFallback);
    }

    const meta = document.createElement('div');
    meta.className = 'attachment-meta';
    const name = document.createElement('span');
    name.className = 'attachment-name';
    name.textContent = file.originalName;
    const kind = document.createElement('span');
    kind.className = 'attachment-kind';
    kind.textContent = file.mimetype?.startsWith('image/') ? 'Imagen' : 'Archivo';
    meta.appendChild(name);
    meta.appendChild(kind);
    chip.appendChild(meta);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'attachment-remove';
    removeBtn.setAttribute('aria-label', 'Quitar imagen');
    removeBtn.type = 'button';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      const removed = pendingAttachments.find((item) => item.id === file.id);
      if (removed) revokeAttachmentPreview(removed);
      pendingAttachments = pendingAttachments.filter((item) => item.id !== file.id);
      renderPendingAttachments();
    });
    chip.appendChild(removeBtn);
    attachmentTray.appendChild(chip);
  });
}

async function queueAttachments(files: File[], errorPrefix: string) {
  for (const file of files) {
    try {
      const { file: uploaded } = await uploadAttachment(file);
      pendingAttachments.push({
        ...uploaded,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      });
    } catch (err: any) {
      addMessage('assistant', `${errorPrefix}: ${err.message}`);
    }
  }
  renderPendingAttachments();
}

async function healthCheck() {
  try {
    await api('/health');
    setStatus(true, 'Conectado');
  } catch {
    setStatus(false, 'Sin conexión');
  }
}

async function syncChatState() {
  if (syncInFlight) return;
  syncInFlight = true;
  try {
    await loadHistory();
    if (currentThreadId) {
      await loadThread(currentThreadId);
    }
  } catch {
    // ignore transient sync errors
  } finally {
    syncInFlight = false;
  }
}

async function safeInitStep(stepName: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    console.warn(`[init] ${stepName} failed`, err);
  }
}


document.getElementById('sendBtn')?.addEventListener('click', sendMessage);

document.getElementById('clearBtn')?.addEventListener('click', () => {
  clearThinkingIndicator();
  clearPendingAttachments();
  chatMessages.innerHTML = '';
  emptyState.style.display = 'block';
});

document.getElementById('uploadBtn')?.addEventListener('click', () => {
  fileInput.click();
});

document.getElementById('mobileImageBtn')?.addEventListener('click', () => {
  imageInput.click();
});

document.getElementById('mobileCameraBtn')?.addEventListener('click', () => {
  cameraInput.click();
});

mobileNavBtn?.addEventListener('click', () => {
  const open = document.body.classList.contains('drawer-open-left');
  if (open) {
    closeMobileDrawers();
    return;
  }
  openMobileDrawer('left');
});

mobilePanelsBtn?.addEventListener('click', () => {
  const open = document.body.classList.contains('drawer-open-right');
  if (open) {
    closeMobileDrawers();
    return;
  }
  openMobileDrawer('right');
});

mobileDrawerBackdrop?.addEventListener('click', closeMobileDrawers);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMobileDrawers();
});

window.addEventListener('resize', () => {
  if (!isMobileLayout()) closeMobileDrawers();
});

mobileRateToggle?.addEventListener('click', () => {
  if (!mobileRateCard) return;
  const expanded = mobileRateCard.classList.toggle('expanded');
  mobileRateToggle.textContent = expanded ? 'Ocultar' : 'Detalles';
});

fileInput.addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  if (files.length === 0) return;
  await queueAttachments(files, 'Error al subir archivo');
  input.value = '';
});

imageInput.addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  if (files.length === 0) return;
  await queueAttachments(files, 'Error al subir imagen');
  input.value = '';
});

cameraInput.addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  if (files.length === 0) return;
  await queueAttachments(files, 'Error al subir imagen');
  input.value = '';
});

promptInput.addEventListener('paste', async (event: ClipboardEvent) => {
  const items = event.clipboardData?.items;
  if (!items?.length) return;
  const imageFiles: File[] = [];

  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) imageFiles.push(file);
    }
  }

  if (imageFiles.length === 0) return;
  event.preventDefault();
  await queueAttachments(imageFiles, 'Error al pegar imagen');
});

document.addEventListener('paste', async (event: ClipboardEvent) => {
  if (event.target === promptInput) return;
  const items = event.clipboardData?.items;
  if (!items?.length) return;
  const imageFiles = Array.from(items)
    .filter((item) => item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
  if (imageFiles.length === 0) return;
  event.preventDefault();
  await queueAttachments(imageFiles, 'Error al pegar imagen');
  promptInput.focus();
});

promptInput.addEventListener('keydown', (event) => {
  const shouldSend =
    event.key === 'Enter' &&
    !event.isComposing &&
    (event.ctrlKey || event.metaKey || (isMobileLayout() && !event.shiftKey));
  if (shouldSend) {
    event.preventDefault();
    sendMessage();
  }
});

Array.from(document.querySelectorAll('.chip')).forEach((chip) => {
  chip.addEventListener('click', () => {
    const prompt = (chip as HTMLButtonElement).dataset.prompt || '';
    promptInput.value = prompt;
    promptInput.focus();
  });
});

document.getElementById('newThreadBtn')?.addEventListener('click', () => {
  currentThreadId = null;
  lastThreadSignature = '';
  clearThinkingIndicator();
  clearPendingAttachments();
  chatMessages.innerHTML = '';
  emptyState.style.display = 'block';
  closeMobileDrawers();
});

document.getElementById('addShortcutBtn')?.addEventListener('click', async () => {
  const title = window.prompt('Nombre del atajo');
  const prompt = window.prompt('Prompt del atajo');
  if (!title || !prompt) return;
  await api('/shortcuts', { method: 'POST', body: JSON.stringify({ title, prompt }) });
  await loadShortcuts();
});

document.getElementById('addAgentBtn')?.addEventListener('click', async () => {
  const name = window.prompt('Nombre del agente');
  const role = window.prompt('Rol del agente');
  if (!name || !role) return;
  await api('/agents', { method: 'POST', body: JSON.stringify({ name, role }) });
  await loadAgents();
});

document.getElementById('seedAgentsBtn')?.addEventListener('click', async () => {
  await api('/agents/seed', { method: 'POST' });
  await loadAgents();
});

document.getElementById('refreshTasksBtn')?.addEventListener('click', loadTasks);
document.getElementById('addTaskBtn')?.addEventListener('click', async () => {
  const title = window.prompt('Título de la tarea');
  if (!title) return;
  const owner = window.prompt('Asignar a (opcional)') || undefined;
  await api('/tasks', { method: 'POST', body: JSON.stringify({ title, owner }) });
  await loadTasks();
});

agentTaskForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = boardTaskTitleInput?.value.trim() || '';
  if (!title) {
    window.alert('Agrega un titulo para la tarea.');
    boardTaskTitleInput?.focus();
    return;
  }
  const ownerValue = boardTaskOwnerSelect?.value || 'Unassigned';
  const note = boardTaskNoteInput?.value.trim() || '';
  const data = await api<{ task: { id: string } }>('/tasks', {
    method: 'POST',
    body: JSON.stringify({ title, owner: ownerValue === 'Unassigned' ? undefined : ownerValue })
  });
  if (note) {
    await api(`/tasks/${data.task.id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text: note })
    });
  }
  if (boardTaskTitleInput) boardTaskTitleInput.value = '';
  if (boardTaskNoteInput) boardTaskNoteInput.value = '';
  await loadTasks();
});

boardBtn?.addEventListener('click', () => {
  setMainView(activeMainView === 'chat' ? 'board' : 'chat');
  if (window.location.hash === studioRouteHash) history.replaceState(null, '', window.location.pathname + window.location.search);
  setWorkflowFocus(false);
  if (activeMainView === 'board') {
    renderAgentBoard();
  }
});

flowBtn?.addEventListener('click', () => {
  const openStudio = activeMainView !== 'flows';
  setMainView(openStudio ? 'flows' : 'chat');
  if (openStudio) {
    if (window.location.hash !== studioRouteHash) window.location.hash = studioRouteHash;
    setWorkflowFocus(true);
    renderFlowList();
    renderFlowEditor();
    void loadFlowRuns();
  } else {
    if (window.location.hash === studioRouteHash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setWorkflowFocus(false);
  }
});

flowFocusBtn?.addEventListener('click', () => {
  const next = !document.body.classList.contains('workflow-focus');
  if (next) {
    setMainView('flows');
    if (window.location.hash !== studioRouteHash) window.location.hash = studioRouteHash;
  } else if (window.location.hash === studioRouteHash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  setWorkflowFocus(next);
});

flowRouteBtn?.addEventListener('click', async () => {
  const studioUrl = `${window.location.origin}${window.location.pathname}${window.location.search}${studioRouteHash}`;
  try {
    await navigator.clipboard.writeText(studioUrl);
    flowRouteBtn.textContent = 'Copiada';
    window.setTimeout(() => {
      if (flowRouteBtn) flowRouteBtn.textContent = 'Ruta studio';
    }, 1100);
  } catch {
    window.prompt('Copia esta ruta:', studioUrl);
  }
});

window.addEventListener('hashchange', applyRouteFromHash);
window.addEventListener('beforeunload', () => stopScreenShare(null));

boardAddTaskBtn?.addEventListener('click', async () => {
  setMainView('board');
  boardTaskTitleInput?.focus();
});

boardRefreshBtn?.addEventListener('click', async () => {
  await loadAgents();
  await loadTasks();
  renderAgentBoard();
});

document.getElementById('addFlowBtn')?.addEventListener('click', async () => {
  const name = window.prompt('Nombre del flujo');
  if (!name) return;
  const description = window.prompt('Descripcion') || '';
  const data = await api<{ flow: Flow }>('/flows', {
    method: 'POST',
    body: JSON.stringify({ name, description })
  });
  cachedFlows.unshift(data.flow);
  selectedFlowId = data.flow.id;
  selectedFlowNodeId = data.flow.nodes[0]?.id || null;
  selectedFlowEdgeId = null;
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
});

flowLibraryNodeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const flow = getSelectedFlow();
    if (!flow) {
      window.alert('Selecciona o crea un workflow primero.');
      return;
    }
    const nodeType = button.dataset.flowNodeType as FlowNodeType | undefined;
    if (!nodeType) return;
    addFlowNode(flow, nodeType, button.textContent?.trim() || undefined);
    renderFlowEditor();
  });
});

function formatAgentsForPlanner() {
  if (cachedAgents.length === 0) return 'Sin agentes disponibles.';
  return cachedAgents
    .map((agent) => {
      const parts = [
        `id: ${agent.id}`,
        `nombre: ${agent.name}`,
        `responsabilidades: ${agent.role || 'no especificadas'}`,
        `herramientas permitidas: no provistas`,
        `limitaciones: no provistas`
      ];
      return `- ${parts.join(' | ')}`;
    })
    .join('\n');
}

function buildPlannerFlowPayload(name: string, description: string) {
  const triggerId = makeId('node');
  const agentId = makeId('node');
  const outputId = makeId('node');
  const agentsList = formatAgentsForPlanner();
  const instruction = [
    'Eres el PLANNER de un sistema de agentes que ejecuta tareas en paralelo.',
    'OBJETIVO: A partir de una IDEA SIMPLE del usuario, produce un plan ejecutable end-to-end.',
    'REGLAS:',
    '- Usa solo los agentes disponibles listados en el contexto. Si falta alguno esencial, sugiere crearlo (rol + herramientas).',
    '- Minimiza la cantidad de agentes: usa el menor conjunto que cubra todo.',
    '- Tareas deben ser verificables: cada tarea con outputs y criterios de aceptacion.',
    '- Marca tareas como PARALLELIZABLE cuando no dependan de otras.',
    '- Evita tareas vagas sin output concreto.',
    '- No bloquees el plan por dudas menores: usa supuestos explicitos.',
    'ENTREGABLES: objetivo operativo, DoD, agentes necesarios + justificacion, tareas con asignacion y dependencias, info faltante minima, supuestos, pendientes.',
    'FORMATO DE RESPUESTA:',
    '1) Goal',
    '2) DoD',
    '3) Agentes Necesarios',
    '4) Tareas',
    '5) Dependencias',
    '6) Info Faltante',
    '7) Supuestos',
    '8) Pendientes'
  ].join('\n');
  return {
    name,
    description,
    status: 'active' as const,
    nodes: [
      {
        id: triggerId,
        type: 'trigger',
        label: 'Entrada (idea simple)',
        config: {
          prefix: `AGENTES_DISPONIBLES:\n${agentsList}\n\nIDEA_SIMPLE:`
        }
      },
      {
        id: agentId,
        type: 'agent',
        label: 'Planner (desarrollo)',
        config: {
          instruction
        }
      },
      {
        id: outputId,
        type: 'output',
        label: 'Plan final',
        config: { template: '{{context}}' }
      }
    ],
    edges: [
      { id: makeId('edge'), source: triggerId, target: agentId, condition: 'any' },
      { id: makeId('edge'), source: agentId, target: outputId, condition: 'any' }
    ]
  };
}

function findAgentForTemplate(hints: string[]) {
  const normalizedHints = hints.map((hint) => hint.toLowerCase());
  return (
    cachedAgents.find((agent) =>
      normalizedHints.some((hint) => agent.name.toLowerCase().includes(hint) || agent.role.toLowerCase().includes(hint))
    ) || null
  );
}

function buildMultiAgentTestFlowPayload(name: string, description: string) {
  const triggerId = makeId('node');
  const plannerId = makeId('node');
  const uxId = makeId('node');
  const frontendId = makeId('node');
  const backendId = makeId('node');
  const qaId = makeId('node');
  const outputId = makeId('node');

  const plannerAgent = findAgentForTemplate(['coordinador', 'review', 'routing']);
  const uxAgent = findAgentForTemplate(['ux', 'journey', 'diseñador']);
  const frontendAgent = findAgentForTemplate(['frontend', 'components']);
  const backendAgent = findAgentForTemplate(['backend', 'api', 'data']);
  const qaAgent = findAgentForTemplate(['qa', 'testing']);

  const taskPromptTemplate = [
    'Recibirás una tarea detallada con responsabilidades por agente.',
    'Objetivo: producir entregables concretos por etapa con mínimo costo de tokens.',
    'Entrega salida clara, accionable y con criterios de terminado.'
  ].join(' ');

  return {
    name,
    description,
    status: 'active' as const,
    nodes: [
      {
        id: triggerId,
        type: 'trigger' as const,
        label: 'Prompt detallado',
        config: {
          prefix: 'TAREA:'
        }
      },
      {
        id: plannerId,
        type: 'agent' as const,
        label: 'Planner de entregables',
        config: {
          agentId: plannerAgent?.id || '',
          instruction:
            'Divide la tarea en subtareas por agente y define dependencias. Responde en pasos claros para ejecución.',
          model: 'gpt-5-mini',
          effort: 'minimal'
        }
      },
      {
        id: uxId,
        type: 'agent' as const,
        label: 'UX / Diseño',
        config: {
          agentId: uxAgent?.id || '',
          instruction:
            'Define estructura visual, experiencia y criterios de aceptación UX para esta tarea.',
          model: 'gpt-4.1-mini',
          effort: 'low'
        }
      },
      {
        id: frontendId,
        type: 'agent' as const,
        label: 'Frontend',
        config: {
          agentId: frontendAgent?.id || '',
          instruction:
            'Propone plan de implementación frontend por componentes, estados y validaciones.',
          model: 'gpt-4.1-mini',
          effort: 'low'
        }
      },
      {
        id: backendId,
        type: 'agent' as const,
        label: 'Backend',
        config: {
          agentId: backendAgent?.id || '',
          instruction:
            'Define endpoints, contratos, validaciones y persistencia necesarios para soportar la tarea.',
          model: 'gpt-4.1-mini',
          effort: 'low'
        }
      },
      {
        id: qaId,
        type: 'agent' as const,
        label: 'QA',
        config: {
          agentId: qaAgent?.id || '',
          instruction:
            'Construye checklist de pruebas funcionales/regresión y criterios de salida para la tarea.',
          model: 'gpt-4.1-mini',
          effort: 'minimal'
        }
      },
      {
        id: outputId,
        type: 'output' as const,
        label: 'Consolidado final',
        config: {
          template: '{{context}}'
        }
      }
    ],
    edges: [
      { id: makeId('edge'), source: triggerId, target: plannerId, condition: 'any' as const },
      { id: makeId('edge'), source: plannerId, target: uxId, condition: 'any' as const },
      { id: makeId('edge'), source: uxId, target: frontendId, condition: 'any' as const },
      { id: makeId('edge'), source: frontendId, target: backendId, condition: 'any' as const },
      { id: makeId('edge'), source: backendId, target: qaId, condition: 'any' as const },
      { id: makeId('edge'), source: qaId, target: outputId, condition: 'any' as const }
    ],
    promptTemplate: taskPromptTemplate
  };
}

function buildVoiceFixFlowPayload(name: string, description: string) {
  const triggerId = makeId('node');
  const plannerId = makeId('node');
  const asrId = makeId('node');
  const realtimeId = makeId('node');
  const uxId = makeId('node');
  const qaId = makeId('node');
  const outputId = makeId('node');

  const plannerAgent = findAgentForTemplate(['coordinador', 'review', 'routing']);
  const asrAgent = findAgentForTemplate(['voice', 'voz', 'asr', 'speech', 'transcribe']);
  const realtimeAgent = findAgentForTemplate(['realtime', 'webrtc', 'backend', 'api']);
  const uxAgent = findAgentForTemplate(['ux', 'copy', 'conversation']);
  const qaAgent = findAgentForTemplate(['qa', 'testing', 'regres']);

  const taskPromptTemplate = [
    'Objetivo: arreglar chat de voz end-to-end (captura, ASR, respuesta y estabilidad realtime).',
    'Incluye síntomas, pasos para reproducir y comportamiento esperado.',
    'Cada agente debe definir entregable verificable y criterio de aceptación.'
  ].join(' ');

  return {
    name,
    description,
    status: 'active' as const,
    nodes: [
      {
        id: triggerId,
        type: 'trigger' as const,
        label: 'Incidencia voz',
        config: {
          prefix: 'BUG_VOZ:'
        }
      },
      {
        id: plannerId,
        type: 'agent' as const,
        label: 'Planner técnico',
        config: {
          agentId: plannerAgent?.id || '',
          instruction:
            'Descompón la incidencia en fases (diagnóstico, fix, validación), define dependencias y salida esperada por agente.',
          model: 'gpt-5-mini',
          effort: 'minimal'
        }
      },
      {
        id: asrId,
        type: 'agent' as const,
        label: 'ASR / Audio input',
        config: {
          agentId: asrAgent?.id || '',
          instruction:
            'Analiza captura de micrófono, VAD, transcripción parcial/final y manejo de permisos. Propón cambios puntuales.',
          model: 'gpt-4.1-mini',
          effort: 'minimal'
        }
      },
      {
        id: realtimeId,
        type: 'agent' as const,
        label: 'Realtime / WebRTC',
        config: {
          agentId: realtimeAgent?.id || '',
          instruction:
            'Revisa lifecycle de conexión, reconexión, timers, datachannel y cleanup. Entrega plan de hardening con riesgos.',
          model: 'gpt-4.1-mini',
          effort: 'low'
        }
      },
      {
        id: uxId,
        type: 'agent' as const,
        label: 'UX conversacional',
        config: {
          agentId: uxAgent?.id || '',
          instruction:
            'Define estado visual de voz (escuchando/pensando/hablando/error), mensajes y fallback para modo local.',
          model: 'gpt-4.1-mini',
          effort: 'minimal'
        }
      },
      {
        id: qaId,
        type: 'agent' as const,
        label: 'QA voz',
        config: {
          agentId: qaAgent?.id || '',
          instruction:
            'Genera checklist de pruebas para interrupciones, reconexión, ruido, red degradada y regresión de audio.',
          model: 'gpt-4.1-mini',
          effort: 'minimal'
        }
      },
      {
        id: outputId,
        type: 'output' as const,
        label: 'Plan de fix voz',
        config: {
          template: '{{context}}'
        }
      }
    ],
    edges: [
      { id: makeId('edge'), source: triggerId, target: plannerId, condition: 'any' as const },
      { id: makeId('edge'), source: plannerId, target: asrId, condition: 'any' as const },
      { id: makeId('edge'), source: asrId, target: realtimeId, condition: 'any' as const },
      { id: makeId('edge'), source: realtimeId, target: uxId, condition: 'any' as const },
      { id: makeId('edge'), source: uxId, target: qaId, condition: 'any' as const },
      { id: makeId('edge'), source: qaId, target: outputId, condition: 'any' as const }
    ],
    promptTemplate: taskPromptTemplate
  };
}

document.getElementById('addPlannerFlowBtn')?.addEventListener('click', async () => {
  const name = window.prompt('Nombre del flujo estandar', 'Planner estandar');
  if (!name) return;
  const description =
    window.prompt('Descripcion', 'Planificacion de agentes para desarrollo (idea simple -> plan)') || '';
  const payload = buildPlannerFlowPayload(name, description);
  const created = await api<{ flow: Flow }>('/flows', {
    method: 'POST',
    body: JSON.stringify({ name: payload.name, description: payload.description })
  });
  const patched = await api<{ flow: Flow }>(`/flows/${created.flow.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: payload.name,
      description: payload.description,
      status: payload.status,
      nodes: payload.nodes,
      edges: payload.edges
    })
  });
  cachedFlows.unshift(patched.flow);
  selectedFlowId = patched.flow.id;
  selectedFlowNodeId = patched.flow.nodes[0]?.id || null;
  selectedFlowEdgeId = null;
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
});

document.getElementById('addMultiAgentTestFlowBtn')?.addEventListener('click', async () => {
  const name = window.prompt('Nombre del workflow de prueba', 'Prueba multiagente');
  if (!name) return;
  const description =
    window.prompt(
      'Descripcion',
      'Workflow de prueba para convertir una tarea detallada en ejecución multiagente.'
    ) || '';
  const payload = buildMultiAgentTestFlowPayload(name, description);
  const created = await api<{ flow: Flow }>('/flows', {
    method: 'POST',
    body: JSON.stringify({ name: payload.name, description: payload.description })
  });
  const patched = await api<{ flow: Flow }>(`/flows/${created.flow.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: payload.name,
      description: payload.description,
      status: payload.status,
      nodes: payload.nodes,
      edges: payload.edges
    })
  });
  cachedFlows.unshift(patched.flow);
  selectedFlowId = patched.flow.id;
  selectedFlowNodeId = patched.flow.nodes[0]?.id || null;
  selectedFlowEdgeId = null;
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
  window.alert(
    `Workflow creado.\n\nPlantilla de prompt sugerida:\n${payload.promptTemplate}\n\nAhora usa "Prompt -> pizarra".`
  );
});

document.getElementById('addVoiceFixFlowBtn')?.addEventListener('click', async () => {
  const name = window.prompt('Nombre del workflow de voz', 'Fix chat de voz multiagente');
  if (!name) return;
  const description =
    window.prompt(
      'Descripcion',
      'Workflow para diagnosticar y corregir el chat de voz con agentes especializados y costo bajo.'
    ) || '';
  const payload = buildVoiceFixFlowPayload(name, description);
  const created = await api<{ flow: Flow }>('/flows', {
    method: 'POST',
    body: JSON.stringify({ name: payload.name, description: payload.description })
  });
  const patched = await api<{ flow: Flow }>(`/flows/${created.flow.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: payload.name,
      description: payload.description,
      status: payload.status,
      nodes: payload.nodes,
      edges: payload.edges
    })
  });
  cachedFlows.unshift(patched.flow);
  selectedFlowId = patched.flow.id;
  selectedFlowNodeId = patched.flow.nodes[0]?.id || null;
  selectedFlowEdgeId = null;
  renderFlowList();
  renderFlowEditor();
  await loadFlowRuns();
  window.alert(
    `Workflow de voz creado.\n\nPrompt sugerido:\n${payload.promptTemplate}\n\nPuedes usar "Prompt -> pizarra" o "Cargar -> pizarra".`
  );
});

document.getElementById('runFlowBtn')?.addEventListener('click', async () => {
  const flow = getSelectedFlow();
  if (!flow) {
    window.alert('Selecciona un flujo primero.');
    return;
  }
  await runFlowWithPrompt(flow);
});

document.getElementById('flowRefreshBtn')?.addEventListener('click', async () => {
  await loadFlows();
});

document.getElementById('flowPromptToBoardBtn')?.addEventListener('click', async () => {
  const flow = getSelectedFlow();
  if (!flow) {
    window.alert('Selecciona un flujo primero.');
    return;
  }
  const prompt = window.prompt(
    'Pega el prompt detallado con tareas por agente.\nEjemplo: Agente X: tarea..., Agente Y: tarea...',
    ''
  );
  if (prompt == null) return;
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    window.alert('Prompt vacio.');
    return;
  }

  try {
    const data = await api<{ ok: boolean; count: number; tasks: any[]; model: string }>(
      `/flows/${flow.id}/board/from-prompt`,
      {
        method: 'POST',
        body: JSON.stringify({ prompt: cleanPrompt })
      }
    );
    await loadTasks();
    setMainView('board');
    renderAgentBoard();
    window.alert(
      `Listo: ${data.count} tareas creadas en la pizarra.\nModelo de planificación: ${data.model}.`
    );
  } catch (err: any) {
    window.alert(`No se pudo traducir a pizarra: ${err?.message || 'error desconocido'}`);
  }
});

document.getElementById('flowLoadBoardBtn')?.addEventListener('click', async () => {
  const flow = getSelectedFlow();
  if (!flow) {
    window.alert('Selecciona un flujo primero.');
    return;
  }
  const confirmLoad = window.confirm(
    'Se crearán tareas en la pizarra usando los nodos agent del workflow seleccionado. ¿Continuar?'
  );
  if (!confirmLoad) return;

  try {
    const data = await api<{ ok: boolean; count: number; tasks: any[] }>(`/flows/${flow.id}/board/load`, {
      method: 'POST'
    });
    await loadTasks();
    setMainView('board');
    renderAgentBoard();
    window.alert(`Listo: ${data.count} tareas cargadas desde el workflow en la pizarra.`);
  } catch (err: any) {
    window.alert(`No se pudo cargar el workflow en la pizarra: ${err?.message || 'error desconocido'}`);
  }
});

document.getElementById('applyFlowModelBtn')?.addEventListener('click', async () => {
  const flow = getSelectedFlow();
  if (!flow) {
    window.alert('Selecciona un flujo primero.');
    return;
  }
  const modelInput = window.prompt(
    'Modelo para aplicar en lote a todos los nodos agent (vacío para auto)',
    'gpt-5-mini'
  );
  if (modelInput == null) return;
  const model = modelInput.trim();
  const effortInput = window.prompt('Reasoning effort para lote (auto|minimal|low|medium|high)', 'minimal');
  if (effortInput == null) return;
  const effortRaw = effortInput.trim().toLowerCase();
  const effort =
    effortRaw === 'minimal' || effortRaw === 'low' || effortRaw === 'medium' || effortRaw === 'high'
      ? effortRaw
      : '';

  flow.nodes = flow.nodes.map((node) => {
    if (node.type !== 'agent') return node;
    const config = { ...(node.config || {}) };
    if (model) config.model = model;
    else delete config.model;
    if (effort) config.effort = effort;
    else delete config.effort;
    return { ...node, config };
  });
  await saveFlow(flow);
});

gitConnectBtn?.addEventListener('click', () => {
  void connectGit();
});

gitPushBtn?.addEventListener('click', () => {
  void pushGitProgress();
});

document.getElementById('backendBtn')?.addEventListener('click', async () => {
  const next = window.prompt(
    'URL del backend (deja vacío para usar el proxy)',
    explicitBackend || ''
  );
  if (next == null) return;
  const trimmed = next.trim();
  if (!trimmed) {
    localStorage.removeItem('backend_url');
  } else {
    localStorage.setItem('backend_url', trimmed);
  }
  window.location.reload();
});

voiceBtn?.addEventListener('click', () => {
  if (voiceTranscribing) return;
  if (voiceListening) {
    if (voiceRecorder && voiceRecorder.state !== 'inactive') {
      voiceRecorder.stop();
      return;
    }
    const recognition = ensureSpeechRecognition();
    if (recognition) {
      voiceStopRequested = true;
      clearVoiceSilenceTimer();
      recognition.stop();
      return;
    }
    return;
  }

  const recognition = ensureSpeechRecognition();
  if (recognition) {
    try {
      recognition.start();
      return;
    } catch (_err) {
      // Fallback to recorder-based transcription when SpeechRecognition fails.
    }
  }
  void startVoiceRecorderFallback();
});

voiceAutoSend?.addEventListener('change', () => {
  if (voiceAutoSend.checked) {
    setVoiceStatus('auto enviar activado');
    if (voiceListening && getVoiceSessionTranscript()) {
      queueVoiceAutoSendAfterSilence();
    }
    return;
  }
  clearVoiceSilenceTimer();
  setVoiceStatus('lista');
});

screenShareBtn?.addEventListener('click', async () => {
  if (screenShareStream) {
    stopScreenShare('detenida');
    return;
  }
  await startScreenShare();
});

screenCaptureBtn?.addEventListener('click', async () => {
  await captureScreenFrame();
});

themeBtn?.addEventListener('click', () => {
  const current = (document.documentElement.dataset.theme as ThemeMode) || 'dark';
  const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem(themeStorageKey, next);
  applyTheme(next);
});

async function init() {
  initTheme();
  setScreenShareActive(false);
  if (screenCaptureBtn) screenCaptureBtn.disabled = true;
  setScreenShareStatus('inactiva');
  closeMobileDrawers();
  initRealtimeVoice({
    backendBase: realtimeBackendBase,
    elements: {
      button: voiceRealtimeBtn,
      localModeToggle: voiceLocalMode,
      profileSelect: voiceProfileSelect,
      stateLabel: voiceStateLabel,
      networkBadge,
      reconnectBadge,
      inputMeter,
      outputMeter,
      subtitleUser,
      subtitleAssistant,
      statusLine: voiceStatus
    }
  });
  await safeInitStep('healthCheck', healthCheck);
  await safeInitStep('loadGitStatus', loadGitStatus);
  await safeInitStep('loadRateLimits', loadRateLimits);
  await safeInitStep('loadHistory', () => loadHistory(true));
  await safeInitStep('loadShortcuts', loadShortcuts);
  await safeInitStep('loadAgents', loadAgents);
  await safeInitStep('loadTasks', loadTasks);
  await safeInitStep('loadFlows', loadFlows);
  applyRouteFromHash();
  syncTimer = window.setInterval(() => {
    void healthCheck();
    void syncChatState();
  }, 4000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      void healthCheck();
      void syncChatState();
    }
  });
}

init();
