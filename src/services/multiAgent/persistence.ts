import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  multiAgentRuns,
  multiAgentSteps,
  multiAgentWorkspaceEntries,
} from '../../db/schema.ts';
import type {
  MultiAgentBudgetConfig,
  MultiAgentId,
  MultiAgentRunSnapshot,
  MultiAgentRunStatus,
  MultiAgentStatus,
  MultiAgentTaskState,
  MultiAgentUsageStats,
  SharedWorkspaceEntry,
  StructuredAgentMessage,
} from '../../types/multiAgent.ts';
import type { FaizaPersonalityMode } from '../../types/faiza.ts';

function toMicroUsd(costUsd: number): number {
  return Math.max(0, Math.round(costUsd * 1_000_000));
}

function fromMicroUsd(micro: number | null | undefined): number {
  return Number(((micro ?? 0) / 1_000_000).toFixed(6));
}

export async function createPersistedRun(params: {
  userId: number;
  snapshot: MultiAgentRunSnapshot;
}): Promise<void> {
  await db
    .insert(multiAgentRuns)
    .values({
      id: params.snapshot.id,
      userId: params.userId,
      prompt: params.snapshot.prompt,
      dispatchMode: params.snapshot.dispatchMode,
      activePersonality: params.snapshot.activePersonality,
      status: params.snapshot.status,
      requiresMultiAgent: params.snapshot.requiresMultiAgent,
      complexity: params.snapshot.complexity,
      planReasoning: params.snapshot.planReasoning,
      budgetJson: params.snapshot.budget as unknown as Record<string, unknown>,
      usageJson: params.snapshot.usage as unknown as Record<string, unknown>,
      totalRequests: params.snapshot.usage.totalRequests,
      totalTokens: params.snapshot.usage.totalTokens,
      estimatedCostMicroUsd: toMicroUsd(params.snapshot.usage.estimatedCostUsd),
      durationMs: params.snapshot.usage.durationMs,
      startedAt: params.snapshot.startedAt ? new Date(params.snapshot.startedAt) : new Date(),
    })
    .onConflictDoNothing();
}

export async function updatePersistedRun(params: {
  userId: number;
  snapshot: MultiAgentRunSnapshot;
}): Promise<void> {
  const s = params.snapshot;
  await db
    .update(multiAgentRuns)
    .set({
      status: s.status,
      requiresMultiAgent: s.requiresMultiAgent,
      complexity: s.complexity,
      planReasoning: s.planReasoning,
      planJson: {
        requiresMultiAgent: s.requiresMultiAgent,
        complexity: s.complexity,
        reasoning: s.planReasoning,
        tasks: s.tasks.map((t) => ({
          taskId: t.taskId,
          agentId: t.agentId,
          title: t.title,
          dependsOn: t.dependsOn,
          waveIndex: t.waveIndex,
        })),
      },
      finalResult: s.finalResult,
      conflictsResolvedJson: s.conflictsResolved,
      usageJson: s.usage as unknown as Record<string, unknown>,
      totalRequests: s.usage.totalRequests,
      totalTokens: s.usage.totalTokens,
      estimatedCostMicroUsd: toMicroUsd(s.usage.estimatedCostUsd),
      durationMs: s.usage.durationMs,
      errorMessage: s.errorMessage,
      completedAt: s.completedAt ? new Date(s.completedAt) : null,
      updatedAt: new Date(),
    })
    .where(and(eq(multiAgentRuns.id, s.id), eq(multiAgentRuns.userId, params.userId)));
}

export async function upsertPersistedStep(params: {
  userId: number;
  runId: string;
  task: MultiAgentTaskState;
}): Promise<void> {
  const { task } = params;
  await db
    .insert(multiAgentSteps)
    .values({
      runId: params.runId,
      userId: params.userId,
      taskKey: task.taskId,
      agentId: task.agentId,
      title: task.title,
      description: task.description,
      dependsOnJson: task.dependsOn,
      waveIndex: task.waveIndex,
      priority: task.priority,
      expectedOutput: task.expectedOutput,
      requestedTool: task.requestedTool || null,
      status: task.status,
      retryCount: task.retryCount,
      maxRetries: task.maxRetries,
      durationMs: task.durationMs,
      providerUsed: task.providerUsed,
      modelUsed: task.modelUsed,
      promptTokens: task.promptTokens,
      completionTokens: task.completionTokens,
      estimatedCostMicroUsd: toMicroUsd(task.estimatedCostUsd),
      outputJson: task.output as unknown as Record<string, unknown> | null,
      toolOutputsJson: task.toolOutputs,
      confirmationRequired: task.confirmationRequired,
      confirmationApproved: task.confirmationApproved,
      confirmationReason: task.confirmationReason,
      confirmationAction: task.confirmationAction,
      errorMessage: task.errorMessage,
      startedAt: task.startedAt ? new Date(task.startedAt) : null,
      completedAt: task.completedAt ? new Date(task.completedAt) : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [multiAgentSteps.runId, multiAgentSteps.taskKey],
      set: {
        status: task.status,
        retryCount: task.retryCount,
        durationMs: task.durationMs,
        providerUsed: task.providerUsed,
        modelUsed: task.modelUsed,
        promptTokens: task.promptTokens,
        completionTokens: task.completionTokens,
        estimatedCostMicroUsd: toMicroUsd(task.estimatedCostUsd),
        outputJson: task.output as unknown as Record<string, unknown> | null,
        toolOutputsJson: task.toolOutputs,
        confirmationRequired: task.confirmationRequired,
        confirmationApproved: task.confirmationApproved,
        confirmationReason: task.confirmationReason,
        confirmationAction: task.confirmationAction,
        errorMessage: task.errorMessage,
        startedAt: task.startedAt ? new Date(task.startedAt) : null,
        completedAt: task.completedAt ? new Date(task.completedAt) : null,
        updatedAt: new Date(),
      },
    });
}

