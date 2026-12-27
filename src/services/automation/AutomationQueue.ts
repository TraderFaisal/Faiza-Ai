import { autoReplyClient } from '../autoReply/autoReplyClient.ts';

export type QueueTaskPriority = 'high' | 'normal' | 'low';

export type QueueTaskState =
  | 'QUEUED'
  | 'PLANNING'
  | 'WAITING_FOR_PERMISSION'
  | 'RUNNING'
  | 'WAITING_FOR_USER'
  | 'VERIFYING'
  | 'RECOVERING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type VerificationOutcome = 'pending' | 'verified' | 'unverified' | 'failed';

export interface AutomationQueueTask {
  id: string;
  command: string;
  selectedApp: string;
  plan: string[];
  currentStep: number;
  totalSteps: number;
  maxSteps: number; // Default 25 configurable
  state: QueueTaskState;
  priority: QueueTaskPriority;
  retryCount: number;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  verificationStatus: VerificationOutcome;
  errorReason?: string;
  cancelled: boolean;
  paused: boolean;
  logs: string[];
}

const STORAGE_KEY = 'faiza_automation_queue_v2';
const MAX_TASKS = 80;

const PRIORITY_WEIGHT: Record<QueueTaskPriority, number> = {
  high: 3,
  normal: 2,
  low: 1,
};

export function computeExponentialBackoffMs(
  attempt: number,
  baseMs = 750,
  maxMs = 15_000
): number {
  const safeAttempt = Math.max(0, Math.min(8, Math.round(attempt)));
  return Math.min(maxMs, Math.round(baseMs * Math.pow(2, safeAttempt)));
}

function loadLocalTasks(): AutomationQueueTask[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AutomationQueueTask[]).slice(0, MAX_TASKS) : [];
  } catch {
    return [];
  }
}

function saveLocalTasks(tasks: AutomationQueueTask[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.slice(0, MAX_TASKS)));
  } catch {
    // ignore storage quota errors
  }
}

type QueueListener = (tasks: AutomationQueueTask[]) => void;

export class AutomationQueueManager {
  private tasks: AutomationQueueTask[] = loadLocalTasks();
  private listeners = new Set<QueueListener>();
  private syncTimer: ReturnType<typeof setTimeout> | null = null;

  subscribe(fn: QueueListener): () => void {
    this.listeners.add(fn);
    fn(this.getTasks());
    return () => {
      this.listeners.delete(fn);
    };
  }

  getTasks(): AutomationQueueTask[] {
    return [...this.tasks].sort((a, b) => {
      const aActive = a.state === 'RUNNING' || a.state === 'PLANNING' || a.state === 'VERIFYING' || a.state === 'RECOVERING' ? 1 : 0;
      const bActive = b.state === 'RUNNING' || b.state === 'PLANNING' || b.state === 'VERIFYING' || b.state === 'RECOVERING' ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aQueued = a.state === 'QUEUED' ? 1 : 0;
      const bQueued = b.state === 'QUEUED' ? 1 : 0;
      if (aQueued && bQueued && PRIORITY_WEIGHT[a.priority] !== PRIORITY_WEIGHT[b.priority]) {
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      }
      return b.createdAt - a.createdAt;
    });
  }

  getActiveTask(): AutomationQueueTask | null {
    return (
      this.tasks.find(
        (t) =>
          t.state === 'RUNNING' ||
          t.state === 'PLANNING' ||
          t.state === 'VERIFYING' ||
          t.state === 'RECOVERING' ||
          t.state === 'WAITING_FOR_USER' ||
          t.state === 'WAITING_FOR_PERMISSION'
      ) ?? null
    );
  }

  getNextQueuedTask(): AutomationQueueTask | null {
    const queued = this.tasks
      .filter((t) => t.state === 'QUEUED' && !t.paused && !t.cancelled)
      .sort((a, b) => {
        if (PRIORITY_WEIGHT[a.priority] !== PRIORITY_WEIGHT[b.priority]) {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        return a.createdAt - b.createdAt;
      });
    return queued[0] ?? null;
  }

  enqueue(input: {
    command: string;
    selectedApp?: string;
    priority?: QueueTaskPriority;
    maxSteps?: number;
    plan?: string[];
  }): AutomationQueueTask {
    const cleanCommand = String(input.command || '').trim().slice(0, 500);
    const maxSteps = Math.max(1, Math.min(50, Math.round(Number(input.maxSteps) || 25)));
    const task: AutomationQueueTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      command: cleanCommand,
      selectedApp: String(input.selectedApp || 'Auto-detect').slice(0, 120),
      plan: Array.isArray(input.plan) ? input.plan.slice(0, maxSteps) : [],
      currentStep: 0,
      totalSteps: Array.isArray(input.plan) ? Math.min(maxSteps, input.plan.length) : 0,
      maxSteps,
      state: 'QUEUED',
      priority: input.priority === 'high' || input.priority === 'low' ? input.priority : 'normal',
      retryCount: 0,
      createdAt: Date.now(),
      verificationStatus: 'pending',
      cancelled: false,
      paused: false,
      logs: [`Queued (${input.priority || 'normal'} priority, max ${maxSteps} steps).`],
    };
    this.tasks = [task, ...this.tasks].slice(0, MAX_TASKS);
    this.commit();
    return task;
  }

