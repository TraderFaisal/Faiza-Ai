import { toJpeg, toPng } from 'html-to-image';
import {
  formatRetroClock,
  getBatteryBars,
  getRetroFontFamily,
} from '../constants/retroSmsPresets.ts';
import type { RetroExportSettings, RetroSmsDesign } from '../types/retroSms.ts';
import { isCapacitorNative } from '../utils/nativeRuntime.ts';

export interface RetroExportResult {
  width: number;
  height: number;
  filename: string;
  mimeType: 'image/png' | 'image/jpeg';
  blob: Blob;
  previewUrl: string;
  byteSize: number;
  method: 'dom' | 'canvas';
  autoDownloaded: boolean;
}

export function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'faiza-retro-sms'
  );
}

export function getExportMimeType(format: RetroExportSettings['format']): 'image/png' | 'image/jpeg' {
  return format === 'jpeg' ? 'image/jpeg' : 'image/png';
}

export function formatFileSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid image data URL.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const isBase64 = /;base64/i.test(header);

  if (isBase64) {
    const binaryStr = atob(body);
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  return new Blob([decodeURIComponent(body)], { type: mimeType });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
          } else {
            try {
              resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
            } catch (err) {
              reject(err instanceof Error ? err : new Error('Failed to encode canvas image.'));
            }
          }
        },
        mimeType,
        quality
      );
      return;
    }
    try {
      resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to encode canvas image.'));
    }
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode rendered screen image.'));
    img.src = src;
  });
}

async function waitForFontsWithTimeout(timeoutMs = 1500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, timeoutMs);
    }),
  ]);
}

/**
 * Reliable Blob URL download helper. Avoids large base64 data: URLs which mobile Chrome,
 * iOS Safari, and sandboxed iframes frequently ignore or drop.
 */
export function triggerBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  try {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    }, 300);
    // Keep blob URL alive long enough for mobile download managers to finish reading
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 60_000);
    return true;
  } catch {
    return false;
  }
}

