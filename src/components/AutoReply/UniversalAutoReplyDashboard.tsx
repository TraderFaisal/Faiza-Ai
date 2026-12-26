import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  MessageSquare,
  OctagonAlert,
  Power,
  RefreshCw,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import {
  autoReplyOrchestrator,
  type AutoReplySnapshot,
} from '../../services/autoReply/autoReplyOrchestrator.ts';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import { formatDateTime12h } from '../../utils/timeFormat.ts';
import { UniversalPermissionCenter } from '../Permissions/UniversalPermissionCenter.tsx';
import { AutoReplyRuleEditor } from './AutoReplyRuleEditor.tsx';
import { ReplyFailureDashboard } from './ReplyFailureDashboard.tsx';

type PanelTab = 'overview' | 'rules' | 'dashboard' | 'diagnostics';

export const UniversalAutoReplyDashboard: React.FC = () => {
  const [snap, setSnap] = useState<AutoReplySnapshot>(() => autoReplyOrchestrator.getSnapshot());
  const [tab, setTab] = useState<PanelTab>('overview');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [rebinding, setRebinding] = useState(false);
  const [diagNotice, setDiagNotice] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    return autoReplyOrchestrator.subscribe(setSnap);
  }, []);

  const {
    rules,
    history,
    processing,
    activeSender,
    quota,
    permissionStatus,
    nativeStatus,
    detectedCapabilities,
    messagingDiagnostics,
    lastError,
  } = snap;
  const active = rules.masterEnabled && !rules.masterKillSwitch;
  const isNative = DeviceAutomationBridge.isNativeAndroid();

  const stats = history.reduce(
    (acc, e) => {
      if (e.dismissed) return acc;
      acc[e.status] += 1;
      return acc;
    },
    { replied: 0, pending: 0, failed: 0, ignored: 0 }
  );

  const handleToggleAgent = async () => {
    if (toggling) return;
    setToggling(true);
    try {
      if (active) {
        await autoReplyOrchestrator.disableAgent(false);
      } else {
        const res = await autoReplyOrchestrator.enableAgent();
        if (!res.ok && res.needsConsent) {
          setConsentChecked(false);
          setConsentOpen(true);
        } else if (!res.ok && res.needsWizard) {
          setWizardOpen(true);
        }
      }
    } finally {
      setToggling(false);
    }
  };

  const handleConfirmConsentAndEnable = async () => {
    if (!consentChecked || toggling) return;
    setToggling(true);
    try {
      await autoReplyOrchestrator.grantConsent();
      setConsentOpen(false);
      const res = await autoReplyOrchestrator.enableAgent();
      if (!res.ok && res.needsWizard) {
        setWizardOpen(true);
      }
    } finally {
      setToggling(false);
    }
  };

  const handleInspectNotifications = async () => {
    if (inspecting) return;
    setInspecting(true);
    try {
      await autoReplyOrchestrator.inspectActiveNotificationCapabilities();
    } finally {
      setInspecting(false);
    }
  };

  const handleRebindListener = async () => {
    if (rebinding) return;
    setRebinding(true);
    try {
      const res = await autoReplyOrchestrator.rebindNotificationListener();
      setDiagNotice(res.message);
    } finally {
      setRebinding(false);
    }
  };

  const toggleApp = (appId: string) => {
    const exists = rules.enabledAppIds.includes(appId);
    const next = exists
      ? rules.enabledAppIds.filter((id) => id !== appId)
      : [...rules.enabledAppIds, appId];
    const patch: Parameters<typeof autoReplyOrchestrator.updateRules>[0] = { enabledAppIds: next };
    if (appId === 'other') {
      patch.allowOtherCompatibleApps = !exists;
    }
    void autoReplyOrchestrator.updateRules(patch);
  };

  const notifAccessOk = Boolean(permissionStatus?.notificationAccess);
  const listenerOk = Boolean(permissionStatus?.notificationListenerConnected || nativeStatus?.notificationListenerConnected);

  return (
    <div className="space-y-5 text-slate-100">
      {/* Main Crimson Neon Header */}
      <div className="p-5 rounded-2xl bg-[#0B070A] border border-red-500/40 shadow-[0_0_28px_rgba(220,38,38,0.14)] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-red-500" />
              <h2 className="font-display text-lg font-semibold text-white">
                Universal Smart Auto Reply Agent
              </h2>
            </div>
            <p className="text-xs text-slate-300 max-w-2xl">
              Detects incoming Android messaging notifications via official NotificationListenerService,
              generates contextual AI replies with multi-provider failover, and dispatches replies via inline RemoteInput where supported.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={toggling}
              onClick={() => void handleToggleAgent()}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-red-600 border-red-400 text-white hover:bg-red-500'
                  : 'bg-black/60 border-red-500/45 text-red-200 hover:bg-red-500/15'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>{active ? 'Auto Reply Enabled' : 'Enable Auto Reply'}</span>
            </button>

            <button
              type="button"
              onClick={() => void autoReplyOrchestrator.triggerKillSwitch()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs font-semibold hover:bg-rose-900/70"
            >
              <OctagonAlert className="w-4 h-4" />
              <span>Emergency Stop</span>
            </button>

            <button
              type="button"
              onClick={() => void autoReplyOrchestrator.refreshAll()}
              className="min-h-[44px] inline-flex items-center justify-center px-3 rounded-xl border border-white/15 bg-black/40 text-slate-300 hover:text-white"
              aria-label="Refresh status"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status & Processing Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Replied', value: stats.replied, color: 'text-emerald-300' },
            { label: 'Pending Drafts', value: stats.pending, color: 'text-amber-300' },
            { label: 'Failed', value: stats.failed, color: 'text-red-400' },
            { label: 'Ignored / Guarded', value: stats.ignored, color: 'text-slate-300' },
          ].map((s) => (
            <div
              key={s.label}
              className="px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10"
            >
              <div className="text-[11px] text-slate-400">{s.label}</div>
              <div className={`text-xl font-bold tabular-nums font-mono ${s.color}`}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {rules.masterKillSwitch && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <OctagonAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Master Kill Switch is engaged. All incoming automation is halted.</span>
            </div>
            <button
              type="button"
              onClick={() => void autoReplyOrchestrator.releaseKillSwitch()}
              className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-white font-semibold"
            >
              Release Kill Switch
            </button>
          </div>
        )}

        {processing && (
          <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
            <Activity className="w-4 h-4 animate-pulse shrink-0" />
            <span>Processing message from {activeSender || 'messaging app'}…</span>
          </div>
        )}

        {lastError && !rules.masterKillSwitch && (
          <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{lastError}</span>
          </div>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Apps & Status', icon: MessageSquare },
            { id: 'rules', label: 'Rules Editor', icon: Sliders },
            { id: 'dashboard', label: 'Reply & Failure Dashboard', icon: Activity },
            { id: 'diagnostics', label: 'Messaging Diagnostics', icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isCurrent = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'border-red-500 bg-red-500/20 text-white'
                  : 'border-white/10 bg-[#0D0A0E] text-slate-300 hover:border-red-500/40'
              }`}
            >
              <Icon className="w-4 h-4 text-red-400" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          {/* Permission & API Quota Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-red-400" />
                  <span>Android Permission Status</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  className="min-h-[36px] px-3 rounded-lg border border-red-500/40 text-xs font-semibold text-red-200 hover:bg-red-500/15"
                >
                  Open Setup Wizard
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Runtime Mode</span>
                  <span className="font-mono text-slate-200">
                    {isNative ? 'Native Android APK' : 'Web Preview (APK required to send)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Notification Access</span>
                  <span className={notifAccessOk ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                    {notifAccessOk ? (listenerOk ? 'Granted & Connected' : 'Granted (Rebinding)') : 'Not Granted'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Battery Optimization</span>
                  <span className={permissionStatus?.batteryOptimizationIgnored ? 'text-emerald-300' : 'text-amber-300'}>
                    {permissionStatus?.batteryOptimizationIgnored ? 'Unrestricted' : 'May restrict background'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">User Consent</span>
                  <span className={rules.consentAccepted ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                    {rules.consentAccepted ? 'Accepted' : 'Required before enabling'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {rules.consentAccepted && (
                  <button
                    type="button"
                    onClick={() => void autoReplyOrchestrator.revokeConsent()}
                    className="min-h-[34px] px-2.5 rounded-lg border border-white/15 text-[11px] text-slate-300 hover:border-red-500/40"
                  >
                    Revoke Consent
                  </button>
                )}
                <button
                  type="button"
                  disabled={inspecting}
                  onClick={() => void handleInspectNotifications()}
                  className="min-h-[34px] px-2.5 rounded-lg border border-red-500/35 text-[11px] font-medium text-red-200 hover:bg-red-500/15 disabled:opacity-50"
                >
                  {inspecting ? 'Inspecting…' : 'Inspect Live Reply Actions'}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                {nativeStatus?.osRestrictionNote ||
                  'Android OEM battery optimization may pause background listeners; uninterrupted operation cannot be guaranteed by the OS.'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-red-400" />
                  <span>AI Provider Quota Status</span>
                </h3>
                <span className={quota.hasHealthyProvider ? 'text-xs font-semibold text-emerald-300' : 'text-xs font-semibold text-amber-300'}>
                  {quota.hasHealthyProvider ? 'Failover Ready' : 'Key Required'}
                </span>
              </div>
              <p className="text-xs text-slate-300">{quota.summary}</p>
              {quota.activeProviders.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {quota.activeProviders.map((p) => (
                    <div
                      key={p.provider}
                      className="px-2.5 py-2 rounded-lg border border-white/10 bg-black/40 text-[11px]"
                    >
                      <div className="font-semibold text-white truncate">{p.label}</div>
                      <div className="font-mono text-slate-400 tabular-nums">
                        {p.enabled
                          ? p.healthyKeys > 0 || p.hasEnvKey
                            ? `${p.healthyKeys + (p.hasEnvKey ? 1 : 0)} healthy`
                            : p.rateLimitedOrCooldownKeys > 0
                              ? 'Cooldown'
                              : 'No key'
                          : 'Disabled'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Notification Reply Capability Inspection */}
          {detectedCapabilities && (
            <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">Live Notification Reply Action Inspection</h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {detectedCapabilities.listenerConnected ? 'Listener Connected' : 'Offline / APK Required'}
                </span>
              </div>
              {detectedCapabilities.note && (
                <p className="text-[11px] text-amber-200">{detectedCapabilities.note}</p>
              )}
              {detectedCapabilities.apps.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  No active messaging notifications with inspectable actions were found.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {detectedCapabilities.apps.map((item) => (
                    <div
                      key={item.packageName}
                      className="p-2.5 rounded-lg border border-white/10 bg-black/45 space-y-1"
                    >
                      <div className="font-mono text-[11px] text-white truncate">{item.packageName}</div>
                      <div
                        className={`text-[11px] font-semibold ${
                          item.allowFreeFormInput ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {item.allowFreeFormInput
                          ? 'Free-form RemoteInput Ready'
                          : item.hasRemoteInput
                            ? 'Preset Reply Only'
                            : 'No Inline Reply Action'}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {item.notificationCount} active
                        {item.hasGroupConversation ? ' · Group' : ''}
                        {item.hasSensitiveNotification ? ' · Sensitive blocked' : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* App Compatibility Cards */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">App Compatibility Registry</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {AUTO_REPLY_APP_REGISTRY.map((app) => {
                const enabled = rules.enabledAppIds.includes(app.id);
                const supportsSend = app.canSendInlineReply;
                return (
                  <div
                    key={app.id}
                    className={`p-4 rounded-xl border bg-[#0D0A0E] flex flex-col justify-between gap-3 ${
                      enabled ? 'border-red-500/45' : 'border-white/10'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white">{app.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {app.primaryPackage || 'Dynamic compatible package'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleApp(app.id)}
                          className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold border ${
                            enabled
                              ? 'bg-red-600/80 border-red-400 text-white'
                              : 'bg-black/40 border-white/15 text-slate-400'
                          }`}
                        >
                          {enabled ? 'Enabled' : 'Off'}
                        </button>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                          supportsSend ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {supportsSend ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{app.mechanismLabel}</span>
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {app.limitationNote}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <AutoReplyRuleEditor
          rules={rules}
          onUpdate={(patch) => void autoReplyOrchestrator.updateRules(patch)}
          onPreviewReply={(input) => autoReplyOrchestrator.previewReply(input)}
        />
      )}

      {tab === 'dashboard' && (
        <ReplyFailureDashboard
          entries={history}
          onApproveSend={(entry, draft) => autoReplyOrchestrator.approveAndSendEntry(entry, draft)}
          onRetry={(entry) => autoReplyOrchestrator.retryEntry(entry)}
          onOpenApp={(entry) => autoReplyOrchestrator.openAppForEntry(entry)}
          onDismiss={(id) => autoReplyOrchestrator.dismissEntry(id)}
          onClearHistory={() => autoReplyOrchestrator.clearHistory()}
        />
      )}

      {tab === 'diagnostics' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0D0A0E] border border-red-500/30 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Messaging Diagnostics (Privacy-Safe)</h3>
              <p className="text-[11px] text-slate-400">
                Tracks service health and failure reasons without storing API keys, tokens, OTPs, or private message text.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={rebinding}
                onClick={() => void handleRebindListener()}
                className="min-h-[38px] px-3 rounded-lg border border-red-500/40 text-red-200 hover:bg-red-500/15 font-semibold disabled:opacity-50"
              >
                {rebinding ? 'Rebinding…' : 'Rebind Listener'}
              </button>
              <button
                type="button"
                onClick={() => void autoReplyOrchestrator.refreshDiagnostics()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-white/15 text-slate-200 hover:border-red-500/40"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Diagnostics</span>
              </button>
            </div>
          </div>

          {diagNotice && (
            <div className="p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-100">
              {diagNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[
              {
                label: 'Notification Listener',
                value: messagingDiagnostics?.notificationListenerStatus ?? (listenerOk ? 'Connected' : 'Disconnected'),
                ok: (messagingDiagnostics?.notificationListenerStatus ?? (listenerOk ? 'Connected' : 'Disconnected')) === 'Connected',
              },
              {
                label: 'Accessibility Service',
                value:
                  messagingDiagnostics?.accessibilityServiceStatus ??
                  (permissionStatus?.accessibility && permissionStatus?.accessibilityConnected ? 'Enabled' : 'Disabled'),
                ok:
                  (messagingDiagnostics?.accessibilityServiceStatus ??
                    (permissionStatus?.accessibility && permissionStatus?.accessibilityConnected ? 'Enabled' : 'Disabled')) === 'Enabled',
              },
              {
                label: 'Incoming Message Detection',
                value: messagingDiagnostics?.incomingDetectionStatus ?? 'Idle',
                ok: messagingDiagnostics?.incomingDetectionStatus === 'Working',
              },
              {
                label: 'AI Reply Generation',
                value: messagingDiagnostics?.aiReplyStatus ?? 'Idle',
                ok: messagingDiagnostics?.aiReplyStatus === 'Working',
              },
              {
                label: 'RemoteInput Availability',
                value: messagingDiagnostics?.remoteInputStatus ?? 'Unknown',
                ok: messagingDiagnostics?.remoteInputStatus === 'Supported',
              },
              {
                label: 'Message Sending',
                value: messagingDiagnostics?.messageSendStatus ?? 'Idle',
                ok: messagingDiagnostics?.messageSendStatus === 'Success',
              },
            ].map((row) => (
              <div key={row.label} className="p-3 rounded-xl border border-white/10 bg-black/45 space-y-1">
                <div className="text-[11px] text-slate-400">{row.label}</div>
                <div
                  className={`text-sm font-semibold ${
                    row.ok
                      ? 'text-emerald-300'
                      : row.value === 'Idle' || row.value === 'Unknown'
                        ? 'text-slate-300'
                        : 'text-amber-300'
                  }`}
                >
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl border border-white/10 bg-black/40 space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Last Incoming (UTC+6)</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {messagingDiagnostics?.lastIncomingTimestamp
                    ? formatDateTime12h(messagingDiagnostics.lastIncomingTimestamp)
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Last Reply (UTC+6)</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {messagingDiagnostics?.lastReplyTimestamp
                    ? formatDateTime12h(messagingDiagnostics.lastReplyTimestamp)
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Target Application</span>
                <span className="font-mono text-slate-200 truncate">
                  {messagingDiagnostics?.lastTargetAppName || messagingDiagnostics?.lastTargetPackage || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Last Delivery Mechanism</span>
                <span className="font-mono text-slate-200">{messagingDiagnostics?.lastMechanism || 'NONE'}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-white/10 bg-black/40 space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Detected / Replied / Failed</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {messagingDiagnostics?.incomingCount ?? 0} / {messagingDiagnostics?.repliedCount ?? 0} /{' '}
                  {messagingDiagnostics?.failedCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Duplicates Skipped</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {messagingDiagnostics?.duplicateSkippedCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Sensitive / OTP Blocked</span>
                <span className="font-mono text-emerald-300 tabular-nums">
                  {messagingDiagnostics?.sensitiveBlockedCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Failure Category</span>
                <span className="font-mono text-amber-300">
                  {messagingDiagnostics?.lastFailureCategory || 'None'}
                </span>
              </div>
            </div>
          </div>

          {(messagingDiagnostics?.lastFailureReason || messagingDiagnostics?.lastError) && (
            <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-950/30 space-y-1">
              <div className="text-[11px] font-semibold text-amber-200">Last Failure Reason / Error</div>
              <div className="text-xs text-amber-100">
                {messagingDiagnostics.lastFailureReason || messagingDiagnostics.lastError}
              </div>
            </div>
          )}

          {!isNative && (
            <div className="p-3 rounded-xl border border-white/10 bg-black/50 text-[11px] text-slate-300">
              Web preview mode: live NotificationListenerService health, Kotlin unit tests, and Android APK compilation require the Android APK built via GitHub Actions and installed on a physical Android device.
            </div>
          )}
        </div>
      )}

      {consentOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Universal Auto Reply Consent"
        >
          <div className="w-full max-w-lg rounded-2xl border border-red-500/45 bg-[#09070B] p-5 space-y-4 text-xs text-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-red-400 shrink-0" />
                <h3 className="text-sm font-semibold text-white">Explicit Auto Reply Consent</h3>
              </div>
              <button
                type="button"
                onClick={() => setConsentOpen(false)}
                className="text-slate-400 hover:text-white"
                aria-label="Close consent dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-slate-300 list-disc pl-5 leading-relaxed">
              <li>FAIZA reads incoming notifications only for apps you explicitly enable after Android Notification Access is granted.</li>
              <li>Replies are dispatched strictly via official Android Notification RemoteInput actions — never using SMS permissions for chat apps.</li>
              <li>OTP, banking, password, verification, and group chat notifications are blocked automatically by default.</li>
              <li>Minimal redacted history is stored locally with retention pruning, and you can stop instantly with Emergency Stop or Revoke Consent.</li>
            </ul>
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-white/10 bg-black/45 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-red-500 shrink-0"
              />
              <span className="text-slate-100">
                I understand how notification reading and inline RemoteInput replies work, and I explicitly authorize FAIZA to enable Universal Auto Reply.
              </span>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConsentOpen(false)}
                className="min-h-[42px] px-4 rounded-lg border border-white/15 text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!consentChecked || toggling}
                onClick={() => void handleConfirmConsentAndEnable()}
                className="min-h-[42px] px-4 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-45 text-white font-semibold"
              >
                Grant Consent &amp; Enable
              </button>
            </div>
          </div>
        </div>
      )}

      {wizardOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Permission Setup Wizard"
        >
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-red-500/45 bg-[#09070B] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <span className="text-sm font-semibold text-white">
                Universal Agent Permission Center &amp; Setup Wizard
              </span>
              <button
                type="button"
                onClick={() => {
                  setWizardOpen(false);
                  void autoReplyOrchestrator.refreshAll();
                }}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:text-white"
                aria-label="Close setup wizard"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <UniversalPermissionCenter />
          </div>
        </div>
      )}
    </div>
  );
};
