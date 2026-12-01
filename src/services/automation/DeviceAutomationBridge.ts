import { registerPlugin } from '@capacitor/core';
import { isCapacitorNative } from '../../utils/nativeRuntime.ts';
import { getNativeMobileBridge, getNativeScreenBridge } from '../../utils/mobileControl.ts';
import type {
  AccessibilityNodeItem,
  ContactCandidate,
  InstalledAppInfo,
  NativeCapabilities,
  NativePermissionKey,
  NativePermissionStatus,
  ScreenSnapshot,
  UiSelector,
} from './types.ts';

interface FaizaAutomationPluginApi {
  getCapabilities(): Promise<NativeCapabilities>;
  getPermissionStatus(): Promise<NativePermissionStatus>;
  requestPermission(opts: { permission: NativePermissionKey }): Promise<{
    granted?: boolean;
    openedSettings?: boolean;
    prompted?: boolean;
    active?: boolean;
    message?: string;
  }>;
  getInstalledApps(): Promise<{ apps: InstalledAppInfo[]; count: number }>;
  launchApp(opts: { appNameOrPackage: string }): Promise<{
    launched: boolean;
    installed: boolean;
    packageName?: string;
    appName?: string;
    verifiedForeground?: boolean;
    error?: string;
  }>;
  openWhatsAppChat(opts: { phone?: string; message?: string }): Promise<{
    opened: boolean;
    installed: boolean;
    packageName?: string;
    error?: string;
  }>;
  searchContacts(opts: { query: string }): Promise<{
    granted: boolean;
    contacts: ContactCandidate[];
  }>;
  getForegroundApp(): Promise<{
    accessibilityEnabled: boolean;
    packageName: string;
    appName: string;
    windowTitle?: string;
    generation?: number;
  }>;
  getScreenSnapshot(opts: { includeScreenshot?: boolean }): Promise<ScreenSnapshot>;
  findElement(opts: { selector: UiSelector }): Promise<{
    found: boolean;
    count: number;
    elements: AccessibilityNodeItem[];
  }>;
  tapElement(opts: { selector: UiSelector }): Promise<{
    success: boolean;
    method?: string;
    element?: AccessibilityNodeItem;
    error?: string;
  }>;
  longPressElement(opts: { selector: UiSelector }): Promise<{
    success: boolean;
    method?: string;
    element?: AccessibilityNodeItem;
    error?: string;
  }>;
  tapCoordinates(opts: { x: number; y: number }): Promise<{ success: boolean }>;
  typeText(opts: {
    selector?: UiSelector;
    text: string;
    clearFirst?: boolean;
    submit?: boolean;
  }): Promise<{
    success: boolean;
    submitted?: boolean;
    typedText?: string;
    error?: string;
  }>;
  scroll(opts: { direction: 'up' | 'down' | 'left' | 'right'; selector?: UiSelector }): Promise<{
    success: boolean;
    method?: string;
    direction?: string;
  }>;
  swipe(opts: { direction: 'up' | 'down' | 'left' | 'right' }): Promise<{ success: boolean }>;
  pressBack(): Promise<{ success: boolean }>;
  pressHome(): Promise<{ success: boolean }>;
  openRecents(): Promise<{ success: boolean }>;
  openNotifications(): Promise<{ success: boolean }>;
  waitForElement(opts: { selector: UiSelector; timeoutMs?: number }): Promise<{
    found: boolean;
    count: number;
    elements: AccessibilityNodeItem[];
    timedOut?: boolean;
  }>;
  emergencyStop(): Promise<{ stopped: boolean }>;
}

const nativePlugin = registerPlugin<FaizaAutomationPluginApi>('FaizaAutomation');

function hasPluginMethod(name: keyof FaizaAutomationPluginApi): boolean {
  if (typeof window === 'undefined') return false;
  if (!isCapacitorNative()) return false;
  return typeof (nativePlugin as unknown as Record<string, unknown>)[name] === 'function';
}

