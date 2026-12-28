import { and, asc, desc, eq, lt, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  voiceStudioExports,
  voiceStudioProjects,
  voiceStudioSegments,
  voiceStudioSpeakers,
  voiceStudioTranslations,
} from '../../db/schema.ts';
import {
  DEFAULT_CAPTION_STYLE,
  SPEAKER_PALETTE,
  type VoiceStudioAudioProcessingReport,
  type VoiceStudioCaptionStyle,
  type VoiceStudioExportFormat,
  type VoiceStudioExportRecord,
  type VoiceStudioHighlight,
  type VoiceStudioJobStatus,
  type VoiceStudioMediaMetadata,
  type VoiceStudioPodcastTools,
  type VoiceStudioProcessingLog,
  type VoiceStudioProject,
  type VoiceStudioProjectDetail,
  type VoiceStudioSegment,
  type VoiceStudioSpeaker,
  type VoiceStudioSttProviderId,
  type VoiceStudioTranscribeOptions,
  type VoiceStudioTranslatedSegment,
  type VoiceStudioTranslation,
  type VoiceStudioTranslationStyle,
  type VoiceStudioUsageStats,
  type VoiceStudioWordTiming,
} from '../../types/voiceStudio.ts';
import {
  VOICE_STUDIO_EXPORTS_DIR,
  VOICE_STUDIO_UPLOADS_DIR,
  VOICE_STUDIO_WORK_DIR,
  safeUnlink,
} from './storagePaths.ts';

