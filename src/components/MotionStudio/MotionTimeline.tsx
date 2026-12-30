import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Layers,
  Minus,
  Plus,
  Redo2,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import type { MotionProject } from '../../types/motionStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

export interface TimelineSelection {
  kind: 'caption' | 'graphic' | 'audio' | 'clip';
  id: string;
}

interface MotionTimelineProps {
  project: MotionProject;
  currentTimeSec: number;
  selected: TimelineSelection | null;
  canUndo: boolean;
  canRedo: boolean;
  fullHeight?: boolean;
  onSeek: (timeSec: number) => void;
  onSelect: (selection: TimelineSelection | null) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onZoomChange: (zoom: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDragStart?: () => void;
  onMoveCaption: (id: string, newStartSec: number) => void;
  onTrimCaption: (id: string, newStartSec: number, newEndSec: number) => void;
  onMoveGraphic: (id: string, newStartSec: number) => void;
  onAddCaption?: () => void;
}

type ActiveDrag =
  | {
      kind: 'caption-move' | 'caption-left' | 'caption-right' | 'graphic-move';
      id: string;
      startX: number;
      origStart: number;
      origEnd: number;
    }
  | {
      kind: 'scrub';
      trackLeft: number;
      scrollLeft: number;
    };

export const MotionTimeline: React.FC<MotionTimelineProps> = ({
  project,
  currentTimeSec,
  selected,
  canUndo,
  canRedo,
  fullHeight = false,
  onSeek,
  onSelect,
  onSplitAtPlayhead,
  onDeleteSelected,
  onZoomChange,
  onUndo,
  onRedo,
  onDragStart,
  onMoveCaption,
  onTrimCaption,
  onMoveGraphic,
  onAddCaption,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackInnerRef = useRef<HTMLDivElement | null>(null);
  const dragMovedRef = useRef(false);
  const pxPerSec = Math.max(20, Math.min(180, project.timelineZoom || 60));
  const safeDuration = Math.max(1, Number(project.durationSec) || 15);
  const trackWidthPx = Math.max(520, Math.round(safeDuration * pxPerSec) + 120);

  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);

  const callbacksRef = useRef({
    onSeek,
    onDragStart,
    onMoveCaption,
    onTrimCaption,
    onMoveGraphic,
    pxPerSec,
    safeDuration,
  });
  callbacksRef.current = {
    onSeek,
    onDragStart,
    onMoveCaption,
    onTrimCaption,
    onMoveGraphic,
    pxPerSec,
    safeDuration,
  };

  // Window-level pointer listeners ensure smooth dragging/trimming on both touch and desktop
  useEffect(() => {
    if (!activeDrag) return;

    const handleMove = (e: PointerEvent) => {
      const cb = callbacksRef.current;
      if (activeDrag.kind === 'scrub') {
        const scroller = scrollRef.current;
        const inner = trackInnerRef.current;
        if (!inner) return;
        const rect = inner.getBoundingClientRect();
        const localX = scroller
          ? e.clientX - rect.left
          : e.clientX - activeDrag.trackLeft + activeDrag.scrollLeft;
        const nextSec = Math.max(0, Math.min(cb.safeDuration, localX / cb.pxPerSec));
        cb.onSeek(nextSec);
        return;
      }

      const dx = e.clientX - activeDrag.startX;
      const dt = dx / cb.pxPerSec;
      if (Math.abs(dx) > 2 && !dragMovedRef.current) {
        dragMovedRef.current = true;
        cb.onDragStart?.();
      }
      if (!dragMovedRef.current) return;
      if (activeDrag.kind === 'caption-move') {
        cb.onMoveCaption(activeDrag.id, activeDrag.origStart + dt);
      } else if (activeDrag.kind === 'caption-left') {
        cb.onTrimCaption(activeDrag.id, activeDrag.origStart + dt, activeDrag.origEnd);
      } else if (activeDrag.kind === 'caption-right') {
        cb.onTrimCaption(activeDrag.id, activeDrag.origStart, activeDrag.origEnd + dt);
      } else if (activeDrag.kind === 'graphic-move') {
        cb.onMoveGraphic(activeDrag.id, activeDrag.origStart + dt);
      }
    };

    const handleEnd = () => {
      dragMovedRef.current = false;
      setActiveDrag(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };
  }, [activeDrag]);

  // Keep playhead comfortably in view as playback advances
  useEffect(() => {
    if (activeDrag) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const playheadX = currentTimeSec * pxPerSec;
    const viewLeft = scroller.scrollLeft;
    const viewRight = viewLeft + scroller.clientWidth;
    if (playheadX > viewRight - 36) {
      scroller.scrollLeft = Math.max(0, playheadX - scroller.clientWidth * 0.3);
    } else if (playheadX < viewLeft + 12 && viewLeft > 0) {
      scroller.scrollLeft = Math.max(0, playheadX - 36);
    }
  }, [currentTimeSec, pxPerSec, activeDrag]);

  const startScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const inner = trackInnerRef.current;
    const scroller = scrollRef.current;
    if (!inner) return;
    const rect = inner.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = Math.max(0, Math.min(safeDuration, x / pxPerSec));
    onSeek(t);
    setActiveDrag({
      kind: 'scrub',
      trackLeft: rect.left,
      scrollLeft: scroller?.scrollLeft || 0,
    });
  };

  const handleTrackTapSeek = (e: React.PointerEvent<HTMLDivElement>) => {
    const inner = trackInnerRef.current;
    if (!inner) return;
    const rect = inner.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = Math.max(0, Math.min(safeDuration, x / pxPerSec));
    onSeek(t);
  };

  const startItemDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'caption-move' | 'caption-left' | 'caption-right' | 'graphic-move',
    id: string,
    origStart: number,
    origEnd: number
  ) => {
    e.stopPropagation();
    dragMovedRef.current = false;
    setActiveDrag({
      kind,
      id,
      startX: e.clientX,
      origStart,
      origEnd,
    });
  };

