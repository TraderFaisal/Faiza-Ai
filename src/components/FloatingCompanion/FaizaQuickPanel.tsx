import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
  onOpenIslamicGuide?: () => void;
  onOpenBusinessDashboard?: () => void;
  onReturnPreviousMode?: () => void;
  onExitBusinessMode?: () => void;
  isIslamicMode?: boolean;
  isBusinessMode?: boolean;
  onToggleNativeOverlay: () => void;
  onDockHide: () => void;
}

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

  const statusMeta = getPetStatusMeta(petState, isIslamicMode, isBusinessMode);
  const greeting = getFaizaCompanionGreeting(language, isIslamicMode, isBusinessMode);
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const activeLanguage: FloatingVoiceLanguage =
    language === 'English' || language === 'Bangla' || language === 'Banglish' ? language : 'Auto';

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending || isProcessing) return;
    setSending(true);
    setDraft('');
    try {
      await onSendText(text);
    } finally {
      setSending(false);
    }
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

  const displayPrompt = liveTranscript || lastUserText || '';
  const displayReply = streamingText || lastReplyText || '';
  const showConversationArea = Boolean(
    isListening || isProcessing || isSpeaking || displayPrompt || displayReply || chatError || quietMode
  );

  return (
    <>
      {/* Long-Press Compact Quick-Action Menu */}
      <AnimatePresence>
        {quickMenuOpen && !expanded && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: openUpward ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: openUpward ? 4 : -4 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            role="menu"
            aria-label="FAIZA Quick Actions"
            className={`absolute ${horizontalAnchor} ${verticalAnchor} ${originClass} z-50 w-52 p-2 rounded-2xl border border-[#9870FF]/40 bg-[#0A0D1C]/94 backdrop-blur-xl shadow-[0_18px_48px_rgba(6,8,18,0.82),0_0_24px_rgba(152,112,255,0.24)] space-y-1`}
          >
            <div className="px-2.5 py-1 flex items-center justify-between text-[11px] text-[#A2A8BC] border-b border-white/10 mb-1">
              <span className="font-display font-medium text-[#EAF0FA]">Quick Actions</span>
              <span>{statusMeta.label}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onCloseQuickMenu();
                onToggleVoiceInput();
              }}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-[#9870FF]/20 transition-colors whitespace-nowrap"
            >
              <Mic className="w-4 h-4 text-[#C4A5FF] shrink-0" />
              <span>{isListening ? 'Stop Listening' : 'Voice Command'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseQuickMenu();
                onOpenCallMode();
              }}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-[#67DFFF]/15 transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 text-[#67DFFF] shrink-0" />
              <span>Full Voice Mode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseQuickMenu();
                onOpenFullChat();
              }}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-[#C4A5FF] shrink-0" />
              <span>Open Full Chat</span>
            </button>

            {(isSpeaking || isStreaming || isProcessing) && (
              <button
                type="button"
                onClick={() => {
                  onCloseQuickMenu();
                  onStopSpeaking();
                }}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-rose-200 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
              >
                <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Stop Speaking</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onCloseQuickMenu();
                onDockHide();
              }}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#A2A8BC] hover:bg-white/5 hover:text-[#EAF0FA] transition-colors whitespace-nowrap"
            >
              <EyeOff className="w-4 h-4 shrink-0" />
              <span>Hide Companion</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Expandable Floating Companion Interface */}
      <AnimatePresence>
        {expanded && (
          <motion.section
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.92, y: openUpward ? 10 : -10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, y: openUpward ? 8 : -8 }
            }
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            aria-label="FAIZA Floating Companion Panel"
            className={`absolute ${horizontalAnchor} ${verticalAnchor} ${originClass} z-50 w-[min(368px,calc(100vw-24px))] max-h-[calc(var(--app-height,100dvh)-88px)] overflow-y-auto overscroll-contain rounded-3xl border backdrop-blur-2xl p-4 text-[#F4F6FF] space-y-3 ${
              isBusinessMode
                ? 'border-amber-400/45 bg-[#060912]/96 shadow-[0_24px_64px_rgba(4,7,14,0.92),0_0_32px_rgba(251,191,36,0.2)]'
                : isIslamicMode
                  ? 'border-emerald-400/45 bg-[#061216]/96 shadow-[0_24px_64px_rgba(4,12,14,0.9),0_0_32px_rgba(16,185,129,0.22)]'
                  : 'border-[#9870FF]/40 bg-[#0A0E1E]/95 shadow-[0_24px_64px_rgba(4,6,16,0.88),0_0_32px_rgba(152,112,255,0.22)]'
            }`}
          >
            {/* Header & Minimize */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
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
                      ? 'w-11 h-11 rounded-full object-cover object-[50%_10%] border border-amber-400/60 bg-[#0B1220] shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                      : isIslamicMode
                        ? 'w-11 h-11 rounded-full object-cover object-[50%_10%] border border-emerald-400/50 bg-[#081322] shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                        : 'w-10 h-10 rounded-xl object-contain shrink-0 drop-shadow-[0_0_10px_rgba(152,112,255,0.5)]'
                  }
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs">
                    {isBusinessMode && <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {!isBusinessMode && isIslamicMode && (
                      <MoonStar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                    <span className="font-display font-semibold text-sm tracking-wide text-[#F4F6FF] whitespace-nowrap">
                      {isBusinessMode
                        ? 'FAIZA Business'
                        : isIslamicMode
                          ? 'FAIZA Islamic'
                          : 'FAIZA AI'}
                    </span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className={`font-medium whitespace-nowrap ${statusTextColor}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#A2A8BC] leading-snug mt-0.5">{greeting}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onMinimize}
                aria-label="Minimize companion panel"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9870FF]"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>

            {/* Language Selector (Auto / English / Bangla / Banglish) */}
            <div
              role="group"
              aria-label="Voice language preference"
              className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#070914] border border-white/10"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = activeLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeLanguage(opt.value)}
                    aria-pressed={selected}
                    className={`min-h-[36px] px-2 rounded-xl text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[#9870FF]/30 text-[#F4F6FF] shadow-sm'
                        : 'text-[#8C94AE] hover:text-[#EAF0FA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Real-Time Status, Transcript & Latest FAIZA Reply */}
            {showConversationArea && (
              <div className="pt-2.5 border-t border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-medium flex items-center gap-1.5 ${statusTextColor}`}>
                    {assistantState === 'PROCESSING' && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    )}
                    {assistantState === 'LISTENING'
                      ? singleDictationActive
                        ? 'Listening — speak now'
                        : 'Hands-free listening'
                      : assistantState === 'PROCESSING'
                        ? 'Processing with FAIZA'
                        : assistantState === 'SPEAKING'
                          ? 'FAIZA is speaking'
                          : assistantState === 'ERROR'
                            ? 'Voice notice'
                            : 'Latest exchange'}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    {(isListening || isSpeaking) && (
                      <div className="flex items-center gap-0.5 h-3" aria-hidden="true">
                        {[0.45, 0.85, 1, 0.7, 0.5].map((w, i) => (
                          <span
                            key={i}
                            className="w-1 rounded-full bg-gradient-to-t from-[#9870FF] to-[#67DFFF] transition-transform duration-75"
                            style={{
                              height: '12px',
                              transform: `scaleY(${Math.max(0.22, Math.min(1, clampedLevel * 1.3 * w + 0.12))})`,
                            }}
                          />
                        ))}
                      </div>
                    )}

                    {lastReplyText && !isSpeaking && !isProcessing && (
                      <button
                        type="button"
                        onClick={onReplayReply}
                        aria-label="Replay FAIZA reply"
                        className="min-h-[32px] px-2 rounded-lg text-[11px] font-medium text-[#67DFFF] hover:bg-[#67DFFF]/12 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3 shrink-0" />
                        <span>Replay</span>
                      </button>
                    )}
                  </div>
                </div>

                {chatError && <p className="text-rose-300 leading-snug">{chatError}</p>}

                {!chatError && displayPrompt && (
                  <p className="text-[#E9D5FF] leading-snug line-clamp-2">
                    &ldquo;{displayPrompt}&rdquo;
                  </p>
                )}

                {!chatError && displayReply && (
                  <p className="text-[#CBD5EA] leading-relaxed max-h-24 overflow-y-auto pr-1">
                    {displayReply}
                  </p>
                )}

                {quietMode && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200/90 pt-1">
                    <span>Voice output muted (Quiet Mode)</span>
                    <button
                      type="button"
                      onClick={onUnmuteVoice}
                      className="font-medium text-[#67DFFF] hover:underline whitespace-nowrap"
                    >
                      Unmute
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Text Input Form */}
            <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask FAIZA in Bangla, English, or Banglish..."
                aria-label="Ask FAIZA AI"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#070914] border border-white/12 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-[#9870FF]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending || isProcessing}
                aria-label="Send message"
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-gradient-to-r from-[#9870FF] to-[#67DFFF] text-[#070810] flex items-center justify-center disabled:opacity-45 hover:brightness-110 transition-[opacity,filter] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF]"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            {/* Primary Voice & Playback Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleVoiceInput}
                disabled={isProcessing && !isListening}
                className={`min-h-[44px] px-3 py-2 rounded-2xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60 ${
                  isListening
                    ? 'border-[#C084FC] bg-[#9870FF]/25 text-[#F4F6FF]'
                    : 'border-white/12 bg-white/5 text-[#EAF0FA] hover:border-[#9870FF]/60 hover:bg-[#9870FF]/12'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4 text-[#E9D5FF] shrink-0" />
                ) : isProcessing ? (
                  <Loader2 className="w-4 h-4 text-[#C4A5FF] animate-spin shrink-0" />
                ) : (
                  <Mic className="w-4 h-4 text-[#C4A5FF] shrink-0" />
                )}
                <span>
                  {isListening ? 'Stop Mic' : isProcessing ? 'Processing' : 'Voice Input'}
                </span>
              </button>

              {isSpeaking || isStreaming || isProcessing ? (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="min-h-[44px] px-3 py-2 rounded-2xl border border-rose-500/45 bg-rose-500/20 text-rose-100 text-xs font-medium flex items-center justify-center gap-2 hover:bg-rose-500/30 transition-colors whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current text-rose-300 shrink-0" />
                  <span>{isSpeaking ? 'Stop Speaking' : 'Stop'}</span>
                </button>
              ) : lastReplyText ? (
                <button
                  type="button"
                  onClick={onReplayReply}
                  className="min-h-[44px] px-3 py-2 rounded-2xl border border-[#67DFFF]/40 bg-[#67DFFF]/12 text-[#E0F7FF] text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#67DFFF]/22 transition-colors whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4 text-[#67DFFF] shrink-0" />
                  <span>Replay Reply</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleContinuousVoice}
                  className={`min-h-[44px] px-3 py-2 rounded-2xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    continuousVoiceActive
                      ? 'border-[#67DFFF]/60 bg-[#67DFFF]/18 text-[#67DFFF]'
                      : 'border-white/12 bg-white/5 text-[#EAF0FA] hover:border-[#67DFFF]/50'
                  }`}
                >
                  <Radio className="w-4 h-4 text-[#67DFFF] shrink-0" />
                  <span>{continuousVoiceActive ? 'Hands-Free On' : 'Hands-Free'}</span>
                </button>
              )}
            </div>

            {/* Footer Navigation & Hands-Free / Platform Scope */}
            <div className="pt-1 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={onToggleContinuousVoice}
                  className={`min-h-[40px] px-2 py-1.5 rounded-xl inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    continuousVoiceActive
                      ? 'text-[#67DFFF] bg-[#67DFFF]/12'
                      : 'text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                  <span>{continuousVoiceActive ? 'Live On' : 'Hands-Free'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenFullChat}
                  className="min-h-[40px] px-2 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#C4A5FF] shrink-0" />
                  <span>Full Chat</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenCallMode}
                  className="min-h-[40px] px-2 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#67DFFF] shrink-0" />
                  <span>Call</span>
                </button>

                <button
                  type="button"
                  onClick={onDockHide}
                  className="min-h-[40px] px-2 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Hide</span>
                </button>
              </div>

              {isBusinessMode && (onOpenBusinessDashboard || onExitBusinessMode || onReturnPreviousMode) && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {onOpenBusinessDashboard && (
                    <button
                      type="button"
                      onClick={onOpenBusinessDashboard}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-amber-400/45 bg-[#0B1220] text-amber-200 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 hover:border-amber-300/80 transition-colors whitespace-nowrap"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Business Hub</span>
                    </button>
                  )}
                  {(onExitBusinessMode || onReturnPreviousMode) && (
                    <button
                      type="button"
                      onClick={onExitBusinessMode ?? onReturnPreviousMode}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-white/15 bg-white/5 text-[#CBD5EA] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Exit Business</span>
                    </button>
                  )}
                </div>
              )}

              {!isBusinessMode && isIslamicMode && (onOpenIslamicGuide || onReturnPreviousMode) && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {onOpenIslamicGuide && (
                    <button
                      type="button"
                      onClick={onOpenIslamicGuide}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-amber-400/40 bg-emerald-950/60 text-amber-100 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 hover:border-amber-300/70 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Islamic Knowledge</span>
                    </button>
                  )}
                  {onReturnPreviousMode && (
                    <button
                      type="button"
                      onClick={onReturnPreviousMode}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-white/15 bg-white/5 text-[#CBD5EA] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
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
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#9870FF]/45 bg-[#9870FF]/15 text-[#E9D5FF] text-[11px] font-medium flex items-center justify-center gap-2 hover:bg-[#9870FF]/25 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {nativeOverlayActive
                      ? 'Stop System-Wide Overlay'
                      : 'Float Above Other Android Apps'}
                  </span>
                </button>
              ) : (
                <p className="text-[11px] text-[#6F768C] leading-snug">
                  {platformInfo.modeLabel} · {platformInfo.explanation}
                </p>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};
