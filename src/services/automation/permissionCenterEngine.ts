import type {
  NativePermissionKey,
  NativePermissionStatus,
  PermissionEngineState,
} from './types.ts';

export type PermissionCategory = 'required' | 'optional';

export interface PermissionPrivacyDisclosure {
  dataAccessed: string;
  purpose: string;
  processingLocation: string;
  howToDisable: string;
  dataDeletionNote: string;
  sensitive: boolean;
}

export interface PermissionDescriptor {
  key: NativePermissionKey;
  title: string;
  shortTitle: string;
  category: PermissionCategory;
  androidPermission: string;
  whyNeeded: string;
  enables: string;
  howToEnable: string;
  opensSystemSettings: boolean;
  requiresNativeAndroid: boolean;
  conditionalOnAccessibilityFeature?: boolean;
  conditionalOnSmsFeature?: boolean;
  privacy: PermissionPrivacyDisclosure;
}

export interface EvaluatedPermissionItem extends PermissionDescriptor {
  state: PermissionEngineState;
  statusLabel: string;
  effectiveRequired: boolean;
  detailNote: string;
  canRestore: boolean;
}

export interface AutoReplyPreferences {
  requireAccessibilityFeature: boolean;
  smsModuleEnabled: boolean;
  allowedApps: string[];
  preferredReplyMode: 'remote_input' | 'draft_only';
  lastCheckedAt: number;
  deniedHistory: Partial<Record<NativePermissionKey, number>>;
  revokedBanner?: {
    permissionKey: NativePermissionKey;
    label: string;
    reason: string;
    timestamp: number;
  } | null;
}

export interface ActivationEvaluation {
  canActivate: boolean;
  requiredItems: EvaluatedPermissionItem[];
  missingRequired: EvaluatedPermissionItem[];
  optionalItems: EvaluatedPermissionItem[];
  grantedCount: number;
  totalApplicable: number;
  summaryMessage: string;
}

export const AUTO_REPLY_PREFS_STORAGE_KEY = 'faiza_auto_reply_prefs_v1';

export const SUPPORTED_MESSAGING_APPS = [
  { packageName: 'com.whatsapp', label: 'WhatsApp' },
  { packageName: 'com.whatsapp.w4b', label: 'WhatsApp Business' },
  { packageName: 'org.telegram.messenger', label: 'Telegram' },
  { packageName: 'com.facebook.orca', label: 'Messenger' },
  { packageName: 'com.instagram.android', label: 'Instagram' },
  { packageName: 'com.google.android.apps.messaging', label: 'Messages' },
] as const;

export const PERMISSION_STATE_LABELS: Record<PermissionEngineState, string> = {
  granted: 'Granted',
  not_granted: 'Not Granted',
  denied: 'Denied',
  permanently_denied: 'Permanently Denied / Settings Required',
  not_applicable: 'Not Applicable',
};

