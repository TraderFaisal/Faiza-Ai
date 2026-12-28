/**
 * FAIZA Mobile Skills Registry & Discovery System.
 * Every built-in skill is a REAL executable function backed by DeviceAutomationBridge,
 * TargetResolver, CoordinateMapper, and AppCompatibilityEngine.
 * External skill metadata discovery validates schemas, licenses, and blocks unsafe code execution.
 */

import { AppLauncher } from './AppLauncher.ts';
import { evaluateAppCompatibility } from './AppCompatibilityEngine.ts';
import {
  computeDirectionalSwipe,
  mapNormalized1000ToDisplay,
  mapScreenshotPointToDisplay,
  type DisplayGeometry,
} from './CoordinateMapper.ts';
import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import { resolveUiTarget } from './TargetResolver.ts';
import type { NativePermissionKey, ScreenSnapshot, UiSelector } from './types.ts';
import {
  PHOTOLINK_ALGORITHM_ID,
  PHOTOLINK_MAX_PAYLOAD_BYTES,
  PHOTOLINK_RIPPLINK_LIMITATION,
  validatePhotoLinkUrl,
} from '../photolink/rippleSignalEngine.ts';

export type MobileSkillStatus = 'active' | 'degraded' | 'unavailable' | 'disabled';

export interface MobileSkillExecutionResult {
  success: boolean;
  skillId: string;
  action: string;
  method?: string;
  data?: Record<string, unknown>;
  error?: string;
  verified?: boolean;
  screenChanged?: boolean;
}

export interface MobileSkillDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  source: string;
  license: string;
  category:
    | 'navigation'
    | 'interaction'
    | 'input'
    | 'vision'
    | 'apps'
    | 'messaging'
    | 'notifications'
    | 'recovery';
  requiredCapabilities: string[];
  requiredPermissions: NativePermissionKey[];
  supportedActions: string[];
  inputSchema: Record<string, string>;
  outputSchema: Record<string, string>;
  status: MobileSkillStatus;
  builtin: boolean;
  execute: (action: string, params?: Record<string, unknown>) => Promise<MobileSkillExecutionResult>;
}

export interface OpenSourceRepoEvaluation {
  id: string;
  name: string;
  url: string;
  license: string;
  architecture: string;
  androidSdkCompatibility: string;
  securityNotes: string;
  integrationStatus: 'patterns_integrated' | 'reference_only' | 'incompatible_dependency' | 'unavailable';
  reusedConcepts: string[];
  conflictCheck: string;
}

