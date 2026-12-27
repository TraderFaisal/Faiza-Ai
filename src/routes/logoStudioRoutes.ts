import express, { type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { mascotLogoProjects } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { listActiveProviderKeys } from '../services/gemini/apiKeyManager.ts';
import { resolveUserEntitlement } from '../services/licensing/licenseEngine.ts';
import { getEffectiveStudioAccess } from '../services/licensing/planAccess.ts';
import type { ApiKeyProvider } from '../types/faiza.ts';
import {
  createGeminiBetaClientForKey,
  createGeminiClientForKey,
  runWithGeminiFailover,
} from '../services/gemini/serverClient.ts';
import {
  DEFAULT_REFERENCE_FIDELITY,
  VARIATION_CONCEPT_DIRECTIVES,
  buildReferenceGuidedLogoPrompt,
  createDefaultLogoConfig,
  mapAspectRatioToGemini,
  sanitizeHexColor,
  synthesizeUnifiedReferenceProfile,
} from '../services/logoStudio/logoPromptEngine.ts';
import type {
  LogoAspectRatio,
  LogoCategory,
  LogoConditioningMode,
  LogoFidelityValidation,
  LogoGenerationConfig,
  LogoProviderStatus,
  LogoVariationItem,
  ReferenceMode,
  ReferenceStyleAnalysis,
  UnifiedReferenceProfile,
  VisualStyleCategory,
} from '../types/logoStudio.ts';

type RateLimitFn = (key: string, max: number, windowMs?: number) => boolean;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_LOGO_CATEGORIES: LogoCategory[] = [
  'esports-gaming',
  'anime-mascot',
  'youtube-creator',
  'personal-brand',
  '3d-cartoon-mascot',
  'cinematic-character',
  'masked-character',
  'hacker-cyberpunk',
  'professional-emblem',
  'neon-gaming-avatar',
];
const VALID_STYLE_CATEGORIES: VisualStyleCategory[] = [
  'neon-anime-esports',
  '3d-cartoon-mascot',
  'cinematic-masked-mascot',
  'premium-character-portrait',
  'minimal-gaming-emblem',
];

const REFERENCE_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    characterStyle: { type: 'string' },
    faceAndExpression: { type: 'string' },
    hairStyleAndColor: { type: 'string' },
    outfitAndAccessories: { type: 'string' },
    mascotPositioning: { type: 'string' },
    backgroundComposition: { type: 'string' },
    lightingDirection: { type: 'string' },
    colorPalette: { type: 'array', items: { type: 'string' } },
    typographyStyle: { type: 'string' },
    brandPlacement: { type: 'string' },
    glowEffects: { type: 'string' },
    contrastAndHierarchy: { type: 'string' },
    suggestedStyleCategory: { type: 'string' },
    suggestedLogoCategory: { type: 'string' },
    originalAdaptationNote: { type: 'string' },
    logoStructure: { type: 'string' },
    symbolConstruction: { type: 'string' },
    fontWeightAndProportions: { type: 'string' },
    negativeSpace: { type: 'string' },
    geometricShapes: { type: 'string' },
    lineThickness: { type: 'string' },
    renderingMedium: { type: 'string' },
    decorativeElements: { type: 'string' },
    brandIdentityTraits: { type: 'string' },
    designLanguage: { type: 'string' },
    visualHierarchy: { type: 'string' },
    isMascotReference: { type: 'boolean' },
    confidence: { type: 'number' },
  },
  required: [
    'logoStructure',
    'symbolConstruction',
    'renderingMedium',
    'colorPalette',
    'suggestedStyleCategory',
    'suggestedLogoCategory',
    'isMascotReference',
  ],
};

const FIDELITY_VALIDATION_SCHEMA = {
  type: 'object',
  properties: {
    styleSimilarity: { type: 'number' },
    compositionSimilarity: { type: 'number' },
    typographySimilarity: { type: 'number' },
    colorSimilarity: { type: 'number' },
    symbolStyleSimilarity: { type: 'number' },
    overallConsistency: { type: 'number' },
    issues: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'styleSimilarity',
    'compositionSimilarity',
    'typographySimilarity',
    'colorSimilarity',
    'symbolStyleSimilarity',
    'overallConsistency',
    'issues',
  ],
};

const ANALYSIS_PROMPT = [
  'You are a Principal Brand Identity Director & Graphic Design Forensics Specialist.',
  'Analyze the uploaded logo/visual reference with extreme technical precision so a NEW original logo can faithfully match its visual design language.',
  'IMPORTANT: First determine whether this reference is a MASCOT/CHARACTER illustration (`isMascotReference: true`) OR a NON-MASCOT logo mark such as a monogram, wordmark, geometric emblem, abstract icon, or badge (`isMascotReference: false`). Never invent human/hair/face traits if none exist!',
  'DO NOT copy or name copyrighted characters, real celebrities, or trademarks. Extract ONLY reusable design grammar.',
  'Extract all attributes into a strict JSON object:',
  '- logoStructure: overall layout & structural geometry (e.g. "centered hexagonal monogram", "symmetrical bust crest", "horizontal icon + wordmark")',
  '- symbolConstruction: how the icon/symbol is built (e.g. "interlocking chamfered strokes", "layered cel-shaded character silhouette", "folded ribbon polygon")',
  '- renderingMedium: exact surface finish (e.g. "2D flat vector", "3D brushed metallic embossed", "cel-shaded neon illustration", "minimalist solid silhouette", "glossy beveled emblem")',
  '- lineThickness: stroke weight & edge character (e.g. "uniform bold geometric strokes", "tapered sharp ink outlines", "no outlines, edge-lit planes")',
  '- geometricShapes: dominant underlying primitives (e.g. "equilateral triangles, sharp 45° cuts", "circular concentric rings", "organic curves")',
  '- negativeSpace: how negative space defines forms or breathing room',
  '- decorativeElements: supporting flourishes, rings, sparks, borders, dots, or "none (ultra minimal)"',
  '- typographyStyle: letterform personality & shape (e.g. "condensed geometric sans", "sharp beveled esports display", "high-contrast luxury serif")',
  '- fontWeightAndProportions: stroke weight, width, tracking, caps style',
  '- brandPlacement: where brand text sits relative to symbol',
  '- colorPalette: 3-6 exact dominant HEX codes ordered from primary accent to background/neutral',
  '- backgroundComposition: backdrop type & contrast strategy',
  '- lightingDirection: shading/lighting style (or "flat even illumination" if 2D flat)',
  '- glowEffects: glow/reflection/shadow treatment (or "none")',
  '- contrastAndHierarchy: figure-ground contrast & eye-flow priority',
  '- visualHierarchy: primary/secondary/tertiary focal weighting',
  '- brandIdentityTraits: mood/personality (e.g. "aggressive competitive", "calm institutional luxury", "minimal tech precision")',
  '- designLanguage: 1 concise sentence summarizing the complete visual identity DNA',
  '- characterStyle / faceAndExpression / hairStyleAndColor / outfitAndAccessories / mascotPositioning: describe if mascot; otherwise write "N/A (non-mascot mark)" for face/hair/outfit',
  '- suggestedStyleCategory: one of neon-anime-esports | 3d-cartoon-mascot | cinematic-masked-mascot | premium-character-portrait | minimal-gaming-emblem',
  '- suggestedLogoCategory: one of esports-gaming | anime-mascot | youtube-creator | personal-brand | 3d-cartoon-mascot | cinematic-character | masked-character | hacker-cyberpunk | professional-emblem | neon-gaming-avatar',
  '- originalAdaptationNote: 1 sentence explaining how to build a NEW original logo using this exact visual DNA without copying',
  '- isMascotReference: boolean',
  '- confidence: integer 0-100',
].join('\n');