function toProject(
  row: typeof voiceStudioProjects.$inferSelect,
  extras?: { exportCount?: number; hasCorrectedTranscript?: boolean }
): VoiceStudioProject {
  return {
    id: row.id,
    title: row.title,
    thumbnailDataUrl: row.thumbnailDataUrl || null,
    status: row.status as VoiceStudioJobStatus,
    stageLabel: row.stageLabel,
    progressPct: row.progressPct,
    chunksTotal: row.chunksTotal,
    chunksDone: row.chunksDone,
    sourceLanguage: row.sourceLanguage,
    detectedLanguage: row.detectedLanguage,
    sttProviderRequested: row.sttProviderRequested as VoiceStudioSttProviderId,
    sttProviderUsed: row.sttProviderUsed,
    removeFillerWords: row.removeFillerWords,
    enableDiarization: row.enableDiarization,
    mediaExpired: row.mediaExpired,
    retentionHours: row.retentionHours,
    hasCorrectedTranscript: extras?.hasCorrectedTranscript ?? false,
    exportCount: extras?.exportCount ?? 0,
    media: row.mediaJson as unknown as VoiceStudioMediaMetadata,
    captionStyle: {
      ...DEFAULT_CAPTION_STYLE,
      ...(row.captionStyleJson as Partial<VoiceStudioCaptionStyle>),
    },
    podcastTools: (row.podcastToolsJson || {}) as VoiceStudioPodcastTools,
    highlights: (row.highlightsJson || []) as unknown as VoiceStudioHighlight[],
    audioProcessingReport: (row.audioProcessingJson || null) as VoiceStudioAudioProcessingReport | null,
    processingLogs: (row.processingLogsJson || []) as unknown as VoiceStudioProcessingLog[],
    usageStats: (row.usageStatsJson || null) as VoiceStudioUsageStats | null,
    lastJobOptions: (row.lastJobOptionsJson || null) as VoiceStudioTranscribeOptions | null,
    errorMessage: row.errorMessage,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toSegment(row: typeof voiceStudioSegments.$inferSelect): VoiceStudioSegment {
  return {
    id: row.id,
    projectId: row.projectId,
    segmentIndex: row.segmentIndex,
    speakerKey: row.speakerKey,
    startSec: Math.round((row.startMs / 1000) * 100) / 100,
    endSec: Math.round((row.endMs / 1000) * 100) / 100,
    text: row.text,
    originalText: row.originalText,
    correctedText: row.correctedText || null,
    language: row.language,
    confidence: row.confidence,
    words: (row.wordsJson as unknown as VoiceStudioWordTiming[]) ?? null,
  };
}

function toSpeaker(row: typeof voiceStudioSpeakers.$inferSelect): VoiceStudioSpeaker {
  return {
    id: row.id,
    projectId: row.projectId,
    labelKey: row.labelKey,
    displayName: row.displayName,
    color: row.color,
  };
}

function toTranslation(row: typeof voiceStudioTranslations.$inferSelect): VoiceStudioTranslation {
  return {
    id: row.id,
    projectId: row.projectId,
    targetLanguage: row.targetLanguage,
    translationStyle: (row.translationStyle || 'natural') as VoiceStudioTranslationStyle,
    providerUsed: row.providerUsed,
    segments: (row.segmentsJson || []) as unknown as VoiceStudioTranslatedSegment[],
    fullText: row.fullText,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toExport(row: typeof voiceStudioExports.$inferSelect): VoiceStudioExportRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    format: row.format as VoiceStudioExportFormat,
    filename: row.filename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    language: row.language,
    status: row.status as VoiceStudioExportRecord['status'],
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
  };
}

export async function createVoiceStudioProject(params: {
  userId: number;
  title: string;
  storageKey: string;
  thumbnailDataUrl?: string | null;
  media: VoiceStudioMediaMetadata;
  sourceLanguage?: string;
  sttProviderRequested?: VoiceStudioSttProviderId;
  retentionHours?: number;
}): Promise<VoiceStudioProject> {
  const retentionHours = Math.max(1, Math.min(720, Math.floor(params.retentionHours ?? 48)));
  const expiresAt = new Date(Date.now() + retentionHours * 3600_000);

  const [created] = await db
    .insert(voiceStudioProjects)
    .values({
      userId: params.userId,
      title: params.title.slice(0, 140),
      thumbnailDataUrl: params.thumbnailDataUrl || null,
      status: 'uploaded',
      stageLabel: 'Ready to transcribe',
      progressPct: 0,
      sourceLanguage: params.sourceLanguage || 'auto',
      sttProviderRequested: params.sttProviderRequested || 'auto',
      storageKey: params.storageKey,
      retentionHours,
      mediaJson: params.media as unknown as Record<string, unknown>,
      captionStyleJson: DEFAULT_CAPTION_STYLE as unknown as Record<string, unknown>,
      podcastToolsJson: {},
      highlightsJson: [],
      processingLogsJson: [
        {
          timestamp: new Date().toISOString(),
          level: 'info',
          stage: 'upload',
          message: `Uploaded ${params.media.originalFilename} (${params.media.durationSec}s).`,
        },
      ],
      expiresAt,
    })
    .returning();

  return toProject(created);
}

export async function listUserVoiceStudioProjects(userId: number): Promise<VoiceStudioProject[]> {
  const [rows, expCounts] = await Promise.all([
    db
      .select()
      .from(voiceStudioProjects)
      .where(eq(voiceStudioProjects.userId, userId))
      .orderBy(desc(voiceStudioProjects.updatedAt))
      .limit(60),
    db
      .select({
        projectId: voiceStudioExports.projectId,
        count: sql<number>`count(*)::int`,
      })
      .from(voiceStudioExports)
      .where(eq(voiceStudioExports.userId, userId))
      .groupBy(voiceStudioExports.projectId),
  ]);

  const countMap = new Map(expCounts.map((e) => [e.projectId, e.count]));
  return rows.map((r) => toProject(r, { exportCount: countMap.get(r.id) || 0 }));
}

export async function getRawProjectForUser(projectId: string, userId: number) {
  const [row] = await db
    .select()
    .from(voiceStudioProjects)
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)))
    .limit(1);
  return row || null;
}

export async function getVoiceStudioProjectDetail(
  projectId: string,
  userId: number
): Promise<VoiceStudioProjectDetail | null> {
  const row = await getRawProjectForUser(projectId, userId);
  if (!row) return null;

  const [speakersRows, segmentRows, translationRows, exportRows] = await Promise.all([
    db
      .select()
      .from(voiceStudioSpeakers)
      .where(and(eq(voiceStudioSpeakers.projectId, projectId), eq(voiceStudioSpeakers.userId, userId)))
      .orderBy(asc(voiceStudioSpeakers.labelKey)),
    db
      .select()
      .from(voiceStudioSegments)
      .where(and(eq(voiceStudioSegments.projectId, projectId), eq(voiceStudioSegments.userId, userId)))
      .orderBy(asc(voiceStudioSegments.segmentIndex)),
    db
      .select()
      .from(voiceStudioTranslations)
      .where(and(eq(voiceStudioTranslations.projectId, projectId), eq(voiceStudioTranslations.userId, userId)))
      .orderBy(desc(voiceStudioTranslations.updatedAt)),
    db
      .select()
      .from(voiceStudioExports)
      .where(and(eq(voiceStudioExports.projectId, projectId), eq(voiceStudioExports.userId, userId)))
      .orderBy(desc(voiceStudioExports.createdAt))
      .limit(30),
  ]);

  const countMap = new Map<string, number>();
  let hasCorrectedTranscript = false;
  for (const seg of segmentRows) {
    countMap.set(seg.speakerKey, (countMap.get(seg.speakerKey) || 0) + 1);
    if (seg.correctedText) hasCorrectedTranscript = true;
  }

  return {
    ...toProject(row, { exportCount: exportRows.length, hasCorrectedTranscript }),
    speakers: speakersRows.map((s) => ({
      ...toSpeaker(s),
      segmentCount: countMap.get(s.labelKey) || 0,
    })),
    segments: segmentRows.map(toSegment),
    translations: translationRows.map(toTranslation),
    exports: exportRows.map(toExport),
  };
}

