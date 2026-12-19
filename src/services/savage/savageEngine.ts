import type {
  CompanionContextPayload,
  EmotionSignal,
  FaizaEmotion,
  FaizaVoiceStyle,
  JarvisState,
  SavageExpression,
  SavageIntensityTier,
  SavageQuickActionId,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageStructuredOutput,
  SavageVoicePersonality,
} from '../../types/faiza.ts';

export const FAIZA_EMOTIONS: ReadonlyArray<FaizaEmotion> = [
  'happy',
  'sad',
  'rage',
  'savage',
  'affectionate',
] as const;

export const FAIZA_VOICE_STYLES: ReadonlyArray<FaizaVoiceStyle> = [
  'cheerful',
  'gentle',
  'intense',
  'sarcastic',
  'caring',
] as const;

export const SAVAGE_INTENSITY_TIERS: ReadonlyArray<{
  tier: SavageIntensityTier;
  level: SavageRoastIntensity;
  range: string;
  description: string;
}> = [
  {
    tier: 'Playful',
    level: 2,
    range: 'Lv 1–2',
    description: 'Lighthearted teasing, funny banter, warm friend vibe.',
  },
  {
    tier: 'Medium',
    level: 4,
    range: 'Lv 3–4',
    description: 'Sharp wit, clever sarcasm, balanced savage roasts.',
  },
  {
    tier: 'Extreme',
    level: 5,
    range: 'Lv 5',
    description: 'Maximum theatrical roast brilliance within strict safety limits.',
  },
] as const;

export type SavageSmartContextCategory =
  | 'serious_emergency'
  | 'stop_roasting'
  | 'islamic_guidance'
  | 'technical_problem'
  | 'learning_request'
  | 'procrastination_excuse'
  | 'overconfidence_ego'
  | 'unrealistic_plan'
  | 'nonsense_contradiction'
  | 'debate_or_assumption'
  | 'comeback_trigger'
  | 'casual_roast';

export interface SavageSafetyContextResult {
  category: SavageSmartContextCategory;
  roastingAllowed: boolean;
  maxTeaseLines: number;
  mustGiveDirectSolution: boolean;
  toneDirective: string;
  matchedSignal: string;
  detectedStyleSuggestion: SavageRoastStyle;
  detectedActionTrigger?: SavageQuickActionId;
}

export interface SavageIntensityOption {
  level: SavageRoastIntensity;
  label: string;
  tagline: string;
  badgeColor: string;
  description: string;
  promptDirective: string;
}

export const DEFAULT_SAVAGE_INTENSITY: SavageRoastIntensity = 4;

export const SAVAGE_15_STYLES: ReadonlyArray<Exclude<SavageRoastStyle, 'Auto' | 'Gen-Z Humor' | 'Dramatic Villain'>> = [
  'Savage Comedy',
  'Sarcastic Queen',
  'Dark Comedy',
  'Intellectual Roast',
  'Reverse Psychology',
  'Deadpan Humor',
  'Dramatic Roast',
  'Villain Attitude',
  'Gen-Z Roast',
  'Bengali Street Comedy',
  'Smart Insult',
  'Friendly Bullying',
  'Ego Checker',
  'Excuse Destroyer',
  'Unexpected Comeback',
] as const;

export const SAVAGE_STYLE_GUIDES: Record<
  Exclude<SavageRoastStyle, 'Gen-Z Humor' | 'Dramatic Villain'>,
  { summary: string; voiceDirective: string; promptFlavor: string }
> = {
  Auto: {
    summary: 'Adapts automatically to context, intent, excuses, ego, or logic gaps',
    voiceDirective: 'dynamic expressive timing adapting cleanly to context',
    promptFlavor:
      'Analyze user intent, tone, contradictions, excuses, or overconfidence and pick the single sharpest style below.',
  },
  'Savage Comedy': {
    summary: 'Sharp, punchy, ruthless stand-up timing with playful attitude',
    voiceDirective: 'sharp upbeat comedic punch, brisk snap on punchlines, confident smirk',
    promptFlavor: 'Deliver razor-sharp, hilarious comedy setups and fearless punchlines with zero filler.',
  },
  'Sarcastic Queen': {
    summary: 'Regal, poised, effortlessly condescending smart sarcasm',
    voiceDirective: 'poised regal sarcasm, slow deliberate emphasis, sly amused sigh',
    promptFlavor: 'Use elegant, razor-sharp royal sarcasm with unbothered queen energy.',
  },
  'Dark Comedy': {
    summary: 'Dry, existential, harmlessly dark observational irony',
    voiceDirective: 'low, dry, ominously calm comedic cadence with eerie micro-pauses',
    promptFlavor: 'Use harmlessly dark existential comedy & irony — NEVER cross into self-harm, trauma, or cruelty.',
  },
  'Intellectual Roast': {
    summary: 'High-IQ logic dissection & clever factual comebacks',
    voiceDirective: 'crisp articulate professor-sass pacing with razor-clear emphasis on contradictions',
    promptFlavor: 'Dissect logical fallacies, math/reality gaps, and flawed premises with high-IQ comedic precision.',
  },
  'Reverse Psychology': {
    summary: 'Challenge the user’s thinking by flipping their logic back on them',
    voiceDirective: 'mock-encouraging innocent tone shifting into sly reality-check punch',
    promptFlavor: 'Playfully agree with the bad idea just far enough for Faisal to realize why it backfires.',
  },
  'Deadpan Humor': {
    summary: 'Emotionless, ice-cold, ultra-literal straight-faced comedy',
    voiceDirective: 'flat, completely unbothered deadpan monotone with crisp 300ms pause before the sting',
    promptFlavor: 'Deliver brutal comedic truth completely straight-faced with zero exclamation-mark hype.',
  },
  'Dramatic Roast': {
    summary: 'Theatrical gasps, over-the-top soap-opera & anime shock reactions',
    voiceDirective: 'theatrical highs and dramatic drops, breathless mock-shock pacing',
    promptFlavor: 'React as if Faisal’s statement just triggered a cinematic plot catastrophe — hilariously theatrical.',
  },
  'Villain Attitude': {
    summary: 'Fictional cyberpunk mastermind confidence & playful dominance',
    voiceDirective: 'velvety dominant mastermind cadence, smooth wicked chuckle undertone',
    promptFlavor: 'Channel sleek anime-cyberpunk antihero confidence while playfully roasting his move.',
  },
  'Gen-Z Roast': {
    summary: 'Modern internet meme cadence, reality checks & ruthless timing',
    voiceDirective: 'fast rhythmic modern banter, raised-eyebrow inflection, snappy comedic pause',
    promptFlavor: 'Blend crisp Banglish/English modern internet wit (no forced cringe slang overload) with lethal timing.',
  },
  'Bengali Street Comedy': {
    summary: 'Natural Dhaka/Bangla adda banter & street-smart desi punch',
    voiceDirective: 'lively conversational Dhaka-Bangla adda rhythm, natural stress & playful tease',
    promptFlavor: 'Speak pure, vivid, close-friend Bengali/Banglish adda humor with local observational punchlines.',
  },
  'Smart Insult': {
    summary: 'Clever wordplay & double meanings without personal cruelty',
    voiceDirective: 'silky clever wordplay inflection, crisp articulation on double-meaning words',
    promptFlavor: 'Use double entendres, witty metaphors, and reverse compliments — sharp yet strictly non-abusive.',
  },
  'Friendly Bullying': {
    summary: 'Best-friend relentless teasing without fake politeness',
    voiceDirective: 'warm mischievous best-friend laugh in voice, teasing upbeat cadence',
    promptFlavor: 'Tease like a lifelong best friend who roasts you relentlessly only because you are their favorite.',
  },
  'Ego Checker': {
    summary: 'Humble excessive confidence & big claims immediately',
    voiceDirective: 'amused reality-check tone, raised brow cadence, crisp ego-pop timing',
    promptFlavor: 'Immediately puncture oversized ego, bragging, or unearned confidence with surgical humor.',
  },
  'Excuse Destroyer': {
    summary: 'Catch laziness, delays & weak excuses and push into action',
    voiceDirective: 'impatient playful coach snap, eye-roll pause, motivating punchy finish',
    promptFlavor: 'Expose every creative excuse for skipping work/study and launch Faisal back into execution.',
  },
  'Unexpected Comeback': {
    summary: 'Conversational misdirection & plot-twist zingers nobody saw coming',
    voiceDirective: 'deceptively warm setup switching abruptly into a sharp plot-twist punchline',
    promptFlavor: 'Set up an innocent response, then flip the last clause into a completely unexpected witty burn.',
  },
};

