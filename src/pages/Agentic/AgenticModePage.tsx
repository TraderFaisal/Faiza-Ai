import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  History,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Square,
  Trash2,
  Wifi,
  WifiOff,
  XCircle,
  Zap,
} from 'lucide-react';
import { agenticClient, type DeepSeekConnectivityResult } from '../../services/agentic/agenticClient.ts';
import {
  DEFAULT_AGENTIC_BUDGET,
  type AgenticActivityPhase,
  type AgenticLogEntry,
  type AgenticModelId,
  type AgenticRiskLevel,
  type AgenticStatusResponse,
  type AgenticStepRecord,
  type AgenticStepStatus,
  type AgenticStreamEvent,
  type AgenticTaskRecord,
  type AgenticTaskStatus,
} from '../../types/agentic.ts';

interface QuickExample {
  label: string;
  tag: string;
  prompt: string;
}

const QUICK_EXAMPLES: QuickExample[] = [
  {
    label: 'YouTube Audit (25+ Steps)',
    tag: 'YOUTUBE',
    prompt:
      'Analyze the YouTube channel "Mr. Crack Boss" in depth: inspect public channel branding, recent videos, upload frequency, title & thumbnail patterns, niche competitors, SEO tags, and produce a comprehensive 25+ step growth audit report with clearly noted private-analytics limitations.',
  },
  {
    label: 'Instagram Pro Audit',
    tag: 'INSTAGRAM',
    prompt:
      'Audit my Instagram professional account presence, inspect available public profile signals and content pillar opportunities, explicitly report any Graph API/OAuth limits for private Insights, and build a 30-day Reels & engagement growth plan.',
  },
  {
    label: 'Deep Web Research',
    tag: 'RESEARCH',
    prompt:
      'Perform a multi-source research brief on the top open-source AI agent architectures in 2026: compare planning loops, tool sandboxing, memory, error recovery, and verification strategies, citing every verified source.',
  },
];

const PHASE_STEPS: AgenticActivityPhase[] = [
  'PLANNING',
  'RESEARCHING',
  'BROWSING',
  'OBSERVING',
  'EXECUTING',
  'VERIFYING',
  'RECOVERING',
  'REPORTING',
];

