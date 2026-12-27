import { getDhakaTimeParts } from '../../utils/timeFormat.ts';
import type {
  AutoReplyLanguage,
  SafetyClassificationResult,
  SafetyRiskLevel,
  WorkingHoursConfig,
} from '../../types/autoReply.ts';

// Strictly blocked credentials, OTPs, banking alerts, API keys, card numbers
const BLOCKED_SECURITY_PATTERNS: Array<{ category: string; pattern: RegExp; reason: string }> = [
  {
    category: 'otp_or_verification',
    pattern: /\b(otp|verification\s+code|one[- ]time\s+(password|code|pin)|security\s+code|login\s+code|2fa|auth(entication)?\s+code)\b/i,
    reason: 'OTP or account verification code detected.',
  },
  {
    category: 'otp_bangla',
    pattern: /(ওটিপি|ভেরিফিকেশন\s*কোড|গোপন\s*কোড|পিন\s*কোড|পিন\s*নম্বর)/,
    reason: 'Bangla OTP or verification code detected.',
  },
  {
    category: 'password_or_credential',
    pattern: /\b(password|passcode|pin|cvv|secret\s+key|recovery\s+code|seed\s+phrase|private\s+key)\b/i,
    reason: 'Password, PIN, CVV, or credential detected.',
  },
  {
    category: 'password_bangla',
    pattern: /(পাসওয়ার্ড|পাসওয়ার্ড)/,
    reason: 'Bangla password reference detected.',
  },
  {
    category: 'bank_or_mfs_alert',
    pattern: /\bbank\s+(alert|otp|login|transaction)\b|\b(bkash|nagad|rocket|upay|dbbl|upi)\b.{0,28}\b(pin|otp|code|password|transaction)\b/i,
    reason: 'Banking or mobile financial service alert detected.',
  },
  {
    category: 'mfs_bangla',
    pattern: /(বিকাশ|নগদ|রকেট)/,
    reason: 'Bangla mobile financial service reference detected.',
  },
  {
    category: 'card_number',
    pattern: /\bcard\s+(number|no|ending)\b|\b(?:\d[ -]?){13,19}\b/i,
    reason: 'Payment card number pattern detected.',
  },
  {
    category: 'api_key_or_token',
    pattern: /bearer\s+[a-z0-9._\-]{16,}|\b(AIza[0-9A-Za-z_\-]{20,}|sk-[0-9A-Za-z_\-]{16,}|gsk_[0-9A-Za-z_\-]{16,}|xai-[0-9A-Za-z_\-]{16,})\b/i,
    reason: 'API key or bearer token detected.',
  },
  {
    category: 'do_not_share_code',
    pattern: /\bdo not share\b.{0,24}\bcode\b/i,
    reason: 'Sensitive security warning message detected.',
  },
];

// High-risk messages: require manual approval even if auto-send mode is active
const HIGH_RISK_PATTERNS: Array<{ category: string; pattern: RegExp; reason: string }> = [
  {
    category: 'payment_request',
    pattern: /\b(send\s+(me\s+)?money|transfer\s+(\d+|money|funds|cash|amount)|pay\s+(me|now|today|asap)|wire\s+transfer|invoice\s+due|payment\s+(request|required|urgent|link)|cash\s*out|refund\s+account)\b/i,
    reason: 'Payment or money transfer request requires manual review.',
  },
  {
    category: 'payment_request_bangla',
    pattern: /(টাকা\s*পাঠাও|টাকা\s*পাঠান|টাকা\s*লাগবে|পেমেন্ট\s*করো|পেমেন্ট\s*করুন|সেন্ড\s*মানি|taka\s*pathao|taka\s*pathan|taka\s*lagbe)/i,
    reason: 'Bangla/Banglish payment request requires manual review.',
  },
  {
    category: 'legal_commitment',
    pattern: /\b(contract|agreement|legal\s+(notice|action|document)|court|lawsuit|sign\s+the\s+document|terms\s+and\s+conditions|binding\s+agreement|agree\s+to\s+pay|authorization\s+letter|affidavit|deed)\b/i,
    reason: 'Legal commitment or formal contract reference requires manual review.',
  },
  {
    category: 'legal_bangla',
    pattern: /(আইনি|চুক্তি|চুক্তিপত্র|মামলা|আদালত|সাক্ষর\s*করুন|স্বাক্ষর\s*করুন)/,
    reason: 'Bangla legal commitment reference requires manual review.',
  },
  {
    category: 'sensitive_pii',
    pattern: /\b(nid|national\s+id|passport(\s+number|\s+no)?|ssn|social\s+security|driving\s+licen[cs]e|birth\s+certificate|tin\s+certificate|tax\s+id|bank\s+account\s+(number|no))\b/i,
    reason: 'Sensitive personal identity information (NID, passport, SSN, bank account) requires manual review.',
  },
  {
    category: 'sensitive_pii_bangla',
    pattern: /(জাতীয়\s*পরিচয়পত্র|জাতীয়\s*পরিচয়পত্র|পাসপোর্ট|জন্ম\s*নিবন্ধন|ব্যাংক\s*একাউন্ট)/,
    reason: 'Bangla personal identity document request requires manual review.',
  },
];

