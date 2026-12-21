import net from 'node:net';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { managedApiKeys, usageLogs } from '../../db/schema.ts';
import {
  decryptApiKey,
  classifyGeminiError,
  getApiKeyControls,
} from '../gemini/apiKeyManager.ts';
import { runWithGeminiFailover } from '../gemini/serverClient.ts';
import type {
  MultiAgentProviderId,
  ProviderAvailabilityInfo,
} from '../../types/multiAgent.ts';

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

async function lookupManagedProviderKey(
  provider: 'OPENROUTER' | 'OPENAI_COMPAT'
): Promise<{ key: string; modelOverride?: string | null } | null> {
  try {
    const rows = await db
      .select({
        keyEncrypted: managedApiKeys.keyEncrypted,
        modelOverride: managedApiKeys.modelOverride,
      })
      .from(managedApiKeys)
      .where(and(eq(managedApiKeys.provider, provider), eq(managedApiKeys.isActive, true)))
      .orderBy(asc(managedApiKeys.priority))
      .limit(1);
    if (!rows[0]) return null;
    const key = decryptApiKey(rows[0].keyEncrypted).trim();
    if (!key) return null;
    return { key, modelOverride: rows[0].modelOverride };
  } catch {
    return null;
  }
}

export async function getMultiAgentProviderAvailability(): Promise<ProviderAvailabilityInfo[]> {
  const controls = await getApiKeyControls().catch(() => ({
    openRouterEnabled: false,
    openAiCompatEnabled: false,
  }));
  const openRouterEnabled = controls.openRouterEnabled === true;
  const openAiCompatEnabled = controls.openAiCompatEnabled === true;

  const envGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const managedGemini = envGemini
    ? null
    : await db
        .select({ id: managedApiKeys.id })
        .from(managedApiKeys)
        .where(and(eq(managedApiKeys.provider, 'GEMINI'), eq(managedApiKeys.isActive, true)))
        .limit(1)
        .catch(() => []);

  const envOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const managedOpenRouter =
    !openRouterEnabled || envOpenRouter ? null : await lookupManagedProviderKey('OPENROUTER');
  const openRouterHasKey = envOpenRouter || Boolean(managedOpenRouter);

  const envCompatUrl = process.env.OPENAI_COMPAT_BASE_URL?.trim() || '';
  const validCompatUrl = envCompatUrl ? validateExternalProviderBaseUrl(envCompatUrl) : null;
  const envCompatKey = Boolean(process.env.OPENAI_COMPAT_API_KEY?.trim() && validCompatUrl);
  const managedCompat =
    !openAiCompatEnabled || envCompatKey || !validCompatUrl
      ? null
      : await lookupManagedProviderKey('OPENAI_COMPAT');
  const compatHasKey = envCompatKey || Boolean(managedCompat && validCompatUrl);

  return [
    {
      id: 'gemini',
      label: 'Gemini API (Interactions)',
      configured: envGemini || Boolean(managedGemini && managedGemini.length > 0),
      source: envGemini ? 'env' : managedGemini && managedGemini.length > 0 ? 'managed_key' : 'unavailable',
      supportedModels: [...SAFE_GEMINI_MODELS],
      note: 'Primary default provider via server-side Gemini failover pool.',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      configured: openRouterEnabled && openRouterHasKey,
      source: !openRouterEnabled
        ? 'unavailable'
        : envOpenRouter
          ? 'env'
          : managedOpenRouter
            ? 'managed_key'
            : 'unavailable',
      supportedModels: [
        process.env.OPENROUTER_DEFAULT_MODEL?.trim() || 'google/gemini-2.5-flash',
        'anthropic/claude-3.5-sonnet',
        'openai/o3-mini',
        'perplexity/sonar',
      ],
      note: !openRouterEnabled
        ? 'Disabled by Admin (using Gemini API). Enable anytime in Admin Panel → API Keys & AI.'
        : openRouterHasKey
          ? 'Enabled by Admin for multi-model routing and failover.'
          : 'Enabled in Admin, but OPENROUTER_API_KEY is not configured yet.',
    },
    {
      id: 'openai_compatible',
      label: 'OpenAI-Compatible Endpoint',
      configured: openAiCompatEnabled && compatHasKey,
      source: !openAiCompatEnabled
        ? 'unavailable'
        : envCompatKey
          ? 'env'
          : managedCompat && validCompatUrl
            ? 'managed_key'
            : 'unavailable',
      supportedModels: [
        process.env.OPENAI_COMPAT_DEFAULT_MODEL?.trim() || 'gpt-4o-mini',
      ],
      note: !openAiCompatEnabled
        ? 'Disabled by Admin (using Gemini API). Enable anytime in Admin Panel → API Keys & AI.'
        : compatHasKey
          ? 'HTTPS custom OpenAI-compatible endpoint active.'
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

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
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

/**
 * Executes a completion with multi-provider failover, exponential backoff retries,
 * rate-limit awareness, timeout protection, and AbortSignal cancellation.
 */
export async function executeProviderCompletion(
  req: ProviderCompletionRequest
): Promise<ProviderCompletionResult> {
  const timeoutMs = req.timeoutMs ?? 45_000;
  const maxRetries = Math.max(0, Math.min(4, req.maxRetries ?? 2));
  const controls = await getApiKeyControls().catch(() => ({
    openRouterEnabled: false,
    openAiCompatEnabled: false,
  }));
  const allowOpenRouter = controls.openRouterEnabled === true;
  const allowOpenAiCompat = controls.openAiCompatEnabled === true;

  const preferred = req.preferredProvider || 'gemini';
  const rawOrder: MultiAgentProviderId[] = Array.from(
    new Set([preferred, 'gemini', 'openrouter', 'openai_compatible'])
  );
  // Strictly honor Admin Panel toggles: when OpenRouter / OpenAI-Compat are OFF, stay 100% on Gemini API
  const providersOrder = rawOrder.filter((p) => {
    if (p === 'openrouter') return allowOpenRouter;
    if (p === 'openai_compatible') return allowOpenAiCompat;
    return true;
  });

  let lastError: unknown = null;
  let totalAttempts = 0;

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
            if (classified.category === 'AUTH_INVALID') {
              break; // try next provider
            }
            const retryable =
              classified.category === 'RATE_LIMIT' ||
              classified.category === 'TRANSIENT' ||
              classified.category === 'QUOTA_EXHAUSTED';
            if (!retryable || retry === maxRetries) {
              break;
            }
            const backoffMs =
              Math.min(6000, 450 * Math.pow(2, retry)) + Math.floor(Math.random() * 200);
            await abortableSleep(backoffMs, req.signal);
          }
        }
      }
    } else if (provider === 'openrouter') {
      const envKey = process.env.OPENROUTER_API_KEY?.trim() || '';
      const managed = envKey ? null : await lookupManagedProviderKey('OPENROUTER');
      const apiKey = envKey || managed?.key || '';
      if (!apiKey) continue;

      const model =
        (req.preferredProvider === 'openrouter' && req.preferredModel) ||
        managed?.modelOverride ||
        process.env.OPENROUTER_DEFAULT_MODEL?.trim() ||
        'google/gemini-2.5-flash';

      for (let retry = 0; retry <= maxRetries; retry++) {
        totalAttempts += 1;
        try {
          const res = await callOpenAiCompatibleChat({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey,
            model,
            provider: 'openrouter',
            systemInstruction: req.systemInstruction,
            userPrompt: req.userPrompt,
            jsonMode: req.jsonMode,
            extraHeaders: {
              'HTTP-Referer': process.env.APP_URL || 'https://faiza-ai.local',
              'X-Title': 'FAIZA AI Multi-Agent Engine',
            },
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
          recordUsageSafely(
            req.userId,
            model,
            req.agentId,
            'ERROR',
            0,
            err instanceof Error ? err.message : String(err)
          );
          if (err instanceof ProviderRateLimitError && retry < maxRetries) {
            await abortableSleep(err.retryAfterMs, req.signal);
            continue;
          }
          const status = (err as { status?: number })?.status;
          if ((status === 500 || status === 502 || status === 503) && retry < maxRetries) {
            await abortableSleep(500 * Math.pow(2, retry), req.signal);
            continue;
          }
          break;
        }
      }
    } else if (provider === 'openai_compatible') {
      const rawBase = process.env.OPENAI_COMPAT_BASE_URL?.trim() || '';
      const safeBase = rawBase ? validateExternalProviderBaseUrl(rawBase) : null;
      if (!safeBase) continue;
      const envKey = process.env.OPENAI_COMPAT_API_KEY?.trim() || '';
      const managed = envKey ? null : await lookupManagedProviderKey('OPENAI_COMPAT');
      const apiKey = envKey || managed?.key || '';
      if (!apiKey) continue;

      const model =
        (req.preferredProvider === 'openai_compatible' && req.preferredModel) ||
        managed?.modelOverride ||
        process.env.OPENAI_COMPAT_DEFAULT_MODEL?.trim() ||
        'gpt-4o-mini';

      for (let retry = 0; retry <= maxRetries; retry++) {
        totalAttempts += 1;
        try {
          const res = await callOpenAiCompatibleChat({
            url: `${safeBase}/chat/completions`,
            apiKey,
            model,
            provider: 'openai_compatible',
            systemInstruction: req.systemInstruction,
            userPrompt: req.userPrompt,
            jsonMode: req.jsonMode,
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
          recordUsageSafely(
            req.userId,
            model,
            req.agentId,
            'ERROR',
            0,
            err instanceof Error ? err.message : String(err)
          );
          if (err instanceof ProviderRateLimitError && retry < maxRetries) {
            await abortableSleep(err.retryAfterMs, req.signal);
            continue;
          }
          break;
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('No configured AI provider was able to complete the agent request.');
}