export const DeviceAutomationBridge = {
  isNativeAndroid(): boolean {
    if (typeof window === 'undefined') return false;
    return isCapacitorNative() || Boolean(getNativeMobileBridge()?.isSupported?.());
  },

  async getCapabilities(): Promise<NativeCapabilities> {
    if (hasPluginMethod('getCapabilities')) {
      try {
        return await nativePlugin.getCapabilities();
      } catch {
        // fall through to JS interface inspection
      }
    }
    const mobile = getNativeMobileBridge();
    const screen = getNativeScreenBridge();
    const nativeDetected = Boolean(mobile?.isSupported?.());
    return {
      isNativeAndroid: nativeDetected,
      sdkInt: 0,
      manufacturer: nativeDetected ? 'Android' : 'WebBrowser',
      model: nativeDetected ? 'Android Device' : 'Browser Sandbox',
      accessibilityEnabled: Boolean(mobile?.isAccessibilityEnabled?.()),
      accessibilityServiceConnected: Boolean(mobile?.isAccessibilityEnabled?.()),
      screenCaptureActive: Boolean(screen?.isActive?.()),
      canTakeAccessibilityScreenshot: false,
      contactsPermissionGranted: false,
      microphonePermissionGranted: false,
      overlayPermissionGranted: false,
    };
  },

  async getPermissionStatus(): Promise<NativePermissionStatus> {
    if (hasPluginMethod('getPermissionStatus')) {
      try {
        return await nativePlugin.getPermissionStatus();
      } catch {
        // fall back cleanly
      }
    }
    const mobile = getNativeMobileBridge();
    const screen = getNativeScreenBridge();
    let micGranted = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        const st = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        micGranted = st.state === 'granted';
      }
    } catch {
      // ignore
    }
    return {
      accessibility: Boolean(mobile?.isAccessibilityEnabled?.()),
      accessibilityConnected: Boolean(mobile?.isAccessibilityEnabled?.()),
      screenCapture: Boolean(screen?.isActive?.()),
      contacts: false,
      microphone: micGranted,
      overlay: false,
      sdkInt: 0,
    };
  },

  async requestPermission(permission: NativePermissionKey): Promise<{
    granted?: boolean;
    openedSettings?: boolean;
    prompted?: boolean;
    active?: boolean;
    message?: string;
  }> {
    if (hasPluginMethod('requestPermission')) {
      return nativePlugin.requestPermission({ permission });
    }
    const mobile = getNativeMobileBridge();
    const screen = getNativeScreenBridge();
    if (permission === 'accessibility' && mobile?.openSystemSetting) {
      mobile.openSystemSetting('accessibility');
      return { openedSettings: true, granted: Boolean(mobile.isAccessibilityEnabled?.()) };
    }
    if (permission === 'screen_capture' && screen?.startCapture) {
      screen.startCapture();
      return { prompted: true };
    }
    if (permission === 'microphone' && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        return { granted: true };
      } catch {
        return { granted: false, message: 'Microphone permission denied in browser.' };
      }
    }
    return {
      granted: false,
      message: `Android APK is required to grant native "${permission}" permission.`,
    };
  },

  async getInstalledApps(): Promise<InstalledAppInfo[]> {
    if (hasPluginMethod('getInstalledApps')) {
      try {
        const res = await nativePlugin.getInstalledApps();
        return Array.isArray(res.apps) ? res.apps : [];
      } catch {
        return [];
      }
    }
    return [];
  },

  async launchApp(appNameOrPackage: string) {
    if (hasPluginMethod('launchApp')) {
      return nativePlugin.launchApp({ appNameOrPackage });
    }
    const mobile = getNativeMobileBridge();
    if (mobile?.openApp) {
      const ok = mobile.openApp(appNameOrPackage);
      return {
        launched: ok,
        installed: ok,
        appName: appNameOrPackage,
        error: ok ? undefined : `Could not launch "${appNameOrPackage}" on this device.`,
      };
    }
    return {
      launched: false,
      installed: false,
      error: 'External Android app launching requires the FAIZA Android APK.',
    };
  },

  async openWhatsAppChat(phone?: string, message?: string) {
    if (hasPluginMethod('openWhatsAppChat')) {
      return nativePlugin.openWhatsAppChat({ phone, message });
    }
    return {
      opened: false,
      installed: false,
      error: 'Direct WhatsApp chat opening requires the FAIZA Android APK.',
    };
  },

  async searchContacts(query: string): Promise<{ granted: boolean; contacts: ContactCandidate[] }> {
    if (hasPluginMethod('searchContacts')) {
      return nativePlugin.searchContacts({ query });
    }
    return { granted: false, contacts: [] };
  },

  async getForegroundApp() {
    if (hasPluginMethod('getForegroundApp')) {
      return nativePlugin.getForegroundApp();
    }
    return {
      accessibilityEnabled: Boolean(getNativeMobileBridge()?.isAccessibilityEnabled?.()),
      packageName: '',
      appName: '',
    };
  },

  async getScreenSnapshot(includeScreenshot = false): Promise<ScreenSnapshot | null> {
    if (!hasPluginMethod('getScreenSnapshot')) return null;
    try {
      return await nativePlugin.getScreenSnapshot({ includeScreenshot });
    } catch {
      return null;
    }
  },

  async findElement(selector: UiSelector) {
    if (!hasPluginMethod('findElement')) {
      return { found: false, count: 0, elements: [] as AccessibilityNodeItem[] };
    }
    return nativePlugin.findElement({ selector });
  },

  async tapElement(selector: UiSelector) {
    if (!hasPluginMethod('tapElement')) {
      return { success: false, error: 'Accessibility plugin unavailable.' };
    }
    return nativePlugin.tapElement({ selector });
  },

  async longPressElement(selector: UiSelector) {
    if (!hasPluginMethod('longPressElement')) {
      return { success: false, error: 'Accessibility plugin unavailable.' };
    }
    return nativePlugin.longPressElement({ selector });
  },

  async tapCoordinates(x: number, y: number) {
    if (hasPluginMethod('tapCoordinates')) {
      return nativePlugin.tapCoordinates({ x, y });
    }
    return { success: false };
  },

  async typeText(params: {
    selector?: UiSelector;
    text: string;
    clearFirst?: boolean;
    submit?: boolean;
  }) {
    if (hasPluginMethod('typeText')) {
      return nativePlugin.typeText(params);
    }
    const mobile = getNativeMobileBridge();
    if (mobile?.typeFocusedText) {
      const ok = mobile.typeFocusedText(params.text);
      return { success: ok, typedText: params.text, error: ok ? undefined : 'Focused input unavailable.' };
    }
    return { success: false, error: 'Accessibility text input requires the FAIZA Android APK.' };
  },

  async scroll(direction: 'up' | 'down' | 'left' | 'right', selector?: UiSelector) {
    if (hasPluginMethod('scroll')) {
      return nativePlugin.scroll({ direction, selector });
    }
    const mobile = getNativeMobileBridge();
    if (mobile?.performSwipe) {
      return { success: mobile.performSwipe(direction), method: 'LEGACY_SWIPE', direction };
    }
    return { success: false };
  },

  async swipe(direction: 'up' | 'down' | 'left' | 'right') {
    if (hasPluginMethod('swipe')) {
      return nativePlugin.swipe({ direction });
    }
    const mobile = getNativeMobileBridge();
    return { success: Boolean(mobile?.performSwipe?.(direction)) };
  },

  async pressBack() {
    if (hasPluginMethod('pressBack')) return nativePlugin.pressBack();
    return { success: Boolean(getNativeMobileBridge()?.performGlobalAction?.('back')) };
  },

  async pressHome() {
    if (hasPluginMethod('pressHome')) return nativePlugin.pressHome();
    return { success: Boolean(getNativeMobileBridge()?.performGlobalAction?.('home')) };
  },

  async openRecents() {
    if (hasPluginMethod('openRecents')) return nativePlugin.openRecents();
    return { success: Boolean(getNativeMobileBridge()?.performGlobalAction?.('recents')) };
  },

  async openNotifications() {
    if (hasPluginMethod('openNotifications')) return nativePlugin.openNotifications();
    return { success: Boolean(getNativeMobileBridge()?.performGlobalAction?.('notifications')) };
  },

  async waitForElement(selector: UiSelector, timeoutMs = 4000) {
    if (!hasPluginMethod('waitForElement')) {
      return { found: false, count: 0, elements: [] as AccessibilityNodeItem[], timedOut: true };
    }
    return nativePlugin.waitForElement({ selector, timeoutMs });
  },

  async emergencyStop() {
    if (hasPluginMethod('emergencyStop')) {
      try {
        return await nativePlugin.emergencyStop();
      } catch {
        return { stopped: true };
      }
    }
    return { stopped: true };
  },
};
