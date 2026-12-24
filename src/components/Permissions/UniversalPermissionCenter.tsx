import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  CheckCircle2,
  ExternalLink,
  Info,
  MinusCircle,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldOff,
  Smartphone,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type {
  AutoReplyAgentStatus,
  NativePermissionKey,
  NativePermissionStatus,
  PermissionEngineState,
} from '../../services/automation/types.ts';
import {
  SUPPORTED_MESSAGING_APPS,
  clearAutoReplyPreferences,
  detectRevokedPermissions,
  evaluateAgentActivation,
  formatLastCheckedTimestamp,
  loadAutoReplyPreferences,
  PERMISSION_CATALOG,
  saveAutoReplyPreferences,
  type AutoReplyPreferences,
  type EvaluatedPermissionItem,
  type PermissionDescriptor,
} from '../../services/automation/permissionCenterEngine.ts';
import { FaizaSecurityShield } from './FaizaSecurityShield.tsx';
import { PermissionDisclosureModal } from './PermissionDisclosureModal.tsx';
import { PermissionSetupWizard } from './PermissionSetupWizard.tsx';

function StatusIcon({ state }: { state: PermissionEngineState }) {
  switch (state) {
    case 'granted':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'denied':
      return <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'permanently_denied':
      return <XCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />;
    case 'not_applicable':
      return <MinusCircle className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />;
    default:
      return <ShieldOff className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />;
  }
}

function stateLabelColor(state: PermissionEngineState): string {
  switch (state) {
    case 'granted':
      return 'text-emerald-300';
    case 'denied':
      return 'text-amber-300';
    case 'permanently_denied':
      return 'text-red-300';
    case 'not_applicable':
      return 'text-zinc-500';
    default:
      return 'text-zinc-300';
  }
}

