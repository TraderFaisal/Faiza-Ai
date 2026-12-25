/**
 * App Compatibility Engine for FAIZA Mobile Control Agent.
 * Detects active package accessibility, protected/banking screens, permission dialogs,
 * keyboard visibility, and recommends supported alternatives honestly.
 */

import type { ScreenSnapshot } from './types.ts';

export type ScreenProtectionKind =
  | 'none'
  | 'banking_or_auth'
  | 'permission_dialog'
  | 'system_lock_or_keyguard'
  | 'unaccessible_ui';

export interface AppCompatibilityReport {
  packageName: string;
  appName: string;
  uiAccessible: boolean;
  keyboardVisible: boolean;
  protectionKind: ScreenProtectionKind;
  canClick: boolean;
  canType: boolean;
  canScroll: boolean;
  canScreenshot: boolean;
  supportLevel: 'full' | 'partial' | 'restricted' | 'unknown';
  warnings: string[];
  alternativeSuggestion?: string;
}

const SENSITIVE_PACKAGES = [
  'authenticator',
  'banking',
  'bkash',
  'nagad',
  'nexus.pay',
  'citytouch',
  'bracbank',
  'paypal',
  'lastpass',
  '1password',
  'bitwarden',
  'keepass',
];

const PERMISSION_DIALOG_PACKAGES = [
  'com.google.android.permissioncontroller',
  'com.android.permissioncontroller',
  'com.android.packageinstaller',
];

const KEYGUARD_KEYWORDS = ['keyguard', 'lockscreen', 'biometricprompt', 'fingerprint'];

export function evaluateAppCompatibility(snapshot: ScreenSnapshot | null | undefined): AppCompatibilityReport {
  if (!snapshot || !snapshot.packageName) {
    return {
      packageName: '',
      appName: 'Unknown',
      uiAccessible: false,
      keyboardVisible: false,
      protectionKind: 'unaccessible_ui',
      canClick: false,
      canType: false,
      canScroll: false,
      canScreenshot: false,
      supportLevel: 'unknown',
      warnings: ['No active Android UI hierarchy returned. Ensure Accessibility Service is enabled.'],
      alternativeSuggestion: 'Enable FAIZA Mobile Assistant in Android Accessibility Settings.',
    };
  }

  const pkg = snapshot.packageName.toLowerCase();
  const warnings: string[] = [];

  if (SENSITIVE_PACKAGES.some((k) => pkg.includes(k)) || snapshot.isSensitivePackage) {
    return {
      packageName: snapshot.packageName,
      appName: snapshot.appName || snapshot.packageName,
      uiAccessible: false,
      keyboardVisible: Boolean(snapshot.keyboardVisible),
      protectionKind: 'banking_or_auth',
      canClick: false,
      canType: false,
      canScroll: false,
      canScreenshot: false,
      supportLevel: 'restricted',
      warnings: ['Banking, wallet, OTP, or authenticator screen detected. Automation is blocked for user security.'],
      alternativeSuggestion: 'Complete authentication or sensitive actions manually on the device.',
    };
  }

  if (KEYGUARD_KEYWORDS.some((k) => pkg.includes(k) || (snapshot.windowTitle || '').toLowerCase().includes(k))) {
    return {
      packageName: snapshot.packageName,
      appName: snapshot.appName || 'Lock Screen',
      uiAccessible: false,
      keyboardVisible: false,
      protectionKind: 'system_lock_or_keyguard',
      canClick: false,
      canType: false,
      canScroll: false,
      canScreenshot: false,
      supportLevel: 'restricted',
      warnings: ['Device lock screen or biometric prompt active. FAIZA never bypasses authentication.'],
      alternativeSuggestion: 'Unlock your phone manually and re-run the command.',
    };
  }

  if (PERMISSION_DIALOG_PACKAGES.some((p) => pkg.includes(p))) {
    return {
      packageName: snapshot.packageName,
      appName: 'Android Permission Dialog',
      uiAccessible: true,
      keyboardVisible: false,
      protectionKind: 'permission_dialog',
      canClick: false,
      canType: false,
      canScroll: false,
      canScreenshot: true,
      supportLevel: 'partial',
      warnings: ['System permission dialog detected. FAIZA requires explicit user tap to grant OS permissions.'],
      alternativeSuggestion: 'Tap Allow or Deny directly on the Android system prompt.',
    };
  }

  const elements = snapshot.elements || [];
  const uiAccessible = snapshot.uiAccessible !== false && elements.length > 0;
  const hasClickable = elements.some((e) => e.clickable);
  const hasEditable = Boolean(snapshot.hasEditableField) || elements.some((e) => e.editable);
  const hasScrollable = elements.some((e) => e.scrollable);

  if (!uiAccessible) {
    warnings.push('No readable Accessibility nodes found (game canvas, WebView, or FLAG_SECURE screen).');
    return {
      packageName: snapshot.packageName,
      appName: snapshot.appName || snapshot.packageName,
      uiAccessible: false,
      keyboardVisible: Boolean(snapshot.keyboardVisible),
      protectionKind: 'unaccessible_ui',
      canClick: true, // gesture coordinate tap fallback may still work if screen isn't secure
      canType: false,
      canScroll: true,
      canScreenshot: Boolean(snapshot.screenshotDataUrl),
      supportLevel: 'partial',
      warnings,
      alternativeSuggestion: 'Try Screen Vision + coordinate tap fallback, or interact manually if the app uses FLAG_SECURE.',
    };
  }

  if (!hasEditable) {
    warnings.push('No editable text input detected on the current screen.');
  }
  if (!hasClickable) {
    warnings.push('No clickable Accessibility nodes detected; coordinate gesture fallback will be used.');
  }

  return {
    packageName: snapshot.packageName,
    appName: snapshot.appName || snapshot.packageName,
    uiAccessible: true,
    keyboardVisible: Boolean(snapshot.keyboardVisible),
    protectionKind: 'none',
    canClick: true,
    canType: hasEditable,
    canScroll: hasScrollable || true,
    canScreenshot: true,
    supportLevel: hasClickable ? 'full' : 'partial',
    warnings,
  };
}
