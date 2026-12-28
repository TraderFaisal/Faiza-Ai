import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Languages,
  Layers,
  OctagonAlert,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import {
  computeAppCompatibilityStatus,
  getAllMessagingAdapters,
  selectBestExecutionStrategy,
} from '../../../services/autoReply/appAdapters.ts';
import { autoReplyOrchestrator, type AutoReplySnapshot } from '../../../services/autoReply/autoReplyOrchestrator.ts';
import { DeviceAutomationBridge } from '../../../services/automation/DeviceAutomationBridge.ts';
import type { AutomationQueueTask } from '../../../services/automation/AutomationQueue.ts';
import type { InstalledAppInfo } from '../../../services/automation/types.ts';
import {
  DEFAULT_SIGNATURE_TEXT,
  type AppExecutionStrategy,
  type AutoReplyContactRule,
  type AutoReplyLanguage,
  type AutoReplyMode,
  type AutoReplyPersonality,
  type AutoReplyReplyLength,
} from '../../../types/autoReply.ts';
import {
  CollapsibleCard,
  CompatBadge,
  ConfirmDialog,
  HUB_CARD,
  HUB_INPUT,
  ToggleSwitch,
} from './HubPrimitives.tsx';

export type HubScreenId =
  | 'dashboard'
  | 'auto-reply'
  | 'compatibility'
  | 'contacts'
  | 'personality'
  | 'planner'
  | 'monitor'
  | 'history'
  | 'diagnostics'
  | 'permissions'
  | 'safety'
  | 'providers';

