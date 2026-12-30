import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Briefcase,
  Calculator,
  Clock,
  Compass,
  FolderKanban,
  Globe,
  Heart,
  History,
  Home,
  LayoutTemplate,
  ListTodo,
  Mail,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  PanelLeftOpen,
  PhoneCall,
  Play,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  User,
  Wrench,
  X,
  Brain,
} from 'lucide-react';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { getThemeColorMeta } from '../../../constants/themes.ts';
import { normalizeEmotionContext } from '../../../services/gemini/emotionAnalyzer.ts';
import { startVoiceCapture, type RecognitionSession } from '../../../services/voice/speechRecognition.ts';
import { faizaVoicePlayer } from '../../../services/voice/speechSynthesis.ts';
import type { ChatMessage, EmotionSignal } from '../../../types/faiza.ts';
import { FaizaAnimeAvatar } from '../../Avatar/FaizaAnimeAvatar.tsx';
import { FaizaBusinessmanHologram } from '../../Avatar/FaizaBusinessmanHologram.tsx';
import { FaizaIslamicHologram } from '../../Avatar/FaizaIslamicHologram.tsx';
import { FaizaGirlfriendAvatar } from '../../Avatar/FaizaGirlfriendAvatar.tsx';
import { UltronCharacter } from '../../Avatar/UltronCharacter.tsx';
import { FaizaPortraitBadge } from '../../Avatar/FaizaPortraitBadge.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { ThemeStudioPopover } from '../ThemeStudioPopover.tsx';
import { NokiaPhoneIcon } from '../../Nokia/NokiaPhoneIcon.tsx';
import { SemanticVectorIcon } from '../../Icons/PremiumIcons.tsx';

interface LayoutProps {
  compactPreview?: boolean;
}

function getFriendlyStatusText(state: string, continuousActive = false): string {
  switch (state) {
    case 'USER_SPEAKING':
      return 'Hearing your voice...';
    case 'LISTENING':
      return continuousActive ? 'Hands-Free · Listening...' : 'Listening to you...';
    case 'TRANSCRIBING':
      return 'Understanding speech...';
    case 'ANALYZING':
    case 'THINKING':
      return 'Thinking...';
    case 'SEARCHING':
      return 'Searching the web...';
    case 'EXECUTING':
    case 'TOOL_EXECUTING':
      return 'Executing action...';
    case 'SPEAKING':
      return 'Speaking with you...';
    case 'INTERRUPTED':
      return 'Interrupted · Listening...';
    case 'WAITING_FOR_USER':
      return 'Waiting for your voice...';
    case 'QUIET_MODE':
      return 'Quiet mode active';
    case 'OFFLINE':
      return 'Offline · Reconnecting';
    case 'ERROR':
      return 'Attention needed';
    default:
      return continuousActive ? 'Hands-Free Ready' : 'Ready to help!';
  }
}

function getMoodMeta(emotionSignal?: EmotionSignal | null): {
  label: string;
  emoji: string;
  pct: number;
  intensityLabel?: string;
  badge: 'happy' | 'calm' | 'thinking' | 'speaking';
} {
  const emotion = normalizeEmotionContext(emotionSignal?.emotion);
  const intensityPct =
    typeof emotionSignal?.intensity === 'number'
      ? Math.max(35, Math.min(100, Math.round(emotionSignal.intensity * 100)))
      : null;

  switch (emotion) {
    case 'EXCITED':
      return {
        label: 'Excited',
        emoji: '✨',
        pct: intensityPct ?? 92,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'happy',
      };
    case 'HAPPY':
      return {
        label: 'Happy',
        emoji: '😊',
        pct: intensityPct ?? 86,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'happy',
      };
    case 'PLAYFUL':
      return {
        label: 'Playful',
        emoji: '😄',
        pct: intensityPct ?? 88,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'happy',
      };
    case 'AFFECTIONATE':
      return {
        label: 'Warm & Sweet',
        emoji: '💜',
        pct: intensityPct ?? 86,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'happy',
      };
    case 'SURPRISED':
      return {
        label: 'Surprised',
        emoji: '😲',
        pct: intensityPct ?? 80,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'thinking',
      };
    case 'CALM':
      return {
        label: 'Calm',
        emoji: '🌿',
        pct: intensityPct ?? 78,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'calm',
      };
    case 'WHISPERING':
      return {
        label: 'Soft & Quiet',
        emoji: '🌙',
        pct: intensityPct ?? 55,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'calm',
      };
    case 'CURIOUS':
      return {
        label: 'Curious',
        emoji: '🔎',
        pct: intensityPct ?? 76,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'thinking',
      };
    case 'CONFIDENT':
      return {
        label: 'Confident',
        emoji: '⚡',
        pct: intensityPct ?? 85,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'happy',
      };
    case 'SAD':
    case 'EMPATHETIC':
      return {
        label: 'Caring',
        emoji: '🤍',
        pct: intensityPct ?? 72,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'calm',
      };
    case 'ANGRY':
    case 'FRUSTRATED':
      return {
        label: 'Focused',
        emoji: '🛡️',
        pct: intensityPct ?? 74,
        intensityLabel: emotionSignal?.intensityLabel,
        badge: 'calm',
      };
    case 'NEUTRAL':
    default:
      return {
        label: 'Warm & Ready',
        emoji: '😊',
        pct: 76,
        badge: 'happy',
      };
  }
}

