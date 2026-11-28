import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  hasCachedOrEnvGeminiKey,
  recordManagedKeyUsage,
  resolveGeminiKeyCandidates,
  type ResolvedGeminiCandidate,
} from './apiKeyManager.ts';

const clientCache = new Map<string, GoogleGenAI>();
const betaClientCache = new Map<string, GoogleGenAI>();

export const ALLOWED_CHAT_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
] as const;

export const DEFAULT_CHAT_MODEL =
  (process.env.GEMINI_MODEL &&
  (ALLOWED_CHAT_MODELS as readonly string[]).includes(process.env.GEMINI_MODEL)
    ? process.env.GEMINI_MODEL
    : 'gemini-3.5-flash');

export const LIVE_VOICE_MODELS = [
  'gemini-3.1-flash-live-preview',
  'gemini-3.8-live',
] as const;

export const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const TTS_FALLBACK_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
] as const;
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

const unsupportedModelsCache = new Set<string>();

export function markModelUnsupported(model: string) {
  unsupportedModelsCache.add(model);
}

export function isModelKnownUnsupported(model: string): boolean {
  return unsupportedModelsCache.has(model);
}

export function isModelNotFoundError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    status === 404 ||
    msg.includes('NOT_FOUND') ||
    msg.includes('is not supported') ||
    msg.includes('is not found')
  );
}

export function isTransientModelFallbackError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    status === 503 ||
    status === 500 ||
    status === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('timed out') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

export function getTextFallbackChain(primaryModel: string): string[] {
  const candidates = [
    primaryModel,
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-4-hydrogen',
  ];
  const unique: string[] = [];
  for (const m of candidates) {
    if (!unique.includes(m) && !isModelKnownUnsupported(m)) {
      unique.push(m);
    }
  }
  if (unique.length === 0) {
    return ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
  }
  return unique;
}

export function getTtsFallbackChain(): string[] {
  const filtered = TTS_FALLBACK_MODELS.filter((m) => !isModelKnownUnsupported(m));
  return filtered.length > 0 ? [...filtered] : [...TTS_FALLBACK_MODELS];
}

export function getLiveVoiceFallbackChain(): string[] {
  const filtered = LIVE_VOICE_MODELS.filter((m) => !isModelKnownUnsupported(m));
  return filtered.length > 0 ? [...filtered] : ['gemini-3.8-live'];
}

export function isGeminiConfigured(): boolean {
  return hasCachedOrEnvGeminiKey();
}

export function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  const clean = apiKey.trim();
  let cached = clientCache.get(clean);
  if (!cached) {
    cached = new GoogleGenAI({
      apiKey: clean,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    if (clientCache.size > 30) clientCache.clear();
    clientCache.set(clean, cached);
  }
  return cached;
}

export function createGeminiBetaClientForKey(apiKey: string): GoogleGenAI {
  const clean = apiKey.trim();
  let cached = betaClientCache.get(clean);
  if (!cached) {
    cached = new GoogleGenAI({
      apiKey: clean,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    if (betaClientCache.size > 30) betaClientCache.clear();
    betaClientCache.set(clean, cached);
  }
  return cached;
}

export function getGeminiClient(apiKeyOverride?: string): GoogleGenAI {
  const key = (apiKeyOverride || process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets or Admin API Keys.');
  }
  return createGeminiClientForKey(key);
}

export function getGeminiBetaClient(apiKeyOverride?: string): GoogleGenAI {
  const key = (apiKeyOverride || process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets or Admin API Keys.');
  }
  return createGeminiBetaClientForKey(key);
}

function isKeyFailoverError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    status === 429 ||
    status === 403 ||
    status === 401 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('quota')
  );
}

export async function runWithGeminiFailover<T>(
  userId: number | null | undefined,
  fn: (ctx: {
    ai: GoogleGenAI;
    betaAi: GoogleGenAI;
    candidate: ResolvedGeminiCandidate;
  }) => Promise<T>
): Promise<T> {
  const { maintenanceMode, autoRotateOnQuota, candidates } = await resolveGeminiKeyCandidates(userId);
  if (maintenanceMode) {
    throw new Error('FAIZA AI engine is temporarily paused by the administrator.');
  }
  if (candidates.length === 0) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets or Admin API Keys.');
  }

  let lastErr: unknown = null;
  const maxAttempts = autoRotateOnQuota ? candidates.length : 1;
  for (let i = 0; i < maxAttempts; i++) {
    const candidate = candidates[i];
    const ai = createGeminiClientForKey(candidate.apiKey);
    const betaAi = createGeminiBetaClientForKey(candidate.apiKey);
    try {
      const result = await fn({ ai, betaAi, candidate });
      void recordManagedKeyUsage(candidate.id, candidate.source, true);
      return result;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      void recordManagedKeyUsage(candidate.id, candidate.source, false, msg);
      if (i + 1 < maxAttempts && isKeyFailoverError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export function resolveChatModel(requested?: string | null): string {
  if (requested && (ALLOWED_CHAT_MODELS as readonly string[]).includes(requested)) {
    return requested;
  }
  return DEFAULT_CHAT_MODEL;
}

export function resolveThinkingConfig(model: string, level?: string | null) {
  if (model === 'gemini-3.1-flash-lite') {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  if (model === 'gemini-4-hydrogen') {
    switch (level) {
      case 'HIGH':
        return { thinkingLevel: ThinkingLevel.HIGH };
      case 'MEDIUM':
        return { thinkingLevel: ThinkingLevel.MEDIUM };
      case 'MINIMAL':
      case 'LOW':
      default:
        return { thinkingLevel: ThinkingLevel.LOW };
    }
  }
  // gemini-3.5-flash or other models: use MINIMAL when requested for zero thinking delay
  switch (level) {
    case 'HIGH':
      return { thinkingLevel: ThinkingLevel.HIGH };
    case 'MEDIUM':
      return { thinkingLevel: ThinkingLevel.MEDIUM };
    case 'LOW':
      return { thinkingLevel: ThinkingLevel.LOW };
    case 'MINIMAL':
    default:
      return { thinkingLevel: ThinkingLevel.MINIMAL };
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