export const EVALUATED_OPEN_SOURCE_REPOS: OpenSourceRepoEvaluation[] = [
  {
    id: 'phoneclaw',
    name: '8dazo/phoneclaw',
    url: 'https://github.com/8dazo/phoneclaw',
    license: 'MIT',
    architecture: 'On-device Android AccessibilityService AI agent reading screen trees and executing taps/scrolls.',
    androidSdkCompatibility: 'Android 7.0+ (API 24+ dispatchGesture; API 30+ takeScreenshot).',
    securityNotes: 'Must enforce sensitive-screen blocking (OTP/password/banking) and explicit user consent.',
    integrationStatus: 'patterns_integrated',
    reusedConcepts: ['Accessibility perception-action loop', 'Natural-language tool execution', 'Strict non-claim verification'],
    conflictCheck: 'No duplicate service created; integrated into existing FaizaAccessibilityService.',
  },
  {
    id: 'openring',
    name: 'SunZhi-Will/OpenRing',
    url: 'https://github.com/SunZhi-Will/OpenRing',
    license: 'MIT',
    architecture: 'Lightweight on-device AccessibilityService RPA workflow engine (no PC/root required).',
    androidSdkCompatibility: 'Android 7.0+ (API 24+).',
    securityNotes: 'Local execution keeps screen state on-device; requires bounded retry and loop guards.',
    integrationStatus: 'patterns_integrated',
    reusedConcepts: ['Local workflow step chaining', 'Action retry/backoff guards', 'Skill metadata schema'],
    conflictCheck: 'No separate RPA daemon added; merged with FAIZA TaskExecutor.',
  },
  {
    id: 'mobile-operator',
    name: 'Shubhgajj2004/mobile-operator',
    url: 'https://github.com/Shubhgajj2004/mobile-operator',
    license: 'Unverified (not publicly indexed)',
    architecture: 'Repository could not be verified publicly during evaluation.',
    androidSdkCompatibility: 'Unknown — not imported.',
    securityNotes: 'Refused to import unverified external code.',
    integrationStatus: 'unavailable',
    reusedConcepts: [],
    conflictCheck: 'No files imported.',
  },
  {
    id: 'uiautomator2',
    name: 'openatx/uiautomator2',
    url: 'https://github.com/openatx/uiautomator2',
    license: 'MIT',
    architecture: 'Python RPC client + ADB-installed atx-agent / UiAutomator instrumentation server.',
    androidSdkCompatibility: 'Android 4.4+ via host PC/ADB (not standalone APK).',
    securityNotes: 'Requires shell/ADB daemon which is unsafe/incompatible for standard user APK distribution.',
    integrationStatus: 'incompatible_dependency',
    reusedConcepts: ['Priority selector hierarchy: resourceId → text → contentDescription → bounds fallback'],
    conflictCheck: 'Python/ADB runtime excluded from APK; only selector matching design reused.',
  },
  {
    id: 'droidwright',
    name: 'tas33n/DroidWright',
    url: 'https://github.com/tas33n/DroidWright',
    license: 'MIT',
    architecture: 'Standalone on-device JS/TS automation framework using Android AccessibilityService & floating overlay.',
    androidSdkCompatibility: 'Android 7.0+ (API 24+).',
    securityNotes: 'Keep automation strictly sandboxed to registered native actions; no arbitrary eval().',
    integrationStatus: 'patterns_integrated',
    reusedConcepts: ['JS/TS-to-Native Accessibility bridge pattern', 'Live monitor logs & floating stop control'],
    conflictCheck: 'Reused FAIZA Capacitor plugin & floating orb; no duplicate AccessibilityService.',
  },
  {
    id: 'ripplink',
    name: 'wantedvikas/ripplink',
    url: 'https://github.com/wantedvikas/ripplink',
    license: 'Unverified (not publicly accessible)',
    architecture: 'Reference repository source code and binary specification were not publicly retrievable during evaluation.',
    androidSdkCompatibility: 'Not imported — FAIZA uses its own pure-TypeScript Ripple Signal v1 codec.',
    securityNotes: 'Local client-side processing only. Steganography is NOT encryption.',
    integrationStatus: 'unavailable',
    reusedConcepts: ['Concentric ripple-style invisible photo-link UX concept (61-byte UTF-8 URL limit)'],
    conflictCheck: 'Zero third-party code copied; clearly labeled FAIZA Ripple Signal v1 (Ripplink-inspired) engine implemented.',
  },
];

const CUSTOM_SKILLS_STORAGE_KEY = 'faiza_mobile_skills_manifest_v1';

export interface ExternalSkillManifest {
  id: string;
  name: string;
  description: string;
  version: string;
  source: string;
  license: string;
  supportedActions: string[];
  requiredPermissions: NativePermissionKey[];
  verifiedChecksum?: string;
}

const ALLOWED_LICENSES = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC'];

export function validateExternalSkillManifest(manifest: Partial<ExternalSkillManifest>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!manifest.id || !/^[a-z0-9_-]{3,48}$/.test(manifest.id)) {
    errors.push('Invalid skill id (use 3-48 lowercase letters, numbers, _ or -).');
  }
  if (!manifest.name || manifest.name.trim().length < 3) {
    errors.push('Skill name is required.');
  }
  if (!manifest.version || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
    errors.push('Skill version must use semver (e.g. 1.0.0).');
  }
  if (!manifest.source || !/^https:\/\/github\.com\//i.test(manifest.source)) {
    errors.push('External skill source must be a trusted HTTPS GitHub repository URL.');
  }
  if (!manifest.license || !ALLOWED_LICENSES.includes(manifest.license)) {
    errors.push(`License "${manifest.license || 'missing'}" is not in approved permissive list (${ALLOWED_LICENSES.join(', ')}).`);
  }
  if (!Array.isArray(manifest.supportedActions) || manifest.supportedActions.length === 0) {
    errors.push('At least one supportedAction must be declared.');
  }
  return { valid: errors.length === 0, errors };
}

