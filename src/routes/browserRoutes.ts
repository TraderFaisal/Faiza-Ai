import express from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  addBookmark,
  askAiAboutWebpage,
  clearBrowserHistory,
  fetchReadableWebpage,
  getBrowserSettings,
  listBookmarks,
  listBrowserHistory,
  removeBookmark,
  searchWebWithGemini,
  updateBrowserSettings,
} from '../services/browserService.ts';

export function createBrowserRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  router.get('/browser/search', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`browser-search:${userId}`, 25, 60_000)) {
      return res.status(429).json({ error: 'Search rate limit reached. Please pause briefly.' });
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      return res.status(400).json({ error: 'Search query "q" is required.' });
    }
    try {
      const result = await searchWebWithGemini(userId, q);
      if (result.error && result.results.length === 0) {
        return res.status(503).json(result);
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Web search failed.',
      });
    }
  });

  router.post('/browser/fetch', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`browser-fetch:${userId}`, 35, 60_000)) {
      return res.status(429).json({ error: 'Page load rate limit reached. Please pause briefly.' });
    }
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).json({ error: 'Target URL is required.' });
    }
    const recordHistory = req.body?.recordHistory !== false;
    try {
      const page = await fetchReadableWebpage(userId, rawUrl, recordHistory);
      return res.json({ page });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load webpage.';
      const status = /blocked|restricted|invalid url|permitted|credentials/i.test(msg) ? 400 : 502;
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/browser/ai', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`browser-ai:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Browser AI rate limit reached. Please pause briefly.' });
    }
    const mode = req.body?.mode;
    if (!['summarize', 'translate', 'explain', 'extract', 'qa', 'compare'].includes(mode)) {
      return res.status(400).json({ error: 'Invalid Browser AI mode.' });
    }
    try {
      const result = await askAiAboutWebpage(userId, {
        mode,
        url: typeof req.body?.url === 'string' ? req.body.url : undefined,
        title: typeof req.body?.title === 'string' ? req.body.title : undefined,
        textContent: typeof req.body?.textContent === 'string' ? req.body.textContent : undefined,
        question: typeof req.body?.question === 'string' ? req.body.question : undefined,
        targetLanguage:
          typeof req.body?.targetLanguage === 'string' ? req.body.targetLanguage : undefined,
        comparePages: Array.isArray(req.body?.comparePages) ? req.body.comparePages : undefined,
      });
      if (!result.success) {
        return res.status(result.status || 400).json(result);
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Browser AI request failed.',
      });
    }
  });

  router.get('/browser/bookmarks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const bookmarks = await listBookmarks(req.dbUser!.id);
      return res.json({ bookmarks });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to list bookmarks.',
      });
    }
  });

  router.post('/browser/bookmarks', requireAuth, async (req: AuthRequest, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : url;
    const folder = typeof req.body?.folder === 'string' ? req.body.folder.trim() : 'General';
    if (!url) {
      return res.status(400).json({ error: 'Bookmark URL is required.' });
    }
    try {
      const bookmark = await addBookmark(req.dbUser!.id, { url, title, folder });
      return res.json({ bookmark });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save bookmark.',
      });
    }
  });

  router.delete('/browser/bookmarks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await removeBookmark(req.dbUser!.id, req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Bookmark not found.' });
      }
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete bookmark.',
      });
    }
  });

  router.get('/browser/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const limit = Number(req.query.limit) || 60;
      const history = await listBrowserHistory(req.dbUser!.id, limit);
      return res.json({ history });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load browser history.',
      });
    }
  });

  router.delete('/browser/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      await clearBrowserHistory(req.dbUser!.id);
      return res.json({ cleared: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clear browser history.',
      });
    }
  });

  router.get('/browser/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const settings = await getBrowserSettings(req.dbUser!.id);
      return res.json({ settings });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load browser settings.',
      });
    }
  });

  router.put('/browser/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const settings = await updateBrowserSettings(req.dbUser!.id, {
        searchEngine: req.body?.searchEngine,
        homeUrl: req.body?.homeUrl,
        readerModeDefault: req.body?.readerModeDefault,
        safeSearch: req.body?.safeSearch,
        blockTrackers: req.body?.blockTrackers,
      });
      return res.json({ settings });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update browser settings.',
      });
    }
  });

  return router;
}
