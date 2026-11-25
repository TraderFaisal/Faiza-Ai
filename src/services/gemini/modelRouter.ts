import type { RoutingMode, RoutingTier } from '../../types/faiza.ts';

export interface ModelRouteDecision {
  tier: RoutingTier;
  model: string;
  thinkingLevel: 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';
  autoSearch: boolean;
}

const SHORT_CASUAL_REGEX =
  /^(hi|hey|hello|hii+|hola|yo|ok|okay|hmm+|hm+|accha|acha|thik ache|thk ache|bujhlam|bujhsi|jani na|janina|bye|goodnight|good night|good morning|thanks|thank you|tnx|ty|nice|cool|bad dao|accha bad dao|হুম+|আচ্ছা|ঠিক আছে|জানি না|বাদ দাও|আচ্ছা বাদ দাও|ধন্যবাদ|হ্যালো|হাই|কেমন আছো|কেমন আছেন)[\s!?.।]*$/i;

const DEEP_REASONING_REGEX =
  /\b(architect|architecture|algorithm|debug|refactor|root cause|trade-?off|compare in detail|step[- ]by[- ]step|research|analyze|analysis|design system|database schema|optimize performance|security audit|mathematical proof|derive|complex|why does this fail)\b/i;

const SMART_TASK_REGEX =
  /\b(code|typescript|javascript|python|react|sql|api|build|create|write|plan|schedule|summarize|summary|explain|translate|compare|draft|email|essay|task|reminder|note|weather|time|calculate|convert|search|webpage|url|youtube|music|song|video|play|pause|stop|resume|repeat|next|previous|volume|open|নোট|রিমাইন্ডার|গান|ভিডিও|চালাও|বাজাও|খোলো|খুলে দাও|বন্ধ করো|কমাও|বাড়াও|লিখে দাও|সাজিয়ে দাও|প্ল্যান|ব্যাখ্যা|কোড)\b/i;

const ACTION_INTENT_REGEX =
  /\b(youtube|play|pause|stop\s+(the\s+)?(music|song|video|media|audio)|resume|next\s+(song|track|video)|previous\s+(song|track|video)|repeat|volume|open\s+https?:\/\/|open\s+youtube|search\s+youtube|create\s+note|save\s+note|search\s+note|set\s+reminder|calculator)\b|ইউটিউব|গান|ভিডিও|চালাও|বাজাও|খোলো|খুলে দাও|বন্ধ করো|কমাও|বাড়াও|রিমাইন্ডার|নোট/i;

const EXPLICIT_SEARCH_REGEX =
  /\b(latest news|current price|stock price|exchange rate|weather forecast|search the web|search web|search online|google search|who won|release date|official website|official docs|breaking news|live score|2025|2026|আজকের খবর|লেটেস্ট)\b/i;

const NON_SEARCH_PERSONAL_REGEX =
  /\b(amar task|my tasks|my notes|my reminders|feel|feeling|sad|tired|birakt|বিরক্ত|মন খারাপ|কেমন আছো|বাদ দাও)\b/i;

export function shouldAutoEnableSearch(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 8) return false;
  if (SHORT_CASUAL_REGEX.test(trimmed)) return false;
  if (ACTION_INTENT_REGEX.test(trimmed) && !EXPLICIT_SEARCH_REGEX.test(trimmed)) {
    return false;
  }
  if (NON_SEARCH_PERSONAL_REGEX.test(trimmed) && !EXPLICIT_SEARCH_REGEX.test(trimmed)) {
    return false;
  }
  if (EXPLICIT_SEARCH_REGEX.test(trimmed)) return true;

  // Catch explicit factual comparison / live lookup questions without firing on emotional phrases like "you're the best"
  return /\b(compare\s+.+\s+(and|vs)|vs\.?|price of|who is the current|what happened today|latest version of)\b/i.test(
    trimmed
  );
}

export function selectModelRoute(params: {
  prompt: string;
  hasAttachments: boolean;
  userRoutingMode?: RoutingMode | string | null;
  userModel?: string | null;
  userThinkingLevel?: string | null;
  useWebSearch?: boolean;
  isVoiceOrCallMode?: boolean;
}): ModelRouteDecision {
  const prompt = params.prompt.trim();
  const autoSearch = Boolean(params.useWebSearch) || shouldAutoEnableSearch(prompt);
  const mode = (params.userRoutingMode || 'auto').toLowerCase() as RoutingMode;
  const isActionIntent = ACTION_INTENT_REGEX.test(prompt);

  if (mode === 'fast' && !isActionIntent) {
    return {
      tier: 'FAST',
      model: 'gemini-3.1-flash-lite',
      thinkingLevel: 'MINIMAL',
      autoSearch,
    };
  }

  if (mode === 'deep') {
    return {
      tier: 'DEEP',
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'HIGH',
      autoSearch,
    };
  }

  if (mode === 'smart') {
    const level =
      params.userThinkingLevel === 'HIGH'
        ? 'MEDIUM'
        : params.userThinkingLevel === 'MEDIUM'
          ? 'MEDIUM'
          : 'LOW';
    return {
      tier: 'SMART',
      model: 'gemini-4-hydrogen',
      thinkingLevel: level,
      autoSearch,
    };
  }

  // AUTO INTELLIGENT ROUTER
  if (!params.hasAttachments && !autoSearch && !isActionIntent && SHORT_CASUAL_REGEX.test(prompt)) {
    return {
      tier: 'FAST',
      model: 'gemini-3.1-flash-lite',
      thinkingLevel: 'MINIMAL',
      autoSearch: false,
    };
  }

  if (
    DEEP_REASONING_REGEX.test(prompt) ||
    (params.hasAttachments && prompt.length > 180) ||
    prompt.length > 520
  ) {
    return {
      tier: 'DEEP',
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'HIGH',
      autoSearch,
    };
  }

  if (
    params.hasAttachments ||
    autoSearch ||
    isActionIntent ||
    SMART_TASK_REGEX.test(prompt) ||
    prompt.length > 120
  ) {
    return {
      tier: 'SMART',
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'LOW',
      autoSearch,
    };
  }

  // Quick conversational queries & voice back-and-forth default to ultra-low latency FAST route
  return {
    tier: 'FAST',
    model: 'gemini-3.1-flash-lite',
    thinkingLevel: 'MINIMAL',
    autoSearch: false,
  };
}
