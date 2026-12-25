import type { BackgroundPatternKind, PosterBackground } from '../../types/posterStudio.ts';

export interface BackgroundPresetDef {
  id: string;
  label: string;
  category: 'Light' | 'Dark' | 'Islamic' | 'Editorial' | 'Gradient';
  background: PosterBackground;
}

export const DEFAULT_BACKGROUND: PosterBackground = {
  mode: 'solid',
  color: '#ffffff',
  gradient: 'linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%)',
  imageUrl: null,
  imageFit: 'cover',
  blur: 0,
  opacity: 1,
  overlayColor: '#000000',
  overlayOpacity: 0,
  pattern: 'none',
  patternColor: '#94a3b8',
  patternOpacity: 0.08,
  vignette: 0,
  noise: 0,
  splitRightColor: null,
  splitRightWidthPct: 0,
};

export const BACKGROUND_PRESETS: BackgroundPresetDef[] = [
  {
    id: 'split-white-crimson',
    label: 'Split White & Crimson',
    category: 'Editorial',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#ffffff',
      splitRightColor: '#7f0606',
      splitRightWidthPct: 44,
    },
  },
  {
    id: 'pure-editorial-white',
    label: 'Pure Editorial White',
    category: 'Light',
    background: { ...DEFAULT_BACKGROUND, mode: 'solid', color: '#ffffff' },
  },
  {
    id: 'warm-parchment',
    label: 'Warm Parchment',
    category: 'Light',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(145deg, #fffdf7 0%, #f5ebd6 100%)',
      pattern: 'paper-grain',
      patternColor: '#8b6f47',
      patternOpacity: 0.08,
      noise: 0.14,
    },
  },
  {
    id: 'mint-mist-glow',
    label: 'Mint Mist Glow',
    category: 'Light',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient:
        'radial-gradient(circle at 20% 20%, #e0f7fa 0%, #f5fff9 48%, #c7f2eb 100%)',
      pattern: 'none',
    },
  },
  {
    id: 'soft-sky-fade',
    label: 'Soft Sky Horizon',
    category: 'Light',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(180deg, #f8fafc 0%, #e0f2fe 58%, #ffffff 100%)',
    },
  },
  {
    id: 'royal-emerald-gold',
    label: 'Royal Emerald Islamic',
    category: 'Islamic',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 50% 25%, #0f5132 0%, #063122 55%, #031a12 100%)',
      pattern: 'islamic-grid',
      patternColor: '#e6c15a',
      patternOpacity: 0.14,
      vignette: 0.35,
    },
  },
  {
    id: 'madinah-night',
    label: 'Madinah Midnight Teal',
    category: 'Islamic',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(160deg, #0b2c36 0%, #071922 55%, #030b10 100%)',
      pattern: 'arabesque',
      patternColor: '#c9a44c',
      patternOpacity: 0.12,
      vignette: 0.4,
    },
  },
  {
    id: 'desert-ivory-gold',
    label: 'Ivory & Gold Geometric',
    category: 'Islamic',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(135deg, #fcfaf2 0%, #f3ead3 100%)',
      pattern: 'islamic-grid',
      patternColor: '#9f7b2f',
      patternOpacity: 0.12,
    },
  },
  {
    id: 'obsidian-spotlight',
    label: 'Obsidian Spotlight',
    category: 'Dark',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 50% 35%, #262936 0%, #0f1118 55%, #05060a 100%)',
      vignette: 0.45,
      noise: 0.12,
    },
  },
  {
    id: 'crimson-noir',
    label: 'Crimson Noir',
    category: 'Dark',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 75% 30%, #6b0f1a 0%, #24070c 52%, #0a0305 100%)',
      pattern: 'radial-rays',
      patternColor: '#ef4444',
      patternOpacity: 0.08,
      vignette: 0.5,
    },
  },
  {
    id: 'slate-editorial-dark',
    label: 'Charcoal Editorial',
    category: 'Dark',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(145deg, #18181b 0%, #09090b 100%)',
      pattern: 'dots',
      patternColor: '#ffffff',
      patternOpacity: 0.06,
      vignette: 0.3,
    },
  },
  {
    id: 'deep-navy-gold',
    label: 'Imperial Navy',
    category: 'Dark',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'radial-gradient(circle at 25% 20%, #1d3557 0%, #0b192c 60%, #040a14 100%)',
      pattern: 'diagonal-lines',
      patternColor: '#d4af37',
      patternOpacity: 0.07,
      vignette: 0.35,
    },
  },
  {
    id: 'sunset-amber-burst',
    label: 'Sunset Amber Burst',
    category: 'Gradient',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(135deg, #fff1e6 0%, #ffd8b1 45%, #fca5a5 100%)',
    },
  },
  {
    id: 'oceanic-depth',
    label: 'Oceanic Blue',
    category: 'Gradient',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'gradient',
      gradient: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 52%, #075985 100%)',
      pattern: 'dots',
      patternColor: '#e0f2fe',
      patternOpacity: 0.08,
    },
  },
  {
    id: 'split-navy-gold',
    label: 'Split Cream & Navy',
    category: 'Editorial',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#fbf9f4',
      splitRightColor: '#0f2342',
      splitRightWidthPct: 40,
    },
  },
  {
    id: 'split-ivory-emerald',
    label: 'Split Ivory & Emerald',
    category: 'Editorial',
    background: {
      ...DEFAULT_BACKGROUND,
      mode: 'solid',
      color: '#f8faf8',
      splitRightColor: '#0c4a35',
      splitRightWidthPct: 42,
    },
  },
];

