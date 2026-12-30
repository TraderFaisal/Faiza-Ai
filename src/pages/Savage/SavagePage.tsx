import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  MicOff,
  PhoneCall,
  Power,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SemanticVectorIcon } from '../../components/Icons/PremiumIcons.tsx';
import { FaizaSavageHologram } from '../../components/Avatar/FaizaSavageHologram.tsx';
import { ChatComposer } from '../../components/Chat/ChatComposer.tsx';
import { ChatStream } from '../../components/Chat/ChatStream.tsx';
import {
  DEFAULT_SAVAGE_INTENSITY,
  SAVAGE_EXPRESSIONS,
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_INTENSITY_TIERS,
  SAVAGE_QUICK_ACTIONS,
  SAVAGE_ROAST_STYLES,
  SAVAGE_VOICE_PERSONALITIES,
  getIntensityTierFromLevel,
  getSavageIntensityMeta,
  mapFaizaEmotionToVoiceStyle,
  normalizeSavageStyle,
  resolveFaizaEmotion,
  resolveSavageExpression,
} from '../../constants/savageConfig.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { useMobileKeyboardViewport } from '../../hooks/useMobileKeyboardViewport.ts';
import { apiClient } from '../../services/apiClient.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import type {
  ChatMessage,
  FaizaEmotion,
  SavageComebackOption,
  SavageComebackVibe,
  SavageExpression,
  SavageQuickActionId,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
} from '../../types/faiza.ts';

const COMEBACK_VIBES: SavageComebackVibe[] = [
  'Smart & Sharp',
  'Playful Tease',
  'Calm Shutdown',
  'Bengali Adda',
];

