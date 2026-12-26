import React from 'react';
import {
  LOGO_CATEGORIES,
  VISUAL_STYLE_CATEGORIES,
} from '../../services/logoStudio/logoPromptEngine.ts';
import type { LogoCategory, VisualStyleCategory } from '../../types/logoStudio.ts';
import { Check, Sparkles } from 'lucide-react';

interface MascotStyleSelectorProps {
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  onSelectLogoCategory: (cat: LogoCategory, suggestedStyle: VisualStyleCategory) => void;
  onSelectStyleCategory: (style: VisualStyleCategory) => void;
}

export const MascotStyleSelector: React.FC<MascotStyleSelectorProps> = ({
  logoCategory,
  styleCategory,
  onSelectLogoCategory,
  onSelectStyleCategory,
}) => {
  return (
    <div className="space-y-5">
      {/* 5 Reference-Informed Visual Style Categories (A–E) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C084FC] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Visual Style Direction</span>
          </h3>
          <span className="text-[11px] text-[#94A3B8]">A–E Presets</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VISUAL_STYLE_CATEGORIES.map((style) => {
            const active = styleCategory === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onSelectStyleCategory(style.id)}
                className={`group text-left p-3.5 rounded-2xl border transition-all min-h-[44px] relative overflow-hidden ${
                  active
                    ? 'bg-[#171226]/95 border-[#A855F7] shadow-[0_0_24px_rgba(168,85,247,0.22)]'
                    : 'bg-[#0C0E16]/75 border-white/10 hover:border-[#A855F7]/50 hover:bg-[#121524]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${style.accentHex}28`,
                          color: style.accentHex,
                          border: `1px solid ${style.accentHex}66`,
                        }}
                      >
                        {style.code}
                      </span>
                      <span className="text-sm font-semibold text-white truncate">
                        {style.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] mt-1.5 leading-relaxed line-clamp-2">
                      {style.summary}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      active
                        ? 'bg-[#22FF88] border-[#22FF88] text-[#050806]'
                        : 'border-white/20 text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 mt-2.5">
                  <span
                    className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: style.accentHex }}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: style.secondaryHex }}
                  />
                  <span className="text-[10px] text-[#94A3B8] truncate">
                    {style.keyTraits[0]} · {style.keyTraits[1]}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 10 Logo Generation Categories */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#22FF88]">
            Logo Category
          </h3>
          <span className="text-[11px] text-[#94A3B8]">{LOGO_CATEGORIES.length} types</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {LOGO_CATEGORIES.map((cat) => {
            const active = logoCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectLogoCategory(cat.id, cat.defaultStyle)}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'bg-[#0F2418]/90 border-[#22FF88] text-white shadow-[0_0_16px_rgba(34,255,136,0.18)]'
                    : 'bg-[#0C0E16]/70 border-white/10 text-[#CBD5E1] hover:border-[#22FF88]/50 hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold truncate">{cat.shortLabel}</div>
                <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                  {cat.description.split('.')[0]}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
