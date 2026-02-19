import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { beforeAll, describe, expect, it } from 'vitest';

let app: ReturnType<typeof import('../backend/src/app').createApp>;

type MockResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
};

const callApp = async (method: string, url: string, body?: unknown): Promise<MockResponse> => {
  const payload = body ? Buffer.from(JSON.stringify(body), 'utf8') : null;
  const req = new Readable({
    read() {
      if (payload) {
        this.push(payload);
      }
      this.push(null);
    }
  }) as Readable & { method?: string; url?: string; headers?: Record<string, string> };

  req.method = method.toUpperCase();
  req.url = url;
  req.headers = {
    'content-type': 'application/json',
    'content-length': payload ? String(payload.length) : '0'
  };
  Object.setPrototypeOf(req, app.request);

  const res = new (class extends Readable {
    _read() {}
  })() as unknown as Readable & {
    statusCode: number;
    headers: Record<string, string>;
    setHeader: (key: string, value: string) => void;
    getHeader: (key: string) => string | undefined;
    writeHead: (status: number, headers?: Record<string, string>) => void;
    write: (chunk: Buffer | string) => boolean;
    end: (chunk?: Buffer | string) => void;
  };

  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (key, value) => {
    res.headers[key.toLowerCase()] = String(value);
  };
  res.getHeader = (key) => res.headers[key.toLowerCase()];
  res.writeHead = (status, headers) => {
    res.statusCode = status;
    if (headers) {
      Object.entries(headers).forEach(([k, v]) => res.setHeader(k, String(v)));
    }
  };

  const chunks: Buffer[] = [];
  res.write = (chunk) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return true;
  };
  res.end = (chunk) => {
    if (chunk) res.write(chunk);
    res.emit('finish');
  };

  Object.setPrototypeOf(res, app.response);
  (app as any).handle(req as any, res as any);
  await once(res, 'finish');

  const raw = Buffer.concat(chunks).toString('utf8');
  let parsed: unknown = raw;
  const contentType = res.getHeader('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      parsed = raw ? JSON.parse(raw) : {};
    } catch {
      parsed = raw;
    }
  }

  return {
    statusCode: res.statusCode,
    headers: res.headers,
    body: parsed
  };
};

beforeAll(async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-lan-viewer-api-'));
  process.env.DATA_DIR = path.join(base, 'data');
  process.env.RUNTIME_DIR = path.join(base, 'runtime');

  const mod = await import('../backend/src/app');
  app = mod.createApp();
});

describe('API', () => {
  it('returns health status', async () => {
    const response = await callApp('GET', '/api/health');
    expect(response.statusCode).toBe(200);
    expect((response.body as { ok?: boolean }).ok).toBe(true);
  });

  it('creates camera and persists it', async () => {
    const create = await callApp('POST', '/api/cameras', {
      name: 'Test Cam',
      protocol: 'rtsp',
      source: 'manual',
      rtspUrl: 'rtsp://192.168.1.100:554/stream1'
    });

    expect(create.statusCode).toBe(201);
    expect((create.body as { id?: string }).id).toBeDefined();

    const list = await callApp('GET', '/api/cameras');
    expect(list.statusCode).toBe(200);
    const cameras = (list.body as { cameras?: unknown[] }).cameras || [];
    expect(Array.isArray(cameras)).toBe(true);
    expect(cameras.length).toBe(1);
  });

  it('provisions xiaomi AW300 bridge camera', async () => {
    const create = await callApp('POST', '/api/bridges/xiaomi/provision-aw300', {
      name: 'Xiaomi AW300',
      rtspUrl: 'rtsp://127.0.0.1:8554/aw300'
    });

    expect(create.statusCode).toBe(201);
    expect((create.body as { protocol?: string }).protocol).toBe('xiaomi_bridge');
    expect((create.body as { bridgeType?: string }).bridgeType).toBe('xiaomi_aw300');
  });

  it('returns xiaomi diagnostics and provisions anran preset camera', async () => {
    const diagnostics = await callApp('GET', '/api/bridges/xiaomi/diagnostics');
    expect(diagnostics.statusCode).toBe(200);
    expect((diagnostics.body as { envFileExists?: boolean }).envFileExists).toBeTypeOf('boolean');

    const create = await callApp('POST', '/api/cameras/presets/anran-indoor-24', {
      ip: '192.168.1.240'
    });

    expect(create.statusCode).toBe(201);
    expect((create.body as { manufacturer?: string }).manufacturer).toBe('ANRAN');
    expect((create.body as { model?: string }).model).toBe('Indoor Security Camera 2.4G');
    expect((create.body as { rtspUrl?: string }).rtspUrl).toBe('rtsp://192.168.1.240:554/live/ch00_0');
  });

  it('rejects credentials without camera', async () => {
    const response = await callApp('PUT', '/api/cameras/not-found/credentials', {
      username: 'u',
      password: 'p'
    });

    expect(response.statusCode).toBe(404);
  });
});
