import { ChildProcess, spawn } from 'node:child_process';
import path from 'node:path';
import { CameraRepository } from '../core/cameraRepository';
import { BedAlertConfig, BedAlertStatus, BedPresenceState } from '../core/types';
import { config } from '../core/config';
import { CredentialStore } from '../storage/credentialStore';
import { FileStore } from '../storage/fileStore';
import { logger } from '../utils/logger';

interface BedAlertDb {
  alerts: Record<string, BedAlertConfig>;
}

interface RuntimeAlert {
  process?: ChildProcess;
  shouldRun: boolean;
  prevFrame?: Buffer;
  pending: Buffer;
  highMotionCount: number;
  abruptCount: number;
  prevScore: number;
  prevActiveRatio: number;
  prevCentroidY: number;
  suppressAlertsUntilTs: number;
  quietSinceTs?: number;
  lastQuietNotifyTs?: number;
  status: BedAlertStatus;
}

const DEFAULT_ROI = { x: 0.2, y: 0.4, w: 0.6, h: 0.55 };
const FRAME_W = 96;
const FRAME_H = 54;
const FRAME_SIZE = FRAME_W * FRAME_H;

export class BedAlertManager {
  private readonly store: FileStore<BedAlertDb>;
  private readonly runtimes = new Map<string, RuntimeAlert>();

  constructor(
    dataDir: string,
    private readonly cameraRepository: CameraRepository,
    private readonly credentialStore: CredentialStore,
    opts?: { ephemeral?: boolean }
  ) {
    this.store = new FileStore<BedAlertDb>(path.join(dataDir, 'bed-alerts.json'), { alerts: {} }, opts);
  }

  getConfig(cameraId: string): BedAlertConfig {
    const saved = this.store.read().alerts[cameraId];
    return {
      cameraId,
      enabled: saved?.enabled ?? false,
      subjectName: (saved?.subjectName || 'Ita').trim() || 'Ita',
      ntfyTopic: saved?.ntfyTopic ?? '',
      fps: this.clamp(saved?.fps ?? 1, 1, 5),
      motionThreshold: this.clamp(saved?.motionThreshold ?? 14, 2, 60),
      triggerFrames: this.clamp(saved?.triggerFrames ?? 2, 1, 10),
      cooldownSec: this.clamp(saved?.cooldownSec ?? 25, 5, 600),
      quietReminderMin: this.clamp(saved?.quietReminderMin ?? 0, 0, 180),
      bedEdgeY: this.clamp(saved?.bedEdgeY ?? 0.32, 0.15, 0.9),
      minActiveRatio: this.clamp(saved?.minActiveRatio ?? 0.06, 0.01, 0.5),
      criticalEnabled: saved?.criticalEnabled ?? false,
      criticalStartHour: this.clamp(saved?.criticalStartHour ?? 2, 0, 23),
      criticalEndHour: this.clamp(saved?.criticalEndHour ?? 6, 0, 23),
      roi: {
        x: this.clamp(saved?.roi?.x ?? DEFAULT_ROI.x, 0, 0.95),
        y: this.clamp(saved?.roi?.y ?? DEFAULT_ROI.y, 0, 0.95),
        w: this.clamp(saved?.roi?.w ?? DEFAULT_ROI.w, 0.05, 1),
        h: this.clamp(saved?.roi?.h ?? DEFAULT_ROI.h, 0.05, 1)
      },
      updatedAt: saved?.updatedAt ?? new Date().toISOString()
    };
  }

