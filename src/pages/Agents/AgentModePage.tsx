import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  FileText,
  HelpCircle,
  History,
  Layers,
  Loader2,
  Lock,
  Network,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  TestTube2,
  XCircle,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../lib/firebase.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  multiAgentClient,
  type AgentCatalogResponse,
  type AgentUsageSummary,
} from '../../services/multiAgent/multiAgentClient.ts';
import type { FaizaPersonalityMode } from '../../types/faiza.ts';
import type {
  MultiAgentBudgetConfig,
  MultiAgentDispatchMode,
  MultiAgentId,
  MultiAgentRunSnapshot,
  MultiAgentStatus,
  MultiAgentTaskState,
  MultiAgentWsEvent,
  SharedWorkspaceEntry,
} from '../../types/multiAgent.ts';

const AGENT_ORDER: MultiAgentId[] = [
  'master',
  'planner',
  'research',
  'developer',
  'analyst',
  'writer',
  'qa',
  'security',
];

const AGENT_ICONS: Record<MultiAgentId, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  master: Cpu,
  planner: Layers,
  research: Search,
  developer: Code2,
  analyst: BarChart3,
  writer: FileText,
  qa: TestTube2,
  security: ShieldCheck,
};

const STATUS_STYLE: Record<MultiAgentStatus, string> = {
  Idle: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  Planning: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  Waiting: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
  Working: 'bg-sky-500/20 text-sky-200 border-sky-400/45',
  Reviewing: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40',
  Completed: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  Failed: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  Cancelled: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/35',
};

const RUN_STATUS_STYLE: Record<MultiAgentRunSnapshot['status'], string> = {
  QUEUED: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
  PLANNING: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  RUNNING: 'bg-sky-500/20 text-sky-200 border-sky-400/45',
  AWAITING_CONFIRMATION: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
  REVIEWING: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40',
  COMPLETED: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
  PARTIAL: 'bg-amber-500/20 text-amber-200 border-amber-400/45',
  FAILED: 'bg-rose-500/20 text-rose-200 border-rose-400/45',
  CANCELLED: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
};

