import { loadImageElement } from '../posterStudio/imageProcessing.ts';
import {
  applyTextCase,
  canExportTrueVectorSvg,
  resolveExportDimensions,
} from './logoPromptEngine.ts';
import type {
  LogoCanvasDocument,
  LogoExportOptions,
  LogoShapeLayer,
  LogoShapeType,
  LogoTextLayerConfig,
} from '../../types/logoStudio.ts';

function getShapePathSvg(type: LogoShapeType): string {
  switch (type) {
    case 'shield':
      return 'M 0 -130 L 105 -92 L 105 -8 C 105 64 56 114 0 140 C -56 114 -105 64 -105 -8 L -105 -92 Z';
    case 'hexagon':
      return 'M 0 -128 L 112 -64 L 112 64 L 0 128 L -112 64 L -112 -64 Z';
    case 'diamond':
      return 'M 0 -135 L 122 0 L 0 135 L -122 0 Z';
    case 'crown':
      return 'M -105 68 L -122 -42 L -46 8 L 0 -86 L 46 8 L 122 -42 L 105 68 Z';
    case 'lightning':
      return 'M 22 -130 L -68 12 L -4 12 L -28 130 L 72 -24 L 4 -24 Z';
    case 'star-burst': {
      const pts: string[] = [];
      for (let i = 0; i < 16; i++) {
        const angle = (Math.PI * 2 * i) / 16 - Math.PI / 2;
        const r = i % 2 === 0 ? 124 : 58;
        pts.push(`${i === 0 ? 'M' : 'L'} ${(Math.cos(angle) * r).toFixed(1)} ${(Math.sin(angle) * r).toFixed(1)}`);
      }
      return `${pts.join(' ')} Z`;
    }
    case 'slash-bar':
      return 'M -135 16 L 105 -48 L 135 -16 L -105 48 Z';
    case 'bracket-frame':
      return 'M -118 -96 L -60 -96 L -60 -80 L -100 -80 L -100 80 L -60 80 L -60 96 L -118 96 Z M 118 -96 L 60 -96 L 60 -80 L 100 -80 L 100 80 L 60 80 L 60 96 L 118 96 Z';
    case 'crosshair':
      return 'M -92 0 A 92 92 0 1 0 92 0 A 92 92 0 1 0 -92 0 Z M 0 -122 L 0 -64 M 0 64 L 0 122 M -122 0 L -64 0 M 64 0 L 122 0';
    case 'circle-ring':
    default:
      return 'M -115 0 A 115 115 0 1 0 115 0 A 115 115 0 1 0 -115 0 Z';
  }
}

