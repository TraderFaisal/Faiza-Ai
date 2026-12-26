import type {
  ColorPalettePreset,
  LogoAspectRatio,
  LogoBackgroundStyle,
  LogoCanvasDocument,
  LogoCategory,
  LogoCategoryMeta,
  LogoEffectId,
  LogoExportFormat,
  LogoGenerationConfig,
  LogoShapeLayer,
  LogoShapeType,
  LogoTextCase,
  ReferenceStyleAnalysis,
  VisualStyleCategory,
  VisualStyleMeta,
} from '../../types/logoStudio.ts';

export const VISUAL_STYLE_CATEGORIES: VisualStyleMeta[] = [
  {
    id: 'neon-anime-esports',
    code: 'A',
    label: 'Neon Anime Esports',
    summary: 'Sharp stylized anime character with luminous neon rim lighting on deep obsidian backgrounds.',
    keyTraits: ['Crisp linework', 'Electric purple/green/crimson glow', 'Dark arena depth', 'Competitive esports energy'],
    accentHex: '#A855F7',
    secondaryHex: '#22FF88',
    promptDirective:
      'modern anime esports mascot illustration, crisp cel-shaded linework, layered expressive hair strands, intense dramatic neon rim lighting, deep dark obsidian atmospheric backdrop, electric energy arcs and subtle particle haze, ultra-clean symmetrical bust framing, professional gaming brand identity quality',
    recommendedEffects: ['neon-aura', 'lightning-sparks', 'electric-rim'],
    recommendedBg: 'neon-radial',
  },
  {
    id: '3d-cartoon-mascot',
    code: 'B',
    label: '3D Cartoon Mascot',
    summary: 'Bold sculpted stylized mascot with clean facial features, crisp sticker outlines, and punchy color blocking.',
    keyTraits: ['Clean 3D/vector polish', 'Expressive bold silhouette', 'High-contrast pop backdrop', 'Creator avatar readability'],
    accentHex: '#22FF88',
    secondaryHex: '#A855F7',
    promptDirective:
      'stylized 3D cartoon creator mascot bust portrait, clean smooth sculpted planes, bold expressive eyes and confident silhouette, crisp thick outer contour separation, punchy studio key light and soft bounce fill, vibrant high-contrast halftone-ready backdrop, iconic YouTube creator avatar clarity at small sizes',
    recommendedEffects: ['sticker-outline', 'electric-rim'],
    recommendedBg: 'halftone-pop',
  },
  {
    id: 'cinematic-masked-mascot',
    code: 'C',
    label: 'Cinematic Masked Mascot',
    summary: 'Original hooded or armored masked persona with glowing visor accent and moody studio chiaroscuro.',
    keyTraits: ['Original geometric mask/visor', 'Deep shadow contrast', 'Metallic or woven textures', 'Razor rim highlight'],
    accentHex: '#C084FC',
    secondaryHex: '#EF4444',
    promptDirective:
      'original cinematic hooded masked character bust portrait, sleek custom geometric mask with a single glowing horizontal or angular visor slit, rich matte tactical fabric and subtle metallic micro-textures, dramatic side rim lighting slicing through pure obsidian shadow, atmospheric subtle smoke and embers, completely original non-copyrighted design',
    recommendedEffects: ['electric-rim', 'ember-smoke', 'chrome-sheen'],
    recommendedBg: 'obsidian-void',
  },
  {
    id: 'premium-character-portrait',
    code: 'D',
    label: 'Premium Character Portrait',
    summary: 'High-craft semi-realistic stylized portrait with painterly lighting, tailored attire, and editorial presence.',
    keyTraits: ['Semi-realistic rendering', 'Editorial key & rim lights', 'Refined wardrobe details', 'Personal brand authority'],
    accentHex: '#F59E0B',
    secondaryHex: '#A855F7',
    promptDirective:
      'premium semi-realistic stylized character bust portrait, sharp confident facial anatomy, crisp painterly brushwork combined with clean graphic silhouette, refined modern streetwear or tailored jacket, cinematic warm-and-cool dual rim lighting, clean dark moody studio backdrop with subtle textured energy wisps',
    recommendedEffects: ['ember-smoke', 'electric-rim'],
    recommendedBg: 'energy-smoke',
  },
  {
    id: 'minimal-gaming-emblem',
    code: 'E',
    label: 'Minimal Gaming Emblem',
    summary: 'Clean, geometric, scalable emblem silhouette engineered for crisp legibility at avatar and badge sizes.',
    keyTraits: ['Bold geometric shapes', 'Symmetric vector balance', 'Minimal color count', 'High badge legibility'],
    accentHex: '#22FF88',
    secondaryHex: '#A855F7',
    promptDirective:
      'minimalist flat geometric gaming mascot emblem, sharp angular symmetrical vector aesthetic, bold iconic silhouette using 3 to 4 solid colors with subtle crisp accent edge, clean negative space, zero clutter, esports crest composition centered on a solid dark background',
    recommendedEffects: ['clean-studio', 'chrome-sheen'],
    recommendedBg: 'solid-color',
  },
];

