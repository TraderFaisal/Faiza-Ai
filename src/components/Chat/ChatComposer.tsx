import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Globe,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Smile,
  Square,
  X,
} from 'lucide-react';
import { SAVAGE_QUICK_ACTIONS } from '../../constants/savageConfig.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { startVoiceCapture, type RecognitionSession } from '../../services/voice/speechRecognition.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import type { ChatAttachment, ChatMessage } from '../../types/faiza.ts';

interface ChatComposerProps {
  editingMessage: ChatMessage | null;
  onCancelEdit: () => void;
  draftText: string;
  setDraftText: React.Dispatch<React.SetStateAction<string>>;
}

const QUICK_EMOJIS = ['😊', '✨', '💜', '🌙', '☕', '🎯', '🚀', '🌸', '🙏', '🔥'];

export const ChatComposer: React.FC<ChatComposerProps> = ({
  editingMessage,
  onCancelEdit,
  draftText,
  setDraftText,
}) => {
  const {
    sendMessage,
    isStreaming,
    stopGeneration,
    setCallModeOpen,
    preferences,
    setJarvisState,
    setAudioLevel,
    setChatError,
    isSavageModeActive,
    setSavageExpressionOverride,
    hapticTap,
  } = useFaiza();

  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [voiceAutoSend, setVoiceAutoSend] = useState(() => {
    try {
      return localStorage.getItem('faiza_voice_auto_send') !== 'false';
    } catch {
      return true;
    }
  });
  const [showEmoji, setShowEmoji] = useState(false);
  const [isDictating, setIsDictating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<RecognitionSession | null>(null);
  const voiceAutoSendRef = useRef(voiceAutoSend);
  voiceAutoSendRef.current = voiceAutoSend;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(160, Math.max(44, el.scrollHeight))}px`;
  }, [draftText]);

  const handleSend = async () => {
    const trimmed = draftText.trim();
    if ((!trimmed && attachments.length === 0) || isStreaming) return;
    if (!preferences.quietMode) {
      faizaVoicePlayer.unlockAudio();
    }

    const currentAttachments = [...attachments];
    const editId = editingMessage?.id;

    setDraftText('');
    setAttachments([]);
    if (editId) onCancelEdit();

    await sendMessage({
      text: trimmed,
      attachments: currentAttachments,
      useWebSearch,
      editMessageId: editId,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    for (const file of files) {
      if (file.size > 6 * 1024 * 1024) {
        setChatError(`"${file.name}" exceeds the 6 MB attachment limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setAttachments((prev) => [
          ...prev.slice(0, 3),
          {
            name: file.name,
            mimeType: file.type || 'text/plain',
            data: base64,
            size: file.size,
          },
        ]);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const toggleDictation = async () => {
    const idleState = preferences.quietMode ? 'QUIET_MODE' : 'READY';
    if (!preferences.quietMode) {
      faizaVoicePlayer.unlockAudio();
    }
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      setJarvisState(idleState);
      return;
    }

    setIsDictating(true);
    setJarvisState('LISTENING');
    const baseText = draftText;

    recognitionRef.current = await startVoiceCapture({
      language: preferences.language,
      onLevel: setAudioLevel,
      onInterim: (interim) => {
        setDraftText(baseText ? `${baseText} ${interim}` : interim);
      },
      onFinal: (finalText) => {
        const combined = (baseText ? `${baseText} ${finalText}` : finalText).trim();
        if (voiceAutoSendRef.current && combined && !isStreaming) {
          const currentAttachments = [...attachments];
          const editId = editingMessage?.id;
          setDraftText('');
          setAttachments([]);
          if (editId) onCancelEdit();
          void sendMessage({
            text: combined,
            attachments: currentAttachments,
            useWebSearch,
            editMessageId: editId,
            isVoiceOrCallMode: true,
          });
        } else {
          setDraftText(combined);
        }
      },
      onError: (errMsg) => {
        setChatError(errMsg);
      },
      onEnd: () => {
        setIsDictating(false);
        setJarvisState(idleState);
      },
    });
  };

  return (
    <div className="shrink-0 keyboard-safe-composer border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#070810]/95 px-3 sm:px-6 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
      {editingMessage && (
        <div className="mb-2 flex items-center justify-between text-xs text-[#67DFFF] bg-[#67DFFF]/10 border border-[#67DFFF]/25 rounded-lg px-3 py-1.5">
          <span>Editing message — sending will regenerate from this point</span>
          <button type="button" onClick={onCancelEdit} className="hover:underline">
            Cancel
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachments.map((att, idx) => (
            <div
              key={`${att.name}-${idx}`}
              className="inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#101421] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#F4F6FF]"
            >
              <span className="truncate max-w-[160px]">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Remove attachment"
                className="text-slate-400 hover:text-rose-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {isSavageModeActive && (
        <div
          aria-label="Savage Quick Actions"
          className="mb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {SAVAGE_QUICK_ACTIONS.slice(0, 5).map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={isStreaming}
              onClick={() => {
                if (isStreaming) return;
                hapticTap(8);
                if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                setSavageExpressionOverride(act.expression);
                void sendMessage({
                  text: act.prompt,
                  companionContext: {
                    mode: 'savage',
                    mood: 'savage',
                    savageIntensity: preferences.savageIntensity ?? 4,
                    savageStyle: preferences.savageStyle ?? 'Auto',
                    savageAction: act.id,
                    savageVoicePersonality: preferences.savageVoicePersonality ?? 'Savage Queen',
                    savageComedyMemory: preferences.savageComedyMemory !== false,
                  },
                }).finally(() => {
                  if (preferences.savageAutoExpression !== false) {
                    setSavageExpressionOverride(null);
                  }
                });
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-fuchsia-500/35 bg-[#120720] hover:border-rose-400/70 hover:bg-[#1B0930] text-[11px] font-semibold text-fuchsia-100 whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors disabled:opacity-45"
            >
              <span aria-hidden="true">{act.emoji}</span>
              <span>{act.chatChipLabel}</span>
            </button>
          ))}
        </div>
      )}

      <div className="relative rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0A0D16] focus-within:border-[#67DFFF]/65 transition-colors">
        <textarea
          ref={textareaRef}
          rows={1}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder={
            isDictating
              ? 'Listening to your voice...'
              : 'Message FAIZA in English, Bangla, or Banglish...'
          }
          className="w-full resize-none bg-transparent px-4 pt-3 pb-2 text-sm sm:text-[15px] text-slate-900 dark:text-[#F4F6FF] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none max-h-40"
        />

        <div className="px-2.5 pb-2 flex items-center justify-between gap-2">
          {/* Left Controls */}
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,application/pdf,.txt,.md,.json,.csv,.ts,.tsx,.js,.py"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              title="Attach image or document"
              className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmoji((v) => !v)}
                aria-label="Insert emoji"
                title="Emoji"
                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
              >
                <Smile className="w-4 h-4" />
              </button>
              {showEmoji && (
                <div className="absolute bottom-11 left-0 z-20 p-2 rounded-xl bg-white dark:bg-[#101421] border border-slate-200 dark:border-white/15 shadow-lg flex items-center gap-1">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setDraftText((prev) => prev + em);
                        setShowEmoji(false);
                        textareaRef.current?.focus();
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-base flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setUseWebSearch((v) => !v)}
              aria-label="Toggle live web search grounding"
              title="Enable live Google Search grounding"
              className={`min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                useWebSearch
                  ? 'bg-[#67DFFF]/15 text-[#67DFFF] border border-[#67DFFF]/40'
                  : 'text-slate-500 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5 border border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>

          {/* Right Voice & Send Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setVoiceAutoSend((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('faiza_voice_auto_send', String(next));
                  } catch {
                    // ignore storage errors
                  }
                  return next;
                });
              }}
              title={
                voiceAutoSend
                  ? 'Voice Auto-Send ON: mic automatically sends & replies by voice'
                  : 'Voice Auto-Send OFF: mic puts text in box for editing'
              }
              className={`hidden sm:inline-flex items-center px-2 py-1.5 rounded-xl text-[11px] font-medium border transition-colors whitespace-nowrap ${
                voiceAutoSend
                  ? 'bg-[#67DFFF]/12 text-[#67DFFF] border-[#67DFFF]/35'
                  : 'border-transparent text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
              }`}
            >
              {voiceAutoSend ? 'Auto-Send' : 'Draft Mic'}
            </button>

            <button
              type="button"
              onClick={() => void toggleDictation()}
              aria-label={isDictating ? 'Stop dictation' : 'Voice dictation'}
              title={isDictating ? 'Stop listening' : 'Dictate message'}
              className={`min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-xl transition-colors ${
                isDictating
                  ? 'bg-[#67DFFF]/20 text-[#67DFFF] border border-[#67DFFF]/40'
                  : 'text-slate-500 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-200/60 dark:hover:bg-white/5'
              }`}
            >
              {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                setCallModeOpen(true);
              }}
              aria-label="Open live Call Mode"
              title="Live Call Mode"
              className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-xl text-[#9870FF] hover:bg-[#9870FF]/15 transition-colors"
            >
              <AudioLines className="w-4 h-4" />
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={stopGeneration}
                aria-label="Stop generation"
                className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!draftText.trim() && attachments.length === 0}
                aria-label="Send message"
                className="min-w-[44px] min-h-[44px] sm:w-9 sm:h-9 sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
