import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Info,
  MinusCircle,
  RefreshCw,
  ShieldAlert,
  ShieldOff,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ActivationEvaluation,
  EvaluatedPermissionItem,
  PermissionDescriptor,
} from '../../services/automation/permissionCenterEngine.ts';
import type { PermissionEngineState } from '../../services/automation/types.ts';
import { FaizaSecurityShield } from './FaizaSecurityShield.tsx';

type WizardStep = 'required' | 'optional' | 'verify';

interface PermissionSetupWizardProps {
  open: boolean;
  evaluation: ActivationEvaluation;
  isNativeAndroid: boolean;
  busyKey: string | null;
  feedback: string | null;
  requireAccessibilityFeature: boolean;
  onToggleAccessibilityFeature: (enabled: boolean) => void;
  onRequestPermission: (item: EvaluatedPermissionItem) => void;
  onShowPrivacyInfo: (descriptor: PermissionDescriptor) => void;
  onRecheckAll: () => void;
  onOpenAndroidSettings: () => void;
  onEnableAgent: () => void;
  onClose: () => void;
}

function renderStateIcon(state: PermissionEngineState) {
  switch (state) {
    case 'granted':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'denied':
      return <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'permanently_denied':
      return <XCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />;
    case 'not_applicable':
      return <MinusCircle className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />;
    default:
      return <ShieldOff className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />;
  }
}

function stateTextColor(state: PermissionEngineState): string {
  switch (state) {
    case 'granted':
      return 'text-emerald-300';
    case 'denied':
      return 'text-amber-300';
    case 'permanently_denied':
      return 'text-red-300';
    case 'not_applicable':
      return 'text-zinc-500';
    default:
      return 'text-zinc-300';
  }
}

const WIZARD_STEPS: { id: WizardStep; title: string }[] = [
  { id: 'required', title: '01. Required' },
  { id: 'optional', title: '02. Optional' },
  { id: 'verify', title: '03. Verify & Enable' },
];