export const LOGO_CATEGORIES: LogoCategoryMeta[] = [
  {
    id: 'esports-gaming',
    label: 'Esports Gaming Logo',
    shortLabel: 'Esports',
    description: 'High-impact competitive team or pro player mascot crest.',
    defaultStyle: 'neon-anime-esports',
    promptHints: 'competitive esports team mascot, bold athletic energy, sharp angled crest framing',
  },
  {
    id: 'anime-mascot',
    label: 'Anime Mascot Logo',
    shortLabel: 'Anime',
    description: 'Original stylized anime lead character with expressive lighting.',
    defaultStyle: 'neon-anime-esports',
    promptHints: 'original anime protagonist bust, sharp expressive eyes, dynamic layered hair, cel-shading',
  },
  {
    id: 'youtube-creator',
    label: 'YouTube Creator Logo',
    shortLabel: 'YouTube',
    description: 'Readable avatar portrait built to pop at 40px and banner scale.',
    defaultStyle: '3d-cartoon-mascot',
    promptHints: 'memorable creator avatar bust, clean expressive face, strong outer contour, vibrant contrast',
  },
  {
    id: 'personal-brand',
    label: 'Personal Brand Logo',
    shortLabel: 'Personal',
    description: 'Authoritative portrait mark for founders, streamers, and educators.',
    defaultStyle: 'premium-character-portrait',
    promptHints: 'confident editorial personal brand portrait, clean silhouette, refined modern attire',
  },
  {
    id: '3d-cartoon-mascot',
    label: '3D Cartoon Mascot Logo',
    shortLabel: '3D Cartoon',
    description: 'Tactile sculpted cartoon persona with studio lighting and punchy color.',
    defaultStyle: '3d-cartoon-mascot',
    promptHints: 'tactile 3D animated mascot character, smooth stylized forms, crisp specular studio lights',
  },
  {
    id: 'cinematic-character',
    label: 'Cinematic Character Logo',
    shortLabel: 'Cinematic',
    description: 'Movie-poster mood with deep shadows, haze, and rim highlights.',
    defaultStyle: 'premium-character-portrait',
    promptHints: 'cinematic key art character portrait, dramatic chiaroscuro, volumetric rim lighting',
  },
  {
    id: 'masked-character',
    label: 'Masked Character Logo',
    shortLabel: 'Masked',
    description: 'Original hooded or sleek geometric masked icon with glowing accents.',
    defaultStyle: 'cinematic-masked-mascot',
    promptHints: 'original non-copyrighted geometric mask design, hooded streetwear silhouette, subtle glowing eye/visor accent',
  },
  {
    id: 'hacker-cyberpunk',
    label: 'Hacker / Cyberpunk Logo',
    shortLabel: 'Cyberpunk',
    description: 'Futuristic techwear persona with visor glare and grid illumination.',
    defaultStyle: 'cinematic-masked-mascot',
    promptHints: 'original cyberpunk techwear hacker bust, illuminated digital visor, neon micro-accents, sleek dark jacket',
  },
  {
    id: 'professional-emblem',
    label: 'Professional Brand Emblem',
    shortLabel: 'Emblem',
    description: 'Clean geometric crest with balanced symmetry for modern brands.',
    defaultStyle: 'minimal-gaming-emblem',
    promptHints: 'clean professional brand emblem icon, balanced geometric symmetry, crisp minimal vector look',
  },
  {
    id: 'neon-gaming-avatar',
    label: 'Neon Gaming Avatar',
    shortLabel: 'Neon Avatar',
    description: 'Square-ready luminous avatar engineered for Discord, X, and Twitch.',
    defaultStyle: 'neon-anime-esports',
    promptHints: 'square profile avatar bust framing, intense neon backlight halo, crisp silhouette separation',
  },
];

export const COLOR_PALETTES: ColorPalettePreset[] = [
  {
    id: 'faiza-neon',
    label: 'Neon Purple & Electric Green',
    primary: '#A855F7',
    secondary: '#22FF88',
    glow: '#C084FC',
    bgDark: '#07080F',
    textPrimary: '#FFFFFF',
    textSecondary: '#22FF88',
  },
  {
    id: 'crimson-noir',
    label: 'Crimson Noir',
    primary: '#EF4444',
    secondary: '#FFFFFF',
    glow: '#DC2626',
    bgDark: '#0A0607',
    textPrimary: '#FFFFFF',
    textSecondary: '#FCA5A5',
  },
  {
    id: 'violet-visor',
    label: 'Phantom Violet',
    primary: '#9333EA',
    secondary: '#F472B6',
    glow: '#A855F7',
    bgDark: '#070511',
    textPrimary: '#F5F3FF',
    textSecondary: '#E879F9',
  },
  {
    id: 'acid-emerald',
    label: 'Electric Acid Green',
    primary: '#16A34A',
    secondary: '#86EFAC',
    glow: '#22FF88',
    bgDark: '#050C08',
    textPrimary: '#FFFFFF',
    textSecondary: '#22FF88',
  },
  {
    id: 'obsidian-ember',
    label: 'Obsidian Ember Gold',
    primary: '#F97316',
    secondary: '#FACC15',
    glow: '#FB923C',
    bgDark: '#090705',
    textPrimary: '#FFFFFF',
    textSecondary: '#FDE047',
  },
  {
    id: 'cyber-cobalt',
    label: 'Cyber Cobalt',
    primary: '#3B82F6',
    secondary: '#22FF88',
    glow: '#60A5FA',
    bgDark: '#060913',
    textPrimary: '#F8FAFC',
    textSecondary: '#38BDF8',
  },
];

