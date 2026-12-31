import net from 'node:net';
import { db } from '../../db/index.ts';
import { usageLogs } from '../../db/schema.ts';
import {
  classifyGeminiError,
  getApiKeyControls,
  isProviderControlEnabled,
  listActiveProviderKeys,
  recordFailoverEvent,
  recordManagedKeyUsage,
} from '../gemini/apiKeyManager.ts';
import {
  getDecryptedVaultSecretSync,
  getEffectiveAppUrlSync,
  getEffectiveBaseUrlSync,
  getEffectiveDefaultModelSync,
  loadRuntimeSecretsMap,
} from '../admin/runtimeSecretsVault.ts';
import { runWithGeminiFailover } from '../gemini/serverClient.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { ApiKeyHealthStatus, ApiKeyProvider } from '../../types/faiza.ts';
import type {
  MultiAgentProviderId,
  ProviderAvailabilityInfo,
} from '../../types/multiAgent.ts';
import type { UniversalProviderId } from '../../types/aiOrchestrator.ts';
import { executeOrchestratedCompletion } from '../aiOrchestrator/orchestrator.ts';

export interface ProviderCompletionRequest {
  userId?: number | null;
  agentId: string;
  taskId: string;
  preferredProvider?: MultiAgentProviderId;
  preferredModel?: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}

export interface ProviderCompletionResult {
  text: string;
  provider: MultiAgentProviderId;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  attempts: number;
}

export class ProviderRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterMs: number;
  constructor(message: string, retryAfterMs = 1500) {
    super(message);
    this.name = 'ProviderRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

// Conservative published-rate approximations (USD per 1M tokens) strictly for budget tracking.
const MODEL_COST_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-helium': { input: 0.15, output: 0.6 },
  'gemini-4-hydrogen': { input: 0.3, output: 1.2 },
  'google/gemini-2.5-flash': { input: 0.15, output: 0.6 },
  'anthropic/claude-3.5-sonnet': { input: 3.0, output: 15.0 },
  'openai/o3-mini': { input: 1.1, output: 4.4 },
  'perplexity/sonar': { input: 1.0, output: 1.0 },
  'arena-auto': { input: 0.5, output: 1.5 },
  'llama-3.3-70b-versatile': { input: 0.59, output: 0.79 },
  'grok-3-mini': { input: 0.3, output: 0.5 },
};

const SAFE_GEMINI_MODELS = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

export function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const rate = MODEL_COST_PER_1M[model] || { input: 0.3, output: 1.2 };
  const cost = (promptTokens * rate.input + completionTokens * rate.output) / 1_000_000;
  return Number(cost.toFixed(6));
}

/**
 * Blocks loopback, link-local, and private network addresses to prevent SSRF
 * on configurable OpenAI-compatible provider base URLs.
 */
export function validateExternalProviderBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    const ipType = net.isIP(host);
    if (ipType === 4 && (host.startsWith('0.') || host.startsWith('127.'))) return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

async function countActiveProviderKeys(provider: ApiKeyProvider): Promise<number> {
  const keys = await listActiveProviderKeys(provider);
  return keys.length;
}

