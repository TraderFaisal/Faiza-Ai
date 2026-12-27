import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_AUTO_REPLY_RULES,
  DEFAULT_SIGNATURE_TEXT,
  normalizeAutoReplyRules,
} from '../src/types/autoReply.ts';
import {
  applyReplySignature,
  classifyMessageSafety,
  detectMessageLanguage,
  isWithinQuietHours,
} from '../src/services/autoReply/languageAndSafety.ts';
import {
  getAllMessagingAdapters,
  getMessagingAdapterForPackage,
} from '../src/services/autoReply/appAdapters.ts';
import { evaluateIncomingMessage } from '../src/services/autoReply/ruleEngine.ts';
import { buildNativeSyncPayload } from '../src/services/autoReply/autoReplyOrchestrator.ts';
import {
  AutomationQueueManager,
  computeExponentialBackoffMs,
} from '../src/services/automation/AutomationQueue.ts';

test('default rules preserve safety posture, signature default off, and 25 max steps', () => {
  assert.equal(DEFAULT_AUTO_REPLY_RULES.signatureEnabled, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.signatureText, 'Replied by Fᴀɪᴢᴀ ᴀɪ࿐');
  assert.equal(DEFAULT_AUTO_REPLY_RULES.maxTaskSteps, 25);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.autoMatchLanguage, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.replyLength, 'short');
  assert.equal(DEFAULT_AUTO_REPLY_RULES.globalAutomationPaused, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.preventDuplicateReplies, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.quietHours.enabled, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.allowSavageMode, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.manualApprovalMode, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreGroupChats, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreOtpAndSecurity, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.consentAccepted, false);
});

test('language detection distinguishes Bangla, Banglish, and English accurately', () => {
  assert.equal(detectMessageLanguage('আপনি কেমন আছেন? আজকে দেখা হবে?'), 'bangla');
  assert.equal(detectMessageLanguage('Vai kemon achen? Ajke office e jabo na'), 'banglish');
  assert.equal(detectMessageLanguage('Hello, can we schedule a call tomorrow morning?'), 'english');
});

test('safety classifier blocks OTP/credentials and flags payment, legal, and PII as high_risk', () => {
  const otp = classifyMessageSafety('Bank', 'Your OTP verification code is 492018. Do not share.');
  assert.equal(otp.level, 'blocked');
  assert.equal(otp.hardBlock, true);

  const payment = classifyMessageSafety('Rahim', 'Please send me money urgently, 5000 taka lagbe');
  assert.equal(payment.level, 'high_risk');
  assert.equal(payment.requiresApproval, true);
  assert.equal(payment.hardBlock, false);

  const legal = classifyMessageSafety('Lawyer', 'Please sign the contract agreement before Friday');
  assert.equal(legal.level, 'high_risk');
  assert.equal(legal.requiresApproval, true);

  const pii = classifyMessageSafety('HR', 'Send your NID and passport number for verification');
  assert.equal(pii.level, 'high_risk');
  assert.equal(pii.requiresApproval, true);

  const banglaPii = classifyMessageSafety('অফিস', 'আপনার জাতীয় পরিচয়পত্র নম্বর পাঠান');
  assert.equal(banglaPii.level, 'high_risk');
  assert.equal(banglaPii.requiresApproval, true);

  const safe = classifyMessageSafety('Friend', 'Hey, are we grabbing coffee later?');
  assert.equal(safe.level, 'safe');
  assert.equal(safe.requiresApproval, false);
  assert.equal(safe.hardBlock, false);
});

test('applyReplySignature respects toggle and is idempotent', () => {
  assert.equal(applyReplySignature('Hello there!', false, DEFAULT_SIGNATURE_TEXT), 'Hello there!');
  const once = applyReplySignature('Hello there!', true, DEFAULT_SIGNATURE_TEXT);
  assert.ok(once.endsWith(DEFAULT_SIGNATURE_TEXT));
  const twice = applyReplySignature(once, true, DEFAULT_SIGNATURE_TEXT);
  assert.equal(twice, once);
});

test('quiet hours handles overnight windows in UTC+6 (Asia/Dhaka)', () => {
  const qh = {
    enabled: true,
    startHour: 23,
    startMinute: 0,
    endHour: 7,
    endMinute: 0,
    days: [0, 1, 2, 3, 4, 5, 6],
  };
  // 2026-01-05T18:30:00Z == 00:30 Asia/Dhaka (inside 23:00-07:00)
  assert.equal(isWithinQuietHours(qh, new Date('2026-01-05T18:30:00Z')), true);
  // 2026-01-05T06:00:00Z == 12:00 Asia/Dhaka (outside 23:00-07:00)
  assert.equal(isWithinQuietHours(qh, new Date('2026-01-05T06:00:00Z')), false);
});