export async function insertPersistedWorkspaceEntry(params: {
  userId: number;
  entry: SharedWorkspaceEntry;
}): Promise<void> {
  await db.insert(multiAgentWorkspaceEntries).values({
    id: params.entry.id,
    runId: params.entry.runId,
    userId: params.userId,
    taskKey: params.entry.taskId,
    authorAgentId: params.entry.authorAgentId,
    title: params.entry.title,
    summary: params.entry.summary,
    evidenceJson: params.entry.evidence,
    confidence: Math.round(params.entry.confidence * 100),
    approved: params.entry.approved,
    visibleToAgentsJson: params.entry.visibleToAgents,
  });
}

function mapStepRow(row: typeof multiAgentSteps.$inferSelect): MultiAgentTaskState {
  return {
    taskId: row.taskKey,
    agentId: row.agentId as Exclude<MultiAgentId, 'master'>,
    title: row.title,
    description: row.description,
    dependsOn: row.dependsOnJson || [],
    waveIndex: row.waveIndex,
    priority: (row.priority as 'low' | 'medium' | 'high') || 'medium',
    expectedOutput: row.expectedOutput,
    requestedTool: row.requestedTool,
    status: row.status as MultiAgentStatus,
    retryCount: row.retryCount,
    maxRetries: row.maxRetries,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    durationMs: row.durationMs,
    providerUsed: (row.providerUsed as MultiAgentTaskState['providerUsed']) || null,
    modelUsed: row.modelUsed,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
    estimatedCostUsd: fromMicroUsd(row.estimatedCostMicroUsd),
    output: (row.outputJson as unknown as StructuredAgentMessage) || null,
    errorMessage: row.errorMessage,
    confirmationRequired: row.confirmationRequired,
    confirmationApproved: row.confirmationApproved,
    confirmationReason: row.confirmationReason,
    confirmationAction: row.confirmationAction,
    toolOutputs: row.toolOutputsJson || [],
  };
}

function deriveAgentStates(
  tasks: MultiAgentTaskState[],
  runStatus: MultiAgentRunStatus
): Record<MultiAgentId, MultiAgentStatus> {
  const states: Record<MultiAgentId, MultiAgentStatus> = {
    master:
      runStatus === 'PLANNING'
        ? 'Planning'
        : runStatus === 'REVIEWING'
          ? 'Reviewing'
          : runStatus === 'RUNNING'
            ? 'Working'
            : runStatus === 'AWAITING_CONFIRMATION'
              ? 'Waiting'
              : runStatus === 'COMPLETED' || runStatus === 'PARTIAL'
                ? 'Completed'
                : runStatus === 'FAILED'
                  ? 'Failed'
                  : runStatus === 'CANCELLED'
                    ? 'Cancelled'
                    : 'Idle',
    research: 'Idle',
    developer: 'Idle',
    analyst: 'Idle',
    writer: 'Idle',
    qa: 'Idle',
    planner: 'Idle',
    security: 'Idle',
  };
  for (const t of tasks) {
    states[t.agentId] = t.status;
  }
  return states;
}

