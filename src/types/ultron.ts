export type UltronConcreteProviderId = 'groq' | 'gemini' | 'openrouter' | 'ollama';

export type UltronProviderId = 'auto' | UltronConcreteProviderId;

export type UltronFallbackProviderId = UltronConcreteProviderId | 'none';

export type UltronSecretProviderId = 'groq' | 'gemini' | 'openrouter' | 'ollama';

export type UltronOrbState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'RESEARCHING'
  | 'EXECUTING'
  | 'SPEAKING'
  | 'SUCCESS'
  | 'ERROR';

export type UltronOrbColorPreset =
  | 'crimson_orange'
  | 'reactor_red'
  | 'solar_amber'
  | 'obsidian_ember';

export type UltronAgentId =
  | 'master'
  | 'research'
  | 'coder'
  | 'browser'
  | 'vision'
  | 'reasoning'
  | 'memory'
  | 'execution';

export type UltronAgentStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'waiting_confirm'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type UltronToolId =
  | 'web_search'
  | 'browser_fetch'
  | 'calculator'
  | 'file_analysis'
  | 'screenshot_analysis'
  | 'memory_lookup'
  | 'device_action';

export type UltronVisualStyle = 'orb' | 'character' | 'hybrid';

export interface UltronToolPermissions {
  webSearch: boolean;
  browserAccess: boolean;
  visionAccess: boolean;
  memoryAccess: boolean;
  fileAnalysis: boolean;
  calculator: boolean;
  deviceActions: boolean;
}

export interface UltronModeConfig {
  provider: UltronProviderId;
  primaryProvider: UltronConcreteProviderId;
  fallbackProvider: UltronFallbackProviderId;
  groqModel: string;
  geminiModel: string;
  model: string;
  voiceId: string;
  voiceRate: number;
  autoSpeak: boolean;
  orbColor: UltronOrbColorPreset;
  orbAnimationEnabled: boolean;
  visualStyle: UltronVisualStyle;
  maxAgents: number;
  maxIterations: number;
  autonomousMode: boolean;
  requireConfirmation: boolean;
  ollamaBaseUrl: string;
  toolPermissions: UltronToolPermissions;
}

export interface UltronKeyStatusEntry {
  provider: UltronSecretProviderId;
  configured: boolean;
  source: 'user_encrypted' | 'server_env' | 'managed_key' | 'none';
  preview: string | null;
}

export interface UltronProviderHealth {
  id: UltronConcreteProviderId;
  label: string;
  configured: boolean;
  source: 'user_encrypted' | 'server_env' | 'managed_key' | 'unavailable';
  defaultModel: string;
  supportedModels: string[];
  note: string;
}

export interface UltronProviderTestResult {
  ok: boolean;
  provider: UltronConcreteProviderId;
  model: string;
  latencyMs: number;
  message: string;
  testedSource: 'draft_key' | 'user_encrypted' | 'server_env' | 'managed_key' | 'none';
  statusCode?: number;
  retryAfterSec?: number;
}

export interface UltronAgentDefinition {
  id: UltronAgentId;
  name: string;
  shortRole: string;
  description: string;
  accentHex: string;
  allowedTools: UltronToolId[];
  defaultTimeoutMs: number;
  maxRetries: number;
}

export interface UltronToolDefinition {
  id: UltronToolId;
  name: string;
  description: string;
  requiresConfirmation: boolean;
  platformNote: string;
  inputHint: string;
  permissionKey: keyof UltronToolPermissions;
}

export interface UltronSubtaskState {
  id: string;
  agentId: UltronAgentId;
  agentName: string;
  title: string;
  instruction: string;
  dependsOn: string[];
  status: UltronAgentStatus;
  output?: string;
  error?: string;
  provider?: UltronConcreteProviderId;
  model?: string;
  tokens?: number;
  latencyMs?: number;
  attempts?: number;
  startedAt?: string;
  finishedAt?: string;
}

export interface UltronToolAuditEntry {
  id: string;
  toolId: string;
  target: string;
  status: 'ALLOWED' | 'BLOCKED' | 'PENDING_CONFIRM' | 'EXECUTED' | 'FAILED' | 'STOPPED';
  summary: string;
  createdAt: string;
}

export interface UltronPendingConfirmation {
  confirmationId: string;
  runId: string;
  toolId: UltronToolId;
  agentId: UltronAgentId;
  reason: string;
  inputPreview: string;
}

export interface UltronRunSummary {
  runId: string;
  prompt: string;
  mode: 'single' | 'multi_agent';
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  orbState: UltronOrbState;
  providerUsed?: UltronConcreteProviderId;
  modelUsed?: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  iterationsUsed: number;
  subtasks: UltronSubtaskState[];
  finalAnswer: string;
  error?: string;
  startedAt: string;
  finishedAt?: string;
}

