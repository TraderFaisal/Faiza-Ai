import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Clock,
  Download,
  Flag,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduClassLevel,
  EduDifficulty,
  EduExamRecord,
  EduExamType,
  EduExplanationLanguage,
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
  EduMarkdown,
  EduSkeleton,
} from './eduUi.tsx';

interface ExamSimulatorStudioProps {
  defaultClassLevel: EduClassLevel;
  defaultLanguage: EduExplanationLanguage;
  initialExamId?: string;
  onDataChanged: () => void;
}

const LABELS = ['A', 'B', 'C', 'D'];

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const ExamSimulatorStudio: React.FC<ExamSimulatorStudioProps> = ({
  defaultClassLevel,
  defaultLanguage,
  initialExamId,
  onDataChanged,
}) => {
  const [exams, setExams] = useState<EduExamRecord[]>([]);
  const [active, setActive] = useState<EduExamRecord | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [examType, setExamType] = useState<EduExamType>('ssc_mock');
  const [classLevel, setClassLevel] = useState<EduClassLevel>(defaultClassLevel);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(['mathematics']);
  const [difficulty, setDifficulty] = useState<EduDifficulty>('medium');
  const [questionCount, setQuestionCount] = useState(15);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [language, setLanguage] = useState<EduExplanationLanguage>(defaultLanguage);
  const [customTitle, setCustomTitle] = useState('');

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [reviewFlags, setReviewFlags] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const autoSubmittingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const loadExams = async () => {
    setLoading(true);
    try {
      const data = await eduHubClient.listExams();
      setExams(data.exams);
      const target = initialExamId
        ? data.exams.find((e) => e.id === initialExamId)
        : data.exams.find((e) => e.status === 'in_progress') || data.exams[0];
      if (target) {
        openExam(target);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load exams.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExams();
  }, [initialExamId]);

  const openExam = (ex: EduExamRecord) => {
    setActive(ex);
    setAnswers(ex.answers || {});
    setReviewFlags(ex.reviewFlags || []);
    setCurrentIdx(0);
    autoSubmittingRef.current = false;
    const remain = Math.max(0, Math.floor((Date.parse(ex.endsAt) - Date.now()) / 1000));
    setSecondsLeft(remain);
  };

  // Server-anchored countdown timer that triggers automatic submission at 0:00
  useEffect(() => {
    if (!active || active.status !== 'in_progress') return;
    const tick = () => {
      const remain = Math.max(0, Math.floor((Date.parse(active.endsAt) - Date.now()) / 1000));
      setSecondsLeft(remain);
      if (remain === 0 && !autoSubmittingRef.current) {
        autoSubmittingRef.current = true;
        void handleSubmit(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [active?.id, active?.status, active?.endsAt]);

  // Debounced server persistence whenever answers/flags change during an exam
  const persistProgress = (nextAns: Record<string, number>, nextFlags: string[]) => {
    if (!active || active.status !== 'in_progress') return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void eduHubClient
        .saveExamProgress(active.id, nextAns, nextFlags)
        .then(({ exam }) => {
          if (exam.status === 'submitted') {
            setActive(exam);
            setExams((prev) => prev.map((e) => (e.id === exam.id ? exam : e)));
            onDataChanged();
          }
        })
        .catch(() => undefined);
    }, 600);
  };

  const handleToggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      return prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id];
    });
  };

  const handleCreateExam = async () => {
    setCreating(true);
    setError(null);
    try {
      const { exam } = await eduHubClient.createExam({
        title: customTitle.trim() || undefined,
        examType,
        classLevel,
        subjectIds: selectedSubjectIds,
        difficulty,
        questionCount,
        durationMinutes,
        language,
      });
      setExams((prev) => [exam, ...prev]);
      openExam(exam);
      setCustomTitle('');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create exam.');
    } finally {
      setCreating(false);
    }
  };

  const handleSelectOption = (qid: string, oi: number) => {
    if (!active || active.status !== 'in_progress') return;
    const next = { ...answers, [qid]: oi };
    setAnswers(next);
    persistProgress(next, reviewFlags);
  };

  const handleToggleFlag = (qid: string) => {
    if (!active || active.status !== 'in_progress') return;
    const next = reviewFlags.includes(qid)
      ? reviewFlags.filter((id) => id !== qid)
      : [...reviewFlags, qid];
    setReviewFlags(next);
    persistProgress(answers, next);
  };

  const handleSubmit = async (auto = false) => {
    if (!active || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { exam } = await eduHubClient.submitExam(active.id, answers, auto);
      setActive(exam);
      setExams((prev) => prev.map((e) => (e.id === exam.id ? exam : e)));
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit exam.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryWrong = async () => {
    if (!active) return;
    setError(null);
    try {
      const { exam } = await eduHubClient.retryWrongExam(active.id);
      setExams((prev) => [exam, ...prev]);
      openExam(exam);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start retry exam.');
    }
  };

  const handleGeneratePlan = async () => {
    if (!active) return;
    setPlanning(true);
    setError(null);
    try {
      const { exam } = await eduHubClient.generateExamPlan(active.id);
      setActive(exam);
      setExams((prev) => prev.map((e) => (e.id === exam.id ? exam : e)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate improvement plan.');
    } finally {
      setPlanning(false);
    }
  };

  const handleExportPdf = async () => {
    if (!active) return;
    setExporting(true);
    try {
      const blob = await eduHubClient.exportExamPdf(active.id);
      downloadBlob(blob, `${active.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48)}-report.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export report.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteExam = async (id: string) => {
    try {
      await eduHubClient.deleteExam(id);
      const next = exams.filter((e) => e.id !== id);
      setExams(next);
      if (active?.id === id) setActive(next[0] || null);
      onDataChanged();
    } catch {
      // ignore
    }
  };

  const currentQ = active?.questions[currentIdx];

  return (
    <div className="space-y-4 pb-8">
      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-start">
        <div className="space-y-4">
          <div className={`${EDU_CARD} p-4 space-y-3`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">
              Create Timed Exam
            </h2>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#070B14]">
              {([
                ['ssc_mock', 'SSC Mock'],
                ['school', 'School'],
                ['custom', 'Custom'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setExamType(id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    examType === id
                      ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <input className={`${EDU_INPUT} py-2 text-xs`} value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Exam title (optional)" />
            <div className="grid grid-cols-2 gap-2">
              <select className={`${EDU_SELECT} py-2 text-xs`} value={classLevel} onChange={(e) => setClassLevel(e.target.value as EduClassLevel)}>
                <option value="9">Class 9</option>
                <option value="10">Class 10</option>
              </select>
              <select className={`${EDU_SELECT} py-2 text-xs`} value={language} onChange={(e) => setLanguage(e.target.value as EduExplanationLanguage)}>
                <option value="bangla">বাংলা</option>
                <option value="english">English</option>
              </select>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 mb-1.5">Subjects (pick 1–3)</p>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {NCTB_SUBJECTS.map((s) => {
                  const picked = selectedSubjectIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleToggleSubject(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                        picked
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-[#4ADE80] font-medium'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {s.nameBn}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Level</label>
                <select className={`${EDU_SELECT} py-1.5 text-xs`} value={difficulty} onChange={(e) => setDifficulty(e.target.value as EduDifficulty)}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Questions</label>
                <input type="number" min={5} max={40} className={`${EDU_INPUT} py-1.5 text-xs`} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value) || 10)} />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Minutes</label>
                <input type="number" min={5} max={120} className={`${EDU_INPUT} py-1.5 text-xs`} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)} />
              </div>
            </div>
            <button type="button" disabled={creating} onClick={() => void handleCreateExam()} className={`${EDU_BTN_PRIMARY} w-full`}>
              {creating ? 'Building Exam Paper...' : 'Start Timed Exam'}
            </button>
          </div>

          <div className={`${EDU_CARD} p-4 space-y-2.5`}>
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Exam History ({exams.length})</h3>
            {loading ? <EduSkeleton rows={2} /> : exams.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No exams yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {exams.map((ex) => (
                  <div
                    key={ex.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                      active?.id === ex.id ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <button type="button" onClick={() => openExam(ex)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0] truncate">{ex.title}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {ex.status === 'in_progress'
                          ? 'In progress'
                          : `${ex.analysis?.scorePercent ?? 0}% · ${ex.analysis?.estimatedGpaLabel || ''}`}
                      </p>
                    </button>
                    <button type="button" onClick={() => void handleDeleteExam(ex.id)} aria-label="Delete" className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`${EDU_CARD} p-5 space-y-5`}>
          {creating ? (
            <div className="py-12 text-center"><EduInlineSpinner label="Preparing your SSC-style exam paper..." /></div>
          ) : !active ? (
            <EduEmptyState
              icon={ClipboardList}
              title="Ready for Exam Simulation"
              description="Create an SSC mock test, school exam, or custom paper. Timers stay synced to the server even if you switch tabs or screens."
            />
          ) : active.status === 'in_progress' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">{active.title}</h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Answered {Object.keys(answers).length}/{active.questions.length} · Marked {reviewFlags.length}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold px-3 py-1.5 rounded-xl border tabular-nums ${
                      secondsLeft <= 120
                        ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-[#4ADE80]'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    {formatCountdown(secondsLeft)}
                  </div>
                  <button type="button" disabled={submitting} onClick={() => void handleSubmit(false)} className={`${EDU_BTN_PRIMARY} text-xs`}>
                    {submitting ? 'Submitting...' : 'Submit Exam'}
                  </button>
                </div>
              </div>

              {/* Question navigator grid */}
              <div className="flex flex-wrap gap-1.5">
                {active.questions.map((q, idx) => {
                  const answered = typeof answers[q.id] === 'number';
                  const flagged = reviewFlags.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-8 h-8 rounded-lg text-xs font-mono font-semibold border cursor-pointer transition-colors ${
                        idx === currentIdx
                          ? 'border-emerald-500 bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                          : flagged
                            ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                            : answered
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-white/10 text-slate-500'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {currentQ && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-[11px] text-slate-500">
                        Question {currentIdx + 1} of {active.questions.length} · {currentQ.subjectName}
                      </p>
                      <h3 className="text-base font-medium text-slate-900 dark:text-[#EEF6F0]">
                        {currentQ.question}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFlag(currentQ.id)}
                      className={`${EDU_BTN_SECONDARY} text-xs px-2.5 py-1.5 ${
                        reviewFlags.includes(currentQ.id) ? 'border-amber-500 text-amber-600 dark:text-amber-300' : ''
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{reviewFlags.includes(currentQ.id) ? 'Flagged' : 'Review'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentQ.options.map((opt, oi) => {
                      const picked = answers[currentQ.id] === oi;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => handleSelectOption(currentQ.id, oi)}
                          className={`text-left rounded-xl border px-4 py-3 text-sm transition-colors cursor-pointer ${
                            picked
                              ? 'border-emerald-500 bg-emerald-500/15 text-slate-900 dark:text-white font-medium'
                              : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span className="font-mono font-semibold mr-2 text-emerald-700 dark:text-[#4ADE80]">{LABELS[oi]}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className={`${EDU_BTN_SECONDARY} text-xs`}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={currentIdx >= active.questions.length - 1}
                      onClick={() => setCurrentIdx((i) => Math.min(active.questions.length - 1, i + 1))}
                      className={`${EDU_BTN_PRIMARY} text-xs`}
                    >
                      Next Question
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Submitted Exam Analysis */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#EEF6F0]">{active.title}</h2>
                  <p className="text-xs text-slate-500">
                    {active.autoSubmitted ? 'Auto-submitted when time expired' : 'Submitted manually'} · {active.submittedAt ? new Date(active.submittedAt).toLocaleString() : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(active.analysis?.wrongCount || 0) + (active.analysis?.unansweredCount || 0) > 0 && (
                    <button type="button" onClick={() => void handleRetryWrong()} className={`${EDU_BTN_SECONDARY} text-xs`}>
                      <RotateCcw className="w-3.5 h-3.5" /> Retry Incorrect
                    </button>
                  )}
                  <button type="button" disabled={exporting} onClick={() => void handleExportPdf()} className={`${EDU_BTN_PRIMARY} text-xs`}>
                    <Download className="w-3.5 h-3.5" /> {exporting ? 'Exporting...' : 'Report PDF'}
                  </button>
                </div>
              </div>

              {active.analysis && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5">
                      <p className="text-[11px] text-slate-500">Score</p>
                      <p className="font-display text-2xl font-semibold text-emerald-700 dark:text-[#4ADE80] tabular-nums">
                        {active.analysis.scorePercent}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5">
                      <p className="text-[11px] text-slate-500">Estimated Grade</p>
                      <p className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                        {active.analysis.estimatedGpaLabel}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5">
                      <p className="text-[11px] text-slate-500">Correct / Total</p>
                      <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                        {active.analysis.correctCount}/{active.analysis.totalQuestions}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5">
                      <p className="text-[11px] text-slate-500">Wrong / Skipped</p>
                      <p className="font-display text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        {active.analysis.wrongCount} / {active.analysis.unansweredCount}
                      </p>
                    </div>
                  </div>

                  {active.analysis.subjectBreakdown.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Subject-wise Analysis</h3>
                      <div className="space-y-2">
                        {active.analysis.subjectBreakdown.map((s) => (
                          <div key={s.subjectName} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-700 dark:text-slate-200">{s.subjectName}</span>
                              <span className="font-mono tabular-nums text-slate-500">{s.correct}/{s.total} ({s.accuracy}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${s.accuracy}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {active.analysis.weakChapters.length > 0 && (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-1.5">
                      <h3 className="text-xs font-semibold text-amber-900 dark:text-amber-200">Weak Chapters Identified</h3>
                      {active.analysis.weakChapters.map((w, i) => (
                        <p key={i} className="text-xs text-amber-800 dark:text-amber-100 tabular-nums">
                          · {w.subjectName} — {w.chapterTitle} ({w.accuracy}% accuracy, {w.wrongCount} missed)
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        Personalized 7-Day Improvement Plan
                      </h3>
                      <button type="button" disabled={planning} onClick={() => void handleGeneratePlan()} className={`${EDU_BTN_PRIMARY} text-xs px-3 py-1.5`}>
                        {planning ? 'Generating Plan...' : active.analysis.improvementPlan ? 'Regenerate Plan' : 'Generate Plan'}
                      </button>
                    </div>
                    {active.analysis.improvementPlan ? (
                      <EduMarkdown content={active.analysis.improvementPlan} />
                    ) : (
                      <p className="text-xs text-slate-500">Generate a custom study plan targeting the chapters you missed in this exam.</p>
                    )}
                  </div>
                </>
              )}

              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Answer Review &amp; Explanations</h3>
                {active.questions.map((q, idx) => {
                  const chosen = active.answers[q.id];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div key={q.id} className={`rounded-xl border p-3.5 space-y-1.5 ${isCorrect ? 'border-emerald-500/35 bg-emerald-500/5' : 'border-rose-500/35 bg-rose-500/5'}`}>
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0]">{idx + 1}. {q.question}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Your answer: <strong>{typeof chosen === 'number' ? `${LABELS[chosen]} (${q.options[chosen]})` : 'Skipped'}</strong>
                        {' · '}Correct: <strong className="text-emerald-700 dark:text-[#4ADE80]">{LABELS[q.correctIndex]} ({q.options[q.correctIndex]})</strong>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{q.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
