import { GoogleGenAI, type Content, type FunctionDeclaration, type Part } from '@google/genai';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  NormalizedAttachment,
  NormalizedMessage,
  NormalizedToolCall,
  NormalizedToolDef,
  NormalizedToolResult,
  OrchestratorRequest,
  ProviderDescriptor,
  UniversalProviderId,
} from '../../types/aiOrchestrator.ts';

export interface AdapterCallResult {
  text: string;
  toolCalls: NormalizedToolCall[];
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
}

export interface AdapterCallParams {
  descriptor: ProviderDescriptor;
  apiKey: string;
  model: string;
  request: OrchestratorRequest;
  timeoutMs: number;
  signal?: AbortSignal;
  onTextDelta?: (delta: string) => void;
}

const COST_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-4-hydrogen': { input: 0.3, output: 1.2 },
  'gemini-3.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-helium': { input: 0.15, output: 0.6 },
  'gemini-3.5-flash': { input: 0.15, output: 0.6 },
  'deepseek-chat': { input: 0.14, output: 0.28 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10.0 },
  'o3-mini': { input: 1.1, output: 4.4 },
  'claude-sonnet-4-20250514': { input: 3.0, output: 15.0 },
  'claude-3-5-sonnet-latest': { input: 3.0, output: 15.0 },
  'claude-3-5-haiku-latest': { input: 0.8, output: 4.0 },
  'grok-3-mini': { input: 0.3, output: 0.5 },
  'grok-3': { input: 3.0, output: 15.0 },
  'llama-3.3-70b-versatile': { input: 0.59, output: 0.79 },
  'llama-3.1-8b-instant': { input: 0.05, output: 0.08 },
};

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateModelCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  const rate = COST_PER_1M[model] || (model.includes(':free') ? { input: 0, output: 0 } : { input: 0.3, output: 1.2 });
  return Number(((promptTokens * rate.input + completionTokens * rate.output) / 1_000_000).toFixed(6));
}

/**
 * Builds the enriched system prompt preserving FAIZA's personality, memory context,
 * already-executed tool results (preventing re-execution), and continuation hint on mid-stream failover.
 */
export function buildNormalizedSystemInstruction(req: OrchestratorRequest): string {
  const parts: string[] = [req.systemInstruction.trim()];
  if (req.personalityLabel) {
    parts.push(`Active FAIZA Personality Mode: ${req.personalityLabel}. Stay strictly in character.`);
  }
  if (req.memoryContext && req.memoryContext.trim()) {
    parts.push(`Relevant User Memory Context:\n${req.memoryContext.trim()}`);
  }
  if (req.executedToolResults && req.executedToolResults.length > 0) {
    const serialized = req.executedToolResults
      .map((tr) => `- Tool "${tr.name}" (callId=${tr.toolCallId}) already executed with result: ${JSON.stringify(tr.result)}`)
      .join('\n');
    parts.push(
      `ALREADY EXECUTED TOOL RESULTS (DO NOT re-execute these tools; incorporate their outputs directly into your response):\n${serialized}`
    );
  }
  if (req.alreadyEmittedText && req.alreadyEmittedText.trim().length > 0) {
    parts.push(
      `MID-STREAM CONTINUATION: The previous AI provider interrupted after already delivering this exact prefix to the user. Continue seamlessly from right after the final character WITHOUT repeating any of the already-delivered text:\n<<<ALREADY_DELIVERED>>>\n${req.alreadyEmittedText}\n<<<END_ALREADY_DELIVERED>>>`
    );
  }
  return parts.filter(Boolean).join('\n\n');
}

function makeAbortSignal(parent: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
  didTimeout: () => boolean;
} {
  const controller = new AbortController();
  let timedOut = false;
  const onParentAbort = () => controller.abort();
  parent?.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException(`Provider timed out after ${timeoutMs}ms`, 'TimeoutError'));
  }, timeoutMs);
  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', onParentAbort);
    },
  };
}

function throwHttpError(providerId: UniversalProviderId, status: number, bodyText: string, retryAfterHeader?: string | null): never {
  const err = new Error(`${providerId} HTTP ${status}: ${bodyText.slice(0, 260)}`) as Error & {
    status?: number;
    retryAfterMs?: number;
  };
  err.status = status;
  if (status === 429 && retryAfterHeader) {
    const sec = Number(retryAfterHeader);
    if (Number.isFinite(sec) && sec > 0) {
      err.retryAfterMs = Math.min(30_000, Math.round(sec * 1000));
    }
  }
  throw err;
}

