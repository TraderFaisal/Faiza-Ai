import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Move,
  Music,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAssetRecord,
  AutoEditorTransition,
} from '../../types/autoEditor.ts';
import type {
  ColorGradePresetId,
  ColorGradingControls,
  KineticAnimationId,
  TypographyLayerConfig,
  TypographyStyleId,
  VfxEasingId,
  VfxTransitionId,
} from '../../types/vfxEngine.ts';
import {
  TYPOGRAPHY_STYLE_LIST,
  createDefaultTypographyLayer,
  hasBengaliConjuncts,
} from '../../services/vfxEngine/typographyStyles.ts';
import {
  EASING_LIST,
  KINETIC_ANIMATION_LIST,
} from '../../services/vfxEngine/kineticTypography.ts';
import {
  COLOR_GRADE_PRESET_LIST,
  applyColorPreset,
  createDefaultColorGrading,
} from '../../services/vfxEngine/colorGrading.ts';
import { VFX_TRANSITION_LIST } from '../../services/vfxEngine/transitionEngine.ts';
import { createDefaultVfxPlan } from '../../services/vfxEngine/vfxDefaults.ts';
import { SFX_CATALOG, playProceduralSfxPreview } from '../../services/vfxEngine/sfxSync.ts';
import type { InspectorTab, SelectedTimelineItem } from './studioTypes.ts';

interface AutoEditorPropertiesPanelProps {
  plan: AutoEditPlan | null;
  selectedItem: SelectedTimelineItem;
  bgmAssets: AutoEditorAssetRecord[];
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onChangePlan: (updater: (prev: AutoEditPlan) => AutoEditPlan, label?: string) => void;
  onDeleteSelected: () => void;
  onUploadBgm: (file: File) => Promise<void>;
  currentTimeSec: number;
}

const CUT_TRANSITIONS: AutoEditorTransition[] = [
  'none',
  'fade',
  'wipeleft',
  'wiperight',
  'slideleft',
  'slideright',
  'circleopen',
  'smoothleft',
];

function ensureVfx(plan: AutoEditPlan) {
  return plan.vfx ? { ...plan.vfx, enabled: true } : createDefaultVfxPlan({ enabled: true });
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}) => (
  <label className="block space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono tabular-nums text-slate-200">
        {step < 1 ? value.toFixed(step < 0.05 ? 2 : 1) : Math.round(value)}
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
      className="w-full h-1.5 accent-cyan-400 cursor-pointer"
    />
  </label>
);

