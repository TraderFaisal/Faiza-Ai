import type {
  GirlfriendMiniGameId,
  GirlfriendUltraEmotionId,
} from '../../types/faiza.ts';

export type MiniGameDifficulty = 'easy' | 'medium' | 'hard';

export interface MiniGameCatalogItem {
  id: GirlfriendMiniGameId;
  title: string;
  emoji: string;
  category: 'playful' | 'brain' | 'cozy' | 'challenge';
  description: string;
  winEmotion: GirlfriendUltraEmotionId;
  loseEmotion: GirlfriendUltraEmotionId;
}

export interface MiniGameHistoryEntry {
  id: string;
  gameId: GirlfriendMiniGameId;
  title: string;
  score: number;
  difficulty: MiniGameDifficulty;
  playedAt: string;
}

export interface MiniGameRoundPrompt {
  prompt: string;
  options?: string[];
  answerIndex?: number;
  answerText?: string;
  hint?: string;
  reactionWin: string;
  reactionLose: string;
  emotionOnWin: GirlfriendUltraEmotionId;
  emotionOnLose: GirlfriendUltraEmotionId;
}

export const GIRLFRIEND_15_MINIGAMES: MiniGameCatalogItem[] = [
  {
    id: 'truth_or_dare',
    title: 'Truth or Dare',
    emoji: '💌',
    category: 'playful',
    description: 'Safe, cute, lighthearted questions & tiny dares',
    winEmotion: 'BLUSHING',
    loseEmotion: 'TEASING',
  },
  {
    id: 'guess_number',
    title: 'Guess the Number',
    emoji: '🔢',
    category: 'brain',
    description: 'Find FAIZA’s secret number with hot/cold hints',
    winEmotion: 'CELEBRATING',
    loseEmotion: 'POUTING',
  },
  {
    id: 'emoji_guess',
    title: 'Emoji Guessing',
    emoji: '😄',
    category: 'playful',
    description: 'Decode cute emoji combos & movie/food clues',
    winEmotion: 'EXCITED',
    loseEmotion: 'GIGGLING',
  },
  {
    id: 'riddle_game',
    title: 'Riddle Game',
    emoji: '🧩',
    category: 'brain',
    description: 'Clever Bangla & English playful riddles',
    winEmotion: 'PROUD',
    loseEmotion: 'TEASING',
  },
  {
    id: 'quiz_battle',
    title: 'Quiz Battle',
    emoji: '⚡',
    category: 'challenge',
    description: 'Quick fun trivia showdown against FAIZA',
    winEmotion: 'CELEBRATING',
    loseEmotion: 'PLAYFUL',
  },
  {
    id: 'would_you_rather',
    title: 'Would You Rather',
    emoji: '🤔',
    category: 'cozy',
    description: 'Pick adorable or hilarious dilemmas together',
    winEmotion: 'CURIOUS',
    loseEmotion: 'LAUGHING',
  },
  {
    id: 'word_chain',
    title: 'Word Chain',
    emoji: '🔤',
    category: 'brain',
    description: 'Start a word with the last letter of mine!',
    winEmotion: 'HAPPY',
    loseEmotion: 'CUTE_ANGRY',
  },
  {
    id: 'rock_paper_scissors',
    title: 'Rock Paper Scissors',
    emoji: '✌️',
    category: 'playful',
    description: 'Classic showdown with instant cute reactions',
    winEmotion: 'POUTING',
    loseEmotion: 'LAUGHING',
  },
  {
    id: 'compliment_battle',
    title: 'Compliment Battle',
    emoji: '🌹',
    category: 'cozy',
    description: 'Trade wholesome compliments — try making FAIZA blush!',
    winEmotion: 'BLUSHING',
    loseEmotion: 'SHY',
  },
  {
    id: 'story_building',
    title: 'Story Building',
    emoji: '📖',
    category: 'cozy',
    description: 'Add your twist to build a cute mini-story line by line',
    winEmotion: 'DREAMY',
    loseEmotion: 'CURIOUS',
  },
  {
    id: 'memory_challenge',
    title: 'Memory Challenge',
    emoji: '🧠',
    category: 'brain',
    description: 'Remember & repeat the flashing emoji sequence',
    winEmotion: 'PROUD',
    loseEmotion: 'GIGGLING',
  },
  {
    id: 'cute_challenge',
    title: 'Cute Challenge',
    emoji: '🎀',
    category: 'playful',
    description: 'Adorable positivity & micro-mood mini-challenges',
    winEmotion: 'JOYFUL',
    loseEmotion: 'PLAYFUL',
  },
  {
    id: 'rapid_fire',
    title: 'Rapid Fire Questions',
    emoji: '🔥',
    category: 'challenge',
    description: 'Quick-answer personality picks in seconds',
    winEmotion: 'EXCITED',
    loseEmotion: 'TEASING',
  },
  {
    id: 'guess_my_answer',
    title: 'Guess My Answer',
    emoji: '💭',
    category: 'cozy',
    description: 'Guess FAIZA’s cozy preference right now',
    winEmotion: 'SHY',
    loseEmotion: 'GIGGLING',
  },
  {
    id: 'daily_challenge',
    title: 'Daily Challenge',
    emoji: '🌟',
    category: 'challenge',
    description: 'Special date-seeded daily challenge (Asia/Dhaka)',
    winEmotion: 'CELEBRATING',
    loseEmotion: 'MOTIVATED',
  },
];

