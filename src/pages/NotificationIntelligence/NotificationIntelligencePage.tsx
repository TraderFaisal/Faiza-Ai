import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  Clock,
  FileText,
  Grid,
  Inbox,
  LayoutDashboard,
  RefreshCw,
  Settings,
  ShieldAlert,
  SkipForward,
  Square,
  Volume2,
  Workflow,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import {
  notificationIntelClient,
  type QuotaSummaryPayload,
} from '../../services/notificationIntelligence/notificationClient.ts';
import { parseNotificationVoiceCommand } from '../../services/notificationIntelligence/classifierAndRules.ts';
import { voiceNotificationController } from '../../services/notificationIntelligence/voiceNotificationController.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type AppNotificationControl,
  type NotificationCategory,
  type NotificationInboxFilter,
  type NotificationIntelligenceSettings,
  type NotificationRecord,
  type NotificationReplyStyle,
  type NotificationRule,
  type NotificationRuleLog,
  type NotificationStats,
  type NotificationSummary,
  type NotificationSummaryWindow,
} from '../../types/notificationIntelligence.ts';
import type { AutoReplyLanguage } from '../../types/autoReply.ts';
import { IntelligenceHeroAndCharts } from '../../components/NotificationIntelligence/IntelligenceHeroAndCharts.tsx';
import { SmartInboxTab } from '../../components/NotificationIntelligence/SmartInboxTab.tsx';
import {
  RuleEngineTab,
  SummaryStudioTab,
} from '../../components/NotificationIntelligence/SummaryAndRulesTabs.tsx';
import {
  AppControlTab,
  HistoryMemoryTab,
  PrivacyAndSettingsTab,
} from '../../components/NotificationIntelligence/AppsHistoryPrivacyTabs.tsx';

type ActiveTab = 'dashboard' | 'inbox' | 'summary' | 'rules' | 'apps' | 'history' | 'settings';

const EMPTY_STATS: NotificationStats = {
  total: 0,
  todayTotal: 0,
  unread: 0,
  important: 0,
  urgent: 0,
  aiRepliesSent: 0,
  analyzed: 0,
  aiModelAnalyzed: 0,
  pendingActions: 0,
  sensitiveBlocked: 0,
  spamFiltered: 0,
  priorityDistribution: [
    { priority: 'urgent', count: 0 },
    { priority: 'high', count: 0 },
    { priority: 'normal', count: 0 },
    { priority: 'low', count: 0 },
    { priority: 'silent', count: 0 },
  ],
  categoryDistribution: [],
  appBreakdown: [],
  hourlyActivity: Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    count: 0,
  })),
};

const NAV_TABS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inbox', label: 'Smart Inbox', icon: Inbox },
  { id: 'summary', label: 'Summaries', icon: FileText },
  { id: 'rules', label: 'Rules', icon: Workflow },
  { id: 'apps', label: 'Apps', icon: Grid },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Privacy & Settings', icon: Settings },
];

