import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  Clock,
  Gamepad2,
  Heart,
  Home,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { SemanticVectorIcon } from '../Icons/PremiumIcons.tsx';
import type {
  GirlfriendAffectionActionId,
  GirlfriendEmotionHistoryEntry,
  GirlfriendFrequencyLevel,
  GirlfriendMiniGameId,
  GirlfriendRitualId,
  GirlfriendRoomTimeMode,
  GirlfriendUltraEmotionId,
  GirlfriendUltraSettings,
} from '../../types/faiza.ts';
import {
  GIRLFRIEND_ADVANCED_20_IDS,
  GIRLFRIEND_ALL_EMOTIONS,
  getGirlfriendUltraEmotion,
  type GirlfriendEmotionCategory,
} from '../../services/girlfriend/emotionController.ts';
import {
  GIRLFRIEND_AFFECTION_ACTIONS,
  GIRLFRIEND_FREQUENCY_LEVELS,
  GIRLFRIEND_NICKNAME_PRESETS,
  GIRLFRIEND_OUTFIT_STYLES,
  GIRLFRIEND_PERSONALITY_PRESETS,
  GIRLFRIEND_RITUALS,
  GIRLFRIEND_ROOM_THEMES,
  GIRLFRIEND_VOICE_STYLE_PRESETS,
  GIRLFRIEND_WARDROBE_THEMES,
  generateProactiveGirlfriendCheckIn,
  getDayPeriodInTimezone,
  getDayPeriodMeta,
  resolveRoomTimeOfDay,
} from '../../services/girlfriend/girlfriendEngine.ts';
import {
  GIRLFRIEND_15_MINIGAMES,
  GUESS_NUMBER_MAX,
  MEMORY_EMOJIS,
  checkWordChainMove,
  generateMemorySequence,
  getMiniGamePrompts,
  getNextComplimentLine,
  getStoryOpener,
  getWordChainSeed,
  playRockPaperScissors,
  type MiniGameDifficulty,
  type MiniGameHistoryEntry,
} from '../../services/girlfriend/miniGamesEngine.ts';
import { getPlatformFloatingCapability } from '../FloatingCompanion/FaizaFloatingController.ts';
import { MemoryJournalPanel } from './MemoryJournalPanel.tsx';
import { StudyGamingHub } from './StudyGamingHub.tsx';

type PanelTab = 'emotions' | 'room' | 'studio' | 'games' | 'journal' | 'rituals';
type EmotionFilterId = 'all' | 'v2_new' | GirlfriendEmotionCategory;

const WARDROBE_ACCENT_SWATCHES = [
  '#F472B6',
  '#C084FC',
  '#E879F9',
  '#FB7185',
  '#67DFFF',
  '#FBBF24',
];

const EMOTION_CATS: Array<{ id: EmotionFilterId; label: string }> = [
  { id: 'all', label: `All (${GIRLFRIEND_ALL_EMOTIONS.length})` },
  { id: 'v2_new', label: 'v2.0 (20)' },
  { id: 'warm', label: 'Warm' },
  { id: 'shy', label: 'Shy/Blush' },
  { id: 'playful', label: 'Playful' },
  { id: 'strict', label: 'Angry/Pout' },
  { id: 'tender', label: 'Tender' },
  { id: 'mood', label: 'Mood' },
  { id: 'live', label: 'Live' },
];

export interface GirlfriendUltraPanelProps {
  settings: GirlfriendUltraSettings;
  onUpdateSettings: (patch: Partial<GirlfriendUltraSettings>) => void;
  onResetSettings: () => void;
  quietMode: boolean;
  onToggleQuietMode: () => void;
  activeEmotion: GirlfriendUltraEmotionId;
  activeIntensity: number;
  emotionOverride: GirlfriendUltraEmotionId | null;
  onSelectEmotion: (id: GirlfriendUltraEmotionId | null) => void;
  emotionHistory: GirlfriendEmotionHistoryEntry[];
  onClearEmotionHistory: () => void;
  onAffectionAction: (actionId: GirlfriendAffectionActionId, sendToChat: boolean) => void;
  onTriggerRitual: (ritualId: GirlfriendRitualId, sendToChat: boolean) => void;
  onTriggerProactive: (prompt: string, emotion: GirlfriendUltraEmotionId, previewText: string) => void;
  onSendChatPrompt: (prompt: string, emotion: GirlfriendUltraEmotionId, reason: string) => void;
  onMiniGameReaction: (emotion: GirlfriendUltraEmotionId, reason: string) => void;
  onPreviewVoice: (text: string, emotion: GirlfriendUltraEmotionId) => void;
  onStopVoice: () => void;
  onRegenerateLastReply?: () => void;
  canRegenerateLastReply?: boolean;
  onOpenNokiaArcade: () => void;
  floatingSide: 'left' | 'right';
  onChangeFloatingSide: (side: 'left' | 'right') => void;
  gameScores: Record<string, number>;
  gameHistory: MiniGameHistoryEntry[];
  onRecordGameResult: (gameId: GirlfriendMiniGameId, title: string, score: number, difficulty: MiniGameDifficulty) => void;
  recentAssistantTexts: string[];
  isStreaming: boolean;
}