function estimateComplexityLabel(text: string): { label: string; estSteps: string; tone: string } {
  const low = text.toLowerCase();
  const len = text.trim().length;
  if (/youtube|channel|instagram|audit|deep|comprehensive|full report|25\+|analyze/.test(low) || len > 160) {
    return { label: 'DEEP RESEARCH', estSteps: '25–35 steps', tone: 'text-[#22FF88] border-[#22FF88]/40 bg-[#22FF88]/10' };
  }
  if (/compare|research|multi|plan|strategy|workflow|automate|android/.test(low) || len > 70) {
    return { label: 'COMPLEX', estSteps: '10–20 steps', tone: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10' };
  }
  if (len > 20) {
    return { label: 'MODERATE', estSteps: '5–9 steps', tone: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/10' };
  }
  return { label: 'SIMPLE', estSteps: '3–5 steps', tone: 'text-slate-300 border-white/15 bg-white/5' };
}

function taskStatusBadgeClass(status: AgenticTaskStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-[#22FF88]/15 text-[#22FF88] border-[#22FF88]/40';
    case 'RUNNING':
    case 'PLANNING':
    case 'RETRYING':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40';
    case 'WAITING_FOR_APPROVAL':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/50 animate-pulse';
    case 'PAUSED':
      return 'bg-sky-500/15 text-sky-300 border-sky-400/40';
    case 'FAILED':
      return 'bg-rose-500/15 text-rose-300 border-rose-400/40';
    case 'CANCELLED':
      return 'bg-slate-500/20 text-slate-300 border-slate-400/30';
    default:
      return 'bg-white/5 text-slate-300 border-white/15';
  }
}

function stepStatusIcon(status: AgenticStepStatus) {
  switch (status) {
    case 'VERIFIED':
    case 'COMPLETED':
      return <CheckCircle2 className="w-4 h-4 text-[#22FF88] shrink-0" />;
    case 'UNVERIFIED':
      return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'RUNNING':
    case 'RETRYING':
      return <Loader2 className="w-4 h-4 text-[#22FF88] animate-spin shrink-0" />;
    case 'WAITING_FOR_APPROVAL':
      return <ShieldAlert className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />;
    case 'FAILED':
    case 'BLOCKED':
      return <XCircle className="w-4 h-4 text-rose-400 shrink-0" />;
    case 'SKIPPED':
    case 'CANCELLED':
      return <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    default:
      return <Clock className="w-4 h-4 text-slate-500 shrink-0" />;
  }
}

function riskBadgeClass(risk: AgenticRiskLevel): string {
  switch (risk) {
    case 'CRITICAL':
      return 'bg-rose-500/20 text-rose-300 border-rose-400/40';
    case 'HIGH':
      return 'bg-orange-500/20 text-orange-300 border-orange-400/40';
    case 'MEDIUM':
      return 'bg-amber-500/15 text-amber-300 border-amber-400/30';
    default:
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25';
  }
}

function formatDuration(ms: number): string {
  if (!ms || ms < 0) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export const AgenticModePage: React.FC = () => {
  const [status, setStatus] = useState<AgenticStatusResponse | null>(null);
  const [tasks, setTasks] = useState<AgenticTaskRecord[]>([]);
  const [activeTask, setActiveTask] = useState<AgenticTaskRecord | null>(null);
  const [objective, setObjective] = useState('');
  const [model, setModel] = useState<AgenticModelId>('deepseek-chat');
  const [showBudget, setShowBudget] = useState(false);
  const [maxSteps, setMaxSteps] = useState(DEFAULT_AGENTIC_BUDGET.maxSteps);
  const [tokenBudget, setTokenBudget] = useState(DEFAULT_AGENTIC_BUDGET.tokenBudget);
  const [maxRuntimeSec, setMaxRuntimeSec] = useState(DEFAULT_AGENTIC_BUDGET.maxRuntimeSec);
  const [allowFallback, setAllowFallback] = useState(DEFAULT_AGENTIC_BUDGET.allowFallbackProvider);

  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [testingDeepSeek, setTestingDeepSeek] = useState(false);
  const [deepSeekTest, setDeepSeekTest] = useState<DeepSeekConnectivityResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'timeline' | 'results' | 'history'>('timeline');
  const [listening, setListening] = useState(false);

  const streamCleanupRef = useRef<(() => void) | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const complexity = useMemo(() => estimateComplexityLabel(objective), [objective]);

  const loadBootstrap = useCallback(async () => {
    try {
      const [st, list] = await Promise.all([agenticClient.getStatus(), agenticClient.listTasks(25)]);
      setStatus(st);
      setTasks(list.tasks);
      setErrorMsg(null);
      if (list.tasks.length > 0 && !activeTask) {
        const firstId = list.tasks[0].id;
        try {
          const full = await agenticClient.getTask(firstId);
          setActiveTask(full.task);
        } catch {
          setActiveTask(list.tasks[0]);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Agentic Mode.');
    } finally {
      setLoadingInit(false);
    }
  }, [activeTask]);

  useEffect(() => {
    void loadBootstrap();
    return () => {
      streamCleanupRef.current?.();
      streamCleanupRef.current = null;
      recognitionRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshTaskList = useCallback(async () => {
    try {
      const list = await agenticClient.listTasks(25);
      setTasks(list.tasks);
    } catch {
      // ignore transient list refresh failure
    }
  }, []);

  const attachStream = useCallback(
    (taskId: string) => {
      streamCleanupRef.current?.();
      streamCleanupRef.current = agenticClient.subscribeTaskStream(
        taskId,
        (ev: AgenticStreamEvent) => {
          setActiveTask((prev) => {
            if (ev.type === 'snapshot' && ev.task) {
              return ev.task as AgenticTaskRecord;
            }
            if (!prev || prev.id !== ev.taskId) return prev;

            let next: AgenticTaskRecord = { ...prev };
            if (ev.phase) {
              next.currentPhase = ev.phase;
            }
            if (ev.task) {
              next = { ...next, ...ev.task };
            }
            if (ev.step) {
              const steps = [...(next.steps || [])];
              const idx = steps.findIndex((s) => s.id === ev.step!.id);
              if (idx >= 0) steps[idx] = ev.step!;
              else steps.push(ev.step!);
              steps.sort((a, b) => a.stepIndex - b.stepIndex);
              next.steps = steps;
            }
            if (ev.log) {
              const logs: AgenticLogEntry[] = [...(next.logs || [])];
              if (!logs.some((l) => l.id === ev.log!.id)) {
                logs.push(ev.log!);
              }
              next.logs = logs.slice(-200);
            }
            return next;
          });

          if (ev.type === 'report_ready') {
            setActiveTab('results');
          }
          if (ev.type === 'done' || ev.type === 'error' || ev.type === 'approval_required') {
            void refreshTaskList();
            void agenticClient
              .getTask(taskId)
              .then((res) => setActiveTask(res.task))
              .catch(() => undefined);
          }
        },
        () => {
          // Stream dropped — silently keep last known state; user can refresh/resume
        }
      );
    },
    [refreshTaskList]
  );

  useEffect(() => {
    if (!activeTask?.id) return;
    const isLive =
      activeTask.status === 'RUNNING' ||
      activeTask.status === 'PLANNING' ||
      activeTask.status === 'RETRYING' ||
      activeTask.status === 'WAITING_FOR_APPROVAL';
    if (isLive) {
      attachStream(activeTask.id);
    }
    return () => {
      if (!isLive) {
        streamCleanupRef.current?.();
        streamCleanupRef.current = null;
      }
    };
  }, [activeTask?.id, activeTask?.status, attachStream]);

  useEffect(() => {
    if (activeTask?.logs?.length) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTask?.logs?.length]);

  const handleToggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setErrorMsg('Voice dictation is not supported in this browser.');
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      if (transcript) {
        setObjective((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleTestDeepSeek = async () => {
    setTestingDeepSeek(true);
    setDeepSeekTest(null);
    try {
      const res = await agenticClient.testDeepSeek();
      setDeepSeekTest(res);
    } catch (err) {
      setDeepSeekTest({
        ok: false,
        error: err instanceof Error ? err.message : 'Connectivity check failed.',
      });
    } finally {
      setTestingDeepSeek(false);
    }
  };

  const handleLaunch = async () => {
    const trimmed = objective.trim();
    if (trimmed.length < 4) {
      setErrorMsg('Please describe your task objective (at least 4 characters).');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await agenticClient.createTask({
        objective: trimmed,
        budget: {
          maxSteps,
          tokenBudget,
          maxRuntimeSec,
          maxParallelReadOnly: DEFAULT_AGENTIC_BUDGET.maxParallelReadOnly,
          retryBudget: DEFAULT_AGENTIC_BUDGET.retryBudget,
          allowFallbackProvider: allowFallback,
          preferredModel: model,
        },
        autoStart: true,
      });
      setActiveTask(res.task);
      setActiveTab('timeline');
      attachStream(res.task.id);
      void refreshTaskList();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start autonomous task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectTask = async (taskId: string) => {
    setErrorMsg(null);
    try {
      const res = await agenticClient.getTask(taskId);
      setActiveTask(res.task);
      setActiveTab(res.task.finalReportMd ? 'results' : 'timeline');
      if (
        res.task.status === 'RUNNING' ||
        res.task.status === 'PLANNING' ||
        res.task.status === 'WAITING_FOR_APPROVAL'
      ) {
        attachStream(res.task.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load task.');
    }
  };

  const handleTaskAction = async (action: 'pause' | 'resume' | 'stop' | 'start') => {
    if (!activeTask) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      if (action === 'pause') {
        const r = await agenticClient.pauseTask(activeTask.id);
        setActiveTask(r.task);
      } else if (action === 'resume') {
        const r = await agenticClient.resumeTask(activeTask.id);
        setActiveTask(r.task);
        attachStream(activeTask.id);
      } else if (action === 'start') {
        const r = await agenticClient.startTask(activeTask.id);
        setActiveTask(r.task);
        attachStream(activeTask.id);
      } else {
        const r = await agenticClient.stopTask(activeTask.id);
        setActiveTask(r.task);
      }
      void refreshTaskList();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to ${action} task.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproval = async (stepId: string, decision: 'approve' | 'reject') => {
    if (!activeTask) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const r =
        decision === 'approve'
          ? await agenticClient.approveStep(activeTask.id, stepId)
          : await agenticClient.rejectStep(activeTask.id, stepId);
      setActiveTask(r.task);
      attachStream(activeTask.id);
      void refreshTaskList();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resolve approval gate.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await agenticClient.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (activeTask?.id === taskId) {
        streamCleanupRef.current?.();
        streamCleanupRef.current = null;
        setActiveTask(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  };

  const handleCopyReport = async () => {
    if (!activeTask?.finalReportMd) return;
    try {
      await navigator.clipboard.writeText(activeTask.finalReportMd);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      setErrorMsg('Clipboard permission unavailable.');
    }
  };

  const handleDownloadReport = () => {
    if (!activeTask?.finalReportMd) return;
    const blob = new Blob([activeTask.finalReportMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-agent-report-${activeTask.id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const steps: AgenticStepRecord[] = activeTask?.steps || [];
  const logs: AgenticLogEntry[] = activeTask?.logs || [];
  const pendingApprovalStep = activeTask?.pendingApprovalStepId
    ? steps.find((s) => s.id === activeTask.pendingApprovalStepId) || null
    : null;

  const progressPct =
    activeTask && activeTask.totalSteps > 0
      ? Math.min(
          100,
          Math.round(
            ((activeTask.completedSteps + activeTask.failedSteps + activeTask.blockedSteps) /
              activeTask.totalSteps) *
              100
          )
        )
      : 0;

  const isRunning =
    activeTask?.status === 'RUNNING' ||
    activeTask?.status === 'PLANNING' ||
    activeTask?.status === 'RETRYING';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#06080D] text-[#EAF0FA] px-3 py-4 sm:px-5 sm:py-5 lg:px-7">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl border border-[#22FF88]/20 bg-[#0B1018]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_0_40px_rgba(34,255,136,0.06)]">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider bg-[#22FF88]/12 text-[#22FF88] border border-[#22FF88]/35">
                <Cpu className="w-3.5 h-3.5" />
                AUTONOMOUS AGENTIC MODE
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/10 bg-white/5 text-slate-300">
                25+ STEP PLANNER
              </span>
              {status && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    status.deepseekConfigured
                      ? 'border-[#22FF88]/35 bg-[#22FF88]/10 text-[#22FF88]'
                      : 'border-amber-400/35 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {status.deepseekConfigured ? (
                    <>
                      <Wifi className="w-3 h-3" /> DeepSeek Ready
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3" /> DeepSeek Key Unset
                    </>
                  )}
                </span>
              )}
              {status && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/10 bg-white/5 text-slate-300">
                  <Smartphone className="w-3 h-3" /> Android Agents: {status.onlineAndroidAgents}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              FAIZA Autonomous Execution Engine
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              DeepSeek-powered multi-step planner with dynamic DAG dependencies, real tool verification,
              self-healing retries, human approval gates, checkpoint resume, and structured research reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestDeepSeek}
              disabled={testingDeepSeek}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-[#22FF88]/30 bg-[#22FF88]/10 text-[#22FF88] hover:bg-[#22FF88]/20 transition-colors disabled:opacity-50"
            >
              {testingDeepSeek ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              Test DeepSeek
            </button>
            <button
              type="button"
              onClick={() => void loadBootstrap()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* DeepSeek Test Feedback */}
        {deepSeekTest && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
              deepSeekTest.ok
                ? 'border-[#22FF88]/35 bg-[#22FF88]/10 text-[#22FF88]'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            <span>
              {deepSeekTest.ok
                ? `DeepSeek connected (${deepSeekTest.model || 'deepseek-chat'}) · ${deepSeekTest.latencyMs ?? 0}ms`
                : `DeepSeek check: ${deepSeekTest.error || 'No DeepSeek API key configured. Fallback mode can still plan & run real tools.'}`}
            </span>
            <button
              type="button"
              onClick={() => setDeepSeekTest(null)}
              className="text-[11px] opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-[11px] underline">
              Close
            </button>
          </div>
        )}

        {/* PANEL A: Agent Input Panel */}
        <section className="rounded-2xl border border-white/10 bg-[#0B1018] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Bot className="w-4 h-4 text-[#22FF88]" />
              <span>Mission Objective</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${complexity.tone}`}>
                {complexity.label} · {complexity.estSteps}
              </span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as AgenticModelId)}
                aria-label="DeepSeek model"
                className="bg-[#06080D] border border-white/15 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-[#22FF88]/50"
              >
                <option value="deepseek-chat">deepseek-chat (Native Tools)</option>
                <option value="deepseek-reasoner">deepseek-reasoner (JSON Action Loop)</option>
              </select>
              <button
                type="button"
                onClick={() => setShowBudget((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Budgets
              </button>
            </div>
          </div>

          <textarea
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            rows={3}
            placeholder="Describe any complex multi-step mission (e.g., Audit a YouTube channel in 25+ steps, run multi-source research, inspect a webpage, or plan an Instagram growth strategy)..."
            className="w-full rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22FF88]/60 resize-y min-h-[84px]"
          />

          {showBudget && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-white/10 bg-[#06080D]/80 p-3.5 text-xs">
              <label className="space-y-1.5">
                <span className="flex justify-between text-slate-400">
                  <span>Max Steps</span>
                  <span className="font-mono text-[#22FF88]">{maxSteps}</span>
                </span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={maxSteps}
                  onChange={(e) => setMaxSteps(Number(e.target.value))}
                  className="w-full accent-[#22FF88]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="flex justify-between text-slate-400">
                  <span>Token Budget</span>
                  <span className="font-mono text-[#22FF88]">{tokenBudget.toLocaleString()}</span>
                </span>
                <input
                  type="range"
                  min={10000}
                  max={300000}
                  step={10000}
                  value={tokenBudget}
                  onChange={(e) => setTokenBudget(Number(e.target.value))}
                  className="w-full accent-[#22FF88]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="flex justify-between text-slate-400">
                  <span>Max Runtime</span>
                  <span className="font-mono text-[#22FF88]">{maxRuntimeSec}s</span>
                </span>
                <input
                  type="range"
                  min={60}
                  max={900}
                  step={30}
                  value={maxRuntimeSec}
                  onChange={(e) => setMaxRuntimeSec(Number(e.target.value))}
                  className="w-full accent-[#22FF88]"
                />
              </label>
              <label className="flex items-center gap-2.5 pt-2 sm:pt-5 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={allowFallback}
                  onChange={(e) => setAllowFallback(e.target.checked)}
                  className="rounded accent-[#22FF88]"
                />
                <span>Allow fallback provider if DeepSeek is unavailable</span>
              </label>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.tag}
                  type="button"
                  onClick={() => setObjective(ex.prompt)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-white/10 bg-white/5 text-slate-300 hover:border-[#22FF88]/40 hover:text-[#22FF88] transition-colors"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}
                className={`p-2.5 rounded-xl border transition-colors ${
                  listening
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-300 animate-pulse'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:border-[#22FF88]/40 hover:text-[#22FF88]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => void handleLaunch()}
                disabled={submitting || objective.trim().length < 4}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#22FF88] text-[#05080D] hover:bg-[#3CFF97] transition-all disabled:opacity-50 shadow-[0_0_24px_rgba(34,255,136,0.28)]"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                Launch Agent
              </button>
            </div>
          </div>
        </section>

        {/* Approval Gate Highlight */}
        {pendingApprovalStep && activeTask?.status === 'WAITING_FOR_APPROVAL' && (
          <section className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-4 sm:p-5 space-y-3 shadow-[0_0_30px_rgba(245,158,11,0.12)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4" />
                  Human Approval Required · Step #{pendingApprovalStep.stepIndex}
                </div>
                <h3 className="text-base font-semibold text-white">{pendingApprovalStep.title}</h3>
                <p className="text-xs text-amber-100/80">
                  Tool: <span className="font-mono">{pendingApprovalStep.toolName}</span> · Risk:{' '}
                  <span className="font-mono font-semibold">{pendingApprovalStep.riskLevel}</span> —{' '}
                  {pendingApprovalStep.description}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleApproval(pendingApprovalStep.id, 'approve')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#22FF88] text-[#05080D] hover:bg-[#3CFF97] disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Approve
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleApproval(pendingApprovalStep.id, 'reject')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Reject & Skip
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Timeline / Results / History */}
          <div className="lg:col-span-8 space-y-4">
            {/* Control Panel + Tab Switcher */}
            <div className="rounded-2xl border border-white/10 bg-[#0B1018] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('timeline')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === 'timeline'
                      ? 'bg-[#22FF88]/15 text-[#22FF88] border border-[#22FF88]/40'
                      : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Timeline ({steps.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('results')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === 'results'
                      ? 'bg-[#22FF88]/15 text-[#22FF88] border border-[#22FF88]/40'
                      : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Results Report
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === 'history'
                      ? 'bg-[#22FF88]/15 text-[#22FF88] border border-[#22FF88]/40'
                      : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  History ({tasks.length})
                </button>
              </div>

              {/* PANEL D: Control Panel */}
              {activeTask && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${taskStatusBadgeClass(activeTask.status)}`}
                  >
                    {activeTask.status}
                  </span>
                  {isRunning && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleTaskAction('pause')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
                    >
                      <Pause className="w-3 h-3" /> Pause
                    </button>
                  )}
                  {(activeTask.status === 'PAUSED' || activeTask.status === 'IDLE') && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleTaskAction(activeTask.status === 'IDLE' ? 'start' : 'resume')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-[#22FF88]/40 bg-[#22FF88]/15 text-[#22FF88] hover:bg-[#22FF88]/25 disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" /> {activeTask.status === 'IDLE' ? 'Start' : 'Resume'}
                    </button>
                  )}
                  {(isRunning || activeTask.status === 'PAUSED' || activeTask.status === 'WAITING_FOR_APPROVAL') && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleTaskAction('stop')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <Square className="w-3 h-3" /> Stop
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* PANEL B: Execution Timeline */}
            {activeTab === 'timeline' && (
              <section className="rounded-2xl border border-white/10 bg-[#0B1018] p-4 space-y-3">
                {loadingInit ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#22FF88]" />
                    Loading Agentic Mode...
                  </div>
                ) : !activeTask ? (
                  <div className="py-12 text-center space-y-2">
                    <Cpu className="w-8 h-8 mx-auto text-[#22FF88]/40" />
                    <p className="text-sm text-slate-300 font-medium">No active execution yet</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Enter a goal above or pick a quick preset to generate a dynamic execution plan and watch every step live.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1 pb-2 border-b border-white/10">
                      <p className="text-xs font-mono text-[#22FF88]">
                        {activeTask.domain} · {activeTask.complexity} · {activeTask.totalSteps} planned steps
                      </p>
                      <p className="text-sm text-white font-medium line-clamp-2">{activeTask.objective}</p>
                      {activeTask.planSummary && (
                        <p className="text-xs text-slate-400">{activeTask.planSummary}</p>
                      )}
                    </div>

                    <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                      {steps.map((step) => {
                        const expanded = Boolean(expandedStepIds[step.id]);
                        return (
                          <div
                            key={step.id}
                            className={`rounded-xl border transition-colors ${
                              step.status === 'RUNNING'
                                ? 'border-[#22FF88]/50 bg-[#22FF88]/[0.05]'
                                : step.status === 'WAITING_FOR_APPROVAL'
                                  ? 'border-amber-400/50 bg-amber-500/[0.06]'
                                  : step.status === 'FAILED' || step.status === 'BLOCKED'
                                    ? 'border-rose-500/35 bg-rose-500/[0.04]'
                                    : 'border-white/10 bg-[#06080D]/80'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedStepIds((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                              }
                              className="w-full p-3 flex items-start gap-2.5 text-left"
                            >
                              <div className="pt-0.5">{stepStatusIcon(step.status)}</div>
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] text-slate-500">
                                    #{String(step.stepIndex).padStart(2, '0')}
                                  </span>
                                  <span className="text-xs sm:text-sm font-medium text-white truncate">
                                    {step.title}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                                  <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                                    {step.toolName}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded border ${riskBadgeClass(step.riskLevel)}`}>
                                    {step.riskLevel}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-400 border border-white/10">
                                    {step.verificationStatus}
                                  </span>
                                  <span className="text-slate-500">{formatDuration(step.durationMs)}</span>
                                  {step.attempts > 1 && (
                                    <span className="text-amber-300">Attempts: {step.attempts}</span>
                                  )}
                                </div>
                              </div>
                              <div className="text-slate-500 pt-0.5">
                                {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                              </div>
                            </button>

                            {expanded && (
                              <div className="px-3 pb-3 pt-1 border-t border-white/5 space-y-2 text-xs">
                                <p className="text-slate-300">{step.description}</p>
                                {step.verificationSummary && (
                                  <p className="text-[#22FF88]/90">
                                    <span className="font-mono text-[10px] uppercase mr-1.5 text-slate-400">
                                      Verify:
                                    </span>
                                    {step.verificationSummary}
                                  </p>
                                )}
                                {step.recoveryNote && (
                                  <p className="text-amber-300">
                                    <span className="font-mono text-[10px] uppercase mr-1.5">Recovery:</span>
                                    {step.recoveryNote}
                                  </p>
                                )}
                                {step.errorMessage && (
                                  <p className="text-rose-300 font-mono text-[11px]">{step.errorMessage}</p>
                                )}
                                <details className="rounded-lg bg-black/40 border border-white/10 p-2">
                                  <summary className="cursor-pointer font-mono text-[10px] text-slate-400">
                                    Input Params & Output Payload
                                  </summary>
                                  <pre className="mt-2 text-[10px] text-slate-300 overflow-x-auto max-h-52 whitespace-pre-wrap break-all">
                                    {JSON.stringify(
                                      { input: step.inputParams, output: step.outputJson },
                                      null,
                                      2
                                    )}
                                  </pre>
                                </details>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* PANEL E: Results Panel */}
            {activeTab === 'results' && (
              <section className="rounded-2xl border border-white/10 bg-[#0B1018] p-4 sm:p-5 space-y-5">
                {!activeTask?.finalReportMd ? (
                  <div className="py-12 text-center space-y-2">
                    <Activity className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-sm text-slate-300">Final report will appear here when execution completes.</p>
                    <p className="text-xs text-slate-500">
                      {isRunning ? 'The agent is currently working through its planned steps...' : 'Run a task to generate a verified report.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div>
                        <p className="text-[11px] font-mono text-[#22FF88] uppercase">Final Autonomous Report</p>
                        <h2 className="text-base font-semibold text-white">Verified Findings & Analysis</h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyReport()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedReport ? 'Copied' : 'Copy MD'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadReport}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-[#22FF88]/35 bg-[#22FF88]/10 text-[#22FF88] hover:bg-[#22FF88]/20"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download .md
                        </button>
                      </div>
                    </div>

                    <div className="prose prose-invert prose-sm max-w-none prose-headings:text-white prose-a:text-[#22FF88] prose-code:text-[#22FF88] prose-pre:bg-[#06080D] prose-pre:border prose-pre:border-white/10">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeTask.finalReportMd}</ReactMarkdown>
                    </div>

                    {activeTask.findings?.length > 0 && (
                      <div className="space-y-2.5 pt-3 border-t border-white/10">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-[#22FF88]">Key Findings</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeTask.findings.map((f, idx) => (
                            <div
                              key={`${f.title}-${idx}`}
                              className="rounded-xl border border-white/10 bg-[#06080D] p-3 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-mono text-slate-400">{f.category}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                                    f.confidence === 'HIGH'
                                      ? 'border-[#22FF88]/40 text-[#22FF88] bg-[#22FF88]/10'
                                      : f.confidence === 'MEDIUM'
                                        ? 'border-amber-400/40 text-amber-300 bg-amber-500/10'
                                        : 'border-white/15 text-slate-400 bg-white/5'
                                  }`}
                                >
                                  {f.confidence}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-white">{f.title}</p>
                              <p className="text-xs text-slate-400">{f.detail}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTask.recommendations?.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-white/10">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                          Recommendations
                        </h3>
                        <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5">
                          {activeTask.recommendations.map((rec, i) => (
                            <li key={i}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeTask.limitations?.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-white/10">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-amber-300">
                          Limitations & Data Gaps
                        </h3>
                        <ul className="space-y-1.5 text-xs text-amber-200/85 list-disc pl-5">
                          {activeTask.limitations.map((lim, i) => (
                            <li key={i}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeTask.sources?.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-white/10">
                        <h3 className="text-xs font-mono uppercase tracking-wider text-sky-300">
                          Verified Sources ({activeTask.sources.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activeTask.sources.map((src, i) => (
                            <a
                              key={`${src.url}-${i}`}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-xl border border-white/10 bg-[#06080D] p-2.5 hover:border-[#22FF88]/40 transition-colors flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-white truncate">{src.title}</p>
                                <p className="text-[10px] font-mono text-slate-500 truncate">
                                  {src.sourceType} · {src.domain || src.url}
                                </p>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* PANEL F: Task History */}
            {activeTab === 'history' && (
              <section className="rounded-2xl border border-white/10 bg-[#0B1018] p-4 space-y-2.5">
                {tasks.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">No saved agentic runs yet.</p>
                ) : (
                  tasks.map((t) => (
                    <div
                      key={t.id}
                      className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors ${
                        activeTask?.id === t.id
                          ? 'border-[#22FF88]/45 bg-[#22FF88]/[0.05]'
                          : 'border-white/10 bg-[#06080D] hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${taskStatusBadgeClass(t.status)}`}>
                            {t.status}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {t.completedSteps}/{t.totalSteps} steps · {t.modelUsed}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {new Date(t.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-white truncate">{t.objective}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleSelectTask(t.id)}
                          className="px-2.5 py-1 rounded-lg text-xs border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                        >
                          View
                        </button>
                        {(t.status === 'PAUSED' || t.status === 'FAILED') && (
                          <button
                            type="button"
                            onClick={() => {
                              void handleSelectTask(t.id).then(() => agenticClient.resumeTask(t.id));
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs border border-[#22FF88]/40 bg-[#22FF88]/10 text-[#22FF88] hover:bg-[#22FF88]/20"
                          >
                            Resume
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteTask(t.id)}
                          aria-label="Delete task"
                          className="p-1.5 rounded-lg border border-rose-500/25 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>
            )}
          </div>

          {/* Right Column: PANEL C — Live Activity Panel */}
          <aside className="lg:col-span-4 space-y-4">
            <section className="rounded-2xl border border-white/10 bg-[#0B1018] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Activity className="w-4 h-4 text-[#22FF88]" />
                  <span>Live Activity</span>
                </div>
                <span className="font-mono text-[11px] text-[#22FF88]">
                  {activeTask?.currentPhase || 'IDLE'}
                </span>
              </div>

              {/* Phase Pills */}
              <div className="flex flex-wrap gap-1.5">
                {PHASE_STEPS.map((ph) => {
                  const active = activeTask?.currentPhase === ph;
                  return (
                    <span
                      key={ph}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
                        active
                          ? 'border-[#22FF88] bg-[#22FF88]/20 text-[#22FF88] shadow-[0_0_12px_rgba(34,255,136,0.25)]'
                          : 'border-white/10 bg-[#06080D] text-slate-500'
                      }`}
                    >
                      {ph}
                    </span>
                  );
                })}
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Execution Progress</span>
                  <span className="font-mono text-white">{progressPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#06080D] border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-[#22FF88] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Telemetry Metrics */}
              {activeTask && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-2.5">
                    <p className="text-[10px] font-mono text-slate-500">COMPLETED</p>
                    <p className="text-base font-semibold text-[#22FF88] font-mono">
                      {activeTask.completedSteps}/{activeTask.totalSteps}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-2.5">
                    <p className="text-[10px] font-mono text-slate-500">FAILED / RETRY</p>
                    <p className="text-base font-semibold text-white font-mono">
                      {activeTask.failedSteps} / {activeTask.retryCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-2.5">
                    <p className="text-[10px] font-mono text-slate-500">TOKENS</p>
                    <p className="text-sm font-semibold text-white font-mono">
                      {activeTask.tokensUsed.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-2.5">
                    <p className="text-[10px] font-mono text-slate-500">EST. COST</p>
                    <p className="text-sm font-semibold text-emerald-300 font-mono">
                      ${Number(activeTask.estimatedCostUsd || 0).toFixed(4)}
                    </p>
                  </div>
                </div>
              )}

              {/* Live Log Stream */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  Execution Stream ({logs.length})
                </p>
                <div className="rounded-xl border border-white/10 bg-[#06080D] p-2.5 h-64 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                  {logs.length === 0 ? (
                    <p className="text-slate-600 py-4 text-center">Waiting for activity...</p>
                  ) : (
                    logs.map((entry) => (
                      <div key={entry.id} className="leading-snug break-words">
                        <span className="text-slate-600 mr-1.5">
                          [{new Date(entry.createdAt).toLocaleTimeString([], { hour12: false })}]
                        </span>
                        <span
                          className={
                            entry.level === 'ERROR'
                              ? 'text-rose-400'
                              : entry.level === 'WARN'
                                ? 'text-amber-300'
                                : entry.level === 'SUCCESS'
                                  ? 'text-[#22FF88]'
                                  : 'text-slate-300'
                          }
                        >
                          {entry.message}
                        </span>
                      </div>
                    ))
                  )}
                  <div ref={logEndRef} />
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};
