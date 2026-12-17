import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import type { ArcadeAchievementCategory, ArcadePlayerProfileData } from '../../types/faiza.ts';

interface AchievementsTabProps {
  profile: ArcadePlayerProfileData | null;
}

type CategoryFilter = 'ALL' | ArcadeAchievementCategory;

const CATEGORIES: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'All Achievements' },
  { id: 'BEGINNER', label: 'Beginner' },
  { id: 'INTERMEDIATE', label: 'Intermediate' },
  { id: 'ADVANCED', label: 'Advanced' },
  { id: 'SPECIAL', label: 'Special' },
];

export const AchievementsTab: React.FC<AchievementsTabProps> = ({ profile }) => {
  const [filter, setFilter] = useState<CategoryFilter>('ALL');

  const items = profile?.achievements || [];
  const unlockedCount = useMemo(() => items.filter((a) => a.unlocked).length, [items]);
  const totalPoints = profile?.achievementPoints ?? 0;

  const filtered = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((a) => a.category === filter);
  }, [filter, items]);

  const recentUnlocks = useMemo(
    () =>
      items
        .filter((a) => a.unlocked && a.unlockedAt)
        .sort((a, b) => new Date(b.unlockedAt!).getTime() - new Date(a.unlockedAt!).getTime())
        .slice(0, 4),
    [items]
  );

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2]">
            Unlocked
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {unlockedCount} / {items.length || 24}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2]">
            Achievement Points
          </p>
          <p className="font-display text-2xl font-bold text-[#5A8A18] dark:text-[#9BBC0F] mt-1 tabular-nums">
            {totalPoints.toLocaleString()} pts
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2]">
            Completion Rate
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {items.length > 0 ? Math.round((unlockedCount / items.length) * 100) : 0}%
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setFilter(cat.id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
              filter === cat.id
                ? 'border-[#8BC34A]/65 bg-[#9BBC0F]/15 text-slate-900 dark:text-[#EAF0FA]'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] text-slate-600 dark:text-[#8E9BB2]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Achievements Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
          Play games in the Nokia Retro Arcade to start unlocking achievements!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((ach) => {
            const pct = ach.target > 0 ? Math.min(100, Math.round((ach.progress / ach.target) * 100)) : 0;
            return (
              <div
                key={ach.key}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  ach.unlocked
                    ? 'border-[#8BC34A]/55 bg-[#9BBC0F]/[0.06]'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        ach.unlocked
                          ? 'bg-[#0F380F] text-[#9BBC0F]'
                          : 'bg-slate-100 dark:bg-[#11172A] text-slate-400 dark:text-[#6F768C]'
                      }`}
                    >
                      {ach.unlocked ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                        {ach.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
                        {ach.description}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] shrink-0">
                    {ach.category}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#8E9BB2]">
                    <span>
                      Progress: {ach.progress} / {ach.target}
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

                <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                  <span>
                    +{ach.xpReward} XP · +{ach.coinsReward} Coins · {ach.points} Pts
                  </span>
                  {ach.unlockedAt && (
                    <span className="text-[#5A8A18] dark:text-[#9BBC0F]">
                      Unlocked {new Date(ach.unlockedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Achievement History */}
      {recentUnlocks.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#9BBC0F]" />
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Recent Achievement Unlocks
            </h4>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {recentUnlocks.map((u) => (
              <div key={u.key} className="py-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-slate-900 dark:text-[#EAF0FA]">
                  <Sparkles className="w-3.5 h-3.5 text-[#9BBC0F]" />
                  {u.title}
                </span>
                <span className="font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
                  +{u.xpReward} XP · +{u.coinsReward} Coins
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
