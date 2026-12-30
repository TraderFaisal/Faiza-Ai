import React, { useState } from 'react';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { CAPTION_CATEGORIES, CAPTION_CATEGORY_MAP } from '../../data/captionLibrary/categoriesMeta.ts';
import { generateAiCaptions } from '../../services/captionStudio/captionApiClient.ts';
import type {
  AiGeneratedCaption,
  CaptionCategoryId,
  CaptionLanguage,
  CaptionLength,
  CaptionMood,
  CaptionStudioTarget,
  CaptionStyle,
} from '../../types/captionStudio.ts';
import { CaptionCard, type CaptionCardItem } from './CaptionCard.tsx';

const LANGUAGES: CaptionLanguage[] = ['Bangla', 'English', 'Banglish'];
const LENGTHS: CaptionLength[] = ['Short', 'Medium', 'Long'];
const STYLES: CaptionStyle[] = [
  'Classy',
  'Emotional',
  'Aesthetic',
  'Deep',
  'Funny',
  'Warm',
  'Playful',
  'Inspired',
];
const MOODS: CaptionMood[] = [
  'Romantic',
  'Playful',
  'Peaceful',
  'Emotional',
  'Bold',
  'Warm',
  'Reflective',
  'Inspired',
  'Confident',
  'Wanderlust',
  'Celebratory',
  'Aesthetic',
  'Informative',
  'Funny',
  'Classy',
];

const QUICK_TOPICS = [
  'বৃষ্টির দিনে নীরব ভালোবাসা',
  'Early morning discipline and peace',
  'Raat-er adda ar purono bondhu',
  'Sabr during uncertain times',
  'Breaking news verified update lead',
];

interface AiCaptionGeneratorPanelProps {
  copiedId: string | null;
  onCopy: (item: CaptionCardItem) => void;
  onShare: (item: CaptionCardItem) => void;
  onSendToStudio: (item: CaptionCardItem, target: CaptionStudioTarget) => void;
}

export const AiCaptionGeneratorPanel: React.FC<AiCaptionGeneratorPanelProps> = ({
  copiedId,
  onCopy,
  onShare,
  onSendToStudio,
}) => {
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState<CaptionCategoryId>('romantic-love');
  const [language, setLanguage] = useState<CaptionLanguage>('Bangla');
  const [mood, setMood] = useState<CaptionMood>('Emotional');
  const [length, setLength] = useState<CaptionLength>('Medium');
  const [style, setStyle] = useState<CaptionStyle>('Deep');

  const [results, setResults] = useState<AiGeneratedCaption[]>([]);
  const [historyTexts, setHistoryTexts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);

  const runGeneration = async (isRegenerate = false) => {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError('Enter a topic, feeling, or scene to generate captions.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await generateAiCaptions({
        topic: cleanTopic,
        category,
        language,
        mood,
        length,
        style,
        excludeTexts: isRegenerate ? historyTexts.slice(-20) : [],
      });
      setResults(res.captions);
      setProviderUsed(`${res.provider} · ${res.model}`);
      setHistoryTexts((prev) =>
        isRegenerate
          ? [...prev, ...res.captions.map((c) => c.text)].slice(-25)
          : res.captions.map((c) => c.text)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate captions right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-yellow-300/20 bg-[#0C1220]/95 p-4 sm:p-6 space-y-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F7FD]">
              Generate 5 custom captions
            </h2>
            <p className="text-xs sm:text-sm text-[#8E9BB2] mt-0.5">
              Describe a mood, scene, or message. Generates 5 distinct lines with automatic failover across configured providers.
            </p>
          </div>
          {providerUsed && (
            <span className="text-[11px] font-mono text-[#7C89A0] whitespace-nowrap">
              {providerUsed}
            </span>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="ai-caption-topic"
            className="block text-xs font-medium text-[#B6C2D9]"
          >
            Topic or situation
          </label>
          <textarea
            id="ai-caption-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={240}
            rows={2}
            placeholder="Example: বৃষ্টির সন্ধ্যায় জানালার পাশে বসে পুরোনো স্মৃতি মনে পড়া"
            className="w-full rounded-xl border border-white/10 bg-[#070A12] px-3.5 py-2.5 text-sm text-[#F1F5FD] placeholder:text-[#66738A] focus:outline-none focus:border-yellow-300/50 resize-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setTopic(sample)}
                className="px-2.5 py-1 rounded-lg text-[11px] text-[#9FAAC0] bg-white/[0.04] border border-white/5 hover:border-yellow-300/35 hover:text-white transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B6C2D9]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CaptionCategoryId)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD] focus:outline-none focus:border-yellow-300/50"
            >
              {CAPTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B6C2D9]">Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as CaptionLanguage)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD] focus:outline-none focus:border-yellow-300/50"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B6C2D9]">Mood</span>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as CaptionMood)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD] focus:outline-none focus:border-yellow-300/50"
            >
              {MOODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B6C2D9]">Length</span>
            <select
              value={length}
              onChange={(e) => setLength(e.target.value as CaptionLength)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD] focus:outline-none focus:border-yellow-300/50"
            >
              {LENGTHS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B6C2D9]">Style</span>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as CaptionStyle)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD] focus:outline-none focus:border-yellow-300/50"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void runGeneration(false)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold faiza-plan-gold-ribbon disabled:opacity-60 transition-opacity"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Writing...' : 'Generate 5 Captions'}</span>
          </button>

          {results.length > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void runGeneration(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium border border-white/15 bg-white/[0.04] text-[#E2E8F5] hover:bg-white/[0.08] disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Regenerate Fresh Set</span>
            </button>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#E8EEF9]">
              Freshly written ({results.length})
            </h3>
            <span className="text-xs text-[#7C89A0]">
              Ready to copy or send to studios
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map((item) => (
              <CaptionCard
                key={item.id}
                item={item}
                accentHex={CAPTION_CATEGORY_MAP[item.category]?.accentHex}
                showFavorite={false}
                copiedId={copiedId}
                onCopy={onCopy}
                onShare={onShare}
                onSendToStudio={onSendToStudio}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
