import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalNotificationSummary,
  checkReplyEligibility,
  classifyNotificationLocally,
  computeNotificationStats,
  evaluateNotificationRule,
  formatReplyWithAttribution,
  maskSensitiveContent,
  matchesInboxFilter,
  parseNotificationVoiceCommand,
  resolveSummaryWindowBounds,
} from '../src/services/notificationIntelligence/classifierAndRules.ts';
import {
  DEFAULT_ATTRIBUTION_TEXT,
  DEFAULT_NOTIFICATION_SETTINGS,
  normalizeNotificationSettings,
  type NotificationRecord,
  type NotificationRule,
} from '../src/types/notificationIntelligence.ts';

function makeRecord(overrides: Partial<NotificationRecord> = {}): NotificationRecord {
  const nowMs = Date.now();
  return {
    id: 'rec_1',
    externalKey: 'ext_1',
    packageName: 'com.whatsapp',
    appId: 'whatsapp',
    appName: 'WhatsApp',
    sender: 'Rahim',
    title: 'Rahim',
    messagePreview: 'Hello, are we meeting at 5pm?',
    wasMasked: false,
    isGroup: false,
    timestamp: new Date(nowMs).toISOString(),
    receivedAtMs: nowMs,
    category: 'important',
    confidence: 0.8,
    priority: 'high',
    safetyLevel: 'safe',
    isRead: false,
    isArchived: false,
    isPriorityPinned: false,
    isSilent: false,
    supportsRemoteInput: true,
    replyStatus: 'none',
    fingerprint: 'fp_1',
    source: 'android_listener',
    ...overrides,
  };
}

