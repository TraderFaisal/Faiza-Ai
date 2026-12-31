import { listActiveProviderKeys, recordManagedKeyUsage } from '../gemini/apiKeyManager.ts';
import { estimateModelCostUsd, estimateTokens } from '../aiOrchestrator/adapters.ts';
import { executeOrchestratedCompletion } from '../aiOrchestrator/orchestrator.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { AgenticModelId } from '../../types/agentic.ts';

export interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
}

export interface DeepSeekToolSpec {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface DeepSeekToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface DeepSeekCallResult {
  text: string;
  reasoningContent?: string;
  toolCalls: DeepSeekToolCall[];
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  usedFallback: boolean;
  keySource: string;
  mode: 'native-tools' | 'structured-json' | 'text';
}

export interface DeepSeekKeyInfo {
  id?: string;
  label: string;
  source: 'managed_key' | 'env';
  apiKey: string;
  modelOverride?: string | null;
}

export interface DeepSeekAvailability {
  configured: boolean;
  keySources: string[];
  baseUrl: string;
  availableModels: AgenticModelId[];
}

export function getDeepSeekBaseUrl(): string {
  const raw = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return 'https://api.deepseek.com/v1';
    }
    return raw;
  } catch {
    return 'https://api.deepseek.com/v1';
  }
}

export async function resolveDeepSeekKeys(): Promise<DeepSeekKeyInfo[]> {
  const candidates: DeepSeekKeyInfo[] = [];
  const managed = await listActiveProviderKeys('DEEPSEEK').catch(() => []);
  for (const k of managed) {
    if (k.apiKey?.trim()) {
      candidates.push({
        id: k.id,
        label: k.label || 'Managed DeepSeek Key',
        source: 'managed_key',
        apiKey: k.apiKey.trim(),
        modelOverride: k.modelOverride,
      });
    }
  }
  const envKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (envKey) {
    candidates.push({
      label: 'ENV DEEPSEEK_API_KEY',
      source: 'env',
      apiKey: envKey,
      modelOverride: process.env.DEEPSEEK_DEFAULT_MODEL?.trim() || null,
    });
  }
  return candidates;
}

export async function getDeepSeekAvailability(): Promise<DeepSeekAvailability> {
  const keys = await resolveDeepSeekKeys();
  return {
    configured: keys.length > 0,
    keySources: keys.map((k) => k.label),
    baseUrl: getDeepSeekBaseUrl(),
    availableModels: ['deepseek-chat', 'deepseek-reasoner'],
  };
}

/**
 * deepseek-chat supports native OpenAI-compatible function calling & json_object mode.
 * deepseek-reasoner does NOT guarantee native tool calling across API revisions, so
 * we switch automatically to a compatible structured JSON action loop.
 */
export function modelSupportsNativeTools(model: string): boolean {
  return !model.toLowerCase().includes('reasoner');
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function extractRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const num = Number(headerVal);
  if (Number.isFinite(num) && num > 0) return Math.min(20_000, Math.round(num * 1000));
  return null;
}