  updateConfig(cameraId: string, patch: Partial<BedAlertConfig>): BedAlertConfig {
    const current = this.getConfig(cameraId);
    const next: BedAlertConfig = {
      ...current,
      ...patch,
      cameraId,
      roi: {
        x: this.clamp(patch.roi?.x ?? current.roi.x, 0, 0.95),
        y: this.clamp(patch.roi?.y ?? current.roi.y, 0, 0.95),
        w: this.clamp(patch.roi?.w ?? current.roi.w, 0.05, 1),
        h: this.clamp(patch.roi?.h ?? current.roi.h, 0.05, 1)
      },
      fps: this.clamp(patch.fps ?? current.fps, 1, 5),
      motionThreshold: this.clamp(patch.motionThreshold ?? current.motionThreshold, 2, 60),
      triggerFrames: this.clamp(patch.triggerFrames ?? current.triggerFrames, 1, 10),
      cooldownSec: this.clamp(patch.cooldownSec ?? current.cooldownSec, 5, 600),
      quietReminderMin: this.clamp(patch.quietReminderMin ?? current.quietReminderMin, 0, 180),
      bedEdgeY: this.clamp(patch.bedEdgeY ?? current.bedEdgeY, 0.15, 0.9),
      minActiveRatio: this.clamp(patch.minActiveRatio ?? current.minActiveRatio, 0.01, 0.5),
      criticalEnabled: patch.criticalEnabled ?? current.criticalEnabled,
      criticalStartHour: this.clamp(patch.criticalStartHour ?? current.criticalStartHour, 0, 23),
      criticalEndHour: this.clamp(patch.criticalEndHour ?? current.criticalEndHour, 0, 23),
      subjectName: (patch.subjectName ?? current.subjectName ?? 'Ita').trim() || 'Ita',
      ntfyTopic: (patch.ntfyTopic ?? current.ntfyTopic ?? '').trim(),
      enabled: patch.enabled ?? current.enabled,
      updatedAt: new Date().toISOString()
    };

    const db = this.store.read();
    db.alerts[cameraId] = next;
    this.store.write(db);
    return next;
  }

  getStatus(cameraId: string): BedAlertStatus {
    return this.runtimes.get(cameraId)?.status || {
      cameraId,
      running: false,
      state: 'quiet',
      lastScore: 0,
      lastActiveRatio: 0,
      lastCentroidY: 0.5,
      restartCount: 0
    };
  }

  start(cameraId: string): BedAlertStatus {
    const camera = this.cameraRepository.getById(cameraId);
    if (!camera) {
      throw new Error('Camera not found');
    }

    const alertConfig = this.getConfig(cameraId);
    if (!alertConfig.enabled) {
      throw new Error('La alerta está deshabilitada. Actívala primero.');
    }
    if (!alertConfig.ntfyTopic) {
      throw new Error('Falta ntfyTopic para enviar alertas al iPhone.');
    }

    const credential = this.credentialStore.get(cameraId);
    const rtspUrl = this.resolveRtspUrl(camera.rtspUrl, credential?.username, credential?.password);
    if (!rtspUrl) {
      throw new Error('No RTSP URL available for alert monitor.');
    }

    let runtime = this.runtimes.get(cameraId);
    if (!runtime) {
      runtime = {
        shouldRun: true,
        pending: Buffer.alloc(0),
        highMotionCount: 0,
        abruptCount: 0,
        prevScore: 0,
        prevActiveRatio: 0,
        prevCentroidY: 0.5,
        suppressAlertsUntilTs: 0,
        status: {
          cameraId,
          running: false,
          state: 'quiet',
          lastScore: 0,
          lastActiveRatio: 0,
          lastCentroidY: 0.5,
          restartCount: 0
        }
      };
      this.runtimes.set(cameraId, runtime);
    }

    if (runtime.process && !runtime.process.killed) {
      return runtime.status;
    }

    runtime.shouldRun = true;
    runtime.pending = Buffer.alloc(0);
    runtime.prevFrame = undefined;
    runtime.highMotionCount = 0;
    runtime.abruptCount = 0;
    runtime.prevScore = 0;
    runtime.prevActiveRatio = 0;
    runtime.prevCentroidY = 0.5;
    runtime.suppressAlertsUntilTs = Date.now() + 25000;
    runtime.quietSinceTs = undefined;
    runtime.lastQuietNotifyTs = undefined;
    runtime.status.running = true;
    runtime.status.lastError = undefined;
    this.runFfmpeg(cameraId, rtspUrl, runtime);
    return runtime.status;
  }