export const GirlfriendUltraPanel: React.FC<GirlfriendUltraPanelProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
  quietMode,
  onToggleQuietMode,
  activeEmotion,
  activeIntensity,
  emotionOverride,
  onSelectEmotion,
  emotionHistory,
  onClearEmotionHistory,
  onAffectionAction,
  onTriggerRitual,
  onTriggerProactive,
  onSendChatPrompt,
  onMiniGameReaction,
  onPreviewVoice,
  onStopVoice,
  onRegenerateLastReply,
  canRegenerateLastReply = false,
  onOpenNokiaArcade,
  floatingSide,
  onChangeFloatingSide,
  gameScores,
  gameHistory,
  onRecordGameResult,
  recentAssistantTexts,
  isStreaming,
}) => {
  const [tab, setTab] = useState<PanelTab>('emotions');
  const [playView, setPlayView] = useState<'hub' | 'minigames'>('hub');
  const [catFilter, setCatFilter] = useState<EmotionFilterId>('all');
  const [sendActionsToChat, setSendActionsToChat] = useState(true);
  const [proactiveNotice, setProactiveNotice] = useState<string | null>(null);
  const [usedProactiveIds, setUsedProactiveIds] = useState<string[]>([]);
  const platformCap = useMemo(() => getPlatformFloatingCapability(), []);

  // Mini-game interactive state
  const [activeGameId, setActiveGameId] = useState<GirlfriendMiniGameId | null>(null);
  const [difficulty, setDifficulty] = useState<MiniGameDifficulty>('easy');
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [reaction, setReaction] = useState<string | null>(null);

  // Specific mini-game states
  const [secretNum, setSecretNum] = useState(12);
  const [numGuessInput, setNumGuessInput] = useState('');
  const [numAttempts, setNumAttempts] = useState(0);
  const [chainWord, setChainWord] = useState('rose');
  const [chainInput, setChainInput] = useState('');
  const [textGameInput, setTextGameInput] = useState('');
  const [storyLines, setStoryLines] = useState<string[]>([]);
  const [memorySeq, setMemorySeq] = useState<string[]>([]);
  const [memoryShow, setMemoryShow] = useState(false);
  const [memoryInput, setMemoryInput] = useState<string[]>([]);

  const dayInfo = useMemo(
    () =>
      getDayPeriodInTimezone(settings.timezone, new Date(), {
        morningStartHour: settings.morningStartHour,
        afternoonStartHour: settings.afternoonStartHour,
        eveningStartHour: settings.eveningStartHour,
        nightStartHour: settings.nightStartHour,
      }),
    [
      settings.afternoonStartHour,
      settings.eveningStartHour,
      settings.morningStartHour,
      settings.nightStartHour,
      settings.timezone,
    ]
  );
  const dayMeta = getDayPeriodMeta(dayInfo.period);
  const activeEmoDef = getGirlfriendUltraEmotion(activeEmotion);

  const filteredEmotions = useMemo(() => {
    if (catFilter === 'all') return GIRLFRIEND_ALL_EMOTIONS;
    if (catFilter === 'v2_new') {
      const set = new Set(GIRLFRIEND_ADVANCED_20_IDS);
      return GIRLFRIEND_ALL_EMOTIONS.filter((e) => set.has(e.id));
    }
    return GIRLFRIEND_ALL_EMOTIONS.filter((e) => e.category === catFilter);
  }, [catFilter]);

  const resolvedRoomTime = resolveRoomTimeOfDay(settings.roomTimeMode, settings.timezone, new Date(), {
    morningStartHour: settings.morningStartHour,
    afternoonStartHour: settings.afternoonStartHour,
    eveningStartHour: settings.eveningStartHour,
    nightStartHour: settings.nightStartHour,
  });

  useEffect(() => {
    if (!memoryShow) return;
    const t = window.setTimeout(() => setMemoryShow(false), difficulty === 'hard' ? 1700 : 2400);
    return () => window.clearTimeout(t);
  }, [memoryShow, difficulty]);

  const startGame = (id: GirlfriendMiniGameId, nextDiff: MiniGameDifficulty = difficulty) => {
    setActiveGameId(id);
    setDifficulty(nextDiff);
    setPaused(false);
    setRound(0);
    setScore(0);
    setReaction(null);
    setNumGuessInput('');
    setNumAttempts(0);
    setTextGameInput('');
    setChainInput('');
    if (id === 'guess_number') {
      setSecretNum(1 + Math.floor(Math.random() * GUESS_NUMBER_MAX[nextDiff]));
    } else if (id === 'word_chain') {
      setChainWord(getWordChainSeed(0));
    } else if (id === 'story_building') {
      setStoryLines([getStoryOpener(0)]);
    } else if (id === 'memory_challenge') {
      const seq = generateMemorySequence(nextDiff);
      setMemorySeq(seq);
      setMemoryInput([]);
      setMemoryShow(true);
    }
  };

  const finishRoundScore = (gameId: GirlfriendMiniGameId, delta: number, emo: GirlfriendUltraEmotionId, msg: string) => {
    const nextScore = score + delta;
    setScore(nextScore);
    setReaction(msg);
    onMiniGameReaction(emo, `Mini-game (${gameId})`);
    const cat = GIRLFRIEND_15_MINIGAMES.find((g) => g.id === gameId);
    if (cat && delta > 0) {
      onRecordGameResult(gameId, cat.title, nextScore, difficulty);
    }
  };

  const renderFreqGroup = (
    label: string,
    value: GirlfriendFrequencyLevel,
    onChange: (v: GirlfriendFrequencyLevel) => void
  ) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-pink-100/90 font-medium">{label}</span>
        <span className="font-mono text-[10px] text-pink-300">{value}</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {GIRLFRIEND_FREQUENCY_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => onChange(lvl)}
            className={`py-1 rounded-md text-[10px] font-mono border transition-colors ${
              value === lvl
                ? 'border-pink-400 bg-pink-500/25 text-pink-100'
                : 'border-white/10 bg-[#08050D] text-[#9A90B0] hover:border-pink-400/40'
            }`}
          >
            {lvl}
          </button>
        ))}
      </div>
    </div>
  );

  const activeGameMeta = activeGameId
    ? GIRLFRIEND_15_MINIGAMES.find((g) => g.id === activeGameId) || null
    : null;

  return (
    <section className="rounded-2xl border border-pink-400/30 bg-[#12091A]/90 p-3 space-y-3">
      {/* Compact Header & Time Period */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[11px] font-mono tracking-[0.15em] text-pink-200 uppercase truncate">
            Girlfriend Ultra
          </h2>
          <p className="text-[10px] text-purple-200/80 truncate inline-flex items-center gap-1 max-w-full">
            <SemanticVectorIcon token={dayMeta.emoji} className="w-3 h-3" />
            <span>{dayMeta.label} ·</span>
            <SemanticVectorIcon token={activeEmoDef.emoji} className="w-3 h-3" />
            <span>
              {activeEmoDef.label} ({activeIntensity}%)
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onPreviewVoice(
              `হ্যালো ${settings.nickname || 'jaan'}! আমি ফাইজা, ${activeEmoDef.label} মুডে আছি।`,
              activeEmotion
            );
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-pink-400/40 bg-pink-500/15 text-[10px] text-pink-100 hover:bg-pink-500/25 shrink-0"
          title="Preview emotion-aware voice"
        >
          <Volume2 className="w-3 h-3" />
          <span>Voice</span>
        </button>
      </div>

      {/* 6 Clean Tabs (Mobile-safe scrollable bar) */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-[#09050F] p-1 rounded-xl border border-white/10">
        {(
          [
            { id: 'emotions', label: 'Moods', icon: Heart },
            { id: 'room', label: 'Room', icon: Home },
            { id: 'studio', label: 'Studio', icon: Settings2 },
            { id: 'games', label: 'Play', icon: Gamepad2 },
            { id: 'journal', label: 'Journal', icon: BookHeart },
            { id: 'rituals', label: 'Rituals', icon: Sparkles },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-gradient-to-r from-pink-500/30 to-purple-500/30 text-pink-100 border border-pink-400/45'
                  : 'text-[#9F96B5] hover:text-pink-100 border border-transparent'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: 40 EMOTIONS + VIRTUAL AFFECTION + HISTORY */}
      {tab === 'emotions' && (
        <div className="space-y-2.5">
          {/* Quick Virtual Affection Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-pink-300/90">
                Virtual Affection
              </span>
              <button
                type="button"
                onClick={() => setSendActionsToChat((v) => !v)}
                className="text-[10px] text-purple-200/80 hover:text-pink-200"
              >
                {sendActionsToChat ? 'Also chat: ON' : 'Reaction only'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {GIRLFRIEND_AFFECTION_ACTIONS.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  disabled={sendActionsToChat && isStreaming}
                  onClick={() => onAffectionAction(act.id, sendActionsToChat)}
                  className="px-2 py-1 rounded-lg border border-pink-400/25 bg-[#0A0611] text-[10px] text-pink-100 hover:border-pink-400/60 hover:bg-pink-500/15 transition-colors inline-flex items-center gap-1"
                >
                  <SemanticVectorIcon token={act.emoji} className="w-3 h-3" />
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 40-Emotion Category Filter */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {EMOTION_CATS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] whitespace-nowrap shrink-0 border ${
                  catFilter === c.id
                    ? 'border-pink-400/70 bg-pink-500/20 text-pink-100'
                    : 'border-white/10 bg-[#09050F] text-[#9A90B0] hover:text-pink-100'
                }`}
              >
                {c.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelectEmotion(null)}
              className={`ml-auto px-2 py-0.5 rounded-md text-[10px] whitespace-nowrap shrink-0 border font-mono ${
                emotionOverride === null
                  ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-100'
                  : 'border-white/15 text-[#9A90B0] hover:text-white'
              }`}
            >
              Auto
            </button>
          </div>

          {/* Scrollable 40-State Grid */}
          <div className="max-h-[168px] overflow-y-auto overscroll-contain flex flex-wrap gap-1 pr-1">
            {filteredEmotions.map((item) => {
              const selected = emotionOverride === item.id || (!emotionOverride && activeEmotion === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={`${item.label}: ${item.behavior}`}
                  onClick={() => onSelectEmotion(emotionOverride === item.id ? null : item.id)}
                  className={`px-2 py-1 rounded-md text-[10px] border transition-colors inline-flex items-center gap-1 ${
                    selected
                      ? 'border-pink-400 bg-pink-500/25 text-pink-50'
                      : 'border-white/10 bg-[#08050D] text-[#C4BDD4] hover:border-pink-400/45 hover:text-pink-100'
                  }`}
                >
                  <SemanticVectorIcon token={item.emoji} className="w-3 h-3" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Emotion History Visualization */}
          <div className="pt-1 border-t border-white/10 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-purple-200/80 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3" /> Emotion History ({emotionHistory.length})
              </span>
              {emotionHistory.length > 0 && (
                <button
                  type="button"
                  onClick={onClearEmotionHistory}
                  className="text-[10px] text-[#8E84A5] hover:text-pink-200"
                >
                  Clear
                </button>
              )}
            </div>
            {emotionHistory.length === 0 ? (
              <p className="text-[10px] text-[#8E84A5]">Live emotional shifts will appear here.</p>
            ) : (
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {emotionHistory.slice(-10).reverse().map((h) => {
                  const def = getGirlfriendUltraEmotion(h.emotion);
                  return (
                    <span
                      key={h.id}
                      title={`${def.label} (${h.intensity}%) — ${h.reason}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#09050F] border border-white/10 text-[10px] text-pink-100 shrink-0"
                    >
                      <SemanticVectorIcon token={def.emoji} className="w-3 h-3" />
                      <span className="font-mono text-[9px] text-pink-300">{h.intensity}%</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: VIRTUAL ROOM & AVATAR WARDROBE */}
      {tab === 'room' && (
        <div className="max-h-[285px] overflow-y-auto overscroll-contain space-y-3 pr-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase text-pink-200">Virtual Room</p>
              <p className="text-[10px] text-[#9A90B0]">
                Lightweight animated backdrop ({resolvedRoomTime})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ virtualRoomEnabled: !settings.virtualRoomEnabled })}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono ${
                settings.virtualRoomEnabled
                  ? 'border-pink-400/60 bg-pink-500/20 text-pink-100'
                  : 'border-white/15 text-[#9A90B0]'
              }`}
            >
              {settings.virtualRoomEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* 4 Room Themes */}
          <div className="grid grid-cols-2 gap-1.5">
            {GIRLFRIEND_ROOM_THEMES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onUpdateSettings({ roomTheme: r.id, virtualRoomEnabled: true })}
                className={`p-2 rounded-xl border text-left transition-colors ${
                  settings.roomTheme === r.id
                    ? 'border-pink-400 bg-pink-500/20 text-pink-50'
                    : 'border-white/10 bg-[#09050F] text-[#B8B0CA] hover:border-pink-400/40'
                }`}
              >
                <p className="text-[11px] font-semibold inline-flex items-center gap-1.5">
                  <SemanticVectorIcon token={r.emoji} className="w-3 h-3" />
                  <span>{r.label}</span>
                </p>
                <p className="text-[9px] text-[#9A90B0] truncate">{r.desc}</p>
              </button>
            ))}
          </div>

          {/* Time of Day Environment */}
          <div className="space-y-1 border-t border-white/10 pt-2">
            <span className="text-[10px] font-mono uppercase text-pink-200">Room Lighting</span>
            <div className="grid grid-cols-4 gap-1">
              {(['auto', 'day', 'evening', 'night'] as GirlfriendRoomTimeMode[]).map((tm) => (
                <button
                  key={tm}
                  type="button"
                  onClick={() => onUpdateSettings({ roomTimeMode: tm })}
                  className={`py-1 rounded-md text-[10px] font-mono capitalize border ${
                    settings.roomTimeMode === tm
                      ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                      : 'border-white/10 bg-[#09050F] text-[#9A90B0]'
                  }`}
                >
                  {tm}
                </button>
              ))}
            </div>
          </div>

          {/* AI Avatar Wardrobe Themes */}
          <div className="space-y-1.5 border-t border-white/10 pt-2">
            <span className="text-[10px] font-mono uppercase text-pink-200">
              Wardrobe Aura Theme
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {GIRLFRIEND_WARDROBE_THEMES.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ wardrobeTheme: w.id, wardrobeAccentHex: w.accentHex })
                  }
                  className={`p-2 rounded-xl border text-left transition-colors ${
                    settings.wardrobeTheme === w.id
                      ? 'border-pink-400 bg-pink-500/20 text-pink-50'
                      : 'border-white/10 bg-[#09050F] text-[#B8B0CA]'
                  }`}
                >
                  <p className="text-[11px] font-semibold inline-flex items-center gap-1.5">
                    <SemanticVectorIcon token={w.emoji} className="w-3 h-3" />
                    <span>{w.label}</span>
                  </p>
                  <p className="text-[9px] text-[#9A90B0] truncate">{w.desc}</p>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <span className="text-[10px] text-[#A298B8] mr-1">Accent:</span>
              {WARDROBE_ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateSettings({ wardrobeAccentHex: hex })}
                  aria-label={`Set accent ${hex}`}
                  className={`w-5 h-5 rounded-full border-2 transition-transform ${
                    settings.wardrobeAccentHex === hex ? 'border-white scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <p className="text-[9px] text-[#8E84A5] leading-relaxed">
              Your exact transparent PNG avatar is always preserved uncropped. Wardrobe themes customize the aura, lighting, room glow, and accent palette around it (only one character PNG asset is included).
            </p>
          </div>

          {/* Sliders: Blush, Avatar Size & Motion */}
          <div className="space-y-2 border-t border-white/10 pt-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Blush Intensity</span>
                <span className="font-mono text-pink-300">{settings.blushIntensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.blushIntensity}
                onChange={(e) => onUpdateSettings({ blushIntensity: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Avatar Size</span>
                <span className="font-mono text-pink-300">{settings.avatarScalePct}%</span>
              </div>
              <input
                type="range"
                min={85}
                max={118}
                value={settings.avatarScalePct}
                onChange={(e) => onUpdateSettings({ avatarScalePct: Number(e.target.value) })}
                className="w-full accent-purple-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ avatarAnimationEnabled: !settings.avatarAnimationEnabled })
                }
                className={`py-1.5 rounded-lg border text-[10px] font-mono ${
                  settings.avatarAnimationEnabled
                    ? 'border-pink-400/60 bg-pink-500/15 text-pink-100'
                    : 'border-white/15 text-[#8A80A1]'
                }`}
              >
                Anim: {settings.avatarAnimationEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ reducedMotion: !settings.reducedMotion })}
                className={`py-1.5 rounded-lg border text-[10px] font-mono ${
                  settings.reducedMotion
                    ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                    : 'border-white/15 text-[#9A90B0]'
                }`}
              >
                Reduced Motion: {settings.reducedMotion ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REAL EMOTIONAL MEMORY JOURNAL */}
      {tab === 'journal' && <MemoryJournalPanel />}

      {/* TAB: STUDY PARTNER, GAMING COMPANION & 15 MINI-GAMES */}
      {tab === 'games' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPlayView('hub')}
              className={`px-2 py-1 rounded-md text-[10px] font-medium border ${
                playView === 'hub'
                  ? 'border-pink-400/70 bg-pink-500/20 text-pink-100'
                  : 'border-white/10 text-[#9A90B0]'
              }`}
            >
              Study &amp; Gaming Hub
            </button>
            <button
              type="button"
              onClick={() => setPlayView('minigames')}
              className={`px-2 py-1 rounded-md text-[10px] font-medium border ${
                playView === 'minigames'
                  ? 'border-purple-400/70 bg-purple-500/20 text-purple-100'
                  : 'border-white/10 text-[#9A90B0]'
              }`}
            >
              15 Mini-Games
            </button>
          </div>
          {playView === 'hub' ? (
            <StudyGamingHub
              nickname={settings.nickname || 'jaan'}
              isStreaming={isStreaming}
              onSendPrompt={onSendChatPrompt}
              onEmotionReaction={onMiniGameReaction}
              onOpenNokiaArcade={onOpenNokiaArcade}
              onOpenMiniGames={() => setPlayView('minigames')}
            />
          ) : !activeGameMeta ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-pink-200 uppercase">
                  15 Playable Mini-Games
                </span>
                <div className="flex gap-1">
                  {(['easy', 'medium', 'hard'] as MiniGameDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase border ${
                        difficulty === d
                          ? 'border-pink-400 bg-pink-500/25 text-pink-100'
                          : 'border-white/10 text-[#9A90B0]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="max-h-[210px] overflow-y-auto overscroll-contain grid grid-cols-1 gap-1.5 pr-1">
                {GIRLFRIEND_15_MINIGAMES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => startGame(g.id, difficulty)}
                    className="p-2 rounded-xl border border-white/10 bg-[#09050F] hover:border-pink-400/50 text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-pink-500/12 border border-pink-400/25 flex items-center justify-center shrink-0">
                        <SemanticVectorIcon token={g.emoji} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-pink-50 truncate">{g.title}</p>
                        <p className="text-[10px] text-[#9A90B0] truncate">{g.description}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-pink-300 shrink-0">
                      {gameScores[g.id] ? `Best ${gameScores[g.id]}` : 'Play'}
                    </span>
                  </button>
                ))}
              </div>
              {gameHistory.length > 0 && (
                <p className="text-[10px] text-purple-200/75 truncate">
                  Last: {gameHistory[0].title} — {gameHistory[0].score} pts ({gameHistory[0].difficulty})
                </p>
              )}
            </>
          ) : (
            <div className="space-y-2 rounded-xl border border-pink-400/35 bg-[#09050F] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-pink-100 truncate inline-flex items-center gap-1.5">
                  <SemanticVectorIcon token={activeGameMeta.emoji} className="w-3.5 h-3.5" />
                  <span>{activeGameMeta.title}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-mono text-pink-300 mr-1">Score: {score}</span>
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="p-1 rounded border border-white/15 text-pink-100 hover:border-pink-400/60"
                    title={paused ? 'Resume' : 'Pause'}
                  >
                    {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => startGame(activeGameMeta.id, difficulty)}
                    className="p-1 rounded border border-white/15 text-pink-100 hover:border-pink-400/60"
                    title="Restart"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGameId(null)}
                    className="px-1.5 py-0.5 rounded border border-white/15 text-[10px] text-[#A2A8BC] hover:text-white"
                  >
                    All
                  </button>
                </div>
              </div>

              {paused ? (
                <p className="text-xs text-purple-200/80 py-3 text-center">Game paused — press Resume when ready!</p>
              ) : activeGameMeta.id === 'guess_number' ? (
                <div className="space-y-2">
                  <p className="text-xs text-pink-100">
                    Pick a number between 1 and {GUESS_NUMBER_MAX[difficulty]}! (Tries: {numAttempts})
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={GUESS_NUMBER_MAX[difficulty]}
                      value={numGuessInput}
                      onChange={(e) => setNumGuessInput(e.target.value)}
                      placeholder="Your guess..."
                      className="flex-1 min-w-0 rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = Number(numGuessInput);
                        if (!Number.isFinite(val) || val < 1) return;
                        setNumAttempts((a) => a + 1);
                        if (val === secretNum) {
                          finishRoundScore(
                            'guess_number',
                            difficulty === 'hard' ? 30 : difficulty === 'medium' ? 20 : 10,
                            'CELEBRATING',
                            `YAY!! একদম ঠিক ${secretNum}! আমি নতুন নম্বর ভাবছি!`
                          );
                          setSecretNum(1 + Math.floor(Math.random() * GUESS_NUMBER_MAX[difficulty]));
                          setNumAttempts(0);
                          setNumGuessInput('');
                        } else if (val < secretNum) {
                          setReaction('আরেকটু বড় ভাবো! (Higher!)');
                          onMiniGameReaction('TEASING', 'Guess too low');
                        } else {
                          setReaction('একটু ছোট হবে! (Lower!)');
                          onMiniGameReaction('PLAYFUL', 'Guess too high');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pink-500/30 border border-pink-400/60 text-xs text-pink-50 font-medium"
                    >
                      Guess
                    </button>
                  </div>
                </div>
              ) : activeGameMeta.id === 'rock_paper_scissors' ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {(['rock', 'paper', 'scissors'] as const).map((pick) => (
                    <button
                      key={pick}
                      type="button"
                      onClick={() => {
                        const res = playRockPaperScissors(pick);
                        finishRoundScore(
                          'rock_paper_scissors',
                          res.outcome === 'win' ? 10 : res.outcome === 'draw' ? 2 : 0,
                          res.emotion,
                          res.message
                        );
                      }}
                      className="py-2 rounded-lg border border-pink-400/35 bg-[#140B1F] text-xs capitalize text-pink-100 hover:bg-pink-500/20"
                    >
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <SemanticVectorIcon
                          token={pick === 'rock' ? '✊' : pick === 'paper' ? '✋' : '✌️'}
                          className="w-3.5 h-3.5"
                        />
                        <span>{pick}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : activeGameMeta.id === 'word_chain' ? (
                <div className="space-y-2">
                  <p className="text-xs text-pink-100">
                    Current word: <span className="font-mono text-pink-300 font-bold">{chainWord}</span> (start with{' '}
                    <span className="font-mono text-fuchsia-300 uppercase">
                      {chainWord.charAt(chainWord.length - 1)}
                    </span>
                    )
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={chainInput}
                      onChange={(e) => setChainInput(e.target.value)}
                      placeholder="Type a word..."
                      className="flex-1 min-w-0 rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = checkWordChainMove(chainWord, chainInput);
                        if (res.valid && res.faizaReplyWord) {
                          setChainWord(res.faizaReplyWord);
                          setChainInput('');
                          finishRoundScore('word_chain', 10, res.emotion, res.message);
                        } else {
                          setReaction(res.message);
                          onMiniGameReaction(res.emotion, 'Word chain miss');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pink-500/30 border border-pink-400/60 text-xs text-pink-50"
                    >
                      Go
                    </button>
                  </div>
                </div>
              ) : activeGameMeta.id === 'compliment_battle' ? (
                <div className="space-y-2">
                  <p className="text-xs text-pink-100">Write a sweet compliment to make FAIZA blush!</p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={textGameInput}
                      onChange={(e) => setTextGameInput(e.target.value)}
                      placeholder="Say something cute..."
                      className="flex-1 min-w-0 rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!textGameInput.trim()) return;
                        const reply = getNextComplimentLine(round);
                        setRound((r) => r + 1);
                        setTextGameInput('');
                        finishRoundScore('compliment_battle', 10, reply.emotion, reply.faizaCompliment);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pink-500/30 border border-pink-400/60 text-xs text-pink-50"
                    >
                      Send
                    </button>
                  </div>
                </div>
              ) : activeGameMeta.id === 'story_building' ? (
                <div className="space-y-2">
                  <div className="max-h-20 overflow-y-auto space-y-1 text-[11px] text-purple-100/90">
                    {storyLines.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={textGameInput}
                      onChange={(e) => setTextGameInput(e.target.value)}
                      placeholder="Add the next cute line..."
                      className="flex-1 min-w-0 rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!textGameInput.trim()) return;
                        setStoryLines((prev) => [
                          ...prev,
                          `You: ${textGameInput.trim()}`,
                          `FAIZA: আর ঠিক তখনই আকাশে একটা গোলাপি তারা জ্বলে উঠলো...`,
                        ]);
                        setTextGameInput('');
                        finishRoundScore('story_building', 10, 'DREAMY', 'ওহহো গল্পটা দারুণ জমে উঠেছে!');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pink-500/30 border border-pink-400/60 text-xs text-pink-50"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ) : activeGameMeta.id === 'memory_challenge' ? (
                <div className="space-y-2">
                  {memoryShow ? (
                    <p className="text-center text-lg py-2 tracking-widest">{memorySeq.join(' ')}</p>
                  ) : (
                    <>
                      <p className="text-[11px] text-purple-200">
                        Tap {memorySeq.length} emojis in order: {memoryInput.join(' ') || '—'}
                      </p>
                      <div className="grid grid-cols-6 gap-1">
                        {MEMORY_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              const next = [...memoryInput, em];
                              setMemoryInput(next);
                              if (next.length === memorySeq.length) {
                                const correct = next.every((v, i) => v === memorySeq[i]);
                                finishRoundScore(
                                  'memory_challenge',
                                  correct ? 20 : 0,
                                  correct ? 'PROUD' : 'GIGGLING',
                                  correct
                                    ? 'ওয়াও এত sharp memory!'
                                    : `হাহা sequence ছিল ${memorySeq.length} steps! আরেকবার!`
                                );
                                setMemorySeq(generateMemorySequence(difficulty));
                                setMemoryInput([]);
                                setMemoryShow(true);
                              }
                            }}
                            className="py-1.5 rounded-lg bg-[#140B1F] border border-white/15 hover:border-pink-400 flex items-center justify-center"
                          >
                            <SemanticVectorIcon token={em} className="w-4 h-4" />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                (() => {
                  const prompts = getMiniGamePrompts(activeGameMeta.id);
                  const current = prompts[round % prompts.length];
                  return (
                    <div className="space-y-2">
                      <p className="text-xs text-pink-100 leading-relaxed">{current.prompt}</p>
                      <div className="flex flex-col gap-1.5">
                        {(current.options || ['Play!']).map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              const win = idx === (current.answerIndex ?? 0);
                              finishRoundScore(
                                activeGameMeta.id,
                                win ? 10 : 3,
                                win ? current.emotionOnWin : current.emotionOnLose,
                                win ? current.reactionWin : current.reactionLose
                              );
                              setRound((r) => r + 1);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-pink-400/30 bg-[#140B1F] text-left text-xs text-pink-50 hover:bg-pink-500/20"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()
              )}

              {reaction && (
                <p className="text-[11px] rounded-lg border border-pink-400/30 bg-pink-500/10 px-2.5 py-1.5 text-pink-100">
                  {reaction}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 11 RITUALS + PROACTIVE SPARK */}
      {tab === 'rituals' && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              const res = generateProactiveGirlfriendCheckIn({
                settings,
                quietMode,
                recentAssistantTexts,
                usedIds: usedProactiveIds,
              });
              if (res.suppressed || !res.message) {
                setProactiveNotice(res.reason || 'Proactive check-in paused.');
              } else {
                setProactiveNotice(res.message.text);
                setUsedProactiveIds((prev) => [...prev.slice(-4), res.message!.id]);
                onTriggerProactive(res.message.prompt, res.message.emotion, res.message.text);
              }
            }}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-pink-500/25 to-purple-500/25 border border-pink-400/45 text-xs font-medium text-pink-100 hover:opacity-95"
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trigger Cute Check-In ({settings.proactiveLevel})</span>
            </span>
          </button>
          {proactiveNotice && (
            <p className="text-[11px] rounded-lg border border-purple-400/35 bg-[#09050F] px-2.5 py-1.5 text-pink-100">
              {proactiveNotice}
            </p>
          )}
          <div className="max-h-[195px] overflow-y-auto overscroll-contain space-y-1 pr-1">
            {GIRLFRIEND_RITUALS.map((ritual) => {
              const enabled = settings.enabledRituals[ritual.id] !== false;
              return (
                <div
                  key={ritual.id}
                  className="p-2 rounded-xl border border-white/10 bg-[#09050F] flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    disabled={!enabled || (sendActionsToChat && isStreaming)}
                    onClick={() => onTriggerRitual(ritual.id, sendActionsToChat)}
                    className="flex items-center gap-2 min-w-0 text-left disabled:opacity-45"
                  >
                    <span className="w-6 h-6 rounded-md bg-pink-500/10 border border-pink-400/20 flex items-center justify-center shrink-0">
                      <SemanticVectorIcon token={ritual.emoji} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-pink-50 truncate">{ritual.label}</p>
                      <p className="text-[10px] text-[#9A90B0] truncate">{ritual.description}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        enabledRituals: { ...settings.enabledRituals, [ritual.id]: !enabled },
                      })
                    }
                    className={`px-2 py-0.5 rounded text-[9px] font-mono border shrink-0 ${
                      enabled
                        ? 'border-pink-400/60 bg-pink-500/20 text-pink-100'
                        : 'border-white/15 text-[#8A80A1]'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Floating Companion Quick Settings + Honest Android Overlay Note */}
          <div className="rounded-xl border border-pink-400/25 bg-[#09050F] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase text-pink-200">
                Floating Companion
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ floatingCompanionEnabled: !settings.floatingCompanionEnabled })
                }
                className={`px-2 py-0.5 rounded border text-[9px] font-mono ${
                  settings.floatingCompanionEnabled
                    ? 'border-pink-400/60 bg-pink-500/20 text-pink-100'
                    : 'border-white/15 text-[#8E84A5]'
                }`}
              >
                {settings.floatingCompanionEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onChangeFloatingSide(side)}
                  className={`py-1 rounded border text-[10px] font-mono capitalize ${
                    floatingSide === side
                      ? 'border-purple-400/60 bg-purple-500/20 text-purple-100'
                      : 'border-white/10 text-[#9A90B0]'
                  }`}
                >
                  Dock {side}
                </button>
              ))}
            </div>
            <p className="text-[9px] text-[#8E84A5] leading-relaxed">
              {platformCap.isNativeAndroid
                ? 'Native Android build: system-wide floating overlay requires granting "Display over other apps" permission in Android settings.'
                : 'Web/PWA mode: floating companion stays active inside FAIZA AI. System-wide floating over other apps requires the native Android APK with overlay permission.'}
            </p>
          </div>
        </div>
      )}

      {/* TAB: PERSONALITY STUDIO & ADVANCED VOICE ENGINE */}
      {tab === 'studio' && (
        <div className="max-h-[285px] overflow-y-auto overscroll-contain space-y-3 pr-1">
          {/* 9 Personality Presets */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-pink-200">
              Personality Studio (9 Presets)
            </span>
            <div className="grid grid-cols-3 gap-1">
              {GIRLFRIEND_PERSONALITY_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({
                      personalityPreset: p.id,
                      ...p.defaults,
                    });
                    onMiniGameReaction(p.defaultEmotion, `Personality: ${p.label}`);
                  }}
                  className={`px-1.5 py-1.5 rounded-lg border text-[10px] text-left transition-colors ${
                    settings.personalityPreset === p.id
                      ? 'border-pink-400 bg-pink-500/25 text-pink-50'
                      : 'border-white/10 bg-[#09050F] text-[#B8B0CA] hover:border-pink-400/40'
                  }`}
                  title={p.tagline}
                >
                  <span className="flex items-center gap-1 truncate font-medium">
                    <SemanticVectorIcon token={p.emoji} className="w-3 h-3" />
                    <span className="truncate">{p.label}</span>
                  </span>
                </button>
              ))}
            </div>
            <label className="block space-y-1 pt-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Personality Intensity</span>
                <span className="font-mono text-pink-300">{settings.personalityIntensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.personalityIntensity}
                onChange={(e) => onUpdateSettings({ personalityIntensity: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={settings.customPersonalityDesc}
              onChange={(e) => onUpdateSettings({ customPersonalityDesc: e.target.value })}
              placeholder="Custom personality note (optional)..."
              className="w-full rounded-lg bg-[#09050F] border border-white/15 px-2.5 py-1.5 text-[11px] text-white placeholder:text-[#7E7494] focus:outline-none focus:border-pink-400"
            />
          </div>

          {/* Nickname */}
          <div className="space-y-1 border-t border-white/10 pt-2">
            <label className="text-[10px] font-mono uppercase text-pink-200">
              Affectionate Nickname
            </label>
            <input
              type="text"
              maxLength={24}
              value={settings.nickname}
              onChange={(e) => onUpdateSettings({ nickname: e.target.value })}
              className="w-full rounded-lg bg-[#09050F] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
            />
            <div className="flex flex-wrap gap-1">
              {GIRLFRIEND_NICKNAME_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onUpdateSettings({ nickname: n })}
                  className={`px-2 py-0.5 rounded text-[10px] border ${
                    settings.nickname === n
                      ? 'border-pink-400 bg-pink-500/20 text-pink-100'
                      : 'border-white/10 text-[#9A90B0]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Controls */}
          <div className="space-y-2 border-t border-white/10 pt-2">
            {renderFreqGroup('Humor Level', settings.humorLevel, (v) =>
              onUpdateSettings({ humorLevel: v })
            )}
            {renderFreqGroup('Playfulness Level', settings.playfulnessLevel, (v) =>
              onUpdateSettings({ playfulnessLevel: v })
            )}
            {renderFreqGroup('Proactive Chat', settings.proactiveLevel, (v) =>
              onUpdateSettings({ proactiveLevel: v })
            )}
            {renderFreqGroup('Cute Scolding', settings.scoldingLevel, (v) =>
              onUpdateSettings({ scoldingLevel: v })
            )}
            {renderFreqGroup('Virtual Affection', settings.affectionLevel, (v) =>
              onUpdateSettings({ affectionLevel: v })
            )}
            {renderFreqGroup('Playful Jealousy', settings.jealousyLevel, (v) =>
              onUpdateSettings({ jealousyLevel: v })
            )}
          </div>

          {/* Advanced Voice Conversation Engine */}
          <div className="space-y-2 border-t border-white/10 pt-2">
            <span className="text-[10px] font-mono uppercase text-pink-200">
              Voice Conversation Engine
            </span>
            <div className="flex flex-wrap gap-1">
              {GIRLFRIEND_VOICE_STYLE_PRESETS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onUpdateSettings({ voiceStylePreset: v.id })}
                  className={`px-2 py-0.5 rounded text-[10px] border ${
                    settings.voiceStylePreset === v.id
                      ? 'border-pink-400 bg-pink-500/20 text-pink-100'
                      : 'border-white/10 bg-[#09050F] text-[#9A90B0]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Speech Speed</span>
                <span className="font-mono text-pink-300">{settings.voiceSpeedPct}%</span>
              </div>
              <input
                type="range"
                min={75}
                max={130}
                value={settings.voiceSpeedPct}
                onChange={(e) => onUpdateSettings({ voiceSpeedPct: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Pitch Offset</span>
                <span className="font-mono text-pink-300">
                  {settings.pitchOffset >= 0 ? `+${settings.pitchOffset.toFixed(2)}` : settings.pitchOffset.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                value={Math.round(settings.pitchOffset * 100)}
                onChange={(e) => onUpdateSettings({ pitchOffset: Number(e.target.value) / 100 })}
                className="w-full accent-purple-400"
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-pink-100">Voice Volume</span>
                <span className="font-mono text-pink-300">{settings.voiceVolumePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.voiceVolumePct}
                onChange={(e) => onUpdateSettings({ voiceVolumePct: Number(e.target.value) })}
                className="w-full accent-pink-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onPreviewVoice(
                    `হ্যালো ${settings.nickname || 'jaan'}! আমি ফাইজা, ${settings.voiceStylePreset} ভয়েস স্টাইলে কথা বলছি।`,
                    activeEmotion
                  )
                }
                className="py-1.5 rounded-lg border border-pink-400/50 bg-pink-500/20 text-[10px] font-medium text-pink-100"
              >
                Preview Voice
              </button>
              <button
                type="button"
                onClick={onStopVoice}
                className="py-1.5 rounded-lg border border-rose-400/40 bg-rose-500/10 text-[10px] font-mono text-rose-200 hover:bg-rose-500/20"
              >
                Stop Voice
              </button>
              {onRegenerateLastReply && (
                <button
                  type="button"
                  disabled={!canRegenerateLastReply || isStreaming}
                  onClick={onRegenerateLastReply}
                  className="col-span-2 py-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 text-[10px] font-medium text-purple-100 inline-flex items-center justify-center gap-1 disabled:opacity-45"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Regenerate Last Reply</span>
                </button>
              )}
            </div>
          </div>

          {/* Aura Style, Timezone & Safety Controls */}
          <div className="space-y-1.5 border-t border-white/10 pt-2">
            <span className="text-[10px] font-mono uppercase text-pink-200">Classic Aura Tint</span>
            <div className="flex flex-wrap gap-1">
              {GIRLFRIEND_OUTFIT_STYLES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onUpdateSettings({ outfitStyle: o.id })}
                  className={`px-2 py-0.5 rounded-md text-[10px] border ${
                    settings.outfitStyle === o.id
                      ? 'border-pink-400 bg-pink-500/20 text-pink-100'
                      : 'border-white/10 bg-[#09050F] text-[#9A90B0]'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
              <span className="text-pink-100">Timezone</span>
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) => onUpdateSettings({ timezone: e.target.value })}
                className="w-32 rounded bg-[#09050F] border border-white/15 px-2 py-0.5 text-[10px] font-mono text-pink-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onUpdateSettings({ dayNightEnabled: !settings.dayNightEnabled })}
                className={`py-1.5 rounded-lg border text-[10px] font-mono ${
                  settings.dayNightEnabled
                    ? 'border-purple-400/60 bg-purple-500/15 text-purple-100'
                    : 'border-white/15 text-[#8A80A1]'
                }`}
              >
                Day/Night: {settings.dayNightEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={onToggleQuietMode}
                className={`py-1.5 rounded-lg border text-[10px] font-mono ${
                  quietMode
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                    : 'border-white/15 text-[#9A90B0]'
                }`}
              >
                Quiet Mode: {quietMode ? 'ON' : 'OFF'}
              </button>
            </div>
            <button
              type="button"
              onClick={onResetSettings}
              className="w-full py-1.5 rounded-lg border border-white/15 bg-[#09050F] text-[10px] text-[#C4BDD4] hover:border-pink-400/50 hover:text-pink-100 inline-flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Studio to Default</span>
            </button>
          </div>

          <p className="text-[10px] leading-relaxed text-[#8E84A5] border-t border-white/10 pt-2">
            FAIZA AI is developed by Faisal Ahmed. Girlfriend Mode is a fictional virtual AI companion and never claims genuine human consciousness or feelings.
          </p>
        </div>
      )}
    </section>
  );
};
