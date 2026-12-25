import crypto from 'node:crypto';
import { db } from '../../db/index.ts';
import { apiFailoverLogs } from '../../db/schema.ts';
import type {
  CircuitBreakerState,
  FailoverEventRecord,
  NormalizedErrorCategory,
  NormalizedToolResult,
  UniversalProviderId,
} from '../../types/aiOrchestrator.ts';

interface RollingSample {
  ok: boolean;
  latencyMs: number;
  at: number;
  category?: NormalizedErrorCategory;
}

interface ProviderRuntimeMetrics {
  samples: RollingSample[];
  circuitState: CircuitBreakerState;
  consecutiveFailures: number;
  cooldownUntilMs: number;
  authStatus: 'OK' | 'INVALID' | 'PERMISSION_DENIED' | 'UNCONFIGURED';
  rateLimitHits: number;
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  lastLatencyMs: number | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastHttpStatus: number | null;
  lastError: string | null;
  activeConcurrency: number;
  queue: Array<() => void>;
}

const ROLLING_WINDOW = 20;
const MAX_FAILOVER_LOGS = 150;
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

const metricsMap = new Map<string, ProviderRuntimeMetrics>();
const failoverLogBuffer: FailoverEventRecord[] = [];
const toolIdempotencyCache = new Map<string, { result: NormalizedToolResult; expiresAt: number }>();
const requestDedupeCache = new Map<string, Promise<unknown>>();

function getOrCreateMetrics(providerId: UniversalProviderId): ProviderRuntimeMetrics {
  let m = metricsMap.get(providerId);
  if (!m) {
    m = {
      samples: [],
      circuitState: 'CLOSED',
      consecutiveFailures: 0,
      cooldownUntilMs: 0,
      authStatus: 'OK',
      rateLimitHits: 0,
      totalRequests: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastFailureAt: null,
      lastHttpStatus: null,
      lastError: null,
      activeConcurrency: 0,
      queue: [],
    };
    metricsMap.set(providerId, m);
  }
  return m;
}

export function resetAllOrchestratorMetricsForTests(): void {
  metricsMap.clear();
  failoverLogBuffer.length = 0;
  toolIdempotencyCache.clear();
  requestDedupeCache.clear();
}

export function resetProviderHealth(providerId: UniversalProviderId): void {
  const m = getOrCreateMetrics(providerId);
  m.circuitState = 'CLOSED';
  m.consecutiveFailures = 0;
  m.cooldownUntilMs = 0;
  m.authStatus = 'OK';
  m.lastError = null;
  m.lastHttpStatus = null;
  m.samples = [];
}

export function getProviderRuntimeStats(providerId: UniversalProviderId, now = Date.now()) {
  const m = getOrCreateMetrics(providerId);
  // Auto-transition OPEN -> HALF_OPEN once cooldown elapses
  if (m.circuitState === 'OPEN' && m.cooldownUntilMs > 0 && now >= m.cooldownUntilMs) {
    m.circuitState = 'HALF_OPEN';
  }
  const rollingRequests = m.samples.length;
  const rollingErrors = m.samples.filter((s) => !s.ok).length;
  const errorRate = rollingRequests > 0 ? rollingErrors / rollingRequests : 0;
  const okSamples = m.samples.filter((s) => s.ok && s.latencyMs > 0);
  const avgLatencyMs =
    okSamples.length > 0
      ? Math.round(okSamples.reduce((sum, s) => sum + s.latencyMs, 0) / okSamples.length)
      : m.lastLatencyMs ?? 0;
  const cooldownRemainingSec =
    m.cooldownUntilMs > now ? Math.ceil((m.cooldownUntilMs - now) / 1000) : 0;

  return {
    circuitState: m.circuitState,
    authStatus: m.authStatus,
    avgLatencyMs,
    lastLatencyMs: m.lastLatencyMs,
    rollingRequests,
    rollingErrors,
    errorRate: Number(errorRate.toFixed(3)),
    totalRequests: m.totalRequests,
    totalSuccesses: m.totalSuccesses,
    totalFailures: m.totalFailures,
    rateLimitHits: m.rateLimitHits,
    activeConcurrency: m.activeConcurrency,
    cooldownUntil: m.cooldownUntilMs > now ? new Date(m.cooldownUntilMs).toISOString() : null,
    cooldownRemainingSec,
    lastSuccessAt: m.lastSuccessAt,
    lastFailureAt: m.lastFailureAt,
    lastHttpStatus: m.lastHttpStatus,
    lastError: m.lastError,
    isEligible: m.circuitState !== 'OPEN' && m.authStatus !== 'INVALID' && m.authStatus !== 'PERMISSION_DENIED',
  };
}