interface ParsedReferenceInput {
  id: string;
  label: string;
  dataUrl: string;
  isPrimary: boolean;
  parsed: { mimeType: string; base64: string };
}

function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 9_000_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(value);
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  return {
    mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
    base64: match[2].replace(/\s+/g, ''),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function clampScore(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

async function resolveProviderKey(provider: ApiKeyProvider, envName: string): Promise<string | null> {
  const managed = await listActiveProviderKeys(provider).catch(() => []);
  if (managed.length > 0 && managed[0].apiKey?.trim()) {
    return managed[0].apiKey.trim();
  }
  const envVal = process.env[envName]?.trim();
  return envVal || null;
}

function sanitizeLogoCategory(raw: unknown): LogoCategory {
  return typeof raw === 'string' && VALID_LOGO_CATEGORIES.includes(raw as LogoCategory)
    ? (raw as LogoCategory)
    : 'esports-gaming';
}

function sanitizeStyleCategory(raw: unknown): VisualStyleCategory {
  return typeof raw === 'string' && VALID_STYLE_CATEGORIES.includes(raw as VisualStyleCategory)
    ? (raw as VisualStyleCategory)
    : 'neon-anime-esports';
}

function sanitizeReferenceMode(raw: unknown, fidelity: number): ReferenceMode {
  if (raw === 'strict-reference' || raw === 'balanced' || raw === 'creative') return raw;
  if (fidelity >= 70) return 'strict-reference';
  if (fidelity >= 40) return 'balanced';
  return 'creative';
}

function sanitizeGenerationConfig(raw: Record<string, unknown>): LogoGenerationConfig {
  const def = createDefaultLogoConfig();
  const charRaw = raw.character && typeof raw.character === 'object' ? (raw.character as Record<string, unknown>) : {};
  const genderRaw = charRaw.genderPresentation;
  const genderPresentation =
    genderRaw === 'masculine' || genderRaw === 'feminine' || genderRaw === 'masked-anonymous'
      ? genderRaw
      : 'neutral';
  const aspectRaw = raw.aspectRatio;
  const aspectRatio: LogoAspectRatio =
    aspectRaw === '4:5' || aspectRaw === '16:9' || aspectRaw === 'custom' ? aspectRaw : '1:1';
  const rawFidelity = Number(raw.referenceFidelity);
  const referenceFidelity = Number.isFinite(rawFidelity)
    ? Math.max(0, Math.min(100, Math.round(rawFidelity)))
    : DEFAULT_REFERENCE_FIDELITY;
  const rawVarCount = Number(raw.variationCount);
  const variationCount = (
    rawVarCount >= 4 ? 4 : rawVarCount === 3 ? 3 : rawVarCount === 2 ? 2 : 1
  ) as 1 | 2 | 3 | 4;

  return {
    ...def,
    brandName: typeof raw.brandName === 'string' ? raw.brandName.trim().slice(0, 60) : def.brandName,
    tagline: typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 80) : def.tagline,
    initials: typeof raw.initials === 'string' ? raw.initials.trim().slice(0, 8) : '',
    symbolDescription:
      typeof raw.symbolDescription === 'string' ? raw.symbolDescription.trim().slice(0, 200) : '',
    industry: typeof raw.industry === 'string' ? raw.industry.trim().slice(0, 60) : def.industry,
    logoCategory: sanitizeLogoCategory(raw.logoCategory),
    styleCategory: sanitizeStyleCategory(raw.styleCategory),
    paletteId: typeof raw.paletteId === 'string' ? raw.paletteId.slice(0, 40) : def.paletteId,
    primaryColor: sanitizeHexColor(raw.primaryColor as string | undefined, def.primaryColor),
    secondaryColor: sanitizeHexColor(raw.secondaryColor as string | undefined, def.secondaryColor),
    glowColor: sanitizeHexColor(raw.glowColor as string | undefined, def.glowColor),
    backgroundStyle:
      typeof raw.backgroundStyle === 'string'
        ? (raw.backgroundStyle as LogoGenerationConfig['backgroundStyle'])
        : def.backgroundStyle,
    backgroundColor: sanitizeHexColor(raw.backgroundColor as string | undefined, def.backgroundColor),
    effects: Array.isArray(raw.effects)
      ? raw.effects.filter((x): x is LogoGenerationConfig['effects'][number] => typeof x === 'string').slice(0, 6)
      : def.effects,
    character: {
      archetype: typeof charRaw.archetype === 'string' ? charRaw.archetype.trim().slice(0, 80) : def.character.archetype,
      genderPresentation,
      expression: typeof charRaw.expression === 'string' ? charRaw.expression.trim().slice(0, 80) : def.character.expression,
      hairStyle: typeof charRaw.hairStyle === 'string' ? charRaw.hairStyle.trim().slice(0, 80) : def.character.hairStyle,
      hairColor: typeof charRaw.hairColor === 'string' ? charRaw.hairColor.trim().slice(0, 40) : def.character.hairColor,
      outfit: typeof charRaw.outfit === 'string' ? charRaw.outfit.trim().slice(0, 90) : def.character.outfit,
      accessories:
        typeof charRaw.accessories === 'string' ? charRaw.accessories.trim().slice(0, 90) : def.character.accessories,
      pose: typeof charRaw.pose === 'string' ? charRaw.pose.trim().slice(0, 80) : def.character.pose,
      maskOrVisor:
        typeof charRaw.maskOrVisor === 'string' ? charRaw.maskOrVisor.trim().slice(0, 90) : def.character.maskOrVisor,
    },
    customPromptNotes: typeof raw.customPromptNotes === 'string' ? raw.customPromptNotes.trim().slice(0, 380) : '',
    aspectRatio,
    preferTransparent: Boolean(raw.preferTransparent),
    qualityTier: raw.qualityTier === 'high' ? 'high' : 'standard',
    strictNoTextInArt: raw.strictNoTextInArt !== false,
    useHybridTextPipeline: raw.useHybridTextPipeline !== false,
    referenceFidelity,
    referenceMode: sanitizeReferenceMode(raw.referenceMode, referenceFidelity),
    variationCount,
  };
}

function sanitizeReferenceAnalysis(raw: unknown): ReferenceStyleAnalysis | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const str = (key: string, max = 240) => (typeof o[key] === 'string' ? (o[key] as string).trim().slice(0, max) : '');
  const palette = Array.isArray(o.colorPalette)
    ? o.colorPalette.filter((c): c is string => typeof c === 'string').slice(0, 6)
    : [];
  return {
    characterStyle: str('characterStyle') || str('renderingMedium'),
    faceAndExpression: str('faceAndExpression'),
    hairStyleAndColor: str('hairStyleAndColor'),
    outfitAndAccessories: str('outfitAndAccessories'),
    mascotPositioning: str('mascotPositioning') || str('logoStructure'),
    backgroundComposition: str('backgroundComposition'),
    lightingDirection: str('lightingDirection'),
    colorPalette: palette,
    typographyStyle: str('typographyStyle'),
    brandPlacement: str('brandPlacement'),
    glowEffects: str('glowEffects'),
    contrastAndHierarchy: str('contrastAndHierarchy') || str('visualHierarchy'),
    suggestedStyleCategory: sanitizeStyleCategory(o.suggestedStyleCategory),
    suggestedLogoCategory: sanitizeLogoCategory(o.suggestedLogoCategory),
    originalAdaptationNote: str('originalAdaptationNote', 280),
    logoStructure: str('logoStructure') || str('mascotPositioning'),
    symbolConstruction: str('symbolConstruction') || str('characterStyle'),
    fontWeightAndProportions: str('fontWeightAndProportions'),
    negativeSpace: str('negativeSpace'),
    geometricShapes: str('geometricShapes'),
    lineThickness: str('lineThickness'),
    renderingMedium: str('renderingMedium') || str('characterStyle'),
    decorativeElements: str('decorativeElements'),
    brandIdentityTraits: str('brandIdentityTraits'),
    designLanguage: str('designLanguage', 300),
    visualHierarchy: str('visualHierarchy') || str('contrastAndHierarchy'),
    isMascotReference: typeof o.isMascotReference === 'boolean' ? o.isMascotReference : undefined,
    confidence: typeof o.confidence === 'number' ? clampScore(o.confidence, 80) : undefined,
  };
}

