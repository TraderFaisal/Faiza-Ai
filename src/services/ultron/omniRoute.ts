import { GoogleGenAI } from '@google/genai';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { managedApiKeys, usageLogs } from '../../db/schema.ts';
import {
  classifyGeminiError,
  getApiKeyControls,
  isProviderControlEnabled,
  resolveUnifiedProviderKey,
} from '../gemini/apiKeyManager.ts';
import {
  getDecryptedVaultSecretSync,
  getEffectiveAppUrlSync,
  getEffectiveBaseUrlSync,
  getEffectiveDefaultModelSync,
  loadRuntimeSecretsMap,
} from '../admin/runtimeSecretsVault.ts';
import { runWithGeminiFailover } from '../gemini/serverClient.ts';
import {
  estimateTokensFromText,
  validateExternalProviderBaseUrl,
} from '../multiAgent/providerHub.ts';
import { getUserUltronDecryptedKey } from './store.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import {
  DEFAULT_ULTRON_GEMINI_MODEL,
  DEFAULT_ULTRON_GROQ_MODEL,
  type UltronConcreteProviderId,
  type UltronFallbackProviderId,
  type UltronModeConfig,
  type UltronProviderHealth,
  type UltronProviderId,
  type UltronProviderTestResult,
} from '../../types/ultron.ts';

export const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_OLLAMA_CLOUD_BASE_URL = 'https://ollama.com';

export const ULTRON_GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b',
  'mixtral-8x7b-32768',
] as const;

export const ULTRON_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-helium',
] as const;

export const ULTRON_OPENROUTER_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemini-2.5-flash',
  'deepseek/deepseek-chat-v3-0324:free',
] as const;

export const ULTRON_OLLAMA_MODELS = [
  'llama3.2',
  'qwen2.5:7b',
  'deepseek-r1:8b',
  'gemma3:4b',
] as const;

export interface OmniRouteRequest {
  userId?: number | null;
  config: UltronModeConfig;
  agentId: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
}

export interface OmniRouteResult {
  text: string;
  provider: UltronConcreteProviderId;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  attempts: number;
}

export function resolveGroqDefaultModel(): string {
  return getEffectiveDefaultModelSync('GROQ', DEFAULT_ULTRON_GROQ_MODEL);
}

export function resolveGeminiDefaultModel(): string {
  return process.env.GEMINI_DEFAULT_MODEL?.trim() || getEffectiveDefaultModelSync('GEMINI', DEFAULT_ULTRON_GEMINI_MODEL);
}

/**
 * Validates GROQ_BASE_URL using the existing external HTTPS SSRF guard.
 * Falls back to the official Groq OpenAI-compatible API endpoint when unset.
 */
export function validateGroqBaseUrl(rawUrl?: string | null): string {
  if (rawUrl && rawUrl.trim()) {
    const safe = validateExternalProviderBaseUrl(rawUrl.trim());
    if (safe) return safe;
  }
  return getEffectiveBaseUrlSync('GROQ', DEFAULT_GROQ_BASE_URL);
}

/**
 * Parses HTTP Retry-After header (seconds) safely and caps backoff.
 */
export function parseRetryAfterSeconds(headerValue: string | null | undefined): number | undefined {
  if (!headerValue) return undefined;
  const asNum = Number(headerValue.trim());
  if (Number.isFinite(asNum) && asNum >= 0) {
    return Math.min(60, Math.ceil(asNum));
  }
  const asDate = Date.parse(headerValue);
  if (Number.isFinite(asDate)) {
    const deltaSec = Math.ceil((asDate - Date.now()) / 1000);
    if (deltaSec >= 0) return Math.min(60, deltaSec);
  }
  return undefined;
}

/**
 * Computes deterministic OpenUltron dual-provider routing order.
 * Primary provider runs first, followed strictly by the selected fallback provider
 * (unless fallback is 'none'). Auto mode tries Gemini -> Groq -> OpenRouter -> Ollama.
 */
