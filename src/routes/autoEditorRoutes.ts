import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { db } from '../db/index.ts';
import {
  autoEditorAnalyses,
  autoEditorAssets,
  autoEditorEditPlans,
  autoEditorProjects,
  autoEditorRenderJobs,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { parseByteRange, safeContentDisposition } from '../services/books/storageService.ts';
import { isGeminiConfigured } from '../services/gemini/serverClient.ts';
import { getMediaEngineDiagnostics, runMediaBinary } from '../services/media/ffmpegBinaries.ts';
import { hasBengaliSystemFont } from '../services/voiceStudio/exportService.ts';
import { listAvailableSttProviders } from '../services/voiceStudio/sttProviders.ts';
import { probeVideoFile } from '../services/autoEditor/mediaProbeService.ts';
import { convertAutoEditPlanToMotionProject } from '../services/autoEditor/motionBridge.ts';
import { generateAiDirectorPlan } from '../services/autoEditor/planGenerator.ts';
import { validateAndSanitizeAutoEditPlan } from '../services/autoEditor/planValidator.ts';
import {
  cancelAutoEditorJob,
  enqueueAnalyzeJob,
  enqueueRenderJob,
  getAutoEditorMaxConcurrency,
  retryAutoEditorJob,
} from '../services/autoEditor/renderWorker.ts';
import {
  detectSilenceViaFfmpeg,
  protectSpeechInSilenceRanges,
} from '../services/autoEditor/signalAnalyzer.ts';
import { selectImportantSentences } from '../services/autoEditor/sttBridge.ts';
import {
  ALLOWED_AUDIO_EXTENSIONS,
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_VIDEO_EXTENSIONS,
  AUTO_EDITOR_CHUNK_SIZE_BYTES,
  AUTO_EDITOR_EXPORTS_DIR,
  AUTO_EDITOR_MAX_UPLOAD_BYTES,
  AUTO_EDITOR_UPLOADS_DIR,
  abortUploadSession,
  assembleUploadSession,
  computeFileSha256,
  detectVideoContainerMagic,
  ensureAutoEditorDirs,
  generateSafeAssetKey,
  getAutoEditorDirForKind,
  getAutoEditorStorageBackendInfo,
  getChunkUploadSession,
  initChunkUploadSession,
  readFileHeaderBytes,
  resolveConfinedAutoEditorPath,
  safeUnlinkAutoEditorFile,
  saveUploadChunk,
} from '../services/autoEditor/storageAdapter.ts';
import type {
  AutoEditPlan,
  AutoEditorAnalysis,
  AutoEditorAspectRatio,
  AutoEditorAssetKind,
  AutoEditorAssetRecord,
  AutoEditorCapabilities,
  AutoEditorEditPlanRecord,
  AutoEditorMediaProbe,
  AutoEditorPlatform,
  AutoEditorProjectDetail,
  AutoEditorProjectSummary,
  AutoEditorQualityReport,
  AutoEditorRenderJobRecord,
  AutoEditorSilenceRange,
  AutoEditorTranscriptSegment,
} from '../types/autoEditor.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_PLATFORMS = new Set<AutoEditorPlatform>(['reels', 'shorts', 'tiktok', 'youtube', 'podcast', 'custom']);
const VALID_ASPECT_RATIOS = new Set<AutoEditorAspectRatio>(['9:16', '16:9', '1:1', '4:5']);

// Ephemeral HMAC key fallback per server boot if no dedicated secret env var is set
const EPHEMERAL_STREAM_SECRET = crypto.randomBytes(32).toString('hex');
function getStreamTokenSecret(): string {
  return (
    process.env.AUTO_EDITOR_STREAM_SECRET ||
    process.env.BOOK_STREAM_SECRET ||
    process.env.SESSION_SECRET ||
    EPHEMERAL_STREAM_SECRET
  );
}

function signAutoEditorStreamToken(kind: 'asset' | 'job', resourceId: string, userId: number, ttlSec = 7200): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${kind}.${resourceId}.${userId}.${exp}`;
  const sig = crypto.createHmac('sha256', getStreamTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAutoEditorStreamToken(
  token: string,
  expectedKind: 'asset' | 'job',
  expectedResourceId: string
): { valid: boolean; userId: number } {
  if (!token || typeof token !== 'string') return { valid: false, userId: 0 };
  const parts = token.split('.');
  if (parts.length !== 5) return { valid: false, userId: 0 };
  const [kind, resourceId, userIdStr, expStr, sig] = parts;
  if (kind !== expectedKind || resourceId !== expectedResourceId) return { valid: false, userId: 0 };
  const exp = Number(expStr);
  const userId = Number(userIdStr);
  if (!Number.isFinite(exp) || !Number.isInteger(userId) || exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, userId: 0 };
  }
  const payload = `${kind}.${resourceId}.${userIdStr}.${expStr}`;
  const expectedSig = crypto.createHmac('sha256', getStreamTokenSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, userId: 0 };
  }
  return { valid: true, userId };
}

function streamFileWithRange(req: Request, res: Response, filePath: string, mimeType: string, filename: string, asAttachment: boolean): void {
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Media file not found on server.' });
    return;
  }
  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', safeContentDisposition(filename, !asAttachment));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');

  const rangeHeader = req.headers.range;
  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, totalSize);
    if (parsed === 'invalid') {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      res.status(416).end();
      return;
    }
    if (parsed) {
      const { start, end } = parsed;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }
  res.setHeader('Content-Length', String(totalSize));
  fs.createReadStream(filePath).pipe(res);
}

let cachedFilterCaps: {
  checkedAt: number;
  hasLibass: boolean;
  hasXfade: boolean;
  hasScdet: boolean;
  hasSidechainCompress: boolean;
  hevcSupported: boolean;
} | null = null;

async function inspectFfmpegFilters(): Promise<{
  hasLibass: boolean;
  hasXfade: boolean;
  hasScdet: boolean;
  hasSidechainCompress: boolean;
  hevcSupported: boolean;
}> {
  if (cachedFilterCaps && Date.now() - cachedFilterCaps.checkedAt < 60_000) {
    return cachedFilterCaps;
  }
  let hasLibass = false;
  let hasXfade = false;
  let hasScdet = false;
  let hasSidechainCompress = false;
  let hevcSupported = false;
  try {
    const { stdout } = await runMediaBinary('ffmpeg', ['-hide_banner', '-filters'], { timeoutMs: 8000 });
    hasLibass = /\bass\b/.test(stdout);
    hasXfade = /\bxfade\b/.test(stdout);
    hasScdet = /\bscdet\b/.test(stdout);
    hasSidechainCompress = /\bsidechaincompress\b/.test(stdout);
  } catch {
    // defaults stay false
  }
  try {
    const { stdout } = await runMediaBinary('ffmpeg', ['-hide_banner', '-decoders'], { timeoutMs: 8000 });
    hevcSupported = /\bhevc\b/.test(stdout);
  } catch {
    // false
  }
  cachedFilterCaps = {
    checkedAt: Date.now(),
    hasLibass,
    hasXfade,
    hasScdet,
    hasSidechainCompress,
    hevcSupported,
  };
  return cachedFilterCaps;
}

function validateExtensionForKind(kind: AutoEditorAssetKind, filename: string): { ok: boolean; ext: string; mime: string } {
  const ext = path.extname(filename || '').toLowerCase();
  if (kind === 'source_video') {
    if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) return { ok: false, ext, mime: '' };
    const mimeMap: Record<string, string> = {
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
      '.webm': 'video/webm',
      '.mkv': 'video/x-matroska',
    };
    return { ok: true, ext, mime: mimeMap[ext] || 'video/mp4' };
  }
  if (kind === 'bgm' || kind === 'sfx') {
    if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) return { ok: false, ext, mime: '' };
    const mimeMap: Record<string, string> = {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.m4a': 'audio/mp4',
      '.ogg': 'audio/ogg',
      '.aac': 'audio/aac',
    };
    return { ok: true, ext, mime: mimeMap[ext] || 'audio/mpeg' };
  }
  if (kind === 'logo' || kind === 'image_overlay') {
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) return { ok: false, ext, mime: '' };
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };
    return { ok: true, ext, mime: mimeMap[ext] || 'image/png' };
  }
  return { ok: false, ext, mime: '' };
}

function mapAssetRow(row: typeof autoEditorAssets.$inferSelect, userId: number): AutoEditorAssetRecord {
  const tok = signAutoEditorStreamToken('asset', row.id, userId);
  return {
    id: row.id,
    projectId: row.projectId,
    kind: row.kind as AutoEditorAssetKind,
    storageBackend: (row.storageBackend === 'gcs' ? 'gcs' : 'local_disk'),
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    probe: (row.probeJson as unknown as AutoEditorMediaProbe) || null,
    streamUrl: `/api/auto-editor/projects/${row.projectId}/assets/${row.id}/stream?token=${encodeURIComponent(tok)}`,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapJobRow(row: typeof autoEditorRenderJobs.$inferSelect, userId: number): AutoEditorRenderJobRecord {
  const tok = row.outputAssetId ? signAutoEditorStreamToken('job', row.id, userId) : null;
  return {
    id: row.id,
    projectId: row.projectId,
    planId: row.planId,
    jobType: row.jobType as AutoEditorRenderJobRecord['jobType'],
    status: row.status as AutoEditorRenderJobRecord['status'],
    stage: row.stage as AutoEditorRenderJobRecord['stage'],
    stageLabel: row.stageLabel,
    progressPct: row.progressPct,
    attempt: row.attempt,
    maxAttempts: row.maxAttempts,
    outputAssetId: row.outputAssetId,
    downloadUrl: tok ? `/api/auto-editor/jobs/${row.id}/download?token=${encodeURIComponent(tok)}` : null,
    qualityReport: (row.qualityReportJson as unknown as AutoEditorQualityReport) || null,
    errorMessage: row.errorMessage,
    logs: Array.isArray(row.logsJson) ? (row.logsJson as unknown as AutoEditorRenderJobRecord['logs']) : [],
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapAnalysisRow(row: typeof autoEditorAnalyses.$inferSelect): AutoEditorAnalysis {
  return {
    id: row.id,
    projectId: row.projectId,
    assetId: row.assetId,
    probe: row.probeJson as unknown as AutoEditorMediaProbe,
    silenceRanges: (row.silenceRangesJson as unknown as AutoEditorSilenceRange[]) || [],
    sceneCuts: (row.sceneCutsJson as unknown as AutoEditorAnalysis['sceneCuts']) || [],
    audioMetrics: row.audioMetricsJson as unknown as AutoEditorAnalysis['audioMetrics'],
    transcript: row.transcriptJson as unknown as AutoEditorAnalysis['transcript'],
    visual: row.visualJson as unknown as AutoEditorAnalysis['visual'],
    uncertaintySummary: Array.isArray(row.uncertaintySummaryJson) ? row.uncertaintySummaryJson : [],
    createdAt: row.createdAt.toISOString(),
  };
}

function mapPlanRow(row: typeof autoEditorEditPlans.$inferSelect): AutoEditorEditPlanRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    version: row.version,
    prompt: row.prompt,
    generatedBy: row.generatedBy as AutoEditorEditPlanRecord['generatedBy'],
    providerUsed: row.providerUsed,
    summary: row.summary,
    plan: row.planJson as unknown as AutoEditPlan,
    isLocked: row.isLocked,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createAutoEditorRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();
  ensureAutoEditorDirs();

  const smallUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        ensureAutoEditorDirs();
        cb(null, AUTO_EDITOR_UPLOADS_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
        cb(null, generateSafeAssetKey(ext));
      },
    }),
    limits: { fileSize: 60 * 1024 * 1024 },
  });

  // 1. Capabilities probe (authenticated)
  router.get('/auto-editor/capabilities', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const [diag, filters] = await Promise.all([
        getMediaEngineDiagnostics(false),
        inspectFfmpegFilters(),
      ]);
      const storage = getAutoEditorStorageBackendInfo();
      const sttProviders = listAvailableSttProviders()
        .filter((p) => p.id !== 'auto')
        .map((p) => ({
          id: p.id,
          label: p.label,
          configured: p.configured,
          supportsWordTimings: /whisper|google/i.test(String(p.id)),
        }));

      const payload: AutoEditorCapabilities = {
        ffmpegAvailable: diag.ffmpeg.available,
        ffprobeAvailable: diag.ffprobe.available,
        ffmpegVersion: diag.ffmpeg.version,
        ffprobeVersion: diag.ffprobe.version,
        hasLibass: filters.hasLibass,
        hasXfade: filters.hasXfade,
        hasScdet: filters.hasScdet,
        hasSidechainCompress: filters.hasSidechainCompress,
        hasBengaliFont: hasBengaliSystemFont(),
        hevcSupported: filters.hevcSupported,
        storageBackend: storage.activeBackend,
        gcsBucketConfigured: storage.gcsBucketConfigured,
        maxUploadBytes: AUTO_EDITOR_MAX_UPLOAD_BYTES,
        chunkSizeBytes: AUTO_EDITOR_CHUNK_SIZE_BYTES,
        maxConcurrentJobs: getAutoEditorMaxConcurrency(),
        aiProvidersConfigured: {
          gemini: isGeminiConfigured(),
          sttProviders,
        },
        supportedFormats: ['mp4', 'mov', 'webm', 'mkv'],
        supportedAspectRatios: ['9:16', '16:9', '1:1', '4:5'],
        supportedResolutions: ['480p', '720p', '1080p', '1440p', '4k'],
      };
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to inspect capabilities.' });
    }
  });

  // 2. List projects
  router.get('/auto-editor/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const rows = await db
        .select()
        .from(autoEditorProjects)
        .where(eq(autoEditorProjects.userId, userId))
        .orderBy(desc(autoEditorProjects.updatedAt))
        .limit(50);

      const summaries: AutoEditorProjectSummary[] = await Promise.all(
        rows.map(async (p) => {
          const [src] = await db
            .select()
            .from(autoEditorAssets)
            .where(and(eq(autoEditorAssets.projectId, p.id), eq(autoEditorAssets.kind, 'source_video')))
            .orderBy(desc(autoEditorAssets.createdAt))
            .limit(1);
          const [latestJob] = await db
            .select()
            .from(autoEditorRenderJobs)
            .where(eq(autoEditorRenderJobs.projectId, p.id))
            .orderBy(desc(autoEditorRenderJobs.createdAt))
            .limit(1);
          const probe = src?.probeJson as unknown as AutoEditorMediaProbe | null;
          return {
            id: p.id,
            title: p.title,
            targetPlatform: (p.targetPlatform as AutoEditorPlatform) || 'reels',
            aspectRatio: (p.aspectRatio as AutoEditorAspectRatio) || '9:16',
            targetDurationSec: p.targetDurationSec,
            stylePreset: p.stylePreset,
            language: p.language,
            status: p.status as AutoEditorProjectSummary['status'],
            activePlanId: p.activePlanId,
            silenceThresholdDb: p.silenceThresholdDb,
            silenceMinSec: (p.silenceMinMs || 500) / 1000,
            sourceAssetId: src?.id || null,
            sourceFilename: src?.originalFilename || null,
            sourceDurationSec: probe?.durationSec ?? null,
            latestJobStatus: latestJob?.status || null,
            latestJobProgressPct: latestJob?.progressPct ?? null,
            createdAt: p.createdAt.toISOString(),
            updatedAt: p.updatedAt.toISOString(),
          };
        })
      );
      res.json({ projects: summaries });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load projects.' });
    }
  });

  // 3. Create project
  router.post('/auto-editor/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`ae_create_${userId}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = String(body.title || 'Untitled Auto Edit').trim().slice(0, 120) || 'Untitled Auto Edit';
      const description = String(body.description || '').trim().slice(0, 600);
      const targetPlatform = VALID_PLATFORMS.has(body.targetPlatform as AutoEditorPlatform)
        ? (body.targetPlatform as AutoEditorPlatform)
        : 'reels';
      const aspectRatio = VALID_ASPECT_RATIOS.has(body.aspectRatio as AutoEditorAspectRatio)
        ? (body.aspectRatio as AutoEditorAspectRatio)
        : '9:16';
      const silenceThresholdDb = Math.max(-60, Math.min(-15, Math.round(Number(body.silenceThresholdDb ?? -35))));
      const silenceMinMs = Math.max(250, Math.min(3000, Math.round(Number(body.silenceMinSec ?? 0.5) * 1000)));
      const language = String(body.language || 'auto').slice(0, 20);
      const stylePreset = String(body.stylePreset || 'viral_reels').slice(0, 40);

      const [created] = await db
        .insert(autoEditorProjects)
        .values({
          userId,
          title,
          description,
          targetPlatform,
          aspectRatio,
          stylePreset,
          language,
          silenceThresholdDb,
          silenceMinMs,
          status: 'draft',
        })
        .returning();

      res.status(201).json({
        project: {
          id: created.id,
          title: created.title,
          description: created.description,
          targetPlatform: created.targetPlatform,
          aspectRatio: created.aspectRatio,
          targetDurationSec: created.targetDurationSec,
          stylePreset: created.stylePreset,
          language: created.language,
          status: created.status,
          activePlanId: created.activePlanId,
          silenceThresholdDb: created.silenceThresholdDb,
          silenceMinSec: created.silenceMinMs / 1000,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create project.' });
    }
  });

  // 4. Get full project detail
  router.get('/auto-editor/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, id), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const [assetRows, analysisRows, planRows, jobRows] = await Promise.all([
        db
          .select()
          .from(autoEditorAssets)
          .where(eq(autoEditorAssets.projectId, id))
          .orderBy(desc(autoEditorAssets.createdAt)),
        db
          .select()
          .from(autoEditorAnalyses)
          .where(eq(autoEditorAnalyses.projectId, id))
          .orderBy(desc(autoEditorAnalyses.createdAt))
          .limit(1),
        db
          .select()
          .from(autoEditorEditPlans)
          .where(eq(autoEditorEditPlans.projectId, id))
          .orderBy(desc(autoEditorEditPlans.version))
          .limit(20),
        db
          .select()
          .from(autoEditorRenderJobs)
          .where(eq(autoEditorRenderJobs.projectId, id))
          .orderBy(desc(autoEditorRenderJobs.createdAt))
          .limit(25),
      ]);

      const src = assetRows.find((a) => a.kind === 'source_video') || null;
      const srcProbe = src?.probeJson as unknown as AutoEditorMediaProbe | null;
      const detail: AutoEditorProjectDetail = {
        id: project.id,
        title: project.title,
        description: project.description,
        targetPlatform: project.targetPlatform as AutoEditorPlatform,
        aspectRatio: project.aspectRatio as AutoEditorAspectRatio,
        targetDurationSec: project.targetDurationSec,
        stylePreset: project.stylePreset,
        language: project.language,
        status: project.status as AutoEditorProjectDetail['status'],
        activePlanId: project.activePlanId,
        voiceStudioProjectId: project.voiceStudioProjectId,
        silenceThresholdDb: project.silenceThresholdDb,
        silenceMinSec: project.silenceMinMs / 1000,
        sourceAssetId: src?.id || null,
        sourceFilename: src?.originalFilename || null,
        sourceDurationSec: srcProbe?.durationSec ?? null,
        latestJobStatus: jobRows[0]?.status || null,
        latestJobProgressPct: jobRows[0]?.progressPct ?? null,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
        assets: assetRows.map((a) => mapAssetRow(a, userId)),
        latestAnalysis: analysisRows[0] ? mapAnalysisRow(analysisRows[0]) : null,
        plans: planRows.map(mapPlanRow),
        jobs: jobRows.map((j) => mapJobRow(j, userId)),
      };
      res.json({ project: detail });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load project.' });
    }
  });

  // 5. Update project metadata
  router.patch('/auto-editor/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [existing] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, id), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.title === 'string') patch.title = body.title.trim().slice(0, 120) || existing.title;
      if (typeof body.description === 'string') patch.description = body.description.trim().slice(0, 600);
      if (VALID_PLATFORMS.has(body.targetPlatform as AutoEditorPlatform)) patch.targetPlatform = body.targetPlatform;
      if (VALID_ASPECT_RATIOS.has(body.aspectRatio as AutoEditorAspectRatio)) patch.aspectRatio = body.aspectRatio;
      if (typeof body.stylePreset === 'string') patch.stylePreset = body.stylePreset.slice(0, 40);
      if (typeof body.language === 'string') patch.language = body.language.slice(0, 20);
      if (body.silenceThresholdDb !== undefined) {
        patch.silenceThresholdDb = Math.max(-60, Math.min(-15, Math.round(Number(body.silenceThresholdDb))));
      }
      if (body.silenceMinSec !== undefined) {
        patch.silenceMinMs = Math.max(250, Math.min(3000, Math.round(Number(body.silenceMinSec) * 1000)));
      }
      if (typeof body.activePlanId === 'string' && UUID_RE.test(body.activePlanId)) {
        patch.activePlanId = body.activePlanId;
      }

      await db
        .update(autoEditorProjects)
        .set(patch)
        .where(and(eq(autoEditorProjects.id, id), eq(autoEditorProjects.userId, userId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update project.' });
    }
  });

  // 6. Delete project + clean up disk files
  router.delete('/auto-editor/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [existing] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, id), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const assets = await db
        .select({ kind: autoEditorAssets.kind, storageKey: autoEditorAssets.storageKey })
        .from(autoEditorAssets)
        .where(eq(autoEditorAssets.projectId, id));

      for (const a of assets) {
        safeUnlinkAutoEditorFile(getAutoEditorDirForKind(a.kind as AutoEditorAssetKind), a.storageKey);
      }

      await db.delete(autoEditorProjects).where(and(eq(autoEditorProjects.id, id), eq(autoEditorProjects.userId, userId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete project.' });
    }
  });

  // 7. Chunked resumable upload — init
  router.post('/auto-editor/projects/:id/uploads/init', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select({ id: autoEditorProjects.id })
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const kind = (['source_video', 'bgm', 'sfx', 'logo', 'image_overlay'].includes(String(body.kind))
        ? String(body.kind)
        : 'source_video') as AutoEditorAssetKind;
      const filename = String(body.filename || '').trim();
      const totalSizeBytes = Number(body.totalSizeBytes || 0);
      const totalChunks = Number(body.totalChunks || 0);

      if (!filename || !Number.isFinite(totalSizeBytes) || totalSizeBytes <= 0) {
        res.status(400).json({ error: 'Filename and positive totalSizeBytes are required.' });
        return;
      }
      if (totalSizeBytes > AUTO_EDITOR_MAX_UPLOAD_BYTES) {
        res.status(413).json({
          error: `File exceeds maximum allowed size (${Math.round(AUTO_EDITOR_MAX_UPLOAD_BYTES / (1024 * 1024))} MB).`,
        });
        return;
      }
      if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 200) {
        res.status(400).json({ error: 'Invalid totalChunks value.' });
        return;
      }

      const extCheck = validateExtensionForKind(kind, filename);
      if (!extCheck.ok) {
        res.status(400).json({ error: `Unsupported file extension "${extCheck.ext}" for ${kind}.` });
        return;
      }

      const session = initChunkUploadSession({
        userId,
        projectId,
        kind,
        originalFilename: path.basename(filename),
        safeExt: extCheck.ext,
        mimeType: extCheck.mime,
        totalSizeBytes,
        totalChunks,
      });

      if (kind === 'source_video') {
        await db
          .update(autoEditorProjects)
          .set({ status: 'uploading', updatedAt: new Date() })
          .where(eq(autoEditorProjects.id, projectId));
      }

      res.status(201).json({
        uploadId: session.uploadId,
        chunkSizeBytes: AUTO_EDITOR_CHUNK_SIZE_BYTES,
        totalChunks: session.totalChunks,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initialize upload.' });
    }
  });

  // 8. Chunked resumable upload — put chunk
  router.put(
    '/auto-editor/uploads/:uploadId/chunk/:index',
    requireAuth,
    express.raw({ type: '*/*', limit: '12mb' }),
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = req.dbUser!.id;
        const { uploadId, index } = req.params;
        const session = getChunkUploadSession(uploadId);
        if (!session || session.userId !== userId) {
          res.status(404).json({ error: 'Upload session not found.' });
          return;
        }
        const chunkIndex = Number(index);
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Empty chunk payload.' });
          return;
        }
        const updated = saveUploadChunk(uploadId, chunkIndex, req.body);
        res.json({
          uploadId: updated.uploadId,
          receivedCount: updated.receivedChunks.length,
          totalChunks: updated.totalChunks,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save chunk.' });
      }
    }
  );

  // 9. Chunked resumable upload — complete & validate
  router.post('/auto-editor/uploads/:uploadId/complete', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const { uploadId } = req.params;
      const existingSession = getChunkUploadSession(uploadId);
      if (!existingSession || existingSession.userId !== userId) {
        res.status(404).json({ error: 'Upload session not found.' });
        return;
      }

      const assembled = await assembleUploadSession(uploadId);
      let probe: AutoEditorMediaProbe | null = null;

      if (assembled.session.kind === 'source_video') {
        const header = readFileHeaderBytes(assembled.fullPath, 32);
        const magic = detectVideoContainerMagic(header);
        if (!magic) {
          safeUnlinkAutoEditorFile(getAutoEditorDirForKind('source_video'), assembled.storageKey);
          await db
            .update(autoEditorProjects)
            .set({ status: 'draft', updatedAt: new Date() })
            .where(eq(autoEditorProjects.id, assembled.session.projectId));
          res.status(400).json({
            error: 'Invalid or corrupted video container (magic-byte check failed). Upload a real MP4, MOV, WebM, or MKV file.',
          });
          return;
        }
        probe = await probeVideoFile(assembled.fullPath);
        if (!probe.valid || !probe.hasVideo) {
          safeUnlinkAutoEditorFile(getAutoEditorDirForKind('source_video'), assembled.storageKey);
          await db
            .update(autoEditorProjects)
            .set({ status: 'draft', updatedAt: new Date() })
            .where(eq(autoEditorProjects.id, assembled.session.projectId));
          res.status(400).json({
            error: probe.error || 'Corrupted or unreadable video file.',
          });
          return;
        }
      }

      const [assetRow] = await db
        .insert(autoEditorAssets)
        .values({
          projectId: assembled.session.projectId,
          userId,
          kind: assembled.session.kind,
          storageBackend: 'local_disk',
          storageKey: assembled.storageKey,
          originalFilename: assembled.session.originalFilename,
          mimeType: assembled.session.mimeType,
          sizeBytes: assembled.sizeBytes,
          sha256: assembled.sha256,
          probeJson: probe ? (probe as unknown as Record<string, unknown>) : null,
        })
        .returning();

      if (assembled.session.kind === 'source_video') {
        await db
          .update(autoEditorProjects)
          .set({ status: 'draft', updatedAt: new Date() })
          .where(eq(autoEditorProjects.id, assembled.session.projectId));
      }

      res.status(201).json({
        asset: mapAssetRow(assetRow, userId),
        probe,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to finalize upload.' });
    }
  });

  // 10. Cancel / abort chunked upload
  router.delete('/auto-editor/uploads/:uploadId', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const session = getChunkUploadSession(req.params.uploadId);
    if (session && session.userId !== userId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    abortUploadSession(req.params.uploadId);
    if (session && session.kind === 'source_video') {
      await db
        .update(autoEditorProjects)
        .set({ status: 'draft', updatedAt: new Date() })
        .where(eq(autoEditorProjects.id, session.projectId));
    }
    res.json({ ok: true });
  });

  // 11. Single-shot asset upload (BGM, SFX, logo, small videos)
  router.post(
    '/auto-editor/projects/:id/assets',
    requireAuth,
    smallUpload.single('file'),
    async (req: AuthRequest, res: Response) => {
      const projectId = req.params.id;
      const userId = req.dbUser!.id;
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }
      const cleanup = () => safeUnlinkAutoEditorFile(AUTO_EDITOR_UPLOADS_DIR, file.filename);
      if (!UUID_RE.test(projectId)) {
        cleanup();
        res.status(400).json({ error: 'Invalid project ID.' });
        return;
      }
      try {
        const [project] = await db
          .select({ id: autoEditorProjects.id })
          .from(autoEditorProjects)
          .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
          .limit(1);
        if (!project) {
          cleanup();
          res.status(404).json({ error: 'Project not found.' });
          return;
        }
        const kind = (['source_video', 'bgm', 'sfx', 'logo', 'image_overlay'].includes(String(req.body?.kind))
          ? String(req.body.kind)
          : 'bgm') as AutoEditorAssetKind;
        const extCheck = validateExtensionForKind(kind, file.originalname);
        if (!extCheck.ok) {
          cleanup();
          res.status(400).json({ error: `Unsupported file extension "${extCheck.ext}" for ${kind}.` });
          return;
        }

        let probe: AutoEditorMediaProbe | null = null;
        if (kind === 'source_video') {
          const header = readFileHeaderBytes(file.path, 32);
          if (!detectVideoContainerMagic(header)) {
            cleanup();
            res.status(400).json({ error: 'Invalid video container (magic-byte check failed).' });
            return;
          }
          probe = await probeVideoFile(file.path);
          if (!probe.valid || !probe.hasVideo) {
            cleanup();
            res.status(400).json({ error: probe.error || 'Corrupted video file.' });
            return;
          }
        }

        const sha256 = await computeFileSha256(file.path);
        const [assetRow] = await db
          .insert(autoEditorAssets)
          .values({
            projectId,
            userId,
            kind,
            storageBackend: 'local_disk',
            storageKey: file.filename,
            originalFilename: path.basename(file.originalname).slice(0, 180),
            mimeType: extCheck.mime,
            sizeBytes: file.size,
            sha256,
            probeJson: probe ? (probe as unknown as Record<string, unknown>) : null,
          })
          .returning();

        res.status(201).json({ asset: mapAssetRow(assetRow, userId), probe });
      } catch (err) {
        cleanup();
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to upload asset.' });
      }
    }
  );

  // 12. Stream asset with HTTP Range support (signed HMAC token for <video> tags)
  router.get('/auto-editor/projects/:id/assets/:assetId/stream', async (req: Request, res: Response) => {
    const { id: projectId, assetId } = req.params;
    if (!UUID_RE.test(projectId) || !UUID_RE.test(assetId)) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const token = String(req.query.token || '');
    const check = verifyAutoEditorStreamToken(token, 'asset', assetId);
    if (!check.valid) {
      res.status(401).json({ error: 'Invalid or expired stream token.' });
      return;
    }
    try {
      const [asset] = await db
        .select()
        .from(autoEditorAssets)
        .where(
          and(
            eq(autoEditorAssets.id, assetId),
            eq(autoEditorAssets.projectId, projectId),
            eq(autoEditorAssets.userId, check.userId)
          )
        )
        .limit(1);
      if (!asset) {
        res.status(404).json({ error: 'Asset not found.' });
        return;
      }
      const fullPath = resolveConfinedAutoEditorPath(
        getAutoEditorDirForKind(asset.kind as AutoEditorAssetKind),
        asset.storageKey
      );
      streamFileWithRange(req, res, fullPath, asset.mimeType, asset.originalFilename, req.query.download === '1');
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Stream error.' });
    }
  });

  // 13. Enqueue AI Analysis job
  router.post('/auto-editor/projects/:id/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    if (!checkRateLimit(`ae_analyze_${userId}`, 15, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait before analyzing again.' });
      return;
    }
    try {
      const [project] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const [src] = await db
        .select()
        .from(autoEditorAssets)
        .where(and(eq(autoEditorAssets.projectId, projectId), eq(autoEditorAssets.kind, 'source_video')))
        .orderBy(desc(autoEditorAssets.createdAt))
        .limit(1);
      if (!src) {
        res.status(400).json({ error: 'Please upload a source video before running analysis.' });
        return;
      }

      const jobId = await enqueueAnalyzeJob({ projectId, userId, assetId: src.id });
      res.status(202).json({ jobId, status: 'queued' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start analysis.' });
    }
  });

  // 14. Edit / correct transcript text
  router.patch('/auto-editor/projects/:id/analysis/transcript', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select({ id: autoEditorProjects.id })
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const [analysis] = await db
        .select()
        .from(autoEditorAnalyses)
        .where(eq(autoEditorAnalyses.projectId, projectId))
        .orderBy(desc(autoEditorAnalyses.createdAt))
        .limit(1);
      if (!analysis) {
        res.status(404).json({ error: 'No analysis found yet.' });
        return;
      }

      const bodySegments = Array.isArray(req.body?.segments) ? (req.body.segments as AutoEditorTranscriptSegment[]) : null;
      if (!bodySegments) {
        res.status(400).json({ error: 'segments array is required.' });
        return;
      }
      const currentTranscript = (analysis.transcriptJson || {}) as unknown as AutoEditorAnalysis['transcript'];
      const cleanedSegments: AutoEditorTranscriptSegment[] = bodySegments.slice(0, 500).map((s, idx) => ({
        id: String(s.id || `seg_${idx}`),
        startSec: Math.max(0, Number(s.startSec) || 0),
        endSec: Math.max(Number(s.startSec) + 0.2, Number(s.endSec) || Number(s.startSec) + 1),
        speakerKey: String(s.speakerKey || 'speaker_1').slice(0, 32),
        text: String(s.text || '').trim().slice(0, 600),
        language: s.language || currentTranscript.detectedLanguage || null,
        confidence: typeof s.confidence === 'number' ? s.confidence : null,
        isImportant: Boolean(s.isImportant),
        // Preserve original word timestamps ONLY if text wasn't cleared
        words: Array.isArray(s.words) && s.words.length > 0 ? s.words : null,
        source: 'manual_edit',
      }));

      const importantSentences = selectImportantSentences(cleanedSegments, 5);
      const nextTranscript: AutoEditorAnalysis['transcript'] = {
        ...currentTranscript,
        segments: cleanedSegments,
        importantSentences,
      };

      await db
        .update(autoEditorAnalyses)
        .set({ transcriptJson: nextTranscript as unknown as Record<string, unknown> })
        .where(eq(autoEditorAnalyses.id, analysis.id));

      res.json({ transcript: nextTranscript });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update transcript.' });
    }
  });

  // 15. Edit silence cut overrides or re-detect with new thresholds
  router.patch('/auto-editor/projects/:id/analysis/silences', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const [analysis] = await db
        .select()
        .from(autoEditorAnalyses)
        .where(eq(autoEditorAnalyses.projectId, projectId))
        .orderBy(desc(autoEditorAnalyses.createdAt))
        .limit(1);
      if (!analysis) {
        res.status(404).json({ error: 'No analysis found yet.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      let nextSilences: AutoEditorSilenceRange[] = [];

      if (body.redetect === true) {
        const noiseDb = Math.max(-60, Math.min(-15, Math.round(Number(body.silenceThresholdDb ?? project.silenceThresholdDb))));
        const minSilenceSec = Math.max(0.25, Math.min(3.0, Number(body.silenceMinSec ?? project.silenceMinMs / 1000)));
        const [src] = await db
          .select()
          .from(autoEditorAssets)
          .where(eq(autoEditorAssets.id, analysis.assetId))
          .limit(1);
        if (!src) {
          res.status(404).json({ error: 'Source video not found.' });
          return;
        }
        const probe = analysis.probeJson as unknown as AutoEditorMediaProbe;
        if (probe.hasAudio) {
          const sourcePath = resolveConfinedAutoEditorPath(AUTO_EDITOR_UPLOADS_DIR, src.storageKey);
          const raw = await detectSilenceViaFfmpeg({
            sourcePath,
            durationSec: probe.durationSec,
            hasAudio: true,
            noiseDb,
            minSilenceSec,
          });
          const transcript = analysis.transcriptJson as unknown as AutoEditorAnalysis['transcript'];
          nextSilences = protectSpeechInSilenceRanges(raw, transcript?.segments || [], 0.14);
        }
        await db
          .update(autoEditorProjects)
          .set({
            silenceThresholdDb: noiseDb,
            silenceMinMs: Math.round(minSilenceSec * 1000),
            updatedAt: new Date(),
          })
          .where(eq(autoEditorProjects.id, projectId));
      } else if (Array.isArray(body.silenceRanges)) {
        nextSilences = (body.silenceRanges as AutoEditorSilenceRange[]).slice(0, 300).map((r) => ({
          ...r,
          userOverride: r.userOverride === 'cut' || r.userOverride === 'keep' ? r.userOverride : undefined,
        }));
      } else {
        res.status(400).json({ error: 'Provide silenceRanges or redetect: true.' });
        return;
      }

      await db
        .update(autoEditorAnalyses)
        .set({ silenceRangesJson: nextSilences as unknown as Array<Record<string, unknown>> })
        .where(eq(autoEditorAnalyses.id, analysis.id));

      res.json({ silenceRanges: nextSilences });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update silence cuts.' });
    }
  });

  // 16. Regenerate AI Director plan
  router.post('/auto-editor/projects/:id/generate-plan', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const [analysisRow] = await db
        .select()
        .from(autoEditorAnalyses)
        .where(eq(autoEditorAnalyses.projectId, projectId))
        .orderBy(desc(autoEditorAnalyses.createdAt))
        .limit(1);
      if (!analysisRow) {
        res.status(400).json({ error: 'Run video analysis before generating an edit plan.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const aspectRatio = VALID_ASPECT_RATIOS.has(body.aspectRatio as AutoEditorAspectRatio)
        ? (body.aspectRatio as AutoEditorAspectRatio)
        : (project.aspectRatio as AutoEditorAspectRatio);
      const targetPlatform = VALID_PLATFORMS.has(body.targetPlatform as AutoEditorPlatform)
        ? (body.targetPlatform as AutoEditorPlatform)
        : (project.targetPlatform as AutoEditorPlatform);
      const stylePreset = typeof body.stylePreset === 'string' ? body.stylePreset.slice(0, 40) : project.stylePreset;
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 600) : project.description || undefined;

      const director = await generateAiDirectorPlan({
        userId,
        analysis: mapAnalysisRow(analysisRow),
        targetPlatform,
        aspectRatio,
        stylePreset,
        userPrompt: prompt || '',
      });

      const existing = await db
        .select({ version: autoEditorEditPlans.version })
        .from(autoEditorEditPlans)
        .where(eq(autoEditorEditPlans.projectId, projectId))
        .orderBy(desc(autoEditorEditPlans.version))
        .limit(1);
      const nextVer = (existing[0]?.version || 0) + 1;

      const [created] = await db
        .insert(autoEditorEditPlans)
        .values({
          projectId,
          version: nextVer,
          prompt: prompt || '',
          generatedBy: director.generatedBy,
          providerUsed: director.providerUsed,
          summary: director.summary,
          planJson: director.plan as unknown as Record<string, unknown>,
          isLocked: false,
        })
        .returning();

      await db
        .update(autoEditorProjects)
        .set({
          activePlanId: created.id,
          aspectRatio,
          targetPlatform,
          stylePreset,
          status: 'plan_ready',
          updatedAt: new Date(),
        })
        .where(eq(autoEditorProjects.id, projectId));

      res.status(201).json({ plan: mapPlanRow(created), correctionsApplied: director.correctionsApplied });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate plan.' });
    }
  });

  // 17. Save validated manual plan edit
  router.put('/auto-editor/projects/:id/plans/:planId', requireAuth, async (req: AuthRequest, res: Response) => {
    const { id: projectId, planId } = req.params;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId) || !UUID_RE.test(planId)) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    try {
      const [project] = await db
        .select({ id: autoEditorProjects.id })
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const [existingPlan] = await db
        .select()
        .from(autoEditorEditPlans)
        .where(and(eq(autoEditorEditPlans.id, planId), eq(autoEditorEditPlans.projectId, projectId)))
        .limit(1);
      if (!existingPlan) {
        res.status(404).json({ error: 'Plan not found.' });
        return;
      }
      const [analysisRow] = await db
        .select()
        .from(autoEditorAnalyses)
        .where(eq(autoEditorAnalyses.projectId, projectId))
        .orderBy(desc(autoEditorAnalyses.createdAt))
        .limit(1);

      const oldPlan = existingPlan.planJson as unknown as AutoEditPlan;
      const visualJson = (analysisRow?.visualJson || {}) as { faceBoxes?: AutoEditPlan['composition']['avoidFaceBoxes'] };
      const { plan, correctionsApplied } = validateAndSanitizeAutoEditPlan(
        (req.body?.plan || req.body) as Partial<AutoEditPlan>,
        oldPlan.sourceMedia,
        Array.isArray(visualJson.faceBoxes) ? visualJson.faceBoxes : []
      );

      const [updated] = await db
        .update(autoEditorEditPlans)
        .set({
          planJson: plan as unknown as Record<string, unknown>,
          generatedBy: 'user_edit',
        })
        .where(eq(autoEditorEditPlans.id, planId))
        .returning();

      await db
        .update(autoEditorProjects)
        .set({ activePlanId: planId, updatedAt: new Date() })
        .where(eq(autoEditorProjects.id, projectId));

      res.json({ plan: mapPlanRow(updated), correctionsApplied });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid edit plan.' });
    }
  });

  // 18. Enqueue preview or final render
  router.post('/auto-editor/projects/:id/plans/:planId/render', requireAuth, async (req: AuthRequest, res: Response) => {
    const { id: projectId, planId } = req.params;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId) || !UUID_RE.test(planId)) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    if (!checkRateLimit(`ae_render_${userId}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many render requests. Please wait a minute.' });
      return;
    }
    try {
      const [project] = await db
        .select({ id: autoEditorProjects.id })
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const [planRow] = await db
        .select({ id: autoEditorEditPlans.id })
        .from(autoEditorEditPlans)
        .where(and(eq(autoEditorEditPlans.id, planId), eq(autoEditorEditPlans.projectId, projectId)))
        .limit(1);
      if (!planRow) {
        res.status(404).json({ error: 'Edit plan not found.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const jobType = body.jobType === 'preview_render' ? 'preview_render' : 'final_render';
      const settings = {
        resolution: typeof body.resolution === 'string' ? body.resolution : undefined,
        fps: body.fps ? Number(body.fps) : undefined,
        quality: typeof body.quality === 'string' ? body.quality : undefined,
        codec: body.codec === 'vp9' ? 'vp9' : body.codec === 'h264' ? 'h264' : undefined,
        burnCaptions: typeof body.burnCaptions === 'boolean' ? body.burnCaptions : undefined,
        bgmAssetId: typeof body.bgmAssetId === 'string' && UUID_RE.test(body.bgmAssetId) ? body.bgmAssetId : body.bgmAssetId === null ? null : undefined,
      };
      const jobId = await enqueueRenderJob({ projectId, userId, planId, jobType, settings });
      res.status(202).json({ jobId, status: 'queued' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to enqueue render.' });
    }
  });

  // 19. Poll job status
  router.get('/auto-editor/jobs/:jobId', requireAuth, async (req: AuthRequest, res: Response) => {
    const jobId = req.params.jobId;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const [job] = await db
      .select()
      .from(autoEditorRenderJobs)
      .where(and(eq(autoEditorRenderJobs.id, jobId), eq(autoEditorRenderJobs.userId, userId)))
      .limit(1);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({ job: mapJobRow(job, userId) });
  });

  // 20. Cancel job
  router.post('/auto-editor/jobs/:jobId/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
    const jobId = req.params.jobId;
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const ok = await cancelAutoEditorJob(jobId, req.dbUser!.id);
    if (!ok) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // 21. Retry job
  router.post('/auto-editor/jobs/:jobId/retry', requireAuth, async (req: AuthRequest, res: Response) => {
    const jobId = req.params.jobId;
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const ok = await retryAutoEditorJob(jobId, req.dbUser!.id);
    if (!ok) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // 22. Download / stream rendered output (signed HMAC token)
  router.get('/auto-editor/jobs/:jobId/download', async (req: Request, res: Response) => {
    const jobId = req.params.jobId;
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const token = String(req.query.token || '');
    const check = verifyAutoEditorStreamToken(token, 'job', jobId);
    if (!check.valid) {
      res.status(401).json({ error: 'Invalid or expired download token.' });
      return;
    }
    try {
      const [job] = await db
        .select()
        .from(autoEditorRenderJobs)
        .where(and(eq(autoEditorRenderJobs.id, jobId), eq(autoEditorRenderJobs.userId, check.userId)))
        .limit(1);
      if (!job || !job.outputAssetId) {
        res.status(404).json({ error: 'Rendered output not available.' });
        return;
      }
      const [asset] = await db
        .select()
        .from(autoEditorAssets)
        .where(eq(autoEditorAssets.id, job.outputAssetId))
        .limit(1);
      if (!asset) {
        res.status(404).json({ error: 'Output asset record missing.' });
        return;
      }
      const fullPath = resolveConfinedAutoEditorPath(AUTO_EDITOR_EXPORTS_DIR, asset.storageKey);
      streamFileWithRange(req, res, fullPath, asset.mimeType, asset.originalFilename, req.query.inline !== '1');
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Download error.' });
    }
  });

  // 23. Export to manual Motion Studio editor
  router.post('/auto-editor/projects/:id/export-to-motion', requireAuth, async (req: AuthRequest, res: Response) => {
    const projectId = req.params.id;
    const userId = req.dbUser!.id;
    if (!UUID_RE.test(projectId)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const [project] = await db
        .select()
        .from(autoEditorProjects)
        .where(and(eq(autoEditorProjects.id, projectId), eq(autoEditorProjects.userId, userId)))
        .limit(1);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const planId = (req.body?.planId && UUID_RE.test(String(req.body.planId)) ? String(req.body.planId) : project.activePlanId);
      if (!planId) {
        res.status(400).json({ error: 'No active edit plan to export.' });
        return;
      }
      const [planRow] = await db
        .select()
        .from(autoEditorEditPlans)
        .where(and(eq(autoEditorEditPlans.id, planId), eq(autoEditorEditPlans.projectId, projectId)))
        .limit(1);
      if (!planRow) {
        res.status(404).json({ error: 'Plan not found.' });
        return;
      }
      const [analysisRow] = await db
        .select()
        .from(autoEditorAnalyses)
        .where(eq(autoEditorAnalyses.projectId, projectId))
        .orderBy(desc(autoEditorAnalyses.createdAt))
        .limit(1);
      const [srcAsset] = await db
        .select()
        .from(autoEditorAssets)
        .where(and(eq(autoEditorAssets.projectId, projectId), eq(autoEditorAssets.kind, 'source_video')))
        .orderBy(desc(autoEditorAssets.createdAt))
        .limit(1);

      const srcMapped = srcAsset ? mapAssetRow(srcAsset, userId) : null;
      const motionProject = convertAutoEditPlanToMotionProject({
        projectTitle: project.title,
        plan: planRow.planJson as unknown as AutoEditPlan,
        analysis: analysisRow ? mapAnalysisRow(analysisRow) : null,
        sourceVideoStreamUrl: srcMapped?.streamUrl || null,
      });

      res.json({ motionProject });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Export bridge failed.' });
    }
  });

  return router;
}
