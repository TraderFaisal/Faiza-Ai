import React from 'react';
import { ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import type { AppCompatibilityLabel } from '../../../types/autoReply.ts';

export const HUB_CARD =
  'rounded-2xl border border-cyan-400/20 bg-[#0A1020]/75 backdrop-blur-md shadow-[0_0_24px_rgba(34,211,238,0.06)]';

export const HUB_INPUT =
  'w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 transition-colors';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  accent?: 'cyan' | 'violet' | 'emerald' | 'rose' | 'amber';
}

const ACCENT_TRACK: Record<NonNullable<ToggleSwitchProps['accent']>, string> = {
  cyan: 'bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.45)]',
  violet: 'bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.45)]',
  emerald: 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.45)]',
  rose: 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.45)]',
  amber: 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.45)]',
};

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  accent = 'cyan',
}) => {
  return (
    <div className="flex items-center justify-between gap-3">
      {(label || description) && (
        <div className="min-w-0">
          {label && <p className="text-xs font-medium text-slate-100 truncate">{label}</p>}
          {description && <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{description}</p>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || 'Toggle setting'}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 disabled:opacity-45 disabled:cursor-not-allowed ${
          checked
            ? `border-white/25 ${ACCENT_TRACK[accent]}`
            : 'border-white/15 bg-slate-800/90'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};

export const CompatBadge: React.FC<{ label: AppCompatibilityLabel }> = ({ label }) => {
  const styles: Record<AppCompatibilityLabel, string> = {
    'FULL SUPPORT': 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
    'PARTIAL SUPPORT': 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
    'LIMITED SUPPORT': 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    'PERMISSION REQUIRED': 'border-violet-400/50 bg-violet-500/15 text-violet-200',
    UNSUPPORTED: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
  };
  return (
    <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold whitespace-nowrap ${styles[label]}`}>
      {label}
    </span>
  );
};

interface CollapsibleCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  title,
  subtitle,
  icon,
  badge,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className={`${HUB_CARD} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="min-w-0 flex items-center gap-2.5">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-100">{title}</span>
              {badge}
            </div>
            {subtitle && <p className="text-[11px] text-slate-400 mt-0.5 truncate">{subtitle}</p>}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0 text-cyan-300" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
        )}
      </button>
      {open && <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3">{children}</div>}
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warn';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0A1020] p-5 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl border shrink-0 ${
              tone === 'danger'
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 id="hub-confirm-title" className="text-sm font-semibold text-slate-100">
              {title}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold text-white ${
              tone === 'danger' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-amber-600 hover:bg-amber-500'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
