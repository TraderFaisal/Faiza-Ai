import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  apiFailoverLogs,
  managedApiKeys,
  memories,
  systemSettings,
  usageLogs,
  userPreferences,
  userApiKeys,
} from '../../db/schema.ts';
import { SAVAGE_15_STYLES, normalizeSavageIntensity, normalizeSavageStyle } from '../savage/savageEngine.ts';
import {
  decryptVaultSecret,
  encryptVaultSecret,
  maskSecretValue,
} from '../security/vaultCrypto.ts';
import {
  getDecryptedVaultSecretSync,
  getEffectiveAppUrlSync,
  getEffectiveBaseUrlSync,
  getEffectiveDefaultModelSync,
  isRuntimeItemEnabledSync,
  loadRuntimeSecretsMap,
  syncProviderEnablementToVault,
  validateSafeExternalHttpsUrl,
} from '../admin/runtimeSecretsVault.ts';
import type {
  AiAnalyticsDashboard,
  ApiFailoverLogItem,
  ApiKeyControlsSettings,
  ApiKeyHealthStatus,
  ApiKeyProvider,
  ApiRotationStrategy,
  FeatureFlagsConfig,
  ManagedApiKeyInfo,
  ModelInfrastructureConfig,
  SavageAnalyticsSnapshot,
  SavageEngineAdminConfig,
  SavageRoastStyle,
  SavageVoicePersonality,
  UserApiKeyStatus,
} from '../../types/faiza.ts';

const CONTROLS_KEY = 'api_key_controls';
const MODEL_CONFIG_KEY = 'ai_model_config';
const FEATURE_FLAGS_KEY = 'feature_flags';
const SAVAGE_ENGINE_KEY = 'savage_engine_config';

export const ALL_MANAGED_PROVIDERS = new Set<ApiKeyProvider>([
  'GEMINI',
  'OPENAI',
  'DEEPSEEK',
  'ANTHROPIC',
  'FREEMODEL',
  'OPENROUTER',
  'XAI',
  'GROQ',
  'TOGETHER',
  'CEREBRAS',
  'ARENA',
  'OPENAI_COMPAT',
  'OLLAMA',
  'WHISPER_STT',
  'GOOGLE_STT',
  'STRIPE',
  'TWELVE_DATA',
  'YOUTUBE',
  'CUSTOM',
]);

export const VALID_ROTATION_STRATEGIES: ApiRotationStrategy[] = [
  'HEALTH_BASED_PRIORITY',
  'PRIORITY',
  'ROUND_ROBIN',
  'LRU',
  'HEALTH_BASED',
  'LOWEST_FAILURE_RATE',
];

export const DEFAULT_API_KEY_CONTROLS: ApiKeyControlsSettings = {
  useEnvFallback: true,
  preferManagedKeysFirst: true,
  autoRotateOnQuota: true,
  allowUserBringOwnKey: true,
  maintenanceMode: false,
  geminiEnabled: true,
  deepseekEnabled: true,
  openaiEnabled: true,
  anthropicEnabled: true,
  freemodelEnabled: true,
  togetherEnabled: true,
  cerebrasEnabled: true,
  ollamaEnabled: true,
  openRouterEnabled: false,
  openAiCompatEnabled: false,
  arenaEnabled: false,
  groqEnabled: false,
  xaiEnabled: false,
  twelveDataEnabled: true,
  youtubeEnabled: true,
  whisperSttEnabled: true,
  googleSttEnabled: true,
  stripeEnabled: true,
  rotationStrategy: 'HEALTH_BASED_PRIORITY',
  cooldownSeconds: 60,
};