export function getShapeSvgD(type: LogoShapeType): string {
  return getShapePathSvg(type);
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function drawBackgroundOnCanvas(
  ctx: CanvasRenderingContext2D,
  doc: LogoCanvasDocument,
  w: number,
  h: number,
  transparent: boolean
): void {
  ctx.clearRect(0, 0, w, h);
  if (transparent || doc.backgroundStyle === 'transparent') return;

  const bg = doc.backgroundColor || '#07080F';
  const accent = doc.backgroundAccentColor || '#A855F7';
  const secondary = doc.backgroundSecondaryColor || '#22FF88';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (doc.backgroundStyle === 'neon-radial') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.04, w * 0.5, h * 0.45, Math.max(w, h) * 0.62);
    grad.addColorStop(0, `${accent}70`);
    grad.addColorStop(0.45, `${accent}18`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const grad2 = ctx.createRadialGradient(w * 0.8, h * 0.78, w * 0.02, w * 0.8, h * 0.78, w * 0.45);
    grad2.addColorStop(0, `${secondary}38`);
    grad2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad2;
    ctx.fillRect(0, 0, w, h);
  } else if (doc.backgroundStyle === 'cyber-grid') {
    const step = Math.max(24, Math.round(Math.min(w, h) / 18));
    ctx.save();
    ctx.strokeStyle = `${accent}26`;
    ctx.lineWidth = Math.max(1, Math.round(Math.min(w, h) / 700));
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.44, 0, w * 0.5, h * 0.44, Math.max(w, h) * 0.6);
    rad.addColorStop(0, `${secondary}2A`);
    rad.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (doc.backgroundStyle === 'halftone-pop') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `${accent}AA`);
    grad.addColorStop(1, bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const spacing = Math.max(18, Math.round(Math.min(w, h) / 28));
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = spacing / 2; y < h; y += spacing) {
      for (let x = spacing / 2; x < w; x += spacing) {
        const dist = Math.hypot(x - w / 2, y - h / 2) / Math.hypot(w / 2, h / 2);
        const r = spacing * 0.12 + dist * spacing * 0.18;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (doc.backgroundStyle === 'energy-smoke') {
    const g1 = ctx.createRadialGradient(w * 0.25, h * 0.65, 10, w * 0.25, h * 0.65, w * 0.55);
    g1.addColorStop(0, `${accent}66`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.78, h * 0.28, 10, w * 0.78, h * 0.28, w * 0.52);
    g2.addColorStop(0, `${secondary}50`);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  } else if (doc.backgroundStyle === 'diagonal-slash') {
    ctx.save();
    ctx.fillStyle = `${accent}30`;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, h);
    ctx.lineTo(w * 0.58, 0);
    ctx.lineTo(w * 0.92, 0);
    ctx.lineTo(w * 0.38, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `${secondary}22`;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h);
    ctx.lineTo(w * 0.95, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w * 0.85, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Optional giant backdrop typography (inspired by modern esports poster logos)
  if (doc.showBackdropWord && doc.backdropWord.trim()) {
    const word = doc.backdropWord.trim().toUpperCase();
    ctx.save();
    const baseSize = Math.min(w, h) * 0.29;
    ctx.font = `800 ${baseSize}px 'Bebas Neue', 'Oswald', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `${accent}24`;
    ctx.strokeStyle = `${accent}50`;
    ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) / 360));
    ctx.strokeText(word, w * 0.5, h * 0.27);
    ctx.fillText(word, w * 0.5, h * 0.27);
    ctx.strokeText(word, w * 0.5, h * 0.55);
    ctx.fillText(word, w * 0.5, h * 0.55);
    ctx.restore();
  }
}

function drawShapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  shape: LogoShapeLayer,
  w: number,
  h: number
): void {
  if (!shape.visible) return;
  const unit = Math.min(w, h) / 1024;
  ctx.save();
  ctx.translate((shape.x / 100) * w, (shape.y / 100) * h);
  ctx.rotate((shape.rotation * Math.PI) / 180);
  ctx.scale(shape.scale * unit * 1.45, shape.scale * unit * 1.45);

  const path = new Path2D(getShapePathSvg(shape.type));
  if (shape.glowBlur > 0) {
    ctx.shadowColor = shape.glowColor || shape.strokeColor;
    ctx.shadowBlur = shape.glowBlur * unit * 1.4;
  }

  if (shape.fillOpacity > 0 && shape.type !== 'crosshair' && shape.type !== 'circle-ring') {
    ctx.save();
    ctx.globalAlpha = shape.fillOpacity;
    ctx.fillStyle = shape.fillColor;
    ctx.fill(path);
    ctx.restore();
  }

  if (shape.strokeWidth > 0) {
    ctx.strokeStyle = shape.strokeColor;
    ctx.lineWidth = shape.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawCropClip(
  ctx: CanvasRenderingContext2D,
  cropMode: LogoCanvasDocument['mascotTransform']['cropMode'],
  size: number
): void {
  if (cropMode === 'none') return;
  const r = size * 0.48;
  ctx.beginPath();
  if (cropMode === 'circle') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (cropMode === 'rounded') {
    const rad = r * 0.28;
    ctx.roundRect(-r, -r, r * 2, r * 2, rad);
  } else if (cropMode === 'shield') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.88, -r * 0.68);
    ctx.lineTo(r * 0.88, -r * 0.05);
    ctx.quadraticCurveTo(r * 0.85, r * 0.6, 0, r * 1.02);
    ctx.quadraticCurveTo(-r * 0.85, r * 0.6, -r * 0.88, -r * 0.05);
    ctx.lineTo(-r * 0.88, -r * 0.68);
    ctx.closePath();
  } else if (cropMode === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.clip();
}

function drawTextLayerOnCanvas(
  ctx: CanvasRenderingContext2D,
  layer: LogoTextLayerConfig,
  w: number,
  h: number
): void {
  const display = applyTextCase(layer.text, layer.textCase);
  if (!layer.visible || !display.trim()) return;

  const unit = Math.min(w, h) / 1024;
  const fontSize = Math.max(10, layer.fontSize * unit);
  const cx = (layer.x / 100) * w;
  const cy = (layer.y / 100) * h;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.font = `${layer.fontWeight} ${fontSize}px '${layer.fontFamily}', 'Russo One', 'Noto Sans Bengali', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const makeFill = (halfWidth: number) => {
    if (layer.fillMode === 'gradient') {
      const grad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
      grad.addColorStop(0, layer.gradientStart || '#FFFFFF');
      grad.addColorStop(1, layer.gradientEnd || '#A855F7');
      return grad;
    }
    void halfWidth;
    return layer.solidColor || '#FFFFFF';
  };

  const renderString = (ch: string, x: number, y: number, angle = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Drop shadow + glow pass
    if (layer.glowBlur > 0) {
      ctx.shadowColor = layer.glowColor || layer.gradientEnd;
      ctx.shadowBlur = layer.glowBlur * unit * 1.4;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    } else if (layer.shadowBlur > 0) {
      ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = layer.shadowBlur * unit;
      ctx.shadowOffsetY = layer.shadowOffsetY * unit;
    }

    if (layer.strokeWidth > 0) {
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = layer.strokeWidth * unit * 2;
      ctx.strokeStyle = layer.strokeColor || '#05060B';
      ctx.strokeText(ch, 0, 0);
    }

    ctx.fillStyle = makeFill(fontSize);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  };

  const chars = Array.from(display);
  const tracking = layer.letterSpacing * unit;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, cw) => sum + cw, 0) + tracking * Math.max(0, chars.length - 1);

  if (Math.abs(layer.curveAmount) < 2) {
    let cursor = -totalWidth / 2;
    for (let i = 0; i < chars.length; i++) {
      renderString(chars[i], cursor + widths[i] / 2, 0, 0);
      cursor += widths[i] + tracking;
    }
  } else {
    const curveStrength = layer.curveAmount / 100;
    const radius = Math.max(totalWidth * 0.55, (Math.min(w, h) * 0.65) / Math.max(0.18, Math.abs(curveStrength)));
    const sign = curveStrength > 0 ? 1 : -1;
    let cursor = -totalWidth / 2;
    for (let i = 0; i < chars.length; i++) {
      const charCenter = cursor + widths[i] / 2;
      const theta = (charCenter / radius) * sign;
      const px = Math.sin(theta) * radius;
      const py = sign * (radius - Math.cos(theta) * radius);
      renderString(chars[i], px, py, theta);
      cursor += widths[i] + tracking;
    }
  }

  ctx.restore();
}

export async function renderLogoDocumentToCanvas(
  doc: LogoCanvasDocument,
  width: number,
  height: number,
  transparent: boolean
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering context unavailable.');

  drawBackgroundOnCanvas(ctx, doc, width, height, transparent);

  // Shapes behind mascot
  for (const shape of doc.shapes) {
    if (shape.layerOrder === 'behind') {
      drawShapeOnCanvas(ctx, shape, width, height);
    }
  }

  // Mascot raster layer
  if (doc.mascotImageDataUrl) {
    const img = await loadImageElement(doc.mascotImageDataUrl);
    const mt = doc.mascotTransform;
    const baseSize = Math.min(width, height) * 0.72 * mt.scale;
    const ratio = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
    const drawW = ratio >= 1 ? baseSize : baseSize * ratio;
    const drawH = ratio >= 1 ? baseSize / ratio : baseSize;

    ctx.save();
    ctx.translate((mt.x / 100) * width, (mt.y / 100) * height);
    ctx.rotate((mt.rotation * Math.PI) / 180);
    ctx.scale(mt.flipX ? -1 : 1, 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, mt.opacity));
    if (mt.glowBlur > 0) {
      ctx.shadowColor = mt.glowColor || '#A855F7';
      ctx.shadowBlur = mt.glowBlur * (Math.min(width, height) / 1024) * 1.8;
    }
    ctx.filter = `brightness(${mt.brightness}%) contrast(${mt.contrast}%) saturate(${mt.saturation}%)`;
    drawCropClip(ctx, mt.cropMode, Math.min(drawW, drawH));
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  // Front accent shapes
  for (const shape of doc.shapes) {
    if (shape.layerOrder === 'front') {
      drawShapeOnCanvas(ctx, shape, width, height);
    }
  }

  // Exact-spelling Brand & Tagline overlays
  drawTextLayerOnCanvas(ctx, doc.brandText, width, height);
  drawTextLayerOnCanvas(ctx, doc.taglineText, width, height);

  return canvas;
}

/**
 * Generates a TRUE scalable SVG ONLY when the logo contains pure vector shapes and text
 * (never wraps raster images as fake vector SVGs).
 */
export function buildTrueVectorSvg(doc: LogoCanvasDocument, width: number, height: number): string {
  if (!canExportTrueVectorSvg(doc)) {
    throw new Error('SVG export is only available for pure vector emblems without a raster mascot layer.');
  }

  const defs: string[] = [];
  const body: string[] = [];
  const unit = Math.min(width, height) / 1024;

  if (doc.backgroundStyle !== 'transparent') {
    body.push(`<rect width="${width}" height="${height}" fill="${escapeXml(doc.backgroundColor || '#07080F')}" />`);
    if (doc.backgroundStyle === 'neon-radial') {
      defs.push(
        `<radialGradient id="bgGlow" cx="50%" cy="44%" r="60%">` +
          `<stop offset="0%" stop-color="${escapeXml(doc.backgroundAccentColor)}" stop-opacity="0.44"/>` +
          `<stop offset="100%" stop-color="${escapeXml(doc.backgroundColor)}" stop-opacity="0"/>` +
          `</radialGradient>`
      );
      body.push(`<rect width="${width}" height="${height}" fill="url(#bgGlow)" />`);
    }
  }

  doc.shapes.forEach((shape, idx) => {
    if (!shape.visible) return;
    const tx = (shape.x / 100) * width;
    const ty = (shape.y / 100) * height;
    const sc = shape.scale * unit * 1.45;
    const filterId = `glow-${idx}`;
    if (shape.glowBlur > 0) {
      defs.push(
        `<filter id="${filterId}" x="-50%" y="-50%" width="200%" height="200%">` +
          `<feDropShadow dx="0" dy="0" stdDeviation="${(shape.glowBlur * 0.45).toFixed(1)}" flood-color="${escapeXml(shape.glowColor)}" flood-opacity="0.8"/>` +
          `</filter>`
      );
    }
    const fillAttr =
      shape.fillOpacity > 0 && shape.type !== 'crosshair' && shape.type !== 'circle-ring'
        ? `fill="${escapeXml(shape.fillColor)}" fill-opacity="${shape.fillOpacity}"`
        : 'fill="none"';
    body.push(
      `<path d="${getShapePathSvg(shape.type)}" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${shape.rotation}) scale(${sc.toFixed(3)})" ` +
        `${fillAttr} stroke="${escapeXml(shape.strokeColor)}" stroke-width="${shape.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"` +
        `${shape.glowBlur > 0 ? ` filter="url(#${filterId})"` : ''} />`
    );
  });

  const addSvgText = (layer: LogoTextLayerConfig, id: string) => {
    const display = applyTextCase(layer.text, layer.textCase);
    if (!layer.visible || !display.trim()) return;
    const x = (layer.x / 100) * width;
    const y = (layer.y / 100) * height;
    const size = Math.max(10, layer.fontSize * unit);
    let fill = escapeXml(layer.solidColor || '#FFFFFF');
    if (layer.fillMode === 'gradient') {
      defs.push(
        `<linearGradient id="${id}-grad" x1="0%" y1="0%" x2="0%" y2="100%">` +
          `<stop offset="0%" stop-color="${escapeXml(layer.gradientStart)}" />` +
          `<stop offset="100%" stop-color="${escapeXml(layer.gradientEnd)}" />` +
          `</linearGradient>`
      );
      fill = `url(#${id}-grad)`;
    }
    body.push(
      `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" ` +
        `font-family="${escapeXml(layer.fontFamily)}, sans-serif" font-size="${size.toFixed(1)}" font-weight="${layer.fontWeight}" ` +
        `letter-spacing="${(layer.letterSpacing * unit).toFixed(1)}" fill="${fill}" ` +
        `stroke="${escapeXml(layer.strokeColor)}" stroke-width="${(layer.strokeWidth * unit * 1.6).toFixed(1)}" paint-order="stroke fill" ` +
        `transform="rotate(${layer.rotation} ${x.toFixed(1)} ${y.toFixed(1)})">${escapeXml(display)}</text>`
    );
  };

  addSvgText(doc.brandText, 'brand');
  addSvgText(doc.taglineText, 'tagline');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    defs.length ? `<defs>${defs.join('')}</defs>` : '',
    body.join(''),
    `</svg>`,
  ].join('');
}

