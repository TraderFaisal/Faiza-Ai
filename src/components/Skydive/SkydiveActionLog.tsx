import React from 'react';
import {
  CheckCircle2,
  OctagonX,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Square,
} from 'lucide-react';
import type { SkydiveActionLogEntry, SkydiveTask } from '../../types/skydive.ts';

interface SkydiveActionLogProps {
  task: SkydiveTask | null;
  onControl: (action: 'pause' | 'resume' | 'stop' | 'emergency_stop') => void;
  onConfirm: (approved: boolean) => void;
}

function verdictBadge(entry: SkydiveActionLogEntry) {
  if (entry.verdict.action === 'deny' || entry.status === 'denied') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35">
        <ShieldX className="w-3 h-3" /> Blocked
      </span>
    );
  }
  if (entry.verdict.action === 'confirm') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35">
        <ShieldAlert className="w-3 h-3" />
        {entry.verdict.dryRunLabel === 'would ask' ? 'Would Ask' : 'Confirm'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
      <ShieldCheck className="w-3 h-3" />
      {entry.status === 'simulated' ? 'Dry-Run' : 'Allow'}
    </span>
  );
}

export const SkydiveActionLog: React.FC<SkydiveActionLogProps> = ({
  task,
  onControl,
  onConfirm,
}) => {
  const isRunning =
    task && (task.state === 'THINKING' || task.state === 'EXECUTING' || task.state === 'WAITING_CONFIRMATION');
  const isPaused = task?.state === 'PAUSED';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 flex flex-col min-h-[280px]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <div>
          <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
            Live Action Log & Safety Gate
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {task ? task.progressText : 'Give FAIZA SKYDIVE a command to see validated Open Skydive steps.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {isRunning && !isPaused && (
            <button
              type="button"
              onClick={() => onControl('pause')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-amber-500/40 text-amber-200 hover:bg-amber-500/15"
            >
              <Pause className="w-3 h-3" /> Pause
            </button>
          )}
          {isPaused && (
            <button
              type="button"
              onClick={() => onControl('resume')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15"
            >
              <Play className="w-3 h-3" /> Resume
            </button>
          )}
          {(isRunning || isPaused) && (
            <button
              type="button"
              onClick={() => onControl('stop')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-slate-600 text-slate-200 hover:bg-slate-800"
            >
              <Square className="w-3 h-3" /> Stop
            </button>
          )}
          <button
            type="button"
            onClick={() => onControl('emergency_stop')}
            title="Shortcut: Press Esc twice"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-rose-500/20 border border-rose-500/50 text-rose-200 hover:bg-rose-500/35"
          >
            <OctagonX className="w-3.5 h-3.5" /> E-Stop (Esc×2)
          </button>
        </div>
      </div>

      {/* Inline sensitive-action confirmation prompt */}
      {task?.pendingConfirmation && (
        <div className="my-3 p-3 rounded-lg border border-amber-400/50 bg-amber-950/35 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Approval required before running step {task.pendingConfirmation.stepIndex}
              </div>
              <p className="text-xs text-white mt-1">{task.pendingConfirmation.description}</p>
              <p className="text-[11px] text-amber-200/80 mt-0.5">{task.pendingConfirmation.reason}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onConfirm(true)}
              className="px-3 py-1.5 rounded text-xs font-medium bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 hover:bg-emerald-500/35"
            >
              Approve Step
            </button>
            <button
              type="button"
              onClick={() => onConfirm(false)}
              className="px-3 py-1.5 rounded text-xs font-medium bg-rose-500/20 border border-rose-400/40 text-rose-100 hover:bg-rose-500/35"
            >
              Deny
            </button>
          </div>
        </div>
      )}

      {task?.error && (
        <div className="mt-3 p-3 rounded-lg border border-rose-500/35 bg-rose-950/30 text-xs text-rose-200">
          {task.error}
        </div>
      )}

      {task?.summary && task.state === 'COMPLETED' && (
        <div className="mt-3 p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/25 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{task.summary}</span>
        </div>
      )}

      <div className="mt-3 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] space-y-2 max-h-[340px] pr-1">
        {!task || task.steps.length === 0 ? (
          <div className="text-xs text-slate-500 py-8 text-center">
            No action steps logged yet. Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">Esc</kbd> twice anytime for emergency stop.
          </div>
        ) : (
          task.steps.map((step) => (
            <div
              key={step.id}
              className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono text-slate-500">#{step.stepIndex}</span>
                  <span className="text-xs text-white truncate">{step.description}</span>
                </div>
                {verdictBadge(step)}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                <code className="truncate text-cyan-300/85">{step.command}</code>
                <span>{step.status}</span>
              </div>
              {step.output && (
                <p className="text-[11px] text-slate-400">{step.output}</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
