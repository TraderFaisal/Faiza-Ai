export interface SafeErrorPayload {
  error?: string;
  code?: string;
  message?: string;
  reason?: string;
  [key: string]: unknown;
}

export type HtmlResponseKind =
  | 'COOKIE_CHECK_REDIRECT'
  | 'BACKEND_WARMUP'
  | 'SPA_HTML_FALLBACK'
  | 'HTML_RESPONSE';

export class HtmlResponseError extends Error {
  readonly code: HtmlResponseKind;
  readonly status: number;
  readonly responseUrl?: string;

  constructor(
    message: string,
    meta: { code: HtmlResponseKind; status: number; responseUrl?: string }
  ) {
    super(message);
    this.name = 'HtmlResponseError';
    this.code = meta.code;
    this.status = meta.status;
    this.responseUrl = meta.responseUrl;
  }
}

export function isSessionRefreshRecommendedError(err: unknown): boolean {
  if (err instanceof HtmlResponseError) {
    return err.code === 'COOKIE_CHECK_REDIRECT';
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : typeof err === 'string' ? err.toLowerCase() : '';
  return (
    msg.includes('cookie check') ||
    msg.includes('session verification') ||
    msg.includes('reload the page') ||
    msg.includes('returned html instead of json')
  );
}

function looksLikeHtmlPayload(raw: string, contentType: string): boolean {
  if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
    return true;
  }
  const head = raw.slice(0, 128).trimStart().toLowerCase();
  return head.startsWith('<!doctype') || head.startsWith('<html');
}

function classifyHtmlResponse(
  res: Response,
  rawHtml: string,
  context: string
): HtmlResponseError {
  const responseUrl = (res.url || '').trim();
  const lowerUrl = responseUrl.toLowerCase();
  const lowerHead = rawHtml.slice(0, 2048).toLowerCase();

  if (
    lowerUrl.includes('__cookie_check') ||
    lowerUrl.includes('applet-auth-bridge') ||
    lowerUrl.includes('accounts.google.com') ||
    lowerHead.includes('<title>cookie check</title>') ||
    lowerHead.includes('authflowtestcookie') ||
    lowerHead.includes('requeststorageaccess')
  ) {
    return new HtmlResponseError(
      'Workspace preview session verification expired or third-party cookies were blocked in this frame. Please reload the page (or open in a new tab) to reconnect.',
      { code: 'COOKIE_CHECK_REDIRECT', status: res.status, responseUrl: responseUrl || undefined }
    );
  }

  if (
    res.status === 502 ||
    res.status === 503 ||
    res.status === 504 ||
    lowerHead.includes('warmup') ||
    lowerHead.includes('starting up')
  ) {
    return new HtmlResponseError(
      `${context} is temporarily unavailable while the backend warms up (HTTP ${res.status}). Wait a moment and retry.`,
      { code: 'BACKEND_WARMUP', status: res.status, responseUrl: responseUrl || undefined }
    );
  }

  if (
    lowerHead.includes('<div id="root"></div>') ||
    lowerHead.includes('faiza — personal ai companion')
  ) {
    return new HtmlResponseError(
      `${context} received the web app HTML page instead of JSON (HTTP ${res.status}). Ensure the backend server is running and reload the page.`,
      { code: 'SPA_HTML_FALLBACK', status: res.status, responseUrl: responseUrl || undefined }
    );
  }

  return new HtmlResponseError(
    `${context} returned HTML instead of JSON (HTTP ${res.status}). Ensure the API endpoint and backend server are running.`,
    { code: 'HTML_RESPONSE', status: res.status, responseUrl: responseUrl || undefined }
  );
}

const TRANSIENT_RETRY_STATUSES = new Set([429, 502, 503, 504]);

function parseRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(2500, Math.max(200, Math.round(secs * 1000)));
  }
  return null;
}

function sleepWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Fetches with a bounded connection timeout and jittered backoff retries for
 * idempotent GET/HEAD requests when transient 429 or 502/503/504 errors occur.
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: { maxRetries?: number; timeoutMs?: number } = {}
): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxRetries = isIdempotent ? (options.maxRetries ?? 2) : 0;
  const timeoutMs = options.timeoutMs ?? 30_000;

  let lastResponse: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : null;
    const forwardAbort = () => controller.abort();
    if (init.signal) {
      if (init.signal.aborted) {
        if (timer) clearTimeout(timer);
        throw new DOMException('Aborted', 'AbortError');
      }
      init.signal.addEventListener('abort', forwardAbort, { once: true });
    }

    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      if (!TRANSIENT_RETRY_STATUSES.has(res.status) || attempt === maxRetries) {
        return res;
      }
      lastResponse = res;
      const retryAfter = parseRetryAfterMs(res.headers.get('retry-after'));
      const jitter = Math.floor(Math.random() * 180);
      const delayMs = retryAfter ?? (500 * Math.pow(2, attempt) + jitter);
      await sleepWithAbort(delayMs, init.signal);
    } catch (err) {
      if (init.signal?.aborted) {
        throw err;
      }
      const normalizedErr = timedOut
        ? new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and retry.`)
        : err;
      if (!timedOut && (err as { name?: string })?.name === 'AbortError') {
        throw err;
      }
      lastError = normalizedErr;
      if (attempt === maxRetries) {
        throw normalizedErr;
      }
      await sleepWithAbort(450 * (attempt + 1), init.signal);
    } finally {
      if (timer) clearTimeout(timer);
      init.signal?.removeEventListener('abort', forwardAbort);
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Network request failed.');
}

export async function safeReadErrorPayload(res: Response): Promise<SafeErrorPayload | null> {
  try {
    const raw = await res.text();
    const trimmed = raw.trim();
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!trimmed || looksLikeHtmlPayload(trimmed, ct)) {
      return null;
    }
    const parsed = JSON.parse(trimmed) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SafeErrorPayload) : null;
  } catch {
    return null;
  }
}

export async function extractHttpErrorDetail(
  res: Response,
  context = 'Request'
): Promise<{ message: string; code?: string; payload: SafeErrorPayload | null }> {
  const payload = await safeReadErrorPayload(res);
  const rawMessage =
    (typeof payload?.error === 'string' && payload.error.trim()) ||
    (typeof payload?.message === 'string' && payload.message.trim()) ||
    (typeof payload?.reason === 'string' && payload.reason.trim()) ||
    '';
  const code = typeof payload?.code === 'string' ? payload.code : undefined;

  if (rawMessage) {
    return { message: rawMessage, code, payload };
  }

  if (res.status === 429) {
    return {
      message: 'Too many requests in a short time (HTTP 429). Please wait a few seconds and retry.',
      code: code || 'RATE_LIMITED',
      payload,
    };
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return {
      message: `${context} is temporarily busy or restarting (HTTP ${res.status}). Please retry in a moment.`,
      code: code || 'SERVICE_UNAVAILABLE',
      payload,
    };
  }
  if (res.status === 401) {
    return {
      message: 'Authentication required or expired (HTTP 401). Please sign in again.',
      code: code || 'UNAUTHORIZED',
      payload,
    };
  }
  if (res.status === 403) {
    return {
      message: 'Access restricted (HTTP 403). You do not have permission for this action.',
      code: code || 'FORBIDDEN',
      payload,
    };
  }

  return {
    message: `${context} failed (HTTP ${res.status})`,
    code,
    payload,
  };
}

export async function safeParseJsonResponse<T = unknown>(
  res: Response,
  context = 'Server'
): Promise<T> {
  const raw = await res.text();
  const trimmed = raw.trim();
  const ct = (res.headers.get('content-type') || '').toLowerCase();

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`${context} returned HTTP ${res.status} with an empty response.`);
    }
    return {} as T;
  }

  if (looksLikeHtmlPayload(trimmed, ct)) {
    throw classifyHtmlResponse(res, trimmed, context);
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(
      `${context} returned invalid JSON (HTTP ${res.status}): ${trimmed.slice(0, 120)}`
    );
  }
}
