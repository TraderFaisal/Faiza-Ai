import type { AutoEditCaptionItem, AutoEditPlan, AutoEditTypographyOverlay } from '../../types/autoEditor.ts';

function hexToAssColor(hex: string, alphaHex = '00'): string {
  const clean = /^#[0-9a-f]{6}$/i.test(hex.trim()) ? hex.trim().slice(1) : 'FFFFFF';
  const r = clean.slice(0, 2).toUpperCase();
  const g = clean.slice(2, 4).toUpperCase();
  const b = clean.slice(4, 6).toUpperCase();
  return `&H${alphaHex.toUpperCase()}${b}${g}${r}&`;
}

export function formatAssTime(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalCs = Math.round(clamped * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function escapeAssText(raw: string): string {
  return String(raw || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

function wrapCaptionLines(text: string, maxCharsPerLine: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxCharsPerLine) return trimmed;
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxCharsPerLine && current) {
      lines.push(current);
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3).join('\n');
}

function buildCaptionTextPayload(
  item: AutoEditCaptionItem,
  highlightColorAss: string,
  primaryColorAss: string,
  useWordKaraoke: boolean,
  maxCharsPerLine: number
): string {
  const emphasisSet = new Set(
    (item.emphasisWords || []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );

  if (useWordKaraoke && Array.isArray(item.words) && item.words.length > 0) {
    const parts: string[] = [];
    for (let i = 0; i < item.words.length; i += 1) {
      const w = item.words[i];
      const durCs = Math.max(5, Math.round((w.endSec - w.startSec) * 100));
      const cleanWord = escapeAssText(w.word);
      const isEmph = emphasisSet.has(w.word.trim().toLowerCase().replace(/[.,!?;:।]+$/g, ''));
      if (isEmph) {
        parts.push(`{\\kf${durCs}\\1c${highlightColorAss}\\b1}${cleanWord}{\\1c${primaryColorAss}\\b0}`);
      } else {
        parts.push(`{\\kf${durCs}}${cleanWord}`);
      }
      if (i > 0 && i % 5 === 0) parts.push('\\N');
    }
    return parts.join(' ');
  }

  const wrapped = wrapCaptionLines(item.text, maxCharsPerLine);
  const escaped = escapeAssText(wrapped);
  if (emphasisSet.size === 0) return escaped;

  return escaped
    .split(/(\s+|\\N)/)
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok) || tok === '\\N') return tok;
      const bare = tok.toLowerCase().replace(/[.,!?;:।"'()[\]{}]+/g, '');
      if (bare && emphasisSet.has(bare)) {
        return `{\\1c${highlightColorAss}\\b1}${tok}{\\1c${primaryColorAss}\\b0}`;
      }
      return tok;
    })
    .join('');
}

function resolveAlignment(position: 'top' | 'bottom' | 'upper_center' | 'center'): number {
  if (position === 'top') return 8;
  if (position === 'upper_center' || position === 'center') return 5;
  return 2;
}

function resolveMarginV(
  position: 'top' | 'bottom' | 'upper_center' | 'center',
  marginYPercent: number,
  outHeight: number
): number {
  const safePct = Math.max(4, Math.min(45, marginYPercent));
  if (position === 'top') return Math.round((safePct / 100) * outHeight);
  if (position === 'bottom') return Math.round(((100 - safePct) / 100) * outHeight);
  return 0;
}

function buildOverlayAssLine(
  ov: AutoEditTypographyOverlay,
  outWidth: number,
  outHeight: number
): string {
  const start = formatAssTime(ov.startSec);
  const end = formatAssTime(Math.max(ov.startSec + 0.25, ov.endSec));
  const xPx = Math.round((Math.max(8, Math.min(92, ov.xPercent)) / 100) * outWidth);
  const yPx = Math.round((Math.max(8, Math.min(90, ov.yPercent)) / 100) * outHeight);
  const accentAss = hexToAssColor(ov.accentColor || '#67DFFF', '00');
  const shadowAss = hexToAssColor('#000000', '70');

  let styleName = 'OverlayBadge';
  let animTag = '\\fad(180,220)';
  if (ov.style === 'title_3d') {
    styleName = 'OverlayTitle3D';
    animTag = '\\fad(200,260)\\t(0,220,\\fscx106\\fscy106)\\t(220,420,\\fscx100\\fscy100)';
  } else if (ov.style === 'lower_third') {
    styleName = 'OverlayLowerThird';
    animTag = `\\fad(180,220)\\move(${Math.max(40, xPx - 60)},${yPx},${xPx},${yPx},0,240)`;
  } else if (ov.style === 'outro_cta') {
    styleName = 'OverlayCta';
    animTag = '\\fad(250,300)';
  }

  const posTag = ov.style === 'lower_third' ? '' : `\\pos(${xPx},${yPx})`;
  const safeMain = escapeAssText(ov.text);
  const safeSub = ov.subtext ? `\\N{\\fs${Math.round(outHeight * 0.024)}\\1c&H00E2E8F0&}${escapeAssText(ov.subtext)}` : '';
  const colorPrefix = ov.style === 'title_3d' ? `\\1c${accentAss}\\4c${shadowAss}\\xshad4\\yshad5` : `\\1c&H00FFFFFF&\\3c${accentAss}`;
  return `Dialogue: 2,${start},${end},${styleName},,0,0,0,,{\\an5${posTag}${animTag}${colorPrefix}}${safeMain}${safeSub}`;
}

export function buildAssSubtitleDocument(params: {
  plan: AutoEditPlan;
  outputWidth: number;
  outputHeight: number;
  hasBengaliFont: boolean;
  includeCaptions: boolean;
  includeTypography: boolean;
  outputDurationSec: number;
}): { assContent: string; captionLinesCount: number; overlayLinesCount: number } {
  const { plan, outputWidth, outputHeight, hasBengaliFont, includeCaptions, includeTypography, outputDurationSec } = params;
  const fontFamily = hasBengaliFont
    ? (plan.captions.fontFamily || 'Noto Sans Bengali').replace(/[,]/g, ' ').trim()
    : 'DejaVu Sans';

  const baseCaptionSize = Math.max(
    24,
    Math.min(72, Math.round((plan.captions.fontSize || 42) * (outputHeight / 1280)))
  );
  const title3DSize = Math.max(32, Math.min(86, Math.round(outputHeight * 0.052)));
  const badgeSize = Math.max(24, Math.min(60, Math.round(outputHeight * 0.036)));
  const lowerSize = Math.max(22, Math.min(54, Math.round(outputHeight * 0.032)));
  const ctaSize = Math.max(26, Math.min(64, Math.round(outputHeight * 0.04)));

  const primaryAss = hexToAssColor(plan.captions.primaryColor || '#FFFFFF', '00');
  const highlightAss = hexToAssColor(plan.captions.highlightColor || '#67DFFF', '00');
  const outlineAss = hexToAssColor(plan.captions.outlineColor || '#090D16', '20');
  const backAss = hexToAssColor('#000000', '88');
  const marginLR = Math.round(outputWidth * 0.07);
  const maxCharsPerLine = outputWidth < outputHeight ? 24 : 42;

  const lines: string[] = [
    '[Script Info]',
    'Title: FAIZA Auto Editor 2.0 Subtitles',
    'ScriptType: v4.00+',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    `PlayResX: ${outputWidth}`,
    `PlayResY: ${outputHeight}`,
    'YCbCr Matrix: TV.709',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Caption,${fontFamily},${baseCaptionSize},${primaryAss},${highlightAss},${outlineAss},${backAss},-1,0,0,0,100,100,0,0,1,3.5,1.5,2,${marginLR},${marginLR},${Math.round(outputHeight * 0.14)},1`,
    `Style: OverlayTitle3D,${fontFamily},${title3DSize},${highlightAss},${primaryAss},${outlineAss},${backAss},-1,0,0,0,100,100,1,0,1,4.5,5,5,${marginLR},${marginLR},24,1`,
    `Style: OverlayBadge,${fontFamily},${badgeSize},${primaryAss},${highlightAss},${outlineAss},${backAss},-1,0,0,0,100,100,0,0,3,8,0,5,${marginLR},${marginLR},24,1`,
    `Style: OverlayLowerThird,${fontFamily},${lowerSize},${primaryAss},${highlightAss},${outlineAss},${backAss},-1,0,0,0,100,100,0,0,3,7,0,5,${marginLR},${marginLR},24,1`,
    `Style: OverlayCta,${fontFamily},${ctaSize},${primaryAss},${highlightAss},${highlightAss},${backAss},-1,0,0,0,100,100,0.5,0,3,10,0,5,${marginLR},${marginLR},24,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  let captionLinesCount = 0;
  let overlayLinesCount = 0;

  if (includeCaptions && plan.captions.enabled) {
    for (const item of plan.captions.items) {
      if (!item.text || !item.text.trim()) continue;
      if (item.startSec >= outputDurationSec) continue;
      const start = formatAssTime(item.startSec);
      const end = formatAssTime(Math.min(outputDurationSec, Math.max(item.startSec + 0.25, item.endSec)));
      const an = resolveAlignment(item.position);
      const marginV = resolveMarginV(item.position, item.marginYPercent, outputHeight);
      const payload = buildCaptionTextPayload(
        item,
        highlightAss,
        primaryAss,
        Boolean(plan.captions.useWordKaraoke),
        maxCharsPerLine
      );
      const accentFade = item.is3DAccent
        ? '\\fad(100,120)\\t(0,120,\\fscx104\\fscy104)\\t(120,240,\\fscx100\\fscy100)'
        : '\\fad(80,80)';
      lines.push(`Dialogue: 1,${start},${end},Caption,,${marginLR},${marginLR},${marginV},,{\\an${an}${accentFade}}${payload}`);
      captionLinesCount += 1;
    }
  }

  if (includeTypography) {
    for (const ov of plan.typography) {
      if (!ov.text || !ov.text.trim()) continue;
      if (ov.startSec >= outputDurationSec) continue;
      lines.push(buildOverlayAssLine(ov, outputWidth, outputHeight));
      overlayLinesCount += 1;
    }

    if (plan.ending.style === 'freeze_cta' && plan.ending.ctaText.trim() && outputDurationSec > 2.2) {
      const ctaStart = Math.max(0.5, outputDurationSec - Math.min(2.6, Math.max(1.2, plan.ending.durationSec || 2.0)));
      lines.push(
        buildOverlayAssLine(
          {
            id: 'ending_cta',
            text: plan.ending.ctaText.trim().slice(0, 48),
            style: 'outro_cta',
            startSec: ctaStart,
            endSec: outputDurationSec,
            position: 'bottom',
            xPercent: 50,
            yPercent: 78,
            accentColor: plan.captions.highlightColor || '#67DFFF',
            animation: 'fade',
          },
          outputWidth,
          outputHeight
        )
      );
      overlayLinesCount += 1;
    }
  }

  return {
    assContent: `${lines.join('\n')}\n`,
    captionLinesCount,
    overlayLinesCount,
  };
}
