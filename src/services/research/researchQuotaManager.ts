export type ResearchQuotaCategory =
  | 'OK'
  | 'RATE_LIMIT'
  | 'QUOTA_EXHAUSTED'
  | 'AUTH_INVALID'
  | 'MODEL_NOT_FOUND'
  | 'TIMEOUT'
  | 'TRANSIENT'
  | 'NETWORK'
  | 'UNKNOWN';

export type ResearchQuotaScope = 'web_search' | 'ai_model';

export interface ClassifiedResearchError {
  httpStatus: number;
  category: ResearchQuotaCategory;
  isLimitError: boolean;
  isRetryable: boolean;
  shouldFallbackProvider: boolean;
  retryAfterMs: number | null;
  message: string;
}

export interface ProviderHealthEntry {
  id: string;
  label: string;
  scope: ResearchQuotaScope;
  healthy: boolean;
  status: 'HEALTHY' | 'RATE_LIMITED' | 'QUOTA_EXHAUSTED' | 'AUTH_INVALID' | 'DEGRADED';
  cooldownUntilMs: number | null;
  cooldownRemainingSec: number;
  lastError: string | null;
  lastCheckedAt: string;
  failureCount: number;
  successCount: number;
}

interface InternalHealthState {
  id: string;
  label: string;
  scope: ResearchQuotaScope;
  status: ProviderHealthEntry['status'];
  cooldownUntilMs: number;
  lastError: string | null;
  lastCheckedAt: number;
  failureCount: number;
  successCount: number;
}

const healthRegistry = new Map<string, InternalHealthState>();

function parseRetryAfterMs(err: unknown, lowerMsg: string): number | null {
  const rawHeader =
    (err as { retryAfter?: string | number; headers?: { get?: (k: string) => string | null } })
      ?.retryAfter ??
    (err as { headers?: { get?: (k: string) => string | null } })?.headers?.get?.('retry-after');

  if (typeof rawHeader === 'number' && Number.isFinite(rawHeader) && rawHeader > 0) {
    return Math.min(300_000, Math.round(rawHeader * 1000));
  }
  if (typeof rawHeader === 'string' && rawHeader.trim()) {
    const secs = Number(rawHeader.trim());
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(300_000, Math.round(secs * 1000));
    }
    const asDate = Date.parse(rawHeader.trim());
    if (Number.isFinite(asDate) && asDate > Date.now()) {
      return Math.min(300_000, asDate - Date.now());
    }
  }

  const inlineMatch = lowerMsg.match(/retry\s*(?:in|after)\s*(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds|m|min|minutes)?/);
  if (inlineMatch) {
    const value = Number(inlineMatch[1]);
    const unit = (inlineMatch[2] || 's').toLowerCase();
    if (Number.isFinite(value) && value > 0) {
      const mult = unit.startsWith('ms') ? 1 : unit.startsWith('m') ? 60_000 : 1000;
      return Math.min(300_000, Math.round(value * mult));
    }
  }
  return null;
}

