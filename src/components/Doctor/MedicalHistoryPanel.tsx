import React, { useState } from 'react';
import { ClipboardList, MessageSquare, Trash2 } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import {
  DOCTOR_TOPICS,
  type DoctorConsultationSession,
} from '../../types/doctor.ts';

interface MedicalHistoryPanelProps {
  sessions: DoctorConsultationSession[];
  activeSessionId: string;
  onSelectSession: (session: DoctorConsultationSession) => void;
  onHistoryChanged: (nextSessions: DoctorConsultationSession[]) => void;
}

export const MedicalHistoryPanel: React.FC<MedicalHistoryPanelProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  onHistoryChanged,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteOne = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await doctorClient.deleteSession(id);
      onHistoryChanged(sessions.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete consultation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setBusyId('all');
    setError(null);
    try {
      await doctorClient.clearHistory();
      onHistoryChanged([]);
      setConfirmClear(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear history.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="h-5 w-5 text-cyan-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Consultation History</h2>
            <p className="text-xs text-slate-400">
              {sessions.length} saved session{sessions.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {sessions.length > 0 && !confirmClear && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </button>
        )}

        {confirmClear && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyId === 'all'}
              onClick={() => void handleClearAll()}
              className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              {busyId === 'all' ? 'Clearing…' : 'Confirm Clear'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {sessions.length === 0 ? (
        <div className="rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-4 py-8 text-center">
          <p className="text-sm text-slate-300">No saved consultations yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Conversations appear here when history saving is enabled in Settings.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map((session) => {
            const isActive = session.id === activeSessionId;
            const topicLabel =
              DOCTOR_TOPICS.find((t) => t.id === session.topic)?.label || 'General Wellness';
            const dateLabel = new Date(session.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            return (
              <div
                key={session.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                  isActive
                    ? 'border-cyan-400/50 bg-cyan-500/15'
                    : 'border-cyan-400/15 bg-[#060D1A]/75 hover:border-cyan-400/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSession(session)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                    <p dir="auto" className="truncate text-xs font-medium text-slate-100">
                      {session.title}
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {topicLabel} · <span className="font-mono tabular-nums">{session.messages.length}</span> msgs ·{' '}
                    <span className="font-mono tabular-nums">{dateLabel}</span>
                  </p>
                </button>

                <button
                  type="button"
                  disabled={busyId === session.id}
                  aria-label={`Delete ${session.title}`}
                  onClick={() => void handleDeleteOne(session.id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