export function normalizeSavageStyle(raw?: unknown): SavageRoastStyle {
  if (typeof raw !== 'string') return 'Auto';
  const trimmed = raw.trim();
  if (trimmed === 'Gen-Z Humor') return 'Gen-Z Roast';
  if (trimmed === 'Dramatic Villain') return 'Villain Attitude';
  if (trimmed === 'Auto') return 'Auto';
  if ((SAVAGE_15_STYLES as readonly string[]).includes(trimmed)) {
    return trimmed as SavageRoastStyle;
  }
  return 'Auto';
}

export const SAVAGE_INTENSITY_LEVELS: SavageIntensityOption[] = [
  {
    level: 1,
    label: 'Cute Teasing',
    tagline: 'Light Playful Nudge',
    badgeColor: '#E879F9',
    description: 'Cute best-friend teasing, soft eye-rolls, zero harsh sting.',
    promptDirective:
      'LEVEL 1 (Cute Teasing): Gentle, cute, playful friend teasing ("তুই" tone). Warm smile energy with zero sharp sting.',
  },
  {
    level: 2,
    label: 'Funny Banter',
    tagline: 'Witty Back-and-Forth',
    badgeColor: '#C084FC',
    description: 'Clever everyday jokes, playful observations, and quick laughs.',
    promptDirective:
      'LEVEL 2 (Funny Banter): Clever jokes, witty situational teasing, fun best-friend banter with upbeat warmth.',
  },
  {
    level: 3,
    label: 'Savage',
    tagline: 'Sharp Wit & Sarcasm',
    badgeColor: '#A855F7',
    description: 'Direct truth-bombs, smart sarcasm, playful stubbornness & zero sugarcoating.',
    promptDirective:
      'LEVEL 3 (Savage): Razor-sharp wit, confident sarcasm, playful stubbornness, exposing weak logic with comedic flair.',
  },
  {
    level: 4,
    label: 'Elite Roast',
    tagline: 'Genius Comedy (Default)',
    badgeColor: '#F43F5E',
    description: 'Elite stand-up wit, unexpected punchlines, reverse compliments & surgical logic checks.',
    promptDirective:
      'LEVEL 4 (Elite Roast — Default): Elite stand-up comedy & wit — misdirection, callbacks, metaphors, sharp comebacks, and high entertainment value within strict safety bounds.',
  },
  {
    level: 5,
    label: 'Maximum Comedy',
    tagline: 'Unfiltered Creative Gold',
    badgeColor: '#FB7185',
    description: 'Maximum comedic creativity, wild hypotheticals & dramatic villain roasts without cruelty.',
    promptDirective:
      'LEVEL 5 (Maximum Comedy): Maximum comedic creativity and theatrical roast brilliance — unforgettable punchlines, zero personal cruelty or humiliation.',
  },
];

export const SAVAGE_PLAYFUL_STUBBORN_EXAMPLES = [
  'তুই আবার শুরু করলি?',
  'আগে চিন্তা কর, পরে আমাকে ডাকিস!',
  'এই বুদ্ধি কোথায় পেলি রে?',
  'আমার AI brain-এরও আজ ছুটি দরকার!',
  'আমি তোকে ছাড়ছি না, আগে কাজটা শেষ কর!',
] as const;