export const DEFAULT_MODEL_CONFIG: ModelInfrastructureConfig = {
  defaultChatModel: 'gemini-3.5-flash-lite',
  fastModel: 'gemini-3.5-flash-lite',
  deepModel: 'gemini-4-hydrogen',
  conversationModel: 'gemini-3.5-flash',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  ttsFallbackModel: 'gemini-3.8-flash-tts',
  liveVoiceModel: 'gemini-4-live',
  liveVoiceFallbackModel: 'gemini-3.8-live',
  transcribeModel: 'gemini-3.5-transcribe',
  fallbackChain: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-4-hydrogen'],
  disabledModels: [],
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlagsConfig = {
  voiceAssistant: true,
  floatingCompanion: true,
  proactiveIntelligence: true,
  businessmanMode: true,
  islamicMode: true,
  savageEngine: true,
  tradingVision: true,
  screenVision: true,
  gmailIntegration: true,
  companionBehaviors: true,
};

export const DEFAULT_SAVAGE_ENGINE_CONFIG: SavageEngineAdminConfig = {
  enabled: true,
  defaultIntensity: 4,
  availableStyles: [...SAVAGE_15_STYLES],
  defaultVoicePersonality: 'Savage Queen',
  comedyMemoryEnabled: true,
  autoSeriousProtection: true,
};

const ALLOWED_TEXT_MODEL_SET = new Set([
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
]);

const ALLOWED_TTS_MODEL_SET = new Set(['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']);
const ALLOWED_LIVE_MODEL_SET = new Set(['gemini-4-live', 'gemini-3.8-live']);
const ALLOWED_TRANSCRIBE_MODEL_SET = new Set([
  'gemini-3.5-transcribe',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
]);

let roundRobinCursor = 0;

export function encryptApiKey(rawKey: string): string {
  return encryptVaultSecret(rawKey);
}

export function decryptApiKey(payload: string): string {
  return decryptVaultSecret(payload);
}

export function maskApiKey(raw: string): string {
  return maskSecretValue(raw);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export type GeminiErrorCategory =
  | 'AUTH_INVALID'
  | 'RATE_LIMIT'
  | 'QUOTA_EXHAUSTED'
  | 'TRANSIENT'
  | 'BAD_REQUEST'
  | 'SAFETY'
  | 'NOT_FOUND'
  | 'UNKNOWN';

export interface ClassifiedGeminiError {
  httpStatus: number;
  category: GeminiErrorCategory;
  shouldFailoverKey: boolean;
  nextHealthStatus: ApiKeyHealthStatus | null;
  message: string;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const rawStatus = (err as { status?: number; statusCode?: number; code?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  const httpStatus = typeof rawStatus === 'number' && Number.isFinite(rawStatus) ? rawStatus : 500;
  const msg = err instanceof Error ? err.message : String(err || 'Unknown Gemini error');
  const lower = msg.toLowerCase();

  if (
    lower.includes('safety') ||
    lower.includes('finish_reason: safety') ||
    lower.includes('blocked by safety') ||
    lower.includes('recitation')
  ) {
    return {
      httpStatus: httpStatus === 500 ? 400 : httpStatus,
      category: 'SAFETY',
      shouldFailoverKey: false,
      nextHealthStatus: null,
      message: msg,
    };
  }

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid api key')
  ) {
    return {
      httpStatus: httpStatus === 500 ? 403 : httpStatus,
      category: 'AUTH_INVALID',
      shouldFailoverKey: true,
      nextHealthStatus: 'INVALID',
      message: msg,
    };
  }

  if (httpStatus === 400) {
    return {
      httpStatus: 400,
      category: 'BAD_REQUEST',
      shouldFailoverKey: false,
      nextHealthStatus: null,
      message: msg,
    };
  }

  if (
    httpStatus === 404 ||
    lower.includes('not_found') ||
    lower.includes('is not supported') ||
    lower.includes('is not found')
  ) {
    return {
      httpStatus: 404,
      category: 'NOT_FOUND',
      shouldFailoverKey: false,
      nextHealthStatus: null,
      message: msg,
    };
  }

  if (httpStatus === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    const isQuota = lower.includes('quota') || lower.includes('daily') || lower.includes('billing');
    return {
      httpStatus: 429,
      category: isQuota ? 'QUOTA_EXHAUSTED' : 'RATE_LIMIT',
      shouldFailoverKey: true,
      nextHealthStatus: 'RATE_LIMITED',
      message: msg,
    };
  }

  if (
    httpStatus === 500 ||
    httpStatus === 502 ||
    httpStatus === 503 ||
    httpStatus === 504 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('econnrefused')
  ) {
    return {
      httpStatus,
      category: 'TRANSIENT',
      shouldFailoverKey: true,
      nextHealthStatus: 'COOLDOWN',
      message: msg,
    };
  }

  return {
    httpStatus,
    category: 'UNKNOWN',
    shouldFailoverKey: false,
    nextHealthStatus: null,
    message: msg,
  };
}

export interface ManagedPoolKeyShape {
  id: string;
  label: string;
  apiKey: string;
  priority: number;
  modelOverride: string | null;
  dailyQuotaLimit: number | null;
  requestsToday: number;
  quotaDate: string;
  isActive: boolean;
  totalRequests: number;
  successCount: number;
  errorCount: number;
  maxRetries: number;
  avgLatencyMs: number;
  healthStatus: ApiKeyHealthStatus;
  cooldownUntil: Date | string | null;
  lastUsedAt: Date | string | null;
}

export function orderManagedCandidates<T extends ManagedPoolKeyShape>(
  pool: T[],
  strategy: ApiRotationStrategy,
  cursor = 0,
  nowMs = Date.now(),
  todayStr = new Date(nowMs).toISOString().slice(0, 10)
): T[] {
  const eligible = pool.filter((k) => {
    if (!k.isActive) return false;
    if (k.healthStatus === 'INVALID' || k.healthStatus === 'DISABLED') return false;
    const usedToday = k.quotaDate === todayStr ? k.requestsToday : 0;
    if (k.dailyQuotaLimit && k.dailyQuotaLimit > 0 && usedToday >= k.dailyQuotaLimit) {
      return false;
    }
    if (k.cooldownUntil) {
      const cdMs =
        k.cooldownUntil instanceof Date ? k.cooldownUntil.getTime() : new Date(k.cooldownUntil).getTime();
      if (Number.isFinite(cdMs) && cdMs > nowMs) {
        return false;
      }
    }
    return true;
  });

  if (eligible.length <= 1) return eligible;

  const failureRateOf = (k: T) => {
    const total = Math.max(1, k.totalRequests || k.successCount + k.errorCount);
    return k.errorCount / total;
  };
  const lastUsedMsOf = (k: T) => {
    if (!k.lastUsedAt) return 0;
    const ms = k.lastUsedAt instanceof Date ? k.lastUsedAt.getTime() : new Date(k.lastUsedAt).getTime();
    return Number.isFinite(ms) ? ms : 0;
  };
  const healthPenaltyOf = (k: T) => {
    if (k.healthStatus === 'RATE_LIMITED' || k.healthStatus === 'COOLDOWN') return 25;
    return 0;
  };

  if (strategy === 'PRIORITY') {
    return [...eligible].sort((a, b) => a.priority - b.priority || a.errorCount - b.errorCount);
  }

  if (strategy === 'ROUND_ROBIN') {
    const sorted = [...eligible].sort((a, b) => a.priority - b.priority);
    const offset = Math.abs(Math.trunc(cursor)) % sorted.length;
    return [...sorted.slice(offset), ...sorted.slice(0, offset)];
  }

  if (strategy === 'LRU') {
    return [...eligible].sort((a, b) => lastUsedMsOf(a) - lastUsedMsOf(b) || a.priority - b.priority);
  }

  if (strategy === 'HEALTH_BASED') {
    return [...eligible].sort((a, b) => {
      const scoreA = healthPenaltyOf(a) + failureRateOf(a) * 100;
      const scoreB = healthPenaltyOf(b) + failureRateOf(b) * 100;
      if (Math.abs(scoreA - scoreB) > 0.01) return scoreA - scoreB;
      return (a.avgLatencyMs || 0) - (b.avgLatencyMs || 0) || a.priority - b.priority;
    });
  }

  if (strategy === 'LOWEST_FAILURE_RATE') {
    return [...eligible].sort((a, b) => {
      const diff = failureRateOf(a) - failureRateOf(b);
      if (Math.abs(diff) > 0.001) return diff;
      return (a.avgLatencyMs || 0) - (b.avgLatencyMs || 0) || a.priority - b.priority;
    });
  }

  // HEALTH_BASED_PRIORITY (default)
  return [...eligible].sort((a, b) => {
    const scoreA = a.priority + healthPenaltyOf(a) + failureRateOf(a) * 50;
    const scoreB = b.priority + healthPenaltyOf(b) + failureRateOf(b) * 50;
    if (Math.abs(scoreA - scoreB) > 0.01) return scoreA - scoreB;
    return (a.avgLatencyMs || 0) - (b.avgLatencyMs || 0);
  });
}

interface CachedVaultState {
  controls: ApiKeyControlsSettings;
  managedGeminiKeys: ManagedPoolKeyShape[];
  expiresAt: number;
}

let vaultCache: CachedVaultState | null = null;
let modelConfigCache: { value: ModelInfrastructureConfig; expiresAt: number } | null = null;
let featureFlagsCache: { value: FeatureFlagsConfig; expiresAt: number } | null = null;
let savageConfigCache: { value: SavageEngineAdminConfig; expiresAt: number } | null = null;

export function invalidateApiKeyCache(): void {
  vaultCache = null;
}

export function invalidateModelConfigCache(): void {
  modelConfigCache = null;
}

export function invalidateFeatureFlagsCache(): void {
  featureFlagsCache = null;
}

export function invalidateSavageConfigCache(): void {
  savageConfigCache = null;
}

export function getCachedModelConfigSync(): ModelInfrastructureConfig {
  return modelConfigCache?.value || DEFAULT_MODEL_CONFIG;
}

export async function getApiKeyControls(): Promise<ApiKeyControlsSettings> {
  if (vaultCache && vaultCache.expiresAt > Date.now()) {
    return vaultCache.controls;
  }
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, CONTROLS_KEY))
    .limit(1);

  const val = (row?.value || {}) as Partial<ApiKeyControlsSettings>;
  const strategy =
    val.rotationStrategy && VALID_ROTATION_STRATEGIES.includes(val.rotationStrategy)
      ? val.rotationStrategy
      : 'HEALTH_BASED_PRIORITY';
  const cooldownSecRaw = Number(val.cooldownSeconds);
  const cooldownSeconds =
    Number.isFinite(cooldownSecRaw) && cooldownSecRaw >= 5 && cooldownSecRaw <= 3600
      ? Math.round(cooldownSecRaw)
      : 60;

  return {
    useEnvFallback: val.useEnvFallback !== undefined ? Boolean(val.useEnvFallback) : true,
    preferManagedKeysFirst:
      val.preferManagedKeysFirst !== undefined ? Boolean(val.preferManagedKeysFirst) : true,
    autoRotateOnQuota:
      val.autoRotateOnQuota !== undefined ? Boolean(val.autoRotateOnQuota) : true,
    allowUserBringOwnKey:
      val.allowUserBringOwnKey !== undefined ? Boolean(val.allowUserBringOwnKey) : true,
    maintenanceMode: val.maintenanceMode !== undefined ? Boolean(val.maintenanceMode) : false,
    geminiEnabled: val.geminiEnabled !== undefined ? Boolean(val.geminiEnabled) : true,
    deepseekEnabled: val.deepseekEnabled !== undefined ? Boolean(val.deepseekEnabled) : true,
    openaiEnabled: val.openaiEnabled !== undefined ? Boolean(val.openaiEnabled) : true,
    anthropicEnabled: val.anthropicEnabled !== undefined ? Boolean(val.anthropicEnabled) : true,
    freemodelEnabled: val.freemodelEnabled !== undefined ? Boolean(val.freemodelEnabled) : true,
    togetherEnabled: val.togetherEnabled !== undefined ? Boolean(val.togetherEnabled) : true,
    cerebrasEnabled: val.cerebrasEnabled !== undefined ? Boolean(val.cerebrasEnabled) : true,
    ollamaEnabled: val.ollamaEnabled !== undefined ? Boolean(val.ollamaEnabled) : true,
    openRouterEnabled: val.openRouterEnabled === true,
    openAiCompatEnabled: val.openAiCompatEnabled === true,
    arenaEnabled: val.arenaEnabled === true,
    groqEnabled: val.groqEnabled === true,
    xaiEnabled: val.xaiEnabled === true,
    twelveDataEnabled: val.twelveDataEnabled !== undefined ? Boolean(val.twelveDataEnabled) : true,
    youtubeEnabled: val.youtubeEnabled !== undefined ? Boolean(val.youtubeEnabled) : true,
    whisperSttEnabled: val.whisperSttEnabled !== undefined ? Boolean(val.whisperSttEnabled) : true,
    googleSttEnabled: val.googleSttEnabled !== undefined ? Boolean(val.googleSttEnabled) : true,
    stripeEnabled: val.stripeEnabled !== undefined ? Boolean(val.stripeEnabled) : true,
    rotationStrategy: strategy,
    cooldownSeconds,
  };
}

const CONTROL_FIELD_TO_VAULT_PROVIDER: Array<[keyof ApiKeyControlsSettings, string]> = [
  ['geminiEnabled', 'GEMINI'],
  ['deepseekEnabled', 'DEEPSEEK'],
  ['openaiEnabled', 'OPENAI'],
  ['anthropicEnabled', 'ANTHROPIC'],
  ['freemodelEnabled', 'FREEMODEL'],
  ['togetherEnabled', 'TOGETHER'],
  ['cerebrasEnabled', 'CEREBRAS'],
  ['ollamaEnabled', 'OLLAMA'],
  ['openRouterEnabled', 'OPENROUTER'],
  ['openAiCompatEnabled', 'OPENAI_COMPAT'],
  ['arenaEnabled', 'ARENA'],
  ['groqEnabled', 'GROQ'],
  ['xaiEnabled', 'XAI'],
  ['twelveDataEnabled', 'TWELVE_DATA'],
  ['youtubeEnabled', 'YOUTUBE'],
  ['whisperSttEnabled', 'WHISPER_STT'],
  ['googleSttEnabled', 'GOOGLE_STT'],
  ['stripeEnabled', 'STRIPE'],
];

export async function updateApiKeyControls(
  patch: Partial<ApiKeyControlsSettings>
): Promise<ApiKeyControlsSettings> {
  const current = await getApiKeyControls();
  const nextStrategy =
    patch.rotationStrategy && VALID_ROTATION_STRATEGIES.includes(patch.rotationStrategy)
      ? patch.rotationStrategy
      : current.rotationStrategy || 'HEALTH_BASED_PRIORITY';
  const nextCooldown =
    patch.cooldownSeconds !== undefined && Number.isFinite(Number(patch.cooldownSeconds))
      ? Math.min(3600, Math.max(5, Math.round(Number(patch.cooldownSeconds))))
      : current.cooldownSeconds ?? 60;

  const next: ApiKeyControlsSettings = {
    useEnvFallback:
      typeof patch.useEnvFallback === 'boolean' ? patch.useEnvFallback : current.useEnvFallback,
    preferManagedKeysFirst:
      typeof patch.preferManagedKeysFirst === 'boolean'
        ? patch.preferManagedKeysFirst
        : current.preferManagedKeysFirst,
    autoRotateOnQuota:
      typeof patch.autoRotateOnQuota === 'boolean'
        ? patch.autoRotateOnQuota
        : current.autoRotateOnQuota,
    allowUserBringOwnKey:
      typeof patch.allowUserBringOwnKey === 'boolean'
        ? patch.allowUserBringOwnKey
        : current.allowUserBringOwnKey,
    maintenanceMode:
      typeof patch.maintenanceMode === 'boolean' ? patch.maintenanceMode : current.maintenanceMode,
    geminiEnabled:
      typeof patch.geminiEnabled === 'boolean'
        ? patch.geminiEnabled
        : current.geminiEnabled !== false,
    deepseekEnabled:
      typeof patch.deepseekEnabled === 'boolean'
        ? patch.deepseekEnabled
        : current.deepseekEnabled !== false,
    openaiEnabled:
      typeof patch.openaiEnabled === 'boolean'
        ? patch.openaiEnabled
        : current.openaiEnabled !== false,
    anthropicEnabled:
      typeof patch.anthropicEnabled === 'boolean'
        ? patch.anthropicEnabled
        : current.anthropicEnabled !== false,
    freemodelEnabled:
      typeof patch.freemodelEnabled === 'boolean'
        ? patch.freemodelEnabled
        : current.freemodelEnabled !== false,
    togetherEnabled:
      typeof patch.togetherEnabled === 'boolean'
        ? patch.togetherEnabled
        : current.togetherEnabled !== false,
    cerebrasEnabled:
      typeof patch.cerebrasEnabled === 'boolean'
        ? patch.cerebrasEnabled
        : current.cerebrasEnabled !== false,
    ollamaEnabled:
      typeof patch.ollamaEnabled === 'boolean'
        ? patch.ollamaEnabled
        : current.ollamaEnabled !== false,
    openRouterEnabled:
      typeof patch.openRouterEnabled === 'boolean'
        ? patch.openRouterEnabled
        : current.openRouterEnabled === true,
    openAiCompatEnabled:
      typeof patch.openAiCompatEnabled === 'boolean'
        ? patch.openAiCompatEnabled
        : current.openAiCompatEnabled === true,
    arenaEnabled:
      typeof patch.arenaEnabled === 'boolean'
        ? patch.arenaEnabled
        : current.arenaEnabled === true,
    groqEnabled:
      typeof patch.groqEnabled === 'boolean'
        ? patch.groqEnabled
        : current.groqEnabled === true,
    xaiEnabled:
      typeof patch.xaiEnabled === 'boolean'
        ? patch.xaiEnabled
        : current.xaiEnabled === true,
    twelveDataEnabled:
      typeof patch.twelveDataEnabled === 'boolean'
        ? patch.twelveDataEnabled
        : current.twelveDataEnabled !== false,
    youtubeEnabled:
      typeof patch.youtubeEnabled === 'boolean'
        ? patch.youtubeEnabled
        : current.youtubeEnabled !== false,
    whisperSttEnabled:
      typeof patch.whisperSttEnabled === 'boolean'
        ? patch.whisperSttEnabled
        : current.whisperSttEnabled !== false,
    googleSttEnabled:
      typeof patch.googleSttEnabled === 'boolean'
        ? patch.googleSttEnabled
        : current.googleSttEnabled !== false,
    stripeEnabled:
      typeof patch.stripeEnabled === 'boolean'
        ? patch.stripeEnabled
        : current.stripeEnabled !== false,
    rotationStrategy: nextStrategy,
    cooldownSeconds: nextCooldown,
  };

  await db
    .insert(systemSettings)
    .values({
      key: CONTROLS_KEY,
      value: next as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  for (const [field, vaultId] of CONTROL_FIELD_TO_VAULT_PROVIDER) {
    if (typeof patch[field] === 'boolean') {
      await syncProviderEnablementToVault(vaultId, Boolean(patch[field])).catch(() => {});
    }
  }

  invalidateApiKeyCache();
  return next;
}

export async function refreshApiKeyCache(): Promise<CachedVaultState> {
  if (vaultCache && vaultCache.expiresAt > Date.now()) {
    return vaultCache;
  }

  const [controls, activeRows] = await Promise.all([
    getApiKeyControls(),
    db
      .select()
      .from(managedApiKeys)
      .where(eq(managedApiKeys.isActive, true))
      .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
    loadRuntimeSecretsMap().catch(() => ({})),
  ]);

  const managedGeminiKeys: ManagedPoolKeyShape[] = [];
  for (const row of activeRows) {
    if (row.provider !== 'GEMINI') continue;
    try {
      const apiKey = decryptApiKey(row.keyEncrypted);
      if (apiKey.trim()) {
        managedGeminiKeys.push({
          id: row.id,
          label: row.label,
          apiKey: apiKey.trim(),
          priority: row.priority,
          modelOverride: row.modelOverride,
          dailyQuotaLimit: row.dailyQuotaLimit,
          requestsToday: row.requestsToday,
          quotaDate: row.quotaDate,
          isActive: row.isActive,
          totalRequests: row.totalRequests,
          successCount: row.successCount,
          errorCount: row.errorCount,
          maxRetries: row.maxRetries,
          avgLatencyMs: row.avgLatencyMs,
          healthStatus: (row.healthStatus as ApiKeyHealthStatus) || 'HEALTHY',
          cooldownUntil: row.cooldownUntil,
          lastUsedAt: row.lastUsedAt,
        });
      }
    } catch {
      // Skip keys that cannot be decrypted with current server secret
    }
  }

  vaultCache = {
    controls,
    managedGeminiKeys,
    expiresAt: Date.now() + 5000,
  };
  return vaultCache;
}

export function isProviderControlEnabled(
  provider: ApiKeyProvider | string,
  controls?: Partial<ApiKeyControlsSettings> | null
): boolean {
  const key = provider.trim().toUpperCase();
  const fieldMap: Record<string, keyof ApiKeyControlsSettings> = {
    GEMINI: 'geminiEnabled',
    DEEPSEEK: 'deepseekEnabled',
    OPENAI: 'openaiEnabled',
    ANTHROPIC: 'anthropicEnabled',
    FREEMODEL: 'freemodelEnabled',
    TOGETHER: 'togetherEnabled',
    CEREBRAS: 'cerebrasEnabled',
    OLLAMA: 'ollamaEnabled',
    OPENROUTER: 'openRouterEnabled',
    OPENAI_COMPAT: 'openAiCompatEnabled',
    ARENA: 'arenaEnabled',
    GROQ: 'groqEnabled',
    XAI: 'xaiEnabled',
    TWELVE_DATA: 'twelveDataEnabled',
    YOUTUBE: 'youtubeEnabled',
    WHISPER_STT: 'whisperSttEnabled',
    GOOGLE_STT: 'googleSttEnabled',
    STRIPE: 'stripeEnabled',
  };
  const field = fieldMap[key];
  if (field && controls && typeof controls[field] === 'boolean') {
    return Boolean(controls[field]);
  }
  return isRuntimeItemEnabledSync(key);
}

export function hasCachedOrEnvGeminiKey(): boolean {
  if (vaultCache) {
    if (vaultCache.controls.maintenanceMode) return false;
    if (!isProviderControlEnabled('GEMINI', vaultCache.controls)) return false;
    const usable = vaultCache.managedGeminiKeys.some(
      (k) => k.isActive && k.healthStatus !== 'INVALID' && k.healthStatus !== 'DISABLED'
    );
    if (usable) return true;
    if (getDecryptedVaultSecretSync('GEMINI')) return true;
    if (vaultCache.controls.useEnvFallback && Boolean(process.env.GEMINI_API_KEY?.trim())) {
      return true;
    }
    return false;
  }
  if (!isRuntimeItemEnabledSync('GEMINI')) return false;
  if (getDecryptedVaultSecretSync('GEMINI')) return true;
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export interface ResolvedGeminiCandidate {
  source: 'USER' | 'MANAGED' | 'ENV';
  id?: string;
  label: string;
  apiKey: string;
  modelOverride?: string | null;
  maxRetries?: number;
}

export async function resolveGeminiKeyCandidates(
  userId?: number | null
): Promise<{
  maintenanceMode: boolean;
  autoRotateOnQuota: boolean;
  cooldownSeconds: number;
  rotationStrategy: ApiRotationStrategy;
  candidates: ResolvedGeminiCandidate[];
}> {
  const state = await refreshApiKeyCache();
  const strategy = state.controls.rotationStrategy || 'HEALTH_BASED_PRIORITY';
  const cooldownSeconds = state.controls.cooldownSeconds ?? 60;

  if (state.controls.maintenanceMode || !isProviderControlEnabled('GEMINI', state.controls)) {
    return {
      maintenanceMode: true,
      autoRotateOnQuota: state.controls.autoRotateOnQuota,
      cooldownSeconds,
      rotationStrategy: strategy,
      candidates: [],
    };
  }

  const candidates: ResolvedGeminiCandidate[] = [];

  // 1. Optional user-supplied personal key (only when enabled by Admin)
  if (userId && state.controls.allowUserBringOwnKey) {
    const [uKey] = await db
      .select()
      .from(userApiKeys)
      .where(eq(userApiKeys.userId, userId))
      .limit(1);
    if (uKey && uKey.isActive && uKey.provider === 'GEMINI') {
      try {
        const raw = decryptApiKey(uKey.keyEncrypted).trim();
        if (raw) {
          candidates.push({
            source: 'USER',
            id: uKey.id,
            label: uKey.label,
            apiKey: raw,
            maxRetries: 1,
          });
        }
      } catch {
        // Ignore undecryptable personal key
      }
    }
  }

  // 2. Admin-managed Gemini keys sorted by configured rotation strategy & health
  const cursor = roundRobinCursor;
  if (strategy === 'ROUND_ROBIN' && state.managedGeminiKeys.length > 0) {
    roundRobinCursor = (roundRobinCursor + 1) % Math.max(1, state.managedGeminiKeys.length);
  }
  const orderedManaged = orderManagedCandidates(state.managedGeminiKeys, strategy, cursor);

  const managedCandidates: ResolvedGeminiCandidate[] = orderedManaged.map((mk) => ({
    source: 'MANAGED',
    id: mk.id,
    label: mk.label,
    apiKey: mk.apiKey,
    modelOverride: mk.modelOverride,
    maxRetries: mk.maxRetries,
  }));

  const adminRuntimeSecretKey = getDecryptedVaultSecretSync('GEMINI');
  if (adminRuntimeSecretKey && !managedCandidates.some((c) => c.apiKey === adminRuntimeSecretKey)) {
    managedCandidates.push({
      source: 'MANAGED',
      label: 'Admin Control Center GEMINI Key',
      apiKey: adminRuntimeSecretKey,
      modelOverride: getEffectiveDefaultModelSync('GEMINI', '') || null,
      maxRetries: 2,
    });
  }

  // 3. Server environment GEMINI_API_KEY
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  const envCandidate: ResolvedGeminiCandidate | null =
    state.controls.useEnvFallback && envKey
      ? {
          source: 'ENV',
          label: 'Server Environment Key',
          apiKey: envKey,
          maxRetries: 1,
        }
      : null;

  if (state.controls.preferManagedKeysFirst) {
    candidates.push(...managedCandidates);
    if (envCandidate && !candidates.some((c) => c.apiKey === envCandidate.apiKey)) {
      candidates.push(envCandidate);
    }
  } else {
    if (envCandidate) candidates.push(envCandidate);
    for (const mc of managedCandidates) {
      if (!candidates.some((c) => c.apiKey === mc.apiKey)) {
        candidates.push(mc);
      }
    }
  }

  return {
    maintenanceMode: false,
    autoRotateOnQuota: state.controls.autoRotateOnQuota,
    cooldownSeconds,
    rotationStrategy: strategy,
    candidates,
  };
}

export async function recordManagedKeyUsage(
  keyId: string | undefined,
  source: 'USER' | 'MANAGED' | 'ENV',
  success: boolean,
  errorMessage?: string | null,
  options?: {
    latencyMs?: number;
    httpStatus?: number | null;
    nextHealthStatus?: ApiKeyHealthStatus | null;
    cooldownSeconds?: number;
  }
): Promise<void> {
  if (source !== 'MANAGED' || !keyId) return;
  const today = todayIsoDate();
  const latency = Math.max(0, Math.round(options?.latencyMs ?? 0));
  const now = new Date();
  const cooldownSec = Math.max(5, options?.cooldownSeconds ?? 60);

  try {
    const nextHealth: ApiKeyHealthStatus | null = success
      ? 'HEALTHY'
      : options?.nextHealthStatus ?? null;
    const cooldownUntilVal =
      !success && (nextHealth === 'RATE_LIMITED' || nextHealth === 'COOLDOWN')
        ? new Date(Date.now() + cooldownSec * 1000)
        : success
          ? null
          : undefined;

    await db
      .update(managedApiKeys)
      .set({
        requestsToday: sql`CASE WHEN ${managedApiKeys.quotaDate} = ${today} THEN ${managedApiKeys.requestsToday} + 1 ELSE 1 END`,
        quotaDate: today,
        totalRequests: sql`${managedApiKeys.totalRequests} + 1`,
        successCount: success ? sql`${managedApiKeys.successCount} + 1` : managedApiKeys.successCount,
        errorCount: success ? managedApiKeys.errorCount : sql`${managedApiKeys.errorCount} + 1`,
        avgLatencyMs:
          latency > 0
            ? sql`CASE WHEN ${managedApiKeys.avgLatencyMs} = 0 THEN ${latency} ELSE ROUND((${managedApiKeys.avgLatencyMs} * 0.75) + (${latency} * 0.25))::int END`
            : managedApiKeys.avgLatencyMs,
        lastUsedAt: now,
        ...(success ? { lastSuccessAt: now } : { lastFailureAt: now }),
        ...(options?.httpStatus !== undefined ? { lastHttpStatus: options.httpStatus } : {}),
        ...(nextHealth ? { healthStatus: nextHealth } : {}),
        ...(cooldownUntilVal !== undefined ? { cooldownUntil: cooldownUntilVal } : {}),
        lastError: success ? null : (errorMessage || 'Request failed').slice(0, 280),
        updatedAt: now,
      })
      .where(eq(managedApiKeys.id, keyId));

    if (!success && nextHealth) {
      invalidateApiKeyCache();
    }
  } catch (err) {
    console.error('Failed to record managed API key usage:', err);
  }
}

export async function recordFailoverEvent(params: {
  userId?: number | null;
  fromKeyId?: string | null;
  fromKeyLabel?: string | null;
  toKeyId?: string | null;
  toKeyLabel?: string | null;
  model: string;
  endpoint: string;
  httpStatus?: number | null;
  reason: string;
  latencyMs?: number;
}): Promise<void> {
  try {
    await db.insert(apiFailoverLogs).values({
      userId: params.userId ?? null,
      fromKeyId: params.fromKeyId ?? null,
      fromKeyLabel: params.fromKeyLabel ?? null,
      toKeyId: params.toKeyId ?? null,
      toKeyLabel: params.toKeyLabel ?? null,
      model: params.model.slice(0, 80),
      endpoint: params.endpoint.slice(0, 120),
      httpStatus: params.httpStatus ?? null,
      reason: params.reason.slice(0, 280),
      latencyMs: Math.max(0, Math.round(params.latencyMs ?? 0)),
    });
    if (params.fromKeyId) {
      await db
        .update(managedApiKeys)
        .set({
          failoverCount: sql`${managedApiKeys.failoverCount} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(managedApiKeys.id, params.fromKeyId));
    }
  } catch (err) {
    console.error('Failed to record failover event:', err);
  }
}

function toSafeManagedKeyInfo(row: typeof managedApiKeys.$inferSelect): ManagedApiKeyInfo {
  const today = todayIsoDate();
  let effectiveHealth = (row.healthStatus as ApiKeyHealthStatus) || 'HEALTHY';
  if (!row.isActive) {
    effectiveHealth = 'DISABLED';
  } else if (
    (effectiveHealth === 'COOLDOWN' || effectiveHealth === 'RATE_LIMITED') &&
    row.cooldownUntil &&
    row.cooldownUntil.getTime() <= Date.now()
  ) {
    effectiveHealth = 'HEALTHY';
  }

  return {
    id: row.id,
    label: row.label,
    provider: (row.provider as ApiKeyProvider) || 'GEMINI',
    keyMasked: row.keyMasked,
    isActive: row.isActive,
    priority: row.priority,
    modelOverride: row.modelOverride,
    dailyQuotaLimit: row.dailyQuotaLimit,
    requestsToday: row.quotaDate === today ? row.requestsToday : 0,
    quotaDate: row.quotaDate,
    totalRequests: row.totalRequests,
    successCount: row.successCount,
    errorCount: row.errorCount,
    failoverCount: row.failoverCount,
    maxRetries: row.maxRetries,
    avgLatencyMs: row.avgLatencyMs,
    healthStatus: effectiveHealth,
    cooldownUntil: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
    lastSuccessAt: row.lastSuccessAt ? row.lastSuccessAt.toISOString() : null,
    lastFailureAt: row.lastFailureAt ? row.lastFailureAt.toISOString() : null,
    lastHttpStatus: row.lastHttpStatus ?? null,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    lastTestStatus: (row.lastTestStatus as ManagedApiKeyInfo['lastTestStatus']) || 'UNTESTED',
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastError: row.lastError,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listManagedApiKeys(): Promise<{
  keys: ManagedApiKeyInfo[];
  controls: ApiKeyControlsSettings;
  envStatus: { configured: boolean; masked: string | null };
  twelveDataEnvStatus: { configured: boolean; masked: string | null };
}> {
  const [rows, controls] = await Promise.all([
    db
      .select()
      .from(managedApiKeys)
      .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
    getApiKeyControls(),
  ]);
  const envRaw = (process.env.GEMINI_API_KEY || '').trim();
  const tdEnvRaw = (process.env.TWELVE_DATA_API_KEY || '').trim();
  return {
    keys: rows.map(toSafeManagedKeyInfo),
    controls,
    envStatus: {
      configured: envRaw.length > 0,
      masked: envRaw ? maskApiKey(envRaw) : null,
    },
    twelveDataEnvStatus: {
      configured: tdEnvRaw.length > 0,
      masked: tdEnvRaw ? maskApiKey(tdEnvRaw) : null,
    },
  };
}

export async function createManagedApiKey(params: {
  label: string;
  provider: ApiKeyProvider;
  rawKey: string;
  priority?: number;
  isActive?: boolean;
  maxRetries?: number;
  modelOverride?: string | null;
  dailyQuotaLimit?: number | null;
  notes?: string;
  adminUserId: number;
}): Promise<ManagedApiKeyInfo> {
  const cleanKey = params.rawKey.trim();
  if (cleanKey.length < 8) {
    throw new Error('API key looks too short. Please enter a valid API key.');
  }
  const cleanLabel = params.label.trim().slice(0, 80);
  if (!cleanLabel) {
    throw new Error('Key label is required.');
  }
  const providerRaw = String(params.provider || 'GEMINI').trim().toUpperCase() as ApiKeyProvider;
  const provider: ApiKeyProvider = ALL_MANAGED_PROVIDERS.has(providerRaw) ? providerRaw : 'GEMINI';

  const isActive = params.isActive !== false;
  const maxRetries =
    params.maxRetries !== undefined && Number.isFinite(Number(params.maxRetries))
      ? Math.min(5, Math.max(0, Math.round(Number(params.maxRetries))))
      : 2;

  const [created] = await db
    .insert(managedApiKeys)
    .values({
      label: cleanLabel,
      provider,
      keyMasked: maskApiKey(cleanKey),
      keyEncrypted: encryptApiKey(cleanKey),
      isActive,
      healthStatus: isActive ? 'HEALTHY' : 'DISABLED',
      maxRetries,
      priority: Number.isFinite(Number(params.priority)) ? Number(params.priority) : 10,
      modelOverride: params.modelOverride?.trim() ? params.modelOverride.trim().slice(0, 64) : null,
      dailyQuotaLimit:
        params.dailyQuotaLimit && Number(params.dailyQuotaLimit) > 0
          ? Number(params.dailyQuotaLimit)
          : null,
      notes: (params.notes || '').trim().slice(0, 300),
      createdByAdminId: params.adminUserId,
    })
    .returning();

  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(created);
}

export async function updateManagedApiKey(
  id: string,
  patch: {
    label?: string;
    provider?: ApiKeyProvider;
    rawKey?: string;
    isActive?: boolean;
    priority?: number;
    maxRetries?: number;
    modelOverride?: string | null;
    dailyQuotaLimit?: number | null;
    notes?: string;
  }
): Promise<ManagedApiKeyInfo> {
  const updates: Partial<typeof managedApiKeys.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (typeof patch.label === 'string' && patch.label.trim()) {
    updates.label = patch.label.trim().slice(0, 80);
  }
  if (patch.provider) {
    const providerUpper = String(patch.provider).trim().toUpperCase() as ApiKeyProvider;
    if (ALL_MANAGED_PROVIDERS.has(providerUpper)) {
      updates.provider = providerUpper;
    }
  }
  if (typeof patch.rawKey === 'string' && patch.rawKey.trim()) {
    const clean = patch.rawKey.trim();
    if (clean.length < 8) throw new Error('Replacement API key is too short.');
    updates.keyMasked = maskApiKey(clean);
    updates.keyEncrypted = encryptApiKey(clean);
    updates.lastTestStatus = 'UNTESTED';
    updates.healthStatus = patch.isActive === false ? 'DISABLED' : 'HEALTHY';
    updates.cooldownUntil = null;
    updates.lastError = null;
  }
  if (typeof patch.isActive === 'boolean') {
    updates.isActive = patch.isActive;
    updates.healthStatus = patch.isActive ? 'HEALTHY' : 'DISABLED';
    if (patch.isActive) updates.cooldownUntil = null;
  }
  if (patch.priority !== undefined && Number.isFinite(Number(patch.priority))) {
    updates.priority = Number(patch.priority);
  }
  if (patch.maxRetries !== undefined && Number.isFinite(Number(patch.maxRetries))) {
    updates.maxRetries = Math.min(5, Math.max(0, Math.round(Number(patch.maxRetries))));
  }
  if (patch.modelOverride !== undefined) {
    updates.modelOverride = patch.modelOverride?.trim()
      ? patch.modelOverride.trim().slice(0, 64)
      : null;
  }
  if (patch.dailyQuotaLimit !== undefined) {
    updates.dailyQuotaLimit =
      patch.dailyQuotaLimit && Number(patch.dailyQuotaLimit) > 0
        ? Number(patch.dailyQuotaLimit)
        : null;
  }
  if (typeof patch.notes === 'string') {
    updates.notes = patch.notes.trim().slice(0, 300);
  }

  const [updated] = await db
    .update(managedApiKeys)
    .set(updates)
    .where(eq(managedApiKeys.id, id))
    .returning();

  if (!updated) throw new Error('API key not found.');
  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(updated);
}

export async function reorderManagedApiKeys(orderedIds: string[]): Promise<ManagedApiKeyInfo[]> {
  const cleanIds = orderedIds.map((id) => String(id).trim()).filter(Boolean);
  if (cleanIds.length === 0) {
    throw new Error('Ordered key IDs list cannot be empty.');
  }
  for (let i = 0; i < cleanIds.length; i++) {
    await db
      .update(managedApiKeys)
      .set({ priority: (i + 1) * 10, updatedAt: new Date() })
      .where(eq(managedApiKeys.id, cleanIds[i]));
  }
  invalidateApiKeyCache();
  const data = await listManagedApiKeys();
  return data.keys;
}

export async function resetManagedApiKeyUsage(id: string): Promise<ManagedApiKeyInfo> {
  const [updated] = await db
    .update(managedApiKeys)
    .set({
      requestsToday: 0,
      errorCount: 0,
      failoverCount: 0,
      healthStatus: 'HEALTHY',
      cooldownUntil: null,
      lastError: null,
      lastHttpStatus: null,
      quotaDate: todayIsoDate(),
      updatedAt: new Date(),
    })
    .where(eq(managedApiKeys.id, id))
    .returning();
  if (!updated) throw new Error('API key not found.');
  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(updated);
}

export async function deleteManagedApiKey(id: string): Promise<boolean> {
  const [deleted] = await db
    .delete(managedApiKeys)
    .where(eq(managedApiKeys.id, id))
    .returning();
  invalidateApiKeyCache();
  return Boolean(deleted);
}

export async function pingProviderApiKey(
  provider: ApiKeyProvider,
  rawKey: string
): Promise<{
  status: 'VALID' | 'INVALID' | 'RATE_LIMITED';
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  if (provider === 'GEMINI') {
    try {
      const ai = new GoogleGenAI({
        apiKey: rawKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: 'Reply with OK.',
        config: { maxOutputTokens: 4 },
      });
      return {
        status: 'VALID',
        latencyMs: Date.now() - started,
        message: 'Gemini API key verified and responding normally.',
      };
    } catch (err: unknown) {
      const httpStatus = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : String(err);
      if (httpStatus === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Key is valid, but currently rate-limited / quota exhausted.',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Gemini API rejected this key or it lacks access.',
      };
    }
  }

  if (provider === 'YOUTUBE') {
    try {
      const resp = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=id&maxResults=1&q=music&key=${encodeURIComponent(
          rawKey
        )}`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (resp.ok) {
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: 'YouTube Data API key verified.',
        };
      }
      if (resp.status === 429 || resp.status === 403) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: `YouTube API returned HTTP ${resp.status}.`,
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `YouTube API rejected this key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach YouTube API for key verification.',
      };
    }
  }

  if (provider === 'TWELVE_DATA') {
    try {
      const resp = await fetch('https://api.twelvedata.com/api_usage', {
        headers: {
          Accept: 'application/json',
          Authorization: `apikey ${rawKey.trim()}`,
        },
        signal: AbortSignal.timeout(8000),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        status?: string;
        code?: number;
        message?: string;
        current_usage?: number;
        plan_limit?: number;
        plan_category?: string;
      };
      if (resp.ok && json.status !== 'error') {
        const usageNote =
          typeof json.current_usage === 'number' && typeof json.plan_limit === 'number'
            ? ` Usage: ${json.current_usage}/${json.plan_limit} (${json.plan_category || 'standard'}).`
            : '';
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: `Twelve Data API key verified.${usageNote}`,
        };
      }
      if (resp.status === 429 || json.code === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Twelve Data key is valid, but currently rate-limited.',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Twelve Data API rejected this key.',
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach Twelve Data API for key verification.',
      };
    }
  }

  const openAiCompatPing = async (
    label: string,
    modelsUrl: string,
    extraHeaders?: Record<string, string>
  ): Promise<{ status: 'VALID' | 'INVALID' | 'RATE_LIMITED'; latencyMs: number; message: string }> => {
    try {
      const resp = await fetch(modelsUrl, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${rawKey.trim()}`,
          ...(extraHeaders || {}),
        },
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const json = (await resp.json().catch(() => ({}))) as { data?: unknown[] };
        const count = Array.isArray(json.data) ? json.data.length : 0;
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message:
            count > 0
              ? `${label} API key verified (${count} models accessible).`
              : `${label} API key verified and responding normally.`,
        };
      }
      if (resp.status === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: `${label} key is valid, but currently rate-limited (HTTP 429).`,
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `${label} API rejected this key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `Unable to reach ${label} API for verification.`,
      };
    }
  };

  if (provider === 'ARENA') {
    return openAiCompatPing('Arena.ai', `${getEffectiveBaseUrlSync('ARENA', 'https://api.arena.ai/v1')}/models`);
  }

  if (provider === 'GROQ') {
    return openAiCompatPing('Groq', `${getEffectiveBaseUrlSync('GROQ', 'https://api.groq.com/openai/v1')}/models`);
  }

  if (provider === 'XAI') {
    return openAiCompatPing('xAI (Grok)', 'https://api.x.ai/v1/models');
  }

  if (provider === 'OPENROUTER') {
    return openAiCompatPing('OpenRouter', 'https://openrouter.ai/api/v1/models', {
      'HTTP-Referer': getEffectiveAppUrlSync('https://faiza-ai.local'),
      'X-Title': 'FAIZA AI Admin Key Check',
    });
  }

  if (provider === 'OPENAI') {
    return openAiCompatPing('OpenAI', 'https://api.openai.com/v1/models');
  }

  if (provider === 'DEEPSEEK') {
    const dsBase = getEffectiveBaseUrlSync('DEEPSEEK', 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    return openAiCompatPing('DeepSeek', `${dsBase}/models`);
  }

  if (provider === 'TOGETHER') {
    return openAiCompatPing('Together AI', 'https://api.together.xyz/v1/models');
  }

  if (provider === 'CEREBRAS') {
    return openAiCompatPing('Cerebras', 'https://api.cerebras.ai/v1/models');
  }

  if (provider === 'FREEMODEL') {
    const fmBase = getEffectiveBaseUrlSync('FREEMODEL', 'https://api.freemodel.ai/v1').replace(/\/+$/, '');
    return openAiCompatPing('FreeModel', `${fmBase}/models`);
  }

  if (provider === 'OLLAMA') {
    const ollamaBase = getEffectiveBaseUrlSync('OLLAMA', 'https://ollama.com')
      .replace(/\/+$/, '')
      .replace(/\/v1$/i, '');
    return openAiCompatPing('Ollama', `${ollamaBase}/v1/models`);
  }

  if (provider === 'WHISPER_STT') {
    const whisperBase = getEffectiveBaseUrlSync('WHISPER_STT', 'https://api.openai.com/v1')
      .replace(/\/+$/, '')
      .replace(/\/audio\/transcriptions$/i, '');
    return openAiCompatPing('Whisper STT', `${whisperBase}/models`);
  }

  if (provider === 'GOOGLE_STT') {
    try {
      const resp = await fetch(
        `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(rawKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config: { encoding: 'LINEAR16', sampleRateHertz: 16000, languageCode: 'en-US' },
            audio: {},
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (resp.status === 400 || resp.ok) {
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: 'Google Cloud STT API key verified (Speech API reachable).',
        };
      }
      if (resp.status === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Google Cloud STT key is rate-limited (HTTP 429).',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `Google Cloud STT rejected this key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach Google Cloud Speech API.',
      };
    }
  }

  if (provider === 'STRIPE') {
    try {
      const resp = await fetch('https://api.stripe.com/v1/balance', {
        headers: { Authorization: `Bearer ${rawKey.trim()}` },
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: 'Stripe Secret Key verified and responding normally.',
        };
      }
      if (resp.status === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Stripe API rate-limited (HTTP 429).',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `Stripe rejected this secret key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach Stripe API for verification.',
      };
    }
  }

  if (provider === 'ANTHROPIC') {
    try {
      const resp = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          Accept: 'application/json',
          'x-api-key': rawKey.trim(),
          'anthropic-version': '2023-06-01',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: 'Anthropic Claude API key verified and responding normally.',
        };
      }
      if (resp.status === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Anthropic API key is valid but currently rate-limited (HTTP 429).',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `Anthropic rejected this key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach Anthropic API for verification.',
      };
    }
  }

  if (provider === 'OPENAI_COMPAT') {
    const rawBase = getEffectiveBaseUrlSync('OPENAI_COMPAT', '').replace(/\/+$/, '');
    if (rawBase && validateSafeExternalHttpsUrl(rawBase)) {
      return openAiCompatPing('OpenAI-Compatible', `${rawBase}/models`);
    }
    return {
      status: rawKey.trim().length >= 8 ? 'VALID' : 'INVALID',
      latencyMs: Date.now() - started,
      message: 'OpenAI-compatible key stored and encrypted (configure HTTPS Base URL below for live ping).',
    };
  }

  return {
    status: rawKey.trim().length >= 8 ? 'VALID' : 'INVALID',
    latencyMs: Date.now() - started,
    message: 'Custom API key stored and encrypted on server.',
  };
}

export interface DecryptedProviderKeyCandidate {
  id: string;
  label: string;
  provider: ApiKeyProvider;
  apiKey: string;
  priority: number;
  modelOverride: string | null;
}

/**
 * Returns ALL active, non-quota-exceeded keys for a given provider ordered by
 * health status, cooldown expiration, and admin priority so callers can rotate
 * and fail over automatically across multiple keys.
 */
export async function resolveUnifiedProviderKey(
  provider: ApiKeyProvider,
  envVarName?: string
): Promise<string | null> {
  const [controls] = await Promise.all([
    getApiKeyControls().catch(() => DEFAULT_API_KEY_CONTROLS),
    loadRuntimeSecretsMap().catch(() => ({})),
  ]);
  if (!isProviderControlEnabled(provider, controls)) {
    return null;
  }

  const managed = await listActiveProviderKeys(provider).catch(() => []);
  const managedKey = managed.length > 0 && managed[0].apiKey?.trim() ? managed[0].apiKey.trim() : null;
  const adminSecretKey = getDecryptedVaultSecretSync(provider);
  const envVal = envVarName ? (process.env[envVarName] || '').trim() || null : null;

  if (controls.preferManagedKeysFirst) {
    if (managedKey) return managedKey;
    if (adminSecretKey) return adminSecretKey;
    if (controls.useEnvFallback && envVal) return envVal;
    return null;
  }

  if (controls.useEnvFallback && envVal) return envVal;
  if (managedKey) return managedKey;
  if (adminSecretKey) return adminSecretKey;
  return null;
}

export async function listActiveProviderKeys(
  provider: ApiKeyProvider
): Promise<DecryptedProviderKeyCandidate[]> {
  try {
    const [rows] = await Promise.all([
      db
        .select()
        .from(managedApiKeys)
        .where(and(eq(managedApiKeys.provider, provider), eq(managedApiKeys.isActive, true)))
        .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
      loadRuntimeSecretsMap().catch(() => ({})),
    ]);

    const now = Date.now();
    const today = todayIsoDate();

    const candidates: Array<DecryptedProviderKeyCandidate & { score: number }> = [];
    for (const row of rows) {
      if (row.dailyQuotaLimit && row.quotaDate === today && row.requestsToday >= row.dailyQuotaLimit) {
        continue;
      }
      const inCooldown = row.cooldownUntil ? new Date(row.cooldownUntil).getTime() > now : false;
      const health = (row.healthStatus as ApiKeyHealthStatus) || 'HEALTHY';
      if (health === 'INVALID') continue;

      let apiKey = '';
      try {
        apiKey = decryptApiKey(row.keyEncrypted).trim();
      } catch {
        continue;
      }
      if (!apiKey) continue;

      const score = inCooldown ? 10_000 + row.priority : health === 'RATE_LIMITED' ? 5_000 + row.priority : row.priority;
      candidates.push({
        id: row.id,
        label: row.label,
        provider,
        apiKey,
        priority: row.priority,
        modelOverride: row.modelOverride,
        score,
      });
    }

    const runtimeVaultKey = getDecryptedVaultSecretSync(provider);
    if (runtimeVaultKey && !candidates.some((c) => c.apiKey === runtimeVaultKey)) {
      candidates.push({
        id: `vault:${provider}`,
        label: `Admin Control ${provider}`,
        provider,
        apiKey: runtimeVaultKey,
        priority: 500,
        modelOverride: getEffectiveDefaultModelSync(provider, '') || null,
        score: 500,
      });
    }

    candidates.sort((a, b) => a.score - b.score);
    return candidates.map(({ score: _score, ...rest }) => rest);
  } catch {
    return [];
  }
}

export async function testAllManagedApiKeys(): Promise<{
  keys: ManagedApiKeyInfo[];
  summary: { total: number; valid: number; rateLimited: number; invalid: number };
}> {
  const rows = await db
    .select({ id: managedApiKeys.id })
    .from(managedApiKeys)
    .orderBy(asc(managedApiKeys.priority));

  let valid = 0;
  let rateLimited = 0;
  let invalid = 0;

  // Bounded batches of 4 to avoid overwhelming upstream APIs
  const batchSize = 4;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map((r) =>
        testManagedApiKey(r.id).catch(() => ({
          testResult: { status: 'INVALID' as const, latencyMs: 0, message: 'Test failed.' },
        }))
      )
    );
    for (const res of results) {
      if (res.testResult.status === 'VALID') valid += 1;
      else if (res.testResult.status === 'RATE_LIMITED') rateLimited += 1;
      else invalid += 1;
    }
  }

  const latest = await listManagedApiKeys();
  return {
    keys: latest.keys,
    summary: { total: rows.length, valid, rateLimited, invalid },
  };
}

