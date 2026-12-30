import express, { type Request, type Response } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { MOTION_V2_CATEGORIES, MOTION_V2_PRESETS } from '../services/motionStudio/motionV2Presets.ts';
import {
  DEFAULT_NEWS_BRAND_PROFILE,
  NEWS_V2_CATEGORIES,
  NEWS_V2_TEMPLATES,
} from '../services/newsCardStudio/newsV2Catalog.ts';
import { NEWS_V3_TEMPLATES } from '../services/newsCardStudio/newsV3Data.ts';
import { POSTER_V2_CATEGORIES, POSTER_V2_TEMPLATES } from '../services/posterStudio/posterV2Catalog.ts';
import { POSTER_V3_TEMPLATES } from '../services/posterStudio/posterV3Data.ts';
import type {
  CreativeAssetTier,
  CreativeAssetType,
  CreativeCatalogItemMeta,
  CreativeCatalogSummary,
  NewsBrandProfile,
} from '../types/creativeCatalog.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const ALLOWED_BRAND_FONTS = new Set<NewsBrandProfile['brandFont']>([
  'Hind Siliguri',
  'Noto Serif Bengali',
  'Anek Bangla',
  'Tiro Bangla',
  'Baloo Da 2',
  'Noto Sans Bengali',
]);

const ALLOWED_FOOTER_STYLES = new Set<NewsBrandProfile['footerStyle']>([
  'bar',
  'minimal',
  'split',
  'bordered',
]);

const HEX_COLOR_RE = /^#[0-9a-f]{3,8}$/i;

function isValidLogoDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  if (raw.length > 2_000_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(raw);
}

function sanitizeBrandProfile(raw: unknown): NewsBrandProfile {
  const b = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const str = (v: unknown, fb: string, max = 120) =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fb;
  const color = (v: unknown, fb: string) =>
    typeof v === 'string' && HEX_COLOR_RE.test(v.trim()) ? v.trim() : fb;
  const brandFont =
    typeof b.brandFont === 'string' && ALLOWED_BRAND_FONTS.has(b.brandFont as NewsBrandProfile['brandFont'])
      ? (b.brandFont as NewsBrandProfile['brandFont'])
      : DEFAULT_NEWS_BRAND_PROFILE.brandFont;
  const footerStyle =
    typeof b.footerStyle === 'string' &&
    ALLOWED_FOOTER_STYLES.has(b.footerStyle as NewsBrandProfile['footerStyle'])
      ? (b.footerStyle as NewsBrandProfile['footerStyle'])
      : DEFAULT_NEWS_BRAND_PROFILE.footerStyle;

  return {
    organizationName: str(b.organizationName, DEFAULT_NEWS_BRAND_PROFILE.organizationName, 80),
    tagline: typeof b.tagline === 'string' ? b.tagline.trim().slice(0, 120) : DEFAULT_NEWS_BRAND_PROFILE.tagline,
    websiteUrl: str(b.websiteUrl, DEFAULT_NEWS_BRAND_PROFILE.websiteUrl, 120),
    facebookPage: typeof b.facebookPage === 'string' ? b.facebookPage.trim().slice(0, 120) : DEFAULT_NEWS_BRAND_PROFILE.facebookPage,
    primaryColor: color(b.primaryColor, DEFAULT_NEWS_BRAND_PROFILE.primaryColor),
    secondaryColor: color(b.secondaryColor, DEFAULT_NEWS_BRAND_PROFILE.secondaryColor),
    brandFont,
    footerStyle,
    logoDataUrl: isValidLogoDataUrl(b.logoDataUrl) ? b.logoDataUrl : null,
    watermarkText: typeof b.watermarkText === 'string' ? b.watermarkText.trim().slice(0, 60) : '',
    autoApply: Boolean(b.autoApply),
    updatedAt: new Date().toISOString(),
  };
}

