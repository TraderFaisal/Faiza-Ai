const SERVER_URL_STORAGE_KEY = 'faiza_server_url';
const LEGACY_BROKEN_SERVER_URL =
  'https://ais-pre-awivgdrxrjmml2pjrepqrt-5602768968.asia-southeast1.run.app';
const DEFAULT_NATIVE_SERVER_URL =
  import.meta.env.VITE_APP_SERVER_URL || 'https://faizaai.ai.studio';

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:';
}

export function normalizeServerOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_NATIVE_SERVER_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getNativeServerUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_NATIVE_SERVER_URL;
  try {
    const saved = window.localStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      const normalized = normalizeServerOrigin(saved);
      if (normalized === LEGACY_BROKEN_SERVER_URL) {
        window.localStorage.setItem(SERVER_URL_STORAGE_KEY, DEFAULT_NATIVE_SERVER_URL);
        return DEFAULT_NATIVE_SERVER_URL;
      }
      return normalized;
    }
  } catch {
    // ignore storage errors
  }
  return normalizeServerOrigin(DEFAULT_NATIVE_SERVER_URL);
}

export function setNativeServerUrl(url: string): string {
  const normalized = normalizeServerOrigin(url);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!isCapacitorNative()) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getNativeServerUrl()}${normalizedPath}`;
}

export function resolveWsUrl(pathWithQuery: string): string {
  const normalizedPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  if (!isCapacitorNative()) {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${window.location.host}${normalizedPath}`;
  }
  const serverOrigin = getNativeServerUrl();
  const wsOrigin = serverOrigin.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
  return `${wsOrigin}${normalizedPath}`;
}