export async function renameVoiceStudioProject(
  projectId: string,
  userId: number,
  title: string
): Promise<boolean> {
  const clean = title.trim().slice(0, 140);
  if (!clean) return false;
  const res = await db
    .update(voiceStudioProjects)
    .set({ title: clean, updatedAt: new Date() })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)))
    .returning({ id: voiceStudioProjects.id });
  return res.length > 0;
}

export async function duplicateVoiceStudioProject(
  projectId: string,
  userId: number
): Promise<VoiceStudioProjectDetail | null> {
  const source = await getRawProjectForUser(projectId, userId);
  if (!source) return null;
  const detail = await getVoiceStudioProjectDetail(projectId, userId);
  if (!detail) return null;

  const newProjectId = await db.transaction(async (tx) => {
    const [copied] = await tx
      .insert(voiceStudioProjects)
      .values({
        userId,
        title: `${source.title} (Copy)`.slice(0, 140),
        thumbnailDataUrl: source.thumbnailDataUrl,
        status: source.status === 'completed' ? 'completed' : 'uploaded',
        stageLabel: source.status === 'completed' ? 'Duplicated project' : 'Ready to transcribe',
        progressPct: source.status === 'completed' ? 100 : 0,
        chunksTotal: source.chunksTotal,
        chunksDone: source.chunksDone,
        sourceLanguage: source.sourceLanguage,
        detectedLanguage: source.detectedLanguage,
        sttProviderRequested: source.sttProviderRequested,
        sttProviderUsed: source.sttProviderUsed,
        removeFillerWords: source.removeFillerWords,
        enableDiarization: source.enableDiarization,
        storageKey: null, // Do not share mutable disk file key between projects
        mediaExpired: true,
        retentionHours: source.retentionHours,
        mediaJson: source.mediaJson,
        captionStyleJson: source.captionStyleJson,
        podcastToolsJson: source.podcastToolsJson,
        highlightsJson: source.highlightsJson,
        audioProcessingJson: source.audioProcessingJson,
        processingLogsJson: [
          {
            timestamp: new Date().toISOString(),
            level: 'info',
            stage: 'duplicate',
            message: `Duplicated transcript and insights from "${source.title}".`,
          },
        ],
        usageStatsJson: source.usageStatsJson,
        expiresAt: new Date(Date.now() + source.retentionHours * 3600_000),
      })
      .returning({ id: voiceStudioProjects.id });

    if (detail.speakers.length > 0) {
      await tx.insert(voiceStudioSpeakers).values(
        detail.speakers.map((s) => ({
          projectId: copied.id,
          userId,
          labelKey: s.labelKey,
          displayName: s.displayName,
          color: s.color,
        }))
      );
    }
    if (detail.segments.length > 0) {
      await tx.insert(voiceStudioSegments).values(
        detail.segments.map((s, idx) => ({
          projectId: copied.id,
          userId,
          segmentIndex: idx,
          speakerKey: s.speakerKey,
          startMs: Math.round(s.startSec * 1000),
          endMs: Math.round(s.endSec * 1000),
          text: s.text,
          originalText: s.originalText,
          correctedText: s.correctedText || null,
          language: s.language || null,
          confidence: s.confidence ?? null,
          wordsJson: (s.words as unknown as Array<Record<string, unknown>>) || null,
        }))
      );
    }
    if (detail.translations.length > 0) {
      await tx.insert(voiceStudioTranslations).values(
        detail.translations.map((t) => ({
          projectId: copied.id,
          userId,
          targetLanguage: t.targetLanguage,
          translationStyle: t.translationStyle,
          providerUsed: t.providerUsed,
          segmentsJson: t.segments as unknown as Array<Record<string, unknown>>,
          fullText: t.fullText,
        }))
      );
    }
    return copied.id;
  });

  return getVoiceStudioProjectDetail(newProjectId, userId);
}