export function buildOmniRouteOrder(
  preferred: UltronProviderId,
  fallback?: UltronFallbackProviderId
): UltronConcreteProviderId[] {
  if (preferred === 'auto') {
    return ['gemini', 'groq', 'openrouter', 'ollama'];
  }
  if (fallback === 'none') {
    return [preferred];
  }
  if (fallback && fallback !== preferred) {
    return [preferred, fallback];
  }
  const defaultFallback: UltronConcreteProviderId = preferred === 'groq' ? 'gemini' : 'groq';
  return [preferred, defaultFallback];
}

/**
 * Validates Ollama base URLs: allows HTTPS public URLs, or explicit loopback
 * only when running in a local/dev environment where ALLOW_LOCAL_OLLAMA=true.
 */
export function validateOllamaBaseUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const externalSafe = validateExternalProviderBaseUrl(trimmed);
  if (externalSafe) return externalSafe;
  try {
    const parsed = new URL(trimmed);
    const isLoopback =
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '::1';
    if (
      isLoopback &&
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      process.env.ALLOW_LOCAL_OLLAMA === 'true'
    ) {
      return parsed.toString().replace(/\/+$/, '');
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes an Ollama base URL to its OpenAI-compatible chat completions endpoint
 * without duplicating `/v1`.
 */
export function buildOllamaChatUrl(safeBaseUrl: string): string {
  const normalized = safeBaseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '');
  return `${normalized}/v1/chat/completions`;
}

export async function hasActiveManagedGeminiKey(): Promise<boolean> {
  const rows = await db
    .select({ id: managedApiKeys.id })
    .from(managedApiKeys)
    .where(and(eq(managedApiKeys.provider, 'GEMINI'), eq(managedApiKeys.isActive, true)))
    .limit(1)
    .catch(() => []);
  return rows.length > 0;
}

export async function getUltronProviderHealth(userId?: number | null): Promise<UltronProviderHealth[]> {
  await loadRuntimeSecretsMap().catch(() => ({}));
  const controls = await getApiKeyControls().catch(() => null);

  const userGroqKey = await getUserUltronDecryptedKey(userId, 'groq');
  const serverGroqKey = await resolveUnifiedProviderKey('GROQ', 'GROQ_API_KEY');
  const groqConfigured = Boolean(userGroqKey) || Boolean(serverGroqKey);

  const userGeminiKey = await getUserUltronDecryptedKey(userId, 'gemini');
  const envGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const managedGemini =
    envGemini || Boolean(userGeminiKey)
      ? false
      : (await hasActiveManagedGeminiKey()) || Boolean(getDecryptedVaultSecretSync('GEMINI'));
  const geminiConfigured =
    Boolean(userGeminiKey) || (isProviderControlEnabled('GEMINI', controls) && (envGemini || managedGemini));

  const userOpenRouterKey = await getUserUltronDecryptedKey(userId, 'openrouter');
  const serverOpenRouterKey = await resolveUnifiedProviderKey('OPENROUTER', 'OPENROUTER_API_KEY');
  const openRouterConfigured = Boolean(userOpenRouterKey) || Boolean(serverOpenRouterKey);

  const userOllamaUrl = (await getUserUltronDecryptedKey(userId, 'ollama')) || '';
  const serverOllamaApiKey = await resolveUnifiedProviderKey('OLLAMA', 'OLLAMA_API_KEY');
  const serverOllamaUrl = getEffectiveBaseUrlSync('OLLAMA', '');
  const ollamaEnabled = isProviderControlEnabled('OLLAMA', controls);
  const rawOllamaBase =
    userOllamaUrl ||
    (ollamaEnabled ? serverOllamaUrl || (serverOllamaApiKey ? DEFAULT_OLLAMA_CLOUD_BASE_URL : '') : '');
  const validOllamaUrl = validateOllamaBaseUrl(rawOllamaBase);

  return [
    {
      id: 'groq',
      label: 'Groq API',
      configured: groqConfigured,
      source: userGroqKey ? 'user_encrypted' : serverGroqKey ? 'server_env' : 'unavailable',
      defaultModel: resolveGroqDefaultModel(),
      supportedModels: [...ULTRON_GROQ_MODELS],
      note: groqConfigured
        ? `Official Groq endpoint (${validateGroqBaseUrl()}) ready for ultra-fast streaming.`
        : 'Add your Groq API key in OpenUltron Settings or Pro Admin Panel → API & Secrets.',
    },
    {
      id: 'gemini',
      label: 'Google Gemini API',
      configured: geminiConfigured,
      source: userGeminiKey
        ? 'user_encrypted'
        : managedGemini
          ? 'managed_key'
          : envGemini
            ? 'server_env'
            : 'unavailable',
      defaultModel: resolveGeminiDefaultModel(),
      supportedModels: [...ULTRON_GEMINI_MODELS],
      note: userGeminiKey
        ? 'Using your encrypted per-user Gemini API key with official Google Gen AI SDK.'
        : geminiConfigured
          ? 'Using FAIZA server Gemini key pool with official Google Gen AI SDK (streaming supported).'
          : 'Add your Gemini API key in OpenUltron Settings or Pro Admin Panel → API & Secrets.',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter (Optional)',
      configured: openRouterConfigured,
      source: userOpenRouterKey
        ? 'user_encrypted'
        : serverOpenRouterKey
          ? 'server_env'
          : 'unavailable',
      defaultModel: getEffectiveDefaultModelSync('OPENROUTER', ULTRON_OPENROUTER_MODELS[0]),
      supportedModels: [...ULTRON_OPENROUTER_MODELS],
      note: userOpenRouterKey
        ? 'Using your encrypted per-user OpenRouter key.'
        : serverOpenRouterKey
          ? 'Using server-configured OpenRouter key (Admin enabled).'
          : 'Optional backup provider. Enable & configure in Pro Admin Panel → API & Secrets.',
    },
    {
      id: 'ollama',
      label: 'Ollama (Optional HTTPS / Cloud)',
      configured: Boolean(validOllamaUrl),
      source: validOllamaUrl ? (userOllamaUrl ? 'user_encrypted' : 'server_env') : 'unavailable',
      defaultModel: getEffectiveDefaultModelSync('OLLAMA', ULTRON_OLLAMA_MODELS[0]),
      supportedModels: [...ULTRON_OLLAMA_MODELS],
      note: validOllamaUrl
        ? serverOllamaApiKey && !userOllamaUrl && !process.env.OLLAMA_BASE_URL?.trim()
          ? 'Ollama Cloud configured via server OLLAMA_API_KEY (https://ollama.com/v1).'
          : 'Reachable Ollama endpoint configured.'
        : 'Optional Ollama Cloud (set OLLAMA in Pro Admin Panel) or self-hosted HTTPS endpoint.',
    },
  ];
}

function recordUsage(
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
        endpoint: `openultron:${agentId}`,
        status,
        latencyMs: Math.max(0, Math.round(latencyMs)),
        errorMessage: errorMessage ? errorMessage.slice(0, 280) : null,
      })
      .catch(() => {});
  } catch {
    // ignore in unit tests
  }
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Cancelled', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