export interface ProviderPoolStatusEntry {
  provider: ApiKeyProvider;
  label: string;
  enabled: boolean;
  totalKeys: number;
  healthyKeys: number;
  rateLimitedOrCooldownKeys: number;
  invalidKeys: number;
  hasEnvKey: boolean;
  defaultEndpoint: string;
}

export async function getProviderPoolSummary(): Promise<ProviderPoolStatusEntry[]> {
  const [controls, data] = await Promise.all([
    getApiKeyControls(),
    listManagedApiKeys(),
    loadRuntimeSecretsMap().catch(() => ({})),
  ]);
  const now = Date.now();

  const specs: Array<{
    provider: ApiKeyProvider;
    label: string;
    enabled: boolean;
    hasEnvKey: boolean;
    defaultEndpoint: string;
  }> = [
    {
      provider: 'GEMINI',
      label: 'Gemini API',
      enabled: isProviderControlEnabled('GEMINI', controls),
      hasEnvKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      defaultEndpoint: 'Google GenAI',
    },
    {
      provider: 'DEEPSEEK',
      label: 'DeepSeek AI',
      enabled: isProviderControlEnabled('DEEPSEEK', controls),
      hasEnvKey: Boolean(process.env.DEEPSEEK_API_KEY?.trim()),
      defaultEndpoint: getEffectiveBaseUrlSync('DEEPSEEK', 'https://api.deepseek.com/v1'),
    },
    {
      provider: 'FREEMODEL',
      label: 'FreeModel',
      enabled: isProviderControlEnabled('FREEMODEL', controls),
      hasEnvKey: Boolean(process.env.FREEMODEL_API_KEY?.trim()),
      defaultEndpoint: getEffectiveBaseUrlSync('FREEMODEL', 'https://api.freemodel.ai/v1'),
    },
    {
      provider: 'OPENROUTER',
      label: 'OpenRouter',
      enabled: isProviderControlEnabled('OPENROUTER', controls),
      hasEnvKey: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      defaultEndpoint: 'https://openrouter.ai/api/v1',
    },
    {
      provider: 'OPENAI',
      label: 'OpenAI',
      enabled: isProviderControlEnabled('OPENAI', controls),
      hasEnvKey: Boolean(process.env.OPENAI_API_KEY?.trim()),
      defaultEndpoint: 'https://api.openai.com/v1',
    },
    {
      provider: 'ANTHROPIC',
      label: 'Anthropic Claude',
      enabled: isProviderControlEnabled('ANTHROPIC', controls),
      hasEnvKey: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      defaultEndpoint: 'https://api.anthropic.com/v1',
    },
    {
      provider: 'XAI',
      label: 'xAI (Grok)',
      enabled: isProviderControlEnabled('XAI', controls),
      hasEnvKey: Boolean(process.env.XAI_API_KEY?.trim()),
      defaultEndpoint: 'https://api.x.ai/v1',
    },
    {
      provider: 'GROQ',
      label: 'Groq',
      enabled: isProviderControlEnabled('GROQ', controls),
      hasEnvKey: Boolean(process.env.GROQ_API_KEY?.trim()),
      defaultEndpoint: getEffectiveBaseUrlSync('GROQ', 'https://api.groq.com/openai/v1'),
    },
    {
      provider: 'TOGETHER',
      label: 'Together AI',
      enabled: isProviderControlEnabled('TOGETHER', controls),
      hasEnvKey: Boolean(process.env.TOGETHER_API_KEY?.trim()),
      defaultEndpoint: 'https://api.together.xyz/v1',
    },
    {
      provider: 'CEREBRAS',
      label: 'Cerebras',
      enabled: isProviderControlEnabled('CEREBRAS', controls),
      hasEnvKey: Boolean(process.env.CEREBRAS_API_KEY?.trim()),
      defaultEndpoint: 'https://api.cerebras.ai/v1',
    },
    {
      provider: 'ARENA',
      label: 'Arena.ai',
      enabled: isProviderControlEnabled('ARENA', controls),
      hasEnvKey: Boolean(process.env.ARENA_API_KEY?.trim()),
      defaultEndpoint: 'https://api.arena.ai/v1',
    },
    {
      provider: 'OPENAI_COMPAT',
      label: 'OpenAI-Compatible',
      enabled: isProviderControlEnabled('OPENAI_COMPAT', controls),
      hasEnvKey: Boolean(process.env.OPENAI_COMPAT_API_KEY?.trim()),
      defaultEndpoint: getEffectiveBaseUrlSync('OPENAI_COMPAT', '') || 'Set HTTPS Base URL below',
    },
  ];

  return specs.map((spec) => {
    const keys = data.keys.filter((k) => k.provider === spec.provider && k.isActive);
    const hasAdminSecret = Boolean(getDecryptedVaultSecretSync(spec.provider));
    let healthyKeys = 0;
    let rateLimitedOrCooldownKeys = 0;
    let invalidKeys = 0;
    for (const k of keys) {
      const inCooldown = k.cooldownUntil ? new Date(k.cooldownUntil).getTime() > now : false;
      if (k.healthStatus === 'INVALID') invalidKeys += 1;
      else if (inCooldown || k.healthStatus === 'RATE_LIMITED' || k.healthStatus === 'COOLDOWN') {
        rateLimitedOrCooldownKeys += 1;
      } else healthyKeys += 1;
    }
    if (healthyKeys === 0 && hasAdminSecret) {
      healthyKeys = 1;
    }
    return {
      ...spec,
      totalKeys: keys.length + (hasAdminSecret && keys.length === 0 ? 1 : 0),
      healthyKeys,
      rateLimitedOrCooldownKeys,
      invalidKeys,
    };
  });
}