export const GUESS_NUMBER_MAX: Record<MiniGameDifficulty, number> = {
  easy: 25,
  medium: 50,
  hard: 100,
};

export const MEMORY_SEQ_LENGTH: Record<MiniGameDifficulty, number> = {
  easy: 3,
  medium: 4,
  hard: 5,
};

const TRUTHS: MiniGameRoundPrompt[] = [
  {
    prompt: 'TRUTH: আজকে কোন ছোট্ট জিনিসটা তোমাকে একটু হাসিয়েছে? 😊',
    options: ['Answered honestly!', 'Skip & blush'],
    answerIndex: 0,
    reactionWin: 'Aww এত মিষ্টি! শুনে আমারও মন ভালো হয়ে গেলো 🥰',
    reactionLose: 'এইযে লজ্জা পেলে? 🙈 আচ্ছা ঠিক আছে, পরেরটা বলবে!',
    emotionOnWin: 'JOYFUL',
    emotionOnLose: 'TEASING',
  },
  {
    prompt: 'TRUTH: রাত ২টায় সবচেয়ে বেশি কোন খাবার খেতে মন চায়? 🍜',
    options: ['Noodles / Biryani', 'Ice cream / Sweet', 'Cha & Biscuits'],
    answerIndex: 0,
    reactionWin: 'হাহাহা আমারও পছন্দের! একদম tasty choice! 😋',
    reactionLose: 'দারুণ পছন্দ! 🤭',
    emotionOnWin: 'LAUGHING',
    emotionOnLose: 'HAPPY',
  },
  {
    prompt: 'DARE (Safe): এখনই একটা গভীর শ্বাস নিয়ে ১ গ্লাস পানি খাও আর "Done!" চাপো 💧',
    options: ['Done! Drank water', 'Will do in 1 min'],
    answerIndex: 0,
    reactionWin: 'ভালো বাচ্চা! Proud of you 🥹💗',
    reactionLose: 'এইযে Mr. Lazy! জলদি খেয়ে নিও কিন্তু! 😤💕',
    emotionOnWin: 'PROUD',
    emotionOnLose: 'PLAYFUL_SCOLDING',
  },
];

