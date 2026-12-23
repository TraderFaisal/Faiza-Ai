import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  FileText,
  Paperclip,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import { detectMedicalEmergency } from '../../services/doctor/doctorSafety.ts';
import {
  DOCTOR_TOPICS,
  type DoctorCharacterState,
  type DoctorConsultationSession,
  type DoctorEmergencyAssessment,
  type DoctorLanguage,
  type DoctorMessage,
  type DoctorTopicId,
} from '../../types/doctor.ts';
import { MedicalEmergencyBanner } from './MedicalEmergencyBanner.tsx';

export interface DoctorDocumentContext {
  label: string;
  summary: string;
}

interface DoctorConsultationPanelProps {
  sessionId: string;
  messages: DoctorMessage[];
  language: DoctorLanguage;
  saveHistory: boolean;
  documentContext?: DoctorDocumentContext | null;
  onClearDocumentContext?: () => void;
  externalPrompt?: { id: number; text: string } | null;
  onExternalPromptConsumed?: () => void;
  onMessagesChange: (messages: DoctorMessage[]) => void;
  onSessionIdChange: (id: string) => void;
  onTopicDetected: (topic: DoctorTopicId) => void;
  onEmergencyChange: (em: DoctorEmergencyAssessment | null) => void;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onNewSession: () => void;
  onHistoryRefresh: (session?: DoctorConsultationSession) => void;
  onSpeakReply?: (text: string) => void;
  autoSpeakReplies?: boolean;
  savedScrollTop?: number;
  onScrollPositionChange?: (scrollTop: number) => void;
}

const STARTER_PROMPTS = [
  'I have a mild fever and body ache since yesterday',
  'আমার গত ২ দিন ধরে মাথা ব্যথা আর ক্লান্তি লাগছে',
  'What does a slightly high cholesterol result mean?',
  'How can I prepare questions for my doctor visit?',
];

const NEAR_BOTTOM_PX = 96;

