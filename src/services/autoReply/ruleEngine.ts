import { resolveAppByPackage } from './appRegistry.ts';
import {
  buildMessageFingerprint,
  classifyMessageSafety,
  detectMessageLanguage,
  isWithinQuietHours,
} from './languageAndSafety.ts';
import { getDhakaTimeParts } from '../../utils/timeFormat.ts';
import type {
  AutoReplyLanguage,
  AutoReplyLogEntry,
  AutoReplyPersonality,
  AutoReplyRules,
  IncomingMessageEvent,
  MessagingAppCapability,
  ReplyFailureCategory,
  SafetyClassificationResult,
} from '../../types/autoReply.ts';

const SENSITIVE_PATTERNS = [
  /\botp\b/i,
  /\bverification\s+code\b/i,
  /\bone[- ]time\s+(password|code|pin)\b/i,
  /\bsecurity\s+code\b/i,
  /\blogin\s+code\b/i,
  /\b2fa\b/i,
  /\bpin\b/i,
  /\bcvv\b/i,
  /\bpasscode\b/i,
  /\bpassword\b/i,
  /\bbank\s+(alert|otp|login|transaction)\b/i,
  /\bauth(entication)?\s+code\b/i,
  /\bdo not share\b.{0,24}\bcode\b/i,
  /\b(bkash|nagad|rocket|upay|dbbl|upi)\b.{0,28}\b(pin|otp|code|password|transaction)\b/i,
  /\bcard\s+(number|no|ending)\b/i,
  /\b(?:\d[ -]?){13,19}\b/,
  /bearer\s+[a-z0-9._\-]{16,}/i,
  /\b(AIza[0-9A-Za-z_\-]{20,}|sk-[0-9A-Za-z_\-]{16,}|gsk_[0-9A-Za-z_\-]{16,}|xai-[0-9A-Za-z_\-]{16,})\b/,
  /(ওটিপি|পাসওয়ার্ড|পাসওয়ার্ড|গোপন\s*কোড|ভেরিফিকেশন\s*কোড|পিন\s*কোড|পিন\s*নম্বর|বিকাশ|নগদ|রকেট)/,
];

const SPAM_PATTERNS = [
  /\b(claim|won|winner|lottery|prize|jackpot)\b/i,
  /\b(urgent|immediately).{0,24}\b(account|suspended|verify|bank|transfer)\b/i,
  /\b(crypto|bitcoin|usdt|forex).{0,24}\b(guaranteed|double|profit|airdrop)\b/i,
  /https?:\/\/(bit\.ly|tinyurl\.com|shorturl\.)/i,
];

const AUTOMATED_LOOP_PATTERNS = [
  /\bauto[- ]?repl(y|ied)\b/i,
  /\bout of (the )?office\b/i,
  /\bautomated (message|response)\b/i,
  /\bthis is an automatic\b/i,
  /\bi am currently (away|unavailable)\b.{0,40}\breply soon\b/i,
  /\b\[faiza auto[- ]?reply\]/i,
];

export function containsSensitiveSecret(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  return SENSITIVE_PATTERNS.some((re) => re.test(s));
}

export function looksLikeSpamOrSuspicious(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  return SPAM_PATTERNS.some((re) => re.test(s));
}

export function looksLikeAutomatedReply(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  return AUTOMATED_LOOP_PATTERNS.some((re) => re.test(s));
}

export function isWithinWorkingHours(rules: AutoReplyRules, nowDate: Date = new Date()): boolean {
  const wh = rules.workingHours;
  if (!wh.enabled) return true;
  // Always evaluate Auto Reply schedules in UTC+6 (Asia/Dhaka)
  const dhaka = getDhakaTimeParts(nowDate);
  if (!wh.days.includes(dhaka.weekday)) return false;
  const nowMinutes = dhaka.hour * 60 + dhaka.minute;
  const startMinutes = wh.startHour * 60 + wh.startMinute;
  const endMinutes = wh.endHour * 60 + wh.endMinute;
  if (startMinutes <= endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
  }
  // Overnight window (e.g. 10:00 PM -> 7:00 AM UTC+6)
  return nowMinutes >= startMinutes || nowMinutes <= endMinutes;
}