function sanitizeUnifiedProfile(raw: unknown): UnifiedReferenceProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const merged = sanitizeReferenceAnalysis(o.merged);
  if (!merged) return null;
  const individualRaw = Array.isArray(o.individualAnalyses) ? o.individualAnalyses : [];
  const individualAnalyses = individualRaw
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const analysis = sanitizeReferenceAnalysis(e.analysis);
      if (!analysis) return null;
      return {
        id: typeof e.id === 'string' ? e.id.slice(0, 60) : `ref-${idx + 1}`,
        label: typeof e.label === 'string' ? e.label.slice(0, 60) : `Reference ${idx + 1}`,
        isPrimary: Boolean(e.isPrimary),
        analysis,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (individualAnalyses.length > 0) {
    const primaryId = typeof o.primaryRefId === 'string' ? o.primaryRefId : individualAnalyses[0].id;
    return synthesizeUnifiedReferenceProfile(individualAnalyses, primaryId);
  }

  return synthesizeUnifiedReferenceProfile(
    [{ id: 'primary', label: 'Primary Reference', isPrimary: true, analysis: merged }],
    'primary'
  );
}

function parseReferenceImages(body: Record<string, unknown>): ParsedReferenceInput[] {
  const rawList = Array.isArray(body.referenceImages)
    ? body.referenceImages
    : Array.isArray(body.references)
      ? body.references
      : typeof body.imageDataUrl === 'string'
        ? [{ id: 'ref-1', label: 'Reference 1', dataUrl: body.imageDataUrl, isPrimary: true }]
        : [];

  const valid: ParsedReferenceInput[] = [];
  for (let i = 0; i < Math.min(rawList.length, 4); i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = typeof obj.dataUrl === 'string' ? obj.dataUrl : '';
    if (!isValidImageDataUrl(url) || url.length > 7_500_000) continue;
    const parsed = parseDataUrl(url);
    if (!parsed) continue;
    valid.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 60) : `ref-${i + 1}`,
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim().slice(0, 60) : `Ref ${i + 1}`,
      dataUrl: url,
      isPrimary: Boolean(obj.isPrimary),
      parsed,
    });
  }

  if (valid.length === 0) return [];
  // Sort so primary reference is ALWAYS index 0 for multimodal model conditioning
  const primaryIdx = valid.findIndex((v) => v.isPrimary);
  if (primaryIdx > 0) {
    const [primary] = valid.splice(primaryIdx, 1);
    valid.unshift(primary);
  }
  valid.forEach((v, idx) => {
    v.isPrimary = idx === 0;
  });
  return valid;
}

function formatImageErrorReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API key|PERMISSION_DENIED|403|401|not configured/i.test(msg)) return 'Missing or unauthorized API key';
  if (/paid|billing|RESOURCE_EXHAUSTED|429|quota/i.test(msg)) return 'Quota exceeded or paid image key required';
  if (/NOT_FOUND|404|unsupported|unknown model/i.test(msg)) return 'Model unavailable on this endpoint';
  if (/timeout|aborted/i.test(msg)) return 'Provider request timed out';
  return msg.slice(0, 140);
}

async function analyzeSingleReferenceWithGemini(
  userId: number,
  ref: ParsedReferenceInput
): Promise<{ analysis: ReferenceStyleAnalysis; model: string }> {
  const result = await runWithGeminiFailover(
    userId,
    async ({ ai }) => {
      const models = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-helium'];
      let lastErr: unknown = null;
      for (const model of models) {
        try {
          const interaction = await ai.interactions.create({
            model,
            input: [
              { type: 'image', data: ref.parsed.base64, mime_type: ref.parsed.mimeType },
              { type: 'text', text: ANALYSIS_PROMPT },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: REFERENCE_ANALYSIS_SCHEMA,
            } as never,
            store: false,
          });
          const text = interaction.output_text || '';
          const parsed = extractJsonObject(text);
          if (parsed) return { parsed, model };
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error('Gemini reference analysis failed.');
    },
    { endpoint: 'logo_studio_analyze' }
  );

  const analysis = sanitizeReferenceAnalysis(result.parsed);
  if (!analysis) {
    throw new Error('Could not parse style analysis JSON from AI provider.');
  }
  return { analysis, model: result.model };
}

async function validateGeneratedLogoFidelity(
  geminiKey: string,
  primaryRef: ParsedReferenceInput,
  generatedDataUrl: string,
  unifiedProfile: UnifiedReferenceProfile | null,
  attempt: number,
  threshold: number
): Promise<LogoFidelityValidation | null> {
  const genParsed = parseDataUrl(generatedDataUrl);
  if (!genParsed) return null;

  const client = createGeminiClientForKey(geminiKey);
  const models = ['gemini-3.5-flash-lite', 'gemini-helium'];
  const prompt = [
    'You are a strict Brand Identity QA Judge.',
    'Compare IMAGE 1 (the user PRIMARY style reference) with IMAGE 2 (the newly generated original logo).',
    'Score how faithfully IMAGE 2 follows IMAGE 1\'s visual design language — NOT whether it is a duplicate copy (originality is good, style drift into generic unrelated art is bad!).',
    'Penalize heavily if IMAGE 1 is a clean minimal/geometric/monogram/metallic logo and IMAGE 2 turned into an unrelated cartoon/mascot, OR if line thickness, rendering medium (2D/3D/flat/metallic), palette mood, or mockup clutter violate the reference.',
    unifiedProfile?.merged?.designLanguage ? `Reference DNA summary: ${unifiedProfile.merged.designLanguage}` : '',
    'Return strict JSON with integer scores 0-100 for: styleSimilarity, compositionSimilarity, typographySimilarity, colorSimilarity, symbolStyleSimilarity, overallConsistency, and issues (array of up to 4 concise fix instructions).',
  ]
    .filter(Boolean)
    .join('\n');

  for (const model of models) {
    try {
      const interaction = await client.interactions.create({
        model,
        input: [
          { type: 'text', text: 'IMAGE 1 — PRIMARY STYLE REFERENCE:' },
          { type: 'image', data: primaryRef.parsed.base64, mime_type: primaryRef.parsed.mimeType },
          { type: 'text', text: 'IMAGE 2 — GENERATED ORIGINAL LOGO:' },
          { type: 'image', data: genParsed.base64, mime_type: genParsed.mimeType },
          { type: 'text', text: prompt },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: FIDELITY_VALIDATION_SCHEMA,
        } as never,
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || '');
      if (!parsed) continue;
      const overallConsistency = clampScore(parsed.overallConsistency, 0);
      const issues = Array.isArray(parsed.issues)
        ? parsed.issues.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
        : [];
      return {
        styleSimilarity: clampScore(parsed.styleSimilarity, overallConsistency),
        compositionSimilarity: clampScore(parsed.compositionSimilarity, overallConsistency),
        typographySimilarity: clampScore(parsed.typographySimilarity, overallConsistency),
        colorSimilarity: clampScore(parsed.colorSimilarity, overallConsistency),
        symbolStyleSimilarity: clampScore(parsed.symbolStyleSimilarity, overallConsistency),
        overallConsistency,
        passed: overallConsistency >= threshold,
        issues,
        attempt,
        validatedBy: model,
      };
    } catch {
      // Try next lightweight validator model
    }
  }
  return null;
}

interface SingleCandidateOutput {
  imageDataUrl: string;
  mimeType: string;
  provider: string;
  model: string;
  transparentBackground: boolean;
  referenceConditioningUsed: boolean;
  conditioningMode: LogoConditioningMode;
}

async function runImageGenerationProviders(params: {
  promptUsed: string;
  geminiAspect: '1:1' | '4:5' | '16:9';
  config: LogoGenerationConfig;
  orderedRefs: ParsedReferenceInput[];
  geminiKey: string | null;
  openaiKey: string | null;
  openrouterKey: string | null;
  togetherKey: string | null;
  attempts: Array<{ provider: string; model: string; status: 'success' | 'failed'; reason?: string }>;
}): Promise<SingleCandidateOutput | null> {
  const { promptUsed, geminiAspect, config, orderedRefs, geminiKey, openaiKey, openrouterKey, togetherKey, attempts } =
    params;
  const hasRefs = orderedRefs.length > 0;

  // 1. Google Gemini Image Generation with REAL Multimodal Reference Image Conditioning
  if (geminiKey) {
    const geminiModels =
      config.qualityTier === 'high' || config.preferTransparent
        ? ['gemini-nano-banana-3', 'gemini-3.1-flash-lite-image']
        : ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-3'];

    const geminiInput: string | Array<Record<string, unknown>> = hasRefs
      ? [
          ...orderedRefs.flatMap((ref, idx) => [
            {
              type: 'text',
              text:
                idx === 0
                  ? `PRIMARY STYLE REFERENCE (${ref.label}): Closely follow this visual design language, symbol construction style, rendering medium, line thickness, proportions, and palette relationship. Generate a NEW original logo — do NOT copy verbatim.`
                  : `SECONDARY STYLE REFERENCE ${idx} (${ref.label}): Reference only for complementary finish, color harmony, and detail consistency.`,
            },
            {
              type: 'image',
              data: ref.parsed.base64,
              mime_type: ref.parsed.mimeType,
            },
          ]),
          { type: 'text', text: promptUsed },
        ]
      : promptUsed;

    for (const model of geminiModels) {
      try {
        const useBeta = model === 'gemini-nano-banana-3' && config.preferTransparent;
        const client = useBeta ? createGeminiBetaClientForKey(geminiKey) : createGeminiClientForKey(geminiKey);
        const responseFormat: Record<string, unknown> = {
          type: 'image',
          aspect_ratio: geminiAspect,
        };
        if (model === 'gemini-nano-banana-3') {
          responseFormat.image_size = config.qualityTier === 'high' ? '2K' : '1K';
          if (config.preferTransparent) {
            responseFormat.background = 'transparent';
          }
        }

        const interaction = await client.interactions.create({
          model,
          input: geminiInput as never,
          response_format: responseFormat as never,
          store: false,
        });

        const img = interaction.output_image;
        if (img?.data) {
          const mimeType = img.mime_type || 'image/png';
          attempts.push({ provider: 'gemini', model, status: 'success' });
          return {
            imageDataUrl: `data:${mimeType};base64,${img.data}`,
            mimeType,
            provider: 'gemini',
            model,
            transparentBackground: Boolean(config.preferTransparent && useBeta),
            referenceConditioningUsed: hasRefs,
            conditioningMode: hasRefs ? 'multimodal-image' : 'none',
          };
        }
        attempts.push({ provider: 'gemini', model, status: 'failed', reason: 'Empty image payload returned' });
      } catch (err) {
        attempts.push({ provider: 'gemini', model, status: 'failed', reason: formatImageErrorReason(err) });
      }
    }
  }

  // 2. OpenRouter Image Failover (SUPPORTS multimodal image_url content blocks!)
  if (openrouterKey) {
    const model = 'google/gemini-2.5-flash-image-preview';
    try {
      const content = hasRefs
        ? [
            ...orderedRefs.flatMap((ref, idx) => [
              {
                type: 'text',
                text:
                  idx === 0
                    ? `PRIMARY STYLE REFERENCE (${ref.label}): Match this visual design language closely in a NEW original logo.`
                    : `SECONDARY STYLE REFERENCE ${idx} (${ref.label}): Complementary style & palette cues.`,
              },
              {
                type: 'image_url',
                image_url: { url: ref.dataUrl },
              },
            ]),
            { type: 'text', text: promptUsed },
          ]
        : promptUsed;

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openrouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'https://faiza-ai.local',
          'X-Title': 'FAIZA Logo Studio',
        },
        body: JSON.stringify({
          model,
          modalities: ['image', 'text'],
          messages: [{ role: 'user', content }],
        }),
        signal: AbortSignal.timeout(65_000),
      });
      if (!response.ok) {
        const txt = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${txt.slice(0, 120)}`);
      }
      const json = (await response.json()) as {
        choices?: Array<{
          message?: {
            images?: Array<{ image_url?: { url?: string } }>;
          };
        }>;
      };
      const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      if (url && isValidImageDataUrl(url)) {
        const mimeType = parseDataUrl(url)?.mimeType || 'image/png';
        attempts.push({ provider: 'openrouter', model, status: 'success' });
        return {
          imageDataUrl: url,
          mimeType,
          provider: 'openrouter',
          model,
          transparentBackground: false,
          referenceConditioningUsed: hasRefs,
          conditioningMode: hasRefs ? 'multimodal-image' : 'none',
        };
      }
      attempts.push({ provider: 'openrouter', model, status: 'failed', reason: 'No inline image returned' });
    } catch (err) {
      attempts.push({ provider: 'openrouter', model, status: 'failed', reason: formatImageErrorReason(err) });
    }
  }

  // 3. OpenAI Images Failover (text-profile-only when refs are present — reported honestly!)
  if (openaiKey) {
    const openaiSize = geminiAspect === '16:9' ? '1536x1024' : geminiAspect === '4:5' ? '1024x1536' : '1024x1024';
    const openaiModels = ['gpt-image-1', 'dall-e-3'];
    for (const model of openaiModels) {
      try {
        const response = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openaiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            prompt: promptUsed.slice(0, 3800),
            size:
              model === 'dall-e-3'
                ? geminiAspect === '16:9'
                  ? '1792x1024'
                  : geminiAspect === '4:5'
                    ? '1024x1792'
                    : '1024x1024'
                : openaiSize,
            response_format: model === 'dall-e-3' ? 'b64_json' : undefined,
            ...(model === 'gpt-image-1' && config.preferTransparent ? { background: 'transparent' } : {}),
          }),
          signal: AbortSignal.timeout(65_000),
        });
        if (!response.ok) {
          const txt = await response.text().catch(() => '');
          throw new Error(`HTTP ${response.status}: ${txt.slice(0, 120)}`);
        }
        const json = (await response.json()) as { data?: Array<{ b64_json?: string }> };
        const b64 = json.data?.[0]?.b64_json;
        if (b64) {
          attempts.push({ provider: 'openai', model, status: 'success' });
          return {
            imageDataUrl: `data:image/png;base64,${b64}`,
            mimeType: 'image/png',
            provider: 'openai',
            model,
            transparentBackground: Boolean(model === 'gpt-image-1' && config.preferTransparent),
            referenceConditioningUsed: false,
            conditioningMode: hasRefs ? 'text-profile-only' : 'none',
          };
        }
        attempts.push({ provider: 'openai', model, status: 'failed', reason: 'Empty image response' });
      } catch (err) {
        attempts.push({ provider: 'openai', model, status: 'failed', reason: formatImageErrorReason(err) });
      }
    }
  }

  // 4. Together AI (FLUX) Failover (text-profile-only when refs are present — reported honestly!)
  if (togetherKey) {
    const model = 'black-forest-labs/FLUX.1-schnell';
    try {
      const w = geminiAspect === '16:9' ? 1280 : geminiAspect === '4:5' ? 896 : 1024;
      const h = geminiAspect === '16:9' ? 720 : geminiAspect === '4:5' ? 1120 : 1024;
      const response = await fetch('https://api.together.xyz/v1/images/generations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${togetherKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          prompt: promptUsed.slice(0, 2000),
          width: w,
          height: h,
          steps: 4,
          response_format: 'b64_json',
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) {
        const txt = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${txt.slice(0, 120)}`);
      }
      const json = (await response.json()) as { data?: Array<{ b64_json?: string }> };
      const b64 = json.data?.[0]?.b64_json;
      if (b64) {
        attempts.push({ provider: 'together', model, status: 'success' });
        return {
          imageDataUrl: `data:image/png;base64,${b64}`,
          mimeType: 'image/png',
          provider: 'together',
          model,
          transparentBackground: false,
          referenceConditioningUsed: false,
          conditioningMode: hasRefs ? 'text-profile-only' : 'none',
        };
      }
      attempts.push({ provider: 'together', model, status: 'failed', reason: 'Empty image payload' });
    } catch (err) {
      attempts.push({ provider: 'together', model, status: 'failed', reason: formatImageErrorReason(err) });
    }
  }

  return null;
}