let cachedCatalogMeta: CreativeCatalogItemMeta[] | null = null;
function getCatalogMeta(): CreativeCatalogItemMeta[] {
  if (cachedCatalogMeta) return cachedCatalogMeta;

  const motionItems: CreativeCatalogItemMeta[] = MOTION_V2_PRESETS.map((p, idx) => ({
    id: p.id,
    name: p.name,
    type: 'motion',
    category: p.category,
    categoryLabel: p.categoryLabel,
    description: p.description,
    tier: p.tier,
    width: p.aspectRatio === '16:9' ? 1920 : 1080,
    height:
      p.aspectRatio === '16:9' ? 1080 : p.aspectRatio === '9:16' ? 1920 : p.aspectRatio === '4:5' ? 1350 : 1080,
    palette: [p.palette.bgPrimary, p.palette.accent, p.palette.accentSecondary],
    tags: p.tags,
    featured: idx % 10 === 0,
    previewHint: `${p.durationSec}s • ${p.camera.type.replace(/_/g, ' ')}`,
  }));

  const allNews = [...NEWS_V2_TEMPLATES, ...NEWS_V3_TEMPLATES];
  const newsItems: CreativeCatalogItemMeta[] = allNews.map((t, idx) => {
    const catId = t.referenceId.replace(/^v[23]-/, '');
    const catLabel = NEWS_V2_CATEGORIES.find((c) => c.id === catId)?.label || 'News';
    const isPremium = t.tags.includes('premium') || t.tags.includes('signature-v3');
    return {
      id: t.id,
      name: t.name,
      type: 'news',
      category: catId,
      categoryLabel: catLabel,
      description: t.description,
      tier: isPremium ? 'premium' : 'free',
      width: t.width,
      height: t.height,
      palette: [t.document.background.color, '#dc2626', '#facc15'],
      tags: t.tags,
      featured: t.tags.includes('signature-v3') ? idx % 5 === 0 : idx % 10 === 0,
      previewHint: `${t.width}×${t.height} • ${t.archetypeId.replace(/_/g, ' ')}`,
    };
  });

  const allPosters = [...POSTER_V2_TEMPLATES, ...POSTER_V3_TEMPLATES];
  const posterItems: CreativeCatalogItemMeta[] = allPosters.map((t, idx) => {
    const catId = t.tags[1] || 'business_corporate';
    const catLabel = POSTER_V2_CATEGORIES.find((c) => c.id === catId)?.label || t.subCategory;
    const isPremium = t.tags.includes('premium') || t.tags.includes('signature-v3');
    return {
      id: t.id,
      name: t.name,
      type: 'poster',
      category: catId,
      categoryLabel: catLabel,
      description: `${t.subCategory} — ${t.layoutArchetype.replace(/_/g, ' ')} layout`,
      tier: isPremium ? 'premium' : 'free',
      width: t.width,
      height: t.height,
      palette: [t.background.color, '#10b981', '#22d3ee'],
      tags: t.tags,
      featured: t.tags.includes('signature-v3') ? idx % 5 === 0 : idx % 10 === 0,
      previewHint: `${t.width}×${t.height} • ${t.layoutArchetype.replace(/_/g, ' ')}`,
    };
  });

  cachedCatalogMeta = [...motionItems, ...newsItems, ...posterItems];
  return cachedCatalogMeta;
}

