import dgram from 'node:dgram';
import { randomUUID } from 'node:crypto';
import { DiscoveryResult } from '../core/types';

function extractFirst(text: string, regex: RegExp): string | undefined {
  return text.match(regex)?.[1]?.trim();
}

function extractIp(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/https?:\/\/([^/:]+)/i);
  return match?.[1];
}

export async function discoverOnvif(timeoutMs: number): Promise<DiscoveryResult[]> {
  const socket = dgram.createSocket('udp4');
  const results: DiscoveryResult[] = [];

  const probe = `<?xml version="1.0" encoding="UTF-8"?>
<e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope"
 xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing"
 xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery"
 xmlns:dn="http://www.onvif.org/ver10/network/wsdl">
  <e:Header>
    <w:MessageID>uuid:${randomUUID()}</w:MessageID>
    <w:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>
    <w:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action>
  </e:Header>
  <e:Body>
    <d:Probe>
      <d:Types>dn:NetworkVideoTransmitter</d:Types>
    </d:Probe>
  </e:Body>
</e:Envelope>`;

  await new Promise<void>((resolve, reject) => {
    socket.on('error', reject);
    socket.on('message', (message) => {
      const raw = message.toString('utf8');
      const onvifEndpoint = extractFirst(raw, /<XAddrs>([^<]+)<\/XAddrs>/i)?.split(/\s+/)[0];
      const scopes = extractFirst(raw, /<Scopes[^>]*>([^<]+)<\/Scopes>/i);
      const name = scopes?.split(' ').find((entry) => entry.includes('name/'))?.split('name/')[1];
      const model = scopes?.split(' ').find((entry) => entry.includes('hardware/'))?.split('hardware/')[1];
      const manufacturer = scopes
        ?.split(' ')
        .find((entry) => entry.includes('onvif://www.onvif.org/'))
        ?.split('/')[4];

      results.push({
        protocol: 'onvif',
        ip: extractIp(onvifEndpoint),
        name,
        model,
        manufacturer,
        onvifEndpoint,
        raw
      });
    });

    socket.bind(() => {
      socket.setBroadcast(true);
      socket.send(Buffer.from(probe), 3702, '239.255.255.250', (err) => {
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
