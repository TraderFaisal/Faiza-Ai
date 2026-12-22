import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AppWindow,
  ArrowRight,
  AudioLines,
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  CheckCircle2,
  Circle,
  CloudSun,
  Command,
  Compass,
  Cpu,
  Database,
  Eye,
  Flame,
  FolderOpen,
  Globe,
  HardDrive,
  HeartHandshake,
  History,
  Home,
  LayoutGrid,
  Mail,
  Menu,
  MessageSquare,
  Mic,
  Monitor,
  Moon,
  PhoneCall,
  Search,
  Settings,
  Shield,
  Sparkles,
  Stethoscope,
  Sun,
  Terminal,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { getThemeColorMeta } from '../../../constants/themes.ts';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { apiClient } from '../../../services/apiClient.ts';
import { faizaVoicePlayer } from '../../../services/voice/speechSynthesis.ts';
import type { ChatMessage, UiDesignId } from '../../../types/faiza.ts';
import { readNativeDeviceStatus } from '../../../utils/mobileControl.ts';
import { HologramStage } from '../../Avatar/HologramStage.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { ThemeStudioPopover } from '../ThemeStudioPopover.tsx';
import { UI_DESIGN_OPTIONS } from '../hudHelpers.ts';
import { NokiaPhoneIcon } from '../../Nokia/NokiaPhoneIcon.tsx';

interface LayoutProps {
  compactPreview?: boolean;
}

const CONTEXTUAL_INSIGHTS = [
  '"Progress happens when focus meets intention."',
  '"Clarity turns complex goals into calm, steady execution."',
  '"Small deliberate steps build unstoppable momentum."',
  '"Precision in the quiet moments defines great work."',
];

function getTimeGreeting(date: Date, firstName?: string | null): string {
  const hr = date.getHours();
  const base = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const cleanName = firstName?.trim();
  return cleanName ? `${base}, ${cleanName}.` : `${base}.`;
}

function getReadableStateLabel(state: string, continuousActive: boolean): string {
  switch (state) {
    case 'USER_SPEAKING':
    case 'LISTENING':
      return continuousActive ? 'Hands-Free Listening' : 'Listening';
    case 'TRANSCRIBING':
      return 'Transcribing';
    case 'ANALYZING':
    case 'THINKING':
      return 'Thinking';
    case 'SEARCHING':
      return 'Searching Web';
    case 'EXECUTING':
    case 'TOOL_EXECUTING':
      return 'Executing Action';
    case 'SPEAKING':
      return 'Speaking';
    case 'QUIET_MODE':
      return 'Quiet Mode';
    case 'OFFLINE':
      return 'Offline';
    case 'ERROR':
      return 'Attention Needed';
    default:
      return 'Ready';
  }
}

interface RealSystemMetrics {
  cpuPct: number | null;
  memoryPct: number | null;
  diskPct: number | null;
  networkLabel: string;
  networkConnected: boolean;
}

