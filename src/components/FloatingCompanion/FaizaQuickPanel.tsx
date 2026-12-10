import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  EyeOff,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneCall,
  Radio,
  Send,
  Square,
  VolumeX,
} from 'lucide-react';
import {
  FAIZA_MASCOT_ASSET_PATH,
  getFaizaCompanionGreeting,
  getPetStatusMeta,
  type PetAnimationState,
  type PetSnapSide,
  type PlatformFloatingCapability,
} from './FaizaFloatingController.ts';

interface FaizaQuickPanelProps {
  expanded: boolean;
  quickMenuOpen: boolean;
  side: PetSnapSide;
  openUpward: boolean;
  petState: PetAnimationState;
  audioLevel: number;
  isListening: boolean;
  isSpeaking: boolean;
  isStreaming: boolean;
  continuousVoiceActive: boolean;
  singleDictationActive: boolean;
  liveTranscript: string;
  streamingText: string;
  chatError: string | null;
  language?: string;
  platformInfo: PlatformFloatingCapability;
  nativeOverlayActive: boolean;
  reducedMotion: boolean;
  onMinimize: () => void;
  onCloseQuickMenu: () => void;
  onToggleVoiceInput: () => void;
  onToggleContinuousVoice: () => void;
  onStopSpeaking: () => void;
  onSendText: (text: string) => Promise<void>;
  onOpenFullChat: () => void;
  onOpenCallMode: () => void;
  onToggleNativeOverlay: () => void;
  onDockHide: () => void;
}

export const FaizaQuickPanel: React.FC<FaizaQuickPanelProps> = ({
  expanded,
  quickMenuOpen,
  side,
  openUpward,
  petState,
  audioLevel,
  isListening,
  isSpeaking,
  isStreaming,
  continuousVoiceActive,
  singleDictationActive,
  liveTranscript,
  streamingText,
  chatError,
  language,
  platformInfo,
  nativeOverlayActive,
  reducedMotion,
  onMinimize,
  onCloseQuickMenu,
  onToggleVoiceInput,
  onToggleContinuousVoice,
  onStopSpeaking,
  onSendText,
  onOpenFullChat,
  onOpenCallMode,
  onToggleNativeOverlay,
  onDockHide,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const statusMeta = getPetStatusMeta(petState);
  const greeting = getFaizaCompanionGreeting(language);
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));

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
    if (!text || sending) return;
    setSending(true);
    setDraft('');
    try {
      await onSendText(text);
    } finally {
      setSending(false);
    }
  };

  const statusTextColor =
    petState === 'ERROR'
      ? 'text-rose-300'
      : petState === 'SUCCESS'
        ? 'text-emerald-300'
        : petState === 'SPEAKING'
          ? 'text-[#67DFFF]'
          : petState === 'LISTENING'
            ? 'text-[#D8B4FE]'
            : petState === 'THINKING'
              ? 'text-[#C4A5FF]'
              : 'text-[#A2A8BC]';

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
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-[#9870FF]/20 transition-colors whitespace-nowrap"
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
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-[#67DFFF]/15 transition-colors whitespace-nowrap"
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
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#EAF0FA] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-[#C4A5FF] shrink-0" />
              <span>Open Full Chat</span>
            </button>

            {(isSpeaking || isStreaming) && (
              <button
                type="button"
                onClick={() => {
                  onCloseQuickMenu();
                  onStopSpeaking();
                }}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-rose-200 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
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
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs text-[#A2A8BC] hover:bg-white/5 hover:text-[#EAF0FA] transition-colors whitespace-nowrap"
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
            className={`absolute ${horizontalAnchor} ${verticalAnchor} ${originClass} z-50 w-[min(352px,calc(100vw-24px))] rounded-3xl border border-[#9870FF]/40 bg-[#0A0E1E]/94 backdrop-blur-2xl shadow-[0_24px_64px_rgba(4,6,16,0.85),0_0_32px_rgba(152,112,255,0.22)] p-4 text-[#F4F6FF] space-y-3`}
          >
            {/* Header & Minimize */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={FAIZA_MASCOT_ASSET_PATH}
                  alt="FAIZA Mascot"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-contain shrink-0 drop-shadow-[0_0_10px_rgba(152,112,255,0.5)]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-display font-semibold text-sm tracking-wide text-[#F4F6FF] whitespace-nowrap">
                      FAIZA AI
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
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9870FF]"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>

            {/* Real-Time Voice / Speaking / Error Status Strip */}
            {(isListening || isSpeaking || isStreaming || liveTranscript || streamingText || chatError) && (
              <div className="p-2.5 rounded-2xl bg-[#11162B]/90 border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={statusTextColor}>
                    {isListening
                      ? singleDictationActive
                        ? 'Listening to your voice'
                        : 'Hands-free mic active'
                      : isSpeaking
                        ? 'FAIZA is speaking'
                        : isStreaming
                          ? 'FAIZA is thinking'
                          : chatError
                            ? 'Notice'
                            : statusMeta.label}
                  </span>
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
                </div>

                {chatError && <p className="text-rose-300 leading-snug">{chatError}</p>}
                {!chatError && liveTranscript && (
                  <p className="text-[#E9D5FF] leading-snug line-clamp-2">&ldquo;{liveTranscript}&rdquo;</p>
                )}
                {!chatError && streamingText && (
                  <p className="text-[#CBD5EA] leading-snug line-clamp-3">{streamingText}</p>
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
                disabled={!draft.trim() || sending}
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
                className={`min-h-[44px] px-3 py-2 rounded-2xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  isListening
                    ? 'border-[#C084FC] bg-[#9870FF]/25 text-[#F4F6FF]'
                    : 'border-white/12 bg-white/5 text-[#EAF0FA] hover:border-[#9870FF]/60 hover:bg-[#9870FF]/12'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4 text-[#E9D5FF] shrink-0" />
                ) : (
                  <Mic className="w-4 h-4 text-[#C4A5FF] shrink-0" />
                )}
                <span>{isListening ? 'Stop Mic' : 'Voice Input'}</span>
              </button>

              {isSpeaking || isStreaming ? (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="min-h-[44px] px-3 py-2 rounded-2xl border border-rose-500/45 bg-rose-500/20 text-rose-100 text-xs font-medium flex items-center justify-center gap-2 hover:bg-rose-500/30 transition-colors whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current text-rose-300 shrink-0" />
                  <span>Stop Speaking</span>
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

            {/* Footer Actions & Honest Platform Floating Scope */}
            <div className="pt-1 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={onOpenFullChat}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#C4A5FF]" />
                  <span>Full Chat</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenCallMode}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#67DFFF]" />
                  <span>Call Mode</span>
                </button>

                <button
                  type="button"
                  onClick={onDockHide}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-[#A2A8BC] hover:text-[#F4F6FF] hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Hide</span>
                </button>
              </div>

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