interface HttpProviderError extends Error {
  status?: number;
  retryAfterSec?: number;
}

function formatProviderHttpError(provider: UltronConcreteProviderId, status: number, bodyText: string): string {
  const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 180);
  if (status === 401 || status === 403) {
    return `${provider.toUpperCase()} authentication failed (${status}). Check your API key.`;
  }
  if (status === 404) {
    return `${provider.toUpperCase()} model or endpoint not found (404). ${snippet || 'Verify model ID.'}`;
  }
  if (status === 429) {
    return `${provider.toUpperCase()} rate limit reached (429). Failing over or retry shortly.`;
  }
  return `${provider.toUpperCase()} HTTP ${status}: ${snippet || 'Upstream error'}`;
}

async function callOpenAiCompatibleWithStream(params: {
  url: string;
  apiKey?: string;
  model: string;
  provider: UltronConcreteProviderId;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  maxTokens?: number;
  extraHeaders?: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
}): Promise<OmniRouteResult> {
  const started = Date.now();
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  params.signal?.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  try {
    const useStream = Boolean(params.onToken) && !params.jsonMode;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(params.extraHeaders || {}),
    };
    if (params.apiKey) headers.Authorization = `Bearer ${params.apiKey}`;

    const body: Record<string, unknown> = {
      model: params.model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
      stream: useStream,
    };
    if (typeof params.maxTokens === 'number' && params.maxTokens > 0) {
      body.max_tokens = params.maxTokens;
    }
    if (params.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(params.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const retryAfterSec = parseRetryAfterSeconds(res.headers.get('retry-after'));
      const err: HttpProviderError = new Error(
        formatProviderHttpError(params.provider, res.status, errBody)
      );
      err.status = res.status;
      err.retryAfterSec = retryAfterSec;
      throw err;
    }

    if (useStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let streamPromptTokens = 0;
      let streamCompletionTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
              x_groq?: { usage?: { prompt_tokens?: number; completion_tokens?: number } };
              usage?: { prompt_tokens?: number; completion_tokens?: number };
            };
            const delta = parsed.choices?.[0]?.delta?.content || '';
            if (delta) {
              fullText += delta;
              params.onToken?.(delta);
            }
            const usageObj = parsed.usage || parsed.x_groq?.usage;
            if (usageObj?.prompt_tokens) streamPromptTokens = usageObj.prompt_tokens;
            if (usageObj?.completion_tokens) streamCompletionTokens = usageObj.completion_tokens;
          } catch {
            // ignore malformed SSE fragment
          }
        }
      }
      const promptTokens =
        streamPromptTokens || estimateTokensFromText(params.systemInstruction + params.userPrompt);
      const completionTokens = streamCompletionTokens || estimateTokensFromText(fullText);
      return {
        text: fullText.trim(),
        provider: params.provider,
        model: params.model,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        latencyMs: Date.now() - started,
        attempts: 1,
      };
    }

    const data = await safeParseJsonResponse<{
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    }>(res, `${params.provider} API`);
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    const promptTokens =
      data.usage?.prompt_tokens ??
      estimateTokensFromText(params.systemInstruction + params.userPrompt);
    const completionTokens = data.usage?.completion_tokens ?? estimateTokensFromText(text);
    return {
      text,
      provider: params.provider,
      model: params.model,
      promptTokens,
      completionTokens,
      totalTokens: data.usage?.total_tokens ?? promptTokens + completionTokens,
      latencyMs: Date.now() - started,
      attempts: 1,
    };
  } finally {
    clearTimeout(timer);
    params.signal?.removeEventListener('abort', onParentAbort);
  }
}

