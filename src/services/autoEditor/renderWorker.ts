import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  autoEditorAnalyses,
  autoEditorAssets,
  autoEditorEditPlans,
  autoEditorProjects,
  autoEditorRenderJobs,
  autoEditorUsageEvents,
} from '../../db/schema.ts';
import type {
  AutoEditPlan,
  AutoEditorAnalysis,
  AutoEditorAspectRatio,
  AutoEditorJobLog,
  AutoEditorJobStage,
  AutoEditorMediaProbe,
  AutoEditorPlatform,
  AutoEditorQualityReport,
} from '../../types/autoEditor.ts';
import { getMediaEngineDiagnostics, getResolvedBinaryPath } from '../media/ffmpegBinaries.ts';
import { hasBengaliSystemFont } from '../voiceStudio/exportService.ts';
import { buildAssSubtitleDocument } from './assSubtitleBuilder.ts';
import { broadcastAutoEditorEvent } from './eventHub.ts';
import { buildFfmpegRenderCommand, computeOutputDimensions } from './ffmpegFilterBuilder.ts';
import {
  extractKeyframesForVision,
  generatePreviewProxy,
  probeVideoFile,
  validateRenderedVideo,
} from './mediaProbeService.ts';
import { generateAiDirectorPlan } from './planGenerator.ts';
import { validateAndSanitizeAutoEditPlan } from './planValidator.ts';
import {
  analyzeAudioMetricsViaFfmpeg,
  detectSceneCutsViaFfmpeg,
  detectSilenceViaFfmpeg,
  protectSpeechInSilenceRanges,
} from './signalAnalyzer.ts';
import {
  AUTO_EDITOR_EXPORTS_DIR,
  AUTO_EDITOR_UPLOADS_DIR,
  AUTO_EDITOR_WORK_DIR,
  ensureAutoEditorDirs,
  generateSafeAssetKey,
  getAutoEditorDirForKind,
  resolveConfinedAutoEditorPath,
  safeUnlinkAutoEditorAbsolute,
  safeUnlinkAutoEditorFile,
} from './storageAdapter.ts';
import { transcribeVideoForAutoEditor } from './sttBridge.ts';
import { prepareVfxRenderArtifacts, type PreparedVfxArtifacts } from './vfxRenderBridge.ts';
import { analyzeKeyframesWithGeminiVision, buildEmptyVisualAnalysis } from './visualAnalyzer.ts';

const WORKER_ID = `ae_${os.hostname()}_${process.pid}`;
const MAX_CONCURRENCY = Math.max(1, Math.min(3, Number(process.env.AUTO_EDITOR_CONCURRENCY || 2) || 2));

