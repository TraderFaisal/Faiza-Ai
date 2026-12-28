import fs from 'node:fs';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import PDFDocument from 'pdfkit';
import type {
  VoiceStudioCaptionStyle,
  VoiceStudioExportFormat,
  VoiceStudioPodcastTools,
  VoiceStudioProjectDetail,
  VoiceStudioSegment,
  VoiceStudioSpeaker,
  VoiceStudioTranslation,
  VoiceStudioWordTiming,
} from '../../types/voiceStudio.ts';

const NOTO_BENGALI_REGULAR = '/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf';
const NOTO_BENGALI_BOLD = '/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf';
const NOTO_SERIF_BENGALI_REGULAR = '/usr/share/fonts/truetype/noto/NotoSerifBengali-Regular.ttf';

export function formatTimestampSrt(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function formatTimestampVtt(seconds: number): string {
  return formatTimestampSrt(seconds).replace(',', '.');
}

export function formatTimestampReadable(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTimestampAss(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalCs = Math.round(safe * 100);
  const h = Math.floor(totalCs / 360_000);
  const m = Math.floor((totalCs % 360_000) / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function hexToAssColor(hex: string, opacity = 1): string {
  const clean = String(hex || '#FFFFFF').replace('#', '').trim();
  const r = clean.length === 6 ? clean.slice(0, 2) : 'FF';
  const g = clean.length === 6 ? clean.slice(2, 4) : 'FF';
  const b = clean.length === 6 ? clean.slice(4, 6) : 'FF';
  const alphaVal = Math.max(0, Math.min(255, Math.round((1 - Math.max(0, Math.min(1, opacity))) * 255)));
  const a = alphaVal.toString(16).padStart(2, '0').toUpperCase();
  return `&H${a}${b.toUpperCase()}${g.toUpperCase()}${r.toUpperCase()}`;
}

function speakerLookup(speakers: VoiceStudioSpeaker[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const sp of speakers) {
    map.set(sp.labelKey, sp.displayName);
  }
  return map;
}

function resolveSegmentsForExport(params: {
  segments: VoiceStudioSegment[];
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): Array<{
  speakerKey: string;
  startSec: number;
  endSec: number;
  text: string;
  words?: VoiceStudioWordTiming[] | null;
  confidence?: number | null;
  language?: string | null;
}> {
  if (params.translation) {
    return params.translation.segments.map((s) => ({
      speakerKey: s.speakerKey,
      startSec: s.startSec,
      endSec: s.endSec,
      text: s.text,
      words: null,
    }));
  }
  return params.segments.map((s) => ({
    speakerKey: s.speakerKey,
    startSec: s.startSec,
    endSec: s.endSec,
    text: params.useOriginal
      ? s.originalText
      : params.useCorrected && s.correctedText
        ? s.correctedText
        : s.text,
    words: s.words ?? null,
    confidence: s.confidence ?? null,
    language: s.language ?? null,
  }));
}

export function buildTxtExport(params: {
  title: string;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  includeTimestamps?: boolean;
  includeSpeakers?: boolean;
  useOriginal?: boolean;
  useCorrected?: boolean;
  translation?: VoiceStudioTranslation | null;
}): string {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  const lines: string[] = [];
  if (params.title) {
    lines.push(params.title);
    if (params.translation) {
      lines.push(`Translation: ${params.translation.targetLanguage} (${params.translation.translationStyle})`);
    } else if (params.useOriginal) {
      lines.push('Mode: Original Verbatim Transcript');
    } else if (params.useCorrected) {
      lines.push('Mode: AI-Corrected Transcript');
    }
    lines.push('—'.repeat(36));
    lines.push('');
  }

  for (const row of rows) {
    const spName = map.get(row.speakerKey) || row.speakerKey;
    const prefixParts: string[] = [];
    if (params.includeTimestamps) {
      prefixParts.push(`[${formatTimestampReadable(row.startSec)} - ${formatTimestampReadable(row.endSec)}]`);
    }
    if (params.includeSpeakers) {
      prefixParts.push(`${spName}:`);
    }
    const prefix = prefixParts.length > 0 ? `${prefixParts.join(' ')} ` : '';
    lines.push(`${prefix}${row.text.trim()}`);
  }

  return `\uFEFF${lines.join('\n')}`;
}

export function buildSrtExport(params: {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  includeSpeakers?: boolean;
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): string {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  const blocks = rows.map((row, idx) => {
    const start = formatTimestampSrt(row.startSec);
    const end = formatTimestampSrt(Math.max(row.startSec + 0.25, row.endSec));
    const spName = map.get(row.speakerKey) || row.speakerKey;
    const body = params.includeSpeakers ? `${spName}: ${row.text.trim()}` : row.text.trim();
    return `${idx + 1}\n${start} --> ${end}\n${body}`;
  });

  return `\uFEFF${blocks.join('\n\n')}\n`;
}

export function buildVttExport(params: {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  includeSpeakers?: boolean;
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): string {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  const blocks = rows.map((row, idx) => {
    const start = formatTimestampVtt(row.startSec);
    const end = formatTimestampVtt(Math.max(row.startSec + 0.25, row.endSec));
    const spName = map.get(row.speakerKey) || row.speakerKey;
    const body = params.includeSpeakers ? `<v ${spName}>${row.text.trim()}` : row.text.trim();
    return `${idx + 1}\n${start} --> ${end}\n${body}`;
  });

  return `WEBVTT\n\n${blocks.join('\n\n')}\n`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Protect against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvExport(params: {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): string {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  const header = ['index', 'start_sec', 'end_sec', 'timestamp', 'speaker', 'language', 'confidence', 'text'].join(',');
  const body = rows.map((row, idx) =>
    [
      idx + 1,
      row.startSec.toFixed(2),
      row.endSec.toFixed(2),
      `${formatTimestampReadable(row.startSec)} - ${formatTimestampReadable(row.endSec)}`,
      map.get(row.speakerKey) || row.speakerKey,
      row.language || '',
      typeof row.confidence === 'number' ? row.confidence : '',
      row.text.trim(),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${[header, ...body].join('\n')}\n`;
}

export function buildChaptersExport(params: {
  title: string;
  podcastTools: VoiceStudioPodcastTools;
  segments: VoiceStudioSegment[];
}): string {
  const chapters = params.podcastTools.chapters || [];
  const lines: string[] = [`${params.title} — Chapters`, '—'.repeat(32), ''];
  if (chapters.length > 0) {
    for (const ch of chapters) {
      lines.push(`${formatTimestampReadable(ch.startSec)} ${ch.title}`);
      if (ch.summary) lines.push(`  ${ch.summary}`);
    }
  } else {
    // Honest fallback using segment markers (not fabricated chapter labels)
    lines.push('00:00 Start');
    for (const seg of params.segments.filter((_, i) => i > 0 && i % 10 === 0)) {
      lines.push(`${formatTimestampReadable(seg.startSec)} ${seg.text.slice(0, 60).trim()}`);
    }
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

export function buildSummaryExport(params: {
  title: string;
  tools: VoiceStudioPodcastTools;
  detectedLanguage?: string | null;
}): string {
  const t = params.tools;
  const lines: string[] = [
    params.title,
    `FAIZA Voice Studio V2 — Podcast Intelligence Report (${params.detectedLanguage || 'Auto'})`,
    'Developed by Faisal Ahmed.',
    '='.repeat(48),
    '',
  ];
  if (t.summary) lines.push('SUMMARY', t.summary, '');
  if (t.detailedNotes) lines.push('DETAILED NOTES', t.detailedNotes, '');
  if (t.keyPoints?.length) lines.push('KEY TAKEAWAYS', ...t.keyPoints.map((k) => `- ${k}`), '');
  if (t.importantQuotes?.length) lines.push('IMPORTANT QUOTES', ...t.importantQuotes.map((q) => `"${q}"`), '');
  if (t.topics?.length) lines.push('TOPICS', t.topics.join(', '), '');
  if (t.chapters?.length) {
    lines.push(
      'CHAPTERS',
      ...t.chapters.map((c) => `${formatTimestampReadable(c.startSec)} ${c.title}${c.summary ? ` — ${c.summary}` : ''}`),
      ''
    );
  }
  if (t.speakerSummaries?.length) {
    lines.push('SPEAKER SUMMARIES', ...t.speakerSummaries.map((s) => `${s.speaker}: ${s.summary}`), '');
  }
  if (t.qna?.length) {
    lines.push('Q&A', ...t.qna.map((qa) => `Q: ${qa.question}\nA: ${qa.answer}`), '');
  }
  if (t.actionItems?.length) lines.push('ACTION ITEMS', ...t.actionItems.map((a) => `- ${a}`), '');
  if (t.educationalNotes?.length) lines.push('EDUCATIONAL NOTES', ...t.educationalNotes.map((e) => `- ${e}`), '');
  if (t.titles?.length) lines.push('TITLE SUGGESTIONS', ...t.titles.map((ti) => `- ${ti}`), '');
  if (t.youtubeDescription) lines.push('YOUTUBE DESCRIPTION', t.youtubeDescription, '');
  if (t.socialCaption) lines.push('SOCIAL CAPTION', t.socialCaption, '');
  if (t.keywords?.length) lines.push('KEYWORDS', t.keywords.join(', '), '');
  if (t.hashtags?.length) lines.push('HASHTAGS', t.hashtags.join(' '), '');
  return `\uFEFF${lines.join('\n')}\n`;
}

export function buildJsonExport(project: VoiceStudioProjectDetail, translation?: VoiceStudioTranslation | null): string {
  return JSON.stringify(
    {
      generator: 'FAIZA Voice Studio V2',
      attribution: 'Developed by Faisal Ahmed.',
      exportedAt: new Date().toISOString(),
      project: {
        id: project.id,
        title: project.title,
        sourceLanguage: project.sourceLanguage,
        detectedLanguage: project.detectedLanguage,
        providerUsed: project.sttProviderUsed,
        durationSec: project.media.durationSec,
        originalFilename: project.media.originalFilename,
      },
      speakers: project.speakers.map((sp) => ({
        key: sp.labelKey,
        name: sp.displayName,
      })),
      segments: project.segments.map((seg) => ({
        index: seg.segmentIndex,
        speakerKey: seg.speakerKey,
        startSec: seg.startSec,
        endSec: seg.endSec,
        text: seg.text,
        originalText: seg.originalText,
        correctedText: seg.correctedText || null,
        language: seg.language,
        confidence: seg.confidence,
        words: seg.words || null,
      })),
      translation: translation || null,
      highlights: project.highlights || [],
      podcastTools: project.podcastTools || {},
      audioProcessingReport: project.audioProcessingReport || null,
      usageStats: project.usageStats || null,
    },
    null,
    2
  );
}

export async function buildDocxExport(params: {
  title: string;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  detectedLanguage?: string | null;
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): Promise<Buffer> {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  const children: Paragraph[] = [
    new Paragraph({
      text: params.title || 'FAIZA Voice Studio Transcript',
      heading: HeadingLevel.HEADING_1,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated by FAIZA Voice Studio V2 · ${
            params.translation
              ? `Translation (${params.translation.targetLanguage} · ${params.translation.translationStyle})`
              : `Language: ${params.detectedLanguage || 'Auto'}`
          } · Developed by Faisal Ahmed.`,
          italics: true,
          color: '4B5563',
          size: 18,
          font: 'Noto Sans Bengali',
        }),
      ],
      spacing: { after: 280 },
    }),
  ];

  for (const row of rows) {
    const spName = map.get(row.speakerKey) || row.speakerKey;
    const stamp = `[${formatTimestampReadable(row.startSec)} - ${formatTimestampReadable(row.endSec)}] `;
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: stamp,
            bold: true,
            color: '15803D',
            size: 20,
            font: 'JetBrains Mono',
          }),
          new TextRun({
            text: `${spName}: `,
            bold: true,
            color: '111827',
            size: 22,
            font: 'Noto Sans Bengali',
          }),
          new TextRun({
            text: row.text.trim(),
            color: '1F2937',
            size: 22,
            font: 'Noto Sans Bengali',
          }),
        ],
        spacing: { after: 140 },
      })
    );
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export function hasBengaliSystemFont(): boolean {
  return fs.existsSync(NOTO_BENGALI_REGULAR);
}

export async function buildPdfExport(params: {
  title: string;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  detectedLanguage?: string | null;
  translation?: VoiceStudioTranslation | null;
  useOriginal?: boolean;
  useCorrected?: boolean;
}): Promise<Buffer> {
  const map = speakerLookup(params.speakers);
  const rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
    useOriginal: params.useOriginal,
    useCorrected: params.useCorrected,
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: params.title || 'FAIZA Voice Studio Transcript',
        Author: 'FAIZA Voice Studio V2',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const hasRegular = fs.existsSync(NOTO_BENGALI_REGULAR);
    const hasBold = fs.existsSync(NOTO_BENGALI_BOLD);

    if (hasRegular) doc.registerFont('FaizaBody', NOTO_BENGALI_REGULAR);
    if (hasBold) doc.registerFont('FaizaBold', NOTO_BENGALI_BOLD);

    const bodyFont = hasRegular ? 'FaizaBody' : 'Helvetica';
    const boldFont = hasBold ? 'FaizaBold' : hasRegular ? 'FaizaBody' : 'Helvetica-Bold';

    doc.font(boldFont).fontSize(18).fillColor('#0F172A').text(params.title || 'FAIZA Voice Studio Transcript');
    doc.moveDown(0.3);
    doc
      .font(bodyFont)
      .fontSize(9.5)
      .fillColor('#475569')
      .text(
        `FAIZA Voice Studio V2 · ${
          params.translation
            ? `Translated (${params.translation.targetLanguage} · ${params.translation.translationStyle})`
            : `Language: ${params.detectedLanguage || 'Auto'}`
        } · Developed by Faisal Ahmed.`
      );
    doc.moveDown(0.8);

    doc.strokeColor('#16A34A').lineWidth(1.5).moveTo(48, doc.y).lineTo(547, doc.y).stroke();
    doc.moveDown(0.8);

    for (const row of rows) {
      const spName = map.get(row.speakerKey) || row.speakerKey;
      const stamp = `${formatTimestampReadable(row.startSec)} – ${formatTimestampReadable(row.endSec)}`;
      doc
        .font(boldFont)
        .fontSize(9.5)
        .fillColor('#15803D')
        .text(`${stamp}   `, { continued: true })
        .fillColor('#0F172A')
        .text(`${spName}`);
      doc
        .font(bodyFont)
        .fontSize(11)
        .fillColor('#1E293B')
        .text(row.text.trim(), { lineGap: 4 });
      doc.moveDown(0.6);
    }

    doc.end();
  });
}

