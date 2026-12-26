import { registerPlugin } from '@capacitor/core';
import { isCapacitorNative } from '../../utils/nativeRuntime.ts';
import { getNativeMobileBridge, getNativeScreenBridge } from '../../utils/mobileControl.ts';
import type {
  AccessibilityNodeItem,
  ActiveFieldInspection,
  AutoReplyAgentStatus,
  ContactCandidate,
  FloatingOrbVisualState,
  InstalledAppInfo,
  KeyboardEditMode,
  KeyboardEditResult,
  MessagingDiagnosticsSnapshot,
  NativeCapabilities,
  NativePermissionKey,
  NativePermissionStatus,
  NativeVoiceStatus,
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
    notApplicable?: boolean;
    permanentlyDenied?: boolean;
    message?: string;
  }>;
  requestAllEssentialPermissions?(): Promise<NativePermissionStatus & {
    prompted?: boolean;
    granted?: boolean;
  }>;
  getAutoReplyStatus?(): Promise<AutoReplyAgentStatus>;
  startAutoReplyAgent?(opts: {
    allowedPackages?: string[];
    requireAccessibility?: boolean;
    allowOtherCompatible?: boolean;
  }): Promise<{
    started: boolean;
    missingPermissions?: NativePermissionKey[];
    error?: string;
  }>;
  getDetectedAppCapabilities?(): Promise<{
    notificationAccess: boolean;
    listenerConnected: boolean;
    apps: Array<{
      packageName: string;
      notificationCount: number;
      hasRemoteInput: boolean;
      allowFreeFormInput: boolean;
      isKnownMessagingApp: boolean;
      hasGroupConversation: boolean;
      hasSensitiveNotification: boolean;
    }>;
    inspectedAt?: number;
    note?: string;
  }>;
  stopAutoReplyAgent?(): Promise<{ stopped: boolean; running: boolean }>;
  sendAutoReplyInline?(opts: { notificationKey: string; replyText: string }): Promise<{
    sent: boolean;
    mechanism?: string;
    packageName?: string;
    failureCategory?: string;
    error?: string;
  }>;
  sendAutoReplyViaAccessibility?(opts: {
    notificationKey: string;
    packageName: string;
    replyText: string;
  }): Promise<{
    sent: boolean;
    verified?: boolean;
    mechanism?: string;
    method?: string;
    packageName?: string;
    failureCategory?: string;
    error?: string;
  }>;
  openNotificationListenerSettings?(): Promise<{ opened: boolean }>;
  openAppDetailsSettings?(): Promise<{ opened: boolean }>;
  getMessagingDiagnostics?(): Promise<MessagingDiagnosticsSnapshot>;
  syncAutoReplyRules?(rules: Record<string, unknown>): Promise<{ synced: boolean; error?: string }>;
  requestNotificationListenerRebind?(): Promise<{
    requested: boolean;
    notificationAccessGranted: boolean;
    listenerConnected: boolean;
    error?: string;
  }>;
  clearAutoReplyData?(): Promise<{ cleared: boolean }>;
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
  getScreenSnapshot(opts: { includeScreenshot?: boolean; forceFreshScreenshot?: boolean }): Promise<ScreenSnapshot>;
  getDisplayMetrics?(): Promise<{
    realWidth: number;
    realHeight: number;
    usableWidth?: number;
    usableHeight?: number;
    density?: number;
    densityDpi?: number;
    statusBarHeight?: number;
    navigationBarHeight?: number;
    rotationDegrees?: number;
    orientation?: 'portrait' | 'landscape';
    screenshotWidth?: number;
    screenshotHeight?: number;
    keyboardVisible?: boolean;
  }>;
  findElement(opts: { selector: UiSelector }): Promise<{
    found: boolean;
    count: number;
    elements: AccessibilityNodeItem[];
  }>;
  tapElement(opts: { selector: UiSelector }): Promise<{
    success: boolean;
    method?: string;
    fallbackUsed?: boolean;
    beforeGeneration?: number;
    newGeneration?: number;
    screenChanged?: boolean;
    errorCategory?: string;
    element?: AccessibilityNodeItem;
    error?: string;
  }>;
  longPressElement(opts: { selector: UiSelector }): Promise<{
    success: boolean;
    method?: string;
    screenChanged?: boolean;
    errorCategory?: string;
    element?: AccessibilityNodeItem;
    error?: string;
  }>;
  tapCoordinates(opts: { x: number; y: number }): Promise<{
    success: boolean;
    method?: string;
    x?: number;
    y?: number;
    screenChanged?: boolean;
    error?: string;
  }>;
  doubleTapCoordinates?(opts: { x: number; y: number }): Promise<{
    success: boolean;
    method?: string;
    screenChanged?: boolean;
    error?: string;
  }>;
  longPressCoordinates?(opts: { x: number; y: number; durationMs?: number }): Promise<{
    success: boolean;
    method?: string;
    screenChanged?: boolean;
    error?: string;
  }>;
  dragCoordinates?(opts: {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    durationMs?: number;
  }): Promise<{
    success: boolean;
    method?: string;
    screenChanged?: boolean;
    error?: string;
  }>;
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
  inspectActiveField(): Promise<ActiveFieldInspection>;
  keyboardEdit(opts: {
    mode: KeyboardEditMode;
    text?: string;
    cursorPosition?: number;
    submit?: boolean;
  }): Promise<KeyboardEditResult>;
  speakNative(opts: {
    text: string;
    rate?: number;
    pitch?: number;
    languageTag?: string;
  }): Promise<{ queued: boolean }>;
  stopNativeSpeech(): Promise<{ stopped: boolean }>;
  startBackgroundVoice(opts: {
    continuous?: boolean;
    wakeWord?: boolean;
    languageTag?: string;
  }): Promise<{ started: boolean; continuous?: boolean; wakeWord?: boolean; error?: string }>;
  stopBackgroundVoice(): Promise<{ stopped: boolean }>;
  startSingleVoiceListen(opts: { languageTag?: string }): Promise<{ started: boolean; error?: string }>;
  getVoiceStatus(): Promise<NativeVoiceStatus>;
  startFloatingOrb(): Promise<{ started: boolean; needsOverlayPermission?: boolean; state?: string; error?: string }>;
  stopFloatingOrb(): Promise<{ stopped: boolean }>;
  setFloatingOrbState(opts: { state: FloatingOrbVisualState; detail?: string }): Promise<{ state: string }>;
  openSystemSetting(opts: { settingKey: string }): Promise<{ opened: boolean; settingKey: string }>;
  openChromeSearch(opts: { query: string }): Promise<{ launched: boolean; url?: string; packageName?: string; error?: string }>;
  openYouTubeSearch(opts: { query: string }): Promise<{
    launched: boolean;
    installed?: boolean;
    usedFallbackBrowser?: boolean;
    url?: string;
    packageName?: string;
    error?: string;
  }>;
  syncCompanionContext(opts: {
    serverOrigin?: string;
    authToken?: string;
    conversationId?: string;
    deviceId?: string;
    deviceProof?: string;
    gmailAccessToken?: string;
    languageTag?: string;
    voicePreset?: string;
    voiceRate?: number;
    sleepTimeoutSec?: number;
    floatingCompact?: boolean;
    floatingSide?: 'left' | 'right';
    floatingYRatio?: number;
    batterySaver?: boolean;
    wakeTouch?: boolean;
    wakeVoice?: boolean;
    avatarMode?: string;
    userName?: string;
  }): Promise<{ synced: boolean; hasAuth?: boolean }>;
  speakWithPreset(opts: { text: string; preset?: string; languageTag?: string }): Promise<{ queued: boolean; preset?: string }>;
  scheduleReminderAlarm(opts: {
    itemId: string;
    title: string;
    body?: string;
    triggerAtMs: number;
    repeatRule?: string;
    speakAloud?: boolean;
  }): Promise<{ scheduled: boolean; canScheduleExact?: boolean }>;
  cancelReminderAlarm(opts: { itemId: string }): Promise<{ cancelled: boolean }>;
  getKeyboardImeStatus(): Promise<{
    installed: boolean;
    enabled: boolean;
    selectedAsDefault: boolean;
    activeImeId?: string;
    packageName?: string;
    serviceId?: string;
  }>;
  openInputMethodSettings(): Promise<{ opened: boolean }>;
  openInputMethodPicker(): Promise<{ opened: boolean }>;
  getNativeDiagnostics(): Promise<{
    isNativeAndroid?: boolean;
    microphone?: boolean;
    overlay?: boolean;
    notifications?: boolean;
    screenCapture?: boolean;
    accessibility?: boolean;
    accessibilityConnected?: boolean;
    backgroundVoiceActive?: boolean;
    floatingOrbActive?: boolean;
    speechRecognizerAvailable?: boolean;
    ttsReady?: boolean;
    exactAlarmsPermitted?: boolean;
    keyboardInstalled?: boolean;
    keyboardEnabled?: boolean;
    keyboardSelected?: boolean;
    batteryOptimizationIgnored?: boolean;
    companionAuthSynced?: boolean;
  }>;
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
    let camGranted = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        const st = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        micGranted = st.state === 'granted';
      }
    } catch {
      // ignore
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        const st = await navigator.permissions.query({ name: 'camera' as PermissionName });
        camGranted = st.state === 'granted';
      }
    } catch {
      // ignore
    }
    const notifGranted =
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission === 'granted'
        : false;
    return {
      accessibility: Boolean(mobile?.isAccessibilityEnabled?.()),
      accessibilityConnected: Boolean(mobile?.isAccessibilityEnabled?.()),
      notificationAccess: false,
      notificationListenerConnected: false,
      internet: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      networkConnected: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      screenCapture: Boolean(screen?.isActive?.()),
      contacts: false,
      microphone: micGranted,
      camera: camGranted,
      mediaImages: true,
      smsDeclared: false,
      smsGranted: false,
      notifications: notifGranted,
      overlay: false,
      batteryOptimizationIgnored: false,
      autoReplyRunning: false,
      backgroundServiceActive: false,
      checkedAt: Date.now(),
      sdkInt: 0,
    };
  },

  async requestPermission(permission: NativePermissionKey): Promise<{
    granted?: boolean;
    openedSettings?: boolean;
    prompted?: boolean;
    active?: boolean;
    notApplicable?: boolean;
    permanentlyDenied?: boolean;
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
    if (permission === 'camera' && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        return { granted: true };
      } catch {
        return { granted: false, message: 'Camera permission denied in browser.' };
      }
    }
    if (permission === 'notifications' && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        return {
          granted: perm === 'granted',
          prompted: true,
          message:
            perm === 'granted'
              ? 'Notifications enabled!'
              : perm === 'denied'
                ? 'Notifications are blocked in your browser/app settings. Enable them to receive alerts.'
                : 'Notification permission dismissed.',
        };
      } catch {
        return { granted: false, message: 'Unable to request Notification permission.' };
      }
    }
    if (permission === 'media') {
      return {
        granted: true,
        message: 'Browser uses the system file picker when uploading photos or prescriptions.',
      };
    }
    if (permission === 'internet') {
      const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
      return {
        granted: online,
        message: online
          ? 'Internet access is available for AI API requests.'
          : 'No internet connection detected. Check Wi-Fi or mobile data.',
      };
    }
    if (permission === 'sms') {
      return {
        granted: false,
        notApplicable: true,
        message: 'SMS permissions are not requested unless an explicit SMS module is enabled in the Android build.',
      };
    }
    if (permission === 'notification_access') {
      return {
        granted: false,
        message: 'Notification Listener access requires the FAIZA Android APK.',
      };
    }
    if (permission === 'app_settings') {
      return {
        openedSettings: false,
        message: 'Android App Settings navigation requires the FAIZA Android APK.',
      };
    }
    return {
      granted: false,
      message: `Android APK is required to grant native "${permission}" permission.`,
    };
  },

  async requestAllEssentialPermissions(): Promise<NativePermissionStatus & {
    prompted?: boolean;
    granted?: boolean;
    message?: string;
  }> {
    if (hasPluginMethod('requestAllEssentialPermissions') && nativePlugin.requestAllEssentialPermissions) {
      try {
        return await nativePlugin.requestAllEssentialPermissions();
      } catch {
        // fall through to sequential prompts
      }
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
    }
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
        audio.getTracks().forEach((t) => t.stop());
      } catch {
        // user may deny mic separately
      }
      try {
        const video = await navigator.mediaDevices.getUserMedia({ video: true });
        video.getTracks().forEach((t) => t.stop());
      } catch {
        // user may deny camera separately
      }
    }
    const status = await this.getPermissionStatus();
    return {
      ...status,
      prompted: true,
      granted: Boolean(status.notifications && status.microphone && status.camera),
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

  async getScreenSnapshot(includeScreenshot = false, forceFreshScreenshot = false): Promise<ScreenSnapshot | null> {
    if (!hasPluginMethod('getScreenSnapshot')) return null;
    try {
      return await nativePlugin.getScreenSnapshot({ includeScreenshot, forceFreshScreenshot });
    } catch {
      return null;
    }
  },

  async getDisplayMetrics() {
    if (hasPluginMethod('getDisplayMetrics') && nativePlugin.getDisplayMetrics) {
      try {
        return await nativePlugin.getDisplayMetrics();
      } catch {
        // fallback below
      }
    }
    return {
      realWidth: typeof window !== 'undefined' ? window.innerWidth : 1080,
      realHeight: typeof window !== 'undefined' ? window.innerHeight : 2400,
      orientation: 'portrait' as const,
      keyboardVisible: false,
    };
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
    return { success: false, error: 'Accessibility plugin unavailable.' };
  },

  async doubleTapCoordinates(x: number, y: number) {
    if (hasPluginMethod('doubleTapCoordinates') && nativePlugin.doubleTapCoordinates) {
      return nativePlugin.doubleTapCoordinates({ x, y });
    }
    return { success: false, error: 'Double tap requires updated FAIZA Android APK.' };
  },

  async longPressCoordinates(x: number, y: number, durationMs = 650) {
    if (hasPluginMethod('longPressCoordinates') && nativePlugin.longPressCoordinates) {
      return nativePlugin.longPressCoordinates({ x, y, durationMs });
    }
    return { success: false, error: 'Coordinate long press requires updated FAIZA Android APK.' };
  },

  async dragCoordinates(startX: number, startY: number, endX: number, endY: number, durationMs = 320) {
    if (hasPluginMethod('dragCoordinates') && nativePlugin.dragCoordinates) {
      return nativePlugin.dragCoordinates({ startX, startY, endX, endY, durationMs });
    }
    return { success: false, error: 'Drag/swipe gesture requires updated FAIZA Android APK.' };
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

  async inspectActiveField(): Promise<ActiveFieldInspection> {
    if (hasPluginMethod('inspectActiveField')) {
      try {
        return await nativePlugin.inspectActiveField();
      } catch {
        // fallback below
      }
    }
    return {
      hasEditableField: false,
      accessibilityEnabled: false,
      reason: 'Active Android field inspection requires the FAIZA Android APK with Accessibility enabled.',
    };
  },

  async keyboardEdit(params: {
    mode: KeyboardEditMode;
    text?: string;
    cursorPosition?: number;
    submit?: boolean;
  }): Promise<KeyboardEditResult> {
    if (hasPluginMethod('keyboardEdit')) {
      return nativePlugin.keyboardEdit(params);
    }
    return {
      success: false,
      verified: false,
      reason: 'Cross-app Android keyboard control requires the FAIZA Android APK.',
    };
  },

  async speakNative(_text: string, _opts?: { rate?: number; pitch?: number; languageTag?: string }) {
    // Robotic native Android TextToSpeech is permanently disabled.
    return {
      queued: false,
      blocked: true,
      reason: 'Native robotic TTS is permanently disabled. Use exclusive custom FAIZA voice.',
    };
  },

  async stopNativeSpeech() {
    if (hasPluginMethod('stopNativeSpeech')) {
      try {
        return await nativePlugin.stopNativeSpeech();
      } catch {
        return { stopped: true };
      }
    }
    return { stopped: true };
  },

  async startBackgroundVoice(opts?: {
    continuous?: boolean;
    wakeWord?: boolean;
    languageTag?: string;
  }) {
    if (hasPluginMethod('startBackgroundVoice')) {
      return nativePlugin.startBackgroundVoice(opts || {});
    }
    return {
      started: false,
      error: 'Foreground microphone service is available inside the FAIZA Android APK.',
    };
  },

  async stopBackgroundVoice() {
    if (hasPluginMethod('stopBackgroundVoice')) {
      return nativePlugin.stopBackgroundVoice();
    }
    return { stopped: true };
  },

  async startSingleVoiceListen(languageTag?: string) {
    if (hasPluginMethod('startSingleVoiceListen')) {
      return nativePlugin.startSingleVoiceListen({ languageTag });
    }
    return {
      started: false,
      error: 'Native SpeechRecognizer requires the FAIZA Android APK.',
    };
  },

  async getVoiceStatus(): Promise<NativeVoiceStatus> {
    if (hasPluginMethod('getVoiceStatus')) {
      try {
        return await nativePlugin.getVoiceStatus();
      } catch {
        // fallback below
      }
    }
    return {
      state: 'IDLE',
      continuousMode: false,
      wakeWordRequired: false,
      languageTag: 'bn-BD',
      ttsReady: false,
      backgroundServiceRunning: false,
    };
  },

  async startFloatingOrb() {
    if (hasPluginMethod('startFloatingOrb')) {
      return nativePlugin.startFloatingOrb();
    }
    return {
      started: false,
      error: 'System-wide floating overlay orb requires the FAIZA Android APK.',
    };
  },

  async stopFloatingOrb() {
    if (hasPluginMethod('stopFloatingOrb')) {
      return nativePlugin.stopFloatingOrb();
    }
    return { stopped: true };
  },

  async setFloatingOrbState(state: FloatingOrbVisualState, detail = '') {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('faiza-web-orb-state', { detail: { state, detail } }));
    }
    if (hasPluginMethod('setFloatingOrbState')) {
      try {
        return await nativePlugin.setFloatingOrbState({ state, detail });
      } catch {
        return { state };
      }
    }
    return { state };
  },

  async openSystemSetting(settingKey: string) {
    if (hasPluginMethod('openSystemSetting')) {
      return nativePlugin.openSystemSetting({ settingKey });
    }
    const mobile = getNativeMobileBridge();
    if (mobile?.openSystemSetting) {
      return { opened: Boolean(mobile.openSystemSetting(settingKey)), settingKey };
    }
    return { opened: false, settingKey };
  },

  async openChromeSearch(query: string) {
    if (hasPluginMethod('openChromeSearch')) {
      return nativePlugin.openChromeSearch({ query });
    }
    return {
      launched: false,
      error: 'Native Chrome launch requires the FAIZA Android APK.',
    };
  },

  async openYouTubeSearch(query: string) {
    if (hasPluginMethod('openYouTubeSearch')) {
      return nativePlugin.openYouTubeSearch({ query });
    }
    return {
      launched: false,
      installed: false,
      usedFallbackBrowser: false,
      error: 'Native YouTube search intent requires the FAIZA Android APK.',
    };
  },

  async syncCompanionContext(opts: Parameters<FaizaAutomationPluginApi['syncCompanionContext']>[0]) {
    if (hasPluginMethod('syncCompanionContext')) {
      try {
        return await nativePlugin.syncCompanionContext(opts);
      } catch {
        return { synced: false };
      }
    }
    return { synced: false };
  },

  async speakNativePreset(_text: string, _preset = 'Normal', _languageTag?: string) {
    // Robotic native Android TextToSpeech is permanently disabled.
    return {
      queued: false,
      blocked: true,
      reason: 'Native robotic TTS is permanently disabled. Use exclusive custom FAIZA voice.',
    };
  },

  async scheduleReminderAlarm(opts: Parameters<FaizaAutomationPluginApi['scheduleReminderAlarm']>[0]) {
    if (hasPluginMethod('scheduleReminderAlarm')) {
      try {
        return await nativePlugin.scheduleReminderAlarm(opts);
      } catch {
        return { scheduled: false };
      }
    }
    return { scheduled: false };
  },

  async cancelReminderAlarm(itemId: string) {
    if (hasPluginMethod('cancelReminderAlarm')) {
      try {
        return await nativePlugin.cancelReminderAlarm({ itemId });
      } catch {
        return { cancelled: false };
      }
    }
    return { cancelled: false };
  },

  async getKeyboardImeStatus() {
    if (hasPluginMethod('getKeyboardImeStatus')) {
      try {
        return await nativePlugin.getKeyboardImeStatus();
      } catch {
        // fallback below
      }
    }
    return {
      installed: false,
      enabled: false,
      selectedAsDefault: false,
    };
  },

  async openInputMethodSettings() {
    if (hasPluginMethod('openInputMethodSettings')) {
      return nativePlugin.openInputMethodSettings();
    }
    return { opened: false };
  },

  async openInputMethodPicker() {
    if (hasPluginMethod('openInputMethodPicker')) {
      return nativePlugin.openInputMethodPicker();
    }
    return { opened: false };
  },

  async getNativeDiagnostics() {
    if (hasPluginMethod('getNativeDiagnostics')) {
      try {
        return await nativePlugin.getNativeDiagnostics();
      } catch {
        // fallback below
      }
    }
    return {
      isNativeAndroid: false,
      microphone: false,
      overlay: false,
      notifications: false,
      screenCapture: false,
      accessibility: false,
      accessibilityConnected: false,
      backgroundVoiceActive: false,
      floatingOrbActive: false,
      speechRecognizerAvailable: false,
      ttsReady: false,
      exactAlarmsPermitted: false,
      keyboardInstalled: false,
      keyboardEnabled: false,
      keyboardSelected: false,
      batteryOptimizationIgnored: false,
      companionAuthSynced: false,
    };
  },

  async getAutoReplyStatus(): Promise<AutoReplyAgentStatus> {
    if (hasPluginMethod('getAutoReplyStatus') && nativePlugin.getAutoReplyStatus) {
      try {
        return await nativePlugin.getAutoReplyStatus();
      } catch {
        // fall through safely
      }
    }
    return {
      running: false,
      startedAt: 0,
      requireAccessibility: false,
      missingPermissions: ['notification_access'],
      notificationListenerConnected: false,
      allowedPackages: [],
    };
  },

  async startAutoReplyAgent(opts: {
    allowedPackages?: string[];
    requireAccessibility?: boolean;
    allowOtherCompatible?: boolean;
  }) {
    if (hasPluginMethod('startAutoReplyAgent') && nativePlugin.startAutoReplyAgent) {
      return nativePlugin.startAutoReplyAgent(opts);
    }
    return {
      started: false,
      missingPermissions: ['notification_access'] as NativePermissionKey[],
      error: 'Universal Auto Reply Agent requires the FAIZA Android APK with Notification Access granted.',
    };
  },

  async getDetectedAppCapabilities() {
    if (hasPluginMethod('getDetectedAppCapabilities') && nativePlugin.getDetectedAppCapabilities) {
      try {
        return await nativePlugin.getDetectedAppCapabilities();
      } catch {
        // fall through safely
      }
    }
    return {
      notificationAccess: false,
      listenerConnected: false,
      apps: [],
      note: 'Live notification inspection requires the FAIZA Android APK with Notification Access granted.',
    };
  },

  async stopAutoReplyAgent() {
    if (hasPluginMethod('stopAutoReplyAgent') && nativePlugin.stopAutoReplyAgent) {
      try {
        return await nativePlugin.stopAutoReplyAgent();
      } catch {
        return { stopped: true, running: false };
      }
    }
    return { stopped: true, running: false };
  },

  async sendAutoReplyInline(
    notificationKey: string,
    replyText: string
  ): Promise<{
    sent: boolean;
    mechanism?: string;
    packageName?: string;
    failureCategory?: string;
    error?: string;
  }> {
    if (hasPluginMethod('sendAutoReplyInline') && nativePlugin.sendAutoReplyInline) {
      return nativePlugin.sendAutoReplyInline({ notificationKey, replyText });
    }
    return {
      sent: false,
      failureCategory: 'permission_missing',
      error: 'Inline RemoteInput replies require the FAIZA Android APK.',
    };
  },

  async sendAutoReplyViaAccessibility(
    notificationKey: string,
    packageName: string,
    replyText: string
  ): Promise<{
    sent: boolean;
    verified?: boolean;
    mechanism?: string;
    method?: string;
    packageName?: string;
    failureCategory?: string;
    error?: string;
  }> {
    if (hasPluginMethod('sendAutoReplyViaAccessibility') && nativePlugin.sendAutoReplyViaAccessibility) {
      return nativePlugin.sendAutoReplyViaAccessibility({ notificationKey, packageName, replyText });
    }
    return {
      sent: false,
      failureCategory: 'permission_missing',
      error: 'Accessibility auto-reply fallback requires the FAIZA Android APK with Accessibility Service enabled.',
    };
  },

  async openNotificationListenerSettings() {
    if (hasPluginMethod('openNotificationListenerSettings') && nativePlugin.openNotificationListenerSettings) {
      return nativePlugin.openNotificationListenerSettings();
    }
    return { opened: false };
  },

  async openAppDetailsSettings() {
    if (hasPluginMethod('openAppDetailsSettings') && nativePlugin.openAppDetailsSettings) {
      return nativePlugin.openAppDetailsSettings();
    }
    return { opened: false };
  },

  async getMessagingDiagnostics(): Promise<MessagingDiagnosticsSnapshot> {
    if (hasPluginMethod('getMessagingDiagnostics') && nativePlugin.getMessagingDiagnostics) {
      try {
        return await nativePlugin.getMessagingDiagnostics();
      } catch {
        // fall through safely
      }
    }
    return {
      notificationAccessGranted: false,
      notificationListenerStatus: 'Disconnected',
      accessibilityServiceStatus: 'Disabled',
      incomingDetectionStatus: 'Idle',
      aiReplyStatus: 'Idle',
      remoteInputStatus: 'Unknown',
      messageSendStatus: 'Idle',
      lastIncomingTimestamp: 0,
      lastReplyTimestamp: 0,
      lastTargetPackage: '',
      lastTargetAppName: '',
      lastFailureCategory: '',
      lastFailureReason: 'Native Android APK required for live messaging listener diagnostics.',
      lastError: '',
      lastMechanism: 'NONE',
      incomingCount: 0,
      repliedCount: 0,
      failedCount: 0,
      duplicateSkippedCount: 0,
      sensitiveBlockedCount: 0,
      autoReplyServiceRunning: false,
      batteryOptimizationIgnored: false,
      companionAuthSynced: false,
      checkedAt: Date.now(),
    };
  },

  async syncAutoReplyRules(rules: Record<string, unknown>): Promise<{ synced: boolean; error?: string }> {
    if (hasPluginMethod('syncAutoReplyRules') && nativePlugin.syncAutoReplyRules) {
      try {
        return await nativePlugin.syncAutoReplyRules(rules);
      } catch (err) {
        return { synced: false, error: err instanceof Error ? err.message : 'Rule sync failed.' };
      }
    }
    return { synced: false };
  },

  async requestNotificationListenerRebind(): Promise<{
    requested: boolean;
    notificationAccessGranted: boolean;
    listenerConnected: boolean;
    error?: string;
  }> {
    if (hasPluginMethod('requestNotificationListenerRebind') && nativePlugin.requestNotificationListenerRebind) {
      try {
        return await nativePlugin.requestNotificationListenerRebind();
      } catch (err) {
        return {
          requested: false,
          notificationAccessGranted: false,
          listenerConnected: false,
          error: err instanceof Error ? err.message : 'Failed to request listener rebind.',
        };
      }
    }
    return {
      requested: false,
      notificationAccessGranted: false,
      listenerConnected: false,
      error: 'Notification listener rebind requires the FAIZA Android APK.',
    };
  },

  async clearAutoReplyData() {
    if (hasPluginMethod('clearAutoReplyData') && nativePlugin.clearAutoReplyData) {
      try {
        return await nativePlugin.clearAutoReplyData();
      } catch {
        return { cleared: false };
      }
    }
    return { cleared: true };
  },
};