export type UltronStreamEvent =
  | { type: 'run_started'; runId: string; mode: 'single' | 'multi_agent'; startedAt: string }
  | { type: 'orb_state'; state: UltronOrbState; detail?: string }
  | { type: 'plan_ready'; subtasks: UltronSubtaskState[] }
  | { type: 'agent_update'; subtask: UltronSubtaskState }
  | { type: 'tool_event'; entry: UltronToolAuditEntry }
  | { type: 'confirm_required'; confirmation: UltronPendingConfirmation }
  | { type: 'token'; delta: string }
  | {
      type: 'usage';
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      provider: UltronConcreteProviderId;
      model: string;
    }
  | { type: 'done'; run: UltronRunSummary }
  | { type: 'error'; message: string };

export interface UltronStatusResponse {
  agents: UltronAgentDefinition[];
  tools: UltronToolDefinition[];
  providers: UltronProviderHealth[];
  keyStatuses: UltronKeyStatusEntry[];
  config: UltronModeConfig;
  platformCapabilities: {
    webVoiceRecognition: string;
    offlineWakeWordOnAndroid: string;
    windowsPcControl: string;
    shellExecution: string;
  };
}

export const DEFAULT_ULTRON_GROQ_MODEL = 'llama-3.3-70b-versatile';
export const DEFAULT_ULTRON_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const DEFAULT_ULTRON_MODE_CONFIG: UltronModeConfig = {
  provider: 'gemini',
  primaryProvider: 'gemini',
  fallbackProvider: 'groq',
  groqModel: DEFAULT_ULTRON_GROQ_MODEL,
  geminiModel: DEFAULT_ULTRON_GEMINI_MODEL,
  model: DEFAULT_ULTRON_GEMINI_MODEL,
  voiceId: 'Charon',
  voiceRate: 0.98,
  autoSpeak: false,
  orbColor: 'crimson_orange',
  orbAnimationEnabled: true,
  visualStyle: 'hybrid',
  maxAgents: 4,
  maxIterations: 3,
  autonomousMode: false,
  requireConfirmation: true,
  ollamaBaseUrl: '',
  toolPermissions: {
    webSearch: true,
    browserAccess: true,
    visionAccess: true,
    memoryAccess: true,
    fileAnalysis: true,
    calculator: true,
    deviceActions: false,
  },
};

export const ULTRON_ORB_PALETTES: Record<
  UltronOrbColorPreset,
  { label: string; primary: string; secondary: string; core: string; glowRgba: string }
> = {
  crimson_orange: {
    label: 'Crimson Orange',
    primary: '#FF3B1F',
    secondary: '#FF8A1F',
    core: '#FFE4C7',
    glowRgba: 'rgba(255, 59, 31, 0.45)',
  },
  reactor_red: {
    label: 'Reactor Red',
    primary: '#EF4444',
    secondary: '#FB7185',
    core: '#FEE2E2',
    glowRgba: 'rgba(239, 68, 68, 0.48)',
  },
  solar_amber: {
    label: 'Solar Amber',
    primary: '#F97316',
    secondary: '#FACC15',
    core: '#FEF3C7',
    glowRgba: 'rgba(249, 115, 22, 0.45)',
  },
  obsidian_ember: {
    label: 'Obsidian Ember',
    primary: '#DC2626',
    secondary: '#EA580C',
    core: '#FCA5A5',
    glowRgba: 'rgba(220, 38, 38, 0.5)',
  },
};

function cleanModelId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 120).replace(/[^a-zA-Z0-9._:/-]/g, '');
  return cleaned || fallback;
}