function buildOpenAiMessages(systemInstruction: string, messages: NormalizedMessage[]) {
  const out: Array<Record<string, unknown>> = [];
  if (systemInstruction.trim()) {
    out.push({ role: 'system', content: systemInstruction });
  }
  for (const msg of messages) {
    if (msg.role === 'system') {
      out.push({ role: 'system', content: msg.content });
      continue;
    }
    if (msg.role === 'tool' && msg.toolResults && msg.toolResults.length > 0) {
      for (const tr of msg.toolResults) {
        out.push({
          role: 'tool',
          tool_call_id: tr.toolCallId,
          content: JSON.stringify(tr.result),
        });
      }
      continue;
    }
    if (msg.role === 'assistant' && msg.toolCalls && msg.toolCalls.length > 0) {
      out.push({
        role: 'assistant',
        content: msg.content || null,
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.args || {}),
          },
        })),
      });
      continue;
    }
    if (msg.attachments && msg.attachments.length > 0) {
      const contentParts: Array<Record<string, unknown>> = [];
      if (msg.content) contentParts.push({ type: 'text', text: msg.content });
      for (const att of msg.attachments) {
        if (att.mimeType.startsWith('image/')) {
          contentParts.push({
            type: 'image_url',
            image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` },
          });
        }
      }
      out.push({ role: msg.role, content: contentParts });
    } else {
      out.push({ role: msg.role, content: msg.content });
    }
  }
  return out;
}

function buildOpenAiTools(tools?: NormalizedToolDef[]) {
  if (!tools || tools.length === 0) return undefined;
  return tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

export async function executeOpenAiCompatibleAdapter(params: AdapterCallParams): Promise<AdapterCallResult> {
  const started = Date.now();
  const base = params.descriptor.baseUrl.replace(/\/+$/, '');
  if (!base) {
    throw new Error(`${params.descriptor.label} has no configured HTTPS base URL.`);
  }
  const url = params.descriptor.chatEndpoint || `${base}/chat/completions`;
  const systemInstruction = buildNormalizedSystemInstruction(params.request);
  const streaming = Boolean(params.onTextDelta);

  const body: Record<string, unknown> = {
    model: params.model,
    messages: buildOpenAiMessages(systemInstruction, params.request.messages),
    stream: streaming,
  };
  if (typeof params.request.temperature === 'number') {
    body.temperature = params.request.temperature;
  }
  if (typeof params.request.maxOutputTokens === 'number') {
    body.max_tokens = params.request.maxOutputTokens;
  }
  if (params.request.jsonMode && params.descriptor.capabilities.jsonMode && !params.request.tools?.length) {
    body.response_format = { type: 'json_object' };
  }
  if (params.request.tools && params.request.tools.length > 0 && params.descriptor.capabilities.tools) {
    body.tools = buildOpenAiTools(params.request.tools);
  }

  const abort = makeAbortSignal(params.signal, params.timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
        ...(params.descriptor.extraHeaders || {}),
      },
      body: JSON.stringify(body),
      signal: abort.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throwHttpError(params.descriptor.id, res.status, errText, res.headers.get('retry-after'));
    }

    if (!streaming) {
      const data = await safeParseJsonResponse<{
        choices?: Array<{
          finish_reason?: string;
          message?: {
            content?: string | null;
            refusal?: string | null;
            tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>;
          };
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      }>(res, params.descriptor.label || params.descriptor.id);
      const choice = data.choices?.[0];
      if (choice?.finish_reason === 'content_filter' || choice?.message?.refusal) {
        const refErr = new Error(
          choice.message?.refusal || 'Provider safety filter rejected this request.'
        ) as Error & { isSafetyRejection?: boolean };
        refErr.isSafetyRejection = true;
        throw refErr;
      }

      const text = (choice?.message?.content || '').trim();
      const toolCalls: NormalizedToolCall[] = [];
      for (const tc of choice?.message?.tool_calls || []) {
        if (!tc.function?.name) continue;
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          parsedArgs = {};
        }
        toolCalls.push({
          id: tc.id || `tc_${Date.now()}_${toolCalls.length}`,
          name: tc.function.name,
          args: parsedArgs,
        });
      }

      const promptTokens =
        data.usage?.prompt_tokens ?? estimateTokens(systemInstruction + JSON.stringify(params.request.messages));
      const completionTokens = data.usage?.completion_tokens ?? estimateTokens(text);
      return {
        text,
        toolCalls,
        promptTokens,
        completionTokens,
        totalTokens: data.usage?.total_tokens ?? promptTokens + completionTokens,
        latencyMs: Date.now() - started,
      };
    }

    // SSE streaming parsing
    if (!res.body) {
      throw new Error(`${params.descriptor.id} returned empty stream body.`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let promptTokens = 0;
    let completionTokens = 0;
    const toolCallMap = new Map<number, { id: string; name: string; argsRaw: string }>();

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
        let chunk: {
          choices?: Array<{
            finish_reason?: string;
            delta?: {
              content?: string;
              tool_calls?: Array<{
                index?: number;
                id?: string;
                function?: { name?: string; arguments?: string };
              }>;
            };
          }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        try {
          chunk = JSON.parse(payload);
        } catch {
          continue;
        }
        if (chunk.usage?.prompt_tokens) promptTokens = chunk.usage.prompt_tokens;
        if (chunk.usage?.completion_tokens) completionTokens = chunk.usage.completion_tokens;

        const choice = chunk.choices?.[0];
        if (choice?.finish_reason === 'content_filter') {
          const refErr = new Error('Provider safety filter stopped the stream.') as Error & {
            isSafetyRejection?: boolean;
          };
          refErr.isSafetyRejection = true;
          throw refErr;
        }
        const deltaText = choice?.delta?.content;
        if (deltaText) {
          fullText += deltaText;
          params.onTextDelta?.(deltaText);
        }
        for (const tc of choice?.delta?.tool_calls || []) {
          const idx = tc.index ?? 0;
          const prev = toolCallMap.get(idx) || { id: tc.id || `tc_${Date.now()}_${idx}`, name: '', argsRaw: '' };
          if (tc.id) prev.id = tc.id;
          if (tc.function?.name) prev.name += tc.function.name;
          if (tc.function?.arguments) prev.argsRaw += tc.function.arguments;
          toolCallMap.set(idx, prev);
        }
      }
    }

    const toolCalls: NormalizedToolCall[] = [];
    for (const tc of toolCallMap.values()) {
      if (!tc.name) continue;
      let args: Record<string, unknown> = {};
      try {
        args = tc.argsRaw ? JSON.parse(tc.argsRaw) : {};
      } catch {
        args = {};
      }
      toolCalls.push({ id: tc.id, name: tc.name, args });
    }

    const estPrompt = promptTokens || estimateTokens(systemInstruction + JSON.stringify(params.request.messages));
    const estComp = completionTokens || estimateTokens(fullText);
    return {
      text: fullText,
      toolCalls,
      promptTokens: estPrompt,
      completionTokens: estComp,
      totalTokens: estPrompt + estComp,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    if (abort.didTimeout()) {
      const te = new Error(`${params.descriptor.id} timed out after ${params.timeoutMs}ms`);
      te.name = 'TimeoutError';
      throw te;
    }
    throw err;
  } finally {
    abort.cleanup();
  }
}

export async function executeAnthropicAdapter(params: AdapterCallParams): Promise<AdapterCallResult> {
  const started = Date.now();
  const url = params.descriptor.chatEndpoint || 'https://api.anthropic.com/v1/messages';
  const systemInstruction = buildNormalizedSystemInstruction(params.request);
  const streaming = Boolean(params.onTextDelta);

  const messages: Array<Record<string, unknown>> = [];
  for (const m of params.request.messages) {
    if (m.role === 'system') continue;
    if (m.role === 'tool' && m.toolResults?.length) {
      messages.push({
        role: 'user',
        content: m.toolResults.map((tr: NormalizedToolResult) => ({
          type: 'tool_result',
          tool_use_id: tr.toolCallId,
          content: JSON.stringify(tr.result),
        })),
      });
      continue;
    }
    if (m.role === 'assistant' && m.toolCalls?.length) {
      const blocks: Array<Record<string, unknown>> = [];
      if (m.content) blocks.push({ type: 'text', text: m.content });
      for (const tc of m.toolCalls) {
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.name, input: tc.args || {} });
      }
      messages.push({ role: 'assistant', content: blocks });
      continue;
    }
    if (m.attachments?.length) {
      const blocks: Array<Record<string, unknown>> = [];
      for (const att of m.attachments) {
        if (att.mimeType.startsWith('image/')) {
          blocks.push({
            type: 'image',
            source: { type: 'base64', media_type: att.mimeType, data: att.dataBase64 },
          });
        }
      }
      if (m.content) blocks.push({ type: 'text', text: m.content });
      messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: blocks });
    } else {
      messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
    }
  }

  const body: Record<string, unknown> = {
    model: params.model,
    max_tokens: params.request.maxOutputTokens || 2048,
    system: systemInstruction || undefined,
    messages,
    stream: streaming,
  };
  if (typeof params.request.temperature === 'number') body.temperature = params.request.temperature;
  if (params.request.tools?.length) {
    body.tools = params.request.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));
  }

  const abort = makeAbortSignal(params.signal, params.timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': params.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
      signal: abort.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throwHttpError('anthropic', res.status, errText, res.headers.get('retry-after'));
    }

    if (!streaming) {
      const data = await safeParseJsonResponse<{
        stop_reason?: string;
        content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      }>(res, 'Anthropic');
      if (data.stop_reason === 'refusal') {
        const refErr = new Error('Anthropic safety refusal.') as Error & { isSafetyRejection?: boolean };
        refErr.isSafetyRejection = true;
        throw refErr;
      }
      const textParts: string[] = [];
      const toolCalls: NormalizedToolCall[] = [];
      for (const block of data.content || []) {
        if (block.type === 'text' && block.text) textParts.push(block.text);
        if (block.type === 'tool_use' && block.name) {
          toolCalls.push({
            id: block.id || `tc_${Date.now()}_${toolCalls.length}`,
            name: block.name,
            args: block.input || {},
          });
        }
      }
      const text = textParts.join('');
      const promptTokens = data.usage?.input_tokens ?? estimateTokens(systemInstruction + JSON.stringify(messages));
      const completionTokens = data.usage?.output_tokens ?? estimateTokens(text);
      return {
        text,
        toolCalls,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        latencyMs: Date.now() - started,
      };
    }

    if (!res.body) throw new Error('Anthropic returned empty stream body.');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let promptTokens = 0;
    let completionTokens = 0;
    const toolCalls: NormalizedToolCall[] = [];
    let currentTool: { id: string; name: string; rawJson: string } | null = null;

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
        if (!payload) continue;
        let ev: {
          type?: string;
          content_block?: { type?: string; id?: string; name?: string };
          delta?: { type?: string; text?: string; partial_json?: string; stop_reason?: string };
          message?: { usage?: { input_tokens?: number } };
          usage?: { output_tokens?: number };
        };
        try {
          ev = JSON.parse(payload);
        } catch {
          continue;
        }
        if (ev.type === 'message_start' && ev.message?.usage?.input_tokens) {
          promptTokens = ev.message.usage.input_tokens;
        } else if (ev.type === 'message_delta') {
          if (ev.usage?.output_tokens) completionTokens = ev.usage.output_tokens;
          if (ev.delta?.stop_reason === 'refusal') {
            const refErr = new Error('Anthropic safety refusal.') as Error & { isSafetyRejection?: boolean };
            refErr.isSafetyRejection = true;
            throw refErr;
          }
        } else if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') {
          currentTool = {
            id: ev.content_block.id || `tc_${Date.now()}`,
            name: ev.content_block.name || '',
            rawJson: '',
          };
        } else if (ev.type === 'content_block_delta') {
          if (ev.delta?.type === 'text_delta' && ev.delta.text) {
            fullText += ev.delta.text;
            params.onTextDelta?.(ev.delta.text);
          } else if (ev.delta?.type === 'input_json_delta' && ev.delta.partial_json && currentTool) {
            currentTool.rawJson += ev.delta.partial_json;
          }
        } else if (ev.type === 'content_block_stop' && currentTool) {
          let args: Record<string, unknown> = {};
          try {
            args = currentTool.rawJson ? JSON.parse(currentTool.rawJson) : {};
          } catch {
            args = {};
          }
          if (currentTool.name) toolCalls.push({ id: currentTool.id, name: currentTool.name, args });
          currentTool = null;
        }
      }
    }

    const estPrompt = promptTokens || estimateTokens(systemInstruction + JSON.stringify(messages));
    const estComp = completionTokens || estimateTokens(fullText);
    return {
      text: fullText,
      toolCalls,
      promptTokens: estPrompt,
      completionTokens: estComp,
      totalTokens: estPrompt + estComp,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    if (abort.didTimeout()) {
      const te = new Error(`anthropic timed out after ${params.timeoutMs}ms`);
      te.name = 'TimeoutError';
      throw te;
    }
    throw err;
  } finally {
    abort.cleanup();
  }
}

export async function executeGeminiAdapter(params: AdapterCallParams): Promise<AdapterCallResult> {
  const started = Date.now();
  const systemInstruction = buildNormalizedSystemInstruction(params.request);
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const contents: Content[] = [];
  for (const m of params.request.messages) {
    if (m.role === 'system') continue;
    const parts: Part[] = [];
    if (m.content) parts.push({ text: m.content });
    if (m.attachments?.length) {
      for (const att of m.attachments as NormalizedAttachment[]) {
        parts.push({ inlineData: { mimeType: att.mimeType, data: att.dataBase64 } });
      }
    }
    if (m.toolCalls?.length) {
      for (const tc of m.toolCalls) {
        parts.push({ functionCall: { id: tc.id, name: tc.name, args: tc.args } });
      }
    }
    if (m.toolResults?.length) {
      for (const tr of m.toolResults) {
        parts.push({
          functionResponse: { id: tr.toolCallId, name: tr.name, response: tr.result },
        });
      }
    }
    if (parts.length === 0) continue;
    contents.push({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    });
  }

  const config: Record<string, unknown> = {};
  if (systemInstruction) config.systemInstruction = systemInstruction;
  if (typeof params.request.temperature === 'number') config.temperature = params.request.temperature;
  if (typeof params.request.maxOutputTokens === 'number') config.maxOutputTokens = params.request.maxOutputTokens;
  if (params.request.jsonMode && !params.request.tools?.length) {
    config.responseMimeType = 'application/json';
  }
  if (params.request.tools?.length) {
    config.tools = [
      {
        functionDeclarations: params.request.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters as FunctionDeclaration['parameters'],
        })),
      },
    ];
  }

  const abort = makeAbortSignal(params.signal, params.timeoutMs);
  try {
    if (!params.onTextDelta) {
      const resp = await ai.models.generateContent({
        model: params.model,
        contents,
        config: { ...config, abortSignal: abort.signal } as never,
      });
      const finishReason = resp.candidates?.[0]?.finishReason;
      if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT') {
        const refErr = new Error(`Gemini safety stop (${finishReason}).`) as Error & { isSafetyRejection?: boolean };
        refErr.isSafetyRejection = true;
        throw refErr;
      }
      const text = (resp.text || '').trim();
      const toolCalls: NormalizedToolCall[] = (resp.functionCalls || [])
        .filter((fc) => Boolean(fc.name))
        .map((fc, idx) => ({
          id: fc.id || `tc_${Date.now()}_${idx}`,
          name: fc.name!,
          args: (fc.args || {}) as Record<string, unknown>,
        }));
      const promptTokens = resp.usageMetadata?.promptTokenCount ?? estimateTokens(systemInstruction + JSON.stringify(contents));
      const completionTokens = resp.usageMetadata?.candidatesTokenCount ?? estimateTokens(text);
      return {
        text,
        toolCalls,
        promptTokens,
        completionTokens,
        totalTokens: resp.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens,
        latencyMs: Date.now() - started,
      };
    }

    const stream = await ai.models.generateContentStream({
      model: params.model,
      contents,
      config: { ...config, abortSignal: abort.signal } as never,
    });
    let fullText = '';
    const toolCalls: NormalizedToolCall[] = [];
    for await (const chunk of stream) {
      if (abort.signal.aborted) {
        if (abort.didTimeout()) {
          const te = new Error(`gemini timed out after ${params.timeoutMs}ms`);
          te.name = 'TimeoutError';
          throw te;
        }
        break;
      }
      const finishReason = chunk.candidates?.[0]?.finishReason;
      if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT') {
        const refErr = new Error(`Gemini safety stop (${finishReason}).`) as Error & { isSafetyRejection?: boolean };
        refErr.isSafetyRejection = true;
        throw refErr;
      }
      if (chunk.text) {
        fullText += chunk.text;
        params.onTextDelta(chunk.text);
      }
      if (chunk.functionCalls?.length) {
        for (const fc of chunk.functionCalls) {
          if (fc.name) {
            toolCalls.push({
              id: fc.id || `tc_${Date.now()}_${toolCalls.length}`,
              name: fc.name,
              args: (fc.args || {}) as Record<string, unknown>,
            });
          }
        }
      }
    }
    const promptTokens = estimateTokens(systemInstruction + JSON.stringify(contents));
    const completionTokens = estimateTokens(fullText);
    return {
      text: fullText,
      toolCalls,
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    if (abort.didTimeout()) {
      const te = new Error(`gemini timed out after ${params.timeoutMs}ms`);
      te.name = 'TimeoutError';
      throw te;
    }
    throw err;
  } finally {
    abort.cleanup();
  }
}

export async function runProviderAdapter(params: AdapterCallParams): Promise<AdapterCallResult> {
  if (params.descriptor.protocol === 'gemini') {
    return executeGeminiAdapter(params);
  }
  if (params.descriptor.protocol === 'anthropic') {
    return executeAnthropicAdapter(params);
  }
  return executeOpenAiCompatibleAdapter(params);
}