// Caution patterns: flag for awareness / spam filtering
const CAUTION_PATTERNS: Array<{ category: string; pattern: RegExp; reason: string }> = [
  {
    category: 'spam_or_phishing',
    pattern: /\b(claim|won|winner|lottery|prize|jackpot)\b|\b(urgent|immediately).{0,24}\b(account|suspended|verify|bank|transfer)\b|\b(crypto|bitcoin|usdt|forex).{0,24}\b(guaranteed|double|profit|airdrop)\b|https?:\/\/(bit\.ly|tinyurl\.com|shorturl\.)/i,
    reason: 'Potential spam, lottery, or shortened phishing link detected.',
  },
  {
    category: 'urgent_request',
    pattern: /\b(emergency|hospital|accident|police|urgent\s+help)\b|(জরুরি|হাসপাতাল|দুর্ঘটনা|পুলিশ)/i,
    reason: 'Urgent or emergency context detected — manual review recommended.',
  },
];

const BANGLISH_HINTS = [
  'ami', 'tumi', 'apni', 'tui', 'kemon', 'acho', 'achen', 'achi', 'ki', 'koro', 'korcho',
  'korben', 'kothay', 'kobe', 'keno', 'valo', 'bhalo', 'kharap', 'thik', 'ache', 'nai',
  'hobe', 'hoy', 'hoye', 'pore', 'ekhon', 'ajke', 'kal', 'kalke', 'taka', 'bhai', 'vai',
  'apu', 'dost', 'bondhu', 'bari', 'khobor', 'bujhsi', 'bujhte', 'parchi', 'parbo', 'na',
  'lagbe', 'pathao', 'pathan', 'bolo', 'bolen', 'jabo', 'ashbo', 'dichi', 'dibo', 'korbo',
  'eito', 'ektu', 'onekkhon', 'dhonnobad', 'assalamu', 'alaikum', 'salam', 'kam', 'khabo',
  'kheyecho', 'kheyechen', 'khaw', 'ghumabo', 'ghum', 'shuvo', 'shondhya', 'shokal',
];

const BANGLISH_SET = new Set(BANGLISH_HINTS);

/**
 * Deterministic Bangla / Banglish / English detector for incoming chat messages.
 * Runs locally without wasting an AI API call.
 */