export const SentinelCommandLayout: React.FC<LayoutProps> = ({ compactPreview = false }) => {
  const {
    firebaseUser,
    userProfile,
    preferences,
    updatePreferences,
    health,
    jarvisState,
    currentEmotion,
    audioLevel,
    avatarGesture,
    avatarMode,
    setAvatarMode,
    restorePreviousAvatarMode,
    ultronSettings,
    setUltronFullscreenOpen,
    ultronSuccessActive,
    isSpeaking: ctxIsSpeaking,
    chatError,
    assistantItems,
    refreshAssistantItems,
    messages,
    streamingText,
    isStreaming,
    sendMessage,
    activePage,
    setActivePage,
    hudChatOpen,
    setHudChatOpen,
    setSessionDrawerOpen,
    openSettingsTab,
    setHudToolModal,
    setCallModeOpen,
    setCommandPaletteOpen,
    openGmailHub,
    openPublicApisHub,
    continuousVoiceActive,
    liveUserTranscript,
    toggleContinuousVoice,
    startScreenShare,
    triggerAvatarGesture,
    stopSpeaking,
  } = useFaiza();

  const themeMeta = getThemeColorMeta(preferences.accentColor);
  const isDarkCanvas = preferences.theme !== 'light';
  const primaryAccent = themeMeta.primaryHex;
  const secondaryAccent = themeMeta.secondaryHex;
  const textAccent = isDarkCanvas ? themeMeta.primaryHex : themeMeta.lightPrimaryHex;
  const secondaryTextAccent = isDarkCanvas ? themeMeta.secondaryHex : themeMeta.lightSecondaryHex;

  const isAdminUser = Boolean(
    userProfile?.isAdmin || firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const firstName = useMemo(() => {
    const raw = userProfile?.displayName || firebaseUser?.displayName || '';
    const first = raw.trim().split(/\s+/)[0];
    return first || null;
  }, [firebaseUser?.displayName, userProfile?.displayName]);

  const [now, setNow] = useState(() => new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [uiPopoverOpen, setUiPopoverOpen] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [insightIdx, setInsightIdx] = useState(0);
  const [metrics, setMetrics] = useState<RealSystemMetrics>({
    cpuPct: null,
    memoryPct: null,
    diskPct: null,
    networkLabel: typeof navigator !== 'undefined' && navigator.onLine ? 'Connected' : 'Offline',
    networkConnected: typeof navigator !== 'undefined' ? navigator.onLine : true,
  });
  const [weather, setWeather] = useState<{
    location: string;
    temperatureC: number;
    feelsLikeC: number;
    humidity: number;
    windKmh: number;
    condition: string;
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Poll strictly real device metrics (no fabricated values)
  useEffect(() => {
    let cancelled = false;

    const sampleRealMetrics = async () => {
      const nativeStatus = readNativeDeviceStatus();
      const online =
        nativeStatus !== null
          ? nativeStatus.networkConnected
          : typeof navigator !== 'undefined'
            ? navigator.onLine
            : true;

      let memoryPct: number | null =
        typeof nativeStatus?.ramUsedPct === 'number' ? nativeStatus.ramUsedPct : null;

      if (memoryPct === null && typeof performance !== 'undefined') {
        const mem = (
          performance as unknown as {
            memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
          }
        ).memory;
        if (mem && mem.jsHeapSizeLimit > 0) {
          memoryPct = Math.min(
            100,
            Math.max(1, Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100))
          );
        }
      }

      let diskPct: number | null =
        typeof nativeStatus?.storageUsedPct === 'number' ? nativeStatus.storageUsedPct : null;

      if (
        diskPct === null &&
        typeof navigator !== 'undefined' &&
        navigator.storage &&
        typeof navigator.storage.estimate === 'function'
      ) {
        try {
          const est = await navigator.storage.estimate();
          if (est.quota && est.quota > 0 && typeof est.usage === 'number') {
            diskPct = Math.min(100, Math.max(1, Math.round((est.usage / est.quota) * 100)));
          }
        } catch {
          // unavailable in current origin context
        }
      }

      const netInfo =
        nativeStatus?.networkType ||
        (online
          ? (
              navigator as unknown as {
                connection?: { effectiveType?: string };
              }
            )?.connection?.effectiveType
            ? `Connected (${
                (
                  navigator as unknown as {
                    connection?: { effectiveType?: string };
                  }
                ).connection!.effectiveType!.toUpperCase()
              })`
            : 'Connected'
          : 'Offline');

      if (!cancelled) {
        setMetrics({
          cpuPct: null,
          memoryPct,
          diskPct,
          networkLabel: netInfo,
          networkConnected: online,
        });
      }
    };

    void sampleRealMetrics();
    const timer = setInterval(() => void sampleRealMetrics(), 12000);
    const onNetChange = () => void sampleRealMetrics();
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
  }, []);

  // Load real live weather via /api/weather/current (Open-Meteo)
  useEffect(() => {
    if (compactPreview) return;
    let cancelled = false;
    const loadFallbackWeather = async () => {
      try {
        const w = await apiClient.getQuickWeather({ city: 'Dhaka' });
        if (!cancelled) setWeather(w);
      } catch {
        // leave weather null so UI gracefully renders unavailable notice
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void apiClient
            .getQuickWeather({
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
            })
            .then((w) => {
              if (!cancelled) setWeather(w);
            })
            .catch(() => void loadFallbackWeather());
        },
        () => void loadFallbackWeather(),
        { timeout: 3500, maximumAge: 600_000 }
      );
    } else {
      void loadFallbackWeather();
    }

    return () => {
      cancelled = true;
    };
  }, [compactPreview]);

  const pendingTasks = useMemo(
    () => assistantItems.filter((item) => !item.completed),
    [assistantItems]
  );

  const lastAssistantReply = useMemo(() => {
    if (streamingText) return streamingText;
    const lastAi = [...messages].reverse().find((m) => m.role === 'assistant');
    return lastAi?.content || '';
  }, [messages, streamingText]);

  const isListening =
    jarvisState === 'LISTENING' ||
    jarvisState === 'USER_SPEAKING' ||
    jarvisState === 'TRANSCRIBING';
  const isSpeaking = ctxIsSpeaking || jarvisState === 'SPEAKING';

  const handleQuickAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickPrompt.trim();
    if (!text || isStreaming) return;
    if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
    setQuickPrompt('');
    setHudChatOpen(true);
    await sendMessage({ text });
  };

  const handleStarterAction = async (prompt: string, options?: { useWebSearch?: boolean }) => {
    if (compactPreview || isStreaming) return;
    if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
    setHudChatOpen(true);
    await sendMessage({ text: prompt, useWebSearch: options?.useWebSearch });
  };

  const toggleItem = async (id: string, current: boolean) => {
    await apiClient.updateAssistantItem(id, { completed: !current });
    await refreshAssistantItems();
  };

  const volumePct = Math.round((Number(preferences.voiceVolume) || 1.0) * 100);
  const isOnlineReady =
    metrics.networkConnected && health?.geminiApi !== 'DISCONNECTED' && jarvisState !== 'OFFLINE';

  const quickShortcuts: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    action: () => void;
  }> = [
    {
      id: 'ask',
      label: 'Ask Anything',
      icon: Sparkles,
      action: () => setHudChatOpen(true),
    },
    {
      id: 'search',
      label: 'Search the Web',
      icon: Globe,
      action: () =>
        void handleStarterAction('Find the latest helpful information on today’s top topics.', {
          useWebSearch: true,
        }),
    },
    {
      id: 'screen',
      label: 'Analyze Screen',
      icon: Monitor,
      action: () => {
        setActivePage('vision');
      },
    },
    {
      id: 'browser',
      label: 'Open Browser',
      icon: Compass,
      action: () => setActivePage('browser'),
    },
    {
      id: 'create',
      label: 'Create Something',
      icon: BookOpen,
      action: () =>
        void handleStarterAction(
          'Help me brainstorm and outline a fresh creative, study, or coding idea today.'
        ),
    },
    {
      id: 'talk',
      label: 'Talk to FAIZA',
      icon: HeartHandshake,
      action: () => setActivePage('companion'),
    },
  ];

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      active: !hudChatOpen && activePage === 'hud',
      onClick: () => {
        setHudChatOpen(false);
        setActivePage('hud');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      active: hudChatOpen && activePage === 'hud',
      onClick: () => {
        setHudChatOpen(true);
        setActivePage('hud');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'companion',
      label: 'Companion',
      icon: HeartHandshake,
      active: activePage === 'companion',
      onClick: () => {
        setActivePage('companion');
        setMobileMenuOpen(false);
      },
    },
    ...(preferences.savageModeEnabled !== false
      ? [
          {
            id: 'savage',
            label: 'Savage',
            icon: Flame,
            active: activePage === 'savage',
            onClick: () => {
              setActivePage('savage');
              setMobileMenuOpen(false);
            },
          },
        ]
      : []),
    {
      id: 'ultron',
      label: 'Ultron',
      icon: Cpu,
      active: activePage === 'ultron',
      onClick: () => {
        setAvatarMode('ultron');
        setActivePage('ultron');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'doctor',
      label: 'Doctor',
      icon: Stethoscope,
      active: activePage === 'doctor',
      onClick: () => {
        setAvatarMode('doctor');
        setActivePage('doctor');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'islamic',
      label: 'Islamic',
      icon: BookOpen,
      active: activePage === 'islamic',
      onClick: () => {
        setActivePage('islamic');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'business',
      label: 'Business',
      icon: Briefcase,
      active: activePage === 'business',
      onClick: () => {
        setActivePage('business');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'voice',
      label: 'Voice',
      icon: AudioLines,
      active: continuousVoiceActive,
      onClick: () => {
        setCallModeOpen(true);
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'tools',
      label: 'Tools',
      icon: Wrench,
      active: activePage === 'tools',
      onClick: () => {
        setActivePage('tools');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'nokia-games',
      label: 'Nokia Arcade',
      icon: NokiaPhoneIcon,
      active: activePage === 'nokia-games',
      onClick: () => {
        setActivePage('nokia-games');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'apps',
      label: 'Apps',
      icon: AppWindow,
      active: false,
      onClick: () => {
        openPublicApisHub();
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'browser',
      label: 'Browser',
      icon: Globe,
      active: activePage === 'browser',
      onClick: () => {
        setActivePage('browser');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'files',
      label: 'Vision',
      icon: FolderOpen,
      active: activePage === 'vision',
      onClick: () => {
        setActivePage('vision');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'system',
      label: 'System',
      icon: Monitor,
      active: activePage === 'device',
      onClick: () => {
        setActivePage('device');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'memory',
      label: 'Memory',
      icon: Brain,
      active: activePage === 'memory',
      onClick: () => {
        setActivePage('memory');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'knowledge',
      label: 'Tasks',
      icon: BookOpen,
      active: activePage === 'tasks',
      onClick: () => {
        setActivePage('tasks');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'models',
      label: 'Models',
      icon: Cpu,
      active: false,
      onClick: () => {
        openSettingsTab('AI_MODEL');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      active: activePage === 'settings',
      onClick: () => {
        setActivePage('settings');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'commands',
      label: 'Commands',
      icon: Command,
      active: false,
      onClick: () => {
        setCommandPaletteOpen(true);
        setMobileMenuOpen(false);
      },
    },
    ...(isAdminUser
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: Shield,
            active: activePage === 'admin',
            onClick: () => {
              setActivePage('admin');
              setMobileMenuOpen(false);
            },
          },
        ]
      : []),
  ];

  const handleHologramTap = () => {
    if (compactPreview) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    triggerAvatarGesture('greeting', 2200);
    setCallModeOpen(true);
  };

  return (
    <div
      className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#F4F7FB] dark:bg-[#070810] text-slate-900 dark:text-[#F4F6FF] select-none transition-colors duration-200"
      style={{
        backgroundImage: isDarkCanvas
          ? `
            radial-gradient(circle at 52% 40%, ${themeMeta.surfaceTintDark} 0%, rgba(7, 8, 16, 0.96) 72%),
            linear-gradient(to right, rgba(148, 163, 184, 0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.04) 1px, transparent 1px)
          `
          : `
            radial-gradient(circle at 52% 36%, ${themeMeta.surfaceTintLight} 0%, rgba(244, 247, 251, 0.98) 74%),
            linear-gradient(to right, rgba(15, 23, 42, 0.035) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(15, 23, 42, 0.035) 1px, transparent 1px)
          `,
        backgroundSize: '100% 100%, 56px 56px, 56px 56px',
      }}
    >
      {/* TOP COMMAND BAR */}
      <header
        className={`${
          compactPreview ? 'h-9 px-2.5' : 'h-14 px-3 sm:px-5'
        } relative z-20 shrink-0 border-b border-slate-200/90 dark:border-white/[0.08] bg-white/88 dark:bg-[#070810]/90 backdrop-blur-xl flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {!compactPreview && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle FAIZA Navigation"
              className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] text-slate-700 dark:text-[#F4F6FF] hover:border-[var(--faiza-accent)]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!compactPreview) setHudChatOpen(false);
            }}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div
              className={`${
                compactPreview ? 'w-6 h-6 rounded-md' : 'w-9 h-9 rounded-xl'
              } overflow-hidden flex items-center justify-center border shrink-0`}
              style={{
                borderColor: `${primaryAccent}77`,
                boxShadow: `0 0 12px ${themeMeta.glowRgba}`,
              }}
            >
              <img
                src="/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.jpg"
                alt="FAIZA AI"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p
                className={`font-display font-semibold tracking-[0.26em] text-slate-900 dark:text-[#F4F6FF] truncate ${
                  compactPreview ? 'text-[10px]' : 'text-sm sm:text-[15px]'
                }`}
              >
                FAIZA
              </p>
              {!compactPreview && (
                <p className="hidden sm:block font-mono text-[9px] tracking-[0.2em] text-slate-500 dark:text-[#9EA7BE] truncate">
                  AI COMPANION 2.0
                </p>
              )}
            </div>
          </button>
        </div>

        {!compactPreview ? (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Search or run commands"
              className="inline-flex items-center justify-center md:justify-start gap-2 min-w-[40px] min-h-[40px] md:min-h-[36px] px-2.5 md:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] text-xs text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 md:w-3.5 md:h-3.5" style={{ color: textAccent }} />
              <span className="hidden md:inline">Search &amp; commands...</span>
              <span className="hidden xl:inline font-mono text-[10px] text-slate-400 dark:text-[#6F768C]">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePage('companion')}
              style={{
                borderColor: `${primaryAccent}55`,
                color: textAccent,
                backgroundColor: isDarkCanvas ? '#101421' : '#FFFFFF',
              }}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Companion</span>
            </button>

            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              aria-label="Conversation History"
              title="Conversations & History"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:border-[var(--faiza-accent)] transition-colors"
            >
              <History className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => openGmailHub('inbox')}
              aria-label="Open Gmail Hub"
              title="Gmail Assistant"
              className="hidden sm:inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                setCallModeOpen(true);
              }}
              style={{ borderColor: `${primaryAccent}55` }}
              className="inline-flex items-center gap-2 min-h-[40px] md:min-h-[36px] px-3 py-1.5 rounded-xl border bg-white/95 dark:bg-[#0B101D] text-left hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" style={{ color: textAccent }} />
              <span className="hidden sm:block leading-tight">
                <span className="block text-[11px] font-medium text-slate-900 dark:text-[#F4F6FF]">
                  {isOnlineReady ? 'AI ONLINE' : 'OFFLINE'}
                </span>
                <span className="block text-[9px] text-slate-500 dark:text-[#9EA7BE]">
                  {getReadableStateLabel(jarvisState, continuousVoiceActive)}
                </span>
              </span>
            </button>

            {/* Quick UI Layout Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUiPopoverOpen((v) => !v)}
                aria-label="Choose UI Layout"
                title="Switch UI Architecture"
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] md:min-w-[36px] md:min-h-[36px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] text-slate-700 dark:text-[#F4F6FF] hover:border-[var(--faiza-accent)]"
              >
                <LayoutGrid className="w-4 h-4 md:w-3.5 md:h-3.5" style={{ color: secondaryTextAccent }} />
              </button>
              {uiPopoverOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-2xl border bg-white dark:bg-[#0B101D] shadow-2xl p-1.5 z-50 space-y-1"
                  style={{ borderColor: `${primaryAccent}45` }}
                >
                  <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-[#A2A8BC]">
                    <span>CHOOSE UI LAYOUT</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUiPopoverOpen(false);
                        setActivePage('designlab');
                      }}
                      style={{ color: textAccent }}
                      className="hover:underline"
                    >
                      Design Lab
                    </button>
                  </div>
                  {UI_DESIGN_OPTIONS.map((opt) => {
                    const selected = (preferences.uiDesign || 'sentinel') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setUiPopoverOpen(false);
                          void updatePreferences({ uiDesign: opt.id as UiDesignId });
                        }}
                        style={
                          selected
                            ? {
                                backgroundColor: 'var(--faiza-accent-soft)',
                                borderColor: `${primaryAccent}66`,
                              }
                            : undefined
                        }
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors border ${
                          selected
                            ? 'text-slate-900 dark:text-[#F4F6FF] font-medium'
                            : 'border-transparent text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-[#F4F6FF]'
                        }`}
                      >
                        <p className="font-medium truncate">{opt.name}</p>
                        <p className="text-[10px] opacity-70 truncate">{opt.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick 10-Theme Color & Dark/Light Studio */}
            <ThemeStudioPopover compact />

            <button
              type="button"
              aria-label="Toggle Light/Dark Theme"
              title="Quick Toggle Dark / Light Mode"
              onClick={() =>
                void updatePreferences({
                  theme: preferences.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:border-[var(--faiza-accent)]"
            >
              {preferences.theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D]">
              <Volume2 className="w-3.5 h-3.5 text-slate-500 dark:text-[#A2A8BC]" />
              <input
                type="range"
                min={0}
                max={100}
                value={volumePct}
                aria-label="Voice volume"
                onChange={(e) =>
                  void updatePreferences({
                    voiceVolume: (Number(e.target.value) / 100).toFixed(2),
                  })
                }
                style={{ accentColor: primaryAccent }}
                className="w-16"
              />
            </div>

            <button
              type="button"
              onClick={() => setActivePage('settings')}
              title="Account & Settings"
              className="hidden md:block text-right leading-tight pl-1 hover:opacity-85"
            >
              <p className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-[#F4F6FF]">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p className="font-mono text-[10px] text-slate-500 dark:text-[#6F768C]">
                {now.toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </p>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[9px] font-mono text-slate-500 dark:text-[#A2A8BC]">
            <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10">Ctrl+K</span>
            <span style={{ color: textAccent }}>FAIZA 2.0</span>
          </div>
        )}
      </header>

      {/* MAIN WORKSPACE */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {!compactPreview && mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/70 z-30 lg:hidden"
          />
        )}

        {/* A. LEFT SIDEBAR (Drawer on Mobile/Tablet, Fixed 180px Rail on Desktop) */}
        <aside
          aria-label="FAIZA OS Sidebar"
          className={`${
            compactPreview
              ? 'w-[76px] p-1.5 flex'
              : `${
                  mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 flex w-64 shadow-2xl' : 'hidden'
                } lg:static lg:flex lg:w-[184px] py-2.5 px-2`
          } shrink-0 flex-col gap-0.5 border-r border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#070810]/98 backdrop-blur-md overflow-y-auto`}
        >
          {(compactPreview ? navItems.slice(0, 8) : navItems).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                style={
                  item.active
                    ? {
                        borderColor: `${primaryAccent}77`,
                        background: `linear-gradient(90deg, ${themeMeta.softRgba} 0%, transparent 100%)`,
                      }
                    : undefined
                }
                className={`w-full flex items-center gap-2.5 rounded-xl border transition-colors text-left whitespace-nowrap shrink-0 ${
                  compactPreview
                    ? 'px-1.5 py-1 text-[8px]'
                    : 'min-h-[42px] lg:min-h-[34px] px-3 py-2 lg:py-1.5 text-sm lg:text-xs'
                } ${
                  item.active
                    ? 'text-slate-900 dark:text-[#F4F6FF] font-semibold'
                    : 'border-transparent text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className="inline-flex shrink-0"
                  style={item.active ? { color: textAccent } : undefined}
                >
                  <Icon
                    className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0'}
                  />
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* IF USER OPENED LIVE CHAT VIEW (Both Mobile & Desktop Central View) */}
        {hudChatOpen && !compactPreview ? (
          <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white/75 dark:bg-[#070810]/90">
            <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0B101D]/90 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setHudChatOpen(false)}
                style={{ color: textAccent }}
                className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-mono hover:underline"
              >
                ← Hologram Home
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePage('companion')}
                  style={{ color: secondaryTextAccent }}
                  className="text-xs hover:underline"
                >
                  Companion Mode
                </button>
                <span className="font-mono text-[10px] text-slate-400 dark:text-[#6F768C] hidden sm:inline">
                  LIVE CONVERSATION
                </span>
              </div>
            </div>
            <ChatStream
              onStartEdit={(msg) => {
                setEditingMessage(msg);
                setDraftText(msg.content);
              }}
            />
            <ChatComposer
              editingMessage={editingMessage}
              onCancelEdit={() => {
                setEditingMessage(null);
                setDraftText('');
              }}
              draftText={draftText}
              setDraftText={setDraftText}
            />
          </div>
        ) : (
          <>
            {/* MOBILE & TABLET FIRST-CLASS HOME EXPERIENCE (< lg when not compactPreview) */}
            {!compactPreview && (
              <div className="flex-1 min-h-0 min-w-0 lg:hidden faiza-mobile-scroll px-3.5 sm:px-6 pt-3 pb-[max(2.75rem,env(safe-area-inset-bottom))] sm:pb-8 space-y-4">
                {/* Greeting & Availability */}
                <section className="text-center space-y-1">
                  <p
                    className="font-mono text-[10px] tracking-[0.2em] uppercase"
                    style={{ color: textAccent }}
                  >
                    {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} ·{' '}
                    {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F4F6FF]">
                    {getTimeGreeting(now, firstName)}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-[#A2A8BC]">
                    {isOnlineReady
                      ? `FAIZA is online · ${getReadableStateLabel(jarvisState, continuousVoiceActive)}`
                      : 'FAIZA is currently offline — reconnect when ready'}
                  </p>
                </section>

                {/* Centered Hologram 2.0 Stage (~45-55% usable mobile height) */}
                <section className="w-full min-w-0 flex flex-col items-center gap-3">
                  <HologramStage
                    mode={avatarMode}
                    state={jarvisState}
                    emotion={currentEmotion}
                    audioLevel={audioLevel}
                    isSpeaking={isSpeaking}
                    isStreaming={isStreaming}
                    hasError={Boolean(chatError)}
                    successActive={ultronSuccessActive}
                    ultronSettings={ultronSettings}
                    gesture={avatarGesture}
                    accentColor={preferences.accentColor}
                    animationIntensity={preferences.animationIntensity}
                    sizePx={236}
                    heightCss="clamp(330px, 49dvh, 430px)"
                    showStateBadge
                    showModeSwitcher
                    onChangeMode={setAvatarMode}
                    onOpenIslamicGuide={() => setActivePage('islamic')}
                    onOpenBusinessDashboard={() => setActivePage('business')}
                    onOpenSavageStudio={() => setActivePage('savage')}
                    onOpenUltronSettings={() => openSettingsTab('APPEARANCE')}
                    onOpenUltronFullscreen={() => setUltronFullscreenOpen(true)}
                    onOpenUltronStudio={() => setActivePage('ultron')}
                    onReturnPreviousMode={restorePreviousAvatarMode}
                    onClick={handleHologramTap}
                  />

                  <div className="w-full max-w-md grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCallModeOpen(true)}
                      style={{
                        background: 'var(--faiza-accent-gradient)',
                        color: themeMeta.contrastText,
                        boxShadow: `0 6px 20px ${themeMeta.glowRgba}`,
                      }}
                      className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold hover:opacity-95 transition-opacity"
                    >
                      <PhoneCall className="w-4 h-4" />
                      <span>Talk to FAIZA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleContinuousVoice()}
                      style={
                        continuousVoiceActive
                          ? {
                              borderColor: primaryAccent,
                              backgroundColor: themeMeta.softRgba,
                              color: textAccent,
                            }
                          : undefined
                      }
                      className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                        continuousVoiceActive
                          ? ''
                          : 'border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B101D] text-slate-900 dark:text-[#F4F6FF]'
                      }`}
                    >
                      <Mic className="w-4 h-4" style={{ color: secondaryTextAccent }} />
                      <span>{continuousVoiceActive ? 'Stop Mic' : 'Hands-Free'}</span>
                    </button>
                  </div>
                </section>

                {/* Comfortable Mobile Text & Voice Input */}
                <section className="max-w-xl mx-auto w-full space-y-3">
                  <form
                    onSubmit={(e) => void handleQuickAskSubmit(e)}
                    className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B101D] shadow-sm dark:shadow-none px-3 py-1.5 focus-within:border-[var(--faiza-accent)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleContinuousVoice()}
                      aria-label="Toggle voice input"
                      style={{ color: textAccent }}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
                    >
                      <AudioLines className="w-5 h-5" />
                    </button>
                    <input
                      type="text"
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="Ask FAIZA anything..."
                      className="flex-1 min-h-[44px] bg-transparent text-sm text-slate-900 dark:text-[#F4F6FF] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none min-w-0"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 hover:opacity-95 transition-opacity"
                      style={{
                        background: 'var(--faiza-accent-gradient)',
                        color: themeMeta.contrastText,
                      }}
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  {(continuousVoiceActive || liveUserTranscript || lastAssistantReply) && (
                    <button
                      type="button"
                      onClick={() => setHudChatOpen(true)}
                      className="w-full min-w-0 min-h-[92px] h-auto text-left p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0B101D]/95 space-y-2 hover:border-[var(--faiza-accent)] transition-colors shadow-sm dark:shadow-[0_0_24px_rgba(152,112,255,0.12)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono" style={{ color: textAccent }}>
                        <span>
                          {continuousVoiceActive
                            ? `HANDS-FREE · ${getReadableStateLabel(jarvisState, continuousVoiceActive).toUpperCase()}`
                            : 'LATEST REPLY'}
                        </span>
                        <span className="shrink-0">Open Chat →</span>
                      </div>
                      {liveUserTranscript && (
                        <p
                          dir="auto"
                          className="text-[13px] italic faiza-multilingual-text whitespace-pre-wrap"
                          style={{ color: secondaryTextAccent }}
                        >
                          You: &ldquo;{liveUserTranscript}&rdquo;
                        </p>
                      )}
                      <p
                        dir="auto"
                        className="text-[15px] sm:text-base text-slate-800 dark:text-[#F1F5FF] faiza-multilingual-text whitespace-pre-wrap"
                      >
                        {lastAssistantReply || 'Speak naturally — FAIZA is listening...'}
                      </p>
                    </button>
                  )}
                </section>

                {/* 6 Suggested Shortcuts (2-col Mobile, 3-col Tablet) */}
                <section className="max-w-2xl mx-auto w-full space-y-2.5">
                  <p className="font-mono text-[11px] tracking-[0.18em] text-slate-500 dark:text-[#6F768C] uppercase">
                    Suggested Shortcuts
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
                    {quickShortcuts.map((s) => {
                      const Icon = s.icon;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={s.action}
                          className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] hover:border-[var(--faiza-accent)] flex items-center gap-2.5 text-left text-sm font-medium text-slate-800 dark:text-[#F4F6FF] transition-colors shadow-xs dark:shadow-none"
                        >
                          <span className="inline-flex shrink-0" style={{ color: textAccent }}>
                            <Icon className="w-4 h-4 shrink-0" />
                          </span>
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Today's Overview (Weather, Tasks & Reminders, Daily Insight) */}
                <section className="max-w-2xl mx-auto w-full space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] tracking-[0.18em] text-slate-500 dark:text-[#6F768C] uppercase">
                      Today&apos;s Overview
                    </p>
                    <button
                      type="button"
                      onClick={() => setActivePage('tasks')}
                      style={{ color: textAccent }}
                      className="text-xs hover:underline"
                    >
                      Manage Tasks
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Weather Card */}
                    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] p-4 flex items-center justify-between gap-3 shadow-xs dark:shadow-none">
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-[10px] tracking-[0.16em] text-slate-400 dark:text-[#6F768C]">
                          WEATHER
                        </p>
                        <p className="font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#F4F6FF]">
                          {weather ? `${weather.temperatureC.toFixed(1)}°C` : 'Unavailable'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#A2A8BC] truncate">
                          {weather
                            ? `${weather.location} · ${weather.condition}`
                            : 'Allow location or check later'}
                        </p>
                      </div>
                      <CloudSun className="w-8 h-8 shrink-0" style={{ color: textAccent }} />
                    </div>

                    {/* Daily Insight Card */}
                    <button
                      type="button"
                      onClick={() => setInsightIdx((i) => (i + 1) % CONTEXTUAL_INSIGHTS.length)}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] p-4 text-left space-y-1.5 hover:border-[var(--faiza-accent)] transition-colors shadow-xs dark:shadow-none"
                    >
                      <p className="font-mono text-[10px] tracking-[0.16em]" style={{ color: secondaryTextAccent }}>
                        DAILY INSIGHT · TAP TO CYCLE
                      </p>
                      <p dir="auto" className="text-sm text-slate-800 dark:text-[#F4F6FF] faiza-multilingual-text">
                        {CONTEXTUAL_INSIGHTS[insightIdx]}
                      </p>
                    </button>
                  </div>

                  {/* Tasks & Reminders Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B101D] p-4 space-y-3 shadow-xs dark:shadow-none">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-slate-400 dark:text-[#6F768C]">
                        TASKS &amp; REMINDERS ({pendingTasks.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => setHudToolModal('reminder')}
                        style={{ color: textAccent }}
                        className="text-xs hover:underline"
                      >
                        + Reminder
                      </button>
                    </div>
                    {pendingTasks.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-[#A2A8BC]">
                        No pending tasks or reminders right now.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {pendingTasks.slice(0, 4).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void toggleItem(item.id, item.completed)}
                            className="w-full min-h-[40px] flex items-center gap-2.5 text-left text-sm text-slate-800 dark:text-[#F4F6FF] hover:text-[var(--faiza-accent-text)]"
                          >
                            {item.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 dark:text-[#A2A8BC] shrink-0" />
                            )}
                            <span className="truncate">{item.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* DESKTOP 4-ZONE COMMAND CENTER (and Design Lab compact preview) */}
            <div
              className={`${
                compactPreview ? 'flex' : 'hidden lg:flex'
              } flex-1 min-w-0 min-h-0 overflow-hidden`}
            >
              {/* B. LEFT-CENTER SYSTEM PANELS */}
              <div
                className={`${
                  compactPreview ? 'w-32 p-1.5 flex gap-1.5' : 'flex w-[256px] p-3 gap-3'
                } shrink-0 flex-col overflow-y-auto`}
              >
                <section
                  style={{ borderColor: `${primaryAccent}33` }}
                  className={`${
                    compactPreview ? 'p-2 rounded-lg space-y-1.5' : 'p-3.5 rounded-2xl space-y-3'
                  } border bg-white/90 dark:bg-[#0B101D]/90 backdrop-blur-md shadow-xs dark:shadow-none`}
                >
                  <p
                    className={`font-mono tracking-[0.18em] text-slate-500 dark:text-[#A2A8BC] ${
                      compactPreview ? 'text-[7px]' : 'text-[10px]'
                    }`}
                  >
                    SYSTEM STATUS
                  </p>

                  {[
                    { icon: Cpu, label: 'CPU Usage', pct: metrics.cpuPct },
                    { icon: Activity, label: 'Memory Usage', pct: metrics.memoryPct },
                    { icon: HardDrive, label: 'Disk Space', pct: metrics.diskPct },
                  ].map((row) => {
                    const Icon = row.icon;
                    const isAvailable = typeof row.pct === 'number';
                    return (
                      <div key={row.label} className="space-y-1">
                        <div
                          className={`flex items-center justify-between gap-2 ${
                            compactPreview ? 'text-[7px]' : 'text-[11px]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-slate-800 dark:text-[#F4F6FF] truncate">
                            <Icon
                              className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'}
                              style={{ color: textAccent }}
                            />
                            <span className="truncate">{row.label}</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums shrink-0 ${
                              isAvailable ? 'text-slate-900 dark:text-[#F4F6FF]' : 'text-slate-400 dark:text-[#6F768C]'
                            }`}
                          >
                            {isAvailable ? `${row.pct}%` : 'Unavailable'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                          {isAvailable && (
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${row.pct}%`,
                                background: `linear-gradient(90deg, ${primaryAccent}, ${secondaryAccent})`,
                              }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div
                    className={`flex items-center justify-between gap-2 pt-0.5 ${
                      compactPreview ? 'text-[7px]' : 'text-[11px]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-slate-800 dark:text-[#F4F6FF]">
                      <Database
                        className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'}
                      />
                      <span>Network</span>
                    </span>
                    <span
                      className={`font-mono text-[10px] truncate ${
                        metrics.networkConnected ? '' : 'text-rose-500 dark:text-rose-400'
                      }`}
                      style={metrics.networkConnected ? { color: textAccent } : undefined}
                    >
                      {metrics.networkLabel}
                    </span>
                  </div>
                </section>

                <section
                  style={{ borderColor: `${primaryAccent}33` }}
                  className={`${
                    compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-2xl space-y-2'
                  } border bg-white/90 dark:bg-[#0B101D]/90 backdrop-blur-md shadow-xs dark:shadow-none`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`font-mono tracking-[0.18em] text-slate-500 dark:text-[#A2A8BC] ${
                        compactPreview ? 'text-[7px]' : 'text-[10px]'
                      }`}
                    >
                      QUICK COMMANDS
                    </p>
                    {!compactPreview && (
                      <button
                        type="button"
                        onClick={() => setCommandPaletteOpen(true)}
                        style={{ color: textAccent }}
                        className="text-[10px] hover:underline whitespace-nowrap"
                      >
                        All commands
                      </button>
                    )}
                  </div>

                  <div className={compactPreview ? 'space-y-0.5' : 'space-y-1'}>
                    {[
                      {
                        icon: CloudSun,
                        label: 'Weather',
                        onClick: () =>
                          void handleStarterAction("What's the current weather and forecast?", {
                            useWebSearch: true,
                          }),
                      },
                      {
                        icon: Terminal,
                        label: 'System Info',
                        onClick: () => setActivePage('device'),
                      },
                      {
                        icon: Eye,
                        label: 'Analyze Screen',
                        onClick: () => {
                          setActivePage('vision');
                          void startScreenShare();
                        },
                      },
                      {
                        icon: Sparkles,
                        label: 'Show Memories',
                        onClick: () => setActivePage('memory'),
                      },
                      {
                        icon: Mail,
                        label: 'Check Email',
                        onClick: () => openGmailHub('inbox'),
                      },
                      {
                        icon: Bell,
                        label: 'Set Reminder',
                        onClick: () => setHudToolModal('reminder'),
                      },
                    ].map((cmd) => {
                      const Icon = cmd.icon;
                      return (
                        <button
                          key={cmd.label}
                          type="button"
                          onClick={cmd.onClick}
                          className={`w-full flex items-center gap-2 rounded-lg text-left transition-colors hover:bg-slate-100 dark:hover:bg-white/[0.05] text-slate-800 dark:text-[#F4F6FF] ${
                            compactPreview ? 'px-1 py-0.5 text-[7px]' : 'px-2 py-1.5 text-xs'
                          }`}
                        >
                          <Icon
                            className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
                            style={{ color: textAccent }}
                          />
                          <span className="truncate">{cmd.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* C. LARGE CENTRAL HOLOGRAM STAGE */}
              <div className="flex-1 flex flex-col items-center justify-center p-3 lg:p-4 gap-2.5 min-w-0 min-h-0 overflow-y-auto">
                <HologramStage
                  mode={avatarMode}
                  state={jarvisState}
                  emotion={currentEmotion}
                  audioLevel={audioLevel}
                  isSpeaking={isSpeaking}
                  isStreaming={isStreaming}
                  hasError={Boolean(chatError)}
                  successActive={ultronSuccessActive}
                  ultronSettings={ultronSettings}
                  gesture={avatarGesture}
                  accentColor={preferences.accentColor}
                  animationIntensity={preferences.animationIntensity}
                  sizePx={compactPreview ? 148 : 320}
                  heightCss={compactPreview ? '150px' : 'clamp(380px, 55dvh, 520px)'}
                  compactPreview={compactPreview}
                  onClick={handleHologramTap}
                  showModeSwitcher={!compactPreview}
                  onChangeMode={setAvatarMode}
                  onOpenIslamicGuide={() => setActivePage('islamic')}
                  onOpenBusinessDashboard={() => setActivePage('business')}
                  onOpenSavageStudio={() => setActivePage('savage')}
                  onOpenUltronSettings={() => openSettingsTab('APPEARANCE')}
                  onOpenUltronFullscreen={() => setUltronFullscreenOpen(true)}
                  onOpenUltronStudio={() => setActivePage('ultron')}
                  onReturnPreviousMode={restorePreviousAvatarMode}
                />

                <div className="text-center space-y-1">
                  <p
                    className={`font-display font-semibold tracking-[0.42em] text-slate-900 dark:text-[#F4F6FF] ${
                      compactPreview ? 'text-[11px]' : 'text-lg xl:text-xl'
                    }`}
                  >
                    FAIZA
                  </p>
                  <p
                    className={`font-mono tracking-[0.26em] ${
                      compactPreview ? 'text-[6px]' : 'text-[10px]'
                    }`}
                    style={{ color: secondaryTextAccent }}
                  >
                    OBSERVE &nbsp;/&nbsp; ANALYZE &nbsp;/&nbsp; ASSIST &nbsp;/&nbsp; PROTECT
                  </p>
                </div>

                {!compactPreview && (continuousVoiceActive || liveUserTranscript || lastAssistantReply) && (
                  <div className="w-full max-w-xl min-h-[76px] max-h-[30dvh] overflow-y-auto overscroll-y-contain px-4 py-3.5 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0B101D]/92 backdrop-blur-md space-y-1.5 shadow-sm dark:shadow-none">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-mono" style={{ color: textAccent }}>
                        {continuousVoiceActive
                          ? `HANDS-FREE · ${getReadableStateLabel(jarvisState, continuousVoiceActive).toUpperCase()}`
                          : 'FAIZA RESPONSE'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setHudChatOpen(true)}
                        style={{ color: textAccent }}
                        className="hover:underline shrink-0"
                      >
                        Open Chat →
                      </button>
                    </div>
                    {liveUserTranscript && (
                      <p
                        dir="auto"
                        className="text-xs italic faiza-multilingual-text whitespace-pre-wrap"
                        style={{ color: secondaryTextAccent }}
                      >
                        You: &ldquo;{liveUserTranscript}&rdquo;
                      </p>
                    )}
                    <p
                      dir="auto"
                      className="text-[13.5px] text-slate-800 dark:text-[#F1F5FF] faiza-multilingual-text whitespace-pre-wrap"
                    >
                      {lastAssistantReply || 'Speak naturally — FAIZA is listening...'}
                    </p>
                  </div>
                )}
              </div>

              {/* D. RIGHT AI ASSISTANT PANEL */}
              <aside
                className={`${
                  compactPreview ? 'w-44 p-1.5 flex gap-1.5' : 'flex w-[320px] xl:w-[356px] p-3 gap-3'
                } shrink-0 flex-col overflow-y-auto`}
              >
                {/* Greeting, Quick Composer & 6 Suggested Shortcuts */}
                <section
                  style={{ borderColor: `${primaryAccent}33` }}
                  className={`${
                    compactPreview ? 'p-2 rounded-lg space-y-1.5' : 'p-4 rounded-2xl space-y-3'
                  } border bg-white/90 dark:bg-[#0B101D]/90 backdrop-blur-md shadow-xs dark:shadow-none`}
                >
                  <div className="space-y-0.5">
                    <h2
                      className={`font-display font-semibold text-slate-900 dark:text-[#F4F6FF] ${
                        compactPreview ? 'text-[10px]' : 'text-lg xl:text-xl'
                      }`}
                    >
                      {getTimeGreeting(now, firstName)}
                    </h2>
                    <p className={`text-slate-500 dark:text-[#A2A8BC] ${compactPreview ? 'text-[7px]' : 'text-xs'}`}>
                      I&apos;m FAIZA. How can I help you today?
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => void handleQuickAskSubmit(e)}
                    className={`flex items-center gap-2 border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#070810] focus-within:border-[var(--faiza-accent)] transition-colors ${
                      compactPreview ? 'px-2 py-1 rounded-full' : 'px-3 py-1.5 rounded-full'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!compactPreview) void toggleContinuousVoice();
                      }}
                      aria-label="Voice capture"
                      style={{ color: continuousVoiceActive ? textAccent : secondaryTextAccent }}
                    >
                      <AudioLines className={compactPreview ? 'w-2.5 h-2.5' : 'w-4 h-4'} />
                    </button>
                    <input
                      type="text"
                      disabled={compactPreview}
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="Ask FAIZA anything..."
                      className={`flex-1 bg-transparent text-slate-900 dark:text-[#F4F6FF] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none min-w-0 ${
                        compactPreview ? 'text-[7px]' : 'text-xs'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={compactPreview}
                      aria-label="Send prompt"
                      className={`${
                        compactPreview ? 'w-4 h-4' : 'w-7 h-7'
                      } rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105`}
                      style={{
                        background: `linear-gradient(135deg, ${secondaryAccent}, ${primaryAccent})`,
                        color: themeMeta.contrastText,
                      }}
                    >
                      <ArrowRight className={compactPreview ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {quickShortcuts.map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={btn.action}
                        className={`rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#11182B] hover:border-[var(--faiza-accent)] text-slate-800 dark:text-[#F4F6FF] transition-colors whitespace-nowrap ${
                          compactPreview ? 'px-1.5 py-0.5 text-[6px]' : 'px-2.5 py-1 text-[11px]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </section>

                {/* TODAY'S OVERVIEW */}
                <section
                  style={{ borderColor: `${primaryAccent}33` }}
                  className={`${
                    compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-2xl space-y-2.5'
                  } border bg-white/90 dark:bg-[#0B101D]/90 backdrop-blur-md shadow-xs dark:shadow-none min-h-[112px]`}
                >
                  <div className="flex items-center justify-between">
                    <p
                      className={`font-mono tracking-[0.18em] text-slate-500 dark:text-[#A2A8BC] ${
                        compactPreview ? 'text-[7px]' : 'text-[10px]'
                      }`}
                    >
                      TODAY&apos;S OVERVIEW
                    </p>
                    {!compactPreview && (
                      <button
                        type="button"
                        onClick={() => setActivePage('tasks')}
                        style={{ color: textAccent }}
                        className="text-[11px] hover:underline"
                      >
                        Manage
                      </button>
                    )}
                  </div>

                  {pendingTasks.length === 0 ? (
                    <p className={`text-slate-400 dark:text-[#6F768C] ${compactPreview ? 'text-[7px]' : 'text-xs'}`}>
                      No upcoming tasks or reminders.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {pendingTasks.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void toggleItem(item.id, item.completed)}
                          className="w-full flex items-center gap-2 text-left text-xs text-slate-800 dark:text-[#F4F6FF] hover:text-[var(--faiza-accent-text)]"
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-400 dark:text-[#A2A8BC] shrink-0" />
                          )}
                          <span className="truncate">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* QUICK INFO (Live Weather + Daily Insight) */}
                <section
                  style={{ borderColor: `${primaryAccent}33` }}
                  className={`${
                    compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-2xl space-y-2'
                  } border bg-white/90 dark:bg-[#0B101D]/90 backdrop-blur-md shadow-xs dark:shadow-none`}
                >
                  <p
                    className={`font-mono tracking-[0.18em] text-slate-500 dark:text-[#A2A8BC] ${
                      compactPreview ? 'text-[7px]' : 'text-[10px]'
                    }`}
                  >
                    QUICK INFO
                  </p>
                  <div className="grid grid-cols-2 gap-3 items-center">
                    <div className="space-y-0.5 pr-2 border-r border-slate-200 dark:border-white/10 min-w-0">
                      <p
                        className={`font-display font-semibold tabular-nums text-slate-900 dark:text-[#F4F6FF] ${
                          compactPreview ? 'text-xs' : 'text-xl'
                        }`}
                      >
                        {weather ? `${weather.temperatureC.toFixed(1)}°C` : 'N/A'}
                      </p>
                      <p
                        className={`text-slate-500 dark:text-[#A2A8BC] truncate ${
                          compactPreview ? 'text-[7px]' : 'text-[11px]'
                        }`}
                      >
                        {weather ? `${weather.location}: ${weather.condition}` : 'Weather unavailable'}
                      </p>
                      {!compactPreview && weather && (
                        <p className="text-[10px] text-slate-400 dark:text-[#6F768C] leading-snug">
                          Feels {weather.feelsLikeC.toFixed(1)}° · Humidity {weather.humidity}% · Wind{' '}
                          {weather.windKmh} km/h
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setInsightIdx((i) => (i + 1) % CONTEXTUAL_INSIGHTS.length)}
                      className="text-left focus:outline-none"
                      title="Cycle daily insight"
                    >
                      <p
                        className={`${compactPreview ? 'text-[7px]' : 'text-[11px]'} leading-relaxed`}
                        style={{ color: textAccent }}
                      >
                        {CONTEXTUAL_INSIGHTS[insightIdx]}
                      </p>
                    </button>
                  </div>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>

      {/* BOTTOM STATUS / CONTROL BAR (Desktop + Compact Preview; hidden on Mobile since App.tsx shows Mobile Floating Bottom Nav) */}
      <footer
        className={`${
          compactPreview ? 'h-7 px-2.5 text-[7px] flex' : 'hidden lg:flex h-10 px-5 text-xs'
        } relative z-20 shrink-0 border-t border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#070810]/95 backdrop-blur-md items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono tracking-wider text-slate-900 dark:text-[#F4F6FF] whitespace-nowrap">
            • FAIZA RUNNING
          </span>
          {!compactPreview && (
            <span className="font-mono text-[10px] text-slate-500 dark:text-[#6F768C] truncate">
              {isOnlineReady ? 'API Connected' : 'Offline Mode'} · {themeMeta.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-medium">
          <AudioLines
            className={compactPreview ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'}
            style={{ color: isListening || isSpeaking ? textAccent : secondaryTextAccent }}
          />
          <span style={{ color: isListening || isSpeaking ? textAccent : secondaryTextAccent }}>
            {getReadableStateLabel(jarvisState, continuousVoiceActive)}
          </span>
        </div>

        {!compactPreview ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              aria-label="Open Voice Call Mode"
              title="Voice Call Mode"
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B101D] flex items-center justify-center text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-[#F4F6FF] transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              aria-label="Toggle Hands-Free Voice Activity"
              title="Hands-Free Voice Activity"
              style={
                continuousVoiceActive
                  ? {
                      borderColor: primaryAccent,
                      backgroundColor: themeMeta.softRgba,
                      color: textAccent,
                    }
                  : undefined
              }
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                continuousVoiceActive
                  ? ''
                  : 'border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B101D] text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-[#F4F6FF]'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              aria-label="Open Settings"
              title="Settings"
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B101D] flex items-center justify-center text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-[#F4F6FF] transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="w-6" />
        )}
      </footer>
    </div>
  );
};
