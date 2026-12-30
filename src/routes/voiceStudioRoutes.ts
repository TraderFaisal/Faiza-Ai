import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  DEFAULT_AUDIO_PROCESSING,
  DEFAULT_CAPTION_STYLE,
  VOICE_STUDIO_MAX_FILE_BYTES,
  type VoiceStudioAspectRatio,
  type VoiceStudioAudioProcessingOptions,
  type VoiceStudioCaptionAnimation,
  type VoiceStudioCaptionStyle,
  type VoiceStudioExportFormat,
  type VoiceStudioHighlight,
  type VoiceStudioHighlightCategory,
  type VoiceStudioSttProviderId,
  type VoiceStudioTranslatedSegment,
  type VoiceStudioTranslationStyle,
  type VoiceStudioVideoQuality,
  type VoiceStudioVideoResolution,
} from '../types/voiceStudio.ts';
import {
  VOICE_STUDIO_EXPORTS_DIR,
  VOICE_STUDIO_UPLOADS_DIR,
  VOICE_STUDIO_WORK_DIR,
  ensureVoiceStudioDirs,
  formatContentDisposition,
  generateStorageKey,
  resolveConfinedPath,
  safeUnlink,
  safeUnlinkAbsolute,
  sanitizeDownloadFilename,
  validateMediaUpload,
} from '../services/voiceStudio/storagePaths.ts';
import {
  analyzeAudioProcessingReport,
  buildMediaMetadata,
  burnCaptionsIntoVideo,
  embedSoftSubtitlesIntoVideo,
  resolveOutputDimensions,
} from '../services/voiceStudio/mediaProcessor.ts';
import { listAvailableSttProviders } from '../services/voiceStudio/sttProviders.ts';
import { getMediaEngineDiagnostics } from '../services/media/ffmpegBinaries.ts';
import {
  buildAssSubtitleFile,
  buildChaptersExport,
  buildCsvExport,
  buildDocxExport,
  buildJsonExport,
  buildPdfExport,
  buildSrtExport,
  buildSummaryExport,
  buildTxtExport,
  buildVttExport,
  getExportMimeAndExt,
  hasBengaliSystemFont,
} from '../services/voiceStudio/exportService.ts';
import {
  detectHighlightsFromTranscript,
  generateCorrectedTranscript,
  generatePodcastToolsFromTranscript,
  translateTranscriptSegments,
} from '../services/voiceStudio/podcastAiService.ts';
import {
  cancelVoiceStudioJob,
  enqueueVoiceStudioTranscription,
  isVoiceStudioJobRunning,
} from '../services/voiceStudio/jobQueue.ts';
import {
  cleanupExpiredVoiceStudioFiles,
  createExportRecord,
  createVoiceStudioProject,
  deleteVoiceStudioProject,
  duplicateVoiceStudioProject,
  getExportRecordForUser,
  getRawProjectForUser,
  getVoiceStudioProjectDetail,
  listUserVoiceStudioProjects,
  mergeSegmentWithNextInDb,
  renameVoiceStudioProject,
  restoreOriginalTranscript,
  saveProjectAudioReport,
  saveProjectCaptionStyle,
  saveProjectHighlights,
  saveProjectPodcastTools,
  saveSegmentCorrections,
  splitSegmentInDb,
  updateProjectProgress,
  updateProjectRetention,
  updateSegmentsBatch,
  updateSpeakersBatch,
  updateTranslationSegments,
  upsertProjectTranslation,
} from '../services/voiceStudio/voiceStudioStore.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const STREAM_SIGNING_SECRET =
  process.env.API_KEY_ENCRYPTION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: unknown): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

