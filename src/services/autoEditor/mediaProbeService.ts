import fs from 'node:fs';
import path from 'node:path';
import type {
  AutoEditorMediaProbe,
  AutoEditorOrientation,
  AutoEditorQualityReport,
} from '../../types/autoEditor.ts';
import { runMediaBinary } from '../media/ffmpegBinaries.ts';
import {
  AUTO_EDITOR_KEYFRAMES_DIR,
  AUTO_EDITOR_PROXIES_DIR,
  ensureAutoEditorDirs,
  generateSafeAssetKey,
  resolveConfinedAutoEditorPath,
} from './storageAdapter.ts';

function parseRationalFps(raw: unknown): number {
  if (typeof raw !== 'string') return 30;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const n = Number(parts[0]);
    const d = Number(parts[1]);
    if (Number.isFinite(n) && Number.isFinite(d) && d > 0) {
      return Math.round((n / d) * 100) / 100;
    }
  }
  const v = Number(raw);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 30;
}

function resolveOrientation(w: number, h: number): AutoEditorOrientation {
  if (w <= 0 || h <= 0) return 'landscape';
  if (Math.abs(w - h) <= Math.max(w, h) * 0.05) return 'square';
  return h > w ? 'portrait' : 'landscape';
}

export function extractRotationFromStream(stream: Record<string, unknown>): number {
  const tags = stream.tags as Record<string, unknown> | undefined;
  if (tags && tags.rotate !== undefined) {
    const n = Number(tags.rotate);
    if (Number.isFinite(n)) return ((Math.round(n) % 360) + 360) % 360;
  }
  const sideData = stream.side_data_list as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(sideData)) {
    for (const item of sideData) {
      if (typeof item.rotation === 'number' && Number.isFinite(item.rotation)) {
        return ((Math.round(item.rotation) % 360) + 360) % 360;
      }
    }
  }
  return 0;
}

