import React, { useEffect, useState } from 'react';
import { Loader2, Save, Trash2, UserCheck } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import {
  EMPTY_DOCTOR_HEALTH_PROFILE,
  type DoctorHealthProfile,
  type DoctorLanguage,
} from '../../types/doctor.ts';

interface HealthProfilePanelProps {
  profile: DoctorHealthProfile;
  onProfileChange: (profile: DoctorHealthProfile) => void;
}

export const HealthProfilePanel: React.FC<HealthProfilePanelProps> = ({
  profile,
  onProfileChange,
}) => {
  const [draft, setDraft] = useState<DoctorHealthProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await doctorClient.saveProfile(draft);
      onProfileChange(saved);
      setNotice('Health profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save health profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await doctorClient.deleteProfile();
      setDraft({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
      onProfileChange({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
      setConfirmDelete(false);
      setNotice('Health profile deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete health profile.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <UserCheck className="h-5 w-5 text-teal-300" />
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Optional Health Profile</h2>
          <p className="text-xs text-slate-400">
            Provide only what helps tailor educational answers. You can edit or delete this anytime.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="hp-age" className="text-xs font-medium text-slate-300">
            Age
          </label>
          <input
            id="hp-age"
            type="text"
            value={draft.age}
            onChange={(e) => setDraft({ ...draft, age: e.target.value })}
            placeholder="e.g., 28"
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="hp-lang" className="text-xs font-medium text-slate-300">
            Preferred language
          </label>
          <select
            id="hp-lang"
            value={draft.preferredLanguage}
            onChange={(e) =>
              setDraft({ ...draft, preferredLanguage: e.target.value as DoctorLanguage })
            }
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-cyan-400/55"
          >
            <option value="auto">Auto Detect</option>
            <option value="en">English</option>
            <option value="bn">বাংলা (Bengali)</option>
            <option value="banglish">Banglish</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="hp-allergies" className="text-xs font-medium text-slate-300">
          Known allergies
        </label>
        <input
          id="hp-allergies"
          dir="auto"
          type="text"
          value={draft.allergies}
          onChange={(e) => setDraft({ ...draft, allergies: e.target.value })}
          placeholder="e.g., Penicillin, peanuts, dust"
          className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="hp-meds" className="text-xs font-medium text-slate-300">
          Current medications
        </label>
        <textarea
          id="hp-meds"
          dir="auto"
          rows={2}
          value={draft.currentMedications}
          onChange={(e) => setDraft({ ...draft, currentMedications: e.target.value })}
          placeholder="List any medicines or supplements you take regularly"
          className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="hp-history" className="text-xs font-medium text-slate-300">
          Relevant medical history
        </label>
        <textarea
          id="hp-history"
          dir="auto"
          rows={2}
          value={draft.medicalHistory}
          onChange={(e) => setDraft({ ...draft, medicalHistory: e.target.value })}
          placeholder="e.g., asthma, high blood pressure, diabetes"
          className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="hp-notes" className="text-xs font-medium text-slate-300">
          Important notes
        </label>
        <textarea
          id="hp-notes"
          dir="auto"
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          placeholder="Any preferences or notes for Doctor Mode"
          className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
        />
      </div>

      {notice && (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-5 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50 transition-colors"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Profile
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </form>
  );
};
