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
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type { NativePermissionKey, NativePermissionStatus } from '../../services/automation/types.ts';

export const PERMISSIONS_PROMPT_DISMISSED_KEY = 'faiza_permissions_prompt_dismissed_v1';
export const OPEN_PERMISSIONS_HUB_EVENT = 'faiza:open-permissions-hub';

interface DevicePermissionsOnboardingModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

interface PermItem {
  key: NativePermissionKey;
  label: string;
  sublabel: string;
  granted: boolean;
  essential: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const DevicePermissionsOnboardingModal: React.FC<DevicePermissionsOnboardingModalProps> = ({
  forceOpen = false,
  onClose,
}) => {
  const isNative = DeviceAutomationBridge.isNativeAndroid();
  const [open, setOpen] = useState(forceOpen);
  const [status, setStatus] = useState<NativePermissionStatus | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    const next = await DeviceAutomationBridge.getPermissionStatus();
    setStatus(next);
    return next;
  }, []);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      void loadStatus();
    }
  }, [forceOpen, loadStatus]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const next = await loadStatus();
      if (!active || forceOpen) return;
      try {
        const dismissed = localStorage.getItem(PERMISSIONS_PROMPT_DISMISSED_KEY) === '1';
        if (dismissed) return;
      } catch {
        // ignore storage errors
      }
      const coreReady = Boolean(next.notifications && next.camera && next.microphone);
      if (!coreReady) {
        setOpen(true);
      }
    };
    const timer = window.setTimeout(() => {
      void init();
    }, 900);

    const onOpenEvent = () => {
      setOpen(true);
      setFeedback(null);
      void loadStatus();
    };
    window.addEventListener(OPEN_PERMISSIONS_HUB_EVENT, onOpenEvent);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadStatus();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener(OPEN_PERMISSIONS_HUB_EVENT, onOpenEvent);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [forceOpen, loadStatus]);

  const handleClose = () => {
    try {
      localStorage.setItem(PERMISSIONS_PROMPT_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setOpen(false);
    onClose?.();
  };

  const handleAllowOne = async (key: NativePermissionKey) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await DeviceAutomationBridge.requestPermission(key);
      if (res.message) setFeedback(res.message);
      await loadStatus();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to request permission.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAllowAll = async () => {
    setBusyKey('all');
    setFeedback(null);
    try {
      const next = await DeviceAutomationBridge.requestAllEssentialPermissions();
      setStatus(next);
      const count = [next.notifications, next.camera, next.microphone].filter(Boolean).length;
      if (count === 3) {
        setFeedback('All core permissions granted! You can enable optional APK controls anytime.');
      } else {
        setFeedback(`Updated permissions (${count}/3 core active). Tap any remaining toggle to grant access.`);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not request permissions.');
    } finally {
      setBusyKey(null);
    }
  };

  if (!open) return null;

  const items: PermItem[] = [
    {
      key: 'notifications',
      label: 'Notifications & Alerts',
      sublabel: 'Reminders, live updates & APK service controls',
      granted: Boolean(status?.notifications),
      essential: true,
      icon: Bell,
    },
    {
      key: 'camera',
      label: 'Camera Access',
      sublabel: 'Prescription scan, reports & visual AI',
      granted: Boolean(status?.camera),
      essential: true,
      icon: Camera,
    },
    {
      key: 'microphone',
      label: 'Microphone & Voice',
      sublabel: 'Bangla, Banglish & English hands-free voice',
      granted: Boolean(status?.microphone),
      essential: true,
      icon: Mic,
    },
    {
      key: 'media',
      label: 'Photos & Media',
      sublabel: 'Upload prescriptions, lab reports & screenshots',
      granted: Boolean(status?.mediaImages),
      essential: true,
      icon: ImageIcon,
    },
    ...(isNative
      ? [
          {
            key: 'contacts' as NativePermissionKey,
            label: 'Contacts (On-Device)',
            sublabel: 'Resolve names locally for WhatsApp messaging',
            granted: Boolean(status?.contacts),
            essential: false,
            icon: Users,
          },
          {
            key: 'accessibility' as NativePermissionKey,
            label: 'Accessibility Service',
            sublabel: 'Full Android automation & screen control',
            granted: Boolean(status?.accessibility && status?.accessibilityConnected),
            essential: false,
            icon: Smartphone,
          },
          {
            key: 'overlay' as NativePermissionKey,
            label: 'Display Over Other Apps',
            sublabel: 'Floating FAIZA Orb above any app',
            granted: Boolean(status?.overlay),
            essential: false,
            icon: Layers,
          },
          {
            key: 'screen_capture' as NativePermissionKey,
            label: 'Screen Capture Vision',
            sublabel: 'Live screen reading & chart analysis',
            granted: Boolean(status?.screenCapture),
            essential: false,
            icon: Eye,
          },
          {
            key: 'battery_optimization' as NativePermissionKey,
            label: 'Unrestricted Battery',
            sublabel: 'Keep voice & orb alive in background',
            granted: Boolean(status?.batteryOptimizationIgnored),
            essential: false,
            icon: BatteryCharging,
          },
        ]
      : []),
  ];

  const coreGranted = items.filter((i) => i.essential && i.granted).length;
  const coreTotal = items.filter((i) => i.essential).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAIZA Device Permissions Setup"
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] rounded-t-2xl sm:rounded-2xl border border-cyan-500/35 bg-[#0A1020] text-[#EAF0FA] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-white">
                Enable FAIZA Device Access
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {isNative
                  ? 'Grant APK permissions so notifications, camera, voice, and automation work smoothly.'
                  : 'Allow notifications, camera, and microphone so every FAIZA feature works seamlessly.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close permissions dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 min-h-0 faiza-mobile-scroll px-4 sm:px-5 py-3.5 space-y-2.5">
          {feedback && (
            <div className="p-2.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-xs text-cyan-100">
              {feedback}
            </div>
          )}

          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  item.granted
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : 'border-white/10 bg-[#070B16]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      item.granted
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-cyan-500/12 text-cyan-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5 flex-wrap">
                      <span>{item.label}</span>
                      {!item.essential && (
                        <span className="text-[9px] font-mono uppercase px-1 py-0.5 rounded bg-white/5 text-slate-400">
                          APK
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{item.sublabel}</p>
                  </div>
                </div>

                {item.granted ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    OK
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busyKey === item.key || busyKey === 'all'}
                    onClick={() => void handleAllowOne(item.key)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 border border-white/15 text-white hover:bg-cyan-500/20 hover:border-cyan-400/50 disabled:opacity-50 shrink-0"
                  >
                    {busyKey === item.key ? '...' : 'Allow'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#080C18] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="text-[11px] font-mono text-slate-400 text-center sm:text-left">
            Core Access: <span className="text-cyan-300">{coreGranted}/{coreTotal}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-medium border border-white/15 text-slate-300 hover:bg-white/5"
            >
              Later
            </button>
            <button
              type="button"
              disabled={busyKey === 'all'}
              onClick={() => void handleAllowAll()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{busyKey === 'all' ? 'Requesting...' : 'Allow All Essential'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
