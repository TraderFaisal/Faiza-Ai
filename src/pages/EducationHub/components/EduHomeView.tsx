import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CalendarCheck2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  Languages,
  ListChecks,
  Mic,
  ScanText,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { NCTB_BOARDS, NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import type {
  EduClassLevel,
  EduOverviewResponse,
  EduStudentProfile,
  EduToolId,
} from '../../../types/eduHub.ts';
import { EDU_BTN_PRIMARY, EDU_BTN_SECONDARY, EDU_CARD, EDU_INPUT, EDU_SELECT } from './eduUi.tsx';

interface EduHomeViewProps {
  overview: EduOverviewResponse;
  onNavigateTool: (tool: EduToolId, context?: { subjectId?: string; sessionId?: string; examId?: string }) => void;
  onUpdateProfile: (patch: Partial<EduStudentProfile>) => Promise<void>;
}

export const EDU_TOOLS_META: Array<{
  id: Exclude<EduToolId, 'home'>;
  title: string;
  subtitle: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'tutor',
    title: 'NCTB Smart Tutor',
    subtitle: 'Interactive Class 9–10 explanations in Bangla, Banglish & English with voice & photo support.',
    meta: '13 Subjects',
    icon: GraduationCap,
  },
  {
    id: 'math',
    title: 'AI Math Solver',
    subtitle: 'Step-by-step algebra, geometry & trigonometry solver with graphs and mistake checks.',
    meta: 'Photo & Graph',
    icon: Calculator,
  },
  {
    id: 'mcq',
    title: 'AI MCQ Generator',
    subtitle: 'Curriculum-grounded chapter MCQs with answer keys, explanations & PDF export.',
    meta: '5–50 Questions',
    icon: ListChecks,
  },
  {
    id: 'exam',
    title: 'AI Exam Simulator',
    subtitle: 'Timed SSC mock tests with review flags, weak-chapter detection & improvement plans.',
    meta: 'Persistent Timer',
    icon: ClipboardList,
  },
  {
    id: 'ocr',
    title: 'Handwriting Scanner',
    subtitle: 'Extract Bangla, English & math formulas from photos or camera without silent edits.',
    meta: 'OCR & Proofread',
    icon: ScanText,
  },
  {
    id: 'pdf',
    title: 'PDF Study Notes',
    subtitle: 'Upload textbooks for page-cited Q&A, summaries, flashcards, formulas & revision sheets.',
    meta: 'Grounded Q&A',
    icon: FileText,
  },
  {
    id: 'homework',
    title: 'Homework Planner',
    subtitle: 'Daily & weekly planner with exam countdown, reminders & smart workload balancing.',
    meta: 'Study Schedule',
    icon: CalendarCheck2,
  },
  {
    id: 'english',
    title: 'English Speaking Coach',
    subtitle: 'Supportive voice practice with pronunciation, grammar notes in Bangla & IELTS mode.',
    meta: 'Voice Practice',
    icon: Mic,
  },
  {
    id: 'bangla',
    title: 'Bangla Grammar Checker',
    subtitle: 'বানান, ব্যাকরণ, বিরামচিহ্ন, সাধু-চলিত রূপান্তর ও রচনা মানোন্নয়ন তুলনামূলক ভিউসহ।',
    meta: 'প্রমিত ব্যাকরণ',
    icon: Languages,
  },
];

function computeDaysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const target = Date.parse(`${isoDate}T00:00:00`);
  if (!Number.isFinite(target)) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((target - now.getTime()) / 86_400_000);
}

