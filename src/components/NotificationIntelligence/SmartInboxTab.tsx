import React, { useState } from 'react';
import {
  Archive,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  MailOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import type {
  NotificationCategory,
  NotificationInboxFilter,
  NotificationIntelligenceSettings,
  NotificationRecord,
  NotificationReplyStyle,
} from '../../types/notificationIntelligence.ts';
import {
  NOTIFICATION_CATEGORY_LABELS,
  REPLY_STATUS_LABELS,
} from '../../types/notificationIntelligence.ts';

interface Props {
  items: NotificationRecord[];
  loading: boolean;
  filter: NotificationInboxFilter;
  search: string;
  settings: NotificationIntelligenceSettings;
  nativeAndroid: boolean;
  onFilterChange: (f: NotificationInboxFilter) => void;
  onSearchChange: (q: string) => void;
  onIngestTest: (payload: {
    packageName: string;
    appId: string;
    appName: string;
    sender: string;
    messageText: string;
    isGroup: boolean;
    isSilent: boolean;
  }) => Promise<void>;
  onUpdateItem: (id: string, patch: Partial<NotificationRecord>) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onAnalyzeItem: (id: string) => Promise<void>;
  onGenerateReply: (id: string, style: NotificationReplyStyle, includeAttribution: boolean) => Promise<string | null>;
  onSendReply: (record: NotificationRecord, replyText: string) => Promise<void>;
  onSpeakItem: (record: NotificationRecord) => void;
  onOpenApp: (packageName: string, appName: string) => Promise<void>;
  onSubmitFeedback: (id: string, category: NotificationCategory) => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

const FILTER_OPTIONS: Array<{ id: NotificationInboxFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'important', label: 'Important' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'personal', label: 'Personal' },
  { id: 'business', label: 'Business' },
  { id: 'messages', label: 'Messages' },
  { id: 'social', label: 'Social' },
  { id: 'otp_security', label: 'OTP & Security' },
  { id: 'financial', label: 'Financial' },
  { id: 'silent', label: 'Silent' },
  { id: 'ai_filtered', label: 'AI Filtered' },
];

const REPLY_STYLES: Array<{ id: NotificationReplyStyle; label: string }> = [
  { id: 'natural', label: 'Natural' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'professional', label: 'Professional' },
  { id: 'casual', label: 'Casual' },
  { id: 'short', label: 'Short' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'business', label: 'Business' },
  { id: 'bangla', label: 'Bengali' },
  { id: 'banglish', label: 'Banglish' },
  { id: 'english', label: 'English' },
];

function priorityColor(priority: NotificationRecord['priority']): string {
  switch (priority) {
    case 'urgent':
      return '#FF4655';
    case 'high':
      return '#FFB547';
    case 'low':
      return '#527BFF';
    case 'silent':
      return '#64748B';
    default:
      return '#00D9FF';
  }
}

export const SmartInboxTab: React.FC<Props> = ({
  items,
  loading,
  filter,
  search,
  settings,
  nativeAndroid,
  onFilterChange,
  onSearchChange,
  onIngestTest,
  onUpdateItem,
  onDeleteItem,
  onAnalyzeItem,
  onGenerateReply,
  onSendReply,
  onSpeakItem,
  onOpenApp,
  onSubmitFeedback,
  onNotify,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyStyle, setReplyStyle] = useState<NotificationReplyStyle>('natural');
  const [includeAttr, setIncludeAttr] = useState<boolean>(settings.replyAttributionEnabled);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showIngestForm, setShowIngestForm] = useState(false);

  const [newAppId, setNewAppId] = useState('whatsapp');
  const [newSender, setNewSender] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newIsGroup, setNewIsGroup] = useState(false);
  const [newIsSilent, setNewIsSilent] = useState(false);
  const [ingesting, setIngesting] = useState(false);

  const handleIngestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSender.trim() || !newMessage.trim()) return;
    setIngesting(true);
    try {
      const app = AUTO_REPLY_APP_REGISTRY.find((a) => a.id === newAppId) || AUTO_REPLY_APP_REGISTRY[0];
      await onIngestTest({
        packageName: app.primaryPackage,
        appId: app.id,
        appName: app.name,
        sender: newSender.trim(),
        messageText: newMessage.trim(),
        isGroup: newIsGroup,
        isSilent: newIsSilent,
      });
      setNewSender('');
      setNewMessage('');
      setNewIsGroup(false);
      setNewIsSilent(false);
      setShowIngestForm(false);
    } finally {
      setIngesting(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied.`);
    } catch {
      onNotify('Clipboard access denied by browser.', 'warn');
    }
  };

  const handleGenerate = async (rec: NotificationRecord) => {
    setBusyId(rec.id);
    try {
      const text = await onGenerateReply(rec.id, replyStyle, includeAttr);
      if (text) {
        setReplyDrafts((prev) => ({ ...prev, [rec.id]: text }));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Search + Add Input */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-[#8996A8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by sender, app, or message..."
            aria-label="Search notifications"
            className="w-full rounded-xl border border-white/[0.08] bg-[#101720] pl-10 pr-4 py-2.5 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/70 focus:outline-none focus:border-[#00D9FF]/50"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowIngestForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00F5A0]/35 bg-[#00F5A0]/10 px-4 py-2.5 text-sm font-medium text-[#00F5A0] hover:bg-[#00F5A0]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showIngestForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showIngestForm ? 'Close Form' : 'Log Notification'}</span>
        </button>
      </div>

      {/* Honest User-Submitted Notification Ingestion Form */}
      {showIngestForm && (
        <form
          onSubmit={handleIngestSubmit}
          className="rounded-2xl border border-[#00F5A0]/25 bg-[#101720] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F4F7FC]">Submit a Real Notification for Analysis</h3>
            <span className="text-xs text-[#8996A8]">
              Runs masking, classification, deduplication, and active rules
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-[#8996A8]">Source App</span>
              <select
                value={newAppId}
                onChange={(e) => setNewAppId(e.target.value)}
                className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] focus:outline-none focus:border-[#00F5A0]/50"
              >
                {AUTO_REPLY_APP_REGISTRY.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#8996A8]">Sender / Contact</span>
              <input
                type="text"
                required
                value={newSender}
                onChange={(e) => setNewSender(e.target.value)}
                placeholder="e.g. Rahim, Client Office, BankAlert"
                className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60 focus:outline-none focus:border-[#00F5A0]/50"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-[#8996A8]">Message Text</span>
            <textarea
              required
              rows={2}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Paste or type a message to test classification, masking, rules, or Smart Reply..."
              className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60 focus:outline-none focus:border-[#00F5A0]/50"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs text-[#8996A8]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsGroup}
                  onChange={(e) => setNewIsGroup(e.target.checked)}
                  className="accent-[#00F5A0]"
                />
                <span>Group chat</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsSilent}
                  onChange={(e) => setNewIsSilent(e.target.checked)}
                  className="accent-[#00F5A0]"
                />
                <span>Silent notification</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={ingesting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00F5A0] px-4 py-2 text-sm font-semibold text-[#05070B] hover:bg-[#1CFFAE] disabled:opacity-50 cursor-pointer"
            >
              <span>{ingesting ? 'Processing...' : 'Ingest & Classify'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Interactive Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onFilterChange(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/40'
                  : 'bg-[#101720] text-[#8996A8] border border-white/[0.06] hover:text-[#F4F7FC] hover:border-white/[0.15]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-24 rounded-2xl border border-white/[0.06] bg-[#101720] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-10 text-center space-y-3">
          <Bell className="w-8 h-8 text-[#8996A8]/50 mx-auto" />
          <h3 className="text-base font-semibold text-[#F4F7FC]">No notifications in this view</h3>
          <p className="text-sm text-[#8996A8] max-w-md mx-auto">
            {nativeAndroid
              ? 'Incoming notifications from apps enabled for Notification Access will appear here automatically.'
              : 'Use "Log Notification" above to analyze a message, test privacy masking, run automation rules, or generate a FAIZA Smart Reply.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((rec) => {
            const expanded = expandedId === rec.id;
            const draftValue = replyDrafts[rec.id] ?? rec.replyDraft ?? '';
            const isSensitive = rec.category === 'security' || rec.category === 'financial' || rec.safetyLevel === 'blocked';
            const timeStr = new Date(rec.receivedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const pColor = priorityColor(rec.priority);

            return (
              <article
                key={rec.id}
                className={`rounded-2xl border transition-colors ${
                  rec.isRead
                    ? 'border-white/[0.06] bg-[#0D131C]'
                    : 'border-white/[0.12] bg-[#101720] shadow-[0_8px_28px_-16px_rgba(0,0,0,0.8)]'
                }`}
              >
                {/* Collapsed header row (tap to expand) */}
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : rec.id)}
                  className="w-full text-left p-4 sm:p-5 flex items-start gap-3.5 cursor-pointer"
                  aria-expanded={expanded}
                >
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 font-display font-semibold text-sm text-[#F4F7FC] border border-white/[0.08]"
                    style={{ background: 'linear-gradient(145deg, #151E29, #090D14)' }}
                    aria-hidden="true"
                  >
                    {rec.appName.slice(0, 2).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className={`text-sm font-semibold truncate ${rec.isRead ? 'text-[#C6D0DE]' : 'text-[#F4F7FC]'}`}>
                          {rec.sender}
                        </span>
                        <span className="text-xs text-[#8996A8]">·</span>
                        <span className="text-xs text-[#8996A8]">{rec.appName}</span>
                        {rec.isPriorityPinned && (
                          <Star className="w-3.5 h-3.5 text-[#FFB547] fill-[#FFB547]" aria-label="Pinned priority" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums text-[#8996A8]">
                        <span style={{ color: pColor }}>{rec.priority.toUpperCase()}</span>
                        <span aria-hidden="true">·</span>
                        <span>{timeStr}</span>
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>

                    <p className="text-sm text-[#C6D0DE] line-clamp-2 break-words">{rec.messagePreview}</p>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#8996A8]">
                      <span className="text-[#00D9FF]">{NOTIFICATION_CATEGORY_LABELS[rec.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{Math.round(rec.confidence * 100)}% conf</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.isRead ? 'Read' : 'Unread'}</span>
                      {rec.wasMasked && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FFB547]">Masked</span>
                        </>
                      )}
                      {rec.replyStatus !== 'none' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={rec.replyStatus === 'sent' ? 'text-[#00F5A0]' : 'text-[#9B72FF]'}>
                            {REPLY_STATUS_LABELS[rec.replyStatus]}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                {/* Expanded Intelligence Panel & Actions */}
                {expanded && (
                  <div className="border-t border-white/[0.06] p-4 sm:p-5 space-y-4">
                    {/* Quick Action Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onUpdateItem(rec.id, { isRead: !rec.isRead })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] hover:border-[#00D9FF]/40 cursor-pointer"
                      >
                        {rec.isRead ? <MailOpen className="w-3.5 h-3.5" /> : <CheckCheck className="w-3.5 h-3.5" />}
                        <span>{rec.isRead ? 'Mark Unread' : 'Mark Read'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onUpdateItem(rec.id, { isPriorityPinned: !rec.isPriorityPinned })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] hover:border-[#FFB547]/40 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 text-[#FFB547]" />
                        <span>{rec.isPriorityPinned ? 'Unpin Priority' : 'Add to Priority'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSpeakItem(rec)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] hover:border-[#00F5A0]/40 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#00F5A0]" />
                        <span>Speak</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(rec.messagePreview, 'Message')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] hover:border-white/25 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onOpenApp(rec.packageName, rec.appName)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] hover:border-white/25 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open App</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setBusyId(rec.id);
                          try {
                            await onAnalyzeItem(rec.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        disabled={busyId === rec.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#9B72FF]/35 bg-[#9B72FF]/10 px-3 py-1.5 text-xs text-[#C7B0FF] hover:bg-[#9B72FF]/15 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{busyId === rec.id ? 'Analyzing...' : 'Run AI Analysis'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onUpdateItem(rec.id, { isArchived: true })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#8996A8] hover:text-[#F4F7FC] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archive</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteItem(rec.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF4655]/25 bg-[#FF4655]/10 px-3 py-1.5 text-xs text-[#FF4655] hover:bg-[#FF4655]/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>

                    {/* AI Analysis Details */}
                    {rec.analysis && (
                      <div className="rounded-xl bg-[#090D14] border border-white/[0.06] p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[#8996A8]">Intent</span>
                          <p className="text-[#F4F7FC] mt-0.5">{rec.analysis.intent}</p>
                        </div>
                        <div>
                          <span className="text-[#8996A8]">Suggested Action</span>
                          <p className="text-[#00F5A0] mt-0.5">{rec.analysis.suggestedAction}</p>
                        </div>
                        <div>
                          <span className="text-[#8996A8]">Tone &amp; Relevance</span>
                          <p className="text-[#C6D0DE] mt-0.5">
                            {rec.analysis.tone} · Business: {rec.analysis.businessRelevance} · Urgency:{' '}
                            <span className="font-mono tabular-nums">{rec.analysis.urgencyScore}/100</span>
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[#8996A8]">Correct Classification</span>
                            <select
                              value={rec.category}
                              onChange={(e) => void onSubmitFeedback(rec.id, e.target.value as NotificationCategory)}
                              className="mt-1 block rounded-lg border border-white/[0.08] bg-[#101720] px-2.5 py-1 text-xs text-[#F4F7FC]"
                            >
                              {Object.entries(NOTIFICATION_CATEGORY_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </div>
                          <span className="text-[11px] font-mono text-[#8996A8]">
                            {rec.analysis.analyzedBy === 'ai_model'
                              ? `AI (${rec.analysis.providerUsed || 'fallback'})`
                              : 'Local Filter'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Universal AI Smart Reply Composer */}
                    <div className="rounded-xl bg-[#090D14] border border-white/[0.06] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#F4F7FC]">AI Smart Reply</h4>
                        <span className="text-[11px] font-mono text-[#8996A8]">
                          {isSensitive
                            ? 'Protected: Replies blocked for security/financial alerts'
                            : nativeAndroid && rec.supportsRemoteInput
                              ? 'RemoteInput inline send ready'
                              : 'Draft mode (Android APK required for direct RemoteInput send)'}
                        </span>
                      </div>

                      {isSensitive ? (
                        <div className="flex items-center gap-2 text-xs text-[#FFB547]">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>
                            Automatic and AI replies are disabled for OTP, security, password, and financial notifications.
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={replyStyle}
                              onChange={(e) => setReplyStyle(e.target.value as NotificationReplyStyle)}
                              aria-label="Reply style"
                              className="rounded-lg border border-white/[0.09] bg-[#101720] px-3 py-1.5 text-xs text-[#F4F7FC]"
                            >
                              {REPLY_STYLES.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.label}
                                </option>
                              ))}
                            </select>
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#8996A8] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={includeAttr}
                                onChange={(e) => setIncludeAttr(e.target.checked)}
                                className="accent-[#00F5A0]"
                              />
                              <span>Include attribution ({settings.replyAttributionText})</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => void handleGenerate(rec)}
                              disabled={busyId === rec.id}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00F5A0]/15 border border-[#00F5A0]/35 px-3 py-1.5 text-xs font-medium text-[#00F5A0] hover:bg-[#00F5A0]/20 cursor-pointer disabled:opacity-50"
                            >
                              {draftValue ? <RefreshCw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                              <span>{busyId === rec.id ? 'Generating...' : draftValue ? 'Regenerate' : 'Generate Reply'}</span>
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            value={draftValue}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                            placeholder="Generate an AI draft or write your reply..."
                            className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60 focus:outline-none focus:border-[#00F5A0]/50"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-[#8996A8]">
                              Status: {REPLY_STATUS_LABELS[rec.replyStatus]}
                              {rec.replyError ? ` · ${rec.replyError}` : ''}
                            </span>
                            <div className="flex items-center gap-2">
                              {draftValue && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(draftValue, 'Reply draft')}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Draft</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!draftValue.trim() || busyId === rec.id}
                                onClick={async () => {
                                  setBusyId(rec.id);
                                  try {
                                    await onSendReply(rec, draftValue.trim());
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00F5A0] px-3.5 py-1.5 text-xs font-semibold text-[#05070B] hover:bg-[#1CFFAE] disabled:opacity-45 cursor-pointer"
                              >
                                {nativeAndroid && rec.supportsRemoteInput ? (
                                  <Send className="w-3.5 h-3.5" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {nativeAndroid && rec.supportsRemoteInput ? 'Send via RemoteInput' : 'Save Draft'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
