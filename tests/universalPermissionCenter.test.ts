import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  detectRevokedPermissions,
  evaluateAgentActivation,
  evaluatePermissionState,
  PERMISSION_CATALOG,
  type AutoReplyPreferences,
} from '../src/services/automation/permissionCenterEngine.ts';
import type { NativePermissionStatus } from '../src/services/automation/types.ts';

const basePrefs: AutoReplyPreferences = {
  requireAccessibilityFeature: false,
  smsModuleEnabled: false,
  allowedApps: [],
  preferredReplyMode: 'remote_input',
  lastCheckedAt: 0,
  deniedHistory: {},
  revokedBanner: null,
};

const fullGrantedStatus: NativePermissionStatus = {
  accessibility: true,
  accessibilityConnected: true,
  notificationAccess: true,
  notificationListenerConnected: true,
  internet: true,
  networkConnected: true,
  screenCapture: false,
  contacts: false,
  microphone: false,
  camera: false,
  mediaImages: false,
  smsDeclared: false,
  smsGranted: false,
  overlay: false,
  batteryOptimizationIgnored: false,
  notifications: true,
  autoReplyRunning: false,
  sdkInt: 34,
};

describe('Universal Auto Reply Permission Status Engine', () => {
  it('blocks activation on web preview because native Android listener is unavailable', () => {
    const evalResult = evaluateAgentActivation(fullGrantedStatus, false, basePrefs);
    assert.equal(evalResult.canActivate, false);
    assert.ok(evalResult.missingRequired.some((i) => i.key === 'notification_access'));
  });

  it('blocks activation on Android whenever Notification Access is missing or disconnected', () => {
    const missingListener = evaluateAgentActivation(
      { ...fullGrantedStatus, notificationAccess: false, notificationListenerConnected: false },
      true,
      basePrefs
    );
    assert.equal(missingListener.canActivate, false);
    assert.ok(missingListener.missingRequired.some((i) => i.key === 'notification_access'));

    const unboundListener = evaluateAgentActivation(
      { ...fullGrantedStatus, notificationAccess: true, notificationListenerConnected: false },
      true,
      basePrefs
    );
    assert.equal(unboundListener.canActivate, false);
    assert.equal(unboundListener.missingRequired[0].state, 'not_granted');
  });

  it('allows activation on Android when required permissions are granted even without Camera, Mic, Contacts, or Accessibility', () => {
    const evalResult = evaluateAgentActivation(fullGrantedStatus, true, basePrefs);
    assert.equal(evalResult.canActivate, true);
    assert.equal(evalResult.missingRequired.length, 0);
    const optionalKeys = evalResult.optionalItems.map((i) => i.key);
    assert.ok(optionalKeys.includes('camera'));
    assert.ok(optionalKeys.includes('microphone'));
    assert.ok(optionalKeys.includes('contacts'));
    assert.ok(optionalKeys.includes('accessibility'));
  });

  it('requires Accessibility only when the user explicitly enables the Accessibility-dependent feature', () => {
    const statusWithoutAcc: NativePermissionStatus = {
      ...fullGrantedStatus,
      accessibility: false,
      accessibilityConnected: false,
    };
    const withoutFlag = evaluateAgentActivation(statusWithoutAcc, true, basePrefs);
    assert.equal(withoutFlag.canActivate, true);

    const withFlag = evaluateAgentActivation(statusWithoutAcc, true, {
      ...basePrefs,
      requireAccessibilityFeature: true,
    });
    assert.equal(withFlag.canActivate, false);
    assert.ok(withFlag.missingRequired.some((i) => i.key === 'accessibility'));
  });

  it('tracks all five permission states accurately including denied, permanently_denied, and not_applicable', () => {
    const notifDesc = PERMISSION_CATALOG.find((p) => p.key === 'notification_access')!;
    const smsDesc = PERMISSION_CATALOG.find((p) => p.key === 'sms')!;

    assert.equal(
      evaluatePermissionState(notifDesc, fullGrantedStatus, true, {}).state,
      'granted'
    );
    assert.equal(
      evaluatePermissionState(notifDesc, { ...fullGrantedStatus, notificationAccess: false }, true, {}).state,
      'not_granted'
    );
    assert.equal(
      evaluatePermissionState(notifDesc, { ...fullGrantedStatus, notificationAccess: false }, true, {
        notification_access: 1,
      }).state,
      'denied'
    );
    assert.equal(
      evaluatePermissionState(notifDesc, { ...fullGrantedStatus, notificationAccess: false }, true, {
        notification_access: 2,
      }).state,
      'permanently_denied'
    );
    assert.equal(
      evaluatePermissionState(smsDesc, fullGrantedStatus, true, {}).state,
      'not_applicable'
    );
  });

  it('detects revoked required permissions while the Agent is running', () => {
    const okEval = evaluateAgentActivation(fullGrantedStatus, true, basePrefs);
    const revokedEval = evaluateAgentActivation(
      { ...fullGrantedStatus, notificationAccess: false, notificationListenerConnected: false },
      true,
      basePrefs
    );
    const detected = detectRevokedPermissions(
      [...okEval.requiredItems, ...okEval.optionalItems],
      [...revokedEval.requiredItems, ...revokedEval.optionalItems],
      true
    );
    assert.ok(detected);
    assert.equal(detected?.key, 'notification_access');

    const ignoredWhenStopped = detectRevokedPermissions(
      [...okEval.requiredItems, ...okEval.optionalItems],
      [...revokedEval.requiredItems, ...revokedEval.optionalItems],
      false
    );
    assert.equal(ignoredWhenStopped, null);
  });

  it('includes complete privacy disclosures on every permission card', () => {
    for (const perm of PERMISSION_CATALOG) {
      assert.ok(perm.privacy.dataAccessed.length > 5, `${perm.key} missing dataAccessed`);
      assert.ok(perm.privacy.purpose.length > 5, `${perm.key} missing purpose`);
      assert.ok(perm.privacy.processingLocation.length > 5, `${perm.key} missing processingLocation`);
      assert.ok(perm.privacy.howToDisable.length > 5, `${perm.key} missing howToDisable`);
      assert.ok(perm.privacy.dataDeletionNote.length > 5, `${perm.key} missing dataDeletionNote`);
    }
  });

  it('verifies native Android manifest, listener, foreground service, and Accessibility security guards', () => {
    const root = process.cwd();
    const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    assert.ok(manifest.includes('FaizaNotificationListenerService'));
    assert.ok(manifest.includes('BIND_NOTIFICATION_LISTENER_SERVICE'));
    assert.ok(manifest.includes('FaizaAutoReplyService'));
    assert.ok(!manifest.includes('android.permission.READ_SMS'), 'READ_SMS should not be bundled by default');
    assert.ok(!manifest.includes('android.permission.SEND_SMS'), 'SEND_SMS should not be bundled by default');

    const listener = fs.readFileSync(
      path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaNotificationListenerService.kt'),
      'utf8'
    );
    assert.ok(listener.includes('isSensitiveOrAuthNotification'));
    assert.ok(listener.includes('RemoteInput'));
    assert.ok(listener.includes('handlePermissionRevoked'));

    const acc = fs.readFileSync(
      path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaAccessibilityService.java'),
      'utf8'
    );
    assert.ok(acc.includes('isSensitiveInputNode'));
    assert.ok(acc.includes('isSensitiveAuthPackage'));
    assert.ok(acc.includes('node.isPassword()'));
  });
});
