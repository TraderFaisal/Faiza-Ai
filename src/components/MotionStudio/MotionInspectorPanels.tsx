import React, { useState } from 'react';
import {
  Languages,
  Layers,
  Loader2,
  Music,
  Plus,
  ScanEye,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  MotionCaptionSegment,
  MotionCaptionStyle,
  MotionGraphicItem,
  MotionProject,
  MotionSfxId,
  MotionTemplateCategory,
  MotionTransitionType,
} from '../../types/motionStudio.ts';
import {
  MOTION_ANIMATION_OPTIONS,
  MOTION_CAPTION_TEMPLATES,
  MOTION_COLOR_GRADES,
  MOTION_FONTS,
  MOTION_GRAPHIC_PRESETS,
  MOTION_TEMPLATE_CATEGORIES,
  buildWordTimings,
  createGraphicFromPreset,
} from '../../services/motionStudio/presets.ts';
import { MOTION_SFX_LIBRARY, playMotionSfx } from '../../services/motionStudio/sfxEngine.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';
import type { MotionInspectorTab } from './MotionHomeScreen.tsx';
import type { TimelineSelection } from './MotionTimeline.tsx';

interface MotionInspectorPanelsProps {
  activeTab: MotionInspectorTab;
  onTabChange: (tab: MotionInspectorTab) => void;
  project: MotionProject;
  currentTimeSec: number;
  selected: TimelineSelection | null;
  hasVideoFile: boolean;
  aiCaptionBusy: boolean;
  aiCaptionStatus: string;
  aiCaptionPct: number;
  aiCaptionError?: string | null;
  onClearCaptionError?: () => void;
  translating: boolean;
  detectingSilence: boolean;
  detectingScenes: boolean;
  onUpdateProject: (updater: (prev: MotionProject) => MotionProject, recordHistory?: boolean) => void;
  onSelect: (sel: TimelineSelection | null) => void;
  onSeek: (timeSec: number) => void;
  onRunAutoCaptions: (language: string, removeFillers: boolean) => void;
  onTranslateCaptions: (targetLanguage: string) => void;
  onDetectSilence: () => void;
  onDetectScenes: () => void;
  onUploadBgm: () => void;
  onClearBgm: () => void;
  hideTabsOnMobile?: boolean;
}

const CAPTION_LANGUAGES = [
  { code: 'auto', label: 'Auto Detect' },
  { code: 'bn', label: 'Bangla (বাংলা)' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'ar', label: 'Arabic (العربية)' },
];

