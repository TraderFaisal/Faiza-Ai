import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CalendarClock,
  Clock,
  Coins,
  Flame,
  Gamepad2,
  Heart,
  Maximize2,
  Mic,
  Search,
  Sparkles,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { NokiaPhoneIcon } from '../../components/Nokia/NokiaPhoneIcon.tsx';
import {
  NokiaPhoneConsole,
  type NokiaCompletedRunPayload,
} from '../../components/Nokia/NokiaPhoneConsole.tsx';
import { NokiaGameArtwork } from '../../components/Nokia/NokiaGameArtwork.tsx';
import { FaizaGamingCompanionPanel } from '../../components/Nokia/FaizaGamingCompanionPanel.tsx';
import { LeaderboardTab } from './LeaderboardTab.tsx';
import { MultiplayerTab } from './MultiplayerTab.tsx';
import { AchievementsTab } from './AchievementsTab.tsx';
import { DailyChallengesTab } from './DailyChallengesTab.tsx';
import { GamingProfileTab } from './GamingProfileTab.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import { nokiaAudio } from '../../features/nokiaGames/nokiaAudio.ts';
import { recordGuestArcadeRun } from '../../features/nokiaGames/arcadeGuestStorage.ts';
import {
  loadNokiaDifficulty,
  loadNokiaFavorites,
  loadNokiaGameHistory,
  loadNokiaHighScores,
  saveNokiaDifficulty,
  toggleNokiaFavorite,
  type NokiaGameHistoryEntry,
  type NokiaHighScoreMap,
} from '../../features/nokiaGames/nokiaStorage.ts';
import {
  NOKIA_GAMES_CATALOG,
  type NokiaDifficulty,
  type NokiaGameId,
} from '../../features/nokiaGames/types.ts';
import type { ArcadeSectionTab } from '../../types/faiza.ts';

type ArcadeFilter = 'ALL' | 'FAVORITES' | 'Arcade' | 'Puzzle' | 'Sports' | 'Action';

const SECTION_TABS: Array<{ id: ArcadeSectionTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Arcade Home', icon: Gamepad2 },
  { id: 'companion', label: 'Gaming Companion', icon: Sparkles },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'multiplayer', label: 'Multiplayer', icon: Swords },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'daily', label: 'Daily Challenges', icon: CalendarClock },
  { id: 'profile', label: 'Gaming Profile', icon: User },
];

const FILTER_TABS: Array<{ id: ArcadeFilter; label: string }> = [
  { id: 'ALL', label: 'All Games' },
  { id: 'FAVORITES', label: 'Favorites' },
  { id: 'Arcade', label: 'Arcade' },
  { id: 'Puzzle', label: 'Puzzle' },
  { id: 'Sports', label: 'Sports' },
  { id: 'Action', label: 'Action' },
];

const DIFFICULTY_OPTIONS: Array<{ id: NokiaDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
];

