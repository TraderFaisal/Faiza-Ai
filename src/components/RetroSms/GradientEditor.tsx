import React from 'react';
import {
  buildScreenBackgroundCss,
  RETRO_THEME_PRESETS,
} from '../../constants/retroSmsPresets.ts';
import type { RetroBackgroundConfig, RetroBackgroundMode } from '../../types/retroSms.ts';

interface GradientEditorProps {
  background: RetroBackgroundConfig;
  onChange: (patch: Partial<RetroBackgroundConfig>) => void;
  onSelectTheme: (themeId: string) => void;
}

const MODES: Array<{ id: RetroBackgroundMode; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'gradient2', label: '2-Color' },
  { id: 'gradient3', label: '3-Color' },
  { id: 'radial', label: 'Radial' },
];

const ColorField: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="space-y-1.5 block">
    <span className="text-[11px] text-neutral-400 block">{label}</span>
    <div className="flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5">
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#FF9500'}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} color picker`}
        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} hex value`}
        placeholder="#FF9500"
        className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
      />
    </div>
  </label>
);

export const GradientEditor: React.FC<GradientEditorProps> = ({
  background,
  onChange,
  onSelectTheme,
}) => {
  const previewCss = buildScreenBackgroundCss(background);

  return (
    <div className="space-y-5">
      {/* Live gradient bar */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-neutral-300 block">Live Screen Fill</span>
        <div
          className="h-11 rounded-lg border border-white/15"
          style={{
            background: previewCss,
            filter: `brightness(${background.brightness / 100})`,
          }}
        />
      </div>

      {/* Mode segmented control */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-neutral-300 block">Fill Mode</span>
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10">
          {MODES.map((m) => {
            const active = background.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ mode: m.id })}
                className={`py-2 text-xs font-medium rounded-md transition-colors min-h-[36px] whitespace-nowrap ${
                  active
                    ? 'bg-[#FF9900] text-black'
                    : 'text-neutral-300 hover:bg-white/5'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Color pickers */}
      <div className="grid grid-cols-1 gap-2.5">
        {background.mode === 'solid' ? (
          <ColorField
            label="Screen Color"
            value={background.color2}
            onChange={(color2) => onChange({ color2, themeId: 'custom' })}
          />
        ) : (
          <>
            <ColorField
              label={background.mode === 'radial' ? 'Center Glow' : 'Start Color'}
              value={background.color1}
              onChange={(color1) => onChange({ color1, themeId: 'custom' })}
            />
            <ColorField
              label={background.mode === 'radial' ? 'Mid Tone' : background.mode === 'gradient2' ? 'End Color' : 'Middle Color'}
              value={background.color2}
              onChange={(color2) => onChange({ color2, themeId: 'custom' })}
            />
            {(background.mode === 'gradient3' || background.mode === 'radial') && (
              <ColorField
                label={background.mode === 'radial' ? 'Outer Edge' : 'End Color'}
                value={background.color3}
                onChange={(color3) => onChange({ color3, themeId: 'custom' })}
              />
            )}
          </>
        )}
      </div>

      {/* Linear angle */}
      {(background.mode === 'gradient2' || background.mode === 'gradient3') && (
        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-300">Gradient Angle</span>
            <span className="font-mono tabular-nums text-neutral-400">{background.angle}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={background.angle}
            onChange={(e) => onChange({ angle: Number(e.target.value) })}
            className="w-full accent-[#FF9900]"
          />
        </label>
      )}

      {/* Brightness */}
      <label className="space-y-1.5 block">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-300">Backlight Brightness</span>
          <span className="font-mono tabular-nums text-neutral-400">{background.brightness}%</span>
        </div>
        <input
          type="range"
          min={50}
          max={145}
          value={background.brightness}
          onChange={(e) => onChange({ brightness: Number(e.target.value) })}
          className="w-full accent-[#FF9900]"
        />
      </label>

      {/* Preset color themes */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <span className="text-xs font-medium text-neutral-300 block">Color Themes</span>
        <div className="grid grid-cols-2 gap-2">
          {RETRO_THEME_PRESETS.map((theme) => {
            const active = background.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className={`text-left rounded-lg border p-2 transition-colors min-h-[56px] ${
                  active
                    ? 'border-[#FF9900] bg-[#FF9900]/12'
                    : 'border-white/10 bg-neutral-900/60 hover:border-white/25'
                }`}
              >
                <div
                  className="h-5 rounded mb-1.5 border border-black/30"
                  style={{
                    background: buildScreenBackgroundCss({ ...theme.background, themeId: theme.id }),
                  }}
                />
                <p className="text-[11px] font-medium text-neutral-200 truncate">{theme.name}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
