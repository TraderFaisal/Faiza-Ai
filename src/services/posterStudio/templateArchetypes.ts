import {
  DEFAULT_GLOW,
  DEFAULT_SHADOW,
  type ImageLayer,
  type PosterBackground,
  type PosterCategory,
  type PosterLayer,
  type PosterTemplate,
  type ShapeElementKind,
  type ShapeLayer,
  type TextLayer,
  type TextSegment,
} from '../../types/posterStudio.ts';
import { DEFAULT_BACKGROUND } from './backgroundPresets.ts';

export type ArchetypeId =
  | 'split-crimson'
  | 'editorial-halo'
  | 'stacked-bold'
  | 'blended-strip'
  | 'marker-glow'
  | 'islamic-arch'
  | 'cinematic-dark'
  | 'geometric-card'
  | 'arabic-dual'
  | 'minimal-rule'
  | 'magazine-grid'
  | 'story-vertical';

export interface TemplateSeed {
  id: string;
  name: string;
  category: PosterCategory;
  subCategory: string;
  archetype: ArchetypeId;
  width?: number;
  height?: number;
  tags?: string[];
  quote: string;
  /** Optional Arabic ayah/dua/calligraphy line */
  arabic?: string;
  /** Optional small eyebrow/tag label */
  tag?: string;
  /** Optional author/reference */
  author: string;
  /** Phrases to highlight in primary accent color/marker */
  primaryHighlights?: string[];
  /** Phrases to highlight in secondary accent color/marker */
  secondaryHighlights?: string[];
  /** Optional full bar highlight phrase (white text on solid pill bar) */
  barHighlight?: string;
  /** Optional stroked line text */
  strokedLine?: string;
  /** Palette customization per template */
  bgPrimary: string;
  bgSecondary?: string;
  accent: string;
  accent2?: string;
  textColor: string;
  fontMain: string;
  fontAuthor?: string;
  pattern?: PosterBackground['pattern'];
  showCharacterSlot?: boolean;
  characterLabel?: string;
}

function makeSegments(
  text: string,
  opts: {
    baseColor: string;
    accent: string;
    accent2: string;
    primaryHighlights?: string[];
    secondaryHighlights?: string[];
    markerMode?: 'text-color' | 'marker' | 'pill' | 'underline';
    barHighlight?: string;
  }
): TextSegment[] {
  let parts: TextSegment[] = [{ id: 's0', text }];

  const applyPhrase = (phrase: string, patch: Partial<TextSegment>) => {
    const clean = phrase.trim();
    if (!clean) return;
    const next: TextSegment[] = [];
    let counter = 0;
    for (const seg of parts) {
      const idx = seg.text.indexOf(clean);
      if (idx === -1) {
        next.push(seg);
        continue;
      }
      if (idx > 0) {
        next.push({ ...seg, id: `${seg.id}a${counter++}`, text: seg.text.slice(0, idx) });
      }
      next.push({
        ...seg,
        ...patch,
        id: `${seg.id}m${counter++}`,
        text: seg.text.slice(idx, idx + clean.length),
      });
      if (idx + clean.length < seg.text.length) {
        next.push({
          ...seg,
          id: `${seg.id}b${counter++}`,
          text: seg.text.slice(idx + clean.length),
        });
      }
    }
    parts = next;
  };

  if (opts.barHighlight) {
    applyPhrase(opts.barHighlight, {
      color: '#ffffff',
      highlightColor: opts.accent,
      highlightStyle: 'rounded',
      highlightPaddingX: 16,
      highlightPaddingY: 4,
      highlightRadius: 10,
      fontWeight: 800,
    });
  }

  for (const p of opts.primaryHighlights || []) {
    if (opts.markerMode === 'marker') {
      applyPhrase(p, {
        color: '#111827',
        highlightColor: opts.accent,
        highlightStyle: 'marker',
        highlightPaddingX: 10,
        highlightPaddingY: 2,
        highlightOpacity: 0.92,
      });
    } else if (opts.markerMode === 'pill') {
      applyPhrase(p, {
        color: '#ffffff',
        highlightColor: opts.accent,
        highlightStyle: 'pill',
        highlightPaddingX: 14,
        highlightPaddingY: 3,
      });
    } else if (opts.markerMode === 'underline') {
      applyPhrase(p, {
        color: opts.accent,
        highlightColor: opts.accent,
        highlightStyle: 'underline',
        highlightPaddingX: 2,
        highlightPaddingY: 2,
      });
    } else {
      applyPhrase(p, { color: opts.accent, fontWeight: 800 });
    }
  }

  for (const p of opts.secondaryHighlights || []) {
    if (opts.markerMode === 'marker') {
      applyPhrase(p, {
        color: '#ffffff',
        highlightColor: opts.accent2,
        highlightStyle: 'rounded',
        highlightPaddingX: 10,
        highlightPaddingY: 2,
        highlightRadius: 6,
      });
    } else if (opts.markerMode === 'pill') {
      applyPhrase(p, {
        color: '#111827',
        highlightColor: opts.accent2,
        highlightStyle: 'rounded',
        highlightPaddingX: 10,
        highlightPaddingY: 2,
        highlightRadius: 6,
      });
    } else {
      applyPhrase(p, { color: opts.accent2, fontWeight: 800 });
    }
  }

  return parts.map((p, i) => ({ ...p, id: `seg-${i}`, color: p.color || opts.baseColor }));
}

