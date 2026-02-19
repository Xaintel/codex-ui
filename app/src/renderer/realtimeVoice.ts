type RealtimeState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'INTERRUPTED' | 'RECONNECTING';

type RealtimeElements = {
  button: HTMLButtonElement | null;
  localModeToggle?: HTMLInputElement | null;
  profileSelect: HTMLSelectElement | null;
  stateLabel: HTMLSpanElement | null;
  networkBadge: HTMLSpanElement | null;
  reconnectBadge: HTMLSpanElement | null;
  inputMeter: HTMLDivElement | null;
  outputMeter: HTMLDivElement | null;
  subtitleUser: HTMLSpanElement | null;
  subtitleAssistant: HTMLSpanElement | null;
  statusLine: HTMLDivElement | null;
};

type RealtimeVoiceOptions = {
  backendBase: string;
  elements: RealtimeElements;
};

const VOICE_PROFILE_MAP: Record<string, string> = {
  neutral: 'alloy',
  empatica: 'shimmer',
  profesional: 'sage'
};
const MAX_RECONNECT_ATTEMPTS = 8;

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function toMeterWidth(db: number) {
  const norm = clamp((db + 60) / 60, 0, 1);
  return `${Math.round(norm * 100)}%`;
}

export function initRealtimeVoice(options: RealtimeVoiceOptions) {
  const { backendBase, elements } = options;
  const wsBase = backendBase.replace(/^http/, 'ws');

  let state: RealtimeState = 'IDLE';
  let sessionId = crypto.randomUUID();
  let eventSeq = 0;
  let queuedControlEvents: string[] = [];
  let ws: WebSocket | null = null;
  let reconnectAttempts = 0;
  let reconnectTimer: number | null = null;
  let networkMonitorTimer: number | null = null;
  let startInProgress = false;
  let manualStopRequested = false;
  let transportMode: 'realtime' | 'local' | null = null;

  let pc: RTCPeerConnection | null = null;
  let dataChannel: RTCDataChannel | null = null;
  let micStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let outputGain: GainNode | null = null;
  let vadNode: AudioWorkletNode | null = null;
  let inputMeterNode: AudioWorkletNode | null = null;
  let outputMeterNode: AudioWorkletNode | null = null;
  let lastAsrFinalMs: number | null = null;
  let lastBargeInMs: number | null = null;
  let firstAudioMs: number | null = null;
  let lastOutputActiveMs: number | null = null;
  let speakingStartedMs: number | null = null;
  let localRecognition: any | null = null;
  let localSpeaking = false;
  let cancelTimer: number | null = null;
  let currentTurnId: string | null = null;
  let lastAssistantTranscript = '';
  let lastUserTranscript = '';

  function beginFreshSession() {
    sessionId = crypto.randomUUID();
    eventSeq = 0;
    queuedControlEvents = [];
    reconnectAttempts = 0;
  }

  function setState(next: RealtimeState) {
    state = next;
    if (elements.stateLabel) {
      elements.stateLabel.textContent = `Estado: ${next}`;
    }
  }

  function setStatusLine(text: string) {
    if (elements.statusLine) elements.statusLine.textContent = `Voz: ${text}`;
  }

  function setReconnectVisible(visible: boolean) {
    if (!elements.reconnectBadge) return;
    elements.reconnectBadge.classList.toggle('hidden', !visible);
  }

  function updateNetworkBadge(text: string, level: number) {
    if (!elements.networkBadge) return;
    elements.networkBadge.textContent = text;
    const ok = level === 0;
    elements.networkBadge.style.background = ok
      ? 'rgba(88, 204, 146, 0.18)'
      : 'rgba(245, 183, 91, 0.18)';
    elements.networkBadge.style.color = ok ? '#9af3c0' : '#f5b75b';
  }

  function updateButtonLabel(label: string) {
    if (elements.button) elements.button.textContent = label;
  }

  function clearReconnectTimer() {
    if (!reconnectTimer) return;
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  function clearNetworkMonitor() {
    if (!networkMonitorTimer) return;
    window.clearInterval(networkMonitorTimer);
    networkMonitorTimer = null;
  }

  function closeControlSocket() {
    if (!ws) return;
    ws.onopen = null;
    ws.onclose = null;
    ws.onerror = null;
    try {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    } catch {}
    ws = null;
  }

  function resetRealtimeVisuals() {
    if (elements.inputMeter) elements.inputMeter.style.width = '0%';
    if (elements.outputMeter) elements.outputMeter.style.width = '0%';
    if (elements.subtitleUser) elements.subtitleUser.textContent = '';
    if (elements.subtitleAssistant) elements.subtitleAssistant.textContent = '';
  }

  function resetTurnState() {
    lastAsrFinalMs = null;
    lastBargeInMs = null;
    firstAudioMs = null;
    lastOutputActiveMs = null;
    speakingStartedMs = null;
    currentTurnId = null;
    lastAssistantTranscript = '';
    lastUserTranscript = '';
  }

  function shouldAutoReconnect() {
    return !manualStopRequested && transportMode === 'realtime' && state !== 'IDLE';
  }

  function flushQueuedControlEvents() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    while (queuedControlEvents.length > 0) {
      const payload = queuedControlEvents.shift();
      if (!payload) break;
      ws.send(payload);
    }
  }

  function sendControlEvent(type: string, payload: Record<string, any> = {}, turnId?: string | null) {
    eventSeq += 1;
    const raw = JSON.stringify({
      type,
      session_id: sessionId,
      turn_id: turnId ?? null,
      event_id: crypto.randomUUID(),
      event_seq: eventSeq,
      ts_client_ms: Math.round(performance.now()),
      payload
    });
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
      return;
    }
    queuedControlEvents.push(raw);
    if (queuedControlEvents.length > 400) {
      queuedControlEvents = queuedControlEvents.slice(-400);
    }
  }

  function sendRealtimeMessage(message: Record<string, any>) {
    if (!dataChannel || dataChannel.readyState !== 'open') return;
    dataChannel.send(JSON.stringify(message));
  }

  function scheduleReconnect(reason = 'connection_lost') {
    if (!shouldAutoReconnect()) return;
    if (reconnectTimer) return;
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      stopVoice('sin conexion realtime');
      return;
    }
    setState('RECONNECTING');
    setReconnectVisible(true);
    setStatusLine(`reconectando (${reconnectAttempts + 1}/${MAX_RECONNECT_ATTEMPTS})`);
    const backoff = [500, 1000, 2000, 5000][Math.min(reconnectAttempts, 3)];
    reconnectAttempts += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      startRealtime(true).catch(() => {
        scheduleReconnect(reason);
      });
    }, backoff);
  }

  function cleanup(options: { closeSocket?: boolean; clearReconnect?: boolean; resetState?: boolean } = {}) {
    const closeSocket = options.closeSocket !== false;
    const clearReconnect = options.clearReconnect !== false;
    const resetState = options.resetState !== false;
    if (clearReconnect) clearReconnectTimer();
    clearNetworkMonitor();
    if (cancelTimer) {
      window.clearTimeout(cancelTimer);
      cancelTimer = null;
    }
    if (pc) {
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.close();
      pc = null;
    }
    if (dataChannel) {
      dataChannel.onopen = null;
      dataChannel.onmessage = null;
      dataChannel.onclose = null;
      dataChannel.onerror = null;
      dataChannel.close();
      dataChannel = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    vadNode = null;
    inputMeterNode = null;
    outputMeterNode = null;
    outputGain = null;
    if (localRecognition) {
      localRecognition.onresult = null;
      localRecognition.onerror = null;
      localRecognition.onend = null;
      try {
        localRecognition.stop();
      } catch {}
      localRecognition = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (closeSocket) closeControlSocket();
    if (resetState) {
      resetTurnState();
      resetRealtimeVisuals();
    }
  }

  async function setupAudioGraph(stream: MediaStream) {
    audioCtx = new AudioContext();
    await audioCtx.audioWorklet.addModule(new URL('./worklets/vad-processor.js', import.meta.url));
    await audioCtx.audioWorklet.addModule(new URL('./worklets/meter-processor.js', import.meta.url));

    const micSource = audioCtx.createMediaStreamSource(stream);
    vadNode = new AudioWorkletNode(audioCtx, 'vad-processor');
    inputMeterNode = new AudioWorkletNode(audioCtx, 'meter-processor');

    micSource.connect(vadNode);
    micSource.connect(inputMeterNode);

    vadNode.port.onmessage = (event) => {
      if (event.data?.type === 'vad' && event.data.active) {
        if (state === 'SPEAKING') {
          lastBargeInMs = Math.round(performance.now());
          duckOutput(true);
          const stopMs = Math.round(performance.now());
          sendControlEvent(
            'barge_in.detected',
            {
              vad_ms: event.data.active_ms,
              barge_in_stop_ms: stopMs - lastBargeInMs,
              assistant_interrupted_at_ms: speakingStartedMs ? stopMs - speakingStartedMs : null
            },
            currentTurnId
          );
          if (localSpeaking && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            localSpeaking = false;
            sendControlEvent('turn.cancelled', { reason: 'barge_in' }, currentTurnId);
          }
          sendRealtimeMessage({ type: 'response.cancel' });
          if (cancelTimer) window.clearTimeout(cancelTimer);
          cancelTimer = window.setTimeout(() => {
            sendControlEvent('turn.cancelled', { reason: 'cancel_ack_missing' }, currentTurnId);
          }, 200);
          setState('INTERRUPTED');
          setStatusLine('interrupcion detectada');
        }
      }
    };

    inputMeterNode.port.onmessage = (event) => {
      if (event.data?.type === 'level' && elements.inputMeter) {
        elements.inputMeter.style.width = toMeterWidth(event.data.level_db || -120);
        sendControlEvent('audio.level.input', { rms_db: event.data.level_db || -120 });
      }
    };

    outputGain = audioCtx.createGain();
    outputGain.gain.value = 1;
    outputMeterNode = new AudioWorkletNode(audioCtx, 'meter-processor');
    outputMeterNode.port.onmessage = (event) => {
      if (event.data?.type === 'level' && elements.outputMeter) {
        const db = event.data.level_db || -120;
        elements.outputMeter.style.width = toMeterWidth(db);
        sendControlEvent('audio.level.output', { rms_db: db });
        if (db > -50) {
          lastOutputActiveMs = Math.round(performance.now());
          if (state !== 'SPEAKING') {
            setState('SPEAKING');
            setStatusLine('respondiendo');
            speakingStartedMs = Math.round(performance.now());
          }
          if (firstAudioMs === null) {
            firstAudioMs = Math.round(performance.now());
            if (lastAsrFinalMs !== null) {
              const ttfs = firstAudioMs - lastAsrFinalMs;
              sendControlEvent('tts.started', { ttfs_ms: ttfs }, currentTurnId);
            }
          }
        } else if (state === 'SPEAKING' && lastOutputActiveMs && Math.round(performance.now()) - lastOutputActiveMs > 800) {
          setState('LISTENING');
          setStatusLine('escuchando');
          sendControlEvent('tts.stopped', { reason: 'silence' }, currentTurnId);
          currentTurnId = null;
          lastAssistantTranscript = '';
          speakingStartedMs = null;
        }
      }
    };

    outputGain.connect(outputMeterNode).connect(audioCtx.destination);
  }

  function attachRemoteTrack(track: MediaStreamTrack) {
    if (!audioCtx || !outputGain) return;
    const remoteStream = new MediaStream([track]);
    const source = audioCtx.createMediaStreamSource(remoteStream);
    source.connect(outputGain);
  }

  function duckOutput(active: boolean) {
    if (!outputGain || !audioCtx) return;
    const target = active ? 0.126 : 1;
    outputGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.05);
  }

  function openControlSocket(optional = false) {
    closeControlSocket();
    const socket = new WebSocket(`${wsBase}/realtime/ws`);
    ws = socket;
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'hello', session_id: sessionId }));
      flushQueuedControlEvents();
      setReconnectVisible(false);
      if (!optional) {
        reconnectAttempts = 0;
        if (state === 'RECONNECTING') {
          setState('LISTENING');
          setStatusLine('escuchando');
        }
      }
    };
    socket.onclose = () => {
      if (ws === socket) ws = null;
      if (!optional && shouldAutoReconnect()) scheduleReconnect('control_socket_closed');
    };
    socket.onerror = () => {
      if (!optional && shouldAutoReconnect()) scheduleReconnect('control_socket_error');
    };
  }

  async function startRealtime(isReconnect = false) {
    if (startInProgress) return;
    startInProgress = true;
    manualStopRequested = false;
    transportMode = 'realtime';
    clearReconnectTimer();
    cleanup({ closeSocket: true, clearReconnect: false, resetState: !isReconnect });
    setState('LISTENING');
    setReconnectVisible(false);
    setStatusLine(isReconnect ? 'reconectando audio…' : 'conectando audio…');

    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await setupAudioGraph(micStream);
      await audioCtx?.resume();

      pc = new RTCPeerConnection();
      micStream.getAudioTracks().forEach((track) => pc?.addTrack(track, micStream as MediaStream));

      dataChannel = pc.createDataChannel('oai-events');
      dataChannel.onopen = () => {
        const voiceProfileKey = elements.profileSelect?.value || 'profesional';
        sendRealtimeMessage({
          type: 'session.update',
          session: {
            voice: VOICE_PROFILE_MAP[voiceProfileKey] || 'professional',
            input_audio_transcription: { model: 'gpt-4o-transcribe', language: 'es' },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 200,
              silence_duration_ms: 1200
            }
          }
        });
        sendControlEvent('session.started', { state: 'LISTENING', mode: 'realtime' });
        setStatusLine('escuchando');
      };
      dataChannel.onclose = () => {
        if (shouldAutoReconnect()) scheduleReconnect('data_channel_closed');
      };
      dataChannel.onerror = () => {
        if (shouldAutoReconnect()) scheduleReconnect('data_channel_error');
      };

      dataChannel.onmessage = (event) => {
        let message: any = null;
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!message?.type) return;

        if (message.type === 'conversation.item.input_audio_transcription.delta') {
          const partial = String(message?.delta || '').trim();
          if (partial) {
            if (elements.subtitleUser) elements.subtitleUser.textContent = partial;
            sendControlEvent('asr.partial', { text: partial }, currentTurnId);
          }
        }

        if (message.type === 'conversation.item.input_audio_transcription.completed') {
          lastUserTranscript = message?.transcript || '';
          if (elements.subtitleUser) elements.subtitleUser.textContent = lastUserTranscript;
          lastAsrFinalMs = Math.round(performance.now());
          currentTurnId = message?.item_id || currentTurnId || crypto.randomUUID();
          sendControlEvent('asr.final', { text: lastUserTranscript }, currentTurnId);
          setState('THINKING');
        }

        if (message.type === 'response.output_audio_transcript.delta') {
          lastAssistantTranscript = `${lastAssistantTranscript}${message.delta || ''}`.trim();
          if (elements.subtitleAssistant) elements.subtitleAssistant.textContent = lastAssistantTranscript;
          sendControlEvent('llm.partial', { text_delta: message.delta || '' }, currentTurnId);
        }

        if (message.type === 'response.output_audio_transcript.done') {
          if (lastAssistantTranscript) {
            sendControlEvent('llm.final', { text: lastAssistantTranscript }, currentTurnId);
          }
        }

        if (message.type === 'response.created') {
          currentTurnId = message.response?.id || currentTurnId || crypto.randomUUID();
        }

        if (message.type === 'response.output_audio.delta') {
          if (state !== 'SPEAKING') {
            setState('SPEAKING');
            setStatusLine('respondiendo');
            firstAudioMs = null;
            lastAssistantTranscript = '';
            speakingStartedMs = Math.round(performance.now());
          }
        }

        if (message.type === 'response.output_audio.done') {
          setState('LISTENING');
          setStatusLine('escuchando');
          duckOutput(false);
          sendControlEvent('tts.stopped', { reason: 'completed' }, currentTurnId);
          currentTurnId = null;
          lastAssistantTranscript = '';
          speakingStartedMs = null;
        }

        if (message.type === 'response.done') {
          if (cancelTimer) {
            window.clearTimeout(cancelTimer);
            cancelTimer = null;
          }
          if (state === 'INTERRUPTED') {
            sendControlEvent('turn.cancelled', { reason: 'barge_in' }, currentTurnId);
            setState('LISTENING');
          }
        }
      };

      pc.ontrack = (event) => {
        attachRemoteTrack(event.track);
      };

      pc.onconnectionstatechange = () => {
        if (!pc) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          scheduleReconnect('peer_connection_state');
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (!pc) return;
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          scheduleReconnect('peer_ice_state');
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const response = await fetch(`${backendBase}/realtime/webrtc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: offer.sdp || ''
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const answerSdp = await response.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      openControlSocket();
      monitorNetwork(pc);
    } catch (err) {
      cleanup({ closeSocket: true, clearReconnect: false, resetState: false });
      throw err;
    } finally {
      startInProgress = false;
    }
  }

  async function startLocalVoice() {
    transportMode = 'local';
    manualStopRequested = false;
    clearReconnectTimer();
    cleanup({ closeSocket: true, clearReconnect: false, resetState: true });
    setState('LISTENING');
    setReconnectVisible(false);

    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      throw new Error('modo local no soportado');
    }

    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      await setupAudioGraph(micStream);
      await audioCtx?.resume();
    } catch {
      setStatusLine('audio avanzado no disponible, usando modo basico');
    }

    openControlSocket(true);

    const Recognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition: any = new Recognition();
    localRecognition = recognition;
    recognition.lang = 'es-ES';
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }
      if (interim) {
        if (elements.subtitleUser) elements.subtitleUser.textContent = interim.trim();
        sendControlEvent('asr.partial', { text: interim.trim() }, currentTurnId);
      }
      if (final.trim()) {
        lastUserTranscript = final.trim();
        if (elements.subtitleUser) elements.subtitleUser.textContent = lastUserTranscript;
        lastAsrFinalMs = Math.round(performance.now());
        currentTurnId = currentTurnId || crypto.randomUUID();
        sendControlEvent('asr.final', { text: lastUserTranscript }, currentTurnId);
        setState('THINKING');
        setStatusLine('procesando');
        respondLocally(lastUserTranscript);
      }
    };

    recognition.onerror = () => {
      setStatusLine('error en reconocimiento local');
    };
    recognition.onend = () => {
      if (manualStopRequested || transportMode !== 'local') return;
      window.setTimeout(() => {
        if (manualStopRequested || transportMode !== 'local') return;
        try {
          recognition.start();
        } catch {}
      }, 320);
    };
    try {
      recognition.start();
      setStatusLine('escuchando (local)');
      sendControlEvent('session.started', { state: 'LISTENING', mode: 'local' });
    } catch {
      setStatusLine('no se pudo iniciar reconocimiento local');
    }
  }

  function respondLocally(text: string) {
    if (!('speechSynthesis' in window)) {
      setStatusLine('TTS local no disponible');
      return;
    }
    const response = `Recibido: ${text}. Modo local activo.`.trim();
    if (elements.subtitleAssistant) elements.subtitleAssistant.textContent = response;
    sendControlEvent('llm.final', { text: response }, currentTurnId);
    const utter = new SpeechSynthesisUtterance(response);
    utter.lang = 'es-ES';
    utter.onstart = () => {
      localSpeaking = true;
      setState('SPEAKING');
      setStatusLine('respondiendo (local)');
      speakingStartedMs = Math.round(performance.now());
      if (lastAsrFinalMs !== null) {
        const ttfs = speakingStartedMs - lastAsrFinalMs;
        sendControlEvent('tts.started', { ttfs_ms: ttfs }, currentTurnId);
      }
    };
    utter.onend = () => {
      localSpeaking = false;
      setState('LISTENING');
      setStatusLine('escuchando (local)');
      sendControlEvent('tts.stopped', { reason: 'completed' }, currentTurnId);
      currentTurnId = null;
      speakingStartedMs = null;
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  function monitorNetwork(peer: RTCPeerConnection) {
    clearNetworkMonitor();
    const sender = peer.getSenders().find((s) => s.track && s.track.kind === 'audio');
    let collecting = false;
    networkMonitorTimer = window.setInterval(async () => {
      if (collecting) return;
      if (peer !== pc || peer.connectionState === 'closed') {
        clearNetworkMonitor();
        return;
      }
      collecting = true;
      try {
        const stats = await peer.getStats();
        let rttMs = 0;
        let jitterMs = 0;
        let lossPct = 0;
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            if (typeof report.currentRoundTripTime === 'number') {
              rttMs = Math.round(report.currentRoundTripTime * 1000);
            }
          }
          if (report.type === 'inbound-rtp' && report.kind === 'audio') {
            if (typeof report.jitter === 'number') jitterMs = Math.round(report.jitter * 1000);
            if (typeof report.packetsLost === 'number' && typeof report.packetsReceived === 'number') {
              const total = report.packetsLost + report.packetsReceived;
              if (total > 0) lossPct = Math.round((report.packetsLost / total) * 100);
            }
          }
        });

        const level =
          rttMs > 400 || jitterMs > 70 || lossPct > 8
            ? 3
            : rttMs > 260 || jitterMs > 45 || lossPct > 5
              ? 2
              : rttMs > 180 || jitterMs > 30 || lossPct > 2
                ? 1
                : 0;
        updateNetworkBadge(`Red: ${level === 0 ? 'ok' : 'degradada'}`, level);
        if (level >= 2 && sender) {
          const params = sender.getParameters();
          params.encodings = params.encodings || [{}];
          params.encodings[0].maxBitrate = level >= 3 ? 16000 : 24000;
          sender.setParameters(params).catch(() => {});
          sendControlEvent('network.degraded', {
            rtt_ms: rttMs,
            jitter_ms: jitterMs,
            loss_pct: lossPct,
            action: level >= 3 ? 'fallback_16khz' : 'reduce_bitrate'
          });
        }
      } catch {
        // no-op; next interval will retry
      } finally {
        collecting = false;
      }
    }, 2000);
  }

  function stopVoice(nextStatus = 'lista') {
    manualStopRequested = true;
    transportMode = null;
    reconnectAttempts = 0;
    clearReconnectTimer();
    setReconnectVisible(false);
    cleanup({ closeSocket: true, clearReconnect: false, resetState: true });
    setState('IDLE');
    setStatusLine(nextStatus);
    updateNetworkBadge('Red: -', 0);
    updateButtonLabel('⚡ Realtime');
  }

  async function toggle() {
    if (startInProgress) return;
    const localMode = Boolean(elements.localModeToggle?.checked);
    if (state === 'IDLE') {
      beginFreshSession();
      manualStopRequested = false;
      transportMode = localMode ? 'local' : 'realtime';
      setStatusLine('conectando…');
      if (elements.button) elements.button.disabled = true;
      try {
        if (localMode) {
          await startLocalVoice();
        } else {
          await startRealtime();
        }
        setState('LISTENING');
        setStatusLine(localMode ? 'escuchando (local)' : 'escuchando');
        updateButtonLabel('■ Detener realtime');
      } catch {
        if (localMode) {
          stopVoice('error al iniciar modo local');
        } else {
          setStatusLine('error al iniciar realtime');
          updateButtonLabel('■ Detener realtime');
          scheduleReconnect('startup_failed');
        }
      } finally {
        if (elements.button) elements.button.disabled = false;
      }
      return;
    }

    stopVoice('lista');
  }

  elements.button?.addEventListener('click', () => {
    toggle();
  });
}