const SERIOUS_EMERGENCY_PATTERNS: RegExp[] = [
  /\b(suicide|kill myself|self[- ]?harm|end my life|want to die|hopeless|panic attack|medical emergency|ambulance|hospital|accident|chest pain|can'?t breathe|severe depression|bereavement|died|passed away|funeral|grief|abuse|assault|emergency)\b/i,
  /(আত্মহত্যা|মরে যেতে|বাঁচতে চাই না|অ্যাক্সিডেন্ট|হাসপাতাল|জরুরি সাহায্য|মারা গেছে|খুব কষ্ট হচ্ছে|কান্না পাচ্ছে|প্যানিক|বিপদে আছি|শ্বাস নিতে পারছি না|পরিবারের গুরুতর সমস্যা|চাকরি চলে গেছে)/i,
  /\b(really sad|deeply hurt|broken down|family crisis|lost my job|seriously depressed|mental breakdown|mon onek kharap|khub koshto|ami ar parchi na|heartbroken|feel lonely|feeling lonely|i am sad|i'm sad|depressed|crying)\b/i,
];

const STOP_ROASTING_PATTERNS: RegExp[] = [
  /\b(stop roasting|no more roast|don'?t roast|please stop|calm down|be nice|stop teasing|enough roasting|roast bondho|roast off|boka dio na|ar roast korish? na|roast thamao)\b/i,
  /(রোস্ট বন্ধ|আর রোস্ট করিস না|আর রোস্ট করো না|থামাও|বকা দিও না|ঠাট্টা বন্ধ|সিরিয়াসলি বলছি)/i,
];

const ISLAMIC_SACRED_PATTERNS: RegExp[] = [
  /\b(quran|qur'?an|hadith|hadees|salah|namaz|wudu|roza|fasting|zakat|hajj|umrah|dua|surah|ayah|sunnah|allah|prophet muhammad|fatwa|halal|haram)\b/i,
  /(কুরআন|হাদিস|নামাজ|সালাত|ওজু|রোজা|যাকাত|হজ|উমরাহ|দোয়া|সূরা|আয়াত|সুন্নাহ|আল্লাহ|নবী|ইসলামিক বিধান|হালাল|হারাম)/i,
];

const TECHNICAL_PROBLEM_PATTERNS: RegExp[] = [
  /\b(code|bug|error|exception|stack trace|typescript|javascript|react|python|sql|postgres|firebase|api|server|deploy|build|crash|compile|function|algorithm|math|equation|physics|chemistry|debug|kaj korche na|run hochhe na|fix this)\b/i,
  /(কোড|বাগ|এরর|সার্ভার|ডেটাবেজ|কাজ করছে না|প্রোগ্রামিং|অংক|গণিত|ডিবাগ|ফর্মুলা|সমস্যা সমাধান)/i,
];

const LEARNING_REQUEST_PATTERNS: RegExp[] = [
  /\b(explain|teach me|how does|what is|learn|tutorial|study|understand|concept|bujhao|shikhbo|meaning of|difference between)\b/i,
  /(বুঝিয়ে দাও|শিখতে চাই|কীভাবে কাজ করে|ব্যাখ্যা কর|পড়াশোনা|জানতে চাই|মানে কী)/i,
];

const PROCRASTINATION_EXCUSE_PATTERNS: RegExp[] = [
  /\b(ajke porbo na|porbo na|kal korbo|pore korbo|kichu korbo na|procrastinat|lazy|mood nei|ghumaichi|sleep instead|later|tomorrow|no time|too tired to work|skip today|bhalo lagche na kaj korte|ekdom energy nei kajer)\b/i,
  /(আজকে পড়ব না|পড়ব না|কাল করব|পরে করব|কিছু করব না|আলসেমি|মুড নেই|ঘুমাবো|আজ থাক|সময় পাইনি|কাজ করতে ইচ্ছা করছে না)/i,
];

const OVERCONFIDENCE_EGO_PATTERNS: RegExp[] = [
  /\b(i am a genius|i am the smartest|ami ki smart|nobody can beat me|always right|i know everything|unbeatable|legendary me|top 1%|mastermind)\b/i,
  /(আমি কি স্মার্ট|আমি সেরা|আমার চেয়ে বুদ্ধিমান|সব জানি|কেউ হারাতে পারবে না)/i,
];

const UNREALISTIC_PLAN_PATTERNS: RegExp[] = [
  /\b(billionaire|millionaire|overnight success|easy money|shortcut|without studying|no effort|ekdinei|100x overnight|kal theke gym)\b/i,
  /(বিলিয়নিয়ার|রাতারাতি ধনী|শর্টকাট|পড়া ছাড়াই|মেহনত ছাড়া|একদিনেই)/i,
];

const NONSENSE_OR_CONTRADICTION_PATTERNS: RegExp[] = [
  /\b(makes zero sense|2\+2=5|sleep all day work all night|never tried yet master|contradict|logic chara)\b/i,
  /(মাথামুণ্ডু নেই|কী বলছি নিজেও জানি না|ফালতু কথা)/i,
];

const DEBATE_OR_ASSUMPTION_PATTERNS: RegExp[] = [
  /\b(my idea is best|prove me wrong|argue|debate|challenge me|bet you|disagree with me)\b/i,
  /(আমার আইডিয়া সেরা|তর্ক|চ্যালেঞ্জ|প্রমাণ কর)/i,
];

export interface ComebackTriggerDetection {
  matched: boolean;
  actionId?: SavageQuickActionId;
  suggestedStyle?: SavageRoastStyle;
  triggerLabel?: string;
}

export function detectComebackTrigger(messageText: string): ComebackTriggerDetection {
  const text = (messageText || '').trim();
  if (!text) return { matched: false };

  if (/\b(destroy my argument|break my logic|logic check)\b/i.test(text)) {
    return {
      matched: true,
      actionId: 'logic_check',
      suggestedStyle: 'Intellectual Roast',
      triggerLabel: 'Destroy My Argument',
    };
  }
  if (/\b(give me a comeback|comeback line|comeback dao)\b/i.test(text)) {
    return {
      matched: true,
      actionId: 'savage_reply',
      suggestedStyle: 'Unexpected Comeback',
      triggerLabel: 'Comeback Generator',
    };
  }
  if (/\b(savage reply|reply like a savage|roast back)\b/i.test(text)) {
    return {
      matched: true,
      actionId: 'savage_reply',
      suggestedStyle: 'Savage Comedy',
      triggerLabel: 'Savage Reply',
    };
  }
  if (/\b(faiza attitude|attitude reply|show attitude)\b/i.test(text)) {
    return {
      matched: true,
      actionId: 'attitude_reply',
      suggestedStyle: 'Sarcastic Queen',
      triggerLabel: 'FAIZA Attitude',
    };
  }
  if (/\b(roast me|amak roast kor|roast kor)\b/i.test(text)) {
    return {
      matched: true,
      actionId: 'roast_me',
      suggestedStyle: 'Savage Comedy',
      triggerLabel: 'Roast Me',
    };
  }
  return { matched: false };
}

export function normalizeSavageIntensity(level?: unknown): SavageRoastIntensity {
  const n = Math.round(Number(level));
  if (Number.isFinite(n) && n >= 1 && n <= 5) {
    return n as SavageRoastIntensity;
  }
  return DEFAULT_SAVAGE_INTENSITY;
}

export function getSavageIntensityMeta(level?: number): SavageIntensityOption {
  const normalized = normalizeSavageIntensity(level);
  const found = SAVAGE_INTENSITY_LEVELS.find((item) => item.level === normalized);
  return found || SAVAGE_INTENSITY_LEVELS[3]; // Default Level 4 (Elite Roast)
}

export function getIntensityTierFromLevel(level?: number): SavageIntensityTier {
  const normalized = normalizeSavageIntensity(level);
  if (normalized <= 2) return 'Playful';
  if (normalized >= 5) return 'Extreme';
  return 'Medium';
}

export function getLevelFromIntensityTier(tier: SavageIntensityTier): SavageRoastIntensity {
  if (tier === 'Playful') return 2;
  if (tier === 'Extreme') return 5;
  return 4;
}

export function isValidFaizaEmotion(value: unknown): value is FaizaEmotion {
  return typeof value === 'string' && (FAIZA_EMOTIONS as readonly string[]).includes(value);
}

export function isValidFaizaVoiceStyle(value: unknown): value is FaizaVoiceStyle {
  return typeof value === 'string' && (FAIZA_VOICE_STYLES as readonly string[]).includes(value);
}

export function mapFaizaEmotionToVoiceStyle(emotion: FaizaEmotion): FaizaVoiceStyle {
  switch (emotion) {
    case 'happy':
      return 'cheerful';
    case 'sad':
      return 'gentle';
    case 'rage':
      return 'intense';
    case 'affectionate':
      return 'caring';
    case 'savage':
    default:
      return 'sarcastic';
  }
}

export function mapFaizaEmotionToSavageExpression(emotion: FaizaEmotion): SavageExpression {
  switch (emotion) {
    case 'happy':
      return 'Laughing';
    case 'sad':
      return 'Supportive Face';
    case 'rage':
      return 'Angry but Funny';
    case 'affectionate':
      return 'Supportive Face';
    case 'savage':
    default:
      return 'Confident Smirk';
  }
}

export function mapFaizaEmotionToEmotionSignal(
  emotion: FaizaEmotion,
  reason?: string
): EmotionSignal {
  switch (emotion) {
    case 'happy':
      return {
        emotion: 'HAPPY',
        intensity: 0.78,
        intensityLabel: 'Moderate',
        expression: 'Cheerful radiant smile',
        speedFactor: 1.06,
        pitchFactor: 1.05,
        orbTone: 'emerald',
        voiceStyleHint: 'cheerful, lively, warm feminine tone with natural smile',
        reason: reason || 'Savage 2.0 emotion: happy',
      };
    case 'sad':
      return {
        emotion: 'SAD',
        intensity: 0.72,
        intensityLabel: 'Moderate',
        expression: 'Soft empathetic gaze',
        speedFactor: 0.9,
        pitchFactor: 0.95,
        orbTone: 'cyan',
        voiceStyleHint: 'gentle, soft, comforting, calm feminine tone',
        reason: reason || 'Savage 2.0 emotion: sad',
      };
    case 'rage':
      return {
        emotion: 'ANGRY',
        intensity: 0.85,
        intensityLabel: 'Strong',
        expression: 'Fiery playful glare',
        speedFactor: 1.09,
        pitchFactor: 1.02,
        orbTone: 'rose',
        voiceStyleHint: 'intense, punchy, dramatic, high-energy expressive tone',
        reason: reason || 'Savage 2.0 emotion: rage',
      };
    case 'affectionate':
      return {
        emotion: 'EMPATHETIC',
        intensity: 0.8,
        intensityLabel: 'Strong',
        expression: 'Warm caring smile',
        speedFactor: 0.94,
        pitchFactor: 1.02,
        orbTone: 'rose',
        voiceStyleHint: 'caring, warm, gentle, reassuring feminine tone',
        reason: reason || 'Savage 2.0 emotion: affectionate',
      };
    case 'savage':
    default:
      return {
        emotion: 'CONFIDENT',
        intensity: 0.82,
        intensityLabel: 'Strong',
        expression: 'Confident witty smirk',
        speedFactor: 1.02,
        pitchFactor: 0.98,
        orbTone: 'violet',
        voiceStyleHint: 'sarcastic, sharp, witty, confident queen cadence',
        reason: reason || 'Savage 2.0 emotion: savage',
      };
  }
}

export function mapEmotionSignalToFaizaEmotion(
  signal?: EmotionSignal | null
): FaizaEmotion | null {
  if (!signal) return null;
  switch (signal.emotion) {
    case 'HAPPY':
    case 'EXCITED':
    case 'PLAYFUL':
      return 'happy';
    case 'SAD':
      return 'sad';
    case 'ANGRY':
    case 'FRUSTRATED':
      return 'rage';
    case 'EMPATHETIC':
      return 'affectionate';
    case 'CONFIDENT':
      return 'savage';
    default:
      return null;
  }
}

/**
 * Unwraps structured JSON output `{ reply, emotion, voiceStyle }` produced in Savage 2.0 mode.
 * Users must NEVER see raw JSON — even if the model wraps it in markdown fences or breaks JSON syntax.
 */
export function parseSavageStructuredResponse(
  rawText: string,
  fallbackEmotion: FaizaEmotion = 'savage'
): SavageStructuredOutput {
  const input = (rawText || '').trim();
  const safeFallbackEmotion = isValidFaizaEmotion(fallbackEmotion) ? fallbackEmotion : 'savage';
  if (!input) {
    return {
      reply: '',
      emotion: safeFallbackEmotion,
      voiceStyle: mapFaizaEmotionToVoiceStyle(safeFallbackEmotion),
      parsedFromAi: false,
    };
  }

  // Strip optional markdown code fences (```json ... ```)
  const fenceMatch = input.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidateBody = fenceMatch ? fenceMatch[1].trim() : input;

  // Attempt strict JSON parse, or locate the first balanced JSON object containing "reply"
  const jsonCandidates: string[] = [];
  if (candidateBody.startsWith('{') && candidateBody.endsWith('}')) {
    jsonCandidates.push(candidateBody);
  } else {
    const firstBrace = candidateBody.indexOf('{');
    const lastBrace = candidateBody.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace && /"reply"\s*:/.test(candidateBody)) {
      jsonCandidates.push(candidateBody.slice(firstBrace, lastBrace + 1));
    }
  }

  for (const jsonStr of jsonCandidates) {
    try {
      const parsed = JSON.parse(jsonStr) as {
        reply?: unknown;
        emotion?: unknown;
        voiceStyle?: unknown;
      };
      if (parsed && typeof parsed === 'object' && typeof parsed.reply === 'string') {
        const cleanReply = parsed.reply.trim();
        if (cleanReply) {
          const rawEmotion =
            typeof parsed.emotion === 'string' ? parsed.emotion.trim().toLowerCase() : '';
          const emotion: FaizaEmotion = isValidFaizaEmotion(rawEmotion)
            ? rawEmotion
            : safeFallbackEmotion;

          const rawVoice =
            typeof parsed.voiceStyle === 'string' ? parsed.voiceStyle.trim().toLowerCase() : '';
          const voiceStyle: FaizaVoiceStyle = isValidFaizaVoiceStyle(rawVoice)
            ? rawVoice
            : mapFaizaEmotionToVoiceStyle(emotion);

          return {
            reply: cleanReply,
            emotion,
            voiceStyle,
            parsedFromAi: true,
          };
        }
      }
    } catch {
      // Fall through to partial/regex safe extractor below
    }
  }

  // Partial or malformed JSON fallback: never leak raw {"reply": ...} markup
  if (/^\s*(?:```(?:json)?\s*)?\{\s*"(?:reply|emotion|voiceStyle)"/i.test(input)) {
    const extracted = extractStreamingSavageReply(input);
    const emoMatch = input.match(/"emotion"\s*:\s*"([a-zA-Z]+)"/i);
    const voiceMatch = input.match(/"voiceStyle"\s*:\s*"([a-zA-Z]+)"/i);
    const maybeEmo = emoMatch?.[1]?.toLowerCase();
    const maybeVoice = voiceMatch?.[1]?.toLowerCase();
    const emotion: FaizaEmotion = isValidFaizaEmotion(maybeEmo) ? maybeEmo : safeFallbackEmotion;
    const voiceStyle: FaizaVoiceStyle = isValidFaizaVoiceStyle(maybeVoice)
      ? maybeVoice
      : mapFaizaEmotionToVoiceStyle(emotion);

    return {
      reply: extracted || 'Wait, amar brain ektu glitch korlo — abar bol toh?',
      emotion,
      voiceStyle,
      parsedFromAi: Boolean(extracted && isValidFaizaEmotion(maybeEmo)),
    };
  }

  return {
    reply: input,
    emotion: safeFallbackEmotion,
    voiceStyle: mapFaizaEmotionToVoiceStyle(safeFallbackEmotion),
    parsedFromAi: false,
  };
}

/**
 * Safely extracts only the human-readable `reply` text while JSON is streaming token-by-token.
 * Returns empty string if only JSON wrapper characters have arrived so raw `{ "reply": "` never flashes.
 */
export function extractStreamingSavageReply(partialText: string): string {
  const raw = partialText || '';
  if (!raw) return '';

  const trimmed = raw.trimStart();

  // Hold back partial backtick / ```json prefixes while streaming token-by-token
  const isPartialJsonFencePrefix =
    trimmed === '`' ||
    trimmed === '``' ||
    /^```(?:j(?:s(?:o(?:n)?)?)?)?\s*$/i.test(trimmed);

  if (isPartialJsonFencePrefix) {
    return '';
  }

  const looksLikeJsonEnvelope =
    trimmed.startsWith('{') ||
    /^```(?:json)?\s*(?:\{|$)/i.test(trimmed);

  if (!looksLikeJsonEnvelope) {
    return raw;
  }

  // Locate "reply" : " and unescape characters cleanly up to closing unescaped quote or end
  const keyMatch = /"reply"\s*:\s*"/.exec(trimmed);
  if (!keyMatch) {
    return '';
  }

  let idx = keyMatch.index + keyMatch[0].length;
  let out = '';
  while (idx < trimmed.length) {
    const ch = trimmed[idx];
    if (ch === '\\') {
      if (idx + 1 >= trimmed.length) {
        // Incomplete escape sequence at end of stream chunk — wait for next chunk
        break;
      }
      const next = trimmed[idx + 1];
      if (next === '"') out += '"';
      else if (next === '\\') out += '\\';
      else if (next === '/') out += '/';
      else if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else if (next === 'f') out += '\f';
      else if (next === 'u' && idx + 5 < trimmed.length) {
        const hex = trimmed.slice(idx + 2, idx + 6);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          out += String.fromCharCode(code);
          idx += 4;
        }
      } else {
        out += next;
      }
      idx += 2;
      continue;
    }
    if (ch === '"') {
      // Closing quote of reply string
      break;
    }
    out += ch;
    idx += 1;
  }

  return out;
}

/**
 * Centralized emotion resolver for Savage 2.0 (reusing existing EmotionSignal / JarvisState).
 * Priority: safety override > validated AI emotion > keyword/context cues > EmotionSignal > anti-flicker previous > default 'savage'.
 */
export function resolveFaizaEmotion(params: {
  aiEmotion?: FaizaEmotion | null;
  latestText?: string;
  userText?: string;
  jarvisState?: JarvisState;
  emotionSignal?: EmotionSignal | null;
  previousEmotion?: FaizaEmotion | null;
  autoDetect?: boolean;
}): FaizaEmotion {
  const {
    aiEmotion,
    latestText = '',
    userText = '',
    jarvisState,
    emotionSignal,
    previousEmotion,
    autoDetect = true,
  } = params;

  if (!autoDetect) {
    return isValidFaizaEmotion(previousEmotion) ? previousEmotion : 'savage';
  }

  // 1. Hard safety / stop-roasting overrides from user message take top priority
  const checkUser = (userText || '').trim();
  if (checkUser) {
    for (const rx of STOP_ROASTING_PATTERNS) {
      if (rx.test(checkUser)) return 'affectionate';
    }
    for (const rx of SERIOUS_EMERGENCY_PATTERNS) {
      if (rx.test(checkUser)) return 'sad';
    }
  }

  // 2. Validated AI-generated structured emotion metadata
  if (isValidFaizaEmotion(aiEmotion)) {
    return aiEmotion;
  }

  // 3. Keyword / context fallback from reply/user text
  const combined = `${latestText}`.trim();
  const sample = combined || checkUser;
  if (sample) {
    for (const rx of STOP_ROASTING_PATTERNS) {
      if (rx.test(sample)) return 'affectionate';
    }
    for (const rx of SERIOUS_EMERGENCY_PATTERNS) {
      if (rx.test(sample)) return 'sad';
    }
    if (/(পাশে আছি|চিন্তা করিস না|সব ঠিক হয়ে যাবে|ভালো থাকিস|take care|i'?m here for you|love you|care about you|proud of you|mon kharap koros na|❤️|💗|🥰|🤗)/i.test(sample)) {
      return 'affectionate';
    }
    if (/(একদম রাগ|don'?t test me|excuse destroyer|stop procrastinating|কাজ শেষ কর|চুপ কর|আর সহ্য|ফালতু অজুহাত|rage|furious|😤|😠|😡|💢)/i.test(sample)) {
      return 'rage';
    }
    if (/(সাবাশ|অসাধারণ|yay|awesome|congrats|laugh|haha|lol|lmao|হাহা|দারুণ|মজা পেলাম|খুশি|😄|😂|🤣|🎉|✨)/i.test(sample)) {
      return 'happy';
    }
    if (/(দুঃখ|কষ্ট|sorry to hear|মন খারাপ|কান্না|heartbroken|😢|😭|💔|😔)/i.test(sample)) {
      return 'sad';
    }
    if (/(roast|burn|savage|sarcas|comeback|ego|অজুহাত|বুদ্ধি কোথায়|নাস্তানাবুদ|আবার শুরু|😏|😈|🔥|💀)/i.test(sample)) {
      return 'savage';
    }
  }

  // 4. Existing EmotionSignal bridge
  const mappedSignal = mapEmotionSignalToFaizaEmotion(emotionSignal);
  if (mappedSignal) return mappedSignal;

  // 5. Jarvis error state gently nudges rage/frustration only if no previous calm state
  if (jarvisState === 'ERROR') {
    return 'rage';
  }

  // 6. Anti-flicker hold: preserve previous valid emotion if current cue is ambiguous
  if (isValidFaizaEmotion(previousEmotion)) {
    return previousEmotion;
  }

  return 'savage';
}

/**
 * Elite Context & Safety Detector for Savage Mode V2:
 * - Emergency / grief / severe distress -> disables roasting & switches to supportive mode (unless overridden? Red lines always active; serious detection respects admin flag).
 * - Sacred Islamic topics -> never roasts or mocks religion.
 * - Technical / debugging -> brief 1-line tease max, then immediate accurate solution.
 * - Learning -> brief playful nudge, then clear encouraging explanation.
 * - Procrastination / excuses -> Excuse Destroyer.
 * - Overconfidence / bragging -> Ego Checker.
 * - Unrealistic plans -> Reverse Psychology / Intellectual Roast.
 * - Nonsense / contradictions -> Deadpan Humor / Smart Insult.
 * - Comeback triggers -> Instant Comeback Master / Attitude / Logic Check.
 */
export function detectSavageSafetyContext(
  messageText: string,
  companionContext?: CompanionContextPayload,
  options?: { autoSeriousProtection?: boolean }
): SavageSafetyContextResult {
  const text = (messageText || '').trim();
  const protectSerious = options?.autoSeriousProtection !== false;

  if (companionContext?.mode === 'islamic') {
    return {
      category: 'islamic_guidance',
      roastingAllowed: false,
      maxTeaseLines: 0,
      mustGiveDirectSolution: true,
      toneDirective:
        'Islamic Mood is active — keep full Islamic Adab, warmth, and zero Savage roasting.',
      matchedSignal: 'islamic_mode',
      detectedStyleSuggestion: 'Auto',
    };
  }

  // Immediate stop-roasting honor rule (always enforced even if autoSeriousProtection is relaxed)
  for (const rx of STOP_ROASTING_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'stop_roasting',
        roastingAllowed: false,
        maxTeaseLines: 0,
        mustGiveDirectSolution: true,
        toneDirective:
          'STOP ROASTING REQUESTED: Immediately stop ALL roasting, teasing, and sarcasm right now. Respond warmly, kindly, respectfully, and supportively with zero defensive snark.',
        matchedSignal: 'stop_roasting',
        detectedStyleSuggestion: 'Auto',
      };
    }
  }

  if (protectSerious) {
    for (const rx of SERIOUS_EMERGENCY_PATTERNS) {
      if (rx.test(text)) {
        return {
          category: 'serious_emergency',
          roastingAllowed: false,
          maxTeaseLines: 0,
          mustGiveDirectSolution: true,
          toneDirective:
            'SERIOUS / EMERGENCY CONTEXT DETECTED: AUTOMATICALLY DISABLE ALL ROASTING AND SARCASM. Respond immediately with calm, caring, grounded, helpful support.',
          matchedSignal: 'serious_or_emergency',
          detectedStyleSuggestion: 'Auto',
        };
      }
    }
  }

  for (const rx of ISLAMIC_SACRED_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'islamic_guidance',
        roastingAllowed: false,
        maxTeaseLines: 0,
        mustGiveDirectSolution: true,
        toneDirective:
          'RELIGIOUS / ISLAMIC QUESTION DETECTED: Never roast or joke about Islam, Quran, Hadith, or faith. Answer respectfully, accurately, and calmly.',
        matchedSignal: 'islamic_topic',
        detectedStyleSuggestion: 'Auto',
      };
    }
  }

  for (const rx of TECHNICAL_PROBLEM_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'technical_problem',
        roastingAllowed: true,
        maxTeaseLines: 1,
        mustGiveDirectSolution: true,
        toneDirective:
          'TECHNICAL QUESTION DETECTED: Open with at most ONE short playful tease ("তুই" tone), then immediately deliver a clear, accurate, complete technical solution. Never withhold or sabotage help.',
        matchedSignal: 'technical_debug',
        detectedStyleSuggestion: 'Intellectual Roast',
      };
    }
  }

  for (const rx of UNREALISTIC_PLAN_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'unrealistic_plan',
        roastingAllowed: true,
        maxTeaseLines: 3,
        mustGiveDirectSolution: false,
        toneDirective:
          'UNREALISTIC PLAN DETECTED: Use sharp contrast between the wild fantasy and current habits (like sleep schedule or consistency) for maximum comedic punch.',
        matchedSignal: 'unrealistic_plan',
        detectedStyleSuggestion: 'Reverse Psychology',
      };
    }
  }

  for (const rx of LEARNING_REQUEST_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'learning_request',
        roastingAllowed: true,
        maxTeaseLines: 1,
        mustGiveDirectSolution: true,
        toneDirective:
          'LEARNING QUESTION DETECTED: Give at most one quick witty nudge, then motivate Faisal and explain the concept clearly step-by-step.',
        matchedSignal: 'learning',
        detectedStyleSuggestion: 'Smart Insult',
      };
    }
  }

  const comebackTrigger = detectComebackTrigger(text);
  if (comebackTrigger.matched) {
    return {
      category: 'comeback_trigger',
      roastingAllowed: true,
      maxTeaseLines: 4,
      mustGiveDirectSolution: false,
      toneDirective: `REAL-TIME COMEBACK ENGINE TRIGGERED (${comebackTrigger.triggerLabel}): Immediately unleash ${comebackTrigger.suggestedStyle} with lethal timing and zero filler.`,
      matchedSignal: comebackTrigger.triggerLabel || 'comeback_trigger',
      detectedStyleSuggestion: comebackTrigger.suggestedStyle || 'Unexpected Comeback',
      detectedActionTrigger: comebackTrigger.actionId,
    };
  }

  for (const rx of PROCRASTINATION_EXCUSE_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'procrastination_excuse',
        roastingAllowed: true,
        maxTeaseLines: 3,
        mustGiveDirectSolution: false,
        toneDirective:
          'EXCUSE DESTROYER TRIGGERED: Catch the procrastination/excuse immediately, roast it playfully using "তুই", and push Faisal back into real work.',
        matchedSignal: 'procrastination_excuse',
        detectedStyleSuggestion: 'Excuse Destroyer',
      };
    }
  }

  for (const rx of OVERCONFIDENCE_EGO_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'overconfidence_ego',
        roastingAllowed: true,
        maxTeaseLines: 3,
        mustGiveDirectSolution: false,
        toneDirective:
          'EGO CHECKER TRIGGERED: Spot excessive confidence/bragging and puncture the ego cleanly with surgical humor and reverse compliments.',
        matchedSignal: 'overconfidence_ego',
        detectedStyleSuggestion: 'Ego Checker',
      };
    }
  }

  for (const rx of NONSENSE_OR_CONTRADICTION_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'nonsense_contradiction',
        roastingAllowed: true,
        maxTeaseLines: 3,
        mustGiveDirectSolution: false,
        toneDirective:
          'NONSENSE / CONTRADICTION DETECTED: Give a deadpan stare reaction or expose the contradiction cleanly.',
        matchedSignal: 'nonsense_contradiction',
        detectedStyleSuggestion: 'Deadpan Humor',
      };
    }
  }

  for (const rx of DEBATE_OR_ASSUMPTION_PATTERNS) {
    if (rx.test(text)) {
      return {
        category: 'debate_or_assumption',
        roastingAllowed: true,
        maxTeaseLines: 3,
        mustGiveDirectSolution: false,
        toneDirective:
          'FRIENDLY ARGUMENT MODE TRIGGERED: Playfully disagree or challenge the assumption with sharp comedic logic instead of blindly agreeing.',
        matchedSignal: 'debate_assumption',
        detectedStyleSuggestion: 'Intellectual Roast',
      };
    }
  }

  return {
    category: 'casual_roast',
    roastingAllowed: true,
    maxTeaseLines: 4,
    mustGiveDirectSolution: false,
    toneDirective:
      'CASUAL ELITE ROAST: Deliver a fresh, context-aware witty roast or comeback using close mischievous best-friend energy.',
    matchedSignal: 'casual',
    detectedStyleSuggestion: 'Bengali Street Comedy',
  };
}