export const PERMISSION_CATALOG: PermissionDescriptor[] = [
  {
    key: 'notification_access',
    title: 'Notification Access',
    shortTitle: 'Notification Listener',
    category: 'required',
    androidPermission: 'NotificationListenerService (BIND_NOTIFICATION_LISTENER_SERVICE)',
    whyNeeded:
      'Required to detect incoming messaging notifications and reply through official Android inline RemoteInput actions.',
    enables: 'Incoming message detection and loop-safe inline replies across supported chat apps.',
    howToEnable:
      'Android Settings → Notification Access → Turn ON "FAIZA Universal Auto Reply", then return to FAIZA.',
    opensSystemSettings: true,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: true,
      dataAccessed:
        'Only sender title and message preview text from notifications that support official inline replies (excluding OTP, 2FA, banking, and auth apps).',
      purpose: 'Detect incoming messages so FAIZA can prepare or send an authorized inline reply.',
      processingLocation:
        'Filtering, cooldown checks, and OTP/bank exclusion run locally on-device. Approved message text is sent to your configured AI backend solely to draft the reply.',
      howToDisable: 'Disable Auto Reply Agent or toggle off "FAIZA Universal Auto Reply" in Android Notification Access Settings.',
      dataDeletionNote: 'Use "Delete Stored Agent Data" inside Privacy Information to wipe saved preferences and local status history.',
    },
  },
  {
    key: 'internet',
    title: 'Internet Access',
    shortTitle: 'Internet',
    category: 'required',
    androidPermission: 'android.permission.INTERNET',
    whyNeeded: 'Required to send authorized reply prompts to your selected AI provider API and receive responses.',
    enables: 'Live AI reply generation, health checks, and fallback routing.',
    howToEnable: 'Declared automatically in the Android app manifest. Ensure Wi-Fi or mobile data is turned on.',
    opensSystemSettings: false,
    requiresNativeAndroid: false,
    privacy: {
      sensitive: false,
      dataAccessed: 'Outbound HTTPS API requests containing only the message context required for the task.',
      purpose: 'Connect to your configured AI models when generating replies.',
      processingLocation: 'Encrypted HTTPS requests sent to your backend API.',
      howToDisable: 'Disable the Auto Reply Agent or turn off network connectivity on your device.',
      dataDeletionNote: 'Clearing app data removes locally cached configuration.',
    },
  },
  {
    key: 'background_service',
    title: 'Background Processing',
    shortTitle: 'Background Service',
    category: 'required',
    androidPermission: 'FOREGROUND_SERVICE & FOREGROUND_SERVICE_SPECIAL_USE',
    whyNeeded:
      'Allows FAIZA to run an explicit, visible foreground notification service so Android does not kill the active Auto Reply Agent.',
    enables: 'Reliable background message handling with a persistent Disable Agent notification control.',
    howToEnable:
      'Granted via Android manifest foreground service declaration. Battery optimization exemption is configured separately below as optional.',
    opensSystemSettings: false,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: false,
      dataAccessed: 'No personal files or screen content; maintains the active Agent lifecycle only.',
      purpose: 'Keep your user-enabled Auto Reply Agent running predictably with a visible status bar indicator.',
      processingLocation: 'Runs locally on-device.',
      howToDisable: 'Tap "Disable Agent" inside FAIZA or directly from the persistent Android notification.',
      dataDeletionNote: 'Stopping the service immediately halts background monitoring.',
    },
  },
  {
    key: 'notifications',
    title: 'Notification Permission',
    shortTitle: 'Alerts & Status',
    category: 'required',
    androidPermission: 'android.permission.POST_NOTIFICATIONS (Android 13+)',
    whyNeeded:
      'Displays live Agent status, failed-reply alerts, and immediate safety notifications if a required permission is revoked.',
    enables: 'Foreground service status controls, error notifications, and revocation warnings.',
    howToEnable: 'Tap Enable Permission and choose Allow. If previously blocked, open Android App Notification Settings.',
    opensSystemSettings: false,
    requiresNativeAndroid: false,
    privacy: {
      sensitive: false,
      dataAccessed: 'No user data is read; only posts outbound status notifications from FAIZA.',
      purpose: 'Keep you informed whenever the Auto Reply Agent is running, fails, or stops due to revoked access.',
      processingLocation: 'Handled locally on-device by Android NotificationManager.',
      howToDisable: 'Android Settings → Apps → FAIZA AI → Notifications.',
      dataDeletionNote: 'Dismiss notifications anytime; no notification history is uploaded.',
    },
  },
  {
    key: 'accessibility',
    title: 'Accessibility Service',
    shortTitle: 'Accessibility',
    category: 'optional',
    conditionalOnAccessibilityFeature: true,
    androidPermission: 'AccessibilityService (BIND_ACCESSIBILITY_SERVICE)',
    whyNeeded:
      'Only needed when you explicitly enable advanced cross-app UI actions beyond official inline notification replies.',
    enables: 'Optional screen-navigation automation and manual UI tasks. Never used as a substitute for official reply APIs.',
    howToEnable:
      'Open Android Accessibility Settings → Installed Apps → "FAIZA Mobile Assistant" → Manually toggle ON.',
    opensSystemSettings: true,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: true,
      dataAccessed:
        'Only visible non-sensitive UI controls during tasks you explicitly trigger. Hard-blocks password fields, OTP/PIN inputs, and banking/authenticator apps.',
      purpose: 'Perform user-triggered navigation or typing only when an official API is unavailable.',
      processingLocation: 'Sensitive-field filtering happens strictly on-device before any data leaves the Accessibility service.',
      howToDisable: 'Android Settings → Accessibility → "FAIZA Mobile Assistant" → Toggle OFF.',
      dataDeletionNote: 'Turning off the toggle immediately unbinds the service; use "Delete Stored Agent Data" to clear preferences.',
    },
  },
  {
    key: 'battery_optimization',
    title: 'Unrestricted Battery (Optional)',
    shortTitle: 'Battery Exemption',
    category: 'optional',
    androidPermission: 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    whyNeeded:
      'Helps prevent aggressive vendor battery savers from pausing the Auto Reply foreground service overnight.',
    enables: 'Improved background uptime on devices with strict Doze or OEM task killers.',
    howToEnable: 'Tap Enable Permission and choose Allow / Unrestricted battery usage.',
    opensSystemSettings: true,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: false,
      dataAccessed: 'No personal data accessed.',
      purpose: 'Exempt the FAIZA background service from aggressive OS sleep policies.',
      processingLocation: 'Local Android system setting.',
      howToDisable: 'Android Settings → Apps → FAIZA AI → Battery → Optimized.',
      dataDeletionNote: 'No data is stored for this setting.',
    },
  },
  {
    key: 'contacts',
    title: 'Contacts Access (Optional)',
    shortTitle: 'Contacts',
    category: 'optional',
    androidPermission: 'android.permission.READ_CONTACTS',
    whyNeeded: 'Only used to match display names locally when you enable contact-aware filtering or WhatsApp shortcuts.',
    enables: 'On-device contact name lookup for messaging rules.',
    howToEnable: 'Tap Enable Permission and choose Allow.',
    opensSystemSettings: false,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: true,
      dataAccessed: 'Contact display names and phone numbers queried strictly on-device.',
      purpose: 'Resolve named contacts locally when explicitly requested.',
      processingLocation: 'Processed 100% locally on-device. Contact lists are never uploaded in bulk.',
      howToDisable: 'Android Settings → Apps → FAIZA AI → Permissions → Contacts → Don’t allow.',
      dataDeletionNote: 'FAIZA does not persist your full contact book.',
    },
  },
  {
    key: 'microphone',
    title: 'Microphone (Optional)',
    shortTitle: 'Microphone',
    category: 'optional',
    androidPermission: 'android.permission.RECORD_AUDIO',
    whyNeeded: 'Not required for Universal Auto Reply. Only used if you trigger voice commands or dictation.',
    enables: 'Hands-free voice chat in English, Bangla, and Banglish.',
    howToEnable: 'Tap Enable Permission and select "While using the app".',
    opensSystemSettings: false,
    requiresNativeAndroid: false,
    privacy: {
      sensitive: true,
      dataAccessed: 'Audio recorded only while you actively invoke voice input.',
      purpose: 'Convert spoken commands into text.',
      processingLocation: 'Captured on-device via SpeechRecognizer or browser audio API only during active voice sessions.',
      howToDisable: 'Android Settings → Apps → FAIZA AI → Permissions → Microphone.',
      dataDeletionNote: 'Audio buffers are discarded immediately after transcription.',
    },
  },
  {
    key: 'camera',
    title: 'Camera (Optional)',
    shortTitle: 'Camera',
    category: 'optional',
    androidPermission: 'android.permission.CAMERA',
    whyNeeded: 'Not required for Universal Auto Reply. Only used for Doctor prescription scan and live vision.',
    enables: 'Camera capture inside Vision and Doctor modes.',
    howToEnable: 'Tap Enable Permission and select "While using the app".',
    opensSystemSettings: false,
    requiresNativeAndroid: false,
    privacy: {
      sensitive: true,
      dataAccessed: 'Camera frames only while you open a scan or vision view.',
      purpose: 'Analyze documents, prescriptions, or objects you choose to capture.',
      processingLocation: 'Captured only on explicit user action; selected images are sent for analysis when submitted.',
      howToDisable: 'Android Settings → Apps → FAIZA AI → Permissions → Camera.',
      dataDeletionNote: 'Images are not retained unless you explicitly save them.',
    },
  },
  {
    key: 'sms',
    title: 'SMS Access (Optional Module)',
    shortTitle: 'SMS Access',
    category: 'optional',
    conditionalOnSmsFeature: true,
    androidPermission: 'READ_SMS / SEND_SMS (Not bundled unless explicitly enabled)',
    whyNeeded:
      'Only applicable if you explicitly install/enable a dedicated SMS auto-reply module. Default builds use official notification inline replies instead.',
    enables: 'Direct SMS reading/sending only in custom SMS-enabled builds.',
    howToEnable: 'No action needed for standard Universal Auto Reply; Notification Access handles SMS apps that support inline reply.',
    opensSystemSettings: true,
    requiresNativeAndroid: true,
    privacy: {
      sensitive: true,
      dataAccessed: 'None in standard builds (SMS permissions are intentionally omitted from AndroidManifest.xml).',
      purpose: 'Protects privacy and Play policy compliance by avoiding unneeded SMS access.',
      processingLocation: 'Not collected.',
      howToDisable: 'Disabled by default in standard APK builds.',
      dataDeletionNote: 'No SMS messages are stored.',
    },
  },
];

