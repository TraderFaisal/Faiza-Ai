import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  EyeOff,
  History,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import { formatDateTime12h } from '../../utils/timeFormat.ts';
import {
  FAILURE_CATEGORY_META,
  type AutoReplyLogEntry,
  type AutoReplyLogStatus,
} from '../../types/autoReply.ts';

interface ReplyFailureDashboardProps {
  entries: AutoReplyLogEntry[];
  onApproveSend: (entry: AutoReplyLogEntry, editedDraft?: string) => Promise<{ ok: boolean; message: string }>;
  onRetry: (entry: AutoReplyLogEntry) => Promise<{ ok: boolean; message: string }>;
  onOpenApp: (entry: AutoReplyLogEntry) => Promise<void>;
  onDismiss: (id: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

type DashboardSection = 'all' | AutoReplyLogStatus;

export const ReplyFailureDashboard: React.FC<ReplyFailureDashboardProps> = ({
  entries,
  onApproveSend,
  onRetry,
  onOpenApp,
  onDismiss,
  onClearHistory,
}) => {
  const [section, setSection] = useState<DashboardSection>('failed');
  const [appFilter, setAppFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingDrafts, setEditingDrafts] = useState<Record<string, string>>({});
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.dismissed) return false;
      if (section !== 'all' && e.status !== section) return false;
      if (appFilter !== 'all' && e.appId !== appFilter) return false;
      if (dateFrom) {
        const fromMs = Date.parse(dateFrom);
        if (Number.isFinite(fromMs) && Date.parse(e.timestamp) < fromMs) return false;
      }
      if (dateTo) {
        const toMs = Date.parse(dateTo);
        if (Number.isFinite(toMs) && Date.parse(e.timestamp) > toMs + 86_399_999) return false;
      }
      return true;
    });
  }, [entries, section, appFilter, dateFrom, dateTo]);

  const counts = useMemo(() => {
    const out = { all: 0, replied: 0, pending: 0, failed: 0, ignored: 0 };
    for (const e of entries) {
      if (e.dismissed) continue;
      out.all += 1;
      out[e.status] += 1;
    }
    return out;
  }, [entries]);

  const tabs: Array<{ id: DashboardSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'replied', label: 'Successfully Replied', icon: CheckCircle2 },
    { id: 'pending', label: 'Pending Replies', icon: Clock },
    { id: 'failed', label: 'Failed Replies', icon: AlertTriangle },
    { id: 'ignored', label: 'Ignored Messages', icon: EyeOff },
    { id: 'all', label: 'Reply History', icon: History },
  ];

  const handleApprove = async (entry: AutoReplyLogEntry) => {
    const edited = editingDrafts[entry.id];
    const res = await onApproveSend(entry, edited);
    setActionMsg(res.message);
  };

  const handleRetry = async (entry: AutoReplyLogEntry) => {
    const res = await onRetry(entry);
    setActionMsg(res.message);
  };

  return (
    <div className="space-y-4 text-slate-100">
      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                active
                  ? 'border-red-500 bg-red-500/20 text-white'
                  : 'border-white/10 bg-[#0D0A0E] text-slate-300 hover:border-red-500/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-red-400" />
              <span>{t.label}</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-300">{counts[t.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Filters & Delete History */}
      <div className="p-3.5 rounded-xl bg-[#0D0A0E] border border-red-500/20 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">Filter by App</span>
            <select
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
            >
              <option value="all">All Apps</option>
              {AUTO_REPLY_APP_REGISTRY.map((app) => (
                <option key={app.id} value={app.id}>
                  {app.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">From Date</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">To Date</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          {!confirmClear ? (
            <button
              type="button"
              disabled={counts.all === 0}
              onClick={() => setConfirmClear(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-red-500/40 text-xs font-semibold text-red-300 hover:bg-red-500/15 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  void onClearHistory();
                  setActionMsg('Auto reply history cleared.');
                }}
                className="min-h-[40px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] px-3 rounded-lg border border-white/15 text-xs text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="px-3 py-2 rounded-lg border border-red-500/35 bg-red-950/30 text-xs text-slate-100 flex items-center justify-between gap-2">
          <span>{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Entries List */}
      {visibleEntries.length === 0 ? (
        <div className="p-8 rounded-xl border border-white/10 bg-[#0D0A0E] text-center space-y-1">
          <div className="text-sm font-medium text-white">No entries in this view</div>
          <p className="text-xs text-slate-400">
            Real notification events, reply drafts, and failure diagnostics appear here when Universal Auto Reply is active.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleEntries.map((entry) => {
            const meta = entry.failureCategory ? FAILURE_CATEGORY_META[entry.failureCategory] : null;
            const expanded = expandedId === entry.id;
            const draftVal = editingDrafts[entry.id] ?? entry.replyDraft;
            const statusTone =
              entry.status === 'replied'
                ? 'border-emerald-500/35 text-emerald-300'
                : entry.status === 'pending'
                  ? 'border-amber-500/35 text-amber-300'
                  : entry.status === 'failed'
                    ? 'border-red-500/45 text-red-300'
                    : 'border-white/15 text-slate-300';

            return (
              <div
                key={entry.id}
                className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/20 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-white">{entry.appName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-200">{entry.sender || 'Unknown sender'}</span>
                      {entry.isGroup && <span className="text-[11px] text-slate-400">(Group)</span>}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {formatDateTime12h(entry.timestamp)}
                      {entry.mechanism === 'REMOTE_INPUT'
                        ? ' · RemoteInput'
                        : entry.mechanism === 'ACCESSIBILITY_FALLBACK'
                          ? ' · Accessibility Fallback'
                          : ' · Draft Only'}
                      {entry.providerUsed ? ` · ${entry.providerUsed}` : ''}
                    </div>
                  </div>
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${statusTone}`}>
                    {entry.status === 'replied' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {entry.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                    {entry.status === 'failed' && <AlertTriangle className="w-3.5 h-3.5" />}
                    {entry.status === 'ignored' && <EyeOff className="w-3.5 h-3.5" />}
                    <span>{meta ? meta.label : entry.status.toUpperCase()}</span>
                  </div>
                </div>

                {entry.messagePreview && (
                  <div className="p-2.5 rounded-lg bg-black/45 border border-white/10 text-xs text-slate-300">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-0.5">
                      Incoming Preview
                    </span>
                    {entry.messagePreview}
                  </div>
                )}

                <p className="text-xs text-slate-200">{entry.reason}</p>

                {(entry.replyDraft || entry.status === 'pending') && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                      Generated Reply Draft
                    </span>
                    {entry.status === 'pending' ? (
                      <textarea
                        rows={2}
                        value={draftVal}
                        onChange={(e) =>
                          setEditingDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-red-500/30 text-xs text-white focus:outline-none focus:border-red-500"
                      />
                    ) : (
                      <div className="p-2.5 rounded-lg bg-red-950/20 border border-red-500/20 text-xs text-slate-100">
                        {entry.replyDraft}
                      </div>
                    )}
                  </div>
                )}

                {/* Technical Details Toggle */}
                {(entry.technicalDetails || entry.failureCategory) && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : entry.id)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>Technical Details</span>
                    </button>
                    {expanded && (
                      <div className="mt-1.5 p-2.5 rounded-lg bg-black/60 border border-white/10 text-[11px] font-mono text-slate-300 space-y-1">
                        <div>Category: {entry.failureCategory || 'none'}</div>
                        <div>Package: {entry.packageName || 'unknown'}</div>
                        <div>Retry Eligible: {entry.retryEligible ? 'Yes' : 'No'}</div>
                        {entry.technicalDetails && <div>Detail: {entry.technicalDetails}</div>}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {entry.status === 'pending' && draftVal.trim() && (
                    <button
                      type="button"
                      onClick={() => void handleApprove(entry)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Approve &amp; Send</span>
                    </button>
                  )}
                  {(entry.status === 'failed' || entry.retryEligible) && (
                    <button
                      type="button"
                      onClick={() => void handleRetry(entry)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-red-500/40 text-xs font-semibold text-red-200 hover:bg-red-500/15"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onOpenApp(entry)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:border-red-500/40"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open App</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDismiss(entry.id)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-white/10 text-xs text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Dismiss</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