  updateTask(id: string, patch: Partial<AutomationQueueTask>, logLine?: string): AutomationQueueTask | null {
    let updated: AutomationQueueTask | null = null;
    this.tasks = this.tasks.map((t) => {
      if (t.id !== id) return t;
      const nextLogs = logLine ? [...t.logs, logLine].slice(-30) : t.logs;
      updated = { ...t, ...patch, logs: nextLogs };
      return updated;
    });
    if (updated) this.commit();
    return updated;
  }

  pauseTask(id: string): void {
    this.updateTask(
      id,
      { paused: true, state: 'WAITING_FOR_USER' },
      'Paused by user — waiting to resume.'
    );
  }

  resumeTask(id: string): void {
    const target = this.tasks.find((t) => t.id === id);
    if (!target || target.cancelled || target.state === 'COMPLETED' || target.state === 'FAILED') return;
    this.updateTask(id, { paused: false, state: 'QUEUED' }, 'Resumed and returned to queue.');
  }

  cancelTask(id: string, reason = 'Cancelled by user.'): void {
    this.updateTask(
      id,
      {
        cancelled: true,
        paused: false,
        state: 'CANCELLED',
        completedAt: Date.now(),
        errorReason: reason,
        verificationStatus: 'failed',
      },
      reason
    );
  }

  cancelAllActive(reason = 'Emergency stop engaged.'): void {
    const now = Date.now();
    this.tasks = this.tasks.map((t) => {
      if (t.state === 'COMPLETED' || t.state === 'FAILED' || t.state === 'CANCELLED') return t;
      return {
        ...t,
        cancelled: true,
        paused: false,
        state: 'CANCELLED',
        completedAt: now,
        errorReason: reason,
        verificationStatus: 'failed',
        logs: [...t.logs, reason].slice(-30),
      };
    });
    this.commit();
  }

  recordRetry(id: string, reason: string): number {
    const target = this.tasks.find((t) => t.id === id);
    if (!target) return 0;
    const nextRetry = target.retryCount + 1;
    const waitMs = computeExponentialBackoffMs(nextRetry);
    this.updateTask(
      id,
      { retryCount: nextRetry, state: 'RECOVERING', errorReason: reason },
      `Recovery attempt #${nextRetry} after ${waitMs}ms backoff: ${reason}`
    );
    return waitMs;
  }

  clearCompleted(): void {
    this.tasks = this.tasks.filter(
      (t) => t.state !== 'COMPLETED' && t.state !== 'FAILED' && t.state !== 'CANCELLED'
    );
    this.commit();
  }

  async hydrateFromBackend(): Promise<void> {
    try {
      const res = await autoReplyClient.getAutomationTasks();
      if (Array.isArray(res.tasks) && res.tasks.length > 0 && this.tasks.length === 0) {
        this.tasks = res.tasks as AutomationQueueTask[];
        saveLocalTasks(this.tasks);
        this.emit();
      }
    } catch {
      // Keep local queue safely offline
    }
  }

  async clearAll(): Promise<void> {
    this.tasks = [];
    saveLocalTasks([]);
    this.emit();
    try {
      await autoReplyClient.clearAutomationTasks();
    } catch {
      // ignore offline
    }
  }

  exportDiagnostics(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        totalTasks: this.tasks.length,
        tasks: this.tasks.map((t) => ({
          id: t.id,
          selectedApp: t.selectedApp,
          state: t.state,
          priority: t.priority,
          currentStep: t.currentStep,
          totalSteps: t.totalSteps,
          maxSteps: t.maxSteps,
          retryCount: t.retryCount,
          verificationStatus: t.verificationStatus,
          errorReason: t.errorReason,
          cancelled: t.cancelled,
          paused: t.paused,
          createdAt: t.createdAt,
          startedAt: t.startedAt,
          completedAt: t.completedAt,
        })),
      },
      null,
      2
    );
  }

  private commit(): void {
    saveLocalTasks(this.tasks);
    this.emit();
    this.scheduleRemoteSync();
  }

  private emit(): void {
    const snap = this.getTasks();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {
        // isolate subscriber errors
      }
    });
  }

  private scheduleRemoteSync(): void {
    if (typeof window === 'undefined') return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      void autoReplyClient.saveAutomationTasks(this.tasks).catch(() => undefined);
    }, 1200);
  }
}

export const automationQueue = new AutomationQueueManager();