export function canShareImageFiles(mimeType: 'image/png' | 'image/jpeg' = 'image/png'): boolean {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') return false;
  if (typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return true;
  try {
    const probe = new File([new Uint8Array([1])], `probe.${mimeType === 'image/jpeg' ? 'jpg' : 'png'}`, {
      type: mimeType,
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareExportedImage(
  blob: Blob,
  filename: string,
  mimeType: 'image/png' | 'image/jpeg'
): Promise<{ shared: boolean; supported: boolean; cancelled: boolean }> {
  if (typeof navigator === 'undefined' || typeof File === 'undefined' || typeof navigator.share !== 'function') {
    return { shared: false, supported: false, cancelled: false };
  }
  const file = new File([blob], filename, { type: mimeType });
  if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
    return { shared: false, supported: false, cancelled: false };
  }
  try {
    await navigator.share({
      files: [file],
      title: filename,
    });
    return { shared: true, supported: true, cancelled: false };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { shared: false, supported: true, cancelled: true };
    }
    return { shared: false, supported: true, cancelled: false };
  }
}

export function getExportDimensions(
  settings: RetroExportSettings,
  screenWidth: number,
  screenHeight: number,
  blackBackdrop: boolean
): { width: number; height: number } {
  const baseW = settings.scope === 'framed' && blackBackdrop ? screenWidth + 64 : screenWidth;
  const baseH = settings.scope === 'framed' && blackBackdrop ? screenHeight + 64 : screenHeight;

  if (settings.preset === 'wallpaper') {
    return { width: 1080, height: 1920 };
  }
  if (settings.preset === 'custom') {
    return {
      width: Math.max(200, Math.min(4096, Math.round(settings.customWidth || 1080))),
      height: Math.max(200, Math.min(4096, Math.round(settings.customHeight || 1920))),
    };
  }
  const scale = settings.preset === 'high' ? 3 : 2;
  return { width: Math.round(baseW * scale), height: Math.round(baseH * scale) };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function traceBarrelPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  distortionPercent: number
): void {
  const d = Math.max(0, Math.min(100, distortionPercent)) / 100;
  const insetX = 0.055 * d * w;
  const insetY = 0.042 * d * h;
  const topCtrlY = -0.024 * d * h;
  const bottomCtrlY = (1 + 0.024 * d) * h;
  const leftCtrlX = -0.028 * d * w;
  const rightCtrlX = (1 + 0.028 * d) * w;

  ctx.beginPath();
  ctx.moveTo(x + insetX, y + insetY);
  ctx.quadraticCurveTo(x + w * 0.5, y + topCtrlY, x + w - insetX, y + insetY);
  ctx.quadraticCurveTo(x + rightCtrlX, y + h * 0.5, x + w - insetX, y + h - insetY);
  ctx.quadraticCurveTo(x + w * 0.5, y + bottomCtrlY, x + insetX, y + h - insetY);
  ctx.quadraticCurveTo(x + leftCtrlX, y + h * 0.5, x + insetX, y + insetY);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const safeMax = Math.max(24, maxWidth);
  const rawLines = text.split('\n');
  const wrapped: string[] = [];

  for (const rawLine of rawLines) {
    if (!rawLine.trim()) {
      wrapped.push('');
      continue;
    }
    const words = rawLine.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= safeMax) {
        current = candidate;
      } else {
        if (current) wrapped.push(current);
        if (ctx.measureText(word).width <= safeMax) {
          current = word;
        } else {
          // Break single very long word gracefully
          let chunk = '';
          for (const ch of Array.from(word)) {
            const nextChunk = chunk + ch;
            if (chunk && ctx.measureText(nextChunk).width > safeMax) {
              wrapped.push(chunk);
              chunk = ch;
            } else {
              chunk = nextChunk;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) wrapped.push(current);
  }

  return wrapped;
}

function fillScreenBackground(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: RetroSmsDesign['background']
): void {
  const c1 = bg.color1 || '#FFC91C';
  const c2 = bg.color2 || '#FF9500';
  const c3 = bg.color3 || '#E46A00';
  const angleDeg = Number.isFinite(bg.angle) ? bg.angle : 180;

  if (bg.mode === 'solid') {
    ctx.fillStyle = c2 || c1;
    ctx.fillRect(x, y, w, h);
    return;
  }

  if (bg.mode === 'gradient2' || bg.mode === 'gradient3') {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const halfLen = (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * halfLen,
      cy - Math.sin(rad) * halfLen,
      cx + Math.cos(rad) * halfLen,
      cy + Math.sin(rad) * halfLen
    );
    if (bg.mode === 'gradient2') {
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
    } else {
      grad.addColorStop(0, c1);
      grad.addColorStop(0.52, c2);
      grad.addColorStop(1, c3);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    return;
  }

  // Radial (default authentic Nokia LCD glow)
  const cx = x + w / 2;
  const cy = y + h / 2;
  const radius = Math.max(w, h) * 0.62;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.58, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function drawPixelAntenna(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bars: number,
  color: string,
  s: number
): void {
  const safeBars = Math.max(0, Math.min(4, Math.round(bars)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;

  // Classic Nokia Y-antenna
  ctx.fillRect(2, 2, 14, 3);
  ctx.fillRect(2, 5, 3, 3);
  ctx.fillRect(13, 5, 3, 3);
  ctx.fillRect(5, 8, 3, 3);
  ctx.fillRect(10, 8, 3, 3);
  ctx.fillRect(7.5, 10, 3, 14);

  // 4 signal bars
  const barSpecs = [
    { bx: 14, by: 18, bh: 6, level: 1 },
    { bx: 20, by: 13, bh: 11, level: 2 },
    { bx: 26, by: 8, bh: 16, level: 3 },
    { bx: 32, by: 2, bh: 22, level: 4 },
  ];
  for (const bar of barSpecs) {
    ctx.globalAlpha = safeBars >= bar.level ? 1 : 0.2;
    ctx.fillRect(bar.bx, bar.by, 3.5, bar.bh);
  }
  ctx.restore();
}

function drawPixelEnvelope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  s: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1, 2, 26, 18);

  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(2.5, 3.5);
  ctx.lineTo(14, 12.5);
  ctx.lineTo(25.5, 3.5);
  ctx.stroke();

  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(2.5, 18.5);
  ctx.lineTo(10.5, 10.5);
  ctx.moveTo(25.5, 18.5);
  ctx.lineTo(17.5, 10.5);
  ctx.stroke();
  ctx.restore();
}

function drawPixelBattery(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  percent: number,
  color: string,
  s: number
): void {
  const bars = getBatteryBars(percent);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fillRect(1, 6, 3, 7);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(4, 2, 26, 15);

  const segments = [
    { sx: 7, level: 4 },
    { sx: 12.5, level: 3 },
    { sx: 18, level: 2 },
    { sx: 23.5, level: 1 },
  ];
  for (const seg of segments) {
    ctx.globalAlpha = bars >= seg.level ? 1 : 0.18;
    ctx.fillRect(seg.sx, 5, 4, 9);
  }
  ctx.restore();
}

function drawUploadedImageOnCanvas(
  ctx: CanvasRenderingContext2D,
  imgEl: HTMLImageElement,
  imgCfg: NonNullable<RetroSmsDesign['image']>,
  centerX: number,
  centerY: number,
  maxWidth: number,
  maxHeight: number
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, imgCfg.opacity));
  if (imgCfg.blendMode === 'multiply' || imgCfg.blendMode === 'retro-mono') {
    ctx.globalCompositeOperation = 'multiply';
  }
  ctx.translate(centerX + imgCfg.offsetX, centerY + imgCfg.offsetY);
  ctx.rotate((imgCfg.rotation * Math.PI) / 180);

  const natW = imgEl.naturalWidth || imgEl.width || 1;
  const natH = imgEl.naturalHeight || imgEl.height || 1;
  const fit = Math.min(imgCfg.size / natW, maxWidth / natW, maxHeight / natH);
  const drawW = Math.max(1, natW * fit);
  const drawH = Math.max(1, natH * fit);

  try {
    if (imgCfg.blendMode === 'retro-mono') {
      ctx.filter = 'grayscale(1) contrast(1.45) brightness(0.95)';
    }
  } catch {
    // Older WebViews ignore ctx.filter safely
  }

  ctx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/**
 * Pure HTML5 Canvas fallback renderer for the Retro Nokia LCD screen.
 * Guarantees crisp downloadable PNG/JPG output on mobile Chrome, iOS Safari,
 * iframes, and Capacitor Android WebView even when html-to-image fails due
 * to cross-origin Google Fonts CSS or SVG foreignObject limitations.
 */
export async function renderRetroDesignToCanvas(
  design: RetroSmsDesign,
  settings: RetroExportSettings,
  targetDims: { width: number; height: number }
): Promise<HTMLCanvasElement> {
  const showFrame = settings.scope === 'framed' && design.effects.blackBackdrop;
  const framePad = showFrame ? 32 : 0;
  const screenW = Math.max(100, design.effects.screenWidth);
  const screenH = Math.max(100, design.effects.screenHeight);
  const intrinsicW = screenW + framePad * 2;
  const intrinsicH = screenH + framePad * 2;

  const isExactCanvasPreset = settings.preset === 'wallpaper' || settings.preset === 'custom';
  const renderScale = Math.min(
    4,
    Math.max(2, isExactCanvasPreset ? 3 : Math.max(targetDims.width / intrinsicW, targetDims.height / intrinsicH))
  );

  // Step 1: Render authentic retro LCD at crisp intrinsic resolution
  const unitCanvas = document.createElement('canvas');
  unitCanvas.width = Math.round(intrinsicW * renderScale);
  unitCanvas.height = Math.round(intrinsicH * renderScale);
  const ctx = unitCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas renderer.');
  }

  ctx.save();
  ctx.scale(renderScale, renderScale);

  const backdropColor = design.effects.backdropColor || '#000000';
  if (showFrame) {
    drawRoundedRectPath(ctx, 0, 0, intrinsicW, intrinsicH, 18);
    ctx.fillStyle = backdropColor;
    ctx.fill();
  }

  const effectsActive = design.effects.visible;
  const glowColor = design.background.color2 || design.background.color1 || '#FF9500';
  const screenX = framePad;
  const screenY = framePad;
  const useClip = effectsActive && design.effects.vintageDistortion > 2;

  // Outer backlit glow behind the curved LCD
  if (effectsActive && design.effects.screenGlow > 0) {
    ctx.save();
    ctx.shadowColor = `${glowColor}AA`;
    ctx.shadowBlur = Math.round(design.effects.screenGlow * 0.65);
    ctx.fillStyle = glowColor;
    if (useClip) {
      traceBarrelPath(ctx, screenX, screenY, screenW, screenH, design.effects.vintageDistortion);
    } else {
      drawRoundedRectPath(ctx, screenX, screenY, screenW, screenH, design.effects.borderRadius);
    }
    ctx.fill();
    ctx.restore();
  }

  // Clip into barrel-curved LCD or rounded rect
  ctx.save();
  if (useClip) {
    traceBarrelPath(ctx, screenX, screenY, screenW, screenH, design.effects.vintageDistortion);
  } else {
    drawRoundedRectPath(ctx, screenX, screenY, screenW, screenH, design.effects.borderRadius);
  }
  ctx.clip();

  // Background gradient/solid with optional brightness/contrast filter
  ctx.save();
  try {
    const bright = effectsActive
      ? (design.background.brightness / 100) * (design.effects.brightness / 100)
      : design.background.brightness / 100;
    const contrast = effectsActive ? design.effects.contrast / 100 : 1;
    ctx.filter = `brightness(${bright}) contrast(${contrast})`;
  } catch {
    // Older WebViews may not support ctx.filter
  }
  fillScreenBackground(ctx, screenX, screenY, screenW, screenH, design.background);
  ctx.restore();

  // Inner edge vignette (screenTexture)
  if (effectsActive && design.effects.screenTexture > 0) {
    const tex = design.effects.screenTexture / 100;
    const vig = ctx.createRadialGradient(
      screenX + screenW / 2,
      screenY + screenH / 2,
      screenW * 0.12,
      screenX + screenW / 2,
      screenY + screenH / 2,
      Math.max(screenW, screenH) * 0.68
    );
    vig.addColorStop(0, `rgba(255,255,255,${tex * 0.14})`);
    vig.addColorStop(0.58, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${tex * 0.36})`);
    ctx.fillStyle = vig;
    ctx.fillRect(screenX, screenY, screenW, screenH);
  }

  // Pixel dot matrix grid
  if (effectsActive && design.effects.pixelGrid > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${(design.effects.pixelGrid / 100) * 0.24})`;
    for (let gx = screenX; gx < screenX + screenW; gx += 3) {
      ctx.fillRect(gx, screenY, 1, screenH);
    }
    for (let gy = screenY; gy < screenY + screenH; gy += 3) {
      ctx.fillRect(screenX, gy, screenW, 1);
    }
    ctx.restore();
  }

  // CRT scanlines
  if (effectsActive && design.effects.scanlines > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${(design.effects.scanlines / 100) * 0.28})`;
    for (let sy = screenY; sy < screenY + screenH; sy += 3) {
      ctx.fillRect(screenX, sy, screenW, 1);
    }
    ctx.restore();
  }

  // Optional uploaded image pre-decode
  let uploadedImgEl: HTMLImageElement | null = null;
  if (design.image && design.image.visible && design.image.dataUrl) {
    try {
      uploadedImgEl = await loadImageElement(design.image.dataUrl);
    } catch {
      uploadedImgEl = null;
    }
  }

  const pad = design.effects.padding;
  const innerX = screenX + pad;
  const innerY = screenY + pad;
  const innerW = Math.max(80, screenW - pad * 2);
  const innerH = Math.max(80, screenH - pad * 2);

  // Custom-placed uploaded image behind text/bar
  if (uploadedImgEl && design.image?.placement === 'custom') {
    drawUploadedImageOnCanvas(
      ctx,
      uploadedImgEl,
      design.image,
      screenX + screenW / 2,
      screenY + screenH / 2,
      screenW * 0.9,
      screenH * 0.85
    );
  }

  const shadowAlpha =
    effectsActive && design.effects.textShadow > 0
      ? Math.min(0.45, 0.14 + design.effects.textShadow * 0.05)
      : 0;
  const applyTextShadow = () => {
    if (shadowAlpha > 0) {
      ctx.shadowColor = `rgba(0,0,0,${shadowAlpha})`;
      ctx.shadowOffsetX = design.effects.textShadow * 0.6;
      ctx.shadowOffsetY = design.effects.textShadow * 0.8;
      ctx.shadowBlur = 0;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.shadowBlur = 0;
    }
  };

  // Top Status Bar
  const statusHeight = 28 * (design.statusBar.scale || 1);
  if (design.statusBar.visible) {
    const iconColor = design.statusBar.iconColor || '#0B0702';
    const sbScale = design.statusBar.scale || 1;
    let leftCursor = innerX;

    if (design.statusBar.showSignal) {
      drawPixelAntenna(ctx, leftCursor, innerY, design.statusBar.signalStrength, iconColor, sbScale);
      leftCursor += 46 * sbScale;
    }
    if (design.statusBar.showNetwork && design.statusBar.networkLabel) {
      ctx.save();
      ctx.fillStyle = iconColor;
      ctx.font = `700 ${Math.round(13 * sbScale)}px 'Silkscreen', 'VT323', monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(design.statusBar.networkLabel, leftCursor, innerY + 13 * sbScale);
      leftCursor += ctx.measureText(design.statusBar.networkLabel).width + 10 * sbScale;
      ctx.restore();
    }
    if (design.statusBar.showMessage) {
      drawPixelEnvelope(ctx, leftCursor, innerY + 2 * sbScale, iconColor, sbScale);
      leftCursor += 36 * sbScale;
    }
    if (uploadedImgEl && design.image?.placement === 'statusbar') {
      drawUploadedImageOnCanvas(
        ctx,
        uploadedImgEl,
        design.image,
        leftCursor + 20,
        innerY + 13 * sbScale,
        64,
        28
      );
    }

    let rightCursor = innerX + innerW;
    if (design.statusBar.showBattery) {
      rightCursor -= 32 * sbScale;
      drawPixelBattery(ctx, rightCursor, innerY + 3.5 * sbScale, design.statusBar.batteryPercent, iconColor, sbScale);
      rightCursor -= 8 * sbScale;
    }
    if (design.statusBar.showBatteryPercent) {
      const pctText = `${Math.round(design.statusBar.batteryPercent)}%`;
      ctx.save();
      ctx.fillStyle = iconColor;
      ctx.font = `700 ${Math.round(11 * sbScale)}px 'Silkscreen', 'VT323', monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText(pctText, rightCursor, innerY + 13 * sbScale);
      rightCursor -= ctx.measureText(pctText).width + 8 * sbScale;
      ctx.restore();
    }
    if (design.statusBar.showClock) {
      const now = new Date();
      const clockSource = design.statusBar.useLiveClock
        ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        : design.statusBar.clockValue;
      const clockText = formatRetroClock(clockSource, design.statusBar.clockFormat);
      const clockSize = design.statusBar.clockFormat === '12h' ? 14 : 18;
      ctx.save();
      applyTextShadow();
      ctx.fillStyle = iconColor;
      ctx.font = `700 ${Math.round(clockSize * sbScale)}px 'Silkscreen', 'VT323', monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText(clockText, rightCursor, innerY + 13 * sbScale);
      ctx.restore();
    }
  }

  // Center Area: optional image + Bengali/English SMS text
  const footerHeight = 34;
  const centerTop = innerY + statusHeight + 10;
  const centerBottom = innerY + innerH - footerHeight - 6;
  const centerAreaH = Math.max(40, centerBottom - centerTop);
  const centerMidY = centerTop + centerAreaH / 2;

  if (uploadedImgEl && design.image?.placement === 'center') {
    const imgYOffset = design.text.visible ? -centerAreaH * 0.24 : 0;
    drawUploadedImageOnCanvas(
      ctx,
      uploadedImgEl,
      design.image,
      screenX + screenW / 2,
      centerMidY + imgYOffset,
      innerW * 0.85,
      centerAreaH * 0.55
    );
  }

  if (design.text.visible && design.text.content) {
    const fontFamily = getRetroFontFamily(design.text.fontId);
    const fontWeight = design.text.bold ? 700 : 400;
    const fontSize = Math.max(10, design.text.fontSize);
    const lineHeightPx = fontSize * (design.text.lineHeight || 1.55);

    ctx.save();
    applyTextShadow();
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = design.text.color || '#0B0702';
    ctx.textBaseline = 'middle';
    ctx.textAlign = design.text.align;

    const lines = wrapTextLines(ctx, design.text.content, innerW);
    const blockH = lines.length * lineHeightPx;
    const startY =
      centerMidY -
      blockH / 2 +
      lineHeightPx / 2 +
      design.text.offsetY +
      (uploadedImgEl && design.image?.placement === 'center' ? 32 : 0);

    const textX =
      design.text.align === 'left'
        ? innerX + design.text.offsetX
        : design.text.align === 'right'
          ? innerX + innerW + design.text.offsetX
          : screenX + screenW / 2 + design.text.offsetX;

    lines.forEach((line, idx) => {
      const ly = startY + idx * lineHeightPx;
      ctx.fillText(line, textX, ly);
      if (design.text.pixelEffect) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillText(line, textX + 0.4, ly);
        ctx.restore();
      }
    });
    ctx.restore();
  }

  // Bottom Softkeys & Signature
  if (design.footer.visible) {
    const baseLineY = innerY + innerH - 4;
    if (design.footer.showSoftkeys) {
      ctx.save();
      applyTextShadow();
      ctx.fillStyle = design.statusBar.iconColor || '#0B0702';
      ctx.font = "700 18px 'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace";
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillText(design.footer.menuLabel || 'Menu', innerX, baseLineY);
      ctx.textAlign = 'right';
      ctx.fillText(design.footer.backLabel || 'Back', innerX + innerW, baseLineY);
      ctx.restore();
    }

    if (uploadedImgEl && design.image?.placement === 'signature') {
      drawUploadedImageOnCanvas(
        ctx,
        uploadedImgEl,
        design.image,
        screenX + screenW / 2,
        baseLineY - design.footer.signatureSize - 18,
        110,
        42
      );
    }

    if (design.footer.signatureVisible && design.footer.signature) {
      ctx.save();
      applyTextShadow();
      const sigFont = getRetroFontFamily(design.footer.signatureFontId);
      ctx.fillStyle = design.footer.signatureColor || '#0B0702';
      ctx.font = `700 ${Math.max(10, design.footer.signatureSize)}px ${sigFont}`;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      ctx.fillText(
        design.footer.signature,
        screenX + screenW / 2 + design.footer.signatureOffsetX,
        baseLineY + design.footer.signatureOffsetY
      );
      ctx.restore();
    }
  }

  ctx.restore(); // end LCD clip
  ctx.restore(); // end scale

  // Step 2: Fit cleanly onto exact target dimensions (wallpaper / custom / standard / high)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetDims.width;
  outCanvas.height = targetDims.height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return unitCanvas;

  if (settings.format === 'jpeg' || settings.scope === 'framed') {
    outCtx.fillStyle = backdropColor;
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  } else {
    outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
  }

  const paddingFactor =
    settings.preset === 'wallpaper' || settings.preset === 'custom'
      ? settings.scope === 'framed'
        ? 0.92
        : 0.96
      : 1;
  const fitScale = Math.min(
    (outCanvas.width * paddingFactor) / unitCanvas.width,
    (outCanvas.height * paddingFactor) / unitCanvas.height
  );
  const drawW = Math.round(unitCanvas.width * fitScale);
  const drawH = Math.round(unitCanvas.height * fitScale);
  const drawX = Math.round((outCanvas.width - drawW) / 2);
  const drawY = Math.round((outCanvas.height - drawH) / 2);

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(unitCanvas, drawX, drawY, drawW, drawH);

  return outCanvas;
}

async function compositeImageToTarget(
  rawPngUrl: string,
  targetDims: { width: number; height: number },
  backdropColor: string,
  settings: RetroExportSettings
): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(rawPngUrl);
  if (!img.width || !img.height) {
    throw new Error('Rendered image has zero dimensions.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = targetDims.width;
  canvas.height = targetDims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize export canvas.');

  if (settings.format === 'jpeg' || settings.scope === 'framed') {
    ctx.fillStyle = backdropColor || '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  const isExactPreset = settings.preset === 'wallpaper' || settings.preset === 'custom';
  const paddingFactor = isExactPreset ? (settings.scope === 'framed' ? 0.92 : 0.96) : 1;
  const fitScale = Math.min(
    (canvas.width * paddingFactor) / img.width,
    (canvas.height * paddingFactor) / img.height
  );
  const drawW = Math.round(img.width * fitScale);
  const drawH = Math.round(img.height * fitScale);
  const drawX = Math.round((canvas.width - drawW) / 2);
  const drawY = Math.round((canvas.height - drawH) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  return canvas;
}

/**
 * Exports the Retro SMS design as a downloadable PNG/JPG Blob + preview URL.
 * Strategy:
 * 1. Try html-to-image DOM capture (full fidelity with Google Fonts + CSS filters).
 * 2. Retry html-to-image with `skipFonts: true` if cross-origin CSS rules throw.
 * 3. Fall back to pure HTML5 `<canvas>` renderer so downloads ALWAYS work on Android
 *    WebView, mobile Chrome, iOS Safari, and sandboxed iframes.
 */
export async function exportRetroSmsImage(params: {
  targetNode: HTMLElement | null;
  design: RetroSmsDesign;
  designName: string;
  backdropColor: string;
  settings: RetroExportSettings;
}): Promise<RetroExportResult> {
  const { targetNode, design, designName, backdropColor, settings } = params;

  await waitForFontsWithTimeout(1500);

  const naturalW = targetNode
    ? Math.max(1, targetNode.offsetWidth || Math.round(targetNode.getBoundingClientRect().width))
    : Math.max(100, design.effects.screenWidth + (settings.scope === 'framed' && design.effects.blackBackdrop ? 64 : 0));
  const naturalH = targetNode
    ? Math.max(1, targetNode.offsetHeight || Math.round(targetNode.getBoundingClientRect().height))
    : Math.max(100, design.effects.screenHeight + (settings.scope === 'framed' && design.effects.blackBackdrop ? 64 : 0));

  const targetDims = getExportDimensions(
    settings,
    design.effects.screenWidth,
    design.effects.screenHeight,
    design.effects.blackBackdrop
  );

  const renderRatio = Math.min(
    4,
    Math.max(2, Math.ceil(Math.max(targetDims.width / naturalW, targetDims.height / naturalH)))
  );

  const mimeType = getExportMimeType(settings.format);
  const quality = Math.max(0.5, Math.min(1, settings.jpgQuality));
  const ext = settings.format === 'jpeg' ? 'jpg' : 'png';
  const filename = `${slugifyFileName(designName)}-${targetDims.width}x${targetDims.height}.${ext}`;

  const captureOptions = {
    cacheBust: true,
    pixelRatio: renderRatio,
    backgroundColor:
      settings.scope === 'framed' || settings.format === 'jpeg'
        ? backdropColor || '#000000'
        : undefined,
  };

  let blob: Blob | null = null;
  let method: 'dom' | 'canvas' = 'dom';

  if (targetNode) {
    // Attempt 1: Full html-to-image capture
    let rawUrl: string | null = null;
    try {
      rawUrl =
        settings.preset !== 'wallpaper' && settings.preset !== 'custom' && settings.format === 'jpeg'
          ? await toJpeg(targetNode, { ...captureOptions, quality })
          : await toPng(targetNode, captureOptions);
    } catch {
      // Attempt 2: Retry skipping cross-origin stylesheets/fonts that crash mobile WebViews
      try {
        const safeFilter = (node: Node) => {
          if (node instanceof HTMLLinkElement && node.rel === 'stylesheet') {
            return false;
          }
          return true;
        };
        rawUrl = await toPng(targetNode, {
          ...captureOptions,
          skipFonts: true,
          filter: safeFilter,
        });
      } catch {
        rawUrl = null;
      }
    }

    if (rawUrl && rawUrl.length > 500) {
      try {
        if (settings.preset === 'standard' || settings.preset === 'high') {
          if (settings.format === 'jpeg' && rawUrl.startsWith('data:image/jpeg')) {
            blob = dataUrlToBlob(rawUrl);
          } else if (settings.format === 'png' && rawUrl.startsWith('data:image/png')) {
            blob = dataUrlToBlob(rawUrl);
          } else {
            const c = await compositeImageToTarget(rawUrl, targetDims, backdropColor, settings);
            blob = await canvasToBlob(c, mimeType, quality);
          }
        } else {
          const c = await compositeImageToTarget(rawUrl, targetDims, backdropColor, settings);
          blob = await canvasToBlob(c, mimeType, quality);
        }
        // Sanity check: avoid returning tiny blank/broken blobs
        if (blob && blob.size < 1024) {
          blob = null;
        }
      } catch {
        blob = null;
      }
    }
  }

  // Attempt 3: Pure native HTML5 Canvas fallback (works reliably everywhere)
  if (!blob) {
    method = 'canvas';
    const fallbackCanvas = await renderRetroDesignToCanvas(design, settings, targetDims);
    blob = await canvasToBlob(fallbackCanvas, mimeType, quality);
  }

  if (!blob || blob.size === 0) {
    throw new Error('Could not generate image file on this device.');
  }

  const previewUrl = URL.createObjectURL(blob);

  // Auto-trigger Blob download on standard web browsers; inside Capacitor native WebView
  // let the Save / Share modal handle Share-to-Gallery & explicit download cleanly.
  const autoDownloaded = isCapacitorNative() ? false : triggerBlobDownload(blob, filename);

  return {
    width: targetDims.width,
    height: targetDims.height,
    filename,
    mimeType,
    blob,
    previewUrl,
    byteSize: blob.size,
    method,
    autoDownloaded,
  };
}
