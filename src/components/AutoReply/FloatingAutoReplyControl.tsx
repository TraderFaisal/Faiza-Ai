import React, { useEffect, useState } from 'react';
import { Bot, OctagonAlert, X } from 'lucide-react';
import {
  autoReplyOrchestrator,
  type AutoReplySnapshot,
} from '../../services/autoReply/autoReplyOrchestrator.ts';

/**
 * Floating FAIZA Auto Reply control — strictly rendered ONLY while the
 * Universal Auto Reply Agent is actively enabled and Kill Switch is off.
 */
export const FloatingAutoReplyControl: React.FC = () => {
  const [snap, setSnap] = useState<AutoReplySnapshot>(() => autoReplyOrchestrator.getSnapshot());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    return autoReplyOrchestrator.subscribe(setSnap);
  }, []);

  const isVisible = snap.rules.masterEnabled && !snap.rules.masterKillSwitch;
  if (!isVisible) return null;

  const pendingCount = snap.history.filter((e) => !e.dismissed && e.status === 'pending').length;

  const openDashboard = () => {
    window.dispatchEvent(new CustomEvent('faiza:open-auto-reply'));
    setExpanded(false);
  };

  return (
    <div className="fixed bottom-[max(5.2rem,env(safe-area-inset-bottom))] left-3 z-40 flex flex-col items-start gap-2">
      {expanded && (
        <div className="w-60 p-3 rounded-xl bg-[#0D070A]/95 border border-red-500/45 shadow-[0_0_24px_rgba(220,38,38,0.28)] space-y-2.5 text-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">FAIZA Auto Reply</span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-slate-400 hover:text-white"
              aria-label="Collapse floating control"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-[11px] text-slate-300 flex items-center justify-between">
            <span>Status</span>
            <span className="text-emerald-300 font-semibold">
              {snap.processing ? 'Processing…' : 'Monitoring'}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 flex items-center justify-between">
            <span>Pending Drafts</span>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">{pendingCount}</span>
          </div>
          <div className="flex flex-col gap-1.5 pt-1">
            <button
              type="button"
              onClick={openDashboard}
              className="min-h-[38px] w-full rounded-lg bg-red-600/85 hover:bg-red-500 text-xs font-semibold text-white"
            >
              Open Auto Reply
            </button>
            <button
              type="button"
              onClick={() => void autoReplyOrchestrator.triggerKillSwitch()}
              className="min-h-[38px] w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/60 text-xs font-semibold text-rose-200 hover:bg-rose-900/70"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>Stop / Kill Switch</span>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="h-12 px-3.5 rounded-full bg-[#0D070A] border border-red-500/60 shadow-[0_0_20px_rgba(220,38,38,0.35)] text-white inline-flex items-center gap-2 text-xs font-semibold hover:bg-red-950/60"
        aria-label="Toggle FAIZA Auto Reply control"
      >
        <Bot className={`w-4 h-4 text-red-400 ${snap.processing ? 'animate-pulse' : ''}`} />
        <span>Auto Reply</span>
        {pendingCount > 0 && (
          <span className="font-mono tabular-nums text-[11px] text-amber-300">({pendingCount})</span>
        )}
      </button>
    </div>
  );
};
