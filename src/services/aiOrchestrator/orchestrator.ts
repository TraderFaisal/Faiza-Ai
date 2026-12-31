import { db } from '../../db/index.ts';
import { usageLogs } from '../../db/schema.ts';
import {
  getApiKeyControls,
  isProviderControlEnabled,
  listActiveProviderKeys,
  recordManagedKeyUsage,
} from '../gemini/apiKeyManager.ts';
import { loadRuntimeSecretsMap } from '../admin/runtimeSecretsVault.ts';
import type { ApiKeyHealthStatus, ApiKeyProvider } from '../../types/faiza.ts';
import type {
  AttemptTraceEntry,
  NormalizedToolResult,
  OrchestratorConfig,
  OrchestratorRequest,
  OrchestratorResult,
  OrchestratorStatusPayload,
  OrchestratorStreamCallbacks,
  ProviderDescriptor,
  ProviderHealthSnapshot,
  ProviderTestResult,
  UniversalProviderId,
} from '../../types/aiOrchestrator.ts';
import {
  estimateModelCostUsd,
  runProviderAdapter,
  type AdapterCallParams,
  type AdapterCallResult,
} from './adapters.ts';
import { classifyProviderError } from './errorClassifier.ts';
import {
  acquireProviderSlot,
  cacheToolResult,
  getCachedToolResult,
  getProviderRuntimeStats,
  getRecentFailoverLogs,
  isProviderEligibleNow,
  recordOrchestratorFailoverEvent,
  recordProviderFailure,
  recordProviderSuccess,
  resetProviderHealth,
  withRequestDeduplication,
} from './healthMonitor.ts';
import {
  decryptCustomProviderKey,
  getAllRegisteredProviders,
  getOrchestratorConfig,
  listCustomProviders,
} from './providerRegistry.ts';

interface ResolvedKeyCandidate {
  id?: string;
  label: string;
  source: 'managed_key' | 'env' | 'custom_encrypted';
  apiKey: string;
  modelOverride?: string | null;
}

