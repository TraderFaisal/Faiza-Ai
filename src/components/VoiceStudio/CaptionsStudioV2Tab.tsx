import React, { useMemo, useState } from 'react';
import { Film, Info, Save, Subtitles } from 'lucide-react';
import {
  CAPTION_FONT_OPTIONS,
  CAPTION_TEMPLATES,
  type VoiceStudioAspectRatio,
  type VoiceStudioCaptionAnimation,
  type VoiceStudioCaptionPosition,
  type VoiceStudioCaptionStyle,
  type VoiceStudioSegment,
  type VoiceStudioSpeaker,
  type VoiceStudioTranslation,
  type VoiceStudioVideoQuality,
  type VoiceStudioVideoResolution,
} from '../../types/voiceStudio.ts';

interface CaptionsStudioV2TabProps {
  style: VoiceStudioCaptionStyle;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  translations: VoiceStudioTranslation[];
  currentTimeSec: number;
  hasMedia: boolean;
  hasVideo: boolean;
  thumbnailDataUrl?: string | null;
  saving: boolean;
  exportingBurn: boolean;
  exportingSoft: boolean;
  onChangeStyle: (next: VoiceStudioCaptionStyle) => void;
  onSaveStyle: () => Promise<void>;
  onBurnVideoExport: () => Promise<void>;
  onSoftSubExport: () => Promise<void>;
}

const ANIMATION_OPTIONS: Array<{ id: VoiceStudioCaptionAnimation; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'karaoke_pop', label: 'Karaoke Pop' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'glow_pulse', label: 'Glow Pulse' },
];

const ASPECT_OPTIONS: Array<{ id: VoiceStudioAspectRatio; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: '9:16', label: '9:16 Vertical' },
  { id: '16:9', label: '16:9 Wide' },
  { id: '1:1', label: '1:1 Square' },
];