export const UniversalPermissionCenter: React.FC = () => {
  const isNative = DeviceAutomationBridge.isNativeAndroid();
  const [status, setStatus] = useState<NativePermissionStatus | null>(null);
  const [agentStatus, setAgentStatus] = useState<AutoReplyAgentStatus>({
    running: false,
    startedAt: 0,
    requireAccessibility: false,
    missingPermissions: [],
  });
  const [prefs, setPrefs] = useState<AutoReplyPreferences>(() => loadAutoReplyPreferences());
  const [wizardOpen, setWizardOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [disclosureTarget, setDisclosureTarget] = useState<{
    permission: PermissionDescriptor;
    mode: 'pre_request' | 'info';
  } | null>(null);

  const prevEvaluatedRef = useRef<EvaluatedPermissionItem[] | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const agentRunningRef = useRef(agentStatus.running);
  agentRunningRef.current = agentStatus.running;

  const updatePrefs = useCallback((updater: (prev: AutoReplyPreferences) => AutoReplyPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveAutoReplyPreferences(next);
      return next;
    });
  }, []);

  const recheckAll = useCallback(async () => {
    const [nextStatus, nextAgent] = await Promise.all([
      DeviceAutomationBridge.getPermissionStatus(),
      DeviceAutomationBridge.getAutoReplyStatus(),
    ]);
    const checkedAt = nextStatus.checkedAt || Date.now();
    const currentPrefs = prefsRef.current;
    const evaluation = evaluateAgentActivation(nextStatus, isNative, currentPrefs);
    const allItems = [...evaluation.requiredItems, ...evaluation.optionalItems];
    const revoked = detectRevokedPermissions(
      prevEvaluatedRef.current,
      allItems,
      Boolean(agentRunningRef.current || nextAgent.running)
    );

    prevEvaluatedRef.current = allItems;
    setStatus(nextStatus);

    if (revoked) {
      await DeviceAutomationBridge.stopAutoReplyAgent();
      const reason = `${revoked.title} was revoked or disconnected while the Agent was running. Universal Auto Reply Agent stopped safely.`;
      setAgentStatus({ ...nextAgent, running: false, lastRevokedPermission: revoked.key, lastRevokedReason: reason });
      updatePrefs((prev) => ({
        ...prev,
        lastCheckedAt: checkedAt,
        revokedBanner: {
          permissionKey: revoked.key,
          label: revoked.title,
          reason,
          timestamp: Date.now(),
        },
      }));
      setFeedback(reason);
      return evaluation;
    }

    if (nextAgent.lastRevokedPermission && nextAgent.lastRevokedReason && !nextAgent.running) {
      const matched = PERMISSION_CATALOG.find((p) => p.key === nextAgent.lastRevokedPermission);
      updatePrefs((prev) => ({
        ...prev,
        lastCheckedAt: checkedAt,
        revokedBanner: {
          permissionKey: (matched?.key || 'notification_access') as NativePermissionKey,
          label: matched?.title || String(nextAgent.lastRevokedPermission),
          reason: nextAgent.lastRevokedReason || 'A required permission was revoked.',
          timestamp: nextAgent.lastRevokedAt || Date.now(),
        },
      }));
    } else {
      updatePrefs((prev) => {
        const shouldClearBanner =
          prev.revokedBanner &&
          allItems.some((i) => i.key === prev.revokedBanner?.permissionKey && i.state === 'granted');
        return {
          ...prev,
          lastCheckedAt: checkedAt,
          revokedBanner: shouldClearBanner ? null : prev.revokedBanner,
        };
      });
    }

    setAgentStatus(nextAgent);
    return evaluation;
  }, [isNative, updatePrefs]);

  useEffect(() => {
    void recheckAll();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void recheckAll();
      }
    };
    const onNativePermChange = () => {
      void recheckAll();
    };
    const onNativeRevoked = (evt: Event) => {
      const detail = (evt as CustomEvent<{ permissionKey?: NativePermissionKey; reason?: string }>).detail;
      const key = detail?.permissionKey || 'notification_access';
      const desc = PERMISSION_CATALOG.find((p) => p.key === key);
      const reason =
        detail?.reason ||
        `${desc?.title || 'A required permission'} was revoked while Universal Auto Reply Agent was running.`;
      setAgentStatus((prev) => ({ ...prev, running: false }));
      updatePrefs((prev) => ({
        ...prev,
        revokedBanner: {
          permissionKey: key,
          label: desc?.title || 'Required Permission',
          reason,
          timestamp: Date.now(),
        },
      }));
      setFeedback(reason);
      void recheckAll();
    };
    const onOpenCenter = () => {
      void recheckAll();
    };

    window.addEventListener('focus', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('faiza-permissions-changed', onNativePermChange);
    window.addEventListener('faiza-auto-reply-revoked', onNativeRevoked);
    window.addEventListener('faiza:open-permission-center', onOpenCenter);
    return () => {
      window.removeEventListener('focus', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('faiza-permissions-changed', onNativePermChange);
      window.removeEventListener('faiza-auto-reply-revoked', onNativeRevoked);
      window.removeEventListener('faiza:open-permission-center', onOpenCenter);
    };
  }, [recheckAll, updatePrefs]);

  const evaluation = useMemo(
    () => evaluateAgentActivation(status, isNative, prefs),
    [status, isNative, prefs]
  );

  const executePermissionRequest = useCallback(
    async (item: PermissionDescriptor) => {
      setBusyKey(item.key);
      setFeedback(null);
      try {
        if (item.key === 'notification_access' && isNative) {
          const res = await DeviceAutomationBridge.openNotificationListenerSettings();
          setFeedback(
            res.opened
              ? 'Opened Android Notification Access Settings. Enable "FAIZA Universal Auto Reply", then return to verify automatically.'
              : 'Unable to open Notification Access Settings directly. Use Open Android Settings.'
          );
          await recheckAll();
          return;
        }

        const res = await DeviceAutomationBridge.requestPermission(item.key);
        if (res.message) {
          setFeedback(res.message);
        } else if (res.openedSettings) {
          setFeedback(`Opened Android settings for ${item.title}. Return to FAIZA to verify.`);
        } else if (res.granted) {
          setFeedback(`${item.title} verified and granted.`);
        }

        if (res.granted) {
          updatePrefs((prev) => {
            const nextDenied = { ...prev.deniedHistory };
            delete nextDenied[item.key];
            return { ...prev, deniedHistory: nextDenied };
          });
        } else if (!res.openedSettings && !res.notApplicable) {
          updatePrefs((prev) => ({
            ...prev,
            deniedHistory: {
              ...prev.deniedHistory,
              [item.key]: (prev.deniedHistory[item.key] || 0) + 1,
            },
          }));
        }
        await recheckAll();
      } catch (err) {
        setFeedback(err instanceof Error ? err.message : `Unable to request ${item.title}.`);
      } finally {
        setBusyKey(null);
      }
    },
    [isNative, recheckAll, updatePrefs]
  );

  const handleRequestWithDisclosure = useCallback(
    (item: EvaluatedPermissionItem) => {
      if (item.privacy.sensitive && item.state !== 'granted') {
        setDisclosureTarget({ permission: item, mode: 'pre_request' });
        return;
      }
      void executePermissionRequest(item);
    },
    [executePermissionRequest]
  );

  const handleConfirmDisclosure = () => {
    const target = disclosureTarget?.permission;
    setDisclosureTarget(null);
    if (target) {
      void executePermissionRequest(target);
    }
  };

  const handleEnableAgentClick = async () => {
    const latestEval = await recheckAll();
    if (!latestEval.canActivate) {
      setWizardOpen(true);
      setFeedback(latestEval.summaryMessage);
      return;
    }

    setBusyKey('start_agent');
    setFeedback(null);
    try {
      const res = await DeviceAutomationBridge.startAutoReplyAgent({
        allowedPackages: prefs.allowedApps,
        requireAccessibility: prefs.requireAccessibilityFeature,
      });
      if (!res.started) {
        setWizardOpen(true);
        setFeedback(res.error || 'Agent could not start because required permissions are missing.');
      } else {
        setWizardOpen(false);
        updatePrefs((prev) => ({ ...prev, revokedBanner: null }));
        setFeedback('Universal Auto Reply Agent is now active using official inline RemoteInput replies.');
      }
      await recheckAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to start Universal Auto Reply Agent.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDisableAgent = async () => {
    setBusyKey('stop_agent');
    try {
      await DeviceAutomationBridge.stopAutoReplyAgent();
      setFeedback('Universal Auto Reply Agent disabled safely.');
      await recheckAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenAndroidSettings = async () => {
    const res = await DeviceAutomationBridge.requestPermission('app_settings');
    if (res.message) setFeedback(res.message);
  };

  const handleDeleteStoredData = async () => {
    await DeviceAutomationBridge.clearAutoReplyData();
    clearAutoReplyPreferences();
    setPrefs(loadAutoReplyPreferences());
    setDisclosureTarget(null);
    setFeedback('Stored Universal Auto Reply preferences and local revocation history deleted.');
    await recheckAll();
  };

  const handleToggleAllowedApp = (pkg: string) => {
    updatePrefs((prev) => {
      const exists = prev.allowedApps.includes(pkg);
      return {
        ...prev,
        allowedApps: exists
          ? prev.allowedApps.filter((x) => x !== pkg)
          : [...prev.allowedApps, pkg],
      };
    });
  };

  const notifAccessItem = evaluation.requiredItems.find((i) => i.key === 'notification_access');
  const bgItem = evaluation.requiredItems.find((i) => i.key === 'background_service');
  const accItem = [...evaluation.requiredItems, ...evaluation.optionalItems].find(
    (i) => i.key === 'accessibility'
  );
  const batteryItem = [...evaluation.requiredItems, ...evaluation.optionalItems].find(
    (i) => i.key === 'battery_optimization'
  );

  const shieldTone = agentStatus.running
    ? 'verified'
    : evaluation.canActivate
      ? 'attention'
      : 'locked';

  const renderPermissionRow = (item: EvaluatedPermissionItem) => {
    const isGranted = item.state === 'granted';
    const isNA = item.state === 'not_applicable';

    return (
      <div
        key={item.key}
        className={`rounded-xl border p-4 flex flex-col gap-3 transition-colors ${
          isGranted
            ? 'border-emerald-500/30 bg-emerald-950/10'
            : item.effectiveRequired
              ? 'border-red-500/35 bg-[#120B0E]'
              : 'border-white/10 bg-[#0D0D13]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-white">{item.title}</h4>
              <span className="text-xs text-zinc-400">
                · {item.effectiveRequired ? 'Required' : 'Optional'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <StatusIcon state={item.state} />
              <span className={`font-medium ${stateLabelColor(item.state)}`}>
                {item.statusLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDisclosureTarget({ permission: item, mode: 'info' })}
            aria-label={`Privacy info for ${item.title}`}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">{item.whyNeeded}</p>
        <p className="text-xs text-zinc-400 leading-relaxed">{item.detailNote}</p>

        {item.key === 'accessibility' && (
          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={prefs.requireAccessibilityFeature}
              onChange={(e) =>
                updatePrefs((prev) => ({
                  ...prev,
                  requireAccessibilityFeature: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-red-500 rounded"
            />
            <span>Require Accessibility for optional cross-app UI actions</span>
          </label>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <span className="text-[11px] text-zinc-500 truncate">{item.androidPermission}</span>
          {!isGranted && !isNA ? (
            <button
              type="button"
              disabled={busyKey === item.key}
              onClick={() => handleRequestWithDisclosure(item)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              {item.opensSystemSettings && <ExternalLink className="w-3.5 h-3.5" />}
              <span>
                {busyKey === item.key
                  ? 'Opening...'
                  : item.state === 'permanently_denied'
                    ? 'Open Settings'
                    : 'Enable Permission'}
              </span>
            </button>
          ) : isGranted && item.opensSystemSettings ? (
            <button
              type="button"
              onClick={() => void executePermissionRequest(item)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 border border-white/15 hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              Manage in Settings
            </button>
          ) : (
            <span className="text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0">
              {isGranted ? 'Verified' : 'Not Applicable'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-red-500/35 bg-[#09090D] text-zinc-100 p-4 sm:p-6 space-y-6">
      {/* Top Hero Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-white/10">
        <div className="flex items-start gap-4 min-w-0">
          <FaizaSecurityShield
            tone={shieldTone}
            size="md"
            label={
              agentStatus.running
                ? 'Universal Auto Reply Agent is running'
                : 'Universal Auto Reply Agent is off'
            }
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                FAIZA Permission Center
              </h2>
              <span
                className={`text-xs font-medium ${
                  agentStatus.running ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                · Agent {agentStatus.running ? 'Active' : 'OFF'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-2xl">
              Universal Auto Reply Agent stays OFF until every required Android permission is
              verified. Replies use official notification RemoteInput actions—never bypassing
              Android consent screens or reading OTP, password, or banking screens.
            </p>
            <p className="text-xs text-zinc-500 tabular-nums">
              Last checked: {formatLastCheckedTimestamp(prefs.lastCheckedAt || status?.checkedAt)}
              {isNative && status?.sdkInt ? ` · Android SDK ${status.sdkInt}` : ' · Web Browser Preview'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {agentStatus.running ? (
            <button
              type="button"
              disabled={busyKey === 'stop_agent'}
              onClick={() => void handleDisableAgent()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-red-500/50 bg-red-600/20 text-red-200 hover:bg-red-600/30 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <Power className="w-4 h-4" />
              <span>Disable Agent</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busyKey === 'start_agent'}
              onClick={() => void handleEnableAgentClick()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-red-600 text-white hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <Power className="w-4 h-4" />
              <span>Enable Universal Auto Reply</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            Open Setup Wizard
          </button>
        </div>
      </div>

      {/* Revocation Banner */}
      {prefs.revokedBanner && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/55 bg-red-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-semibold text-white">
                Agent Stopped — {prefs.revokedBanner.label} Missing
              </p>
              <p className="text-xs text-red-100 leading-relaxed">{prefs.revokedBanner.reason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = [...evaluation.requiredItems, ...evaluation.optionalItems].find(
                (i) => i.key === prefs.revokedBanner?.permissionKey
              );
              if (target) {
                handleRequestWithDisclosure(target);
              } else {
                setWizardOpen(true);
              }
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 whitespace-nowrap shrink-0"
          >
            Restore Permission
          </button>
        </div>
      )}

      {feedback && !prefs.revokedBanner && (
        <div className="rounded-xl border border-red-500/30 bg-[#140B0E] px-4 py-3 text-xs text-red-100 leading-relaxed">
          {feedback}
        </div>
      )}

      {/* Status Dashboard Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: 'Granted Permissions',
            value: `${evaluation.grantedCount}/${evaluation.totalApplicable}`,
            icon: CheckCircle2,
            tone: 'text-emerald-300',
          },
          {
            label: 'Missing Required',
            value: String(evaluation.missingRequired.length),
            icon: ShieldAlert,
            tone: evaluation.missingRequired.length === 0 ? 'text-emerald-300' : 'text-red-300',
          },
          {
            label: 'Optional Permissions',
            value: `${evaluation.optionalItems.filter((i) => i.state === 'granted').length}/${evaluation.optionalItems.length}`,
            icon: Smartphone,
            tone: 'text-zinc-200',
          },
          {
            label: 'Battery Optimization',
            value: batteryItem?.statusLabel || 'Unknown',
            icon: BatteryCharging,
            tone: batteryItem?.state === 'granted' ? 'text-emerald-300' : 'text-zinc-300',
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-xl border border-white/10 bg-[#0D0D13] p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span>{metric.label}</span>
                <Icon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </div>
              <p className={`font-display text-base font-semibold tabular-nums truncate ${metric.tone}`}>
                {metric.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Service States */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        {[
          {
            label: 'Notification Access',
            state: notifAccessItem?.state || 'not_granted',
            text: notifAccessItem?.statusLabel || 'Not Granted',
            icon: Bell,
          },
          {
            label: 'Accessibility Service',
            state: accItem?.state || 'not_granted',
            text: accItem?.statusLabel || 'Not Granted',
            icon: Smartphone,
          },
          {
            label: 'Background Service',
            state: bgItem?.state || 'not_granted',
            text: agentStatus.running ? 'Running (Foreground)' : bgItem?.statusLabel || 'Standby',
            icon: Power,
          },
        ].map((row) => (
          <div
            key={row.label}
            className="rounded-xl border border-white/10 bg-[#0D0D13] px-4 py-3 flex items-center justify-between gap-2"
          >
            <span className="text-zinc-300 font-medium">{row.label}</span>
            <span className={`inline-flex items-center gap-1.5 font-medium ${stateLabelColor(row.state)}`}>
              <StatusIcon state={row.state} />
              <span className="truncate">{row.text}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void recheckAll()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Recheck All Permissions</span>
        </button>
        <button
          type="button"
          onClick={() => void handleOpenAndroidSettings()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Android Settings</span>
        </button>
        <button
          type="button"
          onClick={() =>
            setDisclosureTarget({
              permission: PERMISSION_CATALOG[0],
              mode: 'info',
            })
          }
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          <Info className="w-3.5 h-3.5" />
          <span>Privacy Information</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDeleteStoredData()}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium border border-red-500/35 text-red-300 hover:bg-red-500/15 whitespace-nowrap shrink-0 ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Agent Data</span>
        </button>
      </div>

      {/* Supported App Scope */}
      <div className="space-y-2.5 pt-2 border-t border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">Allowed Messaging Apps</h3>
          <span className="text-xs text-zinc-400">
            {prefs.allowedApps.length === 0
              ? 'All apps with official inline reply (excluding OTP & banking)'
              : `${prefs.allowedApps.length} selected`}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_MESSAGING_APPS.map((app) => {
            const active = prefs.allowedApps.includes(app.packageName);
            return (
              <button
                key={app.packageName}
                type="button"
                onClick={() => handleToggleAllowedApp(app.packageName)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-red-500/55 bg-red-600/20 text-red-100'
                    : 'border-white/10 bg-[#0D0D13] text-zinc-400 hover:text-white'
                }`}
              >
                {app.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Required Permissions Section */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <h3 className="text-sm font-semibold text-white">
          Required Permissions ({evaluation.requiredItems.filter((i) => i.state === 'granted').length}/
          {evaluation.requiredItems.length})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {evaluation.requiredItems.map(renderPermissionRow)}
        </div>
      </div>

      {/* Optional Permissions Section */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <h3 className="text-sm font-semibold text-white">
          Optional Permissions (Not required for basic Auto Reply)
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {evaluation.optionalItems.map(renderPermissionRow)}
        </div>
      </div>

      {/* Multi-Step Permission Setup Wizard */}
      <PermissionSetupWizard
        open={wizardOpen}
        evaluation={evaluation}
        isNativeAndroid={isNative}
        busyKey={busyKey}
        feedback={feedback}
        requireAccessibilityFeature={prefs.requireAccessibilityFeature}
        onToggleAccessibilityFeature={(enabled) =>
          updatePrefs((prev) => ({ ...prev, requireAccessibilityFeature: enabled }))
        }
        onRequestPermission={handleRequestWithDisclosure}
        onShowPrivacyInfo={(desc) => setDisclosureTarget({ permission: desc, mode: 'info' })}
        onRecheckAll={() => void recheckAll()}
        onOpenAndroidSettings={() => void handleOpenAndroidSettings()}
        onEnableAgent={() => void handleEnableAgentClick()}
        onClose={() => setWizardOpen(false)}
      />

      {/* Pre-Request Privacy Disclosure Modal */}
      <PermissionDisclosureModal
        permission={disclosureTarget?.permission || null}
        mode={disclosureTarget?.mode || 'info'}
        onConfirm={handleConfirmDisclosure}
        onClose={() => setDisclosureTarget(null)}
        onDeleteData={() => void handleDeleteStoredData()}
      />
    </div>
  );
};
