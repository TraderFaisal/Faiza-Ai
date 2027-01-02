const SERVER_URL_STORAGE_KEY = 'faiza_server_url';
const UNPUBLISHED_DEFAULT_URL =
  'https://ais-pre-awivgdrxrjmml2pjrepqrt-5602768968.asia-southeast1.run.app';
/** Verified live HTTPS backend domain (HTTP 200 on /api/health and /api/auth/mobile-status). */
export const VERIFIED_PRODUCTION_SERVER_URL = 'https://faizaai.ai.studio';

const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2|\[::1\])$/i;

export interface ServerOriginValidation {
  ok: boolean;
  origin: string;
  error?: string;
}

export interface ApiConfigStatus {
  runtime: 'native' | 'web';
  serverOrigin: string | null;
  source: 'env' | 'storage' | 'verified_default' | 'window_origin' | 'invalid';
  error?: string;
}

export function isLocalhostHostname(hostname: string): boolean {
  return LOCAL_HOST_RE.test(hostname.trim());
}

/**
 * Validates and normalizes a backend server origin URL.
 * In production/native mode, rejects localhost/loopback addresses and non-HTTPS schemes
 * unless allowInsecureLocal is explicitly enabled for local debugging.
 */
export function validateServerOrigin(
  raw: string,
  options: { allowLocalhost?: boolean } = {}
): ServerOriginValidation {
  const allowLocalhost = Boolean(options.allowLocalhost);
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return {
      ok: false,
      origin: '',
      error: 'Production backend URL is missing. Set VITE_APP_SERVER_URL to a valid HTTPS origin.',
    };
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return {
      ok: false,
      origin: '',
      error: `Invalid backend URL format: "${trimmed}".`,
    };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      origin: '',
      error: `Unsupported backend URL protocol "${parsed.protocol}". Use https://.`,
    };
  }
  const isLocal = isLocalhostHostname(parsed.hostname);
  if (isLocal && !allowLocalhost) {
    return {
      ok: false,
      origin: '',
      error: `Refusing localhost backend URL "${parsed.origin}" in production. Configure a deployed HTTPS backend URL.`,
    };
  }
  if (!isLocal && parsed.protocol !== 'https:') {
    return {
      ok: false,
      origin: '',
      error: `Insecure HTTP backend URL "${parsed.origin}" is not allowed in production. Use https://.`,
    };
  }
  return { ok: true, origin: parsed.origin };
}

function resolveEnvServerOrigin(): { origin: string | null; source: 'env' | 'verified_default' | 'invalid'; error?: string } {
  const rawEnv =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_SERVER_URL
      ? String(import.meta.env.VITE_APP_SERVER_URL).trim()
      : '';
  if (rawEnv) {
    const check = validateServerOrigin(rawEnv, { allowLocalhost: false });
    if (!check.ok) {
      return { origin: null, source: 'invalid', error: check.error };
    }
    return { origin: check.origin, source: 'env' };
  }
  return { origin: VERIFIED_PRODUCTION_SERVER_URL, source: 'verified_default' };
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:';
}

export function normalizeServerOrigin(raw: string): string {
  const envOrigin = resolveEnvServerOrigin();
  const fallback = envOrigin.origin || VERIFIED_PRODUCTION_SERVER_URL;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  const check = validateServerOrigin(trimmed, { allowLocalhost: false });
  if (check.ok) return check.origin;
  return fallback;
}

export function getApiConfigStatus(): ApiConfigStatus {
  if (!isCapacitorNative()) {
    return {
      runtime: 'web',
      serverOrigin: typeof window !== 'undefined' ? window.location.origin : null,
      source: 'window_origin',
    };
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SERVER_URL_STORAGE_KEY);
      if (saved && saved.trim()) {
        const trimmed = saved.trim().replace(/\/+$/, '');
        if (trimmed === UNPUBLISHED_DEFAULT_URL) {
          window.localStorage.removeItem(SERVER_URL_STORAGE_KEY);
        } else {
          const check = validateServerOrigin(trimmed, { allowLocalhost: false });
          if (check.ok) {
            return { runtime: 'native', serverOrigin: check.origin, source: 'storage' };
          }
          window.localStorage.removeItem(SERVER_URL_STORAGE_KEY);
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  const envResolved = resolveEnvServerOrigin();
  if (!envResolved.origin) {
    return {
      runtime: 'native',
      serverOrigin: null,
      source: 'invalid',
      error: envResolved.error,
    };
  }
  return {
    runtime: 'native',
    serverOrigin: envResolved.origin,
    source: envResolved.source,
  };
}

export function getNativeServerUrl(): string {
  const status = getApiConfigStatus();
  if (status.runtime === 'native' && status.serverOrigin) {
    return status.serverOrigin;
  }
  const envResolved = resolveEnvServerOrigin();
  if (envResolved.origin) return envResolved.origin;
  throw new Error(
    envResolved.error ||
      'Production backend URL is not configured. Set VITE_APP_SERVER_URL to a valid HTTPS origin.'
  );
}

export function setNativeServerUrl(url: string): string {
  const check = validateServerOrigin(url, { allowLocalhost: false });
  if (!check.ok) {
    throw new Error(check.error || 'Invalid production backend URL.');
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SERVER_URL_STORAGE_KEY, check.origin);
    } catch {
      // ignore storage errors
    }
  }
  return check.origin;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!isCapacitorNative()) return normalizedPath;
  return `${getNativeServerUrl()}${normalizedPath}`;
}

export function resolveWsUrl(pathWithQuery: string): string {
  if (/^wss?:\/\//i.test(pathWithQuery)) return pathWithQuery;
  const normalizedPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  if (!isCapacitorNative()) {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${window.location.host}${normalizedPath}`;
  }
  const serverOrigin = getNativeServerUrl();
  const wsOrigin = serverOrigin.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
  return `${wsOrigin}${normalizedPath}`;
}