export async function updateProjectProgress(params: {
  projectId: string;
  status: VoiceStudioJobStatus;
  stageLabel: string;
  progressPct: number;
  chunksTotal?: number;
  chunksDone?: number;
  audioStorageKey?: string | null;
  sttProviderUsed?: string | null;
  detectedLanguage?: string | null;
  errorMessage?: string | null;
  audioProcessingReport?: VoiceStudioAudioProcessingReport | null;
  processingLogs?: VoiceStudioProcessingLog[];
  usageStats?: VoiceStudioUsageStats | null;
  lastJobOptions?: VoiceStudioTranscribeOptions | null;
}): Promise<void> {
  const patch: Partial<typeof voiceStudioProjects.$inferInsert> = {
    status: params.status,
    stageLabel: params.stageLabel,
    progressPct: Math.max(0, Math.min(100, Math.round(params.progressPct))),
    updatedAt: new Date(),
  };
  if (typeof params.chunksTotal === 'number') patch.chunksTotal = params.chunksTotal;
  if (typeof params.chunksDone === 'number') patch.chunksDone = params.chunksDone;
  if (params.audioStorageKey !== undefined) patch.audioStorageKey = params.audioStorageKey;
  if (params.sttProviderUsed !== undefined) patch.sttProviderUsed = params.sttProviderUsed;
  if (params.detectedLanguage !== undefined) patch.detectedLanguage = params.detectedLanguage;
  if (params.errorMessage !== undefined) patch.errorMessage = params.errorMessage;
  if (params.audioProcessingReport !== undefined) {
    patch.audioProcessingJson = params.audioProcessingReport as unknown as Record<string, unknown> | null;
  }
  if (params.processingLogs !== undefined) {
    patch.processingLogsJson = params.processingLogs.slice(-80) as unknown as Array<Record<string, unknown>>;
  }
  if (params.usageStats !== undefined) {
    patch.usageStatsJson = params.usageStats as unknown as Record<string, unknown> | null;
  }
  if (params.lastJobOptions !== undefined) {
    patch.lastJobOptionsJson = params.lastJobOptions as unknown as Record<string, unknown> | null;
  }

  await db
    .update(voiceStudioProjects)
    .set(patch)
    .where(eq(voiceStudioProjects.id, params.projectId));
}

export async function replaceProjectTranscript(params: {
  projectId: string;
  userId: number;
  detectedLanguage: string | null;
  providerUsed: string;
  segments: Array<{
    speakerKey: string;
    startSec: number;
    endSec: number;
    text: string;
    correctedText?: string | null;
    language?: string | null;
    confidence?: number | null;
    words?: VoiceStudioWordTiming[] | null;
  }>;
  processingLogs?: VoiceStudioProcessingLog[];
  usageStats?: VoiceStudioUsageStats | null;
}): Promise<void> {
  const uniqueSpeakers = Array.from(new Set(params.segments.map((s) => s.speakerKey || 'speaker_1')));

  await db.transaction(async (tx) => {
    await tx
      .delete(voiceStudioSegments)
      .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)));
    await tx
      .delete(voiceStudioSpeakers)
      .where(and(eq(voiceStudioSpeakers.projectId, params.projectId), eq(voiceStudioSpeakers.userId, params.userId)));

    if (uniqueSpeakers.length > 0) {
      await tx.insert(voiceStudioSpeakers).values(
        uniqueSpeakers.map((labelKey, idx) => {
          const numMatch = labelKey.match(/(\d+)/);
          const displayName = numMatch ? `Speaker ${numMatch[1]}` : `Speaker ${idx + 1}`;
          return {
            projectId: params.projectId,
            userId: params.userId,
            labelKey,
            displayName,
            color: SPEAKER_PALETTE[idx % SPEAKER_PALETTE.length],
          };
        })
      );
    }

    if (params.segments.length > 0) {
      await tx.insert(voiceStudioSegments).values(
        params.segments.map((s, idx) => ({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: idx,
          speakerKey: s.speakerKey || 'speaker_1',
          startMs: Math.max(0, Math.round(s.startSec * 1000)),
          endMs: Math.max(Math.round(s.startSec * 1000) + 200, Math.round(s.endSec * 1000)),
          text: s.correctedText || s.text,
          originalText: s.text,
          correctedText: s.correctedText || null,
          language: s.language ?? params.detectedLanguage,
          confidence: typeof s.confidence === 'number' ? Math.max(0, Math.min(100, Math.round(s.confidence))) : null,
          wordsJson: s.words ? (s.words as unknown as Array<Record<string, unknown>>) : null,
        }))
      );
    }

    const patch: Partial<typeof voiceStudioProjects.$inferInsert> = {
      detectedLanguage: params.detectedLanguage,
      sttProviderUsed: params.providerUsed,
      status: 'completed',
      stageLabel: 'Transcription complete',
      progressPct: 100,
      errorMessage: null,
      updatedAt: new Date(),
    };
    if (params.processingLogs) {
      patch.processingLogsJson = params.processingLogs.slice(-80) as unknown as Array<Record<string, unknown>>;
    }
    if (params.usageStats) {
      patch.usageStatsJson = params.usageStats as unknown as Record<string, unknown>;
    }

    await tx
      .update(voiceStudioProjects)
      .set(patch)
      .where(and(eq(voiceStudioProjects.id, params.projectId), eq(voiceStudioProjects.userId, params.userId)));
  });
}

