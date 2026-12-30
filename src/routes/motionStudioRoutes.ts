import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type Response } from 'express';
import multer from 'multer';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { hasBengaliSystemFont } from '../services/voiceStudio/exportService.ts';
import {
  formatContentDisposition,
  generateStorageKey,
  resolveConfinedPath,
  safeUnlinkAbsolute,
  sanitizeDownloadFilename,
} from '../services/voiceStudio/storagePaths.ts';
import { executeProviderCompletion } from '../services/multiAgent/providerHub.ts';
import { MOTION_V2_PRESETS } from '../services/motionStudio/motionV2Presets.ts';
import {
  getMediaEngineDiagnostics,
  getResolvedBinaryPath,
} from '../services/media/ffmpegBinaries.ts';
import type {
  MotionAspectRatio,
  MotionCapabilities,
  MotionExportQuality,
  MotionExportResolution,
} from '../types/motionStudio.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const MOTION_STUDIO_BASE_DIR = path.resolve(os.tmpdir(), 'faiza-motion-studio');
const MOTION_UPLOADS_DIR = path.join(MOTION_STUDIO_BASE_DIR, 'uploads');
const MOTION_EXPORTS_DIR = path.join(MOTION_STUDIO_BASE_DIR, 'exports');

const MOTION_MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB
const ALLOWED_VIDEO_EXTS = new Set(['.webm', '.mp4', '.mov', '.mkv']);
const ALLOWED_MIME_PREFIXES = ['video/', 'application/octet-stream'];