async function runGeminiInteraction(params: {
  ai: GoogleGenAI;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  signal?: AbortSignal;
  isTimedOut: () => boolean;
  onToken?: (delta: string) => void;
}): Promise<string> {
  if (params.onToken && !params.jsonMode) {
    const stream = await params.ai.interactions.create({
      model: params.model,
      input: params.userPrompt,
      system_instruction: params.systemInstruction,
      stream: true,
      store: false,
    });
    let collected = '';
    for await (const ev of stream) {
      if (params.signal?.aborted || params.isTimedOut()) break;
      if (
        ev.event_type === 'step.delta' &&
        ev.delta?.type === 'text' &&
        typeof ev.delta.text === 'string'
      ) {
        const chunk = ev.delta.text;
        if (chunk) {
          collected += chunk;
          params.onToken(chunk);
        }
      }
    }
    return collected.trim();
  }

  const interaction = await params.ai.interactions.create({
    model: params.model,
    input: params.userPrompt,
    system_instruction: params.systemInstruction,
    ...(params.jsonMode
      ? { response_format: { type: 'text' as const, mime_type: 'application/json' as const } }
      : {}),
    store: false,
  });
  return (interaction.output_text ?? '').trim();
}

async function callGeminiProvider(params: {
  userId?: number | null;
  explicitApiKey?: string | null;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs: number;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
}): Promise<OmniRouteResult> {
  const started = Date.now();
  const safeModel = (params.model || resolveGeminiDefaultModel()).trim() || DEFAULT_ULTRON_GEMINI_MODEL;

  let timedOut = false;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    const timer = setTimeout(() => {
      timedOut = true;
      reject(new Error(`Gemini request timed out after ${params.timeoutMs}ms.`));
    }, params.timeoutMs);
    params.signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Cancelled', 'AbortError'));
      },
      { once: true }
    );
  });

  const userGeminiKey =
    params.explicitApiKey?.trim() || (await getUserUltronDecryptedKey(params.userId, 'gemini'));

  const workPromise = userGeminiKey
    ? runGeminiInteraction({
        ai: new GoogleGenAI({ apiKey: userGeminiKey }),
        model: safeModel,
        systemInstruction: params.systemInstruction,
        userPrompt: params.userPrompt,
        jsonMode: params.jsonMode,
        signal: params.signal,
        isTimedOut: () => timedOut,
        onToken: params.onToken,
      })
    : runWithGeminiFailover(
        params.userId ?? null,
        async ({ ai }) =>
          runGeminiInteraction({
            ai,
            model: safeModel,
            systemInstruction: params.systemInstruction,
            userPrompt: params.userPrompt,
            jsonMode: params.jsonMode,
            signal: params.signal,
            isTimedOut: () => timedOut,
            onToken: params.onToken,
          }),
        { endpoint: 'openultron_omniroute', model: safeModel }
      );

  const text = await Promise.race([workPromise, timeoutPromise]);
  const promptTokens = estimateTokensFromText(params.systemInstruction + params.userPrompt);
  const completionTokens = estimateTokensFromText(text);
  return {
    text,
    provider: 'gemini',
    model: safeModel,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    latencyMs: Date.now() - started,
    attempts: 1,
  };
}