export const DoctorConsultationPanel: React.FC<DoctorConsultationPanelProps> = ({
  sessionId,
  messages,
  language,
  saveHistory,
  documentContext,
  onClearDocumentContext,
  externalPrompt,
  onExternalPromptConsumed,
  onMessagesChange,
  onSessionIdChange,
  onTopicDetected,
  onEmergencyChange,
  onCharacterStateChange,
  onNewSession,
  onHistoryRefresh,
  onSpeakReply,
  autoSpeakReplies = false,
  savedScrollTop = 0,
  onScrollPositionChange,
}) => {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [useDocContext, setUseDocContext] = useState(true);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [attachment, setAttachment] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [inlineEmergency, setInlineEmergency] = useState<DoctorEmergencyAssessment | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const restoredScrollRef = useRef(false);

  const scrollToLatest = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isNearBottomRef.current = true;
    setShowJumpButton(false);
  }, []);

  // Restore saved scroll offset once when returning to the Consult tab
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || restoredScrollRef.current) return;
    restoredScrollRef.current = true;
    if (savedScrollTop > 0) {
      el.scrollTop = savedScrollTop;
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
      isNearBottomRef.current = distance < NEAR_BOTTOM_PX;
      setShowJumpButton(distance > NEAR_BOTTOM_PX + 60);
    } else if (messages.length > 0) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, savedScrollTop]);

  // Smart auto-scroll: ONLY follow new content when the user is already near the bottom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      setShowJumpButton(false);
    } else if (messages.length > 0) {
      setShowJumpButton(true);
    }
  }, [messages, isStreaming]);

  // Re-enable context toggle whenever a new prescription/report is attached
  useEffect(() => {
    if (documentContext?.summary) {
      setUseDocContext(true);
    }
  }, [documentContext?.label, documentContext?.summary]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < NEAR_BOTTOM_PX;
    isNearBottomRef.current = nearBottom;
    setShowJumpButton(!nearBottom && distance > NEAR_BOTTOM_PX + 40);
    onScrollPositionChange?.(el.scrollTop);
  };

  useEffect(() => {
    if (!externalPrompt?.text) return;
    void sendMessage(externalPrompt.text);
    onExternalPromptConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt?.id]);

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Attach a PDF, PNG, JPG, or WebP file only.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Attachment must be 8 MB or smaller.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setAttachment({
        fileName: file.name,
        mimeType: file.type,
        base64Data: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const stopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    onCharacterStateChange('IDLE');
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && !attachment) || isStreaming) return;

    setError(null);
    setFollowUps([]);

    // Always follow the user's own newly sent message
    isNearBottomRef.current = true;

    const instantEmergency = detectMedicalEmergency(text);
    if (instantEmergency.isEmergency) {
      setInlineEmergency(instantEmergency);
      onEmergencyChange(instantEmergency);
    }

    const userMsg: DoctorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text || `Attached ${attachment?.fileName || 'health file'} for educational review.`,
      createdAt: new Date().toISOString(),
      hasAttachment: Boolean(attachment),
      attachmentLabel: attachment?.fileName,
    };

    const assistantId = `a_${Date.now() + 1}`;
    const placeholder: DoctorMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    const priorHistory = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    const nextMessages = [...messages, userMsg, placeholder];
    onMessagesChange(nextMessages);
    setInput('');
    const currentAttachment = attachment;
    setAttachment(null);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    onCharacterStateChange(currentAttachment ? 'ANALYZING' : 'THINKING');

    let accumulated = '';
    try {
      await doctorClient.streamConsult({
        sessionId,
        message: userMsg.content,
        language,
        contextSummary:
          useDocContext && documentContext?.summary ? documentContext.summary : undefined,
        attachment: currentAttachment || undefined,
        history: priorHistory,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'meta') {
            onSessionIdChange(event.sessionId);
            onTopicDetected(event.topic);
            if (event.emergency?.isEmergency) {
              setInlineEmergency(event.emergency);
              onEmergencyChange(event.emergency);
            }
          } else if (event.type === 'delta') {
            accumulated += event.text;
            const updated = nextMessages.map((m) =>
              m.id === assistantId ? { ...m, content: accumulated } : m
            );
            onMessagesChange(updated);
          } else if (event.type === 'done') {
            setFollowUps(event.followUpQuestions || []);
            if (event.saved) {
              onHistoryRefresh();
            }
            onCharacterStateChange('SUCCESS');
            setTimeout(() => {
              onCharacterStateChange('IDLE');
            }, 1400);
            if (autoSpeakReplies && accumulated.trim() && onSpeakReply) {
              onSpeakReply(accumulated.trim());
            }
          } else if (event.type === 'error') {
            setError(event.error);
            onCharacterStateChange('ERROR');
          }
        },
      });
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Unable to complete consultation.';
        setError(msg);
        onCharacterStateChange('ERROR');
        if (!accumulated) {
          onMessagesChange([...messages, userMsg]);
        }
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div className="relative flex flex-1 min-h-0 flex-col rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 backdrop-blur-md overflow-hidden shadow-sm dark:shadow-none">
      {/* Stable header */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-cyan-400/15 bg-slate-50/80 dark:bg-[#060D1A]/60 px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            Medical Chat
          </h2>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            English, বাংলা, or Banglish · {saveHistory ? 'History saving on' : 'Private session'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setInlineEmergency(null);
            setFollowUps([]);
            setError(null);
            isNearBottomRef.current = true;
            setShowJumpButton(false);
            onNewSession();
          }}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-400/60 hover:text-cyan-800 dark:border-cyan-400/20 dark:bg-[#060D1A]/80 dark:text-slate-300 dark:hover:border-cyan-400/40 dark:hover:text-cyan-200 whitespace-nowrap transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
          New Chat
        </button>
      </div>

      {/* Inline emergency banner */}
      {inlineEmergency?.isEmergency && (
        <div className="shrink-0 p-3 pb-0">
          <MedicalEmergencyBanner
            emergency={inlineEmergency}
            onDismiss={
              inlineEmergency.severity === 'CRITICAL' ? undefined : () => setInlineEmergency(null)
            }
          />
        </div>
      )}

      {/* Optional attached document context toggle */}
      {documentContext?.summary && (
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-cyan-200/80 bg-cyan-50/75 dark:border-cyan-400/20 dark:bg-cyan-950/35 px-4 py-1.5 text-xs">
          <label className="flex min-w-0 cursor-pointer items-center gap-2 text-cyan-900 dark:text-cyan-100">
            <input
              type="checkbox"
              checked={useDocContext}
              onChange={(e) => setUseDocContext(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-cyan-600"
            />
            <FileText className="h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-300" />
            <span className="truncate">Context: {documentContext.label}</span>
          </label>
          {onClearDocumentContext && (
            <button
              type="button"
              onClick={onClearDocumentContext}
              aria-label="Remove document context"
              className="shrink-0 rounded p-1 text-cyan-700 hover:bg-cyan-200/50 dark:text-cyan-300 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Independent scrollable messages area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3"
      >
        {messages.length === 0 ? (
          <div className="space-y-4 py-3">
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 dark:border-cyan-400/20 dark:bg-[#060D1A]/75 px-4 py-3">
              <p dir="auto" className="text-sm font-medium leading-relaxed text-slate-900 dark:text-cyan-50">
                আমি Doctor FAIZA। আমি তোমাকে medical information বুঝতে, prescription পড়তে এবং health reports ব্যাখ্যা করতে সাহায্য করতে পারি।
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Educational guidance only — I am not a licensed physician and cannot diagnose or prescribe.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  dir="auto"
                  onClick={() => void sendMessage(prompt)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left text-xs font-medium text-slate-800 hover:border-cyan-400/60 hover:bg-cyan-50/70 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:bg-cyan-500/10 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const topicLabel = msg.topic
              ? DOCTOR_TOPICS.find((t) => t.id === msg.topic)?.label
              : null;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  dir="auto"
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? 'border border-cyan-600/20 bg-cyan-600 text-white dark:border-cyan-400/35 dark:bg-cyan-500/20 dark:text-cyan-50'
                      : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-cyan-400/15 dark:bg-[#060D1A]/85 dark:text-slate-100'
                  }`}
                >
                  {msg.hasAttachment && (
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] opacity-90">
                      <Paperclip className="h-3 w-3" />
                      <span>{msg.attachmentLabel || 'Attached file'}</span>
                    </div>
                  )}
                  {msg.content || (
                    <span className="text-xs text-cyan-700 dark:text-cyan-300/80">
                      Preparing careful guidance…
                    </span>
                  )}
                </div>
                {!isUser && msg.content.trim() && (
                  <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-slate-500">
                    <span>{topicLabel ? `${topicLabel} · Educational only` : 'Educational only'}</span>
                    {onSpeakReply && (
                      <button
                        type="button"
                        onClick={() => onSpeakReply(msg.content)}
                        className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:underline dark:text-cyan-300"
                      >
                        <Volume2 className="h-3 w-3" />
                        Listen
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Floating Jump to Latest button when user scrolls up */}
      {showJumpButton && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[78px] z-20 flex justify-center px-4">
          <button
            type="button"
            onClick={() => scrollToLatest('smooth')}
            className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-cyan-500/40 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-cyan-800 shadow-md hover:bg-cyan-50 dark:border-cyan-400/45 dark:bg-[#0B162B]/95 dark:text-cyan-100 dark:hover:bg-cyan-950 transition-colors"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Jump to Latest
          </button>
        </div>
      )}

      {/* Follow-up suggestions */}
      {followUps.length > 0 && !isStreaming && (
        <div className="shrink-0 flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-cyan-400/10 px-4 py-2 bg-white dark:bg-[#0B162B]/80">
          {followUps.map((q) => (
            <button
              key={q}
              type="button"
              dir="auto"
              onClick={() => void sendMessage(q)}
              className="rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-900 hover:bg-teal-100 dark:border-teal-400/25 dark:bg-teal-500/10 dark:text-teal-100 dark:hover:bg-teal-500/20 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="shrink-0 mx-4 mb-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-400/30 dark:bg-rose-950/45 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Pending attachment preview */}
      {attachment && (
        <div className="shrink-0 mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs text-teal-900 dark:border-teal-400/30 dark:bg-teal-950/35 dark:text-teal-100">
          <div className="flex items-center gap-2 min-w-0">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
            <span className="truncate">{attachment.fileName}</span>
            <span className="text-[11px] opacity-80 whitespace-nowrap">Not stored</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Remove attachment"
            className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Pinned composer with mobile safe-area inset */}
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/90 dark:border-cyan-400/15 dark:bg-[#060D1A]/85 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFilePick(e.target.files?.[0] || null);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach lab report or image"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-cyan-700 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#0B162B] dark:text-cyan-200 dark:hover:border-cyan-400/45 transition-colors"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <textarea
            dir="auto"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask in English, বাংলা, or Banglish…"
            className="min-h-[44px] max-h-28 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-cyan-500 dark:border-cyan-400/20 dark:bg-[#0B162B] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400/55"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={stopStream}
              aria-label="Stop response"
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 dark:border-rose-400/45 dark:bg-rose-500/20 dark:text-rose-100 dark:hover:bg-rose-500/30 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!input.trim() && !attachment}
              onClick={() => void sendMessage()}
              aria-label="Send health question"
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-40 dark:border-cyan-400/45 dark:bg-cyan-500/25 dark:text-cyan-50 dark:hover:bg-cyan-500/35 whitespace-nowrap transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
