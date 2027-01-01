import crypto from 'node:crypto';
import type {
  AutoEditorAudioMetrics,
  AutoEditorSceneCut,
  AutoEditorSilenceRange,
  AutoEditorTranscriptSegment,
} from '../../types/autoEditor.ts';
import { runMediaBinary } from '../media/ffmpegBinaries.ts';

export function parseSilenceDetectStderr(
  stderr: string,
  totalDurationSec: number,
  noiseDb: number,
  minSilenceSec: number
): AutoEditorSilenceRange[] {
  const ranges: AutoEditorSilenceRange[] = [];
  let pendingStart: number | null = null;

  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      pendingStart = Math.max(0, Number(startMatch[1]));
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (endMatch) {
      const endSec = Math.min(totalDurationSec > 0 ? totalDurationSec : Number(endMatch[1]), Number(endMatch[1]));
      const startSec = pendingStart !== null ? pendingStart : Math.max(0, endSec - Number(endMatch[2]));
      const dur = Math.round((endSec - startSec) * 100) / 100;
      pendingStart = null;
      if (dur >= minSilenceSec * 0.85) {
        ranges.push({
          id: `sil_${crypto.randomBytes(3).toString('hex')}`,
          startSec: Math.round(startSec * 100) / 100,
          endSec: Math.round(endSec * 100) / 100,
          durationSec: dur,
          noiseDb,
          suggestedAction: dur >= Math.max(0.75, minSilenceSec) ? 'cut' : 'shorten',
          reason: dur >= 1.5 ? 'Long dead-air pause' : 'Natural pause candidate',
          touchesSpeech: false,
        });
      }
    }
  }

  if (pendingStart !== null && totalDurationSec > pendingStart) {
    const dur = Math.round((totalDurationSec - pendingStart) * 100) / 100;
    if (dur >= minSilenceSec) {
      ranges.push({
        id: `sil_${crypto.randomBytes(3).toString('hex')}`,
        startSec: Math.round(pendingStart * 100) / 100,
        endSec: Math.round(totalDurationSec * 100) / 100,
        durationSec: dur,
        noiseDb,
        suggestedAction: 'cut',
        reason: 'Trailing silence',
        touchesSpeech: false,
      });
    }
  }

  return ranges;
}

export function protectSpeechInSilenceRanges(
  rawRanges: AutoEditorSilenceRange[],
  segments: AutoEditorTranscriptSegment[],
  breathPaddingSec = 0.14
): AutoEditorSilenceRange[] {
  if (!segments || segments.length === 0) return rawRanges;
  const protectedRanges: AutoEditorSilenceRange[] = [];

  for (const r of rawRanges) {
    let start = r.startSec;
    let end = r.endSec;
    let touchesSpeech = false;

    for (const seg of segments) {
      if (seg.endSec <= start || seg.startSec >= end) continue;
      touchesSpeech = true;
      const overlap = Math.min(end, seg.endSec) - Math.max(start, seg.startSec);
      if (overlap > (end - start) * 0.55) {
        start = end;
        break;
      }
      if (seg.endSec > start && seg.endSec < end) {
        start = Math.max(start, seg.endSec + breathPaddingSec);
      }
      if (seg.startSec > start && seg.startSec < end) {
        end = Math.min(end, seg.startSec - breathPaddingSec);
      }
    }

    if (touchesSpeech && end - start < 0.3) {
      protectedRanges.push({
        ...r,
        suggestedAction: 'keep',
        touchesSpeech: true,
        reason: 'Preserved to protect spoken words & breathing',
      });
      continue;
    }

    const paddedStart = touchesSpeech ? start : r.startSec + (r.startSec > 0.2 ? breathPaddingSec : 0);
    const paddedEnd = touchesSpeech ? end : r.endSec - breathPaddingSec;
    if (paddedEnd - paddedStart < 0.28) {
      protectedRanges.push({
        ...r,
        suggestedAction: 'keep',
        touchesSpeech,
        reason: 'Short pause preserved for natural breathing',
      });
    } else {
      protectedRanges.push({
        ...r,
        startSec: Math.round(paddedStart * 100) / 100,
        endSec: Math.round(paddedEnd * 100) / 100,
        durationSec: Math.round((paddedEnd - paddedStart) * 100) / 100,
        touchesSpeech,
        reason: touchesSpeech ? 'Trimmed safely outside speech boundary' : r.reason,
      });
    }
  }

  return protectedRanges;
}