function escapeAssText(text: string): string {
  return String(text || '')
    .replace(/\\/g, '')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')')
    .replace(/\r?\n/g, '\\N');
}

function wrapSubtitleWords(text: string, maxWords: number, maxChars: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return text.trim();
  const wordLimit = Math.max(2, Math.min(12, maxWords || 6));
  const charLimit = Math.max(18, Math.min(80, maxChars || 42));
  const lines: string[] = [];
  let current: string[] = [];
  for (const w of words) {
    const candidate = [...current, w].join(' ');
    if (current.length > 0 && (current.length >= wordLimit || candidate.length > charLimit)) {
      lines.push(current.join(' '));
      current = [w];
    } else {
      current.push(w);
    }
  }
  if (current.length > 0) lines.push(current.join(' '));
  return lines.join('\\N');
}

/**
 * Generates an ASS subtitle file with safe-area margins, aspect-aware scaling,
 * optional clip offset trimming, and REAL karaoke \k tags ONLY when genuine word timings exist.
 */
export function buildAssSubtitleFile(params: {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  style: VoiceStudioCaptionStyle;
  translation?: VoiceStudioTranslation | null;
  playResX?: number;
  playResY?: number;
  clipStartSec?: number | null;
  clipEndSec?: number | null;
}): string {
  const resX = params.playResX && params.playResX > 100 ? params.playResX : 1280;
  const resY = params.playResY && params.playResY > 100 ? params.playResY : 720;
  const map = speakerLookup(params.speakers);
  const clipStart = typeof params.clipStartSec === 'number' ? Math.max(0, params.clipStartSec) : 0;
  const clipEnd = typeof params.clipEndSec === 'number' && params.clipEndSec > clipStart ? params.clipEndSec : null;

  let rows = resolveSegmentsForExport({
    segments: params.segments,
    translation: params.translation,
  });

  if (clipEnd !== null) {
    rows = rows
      .filter((r) => r.endSec > clipStart && r.startSec < clipEnd)
      .map((r) => ({
        ...r,
        startSec: Math.max(0, r.startSec - clipStart),
        endSec: Math.min(clipEnd - clipStart, r.endSec - clipStart),
        words: r.words
          ? r.words
              .filter((w) => w.endSec > clipStart && w.startSec < clipEnd)
              .map((w) => ({
                ...w,
                startSec: Math.max(0, w.startSec - clipStart),
                endSec: Math.min(clipEnd - clipStart, w.endSec - clipStart),
              }))
          : null,
      }));
  }

  const s = params.style;
  const requestedFont = String(s.fontFamily || 'Noto Sans Bengali');
  let assFont = 'Noto Sans Bengali';
  if (requestedFont.toLowerCase().includes('serif') && fs.existsSync(NOTO_SERIF_BENGALI_REGULAR)) {
    assFont = 'Noto Serif Bengali';
  }

  const fontSizeScaled = Math.max(18, Math.round((s.fontSize / 720) * Math.min(resX, resY) * 1.15));
  const primaryColor = hexToAssColor(s.highlightActiveWord ? s.highlightColor : s.textColor, 1);
  const secondaryColor = hexToAssColor(s.textColor, 1);
  const outlineColor = hexToAssColor(s.outlineColor, 1);
  const bgOpacity = Math.max(0, Math.min(1, s.backgroundOpacity ?? 0.72));
  const backColor = hexToAssColor(s.backgroundColor, bgOpacity);
  const borderStyle = bgOpacity > 0.05 ? 3 : 1;
  const alignment = s.position === 'top' ? 8 : s.position === 'center' ? 5 : 2;
  const safePct = Math.max(4, Math.min(20, s.safeAreaMarginPct ?? 9)) / 100;
  const marginV = s.position === 'center' ? 20 : Math.round(resY * safePct);
  const isBold = Number(s.fontWeight || '700') >= 600 ? -1 : 0;

  const header = `[Script Info]
Title: FAIZA Voice Studio V2 Captions
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: ${resX}
PlayResY: ${resY}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${assFont},${fontSizeScaled},${primaryColor},${secondaryColor},${outlineColor},${backColor},${isBold},0,0,0,100,100,0,0,${borderStyle},${Math.max(1, s.outlineWidth)},${s.shadow ? 1 : 0},${alignment},40,40,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = rows.map((row) => {
    const start = formatTimestampAss(row.startSec);
    const end = formatTimestampAss(Math.max(row.startSec + 0.25, row.endSec));
    const spName = map.get(row.speakerKey) || row.speakerKey;
    const prefix = s.showSpeakerLabel ? `${escapeAssText(spName)}: ` : '';

    // Apply real ASS karaoke \k tags ONLY when genuine engine word timings exist!
    let body: string;
    if (s.highlightActiveWord && row.words && row.words.length > 0) {
      const kTokens = row.words.map((w) => {
        const durCs = Math.max(5, Math.round((w.endSec - w.startSec) * 100));
        return `{\\k${durCs}}${escapeAssText(w.word)}`;
      });
      body = `${prefix}${kTokens.join(' ')}`;
    } else {
      const raw = `${prefix}${escapeAssText(row.text.trim())}`;
      body = wrapSubtitleWords(raw, s.maxWordsPerLine || 6, s.maxCharsPerLine || 42);
    }

    const fadeTag = s.animation === 'fade' ? '{\\fad(180,180)}' : '';
    return `Dialogue: 0,${start},${end},Default,,0,0,0,,${fadeTag}${body}`;
  });

  return `${header}${lines.join('\n')}\n`;
}

export function getExportMimeAndExt(format: VoiceStudioExportFormat): { mimeType: string; ext: string } {
  switch (format) {
    case 'srt':
      return { mimeType: 'application/x-subrip; charset=utf-8', ext: '.srt' };
    case 'vtt':
      return { mimeType: 'text/vtt; charset=utf-8', ext: '.vtt' };
    case 'docx':
      return {
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ext: '.docx',
      };
    case 'pdf':
      return { mimeType: 'application/pdf', ext: '.pdf' };
    case 'json':
      return { mimeType: 'application/json; charset=utf-8', ext: '.json' };
    case 'csv':
      return { mimeType: 'text/csv; charset=utf-8', ext: '.csv' };
    case 'mp4_burned':
    case 'mp4_soft':
      return { mimeType: 'video/mp4', ext: '.mp4' };
    case 'chapters_txt':
    case 'summary_txt':
    case 'txt':
    case 'txt_timestamps':
    case 'txt_speakers':
    case 'txt_translated':
    default:
      return { mimeType: 'text/plain; charset=utf-8', ext: '.txt' };
  }
}
