import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  Bot,
  Calculator,
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  FileCode2,
  Globe,
  ImagePlus,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { UltronCharacter } from '../../components/Avatar/UltronCharacter.tsx';
import { UltronNeuralOrb } from '../../components/Ultron/UltronNeuralOrb.tsx';
import { UltronEngineSettingsPanel } from '../../components/Ultron/UltronEngineSettingsPanel.tsx';
import { UltronSettingsPanel } from '../../components/Ultron/UltronSettingsPanel.tsx';
import { ultronClient } from '../../services/ultron/ultronClient.ts';
import {
  startVoiceCapture,
  type RecognitionSession,
} from '../../services/voice/speechRecognition.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import {
  DEFAULT_ULTRON_MODE_CONFIG,
  type UltronAgentDefinition,
  type UltronAgentId,
  type UltronAgentStatus,
  type UltronConcreteProviderId,
  type UltronModeConfig,
  type UltronOrbState,
  type UltronPendingConfirmation,
  type UltronRunSummary,
  type UltronSecretProviderId,
  type UltronStatusResponse,
  type UltronSubtaskState,
  type UltronToolAuditEntry,
  type UltronToolId,
} from '../../types/ultron.ts';

type UltronTab = 'COMMAND' | 'TOOLS' | 'SETTINGS';

type MoodShortcutId = 'normal' | 'savage' | 'islamic' | 'business' | 'cute' | 'ultron';

const MOOD_SHORTCUTS: Array<{ id: MoodShortcutId; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'savage', label: 'Savage' },
  { id: 'islamic', label: 'Islamic' },
  { id: 'business', label: 'Business' },
  { id: 'cute', label: 'Cute' },
  { id: 'ultron', label: 'Ultron' },
];

const AGENT_STATUS_CLASS: Record<UltronAgentStatus, string> = {
  pending: 'border-white/10 text-neutral-400 bg-white/[0.02]',
  queued: 'border-amber-500/30 text-amber-200 bg-amber-950/20',
  running: 'border-red-500/50 text-red-100 bg-red-950/30',
  waiting_confirm: 'border-orange-400/55 text-orange-100 bg-orange-950/30',
  completed: 'border-emerald-500/40 text-emerald-200 bg-emerald-950/20',
  failed: 'border-rose-500/45 text-rose-200 bg-rose-950/25',
  cancelled: 'border-zinc-500/35 text-zinc-300 bg-zinc-900/40',
};

const AUDIT_STATUS_CLASS: Record<UltronToolAuditEntry['status'], string> = {
  ALLOWED: 'text-sky-300 border-sky-500/30 bg-sky-950/20',
  EXECUTED: 'text-emerald-300 border-emerald-500/30 bg-emerald-950/20',
  PENDING_CONFIRM: 'text-amber-300 border-amber-500/35 bg-amber-950/20',
  BLOCKED: 'text-rose-300 border-rose-500/35 bg-rose-950/25',
  FAILED: 'text-red-300 border-red-500/35 bg-red-950/25',
  STOPPED: 'text-zinc-300 border-zinc-500/35 bg-zinc-900/40',
};

const QUICK_PROMPTS = [
  'Analyze this architecture and break down security & scalability risks',
  'Research the latest open-source LLM routing strategies and summarize pros/cons',
  'Check my FAIZA memories for recent projects and suggest next action steps',
  'Calculate (1250 * 1.18) + (480 / 6) and explain the breakdown',
];

function getToolIcon(toolId: UltronToolId) {
  switch (toolId) {
    case 'web_search':
      return Search;
    case 'browser_fetch':
      return Globe;
    case 'calculator':
      return Calculator;
    case 'file_analysis':
      return FileCode2;
    case 'screenshot_analysis':
      return Camera;
    case 'memory_lookup':
      return Database;
    case 'device_action':
      return Smartphone;
    default:
      return Wrench;
  }
}

