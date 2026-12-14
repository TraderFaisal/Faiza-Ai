import type {
  AvatarAnimationState15,
  EmotionalContext,
  EmotionIntensityLabel,
  EmotionSignal,
  VoiceEmotionPreset,
} from '../../types/faiza.ts';

interface EmotionProfile {
  expression: string;
  baseIntensity: number;
  speedFactor: number;
  pitchFactor: number;
  voiceStyleHint: string;
  orbTone: EmotionSignal['orbTone'];
  voicePreset: VoiceEmotionPreset;
  avatarState: AvatarAnimationState15;
}

export interface VoiceEmotionPresetProfile {
  preset: VoiceEmotionPreset;
  label: string;
  speedFactor: number;
  pitchFactor: number;
  styleHint: string;
  orbTone: EmotionSignal['orbTone'];
  defaultAvatarState: AvatarAnimationState15;
  sampleBengali: string;
  sampleEnglish: string;
}

export const VOICE_EMOTION_PRESETS: Record<VoiceEmotionPreset, VoiceEmotionPresetProfile> = {
  Normal: {
    preset: 'Normal',
    label: 'Normal',
    speedFactor: 1.0,
    pitchFactor: 1.04,
    styleHint: 'Warm, clear, natural conversational feminine tone',
    orbTone: 'violet',
    defaultAvatarState: 'IDLE',
    sampleBengali: 'হ্যালো! আমি ফাইজা, বলো আজ কীভাবে সাহায্য করতে পারি?',
    sampleEnglish: 'Hi there! I am FAIZA, how can I help you today?',
  },
  Happy: {
    preset: 'Happy',
    label: 'Happy',
    speedFactor: 1.05,
    pitchFactor: 1.1,
    styleHint: 'Bright, smiling, warm, and joyful feminine tone',
    orbTone: 'rose',
    defaultAvatarState: 'HAPPY',
    sampleBengali: 'দারুণ খবর! শুনে আমার খুব ভালো লাগছে!',
    sampleEnglish: 'That is wonderful news! It makes me so happy to hear that!',
  },
  Excited: {
    preset: 'Excited',
    label: 'Excited',
    speedFactor: 1.1,
    pitchFactor: 1.15,
    styleHint: 'Energetic, enthusiastic, animated, and upbeat tone',
    orbTone: 'violet',
    defaultAvatarState: 'EXCITED',
    sampleBengali: 'বাহ! এটা তো দারুণ আইডিয়া, চলো এখনই শুরু করি!',
    sampleEnglish: 'Oh wow, this is amazing! Let us dive right in!',
  },
  Gentle: {
    preset: 'Gentle',
    label: 'Gentle',
    speedFactor: 0.94,
    pitchFactor: 1.02,
    styleHint: 'Soft, caring, unhurried, and tender feminine voice',
    orbTone: 'rose',
    defaultAvatarState: 'COMFORTING',
    sampleBengali: 'একদম তাড়াহুড়ো কোরো না, আমি তোমার পাশেই আছি।',
    sampleEnglish: 'Take your time, there is no rush at all. I am right here.',
  },
  Comforting: {
    preset: 'Comforting',
    label: 'Comforting',
    speedFactor: 0.89,
    pitchFactor: 0.96,
    styleHint: 'Deeply empathetic, soothing, reassuring, and warm tone',
    orbTone: 'cyan',
    defaultAvatarState: 'COMFORTING',
    sampleBengali: 'মন খারাপ কোরো না, সব ঠিক হয়ে যাবে। আমি শুনছি, বলো।',
    sampleEnglish: 'I know it feels heavy right now, take a deep breath. I am listening.',
  },
  Serious: {
    preset: 'Serious',
    label: 'Serious',
    speedFactor: 0.95,
    pitchFactor: 0.95,
    styleHint: 'Steady, grounded, attentive, and respectful serious tone',
    orbTone: 'amber',
    defaultAvatarState: 'FOCUSED',
    sampleBengali: 'বিষয়টা গুরুত্বপূর্ণ, চলো ধাপে ধাপে সমাধান দেখি।',
    sampleEnglish: 'This is important. Let us examine the facts carefully step by step.',
  },
  Professional: {
    preset: 'Professional',
    label: 'Professional',
    speedFactor: 1.02,
    pitchFactor: 1.01,
    styleHint: 'Crisp, executive, confident, and articulate tone',
    orbTone: 'emerald',
    defaultAvatarState: 'PROFESSIONAL',
    sampleBengali: 'আজকের মূল অগ্রাধিকার ও বিজনেস মেট্রিক্স প্রস্তুত আছে।',
    sampleEnglish: 'Your daily briefing and key strategy metrics are ready for review.',
  },
  Curious: {
    preset: 'Curious',
    label: 'Curious',
    speedFactor: 1.03,
    pitchFactor: 1.09,
    styleHint: 'Inquisitive, bright, engaged, and thoughtful tone',
    orbTone: 'cyan',
    defaultAvatarState: 'CURIOUS',
    sampleBengali: 'ওহ ইন্টারেস্টিং! এটা কীভাবে কাজ করে আরেকটু বলবে?',
    sampleEnglish: 'Ooh, that is fascinating! Tell me a little more about how that works.',
  },
  Calm: {
    preset: 'Calm',
    label: 'Calm',
    speedFactor: 0.92,
    pitchFactor: 0.99,
    styleHint: 'Peaceful, balanced, serene, and relaxing tone',
    orbTone: 'emerald',
    defaultAvatarState: 'IDLE',
    sampleBengali: 'সবকিছু শান্তভাবে গুছিয়ে নিই, একদম চিন্তা নেই।',
    sampleEnglish: 'Let us keep things calm and steady, one thoughtful step at a time.',
  },
  Sleepy: {
    preset: 'Sleepy',
    label: 'Sleepy',
    speedFactor: 0.85,
    pitchFactor: 0.94,
    styleHint: 'Quiet, drowsy, soft-spoken late-night whisper-like cadence',
    orbTone: 'violet',
    defaultAvatarState: 'SLEEPING',
    sampleBengali: 'অনেক রাত হয়ে গেছে... একটু বিশ্রাম নাও, শুভরাত্রি।',
    sampleEnglish: 'It is getting late... get some peaceful rest whenever you are ready.',
  },
};

