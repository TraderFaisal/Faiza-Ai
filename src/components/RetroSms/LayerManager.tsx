import React from 'react';
import { Eye, EyeOff, Image as ImageIcon, Layers, Monitor, Palette, Sliders, Type } from 'lucide-react';
import type { RetroLayerId, RetroSmsDesign } from '../../types/retroSms.ts';

interface LayerManagerProps {
  design: RetroSmsDesign;
  onToggleLayer: (layer: RetroLayerId) => void;
  onJumpToTab: (tab: 'text' | 'color' | 'image' | 'status' | 'fx') => void;
}

export const LayerManager: React.FC<LayerManagerProps> = ({
  design,
  onToggleLayer,
  onJumpToTab,
}) => {
  const layers: Array<{
    id: RetroLayerId;
    label: string;
    detail: string;
    visible: boolean;
    icon: typeof Type;
    targetTab: 'text' | 'color' | 'image' | 'status' | 'fx';
    canToggle: boolean;
  }> = [
    {
      id: 'statusbar',
      label: 'Status Bar',
      detail: `${design.statusBar.clockValue} · ${design.statusBar.batteryPercent}%`,
      visible: design.statusBar.visible,
      icon: Monitor,
      targetTab: 'status',
      canToggle: true,
    },
    {
      id: 'message',
      label: 'Main SMS Text',
      detail: `${design.text.content.length} chars · ${design.text.fontSize}px`,
      visible: design.text.visible,
      icon: Type,
      targetTab: 'text',
      canToggle: true,
    },
    {
      id: 'image',
      label: 'Uploaded Image',
      detail: design.image ? `${design.image.placement} · ${design.image.size}px` : 'None added',
      visible: Boolean(design.image?.visible),
      icon: ImageIcon,
      targetTab: 'image',
      canToggle: Boolean(design.image),
    },
    {
      id: 'footer',
      label: 'Signature & Softkeys',
      detail: design.footer.signature || 'Empty',
      visible: design.footer.visible,
      icon: Layers,
      targetTab: 'text',
      canToggle: true,
    },
    {
      id: 'effects',
      label: 'Display Effects',
      detail: `Curve ${design.effects.vintageDistortion}% · Glow ${design.effects.screenGlow}%`,
      visible: design.effects.visible,
      icon: Sliders,
      targetTab: 'fx',
      canToggle: true,
    },
    {
      id: 'background',
      label: 'Screen Fill',
      detail: design.background.mode,
      visible: true,
      icon: Palette,
      targetTab: 'color',
      canToggle: false,
    },
  ];

  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-semibold text-white">Layers</h3>
      <div className="divide-y divide-white/10 border border-white/10 rounded-xl overflow-hidden bg-neutral-900/50">
        {layers.map((layer) => {
          const Icon = layer.icon;
          return (
            <div
              key={layer.id}
              className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-white/5 transition-colors"
            >
              <button
                type="button"
                onClick={() => onJumpToTab(layer.targetTab)}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
              >
                <Icon className="w-3.5 h-3.5 text-[#FF9900] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-100 truncate">{layer.label}</p>
                  <p className="text-[10px] text-neutral-500 truncate tabular-nums">
                    {layer.detail}
                  </p>
                </div>
              </button>
              {layer.canToggle ? (
                <button
                  type="button"
                  aria-label={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                  onClick={() => onToggleLayer(layer.id)}
                  className={`min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md transition-colors ${
                    layer.visible
                      ? 'text-neutral-200 hover:bg-white/10'
                      : 'text-neutral-600 hover:text-neutral-300'
                  }`}
                >
                  {layer.visible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="text-[10px] text-neutral-500 pr-2">Base</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
