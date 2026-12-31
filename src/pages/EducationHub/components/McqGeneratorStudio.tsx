import React, { useEffect, useMemo, useState } from 'react';
import { Download, ListChecks, Shuffle, Trash2 } from 'lucide-react';
import { getSubjectById, NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduClassLevel,
  EduDifficulty,
  EduExplanationLanguage,
  EduMcqQuestion,
  EduMcqSet,
} from '../../../types/eduHub.ts';
import {
  downloadBlob,
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EDU_SELECT,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
} from './eduUi.tsx';

interface McqGeneratorStudioProps {
  defaultClassLevel: EduClassLevel;
  defaultLanguage: EduExplanationLanguage;
  onDataChanged: () => void;
}

const LABELS = ['A', 'B', 'C', 'D'];

export const McqGeneratorStudio: React.FC<McqGeneratorStudioProps> = ({
  defaultClassLevel,
  defaultLanguage,
  onDataChanged,
}) => {
  const [sets, setSets] = useState<EduMcqSet[]>([]);
  const [active, setActive] = useState<EduMcqSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [classLevel, setClassLevel] = useState<EduClassLevel>(defaultClassLevel);
  const [subjectId, setSubjectId] = useState('mathematics');
  const [chapterTitle, setChapterTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<EduDifficulty>('medium');
  const [count, setCount] = useState(10);
  const [language, setLanguage] = useState<EduExplanationLanguage>(defaultLanguage);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<EduMcqQuestion[] | null>(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [exporting, setExporting] = useState(false);

  const subject = getSubjectById(subjectId);

  useEffect(() => {
    setChapterTitle(subject.chapters[0]?.title || 'General');
  }, [subject.id]);

  const loadSets = async () => {
    setLoading(true);
    try {
      const data = await eduHubClient.listMcqSets();
      setSets(data.sets);
      if (data.sets[0] && !active) setActive(data.sets[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load MCQ sets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSets();
  }, []);

  const displayedQuestions = useMemo(
    () => (active ? shuffledOrder || active.questions : []),
    [active, shuffledOrder]
  );

  const selectSet = (s: EduMcqSet) => {
    setActive(s);
    setAnswers({});
    setSubmitted(false);
    setShuffledOrder(null);
    setShowAnswerKey(false);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const { set } = await eduHubClient.generateMcqSet({
        classLevel,
        subjectId: subject.id,
        chapterTitle,
        topic: topic.trim(),
        difficulty,
        count,
        language,
      });
      setSets((prev) => [set, ...prev]);
      selectSet(set);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate MCQs right now.');
    } finally {
      setGenerating(false);
    }
  };

  const handleShuffle = () => {
    if (!active) return;
    const copy = [...active.questions];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setShuffledOrder(copy);
    setAnswers({});
    setSubmitted(false);
  };

  const handleSubmitPractice = async () => {
    if (!active) return;
    setSubmitted(true);
    try {
      const res = await eduHubClient.recordMcqAttempt(active.id, answers);
      setSets((prev) =>
        prev.map((s) =>
          s.id === active.id
            ? { ...s, bestScore: res.bestScore, lastScore: res.analysis.scorePercent, attemptsCount: res.attemptsCount }
            : s
        )
      );
      setActive((prev) =>
        prev ? { ...prev, bestScore: res.bestScore, lastScore: res.analysis.scorePercent, attemptsCount: res.attemptsCount } : null
      );
      onDataChanged();
    } catch {
      // keep UI results visible
    }
  };

  const handleExportPdf = async () => {
    if (!active) return;
    setExporting(true);
    try {
      const blob = await eduHubClient.exportMcqPdf(active.id, true);
      downloadBlob(blob, `${active.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48)}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await eduHubClient.deleteMcqSet(id);
      const next = sets.filter((s) => s.id !== id);
      setSets(next);
      if (active?.id === id) setActive(next[0] || null);
      onDataChanged();
    } catch {
      // ignore
    }
  };

  const scoreCount = active
    ? active.questions.filter((q) => answers[q.id] === q.correctIndex).length
    : 0;

  return (
    <div className="space-y-4 pb-8">
      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-start">
        <div className="space-y-4">
          <div className={`${EDU_CARD} p-4 space-y-3`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">
              Generate Chapter MCQs
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Class</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={classLevel} onChange={(e) => setClassLevel(e.target.value as EduClassLevel)}>
                  <option value="9">Class 9</option>
                  <option value="10">Class 10</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Language</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={language} onChange={(e) => setLanguage(e.target.value as EduExplanationLanguage)}>
                  <option value="bangla">বাংলা</option>
                  <option value="banglish">Banglish</option>
                  <option value="english">English</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Subject</label>
              <select className={`${EDU_SELECT} py-2 text-xs`} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {NCTB_SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.nameBn}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Chapter</label>
              <select className={`${EDU_SELECT} py-2 text-xs`} value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)}>
                {subject.chapters.map((ch) => <option key={ch.id} value={ch.title}>{ch.number}. {ch.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Topic Focus (Optional)</label>
              <input className={`${EDU_INPUT} py-2 text-xs`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Trigonometric ratios" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Difficulty</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={difficulty} onChange={(e) => setDifficulty(e.target.value as EduDifficulty)}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Questions</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[5, 10, 20, 30, 50].map((n) => <option key={n} value={n}>{n} MCQs</option>)}
                </select>
              </div>
            </div>
            <button type="button" disabled={generating} onClick={() => void handleGenerate()} className={`${EDU_BTN_PRIMARY} w-full`}>
              {generating ? 'Generating MCQs...' : `Generate ${count} MCQs`}
            </button>
          </div>

          <div className={`${EDU_CARD} p-4 space-y-2.5`}>
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Saved MCQ Sets ({sets.length})</h3>
            {loading ? <EduSkeleton rows={2} /> : sets.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No saved sets yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {sets.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                      active?.id === s.id ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <button type="button" onClick={() => selectSet(s)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0] truncate">{s.title}</p>
                      <p className="text-[11px] text-slate-500 truncate tabular-nums">
                        {s.difficulty} · {s.questionCount} Qs{s.bestScore !== null ? ` · Best ${s.bestScore}%` : ''}
                      </p>
                    </button>
                    <button type="button" onClick={() => void handleDelete(s.id)} aria-label="Delete" className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`${EDU_CARD} p-5 space-y-4`}>
          {generating ? (
            <div className="py-12 text-center"><EduInlineSpinner label="Generating curriculum-grounded MCQs and explanations..." /></div>
          ) : !active ? (
            <EduEmptyState
              icon={ListChecks}
              title="No MCQ Set Selected"
              description="Generate 5 to 50 chapter-based MCQs with answer keys and explanations, practice interactively, and export to PDF."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">{active.title}</h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {active.subjectName} · {active.difficulty} · {active.questionCount} questions
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={handleShuffle} className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}>
                    <Shuffle className="w-3.5 h-3.5" /> Shuffle
                  </button>
                  <button type="button" onClick={() => setShowAnswerKey((v) => !v)} className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}>
                    {showAnswerKey ? 'Hide Key' : 'Answer Key'}
                  </button>
                  <button type="button" disabled={exporting} onClick={() => void handleExportPdf()} className={`${EDU_BTN_PRIMARY} text-xs px-3 py-1.5`}>
                    <Download className="w-3.5 h-3.5" /> {exporting ? 'Exporting...' : 'Export PDF'}
                  </button>
                </div>
              </div>

              {submitted && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100 tabular-nums">
                      Practice Score: {scoreCount}/{active.questions.length} ({Math.round((scoreCount / Math.max(1, active.questions.length)) * 100)}%)
                    </p>
                    <p className="text-xs text-emerald-800 dark:text-emerald-200">Review the explanation beneath each question below.</p>
                  </div>
                  <button type="button" onClick={() => { setAnswers({}); setSubmitted(false); }} className={`${EDU_BTN_SECONDARY} text-xs`}>
                    Retake Set
                  </button>
                </div>
              )}

              <div className="space-y-4">
                {displayedQuestions.map((q, idx) => {
                  const chosen = answers[q.id];
                  const reveal = submitted || showAnswerKey;
                  return (
                    <div key={q.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-[#EEF6F0]">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oi) => {
                          const isSelected = chosen === oi;
                          const isCorrect = q.correctIndex === oi;
                          let cls = 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200';
                          if (reveal && isCorrect) {
                            cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 font-medium';
                          } else if (reveal && isSelected && !isCorrect) {
                            cls = 'border-rose-500 bg-rose-500/15 text-rose-900 dark:text-rose-100';
                          } else if (isSelected) {
                            cls = 'border-emerald-500 bg-emerald-500/12 text-slate-900 dark:text-white font-medium';
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={submitted}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                              className={`text-left rounded-xl border px-3 py-2.5 text-xs transition-colors cursor-pointer ${cls}`}
                            >
                              <span className="font-mono font-semibold mr-2">{LABELS[oi]}.</span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {reveal && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/[0.03] rounded-lg px-3 py-2">
                          <strong className="text-emerald-700 dark:text-[#4ADE80]">Explanation ({LABELS[q.correctIndex]}):</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submitted && (
                <div className="flex justify-end pt-2">
                  <button type="button" onClick={() => void handleSubmitPractice()} className={EDU_BTN_PRIMARY}>
                    Check My Answers ({Object.keys(answers).length}/{active.questions.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