export const SavagePage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    jarvisState,
    currentEmotion,
    audioLevel,
    messages,
    streamingText,
    isStreaming,
    isSpeaking,
    speakText,
    stopSpeaking,
    sendMessage,
    createNewConversation,
    setSessionDrawerOpen,
    setCallModeOpen,
    continuousVoiceActive,
    toggleContinuousVoice,
    liveUserTranscript,
    isSavageModeActive,
    activateSavageMode,
    deactivateSavageMode,
    savageExpressionOverride,
    setSavageExpressionOverride,
    restorePreviousAvatarMode,
    hapticTap,
    featureFlags,
    savageAdminConfig,
    clearSavageComedyMemory,
  } = useFaiza();

  const { keyboardOpen } = useMobileKeyboardViewport();
  const [mobilePanel, setMobilePanel] = useState<'stage' | 'chat'>('stage');
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [clearingMemory, setClearingMemory] = useState(false);
  const [memoryNotice, setMemoryNotice] = useState<string | null>(null);
  const [comebackInput, setComebackInput] = useState('');
  const [comebackVibe, setComebackVibe] = useState<SavageComebackVibe>('Smart & Sharp');
  const [comebackLoading, setComebackLoading] = useState(false);
  const [comebackError, setComebackError] = useState<string | null>(null);
  const [comebackNotice, setComebackNotice] = useState<string | null>(null);
  const [comebacks, setComebacks] = useState<SavageComebackOption[]>([]);
  const [copiedComebackId, setCopiedComebackId] = useState<string | null>(null);

  const savageGloballyEnabled = featureFlags.savageEngine && savageAdminConfig.enabled;
  const savageEnabledInSettings = savageGloballyEnabled && preferences.savageModeEnabled !== false;
  const activeIntensity: SavageRoastIntensity =
    preferences.savageIntensity ?? savageAdminConfig.defaultIntensity ?? DEFAULT_SAVAGE_INTENSITY;
  const activeStyle: SavageRoastStyle = normalizeSavageStyle(preferences.savageStyle ?? 'Auto');
  const activeVoicePersonality: SavageVoicePersonality =
    preferences.savageVoicePersonality ?? savageAdminConfig.defaultVoicePersonality ?? 'Savage Queen';
  const animationEnabled = preferences.savageAnimationEnabled !== false;
  const autoExpressionEnabled = preferences.savageAutoExpression !== false;
  const comedyMemoryEnabled =
    savageAdminConfig.comedyMemoryEnabled && preferences.savageComedyMemory !== false;
  const profanityEnabled = preferences.savageProfanityEnabled === true;
  const activeTier = getIntensityTierFromLevel(activeIntensity);

  const visibleStyles = useMemo(() => {
    const allowed = new Set(savageAdminConfig.availableStyles || []);
    return SAVAGE_ROAST_STYLES.filter(
      (st) => st.id === 'Auto' || allowed.size === 0 || allowed.has(st.id)
    );
  }, [savageAdminConfig.availableStyles]);

  const intensityMeta = getSavageIntensityMeta(activeIntensity);

  const latestAssistantReply = useMemo(() => {
    if (streamingText) return streamingText;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'assistant') return messages[i].content;
    }
    return '';
  }, [messages, streamingText]);

  const currentFaizaEmotion: FaizaEmotion = useMemo(
    () =>
      resolveFaizaEmotion({
        latestText: latestAssistantReply,
        jarvisState,
        emotionSignal: currentEmotion,
        autoDetect: autoExpressionEnabled,
      }),
    [autoExpressionEnabled, currentEmotion, jarvisState, latestAssistantReply]
  );

  const currentVoiceStyle = useMemo(
    () => mapFaizaEmotionToVoiceStyle(currentFaizaEmotion),
    [currentFaizaEmotion]
  );

  const currentExpression: SavageExpression = useMemo(() => {
    if (savageExpressionOverride) return savageExpressionOverride;
    if (!autoExpressionEnabled) return 'Idle';
    return resolveSavageExpression({
      jarvisState,
      emotion: currentEmotion,
      latestText: latestAssistantReply,
    });
  }, [
    autoExpressionEnabled,
    currentEmotion,
    jarvisState,
    latestAssistantReply,
    savageExpressionOverride,
  ]);

  const handleQuickAction = async (
    actionId: SavageQuickActionId,
    prompt: string,
    expr: SavageExpression
  ) => {
    if (isStreaming) return;
    hapticTap(10);
    if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
    if (!isSavageModeActive) {
      activateSavageMode({ switchAvatar: true });
    }
    setSavageExpressionOverride(expr);
    setMobilePanel('chat');
    await sendMessage({
      text: prompt,
      companionContext: {
        mode: 'savage',
        mood: 'savage',
        savageIntensity: activeIntensity,
        savageStyle: activeStyle,
        savageAction: actionId,
        savageVoicePersonality: activeVoicePersonality,
        savageComedyMemory: comedyMemoryEnabled,
        savageProfanityEnabled: profanityEnabled,
      },
    });
    if (autoExpressionEnabled) {
      setSavageExpressionOverride(null);
    }
  };

  const handleClearComedyMemory = async () => {
    setClearingMemory(true);
    setMemoryNotice(null);
    try {
      const res = await clearSavageComedyMemory();
      setMemoryNotice(
        res.count > 0
          ? `Cleared ${res.count} comedy callback memory entries.`
          : 'Comedy memory is already clean.'
      );
    } catch (err) {
      setMemoryNotice(err instanceof Error ? err.message : 'Unable to clear comedy memory.');
    } finally {
      setClearingMemory(false);
    }
  };

  const handleGenerateComebacks = async () => {
    const clean = comebackInput.trim();
    if (!clean || comebackLoading) return;
    hapticTap(10);
    setComebackLoading(true);
    setComebackError(null);
    setComebackNotice(null);
    try {
      const res = await apiClient.generateSavageComebacks({
        incomingText: clean,
        vibe: comebackVibe,
        intensity: activeIntensity,
        style: activeStyle,
      });
      setComebacks(res.comebacks || []);
      if (res.safetyNotice) {
        setComebackNotice(res.safetyNotice);
      } else if (res.comebacks?.[0]?.expression && autoExpressionEnabled) {
        setSavageExpressionOverride(res.comebacks[0].expression);
      }
    } catch (err) {
      setComebackError(err instanceof Error ? err.message : 'Unable to generate comebacks.');
    } finally {
      setComebackLoading(false);
    }
  };

  const handleCopyComeback = async (option: SavageComebackOption) => {
    try {
      await navigator.clipboard.writeText(option.reply);
      setCopiedComebackId(option.id);
      setTimeout(() => {
        setCopiedComebackId((prev) => (prev === option.id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  if (!savageEnabledInSettings) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-gradient-to-b from-[#05030A] via-[#0E0519] to-[#05030A]">
        <div className="max-w-md w-full rounded-2xl border border-fuchsia-500/35 bg-[#0B0614]/90 p-6 space-y-4 text-center shadow-[0_0_32px_rgba(217,70,239,0.18)]">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-fuchsia-500/15 border border-fuchsia-400/40 flex items-center justify-center">
            <Flame className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="font-display text-lg font-bold text-white">
            {savageGloballyEnabled ? 'Savage Mode Is Paused' : 'Savage Engine Paused by Admin'}
          </h2>
          <p className="text-xs text-fuchsia-100/75 leading-relaxed">
            {savageGloballyEnabled
              ? "Savage Mode is currently turned off in your Savage Settings. Enable it anytime to bring back FAIZA's smart roasts and live expressions."
              : 'An administrator has temporarily paused Savage Engine platform-wide.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {savageGloballyEnabled && (
              <button
                type="button"
                onClick={() => {
                  void updatePreferences({ savageModeEnabled: true });
                  activateSavageMode({ switchAvatar: true });
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white text-xs font-semibold"
              >
                Enable Savage Mode
              </button>
            )}
            <button
              type="button"
              onClick={restorePreviousAvatarMode}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs text-slate-200"
            >
              Return to Previous Mode
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 overflow-hidden bg-[#05030B] text-[#F4F0FF]">
      {/* Mobile Sub-Navigation Switcher (hidden while soft keyboard is open so chat stays uncluttered) */}
      {!keyboardOpen && (
        <div className="lg:hidden shrink-0 px-3 py-2 border-b border-fuchsia-500/25 bg-[#090412]/95 flex items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1.5 flex-1">
            <button
              type="button"
              onClick={() => setMobilePanel('stage')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                mobilePanel === 'stage'
                  ? 'border-fuchsia-400/75 bg-gradient-to-r from-purple-900/70 to-rose-900/60 text-white'
                  : 'border-white/10 bg-[#0D0717] text-fuchsia-200/70'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              <span>Savage Stage</span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePanel('chat')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                mobilePanel === 'chat'
                  ? 'border-fuchsia-400/75 bg-gradient-to-r from-purple-900/70 to-rose-900/60 text-white'
                  : 'border-white/10 bg-[#0D0717] text-fuchsia-200/70'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>Roast Chat ({messages.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Left / Top Panel: A. Character Stage + B. Status + C. Quick Actions + D. Intensity + E. Style + Voice */}
      <aside
        className={`${
          mobilePanel === 'stage' && !keyboardOpen ? 'flex flex-1 lg:flex-none' : 'hidden lg:flex'
        } w-full lg:w-[440px] xl:w-[470px] shrink-0 flex-col min-h-0 faiza-mobile-scroll pb-[max(5rem,env(safe-area-inset-bottom))] lg:pb-5 border-b lg:border-b-0 lg:border-r border-fuchsia-500/25 bg-gradient-to-b from-[#080412] via-[#0F061C] to-[#08030F] p-3.5 sm:p-5 space-y-4`}
      >
        {/* B. Character Status Header */}
        <section className="rounded-2xl border border-fuchsia-500/30 bg-[#0C0617]/90 p-3.5 space-y-2.5 shadow-[0_0_24px_rgba(168,85,247,0.14)]">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isSavageModeActive ? 'bg-rose-400 animate-pulse' : 'bg-fuchsia-400'
                }`}
              />
              <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-rose-300 uppercase truncate">
                {isSavageModeActive ? 'SAVAGE MODE ON' : 'SAVAGE MODE STANDBY'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isSavageModeActive) deactivateSavageMode();
                  else activateSavageMode({ switchAvatar: true });
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition-colors ${
                  isSavageModeActive
                    ? 'border-rose-400/60 bg-rose-950/60 text-rose-200'
                    : 'border-fuchsia-400/50 bg-fuchsia-950/40 text-fuchsia-200'
                }`}
              >
                <Power className="w-3 h-3" />
                <span>{isSavageModeActive ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={restorePreviousAvatarMode}
                title="Exit Savage Mode & return to previous mode"
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-white/15 bg-black/40 text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-fuchsia-100/90 font-medium">
              Personality:{' '}
              <span className="font-bold text-white uppercase">{activeVoicePersonality}</span>
            </span>
            <span className="font-mono text-[11px] text-rose-300">
              Lv.{intensityMeta.level}/5 · {intensityMeta.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono uppercase ${
                currentFaizaEmotion === 'rage'
                  ? 'bg-red-500/20 border-red-400/50 text-red-200'
                  : currentFaizaEmotion === 'sad'
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                    : currentFaizaEmotion === 'happy'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : currentFaizaEmotion === 'affectionate'
                        ? 'bg-pink-500/20 border-pink-400/50 text-pink-200'
                        : 'bg-fuchsia-500/15 border-fuchsia-400/35 text-fuchsia-200'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Mood: {currentFaizaEmotion}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-400/30 font-mono text-purple-200">
              Voice: {currentVoiceStyle}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 font-mono text-slate-200">
              {activeTier} · {activeStyle}
            </span>
          </div>
        </section>

        {/* A. Character Stage (Large Uploaded Transparent PNG + Fire Aura + Particles) */}
        <section className="relative rounded-2xl border border-fuchsia-500/35 bg-gradient-to-b from-[#07030D] via-[#130622] to-[#08030F] px-3 pt-4 pb-3 flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_0_40px_rgba(192,38,211,0.16)]">
          <div className="w-full flex items-center justify-center">
            <FaizaSavageHologram
              state={jarvisState}
              emotion={currentEmotion}
              faizaEmotion={currentFaizaEmotion}
              audioLevel={audioLevel}
              latestReplyText={latestAssistantReply}
              expressionOverride={savageExpressionOverride}
              autoExpression={autoExpressionEnabled}
              animationEnabled={animationEnabled}
              animationIntensity={preferences.animationIntensity || 'Balanced'}
              heightCss="clamp(250px, 34dvh, 360px)"
              onClick={() => {
                hapticTap(10);
                if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                if (isSpeaking) stopSpeaking();
                else if (featureFlags.voiceAssistant) void toggleContinuousVoice();
              }}
            />
          </div>

          {/* 9 Character Expression Switcher / Auto Status */}
          <div className="w-full mt-3 pt-2.5 border-t border-fuchsia-500/20 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-fuchsia-200/80">
              <span>CHARACTER EXPRESSIONS</span>
              {savageExpressionOverride && (
                <button
                  type="button"
                  onClick={() => setSavageExpressionOverride(null)}
                  className="text-rose-300 hover:underline"
                >
                  Reset to Auto
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {SAVAGE_EXPRESSIONS.map((exp) => {
                const selected = currentExpression === exp.id;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() =>
                      setSavageExpressionOverride((prev) => (prev === exp.id ? null : exp.id))
                    }
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      selected
                        ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                        : 'border-white/10 bg-black/40 text-fuchsia-200/75 hover:text-white hover:border-fuchsia-400/45'
                    }`}
                  >
                    {exp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* C. Quick Action Panel */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase">
              Quick Savage Actions
            </h2>
            <span className="text-[10px] font-mono text-rose-300/85">INSTANT AI</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {SAVAGE_QUICK_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={isStreaming}
                onClick={() => void handleQuickAction(action.id, action.prompt, action.expression)}
                className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-fuchsia-500/30 bg-[#0D0618]/90 hover:border-rose-400/70 hover:bg-[#190929] active:scale-[0.985] disabled:opacity-50 text-left flex items-center gap-3 transition-all"
              >
                <span className="w-8 h-8 rounded-lg bg-fuchsia-500/12 border border-fuchsia-400/25 flex items-center justify-center shrink-0">
                  <SemanticVectorIcon token={action.emoji} className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xs font-bold tracking-wide text-white truncate">
                    {action.label}
                  </p>
                  <p className="text-[11px] text-fuchsia-200/70 truncate">{action.subtitle}</p>
                </div>
                <Zap className="w-3.5 h-3.5 text-rose-400 shrink-0 opacity-80" />
              </button>
            ))}
          </div>
        </section>

        {/* Savage Comeback Lab */}
        <section className="rounded-2xl border border-rose-500/30 bg-[#0D0618]/90 p-3.5 space-y-2.5 shadow-[0_0_20px_rgba(244,63,94,0.12)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <h2 className="text-[11px] font-mono tracking-[0.16em] text-rose-300 uppercase">
                Savage Comeback Lab
              </h2>
            </div>
            <span className="text-[10px] font-mono text-fuchsia-300/80">3 ANGLES</span>
          </div>

          <textarea
            value={comebackInput}
            onChange={(e) => setComebackInput(e.target.value)}
            rows={2}
            maxLength={600}
            placeholder="Paste a friend's excuse, boast, or tease..."
            className="w-full rounded-xl border border-fuchsia-500/25 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-fuchsia-200/45 focus:outline-none focus:border-rose-400 resize-none"
          />

          <div className="grid grid-cols-2 gap-1.5">
            {COMEBACK_VIBES.map((vibeOpt) => {
              const selected = comebackVibe === vibeOpt;
              return (
                <button
                  key={vibeOpt}
                  type="button"
                  onClick={() => setComebackVibe(vibeOpt)}
                  className={`min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors truncate ${
                    selected
                      ? 'border-rose-400 bg-rose-600/25 text-white'
                      : 'border-white/10 bg-black/40 text-fuchsia-200/75 hover:text-white'
                  }`}
                >
                  {vibeOpt}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={comebackLoading || !comebackInput.trim()}
            onClick={() => void handleGenerateComebacks()}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 hover:from-fuchsia-500 hover:to-rose-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{comebackLoading ? 'Cooking 3 Comebacks...' : 'Generate 3 Comebacks'}</span>
          </button>

          {comebackError && (
            <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-lg px-2.5 py-1.5">
              {comebackError}
            </p>
          )}
          {comebackNotice && (
            <p className="text-[11px] text-amber-200 bg-amber-950/40 border border-amber-400/35 rounded-lg px-2.5 py-1.5">
              {comebackNotice}
            </p>
          )}

          {comebacks.length > 0 && (
            <div className="space-y-2 pt-1">
              {comebacks.map((opt) => (
                <div
                  key={opt.id}
                  className="rounded-xl border border-fuchsia-400/25 bg-black/55 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-rose-300 font-semibold uppercase truncate">{opt.angle}</span>
                    <span className="text-fuchsia-300/75 truncate">{opt.styleUsed}</span>
                  </div>
                  <p className="text-xs text-fuchsia-50 leading-relaxed">{opt.reply}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyComeback(opt)}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:border-fuchsia-400/60 text-[11px] text-fuchsia-100 inline-flex items-center gap-1"
                    >
                      {copiedComebackId === opt.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                        setSavageExpressionOverride(opt.expression);
                        void speakText(opt.reply, currentEmotion, true);
                      }}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border border-fuchsia-400/35 bg-fuchsia-950/40 hover:border-fuchsia-300 text-[11px] text-fuchsia-100 inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3 h-3 text-rose-300" />
                      <span>Speak</span>
                    </button>
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => {
                        setMobilePanel('chat');
                        void sendMessage({
                          text: `Improve or follow up on this comeback against "${comebackInput.trim()}": "${opt.reply}"`,
                          companionContext: {
                            mode: 'savage',
                            mood: 'savage',
                            savageIntensity: activeIntensity,
                            savageStyle: opt.styleUsed,
                            savageAction: 'savage_reply',
                            savageVoicePersonality: activeVoicePersonality,
                            savageComedyMemory: comedyMemoryEnabled,
                            savageProfanityEnabled: profanityEnabled,
                          },
                        });
                      }}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border border-rose-400/35 bg-rose-950/35 hover:border-rose-300 text-[11px] text-rose-100 inline-flex items-center gap-1 disabled:opacity-45"
                    >
                      <Send className="w-3 h-3" />
                      <span>Use in Chat</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* D. Roast Intensity Selector (Playful / Medium / Extreme + 1 to 5) */}
        <section className="rounded-2xl border border-fuchsia-500/25 bg-[#0C0617]/85 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase">
              Roast Intensity
            </h2>
            <span className="font-mono text-xs font-semibold text-rose-300">
              {activeTier} · Lv.{activeIntensity}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SAVAGE_INTENSITY_TIERS.map((tierOpt) => {
              const selected = activeTier === tierOpt.tier;
              return (
                <button
                  key={tierOpt.tier}
                  type="button"
                  onClick={() => void updatePreferences({ savageIntensity: tierOpt.level })}
                  className={`min-h-[38px] px-2 py-1 rounded-xl border text-center transition-all ${
                    selected
                      ? 'border-fuchsia-400 bg-gradient-to-r from-fuchsia-600/40 to-rose-600/40 text-white'
                      : 'border-white/10 bg-black/40 text-fuchsia-200/75 hover:border-fuchsia-400/50 hover:text-white'
                  }`}
                >
                  <span className="block text-[11px] font-semibold">{tierOpt.tier}</span>
                  <span className="block font-mono text-[9px] opacity-75">{tierOpt.range}</span>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SAVAGE_INTENSITY_LEVELS.map((lvl) => {
              const selected = activeIntensity === lvl.level;
              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => void updatePreferences({ savageIntensity: lvl.level })}
                  className={`min-h-[46px] px-1.5 py-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 transition-all ${
                    selected
                      ? 'border-rose-400 bg-gradient-to-b from-fuchsia-600/35 to-rose-600/35 text-white shadow-[0_0_14px_rgba(244,63,94,0.3)]'
                      : 'border-white/10 bg-black/40 text-fuchsia-200/75 hover:border-fuchsia-400/50 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-xs font-bold">{lvl.level}</span>
                  <span className="text-[10px] leading-tight line-clamp-1">{lvl.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-fuchsia-100/75 leading-snug">
            {intensityMeta.description}
          </p>
        </section>

        {/* E. Roast Style Selector (15 Styles + Auto) */}
        <section className="rounded-2xl border border-fuchsia-500/25 bg-[#0C0617]/85 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase">
              Roast Style ({visibleStyles.length - 1} Styles + Auto)
            </h2>
            <span className="font-mono text-[11px] text-fuchsia-200">{activeStyle}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
            {visibleStyles.map((styleOpt) => {
              const selected = activeStyle === styleOpt.id;
              return (
                <button
                  key={styleOpt.id}
                  type="button"
                  onClick={() => void updatePreferences({ savageStyle: styleOpt.id })}
                  title={styleOpt.hint}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-medium transition-all ${
                    selected
                      ? 'border-fuchsia-400 bg-fuchsia-600/30 text-white shadow-[0_0_12px_rgba(217,70,239,0.28)]'
                      : 'border-white/10 bg-black/40 text-fuchsia-100/75 hover:border-fuchsia-400/50 hover:text-white'
                  }`}
                >
                  {styleOpt.label}
                </button>
              );
            })}
          </div>

          {/* Controlled Comedy Memory Toggle & Clear */}
          <div className="pt-2.5 border-t border-fuchsia-500/20 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-fuchsia-100">
                Comedy Memory: {comedyMemoryEnabled ? 'ON' : 'OFF'}
              </p>
              <p className="text-[10px] text-fuchsia-200/65">
                Harmless running jokes only — never personal or sensitive data
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!savageAdminConfig.comedyMemoryEnabled}
                onClick={() =>
                  void updatePreferences({
                    savageComedyMemory: !(preferences.savageComedyMemory !== false),
                  })
                }
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-fuchsia-400/35 bg-black/40 text-[11px] font-mono text-fuchsia-200 disabled:opacity-45"
              >
                {preferences.savageComedyMemory !== false ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                disabled={clearingMemory}
                onClick={() => void handleClearComedyMemory()}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-500/40 bg-rose-950/40 text-[11px] font-mono text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
              >
                {clearingMemory ? 'Clearing...' : 'Clear Memory'}
              </button>
            </div>
            {memoryNotice && (
              <p className="w-full text-[11px] text-emerald-300 font-mono">{memoryNotice}</p>
            )}
          </div>

          {/* Safe Profanity Toggle */}
          <div className="pt-2.5 border-t border-fuchsia-500/20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-fuchsia-100">
                Profanity: {profanityEnabled ? 'ON' : 'OFF'}
              </p>
              <p className="text-[10px] text-fuchsia-200/65">
                Optional mild playful slang only — zero hate, abuse, or roasting when upset
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({
                  savageProfanityEnabled: !profanityEnabled,
                })
              }
              className={`min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-mono shrink-0 transition-colors ${
                profanityEnabled
                  ? 'border-rose-400/70 bg-rose-600/25 text-rose-100'
                  : 'border-white/15 bg-black/40 text-slate-300 hover:border-fuchsia-400/45'
              }`}
            >
              {profanityEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </section>

        {/* Premium Voice UI Controls */}
        {featureFlags.voiceAssistant && (
          <section className="rounded-2xl border border-fuchsia-500/30 bg-[#0D0619]/90 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-rose-400" />
                <h2 className="text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase">
                  Savage Voice Controls
                </h2>
              </div>
              <span className="font-mono text-[10px] text-fuchsia-200/85 uppercase">
                {continuousVoiceActive
                  ? jarvisState === 'USER_SPEAKING'
                    ? 'HEARING YOU'
                    : isSpeaking
                      ? 'SPEAKING'
                      : 'LISTENING'
                  : isSpeaking
                    ? 'SPEAKING'
                    : 'VOICE READY'}
              </span>
            </div>

            {/* Voice Equalizer Bars */}
            <div className="h-9 rounded-xl border border-fuchsia-500/20 bg-black/45 px-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 h-5 flex-1">
                {Array.from({ length: 14 }).map((_, idx) => {
                  const activeWave = continuousVoiceActive || isSpeaking;
                  const scale = activeWave
                    ? Math.max(
                        0.22,
                        Math.min(1, 0.25 + audioLevel * (0.65 + ((idx % 4) * 0.25)))
                      )
                    : 0.18;
                  return (
                    <span
                      key={idx}
                      className="flex-1 rounded-full transition-transform duration-100"
                      style={{
                        height: '100%',
                        transform: `scaleY(${scale})`,
                        background:
                          idx % 2 === 0
                            ? 'linear-gradient(to top, #9333EA, #E879F9)'
                            : 'linear-gradient(to top, #F43F5E, #FB7185)',
                      }}
                    />
                  );
                })}
              </div>
              {liveUserTranscript && (
                <span className="text-[11px] text-fuchsia-200 truncate max-w-[140px]">
                  {liveUserTranscript}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap(10);
                  if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                  void toggleContinuousVoice();
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  continuousVoiceActive
                    ? 'border-rose-400 bg-rose-600/30 text-white shadow-[0_0_16px_rgba(244,63,94,0.35)]'
                    : 'border-fuchsia-400/50 bg-fuchsia-600/20 text-fuchsia-100 hover:border-fuchsia-300'
                }`}
              >
                {continuousVoiceActive ? (
                  <>
                    <MicOff className="w-4 h-4 text-rose-300" />
                    <span>Stop Mic</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-fuchsia-300" />
                    <span>Voice Roast Mic</span>
                  </>
                )}
              </button>

              {isSpeaking ? (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-400/70 bg-rose-950/60 text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5"
                >
                  <VolumeX className="w-4 h-4 text-rose-300" />
                  <span>Stop Speaking</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap(10);
                    if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
                    if (!isSavageModeActive) activateSavageMode({ switchAvatar: true });
                    setCallModeOpen(true);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-purple-400/50 bg-[#180A29] text-xs font-semibold text-purple-100 hover:border-fuchsia-400 inline-flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-4 h-4 text-fuchsia-300" />
                  <span>Live Call Mode</span>
                </button>
              )}
            </div>

            {/* Savage Voice Personality */}
            <div className="space-y-1.5 pt-1">
              <span className="block text-[10px] font-mono text-fuchsia-200/75 uppercase">
                Voice Attitude
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {SAVAGE_VOICE_PERSONALITIES.map((vp) => {
                  const selected = activeVoicePersonality === vp.id;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => void updatePreferences({ savageVoicePersonality: vp.id })}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-fuchsia-400 bg-fuchsia-600/25 text-white'
                          : 'border-white/10 bg-black/35 text-fuchsia-200/75 hover:text-white'
                      }`}
                    >
                      <p className="text-[11px] font-semibold truncate">{vp.label}</p>
                      <p className="text-[10px] opacity-70 truncate">{vp.tagline}</p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-fuchsia-200/60 leading-snug pt-0.5">
                Emotion voice style ({currentVoiceStyle}) is sent exclusively to your configured
                FAIZA custom voice engine. Robotic browser and system TTS fallbacks are permanently disabled.
              </p>
            </div>
          </section>
        )}
      </aside>

      {/* Right / Main Panel: Interactive Roast Chat & Voice Stream */}
      <div
        className={`${
          mobilePanel === 'chat' || keyboardOpen ? 'flex' : 'hidden lg:flex'
        } flex-1 flex-col min-w-0 min-h-0 bg-[#06030C]`}
      >
        {/* Chat Header */}
        <div className="shrink-0 px-3.5 sm:px-6 py-3 border-b border-fuchsia-500/20 bg-[#0A0515]/90 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2 truncate">
              <Flame className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">FAIZA SAVAGE MODE</span>
            </h1>
            <p className="text-xs text-fuchsia-200/80 truncate">
              {activeTier} (Lv.{activeIntensity}) · {activeStyle} · Mood: {currentFaizaEmotion}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-[#120821] text-xs text-fuchsia-100 hover:border-fuchsia-400/60"
            >
              Threads
            </button>
            <button
              type="button"
              onClick={() => {
                void createNewConversation().then(() => activateSavageMode({ navigate: true }));
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-fuchsia-400/50 bg-[#190929] text-xs font-semibold text-fuchsia-200 hover:border-rose-400"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New Roast</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Quick Action Strip inside Chat */}
        <div className="lg:hidden shrink-0 px-3 py-2 border-b border-fuchsia-500/15 bg-[#0A0514]/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {SAVAGE_QUICK_ACTIONS.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={isStreaming}
              onClick={() => void handleQuickAction(act.id, act.prompt, act.expression)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-fuchsia-500/35 bg-[#140722] text-[11px] font-semibold text-fuchsia-100 whitespace-nowrap shrink-0 inline-flex items-center gap-1 disabled:opacity-50"
            >
              <SemanticVectorIcon token={act.emoji} className="w-3.5 h-3.5" />
              <span>{act.label}</span>
            </button>
          ))}
        </div>

        {/* Shared Chat Stream & Composer (persists history seamlessly across moods!) */}
        <ChatStream
          themeVariant="savage"
          savageReactionLabel={currentExpression}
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
