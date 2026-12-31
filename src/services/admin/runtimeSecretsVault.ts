import net from 'node:net';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { managedApiKeys, systemSettings } from '../../db/schema.ts';
import {
  decryptVaultSecret,
  deriveStableServerHmacSecret,
  encryptVaultSecret,
  maskSecretValue,
} from '../security/vaultCrypto.ts';
import type {
  ApiKeyControlsSettings,
  ApiKeyProvider,
  RuntimeSecretCategory,
  RuntimeSecretItemView,
} from '../../types/faiza.ts';

export const VAULT_ID_TO_CONTROL_FIELD: Record<string, keyof ApiKeyControlsSettings> = {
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

export const ADMIN_RUNTIME_SECRETS_KEY = 'admin_runtime_secrets_v1';
export const PROTECTED_FOUNDER_EMAIL = 'faisal.sokal55@gmail.com';

export interface StoredRuntimeSecretEntry {
  enabled?: boolean;
  secretEncrypted?: string | null;
  secretMasked?: string | null;
  plainValue?: string | null;
  baseUrl?: string | null;
  defaultModel?: string | null;
  updatedAt?: string;
}

export type StoredRuntimeSecretsMap = Record<string, StoredRuntimeSecretEntry>;

export interface RuntimeSecretDefinition {
  id: string;
  category: RuntimeSecretCategory;
  label: string;
  description: string;
  isSecret: boolean;
  defaultEnabled: boolean;
  envVarName: string;
  managedKeyProvider?: ApiKeyProvider;
  supportsBaseUrl: boolean;
  envBaseUrlVar?: string;
  defaultBaseUrl?: string | null;
  baseUrlPlaceholder?: string | null;
  supportsDefaultModel: boolean;
  envModelVar?: string;
  recommendedModel?: string | null;
  valuePlaceholder?: string | null;
  canTestLive: boolean;
  allowLocalLoopback?: boolean;
  lockedNotice?: string | null;
}

export const RUNTIME_SECRET_DEFINITIONS: RuntimeSecretDefinition[] = [
  // ---------------- AI PROVIDERS ----------------
  {
    id: 'GEMINI',
    category: 'ai_providers',
    label: 'Google Gemini API',
    description: 'Primary AI brain for Chat, Voice Studio ASR/TTS, Live Vision, AI Sir & Bookstore Recommendations.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'GEMINI_API_KEY',
    managedKeyProvider: 'GEMINI',
    supportsBaseUrl: false,
    supportsDefaultModel: true,
    envModelVar: 'GEMINI_MODEL',
    recommendedModel: 'gemini-3.5-flash-lite',
    valuePlaceholder: 'AIzaSy...',
    canTestLive: true,
  },
  {
    id: 'DEEPSEEK',
    category: 'ai_providers',
    label: 'DeepSeek AI',
    description: 'DeepSeek V3 & Reasoner (R1) OpenAI-compatible inference for reasoning & coding failover.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'DEEPSEEK_API_KEY',
    managedKeyProvider: 'DEEPSEEK',
    supportsBaseUrl: true,
    envBaseUrlVar: 'DEEPSEEK_BASE_URL',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    baseUrlPlaceholder: 'https://api.deepseek.com/v1',
    supportsDefaultModel: true,
    envModelVar: 'DEEPSEEK_DEFAULT_MODEL',
    recommendedModel: 'deepseek-chat',
    valuePlaceholder: 'sk-...',
    canTestLive: true,
  },
  {
    id: 'OPENAI',
    category: 'ai_providers',
    label: 'OpenAI (GPT & Images)',
    description: 'GPT-4o / o3-mini failover plus DALL-E 3 / gpt-image-1 failover in Logo & Visual Design Studios.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'OPENAI_API_KEY',
    managedKeyProvider: 'OPENAI',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.openai.com/v1',
    supportsDefaultModel: true,
    envModelVar: 'OPENAI_DEFAULT_MODEL',
    recommendedModel: 'gpt-4o-mini',
    valuePlaceholder: 'sk-...',
    canTestLive: true,
  },
  {
    id: 'ANTHROPIC',
    category: 'ai_providers',
    label: 'Anthropic Claude',
    description: 'Claude Sonnet / Haiku Messages API failover in Multi-Provider AI Orchestrator.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'ANTHROPIC_API_KEY',
    managedKeyProvider: 'ANTHROPIC',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    supportsDefaultModel: true,
    envModelVar: 'ANTHROPIC_DEFAULT_MODEL',
    recommendedModel: 'claude-sonnet-4-20250514',
    valuePlaceholder: 'sk-ant-...',
    canTestLive: true,
  },
  {
    id: 'OPENROUTER',
    category: 'ai_providers',
    label: 'OpenRouter Gateway',
    description: 'Multi-model text & image routing across Claude, GPT, Llama, DeepSeek & Gemini.',
    isSecret: true,
    defaultEnabled: false,
    envVarName: 'OPENROUTER_API_KEY',
    managedKeyProvider: 'OPENROUTER',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    supportsDefaultModel: true,
    envModelVar: 'OPENROUTER_DEFAULT_MODEL',
    recommendedModel: 'google/gemini-2.5-flash',
    valuePlaceholder: 'sk-or-v1-...',
    canTestLive: true,
  },
  {
    id: 'GROQ',
    category: 'ai_providers',
    label: 'Groq Cloud API',
    description: 'Ultra-fast Llama & Qwen inference for OpenUltron & Multi-Agent failover.',
    isSecret: true,
    defaultEnabled: false,
    envVarName: 'GROQ_API_KEY',
    managedKeyProvider: 'GROQ',
    supportsBaseUrl: true,
    envBaseUrlVar: 'GROQ_BASE_URL',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    baseUrlPlaceholder: 'https://api.groq.com/openai/v1',
    supportsDefaultModel: true,
    envModelVar: 'GROQ_DEFAULT_MODEL',
    recommendedModel: 'llama-3.3-70b-versatile',
    valuePlaceholder: 'gsk_...',
    canTestLive: true,
  },
  {
    id: 'XAI',
    category: 'ai_providers',
    label: 'xAI (Grok)',
    description: 'xAI Grok models (grok-3-mini / grok-3) in multi-provider failover.',
    isSecret: true,
    defaultEnabled: false,
    envVarName: 'XAI_API_KEY',
    managedKeyProvider: 'XAI',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.x.ai/v1',
    supportsDefaultModel: true,
    envModelVar: 'XAI_DEFAULT_MODEL',
    recommendedModel: 'grok-3-mini',
    valuePlaceholder: 'xai-...',
    canTestLive: true,
  },
  {
    id: 'ARENA',
    category: 'ai_providers',
    label: 'Arena.ai API',
    description: 'Arena.ai multi-model reasoning & chat fallback endpoint.',
    isSecret: true,
    defaultEnabled: false,
    envVarName: 'ARENA_API_KEY',
    managedKeyProvider: 'ARENA',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.arena.ai/v1',
    supportsDefaultModel: true,
    envModelVar: 'ARENA_DEFAULT_MODEL',
    recommendedModel: 'arena-auto',
    valuePlaceholder: 'arena_...',
    canTestLive: true,
  },
  {
    id: 'TOGETHER',
    category: 'ai_providers',
    label: 'Together AI',
    description: 'Together Inference & FLUX image generation failover in Logo / Visual Design Studio.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'TOGETHER_API_KEY',
    managedKeyProvider: 'TOGETHER',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.together.xyz/v1',
    supportsDefaultModel: true,
    envModelVar: 'TOGETHER_DEFAULT_MODEL',
    recommendedModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    valuePlaceholder: 'together_...',
    canTestLive: true,
  },
  {
    id: 'CEREBRAS',
    category: 'ai_providers',
    label: 'Cerebras Inference',
    description: 'Ultra-low-latency Llama inference failover.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'CEREBRAS_API_KEY',
    managedKeyProvider: 'CEREBRAS',
    supportsBaseUrl: false,
    defaultBaseUrl: 'https://api.cerebras.ai/v1',
    supportsDefaultModel: true,
    envModelVar: 'CEREBRAS_DEFAULT_MODEL',
    recommendedModel: 'llama-3.3-70b',
    valuePlaceholder: 'csk-...',
    canTestLive: true,
  },
  {
    id: 'FREEMODEL',
    category: 'ai_providers',
    label: 'FreeModel Gateway',
    description: 'OpenAI-compatible FreeModel proxy with configurable HTTPS Base URL & model.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'FREEMODEL_API_KEY',
    managedKeyProvider: 'FREEMODEL',
    supportsBaseUrl: true,
    envBaseUrlVar: 'FREEMODEL_BASE_URL',
    defaultBaseUrl: 'https://api.freemodel.ai/v1',
    baseUrlPlaceholder: 'https://api.freemodel.ai/v1',
    supportsDefaultModel: true,
    envModelVar: 'FREEMODEL_DEFAULT_MODEL',
    recommendedModel: 'gpt-4o-mini',
    valuePlaceholder: 'fm-...',
    canTestLive: true,
  },
  {
    id: 'OLLAMA',
    category: 'ai_providers',
    label: 'Ollama Cloud / HTTPS',
    description: 'Self-hosted HTTPS Ollama endpoint or Ollama Cloud (https://ollama.com) for OpenUltron.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'OLLAMA_API_KEY',
    managedKeyProvider: 'OLLAMA',
    supportsBaseUrl: true,
    envBaseUrlVar: 'OLLAMA_BASE_URL',
    defaultBaseUrl: 'https://ollama.com',
    baseUrlPlaceholder: 'https://ollama.com',
    supportsDefaultModel: true,
    envModelVar: 'OLLAMA_DEFAULT_MODEL',
    recommendedModel: 'llama3.2',
    valuePlaceholder: 'Optional Ollama Cloud API key...',
    canTestLive: true,
    allowLocalLoopback: true,
  },
  {
    id: 'OPENAI_COMPAT',
    category: 'ai_providers',
    label: 'Custom OpenAI-Compatible Endpoint',
    description: 'Any external HTTPS OpenAI-compatible provider gateway with custom Base URL & model.',
    isSecret: true,
    defaultEnabled: false,
    envVarName: 'OPENAI_COMPAT_API_KEY',
    managedKeyProvider: 'OPENAI_COMPAT',
    supportsBaseUrl: true,
    envBaseUrlVar: 'OPENAI_COMPAT_BASE_URL',
    defaultBaseUrl: '',
    baseUrlPlaceholder: 'https://your-gateway.example.com/v1',
    supportsDefaultModel: true,
    envModelVar: 'OPENAI_COMPAT_DEFAULT_MODEL',
    recommendedModel: 'gpt-4o-mini',
    valuePlaceholder: 'sk-...',
    canTestLive: true,
  },

  // ---------------- VOICE & MEDIA APIs ----------------
  {
    id: 'WHISPER_STT',
    category: 'voice_media',
    label: 'Whisper-Compatible STT Engine',
    description: 'Optional word-level timestamp transcription engine for Voice Studio & Captions.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'WHISPER_API_KEY',
    managedKeyProvider: 'WHISPER_STT',
    supportsBaseUrl: true,
    envBaseUrlVar: 'WHISPER_API_URL',
    defaultBaseUrl: 'https://api.openai.com/v1',
    baseUrlPlaceholder: 'https://api.openai.com/v1 or custom HTTPS endpoint',
    supportsDefaultModel: true,
    envModelVar: 'WHISPER_MODEL',
    recommendedModel: 'whisper-1',
    valuePlaceholder: 'sk-... (Whisper API key)',
    canTestLive: true,
  },
  {
    id: 'GOOGLE_STT',
    category: 'voice_media',
    label: 'Google Cloud Speech-to-Text',
    description: 'Optional Google Cloud STT v1 API key for speaker diarization & word timings.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'GOOGLE_STT_API_KEY',
    managedKeyProvider: 'GOOGLE_STT',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'AIzaSy... (Google Cloud Speech API key)',
    canTestLive: true,
  },
  {
    id: 'YOUTUBE',
    category: 'voice_media',
    label: 'YouTube Data API v3',
    description: 'Optional YouTube Data API key (FAIZA includes built-in search even without a key).',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'YOUTUBE_API_KEY',
    managedKeyProvider: 'YOUTUBE',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'AIzaSy...',
    canTestLive: true,
  },

  // ---------------- MARKET DATA ----------------
  {
    id: 'TWELVE_DATA',
    category: 'market_data',
    label: 'Twelve Data Market Feed',
    description: 'Real-time & historical candlestick OHLCV feed for Live Trading Chart Intelligence.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'TWELVE_DATA_API_KEY',
    managedKeyProvider: 'TWELVE_DATA',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'Twelve Data API key...',
    canTestLive: true,
  },

  // ---------------- PAYMENTS ----------------
  {
    id: 'STRIPE',
    category: 'payments',
    label: 'Stripe Checkout Secret (Plans & Licenses)',
    description: 'Optional automated Stripe Checkout for FAIZA Pro / Studio plans (manual bKash/Nagad/Binance always work).',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'STRIPE_SECRET_KEY',
    managedKeyProvider: 'STRIPE',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'sk_live_... or sk_test_...',
    canTestLive: true,
  },

  // ---------------- CORE APP & SECURITY ----------------
  {
    id: 'BOOK_TOKEN_SECRET',
    category: 'core_security',
    label: 'FAIZA BOOKS Token Signing Secret',
    description: 'HMAC-SHA256 secret for secure PDF/EPUB reader & download URLs. Auto-persisted safely across restarts.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'BOOK_TOKEN_SECRET',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'Optional custom 32+ char secret (leave empty to keep auto-derived)',
    canTestLive: false,
  },
  {
    id: 'VOICE_STREAM_SECRET',
    category: 'core_security',
    label: 'Voice Studio Stream Signing Secret',
    description: 'HMAC-SHA256 secret for temporary authenticated audio/video playback & export tokens.',
    isSecret: true,
    defaultEnabled: true,
    envVarName: 'VOICE_STREAM_SECRET',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'Optional custom 32+ char secret (leave empty to keep auto-derived)',
    canTestLive: false,
  },
  {
    id: 'ADMIN_EMAILS',
    category: 'core_security',
    label: 'Additional Admin Email Allowlist',
    description: 'Extra comma-separated emails granted automatic Admin access (in addition to role assignments).',
    isSecret: false,
    defaultEnabled: true,
    envVarName: 'ADMIN_EMAIL',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'admin2@example.com, ops@example.com',
    canTestLive: false,
    lockedNotice: `Founder account (${PROTECTED_FOUNDER_EMAIL}) is permanently locked as Admin and cannot be removed.`,
  },
  {
    id: 'APP_URL',
    category: 'core_security',
    label: 'Public Application Base URL',
    description: 'Canonical public HTTPS URL used for Stripe Checkout callbacks, OpenRouter Referer, Bookstore SSLCommerz/bKash callbacks & SEO sitemap.',
    isSecret: false,
    defaultEnabled: true,
    envVarName: 'APP_URL',
    supportsBaseUrl: false,
    supportsDefaultModel: false,
    valuePlaceholder: 'https://your-faiza-domain.com',
    canTestLive: false,
  },
];

const DEFINITION_MAP = new Map<string, RuntimeSecretDefinition>(
  RUNTIME_SECRET_DEFINITIONS.map((d) => [d.id, d])
);

let cachedSecrets: StoredRuntimeSecretsMap = {};
let cacheExpiresAt = 0;
let hydratedOnce = false;

export function getRuntimeSecretDefinition(id: string): RuntimeSecretDefinition | undefined {
  return DEFINITION_MAP.get(id.trim().toUpperCase());
}

export function validateSafeExternalHttpsUrl(
  rawUrl: string,
  options?: { allowLocalLoopback?: boolean }
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const rawHost = parsed.hostname.toLowerCase();
    const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';

    if (
      options?.allowLocalLoopback &&
      isLoopback &&
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      process.env.ALLOW_LOCAL_OLLAMA === 'true'
    ) {
      return parsed.toString().replace(/\/+$/, '');
    }

    if (parsed.protocol !== 'https:') return null;
    if (
      isLoopback ||
      host === '::' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.') ||
      /^::ffff:172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^::ffff:7f/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)
    ) {
      return null;
    }
    const ipType = net.isIP(host);
    if (ipType === 4 && (host.startsWith('0.') || host.startsWith('127.'))) return null;
    if (
      ipType === 6 &&
      (host === '::1' ||
        host === '::' ||
        host.startsWith('fe80:') ||
        host.startsWith('fc') ||
        host.startsWith('fd'))
    ) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function invalidateRuntimeSecretsCache(): void {
  cacheExpiresAt = 0;
}

export async function loadRuntimeSecretsMap(force = false): Promise<StoredRuntimeSecretsMap> {
  if (!force && hydratedOnce && cacheExpiresAt > Date.now()) {
    return cachedSecrets;
  }
  try {
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, ADMIN_RUNTIME_SECRETS_KEY))
      .limit(1);
    const val = row?.value;
    cachedSecrets =
      val && typeof val === 'object' && !Array.isArray(val)
        ? (val as StoredRuntimeSecretsMap)
        : {};
    hydratedOnce = true;
    cacheExpiresAt = Date.now() + 15_000;
  } catch {
    // Keep prior cache when DB is unreachable (e.g., offline unit tests)
  }
  return cachedSecrets;
}

