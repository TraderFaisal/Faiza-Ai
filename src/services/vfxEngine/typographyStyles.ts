import type {
  TypographyLayerConfig,
  TypographyStyleId,
  TypographyStyleSpec,
} from '../../types/vfxEngine.ts';

export const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
export const BENGALI_CONJUNCT_RE = /\u09CD[\u0995-\u09B9\u09DC-\u09DF]/;

export const BENGALI_FONT_FALLBACK_STACK =
  '"Noto Sans Bengali", "Noto Serif Bengali", "Hind Siliguri", "Anek Bangla", "DejaVu Sans", sans-serif';
export const LATIN_FONT_FALLBACK_STACK =
  '"Montserrat", "Plus Jakarta Sans", "Oswald", "Noto Sans", "DejaVu Sans", sans-serif';

export const TYPOGRAPHY_STYLES: Record<TypographyStyleId, TypographyStyleSpec> = {
  gold_metallic: {
    id: 'gold_metallic',
    label: 'Gold Metallic',
    description: 'Anisotropic brushed 24K gold with warm beveled edge highlights.',
    depth: 0.42,
    bevelSize: 0.045,
    bevelThickness: 0.055,
    frontColor: '#F5C953',
    frontColorSecondary: '#B87B14',
    sideColor: '#6D470A',
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.5,
    ior: 1.5,
    transmission: 0,
    iridescence: 0.12,
    emissiveColor: '#3B2500',
    emissiveIntensity: 0.15,
    reflectionIntensity: 1.45,
    shadowEnabled: true,
    glowIntensity: 0.35,
    glowColor: '#F59E0B',
    defaultDurationSec: 3.5,
    isGradient: true,
  },
  chrome: {
    id: 'chrome',
    label: 'Chrome',
    description: 'Mirror-finish liquid studio chrome reflecting cool horizon bands.',
    depth: 0.4,
    bevelSize: 0.05,
    bevelThickness: 0.06,
    frontColor: '#E8EFF7',
    frontColorSecondary: '#7B8DA3',
    sideColor: '#2B3645',
    metalness: 1.0,
    roughness: 0.05,
    clearcoat: 1.0,
    ior: 2.2,
    transmission: 0,
    iridescence: 0.08,
    emissiveColor: '#0C1622',
    emissiveIntensity: 0.08,
    reflectionIntensity: 1.85,
    shadowEnabled: true,
    glowIntensity: 0.25,
    glowColor: '#93C5FD',
    defaultDurationSec: 3.2,
    isGradient: true,
  },
  silver: {
    id: 'silver',
    label: 'Silver',
    description: 'Satin machined sterling silver with refined specular bevels.',
    depth: 0.36,
    bevelSize: 0.038,
    bevelThickness: 0.048,
    frontColor: '#D6DDE6',
    frontColorSecondary: '#9AA6B5',
    sideColor: '#566170',
    metalness: 0.92,
    roughness: 0.26,
    clearcoat: 0.35,
    ior: 1.6,
    transmission: 0,
    iridescence: 0,
    emissiveColor: '#111827',
    emissiveIntensity: 0.04,
    reflectionIntensity: 1.25,
    shadowEnabled: true,
    glowIntensity: 0.2,
    glowColor: '#CBD5E1',
    defaultDurationSec: 3.2,
  },
  neon: {
    id: 'neon',
    label: 'Neon',
    description: 'Electric cyan-emerald emissive tube core with dark extruded backing.',
    depth: 0.28,
    bevelSize: 0.03,
    bevelThickness: 0.04,
    frontColor: '#45F6FF',
    frontColorSecondary: '#00E5A0',
    sideColor: '#07222D',
    metalness: 0.15,
    roughness: 0.18,
    clearcoat: 0.9,
    ior: 1.48,
    transmission: 0,
    iridescence: 0.2,
    emissiveColor: '#06D6E8',
    emissiveIntensity: 1.35,
    reflectionIntensity: 0.7,
    shadowEnabled: true,
    glowIntensity: 1.45,
    glowColor: '#00F0FF',
    defaultDurationSec: 3.0,
    isAnimatedMaterial: true,
  },
  glass: {
    id: 'glass',
    label: 'Glass',
    description: 'Optical refracting crystal type with crisp specular rim highlights.',
    depth: 0.45,
    bevelSize: 0.055,
    bevelThickness: 0.07,
    frontColor: '#DCEEFF',
    frontColorSecondary: '#9EC5E8',
    sideColor: '#496E91',
    metalness: 0.08,
    roughness: 0.06,
    clearcoat: 1.0,
    ior: 1.56,
    transmission: 0.82,
    iridescence: 0.35,
    emissiveColor: '#0B2540',
    emissiveIntensity: 0.1,
    reflectionIntensity: 1.6,
    shadowEnabled: true,
    glowIntensity: 0.4,
    glowColor: '#7DD3FC',
    defaultDurationSec: 3.5,
  },
  liquid: {
    id: 'liquid',
    label: 'Liquid',
    description: 'Flowing mercury-aqua sheen with animated ripple specular shifts.',
    depth: 0.38,
    bevelSize: 0.06,
    bevelThickness: 0.065,
    frontColor: '#6EE7E7',
    frontColorSecondary: '#1D6FA3',
    sideColor: '#0A314C',
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
    ior: 1.33,
    transmission: 0.25,
    iridescence: 0.65,
    emissiveColor: '#083344',
    emissiveIntensity: 0.2,
    reflectionIntensity: 1.65,
    shadowEnabled: true,
    glowIntensity: 0.55,
    glowColor: '#22D3EE',
    defaultDurationSec: 3.4,
    isGradient: true,
    isAnimatedMaterial: true,
  },
  ice: {
    id: 'ice',
    label: 'Ice',
    description: 'Frosted glacial crystal with subsurface cool cyan edges.',
    depth: 0.48,
    bevelSize: 0.05,
    bevelThickness: 0.06,
    frontColor: '#E5F7FF',
    frontColorSecondary: '#7BC8F6',
    sideColor: '#2E6D99',
    metalness: 0.12,
    roughness: 0.24,
    clearcoat: 0.9,
    ior: 1.31,
    transmission: 0.62,
    iridescence: 0.28,
    emissiveColor: '#1E5B85',
    emissiveIntensity: 0.22,
    reflectionIntensity: 1.3,
    shadowEnabled: true,
    glowIntensity: 0.6,
    glowColor: '#BAE6FD',
    defaultDurationSec: 3.5,
    isGradient: true,
  },
  fire: {
    id: 'fire',
    label: 'Fire',
    description: 'Incandescent ember core transitioning from molten amber to deep crimson.',
    depth: 0.4,
    bevelSize: 0.045,
    bevelThickness: 0.05,
    frontColor: '#FDE047',
    frontColorSecondary: '#EA580C',
    sideColor: '#5C1108',
    metalness: 0.22,
    roughness: 0.3,
    clearcoat: 0.6,
    ior: 1.5,
    transmission: 0,
    iridescence: 0,
    emissiveColor: '#F97316',
    emissiveIntensity: 1.15,
    reflectionIntensity: 0.85,
    shadowEnabled: true,
    glowIntensity: 1.35,
    glowColor: '#FB923C',
    defaultDurationSec: 3.0,
    isGradient: true,
    isAnimatedMaterial: true,
  },
  gradient: {
    id: 'gradient',
    label: 'Gradient',
    description: 'Smooth multi-stop editorial color sweep across front faces.',
    depth: 0.34,
    bevelSize: 0.032,
    bevelThickness: 0.04,
    frontColor: '#38BDF8',
    frontColorSecondary: '#A855F7',
    sideColor: '#1E1B4B',
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.65,
    ior: 1.5,
    transmission: 0,
    iridescence: 0.15,
    emissiveColor: '#312E81',
    emissiveIntensity: 0.25,
    reflectionIntensity: 0.95,
    shadowEnabled: true,
    glowIntensity: 0.45,
    glowColor: '#818CF8',
    defaultDurationSec: 3.2,
    isGradient: true,
    isAnimatedMaterial: true,
  },
  holographic: {
    id: 'holographic',
    label: 'Holographic',
    description: 'Iridescent thin-film prism sheen shifting across viewing angles.',
    depth: 0.35,
    bevelSize: 0.045,
    bevelThickness: 0.055,
    frontColor: '#9AF8FF',
    frontColorSecondary: '#E879F9',
    sideColor: '#25264A',
    metalness: 0.8,
    roughness: 0.12,
    clearcoat: 1.0,
    ior: 1.8,
    transmission: 0.15,
    iridescence: 1.0,
    emissiveColor: '#4F46E5',
    emissiveIntensity: 0.38,
    reflectionIntensity: 1.55,
    shadowEnabled: true,
    glowIntensity: 0.85,
    glowColor: '#C084FC',
    defaultDurationSec: 3.4,
    isGradient: true,
    isAnimatedMaterial: true,
  },
  extruded_bold: {
    id: 'extruded_bold',
    label: 'Extruded Bold',
    description: 'Deep architectural block extrusion engineered for high readability behind speakers.',
    depth: 0.72,
    bevelSize: 0.03,
    bevelThickness: 0.04,
    frontColor: '#FFFFFF',
    frontColorSecondary: '#E2E8F0',
    sideColor: '#0F172A',
    metalness: 0.25,
    roughness: 0.42,
    clearcoat: 0.3,
    ior: 1.5,
    transmission: 0,
    iridescence: 0,
    emissiveColor: '#000000',
    emissiveIntensity: 0,
    reflectionIntensity: 0.65,
    shadowEnabled: true,
    glowIntensity: 0.18,
    glowColor: '#64748B',
    defaultDurationSec: 3.8,
  },
  premium_cinematic: {
    id: 'premium_cinematic',
    label: 'Premium Cinematic',
    description: 'Warm champagne-ivory title face paired with matte obsidian sides.',
    depth: 0.46,
    bevelSize: 0.036,
    bevelThickness: 0.046,
    frontColor: '#F6E7C1',
    frontColorSecondary: '#C8A96A',
    sideColor: '#19140E',
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 0.45,
    ior: 1.55,
    transmission: 0,
    iridescence: 0,
    emissiveColor: '#2B2010',
    emissiveIntensity: 0.08,
    reflectionIntensity: 1.15,
    shadowEnabled: true,
    glowIntensity: 0.3,
    glowColor: '#E5C158',
    defaultDurationSec: 4.0,
    isGradient: true,
  },
  glossy: {
    id: 'glossy',
    label: 'Glossy',
    description: 'High-lacquer acrylic finish with crisp clearcoat reflections.',
    depth: 0.38,
    bevelSize: 0.048,
    bevelThickness: 0.056,
    frontColor: '#34D399',
    frontColorSecondary: '#059669',
    sideColor: '#064E3B',
    metalness: 0.18,
    roughness: 0.07,
    clearcoat: 1.0,
    ior: 1.52,
    transmission: 0,
    iridescence: 0.1,
    emissiveColor: '#064E3B',
    emissiveIntensity: 0.16,
    reflectionIntensity: 1.5,
    shadowEnabled: true,
    glowIntensity: 0.38,
    glowColor: '#34D399',
    defaultDurationSec: 3.2,
    isGradient: true,
  },
  metallic_gradient: {
    id: 'metallic_gradient',
    label: 'Metallic Gradient',
    description: 'Anodized rose-gold to titanium gradient metal with crisp bevels.',
    depth: 0.44,
    bevelSize: 0.042,
    bevelThickness: 0.052,
    frontColor: '#F3B49C',
    frontColorSecondary: '#7EA5CE',
    sideColor: '#2D2735',
    metalness: 0.94,
    roughness: 0.15,
    clearcoat: 0.72,
    ior: 1.7,
    transmission: 0,
    iridescence: 0.32,
    emissiveColor: '#221528',
    emissiveIntensity: 0.1,
    reflectionIntensity: 1.55,
    shadowEnabled: true,
    glowIntensity: 0.32,
    glowColor: '#E9A3B4',
    defaultDurationSec: 3.5,
    isGradient: true,
  },
};

