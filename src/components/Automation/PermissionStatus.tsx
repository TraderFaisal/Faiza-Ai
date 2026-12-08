import React, { useCallback, useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  Eye,
  Layers,
  Mic,
  RefreshCw,
  ShieldAlert,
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

  const cards: PermCard[] = [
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
      key: 'microphone',
      title: 'Microphone Permission',
      description: 'Powers Android SpeechRecognizer, Wake-Word detection, and user-controlled Background Voice Service.',
      granted: Boolean(status?.microphone),
      icon: Mic,
      requiredFor: 'Voice Intelligence',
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
    {
      key: 'notifications',
      title: 'Persistent Service Notifications',
      description: 'Displays transparent listening and stop controls whenever foreground voice or overlay is running.',
      granted: Boolean(status?.notifications ?? true),
      icon: Bell,
      requiredFor: 'Android 13+ Foreground Controls',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
            Android Permissions &amp; Safety Matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
            {isNative
              ? `Connected to Native Android SDK ${status?.sdkInt || 'Device'}. Grant only the permissions you want active.`
              : 'Running in Web Browser mode. Native Android permissions activate automatically inside the FAIZA Android APK.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Recheck Status</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl border border-[#77DDF7]/40 bg-[#77DDF7]/10 text-xs text-slate-800 dark:text-[#77DDF7]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                card.granted
                  ? 'border-emerald-500/35 bg-emerald-500/5'
                  : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      card.granted
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                        {card.title}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-slate-500 dark:text-[#8E9BB2]">
                        {card.requiredFor}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-[#9AA8C7] leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
                {card.granted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
                <span
                  className={`text-[11px] font-mono ${
                    card.granted ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {card.granted ? 'GRANTED' : isNative ? 'ACTION NEEDED' : 'APK REQUIRED'}
                </span>
                <button
                  type="button"
                  disabled={busyKey === card.key}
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