export async function probeVideoFile(
  filePath: string,
  signal?: AbortSignal
): Promise<AutoEditorMediaProbe> {
  if (!fs.existsSync(filePath)) {
    return {
      valid: false,
      error: 'Media file not found on disk.',
      containerFormat: null,
      durationSec: 0,
      sizeBytes: 0,
      bitRate: null,
      hasVideo: false,
      hasAudio: false,
      videoCodec: null,
      audioCodec: null,
      width: 0,
      height: 0,
      rotation: 0,
      displayWidth: 0,
      displayHeight: 0,
      orientation: 'landscape',
      fps: 0,
      isVariableFrameRate: false,
      pixelFormat: null,
      audioSampleRate: null,
      audioChannels: null,
      source: 'ffprobe',
    };
  }

  const stat = fs.statSync(filePath);
  if (stat.size <= 0) {
    return {
      valid: false,
      error: 'Uploaded file is empty (0 bytes).',
      containerFormat: null,
      durationSec: 0,
      sizeBytes: 0,
      bitRate: null,
      hasVideo: false,
      hasAudio: false,
      videoCodec: null,
      audioCodec: null,
      width: 0,
      height: 0,
      rotation: 0,
      displayWidth: 0,
      displayHeight: 0,
      orientation: 'landscape',
      fps: 0,
      isVariableFrameRate: false,
      pixelFormat: null,
      audioSampleRate: null,
      audioChannels: null,
      source: 'ffprobe',
    };
  }

  try {
    const { stdout } = await runMediaBinary(
      'ffprobe',
      ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeoutMs: 25_000, signal }
    );
    const json = JSON.parse(stdout || '{}') as {
      format?: Record<string, unknown>;
      streams?: Array<Record<string, unknown>>;
    };
    const streams = Array.isArray(json.streams) ? json.streams : [];
    const vStream =
      streams.find(
        (s) =>
          s.codec_type === 'video' &&
          s.disposition &&
          (s.disposition as Record<string, unknown>).attached_pic !== 1
      ) || streams.find((s) => s.codec_type === 'video');
    const aStream = streams.find((s) => s.codec_type === 'audio');

    const format = json.format || {};
    const durationRaw = Number(format.duration ?? vStream?.duration ?? aStream?.duration ?? 0);
    const durationSec = Number.isFinite(durationRaw) && durationRaw > 0 ? Math.round(durationRaw * 1000) / 1000 : 0;
    const width = Number(vStream?.width || 0);
    const height = Number(vStream?.height || 0);
    const rotation = vStream ? extractRotationFromStream(vStream) : 0;
    const rotated = rotation === 90 || rotation === 270;
    const displayWidth = rotated ? height : width;
    const displayHeight = rotated ? width : height;

    const avgFps = vStream ? parseRationalFps(vStream.avg_frame_rate) : 0;
    const rFps = vStream ? parseRationalFps(vStream.r_frame_rate) : 0;
    const isVariableFrameRate = Boolean(vStream && avgFps > 0 && rFps > 0 && Math.abs(avgFps - rFps) > 1.5);

    const hasVideo = Boolean(vStream && width > 0 && height > 0);
    const hasAudio = Boolean(aStream);

    if (!hasVideo && !hasAudio) {
      return {
        valid: false,
        error: 'File contains no readable video or audio streams (may be corrupted).',
        containerFormat: typeof format.format_name === 'string' ? format.format_name : null,
        durationSec,
        sizeBytes: stat.size,
        bitRate: Number(format.bit_rate || 0) || null,
        hasVideo: false,
        hasAudio: false,
        videoCodec: null,
        audioCodec: null,
        width: 0,
        height: 0,
        rotation: 0,
        displayWidth: 0,
        displayHeight: 0,
        orientation: 'landscape',
        fps: 0,
        isVariableFrameRate: false,
        pixelFormat: null,
        audioSampleRate: null,
        audioChannels: null,
        source: 'ffprobe',
      };
    }

    return {
      valid: durationSec > 0,
      error: durationSec > 0 ? null : 'Could not determine media duration (file may be truncated or corrupted).',
      containerFormat: typeof format.format_name === 'string' ? format.format_name : null,
      durationSec,
      sizeBytes: stat.size,
      bitRate: Number(format.bit_rate || 0) || null,
      hasVideo,
      hasAudio,
      videoCodec: typeof vStream?.codec_name === 'string' ? vStream.codec_name.toLowerCase() : null,
      audioCodec: typeof aStream?.codec_name === 'string' ? aStream.codec_name.toLowerCase() : null,
      width,
      height,
      rotation,
      displayWidth,
      displayHeight,
      orientation: resolveOrientation(displayWidth, displayHeight),
      fps: avgFps || rFps || 30,
      isVariableFrameRate,
      pixelFormat: typeof vStream?.pix_fmt === 'string' ? vStream.pix_fmt : null,
      audioSampleRate: aStream?.sample_rate ? Number(aStream.sample_rate) || null : null,
      audioChannels: aStream?.channels ? Number(aStream.channels) || null : null,
      source: 'ffprobe',
    };
  } catch (err) {
    return {
      valid: false,
      error:
        err instanceof Error
          ? `Corrupted or unsupported media file: ${err.message.slice(0, 220)}`
          : 'Invalid media file.',
      containerFormat: null,
      durationSec: 0,
      sizeBytes: stat.size,
      bitRate: null,
      hasVideo: false,
      hasAudio: false,
      videoCodec: null,
      audioCodec: null,
      width: 0,
      height: 0,
      rotation: 0,
      displayWidth: 0,
      displayHeight: 0,
      orientation: 'landscape',
      fps: 0,
      isVariableFrameRate: false,
      pixelFormat: null,
      audioSampleRate: null,
      audioChannels: null,
      source: 'ffprobe',
    };
  }
}

export async function generatePreviewProxy(params: {
  sourcePath: string;
  durationSec: number;
  hasAudio: boolean;
  signal?: AbortSignal;
}): Promise<{ storageKey: string; fullPath: string; sizeBytes: number }> {
  ensureAutoEditorDirs();
  const storageKey = generateSafeAssetKey('.mp4');
  const fullPath = resolveConfinedAutoEditorPath(AUTO_EDITOR_PROXIES_DIR, storageKey);
  const args = [
    '-y',
    '-hide_banner',
    '-i',
    params.sourcePath,
    '-vf',
    'scale=w=min(640\\,iw):h=-2,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '29',
    '-g',
    '30',
    ...(params.hasAudio ? ['-c:a', 'aac', '-b:a', '96k'] : ['-an']),
    '-movflags',
    '+faststart',
    fullPath,
  ];
  await runMediaBinary('ffmpeg', args, { timeoutMs: Math.max(90_000, params.durationSec * 3000), signal: params.signal });
  const stat = fs.statSync(fullPath);
  return { storageKey, fullPath, sizeBytes: stat.size };
}