export async function testManagedApiKey(id: string): Promise<{
  key: ManagedApiKeyInfo;
  testResult: { status: string; latencyMs: number; message: string };
}> {
  const [row] = await db
    .select()
    .from(managedApiKeys)
    .where(eq(managedApiKeys.id, id))
    .limit(1);
  if (!row) throw new Error('API key not found.');

  const rawKey = decryptApiKey(row.keyEncrypted);
  const testResult = await pingProviderApiKey((row.provider as ApiKeyProvider) || 'GEMINI', rawKey);

  const nextHealth: ApiKeyHealthStatus =
    !row.isActive
      ? 'DISABLED'
      : testResult.status === 'VALID'
        ? 'HEALTHY'
        : testResult.status === 'RATE_LIMITED'
          ? 'RATE_LIMITED'
          : 'INVALID';

  const [updated] = await db
    .update(managedApiKeys)
    .set({
      lastTestStatus: testResult.status,
      lastTestedAt: new Date(),
      healthStatus: nextHealth,
      cooldownUntil: nextHealth === 'HEALTHY' ? null : row.cooldownUntil,
      avgLatencyMs: testResult.status === 'VALID' && testResult.latencyMs > 0 ? testResult.latencyMs : row.avgLatencyMs,
      lastError: testResult.status === 'VALID' ? null : testResult.message,
      updatedAt: new Date(),
    })
    .where(eq(managedApiKeys.id, id))
    .returning();

  invalidateApiKeyCache();
  return {
    key: toSafeManagedKeyInfo(updated),
    testResult,
  };
}

