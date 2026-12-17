import React, { useEffect, useState } from 'react';
import { Award, Check, Coins, Flame, Gamepad2, Save, Swords, Trophy, User } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { NOKIA_GAMES_CATALOG } from '../../features/nokiaGames/types.ts';
import type { ArcadePlayerProfileData } from '../../types/faiza.ts';

interface GamingProfileTabProps {
  profile: ArcadePlayerProfileData | null;
  onProfileUpdated: (profile: ArcadePlayerProfileData) => void;
}

export const GamingProfileTab: React.FC<GamingProfileTabProps> = ({
  profile,
  onProfileUpdated,
}) => {
  const { firebaseUser } = useFaiza();
  const [username, setUsername] = useState(profile?.username || 'Player');
  const [favoriteGameId, setFavoriteGameId] = useState(profile?.favoriteGameId || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setFavoriteGameId(profile.favoriteGameId || '');
    }
  }, [profile]);

  if (!profile) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
        Loading Gaming Profile...
      </div>
    );
  }

  const xpPct =
    profile.xpNeededForNext > 0
      ? Math.min(100, Math.round((profile.xpIntoLevel / profile.xpNeededForNext) * 100))
      : 0;
  const unlockedAchievements = profile.achievements.filter((a) => a.unlocked);
  const favMeta = NOKIA_GAMES_CATALOG.find((g) => g.id === profile.favoriteGameId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      const res = await apiClient.updateArcadeProfile({
        username: username.trim() || profile.username,
        favoriteGameId: favoriteGameId || null,
      });
      onProfileUpdated(res.profile);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save arcade profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Player Identity + Level XP Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#0F380F] border-2 border-[#9BBC0F]/60 text-[#9BBC0F] font-display text-xl font-bold flex items-center justify-center shrink-0 uppercase">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.username}
                  className="w-full h-full object-cover rounded-2xl"
                />
              ) : (
                profile.username.slice(0, 2)
              )}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#EAF0FA]">
                  {profile.username}
                </h2>
                <span className="font-mono text-xs font-bold text-[#5A8A18] dark:text-[#9BBC0F]">
                  LV.{profile.level}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5 tabular-nums">
                Global Rank #{profile.globalRank} · {profile.totalScore.toLocaleString()} Total Points ·{' '}
                {favMeta ? `Favorite: ${favMeta.title}` : `${profile.playedGames.length}/9 Titles Played`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              <span>{profile.faizaCoins.toLocaleString()} FAIZA Coins</span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-400 inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4" />
              <span>{profile.dailyStreak}d Streak</span>
            </div>
          </div>
        </div>

        {/* XP Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-[#8E9BB2]">
            <span>Level {profile.level} Experience</span>
            <span>
              {profile.xpIntoLevel} / {profile.xpNeededForNext} XP ({profile.xp.toLocaleString()} Total XP)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#11172A] overflow-hidden">
            <div
              className="h-full bg-[#689F38] dark:bg-[#9BBC0F] transition-all duration-300"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] inline-flex items-center gap-1.5">
            <Gamepad2 className="w-3.5 h-3.5" />
            Games Played
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {profile.totalGamesPlayed}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] inline-flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            Wins & Win Rate
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {profile.totalWins}{' '}
            <span className="text-sm font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
              ({profile.winRate}%)
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] inline-flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-cyan-400" />
            Multiplayer
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {profile.multiplayerWins}W / {profile.multiplayerMatches}M
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4">
          <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-[#8E9BB2] inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#9BBC0F]" />
            Achievements
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-[#EAF0FA] mt-1 tabular-nums">
            {unlockedAchievements.length} / {profile.achievements.length}
          </p>
        </div>
      </div>

      {/* Edit Profile Settings */}
      {Boolean(firebaseUser) && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#9BBC0F]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
              Customize Player Identity
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                Arcade Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={2}
                maxLength={28}
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs text-slate-900 dark:text-[#EAF0FA]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                Favorite Nokia Game
              </label>
              <select
                value={favoriteGameId}
                onChange={(e) => setFavoriteGameId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs text-slate-900 dark:text-[#EAF0FA]"
              >
                <option value="">Auto-detect from play history</option>
                {NOKIA_GAMES_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {saveError && (
            <p className="text-xs text-rose-400">{saveError}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-4 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Unlocked Achievements Showcase */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#EAF0FA]">
            Achievements Showcase
          </h3>
          <span className="font-mono text-xs text-[#5A8A18] dark:text-[#9BBC0F]">
            {profile.achievementPoints} Points
          </span>
        </div>

        {unlockedAchievements.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-2">
            Complete runs in the Nokia Retro Arcade to unlock badges for your showcase.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {unlockedAchievements.map((a) => (
              <div
                key={a.key}
                className="rounded-lg border border-[#8BC34A]/45 bg-[#9BBC0F]/10 p-3 space-y-1"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-[#EAF0FA]">{a.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">{a.description}</p>
                <p className="text-[10px] font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
                  {a.category} · {a.points} Pts
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
