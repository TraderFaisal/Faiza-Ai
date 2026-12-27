import { getDeepSeekAvailability } from './deepseekEngine.ts';
import {
  appendAgenticLog,
  createAgenticTaskRecord,
  getAgenticTaskFull,
  insertAgenticSteps,
  updateAgenticStepRecord,
  updateAgenticTaskRecord,
} from './persistence.ts';
import { generateDynamicAgenticPlan } from './planner.ts';
import { listDeviceConnections } from '../deviceControlService.ts';
import { getAgenticToolByName } from './toolRegistry.ts';
import type {
  AgenticActivityPhase,
  AgenticBudgetConfig,
  AgenticFindingItem,
  AgenticModelId,
  AgenticSourceItem,
  AgenticStepRecord,
  AgenticStreamEvent,
  AgenticTaskRecord,
} from '../../types/agentic.ts';
import { DEFAULT_AGENTIC_BUDGET } from '../../types/agentic.ts';

type StreamSubscriber = (event: AgenticStreamEvent) => void;

interface LiveExecutionHandle {
  controller: AbortController;
  pauseRequested: boolean;
  cancelRequested: boolean;
  running: boolean;
}

const activeHandles = new Map<string, LiveExecutionHandle>();
const streamSubscribers = new Map<string, Set<StreamSubscriber>>();

export function subscribeToAgenticTask(taskId: string, cb: StreamSubscriber): () => void {
  let set = streamSubscribers.get(taskId);
  if (!set) {
    set = new Set();
    streamSubscribers.set(taskId, set);
  }
  set.add(cb);
  return () => {
    set?.delete(cb);
    if (set && set.size === 0) streamSubscribers.delete(taskId);
  };
}

function emitEvent(event: Omit<AgenticStreamEvent, 'timestamp'>) {
  const full: AgenticStreamEvent = { ...event, timestamp: new Date().toISOString() };
  const set = streamSubscribers.get(event.taskId);
  if (!set) return;
  for (const cb of set) {
    try {
      cb(full);
    } catch {
      // ignore closed subscriber
    }
  }
}

