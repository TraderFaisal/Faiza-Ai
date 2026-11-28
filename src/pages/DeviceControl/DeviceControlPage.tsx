import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Laptop,
  ListChecks,
  OctagonAlert,
  Play,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Smartphone,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { PermissionKey } from '../../types/faiza.ts';

const STEP_ACTION_OPTIONS = [
  { value: 'browser_search', label: 'Browser Search (Web Grounding)' },
  { value: 'browser_open_url', label: 'Browser Open URL' },
  { value: 'browser_scroll_down', label: 'Browser Scroll Down' },
  { value: 'browser_scroll_up', label: 'Browser Scroll Up' },
  { value: 'browser_new_tab', label: 'Browser Open New Tab' },
  { value: 'request_screen_analysis', label: 'Analyze Active Screen' },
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
  } = useFaiza();

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pair Companion Agent form
  const [agentName, setAgentName] = useState('');
  const [agentPlatform, setAgentPlatform] = useState<'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX'>('WINDOWS');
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

  useEffect(() => {
    void refreshDeviceControlState();
  }, [refreshDeviceControlState]);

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
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Safety & Architecture Banner */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#77DDF7]" />
              <h1 className="font-display text-xl sm:text-2xl font-semibold">
                Device Control, Permissions &amp; Automation Loop
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9AA8C7] leading-relaxed">
              Web browsers run inside an OS security sandbox: FAIZA controls the Inbuilt Browser &amp; Workspace directly, while real Windows/Android mouse, keyboard, and app-launch automation requires pairing a verified local Companion Agent over <code className="font-mono text-[#77DDF7]">/ws/agent</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshDeviceControlState()}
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
                ? 'border-rose-500/45 bg-rose-500/10 text-rose-300'
                : 'border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#77DDF7]'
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

        {/* 1. Granular Permissions Matrix */}
        <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">
                Granular Permission Guardrails
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Enforced server-side before Screen Vision, Browser actions, or Companion Agent commands execute.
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
              placeholder="New companion device label (e.g. Faisal Windows PC)..."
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
                2. <strong>Android</strong>: Implement a foreground <code>MediaProjection</code> service for screen capture and an opt-in <code>AccessibilityService</code> for <code>dispatchGesture</code>/<code>GLOBAL_ACTION_BACK</code>/<code>GLOBAL_ACTION_HOME</code>, authenticated over <code>/ws/agent</code>.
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
                placeholder="Task title (e.g. Research Quantum News)"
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
                      placeholder="Target URL / query / app..."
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
