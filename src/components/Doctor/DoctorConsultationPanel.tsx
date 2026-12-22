import React, { useEffect, useRef, useState } from 'react';
import {
  Paperclip,
  Send,
  Square,
  Trash2,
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

interface DoctorConsultationPanelProps {
  sessionId: string;
  messages: DoctorMessage[];
  language: DoctorLanguage;
  saveHistory: boolean;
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
}

const STARTER_PROMPTS = [
  'I have a mild fever and body ache since yesterday',
  'আমার গত ২ দিন ধরে মাথা ব্যথা আর ক্লান্তি লাগছে',
  'What does a slightly high cholesterol result mean?',
  'How can I prepare questions for my doctor visit?',
];

export const DoctorConsultationPanel: React.FC<DoctorConsultationPanelProps> = ({
  sessionId,
  messages,
  language,
  saveHistory,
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
}) => {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [attachment, setAttachment] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [inlineEmergency, setInlineEmergency] = useState<DoctorEmergencyAssessment | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isStreaming]);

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

    // Instant client-side emergency check so banner renders with zero latency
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
    <div className="flex flex-col rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-cyan-400/15 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">AI Health Consultation</h2>
          <p className="text-[11px] text-slate-400">
            Educational guidance in English, বাংলা, or Banglish · {saveHistory ? 'History on' : 'Private session'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setInlineEmergency(null);
            setFollowUps([]);
            setError(null);
            onNewSession();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/20 bg-[#060D1A]/80 px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200 whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5" />
          New Chat
        </button>
      </div>

      {/* Inline emergency banner */}
      {inlineEmergency?.isEmergency && (
        <div className="p-3 pb-0">
          <MedicalEmergencyBanner
            emergency={inlineEmergency}
            onDismiss={
              inlineEmergency.severity === 'CRITICAL' ? undefined : () => setInlineEmergency(null)
            }
          />
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] max-h-[460px]">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <p className="text-xs leading-relaxed text-slate-400">
              Ask about symptoms, medicines, lab reports, or how to prepare for a doctor visit. Please do not share sensitive ID numbers.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  dir="auto"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors"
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
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'border border-cyan-400/35 bg-cyan-500/20 text-cyan-50'
                      : 'border border-cyan-400/15 bg-[#060D1A]/85 text-slate-100'
                  }`}
                >
                  {msg.hasAttachment && (
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-teal-300">
                      <Paperclip className="h-3 w-3" />
                      <span>{msg.attachmentLabel || 'Attached file'}</span>
                    </div>
                  )}
                  {msg.content || (
                    <span className="text-xs text-cyan-300/80">Preparing careful guidance…</span>
                  )}
                </div>
                {!isUser && topicLabel && (
                  <span className="mt-1 px-1 text-[10px] text-slate-500">
                    {topicLabel} · Educational only
                  </span>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Follow-up suggestions */}
      {followUps.length > 0 && !isStreaming && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {followUps.map((q) => (
            <button
              key={q}
              type="button"
              dir="auto"
              onClick={() => void sendMessage(q)}
              className="rounded-lg border border-teal-400/25 bg-teal-500/10 px-2.5 py-1.5 text-xs text-teal-100 hover:bg-teal-500/20 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mx-4 mb-2 rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Pending attachment preview */}
      {attachment && (
        <div className="mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg border border-teal-400/30 bg-teal-950/35 px-3 py-1.5 text-xs text-teal-100">
          <div className="flex items-center gap-2 min-w-0">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-teal-300" />
            <span className="truncate">{attachment.fileName}</span>
            <span className="text-[11px] text-teal-300/80 whitespace-nowrap">Not stored on server</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Remove attachment"
            className="rounded p-0.5 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-cyan-400/15 bg-[#060D1A]/75 p-3">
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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-[#0B162B] text-cyan-200 hover:border-cyan-400/45 transition-colors"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <textarea
            dir="auto"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe a symptom or ask a health question…"
            className="min-h-[44px] max-h-28 flex-1 resize-none rounded-xl border border-cyan-400/20 bg-[#0B162B] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={stopStream}
              aria-label="Stop response"
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-3.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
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
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-xs font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-40 transition-colors"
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
