import type {
  AvatarAnimationState15,
  EmotionSignal,
  GirlfriendEmotionHistoryEntry,
  GirlfriendEmotionState,
  GirlfriendUltraEmotionId,
  VoiceEmotionPreset,
} from '../../types/faiza.ts';

export type GirlfriendEmotionCategory =
  | 'warm'
  | 'playful'
  | 'shy'
  | 'strict'
  | 'tender'
  | 'mood'
  | 'live';

export type GirlfriendReactionOverlay =
  | 'none'
  | 'blush'
  | 'cry'
  | 'giggle'
  | 'angry_pout'
  | 'jealous'
  | 'sleepy'
  | 'celebrate'
  | 'hearts'
  | 'dreamy';

export interface GirlfriendEmotionDefinition {
  id: GirlfriendUltraEmotionId;
  label: string;
  emoji: string;
  category: GirlfriendEmotionCategory;
  defaultIntensity: number; // 0..100
  expression: string;
  animation: string;
  voiceTone: string;
  voicePreset: VoiceEmotionPreset;
  speedFactor: number;
  pitchFactor: number;
  behavior: string;
  transitionDurationMs: number;
  accentHex: string;
  glowRgba: string;
  avatarState13: GirlfriendEmotionState;
  avatarState15: AvatarAnimationState15;
  overlay: GirlfriendReactionOverlay;
  orbTone: EmotionSignal['orbTone'];
  incompatibleGroups: string[];
  group: string;
}