// ---------------- DYNAMIC MODEL INFRASTRUCTURE & FEATURE FLAGS ----------------

export async function getModelInfrastructureConfig(): Promise<ModelInfrastructureConfig> {
  if (modelConfigCache && modelConfigCache.expiresAt > Date.now()) {
    return modelConfigCache.value;
  }

  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, MODEL_CONFIG_KEY))
    .limit(1);

  const raw = (row?.value || {}) as Partial<ModelInfrastructureConfig>;
  const pickAllowed = (val: unknown, allowed: Set<string>, fallback: string) =>
    typeof val === 'string' && allowed.has(val) ? val : fallback;

  const fallbackChain = Array.isArray(raw.fallbackChain)
    ? raw.fallbackChain.filter((m): m is string => typeof m === 'string' && ALLOWED_TEXT_MODEL_SET.has(m))
    : DEFAULT_MODEL_CONFIG.fallbackChain;

  const disabledModels = Array.isArray(raw.disabledModels)
    ? raw.disabledModels.filter((m): m is string => typeof m === 'string')
    : [];

  const config: ModelInfrastructureConfig = {
    defaultChatModel: pickAllowed(
      raw.defaultChatModel,
      ALLOWED_TEXT_MODEL_SET,
      DEFAULT_MODEL_CONFIG.defaultChatModel
    ),
    fastModel: pickAllowed(raw.fastModel, ALLOWED_TEXT_MODEL_SET, DEFAULT_MODEL_CONFIG.fastModel),
    deepModel: pickAllowed(raw.deepModel, ALLOWED_TEXT_MODEL_SET, DEFAULT_MODEL_CONFIG.deepModel),
    conversationModel: pickAllowed(
      raw.conversationModel,
      ALLOWED_TEXT_MODEL_SET,
      DEFAULT_MODEL_CONFIG.conversationModel
    ),
    ttsModel: pickAllowed(raw.ttsModel, ALLOWED_TTS_MODEL_SET, DEFAULT_MODEL_CONFIG.ttsModel),
    ttsFallbackModel: pickAllowed(
      raw.ttsFallbackModel,
      ALLOWED_TTS_MODEL_SET,
      DEFAULT_MODEL_CONFIG.ttsFallbackModel
    ),
    liveVoiceModel: pickAllowed(
      raw.liveVoiceModel,
      ALLOWED_LIVE_MODEL_SET,
      DEFAULT_MODEL_CONFIG.liveVoiceModel
    ),
    liveVoiceFallbackModel: pickAllowed(
      raw.liveVoiceFallbackModel,
      ALLOWED_LIVE_MODEL_SET,
      DEFAULT_MODEL_CONFIG.liveVoiceFallbackModel
    ),
    transcribeModel: pickAllowed(
      raw.transcribeModel,
      ALLOWED_TRANSCRIBE_MODEL_SET,
      DEFAULT_MODEL_CONFIG.transcribeModel
    ),
    fallbackChain: fallbackChain.length > 0 ? fallbackChain : DEFAULT_MODEL_CONFIG.fallbackChain,
    disabledModels,
  };

  modelConfigCache = { value: config, expiresAt: Date.now() + 5000 };
  return config;
}

