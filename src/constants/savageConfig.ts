import type {
  SavageExpression,
  SavageQuickActionId,
  SavageRoastStyle,
  SavageVoicePersonality,
} from '../types/faiza.ts';
import {
  DEFAULT_SAVAGE_INTENSITY,
  FAIZA_EMOTIONS,
  FAIZA_VOICE_STYLES,
  SAVAGE_15_STYLES,
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_INTENSITY_TIERS,
  SAVAGE_STYLE_GUIDES,
  extractStreamingSavageReply,
  getIntensityTierFromLevel,
  getLevelFromIntensityTier,
  getSavageIntensityMeta,
  mapEmotionSignalToFaizaEmotion,
  mapFaizaEmotionToEmotionSignal,
  mapFaizaEmotionToSavageExpression,
  mapFaizaEmotionToVoiceStyle,
  normalizeSavageIntensity,
  normalizeSavageStyle,
  parseSavageStructuredResponse,
  resolveFaizaEmotion,
  resolveSavageExpression,
} from '../services/savage/savageEngine.ts';
import type { SavageIntensityOption } from '../services/savage/savageEngine.ts';

/**
 * Configurable Savage Character PNG asset reference.
 * Preserves original RGBA transparency and 1024x1536 proportions (object-contain).
 */
export const SAVAGE_AVATAR_IMAGE_SRC =
  '/assets/aistudio/file_00000000d9308211895ec693cace9462_f54ad738.webp';
export const SAVAGE_AVATAR_FALLBACK_SRC = '/assets/faiza-savage-character.webp';

export const SAVAGE_CHARACTER_ASPECT_RATIO = '1024 / 1536';

export {
  DEFAULT_SAVAGE_INTENSITY,
  FAIZA_EMOTIONS,
  FAIZA_VOICE_STYLES,
  SAVAGE_15_STYLES,
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_INTENSITY_TIERS,
  extractStreamingSavageReply,
  getIntensityTierFromLevel,
  getLevelFromIntensityTier,
  getSavageIntensityMeta,
  mapEmotionSignalToFaizaEmotion,
  mapFaizaEmotionToEmotionSignal,
  mapFaizaEmotionToSavageExpression,
  mapFaizaEmotionToVoiceStyle,
  normalizeSavageIntensity,
  normalizeSavageStyle,
  parseSavageStructuredResponse,
  resolveFaizaEmotion,
  resolveSavageExpression,
};
export type { SavageIntensityOption };

export interface SavageStyleOption {
  id: SavageRoastStyle;
  label: string;
  hint: string;
}

export const SAVAGE_ROAST_STYLES: SavageStyleOption[] = [
  { id: 'Auto', label: 'Auto (Context-Aware)', hint: SAVAGE_STYLE_GUIDES.Auto.summary },
  ...SAVAGE_15_STYLES.map((styleId) => ({
    id: styleId,
    label: styleId,
    hint: SAVAGE_STYLE_GUIDES[styleId].summary,
  })),
];

export interface SavageQuickActionOption {
  id: SavageQuickActionId;
  emoji: string;
  label: string;
  chatChipLabel: string;
  subtitle: string;
  prompt: string;
  expression: SavageExpression;
}