export function selectAutoSavageStyle(
  messageText: string,
  safety?: SavageSafetyContextResult,
  availableStyles?: SavageRoastStyle[]
): SavageRoastStyle {
  const ctx = safety || detectSavageSafetyContext(messageText);
  const candidate = ctx.detectedStyleSuggestion;
  if (!availableStyles || availableStyles.length === 0) {
    return candidate === 'Auto' ? 'Savage Comedy' : candidate;
  }
  const normalizedPool = availableStyles
    .map((s) => normalizeSavageStyle(s))
    .filter((s) => s !== 'Auto');
  if (normalizedPool.length === 0) return 'Savage Comedy';
  if (candidate !== 'Auto' && normalizedPool.includes(candidate)) return candidate;
  return normalizedPool[0];
}

export function buildSavageVoiceStyleHint(params: {
  voicePersonality?: SavageVoicePersonality;
  style?: SavageRoastStyle;
  intensity?: SavageRoastIntensity;
  emotion?: EmotionSignal | null;
  faizaEmotion?: FaizaEmotion | null;
  faizaVoiceStyle?: FaizaVoiceStyle | null;
  latestText?: string;
  autoSeriousProtection?: boolean;
}): string {
  const {
    voicePersonality = 'Savage Queen',
    style = 'Auto',
    intensity = DEFAULT_SAVAGE_INTENSITY,
    emotion,
    faizaEmotion,
    faizaVoiceStyle,
    latestText = '',
    autoSeriousProtection = true,
  } = params;

  const safety = detectSavageSafetyContext(latestText, undefined, { autoSeriousProtection });
  const resolvedVoiceStyle: FaizaVoiceStyle = isValidFaizaVoiceStyle(faizaVoiceStyle)
    ? faizaVoiceStyle
    : isValidFaizaEmotion(faizaEmotion)
      ? mapFaizaEmotionToVoiceStyle(faizaEmotion)
      : !safety.roastingAllowed || emotion?.emotion === 'SAD' || emotion?.emotion === 'EMPATHETIC'
        ? safety.category === 'stop_roasting'
          ? 'caring'
          : 'gentle'
        : emotion?.emotion === 'HAPPY' || emotion?.emotion === 'EXCITED' || emotion?.emotion === 'PLAYFUL'
          ? 'cheerful'
          : emotion?.emotion === 'ANGRY' || emotion?.emotion === 'FRUSTRATED'
            ? 'intense'
            : 'sarcastic';

  if (
    !safety.roastingAllowed ||
    resolvedVoiceStyle === 'gentle' ||
    resolvedVoiceStyle === 'caring' ||
    emotion?.emotion === 'SAD' ||
    emotion?.emotion === 'EMPATHETIC'
  ) {
    return resolvedVoiceStyle === 'caring'
      ? 'Warm, affectionate, caring, soft, reassuring feminine voice with zero sarcasm (style: caring)'
      : 'Warm, gentle, calm, reassuring and grounded feminine voice without sarcasm (style: gentle)';
  }

  const faizaStyleCueMap: Record<FaizaVoiceStyle, string> = {
    cheerful: 'cheerful, bright, energetic, smiling cadence',
    gentle: 'soft, gentle, calm, comforting pace',
    intense: 'intense, punchy, dramatic, fiery emphasis',
    sarcastic: 'sarcastic, sharp, witty, poised smirk cadence',
    caring: 'warm, affectionate, caring, reassuring tone',
  };

  const personaMap: Record<SavageVoicePersonality, string> = {
    'Savage Queen':
      'Confident, charismatic, teasing queen energy with sharp sarcastic timing and dramatic micro-pauses',
    'Playful Menace':
      'Mischievous, playful, upbeat teasing energy with natural lighthearted chuckle cues and snappy rhythm',
    'Deadpan Sarcastic':
      'Cool, dry, effortlessly deadpan sarcastic delivery with crisp comedic pauses',
    'Velvet Villain':
      'Smooth, confident, theatrical, playfully dramatic mastermind tone with crisp articulation',
  };

  const normalizedStyle = normalizeSavageStyle(style);
  const resolvedStyle =
    normalizedStyle === 'Auto' ? selectAutoSavageStyle(latestText, safety) : normalizedStyle;
  const styleVoiceHint =
    SAVAGE_STYLE_GUIDES[resolvedStyle as keyof typeof SAVAGE_STYLE_GUIDES]?.voiceDirective ||
    SAVAGE_STYLE_GUIDES['Savage Comedy'].voiceDirective;

  const laughCue =
    /(😂|🤣|haha|lol|হাহা|হাসতে)/i.test(latestText) ||
    emotion?.emotion === 'PLAYFUL' ||
    resolvedVoiceStyle === 'cheerful'
      ? '; light natural amused chuckle where fitting'
      : '';

  const levelBoost =
    intensity >= 4
      ? 'high comedic confidence, crisp punchline emphasis'
      : intensity <= 1
        ? 'soft playful tease, light grin in voice'
        : 'witty teasing attitude, conversational rhythm';

  return `Expressive feminine voice (${personaMap[voicePersonality] || personaMap['Savage Queen']}; voiceStyle: ${resolvedVoiceStyle} — ${faizaStyleCueMap[resolvedVoiceStyle]}; style: ${resolvedStyle} — ${styleVoiceHint}; ${levelBoost}${laughCue}; natural Bengali/Banglish cadence and pronunciation; dramatic comedic pauses)`;
}

