import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  EyeOff,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MoonStar,
  PhoneCall,
  Radio,
  RotateCcw,
  ScanEye,
  Search,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../../types/faiza.ts';
import {
  BUSINESSMAN_MASCOT_ASSET_PATH,
  FAIZA_MASCOT_ASSET_PATH,
  ISLAMIC_MASCOT_ASSET_PATH,
  getFaizaCompanionGreeting,
  getPetStatusMeta,
  type FloatingAssistantState,
  type PetAnimationState,
  type PetSnapSide,
  type PlatformFloatingCapability,
} from './FaizaFloatingController.ts';

export type FloatingVoiceLanguage = 'Auto' | 'English' | 'Bangla' | 'Banglish';

const LANGUAGE_OPTIONS: Array<{ value: FloatingVoiceLanguage; label: string }> = [
  { value: 'Auto', label: 'Auto' },
  { value: 'English', label: 'English' },
  { value: 'Bangla', label: 'বাংলা' },
  { value: 'Banglish', label: 'Banglish' },
];

interface FaizaQuickPanelProps {
  expanded: boolean;
  quickMenuOpen: boolean;
  side: PetSnapSide;
  openUpward: boolean;
  petState: PetAnimationState;
  assistantState: FloatingAssistantState;
  audioLevel: number;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  isStreaming: boolean;
  continuousVoiceActive: boolean;
  singleDictationActive: boolean;
  liveTranscript: string;
  streamingText: string;
  messages?: ChatMessage[];
  lastUserText?: string | null;
  lastReplyText?: string | null;
  chatError: string | null;
  language?: string;
  quietMode?: boolean;
  platformInfo: PlatformFloatingCapability;
  nativeOverlayActive: boolean;
  reducedMotion: boolean;
  onMinimize: () => void;
  onCloseQuickMenu: () => void;
  onToggleVoiceInput: () => void;
  onToggleContinuousVoice: () => void;
  onStopSpeaking: () => void;
  onReplayReply: () => void;
  onChangeLanguage: (lang: FloatingVoiceLanguage) => void;
  onUnmuteVoice: () => void;
  onSendText: (text: string) => Promise<void>;
  onOpenFullChat: () => void;
  onOpenCallMode: () => void;
  onOpenScreenVision?: () => void;
  onOpenSearch?: (query?: string) => void;
  onOpenIslamicGuide?: () => void;
  onOpenBusinessDashboard?: () => void;
  onReturnPreviousMode?: () => void;
  onExitBusinessMode?: () => void;
  isIslamicMode?: boolean;
  isBusinessMode?: boolean;
  onToggleNativeOverlay: () => void;
  onDockHide: () => void;
}