function signMediaStreamToken(projectId: string, userId: number, ttlSec = 1800): { exp: number; uid: number; sig: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${projectId}:${userId}:${exp}`;
  const sig = crypto.createHmac('sha256', STREAM_SIGNING_SECRET).update(payload).digest('hex');
  return { exp, uid: userId, sig };
}

function verifyMediaStreamToken(projectId: string, uidRaw: unknown, expRaw: unknown, sigRaw: unknown): number | null {
  const uid = Number(uidRaw);
  const exp = Number(expRaw);
  const sig = typeof sigRaw === 'string' ? sigRaw : '';
  if (!Number.isInteger(uid) || uid <= 0 || !Number.isInteger(exp) || !sig || sig.length !== 64) {
    return null;
  }
  if (exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  const payload = `${projectId}:${uid}:${exp}`;
  const expected = crypto.createHmac('sha256', STREAM_SIGNING_SECRET).update(payload).digest('hex');
  try {
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length) return null;
    return crypto.timingSafeEqual(a, b) ? uid : null;
  } catch {
    return null;
  }
}

function streamFileWithRanges(req: Request, res: Response, filePath: string, mimeType: string): void {
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const range = req.headers.range;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(end - start + 1));
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.setHeader('Content-Length', String(total));
  fs.createReadStream(filePath).pipe(res);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      ensureVoiceStudioDirs();
      cb(null, VOICE_STUDIO_UPLOADS_DIR);
    } catch (err) {
      cb(err as Error, VOICE_STUDIO_UPLOADS_DIR);
    }
  },
  filename: (_req, file, cb) => {
    try {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, generateStorageKey(ext || '.bin'));
    } catch (err) {
      cb(err as Error, generateStorageKey('.bin'));
    }
  },
});

const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: VOICE_STUDIO_MAX_FILE_BYTES,
    files: 1,
    fields: 12,
  },
  fileFilter: (_req, file, cb) => {
    try {
      validateMediaUpload({
        originalFilename: file.originalname,
        mimeType: file.mimetype,
      });
      cb(null, true);
    } catch (err) {
      cb(err as Error);
    }
  },
});

export function createVoiceStudioRouter(checkRateLimit: RateLimitFn) {
  ensureVoiceStudioDirs();
  const router = express.Router();

  // Provider capabilities & system info (no keys exposed)
  router.get('/voice-studio/providers', requireAuth, async (_req: AuthRequest, res: Response) => {
    const mediaEngine = await getMediaEngineDiagnostics(false);
    res.json({
      providers: listAvailableSttProviders(),
      bengaliFontAvailable: hasBengaliSystemFont(),
      maxFileBytes: VOICE_STUDIO_MAX_FILE_BYTES,
      mediaEngine: {
        ready: mediaEngine.ready,
        ffmpeg: {
          available: mediaEngine.ffmpeg.available,
          source: mediaEngine.ffmpeg.source,
          version: mediaEngine.ffmpeg.version,
        },
        ffprobe: {
          available: mediaEngine.ffprobe.available,
          source: mediaEngine.ffprobe.source,
          version: mediaEngine.ffprobe.version,
        },
      },
    });
  });

  // List projects for authenticated user
  router.get('/voice-studio/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const projects = await listUserVoiceStudioProjects(req.dbUser!.id);
      res.json({ projects });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Voice Studio projects.' });
    }
  });

  // Upload media file, validate, probe with FFprobe, compute waveform peaks
  router.post(
    '/voice-studio/projects/upload',
    requireAuth,
    (req: AuthRequest, res: Response, next) => {
      if (!checkRateLimit(`vs-upload:${req.dbUser!.id}`, 12, 60_000)) {
        return res.status(429).json({ error: 'Upload rate limit reached. Please wait a minute and try again.' });
      }
      uploadMiddleware.single('media')(req, res, (err: unknown) => {
        if (err) {
          const msg =
            err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
              ? `File exceeds maximum allowed size (${Math.round(VOICE_STUDIO_MAX_FILE_BYTES / (1024 * 1024))} MB).`
              : err instanceof Error
                ? err.message
                : 'File upload failed.';
          return res.status(400).json({ error: msg });
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please select an audio or video file to upload.' });
      }

      const storageKey = file.filename;
      let fullPath = '';

      try {
        fullPath = resolveConfinedPath(VOICE_STUDIO_UPLOADS_DIR, storageKey);
        const validated = validateMediaUpload({
          originalFilename: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        });

        const { media, thumbnailDataUrl } = await buildMediaMetadata({
          filePath: fullPath,
          originalFilename: path.basename(file.originalname || 'media'),
          mimeType: validated.mimeType,
          extension: validated.extension,
          mediaKind: validated.mediaKind,
          sizeBytes: file.size,
        });

        const baseTitle = path
          .basename(file.originalname || 'Recording', validated.extension)
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 120);
        const customTitle =
          typeof req.body?.title === 'string' && req.body.title.trim()
            ? req.body.title.trim().slice(0, 120)
            : baseTitle || 'Untitled Recording';

        const sourceLanguage =
          typeof req.body?.language === 'string' && req.body.language.trim()
            ? req.body.language.trim().slice(0, 16)
            : 'auto';

        const requestedProviderRaw =
          typeof req.body?.provider === 'string' ? req.body.provider.trim() : 'auto';
        const allowedProviders: VoiceStudioSttProviderId[] = [
          'auto',
          'gemini_transcribe',
          'whisper_compat',
          'google_stt',
        ];
        const sttProviderRequested = allowedProviders.includes(
          requestedProviderRaw as VoiceStudioSttProviderId
        )
          ? (requestedProviderRaw as VoiceStudioSttProviderId)
          : 'auto';

        const retentionHours = Number(req.body?.retentionHours);
        const project = await createVoiceStudioProject({
          userId: req.dbUser!.id,
          title: customTitle,
          storageKey,
          thumbnailDataUrl,
          media,
          sourceLanguage,
          sttProviderRequested,
          retentionHours: Number.isFinite(retentionHours) ? retentionHours : 48,
        });

        const token = signMediaStreamToken(project.id, req.dbUser!.id, 3600);
        const streamUrl = `/api/voice-studio/projects/${project.id}/stream?uid=${token.uid}&exp=${token.exp}&sig=${token.sig}`;

        res.status(201).json({
          project: {
            ...project,
            speakers: [],
            segments: [],
            translations: [],
            exports: [],
          },
          streamUrl,
        });
      } catch (err) {
        safeUnlink(VOICE_STUDIO_UPLOADS_DIR, storageKey);
        const message = err instanceof Error ? err.message : 'Unable to process uploaded media file.';
        const isBinaryUnavailable = /Failed to execute (ffprobe|ffmpeg)|binary not found|ENOENT/i.test(message);
        console.error('[VoiceStudio] Upload analysis error:', message);
        res.status(isBinaryUnavailable ? 503 : 400).json({
          error: isBinaryUnavailable
            ? `${message} Ensure ffmpeg-static/ffprobe-static are installed or set FFMPEG_PATH/FFPROBE_PATH.`
            : message,
        });
      }
    }
  );

  // Get full project detail + short-lived signed stream URL for <video>/<audio> seeking
  router.get('/voice-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) {
        return res.status(404).json({ error: 'Project not found.' });
      }
      const token = signMediaStreamToken(detail.id, req.dbUser!.id, 3600);
      const streamUrl = detail.mediaExpired
        ? null
        : `/api/voice-studio/projects/${detail.id}/stream?uid=${token.uid}&exp=${token.exp}&sig=${token.sig}`;
      res.json({
        project: detail,
        streamUrl,
        jobRunning: isVoiceStudioJobRunning(detail.id),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load project.' });
    }
  });

  // Range-capable media stream secured via short-lived HMAC token
  router.get('/voice-studio/projects/:id/stream', async (req: Request, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const userId = verifyMediaStreamToken(projectId, req.query.uid, req.query.exp, req.query.sig);
    if (!userId) {
      return res.status(403).json({ error: 'Media stream link expired or invalid.' });
    }
    try {
      const row = await getRawProjectForUser(projectId, userId);
      if (!row || !row.storageKey || row.mediaExpired) {
        return res.status(404).json({ error: 'Media file is no longer available.' });
      }
      const fullPath = resolveConfinedPath(VOICE_STUDIO_UPLOADS_DIR, row.storageKey);
      if (!fs.existsSync(fullPath)) {
        return res.status(404).json({ error: 'Media file not found on disk.' });
      }
      const mimeType = String((row.mediaJson as { mimeType?: string })?.mimeType || 'audio/mpeg');
      streamFileWithRanges(req, res, fullPath, mimeType);
    } catch {
      res.status(404).json({ error: 'Unable to stream media.' });
    }
  });

  // Start or restart background transcription job
  router.post('/voice-studio/projects/:id/transcribe', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-transcribe:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Too many transcription requests. Please wait a moment.' });
    }
    try {
      const b = req.body || {};
      const allowedProviders: VoiceStudioSttProviderId[] = [
        'auto',
        'gemini_transcribe',
        'whisper_compat',
        'google_stt',
      ];
      const provider = allowedProviders.includes(b.provider) ? b.provider : 'auto';
      const allowedPriority: Array<Exclude<VoiceStudioSttProviderId, 'auto'>> = [
        'gemini_transcribe',
        'whisper_compat',
        'google_stt',
      ];
      const providerPriority = Array.isArray(b.providerPriority)
        ? (b.providerPriority as unknown[]).filter((p): p is Exclude<VoiceStudioSttProviderId, 'auto'> =>
            allowedPriority.includes(p as Exclude<VoiceStudioSttProviderId, 'auto'>)
          )
        : undefined;
      const rawAudio = b.audioProcessing && typeof b.audioProcessing === 'object' ? b.audioProcessing : null;
      const audioProcessing: Partial<VoiceStudioAudioProcessingOptions> | undefined = rawAudio
        ? {
            noiseReduction: Boolean(rawAudio.noiseReduction),
            voiceEnhancement: Boolean(rawAudio.voiceEnhancement),
            normalization: Boolean(rawAudio.normalization),
            detectSilence: rawAudio.detectSilence !== false,
            autoTrimSilence: Boolean(rawAudio.autoTrimSilence),
            silenceThresholdDb: Number.isFinite(Number(rawAudio.silenceThresholdDb))
              ? Math.max(-60, Math.min(-10, Number(rawAudio.silenceThresholdDb)))
              : DEFAULT_AUDIO_PROCESSING.silenceThresholdDb,
            minSilenceDurationSec: Number.isFinite(Number(rawAudio.minSilenceDurationSec))
              ? Math.max(0.2, Math.min(10, Number(rawAudio.minSilenceDurationSec)))
              : DEFAULT_AUDIO_PROCESSING.minSilenceDurationSec,
          }
        : undefined;

      await enqueueVoiceStudioTranscription({
        projectId,
        userId: req.dbUser!.id,
        options: {
          language: typeof b.language === 'string' ? b.language.slice(0, 16) : 'auto',
          provider,
          providerPriority: providerPriority && providerPriority.length > 0 ? providerPriority : undefined,
          enableDiarization: b.enableDiarization !== false,
          removeFillerWords: Boolean(b.removeFillerWords),
          autoCorrectGrammar: Boolean(b.autoCorrectGrammar),
          chunkDurationSec: Number.isFinite(Number(b.chunkDurationSec))
            ? Number(b.chunkDurationSec)
            : 240,
          audioProcessing,
        },
      });
      res.status(202).json({ ok: true, status: 'queued' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start transcription.' });
    }
  });

  // Rename project
  router.patch('/voice-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    if (!title) {
      return res.status(400).json({ error: 'Project title cannot be empty.' });
    }
    try {
      const ok = await renameVoiceStudioProject(projectId, req.dbUser!.id, title);
      if (!ok) return res.status(404).json({ error: 'Project not found.' });
      res.json({ ok: true, title });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to rename project.' });
    }
  });

  // Duplicate project (transcript, speakers, styles, insights, translations)
  router.post('/voice-studio/projects/:id/duplicate', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    try {
      const duplicated = await duplicateVoiceStudioProject(projectId, req.dbUser!.id);
      if (!duplicated) return res.status(404).json({ error: 'Project not found.' });
      res.status(201).json({ project: duplicated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to duplicate project.' });
    }
  });

  // Resume unfinished or failed transcription job using saved lastJobOptions
  router.post('/voice-studio/projects/:id/resume', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-transcribe:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Too many transcription requests. Please wait a moment.' });
    }
    try {
      const raw = await getRawProjectForUser(projectId, req.dbUser!.id);
      if (!raw) return res.status(404).json({ error: 'Project not found.' });
      if (raw.mediaExpired || !raw.storageKey) {
        return res.status(400).json({ error: 'Original media file has expired. Please re-upload to resume.' });
      }
      const savedOpts = (raw.lastJobOptionsJson || {}) as Record<string, unknown>;
      await enqueueVoiceStudioTranscription({
        projectId,
        userId: req.dbUser!.id,
        options: {
          language: typeof savedOpts.language === 'string' ? savedOpts.language : raw.sourceLanguage || 'auto',
          provider: (typeof savedOpts.provider === 'string'
            ? savedOpts.provider
            : raw.sttProviderRequested || 'auto') as VoiceStudioSttProviderId,
          providerPriority: Array.isArray(savedOpts.providerPriority)
            ? (savedOpts.providerPriority as Array<Exclude<VoiceStudioSttProviderId, 'auto'>>)
            : undefined,
          enableDiarization: savedOpts.enableDiarization !== false,
          removeFillerWords: Boolean(savedOpts.removeFillerWords),
          autoCorrectGrammar: Boolean(savedOpts.autoCorrectGrammar),
          chunkDurationSec: Number.isFinite(Number(savedOpts.chunkDurationSec))
            ? Number(savedOpts.chunkDurationSec)
            : 240,
          audioProcessing:
            savedOpts.audioProcessing && typeof savedOpts.audioProcessing === 'object'
              ? (savedOpts.audioProcessing as Partial<VoiceStudioAudioProcessingOptions>)
              : undefined,
        },
      });
      res.status(202).json({ ok: true, status: 'queued' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to resume transcription.' });
    }
  });

  // Cancel running transcription job
  router.post('/voice-studio/projects/:id/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const row = await getRawProjectForUser(projectId, req.dbUser!.id);
    if (!row) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    const cancelled = cancelVoiceStudioJob(projectId);
    if (cancelled) {
      await updateProjectProgress({
        projectId,
        status: 'cancelled',
        stageLabel: 'Cancelled by user',
        progressPct: 0,
        errorMessage: null,
      });
    }
    res.json({ ok: true, cancelled });
  });

  // Update transcript segments (text, speaker, timestamps)
  router.patch('/voice-studio/projects/:id/segments', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No segment updates provided.' });
    }
    try {
      const sanitized = (updates as unknown[])
        .filter((u: unknown): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
        .filter((u: Record<string, unknown>) => isValidUuid(u.id))
        .map((u: Record<string, unknown>) => ({
          id: String(u.id),
          text: typeof u.text === 'string' ? u.text : undefined,
          speakerKey: typeof u.speakerKey === 'string' ? u.speakerKey : undefined,
          startSec: typeof u.startSec === 'number' ? u.startSec : undefined,
          endSec: typeof u.endSec === 'number' ? u.endSec : undefined,
        }));
      const segments = await updateSegmentsBatch({
        projectId,
        userId: req.dbUser!.id,
        updates: sanitized,
      });
      res.json({ segments });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save transcript edits.' });
    }
  });

  // Restore original unmodified transcript text
  router.post('/voice-studio/projects/:id/restore', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    try {
      const row = await getRawProjectForUser(projectId, req.dbUser!.id);
      if (!row) return res.status(404).json({ error: 'Project not found.' });
      const segments = await restoreOriginalTranscript(projectId, req.dbUser!.id);
      res.json({ segments });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to restore original transcript.' });
    }
  });

  // Generate AI-corrected transcript (preserves originalText verbatim)
  router.post('/voice-studio/projects/:id/correct', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-correct:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Grammar correction rate limit reached. Please wait a moment.' });
    }
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) return res.status(404).json({ error: 'Project not found.' });
      if (detail.segments.length === 0) {
        return res.status(400).json({ error: 'No transcript segments available to proofread.' });
      }
      const { providerUsed, corrections } = await generateCorrectedTranscript({
        userId: req.dbUser!.id,
        segments: detail.segments,
      });
      const segments = await saveSegmentCorrections({
        projectId,
        userId: req.dbUser!.id,
        corrections,
        applyToEditable: Boolean(req.body?.applyToEditable),
      });
      res.json({ segments, providerUsed });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'AI grammar correction failed.' });
    }
  });

  // Split subtitle segment into two segments
  router.post('/voice-studio/projects/:id/segments/split', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const segmentId = req.body?.segmentId;
    if (!isValidUuid(projectId) || !isValidUuid(segmentId)) {
      return res.status(400).json({ error: 'Invalid project or segment ID.' });
    }
    try {
      const splitWordIndex = Number.isFinite(Number(req.body?.splitWordIndex))
        ? Math.floor(Number(req.body.splitWordIndex))
        : undefined;
      const segments = await splitSegmentInDb({
        projectId,
        userId: req.dbUser!.id,
        segmentId,
        splitWordIndex,
      });
      res.json({ segments });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to split segment.' });
    }
  });

  // Merge subtitle segment with the immediately following segment
  router.post('/voice-studio/projects/:id/segments/merge', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const segmentId = req.body?.segmentId;
    if (!isValidUuid(projectId) || !isValidUuid(segmentId)) {
      return res.status(400).json({ error: 'Invalid project or segment ID.' });
    }
    try {
      const segments = await mergeSegmentWithNextInDb({
        projectId,
        userId: req.dbUser!.id,
        segmentId,
      });
      res.json({ segments });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to merge segments.' });
    }
  });

  // Rename speakers manually
  router.patch('/voice-studio/projects/:id/speakers', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const list = Array.isArray(req.body?.speakers) ? req.body.speakers : [];
    if (list.length === 0) {
      return res.status(400).json({ error: 'No speaker updates provided.' });
    }
    try {
      const speakers = await updateSpeakersBatch({
        projectId,
        userId: req.dbUser!.id,
        speakers: list.map((s: Record<string, unknown>) => ({
          labelKey: String(s.labelKey || ''),
          displayName: String(s.displayName || ''),
          color: typeof s.color === 'string' ? s.color : undefined,
        })),
      });
      res.json({ speakers });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to rename speakers.' });
    }
  });

  // Translate transcript while preserving timestamps and speakers
  router.post('/voice-studio/projects/:id/translate', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-translate:${req.dbUser!.id}`, 12, 60_000)) {
      return res.status(429).json({ error: 'Translation rate limit reached. Please wait a moment.' });
    }
    const targetLanguage =
      typeof req.body?.targetLanguage === 'string' && req.body.targetLanguage.trim()
        ? req.body.targetLanguage.trim().slice(0, 32)
        : '';
    if (!targetLanguage) {
      return res.status(400).json({ error: 'Target language is required.' });
    }
    const allowedStyles: VoiceStudioTranslationStyle[] = [
      'natural',
      'formal',
      'conversational',
      'subtitle_friendly',
    ];
    const style: VoiceStudioTranslationStyle = allowedStyles.includes(req.body?.style)
      ? (req.body.style as VoiceStudioTranslationStyle)
      : 'natural';
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) return res.status(404).json({ error: 'Project not found.' });
      if (detail.segments.length === 0) {
        return res.status(400).json({ error: 'No transcript segments to translate yet.' });
      }
      const result = await translateTranscriptSegments({
        userId: req.dbUser!.id,
        segments: detail.segments,
        targetLanguage,
        style,
      });
      const translation = await upsertProjectTranslation({
        projectId,
        userId: req.dbUser!.id,
        targetLanguage,
        translationStyle: result.translationStyle,
        providerUsed: result.providerUsed,
        segments: result.segments,
        fullText: result.fullText,
      });
      res.json({ translation });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Translation failed.' });
    }
  });

  // Save user edits to an existing translation's segments
  router.patch(
    '/voice-studio/projects/:id/translations/:translationId',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const projectId = req.params.id;
      const translationId = req.params.translationId;
      if (!isValidUuid(projectId) || !isValidUuid(translationId)) {
        return res.status(400).json({ error: 'Invalid project or translation ID.' });
      }
      const list = Array.isArray(req.body?.segments) ? req.body.segments : [];
      if (list.length === 0) {
        return res.status(400).json({ error: 'No translation segments provided.' });
      }
      try {
        const sanitized: VoiceStudioTranslatedSegment[] = (list as unknown[])
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .slice(0, 1500)
          .map((item, idx) => ({
            segmentId: String(item.segmentId || ''),
            segmentIndex: Number.isFinite(Number(item.segmentIndex)) ? Number(item.segmentIndex) : idx,
            speakerKey: String(item.speakerKey || 'speaker_1').slice(0, 40),
            startSec: Number.isFinite(Number(item.startSec)) ? Math.max(0, Number(item.startSec)) : 0,
            endSec: Number.isFinite(Number(item.endSec)) ? Math.max(0.2, Number(item.endSec)) : 1,
            text: String(item.text || '').slice(0, 4000),
            originalText: String(item.originalText || '').slice(0, 4000),
          }))
          .filter((item) => item.segmentId);

        const updated = await updateTranslationSegments({
          projectId,
          userId: req.dbUser!.id,
          translationId,
          segments: sanitized,
        });
        if (!updated) return res.status(404).json({ error: 'Translation not found.' });
        res.json({ translation: updated });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save translation edits.' });
      }
    }
  );

  // Detect grounded highlight clip moments from transcript
  router.post('/voice-studio/projects/:id/highlights', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-highlights:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Highlight detection rate limit reached. Please wait a moment.' });
    }
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) return res.status(404).json({ error: 'Project not found.' });
      const highlights = await detectHighlightsFromTranscript({
        userId: req.dbUser!.id,
        title: detail.title,
        durationSec: detail.media.durationSec,
        segments: detail.segments,
        speakers: detail.speakers,
      });
      await saveProjectHighlights(projectId, req.dbUser!.id, highlights);
      res.json({ highlights });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to detect highlights.' });
    }
  });

  // Save manually adjusted/trimmed highlight clips
  router.patch('/voice-studio/projects/:id/highlights', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const rawList = Array.isArray(req.body?.highlights) ? req.body.highlights : null;
    if (!rawList) {
      return res.status(400).json({ error: 'Highlights array is required.' });
    }
    const allowedCats: VoiceStudioHighlightCategory[] = [
      'important_discussion',
      'educational',
      'motivational',
      'interesting_question',
      'memorable_quote',
      'short_clip',
    ];
    try {
      const raw = await getRawProjectForUser(projectId, req.dbUser!.id);
      if (!raw) return res.status(404).json({ error: 'Project not found.' });
      const maxDur = Math.max(1, Number((raw.mediaJson as { durationSec?: number })?.durationSec) || 86400);
      const sanitized: VoiceStudioHighlight[] = (rawList as unknown[])
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
        .slice(0, 20)
        .map((h) => {
          const startSec = Math.max(0, Math.min(maxDur - 0.5, Number(h.startSec) || 0));
          const endSec = Math.max(startSec + 0.5, Math.min(maxDur, Number(h.endSec) || startSec + 5));
          return {
            id: typeof h.id === 'string' && h.id.trim() ? h.id.trim().slice(0, 64) : crypto.randomUUID(),
            title: String(h.title || 'Highlight Clip').trim().slice(0, 100),
            category: allowedCats.includes(h.category as VoiceStudioHighlightCategory)
              ? (h.category as VoiceStudioHighlightCategory)
              : 'short_clip',
            startSec: Math.round(startSec * 100) / 100,
            endSec: Math.round(endSec * 100) / 100,
            reason: String(h.reason || '').trim().slice(0, 300),
            captionSuggestion: String(h.captionSuggestion || '').trim().slice(0, 200),
          };
        });
      await saveProjectHighlights(projectId, req.dbUser!.id, sanitized);
      res.json({ highlights: sanitized });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save highlights.' });
    }
  });

  // Analyze audio silence ranges & speech activity with FFmpeg silencedetect (non-destructive)
  router.post('/voice-studio/projects/:id/audio-analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-analyze:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Audio analysis rate limit reached. Please wait a moment.' });
    }
    try {
      const raw = await getRawProjectForUser(projectId, req.dbUser!.id);
      if (!raw) return res.status(404).json({ error: 'Project not found.' });
      if (raw.mediaExpired || !raw.storageKey) {
        return res.status(400).json({ error: 'Original media file has expired or been removed.' });
      }
      const fullPath = resolveConfinedPath(VOICE_STUDIO_UPLOADS_DIR, raw.storageKey);
      if (!fs.existsSync(fullPath)) {
        return res.status(400).json({ error: 'Original media file is not available on disk.' });
      }
      const b = req.body || {};
      const opts: VoiceStudioAudioProcessingOptions = {
        ...DEFAULT_AUDIO_PROCESSING,
        noiseReduction: Boolean(b.noiseReduction),
        voiceEnhancement: Boolean(b.voiceEnhancement),
        normalization: Boolean(b.normalization),
        detectSilence: true,
        autoTrimSilence: Boolean(b.autoTrimSilence),
        silenceThresholdDb: Number.isFinite(Number(b.silenceThresholdDb))
          ? Math.max(-60, Math.min(-10, Number(b.silenceThresholdDb)))
          : DEFAULT_AUDIO_PROCESSING.silenceThresholdDb,
        minSilenceDurationSec: Number.isFinite(Number(b.minSilenceDurationSec))
          ? Math.max(0.2, Math.min(10, Number(b.minSilenceDurationSec)))
          : DEFAULT_AUDIO_PROCESSING.minSilenceDurationSec,
      };
      const durationSec = Math.max(0.5, Number((raw.mediaJson as { durationSec?: number })?.durationSec) || 1);
      const report = await analyzeAudioProcessingReport({
        inputPath: fullPath,
        durationSec,
        options: opts,
      });
      await saveProjectAudioReport(projectId, req.dbUser!.id, report);
      res.json({ audioProcessingReport: report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audio analysis failed.' });
    }
  });

  // Generate grounded AI Podcast Tools (V2 full intelligence kit)
  router.post('/voice-studio/projects/:id/tools', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-tools:${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'AI tools rate limit reached. Please wait a moment.' });
    }
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) return res.status(404).json({ error: 'Project not found.' });
      const outputLanguage =
        typeof req.body?.outputLanguage === 'string' ? req.body.outputLanguage.slice(0, 32) : 'auto';
      const podcastTools = await generatePodcastToolsFromTranscript({
        userId: req.dbUser!.id,
        title: detail.title,
        segments: detail.segments,
        speakers: detail.speakers,
        outputLanguage,
      });
      await saveProjectPodcastTools(projectId, req.dbUser!.id, podcastTools);
      res.json({ podcastTools });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to generate podcast tools.' });
    }
  });

  // Save Caption Studio V2 style settings
  router.patch('/voice-studio/projects/:id/captions', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    try {
      const row = await getRawProjectForUser(projectId, req.dbUser!.id);
      if (!row) return res.status(404).json({ error: 'Project not found.' });
      const raw = req.body?.captionStyle || {};
      const allowedWeights: VoiceStudioCaptionStyle['fontWeight'][] = ['400', '500', '600', '700', '800'];
      const allowedAnims: VoiceStudioCaptionAnimation[] = ['none', 'karaoke_pop', 'fade', 'slide_up', 'glow_pulse'];
      const allowedRatios: VoiceStudioAspectRatio[] = ['original', '9:16', '16:9', '1:1'];
      const allowedRes: VoiceStudioVideoResolution[] = ['480p', '720p', '1080p'];
      const allowedQualities: VoiceStudioVideoQuality[] = ['standard', 'high'];

      const nextStyle: VoiceStudioCaptionStyle = {
        ...DEFAULT_CAPTION_STYLE,
        ...(row.captionStyleJson as Partial<VoiceStudioCaptionStyle>),
        templateId: raw.templateId || DEFAULT_CAPTION_STYLE.templateId,
        fontFamily: typeof raw.fontFamily === 'string' ? raw.fontFamily.slice(0, 60) : DEFAULT_CAPTION_STYLE.fontFamily,
        fontSize: Math.max(16, Math.min(64, Number(raw.fontSize) || 30)),
        fontWeight: allowedWeights.includes(String(raw.fontWeight) as VoiceStudioCaptionStyle['fontWeight'])
          ? (String(raw.fontWeight) as VoiceStudioCaptionStyle['fontWeight'])
          : DEFAULT_CAPTION_STYLE.fontWeight,
        textColor: /^#[0-9a-fA-F]{6}$/.test(raw.textColor) ? raw.textColor : DEFAULT_CAPTION_STYLE.textColor,
        backgroundColor: /^#[0-9a-fA-F]{6}$/.test(raw.backgroundColor)
          ? raw.backgroundColor
          : DEFAULT_CAPTION_STYLE.backgroundColor,
        backgroundOpacity: Math.max(0, Math.min(1, Number(raw.backgroundOpacity ?? 0.72))),
        outlineColor: /^#[0-9a-fA-F]{6}$/.test(raw.outlineColor) ? raw.outlineColor : '#000000',
        outlineWidth: Math.max(0, Math.min(6, Number(raw.outlineWidth ?? 2))),
        shadow: Boolean(raw.shadow),
        position: ['top', 'center', 'bottom'].includes(raw.position) ? raw.position : 'bottom',
        safeAreaMarginPct: Math.max(4, Math.min(20, Number(raw.safeAreaMarginPct) || 9)),
        animation: allowedAnims.includes(raw.animation) ? raw.animation : DEFAULT_CAPTION_STYLE.animation,
        animationSpeed: Math.max(0.5, Math.min(2, Number(raw.animationSpeed) || 1)),
        highlightActiveWord: Boolean(raw.highlightActiveWord),
        highlightColor: /^#[0-9a-fA-F]{6}$/.test(raw.highlightColor) ? raw.highlightColor : '#4ADE80',
        showSpeakerLabel: Boolean(raw.showSpeakerLabel),
        useTranslation: Boolean(raw.useTranslation),
        maxCharsPerLine: Math.max(18, Math.min(72, Number(raw.maxCharsPerLine) || 42)),
        maxWordsPerLine: Math.max(2, Math.min(12, Number(raw.maxWordsPerLine) || 6)),
        maxCaptionDurationSec: Math.max(1, Math.min(12, Number(raw.maxCaptionDurationSec) || 4)),
        aspectRatio: allowedRatios.includes(raw.aspectRatio) ? raw.aspectRatio : DEFAULT_CAPTION_STYLE.aspectRatio,
        videoResolution: allowedRes.includes(raw.videoResolution)
          ? raw.videoResolution
          : DEFAULT_CAPTION_STYLE.videoResolution,
        videoQuality: allowedQualities.includes(raw.videoQuality)
          ? raw.videoQuality
          : DEFAULT_CAPTION_STYLE.videoQuality,
      };
      await saveProjectCaptionStyle(projectId, req.dbUser!.id, nextStyle);
      res.json({ captionStyle: nextStyle });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save caption style.' });
    }
  });

  // Update media retention hours
  router.put('/voice-studio/projects/:id/retention', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const hours = Number(req.body?.retentionHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 720) {
      return res.status(400).json({ error: 'Retention must be between 1 and 720 hours.' });
    }
    const expiresAt = await updateProjectRetention(projectId, req.dbUser!.id, hours);
    if (!expiresAt) return res.status(404).json({ error: 'Project not found.' });
    res.json({ ok: true, retentionHours: Math.floor(hours), expiresAt: expiresAt.toISOString() });
  });

  // Generate real downloadable export file (TXT, SRT, VTT, DOCX, PDF, JSON, CSV, Chapters, Summary, Burned MP4, Soft-Sub MP4)
  router.post('/voice-studio/projects/:id/export', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (!checkRateLimit(`vs-export:${req.dbUser!.id}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Export rate limit reached. Please wait a moment.' });
    }
    const allowedFormats: VoiceStudioExportFormat[] = [
      'txt',
      'txt_timestamps',
      'txt_speakers',
      'txt_translated',
      'srt',
      'vtt',
      'docx',
      'pdf',
      'json',
      'csv',
      'chapters_txt',
      'summary_txt',
      'mp4_burned',
      'mp4_soft',
    ];
    const format = req.body?.format as VoiceStudioExportFormat;
    if (!allowedFormats.includes(format)) {
      return res.status(400).json({ error: 'Unsupported export format.' });
    }

    const tempFiles: string[] = [];
    try {
      const detail = await getVoiceStudioProjectDetail(projectId, req.dbUser!.id);
      if (!detail) return res.status(404).json({ error: 'Project not found.' });
      if (detail.segments.length === 0) {
        return res.status(400).json({ error: 'Transcribe the media before exporting.' });
      }

      const targetLang =
        typeof req.body?.language === 'string' && req.body.language.trim()
          ? req.body.language.trim()
          : null;
      const includeSpeakers = Boolean(req.body?.includeSpeakers);
      const useOriginal = Boolean(req.body?.useOriginal);
      const useCorrected = Boolean(req.body?.useCorrected);
      const translation =
        format === 'txt_translated' || targetLang
          ? detail.translations.find((t) =>
              targetLang ? t.targetLanguage === targetLang : true
            ) || null
          : null;

      if (format === 'txt_translated' && !translation) {
        return res.status(400).json({ error: 'Generate a translation first before exporting translated text.' });
      }

      const clipStartRaw = Number(req.body?.clipStartSec);
      const clipEndRaw = Number(req.body?.clipEndSec);
      const hasClip =
        Number.isFinite(clipStartRaw) && Number.isFinite(clipEndRaw) && clipEndRaw > clipStartRaw;
      const clipStartSec = hasClip ? Math.max(0, clipStartRaw) : null;
      const clipEndSec = hasClip ? Math.min(Math.max(1, detail.media.durationSec), clipEndRaw) : null;

      const allowedRatios: VoiceStudioAspectRatio[] = ['original', '9:16', '16:9', '1:1'];
      const allowedRes: VoiceStudioVideoResolution[] = ['480p', '720p', '1080p'];
      const allowedQualities: VoiceStudioVideoQuality[] = ['standard', 'high'];
      const aspectRatio: VoiceStudioAspectRatio = allowedRatios.includes(req.body?.aspectRatio)
        ? req.body.aspectRatio
        : detail.captionStyle.aspectRatio || 'original';
      const resolution: VoiceStudioVideoResolution = allowedRes.includes(req.body?.resolution)
        ? req.body.resolution
        : detail.captionStyle.videoResolution || '720p';
      const quality: VoiceStudioVideoQuality = allowedQualities.includes(req.body?.quality)
        ? req.body.quality
        : detail.captionStyle.videoQuality || 'standard';

      const { mimeType, ext } = getExportMimeAndExt(format);
      const suffix = hasClip
        ? '_highlight'
        : format === 'chapters_txt'
          ? '_chapters'
          : format === 'summary_txt'
            ? '_summary'
            : format === 'mp4_soft'
              ? '_softsub'
              : translation
                ? `_${translation.targetLanguage}`
                : useOriginal
                  ? '_original'
                  : useCorrected
                    ? '_corrected'
                    : format === 'txt_timestamps'
                      ? '_timestamps'
                      : format === 'txt_speakers'
                        ? '_speakers'
                        : '';
      const filename = sanitizeDownloadFilename(`${detail.title}${suffix}`, ext);
      const storageKey = generateStorageKey(ext);
      const outPath = resolveConfinedPath(VOICE_STUDIO_EXPORTS_DIR, storageKey);

      let sizeBytes = 0;

      if (format === 'mp4_burned' || format === 'mp4_soft') {
        const raw = await getRawProjectForUser(projectId, req.dbUser!.id);
        if (!raw || !raw.storageKey || raw.mediaExpired) {
          return res.status(400).json({
            error: 'Original media file has expired or been removed. Re-upload to render video exports.',
          });
        }
        const mediaPath = resolveConfinedPath(VOICE_STUDIO_UPLOADS_DIR, raw.storageKey);
        if (!fs.existsSync(mediaPath)) {
          return res.status(400).json({ error: 'Original media file is not available on disk.' });
        }

        if (format === 'mp4_burned') {
          const dims = resolveOutputDimensions({
            aspectRatio,
            resolution,
            sourceWidth: detail.media.width,
            sourceHeight: detail.media.height,
          });
          const assKey = generateStorageKey('.ass');
          const assPath = resolveConfinedPath(VOICE_STUDIO_WORK_DIR, assKey);
          tempFiles.push(assPath);

          const assContent = buildAssSubtitleFile({
            segments: detail.segments,
            speakers: detail.speakers,
            style: { ...detail.captionStyle, aspectRatio, videoResolution: resolution, videoQuality: quality },
            translation: detail.captionStyle.useTranslation ? translation : targetLang ? translation : null,
            playResX: dims.width,
            playResY: dims.height,
            clipStartSec,
            clipEndSec,
          });
          fs.writeFileSync(assPath, assContent, 'utf8');

          const burned = await burnCaptionsIntoVideo({
            mediaPath,
            assPath,
            outputPath: outPath,
            hasVideo: detail.media.hasVideo,
            durationSec: Math.max(1, detail.media.durationSec),
            aspectRatio,
            resolution,
            quality,
            sourceWidth: detail.media.width,
            sourceHeight: detail.media.height,
            clipStartSec,
            clipEndSec,
          });
          sizeBytes = burned.sizeBytes;
        } else {
          const srtKey = generateStorageKey('.srt');
          const srtPath = resolveConfinedPath(VOICE_STUDIO_WORK_DIR, srtKey);
          tempFiles.push(srtPath);
          const srtText = buildSrtExport({
            segments: detail.segments,
            speakers: detail.speakers,
            includeSpeakers,
            useOriginal,
            useCorrected,
            translation: detail.captionStyle.useTranslation ? translation : targetLang ? translation : null,
          });
          fs.writeFileSync(srtPath, srtText, 'utf8');
          const embedded = await embedSoftSubtitlesIntoVideo({
            mediaPath,
            srtPath,
            outputPath: outPath,
            hasVideo: detail.media.hasVideo,
            durationSec: Math.max(1, detail.media.durationSec),
            language: translation?.targetLanguage || detail.detectedLanguage || 'und',
          });
          sizeBytes = embedded.sizeBytes;
        }
      } else {
        let buffer: Buffer;
        if (format === 'txt' || format === 'txt_timestamps' || format === 'txt_speakers' || format === 'txt_translated') {
          const text = buildTxtExport({
            title: detail.title,
            segments: detail.segments,
            speakers: detail.speakers,
            includeTimestamps: format === 'txt_timestamps' || Boolean(req.body?.includeTimestamps),
            includeSpeakers: format === 'txt_speakers' || includeSpeakers,
            useOriginal,
            useCorrected,
            translation,
          });
          buffer = Buffer.from(text, 'utf8');
        } else if (format === 'srt') {
          const srt = buildSrtExport({
            segments: detail.segments,
            speakers: detail.speakers,
            includeSpeakers,
            useOriginal,
            useCorrected,
            translation,
          });
          buffer = Buffer.from(srt, 'utf8');
        } else if (format === 'vtt') {
          const vtt = buildVttExport({
            segments: detail.segments,
            speakers: detail.speakers,
            includeSpeakers,
            useOriginal,
            useCorrected,
            translation,
          });
          buffer = Buffer.from(vtt, 'utf8');
        } else if (format === 'csv') {
          const csv = buildCsvExport({
            segments: detail.segments,
            speakers: detail.speakers,
            useOriginal,
            useCorrected,
            translation,
          });
          buffer = Buffer.from(csv, 'utf8');
        } else if (format === 'chapters_txt') {
          const ch = buildChaptersExport({
            title: detail.title,
            podcastTools: detail.podcastTools,
            segments: detail.segments,
          });
          buffer = Buffer.from(ch, 'utf8');
        } else if (format === 'summary_txt') {
          const sum = buildSummaryExport({
            title: detail.title,
            tools: detail.podcastTools,
            detectedLanguage: detail.detectedLanguage,
          });
          buffer = Buffer.from(sum, 'utf8');
        } else if (format === 'json') {
          buffer = Buffer.from(buildJsonExport(detail, translation), 'utf8');
        } else if (format === 'docx') {
          buffer = await buildDocxExport({
            title: detail.title,
            segments: detail.segments,
            speakers: detail.speakers,
            detectedLanguage: detail.detectedLanguage,
            useOriginal,
            useCorrected,
            translation,
          });
        } else {
          buffer = await buildPdfExport({
            title: detail.title,
            segments: detail.segments,
            speakers: detail.speakers,
            detectedLanguage: detail.detectedLanguage,
            useOriginal,
            useCorrected,
            translation,
          });
        }
        fs.writeFileSync(outPath, buffer);
        sizeBytes = buffer.length;
      }

      const exportRecord = await createExportRecord({
        projectId,
        userId: req.dbUser!.id,
        format,
        filename,
        storageKey,
        mimeType,
        sizeBytes,
        language: translation?.targetLanguage || detail.detectedLanguage || null,
        retentionHours: detail.retentionHours,
      });

      res.status(201).json({
        exportRecord,
        downloadUrl: `/api/voice-studio/exports/${exportRecord.id}/download`,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Export generation failed.' });
    } finally {
      for (const p of tempFiles) safeUnlinkAbsolute(p);
    }
  });

  // Download generated export securely with UTF-8/Bengali filename headers
  router.get('/voice-studio/exports/:exportId/download', requireAuth, async (req: AuthRequest, res: Response) => {
    const exportId = req.params.exportId;
    if (!isValidUuid(exportId)) {
      return res.status(400).json({ error: 'Invalid export ID.' });
    }
    try {
      const record = await getExportRecordForUser(exportId, req.dbUser!.id);
      if (!record) return res.status(404).json({ error: 'Export file not found.' });
      const filePath = resolveConfinedPath(VOICE_STUDIO_EXPORTS_DIR, record.storageKey);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Export file has expired. Please regenerate it.' });
      }
      res.setHeader('Content-Type', record.mimeType);
      res.setHeader('Content-Disposition', formatContentDisposition(record.filename));
      res.setHeader('Content-Length', String(fs.statSync(filePath).size));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Download failed.' });
    }
  });

  // Delete project and purge all associated disk media + exports
  router.delete('/voice-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    if (!isValidUuid(projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    try {
      cancelVoiceStudioJob(projectId);
      const deleted = await deleteVoiceStudioProject(projectId, req.dbUser!.id);
      if (!deleted) return res.status(404).json({ error: 'Project not found.' });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete project.' });
    }
  });

  // Manual trigger for expired file cleanup scoped safely on server
  void cleanupExpiredVoiceStudioFiles();
  const cleanupTimer = setInterval(() => {
    void cleanupExpiredVoiceStudioFiles();
  }, 60 * 60_000);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  return router;
}