export async function extractKeyframesForVision(params: {
  sourcePath: string;
  durationSec: number;
  timestampsSec: number[];
  maxFrames?: number;
  signal?: AbortSignal;
}): Promise<Array<{ timeSec: number; filePath: string; mimeType: 'image/jpeg' }>> {
  ensureAutoEditorDirs();
  const maxFrames = Math.max(1, Math.min(16, params.maxFrames ?? 12));
  const uniqueTs = Array.from(
    new Set(
      params.timestampsSec.map((t) =>
        Math.max(0.05, Math.min(Math.max(0.1, params.durationSec - 0.1), Number(t.toFixed(2))))
      )
    )
  )
    .sort((a, b) => a - b)
    .slice(0, maxFrames);

  if (uniqueTs.length === 0) {
    const step = Math.max(0.5, params.durationSec / Math.min(maxFrames, Math.max(3, Math.ceil(params.durationSec / 4))));
    for (let t = 0.2; t < params.durationSec - 0.1 && uniqueTs.length < maxFrames; t += step) {
      uniqueTs.push(Number(t.toFixed(2)));
    }
    if (uniqueTs.length === 0) uniqueTs.push(0.1);
  }

  const out: Array<{ timeSec: number; filePath: string; mimeType: 'image/jpeg' }> = [];
  for (const t of uniqueTs) {
    if (params.signal?.aborted) break;
    const key = generateSafeAssetKey('.jpg');
    const outPath = resolveConfinedAutoEditorPath(AUTO_EDITOR_KEYFRAMES_DIR, key);
    try {
      await runMediaBinary(
        'ffmpeg',
        [
          '-y',
          '-hide_banner',
          '-ss',
          String(t),
          '-i',
          params.sourcePath,
          '-frames:v',
          '1',
          '-vf',
          'scale=w=min(640\\,iw):h=-2',
          '-q:v',
          '5',
          outPath,
        ],
        { timeoutMs: 20_000, signal: params.signal }
      );
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
        out.push({ timeSec: t, filePath: outPath, mimeType: 'image/jpeg' });
      }
    } catch {
      // skip single unreadable frame cleanly
    }
  }
  return out;
}