export async function updateModelInfrastructureConfig(
  patch: Partial<ModelInfrastructureConfig>
): Promise<ModelInfrastructureConfig> {
  const current = await getModelInfrastructureConfig();
  const pickAllowed = (val: unknown, allowed: Set<string>, fallback: string) =>
    typeof val === 'string' && allowed.has(val) ? val : fallback;

  const nextFallbackChain = Array.isArray(patch.fallbackChain)
    ? Array.from(
        new Set(
          patch.fallbackChain.filter((m): m is string => typeof m === 'string' && ALLOWED_TEXT_MODEL_SET.has(m))
        )
      )
    : current.fallbackChain;

  const nextDisabled = Array.isArray(patch.disabledModels)
    ? Array.from(new Set(patch.disabledModels.filter((m): m is string => typeof m === 'string')))
    : current.disabledModels;

  const next: ModelInfrastructureConfig = {
    defaultChatModel: pickAllowed(patch.defaultChatModel, ALLOWED_TEXT_MODEL_SET, current.defaultChatModel),
    fastModel: pickAllowed(patch.fastModel, ALLOWED_TEXT_MODEL_SET, current.fastModel),
    deepModel: pickAllowed(patch.deepModel, ALLOWED_TEXT_MODEL_SET, current.deepModel),
    conversationModel: pickAllowed(patch.conversationModel, ALLOWED_TEXT_MODEL_SET, current.conversationModel),
    ttsModel: pickAllowed(patch.ttsModel, ALLOWED_TTS_MODEL_SET, current.ttsModel),
    ttsFallbackModel: pickAllowed(patch.ttsFallbackModel, ALLOWED_TTS_MODEL_SET, current.ttsFallbackModel),
    liveVoiceModel: pickAllowed(patch.liveVoiceModel, ALLOWED_LIVE_MODEL_SET, current.liveVoiceModel),
    liveVoiceFallbackModel: pickAllowed(
      patch.liveVoiceFallbackModel,
      ALLOWED_LIVE_MODEL_SET,
      current.liveVoiceFallbackModel
    ),
    transcribeModel: pickAllowed(patch.transcribeModel, ALLOWED_TRANSCRIBE_MODEL_SET, current.transcribeModel),
    fallbackChain: nextFallbackChain.length > 0 ? nextFallbackChain : current.fallbackChain,
    disabledModels: nextDisabled,
  };

  await db
    .insert(systemSettings)
    .values({
      key: MODEL_CONFIG_KEY,
      value: next as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  modelConfigCache = { value: next, expiresAt: Date.now() + 5000 };
  return next;
}

export async function getFeatureFlagsConfig(): Promise<FeatureFlagsConfig> {
  if (featureFlagsCache && featureFlagsCache.expiresAt > Date.now()) {
    return featureFlagsCache.value;
  }

  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, FEATURE_FLAGS_KEY))
    .limit(1);

  const raw = (row?.value || {}) as Partial<FeatureFlagsConfig>;
  const flags: FeatureFlagsConfig = {
    voiceAssistant:
      raw.voiceAssistant !== undefined ? Boolean(raw.voiceAssistant) : DEFAULT_FEATURE_FLAGS.voiceAssistant,
    floatingCompanion:
      raw.floatingCompanion !== undefined
        ? Boolean(raw.floatingCompanion)
        : DEFAULT_FEATURE_FLAGS.floatingCompanion,
    proactiveIntelligence:
      raw.proactiveIntelligence !== undefined
        ? Boolean(raw.proactiveIntelligence)
        : DEFAULT_FEATURE_FLAGS.proactiveIntelligence,
    businessmanMode:
      raw.businessmanMode !== undefined ? Boolean(raw.businessmanMode) : DEFAULT_FEATURE_FLAGS.businessmanMode,
    islamicMode: raw.islamicMode !== undefined ? Boolean(raw.islamicMode) : DEFAULT_FEATURE_FLAGS.islamicMode,
    savageEngine:
      raw.savageEngine !== undefined ? Boolean(raw.savageEngine) : DEFAULT_FEATURE_FLAGS.savageEngine,
    tradingVision:
      raw.tradingVision !== undefined ? Boolean(raw.tradingVision) : DEFAULT_FEATURE_FLAGS.tradingVision,
    screenVision:
      raw.screenVision !== undefined ? Boolean(raw.screenVision) : DEFAULT_FEATURE_FLAGS.screenVision,
    gmailIntegration:
      raw.gmailIntegration !== undefined
        ? Boolean(raw.gmailIntegration)
        : DEFAULT_FEATURE_FLAGS.gmailIntegration,
    companionBehaviors:
      raw.companionBehaviors !== undefined
        ? Boolean(raw.companionBehaviors)
        : DEFAULT_FEATURE_FLAGS.companionBehaviors,
  };

  featureFlagsCache = { value: flags, expiresAt: Date.now() + 5000 };
  return flags;
}