export async function createPlannedAgenticTask(params: {
  userId: number;
  objective: string;
  budget?: Partial<AgenticBudgetConfig>;
}): Promise<AgenticTaskRecord> {
  const merged: AgenticBudgetConfig = {
    maxSteps: Math.min(100, Math.max(4, Number(params.budget?.maxSteps) || DEFAULT_AGENTIC_BUDGET.maxSteps)),
    maxRuntimeSec: Math.min(1800, Math.max(30, Number(params.budget?.maxRuntimeSec) || DEFAULT_AGENTIC_BUDGET.maxRuntimeSec)),
    tokenBudget: Math.min(500_000, Math.max(5_000, Number(params.budget?.tokenBudget) || DEFAULT_AGENTIC_BUDGET.tokenBudget)),
    retryBudget: Math.min(40, Math.max(1, Number(params.budget?.retryBudget) || DEFAULT_AGENTIC_BUDGET.retryBudget)),
    maxParallelReadOnly: Math.min(4, Math.max(1, Number(params.budget?.maxParallelReadOnly) || DEFAULT_AGENTIC_BUDGET.maxParallelReadOnly)),
    allowFallbackProvider: params.budget?.allowFallbackProvider ?? DEFAULT_AGENTIC_BUDGET.allowFallbackProvider,
    preferredModel: params.budget?.preferredModel === 'deepseek-reasoner' ? 'deepseek-reasoner' : 'deepseek-chat',
  };

  const task = await createAgenticTaskRecord(params.userId, {
    objective: params.objective.trim().slice(0, 2000),
    complexity: 'COMPLEX',
    domain: 'GENERAL',
    maxSteps: merged.maxSteps,
    maxRuntimeSec: merged.maxRuntimeSec,
    tokenBudget: merged.tokenBudget,
    retryBudget: merged.retryBudget,
    modelUsed: merged.preferredModel,
    allowFallback: merged.allowFallbackProvider,
  });

  const startLog = await appendAgenticLog(params.userId, task.id, {
    phase: 'PLANNING',
    level: 'INFO',
    message: `Analyzing task objective and generating dynamic execution plan (${merged.preferredModel})...`,
  });
  emitEvent({ type: 'log', taskId: task.id, phase: 'PLANNING', log: startLog });

  const plan = await generateDynamicAgenticPlan({
    userId: params.userId,
    objective: task.objective,
    maxSteps: merged.maxSteps,
    model: merged.preferredModel,
    allowFallback: merged.allowFallbackProvider,
  });

  const insertedSteps = await insertAgenticSteps(params.userId, task.id, plan.steps);

  const updated = await updateAgenticTaskRecord(params.userId, task.id, {
    complexity: plan.complexity,
    domain: plan.domain,
    status: 'IDLE',
    currentPhase: 'IDLE',
    totalSteps: insertedSteps.length,
    planSummary: plan.summary,
    providerUsed: plan.providerUsed,
    modelUsed: plan.modelUsed,
    promptTokens: plan.promptTokens,
    completionTokens: plan.completionTokens,
    tokensUsed: plan.promptTokens + plan.completionTokens,
    estimatedCostUsd: plan.estimatedCostUsd,
    checkpoint: {
      lastCompletedStepIndex: 0,
      executedSignatures: [],
      accumulatedNotes: [],
      collectedSourcesCount: 0,
      savedAt: new Date().toISOString(),
    },
  });

  const doneLog = await appendAgenticLog(params.userId, task.id, {
    phase: 'PLANNING',
    level: 'SUCCESS',
    message: `Generated ${insertedSteps.length}-step ${plan.complexity} plan (${plan.domain}) via ${plan.providerUsed}:${plan.modelUsed}.`,
  });
  emitEvent({ type: 'task_updated', taskId: task.id, phase: 'IDLE', task: updated || undefined, log: doneLog });

  return (await getAgenticTaskFull(params.userId, task.id))!;
}

function summarizeStepOutput(step: AgenticStepRecord, resultData: Record<string, unknown>, summary: string): string {
  if (typeof resultData.analysis === 'string') {
    return `${summary}\n${resultData.analysis.slice(0, 700)}`;
  }
  if (Array.isArray(resultData.publicVideosParsed)) {
    const sample = resultData.publicVideosParsed
      .slice(0, 6)
      .map((v) => {
        const vv = v as { title?: string; viewsLabel?: string; durationLabel?: string };
        return `"${vv.title || ''}" (${vv.viewsLabel || ''}, ${vv.durationLabel || ''})`;
      })
      .join('; ');
    return `${summary} Videos: ${sample}`;
  }
  if (Array.isArray(resultData.sources)) {
    const sample = resultData.sources
      .slice(0, 4)
      .map((s) => `${(s as { title?: string }).title || ''} (${(s as { domain?: string }).domain || ''})`)
      .join('; ');
    return `${summary} Sources: ${sample}`;
  }
  return summary;
}

function dedupeSources(existing: AgenticSourceItem[], incoming: AgenticSourceItem[]): AgenticSourceItem[] {
  const seen = new Set(existing.map((s) => s.url.toLowerCase()));
  const out = [...existing];
  for (const s of incoming) {
    if (!s.url || seen.has(s.url.toLowerCase())) continue;
    seen.add(s.url.toLowerCase());
    out.push(s);
    if (out.length >= 60) break;
  }
  return out;
}

function isStepDone(status: string): boolean {
  return status === 'COMPLETED' || status === 'VERIFIED' || status === 'UNVERIFIED' || status === 'SKIPPED';
}

function isStepTerminal(status: string): boolean {
  return isStepDone(status) || status === 'FAILED' || status === 'BLOCKED' || status === 'CANCELLED';
}