export function classifyResearchError(err: unknown): ClassifiedResearchError {
  const rawStatus =
    (err as { status?: number; statusCode?: number; code?: number | string })?.status ??
    (err as { statusCode?: number })?.statusCode;
  const parsedStatus = typeof rawStatus === 'number' && Number.isFinite(rawStatus) ? rawStatus : 0;
  const rawCode = String((err as { code?: unknown })?.code ?? '').toUpperCase();
  const msg = err instanceof Error ? err.message : String(err || 'Unknown error');
  const lower = msg.toLowerCase();

  const retryAfterMs = parseRetryAfterMs(err, lower);

  if (
    parsedStatus === 401 ||
    parsedStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('unauthorized') ||
    lower.includes('permission_denied')
  ) {
    return {
      httpStatus: parsedStatus === 401 ? 401 : 403,
      category: 'AUTH_INVALID',
      isLimitError: false,
      isRetryable: false,
      shouldFallbackProvider: true,
      retryAfterMs: null,
      message: msg.slice(0, 260),
    };
  }

  const isQuotaText =
    lower.includes('quota_exceeded') ||
    lower.includes('quota exceeded') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('billing') ||
    lower.includes('daily limit') ||
    lower.includes('insufficient_quota') ||
    lower.includes('credit balance') ||
    rawCode === 'RESOURCE_EXHAUSTED' ||
    rawCode === 'QUOTA_EXHAUSTED';

  const isRateLimitText =
    parsedStatus === 429 ||
    lower.includes('rate limit') ||
    lower.includes('rate_limit') ||
    lower.includes('too many requests') ||
    lower.includes('rpm') ||
    lower.includes('tpm') ||
    lower.includes('limit reached');

  if (isQuotaText || isRateLimitText) {
    const isHardQuota =
      lower.includes('quota_exceeded') ||
      lower.includes('quota exceeded') ||
      lower.includes('exceeded your current quota') ||
      lower.includes('insufficient_quota') ||
      lower.includes('daily limit') ||
      lower.includes('billing') ||
      lower.includes('credit balance') ||
      rawCode === 'QUOTA_EXHAUSTED';

    return {
      httpStatus: 429,
      category: isHardQuota ? 'QUOTA_EXHAUSTED' : 'RATE_LIMIT',
      isLimitError: true,
      isRetryable: !isHardQuota,
      shouldFallbackProvider: true,
      retryAfterMs,
      message: msg.slice(0, 260),
    };
  }

  if (
    parsedStatus === 404 ||
    lower.includes('not_found') ||
    lower.includes('is not found') ||
    lower.includes('is not supported') ||
    lower.includes('model_not_found')
  ) {
    return {
      httpStatus: 404,
      category: 'MODEL_NOT_FOUND',
      isLimitError: false,
      isRetryable: false,
      shouldFallbackProvider: true,
      retryAfterMs: null,
      message: msg.slice(0, 260),
    };
  }

  if (
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('aborterror') ||
    rawCode === 'ETIMEDOUT'
  ) {
    return {
      httpStatus: 504,
      category: 'TIMEOUT',
      isLimitError: false,
      isRetryable: true,
      shouldFallbackProvider: true,
      retryAfterMs: null,
      message: msg.slice(0, 260),
    };
  }

  if (
    parsedStatus === 500 ||
    parsedStatus === 502 ||
    parsedStatus === 503 ||
    parsedStatus === 504 ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('temporarily')
  ) {
    return {
      httpStatus: parsedStatus >= 500 ? parsedStatus : 503,
      category: 'TRANSIENT',
      isLimitError: false,
      isRetryable: true,
      shouldFallbackProvider: true,
      retryAfterMs,
      message: msg.slice(0, 260),
    };
  }

  if (
    rawCode === 'ECONNRESET' ||
    rawCode === 'ENOTFOUND' ||
    rawCode === 'ECONNREFUSED' ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return {
      httpStatus: 502,
      category: 'NETWORK',
      isLimitError: false,
      isRetryable: true,
      shouldFallbackProvider: true,
      retryAfterMs: null,
      message: msg.slice(0, 260),
    };
  }

  return {
    httpStatus: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 500,
    category: 'UNKNOWN',
    isLimitError: false,
    isRetryable: false,
    shouldFallbackProvider: true,
    retryAfterMs: null,
    message: msg.slice(0, 260),
  };
}

function getOrCreateHealth(id: string, label: string, scope: ResearchQuotaScope): InternalHealthState {
  let state = healthRegistry.get(id);
  if (!state) {
    state = {
      id,
      label,
      scope,
      status: 'HEALTHY',
      cooldownUntilMs: 0,
      lastError: null,
      lastCheckedAt: Date.now(),
      failureCount: 0,
      successCount: 0,
    };
    healthRegistry.set(id, state);
  } else {
    state.label = label;
    state.scope = scope;
  }
  return state;
}

export function isResearchProviderInCooldown(id: string): boolean {
  const state = healthRegistry.get(id);
  if (!state) return false;
  if (state.cooldownUntilMs > Date.now()) return true;
  if (state.cooldownUntilMs > 0) {
    state.cooldownUntilMs = 0;
    state.status = 'HEALTHY';
  }
  return false;
}

export function markResearchProviderSuccess(id: string, label: string, scope: ResearchQuotaScope): void {
  const state = getOrCreateHealth(id, label, scope);
  state.status = 'HEALTHY';
  state.cooldownUntilMs = 0;
  state.lastError = null;
  state.lastCheckedAt = Date.now();
  state.successCount += 1;
}

