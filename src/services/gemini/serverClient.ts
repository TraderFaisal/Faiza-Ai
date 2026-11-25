import { GoogleGenAI, ThinkingLevel } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedBetaClient: GoogleGenAI | null = null;

export const ALLOWED_CHAT_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

export const DEFAULT_CHAT_MODEL =
  (process.env.GEMINI_MODEL &&
  (ALLOWED_CHAT_MODELS as readonly string[]).includes(process.env.GEMINI_MODEL)
    ? process.env.GEMINI_MODEL
    : 'gemini-4-hydrogen');

export const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function getGeminiBetaClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  if (!cachedBetaClient) {
    cachedBetaClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedBetaClient;
}

export function resolveChatModel(requested?: string | null): string {
  if (requested && (ALLOWED_CHAT_MODELS as readonly string[]).includes(requested)) {
    return requested;
  }
  return DEFAULT_CHAT_MODEL;
}

export function resolveThinkingConfig(model: string, level?: string | null) {
  if (model === 'gemini-3.1-flash-lite' || level === 'MINIMAL') {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  switch (level) {
    case 'HIGH':
      return { thinkingLevel: ThinkingLevel.HIGH };
    case 'MEDIUM':
      return { thinkingLevel: ThinkingLevel.MEDIUM };
    case 'LOW':
    default:
      return { thinkingLevel: ThinkingLevel.LOW };
  }
}

export async function withRetryAndTimeout<T>(
  operation: () => Promise<T>,
  options: { timeoutMs?: number; maxRetries?: number } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 45000;
  const maxRetries = options.maxRetries ?? 2;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await Promise.race([
        operation(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Request timed out while waiting for FAIZA AI core.')), timeoutMs)
        ),
      ]);
      return result;
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const message = err instanceof Error ? err.message : String(err);
      const isRetryable =
        status === 429 ||
        status === 503 ||
        status === 500 ||
        message.includes('ECONNRESET') ||
        message.includes('ETIMEDOUT');

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const backoffMs = Math.min(4000, 400 * Math.pow(2, attempt)) + Math.floor(Math.random() * 200);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastError;
}

export function sanitizeGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected AI service error.';
  const status = typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;

  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'FAIZA AI brain is not connected yet. Please configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'The configured Gemini API key could not be verified. Please check your key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'FAIZA is experiencing high demand right now (rate limit reached). Please wait a moment and try again.',
    };
  }
  if (rawMessage.includes('timed out')) {
    return {
      status: 504,
      message: 'The response took too long and timed out. Please try again.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: 'FAIZA encountered an issue generating a response. Please try again.',
  };
}