export async function hydrateRuntimeSecretsVault(): Promise<void> {
  await loadRuntimeSecretsMap(true);
}

export function getRuntimeSecretEntrySync(id: string): StoredRuntimeSecretEntry | undefined {
  return cachedSecrets[id.trim().toUpperCase()];
}

export function isRuntimeItemEnabledSync(
  id: string,
  controlsOverride?: Partial<ApiKeyControlsSettings> | null
): boolean {
  const key = id.trim().toUpperCase();
  const def = DEFINITION_MAP.get(key);
  const entry = cachedSecrets[key];
  if (typeof entry?.enabled === 'boolean') {
    return entry.enabled;
  }
  const controlField = VAULT_ID_TO_CONTROL_FIELD[key];
  if (controlField && controlsOverride && typeof controlsOverride[controlField] === 'boolean') {
    return Boolean(controlsOverride[controlField]);
  }
  return def ? def.defaultEnabled : true;
}

export function getDecryptedVaultSecretSync(id: string): string | null {
  const entry = getRuntimeSecretEntrySync(id);
  if (!entry?.secretEncrypted) return null;
  try {
    const decrypted = decryptVaultSecret(entry.secretEncrypted).trim();
    return decrypted || null;
  } catch {
    return null;
  }
}

export function getEffectiveBaseUrlSync(id: string, fallback = ''): string {
  const key = id.trim().toUpperCase();
  const def = DEFINITION_MAP.get(key);
  const entry = getRuntimeSecretEntrySync(key);
  const opts = { allowLocalLoopback: def?.allowLocalLoopback === true };

  if (entry?.baseUrl && entry.baseUrl.trim()) {
    const safeVault = validateSafeExternalHttpsUrl(entry.baseUrl, opts);
    if (safeVault) return safeVault;
  }
  if (def?.envBaseUrlVar) {
    const envVal = (process.env[def.envBaseUrlVar] || '').trim();
    if (envVal) {
      const safeEnv = validateSafeExternalHttpsUrl(envVal, opts);
      if (safeEnv) return safeEnv;
    }
  }
  return def?.defaultBaseUrl || fallback;
}