describe('FAIZA Notification Intelligence Core', () => {
  it('masks OTP codes, card numbers, passwords, and API keys before storage or AI', () => {
    const otp = maskSensitiveContent('Your OTP code is 482910. Do not share.');
    assert.equal(otp.wasMasked, true);
    assert.ok(!otp.maskedText.includes('482910'));
    assert.ok(otp.categories.includes('otp_or_pin'));

    const card = maskSensitiveContent('Payment card 4532 1234 5678 9012 charged');
    assert.equal(card.wasMasked, true);
    assert.ok(!card.maskedText.includes('1234 5678'));
    assert.ok(card.maskedText.endsWith('9012 charged'));

    const token = maskSensitiveContent('Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
    assert.equal(token.wasMasked, true);
    assert.ok(token.maskedText.includes('[REDACTED TOKEN]'));

    const clean = maskSensitiveContent('Hey, coffee at 4pm?');
    assert.equal(clean.wasMasked, false);
    assert.equal(clean.maskedText, 'Hey, coffee at 4pm?');
  });

  it('classifies security, financial, spam, business, urgent, and uncertain messages conservatively', () => {
    const sec = classifyNotificationLocally({
      packageName: 'com.android.mms',
      appName: 'SMS',
      sender: 'Google',
      messageText: '482910 is your verification code.',
    });
    assert.equal(sec.category, 'security');
    assert.equal(sec.priority, 'urgent');
    assert.equal(sec.analysis.replyNecessary, false);

    const fin = classifyNotificationLocally({
      packageName: 'com.bKash.customerapp',
      appName: 'bKash',
      sender: 'bKash',
      messageText: 'Your account has been credited BDT 5000.',
    });
    assert.equal(fin.category, 'financial');
    assert.equal(fin.analysis.replyNecessary, false);

    const spam = classifyNotificationLocally({
      packageName: 'com.android.mms',
      appName: 'SMS',
      sender: 'PromoX',
      messageText: 'Congratulations! You won a lottery prize. Claim now https://bit.ly/fake',
    });
    assert.equal(spam.category, 'spam_like');
    assert.equal(spam.priority, 'low');

    const biz = classifyNotificationLocally({
      packageName: 'com.google.android.gm',
      appId: 'gmail',
      appName: 'Gmail',
      sender: 'Manager',
      messageText: 'Please review the client proposal invoice before tomorrow meeting.',
    });
    assert.equal(biz.category, 'business');
    assert.equal(biz.analysis.businessRelevance, 'high');

    const urgent = classifyNotificationLocally({
      packageName: 'com.whatsapp',
      appId: 'whatsapp',
      appName: 'WhatsApp',
      sender: 'Admin',
      messageText: 'URGENT: production server down right now!',
    });
    assert.equal(urgent.category, 'urgent');
    assert.equal(urgent.priority, 'urgent');

    const vague = classifyNotificationLocally(
      {
        packageName: 'com.example.misc',
        appName: 'System',
        sender: 'Alert',
        messageText: 'Sync finished.',
      },
      { confidenceThreshold: 0.7 }
    );
    assert.equal(vague.category, 'uncertain');
    assert.equal(vague.analysis.actionRequired, false);
    assert.equal(vague.analysis.replyNecessary, false);
  });

  it('prevents auto-replies to OTP, financial, spam, expired, and self/loop messages', () => {
    assert.equal(checkReplyEligibility(makeRecord({ category: 'security' })).allowed, false);
    assert.equal(checkReplyEligibility(makeRecord({ category: 'financial' })).allowed, false);
    assert.equal(
      checkReplyEligibility(makeRecord({ category: 'promotional' }), { isAutoSend: true }).allowed,
      false
    );
    assert.equal(
      checkReplyEligibility(makeRecord({ category: 'uncertain' }), { isAutoSend: true }).allowed,
      false
    );
    assert.equal(
      checkReplyEligibility(makeRecord({ messagePreview: `Thanks! ${DEFAULT_ATTRIBUTION_TEXT}` })).allowed,
      false
    );
    assert.equal(
      checkReplyEligibility(makeRecord({ replyStatus: 'expired' })).blockedStatus,
      'expired'
    );
    assert.equal(checkReplyEligibility(makeRecord()).allowed, true);
  });

  it('appends reply attribution ONLY when enabled and never duplicates it', () => {
    const off = formatReplyWithAttribution('On my way!', {
      replyAttributionEnabled: false,
      replyAttributionText: DEFAULT_ATTRIBUTION_TEXT,
    });
    assert.equal(off, 'On my way!');

    const on = formatReplyWithAttribution('On my way!', {
      replyAttributionEnabled: true,
      replyAttributionText: DEFAULT_ATTRIBUTION_TEXT,
    });
    assert.ok(on.includes(DEFAULT_ATTRIBUTION_TEXT));

    const already = formatReplyWithAttribution(on, {
      replyAttributionEnabled: true,
      replyAttributionText: DEFAULT_ATTRIBUTION_TEXT,
    });
    assert.equal(already, on);
  });

  it('enforces explicit consent gate before enabling unattended auto-reply', () => {
    const defaults = normalizeNotificationSettings(undefined);
    assert.equal(defaults.autoReplyEnabled, false);
    assert.equal(defaults.autoReplyConsentAccepted, false);
    assert.equal(defaults.speakSensitiveContent, false);

    const denied = normalizeNotificationSettings({
      autoReplyEnabled: true,
      autoReplyConsentAccepted: false,
    });
    assert.equal(denied.autoReplyEnabled, false);

    const allowed = normalizeNotificationSettings({
      autoReplyEnabled: true,
      autoReplyConsentAccepted: true,
    });
    assert.equal(allowed.autoReplyEnabled, true);
    assert.equal(DEFAULT_NOTIFICATION_SETTINGS.maskSensitiveContent, true);
  });

  it('evaluates rules accurately and blocks unsafe auto-send actions on financial/security items', () => {
    const rule: NotificationRule = {
      id: 'r1',
      name: 'Urgent Client Rule',
      description: '',
      enabled: true,
      conditions: {
        appIds: ['whatsapp'],
        contactQuery: 'rahim',
        keywords: ['invoice', 'meeting'],
        categories: [],
        priorities: [],
        timeRangeEnabled: false,
        startHour: 9,
        startMinute: 0,
        endHour: 22,
        endMinute: 0,
      },
      actions: ['mark_priority', 'send_reply_if_permitted'],
      replyStyle: 'professional',
      triggerCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const safeMatch = evaluateNotificationRule(rule, makeRecord());
    assert.equal(safeMatch.matched, true);
    assert.ok(safeMatch.actionsTriggered.includes('mark_priority'));
    assert.ok(safeMatch.actionsTriggered.includes('send_reply_if_permitted'));

    const financialMatch = evaluateNotificationRule(
      rule,
      makeRecord({ category: 'financial', messagePreview: 'bKash invoice meeting paid' })
    );
    assert.equal(financialMatch.matched, true);
    assert.ok(financialMatch.actionsTriggered.includes('mark_priority'));
    assert.ok(!financialMatch.actionsTriggered.includes('send_reply_if_permitted'));

    const wrongApp = evaluateNotificationRule(rule, makeRecord({ appId: 'telegram' }));
    assert.equal(wrongApp.matched, false);
  });

  it('computes honest stats, inbox filters, summary windows, and local digests from real records', () => {
    const recs = [
      makeRecord({ id: '1', category: 'urgent', priority: 'urgent', replyStatus: 'sent', isRead: false }),
      makeRecord({ id: '2', category: 'business', priority: 'high', appId: 'gmail', appName: 'Gmail', fingerprint: 'fp_dup' }),
      makeRecord({ id: '3', category: 'business', priority: 'high', appId: 'gmail', appName: 'Gmail', fingerprint: 'fp_dup', isRead: true }),
      makeRecord({ id: '4', category: 'security', priority: 'urgent', fingerprint: 'fp_sec', wasMasked: true, safetyLevel: 'blocked' }),
    ];

    const stats = computeNotificationStats(recs);
    assert.equal(stats.total, 4);
    assert.equal(stats.unread, 3);
    assert.equal(stats.aiRepliesSent, 1);
    assert.equal(stats.sensitiveBlocked, 1);
    assert.equal(stats.appBreakdown.find((a) => a.appId === 'gmail')?.count, 2);

    assert.equal(matchesInboxFilter(recs[3], 'otp_security'), true);
    assert.equal(matchesInboxFilter(recs[1], 'business'), true);
    assert.equal(matchesInboxFilter(recs[0], 'urgent'), true);

    const bounds = resolveSummaryWindowBounds('1h');
    assert.ok(bounds.toMs - bounds.fromMs >= 3_599_000);

    const digest = buildLocalNotificationSummary(
      recs,
      'today',
      new Date(bounds.fromMs).toISOString(),
      new Date(bounds.toMs).toISOString(),
      'bangla'
    );
    assert.equal(digest.totalAnalyzed, 4);
    assert.equal(digest.unreadCount, 3);
    assert.ok(digest.repeatedNotifications.length === 1);
    assert.ok(digest.headline.includes('4টি'));
  });

  it('parses all supported English and Banglish voice commands', () => {
    assert.equal(parseNotificationVoiceCommand('FAIZA, read my notifications').action, 'read_notifications');
    assert.equal(parseNotificationVoiceCommand('FAIZA, summarize my notifications').action, 'summarize_notifications');
    assert.equal(parseNotificationVoiceCommand('FAIZA, read my important messages').action, 'read_important');
    assert.equal(parseNotificationVoiceCommand('FAIZA, reply to the latest WhatsApp message').action, 'reply_latest_whatsapp');
    assert.equal(parseNotificationVoiceCommand('FAIZA, mute promotional notifications').action, 'mute_promotional');
    assert.equal(parseNotificationVoiceCommand('FAIZA, show my unread notifications').action, 'show_unread');
    assert.equal(parseNotificationVoiceCommand('FAIZA, pause notification intelligence').action, 'pause_intelligence');
    assert.equal(parseNotificationVoiceCommand('FAIZA, resume notification intelligence').action, 'resume_intelligence');
  });

  it('summarizes personal, financial, and normal notifications even without urgent or business items', () => {
    const recs = [
      makeRecord({ id: 'p1', category: 'personal', priority: 'normal', sender: 'Tania', messagePreview: 'Ajke sondhay dekha korbo?' }),
      makeRecord({ id: 'f1', category: 'financial', priority: 'high', appId: 'bkash', appName: 'bKash', sender: 'bKash', messagePreview: 'Received BDT 1500 from Kamal.' }),
      makeRecord({ id: 'n1', category: 'normal', priority: 'low', appId: 'telegram', appName: 'Telegram', sender: 'Tech Group', messagePreview: 'New article shared.' }),
    ];
    const bounds = resolveSummaryWindowBounds('today');
    const digest = buildLocalNotificationSummary(
      recs,
      'today',
      new Date(bounds.fromMs).toISOString(),
      new Date(bounds.toMs).toISOString(),
      'bangla'
    );
    assert.equal(digest.totalAnalyzed, 3);
    assert.ok(digest.importantMessages.length >= 2, 'Should surface personal/financial notifications in digest');
    assert.ok(digest.headline.includes('3টি'));
    assert.ok(digest.suggestedActions.length >= 1);
  });
});
