import {
  DEFAULT_AUDIO_PROCESSING,
  type VoiceStudioAudioProcessingOptions,
  type VoiceStudioProcessingLog,
  type VoiceStudioSttProviderId,
  type VoiceStudioTranscribeOptions,
} from '../../types/voiceStudio.ts';
import {
  analyzeAudioProcessingReport,
  extractNormalizedAudio,
  splitAudioIntoChunks,
  type AudioChunkSpec,
} from './mediaProcessor.ts';
import { generateCorrectedTranscript } from './podcastAiService.ts';
import {
  VOICE_STUDIO_UPLOADS_DIR,
  VOICE_STUDIO_WORK_DIR,
  resolveConfinedPath,
  safeUnlink,
  safeUnlinkAbsolute,
} from './storagePaths.ts';
import {
  stripFillerWords,
  transcribeAudioChunkWithFallback,
  type RawTranscriptSegment,
} from './sttProviders.ts';
import {
  getRawProjectForUser,
  replaceProjectTranscript,
  saveSegmentCorrections,
  updateProjectProgress,
  getVoiceStudioProjectDetail,
} from './voiceStudioStore.ts';

const activeJobs = new Map<string, AbortController>();

export function isVoiceStudioJobRunning(projectId: string): boolean {
  return activeJobs.has(projectId);
}

export function cancelVoiceStudioJob(projectId: string): boolean {
  const controller = activeJobs.get(projectId);
  if (!controller) return false;
  controller.abort();
  activeJobs.delete(projectId);
  return true;
}

export async function enqueueVoiceStudioTranscription(params: {
  projectId: string;
  userId: number;
  options: VoiceStudioTranscribeOptions;
}): Promise<void> {
  if (activeJobs.has(params.projectId)) {
    throw new Error('A transcription job is already running for this project.');
  }

  const row = await getRawProjectForUser(params.projectId, params.userId);
  if (!row) throw new Error('Project not found.');
  if (!row.storageKey || row.mediaExpired) {
    throw new Error('Uploaded media file has expired or been removed. Please upload the file again.');
  }

  const controller = new AbortController();
  activeJobs.set(params.projectId, controller);

  const logs: VoiceStudioProcessingLog[] = [
    {
      timestamp: new Date().toISOString(),
      level: 'info',
      stage: 'queued',
      message: `Job queued (language: ${params.options.language || 'auto'}, engine: ${params.options.provider || 'auto'}).`,
    },
  ];

  await updateProjectProgress({
    projectId: params.projectId,
    status: 'queued',
    stageLabel: 'Queued for processing',
    progressPct: 4,
    chunksTotal: 0,
    chunksDone: 0,
    errorMessage: null,
    processingLogs: logs,
    lastJobOptions: params.options,
  });

  void runTranscriptionPipeline({
    projectId: params.projectId,
    userId: params.userId,
    storageKey: row.storageKey,
    previousAudioKey: row.audioStorageKey,
    mediaDurationSec: Number((row.mediaJson as { durationSec?: number })?.durationSec) || 0,
    languageHint: params.options.language || row.sourceLanguage || 'auto',
    requestedProvider: (params.options.provider || row.sttProviderRequested || 'auto') as VoiceStudioSttProviderId,
    providerPriority: params.options.providerPriority,
    enableDiarization: params.options.enableDiarization ?? row.enableDiarization ?? true,
    removeFillerWords: params.options.removeFillerWords ?? row.removeFillerWords ?? false,
    autoCorrectGrammar: Boolean(params.options.autoCorrectGrammar),
    audioProcessing: {
      ...DEFAULT_AUDIO_PROCESSING,
      ...(params.options.audioProcessing || {}),
    },
    chunkDurationSec: params.options.chunkDurationSec,
    logs,
    signal: controller.signal,
  }).finally(() => {
    activeJobs.delete(params.projectId);
  });
}

