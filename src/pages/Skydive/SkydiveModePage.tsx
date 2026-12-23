import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  History,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  getSkydiveWsUrl,
  skydiveClient,
} from '../../services/skydive/skydiveClient.ts';
import {
  DEFAULT_SKYDIVE_SETTINGS,
  type SkydiveAgentState,
  type SkydiveAuditEntry,
  type SkydiveCompanionPublic,
  type SkydiveMode,
  type SkydivePairingSessionPublic,
  type SkydiveSettings,
  type SkydiveTask,
  type SkydiveWsEvent,
} from '../../types/skydive.ts';
import { SkydiveOrb } from '../../components/Skydive/SkydiveOrb.tsx';
import { SkydiveCompanionPanel } from '../../components/Skydive/SkydiveCompanionPanel.tsx';
import { SkydiveScreenPreview } from '../../components/Skydive/SkydiveScreenPreview.tsx';
import { SkydiveActionLog } from '../../components/Skydive/SkydiveActionLog.tsx';
import { SkydiveSettingsPanel } from '../../components/Skydive/SkydiveSettingsPanel.tsx';

const QUICK_PROMPTS = [
  'Open YouTube and search for CID',
  'Search Google for RTX 5080 specs',
  'Guide me to clear browser cache',
  'Inspect current screen layout',
];

