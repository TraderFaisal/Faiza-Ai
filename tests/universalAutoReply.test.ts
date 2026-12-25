import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AUTO_REPLY_APP_REGISTRY,
  getPackagesForEnabledAppIds,
  resolveAppByPackage,
} from '../src/services/autoReply/appRegistry.ts';
import {
  containsSensitiveSecret,
  evaluateIncomingMessage,
  isWithinWorkingHours,
  looksLikeAutomatedReply,
  looksLikeSpamOrSuspicious,
  pruneLogsByRetention,
  sanitizeMessageForStorage,
} from '../src/services/autoReply/ruleEngine.ts';
import {
  buildSmartReplySystemPrompt,
  mapErrorToFailureCategory,
} from '../src/services/autoReply/smartReplyService.ts';
import {
  DEFAULT_AUTO_REPLY_RULES,
  normalizeAutoReplyRules,
  type AutoReplyLogEntry,
  type IncomingMessageEvent,
} from '../src/types/autoReply.ts';

const baseEvent = (overrides: Partial<IncomingMessageEvent> = {}): IncomingMessageEvent => ({
  notificationKey: '0|com.whatsapp|1|null|10200',
  packageName: 'com.whatsapp',
  sender: 'Rahim',
  messagePreview: 'Bhai, ajke free acho?',
  timestamp: Date.now(),
  hasReplyAction: true,
  replyMechanism: 'REMOTE_INPUT',
  isGroup: false,
  contentHidden: false,
  isSensitive: false,
  isSuspicious: false,
  cooldownActive: false,
  ...overrides,
});

test('app registry honestly distinguishes RemoteInput support vs detection-only apps', () => {
  const wa = resolveAppByPackage('com.whatsapp');
  assert.equal(wa.canSendInlineReply, true);
  assert.equal(wa.supportTier, 'remote_input_supported');

  const imo = resolveAppByPackage('com.imo.android.imoim');
  assert.equal(imo.canSendInlineReply, false);
  assert.equal(imo.supportTier, 'notification_detection_only');

  const tiktok = resolveAppByPackage('com.zhiliaoapp.musically');
  assert.equal(tiktok.canSendInlineReply, false);
  assert.equal(tiktok.supportTier, 'notification_detection_only');

  const unknown = resolveAppByPackage('com.example.unknownchat');
  assert.equal(unknown.id, 'other');
  assert.equal(unknown.canSendInlineReply, false);

  const pkgs = getPackagesForEnabledAppIds(['whatsapp', 'telegram']);
  assert.ok(pkgs.includes('com.whatsapp'));
  assert.ok(pkgs.includes('org.telegram.messenger'));
  assert.ok(AUTO_REPLY_APP_REGISTRY.some((a) => a.id === 'sms'));
});

test('rule defaults keep Savage disabled, group chats ignored, and OTP blocked', () => {
  assert.equal(DEFAULT_AUTO_REPLY_RULES.allowSavageMode, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreGroupChats, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreOtpAndSecurity, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.manualApprovalMode, true);

  const normalized = normalizeAutoReplyRules({
    personality: 'savage',
    allowSavageMode: false,
  });
  assert.equal(normalized.personality, 'normal');

  const unlocked = normalizeAutoReplyRules({
    personality: 'savage',
    allowSavageMode: true,
  });
  assert.equal(unlocked.personality, 'savage');
});

test('rule engine blocks kill switch, OTP/banking, hidden content, spam, loops, and groups', () => {
  const rules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    masterKillSwitch: false,
    manualApprovalMode: false,
    enabledAppIds: ['whatsapp', 'imo', 'sms'],
  });

  // Kill switch
  const killed = evaluateIncomingMessage({
    rules: { ...rules, masterKillSwitch: true },
    event: baseEvent(),
    history: [],
  });
  assert.equal(killed.action, 'ignore');
  assert.equal(killed.failureCategory, 'auto_reply_disabled');

  // OTP / bank
  assert.equal(containsSensitiveSecret('Your OTP verification code is 482910'), true);
  const otpRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ messagePreview: 'Your bank OTP is 982134. Do not share this code.' }),
    history: [],
  });
  assert.equal(otpRes.action, 'ignore');
  assert.equal(otpRes.failureCategory, 'sensitive_message_blocked');

  // Hidden content
  const hiddenRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ contentHidden: true, messagePreview: '' }),
    history: [],
  });
  assert.equal(hiddenRes.action, 'fail');
  assert.equal(hiddenRes.failureCategory, 'notification_content_hidden');

  // Spam
  assert.equal(looksLikeSpamOrSuspicious('Congratulations! Claim your lottery prize now!'), true);
  const spamRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ messagePreview: 'Urgent account suspended verify bank transfer immediately' }),
    history: [],
  });
  assert.equal(spamRes.action, 'ignore');
  assert.equal(spamRes.failureCategory, 'spam_or_loop_blocked');

  // Automated reply loop
  assert.equal(looksLikeAutomatedReply('This is an automated message. Out of office.'), true);
  const loopRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ messagePreview: 'Auto-reply: I am currently away and will reply soon.' }),
    history: [],
  });
  assert.equal(loopRes.action, 'ignore');
  assert.equal(loopRes.failureCategory, 'spam_or_loop_blocked');

  // Group chat ignored by default
  const groupRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ isGroup: true }),
    history: [],
  });
  assert.equal(groupRes.action, 'ignore');
  assert.equal(groupRes.failureCategory, 'group_chat_ignored');
});