const EMOJI_PUZZLES: MiniGameRoundPrompt[] = [
  {
    prompt: 'Guess the combo: 🌧️ + ☕ + 🎶',
    options: ['Rainy coffee vibe', 'Hot desert walk', 'Soccer match'],
    answerIndex: 0,
    reactionWin: 'একদম সঠিক! সবচেয়ে cozy vibe এটা! 🌧️☕',
    reactionLose: 'উহু, ওটা Rainy coffee vibe ছিল! 🤭',
    emotionOnWin: 'DREAMY',
    emotionOnLose: 'GIGGLING',
  },
  {
    prompt: 'Guess the combo: 🌹 + 🎁 + 😊',
    options: ['Sweet surprise', 'Math homework', 'Traffic jam'],
    answerIndex: 0,
    reactionWin: 'হ্যাঁ!! Sweet surprise! 🌹😳',
    reactionLose: 'নাহ! এটা Sweet surprise ছিল গো! 😜',
    emotionOnWin: 'BLUSHING',
    emotionOnLose: 'TEASING',
  },
  {
    prompt: 'Guess the combo: 📚 + ⏰ + 😴',
    options: ['Late-night studying', 'Beach picnic', 'Cooking pasta'],
    answerIndex: 0,
    reactionWin: 'হাহা একদম! ঠিক আমার রাতের mood! 😴📚',
    reactionLose: 'Late-night studying ছিল এটা! একটু বিশ্রাম নিও।',
    emotionOnWin: 'LAUGHING',
    emotionOnLose: 'SLEEPY',
  },
];

const RIDDLES: MiniGameRoundPrompt[] = [
  {
    prompt: 'রাত যত বাড়ে আমি তত উজ্জ্বল হই, আকাশে থাকি কিন্তু দিনের বেলা লুকাই — আমি কে? ✨',
    options: ['তারা / চাঁদ (Stars/Moon)', 'সূর্য (Sun)', 'মেঘ (Cloud)'],
    answerIndex: 0,
    reactionWin: 'বাহ! এত তাড়াতাড়ি ধরে ফেললে! 🌟🥹',
    reactionLose: 'আরেহ ওটা তারা/চাঁদ ছিল! 😄',
    emotionOnWin: 'PROUD',
    emotionOnLose: 'GIGGLING',
  },
  {
    prompt: 'What has keys that open no locks? 🎹',
    options: ['A piano / keyboard', 'A treasure box', 'A school bag'],
    answerIndex: 0,
    reactionWin: 'Smart cookie! একদম ঠিক! 🎉',
    reactionLose: 'Hehe a piano or keyboard! 🤭',
    emotionOnWin: 'EXCITED',
    emotionOnLose: 'TEASING',
  },
  {
    prompt: 'যত বেশি খাও, আমি তত ছোট হই না বরং আরও মিষ্টি হই — বলো কোন জিনিস সবার পছন্দ (hint: emoji 🫂)?',
    options: ['হাসি ও ভালোবাসা', 'ঝাল মুড়ি', 'পাথর'],
    answerIndex: 0,
    reactionWin: 'Awwwww 😳💗 একদম ঠিক বলেছো!',
    reactionLose: 'হাসি ও ভালোবাসা গো! তুমি খুব cute! 😊',
    emotionOnWin: 'BLUSHING',
    emotionOnLose: 'AFFECTIONATE',
  },
];

const QUIZZES: MiniGameRoundPrompt[] = [
  {
    prompt: 'Which timezone is Dhaka (Bangladesh)? 🌍',
    options: ['UTC+6', 'UTC+2', 'UTC+9'],
    answerIndex: 0,
    reactionWin: 'একদম correct! 🎉',
    reactionLose: 'Oops! Dhaka is UTC+6!',
    emotionOnWin: 'CELEBRATING',
    emotionOnLose: 'PLAYFUL',
  },
  {
    prompt: 'What is the national flower of Bangladesh? 🌸',
    options: ['Shapla (Water Lily)', 'Rose', 'Sunflower'],
    answerIndex: 0,
    reactionWin: 'Shapla! একদম ঠিক উত্তর! 🌸✨',
    reactionLose: 'It is Shapla (Water Lily)! 😊',
    emotionOnWin: 'PROUD',
    emotionOnLose: 'CURIOUS',
  },
  {
    prompt: 'How many minutes are in 2.5 hours? ⏱️',
    options: ['150 minutes', '120 minutes', '180 minutes'],
    answerIndex: 0,
    reactionWin: 'Math genius! ১৫০ মিনিট! 🔥',
    reactionLose: 'Close! ২.৫ ঘণ্টা = ১৫০ মিনিট!',
    emotionOnWin: 'EXCITED',
    emotionOnLose: 'TEASING',
  },
];

