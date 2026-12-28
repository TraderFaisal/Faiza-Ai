import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Mic,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type {
  NotificationIntelligenceSettings,
  NotificationPriority,
  NotificationStats,
} from '../../types/notificationIntelligence.ts';
import type { QuotaSummaryPayload } from '../../services/notificationIntelligence/notificationClient.ts';

interface Props {
  stats: NotificationStats;
  settings: NotificationIntelligenceSettings;
  quota: QuotaSummaryPayload | null;
  nativeAndroid: boolean;
  listenerConnected: boolean;
  onToggleMaster: () => void;
  onRunVoiceCommand: (text: string) => void;
  onOpenTab: (tab: 'inbox' | 'summary' | 'rules' | 'apps' | 'history' | 'settings') => void;
  onOpenAndroidSettings: () => void;
}

const PRIORITY_COLORS: Record<NotificationPriority, { label: string; color: string }> = {
  urgent: { label: 'Urgent', color: '#FF4655' },
  high: { label: 'High', color: '#FFB547' },
  normal: { label: 'Normal', color: '#00D9FF' },
  low: { label: 'Low', color: '#527BFF' },
  silent: { label: 'Silent', color: '#64748B' },
};

export const IntelligenceHeroAndCharts: React.FC<Props> = ({
  stats,
  settings,
  quota,
  nativeAndroid,
  listenerConnected,
  onToggleMaster,
  onRunVoiceCommand,
  onOpenTab,
  onOpenAndroidSettings,
}) => {
  const [voiceInput, setVoiceInput] = useState('');
  const maxHourCount = Math.max(1, ...stats.hourlyActivity.map((h) => h.count));
  const totalPriority = Math.max(
    1,
    stats.priorityDistribution.reduce((sum, p) => sum + p.count, 0)
  );
  const maxAppCount = Math.max(1, ...(stats.appBreakdown.map((a) => a.count) || [1]));
  const healthyProviders = quota?.activeProviders.filter(
    (p) => p.enabled && (p.healthyKeys > 0 || p.hasEnvKey)
  ).length ?? 0;

  const submitVoice = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = voiceInput.trim();
    if (!cleaned) return;
    onRunVoiceCommand(cleaned);
    setVoiceInput('');
  };

  return (
    <div className="space-y-6">
      {/* Futuristic AI Hero Card */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#101720] via-[#0D131C] to-[#090D14] p-6 sm:p-8 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)]">
        {/* Controlled emerald/cyan ambient illumination */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-12 h-72 w-72 rounded-full bg-[#00F5A0]/[0.09] blur-[88px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#00D9FF]/[0.07] blur-[84px]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00F5A0]/40 to-transparent" />

        <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 items-center">
          <div className="space-y-5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#8996A8]">
              <span className={settings.masterEnabled ? 'text-[#00F5A0]' : 'text-[#FFB547]'}>
                {settings.masterEnabled ? 'Intelligence Active' : 'Intelligence Paused'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {nativeAndroid
                  ? listenerConnected
                    ? 'Android Listener Connected'
                    : 'Notification Access Required'
                  : 'Web Command Console'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#00D9FF]">
                {healthyProviders > 0 ? `${healthyProviders} AI Provider(s) Ready` : 'Local Filter Mode'}
              </span>
            </div>

            <div className="space-y-2 max-w-2xl">
              <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#F4F7FC] [text-wrap:balance]">
                {settings.masterEnabled
                  ? `${stats.todayTotal} notification${stats.todayTotal === 1 ? '' : 's'} processed today`
                  : 'Notification monitoring is paused'}
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#8996A8]">
                Local-first privacy masking runs before any AI analysis. Sensitive OTPs, passwords, and financial alerts stay protected and never trigger automatic replies.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onToggleMaster}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F5A0] ${
                  settings.masterEnabled
                    ? 'bg-[#00F5A0] text-[#05070B] hover:bg-[#1CFFAE] shadow-[0_0_24px_rgba(0,245,160,0.28)]'
                    : 'bg-[#151E29] text-[#F4F7FC] border border-white/15 hover:border-[#00F5A0]/50'
                }`}
              >
                {settings.masterEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{settings.masterEnabled ? 'Pause Intelligence' : 'Resume Intelligence'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTab('inbox')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#151E29]/80 px-4 py-2.5 text-sm font-medium text-[#F4F7FC] hover:border-[#00D9FF]/40 hover:bg-[#182331] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Smart Inbox</span>
              </button>

              {nativeAndroid && !listenerConnected && (
                <button
                  type="button"
                  onClick={onOpenAndroidSettings}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#FFB547]/40 bg-[#FFB547]/10 px-4 py-2.5 text-sm font-medium text-[#FFB547] hover:bg-[#FFB547]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Grant Access</span>
                </button>
              )}
            </div>
          </div>

          {/* Subtle Animated AI Core Visualization */}
          <div className="flex items-center justify-center lg:pr-2">
            <div className="relative h-44 w-44 sm:h-48 sm:w-48 flex items-center justify-center">
              <svg
                viewBox="0 0 200 200"
                className="h-full w-full"
                role="img"
                aria-label="FAIZA Notification Intelligence Core Visualizer"
              >
                <defs>
                  <linearGradient id="niRingEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#00F5A0" stopOpacity={settings.masterEnabled ? '0.9' : '0.3'} />
                    <stop offset="55%" stopColor="#00D9FF" stopOpacity={settings.masterEnabled ? '0.6' : '0.2'} />
                    <stop offset="100%" stopColor="#9B72FF" stopOpacity={settings.masterEnabled ? '0.35' : '0.1'} />
                  </linearGradient>
                  <radialGradient id="niCoreGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={settings.masterEnabled ? '#00F5A0' : '#FFB547'} stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#05070B" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="100" cy="100" r="88" fill="url(#niCoreGlow)" />
                <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                <g
                  className={settings.masterEnabled ? 'origin-center animate-[spin_22s_linear_infinite] motion-reduce:animate-none' : ''}
                  style={{ transformOrigin: '100px 100px' }}
                >
                  <circle
                    cx="100"
                    cy="100"
                    r="72"
                    fill="none"
                    stroke="url(#niRingEmerald)"
                    strokeWidth="1.75"
                    strokeDasharray="110 38 40 28"
                    strokeLinecap="round"
                  />
                </g>
                <g
                  className={settings.masterEnabled ? 'origin-center animate-[spin_16s_linear_infinite_reverse] motion-reduce:animate-none' : ''}
                  style={{ transformOrigin: '100px 100px' }}
                >
                  <circle
                    cx="100"
                    cy="100"
                    r="56"
                    fill="none"
                    stroke="#00D9FF"
                    strokeOpacity={settings.masterEnabled ? '0.45' : '0.18'}
                    strokeWidth="1.25"
                    strokeDasharray="48 24 14 24"
                  />
                </g>
                <circle cx="100" cy="100" r="38" fill="#0B1119" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-semibold text-[#F4F7FC] tabular-nums">
                  {stats.unread}
                </span>
                <span className="text-[11px] font-medium text-[#8996A8]">Unread</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Live Database-Backed KPI Metrics */}
      <section aria-label="Notification Statistics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Notifications', value: stats.total, accent: '#F4F7FC', sub: `${stats.todayTotal} today` },
          { label: 'Unread', value: stats.unread, accent: '#00D9FF', sub: 'Active inbox' },
          { label: 'Important', value: stats.important, accent: '#FFB547', sub: `${stats.urgent} urgent` },
          { label: 'AI Replies Sent', value: stats.aiRepliesSent, accent: '#00F5A0', sub: 'Verified dispatch' },
          { label: 'Analyzed', value: stats.analyzed, accent: '#9B72FF', sub: `${stats.aiModelAnalyzed} deep AI` },
          { label: 'Pending Actions', value: stats.pendingActions, accent: '#527BFF', sub: `${stats.sensitiveBlocked} masked` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-white/[0.07] bg-[#101720] p-4 flex flex-col justify-between gap-2 transition-colors hover:border-white/[0.14]"
          >
            <span className="text-xs font-medium text-[#8996A8]">{kpi.label}</span>
            <span
              className="font-mono text-2xl font-semibold tabular-nums leading-none"
              style={{ color: kpi.accent }}
            >
              {kpi.value}
            </span>
            <span className="text-[11px] text-[#8996A8]/80 font-mono tabular-nums">{kpi.sub}</span>
          </div>
        ))}
      </section>

      {/* Voice Command Bar */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#0D131C] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
            <Mic className="w-4 h-4 text-[#00F5A0]" />
            <span>Voice Notification Command</span>
          </div>
          <span className="text-xs text-[#8996A8]">English &amp; Banglish · Uses FAIZA Voice Engine</span>
        </div>
        <form onSubmit={submitVoice} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={voiceInput}
            onChange={(e) => setVoiceInput(e.target.value)}
            placeholder='Try "FAIZA, summarize my notifications" or "read my important messages"'
            className="flex-1 min-w-0 rounded-xl border border-white/[0.09] bg-[#05070B] px-4 py-2.5 text-sm text-[#F4F7FC] placeholder:text-[#8996A8]/60 focus:outline-none focus:border-[#00F5A0]/50"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#151E29] border border-[#00F5A0]/35 px-4 py-2.5 text-sm font-medium text-[#00F5A0] hover:bg-[#00F5A0]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Run Command</span>
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {[
            'Read my notifications',
            'Summarize my notifications',
            'Read my important messages',
            'Show my unread notifications',
            'Mute promotional notifications',
            'Reply to the latest WhatsApp message',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onRunVoiceCommand(preset)}
              className="rounded-lg border border-white/[0.08] bg-[#101720] px-3 py-1.5 text-xs text-[#8996A8] hover:text-[#F4F7FC] hover:border-[#00D9FF]/35 transition-colors whitespace-nowrap cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>
      </section>

      {/* 4 Compact Analytics Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Today's Activity Overview */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#00F5A0]" />
              <h3 className="text-sm font-semibold text-[#F4F7FC]">Today&apos;s Activity Overview</h3>
            </div>
            <span className="font-mono text-xs text-[#8996A8] tabular-nums">
              {stats.todayTotal} events (24h)
            </span>
          </div>
          <div className="h-32 flex items-end gap-1" role="img" aria-label="Hourly notification activity chart">
            {stats.hourlyActivity.map((bucket) => {
              const heightPct = bucket.count === 0 ? 4 : Math.max(12, Math.round((bucket.count / maxHourCount) * 100));
              return (
                <div
                  key={bucket.hour}
                  title={`${bucket.label}: ${bucket.count} notification(s)`}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                >
                  <div
                    className="w-full rounded-t-sm transition-all duration-200"
                    style={{
                      height: `${heightPct}%`,
                      background:
                        bucket.count > 0
                          ? 'linear-gradient(180deg, #00F5A0 0%, #00D9FF 100%)'
                          : 'rgba(255,255,255,0.06)',
                      opacity: bucket.count > 0 ? 0.9 : 0.7,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between font-mono text-[10px] text-[#8996A8] tabular-nums">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>

        {/* Priority Distribution */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#00D9FF]" />
              <h3 className="text-sm font-semibold text-[#F4F7FC]">Priority Distribution</h3>
            </div>
            <span className="font-mono text-xs text-[#8996A8] tabular-nums">{stats.total} total</span>
          </div>
          <div className="space-y-3">
            {stats.priorityDistribution.map((entry) => {
              const meta = PRIORITY_COLORS[entry.priority];
              const pct = stats.total > 0 ? Math.round((entry.count / totalPriority) * 100) : 0;
              return (
                <div key={entry.priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#F4F7FC]">{meta.label}</span>
                    <span className="font-mono text-[#8996A8] tabular-nums">
                      {entry.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* App-Wise Notification Analytics */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F4F7FC]">App-Wise Analytics</h3>
            <button
              type="button"
              onClick={() => onOpenTab('apps')}
              className="text-xs text-[#00D9FF] hover:underline cursor-pointer"
            >
              Manage Apps
            </button>
          </div>
          {stats.appBreakdown.length === 0 ? (
            <p className="text-xs text-[#8996A8] py-6">
              No notifications recorded yet. Once notifications arrive from Android or you log a test notification in Smart Inbox, app-wise analytics will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.appBreakdown.slice(0, 5).map((app) => {
                const widthPct = Math.max(6, Math.round((app.count / maxAppCount) * 100));
                return (
                  <div key={app.appId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-[#F4F7FC] truncate">{app.appName}</span>
                      <span className="font-mono text-[#8996A8] tabular-nums whitespace-nowrap shrink-0">
                        {app.count} · {app.unread} unread · {app.repliesSent} sent
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#527BFF] to-[#00D9FF]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Processing Statistics */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#101720] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#9B72FF]" />
              <h3 className="text-sm font-semibold text-[#F4F7FC]">AI Processing Breakdown</h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('settings')}
              className="text-xs text-[#9B72FF] hover:underline cursor-pointer"
            >
              Privacy Center
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Local Filter Pass', val: Math.max(0, stats.analyzed - stats.aiModelAnalyzed), color: '#00D9FF' },
              { label: 'Deep AI Classified', val: stats.aiModelAnalyzed, color: '#9B72FF' },
              { label: 'Sensitive Masked', val: stats.sensitiveBlocked, color: '#FFB547' },
              { label: 'Promo / Spam Filtered', val: stats.spamFiltered, color: '#FF4655' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-[#090D14] border border-white/[0.05] p-3.5 space-y-1">
                <span className="text-[11px] text-[#8996A8]">{item.label}</span>
                <div className="font-mono text-xl font-semibold tabular-nums" style={{ color: item.color }}>
                  {item.val}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#8996A8] pt-1">
            <Volume2 className="w-3.5 h-3.5 text-[#00F5A0] shrink-0" />
            <span>
              {settings.voiceAlertsEnabled
                ? `Voice alerts active (${settings.voiceLanguage}, ${settings.voiceSpeed}x) · Sensitive audio blocked`
                : 'Voice alerts are off · On-demand read aloud available'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
