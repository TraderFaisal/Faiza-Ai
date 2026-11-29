import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AppWindow,
  ArrowRight,
  AudioLines,
  Bell,
  BookOpen,
  Brain,
  CheckCircle2,
  Circle,
  CloudSun,
  Command,
  Cpu,
  Database,
  Eye,
  FolderOpen,
  Globe,
  HardDrive,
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
  Sun,
  Terminal,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { getThemeColorMeta } from '../../../constants/themes.ts';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { apiClient } from '../../../services/apiClient.ts';
import type { AvatarVisualMode, ChatMessage, UiDesignId } from '../../../types/faiza.ts';
import { readNativeDeviceStatus } from '../../../utils/mobileControl.ts';
import { FaizaCore } from '../../AIOrb/FaizaCore.tsx';
import { FaizaAnimeAvatar } from '../../Avatar/FaizaAnimeAvatar.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { UI_DESIGN_OPTIONS } from '../hudHelpers.ts';

interface LayoutProps {
  compactPreview?: boolean;
}

const CONTEXTUAL_INSIGHTS = [
  '"Progress happens when focus meets intention."',
  '"Clarity turns complex goals into calm, steady execution."',
  '"Small deliberate steps build unstoppable momentum."',
  '"Precision in the quiet moments defines great work."',
];