const RESOLUTION_OPTIONS: VoiceStudioVideoResolution[] = ['480p', '720p', '1080p'];
const QUALITY_OPTIONS: Array<{ id: VoiceStudioVideoQuality; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'high', label: 'High Quality' },
];
const WEIGHT_OPTIONS: Array<VoiceStudioCaptionStyle['fontWeight']> = [
  '400',
  '500',
  '600',
  '700',
  '800',
];

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '00', 16);
  const g = parseInt(clean.slice(2, 4) || '00', 16);
  const b = parseInt(clean.slice(4, 6) || '00', 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacity))})`;
}

export const CaptionsStudioV2Tab: React.FC<CaptionsStudioV2TabProps> = ({
  style,
  segments,
  speakers,
  translations,
  currentTimeSec,
  hasMedia,
  hasVideo,
  thumbnailDataUrl,
  saving,
  exportingBurn,
  exportingSoft,
  onChangeStyle,
  onSaveStyle,
  onBurnVideoExport,
  onSoftSubExport,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set(CAPTION_TEMPLATES.map((t) => t.category));
    return ['All', ...Array.from(set)];
  }, []);

  const visibleTemplates = useMemo(() => {
    if (categoryFilter === 'All') return CAPTION_TEMPLATES;
    return CAPTION_TEMPLATES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  const activeTranslation = style.useTranslation ? translations[0] || null : null;
  const activeSegment =
    segments.find((s) => currentTimeSec >= s.startSec && currentTimeSec <= s.endSec) ||
    segments[0] ||
    null;

  const activeText = activeSegment
    ? activeTranslation?.segments.find((t) => t.segmentId === activeSegment.id)?.text ||
      activeSegment.text
    : 'Caption preview updates live as you adjust templates, fonts & karaoke timing.';

  const speakerName = activeSegment
    ? speakers.find((sp) => sp.labelKey === activeSegment.speakerKey)?.displayName ||
      activeSegment.speakerKey
    : 'Speaker 1';

  const hasAnyRealWordTimings = useMemo(
    () => segments.some((s) => Array.isArray(s.words) && s.words.length > 0),
    [segments]
  );

  // Use genuine engine word timings when present; otherwise clearly indicate segment-level preview
  const words = activeText.split(/\s+/).filter(Boolean).slice(0, Math.max(2, style.maxWordsPerLine || 8));
  const activeWordIndex = useMemo(() => {
    if (!activeSegment || !style.highlightActiveWord || words.length === 0) return -1;
    if (!activeTranslation && activeSegment.words && activeSegment.words.length > 0) {
      const idx = activeSegment.words.findIndex(
        (w) => currentTimeSec >= w.startSec && currentTimeSec <= w.endSec
      );
      if (idx >= 0) return Math.min(words.length - 1, idx);
    }
    const segDur = Math.max(0.25, activeSegment.endSec - activeSegment.startSec);
    const ratio = Math.max(0, Math.min(0.999, (currentTimeSec - activeSegment.startSec) / segDur));
    return Math.floor(ratio * words.length);
  }, [activeSegment, activeTranslation, currentTimeSec, style.highlightActiveWord, words.length]);

  const aspectClass =
    style.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-w-[260px]'
      : style.aspectRatio === '1:1'
        ? 'aspect-square max-w-[320px]'
        : 'aspect-video max-w-2xl';

  const posClass =
    style.position === 'top'
      ? 'items-start'
      : style.position === 'center'
        ? 'items-center'
        : 'items-end';

  const safePaddingStyle =
    style.position === 'top'
      ? { paddingTop: `${Math.max(4, Math.min(20, style.safeAreaMarginPct || 9))}%` }
      : style.position === 'bottom'
        ? { paddingBottom: `${Math.max(4, Math.min(20, style.safeAreaMarginPct || 9))}%` }
        : undefined;

  const strokeShadow =
    style.outlineWidth > 0
      ? `0 0 ${style.outlineWidth}px ${style.outlineColor}, 1px 1px 0 ${style.outlineColor}, -1px -1px 0 ${style.outlineColor}, 1px -1px 0 ${style.outlineColor}, -1px 1px 0 ${style.outlineColor}${
          style.shadow ? ', 0 3px 10px rgba(0,0,0,0.85)' : ''
        }`
      : style.shadow
        ? '0 3px 10px rgba(0,0,0,0.85)'
        : 'none';

  const isBusy = exportingBurn || exportingSoft;

  return (
    <div className="space-y-5">
      {/* Action Header + Word-Timing Honesty Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121715] p-3.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-zinc-100">Viral Caption & Karaoke Studio</p>
          <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {hasAnyRealWordTimings
                ? 'Word-level engine timestamps detected — burned MP4 uses exact ASS karaoke timing.'
                : 'No engine word-level timestamps in this transcript. Preview interpolates position; burned MP4 renders clean sentence/line captions without fabricated karaoke timings.'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => void onSaveStyle()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 bg-[#0D1210] text-xs font-medium text-zinc-100 hover:border-emerald-500/60 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            {saving ? 'Saving...' : 'Save Style'}
          </button>
          <button
            type="button"
            onClick={() => void onSoftSubExport()}
            disabled={isBusy || !hasMedia || segments.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 disabled:opacity-40 whitespace-nowrap shrink-0"
            title="Embed toggleable mov_text subtitle track into MP4"
          >
            <Subtitles className="w-3.5 h-3.5" />
            {exportingSoft ? 'Embedding...' : 'Soft-Sub MP4'}
          </button>
          <button
            type="button"
            onClick={() => void onBurnVideoExport()}
            disabled={isBusy || !hasMedia || segments.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Film className="w-3.5 h-3.5" />
            {exportingBurn ? 'Rendering...' : hasVideo ? 'Burn MP4' : 'Render MP4'}
          </button>
        </div>
      </div>

      {/* Live Aspect-Aware Preview Stage */}
      <div className="rounded-xl border border-zinc-800 bg-[#080B0A] p-4 flex flex-col items-center gap-2">
        <div
          className={`relative rounded-xl border border-zinc-800 bg-black overflow-hidden w-full flex justify-center px-3 ${aspectClass} ${posClass}`}
          style={safePaddingStyle}
        >
          {thumbnailDataUrl ? (
            <img
              src={thumbnailDataUrl}
              alt="Video frame preview"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          ) : (
            <div
              className="absolute inset-0 opacity-45"
              style={{
                background:
                  'radial-gradient(circle at 30% 25%, rgba(34,197,94,0.22), transparent 55%), linear-gradient(180deg, #0f1412 0%, #070908 100%)',
              }}
            />
          )}

          {/* Safe-area visual guide */}
          <div
            className="pointer-events-none absolute inset-x-3 border border-dashed border-emerald-400/20"
            style={{
              top: `${Math.max(4, Math.min(20, style.safeAreaMarginPct || 9))}%`,
              bottom: `${Math.max(4, Math.min(20, style.safeAreaMarginPct || 9))}%`,
            }}
          />

          <div
            className={`relative z-10 text-center rounded-md px-3 py-1.5 max-w-[92%] leading-snug transition-all ${
              style.animation === 'fade' ? 'duration-300' : style.animation === 'glow_pulse' ? 'ring-1 ring-emerald-400/30' : ''
            }`}
            style={{
              fontFamily: `'${style.fontFamily}', 'Noto Sans Bengali', sans-serif`,
              fontSize: `${Math.max(12, Math.min(30, style.fontSize * (style.aspectRatio === '9:16' ? 0.56 : 0.72)))}px`,
              fontWeight: Number(style.fontWeight || '700'),
              color: style.textColor,
              backgroundColor: hexToRgba(style.backgroundColor, style.backgroundOpacity),
              textShadow: strokeShadow,
            }}
          >
            {style.showSpeakerLabel && (
              <span className="mr-1.5 font-semibold" style={{ color: style.highlightColor }}>
                {speakerName}:
              </span>
            )}
            {words.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                className="inline-block transition-transform duration-150"
                style={
                  idx === activeWordIndex
                    ? {
                        color: style.highlightColor,
                        transform: style.animation === 'karaoke_pop' ? 'scale(1.08)' : undefined,
                        textShadow:
                          style.animation === 'glow_pulse'
                            ? `0 0 10px ${style.highlightColor}, ${strokeShadow}`
                            : strokeShadow,
                      }
                    : undefined
                }
              >
                {word}
                {idx < words.length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </div>
        </div>
        <p className="text-[11px] font-mono tabular-nums text-zinc-500">
          Output: {style.aspectRatio.toUpperCase()} · {style.videoResolution} · {style.videoQuality} · Safe area {style.safeAreaMarginPct}%
        </p>
      </div>

      {/* 12 Preset Templates with Category Filter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Caption Presets ({CAPTION_TEMPLATES.length})
          </h3>
          <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto max-w-full pb-1 overscroll-x-contain">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-md border text-[11px] whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300 font-medium'
                    : 'border-zinc-800 bg-[#121715] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {visibleTemplates.map((tpl) => {
            const active = style.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  onChangeStyle({
                    ...style,
                    ...tpl.style,
                    templateId: tpl.id,
                  })
                }
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-zinc-800 bg-[#121715] hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-100 truncate">{tpl.name}</p>
                  <span className="text-[10px] font-mono text-emerald-400/80 shrink-0">
                    {tpl.category}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{tpl.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Style & Render Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-xl border border-zinc-800 bg-[#121715] p-4">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Font Family</span>
          <select
            value={style.fontFamily}
            onChange={(e) => onChangeStyle({ ...style, fontFamily: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
          >
            {CAPTION_FONT_OPTIONS.map((font) => (
              <option key={font} value={font} className="bg-zinc-900">
                {font}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="flex justify-between text-zinc-400">
            <span>Font Size</span>
            <span className="font-mono tabular-nums text-zinc-200">{style.fontSize}px</span>
          </span>
          <input
            type="range"
            min={18}
            max={56}
            value={style.fontSize}
            onChange={(e) => onChangeStyle({ ...style, fontSize: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Font Weight</span>
          <div className="grid grid-cols-5 gap-1">
            {WEIGHT_OPTIONS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onChangeStyle({ ...style, fontWeight: w })}
                className={`py-1.5 rounded-md border text-[11px] font-mono ${
                  style.fontWeight === w
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </label>

        <div className="space-y-1 text-xs">
          <span className="text-zinc-400">Position</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['top', 'center', 'bottom'] as VoiceStudioCaptionPosition[]).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => onChangeStyle({ ...style, position: pos })}
                className={`py-1.5 rounded-md border text-xs capitalize ${
                  style.position === pos
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300 font-medium'
                    : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1 text-xs">
          <span className="flex justify-between text-zinc-400">
            <span>Safe-Area Margin</span>
            <span className="font-mono tabular-nums text-zinc-200">{style.safeAreaMarginPct}%</span>
          </span>
          <input
            type="range"
            min={4}
            max={20}
            value={style.safeAreaMarginPct}
            onChange={(e) => onChangeStyle({ ...style, safeAreaMarginPct: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Animation Style</span>
          <select
            value={style.animation}
            onChange={(e) =>
              onChangeStyle({ ...style, animation: e.target.value as VoiceStudioCaptionAnimation })
            }
            className="w-full rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
          >
            {ANIMATION_OPTIONS.map((a) => (
              <option key={a.id} value={a.id} className="bg-zinc-900">
                {a.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="flex justify-between text-zinc-400">
            <span>Max Words / Line</span>
            <span className="font-mono tabular-nums text-zinc-200">{style.maxWordsPerLine}</span>
          </span>
          <input
            type="range"
            min={2}
            max={12}
            value={style.maxWordsPerLine}
            onChange={(e) => onChangeStyle({ ...style, maxWordsPerLine: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="flex justify-between text-zinc-400">
            <span>Max Caption Duration</span>
            <span className="font-mono tabular-nums text-zinc-200">{style.maxCaptionDurationSec}s</span>
          </span>
          <input
            type="range"
            min={1}
            max={10}
            value={style.maxCaptionDurationSec}
            onChange={(e) =>
              onChangeStyle({ ...style, maxCaptionDurationSec: Number(e.target.value) })
            }
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="flex justify-between text-zinc-400">
            <span>Animation Speed</span>
            <span className="font-mono tabular-nums text-zinc-200">{style.animationSpeed.toFixed(1)}x</span>
          </span>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={style.animationSpeed}
            onChange={(e) => onChangeStyle({ ...style, animationSpeed: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Text & Highlight Colors</span>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={style.textColor}
                onChange={(e) => onChangeStyle({ ...style, textColor: e.target.value })}
                className="w-8 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
                aria-label="Caption text color"
              />
              <span className="text-[11px] text-zinc-400">Text</span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={style.highlightColor}
                onChange={(e) => onChangeStyle({ ...style, highlightColor: e.target.value })}
                className="w-8 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
                aria-label="Active word highlight color"
              />
              <span className="text-[11px] text-zinc-400">Active</span>
            </div>
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Background & Opacity</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.backgroundColor}
              onChange={(e) => onChangeStyle({ ...style, backgroundColor: e.target.value })}
              className="w-8 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={style.backgroundOpacity}
              onChange={(e) => onChangeStyle({ ...style, backgroundOpacity: Number(e.target.value) })}
              className="flex-1 accent-emerald-500"
            />
            <span className="font-mono tabular-nums text-zinc-300 w-9 text-right">
              {Math.round(style.backgroundOpacity * 100)}%
            </span>
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Outline & Width</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.outlineColor}
              onChange={(e) => onChangeStyle({ ...style, outlineColor: e.target.value })}
              className="w-8 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
            />
            <input
              type="range"
              min={0}
              max={6}
              value={style.outlineWidth}
              onChange={(e) => onChangeStyle({ ...style, outlineWidth: Number(e.target.value) })}
              className="flex-1 accent-emerald-500"
            />
            <span className="font-mono tabular-nums text-zinc-300 w-8 text-right">
              {style.outlineWidth}px
            </span>
          </div>
        </label>

        {/* Video Render Settings */}
        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Aspect Ratio (Video Render)</span>
          <div className="grid grid-cols-2 gap-1.5">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeStyle({ ...style, aspectRatio: opt.id })}
                className={`py-1.5 rounded-md border text-[11px] ${
                  style.aspectRatio === opt.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300 font-medium'
                    : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Resolution & Quality</span>
          <div className="flex items-center gap-1.5">
            <select
              value={style.videoResolution}
              onChange={(e) =>
                onChangeStyle({ ...style, videoResolution: e.target.value as VoiceStudioVideoResolution })
              }
              className="flex-1 rounded-lg border border-zinc-800 bg-[#0D1210] px-2 py-2 text-xs text-zinc-100"
            >
              {RESOLUTION_OPTIONS.map((r) => (
                <option key={r} value={r} className="bg-zinc-900">
                  {r}
                </option>
              ))}
            </select>
            <select
              value={style.videoQuality}
              onChange={(e) =>
                onChangeStyle({ ...style, videoQuality: e.target.value as VoiceStudioVideoQuality })
              }
              className="flex-1 rounded-lg border border-zinc-800 bg-[#0D1210] px-2 py-2 text-xs text-zinc-100"
            >
              {QUALITY_OPTIONS.map((q) => (
                <option key={q.id} value={q.id} className="bg-zinc-900">
                  {q.label}
                </option>
              ))}
            </select>
          </div>
        </label>

        <div className="space-y-2 text-xs pt-1">
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Highlight Active Word (Karaoke)</span>
            <input
              type="checkbox"
              checked={style.highlightActiveWord}
              onChange={(e) => onChangeStyle({ ...style, highlightActiveWord: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Drop Shadow</span>
            <input
              type="checkbox"
              checked={style.shadow}
              onChange={(e) => onChangeStyle({ ...style, shadow: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Show Speaker Label</span>
            <input
              type="checkbox"
              checked={style.showSpeakerLabel}
              onChange={(e) => onChangeStyle({ ...style, showSpeakerLabel: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Use Translation ({translations.length} ready)</span>
            <input
              type="checkbox"
              disabled={translations.length === 0}
              checked={style.useTranslation && translations.length > 0}
              onChange={(e) => onChangeStyle({ ...style, useTranslation: e.target.checked })}
              className="accent-emerald-500 w-4 h-4 disabled:opacity-40"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