export const NotificationIntelligencePage: React.FC = () => {
  const [tab, setTab] = useState<ActiveTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null);

  const [stats, setStats] = useState<NotificationStats>(EMPTY_STATS);
  const [settings, setSettings] = useState<NotificationIntelligenceSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [quota, setQuota] = useState<QuotaSummaryPayload | null>(null);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [allRecords, setAllRecords] = useState<NotificationRecord[]>([]);
  const [rules, setRules] = useState<NotificationRule[]>([]);
  const [ruleLogs, setRuleLogs] = useState<NotificationRuleLog[]>([]);
  const [summaries, setSummaries] = useState<NotificationSummary[]>([]);

  const [filter, setFilter] = useState<NotificationInboxFilter>('all');
  const [search, setSearch] = useState('');
  const [nativeAndroid, setNativeAndroid] = useState(false);
  const [listenerConnected, setListenerConnected] = useState(false);
  const [voiceState, setVoiceState] = useState(() => voiceNotificationController.getState());

  const notify = useCallback((msg: string, tone: 'ok' | 'warn' | 'err' = 'ok') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast((t) => (t?.msg === msg ? null : t)), 3600);
  }, []);

  const refreshAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError(null);
    try {
      const isNative = DeviceAutomationBridge.isNativeAndroid();
      setNativeAndroid(isNative);
      if (isNative) {
        const st = await DeviceAutomationBridge.getAutoReplyStatus().catch(() => null);
        setListenerConnected(Boolean(st?.notificationListenerConnected && !st?.missingPermissions?.includes('notifications')));
      } else {
        setListenerConnected(false);
      }

      const [statsRes, inboxRes, allRes, rulesRes, sumRes] = await Promise.all([
        notificationIntelClient.getStats(),
        notificationIntelClient.getHistory({ filter, search, pageSize: 100 }),
        notificationIntelClient.getHistory({ includeArchived: true, pageSize: 200 }),
        notificationIntelClient.getRules(),
        notificationIntelClient.getSummaries(),
      ]);

      setStats(statsRes.stats);
      setSettings(statsRes.settings);
      setQuota(statsRes.quota);
      setItems(inboxRes.items);
      setAllRecords(allRes.items);
      setRules(rulesRes.rules);
      setRuleLogs(rulesRes.logs);
      setSummaries(sumRes.summaries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Notification Intelligence.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, search]);

  useEffect(() => {
    void refreshAll(false);
  }, [refreshAll]);

  useEffect(() => {
    const unsub = voiceNotificationController.subscribe(() => {
      setVoiceState(voiceNotificationController.getState());
    });
    return unsub;
  }, []);

  // Bridge real incoming Android notifications directly into Notification Intelligence
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onIncoming = (evt: Event) => {
      const detail = (evt as CustomEvent<Record<string, unknown>>).detail;
      if (!detail) return;
      void notificationIntelClient
        .ingestNotification({
          externalKey: typeof detail.notificationKey === 'string' ? detail.notificationKey : undefined,
          packageName: String(detail.packageName || 'android.app'),
          sender: String(detail.sender || 'Unknown'),
          messageText: String(detail.messagePreview || ''),
          isGroup: Boolean(detail.isGroup),
          supportsRemoteInput: Boolean(detail.hasReplyAction),
          source: 'android_listener',
          receivedAtMs: typeof detail.timestamp === 'number' ? detail.timestamp : Date.now(),
        })
        .then(() => refreshAll(false))
        .catch(() => undefined);
    };
    window.addEventListener('faiza-incoming-message', onIncoming as EventListener);
    return () => window.removeEventListener('faiza-incoming-message', onIncoming as EventListener);
  }, [refreshAll]);

  const handleSaveSettings = async (patch: Partial<NotificationIntelligenceSettings>) => {
    try {
      const res = await notificationIntelClient.saveSettings(patch);
      setSettings(res.settings);
      notify('Settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'err');
    }
  };

  const handleToggleMaster = () => {
    void handleSaveSettings({ masterEnabled: !settings.masterEnabled });
  };

  const handleRunVoiceCommand = async (raw: string) => {
    const parsed = parseNotificationVoiceCommand(raw);
    if (!parsed.matched) {
      notify('Command not recognized. Try "summarize my notifications" or "show unread".', 'warn');
      return;
    }
    switch (parsed.action) {
      case 'pause_intelligence':
        await handleSaveSettings({ masterEnabled: false });
        return;
      case 'resume_intelligence':
        await handleSaveSettings({ masterEnabled: true });
        return;
      case 'mute_promotional':
        await handleSaveSettings({ mutePromotional: true });
        notify('Promotional notifications muted.');
        return;
      case 'show_unread':
        setFilter('all');
        setTab('inbox');
        notify('Switched to Smart Inbox.');
        return;
      case 'read_notifications':
        await voiceNotificationController.speakQueue(allRecords.filter((r) => !r.isRead), settings);
        notify('Reading unread notifications via FAIZA Voice Engine.');
        return;
      case 'read_important':
        await voiceNotificationController.speakQueue(
          allRecords.filter((r) => r.category === 'important' || r.category === 'urgent' || r.isPriorityPinned),
          settings
        );
        notify('Reading important notifications aloud.');
        return;
      case 'summarize_notifications': {
        setTab('summary');
        const res = await notificationIntelClient.generateSummary({
          window: 'today',
          language: settings.defaultSummaryLanguage,
        });
        setSummaries((prev) => [res.summary, ...prev]);
        await voiceNotificationController.speakSummary(res.summary, settings);
        return;
      }
      case 'reply_latest_whatsapp': {
        const wa = allRecords.find((r) => r.appId === 'whatsapp' && r.category !== 'security' && r.category !== 'financial');
        if (!wa) {
          notify('No eligible WhatsApp message found to reply to.', 'warn');
          return;
        }
        setTab('inbox');
        const reply = await notificationIntelClient.generateReply({ notificationId: wa.id, style: 'natural' });
        if (reply.ok && reply.replyText) {
          notify(`Draft prepared for ${wa.sender}.`);
          await refreshAll(false);
        } else {
          notify(reply.reason || 'Could not draft reply.', 'warn');
        }
        return;
      }
    }
  };

  const handleOpenAndroidSettings = () => {
    if (!nativeAndroid) {
      notify('Notification Access settings are available in the FAIZA Android APK.', 'warn');
      return;
    }
    void DeviceAutomationBridge.openNotificationListenerSettings();
  };

  const handleSendReply = async (record: NotificationRecord, replyText: string) => {
    if (nativeAndroid && record.supportsRemoteInput) {
      const res = await DeviceAutomationBridge.sendAutoReplyInline(record.externalKey, replyText);
      if (res.sent) {
        await notificationIntelClient.updateNotification(record.id, {
          replyStatus: 'sent',
          replySentText: replyText,
          replyDraft: replyText,
          replyError: '',
        });
        notify(`Reply dispatched to ${record.sender} via RemoteInput.`);
      } else {
        await notificationIntelClient.updateNotification(record.id, {
          replyStatus: res.error?.toLowerCase().includes('expire') ? 'expired' : 'failed',
          replyDraft: replyText,
          replyError: res.error || 'RemoteInput dispatch failed.',
        });
        notify(res.error || 'Inline reply was not accepted by the target app.', 'err');
      }
    } else {
      await notificationIntelClient.updateNotification(record.id, {
        replyStatus: 'awaiting_approval',
        replyDraft: replyText,
        replyError: nativeAndroid ? 'Target notification has no RemoteInput action.' : '',
      });
      notify('Reply saved as draft (Android RemoteInput required for direct sending).');
    }
    await refreshAll(false);
  };

  const handleExportHistory = async () => {
    try {
      const data = await notificationIntelClient.exportHistory();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `faiza-notifications-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Exported ${data.count} notification(s).`);
    } catch {
      notify('Failed to export history.', 'err');
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain scroll-smooth w-full bg-[#05070B] text-[#F4F7FC] pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Command Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#00F5A0]/25 via-[#00D9FF]/20 to-[#9B72FF]/20 border border-[#00F5A0]/35 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-[#00F5A0]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F7FC] truncate">
                FAIZA Notification Intelligence
              </h1>
              <p className="text-xs sm:text-sm text-[#8996A8] truncate">
                Your Personal AI Notification Command Center
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshAll(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#101720] px-3.5 py-2 text-xs font-medium text-[#F4F7FC] hover:border-[#00D9FF]/40 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#101720] px-3.5 py-2 text-xs font-medium text-[#F4F7FC] hover:border-[#00F5A0]/40 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>
        </header>

        {/* Active Voice Queue Controls */}
        {(voiceState.status === 'playing' || voiceState.status === 'loading' || voiceState.queueLength > 0) && (
          <div className="rounded-xl border border-[#00F5A0]/30 bg-[#0D161A] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#F4F7FC]">
              <Volume2 className="w-4 h-4 text-[#00F5A0]" />
              <span>
                {voiceState.currentItem
                  ? `Speaking: ${voiceState.currentItem.sender} (${voiceState.currentItem.appName})`
                  : 'FAIZA Voice Engine active'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {voiceState.isSpeakingQueue && (
                <button
                  type="button"
                  onClick={() => voiceNotificationController.skipNext(settings)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#151E29] px-2.5 py-1 text-xs text-[#F4F7FC] cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => voiceNotificationController.stop()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FF4655]/30 bg-[#FF4655]/10 px-2.5 py-1 text-xs text-[#FF4655] cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>Stop</span>
              </button>
            </div>
          </div>
        )}

        {/* Sticky Segmented Navigation Rail */}
        <nav
          aria-label="Notification Intelligence sections"
          className="sticky top-0 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[#05070B]/88 backdrop-blur-md border-b border-white/[0.06]"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {NAV_TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#151E29] text-[#00F5A0] border border-[#00F5A0]/40'
                      : 'text-[#8996A8] border border-transparent hover:text-[#F4F7FC] hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                  {t.id === 'inbox' && stats.unread > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-[#00D9FF]">{stats.unread}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {error && (
          <div className="rounded-xl border border-[#FF4655]/35 bg-[#FF4655]/10 px-4 py-3 text-xs text-[#FF4655] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-2xl ${
              toast.tone === 'err'
                ? 'border-[#FF4655]/40 bg-[#1B1014] text-[#FF4655]'
                : toast.tone === 'warn'
                  ? 'border-[#FFB547]/40 bg-[#1B160D] text-[#FFB547]'
                  : 'border-[#00F5A0]/40 bg-[#0D1A15] text-[#00F5A0]'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {/* Tab Content */}
        {tab === 'dashboard' && (
          <IntelligenceHeroAndCharts
            stats={stats}
            settings={settings}
            quota={quota}
            nativeAndroid={nativeAndroid}
            listenerConnected={listenerConnected}
            onToggleMaster={handleToggleMaster}
            onRunVoiceCommand={(txt) => void handleRunVoiceCommand(txt)}
            onOpenTab={(next) => setTab(next)}
            onOpenAndroidSettings={handleOpenAndroidSettings}
          />
        )}

        {tab === 'inbox' && (
          <SmartInboxTab
            items={items}
            loading={loading}
            filter={filter}
            search={search}
            settings={settings}
            nativeAndroid={nativeAndroid}
            onFilterChange={setFilter}
            onSearchChange={setSearch}
            onIngestTest={async (payload) => {
              const res = await notificationIntelClient.ingestNotification({ ...payload, source: 'user_input' });
              notify(
                res.deduplicated
                  ? 'Duplicate notification detected — kept existing entry.'
                  : `Classified as ${res.record.category}${res.record.wasMasked ? ' (sensitive content masked)' : ''}.`
              );
              await refreshAll(false);
            }}
            onUpdateItem={async (id, patch) => {
              await notificationIntelClient.updateNotification(id, patch);
              await refreshAll(false);
            }}
            onDeleteItem={async (id) => {
              await notificationIntelClient.deleteNotification(id);
              notify('Notification deleted.');
              await refreshAll(false);
            }}
            onAnalyzeItem={async (id) => {
              const res = await notificationIntelClient.analyzeNotification(id);
              notify(
                res.record.analysis?.analyzedBy === 'ai_model'
                  ? `AI classified as ${res.record.category} (${Math.round(res.record.confidence * 100)}%).`
                  : 'Local privacy classifier applied.'
              );
              await refreshAll(false);
            }}
            onGenerateReply={async (id, style: NotificationReplyStyle, includeAttribution: boolean) => {
              const res = await notificationIntelClient.generateReply({
                notificationId: id,
                style,
                includeAttribution,
              });
              if (res.ok && res.replyText) {
                notify(`Reply generated via ${res.provider || 'FAIZA AI'}.`);
                await refreshAll(false);
                return res.replyText;
              }
              notify(res.reason || 'Could not generate reply.', 'warn');
              return null;
            }}
            onSendReply={handleSendReply}
            onSpeakItem={(rec) => void voiceNotificationController.speakSingle(rec, settings)}
            onOpenApp={async (pkg, appName) => {
              if (!nativeAndroid) {
                notify(`Opening ${appName} directly requires the FAIZA Android app.`, 'warn');
                return;
              }
              const res = await DeviceAutomationBridge.launchApp(pkg);
              notify(res.launched ? `Opened ${appName}.` : `Could not open ${appName}.`, res.launched ? 'ok' : 'err');
            }}
            onSubmitFeedback={async (id, cat: NotificationCategory) => {
              await notificationIntelClient.submitFeedback(id, cat);
              notify('Classification feedback saved.');
              await refreshAll(false);
            }}
            onNotify={notify}
          />
        )}

        {tab === 'summary' && (
          <SummaryStudioTab
            summaries={summaries}
            settings={settings}
            onGenerateSummary={async (payload: {
              window: NotificationSummaryWindow;
              fromIso?: string;
              toIso?: string;
              language: AutoReplyLanguage;
            }) => {
              const res = await notificationIntelClient.generateSummary(payload);
              setSummaries((prev) => [res.summary, ...prev]);
              notify(
                res.summary.generatedBy === 'ai_model'
                  ? `AI summary generated via ${res.summary.providerUsed || 'AI core'}.`
                  : 'Local privacy summary generated.'
              );
              return res.summary;
            }}
            onQuickTestSummarize={async (sample) => {
              const pkg = sample.appName.toLowerCase().includes('gmail')
                ? 'com.google.android.gm'
                : sample.appName.toLowerCase().includes('telegram')
                  ? 'org.telegram.messenger'
                  : 'com.whatsapp';
              await notificationIntelClient.ingestNotification({
                packageName: pkg,
                appName: sample.appName,
                sender: sample.sender,
                messageText: sample.messageText,
                source: 'user_input',
              });
              const res = await notificationIntelClient.generateSummary({
                window: 'today',
                language: sample.language,
              });
              setSummaries((prev) => [res.summary, ...prev]);
              await refreshAll(false);
              notify(
                res.summary.generatedBy === 'ai_model'
                  ? `Alert AI test passed — summarized via ${res.summary.providerUsed || 'AI'}.`
                  : 'Alert AI test passed — grounded digest generated.'
              );
            }}
            onSpeakSummary={(s) => void voiceNotificationController.speakSummary(s, settings)}
            onClearSummaries={async () => {
              await notificationIntelClient.clearSummaries();
              setSummaries([]);
              notify('Saved summaries cleared.');
            }}
            onNotify={notify}
          />
        )}

        {tab === 'rules' && (
          <RuleEngineTab
            rules={rules}
            logs={ruleLogs}
            settings={settings}
            onAcceptConsent={() => handleSaveSettings({ autoReplyConsentAccepted: true })}
            onCreateRule={async (rule) => {
              await notificationIntelClient.createRule(rule);
              notify('Rule created.');
              await refreshAll(false);
            }}
            onUpdateRule={async (id, patch) => {
              await notificationIntelClient.updateRule(id, patch);
              await refreshAll(false);
            }}
            onDeleteRule={async (id) => {
              await notificationIntelClient.deleteRule(id);
              notify('Rule deleted.');
              await refreshAll(false);
            }}
            onTestRule={async (id, sample) => {
              const res = await notificationIntelClient.testRule(id, sample);
              await refreshAll(false);
              return `${res.matched ? 'Matched' : 'Did not match'} (${res.classifiedCategory}, ${Math.round(res.confidence * 100)}%) — ${res.reasons.join(' · ')}`;
            }}
          />
        )}

        {tab === 'apps' && (
          <AppControlTab
            records={allRecords}
            settings={settings}
            nativeAndroid={nativeAndroid}
            listenerConnected={listenerConnected}
            onUpdateAppControl={async (appId: string, patch: Partial<AppNotificationControl>) => {
              const merged = {
                ...settings.appControls,
                [appId]: { ...(settings.appControls[appId] || {}), ...patch },
              };
              await handleSaveSettings({ appControls: merged });
            }}
            onOpenAndroidSettings={handleOpenAndroidSettings}
          />
        )}

        {tab === 'history' && (
          <HistoryMemoryTab
            records={allRecords}
            onExportHistory={handleExportHistory}
            onDeleteRecord={async (id) => {
              await notificationIntelClient.deleteNotification(id);
              notify('Record deleted.');
              await refreshAll(false);
            }}
            onClearHistory={async () => {
              await notificationIntelClient.clearHistory();
              notify('Notification history cleared.');
              await refreshAll(false);
            }}
          />
        )}

        {tab === 'settings' && (
          <PrivacyAndSettingsTab
            settings={settings}
            quota={quota}
            nativeAndroid={nativeAndroid}
            listenerConnected={listenerConnected}
            onSaveSettings={handleSaveSettings}
            onClearHistory={async () => {
              await notificationIntelClient.clearHistory();
              notify('Notification history cleared.');
              await refreshAll(false);
            }}
            onClearSummaries={async () => {
              await notificationIntelClient.clearSummaries();
              setSummaries([]);
              notify('AI summaries cleared.');
            }}
            onOpenAndroidSettings={handleOpenAndroidSettings}
          />
        )}

        <footer className="pt-6 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8996A8]">
          <span>FAIZA Notification Intelligence</span>
          <span>Developed by Faisal Ahmed.</span>
        </footer>
      </div>
    </div>
  );
};

export default NotificationIntelligencePage;
