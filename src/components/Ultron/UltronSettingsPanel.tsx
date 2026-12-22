import React from 'react';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { DEFAULT_ULTRON_SETTINGS } from '../../constants/ultronConfig.ts';
import type { UltronCharacterSettings } from '../../types/faiza.ts';

interface UltronSettingsPanelProps {
  settings: UltronCharacterSettings;
  onChange: (patch: Partial<UltronCharacterSettings>) => void;
  onReset: () => void;
  onToggleFullscreen?: () => void;
  fullscreenActive?: boolean;
}

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  unit = '%',
  onChange,
}) => (
  <label className="block space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-neutral-200">{label}</span>
      <span className="font-mono text-[11px] tabular-nums text-red-300">
        {value > 0 && min < 0 ? `+${value}` : value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-lg appearance-none bg-neutral-800 accent-red-500 cursor-pointer"
    />
  </label>
);

interface ToggleFieldProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleField: React.FC<ToggleFieldProps> = ({ label, hint, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full min-h-[44px] flex items-center justify-between gap-3 py-2 px-3 rounded-xl border border-white/10 bg-black/40 hover:border-red-500/40 text-left transition-colors"
  >
    <div className="min-w-0">
      <p className="text-xs font-medium text-neutral-100">{label}</p>
      {hint && <p className="text-[11px] text-neutral-400 leading-snug">{hint}</p>}
    </div>
    <span
      className={`shrink-0 w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
        checked ? 'bg-red-600 justify-end' : 'bg-neutral-700 justify-start'
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
    </span>
  </button>
);

export const UltronSettingsPanel: React.FC<UltronSettingsPanelProps> = ({
  settings,
  onChange,
  onReset,
  onToggleFullscreen,
  fullscreenActive = false,
}) => {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Ultron Character Settings</h3>
          <p className="text-[11px] text-neutral-400">
            Saved automatically with your FAIZA preferences
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:border-red-500/40 text-[11px] font-medium text-neutral-200 inline-flex items-center gap-1.5 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-red-400" />
          <span>Reset</span>
        </button>
      </div>

      {/* Framing & Position */}
      <div className="space-y-3.5 pt-2 border-t border-white/10">
        <SliderField
          label="Character Size"
          value={settings.characterSize}
          min={65}
          max={135}
          onChange={(v) => onChange({ characterSize: v })}
        />
        <SliderField
          label="Horizontal Position"
          value={settings.positionX}
          min={-30}
          max={30}
          onChange={(v) => onChange({ positionX: v })}
        />
        <SliderField
          label="Vertical Position"
          value={settings.positionY}
          min={-20}
          max={20}
          onChange={(v) => onChange({ positionY: v })}
        />
      </div>

      {/* Motion & Glow */}
      <div className="space-y-3.5 pt-3 border-t border-white/10">
        <SliderField
          label="Animation Intensity"
          value={settings.animationIntensity}
          min={0}
          max={100}
          onChange={(v) => onChange({ animationIntensity: v })}
        />
        <SliderField
          label="Glow Intensity"
          value={settings.glowIntensity}
          min={0}
          max={100}
          onChange={(v) => onChange({ glowIntensity: v })}
        />
      </div>

      {/* Layer Toggles */}
      <div className="space-y-2 pt-3 border-t border-white/10">
        <ToggleField
          label="Background Atmosphere"
          hint="Dark crimson ambient glow behind character"
          checked={settings.showBackground}
          onChange={(v) => onChange({ showBackground: v })}
        />
        <ToggleField
          label="Neural Orb & Rings"
          hint="Animated red orbital reticle behind character"
          checked={settings.showNeuralOrb}
          onChange={(v) => onChange({ showNeuralOrb: v })}
        />
        <ToggleField
          label="Idle Breathing Animation"
          hint="Calm gentle floating while on standby"
          checked={settings.idleAnimation}
          onChange={(v) => onChange({ idleAnimation: v })}
        />
        <ToggleField
          label="Natural Eye Blink"
          hint="Subtle periodic eyelid blink overlay"
          checked={settings.blinkAnimation}
          onChange={(v) => onChange({ blinkAnimation: v })}
        />
        <ToggleField
          label="Speaking Animation"
          hint="Amplitude-reactive motion & subtle overlay (no phoneme lip-sync on static PNG)"
          checked={settings.speakingAnimation}
          onChange={(v) => onChange({ speakingAnimation: v })}
        />
      </div>

      {/* Fullscreen Character Mode */}
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          {fullscreenActive ? (
            <>
              <Minimize2 className="w-4 h-4" />
              <span>Exit Fullscreen Mode</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-4 h-4" />
              <span>Open Fullscreen Ultron Mode</span>
            </>
          )}
        </button>
      )}

      <p className="text-[11px] text-neutral-500">
        Default scale {DEFAULT_ULTRON_SETTINGS.characterSize}% · Respects device reduced-motion setting.
      </p>
    </div>
  );
};
