import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_AUTOMATION_PROVIDER_SETTINGS,
  DEFAULT_AUTOMATION_TASK_SETTINGS,
  DEFAULT_AUTO_REPLY_RULES,
  DEFAULT_SIGNATURE_TEXT,
  normalizeAutoReplyRules,
  type IncomingMessageEvent,
} from '../src/types/autoReply.ts';
import {
  computeAppCompatibilityStatus,
  getMessagingAdapterById,
  selectBestExecutionStrategy,
} from '../src/services/autoReply/appAdapters.ts';
import { evaluateIncomingMessage } from '../src/services/autoReply/ruleEngine.ts';
import { buildNativeSyncPayload } from '../src/services/autoReply/autoReplyOrchestrator.ts';

function makeEvent(overrides: Partial<IncomingMessageEvent> = {}): IncomingMessageEvent {
  return {
    notificationKey: 'notif-40-1',
    packageName: 'com.whatsapp',
    sender: 'Rafiq',
    messagePreview: 'Salam vai, ajke kemon achen?',
    timestamp: Date.now(),
    hasReplyAction: true,
    replyMechanism: 'REMOTE_INPUT',
    isGroup: false,
    contentHidden: false,
    isSensitive: false,
    isSuspicious: false,
    cooldownActive: false,
    ...overrides,
  };
}

test('4.0 defaults preserve all safety & signature invariants', () => {
  assert.equal(DEFAULT_AUTO_REPLY_RULES.signatureEnabled, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.signatureText, DEFAULT_SIGNATURE_TEXT);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.maxTaskSteps, 25);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.taskSettings.maxSteps, 25);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.manualApprovalMode, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.autoReplyMode, 'MANUAL_APPROVAL');
  assert.equal(DEFAULT_AUTO_REPLY_RULES.masterAppAutomationEnabled, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreGroupChats, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.ignoreOtpAndSecurity, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.allowSavageMode, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.consentAccepted, false);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.financialProtectionEnabled, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.sensitiveMessageApproval, true);
  assert.equal(DEFAULT_AUTO_REPLY_RULES.contextWindowSize, 4);
  assert.equal(DEFAULT_AUTOMATION_PROVIDER_SETTINGS.primaryProvider, 'gemini');
  assert.equal(DEFAULT_AUTOMATION_PROVIDER_SETTINGS.secondaryProvider, 'deepseek');
  assert.equal(Object.keys(DEFAULT_AUTOMATION_TASK_SETTINGS).length, 14);
});

test('computeAppCompatibilityStatus never falsely reports FULL SUPPORT', () => {
  const whatsapp = getMessagingAdapterById('whatsapp')!;
  const imo = getMessagingAdapterById('imo')!;

  // Web environment -> PERMISSION REQUIRED
  assert.equal(
    computeAppCompatibilityStatus({
      adapter: whatsapp,
      notificationAccessGranted: true,
      accessibilityConnected: true,
      hasLiveRemoteInput: true,
      isNativeAndroid: false,
    }),
    'PERMISSION REQUIRED'
  );

  // Native Android without Notification Access -> PERMISSION REQUIRED
  assert.equal(
    computeAppCompatibilityStatus({
      adapter: whatsapp,
      notificationAccessGranted: false,
      accessibilityConnected: true,
      hasLiveRemoteInput: true,
      isNativeAndroid: true,
    }),
    'PERMISSION REQUIRED'
  );

  // Native + Notification Access + RemoteInput without Accessibility -> PARTIAL SUPPORT
  assert.equal(
    computeAppCompatibilityStatus({
      adapter: whatsapp,
      notificationAccessGranted: true,
      accessibilityConnected: false,
      hasLiveRemoteInput: true,
      isNativeAndroid: true,
    }),
    'PARTIAL SUPPORT'
  );

  // Native + Notification Access + RemoteInput + Accessibility -> FULL SUPPORT
  assert.equal(
    computeAppCompatibilityStatus({
      adapter: whatsapp,
      notificationAccessGranted: true,
      accessibilityConnected: true,
      hasLiveRemoteInput: true,
      isNativeAndroid: true,
    }),
    'FULL SUPPORT'
  );

  // IMO detection-only -> NEVER FULL SUPPORT
  assert.equal(
    computeAppCompatibilityStatus({
      adapter: imo,
      notificationAccessGranted: true,
      accessibilityConnected: true,
      hasLiveRemoteInput: false,
      isNativeAndroid: true,
      accessibilityFallbackOptIn: true,
    }),
    'LIMITED SUPPORT'
  );
});

