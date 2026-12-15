import type {
  CompanionContextPayload,
  EmotionSignal,
  JarvisState,
  SavageExpression,
  SavageQuickActionId,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
} from '../../types/faiza.ts';

export type SavageSmartContextCategory =
  | 'serious_emergency'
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
  /\b(really sad|deeply hurt|broken down|family crisis|lost my job|seriously depressed|mental breakdown|mon onek kharap|khub koshto|ami ar parchi na|heartbroken)\b/i,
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
  latestText?: string;
  autoSeriousProtection?: boolean;
}): string {
  const {
    voicePersonality = 'Savage Queen',
    style = 'Auto',
    intensity = DEFAULT_SAVAGE_INTENSITY,
    emotion,
    latestText = '',
    autoSeriousProtection = true,
  } = params;

  const safety = detectSavageSafetyContext(latestText, undefined, { autoSeriousProtection });
  if (
    !safety.roastingAllowed ||
    emotion?.emotion === 'SAD' ||
    emotion?.emotion === 'EMPATHETIC'
  ) {
    return 'Warm, gentle, calm, reassuring and grounded feminine voice without sarcasm';
  }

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
    /(😂|🤣|haha|lol|হাহা|হাসতে)/i.test(latestText) || emotion?.emotion === 'PLAYFUL'
      ? '; light natural amused chuckle where fitting'
      : '';

  const levelBoost =
    intensity >= 4
      ? 'high comedic confidence, crisp punchline emphasis'
      : intensity <= 1
        ? 'soft playful tease, light grin in voice'
        : 'witty teasing attitude, conversational rhythm';

  return `Expressive feminine voice (${personaMap[voicePersonality] || personaMap['Savage Queen']}; style: ${resolvedStyle} — ${styleVoiceHint}; ${levelBoost}${laughCue}; natural Bengali/Banglish cadence and pronunciation; dramatic comedic pauses)`;
}

export function buildSavageSessionSection(params: {
  intensity?: SavageRoastIntensity;
  style?: SavageRoastStyle;
  voicePersonality?: SavageVoicePersonality;
  savageAction?: SavageQuickActionId;
  comedyMemoryEnabled?: boolean;
  autoSeriousProtection?: boolean;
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
  const requestedStyle = normalizeSavageStyle(params.style || 'Auto');
  const voicePersona = params.voicePersonality || 'Savage Queen';
  const comedyMemory = params.comedyMemoryEnabled !== false;
  const autoSeriousProtection = params.autoSeriousProtection !== false;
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

  return `SAVAGE ENGINE V2 SESSION CONTROLS:
- Roasting Active: ${safety.roastingAllowed ? 'YES' : 'PAUSED BY SERIOUS/SACRED CONTEXT PROTECTION'}
- Auto Serious-Context Protection: ${autoSeriousProtection ? 'ON' : 'RELAXED (Hard safety red lines STILL enforced)'}
- ${addresseeRule}
- Intensity: ${intensityMeta.promptDirective}
- Active Roast Style: ${activeStyle}${requestedStyle === 'Auto' ? ' (Auto-selected from context)' : ' (User-selected)'} — ${styleMeta?.promptFlavor || ''}
- Voice Personality: ${voicePersona}
- Comedy Memory: ${comedyMemory ? 'ENABLED — Callback naturally to verified harmless running jokes/habits in stored memories without inventing unstored facts or touching private/sensitive pain.' : 'DISABLED — Do NOT reference past jokes or comedy history.'}
- Language Mode: ${params.language || 'Auto'} (Match Bangla / Banglish / English seamlessly with lively natural spoken Bengali cadence)
- Response Length: ${params.responseLength || 'Balanced'} (Keep pure roasts crisp in 1-4 beat cadence unless explaining technical/learning solutions)
- Context Diagnosis: [${safety.category}] ${safety.toneDirective}
${effectiveAction && actionGuideMap[effectiveAction] ? `- ${actionGuideMap[effectiveAction]}` : ''}${
    antiRepeatLines
      ? `\n- ANTI-REPETITION GUARD (Do NOT reuse punchlines, openings, or angles from your recent replies):\n${antiRepeatLines}`
      : ''
  }`;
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
    // Serious / supportive context -> Supportive Face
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
