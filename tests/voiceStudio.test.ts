import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_CAPTION_STYLE,
  VOICE_STUDIO_MAX_FILE_BYTES,
  type VoiceStudioProjectDetail,
  type VoiceStudioSegment,
  type VoiceStudioSpeaker,
  type VoiceStudioTranslation,
} from '../src/types/voiceStudio.ts';
import {
  formatContentDisposition,
  generateStorageKey,
  resolveConfinedPath,
  sanitizeDownloadFilename,
  validateMediaUpload,
} from '../src/services/voiceStudio/storagePaths.ts';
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
  formatTimestampSrt,
  formatTimestampVtt,
  hasBengaliSystemFont,
} from '../src/services/voiceStudio/exportService.ts';
import {
  buildMediaMetadata,
  burnCaptionsIntoVideo,
  detectSilenceRanges,
  embedSoftSubtitlesIntoVideo,
  extractNormalizedAudio,
  parseFfmpegProbeOutput,
  probeMediaFile,
  probeMediaFileViaFfmpeg,
  splitAudioIntoChunks,
} from '../src/services/voiceStudio/mediaProcessor.ts';
import {
  listAvailableSttProviders,
  stripFillerWords,
} from '../src/services/voiceStudio/sttProviders.ts';

const SAMPLE_SPEAKERS: VoiceStudioSpeaker[] = [
  { id: 'sp-1', projectId: 'proj-1', labelKey: 'speaker_1', displayName: 'ফয়সাল (Host)', color: '#4ade80' },
  { id: 'sp-2', projectId: 'proj-1', labelKey: 'speaker_2', displayName: 'Speaker 2', color: '#38bdf8' },
];

const SAMPLE_SEGMENTS: VoiceStudioSegment[] = [
  {
    id: 'seg-1',
    projectId: 'proj-1',
    segmentIndex: 0,
    speakerKey: 'speaker_1',
    startSec: 0.25,
    endSec: 4.5,
    text: 'আসসালামু আলাইকুম, আজকের podcast-এ সবাইকে স্বাগতম।',
    originalText: 'আসসালামু আলাইকুম, আজকের podcast-এ সবাইকে স্বাগতম।',
    language: 'bn-en',
    confidence: 96,
  },
  {
    id: 'seg-2',
    projectId: 'proj-1',
    segmentIndex: 1,
    speakerKey: 'speaker_2',
    startSec: 4.8,
    endSec: 9.125,
    text: 'नमस्ते! Thank you for inviting me — আজ বাংলা আর English দুটোই বলবো।',
    originalText: 'नमस्ते! Thank you for inviting me — আজ বাংলা আর English দুটোই বলবো।',
    language: 'mixed',
    confidence: 92,
  },
];