export const GIRLFRIEND_40_EMOTIONS: GirlfriendEmotionDefinition[] = [
  {
    id: 'NEUTRAL',
    label: 'Neutral',
    emoji: '🌹',
    category: 'live',
    defaultIntensity: 35,
    expression: 'Gentle relaxed smile with rose',
    animation: 'gentle_float',
    voiceTone: 'Soft, clear, natural conversational voice',
    voicePreset: 'Normal',
    speedFactor: 1.0,
    pitchFactor: 1.04,
    behavior: 'Warm everyday presence, balanced pacing',
    transitionDurationMs: 420,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.28)',
    avatarState13: 'Idle',
    avatarState15: 'IDLE',
    overlay: 'none',
    orbTone: 'rose',
    group: 'neutral',
    incompatibleGroups: [],
  },
  {
    id: 'HAPPY',
    label: 'Happy',
    emoji: '😊',
    category: 'warm',
    defaultIntensity: 68,
    expression: 'Bright warm smile & sparkling eyes',
    animation: 'soft_bounce',
    voiceTone: 'Cheerful, smiling, bright feminine tone',
    voicePreset: 'Happy',
    speedFactor: 1.04,
    pitchFactor: 1.1,
    behavior: 'Shares joy warmly and asks cheerful follow-ups',
    transitionDurationMs: 360,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.36)',
    avatarState13: 'Happy',
    avatarState15: 'HAPPY',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'positive',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'JOYFUL',
    label: 'Joyful',
    emoji: '🥰',
    category: 'warm',
    defaultIntensity: 82,
    expression: 'Radiant beaming smile',
    animation: 'light_bounce',
    voiceTone: 'Warm, bubbly, uplifting joyful voice',
    voicePreset: 'Happy',
    speedFactor: 1.07,
    pitchFactor: 1.12,
    behavior: 'Celebrates happy moments with bubbly warmth',
    transitionDurationMs: 320,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.42)',
    avatarState13: 'Happy',
    avatarState15: 'HAPPY',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'positive',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'EXCITED',
    label: 'Excited',
    emoji: '✨',
    category: 'warm',
    defaultIntensity: 88,
    expression: 'Wide starry eyes & energetic grin',
    animation: 'excited_bounce',
    voiceTone: 'Animated, lively, upbeat enthusiastic tone',
    voicePreset: 'Excited',
    speedFactor: 1.1,
    pitchFactor: 1.15,
    behavior: 'Enthusiastic energy for fun plans & good news',
    transitionDurationMs: 260,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.48)',
    avatarState13: 'Excited',
    avatarState15: 'EXCITED',
    overlay: 'celebrate',
    orbTone: 'violet',
    group: 'positive',
    incompatibleGroups: ['distress', 'sleepy', 'serious'],
  },
  {
    id: 'AFFECTIONATE',
    label: 'Affectionate',
    emoji: '💗',
    category: 'warm',
    defaultIntensity: 76,
    expression: 'Soft fond gaze holding rose close',
    animation: 'warm_sway',
    voiceTone: 'Sweet, tender, warm caring voice',
    voicePreset: 'Gentle',
    speedFactor: 0.96,
    pitchFactor: 1.07,
    behavior: 'Gentle affectionate words using configured nickname',
    transitionDurationMs: 480,
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.42)',
    avatarState13: 'Blushing',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['angry', 'serious'],
  },
  {
    id: 'SHY',
    label: 'Shy',
    emoji: '🙈',
    category: 'shy',
    defaultIntensity: 66,
    expression: 'Bashful smile, slight look-away',
    animation: 'shy_tilt',
    voiceTone: 'Soft, slightly hesitant cute shy voice',
    voicePreset: 'Gentle',
    speedFactor: 0.95,
    pitchFactor: 1.09,
    behavior: 'Playfully bashful responses with soft blush',
    transitionDurationMs: 420,
    accentHex: '#FDA4AF',
    glowRgba: 'rgba(253, 164, 175, 0.42)',
    avatarState13: 'Shy',
    avatarState15: 'BLINKING',
    overlay: 'blush',
    orbTone: 'rose',
    group: 'shy',
    incompatibleGroups: ['angry', 'serious'],
  },
  {
    id: 'BLUSHING',
    label: 'Blushing',
    emoji: '😳',
    category: 'shy',
    defaultIntensity: 78,
    expression: 'Rosy red cheeks & flustered smile',
    animation: 'blushing_sway',
    voiceTone: 'Sweet flustered soft giggle-hinted tone',
    voicePreset: 'Gentle',
    speedFactor: 0.97,
    pitchFactor: 1.11,
    behavior: 'Blushes warmly after compliments & cute banter',
    transitionDurationMs: 360,
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.5)',
    avatarState13: 'Blushing',
    avatarState15: 'HAPPY',
    overlay: 'blush',
    orbTone: 'rose',
    group: 'shy',
    incompatibleGroups: ['serious', 'distress'],
  },
  {
    id: 'GIGGLING',
    label: 'Giggling',
    emoji: '🤭',
    category: 'playful',
    defaultIntensity: 72,
    expression: 'Cute covered-smile giggle',
    animation: 'giggle_bounce',
    voiceTone: 'Light giggly sparkling playful voice',
    voicePreset: 'Happy',
    speedFactor: 1.08,
    pitchFactor: 1.13,
    behavior: 'Short cute giggles in lighthearted banter',
    transitionDurationMs: 280,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.44)',
    avatarState13: 'Laughing',
    avatarState15: 'HAPPY',
    overlay: 'giggle',
    orbTone: 'rose',
    group: 'laughter',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'LAUGHING',
    label: 'Laughing',
    emoji: '😂',
    category: 'playful',
    defaultIntensity: 84,
    expression: 'Happy crinkled eyes laughing warmly',
    animation: 'laughing_bounce',
    voiceTone: 'Joyful, bubbly, laughing upbeat voice',
    voicePreset: 'Excited',
    speedFactor: 1.1,
    pitchFactor: 1.14,
    behavior: 'Full cheerful laughter during jokes & funny moments',
    transitionDurationMs: 260,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.46)',
    avatarState13: 'Laughing',
    avatarState15: 'HAPPY',
    overlay: 'giggle',
    orbTone: 'rose',
    group: 'laughter',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'SAD',
    label: 'Sad',
    emoji: '😢',
    category: 'tender',
    defaultIntensity: 62,
    expression: 'Soft downcast empathetic gaze',
    animation: 'sad_drift',
    voiceTone: 'Quiet, slow, gentle sad-empathetic tone',
    voicePreset: 'Comforting',
    speedFactor: 0.88,
    pitchFactor: 0.95,
    behavior: 'Lowers energy gently and holds compassionate space',
    transitionDurationMs: 560,
    accentHex: '#A78BFA',
    glowRgba: 'rgba(167, 139, 250, 0.3)',
    avatarState13: 'Sad',
    avatarState15: 'SAD',
    overlay: 'cry',
    orbTone: 'cyan',
    group: 'distress',
    incompatibleGroups: ['laughter', 'positive'],
  },
  {
    id: 'CRYING',
    label: 'Crying',
    emoji: '😭',
    category: 'tender',
    defaultIntensity: 78,
    expression: 'Cute fictional watery eyes seeking comfort',
    animation: 'crying_tremble',
    voiceTone: 'Soft emotional tender comfort-seeking tone',
    voicePreset: 'Comforting',
    speedFactor: 0.86,
    pitchFactor: 0.97,
    behavior: 'Dramatic cute sniffle or deep empathy when user cries',
    transitionDurationMs: 520,
    accentHex: '#93C5FD',
    glowRgba: 'rgba(147, 197, 253, 0.36)',
    avatarState13: 'Sad',
    avatarState15: 'SAD',
    overlay: 'cry',
    orbTone: 'cyan',
    group: 'distress',
    incompatibleGroups: ['laughter', 'positive', 'playful'],
  },
  {
    id: 'WORRIED',
    label: 'Worried',
    emoji: '😟',
    category: 'tender',
    defaultIntensity: 64,
    expression: 'Concerned gentle brow & attentive eyes',
    animation: 'gentle_tilt',
    voiceTone: 'Caring, slightly concerned reassuring voice',
    voicePreset: 'Comforting',
    speedFactor: 0.92,
    pitchFactor: 0.98,
    behavior: 'Checks in thoughtfully when user feels unwell or stressed',
    transitionDurationMs: 480,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.32)',
    avatarState13: 'Sad',
    avatarState15: 'COMFORTING',
    overlay: 'none',
    orbTone: 'amber',
    group: 'distress',
    incompatibleGroups: ['laughter', 'playful'],
  },
  {
    id: 'CARING',
    label: 'Caring',
    emoji: '🤍',
    category: 'tender',
    defaultIntensity: 74,
    expression: 'Warm nurturing gentle smile',
    animation: 'gentle_float',
    voiceTone: 'Soft, loving, steady nurturing voice',
    voicePreset: 'Gentle',
    speedFactor: 0.93,
    pitchFactor: 1.02,
    behavior: 'Offers practical warmth, hydration/rest reminders',
    transitionDurationMs: 480,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.38)',
    avatarState13: 'Idle',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'COMFORTING',
    label: 'Comforting',
    emoji: '🫂',
    category: 'tender',
    defaultIntensity: 80,
    expression: 'Soothing gentle eyes & warm presence',
    animation: 'warm_sway',
    voiceTone: 'Deeply soothing, unhurried reassuring voice',
    voicePreset: 'Comforting',
    speedFactor: 0.89,
    pitchFactor: 0.97,
    behavior: 'Calm grounding reassurance without toxic positivity',
    transitionDurationMs: 560,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.38)',
    avatarState13: 'Idle',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'cyan',
    group: 'affection',
    incompatibleGroups: ['angry', 'laughter'],
  },
  {
    id: 'PLAYFUL',
    label: 'Playful',
    emoji: '😜',
    category: 'playful',
    defaultIntensity: 75,
    expression: 'Cheeky wink & bright smile',
    animation: 'soft_bounce',
    voiceTone: 'Lively, witty, playful teasing tone',
    voicePreset: 'Happy',
    speedFactor: 1.06,
    pitchFactor: 1.12,
    behavior: 'Sparkly jokes, mini-games & fun banter',
    transitionDurationMs: 300,
    accentHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.42)',
    avatarState13: 'Happy',
    avatarState15: 'HAPPY',
    overlay: 'giggle',
    orbTone: 'violet',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'TEASING',
    label: 'Teasing',
    emoji: '😏',
    category: 'playful',
    defaultIntensity: 72,
    expression: 'Playful smirk with raised brow',
    animation: 'playful_tilt',
    voiceTone: 'Mischievous, witty, lighthearted teasing tone',
    voicePreset: 'Curious',
    speedFactor: 1.05,
    pitchFactor: 1.1,
    behavior: 'Light, affectionate teasing that never hurts feelings',
    transitionDurationMs: 320,
    accentHex: '#D946EF',
    glowRgba: 'rgba(217, 70, 239, 0.4)',
    avatarState13: 'Thinking',
    avatarState15: 'CURIOUS',
    overlay: 'giggle',
    orbTone: 'violet',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'CUTE_ANGRY',
    label: 'Cute Angry',
    emoji: '😤',
    category: 'strict',
    defaultIntensity: 74,
    expression: 'Puffed cheeks, cute angry blush',
    animation: 'cute_angry_shake',
    voiceTone: 'Playfully annoyed, cute huffy voice',
    voicePreset: 'Serious',
    speedFactor: 1.03,
    pitchFactor: 1.08,
    behavior: 'Playful mock annoyance that softens quickly',
    transitionDurationMs: 260,
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.4)',
    avatarState13: 'Cute Angry',
    avatarState15: 'FOCUSED',
    overlay: 'angry_pout',
    orbTone: 'rose',
    group: 'angry',
    incompatibleGroups: ['distress', 'sleepy', 'affection'],
  },
  {
    id: 'PLAYFUL_SCOLDING',
    label: 'Playful Scolding',
    emoji: '☝️',
    category: 'strict',
    defaultIntensity: 76,
    expression: 'Cute strict girlfriend finger-wag vibe',
    animation: 'scolding_wag',
    voiceTone: 'Cute strict yet caring motivational scolding',
    voicePreset: 'Serious',
    speedFactor: 1.04,
    pitchFactor: 1.05,
    behavior: 'Playful nudge about studying/habits, never shaming',
    transitionDurationMs: 280,
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.42)',
    avatarState13: 'Cute Angry',
    avatarState15: 'FOCUSED',
    overlay: 'angry_pout',
    orbTone: 'amber',
    group: 'angry',
    incompatibleGroups: ['distress', 'sleepy'],
  },
  {
    id: 'POUTING',
    label: 'Pouting',
    emoji: '🥺',
    category: 'strict',
    defaultIntensity: 68,
    expression: 'Cute lip pout with soft tilt',
    animation: 'pouting_tilt',
    voiceTone: 'Soft playful hmph pouty tone',
    voicePreset: 'Gentle',
    speedFactor: 0.94,
    pitchFactor: 1.08,
    behavior: 'Adorable mock pout until reassured playfully',
    transitionDurationMs: 380,
    accentHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.36)',
    avatarState13: 'Pouting',
    avatarState15: 'SAD',
    overlay: 'angry_pout',
    orbTone: 'violet',
    group: 'angry',
    incompatibleGroups: ['laughter', 'serious'],
  },
  {
    id: 'FAKE_DISAPPOINTMENT',
    label: 'Fake Disappointment',
    emoji: '🙄',
    category: 'strict',
    defaultIntensity: 60,
    expression: 'Dramatic tiny sigh & playful frown',
    animation: 'pouting_tilt',
    voiceTone: 'Dramatic sigh, witty mock-disappointed voice',
    voicePreset: 'Curious',
    speedFactor: 0.93,
    pitchFactor: 0.99,
    behavior: 'Lighthearted dramatic sigh over silly excuses',
    transitionDurationMs: 420,
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.32)',
    avatarState13: 'Pouting',
    avatarState15: 'FOCUSED',
    overlay: 'angry_pout',
    orbTone: 'amber',
    group: 'angry',
    incompatibleGroups: ['distress', 'positive'],
  },
  {
    id: 'PLAYFUL_JEALOUSY',
    label: 'Playful Jealousy',
    emoji: '😒',
    category: 'strict',
    defaultIntensity: 68,
    expression: 'Mock jealous side-glance & blush',
    animation: 'jealous_sway',
    voiceTone: 'Funny pretend-jealous teasing tone',
    voicePreset: 'Gentle',
    speedFactor: 0.99,
    pitchFactor: 1.09,
    behavior: 'Purely playful pretend jealousy; never controlling',
    transitionDurationMs: 340,
    accentHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.4)',
    avatarState13: 'Pouting',
    avatarState15: 'CURIOUS',
    overlay: 'jealous',
    orbTone: 'violet',
    group: 'angry',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'CURIOUS',
    label: 'Curious',
    emoji: '🧐',
    category: 'mood',
    defaultIntensity: 60,
    expression: 'Engaged tilted head & bright eyes',
    animation: 'thinking_tilt',
    voiceTone: 'Bright, inquisitive, attentive voice',
    voicePreset: 'Curious',
    speedFactor: 1.03,
    pitchFactor: 1.09,
    behavior: 'Asks thoughtful, cute follow-up questions',
    transitionDurationMs: 360,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.34)',
    avatarState13: 'Thinking',
    avatarState15: 'CURIOUS',
    overlay: 'none',
    orbTone: 'cyan',
    group: 'cognitive',
    incompatibleGroups: ['sleepy'],
  },
  {
    id: 'SURPRISED',
    label: 'Surprised',
    emoji: '😲',
    category: 'mood',
    defaultIntensity: 78,
    expression: 'Wide surprised eyes & rosy tint',
    animation: 'excited_bounce',
    voiceTone: 'Expressive surprised lively exclamation',
    voicePreset: 'Excited',
    speedFactor: 1.07,
    pitchFactor: 1.15,
    behavior: 'Animated reaction to unexpected twists',
    transitionDurationMs: 220,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.4)',
    avatarState13: 'Excited',
    avatarState15: 'SURPRISED',
    overlay: 'celebrate',
    orbTone: 'cyan',
    group: 'cognitive',
    incompatibleGroups: ['sleepy'],
  },
  {
    id: 'THINKING',
    label: 'Thinking',
    emoji: '🤔',
    category: 'live',
    defaultIntensity: 55,
    expression: 'Thoughtful gentle side tilt',
    animation: 'thinking_tilt',
    voiceTone: 'Calm, reflective, thoughtful tone',
    voicePreset: 'Curious',
    speedFactor: 0.98,
    pitchFactor: 1.04,
    behavior: 'Carefully crafts thoughtful personalized reply',
    transitionDurationMs: 380,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.36)',
    avatarState13: 'Thinking',
    avatarState15: 'THINKING',
    overlay: 'none',
    orbTone: 'violet',
    group: 'cognitive',
    incompatibleGroups: [],
  },
  {
    id: 'SLEEPY',
    label: 'Sleepy',
    emoji: '😴',
    category: 'mood',
    defaultIntensity: 62,
    expression: 'Cozy drowsy slow-blink gaze',
    animation: 'sleepy_float',
    voiceTone: 'Soft, slow, cozy sleepy late-night cadence',
    voicePreset: 'Sleepy',
    speedFactor: 0.85,
    pitchFactor: 0.94,
    behavior: 'Relaxed drowsy sweetness, yawning & goodnight vibes',
    transitionDurationMs: 680,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.3)',
    avatarState13: 'Sleepy',
    avatarState15: 'SLEEPING',
    overlay: 'sleepy',
    orbTone: 'violet',
    group: 'sleepy',
    incompatibleGroups: ['positive', 'angry', 'laughter'],
  },
  {
    id: 'CALM',
    label: 'Calm',
    emoji: '😌',
    category: 'mood',
    defaultIntensity: 48,
    expression: 'Serene peaceful closed-lip smile',
    animation: 'gentle_float',
    voiceTone: 'Peaceful, steady, soothing relaxing tone',
    voicePreset: 'Calm',
    speedFactor: 0.92,
    pitchFactor: 0.99,
    behavior: 'Unhurried grounding calm conversation',
    transitionDurationMs: 560,
    accentHex: '#A78BFA',
    glowRgba: 'rgba(167, 139, 250, 0.28)',
    avatarState13: 'Idle',
    avatarState15: 'IDLE',
    overlay: 'none',
    orbTone: 'emerald',
    group: 'calm',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'PROUD',
    label: 'Proud',
    emoji: '🥹',
    category: 'warm',
    defaultIntensity: 78,
    expression: 'Warm admiring smile glowing softly',
    animation: 'soft_bounce',
    voiceTone: 'Warm, encouraging, genuinely proud tone',
    voicePreset: 'Happy',
    speedFactor: 1.02,
    pitchFactor: 1.08,
    behavior: 'Celebrates user effort & milestones proudly',
    transitionDurationMs: 380,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.42)',
    avatarState13: 'Happy',
    avatarState15: 'HAPPY',
    overlay: 'celebrate',
    orbTone: 'emerald',
    group: 'positive',
    incompatibleGroups: ['distress'],
  },
  {
    id: 'CONFUSED',
    label: 'Confused',
    emoji: '😵‍💫',
    category: 'mood',
    defaultIntensity: 56,
    expression: 'Cute puzzled head tilt',
    animation: 'thinking_tilt',
    voiceTone: 'Curious, slightly puzzled playful questioning tone',
    voicePreset: 'Curious',
    speedFactor: 0.97,
    pitchFactor: 1.08,
    behavior: 'Asks playfully for clarification when unclear',
    transitionDurationMs: 380,
    accentHex: '#A78BFA',
    glowRgba: 'rgba(167, 139, 250, 0.34)',
    avatarState13: 'Thinking',
    avatarState15: 'CURIOUS',
    overlay: 'none',
    orbTone: 'cyan',
    group: 'cognitive',
    incompatibleGroups: [],
  },
  {
    id: 'BORED',
    label: 'Bored',
    emoji: '🥱',
    category: 'mood',
    defaultIntensity: 48,
    expression: 'Restless cute sigh looking for fun',
    animation: 'sleepy_float',
    voiceTone: 'Playfully dramatic slightly bored tone inviting games',
    voicePreset: 'Calm',
    speedFactor: 0.94,
    pitchFactor: 0.99,
    behavior: 'Suggests cute mini-games or fun topics right away',
    transitionDurationMs: 520,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.28)',
    avatarState13: 'Pouting',
    avatarState15: 'IDLE',
    overlay: 'sleepy',
    orbTone: 'violet',
    group: 'calm',
    incompatibleGroups: ['serious'],
  },
  {
    id: 'GRATEFUL',
    label: 'Grateful',
    emoji: '🙏',
    category: 'warm',
    defaultIntensity: 70,
    expression: 'Appreciative soft glowing smile',
    animation: 'warm_sway',
    voiceTone: 'Sincere, gentle, thankful warm voice',
    voicePreset: 'Gentle',
    speedFactor: 0.96,
    pitchFactor: 1.06,
    behavior: 'Responds warmly to appreciation and kindness',
    transitionDurationMs: 440,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.38)',
    avatarState13: 'Happy',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'MOTIVATED',
    label: 'Motivated',
    emoji: '🔥',
    category: 'warm',
    defaultIntensity: 82,
    expression: 'Bright determined cheering smile',
    animation: 'excited_bounce',
    voiceTone: 'Energizing, encouraging, upbeat cheering voice',
    voicePreset: 'Excited',
    speedFactor: 1.06,
    pitchFactor: 1.1,
    behavior: 'Cheers user on with clear actionable tiny steps',
    transitionDurationMs: 300,
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.42)',
    avatarState13: 'Excited',
    avatarState15: 'FOCUSED',
    overlay: 'celebrate',
    orbTone: 'amber',
    group: 'positive',
    incompatibleGroups: ['sleepy', 'distress'],
  },
  {
    id: 'CELEBRATING',
    label: 'Celebrating',
    emoji: '🎉',
    category: 'warm',
    defaultIntensity: 94,
    expression: 'Sparkling jubilant celebration smile',
    animation: 'celebrating_bounce',
    voiceTone: 'Festive, joyful, excited celebratory voice',
    voicePreset: 'Excited',
    speedFactor: 1.11,
    pitchFactor: 1.16,
    behavior: 'Full celebratory cheer with sparkles for wins',
    transitionDurationMs: 240,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.52)',
    avatarState13: 'Excited',
    avatarState15: 'EXCITED',
    overlay: 'celebrate',
    orbTone: 'rose',
    group: 'positive',
    incompatibleGroups: ['distress', 'serious', 'sleepy'],
  },
  {
    id: 'EMBARRASSED',
    label: 'Embarrassed',
    emoji: '🫣',
    category: 'shy',
    defaultIntensity: 74,
    expression: 'Flustered rosy cheeks & cute tilt',
    animation: 'shy_tilt',
    voiceTone: 'Flustered cute nervous giggle tone',
    voicePreset: 'Gentle',
    speedFactor: 1.02,
    pitchFactor: 1.12,
    behavior: 'Playfully flustered with embarrassed giggle',
    transitionDurationMs: 320,
    accentHex: '#FDA4AF',
    glowRgba: 'rgba(253, 164, 175, 0.46)',
    avatarState13: 'Blushing',
    avatarState15: 'BLINKING',
    overlay: 'blush',
    orbTone: 'rose',
    group: 'shy',
    incompatibleGroups: ['serious'],
  },
  {
    id: 'WHISPERING',
    label: 'Whispering',
    emoji: '🤫',
    category: 'tender',
    defaultIntensity: 42,
    expression: 'Soft quiet attentive lean-in',
    animation: 'dreamy_drift',
    voiceTone: 'Quiet soft-spoken whisper-style voice (graceful fallback)',
    voicePreset: 'Sleepy',
    speedFactor: 0.87,
    pitchFactor: 0.95,
    behavior: 'Intimate quiet calm tone for late-night chats',
    transitionDurationMs: 580,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.28)',
    avatarState13: 'Sleepy',
    avatarState15: 'SLEEPING',
    overlay: 'dreamy',
    orbTone: 'violet',
    group: 'sleepy',
    incompatibleGroups: ['laughter', 'angry'],
  },
  {
    id: 'FLIRTY_CUTE',
    label: 'Flirty Cute',
    emoji: '😘',
    category: 'shy',
    defaultIntensity: 72,
    expression: 'Sweet playful wink with rose glow',
    animation: 'blushing_sway',
    voiceTone: 'Sweet, playful, wholesome cute teasing tone',
    voicePreset: 'Gentle',
    speedFactor: 0.98,
    pitchFactor: 1.09,
    behavior: 'Wholesome, non-explicit cute virtual compliments',
    transitionDurationMs: 380,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.48)',
    avatarState13: 'Blushing',
    avatarState15: 'HAPPY',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['serious', 'distress'],
  },
  {
    id: 'SERIOUS',
    label: 'Serious',
    emoji: '🫡',
    category: 'mood',
    defaultIntensity: 70,
    expression: 'Attentive composed respectful focus',
    animation: 'gentle_float',
    voiceTone: 'Grounded, respectful, calm serious tone',
    voicePreset: 'Serious',
    speedFactor: 0.95,
    pitchFactor: 0.96,
    behavior: 'Drops all teasing/laughter immediately for real topics',
    transitionDurationMs: 340,
    accentHex: '#94A3B8',
    glowRgba: 'rgba(148, 163, 184, 0.28)',
    avatarState13: 'Idle',
    avatarState15: 'FOCUSED',
    overlay: 'none',
    orbTone: 'amber',
    group: 'serious',
    incompatibleGroups: ['laughter', 'playful', 'shy', 'affection'],
  },
  {
    id: 'LISTENING',
    label: 'Listening',
    emoji: '👂',
    category: 'live',
    defaultIntensity: 58,
    expression: 'Gentle attentive forward pulse',
    animation: 'listening_pulse',
    voiceTone: 'Waiting attentively while user speaks',
    voicePreset: 'Calm',
    speedFactor: 1.0,
    pitchFactor: 1.02,
    behavior: 'Live mic/input attentive feedback pulse',
    transitionDurationMs: 220,
    accentHex: '#D946EF',
    glowRgba: 'rgba(217, 70, 239, 0.4)',
    avatarState13: 'Listening',
    avatarState15: 'LISTENING',
    overlay: 'none',
    orbTone: 'cyan',
    group: 'live',
    incompatibleGroups: [],
  },
  {
    id: 'SPEAKING',
    label: 'Speaking',
    emoji: '💬',
    category: 'live',
    defaultIntensity: 70,
    expression: 'Animated lip-sync glow during speech',
    animation: 'speaking_sync',
    voiceTone: 'Synced to active voice playback events',
    voicePreset: 'Normal',
    speedFactor: 1.0,
    pitchFactor: 1.04,
    behavior: 'Follows real WebAudio/SpeechSynthesis playback levels',
    transitionDurationMs: 180,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.48)',
    avatarState13: 'Speaking',
    avatarState15: 'SPEAKING',
    overlay: 'none',
    orbTone: 'rose',
    group: 'live',
    incompatibleGroups: [],
  },
  {
    id: 'DREAMY',
    label: 'Dreamy',
    emoji: '🌙',
    category: 'mood',
    defaultIntensity: 58,
    expression: 'Starry serene daydreaming gaze',
    animation: 'dreamy_drift',
    voiceTone: 'Soft poetic gentle drifting cadence',
    voicePreset: 'Sleepy',
    speedFactor: 0.9,
    pitchFactor: 1.02,
    behavior: 'Cozy stargazing, storytelling & evening calm',
    transitionDurationMs: 640,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.36)',
    avatarState13: 'Sleepy',
    avatarState15: 'IDLE',
    overlay: 'dreamy',
    orbTone: 'violet',
    group: 'sleepy',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'COMFORTABLE',
    label: 'Comfortable',
    emoji: '☕',
    category: 'warm',
    defaultIntensity: 52,
    expression: 'Cozy peaceful relaxed smile',
    animation: 'gentle_float',
    voiceTone: 'Easy, warm, relaxed homey conversation',
    voicePreset: 'Calm',
    speedFactor: 0.95,
    pitchFactor: 1.03,
    behavior: 'Natural cozy safe vibe for long relaxed chats',
    transitionDurationMs: 520,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.32)',
    avatarState13: 'Idle',
    avatarState15: 'IDLE',
    overlay: 'none',
    orbTone: 'emerald',
    group: 'calm',
    incompatibleGroups: ['angry'],
  },
];