export async function listUserMultiAgentRuns(userId: number, limit = 25): Promise<MultiAgentRunSnapshot[]> {
  const safeLimit = Math.max(1, Math.min(50, limit));
  const rows = await db
    .select()
    .from(multiAgentRuns)
    .where(eq(multiAgentRuns.userId, userId))
    .orderBy(desc(multiAgentRuns.createdAt))
    .limit(safeLimit);

  return rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    dispatchMode: (row.dispatchMode as MultiAgentRunSnapshot['dispatchMode']) || 'auto',
    activePersonality: (row.activePersonality as FaizaPersonalityMode) || 'normal',
    status: row.status as MultiAgentRunStatus,
    requiresMultiAgent: row.requiresMultiAgent,
    complexity: (row.complexity as MultiAgentRunSnapshot['complexity']) || 'simple',
    planReasoning: row.planReasoning,
    finalResult: row.finalResult,
    conflictsResolved: row.conflictsResolvedJson || [],
    errorMessage: row.errorMessage,
    budget: row.budgetJson as unknown as MultiAgentBudgetConfig,
    usage: row.usageJson as unknown as MultiAgentUsageStats,
    tasks: [],
    workspace: [],
    agentStates: deriveAgentStates([], row.status as MultiAgentRunStatus),
    pendingConfirmations: [],
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getUserMultiAgentRun(
  userId: number,
  runId: string
): Promise<MultiAgentRunSnapshot | null> {
  const [row] = await db
    .select()
    .from(multiAgentRuns)
    .where(and(eq(multiAgentRuns.id, runId), eq(multiAgentRuns.userId, userId)))
    .limit(1);
  if (!row) return null;

  const stepRows = await db
    .select()
    .from(multiAgentSteps)
    .where(and(eq(multiAgentSteps.runId, runId), eq(multiAgentSteps.userId, userId)))
    .orderBy(asc(multiAgentSteps.waveIndex), asc(multiAgentSteps.createdAt));

  const workspaceRows = await db
    .select()
    .from(multiAgentWorkspaceEntries)
    .where(
      and(
        eq(multiAgentWorkspaceEntries.runId, runId),
        eq(multiAgentWorkspaceEntries.userId, userId)
      )
    )
    .orderBy(asc(multiAgentWorkspaceEntries.createdAt));

  const tasks = stepRows.map(mapStepRow);
  const workspace: SharedWorkspaceEntry[] = workspaceRows.map((w) => ({
    id: w.id,
    runId: w.runId,
    taskId: w.taskKey,
    authorAgentId: w.authorAgentId as MultiAgentId,
    title: w.title,
    summary: w.summary,
    evidence: w.evidenceJson || [],
    confidence: Number(((w.confidence ?? 80) / 100).toFixed(2)),
    approved: w.approved,
    visibleToAgents: (w.visibleToAgentsJson as MultiAgentId[]) || [],
    createdAt: w.createdAt.toISOString(),
  }));

  const pendingConfirmations = tasks
    .filter((t) => t.confirmationRequired && t.confirmationApproved === null)
    .map((t) => ({
      taskId: t.taskId,
      agentId: t.agentId,
      action: t.confirmationAction || 'sensitive_action',
      reason: t.confirmationReason || 'User confirmation required.',
    }));

  return {
    id: row.id,
    prompt: row.prompt,
    dispatchMode: (row.dispatchMode as MultiAgentRunSnapshot['dispatchMode']) || 'auto',
    activePersonality: (row.activePersonality as FaizaPersonalityMode) || 'normal',
    status: row.status as MultiAgentRunStatus,
    requiresMultiAgent: row.requiresMultiAgent,
    complexity: (row.complexity as MultiAgentRunSnapshot['complexity']) || 'simple',
    planReasoning: row.planReasoning,
    finalResult: row.finalResult,
    conflictsResolved: row.conflictsResolvedJson || [],
    errorMessage: row.errorMessage,
    budget: row.budgetJson as unknown as MultiAgentBudgetConfig,
    usage: row.usageJson as unknown as MultiAgentUsageStats,
    tasks,
    workspace,
    agentStates: deriveAgentStates(tasks, row.status as MultiAgentRunStatus),
    pendingConfirmations,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getUserMultiAgentUsageSummary(userId: number) {
  const [agg] = await db
    .select({
      totalRuns: sql<number>`count(*)::int`,
      completedRuns: sql<number>`count(*) filter (where ${multiAgentRuns.status} = 'COMPLETED')::int`,
      totalRequests: sql<number>`coalesce(sum(${multiAgentRuns.totalRequests}), 0)::int`,
      totalTokens: sql<number>`coalesce(sum(${multiAgentRuns.totalTokens}), 0)::int`,
      totalCostMicroUsd: sql<number>`coalesce(sum(${multiAgentRuns.estimatedCostMicroUsd}), 0)::int`,
      avgDurationMs: sql<number>`coalesce(avg(${multiAgentRuns.durationMs}), 0)::int`,
    })
    .from(multiAgentRuns)
    .where(eq(multiAgentRuns.userId, userId));

  return {
    totalRuns: agg?.totalRuns ?? 0,
    completedRuns: agg?.completedRuns ?? 0,
    totalRequests: agg?.totalRequests ?? 0,
    totalTokens: agg?.totalTokens ?? 0,
    estimatedCostUsd: fromMicroUsd(agg?.totalCostMicroUsd),
    avgDurationMs: agg?.avgDurationMs ?? 0,
  };
}