test('selectBestExecutionStrategy safely downgrades unavailable methods', () => {
  const whatsapp = getMessagingAdapterById('whatsapp')!;
  const imo = getMessagingAdapterById('imo')!;

  // Requested remote_input with permission -> remote_input
  assert.equal(
    selectBestExecutionStrategy({
      requested: 'remote_input',
      adapter: whatsapp,
      notificationAccessGranted: true,
      accessibilityConnected: false,
      hasLiveRemoteInput: true,
    }),
    'remote_input'
  );

  // Requested remote_input on IMO without live RemoteInput and no fallback -> manual_fallback
  assert.equal(
    selectBestExecutionStrategy({
      requested: 'remote_input',
      adapter: imo,
      notificationAccessGranted: true,
      accessibilityConnected: false,
      hasLiveRemoteInput: false,
      allowAccessibilityFallback: false,
    }),
    'manual_fallback'
  );

  // Auto fallback to accessibility only when connected AND opted in
  assert.equal(
    selectBestExecutionStrategy({
      adapter: imo,
      notificationAccessGranted: true,
      accessibilityConnected: true,
      hasLiveRemoteInput: false,
      allowAccessibilityFallback: true,
    }),
    'accessibility'
  );
});

test('ruleEngine honors 4-way autoReplyMode, per-app toggles, and expanded contact rules', () => {
  // OFF mode ignores even when masterEnabled is true
  const offRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    autoReplyMode: 'OFF',
    consentAccepted: true,
  });
  const offRes = evaluateIncomingMessage({ rules: offRules, event: makeEvent(), history: [] });
  assert.equal(offRes.action, 'ignore');

  // CUSTOM_RULES returns default custom reply
  const customRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    autoReplyMode: 'CUSTOM_RULES',
    manualApprovalMode: false,
    consentAccepted: true,
    defaultCustomReply: 'I will get back shortly.',
  });
  const customRes = evaluateIncomingMessage({ rules: customRules, event: makeEvent(), history: [] });
  assert.equal(customRes.action, 'custom_reply');
  assert.equal(customRes.customReplyText, 'I will get back shortly.');

  // Per-app aiReplyEnabled: false skips AI when no custom rule matches
  const noAiRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    autoReplyMode: 'SMART_AUTO_REPLY',
    manualApprovalMode: false,
    consentAccepted: true,
    perAppSettings: {
      whatsapp: { aiReplyEnabled: false },
    },
  });
  const noAiRes = evaluateIncomingMessage({ rules: noAiRules, event: makeEvent(), history: [] });
  assert.equal(noAiRes.action, 'ignore');

  // Per-app groupReplyEnabled: true allows group replies explicitly
  const groupOkRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    autoReplyMode: 'SMART_AUTO_REPLY',
    manualApprovalMode: false,
    consentAccepted: true,
    ignoreGroupChats: true,
    perAppSettings: {
      whatsapp: { groupReplyEnabled: true },
    },
  });
  const groupOkRes = evaluateIncomingMessage({
    rules: groupOkRules,
    event: makeEvent({ isGroup: true }),
    history: [],
  });
  assert.equal(groupOkRes.action, 'ai_reply');

  // Contact rule blockAutomation blocks sender
  const blockAutoRules = normalizeAutoReplyRules({
    ...DEFAULT_AUTO_REPLY_RULES,
    masterEnabled: true,
    autoReplyMode: 'SMART_AUTO_REPLY',
    manualApprovalMode: false,
    consentAccepted: true,
    contactRules: [
      {
        id: 'cr_1',
        contactName: 'Rafiq',
        appId: 'whatsapp',
        mode: 'allow',
        blockAutomation: true,
      },
    ],
  });
  const blockAutoRes = evaluateIncomingMessage({ rules: blockAutoRules, event: makeEvent(), history: [] });
  assert.equal(blockAutoRes.action, 'ignore');
  assert.equal(blockAutoRes.failureCategory, 'contact_excluded');
});