/**
 * Real live connection tester for OpenUltron providers (Groq, Gemini, OpenRouter, Ollama).
 * Supports testing either an unsaved draft key in-memory or the saved encrypted/env credential.
 * Never returns or logs raw API keys.
 */
export async function testUltronProviderConnection(params: {
  userId: number;
  provider: UltronConcreteProviderId;
  model?: string;
  draftApiKey?: string;
}): Promise<UltronProviderTestResult> {
  const started = Date.now();
  const draft = params.draftApiKey?.trim() || '';

  if (params.provider === 'groq') {
    const userKey = await getUserUltronDecryptedKey(params.userId, 'groq');
    const serverKey = (await resolveUnifiedProviderKey('GROQ', 'GROQ_API_KEY')) || '';
    const apiKey = draft || userKey || serverKey;
    const testedSource = draft ? 'draft_key' : userKey ? 'user_encrypted' : serverKey ? 'server_env' : 'none';
    const model = params.model?.trim() || resolveGroqDefaultModel();

    if (!apiKey) {
      return {
        ok: false,
        provider: 'groq',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: 'No Groq API key configured. Enter a Groq API key to test.',
      };
    }

    try {
      const baseUrl = validateGroqBaseUrl();
      await callOpenAiCompatibleWithStream({
        url: `${baseUrl}/chat/completions`,
        apiKey,
        model,
        provider: 'groq',
        systemInstruction: 'Respond with OK.',
        userPrompt: 'Ping',
        maxTokens: 8,
        timeoutMs: 12_000,
      });
      return {
        ok: true,
        provider: 'groq',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: `Connected to Groq (${model}) in ${Date.now() - started}ms.`,
      };
    } catch (err) {
      const e = err as HttpProviderError;
      return {
        ok: false,
        provider: 'groq',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        statusCode: e.status,
        retryAfterSec: e.retryAfterSec,
        message: e.message || 'Groq connection test failed.',
      };
    }
  }

  if (params.provider === 'gemini') {
    const userKey = await getUserUltronDecryptedKey(params.userId, 'gemini');
    const envKey = process.env.GEMINI_API_KEY?.trim() || '';
    const managedActive = !draft && !userKey && !envKey ? await hasActiveManagedGeminiKey() : false;
    const testedSource = draft
      ? 'draft_key'
      : userKey
        ? 'user_encrypted'
        : envKey
          ? 'server_env'
          : managedActive
            ? 'managed_key'
            : 'none';
    const model = params.model?.trim() || resolveGeminiDefaultModel();

    if (testedSource === 'none') {
      return {
        ok: false,
        provider: 'gemini',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: 'No Gemini API key configured. Enter a Gemini key or configure GEMINI_API_KEY on the server.',
      };
    }

    try {
      await callGeminiProvider({
        userId: params.userId,
        explicitApiKey: draft || null,
        model,
        systemInstruction: 'Respond briefly with OK.',
        userPrompt: 'Ping',
        timeoutMs: 15_000,
      });
      return {
        ok: true,
        provider: 'gemini',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: `Connected to Google Gemini (${model}) in ${Date.now() - started}ms.`,
      };
    } catch (err) {
      const classified = classifyGeminiError(err);
      return {
        ok: false,
        provider: 'gemini',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: classified.message || 'Gemini connection test failed.',
      };
    }
  }

  if (params.provider === 'openrouter') {
    const userKey = await getUserUltronDecryptedKey(params.userId, 'openrouter');
    const serverKey = (await resolveUnifiedProviderKey('OPENROUTER', 'OPENROUTER_API_KEY')) || '';
    const apiKey = draft || userKey || serverKey;
    const testedSource = draft ? 'draft_key' : userKey ? 'user_encrypted' : serverKey ? 'server_env' : 'none';
    const model = params.model?.trim() || getEffectiveDefaultModelSync('OPENROUTER', ULTRON_OPENROUTER_MODELS[0]);
    if (!apiKey) {
      return {
        ok: false,
        provider: 'openrouter',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: 'No OpenRouter key configured.',
      };
    }
    try {
      await callOpenAiCompatibleWithStream({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey,
        model,
        provider: 'openrouter',
        systemInstruction: 'Respond with OK.',
        userPrompt: 'Ping',
        maxTokens: 8,
        extraHeaders: {
          'HTTP-Referer': getEffectiveAppUrlSync('https://faiza-ai.local'),
          'X-Title': 'FAIZA AI OpenUltron',
        },
        timeoutMs: 12_000,
      });
      return {
        ok: true,
        provider: 'openrouter',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        message: `Connected to OpenRouter (${model}) in ${Date.now() - started}ms.`,
      };
    } catch (err) {
      const e = err as HttpProviderError;
      return {
        ok: false,
        provider: 'openrouter',
        model,
        latencyMs: Date.now() - started,
        testedSource,
        statusCode: e.status,
        retryAfterSec: e.retryAfterSec,
        message: e.message || 'OpenRouter connection test failed.',
      };
    }
  }

  // Ollama (supports Ollama Cloud via server OLLAMA_API_KEY or custom HTTPS base URL)
  const userUrl = await getUserUltronDecryptedKey(params.userId, 'ollama');
  const serverOllamaKey = (await resolveUnifiedProviderKey('OLLAMA', 'OLLAMA_API_KEY')) || '';
  const serverOllamaUrl = getEffectiveBaseUrlSync('OLLAMA', '');
  const rawBase = draft || userUrl || serverOllamaUrl || (serverOllamaKey ? DEFAULT_OLLAMA_CLOUD_BASE_URL : '');
  const safeBase = validateOllamaBaseUrl(rawBase);
  const testedSource = draft
    ? 'draft_key'
    : userUrl
      ? 'user_encrypted'
      : serverOllamaUrl || serverOllamaKey
        ? 'server_env'
        : 'none';
  const model = params.model?.trim() || getEffectiveDefaultModelSync('OLLAMA', ULTRON_OLLAMA_MODELS[0]);
  if (!safeBase) {
    return {
      ok: false,
      provider: 'ollama',
      model,
      latencyMs: Date.now() - started,
      testedSource,
      message:
        'Provide a valid HTTPS Ollama endpoint or configure OLLAMA in Pro Admin Panel → API & Secrets.',
    };
  }
  try {
    await callOpenAiCompatibleWithStream({
      url: buildOllamaChatUrl(safeBase),
      apiKey: serverOllamaKey || undefined,
      model,
      provider: 'ollama',
      systemInstruction: 'Respond with OK.',
      userPrompt: 'Ping',
      maxTokens: 8,
      timeoutMs: 12_000,
    });
    return {
      ok: true,
      provider: 'ollama',
      model,
      latencyMs: Date.now() - started,
      testedSource,
      message: `Connected to Ollama (${model}) in ${Date.now() - started}ms.`,
    };
  } catch (err) {
    const e = err as HttpProviderError;
    return {
      ok: false,
      provider: 'ollama',
      model,
      latencyMs: Date.now() - started,
      testedSource,
      statusCode: e.status,
      message: e.message || 'Ollama connection test failed.',
    };
  }
}

