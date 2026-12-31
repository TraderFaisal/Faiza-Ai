import { spawn } from 'node:child_process';
import fs from 'node:fs';
import type {
  VoiceStudioAspectRatio,
  VoiceStudioAudioProcessingOptions,
  VoiceStudioAudioProcessingReport,
  VoiceStudioMediaMetadata,
  VoiceStudioSilenceRange,
  VoiceStudioVideoQuality,
  VoiceStudioVideoResolution,
} from '../../types/voiceStudio.ts';
import {
  VOICE_STUDIO_WORK_DIR,
  ensureVoiceStudioDirs,
  generateStorageKey,
  resolveConfinedPath,
  safeUnlinkAbsolute,
} from './storagePaths.ts';
import { getResolvedBinaryPath, runMediaBinary } from '../media/ffmpegBinaries.ts';

export interface MediaProbeResult {
  durationSec: number;
  sampleRate: number | null;
  channels: number | null;
  audioCodec: string | null;
  videoCodec: string | null;
  width: number | null;
  height: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface AudioChunkSpec {
  index: number;
  filePath: string;
  startSec: number;
  durationSec: number;
  mimeType: string;
}

function runBinary(
  binary: 'ffmpeg' | 'ffprobe',
  args: string[],
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<{ stdout: string; stderr: string }> {
  return runMediaBinary(binary, args, options);
}

export function parseFfmpegProbeOutput(stderr: string): MediaProbeResult {
  let durationSec = 0;
  const durMatch = stderr.match(/Duration:\s*(\d{1,3}):(\d{2}):(\d{2}(?:\.\d+)?)/i);
  if (durMatch) {
    const h = Number(durMatch[1]);
    const m = Number(durMatch[2]);
    const s = Number(durMatch[3]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      durationSec = Math.round((h * 3600 + m * 60 + s) * 100) / 100;
    }
  }

  let hasVideo = false;
  let videoCodec: string | null = null;
  let width: number | null = null;
  let height: number | null = null;

  let hasAudio = false;
  let audioCodec: string | null = null;
  let sampleRate: number | null = null;
  let channels: number | null = null;

  for (const line of stderr.split(/\r?\n/)) {
    if (!hasVideo && /Stream\s+#\d+:\d+.*:\s*Video:/i.test(line)) {
      hasVideo = true;
      const codecMatch = line.match(/Video:\s*([a-zA-Z0-9_.-]+)/i);
      if (codecMatch) videoCodec = codecMatch[1].toLowerCase();
      const dimMatch = line.match(/\b(\d{2,5})x(\d{2,5})\b/);
      if (dimMatch) {
        const w = Number(dimMatch[1]);
        const h = Number(dimMatch[2]);
        if (w > 0 && h > 0) {
          width = w;
          height = h;
        }
      }
    }
    if (!hasAudio && /Stream\s+#\d+:\d+.*:\s*Audio:/i.test(line)) {
      hasAudio = true;
      const codecMatch = line.match(/Audio:\s*([a-zA-Z0-9_.-]+)/i);
      if (codecMatch) audioCodec = codecMatch[1].toLowerCase();
      const hzMatch = line.match(/\b(\d{4,6})\s*Hz\b/i);
      if (hzMatch) sampleRate = Number(hzMatch[1]) || null;
      if (/\bmono\b/i.test(line)) channels = 1;
      else if (/\bstereo\b/i.test(line)) channels = 2;
      else if (/\b5\.1\b/.test(line)) channels = 6;
      else if (/\b7\.1\b/.test(line)) channels = 8;
      else {
        const chMatch = line.match(/\b(\d+)\s*channels?\b/i);
        if (chMatch) channels = Number(chMatch[1]) || null;
      }
    }
  }

  return {
    durationSec,
    sampleRate,
    channels,
    audioCodec,
    videoCodec,
    width,
    height,
    hasVideo,
    hasAudio,
  };
}

export async function probeMediaFileViaFfmpeg(
  filePath: string,
  signal?: AbortSignal
): Promise<MediaProbeResult> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Media file not found on server for analysis: ${filePath}`);
  }
  const ffmpegPath = await getResolvedBinaryPath('ffmpeg');
  if (signal?.aborted) {
    throw new Error('Processing cancelled by user.');
  }

  const stderr = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const chunks: Buffer[] = [];
    const child = spawn(ffmpegPath, ['-hide_banner', '-i', filePath], {
      shell: false,
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    const cleanup = () => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('Processing cancelled by user.'));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('ffmpeg metadata probe timed out after 30s.'));
    }, 30_000);

    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    child.stderr?.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to execute ffmpeg (${ffmpegPath}): ${err.message}`));
    });
    child.on('close', () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
  });

  const parsed = parseFfmpegProbeOutput(stderr);
  if (!parsed.hasAudio && !parsed.hasVideo) {
    throw new Error(
      `Unable to read media streams from file using ffmpeg: ${stderr.slice(-300).trim() || 'Unsupported or corrupt media file.'}`
    );
  }
  return parsed;
}

