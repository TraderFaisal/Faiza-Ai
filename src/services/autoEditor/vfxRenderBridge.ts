import fs from 'node:fs';
import path from 'node:path';
import type { AutoEditPlan, NormalizedBox } from '../../types/autoEditor.ts';
import type { AutoEditVfxPlan, TypographyLayerConfig } from '../../types/vfxEngine.ts';
import { runMediaBinary } from '../media/ffmpegBinaries.ts';
import { buildFfmpegColorGradeChain } from '../vfxEngine/colorGrading.ts';
import { getMotionTemplateById } from '../vfxEngine/motionLibrary.ts';
import { buildSynchronizedSfxEvents, generateSfxSamples } from '../vfxEngine/sfxSync.ts';
import {
  computeSubjectForegroundMask,
  maskToGrayscaleRgba,
} from '../vfxEngine/subjectCompositor.ts';
import { buildSvg25DTypographyMarkup, escapeXml } from '../vfxEngine/typographyStyles.ts';

export interface PreparedVfxOverlayInput {
  pngPath: string;
  startSec: number;
  endSec: number;
  depthLayer: 'behind_subject' | 'front_overlay';
  fadeInSec: number;
  fadeOutSec: number;
  label: string;
}

export interface PreparedVfxArtifacts {
  overlays: PreparedVfxOverlayInput[];
  sfxWavPath: string | null;
  subjectMaskPngPath: string | null;
  extraColorFilter: string | null;
  warnings: string[];
}

function buildIslamicGeometricSvg(width: number, height: number, color: string, opacity: number): string {
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.34);
  const r = Math.round(Math.min(width, height) * 0.24);
  const lines: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const x1 = cx + Math.cos(angle) * r;
    const y1 = cy + Math.sin(angle) * r;
    const x2 = cx + Math.cos(angle + Math.PI * 0.75) * r;
    const y2 = cy + Math.sin(angle + Math.PI * 0.75) * r;
    lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="2.2" />`);
  }
  return `<g opacity="${opacity.toFixed(2)}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="1.8" stroke-dasharray="10 6" /><circle cx="${cx}" cy="${cy}" r="${(r * 0.72).toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.4" />${lines.join('')}</g>`;
}

function buildHudRadarSvg(width: number, height: number, color: string, opacity: number): string {
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.34);
  const r = Math.round(Math.min(width, height) * 0.22);
  return [
    `<g opacity="${opacity.toFixed(2)}">`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="28 14 8 10" />`,
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.78).toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.2" opacity="0.65" />`,
    `<line x1="${cx - r - 24}" y1="${cy}" x2="${cx - r + 14}" y2="${cy}" stroke="${color}" stroke-width="2" />`,
    `<line x1="${cx + r - 14}" y1="${cy}" x2="${cx + r + 24}" y2="${cy}" stroke="${color}" stroke-width="2" />`,
    `</g>`,
  ].join('');
}

function buildProductCardSvg(vfx: AutoEditVfxPlan, width: number, height: number): string {
  const p = vfx.productAnimation;
  if (!p.enabled) return '';
  const cardW = Math.round(Math.min(width * 0.44, 340));
  const cardH = Math.round(cardW * 0.46);
  const cx = Math.round(Math.max(0.18, Math.min(0.82, p.posX)) * width);
  const cy = Math.round(Math.max(0.22, Math.min(0.84, p.posY)) * height);
  const x = Math.round(cx - cardW / 2);
  const y = Math.round(cy - cardH / 2);
  return [
    `<g>`,
    `<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="16" fill="#0B1120" fill-opacity="0.86" stroke="${escapeXml(p.accentColor)}" stroke-width="2.5" />`,
    `<text x="${x + 20}" y="${y + Math.round(cardH * 0.28)}" font-family="Noto Sans Bengali, DejaVu Sans, sans-serif" font-size="${Math.max(13, Math.round(cardW * 0.055))}" font-weight="700" fill="${escapeXml(p.accentColor)}">${escapeXml(p.promoText || 'OFFER')}</text>`,
    `<text x="${x + 20}" y="${y + Math.round(cardH * 0.56)}" font-family="Noto Sans Bengali, DejaVu Sans, sans-serif" font-size="${Math.max(16, Math.round(cardW * 0.072))}" font-weight="800" fill="#FFFFFF">${escapeXml(p.productName || 'Product')}</text>`,
    `<text x="${x + 20}" y="${y + Math.round(cardH * 0.82)}" font-family="Noto Sans Bengali, DejaVu Sans, sans-serif" font-size="${Math.max(18, Math.round(cardW * 0.088))}" font-weight="800" fill="#34D399">${escapeXml(p.priceText || '')}</text>`,
    `</g>`,
  ].join('');
}

