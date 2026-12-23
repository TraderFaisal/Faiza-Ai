import type { FaizaPersonalityMode } from './faiza.ts';

export type MultiAgentId =
  | 'master'
  | 'research'
  | 'developer'
  | 'analyst'
  | 'writer'
  | 'qa'
  | 'planner'
  | 'security';

export type MultiAgentStatus =
  | 'Idle'
  | 'Planning'
  | 'Waiting'
  | 'Working'
  | 'Reviewing'
  | 'Completed'
  | 'Failed'
  | 'Cancelled';

export type MultiAgentRunStatus =
  | 'QUEUED'
  | 'PLANNING'
  | 'RUNNING'
  | 'AWAITING_CONFIRMATION'
  | 'REVIEWING'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED'
  | 'CANCELLED';

export type MultiAgentProviderId =
  | 'gemini'
  | 'arena'
  | 'groq'
  | 'xai'
  | 'openrouter'
  | 'openai_compatible';

export type MultiAgentDispatchMode = 'auto' | 'force_team' | 'direct';

export interface AgentEvidenceItem {
  source: string;
  title?: string;
  snippet: string;
  url?: string;
}

export interface AgentNextAction {
  type: 'none' | 'delegate_hint' | 'request_confirmation' | 'retry_suggested' | 'final_synthesis';
  summary: string;
  targetTool?: string;
  confirmationReason?: string;
}

/**
 * Validated structured message emitted by every specialized agent.
 * Treated strictly as untrusted data — never executed directly.
 */
export interface StructuredAgentMessage {
  agent_id: MultiAgentId;
  task_id: string;
  status: Extract<MultiAgentStatus, 'Completed' | 'Failed' | 'Reviewing' | 'Waiting' | 'Cancelled'>;
  result: string;
  evidence: AgentEvidenceItem[];
  confidence: number; // 0..1
  errors: string[];
  next_action: AgentNextAction;
}

export interface AgentToolPermissionSpec {
  allowedTools: string[];
  confirmationRequiredTools: string[];
  capabilitiesSummary: string;
}

export interface AgentRoleDefinition {
  id: MultiAgentId;
  name: string;
  shortRole: string;
  description: string;
  accentHex: string;
  systemInstruction: string;
  preferredProvider: MultiAgentProviderId;
  preferredModelTier: 'fast' | 'balanced' | 'reasoning' | 'coding';
  defaultGeminiModel: string;
  defaultOpenRouterModel?: string;
  maxRetries: number;
  timeoutMs: number;
  toolPermissions: AgentToolPermissionSpec;
}

export interface MultiAgentSubtaskSpec {
  taskId: string;
  title: string;
  description: string;
  agentId: Exclude<MultiAgentId, 'master'>;
  dependsOn: string[];
  waveIndex: number;
  priority: 'low' | 'medium' | 'high';
  expectedOutput: string;
  requestedTool?: string | null;
}

export interface MultiAgentExecutionPlan {
  requiresMultiAgent: boolean;
  complexity: 'simple' | 'moderate' | 'complex';
  reasoning: string;
  maxWave: number;
  tasks: MultiAgentSubtaskSpec[];
}

export interface MultiAgentTaskState extends MultiAgentSubtaskSpec {
  status: MultiAgentStatus;
  retryCount: number;
  maxRetries: number;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number;
  providerUsed: MultiAgentProviderId | null;
  modelUsed: string | null;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  output: StructuredAgentMessage | null;
  errorMessage: string | null;
  confirmationRequired: boolean;
  confirmationApproved: boolean | null;
  confirmationReason: string | null;
  confirmationAction: string | null;
  toolOutputs: Array<{ tool: string; summary: string; ok: boolean }>;
}

export interface SharedWorkspaceEntry {
  id: string;
  runId: string;
  taskId: string;
  authorAgentId: MultiAgentId;
  title: string;
  summary: string;
  evidence: AgentEvidenceItem[];
  confidence: number;
  approved: boolean;
  visibleToAgents: MultiAgentId[];
  createdAt: string;
}

export interface MultiAgentBudgetConfig {
  maxConcurrency: number;
  maxDepth: number;
  maxRetries: number;
  maxDurationMs: number;
  maxTotalRequests: number;
  maxTotalTokens: number;
  maxTotalCostUsd: number;
}

export interface MultiAgentUsageStats {
  totalRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  peakParallelTasks: number;
  durationMs: number;
  providersUsed: Record<string, number>;
  agentsUsed: Record<string, number>;
}

export interface MultiAgentRunSnapshot {
  id: string;
  prompt: string;
  dispatchMode: MultiAgentDispatchMode;
  activePersonality: FaizaPersonalityMode;
  status: MultiAgentRunStatus;
  requiresMultiAgent: boolean;
  complexity: 'simple' | 'moderate' | 'complex';
  planReasoning: string;
  finalResult: string | null;
  conflictsResolved: string[];
  errorMessage: string | null;
  budget: MultiAgentBudgetConfig;
  usage: MultiAgentUsageStats;
  tasks: MultiAgentTaskState[];
  workspace: SharedWorkspaceEntry[];
  agentStates: Record<MultiAgentId, MultiAgentStatus>;
  pendingConfirmations: Array<{
    taskId: string;
    agentId: MultiAgentId;
    action: string;
    reason: string;
  }>;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface ProviderAvailabilityInfo {
  id: MultiAgentProviderId;
  label: string;
  configured: boolean;
  source: 'env' | 'managed_key' | 'unavailable';
  supportedModels: string[];
  note: string;
}

export interface MultiAgentWsEvent {
  type:
    | 'connected'
    | 'run:init'
    | 'run:created'
    | 'run:status'
    | 'run:plan'
    | 'task:updated'
    | 'workspace:published'
    | 'confirmation:required'
    | 'confirmation:resolved'
    | 'budget:updated'
    | 'run:completed'
    | 'run:failed'
    | 'run:cancelled'
    | 'error';
  runId?: string;
  timestamp: string;
  payload?: Record<string, unknown>;
}
