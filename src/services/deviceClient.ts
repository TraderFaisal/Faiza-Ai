import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import { safeParseJsonResponse } from '../utils/safeJson.ts';

const DEVICE_ID_PREFIX = 'faiza_dev_id:';
const DEVICE_PROOF_PREFIX = 'faiza_dev_proof:';

function detectDeviceMeta(): { deviceName: string; devicePlatform: string } {
  if (typeof navigator === 'undefined') {
    return { deviceName: 'Web Browser', devicePlatform: 'Web' };
  }
  const ua = navigator.userAgent || '';
  let os = 'Web';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return {
    deviceName: `${browser} on ${os}`,
    devicePlatform: os,
  };
}

export function getStoredDeviceCredentials(uid?: string | null): {
  deviceId: string | null;
  deviceProof: string | null;
} {
  if (typeof window === 'undefined' || !uid) {
    return { deviceId: null, deviceProof: null };
  }
  try {
    return {
      deviceId: window.localStorage.getItem(`${DEVICE_ID_PREFIX}${uid}`),
      deviceProof: window.localStorage.getItem(`${DEVICE_PROOF_PREFIX}${uid}`),
    };
  } catch {
    return { deviceId: null, deviceProof: null };
  }
}

export function clearStoredDeviceCredentials(uid?: string | null): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(`${DEVICE_ID_PREFIX}${uid}`);
    window.localStorage.removeItem(`${DEVICE_PROOF_PREFIX}${uid}`);
  } catch {
    // ignore storage errors
  }
}

export function getDeviceHeaders(uid?: string | null): Record<string, string> {
  const { deviceId, deviceProof } = getStoredDeviceCredentials(uid);
  const headers: Record<string, string> = {};
  if (deviceId) headers['X-Device-Id'] = deviceId;
  if (deviceProof) headers['X-Device-Proof'] = deviceProof;
  return headers;
}

export async function syncDeviceRegistration(authToken: string, uid: string): Promise<{
  deviceId: string;
  deviceName: string;
  devicePlatform: string;
} | null> {
  if (typeof window === 'undefined') return null;
  const existing = getStoredDeviceCredentials(uid);
  const meta = detectDeviceMeta();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${authToken}`,
    'Content-Type': 'application/json',
  };
  if (existing.deviceId) headers['X-Device-Id'] = existing.deviceId;
  if (existing.deviceProof) headers['X-Device-Proof'] = existing.deviceProof;

  const res = await fetch(resolveApiUrl('/api/devices/register'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      deviceId: existing.deviceId,
      deviceName: meta.deviceName,
      devicePlatform: meta.devicePlatform,
    }),
  });

  if (!res.ok) return null;
  const data = await safeParseJsonResponse<{
    deviceId: string;
    deviceToken: string;
    deviceName: string;
    devicePlatform: string;
  }>(res, 'Device registration API').catch(() => null);
  if (!data?.deviceId || !data?.deviceToken) return null;

  try {
    window.localStorage.setItem(`${DEVICE_ID_PREFIX}${uid}`, data.deviceId);
    window.localStorage.setItem(`${DEVICE_PROOF_PREFIX}${uid}`, data.deviceToken);
  } catch {
    // ignore storage quota errors
  }

  return {
    deviceId: data.deviceId,
    deviceName: data.deviceName,
    devicePlatform: data.devicePlatform,
  };
}