export const EduHomeView: React.FC<EduHomeViewProps> = ({
  overview,
  onNavigateTool,
  onUpdateProfile,
}) => {
  const { profile, stats, recentSessions, upcomingHomework, activeExam } = overview;
  const [editingProfile, setEditingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({
    studentName: profile.studentName,
    board: profile.board,
    targetExamName: profile.targetExamName,
    targetExamDate: profile.targetExamDate || '',
    dailyGoalMinutes: profile.dailyGoalMinutes,
    memoryConsent: profile.memoryConsent,
  });

  const daysUntilExam = computeDaysUntil(profile.targetExamDate);
  const selectedSubject =
    NCTB_SUBJECTS.find((s) => s.id === profile.selectedSubjectId) || NCTB_SUBJECTS[4];

  const handleClassChange = (lvl: EduClassLevel) => {
    void onUpdateProfile({ classLevel: lvl });
  };

  const handleSubjectChange = (subjectId: string) => {
    void onUpdateProfile({ selectedSubjectId: subjectId });
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await onUpdateProfile({
        studentName: draft.studentName.trim() || profile.studentName,
        board: draft.board,
        targetExamName: draft.targetExamName.trim() || 'SSC Final Exam',
        targetExamDate: draft.targetExamDate || null,
        dailyGoalMinutes: draft.dailyGoalMinutes,
        memoryConsent: draft.memoryConsent,
      });
      setEditingProfile(false);
    } finally {
      setSaving(false);
    }
  };

  const totalCompletedTasks = stats.homeworkCompletedCount;
  const totalTasks = stats.homeworkCompletedCount + stats.homeworkPendingCount;
  const hwProgressPct = totalTasks > 0 ? Math.round((totalCompletedTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Greeting & Student Selector */}
      <section className={`${EDU_CARD} p-5 sm:p-6 relative overflow-hidden`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-emerald-700 dark:text-[#4ADE80]">
              AI Sir · Smart Education &amp; Learning Hub · Developed by Faisal Ahmed
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-[#EEF6F0] text-balance">
              Assalamu Alaikum, {profile.studentName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Ready to master Class {profile.classLevel} NCTB subjects? Pick your subject below or jump straight into any of the nine AI Sir learning studios.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{profile.board} Board</span>
              <span aria-hidden="true">·</span>
              <span>{stats.studyStreakDays} day streak</span>
              <span aria-hidden="true">·</span>
              <span>{stats.weeklyMinutesLogged} min this week</span>
              {overview.providersAvailable.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>AI Engine: {overview.providersAvailable.join(', ')}</span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:w-[360px] gap-2.5 shrink-0">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Class
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-white/10">
                {(['9', '10'] as EduClassLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleClassChange(lvl)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      profile.classLevel === lvl
                        ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/5'
                    }`}
                  >
                    Class {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Subject Focus
              </label>
              <select
                value={selectedSubject.id}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className={`${EDU_SELECT} py-2 text-xs`}
              >
                {NCTB_SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTool('tutor', { subjectId: selectedSubject.id })}
              className={`${EDU_BTN_PRIMARY} sm:col-span-2 text-xs py-2.5`}
            >
              Start {selectedSubject.nameBn} Lesson
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Profile quick settings drawer */}
        <div className="relative mt-4 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4ADE80]" />
            <span>
              Memory consent: {profile.memoryConsent ? 'Enabled (progress saved)' : 'Off (private session only)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft({
                studentName: profile.studentName,
                board: profile.board,
                targetExamName: profile.targetExamName,
                targetExamDate: profile.targetExamDate || '',
                dailyGoalMinutes: profile.dailyGoalMinutes,
                memoryConsent: profile.memoryConsent,
              });
              setEditingProfile((v) => !v);
            }}
            className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{editingProfile ? 'Close Profile' : 'Edit Student Profile'}</span>
          </button>
        </div>

        {editingProfile && (
          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Student Name</label>
              <input
                className={EDU_INPUT}
                value={draft.studentName}
                onChange={(e) => setDraft({ ...draft, studentName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Education Board</label>
              <select
                className={EDU_SELECT}
                value={draft.board}
                onChange={(e) => setDraft({ ...draft, board: e.target.value })}
              >
                {NCTB_BOARDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Target Exam Date</label>
              <input
                type="date"
                className={EDU_INPUT}
                value={draft.targetExamDate}
                onChange={(e) => setDraft({ ...draft, targetExamDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Daily Goal (min)</label>
              <input
                type="number"
                min={15}
                max={480}
                className={EDU_INPUT}
                value={draft.dailyGoalMinutes}
                onChange={(e) => setDraft({ ...draft, dailyGoalMinutes: Number(e.target.value) || 60 })}
              />
            </div>
            <label className="sm:col-span-2 lg:col-span-3 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.memoryConsent}
                onChange={(e) => setDraft({ ...draft, memoryConsent: e.target.checked })}
                className="accent-emerald-500 w-4 h-4 rounded"
              />
              <span>Remember my learning progress across AI Sir tutor sessions (you can turn this off anytime).</span>
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveProfile()}
                className={`${EDU_BTN_PRIMARY} w-full sm:w-auto text-xs`}
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Exam Banner */}
      {activeExam && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-amber-900 dark:text-amber-100">
            <Clock className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Exam in progress: <strong>{activeExam.title}</strong> ({activeExam.questionCount} questions)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTool('exam', { examId: activeExam.id })}
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0A04] font-semibold text-xs px-4 py-2 cursor-pointer"
          >
            Resume Exam
          </button>
        </div>
      )}

      {/* 4-column Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className={`${EDU_CARD} p-4`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Exam Countdown</p>
          <p className="font-display text-2xl font-semibold text-slate-900 dark:text-[#EEF6F0] mt-1 tabular-nums">
            {daysUntilExam !== null ? (daysUntilExam >= 0 ? `${daysUntilExam}d` : 'Past') : 'Set date'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {profile.targetExamName}
          </p>
        </div>

        <div className={`${EDU_CARD} p-4`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg Exam Score</p>
          <p className="font-display text-2xl font-semibold text-emerald-700 dark:text-[#4ADE80] mt-1 tabular-nums">
            {stats.avgExamScore !== null ? `${stats.avgExamScore}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {stats.examsCompletedCount} exams completed
          </p>
        </div>

        <div className={`${EDU_CARD} p-4`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Homework Progress</p>
          <p className="font-display text-2xl font-semibold text-slate-900 dark:text-[#EEF6F0] mt-1 tabular-nums">
            {hwProgressPct}%
          </p>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${hwProgressPct}%` }} />
          </div>
        </div>

        <div className={`${EDU_CARD} p-4`}>
          <p className="text-xs text-slate-500 dark:text-slate-400">Study Artifacts</p>
          <p className="font-display text-2xl font-semibold text-slate-900 dark:text-[#EEF6F0] mt-1 tabular-nums">
            {stats.mathSolvedCount + stats.mcqSetsCount + stats.pdfDocsCount + stats.ocrScansCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {stats.mathSolvedCount} math · {stats.mcqSetsCount} MCQ · {stats.pdfDocsCount} PDF
          </p>
        </div>
      </section>

      {/* Nine Tools Responsive Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#EEF6F0]">
            Nine AI Sir Learning Studios
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">NCTB Class 9–10 Ready</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EDU_TOOLS_META.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigateTool(tool.id)}
                className={`${EDU_CARD} group text-left p-5 hover:border-emerald-500/50 hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.06] transition-all flex flex-col justify-between gap-4 cursor-pointer`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-[#4ADE80] flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white dark:group-hover:text-[#04140B] transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      {tool.meta}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {tool.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-[#4ADE80]">
                  <span>Open Studio</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Continue Learning & Upcoming Homework */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${EDU_CARD} p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0] flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" />
              Continue Learning
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTool('tutor')}
              className="text-xs font-medium text-emerald-700 dark:text-[#4ADE80] hover:underline cursor-pointer"
            >
              All sessions
            </button>
          </div>
          {recentSessions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No tutor sessions yet. Start your first NCTB lesson above to save study history here.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {recentSessions.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onNavigateTool('tutor', { sessionId: s.id })}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-80 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EEF6F0] truncate">
                      {s.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Class {s.classLevel} · {s.subjectName} · {s.messageCount} messages
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`${EDU_CARD} p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0] flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" />
              Upcoming Homework
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTool('homework')}
              className="text-xs font-medium text-emerald-700 dark:text-[#4ADE80] hover:underline cursor-pointer"
            >
              Open planner
            </button>
          </div>
          {upcomingHomework.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              You are all caught up! Add upcoming homework tasks in the planner to schedule them automatically.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {upcomingHomework.slice(0, 4).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onNavigateTool('homework')}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-80 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EEF6F0] truncate">
                      {h.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {h.subjectName} · Due {h.dueDate} · {h.estimatedMinutes} min
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      h.priority === 'high'
                        ? 'text-rose-600 dark:text-rose-400'
                        : h.priority === 'medium'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {h.priority}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
