import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import type { AutoReplyLanguage, AutoReplyPersonality } from '../../types/autoReply.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NOTIFICATION_CATEGORY_LABELS,
  REPLY_STATUS_LABELS,
  type AppNotificationControl,
  type NotificationCategory,
  type NotificationIntelligenceSettings,
  type NotificationPriority,
  type NotificationRecord,
  type NotificationReplyStatus,
} from '../../types/notificationIntelligence.ts';
import type { QuotaSummaryPayload } from '../../services/notificationIntelligence/notificationClient.ts';

// ---------------- App-Wise Notification Control Tab ----------------

interface AppsProps {
  records: NotificationRecord[];
  settings: NotificationIntelligenceSettings;
  nativeAndroid: boolean;
  listenerConnected: boolean;
  onUpdateAppControl: (appId: string, patch: Partial<AppNotificationControl>) => Promise<void>;
  onOpenAndroidSettings: () => void;
}

export const AppControlTab: React.FC<AppsProps> = ({
  records,
  settings,
  nativeAndroid,
  listenerConnected,
  onUpdateAppControl,
  onOpenAndroidSettings,
}) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">App-Wise Notification Control</h2>
          <p className="text-xs text-[#8996A8]">
            Manage AI analysis, auto-reply permission, voice alerts, priority, and sensitive masking independently for each app.
          </p>
        </div>
        {nativeAndroid && (
          <button
            type="button"
            onClick={onOpenAndroidSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00D9FF]/35 bg-[#00D9FF]/10 px-3.5 py-2 text-xs font-medium text-[#00D9FF] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Android Notification Settings</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {AUTO_REPLY_APP_REGISTRY.map((app) => {
          const ov = settings.appControls[app.id] || {};
          const appRecords = records.filter((r) => r.appId === app.id);
          const lastAt = appRecords[0]?.timestamp;
          const aiOn = ov.aiAnalysisEnabled !== false;
          const autoReplyOn = Boolean(ov.autoReplyEnabled) && settings.autoReplyConsentAccepted && app.canSendInlineReply;
          const voiceOn = Boolean(ov.voiceAlertEnabled);
          const maskOn = ov.maskSensitiveContent !== false;

          return (
            <div key={app.id} className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-[#151E29] border border-white/[0.08] flex items-center justify-center font-display font-semibold text-sm text-[#F4F7FC] shrink-0">
                    {app.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F4F7FC] truncate">{app.name}</h3>
                    <p className="text-[11px] font-mono text-[#8996A8] truncate">{app.primaryPackage}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#8996A8] tabular-nums shrink-0">
                  {appRecords.length} logged
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8996A8]">
                <span className={listenerConnected ? 'text-[#00F5A0]' : 'text-[#FFB547]'}>
                  {nativeAndroid
                    ? listenerConnected
                      ? 'Listener Granted'
                      : 'Access Required'
                    : 'Web Draft Mode'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{app.canSendInlineReply ? 'RemoteInput Compatible' : 'Detection Only'}</span>
                {lastAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Last: {new Date(lastAt).toLocaleTimeString()}</span>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'AI Analysis', checked: aiOn, key: 'aiAnalysisEnabled', disabled: false },
                  {
                    label: 'Auto Reply',
                    checked: autoReplyOn,
                    key: 'autoReplyEnabled',
                    disabled: !app.canSendInlineReply || !settings.autoReplyConsentAccepted,
                  },
                  { label: 'Voice Alert', checked: voiceOn, key: 'voiceAlertEnabled', disabled: false },
                  { label: 'Mask Sensitive', checked: maskOn, key: 'maskSensitiveContent', disabled: false },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className={`flex items-center justify-between gap-2 rounded-lg bg-[#090D14] border border-white/[0.05] px-3 py-2 ${
                      toggle.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <span className="text-[#C6D0DE]">{toggle.label}</span>
                    <input
                      type="checkbox"
                      disabled={toggle.disabled}
                      checked={toggle.checked}
                      onChange={(e) => void onUpdateAppControl(app.id, { [toggle.key]: e.target.checked })}
                      className="accent-[#00F5A0]"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  aria-label={`${app.name} priority`}
                  value={ov.priority || 'normal'}
                  onChange={(e) => void onUpdateAppControl(app.id, { priority: e.target.value as NotificationPriority })}
                  className="rounded-lg border border-white/[0.08] bg-[#05070B] px-2 py-1.5 text-xs text-[#F4F7FC]"
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                  <option value="silent">Silent</option>
                </select>
                <select
                  aria-label={`${app.name} personality`}
                  value={ov.preferredPersonality || 'normal'}
                  onChange={(e) =>
                    void onUpdateAppControl(app.id, { preferredPersonality: e.target.value as AutoReplyPersonality })
                  }
                  className="rounded-lg border border-white/[0.08] bg-[#05070B] px-2 py-1.5 text-xs text-[#F4F7FC]"
                >
                  <option value="normal">Natural</option>
                  <option value="friendly">Friendly</option>
                  <option value="professional">Professional</option>
                  <option value="business_assistant">Business</option>
                </select>
                <select
                  aria-label={`${app.name} language`}
                  value={ov.preferredLanguage || settings.voiceLanguage}
                  onChange={(e) =>
                    void onUpdateAppControl(app.id, { preferredLanguage: e.target.value as AutoReplyLanguage })
                  }
                  className="rounded-lg border border-white/[0.08] bg-[#05070B] px-2 py-1.5 text-xs text-[#F4F7FC]"
                >
                  <option value="english">English</option>
                  <option value="banglish">Banglish</option>
                  <option value="bangla">Bengali</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------------- History & Memory Tab ----------------

interface HistoryProps {
  records: NotificationRecord[];
  onExportHistory: () => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

export const HistoryMemoryTab: React.FC<HistoryProps> = ({
  records,
  onExportHistory,
  onDeleteRecord,
  onClearHistory,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<NotificationCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<NotificationReplyStatus | 'all'>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = records
    .filter((r) => (catFilter === 'all' ? true : r.category === catFilter))
    .filter((r) => (statusFilter === 'all' ? true : r.replyStatus === statusFilter))
    .filter((r) => (unreadOnly ? !r.isRead : true))
    .filter((r) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        r.sender.toLowerCase().includes(q) ||
        r.appName.toLowerCase().includes(q) ||
        r.messagePreview.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (sort === 'newest' ? b.receivedAtMs - a.receivedAtMs : a.receivedAtMs - b.receivedAtMs));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">Notification History &amp; Memory</h2>
          <p className="text-xs text-[#8996A8]">
            Indexed PostgreSQL archive with deduplication and automatic retention pruning.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onExportHistory()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#151E29] px-3.5 py-2 text-xs font-medium text-[#F4F7FC] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          {confirmClear ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onClearHistory();
                  setConfirmClear(false);
                }}
                className="rounded-xl bg-[#FF4655] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs text-[#8996A8] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF4655]/30 bg-[#FF4655]/10 px-3.5 py-2 text-xs font-medium text-[#FF4655] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-[#8996A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sender, app, or message..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#101720] pl-9 pr-3 py-2 text-xs text-[#F4F7FC]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as NotificationCategory | 'all')}
          className="rounded-xl border border-white/[0.08] bg-[#101720] px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value="all">All categories</option>
          {(Object.entries(NOTIFICATION_CATEGORY_LABELS) as Array<[NotificationCategory, string]>).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as NotificationReplyStatus | 'all')}
          className="rounded-xl border border-white/[0.08] bg-[#101720] px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value="all">All reply statuses</option>
          {(Object.entries(REPLY_STATUS_LABELS) as Array<[NotificationReplyStatus, string]>).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
            className="flex-1 rounded-xl border border-white/[0.08] bg-[#101720] px-2.5 py-2 text-xs text-[#F4F7FC]"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#8996A8] whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="accent-[#00F5A0]"
            />
            <span>Unread</span>
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#101720] overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#8996A8]">No matching records found.</p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[#8996A8]">
                <th className="py-3 px-4 font-medium">App</th>
                <th className="py-3 px-4 font-medium">Sender</th>
                <th className="py-3 px-4 font-medium">Message</th>
                <th className="py-3 px-4 font-medium">Class</th>
                <th className="py-3 px-4 font-medium">Reply</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 text-[#F4F7FC] whitespace-nowrap">{r.appName}</td>
                  <td className="py-3 px-4 text-[#C6D0DE] whitespace-nowrap">{r.sender}</td>
                  <td className="py-3 px-4 text-[#8996A8] max-w-xs truncate">{r.messagePreview}</td>
                  <td className="py-3 px-4 text-[#00D9FF] whitespace-nowrap">
                    {NOTIFICATION_CATEGORY_LABELS[r.category]}
                  </td>
                  <td className="py-3 px-4 text-[#C6D0DE] whitespace-nowrap">
                    {REPLY_STATUS_LABELS[r.replyStatus]}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#8996A8] whitespace-nowrap">
                    {new Date(r.receivedAtMs).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void onDeleteRecord(r.id)}
                      aria-label={`Delete notification from ${r.sender}`}
                      className="text-[#8996A8] hover:text-[#FF4655] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ---------------- Privacy Center & Settings Tab ----------------

interface SettingsProps {
  settings: NotificationIntelligenceSettings;
  quota: QuotaSummaryPayload | null;
  nativeAndroid: boolean;
  listenerConnected: boolean;
  onSaveSettings: (patch: Partial<NotificationIntelligenceSettings>) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onClearSummaries: () => Promise<void>;
  onOpenAndroidSettings: () => void;
}

export const PrivacyAndSettingsTab: React.FC<SettingsProps> = ({
  settings,
  quota,
  nativeAndroid,
  listenerConnected,
  onSaveSettings,
  onClearHistory,
  onClearSummaries,
  onOpenAndroidSettings,
}) => {
  const [attrText, setAttrText] = useState(settings.replyAttributionText);

  const toggleRow = (
    label: string,
    desc: string,
    key: keyof NotificationIntelligenceSettings,
    checked: boolean,
    disabled = false
  ) => (
    <label
      className={`flex items-start justify-between gap-4 py-3 ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="space-y-0.5">
        <span className="text-sm font-medium text-[#F4F7FC]">{label}</span>
        <p className="text-xs text-[#8996A8]">{desc}</p>
      </div>
      <input
        type="checkbox"
        disabled={disabled}
        checked={checked}
        onChange={(e) => void onSaveSettings({ [key]: e.target.checked })}
        className="mt-1 h-4 w-4 accent-[#00F5A0] shrink-0"
      />
    </label>
  );

  return (
    <div className="space-y-6">
      {/* Privacy & Security Center */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00F5A0]" />
            <h2 className="font-display text-lg font-semibold text-[#F4F7FC]">Privacy &amp; Security Center</h2>
          </div>
          <span className="text-xs font-mono text-[#8996A8]">
            {nativeAndroid
              ? listenerConnected
                ? 'Notification Access: Granted'
                : 'Notification Access: Not Granted'
              : 'Platform: Web Console'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#8996A8]">
          FAIZA masks OTPs, PINs, card numbers, API tokens, and passwords locally before storage or AI processing. Sensitive notifications are never read aloud or sent to external AI models by default, and API keys stay strictly on the server.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#090D14] border border-white/[0.05] p-3.5 space-y-1">
            <span className="text-[#8996A8]">AI Processing Mode</span>
            <p className="text-[#F4F7FC] font-medium">
              {settings.privacyMode ? 'Local Filter Only' : 'Local Filter + AI Fallback'}
            </p>
          </div>
          <div className="rounded-xl bg-[#090D14] border border-white/[0.05] p-3.5 space-y-1">
            <span className="text-[#8996A8]">Storage Retention</span>
            <p className="text-[#F4F7FC] font-medium font-mono tabular-nums">{settings.retentionDays} days</p>
          </div>
          <div className="rounded-xl bg-[#090D14] border border-white/[0.05] p-3.5 space-y-1">
            <span className="text-[#8996A8]">Provider Pool</span>
            <p className="text-[#00F5A0] font-medium truncate">
              {quota?.hasHealthyProvider ? 'Healthy Fallback Active' : 'Local Fallback Active'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {nativeAndroid && (
            <button
              type="button"
              onClick={onOpenAndroidSettings}
              className="rounded-xl border border-white/[0.1] bg-[#151E29] px-3.5 py-2 text-xs text-[#F4F7FC] cursor-pointer"
            >
              Manage Android Permissions
            </button>
          )}
          <button
            type="button"
            onClick={() => void onClearSummaries()}
            className="rounded-xl border border-white/[0.1] bg-[#151E29] px-3.5 py-2 text-xs text-[#F4F7FC] cursor-pointer"
          >
            Clear AI Summaries
          </button>
          <button
            type="button"
            onClick={() => void onClearHistory()}
            className="rounded-xl border border-[#FF4655]/30 bg-[#FF4655]/10 px-3.5 py-2 text-xs text-[#FF4655] cursor-pointer"
          >
            Delete Notification History
          </button>
        </div>
      </section>

      {/* Complete Persistent Settings */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#101720] p-5 sm:p-6 divide-y divide-white/[0.06]">
        {toggleRow(
          'Master Notification Intelligence',
          'Enable or pause ingestion, classification, and rule processing.',
          'masterEnabled',
          settings.masterEnabled
        )}
        {toggleRow(
          'AI Deep Analysis',
          'Use configured multi-provider fallback to classify ambiguous non-sensitive messages.',
          'aiAnalysisEnabled',
          settings.aiAnalysisEnabled
        )}
        {toggleRow(
          'Privacy Mode (Local-Only)',
          'Disable external AI calls completely and use local filtering & digest summaries only.',
          'privacyMode',
          settings.privacyMode
        )}
        {toggleRow(
          'Sensitive Content Masking',
          'Redact OTP codes, PINs, card numbers, passwords, and API tokens automatically.',
          'maskSensitiveContent',
          settings.maskSensitiveContent
        )}
        {toggleRow(
          'Explicit Auto-Reply Consent',
          'Required before enabling unattended automatic replies or auto-send rules.',
          'autoReplyConsentAccepted',
          settings.autoReplyConsentAccepted
        )}
        {toggleRow(
          'Unattended Auto Reply',
          'Off by default. Requires explicit consent above and RemoteInput support on Android.',
          'autoReplyEnabled',
          settings.autoReplyEnabled,
          !settings.autoReplyConsentAccepted
        )}
        {toggleRow(
          'Voice Alerts (FAIZA TTS)',
          'Speak priority notifications aloud using the existing FAIZA Voice Engine.',
          'voiceAlertsEnabled',
          settings.voiceAlertsEnabled
        )}
        {toggleRow(
          'Mute Promotional Notifications',
          'Automatically silence promotional and marketing offers.',
          'mutePromotional',
          settings.mutePromotional
        )}
        {toggleRow(
          'Respect Quiet Hours',
          'Suppress voice alerts and unattended replies during your quiet window.',
          'quietHoursEnabled',
          settings.quietHoursEnabled
        )}
        {toggleRow(
          'Reply Attribution',
          'Append your optional attribution signature to generated replies.',
          'replyAttributionEnabled',
          settings.replyAttributionEnabled
        )}

        <div className="py-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1 text-xs text-[#8996A8]">
            <span>AI Confidence Threshold ({Math.round(settings.confidenceThreshold * 100)}%)</span>
            <input
              type="range"
              min="0.45"
              max="0.95"
              step="0.05"
              value={settings.confidenceThreshold}
              onChange={(e) => void onSaveSettings({ confidenceThreshold: Number(e.target.value) })}
              className="w-full accent-[#00F5A0]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#8996A8]">
            <span>Voice Speed ({settings.voiceSpeed}x)</span>
            <input
              type="range"
              min="0.75"
              max="1.75"
              step="0.05"
              value={settings.voiceSpeed}
              onChange={(e) => void onSaveSettings({ voiceSpeed: Number(e.target.value) })}
              className="w-full accent-[#00D9FF]"
            />
          </label>
          <label className="space-y-1 text-xs text-[#8996A8]">
            <span>History Retention (Days)</span>
            <input
              type="number"
              min={1}
              max={90}
              value={settings.retentionDays}
              onChange={(e) => void onSaveSettings({ retentionDays: Number(e.target.value) || 14 })}
              className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-1.5 text-sm text-[#F4F7FC] font-mono"
            />
          </label>
          <label className="space-y-1 text-xs text-[#8996A8]">
            <span>Primary AI Provider</span>
            <select
              value={settings.preferredProvider}
              onChange={(e) => void onSaveSettings({ preferredProvider: e.target.value })}
              className="w-full rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-1.5 text-sm text-[#F4F7FC]"
            >
              <option value="gemini">Gemini</option>
              <option value="deepseek">DeepSeek</option>
              <option value="groq">Groq</option>
              <option value="openrouter">OpenRouter</option>
              <option value="xai">xAI</option>
            </select>
          </label>
        </div>

        <div className="py-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <label className="flex-1 space-y-1 text-xs text-[#8996A8]">
            <span>Attribution Signature Text</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={attrText}
                onChange={(e) => setAttrText(e.target.value)}
                className="flex-1 rounded-xl border border-white/[0.09] bg-[#05070B] px-3 py-2 text-sm text-[#F4F7FC]"
              />
              <button
                type="button"
                onClick={() => void onSaveSettings({ replyAttributionText: attrText.trim() })}
                className="rounded-xl bg-[#151E29] border border-white/10 px-4 py-2 text-xs font-medium text-[#F4F7FC] cursor-pointer"
              >
                Save
              </button>
            </div>
          </label>
          <button
            type="button"
            onClick={() => void onSaveSettings(DEFAULT_NOTIFICATION_SETTINGS)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#151E29] px-4 py-2 text-xs font-medium text-[#8996A8] hover:text-[#F4F7FC] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Settings</span>
          </button>
        </div>
      </section>
    </div>
  );
};
