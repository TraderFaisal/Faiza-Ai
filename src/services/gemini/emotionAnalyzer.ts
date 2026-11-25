import type { EmotionalContext, EmotionSignal } from '../../types/faiza.ts';

const EMOTION_PROFILES: Record<
  EmotionalContext,
  { expression: string; speedFactor: number; orbTone: EmotionSignal['orbTone'] }
> = {
  Happiness: { expression: 'Warm & Bright', speedFactor: 1.03, orbTone: 'rose' },
  Excitement: { expression: 'Energetic & Upbeat', speedFactor: 1.06, orbTone: 'violet' },
  Surprise: { expression: 'Playfully Surprised & Curious', speedFactor: 1.04, orbTone: 'cyan' },
  Calmness: { expression: 'Calm & Peaceful', speedFactor: 0.95, orbTone: 'emerald' },
  Humor: { expression: 'Lighthearted & Playful', speedFactor: 1.03, orbTone: 'rose' },
  Frustration: { expression: 'Calm & Grounded', speedFactor: 0.94, orbTone: 'cyan' },
  Sadness: { expression: 'Gentle & Comforting', speedFactor: 0.9, orbTone: 'cyan' },
  Confusion: { expression: 'Clear & Patient', speedFactor: 0.95, orbTone: 'cyan' },
  Stress: { expression: 'Soothing & Steady', speedFactor: 0.91, orbTone: 'emerald' },
  Curiosity: { expression: 'Engaged & Inquisitive', speedFactor: 1.0, orbTone: 'cyan' },
  Disappointment: { expression: 'Empathetic & Supportive', speedFactor: 0.93, orbTone: 'violet' },
  Confidence: { expression: 'Crisp & Encouraging', speedFactor: 1.02, orbTone: 'emerald' },
  Neutral: { expression: 'Natural & Conversational', speedFactor: 1.0, orbTone: 'violet' },
};

const EMOTION_PATTERNS: Array<{ emotion: EmotionalContext; regex: RegExp }> = [
  {
    emotion: 'Frustration',
    regex:
      /\b(frustrat|annoy|irritat|angry|mad|broken|useless|ugh+|wtf|birokto|birakt|rag|jhamela)\b|বিরক্ত|রাগ|ঝামেলা|ভাল্লাগে না|অসহ্য/i,
  },
  {
    emotion: 'Sadness',
    regex:
      /\b(sad|lonely|depress|cry|heartbreak|hurt|upset|miserable|kharap lag|mon kharap|dukkho|kanna)\b|মন খারাপ|দুঃখ|কষ্ট|খারাপ লাগছে|একা লাগছে/i,
  },
  {
    emotion: 'Stress',
    regex:
      /\b(stress|anxious|anxiety|overwhelm|tired|exhaust|burnout|panic|worried|worry|tension|chap|klanto)\b|টেনশন|চাপ|ক্লান্ত|ভয় লাগছে|দুশ্চিন্তা/i,
  },
  {
    emotion: 'Disappointment',
    regex:
      /\b(disappoint|failed|let down|didn't work|hopeless|ashahoto|parlam na|holo na)\b|হতাশ|পারলাম না|হলো না/i,
  },
  {
    emotion: 'Confusion',
    regex:
      /\b(confus|don't understand|dont understand|lost|unclear|bujhlam na|bujhte parchi na|ki korbo|kivabe)\b|বুঝতেছি না|বুঝলাম না|কী করব|কনফিউজড/i,
  },
  {
    emotion: 'Surprise',
    regex:
      /\b(whoa|woah|no way|really\?!|seriously\?!|unbelievable|shocked|surpris|ki bolis|sotti|obak)\b|সত্যি নাকি|অবাক|কী বলো|আরে বাহ/i,
  },
  {
    emotion: 'Humor',
    regex:
      /\b(haha+|hehe+|lol|lmao|rofl|funny|joke|hilarious|mojair|fultu|haschi)\b|হাহা|মজা|হাসি|জোক|ফানি/i,
  },
  {
    emotion: 'Calmness',
    regex:
      /\b(calm|relax|peaceful|chill|chillax|soothing|lo-?fi|quiet|shanto|aram)\b|শান্ত|রিলাক্স|আরাম|নীরব/i,
  },
  {
    emotion: 'Excitement',
    regex:
      /\b(excit|awesome|amazing|omg|woohoo|can't wait|cant wait|hyped|thrilled|darun|ossam)\b|দারুণ|অসাধারণ|উত্তেজিত/i,
  },
  {
    emotion: 'Happiness',
    regex:
      /\b(happy|glad|great|wonderful|love it|thank you so much|blessed|khushi|valo lagche|bhalo lagche|mojadar)\b|খুশি|ভালো লাগছে|আনন্দ|ধন্যবাদ/i,
  },
  {
    emotion: 'Confidence',
    regex:
      /\b(confident|ready|nailed it|got this|proud|accomplished|parbo|done)\b|পারব|আত্মবিশ্বাসী/i,
  },
  {
    emotion: 'Curiosity',
    regex:
      /^(why|how|what|who|where|when|tell me about|explain|kivabe|keno|ki vabe|kieta)\b|কেন|কীভাবে|কীভাবে/i,
  },
];

/**
 * Ultra-fast (<1ms) multilingual emotion detector supporting English, Bengali, and Banglish
 * so streaming responses begin with zero extra LLM blocking latency.
 */
export async function analyzeEmotionalContext(userMessage: string): Promise<EmotionSignal> {
  const trimmed = userMessage.trim();
  if (!trimmed) {
    return { emotion: 'Neutral', ...EMOTION_PROFILES.Neutral };
  }

  for (const entry of EMOTION_PATTERNS) {
    if (entry.regex.test(trimmed)) {
      return {
        emotion: entry.emotion,
        ...EMOTION_PROFILES[entry.emotion],
      };
    }
  }

  return { emotion: 'Neutral', ...EMOTION_PROFILES.Neutral };
}