export function sanitizeUltronModeConfig(
  input?: Partial<UltronModeConfig> | null
): UltronModeConfig {
  const src = (input && typeof input === 'object' ? input : {}) as Partial<UltronModeConfig> & {
    provider?: string;
    primaryProvider?: string;
    fallbackProvider?: string;
  };
  const validConcrete: UltronConcreteProviderId[] = ['groq', 'gemini', 'openrouter', 'ollama'];
  const validProviders: UltronProviderId[] = ['auto', ...validConcrete];
  const validFallbacks: UltronFallbackProviderId[] = [...validConcrete, 'none'];
  const validOrbColors: UltronOrbColorPreset[] = [
    'crimson_orange',
    'reactor_red',
    'solar_amber',
    'obsidian_ember',
  ];
  const validVisualStyles: UltronVisualStyle[] = ['orb', 'character', 'hybrid'];

  // Gracefully map any legacy removed provider (such as 'nvidia') to Gemini without breaking OpenUltron.
  const rawPrimary =
    typeof src.primaryProvider === 'string' &&
    validConcrete.includes(src.primaryProvider as UltronConcreteProviderId)
      ? (src.primaryProvider as UltronConcreteProviderId)
      : typeof src.provider === 'string' &&
          validConcrete.includes(src.provider as UltronConcreteProviderId)
        ? (src.provider as UltronConcreteProviderId)
        : DEFAULT_ULTRON_MODE_CONFIG.primaryProvider;

  const provider: UltronProviderId =
    typeof src.provider === 'string' && validProviders.includes(src.provider as UltronProviderId)
      ? src.provider === 'auto'
        ? 'auto'
        : rawPrimary
      : rawPrimary;

  let fallbackProvider: UltronFallbackProviderId =
    typeof src.fallbackProvider === 'string' &&
    validFallbacks.includes(src.fallbackProvider as UltronFallbackProviderId)
      ? (src.fallbackProvider as UltronFallbackProviderId)
      : rawPrimary === 'groq'
        ? 'gemini'
        : 'groq';

  if (fallbackProvider === rawPrimary) {
    fallbackProvider = rawPrimary === 'groq' ? 'gemini' : 'groq';
  }

  const orbColor =
    typeof src.orbColor === 'string' && validOrbColors.includes(src.orbColor as UltronOrbColorPreset)
      ? (src.orbColor as UltronOrbColorPreset)
      : DEFAULT_ULTRON_MODE_CONFIG.orbColor;

  const visualStyle =
    typeof src.visualStyle === 'string' &&
    validVisualStyles.includes(src.visualStyle as UltronVisualStyle)
      ? (src.visualStyle as UltronVisualStyle)
      : DEFAULT_ULTRON_MODE_CONFIG.visualStyle;

  const voiceRateNum = Number(src.voiceRate);
  const voiceRate = Number.isFinite(voiceRateNum)
    ? Math.max(0.7, Math.min(1.4, Number(voiceRateNum.toFixed(2))))
    : DEFAULT_ULTRON_MODE_CONFIG.voiceRate;

  const maxAgentsNum = Number(src.maxAgents);
  const maxAgents = Number.isFinite(maxAgentsNum)
    ? Math.max(1, Math.min(8, Math.round(maxAgentsNum)))
    : DEFAULT_ULTRON_MODE_CONFIG.maxAgents;

  const maxIterNum = Number(src.maxIterations);
  const maxIterations = Number.isFinite(maxIterNum)
    ? Math.max(1, Math.min(6, Math.round(maxIterNum)))
    : DEFAULT_ULTRON_MODE_CONFIG.maxIterations;

  const groqModel = cleanModelId(src.groqModel, DEFAULT_ULTRON_GROQ_MODEL);
  const geminiModel = cleanModelId(src.geminiModel, DEFAULT_ULTRON_GEMINI_MODEL);
  const defaultModelForPrimary =
    rawPrimary === 'groq'
      ? groqModel
      : rawPrimary === 'gemini'
        ? geminiModel
        : cleanModelId(src.model, DEFAULT_ULTRON_GEMINI_MODEL);
  const model =
    rawPrimary === 'groq'
      ? groqModel
      : rawPrimary === 'gemini'
        ? geminiModel
        : cleanModelId(src.model, defaultModelForPrimary);

  const voiceId =
    typeof src.voiceId === 'string' && ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(src.voiceId)
      ? src.voiceId
      : DEFAULT_ULTRON_MODE_CONFIG.voiceId;

  const ollamaBaseUrl =
    typeof src.ollamaBaseUrl === 'string' ? src.ollamaBaseUrl.trim().slice(0, 200) : '';

  const tp =
    src.toolPermissions && typeof src.toolPermissions === 'object'
      ? src.toolPermissions
      : ({} as Partial<UltronToolPermissions>);
  const defaults = DEFAULT_ULTRON_MODE_CONFIG.toolPermissions;

  return {
    provider,
    primaryProvider: rawPrimary,
    fallbackProvider,
    groqModel,
    geminiModel,
    model,
    voiceId,
    voiceRate,
    autoSpeak: typeof src.autoSpeak === 'boolean' ? src.autoSpeak : DEFAULT_ULTRON_MODE_CONFIG.autoSpeak,
    orbColor,
    orbAnimationEnabled:
      typeof src.orbAnimationEnabled === 'boolean'
        ? src.orbAnimationEnabled
        : DEFAULT_ULTRON_MODE_CONFIG.orbAnimationEnabled,
    visualStyle,
    maxAgents,
    maxIterations,
    autonomousMode:
      typeof src.autonomousMode === 'boolean'
        ? src.autonomousMode
        : DEFAULT_ULTRON_MODE_CONFIG.autonomousMode,
    requireConfirmation:
      typeof src.requireConfirmation === 'boolean'
        ? src.requireConfirmation
        : DEFAULT_ULTRON_MODE_CONFIG.requireConfirmation,
    ollamaBaseUrl,
    toolPermissions: {
      webSearch: typeof tp.webSearch === 'boolean' ? tp.webSearch : defaults.webSearch,
      browserAccess: typeof tp.browserAccess === 'boolean' ? tp.browserAccess : defaults.browserAccess,
      visionAccess: typeof tp.visionAccess === 'boolean' ? tp.visionAccess : defaults.visionAccess,
      memoryAccess: typeof tp.memoryAccess === 'boolean' ? tp.memoryAccess : defaults.memoryAccess,
      fileAnalysis: typeof tp.fileAnalysis === 'boolean' ? tp.fileAnalysis : defaults.fileAnalysis,
      calculator: typeof tp.calculator === 'boolean' ? tp.calculator : defaults.calculator,
      deviceActions: typeof tp.deviceActions === 'boolean' ? tp.deviceActions : defaults.deviceActions,
    },
  };
}