export const EMOTION_PROFILES: Record<EmotionalContext, EmotionProfile> = {
  NEUTRAL: {
    expression: 'Natural & Conversational',
    baseIntensity: 0.25,
    speedFactor: 1.0,
    pitchFactor: 1.04,
    voiceStyleHint: 'Warm, natural, relaxed conversational tone',
    orbTone: 'violet',
    voicePreset: 'Normal',
    avatarState: 'IDLE',
  },
  HAPPY: {
    expression: 'Warm & Bright',
    baseIntensity: 0.6,
    speedFactor: 1.04,
    pitchFactor: 1.1,
    voiceStyleHint: 'Warm, smiling, bright and friendly feminine tone',
    orbTone: 'rose',
    voicePreset: 'Happy',
    avatarState: 'HAPPY',
  },
  EXCITED: {
    expression: 'Energetic & Upbeat',
    baseIntensity: 0.85,
    speedFactor: 1.08,
    pitchFactor: 1.14,
    voiceStyleHint: 'Energetic, enthusiastic, lively and upbeat tone',
    orbTone: 'violet',
    voicePreset: 'Excited',
    avatarState: 'EXCITED',
  },
  SAD: {
    expression: 'Gentle & Comforting',
    baseIntensity: 0.6,
    speedFactor: 0.89,
    pitchFactor: 0.96,
    voiceStyleHint: 'Soft, slow, comforting, deeply empathetic and gentle tone',
    orbTone: 'cyan',
    voicePreset: 'Comforting',
    avatarState: 'SAD',
  },
  EMPATHETIC: {
    expression: 'Empathetic & Supportive',
    baseIntensity: 0.65,
    speedFactor: 0.91,
    pitchFactor: 0.98,
    voiceStyleHint: 'Warm, compassionate, calm and reassuring tone',
    orbTone: 'cyan',
    voicePreset: 'Comforting',
    avatarState: 'COMFORTING',
  },
  ANGRY: {
    expression: 'Firm, Calm & Grounded',
    baseIntensity: 0.75,
    speedFactor: 0.94,
    pitchFactor: 0.97,
    voiceStyleHint: 'Steady, calm, composed and respectful tone without over-excitement',
    orbTone: 'amber',
    voicePreset: 'Serious',
    avatarState: 'FOCUSED',
  },
  FRUSTRATED: {
    expression: 'Calm & Problem-Solving',
    baseIntensity: 0.62,
    speedFactor: 0.95,
    pitchFactor: 0.99,
    voiceStyleHint: 'Calm, patient, reassuring and focused tone',
    orbTone: 'amber',
    voicePreset: 'Serious',
    avatarState: 'FOCUSED',
  },
  CURIOUS: {
    expression: 'Engaged & Inquisitive',
    baseIntensity: 0.55,
    speedFactor: 1.02,
    pitchFactor: 1.08,
    voiceStyleHint: 'Engaged, curious, thoughtful and attentive tone',
    orbTone: 'cyan',
    voicePreset: 'Curious',
    avatarState: 'CURIOUS',
  },
  PLAYFUL: {
    expression: 'Lighthearted & Teasing',
    baseIntensity: 0.68,
    speedFactor: 1.05,
    pitchFactor: 1.12,
    voiceStyleHint: 'Playful, witty, cheerful and lightly teasing tone',
    orbTone: 'rose',
    voicePreset: 'Happy',
    avatarState: 'HAPPY',
  },
  SURPRISED: {
    expression: 'Surprised & Expressive',
    baseIntensity: 0.78,
    speedFactor: 1.06,
    pitchFactor: 1.15,
    voiceStyleHint: 'Expressive, surprised, lively and animated tone',
    orbTone: 'cyan',
    voicePreset: 'Excited',
    avatarState: 'SURPRISED',
  },
  CALM: {
    expression: 'Calm & Peaceful',
    baseIntensity: 0.45,
    speedFactor: 0.93,
    pitchFactor: 1.0,
    voiceStyleHint: 'Peaceful, unhurried, soothing and relaxed tone',
    orbTone: 'emerald',
    voicePreset: 'Calm',
    avatarState: 'IDLE',
  },
  AFFECTIONATE: {
    expression: 'Sweet & Caring',
    baseIntensity: 0.68,
    speedFactor: 0.96,
    pitchFactor: 1.07,
    voiceStyleHint: 'Sweet, affectionate, warm and caring feminine tone',
    orbTone: 'rose',
    voicePreset: 'Gentle',
    avatarState: 'COMFORTING',
  },
  CONFIDENT: {
    expression: 'Crisp & Encouraging',
    baseIntensity: 0.64,
    speedFactor: 1.03,
    pitchFactor: 1.05,
    voiceStyleHint: 'Confident, clear, grounded and encouraging tone',
    orbTone: 'emerald',
    voicePreset: 'Professional',
    avatarState: 'PROFESSIONAL',
  },
  WHISPERING: {
    expression: 'Quiet & Intimate',
    baseIntensity: 0.4,
    speedFactor: 0.87,
    pitchFactor: 0.95,
    voiceStyleHint: 'Soft-spoken, quiet, gentle whispering tone',
    orbTone: 'emerald',
    voicePreset: 'Sleepy',
    avatarState: 'SLEEPING',
  },
};

