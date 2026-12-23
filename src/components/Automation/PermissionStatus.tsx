import React, { useCallback, useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Camera,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Layers,
  Mic,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type { NativePermissionKey, NativePermissionStatus } from '../../services/automation/types.ts';

interface PermCard {
  key: NativePermissionKey;
  title: string;
  description: string;
  granted: boolean;
  icon: React.ComponentType<{ className?: string }>;
  requiredFor: string;
  essential?: boolean;
  browserSupported?: boolean;
}

export const PermissionStatus: React.FC = () => {
  const isNative = DeviceAutomationBridge.isNativeAndroid();
  const [status, setStatus] = useState<NativePermissionStatus | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const next = await DeviceAutomationBridge.getPermissionStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh]);

  const handleRequest = async (key: NativePermissionKey) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await DeviceAutomationBridge.requestPermission(key);
      if (res.message) setFeedback(res.message);
      await refresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to request permission.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleGrantAll = async () => {
    setBusyKey('all');
    setFeedback(null);
    try {
      const res = await DeviceAutomationBridge.requestAllEssentialPermissions();
      setStatus(res);
      const count = [res.notifications, res.camera, res.microphone].filter(Boolean).length;
      setFeedback(
        count === 3
          ? 'All essential permissions (Notifications, Camera, Microphone) are granted!'
          : `Updated permissions (${count}/3 core active). Tap any remaining card to allow it.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to request permissions.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleTestNotification = () => {
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        setFeedback('Browser Notification API is not supported on this device.');
        return;
      }
      if (Notification.permission !== 'granted') {
        setFeedback('Allow Notifications first, then tap Test Alert.');
        return;
      }
      new Notification('FAIZA AI', {
        body: 'Notifications are working properly on this device!',
        icon: '/assets/faiza-avatar.png',
      });
      setFeedback('Test notification sent.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not send test notification.');
    }
  };

  const cards: PermCard[] = [
    {
      key: 'notifications',
      title: 'Notifications & Alerts',
      description: 'Delivers reminders, background voice controls, task completion alerts, and Android 13+ foreground status.',
      granted: Boolean(status?.notifications),
      icon: Bell,
      requiredFor: 'Reminders & APK Services',
      essential: true,
      browserSupported: true,
    },
    {
      key: 'camera',
      title: 'Camera Access',
      description: 'Powers Prescription Reader, medical report capture, visual Q&A, and live camera analysis.',
      granted: Boolean(status?.camera),
      icon: Camera,
      requiredFor: 'Doctor Scan & Vision',
      essential: true,
      browserSupported: true,
    },
    {
      key: 'microphone',
      title: 'Microphone Permission',
      description: 'Powers Android SpeechRecognizer, Wake-Word detection, and hands-free Bangla/English voice mode.',
      granted: Boolean(status?.microphone),
      icon: Mic,
      requiredFor: 'Voice Intelligence',
      essential: true,
      browserSupported: true,
    },
    {
      key: 'media',
      title: 'Photos & Media Access',
      description: 'Lets you pick prescriptions, lab reports, and screenshots stored on your phone gallery.',
      granted: Boolean(status?.mediaImages),
      icon: ImageIcon,
      requiredFor: 'Uploads & Gallery',
      essential: true,
      browserSupported: true,
    },
    {
      key: 'contacts',
      title: 'Contacts (On-Device Only)',
      description: 'Resolves contact names strictly locally on your phone before opening a WhatsApp chat.',
      granted: Boolean(status?.contacts),
      icon: Users,
      requiredFor: 'WhatsApp Contacts',
    },
    {
      key: 'accessibility',
      title: 'Android Accessibility Service',
      description: 'Reads visible UI trees, clicks buttons, scrolls, navigates, and types into focused text inputs.',
      granted: Boolean(status?.accessibility && status?.accessibilityConnected),
      icon: Smartphone,
      requiredFor: 'App Control & Keyboard Engine',
    },
    {
      key: 'overlay',
      title: 'Display Over Other Apps',
      description: 'Lets the Floating FAIZA Holographic Orb stay interactive above WhatsApp, Chrome, and other apps.',
      granted: Boolean(status?.overlay),
      icon: Layers,
      requiredFor: 'Floating Orb Overlay',
    },
    {
      key: 'screen_capture',
      title: 'MediaProjection Screen Capture',
      description: 'Captures active Android screen frames for Screen Vision and Trading chart inspection.',
      granted: Boolean(status?.screenCapture),
      icon: Eye,
      requiredFor: 'Visual Screen Analysis',
    },
    {
      key: 'battery_optimization',
      title: 'Unrestricted Background Battery',
      description: 'Prevents Android from aggressively killing the Foreground Voice or Floating Orb service.',
      granted: Boolean(status?.batteryOptimizationIgnored),
      icon: BatteryCharging,
      requiredFor: 'Background Stability',
    },
  ];

  const grantedCount = cards.filter((c) => c.granted).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Device &amp; APK Permissions Hub
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
              {grantedCount}/{cards.length} ACTIVE
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
            {isNative
              ? `Connected to Native Android SDK ${status?.sdkInt || 'Device'}. Allow all essential permissions for full APK control.`
              : 'Web Browser mode active. Camera, Microphone & Notifications work right here; Accessibility & Overlay activate in the Android APK.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyKey === 'all'}
            onClick={() => void handleGrantAll()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{busyKey === 'all' ? 'Requesting...' : 'Grant All Essential Access'}</span>
          </button>
          <button
            type="button"
            onClick={handleTestNotification}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Test Alert</span>
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Recheck</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl border border-[#77DDF7]/40 bg-[#77DDF7]/10 text-xs text-slate-800 dark:text-[#77DDF7]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          const badgeText = card.granted
            ? 'GRANTED'
            : isNative || card.browserSupported
              ? 'ACTION NEEDED'
              : 'APK REQUIRED';
          return (
            <div
              key={card.key}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                card.granted
                  ? 'border-emerald-500/35 bg-emerald-500/5'
                  : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      card.granted
                        ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-500 dark:text-amber-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                        {card.title}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/5 text-slate-600 dark:text-[#8E9BB2]">
                        {card.requiredFor}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-[#9AA8C7] leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
                {card.granted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
                <span
                  className={`text-[11px] font-mono ${
                    card.granted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {badgeText}
                </span>
                <button
                  type="button"
                  disabled={busyKey === card.key || busyKey === 'all'}
                  onClick={() => void handleRequest(card.key)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#0284C7] dark:text-[#77DDF7] hover:bg-[#77DDF7]/20 disabled:opacity-50"
                >
                  {busyKey === card.key
                    ? 'Opening...'
                    : card.granted
                      ? 'Configure'
                      : 'Enable / Grant'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
