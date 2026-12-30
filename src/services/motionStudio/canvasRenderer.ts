import type {
  MotionCaptionSegment,
  MotionCaptionStyle,
  MotionExportFormat,
  MotionExportQuality,
  MotionExportResolution,
  MotionGraphicItem,
  MotionProject,
  MotionSfxId,
} from '../../types/motionStudio.ts';
import type { MotionEasingName, MotionKeyframe } from '../../types/creativeCatalog.ts';
import { MOTION_COLOR_GRADES, buildWordTimings, resolveCanvasDimensions } from './presets.ts';
import { transcodeBlobToGif, transcodeBlobToMp4 } from './motionClient.ts';

function hexToRgba(hex: string, alpha: number): string {
  const clean = String(hex || '#000000').replace('#', '').trim();
  if (clean.length !== 6 && clean.length !== 3) {
    return `rgba(5,7,11,${Math.max(0, Math.min(1, alpha))})`;
  }
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function applyMotionEasing(t: number, name: MotionEasingName = 'easeInOut'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (name) {
    case 'linear':
      return x;
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOutQuart':
      return x < 0.5 ? 8 * Math.pow(x, 4) : 1 - Math.pow(-2 * x + 2, 4) / 2;
    case 'spring':
      return 1 - Math.cos(x * Math.PI * 2.5) * Math.exp(-x * 5);
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) { const k = x - 1.5 / d1; return n1 * k * k + 0.75; }
      if (x < 2.5 / d1) { const k = x - 2.25 / d1; return n1 * k * k + 0.9375; }
      const k = x - 2.625 / d1;
      return n1 * k * k + 0.984375;
    }
    case 'cinematicSlow':
      return x * x * x * (x * (x * 6 - 15) + 10);
    case 'snapFast':
      return 1 - Math.pow(1 - x, 5);
    case 'easeInOut':
    default:
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

function interpolateKeyframes(
  keyframes: MotionKeyframe[] | undefined,
  timeSec: number,
  fallback: { x: number; y: number; scale: number; rotation: number; opacity: number }
): { x: number; y: number; scale: number; rotation: number; opacity: number } {
  if (!keyframes || keyframes.length === 0) return fallback;
  const sorted = [...keyframes].sort((a, b) => a.timeSec - b.timeSec);
  if (timeSec <= sorted[0].timeSec) return sorted[0];
  if (timeSec >= sorted[sorted.length - 1].timeSec) return sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
      const span = Math.max(0.0001, b.timeSec - a.timeSec);
      const p = applyMotionEasing((timeSec - a.timeSec) / span, b.easing);
      return {
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        scale: a.scale + (b.scale - a.scale) * p,
        rotation: a.rotation + (b.rotation - a.rotation) * p,
        opacity: a.opacity + (b.opacity - a.opacity) * p,
      };
    }
  }
  return fallback;
}