  stop(cameraId: string): BedAlertStatus {
    const runtime = this.runtimes.get(cameraId);
    if (!runtime) {
      return this.getStatus(cameraId);
    }

    runtime.shouldRun = false;
    runtime.status.running = false;
    runtime.process?.kill('SIGTERM');
    return runtime.status;
  }

  private runFfmpeg(cameraId: string, rtspUrl: string, runtime: RuntimeAlert): void {
    const cfg = this.getConfig(cameraId);
    const cropW = Number(cfg.roi.w.toFixed(4));
    const cropH = Number(cfg.roi.h.toFixed(4));
    const cropX = Number(cfg.roi.x.toFixed(4));
    const cropY = Number(cfg.roi.y.toFixed(4));
    const vf = `fps=${cfg.fps},crop=iw*${cropW}:ih*${cropH}:iw*${cropX}:ih*${cropY},scale=${FRAME_W}:${FRAME_H},format=gray`;

    const args = [
      '-rtsp_transport',
      'tcp',
      '-i',
      rtspUrl,
      '-an',
      '-vf',
      vf,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'gray',
      'pipe:1'
    ];

    logger.info('Starting bed-alert monitor', { cameraId, vf, fps: cfg.fps, topic: cfg.ntfyTopic });
    const child = spawn(config.ffmpegPath, args, {
      stdio: ['ignore', 'pipe', 'pipe']
    });
    runtime.process = child;

    child.stdout?.on('data', (chunk: Buffer) => {
      runtime.pending = Buffer.concat([runtime.pending, chunk]);
      while (runtime.pending.length >= FRAME_SIZE) {
        const frame = runtime.pending.subarray(0, FRAME_SIZE);
        runtime.pending = runtime.pending.subarray(FRAME_SIZE);
        this.onFrame(cameraId, runtime, frame);
      }
    });

    child.stderr?.on('data', (chunk) => {
      const line = chunk.toString('utf8').trim();
      if (!line) return;
      const safe = line.replace(/(rtsp:\/\/[^:]+:)([^@]+)(@)/g, '$1***$3');
      if (/error|failed|invalid|timed out/i.test(line)) {
        runtime.status.lastError = safe.slice(0, 220);
      }
    });

    child.on('exit', (code) => {
      runtime.process = undefined;
      runtime.status.running = false;
      if (!runtime.shouldRun) {
        return;
      }

      runtime.status.restartCount += 1;
      runtime.status.lastError = `Bed monitor exited with code ${code ?? -1}`;
      if (runtime.status.restartCount > config.maxStreamRestarts) {
        logger.error('Bed monitor reached max restarts', { cameraId });
        return;
      }

      setTimeout(() => {
        if (!runtime.shouldRun) return;
        this.runFfmpeg(cameraId, rtspUrl, runtime);
      }, config.streamRestartDelayMs);
    });

    child.on('error', (err) => {
      runtime.status.running = false;
      runtime.status.lastError = `Bed monitor spawn failed: ${err.message}`;
    });
  }

