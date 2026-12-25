import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { PosterCategory, PosterTemplate } from '../../types/posterStudio.ts';
import { generateAiPosterLayout } from '../../services/posterStudio/posterApiClient.ts';

interface AiPosterModalProps {
  open: boolean;
  width: number;
  height: number;
  onClose: () => void;
  onGenerated: (template: PosterTemplate) => void;
}

const CATEGORIES: PosterCategory[] = [
  'Islamic',
  'Motivational',
  'Social Media',
  'Business',
  'Educational',
  'News & Awareness',
  'Minimalist',
  'Typography',
  'Cinematic',
  'Premium Editorial',
];

export const AiPosterModal: React.FC<AiPosterModalProps> = ({
  open,
  width,
  height,
  onClose,
  onGenerated,
}) => {
  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState<PosterCategory>('Islamic');
  const [language, setLanguage] = useState<'Bengali' | 'English' | 'Arabic + Bengali'>('Bengali');
  const [styleTone, setStyleTone] = useState<
    'editorial' | 'islamic-gold' | 'minimal' | 'dark-cinematic' | 'bold-marker'
  >('editorial');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 4) {
      setError('Please describe the topic or quote you want designed.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tpl = await generateAiPosterLayout({
        prompt: prompt.trim(),
        category,
        language,
        width,
        height,
        styleTone,
      });
      onGenerated(tpl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0D111C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-rose-400" />
            <h2 className="text-sm font-semibold text-white">AI Editable Poster Generator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI poster dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed">
            Describe your poster idea. FAIZA AI builds a fully editable layer layout with real
            Bengali, Arabic, or English typography and word-level highlights — never flattened text.
          </p>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-slate-200">Poster Topic / Prompt</span>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Create a respectful Bengali Islamic poster reminding youth about honesty, patience, and valuing time."
              className="w-full p-3 rounded-xl bg-[#141926] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 block text-xs text-slate-300">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PosterCategory)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#141926] border border-white/15 text-xs text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block text-xs text-slate-300">
              <span>Language</span>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as 'Bengali' | 'English' | 'Arabic + Bengali')
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#141926] border border-white/15 text-xs text-slate-100"
              >
                <option value="Bengali">Bengali</option>
                <option value="Arabic + Bengali">Arabic + Bengali</option>
                <option value="English">English</option>
              </select>
            </label>
            <label className="space-y-1 block text-xs text-slate-300">
              <span>Visual Style</span>
              <select
                value={styleTone}
                onChange={(e) =>
                  setStyleTone(
                    e.target.value as
                      | 'editorial'
                      | 'islamic-gold'
                      | 'minimal'
                      | 'dark-cinematic'
                      | 'bold-marker'
                  )
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#141926] border border-white/15 text-xs text-slate-100"
              >
                <option value="editorial">Split Editorial</option>
                <option value="islamic-gold">Islamic Arch Gold</option>
                <option value="bold-marker">Bold Marker Glow</option>
                <option value="dark-cinematic">Dark Cinematic</option>
                <option value="minimal">Clean Minimal</option>
              </select>
            </label>
          </div>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-white/15 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-10 px-5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busy ? 'Generating Layout...' : 'Generate Editable Poster'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