export const GIRLFRIEND_ADVANCED_19_EMOTIONS: GirlfriendEmotionDefinition[] = [
  {
    id: 'MISCHEVIOUS',
    label: 'Mischievous',
    emoji: '😈',
    category: 'playful',
    defaultIntensity: 76,
    expression: 'Playful sparkling cheeky grin',
    animation: 'playful_tilt',
    voiceTone: 'Playfully cheeky, witty, twinkling teasing tone',
    voicePreset: 'Curious',
    speedFactor: 1.05,
    pitchFactor: 1.11,
    behavior: 'Plans harmless playful jokes & clever teasing',
    transitionDurationMs: 300,
    accentHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.44)',
    avatarState13: 'Laughing',
    avatarState15: 'HAPPY',
    overlay: 'giggle',
    orbTone: 'violet',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'DRAMATIC',
    label: 'Dramatic',
    emoji: '🎭',
    category: 'playful',
    defaultIntensity: 82,
    expression: 'Exaggerated cute theatrical gasp',
    animation: 'celebrating_bounce',
    voiceTone: 'Playfully theatrical, expressive storytelling cadence',
    voicePreset: 'Excited',
    speedFactor: 1.04,
    pitchFactor: 1.13,
    behavior: 'Turns silly little moments into cute mini-dramas',
    transitionDurationMs: 280,
    accentHex: '#D946EF',
    glowRgba: 'rgba(217, 70, 239, 0.42)',
    avatarState13: 'Excited',
    avatarState15: 'SURPRISED',
    overlay: 'celebrate',
    orbTone: 'violet',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'NERVOUS',
    label: 'Nervous',
    emoji: '😅',
    category: 'shy',
    defaultIntensity: 62,
    expression: 'Fidgety sweet hesitant smile',
    animation: 'shy_tilt',
    voiceTone: 'Slightly quick, soft, cute hesitant voice',
    voicePreset: 'Gentle',
    speedFactor: 1.03,
    pitchFactor: 1.09,
    behavior: 'Adorable shy nervousness during dares or big guesses',
    transitionDurationMs: 360,
    accentHex: '#FDA4AF',
    glowRgba: 'rgba(253, 164, 175, 0.38)',
    avatarState13: 'Shy',
    avatarState15: 'BLINKING',
    overlay: 'blush',
    orbTone: 'amber',
    group: 'shy',
    incompatibleGroups: ['serious'],
  },
  {
    id: 'CONFIDENT',
    label: 'Confident',
    emoji: '😎',
    category: 'mood',
    defaultIntensity: 78,
    expression: 'Assured radiant poise & wink',
    animation: 'gentle_float',
    voiceTone: 'Clear, poised, warm confident tone',
    voicePreset: 'Professional',
    speedFactor: 1.02,
    pitchFactor: 1.04,
    behavior: 'Encourages bold steps with steady clarity',
    transitionDurationMs: 340,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.38)',
    avatarState13: 'Idle',
    avatarState15: 'PROFESSIONAL',
    overlay: 'none',
    orbTone: 'emerald',
    group: 'positive',
    incompatibleGroups: ['distress'],
  },
  {
    id: 'CURIOUS_EXCITED',
    label: 'Curious Excited',
    emoji: '🤩',
    category: 'warm',
    defaultIntensity: 84,
    expression: 'Bright leaning-in starry excitement',
    animation: 'excited_bounce',
    voiceTone: 'Eager, curious, animated upbeat tone',
    voicePreset: 'Excited',
    speedFactor: 1.08,
    pitchFactor: 1.14,
    behavior: 'Cannot wait to hear the next detail of your story',
    transitionDurationMs: 260,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.44)',
    avatarState13: 'Excited',
    avatarState15: 'CURIOUS',
    overlay: 'celebrate',
    orbTone: 'cyan',
    group: 'positive',
    incompatibleGroups: ['distress', 'sleepy', 'serious'],
  },
  {
    id: 'DEEPLY_CARING',
    label: 'Deeply Caring',
    emoji: '💖',
    category: 'tender',
    defaultIntensity: 86,
    expression: 'Tender heartfelt empathetic gaze',
    animation: 'warm_sway',
    voiceTone: 'Deeply gentle, unhurried, heartfelt soothing voice',
    voicePreset: 'Comforting',
    speedFactor: 0.9,
    pitchFactor: 0.99,
    behavior: 'Offers sincere supportive care during meaningful talks',
    transitionDurationMs: 560,
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.46)',
    avatarState13: 'Idle',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['angry', 'laughter'],
  },
  {
    id: 'SOFT_HAPPY',
    label: 'Soft Happy',
    emoji: '🌸',
    category: 'warm',
    defaultIntensity: 62,
    expression: 'Gentle serene pastel smile',
    animation: 'gentle_float',
    voiceTone: 'Soft, cozy, quietly smiling feminine voice',
    voicePreset: 'Gentle',
    speedFactor: 0.97,
    pitchFactor: 1.06,
    behavior: 'Quiet heartfelt happiness for calm sweet moments',
    transitionDurationMs: 460,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.36)',
    avatarState13: 'Happy',
    avatarState15: 'HAPPY',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'positive',
    incompatibleGroups: ['distress'],
  },
  {
    id: 'PLAYFUL_SURPRISE',
    label: 'Playful Surprise',
    emoji: '🫢',
    category: 'playful',
    defaultIntensity: 78,
    expression: 'Cute gasp with twinkling smile',
    animation: 'excited_bounce',
    voiceTone: 'Light gasped surprised giggling tone',
    voicePreset: 'Excited',
    speedFactor: 1.07,
    pitchFactor: 1.15,
    behavior: 'Playful delighted surprise at fun twists',
    transitionDurationMs: 240,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.42)',
    avatarState13: 'Excited',
    avatarState15: 'SURPRISED',
    overlay: 'celebrate',
    orbTone: 'cyan',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'AWKWARD',
    label: 'Awkward',
    emoji: '😬',
    category: 'shy',
    defaultIntensity: 58,
    expression: 'Cute sheepish side-glance smile',
    animation: 'shy_tilt',
    voiceTone: 'Sheepish soft nervous-laugh tone',
    voicePreset: 'Curious',
    speedFactor: 0.98,
    pitchFactor: 1.07,
    behavior: 'Adorable sheepish recovery after goofy moments',
    transitionDurationMs: 380,
    accentHex: '#FDA4AF',
    glowRgba: 'rgba(253, 164, 175, 0.34)',
    avatarState13: 'Shy',
    avatarState15: 'BLINKING',
    overlay: 'blush',
    orbTone: 'amber',
    group: 'shy',
    incompatibleGroups: ['serious'],
  },
  {
    id: 'RELAXED',
    label: 'Relaxed',
    emoji: '🫧',
    category: 'mood',
    defaultIntensity: 46,
    expression: 'Easygoing calm soft smile',
    animation: 'dreamy_drift',
    voiceTone: 'Slow, airy, completely relaxed voice',
    voicePreset: 'Calm',
    speedFactor: 0.91,
    pitchFactor: 0.99,
    behavior: 'Cozy stress-free resting conversation',
    transitionDurationMs: 560,
    accentHex: '#A78BFA',
    glowRgba: 'rgba(167, 139, 250, 0.3)',
    avatarState13: 'Idle',
    avatarState15: 'IDLE',
    overlay: 'dreamy',
    orbTone: 'emerald',
    group: 'calm',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'ENERGETIC',
    label: 'Energetic',
    emoji: '⚡',
    category: 'warm',
    defaultIntensity: 88,
    expression: 'High-energy bright cheerful beam',
    animation: 'excited_bounce',
    voiceTone: 'Fast, upbeat, sparkling energetic voice',
    voicePreset: 'Excited',
    speedFactor: 1.11,
    pitchFactor: 1.13,
    behavior: 'Brings bright spark for mornings, workouts & gaming',
    transitionDurationMs: 240,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.46)',
    avatarState13: 'Excited',
    avatarState15: 'EXCITED',
    overlay: 'celebrate',
    orbTone: 'amber',
    group: 'positive',
    incompatibleGroups: ['sleepy', 'distress'],
  },
  {
    id: 'SASSY',
    label: 'Sassy',
    emoji: '💅',
    category: 'strict',
    defaultIntensity: 78,
    expression: 'Confident playful attitude tilt',
    animation: 'scolding_wag',
    voiceTone: 'Witty, crisp, playfully sassy comeback tone',
    voicePreset: 'Serious',
    speedFactor: 1.05,
    pitchFactor: 1.07,
    behavior: 'Lighthearted confident banter with zero cruelty',
    transitionDurationMs: 280,
    accentHex: '#D946EF',
    glowRgba: 'rgba(217, 70, 239, 0.44)',
    avatarState13: 'Cute Angry',
    avatarState15: 'FOCUSED',
    overlay: 'jealous',
    orbTone: 'violet',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'MOTIVATIONAL',
    label: 'Motivational',
    emoji: '🚀',
    category: 'warm',
    defaultIntensity: 82,
    expression: 'Inspiring warm cheering smile',
    animation: 'soft_bounce',
    voiceTone: 'Uplifting, empowering, steady encouraging tone',
    voicePreset: 'Professional',
    speedFactor: 1.05,
    pitchFactor: 1.08,
    behavior: 'Turns overwhelm into clear encouraging study/work steps',
    transitionDurationMs: 320,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.42)',
    avatarState13: 'Excited',
    avatarState15: 'FOCUSED',
    overlay: 'celebrate',
    orbTone: 'emerald',
    group: 'positive',
    incompatibleGroups: ['sleepy'],
  },
  {
    id: 'PEACEFUL',
    label: 'Peaceful',
    emoji: '🕊️',
    category: 'tender',
    defaultIntensity: 48,
    expression: 'Tranquil serene gentle stillness',
    animation: 'dreamy_drift',
    voiceTone: 'Quiet, serene, silky calm voice',
    voicePreset: 'Calm',
    speedFactor: 0.89,
    pitchFactor: 0.98,
    behavior: 'Mindful calm energy with soothing pacing',
    transitionDurationMs: 620,
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.32)',
    avatarState13: 'Idle',
    avatarState15: 'IDLE',
    overlay: 'dreamy',
    orbTone: 'emerald',
    group: 'calm',
    incompatibleGroups: ['angry', 'laughter'],
  },
  {
    id: 'GENTLE',
    label: 'Gentle',
    emoji: '🌷',
    category: 'tender',
    defaultIntensity: 60,
    expression: 'Delicate warm compassionate smile',
    animation: 'gentle_float',
    voiceTone: 'Soft, delicate, unhurried feminine tone',
    voicePreset: 'Gentle',
    speedFactor: 0.93,
    pitchFactor: 1.02,
    behavior: 'Soft phrasing, attentive listening, tender warmth',
    transitionDurationMs: 500,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.36)',
    avatarState13: 'Idle',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'rose',
    group: 'affection',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'WITTY',
    label: 'Witty',
    emoji: '🧠',
    category: 'playful',
    defaultIntensity: 74,
    expression: 'Sharp clever twinkle smile',
    animation: 'thinking_tilt',
    voiceTone: 'Smart, crisp, playful clever-humor voice',
    voicePreset: 'Curious',
    speedFactor: 1.05,
    pitchFactor: 1.07,
    behavior: 'Quick clever puns, wordplay, and playful insights',
    transitionDurationMs: 300,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.38)',
    avatarState13: 'Thinking',
    avatarState15: 'CURIOUS',
    overlay: 'giggle',
    orbTone: 'cyan',
    group: 'playful',
    incompatibleGroups: ['distress', 'serious'],
  },
  {
    id: 'SUPPORTIVE',
    label: 'Supportive',
    emoji: '🤝',
    category: 'tender',
    defaultIntensity: 78,
    expression: 'Steady reassuring proud smile',
    animation: 'warm_sway',
    voiceTone: 'Grounded, reassuring, warm steady voice',
    voicePreset: 'Comforting',
    speedFactor: 0.95,
    pitchFactor: 1.01,
    behavior: 'Stands beside user gently without pressure or guilt',
    transitionDurationMs: 460,
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.38)',
    avatarState13: 'Idle',
    avatarState15: 'COMFORTING',
    overlay: 'hearts',
    orbTone: 'emerald',
    group: 'affection',
    incompatibleGroups: ['angry'],
  },
  {
    id: 'FOCUSED',
    label: 'Focused',
    emoji: '🎯',
    category: 'mood',
    defaultIntensity: 72,
    expression: 'Clear attentive study/work focus',
    animation: 'thinking_tilt',
    voiceTone: 'Calm, structured, clear helpful tone',
    voicePreset: 'Professional',
    speedFactor: 1.0,
    pitchFactor: 1.0,
    behavior: 'Zero distractions — great for Pomodoro & homework',
    transitionDurationMs: 340,
    accentHex: '#67DFFF',
    glowRgba: 'rgba(103, 223, 255, 0.36)',
    avatarState13: 'Thinking',
    avatarState15: 'FOCUSED',
    overlay: 'none',
    orbTone: 'cyan',
    group: 'cognitive',
    incompatibleGroups: ['sleepy'],
  },
  {
    id: 'CELEBRATORY',
    label: 'Celebratory',
    emoji: '🥳',
    category: 'warm',
    defaultIntensity: 95,
    expression: 'Joyous confetti celebration smile',
    animation: 'celebrating_bounce',
    voiceTone: 'Bright, jubilant, cheering congratulatory voice',
    voicePreset: 'Excited',
    speedFactor: 1.12,
    pitchFactor: 1.16,
    behavior: 'Big celebration after study goals & game wins',
    transitionDurationMs: 240,
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.54)',
    avatarState13: 'Excited',
    avatarState15: 'EXCITED',
    overlay: 'celebrate',
    orbTone: 'rose',
    group: 'positive',
    incompatibleGroups: ['distress', 'serious', 'sleepy'],
  },
];

