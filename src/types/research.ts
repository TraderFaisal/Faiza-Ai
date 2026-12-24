export type ResearchThemeId = 'classic' | 'itachi_gold' | 'itachi_sharingan';

export type ResearchAnimationIntensity = 'low' | 'balanced' | 'high';

export type ResearchWindowTab =
  | 'overview'
  | 'specifications'
  | 'history'
  | 'findings'
  | 'facts'
  | 'sources';

export type ResearchDepth = 'quick' | 'standard' | 'deep';

export interface ResearchSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  publishedAt?: string;
  verificationStatus?: 'retrieved' | 'unverified';
  relevance?: 'high' | 'medium' | 'standard';
}

export interface ResearchFact {
  id: string;
  label: string;
  value: string;
  detail: string;
  highlight?: boolean;
  sourceIds: string[];
}

export interface ResearchSpec {
  id: string;
  group: string;
  name: string;
  value: string;
  sourceIds: string[];
}

export interface ResearchHistoryEvent {
  id: string;
  date: string;
  title: string;
  description: string;
  sourceIds: string[];
}

export interface ResearchStatistic {
  id: string;
  label: string;
  value: string;
  context: string;
  sourceIds: string[];
}

export interface ResearchImageItem {
  id: string;
  url: string;
  thumbnailUrl: string;
  title: string;
  caption: string;
  provider: 'Wikimedia Commons' | 'Wikipedia' | 'Openverse';
  attribution: string;
  license?: string;
  sourcePageUrl: string;
  width?: number;
  height?: number;
}

export interface ResearchFollowUpMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourceIds?: string[];
  createdAt: string;
}

export interface ResearchReport {
  id: string;
  topic: string;
  category: string;
  summary: string;
  overview: string;
  highlights: string[];
  specifications: ResearchSpec[];
  history: ResearchHistoryEvent[];
  keyFindings: ResearchFact[];
  importantFacts: ResearchFact[];
  statistics: ResearchStatistic[];
  importantDates: ResearchHistoryEvent[];
  sources: ResearchSource[];
  relatedTopics: string[];
  images: ResearchImageItem[];
  providerLabel: string;
  searchProvider?: string;
  aiProvider?: string;
  researchDepth?: ResearchDepth;
  warnings?: string[];
  conclusions?: string[];
  fallbackUsed?: boolean;
  fallbackReason?: string;
  cached?: boolean;
  createdAt: string;
  savedAt?: string;
}

export interface ResearchErrorPayload {
  error: string;
  code?: string;
  exhaustedProviders?: string[];
  searchStatus?: string;
  aiStatus?: string;
  retryAfterSec?: number;
}

export interface SavedResearchReportSummary {
  id: string;
  topic: string;
  category: string;
  summary: string;
  sourceCount: number;
  imageCount: number;
  savedAt: string;
  report: ResearchReport;
}

export interface CharacterAppearanceConfig {
  showCharacter: boolean;
  opacity: number; // 0 to 100
  scale: number; // 40 to 180 (%)
  posX: number; // -45 to 45 (%)
  posY: number; // -35 to 35 (%)
  blur: number; // 0 to 16 (px)
  autoDimOnMobile: boolean;
  hasCharacterImage?: boolean;
  characterFileName?: string | null;
}

export interface ItachiResearchSettings extends CharacterAppearanceConfig {
  uiTheme: ResearchThemeId;
  researchPanelOpacity: number; // 45 to 98 (%)
  animationIntensity: ResearchAnimationIntensity;
  hudEffectsEnabled: boolean;
  reducedMotion: boolean;
  researchModeEnabled: boolean;
  floatingIconEnabled: boolean;
}

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearanceConfig = {
  showCharacter: true,
  opacity: 68,
  scale: 100,
  posX: 0,
  posY: 0,
  blur: 0,
  autoDimOnMobile: true,
  hasCharacterImage: false,
  characterFileName: null,
};