export async function saveSegmentCorrections(params: {
  projectId: string;
  userId: number;
  corrections: Array<{ segmentId: string; correctedText: string }>;
  applyToEditable?: boolean;
}): Promise<VoiceStudioSegment[]> {
  for (const item of params.corrections.slice(0, 1000)) {
    const patch: Partial<typeof voiceStudioSegments.$inferInsert> = {
      correctedText: item.correctedText.slice(0, 4000),
      updatedAt: new Date(),
    };
    if (params.applyToEditable) {
      patch.text = item.correctedText.slice(0, 4000);
    }
    await db
      .update(voiceStudioSegments)
      .set(patch)
      .where(
        and(
          eq(voiceStudioSegments.id, item.segmentId),
          eq(voiceStudioSegments.projectId, params.projectId),
          eq(voiceStudioSegments.userId, params.userId)
        )
      );
  }
  const rows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));
  return rows.map(toSegment);
}

export async function splitSegmentInDb(params: {
  projectId: string;
  userId: number;
  segmentId: string;
  splitWordIndex?: number;
}): Promise<VoiceStudioSegment[]> {
  const rows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));

  const targetIdx = rows.findIndex((r) => r.id === params.segmentId);
  if (targetIdx === -1) return rows.map(toSegment);

  const target = rows[targetIdx];
  const words = target.text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return rows.map(toSegment);

  const cut = Math.max(1, Math.min(words.length - 1, params.splitWordIndex ?? Math.floor(words.length / 2)));
  const firstText = words.slice(0, cut).join(' ');
  const secondText = words.slice(cut).join(' ');
  const ratio = cut / words.length;
  const midMs = Math.max(
    target.startMs + 200,
    Math.min(target.endMs - 200, Math.round(target.startMs + (target.endMs - target.startMs) * ratio))
  );

  const existingWords = (target.wordsJson || null) as unknown as VoiceStudioWordTiming[] | null;
  const firstWords = existingWords && existingWords.length === words.length ? existingWords.slice(0, cut) : null;
  const secondWords = existingWords && existingWords.length === words.length ? existingWords.slice(cut) : null;

  await db.transaction(async (tx) => {
    await tx
      .delete(voiceStudioSegments)
      .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)));

    const rebuilt: Array<typeof voiceStudioSegments.$inferInsert> = [];
    rows.forEach((row, i) => {
      if (i === targetIdx) {
        rebuilt.push({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: rebuilt.length,
          speakerKey: row.speakerKey,
          startMs: row.startMs,
          endMs: midMs,
          text: firstText,
          originalText: firstText,
          correctedText: null,
          language: row.language,
          confidence: row.confidence,
          wordsJson: firstWords as unknown as Array<Record<string, unknown>> | null,
        });
        rebuilt.push({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: rebuilt.length,
          speakerKey: row.speakerKey,
          startMs: midMs,
          endMs: row.endMs,
          text: secondText,
          originalText: secondText,
          correctedText: null,
          language: row.language,
          confidence: row.confidence,
          wordsJson: secondWords as unknown as Array<Record<string, unknown>> | null,
        });
      } else {
        rebuilt.push({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: rebuilt.length,
          speakerKey: row.speakerKey,
          startMs: row.startMs,
          endMs: row.endMs,
          text: row.text,
          originalText: row.originalText,
          correctedText: row.correctedText,
          language: row.language,
          confidence: row.confidence,
          wordsJson: row.wordsJson,
        });
      }
    });

    await tx.insert(voiceStudioSegments).values(rebuilt);
  });

  const nextRows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));
  return nextRows.map(toSegment);
}