const QUICK_MISSIONS = [
  {
    label: 'Feature + QA & Security',
    prompt:
      'Design and implement a production-ready Express + PostgreSQL rate limiting middleware with Redis fallback, write unit test cases, and audit for security vulnerabilities.',
  },
  {
    label: 'Research & Compare APIs',
    prompt:
      'Research and compare weather and geocoding APIs for a mobile app, analyze cost and reliability trade-offs, and produce a concise technical recommendation report.',
  },
  {
    label: 'Simple Direct Check',
    prompt: 'Hello! What time is it and how are you?',
  },
];

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.0000';
  return `$${usd.toFixed(4)}`;
}

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export const AgentModePage: React.FC = () => {
  const {
    avatarMode,
    isBusinessModeActive,
    isIslamicModeActive,
    isSavageModeActive,
  } = useFaiza();

  const activePersonality = useMemo<FaizaPersonalityMode>(() => {
    if (isBusinessModeActive) return 'business';
    if (isIslamicModeActive) return 'islamic';
    if (isSavageModeActive) return 'savage';
    if (avatarMode === 'girlfriend') return 'girlfriend';
    return 'normal';
  }, [avatarMode, isBusinessModeActive, isIslamicModeActive, isSavageModeActive]);

  const [catalog, setCatalog] = useState<AgentCatalogResponse | null>(null);
  const [usageSummary, setUsageSummary] = useState<AgentUsageSummary | null>(null);
  const [runs, setRuns] = useState<MultiAgentRunSnapshot[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [dispatchMode, setDispatchMode] = useState<MultiAgentDispatchMode>('auto');
  const [showBudget, setShowBudget] = useState(false);
  const [budget, setBudget] = useState<Partial<MultiAgentBudgetConfig>>({
    maxConcurrency: 3,
    maxRetries: 2,
    maxTotalTokens: 120000,
    maxTotalCostUsd: 0.75,
  });

  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(() => Boolean(auth.currentUser));
  const [showGuide, setShowGuide] = useState(false);
  const [hydratingRunId, setHydratingRunId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retryingTaskId, setRetryingTaskId] = useState<string | null>(null);
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [expandedPerms, setExpandedPerms] = useState<Record<string, boolean>>({});
  const [copiedFinal, setCopiedFinal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'timeline' | 'workspace' | 'history'>('timeline');

  const activeRunRef = useRef<string | null>(null);
  activeRunRef.current = activeRunId;
  const hydratedRunIdsRef = useRef<Set<string>>(new Set());

  const activeRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) || runs[0] || null,
    [runs, activeRunId]
  );

  const mergeRunUpdate = useCallback((updated: MultiAgentRunSnapshot) => {
    if (updated.tasks.length > 0 || updated.workspace.length > 0) {
      hydratedRunIdsRef.current.add(updated.id);
    }
    setRuns((prev) => {
      const idx = prev.findIndex((r) => r.id === updated.id);
      if (idx === -1) return [updated, ...prev];
      const existing = prev[idx];
      // Avoid overwriting already-hydrated subtasks/workspace with lightweight list summary rows
      const nextItem: MultiAgentRunSnapshot =
        updated.tasks.length === 0 && existing.tasks.length > 0
          ? {
              ...updated,
              tasks: existing.tasks,
              workspace: existing.workspace,
              agentStates: existing.agentStates,
              pendingConfirmations: existing.pendingConfirmations,
            }
          : updated;
      const next = [...prev];
      next[idx] = nextItem;
      return next;
    });
  }, []);

  const hydrateRunDetails = useCallback(
    async (runId: string, force = false) => {
      if (!auth.currentUser || !runId) return;
      if (!force && hydratedRunIdsRef.current.has(runId)) return;
      hydratedRunIdsRef.current.add(runId);
      setHydratingRunId(runId);
      try {
        const full = await multiAgentClient.getRun(runId);
        mergeRunUpdate(full);
      } catch {
        hydratedRunIdsRef.current.delete(runId);
      } finally {
        setHydratingRunId((curr) => (curr === runId ? null : curr));
      }
    },
    [mergeRunUpdate]
  );

  const refreshData = useCallback(async () => {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    try {
      const [cat, use, list] = await Promise.all([
        multiAgentClient.getCatalog(),
        multiAgentClient.getUsage(),
        multiAgentClient.listRuns(20),
      ]);
      setCatalog(cat);
      setUsageSummary(use);
      setRuns((prev) => {
        const prevById = new Map(prev.map((r) => [r.id, r]));
        return list.map((summary) => {
          const existing = prevById.get(summary.id);
          if (existing && (existing.tasks.length > 0 || existing.workspace.length > 0)) {
            return {
              ...summary,
              tasks: existing.tasks,
              workspace: existing.workspace,
              agentStates: existing.agentStates,
              pendingConfirmations: existing.pendingConfirmations,
            };
          }
          return summary;
        });
      });
      setBudget((prev) => ({
        ...cat.defaultBudget,
        ...prev,
      }));
      const selectedId = activeRunRef.current || list[0]?.id || null;
      if (!activeRunRef.current && list.length > 0) {
        setActiveRunId(list[0].id);
      }
      if (selectedId) {
        void hydrateRunDetails(selectedId);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Multi-Agent dashboard.');
    } finally {
      setLoading(false);
    }
  }, [hydrateRunDetails]);

  const handleWsEvent = useCallback(
    (evt: MultiAgentWsEvent) => {
      const payload = evt.payload || {};
      if (evt.type === 'run:init' && Array.isArray(payload.runs)) {
        const initRuns = payload.runs as MultiAgentRunSnapshot[];
        if (initRuns.length > 0) {
          setRuns((prev) => {
            const byId = new Map(prev.map((r) => [r.id, r]));
            for (const r of initRuns) {
              const existing = byId.get(r.id);
              byId.set(
                r.id,
                existing && (existing.tasks.length > 0 || existing.workspace.length > 0)
                  ? {
                      ...r,
                      tasks: existing.tasks,
                      workspace: existing.workspace,
                      agentStates: existing.agentStates,
                      pendingConfirmations: existing.pendingConfirmations,
                    }
                  : r
              );
            }
            return Array.from(byId.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });
          if (!activeRunRef.current) {
            setActiveRunId(initRuns[0].id);
            void hydrateRunDetails(initRuns[0].id);
          }
        }
        return;
      }

      if (
        (evt.type === 'run:created' ||
          evt.type === 'run:completed' ||
          evt.type === 'run:failed') &&
        payload.snapshot
      ) {
        const snap = payload.snapshot as MultiAgentRunSnapshot;
        mergeRunUpdate(snap);
        if (evt.type === 'run:completed' || evt.type === 'run:failed') {
          void multiAgentClient.getUsage().then(setUsageSummary).catch(() => {});
        }
        return;
      }

      if (!evt.runId) return;

      setRuns((prev) =>
        prev.map((run) => {
          if (run.id !== evt.runId) return run;
          const next = { ...run, updatedAt: evt.timestamp };

          if (evt.type === 'run:status') {
            if (typeof payload.status === 'string') {
              next.status = payload.status as MultiAgentRunSnapshot['status'];
            }
            if (payload.agentStates && typeof payload.agentStates === 'object') {
              next.agentStates = payload.agentStates as Record<MultiAgentId, MultiAgentStatus>;
            }
          } else if (evt.type === 'run:plan') {
            next.requiresMultiAgent = Boolean(payload.requiresMultiAgent);
            if (typeof payload.complexity === 'string') {
              next.complexity = payload.complexity as MultiAgentRunSnapshot['complexity'];
            }
            if (typeof payload.reasoning === 'string') next.planReasoning = payload.reasoning;
            if (Array.isArray(payload.tasks)) {
              next.tasks = payload.tasks as MultiAgentTaskState[];
            }
            if (payload.agentStates && typeof payload.agentStates === 'object') {
              next.agentStates = payload.agentStates as Record<MultiAgentId, MultiAgentStatus>;
            }
          } else if (evt.type === 'task:updated' && payload.task) {
            const updatedTask = payload.task as MultiAgentTaskState;
            const exists = next.tasks.some((t) => t.taskId === updatedTask.taskId);
            next.tasks = exists
              ? next.tasks.map((t) => (t.taskId === updatedTask.taskId ? updatedTask : t))
              : [...next.tasks, updatedTask];
            next.agentStates = {
              ...next.agentStates,
              [updatedTask.agentId]: updatedTask.status,
            };
          } else if (evt.type === 'workspace:published' && payload.entry) {
            const entry = payload.entry as SharedWorkspaceEntry;
            if (!next.workspace.some((w) => w.id === entry.id)) {
              next.workspace = [...next.workspace, entry];
            }
          } else if (evt.type === 'confirmation:required') {
            const taskId = String(payload.taskId || '');
            const exists = next.pendingConfirmations.some((c) => c.taskId === taskId);
            if (!exists && taskId) {
              next.status = 'AWAITING_CONFIRMATION';
              next.pendingConfirmations = [
                ...next.pendingConfirmations,
                {
                  taskId,
                  agentId: (payload.agentId as MultiAgentId) || 'master',
                  action: String(payload.action || 'sensitive_action'),
                  reason: String(payload.reason || 'Confirmation required.'),
                },
              ];
            }
          } else if (evt.type === 'confirmation:resolved') {
            const taskId = String(payload.taskId || '');
            next.pendingConfirmations = next.pendingConfirmations.filter(
              (c) => c.taskId !== taskId
            );
            if (next.pendingConfirmations.length === 0 && next.status === 'AWAITING_CONFIRMATION') {
              next.status = 'RUNNING';
            }
          } else if (evt.type === 'budget:updated' && payload.usage) {
            next.usage = payload.usage as MultiAgentRunSnapshot['usage'];
          } else if (evt.type === 'run:cancelled') {
            next.status = 'CANCELLED';
            next.pendingConfirmations = [];
            if (payload.agentStates && typeof payload.agentStates === 'object') {
              next.agentStates = payload.agentStates as Record<MultiAgentId, MultiAgentStatus>;
            }
          }
          return next;
        })
      );
    },
    [hydrateRunDetails, mergeRunUpdate]
  );

  // Track Firebase auth hydration so Multi-Agent Mode never races before login restores
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setAuthReady(true);
      setIsSignedIn(Boolean(firebaseUser));
      if (!firebaseUser) {
        setLiveConnected(false);
        setLoading(false);
        setErrorMsg(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !isSignedIn) return;
    setLoading(true);
    void refreshData();
    let streamHandle: { close: () => void } | null = null;
    let disposed = false;

    void multiAgentClient
      .connectLiveStream({
        onEvent: handleWsEvent,
        onStatus: (connected) => {
          if (!disposed) setLiveConnected(connected);
        },
      })
      .then((handle) => {
        if (disposed) {
          handle.close();
        } else {
          streamHandle = handle;
        }
      });

    return () => {
      disposed = true;
      streamHandle?.close();
    };
  }, [authReady, isSignedIn, handleWsEvent, refreshData]);

  // Automatically fetch full subtasks/workspace/confirmations whenever activeRun changes
  useEffect(() => {
    if (!isSignedIn || !activeRun) return;
    if (activeRun.requiresMultiAgent && activeRun.tasks.length === 0) {
      void hydrateRunDetails(activeRun.id);
    }
  }, [activeRun, hydrateRunDetails, isSignedIn]);

  // Fallback polling while a run is actively executing and WS is offline
  useEffect(() => {
    if (!activeRun || liveConnected) return;
    const isActive =
      activeRun.status === 'QUEUED' ||
      activeRun.status === 'PLANNING' ||
      activeRun.status === 'RUNNING' ||
      activeRun.status === 'AWAITING_CONFIRMATION' ||
      activeRun.status === 'REVIEWING';
    if (!isActive) return;

    const id = setInterval(() => {
      void multiAgentClient
        .getRun(activeRun.id)
        .then(mergeRunUpdate)
        .catch(() => {});
    }, 2500);
    return () => clearInterval(id);
  }, [activeRun, liveConnected, mergeRunUpdate]);

  const handleLaunch = async () => {
    const clean = prompt.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await multiAgentClient.startRun({
        prompt: clean,
        dispatchMode,
        activePersonality,
        budget,
      });
      mergeRunUpdate(created);
      setActiveRunId(created.id);
      setActiveTab('timeline');
      setPrompt('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (runId: string) => {
    try {
      await multiAgentClient.cancelRun(runId);
      const updated = await multiAgentClient.getRun(runId).catch(() => null);
      if (updated) mergeRunUpdate(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to cancel task.');
    }
  };

  const handleConfirm = async (runId: string, taskId: string, approved: boolean) => {
    const key = `${runId}:${taskId}`;
    setConfirmingKey(key);
    try {
      await multiAgentClient.resolveConfirmation(runId, taskId, approved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send decision.');
    } finally {
      setConfirmingKey(null);
    }
  };

  const handleRetryTask = async (runId: string, taskId: string) => {
    setRetryingTaskId(taskId);
    setErrorMsg(null);
    try {
      const updated = await multiAgentClient.retryTask(runId, taskId);
      mergeRunUpdate(updated);
      void multiAgentClient.getUsage().then(setUsageSummary).catch(() => {});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to retry subtask.');
    } finally {
      setRetryingTaskId(null);
    }
  };

  const handleCopyFinal = async () => {
    if (!activeRun?.finalResult) return;
    try {
      await navigator.clipboard.writeText(activeRun.finalResult);
      setCopiedFinal(true);
      setTimeout(() => setCopiedFinal(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const isRunInProgress =
    activeRun != null &&
    (activeRun.status === 'QUEUED' ||
      activeRun.status === 'PLANNING' ||
      activeRun.status === 'RUNNING' ||
      activeRun.status === 'AWAITING_CONFIRMATION' ||
      activeRun.status === 'REVIEWING');

  const waveGroups = useMemo(() => {
    if (!activeRun || activeRun.tasks.length === 0) return [];
    const map = new Map<number, MultiAgentTaskState[]>();
    for (const t of activeRun.tasks) {
      const arr = map.get(t.waveIndex) || [];
      arr.push(t);
      map.set(t.waveIndex, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [activeRun]);

  const catalogById = useMemo(() => {
    const m = new Map<MultiAgentId, NonNullable<AgentCatalogResponse['agents']>[number]>();
    for (const a of catalog?.agents || []) m.set(a.id, a);
    return m;
  }, [catalog]);

  if (loading || !authReady) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 bg-[#070911]">
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--faiza-accent)' }} />
        <p className="font-mono text-xs tracking-widest text-[#8E9BB2]">
          INITIALIZING MULTI-AGENT ENGINE...
        </p>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#F4F7FB] dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 text-center space-y-3">
          <div
            className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center border"
            style={{
              backgroundColor: 'var(--faiza-accent-soft)',
              borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
            }}
          >
            <Network className="w-6 h-6" style={{ color: 'var(--faiza-accent-text)' }} />
          </div>
          <h2 className="font-display text-lg font-semibold">Sign in to launch Multi-Agent Mode</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
            Multi-Agent Mode saves your run history, subtasks, shared workspace artifacts, and live stream per account. Please sign in from the main header to get started.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll pb-[max(5.5rem,env(safe-area-inset-bottom))] bg-[#F4F7FB] dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="max-w-[1440px] mx-auto p-3 sm:p-5 lg:p-6 space-y-5 pb-20">
        {/* Header Banner */}
        <header className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center border"
              style={{
                backgroundColor: 'var(--faiza-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
              }}
            >
              <Network className="w-5 h-5" style={{ color: 'var(--faiza-accent-text)' }} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight">
                  Multi-Agent Team Engine
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    liveConnected
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35'
                      : 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {liveConnected ? 'LIVE STREAM' : 'POLLING SYNC'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2] mt-1">
                FAIZA Master orchestrates 7 specialized agents in parallel DAG waves with role-scoped tools, confirmation gates, and structured verification.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(catalog?.providers || []).map((prov) => (
              <span
                key={prov.id}
                title={prov.note}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                  prov.configured
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-400/30'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-[#6F768C] border-slate-200 dark:border-white/10'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    prov.configured ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
                {prov.id === 'gemini'
                  ? 'Gemini'
                  : prov.id === 'openrouter'
                    ? prov.configured
                      ? 'OpenRouter'
                      : 'OpenRouter (OFF)'
                    : prov.configured
                      ? 'OpenAI-Compat'
                      : 'OpenAI-Compat (OFF)'}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How to Use</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshData()}
              aria-label="Refresh multi-agent dashboard"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:border-[var(--faiza-accent)] hover:text-white transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {showGuide && (
          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm sm:text-base">
                Quick Guide: Using FAIZA Multi-Agent Mode
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-xs text-slate-500 dark:text-[#8E9BB2] hover:underline"
              >
                Hide
              </button>
            </div>
            <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 list-none">
              <li className="rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--faiza-accent-text)' }}>
                  1. Pick Dispatch Mode
                </p>
                <p className="text-xs text-slate-600 dark:text-[#CBD5EA]">
                  Use <strong>Auto Triage</strong> for smart routing, <strong>Force Team</strong> to always invoke specialists, or <strong>Direct Only</strong> for a fast single reply.
                </p>
              </li>
              <li className="rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--faiza-accent-text)' }}>
                  2. Write &amp; Launch Mission
                </p>
                <p className="text-xs text-slate-600 dark:text-[#CBD5EA]">
                  Type your goal (or click a preset chip), optionally set parallel/token/cost <strong>Limits</strong>, then click <strong>Launch Mission</strong> (or Ctrl/Cmd+Enter).
                </p>
              </li>
              <li className="rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--faiza-accent-text)' }}>
                  3. Monitor &amp; Approve Gates
                </p>
                <p className="text-xs text-slate-600 dark:text-[#CBD5EA]">
                  Watch the 8-agent cards and <strong>Execution Timeline</strong> waves live. Approve or reject any <strong>Confirmation Gate</strong> for sensitive actions, or hit <strong>Stop Task</strong> anytime.
                </p>
              </li>
              <li className="rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--faiza-accent-text)' }}>
                  4. Review, Retry &amp; Reuse
                </p>
                <p className="text-xs text-slate-600 dark:text-[#CBD5EA]">
                  Copy the verified final synthesis, expand individual <strong>View Report</strong> cards or <strong>Shared Workspace</strong> artifacts, retry failed subtasks, or reload past runs from <strong>Run History</strong>.
                </p>
              </li>
            </ol>
          </section>
        )}

        {/* Usage Summary Strip */}
        {usageSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Total Runs', value: String(usageSummary.totalRuns) },
              { label: 'Completed', value: String(usageSummary.completedRuns) },
              { label: 'Agent Calls', value: String(usageSummary.totalRequests) },
              { label: 'Tokens Used', value: usageSummary.totalTokens.toLocaleString() },
              { label: 'Est. Cost', value: formatCost(usageSummary.estimatedCostUsd) },
              { label: 'Avg Duration', value: formatDuration(usageSummary.avgDurationMs) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] px-3 py-2.5"
              >
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-[#6F768C]">
                  {stat.label}
                </p>
                <p className="text-sm sm:text-base font-semibold font-mono mt-0.5 truncate">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-300 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words min-w-0 flex-1">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-200 hover:underline text-xs shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mission Composer */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto Triage', desc: 'Simple → Direct, Complex → Team' },
                  { id: 'force_team', label: 'Force Team', desc: 'Always use specialists' },
                  { id: 'direct', label: 'Direct Only', desc: 'Master replies alone' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.desc}
                  onClick={() => setDispatchMode(opt.id)}
                  style={
                    dispatchMode === opt.id
                      ? {
                          backgroundColor: 'var(--faiza-accent-soft)',
                          borderColor: 'var(--faiza-accent)',
                          color: 'var(--faiza-accent-text)',
                        }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    dispatchMode === opt.id
                      ? ''
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#8E9BB2]">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-white/10 font-mono">
                <Sparkles className="w-3 h-3" style={{ color: 'var(--faiza-accent-text)' }} />
                Final Tone: {activePersonality}
              </span>
              <button
                type="button"
                onClick={() => setShowBudget((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/10 hover:border-[var(--faiza-accent)] transition-colors"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Limits</span>
              </button>
            </div>
          </div>

          {showBudget && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2] block">
                  Max Parallel ({budget.maxConcurrency ?? 3})
                </span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={budget.maxConcurrency ?? 3}
                  onChange={(e) =>
                    setBudget((b) => ({ ...b, maxConcurrency: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--faiza-accent)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2] block">
                  Max Retries ({budget.maxRetries ?? 2})
                </span>
                <input
                  type="range"
                  min={0}
                  max={4}
                  value={budget.maxRetries ?? 2}
                  onChange={(e) =>
                    setBudget((b) => ({ ...b, maxRetries: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--faiza-accent)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2] block">
                  Token Cap
                </span>
                <input
                  type="number"
                  min={4000}
                  max={500000}
                  step={4000}
                  value={budget.maxTotalTokens ?? 120000}
                  onChange={(e) =>
                    setBudget((b) => ({ ...b, maxTotalTokens: Number(e.target.value) }))
                  }
                  className="w-full px-2 py-1 rounded bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2] block">
                  Cost Cap (USD)
                </span>
                <input
                  type="number"
                  min={0.05}
                  max={10}
                  step={0.05}
                  value={budget.maxTotalCostUsd ?? 0.75}
                  onChange={(e) =>
                    setBudget((b) => ({ ...b, maxTotalCostUsd: Number(e.target.value) }))
                  }
                  className="w-full px-2 py-1 rounded bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 font-mono"
                />
              </label>
            </div>
          )}

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleLaunch();
              }
            }}
            rows={3}
            placeholder="Describe a complex engineering, research, security, analysis, or writing mission for FAIZA's AI team..."
            className="w-full rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 px-3.5 py-3 text-sm text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none focus:border-[var(--faiza-accent)] resize-y min-h-[84px]"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_MISSIONS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPrompt(preset.prompt)}
                  className="px-2.5 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isRunInProgress && activeRun && (
                <button
                  type="button"
                  onClick={() => void handleCancel(activeRun.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/40 hover:bg-rose-500/30 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Task</span>
                </button>
              )}
              <button
                type="button"
                disabled={submitting || !prompt.trim()}
                onClick={() => void handleLaunch()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold faiza-theme-btn hover:opacity-95 transition-opacity disabled:opacity-45"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>{submitting ? 'Dispatching...' : 'Launch Mission'}</span>
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#6F768C]">
            Specialists operate strictly inside neutral technical roles with isolated context. Your active FAIZA personality applies only to the Master Agent&apos;s final synthesis.
          </p>
        </section>

        {/* Pending Confirmation Gates */}
        {activeRun && activeRun.pendingConfirmations.length > 0 && (
          <section className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Explicit Confirmation Required</span>
            </div>
            <div className="space-y-2.5">
              {activeRun.pendingConfirmations.map((conf) => {
                const key = `${activeRun.id}:${conf.taskId}`;
                const busy = confirmingKey === key;
                return (
                  <div
                    key={conf.taskId}
                    className="rounded-xl border border-amber-400/35 bg-[#0C1220]/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-amber-300">
                        {catalogById.get(conf.agentId)?.name || conf.agentId} · {conf.action}
                      </p>
                      <p className="text-xs sm:text-sm text-[#EAF0FA] mt-0.5 break-words">
                        {conf.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirm(activeRun.id, conf.taskId, false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirm(activeRun.id, conf.taskId, true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/25 text-emerald-100 border border-emerald-400/50 hover:bg-emerald-500/35 disabled:opacity-50"
                      >
                        Approve &amp; Continue
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Team Dashboard (All 8 Agents) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-2">
              <Bot className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
              Autonomous Team Status (8 Agents)
            </h2>
            {activeRun && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                Peak Parallel: {activeRun.usage.peakParallelTasks}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {AGENT_ORDER.map((id) => {
              const meta = catalogById.get(id);
              const Icon = AGENT_ICONS[id];
              const state: MultiAgentStatus = activeRun?.agentStates?.[id] || 'Idle';
              const activeTask = activeRun?.tasks.find((t) => t.agentId === id);
              const showPerm = Boolean(expandedPerms[id]);

              return (
                <div
                  key={id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-3.5 flex flex-col gap-2.5 min-w-0"
                  style={{
                    borderTopWidth: 2,
                    borderTopColor: meta?.accentHex || 'var(--faiza-accent)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-white/5"
                      >
                        <Icon className="w-4 h-4" style={{ color: meta?.accentHex || '#77DDF7' }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{meta?.name || id}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                          {meta?.shortRole || 'Specialist'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${STATUS_STYLE[state]}`}
                    >
                      {(state === 'Working' || state === 'Planning' || state === 'Reviewing') && (
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      )}
                      {state}
                    </span>
                  </div>

                  {activeTask ? (
                    <div className="rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 px-2.5 py-2 text-[11px]">
                      <p className="font-medium truncate">{activeTask.title}</p>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500 dark:text-[#6F768C] mt-1">
                        <span className="truncate">
                          {activeTask.modelUsed || meta?.defaultGeminiModel || 'auto'}
                        </span>
                        <span>{formatDuration(activeTask.durationMs)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-[#6F768C] line-clamp-2">
                      {meta?.description}
                    </p>
                  )}

                  {meta && (
                    <div className="mt-auto pt-1 border-t border-slate-200/70 dark:border-white/5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPerms((prev) => ({ ...prev, [id]: !prev[id] }))
                        }
                        className="w-full flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          {meta.toolPermissions.allowedTools.length} allowed tools
                        </span>
                        {showPerm ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                      {showPerm && (
                        <div className="mt-2 space-y-1.5 text-[10px] text-slate-600 dark:text-[#A2A8BC]">
                          <p>{meta.toolPermissions.capabilitiesSummary}</p>
                          <div className="flex flex-wrap gap-1">
                            {meta.toolPermissions.allowedTools.slice(0, 6).map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 font-mono"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                          {meta.toolPermissions.confirmationRequiredTools.length > 0 && (
                            <p className="text-amber-400">
                              Gated: {meta.toolPermissions.confirmationRequiredTools.join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Active Run Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-4 min-w-0">
            {/* Final Synthesis Panel */}
            {activeRun && (
              <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${RUN_STATUS_STYLE[activeRun.status]}`}
                    >
                      {activeRun.status}
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-[#8E9BB2] truncate">
                      {activeRun.requiresMultiAgent
                        ? `${activeRun.tasks.length} subtasks · ${activeRun.complexity}`
                        : 'Direct Master reply'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                    <span>{activeRun.usage.totalRequests} req</span>
                    <span>·</span>
                    <span>{activeRun.usage.totalTokens.toLocaleString()} tok</span>
                    <span>·</span>
                    <span>{formatCost(activeRun.usage.estimatedCostUsd)}</span>
                    <span>·</span>
                    <span>{formatDuration(activeRun.usage.durationMs)}</span>
                    {activeRun.finalResult && (
                      <button
                        type="button"
                        onClick={() => void handleCopyFinal()}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-white/10 hover:border-[var(--faiza-accent)] text-slate-700 dark:text-[#EAF0FA]"
                      >
                        {copiedFinal ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedFinal ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-[#CBD5EA] break-words">
                    {activeRun.prompt}
                  </p>
                  {activeRun.planReasoning && (
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2] bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 rounded-lg px-3 py-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider mr-1.5" style={{ color: 'var(--faiza-accent-text)' }}>
                        Plan
                      </span>
                      {activeRun.planReasoning}
                    </p>
                  )}

                  {activeRun.conflictsResolved.length > 0 && (
                    <div className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-2 text-xs text-fuchsia-200 space-y-1">
                      <p className="font-mono text-[10px] uppercase tracking-wider">
                        Verification &amp; Conflict Notes
                      </p>
                      {activeRun.conflictsResolved.map((note, idx) => (
                        <p key={idx}>• {note}</p>
                      ))}
                    </div>
                  )}

                  {activeRun.errorMessage && (
                    <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {activeRun.errorMessage}
                    </div>
                  )}

                  {activeRun.finalResult ? (
                    <div className="rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 p-4 text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none overflow-x-auto break-words">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {activeRun.finalResult}
                      </ReactMarkdown>
                    </div>
                  ) : isRunInProgress ? (
                    <div className="flex items-center gap-2.5 text-xs text-sky-300 py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Team is collaborating live... Final synthesis will appear here automatically.</span>
                    </div>
                  ) : null}
                </div>
              </section>
            )}

            {/* Tabs for Execution Timeline / Shared Workspace */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-2">
              {(
                [
                  { id: 'timeline', label: 'Execution Timeline', icon: Activity },
                  { id: 'workspace', label: `Shared Workspace (${activeRun?.workspace.length || 0})`, icon: Layers },
                  { id: 'history', label: `Run History (${runs.length})`, icon: History, mobileOnly: true },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--faiza-accent-soft)',
                            borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
                            color: 'var(--faiza-accent-text)',
                          }
                        : undefined
                    }
                    className={`${
                      'mobileOnly' in tab && tab.mobileOnly ? 'xl:hidden' : ''
                    } inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      selected
                        ? ''
                        : 'border-transparent text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'timeline' && (
              <div className="space-y-4">
                {!activeRun ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center text-sm text-slate-500 dark:text-[#8E9BB2]">
                    Launch your first mission above to watch FAIZA&apos;s specialized agents plan and collaborate in real time.
                  </div>
                ) : hydratingRunId === activeRun.id && waveGroups.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading specialist subtask reports...</span>
                  </div>
                ) : waveGroups.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
                    This request was handled directly by FAIZA Master Agent without spawning unnecessary specialist subtasks.
                  </div>
                ) : (
                  waveGroups.map(([waveIndex, tasks]) => (
                    <div key={waveIndex} className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-[#8E9BB2]">
                        <Zap className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
                        <span>
                          WAVE {waveIndex + 1} · {tasks.length > 1 ? `PARALLEL (${tasks.length} agents)` : 'SEQUENTIAL'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {tasks.map((task) => {
                          const meta = catalogById.get(task.agentId);
                          const expanded = Boolean(expandedTasks[task.taskId]);
                          return (
                            <div
                              key={task.taskId}
                              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-3.5 space-y-2.5 min-w-0"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className="text-[11px] font-mono font-semibold"
                                      style={{ color: meta?.accentHex || '#77DDF7' }}
                                    >
                                      {meta?.name || task.agentId}
                                    </span>
                                    {task.dependsOn.length > 0 && (
                                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-[#6F768C]">
                                        after: {task.dependsOn.join(', ')}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs sm:text-sm font-semibold mt-0.5 break-words">
                                    {task.title}
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${STATUS_STYLE[task.status]}`}
                                >
                                  {task.status === 'Completed' && <CheckCircle2 className="w-2.5 h-2.5" />}
                                  {task.status === 'Failed' && <XCircle className="w-2.5 h-2.5" />}
                                  {task.status === 'Working' && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                                  {task.status}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                                <span>{formatDuration(task.durationMs)}</span>
                                <span>{(task.promptTokens + task.completionTokens).toLocaleString()} tok</span>
                                <span>{formatCost(task.estimatedCostUsd)}</span>
                                {task.retryCount > 0 && (
                                  <span className="text-amber-400">retries: {task.retryCount}</span>
                                )}
                                {task.output && (
                                  <span className="text-emerald-400">
                                    conf: {Math.round(task.output.confidence * 100)}%
                                  </span>
                                )}
                              </div>

                              {task.errorMessage && (
                                <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5 break-words">
                                  {task.errorMessage}
                                </p>
                              )}

                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTasks((prev) => ({
                                      ...prev,
                                      [task.taskId]: !prev[task.taskId],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#A2A8BC] hover:text-white"
                                >
                                  {expanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                  <span>{expanded ? 'Hide Report' : 'View Report'}</span>
                                </button>
                                {(task.status === 'Failed' || task.status === 'Cancelled') && (
                                  <button
                                    type="button"
                                    disabled={retryingTaskId === task.taskId}
                                    onClick={() => void handleRetryTask(activeRun.id, task.taskId)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
                                  >
                                    {retryingTaskId === task.taskId ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <RotateCcw className="w-3 h-3" />
                                    )}
                                    <span>Retry Task</span>
                                  </button>
                                )}
                              </div>

                              {expanded && (
                                <div className="space-y-2.5 pt-2 text-xs">
                                  {task.output ? (
                                    <>
                                      <div className="rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 prose prose-xs dark:prose-invert max-w-none overflow-x-auto break-words">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                          {task.output.result || '_No result text returned._'}
                                        </ReactMarkdown>
                                      </div>
                                      {task.output.evidence.length > 0 && (
                                        <div className="space-y-1">
                                          <p className="font-mono text-[10px] uppercase text-slate-500 dark:text-[#6F768C]">
                                            Evidence
                                          </p>
                                          {task.output.evidence.map((ev, i) => (
                                            <div
                                              key={i}
                                              className="rounded border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] px-2.5 py-1.5"
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="font-mono text-[10px] text-sky-400 truncate">
                                                  {ev.title || ev.source}
                                                </span>
                                                {isSafeHttpUrl(ev.url) && (
                                                  <a
                                                    href={ev.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-0.5 text-[10px] text-sky-300 hover:underline shrink-0"
                                                  >
                                                    link
                                                    <ExternalLink className="w-2.5 h-2.5" />
                                                  </a>
                                                )}
                                              </div>
                                              <p className="text-[11px] text-slate-600 dark:text-[#A2A8BC] mt-0.5 break-words">
                                                {ev.snippet}
                                              </p>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                      {task.output.next_action.type !== 'none' && (
                                        <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                                          <span className="font-mono uppercase text-[10px] mr-1">
                                            Next Action ({task.output.next_action.type}):
                                          </span>
                                          {task.output.next_action.summary}
                                        </p>
                                      )}
                                    </>
                                  ) : (
                                    <p className="text-slate-500 dark:text-[#8E9BB2]">
                                      {task.description}
                                    </p>
                                  )}
                                  {task.toolOutputs.length > 0 && (
                                    <div className="space-y-1">
                                      <p className="font-mono text-[10px] uppercase text-slate-500 dark:text-[#6F768C]">
                                        Tool Calls
                                      </p>
                                      {task.toolOutputs.map((to, i) => (
                                        <div
                                          key={i}
                                          className="rounded px-2 py-1 text-[10px] font-mono border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] break-words"
                                        >
                                          <span className={to.ok ? 'text-emerald-400' : 'text-rose-400'}>
                                            [{to.ok ? 'OK' : 'BLOCKED'}]
                                          </span>{' '}
                                          {to.tool}: {to.summary.slice(0, 180)}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'workspace' && (
              <div className="space-y-3">
                {!activeRun || activeRun.workspace.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
                    No shared workspace artifacts published yet for this run.
                  </div>
                ) : (
                  activeRun.workspace.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-semibold text-sky-400">
                            {catalogById.get(entry.authorAgentId)?.name || entry.authorAgentId}
                          </span>
                          <span className="text-xs font-medium truncate">{entry.title}</span>
                        </div>
                        <span className="font-mono text-[10px] text-emerald-400">
                          {entry.approved ? 'APPROVED' : 'PENDING'} · {Math.round(entry.confidence * 100)}%
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-[#A2A8BC] line-clamp-4 whitespace-pre-wrap break-words">
                        {entry.summary}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-[#6F768C]">
                        Visible to: {entry.visibleToAgents.join(', ')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="xl:hidden space-y-2.5">
                {runs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2] p-4">No past runs yet.</p>
                ) : (
                  runs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setActiveRunId(r.id);
                        setActiveTab('timeline');
                        void hydrateRunDetails(r.id);
                      }}
                      className={`w-full text-left rounded-xl border p-3 transition-colors ${
                        activeRun?.id === r.id
                          ? 'bg-[var(--faiza-accent-soft)] border-[var(--faiza-accent)]'
                          : 'bg-white dark:bg-[#0C1220] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${RUN_STATUS_STYLE[r.status]}`}
                        >
                          {r.status}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-[#6F768C]">
                          {new Date(r.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs font-medium line-clamp-2 break-words">{r.prompt}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Desktop Run History Rail */}
          <aside className="hidden xl:flex xl:col-span-4 flex-col gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
                Run History ({runs.length})
              </h3>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:text-white"
              >
                Reload
              </button>
            </div>
            <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
              {runs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#6F768C] py-6 text-center">
                  Past orchestrated missions will appear here.
                </p>
              ) : (
                runs.map((r) => {
                  const selected = activeRun?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setActiveRunId(r.id);
                        void hydrateRunDetails(r.id);
                      }}
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--faiza-accent-soft)',
                              borderColor: 'color-mix(in srgb, var(--faiza-accent) 50%, transparent)',
                            }
                          : undefined
                      }
                      className={`w-full text-left rounded-xl border p-3 transition-colors ${
                        selected
                          ? ''
                          : 'border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${RUN_STATUS_STYLE[r.status]}`}
                        >
                          {r.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-[#6F768C]">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(r.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs font-medium line-clamp-2 break-words">{r.prompt}</p>
                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 dark:text-[#6F768C] mt-1.5">
                        <span>{r.requiresMultiAgent ? `${r.tasks.length} agents` : 'direct'}</span>
                        <span>·</span>
                        <span>{r.usage.totalTokens.toLocaleString()} tok</span>
                        <span>·</span>
                        <span>{formatCost(r.usage.estimatedCostUsd)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
