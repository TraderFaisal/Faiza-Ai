import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { buildAssSubtitleDocument, escapeAssText, formatAssTime } from '../src/services/autoEditor/assSubtitleBuilder.ts';
import {
  buildFfmpegRenderCommand,
  computeOutputDimensions,
  escapeFfmpegFilterPath,
  getColorGradeFilter,
} from '../src/services/autoEditor/ffmpegFilterBuilder.ts';
import { probeVideoFile, validateRenderedVideo } from '../src/services/autoEditor/mediaProbeService.ts';
import { convertAutoEditPlanToMotionProject } from '../src/services/autoEditor/motionBridge.ts';
import {
  buildDeterministicRulePlan,
  buildKeptSegmentsFromSilences,
  mapSourceRangeToOutputTimeline,
} from '../src/services/autoEditor/planGenerator.ts';
import {
  resolveFaceSafeTextPosition,
  validateAndSanitizeAutoEditPlan,
} from '../src/services/autoEditor/planValidator.ts';
import {
  detectSceneCutsViaFfmpeg,
  detectSilenceViaFfmpeg,
  parseSilenceDetectStderr,
  protectSpeechInSilenceRanges,
} from '../src/services/autoEditor/signalAnalyzer.ts';
import { detectVideoContainerMagic } from '../src/services/autoEditor/storageAdapter.ts';
import { getMediaEngineDiagnostics, getResolvedBinaryPath, runMediaBinary } from '../src/services/media/ffmpegBinaries.ts';
import { hasBengaliSystemFont } from '../src/services/voiceStudio/exportService.ts';
import type { AutoEditPlan, AutoEditorAnalysis, AutoEditorSilenceRange } from '../src/types/autoEditor.ts';

const tempDirs: string[] = [];
function makeTmpDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'faiza-ae-test-'));
  tempDirs.push(d);
  return d;
}