export function loadAutoReplyPreferences(): AutoReplyPreferences {
  const defaults: AutoReplyPreferences = {
    requireAccessibilityFeature: false,
    smsModuleEnabled: false,
    allowedApps: [],
    preferredReplyMode: 'remote_input',
    lastCheckedAt: 0,
    deniedHistory: {},
    revokedBanner: null,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(AUTO_REPLY_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AutoReplyPreferences>;
    return {
      requireAccessibilityFeature: Boolean(parsed.requireAccessibilityFeature),
      smsModuleEnabled: Boolean(parsed.smsModuleEnabled),
      allowedApps: Array.isArray(parsed.allowedApps)
        ? parsed.allowedApps.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [],
      preferredReplyMode: parsed.preferredReplyMode === 'draft_only' ? 'draft_only' : 'remote_input',
      lastCheckedAt: typeof parsed.lastCheckedAt === 'number' ? parsed.lastCheckedAt : 0,
      deniedHistory:
        parsed.deniedHistory && typeof parsed.deniedHistory === 'object' ? parsed.deniedHistory : {},
      revokedBanner: parsed.revokedBanner || null,
    };
  } catch {
    return defaults;
  }
}

export function saveAutoReplyPreferences(prefs: AutoReplyPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_REPLY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAutoReplyPreferences(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTO_REPLY_PREFS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function resolveStateFromDenialHistory(
  key: NativePermissionKey,
  deniedHistory: Partial<Record<NativePermissionKey, number>>
): PermissionEngineState {
  const count = deniedHistory[key] || 0;
  if (count >= 2) return 'permanently_denied';
  if (count === 1) return 'denied';
  return 'not_granted';
}

export function evaluatePermissionState(
  descriptor: PermissionDescriptor,
  status: NativePermissionStatus | null,
  isNativeAndroid: boolean,
  deniedHistory: Partial<Record<NativePermissionKey, number>> = {}
): { state: PermissionEngineState; detailNote: string } {
  if (!status) {
    return { state: 'not_granted', detailNote: 'Waiting for initial permission check.' };
  }

  if (descriptor.requiresNativeAndroid && !isNativeAndroid) {
    return {
      state: 'not_applicable',
      detailNote: 'Available inside the FAIZA Android APK.',
    };
  }

  switch (descriptor.key) {
    case 'notification_access': {
      const enabled = Boolean(status.notificationAccess);
      const connected = Boolean(status.notificationListenerConnected);
      if (enabled && connected) {
        return { state: 'granted', detailNote: 'NotificationListenerService enabled and connected.' };
      }
      if (enabled && !connected) {
        return {
          state: 'not_granted',
          detailNote: 'Enabled in settings, waiting for Android service bind. Toggle OFF/ON if delayed.',
        };
      }
      return {
        state: resolveStateFromDenialHistory('notification_access', deniedHistory),
        detailNote: 'Enable manually inside Android Notification Access Settings.',
      };
    }

    case 'accessibility': {
      const enabled = Boolean(status.accessibility);
      const connected = Boolean(status.accessibilityConnected);
      if (enabled && connected) {
        return { state: 'granted', detailNote: 'Accessibility Service enabled and connected.' };
      }
      if (enabled && !connected) {
        return {
          state: 'not_granted',
          detailNote: 'Enabled in settings, waiting for Android to connect the service.',
        };
      }
      return {
        state: resolveStateFromDenialHistory('accessibility', deniedHistory),
        detailNote: 'Must be turned ON manually by you inside Android Accessibility Settings.',
      };
    }

    case 'internet': {
      const hasManifest = status.internet !== false;
      const connected = status.networkConnected !== false;
      if (hasManifest && connected) {
        return { state: 'granted', detailNote: 'Internet permission granted and network active.' };
      }
      if (hasManifest && !connected) {
        return {
          state: 'not_granted',
          detailNote: 'Internet permission declared, but no active network connection was detected.',
        };
      }
      return { state: 'denied', detailNote: 'Android INTERNET permission unavailable.' };
    }

    case 'background_service': {
      if (!isNativeAndroid) {
        return { state: 'not_applicable', detailNote: 'Managed by Android foreground services in the APK.' };
      }
      return {
        state: 'granted',
        detailNote: status.autoReplyRunning
          ? 'Foreground Auto Reply service is currently active.'
          : 'Foreground service permissions are declared and ready.',
      };
    }

    case 'notifications': {
      if (status.notifications) {
        return { state: 'granted', detailNote: 'Alerts, agent status, and revocation warnings enabled.' };
      }
      const isBrowserDenied =
        !isNativeAndroid &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'denied';
      if (isBrowserDenied) {
        return {
          state: 'permanently_denied',
          detailNote: 'Notifications are blocked in browser/app settings. Enable them manually to receive alerts.',
        };
      }
      return {
        state: resolveStateFromDenialHistory('notifications', deniedHistory),
        detailNote:
          isNativeAndroid && status.sdkInt > 0 && status.sdkInt < 33
            ? 'Enable app notifications in Android App Settings.'
            : 'Required on Android 13+ for status, failed reply, and safety notifications.',
      };
    }

    case 'battery_optimization': {
      if (status.batteryOptimizationIgnored) {
        return { state: 'granted', detailNote: 'Unrestricted background battery enabled.' };
      }
      return {
        state: 'not_granted',
        detailNote: 'Optional: Android may pause background services when battery saver is active.',
      };
    }

    case 'contacts': {
      return status.contacts
        ? { state: 'granted', detailNote: 'On-device contacts lookup allowed.' }
        : {
            state: resolveStateFromDenialHistory('contacts', deniedHistory),
            detailNote: 'Optional: only used locally when matching named contacts.',
          };
    }

    case 'microphone': {
      return status.microphone
        ? { state: 'granted', detailNote: 'Voice command microphone access granted.' }
        : {
            state: resolveStateFromDenialHistory('microphone', deniedHistory),
            detailNote: 'Optional: not required for basic Universal Auto Reply.',
          };
    }

    case 'camera': {
      return status.camera
        ? { state: 'granted', detailNote: 'Camera access granted for scan and vision modes.' }
        : {
            state: resolveStateFromDenialHistory('camera', deniedHistory),
            detailNote: 'Optional: not required for basic Universal Auto Reply.',
          };
    }

    case 'sms': {
      if (!status.smsDeclared) {
        return {
          state: 'not_applicable',
          detailNote: 'Not declared in this APK build (uses official Notification inline replies instead).',
        };
      }
      return status.smsGranted
        ? { state: 'granted', detailNote: 'SMS permission granted for optional SMS module.' }
        : {
            state: resolveStateFromDenialHistory('sms', deniedHistory),
            detailNote: 'Only needed if you explicitly activate SMS-only functionality.',
          };
    }

    default:
      return { state: 'not_applicable', detailNote: 'Not used by Universal Auto Reply.' };
  }
}

export function evaluateAgentActivation(
  status: NativePermissionStatus | null,
  isNativeAndroid: boolean,
  prefs: AutoReplyPreferences
): ActivationEvaluation {
  const evaluated: EvaluatedPermissionItem[] = PERMISSION_CATALOG.map((descriptor) => {
    const { state, detailNote } = evaluatePermissionState(
      descriptor,
      status,
      isNativeAndroid,
      prefs.deniedHistory
    );
    const effectiveRequired =
      descriptor.category === 'required' ||
      Boolean(descriptor.conditionalOnAccessibilityFeature && prefs.requireAccessibilityFeature) ||
      Boolean(descriptor.conditionalOnSmsFeature && prefs.smsModuleEnabled);

    return {
      ...descriptor,
      state,
      statusLabel: PERMISSION_STATE_LABELS[state],
      effectiveRequired,
      detailNote,
      canRestore: state !== 'granted' && state !== 'not_applicable',
    };
  });

  const requiredItems = evaluated.filter((item) => item.effectiveRequired);
  const optionalItems = evaluated.filter((item) => !item.effectiveRequired);
  const missingRequired = requiredItems.filter((item) => item.state !== 'granted');
  const applicableItems = evaluated.filter((item) => item.state !== 'not_applicable');
  const grantedCount = applicableItems.filter((item) => item.state === 'granted').length;

  const canActivate = isNativeAndroid && missingRequired.length === 0;

  let summaryMessage = 'All required permissions are verified. Ready to enable Universal Auto Reply Agent.';
  if (!isNativeAndroid) {
    summaryMessage =
      missingRequired.length > 0
        ? `Android APK is required for native Notification Access. Missing: ${missingRequired.map((m) => m.shortTitle).join(', ')}.`
        : 'Previewing in web browser. Install the FAIZA Android APK to activate the native listener.';
  } else if (missingRequired.length > 0) {
    summaryMessage = `Agent remains OFF until required permissions are granted: ${missingRequired.map((m) => m.title).join(', ')}.`;
  }

  return {
    canActivate,
    requiredItems,
    missingRequired,
    optionalItems,
    grantedCount,
    totalApplicable: applicableItems.length,
    summaryMessage,
  };
}

export function detectRevokedPermissions(
  previous: EvaluatedPermissionItem[] | null,
  next: EvaluatedPermissionItem[],
  agentWasRunning: boolean
): EvaluatedPermissionItem | null {
  if (!agentWasRunning) return null;
  // Immediate check against currently missing required permissions
  const missingNow = next.find((item) => item.effectiveRequired && item.state !== 'granted');
  if (missingNow) return missingNow;

  if (!previous) return null;
  for (const prevItem of previous) {
    if (!prevItem.effectiveRequired || prevItem.state !== 'granted') continue;
    const current = next.find((x) => x.key === prevItem.key);
    if (current && current.state !== 'granted') {
      return current;
    }
  }
  return null;
}

export function formatLastCheckedTimestamp(epochMs?: number): string {
  if (!epochMs || !Number.isFinite(epochMs)) return 'Never checked';
  try {
    return new Date(epochMs).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}
