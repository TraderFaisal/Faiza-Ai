import {
  applyReplySignature,
  buildMessageFingerprint,
  classifyMessageSafety,
  detectMessageLanguage,
  isWithinQuietHours,
} from '../autoReply/languageAndSafety.ts';
import type { AutoReplyLanguage } from '../../types/autoReply.ts';
import type {
  NotificationAiAnalysis,
  NotificationCategory,
  NotificationInboxFilter,
  NotificationIntelligenceSettings,
  NotificationPriority,
  NotificationRecord,
  NotificationRule,
  NotificationRuleActionType,
  NotificationStats,
  NotificationSummary,
  NotificationSummaryWindow,
  NotificationVoiceCommandResult,
} from '../../types/notificationIntelligence.ts';
import { MESSAGE_APP_IDS, SOCIAL_APP_IDS } from '../../types/notificationIntelligence.ts';

const PROMOTIONAL_PATTERN =
  /\b(sale|discount|%\s*off|promo|coupon|voucher|offer|deal|flash\s+sale|subscribe|unsubscribe|newsletter|limited\s+time|cashback|free\s+delivery|buy\s+now)\b|(ডিসকাউন্ট|অফার|ছাড়|ছাড়|কুপন|ভাউচার|কিনুন)/i;

const BUSINESS_PATTERN =
  /\b(invoice|client|meeting|deadline|proposal|quotation|project|deliverable|zoom|google\s+meet|teams|office|manager|ceo|hr|interview|schedule|report|review|sprint|deployment|shipment|order\s+#|customer|support\s+ticket)\b|(মিটিং|প্রজেক্ট|অফিস|ক্লায়েন্ট|ক্লায়েন্ট|ইনভয়েস|অর্ডার|ডেলিভারি|রিপোর্ট)/i;

const FINANCIAL_PATTERN =
  /\b(debited|credited|balance|transaction|bank|bkash|nagad|rocket|upay|dbbl|brac|city\s+bank|card\s+ending|payment\s+received|payment\s+sent|salary|deposit|withdraw|atm|transfer|bdt|tk\.|usd|\$\d+|refund)\b|(বিকাশ|নগদ|রকেট|ব্যাংক|লেনদেন|ব্যালেন্স|বেতন|জমা|টাকা)/i;

const PERSONAL_PATTERN =
  /\b(hey|hi|hello|bhai|vai|apu|bro|sis|mom|dad|ma|baba|home|dinner|lunch|coffee|call\s+me|miss\s+you|where\s+are\s+you|free\s+today|kemon\s+acho|kothay|khaiso|bashay|bari|asho)\b|(কেমন\s*আছো|কোথায়|কোথায়|বাসায়|বাসায়|কল\s*দাও|ভাই|আপু|আম্মু|আব্বু|খবর)/i;

const URGENT_PATTERN =
  /\b(urgent|asap|emergency|immediately|right\s+now|hospital|accident|ambulance|police|server\s+down|outage|critical|fire|help\s+me|deadline\s+in)\b|(জরুরি|এখনই|তাড়াতাড়ি|তাড়াতাড়ি|হাসপাতাল|দুর্ঘটনা|সাহায্য)/i;

const SPAM_PATTERN =
  /\b(lottery|jackpot|won\s+a\s+prize|claim\s+now|crypto\s+airdrop|guaranteed\s+profit|double\s+your\s+money|click\s+here\s+immediately|account\s+will\s+be\s+suspended)\b|https?:\/\/(bit\.ly|tinyurl\.com|shorturl\.)/i;

const SECURITY_PATTERN =
  /\b(otp|verification\s+code|one[- ]time\s+(password|code|pin)|security\s+code|2fa|login\s+alert|new\s+sign[- ]?in|password\s+reset|authenticator|verify\s+your\s+account)\b|(ওটিপি|ভেরিফিকেশন\s*কোড|পাসওয়ার্ড|পাসওয়ার্ড|লগইন\s*অ্যালার্ট|সিকিউরিটি\s*কোড)/i;

export interface MaskResult {
  maskedText: string;
  wasMasked: boolean;
  categories: string[];
}

/**
 * Redacts OTP codes, card numbers, PINs, passwords, API keys, and sensitive banking numbers
 * before displaying, persisting, speaking aloud, or sending to any AI model.
 */
export function maskSensitiveContent(rawText: string, enabled = true): MaskResult {
  const input = String(rawText || '');
  if (!enabled || !input) {
    return { maskedText: input, wasMasked: false, categories: [] };
  }

  let out = input;
  const categories = new Set<string>();

  // API keys / bearer tokens
  out = out.replace(
    /\b(AIza[0-9A-Za-z_\-]{18,}|sk-[0-9A-Za-z_\-]{12,}|gsk_[0-9A-Za-z_\-]{12,}|xai-[0-9A-Za-z_\-]{12,}|Bearer\s+[A-Za-z0-9._\-]{16,})/gi,
    () => {
      categories.add('api_token');
      return '[REDACTED TOKEN]';
    }
  );

  // Payment card patterns (13-19 digits with optional spaces/hyphens)
  out = out.replace(/\b\d(?:[ -]?\d){12,18}\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19) {
      categories.add('card_number');
      return `•••• •••• •••• ${digits.slice(-4)}`;
    }
    return match;
  });

  // OTP / PIN / verification codes (4-8 digits near OTP/code/PIN keywords)
  out = out.replace(
    /((?:otp|code|pin|cvv|passcode|password|কোড|ওটিপি|পিন)[^\d]{0,18})(\d{4,8})\b/gi,
    (_m, prefix: string) => {
      categories.add('otp_or_pin');
      return `${prefix}••••••`;
    }
  );

  // Inline "123456 is your verification code"
  out = out.replace(
    /\b(\d{4,8})(\s+is\s+your\s+(?:otp|verification|security|login|one[- ]time)\b)/gi,
    (_m, _digits: string, suffix: string) => {
      categories.add('otp_or_pin');
      return `••••••${suffix}`;
    }
  );

  // Bank account / TrxID references
  out = out.replace(
    /((?:a\/c|account(?:\s+no|\s+number)?|trxid|txn\s*id)[:\s#\-]*)([A-Za-z0-9]{6,20})/gi,
    (_m, prefix: string, value: string) => {
      categories.add('account_ref');
      return `${prefix}••••${value.slice(-3)}`;
    }
  );

  // Password value assignments
  out = out.replace(
    /((?:password|passcode|পাসওয়ার্ড|পাসওয়ার্ড)\s*(?:is|:|=)\s*)(\S{4,})/gi,
    (_m, prefix: string) => {
      categories.add('password');
      return `${prefix}••••••••`;
    }
  );

  return {
    maskedText: out,
    wasMasked: categories.size > 0 && out !== input,
    categories: Array.from(categories),
  };
}

export interface LocalClassificationOutput {
  category: NotificationCategory;
  rawCategory: NotificationCategory;
  confidence: number;
  priority: NotificationPriority;
  safetyLevel: ReturnType<typeof classifyMessageSafety>['level'];
  analysis: NotificationAiAnalysis;
  language: AutoReplyLanguage;
  fingerprint: string;
}

/**
 * Deterministic, local-first notification classifier.
 * Runs BEFORE any LLM call to protect privacy, avoid unnecessary API spend,
 * and mark low-confidence items honestly as 'uncertain'.
 */
export function classifyNotificationLocally(
  input: {
    packageName: string;
    appId?: string;
    appName: string;
    sender: string;
    title?: string;
    messageText: string;
    isGroup?: boolean;
    isSilent?: boolean;
  },
  options?: {
    confidenceThreshold?: number;
    existingFingerprints?: Set<string>;
    fallbackLanguage?: AutoReplyLanguage;
  }
): LocalClassificationOutput {
  const threshold = options?.confidenceThreshold ?? 0.65;
  const sender = String(input.sender || input.title || 'Unknown').trim();
  const text = String(input.messageText || '').trim();
  const combined = `${input.appName}\n${sender}\n${input.title || ''}\n${text}`;
  const safety = classifyMessageSafety(sender, text);
  const language = detectMessageLanguage(text, options?.fallbackLanguage || 'english');
  const fingerprint = buildMessageFingerprint(input.packageName, sender, text);
  const isDuplicate = Boolean(options?.existingFingerprints?.has(fingerprint));

  let rawCategory: NotificationCategory = 'normal';
  let confidence = 0.55;
  let urgencyScore = 30;
  let businessRelevance: NotificationAiAnalysis['businessRelevance'] = 'none';
  let actionRequired = false;
  let replyNecessary = false;
  let intent = 'Informational update';
  let tone = 'Neutral';
  let suggestedAction = 'No immediate action required.';

  if (SECURITY_PATTERN.test(combined) || safety.categories.some((c) => c.includes('otp') || c.includes('password') || c.includes('api_key'))) {
    rawCategory = 'security';
    confidence = 0.94;
    urgencyScore = 82;
    actionRequired = false;
    replyNecessary = false;
    intent = 'Authentication or security verification';
    tone = 'System alert';
    suggestedAction = 'Review privately. Auto-reply is strictly blocked.';
  } else if (FINANCIAL_PATTERN.test(combined) || safety.categories.some((c) => c.includes('bank') || c.includes('mfs') || c.includes('card') || c.includes('payment'))) {
    rawCategory = 'financial';
    confidence = 0.89;
    urgencyScore = 76;
    businessRelevance = 'medium';
    actionRequired = safety.level === 'high_risk';
    replyNecessary = false;
    intent = safety.level === 'high_risk' ? 'Payment or money transfer request' : 'Financial transaction or balance alert';
    tone = 'Formal / Transactional';
    suggestedAction = 'Verify transaction details manually. Auto-reply is blocked.';
  } else if (SPAM_PATTERN.test(combined) || safety.categories.includes('spam_or_phishing')) {
    rawCategory = 'spam_like';
    confidence = 0.86;
    urgencyScore = 10;
    actionRequired = false;
    replyNecessary = false;
    intent = 'Potential spam or phishing';
    tone = 'Suspicious';
    suggestedAction = 'Ignore and do not click suspicious links.';
  } else if (URGENT_PATTERN.test(combined)) {
    rawCategory = 'urgent';
    confidence = 0.88;
    urgencyScore = 95;
    actionRequired = true;
    replyNecessary = true;
    intent = 'Urgent request requiring immediate attention';
    tone = 'Urgent';
    suggestedAction = 'Open app or reply promptly after reviewing.';
  } else if (BUSINESS_PATTERN.test(combined)) {
    rawCategory = 'business';
    confidence = 0.82;
    urgencyScore = 68;
    businessRelevance = 'high';
    actionRequired = true;
    replyNecessary = MESSAGE_APP_IDS.has(input.appId || '') || text.includes('?');
    intent = 'Work or business communication';
    tone = 'Professional';
    suggestedAction = replyNecessary ? 'Draft a concise professional reply.' : 'Review schedule or task item.';
  } else if (PROMOTIONAL_PATTERN.test(combined)) {
    rawCategory = 'promotional';
    confidence = 0.84;
    urgencyScore = 12;
    actionRequired = false;
    replyNecessary = false;
    intent = 'Marketing or promotional offer';
    tone = 'Promotional';
    suggestedAction = 'Safe to mute or archive.';
  } else if (PERSONAL_PATTERN.test(combined) || (MESSAGE_APP_IDS.has(input.appId || '') && text.length > 0 && !input.isSilent)) {
    rawCategory = text.includes('?') ? 'important' : 'personal';
    confidence = PERSONAL_PATTERN.test(combined) ? 0.78 : 0.68;
    urgencyScore = text.includes('?') ? 62 : 45;
    actionRequired = text.includes('?');
    replyNecessary = !input.isGroup && MESSAGE_APP_IDS.has(input.appId || '');
    intent = text.includes('?') ? 'Personal question awaiting response' : 'Personal conversation';
    tone = 'Conversational';
    suggestedAction = replyNecessary ? 'Generate a contextual draft reply.' : 'Read when convenient.';
  } else if (input.isSilent) {
    rawCategory = 'normal';
    confidence = 0.7;
    urgencyScore = 15;
    intent = 'Silent background notification';
    tone = 'Quiet';
  } else {
    rawCategory = 'normal';
    confidence = 0.48;
    urgencyScore = 25;
    intent = 'Unclassified general notification';
    tone = 'Neutral';
    suggestedAction = 'Confidence is low; no automatic action taken.';
  }

  // Enforce confidence threshold: low confidence becomes 'uncertain' with zero auto-actions
  const finalCategory: NotificationCategory =
    confidence < threshold && rawCategory !== 'security' && rawCategory !== 'financial'
      ? 'uncertain'
      : rawCategory;

  let priority: NotificationPriority = 'normal';
  if (input.isSilent) priority = 'silent';
  else if (finalCategory === 'urgent' || finalCategory === 'security') priority = 'urgent';
  else if (finalCategory === 'important' || finalCategory === 'financial' || finalCategory === 'business') priority = 'high';
  else if (finalCategory === 'promotional' || finalCategory === 'spam_like') priority = 'low';

  const contextSummary = text
    ? `${sender} via ${input.appName}: ${text.slice(0, 110)}${text.length > 110 ? '…' : ''}`
    : `${input.appName} notification from ${sender}`;

  return {
    category: finalCategory,
    rawCategory,
    confidence: Math.round(confidence * 100) / 100,
    priority,
    safetyLevel: safety.level,
    language,
    fingerprint,
    analysis: {
      intent,
      contextSummary,
      tone,
      urgencyScore,
      businessRelevance,
      actionRequired: finalCategory === 'uncertain' ? false : actionRequired,
      suggestedAction:
        finalCategory === 'uncertain'
          ? 'Low confidence — awaiting user confirmation before any action.'
          : suggestedAction,
      replyNecessary:
        finalCategory === 'security' ||
        finalCategory === 'financial' ||
        finalCategory === 'spam_like' ||
        finalCategory === 'promotional' ||
        finalCategory === 'uncertain'
          ? false
          : replyNecessary,
      isDuplicate,
      sensitiveDetected: safety.level === 'blocked' || safety.level === 'high_risk',
      sensitiveCategories: safety.categories,
      analyzedBy: 'local_filter',
      analyzedAt: new Date().toISOString(),
    },
  };
}

/**
 * Checks whether a notification is strictly ineligible for automatic replies
 * (loop prevention, OTP/security, financial, expired, own messages, spam).
 */
export function checkReplyEligibility(
  record: Pick<
    NotificationRecord,
    'category' | 'safetyLevel' | 'sender' | 'messagePreview' | 'supportsRemoteInput' | 'replyStatus' | 'timestamp'
  >,
  options?: { isAutoSend?: boolean; attributionText?: string; maxAgeMinutes?: number }
): { allowed: boolean; reason: string; blockedStatus?: 'unsupported' | 'expired' | 'failed' } {
  if (record.category === 'security' || record.safetyLevel === 'blocked') {
    return {
      allowed: false,
      reason: 'Replies to OTP, password, and security notifications are strictly blocked.',
    };
  }
  if (record.category === 'financial') {
    return {
      allowed: false,
      reason: 'Replies to banking, payment, and financial alerts are strictly blocked.',
    };
  }
  if (options?.isAutoSend && (record.category === 'spam_like' || record.category === 'promotional')) {
    return {
      allowed: false,
      reason: 'Auto-reply is disabled for promotional and spam-like notifications.',
    };
  }
  if (options?.isAutoSend && record.category === 'uncertain') {
    return {
      allowed: false,
      reason: 'Low-confidence classification requires manual approval before replying.',
    };
  }
  const lowerSender = String(record.sender || '').toLowerCase();
  const lowerText = String(record.messagePreview || '').toLowerCase();
  const attr = String(options?.attributionText || 'replied by fᴀɪᴢᴀ').toLowerCase();
  if (
    lowerSender === 'you' ||
    lowerSender === 'me' ||
    lowerSender.includes('faiza ai') ||
    (attr && lowerText.includes(attr)) ||
    lowerText.includes('replied by faiza') ||
    lowerText.includes('auto-reply')
  ) {
    return {
      allowed: false,
      reason: 'Blocked to prevent self-replies or automated reply loops.',
    };
  }
  if (record.replyStatus === 'expired') {
    return {
      allowed: false,
      reason: 'The original notification reply action has expired.',
      blockedStatus: 'expired',
    };
  }
  const maxAgeMs = (options?.maxAgeMinutes ?? 120) * 60_000;
  const ts = Date.parse(record.timestamp);
  if (options?.isAutoSend && Number.isFinite(ts) && Date.now() - ts > maxAgeMs) {
    return {
      allowed: false,
      reason: 'Notification is too old for unattended reply dispatch.',
      blockedStatus: 'expired',
    };
  }
  return { allowed: true, reason: 'Eligible for reply generation.' };
}

export function formatReplyWithAttribution(
  replyText: string,
  settings: Pick<NotificationIntelligenceSettings, 'replyAttributionEnabled' | 'replyAttributionText'>
): string {
  return applyReplySignature(
    replyText,
    settings.replyAttributionEnabled,
    settings.replyAttributionText
  );
}

/**
 * Evaluates a NotificationRule against a NotificationRecord deterministically.
 */
export function evaluateNotificationRule(
  rule: NotificationRule,
  record: NotificationRecord,
  now: Date = new Date()
): { matched: boolean; reasons: string[]; actionsTriggered: NotificationRuleActionType[] } {
  const reasons: string[] = [];
  if (!rule.enabled) {
    return { matched: false, reasons: ['Rule is disabled.'], actionsTriggered: [] };
  }

  const c = rule.conditions;
  if (c.appIds.length > 0 && !c.appIds.includes(record.appId) && !c.appIds.includes(record.packageName)) {
    return { matched: false, reasons: ['App does not match rule filter.'], actionsTriggered: [] };
  }
  if (c.appIds.length > 0) reasons.push(`App matched (${record.appName})`);

  if (c.contactQuery.trim()) {
    const q = c.contactQuery.trim().toLowerCase();
    if (!record.sender.toLowerCase().includes(q)) {
      return { matched: false, reasons: ['Sender does not match contact filter.'], actionsTriggered: [] };
    }
    reasons.push(`Contact matched ("${c.contactQuery.trim()}")`);
  }

  if (c.categories.length > 0 && !c.categories.includes(record.category)) {
    return { matched: false, reasons: ['Category does not match rule filter.'], actionsTriggered: [] };
  }
  if (c.categories.length > 0) reasons.push(`Category matched (${record.category})`);

  if (c.priorities.length > 0 && !c.priorities.includes(record.priority)) {
    return { matched: false, reasons: ['Priority does not match rule filter.'], actionsTriggered: [] };
  }
  if (c.priorities.length > 0) reasons.push(`Priority matched (${record.priority})`);

  if (c.keywords.length > 0) {
    const haystack = `${record.sender} ${record.title} ${record.messagePreview}`.toLowerCase();
    const hit = c.keywords.find((kw) => kw.trim() && haystack.includes(kw.trim().toLowerCase()));
    if (!hit) {
      return { matched: false, reasons: ['No configured keyword matched.'], actionsTriggered: [] };
    }
    reasons.push(`Keyword matched ("${hit.trim()}")`);
  }

  if (c.timeRangeEnabled) {
    const active = isWithinQuietHours(
      {
        enabled: true,
        startHour: c.startHour,
        startMinute: c.startMinute,
        endHour: c.endHour,
        endMinute: c.endMinute,
        days: [0, 1, 2, 3, 4, 5, 6],
      },
      now
    );
    if (!active) {
      return { matched: false, reasons: ['Outside configured time range.'], actionsTriggered: [] };
    }
    reasons.push('Within rule time range');
  }

  // Safety filter: never trigger auto-send on security/financial/uncertain items
  const safeActions = rule.actions.filter((action) => {
    if (action === 'send_reply_if_permitted') {
      return checkReplyEligibility(record, { isAutoSend: true }).allowed;
    }
    return true;
  });

  if (reasons.length === 0) reasons.push('Matched all active notifications');

  return { matched: true, reasons, actionsTriggered: safeActions };
}

export function matchesInboxFilter(
  record: NotificationRecord,
  filter: NotificationInboxFilter
): boolean {
  if (filter === 'all') return !record.isArchived;
  if (record.isArchived) return false;
  switch (filter) {
    case 'important':
      return record.category === 'important' || record.isPriorityPinned || record.priority === 'high';
    case 'urgent':
      return record.category === 'urgent' || record.priority === 'urgent';
    case 'personal':
      return record.category === 'personal';
    case 'business':
      return record.category === 'business';
    case 'messages':
      return MESSAGE_APP_IDS.has(record.appId);
    case 'social':
      return SOCIAL_APP_IDS.has(record.appId);
    case 'otp_security':
      return record.category === 'security';
    case 'financial':
      return record.category === 'financial';
    case 'silent':
      return record.isSilent || record.priority === 'silent' || record.priority === 'low';
    case 'ai_filtered':
      return (
        record.category === 'promotional' ||
        record.category === 'spam_like' ||
        record.category === 'uncertain' ||
        record.analysis?.analyzedBy === 'ai_model'
      );
    default:
      return true;
  }
}

export function computeNotificationStats(records: NotificationRecord[], now: Date = new Date()): NotificationStats {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  const priorityCounts = new Map<NotificationPriority, number>([
    ['urgent', 0],
    ['high', 0],
    ['normal', 0],
    ['low', 0],
    ['silent', 0],
  ]);
  const categoryCounts = new Map<NotificationCategory, number>();
  const appMap = new Map<string, { appId: string; appName: string; count: number; unread: number; repliesSent: number }>();
  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    count: 0,
  }));

  let todayTotal = 0;
  let unread = 0;
  let important = 0;
  let urgent = 0;
  let aiRepliesSent = 0;
  let analyzed = 0;
  let aiModelAnalyzed = 0;
  let pendingActions = 0;
  let sensitiveBlocked = 0;
  let spamFiltered = 0;

  for (const r of records) {
    if (r.receivedAtMs >= todayMs) {
      todayTotal += 1;
      const h = new Date(r.receivedAtMs).getHours();
      if (hourly[h]) hourly[h].count += 1;
    }
    if (!r.isRead && !r.isArchived) unread += 1;
    if ((r.category === 'important' || r.isPriorityPinned || r.priority === 'high') && !r.isArchived) important += 1;
    if ((r.category === 'urgent' || r.priority === 'urgent') && !r.isArchived) urgent += 1;
    if (r.replyStatus === 'sent') aiRepliesSent += 1;
    if (r.analysis) {
      analyzed += 1;
      if (r.analysis.analyzedBy === 'ai_model') aiModelAnalyzed += 1;
    }
    if (
      !r.isArchived &&
      (r.replyStatus === 'awaiting_approval' ||
        r.replyStatus === 'reply_generated' ||
        (r.analysis?.actionRequired && !r.isRead))
    ) {
      pendingActions += 1;
    }
    if (r.safetyLevel === 'blocked' || r.category === 'security' || r.wasMasked) sensitiveBlocked += 1;
    if (r.category === 'spam_like' || r.category === 'promotional') spamFiltered += 1;

    priorityCounts.set(r.priority, (priorityCounts.get(r.priority) || 0) + 1);
    categoryCounts.set(r.category, (categoryCounts.get(r.category) || 0) + 1);

    const existingApp = appMap.get(r.appId) || {
      appId: r.appId,
      appName: r.appName,
      count: 0,
      unread: 0,
      repliesSent: 0,
    };
    existingApp.count += 1;
    if (!r.isRead && !r.isArchived) existingApp.unread += 1;
    if (r.replyStatus === 'sent') existingApp.repliesSent += 1;
    appMap.set(r.appId, existingApp);
  }

  return {
    total: records.length,
    todayTotal,
    unread,
    important,
    urgent,
    aiRepliesSent,
    analyzed,
    aiModelAnalyzed,
    pendingActions,
    sensitiveBlocked,
    spamFiltered,
    priorityDistribution: Array.from(priorityCounts.entries()).map(([priority, count]) => ({
      priority,
      count,
    })),
    categoryDistribution: Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    appBreakdown: Array.from(appMap.values()).sort((a, b) => b.count - a.count),
    hourlyActivity: hourly,
  };
}