export async function mergeSegmentWithNextInDb(params: {
  projectId: string;
  userId: number;
  segmentId: string;
}): Promise<VoiceStudioSegment[]> {
  const rows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));

  const targetIdx = rows.findIndex((r) => r.id === params.segmentId);
  if (targetIdx === -1 || targetIdx >= rows.length - 1) return rows.map(toSegment);

  const curr = rows[targetIdx];
  const next = rows[targetIdx + 1];
  const mergedWords =
    Array.isArray(curr.wordsJson) && Array.isArray(next.wordsJson)
      ? [...curr.wordsJson, ...next.wordsJson]
      : null;

  await db.transaction(async (tx) => {
    await tx
      .delete(voiceStudioSegments)
      .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)));

    const rebuilt: Array<typeof voiceStudioSegments.$inferInsert> = [];
    for (let i = 0; i < rows.length; i++) {
      if (i === targetIdx) {
        rebuilt.push({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: rebuilt.length,
          speakerKey: curr.speakerKey,
          startMs: curr.startMs,
          endMs: Math.max(curr.endMs, next.endMs),
          text: `${curr.text.trim()} ${next.text.trim()}`.trim(),
          originalText: `${curr.originalText.trim()} ${next.originalText.trim()}`.trim(),
          correctedText:
            curr.correctedText || next.correctedText
              ? `${(curr.correctedText || curr.text).trim()} ${(next.correctedText || next.text).trim()}`.trim()
              : null,
          language: curr.language || next.language,
          confidence:
            typeof curr.confidence === 'number' && typeof next.confidence === 'number'
              ? Math.round((curr.confidence + next.confidence) / 2)
              : curr.confidence ?? next.confidence,
          wordsJson: mergedWords,
        });
        i++; // skip next
      } else {
        const row = rows[i];
        rebuilt.push({
          projectId: params.projectId,
          userId: params.userId,
          segmentIndex: rebuilt.length,
          speakerKey: row.speakerKey,
          startMs: row.startMs,
          endMs: row.endMs,
          text: row.text,
          originalText: row.originalText,
          correctedText: row.correctedText,
          language: row.language,
          confidence: row.confidence,
          wordsJson: row.wordsJson,
        });
      }
    }

    await tx.insert(voiceStudioSegments).values(rebuilt);
  });

  const nextRows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));
  return nextRows.map(toSegment);
}

export async function updateSegmentsBatch(params: {
  projectId: string;
  userId: number;
  updates: Array<{
    id: string;
    text?: string;
    speakerKey?: string;
    startSec?: number;
    endSec?: number;
  }>;
}): Promise<VoiceStudioSegment[]> {
  for (const item of params.updates.slice(0, 500)) {
    const patch: Partial<typeof voiceStudioSegments.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof item.text === 'string') patch.text = item.text.slice(0, 4000);
    if (typeof item.speakerKey === 'string' && item.speakerKey.trim()) {
      patch.speakerKey = item.speakerKey.trim().slice(0, 40);
    }
    if (typeof item.startSec === 'number' && Number.isFinite(item.startSec)) {
      patch.startMs = Math.max(0, Math.round(item.startSec * 1000));
    }
    if (typeof item.endSec === 'number' && Number.isFinite(item.endSec)) {
      patch.endMs = Math.max(200, Math.round(item.endSec * 1000));
    }

    await db
      .update(voiceStudioSegments)
      .set(patch)
      .where(
        and(
          eq(voiceStudioSegments.id, item.id),
          eq(voiceStudioSegments.projectId, params.projectId),
          eq(voiceStudioSegments.userId, params.userId)
        )
      );
  }

  const rows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, params.projectId), eq(voiceStudioSegments.userId, params.userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));
  return rows.map(toSegment);
}

export async function restoreOriginalTranscript(projectId: string, userId: number): Promise<VoiceStudioSegment[]> {
  await db
    .update(voiceStudioSegments)
    .set({
      text: sql`${voiceStudioSegments.originalText}`,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioSegments.projectId, projectId), eq(voiceStudioSegments.userId, userId)));

  const rows = await db
    .select()
    .from(voiceStudioSegments)
    .where(and(eq(voiceStudioSegments.projectId, projectId), eq(voiceStudioSegments.userId, userId)))
    .orderBy(asc(voiceStudioSegments.segmentIndex));
  return rows.map(toSegment);
}

