import type {
  EmotionSignal,
  JarvisState,
  SavageExpression,
  SavageQuickActionId,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
} from '../types/faiza.ts';

/**
 * Configurable Savage Character PNG asset reference.
 * Preserves original RGBA transparency and 1199x1312 proportions (object-contain).
 */
export const SAVAGE_AVATAR_IMAGE_SRC = '/assets/faiza-savage-character.png';
export const SAVAGE_AVATAR_FALLBACK_SRC =
  '/assets/aistudio/file_00000000d4e482119267eb63d89fa838_e7060dd3.png';

export const SAVAGE_CHARACTER_ASPECT_RATIO = '1199 / 1312';

export interface SavageIntensityOption {
  level: SavageRoastIntensity;
  label: string;
  tagline: string;
  badgeColor: string;
  description: string;
}

export const SAVAGE_INTENSITY_LEVELS: SavageIntensityOption[] = [
  {
    level: 1,
    label: 'Cute',
    tagline: 'Playful Tease',
    badgeColor: '#E879F9',
    description: 'Sweet-but-cheeky banter, soft eye-rolls, zero harshness.',
  },
  {
    level: 2,
    label: 'Funny',
    tagline: 'Light Banter',
    badgeColor: '#C084FC',
    description: 'Quick punchlines, teasing observations, pure good humor.',
  },
  {
    level: 3,
    label: 'Savage',
    tagline: 'Sharp Wit',
    badgeColor: '#A855F7',
    description: 'Direct truth-bombs, sarcastic precision, zero sugarcoating.',
  },
  {
    level: 4,
    label: 'Elite',
    tagline: 'No Mercy Genius',
    badgeColor: '#F43F5E',
    description: 'Surgical roasts, ruthless logic checks, elite queen confidence.',
  },
  {
    level: 5,
    label: 'Maximum Comedy',
    tagline: 'Unhinged Legend',
    badgeColor: '#FB7185',
    description: 'Full stand-up roast energy, dramatic flair, unforgettable comebacks.',
  },
];

export interface SavageStyleOption {
  id: SavageRoastStyle;
  label: string;
  hint: string;
}

export const SAVAGE_ROAST_STYLES: SavageStyleOption[] = [
  { id: 'Auto', label: 'Auto', hint: 'Adapts automatically to your message' },
  { id: 'Sarcastic Queen', label: 'Sarcastic Queen', hint: 'Regal, poised & devastatingly dry' },
  { id: 'Bengali Street Comedy', label: 'Bengali Street Comedy', hint: 'Deshi adda punch & Bangla-Banglish zingers' },
  { id: 'Intellectual Roast', label: 'Intellectual Roast', hint: 'High-IQ logic dissection & sharp irony' },
  { id: 'Dark Comedy', label: 'Dark Comedy', hint: 'Dry, deadpan, edgy humor (safe bounds)' },
  { id: 'Gen-Z Humor', label: 'Gen-Z Humor', hint: 'Unhinged meme cadence & ruthless timing' },
  { id: 'Friendly Bullying', label: 'Friendly Bullying', hint: 'Best-friend roasting with zero fake politeness' },
  { id: 'Dramatic Villain', label: 'Dramatic Villain', hint: 'Theatrical cyberpunk mastermind monologue' },
  { id: 'Unexpected Comeback', label: 'Unexpected Comeback', hint: 'Plot-twist clapbacks nobody saw coming' },
];

export interface SavageQuickActionOption {
  id: SavageQuickActionId;
  emoji: string;
  label: string;
  subtitle: string;
  prompt: string;
  expression: SavageExpression;
}