export async function generateCompactThumbnail(doc: LogoCanvasDocument): Promise<string | null> {
  try {
    const canvas = await renderLogoDocumentToCanvas(doc, 320, 320, false);
    return canvas.toDataURL('image/webp', 0.8);
  } catch {
    return null;
  }
}

export async function exportLogoFile(
  doc: LogoCanvasDocument,
  options: LogoExportOptions
): Promise<{ fileName: string; mimeType: string; width: number; height: number }> {
  const { width, height } = resolveExportDimensions(
    options.preset,
    options.width,
    options.height,
    options.scale
  );
  const safeSlug = (doc.brandText.text || doc.title || 'faiza-mascot-logo')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'faiza-logo';

  if (options.format === 'svg') {
    const svgString = buildTrueVectorSvg(doc, width, height);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${safeSlug}-${width}x${height}.svg`);
    return { fileName: `${safeSlug}-${width}x${height}.svg`, mimeType: 'image/svg+xml', width, height };
  }

  const transparent = options.format === 'transparent-png' || options.transparentBg;
  const canvas = await renderLogoDocumentToCanvas(doc, width, height, transparent);

  const mimeMap = {
    png: 'image/png',
    'transparent-png': 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
  } as const;
  const extMap = {
    png: 'png',
    'transparent-png': 'png',
    jpg: 'jpg',
    webp: 'webp',
  } as const;

  const mimeType = mimeMap[options.format];
  const ext = extMap[options.format];
  const quality = options.format === 'jpg' ? Math.max(0.6, Math.min(1, options.jpgQuality)) : 0.94;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Export encoder failed.'))),
      mimeType,
      quality
    );
  });

  const fileName = `${safeSlug}-${width}x${height}.${ext}`;
  triggerDownload(blob, fileName);
  return { fileName, mimeType, width, height };
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
