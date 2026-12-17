import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  HelpCircle,
  Lightbulb,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import { NOKIA_GAMES_CATALOG, type NokiaDifficulty } from '../../features/nokiaGames/types.ts';
import type { EmotionSignal, JarvisState } from '../../types/faiza.ts';

interface FaizaGamingCompanionPanelProps {
  difficulty: NokiaDifficulty;
  compact?: boolean;
}

const LOCAL_TIPS: Record<string, string> = {
  snake: 'Hug the outer walls cleanly when your snake grows long so the center stays open.',
  'space-impact': 'Stay near the left column to dodge red beams early and save missiles for the boss.',
  bounce: 'Hold jump slightly early before bounce pads to clear spiked gaps in one arc.',
  tetris: 'Keep your stack flat and leave one vertical shaft open for 4-line clears.',
  'car-racing': 'Save nitro for empty lanes and shift lanes early before traffic pairs align.',
  'pixel-soccer': 'Angle your dribble diagonally and press 5 right when the keeper steps wide.',
  'ping-pong': 'Catch the ball near your paddle edge for sharp diagonal angles the CPU misses.',
  'brick-breaker': 'Break a side column first so the ball bounces above the top wall automatically.',
  'memory-match': 'Scan pairs row-by-row cleanly; tap key 1 for a quick peek if two pairs slip.',
};