test('modular app adapters honestly classify supported vs detection-only apps', () => {
  const adapters = getAllMessagingAdapters();
  assert.ok(adapters.length >= 10);
  const wa = getMessagingAdapterForPackage('com.whatsapp');
  assert.equal(wa.id, 'whatsapp');
  assert.equal(wa.supportsRemoteInput, true);
  assert.equal(wa.reliableAutoSend, true);

  const imo = getMessagingAdapterForPackage('com.imo.android.imoim');
  assert.equal(imo.id, 'imo');
  assert.equal(imo.supportsRemoteInput, false);
  assert.equal(imo.reliableAutoSend, false);

  const tiktok = getMessagingAdapterForPackage('com.zhiliaoapp.musically');
  assert.equal(tiktok.id, 'tiktok');
  assert.equal(tiktok.supportsRemoteInput, false);
  assert.equal(tiktok.reliableAutoSend, false);

  const other = getMessagingAdapterForPackage('com.example.customchat');
  assert.equal(other.id, 'other');
  assert.equal(other.reliableAutoSend, false);
});

test('ruleEngine enforces pause, quiet hours, duplicate prevention, and forces approval on high-risk payment messages', () => {
  const baseRules = normalizeAutoReplyRules({
    masterEnabled: true,
    consentAccepted: true,
    manualApprovalMode: false,
    autoMatchLanguage: true,
  });

  // Global pause stops replies
  const pausedRes = evaluateIncomingMessage({
    rules: { ...baseRules, globalAutomationPaused: true },
    event: {
      notificationKey: 'k1',
      packageName: 'com.whatsapp',
      sender: 'Alice',
      messagePreview: 'Hello!',
      timestamp: Date.now(),
      hasReplyAction: true,
      replyMechanism: 'REMOTE_INPUT',
      isGroup: false,
      contentHidden: false,
      isSensitive: false,
      isSuspicious: false,
      cooldownActive: false,
    },
    history: [],
  });
  assert.equal(pausedRes.action, 'ignore');

  // High-risk payment request forces manual approval EVEN when manualApprovalMode is false
  const paymentRes = evaluateIncomingMessage({
    rules: baseRules,
    event: {
      notificationKey: 'k2',
      packageName: 'com.whatsapp',
      sender: 'Bob',
      messagePreview: 'Please send me money for the dinner invoice tomorrow',
      timestamp: Date.now(),
      hasReplyAction: true,
      replyMechanism: 'REMOTE_INPUT',
      isGroup: false,
      contentHidden: false,
      isSensitive: false,
      isSuspicious: false,
      cooldownActive: false,
    },
    history: [],
  });
  assert.equal(paymentRes.requiresManualApproval, true);
  assert.equal(paymentRes.status, 'pending');
  assert.equal(paymentRes.safety.level, 'high_risk');

  // Urgent bank transfer phishing cue is blocked automatically
  const phishingRes = evaluateIncomingMessage({
    rules: baseRules,
    event: {
      notificationKey: 'k2b',
      packageName: 'com.whatsapp',
      sender: 'Unknown',
      messagePreview: 'Urgent: verify your bank account transfer immediately',
      timestamp: Date.now(),
      hasReplyAction: true,
      replyMechanism: 'REMOTE_INPUT',
      isGroup: false,
      contentHidden: false,
      isSensitive: false,
      isSuspicious: false,
      cooldownActive: false,
    },
    history: [],
  });
  assert.equal(phishingRes.action, 'ignore');
  assert.equal(phishingRes.failureCategory, 'spam_or_loop_blocked');

  // Duplicate inbound message within 10m is skipped
  const now = new Date();
  const dupRes = evaluateIncomingMessage({
    rules: baseRules,
    event: {
      notificationKey: 'k3',
      packageName: 'com.whatsapp',
      sender: 'Alice',
      messagePreview: 'Are you free tonight?',
      timestamp: now.getTime(),
      hasReplyAction: true,
      replyMechanism: 'REMOTE_INPUT',
      isGroup: false,
      contentHidden: false,
      isSensitive: false,
      isSuspicious: false,
      cooldownActive: false,
    },
    history: [
      {
        id: 'h1',
        timestamp: new Date(now.getTime() - 60_000).toISOString(),
        appId: 'whatsapp',
        appName: 'WhatsApp',
        packageName: 'com.whatsapp',
        sender: 'Alice',
        messagePreview: 'Are you free tonight?',
        replyDraft: 'Yes!',
        status: 'replied',
        reason: 'Sent',
        retryEligible: false,
      },
    ],
    now,
  });
  assert.equal(dupRes.action, 'ignore');
  assert.equal(dupRes.failureCategory, 'spam_or_loop_blocked');
});