export async function probeMediaFile(filePath: string, signal?: AbortSignal): Promise<MediaProbeResult> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Media file not found on server for analysis: ${filePath}`);
  }
  let stdout: string;
  try {
    const res = await runBinary(
      'ffprobe',
      ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeoutMs: 30_000, signal }
    );
    stdout = res.stdout;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isMissingFfprobe =
      /Failed to execute ffprobe|ffprobe.*(ENOENT|not found|unavailable)|No working ffprobe/i.test(msg);
    if (!isMissingFfprobe) {
      throw err;
    }
    console.warn(`[MediaProcessor] ffprobe unavailable (${msg}); probing real metadata via ffmpeg -i.`);
    return probeMediaFileViaFfmpeg(filePath, signal);
  }

  let parsed: {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      sample_rate?: string;
      channels?: number;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  } = {};

  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error('Could not parse media metadata from ffprobe.');
  }

  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const videoStream = streams.find((s) => s.codec_type === 'video');

  const durationCandidates = [
    Number(parsed.format?.duration),
    Number(audioStream?.duration),
    Number(videoStream?.duration),
  ].filter((n) => Number.isFinite(n) && n > 0);

  return {
    durationSec: durationCandidates[0] ? Math.round(durationCandidates[0] * 100) / 100 : 0,
    sampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) || null : null,
    channels: typeof audioStream?.channels === 'number' ? audioStream.channels : null,
    audioCodec: audioStream?.codec_name || null,
    videoCodec: videoStream?.codec_name || null,
    width: typeof videoStream?.width === 'number' ? videoStream.width : null,
    height: typeof videoStream?.height === 'number' ? videoStream.height : null,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
  };
}

/**
 * Generates a lightweight JPEG thumbnail data URL from a video file using FFmpeg.
 */
export async function extractVideoThumbnail(
  videoPath: string,
  durationSec: number,
  signal?: AbortSignal
): Promise<string | null> {
  ensureVoiceStudioDirs();
  const key = generateStorageKey('.jpg');
  const thumbPath = resolveConfinedPath(VOICE_STUDIO_WORK_DIR, key);
  const seekSec = durationSec > 2 ? Math.min(2, Math.max(0.2, durationSec * 0.15)) : 0;

  try {
    await runBinary(
      'ffmpeg',
      [
        '-y',
        '-ss',
        String(Math.round(seekSec * 100) / 100),
        '-i',
        videoPath,
        '-vframes',
        '1',
        '-vf',
        'scale=320:-2',
        '-q:v',
        '5',
        thumbPath,
      ],
      { timeoutMs: 20_000, signal }
    );
    if (!fs.existsSync(thumbPath)) return null;
    const buf = fs.readFileSync(thumbPath);
    if (buf.length < 100 || buf.length > 250_000) return null;
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch {
    return null;
  } finally {
    safeUnlinkAbsolute(thumbPath);
  }
}

/**
 * Detects real silence segments using FFmpeg silencedetect filter.
 */
export async function detectSilenceRanges(params: {
  inputPath: string;
  durationSec: number;
  thresholdDb?: number;
  minDurationSec?: number;
  signal?: AbortSignal;
}): Promise<VoiceStudioSilenceRange[]> {
  const db = Math.max(-60, Math.min(-10, Number(params.thresholdDb ?? -32)));
  const minDur = Math.max(0.2, Math.min(10, Number(params.minDurationSec ?? 0.7)));

  const { stderr } = await runBinary(
    'ffmpeg',
    [
      '-i',
      params.inputPath,
      '-vn',
      '-af',
      `silencedetect=noise=${db}dB:d=${minDur}`,
      '-f',
      'null',
      '-',
    ],
    { timeoutMs: 90_000, signal: params.signal }
  );

  const ranges: VoiceStudioSilenceRange[] = [];
  let pendingStart: number | null = null;
  const lines = stderr.split(/\r?\n/);

  for (const line of lines) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      pendingStart = Number(startMatch[1]);
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (endMatch) {
      const endSec = Math.round(Number(endMatch[1]) * 100) / 100;
      const durSec = Math.round(Number(endMatch[2]) * 100) / 100;
      const startSec =
        pendingStart !== null ? Math.round(pendingStart * 100) / 100 : Math.max(0, Math.round((endSec - durSec) * 100) / 100);
      if (durSec > 0) {
        ranges.push({ startSec, endSec, durationSec: durSec });
      }
      pendingStart = null;
    }
  }

  if (pendingStart !== null && params.durationSec > pendingStart + minDur) {
    const startSec = Math.round(pendingStart * 100) / 100;
    const endSec = Math.round(params.durationSec * 100) / 100;
    ranges.push({
      startSec,
      endSec,
      durationSec: Math.round((endSec - startSec) * 100) / 100,
    });
  }

  return ranges;
}

export async function analyzeAudioProcessingReport(params: {
  inputPath: string;
  durationSec: number;
  options: VoiceStudioAudioProcessingOptions;
  signal?: AbortSignal;
}): Promise<VoiceStudioAudioProcessingReport> {
  const silenceRanges = params.options.detectSilence
    ? await detectSilenceRanges({
        inputPath: params.inputPath,
        durationSec: params.durationSec,
        thresholdDb: params.options.silenceThresholdDb,
        minDurationSec: params.options.minSilenceDurationSec,
        signal: params.signal,
      })
    : [];

  const totalSilenceSec = Math.round(
    silenceRanges.reduce((acc, r) => acc + r.durationSec, 0) * 100
  ) / 100;

  return {
    applied: params.options,
    silenceRanges,
    speechSegmentsCount: Math.max(1, silenceRanges.length + (params.durationSec > totalSilenceSec ? 1 : 0)),
    totalSilenceSec,
    trimmedDurationSec: params.options.autoTrimSilence
      ? Math.max(0.5, Math.round((params.durationSec - totalSilenceSec) * 100) / 100)
      : null,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Extracts normalized mono 16kHz MP3 audio suitable for STT upload.
 * Applies optional FFmpeg audio-enhancement filters on the derived copy only (original file is NEVER modified).
 */
export async function extractNormalizedAudio(
  inputPath: string,
  signal?: AbortSignal,
  audioProcessing?: Partial<VoiceStudioAudioProcessingOptions>
): Promise<{ storageKey: string; filePath: string; sizeBytes: number; mimeType: string; durationSec: number }> {
  ensureVoiceStudioDirs();
  const storageKey = generateStorageKey('.mp3');
  const outputPath = resolveConfinedPath(VOICE_STUDIO_WORK_DIR, storageKey);

  const filters: string[] = [];
  if (audioProcessing?.noiseReduction) {
    filters.push('afftdn=nf=-25');
  }
  if (audioProcessing?.voiceEnhancement) {
    filters.push('highpass=f=80', 'lowpass=f=7600', 'acompressor=threshold=-20dB:ratio=3:attack=20:release=250');
  }
  if (audioProcessing?.normalization) {
    filters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
  }
  if (audioProcessing?.autoTrimSilence) {
    const db = Math.max(-60, Math.min(-10, Number(audioProcessing.silenceThresholdDb ?? -32)));
    const minDur = Math.max(0.3, Math.min(5, Number(audioProcessing.minSilenceDurationSec ?? 0.8)));
    filters.push(`silenceremove=start_periods=1:start_threshold=${db}dB:stop_periods=-1:stop_duration=${minDur}:stop_threshold=${db}dB`);
  }

  const args: string[] = ['-y', '-i', inputPath, '-vn'];
  if (filters.length > 0) {
    args.push('-af', filters.join(','));
  }
  args.push('-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '48k', outputPath);

  try {
    await runBinary('ffmpeg', args, { timeoutMs: 240_000, signal });
    const stat = fs.statSync(outputPath);
    if (stat.size <= 0) {
      throw new Error('Extracted audio file is empty.');
    }
    const probe = await probeMediaFile(outputPath, signal).catch((err) => {
      console.warn('[MediaProcessor] Extracted audio probe warning:', err instanceof Error ? err.message : err);
      return { durationSec: 0 };
    });
    return {
      storageKey,
      filePath: outputPath,
      sizeBytes: stat.size,
      mimeType: 'audio/mp3',
      durationSec: probe.durationSec || 0,
    };
  } catch (err) {
    safeUnlinkAbsolute(outputPath);
    throw err;
  }
}

/**
 * Computes real normalized waveform amplitude peaks (0.06..1.0) from decoded 4kHz mono s16le PCM.
 */
export async function computeWaveformPeaks(
  inputPath: string,
  bars = 140,
  signal?: AbortSignal
): Promise<number[]> {
  const targetBars = Math.max(24, Math.min(300, Math.floor(bars)));
  const fallback = Array.from({ length: targetBars }, () => 0.12);
  let ffmpegPath: string;
  try {
    ffmpegPath = await getResolvedBinaryPath('ffmpeg');
  } catch (err) {
    console.warn('[MediaProcessor] Skipping waveform peaks:', err instanceof Error ? err.message : err);
    return fallback;
  }

  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(fallback);
      return;
    }

    const child = spawn(
      ffmpegPath,
      ['-v', 'error', '-i', inputPath, '-vn', '-ac', '1', '-ar', '4000', '-f', 's16le', 'pipe:1'],
      { shell: false, stdio: ['ignore', 'pipe', 'ignore'] }
    );

    const samples: number[] = [];
    const maxSamples = 4000 * 60 * 30;
    let carry: Buffer | null = null;
    let settled = false;

    const finish = (vals: number[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(vals);
    };

    const onAbort = () => {
      child.kill('SIGKILL');
      finish(fallback);
    };

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(fallback);
    }, 30_000);

    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    child.stdout.on('data', (chunk: Buffer) => {
      if (samples.length >= maxSamples) return;
      let buf = carry ? Buffer.concat([carry, chunk]) : chunk;
      const evenLen = buf.length - (buf.length % 2);
      if (evenLen < buf.length) {
        carry = buf.subarray(evenLen);
        buf = buf.subarray(0, evenLen);
      } else {
        carry = null;
      }
      for (let i = 0; i < buf.length - 1; i += 16) {
        const amp = Math.abs(buf.readInt16LE(i)) / 32768;
        samples.push(amp);
        if (samples.length >= maxSamples) break;
      }
    });

    child.on('error', () => finish(fallback));
    child.on('close', () => {
      if (samples.length < 4) {
        finish(fallback);
        return;
      }
      const bucketSize = samples.length / targetBars;
      const peaks: number[] = [];
      let maxPeak = 0.001;
      for (let b = 0; b < targetBars; b++) {
        const start = Math.floor(b * bucketSize);
        const end = Math.min(samples.length, Math.floor((b + 1) * bucketSize) + 1);
        let peak = 0;
        for (let i = start; i < end; i++) {
          if (samples[i] > peak) peak = samples[i];
        }
        peaks.push(peak);
        if (peak > maxPeak) maxPeak = peak;
      }
      const normalized = peaks.map((p) => {
        const scaled = Math.pow(p / maxPeak, 0.85);
        return Math.round(Math.max(0.06, Math.min(1, scaled)) * 1000) / 1000;
      });
      finish(normalized);
    });
  });
}

export async function splitAudioIntoChunks(params: {
  audioPath: string;
  totalDurationSec: number;
  chunkDurationSec?: number;
  signal?: AbortSignal;
}): Promise<AudioChunkSpec[]> {
  ensureVoiceStudioDirs();
  const chunkSec = Math.max(60, Math.min(600, Math.floor(params.chunkDurationSec ?? 240)));

  if (params.totalDurationSec <= chunkSec + 15) {
    return [
      {
        index: 0,
        filePath: params.audioPath,
        startSec: 0,
        durationSec: Math.max(0.1, params.totalDurationSec),
        mimeType: 'audio/mp3',
      },
    ];
  }

  const totalChunks = Math.ceil(params.totalDurationSec / chunkSec);
  const chunks: AudioChunkSpec[] = [];

  try {
    for (let i = 0; i < totalChunks; i++) {
      if (params.signal?.aborted) {
        throw new Error('Processing cancelled by user.');
      }
      const startSec = i * chunkSec;
      const durSec = Math.min(chunkSec, Math.max(0.5, params.totalDurationSec - startSec));
      const key = generateStorageKey('.mp3');
      const chunkPath = resolveConfinedPath(VOICE_STUDIO_WORK_DIR, key);

      await runBinary(
        'ffmpeg',
        [
          '-y',
          '-ss',
          String(startSec),
          '-t',
          String(durSec),
          '-i',
          params.audioPath,
          '-vn',
          '-ac',
          '1',
          '-ar',
          '16000',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '48k',
          chunkPath,
        ],
        { timeoutMs: 120_000, signal: params.signal }
      );

      chunks.push({
        index: i,
        filePath: chunkPath,
        startSec,
        durationSec: durSec,
        mimeType: 'audio/mp3',
      });
    }
    return chunks;
  } catch (err) {
    for (const c of chunks) {
      if (c.filePath !== params.audioPath) {
        safeUnlinkAbsolute(c.filePath);
      }
    }
    throw err;
  }
}

function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}

export function resolveOutputDimensions(params: {
  aspectRatio: VoiceStudioAspectRatio;
  resolution: VoiceStudioVideoResolution;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
}): { width: number; height: number } {
  const shortEdge =
    params.resolution === '1080p' ? 1080 : params.resolution === '480p' ? 480 : 720;

  if (params.aspectRatio === '9:16') {
    const w = shortEdge;
    const h = Math.round((w * 16) / 9 / 2) * 2;
    return { width: w, height: h };
  }
  if (params.aspectRatio === '1:1') {
    const s = Math.round(shortEdge / 2) * 2;
    return { width: s, height: s };
  }
  if (params.aspectRatio === '16:9') {
    const h = shortEdge;
    const w = Math.round((h * 16) / 9 / 2) * 2;
    return { width: w, height: h };
  }
  if (params.sourceWidth && params.sourceHeight) {
    const sw = Math.round(params.sourceWidth / 2) * 2;
    const sh = Math.round(params.sourceHeight / 2) * 2;
    return { width: Math.max(320, sw), height: Math.max(180, sh) };
  }
  const h = shortEdge;
  const w = Math.round((h * 16) / 9 / 2) * 2;
  return { width: w, height: h };
}

/**
 * Burns styled ASS subtitles onto video (or renders captioned MP4 from audio)
 * with aspect ratio (9:16 / 16:9 / 1:1 / original), resolution, quality, and optional clip trim.
 */
export async function burnCaptionsIntoVideo(params: {
  mediaPath: string;
  assPath: string;
  outputPath: string;
  hasVideo: boolean;
  durationSec: number;
  aspectRatio?: VoiceStudioAspectRatio;
  resolution?: VoiceStudioVideoResolution;
  quality?: VoiceStudioVideoQuality;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  clipStartSec?: number | null;
  clipEndSec?: number | null;
  signal?: AbortSignal;
}): Promise<{ sizeBytes: number; width: number; height: number }> {
  const escapedAss = escapeFfmpegFilterPath(params.assPath);
  const fontsDir = '/usr/share/fonts/truetype/noto';
  const fontsArg = fs.existsSync(fontsDir) ? `:fontsdir=${escapeFfmpegFilterPath(fontsDir)}` : '';

  const dims = resolveOutputDimensions({
    aspectRatio: params.aspectRatio || 'original',
    resolution: params.resolution || '720p',
    sourceWidth: params.sourceWidth,
    sourceHeight: params.sourceHeight,
  });

  const crf = params.quality === 'high' ? '19' : '23';
  const preset = params.quality === 'high' ? 'fast' : 'veryfast';

  const trimArgs: string[] = [];
  const hasClip =
    typeof params.clipStartSec === 'number' &&
    typeof params.clipEndSec === 'number' &&
    params.clipEndSec > params.clipStartSec;
  if (hasClip) {
    trimArgs.push(
      '-ss',
      String(Math.max(0, params.clipStartSec!)),
      '-t',
      String(Math.max(0.5, params.clipEndSec! - params.clipStartSec!))
    );
  }

  const clipDuration = hasClip
    ? Math.max(0.5, params.clipEndSec! - params.clipStartSec!)
    : Math.max(1, params.durationSec);

  const scaleAndPad =
    params.aspectRatio && params.aspectRatio !== 'original'
      ? `scale=${dims.width}:${dims.height}:force_original_aspect_ratio=decrease,pad=${dims.width}:${dims.height}:(ow-iw)/2:(oh-ih)/2:color=0x0b0f0d,`
      : '';

  const args: string[] = params.hasVideo
    ? [
        '-y',
        ...trimArgs,
        '-i',
        params.mediaPath,
        '-vf',
        `${scaleAndPad}ass=${escapedAss}${fontsArg}`,
        '-c:v',
        'libx264',
        '-preset',
        preset,
        '-crf',
        crf,
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        params.quality === 'high' ? '160k' : '128k',
        '-movflags',
        '+faststart',
        params.outputPath,
      ]
    : [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=0x0b0f0d:s=${dims.width}x${dims.height}:r=25:d=${clipDuration}`,
        ...trimArgs,
        '-i',
        params.mediaPath,
        '-vf',
        `ass=${escapedAss}${fontsArg}`,
        '-c:v',
        'libx264',
        '-preset',
        preset,
        '-crf',
        crf,
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        params.quality === 'high' ? '160k' : '128k',
        '-shortest',
        '-movflags',
        '+faststart',
        params.outputPath,
      ];

  await runBinary('ffmpeg', args, { timeoutMs: 360_000, signal: params.signal });
  const stat = fs.statSync(params.outputPath);
  if (stat.size <= 0) {
    throw new Error('Caption-burned video output was empty.');
  }
  return { sizeBytes: stat.size, width: dims.width, height: dims.height };
}

