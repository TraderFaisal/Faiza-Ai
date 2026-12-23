import React from 'react';
import {
  BookmarkCheck,
  BookOpen,
  ClipboardList,
  FileText,
  FlaskConical,
  PhoneCall,
  Pill,
  ScanText,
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
  | 'prescriptions'
  | 'research'
  | 'symptoms'
  | 'reports'
  | 'medicines'
  | 'education'
  | 'saved'
  | 'image'
  | 'voice'
  | 'profile'
  | 'history'
  | 'settings';

interface MedicalInsightsPanelProps {
  activeTopic: DoctorTopicId;
  profile: DoctorHealthProfile;
  sessionCount: number;
  savedReportsCount: number;
  saveHistory: boolean;
  onNavigateTab: (tab: DoctorTabId) => void;
}

export const MedicalInsightsPanel: React.FC<MedicalInsightsPanelProps> = ({
  activeTopic,
  profile,
  sessionCount,
  savedReportsCount,
  saveHistory,
  onNavigateTab,
}) => {
  const topicLabel = DOCTOR_TOPICS.find((t) => t.id === activeTopic)?.label || 'General Wellness';
  const hasProfileData = Boolean(
    profile.age || profile.medicalHistory || profile.allergies || profile.currentMedications
  );

  const quickTools: Array<{
    tab: DoctorTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    badge?: number;
  }> = [
    {
      tab: 'prescriptions',
      label: 'Read Prescription',
      icon: ScanText,
      iconClass: 'text-cyan-700 dark:text-cyan-300',
    },
    {
      tab: 'research',
      label: 'Medical Research',
      icon: FlaskConical,
      iconClass: 'text-sky-700 dark:text-sky-300',
    },
    {
      tab: 'symptoms',
      label: 'Symptom Guidance',
      icon: Stethoscope,
      iconClass: 'text-teal-700 dark:text-teal-300',
    },
    {
      tab: 'reports',
      label: 'Analyze Lab Report',
      icon: FileText,
      iconClass: 'text-cyan-700 dark:text-teal-300',
    },
    {
      tab: 'medicines',
      label: 'Medicine Search',
      icon: Pill,
      iconClass: 'text-sky-700 dark:text-sky-300',
    },
    {
      tab: 'education',
      label: 'Health Education',
      icon: BookOpen,
      iconClass: 'text-teal-700 dark:text-cyan-300',
    },
    {
      tab: 'saved',
      label: 'Saved Reports',
      icon: BookmarkCheck,
      iconClass: 'text-emerald-700 dark:text-emerald-300',
      badge: savedReportsCount,
    },
    {
      tab: 'history',
      label: 'Consultation History',
      icon: ClipboardList,
      iconClass: 'text-slate-600 dark:text-cyan-300',
      badge: sessionCount,
    },
  ];

  return (
    <aside className="space-y-4">
      {/* Emergency quick action */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/80 dark:border-rose-400/25 dark:bg-[#0B162B]/90 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">Emergency Care</span>
          <span className="font-mono text-xs tabular-nums text-rose-700 dark:text-rose-300">BD · 999</span>
        </div>
        <p className="text-xs leading-relaxed text-rose-900/80 dark:text-slate-300">
          For severe chest pain, breathing trouble, stroke signs, unconsciousness, heavy bleeding, or poisoning, seek emergency care immediately.
        </p>
        <a
          href="tel:999"
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-100 dark:hover:bg-rose-500/30 transition-colors"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          Call Emergency 999
        </a>
      </div>

      {/* Quick medical tools */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 space-y-3 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Quick Tools
          </h3>
          <span className="truncate text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
            {topicLabel}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                type="button"
                onClick={() => onNavigateTab(tool.tab)}
                className="flex min-h-[40px] items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-800 hover:border-cyan-400/60 hover:bg-cyan-50/70 dark:border-cyan-400/15 dark:bg-[#060D1A]/70 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:bg-cyan-500/10 transition-colors"
              >
                <Icon className={`h-4 w-4 shrink-0 ${tool.iconClass}`} />
                <span className="flex-1 truncate">{tool.label}</span>
                {typeof tool.badge === 'number' && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {tool.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Health profile snapshot */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 space-y-2.5 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-700 dark:text-teal-300" />
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">Health Profile</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300 hover:underline"
          >
            {hasProfileData ? 'Edit' : 'Add'}
          </button>
        </div>

        {hasProfileData ? (
          <dl className="space-y-1.5 text-xs">
            {profile.age && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Age</dt>
                <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{profile.age}</dd>
              </div>
            )}
            {profile.allergies && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Allergies</dt>
                <dd className="truncate text-slate-800 dark:text-slate-200">{profile.allergies}</dd>
              </div>
            )}
            {profile.currentMedications && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Medications</dt>
                <dd className="truncate text-slate-800 dark:text-slate-200">{profile.currentMedications}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Optional. Add allergies, age, or current medicines for more tailored educational context.
          </p>
        )}
      </div>

      {/* Privacy & medical education note */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Privacy & Safety</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          Educational information only — not a licensed diagnosis or prescription. Raw uploaded prescriptions, lab files, and images are never stored on the server.
        </p>
        <p className="text-[11px] text-slate-500">
          Chat history saving:{' '}
          <span className="font-medium text-slate-800 dark:text-slate-300">
            {saveHistory ? 'On' : 'Off'}
          </span>
        </p>
      </div>
    </aside>
  );
};
