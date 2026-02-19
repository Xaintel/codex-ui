export type CameraSource = 'discovered' | 'manual';
export type CameraProtocol = 'rtsp' | 'onvif' | 'xiaomi_bridge';

export interface Camera {
  id: string;
  name: string;
  source: CameraSource;
  protocol: CameraProtocol;
  ip?: string;
  manufacturer?: string;
  model?: string;
  onvifEndpoint?: string;
  rtspUrl?: string;
  bridgeType?: 'xiaomi_aw300';
  createdAt: string;
  updatedAt: string;
}

export interface CameraCredential {
  cameraId: string;
  username: string;
  password: string;
  updatedAt: string;
}

export interface DiscoveryResult {
  protocol: 'onvif' | 'ssdp';
  ip?: string;
  name?: string;
  manufacturer?: string;
  model?: string;
  onvifEndpoint?: string;
  rtspUrl?: string;
  raw: string;
}

export interface StreamSession {
  cameraId: string;
  status: 'idle' | 'starting' | 'live' | 'error';
  playlistPath?: string;
  startedAt?: string;
  lastError?: string;
  restartCount: number;
}

export interface BedAlertRoi {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BedAlertConfig {
  cameraId: string;
  enabled: boolean;
  subjectName: string;
  ntfyTopic: string;
  fps: number;
  motionThreshold: number;
  triggerFrames: number;
  cooldownSec: number;
  quietReminderMin: number;
  bedEdgeY: number;
  minActiveRatio: number;
  criticalEnabled: boolean;
  criticalStartHour: number;
  criticalEndHour: number;
  roi: BedAlertRoi;
  updatedAt: string;
}

export type BedPresenceState = 'quiet' | 'moving' | 'sitting_up' | 'leaving_bed';

export interface BedAlertStatus {
  cameraId: string;
  running: boolean;
  state: BedPresenceState;
  lastScore: number;
  lastActiveRatio: number;
  lastCentroidY: number;
  lastAlertAt?: string;
  lastQuietAlertAt?: string;
  lastError?: string;
  restartCount: number;
}
