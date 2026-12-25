import express, { type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  posterAssets,
  posterCustomTemplates,
  posterFonts,
  posterProjects,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { executeProviderCompletion } from '../services/multiAgent/providerHub.ts';
import { buildTemplateFromSeed, type ArchetypeId } from '../services/posterStudio/templateArchetypes.ts';
import type { PosterCategory } from '../types/posterStudio.ts';

type RateLimitFn = (key: string, max: number, windowMs?: number) => boolean;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_CATEGORIES: PosterCategory[] = [
  'Islamic',
  'Motivational',
  'Social Media',
  'Business',
  'Educational',
  'News & Awareness',
  'Minimalist',
  'Typography',
  'Character',
  'Cinematic',
  'Premium Editorial',
];
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_FONT_FORMATS = new Set(['ttf', 'otf', 'woff', 'woff2']);

function clampDim(n: unknown, fallback = 1080): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(320, Math.min(4096, Math.round(num)));
}

function sanitizeCategory(raw: unknown): PosterCategory {
  const str = typeof raw === 'string' ? raw : '';
  return VALID_CATEGORIES.includes(str as PosterCategory) ? (str as PosterCategory) : 'Islamic';
}

function isValidImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 8_000_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(value);
}

function isValidFontDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 6_500_000) return false;
  return /^data:((font\/[a-z0-9.+-]+)|(application\/(x-font-[a-z0-9.+-]+|font-[a-z0-9.+-]+|octet-stream))|(binary\/octet-stream))?;base64,[A-Za-z0-9+/=]+$/i.test(
    value.trim()
  );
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