export async function updateFeatureFlagsConfig(
  patch: Partial<FeatureFlagsConfig>
): Promise<FeatureFlagsConfig> {
  const current = await getFeatureFlagsConfig();
  const next: FeatureFlagsConfig = {
    voiceAssistant: typeof patch.voiceAssistant === 'boolean' ? patch.voiceAssistant : current.voiceAssistant,
    floatingCompanion:
      typeof patch.floatingCompanion === 'boolean' ? patch.floatingCompanion : current.floatingCompanion,
    proactiveIntelligence:
      typeof patch.proactiveIntelligence === 'boolean'
        ? patch.proactiveIntelligence
        : current.proactiveIntelligence,
    businessmanMode:
      typeof patch.businessmanMode === 'boolean' ? patch.businessmanMode : current.businessmanMode,
    islamicMode: typeof patch.islamicMode === 'boolean' ? patch.islamicMode : current.islamicMode,
    savageEngine: typeof patch.savageEngine === 'boolean' ? patch.savageEngine : current.savageEngine,
    tradingVision: typeof patch.tradingVision === 'boolean' ? patch.tradingVision : current.tradingVision,
    screenVision: typeof patch.screenVision === 'boolean' ? patch.screenVision : current.screenVision,
    gmailIntegration:
      typeof patch.gmailIntegration === 'boolean' ? patch.gmailIntegration : current.gmailIntegration,
    companionBehaviors:
      typeof patch.companionBehaviors === 'boolean'
        ? patch.companionBehaviors
        : current.companionBehaviors,
  };

  await db
    .insert(systemSettings)
    .values({
      key: FEATURE_FLAGS_KEY,
      value: next as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  featureFlagsCache = { value: next, expiresAt: Date.now() + 5000 };
  return next;
}

const VALID_SAVAGE_VOICES_SET = new Set<SavageVoicePersonality>([
  'Savage Queen',
  'Playful Menace',
  'Deadpan Sarcastic',
  'Velvet Villain',
]);

export async function getSavageEngineAdminConfig(): Promise<SavageEngineAdminConfig> {
  if (savageConfigCache && savageConfigCache.expiresAt > Date.now()) {
    return savageConfigCache.value;
  }

  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, SAVAGE_ENGINE_KEY))
    .limit(1);

  const raw = (row?.value || {}) as Partial<SavageEngineAdminConfig>;
  const rawStyles = Array.isArray(raw.availableStyles)
    ? Array.from(
        new Set(
          raw.availableStyles
            .map((s) => normalizeSavageStyle(s))
            .filter((s): s is SavageRoastStyle => s !== 'Auto')
        )
      )
    : [...SAVAGE_15_STYLES];

  const config: SavageEngineAdminConfig = {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : DEFAULT_SAVAGE_ENGINE_CONFIG.enabled,
    defaultIntensity: normalizeSavageIntensity(raw.defaultIntensity ?? DEFAULT_SAVAGE_ENGINE_CONFIG.defaultIntensity),
    availableStyles: rawStyles.length > 0 ? rawStyles : [...SAVAGE_15_STYLES],
    defaultVoicePersonality: VALID_SAVAGE_VOICES_SET.has(raw.defaultVoicePersonality as SavageVoicePersonality)
      ? (raw.defaultVoicePersonality as SavageVoicePersonality)
      : DEFAULT_SAVAGE_ENGINE_CONFIG.defaultVoicePersonality,
    comedyMemoryEnabled:
      raw.comedyMemoryEnabled !== undefined
        ? Boolean(raw.comedyMemoryEnabled)
        : DEFAULT_SAVAGE_ENGINE_CONFIG.comedyMemoryEnabled,
    autoSeriousProtection:
      raw.autoSeriousProtection !== undefined
        ? Boolean(raw.autoSeriousProtection)
        : DEFAULT_SAVAGE_ENGINE_CONFIG.autoSeriousProtection,
    updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : undefined,
  };

  savageConfigCache = { value: config, expiresAt: Date.now() + 5000 };
  return config;
}