export const SAVAGE_QUICK_ACTIONS: SavageQuickActionOption[] = [
  {
    id: 'roast_me',
    emoji: '🔥',
    label: 'ROAST ME',
    subtitle: 'Deliver an instant razor-sharp roast',
    prompt:
      'Roast me right now based on what you know about me or my vibe today. Be brutally funny, clever, and unapologetically savage.',
    expression: 'Evil Smile',
  },
  {
    id: 'savage_reply',
    emoji: '😈',
    label: 'SAVAGE REPLY',
    subtitle: 'Craft a killer comeback or clapback',
    prompt:
      'Give me a sharp, unforgettable savage comeback line right now — or ask what someone said to me so you can destroy them with class.',
    expression: 'Confident Smirk',
  },
  {
    id: 'logic_check',
    emoji: '🧠',
    label: 'LOGIC CHECK',
    subtitle: 'Expose weak thinking & bad plans',
    prompt:
      'Put my thinking through a ruthless Logic Check. Tell me to drop my latest idea or plan so you can expose every flaw cleanly.',
    expression: 'Side Eye',
  },
  {
    id: 'excuse_destroyer',
    emoji: '💀',
    label: 'EXCUSE DESTROYER',
    subtitle: 'Annihilate procrastination & excuses',
    prompt:
      'Activate Excuse Destroyer mode! Call out my procrastination and tell me to confess my current excuse so you can demolish it.',
    expression: 'Angry but Funny',
  },
  {
    id: 'make_me_laugh',
    emoji: '😂',
    label: 'MAKE ME LAUGH',
    subtitle: 'Pure stand-up comedy chaos',
    prompt:
      'Hit me with your funniest, smartest comedy bit or sarcastic observation right now — make me actually laugh out loud.',
    expression: 'Laughing',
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
  { id: 'Angry but Funny', label: 'Angry but Funny', badgeText: 'Angry · Funny', accentHex: '#F43F5E' },
  { id: 'Confident Smirk', label: 'Confident Smirk', badgeText: 'Smirk', accentHex: '#A855F7' },
  { id: 'Shocked', label: 'Shocked', badgeText: 'Shocked', accentHex: '#EC4899' },
  { id: 'Thinking', label: 'Thinking', badgeText: 'Calculating Roast', accentHex: '#8B5CF6' },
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
  { id: 'Velvet Villain', label: 'Velvet Villain', tagline: 'Smooth, theatrical & menacingly smart' },
];

export function resolveSavageExpression(params: {
  jarvisState: JarvisState;
  emotion?: EmotionSignal | null;
  latestText?: string;
}): SavageExpression {
  const { jarvisState, emotion, latestText } = params;

  if (
    jarvisState === 'THINKING' ||
    jarvisState === 'ANALYZING' ||
    jarvisState === 'SEARCHING' ||
    jarvisState === 'TOOL_EXECUTING' ||
    jarvisState === 'EXECUTING'
  ) {
    return 'Thinking';
  }

  if (jarvisState === 'ERROR') {
    return 'Facepalm';
  }

  if (jarvisState === 'INTERRUPTED') {
    return 'Shocked';
  }

  if (jarvisState === 'LISTENING' || jarvisState === 'USER_SPEAKING') {
    return 'Side Eye';
  }

  const text = (latestText || '').toLowerCase();
  if (text) {
    if (/(😂|🤣|haha|lol|lmao|হাহা|হাসতে|comedy|hilarious)/.test(text)) {
      return 'Laughing';
    }
    if (/(facepalm|seriously\??|bruh|কী বলো|ভাই রে|oh no|sigh|excuse)/.test(text)) {
      return 'Facepalm';
    }
    if (/(wtf|what\?!|wait what|shocked|no way|সত্যি\?!|আরে বাপ রে)/.test(text)) {
      return 'Shocked';
    }
    if (/(side.?eye|really\??|doubt|logic|flaw|সন্দেহ)/.test(text)) {
      return 'Side Eye';
    }
    if (/(stop|listen here|don't test me|dare|excuse|laziness|ফালতু|চুপ)/.test(text)) {
      return 'Angry but Funny';
    }
    if (/(😈|🔥|roast|burn|destroy|cooked|নাস্তানাবুদ|খেয়ে দিছি)/.test(text)) {
      return 'Evil Smile';
    }
  }

  if (emotion) {
    switch (emotion.emotion) {
      case 'PLAYFUL':
      case 'HAPPY':
      case 'EXCITED':
        return 'Laughing';
      case 'CURIOUS':
      case 'CALM':
        return 'Side Eye';
      case 'FRUSTRATED':
      case 'ANGRY':
        return 'Angry but Funny';
      case 'SURPRISED':
        return 'Shocked';
      case 'SAD':
      case 'EMPATHETIC':
        return 'Facepalm';
      case 'CONFIDENT':
        return 'Confident Smirk';
      default:
        break;
    }
  }

  if (jarvisState === 'SPEAKING') {
    return 'Confident Smirk';
  }

  return 'Evil Smile';
}

export function getSavageIntensityMeta(level?: number): SavageIntensityOption {
  const found = SAVAGE_INTENSITY_LEVELS.find((item) => item.level === level);
  return found || SAVAGE_INTENSITY_LEVELS[3]; // Default Level 4 (Elite)
}