export const NokiaGamesPage: React.FC = () => {
  const {
    firebaseUser,
    setActivePage,
    nokiaSelectedGame,
    nokiaLaunchNonce,
    nokiaControlCommand,
    nokiaControlNonce,
    nokiaActiveTab,
    setNokiaActiveTab,
    openNokiaGames,
    setNokiaTelemetry,
    arcadeProfile,
    setArcadeProfile,
    refreshArcadeProfile,
  } = useFaiza();
  const isSignedIn = Boolean(firebaseUser);
  const uid = firebaseUser?.uid ?? null;

  const [highScores, setHighScores] = useState<NokiaHighScoreMap>(() => loadNokiaHighScores());
  const [difficulty, setDifficulty] = useState<NokiaDifficulty>(() => loadNokiaDifficulty());
  const [favorites, setFavorites] = useState<NokiaGameId[]>(() => loadNokiaFavorites());
  const [history, setHistory] = useState<NokiaGameHistoryEntry[]>(() => loadNokiaGameHistory());
  const [filterTab, setFilterTab] = useState<ArcadeFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unlockToast, setUnlockToast] = useState<string | null>(null);

  useEffect(() => {
    void refreshArcadeProfile();
  }, [refreshArcadeProfile, uid]);

  const showUnlockToast = useCallback((msg: string) => {
    nokiaAudio.unlock();
    nokiaAudio.playStartupJingle();
    setUnlockToast(msg);
    window.setTimeout(() => {
      setUnlockToast((prev) => (prev === msg ? null : prev));
    }, 5500);
  }, []);

  const handleRunComplete = useCallback(
    async (run: NokiaCompletedRunPayload) => {
      if (isSignedIn && run.sessionToken) {
        try {
          const res = await apiClient.submitArcadeSession({
            sessionToken: run.sessionToken,
            gameId: run.gameId,
            difficulty: run.difficulty,
            score: run.score,
            won: run.won,
            durationSec: run.durationSec,
            livesRemaining: run.livesRemaining,
            levelsCleared: run.levelsCleared,
          });
          setArcadeProfile(res.profile);

          if (res.newlyUnlockedAchievements.length > 0) {
            showUnlockToast(
              `Achievement Unlocked: ${res.newlyUnlockedAchievements
                .map((a) => `${a.title} (+${a.xpReward} XP)`)
                .join(', ')}`
            );
          } else if (res.completedDailyChallenges.length > 0) {
            showUnlockToast(
              `Daily Mission Complete: ${res.completedDailyChallenges
                .map((d) => `${d.title} (+${d.coinsReward} Coins)`)
                .join(', ')}`
            );
          }
          return;
        } catch {
          // Fall back gracefully if offline / expired token
        }
      }

      const guestUpdated = recordGuestArcadeRun({
        gameId: run.gameId,
        score: run.score,
        won: run.won,
      });
      setArcadeProfile(guestUpdated);
    },
    [isSignedIn, setArcadeProfile, showUnlockToast]
  );

  const handleDifficultyChange = (next: NokiaDifficulty) => {
    setDifficulty(next);
    saveNokiaDifficulty(next);
  };

  const handleToggleFavorite = (gameId: NokiaGameId, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites(toggleNokiaFavorite(gameId));
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NOKIA_GAMES_CATALOG.filter((game) => {
      if (filterTab === 'FAVORITES' && !favorites.includes(game.id)) return false;
      if (filterTab === 'Action') {
        if (game.genre !== 'Shooter' && game.genre !== 'Platformer' && game.genre !== 'Racing') {
          return false;
        }
      } else if (
        filterTab !== 'ALL' &&
        filterTab !== 'FAVORITES' &&
        game.genre !== filterTab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.subtitle.toLowerCase().includes(q) ||
        game.genre.toLowerCase().includes(q)
      );
    });
  }, [favorites, filterTab, searchQuery]);

  const handleLaunchGame = (gameId: NokiaGameId) => {
    openNokiaGames(gameId);
  };

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll bg-[#F4F7FB] dark:bg-[#070911] p-3.5 sm:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Arcade Header + Player Level Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl border border-[#8BC34A]/45 bg-[#9BBC0F]/20 flex items-center justify-center text-[#5A8A18] dark:text-[#9BBC0F] shrink-0">
              <NokiaPhoneIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#EAF0FA]">
                Nokia Retro Arcade
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2] mt-0.5">
                9 classic games · Live Multiplayer · Global Leaderboard · FAIZA Gaming Companion
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {arcadeProfile && (
              <button
                type="button"
                onClick={() => setNokiaActiveTab('profile')}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] hover:border-[#8BC34A]/60 flex items-center gap-3 text-xs font-mono tabular-nums"
              >
                <span className="font-bold text-[#5A8A18] dark:text-[#9BBC0F]">
                  LV.{arcadeProfile.level}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Coins className="w-3.5 h-3.5" />
                  {arcadeProfile.faizaCoins}
                </span>
                <span className="inline-flex items-center gap-1 text-orange-400">
                  <Flame className="w-3.5 h-3.5" />
                  {arcadeProfile.dailyStreak}d
                </span>
                <span className="text-slate-500 dark:text-[#8E9BB2] hidden sm:inline">
                  Rank #{arcadeProfile.globalRank}
                </span>
              </button>
            )}

            {nokiaActiveTab === 'home' && (
              <>
                <div
                  role="group"
                  aria-label="Arcade difficulty"
                  className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-[#0D1322] border border-slate-200 dark:border-white/10"
                >
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleDifficultyChange(opt.id)}
                        className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-white dark:bg-[#19233D] text-slate-900 dark:text-[#9BBC0F] shadow-xs'
                            : 'text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#8BC34A]/50 bg-[#9BBC0F]/15 text-xs font-semibold text-[#4B7514] dark:text-[#9BBC0F] hover:bg-[#9BBC0F]/25 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setActivePage('hud')}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] text-xs font-medium text-slate-700 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit Arcade</span>
            </button>
          </div>
        </div>

        {/* 7-Section Ecosystem Navigation Bar */}
        <nav
          aria-label="Nokia Arcade Sections"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {SECTION_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = nokiaActiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNokiaActiveTab(tab.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border inline-flex items-center gap-2 transition-colors ${
                  active
                    ? 'border-[#8BC34A] bg-[#0F380F] text-[#9BBC0F]'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Animated Achievement / Daily Challenge Unlock Notification */}
        {unlockToast && (
          <div
            role="status"
            className="rounded-xl border border-[#8BC34A] bg-[#0F380F] text-[#9BBC0F] px-4 py-3 flex items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
              <Award className="w-5 h-5 shrink-0" />
              <span>{unlockToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setUnlockToast(null)}
              aria-label="Dismiss notification"
              className="p-1 hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Section 1: Arcade Home (9 Games + Console + Companion Dock) */}
        {nokiaActiveTab === 'home' && (
          <>
            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {FILTER_TABS.map((tab) => {
                  const active = filterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                        active
                          ? 'border-[#8BC34A]/65 bg-[#9BBC0F]/15 text-slate-900 dark:text-[#EAF0FA]'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                      {tab.id === 'FAVORITES' ? ` (${favorites.length})` : ''}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#6F768C]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find a Nokia game..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] text-xs text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none focus:border-[#8BC34A]"
                />
              </div>
            </div>

            {/* 9 Classic Games Selection Grid */}
            {filteredGames.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-8 text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
                No games match your current filter. Switch to All Games to view all 9 classics.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredGames.map((game) => {
                  const isSelected = nokiaSelectedGame === game.id;
                  const isFav = favorites.includes(game.id);
                  const catalogIdx = NOKIA_GAMES_CATALOG.findIndex((g) => g.id === game.id);

                  return (
                    <div
                      key={game.id}
                      onClick={() => handleLaunchGame(game.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleLaunchGame(game.id);
                        }
                      }}
                      className={`rounded-xl border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'border-[#8BC34A]/75 bg-[#9BBC0F]/10'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] hover:border-[#8BC34A]/55'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <NokiaGameArtwork gameId={game.id} className="w-10 h-10" />
                          <div className="min-w-0">
                            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] truncate">
                              0{catalogIdx + 1}. {game.title}
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums">
                              {game.genre} · Best {highScores[game.id]}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={isFav ? `Remove ${game.title} from favorites` : `Favorite ${game.title}`}
                          onClick={(e) => handleToggleFavorite(game.id, e)}
                          className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg transition-colors ${
                            isFav
                              ? 'text-rose-500 hover:bg-rose-500/10'
                              : 'text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-white/5'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-[#A2A8BC] leading-relaxed">
                        {game.subtitle}
                      </p>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#8E9BB2]">
                          <Trophy className="w-3.5 h-3.5 text-amber-400" />
                          High Score: {highScores[game.id]}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLaunchGame(game.id);
                          }}
                          className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold hover:opacity-90 whitespace-nowrap"
                        >
                          Play
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Active Nokia 3310 Handset Stage */}
            {!isFullscreen && (
              <div className="pt-2 space-y-5">
                <NokiaPhoneConsole
                  requestedGame={nokiaSelectedGame}
                  launchNonce={nokiaLaunchNonce}
                  difficulty={difficulty}
                  controlCommand={nokiaControlCommand}
                  controlNonce={nokiaControlNonce}
                  fullscreen={false}
                  onToggleFullscreen={() => setIsFullscreen(true)}
                  onHighScoresChange={setHighScores}
                  onHistoryUpdate={setHistory}
                  onTelemetryChange={setNokiaTelemetry}
                  onRunComplete={handleRunComplete}
                />

                {/* Live FAIZA Gaming Companion Dock */}
                <FaizaGamingCompanionPanel difficulty={difficulty} compact />
              </div>
            )}

            {/* Play History & Voice Commands */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#689F38] dark:text-[#9BBC0F]" />
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                      Recent Game History
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#8E9BB2]">
                    {history.length} Sessions
                  </span>
                </div>

                {history.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-2">
                    Finish a round in any of the 9 arcade titles to log your scores and difficulty here.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/5 max-h-44 overflow-y-auto">
                    {history.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-[#EAF0FA] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                            {item.difficulty} ·{' '}
                            {item.outcome === 'completed' ? 'Victory' : 'Finished'}
                          </p>
                        </div>
                        <span className="font-mono font-bold tabular-nums text-[#5A8A18] dark:text-[#9BBC0F] shrink-0">
                          {item.score} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-[#689F38] dark:text-[#9BBC0F]" />
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                    FAIZA Voice Arcade Commands
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  Say or type commands anytime in FAIZA chat or voice call:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono text-slate-700 dark:text-[#CBD5EA]">
                  <span>&ldquo;Faiza, open Nokia games&rdquo;</span>
                  <span>&ldquo;Faiza, play Snake&rdquo;</span>
                  <span>&ldquo;Faiza, give me a gaming tip&rdquo;</span>
                  <span>&ldquo;Faiza, how is my score?&rdquo;</span>
                  <span>&ldquo;Faiza, help me win&rdquo;</span>
                  <span>&ldquo;Faiza, explain this game&rdquo;</span>
                  <span>&ldquo;Faiza, open leaderboard&rdquo;</span>
                  <span>&ldquo;Faiza, open multiplayer&rdquo;</span>
                  <span>&ldquo;Faiza, open daily challenges&rdquo;</span>
                  <span>&ldquo;Faiza, stop / resume commentary&rdquo;</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Section 2: FAIZA Gaming Companion */}
        {nokiaActiveTab === 'companion' && (
          <FaizaGamingCompanionPanel difficulty={difficulty} />
        )}

        {/* Section 3: Global Leaderboard */}
        {nokiaActiveTab === 'leaderboard' && <LeaderboardTab />}

        {/* Section 4: Real-Time Multiplayer Arena */}
        {nokiaActiveTab === 'multiplayer' && (
          <MultiplayerTab
            onProfileUpdated={setArcadeProfile}
            onUnlockToast={showUnlockToast}
          />
        )}

        {/* Section 5: Achievements Showcase */}
        {nokiaActiveTab === 'achievements' && <AchievementsTab profile={arcadeProfile} />}

        {/* Section 6: Daily Challenges */}
        {nokiaActiveTab === 'daily' && (
          <DailyChallengesTab onPlayGame={(gid) => handleLaunchGame(gid)} />
        )}

        {/* Section 7: Unified Gaming Profile */}
        {nokiaActiveTab === 'profile' && (
          <GamingProfileTab
            profile={arcadeProfile}
            onProfileUpdated={setArcadeProfile}
          />
        )}
      </div>

      {/* Fullscreen Arcade Overlay */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Nokia Retro Arcade Fullscreen"
          className="fixed inset-0 z-50 bg-[#05070E]/96 backdrop-blur-md overflow-y-auto overscroll-contain p-4 sm:p-6 flex flex-col"
        >
          <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-2.5">
              <NokiaPhoneIcon className="w-5 h-5 text-[#9BBC0F]" />
              <span className="font-display text-base font-bold text-white">
                Nokia Retro Arcade
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="min-h-[42px] px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>Exit Fullscreen</span>
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <NokiaPhoneConsole
              requestedGame={nokiaSelectedGame}
              launchNonce={nokiaLaunchNonce}
              difficulty={difficulty}
              controlCommand={nokiaControlCommand}
              controlNonce={nokiaControlNonce}
              fullscreen={true}
              onToggleFullscreen={() => setIsFullscreen(false)}
              onHighScoresChange={setHighScores}
              onHistoryUpdate={setHistory}
              onTelemetryChange={setNokiaTelemetry}
              onRunComplete={handleRunComplete}
            />
          </div>
        </div>
      )}
    </div>
  );
};
