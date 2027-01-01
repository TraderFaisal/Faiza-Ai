import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, Check, Copy, Loader2, RefreshCw } from 'lucide-react';

export const EDU_CARD =
  'rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/85 dark:bg-[#0D1320]/85 backdrop-blur-md';

export const EDU_INPUT =
  'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-[#EEF4F0] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors';

export const EDU_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white dark:bg-[#22C55E] dark:hover:bg-[#4ADE80] dark:text-[#04140B] font-semibold text-sm px-4 py-2.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const EDU_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-[#E7F0EA] font-medium text-sm px-3.5 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const EDU_SELECT =
  'w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070B14] px-3 py-2.5 text-sm text-slate-900 dark:text-[#EEF4F0] focus:outline-none focus:border-emerald-500 transition-colors';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(text: string, filename: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, filename);
}

export const EduCopyButton: React.FC<{ text: string; label?: string; className?: string }> = ({
  text,
  label = 'Copy',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };
  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5 ${className}`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
};

export const EduMarkdown: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => (
  <div
    className={`prose prose-sm max-w-none dark:prose-invert prose-headings:font-display prose-headings:tracking-tight prose-p:leading-relaxed prose-code:text-emerald-700 dark:prose-code:text-emerald-300 prose-strong:text-slate-900 dark:prose-strong:text-white ${className}`}
  >
    <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
  </div>
);

export const EduErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  onReload?: () => void;
  onDismiss?: () => void;
}> = ({ message, onRetry, onReload, onDismiss }) => (
  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200">
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
      <span className="leading-snug">{message}</span>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      {onReload && (
        <button
          type="button"
          onClick={onReload}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Reload Page
        </button>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-xs font-medium text-rose-900 dark:text-rose-100 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
        >
          Dismiss
        </button>
      )}
    </div>
  </div>
);

export const EduEmptyState: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/60 dark:bg-white/[0.02]">
    <div className="w-11 h-11 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-[#4ADE80] flex items-center justify-center mb-3">
      <Icon className="w-5 h-5" />
    </div>
    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF4F0]">
      {title}
    </h3>
    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const EduSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3 animate-pulse" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-16 rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]"
      />
    ))}
  </div>
);

export const EduInlineSpinner: React.FC<{ label?: string }> = ({ label }) => (
  <span className="inline-flex items-center gap-2 text-sm text-emerald-700 dark:text-[#4ADE80]">
    <Loader2 className="w-4 h-4 animate-spin" />
    {label && <span>{label}</span>}
  </span>
);

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * Reusable Web Speech API dictation hook with Bengali (bn-BD) and English (en-US) support.
 */
export function useEduVoiceInput(langCode: 'bn-BD' | 'en-US' = 'en-US') {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggle = useCallback(
    (onTranscript: (text: string) => void) => {
      setError(null);
      if (listening) {
        try {
          recRef.current?.stop();
        } catch {
          // ignore
        }
        setListening(false);
        return;
      }
      const w = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!Ctor) {
        setError('Voice input is not supported in this browser.');
        return;
      }
      try {
        const rec = new Ctor();
        rec.lang = langCode;
        rec.continuous = false;
        rec.interimResults = false;
        rec.onresult = (ev) => {
          const idx = ev.results.length - 1;
          const txt = ev.results[idx]?.[0]?.transcript || '';
          if (txt.trim()) onTranscript(txt.trim());
        };
        rec.onerror = (ev) => {
          setError(ev.error === 'not-allowed' ? 'Microphone permission denied.' : `Voice error: ${ev.error}`);
          setListening(false);
        };
        rec.onend = () => setListening(false);
        recRef.current = rec;
        setListening(true);
        rec.start();
      } catch {
        setError('Could not start microphone.');
        setListening(false);
      }
    },
    [langCode, listening]
  );

  return { listening, supported, error, toggle };
}

export function speakText(text: string, lang: 'en-US' | 'bn-BD' = 'en-US') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis restrictions
  }
}
