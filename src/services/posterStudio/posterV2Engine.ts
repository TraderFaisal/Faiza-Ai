import type {
  ImageLayer,
  PosterBackground,
  PosterCategory,
  PosterLayer,
  PosterTemplate,
  ShapeLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import type { PosterV2CategoryId } from '../../types/creativeCatalog.ts';

export const POSTER_V2_CATEGORIES: Array<{
  id: PosterV2CategoryId;
  label: string;
  shortLabel: string;
  legacyCategory: PosterCategory;
}> = [
  { id: 'business_corporate', label: 'Business & Corporate', shortLabel: 'Business', legacyCategory: 'Business' },
  { id: 'social_digital_marketing', label: 'Social Media & Digital Marketing', shortLabel: 'Marketing', legacyCategory: 'Social Media' },
  { id: 'music_album_cover', label: 'Music & Album Cover', shortLabel: 'Music', legacyCategory: 'Cinematic' },
  { id: 'event_concert', label: 'Event & Concert', shortLabel: 'Events', legacyCategory: 'Cinematic' },
  { id: 'education_coaching', label: 'Education & Coaching', shortLabel: 'Education', legacyCategory: 'Educational' },
  { id: 'islamic_ramadan', label: 'Islamic & Ramadan', shortLabel: 'Islamic', legacyCategory: 'Islamic' },
  { id: 'fashion_lifestyle', label: 'Fashion & Lifestyle', shortLabel: 'Fashion', legacyCategory: 'Premium Editorial' },
  { id: 'food_restaurant', label: 'Food & Restaurant', shortLabel: 'Food', legacyCategory: 'Social Media' },
  { id: 'cinematic_creative_art', label: 'Cinematic & Creative Art', shortLabel: 'Creative', legacyCategory: 'Cinematic' },
  { id: 'personal_branding', label: 'Personal Branding & Portfolio', shortLabel: 'Personal', legacyCategory: 'Character' },
];

export type PosterV2Layout =
  | 'swiss_grid'
  | 'luxury_gold'
  | 'diagonal_slash'
  | 'vinyl_glow'
  | 'event_ticket'
  | 'academic_badge'
  | 'islamic_arch'
  | 'fashion_masthead'
  | 'menu_card'
  | 'personal_split';

export interface RawPosterV2Spec {
  id: string;
  name: string;
  layout: PosterV2Layout;
  size: '4:5' | '1:1' | '9:16' | '16:9';
  bg: [string, string];
  acc: [string, string];
  txt: [string, string];
  kicker: string;
  title: string;
  subtitle: string;
  cta: string;
  meta: string;
  font: string;
  tier?: 'free' | 'premium';
}

const SIZE_DIMS: Record<RawPosterV2Spec['size'], [number, number]> = {
  '4:5': [1080, 1350],
  '1:1': [1080, 1080],
  '9:16': [1080, 1920],
  '16:9': [1280, 720],
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(255,255,255,${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function getLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return 0.5;
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function inkOn(hex: string): string {
  return getLuminance(hex) > 0.52 ? '#0B0F17' : '#FFFFFF';
}

function pTxt(
  id: string,
  name: string,
  role: TextLayer['role'],
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
  fontFamily: string,
  fontSize: number,
  fontWeight: number,
  color: string,
  textAlign: TextLayer['textAlign'],
  zIndex: number,
  extra?: Partial<TextLayer>
): TextLayer {
  return {
    id,
    name,
    type: 'text',
    role,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex,
    segments: [{ id: `${id}-s0`, text }],
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle: 'normal',
    color,
    textAlign,
    direction: 'auto',
    lineHeight: 1.12,
    letterSpacing: 0,
    paragraphSpacing: 0,
    strokeColor: 'transparent',
    strokeWidth: 0,
    backgroundColor: 'transparent',
    backgroundPaddingX: 0,
    backgroundPaddingY: 0,
    backgroundRadius: 0,
    backgroundBorderColor: 'transparent',
    backgroundBorderWidth: 0,
    shadow: { enabled: false, color: 'rgba(0,0,0,0.55)', offsetX: 0, offsetY: 8, blur: 20 },
    glow: { enabled: false, color: '#22d3ee', blur: 20, spread: 0 },
    ...extra,
  };
}

function pShape(
  id: string,
  name: string,
  shapeKind: ShapeLayer['shapeKind'],
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: string,
  zIndex: number,
  extra?: Partial<ShapeLayer>
): ShapeLayer {
  return {
    id,
    name,
    type: 'shape',
    shapeKind,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex,
    fillColor,
    strokeColor: 'transparent',
    strokeWidth: 0,
    borderRadius: 0,
    shadow: { enabled: false, color: 'rgba(0,0,0,0.45)', offsetX: 0, offsetY: 10, blur: 24 },
    glow: { enabled: false, color: fillColor, blur: 22, spread: 0 },
    ...extra,
  };
}

function pImg(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  zIndex: number,
  clipMask: ImageLayer['clipMask'] = 'none',
  borderRadius = 0,
  extra?: Partial<ImageLayer>
): ImageLayer {
  return {
    id,
    name,
    type: 'image',
    src: '',
    isCharacterPlaceholder: true,
    placeholderLabel: label,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex,
    flipX: false,
    flipY: false,
    objectFit: 'cover',
    clipMask,
    borderRadius,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    brightness: 100,
    contrast: 108,
    saturation: 106,
    outlineStyle: 'none',
    outlineColor: '#ffffff',
    outlineOuterColor: '#000000',
    outlineWidth: 0,
    shadow: { enabled: true, color: 'rgba(0,0,0,0.48)', offsetX: 0, offsetY: 14, blur: 28 },
    glow: { enabled: false, color: '#ffffff', blur: 18, spread: 0 },
    ...extra,
  };
}

/**
 * Adds crisp L-shaped architectural corner brackets that render razor-sharp
 * both in lightweight gallery thumbnails and full-resolution exports.
 */
function addCornerTicks(
  layers: PosterLayer[],
  prefix: string,
  w: number,
  h: number,
  inset: number,
  len: number,
  thick: number,
  color: string,
  z: number,
  opacity = 0.85
) {
  layers.push(
    pShape(`${prefix}-ctl-h`, 'Corner TL H', 'rect', inset, inset, len, thick, color, z, { opacity }),
    pShape(`${prefix}-ctl-v`, 'Corner TL V', 'rect', inset, inset, thick, len, color, z, { opacity }),
    pShape(`${prefix}-ctr-h`, 'Corner TR H', 'rect', w - inset - len, inset, len, thick, color, z, { opacity }),
    pShape(`${prefix}-ctr-v`, 'Corner TR V', 'rect', w - inset - thick, inset, thick, len, color, z, { opacity }),
    pShape(`${prefix}-cbl-h`, 'Corner BL H', 'rect', inset, h - inset - thick, len, thick, color, z, { opacity }),
    pShape(`${prefix}-cbl-v`, 'Corner BL V', 'rect', inset, h - inset - len, thick, len, color, z, { opacity }),
    pShape(`${prefix}-cbr-h`, 'Corner BR H', 'rect', w - inset - len, h - inset - thick, len, thick, color, z, { opacity }),
    pShape(`${prefix}-cbr-v`, 'Corner BR V', 'rect', w - inset - thick, h - inset - len, thick, len, color, z, { opacity })
  );
}

/**
 * Builds rich layered CSS ambient backgrounds (spotlights + base gradient) that
 * look vivid even in lightweight thumbnailMode without GPU blur filters.
 */
function buildRichBackground(spec: RawPosterV2Spec, isLight: boolean): PosterBackground {
  const glowA = hexToRgba(spec.acc[0], isLight ? 0.16 : 0.34);
  const glowB = hexToRgba(spec.acc[1], isLight ? 0.11 : 0.26);
  const glowMid = hexToRgba(spec.acc[0], isLight ? 0.08 : 0.14);

  const gradient =
    spec.layout === 'islamic_arch'
      ? `radial-gradient(ellipse 72% 48% at 50% 28%, ${glowA} 0%, transparent 72%), radial-gradient(ellipse 68% 40% at 50% 96%, ${glowB} 0%, transparent 70%), linear-gradient(168deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`
      : spec.layout === 'vinyl_glow'
        ? `radial-gradient(circle at 50% 34%, ${glowA} 0%, transparent 56%), radial-gradient(circle at 82% 82%, ${glowB} 0%, transparent 52%), radial-gradient(circle at 14% 76%, ${glowMid} 0%, transparent 48%), linear-gradient(155deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`
        : spec.layout === 'luxury_gold'
          ? `radial-gradient(ellipse 68% 45% at 50% 18%, ${glowA} 0%, transparent 68%), radial-gradient(ellipse 55% 42% at 50% 88%, ${glowB} 0%, transparent 72%), linear-gradient(160deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`
          : spec.layout === 'diagonal_slash'
            ? `radial-gradient(circle at 18% 15%, ${glowA} 0%, transparent 54%), radial-gradient(circle at 88% 72%, ${glowB} 0%, transparent 58%), linear-gradient(138deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`
            : spec.layout === 'menu_card'
              ? `radial-gradient(circle at 50% 44%, ${glowA} 0%, transparent 58%), radial-gradient(circle at 86% 12%, ${glowB} 0%, transparent 45%), linear-gradient(165deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`
              : `radial-gradient(circle at 16% 18%, ${glowA} 0%, transparent 55%), radial-gradient(circle at 88% 82%, ${glowB} 0%, transparent 56%), linear-gradient(148deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 100%)`;

  return {
    mode: 'gradient',
    color: spec.bg[0],
    gradient,
    imageFit: 'cover',
    blur: 0,
    opacity: 1,
    overlayColor: '#000000',
    overlayOpacity: 0,
    pattern:
      spec.layout === 'islamic_arch'
        ? 'islamic-grid'
        : spec.layout === 'fashion_masthead' || spec.layout === 'menu_card'
          ? 'paper-grain'
          : spec.layout === 'vinyl_glow' || spec.layout === 'event_ticket'
            ? 'radial-rays'
            : spec.layout === 'swiss_grid' || spec.layout === 'academic_badge'
              ? 'dots'
              : 'diagonal-lines',
    patternColor: isLight ? '#0f172a' : spec.acc[0],
    patternOpacity: isLight ? 0.045 : 0.08,
    vignette: isLight ? 0.06 : 0.34,
    noise: isLight ? 0.018 : 0.028,
  };
}

function buildPosterLayers(spec: RawPosterV2Spec, w: number, h: number): {
  background: PosterBackground;
  layers: PosterLayer[];
} {
  const isWide = spec.size === '16:9';
  const isTall = spec.size === '9:16';
  const pad = Math.round(w * (isWide ? 0.055 : 0.072));
  const titleSz = Math.round(Math.min(w, h) * (isWide ? 0.095 : isTall ? 0.078 : 0.075));
  const subSz = Math.round(titleSz * (isWide ? 0.32 : 0.33));
  const metaSz = Math.round(Math.max(18, titleSz * (isWide ? 0.23 : 0.235)));
  const isLight = getLuminance(spec.bg[0]) > 0.56;
  const p = spec.id;
  const accInk0 = inkOn(spec.acc[0]);
  const accInk1 = inkOn(spec.acc[1]);
  const cardSurface = isLight ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.06)';
  const cardBorder = isLight ? hexToRgba(spec.acc[0], 0.28) : hexToRgba(spec.acc[0], 0.38);

  const background = buildRichBackground(spec, isLight);
  const layers: PosterLayer[] = [];

  if (spec.layout === 'islamic_arch') {
    const lanternW = Math.round(Math.min(w, h) * 0.082);
    const lanternH = Math.round(lanternW * 1.9);
    const rosetteSz = Math.round(Math.min(w, h) * 0.58);
    layers.push(
      // Atmospheric soft halo & geometric rosette watermark
      pShape(
        `${p}-hl`,
        'Sanctuary Glow',
        'halo-circle',
        Math.round(w * 0.5 - rosetteSz * 0.62),
        Math.round(h * 0.14),
        Math.round(rosetteSz * 1.24),
        Math.round(rosetteSz * 1.24),
        'transparent',
        1,
        {
          fillGradient: `radial-gradient(circle, ${hexToRgba(spec.acc[0], isLight ? 0.16 : 0.28)} 0%, ${hexToRgba(spec.acc[1], 0.08)} 48%, transparent 74%)`,
        }
      ),
      pShape(
        `${p}-rs`,
        'Geometric Rosette',
        'islamic-rosette',
        Math.round(w * 0.5 - rosetteSz * 0.5),
        Math.round(h * 0.22),
        rosetteSz,
        rosetteSz,
        spec.acc[0],
        1,
        { opacity: isLight ? 0.075 : 0.1 }
      ),
      // Layered gold border frames + corner brackets
      pShape(`${p}-fr1`, 'Outer Gold Frame', 'border-frame', 22, 22, w - 44, h - 44, 'transparent', 2, {
        strokeColor: spec.acc[0],
        strokeWidth: 4,
      }),
      pShape(`${p}-fr2`, 'Inner Hairline', 'rounded-rect', 40, 40, w - 80, h - 80, 'transparent', 2, {
        strokeColor: spec.acc[1],
        strokeWidth: 1.5,
        borderRadius: 16,
        opacity: 0.48,
      }),
      // Grand architectural arch with subtle tinted fill
      pShape(
        `${p}-ar-bg`,
        'Arch Fill',
        'islamic-arch',
        Math.round(w * 0.12),
        Math.round(h * 0.095),
        Math.round(w * 0.76),
        Math.round(h * 0.8),
        hexToRgba(spec.acc[0], isLight ? 0.055 : 0.08),
        2,
        { strokeColor: spec.acc[0], strokeWidth: 4.5 }
      ),
      // Hanging sanctuary lanterns flanking the crest
      pShape(`${p}-lt1`, 'Left Lantern', 'islamic-lantern', Math.round(w * 0.13), 36, lanternW, lanternH, spec.acc[0], 3, {
        opacity: 0.92,
      }),
      pShape(`${p}-lt2`, 'Right Lantern', 'islamic-lantern', w - Math.round(w * 0.13) - lanternW, 36, lanternW, lanternH, spec.acc[0], 3, {
        opacity: 0.92,
      }),
      // Crown crescent ornament
      pShape(
        `${p}-cr-ring`,
        'Crest Medallion',
        'circle',
        Math.round(w * 0.5 - 48),
        Math.round(h * 0.048),
        96,
        96,
        spec.bg[0],
        3,
        { strokeColor: spec.acc[0], strokeWidth: 3 }
      ),
      pShape(
        `${p}-cr`,
        'Crescent Ornament',
        'islamic-crescent',
        Math.round(w * 0.5 - 32),
        Math.round(h * 0.048 + 16),
        64,
        64,
        spec.acc[0],
        4
      ),
      // Kicker ribbon pill
      pTxt(
        `${p}-kk`,
        'Kicker',
        'subheading',
        Math.round(w * 0.22),
        Math.round(h * 0.175),
        Math.round(w * 0.56),
        48,
        spec.kicker,
        spec.font,
        metaSz + 2,
        800,
        spec.acc[1],
        'center',
        5,
        {
          backgroundColor: hexToRgba(spec.acc[0], isLight ? 0.12 : 0.16),
          backgroundBorderColor: hexToRgba(spec.acc[0], 0.55),
          backgroundBorderWidth: 1.5,
          backgroundRadius: 999,
          backgroundPaddingX: 20,
          backgroundPaddingY: 8,
          letterSpacing: 1.5,
        }
      ),
      // Metallic headline
      pTxt(
        `${p}-tt`,
        'Main Title',
        'heading',
        pad + 26,
        Math.round(h * 0.27),
        w - pad * 2 - 52,
        Math.round(h * 0.25),
        spec.title,
        spec.font,
        Math.round(titleSz * 0.96),
        800,
        spec.txt[0],
        'center',
        5,
        {
          textGradient: isLight
            ? undefined
            : `linear-gradient(180deg, #FFFFFF 0%, ${spec.txt[0]} 52%, ${spec.acc[1]} 100%)`,
          shadow: { enabled: !isLight, color: 'rgba(0,0,0,0.65)', offsetX: 0, offsetY: 8, blur: 20 },
        }
      ),
      pShape(`${p}-dv`, 'Ornate Divider', 'divider-ornate', Math.round(w * 0.26), Math.round(h * 0.54), Math.round(w * 0.48), 28, spec.acc[0], 4),
      // Subtle translucent verse box
      pShape(`${p}-sb-bg`, 'Quote Panel', 'rounded-rect', pad + 44, Math.round(h * 0.595), w - pad * 2 - 88, Math.round(h * 0.155), cardSurface, 3, {
        borderRadius: 18,
        strokeColor: hexToRgba(spec.acc[0], 0.34),
        strokeWidth: 1.5,
      }),
      pTxt(`${p}-sb`, 'Subtitle', 'body', pad + 72, Math.round(h * 0.618), w - pad * 2 - 144, Math.round(h * 0.12), spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'center', 5, {
        lineHeight: 1.42,
      }),
      // Gilded CTA pill with metallic gradient
      pShape(
        `${p}-bt`,
        'CTA Pill',
        'badge-pill',
        Math.round(w * 0.24),
        Math.round(h * 0.79),
        Math.round(w * 0.52),
        62,
        spec.acc[0],
        4,
        {
          fillGradient: `linear-gradient(135deg, ${spec.acc[1]} 0%, ${spec.acc[0]} 65%, ${spec.acc[0]} 100%)`,
          borderRadius: 999,
          strokeColor: hexToRgba('#FFFFFF', 0.45),
          strokeWidth: 1.5,
          shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.42), offsetX: 0, offsetY: 10, blur: 24 },
        }
      ),
      pTxt(`${p}-ct`, 'Footer CTA', 'author', Math.round(w * 0.26), Math.round(h * 0.806), Math.round(w * 0.48), 38, spec.cta, spec.font, metaSz + 2, 800, inkOn(spec.acc[0]), 'center', 5),
      // Refined bottom attribution rule + meta
      pShape(`${p}-ft-ln`, 'Footer Rule', 'rect', Math.round(w * 0.3), h - Math.round(h * 0.095), Math.round(w * 0.4), 2, hexToRgba(spec.acc[0], 0.45), 3),
      pTxt(`${p}-mt`, 'Bottom Meta', 'author', pad, h - Math.round(h * 0.08), w - pad * 2, 32, spec.meta, spec.font, metaSz - 1, 700, spec.txt[1], 'center', 4, {
        letterSpacing: 3,
      })
    );
    addCornerTicks(layers, p, w, h, 30, 38, 4, spec.acc[1], 5, 0.8);
  } else if (spec.layout === 'vinyl_glow') {
    const disc = Math.round(Math.min(w, h) * (isWide ? 0.56 : 0.44));
    const sleeveX = isWide ? pad + 20 : Math.round(w * 0.5 - disc * 0.56);
    const sleeveY = isWide ? Math.round(h * 0.5 - disc * 0.5) : Math.round(h * 0.175);
    const vinylX = sleeveX + Math.round(disc * 0.36);

    layers.push(
      // Concentric glowing stage rings
      pShape(
        `${p}-rg3`,
        'Outer Sonar Ring',
        'circle',
        Math.round(sleeveX - disc * 0.24),
        Math.round(sleeveY - disc * 0.24),
        Math.round(disc * 1.48),
        Math.round(disc * 1.48),
        'transparent',
        1,
        { strokeColor: hexToRgba(spec.acc[1], 0.2), strokeWidth: 2, dashed: true }
      ),
      pShape(
        `${p}-rg2`,
        'Mid Sonar Ring',
        'circle',
        Math.round(sleeveX - disc * 0.12),
        Math.round(sleeveY - disc * 0.12),
        Math.round(disc * 1.24),
        Math.round(disc * 1.24),
        hexToRgba(spec.acc[0], 0.1),
        1,
        { strokeColor: hexToRgba(spec.acc[0], 0.42), strokeWidth: 2 }
      ),
      // Classic peeking vinyl record with center label
      pShape(
        `${p}-vn`,
        'Vinyl Record',
        'circle',
        vinylX,
        sleeveY + Math.round(disc * 0.04),
        Math.round(disc * 0.92),
        Math.round(disc * 0.92),
        '#0A0A0E',
        2,
        {
          fillGradient: `radial-gradient(circle, ${spec.acc[0]} 0%, ${spec.acc[0]} 18%, #1F2430 19%, #090A0F 34%, #1C202B 49%, #08090D 66%, #171A23 82%, #050508 100%)`,
          strokeColor: hexToRgba(spec.acc[1], 0.45),
          strokeWidth: 2,
          shadow: { enabled: true, color: 'rgba(0,0,0,0.72)', offsetX: 12, offsetY: 14, blur: 32 },
        }
      ),
      pShape(
        `${p}-vn-sp`,
        'Spindle Hole',
        'circle',
        vinylX + Math.round(disc * 0.43),
        sleeveY + Math.round(disc * 0.47),
        Math.round(disc * 0.06),
        Math.round(disc * 0.06),
        spec.bg[0],
        3
      ),
      // Offset accent mat under artwork sleeve
      pShape(
        `${p}-mat`,
        'Sleeve Glow Rim',
        'rounded-rect',
        sleeveX - 10,
        sleeveY - 10,
        disc + 20,
        disc + 20,
        'transparent',
        3,
        {
          borderRadius: 30,
          strokeColor: spec.acc[1],
          strokeWidth: 3,
          fillGradient: `linear-gradient(135deg, ${hexToRgba(spec.acc[0], 0.35)}, ${hexToRgba(spec.acc[1], 0.15)})`,
          glow: { enabled: true, color: spec.acc[0], blur: 28, spread: 0 },
        }
      ),
      pImg(`${p}-im`, 'Album Artwork', sleeveX, sleeveY, disc, disc, 'Cover Photo', 4, 'rounded', 22),
      // Equalizer waveform bars (graphic visual signature!)
      ...[0.38, 0.72, 0.52, 0.96, 0.64, 1.0, 0.48, 0.82, 0.58, 0.9, 0.4, 0.68].map((amp, i) => {
        const barW = Math.max(8, Math.round(w * 0.011));
        const gap = Math.round(barW * 0.9);
        const totalEqW = 12 * barW + 11 * gap;
        const baseX = isWide ? sleeveX + disc + Math.round(disc * 0.42) : Math.round(w * 0.5 - totalEqW / 2);
        const baseY = isWide ? Math.round(h * 0.78) : Math.round(h * 0.848);
        const maxBarH = isWide ? 44 : 38;
        const barH = Math.max(10, Math.round(maxBarH * amp));
        return pShape(
          `${p}-eq-${i}`,
          `EQ Bar ${i + 1}`,
          'rounded-rect',
          baseX + i * (barW + gap),
          baseY - barH,
          barW,
          barH,
          i % 2 === 0 ? spec.acc[0] : spec.acc[1],
          3,
          { borderRadius: 99, opacity: 0.78 }
        );
      })
    );

    if (isWide) {
      const tx = sleeveX + disc + Math.round(disc * 0.42);
      const tw = w - tx - pad;
      layers.push(
        pTxt(`${p}-kk`, 'Genre Label', 'subheading', tx, Math.round(h * 0.2), tw, 36, spec.kicker, spec.font, metaSz, 800, spec.acc[1], 'left', 5, {
          letterSpacing: 4,
          uppercase: true,
        }),
        pTxt(`${p}-tt`, 'Album Title', 'heading', tx, Math.round(h * 0.28), tw, Math.round(h * 0.24), spec.title, spec.font, Math.round(titleSz * 0.96), 800, spec.txt[0], 'left', 5, {
          textGradient: `linear-gradient(120deg, #FFFFFF 0%, ${spec.acc[1]} 100%)`,
        }),
        pTxt(`${p}-sb`, 'Artist Name', 'body', tx, Math.round(h * 0.55), tw, 46, spec.subtitle, spec.font, subSz + 4, 700, spec.acc[0], 'left', 5),
        pTxt(`${p}-mt`, 'Release Meta', 'author', tx, Math.round(h * 0.83), tw, 34, `${spec.cta}  •  ${spec.meta}`, spec.font, metaSz, 700, spec.txt[1], 'left', 5)
      );
    } else {
      layers.push(
        pTxt(`${p}-kk`, 'Genre Label', 'subheading', Math.round(w * 0.22), Math.round(h * 0.055), Math.round(w * 0.56), 40, spec.kicker, spec.font, metaSz, 800, spec.acc[1], 'center', 5, {
          letterSpacing: 4,
          uppercase: true,
          backgroundColor: hexToRgba(spec.acc[0], 0.14),
          backgroundBorderColor: hexToRgba(spec.acc[1], 0.48),
          backgroundBorderWidth: 1.5,
          backgroundRadius: 999,
          backgroundPaddingY: 6,
        }),
        pTxt(`${p}-tt`, 'Album Title', 'heading', pad, Math.round(h * 0.655), w - pad * 2, Math.round(h * 0.11), spec.title, spec.font, Math.round(titleSz * 0.98), 800, spec.txt[0], 'center', 5, {
          textGradient: isLight ? undefined : `linear-gradient(135deg, #FFFFFF 15%, ${spec.acc[1]} 100%)`,
        }),
        pTxt(`${p}-sb`, 'Artist Name', 'body', pad, Math.round(h * 0.755), w - pad * 2, 46, spec.subtitle, spec.font, subSz + 3, 700, spec.acc[0], 'center', 5, {
          letterSpacing: 2,
        }),
        pShape(`${p}-ft-bar`, 'Meta Strip', 'rounded-rect', Math.round(w * 0.14), Math.round(h * 0.885), Math.round(w * 0.72), 50, cardSurface, 3, {
          borderRadius: 999,
          strokeColor: cardBorder,
          strokeWidth: 1.5,
        }),
        pTxt(`${p}-mt`, 'Release Meta', 'author', pad, Math.round(h * 0.897), w - pad * 2, 30, `${spec.cta}  •  ${spec.meta}`, spec.font, metaSz - 1, 700, spec.txt[1], 'center', 5, {
          letterSpacing: 2.5,
        })
      );
    }
    addCornerTicks(layers, p, w, h, 26, 30, 3, spec.acc[1], 5, 0.52);
  } else if (spec.layout === 'event_ticket') {
    const splitY = Math.round(h * 0.765);
    const notchSz = Math.round(Math.min(w, h) * 0.056);
    layers.push(
      // Hero photo + rich dual-tone scrim
      pImg(`${p}-im`, 'Hero Visual', 0, 0, w, Math.round(h * 0.58), 'Event Photo', 1),
      pShape(`${p}-sc`, 'Hero Scrim', 'rect', 0, Math.round(h * 0.18), w, Math.round(h * 0.44), 'transparent', 2, {
        fillGradient: `linear-gradient(180deg, ${hexToRgba(spec.bg[0], 0.1)} 0%, ${hexToRgba(spec.bg[0], 0.58)} 56%, ${spec.bg[0]} 98%)`,
      }),
      // Diagonal laser spotlight ribbons
      pShape(`${p}-beam1`, 'Stage Beam 1', 'rect', -60, Math.round(h * 0.08), Math.round(w * 0.7), 8, spec.acc[0], 2, {
        rotation: -18,
        opacity: 0.7,
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]}, transparent)`,
      }),
      pShape(`${p}-beam2`, 'Stage Beam 2', 'rect', Math.round(w * 0.36), Math.round(h * 0.12), Math.round(w * 0.7), 5, spec.acc[1], 2, {
        rotation: 16,
        opacity: 0.65,
        fillGradient: `linear-gradient(90deg, transparent, ${spec.acc[1]})`,
      }),
      // Ticket outer metallic border
      pShape(`${p}-tb-out`, 'Ticket Frame', 'rounded-rect', 18, 18, w - 36, h - 36, 'transparent', 3, {
        borderRadius: 24,
        strokeColor: hexToRgba(spec.acc[0], 0.52),
        strokeWidth: 2.5,
      }),
      // Top event badge + VIP star seal
      pShape(`${p}-bg`, 'Top Badge', 'rounded-rect', pad, Math.round(h * 0.048), 270, 50, spec.acc[0], 4, {
        borderRadius: 10,
        fillGradient: `linear-gradient(135deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.48), offsetX: 0, offsetY: 8, blur: 20 },
      }),
      pTxt(`${p}-kk`, 'Event Kicker', 'custom', pad + 10, Math.round(h * 0.059), 250, 30, spec.kicker, spec.font, metaSz, 800, accInk0, 'center', 5, {
        letterSpacing: 1.5,
      }),
      pShape(`${p}-st-bg`, 'VIP Medallion', 'circle', w - pad - 68, Math.round(h * 0.04), 68, 68, hexToRgba(spec.bg[0], 0.75), 4, {
        strokeColor: spec.acc[0],
        strokeWidth: 2.5,
      }),
      pShape(`${p}-st`, 'VIP Star', 'star', w - pad - 52, Math.round(h * 0.04 + 16), 36, 36, spec.acc[0], 5),
      // Massive stage headline
      pShape(`${p}-ttl-bar`, 'Accent Bar', 'rect', pad, Math.round(h * 0.5), 88, 7, spec.acc[0], 4, {
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]}, ${spec.acc[1]})`,
        borderRadius: 99,
      }),
      pTxt(`${p}-tt`, 'Event Title', 'heading', pad, Math.round(h * 0.525), w - pad * 2, Math.round(h * 0.145), spec.title, spec.font, Math.round(titleSz * 1.02), 900, spec.txt[0], 'left', 5, {
        textGradient: isLight ? undefined : `linear-gradient(180deg, #FFFFFF 20%, ${spec.txt[1]} 100%)`,
        shadow: { enabled: true, color: 'rgba(0,0,0,0.72)', offsetX: 0, offsetY: 8, blur: 18 },
      }),
      pTxt(`${p}-sb`, 'Lineup Info', 'body', pad, Math.round(h * 0.675), w - pad * 2, 62, spec.subtitle, spec.font, subSz + 1, 600, spec.txt[1], 'left', 5),
      // Authentic ticket perforation line + left/right semicircular stub notches
      pShape(`${p}-perf`, 'Perforation', 'rect', pad + 10, splitY, w - pad * 2 - 20, 3, 'transparent', 4, {
        strokeColor: hexToRgba(spec.acc[0], 0.6),
        strokeWidth: 2,
        dashed: true,
      }),
      pShape(`${p}-nl`, 'Left Stub Notch', 'circle', -Math.round(notchSz * 0.42), splitY - Math.round(notchSz * 0.5), notchSz, notchSz, '#05070B', 5, {
        strokeColor: spec.acc[0],
        strokeWidth: 2,
      }),
      pShape(`${p}-nr`, 'Right Stub Notch', 'circle', w - Math.round(notchSz * 0.58), splitY - Math.round(notchSz * 0.5), notchSz, notchSz, '#05070B', 5, {
        strokeColor: spec.acc[0],
        strokeWidth: 2,
      }),
      // Metallic ticket pass footer + barcode strips
      pShape(`${p}-tb`, 'Ticket Band', 'rounded-rect', pad, splitY + 26, w - pad * 2, h - splitY - 62, spec.acc[0], 3, {
        borderRadius: 18,
        fillGradient: `linear-gradient(125deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.38), offsetX: 0, offsetY: 10, blur: 24 },
      }),
      pTxt(`${p}-ct`, 'CTA Ticket', 'subheading', pad + 28, splitY + Math.round((h - splitY - 62) * 0.34), w - pad * 2 - 190, 46, spec.cta, spec.font, subSz + 6, 900, accInk0, 'left', 5),
      pTxt(`${p}-mt`, 'Date Venue', 'author', pad + 28, splitY + Math.round((h - splitY - 62) * 0.62), w - pad * 2 - 190, 32, spec.meta, spec.font, metaSz, 800, hexToRgba(accInk0, 0.85), 'left', 5, {
        letterSpacing: 1.5,
      }),
      // Stylized geometric ticket barcode on right stub
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) =>
        pShape(
          `${p}-bc-${i}`,
          `Barcode ${i}`,
          'rect',
          w - pad - 134 + i * 11,
          splitY + 48,
          i % 3 === 0 ? 6 : 3,
          Math.max(44, h - splitY - 108),
          hexToRgba(accInk0, i % 2 === 0 ? 0.88 : 0.45),
          5
        )
      )
    );
  } else if (spec.layout === 'luxury_gold') {
    const imgW = Math.round(w * 0.62);
    const imgH = Math.round(h * 0.35);
    const imgX = Math.round(w * 0.5 - imgW * 0.5);
    const imgY = Math.round(h * 0.175);
    layers.push(
      // Triple architectural gold frames
      pShape(`${p}-f1`, 'Outer Gold Frame', 'border-frame', 20, 20, w - 40, h - 40, 'transparent', 1, {
        strokeColor: spec.acc[0],
        strokeWidth: 4,
      }),
      pShape(`${p}-f2`, 'Inner Frame', 'border-frame', 40, 40, w - 80, h - 80, 'transparent', 1, {
        strokeColor: spec.acc[1],
        strokeWidth: 1.5,
        opacity: 0.42,
      }),
      // Soft halo behind focal subject
      pShape(
        `${p}-halo`,
        'Champagne Halo',
        'halo-circle',
        Math.round(w * 0.5 - imgW * 0.72),
        imgY - 40,
        Math.round(imgW * 1.44),
        Math.round(imgH + 90),
        'transparent',
        1,
        {
          fillGradient: `radial-gradient(ellipse, ${hexToRgba(spec.acc[0], isLight ? 0.14 : 0.25)} 0%, transparent 72%)`,
        }
      ),
      // Ornate top header flanking hairline rules
      pShape(`${p}-top-l`, 'Top Rule L', 'rect', pad + 12, Math.round(h * 0.095), Math.round(w * 0.16), 2, spec.acc[0], 3, { opacity: 0.7 }),
      pShape(`${p}-top-r`, 'Top Rule R', 'rect', w - pad - 12 - Math.round(w * 0.16), Math.round(h * 0.095), Math.round(w * 0.16), 2, spec.acc[0], 3, { opacity: 0.7 }),
      pTxt(`${p}-kk`, 'Overline', 'subheading', Math.round(w * 0.24), Math.round(h * 0.078), Math.round(w * 0.52), 36, spec.kicker, spec.font, metaSz, 800, spec.acc[0], 'center', 4, {
        letterSpacing: 4,
        uppercase: true,
      }),
      // Offset luxury backing plate behind portrait frame
      pShape(`${p}-im-bk`, 'Portrait Mat', 'rounded-rect', imgX + 16, imgY + 16, imgW, imgH, 'transparent', 2, {
        strokeColor: spec.acc[0],
        strokeWidth: 3,
        borderRadius: 14,
        opacity: 0.8,
      }),
      pShape(`${p}-im-fr`, 'Portrait Rim', 'rounded-rect', imgX - 6, imgY - 6, imgW + 12, imgH + 12, hexToRgba(spec.acc[0], 0.16), 2, {
        borderRadius: 16,
      }),
      pImg(`${p}-im`, 'Feature Photo', imgX, imgY, imgW, imgH, 'Subject Photo', 3, 'rounded', 12),
      // Floating luxury crest star
      pShape(`${p}-em`, 'Emblem Seal', 'circle', Math.round(w * 0.5 - 24), imgY + imgH - 18, 48, 48, spec.bg[0], 4, {
        strokeColor: spec.acc[0],
        strokeWidth: 2.5,
      }),
      pShape(`${p}-em-s`, 'Emblem Star', 'star', Math.round(w * 0.5 - 12), imgY + imgH - 6, 24, 24, spec.acc[0], 5),
      // Headline + divider + body
      pTxt(`${p}-tt`, 'Headline', 'heading', pad + 18, Math.round(h * 0.575), w - pad * 2 - 36, Math.round(h * 0.15), spec.title, spec.font, Math.round(titleSz * 0.9), 800, spec.txt[0], 'center', 4, {
        textGradient: isLight ? undefined : `linear-gradient(180deg, #FFFFFF 0%, ${spec.txt[0]} 60%, ${spec.acc[0]} 100%)`,
      }),
      pShape(`${p}-ln`, 'Ornate Divider', 'divider-diamond', Math.round(w * 0.3), Math.round(h * 0.728), Math.round(w * 0.4), 24, spec.acc[0], 4),
      pTxt(`${p}-sb`, 'Subtitle', 'body', pad + 38, Math.round(h * 0.762), w - pad * 2 - 76, 62, spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'center', 4, {
        lineHeight: 1.38,
      }),
      // Framed gold button CTA
      pShape(`${p}-bt`, 'CTA Outline', 'rounded-rect', Math.round(w * 0.25), Math.round(h * 0.842), Math.round(w * 0.5), 54, hexToRgba(spec.acc[0], 0.14), 3, {
        borderRadius: 999,
        strokeColor: spec.acc[0],
        strokeWidth: 2,
      }),
      pTxt(`${p}-ct`, 'CTA Label', 'author', Math.round(w * 0.26), Math.round(h * 0.855), Math.round(w * 0.48), 32, spec.cta, spec.font, metaSz + 1, 800, isLight ? spec.txt[0] : spec.acc[1], 'center', 4, {
        letterSpacing: 2.5,
        uppercase: true,
      }),
      pTxt(`${p}-mt`, 'Meta Info', 'author', pad, Math.round(h * 0.912), w - pad * 2, 28, spec.meta, spec.font, metaSz - 2, 600, spec.txt[1], 'center', 4, {
        letterSpacing: 3,
      })
    );
    addCornerTicks(layers, p, w, h, 30, 42, 4, spec.acc[0], 5, 0.92);
  } else if (spec.layout === 'academic_badge') {
    const hdH = Math.round(h * 0.25);
    layers.push(
      // Vibrant angled gradient header band
      pShape(`${p}-hd`, 'Top Band', 'rect', 0, 0, w, hdH, spec.acc[0], 1, {
        fillGradient: `linear-gradient(128deg, ${spec.acc[0]} 0%, ${hexToRgba(spec.acc[0], 0.82)} 70%, ${spec.acc[1]} 100%)`,
      }),
      // Decorative translucent geometric rings in header
      pShape(`${p}-hc1`, 'Header Ring 1', 'circle', w - 190, -70, 260, 260, 'transparent', 2, {
        strokeColor: hexToRgba('#FFFFFF', 0.22),
        strokeWidth: 16,
      }),
      pShape(`${p}-hc2`, 'Header Ring 2', 'circle', -60, Math.round(hdH * 0.45), 140, 140, hexToRgba('#FFFFFF', 0.14), 2),
      // Batch badge chip inside header
      pShape(`${p}-kp`, 'Batch Pill', 'badge-pill', Math.round(w * 0.28), Math.round(h * 0.036), Math.round(w * 0.44), 44, spec.acc[1], 3, {
        borderRadius: 999,
      }),
      pTxt(`${p}-kk`, 'Batch Tag', 'custom', Math.round(w * 0.29), Math.round(h * 0.045), Math.round(w * 0.42), 30, spec.kicker, spec.font, metaSz - 1, 800, accInk1, 'center', 4, {
        letterSpacing: 1.5,
      }),
      pTxt(`${p}-tt`, 'Course Title', 'heading', pad, Math.round(h * 0.098), w - pad * 2, Math.round(h * 0.12), spec.title, spec.font, Math.round(titleSz * 0.86), 800, accInk0, 'center', 4),
      // Photo frame with bold offset backing block
      pShape(`${p}-im-bk`, 'Photo Backing', 'rounded-rect', pad + 14, Math.round(h * 0.285) + 14, w - pad * 2, Math.round(h * 0.34), spec.acc[1], 1, {
        borderRadius: 24,
        opacity: 0.72,
      }),
      pShape(`${p}-im-fr`, 'Photo Rim', 'rounded-rect', pad - 4, Math.round(h * 0.285) - 4, w - pad * 2 + 8, Math.round(h * 0.34) + 8, spec.bg[0], 2, {
        borderRadius: 24,
        strokeColor: spec.acc[0],
        strokeWidth: 3,
      }),
      pImg(`${p}-im`, 'Instructor / Campus', pad, Math.round(h * 0.285), w - pad * 2, Math.round(h * 0.34), 'Photo', 3, 'rounded', 22),
      // Feature strip with left vertical accent bar
      pShape(`${p}-bd`, 'Highlight Strip', 'rounded-rect', pad, Math.round(h * 0.658), w - pad * 2, Math.round(h * 0.118), cardSurface, 2, {
        borderRadius: 18,
        strokeColor: hexToRgba(spec.acc[0], 0.45),
        strokeWidth: 2,
      }),
      pShape(`${p}-bd-bar`, 'Left Accent Bar', 'rounded-rect', pad + 14, Math.round(h * 0.678), 8, Math.round(h * 0.078), spec.acc[0], 3, {
        borderRadius: 99,
      }),
      pTxt(`${p}-sb`, 'Highlights', 'body', pad + 40, Math.round(h * 0.686), w - pad * 2 - 64, 68, spec.subtitle, spec.font, subSz, 700, spec.txt[0], 'left', 4, {
        lineHeight: 1.38,
      }),
      // Bold dual-layer CTA button
      pShape(`${p}-bt-sh`, 'CTA Plate', 'badge-pill', Math.round(w * 0.19) + 6, Math.round(h * 0.808) + 8, Math.round(w * 0.62), 66, spec.acc[0], 2, {
        borderRadius: 999,
        opacity: 0.42,
      }),
      pShape(`${p}-bt`, 'CTA Button', 'badge-pill', Math.round(w * 0.19), Math.round(h * 0.808), Math.round(w * 0.62), 66, spec.acc[1], 3, {
        borderRadius: 999,
        fillGradient: `linear-gradient(135deg, ${spec.acc[1]} 0%, ${spec.acc[0]} 120%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[1], 0.4), offsetX: 0, offsetY: 10, blur: 20 },
      }),
      pTxt(`${p}-ct`, 'Enroll CTA', 'subheading', Math.round(w * 0.21), Math.round(h * 0.824), Math.round(w * 0.58), 36, spec.cta, spec.font, subSz + 3, 900, accInk1, 'center', 4),
      pTxt(`${p}-mt`, 'Institute Info', 'author', pad, Math.round(h * 0.905), w - pad * 2, 32, spec.meta, spec.font, metaSz - 1, 700, spec.txt[1], 'center', 4, {
        letterSpacing: 2,
      })
    );
  } else if (spec.layout === 'fashion_masthead') {
    layers.push(
      // Editorial micro header + thick masthead bar
      pTxt(`${p}-ed-l`, 'Issue Line', 'author', pad, Math.round(h * 0.025), Math.round(w * 0.45), 24, 'EDITORIAL EDITION', spec.font, Math.max(14, metaSz - 5), 700, spec.acc[0], 'left', 4, {
        letterSpacing: 3,
      }),
      pTxt(`${p}-ed-r`, 'Year Tag', 'author', w - pad - 200, Math.round(h * 0.025), 200, 24, 'NO. 07 / 2027', spec.font, Math.max(14, metaSz - 5), 700, spec.txt[1], 'right', 4, {
        letterSpacing: 2.5,
      }),
      pShape(`${p}-rl-top`, 'Header Rule', 'rect', pad, Math.round(h * 0.052), w - pad * 2, 2, spec.txt[0], 3, { opacity: 0.75 }),
      pTxt(`${p}-kk`, 'Masthead', 'heading', pad, Math.round(h * 0.064), w - pad * 2, Math.round(h * 0.075), spec.kicker, spec.font, Math.round(titleSz * 0.76), 900, spec.txt[0], 'center', 4, {
        letterSpacing: 9,
        uppercase: true,
      }),
      pShape(`${p}-rl`, 'Accent Rule', 'rect', pad, Math.round(h * 0.132), w - pad * 2, 3, spec.acc[0], 3),
      // Editorial portrait with offset magazine mat
      pShape(`${p}-mat`, 'Editorial Mat', 'rect', pad + 18, Math.round(h * 0.175) + 18, w - pad * 2, Math.round(h * 0.51), spec.acc[0], 1, {
        opacity: isLight ? 0.16 : 0.25,
      }),
      pImg(`${p}-im`, 'Editorial Portrait', pad, Math.round(h * 0.175), w - pad * 2, Math.round(h * 0.51), 'Fashion Photo', 2, 'none', 0),
      // Overlapping cover headline plaque
      pShape(`${p}-ov`, 'Cover Plaque', 'rect', Math.round(w * 0.1), Math.round(h * 0.635), Math.round(w * 0.8), Math.round(h * 0.165), isLight ? 'rgba(255,255,255,0.92)' : hexToRgba(spec.bg[0], 0.92), 4, {
        strokeColor: hexToRgba(spec.acc[0], 0.48),
        strokeWidth: 2,
      }),
      pTxt(`${p}-tt`, 'Collection Title', 'heading', Math.round(w * 0.13), Math.round(h * 0.665), Math.round(w * 0.74), Math.round(h * 0.115), spec.title, spec.font, Math.round(titleSz * 0.92), 800, spec.txt[0], 'center', 5),
      pShape(`${p}-dv`, 'Hairline Rule', 'rect', Math.round(w * 0.4), Math.round(h * 0.822), Math.round(w * 0.2), 3, spec.acc[0], 4),
      pTxt(`${p}-sb`, 'Season Tagline', 'body', pad + 20, Math.round(h * 0.842), w - pad * 2 - 40, 44, spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'center', 4),
      pTxt(`${p}-mt`, 'Brand Footer', 'author', pad, Math.round(h * 0.912), w - pad * 2, 32, `${spec.cta}  •  ${spec.meta}`, spec.font, metaSz - 1, 800, spec.acc[0], 'center', 4, {
        letterSpacing: 3,
        uppercase: true,
      })
    );
    addCornerTicks(layers, p, w, h, 24, 34, 2.5, spec.acc[0], 5, 0.55);
  } else if (spec.layout === 'menu_card') {
    const plateSz = Math.round(Math.min(w, h) * 0.45);
    const plateX = Math.round(w * 0.5 - plateSz / 2);
    const plateY = Math.round(h * 0.245);
    layers.push(
      // Gourmet double frame + top chef ribbon
      pShape(`${p}-fr`, 'Menu Frame', 'rounded-rect', 22, 22, w - 44, h - 122, 'transparent', 1, {
        borderRadius: 22,
        strokeColor: hexToRgba(spec.acc[0], 0.48),
        strokeWidth: 2.5,
      }),
      pShape(`${p}-bg`, 'Top Accent Bar', 'rect', 0, 0, w, Math.round(h * 0.02), spec.acc[0], 2, {
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]}, ${spec.acc[1]})`,
      }),
      // Chef ribbon header
      pShape(`${p}-rb`, 'Chef Ribbon', 'ribbon-banner', Math.round(w * 0.24), Math.round(h * 0.048), Math.round(w * 0.52), 48, spec.acc[0], 3),
      pTxt(`${p}-kk`, 'Kitchen Tag', 'custom', Math.round(w * 0.26), Math.round(h * 0.059), Math.round(w * 0.48), 28, spec.kicker, spec.font, metaSz - 1, 800, accInk0, 'center', 4, {
        letterSpacing: 3,
        uppercase: true,
      }),
      pTxt(`${p}-tt`, 'Dish Title', 'heading', pad, Math.round(h * 0.112), w - pad * 2, Math.round(h * 0.115), spec.title, spec.font, Math.round(titleSz * 0.94), 800, spec.txt[0], 'center', 4),
      // Concentric dashed decorative plate halo
      pShape(`${p}-pr-halo`, 'Plate Glow', 'halo-circle', plateX - 54, plateY - 54, plateSz + 108, plateSz + 108, 'transparent', 1, {
        fillGradient: `radial-gradient(circle, ${hexToRgba(spec.acc[0], isLight ? 0.18 : 0.34)} 0%, transparent 72%)`,
      }),
      pShape(`${p}-pr-dash`, 'Plate Rim', 'circle', plateX - 24, plateY - 24, plateSz + 48, plateSz + 48, 'transparent', 2, {
        strokeColor: spec.acc[0],
        strokeWidth: 3,
        dashed: true,
        opacity: 0.72,
      }),
      pShape(`${p}-pr-solid`, 'Plate Inner Rim', 'circle', plateX - 8, plateY - 8, plateSz + 16, plateSz + 16, spec.acc[1], 2, {
        opacity: 0.24,
      }),
      pImg(`${p}-im`, 'Food Photography', plateX, plateY, plateSz, plateSz, 'Food Photo', 3, 'circle', 999),
      // Luxury tilted offer price badge seal
      pShape(`${p}-pr-ring`, 'Offer Seal Outer', 'circle', plateX + plateSz - 108, plateY - 12, 152, 152, spec.acc[0], 4, {
        fillGradient: `linear-gradient(135deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        rotation: 8,
        strokeColor: '#FFFFFF',
        strokeWidth: 4,
        shadow: { enabled: true, color: 'rgba(0,0,0,0.45)', offsetX: 0, offsetY: 10, blur: 20 },
      }),
      pTxt(`${p}-ct`, 'Offer Text', 'subheading', plateX + plateSz - 94, plateY + 34, 124, 66, spec.cta, spec.font, subSz, 900, accInk0, 'center', 5, {
        rotation: 8,
      }),
      // Appetizing menu description card
      pShape(`${p}-dv`, 'Divider', 'divider-dots', Math.round(w * 0.3), Math.round(h * 0.688), Math.round(w * 0.4), 22, spec.acc[0], 3),
      pTxt(`${p}-sb`, 'Dish Details', 'body', pad + 32, Math.round(h * 0.725), w - pad * 2 - 64, 86, spec.subtitle, spec.font, subSz + 1, 500, spec.txt[1], 'center', 4, {
        lineHeight: 1.4,
      }),
      // Strong brand footer order strip
      pShape(`${p}-fb-top`, 'Footer Glow Strip', 'rect', 0, h - Math.round(h * 0.095) - 5, w, 5, spec.acc[0], 4),
      pShape(`${p}-fb`, 'Footer Band', 'rect', 0, h - Math.round(h * 0.095), w, Math.round(h * 0.095), spec.acc[1], 3),
      pTxt(`${p}-mt`, 'Order Info', 'author', pad, h - Math.round(h * 0.064), w - pad * 2, 36, spec.meta, spec.font, metaSz + 2, 800, accInk1, 'center', 4, {
        letterSpacing: 2,
      })
    );
  } else if (spec.layout === 'personal_split') {
    const leftW = Math.round(w * 0.52);
    layers.push(
      // Dramatic split architectural panel + diagonal wedge
      pShape(`${p}-rt`, 'Accent Panel', 'rect', leftW, 0, w - leftW, h, spec.acc[0], 1, {
        fillGradient: `linear-gradient(160deg, ${hexToRgba(spec.acc[0], 0.32)} 0%, ${hexToRgba(spec.acc[1], 0.14)} 100%)`,
      }),
      pShape(`${p}-rt-ln`, 'Split Divider', 'rect', leftW - 2, 0, 4, h, spec.acc[0], 2, { opacity: 0.65 }),
      pShape(`${p}-ring`, 'Portrait Halo Ring', 'circle', Math.round(w * 0.54), Math.round(h * 0.08), Math.round(w * 0.42), Math.round(w * 0.42), 'transparent', 2, {
        strokeColor: hexToRgba(spec.acc[1], 0.36),
        strokeWidth: 3,
        dashed: true,
      }),
      // Offset accent card behind portrait
      pShape(`${p}-im-bk`, 'Portrait Card Back', 'rounded-rect', Math.round(w * 0.515), Math.round(h * 0.135), Math.round(w * 0.43), Math.round(h * 0.75), spec.acc[0], 2, {
        borderRadius: 28,
        opacity: 0.25,
      }),
      pImg(`${p}-im`, 'Portrait Cutout', Math.round(w * 0.49), Math.round(h * 0.115), Math.round(w * 0.44), Math.round(h * 0.76), 'Your Portrait', 3, 'rounded', 24, {
        outlineStyle: 'custom',
        outlineColor: spec.acc[0],
        outlineWidth: 3,
      }),
      // Left editorial brand rail
      pShape(`${p}-br`, 'Tag Bar', 'rounded-rect', pad, Math.round(h * 0.155), 82, 9, spec.acc[0], 4, {
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]}, ${spec.acc[1]})`,
        borderRadius: 99,
      }),
      pTxt(`${p}-kk`, 'Role Label', 'custom', pad, Math.round(h * 0.19), leftW - pad - 14, 34, spec.kicker, spec.font, metaSz, 800, spec.acc[1], 'left', 4, {
        letterSpacing: 2.5,
        uppercase: true,
      }),
      pTxt(`${p}-tt`, 'Full Name', 'heading', pad, Math.round(h * 0.25), leftW - pad - 14, Math.round(h * 0.26), spec.title, spec.font, Math.round(titleSz * 0.92), 900, spec.txt[0], 'left', 4, {
        textGradient: isLight ? undefined : `linear-gradient(155deg, #FFFFFF 22%, ${spec.acc[1]} 100%)`,
      }),
      // Frosted bio card with accent left stripe
      pShape(`${p}-bio-bg`, 'Bio Card', 'rounded-rect', pad, Math.round(h * 0.525), leftW - pad - 24, Math.round(h * 0.18), cardSurface, 2, {
        borderRadius: 16,
        strokeColor: cardBorder,
        strokeWidth: 1.5,
      }),
      pShape(`${p}-bio-ln`, 'Bio Accent', 'rect', pad, Math.round(h * 0.545), 5, Math.round(h * 0.14), spec.acc[0], 3),
      pTxt(`${p}-sb`, 'Bio Summary', 'body', pad + 20, Math.round(h * 0.548), leftW - pad - 56, Math.round(h * 0.14), spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'left', 4, {
        lineHeight: 1.38,
      }),
      // Pill CTA button
      pShape(`${p}-bt`, 'Contact Pill', 'badge-pill', pad, Math.round(h * 0.76), 286, 60, spec.acc[0], 4, {
        borderRadius: 999,
        fillGradient: `linear-gradient(135deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.44), offsetX: 0, offsetY: 10, blur: 22 },
      }),
      pTxt(`${p}-ct`, 'CTA', 'subheading', pad + 14, Math.round(h * 0.775), 258, 34, spec.cta, spec.font, metaSz + 2, 800, accInk0, 'center', 5),
      pTxt(`${p}-mt`, 'Social Handle', 'author', pad, Math.round(h * 0.862), leftW - pad, 34, spec.meta, spec.font, metaSz - 1, 700, spec.txt[1], 'left', 4, {
        letterSpacing: 1.5,
      })
    );
    addCornerTicks(layers, p, w, h, 24, 30, 3, spec.acc[0], 5, 0.55);
  } else if (spec.layout === 'diagonal_slash') {
    layers.push(
      // Dual dynamic diagonal slash ribbons
      pShape(`${p}-sl2`, 'Back Slash', 'rect', -120, Math.round(h * 0.34), w + 240, Math.round(h * 0.065), spec.acc[1], 1, {
        rotation: -6,
        opacity: 0.7,
      }),
      pShape(`${p}-sl`, 'Main Diagonal Accent', 'rect', -120, Math.round(h * 0.4), w + 240, Math.round(h * 0.16), spec.acc[0], 1, {
        rotation: -6,
        opacity: 0.92,
        fillGradient: `linear-gradient(95deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
      }),
      // Corner dynamic geometric triangle accent
      pShape(`${p}-tri`, 'Corner Accent', 'triangle', w - 160, -40, 210, 210, spec.acc[1], 1, {
        opacity: 0.25,
        rotation: 28,
      }),
      // Framed hero visual
      pShape(`${p}-im-bk`, 'Hero Shadow Block', 'rounded-rect', pad + 14, Math.round(h * 0.075) + 14, w - pad * 2, Math.round(h * 0.415), '#000000', 2, {
        borderRadius: 22,
        opacity: isLight ? 0.16 : 0.48,
      }),
      pShape(`${p}-im-fr`, 'Hero Rim', 'rounded-rect', pad - 4, Math.round(h * 0.075) - 4, w - pad * 2 + 8, Math.round(h * 0.415) + 8, spec.acc[1], 2, {
        borderRadius: 24,
        opacity: 0.55,
      }),
      pImg(`${p}-im`, 'Hero Image', pad, Math.round(h * 0.075), w - pad * 2, Math.round(h * 0.415), 'Feature Photo', 3, 'rounded', 20),
      // Tilted kinetic kicker sticker
      pShape(`${p}-kp`, 'Kicker Sticker', 'rounded-rect', pad, Math.round(h * 0.515), 270, 44, spec.acc[1], 4, {
        borderRadius: 8,
        rotation: -2,
        shadow: { enabled: true, color: 'rgba(0,0,0,0.45)', offsetX: 0, offsetY: 6, blur: 16 },
      }),
      pTxt(`${p}-kk`, 'Kicker', 'custom', pad + 10, Math.round(h * 0.525), 250, 28, spec.kicker, spec.font, metaSz - 1, 900, accInk1, 'center', 5, {
        letterSpacing: 2,
        rotation: -2,
      }),
      // Bold headline + kinetic accent underline
      pTxt(`${p}-tt`, 'Headline', 'heading', pad, Math.round(h * 0.58), w - pad * 2, Math.round(h * 0.16), spec.title, spec.font, Math.round(titleSz * 0.98), 900, spec.txt[0], 'left', 4, {
        shadow: { enabled: !isLight, color: 'rgba(0,0,0,0.6)', offsetX: 0, offsetY: 8, blur: 18 },
      }),
      pShape(`${p}-ul`, 'Title Strike', 'rounded-rect', pad, Math.round(h * 0.742), 148, 8, spec.acc[0], 3, {
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]}, ${spec.acc[1]})`,
        borderRadius: 99,
      }),
      pTxt(`${p}-sb`, 'Description', 'body', pad, Math.round(h * 0.768), w - pad * 2, 62, spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'left', 4),
      // Bold dual-accent CTA button + arrow
      pShape(`${p}-bt`, 'CTA Block', 'rounded-rect', pad, Math.round(h * 0.855), 290, 62, spec.acc[1], 3, {
        borderRadius: 14,
        fillGradient: `linear-gradient(125deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.45), offsetX: 0, offsetY: 10, blur: 20 },
      }),
      pTxt(`${p}-ct`, 'CTA Label', 'subheading', pad + 14, Math.round(h * 0.87), 220, 34, spec.cta, spec.font, metaSz + 2, 900, accInk0, 'center', 5),
      pShape(`${p}-ar`, 'CTA Arrow', 'arrow', pad + 236, Math.round(h * 0.873), 34, 24, accInk0, 5),
      pTxt(`${p}-mt`, 'Footer Meta', 'author', w - pad - 320, Math.round(h * 0.872), 320, 32, spec.meta, spec.font, metaSz - 1, 700, spec.txt[1], 'right', 4, {
        letterSpacing: 1.8,
      })
    );
  } else {
    // Museum-grade Modern Swiss Grid
    layers.push(
      // Architectural hairline grid lines
      pShape(`${p}-vg1`, 'Grid Col 1', 'rect', pad, 0, 1.5, h, isLight ? '#0f172a' : '#ffffff', 1, { opacity: 0.08 }),
      pShape(`${p}-vg2`, 'Grid Col 2', 'rect', Math.round(w * 0.5), 0, 1.5, h, isLight ? '#0f172a' : '#ffffff', 1, { opacity: 0.07 }),
      pShape(`${p}-vg3`, 'Grid Col 3', 'rect', w - pad, 0, 1.5, h, isLight ? '#0f172a' : '#ffffff', 1, { opacity: 0.08 }),
      // Top gradient accent bar
      pShape(`${p}-bar`, 'Grid Top Bar', 'rect', 0, 0, w, Math.round(h * 0.018), spec.acc[0], 2, {
        fillGradient: `linear-gradient(90deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
      }),
      // Corner Swiss circle ornament
      pShape(`${p}-orb`, 'Bauhaus Arc', 'circle', w - 180, Math.round(h * 0.04), 240, 240, spec.acc[0], 1, {
        opacity: isLight ? 0.1 : 0.16,
      }),
      // Top index bar with dot indicator
      pShape(`${p}-dot`, 'Index Dot', 'circle', pad, Math.round(h * 0.056), 16, 16, spec.acc[0], 4),
      pTxt(`${p}-kk`, 'Index Tag', 'custom', pad + 26, Math.round(h * 0.05), Math.round(w * 0.56), 34, spec.kicker, spec.font, metaSz, 800, spec.acc[0], 'left', 4, {
        letterSpacing: 2.5,
        uppercase: true,
      }),
      pTxt(`${p}-mt`, 'Edition', 'author', w - pad - 240, Math.round(h * 0.05), 240, 34, spec.meta, spec.font, metaSz - 2, 700, spec.txt[1], 'right', 4, {
        letterSpacing: 2,
      }),
      pTxt(`${p}-tt`, 'Swiss Title', 'heading', pad, Math.round(h * 0.105), w - pad * 2, Math.round(h * 0.2), spec.title, spec.font, Math.round(titleSz * 0.96), 900, spec.txt[0], 'left', 4),
      pShape(`${p}-rl-a`, 'Grid Rule Accent', 'rect', pad, Math.round(h * 0.322), Math.round(w * 0.28), 6, spec.acc[0], 3),
      pShape(`${p}-rl`, 'Grid Rule', 'rect', pad, Math.round(h * 0.326), w - pad * 2, 2, hexToRgba(spec.txt[0], 0.22), 2),
      // Offset shadow frame + visual block
      pShape(`${p}-im-bk`, 'Visual Backing', 'rounded-rect', pad + 14, Math.round(h * 0.362) + 14, w - pad * 2, Math.round(h * 0.388), spec.acc[1], 1, {
        borderRadius: 16,
        opacity: isLight ? 0.22 : 0.34,
      }),
      pImg(`${p}-im`, 'Visual Block', pad, Math.round(h * 0.362), w - pad * 2, Math.round(h * 0.388), 'Photo', 3, 'rounded', 14, {
        outlineStyle: 'custom',
        outlineColor: hexToRgba(spec.acc[0], 0.48),
        outlineWidth: 2,
      }),
      // Clean two-column footer
      pTxt(`${p}-sb`, 'Supporting Copy', 'body', pad, Math.round(h * 0.785), Math.round(w * 0.56), 86, spec.subtitle, spec.font, subSz, 500, spec.txt[1], 'left', 4, {
        lineHeight: 1.38,
      }),
      pShape(`${p}-bt`, 'CTA Chip', 'rounded-rect', w - pad - 280, Math.round(h * 0.798), 280, 64, spec.acc[0], 3, {
        borderRadius: 14,
        fillGradient: `linear-gradient(135deg, ${spec.acc[0]} 0%, ${spec.acc[1]} 100%)`,
        shadow: { enabled: true, color: hexToRgba(spec.acc[0], 0.42), offsetX: 0, offsetY: 10, blur: 22 },
      }),
      pTxt(`${p}-ct`, 'CTA Text', 'subheading', w - pad - 268, Math.round(h * 0.815), 216, 34, spec.cta, spec.font, metaSz + 2, 900, accInk0, 'center', 4),
      pShape(`${p}-ar`, 'Arrow', 'arrow', w - pad - 54, Math.round(h * 0.819), 34, 22, accInk0, 5)
    );
  }

  return { background, layers };
}

export function makePosterV2Group(
  catId: PosterV2CategoryId,
  specs: RawPosterV2Spec[]
): PosterTemplate[] {
  const catMeta = POSTER_V2_CATEGORIES.find((c) => c.id === catId)!;
  return specs.map((spec) => {
    const [width, height] = SIZE_DIMS[spec.size];
    const { background, layers } = buildPosterLayers(spec, width, height);
    return {
      id: spec.id,
      name: spec.name,
      category: catMeta.legacyCategory,
      subCategory: catMeta.label,
      tags: ['poster-v2', catId, catMeta.shortLabel.toLowerCase(), spec.layout, spec.size, spec.tier === 'premium' ? 'premium' : 'free'],
      width,
      height,
      layoutArchetype: spec.layout,
      background,
      layers,
    };
  });
}