after(() => {
  for (const d of tempDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
});

describe('Auto Editor 2.0 — Pure Unit Tests', () => {
  it('parses FFmpeg silencedetect stderr accurately including trailing silence', () => {
    const sample = `
[silencedetect @ 0x1] silence_start: 1.25
[silencedetect @ 0x1] silence_end: 2.60 | silence_duration: 1.35
[silencedetect @ 0x1] silence_start: 4.10
[silencedetect @ 0x1] silence_end: 4.45 | silence_duration: 0.35
[silencedetect @ 0x1] silence_start: 6.50
`;
    const ranges = parseSilenceDetectStderr(sample, 8.0, -35, 0.5);
    assert.equal(ranges.length, 2);
    assert.equal(ranges[0].startSec, 1.25);
    assert.equal(ranges[0].endSec, 2.6);
    assert.equal(ranges[0].suggestedAction, 'cut');
    assert.equal(ranges[1].startSec, 6.5);
    assert.equal(ranges[1].endSec, 8.0);
  });

  it('protects spoken words with breathing padding when trimming silences', () => {
    const raw: AutoEditorSilenceRange[] = [
      { id: 's1', startSec: 1.0, endSec: 3.0, durationSec: 2.0, noiseDb: -35, suggestedAction: 'cut', reason: 'Pause', touchesSpeech: false },
    ];
    const segs = [
      { id: 't1', startSec: 0, endSec: 1.3, speakerKey: 's1', text: 'Hello world', language: 'en', confidence: 0.9, words: null, source: 'stt_provider' as const },
    ];
    const protectedRanges = protectSpeechInSilenceRanges(raw, segs, 0.14);
    assert.equal(protectedRanges.length, 1);
    assert.ok(protectedRanges[0].startSec >= 1.44, `Expected padded start >= 1.44, got ${protectedRanges[0].startSec}`);
    assert.equal(protectedRanges[0].touchesSpeech, true);
  });

  it('shifts captions away from detected face boxes cleanly', () => {
    const bottomFace = [{ x: 0.25, y: 0.65, w: 0.5, h: 0.3, confidence: 0.92 }];
    const res = resolveFaceSafeTextPosition('bottom', bottomFace);
    assert.equal(res.position, 'top');
    assert.equal(res.shifted, true);
  });

  it('clamps invalid plan values and rejects overlapping cuts safely', () => {
    const { plan, correctionsApplied } = validateAndSanitizeAutoEditPlan(
      {
        colorProfile: 'not_a_real_filter' as AutoEditPlan['colorProfile'],
        cuts: [
          {
            id: 'c1',
            sourceStartSec: -2,
            sourceEndSec: 5,
            timelineStartSec: 0,
            durationSec: 5,
            speed: 10,
            transitionOut: 'rm -rf /' as AutoEditPlan['cuts'][0]['transitionOut'],
            transitionDurationSec: 99,
            zoom: { enabled: true, startScale: 0.2, endScale: 5.0, focusX: 0.5, focusY: 0.5 },
            keepAudio: true,
          },
          {
            id: 'c2',
            sourceStartSec: 4, // overlaps c1
            sourceEndSec: 9,
            timelineStartSec: 5,
            durationSec: 5,
            speed: 1,
            transitionOut: 'fade',
            transitionDurationSec: 0.25,
            zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.5 },
            keepAudio: true,
          },
        ],
      },
      { assetId: 'a1', durationSec: 10, width: 1280, height: 720, fps: 30, hasAudio: true, orientation: 'landscape' },
      []
    );
    assert.equal(plan.colorProfile, 'original');
    assert.equal(plan.cuts[0].speed, 2);
    assert.equal(plan.cuts[0].transitionOut, 'none');
    assert.equal(plan.cuts[0].zoom.endScale, 1.35);
    assert.ok(plan.cuts[1].sourceStartSec >= plan.cuts[0].sourceEndSec - 0.01);
    assert.ok(correctionsApplied.length >= 1);
  });

  it('maps source timestamps accurately onto cut output timeline', () => {
    const cuts = buildKeptSegmentsFromSilences(
      10,
      [{ id: 's1', startSec: 3, endSec: 5, durationSec: 2, noiseDb: -35, suggestedAction: 'cut', reason: 'Pause', touchesSpeech: false }],
      true
    );
    const mapped = mapSourceRangeToOutputTimeline(cuts, 6, 8);
    assert.ok(mapped);
    assert.equal(mapped.startSec, 4);
    assert.equal(mapped.endSec, 6);
  });

  it('computes even output dimensions for all aspect ratios and resolutions', () => {
    const dims = computeOutputDimensions('9:16', '720p');
    assert.equal(dims.width % 2, 0);
    assert.equal(dims.height % 2, 0);
    assert.equal(dims.width, 720);
    assert.equal(dims.height, 1280);
    const sq = computeOutputDimensions('1:1', '480p');
    assert.equal(sq.width, 480);
    assert.equal(sq.height, 480);
  });

  it('builds valid UTF-8 Bengali ASS document and omits \\k tags when words is null', () => {
    const analysis: AutoEditorAnalysis = {
      id: 'an1',
      projectId: 'p1',
      assetId: 'a1',
      probe: {
        valid: true,
        containerFormat: 'mp4',
        durationSec: 6,
        sizeBytes: 10000,
        bitRate: 100000,
        hasVideo: true,
        hasAudio: true,
        videoCodec: 'h264',
        audioCodec: 'aac',
        width: 1280,
        height: 720,
        rotation: 0,
        displayWidth: 1280,
        displayHeight: 720,
        orientation: 'landscape',
        fps: 30,
        isVariableFrameRate: false,
        pixelFormat: 'yuv420p',
        audioSampleRate: 48000,
        audioChannels: 2,
        source: 'ffprobe',
      },
      silenceRanges: [],
      sceneCuts: [],
      audioMetrics: {
        hasAudio: true,
        meanVolumeDb: -18,
        maxVolumeDb: -2,
        noiseFloorEstimateDb: -40,
        clippingDetected: false,
        qualityRating: 'good',
        backgroundNoiseLevel: 'low',
        energyPeaksSec: [],
        source: 'ffmpeg_measured',
      },
      transcript: {
        status: 'completed',
        providerUsed: 'gemini',
        detectedLanguage: 'bn',
        hasWordTimestamps: false,
        speakers: ['speaker_1'],
        segments: [
          {
            id: 'seg1',
            startSec: 0.2,
            endSec: 2.8,
            speakerKey: 'speaker_1',
            text: 'ফাইজা অটো এডিটর ২.০ টেস্ট!',
            language: 'bn',
            confidence: 0.9,
            isImportant: true,
            words: null,
            source: 'stt_provider',
          },
        ],
        importantSentences: [
          { segmentId: 'seg1', startSec: 0.2, text: 'ফাইজা অটো এডিটর ২.০ টেস্ট!', reason: 'Hook', confidence: 0.9 },
        ],
      },
      visual: {
        status: 'completed',
        providerUsed: 'gemini',
        framesAnalyzed: 3,
        note: 'ok',
        visiblePeopleCount: { value: 1, confidence: 0.9, uncertain: false },
        mainSpeakerBox: null,
        faceBoxes: [],
        bodyBoxes: [],
        objects: [],
        productLocations: [],
        safeTextZones: [{ zone: 'bottom', score: 0.9 }],
        negativeSpaceHint: null,
        cameraMovement: { value: 'static', confidence: 0.8 },
        importantMoments: [],
        compositingRecommended: false,
        foregroundBackgroundNote: null,
      },
      uncertaintySummary: [],
      createdAt: new Date().toISOString(),
    };

    const plan = buildDeterministicRulePlan({
      analysis,
      targetPlatform: 'reels',
      aspectRatio: '9:16',
      stylePreset: 'viral_reels',
    });
    const ass = buildAssSubtitleDocument({
      plan,
      outputWidth: 720,
      outputHeight: 1280,
      hasBengaliFont: true,
      includeCaptions: true,
      includeTypography: true,
      outputDurationSec: 6,
    });
    assert.ok(ass.assContent.includes('Noto Sans Bengali'));
    assert.ok(ass.assContent.includes('ফাইজা অটো এডিটর'));
    assert.equal(ass.assContent.includes('\\kf'), false, 'Must NEVER fabricate \\kf karaoke tags when words is null');
    assert.equal(formatAssTime(65.43), '0:01:05.43');
    assert.equal(escapeAssText('{bad}\nline'), '\\{bad\\}\\Nline');

    const motionProj = convertAutoEditPlanToMotionProject({
      projectTitle: 'Bengali Reel',
      plan,
      analysis,
      sourceVideoStreamUrl: '/api/stream/test',
    });
    assert.equal(motionProj.aspectRatio, '9:16');
    assert.equal(motionProj.createdFrom, 'faiza-auto-editor-2.0');
  });

  it('detects video container magic bytes and rejects garbage payloads', () => {
    const fakeMp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
    const fakeWebm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    const garbage = Buffer.from('NOT A REAL VIDEO FILE AT ALL');
    assert.equal(detectVideoContainerMagic(fakeMp4), 'mp4_mov');
    assert.equal(detectVideoContainerMagic(fakeWebm), 'webm_mkv');
    assert.equal(detectVideoContainerMagic(garbage), null);
    assert.ok(escapeFfmpegFilterPath("/tmp/a:b'c.ass").includes("\\:"));
    assert.ok(getColorGradeFilter('cinema_teal'));
  });
});

