import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { planDeterministic, looksLikeDeviceControlCommand } from '../src/services/automation/TaskPlanner.ts';
import { TaskVerifier } from '../src/services/automation/TaskVerifier.ts';
import { DeviceAutomationBridge } from '../src/services/automation/DeviceAutomationBridge.ts';
import { containsSensitiveSecret, sanitizeMessageForStorage } from '../src/services/autoReply/ruleEngine.ts';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('AndroidManifest declares messaging queries, stopWithTask=false, and FaizaBootReceiver', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  for (const pkg of ['com.whatsapp', 'com.whatsapp.w4b', 'org.telegram.messenger', 'org.telegram.plus', 'com.facebook.orca', 'com.facebook.lite', 'com.imo.android.imoim', 'com.imo.android.imoim.beta', 'org.thoughtcrime.securesms']) {
    assert.ok(manifest.includes(`android:name="${pkg}"`), `Missing <queries> package ${pkg}`);
  }
  assert.ok(manifest.includes('android:scheme="smsto"'), 'Missing smsto intent query');
  assert.ok(manifest.includes('android:stopWithTask="false"'), 'Missing stopWithTask=false on FaizaAutoReplyService');
  assert.ok(manifest.includes('android:name=".FaizaBootReceiver"'), 'Missing FaizaBootReceiver declaration');
  assert.ok(manifest.includes('android.intent.action.BOOT_COMPLETED'), 'Missing BOOT_COMPLETED action');
  assert.ok(manifest.includes('android.intent.action.MY_PACKAGE_REPLACED'), 'Missing MY_PACKAGE_REPLACED action');
});

test('android/app/build.gradle has no hardcoded keystore passwords', () => {
  const gradle = read('android/app/build.gradle');
  assert.ok(gradle.includes('FAIZA_KEYSTORE_PASSWORD'), 'Should read keystore password from env/property');
  assert.ok(gradle.includes('FAIZA_KEY_PASSWORD'), 'Should read key password from env/property');
  assert.ok(!/storePassword\s+'[^']+'/.test(gradle), 'Found hardcoded storePassword literal');
  assert.ok(!/keyPassword\s+'[^']+'/.test(gradle), 'Found hardcoded keyPassword literal');
});

test('Kotlin messaging services enforce WearableExtender, rebind, privacy-safe diagnostics, and no blind fallback send', () => {
  const listener = read('android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt');
  assert.ok(listener.includes('WearableExtender'), 'Listener must inspect WearableExtender actions');
  assert.ok(listener.includes('requestListenerRebind'), 'Listener must support requestListenerRebind');
  assert.ok(listener.includes('hasActiveWebView'), 'Listener must handle detached WebView via native background pipeline');

  const acc = read('android/app/src/main/java/com/faiza/ai/FaizaAccessibilityService.java');
  assert.ok(!acc.includes('tapCoordinatesInternal(rect.centerX(), rect.centerY(), 60L)'), 'Blind coordinate tap fallback on send button must be removed');
  assert.ok(acc.includes('if (!verifiedCleared)'), 'Accessibility fallback must fail honestly when composer did not clear');
  assert.ok(acc.includes('ওটিপি'), 'Accessibility sensitive field blocklist must include Bangla OTP');
  assert.ok(acc.includes('রকেট'), 'Accessibility sensitive field blocklist must include Bangla wallet term');

  const diag = read('android/app/src/main/java/com/faiza/ai/FaizaMessagingDiagnostics.kt');
  assert.ok(diag.includes('sanitizeDiagnosticError'), 'Diagnostics must sanitize errors before storage');
});

