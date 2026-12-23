import React from 'react';
import { Shield, SlidersHorizontal } from 'lucide-react';
import type { SkydiveMode, SkydivePlatform, SkydiveSettings } from '../../types/skydive.ts';

interface SkydiveSettingsPanelProps {
  settings: SkydiveSettings;
  availableModels: Array<{ id: string; label: string; provider: string }>;
  onUpdate: (patch: Partial<SkydiveSettings>) => void;
  saving: boolean;
}

const MODES: Array<{ id: SkydiveMode; label: string; note: string }> = [
  { id: 'dry-run', label: 'Dry Run', note: 'Plan & validate only, no input posted' },
  { id: 'guide', label: 'Guide', note: 'Explain & point without clicking or typing' },
  { id: 'background', label: 'Background', note: 'Single app, refuses manual confirmations' },
  { id: 'drive', label: 'Drive', note: 'Live control (requires online companion)' },
];

const PLATFORMS: Array<{ id: SkydivePlatform; label: string }> = [
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
];

export const SkydiveSettingsPanel: React.FC<SkydiveSettingsPanelProps> = ({
  settings,
  availableModels,
  onUpdate,
  saving,
}) => {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Execution & Safety Controls
        </h3>
        {saving && <span className="text-[10px] font-mono text-cyan-400">Saving...</span>}
      </div>

      {/* Mode Selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-300">Default Execution Mode</label>
        <div className="grid grid-cols-2 gap-2">
          {MODES.map((m) => {
            const active = settings.defaultMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdate({ defaultMode: m.id })}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  active
                    ? 'border-cyan-400/70 bg-cyan-500/15 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">{m.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{m.note}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Platform & Model */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-300">Target OS Shortcuts</label>
          <select
            value={settings.platform}
            onChange={(e) => onUpdate({ platform: e.target.value as SkydivePlatform })}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            {PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-300">Planner Model</label>
          <select
            value={settings.model}
            onChange={(e) => onUpdate({ model: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            {availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Safety Toggles */}
      <div className="space-y-2 pt-2 border-t border-slate-800/80">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Shield className="w-3 h-3 text-cyan-400" /> Safety Gate Policies
        </div>

        <label className="flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer">
          <span>Ask confirmation before risky actions</span>
          <input
            type="checkbox"
            checked={settings.confirmations}
            onChange={(e) => onUpdate({ confirmations: e.target.checked })}
            className="accent-cyan-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer">
          <span>Confirm every single action</span>
          <input
            type="checkbox"
            checked={settings.confirmEveryAction}
            onChange={(e) => onUpdate({ confirmEveryAction: e.target.checked })}
            className="accent-cyan-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer">
          <span>Speak progress updates</span>
          <input
            type="checkbox"
            checked={settings.speakProgress}
            onChange={(e) => onUpdate({ speakProgress: e.target.checked })}
            className="accent-cyan-400"
          />
        </label>
      </div>
    </div>
  );
};
