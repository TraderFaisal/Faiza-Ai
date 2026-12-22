import React from 'react';
import {
  ClipboardList,
  FileText,
  PhoneCall,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  DOCTOR_TOPICS,
  type DoctorHealthProfile,
  type DoctorTopicId,
} from '../../types/doctor.ts';

export type DoctorTabId =
  | 'consult'
  | 'symptoms'
  | 'reports'
  | 'medicines'
  | 'image'
  | 'voice'
  | 'profile'
  | 'history'
  | 'settings';

interface MedicalInsightsPanelProps {
  activeTopic: DoctorTopicId;
  profile: DoctorHealthProfile;
  sessionCount: number;
  saveHistory: boolean;
  onNavigateTab: (tab: DoctorTabId) => void;
}

export const MedicalInsightsPanel: React.FC<MedicalInsightsPanelProps> = ({
  activeTopic,
  profile,
  sessionCount,
  saveHistory,
  onNavigateTab,
}) => {
  const topicLabel = DOCTOR_TOPICS.find((t) => t.id === activeTopic)?.label || 'General Wellness';
  const hasProfileData = Boolean(
    profile.age || profile.medicalHistory || profile.allergies || profile.currentMedications
  );

  return (
    <aside className="space-y-4">
      {/* Emergency quick action */}
      <div className="rounded-2xl border border-rose-400/25 bg-[#0B162B]/90 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-rose-200">Emergency Care</span>
          <span className="font-mono text-xs tabular-nums text-rose-300">BD · 999</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-300">
          For severe chest pain, breathing trouble, stroke signs, unconsciousness, heavy bleeding, or poisoning, seek care right away.
        </p>
        <a
          href="tel:999"
          className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          Call Emergency 999
        </a>
      </div>

      {/* Quick medical tools */}
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Quick Tools
          </h3>
          <span className="text-[11px] text-cyan-300">{topicLabel}</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('symptoms')}
            className="flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors"
          >
            <Stethoscope className="h-4 w-4 shrink-0 text-cyan-300" />
            <span>Symptom Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors"
          >
            <FileText className="h-4 w-4 shrink-0 text-teal-300" />
            <span>Analyze Lab Report</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('medicines')}
            className="flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors"
          >
            <Pill className="h-4 w-4 shrink-0 text-sky-300" />
            <span>Medicine Reference</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors"
          >
            <ClipboardList className="h-4 w-4 shrink-0 text-cyan-300" />
            <span className="flex-1">Consultation History</span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">{sessionCount}</span>
          </button>
        </div>
      </div>

      {/* Health profile snapshot */}
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-300" />
            <h3 className="text-xs font-semibold text-slate-200">Health Profile</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="text-[11px] text-cyan-300 hover:underline"
          >
            {hasProfileData ? 'Edit' : 'Add'}
          </button>
        </div>

        {hasProfileData ? (
          <dl className="space-y-1.5 text-xs">
            {profile.age && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Age</dt>
                <dd className="font-mono tabular-nums text-slate-200">{profile.age}</dd>
              </div>
            )}
            {profile.allergies && (
              <div>
                <dt className="text-slate-400">Allergies</dt>
                <dd className="truncate text-slate-200">{profile.allergies}</dd>
              </div>
            )}
            {profile.currentMedications && (
              <div>
                <dt className="text-slate-400">Medications</dt>
                <dd className="truncate text-slate-200">{profile.currentMedications}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-xs text-slate-400">
            Optional. Add allergies, age, or current medicines for better educational context.
          </p>
        )}
      </div>

      {/* Privacy & medical education note */}
      <div className="rounded-2xl border border-cyan-400/15 bg-[#060D1A]/75 p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Privacy & Safety</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Educational guidance only — not a medical diagnosis or prescription. Uploaded lab files and images are never saved on the server.
        </p>
        <p className="text-[11px] text-slate-500">
          History saving: <span className="text-slate-300">{saveHistory ? 'On' : 'Off'}</span>
        </p>
      </div>
    </aside>
  );
};
