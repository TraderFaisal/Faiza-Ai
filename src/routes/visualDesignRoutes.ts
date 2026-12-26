import express, { type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { designReferences } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { listActiveProviderKeys } from '../services/gemini/apiKeyManager.ts';
import type { ApiKeyProvider } from '../types/faiza.ts';
import {
  createGeminiClientForKey,
  runWithGeminiFailover,
} from '../services/gemini/serverClient.ts';
import {
  buildLocalDesignPlan,
  sanitizeHex,
} from '../services/visualDesign/referenceLibrary.ts';
import type {
  DesignPlan,
  DesignReferenceItem,
  DesignStyleFamilyId,
  DesignStyleProfile,
} from '../types/visualDesign.ts';

type RateLimitFn = (key: string, max: number, windowMs?: number) => boolean;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_FAMILIES: DesignStyleFamilyId[] = [
  'ban-marketing',
  'editorial-news',
  'dark-cinematic',
  'illustrated-3d',
  'minimal-typography',
];
const VALID_BENGALI_FONTS: DesignStyleProfile['bengaliFontStyle'][] = [
  'Hind Siliguri',
  'Noto Serif Bengali',
  'Anek Bangla',
  'Baloo Da 2',
  'Tiro Bangla',
  'Noto Sans Bengali',
];
const VALID_POSITIONS: DesignStyleProfile['mainSubjectPosition'][] = [
  'left',
  'right',
  'center',
  'bottom-center',
  'bottom-right',
  'bottom-left',
  'split',
  'none',
];
const VALID_SCALES: DesignStyleProfile['subjectScale'][] = ['small', 'medium', 'large', 'full-bleed', 'none'];
const VALID_RATIOS: DesignStyleProfile['canvasRatio'][] = ['1:1', '4:5', '9:16', '16:9'];
const VALID_CONTRAST: DesignStyleProfile['contrast'][] = ['very-high', 'high', 'medium', 'soft'];
const VALID_LOGO_PLACEMENTS: DesignStyleProfile['logoPlacement'][] = [
  'top-left',
  'top-right',
  'top-center',
  'bottom-left',
  'bottom-center',
  'bottom-right',
  'none',
];
const VALID_ALIGN: DesignStyleProfile['textAlignment'][] = ['left', 'center', 'right', 'split'];
const VALID_NEG_SPACE: DesignStyleProfile['negativeSpace'][] = ['generous', 'balanced', 'compact'];
const VALID_DENSITY: DesignStyleProfile['visualDensity'][] = ['minimal', 'moderate', 'rich'];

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

function sanitizeFamilyId(raw: unknown): DesignStyleFamilyId {
  return typeof raw === 'string' && VALID_FAMILIES.includes(raw as DesignStyleFamilyId)
    ? (raw as DesignStyleFamilyId)
    : 'ban-marketing';
}

function oneOf<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  return typeof raw === 'string' && allowed.includes(raw as T) ? (raw as T) : fallback;
}

function strVal(raw: unknown, fallback = '', max = 240): string {
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, max) : fallback;
}