  private onFrame(cameraId: string, runtime: RuntimeAlert, frame: Buffer): void {
    if (!runtime.prevFrame) {
      runtime.prevFrame = Buffer.from(frame);
      return;
    }

    let diff = 0;
    let active = 0;
    let ySum = 0;
    for (let i = 0; i < FRAME_SIZE; i += 1) {
      const delta = Math.abs(frame[i] - runtime.prevFrame[i]);
      diff += delta;
      if (delta >= 18) {
        active += 1;
        ySum += Math.floor(i / FRAME_W);
      }
    }
    runtime.prevFrame = Buffer.from(frame);

    const score = diff / FRAME_SIZE;
    const scoreDelta = Math.abs(score - runtime.prevScore);
    runtime.status.lastScore = Number(score.toFixed(2));
    const activeRatio = active / FRAME_SIZE;
    const activeDelta = Math.abs(activeRatio - runtime.prevActiveRatio);
    runtime.status.lastActiveRatio = Number(activeRatio.toFixed(3));
    const centroidY = active > 0 ? ySum / active / FRAME_H : runtime.status.lastCentroidY;
    const centroidDelta = Math.abs(centroidY - runtime.prevCentroidY);
    runtime.status.lastCentroidY = Number(centroidY.toFixed(3));
    runtime.prevScore = score;
    runtime.prevActiveRatio = activeRatio;
    runtime.prevCentroidY = centroidY;
    const cfg = this.getConfig(cameraId);
    const criticalNow = this.isCriticalHour(cfg, new Date());
    const sensitivityFactor = criticalNow ? 0.78 : 1;
    const effectiveMotionThreshold = cfg.motionThreshold * sensitivityFactor;
    const effectiveMinActiveRatio = cfg.minActiveRatio * sensitivityFactor;
    const nextState = this.classifyState(score, activeRatio, centroidY, cfg, effectiveMotionThreshold, effectiveMinActiveRatio);
    const prevState = runtime.status.state;
    runtime.status.state = nextState;
    const now = Date.now();

    // Ignore unstable first seconds after start/restart and sudden full-frame scene resets.
    if (now < runtime.suppressAlertsUntilTs || activeRatio > 0.92 || score > 55) {
      runtime.highMotionCount = 0;
      runtime.abruptCount = 0;
      return;
    }

    if (score >= effectiveMotionThreshold) {
      runtime.highMotionCount += 1;
    } else {
      runtime.highMotionCount = Math.max(0, runtime.highMotionCount - 1);
    }

    if (runtime.highMotionCount < cfg.triggerFrames) {
      return;
    }
    runtime.highMotionCount = 0;

    const lastAlertTs = runtime.status.lastAlertAt ? Date.parse(runtime.status.lastAlertAt) : 0;
    if (lastAlertTs && now - lastAlertTs < cfg.cooldownSec * 1000) {
      return;
    }

    if (nextState === 'quiet') {
      if (prevState !== 'quiet') {
        runtime.quietSinceTs = Date.now();
      }
      this.maybeSendQuietReminder(cfg, runtime);
      return;
    }

    runtime.quietSinceTs = undefined;
    if (!['sitting_up', 'leaving_bed'].includes(nextState)) return;
    const isAbrupt =
      scoreDelta >= effectiveMotionThreshold * 0.45 ||
      activeDelta >= effectiveMinActiveRatio * 0.75 ||
      centroidDelta >= 0.08;
    if (isAbrupt) {
      runtime.abruptCount += 1;
    } else {
      runtime.abruptCount = Math.max(0, runtime.abruptCount - 1);
    }
    if (runtime.abruptCount < 2) return;
    runtime.abruptCount = 0;

    runtime.status.lastAlertAt = new Date().toISOString();
    this.sendNtfyBurst(cfg, runtime.status.lastScore, nextState).catch((err) => {
      runtime.status.lastError = `No se pudo enviar ntfy: ${err instanceof Error ? err.message : 'error'}`;
    });
  }

  private maybeSendQuietReminder(cfg: BedAlertConfig, runtime: RuntimeAlert): void {
    if (!cfg.quietReminderMin || cfg.quietReminderMin <= 0) return;
    if (!runtime.quietSinceTs) return;
    const now = Date.now();
    const dueMs = cfg.quietReminderMin * 60 * 1000;
    if (now - runtime.quietSinceTs < dueMs) return;
    if (runtime.lastQuietNotifyTs && now - runtime.lastQuietNotifyTs < dueMs) return;

    runtime.lastQuietNotifyTs = now;
    runtime.status.lastQuietAlertAt = new Date().toISOString();
    this.sendQuietNtfy(cfg).catch((err) => {
      runtime.status.lastError = `No se pudo enviar recordatorio quiet: ${err instanceof Error ? err.message : 'error'}`;
    });
  }