export function mapEmotionToVoicePreset(
  emotion: EmotionalContext,
  mode?: 'companion' | 'assistant' | 'islamic' | 'business'
): VoiceEmotionPreset {
  if (mode === 'business' && (emotion === 'NEUTRAL' || emotion === 'CONFIDENT')) {
    return 'Professional';
  }
  if (mode === 'islamic' && emotion === 'NEUTRAL') {
    return 'Calm';
  }
  return EMOTION_PROFILES[emotion]?.voicePreset ?? 'Normal';
}

export function mapEmotionToAvatarState15(
  emotion: EmotionalContext,
  mode?: 'companion' | 'assistant' | 'islamic' | 'business'
): AvatarAnimationState15 {
  if (mode === 'business' && (emotion === 'NEUTRAL' || emotion === 'CONFIDENT')) {
    return 'PROFESSIONAL';
  }
  return EMOTION_PROFILES[emotion]?.avatarState ?? 'IDLE';
}

export function buildEmotionSignalFromVoicePreset(preset: VoiceEmotionPreset): EmotionSignal {
  const p = VOICE_EMOTION_PRESETS[preset] || VOICE_EMOTION_PRESETS.Normal;
  const emotionMap: Record<VoiceEmotionPreset, EmotionalContext> = {
    Normal: 'NEUTRAL',
    Happy: 'HAPPY',
    Excited: 'EXCITED',
    Gentle: 'AFFECTIONATE',
    Comforting: 'EMPATHETIC',
    Serious: 'FRUSTRATED',
    Professional: 'CONFIDENT',
    Curious: 'CURIOUS',
    Calm: 'CALM',
    Sleepy: 'WHISPERING',
  };
  return {
    emotion: emotionMap[preset] || 'NEUTRAL',
    intensity: preset === 'Normal' ? 0.3 : 0.72,
    intensityLabel: preset === 'Normal' ? 'Moderate' : 'Strong',
    expression: p.label,
    speedFactor: p.speedFactor,
    pitchFactor: p.pitchFactor,
    voiceStyleHint: p.styleHint,
    voicePreset: p.preset,
    avatarState: p.defaultAvatarState,
    orbTone: p.orbTone,
    reason: `Voice preset: ${p.label}`,
  };
}