test('rule engine handles cooldown, conversation cap, keyword rules, and unsupported apps', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  const rules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    manualApprovalMode: false,
    enabledAppIds: ['whatsapp', 'imo'],
    cooldownSeconds: 60,
    maxRepliesPerConversation: 2,
    keywordRules: [
      {
        id: 'kw1',
        keyword: 'price',
        matchType: 'contains',
        appId: 'all',
        action: 'custom_reply',
        replyText: 'I will share the updated pricing shortly.',
        enabled: true,
      },
    ],
  });

  const recentReply: AutoReplyLogEntry = {
    id: 'h1',
    timestamp: new Date(now.getTime() - 10_000).toISOString(),
    appId: 'whatsapp',
    appName: 'WhatsApp',
    packageName: 'com.whatsapp',
    sender: 'Rahim',
    messagePreview: 'hi',
    replyDraft: 'hello',
    status: 'replied',
    reason: 'sent',
    retryEligible: false,
  };

  // Cooldown active
  const cooled = evaluateIncomingMessage({
    rules,
    event: baseEvent(),
    history: [recentReply],
    now,
  });
  assert.equal(cooled.failureCategory, 'cooldown_active');

  // Max replies reached
  const olderReply1 = { ...recentReply, id: 'h2', timestamp: new Date(now.getTime() - 300_000).toISOString() };
  const olderReply2 = { ...recentReply, id: 'h3', timestamp: new Date(now.getTime() - 600_000).toISOString() };
  const capped = evaluateIncomingMessage({
    rules,
    event: baseEvent(),
    history: [olderReply1, olderReply2],
    now,
  });
  assert.equal(capped.failureCategory, 'max_replies_reached');

  // Keyword match with RemoteInput available
  const kwMatch = evaluateIncomingMessage({
    rules,
    event: baseEvent({ messagePreview: 'What is the price?' }),
    history: [],
    now,
  });
  assert.equal(kwMatch.action, 'custom_reply');
  assert.equal(kwMatch.customReplyText, 'I will share the updated pricing shortly.');

  // Unsupported app (IMO) -> draft only, honest category
  const imoRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ packageName: 'com.imo.android.imoim', hasReplyAction: false, replyMechanism: 'NONE' }),
    history: [],
    now,
  });
  assert.equal(imoRes.status, 'pending');
  assert.equal(imoRes.failureCategory, 'app_unsupported');
});

test('working hours overnight window, message sanitization, and retention pruning work', () => {
  const rules = normalizeAutoReplyRules({
    workingHours: { enabled: true, startHour: 22, startMinute: 0, endHour: 6, endMinute: 0, days: [0, 1, 2, 3, 4, 5, 6] },
  });
  assert.equal(isWithinWorkingHours(rules, new Date(2026, 11, 24, 23, 30)), true);
  assert.equal(isWithinWorkingHours(rules, new Date(2026, 11, 24, 14, 0)), false);

  assert.equal(sanitizeMessageForStorage('My OTP is 123456'), '[Redacted security/OTP content]');
  assert.equal(sanitizeMessageForStorage('hello', true), '[Redacted sensitive message]');

  const nowMs = Date.now();
  const pruned = pruneLogsByRetention(
    [
      { id: 'new', timestamp: new Date(nowMs - 86_400_000).toISOString() } as AutoReplyLogEntry,
      { id: 'old', timestamp: new Date(nowMs - 20 * 86_400_000).toISOString() } as AutoReplyLogEntry,
    ],
    7,
    nowMs
  );
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].id, 'new');
});

