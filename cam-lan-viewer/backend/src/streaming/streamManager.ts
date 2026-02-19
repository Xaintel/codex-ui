import fs from 'node:fs';
import path from 'node:path';
import { ChildProcess, spawn } from 'node:child_process';
import { CameraRepository } from '../core/cameraRepository';
import { config } from '../core/config';
import { StreamSession } from '../core/types';
import { CredentialStore } from '../storage/credentialStore';
import { logger } from '../utils/logger';

interface RuntimeStream {
  process?: ChildProcess;
  shouldRun: boolean;
  session: StreamSession;
}

export class StreamManager {
  private readonly sessions = new Map<string, RuntimeStream>();
  private readonly hlsRoot: string;

  constructor(
    private readonly cameraRepository: CameraRepository,
    private readonly credentialStore: CredentialStore,
    runtimeDir: string
  ) {
    this.hlsRoot = path.join(runtimeDir, 'hls');
    fs.mkdirSync(this.hlsRoot, { recursive: true });
  }

  getStatus(cameraId: string): StreamSession {
    return this.sessions.get(cameraId)?.session || {
      cameraId,
      status: 'idle',
      restartCount: 0
    };
  }

  start(cameraId: string): StreamSession {
    const camera = this.cameraRepository.getById(cameraId);
    if (!camera) {
      logger.warn('Stream start requested for unknown camera', { cameraId });
      throw new Error('Camera not found');
    }

    const credential = this.credentialStore.get(cameraId);
    if (camera.protocol !== 'xiaomi_bridge' && !credential) {
      logger.warn('Missing credentials for non-bridge camera', {
        cameraId,
        protocol: camera.protocol
      });
      throw new Error('Credentials not configured for camera');
    }

    const rtspUrl = this.resolveRtspUrl(camera.rtspUrl, credential?.username, credential?.password);
    if (!rtspUrl) {
      logger.warn('No RTSP URL available for stream start', { cameraId, protocol: camera.protocol });
      throw new Error('No RTSP URL available. If the device is cloud-only, use official manufacturer API.');
    }

    let stream = this.sessions.get(cameraId);
    if (!stream) {
      stream = {
        shouldRun: true,
        session: {
          cameraId,
          status: 'idle',
          restartCount: 0
        }
      };
      this.sessions.set(cameraId, stream);
    }

    if (stream.process && !stream.process.killed) {
      return stream.session;
    }

    stream.shouldRun = true;
    stream.session.status = 'starting';
    stream.session.lastError = undefined;
    stream.session.startedAt = new Date().toISOString();

    this.runFfmpeg(cameraId, rtspUrl, stream);

    return stream.session;
  }

  stop(cameraId: string): StreamSession {
    const stream = this.sessions.get(cameraId);
    if (!stream) {
      return this.getStatus(cameraId);
    }

    stream.shouldRun = false;
    stream.process?.kill('SIGTERM');
    stream.session.status = 'idle';
    return stream.session;
  }

  private runFfmpeg(cameraId: string, rtspUrl: string, stream: RuntimeStream): void {
    const outDir = path.join(this.hlsRoot, cameraId);
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });

    const playlistPath = path.join(outDir, 'index.m3u8');

    const args = [
      '-rtsp_transport',
      'tcp',
      '-i',
      rtspUrl,
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-tune',
      'zerolatency',
      '-vf',
      `scale=-2:${config.streamHeight}`,
      '-pix_fmt',
      'yuv420p',
      '-g',
      '30',
      '-keyint_min',
      '30',
      '-sc_threshold',
      '0',
      '-f',
      'hls',
      '-hls_time',
      String(config.hlsTimeSec),
      '-hls_list_size',
      String(config.hlsListSize),
      '-hls_delete_threshold',
      String(config.hlsDeleteThreshold),
      '-hls_flags',
      'delete_segments+independent_segments',
      playlistPath
    ];

    logger.info('Starting ffmpeg relay for camera', { cameraId, output: playlistPath });

    const child = spawn(config.ffmpegPath, args, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    stream.process = child;
    stream.session.playlistPath = `/hls/${cameraId}/index.m3u8`;

    child.stdout?.on('data', () => {
      if (stream.session.status !== 'live') {
        stream.session.status = 'live';
      }
    });

    child.stderr?.on('data', (chunk) => {
      const line = chunk.toString('utf8').trim();
      if (!line) return;
      const safe = line.replace(/(rtsp:\/\/[^:]+:)([^@]+)(@)/g, '$1***$3');
      logger.info(`ffmpeg ${cameraId}: ${safe}`);
      if (/error|failed|invalid/i.test(line)) {
        stream.session.lastError = 'ffmpeg reported a stream error';
      }
      if (/Opening '.+index\.m3u8(\.tmp)?' for writing/.test(line)) {
        stream.session.status = 'live';
      }
    });

    child.on('exit', (code) => {
      stream.process = undefined;
      if (!stream.shouldRun) {
        stream.session.status = 'idle';
        logger.info('ffmpeg relay stopped by user', { cameraId });
        return;
      }

      stream.session.restartCount += 1;
      stream.session.status = 'error';
      stream.session.lastError = `Relay exited with code ${code ?? -1}`;
      logger.warn('ffmpeg relay exited unexpectedly', {
        cameraId,
        exitCode: code ?? -1,
        restartCount: stream.session.restartCount
      });

      if (stream.session.restartCount > config.maxStreamRestarts) {
        logger.error('Stream reached max restart count', { cameraId });
        return;
      }

      setTimeout(() => {
        if (!stream.shouldRun) return;
        logger.info('Restarting ffmpeg relay', {
          cameraId,
          delayMs: config.streamRestartDelayMs,
          restartCount: stream.session.restartCount
        });
        this.runFfmpeg(cameraId, rtspUrl, stream);
      }, config.streamRestartDelayMs);
    });

    // Prevent backend crash when ffmpeg binary can't be spawned (ENOENT, permissions, etc).
    child.on('error', (err) => {
      stream.process = undefined;
      stream.session.restartCount += 1;
      stream.session.status = 'error';
      stream.session.lastError = `Failed to start ffmpeg: ${err.message}`;
      logger.error('ffmpeg relay spawn failed', {
        cameraId,
        error: err.message,
        restartCount: stream.session.restartCount
      });

      if (!stream.shouldRun) return;
      if (stream.session.restartCount > config.maxStreamRestarts) return;

      setTimeout(() => {
        if (!stream.shouldRun) return;
        this.runFfmpeg(cameraId, rtspUrl, stream);
      }, config.streamRestartDelayMs);
    });
  }

  private resolveRtspUrl(raw: string | undefined, username?: string, password?: string): string | null {
    if (!raw) return null;
    if (!raw.startsWith('rtsp://')) {
      return null;
    }

    if (raw.includes('@')) {
      return raw;
    }

    if (!username || !password) {
      return raw;
    }

    return raw.replace('rtsp://', `rtsp://${encodeURIComponent(username)}:${encodeURIComponent(password)}@`);
  }
}
