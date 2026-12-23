import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import type { NativePermissionKey, NativePermissionStatus } from './types.ts';

export interface PermissionGuidanceItem {
  key: NativePermissionKey;
  title: string;
  granted: boolean;
  optional?: boolean;
  buttonLabel: string;
  explanation: string;
  howToEnable: string;
}

export const AutomationPermissionManager = {
  async getStatus(): Promise<NativePermissionStatus> {
    return DeviceAutomationBridge.getPermissionStatus();
  },

  async getDetailedList(): Promise<{
    isNativeAndroid: boolean;
    status: NativePermissionStatus;
    items: PermissionGuidanceItem[];
  }> {
    const isNativeAndroid = DeviceAutomationBridge.isNativeAndroid();
    const status = await this.getStatus();

    const items: PermissionGuidanceItem[] = [
      {
        key: 'accessibility',
        title: 'Android Accessibility Service',
        granted: status.accessibility && status.accessibilityConnected,
        buttonLabel: status.accessibility ? 'Accessibility Enabled' : 'Open Accessibility Settings',
        explanation:
          'Allows FAIZA to read visible screen controls, click buttons, scroll feeds, enter text, and verify actions inside other apps only during tasks you trigger.',
        howToEnable:
          'Open Accessibility Settings → Downloaded / Installed Apps → FAIZA Mobile Assistant → Turn ON.',
      },
      {
        key: 'screen_capture',
        title: 'Screen Capture (MediaProjection)',
        granted: status.screenCapture,
        optional: true,
        buttonLabel: status.screenCapture ? 'Screen Capture Active' : 'Start Screen Capture',
        explanation:
          'Lets FAIZA visually analyze screenshots with OCR & Vision when Accessibility text alone is not enough. Runs only with a visible foreground notification.',
        howToEnable: 'Tap Start Screen Capture and approve the Android system sharing prompt.',
      },
      {
        key: 'contacts',
        title: 'Contacts Access (On-Device Only)',
        granted: status.contacts,
        buttonLabel: status.contacts ? 'Contacts Granted' : 'Request Contacts Permission',
        explanation:
          'Used strictly on-device when you ask FAIZA to message a named contact (e.g. WhatsApp). Your contact list is never uploaded in bulk.',
        howToEnable: 'Tap Request Contacts Permission and choose Allow when prompted.',
      },
      {
        key: 'microphone',
        title: 'Microphone (Voice Commands)',
        granted: status.microphone,
        buttonLabel: status.microphone ? 'Microphone Granted' : 'Request Microphone',
        explanation:
          'Used for hands-free voice commands and voice confirmation in English, Bangla, and Banglish.',
        howToEnable: 'Tap Request Microphone and select While using the app.',
      },
      {
        key: 'notifications',
        title: 'Notifications & Live Alerts',
        granted: Boolean(status.notifications),
        buttonLabel: status.notifications ? 'Notifications Allowed' : 'Allow Notifications',
        explanation:
          'Allows FAIZA to deliver reminders, task updates, and foreground service controls on Android 13+ and web browsers.',
        howToEnable: 'Tap Allow Notifications and choose Allow when prompted.',
      },
      {
        key: 'camera',
        title: 'Camera Access (Vision & Scan)',
        granted: Boolean(status.camera),
        buttonLabel: status.camera ? 'Camera Granted' : 'Request Camera',
        explanation:
          'Enables prescription scanning, medical report capture, and live visual camera intelligence.',
        howToEnable: 'Tap Request Camera and select While using the app.',
      },
      {
        key: 'media',
        title: 'Photos & Media Access',
        granted: Boolean(status.mediaImages),
        optional: true,
        buttonLabel: status.mediaImages ? 'Media Allowed' : 'Allow Photos & Media',
        explanation:
          'Lets you pick saved prescriptions, lab reports, and screenshots from your device gallery.',
        howToEnable: 'Tap Allow Photos & Media and confirm access.',
      },
      {
        key: 'overlay',
        title: 'Display Over Other Apps (Optional HUD)',
        granted: status.overlay,
        optional: true,
        buttonLabel: status.overlay ? 'Overlay Allowed' : 'Open Overlay Settings',
        explanation:
          'Allows Android overlay indicator support while FAIZA runs tasks across external apps.',
        howToEnable: 'Open Overlay Settings → FAIZA AI → Allow display over other apps.',
      },
    ];

    return { isNativeAndroid, status, items };
  },

  async ensurePermission(key: NativePermissionKey): Promise<{
    granted: boolean;
    openedSettings?: boolean;
    explanation: string;
  }> {
    const status = await this.getStatus();
    if (key === 'accessibility' && status.accessibility && status.accessibilityConnected) {
      return { granted: true, explanation: 'Accessibility Service is active.' };
    }
    if (key === 'contacts' && status.contacts) {
      return { granted: true, explanation: 'Contacts permission is granted.' };
    }
    if (key === 'microphone' && status.microphone) {
      return { granted: true, explanation: 'Microphone permission is granted.' };
    }
    if (key === 'camera' && status.camera) {
      return { granted: true, explanation: 'Camera permission is granted.' };
    }
    if (key === 'notifications' && status.notifications) {
      return { granted: true, explanation: 'Notifications permission is granted.' };
    }
    if (key === 'media' && status.mediaImages) {
      return { granted: true, explanation: 'Photos & media permission is granted.' };
    }
    if (key === 'screen_capture' && status.screenCapture) {
      return { granted: true, explanation: 'Screen capture is active.' };
    }
    if (key === 'overlay' && status.overlay) {
      return { granted: true, explanation: 'Overlay permission is granted.' };
    }

    const res = await DeviceAutomationBridge.requestPermission(key);
    const refreshed = await this.getStatus();
    const nowGranted =
      key === 'accessibility'
        ? refreshed.accessibility && refreshed.accessibilityConnected
        : key === 'contacts'
          ? refreshed.contacts
          : key === 'microphone'
            ? refreshed.microphone
            : key === 'camera'
              ? Boolean(refreshed.camera)
              : key === 'notifications'
                ? Boolean(refreshed.notifications)
                : key === 'media'
                  ? Boolean(refreshed.mediaImages)
                  : key === 'screen_capture'
                    ? refreshed.screenCapture
                    : refreshed.overlay;

    return {
      granted: Boolean(res.granted || nowGranted),
      openedSettings: res.openedSettings,
      explanation:
        res.message ||
        (key === 'accessibility'
          ? 'Please turn ON "FAIZA Mobile Assistant" in Android Accessibility Settings, then return and tap Retry.'
          : key === 'contacts'
            ? 'Contacts permission is needed to find the recipient phone number locally on your phone.'
            : `Please grant ${key} permission to continue.`),
    };
  },
};