export async function runAgenticTaskLoop(
  userId: number,
  taskId: string,
  options: { maxParallelReadOnly?: number } = {}
): Promise<AgenticTaskRecord | null> {
  const existingHandle = activeHandles.get(taskId);
  if (existingHandle?.running) {
    return getAgenticTaskFull(userId, taskId);
  }

  const fullTask = await getAgenticTaskFull(userId, taskId);
  if (!fullTask) return null;
  if (fullTask.status === 'COMPLETED' || fullTask.status === 'CANCELLED') return fullTask;

  const handle: LiveExecutionHandle = {
    controller: new AbortController(),
    pauseRequested: false,
    cancelRequested: false,
    running: true,
  };
  activeHandles.set(taskId, handle);

  const startedMs = Date.now();
  const maxRuntimeMs = Math.max(30_000, fullTask.maxRuntimeSec * 1000);
  const maxParallel = Math.min(4, Math.max(1, options.maxParallelReadOnly ?? 3));

  let steps = [...(fullTask.steps || [])].sort((a, b) => a.stepIndex - b.stepIndex);
  let collectedSources: AgenticSourceItem[] = [...fullTask.sources];
  let promptTokens = fullTask.promptTokens;
  let completionTokens = fullTask.completionTokens;
  let tokensUsed = fullTask.tokensUsed;
  let estimatedCostUsd = fullTask.estimatedCostUsd;
  let retryCount = fullTask.retryCount;
  let providerUsed = fullTask.providerUsed;
  let modelUsed = fullTask.modelUsed;
  let executedSignatures = new Set<string>(fullTask.checkpoint?.executedSignatures || []);
  const stepOutputs: Array<{ stepIndex: number; title: string; toolName: string; summary: string }> = [];

  for (const s of steps) {
    if (isStepDone(s.status) && s.outputJson) {
      stepOutputs.push({
        stepIndex: s.stepIndex,
        title: s.title,
        toolName: s.toolName,
        summary: String(s.verificationSummary || s.description).slice(0, 500),
      });
    }
  }

  const logAndEmit = async (
    phase: AgenticActivityPhase,
    level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS',
    message: string,
    stepIndex?: number | null
  ) => {
    const log = await appendAgenticLog(userId, taskId, { phase, level, message, stepIndex });
    emitEvent({ type: 'log', taskId, phase, log });
  };

  const syncStats = async (statusOverride?: AgenticTaskRecord['status'], phaseOverride?: AgenticActivityPhase) => {
    const completedSteps = steps.filter((s) => isStepDone(s.status)).length;
    const failedSteps = steps.filter((s) => s.status === 'FAILED').length;
    const blockedSteps = steps.filter((s) => s.status === 'BLOCKED').length;
    const unverifiedSteps = steps.filter((s) => s.verificationStatus === 'UNVERIFIED').length;
    const lastDone = steps
      .filter((s) => isStepDone(s.status))
      .reduce((m, s) => Math.max(m, s.stepIndex), 0);

    const patch: Partial<AgenticTaskRecord> = {
      completedSteps,
      failedSteps,
      blockedSteps,
      unverifiedSteps,
      currentStepIndex: Math.min(steps.length, lastDone + 1),
      retryCount,
      promptTokens,
      completionTokens,
      tokensUsed,
      estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
      providerUsed,
      modelUsed,
      sources: collectedSources,
      checkpoint: {
        lastCompletedStepIndex: lastDone,
        executedSignatures: Array.from(executedSignatures).slice(-150),
        accumulatedNotes: stepOutputs.slice(-10).map((o) => `[#${o.stepIndex}] ${o.title}: ${o.summary.slice(0, 140)}`),
        collectedSourcesCount: collectedSources.length,
        savedAt: new Date().toISOString(),
      },
    };
    if (statusOverride) patch.status = statusOverride;
    if (phaseOverride) patch.currentPhase = phaseOverride;

    const updated = await updateAgenticTaskRecord(userId, taskId, patch);
    if (updated) {
      emitEvent({ type: 'task_updated', taskId, phase: updated.currentPhase, task: updated });
    }
    return updated;
  };

  if (handle.cancelRequested || handle.controller.signal.aborted) {
    return getAgenticTaskFull(userId, taskId);
  }
  await updateAgenticTaskRecord(userId, taskId, {
    status: 'RUNNING',
    currentPhase: 'OBSERVING',
    startedAt: fullTask.startedAt || new Date().toISOString(),
    pendingApprovalStepId: null,
    errorMessage: null,
  });
  await logAndEmit('OBSERVING', 'INFO', `Execution loop started (${steps.length} planned steps).`);

  try {
    let safetyIterations = 0;
    const maxLoopIterations = Math.max(40, steps.length * 3);

    while (safetyIterations < maxLoopIterations) {
      safetyIterations++;

      if (handle.cancelRequested || handle.controller.signal.aborted) {
        await logAndEmit('CANCELLED', 'WARN', 'Task cancelled by user. Checkpoint preserved.');
        await syncStats('CANCELLED', 'CANCELLED');
        return getAgenticTaskFull(userId, taskId);
      }

      if (handle.pauseRequested) {
        await logAndEmit('PAUSED', 'WARN', 'Task paused cleanly with checkpoint saved.');
        await syncStats('PAUSED', 'PAUSED');
        return getAgenticTaskFull(userId, taskId);
      }

      if (Date.now() - startedMs > maxRuntimeMs) {
        await logAndEmit('PAUSED', 'WARN', `Max runtime (${fullTask.maxRuntimeSec}s) reached. Checkpoint saved for resume.`);
        await syncStats('PAUSED', 'PAUSED');
        return getAgenticTaskFull(userId, taskId);
      }

      if (tokensUsed >= fullTask.tokenBudget) {
        await logAndEmit('PAUSED', 'WARN', `Token budget (${fullTask.tokenBudget}) reached. Checkpoint saved for resume.`);
        await syncStats('PAUSED', 'PAUSED');
        return getAgenticTaskFull(userId, taskId);
      }

      const pending = steps.filter((s) => !isStepTerminal(s.status));
      if (pending.length === 0) break;

      // Find ready steps whose dependencies are satisfied
      const ready = pending.filter((s) =>
        s.dependencies.every((depIdx) => {
          const dep = steps.find((candidate) => candidate.stepIndex === depIdx);
          return !dep || isStepTerminal(dep.status);
        })
      );

      if (ready.length === 0) {
        // Fallback: unlock next earliest pending step to prevent deadlock
        ready.push(pending[0]);
      }

      // Check for human approval gate BEFORE executing consequential actions
      const approvalStep = ready.find((s) => s.requiresApproval && !s.approvedAt && !s.rejectedAt);
      if (approvalStep) {
        await updateAgenticStepRecord(userId, approvalStep.id, taskId, {
          status: 'WAITING_FOR_APPROVAL',
        });
        const idx = steps.findIndex((s) => s.id === approvalStep.id);
        if (idx >= 0) steps[idx] = { ...steps[idx], status: 'WAITING_FOR_APPROVAL' };

        await updateAgenticTaskRecord(userId, taskId, {
          status: 'WAITING_FOR_APPROVAL',
          currentPhase: 'WAITING_APPROVAL',
          pendingApprovalStepId: approvalStep.id,
        });
        await syncStats('WAITING_FOR_APPROVAL', 'WAITING_APPROVAL');
        const waitLog = await appendAgenticLog(userId, taskId, {
          stepIndex: approvalStep.stepIndex,
          phase: 'WAITING_APPROVAL',
          level: 'WARN',
          message: `Approval required before Step #${approvalStep.stepIndex}: "${approvalStep.title}" (${approvalStep.toolName}).`,
        });
        emitEvent({
          type: 'log',
          taskId,
          phase: 'WAITING_APPROVAL',
          step: steps[idx],
          log: waitLog,
        });
        emitEvent({
          type: 'approval_required',
          taskId,
          phase: 'WAITING_APPROVAL',
          step: steps[idx],
          message: `Approve or reject Step #${approvalStep.stepIndex}: ${approvalStep.title}`,
        });
        return getAgenticTaskFull(userId, taskId);
      }

      // Handle rejected approval steps cleanly
      const rejectedSteps = ready.filter((s) => s.rejectedAt && s.status !== 'SKIPPED');
      if (rejectedSteps.length > 0) {
        for (const rj of rejectedSteps) {
          const updatedStep = await updateAgenticStepRecord(userId, rj.id, taskId, {
            status: 'SKIPPED',
            verificationStatus: 'UNVERIFIED',
            verificationSummary: 'Skipped by user at approval gate.',
            completedAt: new Date().toISOString(),
          });
          const i = steps.findIndex((s) => s.id === rj.id);
          if (i >= 0 && updatedStep) {
            steps[i] = updatedStep;
            emitEvent({ type: 'step_updated', taskId, step: updatedStep });
          }
        }
        continue;
      }

      // Decide safe batch: up to maxParallel independent read-only steps OR 1 mutating/sequential step
      const firstReady = ready[0];
      const firstTool = getAgenticToolByName(firstReady.toolName);
      const batch: AgenticStepRecord[] = [];
      if (firstTool?.readOnly && firstReady.toolName !== 'generate_report') {
        for (const candidate of ready) {
          const tool = getAgenticToolByName(candidate.toolName);
          if (tool?.readOnly && candidate.toolName !== 'generate_report' && !candidate.requiresApproval) {
            batch.push(candidate);
          }
          if (batch.length >= maxParallel) break;
        }
      } else {
        batch.push(firstReady);
      }

      const executeOneStep = async (step: AgenticStepRecord) => {
        const sig = `${step.stepIndex}::${step.toolName}::${JSON.stringify(step.inputParams).slice(0, 120)}`;
        const tool = getAgenticToolByName(step.toolName);
        if (!tool) {
          const blocked = await updateAgenticStepRecord(userId, step.id, taskId, {
            status: 'BLOCKED',
            verificationStatus: 'FAILED',
            errorMessage: `Tool "${step.toolName}" is not registered.`,
            completedAt: new Date().toISOString(),
          });
          if (blocked) {
            const i = steps.findIndex((s) => s.id === step.id);
            if (i >= 0) steps[i] = blocked;
            emitEvent({ type: 'step_updated', taskId, step: blocked });
          }
          return;
        }

        // Do not auto-repeat irreversible actions after checkpoint resume
        if (!tool.readOnly && executedSignatures.has(sig) && step.verificationStatus === 'VERIFIED') {
          await logAndEmit('VERIFYING', 'INFO', `Skipping already-verified action Step #${step.stepIndex} (${step.toolName}).`, step.stepIndex);
          return;
        }

        const stepStartedAt = Date.now();
        let runningStep = await updateAgenticStepRecord(userId, step.id, taskId, {
          status: 'RUNNING',
          startedAt: new Date().toISOString(),
          attempts: step.attempts + 1,
        });
        if (runningStep) {
          const i = steps.findIndex((s) => s.id === step.id);
          if (i >= 0) steps[i] = runningStep;
          emitEvent({ type: 'step_updated', taskId, phase: tool.phase, step: runningStep });
        }
        await logAndEmit(tool.phase, 'INFO', `Step #${step.stepIndex}/${steps.length}: ${step.title} [${step.toolName}]`, step.stepIndex);

        const maxAttempts = Math.min(3, Math.max(1, step.retryPolicy?.maxAttempts || 2));
        let activeTool = tool;
        let lastErr = '';
        let recoveryNote = '';
        let succeeded = false;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          if (handle.cancelRequested || handle.controller.signal.aborted) break;

          const ctx = {
            userId,
            taskId,
            objective: fullTask.objective,
            model: (fullTask.modelUsed === 'deepseek-reasoner' ? 'deepseek-reasoner' : 'deepseek-chat') as AgenticModelId,
            allowFallback: fullTask.allowFallback,
            accumulatedContext: stepOutputs.slice(-8).map((o) => `[#${o.stepIndex}] ${o.title}: ${o.summary}`).join('\n'),
            collectedSources,
            stepOutputs,
            signal: handle.controller.signal,
            onTokens: (p: number, c: number, cost: number, prov: string, mod: string) => {
              promptTokens += p;
              completionTokens += c;
              tokensUsed += p + c;
              estimatedCostUsd += cost;
              providerUsed = prov;
              modelUsed = mod;
            },
            onPhase: (ph: AgenticActivityPhase) => emitEvent({ type: 'phase', taskId, phase: ph }),
          };

          try {
            const result = await activeTool.handler(ctx, step.inputParams || {});
            if (result.sources?.length) {
              collectedSources = dedupeSources(collectedSources, result.sources);
            }

            // Verification phase!
            const verification = activeTool.verify(ctx, step.inputParams || {}, result);
            const durationMs = Date.now() - stepStartedAt;

            if (result.success) {
              executedSignatures.add(sig);
              const stepStatus =
                verification.status === 'VERIFIED'
                  ? 'VERIFIED'
                  : verification.status === 'UNVERIFIED'
                    ? 'UNVERIFIED'
                    : 'COMPLETED';

              const doneStep = await updateAgenticStepRecord(userId, step.id, taskId, {
                status: stepStatus,
                durationMs,
                outputJson: result.data,
                verificationStatus: verification.status,
                verificationSummary: verification.summary,
                recoveryNote: recoveryNote || null,
                errorMessage: null,
                completedAt: new Date().toISOString(),
              });
              if (doneStep) {
                const i = steps.findIndex((s) => s.id === step.id);
                if (i >= 0) steps[i] = doneStep;
                emitEvent({ type: 'step_updated', taskId, phase: 'VERIFYING', step: doneStep });
              }

              stepOutputs.push({
                stepIndex: step.stepIndex,
                title: step.title,
                toolName: activeTool.name,
                summary: summarizeStepOutput(step, result.data, result.summary),
              });

              if (activeTool.name === 'generate_report' && typeof result.data.reportMd === 'string') {
                const findings = Array.isArray(result.data.findings)
                  ? (result.data.findings as AgenticFindingItem[])
                  : [];
                const recommendations = Array.isArray(result.data.recommendations)
                  ? (result.data.recommendations as string[])
                  : [];
                const limitations = Array.isArray(result.data.limitations)
                  ? (result.data.limitations as string[])
                  : [];
                await updateAgenticTaskRecord(userId, taskId, {
                  finalReportMd: result.data.reportMd,
                  findings,
                  recommendations,
                  limitations,
                  sources: collectedSources,
                });
                emitEvent({ type: 'report_ready', taskId, phase: 'REPORTING' });
              }

              await logAndEmit(
                'VERIFYING',
                verification.status === 'VERIFIED' ? 'SUCCESS' : 'WARN',
                `Step #${step.stepIndex} ${verification.status}: ${verification.summary}`,
                step.stepIndex
              );
              succeeded = true;
              break;
            }

            lastErr = result.summary || 'Tool returned unsuccessful result.';
          } catch (err) {
            lastErr = err instanceof Error ? err.message : 'Unexpected tool error.';
          }

          // Self-healing error recovery
          if (attempt < maxAttempts && retryCount < fullTask.retryBudget) {
            retryCount++;
            const fallbackName = step.retryPolicy?.fallbackTool;
            const fallbackTool = fallbackName ? getAgenticToolByName(fallbackName) : undefined;
            if (fallbackTool && fallbackTool.name !== activeTool.name) {
              recoveryNote = `Recovered from "${lastErr}" by switching tool ${activeTool.name} -> ${fallbackTool.name}.`;
              activeTool = fallbackTool;
            } else {
              recoveryNote = `Retrying after error (attempt ${attempt + 1}/${maxAttempts}): ${lastErr}`;
            }

            await logAndEmit('RECOVERING', 'WARN', `Step #${step.stepIndex} error -> ${recoveryNote}`, step.stepIndex);
            runningStep = await updateAgenticStepRecord(userId, step.id, taskId, {
              status: 'RETRYING',
              attempts: attempt + 1,
              recoveryNote,
              errorMessage: lastErr,
            });
            if (runningStep) {
              const i = steps.findIndex((s) => s.id === step.id);
              if (i >= 0) steps[i] = runningStep;
              emitEvent({ type: 'step_updated', taskId, phase: 'RECOVERING', step: runningStep });
            }
            const waitMs = Math.min(4000, (step.retryPolicy?.backoffMs || 600) * attempt);
            await new Promise((r) => setTimeout(r, waitMs));
          }
        }

        if (!succeeded && !handle.cancelRequested) {
          const blockedStep = await updateAgenticStepRecord(userId, step.id, taskId, {
            status: 'BLOCKED',
            durationMs: Date.now() - stepStartedAt,
            verificationStatus: 'FAILED',
            verificationSummary: `Blocked after recovery attempts: ${lastErr}`,
            recoveryNote: recoveryNote || 'Automatic recovery exhausted; user input or configuration needed.',
            errorMessage: lastErr,
            completedAt: new Date().toISOString(),
          });
          if (blockedStep) {
            const i = steps.findIndex((s) => s.id === step.id);
            if (i >= 0) steps[i] = blockedStep;
            emitEvent({ type: 'step_updated', taskId, phase: 'RECOVERING', step: blockedStep });
          }
          await logAndEmit('RECOVERING', 'ERROR', `Step #${step.stepIndex} BLOCKED: ${lastErr}`, step.stepIndex);
        }
      };

      await Promise.all(batch.map((s) => executeOneStep(s)));
      await syncStats('RUNNING');
    }

    const finalTask = await getAgenticTaskFull(userId, taskId);
    const hasReport = Boolean(finalTask?.finalReportMd);
    const allBlocked = steps.length > 0 && steps.every((s) => s.status === 'BLOCKED' || s.status === 'FAILED');
    const finalStatus: AgenticTaskRecord['status'] = allBlocked ? 'FAILED' : 'COMPLETED';
    const finalPhase: AgenticActivityPhase = allBlocked ? 'FAILED' : 'COMPLETED';

    await updateAgenticTaskRecord(userId, taskId, {
      status: finalStatus,
      currentPhase: finalPhase,
      completedAt: new Date().toISOString(),
      pendingApprovalStepId: null,
      contextSummary: hasReport
        ? `Completed ${steps.length} steps with final report ready.`
        : `Finished ${steps.length} steps (${steps.filter((s) => s.status === 'BLOCKED').length} blocked).`,
    });
    await syncStats(finalStatus, finalPhase);
    await logAndEmit(
      finalPhase,
      allBlocked ? 'ERROR' : 'SUCCESS',
      `Agentic task ${finalStatus.toLowerCase()}. ${steps.filter((s) => isStepDone(s.status)).length}/${steps.length} steps completed, ${collectedSources.length} verified sources.`
    );
    emitEvent({ type: 'done', taskId, phase: finalPhase });

    return getAgenticTaskFull(userId, taskId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Agentic execution engine error.';
    await updateAgenticTaskRecord(userId, taskId, {
      status: 'FAILED',
      currentPhase: 'FAILED',
      errorMessage: msg,
    });
    await logAndEmit('FAILED', 'ERROR', `Execution halted: ${msg}`);
    emitEvent({ type: 'error', taskId, phase: 'FAILED', message: msg });
    return getAgenticTaskFull(userId, taskId);
  } finally {
    handle.running = false;
    activeHandles.delete(taskId);
  }
}

