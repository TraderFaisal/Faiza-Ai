import crypto from 'node:crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { agenticLogs, agenticSteps, agenticTasks } from '../../db/schema.ts';
import type {
  AgenticActivityPhase,
  AgenticCheckpointState,
  AgenticComplexity,
  AgenticDomain,
  AgenticFindingItem,
  AgenticLogEntry,
  AgenticRiskLevel,
  AgenticSourceItem,
  AgenticStepRecord,
  AgenticStepStatus,
  AgenticTaskRecord,
  AgenticTaskStatus,
  AgenticVerificationStatus,
} from '../../types/agentic.ts';

// Lightweight fallback store used ONLY when PostgreSQL is unavailable (e.g., offline unit tests)
const memTasks = new Map<string, AgenticTaskRecord & { userId: number }>();
const memSteps = new Map<string, AgenticStepRecord[]>();
const memLogs = new Map<string, AgenticLogEntry[]>();

function mapStep(row: typeof agenticSteps.$inferSelect): AgenticStepRecord {
  return {
    id: row.id,
    taskId: row.taskId,
    stepIndex: row.stepIndex,
    title: row.title,
    description: row.description,
    objective: row.objective,
    toolName: row.toolName,
    inputParams: row.inputParams || {},
    expectedResult: row.expectedResult,
    riskLevel: (row.riskLevel as AgenticRiskLevel) || 'LOW',
    requiresApproval: row.requiresApproval,
    verificationMethod: row.verificationMethod,
    retryPolicy: row.retryPolicy || { maxAttempts: 2, backoffMs: 800 },
    dependencies: Array.isArray(row.dependencies) ? row.dependencies : [],
    status: (row.status as AgenticStepStatus) || 'PENDING',
    attempts: row.attempts,
    durationMs: row.durationMs,
    outputJson: row.outputJson ?? null,
    verificationStatus: (row.verificationStatus as AgenticVerificationStatus) || 'PENDING',
    verificationSummary: row.verificationSummary ?? null,
    recoveryNote: row.recoveryNote ?? null,
    errorMessage: row.errorMessage ?? null,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

function mapLog(row: typeof agenticLogs.$inferSelect): AgenticLogEntry {
  return {
    id: row.id,
    taskId: row.taskId,
    stepIndex: row.stepIndex ?? null,
    phase: (row.phase as AgenticActivityPhase) || 'IDLE',
    level: (row.level as AgenticLogEntry['level']) || 'INFO',
    message: row.message,
    metadata: row.metadataJson ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapTask(row: typeof agenticTasks.$inferSelect): AgenticTaskRecord {
  return {
    id: row.id,
    objective: row.objective,
    complexity: (row.complexity as AgenticComplexity) || 'COMPLEX',
    domain: (row.domain as AgenticDomain) || 'GENERAL',
    status: (row.status as AgenticTaskStatus) || 'IDLE',
    currentPhase: (row.currentPhase as AgenticActivityPhase) || 'IDLE',
    currentStepIndex: row.currentStepIndex,
    totalSteps: row.totalSteps,
    completedSteps: row.completedSteps,
    failedSteps: row.failedSteps,
    blockedSteps: row.blockedSteps,
    unverifiedSteps: row.unverifiedSteps,
    retryCount: row.retryCount,
    tokenBudget: row.tokenBudget,
    tokensUsed: row.tokensUsed,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
    estimatedCostUsd: Number(row.estimatedCostUsd) || 0,
    maxSteps: row.maxSteps,
    maxRuntimeSec: row.maxRuntimeSec,
    retryBudget: row.retryBudget,
    providerUsed: row.providerUsed,
    modelUsed: row.modelUsed,
    allowFallback: row.allowFallback,
    pendingApprovalStepId: row.pendingApprovalStepId ?? null,
    planSummary: row.planSummary ?? null,
    checkpoint: (row.checkpointJson as unknown as AgenticCheckpointState) ?? null,
    contextSummary: row.contextSummary ?? null,
    finalReportMd: row.finalReportMd ?? null,
    findings: (row.findingsJson as unknown as AgenticFindingItem[]) || [],
    recommendations: Array.isArray(row.recommendationsJson) ? row.recommendationsJson : [],
    limitations: Array.isArray(row.limitationsJson) ? row.limitationsJson : [],
    sources: (row.sourcesJson as unknown as AgenticSourceItem[]) || [],
    errorMessage: row.errorMessage ?? null,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createAgenticTaskRecord(
  userId: number,
  params: {
    objective: string;
    complexity: AgenticComplexity;
    domain: AgenticDomain;
    maxSteps: number;
    maxRuntimeSec: number;
    tokenBudget: number;
    retryBudget: number;
    modelUsed: string;
    allowFallback: boolean;
  }
): Promise<AgenticTaskRecord> {
  try {
    const [row] = await db
      .insert(agenticTasks)
      .values({
        userId,
        objective: params.objective,
        complexity: params.complexity,
        domain: params.domain,
        status: 'PLANNING',
        currentPhase: 'PLANNING',
        maxSteps: params.maxSteps,
        maxRuntimeSec: params.maxRuntimeSec,
        tokenBudget: params.tokenBudget,
        retryBudget: params.retryBudget,
        modelUsed: params.modelUsed,
        providerUsed: 'deepseek',
        allowFallback: params.allowFallback,
      })
      .returning();
    return mapTask(row);
  } catch {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const rec: AgenticTaskRecord & { userId: number } = {
      id,
      userId,
      objective: params.objective,
      complexity: params.complexity,
      domain: params.domain,
      status: 'PLANNING',
      currentPhase: 'PLANNING',
      currentStepIndex: 0,
      totalSteps: 0,
      completedSteps: 0,
      failedSteps: 0,
      blockedSteps: 0,
      unverifiedSteps: 0,
      retryCount: 0,
      tokenBudget: params.tokenBudget,
      tokensUsed: 0,
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostUsd: 0,
      maxSteps: params.maxSteps,
      maxRuntimeSec: params.maxRuntimeSec,
      retryBudget: params.retryBudget,
      providerUsed: 'deepseek',
      modelUsed: params.modelUsed,
      allowFallback: params.allowFallback,
      pendingApprovalStepId: null,
      planSummary: null,
      checkpoint: null,
      contextSummary: null,
      finalReportMd: null,
      findings: [],
      recommendations: [],
      limitations: [],
      sources: [],
      errorMessage: null,
      startedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    memTasks.set(id, rec);
    memSteps.set(id, []);
    memLogs.set(id, []);
    return rec;
  }
}

export async function updateAgenticTaskRecord(
  userId: number,
  taskId: string,
  patch: Partial<AgenticTaskRecord>
): Promise<AgenticTaskRecord | null> {
  const dbPatch: Partial<typeof agenticTasks.$inferInsert> = { updatedAt: new Date() };
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.currentPhase !== undefined) dbPatch.currentPhase = patch.currentPhase;
  if (patch.currentStepIndex !== undefined) dbPatch.currentStepIndex = patch.currentStepIndex;
  if (patch.totalSteps !== undefined) dbPatch.totalSteps = patch.totalSteps;
  if (patch.completedSteps !== undefined) dbPatch.completedSteps = patch.completedSteps;
  if (patch.failedSteps !== undefined) dbPatch.failedSteps = patch.failedSteps;
  if (patch.blockedSteps !== undefined) dbPatch.blockedSteps = patch.blockedSteps;
  if (patch.unverifiedSteps !== undefined) dbPatch.unverifiedSteps = patch.unverifiedSteps;
  if (patch.retryCount !== undefined) dbPatch.retryCount = patch.retryCount;
  if (patch.tokensUsed !== undefined) dbPatch.tokensUsed = patch.tokensUsed;
  if (patch.promptTokens !== undefined) dbPatch.promptTokens = patch.promptTokens;
  if (patch.completionTokens !== undefined) dbPatch.completionTokens = patch.completionTokens;
  if (patch.estimatedCostUsd !== undefined) dbPatch.estimatedCostUsd = String(patch.estimatedCostUsd);
  if (patch.providerUsed !== undefined) dbPatch.providerUsed = patch.providerUsed;
  if (patch.modelUsed !== undefined) dbPatch.modelUsed = patch.modelUsed;
  if (patch.pendingApprovalStepId !== undefined) dbPatch.pendingApprovalStepId = patch.pendingApprovalStepId;
  if (patch.planSummary !== undefined) dbPatch.planSummary = patch.planSummary;
  if (patch.checkpoint !== undefined) dbPatch.checkpointJson = patch.checkpoint as unknown as Record<string, unknown>;
  if (patch.contextSummary !== undefined) dbPatch.contextSummary = patch.contextSummary;
  if (patch.finalReportMd !== undefined) dbPatch.finalReportMd = patch.finalReportMd;
  if (patch.findings !== undefined) dbPatch.findingsJson = patch.findings as unknown as Array<Record<string, unknown>>;
  if (patch.recommendations !== undefined) dbPatch.recommendationsJson = patch.recommendations;
  if (patch.limitations !== undefined) dbPatch.limitationsJson = patch.limitations;
  if (patch.sources !== undefined) dbPatch.sourcesJson = patch.sources as unknown as Array<Record<string, unknown>>;
  if (patch.errorMessage !== undefined) dbPatch.errorMessage = patch.errorMessage;
  if (patch.startedAt !== undefined) dbPatch.startedAt = patch.startedAt ? new Date(patch.startedAt) : null;
  if (patch.completedAt !== undefined) dbPatch.completedAt = patch.completedAt ? new Date(patch.completedAt) : null;
  if (patch.complexity !== undefined) dbPatch.complexity = patch.complexity;
  if (patch.domain !== undefined) dbPatch.domain = patch.domain;

  try {
    const [row] = await db
      .update(agenticTasks)
      .set(dbPatch)
      .where(and(eq(agenticTasks.id, taskId), eq(agenticTasks.userId, userId)))
      .returning();
    if (row) return mapTask(row);
  } catch {
    // fallback below
  }

  const mem = memTasks.get(taskId);
  if (mem && mem.userId === userId) {
    Object.assign(mem, patch, { updatedAt: new Date().toISOString() });
    return { ...mem };
  }
  return null;
}

export async function insertAgenticSteps(
  userId: number,
  taskId: string,
  steps: Array<Omit<AgenticStepRecord, 'id' | 'taskId' | 'status' | 'attempts' | 'durationMs' | 'outputJson' | 'verificationStatus' | 'verificationSummary' | 'recoveryNote' | 'errorMessage' | 'approvedAt' | 'rejectedAt' | 'startedAt' | 'completedAt'>>
): Promise<AgenticStepRecord[]> {
  if (steps.length === 0) return [];
  try {
    const rows = await db
      .insert(agenticSteps)
      .values(
        steps.map((s) => ({
          taskId,
          userId,
          stepIndex: s.stepIndex,
          title: s.title,
          description: s.description,
          objective: s.objective,
          toolName: s.toolName,
          inputParams: s.inputParams || {},
          expectedResult: s.expectedResult,
          riskLevel: s.riskLevel,
          requiresApproval: s.requiresApproval,
          verificationMethod: s.verificationMethod,
          retryPolicy: s.retryPolicy,
          dependencies: s.dependencies || [],
          status: 'PENDING',
          verificationStatus: 'PENDING',
        }))
      )
      .returning();
    return rows.map(mapStep).sort((a, b) => a.stepIndex - b.stepIndex);
  } catch {
    const existing = memSteps.get(taskId) || [];
    const created: AgenticStepRecord[] = steps.map((s) => ({
      id: crypto.randomUUID(),
      taskId,
      ...s,
      status: 'PENDING',
      attempts: 0,
      durationMs: 0,
      outputJson: null,
      verificationStatus: 'PENDING',
      verificationSummary: null,
      recoveryNote: null,
      errorMessage: null,
      approvedAt: null,
      rejectedAt: null,
      startedAt: null,
      completedAt: null,
    }));
    const merged = [...existing, ...created].sort((a, b) => a.stepIndex - b.stepIndex);
    memSteps.set(taskId, merged);
    return created;
  }
}

export async function updateAgenticStepRecord(
  userId: number,
  stepId: string,
  taskId: string,
  patch: Partial<AgenticStepRecord>
): Promise<AgenticStepRecord | null> {
  const dbPatch: Partial<typeof agenticSteps.$inferInsert> = { updatedAt: new Date() };
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.attempts !== undefined) dbPatch.attempts = patch.attempts;
  if (patch.durationMs !== undefined) dbPatch.durationMs = patch.durationMs;
  if (patch.outputJson !== undefined) dbPatch.outputJson = patch.outputJson;
  if (patch.verificationStatus !== undefined) dbPatch.verificationStatus = patch.verificationStatus;
  if (patch.verificationSummary !== undefined) dbPatch.verificationSummary = patch.verificationSummary;
  if (patch.recoveryNote !== undefined) dbPatch.recoveryNote = patch.recoveryNote;
  if (patch.errorMessage !== undefined) dbPatch.errorMessage = patch.errorMessage;
  if (patch.approvedAt !== undefined) dbPatch.approvedAt = patch.approvedAt ? new Date(patch.approvedAt) : null;
  if (patch.rejectedAt !== undefined) dbPatch.rejectedAt = patch.rejectedAt ? new Date(patch.rejectedAt) : null;
  if (patch.startedAt !== undefined) dbPatch.startedAt = patch.startedAt ? new Date(patch.startedAt) : null;
  if (patch.completedAt !== undefined) dbPatch.completedAt = patch.completedAt ? new Date(patch.completedAt) : null;
  if (patch.toolName !== undefined) dbPatch.toolName = patch.toolName;
  if (patch.inputParams !== undefined) dbPatch.inputParams = patch.inputParams;

  try {
    const [row] = await db
      .update(agenticSteps)
      .set(dbPatch)
      .where(and(eq(agenticSteps.id, stepId), eq(agenticSteps.userId, userId)))
      .returning();
    if (row) return mapStep(row);
  } catch {
    // fallback below
  }

  const list = memSteps.get(taskId) || [];
  const target = list.find((s) => s.id === stepId);
  if (target) {
    Object.assign(target, patch);
    return { ...target };
  }
  return null;
}

export async function appendAgenticLog(
  userId: number,
  taskId: string,
  entry: {
    stepIndex?: number | null;
    phase: AgenticActivityPhase;
    level: AgenticLogEntry['level'];
    message: string;
    metadata?: Record<string, unknown> | null;
  }
): Promise<AgenticLogEntry> {
  const cleanMsg = entry.message.slice(0, 1200);
  try {
    const [row] = await db
      .insert(agenticLogs)
      .values({
        taskId,
        userId,
        stepIndex: entry.stepIndex ?? null,
        phase: entry.phase,
        level: entry.level,
        message: cleanMsg,
        metadataJson: entry.metadata ?? null,
      })
      .returning();
    return mapLog(row);
  } catch {
    const log: AgenticLogEntry = {
      id: crypto.randomUUID(),
      taskId,
      stepIndex: entry.stepIndex ?? null,
      phase: entry.phase,
      level: entry.level,
      message: cleanMsg,
      metadata: entry.metadata ?? null,
      createdAt: new Date().toISOString(),
    };
    const arr = memLogs.get(taskId) || [];
    arr.push(log);
    if (arr.length > 300) arr.shift();
    memLogs.set(taskId, arr);
    return log;
  }
}

export async function getAgenticTaskFull(userId: number, taskId: string): Promise<AgenticTaskRecord | null> {
  try {
    const [taskRow] = await db
      .select()
      .from(agenticTasks)
      .where(and(eq(agenticTasks.id, taskId), eq(agenticTasks.userId, userId)))
      .limit(1);
    if (taskRow) {
      const [stepRows, logRows] = await Promise.all([
        db
          .select()
          .from(agenticSteps)
          .where(and(eq(agenticSteps.taskId, taskId), eq(agenticSteps.userId, userId)))
          .orderBy(asc(agenticSteps.stepIndex)),
        db
          .select()
          .from(agenticLogs)
          .where(and(eq(agenticLogs.taskId, taskId), eq(agenticLogs.userId, userId)))
          .orderBy(asc(agenticLogs.createdAt))
          .limit(200),
      ]);
      return {
        ...mapTask(taskRow),
        steps: stepRows.map(mapStep),
        logs: logRows.map(mapLog),
      };
    }
  } catch {
    // fallback below
  }

  const mem = memTasks.get(taskId);
  if (mem && mem.userId === userId) {
    return {
      ...mem,
      steps: [...(memSteps.get(taskId) || [])],
      logs: [...(memLogs.get(taskId) || [])],
    };
  }
  return null;
}

export async function listAgenticTasksForUser(userId: number, limit = 30): Promise<AgenticTaskRecord[]> {
  try {
    const rows = await db
      .select()
      .from(agenticTasks)
      .where(eq(agenticTasks.userId, userId))
      .orderBy(desc(agenticTasks.createdAt))
      .limit(Math.min(60, Math.max(1, limit)));
    return rows.map(mapTask);
  } catch {
    return Array.from(memTasks.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }
}

export async function deleteAgenticTaskRecord(userId: number, taskId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(agenticTasks)
      .where(and(eq(agenticTasks.id, taskId), eq(agenticTasks.userId, userId)))
      .returning({ id: agenticTasks.id });
    if (deleted.length > 0) return true;
  } catch {
    // fallback below
  }
  const mem = memTasks.get(taskId);
  if (mem && mem.userId === userId) {
    memTasks.delete(taskId);
    memSteps.delete(taskId);
    memLogs.delete(taskId);
    return true;
  }
  return false;
}
