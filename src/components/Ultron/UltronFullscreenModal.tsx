import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Minimize2, Send, SlidersHorizontal, Square, X } from 'lucide-react';
import { ULTRON_STATE_META, resolveUltronCharacterState } from '../../constants/ultronConfig.ts';
import type { JarvisState, ScaleLevel, UltronCharacterSettings } from '../../types/faiza.ts';
import { UltronCharacter } from '../Avatar/UltronCharacter.tsx';
import { UltronSettingsPanel } from './UltronSettingsPanel.tsx';

interface UltronFullscreenModalProps {
  open: boolean;
  onClose: () => void;
  jarvisState: JarvisState;
  audioLevel: number;
  isStreaming: boolean;
  isSpeaking: boolean;
  hasError: boolean;
  successActive: boolean;
  continuousVoiceActive: boolean;
  liveUserTranscript: string;
  latestReplyText: string;
  errorText: string | null;
  animationIntensity: ScaleLevel;
  settings: UltronCharacterSettings;
  onUpdateSettings: (patch: Partial<UltronCharacterSettings>) => void;
  onResetSettings: () => void;
  onToggleMic: () => void;
  onStopAll: () => void;
  onSendMessage: (text: string) => Promise<void>;
}

export const UltronFullscreenModal: React.FC<UltronFullscreenModalProps> = ({
  open,
  onClose,
  jarvisState,
  audioLevel,
  isStreaming,
  isSpeaking,
  hasError,
  successActive,
  continuousVoiceActive,
  liveUserTranscript,
  latestReplyText,
  errorText,
  animationIntensity,
  settings,
  onUpdateSettings,
  onResetSettings,
  onToggleMic,
  onStopAll,
  onSendMessage,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, settingsOpen]);

  if (!open) return null;

  const activeState = resolveUltronCharacterState({
    jarvisState,
    isStreaming,
    isSpeaking,
    hasError,
    successActive,
  });
  const stateMeta = ULTRON_STATE_META[activeState];
  const canStop =
    isStreaming ||
    isSpeaking ||
    continuousVoiceActive ||
    jarvisState === 'LISTENING' ||
    jarvisState === 'EXECUTING' ||
    jarvisState === 'THINKING';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen Ultron Mode"
      className="fixed inset-0 z-[65] flex flex-col bg-[#060305] text-neutral-100 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-red-500/20 bg-black/60 backdrop-blur-md">
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-white truncate">
            FAIZA Ultron Mode
          </h2>
          <p className="text-[11px] text-neutral-400 truncate">
            Developed by Faisal Ahmed
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span style={{ color: stateMeta.accentHex }}>{stateMeta.label}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Character settings"
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              settingsOpen
                ? 'border-red-500 bg-red-600/20 text-red-100'
                : 'border-white/15 bg-white/[0.04] text-neutral-200 hover:border-red-500/50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit fullscreen Ultron mode"
            className="min-h-[38px] px-3 rounded-lg border border-white/15 bg-white/[0.04] hover:border-red-500/50 text-xs font-medium text-neutral-200 inline-flex items-center gap-1.5"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>

      {/* Main Content Area (Character never overlaps controls or transcript) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col justify-between px-4 sm:px-8 py-3 sm:py-5 overflow-y-auto">
          {/* Centered Character Stage */}
          <div className="flex-1 min-h-[240px] flex items-center justify-center">
            <UltronCharacter
              state={jarvisState}
              audioLevel={audioLevel}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking}
              hasError={hasError}
              successActive={successActive}
              settings={settings}
              animationIntensity={animationIntensity}
              heightCss="clamp(260px, 54dvh, 620px)"
              showStatus
              subtitle={errorText || stateMeta.description}
              onClick={onToggleMic}
            />
          </div>

          {/* Unobscured Reply / Transcript Strip */}
          {(liveUserTranscript || latestReplyText || errorText) && (
            <div className="w-full max-w-2xl mx-auto mt-3 max-h-[18dvh] overflow-y-auto rounded-xl border border-red-500/20 bg-black/65 px-4 py-2.5 space-y-1">
              {liveUserTranscript && (
                <p className="text-xs italic text-red-300/90 faiza-multilingual-text">
                  You: &ldquo;{liveUserTranscript}&rdquo;
                </p>
              )}
              {errorText ? (
                <p className="text-xs text-rose-300 faiza-multilingual-text">{errorText}</p>
              ) : (
                latestReplyText && (
                  <p className="text-xs sm:text-sm text-neutral-100 faiza-multilingual-text">
                    {latestReplyText}
                  </p>
                )
              )}
            </div>
          )}

          {/* Voice Controls + Quick Text Composer */}
          <div className="shrink-0 w-full max-w-2xl mx-auto pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-2.5">
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onToggleMic}
                className={`min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                  continuousVoiceActive
                    ? 'bg-red-600 text-white shadow-[0_0_24px_rgba(239,68,68,0.45)]'
                    : 'bg-red-600/90 hover:bg-red-500 text-white'
                }`}
              >
                {continuousVoiceActive ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    <span>Stop Mic</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>Listen</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStopAll}
                disabled={!canStop}
                className="min-h-[44px] px-4 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-35 text-xs font-medium text-neutral-100 inline-flex items-center gap-2 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current text-red-400" />
                <span>Stop</span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex items-center gap-2 rounded-xl border border-red-500/25 bg-black/75 px-3 py-1.5 focus-within:border-red-500/65"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Send a command or message to Ultron..."
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none py-1.5"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isStreaming}
                aria-label="Send message"
                className="min-w-[36px] min-h-[36px] rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-35 text-white inline-flex items-center justify-center shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Settings Side Drawer */}
        {settingsOpen && (
          <aside className="shrink-0 w-full lg:w-[340px] max-h-[55dvh] lg:max-h-full border-t lg:border-t-0 lg:border-l border-red-500/20 bg-[#0B0609] p-4 overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-end lg:hidden mb-2">
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.06] text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <UltronSettingsPanel
              settings={settings}
              onChange={onUpdateSettings}
              onReset={onResetSettings}
              onToggleFullscreen={onClose}
              fullscreenActive
            />
          </aside>
        )}
      </div>
    </div>
  );
};