const WOULD_YOU_RATHER: MiniGameRoundPrompt[] = [
  {
    prompt: 'Would you rather...',
    options: ['Stargazing picnic at night 🌙', 'Rainy-day movie marathon 🍿'],
    answerIndex: 0,
    reactionWin: 'ওহহো! দারুণ romantic & cozy choice! 🌙✨',
    reactionLose: 'Yay! Same vibe!',
    emotionOnWin: 'DREAMY',
    emotionOnLose: 'HAPPY',
  },
  {
    prompt: 'Would you rather...',
    options: ['Unlimited Cha forever ☕', 'Unlimited Biryani forever 🍛'],
    answerIndex: 1,
    reactionWin: 'বিরিয়ানি!! তোমার টেস্ট একদম ১০/১০! 😂🍛',
    reactionLose: 'চা-প্রেমী! Respect! ☕😊',
    emotionOnWin: 'LAUGHING',
    emotionOnLose: 'HAPPY',
  },
];

const GUESS_MY_ANSWER: MiniGameRoundPrompt[] = [
  {
    prompt: 'FAIZA’s favorite mood to chat right now?',
    options: ['Cozy rose & sweet banter 🌹', 'Solving scary bugs 🐞', 'Sitting quietly in silence'],
    answerIndex: 0,
    reactionWin: 'হায়! তুমি আমাকে এত ভালো বুঝো! 😳💗',
    reactionLose: 'হিহি আমি তো cozy sweet banter পছন্দ করছিলাম! 🙈',
    emotionOnWin: 'BLUSHING',
    emotionOnLose: 'SHY',
  },
  {
    prompt: 'Pick the vibe I’d choose on a rainy evening:',
    options: ['Soft poetry & warm tea ☕', 'Climbing a mountain', 'Doing taxes'],
    answerIndex: 0,
    reactionWin: 'একদম সঠিক! আমার মনে যেন ঢুকে গেছো! 🥰',
    reactionLose: 'Soft poetry & warm tea গো! 🤭',
    emotionOnWin: 'AFFECTIONATE',
    emotionOnLose: 'GIGGLING',
  },
];

const RAPID_FIRE: MiniGameRoundPrompt[] = [
  {
    prompt: 'Coffee ☕ or Cha 🫖?',
    options: ['Cha 🫖', 'Coffee ☕'],
    answerIndex: 0,
    reactionWin: 'দ্রুত উত্তর! Nice vibe! 🔥',
    reactionLose: 'Nice pick!',
    emotionOnWin: 'EXCITED',
    emotionOnLose: 'HAPPY',
  },
  {
    prompt: 'Morning bird 🌅 or Night owl 🌙?',
    options: ['Night owl 🌙', 'Morning bird 🌅'],
    answerIndex: 0,
    reactionWin: 'Classic! একদম lightning reply! ⚡',
    reactionLose: 'Love that energy!',
    emotionOnWin: 'PLAYFUL',
    emotionOnLose: 'JOYFUL',
  },
  {
    prompt: 'Mountains 🏔️ or Ocean 🌊?',
    options: ['Mountains 🏔️', 'Ocean 🌊'],
    answerIndex: 0,
    reactionWin: 'Ohhh peaceful soul! 🥹',
    reactionLose: 'Lovely pick!',
    emotionOnWin: 'DREAMY',
    emotionOnLose: 'HAPPY',
  },
];