function getGeometryFromSnapshot(snap: ScreenSnapshot | null): DisplayGeometry {
  return {
    realWidth: snap?.screenWidth || 1080,
    realHeight: snap?.screenHeight || 2400,
    screenshotWidth: snap?.screenshotWidth || snap?.screenWidth || 1080,
    screenshotHeight: snap?.screenshotHeight || snap?.screenHeight || 2400,
    densityDpi: snap?.densityDpi,
    statusBarHeight: snap?.statusBarHeight,
    navigationBarHeight: snap?.navigationBarHeight,
    rotationDegrees: snap?.rotationDegrees,
    orientation: snap?.orientation,
    keyboardVisible: snap?.keyboardVisible,
  };
}

function buildBuiltinSkills(): MobileSkillDefinition[] {
  return [
    {
      id: 'android_navigation',
      name: 'Android Navigation Skill',
      description: 'Execute Back, Home, Recent Apps, and Notification shade global actions.',
      version: '1.0.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'navigation',
      requiredCapabilities: ['AccessibilityService'],
      requiredPermissions: ['accessibility'],
      supportedActions: ['back', 'home', 'recents', 'notifications'],
      inputSchema: { action: 'back | home | recents | notifications' },
      outputSchema: { success: 'boolean', method: 'string' },
      status: 'active',
      builtin: true,
      async execute(action) {
        if (action === 'home') {
          const r = await DeviceAutomationBridge.pressHome();
          return { success: r.success, skillId: 'android_navigation', action, method: 'GLOBAL_ACTION_HOME', verified: r.success };
        }
        if (action === 'recents') {
          const r = await DeviceAutomationBridge.openRecents();
          return { success: r.success, skillId: 'android_navigation', action, method: 'GLOBAL_ACTION_RECENTS', verified: r.success };
        }
        if (action === 'notifications') {
          const r = await DeviceAutomationBridge.openNotifications();
          return { success: r.success, skillId: 'android_navigation', action, method: 'GLOBAL_ACTION_NOTIFICATIONS', verified: r.success };
        }
        const r = await DeviceAutomationBridge.pressBack();
        return { success: r.success, skillId: 'android_navigation', action: 'back', method: 'GLOBAL_ACTION_BACK', verified: r.success };
      },
    },
    {
      id: 'app_launching',
      name: 'App Launching & Switching Skill',
      description: 'Launch installed Android apps by name or package ID and verify foreground transition.',
      version: '1.0.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'apps',
      requiredCapabilities: ['PackageManager', 'LaunchIntent'],
      requiredPermissions: [],
      supportedActions: ['launch', 'list_installed'],
      inputSchema: { appNameOrPackage: 'string' },
      outputSchema: { launched: 'boolean', packageName: 'string', verifiedForeground: 'boolean' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        if (action === 'list_installed') {
          const apps = await AppLauncher.listInstalledApps();
          return { success: true, skillId: 'app_launching', action, data: { count: apps.length, apps: apps.slice(0, 60) } };
        }
        const target = String(params.appNameOrPackage || params.app || '').trim();
        if (!target) return { success: false, skillId: 'app_launching', action, error: 'Missing appNameOrPackage.' };
        const res = await AppLauncher.launch(target);
        return {
          success: res.launched,
          skillId: 'app_launching',
          action,
          method: 'ANDROID_LAUNCH_INTENT',
          verified: Boolean(res.verifiedForeground),
          data: { ...res },
          error: res.error,
        };
      },
    },
    {
      id: 'ui_interaction',
      name: 'UI Interaction & Touch Skill',
      description: 'Click, long-press, double-tap, tap coordinates, or drag using semantic targeting with gesture fallback.',
      version: '2.0.0',
      source: 'FAIZA Native + uiautomator2 selector hierarchy',
      license: 'MIT',
      category: 'interaction',
      requiredCapabilities: ['AccessibilityService', 'dispatchGesture'],
      requiredPermissions: ['accessibility'],
      supportedActions: ['tap_element', 'long_press', 'tap_coordinates', 'double_tap', 'drag'],
      inputSchema: { selector: 'UiSelector?', x: 'number?', y: 'number?', normalized1000: 'boolean?' },
      outputSchema: { success: 'boolean', method: 'string', screenChanged: 'boolean' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
        const geom = getGeometryFromSnapshot(snap);

        if (action === 'tap_coordinates') {
          const rawX = Number(params.x ?? 0);
          const rawY = Number(params.y ?? 0);
          const mapped = params.normalized1000
            ? mapNormalized1000ToDisplay(rawX, rawY, geom)
            : params.fromScreenshot
              ? mapScreenshotPointToDisplay(rawX, rawY, geom)
              : { x: rawX, y: rawY };
          const r = await DeviceAutomationBridge.tapCoordinates(mapped.x, mapped.y);
          return {
            success: r.success,
            skillId: 'ui_interaction',
            action,
            method: r.method || 'GESTURE_TAP',
            screenChanged: r.screenChanged,
            data: { x: mapped.x, y: mapped.y },
            error: r.error,
          };
        }

        if (action === 'double_tap') {
          const rawX = Number(params.x ?? 0);
          const rawY = Number(params.y ?? 0);
          const mapped = params.normalized1000
            ? mapNormalized1000ToDisplay(rawX, rawY, geom)
            : { x: rawX, y: rawY };
          const r = await DeviceAutomationBridge.doubleTapCoordinates(mapped.x, mapped.y);
          return { success: r.success, skillId: 'ui_interaction', action, method: 'GESTURE_DOUBLE_TAP', screenChanged: r.screenChanged, error: r.error };
        }

        if (action === 'drag') {
          const startX = Number(params.startX ?? 0);
          const startY = Number(params.startY ?? 0);
          const endX = Number(params.endX ?? 0);
          const endY = Number(params.endY ?? 0);
          const r = await DeviceAutomationBridge.dragCoordinates(startX, startY, endX, endY, Number(params.durationMs ?? 320));
          return { success: r.success, skillId: 'ui_interaction', action, method: 'GESTURE_DRAG', screenChanged: r.screenChanged, error: r.error };
        }

        const selector = (params.selector || {}) as UiSelector;
        const resolved = resolveUiTarget(snap, selector);
        const targetSel = resolved.recommendedSelector || selector;

        if (action === 'long_press') {
          const r = await DeviceAutomationBridge.longPressElement(targetSel);
          return {
            success: r.success,
            skillId: 'ui_interaction',
            action,
            method: r.method || 'ACTION_LONG_CLICK',
            screenChanged: r.screenChanged,
            error: r.error,
          };
        }

        // Default: tap_element with semantic resolution + fallback
        const r = await DeviceAutomationBridge.tapElement(targetSel);
        if (!r.success && resolved.element) {
          const fallback = await DeviceAutomationBridge.tapCoordinates(
            resolved.element.bounds.centerX,
            resolved.element.bounds.centerY
          );
          return {
            success: fallback.success,
            skillId: 'ui_interaction',
            action,
            method: 'GESTURE_TAP_FALLBACK',
            screenChanged: fallback.screenChanged,
            error: fallback.error,
          };
        }
        return {
          success: r.success,
          skillId: 'ui_interaction',
          action,
          method: r.method || 'ACTION_CLICK',
          screenChanged: r.screenChanged,
          error: r.error,
        };
      },
    },
    {
      id: 'text_entry',
      name: 'Text Entry & Form Filling Skill',
      description: 'Safely enter, clear, replace, and verify text inside editable Android inputs (blocks OTP/password fields).',
      version: '1.1.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'input',
      requiredCapabilities: ['AccessibilityService', 'ACTION_SET_TEXT'],
      requiredPermissions: ['accessibility'],
      supportedActions: ['type', 'clear', 'inspect_field'],
      inputSchema: { text: 'string', selector: 'UiSelector?', submit: 'boolean?' },
      outputSchema: { success: 'boolean', typedText: 'string', submitted: 'boolean' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        if (action === 'inspect_field') {
          const info = await DeviceAutomationBridge.inspectActiveField();
          return { success: info.hasEditableField, skillId: 'text_entry', action, data: { ...info }, error: info.reason };
        }
        const text = action === 'clear' ? '' : String(params.text || '');
        const r = await DeviceAutomationBridge.typeText({
          selector: params.selector as UiSelector | undefined,
          text,
          clearFirst: params.clearFirst !== false,
          submit: Boolean(params.submit),
        });
        return {
          success: r.success,
          skillId: 'text_entry',
          action,
          method: 'ACTION_SET_TEXT',
          verified: r.success,
          data: { typedText: r.typedText, submitted: r.submitted },
          error: r.error,
        };
      },
    },
    {
      id: 'scrolling',
      name: 'Scrolling & Swiping Skill',
      description: 'Scroll scrollable containers via Accessibility or fall back to safe inset-aware swipe gestures.',
      version: '1.1.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'navigation',
      requiredCapabilities: ['AccessibilityService', 'dispatchGesture'],
      requiredPermissions: ['accessibility'],
      supportedActions: ['scroll', 'swipe'],
      inputSchema: { direction: 'up | down | left | right' },
      outputSchema: { success: 'boolean', method: 'string' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        const dir = (String(params.direction || 'down').toLowerCase() as 'up' | 'down' | 'left' | 'right');
        if (action === 'swipe') {
          const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
          const swipe = computeDirectionalSwipe(dir, getGeometryFromSnapshot(snap));
          const r = await DeviceAutomationBridge.dragCoordinates(
            swipe.start.x,
            swipe.start.y,
            swipe.end.x,
            swipe.end.y,
            swipe.durationMs
          );
          return { success: r.success, skillId: 'scrolling', action, method: 'GESTURE_SWIPE', screenChanged: r.screenChanged, error: r.error };
        }
        const r = await DeviceAutomationBridge.scroll(dir, params.selector as UiSelector | undefined);
        return { success: r.success, skillId: 'scrolling', action, method: r.method || 'ACCESSIBILITY_SCROLL' };
      },
    },
    {
      id: 'screen_analysis',
      name: 'Screen Analysis & Verification Skill',
      description: 'Capture live Accessibility UI trees + fresh screenshots and evaluate app compatibility & protected screens.',
      version: '1.2.0',
      source: 'FAIZA Screen Vision + Accessibility',
      license: 'MIT',
      category: 'vision',
      requiredCapabilities: ['AccessibilityService', 'takeScreenshot'],
      requiredPermissions: ['accessibility'],
      supportedActions: ['snapshot', 'compatibility_check', 'find_target'],
      inputSchema: { includeScreenshot: 'boolean?', selector: 'UiSelector?' },
      outputSchema: { elementCount: 'number', uiAccessible: 'boolean', supportLevel: 'string' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        const includeShot = Boolean(params.includeScreenshot);
        const snap = await DeviceAutomationBridge.getScreenSnapshot(includeShot, Boolean(params.forceFreshScreenshot));
        if (!snap) {
          return { success: false, skillId: 'screen_analysis', action, error: 'Unable to read current Android screen.' };
        }
        if (action === 'compatibility_check') {
          const report = evaluateAppCompatibility(snap);
          return { success: true, skillId: 'screen_analysis', action, data: { ...report } };
        }
        if (action === 'find_target') {
          const res = resolveUiTarget(snap, (params.selector || {}) as UiSelector);
          return { success: res.found, skillId: 'screen_analysis', action, data: { ...res }, error: res.found ? undefined : res.reason };
        }
        return {
          success: true,
          skillId: 'screen_analysis',
          action,
          data: {
            packageName: snap.packageName,
            appName: snap.appName,
            elementCount: snap.elementCount,
            hasScreenshot: Boolean(snap.screenshotDataUrl),
            generation: snap.generation,
          },
        };
      },
    },
    {
      id: 'browser_navigation',
      name: 'Browser & Web Research Skill',
      description: 'Open Chrome or YouTube search intents directly on Android.',
      version: '1.0.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'apps',
      requiredCapabilities: ['AndroidIntent'],
      requiredPermissions: [],
      supportedActions: ['chrome_search', 'youtube_search'],
      inputSchema: { query: 'string' },
      outputSchema: { launched: 'boolean', url: 'string' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        const query = String(params.query || '').trim();
        if (action === 'youtube_search') {
          const r = await DeviceAutomationBridge.openYouTubeSearch(query);
          return { success: r.launched, skillId: 'browser_navigation', action, data: { ...r }, error: r.error };
        }
        const r = await DeviceAutomationBridge.openChromeSearch(query);
        return { success: r.launched, skillId: 'browser_navigation', action, data: { ...r }, error: r.error };
      },
    },
    {
      id: 'messaging',
      name: 'Messaging & Draft Skill',
      description: 'Open verified WhatsApp chats and prepare draft messages (requires explicit user confirmation before Send).',
      version: '1.0.0',
      source: 'FAIZA Native Core',
      license: 'MIT',
      category: 'messaging',
      requiredCapabilities: ['WhatsAppIntent', 'AccessibilityService'],
      requiredPermissions: ['accessibility', 'contacts'],
      supportedActions: ['open_whatsapp_chat'],
      inputSchema: { phone: 'string', message: 'string' },
      outputSchema: { opened: 'boolean', packageName: 'string' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        const r = await DeviceAutomationBridge.openWhatsAppChat(
          String(params.phone || ''),
          String(params.message || '')
        );
        return { success: r.opened, skillId: 'messaging', action, data: { ...r }, error: r.error };
      },
    },
    {
      id: 'notification_interaction',
      name: 'Notification Interaction Skill',
      description: 'Open notification shade or send verified inline replies via authorized NotificationListenerService.',
      version: '1.0.0',
      source: 'FAIZA Auto Reply Core',
      license: 'MIT',
      category: 'notifications',
      requiredCapabilities: ['NotificationListenerService', 'RemoteInput'],
      requiredPermissions: ['notification_access'],
      supportedActions: ['open_shade', 'inline_reply'],
      inputSchema: { notificationKey: 'string?', replyText: 'string?' },
      outputSchema: { sent: 'boolean' },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        if (action === 'inline_reply') {
          const r = await DeviceAutomationBridge.sendAutoReplyInline(
            String(params.notificationKey || ''),
            String(params.replyText || '')
          );
          return { success: r.sent, skillId: 'notification_interaction', action, data: { ...r }, error: r.error };
        }
        const r = await DeviceAutomationBridge.openNotifications();
        return { success: r.success, skillId: 'notification_interaction', action: 'open_shade', verified: r.success };
      },
    },
    {
      id: 'error_recovery',
      name: 'Error Recovery & Safety Stop Skill',
      description: 'Safely navigate back out of stuck dialogs or trigger immediate emergency stop across all native services.',
      version: '1.0.0',
      source: 'FAIZA Reliability Core',
      license: 'MIT',
      category: 'recovery',
      requiredCapabilities: ['AccessibilityService'],
      requiredPermissions: [],
      supportedActions: ['emergency_stop', 'back_out'],
      inputSchema: {},
      outputSchema: { stopped: 'boolean' },
      status: 'active',
      builtin: true,
      async execute(action) {
        if (action === 'back_out') {
          const r = await DeviceAutomationBridge.pressBack();
          return { success: r.success, skillId: 'error_recovery', action, verified: r.success };
        }
        const r = await DeviceAutomationBridge.emergencyStop();
        return { success: r.stopped, skillId: 'error_recovery', action: 'emergency_stop', verified: r.stopped };
      },
    },
    {
      id: 'invisible_photolink_engine',
      name: 'FAIZA Invisible PhotoLink Engine',
      description:
        'Embed, decode, and verify invisible URLs inside photographs using the local FAIZA Ripple Signal v1 codec (Ripplink-inspired, 61-byte UTF-8 limit, Hamming(7,4) + CRC32, lossless PNG). Developed by Faisal Ahmed.',
      version: '1.0.0',
      source: 'FAIZA Creative Studios (Ripplink-inspired local codec)',
      license: 'FAIZA Proprietary',
      category: 'vision',
      requiredCapabilities: ['Canvas2D', 'LosslessPNG', 'LocalProcessing'],
      requiredPermissions: [],
      supportedActions: [
        'open_studio',
        'validate_url',
        'embed_link',
        'decode_image',
        'verify_link',
        'save_gallery',
        'limitations',
      ],
      inputSchema: {
        url: 'http(s) URL (max 61 UTF-8 bytes)',
        action: 'open_studio | validate_url | embed_link | decode_image | verify_link | save_gallery | limitations',
      },
      outputSchema: {
        valid: 'boolean?',
        route: 'string?',
        utf8Bytes: 'number?',
        maxBytes: 'number',
        algorithmId: 'string',
      },
      status: 'active',
      builtin: true,
      async execute(action, params = {}) {
        if (action === 'validate_url') {
          const url = String(params.url || '');
          const check = validatePhotoLinkUrl(url);
          return {
            success: check.valid,
            skillId: 'invisible_photolink_engine',
            action,
            method: 'LOCAL_URL_VALIDATION',
            verified: check.valid,
            data: { ...check, algorithmId: PHOTOLINK_ALGORITHM_ID },
            error: check.error,
          };
        }
        if (action === 'limitations') {
          return {
            success: true,
            skillId: 'invisible_photolink_engine',
            action,
            method: 'POLICY_REPORT',
            data: {
              algorithmId: PHOTOLINK_ALGORITHM_ID,
              maxPayloadBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
              losslessPngRequired: true,
              isEncryption: false,
              limitation: PHOTOLINK_RIPPLINK_LIMITATION,
              attribution: 'Developed by Faisal Ahmed',
            },
          };
        }
        // Dispatch navigation or handoff to Invisible PhotoLink Studio UI for local image processing
        const mode =
          action === 'decode_image' || action === 'verify_link' ? 'reader' : 'embed';
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('faiza:open-photolink-studio', {
              detail: {
                mode,
                url: typeof params.url === 'string' ? params.url : undefined,
                requestedAction: action,
              },
            })
          );
        }
        return {
          success: true,
          skillId: 'invisible_photolink_engine',
          action,
          method: 'LOCAL_STUDIO_HANDOFF',
          data: {
            route: 'photolink-studio',
            mode,
            algorithmId: PHOTOLINK_ALGORITHM_ID,
            maxPayloadBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
            note: 'Images are processed strictly locally in Invisible PhotoLink Studio (no server upload).',
          },
        };
      },
    },
  ];
}

