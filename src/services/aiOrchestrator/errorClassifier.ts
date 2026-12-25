import type { ClassifiedProviderError } from '../../types/aiOrchestrator.ts';

function extractHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const obj = err as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    response?: { status?: unknown };
  };
  for (const cand of [obj.status, obj.statusCode, obj.response?.status]) {
    const n = Number(cand);
    if (Number.isFinite(n) && n >= 100 && n <= 599) return Math.round(n);
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b(400|401|402|403|404|408|409|422|429|500|502|503|504)\b/);
  if (match) return Number(match[1]);
  return null;
}

function extractRetryAfterMs(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const obj = err as { retryAfterMs?: unknown; retryAfter?: unknown };
  if (typeof obj.retryAfterMs === 'number' && Number.isFinite(obj.retryAfterMs) && obj.retryAfterMs > 0) {
    return Math.min(30_000, Math.round(obj.retryAfterMs));
  }
  if (typeof obj.retryAfter === 'number' && Number.isFinite(obj.retryAfter) && obj.retryAfter > 0) {
    return Math.min(30_000, Math.round(obj.retryAfter * 1000));
  }
  return undefined;
}

function sanitizeErrorMessage(raw: string): string {
  // Never leak Bearer tokens or raw API keys into logs or error messages
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(AIza[0-9A-Za-z_-]{16,}|sk-[0-9A-Za-z_-]{16,}|gsk_[0-9A-Za-z_-]{16,}|xai-[0-9A-Za-z_-]{16,})\b/g, '[REDACTED_KEY]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 320);
}

/**
 * Classifies any AI provider error into an actionable orchestration decision.
 * Critically: safety rejections are NEVER bypassed by routing to another provider.
 */
