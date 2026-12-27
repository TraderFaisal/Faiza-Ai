export type AgenticTaskStatus =
  | 'IDLE'
  | 'PLANNING'
  | 'RUNNING'
  | 'WAITING_FOR_APPROVAL'
  | 'PAUSED'
  | 'RETRYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type AgenticStepStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'WAITING_FOR_APPROVAL'
  | 'RETRYING'
  | 'COMPLETED'
  | 'VERIFIED'
  | 'UNVERIFIED'
  | 'FAILED'
  | 'BLOCKED'
  | 'SKIPPED'
  | 'CANCELLED';

export type AgenticRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AgenticVerificationStatus = 'PENDING' | 'VERIFIED' | 'UNVERIFIED' | 'FAILED';

export type AgenticActivityPhase =
  | 'IDLE'
  | 'PLANNING'
  | 'RESEARCHING'
  | 'BROWSING'
  | 'OBSERVING'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'RECOVERING'
  | 'WAITING_APPROVAL'
  | 'REPORTING'
  | 'COMPLETED'
  | 'PAUSED'
  | 'FAILED'
  | 'CANCELLED';

export type AgenticDomain =
  | 'YOUTUBE_RESEARCH'
  | 'INSTAGRAM_AUDIT'
  | 'WEB_RESEARCH'
  | 'BROWSER_AUTOMATION'
  | 'ANDROID_AUTOMATION'
  | 'COMMUNICATION'
  | 'GENERAL';

export type AgenticComplexity = 'SIMPLE' | 'MODERATE' | 'COMPLEX' | 'DEEP_RESEARCH';

export type AgenticModelId = 'deepseek-chat' | 'deepseek-reasoner';

export interface AgenticRetryPolicy {
  maxAttempts: number;
  backoffMs: number;
  fallbackTool?: string;
}

export interface AgenticBudgetConfig {
  maxSteps: number;
  maxRuntimeSec: number;
  tokenBudget: number;
  retryBudget: number;
  maxParallelReadOnly: number;
  allowFallbackProvider: boolean;
  preferredModel: AgenticModelId;
}

export const DEFAULT_AGENTIC_BUDGET: AgenticBudgetConfig = {
  maxSteps: 40,
  maxRuntimeSec: 300,
  tokenBudget: 120_000,
  retryBudget: 12,
  maxParallelReadOnly: 3,
  allowFallbackProvider: true,
  preferredModel: 'deepseek-chat',
};

export interface AgenticSourceItem {
  title: string;
  url: string;
  domain?: string;
  snippet?: string;
  sourceType: 'web' | 'youtube' | 'instagram' | 'memory' | 'android' | 'vision';
}

export interface AgenticFindingItem {
  category: string;
  title: string;
  detail: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence?: string;
}

export interface AgenticStepRecord {
  id: string;
  taskId: string;
  stepIndex: number;
  title: string;
  description: string;
  objective: string;
  toolName: string;
  inputParams: Record<string, unknown>;
  expectedResult: string;
  riskLevel: AgenticRiskLevel;
  requiresApproval: boolean;
  verificationMethod: string;
  retryPolicy: AgenticRetryPolicy;
  dependencies: number[];
  status: AgenticStepStatus;
  attempts: number;
  durationMs: number;
  outputJson: Record<string, unknown> | null;
  verificationStatus: AgenticVerificationStatus;
  verificationSummary: string | null;
  recoveryNote: string | null;
  errorMessage: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AgenticLogEntry {
  id: string;
  taskId: string;
  stepIndex: number | null;
  phase: AgenticActivityPhase;
  level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS';
  message: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AgenticCheckpointState {
  lastCompletedStepIndex: number;
  executedSignatures: string[];
  accumulatedNotes: string[];
  collectedSourcesCount: number;
  pausedReason?: string | null;
  savedAt: string;
}

export interface AgenticTaskRecord {
  id: string;
  objective: string;
  complexity: AgenticComplexity;
  domain: AgenticDomain;
  status: AgenticTaskStatus;
  currentPhase: AgenticActivityPhase;
  currentStepIndex: number;
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  blockedSteps: number;
  unverifiedSteps: number;
  retryCount: number;
  tokenBudget: number;
  tokensUsed: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  maxSteps: number;
  maxRuntimeSec: number;
  retryBudget: number;
  providerUsed: string;
  modelUsed: string;
  allowFallback: boolean;
  pendingApprovalStepId: string | null;
  planSummary: string | null;
  checkpoint: AgenticCheckpointState | null;
  contextSummary: string | null;
  finalReportMd: string | null;
  findings: AgenticFindingItem[];
  recommendations: string[];
  limitations: string[];
  sources: AgenticSourceItem[];
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  steps?: AgenticStepRecord[];
  logs?: AgenticLogEntry[];
}

export interface AgenticToolMeta {
  name: string;
  label: string;
  description: string;
  category: 'research' | 'browser' | 'youtube' | 'instagram' | 'android' | 'vision' | 'analysis' | 'memory' | 'communication' | 'reporting' | 'utility';
  riskLevel: AgenticRiskLevel;
  requiresApproval: boolean;
  readOnly: boolean;
  permissionRequirements: string[];
  timeoutMs: number;
  inputSchema: Record<string, unknown>;
}

export interface AgenticStatusResponse {
  deepseekConfigured: boolean;
  deepseekKeySources: string[];
  deepseekBaseUrl: string;
  availableModels: AgenticModelId[];
  fallbackConfigured: boolean;
  onlineAndroidAgents: number;
  defaultBudget: AgenticBudgetConfig;
  tools: AgenticToolMeta[];
}

export interface AgenticStreamEvent {
  type:
    | 'snapshot'
    | 'phase'
    | 'task_updated'
    | 'step_updated'
    | 'log'
    | 'delta'
    | 'approval_required'
    | 'report_ready'
    | 'done'
    | 'error';
  taskId: string;
  phase?: AgenticActivityPhase;
  task?: Partial<AgenticTaskRecord>;
  step?: AgenticStepRecord;
  log?: AgenticLogEntry;
  delta?: string;
  message?: string;
  timestamp: string;
}
