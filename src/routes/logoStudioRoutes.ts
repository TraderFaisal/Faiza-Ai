import express, { type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { mascotLogoProjects } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { listActiveProviderKeys } from '../services/gemini/apiKeyManager.ts';
import type { ApiKeyProvider } from '../types/faiza.ts';
import {
  createGeminiBetaClientForKey,
  createGeminiClientForKey,
  runWithGeminiFailover,
} from '../services/gemini/serverClient.ts';
import {
  buildMascotLogoPrompt,
  createDefaultLogoConfig,
  mapAspectRatioToGemini,
  sanitizeHexColor,
} from '../services/logoStudio/logoPromptEngine.ts';
import type {
  LogoAspectRatio,
  LogoCategory,
  LogoGenerationConfig,
  LogoProviderStatus,
  ReferenceStyleAnalysis,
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

  return {
    ...def,
    brandName: typeof raw.brandName === 'string' ? raw.brandName.trim().slice(0, 60) : def.brandName,
    tagline: typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 80) : def.tagline,
    logoCategory: sanitizeLogoCategory(raw.logoCategory),
    styleCategory: sanitizeStyleCategory(raw.styleCategory),
    paletteId: typeof raw.paletteId === 'string' ? raw.paletteId.slice(0, 40) : def.paletteId,
    primaryColor: sanitizeHexColor(raw.primaryColor as string | undefined, def.primaryColor),
    secondaryColor: sanitizeHexColor(raw.secondaryColor as string | undefined, def.secondaryColor),
    glowColor: sanitizeHexColor(raw.glowColor as string | undefined, def.glowColor),
    backgroundStyle: typeof raw.backgroundStyle === 'string' ? (raw.backgroundStyle as LogoGenerationConfig['backgroundStyle']) : def.backgroundStyle,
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
      accessories: typeof charRaw.accessories === 'string' ? charRaw.accessories.trim().slice(0, 90) : def.character.accessories,
      pose: typeof charRaw.pose === 'string' ? charRaw.pose.trim().slice(0, 80) : def.character.pose,
      maskOrVisor: typeof charRaw.maskOrVisor === 'string' ? charRaw.maskOrVisor.trim().slice(0, 90) : def.character.maskOrVisor,
    },
    customPromptNotes: typeof raw.customPromptNotes === 'string' ? raw.customPromptNotes.trim().slice(0, 380) : '',
    aspectRatio,
    preferTransparent: Boolean(raw.preferTransparent),
    qualityTier: raw.qualityTier === 'high' ? 'high' : 'standard',
    strictNoTextInArt: raw.strictNoTextInArt !== false,
  };
}

function sanitizeReferenceAnalysis(raw: unknown): ReferenceStyleAnalysis | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const str = (key: string, max = 220) => (typeof o[key] === 'string' ? (o[key] as string).trim().slice(0, max) : '');
  const palette = Array.isArray(o.colorPalette)
    ? o.colorPalette.filter((c): c is string => typeof c === 'string').slice(0, 6)
    : [];
  return {
    characterStyle: str('characterStyle'),
    faceAndExpression: str('faceAndExpression'),
    hairStyleAndColor: str('hairStyleAndColor'),
    outfitAndAccessories: str('outfitAndAccessories'),
    mascotPositioning: str('mascotPositioning'),
    backgroundComposition: str('backgroundComposition'),
    lightingDirection: str('lightingDirection'),
    colorPalette: palette,
    typographyStyle: str('typographyStyle'),
    brandPlacement: str('brandPlacement'),
    glowEffects: str('glowEffects'),
    contrastAndHierarchy: str('contrastAndHierarchy'),
    suggestedStyleCategory: sanitizeStyleCategory(o.suggestedStyleCategory),
    suggestedLogoCategory: sanitizeLogoCategory(o.suggestedLogoCategory),
    originalAdaptationNote: str('originalAdaptationNote', 260),
  };
}

function formatImageErrorReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API key|PERMISSION_DENIED|403|401|not configured/i.test(msg)) return 'Missing or unauthorized API key';
  if (/paid|billing|RESOURCE_EXHAUSTED|429|quota/i.test(msg)) return 'Quota exceeded or paid image key required';
  if (/NOT_FOUND|404|unsupported|unknown model/i.test(msg)) return 'Model unavailable on this endpoint';
  if (/timeout|aborted/i.test(msg)) return 'Provider request timed out';
  return msg.slice(0, 140);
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
            ? 'Primary image gen (gemini-3.1-flash-lite-image / gemini-nano-banana-3) + multimodal reference analysis.'
            : 'Configure GEMINI_API_KEY in server secrets or Admin API Keys.',
        },
        {
          id: 'openai',
          label: 'OpenAI Images',
          configured: Boolean(openaiKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: false,
          note: openaiKey ? 'Failover image generation via gpt-image-1 / dall-e-3.' : 'Optional failover provider.',
        },
        {
          id: 'openrouter',
          label: 'OpenRouter Image',
          configured: Boolean(openrouterKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: true,
          note: openrouterKey ? 'Failover image routing via OpenRouter.' : 'Optional failover provider.',
        },
        {
          id: 'together',
          label: 'Together AI (FLUX)',
          configured: Boolean(togetherKey),
          supportsImageGen: true,
          supportsReferenceAnalysis: false,
          note: togetherKey ? 'Failover image generation via FLUX.1.' : 'Optional failover provider.',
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

  // ---------------- Reference Image Style Intelligence ----------------
  router.post('/logo-studio/analyze-reference', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`logo_analyze:${userId}`, 12, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait a moment before analyzing another image.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const parsedImg = typeof body.imageDataUrl === 'string' ? parseDataUrl(body.imageDataUrl) : null;
    if (!parsedImg || body.imageDataUrl.length > 7_500_000) {
      return res.status(400).json({ error: 'Please upload a valid PNG, JPG, or WebP reference image (under ~5MB).' });
    }

    const systemPrompt = [
      'You are an elite Esports & Mascot Brand Identity Director.',
      'Analyze the uploaded visual reference STRICTLY for design craft: lighting, palette, composition, rendering medium, silhouette balance, glow treatment, and typography mood.',
      'DO NOT name or replicate copyrighted characters, franchises, real celebrities, or existing creator brand names/watermarks. Describe only abstract, reusable visual craft so an ORIGINAL mascot can be inspired by the look.',
      'Return ONLY a valid JSON object matching:',
      '{',
      '  "characterStyle": "string (e.g. neon cel-shaded anime / sleek 3D cartoon / hooded geometric silhouette)",',
      '  "faceAndExpression": "string",',
      '  "hairStyleAndColor": "string",',
      '  "outfitAndAccessories": "string",',
      '  "mascotPositioning": "string",',
      '  "backgroundComposition": "string",',
      '  "lightingDirection": "string",',
      '  "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4"],',
      '  "typographyStyle": "string",',
      '  "brandPlacement": "string",',
      '  "glowEffects": "string",',
      '  "contrastAndHierarchy": "string",',
      '  "suggestedStyleCategory": "one of: neon-anime-esports | 3d-cartoon-mascot | cinematic-masked-mascot | premium-character-portrait | minimal-gaming-emblem",',
      '  "suggestedLogoCategory": "one of: esports-gaming | anime-mascot | youtube-creator | personal-brand | 3d-cartoon-mascot | cinematic-character | masked-character | hacker-cyberpunk | professional-emblem | neon-gaming-avatar",',
      '  "originalAdaptationNote": "1-sentence guide on creating a brand-new original character with this vibe"',
      '}',
    ].join('\n');

    try {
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
                  { type: 'image', data: parsedImg.base64, mime_type: parsedImg.mimeType },
                  { type: 'text', text: systemPrompt },
                ],
                response_format: {
                  type: 'json',
                  schema: {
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
                    },
                    required: ['characterStyle', 'lightingDirection', 'colorPalette', 'suggestedStyleCategory', 'suggestedLogoCategory'],
                  },
                },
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
        return res.status(502).json({ error: 'Could not parse style analysis from the AI provider.' });
      }
      res.json({ analysis, provider: 'gemini', model: result.model });
    } catch (err) {
      res.status(503).json({
        error: `Reference style analysis unavailable: ${formatImageErrorReason(err)}.`,
      });
    }
  });

  // ---------------- AI Mascot Logo Generation with Multi-Provider Failover ----------------
  router.post('/logo-studio/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`logo_gen:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Generation limit reached. Please wait a minute before generating again.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const config = sanitizeGenerationConfig(body);
    const refAnalysis = sanitizeReferenceAnalysis(body.referenceAnalysis);
    const promptUsed = buildMascotLogoPrompt(config, refAnalysis);
    const geminiAspect = mapAspectRatioToGemini(
      config.aspectRatio,
      Number(body.customWidth) || 1024,
      Number(body.customHeight) || 1024
    );

    const attempts: Array<{ provider: string; model: string; status: 'success' | 'failed'; reason?: string }> = [];

    // 1. Google Gemini Image Generation (default: gemini-3.1-flash-lite-image, upgrade: gemini-nano-banana-3)
    const geminiKey = await resolveProviderKey('GEMINI', 'GEMINI_API_KEY');
    if (geminiKey) {
      const geminiModels =
        config.qualityTier === 'high' || config.preferTransparent
          ? ['gemini-nano-banana-3', 'gemini-3.1-flash-lite-image']
          : ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-3'];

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
            input: promptUsed,
            response_format: responseFormat as never,
            store: false,
          });

          const img = interaction.output_image;
          if (img?.data) {
            const mimeType = img.mime_type || 'image/png';
            attempts.push({ provider: 'gemini', model, status: 'success' });
            return res.json({
              imageDataUrl: `data:${mimeType};base64,${img.data}`,
              mimeType,
              provider: 'gemini',
              model,
              promptUsed,
              transparentBackground: Boolean(config.preferTransparent && useBeta),
              attempts,
            });
          }
          attempts.push({ provider: 'gemini', model, status: 'failed', reason: 'Empty image payload returned' });
        } catch (err) {
          attempts.push({ provider: 'gemini', model, status: 'failed', reason: formatImageErrorReason(err) });
        }
      }
    }

    // 2. OpenAI Images Failover
    const openaiKey = await resolveProviderKey('OPENAI', 'OPENAI_API_KEY');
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
              size: model === 'dall-e-3' ? (geminiAspect === '16:9' ? '1792x1024' : geminiAspect === '4:5' ? '1024x1792' : '1024x1024') : openaiSize,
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
            return res.json({
              imageDataUrl: `data:image/png;base64,${b64}`,
              mimeType: 'image/png',
              provider: 'openai',
              model,
              promptUsed,
              transparentBackground: Boolean(model === 'gpt-image-1' && config.preferTransparent),
              attempts,
            });
          }
          attempts.push({ provider: 'openai', model, status: 'failed', reason: 'Empty image response' });
        } catch (err) {
          attempts.push({ provider: 'openai', model, status: 'failed', reason: formatImageErrorReason(err) });
        }
      }
    }

    // 3. OpenRouter Image Failover
    const openrouterKey = await resolveProviderKey('OPENROUTER', 'OPENROUTER_API_KEY');
    if (openrouterKey) {
      const model = 'google/gemini-2.5-flash-image-preview';
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openrouterKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.APP_URL || 'https://faiza-ai.local',
            'X-Title': 'FAIZA Mascot Logo Studio',
          },
          body: JSON.stringify({
            model,
            modalities: ['image', 'text'],
            messages: [{ role: 'user', content: promptUsed }],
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
          return res.json({
            imageDataUrl: url,
            mimeType,
            provider: 'openrouter',
            model,
            promptUsed,
            transparentBackground: false,
            attempts,
          });
        }
        attempts.push({ provider: 'openrouter', model, status: 'failed', reason: 'No inline image returned' });
      } catch (err) {
        attempts.push({ provider: 'openrouter', model, status: 'failed', reason: formatImageErrorReason(err) });
      }
    }

    // 4. Together AI (FLUX) Failover
    const togetherKey = await resolveProviderKey('TOGETHER', 'TOGETHER_API_KEY');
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
          return res.json({
            imageDataUrl: `data:image/png;base64,${b64}`,
            mimeType: 'image/png',
            provider: 'together',
            model,
            promptUsed,
            transparentBackground: false,
            attempts,
          });
        }
        attempts.push({ provider: 'together', model, status: 'failed', reason: 'Empty image payload' });
      } catch (err) {
        attempts.push({ provider: 'together', model, status: 'failed', reason: formatImageErrorReason(err) });
      }
    }

    const reasonText =
      attempts.length === 0
        ? 'No image generation API provider is configured. Add GEMINI_API_KEY, OPENAI_API_KEY, OPENROUTER_API_KEY, or TOGETHER_API_KEY in server secrets or Admin API Keys.'
        : 'All configured image generation providers failed. See attempt details below.';

    return res.status(503).json({
      error: reasonText,
      attempts,
      promptUsed,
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
          configJson: body.configJson && typeof body.configJson === 'object' ? (body.configJson as Record<string, unknown>) : null,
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
