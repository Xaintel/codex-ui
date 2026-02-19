import path from 'node:path';

const envFlag = (value?: string): boolean => {
  if (!value) return false;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 43120),
  ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
  discoveryTimeoutMs: Number(process.env.DISCOVERY_TIMEOUT_MS || 3500),
  dataDir: path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'backend/data')),
  runtimeDir: path.resolve(process.env.RUNTIME_DIR || path.join(process.cwd(), 'backend/runtime')),
  ephemeralStorage: envFlag(process.env.EPHEMERAL_STORAGE) || envFlag(process.env.NO_PERSIST),
  hlsTimeSec: Number(process.env.HLS_TIME_SEC || 2),
  hlsListSize: Number(process.env.HLS_LIST_SIZE || 3),
  hlsDeleteThreshold: Number(process.env.HLS_DELETE_THRESHOLD || 1),
  streamHeight: Number(process.env.STREAM_HEIGHT || 720),
  maxStreamRestarts: Number(process.env.MAX_STREAM_RESTARTS || 5),
  streamRestartDelayMs: Number(process.env.STREAM_RESTART_DELAY_MS || 2000),
  xiaomiBridgeHealthUrl: process.env.XIAOMI_BRIDGE_HEALTH_URL || 'http://127.0.0.1:1984',
  xiaomiBridgeRtspUrl: process.env.XIAOMI_BRIDGE_RTSP_URL || 'rtsp://127.0.0.1:8554/aw300',
  xiaomiBridgeHealthTimeoutMs: Number(process.env.XIAOMI_BRIDGE_HEALTH_TIMEOUT_MS || 2500)
};
