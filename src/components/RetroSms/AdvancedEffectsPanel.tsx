import React from 'react';
import type { RetroEffectsConfig } from '../../types/retroSms.ts';

interface AdvancedEffectsPanelProps {
  effects: RetroEffectsConfig;
  onChange: (patch: Partial<RetroEffectsConfig>) => void;
}

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, suffix = '', onChange }) => (
  <label className="space-y-1 block">
    <div className="flex justify-between text-xs">
      <span className="text-neutral-300">{label}</span>
      <span className="font-mono tabular-nums text-neutral-400">
        {value}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#FF9900]"
    />
  </label>
);

export const AdvancedEffectsPanel: React.FC<AdvancedEffectsPanelProps> = ({
  effects,
  onChange,
}) => {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-white">Screen Geometry</h3>
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="Width"
            value={effects.screenWidth}
            min={280}
            max={520}
            step={4}
            suffix="px"
            onChange={(screenWidth) => onChange({ screenWidth })}
          />
          <SliderRow
            label="Height"
            value={effects.screenHeight}
            min={280}
            max={600}
            step={4}
            suffix="px"
            onChange={(screenHeight) => onChange({ screenHeight })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="Inner Padding"
            value={effects.padding}
            min={12}
            max={56}
            suffix="px"
            onChange={(padding) => onChange({ padding })}
          />
          <SliderRow
            label="Corner Radius"
            value={effects.borderRadius}
            min={0}
            max={64}
            suffix="px"
            onChange={(borderRadius) => onChange({ borderRadius })}
          />
        </div>
        <SliderRow
          label="Vintage Curve Distortion"
          value={effects.vintageDistortion}
          min={0}
          max={100}
          suffix="%"
          onChange={(vintageDistortion) => onChange({ vintageDistortion })}
        />
      </div>

      <div className="pt-3 border-t border-white/10 space-y-3">
        <h3 className="text-xs font-semibold text-white">Retro Display Effects</h3>
        <SliderRow
          label="Pixel Grid"
          value={effects.pixelGrid}
          min={0}
          max={100}
          suffix="%"
          onChange={(pixelGrid) => onChange({ pixelGrid })}
        />
        <SliderRow
          label="Screen Texture / Vignette"
          value={effects.screenTexture}
          min={0}
          max={100}
          suffix="%"
          onChange={(screenTexture) => onChange({ screenTexture })}
        />
        <SliderRow
          label="CRT Scanlines"
          value={effects.scanlines}
          min={0}
          max={100}
          suffix="%"
          onChange={(scanlines) => onChange({ scanlines })}
        />
        <SliderRow
          label="Noise Grain"
          value={effects.noise}
          min={0}
          max={100}
          suffix="%"
          onChange={(noise) => onChange({ noise })}
        />
        <SliderRow
          label="Text Shadow Depth"
          value={effects.textShadow}
          min={0}
          max={5}
          step={0.5}
          suffix="px"
          onChange={(textShadow) => onChange({ textShadow })}
        />
        <SliderRow
          label="Screen Glow"
          value={effects.screenGlow}
          min={0}
          max={100}
          suffix="%"
          onChange={(screenGlow) => onChange({ screenGlow })}
        />
      </div>

      <div className="pt-3 border-t border-white/10 space-y-3">
        <h3 className="text-xs font-semibold text-white">Tone &amp; Perspective</h3>
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="Brightness"
            value={effects.brightness}
            min={55}
            max={145}
            suffix="%"
            onChange={(brightness) => onChange({ brightness })}
          />
          <SliderRow
            label="Contrast"
            value={effects.contrast}
            min={70}
            max={155}
            suffix="%"
            onChange={(contrast) => onChange({ contrast })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="Tilt X"
            value={effects.perspectiveX}
            min={-16}
            max={16}
            suffix="°"
            onChange={(perspectiveX) => onChange({ perspectiveX })}
          />
          <SliderRow
            label="Tilt Y"
            value={effects.perspectiveY}
            min={-16}
            max={16}
            suffix="°"
            onChange={(perspectiveY) => onChange({ perspectiveY })}
          />
        </div>

        <button
          type="button"
          onClick={() => onChange({ blackBackdrop: !effects.blackBackdrop })}
          className={`w-full px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors min-h-[42px] ${
            effects.blackBackdrop
              ? 'bg-[#FF9900]/14 border-[#FF9900]/65 text-white'
              : 'bg-neutral-900 border-white/10 text-neutral-400'
          }`}
        >
          <span>Black Backdrop Around Screen</span>
          <span className="font-mono text-[11px]">
            {effects.blackBackdrop ? 'On' : 'Transparent'}
          </span>
        </button>

        {effects.blackBackdrop && (
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Backdrop Color</span>
            <div className="flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(effects.backdropColor) ? effects.backdropColor : '#000000'}
                onChange={(e) => onChange({ backdropColor: e.target.value })}
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={effects.backdropColor}
                onChange={(e) => onChange({ backdropColor: e.target.value })}
                className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
              />
            </div>
          </label>
        )}
      </div>
    </div>
  );
};
