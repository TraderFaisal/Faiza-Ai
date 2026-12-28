import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToDisplay,
  computeDirectionalSwipe,
  isStaleGeometry,
  mapNormalized1000ToDisplay,
  mapPercentToDisplay,
  mapScreenshotPointToDisplay,
  type DisplayGeometry,
} from '../src/services/automation/CoordinateMapper.ts';
import { resolveUiTarget } from '../src/services/automation/TargetResolver.ts';
import { evaluateAppCompatibility } from '../src/services/automation/AppCompatibilityEngine.ts';
import {
  DuplicateActionGuard,
  buildStructuredError,
  classifyAutomationError,
  executeWithBoundedRetry,
  formatStructuredErrorMessage,
  withActionTimeout,
} from '../src/services/automation/ReliabilityEngine.ts';
import {
  EVALUATED_OPEN_SOURCE_REPOS,
  mobileSkillsRegistry,
  validateExternalSkillManifest,
} from '../src/services/automation/MobileSkillsRegistry.ts';
import { looksLikeDeviceControlCommand } from '../src/services/automation/TaskPlanner.ts';
import type { AccessibilityNodeItem, ScreenSnapshot } from '../src/services/automation/types.ts';

function makeNode(overrides: Partial<AccessibilityNodeItem>): AccessibilityNodeItem {
  return {
    nodePath: '0.1',
    text: '',
    contentDescription: '',
    viewId: '',
    className: 'android.widget.Button',
    packageName: 'com.example.app',
    clickable: true,
    editable: false,
    scrollable: false,
    checked: false,
    focused: false,
    enabled: true,
    selected: false,
    bounds: { left: 100, top: 200, right: 300, bottom: 280, centerX: 200, centerY: 240 },
    ...overrides,
  };
}

function makeSnapshot(elements: AccessibilityNodeItem[], overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    packageName: 'com.example.app',
    appName: 'Example App',
    windowTitle: 'Main',
    generation: 1,
    screenWidth: 1080,
    screenHeight: 2400,
    elementCount: elements.length,
    elements,
    ...overrides,
  };
}

describe('CoordinateMapper', () => {
  const geom: DisplayGeometry = {
    realWidth: 1080,
    realHeight: 2400,
    screenshotWidth: 720,
    screenshotHeight: 1600,
    statusBarHeight: 90,
    navigationBarHeight: 120,
    rotationDegrees: 0,
    orientation: 'portrait',
  };

  it('scales downscaled screenshot coordinates accurately to physical display pixels', () => {
    const mapped = mapScreenshotPointToDisplay(360, 800, geom);
    assert.equal(mapped.x, 540);
    assert.equal(mapped.y, 1200);
    assert.equal(mapped.clamped, false);
    assert.equal(mapped.sourceSpace, 'screenshot');
  });

  it('maps normalized [0..1000] coordinates and respects system bar clamping', () => {
    const inside = mapNormalized1000ToDisplay(500, 500, geom, { respectSystemBars: true });
    assert.equal(inside.x, 540);
    assert.equal(inside.y, 1200);

    const topEdge = mapNormalized1000ToDisplay(500, 5, geom, { respectSystemBars: true });
    assert.equal(topEdge.y, 90);
    assert.equal(topEdge.clamped, true);
  });

  it('maps percentage coordinates and detects stale geometry on rotation', () => {
    const p = mapPercentToDisplay(25, 50, geom);
    assert.equal(p.x, 270);
    assert.equal(p.y, 1200);

    const clamped = clampToDisplay(-50, 9999, geom);
    assert.equal(clamped.x, 4);
    assert.equal(clamped.y, 2396);
    assert.equal(clamped.clamped, true);

    assert.equal(isStaleGeometry(geom, { ...geom, rotationDegrees: 90 }), true);
    assert.equal(isStaleGeometry(geom, { ...geom }), false);
  });

  it('computes inset-safe directional swipe gestures', () => {
    const down = computeDirectionalSwipe('down', geom);
    assert.ok(down.start.y > down.end.y);
    assert.equal(down.start.x, down.end.x);

    const right = computeDirectionalSwipe('right', geom);
    assert.ok(right.end.x > right.start.x);
  });
});

describe('TargetResolver', () => {
  it('prioritizes exact resource ID over text, description, and fuzzy match', () => {
    const snap = makeSnapshot([
      makeNode({ nodePath: '0.1', text: 'Send later', viewId: 'com.app:id/send_later' }),
      makeNode({ nodePath: '0.2', contentDescription: 'Send', viewId: 'com.app:id/btn_icon' }),
      makeNode({ nodePath: '0.3', text: 'Send', viewId: 'com.app:id/other' }),
      makeNode({ nodePath: '0.4', text: 'Go', viewId: 'com.app:id/send' }),
    ]);

    const byId = resolveUiTarget(snap, { viewId: 'send', text: 'Send' });
    assert.equal(byId.found, true);
    assert.equal(byId.method, 'exact_view_id');
    assert.equal(byId.element?.nodePath, '0.4');

    const byText = resolveUiTarget(snap, { text: 'Send' });
    assert.equal(byText.method, 'exact_text');
    assert.equal(byText.element?.nodePath, '0.3');

    const byDesc = resolveUiTarget(snap, { contentDescription: 'Send' });
    assert.equal(byDesc.method, 'exact_content_description');
    assert.equal(byDesc.element?.nodePath, '0.2');

    const fuzzy = resolveUiTarget(snap, { query: 'later' });
    assert.equal(fuzzy.method, 'semantic_match');
    assert.equal(fuzzy.element?.nodePath, '0.1');

    const miss = resolveUiTarget(snap, { text: 'NonExistentButton' });
    assert.equal(miss.found, false);
    assert.equal(miss.method, 'not_found');
  });
});

