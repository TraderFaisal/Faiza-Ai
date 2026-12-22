import React, { useState } from 'react';
import { Loader2, Save, Settings2, Trash2 } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import {
  DOCTOR_DEFAULT_SETTINGS,
  type DoctorAnimationIntensity,
  type DoctorLanguage,
  type DoctorSettings,
  type DoctorThemeId,
} from '../../types/doctor.ts';

interface DoctorSettingsPanelProps {
  settings: DoctorSettings;
  onSettingsChange: (next: DoctorSettings) => void;
  onAllDataDeleted: () => void;
}

const VOICE_OPTIONS = [
  { id: 'Aoede', label: 'Aoede (Warm & calm)' },
  { id: 'Kore', label: 'Kore (Clear & gentle)' },
  { id: 'Leda', label: 'Leda (Soft clinical)' },
  { id: 'Zephyr', label: 'Zephyr (Crisp natural)' },
];

export const DoctorSettingsPanel: React.FC<DoctorSettingsPanelProps> = ({
  settings,
  onSettingsChange,
  onAllDataDeleted,
}) => {
  const [draft, setDraft] = useState<DoctorSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const updateField = <K extends keyof DoctorSettings>(key: K, value: DoctorSettings[K]) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    onSettingsChange(next);
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const saved = await doctorClient.saveSettings(draft);
      setDraft(saved);
      onSettingsChange(saved);
      setNotice('Doctor Mode settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleWipeAll = async () => {
    setWiping(true);
    setError(null);
    setNotice(null);
    try {
      await doctorClient.deleteAllDoctorData();
      setDraft({ ...DOCTOR_DEFAULT_SETTINGS });
      setConfirmWipe(false);
      onAllDataDeleted();
      setNotice('All Doctor Mode history, profile, and settings have been deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete Doctor Mode data.');
    } finally {
      setWiping(false);
    }
  };

  return (
    <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-5">
      <div className="flex items-center gap-2.5">
        <Settings2 className="h-5 w-5 text-cyan-300" />
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Doctor Mode Settings</h2>
          <p className="text-xs text-slate-400">
            Adjust character layout, medical theme, voice playback, and data privacy controls.
          </p>
        </div>
      </div>

      {/* Character appearance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <label htmlFor="doc-size" className="text-slate-300">Character size</label>
            <span className="font-mono tabular-nums text-cyan-300">{draft.characterSize}%</span>
          </div>
          <input
            id="doc-size"
            type="range"
            min={65}
            max={135}
            value={draft.characterSize}
            onChange={(e) => updateField('characterSize', Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <label htmlFor="doc-pos-x" className="text-slate-300">Horizontal offset</label>
            <span className="font-mono tabular-nums text-cyan-300">{draft.characterPositionX}%</span>
          </div>
          <input
            id="doc-pos-x"
            type="range"
            min={-25}
            max={25}
            value={draft.characterPositionX}
            onChange={(e) => updateField('characterPositionX', Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <label htmlFor="doc-pos-y" className="text-slate-300">Vertical offset</label>
            <span className="font-mono tabular-nums text-cyan-300">{draft.characterPositionY}%</span>
          </div>
          <input
            id="doc-pos-y"
            type="range"
            min={-20}
            max={20}
            value={draft.characterPositionY}
            onChange={(e) => updateField('characterPositionY', Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="doc-anim" className="text-xs text-slate-300">Animation intensity</label>
          <select
            id="doc-anim"
            value={draft.animationIntensity}
            onChange={(e) =>
              updateField('animationIntensity', e.target.value as DoctorAnimationIntensity)
            }
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
          >
            <option value="subtle">Subtle</option>
            <option value="balanced">Balanced</option>
            <option value="dynamic">Dynamic</option>
          </select>
        </div>
      </div>

      {/* Theme, Language, Voice */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-cyan-400/15 pt-4">
        <div className="space-y-1.5">
          <label htmlFor="doc-theme" className="text-xs text-slate-300">Medical theme</label>
          <select
            id="doc-theme"
            value={draft.theme}
            onChange={(e) => updateField('theme', e.target.value as DoctorThemeId)}
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
          >
            <option value="clinical_cyan">Clinical Cyan</option>
            <option value="deep_navy">Deep Navy</option>
            <option value="teal_hud">Teal Glass</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="doc-lang" className="text-xs text-slate-300">Default language</label>
          <select
            id="doc-lang"
            value={draft.language}
            onChange={(e) => updateField('language', e.target.value as DoctorLanguage)}
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
          >
            <option value="auto">Auto Detect</option>
            <option value="en">English</option>
            <option value="bn">বাংলা (Bengali)</option>
            <option value="banglish">Banglish</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="doc-voice" className="text-xs text-slate-300">Consultation voice</label>
          <select
            id="doc-voice"
            value={draft.voiceName}
            onChange={(e) => updateField('voiceName', e.target.value)}
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <label htmlFor="doc-rate" className="text-slate-300">Voice speed</label>
          <span className="font-mono tabular-nums text-cyan-300">{draft.voiceRate}×</span>
        </div>
        <input
          id="doc-rate"
          type="range"
          min={0.75}
          max={1.35}
          step={0.05}
          value={draft.voiceRate}
          onChange={(e) => updateField('voiceRate', Number(e.target.value))}
          className="w-full accent-cyan-400"
        />
      </div>

      {/* Privacy & consent toggles */}
      <div className="space-y-2.5 border-t border-cyan-400/15 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Privacy & Data Preferences
        </h3>
        {[
          {
            key: 'autoSpeakReplies' as const,
            title: 'Auto-read consultation replies aloud',
            desc: 'Plays each completed response using your selected voice.',
          },
          {
            key: 'saveHistory' as const,
            title: 'Save consultation history',
            desc: 'Keep text consultation threads so you can revisit them later.',
          },
          {
            key: 'allowReportSummarySaving' as const,
            title: 'Save brief lab report summaries',
            desc: 'Raw PDF and image files are never stored on the server regardless of this setting.',
          },
          {
            key: 'shareProfileWithAi' as const,
            title: 'Include my optional health profile in answers',
            desc: 'Helps tailor educational notes to your stated allergies or medicines.',
          },
        ].map((item) => (
          <label
            key={item.key}
            className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 p-3"
          >
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-slate-100">{item.title}</p>
              <p className="text-[11px] text-slate-400">{item.desc}</p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(draft[item.key])}
              onChange={(e) => updateField(item.key, e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-cyan-400"
            />
          </label>
        ))}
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

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cyan-400/15 pt-4">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-5 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Settings
        </button>

        {!confirmWipe ? (
          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All Doctor Data
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={wiping}
              onClick={() => void handleWipeAll()}
              className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              {wiping ? 'Deleting…' : 'Confirm Delete All'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmWipe(false)}
              className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