const STAGE_LABELS: Record<AutoEditorJobStage, string> = {
  queued: 'Queued',
  uploading: 'Uploading',
  analyzing: 'Analyzing',
  creating_plan: 'Creating editing plan',
  processing_audio: 'Processing audio',
  creating_graphics: 'Creating graphics',
  rendering: 'Rendering',
  quality_checking: 'Quality checking',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

const activeControllers = new Map<string, AbortController>();
const pendingQueue: string[] = [];
let runningCount = 0;

export function getAutoEditorMaxConcurrency(): number {
  return MAX_CONCURRENCY;
}

export function getAutoEditorActiveJobCount(): number {
  return runningCount;
}

function parseFfmpegMajorVersion(versionStr: string | null): number {
  if (!versionStr) return 4;
  const m = versionStr.match(/(\d+)\./);
  return m ? Number(m[1]) || 4 : 4;
}

async function appendJobProgress(params: {
  jobId: string;
  userId: number;
  projectId: string;
  status?: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  stage: AutoEditorJobStage;
  progressPct: number;
  log?: { level: 'info' | 'warn' | 'error'; message: string };
  extra?: Partial<{
    outputAssetId: string | null;
    qualityReportJson: Record<string, unknown> | null;
    errorMessage: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
  }>;
}): Promise<void> {
  const stageLabel = STAGE_LABELS[params.stage] || params.stage;
  const clampedPct = Math.max(0, Math.min(100, Math.round(params.progressPct)));

  const existing = await db
    .select({ logsJson: autoEditorRenderJobs.logsJson })
    .from(autoEditorRenderJobs)
    .where(eq(autoEditorRenderJobs.id, params.jobId))
    .limit(1);

  const logs: AutoEditorJobLog[] = Array.isArray(existing[0]?.logsJson)
    ? (existing[0].logsJson as unknown as AutoEditorJobLog[]).slice(-49)
    : [];

  if (params.log) {
    logs.push({
      timestamp: new Date().toISOString(),
      stage: params.stage,
      level: params.log.level,
      message: params.log.message.slice(0, 400),
    });
  }

  const patch: Record<string, unknown> = {
    stage: params.stage,
    stageLabel,
    progressPct: clampedPct,
    logsJson: logs as unknown as Array<Record<string, unknown>>,
    updatedAt: new Date(),
  };
  if (params.status) patch.status = params.status;
  if (params.extra) Object.assign(patch, params.extra);

  await db
    .update(autoEditorRenderJobs)
    .set(patch)
    .where(eq(autoEditorRenderJobs.id, params.jobId));

  const eventType =
    params.status === 'completed'
      ? 'job_completed'
      : params.status === 'failed'
        ? 'job_failed'
        : params.status === 'cancelled'
          ? 'job_cancelled'
          : 'job_progress';

  broadcastAutoEditorEvent(params.userId, {
    type: eventType,
    projectId: params.projectId,
    jobId: params.jobId,
    timestamp: new Date().toISOString(),
    payload: {
      status: params.status || 'running',
      stage: params.stage,
      stageLabel,
      progressPct: clampedPct,
      errorMessage: params.extra?.errorMessage ?? null,
      outputAssetId: params.extra?.outputAssetId ?? null,
      qualityReport: params.extra?.qualityReportJson ?? null,
      latestLog: params.log || null,
    },
  });
}

export async function recoverStaleAutoEditorJobs(): Promise<void> {
  try {
    ensureAutoEditorDirs();
    const staleRunning = await db
      .select({ id: autoEditorRenderJobs.id, projectId: autoEditorRenderJobs.projectId })
      .from(autoEditorRenderJobs)
      .where(eq(autoEditorRenderJobs.status, 'running'));

    for (const row of staleRunning) {
      await db
        .update(autoEditorRenderJobs)
        .set({
          status: 'failed',
          stage: 'failed',
          stageLabel: 'Failed',
          errorMessage: 'Server restarted while job was running. Please click Retry to run it again.',
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(autoEditorRenderJobs.id, row.id));
      await db
        .update(autoEditorProjects)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(eq(autoEditorProjects.id, row.projectId));
    }

    const queued = await db
      .select({ id: autoEditorRenderJobs.id })
      .from(autoEditorRenderJobs)
      .where(eq(autoEditorRenderJobs.status, 'queued'));

    for (const q of queued) {
      if (!pendingQueue.includes(q.id)) pendingQueue.push(q.id);
    }
    pumpQueue();
  } catch (err) {
    console.warn('[AutoEditor] Stale job recovery warning:', err instanceof Error ? err.message : err);
  }
}

export async function enqueueAnalyzeJob(params: {
  projectId: string;
  userId: number;
  assetId: string;
}): Promise<string> {
  const [inserted] = await db
    .insert(autoEditorRenderJobs)
    .values({
      projectId: params.projectId,
      userId: params.userId,
      planId: null,
      jobType: 'analyze',
      status: 'queued',
      stage: 'queued',
      stageLabel: 'Queued',
      progressPct: 0,
      attempt: 0,
      maxAttempts: 2,
      settingsJson: { assetId: params.assetId },
      workerId: WORKER_ID,
      logsJson: [
        {
          timestamp: new Date().toISOString(),
          stage: 'queued',
          level: 'info',
          message: 'Analysis job queued.',
        },
      ],
    })
    .returning({ id: autoEditorRenderJobs.id });

  await db
    .update(autoEditorProjects)
    .set({ status: 'analyzing', updatedAt: new Date() })
    .where(eq(autoEditorProjects.id, params.projectId));

  pendingQueue.push(inserted.id);
  pumpQueue();
  return inserted.id;
}

export async function enqueueRenderJob(params: {
  projectId: string;
  userId: number;
  planId: string;
  jobType: 'preview_render' | 'final_render';
  settings?: Record<string, unknown>;
}): Promise<string> {
  const [inserted] = await db
    .insert(autoEditorRenderJobs)
    .values({
      projectId: params.projectId,
      userId: params.userId,
      planId: params.planId,
      jobType: params.jobType,
      status: 'queued',
      stage: 'queued',
      stageLabel: 'Queued',
      progressPct: 0,
      attempt: 0,
      maxAttempts: 2,
      settingsJson: params.settings || {},
      workerId: WORKER_ID,
      logsJson: [
        {
          timestamp: new Date().toISOString(),
          stage: 'queued',
          level: 'info',
          message: `${params.jobType === 'preview_render' ? 'Preview' : 'Final'} render job queued.`,
        },
      ],
    })
    .returning({ id: autoEditorRenderJobs.id });

  await db
    .update(autoEditorProjects)
    .set({ status: 'rendering', updatedAt: new Date() })
    .where(eq(autoEditorProjects.id, params.projectId));

  pendingQueue.push(inserted.id);
  pumpQueue();
  return inserted.id;
}

export async function cancelAutoEditorJob(jobId: string, userId: number): Promise<boolean> {
  const [job] = await db
    .select()
    .from(autoEditorRenderJobs)
    .where(and(eq(autoEditorRenderJobs.id, jobId), eq(autoEditorRenderJobs.userId, userId)))
    .limit(1);
  if (!job) return false;
  if (job.status === 'completed' || job.status === 'cancelled') return true;

  const qIdx = pendingQueue.indexOf(jobId);
  if (qIdx !== -1) pendingQueue.splice(qIdx, 1);

  const ctrl = activeControllers.get(jobId);
  if (ctrl) {
    ctrl.abort(new Error('Job cancelled by user.'));
  }

  await appendJobProgress({
    jobId,
    userId,
    projectId: job.projectId,
    status: 'cancelled',
    stage: 'cancelled',
    progressPct: job.progressPct,
    log: { level: 'warn', message: 'Job cancelled by user.' },
    extra: { errorMessage: 'Cancelled by user.', completedAt: new Date() },
  });

  await db
    .update(autoEditorProjects)
    .set({ status: 'plan_ready', updatedAt: new Date() })
    .where(and(eq(autoEditorProjects.id, job.projectId), inArray(autoEditorProjects.status, ['analyzing', 'rendering'])));

  return true;
}

export async function retryAutoEditorJob(jobId: string, userId: number): Promise<boolean> {
  const [job] = await db
    .select()
    .from(autoEditorRenderJobs)
    .where(and(eq(autoEditorRenderJobs.id, jobId), eq(autoEditorRenderJobs.userId, userId)))
    .limit(1);
  if (!job) return false;
  if (job.status === 'running' || job.status === 'queued') return true;

  await db
    .update(autoEditorRenderJobs)
    .set({
      status: 'queued',
      stage: 'queued',
      stageLabel: 'Queued',
      progressPct: 0,
      errorMessage: null,
      completedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(autoEditorRenderJobs.id, jobId));

  await db
    .update(autoEditorProjects)
    .set({ status: job.jobType === 'analyze' ? 'analyzing' : 'rendering', updatedAt: new Date() })
    .where(eq(autoEditorProjects.id, job.projectId));

  if (!pendingQueue.includes(jobId)) pendingQueue.push(jobId);
  pumpQueue();
  return true;
}

function pumpQueue(): void {
  while (runningCount < MAX_CONCURRENCY && pendingQueue.length > 0) {
    const nextJobId = pendingQueue.shift();
    if (!nextJobId) break;
    runningCount += 1;
    void executeJob(nextJobId).finally(() => {
      runningCount = Math.max(0, runningCount - 1);
      pumpQueue();
    });
  }
}

async function runFfmpegWithProgress(params: {
  ffmpegBin: string;
  args: string[];
  expectedDurationSec: number;
  timeoutMs: number;
  signal: AbortSignal;
  onProgress: (pct: number) => void;
}): Promise<{ stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(params.ffmpegBin, params.args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    let stdoutBuf = '';
    let settled = false;
    let lastEmit = 0;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      reject(new Error(`FFmpeg render timed out after ${Math.round(params.timeoutMs / 1000)}s.`));
    }, params.timeoutMs);

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      reject(new Error('Job cancelled by user.'));
    };
    params.signal.addEventListener('abort', onAbort, { once: true });

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBuf += chunk.toString('utf8');
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() || '';
      for (const line of lines) {
        const mUs = line.match(/^out_time_us=(\d+)/);
        const mMs = line.match(/^out_time_ms=(\d+)/);
        let curSec: number | null = null;
        if (mUs) curSec = Number(mUs[1]) / 1_000_000;
        else if (mMs) curSec = Number(mMs[1]) / 1_000_000;
        if (curSec !== null && params.expectedDurationSec > 0) {
          const now = Date.now();
          if (now - lastEmit > 450) {
            lastEmit = now;
            const ratio = Math.max(0, Math.min(0.99, curSec / params.expectedDurationSec));
            params.onProgress(ratio);
          }
        }
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
      if (stderr.length > 24_000) stderr = stderr.slice(-24_000);
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      params.signal.removeEventListener('abort', onAbort);
      reject(err);
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      params.signal.removeEventListener('abort', onAbort);
      if (code === 0) {
        resolve({ stderr });
      } else {
        const tail = stderr.trim().split('\n').slice(-6).join(' | ');
        reject(new Error(`FFmpeg exited with code ${code}: ${tail || 'Unknown error'}`));
      }
    });
  });
}

