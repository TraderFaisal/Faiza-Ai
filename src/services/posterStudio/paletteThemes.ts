import type { PosterBackground, PosterDocument, TextLayer } from '../../types/posterStudio.ts';
import { DEFAULT_BACKGROUND } from './backgroundPresets.ts';
import { isHexDark } from './documentUtils.ts';

export interface PosterPaletteTheme {
  id: string;
  name: string;
  preview: [string, string, string];
  background: Partial<PosterBackground>;
  primaryText: string;
  accent: string;
  accent2: string;
  outlineOuter: string;
}

export const POSTER_PALETTE_THEMES: PosterPaletteTheme[] = [
  {
    id: 'itachi-crimson',
    name: 'Crimson Editorial',
    preview: ['#ffffff', '#7f0606', '#dc2626'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#ffffff',
      splitRightColor: '#7f0606',
      splitRightWidthPct: 41,
    },
    primaryText: '#111827',
    accent: '#dc2626',
    accent2: '#f97316',
    outlineOuter: '#5a0404',
  },
  {
    id: 'madinah-emerald',
    name: 'Madinah Emerald Gold',
    preview: ['#042218', '#0f5132', '#e6c15a'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 50% 28%, #0f5132 0%, #042218 72%)',
      pattern: 'islamic-grid',
      patternColor: '#e6c15a',
      patternOpacity: 0.14,
      vignette: 0.34,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#f8fafc',
    accent: '#e6c15a',
    accent2: '#34d399',
    outlineOuter: '#064e3b',
  },
  {
    id: 'royal-navy-gold',
    name: 'Royal Navy Gold',
    preview: ['#081b2e', '#102e4a', '#d4af37'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(155deg, #0b2447 0%, #051124 72%)',
      pattern: 'arabesque',
      patternColor: '#d4af37',
      patternOpacity: 0.11,
      vignette: 0.38,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#f8fafc',
    accent: '#d4af37',
    accent2: '#38bdf8',
    outlineOuter: '#0b2447',
  },
  {
    id: 'editorial-ivory',
    name: 'Ivory & Maroon',
    preview: ['#fdfbf5', '#f3ead3', '#7f1d1d'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(145deg, #fffdf7 0%, #f3ead3 100%)',
      pattern: 'paper-grain',
      patternColor: '#8b6f47',
      patternOpacity: 0.08,
      noise: 0.1,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#1c1917',
    accent: '#7f1d1d',
    accent2: '#b45309',
    outlineOuter: '#7f1d1d',
  },
  {
    id: 'obsidian-noir',
    name: 'Obsidian Crimson',
    preview: ['#05060a', '#450a0a', '#ef4444'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 68% 36%, #580a10 0%, #07070c 68%)',
      pattern: 'radial-rays',
      patternColor: '#ef4444',
      patternOpacity: 0.06,
      vignette: 0.48,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#f8fafc',
    accent: '#ef4444',
    accent2: '#facc15',
    outlineOuter: '#000000',
  },
  {
    id: 'mint-calm',
    name: 'Mint Glow Fresh',
    preview: ['#f0fdf4', '#cffafe', '#059669'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 20% 20%, #cffafe 0%, #f2fbf7 52%, #d1fae5 100%)',
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#0f172a',
    accent: '#059669',
    accent2: '#dc2626',
    outlineOuter: '#065f46',
  },
  {
    id: 'sunset-fire',
    name: 'Sunset Amber',
    preview: ['#fff7ed', '#fed7aa', '#ea580c'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(140deg, #fffdf7 0%, #ffedd5 55%, #fed7aa 100%)',
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#1c1917',
    accent: '#dc2626',
    accent2: '#ea580c',
    outlineOuter: '#9a3412',
  },
  {
    id: 'ocean-cyan',
    name: 'Ocean Midnight',
    preview: ['#041219', '#0c4a6e', '#22d3ee'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(155deg, #0c4a6e 0%, #041219 72%)',
      pattern: 'dots',
      patternColor: '#22d3ee',
      patternOpacity: 0.08,
      vignette: 0.36,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#f8fafc',
    accent: '#22d3ee',
    accent2: '#facc15',
    outlineOuter: '#082f49',
  },
  {
    id: 'mono-swiss',
    name: 'Monochrome Swiss',
    preview: ['#ffffff', '#e5e7eb', '#111827'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#ffffff',
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#111827',
    accent: '#111827',
    accent2: '#52525b',
    outlineOuter: '#111827',
  },
  {
    id: 'ramadan-sapphire',
    name: 'Ramadan Sapphire',
    preview: ['#082032', '#1e3a8a', '#f0c75e'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 50% 25%, #1e3a8a 0%, #082032 62%, #030d14 100%)',
      pattern: 'islamic-grid',
      patternColor: '#f0c75e',
      patternOpacity: 0.12,
      vignette: 0.4,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#f8fafc',
    accent: '#f0c75e',
    accent2: '#93c5fd',
    outlineOuter: '#082032',
  },
  {
    id: 'split-ivory-emerald',
    name: 'Split Ivory & Emerald',
    preview: ['#f8faf8', '#0c4a35', '#d4af37'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#f8faf8',
      splitRightColor: '#0c4a35',
      splitRightWidthPct: 42,
    },
    primaryText: '#0f172a',
    accent: '#047857',
    accent2: '#d97706',
    outlineOuter: '#064e3b',
  },
  {
    id: 'rose-velvet',
    name: 'Rose Velvet Noir',
    preview: ['#14080e', '#4c0519', '#fb7185'],
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 40% 30%, #4c0519 0%, #14080e 72%)',
      pattern: 'arabesque',
      patternColor: '#fb7185',
      patternOpacity: 0.08,
      vignette: 0.45,
      splitRightColor: null,
      splitRightWidthPct: 0,
    },
    primaryText: '#fff1f2',
    accent: '#fb7185',
    accent2: '#fde047',
    outlineOuter: '#4c0519',
  },
];

/**
 * Intelligently re-themes an entire PosterDocument using a curated high-contrast palette
 * while preserving layout, typography hierarchy, and which specific words were highlighted.
 */
export function applyPaletteThemeToDocument(
  doc: PosterDocument,
  theme: PosterPaletteTheme
): PosterDocument {
  const darkBg =
    theme.background.mode === 'solid'
      ? isHexDark(theme.background.color || '#ffffff')
      : isHexDark(theme.primaryText) === false;

  const layers = doc.layers.map((layer) => {
    if (layer.type === 'text') {
      const t = layer as TextLayer;
      const oldBase = t.color.toLowerCase();
      const isAuthor = t.role === 'author';
      const nextBase = isAuthor ? theme.primaryText : theme.primaryText;
      const nextSegments = t.segments.map((seg) => {
        const hasBgHighlight =
          seg.highlightStyle && seg.highlightStyle !== 'none' && seg.highlightStyle !== 'underline';
        if (hasBgHighlight) {
          return {
            ...seg,
            highlightColor: theme.accent,
            highlightGradient: undefined,
            color: isHexDark(theme.accent) ? '#ffffff' : '#111827',
          };
        }
        const isHighlightedColor = seg.color && seg.color.toLowerCase() !== oldBase;
        return {
          ...seg,
          color: isHighlightedColor ? theme.accent : nextBase,
          highlightColor: seg.highlightStyle === 'underline' ? theme.accent : seg.highlightColor,
        };
      });
      return {
        ...t,
        color: nextBase,
        textGradient: null,
        segments: nextSegments,
        strokeColor: t.strokeWidth > 0 ? theme.accent : t.strokeColor,
      };
    }

    if (layer.type === 'shape') {
      const isStrokeOnly = layer.fillColor === 'transparent' || layer.strokeWidth > 0;
      if (isStrokeOnly) {
        return {
          ...layer,
          strokeColor: theme.accent,
        };
      }
      const nextFill =
        layer.shapeKind === 'halo-circle' || layer.shapeKind === 'gradient-orb'
          ? theme.accent2
          : layer.shapeKind === 'textured-strip'
            ? theme.accent
            : layer.shapeKind === 'quote-ribbon' && theme.background.splitRightColor
              ? theme.background.splitRightColor
              : theme.accent;
      return {
        ...layer,
        fillColor: nextFill,
        fillGradient: null,
      };
    }

    if (layer.type === 'image') {
      return {
        ...layer,
        outlineOuterColor: theme.outlineOuter,
        outlineColor: darkBg ? '#ffffff' : layer.outlineColor,
      };
    }

    return layer;
  });

  return {
    ...doc,
    background: {
      ...doc.background,
      ...theme.background,
    },
    layers,
    updatedAt: new Date().toISOString(),
  };
}
