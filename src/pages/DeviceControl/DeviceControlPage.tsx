import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BatteryCharging,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  Flashlight,
  Home,
  Laptop,
  Layers,
  ListChecks,
  OctagonAlert,
  Play,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  AutomationPermissionManager,
  type PermissionGuidanceItem,
} from '../../services/automation/AutomationPermissionManager.ts';
import type { PermissionKey } from '../../types/faiza.ts';
import {
  executeNativeMobileCommand,
  isNativeAndroidControlSupported,
  readNativeDeviceStatus,
  type NativeAndroidDeviceStatus,
} from '../../utils/mobileControl.ts';
import { resolveApiUrl, resolveWsUrl } from '../../utils/nativeRuntime.ts';
import { fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';

interface ApkMetaInfo {
  available: boolean;
  filename: string;
  downloadUrl: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  buildType: string;
  sizeBytes: number;
  sha256: string;
  certSha256: string;
  signingSchemes: string[];
  updatedAt?: string;
}

const STEP_ACTION_OPTIONS = [
  { value: 'browser_search', label: 'Browser Search (Web Grounding)' },
  { value: 'browser_open_url', label: 'Browser Open URL' },
  { value: 'browser_scroll_down', label: 'Browser Scroll Down' },
  { value: 'browser_scroll_up', label: 'Browser Scroll Up' },
  { value: 'browser_new_tab', label: 'Browser Open New Tab' },
  { value: 'request_screen_analysis', label: 'Analyze Active Screen' },
  { value: 'mobile_open_app', label: 'Android: Open Mobile App' },
  { value: 'mobile_open_settings', label: 'Android: Open System Setting' },
  { value: 'mobile_global_action', label: 'Android: Home / Back / Notifications' },
  { value: 'mobile_swipe', label: 'Android: Swipe Up / Down' },
  { value: 'mobile_volume', label: 'Android: Volume Up / Down / Mute' },
  { value: 'mobile_flashlight', label: 'Android: Toggle Flashlight (on/off)' },
  { value: 'agent_type_text', label: 'Companion Agent: Type Text' },
  { value: 'agent_key_press', label: 'Companion Agent: Key Press' },
  { value: 'agent_launch_app', label: 'Companion Agent: Launch App' },
];

export const DeviceControlPage: React.FC = () => {
  const {
    devicePermissions,
    deviceConnections,
    automationTasks,
    actionLogs,
    refreshDeviceControlState,
    emergencyStopAll,
    executeClientAction,
    runDeviceCommand,
    setActivePage,
  } = useFaiza();

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Native Android Mobile Control telemetry, Permissions Center & NL Command Bar
  const nativeMobileReady = isNativeAndroidControlSupported();
  const [androidStatus, setAndroidStatus] = useState<NativeAndroidDeviceStatus | null>(() =>
    readNativeDeviceStatus()
  );
  const [nativePermissions, setNativePermissions] = useState<{
    isNativeAndroid: boolean;
    items: PermissionGuidanceItem[];
  } | null>(null);
  const [permBusyKey, setPermBusyKey] = useState<string | null>(null);
  const [nlCommand, setNlCommand] = useState('');
  const [customAppQuery, setCustomAppQuery] = useState('');
  const [tapCoords, setTapCoords] = useState('50,50');
  const [phoneAgentConnected, setPhoneAgentConnected] = useState(false);
  const phoneAgentWsRef = useRef<WebSocket | null>(null);
  const [apkInfo, setApkInfo] = useState<ApkMetaInfo | null>(null);
  const [showApkTroubleshooter, setShowApkTroubleshooter] = useState(false);

  // Pair Companion Agent form
  const [agentName, setAgentName] = useState('');
  const [agentPlatform, setAgentPlatform] = useState<'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX'>(
    nativeMobileReady ? 'ANDROID' : 'WINDOWS'
  );
  const [issuedPairing, setIssuedPairing] = useState<{
    deviceId: string;
    name: string;
    token: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);

  // Custom Task Builder
  const [taskTitle, setTaskTitle] = useState('');
  const [taskGoal, setTaskGoal] = useState('');
  const [stepsDraft, setStepsDraft] = useState<Array<{ actionType: string; target: string }>>([
    { actionType: 'browser_open_url', target: 'https://en.wikipedia.org/wiki/Artificial_intelligence' },
  ]);

  const refreshNativePermissions = async () => {
    try {
      const detailed = await AutomationPermissionManager.getDetailedList();
      setNativePermissions({
        isNativeAndroid: detailed.isNativeAndroid,
        items: detailed.items,
      });
    } catch {
      // ignore fallback
    }
  };

  useEffect(() => {
    void refreshDeviceControlState();
    void refreshNativePermissions();
    if (nativeMobileReady) {
      setAndroidStatus(readNativeDeviceStatus());
    }
    fetchWithRetry(resolveApiUrl('/api/apk/info'))
      .then((r) => (r.ok ? safeParseJsonResponse<ApkMetaInfo>(r, 'APK Info API') : null))
      .then((data: ApkMetaInfo | null) => {
        if (data?.available) setApkInfo(data);
      })
      .catch(() => undefined);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshNativePermissions();
        if (nativeMobileReady) setAndroidStatus(readNativeDeviceStatus());
      }
    };
    const onNativeScreenStatus = () => {
      void refreshNativePermissions();
      if (nativeMobileReady) setAndroidStatus(readNativeDeviceStatus());
    };
    window.addEventListener('focus', onFocusOrVisible);
    window.addEventListener('faiza-native-screen-status', onNativeScreenStatus);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      window.removeEventListener('faiza-native-screen-status', onNativeScreenStatus);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [nativeMobileReady, refreshDeviceControlState]);

  useEffect(() => {
    return () => {
      if (phoneAgentWsRef.current) {
        try {
          phoneAgentWsRef.current.close();
        } catch {
          // ignore
        }
        phoneAgentWsRef.current = null;
      }
    };
  }, []);

  const refreshAndroidTelemetry = () => {
    const fresh = readNativeDeviceStatus();
    setAndroidStatus(fresh);
    void refreshNativePermissions();
  };

  const handleRequestNativePermission = async (item: PermissionGuidanceItem) => {
    setPermBusyKey(item.key);
    setErrorMessage(null);
    try {
      const res = await AutomationPermissionManager.ensurePermission(item.key);
      if (res.granted) {
        setStatusMessage(`${item.title}: Granted and ready.`);
      } else {
        setStatusMessage(res.explanation);
      }
      await refreshNativePermissions();
      refreshAndroidTelemetry();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to request permission.');
    } finally {
      setPermBusyKey(null);
    }
  };

  const handleRunNaturalLanguageCommand = async (cmdText?: string) => {
    const text = (cmdText ?? nlCommand).trim();
    if (!text) return;
    setErrorMessage(null);
    setStatusMessage(null);
    if (!cmdText) setNlCommand('');
    await runDeviceCommand(text, { speakFeedback: false });
  };

  const runMobileQuickAction = (
    action: Parameters<typeof executeNativeMobileCommand>[0]['action'],
    target?: string,
    value?: string
  ) => {
    setErrorMessage(null);
    const result = executeNativeMobileCommand({ action, target, value });
    if (result.executed) {
      setStatusMessage(result.message);
    } else {
      setErrorMessage(result.message);
    }
    setTimeout(refreshAndroidTelemetry, 350);
  };

  const handleConnectThisPhoneAgent = async () => {
    setBusyKey('connect_phone_agent');
    setErrorMessage(null);
    try {
      if (phoneAgentWsRef.current && phoneAgentWsRef.current.readyState === WebSocket.OPEN) {
        phoneAgentWsRef.current.close();
        phoneAgentWsRef.current = null;
        setPhoneAgentConnected(false);
        setStatusMessage('Disconnected this Android device from remote Companion WS.');
        await refreshDeviceControlState();
        return;
      }

      const label = androidStatus?.model ? `Android (${androidStatus.model})` : 'FAIZA Mobile Phone';
      const paired = await apiClient.pairNativeAgent({ name: label, platform: 'ANDROID' });
      const wsUrl = resolveWsUrl(
        `/ws/agent?deviceId=${encodeURIComponent(paired.device.id)}&token=${encodeURIComponent(paired.pairingToken)}`
      );

      const ws = new WebSocket(wsUrl);
      phoneAgentWsRef.current = ws;

      ws.onopen = () => {
        setPhoneAgentConnected(true);
        setStatusMessage(`Connected "${label}" as an active Online Android Companion Agent.`);
        void refreshDeviceControlState();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}')) as {
            type?: string;
            action?: string;
            target?: string;
            payload?: Record<string, unknown>;
          };
          if (msg.type === 'emergency_stop') {
            setStatusMessage('Emergency stop received by Android Companion Agent.');
            return;
          }
          if (msg.type === 'execute_action' && msg.action) {
            const act = msg.action.replace(/^mobile_/, '') as Parameters<
              typeof executeNativeMobileCommand
            >[0]['action'];
            executeNativeMobileCommand({
              action: act,
              target: msg.target,
              value: typeof msg.payload?.value === 'string' ? msg.payload.value : undefined,
            });
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        setPhoneAgentConnected(false);
        phoneAgentWsRef.current = null;
        void refreshDeviceControlState();
      };

      ws.onerror = () => {
        setErrorMessage('Could not connect Android Companion WebSocket.');
        setPhoneAgentConnected(false);
      };
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to connect phone agent.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleTogglePermission = async (
    key: PermissionKey,
    patch: { granted?: boolean; requiresConfirmation?: boolean }
  ) => {
    setBusyKey(key);
    setErrorMessage(null);
    try {
      await apiClient.updateDevicePermission(key, patch);
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update permission.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleEnableMobileBundle = async () => {
    setBusyKey('enable_mobile_bundle');
    setErrorMessage(null);
    try {
      const keys: PermissionKey[] = [
        'screen_viewing',
        'screen_analysis',
        'app_launching',
        'device_automation',
        'text_input',
      ];
      await Promise.all(
        keys.map((k) => apiClient.updateDevicePermission(k, { granted: true }))
      );
      await refreshDeviceControlState();
      setStatusMessage('Enabled Screen Vision, App Launching, and Mobile Automation permissions.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to enable permissions.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePairAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim()) return;
    setBusyKey('pair');
    setErrorMessage(null);
    try {
      const res = await apiClient.pairNativeAgent({
        name: agentName.trim(),
        platform: agentPlatform,
      });
      setIssuedPairing({
        deviceId: res.device.id,
        name: res.device.name,
        token: res.pairingToken,
      });
      setAgentName('');
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to pair companion agent.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeDevice = async (id: string) => {
    setBusyKey(id);
    try {
      await apiClient.revokeDeviceConnection(id);
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to revoke device.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskGoal.trim() || stepsDraft.length === 0) return;
    setBusyKey('create_task');
    setErrorMessage(null);
    try {
      const res = await apiClient.createAutomationTask({
        title: taskTitle.trim(),
        goal: taskGoal.trim(),
        steps: stepsDraft.map((s) => ({
          actionType: s.actionType,
          target: s.target.trim(),
        })),
      });
      setTaskTitle('');
      setTaskGoal('');
      setStatusMessage(`Task "${res.task.title}" planned and queued.`);
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRunPresetBrowserFlow = async () => {
    setBusyKey('preset');
    setErrorMessage(null);
    try {
      const created = await apiClient.createAutomationTask({
        title: 'AI Research Quick Navigation',
        goal: 'Open Wikipedia AI overview inside FAIZA Browser and scroll down cleanly.',
        steps: [
          {
            actionType: 'browser_open_url',
            target: 'https://en.wikipedia.org/wiki/Artificial_intelligence',
          },
          { actionType: 'browser_scroll_down', target: 'reader-viewport' },
        ],
      });
      const exec = await apiClient.executeAutomationTask(created.task.id, false);
      exec.clientActions.forEach((act) => executeClientAction(act));
      setStatusMessage(
        exec.blockedReason || `Executed preset workflow (${exec.task.status}).`
      );
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Preset execution failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExecuteTask = async (id: string, confirmed: boolean) => {
    setBusyKey(id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.executeAutomationTask(id, confirmed);
      res.clientActions.forEach((act) => executeClientAction(act));
      if (res.blockedReason) {
        setStatusMessage(res.blockedReason);
      } else {
        setStatusMessage(`Task finished with status: ${res.task.status}`);
      }
      await refreshDeviceControlState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Task execution failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const wsOrigin =
    typeof window !== 'undefined'
      ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
      : 'wss://your-faiza-host';

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll p-3.5 sm:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))] bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Safety & Architecture Banner */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#77DDF7]" />
              <h1 className="font-display text-xl sm:text-2xl font-semibold">
                Device &amp; Mobile Control Center
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9AA8C7] leading-relaxed">
              Manage Android mobile hardware &amp; Accessibility controls inside the FAIZA APK, control the Inbuilt Browser directly, or pair a verified remote Windows/Android Companion Agent over <code className="font-mono text-[#77DDF7]">/ws/agent</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('mobile-control')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#B78CFF]/45 bg-[#B78CFF]/10 text-[#C4A5FF] text-xs font-semibold hover:bg-[#B78CFF]/20"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Voice, Keyboard &amp; Floating Orb</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'enable_mobile_bundle'}
              onClick={() => void handleEnableMobileBundle()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#77DDF7] text-xs font-semibold hover:bg-[#77DDF7]/20"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Enable Mobile &amp; Vision Permissions</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshDeviceControlState();
                refreshAndroidTelemetry();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void emergencyStopAll('User pressed Emergency Stop')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 shadow-lg"
            >
              <OctagonAlert className="w-4 h-4" />
              <span>Emergency Stop All</span>
            </button>
          </div>
        </div>

        {(statusMessage || errorMessage) && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              errorMessage
                ? 'border-rose-500/45 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'border-[#77DDF7]/45 bg-[#77DDF7]/10 text-slate-800 dark:text-[#77DDF7]'
            }`}
          >
            <span>{errorMessage || statusMessage}</span>
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className="underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Autonomous Device Agent Command Center */}
        <section className="p-5 rounded-2xl border border-[#77DDF7]/35 bg-white dark:bg-[#0B1020] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#77DDF7]" />
                <h2 className="font-display text-base font-semibold">
                  Autonomous Android UI Agent (English · Bangla · Banglish)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Command FAIZA to open apps, read screens, search contacts on-device, fill WhatsApp drafts (with pre-send confirmation), run YouTube searches, or calculate.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunNaturalLanguageCommand();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="text"
              value={nlCommand}
              onChange={(e) => setNlCommand(e.target.value)}
              placeholder='Try: "WhatsApp e Ujjal ke Hi bolo" or "Open calculator and calculate 150 * 25"...'
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
            />
            <button
              type="submit"
              disabled={!nlCommand.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] disabled:opacity-45 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Run Agent Task</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {[
              'Open WhatsApp',
              'WhatsApp e Ujjal ke Hi bolo',
              'উজ্জ্বলকে WhatsApp-এ Hi পাঠিয়ে দাও',
              'Open YouTube and search for trading tutorials',
              'Open calculator and calculate 150 multiplied by 25',
              'এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => void handleRunNaturalLanguageCommand(sample)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7]/60 text-left transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </section>

        {/* Native Android Permissions Center */}
        {nativePermissions && (
          <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#77DDF7]" />
                  <h2 className="font-display text-base font-semibold">
                    Android Native Permissions Center
                  </h2>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      nativePermissions.isNativeAndroid
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                    }`}
                  >
                    {nativePermissions.isNativeAndroid ? 'NATIVE ANDROID APK' : 'BROWSER PREVIEW'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  {nativePermissions.isNativeAndroid
                    ? 'Grant these on-device Android capabilities when needed. Contacts are never uploaded in bulk; Accessibility acts only on tasks you trigger.'
                    : `Running inside a web browser sandbox. Install ${apkInfo?.filename || 'faiza-ai-release.apk'} on Android to grant native Accessibility, Contacts, and Screen Capture permissions.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!nativePermissions.isNativeAndroid && (
                  <a
                    href={resolveApiUrl('/api/apk/download')}
                    download={apkInfo?.filename || 'faiza-ai-release.apk'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17112A] border border-[#77DDF7]/50 text-[#77DDF7] text-xs font-semibold hover:border-[#77DDF7]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      Download Release APK{apkInfo ? ` (v${apkInfo.versionName})` : ''}
                    </span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShowApkTroubleshooter((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span>APK Install Guide</span>
                  {showApkTroubleshooter ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void refreshNativePermissions()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Status</span>
                </button>
              </div>
            </div>

            {(!nativePermissions.isNativeAndroid || showApkTroubleshooter) && (
              <div className="p-4 rounded-xl border border-[#77DDF7]/25 bg-slate-50 dark:bg-[#070911] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.jpg"
                      alt="FAIZA AI App Icon"
                      className="w-8 h-8 rounded-lg object-cover border border-[#B78CFF]/40 shrink-0"
                    />
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold">
                      Android APK Release Verification &amp; Install Troubleshooter
                    </span>
                  </div>
                  {apkInfo && (
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className="px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                        {apkInfo.buildType.toUpperCase()} · SIGNED ({apkInfo.signingSchemes.join('+').toUpperCase()})
                      </span>
                      <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-white/15 text-slate-500 dark:text-[#9AA8C7] tabular-nums">
                        v{apkInfo.versionName} ({apkInfo.versionCode}) · {(apkInfo.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    </div>
                  )}
                </div>

                {apkInfo && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10px] text-slate-600 dark:text-[#8E9BB2]">
                    <div className="p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] truncate">
                      <span className="text-slate-400">APK SHA-256: </span>
                      <span className="text-[#77DDF7]">{apkInfo.sha256}</span>
                    </div>
                    <div className="p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] truncate">
                      <span className="text-slate-400">CERT SHA-256: </span>
                      <span className="text-emerald-400">{apkInfo.certSha256}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-600 dark:text-[#9AA8C7]">
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-[#EAF0FA]">
                      1. Fix “App not installed”
                    </p>
                    <p className="leading-snug">
                      If an older FAIZA test build is already installed, uninstall it once before installing v{apkInfo?.versionName || '2.2'}. Future releases keep this same persistent signing key.
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-[#EAF0FA]">
                      2. Play Protect / Unknown Apps
                    </p>
                    <p className="leading-snug">
                      Allow “Install unknown apps” for Chrome/Files. If Play Protect asks during direct sideload, tap <strong>More details → Install anyway</strong>.
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-[#EAF0FA]">
                      3. Android 13+ Accessibility
                    </p>
                    <p className="leading-snug">
                      If Accessibility is greyed out after sideload, open <strong>Settings → Apps → FAIZA AI → ⋮ → Allow restricted settings</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {nativePermissions.items.map((item) => (
                <div
                  key={item.key}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{item.title}</span>
                      <span
                        className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          item.granted
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                            : item.optional
                              ? 'border-slate-400/30 bg-slate-500/10 text-slate-400'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                        }`}
                      >
                        {item.granted ? 'ACTIVE' : item.optional ? 'OPTIONAL' : 'SETUP NEEDED'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug">
                      {item.explanation}
                    </p>
                    {!item.granted && (
                      <p className="text-[10px] font-mono text-[#77DDF7]/90 leading-snug">
                        {item.howToEnable}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={permBusyKey === item.key || !nativePermissions.isNativeAndroid}
                    onClick={() => void handleRequestNativePermission(item)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      item.granted
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                        : 'border-[#77DDF7]/45 bg-[#17112A] text-[#EAF0FA] hover:border-[#77DDF7]'
                    } disabled:opacity-50`}
                  >
                    {permBusyKey === item.key
                      ? 'Requesting...'
                      : item.granted
                        ? item.buttonLabel
                        : nativePermissions.isNativeAndroid
                          ? item.buttonLabel
                          : 'Available in Android APK'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 0. Mobile & Android Direct Control Deck */}
        <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#77DDF7]" />
                <h2 className="font-display text-base font-semibold">
                  Mobile &amp; Android Control Deck
                </h2>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                    nativeMobileReady
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                  }`}
                >
                  {nativeMobileReady ? 'APK BRIDGE ACTIVE' : 'WEB SANDBOX'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                {nativeMobileReady
                  ? 'Running natively on Android: launch apps, adjust volume, toggle flashlight, open system settings, or enable FAIZA Accessibility Service for cross-app gestures.'
                  : 'Install & open the signed FAIZA Android Release APK (faiza-ai-release.apk) for direct phone hardware & Accessibility control, or pair your Android phone below.'}
              </p>
            </div>

            {nativeMobileReady && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('open_settings', 'accessibility')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    androidStatus?.accessibilityEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    {androidStatus?.accessibilityEnabled
                      ? 'Accessibility: ENABLED'
                      : 'Enable Accessibility Service'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busyKey === 'connect_phone_agent'}
                  onClick={() => void handleConnectThisPhoneAgent()}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    phoneAgentConnected
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#B78CFF]/50 bg-[#17112A] text-[#EAF0FA]'
                  }`}
                >
                  <Wifi className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>
                    {phoneAgentConnected ? 'Phone Agent: ONLINE' : 'Connect Phone as Online Agent'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {androidStatus && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]">
                <p className="font-mono text-[10px] text-slate-400">DEVICE</p>
                <p className="text-xs font-semibold truncate mt-0.5">{androidStatus.model}</p>
                <p className="text-[11px] text-slate-500">{androidStatus.osVersion}</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]">
                <p className="font-mono text-[10px] text-slate-400">BATTERY</p>
                <p className="text-xs font-semibold flex items-center gap-1 mt-0.5 tabular-nums">
                  <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                  {androidStatus.batteryPct}%
                </p>
                <p className="text-[11px] text-slate-500">
                  {androidStatus.isCharging ? 'Charging' : 'On Battery'}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]">
                <p className="font-mono text-[10px] text-slate-400">NETWORK</p>
                <p className="text-xs font-semibold mt-0.5">{androidStatus.networkType}</p>
                <p className="text-[11px] text-slate-500">
                  {androidStatus.networkConnected ? 'Connected' : 'Offline'}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]">
                <p className="font-mono text-[10px] text-slate-400">ACCESSIBILITY</p>
                <p
                  className={`text-xs font-semibold mt-0.5 ${
                    androidStatus.accessibilityEnabled ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {androidStatus.accessibilityEnabled ? 'Active' : 'Permission Needed'}
                </p>
                <p className="text-[11px] text-slate-500">Tap / Scroll / Home / Back</p>
              </div>
            </div>
          )}

          {/* Instant Phone Controls Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3">
              <p className="font-mono text-[11px] text-[#77DDF7]">
                SYSTEM, VOLUME &amp; ACCESSIBILITY CONTROLS
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('global_action', 'home')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Home className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('global_action', 'back')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('global_action', 'recents')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Layers className="w-3.5 h-3.5 text-[#B78CFF]" />
                  <span>Recents</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('global_action', 'notifications')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Bell className="w-3.5 h-3.5 text-[#B78CFF]" />
                  <span>Notifications</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('swipe', 'down')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Scroll Down</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('swipe', 'up')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Scroll Up</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('volume', 'up')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Vol +</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('volume', 'down')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Vol -</span>
                </button>
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('volume', 'mute')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  <span>Mute</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runMobileQuickAction('flashlight', androidStatus?.torchOn ? 'off' : 'on')
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border ${
                    androidStatus?.torchOn
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-slate-200 dark:border-white/15 hover:border-amber-400'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5 text-amber-400" />
                  <span>{androidStatus?.torchOn ? 'Flashlight OFF' : 'Flashlight ON'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={tapCoords}
                  onChange={(e) => setTapCoords(e.target.value)}
                  placeholder="Tap X%,Y% (e.g. 50,50)"
                  className="w-40 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 font-mono"
                />
                <button
                  type="button"
                  onClick={() => runMobileQuickAction('tap', tapCoords)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#B78CFF]/50 text-[#B78CFF] hover:bg-[#B78CFF]/10"
                >
                  Tap Screen %
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3">
              <p className="font-mono text-[11px] text-[#B78CFF]">
                LAUNCH ANDROID APPS &amp; SYSTEM SETTINGS
              </p>
              <div className="flex flex-wrap gap-2">
                {['YouTube', 'WhatsApp', 'Chrome', 'Maps', 'Camera', 'Phone'].map((app) => (
                  <button
                    key={app}
                    type="button"
                    onClick={() => runMobileQuickAction('open_app', app)}
                    className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                  >
                    {app}
                  </button>
                ))}
                {[
                  { key: 'wifi', label: 'Wi-Fi Settings' },
                  { key: 'bluetooth', label: 'Bluetooth' },
                  { key: 'display', label: 'Display' },
                  { key: 'battery', label: 'Battery' },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => runMobileQuickAction('open_settings', s.key)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]"
                  >
                    <Settings className="w-3 h-3 text-[#B78CFF]" />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customAppQuery.trim()) return;
                  runMobileQuickAction('open_app', customAppQuery.trim());
                }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={customAppQuery}
                  onChange={(e) => setCustomAppQuery(e.target.value)}
                  placeholder="App name or Android package (e.g. org.telegram.messenger)..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45"
                >
                  Open App
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* 1. Granular Permissions Matrix */}
        <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">
                Granular Permission Guardrails
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Enforced server-side before Screen Vision, Browser actions, or Mobile/Desktop Companion commands execute.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {devicePermissions.map((perm) => (
              <div
                key={perm.permissionKey}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{perm.label}</span>
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        perm.riskLevel === 'HIGH'
                          ? 'text-rose-400'
                          : perm.riskLevel === 'MEDIUM'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {perm.riskLevel} RISK
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug">
                    {perm.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    disabled={busyKey === perm.permissionKey}
                    onClick={() =>
                      void handleTogglePermission(perm.permissionKey, { granted: !perm.granted })
                    }
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      perm.granted
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                        : 'bg-slate-200 dark:bg-white/5 text-slate-500 border-transparent'
                    }`}
                  >
                    {perm.granted ? 'Granted' : 'Blocked'}
                  </button>

                  <button
                    type="button"
                    disabled={busyKey === perm.permissionKey}
                    onClick={() =>
                      void handleTogglePermission(perm.permissionKey, {
                        requiresConfirmation: !perm.requiresConfirmation,
                      })
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                      perm.requiresConfirmation
                        ? 'border-[#B78CFF]/50 text-[#B78CFF] bg-[#B78CFF]/10'
                        : 'border-slate-200 dark:border-white/10 text-slate-400'
                    }`}
                  >
                    {perm.requiresConfirmation ? 'Confirm Gate: ON' : 'Confirm Gate: OFF'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Connected Devices & Companion Agent Pairing */}
        <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold">
                Connected Control Adapters &amp; Companion Agents
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                View real online capabilities and pair native Windows/Android/Linux/macOS companion bridges.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBlueprint((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-[#77DDF7] shrink-0"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Companion Agent Setup Guide</span>
              {showBlueprint ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {deviceConnections.map((dev) => (
              <div
                key={dev.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {dev.platform === 'ANDROID' ? (
                      <Smartphone className="w-4 h-4 text-[#77DDF7]" />
                    ) : dev.platform === 'WEB' ? (
                      <Cpu className="w-4 h-4 text-[#B78CFF]" />
                    ) : (
                      <Laptop className="w-4 h-4 text-[#77DDF7]" />
                    )}
                    <div>
                      <p className="text-xs font-semibold">{dev.name}</p>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        {dev.platform} · {dev.agentType}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        dev.status === 'ONLINE'
                          ? 'text-emerald-400'
                          : dev.status === 'REVOKED'
                            ? 'text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {dev.status === 'ONLINE' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      {dev.status}
                    </span>
                    {dev.agentType !== 'WEB_SANDBOX' && (
                      <button
                        type="button"
                        disabled={busyKey === dev.id}
                        onClick={() => void handleRevokeDevice(dev.id)}
                        aria-label="Revoke device"
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                  <span>Browser DOM: {dev.capabilities.supportsBrowserDom ? 'YES' : 'NO'}</span>
                  <span>·</span>
                  <span>Screen Vision: {dev.capabilities.supportsScreenCapture ? 'YES' : 'NO'}</span>
                  <span>·</span>
                  <span>Mouse/Keys: {dev.capabilities.supportsMouse ? 'YES' : 'AGENT_REQUIRED'}</span>
                  <span>·</span>
                  <span>Apps: {dev.capabilities.supportsAppLaunch ? 'YES' : 'AGENT_REQUIRED'}</span>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handlePairAgent(e)}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="New companion device label (e.g. My Android Phone / Windows PC)..."
              className="flex-1 px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
            />
            <select
              value={agentPlatform}
              onChange={(e) =>
                setAgentPlatform(e.target.value as 'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX')
              }
              className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15"
            >
              <option value="WINDOWS">Windows Desktop Agent</option>
              <option value="ANDROID">Android Companion Bridge</option>
              <option value="MACOS">macOS Desktop Agent</option>
              <option value="LINUX">Linux Desktop Agent</option>
            </select>
            <button
              type="submit"
              disabled={!agentName.trim() || busyKey === 'pair'}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Generate Pairing Token</span>
            </button>
          </form>

          {issuedPairing && (
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-300">
                  One-Time Pairing Token Generated for {issuedPairing.name} (shown once, stored hashed)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      `${wsOrigin}/ws/agent?deviceId=${encodeURIComponent(issuedPairing.deviceId)}&token=${encodeURIComponent(issuedPairing.token)}`
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-mono text-[#77DDF7]"
                >
                  {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedToken ? 'Copied WS URL' : 'Copy WS URI'}</span>
                </button>
              </div>
              <pre className="p-2.5 rounded-lg bg-black/50 font-mono text-[11px] overflow-x-auto text-emerald-200">
                {`${wsOrigin}/ws/agent?deviceId=${issuedPairing.deviceId}&token=${issuedPairing.token}`}
              </pre>
            </div>
          )}

          {showBlueprint && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3 text-xs">
              <p className="font-semibold text-[#77DDF7]">
                Native Companion Integration Architecture (Windows Python &amp; Android Accessibility)
              </p>
              <p className="text-slate-600 dark:text-[#9AA8C7]">
                1. <strong>Windows / Linux / macOS</strong>: Connect a local Python <code>websockets</code> + <code>pyautogui</code>/<code>uiautomation</code> script to the pairing WebSocket URI above. Listen for JSON messages <code>{`{ type: 'execute_action', stepId, actionType, target }`}</code> and immediately halt local input threads on <code>{`{ type: 'emergency_stop' }`}</code>.
              </p>
              <p className="text-slate-600 dark:text-[#9AA8C7]">
                2. <strong>Android APK</strong>: FAIZA’s Android app includes built-in <code>FaizaScreenCaptureService</code> (MediaProjection) and opt-in <code>FaizaAccessibilityService</code> (<code>dispatchGesture</code>, <code>GLOBAL_ACTION_HOME</code>, <code>GLOBAL_ACTION_BACK</code>, <code>ACTION_SET_TEXT</code>), plus volume, flashlight, and app-launching intents.
              </p>
            </div>
          )}
        </section>

        {/* 3. Task Execution Loop & Confirmation Gates */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#B78CFF]" />
                <span>Plan Automation Task</span>
              </h2>
              <button
                type="button"
                disabled={busyKey === 'preset'}
                onClick={() => void handleRunPresetBrowserFlow()}
                className="px-2.5 py-1 rounded-lg border border-[#77DDF7]/45 text-[11px] font-medium text-[#77DDF7] hover:bg-[#77DDF7]/10"
              >
                Run Sample Browser Task
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateTask(e)} className="space-y-3">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title (e.g. Open YouTube on Phone)"
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
              />
              <input
                type="text"
                value={taskGoal}
                onChange={(e) => setTaskGoal(e.target.value)}
                placeholder="Task goal..."
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                    STEPS ({stepsDraft.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setStepsDraft((prev) => [
                        ...prev,
                        { actionType: 'browser_scroll_down', target: '' },
                      ])
                    }
                    className="text-xs text-[#77DDF7] hover:underline"
                  >
                    + Add Step
                  </button>
                </div>

                {stepsDraft.map((st, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <select
                      value={st.actionType}
                      onChange={(e) =>
                        setStepsDraft((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, actionType: e.target.value } : row
                          )
                        )
                      }
                      className="w-1/2 px-2 py-1.5 rounded-lg text-[11px] bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    >
                      {STEP_ACTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={st.target}
                      onChange={(e) =>
                        setStepsDraft((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, target: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Target URL / app / home / on..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                    {stepsDraft.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setStepsDraft((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        aria-label="Remove step"
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={!taskTitle.trim() || !taskGoal.trim() || busyKey === 'create_task'}
                className="w-full py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45"
              >
                Create Execution Plan
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
            <h2 className="font-display text-base font-semibold flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-[#77DDF7]" />
              <span>Automation Queue &amp; Confirmation Gates</span>
            </h2>

            {automationTasks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-6">
                No automation plans yet. Create a plan on the left or ask FAIZA in chat/voice to plan a task.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {automationTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{task.title}</p>
                        <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">{task.goal}</p>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          task.status === 'COMPLETED'
                            ? 'text-emerald-400'
                            : task.status === 'AWAITING_CONFIRMATION'
                              ? 'text-amber-400'
                              : task.status === 'FAILED' || task.status === 'CANCELLED'
                                ? 'text-rose-400'
                                : 'text-[#77DDF7]'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {task.steps.map((st) => (
                        <div
                          key={st.id}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono text-[10px] text-[#77DDF7] mr-2">
                              #{st.stepIndex + 1}
                            </span>
                            <span className="font-medium">{st.actionType}</span>
                            {st.target && (
                              <span className="text-slate-500 dark:text-[#8E9BB2] ml-1.5">
                                → {st.target}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {st.status}
                          </span>
                        </div>
                      ))}
                    </div>

                    {task.status === 'AWAITING_CONFIRMATION' && (
                      <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
                        <span className="flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                          <span>Sensitive or companion action requires explicit confirmation.</span>
                        </span>
                        <button
                          type="button"
                          disabled={busyKey === task.id}
                          onClick={() => void handleExecuteTask(task.id, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-[#070911] font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm &amp; Execute</span>
                        </button>
                      </div>
                    )}

                    {task.status === 'PLANNED' && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={busyKey === task.id}
                          onClick={() => void handleExecuteTask(task.id, false)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7]"
                        >
                          <Play className="w-3.5 h-3.5 text-[#77DDF7]" />
                          <span>Execute Plan</span>
                        </button>
                      </div>
                    )}

                    {task.errorMessage && (
                      <p className="text-[11px] text-rose-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{task.errorMessage}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. Action Audit Logs */}
        <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3">
          <h2 className="font-display text-base font-semibold">
            Security &amp; Action Audit Trail ({actionLogs.length})
          </h2>

          {actionLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              No audited actions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 font-mono text-[10px] uppercase text-slate-500 dark:text-[#8E9BB2]">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Target</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {actionLogs.slice(0, 30).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px]">{log.module}</td>
                      <td className="py-2 pr-3 font-medium">{log.action}</td>
                      <td className="py-2 pr-3 max-w-[260px] truncate text-slate-500 dark:text-[#8E9BB2]">
                        {log.target || '—'}
                      </td>
                      <td className="py-2 font-mono text-[11px]">
                        <span
                          className={
                            log.status === 'BLOCKED' || log.status === 'FAILED' || log.status === 'STOPPED'
                              ? 'text-rose-400'
                              : log.status === 'PENDING_CONFIRM'
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                          }
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