async function executeJob(jobId: string): Promise<void> {
  const [job] = await db
    .select()
    .from(autoEditorRenderJobs)
    .where(eq(autoEditorRenderJobs.id, jobId))
    .limit(1);

  if (!job || job.status !== 'queued') return;

  const ctrl = new AbortController();
  activeControllers.set(jobId, ctrl);

  try {
    await db
      .update(autoEditorRenderJobs)
      .set({
        status: 'running',
        attempt: (job.attempt || 0) + 1,
        startedAt: new Date(),
        workerId: WORKER_ID,
        updatedAt: new Date(),
      })
      .where(eq(autoEditorRenderJobs.id, jobId));

    if (job.jobType === 'analyze') {
      await runAnalyzePipeline(job, ctrl.signal);
    } else {
      await runRenderPipeline(job, ctrl.signal);
    }
  } catch (err) {
    const isCancelled = ctrl.signal.aborted;
    const message = err instanceof Error ? err.message : 'Unexpected processing error.';
    if (!isCancelled) {
      await appendJobProgress({
        jobId: job.id,
        userId: job.userId,
        projectId: job.projectId,
        status: 'failed',
        stage: 'failed',
        progressPct: 0,
        log: { level: 'error', message },
        extra: { errorMessage: message, completedAt: new Date() },
      });
      await db
        .update(autoEditorProjects)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(eq(autoEditorProjects.id, job.projectId));
    }
  } finally {
    activeControllers.delete(jobId);
  }
}