export const AutoEditorPropertiesPanel: React.FC<AutoEditorPropertiesPanelProps> = ({
  plan,
  selectedItem,
  bgmAssets,
  activeTab,
  onTabChange,
  onChangePlan,
  onDeleteSelected,
  onUploadBgm,
  currentTimeSec,
}) => {
  const bgmInputRef = useRef<HTMLInputElement>(null);
  const [uploadingBgm, setUploadingBgm] = useState(false);

  const selectedTypoLayer: TypographyLayerConfig | null = useMemo(() => {
    if (!plan?.vfx?.typographyLayers.length) return null;
    if (selectedItem?.track === 'typography') {
      return plan.vfx.typographyLayers.find((l) => l.id === selectedItem.id) || null;
    }
    return plan.vfx.typographyLayers[0] || null;
  }, [plan, selectedItem]);

  const selectedCaption = useMemo(() => {
    if (!plan || selectedItem?.track !== 'captions') return null;
    return plan.captions.items.find((c) => c.id === selectedItem.id) || null;
  }, [plan, selectedItem]);

  const selectedLegacyOverlay = useMemo(() => {
    if (!plan || selectedItem?.track !== 'overlays') return null;
    return plan.typography.find((o) => o.id === selectedItem.id) || null;
  }, [plan, selectedItem]);

  const selectedCut = useMemo(() => {
    if (!plan || selectedItem?.track !== 'video') return null;
    return plan.cuts.find((c) => c.id === selectedItem.id) || null;
  }, [plan, selectedItem]);

  if (!plan) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#080C16] p-6 text-center">
        <p className="text-xs text-slate-400">
          Select a project with an edit plan to adjust typography, 3D depth, color grading, motion, and audio.
        </p>
      </div>
    );
  }

  const vfx = plan.vfx || createDefaultVfxPlan({ enabled: false });
  const color = vfx.colorGrading || createDefaultColorGrading();

  const updateTypoLayer = (layerId: string, patch: Partial<TypographyLayerConfig>) => {
    onChangePlan((prev) => {
      const nextVfx = ensureVfx(prev);
      return {
        ...prev,
        vfx: {
          ...nextVfx,
          typographyLayers: nextVfx.typographyLayers.map((l) =>
            l.id === layerId ? { ...l, ...patch } : l
          ),
        },
      };
    });
  };

  const addTypoLayer = () => {
    onChangePlan((prev) => {
      const nextVfx = ensureVfx(prev);
      const created = createDefaultTypographyLayer({
        text: 'HEADLINE',
        styleId: 'gold_metallic',
        startSec: Number(currentTimeSec.toFixed(2)),
        durationSec: 3,
      });
      return {
        ...prev,
        vfx: {
          ...nextVfx,
          typographyLayers: [...nextVfx.typographyLayers, created],
        },
      };
    });
  };

  const updateColor = (patch: Partial<ColorGradingControls>) => {
    onChangePlan((prev) => {
      const nextVfx = ensureVfx(prev);
      return {
        ...prev,
        vfx: {
          ...nextVfx,
          colorGrading: { ...nextVfx.colorGrading, ...patch },
        },
      };
    });
  };

  const TABS: Array<{ id: InspectorTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'text', label: 'Text', icon: Type },
    { id: '3d', label: '3D', icon: Box },
    { id: 'color', label: 'Color', icon: Palette },
    { id: 'motion', label: 'Motion', icon: Sparkles },
    { id: 'transform', label: 'Move', icon: Move },
    { id: 'audio', label: 'Audio', icon: Music },
  ];

  const selectionLabel = selectedCaption
    ? 'Caption'
    : selectedTypoLayer && selectedItem?.track === 'typography'
      ? '3D Text'
      : selectedLegacyOverlay
        ? 'Overlay'
        : selectedCut
          ? 'Video Clip'
          : selectedItem?.track === 'motion_graphics'
            ? 'Product Card'
            : selectedItem?.track === 'audio'
              ? 'SFX Cue'
              : 'Global';

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#080C16]">
      {/* Inspector Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-white/[0.08]">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-slate-200 uppercase tracking-wider truncate">
            Properties · {selectionLabel}
          </div>
        </div>
        {selectedItem && (
          <button
            type="button"
            onClick={onDeleteSelected}
            className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
            aria-label="Delete selected item"
            title="Delete selected item (Del)"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Inspector tabs"
        className="shrink-0 flex items-center border-b border-white/[0.08] px-1 overflow-x-auto no-scrollbar"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(t.id)}
              className={`flex-1 min-w-[46px] inline-flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium border-b-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                active
                  ? 'border-cyan-400 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
        {activeTab === 'text' && (
          <div className="space-y-4">
            {selectedCaption && (
              <div className="space-y-3 border-b border-white/[0.08] pb-4">
                <div className="text-[11px] font-medium text-slate-200">Selected caption</div>
                <textarea
                  rows={3}
                  value={selectedCaption.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangePlan((prev) => ({
                      ...prev,
                      captions: {
                        ...prev.captions,
                        items: prev.captions.items.map((c) =>
                          c.id === selectedCaption.id ? { ...c, text: val } : c
                        ),
                      },
                    }));
                  }}
                  className="w-full rounded-md border border-white/[0.1] bg-[#05070B] p-2 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none resize-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-slate-400">
                    Position
                    <select
                      value={selectedCaption.position}
                      onChange={(e) => {
                        const pos = e.target.value as 'top' | 'bottom' | 'upper_center';
                        onChangePlan((prev) => ({
                          ...prev,
                          captions: {
                            ...prev.captions,
                            items: prev.captions.items.map((c) =>
                              c.id === selectedCaption.id ? { ...c, position: pos } : c
                            ),
                          },
                        }));
                      }}
                      className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                    >
                      <option value="bottom">Bottom</option>
                      <option value="upper_center">Upper Center</option>
                      <option value="top">Top</option>
                    </select>
                  </label>
                  <SliderRow
                    label="Y Offset"
                    value={selectedCaption.marginYPercent}
                    min={8}
                    max={94}
                    suffix="%"
                    onChange={(v) =>
                      onChangePlan((prev) => ({
                        ...prev,
                        captions: {
                          ...prev.captions,
                          items: prev.captions.items.map((c) =>
                            c.id === selectedCaption.id ? { ...c, marginYPercent: v } : c
                          ),
                        },
                      }))
                    }
                  />
                </div>
              </div>
            )}

            {selectedLegacyOverlay && (
              <div className="space-y-3 border-b border-white/[0.08] pb-4">
                <div className="text-[11px] font-medium text-slate-200">Selected overlay</div>
                <input
                  value={selectedLegacyOverlay.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangePlan((prev) => ({
                      ...prev,
                      typography: prev.typography.map((o) =>
                        o.id === selectedLegacyOverlay.id ? { ...o, text: val } : o
                      ),
                    }));
                  }}
                  className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                />
                <input
                  value={selectedLegacyOverlay.subtext || ''}
                  placeholder="Optional subtext"
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangePlan((prev) => ({
                      ...prev,
                      typography: prev.typography.map((o) =>
                        o.id === selectedLegacyOverlay.id ? { ...o, subtext: val } : o
                      ),
                    }));
                  }}
                  className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                />
                <label className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Accent color</span>
                  <input
                    type="color"
                    value={selectedLegacyOverlay.accentColor || '#67DFFF'}
                    onChange={(e) => {
                      const c = e.target.value;
                      onChangePlan((prev) => ({
                        ...prev,
                        typography: prev.typography.map((o) =>
                          o.id === selectedLegacyOverlay.id ? { ...o, accentColor: c } : o
                        ),
                      }));
                    }}
                    className="h-7 w-10 rounded border border-white/[0.15] bg-transparent cursor-pointer"
                  />
                </label>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">3D headline text</span>
                <button
                  type="button"
                  onClick={addTypoLayer}
                  className="h-7 px-2 inline-flex items-center gap-1 rounded border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-[10px] text-slate-100"
                >
                  <Plus className="h-3 w-3" /> Add layer
                </button>
              </div>

              {selectedTypoLayer ? (
                <div className="space-y-2.5">
                  <input
                    value={selectedTypoLayer.text}
                    onChange={(e) => updateTypoLayer(selectedTypoLayer.id, { text: e.target.value })}
                    placeholder="Enter English or বাংলা headline"
                    className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                  />
                  {hasBengaliConjuncts(selectedTypoLayer.text) && (
                    <p className="text-[10px] text-amber-300 leading-snug">
                      Bengali conjuncts detected — 2.5D shaped SVG rendering activates automatically in auto mode to preserve ligatures.
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-400">
                      Language
                      <select
                        value={selectedTypoLayer.language}
                        onChange={(e) =>
                          updateTypoLayer(selectedTypoLayer.id, {
                            language: e.target.value as TypographyLayerConfig['language'],
                          })
                        }
                        className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                      >
                        <option value="auto">Auto</option>
                        <option value="bn">Bengali</option>
                        <option value="en">English</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-400">
                      Font
                      <select
                        value={selectedTypoLayer.fontFamily}
                        onChange={(e) => updateTypoLayer(selectedTypoLayer.id, { fontFamily: e.target.value })}
                        className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                      >
                        <option value="Outfit">Outfit</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Noto Sans Bengali">Noto Sans Bengali</option>
                        <option value="Impact">Display Bold</option>
                      </select>
                    </label>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">No 3D typography layer yet. Click Add layer to create one at the playhead.</p>
              )}
            </div>

            {/* Global Captions toggle */}
            <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>Burned captions enabled</span>
                <input
                  type="checkbox"
                  checked={plan.captions.enabled}
                  onChange={(e) =>
                    onChangePlan((prev) => ({
                      ...prev,
                      captions: { ...prev.captions, enabled: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
              </label>
              <SliderRow
                label="Caption font size"
                value={plan.captions.fontSize}
                min={20}
                max={96}
                suffix="px"
                onChange={(v) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    captions: { ...prev.captions, fontSize: v },
                  }))
                }
              />
            </div>
          </div>
        )}

        {activeTab === '3d' && (
          <div className="space-y-4">
            {!selectedTypoLayer ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-400">Add a 3D typography layer to customize style, extrusion, bevel, and subject depth.</p>
                <button
                  type="button"
                  onClick={addTypoLayer}
                  className="h-9 px-3 rounded-md bg-cyan-400 text-slate-950 text-xs font-semibold"
                >
                  Create 3D Headline
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {TYPOGRAPHY_STYLE_LIST.map((st) => {
                    const active = selectedTypoLayer.styleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => updateTypoLayer(selectedTypoLayer.id, { styleId: st.id as TypographyStyleId })}
                        className={`h-8 px-2 rounded-md border text-[11px] font-medium truncate text-left transition-colors ${
                          active
                            ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-100'
                            : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-slate-400">
                    Depth order
                    <select
                      value={selectedTypoLayer.depthLayer}
                      onChange={(e) =>
                        updateTypoLayer(selectedTypoLayer.id, {
                          depthLayer: e.target.value as 'behind_subject' | 'front_overlay',
                        })
                      }
                      className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                    >
                      <option value="behind_subject">Behind Subject</option>
                      <option value="front_overlay">Front Overlay</option>
                    </select>
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Engine mode
                    <select
                      value={selectedTypoLayer.renderMode}
                      onChange={(e) =>
                        updateTypoLayer(selectedTypoLayer.id, {
                          renderMode: e.target.value as 'auto' | 'three_3d' | 'svg_25d',
                        })
                      }
                      className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                    >
                      <option value="auto">Auto (safe)</option>
                      <option value="three_3d">Three.js 3D</option>
                      <option value="svg_25d">SVG 2.5D</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-3 border-t border-white/[0.08] pt-3">
                  <SliderRow label="Extrusion depth" value={selectedTypoLayer.extrusionDepth} min={0} max={1.2} step={0.05} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { extrusionDepth: v })} />
                  <SliderRow label="Bevel size" value={selectedTypoLayer.bevelSize} min={0} max={0.15} step={0.01} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { bevelSize: v })} />
                  <SliderRow label="Bevel thickness" value={selectedTypoLayer.bevelThickness} min={0} max={0.2} step={0.01} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { bevelThickness: v })} />
                  <SliderRow label="Reflection" value={selectedTypoLayer.reflectionIntensity} min={0} max={2} step={0.05} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { reflectionIntensity: v })} />
                  <SliderRow label="Glow" value={selectedTypoLayer.glowIntensity} min={0} max={2} step={0.05} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { glowIntensity: v })} />
                  <SliderRow label="Perspective" value={selectedTypoLayer.perspective} min={300} max={1800} step={25} suffix="px" onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { perspective: v })} />
                </div>

                <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                  <div className="text-[11px] font-medium text-slate-200">Subject compositing</div>
                  <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                    <span>Protect face &amp; hair edges</span>
                    <input
                      type="checkbox"
                      checked={vfx.compositing.enabled}
                      onChange={(e) =>
                        onChangePlan((prev) => {
                          const nv = ensureVfx(prev);
                          return {
                            ...prev,
                            vfx: {
                              ...nv,
                              compositing: { ...nv.compositing, enabled: e.target.checked },
                            },
                          };
                        })
                      }
                      className="accent-cyan-400"
                    />
                  </label>
                  <SliderRow
                    label="Edge feather"
                    value={vfx.compositing.featherRadiusPx}
                    min={0}
                    max={24}
                    suffix="px"
                    onChange={(v) =>
                      onChangePlan((prev) => {
                        const nv = ensureVfx(prev);
                        return { ...prev, vfx: { ...nv, compositing: { ...nv.compositing, featherRadiusPx: v } } };
                      })
                    }
                  />
                  <SliderRow
                    label="Temporal smoothing"
                    value={vfx.compositing.temporalSmoothing}
                    min={0}
                    max={0.95}
                    step={0.05}
                    onChange={(v) =>
                      onChangePlan((prev) => {
                        const nv = ensureVfx(prev);
                        return { ...prev, vfx: { ...nv, compositing: { ...nv.compositing, temporalSmoothing: v } } };
                      })
                    }
                  />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'color' && (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium text-slate-300 mb-2">Preset look</div>
              <div className="grid grid-cols-3 gap-1.5">
                {COLOR_GRADE_PRESET_LIST.map((preset) => {
                  const active = color.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateColor(applyColorPreset(preset.id as ColorGradePresetId, color.intensity))}
                      className={`h-8 px-1.5 rounded-md border text-[11px] truncate transition-colors ${
                        active
                          ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-100'
                          : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-white/[0.08] pt-3">
              <SliderRow label="Intensity" value={color.intensity} min={0} max={1} step={0.05} onChange={(v) => updateColor({ intensity: v })} />
              <SliderRow label="Exposure" value={color.exposure} min={-2} max={2} step={0.05} suffix=" EV" onChange={(v) => updateColor({ exposure: v })} />
              <SliderRow label="Contrast" value={color.contrast} min={-100} max={100} onChange={(v) => updateColor({ contrast: v })} />
              <SliderRow label="Saturation" value={color.saturation} min={-100} max={100} onChange={(v) => updateColor({ saturation: v })} />
              <SliderRow label="Temperature" value={color.temperature} min={-100} max={100} onChange={(v) => updateColor({ temperature: v })} />
              <SliderRow label="Tint" value={color.tint} min={-100} max={100} onChange={(v) => updateColor({ tint: v })} />
              <SliderRow label="Highlights" value={color.highlights} min={-100} max={100} onChange={(v) => updateColor({ highlights: v })} />
              <SliderRow label="Shadows" value={color.shadows} min={-100} max={100} onChange={(v) => updateColor({ shadows: v })} />
              <SliderRow label="Whites" value={color.whites} min={-100} max={100} onChange={(v) => updateColor({ whites: v })} />
              <SliderRow label="Blacks" value={color.blacks} min={-100} max={100} onChange={(v) => updateColor({ blacks: v })} />
              <SliderRow label="Vibrance" value={color.vibrance} min={-100} max={100} onChange={(v) => updateColor({ vibrance: v })} />
              <SliderRow label="Sharpness" value={color.sharpness} min={0} max={100} onChange={(v) => updateColor({ sharpness: v })} />
              <SliderRow label="Vignette" value={color.vignette} min={0} max={100} onChange={(v) => updateColor({ vignette: v })} />
              <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
                <span>Skin-tone protection</span>
                <input
                  type="checkbox"
                  checked={color.skinToneProtection}
                  onChange={(e) => updateColor({ skinToneProtection: e.target.checked })}
                  className="accent-cyan-400"
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'motion' && (
          <div className="space-y-4">
            {selectedCut && (
              <div className="space-y-3 border-b border-white/[0.08] pb-4">
                <div className="text-[11px] font-medium text-slate-200">Selected clip motion</div>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>Dynamic zoom</span>
                  <input
                    type="checkbox"
                    checked={selectedCut.zoom.enabled}
                    onChange={(e) =>
                      onChangePlan((prev) => ({
                        ...prev,
                        cuts: prev.cuts.map((c) =>
                          c.id === selectedCut.id
                            ? { ...c, zoom: { ...c.zoom, enabled: e.target.checked } }
                            : c
                        ),
                      }))
                    }
                    className="accent-cyan-400"
                  />
                </label>
                {selectedCut.zoom.enabled && (
                  <>
                    <SliderRow
                      label="End scale"
                      value={selectedCut.zoom.endScale}
                      min={1}
                      max={1.35}
                      step={0.02}
                      suffix="×"
                      onChange={(v) =>
                        onChangePlan((prev) => ({
                          ...prev,
                          cuts: prev.cuts.map((c) =>
                            c.id === selectedCut.id ? { ...c, zoom: { ...c.zoom, endScale: v } } : c
                          ),
                        }))
                      }
                    />
                    <SliderRow
                      label="Focus X"
                      value={selectedCut.zoom.focusX}
                      min={0}
                      max={1}
                      step={0.02}
                      onChange={(v) =>
                        onChangePlan((prev) => ({
                          ...prev,
                          cuts: prev.cuts.map((c) =>
                            c.id === selectedCut.id ? { ...c, zoom: { ...c.zoom, focusX: v } } : c
                          ),
                        }))
                      }
                    />
                  </>
                )}
                <label className="block text-[11px] text-slate-400">
                  Clip transition out
                  <select
                    value={selectedCut.transitionOut}
                    onChange={(e) => {
                      const tr = e.target.value as AutoEditorTransition;
                      onChangePlan((prev) => ({
                        ...prev,
                        cuts: prev.cuts.map((c) =>
                          c.id === selectedCut.id
                            ? { ...c, transitionOut: tr, transitionDurationSec: tr === 'none' ? 0 : 0.3 }
                            : c
                        ),
                      }));
                    }}
                    className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                  >
                    {CUT_TRANSITIONS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {selectedTypoLayer && (
              <div className="space-y-3 border-b border-white/[0.08] pb-4">
                <div className="text-[11px] font-medium text-slate-200">Typography animation</div>
                <label className="block text-[11px] text-slate-400">
                  Kinetic style
                  <select
                    value={selectedTypoLayer.kineticAnimation}
                    onChange={(e) =>
                      updateTypoLayer(selectedTypoLayer.id, {
                        kineticAnimation: e.target.value as KineticAnimationId,
                      })
                    }
                    className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                  >
                    {KINETIC_ANIMATION_LIST.map((a) => (
                      <option key={a.id} value={a.id}>{a.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] text-slate-400">
                  Easing curve
                  <select
                    value={selectedTypoLayer.easing}
                    onChange={(e) =>
                      updateTypoLayer(selectedTypoLayer.id, {
                        easing: e.target.value as VfxEasingId,
                      })
                    }
                    className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                  >
                    {EASING_LIST.map((ea) => (
                      <option key={ea.id} value={ea.id}>{ea.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="space-y-3">
              <div className="text-[11px] font-medium text-slate-200">Default VFX transition</div>
              <label className="block text-[11px] text-slate-400">
                Transition style
                <select
                  value={vfx.defaultTransition.id}
                  onChange={(e) =>
                    onChangePlan((prev) => {
                      const nv = ensureVfx(prev);
                      return {
                        ...prev,
                        vfx: {
                          ...nv,
                          defaultTransition: { ...nv.defaultTransition, id: e.target.value as VfxTransitionId },
                        },
                      };
                    })
                  }
                  className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
                >
                  {VFX_TRANSITION_LIST.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>
              <SliderRow
                label="Duration"
                value={vfx.defaultTransition.durationSec}
                min={0.15}
                max={1.6}
                step={0.05}
                suffix="s"
                onChange={(v) =>
                  onChangePlan((prev) => {
                    const nv = ensureVfx(prev);
                    return {
                      ...prev,
                      vfx: {
                        ...nv,
                        defaultTransition: { ...nv.defaultTransition, durationSec: v },
                      },
                    };
                  })
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'transform' && (
          <div className="space-y-3">
            {selectedTypoLayer ? (
              <>
                <div className="text-[11px] font-medium text-slate-200">3D layer transform</div>
                <SliderRow label="Position X" value={selectedTypoLayer.posX} min={0.05} max={0.95} step={0.01} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { posX: v })} />
                <SliderRow label="Position Y" value={selectedTypoLayer.posY} min={0.05} max={0.95} step={0.01} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { posY: v })} />
                <SliderRow label="Scale" value={selectedTypoLayer.scale} min={0.4} max={2.2} step={0.05} suffix="×" onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { scale: v })} />
                <SliderRow label="Rotation X" value={selectedTypoLayer.rotationX} min={-45} max={45} suffix="°" onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { rotationX: v })} />
                <SliderRow label="Rotation Y" value={selectedTypoLayer.rotationY} min={-45} max={45} suffix="°" onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { rotationY: v })} />
                <SliderRow label="Rotation Z" value={selectedTypoLayer.rotationZ} min={-20} max={20} suffix="°" onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { rotationZ: v })} />
                <SliderRow label="Opacity" value={selectedTypoLayer.opacity} min={0} max={1} step={0.02} onChange={(v) => updateTypoLayer(selectedTypoLayer.id, { opacity: v })} />
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
                  <label className="text-[11px] text-slate-400">
                    Start (s)
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={Number(selectedTypoLayer.startSec.toFixed(2))}
                      onChange={(e) => updateTypoLayer(selectedTypoLayer.id, { startSec: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 font-mono tabular-nums text-xs text-slate-100"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Duration (s)
                    <input
                      type="number"
                      step={0.1}
                      min={0.3}
                      value={Number(selectedTypoLayer.durationSec.toFixed(2))}
                      onChange={(e) => updateTypoLayer(selectedTypoLayer.id, { durationSec: Math.max(0.3, Number(e.target.value) || 0.3) })}
                      className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 font-mono tabular-nums text-xs text-slate-100"
                    />
                  </label>
                </div>
              </>
            ) : selectedItem?.track === 'motion_graphics' && vfx.productAnimation ? (
              <>
                <div className="text-[11px] font-medium text-slate-200">Product overlay transform</div>
                <SliderRow
                  label="Position X"
                  value={vfx.productAnimation.posX}
                  min={0.1}
                  max={0.9}
                  step={0.01}
                  onChange={(v) =>
                    onChangePlan((prev) => {
                      const nv = ensureVfx(prev);
                      return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, posX: v } } };
                    })
                  }
                />
                <SliderRow
                  label="Position Y"
                  value={vfx.productAnimation.posY}
                  min={0.1}
                  max={0.9}
                  step={0.01}
                  onChange={(v) =>
                    onChangePlan((prev) => {
                      const nv = ensureVfx(prev);
                      return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, posY: v } } };
                    })
                  }
                />
                <SliderRow
                  label="Rotation Y"
                  value={vfx.productAnimation.rotationYDeg}
                  min={-35}
                  max={35}
                  suffix="°"
                  onChange={(v) =>
                    onChangePlan((prev) => {
                      const nv = ensureVfx(prev);
                      return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, rotationYDeg: v } } };
                    })
                  }
                />
              </>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">
                Select a 3D typography layer or product card on the timeline to adjust position, scale, rotation, and opacity.
              </p>
            )}
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <div className="text-[11px] font-medium text-slate-200">Mastering</div>
              {[
                { label: 'Denoise voice', key: 'denoise' as const, checked: plan.audio.denoise },
                { label: 'Loudness normalize', key: 'normalizeLoudness' as const, checked: plan.audio.normalizeLoudness },
                { label: 'Duck BGM under speech', key: 'duckBgmUnderSpeech' as const, checked: plan.audio.duckBgmUnderSpeech },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) =>
                      onChangePlan((prev) => ({
                        ...prev,
                        audio: { ...prev.audio, [opt.key]: e.target.checked },
                      }))
                    }
                    className="accent-cyan-400"
                  />
                </label>
              ))}
              <SliderRow
                label="Target loudness"
                value={plan.audio.targetLufs}
                min={-24}
                max={-8}
                step={0.5}
                suffix=" LUFS"
                onChange={(v) =>
                  onChangePlan((prev) => ({ ...prev, audio: { ...prev.audio, targetLufs: v } }))
                }
              />
            </div>

            <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Background music</span>
                <button
                  type="button"
                  disabled={uploadingBgm}
                  onClick={() => bgmInputRef.current?.click()}
                  className="h-7 px-2 inline-flex items-center gap-1 rounded border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-[10px] text-slate-100"
                >
                  <Upload className="h-3 w-3" /> Upload
                </button>
                <input
                  ref={bgmInputRef}
                  type="file"
                  accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setUploadingBgm(true);
                      void onUploadBgm(f).finally(() => setUploadingBgm(false));
                    }
                    e.target.value = '';
                  }}
                />
              </div>
              <select
                value={plan.audio.bgmAssetId || ''}
                onChange={(e) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    audio: { ...prev.audio, bgmAssetId: e.target.value || null },
                  }))
                }
                className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100"
              >
                <option value="">No background music</option>
                {bgmAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.originalFilename}</option>
                ))}
              </select>
              <SliderRow
                label="BGM volume"
                value={Math.round(plan.audio.bgmVolume * 100)}
                min={0}
                max={100}
                suffix="%"
                onChange={(v) =>
                  onChangePlan((prev) => ({ ...prev, audio: { ...prev.audio, bgmVolume: v / 100 } }))
                }
              />
            </div>

            <div className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Quick SFX cues</span>
                <span className="text-[10px] font-mono tabular-nums text-slate-500">
                  @{currentTimeSec.toFixed(1)}s
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SFX_CATALOG.slice(0, 6).map((s) => (
                  <button
                    key={s.kind}
                    type="button"
                    onClick={() => {
                      playProceduralSfxPreview(s.kind, s.defaultVolume);
                      onChangePlan((prev) => {
                        const nv = ensureVfx(prev);
                        return {
                          ...prev,
                          vfx: {
                            ...nv,
                            sfxSyncEnabled: true,
                            sfxEvents: [
                              ...nv.sfxEvents,
                              {
                                id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                kind: s.kind,
                                trigger: 'typography_entrance',
                                timeSec: Number(currentTimeSec.toFixed(2)),
                                volume: s.defaultVolume,
                                source: 'procedural_synth',
                                label: s.label,
                              },
                            ],
                          },
                        };
                      });
                    }}
                    className="h-8 px-2 rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-[11px] text-slate-200 truncate text-left transition-colors"
                  >
                    + {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