export const LOGO_EFFECT_OPTIONS: Array<{ id: LogoEffectId; label: string; promptHint: string }> = [
  { id: 'electric-rim', label: 'Electric Rim Light', promptHint: 'razor-sharp colored rim lighting along shoulders and edges' },
  { id: 'neon-aura', label: 'Neon Aura', promptHint: 'subtle luminous neon halo radiating behind the mascot silhouette' },
  { id: 'lightning-sparks', label: 'Lightning Sparks', promptHint: 'dynamic stylized electric sparks and energy arcs around shoulders' },
  { id: 'ember-smoke', label: 'Ember & Smoke', promptHint: 'cinematic drifting smoke wisps and glowing embers in the background' },
  { id: 'sticker-outline', label: 'Bold Sticker Outline', promptHint: 'clean crisp solid outer sticker contour separating character from background' },
  { id: 'chrome-sheen', label: 'Metallic Sheen', promptHint: 'sleek glossy metallic specular highlights on mask/visor/trim' },
  { id: 'chromatic-edge', label: 'Chromatic Edge', promptHint: 'tasteful subtle dual-color prism accent on outer rim edges' },
  { id: 'clean-studio', label: 'Clean Studio', promptHint: 'crisp balanced studio lighting with minimal background distractions' },
];

export const LOGO_BACKGROUND_OPTIONS: Array<{ id: LogoBackgroundStyle; label: string; promptHint: string }> = [
  { id: 'obsidian-void', label: 'Pure Obsidian Void', promptHint: 'deep pitch-black obsidian studio void with clean subject separation' },
  { id: 'neon-radial', label: 'Neon Radial Glow', promptHint: 'dark charcoal backdrop with a centered soft neon radial spotlight behind the subject' },
  { id: 'cyber-grid', label: 'Cyber Tech Grid', promptHint: 'subtle dark futuristic perspective grid and minimal HUD line accents far in the background' },
  { id: 'halftone-pop', label: 'Halftone Pop', promptHint: 'bold graphic halftone dot texture with energetic angled contrast panels' },
  { id: 'energy-smoke', label: 'Energy Smoke', promptHint: 'dark atmospheric smoke plumes softly lit by the accent color' },
  { id: 'diagonal-slash', label: 'Diagonal Slash', promptHint: 'sharp angular diagonal geometric light slashes cutting behind the character' },
  { id: 'solid-color', label: 'Solid Flat', promptHint: 'uniform clean solid dark backdrop ideal for cutout and logo placement' },
  { id: 'transparent', label: 'Transparent Ready', promptHint: 'isolated subject centered on a clean flat solid matte dark-neutral background with crisp silhouette edges for clean transparent cutout' },
];

export const LOGO_FONT_OPTIONS: Array<{ family: string; label: string; style: string }> = [
  { family: 'Russo One', label: 'Russo One', style: 'Heavy Esports' },
  { family: 'Chakra Petch', label: 'Chakra Petch', style: 'Cyber Tech' },
  { family: 'Bebas Neue', label: 'Bebas Neue', style: 'Tall Backdrop' },
  { family: 'Rajdhani', label: 'Rajdhani', style: 'Pro Gaming' },
  { family: 'Oswald', label: 'Oswald', style: 'Condensed Impact' },
  { family: 'Outfit', label: 'Outfit', style: 'Modern Geometric' },
  { family: 'Playfair Display', label: 'Playfair Display', style: 'Luxury Serif' },
  { family: 'Hind Siliguri', label: 'Hind Siliguri', style: 'Bengali Clean' },
  { family: 'Anek Bangla', label: 'Anek Bangla', style: 'Bengali Display' },
  { family: 'Baloo Da 2', label: 'Baloo Da 2', style: 'Bengali Bold' },
  { family: 'Silkscreen', label: 'Silkscreen', style: 'Pixel Arcade' },
];

export const CHARACTER_ARCHETYPE_PRESETS = [
  'Hooded Cyber Strategist',
  'Anime Esports Striker',
  'Stylized Creator Portrait',
  'Armored Visor Sentinel',
  'Sleek Hacker Technician',
  'Tactical Masked Guardian',
  'Geometric Fox Emblem',
  'Cyber Samurai Silhouette',
  'Minimal Crowned Lion Crest',
  'Neo-Tokyo Streetwear Lead',
];

export const CHARACTER_EXPRESSION_PRESETS = [
  'Calm confident gaze',
  'Sharp focused intensity',
  'Charismatic subtle smirk',
  'Stoic mysterious presence',
  'Bold determined grin',
  'Enigmatic masked silence',
];

export const CHARACTER_HAIR_PRESETS = [
  'Layered messy anime hair',
  'Wavy textured middle-part',
  'Spiky swept-back white hair',
  'Short clean modern fade',
  'Voluminous curly creator hair',
  'Hidden beneath sleek hood',
];