export function detectMessageLanguage(
  text: string,
  fallback: AutoReplyLanguage = 'banglish'
): AutoReplyLanguage {
  const clean = String(text || '').trim();
  if (!clean) return fallback;

  // Check Bengali Unicode script (U+0980..U+09FF)
  const banglaChars = (clean.match(/[\u0980-\u09FF]/g) || []).length;
  const latinChars = (clean.match(/[A-Za-z]/g) || []).length;
  if (banglaChars >= 2 && banglaChars >= latinChars * 0.4) {
    return 'bangla';
  }
  if (banglaChars >= 1 && latinChars === 0) {
    return 'bangla';
  }

  // Tokenize Latin words and check Banglish lexicon
  const tokens = clean
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return fallback;

  let banglishHits = 0;
  for (const token of tokens) {
    if (BANGLISH_SET.has(token)) banglishHits += 1;
  }

  if (banglishHits >= 2 || (tokens.length <= 4 && banglishHits >= 1)) {
    return 'banglish';
  }
  if (latinChars >= 2) {
    return 'english';
  }
  return fallback;
}

/**
 * Structured risk classifier for Module 4 Smart Safety System.
 * Never auto-replies to blocked credentials/OTPs and forces manual approval
 * for payment requests, legal commitments, and sensitive personal identity info.
 */
export function classifyMessageSafety(sender: string, text: string): SafetyClassificationResult {
  const combined = `${String(sender || '')}\n${String(text || '')}`.trim();
  if (!combined) {
    return {
      level: 'safe',
      categories: [],
      reasons: [],
      requiresApproval: false,
      hardBlock: false,
    };
  }

  const categories: string[] = [];
  const reasons: string[] = [];
  let level: SafetyRiskLevel = 'safe';

  for (const rule of BLOCKED_SECURITY_PATTERNS) {
    if (rule.pattern.test(combined)) {
      categories.push(rule.category);
      reasons.push(rule.reason);
      level = 'blocked';
    }
  }

  for (const rule of HIGH_RISK_PATTERNS) {
    if (rule.pattern.test(combined)) {
      categories.push(rule.category);
      reasons.push(rule.reason);
      if (level !== 'blocked') level = 'high_risk';
    }
  }

  for (const rule of CAUTION_PATTERNS) {
    if (rule.pattern.test(combined)) {
      categories.push(rule.category);
      reasons.push(rule.reason);
      if (level === 'safe') level = 'caution';
    }
  }

  return {
    level,
    categories: Array.from(new Set(categories)),
    reasons: Array.from(new Set(reasons)),
    requiresApproval: level === 'high_risk' || level === 'caution',
    hardBlock: level === 'blocked',
  };
}

/**
 * Appends the user's configured signature safely and idempotently.
 */
export function applyReplySignature(
  replyText: string,
  signatureEnabled: boolean,
  signatureText: string
): string {
  const body = String(replyText || '').trim();
  if (!body || !signatureEnabled) return body;
  const sig = String(signatureText || '').trim().slice(0, 80);
  if (!sig) return body;
  if (body.includes(sig)) return body;
  return `${body}\n\n${sig}`;
}

/**
 * Evaluates separate quiet hours schedule in UTC+6 (Asia/Dhaka).
 * Returns true if current time is INSIDE quiet hours (meaning suppress auto-replies).
 */
export function isWithinQuietHours(
  quietHours: WorkingHoursConfig | undefined,
  nowDate: Date = new Date()
): boolean {
  if (!quietHours || !quietHours.enabled) return false;
  const dhaka = getDhakaTimeParts(nowDate);
  if (Array.isArray(quietHours.days) && quietHours.days.length > 0 && !quietHours.days.includes(dhaka.weekday)) {
    return false;
  }
  const nowMinutes = dhaka.hour * 60 + dhaka.minute;
  const startMinutes = quietHours.startHour * 60 + quietHours.startMinute;
  const endMinutes = quietHours.endHour * 60 + quietHours.endMinute;
  if (startMinutes <= endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
  }
  // Overnight quiet window (e.g. 23:00 -> 07:00 UTC+6)
  return nowMinutes >= startMinutes || nowMinutes <= endMinutes;
}

/**
 * Produces a lightweight normalized fingerprint for duplicate reply prevention.
 */
export function buildMessageFingerprint(packageName: string, sender: string, text: string): string {
  const p = String(packageName || '').trim().toLowerCase();
  const s = String(sender || '').trim().toLowerCase();
  const t = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, 140);
  return `${p}|${s}|${t}`;
}
