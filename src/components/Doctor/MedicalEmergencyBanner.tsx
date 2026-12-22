import React from 'react';
import { AlertTriangle, PhoneCall, X } from 'lucide-react';
import type { DoctorEmergencyAssessment } from '../../types/doctor.ts';

interface MedicalEmergencyBannerProps {
  emergency: DoctorEmergencyAssessment | null;
  onDismiss?: () => void;
}

export const MedicalEmergencyBanner: React.FC<MedicalEmergencyBannerProps> = ({
  emergency,
  onDismiss,
}) => {
  if (!emergency || !emergency.isEmergency) return null;

  const isCritical = emergency.severity === 'CRITICAL';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`rounded-xl border px-4 py-3.5 backdrop-blur-md ${
        isCritical
          ? 'border-rose-400/55 bg-rose-950/85 text-rose-50'
          : 'border-amber-400/45 bg-amber-950/80 text-amber-50'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
            isCritical
              ? 'border-rose-300/40 bg-rose-500/20 text-rose-200'
              : 'border-amber-300/40 bg-amber-500/20 text-amber-200'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight">{emergency.headline}</h3>
            <a
              href={`tel:${emergency.hotlineNumber}`}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isCritical
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Call {emergency.hotlineNumber}
            </a>
          </div>

          <p className="text-xs leading-relaxed text-slate-100/95">{emergency.immediateAdvice}</p>

          {emergency.matchedTriggers.length > 0 && (
            <p className="text-[11px] text-slate-200/80">
              Flagged warning signs: {emergency.matchedTriggers.join(' · ')}
            </p>
          )}
        </div>

        {onDismiss && !isCritical && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss warning"
            className="rounded-lg p-1 text-amber-200/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