export const MotionInspectorPanels: React.FC<MotionInspectorPanelsProps> = ({
  activeTab,
  onTabChange,
  project,
  currentTimeSec,
  selected,
  hasVideoFile,
  aiCaptionBusy,
  aiCaptionStatus,
  aiCaptionPct,
  aiCaptionError,
  onClearCaptionError,
  translating,
  detectingSilence,
  detectingScenes,
  onUpdateProject,
  onSelect,
  onSeek,
  onRunAutoCaptions,
  onTranslateCaptions,
  onDetectSilence,
  onDetectScenes,
  onUploadBgm,
  onClearBgm,
  hideTabsOnMobile = false,
}) => {
  const [templateCat, setTemplateCat] = useState<MotionTemplateCategory | 'all'>('all');
  const [removeFillers, setRemoveFillers] = useState(false);
  const [translateTarget, setTranslateTarget] = useState('en');

  const updateStyle = (patch: Partial<MotionCaptionStyle>) => {
    onUpdateProject(
      (prev) => ({ ...prev, captionStyle: { ...prev.captionStyle, ...patch } }),
      false
    );
  };

  const addCaptionAtPlayhead = () => {
    const startSec = Number(Math.max(0, Math.min(project.durationSec - 1, currentTimeSec)).toFixed(2));
    const endSec = Number(Math.min(project.durationSec, startSec + 2.5).toFixed(2));
    const text = 'New viral caption';
    const item: MotionCaptionSegment = {
      id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      startSec,
      endSec,
      text,
      words: buildWordTimings(text, startSec, endSec),
    };
    onUpdateProject((prev) => ({
      ...prev,
      captions: [...prev.captions, item].sort((a, b) => a.startSec - b.startSec),
    }));
    onSelect({ kind: 'caption', id: item.id });
  };

  const addSfxAtPlayhead = (sfxId: MotionSfxId, label: string, durationSec: number) => {
    playMotionSfx(sfxId, 0.7);
    onUpdateProject((prev) => ({
      ...prev,
      audioClips: [
        ...prev.audioClips,
        {
          id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          kind: 'sfx',
          sfxId,
          label,
          startSec: Number(currentTimeSec.toFixed(2)),
          endSec: Number(Math.min(prev.durationSec, currentTimeSec + durationSec).toFixed(2)),
          volume: 0.75,
        },
      ],
    }));
  };

  const selectedGraphic: MotionGraphicItem | null =
    selected?.kind === 'graphic'
      ? project.graphics.find((g) => g.id === selected.id) || null
      : null;

  const filteredTemplates =
    templateCat === 'all'
      ? MOTION_CAPTION_TEMPLATES
      : MOTION_CAPTION_TEMPLATES.filter((t) => t.category === templateCat);

  const tabs: Array<{ id: MotionInspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'captions', label: 'Captions', icon: <Subtitles className="w-3.5 h-3.5" /> },
    { id: 'templates', label: 'Style', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'graphics', label: 'Graphics', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'effects', label: 'Effects', icon: <Wand2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <aside className="flex-1 lg:flex-none w-full lg:w-[340px] xl:w-[372px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#090D14] flex flex-col min-h-0 overflow-hidden">
      {/* Tab Bar */}
      <div
        className={`${
          hideTabsOnMobile ? 'hidden lg:grid' : 'grid'
        } grid-cols-4 border-b border-white/10 bg-[#070A10] shrink-0`}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`flex items-center justify-center gap-1.5 py-3 min-h-[44px] text-[11px] font-semibold transition border-b-2 cursor-pointer ${
              activeTab === tab.id
                ? 'border-emerald-400 text-emerald-300 bg-emerald-400/[0.06]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3.5 sm:p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 text-white">
        {activeTab === 'captions' && (
          <>
            {/* AI Auto Caption Box */}
            <div className="rounded-2xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/[0.09] to-cyan-500/[0.04] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                  AI Auto Captions
                </h3>
                <span className="text-[10px] text-slate-400">via Voice Studio</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={project.language}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({ ...prev, language: e.target.value }), false)
                  }
                  className="rounded-xl border border-white/10 bg-[#05070B] px-2.5 py-2 text-xs text-white focus:border-emerald-400 outline-none"
                >
                  {CAPTION_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#05070B] p-0.5 text-[11px] font-semibold">
                  {(['word', 'sentence'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateProject((prev) => ({ ...prev, captionMode: m }), false)}
                      className={`rounded-lg capitalize cursor-pointer ${
                        project.captionMode === m
                          ? 'bg-emerald-400/20 text-emerald-200'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeFillers}
                  onChange={(e) => setRemoveFillers(e.target.checked)}
                  className="accent-emerald-400 rounded"
                />
                Remove filler words (um, uh)
              </label>

              <button
                type="button"
                disabled={aiCaptionBusy || !hasVideoFile}
                onClick={() => onRunAutoCaptions(project.language, removeFillers)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00F5A0] to-[#00D9FF] px-3 py-2.5 min-h-[42px] text-xs font-bold text-[#05070B] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {aiCaptionBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {aiCaptionBusy ? `Generating… ${aiCaptionPct}%` : 'Generate AI Captions'}
              </button>

              {!hasVideoFile && (
                <p className="text-[11px] text-amber-300/85">
                  Import a video first to run automatic speech-to-text captions.
                </p>
              )}
              {aiCaptionBusy && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-emerald-200">{aiCaptionStatus}</p>
                  <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-200"
                      style={{ width: `${aiCaptionPct}%` }}
                    />
                  </div>
                </div>
              )}
              {aiCaptionError && !aiCaptionBusy && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/12 p-2.5 text-[11px] text-rose-200 flex items-start justify-between gap-2 leading-snug"
                >
                  <span className="break-words">{aiCaptionError}</span>
                  {onClearCaptionError && (
                    <button
                      type="button"
                      onClick={onClearCaptionError}
                      className="text-rose-300 hover:text-white underline shrink-0 text-[10px]"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              )}

              {project.voiceStudioProjectId && project.captions.length > 0 && (
                <div className="pt-2 border-t border-white/10 flex items-center gap-2">
                  <Languages className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <select
                    value={translateTarget}
                    onChange={(e) => setTranslateTarget(e.target.value)}
                    className="flex-1 rounded-lg border border-white/10 bg-[#05070B] px-2 py-1.5 text-[11px] text-white outline-none"
                  >
                    <option value="en">Translate → English</option>
                    <option value="bn">Translate → Bangla</option>
                    <option value="hi">Translate → Hindi</option>
                    <option value="ur">Translate → Urdu</option>
                    <option value="ar">Translate → Arabic</option>
                  </select>
                  <button
                    type="button"
                    disabled={translating}
                    onClick={() => onTranslateCaptions(translateTarget)}
                    className="rounded-lg bg-cyan-400/20 border border-cyan-400/30 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-400/30 disabled:opacity-40 cursor-pointer"
                  >
                    {translating ? '…' : 'Apply'}
                  </button>
                </div>
              )}
            </div>

            {/* Caption List */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 font-mono tabular-nums">
                {project.captions.length} Caption Segments
              </span>
              <button
                type="button"
                onClick={addCaptionAtPlayhead}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/10 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add Caption
              </button>
            </div>

            {project.captions.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No captions yet. Generate AI captions or click “Add Caption”.
              </p>
            ) : (
              <div className="space-y-2">
                {project.captions.map((cap) => {
                  const isSel = selected?.kind === 'caption' && selected.id === cap.id;
                  return (
                    <div
                      key={cap.id}
                      onClick={() => {
                        onSelect({ kind: 'caption', id: cap.id });
                        onSeek(cap.startSec);
                      }}
                      className={`rounded-xl border p-2.5 space-y-2 transition cursor-pointer ${
                        isSel
                          ? 'border-emerald-400/60 bg-emerald-400/[0.07]'
                          : 'border-white/10 bg-[#05070B]/70 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-400">
                        <span className="text-emerald-300">
                          {formatClock(cap.startSec)} → {formatClock(cap.endSec)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {cap.speaker && <span className="text-cyan-300">{cap.speaker}</span>}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateProject((prev) => ({
                                ...prev,
                                captions: prev.captions.filter((c) => c.id !== cap.id),
                              }));
                            }}
                            className="p-1 rounded hover:bg-rose-500/15 text-slate-500 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <textarea
                        value={cap.text}
                        rows={2}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const text = e.target.value;
                          onUpdateProject(
                            (prev) => ({
                              ...prev,
                              captions: prev.captions.map((c) =>
                                c.id === cap.id
                                  ? { ...c, text, words: buildWordTimings(text, c.startSec, c.endSec) }
                                  : c
                              ),
                            }),
                            false
                          );
                        }}
                        className="w-full rounded-lg bg-white/[0.04] border border-white/10 px-2 py-1.5 text-xs text-white focus:border-emerald-400 outline-none resize-none"
                      />
                      <div className="grid grid-cols-2 gap-2 text-[10px]" onClick={(e) => e.stopPropagation()}>
                        <label className="flex items-center justify-between gap-1 text-slate-400">
                          <span>Start</span>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            max={cap.endSec - 0.25}
                            value={cap.startSec}
                            onChange={(e) => {
                              const ns = Math.max(0, Number(e.target.value) || 0);
                              onUpdateProject(
                                (prev) => ({
                                  ...prev,
                                  captions: prev.captions.map((c) =>
                                    c.id === cap.id
                                      ? { ...c, startSec: ns, words: buildWordTimings(c.text, ns, c.endSec) }
                                      : c
                                  ),
                                }),
                                false
                              );
                            }}
                            className="w-20 sm:w-16 rounded bg-black/50 border border-white/10 px-1.5 py-1 sm:py-0.5 text-white font-mono tabular-nums"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-1 text-slate-400">
                          <span>End</span>
                          <input
                            type="number"
                            step={0.1}
                            min={cap.startSec + 0.25}
                            max={project.durationSec}
                            value={cap.endSec}
                            onChange={(e) => {
                              const ne = Math.min(project.durationSec, Math.max(cap.startSec + 0.25, Number(e.target.value) || cap.endSec));
                              onUpdateProject(
                                (prev) => ({
                                  ...prev,
                                  captions: prev.captions.map((c) =>
                                    c.id === cap.id
                                      ? { ...c, endSec: ne, words: buildWordTimings(c.text, c.startSec, ne) }
                                      : c
                                  ),
                                }),
                                false
                              );
                            }}
                            className="w-20 sm:w-16 rounded bg-black/50 border border-white/10 px-1.5 py-1 sm:py-0.5 text-white font-mono tabular-nums"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'templates' && (
          <>
            {/* Category Filter */}
            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Caption Templates (16)
              </h3>
              <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto overscroll-x-contain pb-1 sm:pb-0 gap-1.5">
                {MOTION_TEMPLATE_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setTemplateCat(c.id)}
                    className={`px-2.5 py-1.5 sm:py-1 shrink-0 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                      templateCat === c.id
                        ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/40'
                        : 'bg-white/[0.04] text-slate-400 border border-white/5 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Template Grid */}
            <div className="grid grid-cols-2 gap-2">
              {filteredTemplates.map((tpl) => {
                const active = project.activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        activeTemplateId: tpl.id,
                        captionStyle: { ...tpl.style },
                      }))
                    }
                    className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                      active ? 'border-emerald-400 ring-1 ring-emerald-400/40' : 'border-white/10 hover:border-white/25'
                    }`}
                    style={{ background: tpl.previewBg }}
                  >
                    <div
                      className="text-xs font-extrabold truncate mb-1"
                      style={{
                        color: tpl.style.highlightColor,
                        fontFamily: `"${tpl.style.fontFamily}", "Noto Sans Bengali", sans-serif`,
                      }}
                    >
                      {tpl.sampleText}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{tpl.name}</div>
                  </button>
                );
              })}
            </div>

            {/* 18 Animations */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                Motion Animation (18)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MOTION_ANIMATION_OPTIONS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    title={anim.shortDesc}
                    onClick={() => updateStyle({ animation: anim.id })}
                    className={`px-2 py-2 sm:py-1.5 min-h-[36px] sm:min-h-0 rounded-lg border text-[10px] font-semibold truncate transition cursor-pointer ${
                      project.captionStyle.animation === anim.id
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Typography & Colors */}
            <div className="space-y-3 pt-2 border-t border-white/10 text-xs">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Customize Style
              </h3>

              <select
                value={project.captionStyle.fontFamily}
                onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#05070B] px-3 py-2 text-xs text-white outline-none"
              >
                {MOTION_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Text</span>
                  <input
                    type="color"
                    value={project.captionStyle.color}
                    onChange={(e) => updateStyle({ color: e.target.value })}
                    className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Highlight</span>
                  <input
                    type="color"
                    value={project.captionStyle.highlightColor}
                    onChange={(e) => updateStyle({ highlightColor: e.target.value })}
                    className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Stroke</span>
                  <input
                    type="color"
                    value={project.captionStyle.strokeColor}
                    onChange={(e) => updateStyle({ strokeColor: e.target.value })}
                    className="w-full h-8 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              <SliderRow
                label="Font Size"
                value={project.captionStyle.fontSize}
                min={26}
                max={96}
                unit="px"
                onChange={(v) => updateStyle({ fontSize: v })}
              />
              <SliderRow
                label="Vertical Pos"
                value={project.captionStyle.positionY}
                min={12}
                max={92}
                unit="%"
                onChange={(v) => updateStyle({ positionY: v })}
              />
              <SliderRow
                label="Outline"
                value={project.captionStyle.strokeWidth}
                min={0}
                max={12}
                unit="px"
                onChange={(v) => updateStyle({ strokeWidth: v })}
              />
              <SliderRow
                label="Glow"
                value={project.captionStyle.glowIntensity}
                min={0}
                max={30}
                onChange={(v) => updateStyle({ glowIntensity: v })}
              />
              <SliderRow
                label="BG Opacity"
                value={Math.round(project.captionStyle.backgroundOpacity * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateStyle({ backgroundOpacity: v / 100 })}
              />
              <SliderRow
                label="Words / Line"
                value={project.captionStyle.maxWordsPerLine}
                min={1}
                max={8}
                onChange={(v) => updateStyle({ maxWordsPerLine: v })}
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.captionStyle.uppercase}
                  onChange={(e) => updateStyle({ uppercase: e.target.checked })}
                  className="accent-emerald-400"
                />
                Uppercase caption text
              </label>
            </div>
          </>
        )}

        {activeTab === 'graphics' && (
          <>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-violet-300">
              AI Motion Graphics (14)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {MOTION_GRAPHIC_PRESETS.map((preset) => (
                <button
                  key={preset.type}
                  type="button"
                  onClick={() => {
                    const item = createGraphicFromPreset(preset.type, currentTimeSec, project.durationSec);
                    onUpdateProject((prev) => ({
                      ...prev,
                      graphics: [...prev.graphics, item],
                    }));
                    onSelect({ kind: 'graphic', id: item.id });
                  }}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left hover:border-violet-400/50 hover:bg-violet-500/10 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white truncate">{preset.label}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                  </div>
                </button>
              ))}
            </div>

            {selectedGraphic && (
              <div className="rounded-2xl border border-violet-400/30 bg-violet-500/[0.07] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-200">{selectedGraphic.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject((prev) => ({
                        ...prev,
                        graphics: prev.graphics.filter((g) => g.id !== selectedGraphic.id),
                      }));
                      onSelect(null);
                    }}
                    className="p-1 rounded hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={selectedGraphic.text}
                  placeholder="Headline text"
                  onChange={(e) =>
                    onUpdateProject(
                      (prev) => ({
                        ...prev,
                        graphics: prev.graphics.map((g) =>
                          g.id === selectedGraphic.id ? { ...g, text: e.target.value } : g
                        ),
                      }),
                      false
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#05070B] px-2.5 py-1.5 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={selectedGraphic.subtext || ''}
                  placeholder="Subtitle (optional)"
                  onChange={(e) =>
                    onUpdateProject(
                      (prev) => ({
                        ...prev,
                        graphics: prev.graphics.map((g) =>
                          g.id === selectedGraphic.id ? { ...g, subtext: e.target.value } : g
                        ),
                      }),
                      false
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#05070B] px-2.5 py-1.5 text-xs text-white outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-slate-400 space-y-1">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={selectedGraphic.accentColor}
                      onChange={(e) =>
                        onUpdateProject(
                          (prev) => ({
                            ...prev,
                            graphics: prev.graphics.map((g) =>
                              g.id === selectedGraphic.id ? { ...g, accentColor: e.target.value } : g
                            ),
                          }),
                          false
                        )
                      }
                      className="w-full h-7 rounded bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400 space-y-1">
                    <span>Animation</span>
                    <select
                      value={selectedGraphic.animation}
                      onChange={(e) =>
                        onUpdateProject(
                          (prev) => ({
                            ...prev,
                            graphics: prev.graphics.map((g) =>
                              g.id === selectedGraphic.id
                                ? { ...g, animation: e.target.value as MotionGraphicItem['animation'] }
                                : g
                            ),
                          }),
                          false
                        )
                      }
                      className="w-full h-7 rounded bg-[#05070B] border border-white/10 px-1.5 text-xs text-white"
                    >
                      <option value="slide">Slide</option>
                      <option value="pop">Pop</option>
                      <option value="fade">Fade</option>
                      <option value="zoom">Zoom</option>
                      <option value="pulse">Pulse</option>
                    </select>
                  </label>
                </div>
                <SliderRow
                  label="Position X"
                  value={Math.round(selectedGraphic.x)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) =>
                    onUpdateProject(
                      (prev) => ({
                        ...prev,
                        graphics: prev.graphics.map((g) =>
                          g.id === selectedGraphic.id ? { ...g, x: v } : g
                        ),
                      }),
                      false
                    )
                  }
                />
                <SliderRow
                  label="Position Y"
                  value={Math.round(selectedGraphic.y)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) =>
                    onUpdateProject(
                      (prev) => ({
                        ...prev,
                        graphics: prev.graphics.map((g) =>
                          g.id === selectedGraphic.id ? { ...g, y: v } : g
                        ),
                      }),
                      false
                    )
                  }
                />
                <SliderRow
                  label="Scale"
                  value={Math.round(selectedGraphic.scale * 100)}
                  min={40}
                  max={200}
                  unit="%"
                  onChange={(v) =>
                    onUpdateProject(
                      (prev) => ({
                        ...prev,
                        graphics: prev.graphics.map((g) =>
                          g.id === selectedGraphic.id ? { ...g, scale: v / 100 } : g
                        ),
                      }),
                      false
                    )
                  }
                />
              </div>
            )}
          </>
        )}

        {activeTab === 'effects' && (
          <>
            {/* Color Grading */}
            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                Color Grading (8)
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {MOTION_COLOR_GRADES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        effects: { ...prev.effects, colorGrade: g.id },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold text-left transition cursor-pointer ${
                      project.effects.colorGrade === g.id
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <SliderRow
                label="Brightness"
                value={project.effects.brightness}
                min={50}
                max={150}
                unit="%"
                onChange={(v) =>
                  onUpdateProject((p) => ({ ...p, effects: { ...p.effects, brightness: v } }), false)
                }
              />
              <SliderRow
                label="Contrast"
                value={project.effects.contrast}
                min={50}
                max={150}
                unit="%"
                onChange={(v) =>
                  onUpdateProject((p) => ({ ...p, effects: { ...p.effects, contrast: v } }), false)
                }
              />
              <SliderRow
                label="Saturation"
                value={project.effects.saturation}
                min={0}
                max={200}
                unit="%"
                onChange={(v) =>
                  onUpdateProject((p) => ({ ...p, effects: { ...p.effects, saturation: v } }), false)
                }
              />
              <SliderRow
                label="Vignette"
                value={Math.round(project.effects.vignette * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  onUpdateProject((p) => ({ ...p, effects: { ...p.effects, vignette: v / 100 } }), false)
                }
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      effects: {
                        ...p.effects,
                        smartCropFit: p.effects.smartCropFit === 'cover' ? 'contain' : 'cover',
                      },
                    }))
                  }
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  Fit: {project.effects.smartCropFit === 'cover' ? 'Smart Crop' : 'Contain'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      effects: { ...p.effects, backgroundBlur: !p.effects.backgroundBlur },
                    }))
                  }
                  className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold cursor-pointer ${
                    project.effects.backgroundBlur
                      ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-400'
                  }`}
                >
                  BG Blur: {project.effects.backgroundBlur ? 'ON' : 'OFF'}
                </button>
              </div>
              <select
                value={project.effects.transition}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    effects: { ...p.effects, transition: e.target.value as MotionTransitionType },
                  }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#05070B] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="none">Transition: None</option>
                <option value="fade">Transition: Fade In/Out</option>
                <option value="zoom">Transition: Dynamic Zoom</option>
                <option value="slide">Transition: Smooth Slide</option>
                <option value="flash">Transition: White Flash</option>
              </select>
            </div>

            {/* AI Smart Detection */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                Smart Cut &amp; Detection
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!hasVideoFile || detectingSilence}
                  onClick={onDetectSilence}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-2.5 py-2 text-[11px] font-semibold text-rose-200 disabled:opacity-40 cursor-pointer"
                >
                  {detectingSilence ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
                  Detect Silence
                </button>
                <button
                  type="button"
                  disabled={!hasVideoFile || detectingScenes}
                  onClick={onDetectScenes}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-2 text-[11px] font-semibold text-cyan-200 disabled:opacity-40 cursor-pointer"
                >
                  {detectingScenes ? <Loader2 className="w-3 h-3 animate-spin" /> : <ScanEye className="w-3 h-3" />}
                  Detect Scenes
                </button>
              </div>
              {project.silenceRanges.length > 0 && (
                <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#05070B] px-3 py-2 text-xs text-slate-200 cursor-pointer">
                  <span>Auto-skip {project.silenceRanges.length} silent gaps</span>
                  <input
                    type="checkbox"
                    checked={project.skipSilence}
                    onChange={(e) =>
                      onUpdateProject((p) => ({ ...p, skipSilence: e.target.checked }), false)
                    }
                    className="accent-emerald-400"
                  />
                </label>
              )}
              {project.sceneMarkers.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {project.sceneMarkers.map((m, i) => (
                    <button
                      key={`${m.timeSec}_${i}`}
                      type="button"
                      onClick={() => onSeek(m.timeSec)}
                      className="rounded-lg bg-cyan-500/15 border border-cyan-400/30 px-2 py-1 text-[10px] font-mono tabular-nums text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      {m.label} {formatClock(m.timeSec)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Audio Mixer & SFX */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                  Audio &amp; Local SFX
                </h3>
                <button
                  type="button"
                  onClick={project.bgmName ? onClearBgm : onUploadBgm}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-200 cursor-pointer"
                >
                  <Music className="w-3 h-3" />
                  {project.bgmName ? 'Remove BGM' : 'Add BGM'}
                </button>
              </div>
              <SliderRow
                label="Video Vol"
                value={Math.round(project.videoVolume * 100)}
                min={0}
                max={150}
                unit="%"
                onChange={(v) => onUpdateProject((p) => ({ ...p, videoVolume: v / 100 }), false)}
              />
              <SliderRow
                label="BGM Vol"
                value={Math.round(project.bgmVolume * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => onUpdateProject((p) => ({ ...p, bgmVolume: v / 100 }), false)}
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MOTION_SFX_LIBRARY.map((sfx) => (
                  <button
                    key={sfx.id}
                    type="button"
                    title={sfx.desc}
                    onClick={() => addSfxAtPlayhead(sfx.id, sfx.label, sfx.durationSec)}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-2 sm:py-1.5 min-h-[36px] sm:min-h-0 text-[10px] font-semibold text-amber-100 hover:border-amber-300/40 hover:bg-amber-500/10 transition cursor-pointer truncate"
                  >
                    + {sfx.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, value, min, max, unit = '', onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono tabular-nums text-slate-200">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-emerald-400"
    />
  </div>
);