export function markResearchProviderFailure(
  id: string,
  label: string,
  scope: ResearchQuotaScope,
  err: unknown
): ClassifiedResearchError {
  const classified = classifyResearchError(err);
  const state = getOrCreateHealth(id, label, scope);
  const now = Date.now();
  state.lastCheckedAt = now;
  state.lastError = classified.message;
  state.failureCount += 1;

  if (classified.category === 'QUOTA_EXHAUSTED') {
    state.status = 'QUOTA_EXHAUSTED';
    const cooldownMs = classified.retryAfterMs ?? (scope === 'web_search' ? 10 * 60_000 : 5 * 60_000);
    state.cooldownUntilMs = now + cooldownMs;
  } else if (classified.category === 'RATE_LIMIT') {
    state.status = 'RATE_LIMITED';
    const cooldownMs = classified.retryAfterMs ?? 60_000;
    state.cooldownUntilMs = now + cooldownMs;
  } else if (classified.category === 'AUTH_INVALID') {
    state.status = 'AUTH_INVALID';
    state.cooldownUntilMs = now + 15 * 60_000;
  } else if (classified.category === 'TIMEOUT' || classified.category === 'TRANSIENT' || classified.category === 'NETWORK') {
    state.status = 'DEGRADED';
    state.cooldownUntilMs = now + 20_000;
  }

  return classified;
}

export function getResearchProviderHealthSnapshot(): ProviderHealthEntry[] {
  const now = Date.now();
  return Array.from(healthRegistry.values()).map((state) => {
    const remainingMs = Math.max(0, state.cooldownUntilMs - now);
    const effectiveStatus = remainingMs === 0 && state.cooldownUntilMs > 0 ? 'HEALTHY' : state.status;
    return {
      id: state.id,
      label: state.label,
      scope: state.scope,
      healthy: remainingMs === 0 && effectiveStatus === 'HEALTHY',
      status: effectiveStatus,
      cooldownUntilMs: remainingMs > 0 ? state.cooldownUntilMs : null,
      cooldownRemainingSec: Math.ceil(remainingMs / 1000),
      lastError: state.lastError,
      lastCheckedAt: new Date(state.lastCheckedAt).toISOString(),
      failureCount: state.failureCount,
      successCount: state.successCount,
    };
  });
}

export function resetResearchProviderHealth(): void {
  healthRegistry.clear();
}

export async function withResearchBackoff<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    timeoutMs?: number;
    maxRetries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
  } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const maxRetries = Math.max(0, Math.min(2, options.maxRetries ?? 1));
  const baseDelayMs = options.baseDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 3500;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await Promise.race([
        operation(attempt),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Research request timed out.')), timeoutMs)
        ),
      ]);
    } catch (err) {
      lastError = err;
      const classified = classifyResearchError(err);
      // Do NOT waste retries on hard quota exhaustion, auth failure, or missing models.
      if (!classified.isRetryable || attempt === maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 200);
      const delayMs =
        classified.retryAfterMs && classified.retryAfterMs <= maxDelayMs
          ? classified.retryAfterMs
          : Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt)) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function formatResearchProviderLimitMessage(params: {
  searchFailures: Array<{ provider: string; category: ResearchQuotaCategory; message: string }>;
  aiFailures: Array<{ provider: string; category: ResearchQuotaCategory; message: string }>;
  hasLiveWebSources: boolean;
}): { status: number; code: string; message: string; exhaustedProviders: string[] } {
  const { searchFailures, aiFailures, hasLiveWebSources } = params;
  const allFailures = [...searchFailures, ...aiFailures];
  const exhaustedProviders = Array.from(
    new Set(
      allFailures
        .filter((f) => f.category === 'RATE_LIMIT' || f.category === 'QUOTA_EXHAUSTED')
        .map((f) => f.provider)
    )
  );
  const hasLimit = exhaustedProviders.length > 0;
  const searchNames = searchFailures.map((f) => `${f.provider} (${f.category})`).join(', ');
  const aiNames = aiFailures.map((f) => `${f.provider} (${f.category})`).join(', ');

  const parts: string[] = [];
  if (exhaustedProviders.length > 0) {
    parts.push(`Limit reached on: ${exhaustedProviders.join(', ')}.`);
  }
  if (searchFailures.length > 0 && !hasLiveWebSources) {
    parts.push(`Web Search status: ${searchNames}.`);
  } else if (hasLiveWebSources) {
    parts.push('Live web search succeeded, but AI synthesis could not complete.');
  }
  if (aiFailures.length > 0) {
    parts.push(`AI Model status: ${aiNames}.`);
  }
  if (hasLimit) {
    parts.push('Add or enable a backup API key (Groq, xAI Grok, OpenRouter, or Arena.ai) in Admin Panel → API Keys, or wait briefly for quota reset.');
  } else if (parts.length === 0) {
    parts.push('No configured research provider could complete this request right now.');
  }

  const status = hasLimit ? 429 : 503;
  const code = hasLimit ? 'PROVIDER_LIMIT_REACHED' : 'RESEARCH_PROVIDERS_UNAVAILABLE';
  return {
    status,
    code,
    message: parts.join(' '),
    exhaustedProviders,
  };
}