describe('AppCompatibilityEngine', () => {
  it('blocks banking/auth screens and lock screens strictly', () => {
    const bank = evaluateAppCompatibility(
      makeSnapshot([makeNode({ text: 'PIN' })], { packageName: 'com.bKash.customerapp' })
    );
    assert.equal(bank.protectionKind, 'banking_or_auth');
    assert.equal(bank.canClick, false);
    assert.equal(bank.supportLevel, 'restricted');

    const lock = evaluateAppCompatibility(
      makeSnapshot([], { packageName: 'com.android.systemui', windowTitle: 'Keyguard' })
    );
    assert.equal(lock.protectionKind, 'system_lock_or_keyguard');
    assert.equal(lock.canClick, false);
  });

  it('detects permission dialogs and accessible apps accurately', () => {
    const perm = evaluateAppCompatibility(
      makeSnapshot([makeNode({ text: 'Allow' })], {
        packageName: 'com.google.android.permissioncontroller',
      })
    );
    assert.equal(perm.protectionKind, 'permission_dialog');
    assert.equal(perm.supportLevel, 'partial');

    const ok = evaluateAppCompatibility(
      makeSnapshot([makeNode({ text: 'Search', editable: true })], {
        packageName: 'com.google.android.youtube',
      })
    );
    assert.equal(ok.protectionKind, 'none');
    assert.equal(ok.supportLevel, 'full');
    assert.equal(ok.canType, true);
  });
});

describe('ReliabilityEngine', () => {
  it('classifies errors, formats structured error reports, and guards loops', () => {
    assert.equal(classifyAutomationError('ACCESSIBILITY_DISABLED'), 'permission_missing');
    assert.equal(classifyAutomationError('Password field blocked'), 'protected_screen');
    assert.equal(classifyAutomationError('Target element not found'), 'target_not_found');

    const err = buildStructuredError({
      target: 'Send Button',
      method: 'ACTION_CLICK',
      fallbackMethod: 'GESTURE_TAP',
      reason: 'Target unavailable',
    });
    const formatted = formatStructuredErrorMessage(err);
    assert.ok(formatted.includes('Target: Send Button'));
    assert.ok(formatted.includes('Fallback: GESTURE_TAP'));

    const guard = new DuplicateActionGuard(2);
    assert.equal(guard.recordAndCheck('tap:Send').isDuplicateLoop, false);
    assert.equal(guard.recordAndCheck('tap:Send').isDuplicateLoop, false);
    assert.equal(guard.recordAndCheck('tap:Send').isDuplicateLoop, true);
  });

  it('enforces action timeout and bounded retries', async () => {
    await assert.rejects(
      () => withActionTimeout(new Promise((r) => setTimeout(r, 800)), 210, 'SlowTap'),
      /timed out/
    );

    let attempts = 0;
    const val = await executeWithBoundedRetry(
      async () => {
        attempts++;
        if (attempts < 2) throw new Error('transient');
        return 'ok';
      },
      { maxRetries: 2, baseDelayMs: 50 }
    );
    assert.equal(val, 'ok');
    assert.equal(attempts, 2);
  });
});

describe('MobileSkillsRegistry & TaskPlanner', () => {
  it('registers real built-in skills and evaluates all 6 reference repositories honestly', () => {
    const skills = mobileSkillsRegistry.listSkills();
    assert.ok(skills.length >= 10);
    assert.ok(skills.some((s) => s.id === 'ui_interaction'));
    assert.ok(skills.some((s) => s.id === 'screen_analysis'));
    assert.ok(skills.some((s) => s.id === 'error_recovery'));
    assert.ok(skills.some((s) => s.id === 'invisible_photolink_engine'));

    assert.equal(EVALUATED_OPEN_SOURCE_REPOS.length, 6);
    assert.equal(
      EVALUATED_OPEN_SOURCE_REPOS.find((r) => r.id === 'mobile-operator')?.integrationStatus,
      'unavailable'
    );
    assert.equal(
      EVALUATED_OPEN_SOURCE_REPOS.find((r) => r.id === 'uiautomator2')?.integrationStatus,
      'incompatible_dependency'
    );
    assert.equal(
      EVALUATED_OPEN_SOURCE_REPOS.find((r) => r.id === 'ripplink')?.integrationStatus,
      'unavailable'
    );
  });

  it('validates external skill manifests and rejects unsafe entries', () => {
    const valid = validateExternalSkillManifest({
      id: 'safe_helper',
      name: 'Safe Helper Skill',
      version: '1.0.0',
      source: 'https://github.com/example/safe-helper',
      license: 'MIT',
      supportedActions: ['tap_element'],
      requiredPermissions: ['accessibility'],
    });
    assert.equal(valid.valid, true);

    const invalid = validateExternalSkillManifest({
      id: 'Bad ID!',
      name: 'X',
      version: 'latest',
      source: 'http://evil.example.com/skill.js',
      license: 'PROPRIETARY',
      supportedActions: [],
    });
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.length >= 4);
  });

  it('recognizes direct click, tap, recents, notifications, and type commands', () => {
    assert.equal(looksLikeDeviceControlCommand('FAIZA, click Search'), true);
    assert.equal(looksLikeDeviceControlCommand('tap OK'), true);
    assert.equal(looksLikeDeviceControlCommand('Search এ ক্লিক করো'), true);
    assert.equal(looksLikeDeviceControlCommand('recent apps'), true);
    assert.equal(looksLikeDeviceControlCommand('open notifications'), true);
    assert.equal(looksLikeDeviceControlCommand('type Hello'), true);
  });
});
