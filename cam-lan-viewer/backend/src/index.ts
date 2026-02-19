import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app';
import { config } from './core/config';
import { logger } from './utils/logger';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(path.join(config.runtimeDir, 'hls'), { recursive: true });

const app = createApp();

app.listen(config.port, config.host, () => {
  logger.info(`Cam LAN Viewer running on http://${config.host}:${config.port}`);
  logger.info('Local-first mode enabled; service bound to loopback by default.');
});
