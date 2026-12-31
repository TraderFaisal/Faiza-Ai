import { executeOrchestratedCompletion } from '../aiOrchestrator/orchestrator.ts';
import { getTextFallbackChain, runWithGeminiFailover, isModelNotFoundError, isTransientModelFallbackError, markModelUnsupported, resolveThinkingConfig, withRetryAndTimeout } from '../gemini/serverClient.ts';
import type { NormalizedAttachment } from '../../types/aiOrchestrator.ts';
import type { EduPdfPageChunk } from '../../types/eduHub.ts';

export interface EduAiCallResult {
  text: string;
  provider: string;
  model: string;
}

export async function runEduTextOrVision(params: {
  userId: number;
  moduleTag: string;
  systemInstruction: string;
  userPrompt: string;
  attachments?: NormalizedAttachment[];
  jsonMode?: boolean;
  timeoutMs?: number;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<EduAiCallResult> {
  const needsVision = Boolean(params.attachments && params.attachments.length > 0);
  const res = await executeOrchestratedCompletion({
    userId: params.userId,
    module: params.moduleTag,
    taskId: `edu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    systemInstruction: params.systemInstruction,
    messages: [
      {
        role: 'user',
        content: params.userPrompt,
        attachments: params.attachments,
      },
    ],
    requirements: needsVision ? { vision: true } : undefined,
    jsonMode: params.jsonMode,
    timeoutMs: params.timeoutMs ?? 45_000,
    maxRetries: 1,
    thinkingLevel: params.thinkingLevel ?? 'low',
  });
  return {
    text: res.text,
    provider: res.provider,
    model: res.model,
  };
}

/**
 * Extracts structured, page-indexed text chunks from an uploaded PDF using
 * Gemini's native PDF multimodal reader with key/model failover.
 */
export async function extractPdfPagesViaGemini(params: {
  userId: number;
  pdfBuffer: Buffer;
  filename: string;
}): Promise<{
  pageCount: number;
  chunks: EduPdfPageChunk[];
  provider: string;
  model: string;
}> {
  const base64Data = params.pdfBuffer.toString('base64');
  const chain = getTextFallbackChain('gemini-3.5-flash-lite');

  const prompt = [
    `You are reading an uploaded textbook or study PDF named "${params.filename}".`,
    'Extract accurate text content page by page preserving Bengali Unicode, English words, mathematical formulas, headings, and definitions faithfully.',
    'Do NOT invent, summarize away, or fabricate missing pages. Extract verbatim or near-verbatim clean study text for each readable page.',
    'Return ONLY valid JSON with this exact shape:',
    '{"pageCount": <integer>, "pages": [{"pageNumber": 1, "heading": "short heading or empty", "text": "extracted text for page 1"}]}',
    'If the document has more than 24 pages, extract up to the first 24 pages clearly and set pageCount to the true total page count you observe.',
  ].join('\n');

  const { resultText, model } = await runWithGeminiFailover(
    params.userId,
    async ({ ai }) => {
      let lastErr: unknown = null;
      for (const candidate of chain) {
        try {
          const resp = await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model: candidate,
                contents: [
                  {
                    inlineData: {
                      mimeType: 'application/pdf',
                      data: base64Data,
                    },
                  },
                  { text: prompt },
                ],
                config: {
                  responseMimeType: 'application/json',
                  thinkingConfig: resolveThinkingConfig(candidate, 'MINIMAL'),
                },
              }),
            { timeoutMs: 60_000, maxRetries: 1 }
          );
          return { resultText: resp.text || '', model: candidate };
        } catch (err) {
          lastErr = err;
          if (isModelNotFoundError(err)) {
            markModelUnsupported(candidate);
            continue;
          }
          if (isTransientModelFallbackError(err)) {
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('No Gemini model available for PDF extraction.');
    },
    { endpoint: '/api/edu/pdf/upload' }
  );

  const parsed = parseLooseJson<{
    pageCount?: number;
    pages?: Array<{ pageNumber?: number; heading?: string; text?: string }>;
  }>(resultText);

  const chunks: EduPdfPageChunk[] = [];
  if (parsed && Array.isArray(parsed.pages)) {
    for (const p of parsed.pages) {
      const text = typeof p.text === 'string' ? p.text.trim() : '';
      if (!text) continue;
      chunks.push({
        pageNumber: Number.isInteger(p.pageNumber) && (p.pageNumber as number) > 0 ? (p.pageNumber as number) : chunks.length + 1,
        heading: typeof p.heading === 'string' ? p.heading.trim().slice(0, 140) : undefined,
        text: text.slice(0, 8000),
      });
    }
  }

  if (chunks.length === 0) {
    throw new Error('Could not extract readable text from this PDF. Ensure it is not password-protected or corrupted.');
  }

  const pageCount =
    parsed && typeof parsed.pageCount === 'number' && parsed.pageCount >= chunks.length
      ? Math.round(parsed.pageCount)
      : chunks.length;

  return {
    pageCount,
    chunks,
    provider: 'gemini',
    model,
  };
}

/**
 * Safely parses JSON returned by LLMs, handling markdown code fences or stray prose.
 */
export function parseLooseJson<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const tryParse = (s: string): T | null => {
    try {
      return JSON.parse(s) as T;
    } catch {
      return null;
    }
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    const inside = tryParse(fenced[1].trim());
    if (inside) return inside;
  }

  const firstObj = trimmed.indexOf('{');
  const lastObj = trimmed.lastIndexOf('}');
  if (firstObj !== -1 && lastObj > firstObj) {
    const sliced = tryParse(trimmed.slice(firstObj, lastObj + 1));
    if (sliced) return sliced;
  }

  const firstArr = trimmed.indexOf('[');
  const lastArr = trimmed.lastIndexOf(']');
  if (firstArr !== -1 && lastArr > firstArr) {
    const sliced = tryParse(trimmed.slice(firstArr, lastArr + 1));
    if (sliced) return sliced;
  }

  return null;
}

export function friendlyEduAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'AI request failed');
  if (/not configured|no provider|no .* key/i.test(raw)) {
    return {
      status: 503,
      message: 'No AI provider key is configured on the server yet. Ask the admin to add a Gemini or compatible API key.',
    };
  }
  if (/quota|rate limit|429/i.test(raw)) {
    return {
      status: 429,
      message: 'AI provider quota or rate limit reached. Please wait a moment and retry.',
    };
  }
  if (/timeout|timed out/i.test(raw)) {
    return {
      status: 504,
      message: 'The AI provider took too long to respond. Please try again with a shorter prompt or image.',
    };
  }
  return {
    status: 502,
    message: raw.length <= 220 ? raw : 'AI processing failed right now. Please try again.',
  };
}
