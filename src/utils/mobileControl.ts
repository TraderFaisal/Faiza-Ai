export interface NativeAndroidDeviceStatus {
  supported: boolean;
  platform: string;
  model: string;
  osVersion: string;
  batteryPct: number;
  isCharging: boolean;
  networkConnected: boolean;
  networkType: string;
  accessibilityEnabled: boolean;
  torchOn: boolean;
  screenWidth: number;
  screenHeight: number;
  ramUsedPct?: number;
  storageUsedPct?: number;
}

export interface NativeScreenBridgeApi {
  isSupported?: () => boolean;
  isActive?: () => boolean;
  startCapture?: () => void;
  stopCapture?: () => void;
  pauseCapture?: () => void;
  resumeCapture?: () => void;
  getLatestFrame?: () => string;
}

export interface NativeMobileControlBridgeApi {
  isSupported?: () => boolean;
  getDeviceStatusJson?: () => string;
  isAccessibilityEnabled?: () => boolean;
  openApp?: (appQuery: string) => boolean;
  openSystemSetting?: (settingKey: string) => boolean;
  adjustVolume?: (direction: string) => boolean;
  toggleFlashlight?: (on: boolean) => boolean;
  setClipboardText?: (text: string) => boolean;
  performGlobalAction?: (actionName: string) => boolean;
  performSwipe?: (direction: string) => boolean;
  performTap?: (xPct: number, yPct: number) => boolean;
  typeFocusedText?: (text: string) => boolean;
}

function getScreenBridge(): NativeScreenBridgeApi | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { FaizaScreenBridge?: NativeScreenBridgeApi };
  return win.FaizaScreenBridge || null;
}

function getMobileBridge(): NativeMobileControlBridgeApi | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { FaizaMobileControlBridge?: NativeMobileControlBridgeApi };
  return win.FaizaMobileControlBridge || null;
}

export function isNativeAndroidScreenSupported(): boolean {
  try {
    return Boolean(getScreenBridge()?.isSupported?.());
  } catch {
    return false;
  }
}

export function isNativeAndroidControlSupported(): boolean {
  try {
    return Boolean(getMobileBridge()?.isSupported?.());
  } catch {
    return false;
  }
}

export function getNativeScreenBridge(): NativeScreenBridgeApi | null {
  return getScreenBridge();
}

export function getNativeMobileBridge(): NativeMobileControlBridgeApi | null {
  return getMobileBridge();
}

export function readNativeDeviceStatus(): NativeAndroidDeviceStatus | null {
  try {
    const bridge = getMobileBridge();
    if (!bridge?.getDeviceStatusJson) return null;
    const raw = bridge.getDeviceStatusJson();
    if (!raw) return null;
    return JSON.parse(raw) as NativeAndroidDeviceStatus;
  } catch {
    return null;
  }
}

