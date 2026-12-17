import React, { useCallback, useEffect, useState } from 'react';
import { Award, ChevronLeft, ChevronRight, RefreshCw, Search, Trophy } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { NOKIA_GAMES_CATALOG } from '../../features/nokiaGames/types.ts';
import type { ArcadeLeaderboardEntry, ArcadeLeaderboardResponse } from '../../types/faiza.ts';

const PERIODS: Array<{ id: 'all' | 'weekly' | 'monthly'; label: string }> = [
  { id: 'all', label: 'All-Time' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export const LeaderboardTab: React.FC = () => {
  const { firebaseUser } = useFaiza();
  const uid = firebaseUser?.uid ?? null;
  const [period, setPeriod] = useState<'all' | 'weekly' | 'monthly'>('all');
  const [gameId, setGameId] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<ArcadeLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchBoard = useCallback(async () => {
    if (!uid) {
      setLoading(false);
      setError('Sign in with your FAIZA account to view the live global leaderboard.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getArcadeLeaderboard({
        period,
        gameId,
        search: debouncedSearch,
        page,
        limit: 20,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, gameId, page, period, uid]);

  useEffect(() => {
    void fetchBoard();
  }, [fetchBoard]);

  const renderRankMark = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-amber-500/20 text-amber-400 font-mono font-bold text-xs">
          #1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-slate-400/20 text-slate-300 font-mono font-bold text-xs">
          #2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-orange-600/20 text-orange-400 font-mono font-bold text-xs">
          #3
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 font-mono font-bold text-xs text-slate-500 dark:text-[#8E9BB2] tabular-nums">
        #{rank}
      </span>
    );
  };

  const renderRow = (entry: ArcadeLeaderboardEntry) => (
    <div
      key={entry.userId}
      className={`px-4 py-3 flex items-center justify-between gap-3 ${
        entry.isCurrentUser ? 'bg-[#9BBC0F]/10' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {renderRankMark(entry.rank)}
        <div className="w-9 h-9 rounded-lg bg-[#0F380F] text-[#9BBC0F] font-display font-bold text-xs flex items-center justify-center shrink-0 uppercase">
          {entry.avatarUrl ? (
            <img
              src={entry.avatarUrl}
              alt={entry.username}
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            entry.username.slice(0, 2)
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] truncate">
              {entry.username}
            </span>
            {entry.isCurrentUser && (
              <span className="text-[10px] font-mono uppercase text-[#5A8A18] dark:text-[#9BBC0F]">
                (You)
              </span>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums">
            Lv.{entry.level} · {entry.wins} Wins · {entry.achievementPoints} Ach Pts
          </p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p className="font-mono text-sm font-bold text-[#5A8A18] dark:text-[#9BBC0F] tabular-nums">
          {entry.totalScore.toLocaleString()}
        </p>
        <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#6F768C]">
          {gameId === 'all' ? 'Total Pts' : 'Best Score'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Period & Game Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-[#101627] border border-slate-200 dark:border-white/10 self-start">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeriod(p.id);
                  setPage(1);
                }}
                className={`min-h-[34px] px-3.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  period === p.id
                    ? 'bg-white dark:bg-[#19233D] text-slate-900 dark:text-[#9BBC0F] shadow-xs'
                    : 'text-slate-600 dark:text-[#8E9BB2]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Leaderboard game category"
              value={gameId}
              onChange={(e) => {
                setGameId(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs font-medium text-slate-900 dark:text-[#EAF0FA]"
            >
              <option value="all">Global — All 9 Games</option>
              {NOKIA_GAMES_CATALOG.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>

            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player..."
                className="w-full min-h-[40px] pl-8 pr-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#8BC34A]"
              />
            </div>

            <button
              type="button"
              onClick={() => void fetchBoard()}
              aria-label="Refresh leaderboard"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-slate-600 dark:text-[#CBD5EA] hover:border-[#8BC34A]"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Current User Rank Spotlight */}
        {data?.currentUserEntry && (
          <div className="rounded-lg border border-[#8BC34A]/45 bg-[#9BBC0F]/10 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Award className="w-4 h-4 text-[#5A8A18] dark:text-[#9BBC0F]" />
              <span className="font-semibold text-slate-900 dark:text-[#EAF0FA]">
                Your Standing: Rank #{data.currentUserEntry.rank}
              </span>
              <span className="text-slate-600 dark:text-[#8E9BB2] hidden sm:inline tabular-nums">
                · {data.currentUserEntry.wins} Wins · {data.currentUserEntry.achievementPoints} Pts
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-[#5A8A18] dark:text-[#9BBC0F] tabular-nums">
              {data.currentUserEntry.totalScore.toLocaleString()} pts
            </span>
          </div>
        )}
      </div>

      {/* Rankings List */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
            Loading Top 100 rankings...
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => void fetchBoard()}
              className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-white"
            >
              Retry
            </button>
          </div>
        ) : !data || data.entries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto text-slate-400 dark:text-[#6F768C]" />
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              No ranked scores match this filter yet. Play a round to claim #1!
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {data.entries.map((entry) => renderRow(entry))}
            </div>

            {data.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]">
                <span className="font-mono tabular-nums">
                  Page {data.page} of {data.totalPages} ({data.totalEntries} players)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-white/10 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages}
                    onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-white/10 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
