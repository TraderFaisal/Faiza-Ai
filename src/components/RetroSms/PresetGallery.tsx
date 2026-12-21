import React from 'react';
import {
  buildScreenBackgroundCss,
  getRetroFontFamily,
  RETRO_TEMPLATE_PRESETS,
} from '../../constants/retroSmsPresets.ts';
import type { RetroTemplatePreset } from '../../types/retroSms.ts';

interface PresetGalleryProps {
  activeName: string;
  onSelectTemplate: (template: RetroTemplatePreset) => void;
}

export const PresetGallery: React.FC<PresetGalleryProps> = ({
  activeName,
  onSelectTemplate,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-xs font-semibold text-white">Template Library</h3>
        <span className="text-[11px] text-neutral-500 tabular-nums">
          {RETRO_TEMPLATE_PRESETS.length} templates
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {RETRO_TEMPLATE_PRESETS.map((tpl) => {
          const isActive = activeName === (tpl.patch.name || tpl.name);
          const bg = buildScreenBackgroundCss({
            mode: tpl.patch.background?.mode || 'radial',
            color1: tpl.patch.background?.color1 || '#FFC91C',
            color2: tpl.patch.background?.color2 || '#FF9500',
            color3: tpl.patch.background?.color3 || '#E46A00',
            angle: tpl.patch.background?.angle ?? 180,
            brightness: tpl.patch.background?.brightness ?? 100,
            themeId: tpl.patch.background?.themeId || 'nokia-orange',
          });
          const fg = tpl.patch.text?.color || '#0B0702';
          const sampleLine = (tpl.patch.text?.content || 'SMS').split('\n')[0];
          const font = getRetroFontFamily(tpl.patch.text?.fontId || 'pixelify');

          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl)}
              className={`group text-left rounded-xl border p-2 transition-colors min-w-0 ${
                isActive
                  ? 'border-[#FF9900] bg-[#FF9900]/12'
                  : 'border-white/10 bg-neutral-900/60 hover:border-white/30'
              }`}
            >
              <div
                className="h-16 rounded-lg border border-black/40 p-2 flex flex-col justify-between overflow-hidden mb-1.5"
                style={{ background: bg }}
              >
                <div className="flex items-center justify-between text-[7px] font-mono leading-none opacity-80" style={{ color: fg }}>
                  <span>||||</span>
                  <span>{tpl.patch.statusBar?.clockValue || '10:34'}</span>
                </div>
                <p
                  className="text-[10px] font-bold truncate text-center leading-tight"
                  style={{ color: fg, fontFamily: font }}
                >
                  {sampleLine}
                </p>
                <div className="flex items-center justify-between text-[7px] leading-none opacity-75" style={{ color: fg }}>
                  <span>{tpl.patch.footer?.menuLabel || 'Menu'}</span>
                  <span>{tpl.patch.footer?.signature || ''}</span>
                </div>
              </div>
              <p className="text-[11px] font-medium text-neutral-100 truncate">{tpl.name}</p>
              <p className="text-[10px] text-neutral-500 truncate">{tpl.category}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
