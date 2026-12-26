import {
  DEFAULT_GLOW,
  DEFAULT_SHADOW,
  type ImageLayer,
  type PosterBackground,
  type PosterDocument,
  type PosterLayer,
  type ShapeLayer,
  type TextLayer,
} from '../../types/posterStudio.ts';
import type {
  DesignDirectionKey,
  ReferenceDesignProfile,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';
import {
  highlightPhraseInSegments,
  isHexDark,
  tokenizeTextIntoSegments,
} from '../posterStudio/documentUtils.ts';
import { generateCleanArtBackgroundDataUri } from './cleanBgArtGenerator.ts';

export const V3_VERSION = 3;

export const VARIANT_DIRECTION_MAP: Record<TemplateVariantCode, DesignDirectionKey> = {
  T01: 'editorial',
  T02: 'cinematic',
  T03: 'typographic',
  T04: 'graphic',
  T05: 'premium',
};

export const VARIANT_LABELS_V3: Record<TemplateVariantCode, string> = {
  T01: 'Editorial Composition',
  T02: 'Cinematic Composition',
  T03: 'Bold Typographic Composition',
  T04: 'Modern Graphic Composition',
  T05: 'Creative Premium Composition',
};

export const DIRECTION_DESCRIPTIONS: Record<DesignDirectionKey, string> = {
  editorial: 'Structured newsroom asymmetric layout with clean margin grid, vertical accent rule, and rounded portrait column.',
  cinematic: 'Full-bleed dramatic spotlight stage with atmospheric light shafts, arched hero portrait, and lower-third headline scrim.',
  typographic: 'Oversized stacked Bengali display typography commanding the canvas with diagonal accent slab and corner circular cutout.',
  graphic: 'Contemporary modular layout featuring top headline banner card, diagonal accent ribbon, hexagon image frame, and info dock.',
  premium: 'Elevated luxury gallery frame with concentric halo rings, curved dual-tone stage, centered diamond focal portrait, and refined footer.',
};

interface CopyBundle {
  kicker: string;
  headline: string;
  highlightPhrase: string;
  subhead: string;
  attribution: string;
  brandLabel: string;
  ctaLabel: string;
  footerLabel: string;
  dateLabel: string;
}

function getCopyForVariant(profile: ReferenceDesignProfile, variant: TemplateVariantCode): CopyBundle {
  const base = profile.defaultCopy;
  const words = base.headline.replace(/\n/g, ' ').trim().split(/\s+/);
  const firstWord = words[0] || '';
  const lastWord = words[words.length - 1] || '';

  const kickerByVariant: Record<TemplateVariantCode, string> = {
    T01: base.kicker || 'বিশেষ প্রতিবেদন',
    T02: base.extraTag || 'সিনেমাটিক ফোকাস',
    T03: base.kicker || 'মূল বক্তব্য',
    T04: base.extraTag || 'আপডেট কার্ড',
    T05: base.kicker || 'এডিটোরিয়াল',
  };

  return {
    kicker: kickerByVariant[variant],
    headline: base.headline,
    highlightPhrase:
      base.highlightPhrase || (variant === 'T03' ? lastWord : firstWord),
    subhead: base.subhead || 'নির্ভরযোগ্য তথ্য ও পেশাদার সম্পাদনায় প্রস্তুতকৃত নিউজ কার্ড।',
    attribution: base.attribution || base.brandLabel || 'সম্পাদকীয় ডেস্ক',
    brandLabel: base.brandLabel || 'FAIZA MEDIA',
    ctaLabel: base.ctaLabel || 'বিস্তারিত দেখুন',
    footerLabel: base.footerLabel || 'সর্বস্বত্ব সংরক্ষিত • নির্ভুল সংবাদ',
    dateLabel: base.dateLabel || '',
  };
}

function detId(seed: string): string {
  return `ncstv3-${seed.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase()}`;
}

function makeText(params: {
  id: string;
  name: string;
  role: TextLayer['role'];
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  color: string;
  textAlign?: TextLayer['textAlign'];
  lineHeight?: number;
  letterSpacing?: number;
  rotation?: number;
  opacity?: number;
  highlightPhrase?: string;
  highlightColor?: string;
  highlightTextColor?: string;
  highlightStyle?: TextLayer['segments'][number]['highlightStyle'];
  bgColor?: string;
  bgPaddingX?: number;
  bgPaddingY?: number;
  bgRadius?: number;
  bgBorderColor?: string;
  bgBorderWidth?: number;
  strokeColor?: string;
  strokeWidth?: number;
  shadowEnabled?: boolean;
  shadowColor?: string;
  zIndex: number;
}): TextLayer {
  let segments = tokenizeTextIntoSegments(params.text);
  if (params.highlightPhrase && params.highlightPhrase.trim()) {
    const hStyle = params.highlightStyle ?? 'none';
    const patch =
      hStyle === 'none'
        ? { color: params.highlightTextColor || params.highlightColor || params.color }
        : {
            color: params.highlightTextColor || '#FFFFFF',
            highlightColor: params.highlightColor,
            highlightStyle: hStyle,
            highlightPaddingX: hStyle === 'pill' ? 14 : 8,
            highlightPaddingY: hStyle === 'pill' ? 4 : 2,
            highlightRadius: hStyle === 'pill' ? 999 : hStyle === 'rounded' ? 10 : 2,
          };
    segments = highlightPhraseInSegments(segments, params.highlightPhrase, patch);
  }

  return {
    id: params.id,
    name: params.name,
    type: 'text',
    role: params.role,
    segments,
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: Math.round(params.width),
    height: Math.round(params.height),
    rotation: params.rotation ?? 0,
    opacity: params.opacity ?? 1,
    locked: false,
    hidden: false,
    zIndex: params.zIndex,
    fontFamily: params.fontFamily,
    fontSize: Math.round(params.fontSize),
    fontWeight: params.fontWeight ?? 700,
    fontStyle: params.fontStyle ?? 'normal',
    color: params.color,
    textGradient: null,
    textAlign: params.textAlign ?? 'left',
    direction: 'auto',
    lineHeight: params.lineHeight ?? 1.24,
    letterSpacing: params.letterSpacing ?? 0,
    paragraphSpacing: 6,
    strokeColor: params.strokeColor ?? '#000000',
    strokeWidth: params.strokeWidth ?? 0,
    backgroundColor: params.bgColor ?? 'transparent',
    backgroundPaddingX: params.bgPaddingX ?? 0,
    backgroundPaddingY: params.bgPaddingY ?? 0,
    backgroundRadius: params.bgRadius ?? 0,
    backgroundBorderColor: params.bgBorderColor ?? 'transparent',
    backgroundBorderWidth: params.bgBorderWidth ?? 0,
    shadow: {
      ...DEFAULT_SHADOW,
      enabled: Boolean(params.shadowEnabled),
      color: params.shadowColor ?? 'rgba(0,0,0,0.6)',
      offsetY: 6,
      blur: 18,
    },
    glow: { ...DEFAULT_GLOW },
  };
}

function makeShape(params: {
  id: string;
  name: string;
  shapeKind: ShapeLayer['shapeKind'];
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor: string;
  fillGradient?: string | null;
  strokeColor?: string;
  strokeWidth?: number;
  borderRadius?: number;
  rotation?: number;
  opacity?: number;
  shadowEnabled?: boolean;
  labelText?: string;
  dashed?: boolean;
  zIndex: number;
}): ShapeLayer {
  return {
    id: params.id,
    name: params.name,
    type: 'shape',
    shapeKind: params.shapeKind,
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: Math.round(params.width),
    height: Math.round(params.height),
    rotation: params.rotation ?? 0,
    opacity: params.opacity ?? 1,
    locked: false,
    hidden: false,
    zIndex: params.zIndex,
    fillColor: params.fillColor,
    fillGradient: params.fillGradient ?? null,
    strokeColor: params.strokeColor ?? 'transparent',
    strokeWidth: params.strokeWidth ?? 0,
    borderRadius: params.borderRadius ?? 0,
    shadow: { ...DEFAULT_SHADOW, enabled: Boolean(params.shadowEnabled), offsetY: 10, blur: 24, color: 'rgba(0,0,0,0.4)' },
    glow: { ...DEFAULT_GLOW },
    dashed: params.dashed,
    labelText: params.labelText,
  };
}

function makeImagePlaceholder(params: {
  id: string;
  name: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  clipMask: ImageLayer['clipMask'];
  outlineStyle: ImageLayer['outlineStyle'];
  outlineColor: string;
  outlineWidth: number;
  borderRadius?: number;
  monochrome?: boolean;
  zIndex: number;
}): ImageLayer {
  return {
    id: params.id,
    name: params.name,
    type: 'image',
    src: '',
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: Math.round(params.width),
    height: Math.round(params.height),
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: params.zIndex,
    objectFit: 'cover',
    clipMask: params.clipMask,
    borderRadius: params.borderRadius ?? 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    brightness: 100,
    contrast: params.monochrome ? 118 : 104,
    saturation: params.monochrome ? 0 : 104,
    flipX: false,
    flipY: false,
    outlineStyle: params.outlineStyle,
    outlineColor: params.outlineColor,
    outlineWidth: params.outlineWidth,
    outlineOuterColor: '#FFFFFF',
    shadow: { ...DEFAULT_SHADOW, enabled: true, color: 'rgba(0,0,0,0.45)', offsetY: 14, blur: 32 },
    glow: { ...DEFAULT_GLOW },
    isCharacterPlaceholder: true,
    placeholderLabel: params.label,
  };
}

function pickContrastingText(bgHex: string): { primary: string; secondary: string; isDark: boolean } {
  const dark = isHexDark(bgHex);
  return dark
    ? { primary: '#FFFFFF', secondary: '#CBD5E1', isDark: true }
    : { primary: '#0F172A', secondary: '#334155', isDark: false };
}

function makeFontForDirection(profile: ReferenceDesignProfile, dir: DesignDirectionKey): string {
  const map: Record<DesignDirectionKey, string> = {
    editorial: profile.typography.bengaliFont,
    cinematic: 'Noto Serif Bengali',
    typographic: 'Anek Bangla',
    graphic: 'Hind Siliguri',
    premium: 'Tiro Bangla',
  };
  return map[dir];
}

export interface GeneratedUniqueResult {
  document: PosterDocument;
  designDirection: DesignDirectionKey;
  archetypeId: string;
}

/**
 * Generates one of 5 genuinely different architectural compositions inspired by
 * the reference's Style DNA (palette, font character, aspect ratio, mood, copy).
 * ZERO flattened reference JPEGs are ever embedded.
 */
export function buildUniqueV3Document(
  profile: ReferenceDesignProfile,
  variant: TemplateVariantCode
): GeneratedUniqueResult {
  const dir = VARIANT_DIRECTION_MAP[variant];
  const w = profile.canvasWidth;
  const h = profile.canvasHeight;
  const minDim = Math.min(w, h);
  const tid = `NCST-${profile.refCode}-${variant}`;
  const px = (n: number) => Math.round(n * w);
  const py = (n: number) => Math.round(n * h);

  const seed = profile.refNumber * 31 + ['T01', 'T02', 'T03', 'T04', 'T05'].indexOf(variant) * 7;
  const flipped = profile.refNumber % 2 === 0;
  const accent = profile.palette.accent || '#DC2626';
  const accent2 = profile.palette.accentSecondary || '#F59E0B';
  const bgPrimary = profile.palette.bgPrimary;
  const bgSecondary = profile.palette.bgSecondary;
  const tone = pickContrastingText(bgPrimary);
  const copy = getCopyForVariant(profile, variant);
  const font = makeFontForDirection(profile, dir);

  const cleanArtUrl = generateCleanArtBackgroundDataUri({
    width: w,
    height: h,
    direction: dir,
    bgPrimary,
    bgSecondary,
    accent,
    accentSecondary: accent2,
    seed,
  });

  const layers: PosterLayer[] = [];
  let z = 1;

  const archetypeSuffix = flipped ? 'B' : 'A';
  let archetypeId = `${dir}-${archetypeSuffix}`;
  let background: PosterBackground = {
    mode: 'image',
    color: bgPrimary,
    gradient: `linear-gradient(${profile.palette.gradientAngle}deg, ${bgPrimary} 0%, ${bgSecondary} 100%)`,
    imageUrl: cleanArtUrl,
    imageFit: 'cover',
    blur: 0,
    opacity: 1,
    overlayColor: '#000000',
    overlayOpacity: 0,
    pattern: 'none',
    patternColor: profile.patternColor,
    patternOpacity: 0,
    vignette: 0,
    noise: 0.03,
    splitRightColor: null,
  };

  if (dir === 'editorial') {
    // T01: Asymmetric Editorial Newsroom Card (Left Headline / Right Portrait, flips on even refs)
    archetypeId = `editorial-split-${archetypeSuffix}`;
    background = {
      ...background,
      pattern: 'islamic-grid',
      patternOpacity: 0.03,
      splitRightColor: tone.isDark ? bgSecondary : `${accent}14`,
      splitRightWidthPct: flipped ? 38 : 36,
      vignette: 0.08,
    };

    const textAlign: TextLayer['textAlign'] = flipped ? 'right' : 'left';
    const imgX = flipped ? 0.05 : 0.59;
    const ruleX = flipped ? 0.925 : 0.055;

    // Top brand badge & kicker strip
    layers.push(
      makeShape({
        id: detId(`${tid}-top-pill`),
        name: 'Editorial Category Pill',
        shapeKind: 'badge-pill',
        x: px(flipped ? 0.63 : 0.06),
        y: py(0.06),
        width: px(0.31),
        height: py(0.048),
        fillColor: accent,
        labelText: copy.kicker,
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-brand`),
        name: 'Brand Masthead',
        role: 'custom',
        text: copy.brandLabel,
        x: px(flipped ? 0.06 : 0.66),
        y: py(0.064),
        width: px(0.28),
        height: py(0.045),
        fontFamily: 'Inter',
        fontSize: minDim * 0.024,
        fontWeight: 800,
        color: tone.primary,
        textAlign: flipped ? 'left' : 'right',
        zIndex: z++,
      })
    );

    // Bold vertical editorial accent bar
    layers.push(
      makeShape({
        id: detId(`${tid}-vbar`),
        name: 'Vertical Editorial Rule',
        shapeKind: 'rect',
        x: px(ruleX),
        y: py(0.22),
        width: px(0.012),
        height: py(0.38),
        fillColor: accent,
        borderRadius: 6,
        zIndex: z++,
      })
    );

    // Quote accent glyph
    layers.push(
      makeText({
        id: detId(`${tid}-qmark`),
        name: 'Editorial Quote Mark',
        role: 'quote',
        text: '“',
        x: px(flipped ? 0.80 : 0.085),
        y: py(0.14),
        width: px(0.12),
        height: py(0.10),
        fontFamily: 'Noto Serif Bengali',
        fontSize: minDim * 0.12,
        fontWeight: 900,
        color: accent,
        opacity: 0.85,
        textAlign,
        zIndex: z++,
      })
    );

    // Portrait cutout frame opposite headline column
    layers.push(
      makeImagePlaceholder({
        id: detId(`${tid}-subject`),
        name: 'Editorial Portrait Slot',
        label: profile.subject.placeholderLabel || 'Portrait / News Photo',
        x: px(imgX),
        y: py(0.19),
        width: px(0.36),
        height: py(0.61),
        clipMask: 'rounded',
        borderRadius: 24,
        outlineStyle: 'white',
        outlineColor: '#FFFFFF',
        outlineWidth: 6,
        monochrome: profile.subject.monochrome,
        zIndex: z++,
      })
    );

    // Headline column
    layers.push(
      makeText({
        id: detId(`${tid}-headline`),
        name: 'Main Bengali Headline',
        role: 'heading',
        text: copy.headline,
        x: px(flipped ? 0.43 : 0.088),
        y: py(0.25),
        width: px(0.47),
        height: py(0.34),
        fontFamily: font,
        fontSize: minDim * 0.068,
        fontWeight: 800,
        color: tone.primary,
        highlightPhrase: copy.highlightPhrase,
        highlightColor: accent,
        highlightTextColor: '#FFFFFF',
        highlightStyle: 'marker',
        textAlign,
        lineHeight: 1.24,
        zIndex: z++,
      })
    );

    // Subhead / summary
    layers.push(
      makeText({
        id: detId(`${tid}-subhead`),
        name: 'Supporting Lead',
        role: 'subheading',
        text: copy.subhead,
        x: px(flipped ? 0.43 : 0.088),
        y: py(0.62),
        width: px(0.47),
        height: py(0.12),
        fontFamily: 'Hind Siliguri',
        fontSize: minDim * 0.028,
        fontWeight: 600,
        color: tone.secondary,
        textAlign,
        lineHeight: 1.38,
        zIndex: z++,
      })
    );

    // Attribution divider & credit
    layers.push(
      makeShape({
        id: detId(`${tid}-hrule`),
        name: 'Attribution Divider',
        shapeKind: 'line',
        x: px(0.06),
        y: py(0.845),
        width: px(0.88),
        height: 4,
        fillColor: accent,
        opacity: 0.7,
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-attr`),
        name: 'Source Attribution',
        role: 'author',
        text: `— ${copy.attribution}`,
        x: px(0.06),
        y: py(0.87),
        width: px(0.56),
        height: py(0.055),
        fontFamily: 'Noto Sans Bengali',
        fontSize: minDim * 0.026,
        fontWeight: 700,
        color: tone.primary,
        textAlign: 'left',
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-footer`),
        name: 'Footer Line',
        role: 'custom',
        text: copy.footerLabel,
        x: px(0.62),
        y: py(0.875),
        width: px(0.32),
        height: py(0.05),
        fontFamily: 'Noto Sans Bengali',
        fontSize: minDim * 0.02,
        fontWeight: 600,
        color: tone.secondary,
        textAlign: 'right',
        zIndex: z++,
      })
    );
  } else if (dir === 'cinematic') {
    // T02: Dramatic Spotlight Full-Bleed Hero + Lower-Third Scrim Headline Stage
    archetypeId = `cinematic-hero-${archetypeSuffix}`;
    background = {
      ...background,
      pattern: 'none',
      vignette: 0.56,
      noise: 0.06,
      overlayColor: '#020617',
      overlayOpacity: 0.22,
    };

    // Ambient rim glow orb behind hero portrait
    layers.push(
      makeShape({
        id: detId(`${tid}-orb`),
        name: 'Cinematic Rim Glow',
        shapeKind: 'gradient-orb',
        x: px(0.14),
        y: py(0.06),
        width: px(0.72),
        height: py(0.54),
        fillColor: accent,
        opacity: 0.65,
        zIndex: z++,
      })
    );

    // Top badge floating center
    layers.push(
      makeShape({
        id: detId(`${tid}-badge`),
        name: 'Cinematic Top Tag',
        shapeKind: 'badge-pill',
        x: px(0.33),
        y: py(0.048),
        width: px(0.34),
        height: py(0.042),
        fillColor: 'rgba(15,23,42,0.72)',
        strokeColor: accent,
        strokeWidth: 2,
        labelText: copy.kicker,
        zIndex: z++,
      })
    );

    // Large centered arch hero cutout portrait
    layers.push(
      makeImagePlaceholder({
        id: detId(`${tid}-subject`),
        name: 'Hero Subject Cutout',
        label: profile.subject.placeholderLabel || 'Hero Subject Photo',
        x: px(0.15),
        y: py(0.105),
        width: px(0.70),
        height: py(0.49),
        clipMask: 'arch',
        outlineStyle: 'gold',
        outlineColor: accent2,
        outlineWidth: 5,
        monochrome: profile.subject.monochrome,
        zIndex: z++,
      })
    );

    // Deep lower-third cinematic scrim band
    layers.push(
      makeShape({
        id: detId(`${tid}-scrim`),
        name: 'Lower-Third Scrim Panel',
        shapeKind: 'rounded-rect',
        x: px(0.05),
        y: py(0.55),
        width: px(0.90),
        height: py(0.39),
        fillGradient: 'linear-gradient(180deg, rgba(2,6,23,0.78) 0%, rgba(2,6,23,0.96) 100%)',
        fillColor: '#020617',
        strokeColor: `${accent}88`,
        strokeWidth: 2,
        borderRadius: 28,
        shadowEnabled: true,
        zIndex: z++,
      })
    );

    // Accent indicator bar above headline
    layers.push(
      makeShape({
        id: detId(`${tid}-accent-bar`),
        name: 'Spotlight Accent Bar',
        shapeKind: 'rect',
        x: px(0.40),
        y: py(0.585),
        width: px(0.20),
        height: 8,
        fillColor: accent2,
        borderRadius: 99,
        zIndex: z++,
      })
    );

    // Centered cinematic headline in lower third
    layers.push(
      makeText({
        id: detId(`${tid}-headline`),
        name: 'Cinematic Display Headline',
        role: 'heading',
        text: copy.headline,
        x: px(0.09),
        y: py(0.615),
        width: px(0.82),
        height: py(0.21),
        fontFamily: font,
        fontSize: minDim * 0.066,
        fontWeight: 800,
        color: '#FFFFFF',
        highlightPhrase: copy.highlightPhrase,
        highlightColor: accent2,
        highlightTextColor: accent2,
        highlightStyle: 'none',
        textAlign: 'center',
        lineHeight: 1.24,
        shadowEnabled: true,
        shadowColor: 'rgba(0,0,0,0.85)',
        zIndex: z++,
      })
    );

    // Centered attribution inside scrim
    layers.push(
      makeText({
        id: detId(`${tid}-attr`),
        name: 'Cinematic Attribution',
        role: 'author',
        text: `${copy.attribution}  •  ${copy.brandLabel}`,
        x: px(0.12),
        y: py(0.85),
        width: px(0.76),
        height: py(0.055),
        fontFamily: 'Hind Siliguri',
        fontSize: minDim * 0.025,
        fontWeight: 700,
        color: '#E2E8F0',
        textAlign: 'center',
        zIndex: z++,
      })
    );
  } else if (dir === 'typographic') {
    // T03: Bold Oversized Stacked Headline Poster + Diagonal Bottom Slab + Compact Corner Circle Cutout
    archetypeId = `typographic-poster-${archetypeSuffix}`;
    const darkPoster = profile.refNumber % 3 === 0 || tone.isDark;
    const ink = darkPoster ? '#FFFFFF' : '#0B1120';
    const subInk = darkPoster ? '#E2E8F0' : '#334155';

    background = {
      ...background,
      pattern: 'dots',
      patternOpacity: 0.08,
      vignette: 0.14,
      noise: 0.04,
    };

    // Bold angled decorative stripe behind oversized headline
    layers.push(
      makeShape({
        id: detId(`${tid}-diag-strip`),
        name: 'Diagonal Poster Ribbon',
        shapeKind: 'textured-strip',
        x: px(-0.08),
        y: py(0.49),
        width: px(1.16),
        height: py(0.065),
        fillColor: accent,
        rotation: -4,
        opacity: 0.92,
        zIndex: z++,
      })
    );

    // Giant kicker wordmark
    layers.push(
      makeText({
        id: detId(`${tid}-kicker`),
        name: 'Typographic Kicker',
        role: 'custom',
        text: `// ${copy.kicker.toUpperCase()}`,
        x: px(0.08),
        y: py(0.06),
        width: px(0.65),
        height: py(0.05),
        fontFamily: 'Inter',
        fontSize: minDim * 0.028,
        fontWeight: 900,
        color: accent2,
        letterSpacing: 3,
        textAlign: 'left',
        zIndex: z++,
      })
    );

    // Massive stacked Bengali headline commanding upper 50%
    layers.push(
      makeText({
        id: detId(`${tid}-headline`),
        name: 'Oversized Display Headline',
        role: 'heading',
        text: copy.headline,
        x: px(0.06),
        y: py(0.12),
        width: px(0.88),
        height: py(0.41),
        fontFamily: font,
        fontSize: minDim * 0.088,
        fontWeight: 900,
        color: ink,
        highlightPhrase: copy.highlightPhrase,
        highlightColor: accent,
        highlightTextColor: '#FFFFFF',
        highlightStyle: 'pill',
        textAlign: 'left',
        lineHeight: 1.15,
        zIndex: z++,
      })
    );

    // Subhead anchored lower-left on stark diagonal contrast slab
    layers.push(
      makeText({
        id: detId(`${tid}-subhead`),
        name: 'Typographic Lead Copy',
        role: 'body',
        text: copy.subhead,
        x: px(0.07),
        y: py(0.63),
        width: px(0.52),
        height: py(0.15),
        fontFamily: 'Hind Siliguri',
        fontSize: minDim * 0.029,
        fontWeight: 600,
        color: '#FFFFFF',
        textAlign: 'left',
        lineHeight: 1.35,
        zIndex: z++,
      })
    );

    // Compact corner circular cutout medallion
    layers.push(
      makeImagePlaceholder({
        id: detId(`${tid}-subject`),
        name: 'Corner Circular Cutout',
        label: 'Subject Badge',
        x: px(0.63),
        y: py(0.60),
        width: px(0.30),
        height: px(0.30),
        clipMask: 'circle',
        outlineStyle: 'white',
        outlineColor: '#FFFFFF',
        outlineWidth: 7,
        monochrome: profile.subject.monochrome,
        zIndex: z++,
      })
    );

    // Crisp bottom-left attribution + brand
    layers.push(
      makeText({
        id: detId(`${tid}-attr`),
        name: 'Poster Source Tag',
        role: 'author',
        text: `${copy.brandLabel}  |  ${copy.attribution}`,
        x: px(0.07),
        y: py(0.86),
        width: px(0.54),
        height: py(0.055),
        fontFamily: 'Noto Sans Bengali',
        fontSize: minDim * 0.024,
        fontWeight: 800,
        color: '#F8FAFC',
        textAlign: 'left',
        zIndex: z++,
      })
    );

    // Subtle secondary accent dot
    layers.push(
      makeShape({
        id: detId(`${tid}-dot`),
        name: 'Accent Marker Circle',
        shapeKind: 'circle',
        x: px(0.86),
        y: py(0.06),
        width: px(0.065),
        height: px(0.065),
        fillColor: accent2,
        strokeColor: subInk,
        strokeWidth: 0,
        zIndex: z++,
      })
    );
  } else if (dir === 'graphic') {
    // T04: Modern Graphic Modular Layout — Top Boxed Headline Banner + Lower-Left Hexagon Image + Right Info Stack
    archetypeId = `graphic-modular-${archetypeSuffix}`;
    background = {
      ...background,
      pattern: 'diagonal-lines',
      patternOpacity: 0.05,
      vignette: 0.06,
    };

    // Tilted accent ribbon behind banner
    layers.push(
      makeShape({
        id: detId(`${tid}-ribbon`),
        name: 'Angled Accent Ribbon',
        shapeKind: 'rounded-rect',
        x: px(0.04),
        y: py(0.065),
        width: px(0.92),
        height: py(0.28),
        fillGradient: `linear-gradient(125deg, ${accent} 0%, ${accent2} 100%)`,
        fillColor: accent,
        borderRadius: 30,
        rotation: -2,
        shadowEnabled: true,
        zIndex: z++,
      })
    );

    // Top elevated boxed headline (distinct background card container!)
    layers.push(
      makeText({
        id: detId(`${tid}-headline`),
        name: 'Banner Headline Card',
        role: 'heading',
        text: copy.headline,
        x: px(0.07),
        y: py(0.095),
        width: px(0.86),
        height: py(0.24),
        fontFamily: font,
        fontSize: minDim * 0.058,
        fontWeight: 800,
        color: '#FFFFFF',
        bgColor: 'rgba(10,15,28,0.86)',
        bgPaddingX: 28,
        bgPaddingY: 22,
        bgRadius: 24,
        bgBorderColor: accent2,
        bgBorderWidth: 3,
        highlightPhrase: copy.highlightPhrase,
        highlightColor: accent2,
        highlightTextColor: '#0F172A',
        highlightStyle: 'rounded',
        textAlign: 'center',
        lineHeight: 1.25,
        zIndex: z++,
      })
    );

    // Lower-left hexagon framed subject visual
    layers.push(
      makeImagePlaceholder({
        id: detId(`${tid}-subject`),
        name: 'Hexagon Framed Photo',
        label: profile.subject.placeholderLabel || 'Graphic Frame Photo',
        x: px(0.05),
        y: py(0.42),
        width: px(0.55),
        height: py(0.43),
        clipMask: 'hexagon',
        outlineStyle: 'white',
        outlineColor: '#FFFFFF',
        outlineWidth: 6,
        monochrome: profile.subject.monochrome,
        zIndex: z++,
      })
    );

    // Right modular info card stack
    layers.push(
      makeShape({
        id: detId(`${tid}-card-panel`),
        name: 'Modular Info Card',
        shapeKind: 'rounded-rect',
        x: px(0.62),
        y: py(0.44),
        width: px(0.33),
        height: py(0.39),
        fillColor: tone.isDark ? 'rgba(15,23,42,0.9)' : '#FFFFFF',
        strokeColor: accent,
        strokeWidth: 3,
        borderRadius: 24,
        shadowEnabled: true,
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-card-tag`),
        name: 'Module Category Tag',
        role: 'custom',
        text: copy.kicker,
        x: px(0.65),
        y: py(0.475),
        width: px(0.27),
        height: py(0.05),
        fontFamily: 'Hind Siliguri',
        fontSize: minDim * 0.025,
        fontWeight: 800,
        color: accent,
        textAlign: 'left',
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-card-body`),
        name: 'Module Summary Copy',
        role: 'body',
        text: copy.subhead,
        x: px(0.65),
        y: py(0.535),
        width: px(0.27),
        height: py(0.18),
        fontFamily: 'Noto Sans Bengali',
        fontSize: minDim * 0.023,
        fontWeight: 600,
        color: tone.primary,
        textAlign: 'left',
        lineHeight: 1.4,
        zIndex: z++,
      })
    );

    // CTA Pill button inside right module
    layers.push(
      makeShape({
        id: detId(`${tid}-cta-pill`),
        name: 'Action CTA Pill',
        shapeKind: 'badge-pill',
        x: px(0.65),
        y: py(0.745),
        width: px(0.27),
        height: py(0.055),
        fillColor: accent,
        labelText: copy.ctaLabel,
        zIndex: z++,
      })
    );

    // Bottom graphic footer bar
    layers.push(
      makeShape({
        id: detId(`${tid}-bottom-dock`),
        name: 'Graphic Footer Strip',
        shapeKind: 'rect',
        x: px(0),
        y: py(0.915),
        width: px(1),
        height: py(0.085),
        fillColor: '#0F172A',
        zIndex: z++,
      })
    );

    layers.push(
      makeText({
        id: detId(`${tid}-footer-brand`),
        name: 'Footer Brand & Credit',
        role: 'author',
        text: `${copy.brandLabel}   •   ${copy.attribution}`,
        x: px(0.06),
        y: py(0.935),
        width: px(0.88),
        height: py(0.045),
        fontFamily: 'Inter',
        fontSize: minDim * 0.024,
        fontWeight: 700,
        color: '#FFFFFF',
        textAlign: 'center',
        zIndex: z++,
      })
    );
  } else {
    // T05: Creative Premium Gallery Stage — Upper Centered Serif Lockup + Lower-Center Diamond Medallion in Concentric Halo
    archetypeId = `premium-gallery-${archetypeSuffix}`;
    background = {
      ...background,
      pattern: 'arabesque',
      patternOpacity: 0.04,
      vignette: 0.24,
    };

    // Top centered refined masthead
    layers.push(
      makeText({
        id: detId(`${tid}-kicker`),
        name: 'Premium Masthead Tag',
        role: 'custom',
        text: `✦  ${copy.brandLabel}  ✦`,
        x: px(0.15),
        y: py(0.055),
        width: px(0.70),
        height: py(0.042),
        fontFamily: 'Inter',
        fontSize: minDim * 0.023,
        fontWeight: 800,
        color: accent,
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: z++,
      })
    );

    // Refined centered serif headline in upper band (unboxed, contrast-matched to topTone)
    layers.push(
      makeText({
        id: detId(`${tid}-headline`),
        name: 'Premium Serif Headline',
        role: 'heading',
        text: copy.headline,
        x: px(0.10),
        y: py(0.115),
        width: px(0.80),
        height: py(0.24),
        fontFamily: font,
        fontSize: minDim * 0.06,
        fontWeight: 700,
        fontStyle: 'normal',
        color: tone.primary,
        highlightPhrase: copy.highlightPhrase,
        highlightColor: accent,
        highlightTextColor: accent,
        highlightStyle: 'underline',
        textAlign: 'center',
        lineHeight: 1.28,
        shadowEnabled: tone.isDark,
        shadowColor: 'rgba(0,0,0,0.45)',
        zIndex: z++,
      })
    );

    // Symmetrical ornamental gold divider rule
    layers.push(
      makeShape({
        id: detId(`${tid}-orn-line`),
        name: 'Symmetrical Gold Rule',
        shapeKind: 'line',
        x: px(0.26),
        y: py(0.37),
        width: px(0.48),
        height: 4,
        fillGradient: `linear-gradient(90deg, transparent, ${accent2}, transparent)`,
        fillColor: accent2,
        zIndex: z++,
      })
    );

    // Concentric halo behind lower-center diamond medallion
    layers.push(
      makeShape({
        id: detId(`${tid}-halo`),
        name: 'Premium Halo Ring',
        shapeKind: 'halo-circle',
        x: px(0.20),
        y: py(0.40),
        width: px(0.60),
        height: px(0.46),
        fillGradient: `radial-gradient(circle, ${accent}52 0%, transparent 72%)`,
        fillColor: accent,
        opacity: 0.85,
        zIndex: z++,
      })
    );

    // Centered luxury diamond focal portrait in lower stage
    layers.push(
      makeImagePlaceholder({
        id: detId(`${tid}-subject`),
        name: 'Focal Diamond Medallion',
        label: 'Featured Subject',
        x: px(0.29),
        y: py(0.43),
        width: px(0.42),
        height: px(0.38),
        clipMask: 'diamond',
        outlineStyle: 'gold',
        outlineColor: accent2,
        outlineWidth: 6,
        monochrome: profile.subject.monochrome,
        zIndex: z++,
      })
    );

    // Centered italic attribution below medallion
    layers.push(
      makeText({
        id: detId(`${tid}-attr`),
        name: 'Gallery Attribution',
        role: 'author',
        text: `— ${copy.attribution}`,
        x: px(0.16),
        y: py(0.825),
        width: px(0.68),
        height: py(0.05),
        fontFamily: 'Tiro Bangla',
        fontSize: minDim * 0.028,
        fontWeight: 600,
        fontStyle: 'italic',
        color: accent2,
        textAlign: 'center',
        zIndex: z++,
      })
    );

    // Subtle framed footer badge
    layers.push(
      makeShape({
        id: detId(`${tid}-footer-pill`),
        name: 'Premium Footer Badge',
        shapeKind: 'rounded-rect',
        x: px(0.24),
        y: py(0.89),
        width: px(0.52),
        height: py(0.048),
        fillColor: 'rgba(255,255,255,0.1)',
        strokeColor: `${accent2}99`,
        strokeWidth: 1.5,
        borderRadius: 99,
        labelText: copy.footerLabel,
        zIndex: z++,
      })
    );
  }

  return {
    designDirection: dir,
    archetypeId,
    document: {
      id: detId(`${tid}-doc`),
      title: `${profile.title} — ${VARIANT_LABELS_V3[variant]}`,
      category: 'News & Awareness',
      width: w,
      height: h,
      background,
      layers,
      updatedAt: new Date().toISOString(),
      sourceTemplateId: tid,
    },
  };
}