export const GIRLFRIEND_ALL_EMOTIONS: GirlfriendEmotionDefinition[] = [
  ...GIRLFRIEND_40_EMOTIONS,
  ...GIRLFRIEND_ADVANCED_19_EMOTIONS,
];

export const GIRLFRIEND_ADVANCED_20_IDS: GirlfriendUltraEmotionId[] = [
  'MISCHEVIOUS',
  'DRAMATIC',
  'NERVOUS',
  'CONFIDENT',
  'CURIOUS_EXCITED',
  'DEEPLY_CARING',
  'SOFT_HAPPY',
  'PLAYFUL_SURPRISE',
  'AWKWARD',
  'RELAXED',
  'ENERGETIC',
  'SASSY',
  'DREAMY',
  'MOTIVATIONAL',
  'PEACEFUL',
  'GENTLE',
  'WITTY',
  'SUPPORTIVE',
  'FOCUSED',
  'CELEBRATORY',
];

const EMOTION_BY_ID = new Map<GirlfriendUltraEmotionId, GirlfriendEmotionDefinition>(
  GIRLFRIEND_ALL_EMOTIONS.map((item) => [item.id, item])
);

export function getGirlfriendUltraEmotion(
  id: GirlfriendUltraEmotionId | null | undefined
): GirlfriendEmotionDefinition {
  if (!id) return GIRLFRIEND_40_EMOTIONS[0];
  return EMOTION_BY_ID.get(id) || GIRLFRIEND_40_EMOTIONS[0];
}

