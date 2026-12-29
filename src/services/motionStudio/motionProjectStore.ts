import type {
  MotionCaptionSegment,
  MotionClipSegment,
  MotionProject,
  MotionSceneMarker,
  MotionSilenceRange,
} from '../../types/motionStudio.ts';
import { buildWordTimings } from './presets.ts';

const STORAGE_KEY = 'faiza_motion_studio_projects_v1';
const MAX_SAVED_PROJECTS = 24;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function listMotionProjects(): MotionProject[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as MotionProject[])
      .filter((p) => p && typeof p.id === 'string')
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  } catch {
    return [];
  }
}

export function getMotionProject(projectId: string): MotionProject | null {
  return listMotionProjects().find((p) => p.id === projectId) || null;
}

export function saveMotionProject(project: MotionProject): MotionProject[] {
  const stamped: MotionProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  const current = listMotionProjects().filter((p) => p.id !== stamped.id);
  const next = [stamped, ...current].slice(0, MAX_SAVED_PROJECTS);
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota fallback: drop thumbnails to preserve project data
      try {
        const slim = next.map(({ thumbnailDataUrl: _thumb, ...rest }) => rest);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // Ignore quota failure gracefully
      }
    }
  }
  return next;
}

export function deleteMotionProject(projectId: string): MotionProject[] {
  const next = listMotionProjects().filter((p) => p.id !== projectId);
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function duplicateMotionProject(project: MotionProject): MotionProject {
  const now = new Date().toISOString();
  const copy: MotionProject = {
    ...JSON.parse(JSON.stringify(project)),
    id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: `${project.title} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  saveMotionProject(copy);
  return copy;
}

// ---------------------------------------------------------------------------
// Pure Timeline Manipulation Helpers (unit-testable in Node)
// ---------------------------------------------------------------------------

export function splitClipAtTime(clips: MotionClipSegment[], splitSec: number): MotionClipSegment[] {
  const result: MotionClipSegment[] = [];
  for (const clip of clips) {
    const clipDuration = (clip.sourceEndSec - clip.sourceStartSec) / Math.max(0.25, clip.speed || 1);
    const clipEnd = clip.timelineStartSec + clipDuration;
    if (splitSec > clip.timelineStartSec + 0.15 && splitSec < clipEnd - 0.15) {
      const offsetTimeline = splitSec - clip.timelineStartSec;
      const sourceSplit = Number((clip.sourceStartSec + offsetTimeline * Math.max(0.25, clip.speed || 1)).toFixed(3));
      const left: MotionClipSegment = {
        ...clip,
        sourceEndSec: sourceSplit,
      };
      const right: MotionClipSegment = {
        ...clip,
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: `${clip.label} (Part)`,
        sourceStartSec: sourceSplit,
        timelineStartSec: Number(splitSec.toFixed(3)),
      };
      result.push(left, right);
    } else {
      result.push(clip);
    }
  }
  return result;
}

export function splitCaptionAtTime(
  captions: MotionCaptionSegment[],
  splitSec: number
): MotionCaptionSegment[] {
  const result: MotionCaptionSegment[] = [];
  for (const cap of captions) {
    if (splitSec > cap.startSec + 0.15 && splitSec < cap.endSec - 0.15) {
      const words = cap.words.length > 0 ? cap.words : buildWordTimings(cap.text, cap.startSec, cap.endSec);
      let splitIdx = words.findIndex((w) => w.startSec >= splitSec);
      if (splitIdx <= 0 || splitIdx >= words.length) {
        const ratio = (splitSec - cap.startSec) / Math.max(0.01, cap.endSec - cap.startSec);
        splitIdx = Math.max(1, Math.min(words.length - 1, Math.round(words.length * ratio)));
      }
      if (words.length <= 1) {
        result.push(cap);
        continue;
      }
      const leftWords = words.slice(0, splitIdx);
      const rightWords = words.slice(splitIdx);
      const leftText = leftWords.map((w) => w.word).join(' ').trim();
      const rightText = rightWords.map((w) => w.word).join(' ').trim();
      result.push(
        {
          ...cap,
          endSec: Number(splitSec.toFixed(3)),
          text: leftText,
          words: buildWordTimings(leftText, cap.startSec, splitSec),
        },
        {
          ...cap,
          id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          startSec: Number(splitSec.toFixed(3)),
          text: rightText,
          words: buildWordTimings(rightText, splitSec, cap.endSec),
        }
      );
    } else {
      result.push(cap);
    }
  }
  return result;
}

export function trimCaption(
  captions: MotionCaptionSegment[],
  captionId: string,
  newStartSec: number,
  newEndSec: number,
  maxDurationSec: number
): MotionCaptionSegment[] {
  return captions.map((cap) => {
    if (cap.id !== captionId) return cap;
    const clampedStart = Math.max(0, Math.min(maxDurationSec - 0.25, newStartSec));
    const clampedEnd = Math.max(clampedStart + 0.25, Math.min(maxDurationSec, newEndSec));
    const startSec = Number(clampedStart.toFixed(3));
    const endSec = Number(clampedEnd.toFixed(3));
    return {
      ...cap,
      startSec,
      endSec,
      words: buildWordTimings(cap.text, startSec, endSec),
    };
  });
}

export function moveCaption(
  captions: MotionCaptionSegment[],
  captionId: string,
  targetStartSec: number,
  maxDurationSec: number
): MotionCaptionSegment[] {
  return captions.map((cap) => {
    if (cap.id !== captionId) return cap;
    const length = Math.max(0.25, cap.endSec - cap.startSec);
    const startSec = Number(Math.max(0, Math.min(maxDurationSec - length, targetStartSec)).toFixed(3));
    const endSec = Number(Math.min(maxDurationSec, startSec + length).toFixed(3));
    return {
      ...cap,
      startSec,
      endSec,
      words: buildWordTimings(cap.text, startSec, endSec),
    };
  });
}

export function isTimeInSilence(timeSec: number, silenceRanges: MotionSilenceRange[]): MotionSilenceRange | null {
  for (const r of silenceRanges) {
    if (timeSec >= r.startSec && timeSec < r.endSec - 0.04) {
      return r;
    }
  }
  return null;
}

export function getNextNonSilentTime(timeSec: number, silenceRanges: MotionSilenceRange[]): number {
  let cursor = timeSec;
  let guard = 0;
  while (guard < 24) {
    const hit = isTimeInSilence(cursor, silenceRanges);
    if (!hit) break;
    cursor = hit.endSec + 0.02;
    guard++;
  }
  return cursor;
}

/**
 * Pure PCM silence detector usable on decoded Web Audio AudioBuffer channel data
 * (or unit-tested directly with a Float32Array).
 */
export function detectSilenceFromSamples(
  samples: Float32Array,
  sampleRate: number,
  thresholdAmplitude = 0.018,
  minSilenceDurationSec = 0.55
): MotionSilenceRange[] {
  if (!samples || samples.length === 0 || sampleRate <= 0) return [];
  const windowSize = Math.max(16, Math.floor(sampleRate * 0.05)); // 50ms windows
  const ranges: MotionSilenceRange[] = [];
  let silenceStart: number | null = null;

  for (let i = 0; i < samples.length; i += windowSize) {
    const end = Math.min(samples.length, i + windowSize);
    let sumSq = 0;
    for (let j = i; j < end; j++) {
      sumSq += samples[j] * samples[j];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - i));
    const t = i / sampleRate;

    if (rms < thresholdAmplitude) {
      if (silenceStart === null) silenceStart = t;
    } else if (silenceStart !== null) {
      const dur = t - silenceStart;
      if (dur >= minSilenceDurationSec) {
        ranges.push({
          startSec: Number(silenceStart.toFixed(2)),
          endSec: Number(t.toFixed(2)),
          durationSec: Number(dur.toFixed(2)),
        });
      }
      silenceStart = null;
    }
  }

  if (silenceStart !== null) {
    const endT = samples.length / sampleRate;
    const dur = endT - silenceStart;
    if (dur >= minSilenceDurationSec) {
      ranges.push({
        startSec: Number(silenceStart.toFixed(2)),
        endSec: Number(endT.toFixed(2)),
        durationSec: Number(dur.toFixed(2)),
      });
    }
  }

  return ranges;
}

export async function detectSilenceFromVideoFile(
  file: File,
  thresholdDb = -35,
  minSilenceSec = 0.55
): Promise<MotionSilenceRange[]> {
  if (typeof window === 'undefined') return [];
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return [];

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const ch = decoded.getChannelData(0);
    const thresholdAmp = Math.pow(10, thresholdDb / 20);
    return detectSilenceFromSamples(ch, decoded.sampleRate, thresholdAmp, minSilenceSec);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export async function detectScenesFromVideo(
  videoUrl: string,
  durationSec: number,
  sensitivity = 0.24
): Promise<MotionSceneMarker[]> {
  if (typeof document === 'undefined' || !videoUrl || durationSec < 1.5) return [];

  const probe = document.createElement('video');
  probe.crossOrigin = 'anonymous';
  probe.muted = true;
  probe.playsInline = true;
  probe.src = videoUrl;

  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => resolve();
    const onErr = () => reject(new Error('Could not read video frames for scene detection.'));
    probe.addEventListener('loadedmetadata', onLoaded, { once: true });
    probe.addEventListener('error', onErr, { once: true });
    probe.load();
  });

  const canvas = document.createElement('canvas');
  const w = 64;
  const h = 36;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  const sampleStep = Math.max(0.5, Math.min(2.0, durationSec / 45));
  let prevFrame: Uint8ClampedArray | null = null;
  const markers: MotionSceneMarker[] = [];

  for (let t = 0; t < durationSec; t += sampleStep) {
    probe.currentTime = t;
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      probe.addEventListener('seeked', done, { once: true });
      setTimeout(done, 450);
    });
    ctx.drawImage(probe, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h).data;
    if (prevFrame) {
      let diff = 0;
      const pixels = w * h;
      for (let i = 0; i < img.length; i += 4) {
        diff +=
          Math.abs(img[i] - prevFrame[i]) +
          Math.abs(img[i + 1] - prevFrame[i + 1]) +
          Math.abs(img[i + 2] - prevFrame[i + 2]);
      }
      const norm = diff / (pixels * 3 * 255);
      if (norm >= sensitivity && (markers.length === 0 || t - markers[markers.length - 1].timeSec >= 1.2)) {
        markers.push({
          timeSec: Number(t.toFixed(2)),
          score: Number(norm.toFixed(3)),
          label: `Scene ${markers.length + 1}`,
        });
      }
    }
    prevFrame = new Uint8ClampedArray(img);
  }

  probe.src = '';
  return markers.slice(0, 24);
}