export function getEffectiveDefaultModelSync(id: string, fallback = ''): string {
  const key = id.trim().toUpperCase();
  const def = DEFINITION_MAP.get(key);
  const entry = getRuntimeSecretEntrySync(key);
  if (entry?.defaultModel && entry.defaultModel.trim()) {
    return entry.defaultModel.trim();
  }
  if (def?.envModelVar) {
    const envVal = (process.env[def.envModelVar] || '').trim();
    if (envVal) return envVal;
  }
  return def?.recommendedModel || fallback;
}

export function getEffectiveExtraAdminEmailsSync(): string[] {
  const entry = getRuntimeSecretEntrySync('ADMIN_EMAILS');
  const vaultEmails = isRuntimeItemEnabledSync('ADMIN_EMAILS') && entry?.plainValue
    ? entry.plainValue
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
    : [];
  const envEmails = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
  return Array.from(new Set([PROTECTED_FOUNDER_EMAIL, ...vaultEmails, ...envEmails]));
}

export function getEffectiveAppUrlSync(fallback?: string): string {
  const entry = getRuntimeSecretEntrySync('APP_URL');
  if (isRuntimeItemEnabledSync('APP_URL') && entry?.plainValue?.trim()) {
    const safe = validateSafeExternalHttpsUrl(entry.plainValue, { allowLocalLoopback: false });
    if (safe) return safe;
  }
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  return fallback || 'https://faiza-ai.local';
}