function makeText(
  id: string,
  name: string,
  role: TextLayer['role'],
  segments: TextSegment[],
  rect: { x: number; y: number; w: number; h: number },
  opts: Partial<TextLayer>
): TextLayer {
  return {
    id,
    name,
    type: 'text',
    role,
    segments,
    fontFamily: opts.fontFamily || 'Noto Sans Bengali',
    fontSize: opts.fontSize || 54,
    fontWeight: opts.fontWeight || 700,
    fontStyle: opts.fontStyle || 'normal',
    color: opts.color || '#111827',
    textGradient: opts.textGradient || null,
    textAlign: opts.textAlign || 'left',
    direction: opts.direction || 'auto',
    lineHeight: opts.lineHeight || 1.35,
    letterSpacing: opts.letterSpacing || 0,
    paragraphSpacing: opts.paragraphSpacing || 8,
    strokeColor: opts.strokeColor || '#111827',
    strokeWidth: opts.strokeWidth || 0,
    backgroundColor: opts.backgroundColor || 'transparent',
    backgroundPaddingX: opts.backgroundPaddingX || 0,
    backgroundPaddingY: opts.backgroundPaddingY || 0,
    backgroundRadius: opts.backgroundRadius || 0,
    backgroundBorderColor: opts.backgroundBorderColor || 'transparent',
    backgroundBorderWidth: opts.backgroundBorderWidth || 0,
    shadow: opts.shadow || { ...DEFAULT_SHADOW },
    glow: opts.glow || { ...DEFAULT_GLOW },
    x: rect.x,
    y: rect.y,
    width: rect.w,
    height: rect.h,
    rotation: opts.rotation || 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    hidden: false,
    zIndex: opts.zIndex ?? 5,
  };
}

function makeShape(
  id: string,
  name: string,
  shapeKind: ShapeElementKind,
  rect: { x: number; y: number; w: number; h: number },
  opts: Partial<ShapeLayer>
): ShapeLayer {
  return {
    id,
    name,
    type: 'shape',
    shapeKind,
    fillColor: opts.fillColor ?? '#dc2626',
    fillGradient: opts.fillGradient ?? null,
    strokeColor: opts.strokeColor ?? 'transparent',
    strokeWidth: opts.strokeWidth ?? 0,
    borderRadius: opts.borderRadius ?? 0,
    shadow: opts.shadow || { ...DEFAULT_SHADOW },
    glow: opts.glow || { ...DEFAULT_GLOW },
    x: rect.x,
    y: rect.y,
    width: rect.w,
    height: rect.h,
    rotation: opts.rotation || 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    hidden: false,
    zIndex: opts.zIndex ?? 2,
    labelText: opts.labelText,
  };
}

function makeCharacterPlaceholder(
  id: string,
  label: string,
  rect: { x: number; y: number; w: number; h: number },
  outlineStyle: ImageLayer['outlineStyle'] = 'double',
  outlineColor = '#ffffff',
  outlineOuterColor = '#7f0606',
  zIndex = 6
): ImageLayer {
  return {
    id,
    name: label,
    type: 'image',
    src: '',
    isCharacterPlaceholder: true,
    placeholderLabel: label,
    flipX: false,
    flipY: false,
    objectFit: 'contain',
    clipMask: 'none',
    borderRadius: 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    outlineStyle,
    outlineColor,
    outlineOuterColor,
    outlineWidth: 10,
    shadow: { ...DEFAULT_SHADOW, enabled: true, blur: 22, offsetY: 8 },
    glow: { ...DEFAULT_GLOW },
    x: rect.x,
    y: rect.y,
    width: rect.w,
    height: rect.h,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex,
  };
}