class FaizaMobileSkillsRegistry {
  private readonly builtins: MobileSkillDefinition[] = buildBuiltinSkills();
  private customManifests: ExternalSkillManifest[] = [];

  constructor() {
    this.loadManifests();
  }

  private loadManifests() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(CUSTOM_SKILLS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.customManifests = parsed.filter((m) => validateExternalSkillManifest(m).valid);
      }
    } catch {
      this.customManifests = [];
    }
  }

  private saveManifests() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_SKILLS_STORAGE_KEY, JSON.stringify(this.customManifests));
    } catch {
      // ignore storage errors
    }
  }

  listSkills(): MobileSkillDefinition[] {
    const isNative = DeviceAutomationBridge.isNativeAndroid();
    return this.builtins.map((s) => ({
      ...s,
      status: isNative || s.requiredPermissions.length === 0 ? s.status : 'degraded',
    }));
  }

  getSkill(id: string): MobileSkillDefinition | undefined {
    return this.listSkills().find((s) => s.id === id);
  }

  getEvaluatedRepositories(): OpenSourceRepoEvaluation[] {
    return EVALUATED_OPEN_SOURCE_REPOS;
  }

  registerValidatedManifest(manifest: ExternalSkillManifest): { ok: boolean; errors: string[] } {
    const validation = validateExternalSkillManifest(manifest);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }
    this.customManifests = [
      ...this.customManifests.filter((m) => m.id !== manifest.id),
      manifest,
    ];
    this.saveManifests();
    return { ok: true, errors: [] };
  }

  listExternalManifests(): ExternalSkillManifest[] {
    return [...this.customManifests];
  }

  removeExternalManifest(id: string) {
    this.customManifests = this.customManifests.filter((m) => m.id !== id);
    this.saveManifests();
  }

  async executeSkill(
    skillId: string,
    action: string,
    params?: Record<string, unknown>
  ): Promise<MobileSkillExecutionResult> {
    const skill = this.builtins.find((s) => s.id === skillId);
    if (!skill) {
      return {
        success: false,
        skillId,
        action,
        error: `Skill "${skillId}" is not registered or executable in this build.`,
      };
    }
    if (!skill.supportedActions.includes(action)) {
      return {
        success: false,
        skillId,
        action,
        error: `Action "${action}" is not supported by skill "${skill.name}".`,
      };
    }
    try {
      return await skill.execute(action, params);
    } catch (err) {
      return {
        success: false,
        skillId,
        action,
        error: err instanceof Error ? err.message : 'Skill execution failed.',
      };
    }
  }
}

export const mobileSkillsRegistry = new FaizaMobileSkillsRegistry();
