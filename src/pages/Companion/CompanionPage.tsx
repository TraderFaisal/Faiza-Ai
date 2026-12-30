import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Briefcase,
  Coffee,
  Compass,
  Feather,
  Flame,
  Flower2,
  Heart,
  Laugh,
  MessageCircle,
  MessageSquarePlus,
  PhoneCall,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  Sun,
  Target,
  Wind,
} from 'lucide-react';
import { HologramStage } from '../../components/Avatar/HologramStage.tsx';
import { FaizaVirtualRoom } from '../../components/Girlfriend/FaizaVirtualRoom.tsx';
import { GirlfriendUltraPanel } from '../../components/Girlfriend/GirlfriendUltraPanel.tsx';
import { ChatComposer } from '../../components/Chat/ChatComposer.tsx';
import { ChatStream } from '../../components/Chat/ChatStream.tsx';
import { SavageMoodCard } from '../../components/Savage/SavageMoodCard.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  GirlfriendEmotionController,
  mapUltraEmotionToEmotionSignal,
} from '../../services/girlfriend/emotionController.ts';
import {
  DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  GIRLFRIEND_AFFECTION_ACTIONS,
  GIRLFRIEND_RITUALS,
  GIRLFRIEND_VOICE_STYLE_PRESETS,
  getDayPeriodInTimezone,
  resolveRoomTimeOfDay,
  runGirlfriendPipeline,
} from '../../services/girlfriend/girlfriendEngine.ts';
import {
  loadGirlfriendEmotionHistory,
  loadGirlfriendGameHistory,
  loadGirlfriendGameScores,
  loadGirlfriendUltraSettings,
  saveGirlfriendEmotionHistory,
  saveGirlfriendGameHistory,
  saveGirlfriendGameScores,
  saveGirlfriendUltraSettings,
} from '../../services/girlfriend/storage.ts';
import type { MiniGameDifficulty, MiniGameHistoryEntry } from '../../services/girlfriend/miniGamesEngine.ts';
import type {
  AvatarAnimationState15,
  AvatarVisualMode,
  ChatMessage,
  CompanionMoodId,
  CompanionPersonalityId,
  GirlfriendAffectionActionId,
  GirlfriendEmotionHistoryEntry,
  GirlfriendEmotionState,
  GirlfriendMiniGameId,
  GirlfriendRitualId,
  GirlfriendUltraEmotionId,
  GirlfriendUltraSettings,
} from '../../types/faiza.ts';

const AVATAR_15_STATES: AvatarAnimationState15[] = [
  'IDLE',
  'LISTENING',
  'THINKING',
  'SPEAKING',
  'HAPPY',
  'EXCITED',
  'CURIOUS',
  'SAD',
  'COMFORTING',
  'SLEEPING',
  'WAKING',
  'BLINKING',
  'SURPRISED',
  'FOCUSED',
  'PROFESSIONAL',
];

const PERSONALITIES: Array<{
  id: CompanionPersonalityId;
  label: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'friendly', label: 'Friendly', tagline: 'Warm everyday conversation', icon: SmileIcon },
  { id: 'calm', label: 'Calm', tagline: 'Unhurried & soothing pace', icon: Wind },
  { id: 'cheerful', label: 'Cheerful', tagline: 'Bright, uplifting energy', icon: Sun },
  { id: 'caring', label: 'Caring', tagline: 'Empathetic & attentive', icon: Heart },
  { id: 'funny', label: 'Funny', tagline: 'Witty & playful banter', icon: Laugh },
  { id: 'intelligent', label: 'Intelligent', tagline: 'Deep thoughtful explorer', icon: Brain },
  { id: 'motivational', label: 'Motivational', tagline: 'Focused gentle momentum', icon: Flame },
  { id: 'custom', label: 'Custom', tagline: 'Your tailored companion tone', icon: Sliders },
];

function SmileIcon({ className }: { className?: string }) {
  return <Sparkles className={className} />;
}

const MOODS: Array<{ id: CompanionMoodId; label: string; prompt: string }> = [
  {
    id: 'happy',
    label: 'Happy',
    prompt: "I'm feeling happy today! Ask me what's going well and let's chat.",
  },
  {
    id: 'calm',
    label: 'Calm',
    prompt: "I'm feeling calm right now. Let's have an easy, peaceful conversation.",
  },
  {
    id: 'tired',
    label: 'Tired',
    prompt: "I'm feeling pretty tired today. Keep things gentle and comforting.",
  },
  {
    id: 'stressed',
    label: 'Stressed',
    prompt: "I'm feeling a bit stressed. Help me talk it through calmly step by step.",
  },
  {
    id: 'sad',
    label: 'Sad',
    prompt: "I'm feeling down right now. Can we just talk gently for a bit?",
  },
  {
    id: 'motivated',
    label: 'Motivated',
    prompt: "I'm feeling motivated today! Help me turn this energy into real progress.",
  },
  {
    id: 'unsure',
    label: 'Unsure',
    prompt: "I'm feeling a little unsure what I want to focus on today. Help me think aloud.",
  },
  {
    id: 'business',
    label: 'Business',
    prompt:
      'Activate Business Brain mode! Think like my CEO strategist & financial advisor—what revenue, marketing, or unit-economics priority should we work on?',
  },
];