const LEGACY_EMOTION_MAP: Record<string, EmotionalContext> = {
  NEUTRAL: 'NEUTRAL',
  HAPPINESS: 'HAPPY',
  HAPPY: 'HAPPY',
  EXCITEMENT: 'EXCITED',
  EXCITED: 'EXCITED',
  SADNESS: 'SAD',
  SAD: 'SAD',
  DISAPPOINTMENT: 'EMPATHETIC',
  EMPATHETIC: 'EMPATHETIC',
  ANGRY: 'ANGRY',
  FRUSTRATION: 'FRUSTRATED',
  FRUSTRATED: 'FRUSTRATED',
  STRESS: 'EMPATHETIC',
  CONFUSION: 'CURIOUS',
  CURIOSITY: 'CURIOUS',
  CURIOUS: 'CURIOUS',
  HUMOR: 'PLAYFUL',
  PLAYFUL: 'PLAYFUL',
  SURPRISE: 'SURPRISED',
  SURPRISED: 'SURPRISED',
  CALMNESS: 'CALM',
  CALM: 'CALM',
  AFFECTIONATE: 'AFFECTIONATE',
  CONFIDENCE: 'CONFIDENT',
  CONFIDENT: 'CONFIDENT',
  WHISPERING: 'WHISPERING',
};

export function normalizeEmotionContext(raw?: string | null): EmotionalContext {
  if (!raw) return 'NEUTRAL';
  const key = raw.trim().toUpperCase();
  return LEGACY_EMOTION_MAP[key] || 'NEUTRAL';
}

export function getIntensityLabel(intensity: number): EmotionIntensityLabel {
  if (intensity <= 0.25) return 'Subtle';
  if (intensity <= 0.55) return 'Moderate';
  if (intensity <= 0.82) return 'Strong';
  return 'Expressive';
}

