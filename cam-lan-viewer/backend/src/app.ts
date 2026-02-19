import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { BedAlertManager } from './alerts/bedAlertManager';
import { buildRouter } from './api/routes';
import { CameraRepository } from './core/cameraRepository';
import { config } from './core/config';
import { DiscoveryService } from './discovery/discoveryService';
import { StreamManager } from './streaming/streamManager';
import { CredentialStore } from './storage/credentialStore';

export function createApp() {
  const app = express();
  const cameraRepository = new CameraRepository(config.dataDir, { ephemeral: config.ephemeralStorage });
  const credentialStore = new CredentialStore(config.dataDir, { ephemeral: config.ephemeralStorage });
  const discoveryService = new DiscoveryService(cameraRepository);
  const streamManager = new StreamManager(cameraRepository, credentialStore, config.runtimeDir);
  const bedAlertManager = new BedAlertManager(config.dataDir, cameraRepository, credentialStore, {
    ephemeral: config.ephemeralStorage
  });

  app.use(cors());
  app.use(express.json());

  app.use('/api', buildRouter(cameraRepository, credentialStore, discoveryService, streamManager, bedAlertManager));

  app.use('/hls', express.static(path.join(config.runtimeDir, 'hls')));
  app.get('/vendor/hls.min.js', (_req, res) => {
    res.sendFile(path.join(process.cwd(), 'node_modules/hls.js/dist/hls.min.js'));
  });

  const distFrontend = path.join(process.cwd(), 'dist/frontend');
  const srcFrontend = path.join(process.cwd(), 'frontend/src');
  app.use('/', express.static(fs.existsSync(distFrontend) ? distFrontend : srcFrontend));

  return app;
}
