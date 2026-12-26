import type { DesignDirectionKey } from '../../types/newsCardStudio.ts';

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#0f172a').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [15, 23, 42];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isLightHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(r1 + (r2 - r1) * t);
  const g = clamp(g1 + (g2 - g1) * t);
  const bl = clamp(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export interface CleanArtBgOptions {
  width: number;
  height: number;
  direction: DesignDirectionKey;
  bgPrimary: string;
  bgSecondary: string;
  accent: string;
  accentSecondary: string;
  seed: number;
}

/**
 * Generates a unique, crisp, text-free procedural SVG artwork plate tailored to
 * each reference's palette and design direction so no two sibling templates
 * share the same background artwork (and never embed flattened reference JPEGs).
 */
export function generateCleanArtBackgroundDataUri(opts: CleanArtBgOptions): string {
  const { width: w, height: h, direction, bgPrimary, bgSecondary, accent, accentSecondary, seed } = opts;
  const lightBase = isLightHex(bgPrimary);
  const ink = lightBase ? '#0f172a' : '#ffffff';
  const shift = ((seed * 37) % 100) / 100; // 0..1 deterministic variation per ref
  const idBase = `bg-${direction}-${seed}`;

  if (direction === 'editorial') {
    // Clean newsroom grid + subtle architectural rules + tinted editorial margin column
    const colX = Math.round(w * (0.64 + (shift - 0.5) * 0.08));
    const colW = w - colX;
    const bandColor = lightBase ? mixHex(bgPrimary, accent, 0.09) : mixHex(bgSecondary, accent, 0.14);
    const lineColor = rgba(ink, lightBase ? 0.06 : 0.07);
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <defs>
          <linearGradient id="${idBase}-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bgPrimary}" />
            <stop offset="100%" stop-color="${mixHex(bgPrimary, bgSecondary, 0.65)}" />
          </linearGradient>
          <pattern id="${idBase}-p" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="${lineColor}" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-g)"/>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-p)"/>
        <rect x="${colX}" y="0" width="${colW}" height="${h}" fill="${bandColor}"/>
        <line x1="${colX}" y1="0" x2="${colX}" y2="${h}" stroke="${rgba(accent, 0.35)}" stroke-width="3"/>
        <rect x="0" y="0" width="${w}" height="10" fill="${accent}"/>
        <circle cx="${Math.round(w * 0.92)}" cy="${Math.round(h * (0.14 + shift * 0.1))}" r="${Math.round(w * 0.18)}" fill="none" stroke="${rgba(accent, 0.14)}" stroke-width="2"/>
        <circle cx="${Math.round(w * 0.06)}" cy="${Math.round(h * 0.9)}" r="${Math.round(w * 0.12)}" fill="${rgba(accentSecondary, 0.08)}"/>
      </svg>
    `;
    return encodeSvgDataUri(svg);
  }

  if (direction === 'cinematic') {
    // Deep dramatic moody canvas + volumetric diagonal light shafts + rim glow orb
    const darkBase = lightBase ? mixHex('#070b14', accent, 0.14) : mixHex(bgPrimary, '#04060c', 0.48);
    const darkDeep = mixHex(darkBase, '#020408', 0.55);
    const spotX = Math.round(w * (0.28 + shift * 0.44));
    const spotY = Math.round(h * 0.34);
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <defs>
          <linearGradient id="${idBase}-base" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${darkBase}"/>
            <stop offset="60%" stop-color="${mixHex(darkBase, accent, 0.18)}"/>
            <stop offset="100%" stop-color="${darkDeep}"/>
          </linearGradient>
          <radialGradient id="${idBase}-spot" cx="${spotX / w}" cy="${spotY / h}" r="0.62">
            <stop offset="0%" stop-color="${rgba(accent, 0.52)}"/>
            <stop offset="45%" stop-color="${rgba(accentSecondary, 0.18)}"/>
            <stop offset="100%" stop-color="${rgba('#000000', 0)}"/>
          </radialGradient>
          <radialGradient id="${idBase}-rim" cx="${1 - spotX / w}" cy="0.82" r="0.48">
            <stop offset="0%" stop-color="${rgba(accentSecondary, 0.36)}"/>
            <stop offset="100%" stop-color="${rgba('#000000', 0)}"/>
          </radialGradient>
          <linearGradient id="${idBase}-beam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${rgba('#ffffff', 0.11)}"/>
            <stop offset="100%" stop-color="${rgba('#ffffff', 0)}"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-base)"/>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-spot)"/>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-rim)"/>
        <polygon points="${Math.round(w * 0.08)},0 ${Math.round(w * 0.38)},0 ${Math.round(w * 0.78)},${h} ${Math.round(w * 0.34)},${h}" fill="url(#${idBase}-beam)"/>
        <polygon points="${Math.round(w * 0.56)},0 ${Math.round(w * 0.7)},0 ${Math.round(w * 0.98)},${h} ${Math.round(w * 0.78)},${h}" fill="${rgba(accent, 0.08)}"/>
        <ellipse cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.56)}" rx="${Math.round(w * 0.56)}" ry="${Math.round(h * 0.22)}" fill="none" stroke="${rgba('#ffffff', 0.08)}" stroke-width="2"/>
        <rect x="0" y="${Math.round(h * 0.62)}" width="${w}" height="${Math.round(h * 0.38)}" fill="${rgba('#000000', 0.44)}"/>
      </svg>
    `;
    return encodeSvgDataUri(svg);
  }

  if (direction === 'typographic') {
    // High-impact stark poster background with halftone matrix, diagonal rule, and strong accent corner block
    const useAccentBase = seed % 3 === 0;
    const base = useAccentBase ? mixHex(accent, '#090d16', 0.22) : lightBase ? '#F8FAFC' : mixHex(bgPrimary, '#06090f', 0.2);
    const contrastBlock = useAccentBase ? '#090D16' : isLightHex(accent) ? mixHex(accent, '#090D16', 0.48) : accent;
    const dotInk = useAccentBase || !lightBase ? rgba('#ffffff', 0.1) : rgba('#0f172a', 0.09);
    const diagY = Math.round(h * (0.72 + (shift - 0.5) * 0.1));
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <defs>
          <pattern id="${idBase}-dots" width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="13" cy="13" r="2.2" fill="${dotInk}"/>
          </pattern>
        </defs>
        <rect width="${w}" height="${h}" fill="${base}"/>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-dots)"/>
        <polygon points="0,${diagY} ${w},${Math.round(diagY - h * 0.12)} ${w},${h} 0,${h}" fill="${contrastBlock}"/>
        <line x1="0" y1="${diagY - 12}" x2="${w}" y2="${Math.round(diagY - h * 0.12 - 12)}" stroke="${rgba(accentSecondary, 0.8)}" stroke-width="6"/>
        <rect x="${Math.round(w * 0.06)}" y="${Math.round(h * 0.05)}" width="14" height="${Math.round(h * 0.22)}" fill="${useAccentBase ? accentSecondary : accent}"/>
        <circle cx="${Math.round(w * 0.9)}" cy="${Math.round(h * 0.12)}" r="${Math.round(w * 0.16)}" fill="none" stroke="${dotInk}" stroke-width="18"/>
      </svg>
    `;
    return encodeSvgDataUri(svg);
  }

  if (direction === 'graphic') {
    // Contemporary bold geometric composition: curved ribbon waves, layered polygon tiles, crisp diagonals
    const topColor = lightBase ? mixHex(bgPrimary, accent, 0.08) : mixHex(bgSecondary, '#0d1424', 0.18);
    const midPoly = mixHex(accent, accentSecondary, shift * 0.55);
    const waveY = Math.round(h * (0.42 + (shift - 0.5) * 0.08));
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
        <defs>
          <linearGradient id="${idBase}-g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${accent}"/>
            <stop offset="100%" stop-color="${accentSecondary}"/>
          </linearGradient>
          <pattern id="${idBase}-diag" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="22" stroke="${rgba(ink, lightBase ? 0.05 : 0.06)}" stroke-width="5"/>
          </pattern>
        </defs>
        <rect width="${w}" height="${h}" fill="${topColor}"/>
        <rect width="${w}" height="${h}" fill="url(#${idBase}-diag)"/>
        <polygon points="${Math.round(w * 0.52)},0 ${w},0 ${w},${Math.round(h * 0.56)} ${Math.round(w * 0.16)},${Math.round(h * 0.42)}" fill="url(#${idBase}-g1)" opacity="0.22"/>
        <path d="M0,${waveY} C${Math.round(w * 0.32)},${waveY - 120} ${Math.round(w * 0.68)},${waveY + 120} ${w},${waveY - 40} L${w},${h} L0,${h} Z" fill="${mixHex(bgPrimary, midPoly, 0.24)}"/>
        <path d="M0,${waveY + 18} C${Math.round(w * 0.34)},${waveY - 96} ${Math.round(w * 0.7)},${waveY + 136} ${w},${waveY - 22}" fill="none" stroke="${accent}" stroke-width="6" opacity="0.75"/>
        <rect x="${Math.round(w * 0.84)}" y="${Math.round(h * 0.07)}" width="${Math.round(w * 0.11)}" height="${Math.round(w * 0.11)}" rx="18" transform="rotate(15 ${Math.round(w * 0.89)} ${Math.round(h * 0.12)})" fill="${rgba(accentSecondary, 0.35)}"/>
        <circle cx="${Math.round(w * 0.08)}" cy="${Math.round(h * 0.68)}" r="${Math.round(w * 0.11)}" fill="${rgba(accent, 0.26)}"/>
      </svg>
    `;
    return encodeSvgDataUri(svg);
  }

  // 'premium' — Elevated luxury gallery aesthetic: top masthead stage + lower concentric halo medallion stage
  const topTone = lightBase ? mixHex('#FFFFFF', accent, 0.06) : mixHex(bgPrimary, '#0b101d', 0.22);
  const bottomTone = lightBase ? mixHex(accent, '#0f172a', 0.72) : mixHex(bgSecondary, accent, 0.24);
  const stageY = Math.round(h * 0.42);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <defs>
        <radialGradient id="${idBase}-aura" cx="0.5" cy="0.62" r="0.46">
          <stop offset="0%" stop-color="${rgba(accent, 0.4)}"/>
          <stop offset="65%" stop-color="${rgba(accentSecondary, 0.14)}"/>
          <stop offset="100%" stop-color="${rgba(bottomTone, 0)}"/>
        </radialGradient>
        <linearGradient id="${idBase}-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bottomTone}"/>
          <stop offset="100%" stop-color="${mixHex(bottomTone, '#020617', 0.55)}"/>
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="${topTone}"/>
      <path d="M0,${stageY - 22} Q${Math.round(w * 0.5)},${stageY + 54} ${w},${stageY - 22} L${w},${h} L0,${h} Z" fill="url(#${idBase}-b)"/>
      <rect width="${w}" height="${h}" fill="url(#${idBase}-aura)"/>
      <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.62)}" r="${Math.round(Math.min(w, h) * 0.27)}" fill="none" stroke="${rgba(accentSecondary, 0.34)}" stroke-width="2" stroke-dasharray="10 8"/>
      <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.62)}" r="${Math.round(Math.min(w, h) * 0.33)}" fill="none" stroke="${rgba(accent, 0.24)}" stroke-width="1.5"/>
      <rect x="28" y="28" width="${w - 56}" height="${h - 56}" rx="28" fill="none" stroke="${rgba(accentSecondary, 0.44)}" stroke-width="2"/>
      <rect x="42" y="42" width="${w - 84}" height="${h - 84}" rx="20" fill="none" stroke="${rgba(ink, lightBase ? 0.12 : 0.16)}" stroke-width="1"/>
    </svg>
  `;
  return encodeSvgDataUri(svg);
}