const ACTIVITIES: Array<{
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  prompt: string;
}> = [
  {
    id: 'daily_checkin',
    label: 'Daily check-in',
    subtitle: 'Reflect on your day & energy',
    icon: Coffee,
    prompt: "Let's do a quick daily check-in. Ask me how my day is going so far.",
  },
  {
    id: 'talk_about_day',
    label: 'Talk about your day',
    subtitle: 'Unpack highlights or friction',
    icon: MessageCircle,
    prompt: 'I want to talk about how my day went. Listen and ask thoughtful questions.',
  },
  {
    id: 'motivation',
    label: 'Motivation',
    subtitle: 'Gentle clarity & momentum',
    icon: Flame,
    prompt: 'Give me an encouraging, practical boost to start moving on what matters today.',
  },
  {
    id: 'study_buddy',
    label: 'Study buddy',
    subtitle: 'Learn or review together',
    icon: BookOpen,
    prompt: 'Be my study buddy right now. Ask what topic I want to practice or understand.',
  },
  {
    id: 'creative_brainstorming',
    label: 'Creative brainstorming',
    subtitle: 'Explore fresh concepts',
    icon: Sparkles,
    prompt: "Let's brainstorm fresh ideas together. Ask me what domain or project I have in mind.",
  },
  {
    id: 'storytelling',
    label: 'Storytelling',
    subtitle: 'Co-create an interactive story',
    icon: Feather,
    prompt: "Let's co-create a short interactive story. Pitch three quick opening settings.",
  },
  {
    id: 'casual_chat',
    label: 'Casual conversations',
    subtitle: 'Relaxed open banter',
    icon: Compass,
    prompt: "Let's just have a relaxed, interesting casual chat. Pick a fun topic to start.",
  },
  {
    id: 'stress_relief',
    label: 'Stress-relief conversations',
    subtitle: 'Unhurried grounding dialogue',
    icon: Wind,
    prompt: 'Help me slow down and unwind with a calm, grounding conversation.',
  },
  {
    id: 'goals_progress',
    label: 'Goals & progress',
    subtitle: 'Review milestones & next steps',
    icon: Target,
    prompt: "Let's check in on my personal goals and turn one into a small next step.",
  },
  {
    id: 'daily_learning',
    label: 'Daily learning',
    subtitle: 'One curious insight today',
    icon: Brain,
    prompt: 'Teach me one fascinating, useful idea in under 3 minutes and ask my thoughts.',
  },
];

const DAILY_CONVERSATION_PROMPTS = [
  'What is one small win from today worth noticing?',
  'If you could clear one stressor off your plate right now, what would it be?',
  'What curiosity or side project has been on your mind lately?',
  'Do you want calm listening, brainstorming, or a practical plan right now?',
];