function ensureMotionDirs(): void {
  for (const dir of [MOTION_STUDIO_BASE_DIR, MOTION_UPLOADS_DIR, MOTION_EXPORTS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

async function getBinaryAvailability(): Promise<{
  ffmpeg: boolean;
  ffprobe: boolean;
  ffmpegPath: string | null;
  ffprobePath: string | null;
  ffmpegVersion: string | null;
  ffprobeVersion: string | null;
  ffmpegSource: string;
  ffprobeSource: string;
}> {
  const diag = await getMediaEngineDiagnostics(false);
  return {
    ffmpeg: diag.ffmpeg.available,
    ffprobe: diag.ffprobe.available,
    ffmpegPath: diag.ffmpeg.path,
    ffprobePath: diag.ffprobe.path,
    ffmpegVersion: diag.ffmpeg.version,
    ffprobeVersion: diag.ffprobe.version,
    ffmpegSource: diag.ffmpeg.source,
    ffprobeSource: diag.ffprobe.source,
  };
}

function parseResolution(raw: unknown): MotionExportResolution {
  if (raw === '720p' || raw === '1080p' || raw === '1440p' || raw === '4k') return raw;
  return '1080p';
}

function parseAspectRatio(raw: unknown): MotionAspectRatio {
  if (raw === '9:16' || raw === '16:9' || raw === '1:1' || raw === '4:5') return raw;
  return '9:16';
}

function parseQuality(raw: unknown): MotionExportQuality {
  if (raw === 'draft' || raw === 'standard' || raw === 'high') return raw;
  return 'standard';
}

function parseFps(raw: unknown): number {
  const n = Number(raw);
  if (n === 24 || n === 30 || n === 60) return n;
  return 30;
}

function resolveEvenTargetSize(
  resolution: MotionExportResolution,
  aspectRatio: MotionAspectRatio
): { width: number; height: number } {
  const shortSide =
    resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : resolution === '1080p' ? 1080 : 720;
  let w = shortSide;
  let h = shortSide;
  switch (aspectRatio) {
    case '9:16':
      w = shortSide;
      h = Math.round((shortSide * 16) / 9);
      break;
    case '16:9':
      w = Math.round((shortSide * 16) / 9);
      h = shortSide;
      break;
    case '4:5':
      w = shortSide;
      h = Math.round((shortSide * 5) / 4);
      break;
    case '1:1':
    default:
      w = shortSide;
      h = shortSide;
      break;
  }
  return {
    width: w % 2 === 0 ? w : w + 1,
    height: h % 2 === 0 ? h : h + 1,
  };
}

function getCrfAndPreset(quality: MotionExportQuality): { crf: string; preset: string; audioBitrate: string } {
  switch (quality) {
    case 'draft':
      return { crf: '27', preset: 'veryfast', audioBitrate: '128k' };
    case 'high':
      return { crf: '18', preset: 'fast', audioBitrate: '256k' };
    case 'standard':
    default:
      return { crf: '22', preset: 'faster', audioBitrate: '192k' };
  }
}

export function createMotionStudioRouter(checkRateLimit: RateLimitFn) {
  const router = express.Router();
  ensureMotionDirs();

  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        ensureMotionDirs();
        cb(null, MOTION_UPLOADS_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const safeExt = ALLOWED_VIDEO_EXTS.has(ext) ? ext : '.webm';
        cb(null, generateStorageKey(safeExt));
      },
    }),
    limits: {
      fileSize: MOTION_MAX_UPLOAD_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_VIDEO_EXTS.has(ext)) {
        cb(new Error('Unsupported video format. Allowed: WEBM, MP4, MOV, MKV.'));
        return;
      }
      const mime = String(file.mimetype || '').toLowerCase();
      if (mime && !ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix))) {
        cb(new Error(`Invalid video MIME type "${mime}".`));
        return;
      }
      cb(null, true);
    },
  });

  router.get('/motion-studio/capabilities', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser?.id || req.ip || 'anon';
    if (!checkRateLimit(`motion_caps:${userId}`, 60, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    const info = await getBinaryAvailability();
    const caps: MotionCapabilities = {
      ffmpegAvailable: info.ffmpeg,
      ffprobeAvailable: info.ffprobe,
      captionsReady: info.ffmpeg && info.ffprobe,
      ffmpegVersion: info.ffmpegVersion,
      ffprobeVersion: info.ffprobeVersion,
      ffmpegSource: info.ffmpegSource,
      ffprobeSource: info.ffprobeSource,
      mp4TranscodeSupported: info.ffmpeg,
      gifExportSupported: info.ffmpeg,
      bengaliFontAvailable: hasBengaliSystemFont(),
      maxUploadBytes: MOTION_MAX_UPLOAD_BYTES,
      supportedResolutions: ['720p', '1080p', '1440p', '4k'],
      codecs: info.ffmpeg ? ['libx264', 'aac', 'libvpx-vp9', 'gif'] : ['libvpx-vp9'],
    };
    res.json(caps);
  });

  router.post(
    '/motion-studio/transcode-mp4',
    requireAuth,
    (req: AuthRequest, res: Response, next) => {
      upload.single('video')(req, res, (err: unknown) => {
        if (err) {
          const message =
            err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
              ? `File exceeds maximum allowed size of ${Math.round(MOTION_MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`
              : err instanceof Error
                ? err.message
                : 'Upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser?.id || req.ip || 'anon';
      if (!checkRateLimit(`motion_transcode:${userId}`, 12, 60_000)) {
        if (req.file?.path) safeUnlinkAbsolute(req.file.path, MOTION_STUDIO_BASE_DIR);
        res.status(429).json({ error: 'Export rate limit reached. Please try again in a minute.' });
        return;
      }

      const uploadedFile = req.file;
      if (!uploadedFile) {
        res.status(400).json({ error: 'Missing video file.' });
        return;
      }

      let inputPath: string;
      let outputPath: string | null = null;
      let ffmpegChild: ReturnType<typeof spawn> | null = null;
      let cleaned = false;

      const cleanupFiles = () => {
        if (cleaned) return;
        cleaned = true;
        safeUnlinkAbsolute(uploadedFile.path, MOTION_STUDIO_BASE_DIR);
        if (outputPath) {
          safeUnlinkAbsolute(outputPath, MOTION_STUDIO_BASE_DIR);
        }
      };

      try {
        inputPath = resolveConfinedPath(MOTION_UPLOADS_DIR, path.basename(uploadedFile.path));
      } catch {
        cleanupFiles();
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      const { ffmpeg } = await getBinaryAvailability();
      if (!ffmpeg) {
        cleanupFiles();
        res.status(503).json({
          error: 'MP4 transcoding requires FFmpeg on the server. Export as WebM instead.',
        });
        return;
      }

      const resolution = parseResolution(req.body?.resolution);
      const aspectRatio = parseAspectRatio(req.body?.aspectRatio);
      const quality = parseQuality(req.body?.quality);
      const fps = parseFps(req.body?.fps);
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title : 'faiza_motion_export';
      const downloadName = sanitizeDownloadFilename(rawTitle, '.mp4');

      const { width, height } = resolveEvenTargetSize(resolution, aspectRatio);
      const { crf, preset, audioBitrate } = getCrfAndPreset(quality);
      const outputKey = generateStorageKey('.mp4');
      outputPath = resolveConfinedPath(MOTION_EXPORTS_DIR, outputKey);

      const scaleFilter = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,format=yuv420p`;

      const args = [
        '-y',
        '-i',
        inputPath,
        '-vf',
        scaleFilter,
        '-r',
        String(fps),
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
        audioBitrate,
        '-movflags',
        '+faststart',
        outputPath,
      ];

      let aborted = false;
      const onCloseAbort = () => {
        if (!res.writableEnded) {
          aborted = true;
          if (ffmpegChild) {
            try {
              ffmpegChild.kill('SIGKILL');
            } catch {
              // ignore
            }
          }
          cleanupFiles();
        }
      };
      req.on('close', onCloseAbort);

      try {
        const ffmpegBin = await getResolvedBinaryPath('ffmpeg');
        await new Promise<void>((resolve, reject) => {
          const child = spawn(ffmpegBin, args, { shell: false, stdio: ['ignore', 'ignore', 'pipe'] });
          ffmpegChild = child;
          let stderrTail = '';

          const timeout = setTimeout(() => {
            try {
              child.kill('SIGKILL');
            } catch {
              // ignore
            }
            reject(new Error('Video export timed out. Try a shorter clip or lower resolution.'));
          }, 180_000);

          child.stderr?.on('data', (chunk: Buffer) => {
            stderrTail = (stderrTail + chunk.toString('utf8')).slice(-1200);
          });

          child.on('error', (err) => {
            clearTimeout(timeout);
            reject(err);
          });

          child.on('close', (code) => {
            clearTimeout(timeout);
            ffmpegChild = null;
            if (aborted) {
              reject(new Error('Export cancelled.'));
              return;
            }
            if (code !== 0) {
              reject(
                new Error(
                  `FFmpeg transcode failed (code ${code ?? 'unknown'}). ${stderrTail.slice(-260)}`
                )
              );
              return;
            }
            resolve();
          });
        });

        if (aborted || !outputPath || !fs.existsSync(outputPath)) {
          cleanupFiles();
          if (!res.headersSent) {
            res.status(499).json({ error: 'Export cancelled.' });
          }
          return;
        }

        const stat = fs.statSync(outputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Content-Disposition', formatContentDisposition(downloadName));
        res.setHeader('X-Content-Type-Options', 'nosniff');

        const readStream = fs.createReadStream(outputPath);
        readStream.on('error', () => {
          cleanupFiles();
          if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to stream exported video.' });
          } else {
            res.destroy();
          }
        });
        readStream.on('end', () => {
          cleanupFiles();
        });
        res.on('finish', cleanupFiles);
        res.on('close', () => {
          req.off('close', onCloseAbort);
          cleanupFiles();
        });
        readStream.pipe(res);
      } catch (err) {
        req.off('close', onCloseAbort);
        cleanupFiles();
        if (!res.headersSent) {
          res.status(500).json({
            error: err instanceof Error ? err.message : 'MP4 export failed.',
          });
        }
      }
    }
  );

  router.post(
    '/motion-studio/transcode-gif',
    requireAuth,
    (req: AuthRequest, res: Response, next) => {
      upload.single('video')(req, res, (err: unknown) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser?.id || req.ip || 'anon';
      if (!checkRateLimit(`motion_gif:${userId}`, 10, 60_000)) {
        if (req.file?.path) safeUnlinkAbsolute(req.file.path, MOTION_STUDIO_BASE_DIR);
        res.status(429).json({ error: 'GIF export rate limit reached. Please wait a minute.' });
        return;
      }
      const uploadedFile = req.file;
      if (!uploadedFile) {
        res.status(400).json({ error: 'Missing video file.' });
        return;
      }
      let outputPath: string | null = null;
      const cleanup = () => {
        safeUnlinkAbsolute(uploadedFile.path, MOTION_STUDIO_BASE_DIR);
        if (outputPath) safeUnlinkAbsolute(outputPath, MOTION_STUDIO_BASE_DIR);
      };

      const { ffmpeg } = await getBinaryAvailability();
      if (!ffmpeg) {
        cleanup();
        res.status(503).json({ error: 'GIF export requires FFmpeg on the server. Export WebM or PNG frame instead.' });
        return;
      }

      try {
        const inputPath = resolveConfinedPath(MOTION_UPLOADS_DIR, path.basename(uploadedFile.path));
        const outputKey = generateStorageKey('.gif');
        outputPath = resolveConfinedPath(MOTION_EXPORTS_DIR, outputKey);
        const fps = Math.max(8, Math.min(20, Math.round(Number(req.body?.fps) || 12)));
        const maxWidth = Math.max(320, Math.min(720, Math.round(Number(req.body?.maxWidth) || 540)));
        const rawTitle = typeof req.body?.title === 'string' ? req.body.title : 'faiza_motion';
        const downloadName = sanitizeDownloadFilename(rawTitle, '.gif');

        const filter = `fps=${fps},scale=${maxWidth}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`;
        const ffmpegBin = await getResolvedBinaryPath('ffmpeg');
        await new Promise<void>((resolve, reject) => {
          const child = spawn(
            ffmpegBin,
            ['-y', '-i', inputPath, '-vf', filter, '-loop', '0', outputPath!],
            { shell: false, stdio: ['ignore', 'ignore', 'pipe'] }
          );
          let errTail = '';
          const timer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch { /* ignore */ }
            reject(new Error('GIF encoding timed out. Try a shorter clip.'));
          }, 120_000);
          child.stderr?.on('data', (c: Buffer) => { errTail = (errTail + c.toString('utf8')).slice(-800); });
          child.on('error', (e) => { clearTimeout(timer); reject(e); });
          child.on('close', (code) => {
            clearTimeout(timer);
            if (code !== 0) reject(new Error(`GIF encode failed (${code}). ${errTail.slice(-200)}`));
            else resolve();
          });
        });

        const stat = fs.statSync(outputPath);
        res.setHeader('Content-Type', 'image/gif');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Content-Disposition', formatContentDisposition(downloadName));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        const rs = fs.createReadStream(outputPath);
        rs.on('end', cleanup);
        rs.on('error', () => { cleanup(); if (!res.headersSent) res.status(500).json({ error: 'GIF stream failed.' }); });
        res.on('close', cleanup);
        rs.pipe(res);
      } catch (err) {
        cleanup();
        if (!res.headersSent) res.status(500).json({ error: err instanceof Error ? err.message : 'GIF export failed.' });
      }
    }
  );

  router.post('/motion-studio/ai-generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser?.id || req.ip || 'anon';
    if (!checkRateLimit(`motion_ai:${userId}`, 20, 60_000)) {
      res.status(429).json({ error: 'Too many AI motion requests. Please wait a minute.' });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
    const aspectRatio = parseAspectRatio(req.body?.aspectRatio);
    if (!prompt) {
      res.status(400).json({ error: 'Please describe the motion graphic you want to create.' });
      return;
    }

    // Smart deterministic preset match as reliable fallback if external LLM keys aren't configured
    const lower = prompt.toLowerCase();
    const matchedPreset =
      MOTION_V2_PRESETS.find((p) =>
        p.tags.some((t) => lower.includes(t.replace(/_/g, ' '))) ||
        lower.includes(p.categoryLabel.toLowerCase().split(' ')[0]) ||
        (lower.includes('logo') && p.category === 'logo_reveal') ||
        (lower.includes('news') && p.category === 'news_motion_graphics') ||
        (lower.includes('neon') && p.category === 'neon_futuristic') ||
        (lower.includes('outro') && p.category === 'outro_end_screen') ||
        (lower.includes('promo') && p.category === 'business_promo') ||
        (lower.includes('photo') && p.category === 'cinematic_photo_animation') ||
        (lower.includes('text') && p.category === 'typography_animation')
      ) || MOTION_V2_PRESETS[0];

    try {
      const completion = await executeProviderCompletion({
        userId: req.dbUser?.id ?? null,
        agentId: 'motion-studio-v2',
        taskId: `motion_ai_${Date.now()}`,
        systemInstruction:
          'You are a motion graphics director. Return ONLY valid JSON with keys: title (string, <=6 words), subtitle (string, <=12 words), badge (string, <=3 words), presetId (pick the best matching ID from the given list), durationSec (number 3-15), accentColor (hex), bgPrimary (hex). No markdown.',
        userPrompt: `Prompt: "${prompt}"\nAspect: ${aspectRatio}\nAvailable categories: cinematic_intro, logo_reveal, typography_animation, social_media_motion, news_motion_graphics, business_promo, neon_futuristic, cinematic_photo_animation, transition_effects, outro_end_screen.\nSample IDs: ${MOTION_V2_PRESETS.filter((_, i) => i % 10 === 0).map((p) => `${p.id}=${p.name}`).join(', ')}.`,
        jsonMode: true,
        timeoutMs: 25_000,
      });
      const raw = completion.text.trim();
      const start = raw.indexOf('{');
      const end = raw.lastIndexOf('}');
      if (start !== -1 && end > start) {
        const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
        const chosen =
          MOTION_V2_PRESETS.find((p) => p.id === parsed.presetId) || matchedPreset;
        const durationSec = Math.max(3, Math.min(20, Number(parsed.durationSec) || chosen.durationSec));
        res.json({
          source: 'ai',
          preset: {
            ...chosen,
            aspectRatio,
            durationSec,
            palette: {
              ...chosen.palette,
              accent:
                typeof parsed.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.accentColor)
                  ? parsed.accentColor
                  : chosen.palette.accent,
              bgPrimary:
                typeof parsed.bgPrimary === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.bgPrimary)
                  ? parsed.bgPrimary
                  : chosen.palette.bgPrimary,
            },
            typography: {
              ...chosen.typography,
              headline:
                typeof parsed.title === 'string' && parsed.title.trim()
                  ? parsed.title.trim().slice(0, 60)
                  : prompt.slice(0, 48),
              subtitle:
                typeof parsed.subtitle === 'string' && parsed.subtitle.trim()
                  ? parsed.subtitle.trim().slice(0, 90)
                  : chosen.typography.subtitle,
              badge:
                typeof parsed.badge === 'string' && parsed.badge.trim()
                  ? parsed.badge.trim().slice(0, 28)
                  : chosen.typography.badge,
            },
          },
          summary: `Generated custom "${chosen.categoryLabel}" scene via AI director.`,
        });
        return;
      }
    } catch {
      // Fallback below keeps the tool genuinely usable when AI provider keys aren't configured
    }

    res.json({
      source: 'preset_match',
      preset: {
        ...matchedPreset,
        aspectRatio,
        typography: {
          ...matchedPreset.typography,
          headline: prompt.slice(0, 44),
        },
      },
      summary: `Applied closest motion preset "${matchedPreset.name}" (configure an AI provider key in Admin for bespoke AI direction).`,
    });
  });

  return router;
}
