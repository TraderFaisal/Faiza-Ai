import type { AccentColorId } from '../types/faiza.ts';

export interface FaizaThemeColorMeta {
  id: AccentColorId;
  name: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  softRgba: string;
  contrastText: string;
}

export const FAIZA_THEME_COLORS: FaizaThemeColorMeta[] = [
  {
    id: 'violet',
    name: 'Nebula Violet',
    tagline: 'Signature Hologram',
    primaryHex: '#B78CFF',
    secondaryHex: '#77DDF7',
    glowRgba: 'rgba(183, 140, 255, 0.36)',
    softRgba: 'rgba(183, 140, 255, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'cyan',
    name: 'Arc Cyan',
    tagline: 'Cryo Reactor Blue',
    primaryHex: '#77DDF7',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(119, 221, 247, 0.36)',
    softRgba: 'rgba(119, 221, 247, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'rose',
    name: 'Sakura Rose',
    tagline: 'Warm Blossom Pink',
    primaryHex: '#F0A8D5',
    secondaryHex: '#FB7185',
    glowRgba: 'rgba(240, 168, 213, 0.36)',
    softRgba: 'rgba(240, 168, 213, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'emerald',
    name: 'Bio Emerald',
    tagline: 'Neon Matrix Mint',
    primaryHex: '#34D399',
    secondaryHex: '#2DD4BF',
    glowRgba: 'rgba(52, 211, 153, 0.36)',
    softRgba: 'rgba(52, 211, 153, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'amber',
    name: 'Solar Amber',
    tagline: 'Golden Telemetry',
    primaryHex: '#FBBF24',
    secondaryHex: '#F59E0B',
    glowRgba: 'rgba(251, 191, 36, 0.36)',
    softRgba: 'rgba(251, 191, 36, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'crimson',
    name: 'Crimson Pulse',
    tagline: 'Tactical Ruby Core',
    primaryHex: '#F43F5E',
    secondaryHex: '#FB923C',
    glowRgba: 'rgba(244, 63, 94, 0.36)',
    softRgba: 'rgba(244, 63, 94, 0.14)',
    contrastText: '#FFFFFF',
  },
  {
    id: 'indigo',
    name: 'Deep Indigo',
    tagline: 'Astral Cobalt Beam',
    primaryHex: '#818CF8',
    secondaryHex: '#60A5FA',
    glowRgba: 'rgba(129, 140, 248, 0.36)',
    softRgba: 'rgba(129, 140, 248, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'teal',
    name: 'Cyber Teal',
    tagline: 'Aqua Precision',
    primaryHex: '#2DD4BF',
    secondaryHex: '#22D3EE',
    glowRgba: 'rgba(45, 212, 191, 0.36)',
    softRgba: 'rgba(45, 212, 191, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'sunset',
    name: 'Sunset Coral',
    tagline: 'Horizon Flame',
    primaryHex: '#FB923C',
    secondaryHex: '#F472B6',
    glowRgba: 'rgba(251, 146, 60, 0.36)',
    softRgba: 'rgba(251, 146, 60, 0.14)',
    contrastText: '#070911',
  },
  {
    id: 'platinum',
    name: 'Obsidian Silver',
    tagline: 'Stealth Monochrome',
    primaryHex: '#E2E8F0',
    secondaryHex: '#94A3B8',
    glowRgba: 'rgba(226, 232, 240, 0.28)',
    softRgba: 'rgba(226, 232, 240, 0.12)',
    contrastText: '#070911',
  },
];

export const ACCENT_COLOR_IDS: AccentColorId[] = FAIZA_THEME_COLORS.map((t) => t.id);

export function getThemeColorMeta(accentColor?: string | null): FaizaThemeColorMeta {
  return FAIZA_THEME_COLORS.find((t) => t.id === accentColor) ?? FAIZA_THEME_COLORS[0];
}