export function createCreativeCatalogRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  router.get('/creative-catalog/summary', (req: Request, res: Response) => {
    const key = req.ip || 'anon';
    if (!checkRateLimit(`creative_summary:${key}`, 120, 60_000)) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }

    const allNews = [...NEWS_V2_TEMPLATES, ...NEWS_V3_TEMPLATES];
    const allPosters = [...POSTER_V2_TEMPLATES, ...POSTER_V3_TEMPLATES];
    const summary: CreativeCatalogSummary = {
      motion: MOTION_V2_PRESETS.length,
      news: allNews.length,
      poster: allPosters.length,
      total: MOTION_V2_PRESETS.length + allNews.length + allPosters.length,
      categories: {
        motion: MOTION_V2_CATEGORIES.map((c) => ({
          id: c.id,
          label: c.label,
          count: MOTION_V2_PRESETS.filter((p) => p.category === c.id).length,
        })),
        news: NEWS_V2_CATEGORIES.map((c) => ({
          id: c.id,
          label: c.label,
          count: allNews.filter((t) => t.referenceId === `v2-${c.id}` || t.referenceId === `v3-${c.id}`).length,
        })),
        poster: POSTER_V2_CATEGORIES.map((c) => ({
          id: c.id,
          label: c.label,
          count: allPosters.filter((t) => t.tags.includes(c.id)).length,
        })),
      },
    };
    res.json(summary);
  });

  router.get('/creative-catalog', (req: Request, res: Response) => {
    const key = req.ip || 'anon';
    if (!checkRateLimit(`creative_list:${key}`, 120, 60_000)) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }

    const rawType = typeof req.query.type === 'string' ? req.query.type : 'all';
    const rawCat = typeof req.query.category === 'string' ? req.query.category.trim() : 'all';
    const rawTier = typeof req.query.tier === 'string' ? req.query.tier : 'all';
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const page = Math.max(1, Math.min(200, Math.floor(Number(req.query.page) || 1)));
    const pageSize = Math.max(1, Math.min(40, Math.floor(Number(req.query.pageSize) || 12)));

    let items = getCatalogMeta();
    if (rawType === 'motion' || rawType === 'news' || rawType === 'poster') {
      const tFilter: CreativeAssetType = rawType;
      items = items.filter((item) => item.type === tFilter);
    }
    if (rawCat && rawCat !== 'all') {
      items = items.filter((item) => item.category === rawCat);
    }
    if (rawTier === 'free' || rawTier === 'premium') {
      const tierFilter: CreativeAssetTier = rawTier;
      items = items.filter((item) => item.tier === tierFilter);
    }
    if (rawQ) {
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(rawQ) ||
          item.description.toLowerCase().includes(rawQ) ||
          item.categoryLabel.toLowerCase().includes(rawQ) ||
          item.tags.some((tag) => tag.toLowerCase().includes(rawQ))
      );
    }

    const sorted = [...items];
    if (sort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'newest') {
      sorted.sort((a, b) => b.id.localeCompare(a.id));
    } else {
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || a.id.localeCompare(b.id));
    }

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    res.json({
      items: sorted.slice(start, start + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
    });
  });

  router.get('/creative-catalog/brand-profile', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    try {
      const result = await db.execute(sql`
        SELECT profile_json FROM creative_brand_profiles WHERE user_id = ${userId} LIMIT 1
      `);
      const rows = (result as { rows?: Array<{ profile_json?: unknown }> }).rows ?? [];
      if (rows.length > 0 && rows[0]?.profile_json) {
        res.json({ profile: sanitizeBrandProfile(rows[0].profile_json), persisted: true });
        return;
      }
      res.json({ profile: { ...DEFAULT_NEWS_BRAND_PROFILE }, persisted: true });
    } catch {
      res.json({ profile: { ...DEFAULT_NEWS_BRAND_PROFILE }, persisted: false });
    }
  });

  router.put('/creative-catalog/brand-profile', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`brand_profile_write:${userId}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many save requests. Please wait a moment.' });
      return;
    }

    const profile = sanitizeBrandProfile(req.body?.profile ?? req.body);
    try {
      await db.execute(sql`
        INSERT INTO creative_brand_profiles (user_id, profile_json, updated_at)
        VALUES (${userId}, ${JSON.stringify(profile)}::jsonb, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET profile_json = EXCLUDED.profile_json, updated_at = NOW()
      `);
      res.json({ profile, persisted: true });
    } catch {
      res.json({ profile, persisted: false });
    }
  });

  return router;
}