const EMOTION_PATTERNS: Array<{
  emotion: EmotionalContext;
  regex: RegExp;
  boostRegex?: RegExp;
  reason: string;
}> = [
  {
    emotion: 'WHISPERING',
    regex: /\b(whisper|quietly|secret|shh+|hush|asthe bolo|chupchap|late night)\b|চুপে চুপে|আস্তে বলো|গোপন/i,
    reason: 'User invited a soft or quiet tone',
  },
  {
    emotion: 'ANGRY',
    regex:
      /\b(furious|pissed|hate this|stupid|trash|garbage|worst|rag lagche|kharap lagse|matha gorom)\b|মাথা গরম|অসহ্য|বিরক্তিকর|একদম বাজে/i,
    boostRegex: /!{2,}|\b(always|never|totally|completely)\b/i,
    reason: 'Strong anger or sharp displeasure detected',
  },
  {
    emotion: 'FRUSTRATED',
    regex:
      /\b(frustrat|annoy|irritat|broken|stuck|still failing|not working|doesn't work|didnt work|ugh+|birokto|birakt|jhamela|parchi na)\b|বিরক্ত|ঝামেলা|কাজ করছে না|পারছি না|ভাল্লাগে না/i,
    boostRegex: /!+|\b(again|still|hours|every time)\b/i,
    reason: 'User is dealing with a frustrating blocker',
  },
  {
    emotion: 'SAD',
    regex:
      /\b(sad|lonely|depress|cry|crying|heartbreak|hurt|upset|miserable|miss you|miss them|kharap lag|mon kharap|dukkho|kanna|koshto)\b|মন খারাপ|দুঃখ|কষ্ট|খারাপ লাগছে|একা লাগছে|কান্না/i,
    boostRegex: /\b(very|so|really|খুব|অনেক|বেশি)\b/i,
    reason: 'User shared sadness or emotional vulnerability',
  },
  {
    emotion: 'EMPATHETIC',
    regex:
      /\b(stress|anxious|anxiety|overwhelm|tired|exhaust|burnout|panic|worried|worry|disappoint|failed|hopeless|tension|chap|klanto|ashahoto|holo na)\b|টেনশন|চাপ|ক্লান্ত|ভয় লাগছে|দুশ্চিন্তা|হতাশ|পারলাম না/i,
    boostRegex: /\b(too much|so tired|can't handle|খুব চাপ|অনেক ক্লান্ত)\b/i,
    reason: 'User expressed stress, exhaustion, or disappointment',
  },
  {
    emotion: 'AFFECTIONATE',
    regex:
      /\b(love you|care about|sweetheart|dear|bestie|missed you|thank you so much|you're the best|tumi onek bhalo|onek valo|bhalobashi|valobashi|ador)\b|ভালোবাসি|তুমি অনেক ভালো|মিষ্টি|আপন/i,
    boostRegex: /❤️|💕|🥰|🥺/,
    reason: 'Warm personal affection expressed',
  },
  {
    emotion: 'SURPRISED',
    regex:
      /\b(whoa|woah|no way|really\?!|seriously\?!|unbelievable|shocked|what?!|surpris|ki bolis|ki bolo|sotti|obak)\b|সত্যি নাকি|অবাক|কী বলো|আরে বাহ/i,
    boostRegex: /[!?]{2,}|😲|🤯/,
    reason: 'Sudden surprise or disbelief detected',
  },
  {
    emotion: 'PLAYFUL',
    regex:
      /\b(haha+|hehe+|lol|lmao|rofl|funny|joke|hilarious|tease|prank|mojair|fultu|haschi|moja|pagol)\b|হাহা|মজা|হাসি|জোক|ফানি|দুষ্টু|😂|🤣|😜/i,
    boostRegex: /😂|🤣|😜|😉/,
    reason: 'Lighthearted humor or playful banter',
  },
  {
    emotion: 'EXCITED',
    regex:
      /\b(excit|awesome|amazing|omg|woohoo|lets go|let's go|can't wait|cant wait|hyped|thrilled|darun|ossam|fatafati|yesss+)\b|দারুণ|অসাধারণ|উত্তেজিত|ফাটাফাটি|🔥|🎉/i,
    boostRegex: /!{2,}|🎉|🔥|🚀/,
    reason: 'High enthusiasm and excitement',
  },
  {
    emotion: 'HAPPY',
    regex:
      /\b(happy|glad|great|wonderful|good news|passed|succeeded|love it|blessed|khushi|valo lagche|bhalo lagche|mojadar|shukriya)\b|খুশি|ভালো লাগছে|আনন্দ|ধন্যবাদ|😊|😄/i,
    reason: 'Positive and happy mood detected',
  },
  {
    emotion: 'CONFIDENT',
    regex:
      /\b(confident|ready|nailed it|got this|proud|accomplished|ship it|parbo|kore felbo|done)\b|পারব|আত্মবিশ্বাসী|করে ফেলেছি/i,
    reason: 'Confident, decisive energy',
  },
  {
    emotion: 'CALM',
    regex:
      /\b(calm|relax|peaceful|chill|chillax|soothing|lo-?fi|quiet|breathe|shanto|aram)\b|শান্ত|রিলাক্স|আরাম|নীরব/i,
    reason: 'Relaxed and peaceful mood',
  },
  {
    emotion: 'CURIOUS',
    regex:
      /^(why|how|what|who|where|when|tell me about|explain|wonder|curious|kivabe|keno|ki vabe|kieta|bujhao)\b|কেন|কীভাবে|ব্যাখ্যা করো|জানতে চাই/i,
    reason: 'Inquisitive question or exploration',
  },
];

// Guard against treating short neutral replies as sad
const SHORT_NEUTRAL_REPLIES =
  /^(ok|okay|k|kk|hmm+|hm+|yes|yeah|yep|no|nope|accha|achha|thik ache|humm|হুম|হুঁ|আচ্ছা|ঠিক আছে|ওকে|না|হ্যাঁ)\.?$/i;

/**
 * Fast (<1ms) contextual multilingual emotion & intensity analyzer (English, Bengali, Banglish).
 * Reads current message + recent turn context without blocking streaming start.
 */
export async function analyzeEmotionalContext(
  userMessage: string,
  recentHistory: Array<{ role: string; content: string }> = []
): Promise<EmotionSignal> {
  const trimmed = userMessage.trim();
  if (!trimmed || SHORT_NEUTRAL_REPLIES.test(trimmed)) {
    const profile = EMOTION_PROFILES.NEUTRAL;
    return {
      emotion: 'NEUTRAL',
      intensity: profile.baseIntensity,
      intensityLabel: getIntensityLabel(profile.baseIntensity),
      expression: profile.expression,
      speedFactor: profile.speedFactor,
      pitchFactor: profile.pitchFactor,
      voiceStyleHint: profile.voiceStyleHint,
      voicePreset: profile.voicePreset,
      avatarState: profile.avatarState,
      orbTone: profile.orbTone,
      reason: 'Short casual acknowledgement',
    };
  }

  for (const entry of EMOTION_PATTERNS) {
    if (entry.regex.test(trimmed)) {
      const profile = EMOTION_PROFILES[entry.emotion];
      let intensity = profile.baseIntensity;

      if (entry.boostRegex?.test(trimmed)) {
        intensity = Math.min(1, intensity + 0.18);
      }
      if (/!{2,}/.test(trimmed) || (trimmed.length > 14 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed))) {
        intensity = Math.min(1, intensity + 0.12);
      }
      if (trimmed.length < 18 && !/[!?]/.test(trimmed)) {
        intensity = Math.max(0.3, intensity - 0.1);
      }

      // Scale speed/pitch subtle delta by intensity so Strong/Expressive sounds more vivid
      const deltaScale = 0.75 + intensity * 0.5;
      const speedFactor = Number(
        (1 + (profile.speedFactor - 1) * deltaScale).toFixed(3)
      );
      const pitchFactor = Number(
        (1 + (profile.pitchFactor - 1) * deltaScale).toFixed(3)
      );

      return {
        emotion: entry.emotion,
        intensity: Number(intensity.toFixed(2)),
        intensityLabel: getIntensityLabel(intensity),
        expression: profile.expression,
        speedFactor,
        pitchFactor,
        voiceStyleHint: profile.voiceStyleHint,
        voicePreset: profile.voicePreset,
        avatarState: profile.avatarState,
        orbTone: profile.orbTone,
        reason: entry.reason,
      };
    }
  }

  // Soft conversational carry-over from previous user turn when current turn is brief follow-up
  const lastUserTurn = [...recentHistory]
    .reverse()
    .find((m) => m.role === 'user' && m.content.trim().length > 12);
  if (lastUserTurn && trimmed.length <= 45) {
    for (const entry of EMOTION_PATTERNS) {
      if (
        (entry.emotion === 'SAD' || entry.emotion === 'EMPATHETIC' || entry.emotion === 'EXCITED') &&
        entry.regex.test(lastUserTurn.content)
      ) {
        const profile = EMOTION_PROFILES[entry.emotion];
        const intensity = Number(Math.max(0.35, profile.baseIntensity * 0.65).toFixed(2));
        return {
          emotion: entry.emotion,
          intensity,
          intensityLabel: getIntensityLabel(intensity),
          expression: profile.expression,
          speedFactor: profile.speedFactor,
          pitchFactor: profile.pitchFactor,
          voiceStyleHint: profile.voiceStyleHint,
          voicePreset: profile.voicePreset,
          avatarState: profile.avatarState,
          orbTone: profile.orbTone,
          reason: `Continuing prior turn tone (${entry.emotion.toLowerCase()})`,
        };
      }
    }
  }

  const profile = EMOTION_PROFILES.NEUTRAL;
  return {
    emotion: 'NEUTRAL',
    intensity: profile.baseIntensity,
    intensityLabel: getIntensityLabel(profile.baseIntensity),
    expression: profile.expression,
    speedFactor: profile.speedFactor,
    pitchFactor: profile.pitchFactor,
    voiceStyleHint: profile.voiceStyleHint,
    voicePreset: profile.voicePreset,
    avatarState: profile.avatarState,
    orbTone: profile.orbTone,
  };
}
