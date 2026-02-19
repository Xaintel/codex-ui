import dgram from 'node:dgram';
import { DiscoveryResult } from '../core/types';

function parseHeaders(payload: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const line of payload.split('\r\n')) {
    const [rawKey, ...rest] = line.split(':');
    if (!rawKey || rest.length === 0) continue;
    headers[rawKey.trim().toLowerCase()] = rest.join(':').trim();
  }
  return headers;
}

function locationToIp(location?: string): string | undefined {
  if (!location) return undefined;
  return location.match(/https?:\/\/([^/:]+)/i)?.[1];
}

export async function discoverSsdp(timeoutMs: number): Promise<DiscoveryResult[]> {
  const socket = dgram.createSocket('udp4');
  const results: DiscoveryResult[] = [];

  const request = [
    'M-SEARCH * HTTP/1.1',
    'HOST: 239.255.255.250:1900',
    'MAN: "ssdp:discover"',
    'MX: 2',
    'ST: ssdp:all',
    '',
    ''
  ].join('\r\n');

  await new Promise<void>((resolve, reject) => {
    socket.on('error', reject);
    socket.on('message', (message) => {
      const raw = message.toString('utf8');
      const headers = parseHeaders(raw);
      const location = headers.location;
      const server = headers.server;
      const usn = headers.usn;

      results.push({
        protocol: 'ssdp',
        ip: locationToIp(location),
        name: usn,
        manufacturer: server,
        raw
      });
    });

    socket.bind(() => {
      socket.setBroadcast(true);
      socket.send(Buffer.from(request), 1900, '239.255.255.250', (err) => {
        if (err) {
          reject(err);
          return;
        }
        setTimeout(() => {
          socket.close();
          resolve();
        }, timeoutMs);
      });
    });
  });

  return results;
}
