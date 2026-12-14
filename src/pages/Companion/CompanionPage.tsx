import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  Briefcase,
  Coffee,
  Compass,
  Feather,
  Flame,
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
import { ChatComposer } from '../../components/Chat/ChatComposer.tsx';
import { ChatStream } from '../../components/Chat/ChatStream.tsx';
import { SavageMoodCard } from '../../components/Savage/SavageMoodCard.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type {
  AvatarAnimationState15,
  ChatMessage,
  CompanionMoodId,
  CompanionPersonalityId,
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
    avatarGesture,
    avatarMode,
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
  const [refreshingProactive, setRefreshingProactive] = useState(false);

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
        },
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#070810] text-[#F4F6FF]">
      {/* Left / Top Companion Controls Rail (Scrollable on Mobile, Side Panel on Desktop) */}
      <div
        onFocusCapture={() => setControlsFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setControlsFocused(false);
          }
        }}
        className={`w-full lg:w-[410px] xl:w-[440px] shrink-0 overflow-y-auto overscroll-contain border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A0D16]/90 p-4 sm:p-5 space-y-5 max-h-[44dvh] lg:max-h-none ${
          controlsFocused ? '' : "max-lg:[[data-keyboard-open='true']_&]:hidden"
        }`}
      >
        {/* Companion Hero Stage */}
        <section className="rounded-2xl border border-white/10 bg-[#101421]/85 p-4 flex flex-col items-center text-center gap-3">
          <div className="w-full flex items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[11px] tracking-[0.18em] text-[#67DFFF]">
              COMPANION MODE
            </span>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({ companionMemoryEnabled: !companionMemoryOn })
              }
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
                companionMemoryOn
                  ? 'border-[#67DFFF]/45 bg-[#67DFFF]/10 text-[#67DFFF]'
                  : 'border-white/10 bg-[#070810] text-[#A2A8BC]'
              }`}
            >
              Memory {companionMemoryOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <HologramStage
            mode={avatarMode}
            state={jarvisState}
            emotion={currentEmotion}
            audioLevel={audioLevel}
            gesture={avatarGesture}
            overrideAvatarState={overrideAvatarState}
            batterySaver={preferences.batteryOptimizationMode === 'Saver'}
            accentColor={preferences.accentColor}
            animationIntensity={preferences.animationIntensity}
            sizePx={190}
            heightCss="clamp(210px, 32dvh, 270px)"
            showStateBadge
            showModeSwitcher
            onChangeMode={setAvatarMode}
            onOpenIslamicGuide={() => setActivePage('islamic')}
            onOpenBusinessDashboard={() => setActivePage('business')}
            onOpenSavageStudio={() => setActivePage('savage')}
            onReturnPreviousMode={restorePreviousAvatarMode}
            onClick={() => setCallModeOpen(true)}
            subtitle={
              isBusinessModeActive
                ? `Business Brain Active — Executive & Financial Mode`
                : `Here with you, ${firstName} — ${activePersonality} tone`
            }
          />

          <div className="w-full grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Voice Call</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                continuousVoiceActive
                  ? 'border-[#67DFFF] bg-[#67DFFF]/15 text-[#67DFFF]'
                  : 'border-white/15 bg-[#0A0D16] text-[#F4F6FF] hover:border-[#9870FF]/60'
              }`}
            >
              <MessageCircle className="w-4 h-4 text-[#9870FF]" />
              <span>{continuousVoiceActive ? 'Stop Mic' : 'Hands-Free'}</span>
            </button>
          </div>
        </section>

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
                  onClick={() => setOverrideAvatarState((prev) => (prev === st ? null : st))}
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
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#070810]">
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
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0A0D16]/45 flex items-center gap-2 overflow-x-auto no-scrollbar">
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
          onStartEdit={(msg) => {
            setEditingMessage(msg);
            setDraftText(msg.content);
          }}
        />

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
  );
};