export function buildPatternDataUri(pattern: BackgroundPatternKind, color: string): string | null {
  if (pattern === 'none') return null;
  const enc = encodeURIComponent(color || '#94a3b8');
  switch (pattern) {
    case 'islamic-grid':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Cg fill='none' stroke='${enc}' stroke-width='1.2'%3E%3Cpolygon points='40,4 50,24 72,24 54,38 62,60 40,47 18,60 26,38 8,24 30,24'/%3E%3Crect x='18' y='18' width='44' height='44' transform='rotate(45 40 40)'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'arabesque':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='${enc}' stroke-width='1'%3E%3Ccircle cx='32' cy='32' r='22'/%3E%3Ccircle cx='0' cy='0' r='22'/%3E%3Ccircle cx='64' cy='0' r='22'/%3E%3Ccircle cx='0' cy='64' r='22'/%3E%3Ccircle cx='64' cy='64' r='22'/%3E%3C/g%3E%3C/svg%3E")`;
    case 'dots':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Ccircle cx='4' cy='4' r='1.6' fill='${enc}'/%3E%3C/svg%3E")`;
    case 'diagonal-lines':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Cpath d='M-4,4 L4,-4 M0,28 L28,0 M24,32 L32,24' stroke='${enc}' stroke-width='1.1'/%3E%3C/svg%3E")`;
    case 'cross-hatch':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M0,12 H24 M12,0 V24' stroke='${enc}' stroke-width='0.9'/%3E%3C/svg%3E")`;
    case 'paper-grain':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Ccircle cx='12' cy='18' r='0.9' fill='${enc}'/%3E%3Ccircle cx='42' cy='10' r='1.1' fill='${enc}'/%3E%3Ccircle cx='28' cy='44' r='0.8' fill='${enc}'/%3E%3Ccircle cx='50' cy='48' r='1' fill='${enc}'/%3E%3Ccircle cx='8' cy='52' r='0.7' fill='${enc}'/%3E%3Ccircle cx='34' cy='26' r='0.6' fill='${enc}'/%3E%3C/svg%3E")`;
    case 'radial-rays':
      return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'%3E%3Cg stroke='${enc}' stroke-width='1.4' opacity='0.7'%3E%3Cline x1='100' y1='100' x2='100' y2='0'/%3E%3Cline x1='100' y1='100' x2='186' y2='50'/%3E%3Cline x1='100' y1='100' x2='186' y2='150'/%3E%3Cline x1='100' y1='100' x2='100' y2='200'/%3E%3Cline x1='100' y1='100' x2='14' y2='150'/%3E%3Cline x1='100' y1='100' x2='14' y2='50'/%3E%3C/g%3E%3C/svg%3E")`;
    default:
      return null;
  }
}

export const PATTERN_OPTIONS: Array<{ id: BackgroundPatternKind; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'islamic-grid', label: 'Islamic Star Grid' },
  { id: 'arabesque', label: 'Arabesque Circles' },
  { id: 'dots', label: 'Minimal Dots' },
  { id: 'diagonal-lines', label: 'Diagonal Lines' },
  { id: 'cross-hatch', label: 'Subtle Grid' },
  { id: 'paper-grain', label: 'Paper Grain' },
  { id: 'radial-rays', label: 'Radial Rays' },
];