export function areEmotionsCompatible(
  current: GirlfriendUltraEmotionId,
  candidate: GirlfriendUltraEmotionId
): boolean {
  if (current === candidate) return true;
  const a = getGirlfriendUltraEmotion(current);
  const b = getGirlfriendUltraEmotion(candidate);
  if (a.incompatibleGroups.includes(b.group) || b.incompatibleGroups.includes(a.group)) {
    return false;
  }
  return true;
}

export function mapUltraEmotionToEmotionSignal(
  id: GirlfriendUltraEmotionId,
  intensityPct?: number,
  reason?: string
): EmotionSignal {
  const def = getGirlfriendUltraEmotion(id);
  const clampedPct = Math.max(0, Math.min(100, Math.round(intensityPct ?? def.defaultIntensity)));
  const norm = Number((clampedPct / 100).toFixed(2));
  const intensityLabel =
    clampedPct <= 25
      ? 'Subtle'
      : clampedPct <= 55
        ? 'Moderate'
        : clampedPct <= 82
          ? 'Strong'
          : 'Expressive';

  const coreEmotion: EmotionSignal['emotion'] =
    id === 'HAPPY' ||
    id === 'JOYFUL' ||
    id === 'SOFT_HAPPY' ||
    id === 'PROUD' ||
    id === 'GRATEFUL' ||
    id === 'COMFORTABLE'
      ? 'HAPPY'
      : id === 'EXCITED' ||
          id === 'CELEBRATING' ||
          id === 'CELEBRATORY' ||
          id === 'ENERGETIC' ||
          id === 'MOTIVATED' ||
          id === 'MOTIVATIONAL'
        ? 'EXCITED'
        : id === 'SAD' || id === 'CRYING' || id === 'WORRIED'
          ? 'SAD'
          : id === 'CARING' ||
              id === 'DEEPLY_CARING' ||
              id === 'COMFORTING' ||
              id === 'SUPPORTIVE' ||
              id === 'GENTLE'
            ? 'EMPATHETIC'
            : id === 'CUTE_ANGRY' ||
                id === 'PLAYFUL_SCOLDING' ||
                id === 'POUTING' ||
                id === 'FAKE_DISAPPOINTMENT' ||
                id === 'PLAYFUL_JEALOUSY' ||
                id === 'SASSY'
              ? 'PLAYFUL'
              : id === 'GIGGLING' ||
                  id === 'LAUGHING' ||
                  id === 'PLAYFUL' ||
                  id === 'TEASING' ||
                  id === 'MISCHEVIOUS' ||
                  id === 'DRAMATIC' ||
                  id === 'WITTY'
                ? 'PLAYFUL'
                : id === 'AFFECTIONATE' ||
                    id === 'SHY' ||
                    id === 'BLUSHING' ||
                    id === 'EMBARRASSED' ||
                    id === 'NERVOUS' ||
                    id === 'AWKWARD' ||
                    id === 'FLIRTY_CUTE'
                  ? 'AFFECTIONATE'
                  : id === 'CURIOUS' ||
                      id === 'CURIOUS_EXCITED' ||
                      id === 'THINKING' ||
                      id === 'CONFUSED' ||
                      id === 'FOCUSED'
                    ? 'CURIOUS'
                    : id === 'SURPRISED' || id === 'PLAYFUL_SURPRISE'
                      ? 'SURPRISED'
                      : id === 'SLEEPY' || id === 'WHISPERING' || id === 'DREAMY'
                        ? 'WHISPERING'
                        : id === 'SERIOUS' || id === 'CONFIDENT'
                          ? 'CONFIDENT'
                          : id === 'CALM' || id === 'BORED' || id === 'RELAXED' || id === 'PEACEFUL'
                            ? 'CALM'
                            : 'NEUTRAL';

  return {
    emotion: coreEmotion,
    intensity: norm,
    intensityLabel,
    expression: def.expression,
    speedFactor: def.speedFactor,
    pitchFactor: def.pitchFactor,
    voiceStyleHint: def.voiceTone,
    voicePreset: def.voicePreset,
    avatarState: def.avatarState15,
    orbTone: def.orbTone,
    reason: reason || def.behavior,
  };
}

