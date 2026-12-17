import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarClock, CheckCircle2, Flame, Play, RefreshCw, Sparkles } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { NokiaGameId } from '../../features/nokiaGames/types.ts';
import type {
  ArcadeDailyChallengeHistoryItem,
  ArcadeDailyChallengeMission,
} from '../../types/faiza.ts';

interface DailyChallengesTabProps {
  onPlayGame: (gameId: NokiaGameId) => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DailyChallengesTab: React.FC<DailyChallengesTabProps> = ({ onPlayGame }) => {
  const { firebaseUser } = useFaiza();
  const uid = firebaseUser?.uid ?? null;

  const [challengeDate, setChallengeDate] = useState<string>('');
  const [countdownMs, setCountdownMs] = useState<number>(0);
  const [missions, setMissions] = useState<ArcadeDailyChallengeMission[]>([]);
  const [dailyStreak, setDailyStreak] = useState<number>(0);
  const [longestStreak, setLongestStreak] = useState<number>(0);
  const [completedTotal, setCompletedTotal] = useState<number>(0);
  const [history, setHistory] = useState<ArcadeDailyChallengeHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const hadPositiveCountdownRef = useRef<boolean>(false);

  const loadChallenges = useCallback(async () => {
    if (!uid) {
      setLoading(false);
      setError('Sign in to sync Daily Challenges and earn XP, Streaks & FAIZA Coins.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getArcadeDailyChallenges();
      setChallengeDate(res.challengeDate);
      setCountdownMs(res.resetCountdownMs);
      setMissions(res.missions);
      setDailyStreak(res.dailyStreak);
      setLongestStreak(res.longestStreak);
      setCompletedTotal(res.completedTotal);
      setHistory(res.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily challenges.');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadChallenges();
  }, [loadChallenges]);

  // Live 1-second countdown until 00:00 Asia/Dhaka midnight
  useEffect(() => {
    if (countdownMs <= 0) return;
    const t = window.setInterval(() => {
      setCountdownMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => window.clearInterval(t);
  }, [countdownMs > 0]);

  useEffect(() => {
    if (countdownMs > 0) {
      hadPositiveCountdownRef.current = true;
      return;
    }
    if (hadPositiveCountdownRef.current) {
      hadPositiveCountdownRef.current = false;
      void loadChallenges();
    }
  }, [countdownMs, loadChallenges]);

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#EAF0FA]">
              Daily Arcade Missions · {challengeDate || 'UTC+6'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2] tabular-nums">
              Current Streak: {dailyStreak} days · Best Streak: {longestStreak} days · Total Completed:{' '}
              {completedTotal}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-right">
            <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] inline-flex items-center gap-1">
              <CalendarClock className="w-3 h-3" />
              Resets (UTC+6)
            </p>
            <p className="font-mono text-sm font-bold text-[#5A8A18] dark:text-[#9BBC0F] tabular-nums">
              {formatCountdown(countdownMs)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadChallenges()}
            aria-label="Refresh daily challenges"
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-slate-600 dark:text-[#CBD5EA] hover:border-[#8BC34A]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
          Loading today&apos;s missions...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center text-xs text-rose-400">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {missions.map((m) => {
            const pct = m.target > 0 ? Math.min(100, Math.round((m.progress / m.target) * 100)) : 0;
            return (
              <div
                key={m.key}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  m.completed
                    ? 'border-[#8BC34A]/60 bg-[#9BBC0F]/10'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">{m.difficulty}</span>
                    {m.completed ? (
                      <span className="inline-flex items-center gap-1 text-[#5A8A18] dark:text-[#9BBC0F] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Reward Claimed
                      </span>
                    ) : (
                      <span className="text-amber-400 font-bold">
                        +{m.xpReward} XP · +{m.coinsReward} Coins
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
                    {m.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2] leading-relaxed">
                    {m.description}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#8E9BB2]">
                      <span>
                        {m.progress} / {m.target}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-[#11172A] overflow-hidden">
                      <div
                        className="h-full bg-[#689F38] dark:bg-[#9BBC0F] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {!m.completed && (
                    <button
                      type="button"
                      onClick={() => onPlayGame((m.gameId as NokiaGameId) || 'snake')}
                      className="w-full min-h-[38px] rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold hover:opacity-90 inline-flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Play Now</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Challenge History */}
      {history.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#9BBC0F]" />
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Challenge History
            </h4>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-white/5 max-h-56 overflow-y-auto">
            {history.slice(0, 15).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-[#EAF0FA] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                    {item.challengeDate} · {item.progress}/{item.target}
                  </p>
                </div>
                <span
                  className={`font-mono font-bold shrink-0 ${
                    item.completed
                      ? 'text-[#5A8A18] dark:text-[#9BBC0F]'
                      : 'text-slate-400 dark:text-[#6F768C]'
                  }`}
                >
                  {item.completed ? `+${item.xpReward} XP` : 'In Progress'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