export const CHARACTER_OUTFIT_PRESETS = [
  'Matte black streetwear hoodie',
  'Tailored dark blazer & collar',
  'High-collar techwear jacket',
  'Minimalist esports jersey',
  'Sleek armored shoulder collar',
  'Dark crewneck with subtle chain',
];

export const CHARACTER_ACCESSORY_PRESETS = [
  'None (clean silhouette)',
  'Minimal round tinted glasses',
  'Sleek glowing horizontal visor',
  'Compact studio headphones',
  'Thin silver chain necklace',
  'Geometric angular mask',
];

export const CHARACTER_POSE_PRESETS = [
  'Symmetrical front bust',
  'Three-quarter hero turn',
  'Subtle confident head tilt',
  'Calm finger-to-lips silhouette',
  'Over-the-shoulder profile glance',
];

export function getStyleMeta(id: VisualStyleCategory): VisualStyleMeta {
  return VISUAL_STYLE_CATEGORIES.find((s) => s.id === id) || VISUAL_STYLE_CATEGORIES[0];
}

export function getCategoryMeta(id: LogoCategory): LogoCategoryMeta {
  return LOGO_CATEGORIES.find((c) => c.id === id) || LOGO_CATEGORIES[0];
}

export function getPalettePreset(id: string): ColorPalettePreset {
  return COLOR_PALETTES.find((p) => p.id === id) || COLOR_PALETTES[0];
}

export function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) || /^#[0-9a-f]{3}$/i.test(trimmed) ? trimmed : fallback;
}

export function applyTextCase(text: string, mode: LogoTextCase): string {
  if (!text) return '';
  switch (mode) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'title':
      return text.replace(/\b\w/g, (c) => c.toUpperCase());
    case 'as-typed':
    default:
      return text;
  }
}

export function resolveExportDimensions(
  preset: LogoAspectRatio,
  customWidth: number,
  customHeight: number,
  scale: 1 | 2 = 1
): { width: number; height: number } {
  const clamp = (n: number, fallback: number) =>
    Number.isFinite(n) ? Math.max(256, Math.min(4096, Math.round(n))) : fallback;

  let baseW = 1024;
  let baseH = 1024;
  if (preset === '4:5') {
    baseW = 1080;
    baseH = 1350;
  } else if (preset === '16:9') {
    baseW = 1920;
    baseH = 1080;
  } else if (preset === 'custom') {
    baseW = clamp(customWidth, 1024);
    baseH = clamp(customHeight, 1024);
  }

  return {
    width: clamp(baseW * scale, baseW),
    height: clamp(baseH * scale, baseH),
  };
}

export function canExportTrueVectorSvg(doc: Pick<LogoCanvasDocument, 'mascotImageDataUrl' | 'hasVectorOnlyContent'>): boolean {
  return doc.hasVectorOnlyContent && !doc.mascotImageDataUrl;
}

export function getExportFormatLabel(format: LogoExportFormat): string {
  switch (format) {
    case 'png':
      return 'PNG (High-Res)';
    case 'jpg':
      return 'JPG (Compact)';
    case 'webp':
      return 'WebP (Modern Web)';
    case 'transparent-png':
      return 'Transparent PNG';
    case 'svg':
      return 'SVG (True Vector Only)';
  }
}

export function mapAspectRatioToGemini(aspect: LogoAspectRatio, customW = 1024, customH = 1024): '1:1' | '4:5' | '16:9' {
  if (aspect === '4:5') return '4:5';
  if (aspect === '16:9') return '16:9';
  if (aspect === 'custom') {
    const ratio = customW / Math.max(1, customH);
    if (ratio >= 1.45) return '16:9';
    if (ratio <= 0.88) return '4:5';
  }
  return '1:1';
}