export function getEffectiveBookTokenSecretSync(): string {
  if (isRuntimeItemEnabledSync('BOOK_TOKEN_SECRET')) {
    const vaultVal = getDecryptedVaultSecretSync('BOOK_TOKEN_SECRET');
    if (vaultVal && vaultVal.length >= 16) return vaultVal;
  }
  const envVal = (process.env.BOOK_TOKEN_SECRET || process.env.API_KEY_ENCRYPTION_SECRET || '').trim();
  if (envVal) return envVal;
  return deriveStableServerHmacSecret('faiza-books-stream-token');
}

export function getEffectiveVoiceStreamSecretSync(): string {
  if (isRuntimeItemEnabledSync('VOICE_STREAM_SECRET')) {
    const vaultVal = getDecryptedVaultSecretSync('VOICE_STREAM_SECRET');
    if (vaultVal && vaultVal.length >= 16) return vaultVal;
  }
  const envVal = (process.env.API_KEY_ENCRYPTION_SECRET || '').trim();
  if (envVal) return envVal;
  return deriveStableServerHmacSecret('faiza-voice-studio-stream-token');
}

/**
 * Resolves a single secret by checking:
 * 1) Admin enabled state (returns null if disabled!)
 * 2) Active managed_api_keys row (if provider has vault entries)
 * 3) Admin Runtime Secret entry (encrypted in system_settings)
 * 4) Server environment variable (when useEnvFallback is enabled)
 */