export const FaizaQuickMenu: React.FC<{
  open: boolean;
  side: PetSnapSide;
  openUpward: boolean;
  statusLabel: string;
  isListening: boolean;
  isSpeaking: boolean;
  isStreaming: boolean;
  isProcessing: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onToggleVoiceInput: () => void;
  onOpenCallMode: () => void;
  onOpenFullChat: () => void;
  onOpenScreenVision?: () => void;
  onStopSpeaking: () => void;
  onDockHide: () => void;
}> = ({
  open,
  side,
  openUpward,
  statusLabel,
  isListening,
  isSpeaking,
  isStreaming,
  isProcessing,
  reducedMotion,
  onClose,
  onToggleVoiceInput,
  onOpenCallMode,
  onOpenFullChat,
  onOpenScreenVision,
  onStopSpeaking,
  onDockHide,
}) => {
  if (!open) return null;

  const horizontalAnchor = side === 'right' ? 'right-0' : 'left-0';
  const verticalAnchor = openUpward ? 'bottom-[calc(100%+12px)]' : 'top-[calc(100%+12px)]';
  const originClass =
    side === 'right'
      ? openUpward
        ? 'origin-bottom-right'
        : 'origin-top-right'
      : openUpward
        ? 'origin-bottom-left'
        : 'origin-top-left';

  return (
    <div
      role="menu"
      aria-label="FAIZA Quick Actions"
      className={`absolute ${horizontalAnchor} ${verticalAnchor} ${originClass} ${
        reducedMotion
          ? ''
          : openUpward
            ? 'animate-faiza-quick-pop-up'
            : 'animate-faiza-quick-pop-down'
      } z-50 w-56 p-2 rounded-2xl border border-[#9870FF]/45 bg-[#0A0E1E]/95 backdrop-blur-xl shadow-[0_18px_48px_rgba(4,6,16,0.86),0_0_24px_rgba(152,112,255,0.24)] space-y-1`}
    >
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs text-[#A2A8BC] border-b border-white/10 mb-1">
        <span className="font-display font-medium text-[#EAF0FA]">Quick Actions</span>
        <span className="text-[11px]">{statusLabel}</span>
      </div>

      <button
        type="button"
        onClick={() => {
          onClose();
          onToggleVoiceInput();
        }}
        className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-[#EAF0FA] hover:bg-[#9870FF]/20 transition-colors"
      >
        <Mic className="w-4 h-4 text-[#C4A5FF] shrink-0" />
        <span>{isListening ? 'Stop Listening' : 'Voice Command'}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenCallMode();
        }}
        className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-[#EAF0FA] hover:bg-[#67DFFF]/15 transition-colors"
      >
        <PhoneCall className="w-4 h-4 text-[#67DFFF] shrink-0" />
        <span>Full Voice Mode</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenFullChat();
        }}
        className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-[#EAF0FA] hover:bg-white/10 transition-colors"
      >
        <MessageSquare className="w-4 h-4 text-[#C4A5FF] shrink-0" />
        <span>Open Full Chat</span>
      </button>

      {onOpenScreenVision && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenScreenVision();
          }}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-[#EAF0FA] hover:bg-cyan-500/15 transition-colors"
        >
          <ScanEye className="w-4 h-4 text-[#67DFFF] shrink-0" />
          <span>Screen Vision</span>
        </button>
      )}

      {(isSpeaking || isStreaming || isProcessing) && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onStopSpeaking();
          }}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-rose-200 hover:bg-rose-500/20 transition-colors"
        >
          <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
          <span>Stop Speaking</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          onClose();
          onDockHide();
        }}
        className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm text-[#A2A8BC] hover:bg-white/5 hover:text-[#EAF0FA] transition-colors"
      >
        <EyeOff className="w-4 h-4 shrink-0" />
        <span>Hide Companion</span>
      </button>
    </div>
  );
};

