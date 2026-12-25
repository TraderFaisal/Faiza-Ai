import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Eye, Trash2, XCircle } from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import { taskExecutor } from '../../services/automation/TaskExecutor.ts';
import type {
  AgentTaskSession,
  AutomationErrorEntry,
  AutomationHistoryEntry,
  ScreenSnapshot,
} from '../../services/automation/types.ts';

export const AutomationMonitor: React.FC = () => {
  const [session, setSession] = useState<AgentTaskSession | null>(() => taskExecutor.getSession());
  const [history, setHistory] = useState<AutomationHistoryEntry[]>(() => taskExecutor.getHistory());
  const [errors, setErrors] = useState<AutomationErrorEntry[]>(() => taskExecutor.getErrors());
  const [snapshot, setSnapshot] = useState<ScreenSnapshot | null>(null);
  const [readingScreen, setReadingScreen] = useState(false);

  useEffect(() => {
    const unsubSession = taskExecutor.subscribe(setSession);
    const unsubLogs = taskExecutor.subscribeLogs(() => {
      setHistory(taskExecutor.getHistory());
      setErrors(taskExecutor.getErrors());
    });
    return () => {
      unsubSession();
      unsubLogs();
    };
  }, []);

  const handleInspectScreen = async () => {
    setReadingScreen(true);
    try {
      const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      setSnapshot(snap);
    } finally {
      setReadingScreen(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#77DDF7]" />
            <span>Live Automation Monitor &amp; Execution Audit</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
            Inspect active task steps, visible Android Accessibility nodes, execution history, and verified failure diagnostics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={readingScreen}
            onClick={() => void handleInspectScreen()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#77DDF7]/40 bg-[#77DDF7]/10 text-[#77DDF7] text-xs font-medium"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{readingScreen ? 'Reading...' : 'Read Screen Nodes'}</span>
          </button>
          <button
            type="button"
            onClick={() => taskExecutor.clearLogs()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      {session && (
        <div className="p-4 rounded-xl border border-[#77DDF7]/35 bg-[#77DDF7]/5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">{session.taskTitle}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[#77DDF7]">{session.state}</span>
              {!['COMPLETED', 'FAILED', 'CANCELLED', 'IDLE'].includes(session.state) && (
                <button
                  type="button"
                  onClick={() => void taskExecutor.stopTask('Stopped from Live Monitor')}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold hover:bg-rose-500"
                >
                  Stop Agent
                </button>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#9AA8C7]">{session.statusText}</p>
          {session.steps.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-white/10">
              {session.steps.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-start justify-between gap-2 text-[11px] font-mono"
                >
                  <span className="text-slate-700 dark:text-[#C9D6EE] truncate">
                    {idx + 1}. {st.label}
                  </span>
                  <span
                    className={`shrink-0 ${
                      st.status === 'VERIFIED'
                        ? 'text-emerald-400'
                        : st.status === 'FAILED'
                          ? 'text-rose-400'
                          : st.status === 'RUNNING'
                            ? 'text-[#77DDF7]'
                            : 'text-slate-400'
                    }`}
                  >
                    {st.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {snapshot && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">
              Visible Nodes: {snapshot.appName || snapshot.packageName || 'Screen'}
            </span>
            <span className="font-mono text-[11px] text-[#77DDF7]">{snapshot.elementCount} nodes</span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] font-mono">
            {snapshot.elements.slice(0, 18).map((el, i) => (
              <div key={`${el.nodePath}_${i}`} className="truncate text-slate-600 dark:text-[#9AA8C7]">
                [{el.nodePath}] {el.text || el.contentDescription || el.viewId || el.className}
                {el.editable ? ' [editable]' : el.clickable ? ' [clickable]' : ''}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2">
          <h4 className="text-xs font-semibold">Recent Task History ({history.length})</h4>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">No automation tasks executed yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate flex items-center gap-1.5">
                      {item.state === 'COMPLETED' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="truncate">{item.taskTitle}</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{item.state}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                    {item.statusText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2">
          <h4 className="text-xs font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Error &amp; Rejection Log ({errors.length})</span>
          </h4>
          {errors.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">No automation failures logged.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {errors.map((err) => (
                <div
                  key={err.id}
                  className="p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/5 text-xs space-y-1"
                >
                  <div className="font-medium text-rose-300 truncate">{err.command}</div>
                  <p className="text-[11px] text-rose-200/80">{err.error}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
