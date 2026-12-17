import type { AccentColorId } from '../types/faiza.ts';

export interface FaizaThemeColorMeta {
  id: AccentColorId;
  name: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  lightPrimaryHex: string;
  lightSecondaryHex: string;
  glowRgba: string;
  softRgba: string;
  surfaceTintDark: string;
  surfaceTintLight: string;
  contrastText: string;
}

export const FAIZA_THEME_COLORS: FaizaThemeColorMeta[] = [
  {
    id: 'violet',
    name: 'Nebula Violet',
    tagline: 'Signature Hologram',
    primaryHex: '#B78CFF',
    secondaryHex: '#77DDF7',
    lightPrimaryHex: '#6D28D9',
    lightSecondaryHex: '#0284C7',
    glowRgba: 'rgba(183, 140, 255, 0.36)',
    softRgba: 'rgba(183, 140, 255, 0.14)',
    surfaceTintDark: 'rgba(152, 112, 255, 0.12)',
    surfaceTintLight: 'rgba(109, 40, 217, 0.07)',
    contrastText: '#070911',
  },
  {
    id: 'cyan',
    name: 'Arc Cyan',
    tagline: 'Cryo Reactor Blue',
    primaryHex: '#67DFFF',
    secondaryHex: '#38BDF8',
    lightPrimaryHex: '#0284C7',
    lightSecondaryHex: '#0369A1',
    glowRgba: 'rgba(103, 223, 255, 0.36)',
    softRgba: 'rgba(103, 223, 255, 0.14)',
    surfaceTintDark: 'rgba(56, 189, 248, 0.12)',
    surfaceTintLight: 'rgba(2, 132, 199, 0.07)',
    contrastText: '#070911',
  },
  {
    id: 'rose',
    name: 'Sakura Rose',
    tagline: 'Velvet Blossom Pink',
    primaryHex: '#F472B6',
    secondaryHex: '#FB7185',
    lightPrimaryHex: '#BE185D',
    lightSecondaryHex: '#E11D48',
    glowRgba: 'rgba(244, 114, 182, 0.36)',
    softRgba: 'rgba(244, 114, 182, 0.14)',
    surfaceTintDark: 'rgba(244, 114, 182, 0.12)',
    surfaceTintLight: 'rgba(190, 24, 93, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'emerald',
    name: 'Bio Emerald',
    tagline: 'Precision Matrix Mint',
    primaryHex: '#34D399',
    secondaryHex: '#2DD4BF',
    lightPrimaryHex: '#047857',
    lightSecondaryHex: '#0F766E',
    glowRgba: 'rgba(52, 211, 153, 0.36)',
    softRgba: 'rgba(52, 211, 153, 0.14)',
    surfaceTintDark: 'rgba(52, 211, 153, 0.11)',
    surfaceTintLight: 'rgba(4, 120, 87, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'amber',
    name: 'Solar Amber',
    tagline: 'Executive Gold Core',
    primaryHex: '#FBBF24',
    secondaryHex: '#F59E0B',
    lightPrimaryHex: '#B45309',
    lightSecondaryHex: '#D97706',
    glowRgba: 'rgba(251, 191, 36, 0.36)',
    softRgba: 'rgba(251, 191, 36, 0.14)',
    surfaceTintDark: 'rgba(251, 191, 36, 0.11)',
    surfaceTintLight: 'rgba(180, 83, 9, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'crimson',
    name: 'Crimson Pulse',
    tagline: 'Tactical Ruby Core',
    primaryHex: '#F43F5E',
    secondaryHex: '#FB923C',
    lightPrimaryHex: '#BE123C',
    lightSecondaryHex: '#EA580C',
    glowRgba: 'rgba(244, 63, 94, 0.36)',
    softRgba: 'rgba(244, 63, 94, 0.14)',
    surfaceTintDark: 'rgba(244, 63, 94, 0.12)',
    surfaceTintLight: 'rgba(190, 18, 60, 0.06)',
    contrastText: '#FFFFFF',
  },
  {
    id: 'indigo',
    name: 'Deep Indigo',
    tagline: 'Astral Cobalt Beam',
    primaryHex: '#818CF8',
    secondaryHex: '#60A5FA',
    lightPrimaryHex: '#4338CA',
    lightSecondaryHex: '#2563EB',
    glowRgba: 'rgba(129, 140, 248, 0.36)',
    softRgba: 'rgba(129, 140, 248, 0.14)',
    surfaceTintDark: 'rgba(129, 140, 248, 0.12)',
    surfaceTintLight: 'rgba(67, 56, 202, 0.07)',
    contrastText: '#070911',
  },
  {
    id: 'teal',
    name: 'Cyber Teal',
    tagline: 'Aqua Precision',
    primaryHex: '#2DD4BF',
    secondaryHex: '#22D3EE',
    lightPrimaryHex: '#0F766E',
    lightSecondaryHex: '#0E7490',
    glowRgba: 'rgba(45, 212, 191, 0.36)',
    softRgba: 'rgba(45, 212, 191, 0.14)',
    surfaceTintDark: 'rgba(45, 212, 191, 0.11)',
    surfaceTintLight: 'rgba(15, 118, 110, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'sunset',
    name: 'Sunset Coral',
    tagline: 'Horizon Flame',
    primaryHex: '#FB923C',
    secondaryHex: '#F472B6',
    lightPrimaryHex: '#C2410C',
    lightSecondaryHex: '#DB2777',
    glowRgba: 'rgba(251, 146, 60, 0.36)',
    softRgba: 'rgba(251, 146, 60, 0.14)',
    surfaceTintDark: 'rgba(251, 146, 60, 0.12)',
    surfaceTintLight: 'rgba(194, 65, 12, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'platinum',
    name: 'Obsidian Silver',
    tagline: 'Stealth Monochrome',
    primaryHex: '#E2E8F0',
    secondaryHex: '#94A3B8',
    lightPrimaryHex: '#334155',
    lightSecondaryHex: '#475569',
    glowRgba: 'rgba(226, 232, 240, 0.28)',
    softRgba: 'rgba(148, 163, 184, 0.15)',
    surfaceTintDark: 'rgba(226, 232, 240, 0.08)',
    surfaceTintLight: 'rgba(51, 65, 85, 0.06)',
    contrastText: '#070911',
  },
];

export const ACCENT_COLOR_IDS: AccentColorId[] = FAIZA_THEME_COLORS.map((t) => t.id);

export function getThemeColorMeta(accentColor?: string | null): FaizaThemeColorMeta {
  return FAIZA_THEME_COLORS.find((t) => t.id === accentColor) ?? FAIZA_THEME_COLORS[0];
}

export function buildThemeCssVars(
  accentColor: string | null | undefined,
  mode: 'dark' | 'light'
): Record<string, string> {
  const meta = getThemeColorMeta(accentColor);
  const isDark = mode !== 'light';
  return {
    '--faiza-accent': meta.primaryHex,
    '--faiza-accent-2': meta.secondaryHex,
    '--faiza-accent-text': isDark ? meta.primaryHex : meta.lightPrimaryHex,
    '--faiza-accent-2-text': isDark ? meta.secondaryHex : meta.lightSecondaryHex,
    '--faiza-accent-glow': meta.glowRgba,
    '--faiza-accent-soft': meta.softRgba,
    '--faiza-accent-contrast': meta.contrastText,
    '--faiza-accent-gradient': `linear-gradient(135deg, ${meta.secondaryHex} 0%, ${meta.primaryHex} 100%)`,
    '--faiza-surface-tint': isDark ? meta.surfaceTintDark : meta.surfaceTintLight,
  };
}
