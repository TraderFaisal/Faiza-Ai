import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Eye,
  EyeOff,
  Film,
  Lock,
  Magnet,
  Maximize,
  Minus,
  Plus,
  Redo2,
  Save,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AutoEditPlan } from '../../types/autoEditor.ts';
import {
  computePlanDuration,
  formatTimecode,
  recomputeCutTimeline,
  snapValue,
  type SelectedTimelineItem,
  type TimelineTrackId,
  type TimelineTrackMap,
} from './studioTypes.ts';

interface AutoEditorTimelineProps {
  plan: AutoEditPlan | null;
  currentTimeSec: number;
  durationSec: number;
  trackState: TimelineTrackMap;
  selectedItem: SelectedTimelineItem;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  isSaving: boolean;
  snapEnabled: boolean;
  zoomPxPerSec: number;
  onSeek: (t: number) => void;
  onSelectItem: (item: SelectedTimelineItem) => void;
  onToggleTrackProp: (track: TimelineTrackId, prop: 'visible' | 'locked' | 'muted') => void;
  onToggleSnap: () => void;
  onZoomChange: (pxPerSec: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onCommitSave: () => void;
  onChangePlan: (updater: (prev: AutoEditPlan) => AutoEditPlan, label?: string) => void;
  onPushHistorySnapshot: (plan: AutoEditPlan) => void;
}

interface TrackMeta {
  id: TimelineTrackId;
  label: string;
  icon: React.FC<{ className?: string }>;
  canMute?: boolean;
  accentBar: string;
}

const TRACKS: TrackMeta[] = [
  { id: 'video', label: 'Video', icon: Film, canMute: true, accentBar: 'bg-cyan-500/25 border-cyan-400/50 text-cyan-100' },
  { id: 'audio', label: 'Audio', icon: Volume2, canMute: true, accentBar: 'bg-emerald-500/22 border-emerald-400/45 text-emerald-100' },
  { id: 'captions', label: 'Captions', icon: Subtitles, accentBar: 'bg-sky-500/20 border-sky-400/40 text-sky-100' },
  { id: 'typography', label: '3D Text', icon: Type, accentBar: 'bg-amber-500/22 border-amber-400/45 text-amber-100' },
  { id: 'motion_graphics', label: 'Motion FX', icon: Sparkles, accentBar: 'bg-violet-500/22 border-violet-400/45 text-violet-100' },
  { id: 'overlays', label: 'Overlays', icon: Box, accentBar: 'bg-rose-500/18 border-rose-400/40 text-rose-100' },
];

type DragMode = 'move' | 'trim_start' | 'trim_end';

interface ActiveDrag {
  track: TimelineTrackId;
  id: string;
  mode: DragMode;
  startX: number;
  origStart: number;
  origEnd: number;
  snapshotTaken: boolean;
}

export const AutoEditorTimeline: React.FC<AutoEditorTimelineProps> = ({
  plan,
  currentTimeSec,
  durationSec,
  trackState,
  selectedItem,
  canUndo,
  canRedo,
  isDirty,
  isSaving,
  snapEnabled,
  zoomPxPerSec,
  onSeek,
  onSelectItem,
  onToggleTrackProp,
  onToggleSnap,
  onZoomChange,
  onUndo,
  onRedo,
  onSplitAtPlayhead,
  onDeleteSelected,
  onCommitSave,
  onChangePlan,
  onPushHistorySnapshot,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<ActiveDrag | null>(null);
  const scrubbingRef = useRef(false);
  const [hoverTimeSec, setHoverTimeSec] = useState<number | null>(null);

  const totalDur = Math.max(durationSec, computePlanDuration(plan), 4);
  const trackWidthPx = Math.max(600, Math.ceil(totalDur * zoomPxPerSec) + 80);

  const snapPoints = useMemo(() => {
    if (!plan) return [0];
    const pts = new Set<number>([0, totalDur, currentTimeSec]);
    for (const c of plan.cuts) {
      pts.add(c.timelineStartSec);
      pts.add(c.timelineStartSec + c.durationSec);
    }
    return Array.from(pts);
  }, [plan, totalDur, currentTimeSec]);

  const timeToX = (t: number) => Math.max(0, t * zoomPxPerSec);
  const xToTime = (x: number) => Math.max(0, Math.min(totalDur, x / zoomPxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoomPxPerSec >= 110 ? 0.5 : zoomPxPerSec >= 55 ? 1 : zoomPxPerSec >= 28 ? 2 : 5;
    const ticks: number[] = [];
    for (let t = 0; t <= totalDur + 0.001; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return { ticks, step };
  }, [totalDur, zoomPxPerSec]);

  const handleFitZoom = () => {
    const width = scrollerRef.current?.clientWidth || 720;
    const target = Math.max(16, Math.min(200, (width - 40) / Math.max(2, totalDur)));
    onZoomChange(Math.round(target));
  };

  const seekFromClientX = (clientX: number, rectEl: HTMLElement | null) => {
    if (!rectEl) return;
    const rect = rectEl.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left);
    let t = xToTime(x);
    if (snapEnabled) t = snapValue(t, 0.1, snapPoints, 0.1);
    onSeek(Math.max(0, Math.min(totalDur, t)));
  };

  const startClipDrag = (
    e: React.PointerEvent,
    track: TimelineTrackId,
    id: string,
    mode: DragMode,
    origStart: number,
    origEnd: number
  ) => {
    if (trackState[track].locked || !plan) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectItem({ track, id });
    draggingRef.current = {
      track,
      id,
      mode,
      startX: e.clientX,
      origStart,
      origEnd,
      snapshotTaken: false,
    };
  };

  const handleClipPointerMove = (e: React.PointerEvent) => {
    const drag = draggingRef.current;
    if (!drag || !plan) return;
    const dx = e.clientX - drag.startX;
    if (!drag.snapshotTaken && Math.abs(dx) > 2) {
      onPushHistorySnapshot(plan);
      drag.snapshotTaken = true;
    }
    const dt = dx / zoomPxPerSec;
    const minDur = 0.25;
    const origDur = Math.max(minDur, drag.origEnd - drag.origStart);

    let nextStart = drag.origStart;
    let nextEnd = drag.origEnd;

    if (drag.mode === 'move') {
      nextStart = Math.max(0, drag.origStart + dt);
      if (snapEnabled) nextStart = snapValue(nextStart, 0.1, snapPoints);
      nextEnd = nextStart + origDur;
    } else if (drag.mode === 'trim_start') {
      nextStart = Math.max(0, Math.min(drag.origEnd - minDur, drag.origStart + dt));
      if (snapEnabled) nextStart = snapValue(nextStart, 0.1, snapPoints);
    } else if (drag.mode === 'trim_end') {
      nextEnd = Math.max(drag.origStart + minDur, drag.origEnd + dt);
      if (snapEnabled) nextEnd = snapValue(nextEnd, 0.1, snapPoints);
    }

    onChangePlan((prev) => {
      if (drag.track === 'video') {
        const nextCuts = prev.cuts.map((c) => {
          if (c.id !== drag.id) return c;
          if (drag.mode === 'move') return c;
          const speed = c.speed > 0.1 ? c.speed : 1;
          if (drag.mode === 'trim_start') {
            const delta = (nextStart - drag.origStart) * speed;
            const srcStart = Math.max(0, Math.min(c.sourceEndSec - 0.25 * speed, c.sourceStartSec + delta));
            return { ...c, sourceStartSec: Number(srcStart.toFixed(3)) };
          }
          const srcEnd = Math.max(
            c.sourceStartSec + 0.25 * speed,
            Math.min(prev.sourceMedia.durationSec || c.sourceEndSec + 10, c.sourceStartSec + (nextEnd - c.timelineStartSec) * speed)
          );
          return { ...c, sourceEndSec: Number(srcEnd.toFixed(3)) };
        });
        const recomputed = recomputeCutTimeline(nextCuts);
        return { ...prev, cuts: recomputed };
      }

      if (drag.track === 'captions') {
        return {
          ...prev,
          captions: {
            ...prev.captions,
            items: prev.captions.items.map((item) =>
              item.id === drag.id
                ? { ...item, startSec: Number(nextStart.toFixed(3)), endSec: Number(nextEnd.toFixed(3)) }
                : item
            ),
          },
        };
      }

      if (drag.track === 'typography' && prev.vfx) {
        return {
          ...prev,
          vfx: {
            ...prev.vfx,
            typographyLayers: prev.vfx.typographyLayers.map((layer) =>
              layer.id === drag.id
                ? {
                    ...layer,
                    startSec: Number(nextStart.toFixed(3)),
                    durationSec: Number(Math.max(0.3, nextEnd - nextStart).toFixed(3)),
                  }
                : layer
            ),
          },
        };
      }

      if (drag.track === 'overlays') {
        return {
          ...prev,
          typography: prev.typography.map((ov) =>
            ov.id === drag.id
              ? { ...ov, startSec: Number(nextStart.toFixed(3)), endSec: Number(nextEnd.toFixed(3)) }
              : ov
          ),
        };
      }

      if (drag.track === 'motion_graphics' && drag.id === 'product_animation' && prev.vfx) {
        return {
          ...prev,
          vfx: {
            ...prev.vfx,
            productAnimation: {
              ...prev.vfx.productAnimation,
              startSec: Number(nextStart.toFixed(3)),
              durationSec: Number(Math.max(0.4, nextEnd - nextStart).toFixed(3)),
            },
          },
        };
      }

      if (drag.track === 'audio' && prev.vfx) {
        return {
          ...prev,
          vfx: {
            ...prev.vfx,
            sfxEvents: prev.vfx.sfxEvents.map((ev) =>
              ev.id === drag.id ? { ...ev, timeSec: Number(nextStart.toFixed(3)) } : ev
            ),
          },
        };
      }

      return prev;
    }, undefined);
  };

  const endClipDrag = () => {
    draggingRef.current = null;
  };

  const renderTrackBlocks = (trackId: TimelineTrackId) => {
    if (!plan) return null;
    const locked = trackState[trackId].locked;
    const meta = TRACKS.find((t) => t.id === trackId)!;

    const renderBlock = (
      key: string,
      id: string,
      startSec: number,
      endSec: number,
      label: string,
      canTrim = true,
      extraClass = ''
    ) => {
      const left = timeToX(startSec);
      const width = Math.max(22, (endSec - startSec) * zoomPxPerSec);
      const selected = selectedItem?.track === trackId && selectedItem?.id === id;

      return (
        <div
          key={key}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onSelectItem({ track: trackId, id });
          }}
          onPointerDown={(e) => startClipDrag(e, trackId, id, 'move', startSec, endSec)}
          onPointerMove={handleClipPointerMove}
          onPointerUp={endClipDrag}
          onPointerCancel={endClipDrag}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectItem({ track: trackId, id });
            }
          }}
          style={{ left: `${left}px`, width: `${width}px` }}
          className={`absolute top-1 bottom-1 rounded border select-none flex items-center overflow-hidden transition-colors ${meta.accentBar} ${
            selected ? 'ring-1 ring-white z-10 brightness-125' : 'hover:brightness-110'
          } ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'} ${extraClass}`}
          title={`${label} (${startSec.toFixed(2)}s – ${endSec.toFixed(2)}s)`}
        >
          {canTrim && !locked && (
            <div
              onPointerDown={(e) => startClipDrag(e, trackId, id, 'trim_start', startSec, endSec)}
              onPointerMove={handleClipPointerMove}
              onPointerUp={endClipDrag}
              className="w-2 h-full shrink-0 cursor-ew-resize hover:bg-white/30"
              aria-hidden="true"
            />
          )}
          <span className="flex-1 min-w-0 px-1.5 text-[10px] font-medium truncate leading-none">
            {label}
          </span>
          {canTrim && !locked && (
            <div
              onPointerDown={(e) => startClipDrag(e, trackId, id, 'trim_end', startSec, endSec)}
              onPointerMove={handleClipPointerMove}
              onPointerUp={endClipDrag}
              className="w-2 h-full shrink-0 cursor-ew-resize hover:bg-white/30"
              aria-hidden="true"
            />
          )}
        </div>
      );
    };

    if (trackId === 'video') {
      return plan.cuts.map((c, idx) =>
        renderBlock(
          c.id,
          c.id,
          c.timelineStartSec,
          c.timelineStartSec + c.durationSec,
          `Clip ${idx + 1}${c.zoom.enabled ? ' · Zoom' : ''} · ${c.durationSec.toFixed(1)}s`,
          true
        )
      );
    }

    if (trackId === 'audio') {
      const blocks: React.ReactNode[] = [];
      if (plan.audio.bgmAssetId) {
        blocks.push(
          renderBlock(
            'bgm_main',
            'bgm_main',
            0,
            totalDur,
            `BGM · ${Math.round(plan.audio.bgmVolume * 100)}%${plan.audio.duckBgmUnderSpeech ? ' · Duck' : ''}`,
            false,
            'opacity-80'
          )
        );
      }
      (plan.vfx?.sfxEvents || []).forEach((ev) => {
        blocks.push(
          renderBlock(
            ev.id,
            ev.id,
            ev.timeSec,
            ev.timeSec + 0.6,
            ev.label || ev.kind,
            false,
            'top-2 bottom-2'
          )
        );
      });
      return blocks;
    }

    if (trackId === 'captions') {
      return plan.captions.items.map((cap) =>
        renderBlock(cap.id, cap.id, cap.startSec, cap.endSec, cap.text, true)
      );
    }

    if (trackId === 'typography') {
      return (plan.vfx?.typographyLayers || []).map((l) =>
        renderBlock(l.id, l.id, l.startSec, l.startSec + l.durationSec, `${l.text} (${l.styleId.replace('_', ' ')})`, true)
      );
    }

    if (trackId === 'motion_graphics') {
      const p = plan.vfx?.productAnimation;
      if (!p?.enabled) return null;
      return renderBlock(
        'product_animation',
        'product_animation',
        p.startSec,
        p.startSec + p.durationSec,
        `Product: ${p.productName || 'Card'}`,
        true
      );
    }

    if (trackId === 'overlays') {
      return plan.typography.map((ov) =>
        renderBlock(ov.id, ov.id, ov.startSec, ov.endSec, ov.text, true)
      );
    }

    return null;
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#060911] border-t border-white/[0.08] select-none">
      {/* Timeline Toolbar */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 border-b border-white/[0.08] bg-[#080C16] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-white/[0.1]" aria-hidden="true" />

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            disabled={!plan}
            className="h-7 px-2 rounded inline-flex items-center gap-1 text-[11px] text-slate-200 hover:bg-white/[0.08] disabled:opacity-35 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label="Split clip at playhead"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selectedItem}
            className="h-7 px-2 rounded inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-rose-200 hover:bg-rose-500/10 disabled:opacity-30 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
            aria-label="Delete selected item"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnap}
            className={`h-7 px-2 rounded inline-flex items-center gap-1 text-[11px] border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
              snapEnabled
                ? 'border-cyan-400/45 bg-cyan-400/15 text-cyan-200'
                : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.06]'
            }`}
            aria-label="Toggle snap to grid"
            aria-pressed={snapEnabled}
            title="Snap to grid (S)"
          >
            <Magnet className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Snap</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
            Dur <span className="text-slate-200">{formatTimecode(totalDur)}</span>
          </span>

          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(16, zoomPxPerSec - 16))}
              className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Zoom out timeline"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={16}
              max={200}
              value={zoomPxPerSec}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              aria-label="Timeline zoom"
              className="w-20 h-1 accent-cyan-400 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(200, zoomPxPerSec + 16))}
              className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Zoom in timeline"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitZoom}
              className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Fit timeline to width"
              title="Fit timeline"
            >
              <Maximize className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onCommitSave}
            disabled={!plan || isSaving || !isDirty}
            className={`h-7 px-2.5 rounded inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
              isDirty
                ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                : 'bg-white/[0.06] text-slate-400 disabled:opacity-50'
            }`}
            aria-label="Save timeline changes"
          >
            <Save className="h-3 w-3" />
            {isSaving ? 'Saving…' : isDirty ? 'Save' : 'Saved'}
          </button>
        </div>
      </div>

      {/* Track Headers + Scrollable Multi-Track Canvas */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sticky Track Controls */}
        <div className="w-[104px] sm:w-[138px] shrink-0 border-r border-white/[0.08] bg-[#080C16] flex flex-col">
          <div className="h-6 border-b border-white/[0.08] px-2 flex items-center text-[10px] font-mono tabular-nums text-slate-500">
            {hoverTimeSec !== null ? formatTimecode(hoverTimeSec) : 'TRACKS'}
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-white/[0.05]">
            {TRACKS.map((t) => {
              const Icon = t.icon;
              const st = trackState[t.id];
              return (
                <div key={t.id} className="h-9 px-2 flex items-center justify-between gap-1 text-[11px]">
                  <span className={`inline-flex items-center gap-1.5 min-w-0 truncate ${st.visible ? 'text-slate-200' : 'text-slate-500'}`}>
                    <Icon className="h-3 w-3 shrink-0" />
                    <span className="truncate hidden sm:inline">{t.label}</span>
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleTrackProp(t.id, 'visible')}
                      className={`h-6 w-6 rounded inline-flex items-center justify-center hover:bg-white/[0.08] ${
                        st.visible ? 'text-slate-400' : 'text-amber-300'
                      }`}
                      aria-label={`${st.visible ? 'Hide' : 'Show'} ${t.label} track`}
                    >
                      {st.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrackProp(t.id, 'locked')}
                      className={`h-6 w-6 rounded inline-flex items-center justify-center hover:bg-white/[0.08] ${
                        st.locked ? 'text-rose-300' : 'text-slate-500'
                      }`}
                      aria-label={`${st.locked ? 'Unlock' : 'Lock'} ${t.label} track`}
                    >
                      {st.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    {t.canMute && (
                      <button
                        type="button"
                        onClick={() => onToggleTrackProp(t.id, 'muted')}
                        className={`hidden sm:inline-flex h-6 w-6 rounded items-center justify-center hover:bg-white/[0.08] ${
                          st.muted ? 'text-amber-300' : 'text-slate-500'
                        }`}
                        aria-label={`${st.muted ? 'Unmute' : 'Mute'} ${t.label} track`}
                      >
                        {st.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Scrollable Lanes + Playhead */}
        <div
          ref={scrollerRef}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-auto relative"
          onPointerMove={(e) => {
            const inner = e.currentTarget.firstElementChild as HTMLElement | null;
            if (inner) {
              const r = inner.getBoundingClientRect();
              setHoverTimeSec(xToTime(Math.max(0, e.clientX - r.left)));
            }
          }}
          onPointerLeave={() => setHoverTimeSec(null)}
        >
          <div style={{ width: `${trackWidthPx}px` }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              className="h-6 border-b border-white/[0.08] bg-[#070B13] relative cursor-col-resize sticky top-0 z-20"
              onPointerDown={(e) => {
                scrubbingRef.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                seekFromClientX(e.clientX, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (scrubbingRef.current) seekFromClientX(e.clientX, e.currentTarget);
              }}
              onPointerUp={() => {
                scrubbingRef.current = false;
              }}
              onPointerCancel={() => {
                scrubbingRef.current = false;
              }}
            >
              {rulerTicks.ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${timeToX(t)}px` }}
                  className="absolute top-0 bottom-0 border-l border-white/[0.12] pl-1 flex items-center"
                >
                  <span className="font-mono tabular-nums text-[9px] text-slate-500">
                    {formatTimecode(t)}
                  </span>
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            <div className="divide-y divide-white/[0.05] relative">
              {TRACKS.map((t) => (
                <div
                  key={t.id}
                  onClick={(e) => {
                    onSelectItem(null);
                    seekFromClientX(e.clientX, e.currentTarget);
                  }}
                  className={`h-9 relative ${
                    trackState[t.id].visible ? 'bg-transparent' : 'bg-black/40 opacity-50'
                  }`}
                >
                  {renderTrackBlocks(t.id)}
                </div>
              ))}
            </div>

            {/* Playhead Indicator */}
            <div
              style={{ left: `${timeToX(currentTimeSec)}px` }}
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-cyan-400"
              aria-hidden="true"
            >
              <div className="absolute -top-0 -translate-x-1/2 w-2.5 h-2.5 bg-cyan-400 rotate-45 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
