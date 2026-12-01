import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquare,
  OctagonAlert,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { AutomationPermissionManager } from '../../services/automation/AutomationPermissionManager.ts';
import type {
  AgentLifecycleState,
  AgentTaskSession,
  ContactCandidate,
} from '../../services/automation/types.ts';

interface FaizaAutomationPanelProps {
  session: AgentTaskSession | null;
  onStop: () => void;
  onDismiss: () => void;
  onConfirmSend: (editedMessage?: string) => void;
  onCancelConfirmation: () => void;
  onSelectContact: (contact: ContactCandidate) => void;
  onRetryPermission: () => void;
}

const ACTIVE_STATES: AgentLifecycleState[] = [
  'UNDERSTANDING',
  'PLANNING',
  'WAITING_FOR_PERMISSION',
  'WAITING_FOR_CONFIRMATION',
  'EXECUTING',
  'VERIFYING',
];

function getStateAccent(state: AgentLifecycleState): string {
  switch (state) {
    case 'COMPLETED':
      return 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10';
    case 'WAITING_FOR_CONFIRMATION':
    case 'WAITING_FOR_PERMISSION':
      return 'text-amber-300 border-amber-400/40 bg-amber-500/10';
    case 'FAILED':
    case 'CANCELLED':
      return 'text-rose-300 border-rose-400/35 bg-rose-500/10';
    default:
      return 'text-[#67DFFF] border-[#67DFFF]/35 bg-[#67DFFF]/10';
  }
}