export async function getMultiAgentProviderAvailability(): Promise<ProviderAvailabilityInfo[]> {
  await loadRuntimeSecretsMap().catch(() => ({}));
  const controls = await getApiKeyControls().catch(() => null);

  const geminiEnabled = isProviderControlEnabled('GEMINI', controls);
  const arenaEnabled = isProviderControlEnabled('ARENA', controls);
  const groqEnabled = isProviderControlEnabled('GROQ', controls);
  const xaiEnabled = isProviderControlEnabled('XAI', controls);
  const openRouterEnabled = isProviderControlEnabled('OPENROUTER', controls);
  const openAiCompatEnabled = isProviderControlEnabled('OPENAI_COMPAT', controls);

  const [
    managedGeminiCount,
    managedArenaCount,
    managedGroqCount,
    managedXaiCount,
    managedOpenRouterCount,
    managedCompatCount,
  ] = await Promise.all([
    countActiveProviderKeys('GEMINI'),
    countActiveProviderKeys('ARENA'),
    countActiveProviderKeys('GROQ'),
    countActiveProviderKeys('XAI'),
    countActiveProviderKeys('OPENROUTER'),
    countActiveProviderKeys('OPENAI_COMPAT'),
  ]);

  const envGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const envArena = Boolean(process.env.ARENA_API_KEY?.trim());
  const envGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const envXai = Boolean(process.env.XAI_API_KEY?.trim());
  const envOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  const compatBaseUrl = getEffectiveBaseUrlSync('OPENAI_COMPAT', '');
  const validCompatUrl = compatBaseUrl ? validateExternalProviderBaseUrl(compatBaseUrl) : null;
  const envCompatKey = Boolean(process.env.OPENAI_COMPAT_API_KEY?.trim() && validCompatUrl);
  const compatHasKey = envCompatKey || (managedCompatCount > 0 && Boolean(validCompatUrl));

  return [
    {
      id: 'gemini',
      label: 'Gemini API (Interactions)',
      configured: geminiEnabled && (envGemini || managedGeminiCount > 0),
      source: !geminiEnabled ? 'unavailable' : managedGeminiCount > 0 ? 'managed_key' : envGemini ? 'env' : 'unavailable',
      supportedModels: [...SAFE_GEMINI_MODELS],
      note: !geminiEnabled
        ? 'Disabled by Admin. Enable anytime in Pro Admin Panel → API & Secrets.'
        : `Primary default provider (${managedGeminiCount} managed key${managedGeminiCount === 1 ? '' : 's'}${envGemini ? ' + .env fallback' : ''}).`,
    },
    {
      id: 'arena',
      label: 'Arena.ai API',
      configured: arenaEnabled && (managedArenaCount > 0 || envArena),
      source: !arenaEnabled
        ? 'unavailable'
        : managedArenaCount > 0
          ? 'managed_key'
          : envArena
            ? 'env'
            : 'unavailable',
      supportedModels: [
        getEffectiveDefaultModelSync('ARENA', 'arena-auto'),
      ],
      note: !arenaEnabled
        ? 'Disabled by Admin. Enable anytime in Pro Admin Panel → API & Secrets.'
        : managedArenaCount > 0 || envArena
          ? `Active via https://api.arena.ai/v1 (${managedArenaCount} managed key${managedArenaCount === 1 ? '' : 's'}${envArena ? ' + .env' : ''}).`
          : 'Enabled in Admin, but no Arena.ai API key is configured yet.',
    },
    {
      id: 'groq',
      label: 'Groq Cloud API',
      configured: groqEnabled && (managedGroqCount > 0 || envGroq),
      source: !groqEnabled
        ? 'unavailable'
        : managedGroqCount > 0
          ? 'managed_key'
          : envGroq
            ? 'env'
            : 'unavailable',
      supportedModels: [
        getEffectiveDefaultModelSync('GROQ', 'llama-3.3-70b-versatile'),
        'llama-3.1-8b-instant',
      ],
      note: !groqEnabled
        ? 'Disabled by Admin. Enable anytime in Pro Admin Panel → API & Secrets.'
        : managedGroqCount > 0 || envGroq
          ? `Active via Groq OpenAI-compatible endpoint (${managedGroqCount} managed key${managedGroqCount === 1 ? '' : 's'}${envGroq ? ' + .env' : ''}).`
          : 'Enabled in Admin, but no Groq API key is configured yet.',
    },
    {
      id: 'xai',
      label: 'xAI (Grok) API',
      configured: xaiEnabled && (managedXaiCount > 0 || envXai),
      source: !xaiEnabled
        ? 'unavailable'
        : managedXaiCount > 0
          ? 'managed_key'
          : envXai
            ? 'env'
            : 'unavailable',
      supportedModels: [
        getEffectiveDefaultModelSync('XAI', 'grok-3-mini'),
        'grok-3',
      ],
      note: !xaiEnabled
        ? 'Disabled by Admin. Enable anytime in Pro Admin Panel → API & Secrets.'
        : managedXaiCount > 0 || envXai
          ? `Active via https://api.x.ai/v1 (${managedXaiCount} managed key${managedXaiCount === 1 ? '' : 's'}${envXai ? ' + .env' : ''}).`
          : 'Enabled in Admin, but no xAI (Grok) API key is configured yet.',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      configured: openRouterEnabled && (managedOpenRouterCount > 0 || envOpenRouter),
      source: !openRouterEnabled
        ? 'unavailable'
        : managedOpenRouterCount > 0
          ? 'managed_key'
          : envOpenRouter
            ? 'env'
            : 'unavailable',
      supportedModels: [
        getEffectiveDefaultModelSync('OPENROUTER', 'google/gemini-2.5-flash'),
        'anthropic/claude-3.5-sonnet',
        'openai/o3-mini',
        'perplexity/sonar',
      ],
      note: !openRouterEnabled
        ? 'Disabled by Admin (using Gemini API). Enable anytime in Pro Admin Panel → API & Secrets.'
        : managedOpenRouterCount > 0 || envOpenRouter
          ? `Enabled by Admin (${managedOpenRouterCount} managed key${managedOpenRouterCount === 1 ? '' : 's'}${envOpenRouter ? ' + .env' : ''}).`
          : 'Enabled in Admin, but no OPENROUTER_API_KEY is configured yet.',
    },
    {
      id: 'openai_compatible',
      label: 'OpenAI-Compatible Endpoint',
      configured: openAiCompatEnabled && compatHasKey,
      source: !openAiCompatEnabled
        ? 'unavailable'
        : managedCompatCount > 0 && validCompatUrl
          ? 'managed_key'
          : envCompatKey
            ? 'env'
            : 'unavailable',
      supportedModels: [
        getEffectiveDefaultModelSync('OPENAI_COMPAT', 'gpt-4o-mini'),
      ],
      note: !openAiCompatEnabled
        ? 'Disabled by Admin (using Gemini API). Enable anytime in Pro Admin Panel → API & Secrets.'
        : compatHasKey
          ? `HTTPS custom OpenAI-compatible endpoint active (${managedCompatCount} managed key${managedCompatCount === 1 ? '' : 's'}).`
          : 'Enabled in Admin, but HTTPS OPENAI_COMPAT_BASE_URL / OPENAI_COMPAT_API_KEY are missing.',
    },
  ];
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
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

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Operation cancelled.', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Agent provider call timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Operation cancelled.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (res) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

async function callOpenAiCompatibleChat(params: {
  url: string;
  apiKey: string;
  model: string;
  provider: MultiAgentProviderId;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  extraHeaders?: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<ProviderCompletionResult> {
  const started = Date.now();
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  params.signal?.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  try {
    const body: Record<string, unknown> = {
      model: params.model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    };
    if (params.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(params.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
        ...(params.extraHeaders || {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (res.status === 429) {
      const retryAfterSec = Number(res.headers.get('retry-after'));
      const retryAfterMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(10_000, retryAfterSec * 1000)
          : 1500;
      throw new ProviderRateLimitError(`${params.provider} rate limit (429)`, retryAfterMs);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const err = new Error(`${params.provider} HTTP ${res.status}: ${errText.slice(0, 200)}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }

    const data = await safeParseJsonResponse<{
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    }>(res, `${params.provider} API`);
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    const promptTokens =
      data.usage?.prompt_tokens ?? estimateTokensFromText(params.systemInstruction + params.userPrompt);
    const completionTokens = data.usage?.completion_tokens ?? estimateTokensFromText(text);
    const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;
    return {
      text,
      provider: params.provider,
      model: params.model,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd: estimateCostUsd(params.model, promptTokens, completionTokens),
      latencyMs: Date.now() - started,
      attempts: 1,
    };
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener('abort', onParentAbort);
  }
}

async function callGeminiInteractions(params: {
  userId?: number | null;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<ProviderCompletionResult> {
  const started = Date.now();
  const interaction = await withTimeout(
    runWithGeminiFailover(
      params.userId ?? null,
      async ({ ai }) => {
        const requestedLevel =
          params.thinkingLevel ||
          (params.model === 'gemini-3.5-flash-lite' ? 'minimal' : 'low');
        const safeLevel =
          params.model === 'gemini-4-hydrogen' && requestedLevel === 'minimal'
            ? 'low'
            : requestedLevel;
        return ai.interactions.create({
          model: params.model,
          input: params.userPrompt,
          system_instruction: params.systemInstruction,
          generation_config: {
            thinking_level: safeLevel,
          },
          ...(params.jsonMode
            ? { response_format: { type: 'text' as const, mime_type: 'application/json' as const } }
            : {}),
          store: false,
        });
      },
      { endpoint: 'multi_agent', model: params.model }
    ),
    params.timeoutMs,
    params.signal
  );

  const text = (interaction.output_text ?? '').trim();
  const promptTokens = estimateTokensFromText(params.systemInstruction + params.userPrompt);
  const completionTokens = estimateTokensFromText(text);
  const totalTokens = promptTokens + completionTokens;

  return {
    text,
    provider: 'gemini',
    model: params.model,
    promptTokens,
    completionTokens,
    totalTokens,
    estimatedCostUsd: estimateCostUsd(params.model, promptTokens, completionTokens),
    latencyMs: Date.now() - started,
    attempts: 1,
  };
}

function recordUsageSafely(
  userId: number | null | undefined,
  model: string,
  agentId: string,
  status: 'SUCCESS' | 'ERROR',
  latencyMs: number,
  errorMessage?: string | null
) {
  try {
    void db
      .insert(usageLogs)
      .values({
        userId: userId ?? null,
        model,
        endpoint: `multi_agent:${agentId}`,
        status,
        latencyMs: Math.max(0, Math.round(latencyMs)),
        errorMessage: errorMessage ? errorMessage.slice(0, 300) : null,
      })
      .catch(() => {});
  } catch {
    // ignore usage logging failures in test/offline mode
  }
}

interface PoolKeyItem {
  id?: string;
  label: string;
  source: 'MANAGED' | 'ENV';
  apiKey: string;
  modelOverride?: string | null;
}

async function resolveProviderKeyPool(
  provider: ApiKeyProvider,
  envKeyRaw: string | undefined,
  useEnvFallback: boolean,
  preferManagedFirst: boolean
): Promise<PoolKeyItem[]> {
  const managed = await listActiveProviderKeys(provider);
  const managedItems: PoolKeyItem[] = managed.map((m) => ({
    id: m.id,
    label: m.label,
    source: 'MANAGED',
    apiKey: m.apiKey,
    modelOverride: m.modelOverride,
  }));

  const envKey = envKeyRaw?.trim() || '';
  const envItem: PoolKeyItem | null =
    envKey && (useEnvFallback || managedItems.length === 0)
      ? { label: `.env ${provider}_API_KEY`, source: 'ENV', apiKey: envKey }
      : null;

  if (!envItem) return managedItems;
  return preferManagedFirst ? [...managedItems, envItem] : [envItem, ...managedItems];
}

async function executeOpenAiCompatKeyPool(params: {
  provider: MultiAgentProviderId;
  keyProvider: ApiKeyProvider;
  url: string;
  defaultModel: string;
  envKeyRaw: string | undefined;
  extraHeaders?: Record<string, string>;
  req: ProviderCompletionRequest;
  timeoutMs: number;
  maxRetries: number;
  cooldownSeconds: number;
  useEnvFallback: boolean;
  preferManagedFirst: boolean;
  onAttempt: () => number;
}): Promise<{ result?: ProviderCompletionResult; lastError?: unknown }> {
  const keys = await resolveProviderKeyPool(
    params.keyProvider,
    params.envKeyRaw,
    params.useEnvFallback,
    params.preferManagedFirst
  );
  if (keys.length === 0) return {};

  let lastError: unknown = null;

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx += 1) {
    const candidate = keys[keyIdx];
    const nextCandidate = keys[keyIdx + 1];
    const model =
      (params.req.preferredProvider === params.provider && params.req.preferredModel) ||
      candidate.modelOverride ||
      params.defaultModel;

    for (let retry = 0; retry <= params.maxRetries; retry += 1) {
      if (params.req.signal?.aborted) {
        throw new DOMException('Operation cancelled.', 'AbortError');
      }
      const attempts = params.onAttempt();
      try {
        const res = await callOpenAiCompatibleChat({
          url: params.url,
          apiKey: candidate.apiKey,
          model,
          provider: params.provider,
          systemInstruction: params.req.systemInstruction,
          userPrompt: params.req.userPrompt,
          jsonMode: params.req.jsonMode,
          extraHeaders: params.extraHeaders,
          timeoutMs: params.timeoutMs,
          signal: params.req.signal,
        });
        recordUsageSafely(params.req.userId, model, params.req.agentId, 'SUCCESS', res.latencyMs, null);
        void recordManagedKeyUsage(candidate.id, candidate.source, true, null, {
          latencyMs: res.latencyMs,
          httpStatus: 200,
        });
        return { result: { ...res, attempts } };
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || params.req.signal?.aborted) {
          throw new DOMException('Operation cancelled.', 'AbortError');
        }
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isRateLimit = err instanceof ProviderRateLimitError;
        const status = isRateLimit ? 429 : (err as { status?: number })?.status ?? null;
        const isAuthError = status === 401 || status === 403;
        const isQuotaMsg = /quota|insufficient_quota|billing|credit|exceeded/i.test(msg);
        const isServerError = status === 500 || status === 502 || status === 503 || status === 504;

        recordUsageSafely(params.req.userId, model, params.req.agentId, 'ERROR', 0, msg);

        const nextHealth: ApiKeyHealthStatus | null = isAuthError
          ? 'INVALID'
          : isRateLimit || isQuotaMsg
            ? 'RATE_LIMITED'
            : isServerError
              ? 'COOLDOWN'
              : null;

        void recordManagedKeyUsage(candidate.id, candidate.source, false, msg, {
          httpStatus: status,
          nextHealthStatus: nextHealth,
          cooldownSeconds: params.cooldownSeconds,
        });

        // If another key exists in this provider pool and current key is rate-limited, auth-failed, or quota-exhausted, switch immediately!
        const shouldSwitchKey = Boolean(nextCandidate) && (isAuthError || isRateLimit || isQuotaMsg);
        if (shouldSwitchKey) {
          void recordFailoverEvent({
            userId: params.req.userId ?? null,
            fromKeyId: candidate.id ?? null,
            fromKeyLabel: candidate.label,
            toKeyId: nextCandidate?.id ?? null,
            toKeyLabel: nextCandidate?.label ?? 'next-provider',
            model,
            endpoint: `multi_agent:${params.req.agentId}`,
            httpStatus: status,
            reason: `${params.provider} key switch (${msg.slice(0, 120)})`,
          });
          break;
        }

        if (isRateLimit && retry < params.maxRetries) {
          await abortableSleep((err as ProviderRateLimitError).retryAfterMs, params.req.signal);
          continue;
        }
        if (isServerError && retry < params.maxRetries) {
          await abortableSleep(500 * Math.pow(2, retry), params.req.signal);
          continue;
        }

        if (nextCandidate || isAuthError || isRateLimit || isQuotaMsg || isServerError) {
          void recordFailoverEvent({
            userId: params.req.userId ?? null,
            fromKeyId: candidate.id ?? null,
            fromKeyLabel: candidate.label,
            toKeyId: nextCandidate?.id ?? null,
            toKeyLabel: nextCandidate?.label ?? 'next-provider',
            model,
            endpoint: `multi_agent:${params.req.agentId}`,
            httpStatus: status,
            reason: `${params.provider} failover (${msg.slice(0, 120)})`,
          });
        }
        break;
      }
    }
  }

  return { lastError };
}

/**
 * Executes a completion with multi-provider failover, multi-key rotation,
 * exponential backoff retries, rate-limit awareness, timeout protection,
 * and AbortSignal cancellation via the centralized FAIZA Universal AI Orchestrator.
 */
export async function executeProviderCompletion(
  req: ProviderCompletionRequest
): Promise<ProviderCompletionResult> {
  // Primary path: centralized Universal AI Orchestration Engine
  // (Gemini -> DeepSeek -> FreeModel -> OpenRouter -> OpenAI -> Claude -> Grok -> Groq -> Together -> Cerebras -> Arena -> Custom)
  try {
    const orchRes = await executeOrchestratedCompletion({
      userId: req.userId,
      module: req.agentId || 'multi_agent',
      taskId: req.taskId,
      preferredProvider: req.preferredProvider as UniversalProviderId | undefined,
      preferredModel: req.preferredModel,
      systemInstruction: req.systemInstruction,
      messages: [{ role: 'user', content: req.userPrompt }],
      jsonMode: req.jsonMode,
      thinkingLevel: req.thinkingLevel,
      timeoutMs: req.timeoutMs,
      maxRetries: req.maxRetries,
      signal: req.signal,
    });
    const providerMap: Record<string, MultiAgentProviderId> = {
      gemini: 'gemini',
      arena: 'arena',
      groq: 'groq',
      xai: 'xai',
      openrouter: 'openrouter',
    };
    const mappedProvider: MultiAgentProviderId = providerMap[orchRes.provider] || 'openai_compatible';
    return {
      text: orchRes.text,
      provider: mappedProvider,
      model: `${orchRes.provider}:${orchRes.model}`,
      promptTokens: orchRes.promptTokens,
      completionTokens: orchRes.completionTokens,
      totalTokens: orchRes.totalTokens,
      estimatedCostUsd: orchRes.estimatedCostUsd,
      latencyMs: orchRes.latencyMs,
      attempts: orchRes.attempts,
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
      throw err;
    }
    // Fall through to legacy key-pool runner strictly as an extra safety net
  }

  const timeoutMs = req.timeoutMs ?? 45_000;
  const maxRetries = Math.max(0, Math.min(4, req.maxRetries ?? 2));
  const controls = await getApiKeyControls().catch(() => ({
    arenaEnabled: false,
    groqEnabled: false,
    xaiEnabled: false,
    openRouterEnabled: false,
    openAiCompatEnabled: false,
    useEnvFallback: true,
    preferManagedKeysFirst: true,
    cooldownSeconds: 60,
  }));

  const allowArena = controls.arenaEnabled === true;
  const allowGroq = controls.groqEnabled === true;
  const allowXai = controls.xaiEnabled === true;
  const allowOpenRouter = controls.openRouterEnabled === true;
  const allowOpenAiCompat = controls.openAiCompatEnabled === true;
  const useEnvFallback = controls.useEnvFallback !== false;
  const preferManagedFirst = controls.preferManagedKeysFirst !== false;
  const cooldownSeconds = Math.max(5, Number(controls.cooldownSeconds) || 60);

  const preferred = req.preferredProvider || 'gemini';
  const rawOrder: MultiAgentProviderId[] = Array.from(
    new Set([preferred, 'gemini', 'arena', 'groq', 'xai', 'openrouter', 'openai_compatible'])
  );

  // Strictly honor Admin Panel provider toggles
  const providersOrder = rawOrder.filter((p) => {
    if (p === 'arena') return allowArena;
    if (p === 'groq') return allowGroq;
    if (p === 'xai') return allowXai;
    if (p === 'openrouter') return allowOpenRouter;
    if (p === 'openai_compatible') return allowOpenAiCompat;
    return true;
  });

  let lastError: unknown = null;
  let totalAttempts = 0;
  const nextAttempt = () => {
    totalAttempts += 1;
    return totalAttempts;
  };

  for (const provider of providersOrder) {
    if (req.signal?.aborted) {
      throw new DOMException('Operation cancelled.', 'AbortError');
    }

    if (provider === 'gemini') {
      const primaryModel =
        req.preferredModel && (SAFE_GEMINI_MODELS as readonly string[]).includes(req.preferredModel)
          ? req.preferredModel
          : 'gemini-helium';
      const fallbackModels = Array.from(new Set([primaryModel, ...SAFE_GEMINI_MODELS]));

      for (const model of fallbackModels) {
        for (let retry = 0; retry <= maxRetries; retry++) {
          if (req.signal?.aborted) {
            throw new DOMException('Operation cancelled.', 'AbortError');
          }
          totalAttempts += 1;
          try {
            const res = await callGeminiInteractions({
              userId: req.userId,
              model,
              systemInstruction: req.systemInstruction,
              userPrompt: req.userPrompt,
              jsonMode: req.jsonMode,
              thinkingLevel: req.thinkingLevel,
              timeoutMs,
              signal: req.signal,
            });
            recordUsageSafely(req.userId, model, req.agentId, 'SUCCESS', res.latencyMs, null);
            return { ...res, attempts: totalAttempts };
          } catch (err) {
            if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
              throw new DOMException('Operation cancelled.', 'AbortError');
            }
            lastError = err;
            const classified = classifyGeminiError(err);
            recordUsageSafely(req.userId, model, req.agentId, 'ERROR', 0, classified.message);

            if (classified.category === 'NOT_FOUND') {
              break; // move to next model
            }
            if (classified.category === 'AUTH_INVALID' || classified.category === 'QUOTA_EXHAUSTED') {
              break; // try next model/provider immediately instead of wasting quota retries
            }
            const retryable =
              classified.category === 'RATE_LIMIT' ||
              classified.category === 'TRANSIENT';
            if (!retryable || retry === maxRetries) {
              break;
            }
            const backoffMs =
              Math.min(6000, 450 * Math.pow(2, retry)) + Math.floor(Math.random() * 200);
            await abortableSleep(backoffMs, req.signal);
          }
        }
      }
    } else if (provider === 'arena') {
      const outcome = await executeOpenAiCompatKeyPool({
        provider: 'arena',
        keyProvider: 'ARENA',
        url: 'https://api.arena.ai/v1/chat/completions',
        defaultModel: getEffectiveDefaultModelSync('ARENA', 'arena-auto'),
        envKeyRaw: process.env.ARENA_API_KEY,
        req,
        timeoutMs,
        maxRetries,
        cooldownSeconds,
        useEnvFallback,
        preferManagedFirst,
        onAttempt: nextAttempt,
      });
      if (outcome.result) return outcome.result;
      if (outcome.lastError) lastError = outcome.lastError;
    } else if (provider === 'groq') {
      const outcome = await executeOpenAiCompatKeyPool({
        provider: 'groq',
        keyProvider: 'GROQ',
        url: `${getEffectiveBaseUrlSync('GROQ', 'https://api.groq.com/openai/v1')}/chat/completions`,
        defaultModel: getEffectiveDefaultModelSync('GROQ', 'llama-3.3-70b-versatile'),
        envKeyRaw: process.env.GROQ_API_KEY,
        req,
        timeoutMs,
        maxRetries,
        cooldownSeconds,
        useEnvFallback,
        preferManagedFirst,
        onAttempt: nextAttempt,
      });
      if (outcome.result) return outcome.result;
      if (outcome.lastError) lastError = outcome.lastError;
    } else if (provider === 'xai') {
      const outcome = await executeOpenAiCompatKeyPool({
        provider: 'xai',
        keyProvider: 'XAI',
        url: 'https://api.x.ai/v1/chat/completions',
        defaultModel: getEffectiveDefaultModelSync('XAI', 'grok-3-mini'),
        envKeyRaw: process.env.XAI_API_KEY,
        req,
        timeoutMs,
        maxRetries,
        cooldownSeconds,
        useEnvFallback,
        preferManagedFirst,
        onAttempt: nextAttempt,
      });
      if (outcome.result) return outcome.result;
      if (outcome.lastError) lastError = outcome.lastError;
    } else if (provider === 'openrouter') {
      const outcome = await executeOpenAiCompatKeyPool({
        provider: 'openrouter',
        keyProvider: 'OPENROUTER',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        defaultModel: getEffectiveDefaultModelSync('OPENROUTER', 'google/gemini-2.5-flash'),
        envKeyRaw: process.env.OPENROUTER_API_KEY,
        extraHeaders: {
          'HTTP-Referer': getEffectiveAppUrlSync('https://faiza-ai.local'),
          'X-Title': 'FAIZA AI Multi-Agent Engine',
        },
        req,
        timeoutMs,
        maxRetries,
        cooldownSeconds,
        useEnvFallback,
        preferManagedFirst,
        onAttempt: nextAttempt,
      });
      if (outcome.result) return outcome.result;
      if (outcome.lastError) lastError = outcome.lastError;
    } else if (provider === 'openai_compatible') {
      const rawBase = getEffectiveBaseUrlSync('OPENAI_COMPAT', '');
      const safeBase = rawBase ? validateExternalProviderBaseUrl(rawBase) : null;
      if (!safeBase) continue;
      const outcome = await executeOpenAiCompatKeyPool({
        provider: 'openai_compatible',
        keyProvider: 'OPENAI_COMPAT',
        url: `${safeBase}/chat/completions`,
        defaultModel: getEffectiveDefaultModelSync('OPENAI_COMPAT', 'gpt-4o-mini'),
        envKeyRaw: process.env.OPENAI_COMPAT_API_KEY,
        req,
        timeoutMs,
        maxRetries,
        cooldownSeconds,
        useEnvFallback,
        preferManagedFirst,
        onAttempt: nextAttempt,
      });
      if (outcome.result) return outcome.result;
      if (outcome.lastError) lastError = outcome.lastError;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('No configured AI provider was able to complete the agent request.');
}