test('smart reply prompt honors safety rules and error mapping identifies quota/rate limits', () => {
  const prompt = buildSmartReplySystemPrompt({
    language: 'banglish',
    personality: 'savage',
    allowSavageMode: false,
    appName: 'WhatsApp',
  });
  assert.ok(prompt.includes('Banglish'));
  assert.ok(prompt.includes('Neutral, polite'));
  assert.ok(prompt.includes('NEVER share or echo passwords, OTPs'));

  const rateErr = mapErrorToFailureCategory(new Error('HTTP 429 rate limit exceeded'));
  assert.equal(rateErr.category, 'rate_limit_reached');
  assert.equal(rateErr.retryEligible, true);

  const quotaErr = mapErrorToFailureCategory(new Error('RESOURCE_EXHAUSTED: insufficient_quota'));
  assert.equal(quotaErr.category, 'quota_exhausted');
});

test('native Android manifest and notification listener enforce privacy invariants', () => {
  const manifest = fs.readFileSync(
    path.resolve('android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.ok(manifest.includes('FaizaNotificationListenerService'));
  assert.ok(manifest.includes('com.facebook.orca'));
  assert.ok(manifest.includes('com.imo.android.imoim'));
  assert.ok(manifest.includes('com.zhiliaoapp.musically'));
  assert.equal(manifest.includes('android.permission.READ_SMS'), false);
  assert.equal(manifest.includes('android.permission.SEND_SMS'), false);

  const listener = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt'),
    'utf8'
  );
  assert.ok(listener.includes('sendInlineReplyDetailed'));
  assert.ok(listener.includes('reply_action_expired'));
  assert.ok(listener.includes('contentHidden'));
  assert.ok(listener.includes('isSelfMessage'));
  assert.ok(listener.includes('isDuplicate'));
  assert.equal(listener.includes('Log.d('), false);
});

test('Signal support, consent default, delay clamping, custom personality prompt, and dynamic RemoteInput opt-in work', () => {
  const signal = resolveAppByPackage('org.thoughtcrime.securesms');
  assert.equal(signal.id, 'signal');
  assert.equal(signal.canSendInlineReply, true);
  assert.equal(signal.supportTier, 'remote_input_supported');
  assert.ok(DEFAULT_AUTO_REPLY_RULES.enabledAppIds.includes('signal'));

  const signalPkgs = getPackagesForEnabledAppIds(['signal']);
  assert.ok(signalPkgs.includes('org.thoughtcrime.securesms'));

  // Safe defaults
  assert.equal(DEFAULT_AUTO_REPLY_RULES.consentAccepted, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.allowOtherCompatibleApps, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.preserveActiveFaizaPersonality, true);

  // Normalization clamping & custom personality truncation
  const normalized = normalizeAutoReplyRules({
    replyDelaySeconds: 999,
    customPersonalityPrompt: 'A'.repeat(500),
    consentAccepted: true,
    consentAcceptedAt: 1234567890,
  });
  assert.equal(normalized.replyDelaySeconds, 120);
  assert.equal(normalized.customPersonalityPrompt.length, 400);
  assert.equal(normalized.consentAccepted, true);
  assert.equal(normalized.consentAcceptedAt, 1234567890);

  const negativeDelay = normalizeAutoReplyRules({ replyDelaySeconds: -10 });
  assert.equal(negativeDelay.replyDelaySeconds, 0);

  // Dynamic RemoteInput opt-in for unlisted compatible app
  const baseOtherEvent = baseEvent({
    packageName: 'com.custom.chatapp',
    hasReplyAction: true,
    replyMechanism: 'REMOTE_INPUT',
  });
  const optOutRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    manualApprovalMode: false,
    enabledAppIds: ['other'],
    allowOtherCompatibleApps: false,
  });
  const optOutRes = evaluateIncomingMessage({ rules: optOutRules, event: baseOtherEvent, history: [] });
  assert.equal(optOutRes.status, 'pending');
  assert.equal(optOutRes.failureCategory, 'app_unsupported');

  const optInRules = normalizeAutoReplyRules({
    ...optOutRules,
    allowOtherCompatibleApps: true,
  });
  const optInRes = evaluateIncomingMessage({ rules: optInRules, event: baseOtherEvent, history: [] });
  assert.equal(optInRes.action, 'ai_reply');
  assert.equal(optInRes.status, 'replied');

  // Opt-in still saves draft if notification has NO RemoteInput action
  const optInNoInput = evaluateIncomingMessage({
    rules: optInRules,
    event: baseEvent({ packageName: 'com.custom.chatapp', hasReplyAction: false, replyMechanism: 'NONE' }),
    history: [],
  });
  assert.equal(optInNoInput.status, 'pending');
  assert.equal(optInNoInput.failureCategory, 'no_reply_action');
});

