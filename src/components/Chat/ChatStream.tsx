import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  MessageSquarePlus,
  Pencil,
  PhoneCall,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { normalizeEmotionContext } from '../../services/gemini/emotionAnalyzer.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import type { ChatMessage, PublicApiRecord } from '../../types/faiza.ts';

function extractPublicApisFromMessage(msg: ChatMessage): PublicApiRecord[] {
  const calls = msg.metadata?.toolCalls;
  if (!calls || calls.length === 0) return [];
  const seen = new Set<string>();
  const collected: PublicApiRecord[] = [];
  for (const tc of calls) {
    const res = tc.result;
    if (!res || typeof res !== 'object') continue;
    const candidates: unknown[] = [];
    if (Array.isArray(res.apis)) candidates.push(...res.apis);
    if (Array.isArray(res.recommendations)) candidates.push(...res.recommendations);
    if (res.api && typeof res.api === 'object') candidates.push(res.api);
    for (const item of candidates) {
      if (item && typeof item === 'object' && 'id' in item && 'name' in item && 'docsUrl' in item) {
        const rec = item as PublicApiRecord;
        if (!seen.has(rec.id)) {
          seen.add(rec.id);
          collected.push(rec);
        }
      }
    }
  }
  return collected;
}

interface ChatStreamProps {
  onStartEdit: (msg: ChatMessage) => void;
}