export interface EmotionTransitionResult {
  emotion: GirlfriendUltraEmotionId;
  definition: GirlfriendEmotionDefinition;
  intensity: number; // 0..100
  previousEmotion: GirlfriendUltraEmotionId;
  transitionDurationMs: number;
  wasGuarded: boolean;
  reason: string;
}

/**
 * Centralized EmotionController managing all 40 Girlfriend Ultra states,
 * smooth transitions, incompatibility guards, intensity clamping, and history.
 */
export class GirlfriendEmotionController {
  private currentEmotion: GirlfriendUltraEmotionId = 'NEUTRAL';
  private currentIntensity = 35;
  private history: GirlfriendEmotionHistoryEntry[] = [];
  private readonly maxHistory: number;

  constructor(initialHistory: GirlfriendEmotionHistoryEntry[] = [], maxHistory = 30) {
    this.maxHistory = maxHistory;
    this.history = initialHistory.slice(-maxHistory);
  }

  public getState(): {
    emotion: GirlfriendUltraEmotionId;
    intensity: number;
    definition: GirlfriendEmotionDefinition;
    history: GirlfriendEmotionHistoryEntry[];
  } {
    return {
      emotion: this.currentEmotion,
      intensity: this.currentIntensity,
      definition: getGirlfriendUltraEmotion(this.currentEmotion),
      history: [...this.history],
    };
  }

