export type BuiltInUniversalProviderId =
  | 'gemini'
  | 'deepseek'
  | 'freemodel'
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'xai'
  | 'groq'
  | 'together'
  | 'cerebras'
  | 'arena'
  | 'openai_compatible';

export type UniversalProviderId = BuiltInUniversalProviderId | (string & {});

export type ProviderProtocol = 'gemini' | 'anthropic' | 'openai_compatible';

export type CostTier = 'free' | 'low' | 'medium' | 'high';

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type RoutingStrategy =
  | 'priority'
  | 'health_priority'
  | 'lowest_latency'
  | 'cost_aware'
  | 'smart_capability';

export type NormalizedErrorCategory =
  | 'RATE_LIMIT'
  | 'SERVER_ERROR'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'AUTH_INVALID'
  | 'PERMISSION_DENIED'
  | 'INSUFFICIENT_BALANCE'
  | 'MODEL_UNAVAILABLE'
  | 'INVALID_REQUEST'
  | 'SAFETY_REJECTION'
  | 'ABORTED'
  | 'UNKNOWN';

export interface ClassifiedProviderError {
  category: NormalizedErrorCategory;
  httpStatus: number | null;
  message: string;
  shouldSwitchProvider: boolean;
  shouldTryNextModel: boolean;
  shouldRetrySameModel: boolean;
  shouldDisableProvider: boolean;
  respectSafetyStop: boolean;
  retryAfterMs?: number;
  cooldownSeconds?: number;
}

export interface ProviderCapabilities {
  text: boolean;
  streaming: boolean;
  vision: boolean;
  tools: boolean;
  jsonMode: boolean;
  reasoning: boolean;
  maxContextTokens: number;
  costTier: CostTier;
}

export interface ProviderDescriptor {
  id: UniversalProviderId;
  label: string;
  shortLabel: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  modelsEndpoint?: string;
  chatEndpoint?: string;
  envApiKeyVar?: string;
  envBaseUrlVar?: string;
  envModelVar?: string;
  defaultModel: string;
  fallbackModels: string[];
  visionModels?: string[];
  toolModels?: string[];
  reasoningModels?: string[];
  capabilities: ProviderCapabilities;
  isBuiltIn: boolean;
  apiKeyProviderKey?: string; // Maps to managed_api_keys.provider
  docsUrl?: string;
  extraHeaders?: Record<string, string>;
}

export interface CustomProviderRecord {
  id: string; // e.g. 'custom:my-gateway'
  label: string;
  baseUrl: string;
  defaultModel: string;
  fallbackModels: string[];
  enabled: boolean;
  apiKeyEncrypted?: string | null;
  apiKeyMasked?: string | null;
  capabilities: ProviderCapabilities;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderOverrideConfig {
  enabled?: boolean;
  defaultModel?: string;
  fallbackModels?: string[];
  maxConcurrency?: number;
}

export interface OrchestratorConfig {
  autoFailoverEnabled: boolean;
  autoModelSelection: boolean;
  routingStrategy: RoutingStrategy;
  providerPriority: UniversalProviderId[];
  primaryProvider: UniversalProviderId;
  fallbackProvider: UniversalProviderId;
  maxRetriesPerModel: number;
  maxProviderAttempts: number;
  timeoutMs: number;
  cooldownSeconds: number;
  circuitFailureThreshold: number;
  defaultConcurrencyLimit: number;
  providers: Record<string, ProviderOverrideConfig>;
  updatedAt: string;
}

export interface ProviderHealthSnapshot {
  providerId: UniversalProviderId;
  label: string;
  protocol: ProviderProtocol;
  enabled: boolean;
  configured: boolean;
  keySource: 'managed_key' | 'env' | 'custom_encrypted' | 'none';
  managedKeyCount: number;
  status: 'HEALTHY' | 'DEGRADED' | 'RATE_LIMITED' | 'COOLDOWN' | 'AUTH_ERROR' | 'NO_BALANCE' | 'DISABLED' | 'UNCONFIGURED';
  circuitState: CircuitBreakerState;
  authStatus: 'OK' | 'INVALID' | 'PERMISSION_DENIED' | 'UNCONFIGURED';
  rateLimitStatus: 'OK' | 'LIMITED';
  avgLatencyMs: number;
  lastLatencyMs: number | null;
  rollingRequests: number;
  rollingErrors: number;
  errorRate: number; // 0..1
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  rateLimitHits: number;
  activeConcurrency: number;
  cooldownUntil: string | null;
  cooldownRemainingSec: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastHttpStatus: number | null;
  lastError: string | null;
  defaultModel: string;
  availableModels: string[];
  capabilities: ProviderCapabilities;
  isBuiltIn: boolean;
  priorityIndex: number;
}

export interface FailoverEventRecord {
  id: string;
  timestamp: string;
  taskId?: string;
  module: string;
  fromProvider: string;
  fromModel?: string;
  toProvider: string | null;
  toModel?: string;
  errorCategory: NormalizedErrorCategory;
  httpStatus: number | null;
  reason: string;
  latencyMs: number;
  recovered: boolean;
}

export interface NormalizedAttachment {
  mimeType: string;
  dataBase64: string;
  fileName?: string;
}

export interface NormalizedToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema object
}