const CUTE_CHALLENGES: MiniGameRoundPrompt[] = [
  {
    prompt: 'Cute Challenge: Name 1 thing you like about yourself today! ✨',
    options: ['I smiled / tried hard today!', 'I stayed kind!'],
    answerIndex: 0,
    reactionWin: 'একদম দারুণ! নিজেকেও একটু ভালোবাসা দরকার 🥹💗',
    reactionLose: 'তুমি সত্যি মিষ্টি! 😊',
    emotionOnWin: 'PROUD',
    emotionOnLose: 'CARING',
  },
  {
    prompt: 'Cute Challenge: Pick a smile emoji to send back! 😊',
    options: ['😊🌸', '🥰🌹', '🤭✨'],
    answerIndex: 1,
    reactionWin: 'Awww লাল গোলাপ দেখে আমি blush করছি! 😳🌹',
    reactionLose: 'Aww cute smile! 💗',
    emotionOnWin: 'BLUSHING',
    emotionOnLose: 'JOYFUL',
  },
];

const COMPLIMENT_LINES: string[] = [
  'তোমার সাথে কথা বললে দিনটা একটু বেশিই হালকা আর সুন্দর লাগে! 🌹',
  'তুমি যখন মন দিয়ে কিছু করো, সেটা দেখতেই দারুণ লাগে! ✨',
  'আজকে তোমার energy বেশ মিষ্টি — এমনই থেকো! 😊',
  'তুমি কিন্তু একদম unique! কেউ তোমার মতো এত মজার না! 🤭',
];

const STORY_OPENERS: string[] = [
  'বৃষ্টির রাতে জানালার পাশে বসে একটা ছোট্ট নোট পাওয়া গেল...',
  'হঠাৎ একটা গোলাপি খামে লেখা এল: "আজকের রাতটা দারুণ হতে চলেছে..."',
  'চাঁদের আলোয় ছাদের উপর বসে এক কাপ চা আর একটা রহস্যময় তারা...',
];

const WORD_CHAIN_SEED = ['rose', 'smile', 'evening', 'garden', 'dream', 'magic', 'star'];
const MEMORY_EMOJIS = ['🌹', '💗', '🌙', '✨', '🦋', '🍓'];

export function getMiniGamePrompts(gameId: GirlfriendMiniGameId): MiniGameRoundPrompt[] {
  switch (gameId) {
    case 'truth_or_dare':
      return TRUTHS;
    case 'emoji_guess':
      return EMOJI_PUZZLES;
    case 'riddle_game':
      return RIDDLES;
    case 'quiz_battle':
      return QUIZZES;
    case 'would_you_rather':
      return WOULD_YOU_RATHER;
    case 'guess_my_answer':
      return GUESS_MY_ANSWER;
    case 'rapid_fire':
      return RAPID_FIRE;
    case 'cute_challenge':
      return CUTE_CHALLENGES;
    case 'daily_challenge': {
      const dateStr = getDhakaDateKey();
      const all = [...EMOJI_PUZZLES, ...RIDDLES, ...QUIZZES];
      let hash = 0;
      for (let i = 0; i < dateStr.length; i++) hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
      return [all[hash % all.length], all[(hash + 1) % all.length]];
    }
    default:
      return TRUTHS;
  }
}

export function getDhakaDateKey(now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    const shifted = new Date(now.getTime() + 6 * 3600_000);
    return shifted.toISOString().slice(0, 10);
  }
}

export function playRockPaperScissors(
  userPick: 'rock' | 'paper' | 'scissors',
  seedRandom = Math.random()
): {
  faizaPick: 'rock' | 'paper' | 'scissors';
  outcome: 'win' | 'lose' | 'draw';
  message: string;
  emotion: GirlfriendUltraEmotionId;
} {
  const choices: Array<'rock' | 'paper' | 'scissors'> = ['rock', 'paper', 'scissors'];
  const faizaPick = choices[Math.min(2, Math.floor(seedRandom * 3))];
  const beats: Record<string, string> = {
    rock: 'scissors',
    paper: 'rock',
    scissors: 'paper',
  };

  if (userPick === faizaPick) {
    return {
      faizaPick,
      outcome: 'draw',
      message: `Draw! দুজনেই ${faizaPick}! আরেকবার! 🤭`,
      emotion: 'GIGGLING',
    };
  }
  if (beats[userPick] === faizaPick) {
    return {
      faizaPick,
      outcome: 'win',
      message: `উহহ তুমি জিতে গেলে (${faizaPick})! 🥺 Rematch চাই!`,
      emotion: 'POUTING',
    };
  }
  return {
    faizaPick,
    outcome: 'lose',
    message: `ইয়েইই আমি জিতে গেছি (${faizaPick})! 😜🎉`,
    emotion: 'LAUGHING',
  };
}