export function buildTemplateFromSeed(seed: TemplateSeed): PosterTemplate {
  const width = seed.width || 1080;
  const height = seed.height || 1080;
  const accent2 = seed.accent2 || '#15803d';
  const fontAuthor = seed.fontAuthor || 'Noto Serif Bengali';
  const showChar = seed.showCharacterSlot !== false;

  let background: PosterBackground = {
    ...DEFAULT_BACKGROUND,
    mode: 'solid',
    color: seed.bgPrimary,
    pattern: seed.pattern || 'none',
    patternColor: seed.accent,
    patternOpacity: seed.pattern && seed.pattern !== 'none' ? 0.1 : 0,
  };

  const layers: PosterLayer[] = [];

  switch (seed.archetype) {
    case 'split-crimson': {
      background = {
        ...background,
        mode: 'solid',
        color: seed.bgPrimary,
        splitRightColor: seed.bgSecondary || '#7f0606',
        splitRightWidthPct: 41,
      };
      layers.push(
        makeShape(`${seed.id}-ribbon`, 'Quote Ribbon', 'quote-ribbon', { x: 64, y: 0, w: 84, h: 162 }, {
          fillColor: seed.bgSecondary || seed.accent,
          zIndex: 2,
        }),
        makeText(
          `${seed.id}-quote`,
          'Main Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'text-color',
          }),
          { x: 64, y: Math.round(height * 0.25), w: Math.round(width * 0.52), h: Math.round(height * 0.42) },
          { fontFamily: seed.fontMain, fontSize: 58, fontWeight: 800, lineHeight: 1.32, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-author`,
          'Author Line',
          'author',
          [{ id: 'a0', text: `— ${seed.author}`, color: seed.textColor }],
          { x: 64, y: Math.round(height * 0.69), w: Math.round(width * 0.5), h: 72 },
          { fontFamily: fontAuthor, fontSize: 28, fontWeight: 600, opacity: 0.85, zIndex: 4 }
        )
      );
      if (seed.tag) {
        layers.push(
          makeShape(`${seed.id}-tag-bg`, 'Category Tag Bar', 'badge-pill', { x: Math.round(width * 0.66), y: 54, w: 280, h: 48 }, {
            fillColor: 'rgba(255,255,255,0.14)',
            strokeColor: 'rgba(255,255,255,0.45)',
            strokeWidth: 2,
            zIndex: 3,
          }),
          makeText(
            `${seed.id}-tag`,
            'Tag Label',
            'custom',
            [{ id: 't0', text: seed.tag, color: '#ffffff' }],
            { x: Math.round(width * 0.66), y: 63, w: 280, h: 36 },
            { fontFamily: 'Outfit', fontSize: 21, fontWeight: 700, textAlign: 'center', letterSpacing: 1.5, zIndex: 5 }
          )
        );
      }
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Add Portrait Cutout',
            { x: Math.round(width * 0.54), y: Math.round(height * 0.3), w: Math.round(width * 0.42), h: Math.round(height * 0.7) },
            'double',
            '#ffffff',
            seed.bgSecondary || '#5a0404',
            6
          )
        );
      }
      break;
    }

    case 'editorial-halo': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: seed.bgSecondary
          ? `linear-gradient(155deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary} 100%)`
          : `linear-gradient(180deg, ${seed.bgPrimary} 0%, #f8fafc 100%)`,
      };
      layers.push(
        makeShape(`${seed.id}-halo`, 'Accent Halo Circle', 'halo-circle', {
          x: Math.round(width * 0.58),
          y: Math.round(height * 0.48),
          w: 320,
          h: 320,
        }, {
          fillColor: accent2,
          opacity: 0.92,
          zIndex: 2,
        }),
        makeText(
          `${seed.id}-quote`,
          'Main Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'text-color',
          }),
          { x: 76, y: Math.round(height * 0.25), w: Math.round(width * 0.56), h: Math.round(height * 0.38) },
          { fontFamily: seed.fontMain, fontSize: 58, fontWeight: 700, lineHeight: 1.32, zIndex: 4 }
        ),
        makeShape(`${seed.id}-sq`, 'Author Square Bullet', 'rect', { x: 76, y: Math.round(height * 0.655), w: 14, h: 14 }, {
          fillColor: seed.textColor,
          zIndex: 4,
        }),
        makeText(
          `${seed.id}-author`,
          'Author Line',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.textColor }],
          { x: 102, y: Math.round(height * 0.64), w: Math.round(width * 0.48), h: 64 },
          { fontFamily: fontAuthor, fontSize: 27, fontWeight: 600, zIndex: 4 }
        )
      );
      if (seed.tag) {
        layers.push(
          makeText(
            `${seed.id}-tag`,
            'Eyebrow Tag',
            'custom',
            [{ id: 'tg0', text: seed.tag, color: seed.accent }],
            { x: 76, y: Math.round(height * 0.16), w: 420, h: 42 },
            { fontFamily: 'Outfit', fontSize: 22, fontWeight: 700, letterSpacing: 2.5, zIndex: 4 }
          )
        );
      }
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Portrait Over Halo',
            { x: Math.round(width * 0.55), y: Math.round(height * 0.31), w: Math.round(width * 0.4), h: Math.round(height * 0.69) },
            'white',
            '#ffffff',
            accent2,
            6
          )
        );
      }
      break;
    }

    case 'stacked-bold': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: seed.bgSecondary
          ? `linear-gradient(180deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary} 100%)`
          : `radial-gradient(circle at 50% 25%, ${seed.bgPrimary} 0%, #f1f5f9 100%)`,
      };
      layers.push(
        makeShape(`${seed.id}-halo`, 'Bottom Sun Halo', 'halo-circle', {
          x: Math.round(width * 0.31),
          y: Math.round(height * 0.66),
          w: Math.round(width * 0.38),
          h: Math.round(width * 0.38),
        }, { fillColor: accent2, zIndex: 2 }),
        makeText(
          `${seed.id}-quote`,
          'Stacked Headline',
          'heading',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            barHighlight: seed.barHighlight,
            markerMode: 'text-color',
          }),
          { x: 64, y: Math.round(height * 0.09), w: width - 128, h: Math.round(height * 0.38) },
          { fontFamily: seed.fontMain, fontSize: 56, fontWeight: 800, textAlign: 'center', lineHeight: 1.4, zIndex: 4 }
        )
      );
      if (seed.strokedLine) {
        layers.push(
          makeText(
            `${seed.id}-stroke`,
            'Outlined Accent Line',
            'subheading',
            [{ id: 'st0', text: `• ${seed.strokedLine} •`, color: seed.textColor }],
            { x: 96, y: Math.round(height * 0.45), w: width - 192, h: 78 },
            { fontFamily: seed.fontMain, fontSize: 50, fontWeight: 800, textAlign: 'center', strokeColor: seed.accent, strokeWidth: 2, zIndex: 4 }
          )
        );
      }
      layers.push(
        makeText(
          `${seed.id}-author`,
          'Author Line',
          'author',
          [{ id: 'au0', text: `▪ ${seed.author}`, color: seed.textColor }],
          { x: 84, y: Math.round(height * 0.545), w: width - 168, h: 52 },
          { fontFamily: fontAuthor, fontSize: 27, fontWeight: 600, textAlign: 'center', zIndex: 4 }
        )
      );
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Center Portrait',
            { x: Math.round(width * 0.3), y: Math.round(height * 0.59), w: Math.round(width * 0.4), h: Math.round(height * 0.41) },
            'white',
            '#ffffff',
            accent2,
            6
          )
        );
      }
      break;
    }

    case 'blended-strip': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: seed.bgSecondary
          ? `linear-gradient(135deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary} 100%)`
          : `linear-gradient(145deg, ${seed.bgPrimary} 0%, #e0f2fe 100%)`,
      };
      layers.push(
        makeShape(`${seed.id}-strip`, 'Bottom Textured Strip', 'textured-strip', {
          x: 0,
          y: Math.round(height * 0.84),
          w: width,
          h: Math.round(height * 0.16),
        }, { fillColor: seed.accent, zIndex: 2 }),
        makeShape(`${seed.id}-qmark`, 'Quote Marks', 'quote-mark-classic', { x: 56, y: 48, w: 92, h: 72 }, {
          fillColor: accent2,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-quote`,
          'Highlighted Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'marker',
          }),
          { x: 64, y: Math.round(height * 0.17), w: Math.round(width * 0.62), h: Math.round(height * 0.48) },
          { fontFamily: seed.fontMain, fontSize: 52, fontWeight: 700, lineHeight: 1.46, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-author`,
          'Author Line',
          'author',
          [{ id: 'a0', text: `— ${seed.author}`, color: seed.textColor }],
          { x: 64, y: Math.round(height * 0.69), w: Math.round(width * 0.56), h: 58 },
          { fontFamily: fontAuthor, fontSize: 27, fontWeight: 600, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-foot`,
          'Strip Caption',
          'custom',
          [{ id: 'ft0', text: seed.tag || 'FAIZA POSTER STUDIO', color: '#ffffff' }],
          { x: 64, y: Math.round(height * 0.895), w: Math.round(width * 0.5), h: 46 },
          { fontFamily: 'Outfit', fontSize: 24, fontWeight: 700, letterSpacing: 2.2, zIndex: 5 }
        )
      );
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Right Cutout Portrait',
            { x: Math.round(width * 0.57), y: Math.round(height * 0.36), w: Math.round(width * 0.41), h: Math.round(height * 0.64) },
            'red',
            seed.accent,
            seed.accent,
            6
          )
        );
      }
      break;
    }

    case 'marker-glow': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `radial-gradient(circle at 18% 22%, ${seed.bgSecondary || '#d1fae5'} 0%, ${seed.bgPrimary} 52%, #e0f2fe 100%)`,
      };
      layers.push(
        makeShape(`${seed.id}-orb`, 'Ambient Glow Orb', 'gradient-orb', {
          x: Math.round(width * 0.52),
          y: Math.round(height * 0.14),
          w: 440,
          h: 440,
        }, { fillColor: accent2, opacity: 0.28, zIndex: 1 }),
        makeShape(`${seed.id}-qm`, 'Bold Quote Marks', 'quote-mark-bold', { x: 60, y: 74, w: 96, h: 74 }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-quote`,
          'Marker Highlight Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'pill',
          }),
          { x: 64, y: Math.round(height * 0.22), w: Math.round(width * 0.62), h: Math.round(height * 0.44) },
          { fontFamily: seed.fontMain, fontSize: 52, fontWeight: 700, lineHeight: 1.56, zIndex: 4 }
        ),
        makeShape(`${seed.id}-rule`, 'Author Line Rule', 'line', { x: 64, y: Math.round(height * 0.7), w: 280, h: 4 }, {
          fillColor: seed.textColor,
          opacity: 0.45,
          zIndex: 4,
        }),
        makeText(
          `${seed.id}-author`,
          'Author Signature',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.textColor }],
          { x: 64, y: Math.round(height * 0.72), w: Math.round(width * 0.56), h: 64 },
          { fontFamily: fontAuthor, fontSize: 30, fontWeight: 700, zIndex: 4 }
        )
      );
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Side Character Cutout',
            { x: Math.round(width * 0.62), y: Math.round(height * 0.28), w: Math.round(width * 0.36), h: Math.round(height * 0.72) },
            'white',
            '#ffffff',
            seed.accent,
            6
          )
        );
      }
      break;
    }

    case 'islamic-arch': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `radial-gradient(circle at 50% 28%, ${seed.bgSecondary || '#0f5132'} 0%, ${seed.bgPrimary} 72%)`,
        pattern: seed.pattern || 'islamic-grid',
        patternColor: seed.accent,
        patternOpacity: 0.14,
        vignette: 0.32,
      };
      layers.push(
        makeShape(`${seed.id}-arch`, 'Islamic Arch Frame', 'islamic-arch', {
          x: 68,
          y: 52,
          w: width - 136,
          h: height - 104,
        }, { fillColor: 'transparent', strokeColor: seed.accent, strokeWidth: 4, zIndex: 2 }),
        makeShape(`${seed.id}-crescent`, 'Crescent Ornament', 'islamic-crescent', {
          x: Math.round(width / 2 - 44),
          y: 96,
          w: 88,
          h: 88,
        }, { fillColor: seed.accent, zIndex: 3 })
      );
      if (seed.arabic) {
        layers.push(
          makeText(
            `${seed.id}-ar`,
            'Arabic Calligraphy',
            'subheading',
            [{ id: 'ar0', text: seed.arabic, color: seed.accent }],
            { x: 120, y: Math.round(height * 0.23), w: width - 240, h: 120 },
            { fontFamily: 'Amiri', fontSize: 56, fontWeight: 700, textAlign: 'center', direction: 'rtl', lineHeight: 1.55, zIndex: 4 }
          )
        );
      }
      layers.push(
        makeShape(`${seed.id}-div`, 'Ornate Divider', 'divider-ornate', {
          x: Math.round(width / 2 - 190),
          y: Math.round(height * (seed.arabic ? 0.37 : 0.25)),
          w: 380,
          h: 32,
        }, { fillColor: seed.accent, zIndex: 3 }),
        makeText(
          `${seed.id}-quote`,
          'Bengali Message',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'text-color',
          }),
          { x: 128, y: Math.round(height * (seed.arabic ? 0.43 : 0.33)), w: width - 256, h: Math.round(height * 0.32) },
          { fontFamily: seed.fontMain, fontSize: 52, fontWeight: 700, textAlign: 'center', lineHeight: 1.44, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-author`,
          'Source / Reference',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.accent }],
          { x: 140, y: Math.round(height * 0.78), w: width - 280, h: 60 },
          { fontFamily: fontAuthor, fontSize: 27, fontWeight: 600, textAlign: 'center', zIndex: 4 }
        )
      );
      break;
    }

    case 'cinematic-dark': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `radial-gradient(circle at 68% 36%, ${seed.bgSecondary || '#450a0a'} 0%, ${seed.bgPrimary} 66%)`,
        pattern: seed.pattern || 'radial-rays',
        patternColor: seed.accent,
        patternOpacity: 0.06,
        vignette: 0.48,
      };
      layers.push(
        makeShape(`${seed.id}-frame`, 'Corner Brackets', 'corner-frame', { x: 46, y: 46, w: width - 92, h: height - 92 }, {
          fillColor: 'transparent',
          strokeColor: seed.accent,
          strokeWidth: 4,
          opacity: 0.75,
          zIndex: 2,
        }),
        makeShape(`${seed.id}-bar`, 'Top Accent Bar', 'line', { x: 88, y: 112, w: 120, h: 7 }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-tag`,
          'Category Kicker',
          'custom',
          [{ id: 't0', text: seed.tag || seed.subCategory.toUpperCase(), color: seed.accent }],
          { x: 88, y: 136, w: 460, h: 40 },
          { fontFamily: 'Outfit', fontSize: 22, fontWeight: 700, letterSpacing: 3, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-quote`,
          'Headline Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            barHighlight: seed.barHighlight,
            markerMode: 'text-color',
          }),
          { x: 88, y: Math.round(height * 0.25), w: Math.round(width * (showChar ? 0.56 : 0.82)), h: Math.round(height * 0.46) },
          {
            fontFamily: seed.fontMain,
            fontSize: 58,
            fontWeight: 800,
            lineHeight: 1.36,
            shadow: { enabled: true, color: 'rgba(0,0,0,0.65)', offsetX: 0, offsetY: 6, blur: 18 },
            zIndex: 4,
          }
        ),
        makeText(
          `${seed.id}-author`,
          'Author Attribution',
          'author',
          [{ id: 'a0', text: `— ${seed.author}`, color: seed.textColor }],
          { x: 88, y: Math.round(height * 0.77), w: 540, h: 58 },
          { fontFamily: fontAuthor, fontSize: 28, fontWeight: 600, opacity: 0.86, zIndex: 4 }
        )
      );
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Add Dramatic Cutout',
            { x: Math.round(width * 0.58), y: Math.round(height * 0.25), w: Math.round(width * 0.37), h: Math.round(height * 0.72) },
            'red',
            seed.accent,
            '#000000',
            6
          )
        );
      }
      break;
    }

    case 'geometric-card': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `linear-gradient(145deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary || '#f3ead3'} 100%)`,
        pattern: seed.pattern || 'islamic-grid',
        patternColor: seed.accent,
        patternOpacity: 0.11,
      };
      layers.push(
        makeShape(`${seed.id}-border`, 'Double Border Frame', 'border-frame', { x: 48, y: 48, w: width - 96, h: height - 96 }, {
          fillColor: 'transparent',
          strokeColor: seed.accent,
          strokeWidth: 4,
          zIndex: 2,
        }),
        makeShape(`${seed.id}-star`, 'Geometric Rosette', 'islamic-rosette', {
          x: Math.round(width / 2 - 58),
          y: 86,
          w: 116,
          h: 116,
        }, { fillColor: seed.accent, opacity: 0.9, zIndex: 3 }),
        makeText(
          `${seed.id}-tag`,
          'Header Label',
          'custom',
          [{ id: 't0', text: seed.tag || seed.subCategory, color: seed.accent }],
          { x: 120, y: 228, w: width - 240, h: 48 },
          { fontFamily: seed.fontMain, fontSize: 28, fontWeight: 700, textAlign: 'center', letterSpacing: 2, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-quote`,
          'Center Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'text-color',
          }),
          { x: 108, y: Math.round(height * 0.31), w: width - 216, h: Math.round(height * 0.38) },
          { fontFamily: seed.fontMain, fontSize: 56, fontWeight: 700, textAlign: 'center', lineHeight: 1.42, zIndex: 4 }
        ),
        makeShape(`${seed.id}-div`, 'Diamond Divider', 'divider-diamond', {
          x: Math.round(width / 2 - 150),
          y: Math.round(height * 0.72),
          w: 300,
          h: 28,
        }, { fillColor: seed.accent, zIndex: 3 }),
        makeText(
          `${seed.id}-author`,
          'Author / Source',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.textColor }],
          { x: 120, y: Math.round(height * 0.78), w: width - 240, h: 64 },
          { fontFamily: fontAuthor, fontSize: 28, fontWeight: 600, textAlign: 'center', zIndex: 4 }
        )
      );
      break;
    }

    case 'arabic-dual': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `linear-gradient(160deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary || '#071d29'} 100%)`,
        pattern: seed.pattern || 'arabesque',
        patternColor: seed.accent,
        patternOpacity: 0.12,
        vignette: 0.36,
      };
      layers.push(
        makeShape(`${seed.id}-lantern`, 'Decorative Lantern', 'islamic-lantern', { x: 76, y: 0, w: 86, h: 174 }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeShape(`${seed.id}-lantern2`, 'Decorative Lantern R', 'islamic-lantern', { x: width - 162, y: 0, w: 72, h: 148 }, {
          fillColor: seed.accent,
          opacity: 0.85,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-ar`,
          'Arabic Verse',
          'heading',
          [{ id: 'ar0', text: seed.arabic || 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', color: seed.accent }],
          { x: 88, y: Math.round(height * 0.22), w: width - 176, h: 150 },
          { fontFamily: 'Amiri', fontSize: 64, fontWeight: 700, textAlign: 'center', direction: 'rtl', lineHeight: 1.5, zIndex: 4 }
        ),
        makeShape(`${seed.id}-div`, 'Calligraphy Rule', 'divider-ornate', {
          x: Math.round(width / 2 - 200),
          y: Math.round(height * 0.4),
          w: 400,
          h: 34,
        }, { fillColor: seed.accent, zIndex: 3 }),
        makeText(
          `${seed.id}-quote`,
          'Translation / Reflection',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'text-color',
          }),
          { x: 96, y: Math.round(height * 0.47), w: width - 192, h: Math.round(height * 0.26) },
          { fontFamily: seed.fontMain, fontSize: 48, fontWeight: 700, textAlign: 'center', lineHeight: 1.44, zIndex: 4 }
        ),
        makeShape(`${seed.id}-pill`, 'Reference Badge', 'badge-pill', {
          x: Math.round(width / 2 - 190),
          y: Math.round(height * 0.78),
          w: 380,
          h: 56,
        }, { fillColor: seed.accent, opacity: 0.22, strokeColor: seed.accent, strokeWidth: 2, zIndex: 3 }),
        makeText(
          `${seed.id}-author`,
          'Verse Reference',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.accent }],
          { x: Math.round(width / 2 - 180), y: Math.round(height * 0.79), w: 360, h: 42 },
          { fontFamily: fontAuthor, fontSize: 25, fontWeight: 700, textAlign: 'center', zIndex: 5 }
        )
      );
      break;
    }

    case 'minimal-rule': {
      background = {
        ...background,
        mode: 'solid',
        color: seed.bgPrimary,
        pattern: seed.pattern || 'none',
      };
      layers.push(
        makeShape(`${seed.id}-vbar`, 'Vertical Accent Rule', 'rect', { x: 86, y: Math.round(height * 0.22), w: 12, h: Math.round(height * 0.56) }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-tag`,
          'Section Tag',
          'custom',
          [{ id: 't0', text: seed.tag || seed.subCategory.toUpperCase(), color: seed.accent }],
          { x: 128, y: Math.round(height * 0.22), w: width - 220, h: 42 },
          { fontFamily: 'Outfit', fontSize: 22, fontWeight: 700, letterSpacing: 3, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-quote`,
          'Minimal Statement',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            markerMode: 'underline',
          }),
          { x: 128, y: Math.round(height * 0.3), w: width - 216, h: Math.round(height * 0.36) },
          { fontFamily: seed.fontMain, fontSize: 60, fontWeight: 700, lineHeight: 1.38, zIndex: 4 }
        ),
        makeText(
          `${seed.id}-author`,
          'Attribution',
          'author',
          [{ id: 'a0', text: `— ${seed.author}`, color: seed.textColor }],
          { x: 128, y: Math.round(height * 0.7), w: width - 240, h: 60 },
          { fontFamily: fontAuthor, fontSize: 28, fontWeight: 600, opacity: 0.78, zIndex: 4 }
        )
      );
      break;
    }

    case 'magazine-grid': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `linear-gradient(180deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary || '#f1f5f9'} 100%)`,
        pattern: 'cross-hatch',
        patternColor: seed.accent,
        patternOpacity: 0.05,
      };
      layers.push(
        makeShape(`${seed.id}-topband`, 'Header Band', 'rect', { x: 0, y: 0, w: width, h: 86 }, {
          fillColor: seed.accent,
          zIndex: 2,
        }),
        makeText(
          `${seed.id}-masthead`,
          'Editorial Masthead',
          'custom',
          [{ id: 'm0', text: seed.tag || seed.category.toUpperCase(), color: '#ffffff' }],
          { x: 64, y: 22, w: width - 128, h: 46 },
          { fontFamily: 'Oswald', fontSize: 32, fontWeight: 700, letterSpacing: 4, zIndex: 4 }
        ),
        makeShape(`${seed.id}-qdbl`, 'Editorial Marks', 'quote-mark-double', { x: 64, y: 128, w: 108, h: 72 }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-quote`,
          'Feature Headline',
          'heading',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            barHighlight: seed.barHighlight,
            markerMode: 'text-color',
          }),
          { x: 64, y: Math.round(height * 0.22), w: Math.round(width * 0.86), h: Math.round(height * 0.44) },
          { fontFamily: seed.fontMain, fontSize: width > height ? 56 : 62, fontWeight: 800, lineHeight: 1.32, zIndex: 4 }
        ),
        makeShape(`${seed.id}-dots`, 'Footer Dotted Rule', 'divider-dots', { x: 64, y: Math.round(height * 0.74), w: 280, h: 22 }, {
          fillColor: seed.accent,
          zIndex: 3,
        }),
        makeText(
          `${seed.id}-author`,
          'Byline',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.textColor }],
          { x: 64, y: Math.round(height * 0.79), w: Math.round(width * 0.65), h: 58 },
          { fontFamily: fontAuthor, fontSize: 29, fontWeight: 700, zIndex: 4 }
        )
      );
      break;
    }

    case 'story-vertical': {
      background = {
        ...background,
        mode: 'gradient',
        gradient: `linear-gradient(170deg, ${seed.bgPrimary} 0%, ${seed.bgSecondary || '#111827'} 100%)`,
        pattern: seed.pattern || 'dots',
        patternColor: seed.accent,
        patternOpacity: 0.08,
        vignette: 0.35,
      };
      layers.push(
        makeShape(`${seed.id}-frame`, 'Story Border', 'border-frame', { x: 44, y: 64, w: width - 88, h: height - 128 }, {
          fillColor: 'transparent',
          strokeColor: seed.accent,
          strokeWidth: 4,
          opacity: 0.75,
          zIndex: 2,
        }),
        makeShape(`${seed.id}-badge`, 'Top Story Pill', 'badge-pill', {
          x: Math.round(width / 2 - 170),
          y: 120,
          w: 340,
          h: 58,
        }, { fillColor: seed.accent, zIndex: 3 }),
        makeText(
          `${seed.id}-tag`,
          'Story Label',
          'custom',
          [{ id: 't0', text: seed.tag || seed.subCategory, color: '#ffffff' }],
          { x: Math.round(width / 2 - 160), y: 131, w: 320, h: 42 },
          { fontFamily: 'Outfit', fontSize: 24, fontWeight: 700, textAlign: 'center', letterSpacing: 2, zIndex: 5 }
        ),
        makeText(
          `${seed.id}-quote`,
          'Story Center Quote',
          'quote',
          makeSegments(seed.quote, {
            baseColor: seed.textColor,
            accent: seed.accent,
            accent2,
            primaryHighlights: seed.primaryHighlights,
            secondaryHighlights: seed.secondaryHighlights,
            barHighlight: seed.barHighlight,
            markerMode: 'text-color',
          }),
          { x: 96, y: Math.round(height * 0.28), w: width - 192, h: Math.round(height * 0.34) },
          { fontFamily: seed.fontMain, fontSize: 64, fontWeight: 800, textAlign: 'center', lineHeight: 1.4, zIndex: 4 }
        ),
        makeShape(`${seed.id}-div`, 'Divider', 'divider-diamond', {
          x: Math.round(width / 2 - 150),
          y: Math.round(height * 0.65),
          w: 300,
          h: 28,
        }, { fillColor: seed.accent, zIndex: 3 }),
        makeText(
          `${seed.id}-author`,
          'Author / Handle',
          'author',
          [{ id: 'a0', text: seed.author, color: seed.textColor }],
          { x: 100, y: Math.round(height * 0.7), w: width - 200, h: 64 },
          { fontFamily: fontAuthor, fontSize: 32, fontWeight: 600, textAlign: 'center', zIndex: 4 }
        )
      );
      if (showChar) {
        layers.push(
          makeCharacterPlaceholder(
            `${seed.id}-char`,
            seed.characterLabel || 'Add Story Portrait',
            { x: Math.round(width * 0.24), y: Math.round(height * 0.74), w: Math.round(width * 0.52), h: Math.round(height * 0.23) },
            'white',
            '#ffffff',
            seed.accent,
            5
          )
        );
      }
      break;
    }
  }

  return {
    id: seed.id,
    name: seed.name,
    category: seed.category,
    subCategory: seed.subCategory,
    tags: seed.tags || [seed.category.toLowerCase(), seed.subCategory.toLowerCase(), seed.archetype],
    width,
    height,
    layoutArchetype: seed.archetype,
    background,
    layers,
  };
}