export const DEFAULT_ITACHI_RESEARCH_SETTINGS: ItachiResearchSettings = {
  ...DEFAULT_CHARACTER_APPEARANCE,
  uiTheme: 'itachi_sharingan',
  researchPanelOpacity: 88,
  animationIntensity: 'balanced',
  hudEffectsEnabled: true,
  reducedMotion: false,
  researchModeEnabled: true,
  floatingIconEnabled: true,
};

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeItachiResearchSettings(
  raw?: Partial<ItachiResearchSettings> | null
): ItachiResearchSettings {
  const src = raw && typeof raw === 'object' ? raw : {};
  const uiTheme: ResearchThemeId =
    src.uiTheme === 'classic' || src.uiTheme === 'itachi_gold' || src.uiTheme === 'itachi_sharingan'
      ? src.uiTheme
      : DEFAULT_ITACHI_RESEARCH_SETTINGS.uiTheme;
  const animationIntensity: ResearchAnimationIntensity =
    src.animationIntensity === 'low' ||
    src.animationIntensity === 'balanced' ||
    src.animationIntensity === 'high'
      ? src.animationIntensity
      : DEFAULT_ITACHI_RESEARCH_SETTINGS.animationIntensity;

  return {
    uiTheme,
    showCharacter:
      typeof src.showCharacter === 'boolean'
        ? src.showCharacter
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.showCharacter,
    opacity: Math.round(clampNumber(src.opacity, 0, 100, DEFAULT_ITACHI_RESEARCH_SETTINGS.opacity)),
    scale: Math.round(clampNumber(src.scale, 40, 180, DEFAULT_ITACHI_RESEARCH_SETTINGS.scale)),
    posX: Math.round(clampNumber(src.posX, -45, 45, DEFAULT_ITACHI_RESEARCH_SETTINGS.posX)),
    posY: Math.round(clampNumber(src.posY, -35, 35, DEFAULT_ITACHI_RESEARCH_SETTINGS.posY)),
    blur: Math.round(clampNumber(src.blur, 0, 16, DEFAULT_ITACHI_RESEARCH_SETTINGS.blur) * 10) / 10,
    autoDimOnMobile:
      typeof src.autoDimOnMobile === 'boolean'
        ? src.autoDimOnMobile
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.autoDimOnMobile,
    researchPanelOpacity: Math.round(
      clampNumber(
        src.researchPanelOpacity,
        45,
        98,
        DEFAULT_ITACHI_RESEARCH_SETTINGS.researchPanelOpacity
      )
    ),
    animationIntensity,
    hudEffectsEnabled:
      typeof src.hudEffectsEnabled === 'boolean'
        ? src.hudEffectsEnabled
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.hudEffectsEnabled,
    reducedMotion:
      typeof src.reducedMotion === 'boolean'
        ? src.reducedMotion
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.reducedMotion,
    researchModeEnabled:
      typeof src.researchModeEnabled === 'boolean'
        ? src.researchModeEnabled
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.researchModeEnabled,
    floatingIconEnabled:
      typeof src.floatingIconEnabled === 'boolean'
        ? src.floatingIconEnabled
        : DEFAULT_ITACHI_RESEARCH_SETTINGS.floatingIconEnabled,
    hasCharacterImage: Boolean(src.hasCharacterImage),
    characterFileName:
      typeof src.characterFileName === 'string' && src.characterFileName.trim()
        ? src.characterFileName.trim().slice(0, 120)
        : null,
  };
}

export function getResearchThemePalette(theme: ResearchThemeId): {
  id: ResearchThemeId;
  label: string;
  description: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  secondary: string;
  border: string;
  panelBg: string;
  surfaceBg: string;
  textPrimary: string;
  textMuted: string;
  coreRing: string;
  coreIris: string;
  canvasBg: string;
} {
  if (theme === 'classic') {
    return {
      id: 'classic',
      label: 'Classic',
      description: 'Deep slate obsidian with ice-cyan telemetry',
      accent: '#38BDF8',
      accentSoft: 'rgba(56, 189, 248, 0.14)',
      accentGlow: 'rgba(56, 189, 248, 0.34)',
      secondary: '#A78BFA',
      border: 'rgba(56, 189, 248, 0.38)',
      panelBg: '9, 14, 26',
      surfaceBg: 'rgba(15, 23, 42, 0.72)',
      textPrimary: '#F1F5F9',
      textMuted: '#94A3B8',
      coreRing: '#38BDF8',
      coreIris: '#0EA5E9',
      canvasBg: '#060A14',
    };
  }
  if (theme === 'itachi_gold') {
    return {
      id: 'itachi_gold',
      label: 'Itachi Gold',
      description: 'Charcoal black fused with ember gold and deep crimson',
      accent: '#F59E0B',
      accentSoft: 'rgba(245, 158, 11, 0.14)',
      accentGlow: 'rgba(245, 158, 11, 0.36)',
      secondary: '#DC2626',
      border: 'rgba(245, 158, 11, 0.44)',
      panelBg: '14, 10, 8',
      surfaceBg: 'rgba(24, 17, 12, 0.76)',
      textPrimary: '#FEF3C7',
      textMuted: '#C2B29A',
      coreRing: '#F59E0B',
      coreIris: '#B91C1C',
      canvasBg: '#090706',
    };
  }
  return {
    id: 'itachi_sharingan',
    label: 'Itachi Sharingan',
    description: 'Pitch black and luminous crimson Mangekyō HUD',
    accent: '#EF4444',
    accentSoft: 'rgba(239, 68, 68, 0.16)',
    accentGlow: 'rgba(220, 38, 38, 0.44)',
    secondary: '#FB7185',
    border: 'rgba(239, 68, 68, 0.48)',
    panelBg: '15, 4, 7',
    surfaceBg: 'rgba(26, 7, 11, 0.74)',
    textPrimary: '#FEE2E2',
    textMuted: '#C4A1A6',
    coreRing: '#EF4444',
    coreIris: '#991B1B',
    canvasBg: '#060203',
  };
}