export function buildMascotLogoPrompt(
  config: LogoGenerationConfig,
  referenceAnalysis?: ReferenceStyleAnalysis | null
): string {
  const style = getStyleMeta(config.styleCategory);
  const category = getCategoryMeta(config.logoCategory);
  const bg =
    LOGO_BACKGROUND_OPTIONS.find((b) => b.id === (config.preferTransparent ? 'transparent' : config.backgroundStyle)) ||
    LOGO_BACKGROUND_OPTIONS[1];
  const effectHints = (config.effects || [])
    .map((id) => LOGO_EFFECT_OPTIONS.find((e) => e.id === id)?.promptHint)
    .filter(Boolean)
    .join(', ');

  const primary = sanitizeHexColor(config.primaryColor, style.accentHex);
  const secondary = sanitizeHexColor(config.secondaryColor, style.secondaryHex);
  const glow = sanitizeHexColor(config.glowColor, primary);

  const charParts: string[] = [];
  if (config.character.archetype?.trim()) charParts.push(config.character.archetype.trim());
  if (config.character.genderPresentation === 'masked-anonymous') {
    charParts.push('anonymous masked character');
  } else if (config.character.genderPresentation !== 'neutral') {
    charParts.push(`${config.character.genderPresentation} character design`);
  }
  if (config.character.expression?.trim()) charParts.push(`expression: ${config.character.expression.trim()}`);
  if (config.character.hairStyle?.trim()) {
    charParts.push(
      `hair: ${config.character.hairStyle.trim()}${config.character.hairColor?.trim() ? ` (${config.character.hairColor.trim()})` : ''}`
    );
  }
  if (config.character.outfit?.trim()) charParts.push(`outfit: ${config.character.outfit.trim()}`);
  if (config.character.accessories?.trim() && !/none/i.test(config.character.accessories)) {
    charParts.push(`accessories: ${config.character.accessories.trim()}`);
  }
  if (config.character.maskOrVisor?.trim()) charParts.push(`mask/visor: ${config.character.maskOrVisor.trim()}`);
  if (config.character.pose?.trim()) charParts.push(`pose: ${config.character.pose.trim()}`);

  const refBlock = referenceAnalysis
    ? [
        'ORIGINAL STYLE INSPIRATION (strictly broad mood, lighting, and color cues only — create a 100% NEW original character, NEVER copy any existing character, face, franchise, mask emblem, or logo):',
        `- Aesthetic feel: ${referenceAnalysis.characterStyle}`,
        `- Lighting mood: ${referenceAnalysis.lightingDirection}`,
        `- Composition & positioning: ${referenceAnalysis.mascotPositioning}, ${referenceAnalysis.backgroundComposition}`,
        `- Contrast & glow: ${referenceAnalysis.contrastAndHierarchy}; ${referenceAnalysis.glowEffects}`,
        referenceAnalysis.colorPalette?.length
          ? `- Palette inspiration: ${referenceAnalysis.colorPalette.slice(0, 5).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const customNotes = config.customPromptNotes?.trim()
    ? `Additional creative direction: ${config.customPromptNotes.trim().slice(0, 380)}`
    : '';

  const noTextConstraint =
    config.strictNoTextInArt !== false
      ? 'CRITICAL TEXT RULE: Absolutely NO text, NO letters, NO words, NO numbers, NO watermarks, NO signatures, NO brand names anywhere in the image. Leave clean dark breathing room near the bottom edge so typography can be layered cleanly afterward.'
      : 'Keep typography area clean and uncluttered without garbled letters or watermarks.';

  const originalityGuard =
    'ORIGINALITY RULE: Create a completely original mascot design. Do NOT depict copyrighted superheroes, game/anime IP characters, TV show masks, triangle/circle/square TV-show guards, real celebrities, or existing creator logos.';

  const qualityGuard =
    'QUALITY & ANATOMY HYGIENE: Sharp crisp focal clarity, balanced clean anatomy, symmetrical well-proportioned eyes/visor, clean hands if visible (otherwise frame head-and-shoulders bust), smooth anti-aliased contours, studio-grade color grading, zero blur, zero artifacts, zero duplicate limbs, zero warped faces, zero low-res noise.';

  const sections = [
    `Create an ultra-premium, designer-grade ${category.label} artwork.`,
    `Visual Style (${style.code} - ${style.label}): ${style.promptDirective}.`,
    `Category cues: ${category.promptHints}.`,
    `Subject specification: ${charParts.join('; ')}.`,
    `Color Palette: primary accent ${primary}, secondary highlight ${secondary}, rim glow ${glow} balanced against deep dark neutrals.`,
    `Background: ${bg.promptHint}.`,
    effectHints ? `Effects & Lighting: ${effectHints}.` : '',
    refBlock,
    customNotes,
    originalityGuard,
    noTextConstraint,
    qualityGuard,
  ];

  return sections.filter(Boolean).join('\n\n');
}

export function createDefaultLogoConfig(overrides: Partial<LogoGenerationConfig> = {}): LogoGenerationConfig {
  return {
    brandName: 'VORTEX',
    tagline: 'ESPORTS GAMING',
    logoCategory: 'esports-gaming',
    styleCategory: 'neon-anime-esports',
    paletteId: 'faiza-neon',
    primaryColor: '#A855F7',
    secondaryColor: '#22FF88',
    glowColor: '#C084FC',
    backgroundStyle: 'neon-radial',
    backgroundColor: '#07080F',
    effects: ['neon-aura', 'electric-rim', 'lightning-sparks'],
    character: {
      archetype: 'Anime Esports Striker',
      genderPresentation: 'masculine',
      expression: 'Sharp focused intensity',
      hairStyle: 'Spiky swept-back white hair',
      hairColor: 'Ice Silver',
      outfit: 'High-collar techwear jacket',
      accessories: 'Sleek glowing horizontal visor',
      pose: 'Symmetrical front bust',
      maskOrVisor: 'Matte obsidian half-mask with glowing slit visor',
    },
    customPromptNotes: '',
    aspectRatio: '1:1',
    preferTransparent: false,
    qualityTier: 'standard',
    strictNoTextInArt: true,
    ...overrides,
  };
}

export function createDefaultLogoDocument(
  overrides: Partial<LogoCanvasDocument> = {},
  config?: Partial<LogoGenerationConfig>
): LogoCanvasDocument {
  const base = createDefaultLogoConfig(config);
  return {
    id: overrides.id || `logo-doc-${Date.now().toString(36)}`,
    title: overrides.title || `${base.brandName || 'Brand'} Mascot Logo`,
    mascotImageDataUrl: null,
    mascotOriginalDataUrl: null,
    hasVectorOnlyContent: false,
    mascotTransform: {
      x: 50,
      y: 44,
      scale: 0.92,
      rotation: 0,
      flipX: false,
      opacity: 1,
      glowColor: base.glowColor,
      glowBlur: 18,
      brightness: 100,
      contrast: 108,
      saturation: 112,
      cropMode: 'none',
    },
    backgroundStyle: base.backgroundStyle,
    backgroundColor: base.backgroundColor,
    backgroundAccentColor: base.primaryColor,
    backgroundSecondaryColor: base.secondaryColor,
    backdropWord: base.brandName || 'APEX',
    showBackdropWord: false,
    brandText: {
      text: base.brandName || 'VORTEX',
      visible: true,
      fontFamily: 'Russo One',
      fontSize: 98,
      fontWeight: 700,
      letterSpacing: 6,
      textCase: 'uppercase',
      fillMode: 'gradient',
      solidColor: '#FFFFFF',
      gradientStart: '#FFFFFF',
      gradientEnd: base.primaryColor,
      strokeColor: '#05060B',
      strokeWidth: 8,
      glowColor: base.primaryColor,
      glowBlur: 22,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowOffsetY: 8,
      shadowBlur: 16,
      x: 50,
      y: 83,
      rotation: 0,
      curveAmount: 0,
    },
    taglineText: {
      text: base.tagline || 'ESPORTS GAMING',
      visible: Boolean(base.tagline),
      fontFamily: 'Chakra Petch',
      fontSize: 28,
      fontWeight: 700,
      letterSpacing: 12,
      textCase: 'uppercase',
      fillMode: 'solid',
      solidColor: base.secondaryColor,
      gradientStart: base.secondaryColor,
      gradientEnd: '#FFFFFF',
      strokeColor: '#05060B',
      strokeWidth: 3,
      glowColor: base.secondaryColor,
      glowBlur: 12,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowOffsetY: 4,
      shadowBlur: 8,
      x: 50,
      y: 92,
      rotation: 0,
      curveAmount: 0,
    },
    shapes: [],
    aspectRatio: base.aspectRatio,
    customWidth: 1024,
    customHeight: 1024,
    effects: base.effects,
    logoCategory: base.logoCategory,
    styleCategory: base.styleCategory,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

export interface VectorEmblemTemplate {
  id: string;
  title: string;
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  description: string;
  document: LogoCanvasDocument;
}

export function createShapeLayer(
  type: LogoShapeType,
  overrides: Partial<LogoShapeLayer> = {}
): LogoShapeLayer {
  const labels: Record<LogoShapeType, string> = {
    shield: 'Esports Shield',
    hexagon: 'Cyber Hex Frame',
    'circle-ring': 'Neon Halo Ring',
    diamond: 'Diamond Crest',
    crown: 'Champion Crown',
    lightning: 'Electric Bolt',
    'star-burst': 'Star Burst',
    'slash-bar': 'Slash Accent',
    'bracket-frame': 'HUD Bracket',
    crosshair: 'Target Crosshair',
  };
  return {
    id: `shape-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    label: labels[type] || 'Vector Shape',
    x: 50,
    y: 44,
    scale: 1,
    rotation: 0,
    fillColor: '#A855F7',
    fillOpacity: 0.16,
    strokeColor: '#22FF88',
    strokeWidth: 8,
    glowColor: '#A855F7',
    glowBlur: 16,
    visible: true,
    layerOrder: 'behind',
    ...overrides,
  };
}

