import React, { useState } from 'react';
import {
  BellRing,
  BookmarkCheck,
  FileText,
  FlaskConical,
  ScanText,
  Trash2,
} from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorReminderItem,
  DoctorReportSummaryRecord,
} from '../../types/doctor.ts';

interface SavedReportsPanelProps {
  reports: DoctorReportSummaryRecord[];
  reminders: DoctorReminderItem[];
  onReportsUpdated: (reports: DoctorReportSummaryRecord[]) => void;
  onRemindersUpdated: (reminders: DoctorReminderItem[]) => void;
}

export const SavedReportsPanel: React.FC<SavedReportsPanelProps> = ({
  reports,
  reminders,
  onReportsUpdated,
  onRemindersUpdated,
}) => {
  const [filter, setFilter] = useState<'all' | 'prescription' | 'lab_report' | 'research'>('all');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredReports = reports.filter((r) => {
    if (filter === 'all') return true;
    const kind = r.kind || 'lab_report';
    return kind === filter;
  });

  const handleDeleteReport = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await doctorClient.deleteReportSummary(id);
      onReportsUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete report.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await doctorClient.deleteReminder(id);
      onRemindersUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete reminder.');
    } finally {
      setBusyId(null);
    }
  };

  const kindMeta = (kind?: DoctorReportSummaryRecord['kind']) => {
    if (kind === 'prescription') return { label: 'Prescription', Icon: ScanText };
    if (kind === 'research') return { label: 'Research', Icon: FlaskConical };
    return { label: 'Lab Report', Icon: FileText };
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-400/30 dark:bg-rose-950/45 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Saved Reports & Prescriptions */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <BookmarkCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
              Saved Reports & Summaries
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Private text summaries you chose to save. Raw prescription photos and PDFs are never stored here.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['prescription', 'Prescriptions'],
                ['lab_report', 'Lab Reports'],
                ['research', 'Research'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap ${
                  filter === val
                    ? 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-400/45 dark:bg-cyan-500/20 dark:text-cyan-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-cyan-400/15 dark:bg-[#060D1A] dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 dark:border-cyan-400/15 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No saved reports in this category yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredReports.map((item) => {
              const { label, Icon } = kindMeta(item.kind);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/70 p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-300" />
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.fileName}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(item.analyzedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDeleteReport(item.id)}
                    aria-label={`Delete ${item.fileName}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-cyan-400/15 dark:bg-[#0B162B] dark:text-slate-400 dark:hover:border-rose-400/40 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmed Medicine Reminder Notes */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <BellRing className="h-4 w-4 text-cyan-700 dark:text-cyan-300" />
            Verified Medicine Reminder Notes
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Only medicines confirmed against your original prescription appear here.
          </p>
        </div>

        {reminders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 dark:border-cyan-400/15 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No reminder notes saved yet. Use the Prescription Reader to confirm and add one.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {reminders.map((rem) => (
              <div
                key={rem.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-400/20 dark:bg-emerald-950/20 p-3"
              >
                <div className="min-w-0 space-y-0.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {rem.medicineName}{' '}
                    {rem.strength && (
                      <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                        {rem.strength}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{rem.writtenInstruction}</p>
                  {rem.scheduleNote && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{rem.scheduleNote}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busyId === rem.id}
                  onClick={() => void handleDeleteReminder(rem.id)}
                  aria-label={`Delete reminder for ${rem.medicineName}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-cyan-400/15 dark:bg-[#0B162B] dark:text-slate-400 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