export function classifyProviderError(err: unknown, defaultCooldownSeconds = 60): ClassifiedProviderError {
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown provider error');
  const message = sanitizeErrorMessage(rawMessage);
  const lower = message.toLowerCase();
  const status = extractHttpStatus(err);
  const retryAfterMs = extractRetryAfterMs(err);

  // User/caller cancellation
  if (
    (err instanceof Error && err.name === 'AbortError' && !/timed?\s*out/i.test(lower)) ||
    /operation cancelled|request aborted by user/i.test(lower)
  ) {
    return {
      category: 'ABORTED',
      httpStatus: status,
      message,
      shouldSwitchProvider: false,
      shouldTryNextModel: false,
      shouldRetrySameModel: false,
      shouldDisableProvider: false,
      respectSafetyStop: false,
    };
  }

  // Safety rejections MUST be respected and never retried on another provider to bypass policy
  if (
    /safety|content_filter|prohibited_content|recitation|blocked due to|harm_category|refusal|policy violation/i.test(lower) ||
    (err && typeof err === 'object' && (err as { isSafetyRejection?: boolean }).isSafetyRejection === true)
  ) {
    return {
      category: 'SAFETY_REJECTION',
      httpStatus: status,
      message,
      shouldSwitchProvider: false,
      shouldTryNextModel: false,
      shouldRetrySameModel: false,
      shouldDisableProvider: false,
      respectSafetyStop: true,
    };
  }

  // 429 Rate Limit
  if (status === 429 || /rate[_\s-]?limit|too many requests|resource_exhausted|rpm|tpm/i.test(lower)) {
    return {
      category: 'RATE_LIMIT',
      httpStatus: status ?? 429,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: true,
      shouldDisableProvider: false,
      respectSafetyStop: false,
      retryAfterMs: retryAfterMs ?? 1500,
      cooldownSeconds: Math.max(15, defaultCooldownSeconds),
    };
  }

  // 402 Insufficient balance / billing / exhausted credits
  if (
    status === 402 ||
    /insufficient[_\s-]?(balance|quota|funds|credit)|payment required|billing|out of credits|credit balance is too low/i.test(lower)
  ) {
    return {
      category: 'INSUFFICIENT_BALANCE',
      httpStatus: status ?? 402,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: false,
      shouldDisableProvider: false,
      respectSafetyStop: false,
      cooldownSeconds: Math.max(300, defaultCooldownSeconds * 5),
    };
  }

  // 401 Invalid credentials
  if (
    status === 401 ||
    /invalid[_\s-]?api[_\s-]?key|unauthorized|authentication failed|incorrect api key|api_key_invalid/i.test(lower)
  ) {
    return {
      category: 'AUTH_INVALID',
      httpStatus: status ?? 401,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: false,
      shouldDisableProvider: true,
      respectSafetyStop: false,
      cooldownSeconds: 600,
    };
  }

  // 403 Permission error
  if (status === 403 || /permission[_\s-]?denied|forbidden|access denied/i.test(lower)) {
    const isAuthScoped = /key|credential|project|account|suspended|billing/i.test(lower);
    return {
      category: 'PERMISSION_DENIED',
      httpStatus: status ?? 403,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: !isAuthScoped,
      shouldRetrySameModel: false,
      shouldDisableProvider: isAuthScoped,
      respectSafetyStop: false,
      cooldownSeconds: isAuthScoped ? 600 : defaultCooldownSeconds,
    };
  }

  // 404 Model unavailable
  if (
    status === 404 ||
    /model[_\s-]?(not[_\s-]?found|unavailable|does not exist|deprecated)|not found/i.test(lower)
  ) {
    return {
      category: 'MODEL_UNAVAILABLE',
      httpStatus: status ?? 404,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: true,
      shouldRetrySameModel: false,
      shouldDisableProvider: false,
      respectSafetyStop: false,
    };
  }

  // Timeout
  if (
    status === 408 ||
    status === 504 ||
    (err instanceof Error && err.name === 'TimeoutError') ||
    /timed?\s*out|timeout|etimedout|deadline exceeded/i.test(lower)
  ) {
    return {
      category: 'TIMEOUT',
      httpStatus: status ?? 504,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: true,
      shouldDisableProvider: false,
      respectSafetyStop: false,
      cooldownSeconds: Math.max(15, Math.round(defaultCooldownSeconds / 2)),
    };
  }

  // Temporary server failures (500, 502, 503, 504)
  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    /overloaded|bad gateway|service unavailable|internal server error|temporarily unavailable/i.test(lower)
  ) {
    return {
      category: 'SERVER_ERROR',
      httpStatus: status ?? 500,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: true,
      shouldDisableProvider: false,
      respectSafetyStop: false,
      cooldownSeconds: Math.max(20, Math.round(defaultCooldownSeconds / 2)),
    };
  }

  // Network failure
  if (
    /econnrefused|econnreset|enotfound|ehostunreach|fetch failed|network error|socket hang up|dns/i.test(lower)
  ) {
    return {
      category: 'NETWORK_ERROR',
      httpStatus: status,
      message,
      shouldSwitchProvider: true,
      shouldTryNextModel: false,
      shouldRetrySameModel: true,
      shouldDisableProvider: false,
      respectSafetyStop: false,
      cooldownSeconds: Math.max(20, Math.round(defaultCooldownSeconds / 2)),
    };
  }

  // 400 Invalid request — do NOT blindly retry
  if (status === 400 || status === 422 || /invalid argument|bad request|malformed/i.test(lower)) {
    return {
      category: 'INVALID_REQUEST',
      httpStatus: status ?? 400,
      message,
      shouldSwitchProvider: false,
      shouldTryNextModel: false,
      shouldRetrySameModel: false,
      shouldDisableProvider: false,
      respectSafetyStop: false,
    };
  }

  return {
    category: 'UNKNOWN',
    httpStatus: status,
    message,
    shouldSwitchProvider: true,
    shouldTryNextModel: false,
    shouldRetrySameModel: false,
    shouldDisableProvider: false,
    respectSafetyStop: false,
  };
}
