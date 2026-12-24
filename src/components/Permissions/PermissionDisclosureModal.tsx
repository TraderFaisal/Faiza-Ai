import React from 'react';
import { Lock, ShieldAlert, Trash2, X } from 'lucide-react';
import type { PermissionDescriptor } from '../../services/automation/permissionCenterEngine.ts';

interface PermissionDisclosureModalProps {
  permission: PermissionDescriptor | null;
  mode: 'pre_request' | 'info';
  onConfirm?: () => void;
  onClose: () => void;
  onDeleteData?: () => void;
}

export const PermissionDisclosureModal: React.FC<PermissionDisclosureModalProps> = ({
  permission,
  mode,
  onConfirm,
  onClose,
  onDeleteData,
}) => {
  if (!permission) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Privacy disclosure for ${permission.title}`}
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[90dvh] rounded-t-2xl sm:rounded-2xl border border-red-500/35 bg-[#0A0A10] text-zinc-100 shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/35 flex items-center justify-center shrink-0 text-red-400">
              {permission.privacy.sensitive ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-white">
                {mode === 'pre_request'
                  ? `Before Enabling ${permission.title}`
                  : `${permission.title} Privacy Details`}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 break-words">
                {permission.androidPermission}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy disclosure"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 faiza-mobile-scroll px-5 py-4 space-y-4 text-sm">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-red-300">What data is accessed</h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {permission.privacy.dataAccessed}
            </p>
          </div>

          <div className="space-y-1 pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold text-red-300">Why FAIZA needs this permission</h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {permission.privacy.purpose}
            </p>
          </div>

          <div className="space-y-1 pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold text-red-300">Local processing vs. AI backend</h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {permission.privacy.processingLocation}
            </p>
          </div>

          <div className="space-y-1 pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold text-red-300">How to disable this feature</h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {permission.privacy.howToDisable}
            </p>
          </div>

          <div className="space-y-1 pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold text-red-300">Deleting stored data</h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {permission.privacy.dataDeletionNote}
            </p>
          </div>

          {permission.key === 'accessibility' && (
            <div className="p-3.5 rounded-xl bg-red-950/35 border border-red-500/35 text-xs text-red-100 leading-relaxed">
              FAIZA never enables Accessibility automatically, never bypasses Android consent screens,
              never reads password, OTP, or banking authentication screens, and uses official
              notification inline replies whenever supported.
            </div>
          )}
        </div>

        <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#08080D] flex flex-wrap items-center justify-between gap-2.5">
          {onDeleteData ? (
            <button
              type="button"
              onClick={onDeleteData}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium text-red-300 border border-red-500/35 hover:bg-red-500/15 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Stored Data</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-lg text-xs font-medium text-zinc-300 border border-white/15 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              {mode === 'pre_request' ? 'Cancel' : 'Close'}
            </button>
            {mode === 'pre_request' && onConfirm && (
              <button
                type="button"
                onClick={onConfirm}
                className="min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                Continue to Android Permission
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