export async function updateSpeakersBatch(params: {
  projectId: string;
  userId: number;
  speakers: Array<{ labelKey: string; displayName: string; color?: string }>;
}): Promise<VoiceStudioSpeaker[]> {
  for (const sp of params.speakers.slice(0, 20)) {
    const cleanName = String(sp.displayName || '').trim().slice(0, 60);
    if (!cleanName) continue;
    const patch: Partial<typeof voiceStudioSpeakers.$inferInsert> = { displayName: cleanName };
    if (sp.color && /^#[0-9a-fA-F]{6}$/.test(sp.color)) patch.color = sp.color;
    await db
      .update(voiceStudioSpeakers)
      .set(patch)
      .where(
        and(
          eq(voiceStudioSpeakers.projectId, params.projectId),
          eq(voiceStudioSpeakers.userId, params.userId),
          eq(voiceStudioSpeakers.labelKey, sp.labelKey)
        )
      );
  }
  const rows = await db
    .select()
    .from(voiceStudioSpeakers)
    .where(and(eq(voiceStudioSpeakers.projectId, params.projectId), eq(voiceStudioSpeakers.userId, params.userId)))
    .orderBy(asc(voiceStudioSpeakers.labelKey));
  return rows.map(toSpeaker);
}

export async function upsertProjectTranslation(params: {
  projectId: string;
  userId: number;
  targetLanguage: string;
  translationStyle: VoiceStudioTranslationStyle;
  providerUsed: string;
  segments: VoiceStudioTranslatedSegment[];
  fullText: string;
}): Promise<VoiceStudioTranslation> {
  const [existing] = await db
    .select()
    .from(voiceStudioTranslations)
    .where(
      and(
        eq(voiceStudioTranslations.projectId, params.projectId),
        eq(voiceStudioTranslations.userId, params.userId),
        eq(voiceStudioTranslations.targetLanguage, params.targetLanguage)
      )
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(voiceStudioTranslations)
      .set({
        translationStyle: params.translationStyle,
        providerUsed: params.providerUsed,
        segmentsJson: params.segments as unknown as Array<Record<string, unknown>>,
        fullText: params.fullText,
        updatedAt: new Date(),
      })
      .where(eq(voiceStudioTranslations.id, existing.id))
      .returning();
    return toTranslation(updated);
  }

  const [inserted] = await db
    .insert(voiceStudioTranslations)
    .values({
      projectId: params.projectId,
      userId: params.userId,
      targetLanguage: params.targetLanguage,
      translationStyle: params.translationStyle,
      providerUsed: params.providerUsed,
      segmentsJson: params.segments as unknown as Array<Record<string, unknown>>,
      fullText: params.fullText,
    })
    .returning();
  return toTranslation(inserted);
}

export async function updateTranslationSegments(params: {
  projectId: string;
  userId: number;
  translationId: string;
  segments: VoiceStudioTranslatedSegment[];
}): Promise<VoiceStudioTranslation | null> {
  const fullText = params.segments.map((s) => s.text).join('\n');
  const [updated] = await db
    .update(voiceStudioTranslations)
    .set({
      segmentsJson: params.segments as unknown as Array<Record<string, unknown>>,
      fullText,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(voiceStudioTranslations.id, params.translationId),
        eq(voiceStudioTranslations.projectId, params.projectId),
        eq(voiceStudioTranslations.userId, params.userId)
      )
    )
    .returning();
  return updated ? toTranslation(updated) : null;
}

export async function saveProjectCaptionStyle(
  projectId: string,
  userId: number,
  captionStyle: VoiceStudioCaptionStyle
): Promise<void> {
  await db
    .update(voiceStudioProjects)
    .set({
      captionStyleJson: captionStyle as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)));
}

export async function saveProjectPodcastTools(
  projectId: string,
  userId: number,
  podcastTools: VoiceStudioPodcastTools
): Promise<void> {
  await db
    .update(voiceStudioProjects)
    .set({
      podcastToolsJson: podcastTools as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)));
}

export async function saveProjectHighlights(
  projectId: string,
  userId: number,
  highlights: VoiceStudioHighlight[]
): Promise<void> {
  await db
    .update(voiceStudioProjects)
    .set({
      highlightsJson: highlights as unknown as Array<Record<string, unknown>>,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)));
}