export const FaizaQuickPanel: React.FC<FaizaQuickPanelProps> = ({
  expanded,
  quickMenuOpen,
  side,
  openUpward,
  petState,
  assistantState,
  audioLevel,
  isListening,
  isProcessing,
  isSpeaking,
  isStreaming,
  continuousVoiceActive,
  singleDictationActive,
  liveTranscript,
  streamingText,
  messages = [],
  lastUserText,
  lastReplyText,
  chatError,
  language,
  quietMode,
  platformInfo,
  nativeOverlayActive,
  reducedMotion,
  onMinimize,
  onCloseQuickMenu,
  onToggleVoiceInput,
  onToggleContinuousVoice,
  onStopSpeaking,
  onReplayReply,
  onChangeLanguage,
  onUnmuteVoice,
  onSendText,
  onOpenFullChat,
  onOpenCallMode,
  onOpenScreenVision,
  onOpenSearch,
  onOpenIslamicGuide,
  onOpenBusinessDashboard,
  onReturnPreviousMode,
  onExitBusinessMode,
  isIslamicMode = false,
  isBusinessMode = false,
  onToggleNativeOverlay,
  onDockHide,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  const statusMeta = getPetStatusMeta(petState, isIslamicMode, isBusinessMode);
  const greeting = getFaizaCompanionGreeting(language, isIslamicMode, isBusinessMode);
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const activeLanguage: FloatingVoiceLanguage =
    language === 'English' || language === 'Bangla' || language === 'Banglish' ? language : 'Auto';

  const recentMessages = useMemo(() => {
    const valid = messages.filter(
      (m) => (m.role === 'user' || m.role === 'assistant') && m.content?.trim()
    );
    if (valid.length > 0) {
      return valid.slice(-14);
    }
    const fallback: Array<{ id: string; role: 'user' | 'assistant'; content: string }> = [];
    if (lastUserText?.trim()) {
      fallback.push({ id: 'last-user', role: 'user', content: lastUserText.trim() });
    }
    if (lastReplyText?.trim()) {
      fallback.push({ id: 'last-reply', role: 'assistant', content: lastReplyText.trim() });
    }
    return fallback;
  }, [lastReplyText, lastUserText, messages]);

  // Auto-scroll conversation area to the latest message or live stream
  useEffect(() => {
    if (!expanded) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    const raf = window.requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [expanded, recentMessages.length, streamingText, liveTranscript, chatError]);

  // Prevent Escape key from trapping keyboard users
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onMinimize();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded, onMinimize]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending || isProcessing) return;
    setSending(true);
    setDraft('');
    try {
      if (searchMode && onOpenSearch) {
        onOpenSearch(text);
        setSearchMode(false);
        return;
      }
      await onSendText(text);
    } finally {
      setSending(false);
    }
  };

  const handleSearchAction = () => {
    const clean = draft.trim();
    if (clean && onOpenSearch) {
      setDraft('');
      setSearchMode(false);
      onOpenSearch(clean);
      return;
    }
    if (onOpenSearch && searchMode) {
      setSearchMode(false);
      onOpenSearch();
      return;
    }
    setSearchMode((prev) => !prev);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const statusTextColor =
    assistantState === 'ERROR'
      ? 'text-rose-300'
      : assistantState === 'SPEAKING'
        ? 'text-[#67DFFF]'
        : assistantState === 'LISTENING'
          ? 'text-[#D8B4FE]'
          : assistantState === 'PROCESSING'
            ? 'text-[#C4A5FF]'
            : 'text-[#A2A8BC]';

  const borderThemeClass = isBusinessMode
    ? 'border-amber-400/45 bg-[#060912]/96 shadow-[0_24px_64px_rgba(4,7,14,0.92),0_0_32px_rgba(251,191,36,0.2)]'
    : isIslamicMode
      ? 'border-emerald-400/45 bg-[#061216]/96 shadow-[0_24px_64px_rgba(4,12,14,0.9),0_0_32px_rgba(16,185,129,0.22)]'
      : 'border-[#9870FF]/45 bg-[#0A0E1E]/96 shadow-[0_24px_64px_rgba(4,6,16,0.92),0_0_34px_rgba(103,223,255,0.16)]';

  const panelPositionClass =
    side === 'right'
      ? openUpward
        ? 'sm:items-end sm:justify-end'
        : 'sm:items-start sm:justify-end'
      : openUpward
        ? 'sm:items-end sm:justify-start'
        : 'sm:items-start sm:justify-start';

  const panelOriginClass =
    side === 'right'
      ? openUpward
        ? 'sm:origin-bottom-right'
        : 'sm:origin-top-right'
      : openUpward
        ? 'sm:origin-bottom-left'
        : 'sm:origin-top-left';

  return (
    <>
      {/* Legacy inline long-press quick menu remains anchored to the floating icon */}
      <FaizaQuickMenu
        open={quickMenuOpen && !expanded}
        side={side}
        openUpward={openUpward}
        statusLabel={statusMeta.label}
        isListening={isListening}
        isSpeaking={isSpeaking}
        isStreaming={isStreaming}
        isProcessing={isProcessing}
        reducedMotion={reducedMotion}
        onClose={onCloseQuickMenu}
        onToggleVoiceInput={onToggleVoiceInput}
        onOpenCallMode={onOpenCallMode}
        onOpenFullChat={onOpenFullChat}
        onOpenScreenVision={onOpenScreenVision}
        onStopSpeaking={onStopSpeaking}
        onDockHide={onDockHide}
      />

      {/* Full Responsive Expanded Floating Companion Panel (viewport-anchored, vertical layout) */}
      {expanded && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-end p-3 sm:p-5 overscroll-none ${panelPositionClass}`}
          style={{
            paddingTop: 'max(12px, env(safe-area-inset-top))',
            paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
            paddingLeft: 'max(12px, env(safe-area-inset-left))',
            paddingRight: 'max(12px, env(safe-area-inset-right))',
          }}
        >
          {/* Tap-outside backdrop prevents accidental background scroll and closes smoothly */}
          <div
            aria-hidden="true"
            onClick={onMinimize}
            className="absolute inset-0 bg-[#03050C]/55 backdrop-blur-[3px] touch-none"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-label="FAIZA Floating Companion Panel"
            className={`relative z-10 flex w-[92vw] max-w-[420px] flex-col overflow-hidden rounded-3xl border backdrop-blur-xl text-[#F4F6FF] ${panelOriginClass} ${
              reducedMotion ? '' : 'animate-faiza-quick-pop-up'
            } ${borderThemeClass}`}
            style={{
              height: 'auto',
              maxHeight: 'min(78dvh, calc(var(--app-height, 100dvh) - 28px), 640px)',
              minHeight: '340px',
            }}
          >
            {/* ── 1. PINNED HEADER ─────────────────────────────────────────── */}
            <header className="shrink-0 flex items-start justify-between gap-3 border-b border-white/10 px-4 pt-3.5 pb-3">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <img
                  src={
                    isBusinessMode
                      ? BUSINESSMAN_MASCOT_ASSET_PATH
                      : isIslamicMode
                        ? ISLAMIC_MASCOT_ASSET_PATH
                        : FAIZA_MASCOT_ASSET_PATH
                  }
                  alt={
                    isBusinessMode
                      ? 'FAIZA Businessman CEO'
                      : isIslamicMode
                        ? 'FAIZA Islamic Companion'
                        : 'FAIZA Mascot'
                  }
                  referrerPolicy="no-referrer"
                  className={
                    isBusinessMode
                      ? 'w-11 h-11 rounded-full object-cover object-[50%_10%] border border-amber-400/60 bg-[#0B1220] shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                      : isIslamicMode
                        ? 'w-11 h-11 rounded-full object-cover object-[50%_10%] border border-emerald-400/50 bg-[#081322] shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                        : 'w-11 h-11 rounded-2xl object-contain shrink-0 bg-[#9870FF]/10 border border-[#9870FF]/35 p-1 drop-shadow-[0_0_10px_rgba(152,112,255,0.45)]'
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                    {isBusinessMode && <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {!isBusinessMode && isIslamicMode && (
                      <MoonStar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                    <span className="font-display font-semibold tracking-wide text-[#F4F6FF]">
                      {isBusinessMode
                        ? 'FAIZA Business'
                        : isIslamicMode
                          ? 'FAIZA Islamic'
                          : 'FAIZA AI'}
                    </span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className={`text-xs font-medium ${statusTextColor}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <p dir="auto" className="text-xs text-[#A8B2CC] leading-relaxed mt-0.5 break-words">
                    {greeting}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onMinimize}
                aria-label="Close or minimize companion panel"
                className="min-w-[44px] min-h-[44px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* ── 2. LANGUAGE SWITCHER ─────────────────────────────────────── */}
            <div className="shrink-0 px-4 pt-2.5">
              <div
                role="group"
                aria-label="Voice language preference"
                className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-[#070914] border border-white/10"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = activeLanguage === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeLanguage(opt.value)}
                      aria-pressed={selected}
                      className={`min-h-[36px] px-1.5 py-1 rounded-xl text-xs font-medium transition-colors leading-tight ${
                        selected
                          ? 'bg-[#9870FF]/30 text-[#F4F6FF] border border-[#9870FF]/45'
                          : 'text-[#949DB8] hover:text-[#EAF0FA] border border-transparent'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── 3. INDEPENDENTLY SCROLLABLE CONVERSATION AREA ────────────── */}
            <div
              ref={scrollAreaRef}
              className="flex-1 min-h-[160px] overflow-y-auto overscroll-contain touch-pan-y px-4 py-3 space-y-2.5"
            >
              {/* Status banner row */}
              {(isListening || isProcessing || isSpeaking || quietMode || chatError) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-xs">
                  <span className={`font-medium inline-flex items-center gap-1.5 ${statusTextColor}`}>
                    {assistantState === 'PROCESSING' && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    )}
                    {assistantState === 'LISTENING'
                      ? singleDictationActive
                        ? 'Listening — speak now'
                        : 'Hands-free Talk active'
                      : assistantState === 'PROCESSING'
                        ? 'Thinking with FAIZA…'
                        : assistantState === 'SPEAKING'
                          ? 'FAIZA is speaking'
                          : assistantState === 'ERROR'
                            ? 'Attention needed'
                            : 'Companion ready'}
                  </span>

                  {(isListening || isSpeaking) && (
                    <div className="flex items-center gap-0.5 h-3.5" aria-hidden="true">
                      {[0.45, 0.85, 1, 0.7, 0.5].map((w, i) => (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-gradient-to-t from-[#9870FF] to-[#67DFFF] transition-transform duration-75"
                          style={{
                            height: '14px',
                            transform: `scaleY(${Math.max(0.22, Math.min(1, clampedLevel * 1.3 * w + 0.14))})`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {chatError && (
                <div className="rounded-2xl border border-rose-400/35 bg-rose-950/55 px-3.5 py-2.5 text-xs leading-relaxed text-rose-100 break-words">
                  {chatError}
                </div>
              )}

              {quietMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-950/35 px-3.5 py-2 text-xs text-amber-100">
                  <span>Voice output is muted</span>
                  <button
                    type="button"
                    onClick={onUnmuteVoice}
                    className="font-semibold text-[#67DFFF] hover:underline"
                  >
                    Unmute Voice
                  </button>
                </div>
              )}

              {recentMessages.length === 0 && !streamingText && !liveTranscript ? (
                <div className="rounded-2xl border border-white/10 bg-[#070B18]/75 p-4 space-y-2 text-center">
                  <p className="text-sm font-medium text-[#E6ECFA]">
                    Ask anything by voice or text
                  </p>
                  <p className="text-xs leading-relaxed text-[#9AA5C2]">
                    Tap Voice Input to speak in Bangla, English, or Banglish, or type a question below.
                  </p>
                </div>
              ) : (
                recentMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <span className="mb-1 px-1 text-[10px] font-medium text-[#7F8AA8]">
                        {isUser ? 'You' : 'FAIZA'}
                      </span>
                      <div
                        dir="auto"
                        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                          isUser
                            ? 'border border-[#9870FF]/40 bg-[#9870FF]/20 text-[#F4EEFF]'
                            : 'border border-[#67DFFF]/20 bg-[#10182E]/90 text-[#E2E8F6]'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live Voice Transcript Preview */}
              {liveTranscript && (
                <div className="flex flex-col items-end">
                  <span className="mb-1 px-1 text-[10px] font-medium text-[#D8B4FE]">
                    Listening…
                  </span>
                  <div
                    dir="auto"
                    className="max-w-[92%] rounded-2xl border border-[#C084FC]/45 bg-[#9870FF]/20 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#F5EAFF] break-words"
                  >
                    {liveTranscript}
                  </div>
                </div>
              )}

              {/* Live Streaming AI Reply */}
              {streamingText && (
                <div className="flex flex-col items-start">
                  <span className="mb-1 px-1 text-[10px] font-medium text-[#67DFFF]">
                    FAIZA is replying…
                  </span>
                  <div
                    dir="auto"
                    className="max-w-[92%] rounded-2xl border border-[#67DFFF]/35 bg-[#0F1B33]/95 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#E6F4FF] whitespace-pre-wrap break-words"
                  >
                    {streamingText}
                  </div>
                </div>
              )}
            </div>

            {/* ── 4. PINNED BOTTOM INPUT & CONTROLS ────────────────────────── */}
            <div className="shrink-0 border-t border-white/10 bg-[#070B18]/90 px-4 pt-3 pb-3.5 space-y-2.5">
              {/* Type / Search Bar */}
              <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  dir="auto"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    searchMode
                      ? 'Search the web with FAIZA…'
                      : 'Ask FAIZA in Bangla, English, or Banglish…'
                  }
                  aria-label={searchMode ? 'Search query' : 'Ask FAIZA AI'}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0D1326] border border-white/15 text-sm text-[#F4F6FF] placeholder:text-[#78829E] focus:outline-none focus:border-[#67DFFF]"
                />
                <button
                  type="button"
                  onClick={handleSearchAction}
                  aria-label="Search web"
                  className={`min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center transition-colors shrink-0 ${
                    searchMode
                      ? 'border-[#67DFFF]/65 bg-[#67DFFF]/20 text-[#E0F7FF]'
                      : 'border-white/15 bg-white/5 text-[#B4BDD6] hover:border-[#67DFFF]/50 hover:text-[#67DFFF]'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={!draft.trim() || sending || isProcessing}
                  aria-label="Send message"
                  className="min-w-[44px] min-h-[44px] rounded-2xl bg-gradient-to-r from-[#9870FF] to-[#67DFFF] text-[#070810] flex items-center justify-center disabled:opacity-40 hover:brightness-110 transition-[opacity,filter] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF]"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              {/* Primary Voice Input / Voice Output / Stop Controls */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleVoiceInput}
                  disabled={isProcessing && !isListening}
                  className={`min-h-[44px] px-3 py-2 rounded-2xl border text-[13px] font-medium flex items-center justify-center gap-2 transition-colors leading-tight text-center disabled:opacity-55 ${
                    isListening && !continuousVoiceActive
                      ? 'border-[#C084FC] bg-[#9870FF]/28 text-[#F4F6FF]'
                      : 'border-white/14 bg-white/6 text-[#EAF0FA] hover:border-[#9870FF]/60 hover:bg-[#9870FF]/14'
                  }`}
                >
                  {isListening && !continuousVoiceActive ? (
                    <MicOff className="w-4 h-4 text-[#E9D5FF] shrink-0" />
                  ) : isProcessing ? (
                    <Loader2 className="w-4 h-4 text-[#C4A5FF] animate-spin shrink-0" />
                  ) : (
                    <Mic className="w-4 h-4 text-[#C4A5FF] shrink-0" />
                  )}
                  <span>
                    {isListening && !continuousVoiceActive
                      ? 'Stop Mic'
                      : isProcessing
                        ? 'Working…'
                        : 'Voice Input'}
                  </span>
                </button>

                {isSpeaking || isStreaming || isProcessing ? (
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    className="min-h-[44px] px-3 py-2 rounded-2xl border border-rose-500/50 bg-rose-500/20 text-rose-100 text-[13px] font-medium flex items-center justify-center gap-2 hover:bg-rose-500/30 transition-colors leading-tight text-center"
                  >
                    <Square className="w-3.5 h-3.5 fill-current text-rose-300 shrink-0" />
                    <span>{isSpeaking ? 'Stop Voice' : 'Stop'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleContinuousVoice}
                    className={`min-h-[44px] px-3 py-2 rounded-2xl border text-[13px] font-medium flex items-center justify-center gap-2 transition-colors leading-tight text-center ${
                      continuousVoiceActive
                        ? 'border-[#67DFFF]/65 bg-[#67DFFF]/20 text-[#E0F7FF]'
                        : 'border-white/14 bg-white/6 text-[#EAF0FA] hover:border-[#67DFFF]/55 hover:bg-[#67DFFF]/12'
                    }`}
                  >
                    <Radio className="w-4 h-4 text-[#67DFFF] shrink-0" />
                    <span>{continuousVoiceActive ? 'Talk On' : 'Talk'}</span>
                  </button>
                )}
              </div>

              {/* Secondary Wrapped Action Grid: Chat / Replay / Screen / Call / Minimize / Hide */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onOpenFullChat}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#D8E1F4] hover:border-[#9870FF]/45 hover:bg-[#9870FF]/12 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors leading-tight"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#C4A5FF] shrink-0" />
                  <span>Chat</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenCallMode}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#D8E1F4] hover:border-[#67DFFF]/45 hover:bg-[#67DFFF]/12 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors leading-tight"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#67DFFF] shrink-0" />
                  <span>Voice Call</span>
                </button>

                {onOpenScreenVision ? (
                  <button
                    type="button"
                    onClick={onOpenScreenVision}
                    className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#D8E1F4] hover:border-[#67DFFF]/45 hover:bg-[#67DFFF]/12 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors leading-tight"
                  >
                    <ScanEye className="w-3.5 h-3.5 text-[#67DFFF] shrink-0" />
                    <span>Screen</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!lastReplyText}
                    onClick={onReplayReply}
                    className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#D8E1F4] hover:border-[#67DFFF]/45 hover:bg-[#67DFFF]/12 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 leading-tight"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#67DFFF] shrink-0" />
                    <span>Speak</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!lastReplyText && !isSpeaking}
                  onClick={isSpeaking ? onStopSpeaking : onReplayReply}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#D8E1F4] hover:border-[#67DFFF]/45 hover:bg-[#67DFFF]/12 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 leading-tight"
                >
                  {isSpeaking ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5 text-[#67DFFF] shrink-0" />
                  )}
                  <span>{isSpeaking ? 'Mute' : 'Replay'}</span>
                </button>

                <button
                  type="button"
                  onClick={onMinimize}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#B8C2DB] hover:border-white/25 hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors leading-tight"
                >
                  <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Minimize</span>
                </button>

                <button
                  type="button"
                  onClick={onDockHide}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#B8C2DB] hover:border-rose-400/35 hover:text-rose-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors leading-tight"
                >
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Hide</span>
                </button>
              </div>

              {/* Mode-Specific Quick Links */}
              {isBusinessMode && (onOpenBusinessDashboard || onExitBusinessMode || onReturnPreviousMode) && (
                <div className="grid grid-cols-2 gap-2">
                  {onOpenBusinessDashboard && (
                    <button
                      type="button"
                      onClick={onOpenBusinessDashboard}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-400/45 bg-[#0B1220] text-amber-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:border-amber-300/80 transition-colors"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Business Hub</span>
                    </button>
                  )}
                  {(onExitBusinessMode || onReturnPreviousMode) && (
                    <button
                      type="button"
                      onClick={onExitBusinessMode ?? onReturnPreviousMode}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-[#CBD5EA] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:text-white transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Exit Business</span>
                    </button>
                  )}
                </div>
              )}

              {!isBusinessMode && isIslamicMode && (onOpenIslamicGuide || onReturnPreviousMode) && (
                <div className="grid grid-cols-2 gap-2">
                  {onOpenIslamicGuide && (
                    <button
                      type="button"
                      onClick={onOpenIslamicGuide}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-400/40 bg-emerald-950/60 text-amber-100 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:border-amber-300/70 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Islamic Guide</span>
                    </button>
                  )}
                  {onReturnPreviousMode && (
                    <button
                      type="button"
                      onClick={onReturnPreviousMode}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-[#CBD5EA] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:text-white transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Previous Mode</span>
                    </button>
                  )}
                </div>
              )}

              {platformInfo.isNativeAndroid ? (
                <button
                  type="button"
                  onClick={onToggleNativeOverlay}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#9870FF]/45 bg-[#9870FF]/18 text-[#E9D5FF] text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#9870FF]/28 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {nativeOverlayActive
                      ? 'Stop System-Wide Overlay'
                      : 'Float Above Other Android Apps'}
                  </span>
                </button>
              ) : (
                <p className="text-[11px] text-[#7D87A3] leading-snug text-center">
                  {platformInfo.modeLabel} · Tap outside or X to minimize
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
};
