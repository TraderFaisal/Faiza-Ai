import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  Download,
  ExternalLink,
  History,
  ListTodo,
  OctagonAlert,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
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
import type { AutoReplyLanguage, SafetyClassificationResult } from '../../../types/autoReply.ts';
import type { HubScreenId } from './HubScreensPrimary.tsx';

interface SharedProps {
  snap: AutoReplySnapshot;
  tasks: AutomationQueueTask[];
  onNavigate: (screen: HubScreenId) => void;
  onNotice: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

const CARD =
  'rounded-2xl border border-cyan-400/20 bg-[#0A1020]/75 backdrop-blur-md shadow-[0_0_24px_rgba(34,211,238,0.06)]';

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
  const [command, setCommand] = useState('');
  const [selectedApp, setSelectedApp] = useState('Auto-detect');
  const [priority, setPriority] = useState<QueueTaskPriority>('normal');
  const [maxSteps, setMaxSteps] = useState(snap.rules.maxTaskSteps || 25);
  const [runningNow, setRunningNow] = useState(false);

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
      await autoReplyOrchestrator.updateRules({ maxTaskSteps: maxSteps });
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
      <div className={`${CARD} p-4 space-y-3`}>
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
          className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#050914] border border-white/15 text-slate-100"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Target App</span>
            <select
              value={selectedApp}
              onChange={(e) => setSelectedApp(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
            >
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
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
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
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!command.trim() || runningNow}
            onClick={() => void runImmediately()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningNow ? 'Starting...' : 'Plan & Execute'}</span>
          </button>
          <button
            type="button"
            disabled={!command.trim()}
            onClick={enqueueTask}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 disabled:opacity-45"
          >
            Add to Priority Queue
          </button>
        </div>
      </div>
    </div>
  );
};

export const ActiveTaskMonitorScreen: React.FC<SharedProps> = ({ tasks }) => {
  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Active Task Queue &amp; Lifecycle Monitor ({tasks.length})</span>
          </h3>
          <button
            type="button"
            onClick={() => automationQueue.clearCompleted()}
            className="px-2.5 py-1 rounded text-[11px] border border-white/15 text-slate-300 hover:border-cyan-400/40"
          >
            Clear Finished
          </button>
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

                {task.errorReason && (
                  <p className="text-[11px] text-rose-300">{task.errorReason}</p>
                )}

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

      <div className={`${CARD} p-4`}>
        <AutomationMonitor />
      </div>
    </div>
  );
};

export const AutomationHistoryScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const [filter, setFilter] = useState<'all' | 'replied' | 'pending' | 'failed' | 'ignored'>('all');
  const rows = snap.history.filter((h) => !h.dismissed && (filter === 'all' || h.status === filter));

  return (
    <div className={`${CARD} p-4 space-y-3`}>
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
            onClick={async () => {
              await autoReplyOrchestrator.clearHistory();
              onNotice('History cleared.', 'ok');
            }}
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
    </div>
  );
};

export const ExecutionDiagnosticsScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { messagingDiagnostics, nativeStatus } = snap;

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
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Execution Diagnostics</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await autoReplyOrchestrator.rebindNotificationListener();
                onNotice(res.message, res.ok ? 'ok' : 'warn');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Rebind Listener
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-violet-400/40 bg-violet-500/15 text-violet-200"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {[
            { label: 'Service Running', val: nativeStatus?.running ? 'YES' : 'NO' },
            { label: 'Listener Bound', val: nativeStatus?.notificationListenerConnected ? 'YES' : 'NO' },
            { label: 'Battery Exempt', val: nativeStatus?.batteryOptimizationIgnored ? 'YES' : 'NO' },
            { label: 'RemoteInput', val: messagingDiagnostics?.remoteInputStatus || 'Unknown' },
          ].map((item) => (
            <div key={item.label} className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/70">
              <p className="text-[10px] text-slate-400">{item.label}</p>
              <p className="font-mono font-semibold text-cyan-200 mt-0.5">{item.val}</p>
            </div>
          ))}
        </div>

        {nativeStatus?.osRestrictionNote && (
          <p className="text-[11px] text-amber-200/90 border border-amber-400/25 bg-amber-500/10 rounded-lg p-2.5">
            {nativeStatus.osRestrictionNote}
          </p>
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-200">Recent Sanitized Diagnostic Counters</p>
          <p className="text-[11px] font-mono text-slate-400">
            Detected: {messagingDiagnostics?.incomingCount ?? 0} · Sent: {messagingDiagnostics?.repliedCount ?? 0} · Failed: {messagingDiagnostics?.failedCount ?? 0} · Sensitive Blocked: {messagingDiagnostics?.sensitiveBlockedCount ?? 0} · Duplicates Skipped: {messagingDiagnostics?.duplicateSkippedCount ?? 0}
          </p>
          {messagingDiagnostics?.lastError && (
            <p className="text-[11px] text-rose-300 font-mono">
              Last Error ({messagingDiagnostics.lastFailureCategory || 'unknown'}): {messagingDiagnostics.lastError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export const SafetyCenterScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { emergencyStopAll } = useFaiza();
  const { rules } = snap;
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

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4 space-y-3`}>
        <h3 className="text-sm font-semibold text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <span>Smart Safety Center &amp; Emergency Controls</span>
        </h3>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await autoReplyOrchestrator.triggerKillSwitch();
              onNotice('Master Kill Switch engaged. All automation stopped.', 'err');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500"
          >
            <OctagonAlert className="w-4 h-4" /> Engage Master Kill Switch
          </button>
          {rules.masterKillSwitch && (
            <button
              type="button"
              onClick={async () => {
                await autoReplyOrchestrator.releaseKillSwitch();
                onNotice('Kill Switch released.', 'ok');
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
            >
              Release Kill Switch
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              automationQueue.cancelAllActive('Emergency Stop triggered.');
              void emergencyStopAll('Emergency Stop from Safety Center');
              onNotice('Emergency Stop executed across native & JS bridges.', 'err');
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-400/40 bg-amber-500/15 text-amber-200"
          >
            Emergency Stop All
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            { key: 'ignoreOtpAndSecurity', label: 'Block OTP / Passwords / Banking Alerts' },
            { key: 'ignoreSpamAndSuspicious', label: 'Block Spam & Phishing Links' },
            { key: 'preventAutomatedLoops', label: 'Prevent Automated Reply Loops' },
            { key: 'preventDuplicateReplies', label: 'Prevent Duplicate Double Replies' },
            { key: 'ignoreGroupChats', label: 'Ignore Group Chats by Default' },
            { key: 'manualApprovalMode', label: 'Require Manual Approval Before Sending' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-white/10 bg-[#050914]/65 cursor-pointer"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(rules[item.key as keyof typeof rules])}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({ [item.key]: e.target.checked })
                }
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Retention days:</span>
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
          <div className="flex gap-2">
            {rules.consentAccepted ? (
              <button
                type="button"
                onClick={async () => {
                  await autoReplyOrchestrator.revokeConsent();
                  onNotice('Consent revoked and agent stopped.', 'warn');
                }}
                className="px-3 py-1.5 rounded-lg text-[11px] border border-rose-400/40 text-rose-200"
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
      <div className={`${CARD} p-4 space-y-3`}>
        <h4 className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Test Safety Classification Engine (Payment / Legal / NID / OTP / Safe)</span>
        </h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-xs bg-[#050914] border border-white/15 text-slate-100"
          />
          <button
            type="button"
            onClick={() => void runClassifier()}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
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
              · Language: <span className="text-cyan-300">{testResult.detectedLanguage}</span> · Approval Required:{' '}
              <span>{testResult.safety.requiresApproval ? 'YES' : 'NO'}</span>
            </p>
            {testResult.safety.reasons.length > 0 && (
              <p className="text-slate-300 text-[11px]">{testResult.safety.reasons.join(' ')}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const AiProviderStatusScreen: React.FC<SharedProps> = ({ snap }) => {
  const { quota } = snap;

  return (
    <div className={`${CARD} p-4 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-400" />
          <span>AI Provider Status &amp; Failover Pool</span>
        </h3>
        <button
          type="button"
          onClick={() => void autoReplyOrchestrator.refreshAll()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
        </button>
      </div>
      <p className="text-xs text-slate-300">{quota.summary}</p>
      <p className="text-[10px] text-slate-500">
        API keys remain strictly server-side — zero credentials are ever exposed to the browser or APK.
      </p>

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
                    p.enabled && (p.healthyKeys > 0 || p.hasEnvKey)
                      ? 'text-emerald-300'
                      : 'text-amber-300'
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
  );
};