export function buildLayerOverlaySvg(params: {
  layer: TypographyLayerConfig;
  width: number;
  height: number;
  templateId?: string | null;
}): string {
  const baseSvg = buildSvg25DTypographyMarkup({
    layer: params.layer,
    width: params.width,
    height: params.height,
    transparent: true,
  });
  const tpl = getMotionTemplateById(params.templateId);
  if (!tpl) return baseSvg;

  let decor = '';
  if (tpl.background.kind === 'islamic_star') {
    decor = buildIslamicGeometricSvg(params.width, params.height, tpl.colors.accent, tpl.background.opacity);
  } else if (tpl.background.kind === 'hud_radar') {
    decor = buildHudRadarSvg(params.width, params.height, tpl.colors.accent, tpl.background.opacity);
  }
  if (!decor) return baseSvg;
  return baseSvg.replace('<g opacity=', `${decor}\n<g opacity=`);
}

export async function rasterizeSvgToPngViaFfmpeg(
  svgMarkup: string,
  svgPath: string,
  pngPath: string,
  signal?: AbortSignal
): Promise<boolean> {
  fs.writeFileSync(svgPath, svgMarkup, { encoding: 'utf8', mode: 0o600 });
  try {
    await runMediaBinary(
      'ffmpeg',
      ['-y', '-hide_banner', '-i', svgPath, '-frames:v', '1', '-pix_fmt', 'rgba', pngPath],
      { timeoutMs: 15_000, signal }
    );
    return fs.existsSync(pngPath) && fs.statSync(pngPath).size > 200;
  } catch {
    // Fallback to ImageMagick convert if installed
    try {
      const { spawn } = await import('node:child_process');
      await new Promise<void>((resolve, reject) => {
        const child = spawn('convert', ['-background', 'none', svgPath, pngPath], { shell: false });
        child.on('error', reject);
        child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`convert exited ${code}`))));
      });
      return fs.existsSync(pngPath) && fs.statSync(pngPath).size > 200;
    } catch {
      return false;
    }
  }
}

/**
 * Encodes a stereo 16-bit PCM WAV buffer containing all synchronized SFX events
 * at exact timeline sample positions (zero external audio dependencies).
 */