function sanitizeStyleProfile(raw: unknown): DesignStyleProfile {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const paletteRaw = Array.isArray(o.colorPalette)
    ? o.colorPalette
        .filter((c): c is string => typeof c === 'string')
        .map((c) => sanitizeHex(c, '#22FF88'))
        .slice(0, 6)
    : [];
  const bgPrimary = sanitizeHex(typeof o.bgPrimary === 'string' ? o.bgPrimary : paletteRaw[0], '#0B1117');
  const bgSecondary = sanitizeHex(typeof o.bgSecondary === 'string' ? o.bgSecondary : paletteRaw[1], '#16202C');
  const accentColor = sanitizeHex(typeof o.accentColor === 'string' ? o.accentColor : paletteRaw[2], '#22FF88');
  const accentSecondary = sanitizeHex(
    typeof o.accentSecondary === 'string' ? o.accentSecondary : paletteRaw[3],
    '#FFFFFF'
  );
  const textColor = sanitizeHex(typeof o.textColor === 'string' ? o.textColor : undefined, '#F8FAFC');
  const colorPalette = paletteRaw.length >= 2 ? paletteRaw : [bgPrimary, bgSecondary, accentColor, accentSecondary];
  const shapesAndElements = Array.isArray(o.shapesAndElements)
    ? o.shapesAndElements
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 80))
        .slice(0, 8)
    : ['Geometric accent frame', 'Contrast headline band'];

  return {
    composition: strVal(o.composition, 'Balanced asymmetric headline and visual anchor layout'),
    canvasRatio: oneOf(o.canvasRatio, VALID_RATIOS, '1:1'),
    backgroundType: strVal(o.backgroundType, 'Layered dark tonal gradient with clean framing'),
    mainSubjectPosition: oneOf(o.mainSubjectPosition, VALID_POSITIONS, 'right'),
    subjectScale: oneOf(o.subjectScale, VALID_SCALES, 'medium'),
    typographyHierarchy: strVal(o.typographyHierarchy, 'Large bold headline, crisp sub-copy, compact attribution footer'),
    bengaliFontStyle: oneOf(o.bengaliFontStyle, VALID_BENGALI_FONTS, 'Hind Siliguri'),
    colorPalette,
    bgPrimary,
    bgSecondary,
    accentColor,
    accentSecondary,
    textColor,
    contrast: oneOf(o.contrast, VALID_CONTRAST, 'high'),
    lighting: strVal(o.lighting, 'Directional key light with clean subject separation'),
    imageTreatment: strVal(o.imageTreatment, 'Clean cutout or framed editorial photograph'),
    shapesAndElements,
    logoPlacement: oneOf(o.logoPlacement, VALID_LOGO_PLACEMENTS, 'top-left'),
    footerStructure: strVal(o.footerStructure, 'Slim bottom attribution bar with concise source metadata'),
    textAlignment: oneOf(o.textAlignment, VALID_ALIGN, 'left'),
    negativeSpace: oneOf(o.negativeSpace, VALID_NEG_SPACE, 'balanced'),
    visualDensity: oneOf(o.visualDensity, VALID_DENSITY, 'moderate'),
  };
}

function mapDbRefToItem(row: typeof designReferences.$inferSelect): DesignReferenceItem {
  return {
    id: row.id,
    title: row.title,
    familyId: sanitizeFamilyId(row.familyId),
    imageUrl: row.imageDataUrl,
    tags: Array.isArray(row.tagsJson) ? row.tagsJson : [],
    summary: row.summary,
    profile: sanitizeStyleProfile(row.profileJson),
    isBuiltIn: false,
    isFavorite: row.isFavorite,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function formatErrorReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API key|PERMISSION_DENIED|403|401|not configured/i.test(msg)) return 'Missing or unauthorized API key';
  if (/paid|billing|RESOURCE_EXHAUSTED|429|quota/i.test(msg)) return 'Quota exceeded or billing required';
  if (/NOT_FOUND|404|unsupported|unknown model/i.test(msg)) return 'Model unavailable on this endpoint';
  if (/timeout|aborted/i.test(msg)) return 'Provider request timed out';
  return msg.slice(0, 140);
}

function clampDim(raw: unknown, fallback: number): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(480, Math.min(2400, n));
}

function mapAspectToGemini(aspect: string): string {
  if (aspect === '4:5') return '4:5';
  if (aspect === '9:16') return '9:16';
  if (aspect === '16:9') return '16:9';
  return '1:1';
}

