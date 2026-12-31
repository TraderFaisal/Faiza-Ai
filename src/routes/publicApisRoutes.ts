import express from 'express';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  comparePublicApis,
  fetchApiDocumentation,
  generateApiIntegrationGuide,
  getApiByIdOrName,
  getCatalogSyncState,
  listPublicApiCategories,
  searchPublicApis,
  syncPublicApisCatalog,
  testPublicApiEndpoint,
} from '../services/publicApisEngine.ts';

export function createPublicApisRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  router.get('/public-apis/catalog', requireAuth, async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
      const auth = typeof req.query.auth === 'string' ? req.query.auth : 'ALL';
      const cors = typeof req.query.cors === 'string' ? req.query.cors : 'ALL';
      const httpsParam = typeof req.query.https === 'string' ? req.query.https : 'ALL';
      const https =
        httpsParam === 'true' ? true : httpsParam === 'false' ? false : null;
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));
      const offset = Math.max(0, Number(req.query.offset) || 0);

      const [catalog, syncState] = await Promise.all([
        searchPublicApis({ query: q, category, auth, https, cors, limit, offset }),
        getCatalogSyncState(),
      ]);

      res.json({
        apis: catalog.items,
        items: catalog.items,
        total: catalog.total,
        syncState,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load public APIs catalog.',
      });
    }
  });

  router.get('/public-apis/categories', requireAuth, async (_req, res) => {
    try {
      const [categories, syncState] = await Promise.all([
        listPublicApiCategories(),
        getCatalogSyncState(),
      ]);
      res.json({ categories, syncState });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to list categories.',
      });
    }
  });

  router.post('/public-apis/sync', requireAuth, async (req: AuthRequest, res) => {
    const uid = req.dbUser?.id || 0;
    const isAdmin = Boolean(req.adminRole);
    if (!isAdmin && !checkRateLimit(`public-apis-sync:${uid}`, 4, 600_000)) {
      res.status(429).json({
        error: 'Catalog sync is rate-limited. Cached database entries remain available.',
      });
      return;
    }

    try {
      const force = Boolean(req.body?.force);
      const result = await syncPublicApisCatalog({ force });
      const syncState = await getCatalogSyncState();
      res.json({ ...result, syncState });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Catalog sync failed.',
      });
    }
  });

  router.post('/public-apis/compare', requireAuth, async (req, res) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((v: unknown): v is string => typeof v === 'string')
      : [];
    if (ids.length < 2) {
      res.status(400).json({ error: 'Select at least 2 APIs to compare.' });
      return;
    }
    try {
      const comparison = await comparePublicApis(ids);
      res.json(comparison);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to compare APIs.',
      });
    }
  });

  router.get('/public-apis/:id', requireAuth, async (req, res) => {
    try {
      const api = await getApiByIdOrName(req.params.id);
      if (!api) {
        res.status(404).json({ error: 'API not found.' });
        return;
      }
      res.json({ api });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load API details.',
      });
    }
  });

  router.post('/public-apis/:id/docs', requireAuth, async (req: AuthRequest, res) => {
    const uid = req.dbUser?.id || 0;
    if (!checkRateLimit(`public-apis-docs:${uid}`, 20, 60_000)) {
      res.status(429).json({ error: 'Documentation lookup rate limit reached.' });
      return;
    }
    try {
      const forceRefresh = Boolean(req.body?.forceRefresh);
      const result = await fetchApiDocumentation(req.params.id, forceRefresh);
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to fetch API documentation.',
      });
    }
  });

  router.post('/public-apis/:id/test', requireAuth, async (req: AuthRequest, res) => {
    const uid = req.dbUser?.id || 0;
    if (!checkRateLimit(`public-apis-test:${uid}`, 20, 60_000)) {
      res.status(429).json({ error: 'API test rate limit reached. Please wait a minute.' });
      return;
    }

    try {
      const result = await testPublicApiEndpoint({
        apiIdOrName: req.params.id,
        url: typeof req.body?.url === 'string' ? req.body.url : undefined,
        method: typeof req.body?.method === 'string' ? req.body.method : 'GET',
        headers:
          req.body?.headers && typeof req.body.headers === 'object'
            ? (req.body.headers as Record<string, string>)
            : undefined,
        body: typeof req.body?.body === 'string' ? req.body.body : undefined,
        confirmed: Boolean(req.body?.confirmed),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'API test failed.',
      });
    }
  });

  router.post('/public-apis/:id/integrate', requireAuth, async (req, res) => {
    try {
      const result = await generateApiIntegrationGuide(req.params.id);
      if (!result.success || !result.guide) {
        res.status(404).json(result);
        return;
      }
      res.json(result.guide);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate integration code.',
      });
    }
  });

  // Admin force-refresh shortcut
  router.post('/admin/public-apis/sync', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const result = await syncPublicApisCatalog({ force: true });
      const syncState = await getCatalogSyncState();
      res.json({ ...result, syncState });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Admin catalog sync failed.',
      });
    }
  });

  return router;
}
