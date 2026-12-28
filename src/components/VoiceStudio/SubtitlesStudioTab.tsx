import React from 'react';
import { Film, Save } from 'lucide-react';
import {
  CAPTION_FONT_OPTIONS,
  CAPTION_TEMPLATES,
  type VoiceStudioCaptionPosition,
  type VoiceStudioCaptionStyle,
  type VoiceStudioSegment,
  type VoiceStudioSpeaker,
  type VoiceStudioTranslation,
} from '../../types/voiceStudio.ts';

interface SubtitlesStudioTabProps {
  style: VoiceStudioCaptionStyle;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  translations: VoiceStudioTranslation[];
  currentTimeSec: number;
  hasMedia: boolean;
  hasVideo: boolean;
  saving: boolean;
  exportingBurn: boolean;
  onChangeStyle: (next: VoiceStudioCaptionStyle) => void;
  onSaveStyle: () => Promise<void>;
  onBurnVideoExport: () => Promise<void>;
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '00', 16);
  const g = parseInt(clean.slice(2, 4) || '00', 16);
  const b = parseInt(clean.slice(4, 6) || '00', 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacity))})`;
}

export const SubtitlesStudioTab: React.FC<SubtitlesStudioTabProps> = ({
  style,
  segments,
  speakers,
  translations,
  currentTimeSec,
  hasMedia,
  hasVideo,
  saving,
  exportingBurn,
  onChangeStyle,
  onSaveStyle,
  onBurnVideoExport,
}) => {
  const activeTranslation = style.useTranslation ? translations[0] || null : null;
  const activeSegment =
    segments.find((s) => currentTimeSec >= s.startSec && currentTimeSec <= s.endSec) ||
    segments[0] ||
    null;

  const activeText = activeSegment
    ? activeTranslation?.segments.find((t) => t.segmentId === activeSegment.id)?.text ||
      activeSegment.text
    : 'Caption preview appears here after transcription.';

  const speakerName = activeSegment
    ? speakers.find((sp) => sp.labelKey === activeSegment.speakerKey)?.displayName ||
      activeSegment.speakerKey
    : 'Speaker 1';

  const words = activeText.split(/\s+/).filter(Boolean);
  const activeWordIndex =
    activeSegment && style.highlightActiveWord && words.length > 0
      ? Math.min(
          words.length - 1,
          Math.max(
            0,
            Math.floor(
              ((currentTimeSec - activeSegment.startSec) /
                Math.max(0.25, activeSegment.endSec - activeSegment.startSec)) *
                words.length
            )
          )
        )
      : -1;

  const posClass =
    style.position === 'top'
      ? 'items-start pt-5'
      : style.position === 'center'
        ? 'items-center'
        : 'items-end pb-6';

  const strokeShadow =
    style.outlineWidth > 0
      ? `0 0 ${style.outlineWidth}px ${style.outlineColor}, 1px 1px 0 ${style.outlineColor}, -1px -1px 0 ${style.outlineColor}, 1px -1px 0 ${style.outlineColor}, -1px 1px 0 ${style.outlineColor}${
          style.shadow ? ', 0 3px 10px rgba(0,0,0,0.85)' : ''
        }`
      : style.shadow
        ? '0 3px 10px rgba(0,0,0,0.85)'
        : 'none';

  return (
    <div className="space-y-5">
      {/* Live Caption Preview Stage */}
      <div
        className={`relative rounded-xl border border-zinc-800 bg-[#080B0A] overflow-hidden aspect-video max-h-[300px] w-full flex justify-center px-4 ${posClass}`}
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(circle at 30% 20%, rgba(34,197,94,0.18), transparent 55%), linear-gradient(180deg, #0f1412 0%, #070908 100%)',
          }}
        />
        <div
          className="relative z-10 text-center rounded-md px-3.5 py-1.5 max-w-[92%] leading-snug"
          style={{
            fontFamily: `'${style.fontFamily}', 'Noto Sans Bengali', sans-serif`,
            fontSize: `${Math.max(14, Math.min(34, style.fontSize * 0.72))}px`,
            color: style.textColor,
            backgroundColor: hexToRgba(style.backgroundColor, style.backgroundOpacity),
            textShadow: strokeShadow,
          }}
        >
          {style.showSpeakerLabel && (
            <span
              className="font-semibold mr-1.5"
              style={{ color: style.highlightColor }}
            >
              {speakerName}:
            </span>
          )}
          {words.map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              style={
                idx === activeWordIndex
                  ? {
                      color: style.highlightColor,
                      fontWeight: 700,
                    }
                  : undefined
              }
            >
              {word}
              {idx < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Caption Templates */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Caption Templates
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveStyle}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 bg-[#121715] text-xs font-medium text-zinc-100 hover:border-emerald-500/60 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              {saving ? 'Saving...' : 'Save Style'}
            </button>
            <button
              type="button"
              onClick={onBurnVideoExport}
              disabled={exportingBurn || !hasMedia || segments.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap shrink-0"
              title={hasVideo ? 'Burn styled captions directly onto uploaded video' : 'Render captioned MP4 from audio'}
            >
              <Film className="w-3.5 h-3.5" />
              {exportingBurn ? 'Rendering MP4...' : hasVideo ? 'Burn Video' : 'Render MP4'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {CAPTION_TEMPLATES.map((tpl) => {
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
                <p className="text-xs font-semibold text-zinc-100 truncate">{tpl.name}</p>
                <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{tpl.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Style Controls */}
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
            max={54}
            value={style.fontSize}
            onChange={(e) => onChangeStyle({ ...style, fontSize: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </label>

        <div className="space-y-1 text-xs">
          <span className="text-zinc-400">Subtitle Position</span>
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
          <span className="text-zinc-400">Text Color</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.textColor}
              onChange={(e) => onChangeStyle({ ...style, textColor: e.target.value })}
              className="w-9 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
            />
            <span className="font-mono text-zinc-300">{style.textColor}</span>
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Background Color & Opacity</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.backgroundColor}
              onChange={(e) => onChangeStyle({ ...style, backgroundColor: e.target.value })}
              className="w-9 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={style.backgroundOpacity}
              onChange={(e) =>
                onChangeStyle({ ...style, backgroundOpacity: Number(e.target.value) })
              }
              className="flex-1 accent-emerald-500"
            />
            <span className="font-mono tabular-nums text-zinc-300 w-9 text-right">
              {Math.round(style.backgroundOpacity * 100)}%
            </span>
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Outline Color & Width</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.outlineColor}
              onChange={(e) => onChangeStyle({ ...style, outlineColor: e.target.value })}
              className="w-9 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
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

        <label className="flex items-center justify-between gap-2 text-xs text-zinc-300 cursor-pointer">
          <span>Highlight Active Word</span>
          <input
            type="checkbox"
            checked={style.highlightActiveWord}
            onChange={(e) =>
              onChangeStyle({ ...style, highlightActiveWord: e.target.checked })
            }
            className="accent-emerald-500 w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-xs text-zinc-300 cursor-pointer">
          <span>Drop Shadow</span>
          <input
            type="checkbox"
            checked={style.shadow}
            onChange={(e) => onChangeStyle({ ...style, shadow: e.target.checked })}
            className="accent-emerald-500 w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-xs text-zinc-300 cursor-pointer">
          <span>Show Speaker Label</span>
          <input
            type="checkbox"
            checked={style.showSpeakerLabel}
            onChange={(e) => onChangeStyle({ ...style, showSpeakerLabel: e.target.checked })}
            className="accent-emerald-500 w-4 h-4"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-400">Highlight Color</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={style.highlightColor}
              onChange={(e) => onChangeStyle({ ...style, highlightColor: e.target.value })}
              className="w-9 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
            />
            <span className="font-mono text-zinc-300">{style.highlightColor}</span>
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 text-xs text-zinc-300 cursor-pointer sm:col-span-2">
          <span>Use translated captions when available ({translations.length} ready)</span>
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
  );
};