  private classifyState(
    score: number,
    activeRatio: number,
    centroidY: number,
    cfg: BedAlertConfig,
    motionThreshold: number,
    minActiveRatio: number
  ): BedPresenceState {
    if (score < motionThreshold * 0.45 || activeRatio < minActiveRatio * 0.6) {
      return 'quiet';
    }
    // In this camera angle, attempts to sit/stand happen near the upper half of ROI (smaller Y).
    if (activeRatio >= minActiveRatio && centroidY <= cfg.bedEdgeY * 0.72) {
      return 'leaving_bed';
    }
    if (
      (activeRatio >= minActiveRatio && centroidY <= cfg.bedEdgeY) ||
      (score >= motionThreshold * 0.9 && activeRatio >= minActiveRatio * 0.45 && centroidY <= cfg.bedEdgeY)
    ) {
      return 'sitting_up';
    }
    return 'moving';
  }

  private isCriticalHour(cfg: BedAlertConfig, now: Date): boolean {
    if (!cfg.criticalEnabled) return false;
    const hour = now.getHours();
    const start = Math.floor(cfg.criticalStartHour);
    const end = Math.floor(cfg.criticalEndHour);
    if (start === end) return true;
    if (start < end) {
      return hour >= start && hour < end;
    }
    return hour >= start || hour < end;
  }

  private async sendNtfyBurst(cfg: BedAlertConfig, score: number, state: BedPresenceState): Promise<void> {
    const burstCount = state === 'leaving_bed' ? 10 : 6;
    for (let i = 1; i <= burstCount; i += 1) {
      await this.sendNtfy(cfg, score, state, i, burstCount);
      if (i < burstCount) {
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }

    // Reinforcement waves in case first notifications are missed while sleeping.
    const followupDelaysMs = state === 'leaving_bed' ? [20000, 45000] : [25000];
    for (const delay of followupDelaysMs) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      for (let i = 1; i <= 3; i += 1) {
        await this.sendNtfy(cfg, score, state, burstCount + i, burstCount + 3);
        if (i < 3) {
          await new Promise((resolve) => setTimeout(resolve, 900));
        }
      }
    }
  }

  private async sendNtfy(
    cfg: BedAlertConfig,
    score: number,
    state: BedPresenceState,
    burstIndex: number,
    burstTotal: number
  ): Promise<void> {
    const topic = cfg.ntfyTopic.trim();
    if (!topic) return;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const stateLabel =
        state === 'leaving_bed'
          ? 'levantándose/saliendo de la cama'
          : state === 'sitting_up'
            ? 'sentándose/incorporándose'
            : 'moviéndose (posible intento de sentarse o pararse)';
      const text =
        `${cfg.subjectName} está ${stateLabel}. ` +
        `Alerta ${burstIndex}/${burstTotal}. ` +
        `score=${score.toFixed(2)} ` +
        `(${new Date().toLocaleTimeString('es-CL')}).`;
      const response = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: 'POST',
        headers: {
          Title: `ALERTA URGENTE ${cfg.subjectName}`,
          Priority: 'max',
          Tags: 'warning,rotating_light,alarm_clock'
        },
        body: text,
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`ntfy HTTP ${response.status}`);
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  private async sendQuietNtfy(cfg: BedAlertConfig): Promise<void> {
    const topic = cfg.ntfyTopic.trim();
    if (!topic) return;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const text = `${cfg.subjectName} sigue acostada en calma. (${new Date().toLocaleTimeString('es-CL')})`;
      const response = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: 'POST',
        headers: {
          Title: `Estado Ita (acostada)`,
          Priority: 'default',
          Tags: 'bed,info'
        },
        body: text,
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`ntfy HTTP ${response.status}`);
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  private resolveRtspUrl(raw: string | undefined, username?: string, password?: string): string | null {
    if (!raw || !raw.startsWith('rtsp://')) return null;
    if (raw.includes('@')) return raw;
    if (!username || !password) return raw;
    return raw.replace('rtsp://', `rtsp://${encodeURIComponent(username)}:${encodeURIComponent(password)}@`);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  }
}