export const SkydiveModePage: React.FC = () => {
  const {
    setActivePage,
    continuousVoiceActive,
    toggleContinuousVoice,
    liveUserTranscript,
    speakText,
  } = useFaiza();
  const [settings, setSettings] = useState<SkydiveSettings>(DEFAULT_SKYDIVE_SETTINGS);
  const [companions, setCompanions] = useState<SkydiveCompanionPublic[]>([]);
  const [activeCompanionConnected, setActiveCompanionConnected] = useState(false);
  const [latestScreenshot, setLatestScreenshot] = useState<{
    dataUrl: string;
    capturedAt: string;
    companionId: string;
    width: number | null;
    height: number | null;
  } | null>(null);
  const [tasks, setTasks] = useState<SkydiveTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<SkydiveAuditEntry[]>([]);
  const [pairing, setPairing] = useState<SkydivePairingSessionPublic | null>(null);
  const [availableModels, setAvailableModels] = useState<
    Array<{ id: string; label: string; provider: string }>
  >([{ id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast Planner)', provider: 'Gemini' }]);
  const [promptInput, setPromptInput] = useState('');
  const [runMode, setRunMode] = useState<SkydiveMode>('dry-run');
  const [savingSettings, setSavingSettings] = useState(false);
  const [pairingLoading, setPairingLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'history' | 'audit'>('history');
  const [wsConnected, setWsConnected] = useState(false);

  const lastEscTimeRef = useRef<number>(0);
  const lastSpokenRef = useRef<string>('');
  const pendingConsumedRef = useRef(false);

  const currentTask = tasks.find((t) => t.id === selectedTaskId) || tasks[0] || null;

  const orbState: SkydiveAgentState = continuousVoiceActive
    ? 'LISTENING'
    : currentTask
      ? currentTask.state
      : 'IDLE';

  const upsertTask = useCallback((incoming: SkydiveTask) => {
    setTasks((prev) => {
      const idx = prev.findIndex((item) => item.id === incoming.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = incoming;
        return copy;
      }
      return [incoming, ...prev].slice(0, 30);
    });
    setSelectedTaskId(incoming.id);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await skydiveClient.bootstrap();
      setSettings(data.settings);
      setRunMode(data.settings.defaultMode);
      setCompanions(data.companions);
      setActiveCompanionConnected(data.activeCompanionConnected);
      setLatestScreenshot(data.latestScreenshot);
      setTasks(data.tasks);
      if (data.tasks.length > 0) setSelectedTaskId((prev) => prev || data.tasks[0].id);
      setAuditLogs(data.auditLogs);
      setPairing(data.pairing);
      if (data.availableModels.length > 0) setAvailableModels(data.availableModels);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to connect to FAIZA SKYDIVE.');
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Authenticated real-time WebSocket stream with auto-reconnect
  useEffect(() => {
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = async () => {
      try {
        const url = await getSkydiveWsUrl();
        if (closed) return;
        ws = new WebSocket(url);

        ws.onopen = () => {
          if (!closed) setWsConnected(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as SkydiveWsEvent;
            if (msg.type === 'snapshot' && msg.payload && typeof msg.payload === 'object') {
              const snap = msg.payload as {
                settings?: SkydiveSettings;
                companions?: SkydiveCompanionPublic[];
                activeCompanionConnected?: boolean;
                latestScreenshot?: typeof latestScreenshot;
                tasks?: SkydiveTask[];
              };
              if (snap.settings) setSettings(snap.settings);
              if (snap.companions) setCompanions(snap.companions);
              if (typeof snap.activeCompanionConnected === 'boolean') {
                setActiveCompanionConnected(snap.activeCompanionConnected);
              }
              if (snap.latestScreenshot !== undefined) setLatestScreenshot(snap.latestScreenshot);
              if (Array.isArray(snap.tasks)) setTasks(snap.tasks);
            } else if (msg.type === 'companion_status' && msg.payload && typeof msg.payload === 'object') {
              const p = msg.payload as {
                companions: SkydiveCompanionPublic[];
                activeCompanionConnected: boolean;
              };
              setCompanions(p.companions);
              setActiveCompanionConnected(p.activeCompanionConnected);
            } else if (msg.type === 'screenshot' && msg.payload) {
              setLatestScreenshot(msg.payload as typeof latestScreenshot);
            } else if (msg.type === 'task_update' && msg.payload) {
              upsertTask(msg.payload as SkydiveTask);
            } else if (msg.type === 'emergency_stop') {
              setStatusError('Emergency stop triggered (Esc ×2). All actions halted.');
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (!closed) {
            reconnectTimer = window.setTimeout(() => void connect(), 3000);
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    void connect();
    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [upsertTask]);

  // Double-Esc emergency stop listener (matches Open Skydive spec)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscTimeRef.current < 650) {
        lastEscTimeRef.current = 0;
        void skydiveClient.emergencyStop().catch(() => undefined);
      } else {
        lastEscTimeRef.current = now;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleRunTask = useCallback(
    async (rawPrompt?: string, overrideMode?: SkydiveMode) => {
      const prompt = (rawPrompt ?? promptInput).trim();
      if (!prompt) return;
      setSubmitting(true);
      setStatusError(null);
      try {
        const task = await skydiveClient.runTask({
          prompt,
          mode: overrideMode || runMode,
        });
        upsertTask(task);
        if (!rawPrompt) setPromptInput('');

        if (settings.speakProgress && task.state !== 'ERROR') {
          const phrase = `Okay, FAIZA SKYDIVE is starting in ${task.mode} mode.`;
          if (lastSpokenRef.current !== phrase) {
            lastSpokenRef.current = phrase;
            void speakText(phrase);
          }
        }
        // Refresh audit log after creating a task
        const boot = await skydiveClient.bootstrap().catch(() => null);
        if (boot) setAuditLogs(boot.auditLogs);
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'Failed to start Skydive task.');
      } finally {
        setSubmitting(false);
      }
    },
    [promptInput, runMode, settings.speakProgress, speakText, upsertTask]
  );

  // Pick up voice triggers dispatched from FaizaContext
  useEffect(() => {
    if (!pendingConsumedRef.current) {
      pendingConsumedRef.current = true;
      try {
        const pending = window.sessionStorage.getItem('faiza_pending_skydive_prompt_v1');
        if (pending) {
          window.sessionStorage.removeItem('faiza_pending_skydive_prompt_v1');
          void handleRunTask(pending);
        }
      } catch {
        // ignore storage errors
      }
    }

    const onTrigger = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail && detail.trim()) {
        void handleRunTask(detail.trim());
      }
    };
    window.addEventListener('faiza:run-skydive', onTrigger);
    return () => window.removeEventListener('faiza:run-skydive', onTrigger);
  }, [handleRunTask]);

  const handleUpdateSettings = async (patch: Partial<SkydiveSettings>) => {
    setSavingSettings(true);
    try {
      const next = await skydiveClient.saveSettings(patch);
      setSettings(next);
      if (patch.defaultMode) setRunMode(patch.defaultMode);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleStartPairing = async () => {
    setPairingLoading(true);
    try {
      const created = await skydiveClient.startPairing();
      setPairing(created);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not create pairing code.');
    } finally {
      setPairingLoading(false);
    }
  };

  const handleRevokeCompanion = async (id: string) => {
    try {
      await skydiveClient.revokeCompanion(id);
      setCompanions((prev) => prev.filter((c) => c.id !== id));
      setActiveCompanionConnected((prev) => {
        const remaining = companions.filter((c) => c.id !== id);
        return prev && remaining.some((c) => c.connected);
      });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not revoke companion.');
    }
  };

  const handleControl = async (action: 'pause' | 'resume' | 'stop' | 'emergency_stop') => {
    try {
      if (action === 'emergency_stop' || !currentTask) {
        await skydiveClient.emergencyStop();
      } else {
        const updated = await skydiveClient.controlTask(currentTask.id, action);
        if (updated) upsertTask(updated);
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Control request failed.');
    }
  };

  const handleConfirm = async (approved: boolean) => {
    if (!currentTask) return;
    try {
      await skydiveClient.confirmAction(currentTask.id, approved);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not submit confirmation.');
    }
  };

  const handleClearAudit = async () => {
    try {
      await skydiveClient.clearAuditLogs();
      setAuditLogs([]);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not clear audit logs.');
    }
  };

  return (
    <div className="flex-1 h-full min-h-0 w-full faiza-mobile-scroll bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_45%),linear-gradient(180deg,_#030712_0%,_#020617_100%)] text-slate-100 p-3.5 sm:p-6 pb-[max(6rem,env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActivePage('hud')}
              className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white hover:border-cyan-500/40 transition-colors"
              aria-label="Back to Home HUD"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  FAIZA SKYDIVE
                </h1>
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/10 text-cyan-200">
                  Open Skydive Bridge
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Autonomous desktop agent powered by the Open Skydive protocol & 4-layer Safety Gate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span
              className={`px-2.5 py-1 rounded border ${
                wsConnected
                  ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {wsConnected ? 'Bridge Live' : 'Reconnecting'}
            </span>
            <span
              className={`px-2.5 py-1 rounded border ${
                activeCompanionConnected
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {activeCompanionConnected ? 'Desktop Paired' : 'No Desktop Connected'}
            </span>
          </div>
        </header>

        {statusError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              className="text-[11px] underline text-rose-100 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Primary Orb + Command Console */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 rounded-xl border border-cyan-500/25 bg-slate-950/75 backdrop-blur-md p-5 flex flex-col items-center justify-center gap-4">
            <SkydiveOrb
              state={orbState}
              connected={activeCompanionConnected}
              onClick={() => {
                void toggleContinuousVoice();
              }}
            />

            {continuousVoiceActive && liveUserTranscript && (
              <p className="text-[11px] font-mono text-cyan-200/90 text-center max-w-full truncate">
                “{liveUserTranscript}”
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunTask();
              }}
              className="w-full space-y-2.5"
            >
              <div className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-slate-900/90 px-3 py-2 focus-within:border-cyan-400">
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder='Ask FAIZA SKYDIVE (e.g., "Open YouTube and search CID")'
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    void toggleContinuousVoice();
                  }}
                  title="Voice command (English / Bangla / Banglish)"
                  className={`p-1.5 rounded-lg transition-colors ${
                    continuousVoiceActive
                      ? 'bg-cyan-500/25 text-cyan-100'
                      : 'text-cyan-300 hover:bg-cyan-500/15'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={submitting || !promptInput.trim()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Run
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(['dry-run', 'guide', 'background', 'drive'] as SkydiveMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRunMode(m)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border transition-colors ${
                        runMode === m
                          ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">
                  {runMode === 'drive' && !activeCompanionConnected
                    ? 'Drive requires online companion'
                    : 'Safety Gate Active'}
                </span>
              </div>
            </form>

            <div className="w-full flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setPromptInput(q)}
                  className="text-[10px] px-2 py-1 rounded border border-slate-800 bg-slate-900/60 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
                >
                  <Sparkles className="w-2.5 h-2.5 inline mr-1 text-cyan-400" />
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-5">
            <SkydiveActionLog
              task={currentTask}
              onControl={(action) => void handleControl(action)}
              onConfirm={(approved) => void handleConfirm(approved)}
            />
          </div>
        </section>

        {/* Secondary Grid: Preview, Companion Pairing, Settings */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <SkydiveScreenPreview
            screenshot={latestScreenshot}
            settings={settings}
            connected={activeCompanionConnected}
            onToggleSetting={(key, value) => void handleUpdateSettings({ [key]: value })}
          />
          <SkydiveCompanionPanel
            companions={companions}
            pairing={pairing}
            activeCompanionConnected={activeCompanionConnected}
            onStartPairing={handleStartPairing}
            onRevokeCompanion={handleRevokeCompanion}
            loading={pairingLoading}
          />
          <SkydiveSettingsPanel
            settings={settings}
            availableModels={availableModels}
            onUpdate={(patch) => void handleUpdateSettings(patch)}
            saving={savingSettings}
          />
        </section>

        {/* Task History & Security Audit Log */}
        <section className="rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBottomTab('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  bottomTab === 'history'
                    ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" /> Task History ({tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('audit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  bottomTab === 'audit'
                    ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Security Audit ({auditLogs.length})
              </button>
            </div>
            {bottomTab === 'audit' && auditLogs.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearAudit()}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-300"
              >
                <Trash2 className="w-3 h-3" /> Clear Audit Log
              </button>
            )}
          </div>

          {bottomTab === 'history' ? (
            tasks.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No Skydive tasks run yet.</p>
            ) : (
              <div className="divide-y divide-slate-800/70 max-h-64 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
                {tasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className={`w-full text-left py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-900/70 transition-colors ${
                      currentTask?.id === t.id ? 'bg-cyan-500/5' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-white truncate">{t.prompt}</div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        {t.mode.toUpperCase()} · {t.platform} · {t.steps.length} steps ·{' '}
                        {new Date(t.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded border border-slate-700 text-slate-300 shrink-0">
                      {t.state}
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No security audit events recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800/70 max-h-64 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2 px-2 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-cyan-300 mr-2">{log.action}</span>
                    <span className="text-slate-200">{log.summary}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="text-[10px] text-slate-500 text-center pt-1">
          Open Skydive integration preserves original MIT License — © 2026 Freefall contributors &amp; Open Skydive contributors. Authenticated MCP bridge: <code>/api/skydive/mcp</code>
        </footer>
      </div>
    </div>
  );
};
