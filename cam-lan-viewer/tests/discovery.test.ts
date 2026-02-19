import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { CameraRepository } from '../backend/src/core/cameraRepository';
import { DiscoveryService } from '../backend/src/discovery/discoveryService';

vi.mock('../backend/src/discovery/onvifDiscovery', () => {
  return {
    discoverOnvif: vi.fn(async () => [
      {
        protocol: 'onvif',
        ip: '192.168.1.10',
        name: 'Cam-1',
        onvifEndpoint: 'http://192.168.1.10/onvif/device_service',
        raw: 'onvif-payload'
      }
    ])
  };
});

vi.mock('../backend/src/discovery/ssdpDiscovery', () => {
  return {
    discoverSsdp: vi.fn(async () => [
      {
        protocol: 'ssdp',
        ip: '192.168.1.10',
        name: 'USN-Cam-1',
        manufacturer: 'TestVendor',
        raw: 'ssdp-payload'
      }
    ])
  };
});

describe('DiscoveryService', () => {
  it('merges and stores discovery results', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-lan-viewer-discovery-'));
    const repo = new CameraRepository(dataDir);
    const service = new DiscoveryService(repo);

    const rows = await service.scan();

    expect(rows.length).toBe(1);
    expect(rows[0].ip).toBe('192.168.1.10');

    const cameras = repo.list();
    expect(cameras.length).toBe(1);
    expect(cameras[0].source).toBe('discovered');
  });
});