function drawV2Atmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: MotionProject,
  timeSec: number
) {
  const atm = project.atmosphere;
  if (!atm) return;
  const unit = Math.min(width, height) / 1080;
  const beatHz = Math.max(60, Math.min(180, atm.beatBpm || 110)) / 60;
  const beatPulse = atm.audioReactive ? Math.pow(0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * beatHz), 3) : 0;

  // Atmospheric gradient backdrop enhancement
  ctx.save();
  if (atm.bgStyle === 'crimson_pulse') {
    const g = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.72);
    g.addColorStop(0, `rgba(220,38,38,${0.18 + beatPulse * 0.14})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  } else if (atm.bgStyle === 'gold_luxury') {
    const g = ctx.createRadialGradient(width * 0.5, height * 0.35, 10, width * 0.5, height * 0.35, Math.max(width, height) * 0.7);
    g.addColorStop(0, `rgba(234,179,8,${0.14 + beatPulse * 0.08})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  } else if (atm.bgStyle === 'aurora_wave') {
    const shift = Math.sin(timeSec * 0.8) * width * 0.15;
    const g = ctx.createRadialGradient(width * 0.5 + shift, height * 0.32, 30, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    g.addColorStop(0, `rgba(0,245,160,${0.16 + beatPulse * 0.08})`);
    g.addColorStop(0.5, 'rgba(139,92,246,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  } else if (atm.bgStyle === 'neon_grid' || atm.bgStyle === 'cyber_scanlines') {
    ctx.strokeStyle = atm.bgStyle === 'neon_grid' ? 'rgba(34,211,238,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.lineWidth = Math.max(1, unit);
    const step = atm.bgStyle === 'neon_grid' ? Math.max(48, Math.round(72 * unit)) : Math.max(6, Math.round(8 * unit));
    const scroll = (timeSec * 28 * unit) % step;
    for (let y = scroll; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    if (atm.bgStyle === 'neon_grid') {
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    }
  } else if (atm.bgStyle === 'news_studio_bars') {
    ctx.fillStyle = 'rgba(220,38,38,0.14)';
    ctx.fillRect(0, height * 0.82, width, height * 0.04);
    ctx.fillStyle = 'rgba(250,204,21,0.12)';
    ctx.fillRect(0, height * 0.86, width, height * 0.015);
  }

  // Soft smoke/dust haze blobs
  if (atm.smokeDust) {
    for (let i = 0; i < 3; i++) {
      const sx = ((i * 0.37 + timeSec * 0.025 * (i % 2 === 0 ? 1 : -1)) % 1.2) * width - width * 0.1;
      const sy = height * (0.28 + i * 0.24) + Math.sin(timeSec * 0.6 + i) * 35 * unit;
      const sr = 280 * unit;
      const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, sr);
      sg.addColorStop(0, 'rgba(255,255,255,0.055)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
  }

  // Deterministic particles (no flicker!)
  if (atm.particles !== 'none' && atm.particleDensity > 0) {
    const count = Math.min(80, Math.max(8, Math.round(atm.particleDensity * 0.7)));
    for (let i = 0; i < count; i++) {
      const seedA = Math.sin(i * 12.9898) * 43758.5453;
      const rx = seedA - Math.floor(seedA);
      const seedB = Math.sin(i * 78.233) * 24634.6345;
      const ry = seedB - Math.floor(seedB);
      const speed = 0.04 + (i % 5) * 0.018;
      const px = ((rx + Math.sin(timeSec * 0.4 + i) * 0.03 + 1) % 1) * width;
      const py =
        atm.particles === 'snow' || atm.particles === 'matrix'
          ? ((ry + timeSec * speed) % 1) * height
          : ((ry - timeSec * speed + 10) % 1) * height;
      const size =
        atm.particles === 'bokeh'
          ? (14 + (i % 4) * 9) * unit * (1 + beatPulse * 0.25)
          : (2 + (i % 3) * 1.8) * unit;
      ctx.globalAlpha = atm.particles === 'bokeh' ? 0.14 : 0.48 + beatPulse * 0.2;
      ctx.fillStyle =
        atm.particles === 'sparks' || atm.particles === 'embers'
          ? '#FBBF24'
          : atm.particles === 'matrix'
            ? '#00F5A0'
            : atm.particles === 'bokeh'
              ? '#22D3EE'
              : '#FFFFFF';
      if (atm.particles === 'matrix') {
        ctx.fillRect(px, py, size * 0.8, size * 5.2);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Geometric motion shapes
  if (atm.shapes !== 'none') {
    ctx.strokeStyle = `rgba(34,211,238,${0.18 + beatPulse * 0.16})`;
    ctx.lineWidth = Math.max(1.5, 2.5 * unit);
    if (atm.shapes === 'rings' || atm.shapes === 'globe_arcs') {
      const rBase = Math.min(width, height) * (0.28 + beatPulse * 0.04);
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.5, rBase, timeSec * 0.4, timeSec * 0.4 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,245,160,0.14)';
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.5, rBase * 1.24, -timeSec * 0.3, -timeSec * 0.3 + Math.PI * 1.2);
      ctx.stroke();
    } else if (atm.shapes === 'brackets') {
      const pad = 64 * unit;
      const len = 54 * unit;
      ctx.beginPath();
      ctx.moveTo(pad, pad + len); ctx.lineTo(pad, pad); ctx.lineTo(pad + len, pad);
      ctx.moveTo(width - pad - len, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + len);
      ctx.moveTo(pad, height - pad - len); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + len, height - pad);
      ctx.moveTo(width - pad - len, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - len);
      ctx.stroke();
    } else if (atm.shapes === 'stripes') {
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#00F5A0';
      const offset = (timeSec * 60 * unit) % (120 * unit);
      for (let x = -height + offset; x < width + height; x += 120 * unit) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 28 * unit, 0); ctx.lineTo(x - 160 * unit, height); ctx.lineTo(x - 188 * unit, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Diagonal cinematic light streak sweep
  if (atm.lightStreaks) {
    const sweepX = (((timeSec * 0.32) % 1.8) - 0.4) * width;
    const lg = ctx.createLinearGradient(sweepX - 180 * unit, 0, sweepX + 180 * unit, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, `rgba(255,255,255,${0.12 + beatPulse * 0.08})`);
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.35);
    ctx.translate(-width / 2, -height / 2);
    ctx.fillRect(sweepX - 180 * unit, -height * 0.5, 360 * unit, height * 2);
    ctx.restore();
  }

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function buildCombinedFilter(project: MotionProject): string {
  const grade = MOTION_COLOR_GRADES.find((g) => g.id === project.effects.colorGrade);
  const parts: string[] = [];
  if (project.effects.brightness !== 100) parts.push(`brightness(${project.effects.brightness}%)`);
  if (project.effects.contrast !== 100) parts.push(`contrast(${project.effects.contrast}%)`);
  if (project.effects.saturation !== 100) parts.push(`saturate(${project.effects.saturation}%)`);
  if (project.effects.blur > 0) parts.push(`blur(${project.effects.blur}px)`);
  if (grade?.filterCss) parts.push(grade.filterCss);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  width: number,
  height: number,
  project: MotionProject,
  timeSec: number
) {
  // Rich dark studio backdrop even before video is imported
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#070B12');
  bgGrad.addColorStop(0.5, '#0B1220');
  bgGrad.addColorStop(1, '#05070B');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    // Subtle decorative aurora grid when empty
    const rad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.4,
      width * 0.05,
      width * 0.5,
      height * 0.4,
      width * 0.72
    );
    rad.addColorStop(0, 'rgba(0,245,160,0.14)');
    rad.addColorStop(0.55, 'rgba(0,217,255,0.06)');
    rad.addColorStop(1, 'rgba(5,7,11,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    const step = Math.max(40, Math.round(width / 12));
    for (let x = 0; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const videoAspect = vw / vh;
  const canvasAspect = width / height;
  const filterStr = buildCombinedFilter(project);

  // Transition progress near start/end of timeline or scene markers
  const tDur = Math.max(0.15, project.effects.transitionDurationSec || 0.45);
  let trAlpha = 1;
  let trScale = 1;
  let trOffsetX = 0;
  let flashOverlay = 0;

  if (project.effects.transition !== 'none') {
    const startProg = Math.min(1, timeSec / tDur);
    const endProg = Math.min(1, Math.max(0, project.durationSec - timeSec) / tDur);
    const edge = Math.min(startProg, endProg);
    if (edge < 1) {
      if (project.effects.transition === 'fade') trAlpha = edge;
      if (project.effects.transition === 'zoom') trScale = 1 + (1 - edge) * 0.16;
      if (project.effects.transition === 'slide') trOffsetX = (1 - edge) * (timeSec < tDur ? -width * 0.18 : width * 0.18);
      if (project.effects.transition === 'flash') flashOverlay = Math.pow(1 - edge, 2) * 0.85;
    }
  }

  // Blurred ambient fill when aspect ratios differ and backgroundBlur is on
  if (project.effects.smartCropFit === 'contain' && project.effects.backgroundBlur) {
    ctx.save();
    let bw = width;
    let bh = height;
    if (videoAspect > canvasAspect) {
      bw = height * videoAspect;
    } else {
      bh = width / videoAspect;
    }
    const bx = (width - bw) / 2;
    const by = (height - bh) / 2;
    ctx.filter = `blur(${Math.max(8, project.effects.backgroundBlurStrength)}px) brightness(0.62) saturate(1.15)`;
    ctx.drawImage(video, bx, by, bw, bh);
    ctx.restore();
  }

  // Compute main video rect
  let dw = width;
  let dh = height;
  if (project.effects.smartCropFit === 'cover') {
    if (videoAspect > canvasAspect) {
      dw = height * videoAspect;
    } else {
      dh = width / videoAspect;
    }
  } else {
    if (videoAspect > canvasAspect) {
      dh = width / videoAspect;
    } else {
      dw = height * videoAspect;
    }
  }

  // V2 Camera zoom / pan / shake / parallax transform
  const cam = project.camera;
  const dur = Math.max(0.5, project.durationSec || 1);
  const normT = applyMotionEasing(Math.min(1, Math.max(0, timeSec / dur)), project.easing || 'easeInOut');
  const camScale = cam ? cam.zoomFrom + (cam.zoomTo - cam.zoomFrom) * normT : 1;
  const camPanX = cam ? ((cam.panX / 100) * width * (normT - 0.5)) : 0;
  const camPanY = cam ? ((cam.panY / 100) * height * (normT - 0.5)) : 0;
  const shakeX = cam && cam.shakeIntensity > 0 ? Math.sin(timeSec * 37) * cam.shakeIntensity * 1.4 : 0;
  const shakeY = cam && cam.shakeIntensity > 0 ? Math.cos(timeSec * 41) * cam.shakeIntensity * 1.1 : 0;

  ctx.save();
  ctx.globalAlpha = trAlpha;
  ctx.translate(width / 2 + trOffsetX + camPanX + shakeX, height / 2 + camPanY + shakeY);
  ctx.scale(trScale * camScale, trScale * camScale);
  ctx.filter = filterStr;
  ctx.drawImage(video, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  // Optional color grade tint
  const grade = MOTION_COLOR_GRADES.find((g) => g.id === project.effects.colorGrade);
  if (grade?.tint) {
    ctx.fillStyle = grade.tint;
    ctx.fillRect(0, 0, width, height);
  }

  // Vignette
  if (project.effects.vignette > 0) {
    const vRad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.75
    );
    vRad.addColorStop(0, 'rgba(0,0,0,0)');
    vRad.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, project.effects.vignette * 0.9)})`);
    ctx.fillStyle = vRad;
    ctx.fillRect(0, 0, width, height);
  }

  if (flashOverlay > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${flashOverlay})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawMotionGraphic(
  ctx: CanvasRenderingContext2D,
  item: MotionGraphicItem,
  width: number,
  height: number,
  timeSec: number
) {
  if (item.hidden) return;
  if (timeSec < item.startSec || timeSec > item.endSec) return;
  const elapsed = timeSec - item.startSec;
  const remaining = item.endSec - timeSec;
  const inDur = 0.28;
  const outDur = 0.22;
  const inP = Math.min(1, elapsed / inDur);
  const outP = Math.min(1, remaining / outDur);
  const unit = Math.min(width, height) / 1080;

  const kf = interpolateKeyframes(item.keyframes, timeSec, {
    x: item.x,
    y: item.y,
    scale: item.scale,
    rotation: item.rotation,
    opacity: item.opacity,
  });

  let alpha = kf.opacity * Math.min(inP, outP);
  let scale = kf.scale;
  let offsetX = 0;
  let offsetY = 0;

  if (item.animation === 'slide') {
    offsetY = (1 - easeOutBack(inP)) * 60 * unit;
  } else if (item.animation === 'pop') {
    scale *= Math.max(0.2, easeOutBack(inP));
  } else if (item.animation === 'zoom') {
    scale *= 0.7 + 0.3 * inP;
  } else if (item.animation === 'pulse') {
    scale *= 1 + Math.sin(elapsed * 6) * 0.045;
  }

  const cx = (kf.x / 100) * width + offsetX;
  const cy = (kf.y / 100) * height + offsetY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(cx, cy);
  ctx.rotate((kf.rotation * Math.PI) / 180);
  ctx.scale(scale, scale);

  if (item.type === 'bg_overlay') {
    const grad = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
    grad.addColorStop(0, hexToRgba(item.accentColor, 0.24));
    grad.addColorStop(1, hexToRgba(item.secondaryColor, 0.24));
    ctx.fillStyle = grad;
    ctx.fillRect(-width, -height, width * 2, height * 2);
    ctx.restore();
    return;
  }

  if (item.type === 'shape') {
    const r = 150 * unit;
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, hexToRgba(item.accentColor, 0.55));
    grad.addColorStop(1, hexToRgba(item.secondaryColor, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (item.type === 'highlight_box') {
    const bw = 420 * unit;
    const bh = 220 * unit;
    drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 22 * unit);
    ctx.strokeStyle = item.accentColor;
    ctx.lineWidth = 6 * unit;
    ctx.shadowColor = item.accentColor;
    ctx.shadowBlur = 22 * unit;
    ctx.stroke();
    if (item.text) {
      ctx.font = `700 ${26 * unit}px Outfit, sans-serif`;
      ctx.fillStyle = item.accentColor;
      ctx.textAlign = 'center';
      ctx.fillText(item.text, 0, -bh / 2 - 14 * unit);
    }
    ctx.restore();
    return;
  }

  if (item.type === 'sticker') {
    ctx.font = `700 ${120 * unit}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18 * unit;
    ctx.fillText(item.text || 'HOT', 0, 0);
    ctx.restore();
    return;
  }

  if (item.type === 'arrow') {
    ctx.strokeStyle = item.accentColor;
    ctx.fillStyle = item.accentColor;
    ctx.lineWidth = 10 * unit;
    ctx.lineCap = 'round';
    ctx.shadowColor = item.accentColor;
    ctx.shadowBlur = 18 * unit;
    ctx.beginPath();
    ctx.moveTo(-110 * unit, -60 * unit);
    ctx.lineTo(15 * unit, 20 * unit);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28 * unit, 28 * unit);
    ctx.lineTo(-10 * unit, 26 * unit);
    ctx.lineTo(10 * unit, -8 * unit);
    ctx.closePath();
    ctx.fill();
    if (item.text) {
      ctx.shadowBlur = 0;
      ctx.font = `800 ${28 * unit}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(item.text, -90 * unit, -82 * unit);
    }
    ctx.restore();
    return;
  }

  if (item.type === 'intro' || item.type === 'outro') {
    const cw = Math.min(width * 0.88, 920 * unit);
    const ch = 260 * unit;
    drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, 28 * unit);
    ctx.fillStyle = 'rgba(5,7,11,0.86)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(item.accentColor, 0.7);
    ctx.lineWidth = 3 * unit;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const grad = ctx.createLinearGradient(-cw * 0.35, 0, cw * 0.35, 0);
    grad.addColorStop(0, item.accentColor);
    grad.addColorStop(1, item.secondaryColor);
    ctx.fillStyle = grad;
    ctx.font = `800 ${54 * unit}px Outfit, "Noto Sans Bengali", sans-serif`;
    ctx.fillText(item.text || 'FAIZA MOTION', 0, item.subtext ? -24 * unit : 0);
    if (item.subtext) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = `500 ${28 * unit}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
      ctx.fillText(item.subtext, 0, 42 * unit);
    }
    ctx.restore();
    return;
  }

  if (item.type === 'logo') {
    ctx.font = `800 ${32 * unit}px Outfit, sans-serif`;
    const label = item.text || 'FAIZA';
    const tw = ctx.measureText(label).width;
    const padX = 20 * unit;
    drawRoundedRect(ctx, -tw / 2 - padX, -26 * unit, tw + padX * 2, 52 * unit, 14 * unit);
    ctx.fillStyle = 'rgba(5,7,11,0.68)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(item.accentColor, 0.65);
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
    ctx.fillStyle = item.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1 * unit);
    ctx.restore();
    return;
  }

  if (item.type === 'subscribe' || item.type === 'follow') {
    const label = item.text || (item.type === 'subscribe' ? 'SUBSCRIBE' : 'FOLLOW');
    ctx.font = `800 ${36 * unit}px Outfit, sans-serif`;
    const tw = Math.max(ctx.measureText(label).width, 190 * unit);
    const pw = tw + 80 * unit;
    const ph = item.subtext ? 98 * unit : 72 * unit;
    drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, 999 * unit);
    ctx.fillStyle = item.accentColor;
    ctx.shadowColor = hexToRgba(item.accentColor, 0.55);
    ctx.shadowBlur = 24 * unit;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, item.subtext ? -12 * unit : 0);
    if (item.subtext) {
      ctx.font = `600 ${20 * unit}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(item.subtext, 0, 22 * unit);
    }
    ctx.restore();
    return;
  }

  if (item.type === 'lower_third' || item.type === 'name_tag' || item.type === 'callout') {
    const title = item.text || item.label;
    ctx.font = `800 ${36 * unit}px Outfit, "Noto Sans Bengali", sans-serif`;
    const titleW = ctx.measureText(title).width;
    ctx.font = `500 ${22 * unit}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
    const subW = item.subtext ? ctx.measureText(item.subtext).width : 0;
    const pw = Math.max(titleW, subW, 200 * unit) + 64 * unit;
    const ph = item.subtext ? 104 * unit : 70 * unit;

    drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, 18 * unit);
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(item.accentColor, 0.72);
    ctx.lineWidth = 2.5 * unit;
    ctx.stroke();

    // Accent dot marker (clean, no bulky border)
    ctx.fillStyle = item.accentColor;
    ctx.beginPath();
    ctx.arc(-pw / 2 + 22 * unit, item.subtext ? -14 * unit : 0, 6 * unit, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${36 * unit}px Outfit, "Noto Sans Bengali", sans-serif`;
    ctx.fillText(title, -pw / 2 + 40 * unit, item.subtext ? -14 * unit : 0);
    if (item.subtext) {
      ctx.fillStyle = hexToRgba('#FFFFFF', 0.74);
      ctx.font = `500 ${22 * unit}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
      ctx.fillText(item.subtext, -pw / 2 + 40 * unit, 24 * unit);
    }
    ctx.restore();
    return;
  }

  // animated_text default
  ctx.font = `800 ${54 * unit}px Outfit, "Noto Sans Bengali", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 18 * unit;
  ctx.fillStyle = item.accentColor;
  ctx.fillText(item.text || 'KEY TAKEAWAY', 0, 0);
  ctx.restore();
}

function drawCaptionSegment(
  ctx: CanvasRenderingContext2D,
  caption: MotionCaptionSegment,
  style: MotionCaptionStyle,
  width: number,
  height: number,
  timeSec: number,
  mode: 'word' | 'sentence'
) {
  const unit = Math.min(width, height) / 1080;
  const fontSize = Math.max(18, Math.round(style.fontSize * unit * 1.12));
  const lineH = fontSize * Math.max(1.05, style.lineSpacing || 1.2);
  const words = caption.words && caption.words.length > 0
    ? caption.words
    : buildWordTimings(caption.text, caption.startSec, caption.endSec);

  if (words.length === 0) return;

  const formatWord = (w: string) => (style.uppercase ? w.toUpperCase() : w);

  // Determine active word index
  let activeIdx = words.findIndex((w) => timeSec >= w.startSec && timeSec < w.endSec);
  if (activeIdx < 0) {
    activeIdx = timeSec >= words[words.length - 1].startSec ? words.length - 1 : 0;
  }

  // Chunk into lines (word mode focuses tighter groups around active word)
  const maxPerLine = Math.max(1, Math.min(10, style.maxWordsPerLine || 4));
  let displayWords = words.map((w, idx) => ({ ...w, idx }));
  if (mode === 'word' && words.length > maxPerLine * 2) {
    const groupSize = maxPerLine;
    const groupIdx = Math.floor(activeIdx / groupSize);
    const sliceStart = groupIdx * groupSize;
    displayWords = displayWords.slice(sliceStart, sliceStart + groupSize);
  }

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px "${style.fontFamily}", "Noto Sans Bengali", Outfit, sans-serif`;
  ctx.textBaseline = 'middle';

  // Wrap into lines constrained to width * 0.86
  const maxLineWidth = width * 0.86;
  const spaceW = ctx.measureText(' ').width * 1.15;
  const lines: Array<typeof displayWords> = [];
  let curLine: typeof displayWords = [];
  let curW = 0;

  for (const w of displayWords) {
    const label = formatWord(w.word);
    const ww = ctx.measureText(label).width;
    if (
      curLine.length > 0 &&
      (curLine.length >= maxPerLine || curW + spaceW + ww > maxLineWidth)
    ) {
      lines.push(curLine);
      curLine = [w];
      curW = ww;
    } else {
      curLine.push(w);
      curW += (curLine.length > 1 ? spaceW : 0) + ww;
    }
  }
  if (curLine.length > 0) lines.push(curLine);

  const segElapsed = Math.max(0, timeSec - caption.startSec);
  const animDur = Math.max(0.08, style.animationDurationSec || 0.24);
  const segP = Math.min(1, segElapsed / animDur);

  const activeWord = words[activeIdx];
  const wordElapsed = activeWord ? Math.max(0, timeSec - activeWord.startSec) : 0;
  const wordP = Math.min(1, wordElapsed / Math.max(0.08, Math.min(animDur, 0.22)));

  // Segment-level animation transforms
  let tx = (style.positionX / 100) * width;
  let ty = (style.positionY / 100) * height;
  let scale = 1;
  let rot = 0;
  let alpha = 1;

  switch (style.animation) {
    case 'pop_up':
      scale = 0.72 + 0.28 * easeOutBack(segP);
      alpha = Math.min(1, segP * 1.6);
      break;
    case 'bounce':
      ty += -Math.abs(Math.sin(wordP * Math.PI)) * 18 * unit;
      scale = 0.94 + 0.1 * Math.sin(wordP * Math.PI);
      break;
    case 'zoom_in':
      scale = 0.8 + 0.2 * segP;
      break;
    case 'zoom_out':
      scale = 1.24 - 0.24 * segP;
      break;
    case 'shake':
      tx += Math.sin(timeSec * 48) * 5 * unit * (1 - segP * 0.45);
      ty += Math.cos(timeSec * 42) * 3 * unit * (1 - segP * 0.45);
      break;
    case 'slide_in':
      ty += (1 - easeOutBack(segP)) * 42 * unit;
      alpha = Math.min(1, segP * 1.4);
      break;
    case 'elastic':
      scale = 0.65 + 0.35 * easeOutBack(segP);
      break;
    case 'rotate':
      rot = ((1 - easeOutBack(segP)) * -5 * Math.PI) / 180;
      break;
    case 'dynamic_scale':
      scale = 1 + Math.sin(wordP * Math.PI) * 0.08;
      break;
    case 'viral_punch':
      scale = segP < 1 ? 1.18 - 0.18 * segP : 1 + Math.sin(wordP * Math.PI) * 0.06;
      break;
    default:
      break;
  }

  ctx.translate(tx, ty);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const totalTextH = lines.length * lineH;
  let widest = 0;
  for (const line of lines) {
    const lw =
      line.reduce((acc, w) => acc + ctx.measureText(formatWord(w.word)).width, 0) +
      Math.max(0, line.length - 1) * spaceW;
    if (lw > widest) widest = lw;
  }

  // Optional caption card background & border
  if (style.backgroundOpacity > 0.01 || style.borderWidth > 0) {
    const padX = 28 * unit;
    const padY = 18 * unit;
    drawRoundedRect(
      ctx,
      -widest / 2 - padX,
      -totalTextH / 2 - padY,
      widest + padX * 2,
      totalTextH + padY * 2,
      Math.max(0, style.borderRadius * unit)
    );
    if (style.backgroundOpacity > 0.01) {
      ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
      ctx.fill();
    }
    if (style.borderWidth > 0) {
      ctx.strokeStyle = style.borderColor;
      ctx.lineWidth = Math.max(1, style.borderWidth * unit);
      ctx.stroke();
    }
  }

  // Speaker prefix when available
  if (caption.speaker) {
    ctx.save();
    ctx.font = `700 ${Math.max(13, Math.round(22 * unit))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = style.highlightColor;
    ctx.textAlign = 'center';
    ctx.fillText(caption.speaker, 0, -totalTextH / 2 - 28 * unit);
    ctx.restore();
  }

  // Typewriter reveal fraction
  const totalChars = displayWords.reduce((s, w) => s + w.word.length, 0);
  const segDuration = Math.max(0.25, caption.endSec - caption.startSec);
  const revealedChars =
    style.animation === 'typewriter'
      ? Math.max(1, Math.ceil(((timeSec - caption.startSec) / Math.min(segDuration, 1.4)) * totalChars))
      : Infinity;
  let charsConsumed = 0;

  // Draw each line word by word
  lines.forEach((line, li) => {
    const lw =
      line.reduce((acc, w) => acc + ctx.measureText(formatWord(w.word)).width, 0) +
      Math.max(0, line.length - 1) * spaceW;
    let cursorX = -lw / 2;
    const ly = -totalTextH / 2 + li * lineH + lineH / 2;

    line.forEach((w) => {
      const fullLabel = formatWord(w.word);
      const ww = ctx.measureText(fullLabel).width;
      const isCurrent = w.idx === activeIdx;

      let renderText = fullLabel;
      if (style.animation === 'typewriter') {
        const allow = Math.max(0, revealedChars - charsConsumed);
        renderText = fullLabel.slice(0, allow);
        charsConsumed += w.word.length;
        if (!renderText) {
          cursorX += ww + spaceW;
          return;
        }
      }

      const wordCx = cursorX + ww / 2;
      let wScale = 1;
      if (isCurrent && ['kinetic_word', 'emphasis', 'viral_punch', 'karaoke', 'bounce', 'elastic'].includes(style.animation)) {
        wScale = style.animation === 'emphasis' ? 1.18 : 1.09;
      }

      ctx.save();
      ctx.translate(wordCx, ly);
      ctx.scale(wScale, wScale);
      ctx.textAlign = 'center';

      // Active glow or neon effect
      const glowAmt =
        style.animation === 'neon'
          ? Math.max(18, style.glowIntensity)
          : style.animation === 'glow'
            ? Math.max(12, style.glowIntensity) * (0.7 + 0.3 * Math.sin(timeSec * 5))
            : isCurrent
              ? style.glowIntensity
              : style.glowIntensity * 0.35;

      // 3D extrude shadow layers
      if (style.animation === 'text_3d') {
        ctx.fillStyle = '#090D14';
        for (let d = 5; d >= 1; d--) {
          ctx.fillText(renderText, d * 2.2 * unit, d * 2.2 * unit);
        }
      }

      if (style.strokeWidth > 0) {
        ctx.lineJoin = 'round';
        ctx.strokeStyle = style.strokeColor || '#000000';
        ctx.lineWidth = Math.max(1, style.strokeWidth * unit * 1.45);
        ctx.shadowColor = style.shadowColor || 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = style.shadowBlur * unit;
        ctx.strokeText(renderText, 0, 0);
      }

      if (glowAmt > 0) {
        ctx.shadowColor = isCurrent ? style.highlightColor : style.glowColor || style.highlightColor;
        ctx.shadowBlur = glowAmt * unit * 1.4;
      } else if (style.shadowBlur > 0) {
        ctx.shadowColor = style.shadowColor || 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = style.shadowBlur * unit;
      }

      // Fill ink (highlight active word, gradient, or solid)
      const isHighlighted =
        isCurrent &&
        ['karaoke', 'kinetic_word', 'pop_up', 'bounce', 'emphasis', 'viral_punch', 'elastic', 'neon', 'dynamic_scale'].includes(
          style.animation
        );
      if (style.gradientColors && !isHighlighted) {
        const shift = style.animation === 'gradient' ? Math.sin(timeSec * 2.4) * ww * 0.35 : 0;
        const grad = ctx.createLinearGradient(-ww / 2 + shift, 0, ww / 2 + shift, 0);
        grad.addColorStop(0, style.gradientColors[0]);
        grad.addColorStop(1, style.gradientColors[1]);
        ctx.fillStyle = grad;
      } else if (style.animation === 'gradient' && !isHighlighted) {
        const grad = ctx.createLinearGradient(-ww / 2, 0, ww / 2, 0);
        grad.addColorStop(0, '#00F5A0');
        grad.addColorStop(1, '#9B72FF');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = isHighlighted ? style.highlightColor : style.color;
      }

      ctx.fillText(renderText, 0, 0);
      ctx.restore();

      cursorX += ww + spaceW;
    });
  });

  ctx.restore();
}

export function renderMotionFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  video: HTMLVideoElement | null;
  project: MotionProject;
  timeSec: number;
}): void {
  const { ctx, width, height, video, project, timeSec } = params;
  drawVideoFrame(ctx, video, width, height, project, timeSec);
  drawV2Atmosphere(ctx, width, height, project, timeSec);

  // Render motion graphics layer
  for (const item of project.graphics) {
    drawMotionGraphic(ctx, item, width, height, timeSec);
  }

  // Render active caption layer
  const activeCaption = project.captions.find(
    (c) => timeSec >= c.startSec && timeSec <= c.endSec
  );
  if (activeCaption) {
    const mergedStyle: MotionCaptionStyle = activeCaption.styleOverride
      ? { ...project.captionStyle, ...activeCaption.styleOverride }
      : project.captionStyle;
    drawCaptionSegment(
      ctx,
      activeCaption,
      mergedStyle,
      width,
      height,
      timeSec,
      project.captionMode
    );
  }
}

function scheduleSfxOnAudioContext(
  ctx: AudioContext,
  destination: AudioNode,
  sfxId: MotionSfxId,
  startAt: number,
  volume: number
) {
  const master = ctx.createGain();
  master.gain.value = Math.max(0.02, Math.min(1, volume));
  master.connect(destination);

  if (sfxId === 'whoosh') {
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, startAt);
    filter.frequency.exponentialRampToValueAtTime(2200, startAt + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.7, startAt + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.45);
    src.connect(filter).connect(gain).connect(master);
    src.start(startAt);
    src.stop(startAt + 0.45);
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = sfxId === 'click' ? 'square' : sfxId === 'riser' ? 'sawtooth' : 'sine';
    const f0 = sfxId === 'boom' ? 120 : sfxId === 'ding' ? 1318 : sfxId === 'click' ? 1600 : 280;
    const f1 = sfxId === 'boom' ? 36 : sfxId === 'riser' ? 1200 : 140;
    const dur = sfxId === 'riser' ? 0.95 : sfxId === 'boom' ? 0.65 : sfxId === 'ding' ? 0.55 : 0.16;
    osc.frequency.setValueAtTime(f0, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), startAt + dur);
    gain.gain.setValueAtTime(0.65, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
    osc.connect(gain).connect(master);
    osc.start(startAt);
    osc.stop(startAt + dur);
  }
}

export interface ExportProgressUpdate {
  phase: 'rendering' | 'transcoding' | 'done';
  pct: number;
  label: string;
}

export async function exportMotionProject(params: {
  project: MotionProject;
  videoUrl: string | null;
  bgmUrl: string | null;
  resolution: MotionExportResolution;
  format: MotionExportFormat;
  fps: 24 | 30 | 60;
  quality: MotionExportQuality;
  signal: AbortSignal;
  onProgress: (update: ExportProgressUpdate) => void;
}): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const { project, videoUrl, bgmUrl, resolution, format, fps, quality, signal, onProgress } = params;
  const dims = resolveCanvasDimensions(project.aspectRatio, resolution);

  // Offscreen canvas for exact export resolution
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');

  // Dedicated playback elements so we don't fight the editor preview
  const video = videoUrl ? document.createElement('video') : null;
  if (video && videoUrl) {
    video.src = videoUrl;
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.volume = Math.max(0, Math.min(1, project.videoVolume));
    await new Promise<void>((resolve, reject) => {
      video.addEventListener('loadedmetadata', () => resolve(), { once: true });
      video.addEventListener('error', () => reject(new Error('Could not load source video for export.')), { once: true });
      video.load();
    });
  }

  const bgmAudio = bgmUrl ? document.createElement('audio') : null;
  if (bgmAudio && bgmUrl) {
    bgmAudio.src = bgmUrl;
    bgmAudio.crossOrigin = 'anonymous';
    bgmAudio.loop = true;
    bgmAudio.volume = Math.max(0, Math.min(1, project.bgmVolume));
    await new Promise<void>((resolve) => {
      bgmAudio.addEventListener('canplay', () => resolve(), { once: true });
      bgmAudio.addEventListener('error', () => resolve(), { once: true });
      bgmAudio.load();
    });
  }

  const stream = canvas.captureStream(fps);
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let audioCtx: AudioContext | null = null;

  if (AudioCtx) {
    try {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      if (video) {
        const vSrc = audioCtx.createMediaElementSource(video);
        const vGain = audioCtx.createGain();
        vGain.gain.value = Math.max(0, Math.min(2, project.videoVolume));
        vSrc.connect(vGain).connect(dest);
      }
      if (bgmAudio) {
        const bSrc = audioCtx.createMediaElementSource(bgmAudio);
        const bGain = audioCtx.createGain();
        bGain.gain.value = Math.max(0, Math.min(1.5, project.bgmVolume));
        bSrc.connect(bGain).connect(dest);
      }
      const baseTime = audioCtx.currentTime;
      for (const clip of project.audioClips) {
        if (clip.kind === 'sfx' && clip.sfxId) {
          scheduleSfxOnAudioContext(audioCtx, dest, clip.sfxId, baseTime + clip.startSec, clip.volume);
        }
      }
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      // Proceed video-only if AudioContext is blocked
    }
  }

  const preferredMimes =
    format === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const supportedMime =
    preferredMimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';

  const bitrateMap: Record<MotionExportQuality, number> = {
    draft: resolution === '4k' ? 12_000_000 : resolution === '1440p' ? 7_500_000 : resolution === '1080p' ? 4_500_000 : 2_200_000,
    standard: resolution === '4k' ? 22_000_000 : resolution === '1440p' ? 13_000_000 : resolution === '1080p' ? 8_000_000 : 4_000_000,
    high: resolution === '4k' ? 35_000_000 : resolution === '1440p' ? 20_000_000 : resolution === '1080p' ? 14_000_000 : 7_000_000,
  };

  const recorder = new MediaRecorder(stream, {
    ...(supportedMime ? { mimeType: supportedMime } : {}),
    videoBitsPerSecond: bitrateMap[quality],
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const durationSec = Math.max(0.5, project.durationSec);
  const cleanup = () => {
    try {
      video?.pause();
      if (video) video.src = '';
    } catch {
      // ignore
    }
    try {
      bgmAudio?.pause();
      if (bgmAudio) bgmAudio.src = '';
    } catch {
      // ignore
    }
    stream.getTracks().forEach((t) => t.stop());
    if (audioCtx) void audioCtx.close().catch(() => undefined);
  };

  const recordedBlob = await new Promise<Blob>((resolve, reject) => {
    let rafId = 0;
    const onAbort = () => {
      cancelAnimationFrame(rafId);
      if (recorder.state !== 'inactive') recorder.stop();
      cleanup();
      reject(new Error('Export cancelled.'));
    };

    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });

    recorder.onstop = () => {
      signal.removeEventListener('abort', onAbort);
      cleanup();
      resolve(new Blob(chunks, { type: supportedMime || 'video/webm' }));
    };
    recorder.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      cleanup();
      reject(new Error('MediaRecorder failed during export.'));
    };

    const startWallMs = performance.now();
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => undefined);
    }
    if (bgmAudio) {
      bgmAudio.currentTime = 0;
      void bgmAudio.play().catch(() => undefined);
    }
    recorder.start(250);

    const tick = () => {
      if (signal.aborted) return;
      const elapsedSec = video ? Math.max(video.currentTime, (performance.now() - startWallMs) / 1000) : (performance.now() - startWallMs) / 1000;
      const clampedT = Math.min(durationSec, elapsedSec);

      renderMotionFrame({
        ctx,
        width: dims.width,
        height: dims.height,
        video,
        project,
        timeSec: clampedT,
      });

      const pct = Math.min(99, Math.round((clampedT / durationSec) * (format === 'mp4' ? 60 : 99)));
      onProgress({
        phase: 'rendering',
        pct,
        label: `Rendering ${resolution.toUpperCase()} frame ${Math.round(clampedT * 10) / 10}s / ${Math.round(durationSec * 10) / 10}s`,
      });

      if (elapsedSec >= durationSec) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });

  const safeTitle = (project.title || 'faiza_motion')
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'faiza_motion';

  if (format === 'mp4' && !recordedBlob.type.includes('mp4')) {
    onProgress({ phase: 'transcoding', pct: 62, label: 'Encoding H.264 / AAC MP4 via FFmpeg…' });
    const mp4Blob = await transcodeBlobToMp4({
      blob: recordedBlob,
      title: safeTitle,
      resolution,
      aspectRatio: project.aspectRatio,
      fps,
      quality,
      signal,
      onProgress: (p) => {
        onProgress({
          phase: 'transcoding',
          pct: Math.min(99, 62 + Math.round(p * 0.37)),
          label: `Finalizing MP4 (${resolution.toUpperCase()} · ${fps}fps)…`,
        });
      },
    });
    onProgress({ phase: 'done', pct: 100, label: 'Export ready!' });
    return { blob: mp4Blob, filename: `${safeTitle}.mp4`, mimeType: 'video/mp4' };
  }

  if (format === 'gif') {
    onProgress({ phase: 'transcoding', pct: 68, label: 'Encoding animated GIF via FFmpeg…' });
    const gifBlob = await transcodeBlobToGif({
      blob: recordedBlob,
      title: safeTitle,
      fps: Math.min(15, fps),
      maxWidth: resolution === '720p' ? 480 : 540,
      signal,
    });
    onProgress({ phase: 'done', pct: 100, label: 'GIF ready!' });
    return { blob: gifBlob, filename: `${safeTitle}.gif`, mimeType: 'image/gif' };
  }

  const outExt = format === 'mp4' ? 'mp4' : 'webm';
  const outMime = format === 'mp4' ? 'video/mp4' : 'video/webm';
  onProgress({ phase: 'done', pct: 100, label: 'Export ready!' });
  return { blob: recordedBlob, filename: `${safeTitle}.${outExt}`, mimeType: outMime };
}

export async function exportCanvasFramePng(params: {
  project: MotionProject;
  video: HTMLVideoElement | null;
  timeSec: number;
  resolution: MotionExportResolution;
}): Promise<{ blob: Blob; filename: string }> {
  const { project, video, timeSec, resolution } = params;
  const dims = resolveCanvasDimensions(project.aspectRatio, resolution);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  renderMotionFrame({ ctx, width: dims.width, height: dims.height, video, project, timeSec });
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode PNG frame.'))),
      'image/png'
    );
  });
  const safeTitle = (project.title || 'faiza_motion')
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 50) || 'faiza_motion';
  return { blob, filename: `${safeTitle}_frame_${Math.round(timeSec * 10)}ds.png` };
}