export function createLogoStudioRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  // ---------------- Provider Status (No Secrets Exposed) ----------------
  router.get('/logo-studio/providers', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const [geminiKey, openaiKey, openrouterKey, togetherKey] = await Promise.all([
        resolveProviderKey('GEMINI', 'GEMINI_API_KEY'),
        resolveProviderKey('OPENAI', 'OPENAI_API_KEY'),
        resolveProviderKey('OPENROUTER', 'OPENROUTER_API_KEY'),
        resolveProviderKey('TOGETHER', 'TOGETHER_API_KEY'),
      ]);

      const providers: LogoProviderStatus[] = [
        {
          id: 'gemini',
          label: 'Google Gemini Image',
          configured: Boolean(geminiKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: true,
          note: geminiKey
            ? 'Primary multimodal image gen (reference images attached directly) + vision style analysis & fidelity QA.'
            : 'Configure GEMINI_API_KEY in server secrets or Admin API Keys.',
        },
        {
          id: 'openrouter',
          label: 'OpenRouter Image',
          configured: Boolean(openrouterKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: true,
          note: openrouterKey ? 'Multimodal failover image routing via OpenRouter.' : 'Optional failover provider.',
        },
        {
          id: 'openai',
          label: 'OpenAI Images',
          configured: Boolean(openaiKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: false,
          note: openaiKey ? 'Text-profile failover image generation via gpt-image-1 / dall-e-3.' : 'Optional failover provider.',
        },
        {
          id: 'together',
          label: 'Together AI (FLUX)',
          configured: Boolean(togetherKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: false,
          note: togetherKey ? 'Text-profile failover image generation via FLUX.1.' : 'Optional failover provider.',
        },
      ];

      res.json({
        providers,
        hasAnyImageProvider: providers.some((p) => p.configured && p.supportsImageGen),
        hasVisionAnalyzer: providers.some((p) => p.configured && p.supportsReferenceAnalysis),
      });
    } catch {
      res.status(500).json({ error: 'Unable to check Logo Studio providers.' });
    }
  });

  // ---------------- Multi-Reference Style Intelligence Engine ----------------
  router.post('/logo-studio/analyze-reference', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`logo_analyze:${userId}`, 14, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait a moment before analyzing more images.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const refs = parseReferenceImages(body);
    if (refs.length === 0) {
      return res.status(400).json({ error: 'Please upload 1 to 4 valid PNG, JPG, or WebP reference images (under ~5MB each).' });
    }

    try {
      const individualResults: Array<{
        id: string;
        label: string;
        isPrimary: boolean;
        analysis: ReferenceStyleAnalysis;
      }> = [];
      let modelUsed = 'gemini-3.5-flash-lite';

      for (const ref of refs) {
        const single = await analyzeSingleReferenceWithGemini(userId, ref);
        modelUsed = single.model;
        individualResults.push({
          id: ref.id,
          label: ref.label,
          isPrimary: ref.isPrimary,
          analysis: single.analysis,
        });
      }

      const unifiedProfile = synthesizeUnifiedReferenceProfile(individualResults, refs[0].id);
      if (!unifiedProfile) {
        return res.status(502).json({ error: 'Could not synthesize reference design profile.' });
      }

      res.json({
        analysis: unifiedProfile.merged,
        unifiedProfile,
        individualAnalyses: individualResults,
        provider: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      res.status(503).json({
        error: `Reference style analysis unavailable: ${formatImageErrorReason(err)}.`,
      });
    }
  });

  // ---------------- Reference-Accurate AI Logo Generation Pipeline ----------------
  router.post('/logo-studio/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`logo_gen:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Generation limit reached. Please wait a minute before generating again.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const config = sanitizeGenerationConfig(body);
    const orderedRefs = parseReferenceImages(body);

    const isAdmin = Boolean(req.adminRole);
    const entitlement = await resolveUserEntitlement({
      userId,
      verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      ipAddress: req.clientIp,
    });
    const studioAccess = getEffectiveStudioAccess(entitlement, isAdmin);

    if (!isAdmin) {
      if (!studioAccess.logoMultiReference && orderedRefs.length > 1) {
        return res.status(403).json({
          error: 'Multi-reference Logo AI requires a 7-Day Plan or higher. Upgrade to attach multiple references or keep 1 primary reference.',
        });
      }
      if (!studioAccess.hdExport && config.qualityTier === 'high') {
        config.qualityTier = 'standard';
      }
    }

    const variationCount = Math.min(config.variationCount || 1, studioAccess.logoVariationsMax);
    const requestedMaxRetries = Number.isFinite(Number(body.maxRetries))
      ? Math.max(0, Math.min(2, Math.round(Number(body.maxRetries))))
      : 1;
    const maxRetries = orderedRefs.length === 0 ? 0 : variationCount >= 3 ? 0 : requestedMaxRetries;

    const fidelity = config.referenceFidelity ?? DEFAULT_REFERENCE_FIDELITY;
    const fidelityThreshold = fidelity >= 80 ? 68 : fidelity >= 60 ? 58 : 48;

    const geminiAspect = mapAspectRatioToGemini(
      config.aspectRatio,
      Number(body.customWidth) || 1024,
      Number(body.customHeight) || 1024
    );

    const [geminiKey, openaiKey, openrouterKey, togetherKey] = await Promise.all([
      resolveProviderKey('GEMINI', 'GEMINI_API_KEY'),
      resolveProviderKey('OPENAI', 'OPENAI_API_KEY'),
      resolveProviderKey('OPENROUTER', 'OPENROUTER_API_KEY'),
      resolveProviderKey('TOGETHER', 'TOGETHER_API_KEY'),
    ]);

    // Step 1: Ensure Unified Reference Design Profile exists BEFORE generation
    let unifiedProfile = sanitizeUnifiedProfile(body.unifiedProfile);
    if (!unifiedProfile && body.referenceAnalysis) {
      const legacyAnalysis = sanitizeReferenceAnalysis(body.referenceAnalysis);
      if (legacyAnalysis) {
        unifiedProfile = synthesizeUnifiedReferenceProfile(
          [
            {
              id: orderedRefs[0]?.id || 'primary',
              label: orderedRefs[0]?.label || 'Primary Reference',
              isPrimary: true,
              analysis: legacyAnalysis,
            },
          ],
          orderedRefs[0]?.id || 'primary'
        );
      }
    }

    // If actual reference images were uploaded without a pre-computed profile, analyze them FIRST!
    if (orderedRefs.length > 0 && geminiKey && (!unifiedProfile || unifiedProfile.referenceCount < orderedRefs.length)) {
      try {
        const analyzed: Array<{ id: string; label: string; isPrimary: boolean; analysis: ReferenceStyleAnalysis }> = [];
        for (const ref of orderedRefs) {
          const single = await analyzeSingleReferenceWithGemini(userId, ref);
          analyzed.push({
            id: ref.id,
            label: ref.label,
            isPrimary: ref.isPrimary,
            analysis: single.analysis,
          });
        }
        unifiedProfile = synthesizeUnifiedReferenceProfile(analyzed, orderedRefs[0].id);
      } catch {
        // Proceed with inline multimodal reference image conditioning even if JSON analyzer failed
      }
    }

    const attempts: Array<{ provider: string; model: string; status: 'success' | 'failed'; reason?: string }> = [];
    const variations: LogoVariationItem[] = [];
    const overrideColorWithUser = Boolean(config.paletteId === 'custom' && body.overrideColorWithUser !== false);

    // Step 2: Generate 1..4 genuinely distinct concepts following strict reference priority
    for (let vIdx = 0; vIdx < variationCount; vIdx++) {
      const conceptMeta = VARIATION_CONCEPT_DIRECTIVES[vIdx % VARIATION_CONCEPT_DIRECTIVES.length];
      let bestCandidate: LogoVariationItem | null = null;
      let retryIssues: string[] = [];
      let totalTriesForConcept = 0;
      const conceptRetryBudget = vIdx === 0 ? maxRetries : 0;

      for (let attempt = 1; attempt <= 1 + conceptRetryBudget; attempt++) {
        totalTriesForConcept = attempt;
        const hasInline = Boolean(geminiKey || openrouterKey) && orderedRefs.length > 0;
        const promptUsed = buildReferenceGuidedLogoPrompt(config, unifiedProfile, {
          variationIndex: vIdx,
          retryBoost: attempt > 1,
          validationIssues: retryIssues,
          hasInlineReferenceImages: hasInline,
          overrideColorWithUser,
        });

        const generated = await runImageGenerationProviders({
          promptUsed,
          geminiAspect,
          config,
          orderedRefs,
          geminiKey,
          openaiKey,
          openrouterKey,
          togetherKey,
          attempts,
        });

        if (!generated) break;

        // Step 3: Real multimodal Reference Fidelity Validation
        let validation: LogoFidelityValidation | null = null;
        if (orderedRefs.length > 0 && geminiKey) {
          validation = await validateGeneratedLogoFidelity(
            geminiKey,
            orderedRefs[0],
            generated.imageDataUrl,
            unifiedProfile,
            attempt,
            fidelityThreshold
          );
        }

        const candidateItem: LogoVariationItem = {
          id: `var-${vIdx + 1}-${Date.now().toString(36)}`,
          imageDataUrl: generated.imageDataUrl,
          mimeType: generated.mimeType,
          conceptNote: conceptMeta.label,
          provider: generated.provider,
          model: generated.model,
          promptUsed,
          transparentBackground: generated.transparentBackground,
          referenceConditioningUsed: generated.referenceConditioningUsed,
          conditioningMode: generated.conditioningMode,
          fidelityValidation: validation,
          attemptsCount: totalTriesForConcept,
        };

        if (
          !bestCandidate ||
          (validation?.overallConsistency ?? -1) >= (bestCandidate.fidelityValidation?.overallConsistency ?? -1)
        ) {
          bestCandidate = candidateItem;
        } else {
          const prevBest: LogoVariationItem = bestCandidate;
          bestCandidate = { ...prevBest, attemptsCount: totalTriesForConcept };
        }

        if (!validation || validation.passed || attempt > conceptRetryBudget) {
          break;
        }
        retryIssues = validation.issues;
      }

      if (bestCandidate) {
        variations.push(bestCandidate);
      }
    }

    if (variations.length === 0) {
      const fallbackPrompt = buildReferenceGuidedLogoPrompt(config, unifiedProfile, {
        variationIndex: 0,
        hasInlineReferenceImages: orderedRefs.length > 0,
      });
      const reasonText =
        attempts.length === 0
          ? 'No image generation API provider is configured. Add GEMINI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY, or TOGETHER_API_KEY in server secrets or Admin API Keys.'
          : 'All configured image generation providers failed. See attempt details below.';

      return res.status(503).json({
        error: reasonText,
        attempts,
        promptUsed: fallbackPrompt,
      });
    }

    // Choose highest-fidelity variation as primary response
    const primaryVariation = [...variations].sort(
      (a, b) => (b.fidelityValidation?.overallConsistency ?? -1) - (a.fidelityValidation?.overallConsistency ?? -1)
    )[0];

    return res.json({
      imageDataUrl: primaryVariation.imageDataUrl,
      mimeType: primaryVariation.mimeType,
      provider: primaryVariation.provider,
      model: primaryVariation.model,
      promptUsed: primaryVariation.promptUsed,
      transparentBackground: primaryVariation.transparentBackground,
      referenceConditioningUsed: primaryVariation.referenceConditioningUsed,
      conditioningMode: primaryVariation.conditioningMode,
      referenceCountUsed: orderedRefs.length,
      attemptsCount: primaryVariation.attemptsCount,
      conceptNote: primaryVariation.conceptNote,
      fidelityValidation: primaryVariation.fidelityValidation || null,
      unifiedProfile,
      variations,
      attempts,
    });
  });

  // ---------------- Gallery / Saved Logo Projects CRUD ----------------
  router.get('/logo-studio/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(mascotLogoProjects)
        .where(eq(mascotLogoProjects.userId, req.dbUser!.id))
        .orderBy(desc(mascotLogoProjects.updatedAt))
        .limit(60);
      res.json({ projects: rows });
    } catch {
      res.status(500).json({ error: 'Failed to load saved mascot logos.' });
    }
  });

  router.post('/logo-studio/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`logo_save:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many save requests. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      if (!body.documentJson || typeof body.documentJson !== 'object') {
        return res.status(400).json({ error: 'documentJson is required.' });
      }
      const title =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 120)
          : 'Untitled Mascot Logo';
      const sourceType =
        body.sourceType === 'template' || body.sourceType === 'user-created' ? body.sourceType : 'generated';
      const thumbnail = isValidImageDataUrl(body.thumbnailDataUrl) ? body.thumbnailDataUrl : null;

      const [created] = await db
        .insert(mascotLogoProjects)
        .values({
          userId,
          title,
          logoCategory: sanitizeLogoCategory(body.logoCategory),
          styleCategory: sanitizeStyleCategory(body.styleCategory),
          sourceType,
          isFavorite: Boolean(body.isFavorite),
          thumbnailDataUrl: thumbnail,
          providerUsed: typeof body.providerUsed === 'string' ? body.providerUsed.slice(0, 40) : null,
          modelUsed: typeof body.modelUsed === 'string' ? body.modelUsed.slice(0, 80) : null,
          documentJson: body.documentJson as Record<string, unknown>,
          configJson:
            body.configJson && typeof body.configJson === 'object'
              ? (body.configJson as Record<string, unknown>)
              : null,
        })
        .returning();

      res.status(201).json({ project: created });
    } catch {
      res.status(500).json({ error: 'Failed to save logo project.' });
    }
  });

  router.put('/logo-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid logo project id.' });
      const userId = req.dbUser!.id;
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
      if (body.logoCategory !== undefined) patch.logoCategory = sanitizeLogoCategory(body.logoCategory);
      if (body.styleCategory !== undefined) patch.styleCategory = sanitizeStyleCategory(body.styleCategory);
      if (typeof body.isFavorite === 'boolean') patch.isFavorite = body.isFavorite;
      if (isValidImageDataUrl(body.thumbnailDataUrl)) patch.thumbnailDataUrl = body.thumbnailDataUrl;
      if (body.documentJson && typeof body.documentJson === 'object') patch.documentJson = body.documentJson;
      if (body.configJson && typeof body.configJson === 'object') patch.configJson = body.configJson;

      const [updated] = await db
        .update(mascotLogoProjects)
        .set(patch)
        .where(and(eq(mascotLogoProjects.id, id), eq(mascotLogoProjects.userId, userId)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Logo project not found.' });
      res.json({ project: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update logo project.' });
    }
  });

  router.patch('/logo-studio/projects/:id/favorite', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid logo project id.' });
      const [updated] = await db
        .update(mascotLogoProjects)
        .set({ isFavorite: Boolean(req.body?.isFavorite), updatedAt: new Date() })
        .where(and(eq(mascotLogoProjects.id, id), eq(mascotLogoProjects.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Logo project not found.' });
      res.json({ project: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update favorite status.' });
    }
  });

  router.delete('/logo-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid logo project id.' });
      const deleted = await db
        .delete(mascotLogoProjects)
        .where(and(eq(mascotLogoProjects.id, id), eq(mascotLogoProjects.userId, req.dbUser!.id)))
        .returning({ id: mascotLogoProjects.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Logo project not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete logo project.' });
    }
  });

  return router;
}