export const FaizaAutomationPanel: React.FC<FaizaAutomationPanelProps> = ({
  session,
  onStop,
  onDismiss,
  onConfirmSend,
  onCancelConfirmation,
  onSelectContact,
  onRetryPermission,
}) => {
  const [editedMessage, setEditedMessage] = useState('');
  const [permBusy, setPermBusy] = useState(false);

  useEffect(() => {
    if (session?.pendingConfirmation?.kind === 'send_message') {
      setEditedMessage(session.pendingConfirmation.messageText);
    }
  }, [session?.id, session?.pendingConfirmation]);

  if (!session || session.state === 'IDLE') return null;

  const isActive = ACTIVE_STATES.includes(session.state);
  const pending = session.pendingConfirmation;

  const handleOpenOrRequestPerm = async () => {
    if (!pending || pending.kind !== 'grant_permission') return;
    setPermBusy(true);
    try {
      await AutomationPermissionManager.ensurePermission(pending.permission);
      onRetryPermission();
    } finally {
      setPermBusy(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="FAIZA Device Agent"
      className="w-full max-w-lg mx-auto rounded-2xl border border-[#67DFFF]/35 bg-[#0A0D16]/95 backdrop-blur-xl shadow-[0_14px_45px_rgba(0,0,0,0.65)] text-[#F4F6FF] overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#101421]/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#67DFFF]/15 border border-[#67DFFF]/40 flex items-center justify-center shrink-0">
            {isActive ? (
              <Loader2 className="w-4 h-4 text-[#67DFFF] animate-spin" />
            ) : (
              <Bot className="w-4 h-4 text-[#67DFFF]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#67DFFF]">
                FAIZA DEVICE AGENT
              </span>
              <span className="text-[11px] text-[#A2A8BC] truncate">· {session.targetApp}</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold truncate">{session.taskTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-mono text-[10px] font-semibold px-2 py-1 rounded border ${getStateAccent(
              session.state
            )}`}
          >
            {session.state.replace(/_/g, ' ')}
          </span>
          {isActive ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close agent panel"
              className="p-1.5 rounded-lg text-[#A2A8BC] hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Status & Step Timeline */}
      <div className="p-4 space-y-3">
        <p className="text-xs sm:text-sm text-[#D7E2F7] leading-relaxed">{session.statusText}</p>

        {session.steps.length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {session.steps.map((step, idx) => (
              <div
                key={step.id}
                className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#070810]/70 flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {step.status === 'VERIFIED' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : step.status === 'RUNNING' ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#67DFFF] animate-spin shrink-0" />
                  ) : step.status === 'FAILED' || step.status === 'CANCELLED' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-white/25 text-[9px] font-mono flex items-center justify-center text-[#A2A8BC] shrink-0">
                      {idx + 1}
                    </span>
                  )}
                  <span className="truncate text-[#EAF0FA]">{step.label}</span>
                </div>
                {step.verificationNote && (
                  <span className="text-[10px] font-mono text-[#8E9BB2] truncate max-w-[140px]">
                    {step.verificationNote}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pending Confirmation: WhatsApp / Sensitive Message */}
        {pending?.kind === 'send_message' && (
          <div className="p-3.5 rounded-xl border border-amber-400/45 bg-amber-500/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Confirm Before Sending</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#070810]/80 p-2.5 rounded-lg border border-white/10">
              <div>
                <span className="block text-[10px] font-mono uppercase text-[#8E9BB2]">App</span>
                <span className="font-semibold text-[#67DFFF]">{pending.app}</span>
              </div>
              <div>
                <span className="block text-[10px] font-mono uppercase text-[#8E9BB2]">
                  Recipient
                </span>
                <span className="font-semibold text-white truncate block">
                  {pending.recipientName}
                </span>
                {pending.recipientPhone && (
                  <span className="text-[10px] text-[#8E9BB2] font-mono">
                    {pending.recipientPhone}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="faiza-agent-msg-edit"
                className="block text-[10px] font-mono uppercase text-[#A2A8BC]"
              >
                Message (editable before sending)
              </label>
              <textarea
                id="faiza-agent-msg-edit"
                rows={2}
                value={editedMessage}
                onChange={(e) => setEditedMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs sm:text-sm bg-[#070810] border border-white/15 text-white focus:outline-none focus:border-[#67DFFF]"
              />
            </div>

            <p className="text-[11px] text-amber-100/80 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Tap Confirm &amp; Send, or say &ldquo;Yes, send it&rdquo; / &ldquo;হ্যাঁ পাঠাও&rdquo;.</span>
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelConfirmation}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-[#EAF0FA] hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmSend(editedMessage)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Confirm &amp; Send</span>
              </button>
            </div>
          </div>
        )}

        {/* Pending Confirmation: Ambiguous Contact Picker */}
        {pending?.kind === 'choose_contact' && (
          <div className="p-3.5 rounded-xl border border-[#67DFFF]/40 bg-[#101421] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#67DFFF]">
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>Select Exact Contact ({pending.candidates.length} matches)</span>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {pending.candidates.map((c) => (
                <button
                  key={`${c.id}-${c.normalizedPhone}`}
                  type="button"
                  onClick={() => onSelectContact(c)}
                  className="w-full px-3 py-2 rounded-lg border border-white/10 bg-[#070810] hover:border-[#67DFFF]/60 flex items-center justify-between gap-2 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{c.displayName}</p>
                    <p className="text-[11px] font-mono text-[#8E9BB2] flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      <span>{c.phoneNumber}</span>
                    </p>
                  </div>
                  {c.hasWhatsApp && (
                    <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                      WhatsApp
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onCancelConfirmation}
                className="px-3 py-1.5 rounded-lg text-xs border border-white/15 text-[#A2A8BC] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Pending Permission Request */}
        {pending?.kind === 'grant_permission' && (
          <div className="p-3.5 rounded-xl border border-amber-400/40 bg-amber-500/10 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{pending.title}</span>
            </div>
            <p className="text-xs text-amber-100/90 leading-relaxed">{pending.explanation}</p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelConfirmation}
                className="px-3 py-1.5 rounded-lg text-xs border border-white/15 text-[#EAF0FA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onRetryPermission}
                className="px-3 py-1.5 rounded-lg text-xs border border-[#67DFFF]/45 text-[#67DFFF]"
              >
                Retry Check
              </button>
              <button
                type="button"
                disabled={permBusy}
                onClick={() => void handleOpenOrRequestPerm()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-[#070810] disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{permBusy ? 'Opening...' : pending.buttonLabel}</span>
              </button>
            </div>
          </div>
        )}

        {/* Pending Generic Sensitive Confirmation */}
        {pending?.kind === 'generic_action' && (
          <div className="p-3.5 rounded-xl border border-amber-400/40 bg-amber-500/10 space-y-2.5">
            <p className="text-xs font-semibold text-amber-200">{pending.title}</p>
            <p className="text-xs text-amber-100/90">{pending.description}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancelConfirmation}
                className="px-3 py-1.5 rounded-lg text-xs border border-white/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmSend()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-[#070810]"
              >
                Confirm &amp; Continue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