function getTimeGreeting(date: Date): string {
  const hr = date.getHours();
  if (hr < 12) return 'Good morning.';
  if (hr < 18) return 'Good afternoon.';
  return 'Good evening.';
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
    assistantItems,
    refreshAssistantItems,
    messages,
    streamingText,
    isStreaming,
    sendMessage,
    activePage,
    setActivePage,
    openSettingsTab,
    setHudToolModal,
    setCallModeOpen,
    setCommandPaletteOpen,
    openGmailHub,
    openPublicApisHub,
    continuousVoiceActive,
    toggleContinuousVoice,
    startScreenShare,
    triggerAvatarGesture,
    stopSpeaking,
  } = useFaiza();

  const themeMeta = getThemeColorMeta(preferences.accentColor);
  const primaryAccent = themeMeta.primaryHex || '#8B5CF6';
  const secondaryAccent = themeMeta.secondaryHex || '#60A5FA';

  const isAdminUser = Boolean(
    userProfile?.isAdmin || firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [now, setNow] = useState(() => new Date());
  const [centerView, setCenterView] = useState<'core' | 'chat'>('core');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileOverviewOpen, setMobileOverviewOpen] = useState(false);
  const [tabletRightOpen, setTabletRightOpen] = useState(true);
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
          memoryPct = Math.min(100, Math.max(1, Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100)));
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
          cpuPct: null, // Only populated if native desktop/mobile OS reports real CPU %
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
  const isThinking =
    jarvisState === 'THINKING' ||
    jarvisState === 'ANALYZING' ||
    jarvisState === 'SEARCHING' ||
    jarvisState === 'EXECUTING';
  const isSpeaking = jarvisState === 'SPEAKING';

  const handleQuickAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickPrompt.trim();
    if (!text || isStreaming) return;
    setQuickPrompt('');
    setCenterView('chat');
    await sendMessage({ text });
  };

  const handleStarterAction = async (prompt: string, options?: { useWebSearch?: boolean }) => {
    if (compactPreview || isStreaming) return;
    setCenterView('chat');
    await sendMessage({ text: prompt, useWebSearch: options?.useWebSearch });
  };

  const toggleItem = async (id: string, current: boolean) => {
    await apiClient.updateAssistantItem(id, { completed: !current });
    await refreshAssistantItems();
  };

  const volumePct = Math.round((Number(preferences.voiceVolume) || 1.0) * 100);
  const pulseScale = 1 + Math.min(0.16, audioLevel * 0.25);

  const isOnlineReady =
    metrics.networkConnected && health?.geminiApi !== 'DISCONNECTED' && jarvisState !== 'OFFLINE';

  // Exact 13 OS Navigation items in requested order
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
      active: centerView === 'core' && activePage === 'hud',
      onClick: () => {
        setCenterView('core');
        setActivePage('hud');
        setMobileMenuOpen(false);
      },
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      active: centerView === 'chat' && activePage === 'hud',
      onClick: () => {
        setCenterView('chat');
        setActivePage('hud');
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
      active: false,
      onClick: () => {
        setHudToolModal('tools');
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
      label: 'Files',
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
      label: 'Knowledge',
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

  // Outer reticle tint reacts directly to live FAIZA state
  const ringStrokePrimary = isListening
    ? '#38BDF8'
    : isSpeaking
      ? '#77DDF7'
      : isThinking
        ? '#A855F7'
        : primaryAccent;
  const ringStrokeSecondary = isListening || isSpeaking ? '#77DDF7' : secondaryAccent;

  const renderCentralAvatar = () => {
    const dim = compactPreview ? 88 : 196;

    if (avatarMode === 'anime_hologram') {
      return (
        <div
          className="relative flex items-center justify-center rounded-full overflow-hidden border border-[#8B5CF6]/40 bg-[#070B19]/75 shadow-[0_0_28px_rgba(124,92,255,0.28)]"
          style={{ width: dim, height: dim }}
        >
          <div className="scale-[0.82] -mb-4">
            <FaizaAnimeAvatar
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              gesture={avatarGesture}
              animationIntensity={preferences.animationIntensity}
              size={compactPreview ? 'sm' : 'md'}
              onClick={() => {
                if (compactPreview) return;
                if (isSpeaking) stopSpeaking();
                else triggerAvatarGesture('greeting', 2600);
              }}
            />
          </div>
        </div>
      );
    }

    if (avatarMode === 'ai_orb') {
      return (
        <div className="relative flex items-center justify-center">
          <FaizaCore
            state={jarvisState}
            emotion={currentEmotion}
            audioLevel={audioLevel}
            accentColor={preferences.accentColor}
            animationIntensity={preferences.animationIntensity}
            variant="sentinel"
            size={compactPreview ? 'sm' : 'lg'}
          />
        </div>
      );
    }

    if (avatarMode === 'human_hologram') {
      return (
        <div
          className="relative flex items-center justify-center rounded-full overflow-hidden border border-[#38BDF8]/40 bg-[#060C1E]/85 shadow-[0_0_32px_rgba(56,189,248,0.26)]"
          style={{ width: dim, height: dim }}
        >
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <defs>
              <linearGradient id="holoBustGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#77DDF7" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.18" />
              </linearGradient>
              <pattern id="holoScanlines" width="4" height="4" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="4" y2="0" stroke="#77DDF7" strokeOpacity="0.18" strokeWidth="1" />
              </pattern>
            </defs>
            <circle cx="100" cy="100" r="88" fill="url(#holoScanlines)" />
            {/* Volumetric Holographic Female AI Bust Wireframe */}
            <path
              d="M 52 192 C 54 152, 72 138, 86 132 L 86 116 C 77 109, 73 95, 74 79 C 75 56, 86 44, 100 44 C 114 44, 125 56, 126 79 C 127 95, 123 109, 114 116 L 114 132 C 128 138, 146 152, 148 192 Z"
              fill="url(#holoBustGrad)"
              fillOpacity="0.28"
              stroke="#77DDF7"
              strokeWidth="1.4"
            />
            {/* Neural wireframe lattice across hologram silhouette */}
            <path
              d="M 76 78 Q 100 92 124 78 M 78 96 Q 100 108 122 96 M 86 116 Q 100 124 114 116 M 66 156 Q 100 170 134 156"
              fill="none"
              stroke="#77DDF7"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            {/* Glowing holographic eyes & focus core */}
            <ellipse
              cx="90"
              cy="81"
              rx="4.2"
              ry={isSpeaking ? 2.6 + audioLevel * 1.5 : 2.3}
              fill="#E0F7FF"
            />
            <ellipse
              cx="110"
              cy="81"
              rx="4.2"
              ry={isSpeaking ? 2.6 + audioLevel * 1.5 : 2.3}
              fill="#E0F7FF"
            />
            <line
              x1="40"
              y1="100"
              x2="160"
              y2="100"
              stroke="#77DDF7"
              strokeOpacity={isThinking ? 0.5 : 0.16}
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          </svg>
        </div>
      );
    }

    // Default: AI MASK matching the SENTRY reference oval cybernetic helmet & glowing visor
    return (
      <svg
        viewBox="0 0 220 260"
        style={{ width: compactPreview ? 82 : 178, height: compactPreview ? 96 : 210 }}
        className="overflow-visible"
      >
        <defs>
          <radialGradient id="maskCoreAura" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={ringStrokePrimary} stopOpacity="0.24" />
            <stop offset="100%" stopColor="#050610" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="maskShellGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0D1126" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#060814" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="visorWingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="50%" stopColor={ringStrokeSecondary} />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
          <filter id="visorGlowFilter" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="110" cy="130" r="110" fill="url(#maskCoreAura)" />
        {/* Outer sleek helmet oval with subtle electric violet outline */}
        <ellipse
          cx="110"
          cy="130"
          rx="76"
          ry="104"
          fill="url(#maskShellGrad)"
          stroke={ringStrokePrimary}
          strokeOpacity="0.82"
          strokeWidth="2.2"
        />
        {/* Brow contour line */}
        <path
          d="M 62 84 Q 110 56 158 84"
          fill="none"
          stroke={ringStrokePrimary}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {/* Lower chin tech contour */}
        <path
          d="M 78 198 Q 110 214 142 198"
          fill="none"
          stroke={ringStrokeSecondary}
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        {/* Luminous sculpted visor wing matching SENTRY helmet visor */}
        <path
          d="M 52 119 Q 84 107 110 129 Q 136 107 168 119 Q 152 152 110 156 Q 68 152 52 119 Z"
          fill="url(#visorWingGrad)"
          fillOpacity={isSpeaking || isStreaming ? 0.98 : isListening ? 0.94 : 0.86}
          stroke="#DCEEFF"
          strokeOpacity="0.65"
          strokeWidth="1.4"
          filter="url(#visorGlowFilter)"
          style={{
            transform: isSpeaking ? `scaleY(${1 + audioLevel * 0.14})` : undefined,
            transformOrigin: '110px 134px',
          }}
        />
      </svg>
    );
  };

  return (
    <div
      className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#050610] text-[#EAF0FA] select-none"
      style={{
        backgroundImage: `
          radial-gradient(circle at 52% 48%, ${themeMeta.softRgba} 0%, rgba(16, 18, 42, 0.35) 36%, rgba(5, 6, 16, 1) 76%),
          linear-gradient(to right, rgba(139, 92, 246, 0.045) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(139, 92, 246, 0.045) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 52px 52px, 52px 52px',
      }}
    >
      {/* Subtle low-opacity ambient star points */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'radial-gradient(1px 1px at 18% 24%, rgba(183,140,255,0.6), transparent), radial-gradient(1px 1px at 74% 19%, rgba(96,165,250,0.55), transparent), radial-gradient(1px 1px at 42% 78%, rgba(119,221,247,0.45), transparent), radial-gradient(1px 1px at 85% 68%, rgba(183,140,255,0.5), transparent)',
        }}
      />

      {/* E. TOP COMMAND BAR */}
      <header
        className={`${
          compactPreview ? 'h-9 px-2.5' : 'h-14 px-3 sm:px-4'
        } relative z-20 shrink-0 border-b border-white/[0.08] bg-[#060713]/92 backdrop-blur-md flex items-center justify-between gap-2`}
      >
        {/* Left Brand Block */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {!compactPreview && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle FAIZA Navigation"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/10 text-[#CBD5EA] hover:border-[#8B5CF6]/60"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!compactPreview) setCenterView('core');
            }}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div
              className={`${
                compactPreview ? 'w-6 h-6 text-xs rounded-md' : 'w-9 h-9 text-sm rounded-xl'
              } flex items-center justify-center font-display font-bold text-white shrink-0`}
              style={{
                background: `linear-gradient(135deg, ${secondaryAccent} 0%, ${primaryAccent} 100%)`,
                boxShadow: `0 0 16px ${themeMeta.glowRgba}`,
              }}
            >
              F
            </div>
            <div className="min-w-0">
              <p
                className={`font-display font-semibold tracking-[0.28em] text-white truncate ${
                  compactPreview ? 'text-[10px]' : 'text-sm sm:text-[15px]'
                }`}
              >
                FAIZA
              </p>
              {!compactPreview && (
                <p className="hidden sm:block font-mono text-[9px] tracking-[0.2em] text-[#8E9BB2] truncate">
                  PERSONAL AI SYSTEM
                </p>
              )}
            </div>
          </button>
        </div>

        {/* Center / Right Command Controls */}
        {!compactPreview ? (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/10 bg-[#0A0C1B]/90 text-xs text-[#9AA8C7] hover:text-white hover:border-[#8B5CF6]/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#8E9BB2]" />
              <span>Search or run commands...</span>
              <span className="font-mono text-[10px] text-[#8E9BB2]">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={() => setHudToolModal('tools')}
              className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/10 bg-[#0A0C1B]/90 text-xs text-[#CBD5EA] hover:border-[#8B5CF6]/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Command className="w-3.5 h-3.5 text-[#8E9BB2]" />
              <span>Commands</span>
              <span className="font-mono text-[10px] text-[#8E9BB2]">F1</span>
            </button>

            <button
              type="button"
              onClick={() => openSettingsTab('AI_MODEL')}
              title="Active AI Model"
              className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#0A0C1B]/90 text-[11px] font-mono text-[#9AA8C7] hover:text-white hover:border-[#8B5CF6]/50 whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3 h-3" style={{ color: secondaryAccent }} />
              <span>{preferences.model}</span>
            </button>

            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-[#0A0C1B]/90 text-left hover:border-[#8B5CF6]/60 whitespace-nowrap shrink-0"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: isOnlineReady ? primaryAccent : '#F43F5E',
                  boxShadow: isOnlineReady ? `0 0 10px ${primaryAccent}` : '0 0 8px #F43F5E',
                }}
              />
              <span className="hidden sm:block leading-tight">
                <span className="block text-[11px] font-medium text-[#EAF0FA]">
                  {isOnlineReady ? 'FAIZA ONLINE' : 'FAIZA OFFLINE'}
                </span>
                <span className="block text-[9px] text-[#8E9BB2]">
                  {isOnlineReady
                    ? `${getReadableStateLabel(jarvisState, continuousVoiceActive)} to assist`
                    : 'Reconnecting'}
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
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/10 bg-[#0A0C1B]/90 text-[#CBD5EA] hover:border-[#8B5CF6]/60"
              >
                <LayoutGrid className="w-3.5 h-3.5" style={{ color: primaryAccent }} />
              </button>
              {uiPopoverOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-[#8B5CF6]/35 bg-[#080B18] shadow-2xl p-1.5 z-50 space-y-1">
                  <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-mono text-[#8E9BB2]">
                    <span>CHOOSE UI LAYOUT</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUiPopoverOpen(false);
                        setActivePage('designlab');
                      }}
                      className="text-[#77DDF7] hover:underline"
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
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                          selected
                            ? 'bg-[#17112A] text-white border border-[#8B5CF6]/60'
                            : 'text-[#CBD5EA] hover:bg-white/5'
                        }`}
                      >
                        <p className="font-medium truncate">{opt.name}</p>
                        <p className="text-[10px] text-[#8E9BB2] truncate">{opt.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label="Toggle Light/Dark Theme"
              title="Toggle Brightness / Canvas Theme"
              onClick={() =>
                void updatePreferences({
                  theme: preferences.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/10 bg-[#0A0C1B]/90 text-[#CBD5EA] hover:border-[#8B5CF6]/60"
            >
              {preferences.theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2 py-1 rounded-lg border border-white/10 bg-[#0A0C1B]/90">
              <Volume2 className="w-3.5 h-3.5 text-[#8E9BB2]" />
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
                className="w-16 accent-[#8B5CF6]"
              />
            </div>

            <button
              type="button"
              onClick={() => setActivePage('settings')}
              title="Account & Settings"
              className="hidden sm:block text-right leading-tight pl-1 hover:opacity-85"
            >
              <p className="font-mono text-xs font-medium tabular-nums text-[#EAF0FA]">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p className="font-mono text-[10px] text-[#8E9BB2]">
                {now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[9px] font-mono text-[#CBD5EA]">
            <span className="px-1.5 py-0.5 rounded border border-white/10">Ctrl+K</span>
            <span style={{ color: primaryAccent }}>FAIZA ONLINE</span>
          </div>
        )}
      </header>

      {/* MAIN 4-ZONE WORKSPACE: [A. Left Sidebar] [B. Left-Center Status/Commands] [C. Large Central Visual] [D. Right Assistant Rail] */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {!compactPreview && mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/65 z-30 lg:hidden"
          />
        )}

        {/* A. LEFT SIDEBAR (~180px on desktop) */}
        <aside
          aria-label="FAIZA OS Sidebar"
          className={`${
            compactPreview
              ? 'w-[76px] p-1.5 flex'
              : `${
                  mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 flex w-56 shadow-2xl' : 'hidden'
                } lg:static lg:flex lg:w-[180px] py-2.5 px-2`
          } shrink-0 flex-col gap-0.5 border-r border-white/[0.06] bg-[#05060F]/95 overflow-y-auto`}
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
                        borderColor: `${primaryAccent}88`,
                        background: `linear-gradient(90deg, ${themeMeta.softRgba} 0%, rgba(10,12,26,0.65) 100%)`,
                        boxShadow: `0 0 14px ${themeMeta.softRgba}`,
                      }
                    : undefined
                }
                className={`w-full flex items-center gap-2.5 rounded-lg border transition-colors text-left whitespace-nowrap shrink-0 ${
                  compactPreview ? 'px-1.5 py-1 text-[8px]' : 'px-3 py-1.5 text-xs'
                } ${
                  item.active
                    ? 'text-[#EAF0FA] font-medium'
                    : 'border-transparent text-[#8E9BB2] hover:text-[#EAF0FA] hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* B. LEFT-CENTER SYSTEM PANELS (SYSTEM STATUS + QUICK COMMANDS) */}
        <div
          className={`${
            compactPreview ? 'w-32 p-1.5 flex gap-1.5' : 'hidden lg:flex w-[252px] p-3 gap-3'
          } shrink-0 flex-col overflow-y-auto`}
        >
          {/* PANEL 1: SYSTEM STATUS (Real Metrics Only) */}
          <section
            className={`${
              compactPreview ? 'p-2 rounded-lg space-y-1.5' : 'p-3.5 rounded-xl space-y-3'
            } border border-[#8B5CF6]/25 bg-[#080B18]/88`}
          >
            <p
              className={`font-mono tracking-[0.18em] text-[#8E9BB2] ${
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
                    <span className="flex items-center gap-1.5 text-[#CBD5EA] truncate">
                      <Icon className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        isAvailable ? 'text-[#CBD5EA]' : 'text-[#64748B]'
                      }`}
                    >
                      {isAvailable ? `${row.pct}%` : 'Unavailable'}
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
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
              <span className="flex items-center gap-1.5 text-[#CBD5EA]">
                <Database className={compactPreview ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
                <span>Network Status</span>
              </span>
              <span
                className={`font-mono text-[10px] truncate ${
                  metrics.networkConnected ? 'text-[#77DDF7]' : 'text-rose-400'
                }`}
              >
                {metrics.networkLabel}
              </span>
            </div>
          </section>

          {/* PANEL 2: QUICK COMMANDS */}
          <section
            className={`${
              compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-xl space-y-2'
            } border border-[#8B5CF6]/25 bg-[#080B18]/88`}
          >
            <div className="flex items-center justify-between gap-2">
              <p
                className={`font-mono tracking-[0.18em] text-[#8E9BB2] ${
                  compactPreview ? 'text-[7px]' : 'text-[10px]'
                }`}
              >
                QUICK COMMANDS
              </p>
              {!compactPreview && (
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="text-[10px] text-[#8E9BB2] hover:text-[#77DDF7] whitespace-nowrap"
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
                  label: 'Take Screenshot',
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
                    className={`w-full flex items-center gap-2 rounded-lg text-left transition-colors hover:bg-white/[0.05] text-[#CBD5EA] ${
                      compactPreview ? 'px-1 py-0.5 text-[7px]' : 'px-2 py-1.5 text-xs'
                    }`}
                  >
                    <Icon
                      className={compactPreview ? 'w-2.5 h-2.5 opacity-75 shrink-0' : 'w-3.5 h-3.5 opacity-75 shrink-0'}
                    />
                    <span className="truncate">{cmd.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* C. LARGE CENTRAL AI VISUAL (50–60% of Workspace) OR Live Chat */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden relative">
          {centerView === 'chat' && !compactPreview ? (
            <div className="flex-1 flex flex-col min-h-0 bg-[#050610]/70 backdrop-blur-sm">
              <div className="px-4 py-2 border-b border-white/[0.08] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCenterView('core')}
                  className="text-xs font-mono text-[#77DDF7] hover:underline"
                >
                  ← Back to Central Holographic Core
                </button>
                <span className="font-mono text-[10px] text-[#8E9BB2]">LIVE CONVERSATION</span>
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
            <div className="flex-1 flex flex-col items-center justify-center px-3 py-2 sm:p-4 gap-2.5 min-h-0 relative overflow-y-auto">
              {/* Mobile Quick Expand Drawer Button (System Status & Today Overview on mobile) */}
              {!compactPreview && (
                <div className="lg:hidden w-full flex items-center justify-between gap-2 max-w-md">
                  <button
                    type="button"
                    onClick={() => setMobileOverviewOpen((v) => !v)}
                    className="px-2.5 py-1 rounded-lg border border-[#8B5CF6]/35 bg-[#080B18]/90 text-[11px] text-[#CBD5EA]"
                  >
                    {mobileOverviewOpen ? 'Hide Telemetry' : 'System & Weather'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterView('chat')}
                    className="px-2.5 py-1 rounded-lg border border-[#60A5FA]/35 bg-[#080B18]/90 text-[11px] text-[#77DDF7]"
                  >
                    Open Chat
                  </button>
                </div>
              )}

              {!compactPreview && mobileOverviewOpen && (
                <div className="lg:hidden w-full max-w-md rounded-xl border border-[#8B5CF6]/30 bg-[#080B18]/95 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#8E9BB2]">SYSTEM & WEATHER</span>
                    <span className="font-mono text-[10px] text-[#77DDF7]">{metrics.networkLabel}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10">
                      <p className="text-[#8E9BB2] text-[10px]">CPU</p>
                      <p className="font-mono">{metrics.cpuPct !== null ? `${metrics.cpuPct}%` : 'Unavailable'}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10">
                      <p className="text-[#8E9BB2] text-[10px]">Memory</p>
                      <p className="font-mono">{metrics.memoryPct !== null ? `${metrics.memoryPct}%` : 'Unavailable'}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.03] border border-white/10">
                      <p className="text-[#8E9BB2] text-[10px]">Weather</p>
                      <p className="font-mono">{weather ? `${weather.temperatureC.toFixed(0)}°C` : '—'}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Large Centered Concentric Orbital System + Active Selected Avatar Mode */}
              <div
                onClick={() => {
                  if (!compactPreview) setCallModeOpen(true);
                }}
                role="button"
                tabIndex={compactPreview ? -1 : 0}
                onKeyDown={(e) => {
                  if (!compactPreview && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setCallModeOpen(true);
                  }
                }}
                aria-label="Activate FAIZA Voice Core"
                className="relative flex items-center justify-center cursor-pointer focus:outline-none shrink-0"
                style={{
                  width: compactPreview ? 156 : 'min(450px, 46vw, 54vh)',
                  height: compactPreview ? 156 : 'min(450px, 46vw, 54vh)',
                  minWidth: compactPreview ? 156 : 260,
                  minHeight: compactPreview ? 156 : 260,
                  transform: `scale(${pulseScale})`,
                  transition: 'transform 160ms ease-out',
                }}
              >
                {/* SVG Multi-Ring Orbital Scanner */}
                <svg viewBox="0 0 420 420" className="absolute inset-0 w-full h-full overflow-visible">
                  <defs>
                    <radialGradient id="faizaOrbitalAura" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor={ringStrokePrimary} stopOpacity="0.28" />
                      <stop offset="55%" stopColor={ringStrokeSecondary} stopOpacity="0.08" />
                      <stop offset="100%" stopColor="#050610" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <circle cx="210" cy="210" r="204" fill="url(#faizaOrbitalAura)" />

                  {/* Faint technical concentric rings */}
                  <circle cx="210" cy="210" r="196" fill="none" stroke={ringStrokePrimary} strokeOpacity="0.14" strokeWidth="1" />
                  <circle cx="210" cy="210" r="176" fill="none" stroke={ringStrokePrimary} strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 10" />
                  <circle cx="210" cy="210" r="126" fill="none" stroke={ringStrokeSecondary} strokeOpacity="0.16" strokeWidth="1" />

                  {/* 24 Outer Radial Tick Marks + 4 Cardinal Crosshairs */}
                  {Array.from({ length: 24 }, (_, idx) => {
                    const deg = idx * 15;
                    const isCardinal = deg % 90 === 0;
                    const r1 = isCardinal ? 182 : 190;
                    const r2 = isCardinal ? 210 : 198;
                    const rad = (deg * Math.PI) / 180;
                    return (
                      <line
                        key={deg}
                        x1={210 + Math.cos(rad) * r1}
                        y1={210 + Math.sin(rad) * r1}
                        x2={210 + Math.cos(rad) * r2}
                        y2={210 + Math.sin(rad) * r2}
                        stroke={ringStrokePrimary}
                        strokeOpacity={isCardinal ? 0.62 : 0.25}
                        strokeWidth={isCardinal ? 1.5 : 1}
                      />
                    );
                  })}

                  {/* Slow Rotating Outer Violet Segmented Arc */}
                  <g
                    className={
                      isThinking
                        ? 'origin-center animate-[spin_9s_linear_infinite]'
                        : 'origin-center animate-[spin_28s_linear_infinite]'
                    }
                  >
                    <circle
                      cx="210"
                      cy="210"
                      r="166"
                      fill="none"
                      stroke={ringStrokePrimary}
                      strokeOpacity={isThinking || isSpeaking ? 0.85 : 0.56}
                      strokeWidth="2.4"
                      strokeDasharray="195 75 110 85"
                      strokeLinecap="round"
                    />
                    <circle cx="210" cy="44" r="3" fill={ringStrokeSecondary} opacity="0.9" />
                  </g>

                  {/* Counter-Rotating Mid Segmented Arc + Orbital Particle */}
                  <g
                    className={
                      isThinking
                        ? 'origin-center animate-[spin_6s_linear_infinite_reverse]'
                        : 'origin-center animate-[spin_19s_linear_infinite_reverse]'
                    }
                  >
                    <circle
                      cx="210"
                      cy="210"
                      r="142"
                      fill="none"
                      stroke={ringStrokeSecondary}
                      strokeOpacity={isListening || isSpeaking ? 0.88 : 0.64}
                      strokeWidth="2.8"
                      strokeDasharray="140 120 85 95"
                      strokeLinecap="round"
                    />
                    <circle cx="68" cy="210" r="2.6" fill="#77DDF7" opacity="0.85" />
                  </g>
                </svg>

                {/* Centered Active Avatar Visual (Mask / Human Hologram / Anime Hologram / AI Orb) */}
                <div className="relative z-10 flex items-center justify-center">
                  {renderCentralAvatar()}
                </div>
              </div>

              {/* FAIZA Identity & Pillar Strip + Compact 4-Avatar Mode Switcher */}
              <div className="text-center space-y-1.5">
                <p
                  className={`font-display font-semibold tracking-[0.42em] text-white ${
                    compactPreview ? 'text-[11px]' : 'text-lg sm:text-xl'
                  }`}
                >
                  FAIZA
                </p>
                <p
                  className={`font-mono tracking-[0.26em] ${
                    compactPreview ? 'text-[6px]' : 'text-[10px]'
                  }`}
                  style={{ color: primaryAccent }}
                >
                  OBSERVE &nbsp;/&nbsp; ANALYZE &nbsp;/&nbsp; ASSIST &nbsp;/&nbsp; PROTECT
                </p>

                {!compactPreview && (
                  <div className="pt-1 flex items-center justify-center flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'ai_mask', label: 'AI Mask' },
                        { id: 'human_hologram', label: 'Human Hologram' },
                        { id: 'anime_hologram', label: 'Anime Hologram' },
                        { id: 'ai_orb', label: 'AI Orb' },
                      ] as Array<{ id: AvatarVisualMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAvatarMode(m.id)}
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                          avatarMode === m.id
                            ? 'border-[#8B5CF6]/70 bg-[#17112A] text-[#EAF0FA]'
                            : 'border-white/10 bg-[#080B18]/60 text-[#8E9BB2] hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!compactPreview && lastAssistantReply && (
                <div className="w-full max-w-lg px-3.5 py-2.5 rounded-xl border border-[#8B5CF6]/25 bg-[#080B18]/90 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-mono text-[#77DDF7]">FAIZA RESPONSE</span>
                    <button
                      type="button"
                      onClick={() => setCenterView('chat')}
                      className="text-[#77DDF7] hover:underline"
                    >
                      Open Chat →
                    </button>
                  </div>
                  <p className="text-xs text-[#CBD5EA] line-clamp-2 leading-relaxed">
                    {lastAssistantReply}
                  </p>
                </div>
              )}

              {/* Mobile Compact Prompt Bar */}
              {!compactPreview && (
                <div className="lg:hidden w-full max-w-md pt-1">
                  <form
                    onSubmit={(e) => void handleQuickAskSubmit(e)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#080B18]"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleContinuousVoice()}
                      aria-label="Toggle Voice Input"
                      className="text-[#77DDF7]"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="Ask FAIZA anything..."
                      className="flex-1 bg-transparent text-xs focus:outline-none text-white placeholder:text-[#64748B]"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#050610]"
                      style={{ background: `linear-gradient(135deg, ${secondaryAccent}, ${primaryAccent})` }}
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>

        {/* D. RIGHT-SIDE AI ASSISTANT PANEL (Greeting + Today's Overview + Quick Info) */}
        <aside
          className={`${
            compactPreview
              ? 'w-44 p-1.5 flex gap-1.5'
              : `${tabletRightOpen ? 'hidden md:flex' : 'hidden'} w-[290px] xl:w-[344px] p-3 gap-3`
          } shrink-0 flex-col overflow-y-auto`}
        >
          {/* PANEL 1: AI GREETING & QUICK PROMPT */}
          <section
            className={`${
              compactPreview ? 'p-2 rounded-lg space-y-1.5' : 'p-4 rounded-xl space-y-3'
            } border border-[#8B5CF6]/25 bg-[#080B18]/88`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className={`font-display font-semibold text-white ${
                    compactPreview ? 'text-[10px]' : 'text-lg sm:text-xl'
                  }`}
                >
                  {getTimeGreeting(now)}
                </h2>
                {!compactPreview && (
                  <button
                    type="button"
                    onClick={() => setTabletRightOpen(false)}
                    aria-label="Collapse assistant panel"
                    className="xl:hidden text-[10px] text-[#8E9BB2] hover:text-white"
                  >
                    Hide
                  </button>
                )}
              </div>
              <p className={`text-[#9AA8C7] ${compactPreview ? 'text-[7px]' : 'text-xs'}`}>
                I&apos;m FAIZA. How can I help you today?
              </p>
            </div>

            <form
              onSubmit={(e) => void handleQuickAskSubmit(e)}
              className={`flex items-center gap-2 border border-[#8B5CF6]/35 bg-[#050610]/95 ${
                compactPreview ? 'px-2 py-1 rounded-full' : 'px-3 py-1.5 rounded-full'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (!compactPreview) void toggleContinuousVoice();
                }}
                aria-label="Voice capture"
                style={{ color: continuousVoiceActive ? '#34D399' : secondaryAccent }}
              >
                <AudioLines className={compactPreview ? 'w-2.5 h-2.5' : 'w-4 h-4'} />
              </button>
              <input
                type="text"
                disabled={compactPreview}
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask FAIZA anything..."
                className={`flex-1 bg-transparent text-[#EAF0FA] placeholder:text-[#64748B] focus:outline-none min-w-0 ${
                  compactPreview ? 'text-[7px]' : 'text-xs'
                }`}
              />
              <button
                type="submit"
                disabled={compactPreview}
                aria-label="Send prompt"
                className={`${
                  compactPreview ? 'w-4 h-4' : 'w-7 h-7'
                } rounded-full flex items-center justify-center text-[#050610] shrink-0 transition-transform hover:scale-105`}
                style={{
                  background: `linear-gradient(135deg, ${secondaryAccent}, ${primaryAccent})`,
                }}
              >
                <ArrowRight className={compactPreview ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'Summarize',
                  action: () =>
                    void handleStarterAction(
                      'Summarize my current tasks, recent messages, and active priorities concisely.'
                    ),
                },
                {
                  label: 'Plan my day',
                  action: () =>
                    void handleStarterAction('Plan my day around my open tasks and priorities.'),
                },
                {
                  label: 'Find information',
                  action: () => setActivePage('browser'),
                },
                {
                  label: 'Control devices',
                  action: () => setActivePage('device'),
                },
                {
                  label: 'Create something',
                  action: () =>
                    void handleStarterAction(
                      'Help me brainstorm and outline a fresh creative or coding idea today.'
                    ),
                },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.action}
                  className={`rounded-lg border border-white/12 bg-[#0D1122] hover:border-[#8B5CF6]/65 text-[#CBD5EA] transition-colors whitespace-nowrap ${
                    compactPreview ? 'px-1.5 py-0.5 text-[6px]' : 'px-2.5 py-1 text-[11px]'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </section>

          {/* PANEL 2: TODAY'S OVERVIEW */}
          <section
            className={`${
              compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-xl space-y-2.5'
            } border border-[#8B5CF6]/25 bg-[#080B18]/88 min-h-[116px]`}
          >
            <div className="flex items-center justify-between">
              <p
                className={`font-mono tracking-[0.18em] text-[#8E9BB2] ${
                  compactPreview ? 'text-[7px]' : 'text-[10px]'
                }`}
              >
                TODAY&apos;S OVERVIEW
              </p>
              {!compactPreview && (
                <button
                  type="button"
                  onClick={() => setActivePage('tasks')}
                  className="text-[11px] text-[#77DDF7] hover:underline"
                >
                  Manage
                </button>
              )}
            </div>

            {pendingTasks.length === 0 ? (
              <p className={`text-[#8E9BB2] ${compactPreview ? 'text-[7px]' : 'text-xs'}`}>
                No upcoming tasks or reminders.
              </p>
            ) : (
              <div className="space-y-1.5">
                {pendingTasks.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void toggleItem(item.id, item.completed)}
                    className="w-full flex items-center gap-2 text-left text-xs text-[#CBD5EA] hover:text-white"
                  >
                    {item.completed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#8E9BB2] shrink-0" />
                    )}
                    <span className="truncate">{item.title}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* PANEL 3: QUICK INFO (Split Real Weather + Contextual Insight) */}
          <section
            className={`${
              compactPreview ? 'p-2 rounded-lg space-y-1' : 'p-3.5 rounded-xl space-y-2'
            } border border-[#8B5CF6]/25 bg-[#080B18]/88`}
          >
            <p
              className={`font-mono tracking-[0.18em] text-[#8E9BB2] ${
                compactPreview ? 'text-[7px]' : 'text-[10px]'
              }`}
            >
              QUICK INFO
            </p>
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="space-y-0.5 pr-2 border-r border-white/10 min-w-0">
                <p
                  className={`font-display font-semibold tabular-nums text-white ${
                    compactPreview ? 'text-xs' : 'text-xl'
                  }`}
                >
                  {weather ? `${weather.temperatureC.toFixed(1)}°C` : 'N/A'}
                </p>
                <p className={`text-[#CBD5EA] truncate ${compactPreview ? 'text-[7px]' : 'text-[11px]'}`}>
                  {weather ? `${weather.location}: ${weather.condition}` : 'Weather unavailable'}
                </p>
                {!compactPreview && weather && (
                  <p className="text-[10px] text-[#8E9BB2] leading-snug">
                    Feels {weather.feelsLikeC.toFixed(1)}° · Humidity {weather.humidity}% · Wind{' '}
                    {weather.windKmh} km/h
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInsightIdx((i) => (i + 1) % CONTEXTUAL_INSIGHTS.length)}
                className="text-left focus:outline-none"
                title="Cycle focus insight"
              >
                <p
                  className={`${compactPreview ? 'text-[7px]' : 'text-[11px]'} leading-relaxed`}
                  style={{ color: secondaryAccent }}
                >
                  {CONTEXTUAL_INSIGHTS[insightIdx]}
                </p>
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* F. BOTTOM STATUS / CONTROL BAR */}
      <footer
        className={`${
          compactPreview ? 'h-7 px-2.5 text-[7px]' : 'h-11 px-4 sm:px-5 text-xs'
        } relative z-20 shrink-0 border-t border-white/[0.08] bg-[#060713]/95 flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono tracking-wider text-[#CBD5EA] whitespace-nowrap">
            • FAIZA RUNNING
          </span>
          {!compactPreview && (
            <span className="hidden sm:inline font-mono text-[10px] text-[#8E9BB2] truncate">
              {isOnlineReady ? 'API Connected' : 'Offline Mode'}
            </span>
          )}
        </div>

        {/* Center Voice Activity Indicator */}
        <div className="flex items-center gap-2 font-medium">
          <AudioLines
            className={compactPreview ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'}
            style={{ color: isListening || isSpeaking ? '#77DDF7' : '#34D399' }}
          />
          <span className={isListening || isSpeaking ? 'text-[#77DDF7]' : 'text-emerald-400'}>
            {getReadableStateLabel(jarvisState, continuousVoiceActive)}
          </span>
        </div>

        {/* Right Compact Circular Controls */}
        {!compactPreview ? (
          <div className="flex items-center gap-2 shrink-0">
            {!tabletRightOpen && (
              <button
                type="button"
                onClick={() => setTabletRightOpen(true)}
                className="hidden md:inline-flex xl:hidden px-2 py-1 rounded-full border border-[#8B5CF6]/40 text-[10px] text-[#CBD5EA]"
              >
                Assistant
              </button>
            )}
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              aria-label="Open Voice Call Mode"
              title="Voice Call Mode"
              className="w-8 h-8 rounded-full border border-[#8B5CF6]/45 bg-[#0A0C1B] flex items-center justify-center text-[#CBD5EA] hover:border-[#8B5CF6] hover:text-white transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              aria-label="Toggle Hands-Free Voice Activity"
              title="Hands-Free Voice Activity"
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                continuousVoiceActive
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                  : 'border-[#8B5CF6]/45 bg-[#0A0C1B] text-[#CBD5EA] hover:border-[#8B5CF6] hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              aria-label="Open Settings"
              title="Settings"
              className="w-8 h-8 rounded-full border border-[#8B5CF6]/45 bg-[#0A0C1B] flex items-center justify-center text-[#CBD5EA] hover:border-[#8B5CF6] hover:text-white transition-colors"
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