/**
 * Embeds a toggleable soft subtitle track (mov_text) into an MP4 container.
 */
export async function embedSoftSubtitlesIntoVideo(params: {
  mediaPath: string;
  srtPath: string;
  outputPath: string;
  hasVideo: boolean;
  durationSec: number;
  language?: string | null;
  signal?: AbortSignal;
}): Promise<{ sizeBytes: number }> {
  const langCode = (params.language || 'und').slice(0, 3).toLowerCase();
  const args: string[] = params.hasVideo
    ? [
        '-y',
        '-i',
        params.mediaPath,
        '-i',
        params.srtPath,
        '-c:v',
        'copy',
        '-c:a',
        'copy',
        '-c:s',
        'mov_text',
        '-metadata:s:s:0',
        `language=${langCode}`,
        '-movflags',
        '+faststart',
        params.outputPath,
      ]
    : [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=c=0x0b0f0d:s=1280x720:r=10:d=${Math.max(1, params.durationSec)}`,
        '-i',
        params.mediaPath,
        '-i',
        params.srtPath,
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-c:s',
        'mov_text',
        '-metadata:s:s:0',
        `language=${langCode}`,
        '-shortest',
        '-movflags',
        '+faststart',
        params.outputPath,
      ];

  await runBinary('ffmpeg', args, { timeoutMs: 240_000, signal: params.signal });
  const stat = fs.statSync(params.outputPath);
  if (stat.size <= 0) {
    throw new Error('Soft-subtitle MP4 output was empty.');
  }
  return { sizeBytes: stat.size };
}

export async function buildMediaMetadata(params: {
  filePath: string;
  originalFilename: string;
  mimeType: string;
  extension: string;
  mediaKind: 'audio' | 'video';
  sizeBytes: number;
  signal?: AbortSignal;
}): Promise<{ media: VoiceStudioMediaMetadata; thumbnailDataUrl: string | null }> {
  const probe = await probeMediaFile(params.filePath, params.signal);
  if (!probe.hasAudio) {
    throw new Error('No audio track detected in the uploaded file. Please upload media containing speech/audio.');
  }
  const [waveformPeaks, thumbnailDataUrl] = await Promise.all([
    computeWaveformPeaks(params.filePath, 140, params.signal),
    probe.hasVideo
      ? extractVideoThumbnail(params.filePath, probe.durationSec, params.signal)
      : Promise.resolve(null),
  ]);

  return {
    media: {
      originalFilename: params.originalFilename,
      mimeType: params.mimeType,
      extension: params.extension,
      mediaKind: probe.hasVideo ? 'video' : params.mediaKind,
      sizeBytes: params.sizeBytes,
      durationSec: probe.durationSec,
      sampleRate: probe.sampleRate,
      channels: probe.channels,
      audioCodec: probe.audioCodec,
      videoCodec: probe.videoCodec,
      width: probe.width,
      height: probe.height,
      hasVideo: probe.hasVideo,
      hasAudio: probe.hasAudio,
      waveformPeaks,
    },
    thumbnailDataUrl,
  };
}