test('per-contact language/personality overrides and custom AI instruction apply cleanly', () => {
  const rules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    manualApprovalMode: false,
    language: 'banglish',
    personality: 'normal',
    enabledAppIds: ['signal', 'whatsapp'],
    contactRules: [
      {
        id: 'cr_boss',
        contactName: 'Boss',
        appId: 'signal',
        mode: 'allow',
        preferredLanguage: 'english',
        preferredPersonality: 'professional',
      },
    ],
  });

  const evalRes = evaluateIncomingMessage({
    rules,
    event: baseEvent({ packageName: 'org.thoughtcrime.securesms', sender: 'Boss', messagePreview: 'Status update?' }),
    history: [],
  });
  assert.equal(evalRes.language, 'english');
  assert.equal(evalRes.personality, 'professional');

  const prompt = buildSmartReplySystemPrompt({
    language: evalRes.language,
    personality: evalRes.personality,
    appName: 'Signal',
    customInstruction: 'Keep it concise and never commit to a deadline.',
  });
  assert.ok(prompt.includes('NEVER use robotic templates'));
  assert.ok(prompt.includes('Keep it concise and never commit to a deadline.'));
});

test('native Android files include Signal query, free-form RemoteInput validation, and capability inspection', () => {
  const manifest = fs.readFileSync(
    path.resolve('android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.ok(manifest.includes('org.thoughtcrime.securesms'));

  const listener = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt'),
    'utf8'
  );
  assert.ok(listener.includes('org.thoughtcrime.securesms'));
  assert.ok(listener.includes('getDetectedAppCapabilitiesJson'));
  assert.ok(listener.includes('allowFreeFormInput'));
  assert.ok(listener.includes('isOtherCompatibleAllowed'));
  assert.ok(listener.includes('foundChoiceOnlyRemoteInput'));

  const service = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaAutoReplyService.kt'),
    'utf8'
  );
  assert.ok(service.includes('KEY_ALLOW_OTHER_COMPATIBLE'));

  const plugin = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaAutomationPlugin.java'),
    'utf8'
  );
  assert.ok(plugin.includes('public void getDetectedAppCapabilities('));
  assert.ok(plugin.includes('allowOtherCompatible'));
});

test('opt-in Accessibility fallback enables non-RemoteInput apps safely with native guards', () => {
  assert.equal(DEFAULT_AUTO_REPLY_RULES.enableAccessibilityFallback, false);

  const imoEvent = baseEvent({
    packageName: 'com.imo.android.imoim',
    hasReplyAction: false,
    replyMechanism: 'NONE',
  });

  const withoutFallback = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    manualApprovalMode: false,
    enabledAppIds: ['imo'],
    enableAccessibilityFallback: false,
  });
  const resOff = evaluateIncomingMessage({ rules: withoutFallback, event: imoEvent, history: [] });
  assert.equal(resOff.status, 'pending');
  assert.equal(resOff.failureCategory, 'app_unsupported');

  const withFallback = normalizeAutoReplyRules({
    ...withoutFallback,
    enableAccessibilityFallback: true,
  });
  const resOn = evaluateIncomingMessage({ rules: withFallback, event: imoEvent, history: [] });
  assert.equal(resOn.action, 'ai_reply');
  assert.equal(resOn.status, 'replied');

  // OTP still strictly blocked even with Accessibility fallback enabled
  const otpRes = evaluateIncomingMessage({
    rules: withFallback,
    event: baseEvent({
      packageName: 'com.imo.android.imoim',
      hasReplyAction: false,
      replyMechanism: 'NONE',
      messagePreview: 'Your OTP code is 552211',
    }),
    history: [],
  });
  assert.equal(otpRes.action, 'ignore');
  assert.equal(otpRes.failureCategory, 'sensitive_message_blocked');

  const listener = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt'),
    'utf8'
  );
  assert.ok(listener.includes('openNotificationContentIntentDetailed'));

  const acc = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaAccessibilityService.java'),
    'utf8'
  );
  assert.ok(acc.includes('sendAutoReplyViaAccessibilityJson'));
  assert.ok(acc.includes('isKeyguardLocked'));
  assert.ok(acc.includes('isSearchLikeInput'));
  assert.ok(acc.includes('isSensitiveAuthPackage(expectedPkg)'));

  const plugin = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/faiza/ai/FaizaAutomationPlugin.java'),
    'utf8'
  );
  assert.ok(plugin.includes('public void sendAutoReplyViaAccessibility('));
});