export const CinematicJarvisLayout: React.FC<LayoutProps> = ({ compactPreview = false }) => {
  const {
    firebaseUser,
    userProfile,
    jarvisState,
    setJarvisState,
    currentEmotion,
    audioLevel,
    setAudioLevel,
    avatarGesture,
    avatarMode,
    ultronSettings,
    ultronSuccessActive,
    triggerAvatarGesture,
    preferences,
    updatePreferences,
    health,
    messages,
    streamingText,
    isStreaming,
    isSpeaking,
    chatError,
    setChatError,
    sendMessage,
    stopGeneration,
    stopSpeaking,
    setCallModeOpen,
    continuousVoiceActive,
    liveUserTranscript,
    toggleContinuousVoice,
    stopContinuousVoice,
    setActivePage,
    hudChatOpen,
    setHudChatOpen,
    setHudToolModal,
    setSessionDrawerOpen,
    setMemoryCategoryFilter,
    entitlement,
    unreadNotificationsCount,
    openGmailHub,
    gmailConnected,
    openPublicApisHub,
  } = useFaiza();
  const activeTheme = getThemeColorMeta(preferences.accentColor);

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [now, setNow] = useState(() => new Date());
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [quickInput, setQuickInput] = useState('');
  const [isTapTalking, setIsTapTalking] = useState(false);

  const tapRecognitionRef = useRef<RecognitionSession | null>(null);
  const tapTextRef = useRef('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const firstName = useMemo(() => {
    const raw = userProfile?.displayName?.trim();
    if (!raw) return 'Friend';
    return raw.split(/\s+/)[0];
  }, [userProfile?.displayName]);

  const latestAssistantMessage = useMemo(() => {
    if (streamingText.trim()) return streamingText;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && messages[i].content.trim()) {
        return messages[i].content;
      }
    }
    return `Hello ${firstName}! How can I help you today?`;
  }, [firstName, messages, streamingText]);

  const recentPreviewMessages = useMemo(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    const lastAi = [...messages].reverse().find((m) => m.role === 'assistant');
    return { lastUser, lastAi };
  }, [messages]);

  const moodMeta = getMoodMeta(currentEmotion);
  const isOnline = health?.geminiApi !== 'DISCONNECTED' && jarvisState !== 'OFFLINE';

  const handleTapToTalk = async () => {
    faizaVoicePlayer.unlockAudio();
    if (continuousVoiceActive) {
      stopContinuousVoice();
    }
    if (isTapTalking) {
      setJarvisState('TRANSCRIBING');
      tapRecognitionRef.current?.stop();
      setIsTapTalking(false);
      return;
    }

    setIsTapTalking(true);
    setChatError(null);
    setJarvisState('LISTENING');
    tapTextRef.current = '';
    let resolved = false;

    tapRecognitionRef.current = await startVoiceCapture({
      language: preferences.language,
      onLevel: setAudioLevel,
      onInterim: (interim) => {
        tapTextRef.current = interim;
        setQuickInput(interim);
        if (/transcribing/i.test(interim)) {
          setJarvisState('TRANSCRIBING');
        }
      },
      onFinal: (finalText) => {
        resolved = true;
        const clean = finalText.trim();
        setIsTapTalking(false);
        setQuickInput('');
        if (clean) {
          void sendMessage({
            text: clean,
            isVoiceOrCallMode: true,
            speakResponse: !preferences.quietMode,
          });
        } else {
          setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
        }
      },
      onError: (errMsg) => {
        resolved = true;
        setIsTapTalking(false);
        setQuickInput('');
        setChatError(errMsg);
        setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
      },
      onEnd: () => {
        setIsTapTalking(false);
        if (!resolved) {
          setQuickInput('');
          setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
        }
      },
    });
  };

  const handleStopAll = () => {
    if (continuousVoiceActive) {
      stopContinuousVoice();
    }
    if (isTapTalking) {
      tapRecognitionRef.current?.stop();
      setIsTapTalking(false);
    }
    stopSpeaking();
    if (isStreaming) stopGeneration();
    setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
  };

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed || isStreaming) return;
    faizaVoicePlayer.unlockAudio();
    setQuickInput('');
    void sendMessage({ text: trimmed });
  };

  const navItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      active: !hudChatOpen,
      onClick: () => setHudChatOpen(false),
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      active: hudChatOpen,
      onClick: () => setHudChatOpen(!hudChatOpen),
    },
    {
      id: 'voice',
      label: 'Voice',
      icon: Mic,
      active: false,
      onClick: () => setCallModeOpen(true),
    },
    {
      id: 'islamic',
      label: 'Islamic',
      icon: BookOpen,
      active: false,
      onClick: () => setActivePage('islamic'),
    },
    {
      id: 'business',
      label: 'Business',
      icon: Briefcase,
      active: false,
      onClick: () => setActivePage('business'),
    },
    {
      id: 'browser',
      label: 'Browser',
      icon: Compass,
      active: false,
      onClick: () => setActivePage('browser'),
    },
    {
      id: 'vision',
      label: 'Vision',
      icon: Monitor,
      active: false,
      onClick: () => setActivePage('vision'),
    },
    {
      id: 'device',
      label: 'Control',
      icon: Shield,
      active: false,
      onClick: () => setActivePage('device'),
    },
    {
      id: 'memory',
      label: 'Memory',
      icon: Brain,
      active: false,
      onClick: () => {
        setMemoryCategoryFilter('ALL');
        setActivePage('memory');
      },
    },
    {
      id: 'tools',
      label: 'Tools',
      icon: Wrench,
      active: false,
      onClick: () => setHudToolModal('tools'),
    },
    {
      id: 'nokia-games',
      label: 'Nokia',
      icon: NokiaPhoneIcon,
      active: false,
      onClick: () => setActivePage('nokia-games'),
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: ListTodo,
      active: false,
      onClick: () => setActivePage('tasks'),
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: FolderKanban,
      active: false,
      onClick: () => {
        setMemoryCategoryFilter('PROJECTS');
        setActivePage('memory');
      },
    },
    {
      id: 'plans',
      label: 'Plan',
      icon: ShieldCheck,
      active: false,
      onClick: () => setActivePage('billing'),
    },
    {
      id: 'userpanel',
      label: 'My Hub',
      icon: User,
      active: false,
      onClick: () => setActivePage('userpanel'),
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      active: false,
      onClick: () => setActivePage('settings'),
    },
    ...(isAdminUser
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: Terminal,
            active: false,
            onClick: () => setActivePage('admin'),
          },
        ]
      : []),
  ];

  const dateString = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeString = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden bg-[#060916] text-[#EAF0FA] select-none">
      {/* Futuristic Cyberpunk City Skyline & Holographic Light Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${activeTheme.softRgba} 0%, ${activeTheme.glowRgba.replace('0.36', '0.16')} 36%, rgba(8, 12, 28, 0.96) 76%, #050711 100%)`,
        }}
      />

      {/* Subtle Night Skyline Silhouette SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 700"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
      >
        <defs>
          <linearGradient id="citySkyTower" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={activeTheme.secondaryHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor="#080D1F" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="cityVioletTower" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={activeTheme.primaryHex} stopOpacity="0.26" />
            <stop offset="100%" stopColor="#070A18" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="stageArcGlow" cx="50%" cy="55%" r="48%">
            <stop offset="0%" stopColor={activeTheme.secondaryHex} stopOpacity="0.28" />
            <stop offset="65%" stopColor={activeTheme.primaryHex} stopOpacity="0.12" />
            <stop offset="100%" stopColor="#050711" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Skyline Towers */}
        <g>
          <rect x="40" y="240" width="70" height="460" fill="url(#citySkyTower)" />
          <rect x="130" y="180" width="90" height="520" fill="url(#cityVioletTower)" />
          <rect x="250" y="290" width="60" height="410" fill="url(#citySkyTower)" />
          <rect x="330" y="150" width="84" height="550" fill="url(#citySkyTower)" />
          <rect x="440" y="260" width="72" height="440" fill="url(#cityVioletTower)" />
          <rect x="920" y="130" width="76" height="570" fill="url(#citySkyTower)" />
          <polygon points="958,60 966,130 950,130" fill={activeTheme.secondaryHex} fillOpacity="0.45" />
          <rect x="1020" y="220" width="85" height="480" fill="url(#cityVioletTower)" />
          <rect x="1130" y="170" width="74" height="530" fill="url(#citySkyTower)" />
          <rect x="1230" y="260" width="80" height="440" fill="url(#cityVioletTower)" />
          <rect x="1335" y="190" width="75" height="510" fill="url(#citySkyTower)" />
        </g>

        {/* Subtle Glowing Portal Ring Behind Character */}
        <circle cx="720" cy="360" r="290" fill="url(#stageArcGlow)" />
        <circle
          cx="720"
          cy="345"
          r="255"
          fill="none"
          stroke={activeTheme.secondaryHex}
          strokeOpacity="0.22"
          strokeWidth="2"
        />
        <circle
          cx="720"
          cy="345"
          r="212"
          fill="none"
          stroke={activeTheme.primaryHex}
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="24 14"
        />
      </svg>

      {/* TOP PHOTO HUD HEADER */}
      {!compactPreview && (
        <header className="relative z-20 shrink-0 px-3 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-3">
          {/* Left: Shield F Logo + FAIZA + Online pill */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              aria-label="Open conversation sessions"
              title="Sessions & Chat History"
              className="w-10 h-10 rounded-xl bg-[#11152B]/90 border flex items-center justify-center transition-colors shrink-0"
              style={{
                borderColor: `${activeTheme.primaryHex}77`,
                boxShadow: `0 0 18px ${activeTheme.glowRgba}`,
              }}
            >
              <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
                <defs>
                  <linearGradient id="faizaShieldF" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={activeTheme.secondaryHex} />
                    <stop offset="100%" stopColor={activeTheme.primaryHex} />
                  </linearGradient>
                </defs>
                <polygon
                  points="5,6 31,6 18,31"
                  fill="none"
                  stroke="url(#faizaShieldF)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path d="M13 13 H23 M15 18 H21" stroke="#EAF0FA" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-xl sm:text-2xl font-bold tracking-[0.14em] text-white">
                  FAIZA
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                    isOnline
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                    }`}
                  />
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#9AA8C7] truncate">
                Your Personal AI Assistant
              </p>
            </div>
          </div>

          {/* Right: Quick Controls + Live Date/Time + Dream Big tagline */}
          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSessionDrawerOpen(true)}
                title="Sessions History"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#0C1225]/80 border border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/60 transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>History</span>
              </button>
              <button
                type="button"
                onClick={() => openGmailHub('compose')}
                title={gmailConnected ? 'Gmail Connected — Compose or Read Mail' : 'Open Gmail Assistant'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#0C1225]/80 border transition-colors whitespace-nowrap ${
                  gmailConnected
                    ? 'border-emerald-400/50 text-emerald-300 hover:border-emerald-400'
                    : 'border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/60'
                }`}
              >
                <Mail className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>Gmail</span>
              </button>
              <button
                type="button"
                onClick={() => openPublicApisHub()}
                title="Public APIs Intelligence & Integration Explorer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#0C1225]/80 border border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/60 transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>APIs</span>
              </button>
              <ThemeStudioPopover compact />
              <button
                type="button"
                onClick={() => setActivePage('designlab')}
                title="UI Design Lab"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#0C1225]/80 border border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/60 transition-colors whitespace-nowrap"
              >
                <LayoutTemplate className="w-3.5 h-3.5" style={{ color: activeTheme.primaryHex }} />
                <span>Designs</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('billing')}
                title="Plan, License & Notifications"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#0C1225]/80 border border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/60 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>{entitlement?.effectivePlanCode || 'FREE'}</span>
                {unreadNotificationsCount > 0 && (
                  <span className="font-mono text-[10px]" style={{ color: activeTheme.primaryHex }}>
                    ({unreadNotificationsCount})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => void updatePreferences({ quietMode: !preferences.quietMode })}
                aria-label={preferences.quietMode ? 'Disable Quiet Mode' : 'Enable Quiet Mode'}
                title={preferences.quietMode ? 'Quiet Mode On' : 'Quiet Mode Off'}
                className={`p-1.5 rounded-lg border transition-colors ${
                  preferences.quietMode
                    ? 'bg-[#17112A]'
                    : 'bg-[#0C1225]/80 border-white/15 text-[#9AA8C7] hover:text-white'
                }`}
                style={
                  preferences.quietMode
                    ? { borderColor: `${activeTheme.primaryHex}88`, color: activeTheme.primaryHex }
                    : undefined
                }
              >
                <BellOff className="w-3.5 h-3.5" />
              </button>
              {isAdminUser && (
                <button
                  type="button"
                  onClick={() => setActivePage('admin')}
                  title="Admin Panel"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#17112A]/90 border text-xs font-medium hover:text-white transition-colors whitespace-nowrap"
                  style={{ borderColor: `${activeTheme.secondaryHex}66`, color: activeTheme.secondaryHex }}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
            </div>

            {/* Live Clock + Dream Big Tagline (matching photo top-right) */}
            <div className="flex items-center gap-2.5 text-right">
              <div
                className="hidden sm:flex w-8 h-8 rounded-full bg-[#17112A]/85 border items-center justify-center"
                style={{
                  borderColor: `${activeTheme.primaryHex}66`,
                  boxShadow: `0 0 12px ${activeTheme.softRgba}`,
                }}
              >
                <Clock className="w-4 h-4" style={{ color: activeTheme.primaryHex }} />
              </div>
              <div className="leading-tight">
                <p className="hidden sm:block text-[11px] font-mono text-[#B7C4DE]">{dateString}</p>
                <p className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white tabular-nums">
                  {timeString}
                </p>
                <p className="hidden sm:block font-script text-sm text-[#D6C8FF] -mt-0.5">
                  Dream Big... I&apos;m with you ♡
                </p>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* MAIN HUD WORKSPACE GRID */}
      <div className="relative z-10 flex-1 flex min-h-0 px-2 sm:px-5 pb-2 sm:pb-4 gap-3 lg:gap-4 overflow-hidden">
        {/* LEFT FLOATING VERTICAL SIDEBAR RAIL (Matching photo left rail) */}
        {!compactPreview && (
          <nav
            aria-label="Primary HUD Navigation"
            className="hidden md:flex shrink-0 flex-col justify-between w-[76px] py-2.5 px-1.5 rounded-2xl bg-[#0A0E1F]/80 backdrop-blur-md border overflow-y-auto"
            style={{
              borderColor: `${activeTheme.primaryHex}44`,
              boxShadow: `0 0 24px ${activeTheme.softRgba}`,
            }}
          >
            <div className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    style={
                      item.active
                        ? {
                            background: `linear-gradient(180deg, ${activeTheme.primaryHex}99 0%, ${activeTheme.secondaryHex}66 100%)`,
                            borderColor: `${activeTheme.primaryHex}AA`,
                            boxShadow: `0 0 16px ${activeTheme.glowRgba}`,
                          }
                        : undefined
                    }
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium transition-all whitespace-nowrap ${
                      item.active
                        ? 'text-white border'
                        : 'text-[#A2B0CD] hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* CENTER AVATAR STAGE (Always preserves full-body head-to-feet visibility) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          {/* Upper Stage: Speech Bubble + Full-Body Avatar */}
          <div className="flex-1 min-h-0 relative flex flex-col sm:flex-row items-center justify-start sm:justify-center gap-2 sm:gap-0 pt-1 sm:pt-0 overflow-y-auto sm:overflow-visible overflow-x-clip touch-pan-y overscroll-y-contain">
            {/* Floating FAIZA Speech Bubble (full-width stacked on mobile, upper-left overlay on tablet/desktop) */}
            {!compactPreview && (
              <button
                type="button"
                onClick={() => setHudChatOpen(true)}
                className="relative sm:absolute sm:top-4 sm:left-3 lg:left-6 z-20 w-full sm:w-auto max-w-full sm:max-w-[320px] min-h-[84px] max-h-[34dvh] sm:max-h-[42dvh] overflow-y-auto overscroll-y-contain touch-pan-y shrink-0 text-left p-3.5 sm:p-4 rounded-2xl bg-[#0B1226]/90 backdrop-blur-md border transition-all group"
                style={{
                  borderColor: `${activeTheme.secondaryHex}77`,
                  boxShadow: `0 0 24px ${activeTheme.softRgba}`,
                }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <FaizaPortraitBadge
                    size="xs"
                    mood={moodMeta.badge}
                    isIslamic={avatarMode === 'islamic'}
                    isBusinessman={avatarMode === 'businessman'}
                    isGirlfriend={avatarMode === 'girlfriend'}
                    isUltron={avatarMode === 'ultron'}
                  />
                  <span className="font-display text-xs font-semibold text-[#EAF0FA]">
                    {avatarMode === 'ultron'
                      ? 'FAIZA Ultron'
                      : avatarMode === 'girlfriend'
                        ? 'FAIZA'
                        : avatarMode === 'businessman'
                          ? 'FAIZA Business'
                          : avatarMode === 'islamic'
                            ? 'FAIZA Islamic'
                            : 'FAIZA'}
                  </span>
                  {/* Mini animated waveform bars */}
                  <span className="flex items-center gap-0.5 h-3 ml-1" aria-hidden="true">
                    {[0.45, 0.9, 0.65, 1, 0.5].map((mul, idx) => (
                      <span
                        key={idx}
                        className="w-0.5 rounded-full transition-all duration-100"
                        style={{
                          backgroundColor: activeTheme.secondaryHex,
                          height:
                            isSpeaking || isStreaming
                              ? `${Math.max(25, Math.min(100, (0.35 + audioLevel) * mul * 100))}%`
                              : `${mul * 55}%`,
                        }}
                      />
                    ))}
                  </span>
                </div>
                <p
                  dir="auto"
                  className="text-[14.5px] sm:text-[13.5px] text-[#F1F5FF] faiza-multilingual-text whitespace-pre-wrap"
                >
                  {latestAssistantMessage}
                </p>
                {continuousVoiceActive && liveUserTranscript && (
                  <p
                    dir="auto"
                    className="mt-1.5 text-xs font-mono faiza-multilingual-text whitespace-pre-wrap"
                    style={{ color: activeTheme.primaryHex }}
                  >
                    You: &ldquo;{liveUserTranscript}&rdquo;
                  </p>
                )}
                <span
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-mono opacity-80 group-hover:opacity-100"
                  style={{ color: activeTheme.secondaryHex }}
                >
                  <span>Open conversation</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            )}

            {/* Permanent Full-Body Layered Animated Avatar */}
            <div className="relative z-10 w-full flex-1 sm:h-full min-h-[220px] flex items-center justify-center py-1">
              {avatarMode === 'ultron' ? (
                <UltronCharacter
                  state={jarvisState}
                  audioLevel={audioLevel}
                  isStreaming={isStreaming}
                  isSpeaking={isSpeaking || jarvisState === 'SPEAKING'}
                  hasError={Boolean(chatError)}
                  successActive={ultronSuccessActive}
                  settings={ultronSettings}
                  animationIntensity={preferences.animationIntensity}
                  heightCss={compactPreview ? '160px' : 'clamp(280px, 54dvh, 480px)'}
                  compactPreview={compactPreview}
                  showStatus={!compactPreview}
                  onClick={() => {
                    faizaVoicePlayer.unlockAudio();
                    if (jarvisState === 'SPEAKING') {
                      stopSpeaking();
                    } else {
                      setCallModeOpen(true);
                    }
                  }}
                  label="FAIZA Ultron AI Character"
                />
              ) : avatarMode === 'girlfriend' ? (
                <FaizaGirlfriendAvatar
                  state={jarvisState}
                  emotion={currentEmotion}
                  audioLevel={audioLevel}
                  isSpeaking={isSpeaking || jarvisState === 'SPEAKING'}
                  animationIntensity={preferences.animationIntensity}
                  sizePx={compactPreview ? 156 : 360}
                  heightCss={compactPreview ? '160px' : 'clamp(280px, 54dvh, 480px)'}
                  compactPreview={compactPreview}
                  showStatusHud={!compactPreview}
                  onClick={() => {
                    faizaVoicePlayer.unlockAudio();
                    if (jarvisState === 'SPEAKING') {
                      stopSpeaking();
                    } else {
                      setCallModeOpen(true);
                    }
                  }}
                  label="FAIZA Cute Girlfriend Avatar with Rose"
                />
              ) : avatarMode === 'businessman' ? (
                <FaizaBusinessmanHologram
                  state={jarvisState}
                  emotion={currentEmotion}
                  audioLevel={audioLevel}
                  animationIntensity={preferences.animationIntensity}
                  sizePx={compactPreview ? 156 : 360}
                  heightCss={compactPreview ? '160px' : 'clamp(280px, 54dvh, 480px)'}
                  compactPreview={compactPreview}
                  onClick={() => {
                    faizaVoicePlayer.unlockAudio();
                    if (jarvisState === 'SPEAKING') {
                      stopSpeaking();
                    } else {
                      setCallModeOpen(true);
                    }
                  }}
                  label="FAIZA Businessman CEO Companion"
                />
              ) : avatarMode === 'islamic' ? (
                <FaizaIslamicHologram
                  state={jarvisState}
                  emotion={currentEmotion}
                  audioLevel={audioLevel}
                  animationIntensity={preferences.animationIntensity}
                  sizePx={compactPreview ? 156 : 360}
                  heightCss={compactPreview ? '160px' : 'clamp(280px, 54dvh, 480px)'}
                  compactPreview={compactPreview}
                  onClick={() => {
                    faizaVoicePlayer.unlockAudio();
                    if (jarvisState === 'SPEAKING') {
                      stopSpeaking();
                    } else {
                      setCallModeOpen(true);
                    }
                  }}
                  label="FAIZA Islamic AI Companion"
                />
              ) : (
                <FaizaAnimeAvatar
                  state={jarvisState}
                  emotion={currentEmotion}
                  audioLevel={audioLevel}
                  gesture={avatarGesture}
                  animationIntensity={preferences.animationIntensity}
                  size={compactPreview ? 'md' : 'hero'}
                  onClick={() => {
                    faizaVoicePlayer.unlockAudio();
                    if (jarvisState === 'SPEAKING') {
                      stopSpeaking();
                    } else {
                      triggerAvatarGesture('greeting', 3000);
                    }
                  }}
                  label="FAIZA Animated AI Companion"
                />
              )}
            </div>

            {/* Mobile Quick-Access Top Right Pill (when right column is hidden on small screens) */}
            {!compactPreview && (
              <div className="lg:hidden absolute top-1 right-1 z-20 flex items-center gap-1.5">
                {isAdminUser && (
                  <button
                    type="button"
                    onClick={() => setActivePage('admin')}
                    aria-label="Open Admin Panel"
                    title="Admin Panel"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#17112A]/90 border border-[#77DDF7]/50 text-[11px] font-medium text-[#77DDF7]"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActivePage('browser')}
                  aria-label="Open Inbuilt Browser"
                  title="Inbuilt Browser"
                  className="p-2 rounded-xl bg-[#0B1226]/85 border border-[#77DDF7]/45 text-[#77DDF7]"
                >
                  <Compass className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('vision')}
                  aria-label="Open Screen Vision"
                  title="Screen Vision"
                  className="p-2 rounded-xl bg-[#0B1226]/85 border border-[#77DDF7]/45 text-[#77DDF7]"
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('userpanel')}
                  aria-label="Open User Panel"
                  title="User Panel"
                  className="p-2 rounded-xl bg-[#0B1226]/85 border border-[#B78CFF]/45 text-[#B78CFF]"
                >
                  <User className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHudToolModal('tools')}
                  aria-label="Open Tools"
                  className="p-2 rounded-xl bg-[#0B1226]/85 border border-[#77DDF7]/45 text-[#77DDF7]"
                >
                  <Wrench className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHudChatOpen(true)}
                  aria-label="Open Chat"
                  className="p-2 rounded-xl bg-[#0B1226]/85 border border-[#B78CFF]/50 text-[#B78CFF]"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* LIVE VOICE FEEDBACK / ERROR BANNER ABOVE VOICE DOCK (Visible even when Chat Mode is OFF) */}
          {!compactPreview &&
            !hudChatOpen &&
            (chatError ||
              isTapTalking ||
              continuousVoiceActive ||
              jarvisState === 'TRANSCRIBING' ||
              jarvisState === 'USER_SPEAKING') && (
              <div className="relative z-20 mx-auto mb-1.5 flex items-center justify-center max-w-md px-2">
                {chatError ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-950/85 border border-rose-400/50 text-xs text-rose-200 backdrop-blur-md shadow-lg">
                    <span className="truncate max-w-[260px] sm:max-w-xs">{chatError}</span>
                    <button
                      type="button"
                      onClick={() => setChatError(null)}
                      aria-label="Dismiss voice notice"
                      className="text-rose-300 hover:text-white shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#091229]/88 border border-[#77DDF7]/45 text-[11px] font-mono text-[#77DDF7] backdrop-blur-md shadow-[0_0_16px_rgba(119,221,247,0.2)]">
                    <span className="w-2 h-2 rounded-full bg-[#77DDF7] animate-ping shrink-0" />
                    <span className="truncate max-w-[250px] sm:max-w-xs">
                      {quickInput && isTapTalking
                        ? quickInput
                        : jarvisState === 'TRANSCRIBING'
                          ? 'Transcribing your voice...'
                          : jarvisState === 'USER_SPEAKING'
                            ? 'Hearing you — speak naturally...'
                            : liveUserTranscript
                              ? `You: "${liveUserTranscript}"`
                              : getFriendlyStatusText(jarvisState, continuousVoiceActive)}
                    </span>
                  </div>
                )}
              </div>
            )}

          {/* BOTTOM ROW: FAIZA's Mood (left) + Voice Control Dock (center) + Signature (right) */}
          {!compactPreview && (
            <div className="relative z-20 shrink-0 pt-1 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
              {/* Bottom-Left: FAIZA's Mood Widget */}
              <button
                type="button"
                onClick={() => setActivePage('personality')}
                className="hidden sm:flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#0B1022]/85 backdrop-blur-md border transition-colors text-left"
                style={{
                  borderColor: `${activeTheme.primaryHex}66`,
                  boxShadow: `0 0 20px ${activeTheme.softRgba}`,
                }}
              >
                <FaizaPortraitBadge
                  size="sm"
                  mood={moodMeta.badge}
                  isIslamic={avatarMode === 'islamic'}
                  isBusinessman={avatarMode === 'businessman'}
                  isGirlfriend={avatarMode === 'girlfriend'}
                  isUltron={avatarMode === 'ultron'}
                />
                <div className="min-w-[118px]">
                  <p className="text-[11px] font-medium text-[#9EB0D1]">FAIZA&apos;s Mood</p>
                  <p className="text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap">
                    <Heart
                      className="w-3 h-3 shrink-0"
                      style={{ color: activeTheme.secondaryHex, fill: activeTheme.secondaryHex }}
                    />
                    <span className="inline-flex items-center gap-1">
                      <span>{moodMeta.label}</span>
                      <SemanticVectorIcon token={moodMeta.emoji} className="w-3 h-3" />
                    </span>
                    {moodMeta.intensityLabel && (
                      <span className="font-mono text-[10px] font-normal text-[#9EB0D1]">
                        · {moodMeta.intensityLabel}
                      </span>
                    )}
                  </p>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${moodMeta.pct}%`,
                        background: `linear-gradient(90deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                      }}
                    />
                  </div>
                </div>
              </button>

              {/* Bottom-Center: Voice Control Dock (Tap to Talk | Continuous Mic | Waveform | Call | Stop) */}
              <div
                className="mx-auto flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 rounded-full bg-[#091024]/88 backdrop-blur-md border"
                style={{
                  borderColor: `${activeTheme.secondaryHex}66`,
                  boxShadow: `0 0 26px ${activeTheme.softRgba}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => void handleTapToTalk()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap"
                  style={
                    isTapTalking
                      ? { backgroundColor: `${activeTheme.secondaryHex}30`, color: activeTheme.secondaryHex }
                      : { color: '#DCE6FA' }
                  }
                >
                  {isTapTalking ? (
                    <MicOff className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                  )}
                  <span>{isTapTalking ? 'Listening...' : 'Tap to Talk'}</span>
                </button>

                <span className="h-4 w-px bg-white/15" aria-hidden="true" />

                {/* Central Glowing Mic Button -> Direct Continuous Hands-Free Conversation on HUD */}
                <button
                  type="button"
                  onClick={() => void toggleContinuousVoice()}
                  aria-label={
                    continuousVoiceActive
                      ? 'Disable Continuous Voice Mode'
                      : 'Enable Continuous Hands-Free Voice'
                  }
                  title={
                    continuousVoiceActive
                      ? 'Hands-Free Continuous Voice ON (Tap to pause)'
                      : 'Start Hands-Free Continuous Voice'
                  }
                  className="relative w-11 h-11 rounded-full p-[2px] transition-transform hover:scale-105 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                    boxShadow: continuousVoiceActive
                      ? `0 0 28px ${activeTheme.glowRgba}`
                      : `0 0 18px ${activeTheme.softRgba}`,
                  }}
                >
                  <span className="w-full h-full rounded-full bg-[#191033]/65 flex items-center justify-center text-white">
                    <Mic
                      className={`w-5 h-5 ${continuousVoiceActive ? 'animate-pulse' : ''}`}
                      style={continuousVoiceActive ? { color: activeTheme.secondaryHex } : undefined}
                    />
                  </span>
                </button>

                {/* Live Audio Waveform Strip */}
                <div className="hidden sm:flex items-center gap-0.5 h-5 px-1" aria-hidden="true">
                  {[0.35, 0.7, 1, 0.6, 0.85, 0.45, 0.9, 0.5].map((m, idx) => {
                    const activeLevel =
                      isSpeaking ||
                      isTapTalking ||
                      continuousVoiceActive ||
                      jarvisState === 'LISTENING' ||
                      jarvisState === 'USER_SPEAKING'
                        ? Math.max(22, Math.min(100, (0.3 + audioLevel * 1.1) * m * 100))
                        : m * 36;
                    return (
                      <span
                        key={idx}
                        className="w-0.5 rounded-full transition-all duration-75"
                        style={{
                          height: `${activeLevel}%`,
                          backgroundColor: activeTheme.secondaryHex,
                        }}
                      />
                    );
                  })}
                </div>

                <span className="h-4 w-px bg-white/15" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setCallModeOpen(true)}
                  aria-label="Open Fullscreen Voice Call"
                  title="Fullscreen Call Mode"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-xs hover:text-white transition-colors"
                  style={{ color: activeTheme.primaryHex }}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleStopAll}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-[#DCE6FA] hover:text-rose-300 transition-colors whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>

              {/* Bottom-Right: Signature Card */}
              <button
                type="button"
                onClick={() => {
                  triggerAvatarGesture('greeting', 3200);
                  setActivePage('personality');
                }}
                className="hidden xl:flex flex-col items-center justify-center px-4 py-2 rounded-2xl bg-[#110D26]/85 backdrop-blur-md border transition-colors"
                style={{
                  borderColor: `${activeTheme.primaryHex}77`,
                  boxShadow: `0 0 20px ${activeTheme.softRgba}`,
                }}
              >
                <span className="font-script text-lg leading-none text-[#F2EAFF]">FAIZA</span>
                <span className="font-script text-sm text-[#D6C8FF] leading-tight">
                  Always here for you... ♡
                </span>
              </button>
            </div>
          )}
        </div>

        {/* RIGHT HUD STACK (Quick Actions + AI Status + Our Conversation) */}
        {!compactPreview && (
          <aside className="hidden lg:flex w-[320px] xl:w-[348px] shrink-0 flex-col gap-3 min-h-0 overflow-y-auto pr-0.5">
            {/* 1. QUICK ACTIONS CARD */}
            <section
              className="p-3.5 rounded-2xl bg-[#0A1023]/82 backdrop-blur-md border space-y-3"
              style={{
                borderColor: `${activeTheme.secondaryHex}55`,
                boxShadow: `0 0 24px ${activeTheme.softRgba}`,
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" style={{ color: activeTheme.secondaryHex }} />
                  <span>Quick Actions</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setHudToolModal('tools')}
                  className="inline-flex items-center gap-1 text-xs text-[#8E9BB2] hover:text-white transition-colors"
                >
                  <span>See All</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHudChatOpen(true);
                    void sendMessage({
                      text: 'Search the web for today’s most helpful tech and world updates.',
                      useWebSearch: true,
                    });
                  }}
                  className="p-2 rounded-xl bg-[#0E162E]/90 border border-white/10 hover:border-[var(--faiza-accent)]/60 flex flex-col items-center gap-1.5 text-center transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-full border flex items-center justify-center"
                    style={{
                      backgroundColor: `${activeTheme.secondaryHex}24`,
                      borderColor: `${activeTheme.secondaryHex}66`,
                      color: activeTheme.secondaryHex,
                    }}
                  >
                    <Globe className="w-4 h-4" />
                  </span>
                  <span className="text-[10px] leading-tight text-[#DCE6FA]">Search Web</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHudToolModal('youtube')}
                  className="p-2 rounded-xl bg-[#0E162E]/90 border border-white/10 hover:border-rose-400/60 flex flex-col items-center gap-1.5 text-center transition-colors"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-400">
                    <Play className="w-4 h-4 fill-current" />
                  </span>
                  <span className="text-[10px] leading-tight text-[#DCE6FA]">Open YouTube</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHudToolModal('calculator')}
                  className="p-2 rounded-xl bg-[#0E162E]/90 border border-white/10 hover:border-[var(--faiza-accent)]/60 flex flex-col items-center gap-1.5 text-center transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-xl border flex items-center justify-center"
                    style={{
                      backgroundColor: `${activeTheme.primaryHex}22`,
                      borderColor: `${activeTheme.primaryHex}55`,
                      color: activeTheme.primaryHex,
                    }}
                  >
                    <Calculator className="w-4 h-4" />
                  </span>
                  <span className="text-[10px] leading-tight text-[#DCE6FA]">Calculator</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHudToolModal('reminder')}
                  className="p-2 rounded-xl bg-[#0E162E]/90 border border-white/10 hover:border-[var(--faiza-accent)]/60 flex flex-col items-center gap-1.5 text-center transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-xl border flex items-center justify-center"
                    style={{
                      backgroundColor: `${activeTheme.secondaryHex}22`,
                      borderColor: `${activeTheme.secondaryHex}55`,
                      color: activeTheme.secondaryHex,
                    }}
                  >
                    <Bell className="w-4 h-4" />
                  </span>
                  <span className="text-[10px] leading-tight text-[#DCE6FA]">Set Reminder</span>
                </button>
              </div>
            </section>

            {/* 2. AI STATUS CARD (with Glowing Neural Brain Visual) */}
            <section
              className="p-3.5 rounded-2xl bg-[#0A1023]/82 backdrop-blur-md border flex items-center justify-between gap-3"
              style={{
                borderColor: `${activeTheme.secondaryHex}55`,
                boxShadow: `0 0 24px ${activeTheme.softRgba}`,
              }}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                    <span className="w-0.5 h-2 rounded-full" style={{ backgroundColor: activeTheme.secondaryHex }} />
                    <span className="w-0.5 h-3.5 rounded-full" style={{ backgroundColor: activeTheme.secondaryHex }} />
                    <span className="w-0.5 h-2.5 rounded-full" style={{ backgroundColor: activeTheme.primaryHex }} />
                  </span>
                  <h2 className="font-display text-sm font-semibold text-white">AI Status</h2>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      jarvisState === 'ERROR' || jarvisState === 'OFFLINE'
                        ? 'bg-rose-400'
                        : 'bg-emerald-400 animate-pulse'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-medium text-[#EAF0FA] truncate">
                    {getFriendlyStatusText(jarvisState, continuousVoiceActive)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-[#B4C0D9]">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                  <span>Powered by Gemini</span>
                </div>
              </div>

              {/* Glowing Synaptic Brain Visual */}
              <button
                type="button"
                onClick={() => setActivePage('designlab')}
                title="Explore UI Design Lab"
                className="relative w-20 h-16 shrink-0 flex items-center justify-center group"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full blur-md group-hover:opacity-100 opacity-80 transition-opacity"
                  style={{
                    background: `linear-gradient(135deg, ${activeTheme.secondaryHex}44, ${activeTheme.primaryHex}44)`,
                  }}
                />
                <Brain
                  className="relative w-12 h-12 animate-faiza-pulse"
                  style={{
                    color: activeTheme.secondaryHex,
                    filter: `drop-shadow(0 0 12px ${activeTheme.glowRgba})`,
                  }}
                />
              </button>
            </section>

            {/* 3. OUR CONVERSATION CARD + QUICK INLINE COMPOSER */}
            <section
              className="flex-1 min-h-[210px] p-3.5 rounded-2xl bg-[#0A1023]/82 backdrop-blur-md border flex flex-col justify-between gap-2.5"
              style={{
                borderColor: `${activeTheme.secondaryHex}55`,
                boxShadow: `0 0 24px ${activeTheme.softRgba}`,
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4" style={{ color: activeTheme.primaryHex }} />
                  <span>Our Conversation</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setHudChatOpen(true)}
                  className="inline-flex items-center gap-1 text-xs text-[#8E9BB2] hover:text-white transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setHudChatOpen(true)}
                className="flex-1 flex flex-col justify-center gap-2.5 text-left rounded-xl hover:bg-white/[0.03] p-1 transition-colors"
              >
                {recentPreviewMessages.lastUser ? (
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-7 h-7 rounded-full bg-[#132238] border flex items-center justify-center text-[11px] font-semibold shrink-0"
                      style={{ borderColor: `${activeTheme.secondaryHex}66`, color: activeTheme.secondaryHex }}
                    >
                      {firstName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-emerald-300">You</span>
                        <span className="font-mono text-[10px] text-[#7D8BA8]">
                          {new Date(recentPreviewMessages.lastUser.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5EA] truncate">
                        {recentPreviewMessages.lastUser.content}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-7 h-7 rounded-full bg-[#132238] border flex items-center justify-center text-[11px] font-semibold shrink-0"
                      style={{ borderColor: `${activeTheme.secondaryHex}66`, color: activeTheme.secondaryHex }}
                    >
                      {firstName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-medium text-emerald-300">You</span>
                      <p className="text-xs text-[#8E9BB2] truncate">
                        Ask anything in English, Bangla, or Banglish...
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2.5">
                  <FaizaPortraitBadge
                    size="xs"
                    mood={moodMeta.badge}
                    isIslamic={avatarMode === 'islamic'}
                    isBusinessman={avatarMode === 'businessman'}
                    isGirlfriend={avatarMode === 'girlfriend'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium" style={{ color: activeTheme.primaryHex }}>
                        FAIZA
                      </span>
                      {recentPreviewMessages.lastAi && (
                        <span className="font-mono text-[10px] text-[#7D8BA8]">
                          {new Date(recentPreviewMessages.lastAi.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#E2E9FA] line-clamp-2">
                      {latestAssistantMessage}
                    </p>
                  </div>
                </div>
              </button>

              {/* Direct Quick Message Composer inside Our Conversation card */}
              <form
                onSubmit={handleQuickSend}
                className="flex items-center gap-1.5 rounded-xl bg-[#070B18] border border-white/15 focus-within:border-[var(--faiza-accent)] px-2.5 py-1.5"
              >
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="Message FAIZA..."
                  className="flex-1 min-w-0 bg-transparent text-xs text-[#EAF0FA] placeholder:text-[#7D8BA8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!quickInput.trim() || isStreaming}
                  aria-label="Send quick message"
                  className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-35"
                  style={{
                    background: `linear-gradient(135deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                    color: activeTheme.contrastText,
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </section>
          </aside>
        )}
      </div>

      {/* EXPANDED FULL CONVERSATION DRAWER OVERLAY (When Chat / View All / Speech Bubble clicked) */}
      {hudChatOpen && !compactPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="FAIZA Full Conversation"
          className="fixed top-[var(--vv-offset-top,0px)] right-0 h-[var(--app-height,100%)] z-40 w-full max-w-xl bg-[#070B17]/95 backdrop-blur-xl border-l shadow-[0_0_50px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
          style={{ borderColor: `${activeTheme.secondaryHex}55` }}
        >
          <div className="h-14 shrink-0 px-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#090E1E]">
            <div className="flex items-center gap-2.5 min-w-0">
              <FaizaPortraitBadge
                size="sm"
                mood={moodMeta.badge}
                isIslamic={avatarMode === 'islamic'}
                isBusinessman={avatarMode === 'businessman'}
                isGirlfriend={avatarMode === 'girlfriend'}
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-white truncate">
                  Conversation with FAIZA
                </p>
                <p className="font-mono text-[11px] truncate" style={{ color: activeTheme.secondaryHex }}>
                  {getFriendlyStatusText(jarvisState, continuousVoiceActive)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSessionDrawerOpen(true)}
                title="Sessions"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-white/15 text-[#B4C0D9] hover:text-white hover:border-[var(--faiza-accent)]/50"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>Sessions</span>
              </button>
              <button
                type="button"
                onClick={() => setCallModeOpen(true)}
                title="Start Voice Call"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#17112A] border text-[#EAF0FA]"
                style={{ borderColor: `${activeTheme.primaryHex}66` }}
              >
                <PhoneCall className="w-3.5 h-3.5" style={{ color: activeTheme.secondaryHex }} />
                <span>Call</span>
              </button>
              <button
                type="button"
                onClick={() => setHudChatOpen(false)}
                aria-label="Return to Avatar HUD"
                className="p-2 rounded-lg text-[#8E9BB2] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <ChatStream
              onStartEdit={(msg) => {
                setEditingMessage(msg);
                setDraftText(msg.content);
              }}
            />
          </div>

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
      )}
    </div>
  );
};