export interface OrchestratorExecutionDeps {
  /** Strictly for deterministic unit/integration testing — defaults to real provider registry & adapters */
  providers?: ProviderDescriptor[];
  config?: OrchestratorConfig;
  resolveKeys?: (descriptor: ProviderDescriptor) => Promise<ResolvedKeyCandidate[]>;
  adapterExecutor?: (params: AdapterCallParams) => Promise<AdapterCallResult>;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

const COST_RANK: Record<string, number> = {
  free: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Operation cancelled.', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Operation cancelled.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function defaultResolveKeys(descriptor: ProviderDescriptor): Promise<ResolvedKeyCandidate[]> {
  const candidates: ResolvedKeyCandidate[] = [];

  if (!descriptor.isBuiltIn) {
    const customs = await listCustomProviders();
    const record = customs.find((c) => c.id === descriptor.id);
    if (record) {
      const decrypted = decryptCustomProviderKey(record);
      if (decrypted) {
        candidates.push({
          label: `${record.label} (Encrypted)`,
          source: 'custom_encrypted',
          apiKey: decrypted,
          modelOverride: record.defaultModel,
        });
      }
    }
    return candidates;
  }

  await loadRuntimeSecretsMap().catch(() => ({}));
  const controls = await getApiKeyControls().catch(() => null);
  if (
    descriptor.apiKeyProviderKey &&
    !isProviderControlEnabled(descriptor.apiKeyProviderKey, controls)
  ) {
    return candidates;
  }
  const useEnvFallback = controls?.useEnvFallback !== false;
  const preferManagedFirst = controls?.preferManagedKeysFirst !== false;

  const managedKeys = descriptor.apiKeyProviderKey
    ? await listActiveProviderKeys(descriptor.apiKeyProviderKey as ApiKeyProvider).catch(() => [])
    : [];

  const managedCandidates: ResolvedKeyCandidate[] = managedKeys.map((k) => ({
    id: k.id,
    label: k.label,
    source: 'managed_key',
    apiKey: k.apiKey,
    modelOverride: k.modelOverride,
  }));

  const envKeyRaw = descriptor.envApiKeyVar ? process.env[descriptor.envApiKeyVar]?.trim() : '';
  const hasBase = Boolean(descriptor.baseUrl);
  const envCandidate: ResolvedKeyCandidate | null =
    envKeyRaw && hasBase && (useEnvFallback || managedCandidates.length === 0)
      ? {
          label: `.env ${descriptor.envApiKeyVar}`,
          source: 'env',
          apiKey: envKeyRaw,
        }
      : null;

  if (!envCandidate) return managedCandidates;
  return preferManagedFirst ? [...managedCandidates, envCandidate] : [envCandidate, ...managedCandidates];
}

function recordUsageToDb(
  userId: number | null | undefined,
  providerId: string,
  model: string,
  module: string,
  status: 'SUCCESS' | 'ERROR',
  latencyMs: number,
  errorMessage?: string | null
) {
  try {
    void db
      .insert(usageLogs)
      .values({
        userId: userId ?? null,
        model: `${providerId}:${model}`,
        endpoint: `orchestrator:${module}`,
        status,
        latencyMs: Math.max(0, Math.round(latencyMs)),
        errorMessage: errorMessage ? errorMessage.slice(0, 300) : null,
      })
      .catch(() => {});
  } catch {
    // ignore in offline/unit tests
  }
}

function supportsRequirements(descriptor: ProviderDescriptor, req: OrchestratorRequest): boolean {
  const needs = req.requirements || {};
  const needsVision = Boolean(needs.vision || req.messages.some((m) => m.attachments?.some((a) => a.mimeType.startsWith('image/'))));
  const needsTools = Boolean(needs.tools || (req.tools && req.tools.length > 0));
  const needsStreaming = Boolean(needs.streaming);
  const needsReasoning = Boolean(needs.reasoning);

  if (needsVision && !descriptor.capabilities.vision) return false;
  if (needsTools && !descriptor.capabilities.tools) return false;
  if (needsStreaming && !descriptor.capabilities.streaming) return false;
  if (needsReasoning && !descriptor.capabilities.reasoning) return false;
  if (needs.minContextTokens && descriptor.capabilities.maxContextTokens < needs.minContextTokens) return false;
  if (descriptor.protocol === 'openai_compatible' && !descriptor.baseUrl) return false;
  return true;
}

function buildModelCandidates(
  descriptor: ProviderDescriptor,
  req: OrchestratorRequest,
  config: OrchestratorConfig,
  keyModelOverride?: string | null
): string[] {
  const override = config.providers[descriptor.id];
  const needsVision = Boolean(
    req.requirements?.vision || req.messages.some((m) => m.attachments?.some((a) => a.mimeType.startsWith('image/')))
  );
  const needsTools = Boolean(req.requirements?.tools || (req.tools && req.tools.length > 0));
  const needsReasoning = Boolean(req.requirements?.reasoning);

  let pool: string[] = [
    override?.defaultModel || '',
    ...(override?.fallbackModels || []),
    descriptor.defaultModel,
    ...descriptor.fallbackModels,
  ].filter(Boolean);

  if (config.autoModelSelection) {
    if (needsVision && descriptor.visionModels?.length) {
      pool = [...descriptor.visionModels, ...pool];
    }
    if (needsTools && descriptor.toolModels?.length) {
      pool = [...descriptor.toolModels, ...pool];
    }
    if (needsReasoning && descriptor.reasoningModels?.length) {
      pool = [...descriptor.reasoningModels, ...pool];
    }
  }

  const ordered: string[] = [];
  if (req.preferredProvider === descriptor.id && req.preferredModel) {
    ordered.push(req.preferredModel);
  }
  if (keyModelOverride) ordered.push(keyModelOverride);
  ordered.push(...pool);

  return Array.from(new Set(ordered.filter(Boolean)));
}

export function selectOrderedProviders(
  allProviders: ProviderDescriptor[],
  config: OrchestratorConfig,
  req: OrchestratorRequest,
  now = Date.now()
): ProviderDescriptor[] {
  const priorityMap = new Map<string, number>();
  config.providerPriority.forEach((id, idx) => priorityMap.set(id, idx));

  const enabled = allProviders.filter((p) => {
    const override = config.providers[p.id];
    if (override?.enabled === false) return false;
    return supportsRequirements(p, req);
  });

  // Sort according to user-selected routing strategy
  const sorted = [...enabled].sort((a, b) => {
    const aStats = getProviderRuntimeStats(a.id, now);
    const bStats = getProviderRuntimeStats(b.id, now);
    const aPrio = priorityMap.get(a.id) ?? 999;
    const bPrio = priorityMap.get(b.id) ?? 999;

    // Explicit preferredProvider from caller gets top slot when eligible
    if (req.preferredProvider) {
      if (a.id === req.preferredProvider && b.id !== req.preferredProvider) return -1;
      if (b.id === req.preferredProvider && a.id !== req.preferredProvider) return 1;
    }

    if (config.routingStrategy === 'cost_aware' || req.requirements?.preferLowCost) {
      const cDiff = (COST_RANK[a.capabilities.costTier] ?? 2) - (COST_RANK[b.capabilities.costTier] ?? 2);
      if (cDiff !== 0) return cDiff;
      return aPrio - bPrio;
    }

    if (config.routingStrategy === 'lowest_latency' || req.requirements?.preferLowLatency) {
      const aLat = aStats.avgLatencyMs > 0 ? aStats.avgLatencyMs : 9_999;
      const bLat = bStats.avgLatencyMs > 0 ? bStats.avgLatencyMs : 9_999;
      if (Math.abs(aLat - bLat) > 150) return aLat - bLat;
      return aPrio - bPrio;
    }

    if (config.routingStrategy === 'health_priority' || config.routingStrategy === 'smart_capability') {
      const aHealthScore = aStats.errorRate * 100 + (aStats.circuitState === 'HALF_OPEN' ? 40 : 0);
      const bHealthScore = bStats.errorRate * 100 + (bStats.circuitState === 'HALF_OPEN' ? 40 : 0);
      if (Math.abs(aHealthScore - bHealthScore) >= 20) return aHealthScore - bHealthScore;
      return aPrio - bPrio;
    }

    return aPrio - bPrio;
  });

  if (!config.autoFailoverEnabled) {
    return sorted.slice(0, 1);
  }
  return sorted;
}

/**
 * Safely executes a tool call ONCE using the idempotency cache so retries or provider
 * failovers never duplicate side effects (emails, messages, purchases, device actions).
 */
export async function executeToolWithIdempotency(params: {
  idempotencyKey: string;
  toolCallId: string;
  name: string;
  executor: () => Promise<Record<string, unknown>>;
}): Promise<{ result: NormalizedToolResult; replayed: boolean }> {
  const cached = getCachedToolResult(params.idempotencyKey);
  if (cached) {
    return { result: cached, replayed: true };
  }
  const output = await params.executor();
  const normalized: NormalizedToolResult = {
    toolCallId: params.toolCallId,
    name: params.name,
    result: output,
  };
  cacheToolResult(params.idempotencyKey, normalized);
  return { result: normalized, replayed: false };
}

export async function executeOrchestratedCompletion(
  req: OrchestratorRequest,
  deps?: OrchestratorExecutionDeps
): Promise<OrchestratorResult> {
  return withRequestDeduplication(req.idempotencyKey ? `req:${req.idempotencyKey}` : undefined, async () => {
    const config = deps?.config || (await getOrchestratorConfig());
    const allProviders = deps?.providers || (await getAllRegisteredProviders());
    const resolveKeys = deps?.resolveKeys || defaultResolveKeys;
    const executeAdapter = deps?.adapterExecutor || runProviderAdapter;
    const nowFn = deps?.now || (() => Date.now());
    const sleep = deps?.sleep || defaultSleep;

    const timeoutMs = req.timeoutMs ?? config.timeoutMs;
    const maxRetries = Math.max(0, Math.min(3, req.maxRetries ?? config.maxRetriesPerModel));
    const maxAttempts = Math.max(1, Math.min(24, req.maxProviderAttempts ?? config.maxProviderAttempts));

    const orderedProviders = selectOrderedProviders(allProviders, config, req, nowFn());
    const trace: AttemptTraceEntry[] = [];
    let lastError: unknown = null;
    let totalAttempts = 0;
    let firstFailedProvider: { id: string; model?: string; category: string; status: number | null; reason: string } | null = null;
    const overallStarted = nowFn();

    for (let pIdx = 0; pIdx < orderedProviders.length; pIdx += 1) {
      const descriptor = orderedProviders[pIdx];
      if (req.signal?.aborted) {
        throw new DOMException('Operation cancelled.', 'AbortError');
      }
      if (totalAttempts >= maxAttempts) {
        trace.push({
          providerId: descriptor.id,
          model: descriptor.defaultModel,
          status: 'SKIPPED',
          latencyMs: 0,
          reason: `Attempt budget (${maxAttempts}) reached`,
        });
        break;
      }

      if (!isProviderEligibleNow(descriptor.id, nowFn())) {
        const stats = getProviderRuntimeStats(descriptor.id, nowFn());
        trace.push({
          providerId: descriptor.id,
          model: descriptor.defaultModel,
          status: 'SKIPPED',
          latencyMs: 0,
          reason:
            stats.authStatus === 'INVALID'
              ? 'Provider disabled (invalid API credentials)'
              : `Circuit OPEN (cooldown ${stats.cooldownRemainingSec}s left)`,
        });
        continue;
      }

      const keyCandidates = await resolveKeys(descriptor);
      if (keyCandidates.length === 0) {
        trace.push({
          providerId: descriptor.id,
          model: descriptor.defaultModel,
          status: 'SKIPPED',
          latencyMs: 0,
          reason: 'No API key configured',
        });
        continue;
      }

      const maxConcurrency = config.providers[descriptor.id]?.maxConcurrency ?? config.defaultConcurrencyLimit;
      let providerExhausted = false;

      for (const keyCand of keyCandidates) {
        if (providerExhausted || totalAttempts >= maxAttempts) break;
        const models = buildModelCandidates(descriptor, req, config, keyCand.modelOverride);

        for (let mIdx = 0; mIdx < models.length; mIdx += 1) {
          const model = models[mIdx];
          if (providerExhausted || totalAttempts >= maxAttempts) break;

          for (let retry = 0; retry <= maxRetries; retry += 1) {
            if (req.signal?.aborted) {
              throw new DOMException('Operation cancelled.', 'AbortError');
            }
            if (totalAttempts >= maxAttempts) break;

            totalAttempts += 1;
            const started = nowFn();
            try {
              const adapterResult = await acquireProviderSlot(
                descriptor.id,
                maxConcurrency,
                () =>
                  executeAdapter({
                    descriptor,
                    apiKey: keyCand.apiKey,
                    model,
                    request: req,
                    timeoutMs,
                    signal: req.signal,
                  }),
                req.signal
              );

              const latencyMs = Math.max(1, nowFn() - started);
              recordProviderSuccess(descriptor.id, latencyMs, 200);
              if (keyCand.source === 'managed_key' && keyCand.id) {
                void recordManagedKeyUsage(keyCand.id, 'MANAGED', true, null, {
                  latencyMs,
                  httpStatus: 200,
                  nextHealthStatus: 'HEALTHY',
                  cooldownSeconds: config.cooldownSeconds,
                });
              }
              recordUsageToDb(req.userId, descriptor.id, model, req.module, 'SUCCESS', latencyMs, null);
              trace.push({ providerId: descriptor.id, model, status: 'SUCCESS', latencyMs });

              if (firstFailedProvider) {
                recordOrchestratorFailoverEvent({
                  userId: req.userId,
                  taskId: req.taskId,
                  module: req.module,
                  fromProvider: firstFailedProvider.id,
                  fromModel: firstFailedProvider.model,
                  toProvider: descriptor.id,
                  toModel: model,
                  errorCategory: firstFailedProvider.category as never,
                  httpStatus: firstFailedProvider.status,
                  reason: firstFailedProvider.reason,
                  latencyMs: nowFn() - overallStarted,
                  recovered: true,
                });
              }

              return {
                text: adapterResult.text,
                provider: descriptor.id,
                model,
                toolCalls: adapterResult.toolCalls,
                promptTokens: adapterResult.promptTokens,
                completionTokens: adapterResult.completionTokens,
                totalTokens: adapterResult.totalTokens,
                estimatedCostUsd: estimateModelCostUsd(
                  model,
                  adapterResult.promptTokens,
                  adapterResult.completionTokens
                ),
                latencyMs,
                attempts: totalAttempts,
                failoverUsed: Boolean(firstFailedProvider),
                trace,
                workflowState: req.workflowState,
              };
            } catch (err) {
              const latencyMs = Math.max(0, nowFn() - started);
              const classified = classifyProviderError(err, config.cooldownSeconds);
              lastError = err;

              if (classified.category === 'ABORTED') {
                throw new DOMException('Operation cancelled.', 'AbortError');
              }

              trace.push({
                providerId: descriptor.id,
                model,
                status: 'FAILED',
                errorCategory: classified.category,
                httpStatus: classified.httpStatus,
                latencyMs,
                reason: classified.message,
              });

              // NEVER bypass safety rejection using another provider
              if (classified.respectSafetyStop) {
                return {
                  text: 'This request was declined by the AI provider safety policy and cannot be processed.',
                  provider: descriptor.id,
                  model,
                  toolCalls: [],
                  promptTokens: 0,
                  completionTokens: 0,
                  totalTokens: 0,
                  estimatedCostUsd: 0,
                  latencyMs,
                  attempts: totalAttempts,
                  failoverUsed: false,
                  stoppedForSafety: true,
                  trace,
                  workflowState: req.workflowState,
                };
              }

              // 400 Invalid request: do NOT blindly retry
              if (classified.category === 'INVALID_REQUEST') {
                throw new Error(classified.message);
              }

              recordProviderFailure(descriptor.id, {
                category: classified.category,
                httpStatus: classified.httpStatus,
                message: classified.message,
                cooldownSeconds: classified.cooldownSeconds ?? config.cooldownSeconds,
                failureThreshold: config.circuitFailureThreshold,
                latencyMs,
              });

              if (keyCand.source === 'managed_key' && keyCand.id) {
                const nextHealth: ApiKeyHealthStatus | null =
                  classified.category === 'AUTH_INVALID' || classified.category === 'PERMISSION_DENIED'
                    ? 'INVALID'
                    : classified.category === 'RATE_LIMIT' || classified.category === 'INSUFFICIENT_BALANCE'
                      ? 'RATE_LIMITED'
                      : classified.category === 'SERVER_ERROR' || classified.category === 'TIMEOUT'
                        ? 'COOLDOWN'
                        : null;
                void recordManagedKeyUsage(keyCand.id, 'MANAGED', false, classified.message, {
                  httpStatus: classified.httpStatus,
                  nextHealthStatus: nextHealth,
                  cooldownSeconds: classified.cooldownSeconds ?? config.cooldownSeconds,
                });
              }

              recordUsageToDb(req.userId, descriptor.id, model, req.module, 'ERROR', latencyMs, classified.message);

              if (!firstFailedProvider) {
                firstFailedProvider = {
                  id: descriptor.id,
                  model,
                  category: classified.category,
                  status: classified.httpStatus,
                  reason: classified.message,
                };
              }

              // 404 Model unavailable -> try next compatible model on same provider
              if (classified.category === 'MODEL_UNAVAILABLE') {
                break;
              }

              // 401/402/403 -> switch provider immediately (do not waste retries)
              if (
                classified.category === 'AUTH_INVALID' ||
                classified.category === 'PERMISSION_DENIED' ||
                classified.category === 'INSUFFICIENT_BALANCE'
              ) {
                providerExhausted = true;
                break;
              }

              // Retry with jittered exponential backoff ONLY if same-model retryable & budget allows
              if (classified.shouldRetrySameModel && retry < maxRetries && totalAttempts < maxAttempts && !config.autoFailoverEnabled) {
                const baseDelay = classified.retryAfterMs ?? Math.min(4_000, 350 * Math.pow(2, retry));
                const jitter = Math.floor(Math.random() * 200);
                await sleep(baseDelay + jitter, req.signal);
                continue;
              }

              // In auto-failover mode, switch provider promptly on 429/500/timeout/network so user feels minimal latency
              if (config.autoFailoverEnabled && classified.shouldSwitchProvider && pIdx + 1 < orderedProviders.length) {
                providerExhausted = true;
                break;
              }

              if (classified.shouldRetrySameModel && retry < maxRetries && totalAttempts < maxAttempts) {
                const baseDelay = Math.min(3_000, 300 * Math.pow(2, retry));
                await sleep(baseDelay + Math.floor(Math.random() * 150), req.signal);
                continue;
              }

              break;
            }
          }
        }
      }
    }

    // All configured eligible providers failed — preserve workflow state honestly
    recordOrchestratorFailoverEvent({
      userId: req.userId,
      taskId: req.taskId,
      module: req.module,
      fromProvider: firstFailedProvider?.id || orderedProviders[0]?.id || 'none',
      fromModel: firstFailedProvider?.model,
      toProvider: null,
      errorCategory: (firstFailedProvider?.category as never) || 'UNKNOWN',
      httpStatus: firstFailedProvider?.status ?? null,
      reason: `All eligible AI providers exhausted (${totalAttempts} attempt${totalAttempts === 1 ? '' : 's'}). Workflow state preserved.`,
      latencyMs: nowFn() - overallStarted,
      recovered: false,
    });

    const summaryErr = new Error(
      `All configured AI providers are temporarily unavailable (${totalAttempts} attempt${totalAttempts === 1 ? '' : 's'}). Your workflow context has been preserved — please retry once a provider recovers. Last error: ${
        lastError instanceof Error ? lastError.message : 'No eligible provider configured'
      }`
    ) as Error & { trace?: AttemptTraceEntry[]; workflowState?: Record<string, unknown>; exhausted?: boolean };
    summaryErr.trace = trace;
    summaryErr.workflowState = req.workflowState;
    summaryErr.exhausted = true;
    throw summaryErr;
  });
}

/**
 * Streaming orchestration with immediate pre-stream failover AND mid-stream interruption recovery.
 * Tracks already-delivered text so replacement providers continue cleanly WITHOUT repeating text
 * or introducing duplicate spoken output.
 */
export async function executeOrchestratedStream(
  req: OrchestratorRequest,
  callbacks: OrchestratorStreamCallbacks,
  deps?: OrchestratorExecutionDeps
): Promise<OrchestratorResult> {
  const config = deps?.config || (await getOrchestratorConfig());
  const allProviders = deps?.providers || (await getAllRegisteredProviders());
  const resolveKeys = deps?.resolveKeys || defaultResolveKeys;
  const executeAdapter = deps?.adapterExecutor || runProviderAdapter;
  const nowFn = deps?.now || (() => Date.now());

  const timeoutMs = req.timeoutMs ?? config.timeoutMs;
  const maxAttempts = Math.max(1, Math.min(16, req.maxProviderAttempts ?? config.maxProviderAttempts));
  const orderedProviders = selectOrderedProviders(allProviders, config, req, nowFn());

  let accumulatedText = req.alreadyEmittedText || '';
  let lastError: unknown = null;
  let totalAttempts = 0;
  let failoverUsed = Boolean(req.alreadyEmittedText);
  let lastFailedProvider: { id: string; model?: string; category: string; status: number | null; reason: string } | null = null;
  const trace: AttemptTraceEntry[] = [];
  const overallStarted = nowFn();

  for (const descriptor of orderedProviders) {
    if (req.signal?.aborted) {
      throw new DOMException('Operation cancelled.', 'AbortError');
    }
    if (totalAttempts >= maxAttempts) break;
    if (!isProviderEligibleNow(descriptor.id, nowFn())) {
      trace.push({
        providerId: descriptor.id,
        model: descriptor.defaultModel,
        status: 'SKIPPED',
        latencyMs: 0,
        reason: 'Circuit OPEN / cooling down',
      });
      continue;
    }

    const keyCandidates = await resolveKeys(descriptor);
    if (keyCandidates.length === 0) {
      trace.push({
        providerId: descriptor.id,
        model: descriptor.defaultModel,
        status: 'SKIPPED',
        latencyMs: 0,
        reason: 'No API key configured',
      });
      continue;
    }

    const keyCand = keyCandidates[0];
    const models = buildModelCandidates(descriptor, req, config, keyCand.modelOverride);

    for (const model of models) {
      if (totalAttempts >= maxAttempts) break;
      totalAttempts += 1;
      const started = nowFn();
      let emittedThisAttempt = '';

      callbacks.onStatus?.({
        phase: accumulatedText.length > 0 && lastFailedProvider ? 'RESUMING' : lastFailedProvider ? 'SWITCHING' : 'ATTEMPTING',
        provider: descriptor.id,
        model,
        fromProvider: lastFailedProvider?.id as UniversalProviderId | undefined,
        reason: lastFailedProvider?.reason,
      });

      const attemptReq: OrchestratorRequest =
        accumulatedText.length > 0
          ? { ...req, alreadyEmittedText: accumulatedText }
          : req;

      try {
        const res = await executeAdapter({
          descriptor,
          apiKey: keyCand.apiKey,
          model,
          request: attemptReq,
          timeoutMs,
          signal: req.signal,
          onTextDelta: (delta) => {
            if (!delta) return;
            // Guard against accidental exact prefix repetition when resuming mid-stream
            let safeDelta = delta;
            if (emittedThisAttempt.length === 0 && accumulatedText.length > 0 && accumulatedText.endsWith(delta)) {
              safeDelta = '';
            }
            if (safeDelta) {
              emittedThisAttempt += safeDelta;
              accumulatedText += safeDelta;
              callbacks.onChunk(safeDelta, descriptor.id, model);
            }
          },
        });

        const latencyMs = Math.max(1, nowFn() - started);
        recordProviderSuccess(descriptor.id, latencyMs, 200);
        trace.push({ providerId: descriptor.id, model, status: 'SUCCESS', latencyMs });

        if (lastFailedProvider) {
          failoverUsed = true;
          recordOrchestratorFailoverEvent({
            userId: req.userId,
            taskId: req.taskId,
            module: req.module,
            fromProvider: lastFailedProvider.id,
            fromModel: lastFailedProvider.model,
            toProvider: descriptor.id,
            toModel: model,
            errorCategory: lastFailedProvider.category as never,
            httpStatus: lastFailedProvider.status,
            reason: lastFailedProvider.reason,
            latencyMs: nowFn() - overallStarted,
            recovered: true,
          });
        }

        if (res.toolCalls.length > 0) {
          callbacks.onToolCall?.(res.toolCalls, descriptor.id, model);
        }
        callbacks.onStatus?.({ phase: 'COMPLETED', provider: descriptor.id, model });

        return {
          text: accumulatedText || res.text,
          provider: descriptor.id,
          model,
          toolCalls: res.toolCalls,
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
          estimatedCostUsd: estimateModelCostUsd(model, res.promptTokens, res.completionTokens),
          latencyMs,
          attempts: totalAttempts,
          failoverUsed,
          trace,
          workflowState: req.workflowState,
        };
      } catch (err) {
        const latencyMs = Math.max(0, nowFn() - started);
        const classified = classifyProviderError(err, config.cooldownSeconds);
        lastError = err;

        if (classified.category === 'ABORTED') {
          throw new DOMException('Operation cancelled.', 'AbortError');
        }

        trace.push({
          providerId: descriptor.id,
          model,
          status: 'FAILED',
          errorCategory: classified.category,
          httpStatus: classified.httpStatus,
          latencyMs,
          reason: classified.message,
        });

        if (classified.respectSafetyStop) {
          callbacks.onStatus?.({
            phase: 'SAFETY_STOP',
            provider: descriptor.id,
            model,
            reason: classified.message,
          });
          return {
            text: accumulatedText || 'This request was declined by the AI provider safety policy.',
            provider: descriptor.id,
            model,
            toolCalls: [],
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
            latencyMs,
            attempts: totalAttempts,
            failoverUsed,
            stoppedForSafety: true,
            trace,
            workflowState: req.workflowState,
          };
        }

        if (classified.category === 'INVALID_REQUEST') {
          throw new Error(classified.message);
        }

        recordProviderFailure(descriptor.id, {
          category: classified.category,
          httpStatus: classified.httpStatus,
          message: classified.message,
          cooldownSeconds: classified.cooldownSeconds ?? config.cooldownSeconds,
          failureThreshold: config.circuitFailureThreshold,
          latencyMs,
        });

        lastFailedProvider = {
          id: descriptor.id,
          model,
          category: classified.category,
          status: classified.httpStatus,
          reason: classified.message,
        };

        if (classified.category === 'MODEL_UNAVAILABLE') {
          continue; // try next compatible model on same provider
        }
        break; // move to next provider seamlessly
      }
    }
  }

  callbacks.onStatus?.({
    phase: 'EXHAUSTED',
    provider: orderedProviders[0]?.id || 'gemini',
    reason: 'All configured AI providers failed or are cooling down.',
  });

  const err = new Error(
    `All configured AI providers are temporarily unavailable. ${
      lastError instanceof Error ? lastError.message : ''
    }`.trim()
  ) as Error & { alreadyEmittedText?: string; trace?: AttemptTraceEntry[] };
  err.alreadyEmittedText = accumulatedText;
  err.trace = trace;
  throw err;
}

export async function testSingleProvider(providerId: UniversalProviderId): Promise<ProviderTestResult> {
  const all = await getAllRegisteredProviders();
  const descriptor = all.find((p) => p.id === providerId);
  const checkedAt = new Date().toISOString();
  if (!descriptor) {
    return {
      providerId,
      label: providerId,
      status: 'UNCONFIGURED',
      latencyMs: 0,
      message: 'Provider not found in registry.',
      checkedAt,
    };
  }

  const keys = await defaultResolveKeys(descriptor);
  if (keys.length === 0) {
    return {
      providerId,
      label: descriptor.label,
      status: 'UNCONFIGURED',
      latencyMs: 0,
      message: 'No API key configured for this provider.',
      checkedAt,
    };
  }

  const started = Date.now();
  try {
    const res = await runProviderAdapter({
      descriptor,
      apiKey: keys[0].apiKey,
      model: keys[0].modelOverride || descriptor.defaultModel,
      request: {
        module: 'health_check',
        systemInstruction: 'Respond concisely with OK.',
        messages: [{ role: 'user', content: 'Ping. Reply OK.' }],
        maxOutputTokens: 16,
      },
      timeoutMs: 12_000,
    });
    const latencyMs = Math.max(1, Date.now() - started);
    recordProviderSuccess(providerId, latencyMs, 200);
    return {
      providerId,
      label: descriptor.label,
      status: 'VALID',
      latencyMs,
      modelChecked: keys[0].modelOverride || descriptor.defaultModel,
      message: res.text ? `Responding cleanly (${latencyMs}ms).` : `Verified (${latencyMs}ms).`,
      checkedAt,
    };
  } catch (err) {
    const latencyMs = Math.max(0, Date.now() - started);
    const classified = classifyProviderError(err, 60);
    recordProviderFailure(providerId, {
      category: classified.category,
      httpStatus: classified.httpStatus,
      message: classified.message,
      cooldownSeconds: 60,
      failureThreshold: 3,
      latencyMs,
    });
    return {
      providerId,
      label: descriptor.label,
      status:
        classified.category === 'RATE_LIMIT'
          ? 'RATE_LIMITED'
          : classified.category === 'AUTH_INVALID' || classified.category === 'PERMISSION_DENIED'
            ? 'INVALID'
            : 'ERROR',
      latencyMs,
      modelChecked: keys[0].modelOverride || descriptor.defaultModel,
      message: classified.message,
      checkedAt,
    };
  }
}

export async function testAllConfiguredProviders(): Promise<ProviderTestResult[]> {
  const all = await getAllRegisteredProviders();
  const results: ProviderTestResult[] = [];
  for (const p of all) {
    const keys = await defaultResolveKeys(p);
    if (keys.length === 0) continue;
    results.push(await testSingleProvider(p.id));
  }
  return results;
}

export async function getOrchestratorStatusSnapshot(): Promise<OrchestratorStatusPayload> {
  const [config, allProviders, customs, controls] = await Promise.all([
    getOrchestratorConfig(),
    getAllRegisteredProviders(),
    listCustomProviders(),
    getApiKeyControls().catch(() => null),
  ]);
  const now = Date.now();
  const prioMap = new Map<string, number>();
  config.providerPriority.forEach((id, i) => prioMap.set(id, i));

  const providers: ProviderHealthSnapshot[] = [];
  let totalRequests = 0;
  let healthyProviders = 0;
  let degradedOrCooldown = 0;
  let openCircuits = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const p of allProviders) {
    const keys = await defaultResolveKeys(p);
    const configured = keys.length > 0 && (p.protocol !== 'openai_compatible' || Boolean(p.baseUrl));
    const managedKeyCount = keys.filter((k) => k.source === 'managed_key').length;
    const keySource: ProviderHealthSnapshot['keySource'] =
      managedKeyCount > 0
        ? 'managed_key'
        : keys.some((k) => k.source === 'custom_encrypted')
          ? 'custom_encrypted'
          : keys.some((k) => k.source === 'env')
            ? 'env'
            : 'none';
    const override = config.providers[p.id];
    const enabled =
      override?.enabled !== false &&
      (!p.apiKeyProviderKey || isProviderControlEnabled(p.apiKeyProviderKey, controls));
    const stats = getProviderRuntimeStats(p.id, now);
    totalRequests += stats.totalRequests;
    if (stats.avgLatencyMs > 0 && configured) {
      latencySum += stats.avgLatencyMs;
      latencyCount += 1;
    }

    let status: ProviderHealthSnapshot['status'];
    if (!enabled) status = 'DISABLED';
    else if (!configured) status = 'UNCONFIGURED';
    else if (stats.authStatus === 'INVALID' || stats.authStatus === 'PERMISSION_DENIED') status = 'AUTH_ERROR';
    else if (stats.lastHttpStatus === 402 && stats.circuitState === 'OPEN') status = 'NO_BALANCE';
    else if (stats.lastHttpStatus === 429 && stats.circuitState === 'OPEN') status = 'RATE_LIMITED';
    else if (stats.circuitState === 'OPEN') status = 'COOLDOWN';
    else if (stats.circuitState === 'HALF_OPEN' || stats.errorRate > 0.25) status = 'DEGRADED';
    else status = 'HEALTHY';

    if (configured && enabled) {
      if (status === 'HEALTHY') healthyProviders += 1;
      else degradedOrCooldown += 1;
      if (stats.circuitState === 'OPEN') openCircuits += 1;
    }

    providers.push({
      providerId: p.id,
      label: p.label,
      protocol: p.protocol,
      enabled,
      configured,
      keySource,
      managedKeyCount,
      status,
      circuitState: stats.circuitState,
      authStatus: configured ? stats.authStatus : 'UNCONFIGURED',
      rateLimitStatus: stats.lastHttpStatus === 429 && stats.cooldownRemainingSec > 0 ? 'LIMITED' : 'OK',
      avgLatencyMs: stats.avgLatencyMs,
      lastLatencyMs: stats.lastLatencyMs,
      rollingRequests: stats.rollingRequests,
      rollingErrors: stats.rollingErrors,
      errorRate: stats.errorRate,
      totalRequests: stats.totalRequests,
      totalSuccesses: stats.totalSuccesses,
      totalFailures: stats.totalFailures,
      rateLimitHits: stats.rateLimitHits,
      activeConcurrency: stats.activeConcurrency,
      cooldownUntil: stats.cooldownUntil,
      cooldownRemainingSec: stats.cooldownRemainingSec,
      lastSuccessAt: stats.lastSuccessAt,
      lastFailureAt: stats.lastFailureAt,
      lastHttpStatus: stats.lastHttpStatus,
      lastError: stats.lastError,
      defaultModel: override?.defaultModel || p.defaultModel,
      availableModels: Array.from(new Set([override?.defaultModel || p.defaultModel, ...p.fallbackModels])),
      capabilities: p.capabilities,
      isBuiltIn: p.isBuiltIn,
      priorityIndex: prioMap.get(p.id) ?? 999,
    });
  }

  providers.sort((a, b) => a.priorityIndex - b.priorityIndex);
  const failoverLogs = getRecentFailoverLogs(60);

  return {
    config,
    providers,
    customProviders: customs.map(({ apiKeyEncrypted: _omit, ...rest }) => rest),
    failoverLogs,
    summary: {
      totalProviders: providers.length,
      configuredProviders: providers.filter((p) => p.configured).length,
      healthyProviders,
      degradedOrCooldown,
      openCircuits,
      totalRequests,
      totalFailovers: failoverLogs.length,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : 0,
    },
  };
}

export { resetProviderHealth };