export const TYPOGRAPHY_STYLE_LIST: TypographyStyleSpec[] = Object.values(TYPOGRAPHY_STYLES);

export function detectTypographyLanguage(text: string, hint: 'auto' | 'bn' | 'en' = 'auto'): 'bn' | 'en' {
  if (hint === 'bn') return 'bn';
  if (hint === 'en') return 'en';
  return BENGALI_CHAR_RE.test(text) ? 'bn' : 'en';
}

export function hasBengaliConjuncts(text: string): boolean {
  return BENGALI_CONJUNCT_RE.test(text);
}

/**
 * Splits text into grapheme-safe tokens so Bengali vowel marks and conjuncts
 * (juktakkhor) are never ripped apart during character-by-character reveals.
 */
export function splitGraphemeClusters(text: string): string[] {
  if (!text) return [];
  try {
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const segmenter = new (Intl as unknown as {
        Segmenter: new (loc?: string, opts?: { granularity: string }) => {
          segment: (input: string) => Iterable<{ segment: string }>;
        };
      }).Segmenter('bn', { granularity: 'grapheme' });
      return Array.from(segmenter.segment(text), (s) => s.segment);
    }
  } catch {
    // Fallback below combines Indic combining marks + virama sequences.
  }
  const tokens: string[] = [];
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const code = ch.codePointAt(0) || 0;
    const isCombining =
      (code >= 0x0981 && code <= 0x0983) ||
      code === 0x09bc ||
      (code >= 0x09be && code <= 0x09cd) ||
      code === 0x09d7 ||
      code === 0x200c ||
      code === 0x200d;
    if (isCombining && tokens.length > 0) {
      tokens[tokens.length - 1] += ch;
      // Keep next consonant attached if previous ended with hasant (\u09CD)
      if (code === 0x09cd && i + 1 < chars.length) {
        tokens[tokens.length - 1] += chars[i + 1];
        i += 1;
      }
    } else {
      tokens.push(ch);
    }
  }
  return tokens;
}