export async function detectSilenceViaFfmpeg(params: {
  sourcePath: string;
  durationSec: number;
  hasAudio: boolean;
  noiseDb?: number;
  minSilenceSec?: number;
  signal?: AbortSignal;
}): Promise<AutoEditorSilenceRange[]> {
  if (!params.hasAudio) return [];
  const noiseDb = Math.max(-60, Math.min(-15, params.noiseDb ?? -35));
  const minSilenceSec = Math.max(0.25, Math.min(3.0, params.minSilenceSec ?? 0.5));

  const { stderr } = await runMediaBinary(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      params.sourcePath,
      '-vn',
      '-af',
      `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
      '-f',
      'null',
      '-',
    ],
    { timeoutMs: Math.max(30_000, params.durationSec * 1000), signal: params.signal }
  );

  return parseSilenceDetectStderr(stderr, params.durationSec, noiseDb, minSilenceSec);
}

export async function detectSceneCutsViaFfmpeg(params: {
  sourcePath: string;
  durationSec: number;
  threshold?: number;
  signal?: AbortSignal;
}): Promise<AutoEditorSceneCut[]> {
  const thresh = Math.max(5, Math.min(40, params.threshold ?? 11));
  try {
    const { stderr } = await runMediaBinary(
      'ffmpeg',
      [
        '-hide_banner',
        '-i',
        params.sourcePath,
        '-vf',
        `scdet=threshold=${thresh}`,
        '-an',
        '-f',
        'null',
        '-',
      ],
      { timeoutMs: Math.max(40_000, params.durationSec * 1200), signal: params.signal }
    );

    const cuts: AutoEditorSceneCut[] = [];
    for (const line of stderr.split(/\r?\n/)) {
      const m = line.match(/lavfi\.scd\.score:\s*([0-9.]+),\s*lavfi\.scd\.time:\s*([0-9.]+)/i);
      if (m) {
        const timeSec = Math.round(Number(m[2]) * 100) / 100;
        const score = Math.round(Number(m[1]) * 10) / 10;
        if (timeSec > 0.25 && (cuts.length === 0 || timeSec - cuts[cuts.length - 1].timeSec >= 0.6)) {
          cuts.push({ timeSec, score, source: 'ffmpeg_scdet' });
        }
      }
    }
    return cuts.slice(0, 60);
  } catch {
    return [];
  }
}

export async function analyzeAudioMetricsViaFfmpeg(params: {
  sourcePath: string;
  durationSec: number;
  hasAudio: boolean;
  signal?: AbortSignal;
}): Promise<AutoEditorAudioMetrics> {
  if (!params.hasAudio) {
    return {
      hasAudio: false,
      meanVolumeDb: null,
      maxVolumeDb: null,
      noiseFloorEstimateDb: null,
      clippingDetected: false,
      qualityRating: 'no_audio',
      backgroundNoiseLevel: 'unknown',
      energyPeaksSec: [],
      source: 'unavailable',
    };
  }

  try {
    const { stderr } = await runMediaBinary(
      'ffmpeg',
      ['-hide_banner', '-i', params.sourcePath, '-vn', '-af', 'volumedetect', '-f', 'null', '-'],
      { timeoutMs: Math.max(25_000, params.durationSec * 900), signal: params.signal }
    );
    const meanMatch = stderr.match(/mean_volume:\s*(-?[0-9.]+)\s*dB/i);
    const maxMatch = stderr.match(/max_volume:\s*(-?[0-9.]+)\s*dB/i);
    const meanDb = meanMatch ? Number(meanMatch[1]) : null;
    const maxDb = maxMatch ? Number(maxMatch[1]) : null;
    const clippingDetected = maxDb !== null && maxDb >= -0.2;

    let qualityRating: AutoEditorAudioMetrics['qualityRating'] = 'good';
    let backgroundNoiseLevel: AutoEditorAudioMetrics['backgroundNoiseLevel'] = 'low';
    if (meanDb !== null && meanDb <= -52) {
      qualityRating = 'silent';
    } else if (meanDb !== null && maxDb !== null && maxDb - meanDb < 8 && meanDb > -24) {
      qualityRating = 'noisy';
      backgroundNoiseLevel = 'high';
    } else if (meanDb !== null && meanDb < -30) {
      qualityRating = 'fair';
      backgroundNoiseLevel = 'moderate';
    }

    return {
      hasAudio: true,
      meanVolumeDb: meanDb,
      maxVolumeDb: maxDb,
      noiseFloorEstimateDb: meanDb !== null ? Math.round((meanDb - 14) * 10) / 10 : null,
      clippingDetected,
      qualityRating,
      backgroundNoiseLevel,
      energyPeaksSec: [],
      source: 'ffmpeg_measured',
    };
  } catch {
    return {
      hasAudio: true,
      meanVolumeDb: null,
      maxVolumeDb: null,
      noiseFloorEstimateDb: null,
      clippingDetected: false,
      qualityRating: 'fair',
      backgroundNoiseLevel: 'unknown',
      energyPeaksSec: [],
      source: 'unavailable',
    };
  }
}