async function runAnalyzePipeline(
  job: typeof autoEditorRenderJobs.$inferSelect,
  signal: AbortSignal
): Promise<void> {
  const [project] = await db
    .select()
    .from(autoEditorProjects)
    .where(eq(autoEditorProjects.id, job.projectId))
    .limit(1);
  if (!project) throw new Error('Project not found.');

  const settings = (job.settingsJson || {}) as { assetId?: string };
  const assetId = settings.assetId;
  const [asset] = await db
    .select()
    .from(autoEditorAssets)
    .where(
      assetId
        ? and(eq(autoEditorAssets.id, assetId), eq(autoEditorAssets.projectId, project.id))
        : and(eq(autoEditorAssets.projectId, project.id), eq(autoEditorAssets.kind, 'source_video'))
    )
    .orderBy(desc(autoEditorAssets.createdAt))
    .limit(1);

  if (!asset) throw new Error('Source video asset not found.');
  const sourcePath = resolveConfinedAutoEditorPath(getAutoEditorDirForKind(asset.kind as 'source_video'), asset.storageKey);

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    status: 'running',
    stage: 'analyzing',
    progressPct: 8,
    log: { level: 'info', message: `Probing video metadata for ${asset.originalFilename}...` },
  });

  const probe = await probeVideoFile(sourcePath, signal);
  if (!probe.valid || !probe.hasVideo) {
    throw new Error(probe.error || 'Uploaded video failed integrity check.');
  }

  await db
    .update(autoEditorAssets)
    .set({ probeJson: probe as unknown as Record<string, unknown> })
    .where(eq(autoEditorAssets.id, asset.id));

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    stage: 'analyzing',
    progressPct: 22,
    log: {
      level: 'info',
      message: `Detected ${probe.displayWidth}x${probe.displayHeight} (${probe.orientation}), ${probe.durationSec.toFixed(1)}s, codec=${probe.videoCodec}, audio=${probe.hasAudio ? probe.audioCodec : 'none'}.`,
    },
  });

  const [rawSilences, sceneCuts, audioMetrics] = await Promise.all([
    probe.hasAudio
      ? detectSilenceViaFfmpeg({
          sourcePath,
          durationSec: probe.durationSec,
          hasAudio: true,
          noiseDb: project.silenceThresholdDb || -35,
          minSilenceSec: (project.silenceMinMs || 500) / 1000,
          signal,
        })
      : Promise.resolve([]),
    detectSceneCutsViaFfmpeg({ sourcePath, durationSec: probe.durationSec, signal }),
    probe.hasAudio
      ? analyzeAudioMetricsViaFfmpeg({ sourcePath, durationSec: probe.durationSec, hasAudio: true, signal })
      : Promise.resolve({
          hasAudio: false,
          meanVolumeDb: null,
          maxVolumeDb: null,
          noiseFloorEstimateDb: null,
          clippingDetected: false,
          qualityRating: 'no_audio' as const,
          backgroundNoiseLevel: 'unknown' as const,
          energyPeaksSec: [],
          source: 'unavailable' as const,
        }),
  ]);

  if (signal.aborted) throw new Error('Job cancelled by user.');

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    stage: 'analyzing',
    progressPct: 44,
    log: {
      level: 'info',
      message: `Signal scan found ${rawSilences.length} silence pause(s) and ${sceneCuts.length} scene change(s).`,
    },
  });

  const transcript = await transcribeVideoForAutoEditor({
    userId: job.userId,
    sourcePath,
    durationSec: probe.durationSec,
    hasAudio: probe.hasAudio,
    languageHint: project.language || 'auto',
    signal,
    onProgress: (p, label) => {
      void appendJobProgress({
        jobId: job.id,
        userId: job.userId,
        projectId: project.id,
        stage: 'analyzing',
        progressPct: 44 + Math.round(p * 0.2),
        log: { level: 'info', message: label },
      });
    },
  });

  const silenceRanges = protectSpeechInSilenceRanges(rawSilences, transcript.segments, 0.14);

  if (signal.aborted) throw new Error('Job cancelled by user.');

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    stage: 'analyzing',
    progressPct: 68,
    log: { level: 'info', message: 'Extracting keyframes for visual scene & face analysis...' },
  });

  const candidateTs = [
    0.25,
    ...sceneCuts.slice(0, 5).map((s) => s.timeSec + 0.15),
    probe.durationSec * 0.3,
    probe.durationSec * 0.6,
    Math.max(0.25, probe.durationSec - 0.5),
  ];

  let visual = buildEmptyVisualAnalysis('failed', 'Visual analysis skipped.');
  try {
    const keyframes = await extractKeyframesForVision({
      sourcePath,
      durationSec: probe.durationSec,
      timestampsSec: candidateTs,
      maxFrames: 10,
      signal,
    });
    visual = await analyzeKeyframesWithGeminiVision({
      userId: job.userId,
      keyframes,
      durationSec: probe.durationSec,
      signal,
    });
    for (const kf of keyframes) safeUnlinkAutoEditorAbsolute(kf.filePath);
  } catch (err) {
    visual = buildEmptyVisualAnalysis(
      'failed',
      `Visual analysis error: ${err instanceof Error ? err.message.slice(0, 120) : 'unavailable'}`
    );
  }

  if (asset.sizeBytes > 40 * 1024 * 1024) {
    try {
      const proxy = await generatePreviewProxy({
        sourcePath,
        durationSec: probe.durationSec,
        hasAudio: probe.hasAudio,
        signal,
      });
      await db.insert(autoEditorAssets).values({
        projectId: project.id,
        userId: job.userId,
        kind: 'proxy_video',
        storageBackend: 'local_disk',
        storageKey: proxy.storageKey,
        originalFilename: `proxy-${asset.originalFilename}.mp4`,
        mimeType: 'video/mp4',
        sizeBytes: proxy.sizeBytes,
        probeJson: null,
      });
    } catch {
      // non-fatal proxy failure
    }
  }

  const uncertaintySummary: string[] = [];
  if (visual.status !== 'completed') {
    uncertaintySummary.push(visual.note);
  } else if (visual.visiblePeopleCount.uncertain) {
    uncertaintySummary.push('Visible people count marked uncertain by vision model.');
  }
  if (transcript.status === 'unavailable') {
    uncertaintySummary.push(transcript.errorMessage || 'Speech-to-text unavailable (no API key).');
  } else if (transcript.status === 'completed' && !transcript.hasWordTimestamps) {
    uncertaintySummary.push('Segment-level timestamps only (provider did not return word timings).');
  }
  if (!probe.hasAudio) {
    uncertaintySummary.push('Source video has no audio stream; silence removal and transcription skipped.');
  }

  const [analysisRow] = await db
    .insert(autoEditorAnalyses)
    .values({
      projectId: project.id,
      assetId: asset.id,
      probeJson: probe as unknown as Record<string, unknown>,
      silenceRangesJson: silenceRanges as unknown as Array<Record<string, unknown>>,
      sceneCutsJson: sceneCuts as unknown as Array<Record<string, unknown>>,
      audioMetricsJson: audioMetrics as unknown as Record<string, unknown>,
      transcriptJson: transcript as unknown as Record<string, unknown>,
      visualJson: visual as unknown as Record<string, unknown>,
      uncertaintySummaryJson: uncertaintySummary,
    })
    .returning();

  const analysisObj: AutoEditorAnalysis = {
    id: analysisRow.id,
    projectId: project.id,
    assetId: asset.id,
    probe,
    silenceRanges,
    sceneCuts,
    audioMetrics,
    transcript,
    visual,
    uncertaintySummary,
    createdAt: analysisRow.createdAt.toISOString(),
  };

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    stage: 'creating_plan',
    progressPct: 84,
    log: { level: 'info', message: 'Running AI Director to generate structured AutoEditPlan v2.0...' },
  });

  const director = await generateAiDirectorPlan({
    userId: job.userId,
    analysis: analysisObj,
    targetPlatform: (project.targetPlatform as AutoEditorPlatform) || 'reels',
    aspectRatio: (project.aspectRatio as AutoEditorAspectRatio) || '9:16',
    stylePreset: project.stylePreset || 'viral_reels',
    userPrompt: project.description || '',
  });

  const existingPlans = await db
    .select({ version: autoEditorEditPlans.version })
    .from(autoEditorEditPlans)
    .where(eq(autoEditorEditPlans.projectId, project.id))
    .orderBy(desc(autoEditorEditPlans.version))
    .limit(1);
  const nextVer = (existingPlans[0]?.version || 0) + 1;

  const [planRow] = await db
    .insert(autoEditorEditPlans)
    .values({
      projectId: project.id,
      version: nextVer,
      prompt: project.description || '',
      generatedBy: director.generatedBy,
      providerUsed: director.providerUsed,
      summary: director.summary,
      planJson: director.plan as unknown as Record<string, unknown>,
      isLocked: false,
    })
    .returning({ id: autoEditorEditPlans.id });

  await db
    .update(autoEditorProjects)
    .set({ status: 'plan_ready', activePlanId: planRow.id, updatedAt: new Date() })
    .where(eq(autoEditorProjects.id, project.id));

  await db.insert(autoEditorUsageEvents).values({
    userId: job.userId,
    projectId: project.id,
    jobId: job.id,
    eventType: 'analyze_completed',
    secondsProcessed: Math.max(1, Math.round(probe.durationSec)),
    planCodeSnapshot: 'AUTO_EDITOR',
  });

  await appendJobProgress({
    jobId: job.id,
    userId: job.userId,
    projectId: project.id,
    status: 'completed',
    stage: 'completed',
    progressPct: 100,
    log: { level: 'info', message: director.summary },
    extra: { completedAt: new Date() },
  });
}