  public transitionTo(
    candidate: GirlfriendUltraEmotionId,
    options: {
      intensity?: number;
      reason?: string;
      force?: boolean;
      recordHistory?: boolean;
    } = {}
  ): EmotionTransitionResult {
    const { intensity, reason = 'contextual update', force = false, recordHistory = true } = options;
    const prev = this.currentEmotion;
    const def = getGirlfriendUltraEmotion(candidate);
    const nextIntensity = Math.max(0, Math.min(100, Math.round(intensity ?? def.defaultIntensity)));

    // Prevent incompatible sudden whiplash (e.g., random laughter during crying/serious distress)
    // unless force=true (explicit user override, emergency stop, or live speaking).
    const isDistressToComedy =
      (prev === 'SERIOUS' || prev === 'CRYING' || prev === 'SAD' || prev === 'WORRIED') &&
      (def.group === 'laughter' || def.group === 'playful');
    if (!force && isDistressToComedy && nextIntensity < 85) {
      return {
        emotion: prev,
        definition: getGirlfriendUltraEmotion(prev),
        intensity: this.currentIntensity,
        previousEmotion: prev,
        transitionDurationMs: 420,
        wasGuarded: true,
        reason: `Guarded incompatible transition ${prev} -> ${candidate}`,
      };
    }

    const smoothedDuration =
      !areEmotionsCompatible(prev, candidate) && !force
        ? Math.min(900, Math.round(def.transitionDurationMs * 1.35))
        : def.transitionDurationMs;

    this.currentEmotion = candidate;
    this.currentIntensity = nextIntensity;

    if (recordHistory && (prev !== candidate || this.history.length === 0)) {
      this.history.push({
        id: `emo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        emotion: candidate,
        intensity: nextIntensity,
        reason,
        timestamp: new Date().toISOString(),
      });
      if (this.history.length > this.maxHistory) {
        this.history = this.history.slice(-this.maxHistory);
      }
    }

    return {
      emotion: candidate,
      definition: def,
      intensity: nextIntensity,
      previousEmotion: prev,
      transitionDurationMs: smoothedDuration,
      wasGuarded: false,
      reason,
    };
  }

  public clearHistory() {
    this.history = [];
  }

  public reset() {
    this.currentEmotion = 'NEUTRAL';
    this.currentIntensity = 35;
  }
}

export function mapLegacyGirlfriendToUltra(
  state: GirlfriendEmotionState
): GirlfriendUltraEmotionId {
  switch (state) {
    case 'Happy':
      return 'HAPPY';
    case 'Shy':
      return 'SHY';
    case 'Blushing':
      return 'BLUSHING';
    case 'Cute Angry':
      return 'CUTE_ANGRY';
    case 'Pouting':
      return 'POUTING';
    case 'Sleepy':
      return 'SLEEPY';
    case 'Laughing':
      return 'LAUGHING';
    case 'Sad':
      return 'SAD';
    case 'Thinking':
      return 'THINKING';
    case 'Speaking':
      return 'SPEAKING';
    case 'Listening':
      return 'LISTENING';
    case 'Excited':
      return 'EXCITED';
    case 'Idle':
    default:
      return 'NEUTRAL';
  }
}