describe('Auto Editor 2.0 — Real FFmpeg Integration Tests', () => {
  it('verifies real FFmpeg pipeline: probe, silencedetect, scdet, Bengali ASS burn-in, render & quality check', async () => {
    const diag = await getMediaEngineDiagnostics();
    assert.ok(diag.ffmpeg.available && diag.ffprobe.available, 'FFmpeg/ffprobe required for integration test');

    const dir = makeTmpDir();
    const srcPath = path.join(dir, 'speech_with_silence.mp4');
    const outPath = path.join(dir, 'rendered_bengali_9x16.mp4');
    const filterPath = path.join(dir, 'filter.txt');
    const assPath = path.join(dir, 'subs.ass');

    // Generate real 5s 640x360 MP4: 0-2s tone, 2-3.5s silence, 3.5-5s tone
    await runMediaBinary('ffmpeg', [
      '-y', '-hide_banner',
      '-f', 'lavfi', '-i', 'testsrc=duration=5:size=640x360:rate=30',
      '-f', 'lavfi', '-i', "aevalsrc='if(between(t,2.0,3.5),0,0.25*sin(2*PI*440*t))':d=5:s=48000",
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
      srcPath,
    ]);

    const probe = await probeVideoFile(srcPath);
    assert.equal(probe.valid, true);
    assert.equal(probe.hasVideo, true);
    assert.equal(probe.hasAudio, true);
    assert.equal(probe.orientation, 'landscape');

    const silences = await detectSilenceViaFfmpeg({
      sourcePath: srcPath,
      durationSec: probe.durationSec,
      hasAudio: true,
      noiseDb: -35,
      minSilenceSec: 0.5,
    });
    assert.ok(silences.length >= 1, `Expected >=1 detected silence, got ${silences.length}`);

    const cutsDetected = await detectSceneCutsViaFfmpeg({ sourcePath: srcPath, durationSec: probe.durationSec });
    assert.ok(Array.isArray(cutsDetected));

    const analysis: AutoEditorAnalysis = {
      id: 'an_real',
      projectId: 'p_real',
      assetId: 'a_real',
      probe,
      silenceRanges: silences,
      sceneCuts: cutsDetected,
      audioMetrics: {
        hasAudio: true, meanVolumeDb: -18, maxVolumeDb: -6, noiseFloorEstimateDb: -40,
        clippingDetected: false, qualityRating: 'good', backgroundNoiseLevel: 'low',
        energyPeaksSec: [], source: 'ffmpeg_measured',
      },
      transcript: {
        status: 'completed',
        providerUsed: 'test',
        detectedLanguage: 'bn',
        hasWordTimestamps: false,
        speakers: ['speaker_1'],
        segments: [
          {
            id: 's1', startSec: 0.2, endSec: 1.8, speakerKey: 'speaker_1',
            text: 'ফাইজা অটো এডিটর লাইভ', language: 'bn', confidence: 0.95,
            words: null, source: 'stt_provider',
          },
        ],
        importantSentences: [],
      },
      visual: {
        status: 'unavailable_no_key', providerUsed: null, framesAnalyzed: 0, note: 'test',
        visiblePeopleCount: { value: null, confidence: 0, uncertain: true },
        mainSpeakerBox: null, faceBoxes: [], bodyBoxes: [], objects: [], productLocations: [],
        safeTextZones: [{ zone: 'bottom', score: 0.9 }], negativeSpaceHint: null,
        cameraMovement: { value: 'unknown', confidence: 0 }, importantMoments: [],
        compositingRecommended: false, foregroundBackgroundNote: null,
      },
      uncertaintySummary: [],
      createdAt: new Date().toISOString(),
    };

    const plan = buildDeterministicRulePlan({
      analysis,
      targetPlatform: 'reels',
      aspectRatio: '9:16',
      stylePreset: 'cinematic',
    });
    plan.outputFormat.resolution = '480p';
    plan.renderSettings.quality = 'draft';

    const dims = computeOutputDimensions('9:16', '480p');
    const { assContent } = buildAssSubtitleDocument({
      plan,
      outputWidth: dims.width,
      outputHeight: dims.height,
      hasBengaliFont: hasBengaliSystemFont(),
      includeCaptions: true,
      includeTypography: true,
      outputDurationSec: plan.cuts.reduce((a, c) => a + c.durationSec, 0),
    });
    fs.writeFileSync(assPath, assContent, 'utf8');

    const built = buildFfmpegRenderCommand({
      sourcePath: srcPath,
      outputPath: outPath,
      filterScriptPath: filterPath,
      assFilePath: assPath,
      bgmPath: null,
      plan,
      ffmpegMajorVersion: 4,
    });
    fs.writeFileSync(filterPath, built.filterScript, 'utf8');

    await runMediaBinary('ffmpeg', built.args, { timeoutMs: 60_000 });

    const qr = await validateRenderedVideo({
      outputPath: outPath,
      expectedWidth: built.expectedWidth,
      expectedHeight: built.expectedHeight,
      expectedDurationSec: built.expectedDurationSec,
      expectedAudio: built.hasOutputAudio,
    });
    assert.equal(qr.passed, true, `Quality gate failed: ${qr.issues.join('; ')}`);
    assert.equal(qr.width, 480);
    assert.equal(qr.hasAudio, true);
  });

  it('handles video WITHOUT audio cleanly (silent MP4 render & quality pass)', async () => {
    const dir = makeTmpDir();
    const srcPath = path.join(dir, 'silent.mp4');
    const outPath = path.join(dir, 'silent_out.mp4');
    const filterPath = path.join(dir, 'filter_silent.txt');

    await runMediaBinary('ffmpeg', [
      '-y', '-hide_banner',
      '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=24',
      '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      srcPath,
    ]);

    const probe = await probeVideoFile(srcPath);
    assert.equal(probe.valid, true);
    assert.equal(probe.hasAudio, false);

    const { plan } = validateAndSanitizeAutoEditPlan(
      {
        outputFormat: { aspectRatio: '9:16', targetPlatform: 'reels', resolution: '480p', fps: 24, codec: 'h264' },
        composition: { cropMode: 'blur_pad_fit', focusX: 0.5, focusY: 0.5, avoidFaceBoxes: [], foregroundCompositing: false, compositingNote: '' },
        renderSettings: { quality: 'draft', burnCaptions: false, watermark: false },
      },
      { assetId: 'a_silent', durationSec: probe.durationSec, width: probe.width, height: probe.height, fps: probe.fps, hasAudio: false, orientation: probe.orientation },
      []
    );

    const built = buildFfmpegRenderCommand({
      sourcePath: srcPath,
      outputPath: outPath,
      filterScriptPath: filterPath,
      assFilePath: null,
      bgmPath: null,
      plan,
      ffmpegMajorVersion: 4,
    });
    assert.equal(built.hasOutputAudio, false);
    fs.writeFileSync(filterPath, built.filterScript, 'utf8');
    await runMediaBinary('ffmpeg', built.args, { timeoutMs: 45_000 });

    const qr = await validateRenderedVideo({
      outputPath: outPath,
      expectedWidth: built.expectedWidth,
      expectedHeight: built.expectedHeight,
      expectedDurationSec: built.expectedDurationSec,
      expectedAudio: false,
    });
    assert.equal(qr.passed, true, `Silent render failed quality gate: ${qr.issues.join('; ')}`);
    assert.equal(qr.hasAudio, false);
  });

  it('rejects corrupted / garbage MP4 files during ffprobe check', async () => {
    const dir = makeTmpDir();
    const corruptPath = path.join(dir, 'corrupted.mp4');
    fs.writeFileSync(corruptPath, Buffer.from('THIS_IS_NOT_A_VALID_MP4_STREAM_12345'));
    const probe = await probeVideoFile(corruptPath);
    assert.equal(probe.valid, false);
    assert.ok(probe.error);
  });

  it('renders multi-cut video with xfade transitions & maintains A/V sync', async () => {
    const dir = makeTmpDir();
    const srcPath = path.join(dir, 'multi.mp4');
    const outPath = path.join(dir, 'multi_out.mp4');
    const filterPath = path.join(dir, 'filter_multi.txt');

    await runMediaBinary('ffmpeg', [
      '-y', '-hide_banner',
      '-f', 'lavfi', '-i', 'testsrc2=duration=8:size=640x360:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=8:sample_rate=48000',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
      srcPath,
    ]);

    const { plan } = validateAndSanitizeAutoEditPlan(
      {
        outputFormat: { aspectRatio: '16:9', targetPlatform: 'youtube', resolution: '480p', fps: 30, codec: 'h264' },
        cuts: [
          { id: 'c1', sourceStartSec: 0, sourceEndSec: 2.5, timelineStartSec: 0, durationSec: 2.5, speed: 1, transitionOut: 'fade', transitionDurationSec: 0.25, zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.5 }, keepAudio: true },
          { id: 'c2', sourceStartSec: 3.0, sourceEndSec: 5.5, timelineStartSec: 2.5, durationSec: 2.5, speed: 1, transitionOut: 'wipeleft', transitionDurationSec: 0.25, zoom: { enabled: true, startScale: 1, endScale: 1.1, focusX: 0.5, focusY: 0.5 }, keepAudio: true },
          { id: 'c3', sourceStartSec: 5.8, sourceEndSec: 7.9, timelineStartSec: 5.0, durationSec: 2.1, speed: 1, transitionOut: 'none', transitionDurationSec: 0, zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.5 }, keepAudio: true },
        ],
        renderSettings: { quality: 'draft', burnCaptions: false, watermark: false },
      },
      { assetId: 'a_multi', durationSec: 8, width: 640, height: 360, fps: 30, hasAudio: true, orientation: 'landscape' },
      []
    );

    const built = buildFfmpegRenderCommand({
      sourcePath: srcPath,
      outputPath: outPath,
      filterScriptPath: filterPath,
      assFilePath: null,
      bgmPath: null,
      plan,
      ffmpegMajorVersion: 4,
    });
    fs.writeFileSync(filterPath, built.filterScript, 'utf8');
    await runMediaBinary('ffmpeg', built.args, { timeoutMs: 60_000 });

    const qr = await validateRenderedVideo({
      outputPath: outPath,
      expectedWidth: built.expectedWidth,
      expectedHeight: built.expectedHeight,
      expectedDurationSec: built.expectedDurationSec,
      expectedAudio: true,
    });
    assert.equal(qr.passed, true, `Multi-cut render failed: ${qr.issues.join('; ')}`);
    assert.ok(qr.audioVideoSyncDeltaSec === null || qr.audioVideoSyncDeltaSec <= 0.75);
  });

  it('aborts an in-flight FFmpeg job cleanly via AbortController', async () => {
    const dir = makeTmpDir();
    const outPath = path.join(dir, 'aborted.mp4');
    const ffmpegBin = getResolvedBinaryPath('ffmpeg');
    assert.ok(ffmpegBin);
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(new Error('Cancelled in test')), 250);
    await assert.rejects(
      runMediaBinary(
        'ffmpeg',
        ['-y', '-f', 'lavfi', '-i', 'testsrc=duration=60:size=1280x720:rate=30', '-c:v', 'libx264', '-preset', 'medium', outPath],
        { timeoutMs: 15_000, signal: ctrl.signal }
      )
    );
  });
});