async function runRenderPipeline(
  job: typeof autoEditorRenderJobs.$inferSelect,
  signal: AbortSignal
): Promise<void> {
  const [project] = await db
    .select()
    .from(autoEditorProjects)
    .where(eq(autoEditorProjects.id, job.projectId))
    .limit(1);
  if (!project) throw new Error('Project not found.');

  const planId = job.planId || project.activePlanId;
  if (!planId) throw new Error('No edit plan found for this project.');

  const [planRow] = await db
    .select()
    .from(autoEditorEditPlans)
    .where(and(eq(autoEditorEditPlans.id, planId), eq(autoEditorEditPlans.projectId, project.id)))
    .limit(1);
  if (!planRow) throw new Error('Edit plan not found.');

  const [sourceAsset] = await db
    .select()
    .from(autoEditorAssets)
    .where(and(eq(autoEditorAssets.projectId, project.id), eq(autoEditorAssets.kind, 'source_video')))
    .orderBy(desc(autoEditorAssets.createdAt))
    .limit(1);
  if (!sourceAsset) throw new Error('Source video asset not found.');

  const sourcePath = resolveConfinedAutoEditorPath(AUTO_EDITOR_UPLOADS_DIR, sourceAsset.storageKey);
  if (!fs.existsSync(sourcePath)) throw new Error('Source video file is missing from storage.');

  const [latestAnalysis] = await db
    .select()
    .from(autoEditorAnalyses)
    .where(eq(autoEditorAnalyses.projectId, project.id))
    .orderBy(desc(autoEditorAnalyses.createdAt))
    .limit(1);

  const probe = (sourceAsset.probeJson || latestAnalysis?.probeJson) as unknown as AutoEditorMediaProbe | null;
  if (!probe || !probe.valid) throw new Error('Source media has not been validated.');

  const visualJson = (latestAnalysis?.visualJson || {}) as {
    faceBoxes?: AutoEditPlan['composition']['avoidFaceBoxes'];
    bodyBoxes?: AutoEditPlan['composition']['avoidFaceBoxes'];
  };
  const rawPlan = planRow.planJson as unknown as AutoEditPlan;
  const settingsOverride = (job.settingsJson || {}) as Partial<{
    resolution: AutoEditPlan['outputFormat']['resolution'];
    fps: number;
    quality: AutoEditPlan['renderSettings']['quality'];
    codec: AutoEditPlan['outputFormat']['codec'];
    burnCaptions: boolean;
    bgmAssetId: string | null;
  }>;

  const isPreview = job.jobType === 'preview_render';
  const mergedPlanInput: AutoEditPlan = {
    ...rawPlan,
    outputFormat: {
      ...rawPlan.outputFormat,
      resolution: isPreview ? '480p' : settingsOverride.resolution || rawPlan.outputFormat.resolution,
      fps: settingsOverride.fps || rawPlan.outputFormat.fps || 30,
      codec: settingsOverride.codec || rawPlan.outputFormat.codec || 'h264',
    },
    renderSettings: {
      ...rawPlan.renderSettings,
      quality: isPreview ? 'draft' : settingsOverride.quality || rawPlan.renderSettings.quality || 'standard',
      burnCaptions:
        typeof settingsOverride.burnCaptions === 'boolean'
          ? settingsOverride.burnCaptions
          : rawPlan.renderSettings.burnCaptions,
    },
    audio: {
      ...rawPlan.audio,
      bgmAssetId: settingsOverride.bgmAssetId !== undefined ? settingsOverride.bgmAssetId : rawPlan.audio.bgmAssetId,
    },
  };

  const { plan } = validateAndSanitizeAutoEditPlan(
    mergedPlanInput,
    {
      assetId: sourceAsset.id,
      durationSec: probe.durationSec,
      width: probe.displayWidth || probe.width,
      height: probe.displayHeight || probe.height,
      fps: probe.fps || 30,
      hasAudio: probe.hasAudio,
      orientation: probe.orientation,
    },
    Array.isArray(visualJson.faceBoxes) ? visualJson.faceBoxes : []
  );

  let bgmPath: string | null = null;
  if (plan.audio.bgmAssetId) {
    const [bgmAsset] = await db
      .select()
      .from(autoEditorAssets)
      .where(and(eq(autoEditorAssets.id, plan.audio.bgmAssetId), eq(autoEditorAssets.projectId, project.id)))
      .limit(1);
    if (bgmAsset) {
      const candidate = resolveConfinedAutoEditorPath(getAutoEditorDirForKind(bgmAsset.kind as 'bgm'), bgmAsset.storageKey);
      if (fs.existsSync(candidate)) bgmPath = candidate;
    }
  }

  ensureAutoEditorDirs();
  const workDir = resolveConfinedAutoEditorPath(AUTO_EDITOR_WORK_DIR, `job_${crypto.randomUUID()}`);
  fs.mkdirSync(workDir, { recursive: true, mode: 0o700 });

  const outExt = plan.outputFormat.codec === 'vp9' ? '.webm' : '.mp4';
  const outKey = generateSafeAssetKey(outExt);
  const outPath = resolveConfinedAutoEditorPath(AUTO_EDITOR_EXPORTS_DIR, outKey);

  try {
    await appendJobProgress({
      jobId: job.id,
      userId: job.userId,
      projectId: project.id,
      stage: 'processing_audio',
      progressPct: 12,
      log: {
        level: 'info',
        message: plan.sourceMedia.hasAudio
          ? `Audio pipeline ready (denoise=${plan.audio.denoise}, loudnorm=${plan.audio.normalizeLoudness}, bgm=${Boolean(bgmPath)}).`
          : bgmPath
            ? 'Source has no audio — attaching selected background music track.'
            : 'Source has no audio — rendering silent video cleanly.',
      },
    });

    await appendJobProgress({
      jobId: job.id,
      userId: job.userId,
      projectId: project.id,
      stage: 'creating_graphics',
      progressPct: 22,
      log: { level: 'info', message: 'Building ASS subtitle & kinetic typography overlay tracks...' },
    });

    const diag = await getMediaEngineDiagnostics();
    const ffmpegBin = await getResolvedBinaryPath('ffmpeg');
    if (!ffmpegBin || !diag.ffmpeg.available) {
      throw new Error('FFmpeg binary is not available on the server.');
    }

    const bengaliFont = hasBengaliSystemFont();
    const filterScriptPath = path.join(workDir, 'filtergraph.txt');
    const estimatedDur = Math.max(
      0.5,
      plan.cuts.reduce((acc, c) => acc + c.durationSec, 0)
    );

    const dims = computeOutputDimensions(plan.outputFormat.aspectRatio, plan.outputFormat.resolution);
    let assFilePath: string | null = null;
    if (plan.renderSettings.burnCaptions || plan.typography.length > 0 || plan.ending.style === 'freeze_cta') {
      const { assContent, captionLinesCount, overlayLinesCount } = buildAssSubtitleDocument({
        plan,
        outputWidth: dims.width,
        outputHeight: dims.height,
        hasBengaliFont: bengaliFont,
        includeCaptions: plan.renderSettings.burnCaptions && plan.captions.enabled,
        includeTypography: true,
        outputDurationSec: estimatedDur,
      });
      if (captionLinesCount > 0 || overlayLinesCount > 0) {
        assFilePath = path.join(workDir, 'subtitles.ass');
        fs.writeFileSync(assFilePath, assContent, { encoding: 'utf8', mode: 0o600 });
      }
    }

    let vfxArtifacts: PreparedVfxArtifacts | null = null;
    if (plan.vfx?.enabled) {
      vfxArtifacts = await prepareVfxRenderArtifacts({
        plan,
        sourcePath,
        outWidth: dims.width,
        outHeight: dims.height,
        estimatedDurationSec: estimatedDur,
        faceBoxes: Array.isArray(visualJson.faceBoxes) ? visualJson.faceBoxes : [],
        bodyBoxes: Array.isArray(visualJson.bodyBoxes) ? visualJson.bodyBoxes : [],
        workDir,
        signal,
      });
      if (vfxArtifacts.warnings.length > 0) {
        await appendJobProgress({
          jobId: job.id,
          userId: job.userId,
          projectId: project.id,
          stage: 'creating_graphics',
          progressPct: 26,
          log: { level: 'warn', message: `VFX note: ${vfxArtifacts.warnings.join(' ')}` },
        });
      }
    }

    const built = buildFfmpegRenderCommand({
      sourcePath,
      outputPath: outPath,
      filterScriptPath,
      assFilePath,
      bgmPath,
      plan,
      ffmpegMajorVersion: parseFfmpegMajorVersion(diag.ffmpeg.version),
      vfxArtifacts,
    });

    fs.writeFileSync(filterScriptPath, built.filterScript, { encoding: 'utf8', mode: 0o600 });

    await appendJobProgress({
      jobId: job.id,
      userId: job.userId,
      projectId: project.id,
      stage: 'rendering',
      progressPct: 28,
      log: {
        level: 'info',
        message: `Rendering ${built.expectedWidth}x${built.expectedHeight} ${plan.outputFormat.codec.toUpperCase()} (${built.expectedDurationSec.toFixed(1)}s, ${plan.cuts.length} cut(s))...`,
      },
    });

    const timeoutMs = Math.max(120_000, Math.min(20 * 60_000, Math.round(built.expectedDurationSec * 12_000)));
    await runFfmpegWithProgress({
      ffmpegBin,
      args: built.args,
      expectedDurationSec: built.expectedDurationSec,
      timeoutMs,
      signal,
      onProgress: (ratio) => {
        const pct = 28 + Math.round(ratio * 58);
        void appendJobProgress({
          jobId: job.id,
          userId: job.userId,
          projectId: project.id,
          stage: 'rendering',
          progressPct: pct,
        });
      },
    });

    if (signal.aborted) throw new Error('Job cancelled by user.');

    await appendJobProgress({
      jobId: job.id,
      userId: job.userId,
      projectId: project.id,
      stage: 'quality_checking',
      progressPct: 90,
      log: { level: 'info', message: 'Validating output integrity, A/V sync, resolution & black frames...' },
    });

    const qualityReport: AutoEditorQualityReport = await validateRenderedVideo({
      outputPath: outPath,
      expectedWidth: built.expectedWidth,
      expectedHeight: built.expectedHeight,
      expectedDurationSec: built.expectedDurationSec,
      expectedAudio: built.hasOutputAudio,
      signal,
    });

    if (!qualityReport.passed) {
      safeUnlinkAutoEditorFile(AUTO_EDITOR_EXPORTS_DIR, outKey);
      const summary = qualityReport.issues.join(' | ') || 'Quality validation failed.';
      await appendJobProgress({
        jobId: job.id,
        userId: job.userId,
        projectId: project.id,
        status: 'failed',
        stage: 'failed',
        progressPct: 95,
        log: { level: 'error', message: `Quality gate failed: ${summary}` },
        extra: {
          qualityReportJson: qualityReport as unknown as Record<string, unknown>,
          errorMessage: `Quality check failed: ${summary}`,
          completedAt: new Date(),
        },
      });
      await db
        .update(autoEditorProjects)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(eq(autoEditorProjects.id, project.id));
      return;
    }

    const outMime = plan.outputFormat.codec === 'vp9' ? 'video/webm' : 'video/mp4';
    const [outAsset] = await db
      .insert(autoEditorAssets)
      .values({
        projectId: project.id,
        userId: job.userId,
        kind: 'rendered_output',
        storageBackend: 'local_disk',
        storageKey: outKey,
        originalFilename: `${project.title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48) || 'faiza_auto_edit'}${isPreview ? '_preview' : ''}${outExt}`,
        mimeType: outMime,
        sizeBytes: qualityReport.fileSizeBytes,
        probeJson: {
          valid: qualityReport.containerValid,
          width: qualityReport.width,
          height: qualityReport.height,
          durationSec: qualityReport.durationSec,
          videoCodec: qualityReport.videoCodec,
          audioCodec: qualityReport.audioCodec,
          hasAudio: qualityReport.hasAudio,
        },
      })
      .returning({ id: autoEditorAssets.id });

    await db
      .update(autoEditorProjects)
      .set({ status: 'completed', updatedAt: new Date() })
      .where(eq(autoEditorProjects.id, project.id));

    await db.insert(autoEditorUsageEvents).values({
      userId: job.userId,
      projectId: project.id,
      jobId: job.id,
      eventType: isPreview ? 'preview_rendered' : 'final_rendered',
      secondsProcessed: Math.max(1, Math.round(qualityReport.durationSec)),
      planCodeSnapshot: 'AUTO_EDITOR',
    });

    await appendJobProgress({
      jobId: job.id,
      userId: job.userId,
      projectId: project.id,
      status: 'completed',
      stage: 'completed',
      progressPct: 100,
      log: {
        level: 'info',
        message: `Render verified & ready (${qualityReport.width}x${qualityReport.height}, ${qualityReport.durationSec.toFixed(1)}s, ${(qualityReport.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB).`,
      },
      extra: {
        outputAssetId: outAsset.id,
        qualityReportJson: qualityReport as unknown as Record<string, unknown>,
        completedAt: new Date(),
      },
    });
  } catch (err) {
    safeUnlinkAutoEditorFile(AUTO_EDITOR_EXPORTS_DIR, outKey);
    throw err;
  } finally {
    safeUnlinkAutoEditorAbsolute(workDir);
  }
}
