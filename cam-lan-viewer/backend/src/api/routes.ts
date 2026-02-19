import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { BedAlertManager } from '../alerts/bedAlertManager';
import { CameraRepository } from '../core/cameraRepository';
import { config } from '../core/config';
import { DiscoveryService } from '../discovery/discoveryService';
import { StreamManager } from '../streaming/streamManager';
import { CredentialStore } from '../storage/credentialStore';
import { logger } from '../utils/logger';

export function buildRouter(
  cameraRepository: CameraRepository,
  credentialStore: CredentialStore,
  discoveryService: DiscoveryService,
  streamManager: StreamManager,
  bedAlertManager: BedAlertManager
): express.Router {
  const router = express.Router();
  const scriptsEnvPath = path.join(process.cwd(), 'scripts/.env');
  const normalizeLocalBridgeUrl = (rawUrl: string): string => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname === '0.0.0.0' || parsed.hostname === '::') {
        parsed.hostname = '127.0.0.1';
      }
      return parsed.toString();
    } catch {
      return rawUrl;
    }
  };

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'cam-lan-viewer' });
  });

  router.get('/cameras', (_req, res) => {
    res.json({ cameras: cameraRepository.list() });
  });

  router.post('/cameras', (req, res) => {
    const {
      name,
      source = 'manual',
      protocol,
      ip,
      manufacturer,
      model,
      onvifEndpoint,
      rtspUrl,
      bridgeType
    } = req.body as Record<string, string>;

    if (!name || !protocol || !['rtsp', 'onvif', 'xiaomi_bridge'].includes(protocol)) {
      res.status(400).json({ error: 'Invalid camera payload. name and protocol are required.' });
      return;
    }

    if (rtspUrl && !rtspUrl.startsWith('rtsp://')) {
      res.status(400).json({ error: 'rtspUrl must start with rtsp://' });
      return;
    }

    if (onvifEndpoint && !/^https?:\/\//.test(onvifEndpoint)) {
      res.status(400).json({ error: 'onvifEndpoint must start with http:// or https://' });
      return;
    }

    const camera = cameraRepository.upsert({
      name,
      source: source === 'discovered' ? 'discovered' : 'manual',
      protocol: protocol as 'rtsp' | 'onvif' | 'xiaomi_bridge',
      ip,
      manufacturer,
      model,
      onvifEndpoint,
      rtspUrl,
      bridgeType: bridgeType === 'xiaomi_aw300' ? 'xiaomi_aw300' : undefined
    });

    res.status(201).json(camera);
  });

  router.post('/cameras/presets/anran-indoor-24', (req, res) => {
    const { name, ip, rtspUrl, onvifEndpoint } = req.body as Record<string, string>;
    const trimmedIp = (ip || '').trim();
    const effectiveRtsp = (rtspUrl || '').trim() || (trimmedIp ? `rtsp://${trimmedIp}:554/live/ch00_0` : '');
    const effectiveOnvif = (onvifEndpoint || '').trim() || (trimmedIp ? `http://${trimmedIp}/onvif/device_service` : '');

    if (!effectiveRtsp.startsWith('rtsp://')) {
      res.status(400).json({ error: 'A valid rtspUrl is required (rtsp://...). Tip: provide camera IP.' });
      return;
    }

    if (effectiveOnvif && !/^https?:\/\//.test(effectiveOnvif)) {
      res.status(400).json({ error: 'onvifEndpoint must start with http:// or https://' });
      return;
    }

    const camera = cameraRepository.upsert({
      name: name?.trim() || 'ANRAN Indoor Security Camera 2.4G',
      source: 'manual',
      protocol: 'rtsp',
      ip: trimmedIp || undefined,
      manufacturer: 'ANRAN',
      model: 'Indoor Security Camera 2.4G',
      onvifEndpoint: effectiveOnvif || undefined,
      rtspUrl: effectiveRtsp
    });

    logger.info('ANRAN preset camera provisioned', {
      cameraId: camera.id,
      ip: camera.ip,
      rtspUrl: camera.rtspUrl,
      onvifEndpoint: camera.onvifEndpoint
    });
    res.status(201).json(camera);
  });

  router.get('/bridges/xiaomi/diagnostics', (_req, res) => {
    const report = {
      envFile: scriptsEnvPath,
      envFileExists: false,
      required: {
        MILOCO_PASSWORD: false,
        CAMERA_ID: false,
        RTSP_URL: false
      },
      hints: [] as string[]
    };

    if (!fs.existsSync(scriptsEnvPath)) {
      report.hints.push('scripts/.env no existe. Ejecuta scripts/start-xiaomi-bridge.sh para generar plantilla.');
      res.status(200).json(report);
      return;
    }

    report.envFileExists = true;
    const content = fs.readFileSync(scriptsEnvPath, 'utf8');
    const getVal = (key: string) =>
      content
        .split(/\r?\n/)
        .find((line) => line.startsWith(`${key}=`))
        ?.split('=')
        .slice(1)
        .join('=')
        .trim();

    report.required.MILOCO_PASSWORD = Boolean(getVal('MILOCO_PASSWORD'));
    report.required.CAMERA_ID = Boolean(getVal('CAMERA_ID'));
    report.required.RTSP_URL = Boolean(getVal('RTSP_URL'));

    if (!report.required.MILOCO_PASSWORD) {
      report.hints.push('Falta MILOCO_PASSWORD (md5 lowercase del password de Miloco).');
    }
    if (!report.required.CAMERA_ID) {
      report.hints.push('Falta CAMERA_ID (DID de la cámara Xiaomi en Miloco).');
    }
    if (!report.required.RTSP_URL) {
      report.hints.push('Falta RTSP_URL (destino de stream para micam/go2rtc).');
    }

    if (report.hints.length === 0) {
      report.hints.push('Variables requeridas presentes en scripts/.env.');
    }

    res.status(200).json(report);
  });

  router.get('/bridges/xiaomi/health', async (_req, res) => {
    const configuredCheckUrl = config.xiaomiBridgeHealthUrl;
    const checkUrl = normalizeLocalBridgeUrl(configuredCheckUrl);
    const configuredRtsp = config.xiaomiBridgeRtspUrl;
    logger.info('Checking Xiaomi bridge health', {
      configuredCheckUrl,
      checkUrl,
      rtspUrl: configuredRtsp,
      timeoutMs: config.xiaomiBridgeHealthTimeoutMs
    });
    const out = {
      ok: false,
      reachable: false,
      configuredCheckUrl,
      checkUrl,
      rtspUrl: configuredRtsp,
      hint: ''
    };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.xiaomiBridgeHealthTimeoutMs);
      const response = await fetch(checkUrl, { signal: controller.signal });
      clearTimeout(timeout);
      out.reachable = response.ok;
      out.ok = response.ok;
      logger.info('Xiaomi bridge health response', { checkUrl, httpStatus: response.status, reachable: response.ok });
      out.hint = response.ok
        ? 'Bridge reachable. You can provision AW300 now.'
        : 'Bridge endpoint responded but not OK status.';
      res.json(out);
      return;
    } catch (err) {
      logger.warn('Xiaomi bridge health failed', {
        checkUrl,
        error: err instanceof Error ? err.message : 'bridge check failed'
      });
      out.hint = 'Bridge not reachable. Start micam/go2rtc and retry.';
      res.status(503).json({
        ...out,
        error: err instanceof Error ? err.message : 'bridge check failed'
      });
      return;
    }
  });

  router.post('/bridges/xiaomi/provision-aw300', (req, res) => {
    const { name, ip, rtspUrl } = req.body as Record<string, string>;
    const effectiveRtsp = rtspUrl || config.xiaomiBridgeRtspUrl;

    if (!effectiveRtsp || !effectiveRtsp.startsWith('rtsp://')) {
      res.status(400).json({ error: 'A valid rtspUrl is required for Xiaomi bridge provisioning.' });
      return;
    }

    const camera = cameraRepository.upsert({
      name: name || 'Xiaomi AW300 (Bridge)',
      source: 'manual',
      protocol: 'xiaomi_bridge',
      ip,
      manufacturer: 'Xiaomi',
      model: 'AW300 2K',
      bridgeType: 'xiaomi_aw300',
      rtspUrl: effectiveRtsp
    });

    logger.info('Xiaomi AW300 bridge camera provisioned', {
      cameraId: camera.id,
      ip: camera.ip,
      rtspUrl: camera.rtspUrl
    });
    res.status(201).json(camera);
  });

  router.put('/cameras/:id/credentials', (req, res) => {
    const cameraId = req.params.id;
    const { username, password } = req.body as Record<string, string>;

    if (!cameraRepository.getById(cameraId)) {
      res.status(404).json({ error: 'Camera not found' });
      return;
    }

    if (!username || !password) {
      res.status(400).json({ error: 'username and password are required' });
      return;
    }

    credentialStore.save({
      cameraId,
      username,
      password,
      updatedAt: new Date().toISOString()
    });

    res.json({ ok: true });
  });

  router.post('/discovery/run', async (_req, res) => {
    const rows = await discoveryService.scan();
    res.json({ results: rows, cameras: cameraRepository.list() });
  });

  router.post('/streams/:cameraId/start', (req, res) => {
    try {
      const camera = cameraRepository.getById(req.params.cameraId);
      logger.info('Stream start requested', {
        cameraId: req.params.cameraId,
        found: Boolean(camera),
        protocol: camera?.protocol,
        hasRtspUrl: Boolean(camera?.rtspUrl),
        hasCredentials: Boolean(credentialStore.get(req.params.cameraId))
      });
      const session = streamManager.start(req.params.cameraId);
      res.json(session);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.warn('Stream start failed', { cameraId: req.params.cameraId, error: message });
      res.status(400).json({ error: message });
    }
  });

  router.post('/streams/:cameraId/stop', (req, res) => {
    const session = streamManager.stop(req.params.cameraId);
    res.json(session);
  });

  router.get('/streams/:cameraId/status', (req, res) => {
    const session = streamManager.getStatus(req.params.cameraId);
    res.json(session);
  });

  router.get('/alerts/bed/:cameraId', (req, res) => {
    const camera = cameraRepository.getById(req.params.cameraId);
    if (!camera) {
      res.status(404).json({ error: 'Camera not found' });
      return;
    }

    res.json({
      config: bedAlertManager.getConfig(req.params.cameraId),
      status: bedAlertManager.getStatus(req.params.cameraId)
    });
  });

  router.put('/alerts/bed/:cameraId/config', (req, res) => {
    const camera = cameraRepository.getById(req.params.cameraId);
    if (!camera) {
      res.status(404).json({ error: 'Camera not found' });
      return;
    }

    const { enabled, subjectName, ntfyTopic, fps, motionThreshold, triggerFrames, cooldownSec, quietReminderMin, bedEdgeY, minActiveRatio, criticalEnabled, criticalStartHour, criticalEndHour, roi } = req.body as Record<
      string,
      unknown
    >;

    try {
      const updated = bedAlertManager.updateConfig(req.params.cameraId, {
        enabled: typeof enabled === 'boolean' ? enabled : undefined,
        ntfyTopic: typeof ntfyTopic === 'string' ? ntfyTopic : undefined,
        subjectName: typeof subjectName === 'string' ? subjectName : undefined,
        fps: typeof fps === 'number' ? fps : undefined,
        motionThreshold: typeof motionThreshold === 'number' ? motionThreshold : undefined,
        triggerFrames: typeof triggerFrames === 'number' ? triggerFrames : undefined,
        cooldownSec: typeof cooldownSec === 'number' ? cooldownSec : undefined,
        quietReminderMin: typeof quietReminderMin === 'number' ? quietReminderMin : undefined,
        bedEdgeY: typeof bedEdgeY === 'number' ? bedEdgeY : undefined,
        minActiveRatio: typeof minActiveRatio === 'number' ? minActiveRatio : undefined,
        criticalEnabled: typeof criticalEnabled === 'boolean' ? criticalEnabled : undefined,
        criticalStartHour: typeof criticalStartHour === 'number' ? criticalStartHour : undefined,
        criticalEndHour: typeof criticalEndHour === 'number' ? criticalEndHour : undefined,
        roi:
          roi && typeof roi === 'object'
            ? {
                x: Number((roi as Record<string, unknown>).x),
                y: Number((roi as Record<string, unknown>).y),
                w: Number((roi as Record<string, unknown>).w),
                h: Number((roi as Record<string, unknown>).h)
              }
            : undefined
      });
      res.json(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ error: message });
    }
  });

  router.post('/alerts/bed/:cameraId/start', (req, res) => {
    try {
      const status = bedAlertManager.start(req.params.cameraId);
      res.json(status);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ error: message });
    }
  });

  router.post('/alerts/bed/:cameraId/stop', (req, res) => {
    const status = bedAlertManager.stop(req.params.cameraId);
    res.json(status);
  });

  return router;
}
