import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Gamepad2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SemanticVectorIcon } from '../Icons/PremiumIcons.tsx';
import {
  BREAK_REMINDERS,
  GAMING_MOODS,
  GAMING_QUICK_QUIZ,
  POMODORO_PRESETS,
  STUDY_SUBJECTS,
  formatTimerSeconds,
  loadStudyStats,
  saveStudyStats,
  type PomodoroPhase,
  type StudySessionStats,
} from '../../services/girlfriend/studyEngine.ts';
import type { GirlfriendUltraEmotionId } from '../../types/faiza.ts';

export interface StudyGamingHubProps {
  nickname: string;
  isStreaming: boolean;
  onSendPrompt: (prompt: string, emotion: GirlfriendUltraEmotionId, reason: string) => void;
  onEmotionReaction: (emotion: GirlfriendUltraEmotionId, reason: string) => void;
  onOpenNokiaArcade: () => void;
  onOpenMiniGames: () => void;
}

export const StudyGamingHub: React.FC<StudyGamingHubProps> = ({
  nickname,
  isStreaming,
  onSendPrompt,
  onEmotionReaction,
  onOpenNokiaArcade,
  onOpenMiniGames,
}) => {
  const [section, setSection] = useState<'study' | 'gaming'>('study');
  const [stats, setStats] = useState<StudySessionStats>(() => loadStudyStats());
  const [newGoal, setNewGoal] = useState('');

  // Pomodoro state
  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(POMODORO_PRESETS.focus.minutes * 60);
  const [running, setRunning] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  // Gaming state
  const [gamingMood, setGamingMood] = useState<string>('hype');
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [breakTipIndex, setBreakTipIndex] = useState(0);

  const persistStats = (next: StudySessionStats) => {
    setStats(next);
    saveStudyStats(next);
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (phase === 'focus') {
            setStats((curr) => {
              const updated: StudySessionStats = {
                ...curr,
                sessionsCompleted: curr.sessionsCompleted + 1,
                minutesFocused: curr.minutesFocused + POMODORO_PRESETS.focus.minutes,
                lastSessionAt: new Date().toISOString(),
              };
              saveStudyStats(updated);
              return updated;
            });
            setCelebrationMsg(`YAY ${nickname}! Focus session complete — time for a gentle break!`);
            onEmotionReaction('CELEBRATORY', 'Completed Pomodoro focus session');
          } else {
            setCelebrationMsg(`Break done ${nickname}! Ready whenever you want to resume!`);
            onEmotionReaction('SOFT_HAPPY', 'Break timer finished');
          }
          return POMODORO_PRESETS[phase].minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, phase, nickname, onEmotionReaction]);

  const switchPhase = (nextPhase: PomodoroPhase) => {
    setRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(POMODORO_PRESETS[nextPhase].minutes * 60);
    setCelebrationMsg(null);
  };

  const addGoal = () => {
    const clean = newGoal.trim();
    if (!clean) return;
    const updated: StudySessionStats = {
      ...stats,
      goals: [
        {
          id: `goal-${Date.now()}`,
          title: clean,
          subject: stats.selectedSubject,
          completed: false,
          createdAt: new Date().toISOString(),
        },
        ...stats.goals,
      ].slice(0, 40),
    };
    persistStats(updated);
    setNewGoal('');
    onEmotionReaction('SUPPORTIVE', 'Added study goal');
  };

  const toggleGoal = (id: string) => {
    const target = stats.goals.find((g) => g.id === id);
    const updated: StudySessionStats = {
      ...stats,
      goals: stats.goals.map((g) => (g.id === id ? { ...g, completed: !g.completed } : g)),
    };
    persistStats(updated);
    if (target && !target.completed) {
      setCelebrationMsg(`দারুণ ${nickname}! "${target.title}" complete!`);
      onEmotionReaction('CELEBRATORY', 'Completed study goal');
    }
  };

  const deleteGoal = (id: string) => {
    persistStats({
      ...stats,
      goals: stats.goals.filter((g) => g.id !== id),
    });
  };

  const currentQuiz = GAMING_QUICK_QUIZ[quizIndex % GAMING_QUICK_QUIZ.length];

  return (
    <div className="space-y-2.5">
      {/* Sub-toggle: Study Partner / Gaming Companion */}
      <div className="grid grid-cols-2 gap-1 bg-[#09050F] p-1 rounded-lg border border-white/10">
        <button
          type="button"
          onClick={() => setSection('study')}
          className={`py-1 rounded text-[10px] font-medium flex items-center justify-center gap-1 ${
            section === 'study'
              ? 'bg-pink-500/25 border border-pink-400/50 text-pink-100'
              : 'text-[#9A90B0] border border-transparent'
          }`}
        >
          <BookOpen className="w-3 h-3" />
          <span>Study Partner</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('gaming')}
          className={`py-1 rounded text-[10px] font-medium flex items-center justify-center gap-1 ${
            section === 'gaming'
              ? 'bg-purple-500/25 border border-purple-400/50 text-purple-100'
              : 'text-[#9A90B0] border border-transparent'
          }`}
        >
          <Gamepad2 className="w-3 h-3" />
          <span>Gaming Buddy</span>
        </button>
      </div>

      {section === 'study' ? (
        <div className="space-y-2.5">
          {/* Pomodoro Timer Card */}
          <div className="rounded-xl border border-pink-400/30 bg-[#09050F] p-2.5 space-y-2">
            <div className="grid grid-cols-3 gap-1">
              {(['focus', 'short_break', 'long_break'] as PomodoroPhase[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => switchPhase(p)}
                  className={`py-1 rounded text-[9px] font-mono uppercase border ${
                    phase === p
                      ? 'border-pink-400 bg-pink-500/25 text-pink-100'
                      : 'border-white/10 text-[#9A90B0]'
                  }`}
                >
                  {POMODORO_PRESETS[p].label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-2xl font-bold tracking-wider text-pink-100">
                  {formatTimerSeconds(secondsLeft)}
                </p>
                <p className="text-[10px] text-purple-200/80">
                  {stats.sessionsCompleted} sessions · {stats.minutesFocused} min focused
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = !running;
                    setRunning(next);
                    onEmotionReaction(next ? 'FOCUSED' : 'RELAXED', next ? 'Timer started' : 'Timer paused');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-pink-500/30 border border-pink-400/60 text-[10px] font-medium text-pink-50"
                >
                  {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{running ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchPhase(phase)}
                  className="p-1.5 rounded-lg border border-white/15 text-pink-200 hover:border-pink-400/50"
                  title="Reset timer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {celebrationMsg && (
            <p className="text-[10px] rounded-lg border border-pink-400/45 bg-pink-500/15 px-2 py-1 text-pink-100">
              {celebrationMsg}
            </p>
          )}

          {/* Subject + Homework/Quiz Actions */}
          <div className="flex items-center gap-1.5">
            <select
              value={stats.selectedSubject}
              onChange={(e) => persistStats({ ...stats, selectedSubject: e.target.value })}
              className="flex-1 min-w-0 rounded-lg bg-[#09050F] border border-white/15 px-2 py-1.5 text-[11px] text-pink-100 focus:outline-none focus:border-pink-400"
            >
              {STUDY_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSendPrompt(
                  `Act as my cute supportive Study Partner for ${stats.selectedSubject}. Explain one key concept simply in Bangla/Banglish/English and ask me a quick check question.`,
                  'FOCUSED',
                  `Study help (${stats.selectedSubject})`
                )
              }
              className="px-2 py-1.5 rounded-lg border border-pink-400/40 bg-pink-500/15 text-[10px] text-pink-100 shrink-0 disabled:opacity-50"
            >
              Explain
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSendPrompt(
                  `Give me a fun 3-question quiz battle on ${stats.selectedSubject} (one question at a time) as my cute encouraging Study Partner!`,
                  'CURIOUS_EXCITED',
                  `Quiz battle (${stats.selectedSubject})`
                )
              }
              className="px-2 py-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 text-[10px] text-purple-100 shrink-0 disabled:opacity-50"
            >
              Quiz Me
            </button>
          </div>

          {/* Daily Goals Checklist (Zero Shaming) */}
          <div className="space-y-1.5">
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={80}
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addGoal();
                  }
                }}
                placeholder="Add a tiny study goal..."
                className="flex-1 min-w-0 rounded-lg bg-[#09050F] border border-white/15 px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-pink-400"
              />
              <button
                type="button"
                onClick={addGoal}
                className="px-2.5 py-1.5 rounded-lg border border-pink-400/50 bg-pink-500/20 text-[10px] text-pink-100 inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            <div className="max-h-[115px] overflow-y-auto overscroll-contain space-y-1 pr-1">
              {stats.goals.length === 0 ? (
                <p className="text-[10px] text-[#8E84A5] text-center py-2">
                  No study goals yet — small calm steps count!
                </p>
              ) : (
                stats.goals.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#09050F] border border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGoal(g.id)}
                      className="flex items-center gap-1.5 min-w-0 text-left"
                    >
                      {g.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-[#8E84A5] shrink-0" />
                      )}
                      <span
                        className={`text-[11px] truncate ${
                          g.completed ? 'line-through text-[#8E84A5]' : 'text-pink-50'
                        }`}
                      >
                        {g.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      className="text-[#8E84A5] hover:text-rose-300 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Gaming Mood Selector */}
          <div className="grid grid-cols-2 gap-1.5">
            {GAMING_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setGamingMood(m.id);
                  onEmotionReaction(m.emotion, `Gaming mood: ${m.label}`);
                }}
                className={`px-2 py-1.5 rounded-lg border text-[10px] text-left flex items-center gap-1.5 ${
                  gamingMood === m.id
                    ? 'border-purple-400 bg-purple-500/25 text-purple-50'
                    : 'border-white/10 bg-[#09050F] text-[#A59BC0]'
                }`}
              >
                <SemanticVectorIcon token={m.emoji} className="w-3.5 h-3.5" />
                <span className="truncate font-medium">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Real In-App Launchers */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onOpenNokiaArcade}
              className="py-2 px-2 rounded-xl bg-gradient-to-r from-purple-500/30 to-pink-500/30 border border-pink-400/50 text-[10px] font-semibold text-pink-50 flex items-center justify-center gap-1"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Nokia Arcade</span>
            </button>
            <button
              type="button"
              onClick={onOpenMiniGames}
              className="py-2 px-2 rounded-xl bg-[#09050F] border border-purple-400/40 text-[10px] font-medium text-purple-100 flex items-center justify-center gap-1 hover:bg-purple-500/15"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>15 Mini-Games</span>
            </button>
          </div>

          {/* Quick Gaming Trivia */}
          <div className="rounded-xl border border-white/10 bg-[#09050F] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[9px] font-mono text-purple-300 uppercase">
              <span>Quick Game Quiz</span>
              <span>
                {(quizIndex % GAMING_QUICK_QUIZ.length) + 1}/{GAMING_QUICK_QUIZ.length}
              </span>
            </div>
            <p className="text-[11px] text-pink-50 leading-snug">{currentQuiz.question}</p>
            <div className="grid grid-cols-2 gap-1">
              {currentQuiz.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const correct = idx === currentQuiz.answerIndex;
                    setQuizFeedback(
                      `${correct ? 'Correct!' : 'Close!'} ${currentQuiz.funFact}`
                    );
                    onEmotionReaction(correct ? 'CELEBRATORY' : 'PLAYFUL', 'Gaming quiz');
                  }}
                  className="px-2 py-1 rounded border border-white/10 bg-[#140B1F] text-[10px] text-pink-100 hover:border-pink-400/50 truncate"
                >
                  {opt}
                </button>
              ))}
            </div>
            {quizFeedback && (
              <div className="space-y-1 pt-1">
                <p className="text-[10px] text-pink-200 leading-relaxed">{quizFeedback}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuizIndex((i) => i + 1);
                    setQuizFeedback(null);
                  }}
                  className="text-[10px] text-purple-300 hover:underline"
                >
                  Next question →
                </button>
              </div>
            )}
          </div>

          {/* Break Reminder */}
          <button
            type="button"
            onClick={() => {
              setBreakTipIndex((i) => (i + 1) % BREAK_REMINDERS.length);
              onEmotionReaction('GENTLE', 'Break reminder');
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-pink-400/25 bg-[#09050F] text-left text-[10px] text-pink-100/90 hover:border-pink-400/50"
          >
            {BREAK_REMINDERS[breakTipIndex]}
          </button>

          <p className="text-[9px] text-[#8E84A5] leading-relaxed">
            Note: FAIZA cheers inside chat and launches built-in Nokia Arcade / Mini-Games. It does not read external third-party game scores.
          </p>
        </div>
      )}
    </div>
  );
};