export async function pauseAgenticTask(userId: number, taskId: string): Promise<AgenticTaskRecord | null> {
  const handle = activeHandles.get(taskId);
  if (handle) handle.pauseRequested = true;
  await updateAgenticTaskRecord(userId, taskId, { status: 'PAUSED', currentPhase: 'PAUSED' });
  await appendAgenticLog(userId, taskId, {
    phase: 'PAUSED',
    level: 'WARN',
    message: 'Pause requested; saving checkpoint.',
  });
  return getAgenticTaskFull(userId, taskId);
}

export async function cancelAgenticTask(userId: number, taskId: string): Promise<AgenticTaskRecord | null> {
  const handle = activeHandles.get(taskId);
  if (handle) {
    handle.cancelRequested = true;
    handle.controller.abort();
  } else {
    // Prevent an in-flight async start from overwriting cancellation
    activeHandles.set(taskId, {
      controller: new AbortController(),
      pauseRequested: false,
      cancelRequested: true,
      running: false,
    });
    activeHandles.get(taskId)!.controller.abort();
    setTimeout(() => {
      const cur = activeHandles.get(taskId);
      if (cur && !cur.running) activeHandles.delete(taskId);
    }, 2000).unref?.();
  }
  await updateAgenticTaskRecord(userId, taskId, {
    status: 'CANCELLED',
    currentPhase: 'CANCELLED',
    pendingApprovalStepId: null,
  });
  await appendAgenticLog(userId, taskId, {
    phase: 'CANCELLED',
    level: 'WARN',
    message: 'Task cancelled by user.',
  });
  emitEvent({ type: 'done', taskId, phase: 'CANCELLED' });
  return getAgenticTaskFull(userId, taskId);
}

