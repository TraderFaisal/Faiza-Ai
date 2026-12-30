import type {
  CaptionCategoryId,
  CaptionCategoryMeta,
  CaptionFilterState,
  CaptionItem,
  CaptionLanguage,
  CaptionLength,
  CaptionMood,
  CaptionStyle,
} from '../../types/captionStudio.ts';

/**
 * Normalizes a caption string for strict duplicate detection across case,
 * punctuation, smart quotes, whitespace, and zero-width characters.
 */
export function normalizeCaptionKey(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/["""''`.,!?;:()\[\]{}।—–\-…~*_@#%^&+=|/\\<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function inferCaptionLength(text: string): CaptionLength {
  const clean = text.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  if (clean.length <= 72 && words <= 12) return 'Short';
  if (clean.length <= 155 && words <= 26) return 'Medium';
  return 'Long';
}

export function hasBengaliUnicode(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'to', 'of', 'in', 'on', 'with', 'and', 'or', 'is', 'my', 'me', 'some',
  'need', 'want', 'give', 'write', 'find', 'show', 'best', 'good', 'great', 'caption', 'captions',
  'quote', 'quotes', 'status', 'line', 'lines', 'post', 'facebook', 'instagram', 'whatsapp', 'fb',
  'ig', 'bio', 'story', 'একটা', 'একটি', 'দাও', 'দিন', 'লাগবে', 'চাই', 'ভালো', 'সুন্দর', 'ক্যাপশন',
  'স্ট্যাটাস', 'উক্তি', 'পোস্ট', 'জন্য', 'এর', 'ও', 'আর', 'ekta', 'ekti', 'dao', 'din', 'lagbe',
  'chai', 'valo', 'bhalo', 'sundor', 'jonno', 'post', 'er',
]);

const CATEGORY_HINTS: Record<CaptionCategoryId, string[]> = {
  'romantic-love': ['romantic', 'love', 'valobasha', 'bhalobasha', 'prem', 'crush', 'heart', 'bf', 'gf', 'partner', 'প্রেম', 'ভালোবাসা', 'রোমান্টিক', 'মায়া', 'মন', 'সম্পর্ক', 'প্রিয়'],
  'flirty-sensual': ['flirty', 'flirt', 'sensual', 'tease', 'cheeky', 'naughty', 'romantic vibe', 'classy flirt', 'ফ্লার্ট', 'দুষ্টুমি', 'দুষ্টু', 'dustu', 'dustumi', 'chemistry', 'charm'],
  'islamic-spiritual': ['islamic', 'islam', 'sabr', 'sobor', 'tawakkul', 'dua', 'iman', 'faith', 'allah', 'spiritual', 'shukr', 'gratitude', 'ইসলামিক', 'দোয়া', 'সবর', 'তাওয়াক্কুল', 'ঈমান', 'আল্লাহ', 'শোকর', 'ধৈর্য'],
  'sad-emotional': ['sad', 'emotional', 'heartbreak', 'alone', 'lonely', 'rain', 'rainy', 'miss', 'pain', 'broken', 'cry', 'tears', 'কষ্ট', 'দুঃখ', 'একাকী', 'বৃষ্টি', 'বৃষ্টির', 'কান্না', 'মন খারাপ', 'koshto', 'kosto', 'dukho', 'bristi', 'eka'],
  'attitude-savage': ['attitude', 'savage', 'boss', 'swag', 'bold', 'cold', 'respect', 'hater', 'haters', 'king', 'queen', 'অ্যাটিটিউড', 'স্যভেজ', 'দাম', 'সম্মান', 'সাহস', 'রাগ', 'debo', 'mindset'],
  'friendship': ['friend', 'friends', 'friendship', 'bestie', 'best friend', 'bondhu', 'squad', 'bro', 'sis', 'বন্ধু', 'বন্ধুত্ব', 'আড্ডা', 'adda', 'bondhutto'],
  'life-philosophy': ['life', 'philosophy', 'reality', 'time', 'silence', 'truth', 'wisdom', 'jibon', 'জীবন', 'সময়', 'বাস্তবতা', 'দর্শন', 'নীরবতা', 'somoy'],
  'motivation-success': ['motivation', 'motivational', 'success', 'hustle', 'dream', 'goal', 'focus', 'grind', 'hard work', 'work', 'win', 'winner', 'অনুপ্রেরণা', 'সফলতা', 'স্বপ্ন', 'লক্ষ্য', 'পরিশ্রম', 'sofollota', 'safolota'],
  'self-love-confidence': ['self love', 'self-love', 'confidence', 'confident', 'worth', 'glow', 'peace', 'heal', 'healing', 'independent', 'নিজেকে', 'আত্মবিশ্বাস', 'শান্তি', 'নিজের', 'nijeke'],
  'nature-travel': ['nature', 'travel', 'trip', 'tour', 'mountain', 'hill', 'sea', 'beach', 'sky', 'sunset', 'wanderlust', 'road', 'পাহাড়', 'সমুদ্র', 'ভ্রমণ', 'প্রকৃতি', 'আকাশ', 'সন্ধ্যা', 'pahar', 'somudro', 'ghura'],
  'birthday-celebration': ['birthday', 'bday', 'wish', 'celebration', 'party', 'congrats', 'anniversary', 'eid', 'new year', 'জন্মদিন', 'শুভেচ্ছা', 'উদযাপন', 'উৎসব', 'jonmodin', 'shuvecha'],
  'family-relationships': ['family', 'mom', 'mother', 'dad', 'father', 'parents', 'maa', 'baba', 'brother', 'sister', 'home', 'পরিবার', 'মা', 'বাবা', 'ভাই', 'বোন', 'ঘর', 'poribar'],
  'social-media-aesthetic': ['aesthetic', 'minimal', 'vibe', 'vibes', 'soft', 'mood', 'reel', 'reels', 'dp', 'profile', 'selfie', 'photo', 'pic', 'ছবি', 'সেলফি', 'এসথেটিক', 'ভাইব', 'মিনিমাল'],
  'news-current-affairs': ['news', 'breaking', 'headline', 'journalism', 'report', 'update', 'editorial', 'press', 'media', 'current', 'সংবাদ', 'খবর', 'ব্রেকিং', 'শিরোনাম', 'প্রতিবেদন', 'সাংবাদিকতা'],
  'funny-witty': ['funny', 'joke', 'witty', 'humor', 'humour', 'meme', 'laugh', 'lol', 'comedy', 'sarcasm', 'sarcastic', 'মজা', 'হাসি', 'ফানি', 'কমেডি', 'moja', 'hasi'],
};

const MOOD_HINTS: Array<[CaptionMood, string[]]> = [
  ['Romantic', ['romantic', 'love', 'sweet', 'রোমান্টিক', 'প্রেম']],
  ['Playful', ['playful', 'flirty', 'tease', 'cheeky', 'দুষ্টু', 'dustu']],
  ['Peaceful', ['peace', 'peaceful', 'calm', 'sabr', 'dua', 'শান্ত', 'শান্তি', 'সবর']],
  ['Emotional', ['emotional', 'sad', 'rain', 'miss', 'tear', 'গভীর', 'আবেগ', 'কষ্ট', 'বৃষ্টি']],
  ['Bold', ['bold', 'savage', 'attitude', 'fierce', 'strong']],
  ['Warm', ['warm', 'caring', 'kind', 'family', 'friend', 'মায়া', 'আদর']],
  ['Reflective', ['deep', 'philosophy', 'quiet', 'life', 'গভীর', 'নীরব']],
  ['Inspired', ['motivation', 'inspire', 'dream', 'success', 'স্বপ্ন', 'সফল']],
  ['Confident', ['confidence', 'confident', 'self love', 'worth', 'আত্মবিশ্বাস']],
  ['Wanderlust', ['travel', 'trip', 'nature', 'sea', 'hill', 'ভ্রমণ', 'পাহাড়', 'সমুদ্র']],
  ['Celebratory', ['birthday', 'celebrate', 'party', 'wish', 'জন্মদিন', 'শুভেচ্ছা']],
  ['Aesthetic', ['aesthetic', 'soft', 'minimal', 'vibe', 'dp', 'এসথেটিক']],
  ['Informative', ['news', 'headline', 'report', 'breaking', 'সংবাদ', 'খবর']],
  ['Funny', ['funny', 'witty', 'comedy', 'lol', 'joke', 'মজা', 'হাসি']],
];

const STYLE_HINTS: Array<[CaptionStyle, string[]]> = [
  ['Classy', ['classy', 'elegant', 'mature', 'sophisticated', 'gentle']],
  ['Emotional', ['emotional', 'heartbreak', 'touching', 'আবেগ', 'কষ্ট']],
  ['Aesthetic', ['aesthetic', 'minimal', 'soft', 'vibe', 'এসথেটিক']],
  ['Deep', ['deep', 'meaningful', 'philosophy', 'গভীর', 'বাস্তব']],
  ['Funny', ['funny', 'witty', 'sarcastic', 'joke', 'মজা', 'ফানি']],
];

export interface ParsedNaturalQuery {
  cleanedTokens: string[];
  detectedCategories: CaptionCategoryId[];
  detectedLanguages: CaptionLanguage[];
  detectedMoods: CaptionMood[];
  detectedStyles: CaptionStyle[];
  detectedLength: CaptionLength | null;
}

export function parseNaturalCaptionQuery(rawQuery: string): ParsedNaturalQuery {
  const q = rawQuery.normalize('NFC').toLowerCase().trim();
  const rawTokens = q.split(/[\s,।!?;:/]+/).filter(Boolean);
  const cleanedTokens = rawTokens.filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const detectedCategories: CaptionCategoryId[] = [];
  for (const [catId, hints] of Object.entries(CATEGORY_HINTS) as Array<[CaptionCategoryId, string[]]>) {
    if (hints.some((h) => q.includes(h))) {
      detectedCategories.push(catId);
    }
  }

  const detectedLanguages: CaptionLanguage[] = [];
  if (/(^|\s)(bangla|bengali|বাংলা)(\s|$)/i.test(q)) detectedLanguages.push('Bangla');
  if (/(^|\s)(english|eng|ইংরেজি)(\s|$)/i.test(q)) detectedLanguages.push('English');
  if (/(^|\s)(banglish|বাংলিশ)(\s|$)/i.test(q)) detectedLanguages.push('Banglish');

  const detectedMoods: CaptionMood[] = [];
  for (const [mood, hints] of MOOD_HINTS) {
    if (hints.some((h) => q.includes(h))) detectedMoods.push(mood);
  }

  const detectedStyles: CaptionStyle[] = [];
  for (const [style, hints] of STYLE_HINTS) {
    if (hints.some((h) => q.includes(h))) detectedStyles.push(style);
  }

  let detectedLength: CaptionLength | null = null;
  if (/(^|\s)(short|choto|ছোট|সংক্ষিপ্ত)(\s|$)/i.test(q)) detectedLength = 'Short';
  else if (/(^|\s)(long|boro|বড়|দীর্ঘ)(\s|$)/i.test(q)) detectedLength = 'Long';
  else if (/(^|\s)(medium|মাঝারি)(\s|$)/i.test(q)) detectedLength = 'Medium';

  return {
    cleanedTokens,
    detectedCategories,
    detectedLanguages,
    detectedMoods,
    detectedStyles,
    detectedLength,
  };
}

export function buildCaptionSearchBlob(
  text: string,
  categoryMeta: CaptionCategoryMeta,
  language: CaptionLanguage,
  mood: CaptionMood,
  style: CaptionStyle,
  tags: string[]
): string {
  return [
    text,
    categoryMeta.label,
    categoryMeta.labelBn,
    categoryMeta.id.replace(/-/g, ' '),
    ...categoryMeta.keywords,
    language,
    mood,
    style,
    ...tags,
  ]
    .join(' ')
    .normalize('NFC')
    .toLowerCase();
}

export function filterAndRankCaptions(
  items: CaptionItem[],
  filters: CaptionFilterState
): CaptionItem[] {
  const trimmedQuery = filters.query.trim();
  const parsed = trimmedQuery ? parseNaturalCaptionQuery(trimmedQuery) : null;

  const base = items.filter((item) => {
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.language !== 'all' && item.language !== filters.language) return false;
    if (filters.mood !== 'all' && item.mood !== filters.mood) return false;
    if (filters.length !== 'all' && item.length !== filters.length) return false;
    if (filters.style !== 'all' && item.style !== filters.style) return false;
    return true;
  });

  if (!parsed) return base;

  const hasIntentSignals =
    parsed.detectedCategories.length > 0 ||
    parsed.detectedLanguages.length > 0 ||
    parsed.detectedMoods.length > 0 ||
    parsed.detectedStyles.length > 0 ||
    parsed.detectedLength !== null;

  const scored: Array<{ item: CaptionItem; score: number }> = [];

  for (const item of base) {
    let score = 0;

    if (parsed.detectedCategories.includes(item.category)) score += 45;
    if (parsed.detectedLanguages.includes(item.language)) score += 20;
    if (parsed.detectedMoods.includes(item.mood)) score += 18;
    if (parsed.detectedStyles.includes(item.style)) score += 16;
    if (parsed.detectedLength && item.length === parsed.detectedLength) score += 12;

    const lowerText = item.text.toLowerCase();
    const rawLower = trimmedQuery.toLowerCase();
    if (rawLower.length >= 3 && lowerText.includes(rawLower)) {
      score += 45;
    }

    let matchedTokenCount = 0;
    for (const token of parsed.cleanedTokens) {
      if (lowerText.includes(token)) {
        score += 18;
        matchedTokenCount += 1;
      } else if (item.searchBlob.includes(token)) {
        score += 10;
        matchedTokenCount += 1;
      }
    }

    if (hasIntentSignals || matchedTokenCount > 0) {
      if (score > 0) {
        if (item.trending) score += 2;
        if (item.premiumQuote) score += 1;
        scored.push({ item, score });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