export function executeNativeMobileCommand(params: {
  action:
    | 'open_app'
    | 'open_settings'
    | 'volume'
    | 'flashlight'
    | 'clipboard'
    | 'global_action'
    | 'swipe'
    | 'tap'
    | 'type_text'
    | 'device_status';
  target?: string;
  value?: string;
}): { executed: boolean; message: string } {
  const bridge = getMobileBridge();
  if (!bridge?.isSupported?.()) {
    return {
      executed: false,
      message:
        'Direct Android hardware controls run inside the FAIZA Android APK or via a paired Android Companion Agent.',
    };
  }

  try {
    switch (params.action) {
      case 'open_app': {
        const target = (params.target || '').trim();
        if (!target) return { executed: false, message: 'App name or package is required.' };
        const ok = Boolean(bridge.openApp?.(target));
        return {
          executed: ok,
          message: ok
            ? `Launched Android app/intent "${target}".`
            : `Could not find installed app matching "${target}".`,
        };
      }
      case 'open_settings': {
        const key = (params.target || 'main').trim();
        const ok = Boolean(bridge.openSystemSetting?.(key));
        return {
          executed: ok,
          message: ok ? `Opened Android "${key}" settings.` : `Unable to open "${key}" settings.`,
        };
      }
      case 'volume': {
        const dir = (params.target || params.value || 'up').trim().toLowerCase();
        const ok = Boolean(bridge.adjustVolume?.(dir));
        return {
          executed: ok,
          message: ok ? `Adjusted Android media volume (${dir}).` : 'Volume control unavailable.',
        };
      }
      case 'flashlight': {
        const rawVal = `${params.target || ''} ${params.value || ''}`.toLowerCase();
        const turnOn = !/\b(off|disable|false|0)\b/.test(rawVal);
        const ok = Boolean(bridge.toggleFlashlight?.(turnOn));
        return {
          executed: ok,
          message: ok
            ? `Flashlight turned ${turnOn ? 'ON' : 'OFF'}.`
            : 'Flashlight unavailable or camera permission denied.',
        };
      }
      case 'clipboard': {
        const txt = params.value || params.target || '';
        const ok = Boolean(bridge.setClipboardText?.(txt));
        return {
          executed: ok,
          message: ok ? 'Copied text to Android clipboard.' : 'Clipboard update failed.',
        };
      }
      case 'global_action': {
        const actName = (params.target || 'home').trim().toLowerCase();
        if (!bridge.isAccessibilityEnabled?.()) {
          bridge.openSystemSetting?.('accessibility');
          return {
            executed: false,
            message:
              'Enable "FAIZA Mobile Assistant" in Android Accessibility Settings to perform Home, Back, Recents, and system gestures.',
          };
        }
        const ok = Boolean(bridge.performGlobalAction?.(actName));
        return {
          executed: ok,
          message: ok
            ? `Executed Android navigation action: ${actName}.`
            : `Accessibility action "${actName}" was not accepted by Android.`,
        };
      }
      case 'swipe': {
        const dir = (params.target || 'down').trim().toLowerCase();
        if (!bridge.isAccessibilityEnabled?.()) {
          bridge.openSystemSetting?.('accessibility');
          return {
            executed: false,
            message: 'Enable "FAIZA Mobile Assistant" in Accessibility Settings to swipe/scroll other apps.',
          };
        }
        const ok = Boolean(bridge.performSwipe?.(dir));
        return {
          executed: ok,
          message: ok ? `Performed Android swipe ${dir}.` : 'Gesture swipe failed.',
        };
      }
      case 'tap': {
        if (!bridge.isAccessibilityEnabled?.()) {
          bridge.openSystemSetting?.('accessibility');
          return {
            executed: false,
            message: 'Enable "FAIZA Mobile Assistant" in Accessibility Settings to dispatch taps.',
          };
        }
        const parts = `${params.target || '50,50'}`.split(',').map((n) => Number(n.trim()));
        const xPct = Number.isFinite(parts[0]) ? Math.min(99, Math.max(1, parts[0])) : 50;
        const yPct = Number.isFinite(parts[1]) ? Math.min(99, Math.max(1, parts[1])) : 50;
        const ok = Boolean(bridge.performTap?.(xPct, yPct));
        return {
          executed: ok,
          message: ok ? `Tapped screen at (${xPct}%, ${yPct}%).` : 'Tap gesture failed.',
        };
      }
      case 'type_text': {
        if (!bridge.isAccessibilityEnabled?.()) {
          bridge.openSystemSetting?.('accessibility');
          return {
            executed: false,
            message: 'Enable "FAIZA Mobile Assistant" in Accessibility Settings to type into focused inputs.',
          };
        }
        const text = params.value || params.target || '';
        const ok = Boolean(bridge.typeFocusedText?.(text));
        return {
          executed: ok,
          message: ok ? 'Typed text into focused Android input.' : 'No editable Android input focused.',
        };
      }
      case 'device_status': {
        const st = readNativeDeviceStatus();
        return {
          executed: Boolean(st),
          message: st
            ? `${st.model} · Battery ${st.batteryPct}% (${st.isCharging ? 'Charging' : 'On Battery'}) · Accessibility ${st.accessibilityEnabled ? 'ON' : 'OFF'}`
            : 'Device telemetry unavailable.',
        };
      }
    }
  } catch (err) {
    return {
      executed: false,
      message: err instanceof Error ? err.message : 'Mobile command failed.',
    };
  }
}