export function resolveFontStack(layer: Pick<TypographyLayerConfig, 'text' | 'language' | 'fontFamily'>): string {
  const lang = detectTypographyLanguage(layer.text, layer.language);
  const cleanRequested = (layer.fontFamily || '').replace(/["']/g, '').trim();
  if (lang === 'bn') {
    return cleanRequested && !/inter|oswald|montserrat/i.test(cleanRequested)
      ? `"${cleanRequested}", ${BENGALI_FONT_FALLBACK_STACK}`
      : BENGALI_FONT_FALLBACK_STACK;
  }
  return cleanRequested
    ? `"${cleanRequested}", ${LATIN_FONT_FALLBACK_STACK}`
    : LATIN_FONT_FALLBACK_STACK;
}

export function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

/**
 * Deterministic SVG 2.5D typography fallback. Used both on the client when WebGL/GPU
 * is unavailable AND on the server for Bengali/Unicode conjunct-safe 2.5D rasterization.
 */
export function buildSvg25DTypographyMarkup(params: {
  layer: TypographyLayerConfig;
  width: number;
  height: number;
  timeOffsetSec?: number;
  transparent?: boolean;
}): string {
  const { layer, width, height, transparent = true } = params;
  const spec = TYPOGRAPHY_STYLES[layer.styleId] || TYPOGRAPHY_STYLES.gold_metallic;
  const lang = detectTypographyLanguage(layer.text, layer.language);
  const fontStack = resolveFontStack(layer);

  const frontA = layer.frontColorOverride || spec.frontColor;
  const frontB = layer.frontColorOverride ? spec.frontColorSecondary : spec.frontColorSecondary;
  const sideCol = layer.sideColorOverride || spec.sideColor;
  const glowCol = layer.glowColorOverride || spec.glowColor;

  const isPortrait = height > width;
  const maxChars = lang === 'bn' ? (isPortrait ? 18 : 30) : isPortrait ? 16 : 28;
  const lines = wrapLines(layer.text || 'FAIZA VFX', maxChars);
  const longestLineLen = Math.max(...lines.map((l) => splitGraphemeClusters(l).length), 4);
  const baseFontPx = Math.round(
    Math.min(
      (width * 0.82) / Math.max(4, longestLineLen * (lang === 'bn' ? 0.68 : 0.62)),
      height * (lines.length > 1 ? 0.11 : 0.145)
    ) * Math.max(0.45, Math.min(2.0, layer.scale || 1))
  );
  const fontSize = Math.max(24, Math.min(220, baseFontPx));
  const lineHeight = Math.round(fontSize * (lang === 'bn' ? 1.24 : 1.08));

  const cx = Math.round(Math.max(0.08, Math.min(0.92, layer.posX)) * width);
  const cy = Math.round(Math.max(0.08, Math.min(0.92, layer.posY)) * height);
  const totalTextHeight = (lines.length - 1) * lineHeight;

  const extrudeLayers = Math.max(3, Math.min(18, Math.round((layer.extrusionDepth ?? spec.depth) * 18)));
  const dxStep = Math.sin(((layer.rotationY || 12) * Math.PI) / 180) * 1.4 || 0.7;
  const dyStep = 1.05 + Math.max(0, layer.rotationX || 0) * 0.025;
  const skewX = Math.max(-18, Math.min(18, (layer.rotationY || 0) * 0.35));
  const rotZ = Math.max(-20, Math.min(20, layer.rotationZ || 0));
  const gradId = `fg_${layer.id.replace(/[^a-z0-9]/gi, '')}`;
  const glowId = `gl_${layer.id.replace(/[^a-z0-9]/gi, '')}`;
  const bevelPx = Math.max(1, Math.round((layer.bevelSize ?? spec.bevelSize) * fontSize * 0.85));

  const depthStack: string[] = [];
  for (let i = extrudeLayers; i >= 1; i -= 1) {
    const ox = (i * dxStep).toFixed(2);
    const oy = (i * dyStep).toFixed(2);
    const opacity = (0.35 + (1 - i / (extrudeLayers + 1)) * 0.65).toFixed(2);
    const tNodes = lines
      .map(
        (ln, li) =>
          `<text x="${cx}" y="${Math.round(cy - totalTextHeight / 2 + li * lineHeight)}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(fontStack)}" font-size="${fontSize}" font-weight="800" fill="${sideCol}" stroke="${sideCol}" stroke-width="${bevelPx}" stroke-linejoin="round" opacity="${opacity}">${escapeXml(ln)}</text>`
      )
      .join('');
    depthStack.push(`<g transform="translate(${ox},${oy})">${tNodes}</g>`);
  }

  const frontNodes = lines
    .map(
      (ln, li) =>
        `<text x="${cx}" y="${Math.round(cy - totalTextHeight / 2 + li * lineHeight)}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(fontStack)}" font-size="${fontSize}" font-weight="800" fill="url(#${gradId})" stroke="${frontA}" stroke-width="${Math.max(1, Math.round(bevelPx * 0.35))}" stroke-linejoin="round" filter="${layer.glowIntensity > 0.1 ? `url(#${glowId})` : 'none'}">${escapeXml(ln)}</text>`
    )
    .join('');

  const subNode = layer.subtext?.trim()
    ? `<text x="${cx}" y="${Math.round(cy + totalTextHeight / 2 + fontSize * 0.72)}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(fontStack)}" font-size="${Math.max(16, Math.round(fontSize * 0.32))}" font-weight="600" fill="#E2E8F0" opacity="0.92">${escapeXml(layer.subtext.trim())}</text>`
    : '';

  const shadowNode = layer.shadowEnabled
    ? lines
        .map(
          (ln, li) =>
            `<text x="${cx + Math.round(extrudeLayers * dxStep + 6)}" y="${Math.round(cy - totalTextHeight / 2 + li * lineHeight + extrudeLayers * dyStep + 10)}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(fontStack)}" font-size="${fontSize}" font-weight="800" fill="rgba(0,0,0,0.48)">${escapeXml(ln)}</text>`
        )
        .join('')
    : '';

  const glowStd = Math.max(1, Math.min(18, (layer.glowIntensity ?? spec.glowIntensity) * 6)).toFixed(1);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>`,
    `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">`,
    `<stop offset="0%" stop-color="${frontA}" />`,
    `<stop offset="52%" stop-color="${spec.isGradient ? frontB : frontA}" />`,
    `<stop offset="100%" stop-color="${frontA}" />`,
    `</linearGradient>`,
    `<filter id="${glowId}" x="-25%" y="-25%" width="150%" height="150%">`,
    `<feGaussianBlur stdDeviation="${glowStd}" result="blur" />`,
    `<feFlood flood-color="${glowCol}" flood-opacity="${Math.min(0.85, (layer.glowIntensity ?? spec.glowIntensity) * 0.55).toFixed(2)}" />`,
    `<feComposite in2="blur" operator="in" result="coloredBlur" />`,
    `<feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>`,
    `</filter>`,
    `</defs>`,
    transparent ? '' : `<rect width="100%" height="100%" fill="#060911" />`,
    `<g opacity="${Math.max(0, Math.min(1, layer.opacity)).toFixed(2)}" transform="translate(${cx},${cy}) rotate(${rotZ}) skewX(${skewX.toFixed(1)}) translate(${-cx},${-cy})">`,
    shadowNode,
    depthStack.join(''),
    frontNodes,
    subNode,
    `</g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function shouldUseSvgFallbackForLayer(
  layer: TypographyLayerConfig,
  webglAvailable: boolean
): boolean {
  if (!webglAvailable) return true;
  if (layer.renderMode === 'svg_25d') return true;
  if (layer.renderMode === 'auto' && BENGALI_CONJUNCT_RE.test(layer.text)) return true;
  return false;
}

export function createDefaultTypographyLayer(
  overrides: Partial<TypographyLayerConfig> = {}
): TypographyLayerConfig {
  const styleId = overrides.styleId || 'gold_metallic';
  const spec = TYPOGRAPHY_STYLES[styleId];
  return {
    id: overrides.id || `typo_${Math.random().toString(36).slice(2, 8)}`,
    text: overrides.text || 'FAIZA VFX',
    subtext: overrides.subtext,
    fontFamily: overrides.fontFamily || 'Noto Sans Bengali',
    language: overrides.language || 'auto',
    styleId,
    depthLayer: overrides.depthLayer || 'behind_subject',
    renderMode: overrides.renderMode || 'auto',
    extrusionDepth: overrides.extrusionDepth ?? spec.depth,
    bevelSize: overrides.bevelSize ?? spec.bevelSize,
    bevelThickness: overrides.bevelThickness ?? spec.bevelThickness,
    reflectionIntensity: overrides.reflectionIntensity ?? spec.reflectionIntensity,
    shadowEnabled: overrides.shadowEnabled ?? spec.shadowEnabled,
    glowIntensity: overrides.glowIntensity ?? spec.glowIntensity,
    rotationX: overrides.rotationX ?? 4,
    rotationY: overrides.rotationY ?? -8,
    rotationZ: overrides.rotationZ ?? 0,
    perspective: overrides.perspective ?? 920,
    scale: overrides.scale ?? 1,
    posX: overrides.posX ?? 0.5,
    posY: overrides.posY ?? 0.24,
    opacity: overrides.opacity ?? 1,
    startSec: overrides.startSec ?? 0.2,
    durationSec: overrides.durationSec ?? spec.defaultDurationSec,
    kineticAnimation: overrides.kineticAnimation || 'depth_reveal',
    easing: overrides.easing || 'ease_out_cubic',
    wordTimings: overrides.wordTimings ?? null,
    frontColorOverride: overrides.frontColorOverride,
    sideColorOverride: overrides.sideColorOverride,
    glowColorOverride: overrides.glowColorOverride,
  };
}
