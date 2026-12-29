import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Laptop,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { clearStoredDeviceCredentials } from '../../services/deviceClient.ts';

export interface DeviceResetStatusPayload {
  cooldownDays: number;
  canReset: boolean;
  lastResetAt: string | null;
  nextEligibleAt: string | null;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  resetCount: number;
  activeDevicesCount: number;
  currentDeviceId?: string | null;
  devices: Array<{
    id: string;
    deviceId: string;
    deviceName: string | null;
    devicePlatform: string | null;
    status: 'ACTIVE' | 'RESET' | 'BLOCKED';
    lastActivityAt: string;
    createdAt: string;
  }>;
}

interface DeviceResetSectionProps {
  firebaseUid?: string | null;
  status: DeviceResetStatusPayload | null;
  loading: boolean;
  deviceAuthorized: boolean;
  fallbackCurrentDeviceId?: string | null;
  onRefresh: () => Promise<void>;
  onNotice: (notice: { ok: boolean; text: string }) => void;
}

function isMobilePlatform(platform?: string | null): boolean {
  return Boolean(platform && /android|ios|iphone|ipad|mobile/i.test(platform));
}

export const DeviceResetSection: React.FC<DeviceResetSectionProps> = ({
  firebaseUid,
  status,
  loading,
  deviceAuthorized,
  fallbackCurrentDeviceId,
  onRefresh,
  onNotice,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const currentId = status?.currentDeviceId || fallbackCurrentDeviceId || null;
  const cooldownDays = status?.cooldownDays || 15;
  const totalCooldownMs = cooldownDays * 24 * 60 * 60 * 1000;
  const elapsedPct =
    status && !status.canReset
      ? Math.max(4, Math.min(100, Math.round(((totalCooldownMs - status.remainingMs) / totalCooldownMs) * 100)))
      : 100;

  const handleCopyCurrentId = () => {
    if (!currentId) return;
    navigator.clipboard?.writeText(currentId).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      const res = await apiClient.resetMyDevicesSelf();
      clearStoredDeviceCredentials(firebaseUid);
      setConfirmOpen(false);
      onNotice({ ok: true, text: res.message });
      await onRefresh();
    } catch (err) {
      setConfirmOpen(false);
      onNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not reset device binding.',
      });
      await onRefresh();
    } finally {
      setResetting(false);
    }
  };

  const devices = status?.devices || [];
  const activeCount = status?.activeDevicesCount ?? devices.filter((d) => d.status === 'ACTIVE').length;

  return (
    <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/12 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#77DDF7]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Device Security &amp; Reset
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
              Self-reset allowed once every {cooldownDays} days
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
            deviceAuthorized
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-400'
              : 'border-rose-400/35 bg-rose-500/10 text-rose-400'
          }`}
        >
          <CheckCircle2 className="w-3 h-3" />
          {deviceAuthorized ? 'AUTHORIZED' : 'MISMATCH'}
        </span>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
          <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">Active</p>
          <p className="mt-0.5 text-sm font-bold font-mono text-slate-900 dark:text-white">
            {activeCount}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
          <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">Total Resets</p>
          <p className="mt-0.5 text-sm font-bold font-mono text-slate-900 dark:text-white">
            {status?.resetCount ?? 0}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
          <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">Cooldown</p>
          <p className="mt-0.5 text-sm font-bold font-mono text-[#77DDF7]">
            {cooldownDays}d
          </p>
        </div>
      </div>

      {/* Current Device ID with One-Click Copy */}
      {currentId && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
          <div className="min-w-0">
            <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
              Current Device ID
            </span>
            <span className="font-mono text-[11px] text-slate-900 dark:text-slate-100 truncate block">
              {currentId.length > 22 ? `${currentId.slice(0, 12)}…${currentId.slice(-6)}` : currentId}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCurrentId}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 text-[10px] font-semibold shrink-0"
          >
            {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-[#77DDF7]" />}
            <span>{copiedId ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}

      {/* Cooldown Progress & Action Button */}
      <div className="p-3 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            {!status ? (
              <>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {loading ? 'Checking reset eligibility...' : 'Reset status unavailable'}
              </>
            ) : status.canReset ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Ready to reset device
              </>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Available in {status.remainingDays}d {status.remainingHours}h
              </>
            )}
          </span>
          {status?.lastResetAt && (
            <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
              Last: {new Date(status.lastResetAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              !status
                ? 'bg-slate-400/50'
                : status.canReset
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                  : 'bg-gradient-to-r from-amber-400 to-orange-400'
            }`}
            style={{ width: `${status ? elapsedPct : 100}%` }}
          />
        </div>

        {status && !status.canReset && status.nextEligibleAt && (
          <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">
            Next reset eligible on{' '}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {new Date(status.nextEligibleAt).toLocaleString([], {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </p>
        )}

        <button
          type="button"
          disabled={loading || !status?.canReset || resetting}
          onClick={() => setConfirmOpen(true)}
          className={`w-full h-10 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
            status?.canReset
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110 shadow-[0_4px_16px_rgba(245,158,11,0.3)]'
              : 'bg-slate-200 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-500 dark:text-slate-400 cursor-not-allowed'
          }`}
        >
          <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
          <span>
            {resetting
              ? 'Resetting...'
              : !status
                ? loading
                  ? 'Checking Eligibility...'
                  : 'Refresh to Check Status'
                : status.canReset
                  ? 'Reset Device Binding'
                  : `Cooldown (${status.remainingDays}d ${status.remainingHours}h left)`}
          </span>
        </button>
      </div>

      {/* Registered Devices List */}
      {devices.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
            Recent Devices
          </p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {devices.slice(0, 5).map((dev) => {
              const isCurrent = Boolean(currentId && dev.deviceId === currentId);
              const mobile = isMobilePlatform(dev.devicePlatform);
              return (
                <div
                  key={dev.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                    isCurrent
                      ? 'bg-[#0E162E]/70 border-[#77DDF7]/35'
                      : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {mobile ? (
                      <Smartphone className="w-3.5 h-3.5 text-[#B78CFF] shrink-0" />
                    ) : (
                      <Laptop className="w-3.5 h-3.5 text-[#77DDF7] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[11px] text-slate-900 dark:text-white truncate">
                          {dev.deviceName || dev.devicePlatform || 'Unknown Device'}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] font-mono text-[#77DDF7] shrink-0">
                            · This Device
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                        {new Date(dev.lastActivityAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[9.5px] font-semibold shrink-0 ${
                      dev.status === 'ACTIVE'
                        ? 'text-emerald-400'
                        : dev.status === 'RESET'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {dev.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Device Reset"
          className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !resetting && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-[#090d16] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Reset Bound Devices?</h3>
                  <p className="text-[11px] text-amber-200/85">
                    1 reset allowed every {cooldownDays} days
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
              <p>This will immediately unbind all ({activeCount}) currently registered devices from your account and active licenses.</p>
              <p>Your next sign-in or refresh on a new phone/PC will bind automatically.</p>
              <p className="text-amber-200 font-medium">
                You will need to wait {cooldownDays} days before using self-reset again.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmOpen(false)}
                className="h-9 px-4 rounded-xl border border-white/15 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
                className="h-9 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-extrabold hover:brightness-110 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
                {resetting ? 'Resetting...' : 'Yes, Reset Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
