import { describe, expect, it } from 'vitest';

function isValidCameraInput(payload: Record<string, string>): boolean {
  if (!payload.name || !payload.protocol) return false;
  if (!['rtsp', 'onvif', 'xiaomi_bridge'].includes(payload.protocol)) return false;
  if (payload.protocol === 'rtsp' && payload.rtspUrl && !payload.rtspUrl.startsWith('rtsp://')) return false;
  if (payload.protocol === 'xiaomi_bridge' && payload.rtspUrl && !payload.rtspUrl.startsWith('rtsp://')) return false;
  if (payload.onvifEndpoint && !/^https?:\/\//.test(payload.onvifEndpoint)) return false;
  return true;
}

describe('Config validation', () => {
  it('accepts valid rtsp config', () => {
    expect(
      isValidCameraInput({
        name: 'Cam',
        protocol: 'rtsp',
        rtspUrl: 'rtsp://192.168.1.50:554/stream'
      })
    ).toBe(true);
  });

  it('rejects invalid protocol', () => {
    expect(isValidCameraInput({ name: 'Cam', protocol: 'http' })).toBe(false);
  });
});