export async function updateSavageEngineAdminConfig(
  patch: Partial<SavageEngineAdminConfig>
): Promise<SavageEngineAdminConfig> {
  const current = await getSavageEngineAdminConfig();

  const nextStyles = Array.isArray(patch.availableStyles)
    ? Array.from(
        new Set(
          patch.availableStyles
            .map((s) => normalizeSavageStyle(s))
            .filter((s): s is SavageRoastStyle => s !== 'Auto')
        )
      )
    : current.availableStyles;

  const next: SavageEngineAdminConfig = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    defaultIntensity:
      patch.defaultIntensity !== undefined
        ? normalizeSavageIntensity(patch.defaultIntensity)
        : current.defaultIntensity,
    availableStyles: nextStyles.length > 0 ? nextStyles : current.availableStyles,
    defaultVoicePersonality:
      typeof patch.defaultVoicePersonality === 'string' &&
      VALID_SAVAGE_VOICES_SET.has(patch.defaultVoicePersonality as SavageVoicePersonality)
        ? (patch.defaultVoicePersonality as SavageVoicePersonality)
        : current.defaultVoicePersonality,
    comedyMemoryEnabled:
      typeof patch.comedyMemoryEnabled === 'boolean'
        ? patch.comedyMemoryEnabled
        : current.comedyMemoryEnabled,
    autoSeriousProtection:
      typeof patch.autoSeriousProtection === 'boolean'
        ? patch.autoSeriousProtection
        : current.autoSeriousProtection,
    updatedAt: new Date().toISOString(),
  };

  await db
    .insert(systemSettings)
    .values({
      key: SAVAGE_ENGINE_KEY,
      value: next as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  // Sync top-level feature flag when admin toggles enabled on Savage Engine tab
  if (typeof patch.enabled === 'boolean') {
    await updateFeatureFlagsConfig({ savageEngine: patch.enabled });
  }

  savageConfigCache = { value: next, expiresAt: Date.now() + 5000 };
  return next;
}

export async function getSavageAnalyticsSnapshot(rangeDaysRaw = 7): Promise<SavageAnalyticsSnapshot> {
  const rangeDays = rangeDaysRaw === 30 ? 30 : rangeDaysRaw === 14 ? 14 : 7;
  const startDate = new Date();
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - (rangeDays - 1));

  const [usageRows, comedyMemRows, prefRows, errRows] = await Promise.all([
    db
      .select({
        status: usageLogs.status,
        latencyMs: usageLogs.latencyMs,
      })
      .from(usageLogs)
      .where(
        and(
          gte(usageLogs.createdAt, startDate),
          sql`${usageLogs.endpoint} like '%savage%'`
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(memories)
      .where(eq(memories.memoryType, 'COMEDY')),
    db
      .select({
        userId: userPreferences.userId,
        savageModeEnabled: userPreferences.savageModeEnabled,
        savageStyle: userPreferences.savageStyle,
        savageIntensity: userPreferences.savageIntensity,
      })
      .from(userPreferences)
      .where(eq(userPreferences.savageModeEnabled, true)),
    db
      .select({
        id: usageLogs.id,
        endpoint: usageLogs.endpoint,
        model: usageLogs.model,
        errorMessage: usageLogs.errorMessage,
        createdAt: usageLogs.createdAt,
      })
      .from(usageLogs)
      .where(
        and(
          gte(usageLogs.createdAt, startDate),
          eq(usageLogs.status, 'error'),
          sql`${usageLogs.endpoint} like '%savage%'`
        )
      )
      .orderBy(desc(usageLogs.createdAt))
      .limit(12),
  ]);

  let successCount = 0;
  let errorCount = 0;
  let totalLatency = 0;
  for (const r of usageRows) {
    if (r.status === 'success') successCount += 1;
    else errorCount += 1;
    totalLatency += Number(r.latencyMs) || 0;
  }

  const styleMap = new Map<string, number>();
  const intensityMap = new Map<number, number>();
  for (const p of prefRows) {
    const st = normalizeSavageStyle(p.savageStyle);
    styleMap.set(st, (styleMap.get(st) || 0) + 1);
    const lvl = normalizeSavageIntensity(p.savageIntensity);
    intensityMap.set(lvl, (intensityMap.get(lvl) || 0) + 1);
  }

  return {
    rangeDays,
    totalSavageRequests: usageRows.length,
    successCount,
    errorCount,
    avgLatencyMs: usageRows.length > 0 ? Math.round(totalLatency / usageRows.length) : 0,
    comedyMemoriesStored: comedyMemRows[0]?.count ?? 0,
    activeSavageUsersCount: prefRows.length,
    styleBreakdown: Array.from(styleMap.entries())
      .map(([style, count]) => ({ style, count }))
      .sort((a, b) => b.count - a.count),
    intensityBreakdown: Array.from(intensityMap.entries())
      .map(([intensity, count]) => ({ intensity, count }))
      .sort((a, b) => a.intensity - b.intensity),
    recentErrors: errRows.map((e) => ({
      id: e.id,
      endpoint: e.endpoint,
      model: e.model,
      errorMessage: e.errorMessage ?? null,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

// ---------------- AI ANALYTICS & FAILOVER AUDIT ----------------

export async function getAiAnalyticsDashboard(
  rangeDaysRaw = 7,
  keyIdFilter?: string | null
): Promise<AiAnalyticsDashboard> {
  const rangeDays = rangeDaysRaw === 30 ? 30 : rangeDaysRaw === 14 ? 14 : 7;
  const startDate = new Date();
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - (rangeDays - 1));

  const usageWhere = keyIdFilter
    ? and(gte(usageLogs.createdAt, startDate), eq(usageLogs.keyId, keyIdFilter))
    : gte(usageLogs.createdAt, startDate);

  const [usageRows, keyRows, failoverRows, recentErrorRows] = await Promise.all([
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${usageLogs.createdAt}), 'YYYY-MM-DD')`,
        model: usageLogs.model,
        status: usageLogs.status,
        count: sql<number>`count(*)::int`,
        avgLatency: sql<number>`coalesce(round(avg(${usageLogs.latencyMs})), 0)::int`,
      })
      .from(usageLogs)
      .where(usageWhere)
      .groupBy(
        sql`date_trunc('day', ${usageLogs.createdAt})`,
        usageLogs.model,
        usageLogs.status
      ),
    db
      .select()
      .from(managedApiKeys)
      .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(apiFailoverLogs)
      .where(gte(apiFailoverLogs.createdAt, startDate)),
    db
      .select({
        id: usageLogs.id,
        model: usageLogs.model,
        endpoint: usageLogs.endpoint,
        latencyMs: usageLogs.latencyMs,
        errorMessage: usageLogs.errorMessage,
        createdAt: usageLogs.createdAt,
      })
      .from(usageLogs)
      .where(and(usageWhere, eq(usageLogs.status, 'error')))
      .orderBy(desc(usageLogs.createdAt))
      .limit(15),
  ]);

  let totalRequests = 0;
  let successCount = 0;
  let errorCount = 0;
  let weightedLatencySum = 0;

  const dailyMap = new Map<
    string,
    { total: number; success: number; error: number; latencySum: number }
  >();
  const modelMap = new Map<
    string,
    { total: number; success: number; error: number; latencySum: number }
  >();

  for (const row of usageRows) {
    const cnt = Number(row.count) || 0;
    const avgLat = Number(row.avgLatency) || 0;
    const isSuccess = row.status === 'success';
    totalRequests += cnt;
    if (isSuccess) successCount += cnt;
    else errorCount += cnt;
    weightedLatencySum += avgLat * cnt;

    const dEntry = dailyMap.get(row.day) || { total: 0, success: 0, error: 0, latencySum: 0 };
    dEntry.total += cnt;
    if (isSuccess) dEntry.success += cnt;
    else dEntry.error += cnt;
    dEntry.latencySum += avgLat * cnt;
    dailyMap.set(row.day, dEntry);

    const mEntry = modelMap.get(row.model) || { total: 0, success: 0, error: 0, latencySum: 0 };
    mEntry.total += cnt;
    if (isSuccess) mEntry.success += cnt;
    else mEntry.error += cnt;
    mEntry.latencySum += avgLat * cnt;
    modelMap.set(row.model, mEntry);
  }

  const dailyUsage: AiAnalyticsDashboard['dailyUsage'] = [];
  for (let i = 0; i < rangeDays; i++) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const stats = dailyMap.get(iso);
    dailyUsage.push({
      date: iso,
      label,
      total: stats?.total || 0,
      success: stats?.success || 0,
      error: stats?.error || 0,
      avgLatencyMs: stats && stats.total > 0 ? Math.round(stats.latencySum / stats.total) : 0,
    });
  }

  const modelBreakdown: AiAnalyticsDashboard['modelBreakdown'] = Array.from(modelMap.entries())
    .map(([model, s]) => ({
      model,
      total: s.total,
      success: s.success,
      error: s.error,
      avgLatencyMs: s.total > 0 ? Math.round(s.latencySum / s.total) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const today = todayIsoDate();
  const keyBreakdown: AiAnalyticsDashboard['keyBreakdown'] = keyRows.map((k) => {
    const safe = toSafeManagedKeyInfo(k);
    return {
      keyId: safe.id,
      keyLabel: safe.label,
      totalRequests: safe.totalRequests,
      requestsToday: safe.quotaDate === today ? safe.requestsToday : 0,
      dailyQuotaLimit: safe.dailyQuotaLimit,
      successCount: safe.successCount ?? 0,
      errorCount: safe.errorCount,
      failoverCount: safe.failoverCount ?? 0,
      avgLatencyMs: safe.avgLatencyMs ?? 0,
      healthStatus: safe.healthStatus || 'HEALTHY',
    };
  });

  return {
    rangeDays,
    summary: {
      totalRequests,
      successCount,
      errorCount,
      successRatePct: totalRequests > 0 ? Math.round((successCount / totalRequests) * 1000) / 10 : 100,
      avgLatencyMs: totalRequests > 0 ? Math.round(weightedLatencySum / totalRequests) : 0,
      failoverEventsCount: failoverRows[0]?.count || 0,
    },
    dailyUsage,
    modelBreakdown,
    keyBreakdown,
    recentErrors: recentErrorRows.map((r) => ({
      id: r.id,
      model: r.model,
      endpoint: r.endpoint,
      latencyMs: r.latencyMs,
      errorMessage: r.errorMessage,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function listApiFailoverLogs(limit = 50): Promise<ApiFailoverLogItem[]> {
  const rows = await db
    .select()
    .from(apiFailoverLogs)
    .orderBy(desc(apiFailoverLogs.createdAt))
    .limit(Math.min(200, Math.max(1, limit)));

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId ?? null,
    fromKeyId: r.fromKeyId ?? null,
    fromKeyLabel: r.fromKeyLabel ?? null,
    toKeyId: r.toKeyId ?? null,
    toKeyLabel: r.toKeyLabel ?? null,
    model: r.model,
    endpoint: r.endpoint,
    httpStatus: r.httpStatus ?? null,
    reason: r.reason,
    latencyMs: r.latencyMs,
    createdAt: r.createdAt.toISOString(),
  }));
}

// ---------------- USER PERSONAL API KEY (BYOK) ----------------
export async function getUserPersonalApiKeyStatus(userId: number): Promise<UserApiKeyStatus> {
  const [controls, [row]] = await Promise.all([
    getApiKeyControls(),
    db.select().from(userApiKeys).where(eq(userApiKeys.userId, userId)).limit(1),
  ]);

  return {
    allowedByAdmin: controls.allowUserBringOwnKey,
    hasKey: Boolean(row),
    key: row
      ? {
          id: row.id,
          label: row.label,
          provider: row.provider,
          keyMasked: row.keyMasked,
          isActive: row.isActive,
          lastTestStatus: row.lastTestStatus,
          lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
          updatedAt: row.updatedAt.toISOString(),
        }
      : null,
  };
}

export async function saveUserPersonalApiKey(
  userId: number,
  label: string,
  rawKey: string
): Promise<UserApiKeyStatus> {
  const controls = await getApiKeyControls();
  if (!controls.allowUserBringOwnKey) {
    throw new Error('Personal API keys are currently disabled by the administrator.');
  }
  const cleanKey = rawKey.trim();
  if (cleanKey.length < 10) {
    throw new Error('Please enter a valid Gemini API key.');
  }
  const cleanLabel = label.trim().slice(0, 60) || 'Personal Gemini Key';
  const testResult = await pingProviderApiKey('GEMINI', cleanKey);

  await db
    .insert(userApiKeys)
    .values({
      userId,
      label: cleanLabel,
      provider: 'GEMINI',
      keyMasked: maskApiKey(cleanKey),
      keyEncrypted: encryptApiKey(cleanKey),
      isActive: true,
      lastTestStatus: testResult.status,
      lastTestedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userApiKeys.userId,
      set: {
        label: cleanLabel,
        keyMasked: maskApiKey(cleanKey),
        keyEncrypted: encryptApiKey(cleanKey),
        isActive: true,
        lastTestStatus: testResult.status,
        lastTestedAt: new Date(),
        updatedAt: new Date(),
      },
    });

  return getUserPersonalApiKeyStatus(userId);
}

export async function toggleUserPersonalApiKey(
  userId: number,
  isActive: boolean
): Promise<UserApiKeyStatus> {
  const controls = await getApiKeyControls();
  if (!controls.allowUserBringOwnKey) {
    throw new Error('Personal API keys are currently disabled by the administrator.');
  }
  await db
    .update(userApiKeys)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(userApiKeys.userId, userId));
  return getUserPersonalApiKeyStatus(userId);
}

export async function deleteUserPersonalApiKey(userId: number): Promise<UserApiKeyStatus> {
  await db.delete(userApiKeys).where(eq(userApiKeys.userId, userId));
  return getUserPersonalApiKeyStatus(userId);
}