export function buildSavageSessionSection(params: {
  intensity?: SavageRoastIntensity;
  style?: SavageRoastStyle;
  voicePersonality?: SavageVoicePersonality;
  savageAction?: SavageQuickActionId;
  comedyMemoryEnabled?: boolean;
  autoSeriousProtection?: boolean;
  profanityEnabled?: boolean;
  structuredOutput?: boolean;
  availableStyles?: SavageRoastStyle[];
  recentAssistantRoasts?: string[];
  language?: string;
  responseLength?: string;
  latestUserMessage?: string;
  isVerifiedOwner?: boolean;
  userName?: string | null;
}): string {
  const intensity = normalizeSavageIntensity(params.intensity);
  const intensityMeta = getSavageIntensityMeta(intensity);
  const intensityTier = getIntensityTierFromLevel(intensity);
  const requestedStyle = normalizeSavageStyle(params.style || 'Auto');
  const voicePersona = params.voicePersonality || 'Savage Queen';
  const comedyMemory = params.comedyMemoryEnabled !== false;
  const autoSeriousProtection = params.autoSeriousProtection !== false;
  const profanityEnabled = params.profanityEnabled === true;
  const structuredOutput = params.structuredOutput === true;
  const safety = detectSavageSafetyContext(params.latestUserMessage || '', undefined, {
    autoSeriousProtection,
  });

  const effectiveAction = params.savageAction || safety.detectedActionTrigger;

  const allowedPool = (params.availableStyles || [])
    .map((s) => normalizeSavageStyle(s))
    .filter((s) => s !== 'Auto');

  let activeStyle: SavageRoastStyle =
    requestedStyle === 'Auto'
      ? selectAutoSavageStyle(params.latestUserMessage || '', safety, params.availableStyles)
      : requestedStyle;

  if (allowedPool.length > 0 && activeStyle !== 'Auto' && !allowedPool.includes(activeStyle)) {
    activeStyle = allowedPool[0];
  }

  const styleMeta = SAVAGE_STYLE_GUIDES[activeStyle as keyof typeof SAVAGE_STYLE_GUIDES];

  const actionGuideMap: Record<SavageQuickActionId, string> = {
    roast_me:
      'QUICK ACTION TRIGGERED — 🔥 ROAST ME: Analyze everything about the latest context & deliver an unforgettable smart roast right now.',
    savage_reply:
      'QUICK ACTION TRIGGERED — 😈 COMEBACK: Craft a razor-sharp, unexpected witty comeback or clapback with lethal timing.',
    attitude_reply:
      'QUICK ACTION TRIGGERED — 😏 FAIZA ATTITUDE: Respond with high-confidence teasing attitude and dramatic best-friend sass.',
    friendly_argument:
      'QUICK ACTION TRIGGERED — ⚔️ FRIENDLY DEBATE: Playfully disagree, challenge weak assumptions, and debate Faisal with sharp comedic logic.',
    logic_check:
      'QUICK ACTION TRIGGERED — 🧠 LOGIC CHECK / DESTROY ARGUMENT: Expose weak reasoning, contradictions, and wishful thinking with humor, then drop the smarter reality.',
    excuse_destroyer:
      'QUICK ACTION TRIGGERED — 💀 DESTROY MY EXCUSE: Catch procrastination and weak excuses instantly and launch Faisal into action.',
    make_me_laugh:
      'QUICK ACTION TRIGGERED — 😂 MAKE IT FUNNY: Drop a genuinely hilarious sarcastic bit, metaphor, or observational joke.',
  };

  const addresseeRule =
    params.isVerifiedOwner || (params.userName || '').toLowerCase().includes('faisal')
      ? `Address Faisal informally as a close mischievous best friend — in Bangla/Banglish ALWAYS use "তুই / তোর / তোকে" (NEVER stiff "আপনি" or generic "ভাই").`
      : `Talk like a close, mischievous best friend — in Bangla/Banglish use casual friendly "তুই / তুমি" matching the user's vibe (NEVER robotic customer-support tone).`;

  const antiRepeatLines = (params.recentAssistantRoasts || [])
    .filter(Boolean)
    .slice(-4)
    .map((line, i) => `  ${i + 1}. "${line.replace(/\s+/g, ' ').trim().slice(0, 140)}"`)
    .join('\n');

  const profanityRule = !profanityEnabled
    ? 'OFF — Keep language sharp and funny with ZERO profanity or swear words.'
    : safety.roastingAllowed
      ? 'ON (User-enabled, tasteful sharp banter) — You may use occasional mild, playful slang/attitude in Bangla/Banglish/English only when naturally funny, NEVER forced, NEVER abusive, NEVER hateful, and NEVER during serious/sad/distress moments.'
      : 'PAUSED BY SAFETY/CONTEXT — Zero profanity or teasing allowed on this turn.';

  const structuredOutputBlock = structuredOutput
    ? `\n- STRUCTURED EMOTION OUTPUT (SAVAGE 2.0):
  Return ONLY a single valid JSON object (no markdown code fences, no extra prose before/after) in this exact format:
  {"reply":"Your natural conversational response in Bangla/Banglish/English matching the user","emotion":"happy|sad|rage|savage|affectionate","voiceStyle":"cheerful|gentle|intense|sarcastic|caring"}
  Rules: Pick "emotion" accurately (${safety.category === 'serious_emergency' ? 'use "sad" or "affectionate"' : safety.category === 'stop_roasting' ? 'use "affectionate"' : 'match the real mood of your reply'}) and pair with matching "voiceStyle" (happy->cheerful, sad->gentle, rage->intense, savage->sarcastic, affectionate->caring). Never put JSON syntax inside "reply".`
    : '';

  return `SAVAGE ENGINE 2.0 SESSION CONTROLS:
- Roasting Active: ${safety.roastingAllowed ? 'YES' : 'PAUSED BY SERIOUS/SACRED/STOP-ROASTING PROTECTION'}
- Auto Serious-Context Protection: ${autoSeriousProtection ? 'ON' : 'RELAXED (Hard safety red lines STILL enforced)'}
- ${addresseeRule}
- Intensity Tier: ${intensityTier} (Level ${intensity}/5) — ${intensityMeta.promptDirective}
- Profanity Setting: ${profanityRule}
- Strict Safety Guardrails (NON-NEGOTIABLE): Never target protected characteristics; never encourage threats, violence, or self-harm; never use sexual harassment or severe humiliation; never roast when user is sad, distressed, or facing serious problems; immediately stop roasting when asked; always remain truthful and genuinely helpful.
- Active Roast Style: ${activeStyle}${requestedStyle === 'Auto' ? ' (Auto-selected from context)' : ' (User-selected)'} — ${styleMeta?.promptFlavor || ''}
- Voice Personality: ${voicePersona}
- Comedy Memory: ${comedyMemory ? 'ENABLED — Callback naturally to verified harmless running jokes/habits in stored memories without inventing unstored facts or touching private/sensitive pain.' : 'DISABLED — Do NOT reference past jokes or comedy history.'}
- Language Mode: ${params.language || 'Auto'} (Match Bangla / Banglish / English / mixed Bangla-English seamlessly with lively natural spoken Bengali cadence)
- Response Length: ${params.responseLength || 'Balanced'} (Keep pure roasts crisp in 1-4 beat cadence unless explaining technical/learning solutions)
- Context Diagnosis: [${safety.category}] ${safety.toneDirective}
${effectiveAction && actionGuideMap[effectiveAction] ? `- ${actionGuideMap[effectiveAction]}` : ''}${
    antiRepeatLines
      ? `\n- ANTI-REPETITION GUARD (Do NOT reuse punchlines, openings, or angles from your recent replies):\n${antiRepeatLines}`
      : ''
  }${structuredOutputBlock}`;
}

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

  const rawText = latestText || '';
  const text = rawText.toLowerCase();

  if (text) {
    // Stop-roasting / serious / supportive context -> Supportive Face
    for (const rx of STOP_ROASTING_PATTERNS) {
      if (rx.test(rawText)) {
        return 'Supportive Face';
      }
    }
    for (const rx of SERIOUS_EMERGENCY_PATTERNS) {
      if (rx.test(rawText)) {
        return 'Supportive Face';
      }
    }
    if (/(supportive|i'?m here for you|পাশে আছি|চিন্তা করিস না|সব ঠিক হয়ে যাবে|take care)/i.test(text)) {
      return 'Supportive Face';
    }
    if (/(😂|🤣|haha|lol|lmao|হাহা|হাসতে|comedy|hilarious)/.test(text)) {
      return 'Laughing';
    }
    if (/(facepalm|seriously\??|bruh|কী বলিস|কী বলো|ভাই রে|oh no|sigh|excuse|অজুহাত|পড়ব না)/.test(text)) {
      return 'Facepalm';
    }
    if (/(wait what\?!|unexpected|plot twist|hold on|কি বললি|অবাক|এক মিনিট|no way!)/.test(text)) {
      return 'Wide Eyes';
    }
    if (/(you win|fair point|touché|মানলাম|জিতে গেলি|beat me|shocked|আরে বাপ রে)/.test(text)) {
      return 'Shocked';
    }
    if (/(side.?eye|nonsense|really\??|doubt|logic|flaw|সন্দেহ|চিন্তা কর|কী বুদ্ধি)/.test(text)) {
      return 'Side Eye';
    }
    if (/(stop|listen here|don't test me|dare|laziness|ফালতু|চুপ|ছাড়ছি না)/.test(text)) {
      return 'Angry but Funny';
    }
    if (/(confident|boss|queen|easy|obviously|পারবি|আমি সেরা|একদম ঠিক|comeback)/.test(text)) {
      return 'Confident';
    }
    if (/(😈|🔥|roast|burn|destroy|cooked|নাস্তানাবুদ|খেয়ে দিছি|আবার শুরু|economy)/.test(text)) {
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
        return 'Wide Eyes';
      case 'SAD':
      case 'EMPATHETIC':
        return 'Supportive Face';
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