export function resolveSummaryWindowBounds(
  window: NotificationSummaryWindow,
  customFrom?: string,
  customTo?: string,
  now: Date = new Date()
): { fromMs: number; toMs: number } {
  const endMs = now.getTime();
  switch (window) {
    case '15m':
      return { fromMs: endMs - 15 * 60_000, toMs: endMs };
    case '30m':
      return { fromMs: endMs - 30 * 60_000, toMs: endMs };
    case '1h':
      return { fromMs: endMs - 60 * 60_000, toMs: endMs };
    case '3h':
      return { fromMs: endMs - 3 * 60 * 60_000, toMs: endMs };
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return { fromMs: start.getTime(), toMs: endMs };
    }
    case 'custom': {
      const f = customFrom ? Date.parse(customFrom) : endMs - 24 * 60 * 60_000;
      const t = customTo ? Date.parse(customTo) : endMs;
      return {
        fromMs: Number.isFinite(f) ? f : endMs - 24 * 60 * 60_000,
        toMs: Number.isFinite(t) ? t : endMs,
      };
    }
  }
}

/**
 * Generates an accurate, grounded local summary from real notifications.
 * Used directly in privacy mode or as fallback when AI providers are unavailable.
 */
export function buildLocalNotificationSummary(
  records: NotificationRecord[],
  window: NotificationSummaryWindow,
  fromIso: string,
  toIso: string,
  language: AutoReplyLanguage
): NotificationSummary {
  const importantMessages = records
    .filter((r) => r.category === 'important' || r.isPriorityPinned)
    .slice(0, 5)
    .map((r) => `${r.sender} (${r.appName}): ${r.messagePreview.slice(0, 100)}`);
  const businessMessages = records
    .filter((r) => r.category === 'business')
    .slice(0, 5)
    .map((r) => `${r.sender} (${r.appName}): ${r.messagePreview.slice(0, 100)}`);
  const personalOrGeneral = records
    .filter((r) => r.category === 'personal' || r.category === 'normal' || r.category === 'uncertain')
    .slice(0, 5)
    .map((r) => `${r.sender} (${r.appName}): ${r.messagePreview.slice(0, 100)}`);
  const financialAlerts = records
    .filter((r) => r.category === 'financial' || r.category === 'security')
    .slice(0, 4)
    .map((r) => `[${r.category.toUpperCase()}] ${r.sender} (${r.appName}): ${r.messagePreview.slice(0, 90)}`);
  const pendingReplies = records
    .filter((r) => r.replyStatus === 'awaiting_approval' || (r.analysis?.replyNecessary && r.replyStatus === 'none'))
    .slice(0, 5)
    .map((r) => `${r.sender} via ${r.appName}`);
  const urgentAlerts = records
    .filter((r) => r.category === 'urgent' || r.priority === 'urgent')
    .slice(0, 5)
    .map((r) => `${r.appName} — ${r.sender}: ${r.messagePreview.slice(0, 100)}`);

  const effectiveImportant =
    importantMessages.length > 0
      ? importantMessages
      : [...financialAlerts, ...personalOrGeneral].slice(0, 5);

  const fpCounts = new Map<string, number>();
  for (const r of records) {
    fpCounts.set(r.fingerprint, (fpCounts.get(r.fingerprint) || 0) + 1);
  }
  const repeatedNotifications: string[] = [];
  for (const [fp, cnt] of fpCounts.entries()) {
    if (cnt >= 2) {
      const sample = records.find((r) => r.fingerprint === fp);
      if (sample) repeatedNotifications.push(`${sample.sender} (${sample.appName}) repeated ${cnt}×`);
    }
  }

  const unreadCount = records.filter((r) => !r.isRead).length;
  const promoCount = records.filter((r) => r.category === 'promotional' || r.category === 'spam_like').length;
  const suggestedActions: string[] = [];
  if (urgentAlerts.length > 0) suggestedActions.push(`Review ${urgentAlerts.length} urgent alert(s) first.`);
  if (financialAlerts.length > 0) suggestedActions.push(`Check ${financialAlerts.length} security/financial alert(s) privately.`);
  if (pendingReplies.length > 0) suggestedActions.push(`Draft or send replies to ${pendingReplies.length} waiting conversation(s).`);
  if (promoCount > 0) suggestedActions.push(`Consider muting ${promoCount} promotional/spam notification(s).`);
  if (repeatedNotifications.length > 0) suggestedActions.push('Consider muting or deduplicating repeated app alerts.');
  if (records.length === 0) suggestedActions.push('No notifications arrived in this time window. Add a sample alert or pick a wider window.');

  let headline = `${records.length} notification(s) reviewed (${unreadCount} unread).`;
  if (records.length > 0) {
    const topParts: string[] = [];
    if (urgentAlerts.length) topParts.push(`${urgentAlerts.length} urgent`);
    if (businessMessages.length) topParts.push(`${businessMessages.length} business`);
    if (financialAlerts.length) topParts.push(`${financialAlerts.length} secure/financial`);
    if (personalOrGeneral.length) topParts.push(`${personalOrGeneral.length} personal/general`);
    if (promoCount) topParts.push(`${promoCount} promo`);
    if (topParts.length > 0) {
      headline = `${records.length} notification(s) (${unreadCount} unread): ${topParts.join(', ')}.`;
    }
  }
  if (language === 'bangla') {
    headline = `এই সময়ে মোট ${records.length}টি নোটিফিকেশন পাওয়া গেছে (${unreadCount}টি অপঠিত)।`;
  } else if (language === 'banglish') {
    headline = `Ei shomoye total ${records.length} ta notification ache (${unreadCount} ta unread).`;
  }

  return {
    id: `sum_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    window,
    fromIso,
    toIso,
    language,
    headline,
    importantMessages: effectiveImportant,
    unreadCount,
    businessMessages,
    pendingReplies,
    urgentAlerts,
    repeatedNotifications,
    suggestedActions,
    totalAnalyzed: records.length,
    generatedBy: 'local_digest',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Parses supported FAIZA Notification Intelligence voice commands in English/Banglish.
 */
export function parseNotificationVoiceCommand(rawCommand: string): NotificationVoiceCommandResult {
  const q = String(rawCommand || '')
    .toLowerCase()
    .replace(/\bfaiza[\s,]*/g, '')
    .trim();

  if (!q) return { matched: false, action: 'unknown', description: 'Empty voice command.' };

  if (/\b(pause|stop|disable)\b.*\bnotification\b|\bnotification.*\bpause\b/.test(q)) {
    return { matched: true, action: 'pause_intelligence', description: 'Pause Notification Intelligence' };
  }
  if (/\b(resume|start|enable)\b.*\bnotification\b|\bnotification.*\bresume\b/.test(q)) {
    return { matched: true, action: 'resume_intelligence', description: 'Resume Notification Intelligence' };
  }
  if (/\bmute\b.*\bpromo|\bpromotional\b.*\bmute\b/.test(q)) {
    return { matched: true, action: 'mute_promotional', description: 'Mute promotional notifications' };
  }
  if (/\breply\b.*\bwhatsapp\b|\bwhatsapp\b.*\breply\b/.test(q)) {
    return { matched: true, action: 'reply_latest_whatsapp', description: 'Draft reply to latest WhatsApp message' };
  }
  if (/\bsummariz|\bsummary\b|সারাংশ|সামারি/.test(q)) {
    return { matched: true, action: 'summarize_notifications', description: 'Summarize notifications' };
  }
  if (/\bimportant\b.*(message|notif)|জরুরি\s*মেসেজ/.test(q)) {
    return { matched: true, action: 'read_important', description: 'Read important notifications aloud' };
  }
  if (/\bshow\b.*\bunread\b|\bunread\b.*\bnotification/.test(q)) {
    return { matched: true, action: 'show_unread', description: 'Show unread notifications' };
  }
  if (/\bread\b.*\bnotification|\bnotification.*\bread\b|নোটিফিকেশন\s*পড়|পড়ে\s*শোনাও/.test(q)) {
    return { matched: true, action: 'read_notifications', description: 'Read recent notifications aloud' };
  }

  return { matched: false, action: 'unknown', description: 'Command did not match a Notification Intelligence action.' };
}