export async function resolveEffectiveSecretValue(
  id: string,
  options?: { allowEnvFallback?: boolean; preferManagedKeysFirst?: boolean }
): Promise<{
  value: string | null;
  source: 'managed_vault' | 'admin_secret' | 'env' | 'unset' | 'disabled';
  enabled: boolean;
}> {
  const key = id.trim().toUpperCase();
  const def = DEFINITION_MAP.get(key);
  await loadRuntimeSecretsMap();

  const enabled = isRuntimeItemEnabledSync(key);
  if (!enabled) {
    return { value: null, source: 'disabled', enabled: false };
  }

  let managedValue: string | null = null;
  if (def?.managedKeyProvider) {
    try {
      const rows = await db
        .select()
        .from(managedApiKeys)
        .where(eq(managedApiKeys.provider, def.managedKeyProvider))
        .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt));
      for (const r of rows) {
        if (!r.isActive || r.healthStatus === 'INVALID' || r.healthStatus === 'DISABLED') continue;
        try {
          const dec = decryptVaultSecret(r.keyEncrypted).trim();
          if (dec) {
            managedValue = dec;
            break;
          }
        } catch {
          // skip
        }
      }
    } catch {
      // ignore if offline test
    }
  }

  const vaultSecret = getDecryptedVaultSecretSync(key);
  const envSecret = def?.envVarName ? (process.env[def.envVarName] || '').trim() || null : null;
  const allowEnv = options?.allowEnvFallback !== false;
  const preferManaged = options?.preferManagedKeysFirst !== false;

  if (preferManaged) {
    if (managedValue) return { value: managedValue, source: 'managed_vault', enabled: true };
    if (vaultSecret) return { value: vaultSecret, source: 'admin_secret', enabled: true };
    if (allowEnv && envSecret) return { value: envSecret, source: 'env', enabled: true };
  } else {
    if (allowEnv && envSecret) return { value: envSecret, source: 'env', enabled: true };
    if (managedValue) return { value: managedValue, source: 'managed_vault', enabled: true };
    if (vaultSecret) return { value: vaultSecret, source: 'admin_secret', enabled: true };
  }

  return { value: null, source: 'unset', enabled: true };
}

