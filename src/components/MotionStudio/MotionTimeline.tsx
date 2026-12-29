import React, { useRef, useState } from 'react';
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
}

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
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackWidthPx = Math.max(520, Math.round(project.durationSec * project.timelineZoom) + 120);
  const pxPerSec = project.timelineZoom;
  const [dragState, setDragState] = useState<{
    kind: 'caption-move' | 'caption-left' | 'caption-right' | 'graphic-move';
    id: string;
    startX: number;
    origStart: number;
    origEnd: number;
  } | null>(null);

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = Math.max(0, Math.min(project.durationSec, x / pxPerSec));
    onSeek(t);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dt = dx / pxPerSec;
    if (dragState.kind === 'caption-move') {
      onMoveCaption(dragState.id, dragState.origStart + dt);
    } else if (dragState.kind === 'caption-left') {
      onTrimCaption(dragState.id, dragState.origStart + dt, dragState.origEnd);
    } else if (dragState.kind === 'caption-right') {
      onTrimCaption(dragState.id, dragState.origStart, dragState.origEnd + dt);
    } else if (dragState.kind === 'graphic-move') {
      onMoveGraphic(dragState.id, dragState.origStart + dt);
    }
  };

  const startDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'caption-move' | 'caption-left' | 'caption-right' | 'graphic-move',
    id: string,
    origStart: number,
    origEnd: number
  ) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    onDragStart?.();
    setDragState({
      kind,
      id,
      startX: e.clientX,
      origStart,
      origEnd,
    });
  };

  const endDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    if (dragState) setDragState(null);
  };

  const tickStep = pxPerSec >= 100 ? 1 : pxPerSec >= 45 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= Math.ceil(project.durationSec); t += tickStep) {
    ticks.push(t);
  }

  return (
    <div
      className={`border-t border-white/10 bg-[#070A10] flex flex-col select-none ${
        fullHeight ? 'flex-1 min-h-0' : 'shrink-0'
      }`}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-3 py-2 border-b border-white/[0.07] bg-[#090D14] shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-0.5" />
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip & caption at playhead (S)"
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-emerald-300" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selected}
            title="Delete selected item"
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-400">
          <span className="hidden sm:inline font-mono tabular-nums text-emerald-300">
            {formatClock(currentTimeSec)} / {formatClock(project.durationSec)}
          </span>
          <div className="w-px h-4 bg-white/10 mx-0.5 hidden sm:block" />
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(24, project.timelineZoom - 16))}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded hover:bg-white/[0.07] text-slate-300 cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={24}
            max={160}
            value={project.timelineZoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            aria-label="Timeline zoom"
            className="w-16 sm:w-24 accent-emerald-400"
          />
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(160, project.timelineZoom + 16))}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded hover:bg-white/[0.07] text-slate-300 cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-track Area */}
      <div
        className={`flex min-h-[178px] ${
          fullHeight ? 'flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]' : 'max-h-[212px]'
        }`}
      >
        {/* Track Headers */}
        <div className="w-14 sm:w-28 shrink-0 border-r border-white/[0.08] bg-[#080B12] flex flex-col text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <div className="h-6 border-b border-white/[0.06] px-2 flex items-center justify-center sm:justify-start text-slate-500">
            <span className="hidden sm:inline">Time</span>
            <span className="sm:hidden">t</span>
          </div>
          <div
            className="h-10 sm:h-9 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-emerald-300"
            title="Captions"
          >
            <Subtitles className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Captions</span>
          </div>
          <div
            className="h-10 sm:h-9 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-violet-300"
            title="Graphics"
          >
            <Layers className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Graphics</span>
          </div>
          <div
            className="h-11 sm:h-10 border-b border-white/[0.05] px-2 flex items-center justify-center sm:justify-start gap-1.5 text-cyan-300"
            title="Video"
          >
            <Film className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Video</span>
          </div>
          <div
            className="h-10 sm:h-9 px-2 flex items-center justify-center sm:justify-start gap-1.5 text-amber-300"
            title="Audio"
          >
            <Volume2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
            <span className="hidden sm:inline truncate">Audio</span>
          </div>
        </div>

        {/* Scrollable Tracks */}
        <div
          ref={scrollRef}
          className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain relative"
        >
          <div style={{ width: `${trackWidthPx}px` }} className="relative flex flex-col">
            {/* Time Ruler */}
            <div
              className="h-6 border-b border-white/[0.06] relative cursor-pointer bg-[#090D14]/60"
              onPointerDown={handleTrackPointerDown}
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[9px] font-mono tabular-nums text-slate-500 flex items-center"
                >
                  {formatClock(t)}
                </div>
              ))}
              {project.sceneMarkers.map((m, i) => (
                <div
                  key={`${m.timeSec}_${i}`}
                  title={`${m.label} (${formatClock(m.timeSec)})`}
                  style={{ left: `${m.timeSec * pxPerSec}px` }}
                  className="absolute top-0 h-2.5 w-2 -translate-x-1/2 rounded-b bg-cyan-400"
                />
              ))}
            </div>

            {/* Captions Track */}
            <div className="h-10 sm:h-9 border-b border-white/[0.05] relative">
              {project.captions.map((cap) => {
                const left = cap.startSec * pxPerSec;
                const width = Math.max(40, (cap.endSec - cap.startSec) * pxPerSec);
                const isSel = selected?.kind === 'caption' && selected.id === cap.id;
                return (
                  <div
                    key={cap.id}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    onPointerDown={(e) => {
                      onSelect({ kind: 'caption', id: cap.id });
                      onSeek(cap.startSec);
                      startDrag(e, 'caption-move', cap.id, cap.startSec, cap.endSec);
                    }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2 flex items-center text-[10px] font-medium truncate cursor-grab active:cursor-grabbing border transition touch-none ${
                      isSel
                        ? 'bg-emerald-400/25 border-emerald-300 text-white shadow-sm shadow-emerald-400/20'
                        : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100 hover:bg-emerald-500/22'
                    }`}
                  >
                    <div
                      onPointerDown={(e) => {
                        onSelect({ kind: 'caption', id: cap.id });
                        startDrag(e, 'caption-left', cap.id, cap.startSec, cap.endSec);
                      }}
                      className="w-3.5 sm:w-2.5 h-full -ml-2 mr-1 cursor-ew-resize hover:bg-emerald-300/70 active:bg-emerald-300/80 rounded-l-lg shrink-0 touch-none"
                    />
                    <span className="truncate flex-1">{cap.text}</span>
                    <div
                      onPointerDown={(e) => {
                        onSelect({ kind: 'caption', id: cap.id });
                        startDrag(e, 'caption-right', cap.id, cap.startSec, cap.endSec);
                      }}
                      className="w-3.5 sm:w-2.5 h-full -mr-2 ml-1 cursor-ew-resize hover:bg-emerald-300/70 active:bg-emerald-300/80 rounded-r-lg shrink-0 touch-none"
                    />
                  </div>
                );
              })}
            </div>

            {/* Motion Graphics Track */}
            <div className="h-10 sm:h-9 border-b border-white/[0.05] relative">
              {project.graphics.map((gfx) => {
                const left = gfx.startSec * pxPerSec;
                const width = Math.max(36, (gfx.endSec - gfx.startSec) * pxPerSec);
                const isSel = selected?.kind === 'graphic' && selected.id === gfx.id;
                return (
                  <div
                    key={gfx.id}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    onPointerDown={(e) => {
                      onSelect({ kind: 'graphic', id: gfx.id });
                      onSeek(gfx.startSec);
                      startDrag(e, 'graphic-move', gfx.id, gfx.startSec, gfx.endSec);
                    }}
                    className={`absolute top-1 bottom-1 rounded-lg px-2 flex items-center gap-1 text-[10px] font-medium truncate cursor-grab border transition touch-none ${
                      isSel
                        ? 'bg-violet-400/30 border-violet-300 text-white'
                        : 'bg-violet-500/18 border-violet-400/30 text-violet-100 hover:bg-violet-500/25'
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{gfx.text || gfx.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Video Clips Track (with silence range overlays) */}
            <div className="h-11 sm:h-10 border-b border-white/[0.05] relative" onPointerDown={handleTrackPointerDown}>
              {project.clips.map((clip) => {
                const dur = (clip.sourceEndSec - clip.sourceStartSec) / Math.max(0.25, clip.speed || 1);
                const left = clip.timelineStartSec * pxPerSec;
                const width = Math.max(24, dur * pxPerSec);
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
                        ? 'bg-cyan-400/25 border-cyan-300 text-white'
                        : 'bg-cyan-500/15 border-cyan-400/30 text-cyan-100'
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
            <div className="h-10 sm:h-9 relative" onPointerDown={handleTrackPointerDown}>
              {project.bgmName && (
                <div
                  style={{ left: 0, width: `${project.durationSec * pxPerSec}px` }}
                  className="absolute top-1 bottom-1 rounded-lg px-2.5 flex items-center bg-amber-500/12 border border-amber-400/25 text-[10px] text-amber-100 truncate"
                >
                  BGM · {project.bgmName}
                </div>
              )}
              {project.audioClips.map((a) => {
                const left = a.startSec * pxPerSec;
                const width = Math.max(24, (a.endSec - a.startSec) * pxPerSec);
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

            {/* Playhead */}
            <div
              style={{ left: `${currentTimeSec * pxPerSec}px` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-emerald-400 z-10 shadow-[0_0_8px_rgba(0,245,160,0.8)]"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 -ml-[4px] -mt-0.5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