test('normalizeAutoReplyRules clamps taskSettings, providerSettings, and keeps chain ordered', () => {
  const normalized = normalizeAutoReplyRules({
    contextWindowSize: 99,
    taskSettings: {
      maxSteps: 999,
      maxRetries: -3,
      retryDelayMs: 50,
      taskTimeoutMs: 9999999,
      defaultPriority: 'high',
      queueLimit: 500,
      executionVerification: false,
      selfHealingRecovery: true,
      screenshotAnalysis: true,
      aiPlanning: true,
      pauseBetweenStepsMs: 9000,
      waitForUiStability: true,
      stopOnFailure: true,
      resumeRecoverableTasks: false,
    },
    providerSettings: {
      primaryProvider: 'deepseek',
      secondaryProvider: 'gemini',
      fallbackChain: ['groq', 'deepseek'],
      timeoutMs: 1000,
      retryAttempts: 99,
      rateLimitHandling: 'backoff_retry',
      errorHandling: 'manual_review',
    },
  });

  assert.equal(normalized.contextWindowSize, 12);
  assert.equal(normalized.maxTaskSteps, 50);
  assert.equal(normalized.taskSettings.maxSteps, 50);
  assert.equal(normalized.taskSettings.maxRetries, 0);
  assert.equal(normalized.taskSettings.retryDelayMs, 200);
  assert.equal(normalized.taskSettings.taskTimeoutMs, 300000);
  assert.equal(normalized.taskSettings.queueLimit, 200);
  assert.equal(normalized.taskSettings.pauseBetweenStepsMs, 5000);
  assert.equal(normalized.providerSettings.primaryProvider, 'deepseek');
  assert.equal(normalized.providerSettings.secondaryProvider, 'gemini');
  assert.deepEqual(normalized.providerSettings.fallbackChain, ['deepseek', 'gemini', 'groq']);
  assert.equal(normalized.providerSettings.timeoutMs, 3000);
  assert.equal(normalized.providerSettings.retryAttempts, 5);
});

test('buildNativeSyncPayload and FaizaAutoReplyService.kt stay in sync with zero Log.d leaks', () => {
  const payload = buildNativeSyncPayload(DEFAULT_AUTO_REPLY_RULES, 'Keep polite.');
  assert.equal(payload.masterAppAutomationEnabled, true);
  assert.equal(payload.autoReplyMode, 'MANUAL_APPROVAL');
  assert.equal(payload.contextWindowSize, 4);
  assert.equal(payload.sensitiveMessageApproval, true);
  assert.equal(payload.financialProtectionEnabled, true);
  assert.equal(payload.smartDelayEnabled, true);

  const ktPath = path.resolve('android/app/src/main/java/com/faiza/ai/FaizaAutoReplyService.kt');
  const kt = fs.readFileSync(ktPath, 'utf8');
  assert.ok(!kt.includes('Log.d('), 'FaizaAutoReplyService.kt must not contain Log.d(');
  assert.ok(kt.includes('masterAppAutomationEnabled'));
  assert.ok(kt.includes('autoReplyMode'));
  assert.ok(kt.includes('contextWindowSize'));
});

test('UniversalHub 4.0 UI avoids window.alert, window.confirm, and dangerouslySetInnerHTML', () => {
  const hubDir = path.resolve('src/components/Automation/UniversalHub');
  for (const file of fs.readdirSync(hubDir)) {
    const src = fs.readFileSync(path.join(hubDir, file), 'utf8');
    assert.ok(!src.includes('window.alert('), `${file} must not call window.alert(`);
    assert.ok(!src.includes('window.confirm('), `${file} must not call window.confirm(`);
    assert.ok(!src.includes('dangerouslySetInnerHTML'), `${file} must not use dangerouslySetInnerHTML`);
  }
});