export const SAVAGE_QUICK_ACTIONS: SavageQuickActionOption[] = [
  {
    id: 'roast_me',
    emoji: '🔥',
    label: 'ROAST ME',
    chatChipLabel: 'ROAST ME',
    subtitle: 'Instant context-aware smart roast',
    prompt:
      'Roast me! আমার কথা, vibe আর context দেখে তোর সবচেয়ে sharp আর funny একটা smart roast দে এখনই।',
    expression: 'Evil Smile',
  },
  {
    id: 'savage_reply',
    emoji: '😈',
    label: 'COMEBACK',
    chatChipLabel: 'COMEBACK',
    subtitle: 'Witty comeback & verbal clapback',
    prompt:
      'Give me a comeback — razor-sharp, unforgettable, আর witty একটা savage reply দে এখনই।',
    expression: 'Confident Smirk',
  },
  {
    id: 'logic_check',
    emoji: '🧠',
    label: 'LOGIC CHECK',
    chatChipLabel: 'LOGIC CHECK',
    subtitle: 'Expose weak thinking & destroy arguments',
    prompt:
      'Destroy my argument — আমার thinking আর plan-টা ruthless Logic Check এ ফেলাও, ভুল কোথায় ধরো।',
    expression: 'Side Eye',
  },
  {
    id: 'excuse_destroyer',
    emoji: '💀',
    label: 'DESTROY MY EXCUSE',
    chatChipLabel: 'DESTROY MY EXCUSE',
    subtitle: 'Catch procrastination & push action',
    prompt:
      'Excuse Destroyer ON কর! আমি এখন যা অজুহাত দিচ্ছি বা আলসেমি করছি সেটা ধরে রোস্ট কর আর কাজে নামা।',
    expression: 'Facepalm',
  },
  {
    id: 'make_me_laugh',
    emoji: '😂',
    label: 'MAKE IT FUNNY',
    chatChipLabel: 'MAKE IT FUNNY',
    subtitle: 'Pure stand-up comedy & unexpected punchlines',
    prompt:
      'Make it funny — একটা একদম fresh, sarcastic Bangla-Banglish stand-up roast বা observation দাও যাতে সত্যি হাসি পায়!',
    expression: 'Laughing',
  },
  {
    id: 'attitude_reply',
    emoji: '😏',
    label: 'FAIZA ATTITUDE',
    chatChipLabel: 'ATTITUDE',
    subtitle: 'Playfully stubborn queen attitude',
    prompt:
      'FAIZA attitude mode ON কর — playful stubbornness আর cheeky queen confidence দিয়ে tease কর।',
    expression: 'Confident',
  },
  {
    id: 'friendly_argument',
    emoji: '⚔️',
    label: 'FRIENDLY DEBATE',
    chatChipLabel: 'DEBATE',
    subtitle: 'Playfully disagree & challenge claims',
    prompt:
      'Start Friendly Argument Mode! আমার bold claim বা latest মতামত challenge করে witty debate শুরু কর।',
    expression: 'Wide Eyes',
  },
];

export const SAVAGE_EXPRESSIONS: Array<{
  id: SavageExpression;
  label: string;
  badgeText: string;
  accentHex: string;
}> = [
  { id: 'Evil Smile', label: 'Evil Smile', badgeText: 'Evil Smile', accentHex: '#E879F9' },
  { id: 'Laughing', label: 'Laughing', badgeText: 'Laughing', accentHex: '#F472B6' },
  { id: 'Side Eye', label: 'Side Eye', badgeText: 'Side Eye', accentHex: '#C084FC' },
  { id: 'Facepalm', label: 'Facepalm', badgeText: 'Facepalm', accentHex: '#FB7185' },
  { id: 'Confident', label: 'Confident', badgeText: 'Confident', accentHex: '#D946EF' },
  { id: 'Confident Smirk', label: 'Smirking', badgeText: 'Smirking', accentHex: '#A855F7' },
  { id: 'Shocked', label: 'Shocked', badgeText: 'Shocked', accentHex: '#EC4899' },
  { id: 'Wide Eyes', label: 'Wide Eyes', badgeText: 'Wide Eyes', accentHex: '#F472B6' },
  {
    id: 'Supportive Face',
    label: 'Supportive Face',
    badgeText: 'Supportive',
    accentHex: '#67DFFF',
  },
  {
    id: 'Angry but Funny',
    label: 'Angry-but-Funny',
    badgeText: 'Angry · Funny',
    accentHex: '#F43F5E',
  },
  { id: 'Thinking', label: 'Thinking', badgeText: 'Thinking', accentHex: '#8B5CF6' },
  { id: 'Idle', label: 'Idle', badgeText: 'Queen Idle', accentHex: '#B78CFF' },
];

export const SAVAGE_VOICE_PERSONALITIES: Array<{
  id: SavageVoicePersonality;
  label: string;
  tagline: string;
}> = [
  { id: 'Savage Queen', label: 'Savage Queen', tagline: 'Bold, charismatic & razor-sharp' },
  { id: 'Playful Menace', label: 'Playful Menace', tagline: 'Chaotic grin & rapid punchlines' },
  { id: 'Deadpan Sarcastic', label: 'Deadpan Sarcastic', tagline: 'Ice-cold dry delivery' },
  {
    id: 'Velvet Villain',
    label: 'Velvet Villain',
    tagline: 'Smooth, theatrical & menacingly smart',
  },
];