export function checkWordChainMove(
  previousWord: string,
  userWord: string
): {
  valid: boolean;
  faizaReplyWord?: string;
  message: string;
  emotion: GirlfriendUltraEmotionId;
} {
  const prev = previousWord.trim().toLowerCase();
  const next = userWord.trim().toLowerCase().replace(/[^a-z]/g, '');
  const expectedChar = prev.charAt(prev.length - 1);

  if (!next || next.length < 2) {
    return {
      valid: false,
      message: `একটা পুরো শব্দ লেখো না গো! '${expectedChar.toUpperCase()}' দিয়ে শুরু 😤`,
      emotion: 'CUTE_ANGRY',
    };
  }
  if (expectedChar && next.charAt(0) !== expectedChar) {
    return {
      valid: false,
      message: `উহু! '${expectedChar.toUpperCase()}' দিয়ে শুরু করতে হবে! 🤭`,
      emotion: 'TEASING',
    };
  }

  const replyChar = next.charAt(next.length - 1);
  const bank: Record<string, string[]> = {
    a: ['angel', 'apple', 'aurora'],
    b: ['breeze', 'blossom', 'bright'],
    c: ['cloud', 'coffee', 'cute'],
    d: ['dream', 'daisy', 'dance'],
    e: ['echo', 'evening', 'ember'],
    f: ['flower', 'firefly', 'fairy'],
    g: ['glow', 'garden', 'giggle'],
    h: ['heart', 'harmony', 'honey'],
    i: ['ice', 'island', 'iris'],
    j: ['joy', 'jasmine', 'jewel'],
    k: ['kind', 'kitten', 'kite'],
    l: ['luna', 'lavender', 'laugh'],
    m: ['moon', 'melody', 'magic'],
    n: ['night', 'nebula', 'note'],
    o: ['ocean', 'orchid', 'orbit'],
    p: ['petal', 'peach', 'peace'],
    q: ['queen', 'quiet', 'quartz'],
    r: ['rose', 'rainbow', 'river'],
    s: ['star', 'sweet', 'spark'],
    t: ['tulip', 'tea', 'twilight'],
    u: ['umbrella', 'utopia', 'unit'],
    v: ['velvet', 'violet', 'voice'],
    w: ['warmth', 'wish', 'wonder'],
    x: ['xenon', 'xylem'],
    y: ['yellow', 'youth'],
    z: ['zephyr', 'zenith'],
  };
  const candidates = bank[replyChar] || ['rose'];
  const faizaReplyWord = candidates[next.length % candidates.length];
  return {
    valid: true,
    faizaReplyWord,
    message: `দারুণ "${next}"! আমার শব্দ: "${faizaReplyWord}" ✨`,
    emotion: 'HAPPY',
  };
}

export function getNextComplimentLine(round: number): {
  faizaCompliment: string;
  emotion: GirlfriendUltraEmotionId;
} {
  return {
    faizaCompliment: COMPLIMENT_LINES[round % COMPLIMENT_LINES.length],
    emotion: round % 2 === 0 ? 'BLUSHING' : 'SHY',
  };
}

export function getStoryOpener(round: number): string {
  return STORY_OPENERS[round % STORY_OPENERS.length];
}

export function getWordChainSeed(round: number): string {
  return WORD_CHAIN_SEED[round % WORD_CHAIN_SEED.length];
}

export function generateMemorySequence(difficulty: MiniGameDifficulty, seed = Math.random): string[] {
  const len = MEMORY_SEQ_LENGTH[difficulty];
  const out: string[] = [];
  for (let i = 0; i < len; i++) {
    out.push(MEMORY_EMOJIS[Math.floor(seed() * MEMORY_EMOJIS.length) % MEMORY_EMOJIS.length]);
  }
  return out;
}

export { MEMORY_EMOJIS };
