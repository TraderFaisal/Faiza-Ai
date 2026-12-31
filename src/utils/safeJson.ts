export interface SafeErrorPayload {
  error?: string;
  code?: string;
  message?: string;
  reason?: string;
}

function looksLikeHtmlPayload(raw: string, contentType: string): boolean {
  if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
    return true;
  }
  const head = raw.slice(0, 64).trimStart().toLowerCase();
  return head.startsWith('<!doctype') || head.startsWith('<html');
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
    throw new Error(
      `${context} returned HTML instead of JSON (HTTP ${res.status}). Ensure the API endpoint and backend server are running.`
    );
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(
      `${context} returned invalid JSON (HTTP ${res.status}): ${trimmed.slice(0, 120)}`
    );
  }
}