export function createVisualDesignRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  // ---------------- Custom Reference Library CRUD ----------------
  router.get('/visual-design/references', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(designReferences)
        .where(eq(designReferences.userId, req.dbUser!.id))
        .orderBy(desc(designReferences.createdAt))
        .limit(80);
      res.json({ references: rows.map(mapDbRefToItem) });
    } catch {
      res.status(500).json({ error: 'Failed to load custom design references.' });
    }
  });

  router.post('/visual-design/references', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`vd_ref_save:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many reference save requests. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      if (!isValidImageDataUrl(body.imageDataUrl)) {
        return res.status(400).json({ error: 'Valid PNG, JPG, or WebP imageDataUrl is required.' });
      }
      const title = strVal(body.title, 'Custom Design Reference', 100);
      const familyId = sanitizeFamilyId(body.familyId);
      const summary = strVal(body.summary, '', 360);
      const tags = Array.isArray(body.tags)
        ? body.tags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().slice(0, 32))
            .slice(0, 10)
        : [];
      const profile = sanitizeStyleProfile(body.profile);

      const [created] = await db
        .insert(designReferences)
        .values({
          userId,
          title,
          familyId,
          imageDataUrl: body.imageDataUrl,
          tagsJson: tags,
          summary,
          profileJson: profile as unknown as Record<string, unknown>,
          isFavorite: Boolean(body.isFavorite),
        })
        .returning();

      res.status(201).json({ reference: mapDbRefToItem(created) });
    } catch {
      res.status(500).json({ error: 'Failed to save design reference.' });
    }
  });

  router.patch('/visual-design/references/:id/favorite', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid reference id.' });
      const [updated] = await db
        .update(designReferences)
        .set({ isFavorite: Boolean(req.body?.isFavorite), updatedAt: new Date() })
        .where(and(eq(designReferences.id, id), eq(designReferences.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Reference not found.' });
      res.json({ reference: mapDbRefToItem(updated) });
    } catch {
      res.status(500).json({ error: 'Failed to update favorite status.' });
    }
  });

  router.delete('/visual-design/references/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid reference id.' });
      const deleted = await db
        .delete(designReferences)
        .where(and(eq(designReferences.id, id), eq(designReferences.userId, req.dbUser!.id)))
        .returning({ id: designReferences.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Reference not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete reference.' });
    }
  });

  // ---------------- 17-Field Reference Image Analyzer ----------------
  router.post('/visual-design/analyze-reference', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vd_analyze:${userId}`, 12, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait before analyzing another reference.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const imgStr = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
    const parsedImg = imgStr ? parseDataUrl(imgStr) : null;
    if (!parsedImg || imgStr.length > 7_500_000) {
      return res.status(400).json({ error: 'Please upload a valid PNG, JPG, or WebP image (under ~5MB).' });
    }

    const prompt = [
      'You are a Principal Graphic Design Director analyzing a visual reference image for reusable layout & design intelligence.',
      'STRICT RULES:',
      '- Extract ONLY abstract visual design craft: composition, ratio, hierarchy, color palette, lighting, image treatment, shapes, negative space, alignment.',
      '- DO NOT copy, quote, or transcribe real people names, political claims, news headlines, brand names, logos, or watermarks.',
      'Return ONLY a valid JSON object with these exact keys:',
      '{',
      '  "suggestedTitle": "2-4 word style name",',
      '  "familyId": "ban-marketing | editorial-news | dark-cinematic | illustrated-3d | minimal-typography",',
      '  "summary": "1-2 sentence abstract description of the layout craft",',
      '  "tags": ["tag1", "tag2", "tag3", "tag4"],',
      '  "profile": {',
      '    "composition": "string",',
      '    "canvasRatio": "1:1 | 4:5 | 9:16 | 16:9",',
      '    "backgroundType": "string",',
      '    "mainSubjectPosition": "left | right | center | bottom-center | bottom-right | bottom-left | split | none",',
      '    "subjectScale": "small | medium | large | full-bleed | none",',
      '    "typographyHierarchy": "string",',
      '    "bengaliFontStyle": "Hind Siliguri | Noto Serif Bengali | Anek Bangla | Baloo Da 2 | Tiro Bangla | Noto Sans Bengali",',
      '    "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4"],',
      '    "bgPrimary": "#hex",',
      '    "bgSecondary": "#hex",',
      '    "accentColor": "#hex",',
      '    "accentSecondary": "#hex",',
      '    "textColor": "#hex",',
      '    "contrast": "very-high | high | medium | soft",',
      '    "lighting": "string",',
      '    "imageTreatment": "string",',
      '    "shapesAndElements": ["shape1", "shape2", "shape3"],',
      '    "logoPlacement": "top-left | top-right | top-center | bottom-left | bottom-center | bottom-right | none",',
      '    "footerStructure": "string",',
      '    "textAlignment": "left | center | right | split",',
      '    "negativeSpace": "generous | balanced | compact",',
      '    "visualDensity": "minimal | moderate | rich"',
      '  }',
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
                  { type: 'text', text: prompt },
                ],
                response_format: { type: 'json' } as never,
                store: false,
              });
              const parsed = extractJsonObject(interaction.output_text || '');
              if (parsed) return { parsed, model };
            } catch (err) {
              lastErr = err;
            }
          }
          throw lastErr || new Error('Gemini vision analysis failed.');
        },
        { endpoint: 'visual_design_analyze' }
      );

      const raw = result.parsed;
      const profile = sanitizeStyleProfile(raw.profile || raw);
      res.json({
        suggestedTitle: strVal(raw.suggestedTitle, 'Analyzed Reference', 80),
        familyId: sanitizeFamilyId(raw.familyId),
        summary: strVal(raw.summary, profile.composition, 320),
        tags: Array.isArray(raw.tags)
          ? raw.tags
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 28))
              .slice(0, 8)
          : ['custom', 'analyzed'],
        profile,
        provider: 'gemini',
        model: result.model,
      });
    } catch (err) {
      res.status(503).json({
        error: `Reference analysis unavailable: ${formatErrorReason(err)}.`,
      });
    }
  });

  // ---------------- 10-Step AI Design Planner ----------------
  router.post('/visual-design/plan-design', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vd_plan:${userId}`, 18, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait a moment.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const objective = strVal(body.objective, 'High-impact graphic design layout', 320);
    const mode: 'poster' | 'news-card' = body.mode === 'news-card' ? 'news-card' : 'poster';
    const headline = strVal(body.headline, '', 220);
    const supportingText = strVal(body.supportingText, '', 260);
    const canvasWidth = clampDim(body.canvasWidth, 1080);
    const canvasHeight = clampDim(body.canvasHeight, mode === 'news-card' ? 1350 : 1080);

    const selectedRefsRaw = Array.isArray(body.selectedReferences) ? body.selectedReferences.slice(0, 3) : [];
    const selectedRefs: DesignReferenceItem[] = selectedRefsRaw
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r, idx) => ({
        id: strVal(r.id, `ref-sel-${idx}`, 60),
        title: strVal(r.title, 'Reference', 80),
        familyId: sanitizeFamilyId(r.familyId),
        imageUrl: '',
        tags: [],
        summary: '',
        profile: sanitizeStyleProfile(r.profile),
        isBuiltIn: false,
      }));

    const basePlan = buildLocalDesignPlan({
      objective,
      mode,
      headline,
      supportingText,
      canvasWidth,
      canvasHeight,
      references: selectedRefs,
    });

    const refSummary = selectedRefs
      .map((r) => `- ${r.title} (${r.familyId}): ${r.profile.composition}; palette ${r.profile.colorPalette.join(', ')}`)
      .join('\n');

    const prompt = [
      'You are FAIZA AI Visual Design Planner (Developed by Faisal Ahmed).',
      'Create a structured 10-step graphic design blueprint based ONLY on the user objective and selected reference profiles.',
      'STRICT ACCURACY RULES:',
      '- NEVER invent real news events, real people quotations, source names, dates, or factual claims.',
      '- Keep Bengali/English/Banglish headlines intact as editable Unicode typography layers.',
      '- visualAssetPrompt must describe ONLY a clean TEXT-FREE atmospheric background image (explicitly forbid any text, letters, watermarks, or logos inside the image).',
      `Mode: ${mode}`,
      `Objective: ${objective}`,
      `Canvas: ${canvasWidth}x${canvasHeight}`,
      `User Headline (verbatim, do NOT rewrite): ${headline || '(none provided yet)'}`,
      `Supporting Copy: ${supportingText || '(none)'}`,
      refSummary ? `Selected Reference Profiles:\n${refSummary}` : 'Reference: Default FAIZA studio editorial profile',
      'Return ONLY a valid JSON object matching:',
      '{',
      '  "compositionPlan": "string",',
      '  "highlightWords": ["word1", "word2"],',
      '  "highlightStyle": "rect | rounded | underline | marker | pill | none",',
      '  "headlineFont": "Hind Siliguri | Noto Serif Bengali | Anek Bangla | Baloo Da 2 | Tiro Bangla | Noto Sans Bengali",',
      '  "headlineAlign": "left | center | right",',
      '  "palette": { "bgPrimary": "#hex", "bgSecondary": "#hex", "accent": "#hex", "accentSecondary": "#hex", "textPrimary": "#hex", "textSecondary": "#hex" },',
      '  "visualAssetPrompt": "text-free atmospheric background art prompt in English",',
      '  "brandNotes": "short tip on logo/footer balance",',
      '  "steps": [{ "step": 1, "label": "Objective", "detail": "..." }]',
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
                input: prompt,
                response_format: { type: 'json' } as never,
                store: false,
              });
              const parsed = extractJsonObject(interaction.output_text || '');
              if (parsed) return { parsed, model };
            } catch (err) {
              lastErr = err;
            }
          }
          throw lastErr || new Error('Design planner call failed.');
        },
        { endpoint: 'visual_design_plan' }
      );

      const raw = result.parsed;
      const pRaw = raw.palette && typeof raw.palette === 'object' ? (raw.palette as Record<string, unknown>) : {};
      const validStyles = ['rect', 'rounded', 'underline', 'marker', 'pill', 'none'] as const;
      const validAlign = ['left', 'center', 'right'] as const;

      const mergedSteps =
        Array.isArray(raw.steps) && raw.steps.length === 10
          ? raw.steps.map((s, idx) => {
              const so = s && typeof s === 'object' ? (s as Record<string, unknown>) : {};
              return {
                step: idx + 1,
                label: strVal(so.label, basePlan.steps[idx]?.label || `Step ${idx + 1}`, 48),
                detail: strVal(so.detail, basePlan.steps[idx]?.detail || '', 240),
              };
            })
          : basePlan.steps;

      const mergedPlan: DesignPlan = {
        ...basePlan,
        compositionPlan: strVal(raw.compositionPlan, basePlan.compositionPlan, 280),
        textHierarchy: {
          ...basePlan.textHierarchy,
          headlineFont: oneOf(raw.headlineFont, VALID_BENGALI_FONTS, basePlan.textHierarchy.headlineFont),
          headlineAlign: oneOf(raw.headlineAlign, validAlign, basePlan.textHierarchy.headlineAlign),
          highlightStyle: oneOf(raw.highlightStyle, validStyles, basePlan.textHierarchy.highlightStyle),
          highlightWords: Array.isArray(raw.highlightWords)
            ? raw.highlightWords
                .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
                .map((w) => w.trim().slice(0, 48))
                .slice(0, 3)
            : basePlan.textHierarchy.highlightWords,
        },
        palette: {
          bgPrimary: sanitizeHex(pRaw.bgPrimary as string | undefined, basePlan.palette.bgPrimary),
          bgSecondary: sanitizeHex(pRaw.bgSecondary as string | undefined, basePlan.palette.bgSecondary),
          accent: sanitizeHex(pRaw.accent as string | undefined, basePlan.palette.accent),
          accentSecondary: sanitizeHex(pRaw.accentSecondary as string | undefined, basePlan.palette.accentSecondary),
          textPrimary: sanitizeHex(pRaw.textPrimary as string | undefined, basePlan.palette.textPrimary),
          textSecondary: sanitizeHex(pRaw.textSecondary as string | undefined, basePlan.palette.textSecondary),
        },
        visualAssetPrompt: strVal(raw.visualAssetPrompt, basePlan.visualAssetPrompt, 600),
        brandNotes: strVal(raw.brandNotes, basePlan.brandNotes, 240),
        steps: mergedSteps,
      };

      res.json({ plan: mergedPlan, provider: 'gemini', model: result.model });
    } catch {
      // Deterministic local 10-step planner fallback preserves full offline usability
      res.json({ plan: basePlan, provider: 'local-engine', model: 'deterministic-v1' });
    }
  });

  // ---------------- Text-Free Background Visual Asset Generator ----------------
  router.post('/visual-design/generate-asset', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vd_asset:${userId}`, 8, 60_000)) {
      return res.status(429).json({ error: 'Asset generation rate limit reached. Please wait a minute.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawPrompt = strVal(body.prompt, '', 600);
    if (!rawPrompt) {
      return res.status(400).json({ error: 'A visual background prompt is required.' });
    }
    const aspectRatio = mapAspectToGemini(strVal(body.aspectRatio, '1:1', 10));
    const qualityTier = body.qualityTier === 'high' ? 'high' : 'standard';

    // Always append strict text-free safeguard so editable Bengali typography layers stay pristine
    const promptUsed = `${rawPrompt}. Clean background artwork ONLY: strictly NO text, NO Bengali letters, NO English letters, NO words, NO logos, NO watermarks, NO signatures. Smooth negative space for editorial typography overlay.`;
    const attempts: Array<{ provider: string; model: string; status: 'success' | 'failed'; reason?: string }> = [];

    // 1. Gemini Image Generation
    const geminiKey = await resolveProviderKey('GEMINI', 'GEMINI_API_KEY');
    if (geminiKey) {
      const models =
        qualityTier === 'high'
          ? ['gemini-nano-banana-3', 'gemini-3.1-flash-lite-image']
          : ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-3'];
      for (const model of models) {
        try {
          const client = createGeminiClientForKey(geminiKey);
          const responseFormat: Record<string, unknown> = {
            type: 'image',
            aspect_ratio: aspectRatio,
          };
          if (model === 'gemini-nano-banana-3') {
            responseFormat.image_size = qualityTier === 'high' ? '2K' : '1K';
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
              attempts,
            });
          }
          attempts.push({ provider: 'gemini', model, status: 'failed', reason: 'Empty image payload' });
        } catch (err) {
          attempts.push({ provider: 'gemini', model, status: 'failed', reason: formatErrorReason(err) });
        }
      }
    }

    // 2. OpenAI Images Failover
    const openaiKey = await resolveProviderKey('OPENAI', 'OPENAI_API_KEY');
    if (openaiKey) {
      const size = aspectRatio === '16:9' ? '1536x1024' : aspectRatio === '9:16' || aspectRatio === '4:5' ? '1024x1536' : '1024x1024';
      for (const model of ['gpt-image-1', 'dall-e-3']) {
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
              size: model === 'dall-e-3' ? (aspectRatio === '16:9' ? '1792x1024' : aspectRatio === '1:1' ? '1024x1024' : '1024x1792') : size,
              ...(model === 'dall-e-3' ? { response_format: 'b64_json' } : {}),
            }),
            signal: AbortSignal.timeout(65_000),
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const json = (await response.json()) as { data?: Array<{ b64_json?: string }> };
          const b64 = json.data?.[0]?.b64_json;
          if (b64) {
            return res.json({
              imageDataUrl: `data:image/png;base64,${b64}`,
              mimeType: 'image/png',
              provider: 'openai',
              model,
              attempts: [...attempts, { provider: 'openai', model, status: 'success' }],
            });
          }
        } catch (err) {
          attempts.push({ provider: 'openai', model, status: 'failed', reason: formatErrorReason(err) });
        }
      }
    }

    // 3. OpenRouter Failover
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
            'X-Title': 'FAIZA Visual Design Engine',
          },
          body: JSON.stringify({
            model,
            modalities: ['image', 'text'],
            messages: [{ role: 'user', content: promptUsed }],
          }),
          signal: AbortSignal.timeout(65_000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = (await response.json()) as {
          choices?: Array<{ message?: { images?: Array<{ image_url?: { url?: string } }> } }>;
        };
        const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        if (url && isValidImageDataUrl(url)) {
          return res.json({
            imageDataUrl: url,
            mimeType: parseDataUrl(url)?.mimeType || 'image/png',
            provider: 'openrouter',
            model,
            attempts: [...attempts, { provider: 'openrouter', model, status: 'success' }],
          });
        }
      } catch (err) {
        attempts.push({ provider: 'openrouter', model, status: 'failed', reason: formatErrorReason(err) });
      }
    }

    // 4. Together AI (FLUX) Failover
    const togetherKey = await resolveProviderKey('TOGETHER', 'TOGETHER_API_KEY');
    if (togetherKey) {
      const model = 'black-forest-labs/FLUX.1-schnell';
      try {
        const w = aspectRatio === '16:9' ? 1280 : aspectRatio === '9:16' ? 720 : aspectRatio === '4:5' ? 896 : 1024;
        const h = aspectRatio === '16:9' ? 720 : aspectRatio === '9:16' ? 1280 : aspectRatio === '4:5' ? 1120 : 1024;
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
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = (await response.json()) as { data?: Array<{ b64_json?: string }> };
        const b64 = json.data?.[0]?.b64_json;
        if (b64) {
          return res.json({
            imageDataUrl: `data:image/png;base64,${b64}`,
            mimeType: 'image/png',
            provider: 'together',
            model,
            attempts: [...attempts, { provider: 'together', model, status: 'success' }],
          });
        }
      } catch (err) {
        attempts.push({ provider: 'together', model, status: 'failed', reason: formatErrorReason(err) });
      }
    }

    return res.status(503).json({
      error:
        attempts.length === 0
          ? 'No image generation API provider configured on the server.'
          : 'All configured image providers failed to generate the background asset.',
      attempts,
    });
  });

  return router;
}