export async function resolveStepApproval(
  userId: number,
  taskId: string,
  stepId: string,
  decision: 'approve' | 'reject'
): Promise<AgenticTaskRecord | null> {
  const task = await getAgenticTaskFull(userId, taskId);
  if (!task) return null;
  const step = task.steps?.find((s) => s.id === stepId);
  if (!step) return null;

  if (decision === 'approve') {
    await updateAgenticStepRecord(userId, stepId, taskId, {
      approvedAt: new Date().toISOString(),
      status: 'PENDING',
    });
    await appendAgenticLog(userId, taskId, {
      stepIndex: step.stepIndex,
      phase: 'EXECUTING',
      level: 'SUCCESS',
      message: `User APPROVED Step #${step.stepIndex}: "${step.title}". Resuming execution.`,
    });
  } else {
    await updateAgenticStepRecord(userId, stepId, taskId, {
      rejectedAt: new Date().toISOString(),
      status: 'SKIPPED',
      verificationStatus: 'UNVERIFIED',
      verificationSummary: 'Rejected by user at human approval gate.',
      completedAt: new Date().toISOString(),
    });
    await appendAgenticLog(userId, taskId, {
      stepIndex: step.stepIndex,
      phase: 'OBSERVING',
      level: 'WARN',
      message: `User REJECTED Step #${step.stepIndex}: "${step.title}". Step skipped safely.`,
    });
  }

  await updateAgenticTaskRecord(userId, taskId, {
    pendingApprovalStepId: null,
    status: 'RUNNING',
    currentPhase: 'EXECUTING',
  });

  // Resume loop asynchronously
  void runAgenticTaskLoop(userId, taskId);
  return getAgenticTaskFull(userId, taskId);
}

export async function getAgenticSystemStatus(userId: number) {
  const ds = await getDeepSeekAvailability();
  const hasGeminiFallback = Boolean(process.env.GEMINI_API_KEY?.trim());
  let onlineAndroidAgents = 0;
  try {
    const devices = await listDeviceConnections(userId);
    onlineAndroidAgents = devices.filter(
      (d) => d.agentType === 'ANDROID_ACCESSIBILITY' && d.status === 'ONLINE'
    ).length;
  } catch {
    onlineAndroidAgents = 0;
  }
  return {
    deepseekConfigured: ds.configured,
    deepseekKeySources: ds.keySources,
    deepseekBaseUrl: ds.baseUrl,
    availableModels: ds.availableModels,
    fallbackConfigured: hasGeminiFallback,
    onlineAndroidAgents,
    defaultBudget: DEFAULT_AGENTIC_BUDGET,
  };
}