interface SharedProps {
  snap: AutoReplySnapshot;
  tasks: AutomationQueueTask[];
  onNavigate: (screen: HubScreenId) => void;
  onNotice: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

export const AutomationDashboardScreen: React.FC<SharedProps> = ({
  snap,
  tasks,
  onNavigate,
  onNotice,
}) => {
  const { emergencyStopAll } = useFaiza();
  const { rules, history, quota, nativeStatus, permissionStatus } = snap;
  const [confirmKill, setConfirmKill] = useState(false);

  const stats = useMemo(() => {
    let replied = 0;
    let pending = 0;
    let failed = 0;
    let ignored = 0;
    for (const h of history) {
      if (h.dismissed) continue;
      if (h.status === 'replied') replied += 1;
      else if (h.status === 'pending') pending += 1;
      else if (h.status === 'failed') failed += 1;
      else ignored += 1;
    }
    const attempts = replied + failed;
    const successRate = attempts > 0 ? Math.round((replied / attempts) * 100) : 100;
    return { replied, pending, failed, ignored, successRate, hasAttempts: attempts > 0 };
  }, [history]);

  const runningTasks = tasks.filter(
    (t) =>
      t.state === 'RUNNING' ||
      t.state === 'PLANNING' ||
      t.state === 'VERIFYING' ||
      t.state === 'RECOVERING'
  );
  const queuedTasks = tasks.filter((t) => t.state === 'QUEUED');
  const failedTasksCount = tasks.filter((t) => t.state === 'FAILED').length + stats.failed;
  const connectedAppsCount = rules.enabledAppIds.length;

  const masterAutomationActive = !rules.masterKillSwitch && !rules.globalAutomationPaused;
  const notifGranted = Boolean(permissionStatus?.notificationAccess);
  const accConnected = Boolean(permissionStatus?.accessibilityConnected);

  return (
    <div className="space-y-4">
      {/* 3 Independent Master Toggles + Kill Switch */}
      <div className={`${HUB_CARD} p-4 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Automation Command Center</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Independent master controls for Universal Auto Reply and App Automation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmKill(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600/90 hover:bg-rose-500 text-white min-h-[36px]"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            <span>Emergency Kill Switch</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-cyan-400/25 bg-[#050914]/75">
            <ToggleSwitch
              accent="cyan"
              checked={masterAutomationActive}
              label="Master Automation"
              description={masterAutomationActive ? 'System armed & ready' : 'Paused or kill-switched'}
              onChange={async (next) => {
                if (next) {
                  await autoReplyOrchestrator.updateRules({
                    masterKillSwitch: false,
                    globalAutomationPaused: false,
                  });
                  onNotice('Master Automation armed.', 'ok');
                } else {
                  await autoReplyOrchestrator.pauseAutomation();
                  onNotice('Master Automation paused safely.', 'warn');
                }
              }}
            />
          </div>

          <div className="p-3 rounded-xl border border-violet-400/25 bg-[#050914]/75">
            <ToggleSwitch
              accent="violet"
              checked={rules.masterEnabled}
              label="Universal Auto Reply"
              description={
                rules.consentAccepted
                  ? `Mode: ${rules.autoReplyMode}`
                  : 'Consent required in Auto Reply tab'
              }
              onChange={async (next) => {
                if (next) {
                  const res = await autoReplyOrchestrator.enableAgent();
                  if (!res.ok) {
                    onNotice(res.message || 'Enable consent & permissions first.', 'warn');
                    if (res.needsConsent || res.needsWizard) onNavigate('auto-reply');
                  } else {
                    onNotice('Universal Auto Reply enabled.', 'ok');
                  }
                } else {
                  await autoReplyOrchestrator.disableAgent(false);
                  onNotice('Universal Auto Reply turned off.', 'ok');
                }
              }}
            />
          </div>

          <div className="p-3 rounded-xl border border-emerald-400/25 bg-[#050914]/75">
            <ToggleSwitch
              accent="emerald"
              checked={rules.masterAppAutomationEnabled}
              label="Universal App Automation"
              description={
                rules.masterAppAutomationEnabled
                  ? `Up to ${rules.taskSettings.maxSteps} steps/task`
                  : 'Task execution disabled'
              }
              onChange={async (next) => {
                await autoReplyOrchestrator.updateRules({ masterAppAutomationEnabled: next });
                onNotice(
                  next ? 'Universal App Automation enabled.' : 'Universal App Automation disabled.',
                  next ? 'ok' : 'warn'
                );
              }}
            />
          </div>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            label: 'Active Tasks',
            value: runningTasks.length,
            accent: 'text-cyan-300',
            sub: `${queuedTasks.length} queued`,
          },
          {
            label: 'Success Rate',
            value: stats.hasAttempts ? `${stats.successRate}%` : '—',
            accent: 'text-emerald-300',
            sub: `${stats.replied} verified`,
          },
          {
            label: 'Failed Counter',
            value: failedTasksCount,
            accent: failedTasksCount > 0 ? 'text-rose-300' : 'text-slate-300',
            sub: `${stats.failed} replies · ${tasks.filter((t) => t.state === 'FAILED').length} tasks`,
          },
          {
            label: 'Connected Apps',
            value: connectedAppsCount,
            accent: 'text-violet-300',
            sub: 'Enabled adapters',
          },
          {
            label: 'Awaiting Approval',
            value: stats.pending,
            accent: 'text-amber-300',
            sub: 'Safe draft queue',
          },
          {
            label: 'Blocked Safely',
            value: stats.ignored,
            accent: 'text-cyan-200',
            sub: 'OTP, spam, loops',
          },
        ].map((kpi) => (
          <div key={kpi.label} className={`${HUB_CARD} p-3.5`}>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">{kpi.label}</p>
            <p className={`text-2xl font-bold font-mono mt-1 ${kpi.accent}`}>{kpi.value}</p>
            <p className="text-[10px] text-slate-500 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Status Row: Running Monitor, AI Provider, Permissions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className={`${HUB_CARD} p-4 space-y-2.5`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Running Automations Monitor</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('monitor')}
              className="text-[10px] text-cyan-300 hover:underline"
            >
              Open
            </button>
          </div>
          {runningTasks.length === 0 ? (
            <p className="text-[11px] text-slate-400">
              Idle — no active device tasks running right now.
            </p>
          ) : (
            <div className="space-y-1.5">
              {runningTasks.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  className="p-2 rounded-lg border border-cyan-400/20 bg-[#050914]/70 text-[11px]"
                >
                  <p className="font-medium text-slate-100 truncate">{t.command}</p>
                  <p className="text-[10px] font-mono text-cyan-300 mt-0.5">
                    {t.state} · Step {t.currentStep}/{t.totalSteps || t.maxSteps}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${HUB_CARD} p-4 space-y-2.5`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <span>AI Provider Status</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('providers')}
              className="text-[10px] text-violet-300 hover:underline"
            >
              Configure
            </button>
          </div>
          <p className="text-[11px] text-slate-300">{quota.summary}</p>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
            <span className="px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/10 text-cyan-200">
              Primary: {rules.providerSettings.primaryProvider}
            </span>
            <span className="px-2 py-0.5 rounded border border-violet-400/35 bg-violet-500/10 text-violet-200">
              Fallback: {rules.providerSettings.secondaryProvider}
            </span>
          </div>
        </div>

        <div className={`${HUB_CARD} p-4 space-y-2.5`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              <span>Permission Status</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('permissions')}
              className="text-[10px] text-emerald-300 hover:underline"
            >
              Manage
            </button>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Notification Listener</span>
              <span className={notifGranted ? 'text-emerald-300 font-mono' : 'text-amber-300 font-mono'}>
                {notifGranted ? 'GRANTED' : DeviceAutomationBridge.isNativeAndroid() ? 'MISSING' : 'WEB'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Accessibility Service</span>
              <span className={accConnected ? 'text-emerald-300 font-mono' : 'text-amber-300 font-mono'}>
                {accConnected ? 'CONNECTED' : DeviceAutomationBridge.isNativeAndroid() ? 'OFF' : 'WEB'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Foreground Service</span>
              <span className={nativeStatus?.running ? 'text-emerald-300 font-mono' : 'text-slate-400 font-mono'}>
                {nativeStatus?.running ? 'RUNNING' : 'STOPPED'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmKill}
        title="Engage Emergency Kill Switch?"
        message="All running automations and Universal Auto Reply will halt immediately. Pending drafts are kept safely until you resume."
        confirmLabel="Kill Switch"
        onCancel={() => setConfirmKill(false)}
        onConfirm={async () => {
          setConfirmKill(false);
          await autoReplyOrchestrator.triggerKillSwitch();
          void emergencyStopAll('Emergency Stop from Command Center');
          onNotice('Emergency Kill Switch engaged.', 'err');
        }}
      />
    </div>
  );
};

export const AppCompatibilityScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const adapters = useMemo(() => getAllMessagingAdapters(), []);
  const [inspecting, setInspecting] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [installedApps, setInstalledApps] = useState<InstalledAppInfo[]>([]);
  const [query, setQuery] = useState('');
  const { rules, detectedCapabilities, permissionStatus, history } = snap;
  const isNative = DeviceAutomationBridge.isNativeAndroid();
  const notifGranted = Boolean(permissionStatus?.notificationAccess);
  const accConnected = Boolean(permissionStatus?.accessibilityConnected);

  useEffect(() => {
    let active = true;
    void DeviceAutomationBridge.getInstalledApps()
      .then((list) => {
        if (active && Array.isArray(list)) setInstalledApps(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const appStatsMap = useMemo(() => {
    const map: Record<string, { lastSuccess?: string; failures: number }> = {};
    for (const h of history) {
      if (!map[h.appId]) map[h.appId] = { failures: 0 };
      if (h.status === 'replied' && (!map[h.appId].lastSuccess || h.timestamp > map[h.appId].lastSuccess!)) {
        map[h.appId].lastSuccess = h.timestamp;
      }
      if (h.status === 'failed') map[h.appId].failures += 1;
    }
    return map;
  }, [history]);

  const handleInspect = async () => {
    setInspecting(true);
    try {
      const res = await autoReplyOrchestrator.inspectActiveNotificationCapabilities();
      onNotice(
        res.notificationAccess
          ? `Inspected ${res.apps.length} active notification app(s).`
          : res.note || 'Enable Notification Access on Android to inspect live RemoteInput capabilities.',
        res.notificationAccess ? 'ok' : 'warn'
      );
    } finally {
      setInspecting(false);
    }
  };

  const handleDiscoverInstalled = async () => {
    setDiscovering(true);
    try {
      const list = await DeviceAutomationBridge.getInstalledApps();
      setInstalledApps(list);
      onNotice(
        list.length > 0
          ? `Discovered ${list.length} installed app(s) via Android-compliant package visibility.`
          : isNative
            ? 'No apps returned by PackageManager.'
            : 'Installed app discovery requires the FAIZA Android APK.',
        list.length > 0 ? 'ok' : 'warn'
      );
    } finally {
      setDiscovering(false);
    }
  };

  const filteredAdapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return adapters;
    return adapters.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.packages.some((p) => p.toLowerCase().includes(q))
    );
  }, [adapters, query]);

  const toggleApp = async (appId: string, next: boolean) => {
    const enabledSet = new Set(rules.enabledAppIds);
    if (next) enabledSet.add(appId);
    else enabledSet.delete(appId);
    await autoReplyOrchestrator.updateRules({ enabledAppIds: Array.from(enabledSet) });
    await autoReplyOrchestrator.setAppOverride(appId, { enabled: next, autoReplyEnabled: next });
    onNotice(`${appId} auto-reply ${next ? 'enabled' : 'disabled'}.`, 'ok');
  };

  const STRATEGIES: Array<{ id: AppExecutionStrategy; label: string }> = [
    { id: 'official_api', label: 'Official API' },
    { id: 'remote_input', label: 'Notification RemoteInput' },
    { id: 'accessibility', label: 'Accessibility UI Automation' },
    { id: 'manual_fallback', label: 'Manual Fallback' },
  ];

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>App Compatibility Center &amp; Per-App Settings</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Honest capability labels: apps are never marked FULL SUPPORT without verified live permissions and RemoteInput.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleDiscoverInstalled()}
              disabled={discovering}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25 disabled:opacity-50"
            >
              <Smartphone className={`w-3.5 h-3.5 ${discovering ? 'animate-pulse' : ''}`} />
              <span>Scan Installed Apps ({installedApps.length})</span>
            </button>
            <button
              type="button"
              onClick={() => void handleInspect()}
              disabled={inspecting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${inspecting ? 'animate-spin' : ''}`} />
              <span>Inspect Live RemoteInput</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter messaging apps by name or package ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[#050914] border border-white/15 text-slate-100"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filteredAdapters.map((adapter) => {
          const isEnabled = rules.enabledAppIds.includes(adapter.id);
          const ov = rules.perAppSettings?.[adapter.id] || {};
          const liveMatch = detectedCapabilities?.apps.find((a) =>
            adapter.packages.some((p) => p.toLowerCase() === a.packageName.toLowerCase())
          );
          const installedMatch = installedApps.find((ia) =>
            adapter.packages.some((p) => p.toLowerCase() === ia.packageName.toLowerCase())
          );
          const compatLabel = computeAppCompatibilityStatus({
            adapter,
            notificationAccessGranted: notifGranted,
            accessibilityConnected: accConnected,
            hasLiveRemoteInput: liveMatch?.hasRemoteInput,
            isNativeAndroid: isNative,
            accessibilityFallbackOptIn: rules.enableAccessibilityFallback,
          });
          const bestStrategy = selectBestExecutionStrategy({
            requested: ov.executionStrategy,
            adapter,
            notificationAccessGranted: notifGranted,
            accessibilityConnected: accConnected,
            hasLiveRemoteInput: liveMatch?.hasRemoteInput,
            allowAccessibilityFallback: rules.enableAccessibilityFallback,
          });
          const appHist = appStatsMap[adapter.id] || { failures: 0 };

          return (
            <CollapsibleCard
              key={adapter.id}
              title={adapter.name}
              subtitle={
                adapter.packages.length > 0
                  ? `${adapter.packages[0]}${installedMatch ? ' · Installed' : ''}`
                  : 'Dynamic unlisted apps'
              }
              icon={
                <div className="w-9 h-9 rounded-xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center text-xs font-bold text-cyan-200">
                  {adapter.name.slice(0, 2).toUpperCase()}
                </div>
              }
              badge={<CompatBadge label={compatLabel} />}
            >
              {/* Capability Status Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono">
                <div className="p-2 rounded-lg border border-white/10 bg-[#050914]/70">
                  <span className="text-slate-400 block">Notification Listener</span>
                  <span className={notifGranted ? 'text-emerald-300' : 'text-amber-300'}>
                    {notifGranted ? 'READY' : 'PERMISSION REQ.'}
                  </span>
                </div>
                <div className="p-2 rounded-lg border border-white/10 bg-[#050914]/70">
                  <span className="text-slate-400 block">Accessibility</span>
                  <span className={accConnected ? 'text-emerald-300' : 'text-slate-400'}>
                    {accConnected ? 'CONNECTED' : 'OFF'}
                  </span>
                </div>
                <div className="p-2 rounded-lg border border-white/10 bg-[#050914]/70">
                  <span className="text-slate-400 block">RemoteInput</span>
                  <span className={adapter.supportsRemoteInput ? 'text-cyan-300' : 'text-amber-300'}>
                    {liveMatch
                      ? liveMatch.hasRemoteInput
                        ? 'VERIFIED LIVE'
                        : 'NONE IN NOTIF.'
                      : adapter.supportsRemoteInput
                        ? 'SUPPORTED'
                        : 'DETECTION ONLY'}
                  </span>
                </div>
                <div className="p-2 rounded-lg border border-white/10 bg-[#050914]/70">
                  <span className="text-slate-400 block">Failures / Last OK</span>
                  <span className="text-slate-200">
                    {ov.failureCount ?? appHist.failures} err ·{' '}
                    {appHist.lastSuccess ? new Date(appHist.lastSuccess).toLocaleDateString() : 'Never'}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-400">{adapter.adapterNotes}</p>

              {/* Execution Strategy Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400">
                    Execution Strategy (Active: <span className="text-cyan-300 font-mono">{bestStrategy}</span>)
                  </span>
                  <select
                    value={ov.executionStrategy || bestStrategy}
                    onChange={(e) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, {
                        executionStrategy: e.target.value as AppExecutionStrategy,
                      })
                    }
                    className={HUB_INPUT}
                  >
                    {STRATEGIES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-slate-400">Cooldown (s)</span>
                    <input
                      type="number"
                      min={5}
                      max={3600}
                      value={ov.cooldownSeconds ?? rules.cooldownSeconds}
                      onChange={(e) =>
                        void autoReplyOrchestrator.setAppOverride(adapter.id, {
                          cooldownSeconds: Number(e.target.value) || rules.cooldownSeconds,
                        })
                      }
                      className={HUB_INPUT}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Max / chat</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={ov.maxRepliesPerConversation ?? rules.maxRepliesPerConversation}
                      onChange={(e) =>
                        void autoReplyOrchestrator.setAppOverride(adapter.id, {
                          maxRepliesPerConversation: Number(e.target.value) || rules.maxRepliesPerConversation,
                        })
                      }
                      className={HUB_INPUT}
                    />
                  </label>
                </div>
              </div>

              {/* 10 Independent Per-App Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.appAutomationEnabled !== false}
                    label="Enable App Automation"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { appAutomationEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    accent="emerald"
                    checked={isEnabled && ov.autoReplyEnabled !== false}
                    label="Enable Auto Reply"
                    onChange={(v) => void toggleApp(adapter.id, v)}
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    accent="violet"
                    checked={ov.aiReplyEnabled !== false}
                    label="Enable AI Reply Generation"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { aiReplyEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.contactRulesEnabled !== false}
                    label="Enable Contact Rules"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { contactRulesEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    accent="amber"
                    checked={ov.groupReplyEnabled === true}
                    label="Enable Group Reply"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { groupReplyEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.contextMemoryEnabled !== false}
                    label="Enable Context Memory"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { contextMemoryEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.smartDelayEnabled ?? rules.smartDelayEnabled}
                    label="Enable Smart Delay"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { smartDelayEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.replyVerificationEnabled !== false}
                    label="Enable Reply Verification"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { replyVerificationEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    checked={ov.automationRecoveryEnabled !== false}
                    label="Enable Automation Recovery"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, { automationRecoveryEnabled: v })
                    }
                  />
                </div>
                <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/65">
                  <ToggleSwitch
                    accent="violet"
                    checked={ov.personalityPreservationEnabled !== false}
                    label="Preserve AI Personality"
                    onChange={(v) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, {
                        personalityPreservationEnabled: v,
                      })
                    }
                  />
                </div>
              </div>
            </CollapsibleCard>
          );
        })}
      </div>
    </div>
  );
};

export const ContactRulesScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { rules } = snap;
  const adapters = useMemo(() => getAllMessagingAdapters(), []);
  const [contactName, setContactName] = useState('');
  const [appId, setAppId] = useState('all');
  const [mode, setMode] = useState<'allow' | 'block'>('allow');
  const [preferredLanguage, setPreferredLanguage] = useState<AutoReplyLanguage | ''>('');
  const [preferredPersonality, setPreferredPersonality] = useState<AutoReplyPersonality | ''>('');
  const [tone, setTone] = useState('');
  const [customReply, setCustomReply] = useState('');
  const [customInstructions, setCustomInstructions] = useState('');
  const [replyDelaySeconds, setReplyDelaySeconds] = useState(2);
  const [cooldownSeconds, setCooldownSeconds] = useState(20);
  const [maxReplies, setMaxReplies] = useState(5);
  const [requireApproval, setRequireApproval] = useState(true);
  const [blockAutomation, setBlockAutomation] = useState(false);
  const [knownInput, setKnownInput] = useState('');

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = contactName.trim();
    if (!clean) return;
    const rule: AutoReplyContactRule = {
      id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contactName: clean,
      appId,
      mode,
      autoReplyEnabled: mode !== 'block',
      preferredLanguage: preferredLanguage || undefined,
      preferredPersonality: preferredPersonality || undefined,
      tone: tone.trim() || undefined,
      customReply: customReply.trim() || undefined,
      customInstructions: customInstructions.trim() || undefined,
      replyDelaySeconds,
      cooldownSeconds,
      maxReplies,
      allowlisted: mode === 'allow',
      requireApproval,
      blockAutomation,
    };
    await autoReplyOrchestrator.updateRules({
      contactRules: [rule, ...rules.contactRules],
    });
    setContactName('');
    setCustomReply('');
    setCustomInstructions('');
    onNotice(`Saved contact rule for "${clean}".`, 'ok');
  };

  const removeRule = async (id: string) => {
    await autoReplyOrchestrator.updateRules({
      contactRules: rules.contactRules.filter((r) => r.id !== id),
    });
  };

  const addKnown = async () => {
    const clean = knownInput.trim();
    if (!clean) return;
    await autoReplyOrchestrator.updateRules({
      knownContacts: Array.from(new Set([...rules.knownContacts, clean])),
    });
    setKnownInput('');
    onNotice(`Added "${clean}" to allowlist.`, 'ok');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void addRule(e)} className={`${HUB_CARD} p-4 space-y-3`}>
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-400" />
          <span>Contact Rules Manager</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Exact contact name..."
            className={HUB_INPUT}
          />
          <select value={appId} onChange={(e) => setAppId(e.target.value)} className={HUB_INPUT}>
            <option value="all">All Messaging Apps</option>
            {adapters.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value === 'block' ? 'block' : 'allow')}
            className={HUB_INPUT}
          >
            <option value="allow">Allowlist &amp; Auto-Reply</option>
            <option value="block">Block Contact</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as AutoReplyLanguage | '')}
            className={HUB_INPUT}
          >
            <option value="">Default / Auto language</option>
            <option value="bangla">Bangla (বাংলা)</option>
            <option value="banglish">Banglish</option>
            <option value="english">English</option>
          </select>
          <select
            value={preferredPersonality}
            onChange={(e) => setPreferredPersonality(e.target.value as AutoReplyPersonality | '')}
            className={HUB_INPUT}
          >
            <option value="">Default personality</option>
            <option value="normal">Normal</option>
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="business_assistant">Business Assistant</option>
            <option value="girlfriend">Sweet Companion</option>
          </select>
          <input
            type="text"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            placeholder="Reply tone (e.g., respectful, brief)..."
            className={HUB_INPUT}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Delay (s)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={replyDelaySeconds}
              onChange={(e) => setReplyDelaySeconds(Math.max(0, Math.min(120, Number(e.target.value) || 0)))}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Cooldown (s)</span>
            <input
              type="number"
              min={5}
              max={3600}
              value={cooldownSeconds}
              onChange={(e) => setCooldownSeconds(Math.max(5, Math.min(3600, Number(e.target.value) || 20)))}
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Max Replies</span>
            <input
              type="number"
              min={1}
              max={100}
              value={maxReplies}
              onChange={(e) => setMaxReplies(Math.max(1, Math.min(100, Number(e.target.value) || 5)))}
              className={HUB_INPUT}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <input
            type="text"
            value={customReply}
            onChange={(e) => setCustomReply(e.target.value)}
            placeholder="Optional fixed custom reply..."
            className={HUB_INPUT}
          />
          <input
            type="text"
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
            placeholder="Optional custom AI instructions..."
            className={HUB_INPUT}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <ToggleSwitch
            accent="amber"
            checked={requireApproval}
            label="Require Approval Before Sending"
            onChange={setRequireApproval}
          />
          <ToggleSwitch
            accent="rose"
            checked={blockAutomation}
            label="Block All Automation for Contact"
            onChange={setBlockAutomation}
          />
        </div>

        <button
          type="submit"
          disabled={!contactName.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45 min-h-[38px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Contact Rule</span>
        </button>
      </form>

      <div className={`${HUB_CARD} p-4 space-y-2.5`}>
        <h4 className="text-xs font-semibold text-slate-200">
          Configured Contact Rules ({rules.contactRules.length})
        </h4>
        {rules.contactRules.length === 0 ? (
          <p className="text-xs text-slate-500">No per-contact overrides added yet.</p>
        ) : (
          <div className="space-y-2">
            {rules.contactRules.map((cr) => (
              <div
                key={cr.id}
                className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl border border-white/10 bg-[#050914]/70 text-xs"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full shrink-0 border border-cyan-400/35 bg-cyan-500/15 flex items-center justify-center text-[11px] font-bold text-cyan-200">
                    {cr.contactName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-slate-100 truncate">
                      {cr.contactName}{' '}
                      <span
                        className={
                          cr.mode === 'block' || cr.blockAutomation ? 'text-rose-400' : 'text-emerald-400'
                        }
                      >
                        ({cr.blockAutomation ? 'automation blocked' : cr.mode})
                      </span>
                    </p>
                    <p className="text-[10px] text-slate-400">
                      App: {cr.appId} · Delay: {cr.replyDelaySeconds ?? rules.replyDelaySeconds}s · Cooldown:{' '}
                      {cr.cooldownSeconds ?? rules.cooldownSeconds}s · Max: {cr.maxReplies ?? rules.maxRepliesPerConversation}
                      {cr.requireApproval ? ' · Approval Req.' : ''}
                    </p>
                    {(cr.preferredLanguage || cr.preferredPersonality || cr.tone || cr.customInstructions) && (
                      <p className="text-[10px] text-violet-300/90 truncate">
                        {[cr.preferredLanguage, cr.preferredPersonality, cr.tone, cr.customInstructions]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {cr.customReply && (
                      <p className="text-[10px] text-emerald-300/90 truncate">Custom: "{cr.customReply}"</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void removeRule(cr.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-rose-400"
                  aria-label="Remove contact rule"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <UserCheck className="w-4 h-4 text-violet-400" />
            <span>Known Contacts Allowlist</span>
          </div>
          <ToggleSwitch
            accent="violet"
            checked={rules.ignoreUnknownContacts}
            label="Ignore unknown contacts"
            onChange={(v) => void autoReplyOrchestrator.updateRules({ ignoreUnknownContacts: v })}
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={knownInput}
            onChange={(e) => setKnownInput(e.target.value)}
            placeholder="Add trusted contact name..."
            className={`flex-1 text-xs ${HUB_INPUT}`}
          />
          <button
            type="button"
            onClick={() => void addKnown()}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
          >
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {rules.knownContacts.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() =>
                void autoReplyOrchestrator.updateRules({
                  knownContacts: rules.knownContacts.filter((c) => c !== name),
                })
              }
              className="px-2 py-1 rounded text-[11px] border border-white/15 bg-white/5 text-slate-200 hover:border-rose-400/50"
            >
              {name} ×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AiPersonalityScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { rules } = snap;
  const [sampleMsg, setSampleMsg] = useState('Vai kemon achen? Ajke meeting koytay?');
  const [previewOut, setPreviewOut] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const REPLY_MODES: Array<{ id: AutoReplyMode; label: string; desc: string }> = [
    { id: 'OFF', label: 'OFF', desc: 'Disable auto replies' },
    { id: 'MANUAL_APPROVAL', label: 'MANUAL APPROVAL', desc: 'Drafts wait for review' },
    { id: 'SMART_AUTO_REPLY', label: 'SMART AUTO REPLY', desc: 'AI replies within rules' },
    { id: 'CUSTOM_RULES', label: 'CUSTOM RULES', desc: 'Fixed/keyword replies only' },
  ];

  const runPreview = async () => {
    if (!sampleMsg.trim() || busy) return;
    setBusy(true);
    try {
      const res = await autoReplyOrchestrator.previewReply({
        appId: 'whatsapp',
        sender: 'Preview Contact',
        messageText: sampleMsg.trim(),
      });
      if (res.ok && res.replyText) {
        setPreviewOut(res.replyText);
        setPreviewMeta(
          `Detected: ${res.detectedLanguage || rules.language} · Provider: ${res.provider || 'AI'} · Safety: ${res.safetyClassification?.level || 'safe'}`
        );
      } else {
        setPreviewOut(null);
        setPreviewMeta(res.reason || 'Could not generate preview.');
        onNotice(res.reason || 'Preview failed.', 'warn');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${HUB_CARD} p-4 space-y-4`}>
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <Languages className="w-4 h-4 text-cyan-400" />
          <span>Universal Auto Reply Mode, Language &amp; Personality</span>
        </h3>

        {/* 4-Way Reply Mode Selector */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {REPLY_MODES.map((m) => {
            const active = rules.autoReplyMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => void autoReplyOrchestrator.setAutoReplyMode(m.id)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-cyan-400/60 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-cyan-100'
                    : 'border-white/10 bg-[#050914]/70 text-slate-400 hover:border-cyan-400/35'
                }`}
              >
                <p className="text-[11px] font-mono font-bold">{m.label}</p>
                <p className="text-[10px] opacity-80 mt-0.5">{m.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Fallback Language</span>
            <select
              value={rules.language}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ language: e.target.value as AutoReplyLanguage })
              }
              className={HUB_INPUT}
            >
              <option value="banglish">Banglish</option>
              <option value="bangla">Bangla (বাংলা)</option>
              <option value="english">English</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Personality</span>
            <select
              value={rules.personality}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({
                  personality: e.target.value as AutoReplyPersonality,
                })
              }
              className={HUB_INPUT}
            >
              <option value="normal">Normal (Polite)</option>
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
              <option value="business_assistant">Business Assistant</option>
              <option value="girlfriend">Sweet Companion</option>
              {rules.allowSavageMode && <option value="savage">Savage (Opt-in)</option>}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Reply Tone</span>
            <select
              value={rules.replyTone}
              onChange={(e) => void autoReplyOrchestrator.updateRules({ replyTone: e.target.value })}
              className={HUB_INPUT}
            >
              <option value="natural">Natural</option>
              <option value="warm">Warm</option>
              <option value="concise">Concise</option>
              <option value="formal">Formal</option>
              <option value="playful">Playful</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Reply Length</span>
            <select
              value={rules.replyLength}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({
                  replyLength: e.target.value as AutoReplyReplyLength,
                })
              }
              className={HUB_INPUT}
            >
              <option value="short">Short (1 sentence)</option>
              <option value="medium">Medium (1–2 sentences)</option>
              <option value="detailed">Detailed (2–4 sentences)</option>
            </select>
          </label>
        </div>

        {/* Context Window & Delay Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Context Window ({rules.contextWindowSize} msgs)</span>
            <input
              type="range"
              min={0}
              max={12}
              value={rules.contextWindowSize}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ contextWindowSize: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Reply Delay (s)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={rules.replyDelaySeconds}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ replyDelaySeconds: Number(e.target.value) || 0 })
              }
              className={HUB_INPUT}
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Cooldown (s) / Max Replies</span>
            <div className="flex gap-2">
              <input
                type="number"
                min={5}
                max={3600}
                value={rules.cooldownSeconds}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({ cooldownSeconds: Number(e.target.value) || 20 })
                }
                className={HUB_INPUT}
              />
              <input
                type="number"
                min={1}
                max={50}
                value={rules.maxRepliesPerConversation}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    maxRepliesPerConversation: Number(e.target.value) || 5,
                  })
                }
                className={HUB_INPUT}
              />
            </div>
          </label>
        </div>

        {/* Toggle Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              checked={rules.autoMatchLanguage}
              label="Auto-Detect Language"
              onChange={(v) => void autoReplyOrchestrator.updateRules({ autoMatchLanguage: v })}
            />
          </div>
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              accent="violet"
              checked={rules.preserveActiveFaizaPersonality}
              label="Preserve FAIZA Persona"
              onChange={(v) =>
                void autoReplyOrchestrator.updateRules({ preserveActiveFaizaPersonality: v })
              }
            />
          </div>
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              checked={rules.smartDelayEnabled}
              label="Smart Human Delay"
              onChange={(v) => void autoReplyOrchestrator.updateRules({ smartDelayEnabled: v })}
            />
          </div>
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              accent="amber"
              checked={rules.sensitiveMessageApproval}
              label="Sensitive Msg Approval"
              onChange={(v) =>
                void autoReplyOrchestrator.updateRules({ sensitiveMessageApproval: v })
              }
            />
          </div>
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              accent="emerald"
              checked={rules.aiFallbackEnabled}
              label="AI Provider Fallback"
              onChange={(v) => void autoReplyOrchestrator.updateRules({ aiFallbackEnabled: v })}
            />
          </div>
          <div className="p-2.5 rounded-lg border border-white/10 bg-[#050914]/60">
            <ToggleSwitch
              checked={rules.preventDuplicateReplies}
              label="Duplicate Detection"
              onChange={(v) =>
                void autoReplyOrchestrator.updateRules({ preventDuplicateReplies: v })
              }
            />
          </div>
        </div>

        {/* Custom Signature (Default OFF) */}
        <div className="p-3 rounded-xl border border-violet-400/25 bg-violet-500/5 space-y-2">
          <ToggleSwitch
            accent="violet"
            checked={rules.signatureEnabled}
            label="Custom Reply Signature (Default: OFF)"
            description={`Default: ${DEFAULT_SIGNATURE_TEXT} · Appended only when enabled`}
            onChange={(v) => void autoReplyOrchestrator.updateRules({ signatureEnabled: v })}
          />
          <input
            type="text"
            value={rules.signatureText}
            onChange={(e) => void autoReplyOrchestrator.updateRules({ signatureText: e.target.value })}
            placeholder={DEFAULT_SIGNATURE_TEXT}
            className={`text-xs ${HUB_INPUT}`}
          />
        </div>

        {/* Working/Active Hours & Quiet Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-white/10 bg-[#050914]/60 space-y-2">
            <ToggleSwitch
              checked={rules.workingHours.enabled}
              label="Active Hours (UTC+6)"
              onChange={(v) =>
                void autoReplyOrchestrator.updateRules({
                  workingHours: { ...rules.workingHours, enabled: v },
                })
              }
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={23}
                value={rules.workingHours.startHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    workingHours: { ...rules.workingHours, startHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span>to</span>
              <input
                type="number"
                min={0}
                max={23}
                value={rules.workingHours.endHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    workingHours: { ...rules.workingHours, endHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span className="text-[10px] text-slate-500">hrs</span>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-white/10 bg-[#050914]/60 space-y-2">
            <ToggleSwitch
              accent="violet"
              checked={rules.quietHours.enabled}
              label="Quiet Hours (Suppress)"
              onChange={(v) =>
                void autoReplyOrchestrator.updateRules({
                  quietHours: { ...rules.quietHours, enabled: v },
                })
              }
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={23}
                value={rules.quietHours.startHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    quietHours: { ...rules.quietHours, startHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span>to</span>
              <input
                type="number"
                min={0}
                max={23}
                value={rules.quietHours.endHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    quietHours: { ...rules.quietHours, endHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span className="text-[10px] text-slate-500">hrs</span>
            </div>
          </div>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-slate-400">Custom AI Personality Prompt</span>
          <textarea
            rows={2}
            value={rules.customPersonalityPrompt}
            onChange={(e) =>
              void autoReplyOrchestrator.updateRules({ customPersonalityPrompt: e.target.value })
            }
            placeholder="e.g., Speak warmly, avoid making promises about exact delivery times..."
            className={HUB_INPUT}
          />
        </label>
      </div>

      {/* Live AI Preview */}
      <div className={`${HUB_CARD} p-4 space-y-3`}>
        <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
          <Wand2 className="w-4 h-4 text-violet-400" />
          <span>Live Smart Reply Preview (Uses Configured Provider Chain)</span>
        </h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={sampleMsg}
            onChange={(e) => setSampleMsg(e.target.value)}
            className={`flex-1 text-xs ${HUB_INPUT}`}
          />
          <button
            type="button"
            disabled={busy || !sampleMsg.trim()}
            onClick={() => void runPreview()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45 min-h-[38px]"
          >
            {busy ? 'Generating...' : 'Generate Preview'}
          </button>
        </div>
        {previewOut && (
          <div className="p-3 rounded-lg border border-emerald-400/35 bg-emerald-500/10 text-xs text-emerald-100 whitespace-pre-wrap">
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-300 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{previewMeta}</span>
            </div>
            {previewOut}
          </div>
        )}
        {!previewOut && previewMeta && (
          <div className="p-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 text-[11px] text-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{previewMeta}</span>
          </div>
        )}
      </div>
    </div>
  );
};
