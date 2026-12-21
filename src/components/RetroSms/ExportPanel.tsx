import React, { useState } from 'react';
import { Bookmark, Check, Download, FolderOpen, Loader2, Trash2 } from 'lucide-react';
import { getExportDimensions } from '../../services/retroSmsExport.ts';
import type {
  RetroExportFormat,
  RetroExportPreset,
  RetroExportScope,
  RetroExportSettings,
  RetroSmsDesign,
  SavedRetroDesign,
} from '../../types/retroSms.ts';

interface ExportPanelProps {
  design: RetroSmsDesign;
  exportSettings: RetroExportSettings;
  onExportSettingsChange: (patch: Partial<RetroExportSettings>) => void;
  onExport: () => Promise<void>;
  exporting: boolean;
  exportMessage: string | null;
  exportError: string | null;
  savedDesigns: SavedRetroDesign[];
  onSaveDesign: (name: string) => void;
  onLoadDesign: (saved: SavedRetroDesign) => void;
  onDeleteDesign: (id: string) => void;
}

const PRESETS: Array<{ id: RetroExportPreset; label: string; hint: string }> = [
  { id: 'standard', label: 'Standard 2x', hint: 'Fast crisp PNG/JPG' },
  { id: 'high', label: 'High-Res 3x', hint: 'Ultra-sharp details' },
  { id: 'wallpaper', label: '1080×1920', hint: 'Portrait phone wallpaper' },
  { id: 'custom', label: 'Custom Size', hint: 'Set exact width × height' },
];

export const ExportPanel: React.FC<ExportPanelProps> = ({
  design,
  exportSettings,
  onExportSettingsChange,
  onExport,
  exporting,
  exportMessage,
  exportError,
  savedDesigns,
  onSaveDesign,
  onLoadDesign,
  onDeleteDesign,
}) => {
  const [saveName, setSaveName] = useState('');
  const dims = getExportDimensions(
    exportSettings,
    design.effects.screenWidth,
    design.effects.screenHeight,
    design.effects.blackBackdrop
  );

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDesign(saveName.trim() || design.name || 'Untitled Retro SMS');
    setSaveName('');
  };

  return (
    <div className="space-y-5">
      {/* Export Controls */}
      <div className="space-y-3.5">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-semibold text-white">Export Wallpaper</h3>
          <span className="font-mono text-[11px] tabular-nums text-neutral-400">
            {dims.width} × {dims.height}px
          </span>
        </div>

        {/* Format */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10">
          {(['png', 'jpeg'] as RetroExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => onExportSettingsChange({ format: fmt })}
              className={`py-2 rounded-md text-xs font-mono uppercase transition-colors min-h-[38px] ${
                exportSettings.format === fmt
                  ? 'bg-[#FF9900] text-black font-semibold'
                  : 'text-neutral-300 hover:bg-white/5'
              }`}
            >
              {fmt === 'jpeg' ? 'JPG' : 'PNG'}
            </button>
          ))}
        </div>

        {/* Scope */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10">
          {(
            [
              { id: 'framed', label: 'Full Framed' },
              { id: 'screen', label: 'Screen Only' },
            ] as Array<{ id: RetroExportScope; label: string }>
          ).map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onExportSettingsChange({ scope: sc.id })}
              className={`py-2 rounded-md text-xs font-medium transition-colors min-h-[38px] whitespace-nowrap ${
                exportSettings.scope === sc.id
                  ? 'bg-white/15 text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>

        {/* Size preset grid */}
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const active = exportSettings.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onExportSettingsChange({ preset: p.id })}
                className={`text-left px-3 py-2 rounded-lg border transition-colors min-h-[48px] ${
                  active
                    ? 'border-[#FF9900] bg-[#FF9900]/14 text-white'
                    : 'border-white/10 bg-neutral-900/70 text-neutral-300 hover:border-white/25'
                }`}
              >
                <p className="text-xs font-medium tabular-nums truncate">{p.label}</p>
                <p className="text-[10px] text-neutral-400 truncate">{p.hint}</p>
              </button>
            );
          })}
        </div>

        {/* Custom W × H */}
        {exportSettings.preset === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-400 block">Width (px)</span>
              <input
                type="number"
                min={200}
                max={4096}
                value={exportSettings.customWidth}
                onChange={(e) =>
                  onExportSettingsChange({ customWidth: Number(e.target.value) || 1080 })
                }
                className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#FF9900]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-400 block">Height (px)</span>
              <input
                type="number"
                min={200}
                max={4096}
                value={exportSettings.customHeight}
                onChange={(e) =>
                  onExportSettingsChange({ customHeight: Number(e.target.value) || 1920 })
                }
                className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#FF9900]"
              />
            </label>
          </div>
        )}

        <button
          type="button"
          disabled={exporting}
          onClick={() => void onExport()}
          className="w-full min-h-[46px] rounded-xl bg-[#FF9900] hover:bg-[#FFA726] text-black font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          {exporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Rendering Image...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>
                Download {exportSettings.format === 'jpeg' ? 'JPG' : 'PNG'} ({dims.width}×{dims.height})
              </span>
            </>
          )}
        </button>

        {exportMessage && (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{exportMessage}</span>
          </p>
        )}
        {exportError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {exportError}
          </p>
        )}
      </div>

      {/* Saved Designs */}
      <div className="pt-4 border-t border-white/10 space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-semibold text-white">Saved Designs</h3>
          <span className="text-[11px] text-neutral-500 tabular-nums">
            {savedDesigns.length} saved
          </span>
        </div>

        <form onSubmit={handleSaveSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder={design.name || 'Design name...'}
            className="flex-1 min-w-0 rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9900]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-white/10 text-xs font-medium text-white shrink-0 min-h-[38px]"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#FF9900]" />
            <span>Save</span>
          </button>
        </form>

        {savedDesigns.length === 0 ? (
          <p className="text-[11px] text-neutral-500 py-3 text-center">
            No saved snapshots yet. Your current draft autosaves locally.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {savedDesigns.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-neutral-900/70 border border-white/10"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-100 truncate">{item.name}</p>
                  <p className="text-[10px] text-neutral-500 tabular-nums">
                    {new Date(item.savedAt).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                    {' · '}
                    {item.design.effects.screenWidth}×{item.design.effects.screenHeight}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Load ${item.name}`}
                    onClick={() => onLoadDesign(item)}
                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-amber-300 hover:bg-white/10"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => onDeleteDesign(item.id)}
                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Design Info & Credit */}
      <div className="pt-3 border-t border-white/10 text-[11px] text-neutral-500 space-y-1">
        <p className="text-neutral-300 font-medium">FAIZA Retro SMS Studio</p>
        <p className="tabular-nums">
          Screen {design.effects.screenWidth}×{design.effects.screenHeight}px · Curve{' '}
          {design.effects.vintageDistortion}% · Developed by Faisal Ahmed
        </p>
      </div>
    </div>
  );
};
