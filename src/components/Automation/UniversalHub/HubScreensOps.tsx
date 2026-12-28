import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  History,
  ListTodo,
  Lock,
  OctagonAlert,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { AutomationMonitor } from '../AutomationMonitor.tsx';
import { autoReplyOrchestrator, type AutoReplySnapshot } from '../../../services/autoReply/autoReplyOrchestrator.ts';
import {
  automationQueue,
  type AutomationQueueTask,
  type QueueTaskPriority,
} from '../../../services/automation/AutomationQueue.ts';
import {
  VALID_AUTOMATION_PROVIDERS,
  type AutomationApprovalMode,
  type AutomationErrorHandling,
  type AutomationProviderId,
  type AutomationRateLimitHandling,
  type AutoReplyLanguage,
  type DiagnosticTestResponse,
  type SafetyClassificationResult,
} from '../../../types/autoReply.ts';
import {
  CollapsibleCard,
  ConfirmDialog,
  HUB_CARD,
  HUB_INPUT,
  ToggleSwitch,
} from './HubPrimitives.tsx';
import type { HubScreenId } from './HubScreensPrimary.tsx';

interface SharedProps {
  snap: AutoReplySnapshot;
  tasks: AutomationQueueTask[];
  onNavigate: (screen: HubScreenId) => void;
  onNotice: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

function stateBadgeClass(state: AutomationQueueTask['state']): string {
  switch (state) {
    case 'COMPLETED':
      return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300';
    case 'RUNNING':
    case 'PLANNING':
    case 'VERIFYING':
      return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';
    case 'RECOVERING':
    case 'WAITING_FOR_USER':
    case 'WAITING_FOR_PERMISSION':
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    case 'FAILED':
    case 'CANCELLED':
      return 'border-rose-400/40 bg-rose-500/15 text-rose-300';
    default:
      return 'border-violet-400/40 bg-violet-500/15 text-violet-200';
  }
}

export const TaskPlannerScreen: React.FC<SharedProps> = ({ snap, onNavigate, onNotice }) => {
  const { runDeviceCommand } = useFaiza();
  const ts = snap.rules.taskSettings;
  const [command, setCommand] = useState('');
  const [selectedApp, setSelectedApp] = useState('Auto-detect');
  const [priority, setPriority] = useState<QueueTaskPriority>(ts.defaultPriority);
  const [maxSteps, setMaxSteps] = useState(ts.maxSteps || 25);
  const [runningNow, setRunningNow] = useState(false);

  const patchTaskSettings = (patch: Partial<typeof ts>) => {
    void autoReplyOrchestrator.updateRules({
      maxTaskSteps: patch.maxSteps ?? ts.maxSteps,
      taskSettings: { ...ts, ...patch },
    });
  };

  const enqueueTask = () => {
    if (!command.trim()) return;
    const task = automationQueue.enqueue({
      command: command.trim(),
      selectedApp,
      priority,
      maxSteps,
    });
    setCommand('');
    onNotice(`Queued task ${task.id} (${priority}, max ${task.maxSteps} steps).`, 'ok');
    onNavigate('monitor');
  };

  const runImmediately = async () => {
    if (!command.trim() || runningNow) return;
    setRunningNow(true);
    const task = automationQueue.enqueue({
      command: command.trim(),
      selectedApp,
      priority: 'high',
      maxSteps,
    });
    automationQueue.updateTask(
      task.id,
      { state: 'PLANNING', startedAt: Date.now() },
      `Planning autonomous workflow (limit: ${maxSteps} steps).`
    );
    try {
      await autoReplyOrchestrator.updateRules({
        maxTaskSteps: maxSteps,
        taskSettings: { ...ts, maxSteps },
      });
      automationQueue.updateTask(task.id, { state: 'RUNNING', currentStep: 1 }, 'Executing via Device Operator.');
      await runDeviceCommand(command.trim(), { speakFeedback: true });
      automationQueue.updateTask(
        task.id,
        { state: 'VERIFYING', verificationStatus: 'unverified' },
        'Command dispatched to operator — inspect Active Monitor for observable verification.'
      );
      setCommand('');
      onNavigate('monitor');
    } catch (err) {
      automationQueue.updateTask(
        task.id,
        {
          state: 'FAILED',
          completedAt: Date.now(),
          verificationStatus: 'failed',
          errorReason: err instanceof Error ? err.message : 'Execution failed.',
        },
        'Task failed before verification.'
      );
      onNotice('Task failed to start.', 'err');
    } finally {
      setRunningNow(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-cyan-400" />
          <span>Universal Multi-Step Task Planner</span>
        </h3>
        <p className="text-xs text-slate-400">
          Queue prioritized commands or execute immediately with a configurable autonomous step limit (default 25).
        </p>

        <textarea
          rows={3}
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder='Describe your goal in English, বাংলা, or Banglish (e.g., "Open Chrome and search for latest Android accessibility guidelines")...'
          className={`text-xs sm:text-sm ${HUB_INPUT}`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Target App</span>
            <select value={selectedApp} onChange={(e) => setSelectedApp(e.target.value)} className={HUB_INPUT}>
              <option value="Auto-detect">Auto-detect</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Telegram">Telegram</option>
              <option value="Chrome">Chrome</option>
              <option value="YouTube">YouTube</option>
              <option value="Settings">Android Settings</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Priority</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as QueueTaskPriority)}
              className={HUB_INPUT}
            >
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Max Steps (1–50, default 25)</span>
            <input
              type="number"
              min={1}
              max={50}
              value={maxSteps}
              onChange={(e) => setMaxSteps(Math.max(1, Math.min(50, Number(e.target.value) || 25)))}
              className={HUB_INPUT}
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!command.trim() || runningNow || !snap.rules.masterAppAutomationEnabled}
            onClick={() => void runImmediately()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45 min-h-[38px]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningNow ? 'Starting...' : 'Plan & Execute'}</span>
          </button>
          <button
            type="button"
            disabled={!command.trim()}
            onClick={enqueueTask}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 disabled:opacity-45 min-h-[38px]"
          >
            Add to Priority Queue
          </button>
        </div>
      </div>

      {/* Expandable Universal Automation Task Settings (All 14 controls) */}
      <CollapsibleCard
        title="Universal Automation Task Settings"
        subtitle={`Max ${ts.maxSteps} steps · ${ts.maxRetries} retries · ${Math.round(ts.taskTimeoutMs / 1000)}s timeout · Queue cap ${ts.queueLimit}`}
        icon={<Sliders className="w-4 h-4 text-violet-400" />}
        defaultOpen
      >
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Maximum Steps</span>
            <input
              type="number"
              min={1}
              max={50}
              value={ts.maxSteps}
              onChange={(e) => {
                const v = Math.max(1, Math.min(50, Number(e.target.value) || 25));
                setMaxSteps(v);
                patchTaskSettings({ maxSteps: v });
              }}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Max Retry Attempts</span>
            <input
              type="number"
              min={0}
              max={10}
              value={ts.maxRetries}
              onChange={(e) => patchTaskSettings({ maxRetries: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Retry Delay (ms)</span>
            <input
              type="number"
              min={200}
              max={30000}
              value={ts.retryDelayMs}
              onChange={(e) => patchTaskSettings({ retryDelayMs: Number(e.target.value) || 1000 })}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Task Timeout (ms)</span>
            <input
              type="number"
              min={5000}
              max={300000}
              value={ts.taskTimeoutMs}
              onChange={(e) => patchTaskSettings({ taskTimeoutMs: Number(e.target.value) || 60000 })}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Default Priority</span>
            <select
              value={ts.defaultPriority}
              onChange={(e) => patchTaskSettings({ defaultPriority: e.target.value as QueueTaskPriority })}
              className={HUB_INPUT}
            >
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Task Queue Limit</span>
            <input
              type="number"
              min={5}
              max={200}
              value={ts.queueLimit}
              onChange={(e) => patchTaskSettings({ queueLimit: Number(e.target.value) || 40 })}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1 col-span-2 lg:col-span-3">
            <span className="text-slate-400">Pause Between Steps ({ts.pauseBetweenStepsMs} ms)</span>
            <input
              type="range"
              min={0}
              max={5000}
              step={50}
              value={ts.pauseBetweenStepsMs}
              onChange={(e) => patchTaskSettings({ pauseBetweenStepsMs: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
          {[
            { key: 'executionVerification', label: 'Execution Verification' },
            { key: 'selfHealingRecovery', label: 'Self-Healing Recovery' },
            { key: 'screenshotAnalysis', label: 'Screenshot Analysis' },
            { key: 'aiPlanning', label: 'AI Task Planning' },
            { key: 'waitForUiStability', label: 'Wait for UI Stability' },
            { key: 'stopOnFailure', label: 'Stop on First Failure' },
            { key: 'resumeRecoverableTasks', label: 'Resume Recoverable Tasks' },
          ].map((item) => (
            <div key={item.key} className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
              <ToggleSwitch
                checked={Boolean(ts[item.key as keyof typeof ts])}
                label={item.label}
                onChange={(v) => patchTaskSettings({ [item.key]: v })}
              />
            </div>
          ))}
        </div>
      </CollapsibleCard>
    </div>
  );
};

export const ActiveTaskMonitorScreen: React.FC<SharedProps> = ({ tasks, onNotice }) => {
  const activeTask = tasks.find(
    (t) => t.state === 'RUNNING' || t.state === 'PLANNING' || t.state === 'VERIFYING' || t.state === 'RECOVERING'
  );

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Active Task Queue &amp; Lifecycle Monitor ({tasks.length})</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await autoReplyOrchestrator.pauseAutomation();
                tasks.forEach((t) => {
                  if (t.state === 'RUNNING' || t.state === 'QUEUED') automationQueue.pauseTask(t.id);
                });
                onNotice('All active and queued tasks paused.', 'warn');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-amber-400/40 bg-amber-500/10 text-amber-200"
            >
              <Pause className="w-3 h-3" /> Pause All
            </button>
            <button
              type="button"
              disabled={!activeTask}
              onClick={() => {
                if (activeTask) {
                  automationQueue.cancelTask(activeTask.id);
                  onNotice(`Stopped task ${activeTask.id}.`, 'err');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-rose-400/40 bg-rose-500/10 text-rose-200 disabled:opacity-40"
            >
              <Square className="w-3 h-3" /> Stop Current
            </button>
            <button
              type="button"
              onClick={() => automationQueue.clearCompleted()}
              className="px-2.5 py-1 rounded text-[11px] border border-white/15 text-slate-300 hover:border-cyan-400/40"
            >
              Clear Finished
            </button>
          </div>
        </div>

        {tasks.length === 0 ? (
          <p className="text-xs text-slate-500">No tasks queued yet. Use Task Planner to schedule or run one.</p>
        ) : (
          <div className="space-y-2.5">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="p-3 rounded-xl border border-white/10 bg-[#050914]/75 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 truncate">{task.command}</p>
                    <p className="text-[10px] font-mono text-slate-500">
                      ID: {task.id} · App: {task.selectedApp} · Priority: {task.priority.toUpperCase()}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${stateBadgeClass(task.state)}`}>
                    {task.state}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono text-slate-400">
                  <span>Step: {task.currentStep}/{task.totalSteps || task.maxSteps}</span>
                  <span>Retries: {task.retryCount}</span>
                  <span>Verify: {task.verificationStatus}</span>
                  <span>{task.cancelled ? 'CANCELLED' : task.paused ? 'PAUSED' : 'ACTIVE'}</span>
                </div>

                {task.errorReason && <p className="text-[11px] text-rose-300">{task.errorReason}</p>}

                <div className="flex flex-wrap gap-2">
                  {task.state !== 'COMPLETED' && task.state !== 'FAILED' && task.state !== 'CANCELLED' && (
                    <>
                      {task.paused ? (
                        <button
                          type="button"
                          onClick={() => automationQueue.resumeTask(task.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        >
                          <Play className="w-3 h-3" /> Resume
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => automationQueue.pauseTask(task.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-amber-400/40 bg-amber-500/15 text-amber-200"
                        >
                          <Pause className="w-3 h-3" /> Pause
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => automationQueue.cancelTask(task.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-rose-400/40 bg-rose-500/15 text-rose-200"
                      >
                        <XCircle className="w-3 h-3" /> Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`${HUB_CARD} p-4`}>
        <AutomationMonitor />
      </div>
    </div>
  );
};

export const AutomationHistoryScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const [filter, setFilter] = useState<'all' | 'replied' | 'pending' | 'failed' | 'ignored'>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const rows = snap.history.filter((h) => !h.dismissed && (filter === 'all' || h.status === filter));

  return (
    <div className={`${HUB_CARD} p-4 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-400" />
          <span>Automation &amp; Reply History ({rows.length})</span>
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'replied', 'pending', 'failed', 'ignored'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-2.5 py-1 rounded text-[10px] font-mono border ${
                filter === st
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                  : 'border-white/10 text-slate-400'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] border border-rose-400/40 text-rose-300"
          >
            <Trash2 className="w-3 h-3" /> Clear
          </button>
        </div>
      </div>

      <p className="text-[10px] text-slate-500">
        Privacy-minimized log (retention: {snap.rules.retentionDays} days). Sensitive OTP/credential content is redacted before storage.
      </p>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-500">No entries match this filter.</p>
      ) : (
        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {rows.map((entry) => (
            <div key={entry.id} className="p-3 rounded-xl border border-white/10 bg-[#050914]/70 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-100">
                  {entry.appName} · {entry.sender}
                </span>
                <span className="text-[10px] font-mono text-cyan-300">
                  {entry.status.toUpperCase()}
                  {entry.safetyLevel && entry.safetyLevel !== 'safe' ? ` · ${entry.safetyLevel.toUpperCase()}` : ''}
                </span>
              </div>
              {entry.messagePreview && (
                <p className="text-slate-400 text-[11px]">Incoming: {entry.messagePreview}</p>
              )}
              {entry.replyDraft && (
                <p className="text-emerald-200 text-[11px] whitespace-pre-wrap">Reply: {entry.replyDraft}</p>
              )}
              <p className="text-[10px] text-slate-500">{entry.reason}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {entry.status === 'pending' && entry.replyDraft && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await autoReplyOrchestrator.approveAndSendEntry(entry);
                      onNotice(res.message, res.ok ? 'ok' : 'warn');
                    }}
                    className="px-2.5 py-1 rounded text-[10px] font-semibold border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  >
                    Approve &amp; Send
                  </button>
                )}
                {entry.retryEligible && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await autoReplyOrchestrator.retryEntry(entry);
                      onNotice(res.message, res.ok ? 'ok' : 'warn');
                    }}
                    className="px-2.5 py-1 rounded text-[10px] border border-cyan-400/40 text-cyan-200"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void autoReplyOrchestrator.openAppForEntry(entry)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] border border-white/15 text-slate-300"
                >
                  <ExternalLink className="w-3 h-3" /> Open App
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Delete All Automation History?"
        message="This permanently removes stored reply logs from local storage and your account database."
        confirmLabel="Delete History"
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await autoReplyOrchestrator.clearHistory();
          onNotice('Automation history deleted.', 'ok');
        }}
      />
    </div>
  );
};

export const ExecutionDiagnosticsScreen: React.FC<SharedProps> = ({ snap, tasks, onNotice }) => {
  const { messagingDiagnostics, nativeStatus, permissionStatus, quota, history } = snap;
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<DiagnosticTestResponse | null>(null);

  const lastOkReply = useMemo(() => history.find((h) => h.status === 'replied'), [history]);
  const lastFailReply = useMemo(() => history.find((h) => h.status === 'failed'), [history]);
  const expiredCount = useMemo(
    () => history.filter((h) => h.failureCategory === 'reply_action_expired').length,
    [history]
  );

  const runSelfTest = async () => {
    setTesting(true);
    try {
      const res = await autoReplyOrchestrator.runDiagnosticTest();
      setTestResult(res);
      onNotice(res.summary, res.ok ? 'ok' : 'warn');
    } finally {
      setTesting(false);
    }
  };

  const exportJson = () => {
    const content = automationQueue.exportDiagnostics();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-automation-diagnostics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotice('Diagnostics JSON exported (no secrets included).', 'ok');
  };

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Automation Diagnostics &amp; Self-Test</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={() => void runSelfTest()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-50 min-h-[36px]"
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? 'Testing...' : 'Test Automation'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await autoReplyOrchestrator.rebindNotificationListener();
                onNotice(res.message, res.ok ? 'ok' : 'warn');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 min-h-[36px]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Rebind Listener
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-violet-400/40 bg-violet-500/15 text-violet-200 min-h-[36px]"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          {[
            {
              label: 'Accessibility Service',
              val: permissionStatus?.accessibilityConnected ? 'CONNECTED' : 'OFF / WEB',
            },
            {
              label: 'Notification Listener',
              val: nativeStatus?.notificationListenerConnected ? 'BOUND' : 'DISCONNECTED',
            },
            {
              label: 'Foreground Service',
              val: nativeStatus?.running ? 'RUNNING' : 'STOPPED',
            },
            {
              label: 'AI Provider Health',
              val: quota.hasHealthyProvider ? 'HEALTHY' : 'CHECK KEYS',
            },
            {
              label: 'RemoteInput Status',
              val: messagingDiagnostics?.remoteInputStatus || 'Unchecked',
            },
            {
              label: 'Expired Reply Actions',
              val: String(expiredCount),
            },
            {
              label: 'Last Successful Reply',
              val: lastOkReply ? new Date(lastOkReply.timestamp).toLocaleTimeString() : 'None yet',
            },
            {
              label: 'Last Failed Reply',
              val: lastFailReply ? lastFailReply.failureCategory || 'failed' : 'None',
            },
          ].map((item) => (
            <div key={item.label} className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/70">
              <p className="text-[10px] text-slate-400">{item.label}</p>
              <p className="font-mono font-semibold text-cyan-200 mt-0.5 truncate">{item.val}</p>
            </div>
          ))}
        </div>

        {/* Real Non-Destructive Test Output */}
        {testResult && (
          <div className="p-3 rounded-xl border border-cyan-400/30 bg-[#050914]/85 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={`font-semibold ${testResult.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                {testResult.summary}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {new Date(testResult.testedAt).toLocaleTimeString()}
              </span>
            </div>
            <div className="space-y-1.5">
              {testResult.checks.map((ch) => (
                <div
                  key={ch.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px]"
                >
                  <div>
                    <span className="font-medium text-slate-100">{ch.label}</span>
                    <span className="text-slate-400 ml-2">{ch.detail}</span>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      ch.ok
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {ch.ok ? 'PASS' : 'FAIL'} · {ch.latencyMs}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {nativeStatus?.osRestrictionNote && (
          <p className="text-[11px] text-amber-200/90 border border-amber-400/25 bg-amber-500/10 rounded-lg p-2.5">
            {nativeStatus.osRestrictionNote}
          </p>
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-200">Recent Sanitized Counters &amp; Task Logs</p>
          <p className="text-[11px] font-mono text-slate-400">
            Detected: {messagingDiagnostics?.incomingCount ?? 0} · Sent: {messagingDiagnostics?.repliedCount ?? 0} · Failed: {messagingDiagnostics?.failedCount ?? 0} · Sensitive Blocked: {messagingDiagnostics?.sensitiveBlockedCount ?? 0} · Duplicates Skipped: {messagingDiagnostics?.duplicateSkippedCount ?? 0}
          </p>
          {messagingDiagnostics?.lastError && (
            <p className="text-[11px] text-rose-300 font-mono">
              Last Error Code ({messagingDiagnostics.lastFailureCategory || 'unknown'}): {messagingDiagnostics.lastError}
            </p>
          )}
          {tasks.slice(0, 3).map((t) => (
            <p key={t.id} className="text-[10px] font-mono text-slate-400 truncate">
              [{t.state}] {t.id}: {t.logs[t.logs.length - 1] || t.command}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SafetyCenterScreen: React.FC<SharedProps> = ({ snap, tasks, onNotice }) => {
  const { emergencyStopAll } = useFaiza();
  const { rules } = snap;
  const [confirmKill, setConfirmKill] = useState(false);
  const [confirmDeleteHistory, setConfirmDeleteHistory] = useState(false);
  const [testText, setTestText] = useState('Please send me 5000 taka urgently and share your NID number.');
  const [testResult, setTestResult] = useState<{
    safety: SafetyClassificationResult;
    detectedLanguage: AutoReplyLanguage;
  } | null>(null);

  const runClassifier = async () => {
    const res = await autoReplyOrchestrator.classifySafetyPreview({
      sender: 'Test Sender',
      messageText: testText,
    });
    setTestResult(res);
  };

  const activeTask = tasks.find((t) => t.state === 'RUNNING' || t.state === 'PLANNING');

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-4`}>
        <h3 className="text-sm font-semibold text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <span>Security, Privacy &amp; Emergency Controls</span>
        </h3>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmKill(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 min-h-[38px]"
          >
            <OctagonAlert className="w-4 h-4" /> Master Kill Switch
          </button>
          {rules.masterKillSwitch && (
            <button
              type="button"
              onClick={async () => {
                await autoReplyOrchestrator.releaseKillSwitch();
                onNotice('Kill Switch released.', 'ok');
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 min-h-[38px]"
            >
              Release Kill Switch
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await autoReplyOrchestrator.pauseAutomation();
              onNotice('All automation tasks paused.', 'warn');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-400/40 bg-amber-500/15 text-amber-200 min-h-[38px]"
          >
            <Pause className="w-3.5 h-3.5" /> Pause All Tasks
          </button>
          <button
            type="button"
            disabled={!activeTask}
            onClick={() => {
              if (activeTask) {
                automationQueue.cancelTask(activeTask.id);
                onNotice(`Stopped current task ${activeTask.id}.`, 'err');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-rose-400/40 bg-rose-500/10 text-rose-200 disabled:opacity-40 min-h-[38px]"
          >
            <Square className="w-3.5 h-3.5" /> Stop Current Task
          </button>
        </div>

        <label className="block space-y-1 text-xs max-w-sm">
          <span className="text-slate-400">Automation Approval Mode</span>
          <select
            value={rules.automationApprovalMode}
            onChange={(e) =>
              void autoReplyOrchestrator.updateRules({
                automationApprovalMode: e.target.value as AutomationApprovalMode,
              })
            }
            className={HUB_INPUT}
          >
            <option value="always_ask">Always Ask Before Actions</option>
            <option value="sensitive_only">Ask for Sensitive / Financial Actions (Recommended)</option>
            <option value="trusted_only">Allow Only Allowlisted Trusted Contacts</option>
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { key: 'ignoreOtpAndSecurity', label: 'OTP & Security Code Protection' },
            { key: 'financialProtectionEnabled', label: 'Financial / Banking Message Protection' },
            { key: 'sensitiveMessageApproval', label: 'Sensitive Message Approval' },
            { key: 'ignoreSpamAndSuspicious', label: 'Block Spam & Phishing Links' },
            { key: 'preventAutomatedLoops', label: 'Prevent Automated Reply Loops' },
            { key: 'preventDuplicateReplies', label: 'Prevent Duplicate Double Replies' },
            { key: 'ignoreGroupChats', label: 'Ignore Group Chats by Default' },
            { key: 'localEncryptionEnabled', label: 'Local Storage Protection (Obfuscated + Sandbox)' },
          ].map((item) => (
            <div key={item.key} className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
              <ToggleSwitch
                checked={Boolean(rules[item.key as keyof typeof rules])}
                label={item.label}
                onChange={(v) => void autoReplyOrchestrator.updateRules({ [item.key]: v })}
              />
            </div>
          ))}
        </div>

        <div className="p-3 rounded-xl border border-cyan-400/20 bg-cyan-500/5 text-[11px] text-slate-300 flex items-start gap-2">
          <Lock className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
          <p>
            <span className="font-semibold text-cyan-200">API Key &amp; Privacy Guarantee:</span> All AI API keys remain strictly server-side — zero credentials are stored in the browser, APK, or diagnostic exports. Local browser cache uses obfuscation (`fz1:`) alongside Android app-sandbox isolation.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">History retention (days):</span>
            <input
              type="number"
              min={1}
              max={90}
              value={rules.retentionDays}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ retentionDays: Number(e.target.value) || 7 })
              }
              className="w-16 px-2 py-1 rounded bg-[#050914] border border-white/15"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteHistory(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] border border-rose-400/40 text-rose-200"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Automation History
            </button>
            {rules.consentAccepted ? (
              <button
                type="button"
                onClick={async () => {
                  await autoReplyOrchestrator.revokeConsent();
                  onNotice('Consent revoked and agent stopped.', 'warn');
                }}
                className="px-3 py-1.5 rounded-lg text-[11px] border border-amber-400/40 text-amber-200"
              >
                Revoke Consent
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await autoReplyOrchestrator.grantConsent();
                  onNotice('Consent accepted.', 'ok');
                }}
                className="px-3 py-1.5 rounded-lg text-[11px] border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              >
                Grant Consent
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Safety Classifier Tester */}
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <h4 className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Test Safety Classification Engine (Payment / Legal / NID / OTP / Safe)</span>
        </h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            className={`flex-1 text-xs ${HUB_INPUT}`}
          />
          <button
            type="button"
            onClick={() => void runClassifier()}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 min-h-[38px]"
          >
            Classify Risk
          </button>
        </div>
        {testResult && (
          <div className="p-3 rounded-lg border border-white/15 bg-[#050914]/80 text-xs space-y-1">
            <p className="font-mono">
              Risk Level:{' '}
              <span
                className={
                  testResult.safety.level === 'blocked'
                    ? 'text-rose-400 font-bold'
                    : testResult.safety.level === 'high_risk'
                      ? 'text-amber-300 font-bold'
                      : testResult.safety.level === 'caution'
                        ? 'text-yellow-200'
                        : 'text-emerald-300'
                }
              >
                {testResult.safety.level.toUpperCase()}
              </span>{' '}
              · Language: <span className="text-cyan-300">{testResult.detectedLanguage}</span> · Approval:{' '}
              <span>{testResult.safety.requiresApproval ? 'YES' : 'NO'}</span>
            </p>
            {testResult.safety.reasons.length > 0 && (
              <p className="text-slate-300 text-[11px]">{testResult.safety.reasons.join(' ')}</p>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmKill}
        title="Engage Master Kill Switch?"
        message="This stops Universal Auto Reply and cancels all active device commands immediately."
        confirmLabel="Engage Kill Switch"
        onCancel={() => setConfirmKill(false)}
        onConfirm={async () => {
          setConfirmKill(false);
          await autoReplyOrchestrator.triggerKillSwitch();
          void emergencyStopAll('Emergency Stop from Safety Center');
          onNotice('Master Kill Switch engaged.', 'err');
        }}
      />

      <ConfirmDialog
        open={confirmDeleteHistory}
        title="Delete Automation History?"
        message="All stored reply logs will be permanently deleted from this device and your account database."
        confirmLabel="Delete All"
        onCancel={() => setConfirmDeleteHistory(false)}
        onConfirm={async () => {
          setConfirmDeleteHistory(false);
          await autoReplyOrchestrator.clearHistory();
          onNotice('Automation history deleted.', 'ok');
        }}
      />
    </div>
  );
};

export const AiProviderStatusScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { quota, rules, history } = snap;
  const ps = rules.providerSettings;

  const usageByProvider = useMemo(() => {
    const map: Record<string, number> = {};
    for (const h of history) {
      if (h.providerUsed) {
        map[h.providerUsed] = (map[h.providerUsed] || 0) + 1;
      }
    }
    return map;
  }, [history]);

  const updatePs = (patch: Partial<typeof ps>) => {
    void autoReplyOrchestrator.updateRules({
      providerSettings: { ...ps, ...patch },
    });
  };

  const moveInChain = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ps.fallbackChain.length) return;
    const next = [...ps.fallbackChain];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updatePs({
      fallbackChain: next,
      primaryProvider: next[0],
      secondaryProvider: next[1] || next[0],
    });
    onNotice(`Updated failover priority: ${next.slice(0, 3).join(' → ')}.`, 'ok');
  };

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>AI Provider Routing &amp; Failover Settings</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Zero API keys are ever exposed to the frontend, logs, or APK.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void autoReplyOrchestrator.refreshAll()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Health
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Primary Provider</span>
            <select
              value={ps.primaryProvider}
              onChange={(e) => updatePs({ primaryProvider: e.target.value as AutomationProviderId })}
              className={HUB_INPUT}
            >
              {VALID_AUTOMATION_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Secondary Provider</span>
            <select
              value={ps.secondaryProvider}
              onChange={(e) => updatePs({ secondaryProvider: e.target.value as AutomationProviderId })}
              className={HUB_INPUT}
            >
              {VALID_AUTOMATION_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Provider Timeout (ms)</span>
            <input
              type="number"
              min={3000}
              max={60000}
              value={ps.timeoutMs}
              onChange={(e) => updatePs({ timeoutMs: Number(e.target.value) || 18000 })}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Retry Attempts</span>
            <input
              type="number"
              min={0}
              max={5}
              value={ps.retryAttempts}
              onChange={(e) => updatePs({ retryAttempts: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
              className={HUB_INPUT}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Rate Limit Handling</span>
            <select
              value={ps.rateLimitHandling}
              onChange={(e) => updatePs({ rateLimitHandling: e.target.value as AutomationRateLimitHandling })}
              className={HUB_INPUT}
            >
              <option value="cooldown_failover">Cooldown &amp; Immediate Failover</option>
              <option value="backoff_retry">Exponential Backoff Retry</option>
              <option value="draft_fallback">Save Safe Draft</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Error Handling Policy</span>
            <select
              value={ps.errorHandling}
              onChange={(e) => updatePs({ errorHandling: e.target.value as AutomationErrorHandling })}
              className={HUB_INPUT}
            >
              <option value="fallback_then_draft">Try Fallback Chain, Then Save Draft</option>
              <option value="retry_then_fail">Retry Once, Then Report Failed</option>
              <option value="manual_review">Queue for Manual Review</option>
            </select>
          </label>
        </div>

        {/* Ordered Fallback Chain */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <p className="text-xs font-semibold text-slate-200">Ordered Fallback Chain</p>
          <div className="space-y-1.5">
            {ps.fallbackChain.map((prov, idx) => (
              <div
                key={prov}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-white/10 bg-[#050914]/70 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-cyan-300 w-5">#{idx + 1}</span>
                  <span className="font-semibold text-slate-100 uppercase">{prov}</span>
                  <span className="text-[10px] text-slate-400">
                    Used {usageByProvider[prov] || 0} time(s)
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveInChain(idx, -1)}
                    aria-label={`Move ${prov} up`}
                    className="p-1 rounded border border-white/10 text-slate-300 disabled:opacity-30 hover:border-cyan-400/50"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === ps.fallbackChain.length - 1}
                    onClick={() => moveInChain(idx, 1)}
                    aria-label={`Move ${prov} down`}
                    className="p-1 rounded border border-white/10 text-slate-300 disabled:opacity-30 hover:border-cyan-400/50"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Server Pool Health */}
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <p className="text-xs text-slate-300">{quota.summary}</p>
        {quota.activeProviders.length === 0 ? (
          <p className="text-xs text-slate-500">Sign in to inspect server-side AI provider health.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {quota.activeProviders.map((p) => (
              <div key={p.provider} className="p-3 rounded-xl border border-white/10 bg-[#050914]/75 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{p.label}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      p.enabled && (p.healthyKeys > 0 || p.hasEnvKey) ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {p.enabled ? (p.healthyKeys > 0 || p.hasEnvKey ? 'HEALTHY' : 'NO KEY') : 'DISABLED'}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-slate-400">
                  Healthy: {p.healthyKeys} · Cooldown: {p.rateLimitedOrCooldownKeys} · Invalid: {p.invalidKeys}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