export function isProviderEligibleNow(providerId: UniversalProviderId, now = Date.now()): boolean {
  const stats = getProviderRuntimeStats(providerId, now);
  return stats.isEligible;
}

export function recordProviderSuccess(
  providerId: UniversalProviderId,
  latencyMs: number,
  httpStatus = 200
): void {
  const m = getOrCreateMetrics(providerId);
  const now = Date.now();
  m.totalRequests += 1;
  m.totalSuccesses += 1;
  m.consecutiveFailures = 0;
  m.circuitState = 'CLOSED';
  m.cooldownUntilMs = 0;
  m.authStatus = 'OK';
  m.lastLatencyMs = Math.max(1, Math.round(latencyMs));
  m.lastSuccessAt = new Date(now).toISOString();
  m.lastHttpStatus = httpStatus;
  m.lastError = null;
  m.samples.push({ ok: true, latencyMs: m.lastLatencyMs, at: now });
  if (m.samples.length > ROLLING_WINDOW) m.samples.shift();
}

export function recordProviderFailure(
  providerId: UniversalProviderId,
  params: {
    category: NormalizedErrorCategory;
    httpStatus: number | null;
    message: string;
    cooldownSeconds: number;
    failureThreshold: number;
    latencyMs?: number;
  }
): void {
  if (params.category === 'ABORTED' || params.category === 'SAFETY_REJECTION' || params.category === 'INVALID_REQUEST') {
    return; // Never trip provider circuit breaker on caller abort, safety policy, or bad user input
  }

  const m = getOrCreateMetrics(providerId);
  const now = Date.now();
  m.totalRequests += 1;
  m.totalFailures += 1;
  m.consecutiveFailures += 1;
  m.lastFailureAt = new Date(now).toISOString();
  m.lastHttpStatus = params.httpStatus;
  m.lastError = params.message.slice(0, 260);
  if (params.latencyMs && params.latencyMs > 0) m.lastLatencyMs = Math.round(params.latencyMs);

  m.samples.push({
    ok: false,
    latencyMs: Math.max(0, Math.round(params.latencyMs ?? 0)),
    at: now,
    category: params.category,
  });
  if (m.samples.length > ROLLING_WINDOW) m.samples.shift();

  if (params.category === 'RATE_LIMIT') {
    m.rateLimitHits += 1;
    m.cooldownUntilMs = Math.max(m.cooldownUntilMs, now + Math.max(10, params.cooldownSeconds) * 1000);
    m.circuitState = 'OPEN';
    return;
  }

  if (params.category === 'AUTH_INVALID') {
    m.authStatus = 'INVALID';
    m.circuitState = 'OPEN';
    m.cooldownUntilMs = now + 10 * 60 * 1000;
    return;
  }

  if (params.category === 'PERMISSION_DENIED') {
    m.authStatus = 'PERMISSION_DENIED';
    m.circuitState = 'OPEN';
    m.cooldownUntilMs = now + Math.max(60, params.cooldownSeconds) * 1000;
    return;
  }

  if (params.category === 'INSUFFICIENT_BALANCE') {
    m.circuitState = 'OPEN';
    m.cooldownUntilMs = Math.max(m.cooldownUntilMs, now + Math.max(300, params.cooldownSeconds) * 1000);
    return;
  }

  // Rolling health-based circuit breaker (not tripped by a single transient error)
  const recentErrors = m.samples.slice(-6).filter((s) => !s.ok).length;
  if (
    m.circuitState === 'HALF_OPEN' ||
    m.consecutiveFailures >= params.failureThreshold ||
    (m.samples.length >= 4 && recentErrors / Math.min(m.samples.length, 6) >= 0.75)
  ) {
    m.circuitState = 'OPEN';
    m.cooldownUntilMs = Math.max(m.cooldownUntilMs, now + Math.max(10, params.cooldownSeconds) * 1000);
  }
}

