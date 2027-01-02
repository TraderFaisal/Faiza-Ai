import type { AutoEditCutSegment, AutoEditPlan } from '../../types/autoEditor.ts';

export type StudioNavSection =
  | 'auto_editor'
  | 'projects'
  | 'templates'
  | 'motion_graphics'
  | 'typography_3d'
  | 'audio_studio'
  | 'export_history'
  | 'plans_credits';

export type TimelineTrackId =
  | 'video'
  | 'audio'
  | 'captions'
  | 'typography'
  | 'motion_graphics'
  | 'overlays';

export interface TimelineTrackState {
  visible: boolean;
  locked: boolean;
  muted: boolean;
}

export type TimelineTrackMap = Record<TimelineTrackId, TimelineTrackState>;

export type SelectedTimelineItem =
  | { track: 'video'; id: string }
  | { track: 'audio'; id: string }
  | { track: 'captions'; id: string }
  | { track: 'typography'; id: string }
  | { track: 'motion_graphics'; id: string }
  | { track: 'overlays'; id: string }
  | null;

export type InspectorTab = 'text' | '3d' | 'color' | 'motion' | 'transform' | 'audio';

export const DEFAULT_TRACK_STATE: TimelineTrackMap = {
  video: { visible: true, locked: false, muted: false },
  audio: { visible: true, locked: false, muted: false },
  captions: { visible: true, locked: false, muted: false },
  typography: { visible: true, locked: false, muted: false },
  motion_graphics: { visible: true, locked: false, muted: false },
  overlays: { visible: true, locked: false, muted: false },
};

export function formatTimecode(sec: number, showFrames = false, fps = 30): string {
  const safe = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const wholeSec = Math.floor(rem);
  if (showFrames) {
    const frames = Math.floor((rem - wholeSec) * Math.max(1, fps));
    return `${String(mins).padStart(2, '0')}:${String(wholeSec).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
  }
  const tenths = Math.floor((rem - wholeSec) * 10);
  return `${String(mins).padStart(2, '0')}:${String(wholeSec).padStart(2, '0')}.${tenths}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function snapValue(value: number, step: number, snapPoints: number[] = [], thresholdSec = 0.14): number {
  let best = value;
  let bestDist = thresholdSec;
  for (const pt of snapPoints) {
    const d = Math.abs(value - pt);
    if (d < bestDist) {
      bestDist = d;
      best = pt;
    }
  }
  if (best !== value) return Number(best.toFixed(3));
  if (step <= 0) return Number(value.toFixed(3));
  return Number((Math.round(value / step) * step).toFixed(3));
}

export function recomputeCutTimeline(cuts: AutoEditCutSegment[]): AutoEditCutSegment[] {
  let cursor = 0;
  return cuts.map((c) => {
    const speed = c.speed > 0.1 ? c.speed : 1;
    const dur = Math.max(0.25, (c.sourceEndSec - c.sourceStartSec) / speed);
    const updated: AutoEditCutSegment = {
      ...c,
      durationSec: Number(dur.toFixed(3)),
      timelineStartSec: Number(cursor.toFixed(3)),
    };
    cursor += dur;
    return updated;
  });
}

export function computePlanDuration(plan: AutoEditPlan | null): number {
  if (!plan) return 0;
  const cutsDur = plan.cuts.reduce((acc, c) => acc + Math.max(0, c.durationSec), 0);
  const vfxMax = (plan.vfx?.typographyLayers || []).reduce(
    (m, l) => Math.max(m, l.startSec + l.durationSec),
    0
  );
  const capMax = plan.captions.items.reduce((m, c) => Math.max(m, c.endSec), 0);
  const ovMax = plan.typography.reduce((m, t) => Math.max(m, t.endSec), 0);
  const prodMax = plan.vfx?.productAnimation?.enabled
    ? plan.vfx.productAnimation.startSec + plan.vfx.productAnimation.durationSec
    : 0;
  return Math.max(plan.sourceMedia.durationSec || 0, cutsDur, vfxMax, capMax, ovMax, prodMax, 1);
}

export function clonePlan(plan: AutoEditPlan): AutoEditPlan {
  if (typeof structuredClone === 'function') return structuredClone(plan);
  return JSON.parse(JSON.stringify(plan)) as AutoEditPlan;
}