export function createPosterStudioRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  // ---------------- Projects ----------------
  router.get('/poster-studio/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(posterProjects)
        .where(eq(posterProjects.userId, req.dbUser!.id))
        .orderBy(desc(posterProjects.updatedAt))
        .limit(60);
      res.json({ projects: rows });
    } catch {
      res.status(500).json({ error: 'Failed to load poster projects.' });
    }
  });

  router.post('/poster-studio/projects', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_proj_write:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many save requests. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : 'Untitled Poster';
      if (!body.documentJson || typeof body.documentJson !== 'object') {
        return res.status(400).json({ error: 'documentJson is required.' });
      }
      const thumbnail =
        typeof body.thumbnailDataUrl === 'string' && isValidImageDataUrl(body.thumbnailDataUrl)
          ? body.thumbnailDataUrl
          : null;

      const [created] = await db
        .insert(posterProjects)
        .values({
          userId,
          title,
          category: sanitizeCategory(body.category),
          width: clampDim(body.width),
          height: clampDim(body.height),
          thumbnailDataUrl: thumbnail,
          documentJson: body.documentJson as Record<string, unknown>,
        })
        .returning();
      res.status(201).json({ project: created });
    } catch {
      res.status(500).json({ error: 'Failed to save poster project.' });
    }
  });

  router.put('/poster-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid project id.' });
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_proj_write:${userId}`, 40, 60_000)) {
        return res.status(429).json({ error: 'Too many save requests. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
      if (body.category !== undefined) patch.category = sanitizeCategory(body.category);
      if (body.width !== undefined) patch.width = clampDim(body.width);
      if (body.height !== undefined) patch.height = clampDim(body.height);
      if (body.documentJson && typeof body.documentJson === 'object') {
        patch.documentJson = body.documentJson as Record<string, unknown>;
      }
      if (typeof body.thumbnailDataUrl === 'string' && isValidImageDataUrl(body.thumbnailDataUrl)) {
        patch.thumbnailDataUrl = body.thumbnailDataUrl;
      }

      const [updated] = await db
        .update(posterProjects)
        .set(patch)
        .where(and(eq(posterProjects.id, id), eq(posterProjects.userId, userId)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Project not found.' });
      res.json({ project: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update poster project.' });
    }
  });

  router.delete('/poster-studio/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid project id.' });
      const deleted = await db
        .delete(posterProjects)
        .where(and(eq(posterProjects.id, id), eq(posterProjects.userId, req.dbUser!.id)))
        .returning({ id: posterProjects.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Project not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete poster project.' });
    }
  });

  router.post('/poster-studio/projects/:id/duplicate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid project id.' });
      const userId = req.dbUser!.id;
      const [existing] = await db
        .select()
        .from(posterProjects)
        .where(and(eq(posterProjects.id, id), eq(posterProjects.userId, userId)))
        .limit(1);
      if (!existing) return res.status(404).json({ error: 'Project not found.' });
      const copyTitle = `${existing.title} (Copy)`.slice(0, 120);
      const copyDoc = {
        ...(existing.documentJson || {}),
        title: copyTitle,
      };
      const [created] = await db
        .insert(posterProjects)
        .values({
          userId,
          title: copyTitle,
          category: existing.category,
          width: existing.width,
          height: existing.height,
          thumbnailDataUrl: existing.thumbnailDataUrl,
          documentJson: copyDoc,
        })
        .returning();
      res.status(201).json({ project: created });
    } catch {
      res.status(500).json({ error: 'Failed to duplicate project.' });
    }
  });

  // ---------------- Custom Templates ----------------
  router.get('/poster-studio/templates', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(posterCustomTemplates)
        .where(eq(posterCustomTemplates.userId, req.dbUser!.id))
        .orderBy(desc(posterCustomTemplates.updatedAt))
        .limit(60);
      res.json({ templates: rows });
    } catch {
      res.status(500).json({ error: 'Failed to load custom templates.' });
    }
  });

  router.post('/poster-studio/templates', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_tpl_write:${userId}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Rate limit reached.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 100) : 'Custom Template';
      if (!body.templateJson || typeof body.templateJson !== 'object') {
        return res.status(400).json({ error: 'templateJson is required.' });
      }
      const [created] = await db
        .insert(posterCustomTemplates)
        .values({
          userId,
          name,
          category: sanitizeCategory(body.category),
          subCategory:
            typeof body.subCategory === 'string' && body.subCategory.trim()
              ? body.subCategory.trim().slice(0, 60)
              : 'Custom',
          width: clampDim(body.width),
          height: clampDim(body.height),
          thumbnailDataUrl:
            typeof body.thumbnailDataUrl === 'string' && isValidImageDataUrl(body.thumbnailDataUrl)
              ? body.thumbnailDataUrl
              : null,
          templateJson: body.templateJson as Record<string, unknown>,
        })
        .returning();
      res.status(201).json({ template: created });
    } catch {
      res.status(500).json({ error: 'Failed to save custom template.' });
    }
  });

  router.delete('/poster-studio/templates/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid template id.' });
      const deleted = await db
        .delete(posterCustomTemplates)
        .where(and(eq(posterCustomTemplates.id, id), eq(posterCustomTemplates.userId, req.dbUser!.id)))
        .returning({ id: posterCustomTemplates.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Template not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete custom template.' });
    }
  });

  // ---------------- Character & Media Assets ----------------
  router.get('/poster-studio/assets', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(posterAssets)
        .where(eq(posterAssets.userId, req.dbUser!.id))
        .orderBy(desc(posterAssets.createdAt))
        .limit(80);
      res.json({ assets: rows });
    } catch {
      res.status(500).json({ error: 'Failed to load saved assets.' });
    }
  });

  router.post('/poster-studio/assets', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_asset_write:${userId}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Too many uploads. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
      if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
        return res.status(400).json({ error: 'Only PNG, JPG, JPEG, and WEBP images are supported.' });
      }
      if (!isValidImageDataUrl(body.dataUrl)) {
        return res.status(400).json({ error: 'Invalid or oversized image data (max ~6MB).' });
      }
      const assetType =
        body.assetType === 'background' || body.assetType === 'element' ? body.assetType : 'character';
      const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 100) : 'Uploaded Asset';

      const [created] = await db
        .insert(posterAssets)
        .values({
          userId,
          name,
          assetType,
          mimeType,
          dataUrl: body.dataUrl,
          width: Number.isFinite(Number(body.width)) ? Math.round(Number(body.width)) : null,
          height: Number.isFinite(Number(body.height)) ? Math.round(Number(body.height)) : null,
        })
        .returning();
      res.status(201).json({ asset: created });
    } catch {
      res.status(500).json({ error: 'Failed to save asset.' });
    }
  });

  router.delete('/poster-studio/assets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid asset id.' });
      const deleted = await db
        .delete(posterAssets)
        .where(and(eq(posterAssets.id, id), eq(posterAssets.userId, req.dbUser!.id)))
        .returning({ id: posterAssets.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Asset not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete asset.' });
    }
  });

  // ---------------- Custom Uploaded Fonts ----------------
  router.get('/poster-studio/fonts', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(posterFonts)
        .where(eq(posterFonts.userId, req.dbUser!.id))
        .orderBy(desc(posterFonts.createdAt))
        .limit(40);
      res.json({ fonts: rows });
    } catch {
      res.status(500).json({ error: 'Failed to load custom fonts.' });
    }
  });

  router.post('/poster-studio/fonts', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_font_write:${userId}`, 15, 60_000)) {
        return res.status(429).json({ error: 'Too many font uploads. Please wait briefly.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const format = typeof body.format === 'string' ? body.format.toLowerCase() : '';
      if (!ALLOWED_FONT_FORMATS.has(format)) {
        return res.status(400).json({ error: 'Only TTF, OTF, WOFF, and WOFF2 fonts are allowed.' });
      }
      if (!isValidFontDataUrl(body.dataUrl)) {
        return res.status(400).json({ error: 'Invalid or oversized font file (max ~4.5MB).' });
      }
      const familyName =
        typeof body.familyName === 'string' && body.familyName.trim()
          ? body.familyName.trim().replace(/['"<>]/g, '').slice(0, 60)
          : 'Custom Font';

      const [created] = await db
        .insert(posterFonts)
        .values({
          userId,
          familyName,
          format,
          dataUrl: body.dataUrl,
          isFavorite: false,
        })
        .returning();
      res.status(201).json({ font: created });
    } catch {
      res.status(500).json({ error: 'Failed to upload font.' });
    }
  });

  router.delete('/poster-studio/fonts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid font id.' });
      const deleted = await db
        .delete(posterFonts)
        .where(and(eq(posterFonts.id, id), eq(posterFonts.userId, req.dbUser!.id)))
        .returning({ id: posterFonts.id });
      if (deleted.length === 0) return res.status(404).json({ error: 'Font not found.' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete font.' });
    }
  });

  router.patch('/poster-studio/fonts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid font id.' });
      const isFavorite = Boolean(req.body?.isFavorite);
      const [updated] = await db
        .update(posterFonts)
        .set({ isFavorite })
        .where(and(eq(posterFonts.id, id), eq(posterFonts.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Font not found.' });
      res.json({ font: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update font favorite.' });
    }
  });

  // ---------------- Optional AI Poster Layout Generator ----------------
  router.post('/poster-studio/ai-generate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`poster_ai_gen:${userId}`, 10, 60_000)) {
        return res.status(429).json({ error: 'AI generation rate limit reached. Please wait a moment.' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (prompt.length < 4 || prompt.length > 500) {
        return res.status(400).json({ error: 'Please describe your poster idea (4–500 characters).' });
      }
      const category = sanitizeCategory(body.category);
      const language =
        body.language === 'English' || body.language === 'Arabic + Bengali' ? body.language : 'Bengali';
      const width = clampDim(body.width, 1080);
      const height = clampDim(body.height, 1080);
      const styleTone = typeof body.styleTone === 'string' ? body.styleTone : 'editorial';

      const styleToArchetype: Record<string, ArchetypeId> = {
        editorial: 'split-crimson',
        'islamic-gold': 'islamic-arch',
        minimal: 'minimal-rule',
        'dark-cinematic': 'cinematic-dark',
        'bold-marker': 'marker-glow',
      };
      const defaultArchetype: ArchetypeId =
        height > width * 1.3 ? 'story-vertical' : styleToArchetype[styleTone] || 'editorial-halo';

      const systemInstruction = [
        'You are a senior graphic designer specializing in respectful, high-impact Bengali, Arabic, and English social media posters.',
        'Return ONLY a valid JSON object matching this exact schema (no markdown, no explanation):',
        '{',
        '  "name": "Short poster title (3-5 words)",',
        '  "quote": "Compelling, respectful quote text in the requested language (12-28 words max, clean spelling)",',
        '  "arabic": "Optional short authentic Arabic phrase if requested or Islamic, else empty string",',
        '  "tag": "Short uppercase eyebrow tag (1-3 words)",',
        '  "author": "Short attribution / source / handle",',
        '  "primaryHighlights": ["1-2 exact words or short phrases from quote to highlight"],',
        '  "secondaryHighlights": ["optional 1 exact phrase from quote"],',
        '  "barHighlight": "optional exact short phrase from quote for bar highlight or empty string",',
        '  "archetype": "one of: split-crimson | editorial-halo | stacked-bold | blended-strip | marker-glow | islamic-arch | cinematic-dark | geometric-card | arabic-dual | minimal-rule | magazine-grid | story-vertical",',
        '  "bgPrimary": "#hex",',
        '  "bgSecondary": "#hex",',
        '  "accent": "#hex",',
        '  "accent2": "#hex",',
        '  "textColor": "#hex (high contrast against bgPrimary)",',
        '  "fontMain": "one of: Hind Siliguri | Noto Serif Bengali | Anek Bangla | Tiro Bangla | Baloo Da 2 | Noto Sans Bengali | Playfair Display | Oswald",',
        '  "showCharacterSlot": true or false',
        '}',
        'Never invent fake Hadith or Quran references. If quoting religion without a verified verse, label author as "ইসলামিক রিমাইন্ডার" or "নৈতিক বার্তা".',
      ].join('\n');

      const userPrompt = `Create an editable poster design.\nTopic: ${prompt}\nCategory: ${category}\nLanguage: ${language}\nPreferred style: ${styleTone}\nCanvas: ${width}x${height}`;

      const completion = await executeProviderCompletion({
        userId,
        agentId: 'poster_designer',
        taskId: `poster_${Date.now()}`,
        systemInstruction,
        userPrompt,
        jsonMode: true,
        timeoutMs: 30_000,
        maxRetries: 1,
      });

      const parsed = extractJsonObject(completion.text);
      if (!parsed || typeof parsed.quote !== 'string' || !parsed.quote.trim()) {
        return res.status(502).json({
          error: 'AI provider returned an unreadable layout response. Please try again.',
        });
      }

      const validArchetypes: ArchetypeId[] = [
        'split-crimson',
        'editorial-halo',
        'stacked-bold',
        'blended-strip',
        'marker-glow',
        'islamic-arch',
        'cinematic-dark',
        'geometric-card',
        'arabic-dual',
        'minimal-rule',
        'magazine-grid',
        'story-vertical',
      ];
      const hexOr = (val: unknown, fallback: string) =>
        typeof val === 'string' && /^#[0-9a-f]{3,8}$/i.test(val.trim()) ? val.trim() : fallback;

      const arch =
        typeof parsed.archetype === 'string' && validArchetypes.includes(parsed.archetype as ArchetypeId)
          ? (parsed.archetype as ArchetypeId)
          : defaultArchetype;

      const isDarkDefault = arch === 'cinematic-dark' || arch === 'islamic-arch' || arch === 'arabic-dual';
      const template = buildTemplateFromSeed({
        id: `ai-${Date.now().toString(36)}`,
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 60) : 'AI Poster Draft',
        category,
        subCategory: 'AI Generated',
        archetype: arch,
        width,
        height,
        quote: parsed.quote.trim().slice(0, 220),
        arabic: typeof parsed.arabic === 'string' ? parsed.arabic.trim().slice(0, 120) : '',
        tag: typeof parsed.tag === 'string' ? parsed.tag.trim().slice(0, 32) : category.toUpperCase(),
        author: typeof parsed.author === 'string' && parsed.author.trim() ? parsed.author.trim().slice(0, 70) : 'FAIZA Poster Studio',
        primaryHighlights: Array.isArray(parsed.primaryHighlights)
          ? parsed.primaryHighlights.filter((x): x is string => typeof x === 'string').slice(0, 3)
          : [],
        secondaryHighlights: Array.isArray(parsed.secondaryHighlights)
          ? parsed.secondaryHighlights.filter((x): x is string => typeof x === 'string').slice(0, 2)
          : [],
        barHighlight: typeof parsed.barHighlight === 'string' ? parsed.barHighlight.trim() : undefined,
        bgPrimary: hexOr(parsed.bgPrimary, isDarkDefault ? '#061a14' : '#ffffff'),
        bgSecondary: hexOr(parsed.bgSecondary, isDarkDefault ? '#0f5132' : '#7f0606'),
        accent: hexOr(parsed.accent, isDarkDefault ? '#e6c15a' : '#dc2626'),
        accent2: hexOr(parsed.accent2, '#f97316'),
        textColor: hexOr(parsed.textColor, isDarkDefault ? '#f8fafc' : '#111827'),
        fontMain:
          typeof parsed.fontMain === 'string' && parsed.fontMain.trim()
            ? parsed.fontMain.trim()
            : language === 'English'
              ? 'Playfair Display'
              : 'Hind Siliguri',
        showCharacterSlot: Boolean(parsed.showCharacterSlot),
      });

      res.json({
        template,
        provider: completion.provider,
        model: completion.model,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach configured AI providers.';
      res.status(503).json({
        error: `AI Poster Generator unavailable: ${msg}`,
      });
    }
  });

  return router;
}
