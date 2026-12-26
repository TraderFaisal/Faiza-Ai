import React, { useState } from 'react';
import { Type } from 'lucide-react';
import { LOGO_FONT_OPTIONS } from '../../services/logoStudio/logoPromptEngine.ts';
import type { LogoTextCase, LogoTextLayerConfig } from '../../types/logoStudio.ts';

interface LogoTextEditorProps {
  brandText: LogoTextLayerConfig;
  taglineText: LogoTextLayerConfig;
  backdropWord: string;
  showBackdropWord: boolean;
  onChangeBrandText: (patch: Partial<LogoTextLayerConfig>) => void;
  onChangeTaglineText: (patch: Partial<LogoTextLayerConfig>) => void;
  onChangeBackdrop: (patch: { backdropWord?: string; showBackdropWord?: boolean }) => void;
}

export const LogoTextEditor: React.FC<LogoTextEditorProps> = ({
  brandText,
  taglineText,
  backdropWord,
  showBackdropWord,
  onChangeBrandText,
  onChangeTaglineText,
  onChangeBackdrop,
}) => {
  const [target, setTarget] = useState<'brand' | 'tagline'>('brand');
  const layer = target === 'brand' ? brandText : taglineText;
  const update = target === 'brand' ? onChangeBrandText : onChangeTaglineText;

  return (
    <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C084FC] flex items-center gap-1.5">
          <Type className="w-4 h-4" />
          <span>Exact-Spelling Brand Text</span>
        </h3>
        <div className="flex rounded-xl bg-[#06070B] border border-white/10 p-1">
          {(['brand', 'tagline'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTarget(tab)}
              className={`min-h-[36px] px-3 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                target === tab
                  ? 'bg-[#A855F7] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab === 'brand' ? 'Brand Name' : 'Tagline'}
            </button>
          ))}
        </div>
      </div>

      {/* Text input + Visibility */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          maxLength={60}
          value={layer.text}
          onChange={(e) => update({ text: e.target.value })}
          placeholder={target === 'brand' ? 'Enter exact brand spelling' : 'Enter tagline'}
          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#06070B] border border-white/15 text-sm font-semibold text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22FF88]"
        />
        <button
          type="button"
          onClick={() => update({ visible: !layer.visible })}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap ${
            layer.visible
              ? 'bg-[#22FF88]/15 border-[#22FF88]/60 text-[#22FF88]'
              : 'bg-[#06070B] border-white/10 text-[#94A3B8]'
          }`}
        >
          {layer.visible ? 'Shown' : 'Hidden'}
        </button>
      </div>

      {/* Font + Weight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 block">
          <span className="text-[11px] text-[#94A3B8]">Font Family</span>
          <select
            value={layer.fontFamily}
            onChange={(e) => update({ fontFamily: e.target.value })}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
          >
            {LOGO_FONT_OPTIONS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label} — {f.style}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-[#94A3B8]">Text Case</span>
          <div className="grid grid-cols-4 gap-1">
            {([
              { id: 'uppercase', label: 'AA' },
              { id: 'title', label: 'Aa' },
              { id: 'lowercase', label: 'aa' },
              { id: 'as-typed', label: 'Raw' },
            ] as Array<{ id: LogoTextCase; label: string }>).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => update({ textCase: c.id })}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                  layer.textCase === c.id
                    ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                    : 'bg-[#06070B] border-white/10 text-[#94A3B8]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </label>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Size</span>
            <span className="font-mono">{layer.fontSize}px</span>
          </div>
          <input
            type="range"
            min={16}
            max={170}
            value={layer.fontSize}
            onChange={(e) => update({ fontSize: Number(e.target.value) })}
            className="w-full accent-[#A855F7]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Letter Spacing</span>
            <span className="font-mono">{layer.letterSpacing}</span>
          </div>
          <input
            type="range"
            min={-4}
            max={28}
            value={layer.letterSpacing}
            onChange={(e) => update({ letterSpacing: Number(e.target.value) })}
            className="w-full accent-[#A855F7]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Curved Text Arc</span>
            <span className="font-mono">{layer.curveAmount}%</span>
          </div>
          <input
            type="range"
            min={-75}
            max={75}
            value={layer.curveAmount}
            onChange={(e) => update({ curveAmount: Number(e.target.value) })}
            className="w-full accent-[#22FF88]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Vertical Position</span>
            <span className="font-mono">{Math.round(layer.y)}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={96}
            value={layer.y}
            onChange={(e) => update({ y: Number(e.target.value) })}
            className="w-full accent-[#22FF88]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Outline Width</span>
            <span className="font-mono">{layer.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={18}
            value={layer.strokeWidth}
            onChange={(e) => update({ strokeWidth: Number(e.target.value) })}
            className="w-full accent-[#A855F7]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[#CBD5E1]">
            <span>Neon Glow</span>
            <span className="font-mono">{layer.glowBlur}</span>
          </div>
          <input
            type="range"
            min={0}
            max={48}
            value={layer.glowBlur}
            onChange={(e) => update({ glowBlur: Number(e.target.value) })}
            className="w-full accent-[#22FF88]"
          />
        </label>
      </div>

      {/* Fill Mode & Colors */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {(['gradient', 'solid'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => update({ fillMode: mode })}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border capitalize ${
                layer.fillMode === mode
                  ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                  : 'bg-[#06070B] border-white/10 text-[#94A3B8]'
              }`}
            >
              {mode} Fill
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {layer.fillMode === 'gradient' ? (
            <>
              <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
                <input
                  type="color"
                  value={layer.gradientStart}
                  onChange={(e) => update({ gradientStart: e.target.value })}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
                <span className="text-[11px] text-[#CBD5E1]">Top</span>
              </label>
              <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
                <input
                  type="color"
                  value={layer.gradientEnd}
                  onChange={(e) => update({ gradientEnd: e.target.value })}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
                <span className="text-[11px] text-[#CBD5E1]">Bottom</span>
              </label>
            </>
          ) : (
            <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer col-span-2">
              <input
                type="color"
                value={layer.solidColor}
                onChange={(e) => update({ solidColor: e.target.value })}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer"
              />
              <span className="text-[11px] text-[#CBD5E1]">Text Color</span>
            </label>
          )}
          <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
            <input
              type="color"
              value={layer.strokeColor}
              onChange={(e) => update({ strokeColor: e.target.value })}
              className="w-5 h-5 bg-transparent border-0 cursor-pointer"
            />
            <span className="text-[11px] text-[#CBD5E1]">Outline</span>
          </label>
          <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
            <input
              type="color"
              value={layer.glowColor}
              onChange={(e) => update({ glowColor: e.target.value })}
              className="w-5 h-5 bg-transparent border-0 cursor-pointer"
            />
            <span className="text-[11px] text-[#CBD5E1]">Glow</span>
          </label>
        </div>
      </div>

      {/* Giant Backdrop Word Toggle */}
      <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer shrink-0 min-h-[40px]">
          <input
            type="checkbox"
            checked={showBackdropWord}
            onChange={(e) => onChangeBackdrop({ showBackdropWord: e.target.checked })}
            className="accent-[#A855F7] w-4 h-4"
          />
          <span>Backdrop Echo Word</span>
        </label>
        {showBackdropWord && (
          <input
            type="text"
            maxLength={18}
            value={backdropWord}
            onChange={(e) => onChangeBackdrop({ backdropWord: e.target.value })}
            placeholder="e.g. APEX"
            className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs uppercase text-white focus:outline-none focus:border-[#A855F7]"
          />
        )}
      </div>
    </div>
  );
};