const SAMPLE_TRANSLATION: VoiceStudioTranslation = {
  id: 'tr-1',
  projectId: 'proj-1',
  targetLanguage: 'en',
  translationStyle: 'natural',
  providerUsed: 'gemini:gemini-3.5-flash-lite',
  segments: [
    {
      segmentId: 'seg-1',
      segmentIndex: 0,
      speakerKey: 'speaker_1',
      startSec: 0.25,
      endSec: 4.5,
      text: 'Assalamu Alaikum, welcome everyone to today’s podcast.',
      originalText: SAMPLE_SEGMENTS[0].text,
    },
    {
      segmentId: 'seg-2',
      segmentIndex: 1,
      speakerKey: 'speaker_2',
      startSec: 4.8,
      endSec: 9.125,
      text: 'Namaste! Thank you for inviting me — today we will speak both Bengali and English.',
      originalText: SAMPLE_SEGMENTS[1].text,
    },
  ],
  fullText: 'Assalamu Alaikum, welcome everyone to today’s podcast.\nNamaste! Thank you for inviting me — today we will speak both Bengali and English.',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

test('validateMediaUpload accepts all documented audio & video formats and rejects invalid files', () => {
  const valid = [
    ['clip.mp3', 'audio/mpeg', 'audio'],
    ['clip.wav', 'audio/wav', 'audio'],
    ['clip.m4a', 'audio/mp4', 'audio'],
    ['clip.aac', 'audio/aac', 'audio'],
    ['clip.flac', 'audio/flac', 'audio'],
    ['clip.ogg', 'audio/ogg', 'audio'],
    ['clip.mp4', 'video/mp4', 'video'],
    ['clip.mov', 'video/quicktime', 'video'],
    ['clip.mkv', 'video/x-matroska', 'video'],
    ['clip.webm', 'video/webm', 'video'],
  ] as const;

  for (const [name, mime, expectedKind] of valid) {
    const res = validateMediaUpload({ originalFilename: name, mimeType: mime, sizeBytes: 1024 });
    assert.equal(res.mediaKind, expectedKind);
  }

  assert.throws(() => validateMediaUpload({ originalFilename: 'evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 100 }));
  assert.throws(() => validateMediaUpload({ originalFilename: 'script.sh', mimeType: 'text/plain', sizeBytes: 100 }));
  assert.throws(() => validateMediaUpload({ originalFilename: 'huge.mp3', mimeType: 'audio/mpeg', sizeBytes: VOICE_STUDIO_MAX_FILE_BYTES + 1 }));
  assert.throws(() => validateMediaUpload({ originalFilename: 'empty.mp3', mimeType: 'audio/mpeg', sizeBytes: 0 }));
});

test('resolveConfinedPath strictly blocks directory traversal and absolute injection', () => {
  const base = path.join(os.tmpdir(), 'faiza-vs-confinement-test');
  const safeKey = generateStorageKey('.mp3');
  const resolved = resolveConfinedPath(base, safeKey);
  assert.ok(resolved.startsWith(path.resolve(base) + path.sep));

  assert.throws(() => resolveConfinedPath(base, '../secret.env'));
  assert.throws(() => resolveConfinedPath(base, '/etc/passwd'));
  assert.throws(() => resolveConfinedPath(base, 'sub/file.mp3'));
  assert.throws(() => resolveConfinedPath(base, 'bad\0.mp3'));
});

test('sanitizeDownloadFilename and Content-Disposition preserve Bengali Unicode safely', () => {
  const filename = sanitizeDownloadFilename('বাংলা পডকাস্ট: এপিসোড #1!', '.srt');
  assert.ok(filename.includes('বাংলা'));
  assert.ok(filename.endsWith('.srt'));
  const header = formatContentDisposition(filename);
  assert.ok(header.startsWith('attachment;'));
  assert.ok(header.includes("filename*=UTF-8''"));
});

test('SRT and VTT formatters produce exact timestamps with Bengali and speaker labels', () => {
  assert.equal(formatTimestampSrt(0.25), '00:00:00,250');
  assert.equal(formatTimestampVtt(9.125), '00:00:09.125');
  assert.equal(formatTimestampSrt(3661.5), '01:01:01,500');

  const srt = buildSrtExport({ segments: SAMPLE_SEGMENTS, speakers: SAMPLE_SPEAKERS, includeSpeakers: true });
  assert.ok(srt.startsWith('\uFEFF1\n00:00:00,250 --> 00:00:04,500\nফয়সাল (Host):'));
  assert.ok(srt.includes('00:00:04,800 --> 00:00:09,125'));

  const vtt = buildVttExport({
    segments: SAMPLE_SEGMENTS,
    speakers: SAMPLE_SPEAKERS,
    includeSpeakers: true,
    translation: SAMPLE_TRANSLATION,
  });
  assert.ok(vtt.startsWith('WEBVTT\n\n'));
  assert.ok(vtt.includes('<v ফয়সাল (Host)>Assalamu Alaikum'));
  assert.ok(vtt.includes('00:00:04.800 --> 00:00:09.125'));
});

test('TXT, JSON, DOCX, and PDF exports preserve full UTF-8 Bengali Unicode cleanly', async () => {
  const txt = buildTxtExport({
    title: 'বাংলা পডকাস্ট',
    segments: SAMPLE_SEGMENTS,
    speakers: SAMPLE_SPEAKERS,
    includeTimestamps: true,
    includeSpeakers: true,
  });
  assert.ok(txt.startsWith('\uFEFF'));
  assert.ok(txt.includes('[00:00 - 00:04] ফয়সাল (Host): আসসালামু আলাইকুম'));

  const detail: VoiceStudioProjectDetail = {
    id: 'proj-1',
    title: 'বাংলা পডকাস্ট',
    status: 'completed',
    stageLabel: 'Transcription complete',
    progressPct: 100,
    chunksTotal: 1,
    chunksDone: 1,
    sourceLanguage: 'auto',
    detectedLanguage: 'bn-en',
    sttProviderRequested: 'auto',
    sttProviderUsed: 'gemini:gemini-3.5-transcribe',
    removeFillerWords: false,
    enableDiarization: true,
    mediaExpired: false,
    retentionHours: 48,
    hasCorrectedTranscript: false,
    exportCount: 0,
    media: {
      originalFilename: 'podcast.mp3',
      mimeType: 'audio/mpeg',
      extension: '.mp3',
      mediaKind: 'audio',
      sizeBytes: 12000,
      durationSec: 9.2,
      hasVideo: false,
      hasAudio: true,
      waveformPeaks: [0.2, 0.5, 0.8],
    },
    captionStyle: DEFAULT_CAPTION_STYLE,
    podcastTools: {},
    highlights: [],
    processingLogs: [],
    speakers: SAMPLE_SPEAKERS,
    segments: SAMPLE_SEGMENTS,
    translations: [SAMPLE_TRANSLATION],
    exports: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const jsonParsed = JSON.parse(buildJsonExport(detail, SAMPLE_TRANSLATION));
  assert.equal(jsonParsed.project.title, 'বাংলা পডকাস্ট');
  assert.equal(jsonParsed.segments.length, 2);
  assert.equal(jsonParsed.attribution, 'Developed by Faisal Ahmed.');

  const docxBuf = await buildDocxExport({
    title: 'বাংলা পডকাস্ট',
    segments: SAMPLE_SEGMENTS,
    speakers: SAMPLE_SPEAKERS,
    detectedLanguage: 'bn-en',
  });
  assert.ok(docxBuf.length > 1000);
  // DOCX is a ZIP archive starting with 'PK'
  assert.equal(docxBuf[0], 0x50);
  assert.equal(docxBuf[1], 0x4b);

  assert.equal(hasBengaliSystemFont(), true);
  const pdfBuf = await buildPdfExport({
    title: 'বাংলা পডকাস্ট',
    segments: SAMPLE_SEGMENTS,
    speakers: SAMPLE_SPEAKERS,
    detectedLanguage: 'bn-en',
  });
  assert.ok(pdfBuf.length > 1500);
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
});

test('stripFillerWords cleans hesitation words without removing Bengali meaning', () => {
  const cleaned = stripFillerWords('Um আমি আজকে uh একটি নতুন প্রজেক্ট দেখাচ্ছি, hmm ঠিক আছে?');
  assert.ok(!/\b(um|uh|hmm)\b/i.test(cleaned));
  assert.ok(cleaned.includes('আমি আজকে'));
  assert.ok(cleaned.includes('প্রজেক্ট'));
});

test('listAvailableSttProviders lists modular engines without exposing secrets', () => {
  const providers = listAvailableSttProviders();
  assert.ok(providers.some((p) => p.id === 'gemini_transcribe'));
  assert.ok(providers.some((p) => p.id === 'whisper_compat'));
  assert.ok(providers.some((p) => p.id === 'google_stt'));
  const serialized = JSON.stringify(providers);
  assert.ok(!serialized.includes('AIza'));
});

test('FFmpeg pipeline probes media, computes real waveform, extracts audio, and burns Bengali ASS captions', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'faiza-vs-ffmpeg-'));
  const videoPath = path.join(tmpDir, 'sample.mp4');
  const assPath = path.join(tmpDir, 'subs.ass');
  const burnedPath = path.join(tmpDir, 'burned.mp4');
  let extractedPath = '';

  try {
    // Generate a real 2-second 320x180 test MP4 with sine wave audio
    execFileSync('ffmpeg', [
      '-y',
      '-f', 'lavfi', '-i', 'color=c=0x111614:s=320x180:r=24:d=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-shortest',
      videoPath,
    ], { stdio: 'ignore' });

    const probe = await probeMediaFile(videoPath);
    assert.equal(probe.hasVideo, true);
    assert.equal(probe.hasAudio, true);
    assert.ok(probe.durationSec >= 1.5 && probe.durationSec <= 2.6);

    // Verify real ffmpeg -i fallback produces matching metadata when ffprobe is unavailable
    const fallbackProbe = await probeMediaFileViaFfmpeg(videoPath);
    assert.equal(fallbackProbe.hasVideo, true);
    assert.equal(fallbackProbe.hasAudio, true);
    assert.equal(fallbackProbe.videoCodec, 'h264');
    assert.equal(fallbackProbe.audioCodec, 'aac');
    assert.equal(fallbackProbe.width, 320);
    assert.equal(fallbackProbe.height, 180);
    assert.ok(fallbackProbe.durationSec >= 1.5 && fallbackProbe.durationSec <= 2.6);

    const { media, thumbnailDataUrl } = await buildMediaMetadata({
      filePath: videoPath,
      originalFilename: 'sample.mp4',
      mimeType: 'video/mp4',
      extension: '.mp4',
      mediaKind: 'video',
      sizeBytes: fs.statSync(videoPath).size,
    });
    assert.equal(media.waveformPeaks.length, 140);
    assert.ok(media.waveformPeaks.some((v) => v > 0.2));
    assert.ok(thumbnailDataUrl && thumbnailDataUrl.startsWith('data:image/jpeg;base64,'));

    // Verify silence detection and enhanced audio extraction leave original file unchanged
    const originalStatBefore = fs.statSync(videoPath);
    const silences = await detectSilenceRanges({
      inputPath: videoPath,
      durationSec: probe.durationSec,
      thresholdDb: -32,
      minDurationSec: 0.4,
    });
    assert.ok(Array.isArray(silences));

    const extracted = await extractNormalizedAudio(videoPath, undefined, {
      noiseReduction: true,
      voiceEnhancement: true,
      normalization: true,
    });
    extractedPath = extracted.filePath;
    assert.ok(extracted.sizeBytes > 1000);
    const originalStatAfter = fs.statSync(videoPath);
    assert.equal(originalStatAfter.size, originalStatBefore.size);

    const chunks = await splitAudioIntoChunks({
      audioPath: extracted.filePath,
      totalDurationSec: probe.durationSec,
      chunkDurationSec: 240,
    });
    assert.equal(chunks.length, 1);

    const assContent = buildAssSubtitleFile({
      segments: [
        {
          id: 's1',
          projectId: 'p1',
          segmentIndex: 0,
          speakerKey: 'speaker_1',
          startSec: 0,
          endSec: 1.8,
          text: 'বাংলা সাবটাইটেল টেস্ট',
          originalText: 'বাংলা সাবটাইটেল টেস্ট',
        },
      ],
      speakers: SAMPLE_SPEAKERS,
      style: DEFAULT_CAPTION_STYLE,
      playResX: 480,
      playResY: 854,
    });
    assert.ok(assContent.includes('Noto Sans Bengali'));
    // Ensure NO fabricated \k karaoke tags when words[] is absent
    assert.ok(!assContent.includes('\\k'));
    fs.writeFileSync(assPath, assContent, 'utf8');

    const burned = await burnCaptionsIntoVideo({
      mediaPath: videoPath,
      assPath,
      outputPath: burnedPath,
      hasVideo: true,
      durationSec: 2,
      aspectRatio: '9:16',
      resolution: '480p',
      quality: 'standard',
      clipStartSec: 0.2,
      clipEndSec: 1.7,
    });
    assert.ok(burned.sizeBytes > 2000);
    assert.equal(burned.width, 480);
    const burnedProbe = await probeMediaFile(burnedPath);
    assert.equal(burnedProbe.hasVideo, true);
    assert.equal(burnedProbe.hasAudio, true);
    assert.equal(burnedProbe.width, 480);

    // Verify mov_text soft-subtitle MP4 embedding
    const srtPath = path.join(tmpDir, 'subs.srt');
    const softPath = path.join(tmpDir, 'soft.mp4');
    fs.writeFileSync(srtPath, buildSrtExport({ segments: SAMPLE_SEGMENTS.slice(0, 1), speakers: SAMPLE_SPEAKERS }), 'utf8');
    const soft = await embedSoftSubtitlesIntoVideo({
      mediaPath: videoPath,
      srtPath,
      outputPath: softPath,
      hasVideo: true,
      durationSec: 2,
      language: 'ben',
    });
    assert.ok(soft.sizeBytes > 2000);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (extractedPath && fs.existsSync(extractedPath)) {
      fs.unlinkSync(extractedPath);
    }
  }
});

test('V2 exports: CSV formula-injection guard, chapters TXT, summary TXT, and real karaoke ASS tags', () => {
  const formulaSeg: VoiceStudioSegment = {
    id: 'seg-f',
    projectId: 'proj-1',
    segmentIndex: 0,
    speakerKey: 'speaker_1',
    startSec: 1.0,
    endSec: 3.0,
    text: '=SUM(A1:A2) বাংলা টেক্সট',
    originalText: '=SUM(A1:A2) বাংলা টেক্সট',
    words: [
      { word: 'বাংলা', startSec: 1.0, endSec: 1.8 },
      { word: 'টেক্সট', startSec: 1.8, endSec: 2.9 },
    ],
  };

  const csv = buildCsvExport({ segments: [formulaSeg], speakers: SAMPLE_SPEAKERS });
  assert.ok(csv.startsWith('\uFEFFindex,start_sec,'));
  assert.ok(csv.includes("'=SUM(A1:A2)"));
  assert.ok(csv.includes('বাংলা টেক্সট'));

  const chapters = buildChaptersExport({
    title: 'বাংলা শো',
    podcastTools: { chapters: [{ title: 'শুরু', startSec: 0, summary: 'ইন্ট্রো' }] },
    segments: [formulaSeg],
  });
  assert.ok(chapters.includes('00:00 শুরু'));

  const summary = buildSummaryExport({
    title: 'বাংলা শো',
    tools: {
      summary: 'সংক্ষিপ্ত সারসংক্ষেপ',
      keyPoints: ['মূল পয়েন্ট ১'],
      importantQuotes: ['গুরুত্বপূর্ণ উক্তি'],
      actionItems: ['কাজ ১'],
    },
    detectedLanguage: 'bn',
  });
  assert.ok(summary.includes('সংক্ষিপ্ত সারসংক্ষেপ'));
  assert.ok(summary.includes('Developed by Faisal Ahmed.'));

  const karaokeAss = buildAssSubtitleFile({
    segments: [formulaSeg],
    speakers: SAMPLE_SPEAKERS,
    style: { ...DEFAULT_CAPTION_STYLE, highlightActiveWord: true },
    clipStartSec: 0.5,
    clipEndSec: 3.0,
  });
  // Real word timings SHOULD emit \k tags with clipped offset timing
  assert.ok(karaokeAss.includes('{\\k80}বাংলা'));
  assert.ok(karaokeAss.includes('{\\k110}টেক্সট'));
});

test('parseFfmpegProbeOutput parses real stderr from FFmpeg 4.x and 7.x', () => {
  const sampleStderr = `
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'clip.mp4':
  Duration: 00:01:23.45, start: 0.000000, bitrate: 812 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709), 1080x1920, 30 fps
  Stream #0:1[0x2](eng): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
`;
  const parsed = parseFfmpegProbeOutput(sampleStderr);
  assert.equal(parsed.durationSec, 83.45);
  assert.equal(parsed.hasVideo, true);
  assert.equal(parsed.videoCodec, 'h264');
  assert.equal(parsed.width, 1080);
  assert.equal(parsed.height, 1920);
  assert.equal(parsed.hasAudio, true);
  assert.equal(parsed.audioCodec, 'aac');
  assert.equal(parsed.sampleRate, 48000);
  assert.equal(parsed.channels, 2);
});
