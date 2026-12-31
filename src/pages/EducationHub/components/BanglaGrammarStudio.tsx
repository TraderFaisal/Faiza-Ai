import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  Languages,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduBanglaCheckResult,
  EduBanglaMode,
} from '../../../types/eduHub.ts';
import {
  downloadTextFile,
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EduCopyButton,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
} from './eduUi.tsx';

interface BanglaGrammarStudioProps {
  onDataChanged: () => void;
}

const BANGLA_MODES: Array<{ id: EduBanglaMode; label: string; hint: string }> = [
  { id: 'spelling_grammar', label: 'বানান ও ব্যাকরণ', hint: 'প্রমিত বাংলা বানান ও ব্যাকরণ সংশোধন' },
  { id: 'sentence_polish', label: 'বাক্য গঠন', hint: 'অস্বচ্ছ বা ভাঙা বাক্যকে প্রাঞ্জল করা' },
  { id: 'punctuation', label: 'বিরামচিহ্ন', hint: 'দাঁড়ি, কমা, সেমিকোলন ও প্রশ্নবোধক চিহ্ন' },
  { id: 'sadhu_to_chalit', label: 'সাধু → চলিত', hint: 'সাধু রীতির অনুচ্ছেদ চলিত রীতিতে রূপান্তর' },
  { id: 'chalit_to_sadhu', label: 'চলিত → সাধু', hint: 'চলিত রীতির অনুচ্ছেদ সাধু রীতিতে রূপান্তর' },
  { id: 'essay_improve', label: 'রচনা মানোন্নয়ন', hint: 'বোর্ড পরীক্ষার উপযোগী রচনা শৈলী' },
  { id: 'paragraph', label: 'অনুচ্ছেদ', hint: 'সংক্ষিপ্ত, গুছানো ও অর্থবহ অনুচ্ছেদ তৈরি' },
  { id: 'formal', label: 'প্রাতিষ্ঠানিক (Formal)', hint: 'দরখাস্ত, প্রতিবেদন ও অফিসিয়াল ভাষা' },
  { id: 'informal', label: 'ঘরোয়া (Informal)', hint: 'বন্ধু বা পরিবারের কাছে স্বাভাবিক ভাষা' },
];

export const BanglaGrammarStudio: React.FC<BanglaGrammarStudioProps> = ({
  onDataChanged,
}) => {
  const [checks, setChecks] = useState<EduBanglaCheckResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<EduBanglaMode>('spelling_grammar');
  const [text, setText] = useState('');

  const activeResult = checks.find((c) => c.id === selectedId) || checks[0] || null;

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eduHubClient.listBanglaHistory();
      setChecks(res.checks);
      if (res.checks.length > 0 && !selectedId) {
        setSelectedId(res.checks[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Bangla grammar history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setChecking(true);
    setError(null);
    try {
      const res = await eduHubClient.checkBangla({
        text: text.trim(),
        mode,
      });
      setChecks((prev) => [res.result, ...prev]);
      setSelectedId(res.result.id);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check Bangla text.');
    } finally {
      setChecking(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await eduHubClient.deleteBanglaCheck(id);
      setChecks((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (selectedId === id) setSelectedId(next[0]?.id || null);
        return next;
      });
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete entry.');
    }
  };

  const modeLabel = (id: EduBanglaMode) =>
    BANGLA_MODES.find((m) => m.id === id)?.label || id;

  return (
    <div className="space-y-5 pb-8">
      <section className={`${EDU_CARD} p-5 space-y-4`}>
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] flex items-center gap-2">
            <Languages className="w-5 h-5 text-emerald-600 dark:text-[#4ADE80]" />
            AI Bangla Grammar Checker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            বানান, ব্যাকরণ, বাক্য গঠন, বিরামচিহ্ন, সাধু-চলিত রূপান্তর ও রচনা মানোন্নয়ন — মূল লেখা অক্ষুণ্ণ রেখে পাশাপাশি তুলনাসহ।
          </p>
        </div>

        {/* Mode Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {BANGLA_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`text-left rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                    : 'border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 text-slate-700 dark:text-slate-200 hover:border-emerald-500/40'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <textarea
            rows={5}
            className={`${EDU_INPUT} resize-y`}
            placeholder={
              BANGLA_MODES.find((m) => m.id === mode)?.hint || 'এখানে আপনার বাংলা লেখা পেস্ট করুন...'
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {text.trim().length} characters
            </span>
            <button
              type="submit"
              disabled={checking || !text.trim()}
              className={EDU_BTN_PRIMARY}
            >
              {checking ? (
                <EduInlineSpinner label="বিশ্লেষণ চলছে..." />
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>যাচাই ও সংশোধন করুন</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <EduSkeleton rows={3} />
      ) : !activeResult ? (
        <EduEmptyState
          icon={Languages}
          title="এখনও কোনো বাংলা লেখা যাচাই করা হয়নি"
          description="উপরে আপনার বাংলা অনুচ্ছেদ, রচনা বা বাক্য লিখে মোড নির্বাচন করুন। মূল লেখা অক্ষুণ্ণ রেখে প্রতিটি সংশোধনের ব্যাকরণিক ব্যাখ্যা দেখানো হবে।"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Original vs Corrected Workspace */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            <section className={`${EDU_CARD} p-5 space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF4F0]">
                    {modeLabel(activeResult.mode)}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    রীতি: {activeResult.styleRegister || 'প্রমিত চলিত'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <EduCopyButton text={activeResult.correctedText} label="Copy Corrected" />
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `--- মূল লেখা ---\n${activeResult.originalText}\n\n--- সংশোধিত লেখা ---\n${activeResult.correctedText}\n`,
                        `bangla_${activeResult.mode}.txt`
                      )
                    }
                    className={EDU_BTN_SECONDARY + ' text-xs px-3 py-1.5'}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>TXT</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    মূল লেখা (অপরিবর্তিত)
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {activeResult.originalText}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-500/[0.06] p-4 space-y-2">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-[#4ADE80]">
                    সংশোধিত লেখা
                  </p>
                  <p className="text-sm text-slate-900 dark:text-[#EEF4F0] whitespace-pre-wrap leading-relaxed">
                    {activeResult.correctedText}
                  </p>
                </div>
              </div>

              {activeResult.summaryNote && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                  <strong>সারাংশ:</strong> {activeResult.summaryNote}
                </p>
              )}

              {activeResult.changes.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
                    পরিবর্তন ও ব্যাকরণিক নিয়ম ({activeResult.changes.length})
                  </h4>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {activeResult.changes.map((chg, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3 space-y-1 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="line-through text-rose-600 dark:text-rose-400">
                            {chg.original}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-emerald-700 dark:text-[#4ADE80]">
                            {chg.corrected}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {chg.rule}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* History Sidebar */}
          <aside className={`${EDU_CARD} p-4 lg:col-span-4 space-y-2.5 h-fit`}>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0] px-1">
              সাম্প্রতিক যাচাই ({checks.length})
            </h3>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {checks.map((item) => {
                const isActive = item.id === activeResult.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-500/10'
                        : 'border-slate-200/70 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-[11px] font-medium text-emerald-700 dark:text-[#4ADE80]">
                          {modeLabel(item.mode)}
                        </p>
                        <p className="text-xs text-slate-800 dark:text-slate-200 line-clamp-2 mt-0.5">
                          {item.originalText}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete check"
                        onClick={() => void handleDelete(item.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