export const PermissionSetupWizard: React.FC<PermissionSetupWizardProps> = ({
  open,
  evaluation,
  isNativeAndroid,
  busyKey,
  feedback,
  requireAccessibilityFeature,
  onToggleAccessibilityFeature,
  onRequestPermission,
  onShowPrivacyInfo,
  onRecheckAll,
  onOpenAndroidSettings,
  onEnableAgent,
  onClose,
}) => {
  const [step, setStep] = useState<WizardStep>('required');

  const requiredReady = evaluation.missingRequired.length === 0;
  const shieldTone = useMemo(
    () => (evaluation.canActivate ? 'verified' : requiredReady ? 'attention' : 'locked'),
    [evaluation.canActivate, requiredReady]
  );

  if (!open) return null;

  const renderCard = (item: EvaluatedPermissionItem) => {
    const isBusy = busyKey === item.key;
    const isGranted = item.state === 'granted';
    const isNA = item.state === 'not_applicable';

    return (
      <div
        key={item.key}
        className={`rounded-xl border p-4 space-y-3 transition-colors ${
          isGranted
            ? 'border-emerald-500/35 bg-emerald-950/10'
            : item.effectiveRequired
              ? 'border-red-500/35 bg-[#120B0E]'
              : 'border-white/10 bg-[#101016]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-white">{item.title}</h4>
              <span className="text-xs text-zinc-400">
                · {item.effectiveRequired ? 'Required' : 'Optional'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              {renderStateIcon(item.state)}
              <span className={`font-medium ${stateTextColor(item.state)}`}>
                {item.statusLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onShowPrivacyInfo(item)}
            aria-label={`Privacy details for ${item.title}`}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5 text-xs text-zinc-300 leading-relaxed">
          <p>
            <span className="text-zinc-400 font-medium">Why FAIZA needs it:</span> {item.whyNeeded}
          </p>
          <p>
            <span className="text-zinc-400 font-medium">Enables:</span> {item.enables}
          </p>
          {item.detailNote && <p className="text-zinc-400">{item.detailNote}</p>}
          {!isGranted && !isNA && item.opensSystemSettings && (
            <p className="text-red-200/90">{item.howToEnable}</p>
          )}
        </div>

        {item.key === 'accessibility' && (
          <label className="flex items-center gap-2.5 pt-1 text-xs text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={requireAccessibilityFeature}
              onChange={(e) => onToggleAccessibilityFeature(e.target.checked)}
              className="w-4 h-4 accent-red-500 rounded"
            />
            <span>Require Accessibility Service for advanced cross-app UI actions</span>
          </label>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <span className="text-[11px] text-zinc-500 truncate">{item.androidPermission}</span>
          {!isGranted && !isNA ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRequestPermission(item)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              {item.opensSystemSettings && <ExternalLink className="w-3.5 h-3.5" />}
              <span>
                {isBusy
                  ? 'Opening...'
                  : item.state === 'permanently_denied'
                    ? 'Open Settings'
                    : 'Enable Permission'}
              </span>
            </button>
          ) : isGranted && item.opensSystemSettings ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRequestPermission(item)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 border border-white/15 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              Review in Settings
            </button>
          ) : (
            <span className="text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
              {isGranted ? 'Ready' : 'APK Only'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Auto Reply Permission Setup Wizard"
      className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[94dvh] rounded-t-2xl sm:rounded-2xl border border-red-500/40 bg-[#09090D] text-zinc-100 shadow-[0_24px_80px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 pt-5 pb-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <FaizaSecurityShield
              tone={shieldTone}
              size="sm"
              label={
                evaluation.canActivate
                  ? 'All required permissions verified'
                  : 'Required permissions missing'
              }
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Permission Setup Wizard
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                {evaluation.requiredItems.length - evaluation.missingRequired.length}/
                {evaluation.requiredItems.length} required granted · Universal Auto Reply Agent
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup wizard"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Navigation */}
        <div className="shrink-0 px-5 py-3 border-b border-white/10 bg-[#0C0C12] flex items-center gap-2 overflow-x-auto">
          {WIZARD_STEPS.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                  active
                    ? 'bg-red-600/20 text-red-200 border border-red-500/45'
                    : 'text-zinc-400 hover:text-white border border-transparent hover:bg-white/5'
                }`}
              >
                {s.title}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onRecheckAll}
            className="ml-auto inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 border border-white/15 hover:bg-white/10 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Recheck</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 faiza-mobile-scroll px-5 py-4 space-y-4">
          {!isNativeAndroid && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                You are viewing FAIZA in a web browser. Native Android Notification Access and the
                background Auto Reply service require the installed FAIZA Android APK. The Agent
                will remain OFF until verified on Android.
              </span>
            </div>
          )}

          {feedback && (
            <div className="rounded-xl border border-red-500/35 bg-red-950/25 p-3.5 text-xs text-red-100 leading-relaxed">
              {feedback}
            </div>
          )}

          {step === 'required' && (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Grant every required permission below before Universal Auto Reply Agent can turn on.
                After changing a setting in Android, return to FAIZA to verify automatically.
              </p>
              <div className="space-y-3">{evaluation.requiredItems.map(renderCard)}</div>
            </div>
          )}

          {step === 'optional' && (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                These permissions are optional. Camera and Microphone are never required for basic
                Universal Auto Reply. You can skip them now and enable them later.
              </p>
              <div className="space-y-3">{evaluation.optionalItems.map(renderCard)}</div>
            </div>
          )}

          {step === 'verify' && (
            <div className="space-y-5 py-2">
              <div className="flex flex-col items-center text-center gap-3">
                <FaizaSecurityShield tone={shieldTone} size="lg" />
                <div className="space-y-1 max-w-md">
                  <h3 className="font-display text-lg font-semibold text-white">
                    {evaluation.canActivate
                      ? 'Ready to Enable Universal Auto Reply'
                      : 'Required Permissions Pending'}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    {evaluation.summaryMessage}
                  </p>
                </div>
              </div>

              {evaluation.missingRequired.length > 0 && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/20 p-4 space-y-3">
                  <p className="text-xs font-semibold text-red-200">
                    Missing required permissions (Agent stays OFF until granted):
                  </p>
                  <div className="space-y-2">
                    {evaluation.missingRequired.map((missing) => (
                      <div
                        key={missing.key}
                        className="flex flex-wrap items-center justify-between gap-2 pt-2 first:pt-0 border-t first:border-t-0 border-white/10"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white">{missing.title}</p>
                          <p className="text-[11px] text-zinc-400">{missing.statusLabel}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRequestPermission(missing)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 whitespace-nowrap shrink-0"
                        >
                          {missing.opensSystemSettings ? 'Open Settings' : 'Enable Now'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400 tabular-nums">
                <span>
                  Granted: {evaluation.grantedCount}/{evaluation.totalApplicable}
                </span>
                <span aria-hidden="true">·</span>
                <span>Preferred reply method: Official RemoteInput inline reply</span>
              </div>

              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onRecheckAll}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recheck All Permissions</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAndroidSettings}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Android Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#07070B] flex flex-wrap items-center justify-between gap-2.5">
          {step === 'required' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-300 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                Keep Agent Off
              </button>
              <button
                type="button"
                onClick={() => setStep('optional')}
                className="min-h-[44px] px-5 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                Continue Setup
              </button>
            </>
          ) : step === 'optional' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('required')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-300 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-200 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  Skip Optional Permissions
                </button>
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  className="min-h-[44px] px-5 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 whitespace-nowrap shrink-0"
                >
                  Continue Setup
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('optional')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium border border-white/15 text-zinc-300 hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={!evaluation.canActivate || busyKey === 'start_agent'}
                onClick={onEnableAgent}
                className="min-h-[44px] px-5 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                {busyKey === 'start_agent' ? 'Verifying...' : 'Enable Agent'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