export async function listRuntimeSecretsStatus(
  controlsOverride?: Partial<ApiKeyControlsSettings> | null
): Promise<RuntimeSecretItemView[]> {
  const [map, keyRows] = await Promise.all([
    loadRuntimeSecretsMap(true),
    db.select().from(managedApiKeys).catch(() => []),
  ]);

  const counts = new Map<string, number>();
  for (const row of keyRows) {
    if (!row.isActive || row.healthStatus === 'INVALID' || row.healthStatus === 'DISABLED') continue;
    counts.set(row.provider, (counts.get(row.provider) || 0) + 1);
  }

  return RUNTIME_SECRET_DEFINITIONS.map((def) => {
    const entry = map[def.id] || {};
    const enabled = isRuntimeItemEnabledSync(def.id, controlsOverride);
    const managedCount = def.managedKeyProvider ? counts.get(def.managedKeyProvider) || 0 : 0;

    const envRaw = def.envVarName ? (process.env[def.envVarName] || '').trim() : '';
    const hasEnvValue = Boolean(envRaw);
    const envMasked = hasEnvValue
      ? def.isSecret
        ? maskSecretValue(envRaw)
        : envRaw
      : null;

    const hasVaultValue = def.isSecret
      ? Boolean(entry.secretEncrypted)
      : Boolean(entry.plainValue && entry.plainValue.trim());
    const vaultMasked = def.isSecret
      ? entry.secretMasked || (entry.secretEncrypted ? '••••••••' : null)
      : entry.plainValue?.trim() || null;

    let effectiveSource: RuntimeSecretItemView['effectiveSource'] = 'unset';
    if (!enabled) {
      effectiveSource = 'disabled';
    } else if (managedCount > 0) {
      effectiveSource = 'managed_vault';
    } else if (hasVaultValue) {
      effectiveSource = 'admin_secret';
    } else if (hasEnvValue) {
      effectiveSource = 'env';
    } else if (def.id === 'BOOK_TOKEN_SECRET' || def.id === 'VOICE_STREAM_SECRET') {
      effectiveSource = 'admin_secret';
    }

    const baseUrl = def.supportsBaseUrl
      ? getEffectiveBaseUrlSync(def.id, def.defaultBaseUrl || '')
      : null;
    const defaultModel = def.supportsDefaultModel
      ? getEffectiveDefaultModelSync(def.id, def.recommendedModel || '')
      : null;

    return {
      id: def.id,
      category: def.category,
      label: def.label,
      description: def.description,
      enabled,
      isSecret: def.isSecret,
      hasVaultValue,
      vaultMasked,
      hasEnvValue,
      envMasked,
      envVarName: def.envVarName,
      managedKeyProvider: def.managedKeyProvider,
      managedKeysCount: managedCount,
      effectiveSource,
      supportsBaseUrl: def.supportsBaseUrl,
      baseUrl,
      defaultBaseUrl: def.defaultBaseUrl ?? null,
      baseUrlPlaceholder: def.baseUrlPlaceholder ?? null,
      supportsDefaultModel: def.supportsDefaultModel,
      defaultModel,
      recommendedModel: def.recommendedModel ?? null,
      plainValue: !def.isSecret ? entry.plainValue ?? (envRaw || '') : null,
      valuePlaceholder: def.valuePlaceholder ?? null,
      canTestLive: def.canTestLive,
      lockedNotice: def.lockedNotice ?? null,
      updatedAt: entry.updatedAt ?? null,
    };
  });
}