export const UltronModePage: React.FC = () => {
  const {
    avatarMode,
    setAvatarMode,
    setActivePage,
    ultronSettings,
    updateUltronSettings,
    resetUltronSettings,
    setUltronFullscreenOpen,
    preferences,
    messages,
  } = useFaiza();

  const [tab, setTab] = useState<UltronTab>('COMMAND');
  const [status, setStatus] = useState<UltronStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Command workspace state
  const [prompt, setPrompt] = useState('');
  const [runMode, setRunMode] = useState<'auto' | 'single' | 'multi_agent'>('auto');
  const [orbState, setOrbState] = useState<UltronOrbState>('IDLE');
  const [orbDetail, setOrbDetail] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [subtasks, setSubtasks] = useState<UltronSubtaskState[]>([]);
  const [streamedText, setStreamedText] = useState('');
  const [runError, setRunError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<UltronRunSummary | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<UltronPendingConfirmation | null>(null);
  const [usageStats, setUsageStats] = useState<{
    provider: string;
    model: string;
    totalTokens: number;
  } | null>(null);
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);

  // Voice capture / TTS state
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const recognitionRef = useRef<RecognitionSession | null>(null);
  const runAbortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoSpokeRunRef = useRef<string | null>(null);

  // Tools & audit state
  const [selectedTool, setSelectedTool] = useState<UltronToolId>('calculator');
  const [toolInputPrimary, setToolInputPrimary] = useState('');
  const [toolInputSecondary, setToolInputSecondary] = useState('');
  const [toolRunning, setToolRunning] = useState(false);
  const [toolResult, setToolResult] = useState<{
    ok: boolean;
    requiresConfirmation?: boolean;
    blocked?: boolean;
    summary: string;
    data?: unknown;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<UltronToolAuditEntry[]>([]);

  const config: UltronModeConfig = status?.config || DEFAULT_ULTRON_MODE_CONFIG;

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await ultronClient.getStatus();
      setStatus(res);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to load Ultron engine status.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    const entries = await ultronClient.getAuditLogs(30);
    setAuditLogs(entries);
  }, []);

  useEffect(() => {
    void loadStatus();
    void loadAuditLogs();
    // Ensure Ultron visual mode is active when entering the studio
    if (avatarMode !== 'ultron') {
      setAvatarMode('ultron');
    }
    return () => {
      recognitionRef.current?.abort();
      runAbortRef.current?.abort();
      faizaVoicePlayer.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveConfig = async (patch: Partial<UltronModeConfig>) => {
    setSavingConfig(true);
    setSaveNotice(null);
    try {
      const updated = await ultronClient.saveConfig(patch);
      setStatus((prev) => (prev ? { ...prev, config: updated } : prev));
      setSaveNotice('Ultron engine settings saved.');
    } catch (err) {
      setSaveNotice(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveKey = async (provider: UltronSecretProviderId, apiKey: string) => {
    const updated = await ultronClient.saveProviderKey(provider, apiKey);
    setStatus((prev) =>
      prev
        ? {
            ...prev,
            keyStatuses: updated.keyStatuses,
            providers: updated.providers,
          }
        : prev
    );
  };

  const handleTestConnection = async (params: {
    provider: UltronConcreteProviderId;
    model?: string;
    apiKey?: string;
  }) => {
    return ultronClient.testProviderConnection(params);
  };

  const handleSwitchMood = (mood: MoodShortcutId) => {
    faizaVoicePlayer.stop();
    setIsSpeaking(false);
    if (mood === 'ultron') {
      setAvatarMode('ultron');
      return;
    }
    if (mood === 'savage') {
      setAvatarMode('savage');
      setActivePage('hud');
      return;
    }
    if (mood === 'islamic') {
      setAvatarMode('islamic');
      setActivePage('hud');
      return;
    }
    if (mood === 'business') {
      setAvatarMode('businessman');
      setActivePage('hud');
      return;
    }
    if (mood === 'cute') {
      setAvatarMode('girlfriend');
      setActivePage('hud');
      return;
    }
    setAvatarMode('human_hologram');
    setActivePage('hud');
  };

  const speakResponse = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      faizaVoicePlayer.unlockAudio();
      setIsSpeaking(true);
      setOrbState('SPEAKING');
      setOrbDetail('Voice output active');
      void faizaVoicePlayer.speak({
        text: clean,
        voiceId: config.voiceId,
        speed: config.voiceRate,
        modeLabel: 'OpenUltron Mode',
        styleOverride:
          'Calm, intelligent, precise futuristic AI voice with confident, crisp articulation.',
        onStart: () => {
          setIsSpeaking(true);
          setOrbState('SPEAKING');
        },
        onLevel: (lvl) => setAudioLevel(lvl),
        onEnd: () => {
          setIsSpeaking(false);
          setAudioLevel(0);
          setOrbState((curr) => (curr === 'SPEAKING' ? 'SUCCESS' : curr));
          setOrbDetail('');
        },
        onError: () => {
          setIsSpeaking(false);
          setAudioLevel(0);
          setOrbState('IDLE');
        },
      });
    },
    [config.voiceId, config.voiceRate]
  );

  const handleStopSpeaking = () => {
    faizaVoicePlayer.stop((lvl) => setAudioLevel(lvl));
    setIsSpeaking(false);
    setOrbState('IDLE');
    setOrbDetail('');
  };

  const handleToggleVoiceInput = async () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }
    faizaVoicePlayer.stop();
    setIsSpeaking(false);
    setRunError(null);
    setIsRecording(true);
    setOrbState('LISTENING');
    setOrbDetail('Listening for command...');

    const session = await startVoiceCapture({
      onInterim: (text) => setPrompt(text),
      onTranscribingStart: () => {
        setOrbState('THINKING');
        setOrbDetail('Transcribing speech...');
      },
      onTranscribingEnd: () => {
        setOrbDetail('');
      },
      onLevel: (lvl) => setAudioLevel(lvl),
      onFinal: (text) => {
        setPrompt(text);
        setIsRecording(false);
        setAudioLevel(0);
        setOrbState('IDLE');
      },
      onError: (msg) => {
        setRunError(msg);
        setIsRecording(false);
        setAudioLevel(0);
        setOrbState('ERROR');
        setOrbDetail(msg);
      },
      onEnd: () => {
        setIsRecording(false);
        setAudioLevel(0);
      },
    });
    recognitionRef.current = session;
  };

  const handleImagePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setRunError('Screenshot must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedImage({ name: file.name, dataUrl: reader.result });
        setRunError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const conversationSnippet = useMemo(() => {
    const recent = messages.slice(-4);
    if (recent.length === 0) return '';
    return recent
      .map((m) => `${m.role === 'user' ? 'User' : 'FAIZA'}: ${m.content.slice(0, 260)}`)
      .join('\n');
  }, [messages]);

  const handleRunCommand = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || isRunning) return;

    faizaVoicePlayer.stop();
    setIsSpeaking(false);
    if (config.autoSpeak) faizaVoicePlayer.unlockAudio();

    setRunError(null);
    setStreamedText('');
    setSubtasks([]);
    setLastRun(null);
    setPendingConfirm(null);
    setUsageStats(null);
    setIsRunning(true);
    setOrbState('THINKING');
    setOrbDetail('Planning via OmniRoute...');

    const ac = new AbortController();
    runAbortRef.current = ac;

    let finalReplyBuffer = '';
    let receivedRunId = '';

    try {
      await ultronClient.streamRun({
        prompt: text,
        mode: runMode,
        imageDataUrl: attachedImage?.dataUrl,
        conversationContext: conversationSnippet,
        signal: ac.signal,
        onEvent: (event) => {
          switch (event.type) {
            case 'run_started':
              receivedRunId = event.runId;
              setActiveRunId(event.runId);
              break;
            case 'orb_state':
              setOrbState(event.state);
              setOrbDetail(event.detail || '');
              break;
            case 'plan_ready':
              setSubtasks(event.subtasks);
              break;
            case 'agent_update':
              setSubtasks((prev) => {
                const idx = prev.findIndex((s) => s.id === event.subtask.id);
                if (idx === -1) return [...prev, event.subtask];
                const next = [...prev];
                next[idx] = event.subtask;
                return next;
              });
              break;
            case 'tool_event':
              setAuditLogs((prev) => [event.entry, ...prev].slice(0, 30));
              break;
            case 'confirm_required':
              setPendingConfirm(event.confirmation);
              setOrbState('EXECUTING');
              setOrbDetail('Awaiting user confirmation');
              break;
            case 'token':
              finalReplyBuffer += event.delta;
              setStreamedText((prev) => prev + event.delta);
              break;
            case 'usage':
              setUsageStats({
                provider: event.provider,
                model: event.model,
                totalTokens: event.totalTokens,
              });
              break;
            case 'done':
              setLastRun(event.run);
              setSubtasks(event.run.subtasks);
              setStreamedText(event.run.finalAnswer || finalReplyBuffer);
              setPendingConfirm(null);
              if (event.run.status === 'cancelled') {
                setOrbState('IDLE');
                setOrbDetail('Run cancelled');
              } else if (event.run.status === 'failed') {
                setOrbState('ERROR');
                setOrbDetail(event.run.error || 'Run failed');
              } else {
                setOrbState('SUCCESS');
                setOrbDetail(
                  `${event.run.providerUsed?.toUpperCase() || 'OMNIROUTE'} · ${event.run.totalTokens} tokens`
                );
                if (
                  config.autoSpeak &&
                  event.run.finalAnswer &&
                  autoSpokeRunRef.current !== event.run.runId
                ) {
                  autoSpokeRunRef.current = event.run.runId;
                  speakResponse(event.run.finalAnswer);
                }
              }
              break;
            case 'error':
              setRunError(event.message);
              setOrbState('ERROR');
              setOrbDetail(event.message);
              break;
          }
        },
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setOrbState('IDLE');
        setOrbDetail('Stopped by user');
      } else {
        const msg = err instanceof Error ? err.message : 'Ultron execution failed.';
        setRunError(msg);
        setOrbState('ERROR');
        setOrbDetail(msg);
      }
    } finally {
      setIsRunning(false);
      runAbortRef.current = null;
      if (receivedRunId) {
        setActiveRunId(null);
      }
      void loadAuditLogs();
    }
  };

  const handleCancelRun = async () => {
    if (activeRunId) {
      await ultronClient.cancelRun(activeRunId);
    }
    runAbortRef.current?.abort();
    setIsRunning(false);
    setPendingConfirm(null);
    setOrbState('IDLE');
    setOrbDetail('Cancelled');
  };

  const handleConfirmDecision = async (approved: boolean) => {
    if (!pendingConfirm) return;
    await ultronClient.confirmTool(pendingConfirm.runId, pendingConfirm.confirmationId, approved);
    setPendingConfirm(null);
  };

  const handleRunManualTool = async (confirmed = false) => {
    setToolRunning(true);
    setToolResult(null);
    try {
      const input: Record<string, unknown> = {};
      if (selectedTool === 'calculator') input.expression = toolInputPrimary;
      else if (selectedTool === 'web_search') input.query = toolInputPrimary;
      else if (selectedTool === 'browser_fetch') input.url = toolInputPrimary;
      else if (selectedTool === 'file_analysis') {
        input.content = toolInputPrimary;
        input.filename = toolInputSecondary || 'snippet.txt';
      } else if (selectedTool === 'memory_lookup') input.query = toolInputPrimary;
      else if (selectedTool === 'device_action') {
        input.action = toolInputPrimary || 'open_settings';
        input.target = toolInputSecondary;
      } else if (selectedTool === 'screenshot_analysis') {
        input.imageDataUrl = attachedImage?.dataUrl || '';
        input.prompt = toolInputPrimary || 'Analyze this screenshot carefully.';
      }

      const res = await ultronClient.executeTool({
        toolId: selectedTool,
        input,
        confirmed,
      });
      setToolResult({
        ok: res.ok,
        requiresConfirmation: res.requiresConfirmation,
        blocked: res.blocked,
        summary: res.summary,
        data: res.data,
      });
      setAuditLogs((prev) => [res.auditEntry, ...prev].slice(0, 30));
    } catch (err) {
      setToolResult({
        ok: false,
        summary: err instanceof Error ? err.message : 'Tool execution error.',
      });
    } finally {
      setToolRunning(false);
    }
  };

  const agentCatalog: UltronAgentDefinition[] = status?.agents || [];
  const toolCatalog = status?.tools || [];
  const activeToolDef = toolCatalog.find((t) => t.id === selectedTool);

  const subtaskByAgent = useMemo(() => {
    const map = new Map<UltronAgentId, UltronSubtaskState>();
    for (const s of subtasks) map.set(s.agentId, s);
    return map;
  }, [subtasks]);

  const mappedCharacterState =
    orbState === 'RESEARCHING' || orbState === 'EXECUTING' ? 'THINKING' : orbState;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#070506] text-neutral-100 overflow-hidden">
      {/* Compact Header & Mood Switcher */}
      <header className="shrink-0 border-b border-red-500/25 bg-[#0A0607]/95 backdrop-blur-md px-3 sm:px-5 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg border border-red-500/50 bg-red-950/35 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-red-400" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-semibold tracking-wide text-red-50 truncate">
                FAIZA ULTRON MODE
              </h1>
              <p className="text-[11px] text-neutral-400 truncate">
                OmniRoute · 8-Agent Orchestrator · Reactive Neural Orb
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {MOOD_SHORTCUTS.map((m) => {
              const active = m.id === 'ultron';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSwitchMood(m.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-red-500/80 bg-red-600/25 text-red-100'
                      : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:text-neutral-100 hover:border-white/25'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Studio Navigation Tabs */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'COMMAND', label: 'Command', icon: Activity },
                { id: 'TOOLS', label: 'Tools & Audit', icon: Wrench },
                { id: 'SETTINGS', label: 'Settings', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'border-red-500/70 bg-red-950/35 text-red-100'
                      : 'border-transparent text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUltronFullscreenOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-neutral-300 hover:border-red-500/45 hover:text-red-100 inline-flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void loadStatus();
                void loadAuditLogs();
              }}
              aria-label="Refresh Ultron status"
              className="p-1.5 rounded-lg border border-white/10 text-neutral-300 hover:border-red-500/45"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {statusError && (
        <div className="shrink-0 mx-4 mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>{statusError}</span>
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="underline hover:text-white shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 faiza-mobile-scroll p-3 sm:p-5 pb-[max(5.5rem,env(safe-area-inset-bottom))] space-y-5">
        {tab === 'COMMAND' && (
          <div className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left / Center Stage + Command Input */}
            <div className="xl:col-span-7 space-y-4 min-w-0">
              {/* Visual Stage: Reactive Neural Orb + Optional Uploaded Character */}
              <section
                className="relative rounded-2xl border border-red-500/25 p-4 sm:p-5 overflow-hidden"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(127, 29, 29, 0.24) 0%, rgba(10, 6, 7, 0.96) 72%)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-orange-300 truncate">
                    {config.primaryProvider.toUpperCase()} · {config.model}
                    {config.fallbackProvider !== 'none'
                      ? ` → FALLBACK ${config.fallbackProvider.toUpperCase()}`
                      : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    {(['hybrid', 'orb', 'character'] as const).map((styleId) => (
                      <button
                        key={styleId}
                        type="button"
                        onClick={() => void handleSaveConfig({ visualStyle: styleId })}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border transition-colors ${
                          config.visualStyle === styleId
                            ? 'border-red-500/70 bg-red-600/25 text-red-100'
                            : 'border-white/10 text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {styleId === 'hybrid' ? 'Both' : styleId}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`flex flex-col sm:flex-row items-center justify-center gap-4 ${
                    config.visualStyle === 'hybrid' ? 'min-h-[250px]' : 'min-h-[235px]'
                  }`}
                >
                  {(config.visualStyle === 'orb' || config.visualStyle === 'hybrid') && (
                    <UltronNeuralOrb
                      state={orbState}
                      audioLevel={audioLevel}
                      colorPreset={config.orbColor}
                      animationEnabled={config.orbAnimationEnabled}
                      sizePx={config.visualStyle === 'hybrid' ? 196 : 230}
                      sublabel={orbDetail || 'Tap orb to toggle voice capture'}
                      onClick={() => void handleToggleVoiceInput()}
                    />
                  )}
                  {(config.visualStyle === 'character' || config.visualStyle === 'hybrid') && (
                    <div className="w-full max-w-[230px] flex items-center justify-center">
                      <UltronCharacter
                        state={
                          mappedCharacterState === 'SUCCESS' || mappedCharacterState === 'ERROR'
                            ? 'IDLE'
                            : mappedCharacterState === 'LISTENING'
                              ? 'LISTENING'
                              : mappedCharacterState === 'SPEAKING'
                                ? 'SPEAKING'
                                : mappedCharacterState === 'THINKING'
                                  ? 'THINKING'
                                  : 'IDLE'
                        }
                        audioLevel={audioLevel}
                        isStreaming={isRunning}
                        isSpeaking={isSpeaking}
                        hasError={orbState === 'ERROR'}
                        successActive={orbState === 'SUCCESS'}
                        settings={ultronSettings}
                        animationIntensity={preferences.animationIntensity}
                        heightCss={config.visualStyle === 'hybrid' ? '230px' : '290px'}
                        compactPreview
                        showStatus={false}
                        onClick={() => void handleToggleVoiceInput()}
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* Confirmation Gate Card */}
              {pendingConfirm && (
                <section className="rounded-xl border border-amber-400/55 bg-amber-950/25 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-semibold text-amber-100">
                        Tool Confirmation Required
                      </h3>
                      <p className="text-xs text-amber-100/85">
                        Agent <strong className="uppercase">{pendingConfirm.agentId}</strong> wants
                        to execute <strong>{pendingConfirm.toolId}</strong>.
                      </p>
                      <p className="text-[11px] text-amber-200/80 break-words">
                        {pendingConfirm.reason}
                      </p>
                      <pre className="mt-1 rounded-lg bg-black/45 border border-amber-500/20 p-2 text-[11px] font-mono text-neutral-200 overflow-x-auto">
                        {pendingConfirm.inputPreview}
                      </pre>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => void handleConfirmDecision(false)}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-neutral-200 hover:bg-white/10"
                    >
                      Deny
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmDecision(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold"
                    >
                      Approve &amp; Run
                    </button>
                  </div>
                </section>
              )}

              {/* Command Composer */}
              <section className="rounded-2xl border border-white/12 bg-[#0C0708] p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'single', label: 'Single' },
                        { id: 'multi_agent', label: 'Multi-Agent' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setRunMode(m.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                          runMode === m.id
                            ? 'border-red-500/70 bg-red-950/35 text-red-100'
                            : 'border-white/10 text-neutral-400 hover:text-neutral-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImagePicked}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg border border-white/10 text-[11px] text-neutral-300 hover:border-red-500/45 inline-flex items-center gap-1"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Vision</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleVoiceInput()}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors ${
                        isRecording
                          ? 'border-red-500 bg-red-600/30 text-white'
                          : 'border-white/10 text-neutral-300 hover:border-red-500/45'
                      }`}
                    >
                      {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{isRecording ? 'Stop Mic' : 'Voice'}</span>
                    </button>
                  </div>
                </div>

                {attachedImage && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-950/15 px-3 py-1.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-red-100 truncate">
                      <Eye className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                      <span className="truncate">Attached: {attachedImage.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachedImage(null)}
                      aria-label="Remove attached image"
                      className="text-neutral-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void handleRunCommand();
                    }
                  }}
                  placeholder="Give Ultron a command, research task, code review, or vision question... (Ctrl+Enter to run)"
                  className="w-full resize-none rounded-xl border border-white/12 bg-[#070506] px-3 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.slice(0, 2).map((qp, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPrompt(qp)}
                        className="text-[11px] text-neutral-400 hover:text-red-200 border border-white/10 hover:border-red-500/40 rounded-lg px-2 py-1 truncate max-w-[230px]"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {isSpeaking && (
                      <button
                        type="button"
                        onClick={handleStopSpeaking}
                        className="px-3 py-2 rounded-xl border border-orange-400/50 text-xs text-orange-200 inline-flex items-center gap-1.5"
                      >
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Mute</span>
                      </button>
                    )}
                    {isRunning ? (
                      <button
                        type="button"
                        onClick={() => void handleCancelRun()}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!prompt.trim()}
                        onClick={() => void handleRunCommand()}
                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Execute</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Streaming Final Response */}
              {(runError || streamedText || isRunning) && (
                <section className="rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-red-400" />
                      <h2 className="text-xs font-semibold tracking-wider uppercase text-red-100">
                        Ultron Synthesis Output
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {usageStats && (
                        <span className="font-mono text-[10px] text-orange-300">
                          {usageStats.provider.toUpperCase()} · {usageStats.totalTokens} tokens
                        </span>
                      )}
                      {streamedText && !isRunning && (
                        <button
                          type="button"
                          onClick={() =>
                            isSpeaking ? handleStopSpeaking() : speakResponse(streamedText)
                          }
                          className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-neutral-200 hover:border-red-500/50 inline-flex items-center gap-1"
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="w-3 h-3" />
                              <span>Stop Audio</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {runError && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                      {runError}
                    </div>
                  )}

                  {isRunning && !streamedText && (
                    <div className="flex items-center gap-2 text-xs text-neutral-400 py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-red-400" />
                      <span>{orbDetail || 'Agents collaborating...'}</span>
                    </div>
                  )}

                  {streamedText && (
                    <div
                      dir="auto"
                      className="prose prose-invert prose-sm max-w-none text-neutral-100 leading-relaxed prose-pre:bg-[#060405] prose-pre:border prose-pre:border-white/10"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamedText}</ReactMarkdown>
                    </div>
                  )}

                  {lastRun && (
                    <div className="pt-2 border-t border-white/10 flex flex-wrap gap-3 text-[11px] font-mono text-neutral-400">
                      <span>Mode: {lastRun.mode}</span>
                      <span>Iterations: {lastRun.iterationsUsed}</span>
                      <span>Status: {lastRun.status}</span>
                      {lastRun.modelUsed && <span>Model: {lastRun.modelUsed}</span>}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Column: 8-Agent Collaboration Board */}
            <aside className="xl:col-span-5 space-y-4 min-w-0">
              <section className="rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-100">
                      Specialized Agent Team ({agentCatalog.length || 8})
                    </h2>
                    <p className="text-[11px] text-neutral-400">
                      Max {config.maxAgents} parallel · {config.maxIterations} iteration cap
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-red-300">
                    {subtasks.filter((s) => s.status === 'completed').length}/
                    {subtasks.length || 8} DONE
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {agentCatalog.map((agent) => {
                    const st = subtaskByAgent.get(agent.id);
                    const statusKey: UltronAgentStatus = st?.status || 'pending';
                    return (
                      <div
                        key={agent.id}
                        className={`rounded-xl border p-3 space-y-1.5 transition-colors ${AGENT_STATUS_CLASS[statusKey]}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-semibold truncate"
                            style={{ color: agent.accentHex }}
                          >
                            {agent.name}
                          </span>
                          <span className="font-mono text-[9px] uppercase shrink-0">
                            {statusKey === 'running' ? (
                              <span className="inline-flex items-center gap-1">
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                RUN
                              </span>
                            ) : statusKey === 'completed' ? (
                              <span className="inline-flex items-center gap-0.5 text-emerald-300">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                OK
                              </span>
                            ) : statusKey === 'failed' ? (
                              <span className="inline-flex items-center gap-0.5 text-rose-300">
                                <XCircle className="w-2.5 h-2.5" />
                                ERR
                              </span>
                            ) : (
                              statusKey
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-400 leading-snug line-clamp-2">
                          {st?.title || agent.description}
                        </p>
                        {st && (st.provider || st.latencyMs) && (
                          <p className="font-mono text-[10px] text-neutral-500">
                            {st.provider?.toUpperCase()}
                            {st.latencyMs ? ` · ${st.latencyMs}ms` : ''}
                            {st.tokens ? ` · ${st.tokens}t` : ''}
                          </p>
                        )}
                        {st?.output && (
                          <p className="text-[11px] text-neutral-200 line-clamp-3 border-t border-white/10 pt-1.5 mt-1">
                            {st.output}
                          </p>
                        )}
                        {st?.error && (
                          <p className="text-[11px] text-rose-300 line-clamp-2">{st.error}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Recent Audit Log Preview */}
              <section className="rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                    Recent Tool Activity
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('TOOLS')}
                    className="text-[11px] text-orange-300 hover:underline"
                  >
                    Open Tools →
                  </button>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500">No tool executions logged yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {auditLogs.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-[#080506] px-2.5 py-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-neutral-200 truncate">{entry.toolId}</p>
                          <p className="text-neutral-400 truncate">{entry.summary}</p>
                        </div>
                        <span
                          className={`font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${
                            AUDIT_STATUS_CLASS[entry.status]
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}

        {tab === 'TOOLS' && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tool Runner */}
            <section className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-neutral-100">
                  Allowlisted Secure Tool Runner
                </h2>
                <p className="text-xs text-neutral-400">
                  Every execution checks user permissions, validates inputs, applies network protections, and writes an audit record.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {toolCatalog.map((tool) => {
                  const Icon = getToolIcon(tool.id);
                  const active = selectedTool === tool.id;
                  const permitted = config.toolPermissions[tool.permissionKey];
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setSelectedTool(tool.id);
                        setToolResult(null);
                      }}
                      className={`text-left rounded-xl border p-2.5 space-y-1 transition-colors ${
                        active
                          ? 'border-red-500/75 bg-red-950/30 text-red-100'
                          : 'border-white/10 bg-[#080607] text-neutral-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Icon className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                        <span
                          className={`font-mono text-[9px] ${
                            permitted ? 'text-emerald-400' : 'text-neutral-500'
                          }`}
                        >
                          {permitted ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-xs font-medium leading-tight">{tool.name}</p>
                    </button>
                  );
                })}
              </div>

              {activeToolDef && (
                <div className="rounded-xl border border-white/10 bg-[#070506] p-3.5 space-y-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-neutral-100">{activeToolDef.name}</p>
                    <p className="text-[11px] text-neutral-400">{activeToolDef.description}</p>
                    <p className="text-[11px] text-orange-300/85">{activeToolDef.platformNote}</p>
                  </div>

                  {selectedTool === 'file_analysis' ? (
                    <textarea
                      rows={5}
                      value={toolInputPrimary}
                      onChange={(e) => setToolInputPrimary(e.target.value)}
                      placeholder={activeToolDef.inputHint}
                      className="w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs font-mono text-neutral-100 focus:border-red-500 focus:outline-none"
                    />
                  ) : (
                    <input
                      type="text"
                      value={toolInputPrimary}
                      onChange={(e) => setToolInputPrimary(e.target.value)}
                      placeholder={activeToolDef.inputHint}
                      className="w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
                    />
                  )}

                  {(selectedTool === 'file_analysis' || selectedTool === 'device_action') && (
                    <input
                      type="text"
                      value={toolInputSecondary}
                      onChange={(e) => setToolInputSecondary(e.target.value)}
                      placeholder={
                        selectedTool === 'file_analysis'
                          ? 'Optional filename (e.g. server.ts)'
                          : 'Optional target (e.g. memory / tasks / settings)'
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
                    />
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={toolRunning}
                      onClick={() => void handleRunManualTool(false)}
                      className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      {toolRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>Run Tool</span>
                    </button>
                  </div>
                </div>
              )}

              {toolResult && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                    toolResult.ok
                      ? 'border-emerald-500/35 bg-emerald-950/15 text-emerald-100'
                      : toolResult.requiresConfirmation
                        ? 'border-amber-500/45 bg-amber-950/20 text-amber-100'
                        : 'border-rose-500/40 bg-rose-950/20 text-rose-100'
                  }`}
                >
                  <p className="font-medium">{toolResult.summary}</p>
                  {toolResult.requiresConfirmation && (
                    <button
                      type="button"
                      onClick={() => void handleRunManualTool(true)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold text-xs hover:bg-amber-400"
                    >
                      Confirm &amp; Execute
                    </button>
                  )}
                  {toolResult.data !== undefined && (
                    <pre className="rounded-lg bg-black/50 border border-white/10 p-2.5 text-[11px] font-mono text-neutral-200 overflow-x-auto max-h-64">
                      {JSON.stringify(toolResult.data, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </section>

            {/* Full Audit Log */}
            <section className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-neutral-100">Security Audit Trail</h2>
                <button
                  type="button"
                  onClick={() => void loadAuditLogs()}
                  className="text-xs text-orange-300 hover:underline"
                >
                  Refresh
                </button>
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-neutral-500">No Ultron audit records found yet.</p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {auditLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-white/10 bg-[#080506] p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-neutral-200 truncate">
                          {entry.toolId}
                        </span>
                        <span
                          className={`font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${
                            AUDIT_STATUS_CLASS[entry.status]
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-400 break-words">{entry.summary}</p>
                      <p className="font-mono text-[10px] text-neutral-500">
                        {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'SETTINGS' && (
          <div className="max-w-5xl mx-auto space-y-6">
            {saveNotice && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-3.5 py-2 text-xs text-amber-100">
                {saveNotice}
              </div>
            )}

            <UltronEngineSettingsPanel
              config={config}
              providers={status?.providers || []}
              keyStatuses={status?.keyStatuses || []}
              saving={savingConfig}
              onSaveConfig={handleSaveConfig}
              onSaveKey={handleSaveKey}
              onTestConnection={handleTestConnection}
            />

            <section className="rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5">
              <UltronSettingsPanel
                settings={ultronSettings}
                onChange={updateUltronSettings}
                onReset={resetUltronSettings}
                onToggleFullscreen={() => setUltronFullscreenOpen(true)}
              />
            </section>

            {/* Honest Platform Capabilities Readout */}
            {status?.platformCapabilities && (
              <section className="rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-orange-400" />
                  <h3 className="text-sm font-semibold text-neutral-100">
                    Platform Boundaries &amp; Capabilities
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5">
                    <p className="font-medium text-neutral-200">Voice Recognition</p>
                    <p className="text-neutral-400 leading-snug">
                      {status.platformCapabilities.webVoiceRecognition}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5">
                    <p className="font-medium text-neutral-200">Offline Android Wake-Word</p>
                    <p className="text-neutral-400 leading-snug">
                      {status.platformCapabilities.offlineWakeWordOnAndroid}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5">
                    <p className="font-medium text-neutral-200">Windows PC Control</p>
                    <p className="text-neutral-400 leading-snug">
                      {status.platformCapabilities.windowsPcControl}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5">
                    <p className="font-medium text-neutral-200">Arbitrary Shell Execution</p>
                    <p className="text-neutral-400 leading-snug">
                      {status.platformCapabilities.shellExecution}
                    </p>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        <footer className="max-w-7xl mx-auto pt-4 pb-2 text-center text-[11px] font-mono text-neutral-500">
          FAIZA AI — ULTRON MODE · Developed by Faisal Ahmed
        </footer>
      </div>
    </div>
  );
};
