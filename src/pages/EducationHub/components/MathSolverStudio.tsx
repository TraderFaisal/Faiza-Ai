import React, { useEffect, useRef, useState } from 'react';
import { Calculator, CheckCircle2, ImagePlus, Trash2, TriangleAlert, X } from 'lucide-react';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type { EduExplanationLanguage, EduMathResult } from '../../../types/eduHub.ts';
import { MathGraphCanvas } from './MathGraphCanvas.tsx';
import {
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EDU_SELECT,
  EduCopyButton,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
} from './eduUi.tsx';

interface MathSolverStudioProps {
  defaultLanguage: EduExplanationLanguage;
  onDataChanged: () => void;
}

const MATH_CATEGORIES = [
  { id: 'algebra', label: 'Algebra (বীজগণিত)' },
  { id: 'arithmetic', label: 'Arithmetic (পাটিগণিত)' },
  { id: 'geometry', label: 'Geometry (জ্যামিতি)' },
  { id: 'trigonometry', label: 'Trigonometry (ত্রিকোণমিতি)' },
  { id: 'higher-math', label: 'Higher Mathematics (উচ্চতর গণিত)' },
  { id: 'mensuration', label: 'Mensuration & Statistics' },
];

export const MathSolverStudio: React.FC<MathSolverStudioProps> = ({
  defaultLanguage,
  onDataChanged,
}) => {
  const [category, setCategory] = useState('algebra');
  const [language, setLanguage] = useState<EduExplanationLanguage>(defaultLanguage === 'english' ? 'english' : 'bangla');
  const [problemText, setProblemText] = useState('');
  const [studentAttempt, setStudentAttempt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [solving, setSolving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<EduMathResult[]>([]);
  const [active, setActive] = useState<EduMathResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await eduHubClient.listMathHistory();
      setHistory(data.history);
      if (data.history[0] && !active) setActive(data.history[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load math history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleSolve = async () => {
    if ((!problemText.trim() && !imageFile) || solving) return;
    setSolving(true);
    setError(null);
    try {
      const { result } = await eduHubClient.solveMath({
        problemText: problemText.trim(),
        studentAttempt: studentAttempt.trim(),
        category,
        language,
        image: imageFile,
      });
      setActive(result);
      setHistory((prev) => [result, ...prev]);
      setImageFile(null);
      if (fileRef.current) fileRef.current.value = '';
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to solve this problem right now.');
    } finally {
      setSolving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await eduHubClient.deleteMathEntry(id);
      const next = history.filter((h) => h.id !== id);
      setHistory(next);
      if (active?.id === id) setActive(next[0] || null);
      onDataChanged();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
        <div className="space-y-4">
          <div className={`${EDU_CARD} p-4 space-y-3`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">
              Solve Math Step-by-Step
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Topic</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {MATH_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Language</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={language} onChange={(e) => setLanguage(e.target.value as EduExplanationLanguage)}>
                  <option value="bangla">বাংলা</option>
                  <option value="english">English</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Problem / Equation</label>
              <textarea
                rows={3}
                className={EDU_INPUT}
                value={problemText}
                onChange={(e) => setProblemText(e.target.value)}
                placeholder="e.g. Solve x^2 - 5x + 6 = 0 and plot y = x^2 - 5x + 6"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Your Attempt (Optional — Checks Mistakes)</label>
              <textarea
                rows={2}
                className={EDU_INPUT}
                value={studentAttempt}
                onChange={(e) => setStudentAttempt(e.target.value)}
                placeholder="Paste your steps here so AI Sir can find any error..."
              />
            </div>
            <div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
              {imageFile ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-200">
                  <span className="truncate">{imageFile.name}</span>
                  <button type="button" onClick={() => setImageFile(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className={`${EDU_BTN_SECONDARY} w-full text-xs`}>
                  <ImagePlus className="w-4 h-4" />
                  <span>Upload Math Problem Photo</span>
                </button>
              )}
            </div>
            <button type="button" disabled={solving || (!problemText.trim() && !imageFile)} onClick={() => void handleSolve()} className={`${EDU_BTN_PRIMARY} w-full`}>
              {solving ? 'Solving with Reasoning...' : 'Solve Step-by-Step'}
            </button>
          </div>

          <div className={`${EDU_CARD} p-4 space-y-2.5`}>
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Recent Problems ({history.length})</h3>
            {loading ? <EduSkeleton rows={2} /> : history.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No solved problems yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                      active?.id === item.id ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <button type="button" onClick={() => setActive(item)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0] truncate">{item.detectedEquation || item.problemText}</p>
                      <p className="text-[11px] text-slate-500 truncate">{item.category} · {item.finalAnswer}</p>
                    </button>
                    <button type="button" onClick={() => void handleDelete(item.id)} aria-label="Delete" className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`${EDU_CARD} p-5 space-y-5`}>
          {solving ? (
            <div className="py-12 text-center"><EduInlineSpinner label="Analyzing equation, verifying steps & preparing graph..." /></div>
          ) : !active ? (
            <EduEmptyState
              icon={Calculator}
              title="No Solution Selected"
              description="Type an algebra, geometry, trigonometry, or higher-math problem—or upload a photo—to see step-by-step reasoning, formula notes, and live graphs."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Detected Equation</p>
                  <p className="font-mono text-base font-semibold text-slate-900 dark:text-[#EEF6F0] mt-0.5">
                    {active.detectedEquation || active.problemText}
                  </p>
                </div>
                <EduCopyButton
                  text={`Problem: ${active.detectedEquation}\n\n${active.steps.map((s) => `Step ${s.stepNumber}: ${s.title}\n${s.expression}\n${s.explanation}`).join('\n\n')}\n\nFinal Answer: ${active.finalAnswer}`}
                  label="Copy Steps"
                />
              </div>

              {active.studentMistakeAnalysis && (
                <div
                  className={`rounded-xl border p-4 space-y-1 text-sm ${
                    active.studentMistakeAnalysis.hasMistake
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-100'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-2">
                    {active.studentMistakeAnalysis.hasMistake ? <TriangleAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {active.studentMistakeAnalysis.hasMistake ? 'Mistake Detected in Your Attempt' : 'Great Work on Your Attempt'}
                  </p>
                  <p className="text-xs leading-relaxed">{active.studentMistakeAnalysis.summary}</p>
                  {active.studentMistakeAnalysis.correctionHint && (
                    <p className="text-xs opacity-90 pt-1"><strong>Tip:</strong> {active.studentMistakeAnalysis.correctionHint}</p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF6F0]">
                  Step-by-Step Reasoning
                </h3>
                {active.steps.map((step) => (
                  <div key={step.stepNumber} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-[#4ADE80]">
                      Step {step.stepNumber}: {step.title}
                    </p>
                    {step.expression && (
                      <p className="font-mono text-sm text-slate-900 dark:text-white bg-white dark:bg-[#070B14] rounded-lg px-3 py-2 border border-slate-200/70 dark:border-white/5 overflow-x-auto">
                        {step.expression}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.explanation}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">Final Verified Answer</p>
                  <p className="font-mono text-lg font-semibold text-emerald-950 dark:text-white mt-0.5">{active.finalAnswer}</p>
                </div>
                <div className="text-right text-xs text-emerald-800 dark:text-emerald-200 max-w-xs">
                  <p className="font-semibold capitalize">Verification: {active.verification.status.replace('_', ' ')}</p>
                  <p className="opacity-85">{active.verification.detail}</p>
                </div>
              </div>

              {active.formulasUsed.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF6F0]">Formulas Used</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {active.formulasUsed.map((f, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{f.name}</p>
                        <p className="font-mono text-xs text-emerald-700 dark:text-[#4ADE80]">{f.formula}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{f.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {active.graph && <MathGraphCanvas key={active.id} spec={active.graph} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