export function extractSafeJsonObject(raw: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // try slicing outermost braces
  }
  const first = candidate.indexOf('{');
  const last = candidate.lastIndexOf('}');
  if (first !== -1 && last > first) {
    try {
      const parsed = JSON.parse(candidate.slice(first, last + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export interface DeepSeekCallParams {
  userId: number;
  messages: DeepSeekMessage[];
  model?: AgenticModelId;
  jsonMode?: boolean;
  tools?: DeepSeekToolSpec[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  maxRetries?: number;
  allowFallback?: boolean;
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
  fetchImpl?: typeof fetch;
  overrideKeys?: DeepSeekKeyInfo[];
}

export async function callDeepSeek(params: DeepSeekCallParams): Promise<DeepSeekCallResult> {
  const started = Date.now();
  const fetchFn = params.fetchImpl || fetch;
  const baseUrl = getDeepSeekBaseUrl();
  const endpoint = `${baseUrl}/chat/completions`;
  const model: AgenticModelId =
    params.model === 'deepseek-reasoner' ? 'deepseek-reasoner' : 'deepseek-chat';
  const supportsTools = modelSupportsNativeTools(model);
  const useNativeTools = Boolean(params.tools?.length && supportsTools);
  const timeoutMs = params.timeoutMs ?? 45_000;
  const maxRetries = Math.max(0, Math.min(4, params.maxRetries ?? 2));
  const streaming = Boolean(params.onDelta);

  const keys = params.overrideKeys ?? (await resolveDeepSeekKeys());

  let lastError: Error | null = null;

  for (const key of keys) {
    const effectiveModel = key.modelOverride?.toLowerCase().includes('reasoner')
      ? 'deepseek-reasoner'
      : model;
    const effectiveNativeTools = Boolean(params.tools?.length && modelSupportsNativeTools(effectiveModel));

    let effectiveMessages = [...params.messages];
    if (params.tools?.length && !effectiveNativeTools) {
      // Compatible structured action loop for deepseek-reasoner (no blind tool_calls claim)
      const toolList = params.tools
        .map((t) => `- ${t.function.name}: ${t.function.description} Schema: ${JSON.stringify(t.function.parameters)}`)
        .join('\n');
      effectiveMessages = [
        {
          role: 'system',
          content:
            `Structured Action Mode (this model does not invoke native function calls). ` +
            `Respond with JSON: {"thought":"...","tool_call":{"name":"tool_name","args":{...}},"final_answer":"..."}. ` +
            `Available tools:\n${toolList}`,
        },
        ...effectiveMessages,
      ];
    }

    const body: Record<string, unknown> = {
      model: effectiveModel,
      messages: effectiveMessages,
      stream: streaming,
      max_tokens: params.maxTokens ?? 4096,
    };
    if (effectiveModel !== 'deepseek-reasoner' && typeof params.temperature === 'number') {
      body.temperature = params.temperature;
    }
    if (params.jsonMode && !effectiveNativeTools && effectiveModel !== 'deepseek-reasoner') {
      body.response_format = { type: 'json_object' };
    }
    if (effectiveNativeTools) {
      body.tools = params.tools;
    }

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (params.signal?.aborted) {
        throw new DOMException('Task cancelled', 'AbortError');
      }

      const controller = new AbortController();
      let timedOut = false;
      const onParentAbort = () => controller.abort();
      params.signal?.addEventListener('abort', onParentAbort, { once: true });
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      try {
        const res = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key.apiKey}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          const retryAfterMs = extractRetryAfterMs(res.headers.get('retry-after'));
          const apiErr = new Error(
            `DeepSeek HTTP ${res.status}${res.status === 429 ? ' (Rate limit)' : ''}: ${errBody.slice(0, 220)}`
          ) as Error & { status?: number };
          apiErr.status = res.status;
          lastError = apiErr;

          if (key.id) {
            void recordManagedKeyUsage(
              key.id,
              'MANAGED',
              false,
              apiErr.message,
              {
                httpStatus: res.status,
                latencyMs: Date.now() - started,
                nextHealthStatus: res.status === 429 ? 'RATE_LIMITED' : undefined,
              }
            ).catch(() => undefined);
          }

          if (isRetryableStatus(res.status) && attempt < maxRetries) {
            const backoff = retryAfterMs ?? Math.min(12_000, 900 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
            await sleep(backoff, params.signal);
            continue;
          }
          break;
        }

        let text = '';
        let reasoningContent = '';
        const toolCalls: DeepSeekToolCall[] = [];
        let promptTokens = 0;
        let completionTokens = 0;

        if (!streaming) {
          const data = await safeParseJsonResponse<{
            choices?: Array<{
              message?: {
                content?: string | null;
                reasoning_content?: string | null;
                tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>;
              };
            }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
          }>(res, 'DeepSeek API');
          const msg = data.choices?.[0]?.message;
          text = (msg?.content || '').trim();
          reasoningContent = (msg?.reasoning_content || '').trim();
          promptTokens = data.usage?.prompt_tokens ?? estimateTokens(JSON.stringify(effectiveMessages));
          completionTokens = data.usage?.completion_tokens ?? estimateTokens(text + reasoningContent);

          for (const tc of msg?.tool_calls || []) {
            if (!tc.function?.name) continue;
            let args: Record<string, unknown> = {};
            try {
              args = tc.function.arguments ? (JSON.parse(tc.function.arguments) as Record<string, unknown>) : {};
            } catch {
              args = {};
            }
            toolCalls.push({
              id: tc.id || `ds_tc_${Date.now()}_${toolCalls.length}`,
              name: tc.function.name,
              args,
            });
          }
        } else {
          if (!res.body) throw new Error('DeepSeek returned empty stream body.');
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          const tcMap = new Map<number, { id: string; name: string; rawArgs: string }>();

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              try {
                const chunk = JSON.parse(payload) as {
                  choices?: Array<{
                    delta?: {
                      content?: string;
                      reasoning_content?: string;
                      tool_calls?: Array<{
                        index?: number;
                        id?: string;
                        function?: { name?: string; arguments?: string };
                      }>;
                    };
                  }>;
                  usage?: { prompt_tokens?: number; completion_tokens?: number };
                };
                if (chunk.usage?.prompt_tokens) promptTokens = chunk.usage.prompt_tokens;
                if (chunk.usage?.completion_tokens) completionTokens = chunk.usage.completion_tokens;
                const d = chunk.choices?.[0]?.delta;
                if (d?.reasoning_content) reasoningContent += d.reasoning_content;
                if (d?.content) {
                  text += d.content;
                  params.onDelta?.(d.content);
                }
                for (const tc of d?.tool_calls || []) {
                  const idx = tc.index ?? 0;
                  const prev = tcMap.get(idx) || { id: tc.id || `ds_tc_${Date.now()}_${idx}`, name: '', rawArgs: '' };
                  if (tc.id) prev.id = tc.id;
                  if (tc.function?.name) prev.name += tc.function.name;
                  if (tc.function?.arguments) prev.rawArgs += tc.function.arguments;
                  tcMap.set(idx, prev);
                }
              } catch {
                // ignore malformed SSE chunk
              }
            }
          }

          for (const tc of tcMap.values()) {
            if (!tc.name) continue;
            let args: Record<string, unknown> = {};
            try {
              args = tc.rawArgs ? (JSON.parse(tc.rawArgs) as Record<string, unknown>) : {};
            } catch {
              args = {};
            }
            toolCalls.push({ id: tc.id, name: tc.name, args });
          }

          if (!promptTokens) promptTokens = estimateTokens(JSON.stringify(effectiveMessages));
          if (!completionTokens) completionTokens = estimateTokens(text + reasoningContent);
        }

        // Parse structured JSON tool call(s) when running deepseek-reasoner fallback action loop
        if (params.tools?.length && !effectiveNativeTools && toolCalls.length === 0) {
          const parsed = extractSafeJsonObject(text);
          const tcObj = parsed?.tool_call as { name?: string; args?: Record<string, unknown> } | undefined;
          if (tcObj && typeof tcObj.name === 'string') {
            toolCalls.push({
              id: `ds_json_tc_${Date.now()}`,
              name: tcObj.name,
              args: tcObj.args && typeof tcObj.args === 'object' ? tcObj.args : {},
            });
          } else if (Array.isArray(parsed?.tool_calls)) {
            parsed.tool_calls.forEach((item, idx) => {
              const entry = item as { name?: string; args?: Record<string, unknown> };
              if (entry && typeof entry.name === 'string') {
                toolCalls.push({
                  id: `ds_json_tc_${Date.now()}_${idx}`,
                  name: entry.name,
                  args: entry.args && typeof entry.args === 'object' ? entry.args : {},
                });
              }
            });
          }
        }

        const totalTokens = promptTokens + completionTokens;
        const estimatedCostUsd = estimateModelCostUsd(effectiveModel, promptTokens, completionTokens);
        const latencyMs = Date.now() - started;

        if (key.id) {
          void recordManagedKeyUsage(
            key.id,
            'MANAGED',
            true,
            null,
            {
              httpStatus: 200,
              latencyMs,
            }
          ).catch(() => undefined);
        }

        return {
          text,
          reasoningContent: reasoningContent || undefined,
          toolCalls,
          provider: 'deepseek',
          model: effectiveModel,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCostUsd,
          latencyMs,
          usedFallback: false,
          keySource: key.label,
          mode: effectiveNativeTools ? 'native-tools' : params.jsonMode || params.tools?.length ? 'structured-json' : 'text',
        };
      } catch (err) {
        if (params.signal?.aborted && !timedOut) {
          throw new DOMException('Task cancelled', 'AbortError');
        }
        const msg = timedOut
          ? `DeepSeek request timed out after ${timeoutMs}ms`
          : err instanceof Error
            ? err.message
            : 'DeepSeek request failed';
        lastError = new Error(msg);
        if (attempt < maxRetries) {
          const backoff = Math.min(10_000, 800 * Math.pow(2, attempt));
          await sleep(backoff, params.signal);
          continue;
        }
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener('abort', onParentAbort);
      }
    }
  }

  // Optional transparent failover to FAIZA's existing AI orchestrator (Gemini/OpenRouter/etc.)
  if (params.allowFallback !== false) {
    const sys = params.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const nonSys = params.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: (m.role === 'tool' ? 'user' : m.role) as 'user' | 'assistant',
        content: m.role === 'tool' ? `TOOL_OUTPUT: ${m.content}` : m.content,
      }));

    try {
      const orch = await executeOrchestratedCompletion({
        userId: params.userId,
        module: 'agentic_mode_fallback',
        systemInstruction: sys || 'You are FAIZA AI Autonomous Agent.',
        messages: nonSys.length > 0 ? nonSys : [{ role: 'user', content: 'Continue task.' }],
        jsonMode: params.jsonMode,
        temperature: params.temperature,
        maxOutputTokens: params.maxTokens,
      });

      if (orch.text?.trim()) {
        const pt = orch.promptTokens || estimateTokens(sys + JSON.stringify(nonSys));
        const ct = orch.completionTokens || estimateTokens(orch.text);
        return {
          text: orch.text.trim(),
          toolCalls: [],
          provider: orch.provider,
          model: orch.model,
          promptTokens: pt,
          completionTokens: ct,
          totalTokens: pt + ct,
          estimatedCostUsd: estimateModelCostUsd(orch.model, pt, ct),
          latencyMs: Date.now() - started,
          usedFallback: true,
          keySource: `${orch.provider} (fallback — configure DEEPSEEK_API_KEY for primary DeepSeek)`,
          mode: params.jsonMode ? 'structured-json' : 'text',
        };
      }
    } catch (fallbackErr) {
      lastError =
        lastError ||
        (fallbackErr instanceof Error ? fallbackErr : new Error('Fallback AI provider also unavailable.'));
    }
  }

  throw (
    lastError ||
    new Error(
      'DeepSeek API key is not configured. Add DEEPSEEK_API_KEY in Admin Panel > API Keys or Settings > Secrets.'
    )
  );
}