export async function runOmniRouteCompletion(req: OmniRouteRequest): Promise<OmniRouteResult> {
  const timeoutMs = Math.max(5_000, Math.min(90_000, req.timeoutMs ?? 45_000));
  const maxRetries = Math.max(0, Math.min(3, req.maxRetries ?? 1));
  const preferred: UltronProviderId =
    req.config.provider === 'auto' ? 'auto' : req.config.primaryProvider || req.config.provider;
  const order = buildOmniRouteOrder(preferred, req.config.fallbackProvider);
  const controls = await getApiKeyControls().catch(() => ({
    openRouterEnabled: false,
  }));

  let lastErr: unknown = null;
  let attempts = 0;

  for (const provider of order) {
    if (req.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');

    if (provider === 'groq') {
      const userKey = await getUserUltronDecryptedKey(req.userId, 'groq');
      const serverKey = (await resolveUnifiedProviderKey('GROQ', 'GROQ_API_KEY')) || '';
      const apiKey = userKey || serverKey;
      if (!apiKey) continue;
      const model = req.config.groqModel || resolveGroqDefaultModel();
      const baseUrl = validateGroqBaseUrl();

      for (let retry = 0; retry <= maxRetries; retry++) {
        attempts += 1;
        try {
          const res = await callOpenAiCompatibleWithStream({
            url: `${baseUrl}/chat/completions`,
            apiKey,
            model,
            provider: 'groq',
            systemInstruction: req.systemInstruction,
            userPrompt: req.userPrompt,
            jsonMode: req.jsonMode,
            timeoutMs,
            signal: req.signal,
            onToken: req.onToken,
          });
          recordUsage(req.userId, res.model, req.agentId, 'SUCCESS', res.latencyMs, null);
          return { ...res, attempts };
        } catch (err) {
          if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
            throw new DOMException('Cancelled', 'AbortError');
          }
          lastErr = err;
          const e = err as HttpProviderError;
          recordUsage(req.userId, model, req.agentId, 'ERROR', 0, e.message);
          if (e.status === 401 || e.status === 403 || e.status === 404) break;
          // If Groq returns 429 with a long Retry-After, immediately fall back instead of stalling.
          if (e.status === 429 && typeof e.retryAfterSec === 'number' && e.retryAfterSec > 3) break;
          if (retry < maxRetries) {
            const delayMs =
              e.status === 429 && typeof e.retryAfterSec === 'number'
                ? Math.max(500, e.retryAfterSec * 1000)
                : 550 * Math.pow(2, retry);
            await abortableSleep(Math.min(2_500, delayMs), req.signal);
          }
        }
      }
      continue;
    }

    if (provider === 'gemini') {
      const model = req.config.geminiModel || resolveGeminiDefaultModel();
      for (let retry = 0; retry <= maxRetries; retry++) {
        attempts += 1;
        try {
          const res = await callGeminiProvider({
            userId: req.userId,
            model,
            systemInstruction: req.systemInstruction,
            userPrompt: req.userPrompt,
            jsonMode: req.jsonMode,
            timeoutMs,
            signal: req.signal,
            onToken: req.onToken,
          });
          recordUsage(req.userId, res.model, req.agentId, 'SUCCESS', res.latencyMs, null);
          return { ...res, attempts };
        } catch (err) {
          if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
            throw new DOMException('Cancelled', 'AbortError');
          }
          lastErr = err;
          const classified = classifyGeminiError(err);
          recordUsage(req.userId, model, req.agentId, 'ERROR', 0, classified.message);
          if (classified.category === 'AUTH_INVALID' || classified.category === 'NOT_FOUND') break;
          if (classified.category === 'QUOTA_EXHAUSTED') break;
          if (retry < maxRetries) {
            await abortableSleep(500 * Math.pow(2, retry), req.signal);
          }
        }
      }
      continue;
    }

    if (provider === 'openrouter') {
      const userKey = await getUserUltronDecryptedKey(req.userId, 'openrouter');
      const serverKey = (await resolveUnifiedProviderKey('OPENROUTER', 'OPENROUTER_API_KEY')) || '';
      const apiKey = userKey || serverKey;
      if (!apiKey) continue;
      const model =
        req.config.primaryProvider === 'openrouter' && req.config.model
          ? req.config.model
          : getEffectiveDefaultModelSync('OPENROUTER', ULTRON_OPENROUTER_MODELS[0]);
      for (let retry = 0; retry <= maxRetries; retry++) {
        attempts += 1;
        try {
          const res = await callOpenAiCompatibleWithStream({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey,
            model,
            provider: 'openrouter',
            systemInstruction: req.systemInstruction,
            userPrompt: req.userPrompt,
            jsonMode: req.jsonMode,
            extraHeaders: {
              'HTTP-Referer': getEffectiveAppUrlSync('https://faiza-ai.local'),
              'X-Title': 'FAIZA AI OpenUltron',
            },
            timeoutMs,
            signal: req.signal,
            onToken: req.onToken,
          });
          recordUsage(req.userId, model, req.agentId, 'SUCCESS', res.latencyMs, null);
          return { ...res, attempts };
        } catch (err) {
          if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
            throw new DOMException('Cancelled', 'AbortError');
          }
          lastErr = err;
          const e = err as HttpProviderError;
          recordUsage(req.userId, model, req.agentId, 'ERROR', 0, e.message);
          if (e.status === 401 || e.status === 403 || e.status === 404) break;
          if (retry < maxRetries) await abortableSleep(600 * Math.pow(2, retry), req.signal);
        }
      }
      continue;
    }

    if (provider === 'ollama') {
      const userUrl = (await getUserUltronDecryptedKey(req.userId, 'ollama')) || req.config.ollamaBaseUrl || '';
      const serverOllamaKey = (await resolveUnifiedProviderKey('OLLAMA', 'OLLAMA_API_KEY')) || '';
      const serverOllamaUrl = getEffectiveBaseUrlSync('OLLAMA', '');
      const ollamaEnabled = isProviderControlEnabled('OLLAMA', controls);
      const rawUrl =
        userUrl ||
        (ollamaEnabled ? serverOllamaUrl || (serverOllamaKey ? DEFAULT_OLLAMA_CLOUD_BASE_URL : '') : '');
      const safeBase = validateOllamaBaseUrl(rawUrl);
      if (!safeBase) continue;
      const model =
        req.config.primaryProvider === 'ollama' && req.config.model
          ? req.config.model
          : getEffectiveDefaultModelSync('OLLAMA', ULTRON_OLLAMA_MODELS[0]);
      attempts += 1;
      try {
        const res = await callOpenAiCompatibleWithStream({
          url: buildOllamaChatUrl(safeBase),
          apiKey: serverOllamaKey || undefined,
          model,
          provider: 'ollama',
          systemInstruction: req.systemInstruction,
          userPrompt: req.userPrompt,
          jsonMode: req.jsonMode,
          timeoutMs,
          signal: req.signal,
          onToken: req.onToken,
        });
        recordUsage(req.userId, model, req.agentId, 'SUCCESS', res.latencyMs, null);
        return { ...res, attempts };
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || req.signal?.aborted) {
          throw new DOMException('Cancelled', 'AbortError');
        }
        lastErr = err;
        recordUsage(req.userId, model, req.agentId, 'ERROR', 0, err instanceof Error ? err.message : String(err));
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(
        'No configured AI provider was available for OpenUltron. Add a Groq API key or Google Gemini API key in Settings.'
      );
}