export interface RuleEvaluationResult {
  action: 'ai_reply' | 'custom_reply' | 'draft_only' | 'ignore' | 'fail';
  status: 'replied' | 'pending' | 'failed' | 'ignored';
  failureCategory?: ReplyFailureCategory;
  reason: string;
  app: MessagingAppCapability;
  customReplyText?: string;
  language: AutoReplyLanguage;
  personality: AutoReplyPersonality;
  requiresManualApproval: boolean;
  safety: SafetyClassificationResult;
  messageFingerprint: string;
}

export interface RuleEvaluationContext {
  rules: AutoReplyRules;
  event: IncomingMessageEvent;
  history: AutoReplyLogEntry[];
  now?: Date;
}

/**
 * Pure, deterministic safety & rule evaluator for incoming notifications.
 * Runs BEFORE calling any AI API to protect user privacy, secrets, and quota.
 */
export function evaluateIncomingMessage(ctx: RuleEvaluationContext): RuleEvaluationResult {
  const { rules, event, history } = ctx;
  const now = ctx.now ?? new Date();
  const nowMs = now.getTime();
  const app = resolveAppByPackage(event.packageName);
  const senderLower = String(event.sender || '').trim().toLowerCase();
  const textClean = String(event.messagePreview || '').trim();

  // Check contact-specific overrides
  const contactRule = rules.contactRules.find(
    (cr) =>
      (cr.appId === 'all' || cr.appId === app.id) &&
      cr.contactName.trim().toLowerCase() === senderLower
  );

  const appOverride = rules.perAppSettings?.[app.id];
  const contactRulesActive = appOverride?.contactRulesEnabled !== false;
  const activeContactRule = contactRulesActive ? contactRule : undefined;
  const effectiveCooldownSec =
    activeContactRule?.cooldownSeconds ?? appOverride?.cooldownSeconds ?? rules.cooldownSeconds;
  const effectiveMaxReplies =
    activeContactRule?.maxReplies ?? appOverride?.maxRepliesPerConversation ?? rules.maxRepliesPerConversation;
  const detectedLang = rules.autoMatchLanguage
    ? detectMessageLanguage(textClean, rules.language)
    : rules.language;
  const effectiveLang: AutoReplyLanguage =
    activeContactRule?.preferredLanguage ?? appOverride?.preferredLanguage ?? detectedLang;
  const requestedPersonality: AutoReplyPersonality =
    activeContactRule?.preferredPersonality ?? appOverride?.preferredPersonality ?? rules.personality;
  const effectivePersonality: AutoReplyPersonality =
    requestedPersonality === 'savage' && !rules.allowSavageMode ? 'normal' : requestedPersonality;

  const safety = classifyMessageSafety(event.sender, textClean);
  const messageFingerprint = buildMessageFingerprint(event.packageName, event.sender, textClean);
  const baseManualApproval =
    activeContactRule?.requireApproval ??
    appOverride?.manualApprovalMode ??
    rules.manualApprovalMode;
  const financialFlag =
    rules.financialProtectionEnabled &&
    safety.categories.some((c) => c === 'payment' || c === 'banking' || c === 'financial');
  const forceApprovalForSafety =
    (rules.sensitiveMessageApproval && safety.requiresApproval) || financialFlag;
  const effectiveManualApproval = baseManualApproval || forceApprovalForSafety;

  // 1. Master kill switch / global pause / global toggle / OFF mode
  if (
    rules.masterKillSwitch ||
    rules.globalAutomationPaused ||
    !rules.masterEnabled ||
    rules.autoReplyMode === 'OFF'
  ) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'auto_reply_disabled',
      reason: rules.masterKillSwitch
        ? 'Master kill switch is active.'
        : rules.globalAutomationPaused
          ? 'Global automation is paused.'
          : rules.autoReplyMode === 'OFF'
            ? 'Universal Auto Reply mode is set to OFF.'
            : 'Universal Auto Reply is disabled.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 2. Per-app enable toggle (honors both enabled & autoReplyEnabled)
  const appEnabled =
    typeof appOverride?.autoReplyEnabled === 'boolean'
      ? appOverride.autoReplyEnabled
      : typeof appOverride?.enabled === 'boolean'
        ? appOverride.enabled
        : rules.enabledAppIds.includes(app.id);
  if (!appEnabled) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'auto_reply_disabled',
      reason: `Auto reply is turned off for ${app.name}.`,
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 3. Hard OTP / banking / security filter
  if (
    event.isSensitive ||
    (rules.ignoreOtpAndSecurity && (safety.hardBlock || containsSensitiveSecret(`${event.sender}\n${textClean}`)))
  ) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'sensitive_message_blocked',
      reason:
        safety.reasons[0] ||
        'Blocked automatically because this looks like an OTP, banking, password, or verification message.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 4. Hidden / redacted notification content
  if (event.contentHidden || !textClean) {
    return {
      action: 'fail',
      status: 'failed',
      failureCategory: 'notification_content_hidden',
      reason: 'Notification content is hidden by Android privacy or app settings.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 5. Spam / suspicious message guard
  if (rules.ignoreSpamAndSuspicious && (event.isSuspicious || looksLikeSpamOrSuspicious(textClean))) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'spam_or_loop_blocked',
      reason: 'Skipped because the message matched spam or suspicious phishing heuristics.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 6. Automated reply loop guard
  if (rules.preventAutomatedLoops && looksLikeAutomatedReply(textClean)) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'spam_or_loop_blocked',
      reason: 'Skipped to prevent an infinite loop with another automated responder.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 7. Per-contact block / disable rule
  if (
    activeContactRule &&
    (activeContactRule.mode === 'block' ||
      activeContactRule.blockAutomation === true ||
      activeContactRule.autoReplyEnabled === false)
  ) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'contact_excluded',
      reason: activeContactRule.blockAutomation
        ? `Automation is blocked for ${event.sender || 'this contact'}.`
        : `${event.sender || 'This contact'} is excluded by your contact rules.`,
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 8. Group chat default exclusion (per-app override can opt in explicitly)
  const groupRepliesAllowed =
    typeof appOverride?.groupReplyEnabled === 'boolean'
      ? appOverride.groupReplyEnabled
      : !rules.ignoreGroupChats;
  if (event.isGroup && !groupRepliesAllowed) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'group_chat_ignored',
      reason: 'Group chat replies are disabled by default.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 9. Working hours & separate quiet hours schedule (UTC+6)
  if (!isWithinWorkingHours(rules, now)) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'outside_working_hours',
      reason: 'Skipped outside configured working hours.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  if (isWithinQuietHours(rules.quietHours, now)) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'outside_working_hours',
      reason: 'Skipped during configured quiet hours.',
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 10. Ignore unknown contacts (when enabled & allowlist exists or no explicit allow rule)
  const explicitlyAllowed =
    activeContactRule?.mode === 'allow' || activeContactRule?.allowlisted === true;
  if (rules.ignoreUnknownContacts && !explicitlyAllowed) {
    const knownSet = new Set(rules.knownContacts.map((c) => c.trim().toLowerCase()));
    if (!knownSet.has(senderLower)) {
      return {
        action: 'ignore',
        status: 'ignored',
        failureCategory: 'unknown_contact_ignored',
        reason: 'Sender is not in your known contacts allowlist.',
        app,
        language: effectiveLang,
        personality: effectivePersonality,
        requiresManualApproval: false,
        safety,
        messageFingerprint,
      };
    }
  }

  // 10b. Duplicate inbound reply prevention (within recent 10 minutes)
  if (rules.preventDuplicateReplies) {
    const tenMinAgo = nowMs - 10 * 60_000;
    const isDuplicate = history.some((entry) => {
      if (entry.status !== 'replied' && entry.status !== 'pending') return false;
      const t = Date.parse(entry.timestamp);
      if (Number.isFinite(t) && t < tenMinAgo) return false;
      const fp =
        entry.messageFingerprint ||
        buildMessageFingerprint(entry.packageName, entry.sender, entry.messagePreview);
      return fp === messageFingerprint;
    });
    if (isDuplicate) {
      return {
        action: 'ignore',
        status: 'ignored',
        failureCategory: 'spam_or_loop_blocked',
        reason: 'Duplicate message already handled recently — skipped to avoid double replying.',
        app,
        language: effectiveLang,
        personality: effectivePersonality,
        requiresManualApproval: false,
        safety,
        messageFingerprint,
      };
    }
  }

  // 11. Per-contact cooldown & max replies per conversation
  const conversationReplies = history.filter(
    (entry) =>
      entry.status === 'replied' &&
      entry.packageName === event.packageName &&
      entry.sender.trim().toLowerCase() === senderLower
  );

  if (conversationReplies.length >= effectiveMaxReplies) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'max_replies_reached',
      reason: `Reached maximum of ${effectiveMaxReplies} auto-replies for this conversation.`,
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  const latestReplyMs = conversationReplies.reduce((max, item) => {
    const t = Date.parse(item.timestamp);
    return Number.isFinite(t) ? Math.max(max, t) : max;
  }, 0);

  if (event.cooldownActive || (latestReplyMs > 0 && nowMs - latestReplyMs < effectiveCooldownSec * 1000)) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'cooldown_active',
      reason: `Cooldown (${effectiveCooldownSec}s) is active for ${event.sender || 'this contact'}.`,
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  // 12. Keyword rules
  const lowerText = textClean.toLowerCase();
  for (const kw of rules.keywordRules) {
    if (!kw.enabled) continue;
    if (kw.appId !== 'all' && kw.appId !== app.id) continue;
    const needle = kw.keyword.trim().toLowerCase();
    if (!needle) continue;
    const matched = kw.matchType === 'exact' ? lowerText === needle : lowerText.includes(needle);
    if (!matched) continue;

    if (kw.action === 'ignore') {
      return {
        action: 'ignore',
        status: 'ignored',
        failureCategory: 'contact_excluded',
        reason: `Ignored by keyword rule "${kw.keyword}".`,
        app,
        language: effectiveLang,
        personality: effectivePersonality,
        requiresManualApproval: false,
        safety,
        messageFingerprint,
      };
    }

    if (kw.action === 'custom_reply' && kw.replyText?.trim()) {
      const appInlineCapable =
        app.canSendInlineReply || (app.id === 'other' && rules.allowOtherCompatibleApps);
      const canSendNow =
        (appInlineCapable && event.hasReplyAction) || rules.enableAccessibilityFallback;
      if (!canSendNow) {
        return {
          action: 'draft_only',
          status: 'pending',
          failureCategory: appInlineCapable ? 'no_reply_action' : 'app_unsupported',
          reason: app.canSendInlineReply
            ? 'Keyword matched, but notification had no inline reply action. Saved as draft.'
            : `${app.name} supports notification detection only. Keyword reply saved as draft.`,
          app,
          customReplyText: kw.replyText.trim(),
          language: effectiveLang,
          personality: effectivePersonality,
          requiresManualApproval: true,
          safety,
          messageFingerprint,
        };
      }
      return {
        action: 'custom_reply',
        status: effectiveManualApproval ? 'pending' : 'replied',
        failureCategory: effectiveManualApproval ? 'manual_approval_required' : undefined,
        reason: forceApprovalForSafety
          ? safety.reasons[0] || 'Flagged for manual safety approval.'
          : effectiveManualApproval
            ? `Keyword rule "${kw.keyword}" matched. Ready for manual approval.`
            : `Keyword rule "${kw.keyword}" matched.`,
        app,
        customReplyText: kw.replyText.trim(),
        language: effectiveLang,
        personality: effectivePersonality,
        requiresManualApproval: effectiveManualApproval,
        safety,
        messageFingerprint,
      };
    }
  }

  // 13. Determine reply source (contact custom / global custom / CUSTOM_RULES / AI)
  const contactCustom = activeContactRule?.customReply?.trim();
  const isCustomMode = rules.replyMode === 'custom_only' || rules.autoReplyMode === 'CUSTOM_RULES';
  const baseCustom = contactCustom || (isCustomMode ? rules.defaultCustomReply.trim() : '');
  const appInlineCapable =
    app.canSendInlineReply || (app.id === 'other' && rules.allowOtherCompatibleApps);
  const canSendInline = appInlineCapable && event.hasReplyAction;
  const canSendViaFallback = !canSendInline && rules.enableAccessibilityFallback;
  const aiAllowedForApp = appOverride?.aiReplyEnabled !== false;

  if (!canSendInline && !canSendViaFallback) {
    return {
      action: baseCustom ? 'draft_only' : 'ai_reply',
      status: 'pending',
      failureCategory: appInlineCapable ? 'no_reply_action' : 'app_unsupported',
      reason: appInlineCapable
        ? 'No inline RemoteInput reply action found on this notification. Draft prepared for manual sending.'
        : `${app.name} does not reliably support automatic inline sending. Draft prepared — use Open App to send.`,
      app,
      customReplyText: baseCustom || undefined,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: true,
      safety,
      messageFingerprint,
    };
  }

  if (baseCustom) {
    return {
      action: 'custom_reply',
      status: effectiveManualApproval ? 'pending' : 'replied',
      failureCategory: effectiveManualApproval ? 'manual_approval_required' : undefined,
      reason: forceApprovalForSafety
        ? safety.reasons[0] || 'Flagged for manual safety approval.'
        : effectiveManualApproval
          ? 'Custom reply prepared for manual approval.'
          : 'Custom reply ready to send.',
      app,
      customReplyText: baseCustom,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: effectiveManualApproval,
      safety,
      messageFingerprint,
    };
  }

  if (!aiAllowedForApp) {
    return {
      action: 'ignore',
      status: 'ignored',
      failureCategory: 'auto_reply_disabled',
      reason: `AI reply generation is turned off for ${app.name} and no custom rule matched.`,
      app,
      language: effectiveLang,
      personality: effectivePersonality,
      requiresManualApproval: false,
      safety,
      messageFingerprint,
    };
  }

  return {
    action: 'ai_reply',
    status: effectiveManualApproval ? 'pending' : 'replied',
    failureCategory: effectiveManualApproval ? 'manual_approval_required' : undefined,
    reason: forceApprovalForSafety
      ? safety.reasons[0] || 'High-risk message requires manual approval before sending.'
      : effectiveManualApproval
        ? 'AI reply draft ready for manual approval.'
        : 'Eligible for AI Smart Reply via inline RemoteInput.',
    app,
    language: effectiveLang,
    personality: effectivePersonality,
    requiresManualApproval: effectiveManualApproval,
    safety,
    messageFingerprint,
  };
}

export function sanitizeMessageForStorage(text: string, isSensitive = false): string {
  if (isSensitive) return '[Redacted sensitive message]';
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (containsSensitiveSecret(clean)) return '[Redacted security/OTP content]';
  return clean
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(AIza[0-9A-Za-z_\-]{10,}|sk-[0-9A-Za-z_\-]{10,}|gsk_[0-9A-Za-z_\-]{10,}|xai-[0-9A-Za-z_\-]{10,})\b/g, '[REDACTED_KEY]')
    .slice(0, 320);
}

export function pruneLogsByRetention(
  logs: AutoReplyLogEntry[],
  retentionDays: number,
  nowMs: number = Date.now()
): AutoReplyLogEntry[] {
  const days = Math.max(1, Math.min(90, Number(retentionDays) || 7));
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  return logs.filter((entry) => {
    const t = Date.parse(entry.timestamp);
    return Number.isFinite(t) ? t >= cutoff : true;
  });
}
