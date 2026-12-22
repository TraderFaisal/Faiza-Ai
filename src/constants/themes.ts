import type { AccentColorId } from '../types/faiza.ts';

export type ThemeColorCategory = 'cool' | 'cyber' | 'warm' | 'luxury' | 'nature';

export interface FaizaThemeColorMeta {
  id: AccentColorId;
  name: string;
  tagline: string;
  category: ThemeColorCategory;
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

export interface ThemeMoodPreset {
  id: string;
  label: string;
  description: string;
  accentColor: AccentColorId;
  theme: 'dark' | 'light';
}

export const THEME_COLOR_CATEGORIES: Array<{ id: 'all' | ThemeColorCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'cool', label: 'Cool' },
  { id: 'cyber', label: 'Cyber' },
  { id: 'warm', label: 'Warm' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'nature', label: 'Nature' },
];

export const FAIZA_THEME_COLORS: FaizaThemeColorMeta[] = [
  {
    id: 'violet',
    name: 'Nebula Violet',
    tagline: 'Signature Hologram',
    category: 'cyber',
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
    category: 'cool',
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
    category: 'warm',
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
    category: 'nature',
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
    category: 'luxury',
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
    category: 'warm',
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
    category: 'cool',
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
    category: 'nature',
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
    category: 'warm',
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
    category: 'luxury',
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
  {
    id: 'aurora',
    name: 'Aurora Borealis',
    tagline: 'Emerald Violet Sheen',
    category: 'nature',
    primaryHex: '#2EE59D',
    secondaryHex: '#7C5CFF',
    lightPrimaryHex: '#047857',
    lightSecondaryHex: '#6D28D9',
    glowRgba: 'rgba(46, 229, 157, 0.36)',
    softRgba: 'rgba(46, 229, 157, 0.14)',
    surfaceTintDark: 'rgba(46, 229, 157, 0.11)',
    surfaceTintLight: 'rgba(4, 120, 87, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'plasma',
    name: 'Plasma Magenta',
    tagline: 'Electric Fuchsia Cyan',
    category: 'cyber',
    primaryHex: '#E879F9',
    secondaryHex: '#38BDF8',
    lightPrimaryHex: '#A21CAF',
    lightSecondaryHex: '#0284C7',
    glowRgba: 'rgba(232, 121, 249, 0.36)',
    softRgba: 'rgba(232, 121, 249, 0.14)',
    surfaceTintDark: 'rgba(232, 121, 249, 0.12)',
    surfaceTintLight: 'rgba(162, 28, 175, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'obsidian_gold',
    name: 'Royal Champagne',
    tagline: 'Warm Gold & Lilac',
    category: 'luxury',
    primaryHex: '#F5D08A',
    secondaryHex: '#C084FC',
    lightPrimaryHex: '#92400E',
    lightSecondaryHex: '#7E22CE',
    glowRgba: 'rgba(245, 208, 138, 0.34)',
    softRgba: 'rgba(245, 208, 138, 0.14)',
    surfaceTintDark: 'rgba(245, 208, 138, 0.10)',
    surfaceTintLight: 'rgba(146, 64, 14, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'electric_lime',
    name: 'Volt Matrix',
    tagline: 'Crisp Lime & Aqua',
    category: 'nature',
    primaryHex: '#A3E635',
    secondaryHex: '#22D3EE',
    lightPrimaryHex: '#3F6212',
    lightSecondaryHex: '#0E7490',
    glowRgba: 'rgba(163, 230, 53, 0.34)',
    softRgba: 'rgba(163, 230, 53, 0.14)',
    surfaceTintDark: 'rgba(163, 230, 53, 0.10)',
    surfaceTintLight: 'rgba(63, 98, 18, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'midnight_blue',
    name: 'Sapphire Pulse',
    tagline: 'Clean Deep Sapphire',
    category: 'cool',
    primaryHex: '#60A5FA',
    secondaryHex: '#818CF8',
    lightPrimaryHex: '#1D4ED8',
    lightSecondaryHex: '#4338CA',
    glowRgba: 'rgba(96, 165, 250, 0.36)',
    softRgba: 'rgba(96, 165, 250, 0.14)',
    surfaceTintDark: 'rgba(96, 165, 250, 0.12)',
    surfaceTintLight: 'rgba(29, 78, 216, 0.07)',
    contrastText: '#070911',
  },
  {
    id: 'peach_bloom',
    name: 'Peach Nebula',
    tagline: 'Soft Coral & Peach',
    category: 'warm',
    primaryHex: '#FDA4AF',
    secondaryHex: '#FDBA74',
    lightPrimaryHex: '#BE123C',
    lightSecondaryHex: '#C2410C',
    glowRgba: 'rgba(253, 164, 175, 0.34)',
    softRgba: 'rgba(253, 164, 175, 0.14)',
    surfaceTintDark: 'rgba(253, 164, 175, 0.11)',
    surfaceTintLight: 'rgba(190, 18, 60, 0.06)',
    contrastText: '#070911',
  },
  {
    id: 'ultron_red',
    name: 'Ultron Neon',
    tagline: 'Crimson Ember Cyber',
    category: 'cyber',
    primaryHex: '#FF3B5C',
    secondaryHex: '#FF7A59',
    lightPrimaryHex: '#B91C1C',
    lightSecondaryHex: '#C2410C',
    glowRgba: 'rgba(255, 59, 92, 0.38)',
    softRgba: 'rgba(255, 59, 92, 0.14)',
    surfaceTintDark: 'rgba(255, 59, 92, 0.12)',
    surfaceTintLight: 'rgba(185, 28, 28, 0.06)',
    contrastText: '#FFFFFF',
  },
  {
    id: 'frost',
    name: 'Glacier Ice',
    tagline: 'Crystal Sky Frost',
    category: 'cool',
    primaryHex: '#BAE6FD',
    secondaryHex: '#E0F2FE',
    lightPrimaryHex: '#0369A1',
    lightSecondaryHex: '#0284C7',
    glowRgba: 'rgba(186, 230, 253, 0.32)',
    softRgba: 'rgba(186, 230, 253, 0.15)',
    surfaceTintDark: 'rgba(186, 230, 253, 0.09)',
    surfaceTintLight: 'rgba(3, 105, 161, 0.06)',
    contrastText: '#070911',
  },
];

export const THEME_MOOD_PRESETS: ThemeMoodPreset[] = [
  {
    id: 'night_owl',
    label: 'Night Owl',
    description: 'Deep sapphire calm for late sessions',
    accentColor: 'midnight_blue',
    theme: 'dark',
  },
  {
    id: 'cyber_studio',
    label: 'Cyber Studio',
    description: 'High-voltage crimson & ember glow',
    accentColor: 'ultron_red',
    theme: 'dark',
  },
  {
    id: 'focus_desk',
    label: 'Focus Desk',
    description: 'Crisp glacier ice on bright canvas',
    accentColor: 'frost',
    theme: 'light',
  },
  {
    id: 'aurora_flow',
    label: 'Aurora Flow',
    description: 'Emerald-violet northern lights sheen',
    accentColor: 'aurora',
    theme: 'dark',
  },
  {
    id: 'warm_evening',
    label: 'Warm Evening',
    description: 'Soft peach nebula on light surface',
    accentColor: 'peach_bloom',
    theme: 'light',
  },
  {
    id: 'royal_luxe',
    label: 'Royal Luxe',
    description: 'Champagne gold & velvet lilac',
    accentColor: 'obsidian_gold',
    theme: 'dark',
  },
];

export const ACCENT_COLOR_IDS: AccentColorId[] = FAIZA_THEME_COLORS.map((t) => t.id);

export function getThemeColorMeta(accentColor?: string | null): FaizaThemeColorMeta {
  return FAIZA_THEME_COLORS.find((t) => t.id === accentColor) ?? FAIZA_THEME_COLORS[0];
}

export function getRandomThemeColor(excludeId?: AccentColorId | string | null): FaizaThemeColorMeta {
  const pool = excludeId
    ? FAIZA_THEME_COLORS.filter((t) => t.id !== excludeId)
    : FAIZA_THEME_COLORS;
  if (pool.length === 0) return FAIZA_THEME_COLORS[0];
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? FAIZA_THEME_COLORS[0];
}

export function getNextThemeColor(currentId?: AccentColorId | string | null): FaizaThemeColorMeta {
  const idx = FAIZA_THEME_COLORS.findIndex((t) => t.id === currentId);
  if (idx < 0) return FAIZA_THEME_COLORS[0];
  return FAIZA_THEME_COLORS[(idx + 1) % FAIZA_THEME_COLORS.length];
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