test('TaskPlanner parses outgoing voice commands across supported messaging apps', () => {
  const tg = planDeterministic('Send a message to Rahim saying Assalamu Alaikum on Telegram');
  assert.equal(tg?.intentType, 'send_whatsapp_message');
  assert.equal(tg?.targetApp, 'Telegram');
  assert.equal(tg?.contactQuery, 'Rahim');
  assert.equal(tg?.messageText, 'Assalamu Alaikum');
  assert.equal(tg?.requiresConfirmation, true);

  const imo = planDeterministic('Send hello to Karim on IMO');
  assert.equal(imo?.targetApp, 'IMO');
  assert.equal(imo?.contactQuery, 'Karim');
  assert.equal(imo?.messageText, 'hello');

  const sms = planDeterministic('Send arriving soon to Ammu on SMS');
  assert.equal(sms?.targetApp, 'SMS');
  assert.equal(sms?.contactQuery, 'Ammu');
  assert.equal(sms?.messageText, 'arriving soon');

  const wab = planDeterministic('Send invoice to Client via WhatsApp Business');
  assert.equal(wab?.targetApp, 'WhatsApp Business');
  assert.ok(looksLikeDeviceControlCommand('FAIZA, send a message to Rahim saying Hi on Messenger'));
});

test('TaskVerifier refuses wrong-recipient chat and missing composer false-positive sent', async () => {
  const origSnapshot = DeviceAutomationBridge.getScreenSnapshot;
  try {
    // Open chat shows DIFFERENT contact ("Wrong Person") alongside an editable compose box
    DeviceAutomationBridge.getScreenSnapshot = async () => ({
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      windowTitle: 'Wrong Person',
      generation: 1,
      screenWidth: 1080,
      screenHeight: 2400,
      elementCount: 2,
      elements: [
        {
          nodePath: '0',
          text: 'Wrong Person',
          contentDescription: '',
          viewId: 'com.whatsapp:id/conversation_contact_name',
          className: 'android.widget.TextView',
          packageName: 'com.whatsapp',
          clickable: false,
          editable: false,
          scrollable: false,
          checked: false,
          focused: false,
          enabled: true,
          selected: false,
          bounds: { left: 0, top: 0, right: 300, bottom: 80, centerX: 150, centerY: 40 },
        },
        {
          nodePath: '1',
          text: 'Type a message',
          contentDescription: 'Type a message',
          viewId: 'com.whatsapp:id/entry',
          className: 'android.widget.EditText',
          packageName: 'com.whatsapp',
          clickable: true,
          editable: true,
          scrollable: false,
          checked: false,
          focused: true,
          enabled: true,
          selected: false,
          bounds: { left: 0, top: 2000, right: 900, bottom: 2150, centerX: 450, centerY: 2075 },
        },
      ],
    });
    const wrongChat = await TaskVerifier.verifyWhatsAppChatOpened('Rahim Uddin', '+8801711999888', 250);
    assert.equal(wrongChat.verified, false, 'Must refuse to verify mismatched recipient chat');

    // Missing compose box must NOT claim message was sent
    DeviceAutomationBridge.getScreenSnapshot = async () => ({
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      windowTitle: 'WhatsApp',
      generation: 2,
      screenWidth: 1080,
      screenHeight: 2400,
      elementCount: 0,
      elements: [],
    });
    const missingComposer = await TaskVerifier.verifyMessageSentInChat('Hi', 420);
    assert.equal(missingComposer.verified, false, 'Must not claim sent when compose box node is absent');
  } finally {
    DeviceAutomationBridge.getScreenSnapshot = origSnapshot;
  }
});

test('ruleEngine blocks and redacts Bangla OTP, payment cues, Bearer tokens, API keys, and card numbers', () => {
  assert.equal(containsSensitiveSecret('আপনার ওটিপি কোড 992211'), true);
  assert.equal(containsSensitiveSecret('বিকাশ পিন কাউকে বলবেন না'), true);
  assert.equal(containsSensitiveSecret('Bearer abcdefghijklmnopqrstuvwxyz123456'), true);
  assert.equal(containsSensitiveSecret('key AIzaSyD1234567890123456789012345'), true);
  assert.equal(containsSensitiveSecret('Card 4111 2222 3333 4444'), true);
  assert.equal(sanitizeMessageForStorage('আপনার ওটিপি কোড 992211'), '[Redacted security/OTP content]');
  assert.equal(sanitizeMessageForStorage('Hey friend, how are you?'), 'Hey friend, how are you?');
});