export function encodeMixedSfxWavBuffer(
  events: AutoEditVfxPlan['sfxEvents'],
  durationSec: number,
  sampleRate = 48000
): Buffer | null {
  if (!events || events.length === 0) return null;
  const totalSamples = Math.max(sampleRate, Math.ceil(Math.max(0.5, durationSec) * sampleRate));
  const mix = new Float32Array(totalSamples);
  const sampleCache = new Map<string, Float32Array>();

  for (const ev of events) {
    const startIdx = Math.max(0, Math.floor(ev.timeSec * sampleRate));
    if (startIdx >= totalSamples) continue;
    let clip = sampleCache.get(ev.kind);
    if (!clip) {
      clip = generateSfxSamples(ev.kind, sampleRate);
      sampleCache.set(ev.kind, clip);
    }
    const vol = Math.max(0.05, Math.min(0.85, ev.volume || 0.32));
    for (let i = 0; i < clip.length && startIdx + i < totalSamples; i += 1) {
      mix[startIdx + i] += clip[i] * vol;
    }
  }

  // Write RIFF/WAVE header (16-bit PCM, mono -> FFmpeg upmixes cleanly to stereo)
  const dataBytes = totalSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i += 1) {
    const s = Math.max(-0.98, Math.min(0.98, mix[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

/**
 * Generates a grayscale subject alpha mask PNG from a real video frame using
 * our pixel-level segmentation + hair-edge refinement engine, enabling true
 * behind-speaker text compositing in headless CPU-only FFmpeg renders.
 */
export async function generateSubjectMaskPngFromVideo(params: {
  sourcePath: string;
  sampleTimeSec: number;
  width: number;
  height: number;
  faceBoxes: NormalizedBox[];
  bodyBoxes: NormalizedBox[];
  vfx: AutoEditVfxPlan;
  workDir: string;
  signal?: AbortSignal;
}): Promise<string | null> {
  const { sourcePath, width, height, workDir, vfx } = params;
  const maskW = Math.min(320, width);
  const maskH = Math.max(64, Math.round((maskW * height) / Math.max(1, width)));
  const rawFramePath = path.join(workDir, 'subject_probe.rgba');
  const rawMaskPath = path.join(workDir, 'subject_mask.rgba');
  const maskPngPath = path.join(workDir, 'subject_mask.png');

  try {
    await runMediaBinary(
      'ffmpeg',
      [
        '-y',
        '-hide_banner',
        '-ss',
        Math.max(0.1, params.sampleTimeSec).toFixed(2),
        '-i',
        sourcePath,
        '-frames:v',
        '1',
        '-vf',
        `scale=${maskW}:${maskH}`,
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        rawFramePath,
      ],
      { timeoutMs: 12_000, signal: params.signal }
    );
    if (!fs.existsSync(rawFramePath)) return null;
    const rawBuf = fs.readFileSync(rawFramePath);
    const expectedLen = maskW * maskH * 4;
    if (rawBuf.length < expectedLen) return null;

    const rgba = new Uint8ClampedArray(rawBuf.buffer, rawBuf.byteOffset, expectedLen);
    const mask = computeSubjectForegroundMask({
      rgba,
      width: maskW,
      height: maskH,
      faceBoxes: params.faceBoxes,
      bodyBoxes: params.bodyBoxes,
      config: vfx.compositing,
    });
    const grayRgba = maskToGrayscaleRgba(mask);
    fs.writeFileSync(rawMaskPath, Buffer.from(grayRgba.buffer, grayRgba.byteOffset, grayRgba.byteLength));

    await runMediaBinary(
      'ffmpeg',
      [
        '-y',
        '-hide_banner',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        `${maskW}x${maskH}`,
        '-i',
        rawMaskPath,
        '-vf',
        `scale=${width}:${height}:flags=bilinear,format=gray`,
        '-frames:v',
        '1',
        maskPngPath,
      ],
      { timeoutMs: 12_000, signal: params.signal }
    );
    return fs.existsSync(maskPngPath) ? maskPngPath : null;
  } catch {
    return null;
  }
}

export async function prepareVfxRenderArtifacts(params: {
  plan: AutoEditPlan;
  sourcePath: string;
  outWidth: number;
  outHeight: number;
  estimatedDurationSec: number;
  faceBoxes: NormalizedBox[];
  bodyBoxes: NormalizedBox[];
  workDir: string;
  signal?: AbortSignal;
}): Promise<PreparedVfxArtifacts> {
  const { plan, sourcePath, outWidth, outHeight, estimatedDurationSec, workDir } = params;
  const vfx = plan.vfx;
  const warnings: string[] = [];
  if (!vfx || !vfx.enabled) {
    return { overlays: [], sfxWavPath: null, subjectMaskPngPath: null, extraColorFilter: null, warnings };
  }

  const overlays: PreparedVfxOverlayInput[] = [];
  const hasBehindLayer = vfx.typographyLayers.some((l) => l.depthLayer === 'behind_subject');

  // 1. Rasterize every typography layer (including Bengali conjuncts & Islamic/HUD motifs)
  for (let i = 0; i < vfx.typographyLayers.length; i += 1) {
    const layer = vfx.typographyLayers[i];
    if (!layer.text.trim() || layer.startSec >= estimatedDurationSec) continue;
    const svgPath = path.join(workDir, `vfx_layer_${i}.svg`);
    const pngPath = path.join(workDir, `vfx_layer_${i}.png`);
    const svg = buildLayerOverlaySvg({
      layer,
      width: outWidth,
      height: outHeight,
      templateId: i === 0 ? vfx.activeTemplateId : null,
    });
    const ok = await rasterizeSvgToPngViaFfmpeg(svg, svgPath, pngPath, params.signal);
    if (ok) {
      overlays.push({
        pngPath,
        startSec: Math.max(0, layer.startSec),
        endSec: Math.min(estimatedDurationSec, Math.max(layer.startSec + 0.5, layer.startSec + layer.durationSec)),
        depthLayer: layer.depthLayer,
        fadeInSec: 0.25,
        fadeOutSec: 0.25,
        label: layer.text.slice(0, 24),
      });
    } else {
      warnings.push(`Could not rasterize VFX typography layer "${layer.text.slice(0, 20)}".`);
    }
  }

  // 2. Rasterize product animation promo card when enabled
  if (vfx.productAnimation.enabled && vfx.productAnimation.startSec < estimatedDurationSec) {
    const prodSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="0 0 ${outWidth} ${outHeight}">${buildProductCardSvg(vfx, outWidth, outHeight)}</svg>`;
    const prodSvgPath = path.join(workDir, 'vfx_product_card.svg');
    const prodPngPath = path.join(workDir, 'vfx_product_card.png');
    const ok = await rasterizeSvgToPngViaFfmpeg(prodSvg, prodSvgPath, prodPngPath, params.signal);
    if (ok) {
      overlays.push({
        pngPath: prodPngPath,
        startSec: Math.max(0, vfx.productAnimation.startSec),
        endSec: Math.min(
          estimatedDurationSec,
          vfx.productAnimation.startSec + Math.max(0.8, vfx.productAnimation.durationSec)
        ),
        depthLayer: 'front_overlay',
        fadeInSec: 0.3,
        fadeOutSec: 0.25,
        label: 'Product Card',
      });
    }
  }

  // 3. Build foreground subject mask when behind-subject compositing is active
  let subjectMaskPngPath: string | null = null;
  if (vfx.compositing.enabled && hasBehindLayer && overlays.some((o) => o.depthLayer === 'behind_subject')) {
    const sampleT = Math.min(Math.max(0.2, params.estimatedDurationSec * 0.25), Math.max(0.2, plan.sourceMedia.durationSec * 0.4));
    subjectMaskPngPath = await generateSubjectMaskPngFromVideo({
      sourcePath,
      sampleTimeSec: sampleT,
      width: outWidth,
      height: outHeight,
      faceBoxes: params.faceBoxes,
      bodyBoxes: params.bodyBoxes,
      vfx,
      workDir,
      signal: params.signal,
    });
    if (!subjectMaskPngPath) {
      warnings.push('Subject mask generation skipped; behind-subject typography placed as standard overlay.');
    }
  }

  // 4. Generate synchronized procedural SFX WAV mix track
  let sfxWavPath: string | null = null;
  if (vfx.sfxSyncEnabled) {
    const cutBoundaryTimes = plan.cuts.slice(0, -1).map((c) => c.timelineStartSec + c.durationSec);
    const events =
      vfx.sfxEvents.length > 0
        ? vfx.sfxEvents
        : buildSynchronizedSfxEvents({ vfx, cutTransitionTimesSec: cutBoundaryTimes });
    const wavBuf = encodeMixedSfxWavBuffer(events, estimatedDurationSec);
    if (wavBuf) {
      sfxWavPath = path.join(workDir, 'vfx_sfx_mix.wav');
      fs.writeFileSync(sfxWavPath, wavBuf, { mode: 0o600 });
    }
  }

  // 5. Compile 12-control professional color grading filter chain
  const extraColorFilter = buildFfmpegColorGradeChain(vfx.colorGrading);

  return { overlays, sfxWavPath, subjectMaskPngPath, extraColorFilter, warnings };
}