export async function updateRuntimeSecretItem(
  id: string,
  patch: {
    enabled?: boolean;
    secretValue?: string;
    clearSecret?: boolean;
    plainValue?: string;
    baseUrl?: string | null;
    defaultModel?: string | null;
  }
): Promise<RuntimeSecretItemView> {
  const key = id.trim().toUpperCase();
  const def = DEFINITION_MAP.get(key);
  if (!def) {
    throw new Error(`Unknown configuration item: ${id}`);
  }

  const currentMap = { ...(await loadRuntimeSecretsMap(true)) };
  const prev = currentMap[key] ? { ...currentMap[key] } : {};
  const next: StoredRuntimeSecretEntry = {
    ...prev,
    updatedAt: new Date().toISOString(),
  };

  if (typeof patch.enabled === 'boolean') {
    next.enabled = patch.enabled;
  }

  if (patch.clearSecret) {
    delete next.secretEncrypted;
    delete next.secretMasked;
    if (!def.isSecret) {
      next.plainValue = '';
    }
  } else if (def.isSecret && typeof patch.secretValue === 'string' && patch.secretValue.trim()) {
    const clean = patch.secretValue.trim();
    if ((key === 'BOOK_TOKEN_SECRET' || key === 'VOICE_STREAM_SECRET') && clean.length < 16) {
      throw new Error('Signing secret must be at least 16 characters long.');
    }
    if (clean.length < 6) {
      throw new Error('Secret value is too short.');
    }
    next.secretEncrypted = encryptVaultSecret(clean);
    next.secretMasked = maskSecretValue(clean);
  } else if (!def.isSecret && typeof patch.plainValue === 'string') {
    const cleanPlain = patch.plainValue.trim();
    if (key === 'APP_URL' && cleanPlain) {
      const safeOrigin = validateSafeExternalHttpsUrl(cleanOriginUrl(cleanPlain), {
        allowLocalLoopback: false,
      });
      if (!safeOrigin) {
        throw new Error('APP_URL must be a valid public HTTPS URL (e.g. https://app.example.com).');
      }
      next.plainValue = safeOrigin;
    } else if (key === 'ADMIN_EMAILS') {
      const list = cleanPlain
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      for (const email of list) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw new Error(`Invalid email address in Admin Allowlist: ${email}`);
        }
      }
      next.plainValue = Array.from(new Set(list)).join(', ');
    } else {
      next.plainValue = cleanPlain.slice(0, 500);
    }
  }

  if (def.supportsBaseUrl && patch.baseUrl !== undefined) {
    const rawUrl = (patch.baseUrl || '').trim();
    if (!rawUrl) {
      next.baseUrl = null;
    } else {
      const safe = validateSafeExternalHttpsUrl(rawUrl, {
        allowLocalLoopback: def.allowLocalLoopback === true,
      });
      if (!safe) {
        throw new Error(
          `${def.label} Base URL must be a valid public HTTPS URL (no localhost or private network IPs).`
        );
      }
      next.baseUrl = safe;
    }
  }

  if (def.supportsDefaultModel && patch.defaultModel !== undefined) {
    const rawModel = (patch.defaultModel || '').trim().slice(0, 120);
    next.defaultModel = rawModel || null;
  }

  currentMap[key] = next;

  await db
    .insert(systemSettings)
    .values({
      key: ADMIN_RUNTIME_SECRETS_KEY,
      value: currentMap as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: currentMap as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  cachedSecrets = currentMap;
  hydratedOnce = true;
  cacheExpiresAt = Date.now() + 15_000;

  const list = await listRuntimeSecretsStatus();
  const updatedView = list.find((item) => item.id === key);
  if (!updatedView) {
    throw new Error('Failed to load updated configuration state.');
  }
  return updatedView;
}

function cleanOriginUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    return `${u.protocol}//${u.host}`;
  } catch {
    return raw.trim();
  }
}

export async function syncProviderEnablementToVault(
  providerId: string,
  enabled: boolean
): Promise<void> {
  const key = providerId.trim().toUpperCase();
  if (!DEFINITION_MAP.has(key)) return;
  const currentMap = { ...(await loadRuntimeSecretsMap()) };
  const prev = currentMap[key] || {};
  if (prev.enabled === enabled) return;
  currentMap[key] = {
    ...prev,
    enabled,
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(systemSettings)
    .values({
      key: ADMIN_RUNTIME_SECRETS_KEY,
      value: currentMap as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: currentMap as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });
  cachedSecrets = currentMap;
  hydratedOnce = true;
  cacheExpiresAt = Date.now() + 15_000;
}