export interface NormalizedToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface NormalizedToolResult {
  toolCallId: string;
  name: string;
  result: Record<string, unknown>;
}

export interface NormalizedMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  attachments?: NormalizedAttachment[];
  toolCalls?: NormalizedToolCall[];
  toolResults?: NormalizedToolResult[];
}

export interface OrchestratorRequirements {
  vision?: boolean;
  tools?: boolean;
  streaming?: boolean;
  reasoning?: boolean;
  jsonMode?: boolean;
  minContextTokens?: number;
  preferLowCost?: boolean;
  preferLowLatency?: boolean;
}

export interface OrchestratorRequest {
  userId?: number | null;
  module: string; // e.g. 'chat', 'voice', 'research', 'multi_agent', 'doctor', 'trading', 'screen_vision', 'browser', 'ultron', 'poster_studio', 'auto_reply'
  taskId?: string;
  idempotencyKey?: string;
  preferredProvider?: UniversalProviderId;
  preferredModel?: string;
  systemInstruction: string;
  messages: NormalizedMessage[];
  memoryContext?: string;
  personalityLabel?: string;
  tools?: NormalizedToolDef[];
  executedToolResults?: NormalizedToolResult[];
  alreadyEmittedText?: string;
  jsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  requirements?: OrchestratorRequirements;
  timeoutMs?: number;
  maxRetries?: number;
  maxProviderAttempts?: number;
  signal?: AbortSignal;
  workflowState?: Record<string, unknown>;
}

export interface AttemptTraceEntry {
  providerId: UniversalProviderId;
  model: string;
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED';
  errorCategory?: NormalizedErrorCategory;
  httpStatus?: number | null;
  latencyMs: number;
  reason?: string;
}

export interface OrchestratorResult {
  text: string;
  provider: UniversalProviderId;
  model: string;
  toolCalls: NormalizedToolCall[];
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  attempts: number;
  failoverUsed: boolean;
  stoppedForSafety?: boolean;
  trace: AttemptTraceEntry[];
  workflowState?: Record<string, unknown>;
}

export interface OrchestratorStreamCallbacks {
  onChunk: (deltaText: string, provider: UniversalProviderId, model: string) => void;
  onStatus?: (status: {
    phase: 'ATTEMPTING' | 'SWITCHING' | 'RESUMING' | 'COMPLETED' | 'SAFETY_STOP' | 'EXHAUSTED';
    provider: UniversalProviderId;
    model?: string;
    reason?: string;
    fromProvider?: UniversalProviderId;
  }) => void;
  onToolCall?: (calls: NormalizedToolCall[], provider: UniversalProviderId, model: string) => void;
}

export interface ProviderTestResult {
  providerId: UniversalProviderId;
  label: string;
  status: 'VALID' | 'RATE_LIMITED' | 'INVALID' | 'UNCONFIGURED' | 'ERROR';
  latencyMs: number;
  message: string;
  modelChecked?: string;
  checkedAt: string;
}

export interface OrchestratorStatusPayload {
  config: OrchestratorConfig;
  providers: ProviderHealthSnapshot[];
  customProviders: Omit<CustomProviderRecord, 'apiKeyEncrypted'>[];
  failoverLogs: FailoverEventRecord[];
  summary: {
    totalProviders: number;
    configuredProviders: number;
    healthyProviders: number;
    degradedOrCooldown: number;
    openCircuits: number;
    totalRequests: number;
    totalFailovers: number;
    avgLatencyMs: number;
  };
}
