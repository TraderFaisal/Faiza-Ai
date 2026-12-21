import React from 'react';
import { RETRO_FONT_OPTIONS } from '../../constants/retroSmsPresets.ts';
import type { RetroFontId } from '../../types/retroSms.ts';

interface FontSelectorProps {
  value: RetroFontId;
  onChange: (fontId: RetroFontId) => void;
  label?: string;
}

export const FontSelector: React.FC<FontSelectorProps> = ({
  value,
  onChange,
  label = 'Font Family',
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-neutral-300">{label}</span>
        <span className="text-[11px] text-neutral-500">Bengali-safe fallback</span>
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {RETRO_FONT_OPTIONS.map((font) => {
          const active = value === font.id;
          return (
            <button
              key={font.id}
              type="button"
              onClick={() => onChange(font.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors min-h-[48px] flex items-center justify-between gap-3 ${
                active
                  ? 'bg-[#FF9900]/14 border-[#FF9900]/70 text-white'
                  : 'bg-neutral-900/70 border-white/10 text-neutral-300 hover:border-white/25'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{font.label}</p>
                <p className="text-[11px] text-neutral-400 truncate">{font.hint}</p>
              </div>
              <span
                className="text-sm shrink-0 text-amber-300"
                style={{ fontFamily: font.family }}
              >
                Ab / বাংলা
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