export const CompanionPage: React.FC = () => {
  const {
    userProfile,
    firebaseUser,
    preferences,
    updatePreferences,
    jarvisState,
    currentEmotion,
    audioLevel,
    isSpeaking,
    messages,
    avatarGesture,
    setAvatarMode,
    restorePreviousAvatarMode,
    setCallModeOpen,
    activeCompanionMood,
    setActiveCompanionMood,
    activeCompanionActivity,
    setActiveCompanionActivity,
    sendMessage,
    isStreaming,
    createNewConversation,
    setSessionDrawerOpen,
    setActivePage,
    toggleContinuousVoice,
    continuousVoiceActive,
    isBusinessModeActive,
    activateBusinessMode,
    deactivateBusinessMode,
    businessProfile,
    isSavageModeActive,
    activateSavageMode,
    deactivateSavageMode,
    proactiveSuggestions,
    proactiveSuppressedReason,
    refreshProactive,
    speakText,
    stopSpeaking,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [customNoteDraft, setCustomNoteDraft] = useState(
    () => preferences.companionCustomPrompt || ''
  );
  const [savingCustom, setSavingCustom] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [controlsFocused, setControlsFocused] = useState(false);
  const [overrideAvatarState, setOverrideAvatarState] = useState<AvatarAnimationState15 | null>(null);
  const [girlfriendEmotionOverride, setGirlfriendEmotionOverride] =
    useState<GirlfriendEmotionState | null>(null);
  const [companionAvatarMode, setCompanionAvatarMode] = useState<AvatarVisualMode>('girlfriend');
  const [refreshingProactive, setRefreshingProactive] = useState(false);

  // Cute Girlfriend Mode Ultra state & centralized EmotionController
  const [gfSettings, setGfSettings] = useState<GirlfriendUltraSettings>(() =>
    loadGirlfriendUltraSettings()
  );
  const emotionControllerRef = useRef<GirlfriendEmotionController | null>(null);
  if (!emotionControllerRef.current) {
    emotionControllerRef.current = new GirlfriendEmotionController(loadGirlfriendEmotionHistory());
  }
  const [gfEmotionOverride, setGfEmotionOverride] = useState<GirlfriendUltraEmotionId | null>(null);
  const [gfActiveEmotion, setGfActiveEmotion] = useState<GirlfriendUltraEmotionId>('NEUTRAL');
  const [gfActiveIntensity, setGfActiveIntensity] = useState<number>(35);
  const [gfEmotionHistory, setGfEmotionHistory] = useState<GirlfriendEmotionHistoryEntry[]>(() =>
    loadGirlfriendEmotionHistory()
  );
  const [gfGameScores, setGfGameScores] = useState<Record<string, number>>(() =>
    loadGirlfriendGameScores()
  );
  const [gfGameHistory, setGfGameHistory] = useState<MiniGameHistoryEntry[]>(() =>
    loadGirlfriendGameHistory()
  );
  const lastAnalyzedMsgIdRef = useRef<string | null>(null);

  const effectiveStageMode: AvatarVisualMode = isBusinessModeActive
    ? 'businessman'
    : isSavageModeActive
      ? 'savage'
      : companionAvatarMode;

  const recentAssistantTexts = useMemo(
    () =>
      messages
        .filter((m) => m.role === 'assistant' && m.content.trim())
        .slice(-4)
        .map((m) => m.content),
    [messages]
  );

  const applyGirlfriendEmotion = useCallback(
    (
      nextEmotion: GirlfriendUltraEmotionId,
      options: { intensity?: number; reason?: string; force?: boolean } = {}
    ) => {
      const ctrl = emotionControllerRef.current;
      if (!ctrl) return;
      const result = ctrl.transitionTo(nextEmotion, options);
      setGfActiveEmotion(result.emotion);
      setGfActiveIntensity(result.intensity);
      const nextHistory = ctrl.getState().history;
      setGfEmotionHistory(nextHistory);
      saveGirlfriendEmotionHistory(nextHistory);
    },
    []
  );

  const updateGfSettings = useCallback((patch: Partial<GirlfriendUltraSettings>) => {
    setGfSettings((prev) => {
      const next = { ...prev, ...patch };
      saveGirlfriendUltraSettings(next);
      if (typeof patch.floatingCompanionEnabled === 'boolean' && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('faiza-gf-floating-pref', {
            detail: { enabled: patch.floatingCompanionEnabled },
          })
        );
      }
      return next;
    });
  }, []);

  const resetGfSettings = useCallback(() => {
    const next: GirlfriendUltraSettings = {
      ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
      enabledRituals: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.enabledRituals },
    };
    setGfSettings(next);
    saveGirlfriendUltraSettings(next);
    setGfEmotionOverride(null);
    emotionControllerRef.current?.reset();
    setGfActiveEmotion('NEUTRAL');
    setGfActiveIntensity(35);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('faiza-gf-floating-pref', { detail: { enabled: true } })
      );
    }
  }, []);

  const buildUltraContextPayload = useCallback(
    (ritualId?: GirlfriendRitualId) => {
      const { period } = getDayPeriodInTimezone(gfSettings.timezone, new Date(), {
        morningStartHour: gfSettings.morningStartHour,
        afternoonStartHour: gfSettings.afternoonStartHour,
        eveningStartHour: gfSettings.eveningStartHour,
        nightStartHour: gfSettings.nightStartHour,
      });
      return {
        enabled: gfSettings.enabled && effectiveStageMode === 'girlfriend',
        nickname: gfSettings.nickname || 'jaan',
        activeEmotion: gfEmotionOverride || gfActiveEmotion,
        emotionIntensity: gfActiveIntensity,
        dayPeriod: period,
        timezone: gfSettings.timezone,
        proactiveLevel: preferences.quietMode ? 'OFF' : gfSettings.proactiveLevel,
        scoldingLevel: gfSettings.scoldingLevel,
        affectionLevel: gfSettings.affectionLevel,
        jealousyLevel: gfSettings.jealousyLevel,
        humorLevel: gfSettings.humorLevel,
        playfulnessLevel: gfSettings.playfulnessLevel,
        personalityPreset: gfSettings.personalityPreset,
        personalityIntensity: gfSettings.personalityIntensity,
        customPersonalityDesc: gfSettings.customPersonalityDesc,
        roomTheme: gfSettings.roomTheme,
        ritualId,
      };
    },
    [
      effectiveStageMode,
      gfActiveEmotion,
      gfActiveIntensity,
      gfEmotionOverride,
      gfSettings,
      preferences.quietMode,
    ]
  );

  // Live pipeline updates EmotionController when new user messages arrive in Girlfriend Mode
  useEffect(() => {
    if (effectiveStageMode !== 'girlfriend' || gfEmotionOverride) return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user' && m.content.trim());
    if (!lastUser || lastUser.id === lastAnalyzedMsgIdRef.current) return;
    lastAnalyzedMsgIdRef.current = lastUser.id;
    const pipeline = runGirlfriendPipeline({
      text: lastUser.content,
      settings: gfSettings,
      quietMode: preferences.quietMode,
      recentAssistantTexts,
    });
    applyGirlfriendEmotion(pipeline.emotion, {
      intensity: pipeline.intensity,
      reason: `${pipeline.intent} (${pipeline.dayPeriod})`,
      force: pipeline.intent === 'serious_distress' || pipeline.intent === 'emergency_stop',
    });
  }, [
    applyGirlfriendEmotion,
    effectiveStageMode,
    gfEmotionOverride,
    gfSettings,
    messages,
    preferences.quietMode,
    recentAssistantTexts,
  ]);

  const latestAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && messages[i].content.trim()) {
        return messages[i];
      }
    }
    return null;
  }, [messages]);
  const latestAssistantText = latestAssistantMessage?.content || '';

  const resolvedRoomTime = useMemo(
    () =>
      resolveRoomTimeOfDay(gfSettings.roomTimeMode, gfSettings.timezone, new Date(), {
        morningStartHour: gfSettings.morningStartHour,
        afternoonStartHour: gfSettings.afternoonStartHour,
        eveningStartHour: gfSettings.eveningStartHour,
        nightStartHour: gfSettings.nightStartHour,
      }),
    [
      gfSettings.afternoonStartHour,
      gfSettings.eveningStartHour,
      gfSettings.morningStartHour,
      gfSettings.nightStartHour,
      gfSettings.roomTimeMode,
      gfSettings.timezone,
    ]
  );

  const firstName = useMemo(() => {
    const raw = userProfile?.displayName || firebaseUser?.displayName || 'Friend';
    return raw.trim().split(/\s+/)[0] || 'Friend';
  }, [firebaseUser?.displayName, userProfile?.displayName]);

  const activePersonality = (preferences.companionPersonality || 'friendly') as CompanionPersonalityId;
  const companionMemoryOn = preferences.companionMemoryEnabled !== false;

  const handleSelectPersonality = async (id: CompanionPersonalityId) => {
    await updatePreferences({ companionPersonality: id });
  };

  const handleSaveCustomPrompt = async () => {
    setSavingCustom(true);
    try {
      await updatePreferences({
        companionPersonality: 'custom',
        companionCustomPrompt: customNoteDraft.trim(),
      });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2200);
    } finally {
      setSavingCustom(false);
    }
  };

  const handleSelectMood = async (moodId: CompanionMoodId, prompt: string) => {
    if (moodId === 'business') {
      activateBusinessMode({ switchAvatar: true });
      if (!isStreaming) {
        await sendMessage({
          text: prompt,
          companionContext: {
            mode: 'business',
            mood: 'business',
            businessProfile,
          },
        });
      }
      return;
    }

    if (isBusinessModeActive) {
      deactivateBusinessMode();
    }
    if (isSavageModeActive) {
      deactivateSavageMode();
    }
    setActiveCompanionMood(moodId);
    if (!isStreaming) {
      await sendMessage({
        text: prompt,
        companionContext: {
          mode: 'companion',
          personality: activePersonality,
          customNote: preferences.companionCustomPrompt || '',
          mood: moodId,
          activity: activeCompanionActivity || undefined,
          girlfriendUltra: buildUltraContextPayload(),
        },
      });
    }
  };

  const handleSelectActivity = async (activityLabel: string, prompt: string) => {
    setActiveCompanionActivity(activityLabel);
    if (!isStreaming) {
      await sendMessage({
        text: prompt,
        companionContext: {
          mode: 'companion',
          personality: activePersonality,
          customNote: preferences.companionCustomPrompt || '',
          mood: activeCompanionMood || undefined,
          activity: activityLabel,
          girlfriendUltra: buildUltraContextPayload(),
        },
      });
    }
  };

  const handleAffectionAction = (actionId: GirlfriendAffectionActionId, sendToChat: boolean) => {
    const act = GIRLFRIEND_AFFECTION_ACTIONS.find((a) => a.id === actionId);
    if (!act) return;
    setGfEmotionOverride(null);
    applyGirlfriendEmotion(act.emotion, { reason: `Affection: ${act.label}`, force: true });
    if (sendToChat && !isStreaming) {
      void sendMessage({
        text: act.prompt(gfSettings.nickname || 'jaan'),
        companionContext: {
          mode: 'companion',
          personality: activePersonality,
          customNote: preferences.companionCustomPrompt || '',
          girlfriendUltra: buildUltraContextPayload(),
        },
      });
    }
  };

  const handleTriggerRitual = (ritualId: GirlfriendRitualId, sendToChat: boolean) => {
    const ritual = GIRLFRIEND_RITUALS.find((r) => r.id === ritualId);
    if (!ritual) return;
    setGfEmotionOverride(null);
    applyGirlfriendEmotion(ritual.emotion, { reason: `Ritual: ${ritual.label}`, force: true });
    if (sendToChat && !isStreaming) {
      void sendMessage({
        text: ritual.prompt(gfSettings.nickname || 'jaan'),
        companionContext: {
          mode: 'companion',
          personality: activePersonality,
          customNote: preferences.companionCustomPrompt || '',
          girlfriendUltra: buildUltraContextPayload(ritual.id),
        },
      });
    }
  };

  const handleRecordGameResult = (
    gameId: GirlfriendMiniGameId,
    title: string,
    score: number,
    difficulty: MiniGameDifficulty
  ) => {
    setGfGameScores((prev) => {
      const next = { ...prev, [gameId]: Math.max(prev[gameId] || 0, score) };
      saveGirlfriendGameScores(next);
      return next;
    });
    setGfGameHistory((prev) => {
      const entry: MiniGameHistoryEntry = {
        id: `gm-${Date.now()}`,
        gameId,
        title,
        score,
        difficulty,
        playedAt: new Date().toISOString(),
      };
      const next = [entry, ...prev].slice(0, 20);
      saveGirlfriendGameHistory(next);
      return next;
    });
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 faiza-mobile-scroll lg:overflow-hidden bg-[#070810] text-[#F4F6FF]">
      {/* Left / Top Companion Controls Rail (Natural Flow on Mobile, Side Panel on Desktop) */}
      <div
        onFocusCapture={() => setControlsFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setControlsFocused(false);
          }
        }}
        className={`w-full lg:w-[410px] xl:w-[440px] shrink-0 lg:overflow-y-auto lg:overscroll-contain border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A0D16]/90 p-4 sm:p-5 space-y-5 lg:max-h-none ${
          controlsFocused ? '' : "max-lg:[[data-keyboard-open='true']_&]:hidden"
        }`}
      >
        {/* Companion / Girlfriend Mode Hero Stage */}
        <section
          className={`rounded-2xl border p-4 flex flex-col items-center text-center gap-3 transition-colors ${
            effectiveStageMode === 'girlfriend'
              ? 'border-pink-400/35 bg-gradient-to-b from-[#170B1E]/95 via-[#100A19]/92 to-[#0B0914]/95 shadow-[0_0_28px_rgba(244,114,182,0.14)]'
              : 'border-white/10 bg-[#101421]/85'
          }`}
        >
          <div className="w-full flex items-center justify-between gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.18em] ${
                effectiveStageMode === 'girlfriend' ? 'text-pink-300' : 'text-[#67DFFF]'
              }`}
            >
              {effectiveStageMode === 'girlfriend' ? (
                <>
                  <Flower2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                  <span>GIRLFRIEND MODE</span>
                </>
              ) : (
                'COMPANION MODE'
              )}
            </span>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({ companionMemoryEnabled: !companionMemoryOn })
              }
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
                companionMemoryOn
                  ? effectiveStageMode === 'girlfriend'
                    ? 'border-pink-400/45 bg-pink-500/12 text-pink-200'
                    : 'border-[#67DFFF]/45 bg-[#67DFFF]/10 text-[#67DFFF]'
                  : 'border-white/10 bg-[#070810] text-[#A2A8BC]'
              }`}
            >
              Memory {companionMemoryOn ? 'ON' : 'OFF'}
            </button>
          </div>

          {(() => {
            const stageEl = (
              <HologramStage
                mode={effectiveStageMode}
                state={jarvisState}
                emotion={currentEmotion}
                audioLevel={audioLevel}
                isSpeaking={isSpeaking}
                latestReplyText={latestAssistantText}
                girlfriendEmotionOverride={girlfriendEmotionOverride}
                girlfriendUltraEmotion={gfEmotionOverride || gfActiveEmotion}
                girlfriendUltraIntensity={gfActiveIntensity}
                girlfriendBlushIntensity={gfSettings.blushIntensity}
                girlfriendOutfitStyle={gfSettings.outfitStyle}
                girlfriendAvatarScalePct={gfSettings.avatarScalePct}
                girlfriendAnimationEnabled={
                  gfSettings.avatarAnimationEnabled && !gfSettings.reducedMotion
                }
                gesture={avatarGesture}
                overrideAvatarState={overrideAvatarState}
                batterySaver={preferences.batteryOptimizationMode === 'Saver'}
                accentColor={preferences.accentColor}
                animationIntensity={preferences.animationIntensity}
                sizePx={210}
                heightCss="clamp(225px, 34dvh, 295px)"
                showStateBadge
                showModeSwitcher
                onChangeMode={(nextMode) => {
                  setCompanionAvatarMode(nextMode);
                  if (
                    nextMode === 'islamic' ||
                    nextMode === 'businessman' ||
                    nextMode === 'savage'
                  ) {
                    setAvatarMode(nextMode);
                  }
                }}
                onOpenIslamicGuide={() => setActivePage('islamic')}
                onOpenBusinessDashboard={() => setActivePage('business')}
                onOpenSavageStudio={() => setActivePage('savage')}
                onReturnPreviousMode={() => {
                  setCompanionAvatarMode('girlfriend');
                  restorePreviousAvatarMode();
                }}
                onClick={() => setCallModeOpen(true)}
                subtitle={
                  isBusinessModeActive
                    ? 'Business Brain Active — Executive & Financial Mode'
                    : effectiveStageMode === 'girlfriend'
                      ? `Here with you, ${firstName} — ${gfSettings.personalityPreset.replace(/_/g, ' ')}`
                      : `Here with you, ${firstName} — ${activePersonality} tone`
                }
              />
            );
            if (effectiveStageMode === 'girlfriend' && gfSettings.virtualRoomEnabled) {
              return (
                <FaizaVirtualRoom
                  roomTheme={gfSettings.roomTheme}
                  timeOfDay={resolvedRoomTime}
                  wardrobeTheme={gfSettings.wardrobeTheme}
                  accentHex={gfSettings.wardrobeAccentHex}
                  reducedMotion={
                    gfSettings.reducedMotion || preferences.batteryOptimizationMode === 'Saver'
                  }
                  onQuickSwitchRoom={(next) => updateGfSettings({ roomTheme: next })}
                >
                  {stageEl}
                </FaizaVirtualRoom>
              );
            }
            return stageEl;
          })()}

          <div className="w-full grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold hover:opacity-95 transition-opacity ${
                effectiveStageMode === 'girlfriend'
                  ? 'bg-gradient-to-r from-[#F472B6] to-[#C084FC] text-[#140718]'
                  : 'bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810]'
              }`}
            >
              <PhoneCall className="w-4 h-4" />
              <span>Voice Call</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                continuousVoiceActive
                  ? 'border-pink-400 bg-pink-500/15 text-pink-200'
                  : 'border-white/15 bg-[#0A0D16] text-[#F4F6FF] hover:border-pink-400/60'
              }`}
            >
              <MessageCircle className="w-4 h-4 text-purple-300" />
              <span>{continuousVoiceActive ? 'Stop Mic' : 'Hands-Free'}</span>
            </button>
          </div>
        </section>

        {/* Cute Girlfriend Mode Ultra 2.0 Studio */}
        {effectiveStageMode === 'girlfriend' && (
          <GirlfriendUltraPanel
            settings={gfSettings}
            onUpdateSettings={updateGfSettings}
            onResetSettings={resetGfSettings}
            quietMode={Boolean(preferences.quietMode)}
            onToggleQuietMode={() => void updatePreferences({ quietMode: !preferences.quietMode })}
            activeEmotion={gfEmotionOverride || gfActiveEmotion}
            activeIntensity={gfActiveIntensity}
            emotionOverride={gfEmotionOverride}
            onSelectEmotion={(next) => {
              setGfEmotionOverride(next);
              setGirlfriendEmotionOverride(null);
              if (next) {
                applyGirlfriendEmotion(next, { reason: 'manual selection', force: true });
              }
            }}
            emotionHistory={gfEmotionHistory}
            onClearEmotionHistory={() => {
              emotionControllerRef.current?.clearHistory();
              setGfEmotionHistory([]);
              saveGirlfriendEmotionHistory([]);
            }}
            onAffectionAction={handleAffectionAction}
            onTriggerRitual={handleTriggerRitual}
            onTriggerProactive={(prompt, emotion) => {
              applyGirlfriendEmotion(emotion, { reason: 'proactive check-in', force: true });
              if (!isStreaming && !preferences.quietMode) {
                void sendMessage({
                  text: prompt,
                  companionContext: {
                    mode: 'companion',
                    personality: activePersonality,
                    customNote: preferences.companionCustomPrompt || '',
                    girlfriendUltra: buildUltraContextPayload(),
                  },
                });
              }
            }}
            onSendChatPrompt={(prompt, emotion, reason) => {
              applyGirlfriendEmotion(emotion, { reason, force: true });
              if (!isStreaming) {
                void sendMessage({
                  text: prompt,
                  companionContext: {
                    mode: 'companion',
                    personality: activePersonality,
                    customNote: preferences.companionCustomPrompt || '',
                    girlfriendUltra: buildUltraContextPayload(),
                  },
                });
              }
            }}
            onMiniGameReaction={(emotion, reason) => {
              setGfEmotionOverride(null);
              applyGirlfriendEmotion(emotion, { reason, force: true });
            }}
            onPreviewVoice={(text, emotion) => {
              const voicePreset =
                GIRLFRIEND_VOICE_STYLE_PRESETS.find((v) => v.id === gfSettings.voiceStylePreset) ||
                GIRLFRIEND_VOICE_STYLE_PRESETS[0];
              const signal = mapUltraEmotionToEmotionSignal(
                emotion,
                gfActiveIntensity,
                'voice preview'
              );
              signal.speedFactor = Number(
                Math.max(
                  0.75,
                  Math.min(
                    1.32,
                    signal.speedFactor * voicePreset.speedMult * (gfSettings.voiceSpeedPct / 100)
                  )
                ).toFixed(3)
              );
              signal.pitchFactor = Number(
                Math.max(
                  0.84,
                  Math.min(1.28, signal.pitchFactor + gfSettings.pitchOffset + voicePreset.pitchDelta * 0.5)
                ).toFixed(3)
              );
              void speakText(text, signal, true);
            }}
            onStopVoice={() => stopSpeaking()}
            canRegenerateLastReply={Boolean(latestAssistantMessage)}
            onRegenerateLastReply={() => {
              if (!latestAssistantMessage || isStreaming) return;
              void sendMessage({
                text: latestAssistantMessage.content,
                regenerateFromMessageId: latestAssistantMessage.id,
                companionContext: {
                  mode: 'companion',
                  personality: activePersonality,
                  customNote: preferences.companionCustomPrompt || '',
                  girlfriendUltra: buildUltraContextPayload(),
                },
              });
            }}
            onOpenNokiaArcade={() => setActivePage('nokia-games')}
            floatingSide={preferences.floatingSide === 'left' ? 'left' : 'right'}
            onChangeFloatingSide={(side) => void updatePreferences({ floatingSide: side })}
            gameScores={gfGameScores}
            gameHistory={gfGameHistory}
            onRecordGameResult={handleRecordGameResult}
            recentAssistantTexts={recentAssistantTexts}
            isStreaming={isStreaming}
          />
        )}

        {/* 15-State Avatar Showcase */}
        <section className="rounded-2xl border border-white/10 bg-[#101421]/75 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono tracking-[0.16em] text-[#A2A8BC] uppercase">
              15-State Avatar Expressions
            </h2>
            <button
              type="button"
              onClick={() => setOverrideAvatarState(null)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                overrideAvatarState === null
                  ? 'border-[#67DFFF]/60 bg-[#67DFFF]/15 text-[#67DFFF]'
                  : 'border-white/15 text-[#A2A8BC] hover:text-white'
              }`}
            >
              Live Auto
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AVATAR_15_STATES.map((st) => {
              const selected = overrideAvatarState === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setGirlfriendEmotionOverride(null);
                    setOverrideAvatarState((prev) => (prev === st ? null : st));
                  }}
                  className={`px-2 py-1 rounded-md text-[10px] font-mono border transition-colors ${
                    selected
                      ? 'border-[#67DFFF] bg-[#67DFFF]/20 text-[#67DFFF]'
                      : 'border-white/10 bg-[#070810] text-[#A2A8BC] hover:border-[#9870FF]/50 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </section>

        {/* Proactive Intelligence Feed */}
        <section className="rounded-2xl border border-[#9870FF]/30 bg-[#101421]/75 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono tracking-[0.16em] text-[#67DFFF] uppercase">
              Proactive Intelligence
            </h2>
            <button
              type="button"
              disabled={refreshingProactive}
              onClick={() => {
                setRefreshingProactive(true);
                void refreshProactive().finally(() => setRefreshingProactive(false));
              }}
              aria-label="Refresh proactive suggestions"
              className="p-1.5 rounded-lg border border-white/10 bg-[#070810] text-[#A2A8BC] hover:text-[#67DFFF]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingProactive ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {proactiveSuppressedReason ? (
            <p className="text-xs text-[#8E9BB2]">{proactiveSuppressedReason}</p>
          ) : proactiveSuggestions.length === 0 ? (
            <p className="text-xs text-[#8E9BB2]">
              No urgent check-ins right now — FAIZA is quietly watching your schedule.
            </p>
          ) : (
            <div className="space-y-2">
              {proactiveSuggestions.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-xl bg-[#070810]/85 border border-white/10 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-[#F4F6FF]">{s.title}</p>
                  <p className="text-[11px] text-[#A2A8BC] leading-relaxed">{s.message}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (s.actionType === 'open_page' && s.actionTarget) {
                        setActivePage(s.actionTarget);
                      } else if (s.actionType === 'daily_briefing') {
                        setActivePage('tasks');
                      } else {
                        void sendMessage({
                          text: s.actionPrompt || s.message,
                          companionContext: {
                            mode: 'companion',
                            personality: activePersonality,
                            customNote: preferences.companionCustomPrompt || '',
                          },
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#67DFFF]/15 text-[#67DFFF] border border-[#67DFFF]/35 hover:bg-[#67DFFF]/25"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{s.actionLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 8 Functional Companion Personalities */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase">
              Personality Style
            </h2>
            <button
              type="button"
              onClick={() => setActivePage('personality')}
              className="text-xs text-[#67DFFF] hover:underline"
            >
              Fine-tune
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {PERSONALITIES.map((p) => {
              const Icon = p.icon;
              const selected = activePersonality === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void handleSelectPersonality(p.id)}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-colors flex items-start gap-2.5 ${
                    selected
                      ? 'border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]'
                      : 'border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      selected ? 'text-[#67DFFF]' : 'text-[#9870FF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{p.label}</p>
                    <p className="text-[11px] text-[#6F768C] truncate">{p.tagline}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {activePersonality === 'custom' && (
            <div className="p-3 rounded-xl border border-[#9870FF]/35 bg-[#101421] space-y-2">
              <label className="block text-xs font-medium text-[#C4A5FF]">
                Custom Companion Personality Note
              </label>
              <textarea
                rows={2}
                value={customNoteDraft}
                onChange={(e) => setCustomNoteDraft(e.target.value)}
                placeholder="Example: Speak concisely like a calm creative mentor, mix light Bangla warmth..."
                className="w-full rounded-lg bg-[#070810] border border-white/10 p-2.5 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-[#67DFFF]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#67DFFF]">
                  {savedBanner ? 'Saved to profile' : 'Persisted across sessions'}
                </span>
                <button
                  type="button"
                  disabled={savingCustom}
                  onClick={() => void handleSaveCustomPrompt()}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9870FF]/20 border border-[#9870FF]/50 text-xs font-medium text-[#F4F6FF] hover:border-[#67DFFF]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingCustom ? 'Saving...' : 'Save Tone'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 8 Mood Check-ins (including Business Mood) */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase">
            How Are You Feeling? &amp; Mood
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
            {MOODS.map((m) => {
              const isBusiness = m.id === 'business';
              const active = isBusiness
                ? activeCompanionMood === 'business' || isBusinessModeActive
                : activeCompanionMood === m.id && !isSavageModeActive;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void handleSelectMood(m.id, m.prompt)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors text-left flex items-center gap-1.5 ${
                    active
                      ? isBusiness
                        ? 'border-amber-400 bg-gradient-to-r from-[#0B1220] to-[#0E1E1A] text-amber-200'
                        : 'border-[#9870FF] bg-[#9870FF]/15 text-[#F4F6FF]'
                      : isBusiness
                        ? 'border-amber-400/25 bg-[#090F1D] text-amber-100/85 hover:text-amber-200 hover:border-amber-400/60'
                        : 'border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/25'
                  }`}
                >
                  {isBusiness && <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <SavageMoodCard
            active={isSavageModeActive}
            enabled={preferences.savageModeEnabled !== false}
            intensity={preferences.savageIntensity ?? 4}
            onActivateAndOpen={() => {
              if (preferences.savageModeEnabled === false) {
                void updatePreferences({ savageModeEnabled: true });
              }
              activateSavageMode({ switchAvatar: true, navigate: true });
            }}
            onToggleState={() => {
              if (isSavageModeActive) {
                deactivateSavageMode();
              } else {
                if (preferences.savageModeEnabled === false) {
                  void updatePreferences({ savageModeEnabled: true });
                }
                activateSavageMode({ switchAvatar: true });
              }
            }}
          />
        </section>

        {/* 10 Companion Activities */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase">
            Companion Activities
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {ACTIVITIES.map((act) => {
              const Icon = act.icon;
              const active = activeCompanionActivity === act.label;
              return (
                <button
                  key={act.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void handleSelectActivity(act.label, act.prompt)}
                  className={`min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                    active
                      ? 'border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]'
                      : 'border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#101421] border border-white/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#67DFFF]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{act.label}</p>
                    <p className="text-[11px] text-[#6F768C] truncate">{act.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ethical AI Transparency Note */}
        <p className="text-[11px] leading-relaxed text-[#6F768C] border-t border-white/10 pt-3">
          FAIZA is an AI companion designed for supportive conversation, focus, and daily reflection. It does not replace human relationships or provide clinical medical or mental-health care.
        </p>
      </div>

      {/* Right Main Companion Conversation Thread */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 max-lg:min-h-[68dvh] bg-[#070810]">
        {/* Compact Conversation Subheader */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0A0D16]/85 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold text-[#F4F6FF] truncate">
              FAIZA Companion Conversation
            </h1>
            <p className="text-xs text-[#A2A8BC] truncate">
              Tone: <span className="text-[#67DFFF] capitalize">{activePersonality}</span>
              {activeCompanionMood ? ` · Mood: ${activeCompanionMood}` : ''}
              {activeCompanionActivity ? ` · ${activeCompanionActivity}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF]"
            >
              Threads
            </button>
            <button
              type="button"
              onClick={() => {
                void createNewConversation().then(() => setActivePage('companion'));
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#67DFFF]/40 bg-[#101421] text-xs font-medium text-[#67DFFF] hover:border-[#67DFFF]"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New Chat</span>
            </button>
          </div>
        </div>

        {/* Daily Prompt Starters Row */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0A0D16]/45 flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar">
          <span className="text-[11px] font-mono text-[#9870FF] shrink-0">PROMPTS:</span>
          {DAILY_CONVERSATION_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() =>
                void sendMessage({
                  text: prompt,
                  companionContext: {
                    mode: 'companion',
                    personality: activePersonality,
                    customNote: preferences.companionCustomPrompt || '',
                    mood: activeCompanionMood || undefined,
                    activity: activeCompanionActivity || undefined,
                    girlfriendUltra: buildUltraContextPayload(),
                  },
                })
              }
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-[#67DFFF]/50 whitespace-nowrap shrink-0 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <ChatStream
          mobileUnbounded
          onStartEdit={(msg) => {
            setEditingMessage(msg);
            setDraftText(msg.content);
          }}
        />

        <div className="shrink-0 max-lg:sticky max-lg:bottom-0 max-lg:z-20">
          <ChatComposer
            editingMessage={editingMessage}
            onCancelEdit={() => {
              setEditingMessage(null);
              setDraftText('');
            }}
            draftText={draftText}
            setDraftText={setDraftText}
          />
        </div>
      </div>
    </div>
  );
};