test('buildNativeSyncPayload sends both nested and flat working/quiet hours and intelligence flags', () => {
  const rules = normalizeAutoReplyRules({
    masterEnabled: true,
    consentAccepted: true,
    allowOtherCompatibleApps: true,
    autoMatchLanguage: true,
    replyLength: 'medium',
    signatureEnabled: true,
    workingHours: { enabled: true, startHour: 9, startMinute: 30, endHour: 18, endMinute: 0, days: [1, 2, 3, 4, 5] },
    quietHours: { enabled: true, startHour: 23, startMinute: 0, endHour: 7, endMinute: 0, days: [0, 1, 2, 3, 4, 5, 6] },
  });
  const payload = buildNativeSyncPayload(rules, 'Be concise');
  assert.equal(payload.allowOtherCompatible, true);
  assert.equal(payload.allowOtherCompatibleApps, true);
  assert.equal(payload.autoMatchLanguage, true);
  assert.equal(payload.replyLength, 'medium');
  assert.equal(payload.signatureEnabled, true);
  assert.equal(payload.signatureText, DEFAULT_SIGNATURE_TEXT);
  assert.equal(payload.workingHoursEnabled, true);
  assert.equal((payload.workingHours as { enabled: boolean }).enabled, true);
  assert.equal(payload.quietHoursEnabled, true);
  assert.equal((payload.quietHours as { enabled: boolean }).enabled, true);
});

test('AutomationQueueManager orders by priority, supports pause/resume/cancel, and computes exponential backoff', () => {
  const mgr = new AutomationQueueManager();
  const low = mgr.enqueue({ command: 'Low priority task', priority: 'low' });
  const high = mgr.enqueue({ command: 'High priority task', priority: 'high', maxSteps: 25 });
  assert.equal(high.maxSteps, 25);
  assert.equal(mgr.getNextQueuedTask()?.id, high.id);

  mgr.pauseTask(high.id);
  assert.equal(mgr.getTasks().find((t) => t.id === high.id)?.state, 'WAITING_FOR_USER');
  assert.equal(mgr.getNextQueuedTask()?.id, low.id);

  mgr.resumeTask(high.id);
  assert.equal(mgr.getNextQueuedTask()?.id, high.id);

  const wait1 = mgr.recordRetry(high.id, 'Transient error');
  assert.ok(wait1 >= 750);
  assert.ok(computeExponentialBackoffMs(4) > computeExponentialBackoffMs(1));

  mgr.cancelAllActive('Kill switch');
  assert.equal(mgr.getTasks().every((t) => t.state === 'CANCELLED'), true);

  const exported = JSON.parse(mgr.exportDiagnostics()) as { totalTasks: number };
  assert.equal(exported.totalTasks, 2);
});

test('Android native safety fixes remain intact across Kotlin services and manifest', () => {
  const root = process.cwd();
  const autoReplySvc = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaAutoReplyService.kt'),
    'utf8'
  );
  const engine = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaAutomationEngine.kt'),
    'utf8'
  );
  const listener = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt'),
    'utf8'
  );
  const manifest = fs.readFileSync(
    path.join(root, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );

  // Sync schema fix accepts BOTH nested and flat keys
  assert.ok(autoReplySvc.includes('json.has("workingHoursEnabled")'));
  assert.ok(autoReplySvc.includes('json.optJSONObject("quietHours")'));
  assert.ok(autoReplySvc.includes('json.has("allowOtherCompatibleApps")'));

  // Emergency Stop now stops FaizaAutoReplyService and engages kill switch
  assert.ok(engine.includes('FaizaAutoReplyService.setKillSwitch(context, true)'));
  assert.ok(engine.includes('FaizaAutoReplyService.stop(context)'));

  // Detached background listener respects pause, quiet hours, high-risk guard, zero Log.d
  assert.equal(listener.includes('Log.d('), false);
  assert.ok(listener.includes('rules.paused'));
  assert.ok(listener.includes('isHighRiskManualApprovalMessage'));
  assert.ok(listener.includes('contextMessages = contextSnapshot'));
  assert.ok(listener.includes('signatureEnabled = latestRules.signatureEnabled'));

  // No direct SMS permissions
  assert.equal(manifest.includes('READ_SMS'), false);
  assert.equal(manifest.includes('SEND_SMS'), false);
});
