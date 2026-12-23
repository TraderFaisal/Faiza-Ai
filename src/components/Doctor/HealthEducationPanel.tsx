import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search, Stethoscope } from 'lucide-react';
import { DOCTOR_MEDICAL_GLOSSARY } from '../../services/doctor/doctorMedicalIntelligence.ts';

const PREP_SETS: Array<{ title: string; questions: string[] }> = [
  {
    title: 'Before Starting a New Medicine',
    questions: [
      'What is the exact generic name and why is it prescribed?',
      'Should I take it before or after meals, and for how many days?',
      'What common side effects should I expect, and which signs need urgent care?',
      'Can it interact with my current medicines, supplements, or allergies?',
    ],
  },
  {
    title: 'Reviewing a Lab Report',
    questions: [
      'Which values are genuinely important for my age and health history?',
      'Should any abnormal marker be repeated, and what preparation is needed (fasting, hydration)?',
      'What lifestyle adjustments or follow-up timeline do you recommend?',
    ],
  },
  {
    title: 'For Persistent Symptoms',
    questions: [
      'How long should I monitor this symptom before returning?',
      'What red-flag symptoms mean I should seek immediate emergency care?',
      'Are there safe comfort measures while waiting for test results?',
    ],
  },
];

const CATEGORIES = ['All', 'Prescription Code', 'Lab Test', 'Medicine Term'] as const;

export const HealthEducationPanel: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DOCTOR_MEDICAL_GLOSSARY.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.english.toLowerCase().includes(q) ||
        entry.bangla.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handleCopySet = async (idx: number, questions: string[]) => {
    try {
      await navigator.clipboard.writeText(questions.map((q) => `- ${q}`).join('\n'));
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="space-y-4">
      {/* Bilingual Glossary */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <BookOpen className="h-5 w-5 text-teal-700 dark:text-teal-300" />
            Health Education & Bilingual Medical Glossary
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Understand common prescription codes, lab markers, and medicine terms in simple বাংলা and English.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              dir="auto"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search OD, HbA1c, CBC, generic…"
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-cyan-500 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  category === cat
                    ? 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-400/45 dark:bg-cyan-500/20 dark:text-cyan-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 dark:border-cyan-400/15 dark:bg-[#060D1A] dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((entry) => (
            <div
              key={entry.term}
              className="rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/70 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-cyan-100">{entry.term}</h3>
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {entry.category}
                </span>
              </div>
              <p dir="auto" className="text-xs leading-relaxed text-teal-900 dark:text-teal-200">
                {entry.bangla}
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{entry.english}</p>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="col-span-full py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No glossary entries match “{search}”.
            </p>
          )}
        </div>
      </div>

      {/* Consultation Preparation */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Stethoscope className="h-4 w-4 text-cyan-700 dark:text-cyan-300" />
          Doctor Visit Preparation Checklists
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PREP_SETS.map((set, idx) => (
            <div
              key={set.title}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/70 p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-cyan-100">{set.title}</h4>
                <button
                  type="button"
                  onClick={() => void handleCopySet(idx, set.questions)}
                  aria-label={`Copy ${set.title} questions`}
                  className="shrink-0 rounded-md p-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-white/10"
                >
                  {copiedIdx === idx ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {set.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
