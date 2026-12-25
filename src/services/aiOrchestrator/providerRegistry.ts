import net from 'node:net';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import { decryptApiKey, encryptApiKey } from '../gemini/apiKeyManager.ts';
import type {
  BuiltInUniversalProviderId,
  CustomProviderRecord,
  OrchestratorConfig,
  ProviderCapabilities,
  ProviderDescriptor,
  UniversalProviderId,
} from '../../types/aiOrchestrator.ts';

export const ORCHESTRATOR_CONFIG_KEY = 'ai_orchestrator_config';
export const CUSTOM_PROVIDERS_KEY = 'ai_custom_providers';

export const DEFAULT_PROVIDER_PRIORITY: BuiltInUniversalProviderId[] = [
  'gemini',
  'deepseek',
  'freemodel',
  'openrouter',
  'openai',
  'anthropic',
  'xai',
  'groq',
  'together',
  'cerebras',
  'arena',
  'openai_compatible',
];

/**
 * Validates configurable provider URLs to block SSRF against loopback,
 * link-local metadata, private networks, and non-HTTPS endpoints.
 */
export function validateSafeProviderUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const rawHost = parsed.hostname.toLowerCase();
    const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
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
    if (ipType === 6 && (host === '::1' || host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd'))) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getBuiltInProviders(): ProviderDescriptor[] {
  const freeModelBase = validateSafeProviderUrl(process.env.FREEMODEL_BASE_URL || '') || 'https://api.freemodel.ai/v1';
  const compatBase = validateSafeProviderUrl(process.env.OPENAI_COMPAT_BASE_URL || '') || '';

  return [
    {
      id: 'gemini',
      label: 'Google Gemini',
      shortLabel: 'Gemini',
      protocol: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com',
      envApiKeyVar: 'GEMINI_API_KEY',
      envModelVar: 'GEMINI_MODEL',
      defaultModel: process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen',
      fallbackModels: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-helium', 'gemini-3.5-flash'],
      visionModels: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-helium', 'gemini-3.5-flash'],
      toolModels: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-helium', 'gemini-3.5-flash'],
      reasoningModels: ['gemini-4-hydrogen', 'gemini-helium'],
      capabilities: {
        text: true,
        streaming: true,
        vision: true,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 1_000_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'GEMINI',
      docsUrl: 'https://ai.google.dev',
    },
    {
      id: 'deepseek',
      label: 'DeepSeek AI',
      shortLabel: 'DeepSeek',
      protocol: 'openai_compatible',
      baseUrl: validateSafeProviderUrl(process.env.DEEPSEEK_BASE_URL || '') || 'https://api.deepseek.com/v1',
      envApiKeyVar: 'DEEPSEEK_API_KEY',
      envModelVar: 'DEEPSEEK_DEFAULT_MODEL',
      defaultModel: process.env.DEEPSEEK_DEFAULT_MODEL?.trim() || 'deepseek-chat',
      fallbackModels: ['deepseek-chat', 'deepseek-reasoner'],
      toolModels: ['deepseek-chat'],
      reasoningModels: ['deepseek-reasoner', 'deepseek-chat'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 128_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'DEEPSEEK',
      docsUrl: 'https://platform.deepseek.com',
    },
    {
      id: 'freemodel',
      label: 'FreeModel Gateway',
      shortLabel: 'FreeModel',
      protocol: 'openai_compatible',
      baseUrl: freeModelBase,
      envApiKeyVar: 'FREEMODEL_API_KEY',
      envBaseUrlVar: 'FREEMODEL_BASE_URL',
      envModelVar: 'FREEMODEL_DEFAULT_MODEL',
      defaultModel: process.env.FREEMODEL_DEFAULT_MODEL?.trim() || 'gpt-4o-mini',
      fallbackModels: ['gpt-4o-mini', 'llama-3.3-70b-instruct', 'deepseek-chat'],
      visionModels: ['gpt-4o-mini'],
      toolModels: ['gpt-4o-mini'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: false,
        maxContextTokens: 64_000,
        costTier: 'free',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'FREEMODEL',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      shortLabel: 'OpenRouter',
      protocol: 'openai_compatible',
      baseUrl: 'https://openrouter.ai/api/v1',
      envApiKeyVar: 'OPENROUTER_API_KEY',
      envModelVar: 'OPENROUTER_DEFAULT_MODEL',
      defaultModel: process.env.OPENROUTER_DEFAULT_MODEL?.trim() || 'google/gemini-2.5-flash',
      fallbackModels: [
        'google/gemini-2.5-flash',
        'deepseek/deepseek-chat-v3-0324:free',
        'anthropic/claude-3.5-sonnet',
        'openai/gpt-4o-mini',
        'meta-llama/llama-3.3-70b-instruct',
      ],
      visionModels: ['google/gemini-2.5-flash', 'anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini'],
      toolModels: ['google/gemini-2.5-flash', 'anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini'],
      reasoningModels: ['openai/o3-mini', 'anthropic/claude-3.5-sonnet'],
      capabilities: {
        text: true,
        streaming: true,
        vision: true,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 200_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'OPENROUTER',
      docsUrl: 'https://openrouter.ai',
      extraHeaders: {
        'HTTP-Referer': process.env.APP_URL || 'https://faiza-ai.local',
        'X-Title': 'FAIZA AI Universal Orchestrator',
      },
    },
    {
      id: 'openai',
      label: 'OpenAI',
      shortLabel: 'OpenAI',
      protocol: 'openai_compatible',
      baseUrl: 'https://api.openai.com/v1',
      envApiKeyVar: 'OPENAI_API_KEY',
      envModelVar: 'OPENAI_DEFAULT_MODEL',
      defaultModel: process.env.OPENAI_DEFAULT_MODEL?.trim() || 'gpt-4o-mini',
      fallbackModels: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
      visionModels: ['gpt-4o-mini', 'gpt-4o'],
      toolModels: ['gpt-4o-mini', 'gpt-4o'],
      reasoningModels: ['o3-mini', 'gpt-4o'],
      capabilities: {
        text: true,
        streaming: true,
        vision: true,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 128_000,
        costTier: 'medium',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'OPENAI',
      docsUrl: 'https://platform.openai.com',
    },
    {
      id: 'anthropic',
      label: 'Anthropic Claude',
      shortLabel: 'Claude',
      protocol: 'anthropic',
      baseUrl: 'https://api.anthropic.com/v1',
      chatEndpoint: 'https://api.anthropic.com/v1/messages',
      modelsEndpoint: 'https://api.anthropic.com/v1/models',
      envApiKeyVar: 'ANTHROPIC_API_KEY',
      envModelVar: 'ANTHROPIC_DEFAULT_MODEL',
      defaultModel: process.env.ANTHROPIC_DEFAULT_MODEL?.trim() || 'claude-sonnet-4-20250514',
      fallbackModels: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
      visionModels: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
      toolModels: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
      reasoningModels: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest'],
      capabilities: {
        text: true,
        streaming: true,
        vision: true,
        tools: true,
        jsonMode: false,
        reasoning: true,
        maxContextTokens: 200_000,
        costTier: 'high',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'ANTHROPIC',
      docsUrl: 'https://docs.anthropic.com',
    },
    {
      id: 'xai',
      label: 'xAI Grok',
      shortLabel: 'Grok',
      protocol: 'openai_compatible',
      baseUrl: 'https://api.x.ai/v1',
      envApiKeyVar: 'XAI_API_KEY',
      envModelVar: 'XAI_DEFAULT_MODEL',
      defaultModel: process.env.XAI_DEFAULT_MODEL?.trim() || 'grok-3-mini',
      fallbackModels: ['grok-3-mini', 'grok-3'],
      toolModels: ['grok-3-mini', 'grok-3'],
      reasoningModels: ['grok-3-mini', 'grok-3'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 131_072,
        costTier: 'medium',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'XAI',
      docsUrl: 'https://docs.x.ai',
    },
    {
      id: 'groq',
      label: 'Groq Cloud',
      shortLabel: 'Groq',
      protocol: 'openai_compatible',
      baseUrl: validateSafeProviderUrl(process.env.GROQ_BASE_URL || '') || 'https://api.groq.com/openai/v1',
      envApiKeyVar: 'GROQ_API_KEY',
      envModelVar: 'GROQ_DEFAULT_MODEL',
      defaultModel: process.env.GROQ_DEFAULT_MODEL?.trim() || 'llama-3.3-70b-versatile',
      fallbackModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
      toolModels: ['llama-3.3-70b-versatile'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: false,
        maxContextTokens: 128_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'GROQ',
      docsUrl: 'https://console.groq.com',
    },
    {
      id: 'together',
      label: 'Together AI',
      shortLabel: 'Together',
      protocol: 'openai_compatible',
      baseUrl: 'https://api.together.xyz/v1',
      envApiKeyVar: 'TOGETHER_API_KEY',
      envModelVar: 'TOGETHER_DEFAULT_MODEL',
      defaultModel: process.env.TOGETHER_DEFAULT_MODEL?.trim() || 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
      fallbackModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'deepseek-ai/DeepSeek-V3'],
      toolModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 128_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'TOGETHER',
      docsUrl: 'https://docs.together.ai',
    },
    {
      id: 'cerebras',
      label: 'Cerebras Inference',
      shortLabel: 'Cerebras',
      protocol: 'openai_compatible',
      baseUrl: 'https://api.cerebras.ai/v1',
      envApiKeyVar: 'CEREBRAS_API_KEY',
      envModelVar: 'CEREBRAS_DEFAULT_MODEL',
      defaultModel: process.env.CEREBRAS_DEFAULT_MODEL?.trim() || 'llama-3.3-70b',
      fallbackModels: ['llama-3.3-70b', 'llama3.1-8b'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: false,
        maxContextTokens: 128_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'CEREBRAS',
      docsUrl: 'https://inference-docs.cerebras.ai',
    },
    {
      id: 'arena',
      label: 'Arena.ai',
      shortLabel: 'Arena',
      protocol: 'openai_compatible',
      baseUrl: 'https://api.arena.ai/v1',
      envApiKeyVar: 'ARENA_API_KEY',
      envModelVar: 'ARENA_DEFAULT_MODEL',
      defaultModel: process.env.ARENA_DEFAULT_MODEL?.trim() || 'arena-auto',
      fallbackModels: ['arena-auto'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: false,
        jsonMode: true,
        reasoning: true,
        maxContextTokens: 64_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'ARENA',
    },
    {
      id: 'openai_compatible',
      label: 'Custom OpenAI-Compatible',
      shortLabel: 'Custom API',
      protocol: 'openai_compatible',
      baseUrl: compatBase,
      envApiKeyVar: 'OPENAI_COMPAT_API_KEY',
      envBaseUrlVar: 'OPENAI_COMPAT_BASE_URL',
      envModelVar: 'OPENAI_COMPAT_DEFAULT_MODEL',
      defaultModel: process.env.OPENAI_COMPAT_DEFAULT_MODEL?.trim() || 'gpt-4o-mini',
      fallbackModels: [process.env.OPENAI_COMPAT_DEFAULT_MODEL?.trim() || 'gpt-4o-mini'],
      capabilities: {
        text: true,
        streaming: true,
        vision: false,
        tools: true,
        jsonMode: true,
        reasoning: false,
        maxContextTokens: 128_000,
        costTier: 'low',
      },
      isBuiltIn: true,
      apiKeyProviderKey: 'OPENAI_COMPAT',
    },
  ];
}

export function getDefaultOrchestratorConfig(): OrchestratorConfig {
  return {
    autoFailoverEnabled: true,
    autoModelSelection: true,
    routingStrategy: 'health_priority',
    providerPriority: [...DEFAULT_PROVIDER_PRIORITY],
    primaryProvider: 'gemini',
    fallbackProvider: 'deepseek',
    maxRetriesPerModel: 1,
    maxProviderAttempts: 6,
    timeoutMs: 25_000,
    cooldownSeconds: 60,
    circuitFailureThreshold: 3,
    defaultConcurrencyLimit: 6,
    providers: {},
    updatedAt: new Date().toISOString(),
  };
}

let cachedConfig: { value: OrchestratorConfig; expiresAt: number } | null = null;
let cachedCustomProviders: { value: CustomProviderRecord[]; expiresAt: number } | null = null;

export function invalidateOrchestratorRegistryCache(): void {
  cachedConfig = null;
  cachedCustomProviders = null;
}

export function normalizeOrchestratorConfig(
  raw: Partial<OrchestratorConfig> | null | undefined,
  knownProviderIds: UniversalProviderId[]
): OrchestratorConfig {
  const def = getDefaultOrchestratorConfig();
  if (!raw || typeof raw !== 'object') return def;

  const incomingPriority = Array.isArray(raw.providerPriority)
    ? raw.providerPriority.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    : [];
  const deduped = Array.from(new Set([...incomingPriority, ...knownProviderIds, ...DEFAULT_PROVIDER_PRIORITY]));

  const allowedStrategies = new Set([
    'priority',
    'health_priority',
    'lowest_latency',
    'cost_aware',
    'smart_capability',
  ]);
  const routingStrategy =
    typeof raw.routingStrategy === 'string' && allowedStrategies.has(raw.routingStrategy)
      ? (raw.routingStrategy as OrchestratorConfig['routingStrategy'])
      : def.routingStrategy;

  const clampInt = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };

  return {
    autoFailoverEnabled: raw.autoFailoverEnabled !== false,
    autoModelSelection: raw.autoModelSelection !== false,
    routingStrategy,
    providerPriority: deduped,
    primaryProvider:
      typeof raw.primaryProvider === 'string' && raw.primaryProvider.trim()
        ? raw.primaryProvider.trim()
        : deduped[0] || 'gemini',
    fallbackProvider:
      typeof raw.fallbackProvider === 'string' && raw.fallbackProvider.trim()
        ? raw.fallbackProvider.trim()
        : deduped[1] || 'deepseek',
    maxRetriesPerModel: clampInt(raw.maxRetriesPerModel, 0, 3, def.maxRetriesPerModel),
    maxProviderAttempts: clampInt(raw.maxProviderAttempts, 1, 16, def.maxProviderAttempts),
    timeoutMs: clampInt(raw.timeoutMs, 3_000, 90_000, def.timeoutMs),
    cooldownSeconds: clampInt(raw.cooldownSeconds, 10, 1800, def.cooldownSeconds),
    circuitFailureThreshold: clampInt(raw.circuitFailureThreshold, 2, 10, def.circuitFailureThreshold),
    defaultConcurrencyLimit: clampInt(raw.defaultConcurrencyLimit, 1, 32, def.defaultConcurrencyLimit),
    providers: raw.providers && typeof raw.providers === 'object' ? raw.providers : {},
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export async function listCustomProviders(): Promise<CustomProviderRecord[]> {
  if (cachedCustomProviders && cachedCustomProviders.expiresAt > Date.now()) {
    return cachedCustomProviders.value;
  }
  try {
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, CUSTOM_PROVIDERS_KEY))
      .limit(1);
    const arr = Array.isArray((row?.value as { items?: unknown })?.items)
      ? ((row!.value as { items: CustomProviderRecord[] }).items)
      : [];
    cachedCustomProviders = { value: arr, expiresAt: Date.now() + 15_000 };
    return arr;
  } catch {
    return [];
  }
}

export async function saveCustomProviderRecord(input: {
  id?: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
  fallbackModels?: string[];
  apiKey?: string;
  enabled?: boolean;
  capabilities?: Partial<ProviderCapabilities>;
}): Promise<CustomProviderRecord> {
  const safeBase = validateSafeProviderUrl(input.baseUrl);
  if (!safeBase) {
    throw new Error('Custom provider Base URL must be a valid public HTTPS URL (no localhost or private IPs).');
  }
  const label = input.label.trim().slice(0, 64);
  if (!label) throw new Error('Provider name is required.');
  const defaultModel = input.defaultModel.trim().slice(0, 120);
  if (!defaultModel) throw new Error('Default model ID is required.');

  const existing = await listCustomProviders();
  const now = new Date().toISOString();
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'provider';
  const id = input.id && input.id.startsWith('custom:')
    ? input.id
    : `custom:${slug}-${Date.now().toString(36).slice(-4)}`;

  const prev = existing.find((p) => p.id === id);
  const rawKey = input.apiKey?.trim();
  const apiKeyEncrypted = rawKey ? encryptApiKey(rawKey) : prev?.apiKeyEncrypted ?? null;
  const apiKeyMasked = rawKey
    ? rawKey.length > 8
      ? `${rawKey.slice(0, 4)}••••${rawKey.slice(-4)}`
      : '••••••••'
    : prev?.apiKeyMasked ?? null;

  const record: CustomProviderRecord = {
    id,
    label,
    baseUrl: safeBase,
    defaultModel,
    fallbackModels: Array.isArray(input.fallbackModels) && input.fallbackModels.length > 0
      ? input.fallbackModels.map((m) => m.trim()).filter(Boolean).slice(0, 8)
      : [defaultModel],
    enabled: input.enabled ?? prev?.enabled ?? true,
    apiKeyEncrypted,
    apiKeyMasked,
    capabilities: {
      text: true,
      streaming: input.capabilities?.streaming ?? prev?.capabilities.streaming ?? true,
      vision: input.capabilities?.vision ?? prev?.capabilities.vision ?? false,
      tools: input.capabilities?.tools ?? prev?.capabilities.tools ?? true,
      jsonMode: input.capabilities?.jsonMode ?? prev?.capabilities.jsonMode ?? true,
      reasoning: input.capabilities?.reasoning ?? prev?.capabilities.reasoning ?? false,
      maxContextTokens: Math.max(4_096, Math.min(2_000_000, Number(input.capabilities?.maxContextTokens) || 128_000)),
      costTier: input.capabilities?.costTier || prev?.capabilities.costTier || 'low',
    },
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };

  const next = prev ? existing.map((p) => (p.id === id ? record : p)) : [...existing, record];
  await db
    .insert(systemSettings)
    .values({ key: CUSTOM_PROVIDERS_KEY, value: { items: next } })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: { items: next }, updatedAt: new Date() },
    });

  invalidateOrchestratorRegistryCache();
  return record;
}

export async function deleteCustomProviderRecord(id: string): Promise<boolean> {
  const existing = await listCustomProviders();
  const next = existing.filter((p) => p.id !== id);
  if (next.length === existing.length) return false;

  await db
    .insert(systemSettings)
    .values({ key: CUSTOM_PROVIDERS_KEY, value: { items: next } })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: { items: next }, updatedAt: new Date() },
    });

  invalidateOrchestratorRegistryCache();
  return true;
}

export function decryptCustomProviderKey(record: CustomProviderRecord): string | null {
  if (!record.apiKeyEncrypted) return null;
  try {
    return decryptApiKey(record.apiKeyEncrypted);
  } catch {
    return null;
  }
}

export async function getAllRegisteredProviders(): Promise<ProviderDescriptor[]> {
  const builtIns = getBuiltInProviders();
  const customs = await listCustomProviders();
  const customDescriptors: ProviderDescriptor[] = customs.map((c) => ({
    id: c.id,
    label: c.label,
    shortLabel: c.label.slice(0, 12),
    protocol: 'openai_compatible',
    baseUrl: c.baseUrl,
    defaultModel: c.defaultModel,
    fallbackModels: c.fallbackModels.length > 0 ? c.fallbackModels : [c.defaultModel],
    visionModels: c.capabilities.vision ? [c.defaultModel, ...c.fallbackModels] : [],
    toolModels: c.capabilities.tools ? [c.defaultModel, ...c.fallbackModels] : [],
    reasoningModels: c.capabilities.reasoning ? [c.defaultModel, ...c.fallbackModels] : [],
    capabilities: c.capabilities,
    isBuiltIn: false,
  }));
  return [...builtIns, ...customDescriptors];
}

export async function getOrchestratorConfig(): Promise<OrchestratorConfig> {
  if (cachedConfig && cachedConfig.expiresAt > Date.now()) {
    return cachedConfig.value;
  }
  const all = await getAllRegisteredProviders();
  const knownIds = all.map((p) => p.id);
  try {
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, ORCHESTRATOR_CONFIG_KEY))
      .limit(1);
    const normalized = normalizeOrchestratorConfig(
      row?.value as Partial<OrchestratorConfig> | undefined,
      knownIds
    );
    cachedConfig = { value: normalized, expiresAt: Date.now() + 10_000 };
    return normalized;
  } catch {
    return normalizeOrchestratorConfig(null, knownIds);
  }
}

export async function updateOrchestratorConfig(
  patch: Partial<OrchestratorConfig>
): Promise<OrchestratorConfig> {
  const all = await getAllRegisteredProviders();
  const current = await getOrchestratorConfig();
  const merged: Partial<OrchestratorConfig> = {
    ...current,
    ...patch,
    providers: {
      ...current.providers,
      ...(patch.providers || {}),
    },
    updatedAt: new Date().toISOString(),
  };
  const normalized = normalizeOrchestratorConfig(
    merged,
    all.map((p) => p.id)
  );
  await db
    .insert(systemSettings)
    .values({ key: ORCHESTRATOR_CONFIG_KEY, value: normalized as unknown as Record<string, unknown> })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: normalized as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });
  invalidateOrchestratorRegistryCache();
  return normalized;
}