export async function saveProjectAudioReport(
  projectId: string,
  userId: number,
  report: VoiceStudioAudioProcessingReport
): Promise<void> {
  await db
    .update(voiceStudioProjects)
    .set({
      audioProcessingJson: report as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)));
}

export async function createExportRecord(params: {
  projectId: string;
  userId: number;
  format: VoiceStudioExportFormat;
  filename: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  language?: string | null;
  retentionHours?: number;
}): Promise<VoiceStudioExportRecord> {
  const expiresAt = new Date(Date.now() + Math.max(1, params.retentionHours ?? 48) * 3600_000);
  const [created] = await db
    .insert(voiceStudioExports)
    .values({
      projectId: params.projectId,
      userId: params.userId,
      format: params.format,
      filename: params.filename,
      storageKey: params.storageKey,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      language: params.language ?? null,
      status: 'ready',
      expiresAt,
    })
    .returning();
  return toExport(created);
}

export async function getExportRecordForUser(exportId: string, userId: number) {
  const [row] = await db
    .select()
    .from(voiceStudioExports)
    .where(and(eq(voiceStudioExports.id, exportId), eq(voiceStudioExports.userId, userId)))
    .limit(1);
  return row || null;
}

export async function updateProjectRetention(
  projectId: string,
  userId: number,
  retentionHours: number
): Promise<Date | null> {
  const safeHours = Math.max(1, Math.min(720, Math.floor(retentionHours)));
  const expiresAt = new Date(Date.now() + safeHours * 3600_000);
  const [updated] = await db
    .update(voiceStudioProjects)
    .set({
      retentionHours: safeHours,
      expiresAt,
      updatedAt: new Date(),
    })
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)))
    .returning({ expiresAt: voiceStudioProjects.expiresAt });
  return updated?.expiresAt ?? null;
}

export async function deleteVoiceStudioProject(projectId: string, userId: number): Promise<boolean> {
  const row = await getRawProjectForUser(projectId, userId);
  if (!row) return false;

  const exportRows = await db
    .select({ storageKey: voiceStudioExports.storageKey })
    .from(voiceStudioExports)
    .where(and(eq(voiceStudioExports.projectId, projectId), eq(voiceStudioExports.userId, userId)));

  for (const exp of exportRows) {
    safeUnlink(VOICE_STUDIO_EXPORTS_DIR, exp.storageKey);
  }
  safeUnlink(VOICE_STUDIO_UPLOADS_DIR, row.storageKey);
  safeUnlink(VOICE_STUDIO_WORK_DIR, row.audioStorageKey);

  await db
    .delete(voiceStudioProjects)
    .where(and(eq(voiceStudioProjects.id, projectId), eq(voiceStudioProjects.userId, userId)));
  return true;
}

export async function cleanupExpiredVoiceStudioFiles(): Promise<{ removedMedia: number; removedExports: number }> {
  const now = new Date();
  let removedMedia = 0;
  let removedExports = 0;

  try {
    const expiredProjects = await db
      .select({
        id: voiceStudioProjects.id,
        storageKey: voiceStudioProjects.storageKey,
        audioStorageKey: voiceStudioProjects.audioStorageKey,
      })
      .from(voiceStudioProjects)
      .where(and(eq(voiceStudioProjects.mediaExpired, false), lt(voiceStudioProjects.expiresAt, now)))
      .limit(100);

    for (const proj of expiredProjects) {
      if (safeUnlink(VOICE_STUDIO_UPLOADS_DIR, proj.storageKey)) removedMedia++;
      safeUnlink(VOICE_STUDIO_WORK_DIR, proj.audioStorageKey);
      await db
        .update(voiceStudioProjects)
        .set({
          storageKey: null,
          audioStorageKey: null,
          mediaExpired: true,
          updatedAt: new Date(),
        })
        .where(eq(voiceStudioProjects.id, proj.id));
    }

    const expiredExports = await db
      .select({
        id: voiceStudioExports.id,
        storageKey: voiceStudioExports.storageKey,
      })
      .from(voiceStudioExports)
      .where(lt(voiceStudioExports.expiresAt, now))
      .limit(200);

    for (const exp of expiredExports) {
      if (safeUnlink(VOICE_STUDIO_EXPORTS_DIR, exp.storageKey)) removedExports++;
      await db.delete(voiceStudioExports).where(eq(voiceStudioExports.id, exp.id));
    }
  } catch (err) {
    console.warn('Voice Studio retention cleanup notice:', err instanceof Error ? err.message : err);
  }

  return { removedMedia, removedExports };
}
