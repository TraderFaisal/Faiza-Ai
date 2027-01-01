import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Home, RefreshCw } from 'lucide-react';
import { eduHubClient } from '../../services/eduHubClient.ts';
import { isSessionRefreshRecommendedError } from '../../utils/safeJson.ts';
import type {
  EduOverviewResponse,
  EduStudentProfile,
  EduToolId,
} from '../../types/eduHub.ts';
import { BanglaGrammarStudio } from './components/BanglaGrammarStudio.tsx';
import { EDU_BTN_SECONDARY, EduErrorBanner, EduSkeleton } from './components/eduUi.tsx';
import { EDU_TOOLS_META, EduHomeView } from './components/EduHomeView.tsx';
import { EnglishSpeakingStudio } from './components/EnglishSpeakingStudio.tsx';
import { ExamSimulatorStudio } from './components/ExamSimulatorStudio.tsx';
import { HandwritingScannerStudio } from './components/HandwritingScannerStudio.tsx';
import { HomeworkPlannerStudio } from './components/HomeworkPlannerStudio.tsx';
import { MathSolverStudio } from './components/MathSolverStudio.tsx';
import { McqGeneratorStudio } from './components/McqGeneratorStudio.tsx';
import { PdfStudyNotesStudio } from './components/PdfStudyNotesStudio.tsx';
import { TutorStudio } from './components/TutorStudio.tsx';

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const EducationHubPage: React.FC = () => {
  const [overview, setOverview] = useState<EduOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadRecommended, setReloadRecommended] = useState(false);

  const [activeTool, setActiveTool] = useState<EduToolId>('home');
  const [toolContext, setToolContext] = useState<{
    subjectId?: string;
    sessionId?: string;
    examId?: string;
  }>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchOverview = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    setReloadRecommended(false);
    try {
      const data = await eduHubClient.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI Sir Education Hub.');
      setReloadRecommended(isSessionRefreshRecommendedError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview(false);
  }, [fetchOverview]);

  // Global ticking clock for any active server-synced exam countdown
  useEffect(() => {
    if (!overview?.activeExam) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [overview?.activeExam]);

  const handleNavigateTool = useCallback(
    (tool: EduToolId, context?: { subjectId?: string; sessionId?: string; examId?: string }) => {
      setToolContext(context || {});
      setActiveTool(tool);
    },
    []
  );

  const handleUpdateProfile = useCallback(async (patch: Partial<EduStudentProfile>) => {
    setError(null);
    try {
      const res = await eduHubClient.updateProfile(patch);
      setOverview((prev) => (prev ? { ...prev, profile: res.profile } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save student profile.');
    }
  }, []);

  const handleDataChanged = useCallback(() => {
    void fetchOverview(true);
  }, [fetchOverview]);

  const activeExamRemainingMs = overview?.activeExam
    ? Date.parse(overview.activeExam.endsAt) - nowMs
    : 0;

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-5">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Persistent Top Tool Navigation Strip */}
        <header className="sticky top-0 z-20 -mx-3 sm:-mx-6 px-3 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-[#05080F]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10">
          <div className="max-w-7xl mx-auto flex items-center gap-2">
            <nav
              aria-label="AI Sir Tools"
              className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                onClick={() => handleNavigateTool('home')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTool === 'home'
                    ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>

              {EDU_TOOLS_META.map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleNavigateTool(tool.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tool.title.replace(/^AI /, '')}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              aria-label="Refresh AI Sir overview"
              disabled={refreshing}
              onClick={() => void fetchOverview(true)}
              className={`${EDU_BTN_SECONDARY} px-2.5 py-1.5 text-xs`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Global Active Exam Banner visible across all tools */}
        {overview?.activeExam && activeTool !== 'exam' && (
          <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-100">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="truncate">
                Active exam: <strong>{overview.activeExam.title}</strong>
              </span>
              <span className="font-mono font-semibold tabular-nums shrink-0">
                {activeExamRemainingMs > 0 ? formatTimer(activeExamRemainingMs) : 'Time Expired'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleNavigateTool('exam', { examId: overview.activeExam!.id })}
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0A04] font-semibold px-3 py-1 cursor-pointer shrink-0"
            >
              {activeExamRemainingMs > 0 ? 'Return to Exam' : 'Submit Exam'}
            </button>
          </div>
        )}

        {error && (
          <EduErrorBanner
            message={error}
            onReload={reloadRecommended ? () => window.location.reload() : undefined}
            onRetry={() => void fetchOverview(false)}
            onDismiss={() => {
              setError(null);
              setReloadRecommended(false);
            }}
          />
        )}

        {loading && !overview ? (
          <div className="py-4">
            <EduSkeleton rows={5} />
          </div>
        ) : overview ? (
          <main>
            {activeTool === 'home' && (
              <EduHomeView
                overview={overview}
                onNavigateTool={handleNavigateTool}
                onUpdateProfile={handleUpdateProfile}
              />
            )}
            {activeTool === 'tutor' && (
              <TutorStudio
                defaultClassLevel={overview.profile.classLevel}
                defaultLanguage={overview.profile.preferredLanguage}
                initialSubjectId={toolContext.subjectId}
                initialSessionId={toolContext.sessionId}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'math' && (
              <MathSolverStudio
                defaultLanguage={overview.profile.preferredLanguage}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'mcq' && (
              <McqGeneratorStudio
                defaultClassLevel={overview.profile.classLevel}
                defaultLanguage={overview.profile.preferredLanguage}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'exam' && (
              <ExamSimulatorStudio
                defaultClassLevel={overview.profile.classLevel}
                defaultLanguage={overview.profile.preferredLanguage}
                initialExamId={toolContext.examId || overview.activeExam?.id}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'ocr' && (
              <HandwritingScannerStudio onDataChanged={handleDataChanged} />
            )}
            {activeTool === 'pdf' && (
              <PdfStudyNotesStudio
                defaultLanguage={overview.profile.preferredLanguage}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'homework' && (
              <HomeworkPlannerStudio
                profile={overview.profile}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTool === 'english' && (
              <EnglishSpeakingStudio onDataChanged={handleDataChanged} />
            )}
            {activeTool === 'bangla' && (
              <BanglaGrammarStudio onDataChanged={handleDataChanged} />
            )}
          </main>
        ) : null}

        <footer className="pt-4 pb-6 border-t border-slate-200/70 dark:border-white/10 text-center text-xs text-slate-500 dark:text-slate-400">
          AI Sir — Smart Education &amp; Learning Hub · Developed by Faisal Ahmed.
        </footer>
      </div>
    </div>
  );
};