export async function validateRenderedVideo(params: {
  outputPath: string;
  expectedWidth: number;
  expectedHeight: number;
  expectedDurationSec: number;
  expectedAudio: boolean;
  signal?: AbortSignal;
}): Promise<AutoEditorQualityReport> {
  const checkedAt = new Date().toISOString();
  const issues: string[] = [];

  if (!fs.existsSync(params.outputPath)) {
    return {
      passed: false,
      checkedAt,
      fileExists: false,
      fileSizeBytes: 0,
      containerValid: false,
      videoCodec: null,
      audioCodec: null,
      width: 0,
      height: 0,
      expectedWidth: params.expectedWidth,
      expectedHeight: params.expectedHeight,
      durationSec: 0,
      expectedDurationSec: params.expectedDurationSec,
      durationDriftSec: params.expectedDurationSec,
      audioVideoSyncDeltaSec: null,
      blackFrameRatio: null,
      hasAudio: false,
      expectedAudio: params.expectedAudio,
      accessible: false,
      issues: ['Rendered output file does not exist on disk.'],
    };
  }

  const stat = fs.statSync(params.outputPath);
  const probe = await probeVideoFile(params.outputPath, params.signal);
  if (!probe.valid || !probe.hasVideo) {
    issues.push(probe.error || 'Rendered file failed FFprobe integrity check.');
  }

  const resMatch =
    Math.abs(probe.width - params.expectedWidth) <= 2 &&
    Math.abs(probe.height - params.expectedHeight) <= 2;
  if (probe.hasVideo && !resMatch) {
    issues.push(
      `Resolution mismatch: got ${probe.width}x${probe.height}, expected ${params.expectedWidth}x${params.expectedHeight}.`
    );
  }

  const durationDriftSec = Math.round(Math.abs(probe.durationSec - params.expectedDurationSec) * 100) / 100;
  if (
    probe.durationSec > 0 &&
    params.expectedDurationSec > 0 &&
    durationDriftSec > Math.max(1.2, params.expectedDurationSec * 0.12)
  ) {
    issues.push(
      `Duration drift too large: output ${probe.durationSec.toFixed(2)}s vs expected ${params.expectedDurationSec.toFixed(2)}s.`
    );
  }

  if (params.expectedAudio && !probe.hasAudio) {
    issues.push('Expected audio stream is missing in rendered output.');
  }

  let audioVideoSyncDeltaSec: number | null = null;
  if (probe.hasVideo && probe.hasAudio) {
    try {
      const { stdout } = await runMediaBinary(
        'ffprobe',
        ['-v', 'error', '-print_format', 'json', '-show_entries', 'stream=codec_type,duration', params.outputPath],
        { timeoutMs: 15_000, signal: params.signal }
      );
      const parsed = JSON.parse(stdout || '{}') as { streams?: Array<{ codec_type?: string; duration?: string }> };
      const vDur = Number(parsed.streams?.find((s) => s.codec_type === 'video')?.duration || probe.durationSec);
      const aDur = Number(parsed.streams?.find((s) => s.codec_type === 'audio')?.duration || probe.durationSec);
      if (Number.isFinite(vDur) && Number.isFinite(aDur)) {
        audioVideoSyncDeltaSec = Math.round(Math.abs(vDur - aDur) * 1000) / 1000;
        if (audioVideoSyncDeltaSec > 0.75) {
          issues.push(`Audio/video sync drift detected (${audioVideoSyncDeltaSec.toFixed(2)}s).`);
        }
      }
    } catch {
      // non-fatal
    }
  }

  let blackFrameRatio: number | null = null;
  if (probe.hasVideo && probe.durationSec > 0 && probe.durationSec <= 180) {
    try {
      const { stderr } = await runMediaBinary(
        'ffmpeg',
        ['-hide_banner', '-i', params.outputPath, '-vf', 'blackdetect=d=0.5:pix_th=0.05', '-an', '-f', 'null', '-'],
        { timeoutMs: 30_000, signal: params.signal }
      );
      let totalBlack = 0;
      const re = /black_duration:([0-9.]+)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(stderr)) !== null) {
        totalBlack += Number(m[1]) || 0;
      }
      blackFrameRatio = Math.round(Math.min(1, totalBlack / probe.durationSec) * 1000) / 1000;
      if (blackFrameRatio > 0.65) {
        issues.push(`Warning: ${Math.round(blackFrameRatio * 100)}% of rendered video appears black.`);
      }
    } catch {
      // ignore non-critical scan timeout
    }
  }

  const passed =
    stat.size > 1000 &&
    probe.valid &&
    probe.hasVideo &&
    resMatch &&
    (!params.expectedAudio || probe.hasAudio) &&
    (blackFrameRatio === null || blackFrameRatio <= 0.85);

  return {
    passed,
    checkedAt,
    fileExists: true,
    fileSizeBytes: stat.size,
    containerValid: probe.valid,
    videoCodec: probe.videoCodec,
    audioCodec: probe.audioCodec,
    width: probe.width,
    height: probe.height,
    expectedWidth: params.expectedWidth,
    expectedHeight: params.expectedHeight,
    durationSec: probe.durationSec,
    expectedDurationSec: params.expectedDurationSec,
    durationDriftSec,
    audioVideoSyncDeltaSec,
    blackFrameRatio,
    hasAudio: probe.hasAudio,
    expectedAudio: params.expectedAudio,
    accessible: (() => {
      try {
        fs.accessSync(params.outputPath, fs.constants.R_OK);
        return true;
      } catch {
        return false;
      }
    })(),
    issues,
  };
}

export function getVideoFileBasename(fullPath: string): string {
  return path.basename(fullPath);
}