  const selectedRangeLabel = (() => {
    if (!selected) return null;
    if (selected.kind === 'caption') {
      const c = project.captions.find((x) => x.id === selected.id);
      return c ? `${formatClock(c.startSec)}–${formatClock(c.endSec)}` : null;
    }
    if (selected.kind === 'graphic') {
      const g = project.graphics.find((x) => x.id === selected.id);
      return g ? `${formatClock(g.startSec)}–${formatClock(g.endSec)}` : null;
    }
    if (selected.kind === 'audio') {
      const a = project.audioClips.find((x) => x.id === selected.id);
      return a ? `${formatClock(a.startSec)}–${formatClock(a.endSec)}` : null;
    }
    if (selected.kind === 'clip') {
      const cl = project.clips.find((x) => x.id === selected.id);
      return cl
        ? `${formatClock(cl.timelineStartSec)}–${formatClock(cl.timelineStartSec + (cl.sourceEndSec - cl.sourceStartSec) / Math.max(0.25, cl.speed || 1))}`
        : null;
    }
    return null;
  })();

  const tickStep = pxPerSec >= 100 ? 1 : pxPerSec >= 45 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= Math.ceil(safeDuration); t += tickStep) {
    ticks.push(t);
  }

  return (
    <div
      className={`border-t border-white/10 bg-[#070A10] flex flex-col select-none min-h-0 ${
        fullHeight ? 'flex-1' : 'shrink-0'
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 border-b border-white/[0.07] bg-[#090D14] shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-0.5" />
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip & caption at playhead (S)"
            className="inline-flex items-center gap-1 px-2 min-h-[34px] rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-emerald-300" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selected}
            title="Delete selected item"
            className="inline-flex items-center gap-1 px-2 min-h-[34px] rounded-lg text-xs font-medium text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-400">
          {selectedRangeLabel && (
            <span className="hidden md:inline-flex px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono tabular-nums text-[10px] text-cyan-200 whitespace-nowrap">
              {selectedRangeLabel}
            </span>
          )}
          <span className="font-mono tabular-nums text-[10px] sm:text-xs text-emerald-300 whitespace-nowrap">
            {formatClock(currentTimeSec)} / {formatClock(safeDuration)}
          </span>
          <div className="w-px h-4 bg-white/10 mx-0.5 hidden sm:block" />
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(24, pxPerSec - 16))}
            className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded hover:bg-white/[0.07] text-slate-300 cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={24}
            max={160}
            value={pxPerSec}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            aria-label="Timeline zoom"
            className="w-14 sm:w-24 accent-emerald-400"
          />
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(160, pxPerSec + 16))}
            className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded hover:bg-white/[0.07] text-slate-300 cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-track Area (scrollable vertically on shorter laptops so Audio track is never clipped) */}
      <div
        className={`flex min-h-[176px] overflow-y-auto overscroll-contain ${
          fullHeight ? 'flex-1 pb-[env(safe-area-inset-bottom)]' : 'max-h-[214px]'
        }`}
      >
        {/* Track Headers */}
        <div className="w-12 sm:w-28 shrink-0 border-r border-white/[0.08] bg-[#080B12] flex flex-col text-[10px] font-semibold uppercase tracking-wider text-slate-400 sticky left-0 z-10">
          <div className="h-7 border-b border-white/[0.06] px-2 flex items-center justify-center sm:justify-start text-slate-500">
            <span className="hidden sm:inline">Time</span>
            <span className="sm:hidden">t</span>
          </div>
          <div
            className="h-10 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-emerald-300"
            title="Captions"
          >
            <Subtitles className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Captions</span>
          </div>
          <div
            className="h-10 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-violet-300"
            title="Graphics"
          >
            <Layers className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Graphics</span>
          </div>
          <div
            className="h-11 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-cyan-300"
            title="Video"
          >
            <Film className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Video</span>
          </div>
          <div
            className="h-10 px-2 flex items-center justify-center sm:justify-start gap-1.5 text-amber-300"
            title="Audio"
          >
            <Volume2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Audio</span>
          </div>
        </div>

        {/* Horizontally Scrollable Tracks */}
        <div
          ref={scrollRef}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x relative"
        >
          <div
            ref={trackInnerRef}
            style={{ width: `${trackWidthPx}px` }}
            className="relative flex flex-col"
          >
            {/* Interactive Time Ruler (tap or drag to scrub) */}
            <div
              className="h-7 border-b border-white/[0.06] relative cursor-ew-resize bg-[#090D14]/80 touch-none"
              onPointerDown={startScrub}
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="pointer-events-none absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[9px] font-mono tabular-nums text-slate-400 flex items-center"
                >
                  {formatClock(t)}
                </div>
              ))}
              {project.sceneMarkers.map((m, i) => (
                <div
                  key={`${m.timeSec}_${i}`}
                  title={`${m.label} (${formatClock(m.timeSec)})`}
                  style={{ left: `${m.timeSec * pxPerSec}px` }}
                  className="pointer-events-none absolute top-0 h-2.5 w-2 -translate-x-1/2 rounded-b bg-cyan-400"
                />
              ))}
            </div>

            {/* Captions Track */}
            <div
              className="h-10 border-b border-white/[0.05] relative"
              onPointerDown={handleTrackTapSeek}
            >
              {project.captions.length === 0 && (
                <div className="absolute inset-y-1.5 left-3 flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="pointer-events-none">No captions yet</span>
                  {onAddCaption && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddCaption();
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      Add Caption
                    </button>
                  )}
                </div>
              )}
              {project.captions.map((cap) => {
                const left = cap.startSec * pxPerSec;
                const width = Math.max(54, (cap.endSec - cap.startSec) * pxPerSec);
                const isSel = selected?.kind === 'caption' && selected.id === cap.id;
                return (
                  <div
                    key={cap.id}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    onPointerDown={(e) => {
                      onSelect({ kind: 'caption', id: cap.id });
                      startItemDrag(e, 'caption-move', cap.id, cap.startSec, cap.endSec);
                    }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2 flex items-center text-[10px] font-medium truncate cursor-grab active:cursor-grabbing border transition-colors touch-none ${
                      isSel
                        ? 'bg-emerald-400/30 border-emerald-300 text-white shadow-sm shadow-emerald-400/25 z-[2]'
                        : 'bg-emerald-500/18 border-emerald-400/35 text-emerald-100 hover:bg-emerald-500/25'
                    }`}
                  >
                    <div
                      onPointerDown={(e) => {
                        onSelect({ kind: 'caption', id: cap.id });
                        startItemDrag(e, 'caption-left', cap.id, cap.startSec, cap.endSec);
                      }}
                      title="Trim start"
                      className="w-5 sm:w-3 h-full -ml-2 mr-1 cursor-ew-resize hover:bg-emerald-300/60 active:bg-emerald-300 rounded-l-lg shrink-0 touch-none flex items-center justify-center"
                    >
                      <span className="w-0.5 h-3.5 rounded-full bg-emerald-200/70" />
                    </div>
                    <span className="truncate flex-1">{cap.text}</span>
                    <div
                      onPointerDown={(e) => {
                        onSelect({ kind: 'caption', id: cap.id });
                        startItemDrag(e, 'caption-right', cap.id, cap.startSec, cap.endSec);
                      }}
                      title="Trim end"
                      className="w-5 sm:w-3 h-full -mr-2 ml-1 cursor-ew-resize hover:bg-emerald-300/60 active:bg-emerald-300 rounded-r-lg shrink-0 touch-none flex items-center justify-center"
                    >
                      <span className="w-0.5 h-3.5 rounded-full bg-emerald-200/70" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Motion Graphics Track */}
            <div
              className="h-10 border-b border-white/[0.05] relative"
              onPointerDown={handleTrackTapSeek}
            >
              {project.graphics.map((gfx) => {
                const left = gfx.startSec * pxPerSec;
                const width = Math.max(40, (gfx.endSec - gfx.startSec) * pxPerSec);
                const isSel = selected?.kind === 'graphic' && selected.id === gfx.id;
                return (
                  <div
                    key={gfx.id}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    onPointerDown={(e) => {
                      onSelect({ kind: 'graphic', id: gfx.id });
                      startItemDrag(e, 'graphic-move', gfx.id, gfx.startSec, gfx.endSec);
                    }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2 flex items-center gap-1 text-[10px] font-medium truncate cursor-grab active:cursor-grabbing border transition-colors touch-none ${
                      isSel
                        ? 'bg-violet-400/35 border-violet-300 text-white z-[2]'
                        : 'bg-violet-500/20 border-violet-400/35 text-violet-100 hover:bg-violet-500/28'
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{gfx.text || gfx.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Video Clips Track (with silence range overlays) */}
            <div
              className="h-11 border-b border-white/[0.05] relative"
              onPointerDown={handleTrackTapSeek}
            >
              {project.clips.map((clip) => {
                const dur =
                  (clip.sourceEndSec - clip.sourceStartSec) / Math.max(0.25, clip.speed || 1);
                const left = clip.timelineStartSec * pxPerSec;
                const width = Math.max(28, dur * pxPerSec);
                const isSel = selected?.kind === 'clip' && selected.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: 'clip', id: clip.id });
                    }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2.5 flex items-center text-[10px] font-medium truncate border cursor-pointer ${
                      isSel
                        ? 'bg-cyan-400/30 border-cyan-300 text-white'
                        : 'bg-cyan-500/18 border-cyan-400/35 text-cyan-100'
                    }`}
                  >
                    <span className="truncate">{clip.label}</span>
                  </div>
                );
              })}
              {project.silenceRanges.map((s, idx) => (
                <div
                  key={`${s.startSec}_${idx}`}
                  title={`Silence (${s.durationSec}s)`}
                  style={{
                    left: `${s.startSec * pxPerSec}px`,
                    width: `${Math.max(4, s.durationSec * pxPerSec)}px`,
                  }}
                  className="pointer-events-none absolute top-1 bottom-1 bg-rose-500/30 border-x border-rose-400/50 rounded-sm"
                />
              ))}
            </div>

            {/* Audio / BGM / SFX Track */}
            <div className="h-10 relative" onPointerDown={handleTrackTapSeek}>
              {project.bgmName && (
                <div
                  style={{ left: 0, width: `${safeDuration * pxPerSec}px` }}
                  className="absolute top-1 bottom-1 rounded-lg px-2.5 flex items-center bg-amber-500/15 border border-amber-400/30 text-[10px] text-amber-100 truncate"
                >
                  BGM · {project.bgmName}
                </div>
              )}
              {project.audioClips.map((a) => {
                const left = a.startSec * pxPerSec;
                const width = Math.max(28, (a.endSec - a.startSec) * pxPerSec);
                const isSel = selected?.kind === 'audio' && selected.id === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ kind: 'audio', id: a.id });
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2 flex items-center text-[10px] truncate border cursor-pointer ${
                      isSel
                        ? 'bg-amber-400/35 border-amber-200 text-white'
                        : 'bg-amber-500/25 border-amber-300/40 text-amber-50'
                    }`}
                  >
                    {a.label}
                  </div>
                );
              })}
            </div>

            {/* Draggable Playhead */}
            <div
              style={{ left: `${currentTimeSec * pxPerSec}px` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-emerald-400 z-20 shadow-[0_0_8px_rgba(0,245,160,0.85)]"
            >
              <div className="w-3 h-3 rounded-full bg-emerald-400 -ml-[5px] -mt-0.5 ring-2 ring-[#070A10]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
