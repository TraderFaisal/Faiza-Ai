import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatTime12h } from '../../utils/timeFormat.ts';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Globe,
  MessageSquarePlus,
  Pencil,
  PhoneCall,
  RotateCcw,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { getThemeColorMeta } from '../../constants/themes.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { normalizeEmotionContext } from '../../services/gemini/emotionAnalyzer.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import { getContextualFollowUps, type FollowUpMode } from '../../utils/chatFollowUps.ts';
import { filterMessagesByQuery, formatConversationMarkdown } from '../../utils/chatMarkdown.ts';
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
  themeVariant?: 'default' | 'savage';
  savageReactionLabel?: string;
  mobileUnbounded?: boolean;
}

export const ChatStream: React.FC<ChatStreamProps> = ({
  onStartEdit,
  themeVariant = 'default',
  savageReactionLabel,
  mobileUnbounded = false,
}) => {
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
    isSavageModeActive,
    preferences,
    feedbackMap,
    submitMessageFeedback,
    hapticTap,
    featureFlags,
  } = useFaiza();

  const themeMeta = getThemeColorMeta(preferences.accentColor);
  const useSavageStyle = themeVariant === 'savage' || (isSavageModeActive && !isBusinessModeActive && !isIslamicModeActive);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(messages.length);
  const wasAtBottomRef = useRef(true);
  const savedDistanceFromBottomRef = useRef(0);
  const lastClientHeightRef = useRef(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [expandedApiMsgs, setExpandedApiMsgs] = useState<Record<string, boolean>>({});
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<string>('Inaccurate');
  const [reportCustomNote, setReportCustomNote] = useState<string>('');
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const visibleMessages = useMemo(
    () => filterMessagesByQuery(messages, searchQuery),
    [messages, searchQuery]
  );

  const followUpChips = useMemo(() => {
    if (isStreaming || messages.length === 0) return [];
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== 'assistant' || !lastMsg.content.trim()) return [];
    const mode: FollowUpMode = useSavageStyle
      ? 'savage'
      : isIslamicModeActive
        ? 'islamic'
        : isBusinessModeActive
          ? 'business'
          : 'default';
    return getContextualFollowUps({
      lastAssistantText: lastMsg.content,
      mode,
      hasCodeBlock: /```[\s\S]*?```/.test(lastMsg.content),
      hasGrounding: Boolean(
        lastMsg.metadata?.groundingSources && lastMsg.metadata.groundingSources.length > 0
      ),
    });
  }, [isBusinessModeActive, isIslamicModeActive, isStreaming, messages, useSavageStyle]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    lastClientHeightRef.current = el.clientHeight;
    if (wasAtBottomRef.current) {
      el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
      savedDistanceFromBottomRef.current = 0;
    }

    const handleScroll = () => {
      // Ignore browser scroll clamping triggered by an ongoing container resize (e.g. IME open/close)
      if (Math.abs(el.clientHeight - lastClientHeightRef.current) > 2) return;
      const dist = Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight);
      savedDistanceFromBottomRef.current = dist;
      wasAtBottomRef.current = dist <= 48;
    };

    const syncScrollOnResize = () => {
      const nextHeight = el.clientHeight;
      if (nextHeight <= 0 || nextHeight === lastClientHeightRef.current) return;
      lastClientHeightRef.current = nextHeight;

      if (wasAtBottomRef.current) {
        el.scrollTop = Math.max(0, el.scrollHeight - nextHeight);
        savedDistanceFromBottomRef.current = 0;
      } else {
        el.scrollTop = Math.max(0, el.scrollHeight - nextHeight - savedDistanceFromBottomRef.current);
      }
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncScrollOnResize);
      ro.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      ro?.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const msgAdded = messages.length > prevMsgCountRef.current;
    const latestMsg = messages[messages.length - 1];
    const userJustSent = msgAdded && latestMsg?.role === 'user';
    prevMsgCountRef.current = messages.length;

    if (userJustSent || wasAtBottomRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: isStreaming ? 'auto' : 'smooth',
      });
      wasAtBottomRef.current = true;
      savedDistanceFromBottomRef.current = 0;
    }
  }, [messages, streamingText, isStreaming]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyCode = async (key: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeKey(key);
      setTimeout(() => setCopiedCodeKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const markdownComponents = useMemo(
    () => ({
      pre: ({ children }: { children?: React.ReactNode }) => {
        const childArray = React.Children.toArray(children);
        const firstChild = childArray[0];
        let codeText = '';
        let lang = 'code';
        if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(firstChild)) {
          const cls = firstChild.props.className || '';
          const match = /language-([a-zA-Z0-9_+-]+)/.exec(cls);
          if (match) lang = match[1];
          codeText = String(firstChild.props.children ?? '').replace(/\n$/, '');
        } else {
          codeText = String(children ?? '').replace(/\n$/, '');
        }
        const blockKey = `${lang}-${codeText.slice(0, 32)}-${codeText.length}`;
        const isCopied = copiedCodeKey === blockKey;

        return (
          <div className="not-prose my-2.5 rounded-xl overflow-hidden border border-slate-200 dark:border-white/12 bg-[#070A14] text-[#EAF0FA]">
            <div className="px-3 py-1.5 border-b border-white/10 bg-[#0B1020] flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[#8E9BB2] uppercase tracking-wider">{lang}</span>
              <button
                type="button"
                onClick={() => void handleCopyCode(blockKey, codeText)}
                className="inline-flex items-center gap-1 text-[#CBD5EA] hover:text-white transition-colors"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3 h-3" style={{ color: 'var(--faiza-accent)' }} />
                    <span style={{ color: 'var(--faiza-accent)' }}>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 overflow-x-auto text-[12.5px] leading-relaxed font-mono m-0">
              {children}
            </pre>
          </div>
        );
      },
      code: ({
        className,
        children,
        ...props
      }: React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }) => {
        const hasLang = Boolean(className && /language-/.test(className));
        if (hasLang) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        }
        return (
          <code
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[0.875em]"
            style={{ color: useSavageStyle ? '#F0ABFC' : 'var(--faiza-accent-text)' }}
            {...props}
          >
            {children}
          </code>
        );
      },
      a: ({
        href,
        children,
        ...props
      }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children?: React.ReactNode }) => (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
          style={{ color: useSavageStyle ? '#F0ABFC' : 'var(--faiza-accent-text)' }}
          {...props}
        >
          {children}
        </a>
      ),
    }),
    [copiedCodeKey, useSavageStyle]
  );

  const handleSpeak = async (msg: ChatMessage) => {
    if (!featureFlags.voiceAssistant) return;
    faizaVoicePlayer.unlockAudio();
    if (isSpeaking && speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
    } else {
      setSpeakingMsgId(msg.id);
      await speakText(msg.content, msg.metadata?.emotion, true, {
        responseId: msg.id,
        modeLabel: 'Chat Stream',
      });
      setSpeakingMsgId(null);
    }
  };

  const handleFeedback = async (
    msgId: string,
    rating: 'HELPFUL' | 'NOT_HELPFUL' | 'REPORT',
    reason?: string | null
  ) => {
    setSubmittingFeedbackId(msgId);
    try {
      await submitMessageFeedback(msgId, rating, reason);
      if (rating === 'REPORT') {
        setReportingMsgId(null);
        setReportCustomNote('');
      }
    } catch {
      // handled silently to keep chat fluid
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    const md = formatConversationMarkdown(messages);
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
      className={`flex-1 min-w-0 min-h-0 px-3.5 sm:px-6 py-4 space-y-5 ${
        mobileUnbounded
          ? 'overflow-x-clip overflow-y-visible lg:overflow-y-auto lg:overflow-x-clip lg:overscroll-y-contain lg:touch-pan-y lg:[-webkit-overflow-scrolling:touch]'
          : 'faiza-mobile-scroll'
      }`}
    >
      {messages.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (!next) setSearchQuery('');
                  return next;
                });
              }}
              aria-label="Search in conversation"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0D16] text-[11px] text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] transition-colors"
              style={
                searchOpen
                  ? { borderColor: 'var(--faiza-accent)', color: 'var(--faiza-accent-text)' }
                  : undefined
              }
            >
              <Search className="w-3.5 h-3.5" />
              <span>Find</span>
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0D16] text-[11px] text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export MD</span>
            </button>
            <button
              type="button"
              onClick={() => void createNewConversation()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0D16] text-[11px] text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New Thread</span>
            </button>
          </div>

          {searchOpen && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0A0E1B]">
              <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--faiza-accent-text)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages in this thread..."
                autoFocus
                className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-[#F4F6FF] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none"
              />
              {searchQuery.trim() && (
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] tabular-nums shrink-0">
                  {visibleMessages.length}/{messages.length}
                </span>
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear chat search"
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {hasMoreMessages && !searchQuery.trim() && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void loadOlderMessages()}
            className="text-xs font-medium hover:underline py-1.5 px-3"
            style={{ color: 'var(--faiza-accent-text)' }}
          >
            Load earlier messages
          </button>
        </div>
      )}

      {messages.length === 0 && !isStreaming && (
        <div
          className={`max-w-2xl mx-auto my-6 rounded-2xl border p-5 sm:p-6 space-y-4 ${
            useSavageStyle
              ? 'border-fuchsia-500/35 bg-gradient-to-br from-[#0A0513] via-[#130720] to-[#170614] shadow-[0_0_28px_rgba(217,70,239,0.16)]'
              : 'border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0B111E]/90'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.16em] uppercase ${
                  useSavageStyle ? 'text-fuchsia-300' : ''
                }`}
                style={!useSavageStyle ? { color: 'var(--faiza-accent-text)' } : undefined}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isBusinessModeActive
                    ? 'FAIZA Business Brain X'
                    : isIslamicModeActive
                      ? 'FAIZA Islamic Edition'
                      : useSavageStyle
                        ? 'FAIZA Savage Mode Active'
                        : 'FAIZA AI Ready'}
                </span>
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F4F6FF]">
                {isBusinessModeActive
                  ? 'Strategy, finance & growth analysis on command.'
                  : isIslamicModeActive
                    ? 'Authentic Quran, Hadith, Dua & daily Islamic guidance.'
                    : useSavageStyle
                      ? 'No mercy. Only smart roasts, sharp comebacks & ruthless logic.'
                      : 'Type or speak naturally in English, Bangla, or Banglish.'}
              </h3>
            </div>
            {featureFlags.voiceAssistant && (
              <button
                type="button"
                onClick={() => {
                  hapticTap(10);
                  if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                  setCallModeOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity ${
                  useSavageStyle
                    ? 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-rose-500 text-white shadow-[0_0_16px_rgba(232,121,249,0.4)]'
                    : ''
                }`}
                style={
                  !useSavageStyle
                    ? {
                        background: 'var(--faiza-accent-gradient)',
                        color: themeMeta.contrastText,
                      }
                    : undefined
                }
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>{useSavageStyle ? 'Voice Roast Call' : 'Start Voice Call'}</span>
              </button>
            )}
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
                : useSavageStyle
                  ? [
                      'Roast my daily routine and destroy my favorite excuse.',
                      'Give me a savage comeback for someone who underestimated me.',
                      'Logic-check my latest idea without any sugarcoating.',
                      'Make me laugh in Bengali or Banglish right now.',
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
                className={`p-3 rounded-xl border text-left text-xs transition-colors ${
                  useSavageStyle
                    ? 'border-fuchsia-500/25 bg-[#08040E]/90 hover:border-rose-400/60 text-fuchsia-100/90'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] hover:border-[var(--faiza-accent)] text-slate-700 dark:text-[#CBD5EA]'
                }`}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {messages.length > 0 && visibleMessages.length === 0 && (
        <div className="max-w-md mx-auto my-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-5 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900 dark:text-[#F4F6FF]">
            No messages matched &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-medium hover:underline"
            style={{ color: 'var(--faiza-accent-text)' }}
          >
            Clear search filter
          </button>
        </div>
      )}

      {visibleMessages.map((msg) => {
        const isUser = msg.role === 'user';
        const timeStr = formatTime12h(msg.createdAt, { includeZone: false });

        return (
          <div
            key={msg.id}
            className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`min-w-0 max-w-[94%] sm:max-w-[82%] rounded-xl px-4 py-3.5 text-[15.5px] sm:text-[15px] faiza-multilingual-text ${
                isUser
                  ? useSavageStyle
                    ? 'bg-[#170924] border border-fuchsia-400/30 text-[#F8F3FF]'
                    : 'bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA]'
                  : useSavageStyle
                    ? 'bg-gradient-to-br from-[#0B0514] to-[#16071E] border border-rose-400/30 text-[#F4F0FF] shadow-[0_0_20px_rgba(217,70,239,0.08)]'
                    : 'bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/12 text-slate-900 dark:text-[#EAF0FA]'
              }`}
              style={
                !isUser && !useSavageStyle
                  ? { borderColor: `${themeMeta.primaryHex}30` }
                  : undefined
              }
            >
              {/* Attachments metadata */}
              {msg.metadata?.attachments && msg.metadata.attachments.length > 0 && (
                <div
                  className="mb-2 text-xs font-mono text-slate-500"
                  style={{ color: 'var(--faiza-accent-text)' }}
                >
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
                          <Wrench
                            className="w-3 h-3 shrink-0"
                            style={{ color: 'var(--faiza-accent-text)' }}
                          />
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
                <p dir="auto" className="whitespace-pre-wrap break-words faiza-multilingual-text">
                  {msg.content}
                </p>
              ) : (
                <div dir="auto" className="prose prose-sm dark:prose-invert max-w-none faiza-chat-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {msg.content}
                  </ReactMarkdown>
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
                      <span
                        className="inline-flex items-center gap-1.5"
                        style={{ color: 'var(--faiza-accent-text)' }}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>MATCHING PUBLIC APIS ({apiCards.length})</span>
                      </span>
                      {apiCards.length > 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedApiMsgs((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="hover:underline"
                          style={{ color: 'var(--faiza-accent-text)' }}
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
                              className="px-2.5 py-1 rounded border font-medium text-[11px] whitespace-nowrap transition-colors"
                              style={{
                                borderColor: 'var(--faiza-accent)',
                                color: 'var(--faiza-accent-text)',
                              }}
                            >
                              Inspect &amp; Test
                            </button>
                            <a
                              href={api.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:underline whitespace-nowrap"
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
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--faiza-accent-text)' }}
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
              {!isUser && useSavageStyle && savageReactionLabel && (
                <span className="font-mono text-fuchsia-300/90">· {savageReactionLabel}</span>
              )}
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
                    <Check className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                {!isUser && (
                  <>
                    {featureFlags.voiceAssistant && (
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
                    )}

                    <button
                      type="button"
                      disabled={submittingFeedbackId === msg.id}
                      onClick={() => void handleFeedback(msg.id, 'HELPFUL')}
                      aria-label="Helpful response"
                      title="Helpful"
                      className={`p-1 transition-colors ${
                        feedbackMap[msg.id]?.rating === 'HELPFUL'
                          ? 'text-emerald-400'
                          : 'hover:text-emerald-400'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={submittingFeedbackId === msg.id}
                      onClick={() => void handleFeedback(msg.id, 'NOT_HELPFUL')}
                      aria-label="Not helpful response"
                      title="Not Helpful"
                      className={`p-1 transition-colors ${
                        feedbackMap[msg.id]?.rating === 'NOT_HELPFUL'
                          ? 'text-amber-400'
                          : 'hover:text-amber-400'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setReportingMsgId((prev) => (prev === msg.id ? null : msg.id));
                        setReportReason('Inaccurate');
                        setReportCustomNote('');
                      }}
                      aria-label="Report response"
                      title="Report issue"
                      className={`p-1 transition-colors ${
                        feedbackMap[msg.id]?.rating === 'REPORT' || reportingMsgId === msg.id
                          ? 'text-rose-400'
                          : 'hover:text-rose-400'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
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

            {!isUser && reportingMsgId === msg.id && (
              <div className="mt-2 w-full max-w-[92%] sm:max-w-[80%] rounded-xl border border-rose-500/35 bg-slate-50 dark:bg-[#0A0E1B] p-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-rose-400">
                    REPORT ISSUE WITH RESPONSE
                  </span>
                  <button
                    type="button"
                    onClick={() => setReportingMsgId(null)}
                    className="text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['Inaccurate', 'Incomplete', 'Harmful / Off-topic'] as const).map((reasonOpt) => (
                    <button
                      key={reasonOpt}
                      type="button"
                      onClick={() => setReportReason(reasonOpt)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                        reportReason === reasonOpt
                          ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {reasonOpt}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={reportCustomNote}
                    onChange={(e) => setReportCustomNote(e.target.value)}
                    placeholder="Optional note (what went wrong?)..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="button"
                    disabled={submittingFeedbackId === msg.id}
                    onClick={() => {
                      const combined = reportCustomNote.trim()
                        ? `${reportReason}: ${reportCustomNote.trim()}`
                        : reportReason;
                      void handleFeedback(msg.id, 'REPORT', combined);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-semibold text-[11px] hover:bg-rose-400 disabled:opacity-50 shrink-0"
                  >
                    Submit
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Live Streaming Bubble */}
      {isStreaming && (
        <div className="flex flex-col items-start">
          <div
            className={`min-w-0 max-w-[94%] sm:max-w-[82%] rounded-xl px-4 py-3.5 text-[15.5px] sm:text-[15px] faiza-multilingual-text ${
              useSavageStyle
                ? 'bg-gradient-to-br from-[#0B0514] to-[#16071E] border border-fuchsia-400/45 text-[#F4F0FF]'
                : 'bg-white dark:bg-[#0C1220] border text-slate-900 dark:text-[#EAF0FA]'
            }`}
            style={!useSavageStyle ? { borderColor: `${themeMeta.primaryHex}55` } : undefined}
          >
            {streamingText ? (
              <div dir="auto" className="prose prose-sm dark:prose-invert max-w-none faiza-chat-prose">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {streamingText}
                </ReactMarkdown>
              </div>
            ) : (
              <span
                className={`text-xs font-mono ${useSavageStyle ? 'text-fuchsia-300' : ''}`}
                style={!useSavageStyle ? { color: 'var(--faiza-accent-text)' } : undefined}
              >
                {useSavageStyle ? 'FAIZA is cooking up a roast...' : 'FAIZA is thinking...'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Contextual Smart Follow-Up Chips */}
      {followUpChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {followUpChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                hapticTap(8);
                void sendMessage({ text: chip.prompt });
              }}
              className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-[11px] font-medium transition-colors text-left ${
                useSavageStyle
                  ? 'border-fuchsia-500/35 bg-[#120720]/90 text-fuchsia-100 hover:border-rose-400/70 hover:bg-[#1C0A2D]'
                  : isIslamicModeActive
                    ? 'border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 hover:border-emerald-400'
                    : isBusinessModeActive
                      ? 'border-amber-500/35 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 hover:border-amber-400'
                      : 'border-slate-200 dark:border-white/15 bg-white/90 dark:bg-[#0D1322] text-slate-700 dark:text-[#CBD5E8] hover:border-[var(--faiza-accent)] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {chip.label}
            </button>
          ))}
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
