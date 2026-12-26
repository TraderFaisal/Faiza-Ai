import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  HelpCircle,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AppControlFeedbackEvent,
  PendingSensitiveConfirmation,
} from '../../types/appControl.ts';

interface AppControlHudProps {
  feedback: AppControlFeedbackEvent | null;
  pendingConfirm: PendingSensitiveConfirmation | null;
  onDismiss: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  onPickClarification: (commandText: string) => void;
}

const INTENT_LABELS: Record<string, string> = {
  navigate: 'NAVIGATE',
  navigate_back: 'BACK',
  navigate_forward: 'FORWARD',
  navigate_home: 'HOME',
  update_setting: 'SETTING',
  adjust_setting: 'ADJUST',
  switch_ai_provider: 'AI PROVIDER',
  open_modal: 'PANEL',
  sensitive_action: 'CONFIRM',
  clarify: 'CLARIFY',
};

export const AppControlHud: React.FC<AppControlHudProps> = ({
  feedback,
  pendingConfirm,
  onDismiss,
  onConfirm,
  onCancelConfirm,
  onPickClarification,
}) => {
  if (!feedback && !pendingConfirm) return null;

  const isConfirm = Boolean(pendingConfirm);
  const status = isConfirm ? 'confirm' : feedback?.status || 'success';

  const borderClass =
    status === 'error'
      ? 'border-rose-500/45 shadow-rose-950/30'
      : status === 'confirm'
        ? 'border-amber-400/50 shadow-amber-950/30'
        : status === 'clarify'
          ? 'border-[#B78CFF]/45 shadow-violet-950/30'
          : 'border-[#77DDF7]/45 shadow-cyan-950/30';

  const Icon =
    status === 'executing'
      ? Loader2
      : status === 'error'
        ? AlertTriangle
        : status === 'confirm'
          ? ShieldAlert
          : status === 'clarify'
            ? HelpCircle
            : status === 'success'
              ? CheckCircle2
              : Compass;

  const iconColor =
    status === 'error'
      ? 'text-rose-400'
      : status === 'confirm'
        ? 'text-amber-300'
        : status === 'clarify'
          ? 'text-[#B78CFF]'
          : 'text-[#77DDF7]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 right-3 sm:right-5 z-[60] max-w-sm w-[calc(100vw-1.5rem)] pointer-events-auto"
    >
      <div
        className={`rounded-2xl border bg-[#090D18]/92 backdrop-blur-xl p-3.5 shadow-2xl space-y-2.5 text-[#EAF0FA] ${borderClass}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
              <Icon
                className={`w-4 h-4 ${iconColor} ${status === 'executing' ? 'animate-spin' : ''}`}
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-1.5 py-0.5 rounded bg-white/10 text-[#77DDF7]">
                  {INTENT_LABELS[pendingConfirm ? 'sensitive_action' : feedback?.intent || 'navigate'] ||
                    'ACTION'}
                </span>
                {(pendingConfirm?.title || feedback?.targetLabel) && (
                  <span className="text-[11px] font-semibold text-white truncate max-w-[190px]">
                    {pendingConfirm?.title || feedback?.targetLabel}
                  </span>
                )}
              </div>
              {feedback?.rawText && !pendingConfirm && (
                <p className="text-[11px] text-[#8E9BB2] truncate">
                  &ldquo;{feedback.rawText}&rdquo;
                </p>
              )}
              <p className="text-xs text-[#DCE6F7] leading-relaxed">
                {pendingConfirm?.description || feedback?.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={isConfirm ? onCancelConfirm : onDismiss}
            aria-label="Dismiss command notification"
            className="p-1 rounded-lg text-[#8E9BB2] hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {pendingConfirm && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancelConfirm}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-white/15 bg-white/5 hover:bg-white/10 text-[#CBD5EA]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-[#070911] hover:bg-amber-300"
            >
              Confirm
            </button>
          </div>
        )}

        {!pendingConfirm &&
          feedback?.status === 'clarify' &&
          feedback.clarificationOptions &&
          feedback.clarificationOptions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {feedback.clarificationOptions.map((opt) => (
                <button
                  key={opt.commandText}
                  type="button"
                  onClick={() => onPickClarification(opt.commandText)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[#77DDF7]/35 bg-[#77DDF7]/10 hover:bg-[#77DDF7]/20 text-[#EAF0FA]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
      </div>
    </div>
  );
};
