import React, { useEffect, useState } from 'react';
import { Check, Copy, Languages, Loader2, Play, Save } from 'lucide-react';
import {
  TRANSLATION_STYLES,
  VOICE_STUDIO_LANGUAGES,
  type VoiceStudioSegment,
  type VoiceStudioSpeaker,
  type VoiceStudioTranslatedSegment,
  type VoiceStudioTranslation,
  type VoiceStudioTranslationStyle,
} from '../../types/voiceStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

interface TranslateTabProps {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  translations: VoiceStudioTranslation[];
  translating: boolean;
  savingEdits: boolean;
  onTranslate: (targetLanguage: string, style: VoiceStudioTranslationStyle) => Promise<void>;
  onSaveTranslationEdits: (
    translationId: string,
    segments: VoiceStudioTranslatedSegment[]
  ) => Promise<void>;
  onSeek: (timeSec: number) => void;
}

const TARGET_LANGUAGES = VOICE_STUDIO_LANGUAGES.filter(
  (l) => l.code !== 'auto' && l.code !== 'bn-en'
);

export const TranslateTab: React.FC<TranslateTabProps> = ({
  segments,
  speakers,
  translations,
  translating,
  savingEdits,
  onTranslate,
  onSaveTranslationEdits,
  onSeek,
}) => {
  const [targetLang, setTargetLang] = useState('en');
  const [style, setStyle] = useState<VoiceStudioTranslationStyle>('natural');
  const [selectedLang, setSelectedLang] = useState<string>(
    translations[0]?.targetLanguage || 'en'
  );
  const [draftMap, setDraftMap] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const activeTranslation =
    translations.find((t) => t.targetLanguage === selectedLang) || translations[0] || null;
  const spMap = new Map(speakers.map((s) => [s.labelKey, s.displayName]));

  useEffect(() => {
    setDraftMap({});
  }, [activeTranslation?.id, activeTranslation?.updatedAt]);

  const handleRunTranslate = async () => {
    await onTranslate(targetLang, style);
    setSelectedLang(targetLang);
  };

  const dirtyCount = Object.keys(draftMap).length;

  const handleSaveEdits = async () => {
    if (!activeTranslation || dirtyCount === 0) return;
    const nextSegs = activeTranslation.segments.map((seg) => ({
      ...seg,
      text: draftMap[seg.segmentId] !== undefined ? draftMap[seg.segmentId] : seg.text,
    }));
    await onSaveTranslationEdits(activeTranslation.id, nextSegs);
    setDraftMap({});
  };

  const handleCopyAll = async () => {
    if (!activeTranslation) return;
    const text = activeTranslation.segments
      .map((s) => (draftMap[s.segmentId] !== undefined ? draftMap[s.segmentId] : s.text))
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (segments.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#121715] p-8 text-center">
        <p className="text-sm font-medium text-zinc-200">Transcript required before translation</p>
        <p className="text-xs text-zinc-400 mt-1">
          Complete transcription first to translate captions while keeping exact timestamps and speaker labels.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121715] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Languages className="w-4 h-4 text-emerald-400" />
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-[#0D1210] px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            aria-label="Target translation language"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-zinc-900">
                {lang.label} ({lang.nativeLabel})
              </option>
            ))}
          </select>

          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as VoiceStudioTranslationStyle)}
            className="rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            aria-label="Translation style"
          >
            {TRANSLATION_STYLES.map((st) => (
              <option key={st.id} value={st.id} className="bg-zinc-900">
                {st.label} — {st.desc}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleRunTranslate()}
            disabled={translating}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {translating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Translating...
              </>
            ) : (
              'Translate Transcript'
            )}
          </button>
        </div>

        {translations.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {translations.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedLang(t.targetLanguage)}
                className={`px-2.5 py-1 rounded-md border text-xs font-mono ${
                  activeTranslation?.targetLanguage === t.targetLanguage
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.targetLanguage.toUpperCase()} · {t.translationStyle.replace('_', ' ')}
              </button>
            ))}
            {dirtyCount > 0 && (
              <button
                type="button"
                onClick={() => void handleSaveEdits()}
                disabled={savingEdits}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {savingEdits ? 'Saving...' : `Save (${dirtyCount})`}
              </button>
            )}
            {activeTranslation && (
              <button
                type="button"
                onClick={() => void handleCopyAll()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-700 text-xs text-zinc-300 hover:text-zinc-100 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
        )}
      </div>

      {activeTranslation ? (
        <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-[#121715] overflow-hidden">
          {activeTranslation.segments.map((seg) => {
            const currentVal =
              draftMap[seg.segmentId] !== undefined ? draftMap[seg.segmentId] : seg.text;
            const isDirty = draftMap[seg.segmentId] !== undefined;
            return (
              <div key={seg.segmentId} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-500">
                    <button
                      type="button"
                      onClick={() => onSeek(seg.startSec)}
                      className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {formatClock(seg.startSec)}
                    </button>
                    <span>{spMap.get(seg.speakerKey) || seg.speakerKey}</span>
                  </div>
                  <p
                    className="text-xs leading-relaxed text-zinc-400"
                    style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    {seg.originalText}
                  </p>
                </div>
                <div className="space-y-1 md:border-l md:border-zinc-800/80 md:pl-3.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="uppercase text-emerald-400/90">
                      {activeTranslation.targetLanguage} ({activeTranslation.translationStyle.replace('_', ' ')})
                    </span>
                    {isDirty && <span className="text-amber-400">Edited</span>}
                  </div>
                  <textarea
                    value={currentVal}
                    rows={Math.max(1, Math.min(4, Math.ceil(currentVal.length / 56)))}
                    onChange={(e) =>
                      setDraftMap((prev) => ({ ...prev, [seg.segmentId]: e.target.value }))
                    }
                    className="w-full resize-none bg-transparent text-sm leading-relaxed text-zinc-100 focus:outline-none focus:bg-[#0D1210] focus:px-2 focus:py-1 focus:rounded-md"
                    style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                    aria-label={`Translated segment ${seg.segmentIndex + 1}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0D1210] p-8 text-center">
          <p className="text-xs text-zinc-400">
            Select a target language and translation style above, then click Translate Transcript.
          </p>
        </div>
      )}
    </div>
  );
};