export const ChatStream: React.FC<ChatStreamProps> = ({ onStartEdit }) => {
  const {
    messages,
    hasMoreMessages,
    loadOlderMessages,
    streamingText,
    isStreaming,
    chatError,
    setChatError,
    sendMessage,
    deleteMessage,
    speakText,
    stopSpeaking,
    isSpeaking,
    openPublicApisHub,
    createNewConversation,
    setCallModeOpen,
    isBusinessModeActive,
    isIslamicModeActive,
    preferences,
  } = useFaiza();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [expandedApiMsgs, setExpandedApiMsgs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: isStreaming ? 'auto' : 'smooth',
    });
  }, [messages.length, streamingText, isStreaming]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timer: number | null = null;
    const onKeyboardChange = (ev: Event) => {
      const open = (ev as CustomEvent<{ open?: boolean }>).detail?.open;
      if (!open) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const el = scrollContainerRef.current;
        if (el) {
          el.scrollTop = el.scrollHeight;
        }
      }, 60);
    };
    window.addEventListener('faiza-viewport-keyboard', onKeyboardChange);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('faiza-viewport-keyboard', onKeyboardChange);
    };
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSpeak = async (msg: ChatMessage) => {
    faizaVoicePlayer.unlockAudio();
    if (isSpeaking && speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
    } else {
      setSpeakingMsgId(msg.id);
      await speakText(msg.content, msg.metadata?.emotion, true);
      setSpeakingMsgId(null);
    }
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    const md = [
      `# FAIZA Conversation (${new Date().toLocaleDateString()})`,
      '',
      ...messages.map(
        (m) =>
          `### ${m.role === 'user' ? 'You' : 'FAIZA'} (${new Date(m.createdAt).toLocaleString()})\n${m.content}\n`
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 py-4 space-y-5"
    >
      {messages.length > 0 && (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0D16] text-[11px] text-slate-600 dark:text-[#A2A8BC] hover:text-[#67DFFF] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MD</span>
          </button>
          <button
            type="button"
            onClick={() => void createNewConversation()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0D16] text-[11px] text-slate-600 dark:text-[#A2A8BC] hover:text-[#67DFFF] transition-colors"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New Thread</span>
          </button>
        </div>
      )}

      {hasMoreMessages && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void loadOlderMessages()}
            className="text-xs font-medium text-[#67DFFF] hover:underline py-1.5 px-3"
          >
            Load earlier messages
          </button>
        </div>
      )}

      {messages.length === 0 && !isStreaming && (
        <div className="max-w-2xl mx-auto my-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#0B111E]/90 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.16em] text-[#67DFFF] uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isBusinessModeActive
                    ? 'FAIZA Business Brain X'
                    : isIslamicModeActive
                      ? 'FAIZA Islamic Edition'
                      : 'FAIZA AI Ready'}
                </span>
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F4F6FF]">
                {isBusinessModeActive
                  ? 'Strategy, finance & growth analysis on command.'
                  : isIslamicModeActive
                    ? 'Authentic Quran, Hadith, Dua & daily Islamic guidance.'
                    : 'Type or speak naturally in English, Bangla, or Banglish.'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                setCallModeOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070911] text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Start Voice Call</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(isBusinessModeActive
              ? [
                  'Analyze a SaaS or e-commerce business model with break-even math.',
                  'Build a 30-day customer acquisition plan with low budget.',
                  'Find the top financial risks in my pricing and unit economics.',
                  'Draft a sharp investor or B2B partnership outreach email.',
                ]
              : isIslamicModeActive
                ? [
                    'Share an authentic morning & evening dua with transliteration.',
                    'Summarize practical lessons from Surah Al-Kahf for daily life.',
                    'Explain the Sunnah etiquette and rulings of daily prayer.',
                    'Remind me of a Quran verse about patience and gratitude.',
                  ]
                : [
                    'Summarize today’s top tech & world news with sources.',
                    'Help me write, debug, or optimize code step by step.',
                    'Plan my day, set reminders, or draft a polished Gmail.',
                    'Open YouTube music or help me practice spoken English.',
                  ]
            ).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                  void sendMessage({ text: prompt });
                }}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] hover:border-[#67DFFF]/50 text-left text-xs text-slate-700 dark:text-[#CBD5EA] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        return (
          <div
            key={msg.id}
            className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[80%] rounded-xl px-4 py-3 text-[15px] leading-relaxed ${
                isUser
                  ? 'bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA]'
                  : 'bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-[#B78CFF]/20 text-slate-900 dark:text-[#EAF0FA]'
              }`}
            >
              {/* Attachments metadata */}
              {msg.metadata?.attachments && msg.metadata.attachments.length > 0 && (
                <div className="mb-2 text-xs font-mono text-slate-500 dark:text-[#77DDF7]">
                  Attached: {msg.metadata.attachments.map((a) => a.name).join(' · ')}
                </div>
              )}

              {/* Executed real tools summary */}
              {msg.metadata?.toolCalls && msg.metadata.toolCalls.length > 0 && (
                <div className="mb-2.5 space-y-1 text-xs text-slate-500 dark:text-[#8E9BB2] border-b border-slate-200 dark:border-white/10 pb-2">
                  {msg.metadata.toolCalls.map((tc, idx) => {
                    const phase = tc.phase || (tc.result?.success === true ? 'COMPLETED' : 'FAILED');
                    const argHint =
                      (typeof tc.args?.query === 'string' && tc.args.query) ||
                      (typeof tc.args?.city === 'string' && tc.args.city) ||
                      (typeof tc.args?.url === 'string' && tc.args.url) ||
                      (typeof tc.args?.title === 'string' && tc.args.title) ||
                      (typeof tc.args?.expression === 'string' && tc.args.expression) ||
                      '';
                    return (
                      <div key={idx} className="flex items-center justify-between gap-3 font-mono">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Wrench className="w-3 h-3 text-[#77DDF7] shrink-0" />
                          <span className="truncate">
                            {tc.name}
                            {argHint ? ` (${argHint})` : ''}
                          </span>
                        </span>
                        <span
                          className={`text-[10px] shrink-0 ${
                            phase === 'COMPLETED' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {phase}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {isUser ? (
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
              ) : (
                <div className="prose prose-sm dark:prose-invert max-w-none prose-pre:bg-[#070911] prose-pre:border prose-pre:border-white/10 prose-pre:rounded-lg prose-code:text-[#77DDF7] prose-a:text-[#77DDF7]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                </div>
              )}

              {/* Compact Public APIs cards returned by toolCalls */}
              {!isUser && (() => {
                const apiCards = extractPublicApisFromMessage(msg);
                if (apiCards.length === 0) return null;
                const isExpanded = Boolean(expandedApiMsgs[msg.id]);
                const visibleCards = isExpanded ? apiCards : apiCards.slice(0, 3);
                return (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                      <span className="inline-flex items-center gap-1.5 text-[#77DDF7]">
                        <Globe className="w-3.5 h-3.5" />
                        <span>MATCHING PUBLIC APIS ({apiCards.length})</span>
                      </span>
                      {apiCards.length > 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedApiMsgs((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="text-[#77DDF7] hover:underline"
                        >
                          {isExpanded ? 'Show fewer' : `Show all ${apiCards.length}`}
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {visibleCards.map((api) => (
                        <div
                          key={api.id}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#070A14] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{api.name}</p>
                            <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums truncate">
                              {api.category} · Auth: {api.auth} · {api.https ? 'HTTPS' : 'HTTP'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openPublicApisHub({ apiId: api.id })}
                              className="px-2.5 py-1 rounded border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] font-medium text-[11px] whitespace-nowrap"
                            >
                              Inspect &amp; Test
                            </button>
                            <a
                              href={api.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:text-[#77DDF7] whitespace-nowrap"
                            >
                              <span>Docs</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Grounding sources */}
              {msg.metadata?.groundingSources && msg.metadata.groundingSources.length > 0 && (
                <div className="mt-3 pt-2 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-3 text-xs">
                  {msg.metadata.groundingSources
                    .filter((src) => /^https?:\/\//i.test(src.uri))
                    .slice(0, 5)
                    .map((src, idx) => (
                      <a
                        key={idx}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#77DDF7] hover:underline"
                      >
                        <span className="truncate max-w-[180px]">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                </div>
              )}
            </div>

            {/* Metadata + Message Actions */}
            <div className="mt-1.5 px-1 flex items-center gap-3 text-[11px] text-slate-400 dark:text-[#8E9BB2]">
              <span className="font-mono">{timeStr}</span>
              {!isUser &&
                msg.metadata?.emotion &&
                normalizeEmotionContext(msg.metadata.emotion.emotion) !== 'NEUTRAL' && (
                  <span className="font-mono text-[#F0A8D5]/90">
                    · {normalizeEmotionContext(msg.metadata.emotion.emotion)}
                    {msg.metadata.emotion.intensityLabel
                      ? ` (${msg.metadata.emotion.intensityLabel})`
                      : ''}
                  </span>
                )}

              <div className="flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => void handleCopy(msg.id, msg.content)}
                  aria-label="Copy message"
                  className="p-1 hover:text-slate-900 dark:hover:text-[#EAF0FA]"
                >
                  {copiedId === msg.id ? (
                    <Check className="w-3.5 h-3.5 text-[#77DDF7]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                {!isUser && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(msg)}
                      aria-label={isSpeaking && speakingMsgId === msg.id ? 'Stop voice' : 'Listen to FAIZA'}
                      className="p-1 hover:text-[#F0A8D5]"
                    >
                      {isSpeaking && speakingMsgId === msg.id ? (
                        <VolumeX className="w-3.5 h-3.5 text-[#F0A8D5]" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void sendMessage({ text: '', regenerateFromMessageId: msg.id })
                      }
                      aria-label="Regenerate response"
                      className="p-1 hover:text-[#B78CFF]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {isUser && (
                  <button
                    type="button"
                    onClick={() => onStartEdit(msg)}
                    aria-label="Edit and resend"
                    className="p-1 hover:text-[#77DDF7]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void deleteMessage(msg.id)}
                  aria-label="Delete message"
                  className="p-1 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* Live Streaming Bubble */}
      {isStreaming && (
        <div className="flex flex-col items-start">
          <div className="max-w-[92%] sm:max-w-[80%] rounded-xl px-4 py-3 text-[15px] leading-relaxed bg-white dark:bg-[#0C1220] border border-[#B78CFF]/35 text-slate-900 dark:text-[#EAF0FA]">
            {streamingText ? (
              <div className="prose prose-sm dark:prose-invert max-w-none prose-pre:bg-[#070911] prose-pre:border prose-pre:border-white/10 prose-code:text-[#77DDF7]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingText}</ReactMarkdown>
              </div>
            ) : (
              <span className="text-xs font-mono text-[#B78CFF]">FAIZA is thinking...</span>
            )}
          </div>
        </div>
      )}

      {/* Honest Error Notice */}
      {chatError && (
        <div className="rounded-xl p-3.5 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-3">
          <span>{chatError}</span>
          <button
            type="button"
            onClick={() => setChatError(null)}
            className="text-rose-200 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
};