/**
 * Genuine built-in editable VECTOR emblem templates (no fake raster images).
 * Supports true SVG export directly!
 */
export const VECTOR_LOGO_TEMPLATES: VectorEmblemTemplate[] = [
  {
    id: 'tpl-vec-neon-shield',
    title: 'Neon Vanguard Shield',
    logoCategory: 'esports-gaming',
    styleCategory: 'minimal-gaming-emblem',
    description: 'Editable vector esports crest with neon purple shield, green bolt, and crisp uppercase wordmark.',
    document: createDefaultLogoDocument({
      id: 'tpl-vec-neon-shield',
      title: 'Neon Vanguard Shield',
      hasVectorOnlyContent: true,
      logoCategory: 'esports-gaming',
      styleCategory: 'minimal-gaming-emblem',
      backgroundStyle: 'neon-radial',
      backgroundColor: '#07080F',
      backgroundAccentColor: '#A855F7',
      backgroundSecondaryColor: '#22FF88',
      backdropWord: 'VANGUARD',
      showBackdropWord: true,
      shapes: [
        createShapeLayer('shield', {
          id: 'sh-1',
          x: 50,
          y: 43,
          scale: 1.55,
          fillColor: '#130D24',
          fillOpacity: 0.92,
          strokeColor: '#A855F7',
          strokeWidth: 12,
          glowColor: '#A855F7',
          glowBlur: 24,
        }),
        createShapeLayer('lightning', {
          id: 'sh-2',
          x: 50,
          y: 42,
          scale: 0.85,
          fillColor: '#22FF88',
          fillOpacity: 0.95,
          strokeColor: '#07080F',
          strokeWidth: 4,
          glowColor: '#22FF88',
          glowBlur: 20,
          layerOrder: 'front',
        }),
      ],
      brandText: {
        text: 'VANGUARD',
        visible: true,
        fontFamily: 'Russo One',
        fontSize: 94,
        fontWeight: 700,
        letterSpacing: 6,
        textCase: 'uppercase',
        fillMode: 'gradient',
        solidColor: '#FFFFFF',
        gradientStart: '#FFFFFF',
        gradientEnd: '#C084FC',
        strokeColor: '#05060B',
        strokeWidth: 8,
        glowColor: '#A855F7',
        glowBlur: 20,
        shadowColor: 'rgba(0,0,0,0.9)',
        shadowOffsetY: 8,
        shadowBlur: 14,
        x: 50,
        y: 81,
        rotation: 0,
        curveAmount: 0,
      },
      taglineText: {
        text: 'PRO ESPORTS CLAN',
        visible: true,
        fontFamily: 'Chakra Petch',
        fontSize: 28,
        fontWeight: 700,
        letterSpacing: 12,
        textCase: 'uppercase',
        fillMode: 'solid',
        solidColor: '#22FF88',
        gradientStart: '#22FF88',
        gradientEnd: '#FFFFFF',
        strokeColor: '#05060B',
        strokeWidth: 2,
        glowColor: '#22FF88',
        glowBlur: 10,
        shadowColor: 'rgba(0,0,0,0.85)',
        shadowOffsetY: 3,
        shadowBlur: 6,
        x: 50,
        y: 90,
        rotation: 0,
        curveAmount: 0,
      },
    }),
  },
  {
    id: 'tpl-vec-cyber-hex',
    title: 'Cyber Hex Pulse',
    logoCategory: 'hacker-cyberpunk',
    styleCategory: 'minimal-gaming-emblem',
    description: 'Precision vector hexagon emblem with crosshair core and electric neon glow for tech & dev creators.',
    document: createDefaultLogoDocument({
      id: 'tpl-vec-cyber-hex',
      title: 'Cyber Hex Pulse',
      hasVectorOnlyContent: true,
      logoCategory: 'hacker-cyberpunk',
      styleCategory: 'minimal-gaming-emblem',
      backgroundStyle: 'cyber-grid',
      backgroundColor: '#05070D',
      backgroundAccentColor: '#22FF88',
      backgroundSecondaryColor: '#A855F7',
      backdropWord: 'CIPHER',
      showBackdropWord: true,
      shapes: [
        createShapeLayer('hexagon', {
          id: 'hex-1',
          x: 50,
          y: 43,
          scale: 1.5,
          fillColor: '#091511',
          fillOpacity: 0.9,
          strokeColor: '#22FF88',
          strokeWidth: 10,
          glowColor: '#22FF88',
          glowBlur: 22,
        }),
        createShapeLayer('crosshair', {
          id: 'hex-2',
          x: 50,
          y: 43,
          scale: 0.92,
          fillColor: '#A855F7',
          fillOpacity: 0.15,
          strokeColor: '#C084FC',
          strokeWidth: 8,
          glowColor: '#A855F7',
          glowBlur: 16,
          layerOrder: 'front',
        }),
      ],
      brandText: {
        text: 'CIPHER',
        visible: true,
        fontFamily: 'Chakra Petch',
        fontSize: 108,
        fontWeight: 700,
        letterSpacing: 10,
        textCase: 'uppercase',
        fillMode: 'gradient',
        solidColor: '#22FF88',
        gradientStart: '#22FF88',
        gradientEnd: '#FFFFFF',
        strokeColor: '#05070D',
        strokeWidth: 7,
        glowColor: '#22FF88',
        glowBlur: 22,
        shadowColor: 'rgba(0,0,0,0.9)',
        shadowOffsetY: 6,
        shadowBlur: 14,
        x: 50,
        y: 81,
        rotation: 0,
        curveAmount: 0,
      },
      taglineText: {
        text: 'CYBER NETWORK',
        visible: true,
        fontFamily: 'Rajdhani',
        fontSize: 30,
        fontWeight: 700,
        letterSpacing: 14,
        textCase: 'uppercase',
        fillMode: 'solid',
        solidColor: '#C084FC',
        gradientStart: '#C084FC',
        gradientEnd: '#FFFFFF',
        strokeColor: '#05070D',
        strokeWidth: 2,
        glowColor: '#A855F7',
        glowBlur: 10,
        shadowColor: 'rgba(0,0,0,0.85)',
        shadowOffsetY: 3,
        shadowBlur: 6,
        x: 50,
        y: 90,
        rotation: 0,
        curveAmount: 0,
      },
    }),
  },
  {
    id: 'tpl-vec-crown-noir',
    title: 'Crimson Crown Crest',
    logoCategory: 'professional-emblem',
    styleCategory: 'minimal-gaming-emblem',
    description: 'High-contrast crimson and white circular crest with curved arc wordmark and crown icon.',
    document: createDefaultLogoDocument({
      id: 'tpl-vec-crown-noir',
      title: 'Crimson Crown Crest',
      hasVectorOnlyContent: true,
      logoCategory: 'professional-emblem',
      styleCategory: 'minimal-gaming-emblem',
      backgroundStyle: 'obsidian-void',
      backgroundColor: '#090507',
      backgroundAccentColor: '#EF4444',
      backgroundSecondaryColor: '#FFFFFF',
      shapes: [
        createShapeLayer('circle-ring', {
          id: 'cr-1',
          x: 50,
          y: 44,
          scale: 1.55,
          fillColor: '#1C090C',
          fillOpacity: 0.85,
          strokeColor: '#EF4444',
          strokeWidth: 11,
          glowColor: '#EF4444',
          glowBlur: 24,
        }),
        createShapeLayer('crown', {
          id: 'cr-2',
          x: 50,
          y: 43,
          scale: 0.96,
          fillColor: '#FFFFFF',
          fillOpacity: 0.98,
          strokeColor: '#EF4444',
          strokeWidth: 5,
          glowColor: '#EF4444',
          glowBlur: 14,
          layerOrder: 'front',
        }),
      ],
      brandText: {
        text: 'MONARCH',
        visible: true,
        fontFamily: 'Oswald',
        fontSize: 96,
        fontWeight: 700,
        letterSpacing: 12,
        textCase: 'uppercase',
        fillMode: 'gradient',
        solidColor: '#FFFFFF',
        gradientStart: '#FFFFFF',
        gradientEnd: '#FCA5A5',
        strokeColor: '#090507',
        strokeWidth: 7,
        glowColor: '#EF4444',
        glowBlur: 18,
        shadowColor: 'rgba(0,0,0,0.9)',
        shadowOffsetY: 6,
        shadowBlur: 12,
        x: 50,
        y: 80,
        rotation: 0,
        curveAmount: 18,
      },
      taglineText: {
        text: 'CREATOR STUDIO',
        visible: true,
        fontFamily: 'Outfit',
        fontSize: 26,
        fontWeight: 600,
        letterSpacing: 14,
        textCase: 'uppercase',
        fillMode: 'solid',
        solidColor: '#FCA5A5',
        gradientStart: '#FCA5A5',
        gradientEnd: '#FFFFFF',
        strokeColor: '#090507',
        strokeWidth: 2,
        glowColor: '#EF4444',
        glowBlur: 8,
        shadowColor: 'rgba(0,0,0,0.85)',
        shadowOffsetY: 3,
        shadowBlur: 6,
        x: 50,
        y: 90,
        rotation: 0,
        curveAmount: 0,
      },
    }),
  },
  {
    id: 'tpl-vec-ember-diamond',
    title: 'Solar Diamond Avatar',
    logoCategory: 'personal-brand',
    styleCategory: 'minimal-gaming-emblem',
    description: 'Sharp amber-gold diamond frame built for bold personal brands, streamers, and channels.',
    document: createDefaultLogoDocument({
      id: 'tpl-vec-ember-diamond',
      title: 'Solar Diamond Avatar',
      hasVectorOnlyContent: true,
      logoCategory: 'personal-brand',
      styleCategory: 'minimal-gaming-emblem',
      backgroundStyle: 'energy-smoke',
      backgroundColor: '#0A0704',
      backgroundAccentColor: '#F97316',
      backgroundSecondaryColor: '#FACC15',
      shapes: [
        createShapeLayer('diamond', {
          id: 'dm-1',
          x: 50,
          y: 44,
          scale: 1.5,
          fillColor: '#1E1105',
          fillOpacity: 0.9,
          strokeColor: '#F97316',
          strokeWidth: 11,
          glowColor: '#F97316',
          glowBlur: 24,
        }),
        createShapeLayer('star-burst', {
          id: 'dm-2',
          x: 50,
          y: 44,
          scale: 0.78,
          fillColor: '#FACC15',
          fillOpacity: 0.95,
          strokeColor: '#0A0704',
          strokeWidth: 3,
          glowColor: '#FACC15',
          glowBlur: 18,
          layerOrder: 'front',
        }),
      ],
      brandText: {
        text: 'IGNITE',
        visible: true,
        fontFamily: 'Bebas Neue',
        fontSize: 124,
        fontWeight: 700,
        letterSpacing: 14,
        textCase: 'uppercase',
        fillMode: 'gradient',
        solidColor: '#FFFFFF',
        gradientStart: '#FACC15',
        gradientEnd: '#F97316',
        strokeColor: '#0A0704',
        strokeWidth: 7,
        glowColor: '#F97316',
        glowBlur: 22,
        shadowColor: 'rgba(0,0,0,0.9)',
        shadowOffsetY: 8,
        shadowBlur: 16,
        x: 50,
        y: 82,
        rotation: 0,
        curveAmount: 0,
      },
      taglineText: {
        text: 'LIVE STREAMING',
        visible: true,
        fontFamily: 'Rajdhani',
        fontSize: 28,
        fontWeight: 700,
        letterSpacing: 14,
        textCase: 'uppercase',
        fillMode: 'solid',
        solidColor: '#FDE047',
        gradientStart: '#FDE047',
        gradientEnd: '#FFFFFF',
        strokeColor: '#0A0704',
        strokeWidth: 2,
        glowColor: '#F97316',
        glowBlur: 8,
        shadowColor: 'rgba(0,0,0,0.85)',
        shadowOffsetY: 3,
        shadowBlur: 6,
        x: 50,
        y: 91,
        rotation: 0,
        curveAmount: 0,
      },
    }),
  },
];
