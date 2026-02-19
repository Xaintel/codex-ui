import { contextBridge } from 'electron';

const backendUrl = process.env.BACKEND_URL || 'http://localhost:8787';

contextBridge.exposeInMainWorld('desktopEnv', {
  backendUrl
});