export async function testDeepSeekConnectivity(userId: number): Promise<{
  ok: boolean;
  configured: boolean;
  latencyMs: number;
  model: string;
  keySource: string;
  supportsNativeTools: boolean;
  error?: string;
}> {
  const avail = await getDeepSeekAvailability();
  if (!avail.configured) {
    return {
      ok: false,
      configured: false,
      latencyMs: 0,
      model: 'deepseek-chat',
      keySource: 'none',
      supportsNativeTools: true,
      error: 'DEEPSEEK_API_KEY is not configured in Admin API Keys or server environment.',
    };
  }
  const started = Date.now();
  try {
    const res = await callDeepSeek({
      userId,
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: 'Reply strictly with JSON: {"status":"ok"}' }],
      jsonMode: true,
      maxTokens: 32,
      timeoutMs: 12_000,
      maxRetries: 0,
      allowFallback: false,
    });
    return {
      ok: true,
      configured: true,
      latencyMs: Date.now() - started,
      model: res.model,
      keySource: res.keySource,
      supportsNativeTools: modelSupportsNativeTools(res.model),
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - started,
      model: 'deepseek-chat',
      keySource: avail.keySources[0] || 'unknown',
      supportsNativeTools: true,
      error: err instanceof Error ? err.message : 'Connectivity check failed.',
    };
  }
}