export async function acquireProviderSlot<T>(
  providerId: UniversalProviderId,
  maxConcurrency: number,
  fn: () => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  const m = getOrCreateMetrics(providerId);
  const limit = Math.max(1, maxConcurrency);

  if (m.activeConcurrency >= limit) {
    if (m.queue.length >= 32) {
      throw new Error(`Provider ${providerId} concurrency queue full.`);
    }
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('Operation cancelled.', 'AbortError'));
        return;
      }
      const onAcquire = () => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      };
      const onAbort = () => {
        const idx = m.queue.indexOf(onAcquire);
        if (idx >= 0) m.queue.splice(idx, 1);
        reject(new DOMException('Operation cancelled.', 'AbortError'));
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      m.queue.push(onAcquire);
    });
  }

  m.activeConcurrency += 1;
  try {
    return await fn();
  } finally {
    m.activeConcurrency = Math.max(0, m.activeConcurrency - 1);
    const next = m.queue.shift();
    if (next) next();
  }
}

export function recordOrchestratorFailoverEvent(entry: {
  userId?: number | null;
  taskId?: string;
  module: string;
  fromProvider: string;
  fromModel?: string;
  toProvider: string | null;
  toModel?: string;
  errorCategory: NormalizedErrorCategory;
  httpStatus: number | null;
  reason: string;
  latencyMs: number;
  recovered: boolean;
}): FailoverEventRecord {
  const record: FailoverEventRecord = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    taskId: entry.taskId,
    module: entry.module,
    fromProvider: entry.fromProvider,
    fromModel: entry.fromModel,
    toProvider: entry.toProvider,
    toModel: entry.toModel,
    errorCategory: entry.errorCategory,
    httpStatus: entry.httpStatus,
    reason: entry.reason.slice(0, 260),
    latencyMs: Math.max(0, Math.round(entry.latencyMs)),
    recovered: entry.recovered,
  };
  failoverLogBuffer.unshift(record);
  if (failoverLogBuffer.length > MAX_FAILOVER_LOGS) {
    failoverLogBuffer.length = MAX_FAILOVER_LOGS;
  }

  // Persist asynchronously to Cloud SQL api_failover_logs (best-effort)
  try {
    void db
      .insert(apiFailoverLogs)
      .values({
        userId: entry.userId ?? null,
        fromKeyLabel: `${entry.fromProvider}${entry.fromModel ? `:${entry.fromModel}` : ''}`,
        toKeyLabel: entry.toProvider
          ? `${entry.toProvider}${entry.toModel ? `:${entry.toModel}` : ''}`
          : 'exhausted',
        model: entry.fromModel || entry.toModel || '',
        endpoint: `orchestrator:${entry.module}`,
        httpStatus: entry.httpStatus,
        reason: `[${entry.errorCategory}] ${record.reason}`,
        latencyMs: record.latencyMs,
      })
      .catch(() => {});
  } catch {
    // ignore in unit tests / offline mode
  }
  return record;
}

export function getRecentFailoverLogs(limit = 60): FailoverEventRecord[] {
  return failoverLogBuffer.slice(0, Math.max(1, Math.min(MAX_FAILOVER_LOGS, limit)));
}

/**
 * Tool execution idempotency cache: guarantees external side effects
 * (emails, messages, purchases, device actions) run only ONCE across failovers/retries.
 */
export function getCachedToolResult(idempotencyKey: string): NormalizedToolResult | null {
  const entry = toolIdempotencyCache.get(idempotencyKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    toolIdempotencyCache.delete(idempotencyKey);
    return null;
  }
  return entry.result;
}

export function cacheToolResult(idempotencyKey: string, result: NormalizedToolResult): void {
  const now = Date.now();
  if (toolIdempotencyCache.size > 500) {
    for (const [k, v] of toolIdempotencyCache.entries()) {
      if (v.expiresAt <= now) toolIdempotencyCache.delete(k);
    }
  }
  toolIdempotencyCache.set(idempotencyKey, {
    result,
    expiresAt: now + IDEMPOTENCY_TTL_MS,
  });
}

export function withRequestDeduplication<T>(key: string | undefined, fn: () => Promise<T>): Promise<T> {
  if (!key) return fn();
  const existing = requestDedupeCache.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = fn().finally(() => {
    requestDedupeCache.delete(key);
  });
  requestDedupeCache.set(key, promise);
  return promise;
}