export const FaizaGamingCompanionPanel: React.FC<FaizaGamingCompanionPanelProps> = ({
  difficulty,
  compact = false,
}) => {
  const {
    firebaseUser,
    nokiaTelemetry,
    nokiaCompanionSignal,
    nokiaCompanionMuted,
    setNokiaCompanionMuted,
    arcadeProfile,
    setArcadeProfile,
    speakText,
    stopSpeaking,
    isSpeaking,
    audioLevel,
    preferences,
  } = useFaiza();
  const isSignedIn = Boolean(firebaseUser);

  const [commentText, setCommentText] = useState<string>(
    'Ready in your corner! Launch any Nokia classic or ask me for tips anytime.'
  );
  const [emotionMood, setEmotionMood] = useState<string>('helpful');
  const [loading, setLoading] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [frequency, setFrequency] = useState<'low' | 'normal' | 'high'>(
    arcadeProfile?.companionFrequency || 'normal'
  );
  const [language, setLanguage] = useState<string>(arcadeProfile?.companionLanguage || 'Auto');

  const lastSignalNonceRef = useRef<number>(0);
  const lastMilestoneScoreRef = useRef<number>(0);
  const lastScreenRef = useRef<string>(nokiaTelemetry.screenState);
  const lastSpokenAtRef = useRef<number>(0);

  useEffect(() => {
    if (arcadeProfile) {
      setFrequency(arcadeProfile.companionFrequency || 'normal');
      setLanguage(arcadeProfile.companionLanguage || 'Auto');
    }
  }, [arcadeProfile?.companionFrequency, arcadeProfile?.companionLanguage]);

  const nokiaTelemetryRef = useRef(nokiaTelemetry);
  nokiaTelemetryRef.current = nokiaTelemetry;

  const gameTitle =
    NOKIA_GAMES_CATALOG.find((g) => g.id === nokiaTelemetry.gameId)?.title ||
    nokiaTelemetry.gameId;

  const requestCommentary = useCallback(
    async (
      trigger: string,
      playerMessage?: string,
      opts?: { speak?: boolean }
    ) => {
      const telemetry = nokiaTelemetryRef.current;
      const activeTitle =
        NOKIA_GAMES_CATALOG.find((g) => g.id === telemetry.gameId)?.title || telemetry.gameId;
      setLoading(true);
      try {
        let replyText = '';
        let nextMood = 'helpful';

        if (isSignedIn) {
          const res = await apiClient.getArcadeCompanionComment({
            gameId: telemetry.gameId,
            trigger,
            score: telemetry.score,
            lives: telemetry.lives ?? null,
            level: telemetry.level ?? null,
            difficulty,
            playerMessage,
            language,
          });
          replyText = res.text;
          nextMood = res.emotion;
        } else {
          const tip = LOCAL_TIPS[telemetry.gameId] || LOCAL_TIPS.snake;
          replyText =
            trigger === 'score_check'
              ? `You're at ${telemetry.score} points in ${activeTitle}. Stay focused!`
              : trigger === 'game_over'
                ? `Nice round! You scored ${telemetry.score} points in ${activeTitle}. Ready for a rematch?`
                : tip;
        }

        setCommentText(replyText);
        setEmotionMood(nextMood);
        const shouldSpeak =
          opts?.speak !== false && !nokiaCompanionMuted && !preferences.quietMode;
        if (shouldSpeak && replyText) {
          lastSpokenAtRef.current = Date.now();
          void speakText(replyText, undefined, true);
        }
      } catch {
        const tip = LOCAL_TIPS[telemetry.gameId] || LOCAL_TIPS.snake;
        setCommentText(tip);
      } finally {
        setLoading(false);
      }
    },
    [
      difficulty,
      isSignedIn,
      language,
      nokiaCompanionMuted,
      preferences.quietMode,
      speakText,
    ]
  );

  // React to explicit companion voice commands ("Faiza, give me a gaming tip", etc.)
  useEffect(() => {
    if (!nokiaCompanionSignal || nokiaCompanionSignal.nonce === lastSignalNonceRef.current) {
      return;
    }
    lastSignalNonceRef.current = nokiaCompanionSignal.nonce;
    void requestCommentary(nokiaCompanionSignal.trigger, nokiaCompanionSignal.playerMessage, {
      speak: !nokiaCompanionMuted,
    });
  }, [nokiaCompanionMuted, nokiaCompanionSignal, requestCommentary]);

  // Automatic real-time score announcements based on frequency setting
  useEffect(() => {
    if (nokiaCompanionMuted) return;

    const prevScreen = lastScreenRef.current;
    const curScreen = nokiaTelemetry.screenState;
    lastScreenRef.current = curScreen;

    const minCooldownMs =
      frequency === 'high' ? 14_000 : frequency === 'normal' ? 28_000 : 50_000;
    const milestoneStep = frequency === 'high' ? 100 : frequency === 'normal' ? 200 : 400;

    if (prevScreen !== 'PLAYING' && curScreen === 'PLAYING') {
      lastMilestoneScoreRef.current = 0;
      if (frequency !== 'low' && Date.now() - lastSpokenAtRef.current > 10_000) {
        void requestCommentary('game_start');
      }
      return;
    }

    if (prevScreen === 'PLAYING' && curScreen === 'GAME_OVER') {
      void requestCommentary('game_over');
      return;
    }

    if (
      curScreen === 'PLAYING' &&
      nokiaTelemetry.score >= lastMilestoneScoreRef.current + milestoneStep &&
      Date.now() - lastSpokenAtRef.current >= minCooldownMs
    ) {
      lastMilestoneScoreRef.current = nokiaTelemetry.score;
      void requestCommentary('score_milestone');
    }
  }, [frequency, nokiaCompanionMuted, nokiaTelemetry.score, nokiaTelemetry.screenState, requestCommentary]);

  const handleToggleCommentary = () => {
    const nextMuted = !nokiaCompanionMuted;
    setNokiaCompanionMuted(nextMuted);
    if (nextMuted) {
      stopSpeaking();
    }
    if (isSignedIn) {
      void apiClient
        .updateArcadeProfile({ companionEnabled: !nextMuted })
        .then((res) => setArcadeProfile(res.profile))
        .catch(() => undefined);
    }
  };

  const handleFrequencyChange = (next: 'low' | 'normal' | 'high') => {
    setFrequency(next);
    if (isSignedIn) {
      void apiClient
        .updateArcadeProfile({ companionFrequency: next })
        .then((res) => setArcadeProfile(res.profile))
        .catch(() => undefined);
    }
  };

  const handleLanguageChange = (next: string) => {
    setLanguage(next);
    if (isSignedIn) {
      void apiClient
        .updateArcadeProfile({ companionLanguage: next })
        .then((res) => setArcadeProfile(res.profile))
        .catch(() => undefined);
    }
  };

  const handleAskCompanion = (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || loading) return;
    setQuestionInput('');
    void requestCommentary('custom', q);
  };

  const coreState: JarvisState = isSpeaking
    ? 'SPEAKING'
    : loading
      ? 'THINKING'
      : nokiaTelemetry.screenState === 'PLAYING'
        ? 'LISTENING'
        : 'IDLE';

  const coreEmotion: EmotionSignal = {
    emotion:
      emotionMood === 'excited' || emotionMood === 'proud'
        ? 'EXCITED'
        : emotionMood === 'cheering'
          ? 'HAPPY'
          : emotionMood === 'playful'
            ? 'PLAYFUL'
            : 'CALM',
    intensity: 0.75,
    intensityLabel: 'Moderate',
    expression: emotionMood,
    speedFactor: 1,
    pitchFactor: 1,
    voiceStyleHint: 'energetic friendly gamer coach',
    orbTone: emotionMood === 'excited' ? 'emerald' : emotionMood === 'playful' ? 'violet' : 'cyan',
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3.5">
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 shrink-0 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#090D18] border border-[#8BC34A]/35 overflow-hidden">
            <div className="scale-[0.48]">
              <FaizaCore
                state={coreState}
                emotion={coreEmotion}
                audioLevel={audioLevel}
                size="sm"
                accentColor={preferences.accentColor}
                animationIntensity={preferences.animationIntensity}
                variant={preferences.uiDesign}
              />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-[#EAF0FA]">
                FAIZA Gaming Companion
              </h3>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A8A18] dark:text-[#9BBC0F]">
                {isSpeaking
                  ? 'Speaking'
                  : loading
                    ? 'Thinking'
                    : nokiaTelemetry.screenState === 'PLAYING'
                      ? 'Watching Live'
                      : 'Ready'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5 tabular-nums">
              {gameTitle} · Score {nokiaTelemetry.score}
              {typeof nokiaTelemetry.level === 'number' ? ` · L${nokiaTelemetry.level}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleCommentary}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              !nokiaCompanionMuted
                ? 'border-[#8BC34A]/60 bg-[#9BBC0F]/15 text-[#4B7514] dark:text-[#9BBC0F]'
                : 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#11172A] text-slate-600 dark:text-[#8E9BB2]'
            }`}
          >
            {nokiaCompanionMuted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>{nokiaCompanionMuted ? 'Commentary Off' : 'Voice Commentary On'}</span>
          </button>

          <select
            aria-label="Commentary frequency"
            value={frequency}
            onChange={(e) => handleFrequencyChange(e.target.value as 'low' | 'normal' | 'high')}
            className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs font-medium text-slate-800 dark:text-[#EAF0FA]"
          >
            <option value="low">Quiet (Low)</option>
            <option value="normal">Balanced</option>
            <option value="high">Hype (High)</option>
          </select>

          <select
            aria-label="Companion language"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs font-medium text-slate-800 dark:text-[#EAF0FA]"
          >
            <option value="Auto">Auto (EN / BN)</option>
            <option value="English">English</option>
            <option value="Banglish">Banglish</option>
            <option value="Bangla">বাংলা</option>
          </select>
        </div>
      </div>

      {/* Live Commentary Speech Output */}
      <div className="rounded-lg border border-[#8BC34A]/30 bg-[#9BBC0F]/[0.06] px-4 py-3 text-xs sm:text-sm text-slate-800 dark:text-[#EAF0FA] leading-relaxed">
        {loading ? (
          <span className="font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
            FAIZA is analyzing your board state...
          </span>
        ) : (
          commentText
        )}
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void requestCommentary('tip')}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#8BC34A]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center gap-1.5"
        >
          <Lightbulb className="w-3.5 h-3.5 text-[#9BBC0F]" />
          <span>Gaming Tip</span>
        </button>

        <button
          type="button"
          onClick={() => void requestCommentary('score_check')}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#8BC34A]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center gap-1.5"
        >
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>Check My Score</span>
        </button>

        <button
          type="button"
          onClick={() => void requestCommentary('help_win')}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#8BC34A]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Help Me Win</span>
        </button>

        <button
          type="button"
          onClick={() => void requestCommentary('explain')}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#8BC34A]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center gap-1.5"
        >
          <HelpCircle className="w-3.5 h-3.5 text-violet-400" />
          <span>Explain Game</span>
        </button>
      </div>

      {/* Direct Question Bar */}
      {!compact && (
        <form onSubmit={handleAskCompanion} className="flex items-center gap-2">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={`Ask FAIZA about ${gameTitle} strategy in English, Bangla, or Banglish...`}
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] text-xs sm:text-sm text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#8BC34A]"
          />
          <button
            type="submit"
            disabled={loading || !questionInput.trim()}
            className="min-h-[42px] px-4 rounded-lg bg-[#0F380F] text-[#9BBC0F] text-xs font-bold hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask FAIZA</span>
          </button>
        </form>
      )}
    </div>
  );
};
