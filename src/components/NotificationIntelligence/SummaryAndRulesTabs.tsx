import React, { useState } from 'react';
import {
  Copy,
  CopyPlus,
  FlaskConical,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import type { AutoReplyLanguage } from '../../types/autoReply.ts';
import type {
  NotificationCategory,
  NotificationIntelligenceSettings,
  NotificationRule,
  NotificationRuleActionType,
  NotificationRuleLog,
  NotificationSummary,
  NotificationSummaryWindow,
} from '../../types/notificationIntelligence.ts';
import { NOTIFICATION_CATEGORY_LABELS } from '../../types/notificationIntelligence.ts';

interface SummaryProps {
  summaries: NotificationSummary[];
  settings: NotificationIntelligenceSettings;
  onGenerateSummary: (payload: {
    window: NotificationSummaryWindow;
    fromIso?: string;
    toIso?: string;
    language: AutoReplyLanguage;
  }) => Promise<NotificationSummary | null>;
  onQuickTestSummarize?: (payload: {
    appName: string;
    sender: string;
    messageText: string;
    language: AutoReplyLanguage;
  }) => Promise<void>;
  onSpeakSummary: (s: NotificationSummary) => void;
  onClearSummaries: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

const WINDOWS: Array<{ id: NotificationSummaryWindow; label: string }> = [
  { id: '15m', label: 'Last 15m' },
  { id: '30m', label: 'Last 30m' },
  { id: '1h', label: 'Last 1h' },
  { id: '3h', label: 'Last 3h' },
  { id: 'today', label: 'Today' },
  { id: 'custom', label: 'Custom Range' },
];

export const SummaryStudioTab: React.FC<SummaryProps> = ({
  summaries,
  settings,
  onGenerateSummary,
  onQuickTestSummarize,
  onSpeakSummary,
  onClearSummaries,
  onNotify,
}) => {
  const [win, setWin] = useState<NotificationSummaryWindow>('today');
  const [lang, setLang] = useState<AutoReplyLanguage>(settings.defaultSummaryLanguage);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [testApp, setTestApp] = useState('WhatsApp');
  const [testSender, setTestSender] = useState('Client Office');
  const [testMsg, setTestMsg] = useState('');
  const [testing, setTesting] = useState(false);
  const active = summaries[0] || null;

  const generate = async () => {
    setBusy(true);
    try {
      await onGenerateSummary({
        window: win,
        language: lang,
        fromIso: win === 'custom' && fromDate ? new Date(fromDate).toISOString() : undefined,
        toIso: win === 'custom' && toDate ? new Date(toDate).toISOString() : undefined,
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to generate notification summary.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickTest = async () => {
    if (!onQuickTestSummarize || !testMsg.trim()) return;
    setTesting(true);
    try {
      await onQuickTestSummarize({
        appName: testApp.trim() || 'WhatsApp',
        sender: testSender.trim() || 'Test Contact',
        messageText: testMsg.trim(),
        language: lang,
      });
      setTestMsg('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Quick test summarize failed.', 'err');
    } finally {
      setTesting(false);
    }
  };

  const formatSummaryText = (s: NotificationSummary) =>
    [
      s.headline,
      s.urgentAlerts.length ? `Urgent:\n- ${s.urgentAlerts.join('\n- ')}` : '',
      s.importantMessages.length ? `Important:\n- ${s.importantMessages.join('\n- ')}` : '',
      s.businessMessages.length ? `Business:\n- ${s.businessMessages.join('\n- ')}` : '',
      s.pendingReplies.length ? `Pending Replies:\n- ${s.pendingReplies.join('\n- ')}` : '',
      s.repeatedNotifications.length ? `Repeated:\n- ${s.repeatedNotifications.join('\n- ')}` : '',
      s.suggestedActions.length ? `Suggested Actions:\n- ${s.suggestedActions.join('\n- ')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

  const handleCopy = async (s: NotificationSummary) => {
    try {
      await navigator.clipboard.writeText(formatSummaryText(s));
      onNotify('Summary copied.');
    } catch {
      onNotify('Unable to copy summary.', 'warn');
    }
  };

  const handleShare = async (s: NotificationSummary) => {
    const text = formatSummaryText(s);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'FAIZA Notification Summary', text });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await handleCopy(s);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">AI Notification Summary</h2>
            <p className="text-xs text-[#8996A8]">
              Grounded strictly in your stored notifications. Sensitive security contents are excluded from AI prompts.
            </p>
          </div>
          {summaries.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearSummaries()}
              className="text-xs text-[#8996A8] hover:text-[#FF4655] cursor-pointer"
            >
              Clear Saved
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWin(w.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                win === w.id
                  ? 'bg-[#00D9FF]/15 text-[#00D9FF] border border-[#00D9FF]/40'
                  : 'bg-[#090D14] text-[#8996A8] border border-white/[0.06] hover:text-[#F4F7FC]'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {win === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-[#8996A8]">
              <span>From</span>
              <input
                type="datetime-local"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC]"
              />
            </label>
            <label className="space-y-1 text-xs text-[#8996A8]">
              <span>To</span>
              <input
                type="datetime-local"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC]"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as AutoReplyLanguage)}
            aria-label="Summary language"
            className="rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC]"
          >
            <option value="english">English</option>
            <option value="banglish">Banglish</option>
            <option value="bangla">Bengali (বাংলা)</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => void generate()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00F5A0] px-4 py-2 text-sm font-semibold text-[#05070B] hover:bg-[#1CFFAE] disabled:opacity-50 cursor-pointer"
          >
            {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{busy ? 'Summarizing...' : active ? 'Refresh Summary' : 'Generate Summary'}</span>
          </button>
        </div>

        {onQuickTestSummarize && (
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#C6D0DE]">
                Test Alert AI with a sample notification
              </span>
              <button
                type="button"
                onClick={() => {
                  setTestApp('WhatsApp');
                  setTestSender('Rahim (Client)');
                  setTestMsg('আগামীকাল সকাল ১১টায় জরুরি প্রজেক্ট মিটিং আছে, ইনভয়েস ও রিপোর্ট নিয়ে রেডি থাকবেন।');
                }}
                className="text-[11px] text-[#00D9FF] hover:underline cursor-pointer"
              >
                Fill Bangla Sample
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={testApp}
                onChange={(e) => setTestApp(e.target.value)}
                placeholder="App (e.g. WhatsApp)"
                className="sm:col-span-3 rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-xs text-[#F4F7FC]"
              />
              <input
                type="text"
                value={testSender}
                onChange={(e) => setTestSender(e.target.value)}
                placeholder="Sender name"
                className="sm:col-span-3 rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-xs text-[#F4F7FC]"
              />
              <input
                type="text"
                value={testMsg}
                onChange={(e) => setTestMsg(e.target.value)}
                placeholder="Paste notification text to classify & summarize..."
                className="sm:col-span-4 rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-xs text-[#F4F7FC]"
              />
              <button
                type="button"
                disabled={testing || !testMsg.trim()}
                onClick={() => void handleQuickTest()}
                className="sm:col-span-2 rounded-xl border border-[#00D9FF]/45 bg-[#00D9FF]/15 px-3 py-2 text-xs font-semibold text-[#00D9FF] hover:bg-[#00D9FF]/25 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {testing ? 'Testing...' : 'Test Summary'}
              </button>
            </div>
          </div>
        )}
      </section>

      {active ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="text-xs text-[#8996A8] font-mono tabular-nums">
                Window: {active.window} · {active.totalAnalyzed} analyzed · {active.unreadCount} unread ·{' '}
                {active.generatedBy === 'ai_model' ? `AI (${active.providerUsed || 'fallback'})` : 'Local Digest'}
              </div>
              <h3 className="text-lg font-semibold text-[#F4F7FC]">{active.headline}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSpeakSummary(active)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#00F5A0] cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Speak</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(active)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShare(active)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-3 py-1.5 text-xs text-[#F4F7FC] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: 'Urgent Alerts', items: active.urgentAlerts, color: '#FF4655' },
              { title: 'Important Messages', items: active.importantMessages, color: '#FFB547' },
              { title: 'Business Messages', items: active.businessMessages, color: '#00D9FF' },
              { title: 'Pending Replies', items: active.pendingReplies, color: '#9B72FF' },
              { title: 'Repeated Notifications', items: active.repeatedNotifications, color: '#527BFF' },
              { title: 'Suggested Actions', items: active.suggestedActions, color: '#00F5A0' },
            ].map((block) => (
              <div key={block.title} className="rounded-xl bg-[#090D14] border border-white/[0.05] p-4 space-y-2">
                <h4 className="text-xs font-semibold" style={{ color: block.color }}>
                  {block.title}
                </h4>
                {block.items.length === 0 ? (
                  <p className="text-xs text-[#8996A8]">None in this window.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#C6D0DE]">
                    {block.items.map((line, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-10 text-center text-sm text-[#8996A8]">
          Generate a summary above to view urgent alerts, business messages, pending replies, and repeated notifications.
        </div>
      )}

      {summaries.length > 1 && (
        <section className="rounded-2xl border border-white/[0.07] bg-[#0D131C] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#F4F7FC]">Saved Summary History</h3>
          <div className="divide-y divide-white/[0.06]">
            {summaries.slice(1, 8).map((s) => (
              <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#C6D0DE] truncate max-w-xl">{s.headline}</span>
                <span className="font-mono text-[#8996A8] tabular-nums">
                  {s.window} · {new Date(s.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

// ---------------- Rule Engine Tab ----------------

interface RulesProps {
  rules: NotificationRule[];
  logs: NotificationRuleLog[];
  settings: NotificationIntelligenceSettings;
  onAcceptConsent: () => Promise<void>;
  onCreateRule: (rule: Partial<NotificationRule>) => Promise<void>;
  onUpdateRule: (id: string, patch: Partial<NotificationRule>) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
  onTestRule: (
    id: string,
    sample: { appId: string; appName: string; packageName: string; sender: string; messageText: string }
  ) => Promise<string>;
}

const ACTION_OPTIONS: Array<{ id: NotificationRuleActionType; label: string }> = [
  { id: 'generate_ai_reply', label: 'Generate AI reply' },
  { id: 'send_reply_if_permitted', label: 'Send reply if permitted' },
  { id: 'speak_notification', label: 'Speak notification' },
  { id: 'mark_priority', label: 'Mark as priority' },
  { id: 'create_reminder', label: 'Create reminder' },
  { id: 'save_notification', label: 'Save notification' },
  { id: 'ignore_notification', label: 'Ignore / Archive' },
  { id: 'request_approval', label: 'Request approval' },
];

export const RuleEngineTab: React.FC<RulesProps> = ({
  rules,
  logs,
  settings,
  onAcceptConsent,
  onCreateRule,
  onUpdateRule,
  onDeleteRule,
  onTestRule,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [appId, setAppId] = useState('');
  const [contactQuery, setContactQuery] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [categories, setCategories] = useState<NotificationCategory[]>([]);
  const [actions, setActions] = useState<NotificationRuleActionType[]>(['request_approval']);
  const [saving, setSaving] = useState(false);
  const [testOutput, setTestOutput] = useState<Record<string, string>>({});

  const toggleAction = (a: NotificationRuleActionType) => {
    setActions((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };
  const toggleCat = (c: NotificationCategory) => {
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreateRule({
        name: name.trim(),
        description: description.trim(),
        enabled: true,
        conditions: {
          appIds: appId ? [appId] : [],
          contactQuery: contactQuery.trim(),
          keywords: keywordsText
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          categories,
          priorities: [],
          timeRangeEnabled: false,
          startHour: 9,
          startMinute: 0,
          endHour: 22,
          endMinute: 0,
        },
        actions: actions.length > 0 ? actions : ['request_approval'],
        replyStyle: 'natural',
      });
      setName('');
      setDescription('');
      setAppId('');
      setContactQuery('');
      setKeywordsText('');
      setCategories([]);
      setActions(['request_approval']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Consent banner */}
      {!settings.autoReplyConsentAccepted && (
        <div className="rounded-2xl border border-[#FFB547]/35 bg-[#FFB547]/[0.06] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FFB547]">
              <ShieldCheck className="w-4 h-4" />
              <span>Auto Reply is OFF by default</span>
            </div>
            <p className="text-xs text-[#C6D0DE]">
              Rules can draft, prioritize, speak, or archive right now. Unattended automatic message sending requires your explicit consent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onAcceptConsent()}
            className="rounded-xl bg-[#FFB547] px-4 py-2 text-xs font-semibold text-[#05070B] hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0"
          >
            Accept Auto-Reply Consent
          </button>
        </div>
      )}

      {/* Create Rule Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">Create Automation Rule</h2>
          <span className="text-xs text-[#8996A8]">OTP, security &amp; financial alerts remain blocked</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rule name (e.g. Urgent Client Alerts)"
            className="rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60"
          />
          <select
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            aria-label="Filter by app"
            className="rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC]"
          >
            <option value="">Any app</option>
            {AUTO_REPLY_APP_REGISTRY.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={contactQuery}
            onChange={(e) => setContactQuery(e.target.value)}
            placeholder="Contact filter (optional)"
            className="rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60"
          />
          <input
            type="text"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            placeholder="Keywords (comma separated)"
            className="rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60"
          />
        </div>

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description (optional)"
          className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60"
        />

        <div className="space-y-2">
          <span className="text-xs font-medium text-[#8996A8]">Match Categories (empty = any)</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCat(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                  categories.includes(cat)
                    ? 'bg-[#00D9FF]/15 text-[#00D9FF] border border-[#00D9FF]/40'
                    : 'bg-[#090D14] text-[#8996A8] border border-white/[0.06]'
                }`}
              >
                {NOTIFICATION_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-[#8996A8]">Actions</span>
          <div className="flex flex-wrap gap-2">
            {ACTION_OPTIONS.map((opt) => {
              const blocked = opt.id === 'send_reply_if_permitted' && !settings.autoReplyConsentAccepted;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={blocked}
                  onClick={() => toggleAction(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    actions.includes(opt.id)
                      ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/40'
                      : 'bg-[#090D14] text-[#8996A8] border border-white/[0.06]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00F5A0] px-4 py-2 text-sm font-semibold text-[#05070B] hover:bg-[#1CFFAE] cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Saving Rule...' : 'Create Rule'}</span>
        </button>
      </form>

      {/* Active Rules List */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#F4F7FC]">Configured Rules ({rules.length})</h3>
        {rules.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-8 text-center text-sm text-[#8996A8]">
            No automation rules yet. Create one above to prioritize urgent messages, generate drafts, or mute promos.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => (
              <div key={rule.id} className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-[#F4F7FC] truncate">{rule.name}</h4>
                    {rule.description && <p className="text-xs text-[#8996A8] mt-0.5">{rule.description}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onUpdateRule(rule.id, { enabled: !rule.enabled })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer shrink-0 ${
                      rule.enabled
                        ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/40'
                        : 'bg-[#090D14] text-[#8996A8] border border-white/[0.08]'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div className="text-xs text-[#8996A8] space-y-1 font-mono tabular-nums">
                  <div>Actions: {rule.actions.map((a) => a.replace(/_/g, ' ')).join(', ')}</div>
                  <div>Triggered: {rule.triggerCount}×</div>
                </div>

                {testOutput[rule.id] && (
                  <p className="text-xs text-[#00D9FF] bg-[#090D14] rounded-lg px-3 py-2">{testOutput[rule.id]}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      const summary = await onTestRule(rule.id, {
                        appId: rule.conditions.appIds[0] || 'whatsapp',
                        appName: 'WhatsApp',
                        packageName: 'com.whatsapp',
                        sender: rule.conditions.contactQuery || 'Client',
                        messageText: rule.conditions.keywords[0]
                          ? `Urgent ${rule.conditions.keywords[0]} update needed`
                          : 'Hello, are you available for a quick meeting today?',
                      });
                      setTestOutput((prev) => ({ ...prev, [rule.id]: summary }));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#00D9FF]/30 bg-[#00D9FF]/10 px-2.5 py-1 text-xs text-[#00D9FF] cursor-pointer"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Test Rule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onCreateRule({
                        name: `${rule.name} (Copy)`,
                        description: rule.description,
                        enabled: false,
                        conditions: rule.conditions,
                        actions: rule.actions,
                        replyStyle: rule.replyStyle,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#151E29] px-2.5 py-1 text-xs text-[#F4F7FC] cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteRule(rule.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF4655]/25 bg-[#FF4655]/10 px-2.5 py-1 text-xs text-[#FF4655] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rule Execution Logs */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#0D131C] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#F4F7FC]">Rule Execution Logs</h3>
        {logs.length === 0 ? (
          <p className="text-xs text-[#8996A8]">No rule executions recorded yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.05] text-xs">
            {logs.slice(0, 15).map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-[#F4F7FC] font-medium">{log.ruleName}</span>
                  <span className="text-[#8996A8] ml-2">
                    {log.isDryRun ? 'Dry-run' : 'Live'} · {log.matched ? 'Matched' : 'No match'} · {log.outcome}
                  </span>
                </div>
                <span className="font-mono text-[#8996A8] tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
