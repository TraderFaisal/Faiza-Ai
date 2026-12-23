const LEADING_WAKE_RE = /^(?:hey\s+|hi\s+|ok(?:ay)?\s+)?(?:faiza|ফাইজা)[,\s:]+/i;

const TRAILING_FILLER_RE =
  /[\s.!?,]+(?:please|pls|for me|right now|now|in detail|deeply|thoroughly|করে দাও|দাও|করো|করে বলো)?$/i;

const RESEARCH_PATTERNS: RegExp[] = [
  /^(?:research|deep\s+research|investigate|look\s+up|find\s+out\s+about|analyze\s+topic|gather\s+intel\s+on|open\s+research(?:\s+window)?\s+(?:on|for|about))\s+(?:about\s+|on\s+|for\s+)?(.+)$/i,
  /^tell\s+me\s+(?:everything\s+)?about\s+(.+)$/i,
  /^give\s+me\s+(?:a\s+)?(?:research|report|dossier|briefing)\s+(?:on|about|for)\s+(.+)$/i,
  /^(.+?)\s+(?:নিয়ে|নিয়ে|সম্পর্কে)\s+(?:রিসার্চ|গবেষণা|বিস্তারিত\s+বলো|বলো|জানাও)/i,
  /^(.+?)\s+(?:niye|somporke|shomporke)\s+(?:research|details|bolo|janao)/i,
];

const IGNORE_TOPICS = new Set([
  'me',
  'yourself',
  'you',
  'it',
  'this',
  'that',
  'my day',
  'my mood',
  'my life',
  'a joke',
  'something',
]);

export function parseResearchCommand(rawInput: string): string | null {
  const original = (rawInput || '').trim();
  if (!original || original.length > 260) return null;
  if (original.includes('\n')) return null;

  const withoutWake = original.replace(LEADING_WAKE_RE, '').trim();
  if (!withoutWake) return null;

  // Exclude device/youtube automation commands cleanly
  if (/\b(?:youtube|whatsapp|play\s+video|open\s+app|call\s+|send\s+message|sms)\b/i.test(withoutWake)) {
    return null;
  }

  for (const pattern of RESEARCH_PATTERNS) {
    const match = withoutWake.match(pattern);
    if (!match || !match[1]) continue;

    let topic = match[1].trim();
    topic = topic.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
    topic = topic.replace(TRAILING_FILLER_RE, '').trim();
    topic = topic.replace(/[.!?]+$/g, '').trim();

    if (topic.length < 2 || topic.length > 100) return null;
    if (IGNORE_TOPICS.has(topic.toLowerCase())) return null;

    // Avoid hijacking conversational "tell me about how to fix my..."
    if (/^(?:how\s+to|why\s+i|if\s+i|when\s+i|my\s+feeling)/i.test(topic)) {
      return null;
    }

    return topic;
  }

  return null;
}