async function runTranscriptionPipeline(params: {
  projectId: string;
  userId: number;
  storageKey: string;
  previousAudioKey: string | null;
  mediaDurationSec: number;
  languageHint: string;
  requestedProvider: VoiceStudioSttProviderId;
  providerPriority?: Exclude<VoiceStudioSttProviderId, 'auto'>[];
  enableDiarization: boolean;
  removeFillerWords: boolean;
  autoCorrectGrammar: boolean;
  audioProcessing: VoiceStudioAudioProcessingOptions;
  chunkDurationSec?: number;
  logs: VoiceStudioProcessingLog[];
  signal: AbortSignal;
}): Promise<void> {
  const startedAt = Date.now();
  const tempFilesToClean: string[] = [];
  let normalizedAudioKey: string | null = null;
  let retriesUsed = 0;

  const pushLog = (level: VoiceStudioProcessingLog['level'], stage: string, message: string) => {
    params.logs.push({
      timestamp: new Date().toISOString(),
      level,
      stage,
      message,
    });
  };

  try {
    const mediaPath = resolveConfinedPath(VOICE_STUDIO_UPLOADS_DIR, params.storageKey);

    let audioProcessingReport = null;
    if (params.audioProcessing.detectSilence) {
      pushLog('info', 'audio_analysis', 'Analyzing silence segments and speech activity.');
      await updateProjectProgress({
        projectId: params.projectId,
        status: 'processing_audio',
        stageLabel: 'Analyzing speech & silence via FFmpeg',
        progressPct: 10,
        processingLogs: params.logs,
      });
      audioProcessingReport = await analyzeAudioProcessingReport({
        inputPath: mediaPath,
        durationSec: params.mediaDurationSec,
        options: params.audioProcessing,
        signal: params.signal,
      }).catch(() => null);
      if (audioProcessingReport) {
        pushLog(
          'info',
          'audio_analysis',
          `Detected ${audioProcessingReport.silenceRanges.length} silence ranges (${audioProcessingReport.totalSilenceSec}s total).`
        );
      }
    }

    const activeFilters = [
      params.audioProcessing.noiseReduction ? 'noise reduction' : '',
      params.audioProcessing.voiceEnhancement ? 'voice EQ/compressor' : '',
      params.audioProcessing.normalization ? 'loudnorm' : '',
      params.audioProcessing.autoTrimSilence ? 'silence trim' : '',
    ].filter(Boolean);

    pushLog(
      'info',
      'extracting_audio',
      activeFilters.length > 0
        ? `Extracting 16kHz audio with ${activeFilters.join(', ')} (original file untouched).`
        : 'Extracting normalized 16kHz mono audio via FFmpeg.'
    );
    await updateProjectProgress({
      projectId: params.projectId,
      status: 'extracting_audio',
      stageLabel:
        activeFilters.length > 0
          ? `Enhancing audio (${activeFilters.join(', ')})`
          : 'Extracting normalized 16kHz audio via FFmpeg',
      progressPct: 18,
      audioProcessingReport,
      processingLogs: params.logs,
    });

    const extracted = await extractNormalizedAudio(mediaPath, params.signal, params.audioProcessing);
    normalizedAudioKey = extracted.storageKey;

    if (params.previousAudioKey && params.previousAudioKey !== normalizedAudioKey) {
      safeUnlink(VOICE_STUDIO_WORK_DIR, params.previousAudioKey);
    }

    const effectiveDurationSec =
      extracted.durationSec > 0 ? extracted.durationSec : Math.max(0.5, params.mediaDurationSec);

    await updateProjectProgress({
      projectId: params.projectId,
      status: 'chunking',
      stageLabel: 'Splitting audio into timestamp-safe chunks',
      progressPct: 26,
      audioStorageKey: normalizedAudioKey,
      processingLogs: params.logs,
    });

    const chunks: AudioChunkSpec[] = await splitAudioIntoChunks({
      audioPath: extracted.filePath,
      totalDurationSec: effectiveDurationSec,
      chunkDurationSec: params.chunkDurationSec ?? 240,
      signal: params.signal,
    });

    for (const c of chunks) {
      if (c.filePath !== extracted.filePath) {
        tempFilesToClean.push(c.filePath);
      }
    }

    const totalChunks = chunks.length;
    const allSegments: RawTranscriptSegment[] = [];
    let detectedLanguage: string | null = null;
    let lastProviderUsed = '';

    for (let i = 0; i < totalChunks; i++) {
      if (params.signal.aborted) {
        throw new Error('Processing cancelled by user.');
      }

      const chunk = chunks[i];
      const pctStart = 30 + Math.round((i / totalChunks) * 54);
      await updateProjectProgress({
        projectId: params.projectId,
        status: 'transcribing',
        stageLabel:
          totalChunks > 1
            ? `Transcribing chunk ${i + 1} of ${totalChunks}`
            : 'Transcribing speech with AI engine',
        progressPct: pctStart,
        chunksTotal: totalChunks,
        chunksDone: i,
        processingLogs: params.logs,
      });

      const result = await transcribeAudioChunkWithFallback({
        userId: params.userId,
        filePath: chunk.filePath,
        mimeType: chunk.mimeType,
        durationSec: chunk.durationSec,
        languageHint: params.languageHint,
        requestedProvider: params.requestedProvider,
        providerPriority: params.providerPriority,
        enableDiarization: params.enableDiarization,
        removeFillerWords: params.removeFillerWords,
        signal: params.signal,
      });

      retriesUsed += result.retriesUsed;
      lastProviderUsed = result.providerUsed;
      if (!detectedLanguage && result.detectedLanguage && result.detectedLanguage !== 'none') {
        detectedLanguage = result.detectedLanguage;
      }

      pushLog(
        'info',
        'transcribing',
        `Chunk ${i + 1}/${totalChunks} done via ${result.providerUsed} (${result.segments.length} segments).`
      );

      for (const seg of result.segments) {
        const cleanedText = params.removeFillerWords ? stripFillerWords(seg.text) : seg.text.trim();
        if (!cleanedText) continue;
        allSegments.push({
          startSec: Math.round((chunk.startSec + seg.startSec) * 100) / 100,
          endSec: Math.round((chunk.startSec + Math.max(seg.startSec + 0.25, seg.endSec)) * 100) / 100,
          speakerKey: seg.speakerKey || 'speaker_1',
          text: cleanedText,
          language: seg.language ?? result.detectedLanguage,
          confidence: seg.confidence ?? null,
          words: seg.words
            ? seg.words.map((w) => ({
                ...w,
                startSec: Math.round((chunk.startSec + w.startSec) * 1000) / 1000,
                endSec: Math.round((chunk.startSec + w.endSec) * 1000) / 1000,
              }))
            : null,
        });
      }

      const pctDone = 30 + Math.round(((i + 1) / totalChunks) * 54);
      await updateProjectProgress({
        projectId: params.projectId,
        status: 'transcribing',
        stageLabel:
          totalChunks > 1
            ? `Completed chunk ${i + 1} of ${totalChunks}`
            : 'Formatting timestamps and speaker labels',
        progressPct: pctDone,
        chunksTotal: totalChunks,
        chunksDone: i + 1,
        sttProviderUsed: lastProviderUsed,
        processingLogs: params.logs,
      });
    }

    const hasRealWordTimings = allSegments.some((s) => Array.isArray(s.words) && s.words.length > 0);
    const wordCount = allSegments.reduce(
      (acc, s) => acc + s.text.trim().split(/\s+/).filter(Boolean).length,
      0
    );

    const usageStats = {
      providerUsed: lastProviderUsed || 'gemini',
      audioDurationSec: Math.round(effectiveDurationSec * 100) / 100,
      chunksProcessed: totalChunks,
      retriesUsed,
      elapsedMs: Date.now() - startedAt,
      estimatedCostUsd: null,
      hasRealWordTimings,
      wordCount,
    };

    await updateProjectProgress({
      projectId: params.projectId,
      status: 'post_processing',
      stageLabel: 'Saving transcript segments and speakers',
      progressPct: 90,
      chunksTotal: totalChunks,
      chunksDone: totalChunks,
      sttProviderUsed: lastProviderUsed,
      processingLogs: params.logs,
      usageStats,
    });

    pushLog('info', 'completed', `Saved ${allSegments.length} segments (${wordCount} words).`);

    await replaceProjectTranscript({
      projectId: params.projectId,
      userId: params.userId,
      detectedLanguage: detectedLanguage || (params.languageHint !== 'auto' ? params.languageHint : null),
      providerUsed: lastProviderUsed || 'gemini',
      segments: allSegments,
      processingLogs: params.logs,
      usageStats,
    });

    // Optional AI grammar/punctuation/terminology polish preserving originalText separately
    if (params.autoCorrectGrammar && allSegments.length > 0 && !params.signal.aborted) {
      try {
        pushLog('info', 'correction', 'Running optional AI grammar & terminology correction pass.');
        const detail = await getVoiceStudioProjectDetail(params.projectId, params.userId);
        if (detail && detail.segments.length > 0) {
          const corrected = await generateCorrectedTranscript({
            userId: params.userId,
            segments: detail.segments,
          });
          await saveSegmentCorrections({
            projectId: params.projectId,
            userId: params.userId,
            corrections: corrected.corrections,
            applyToEditable: false,
          });
          pushLog('info', 'correction', `AI-corrected transcript ready (${corrected.providerUsed}).`);
          await updateProjectProgress({
            projectId: params.projectId,
            status: 'completed',
            stageLabel: 'Transcription & AI correction complete',
            progressPct: 100,
            processingLogs: params.logs,
          });
        }
      } catch (corrErr) {
        pushLog(
          'warn',
          'correction',
          `AI correction skipped: ${corrErr instanceof Error ? corrErr.message : 'unavailable'}`
        );
        await updateProjectProgress({
          projectId: params.projectId,
          status: 'completed',
          stageLabel: 'Transcription complete',
          progressPct: 100,
          processingLogs: params.logs,
        });
      }
    }
  } catch (err) {
    const isCancelled =
      params.signal.aborted || (err instanceof Error && err.message.toLowerCase().includes('cancelled'));
    const message = err instanceof Error ? err.message : 'Transcription failed.';
    pushLog(isCancelled ? 'warn' : 'error', isCancelled ? 'cancelled' : 'failed', message.slice(0, 300));
    await updateProjectProgress({
      projectId: params.projectId,
      status: isCancelled ? 'cancelled' : 'failed',
      stageLabel: isCancelled ? 'Cancelled by user' : 'Transcription failed',
      progressPct: isCancelled ? 0 : 100,
      errorMessage: isCancelled ? null : message.slice(0, 500),
      processingLogs: params.logs,
    }).catch(() => undefined);
  } finally {
    for (const filePath of tempFilesToClean) {
      safeUnlinkAbsolute(filePath);
    }
    if (normalizedAudioKey) {
      safeUnlink(VOICE_STUDIO_WORK_DIR, normalizedAudioKey);
      const latest = await getRawProjectForUser(params.projectId, params.userId).catch(() => null);
      if (latest) {
        await updateProjectProgress({
          projectId: params.projectId,
          status: latest.status as 'completed',
          stageLabel: latest.stageLabel || 'Done',
          progressPct: latest.progressPct ?? 100,
          audioStorageKey: null,
        }).catch(() => undefined);
      }
    }
  }
}
