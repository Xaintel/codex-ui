import { CameraRepository } from '../core/cameraRepository';
import { config } from '../core/config';
import { Camera, DiscoveryResult } from '../core/types';
import { logger } from '../utils/logger';
import { discoverOnvif } from './onvifDiscovery';
import { discoverSsdp } from './ssdpDiscovery';

export class DiscoveryService {
  constructor(private readonly cameraRepository: CameraRepository) {}

  async scan(): Promise<DiscoveryResult[]> {
    const [onvif, ssdp] = await Promise.allSettled([
      discoverOnvif(config.discoveryTimeoutMs),
      discoverSsdp(config.discoveryTimeoutMs)
    ]);

    const rows: DiscoveryResult[] = [];

    if (onvif.status === 'fulfilled') rows.push(...onvif.value);
    else logger.warn('ONVIF discovery failed', { error: onvif.reason instanceof Error ? onvif.reason.message : String(onvif.reason) });

    if (ssdp.status === 'fulfilled') rows.push(...ssdp.value);
    else logger.warn('SSDP discovery failed', { error: ssdp.reason instanceof Error ? ssdp.reason.message : String(ssdp.reason) });

    const deduped = this.dedupe(rows);
    deduped.forEach((row) => this.syncToCameras(row));
    return deduped;
  }

  private dedupe(input: DiscoveryResult[]): DiscoveryResult[] {
    return input.reduce<DiscoveryResult[]>((acc, item) => {
      const index = acc.findIndex(
        (current) =>
          (item.ip && current.ip === item.ip) ||
          (item.onvifEndpoint && current.onvifEndpoint === item.onvifEndpoint)
      );

      if (index < 0) {
        acc.push(item);
        return acc;
      }

      const existing = acc[index];
      acc[index] = {
        ...existing,
        ...item,
        protocol: existing.protocol === 'onvif' || item.protocol === 'onvif' ? 'onvif' : item.protocol
      };
      return acc;
    }, []);
  }

  private syncToCameras(entry: DiscoveryResult): Camera {
    const existing = this.cameraRepository
      .list()
      .find((camera) => camera.ip === entry.ip || (entry.onvifEndpoint && camera.onvifEndpoint === entry.onvifEndpoint));

    const payload = {
      id: existing?.id,
      name: entry.name || existing?.name || `${entry.protocol.toUpperCase()} Camera ${entry.ip || 'unknown'}`,
      source: 'discovered' as const,
      protocol: entry.rtspUrl ? 'rtsp' as const : 'onvif' as const,
      ip: entry.ip || existing?.ip,
      manufacturer: entry.manufacturer || existing?.manufacturer,
      model: entry.model || existing?.model,
      onvifEndpoint: entry.onvifEndpoint || existing?.onvifEndpoint,
      rtspUrl: entry.rtspUrl || existing?.rtspUrl
    };

    return this.cameraRepository.upsert(payload);
  }
}
