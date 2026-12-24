import express from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { searchTopicImages } from '../services/research/imageSearchService.ts';
import {
  deleteUserSavedReport,
  getResearchProviderStatus,
  getUserItachiResearchSettings,
  listUserSavedReports,
  runLiveResearch,
  runResearchFollowUp,
  saveUserItachiResearchSettings,
  saveUserResearchReport,
} from '../services/research/researchService.ts';
import type { ItachiResearchSettings, ResearchReport } from '../types/research.ts';

export function createResearchRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  router.get('/research/status', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const status = await getResearchProviderStatus();
      return res.json(status);
    } catch {
      return res.status(500).json({ error: 'Failed to inspect research provider health.' });
    }
  });

  router.post('/research/query', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`research-query:${userId}`, 18, 60_000)) {
      return res.status(429).json({
        error: 'FAIZA research request rate limit reached. Please wait a moment and try again.',
        code: 'RATE_LIMIT',
        exhaustedProviders: ['FAIZA Research Rate Limiter'],
        retryAfterSec: 15,
      });
    }
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    if (topic.length < 2) {
      return res.status(400).json({ error: 'Please provide a valid research topic.' });
    }
    const forceRefresh = Boolean(req.body?.forceRefresh);
    const rawDepth = typeof req.body?.depth === 'string' ? req.body.depth.trim().toLowerCase() : 'standard';
    const depth = rawDepth === 'quick' || rawDepth === 'deep' ? rawDepth : 'standard';
    try {
      const outcome = await runLiveResearch(userId, topic, { forceRefresh, depth });
      if (outcome.error || !outcome.report) {
        return res.status(outcome.status || 503).json({
          error: outcome.error || 'Could not complete web research right now.',
          code: outcome.code,
          exhaustedProviders: outcome.exhaustedProviders,
          searchStatus: outcome.searchStatus,
          aiStatus: outcome.aiStatus,
          retryAfterSec: outcome.retryAfterSec,
        });
      }
      return res.json({ report: outcome.report });
    } catch {
      return res.status(500).json({ error: 'Unexpected error while running research.' });
    }
  });

  router.get('/research/images', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`research-images:${userId}`, 40, 60_000)) {
      return res.status(429).json({ error: 'Image search rate limit reached. Please wait briefly.' });
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      return res.status(400).json({ error: 'Image search query "q" is required.' });
    }
    const rawLimit = Number(req.query.limit) || 8;
    const limit = Math.min(12, Math.max(1, rawLimit));
    try {
      const images = await searchTopicImages(q, limit);
      return res.json({ images });
    } catch {
      return res.status(502).json({ error: 'Image search providers could not be reached.' });
    }
  });

  router.post('/research/followup', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`research-followup:${userId}`, 24, 60_000)) {
      return res.status(429).json({
        error: 'FAIZA follow-up rate limit reached. Please pause briefly.',
        code: 'RATE_LIMIT',
        exhaustedProviders: ['FAIZA Follow-Up Rate Limiter'],
        retryAfterSec: 15,
      });
    }
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!topic || !question) {
      return res.status(400).json({ error: 'Topic and question are required.' });
    }
    try {
      const outcome = await runResearchFollowUp(userId, {
        topic,
        question,
        summary: typeof req.body?.summary === 'string' ? req.body.summary : '',
        overview: typeof req.body?.overview === 'string' ? req.body.overview : '',
        keyFindings: Array.isArray(req.body?.keyFindings) ? req.body.keyFindings : [],
      });
      if (outcome.error || !outcome.answer) {
        return res.status(outcome.status || 503).json({
          error: outcome.error || 'Could not answer follow-up question.',
          code: outcome.code,
          exhaustedProviders: outcome.exhaustedProviders,
        });
      }
      return res.json({
        answer: outcome.answer,
        sources: outcome.sources || [],
        providerLabel: outcome.providerLabel,
        fallbackUsed: outcome.fallbackUsed,
      });
    } catch {
      return res.status(500).json({ error: 'Follow-up request failed.' });
    }
  });

  router.get('/research/reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const reports = await listUserSavedReports(req.dbUser!.id);
      return res.json({ reports });
    } catch {
      return res.status(500).json({ error: 'Failed to load saved research reports.' });
    }
  });

  router.post('/research/reports', requireAuth, async (req: AuthRequest, res) => {
    const rawReport = req.body?.report as ResearchReport | undefined;
    if (!rawReport || typeof rawReport !== 'object' || typeof rawReport.topic !== 'string') {
      return res.status(400).json({ error: 'Valid research report payload is required.' });
    }
    try {
      const reports = await saveUserResearchReport(req.dbUser!.id, rawReport);
      return res.json({ reports });
    } catch {
      return res.status(500).json({ error: 'Failed to save research report.' });
    }
  });

  router.delete('/research/reports/:id', requireAuth, async (req: AuthRequest, res) => {
    const reportId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!reportId) {
      return res.status(400).json({ error: 'Report id is required.' });
    }
    try {
      const reports = await deleteUserSavedReport(req.dbUser!.id, reportId);
      return res.json({ reports });
    } catch {
      return res.status(500).json({ error: 'Failed to delete saved report.' });
    }
  });

  router.get('/research/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const settings = await getUserItachiResearchSettings(req.dbUser!.id);
      return res.json({ settings });
    } catch {
      return res.status(500).json({ error: 'Failed to load research appearance settings.' });
    }
  });

  router.put('/research/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const patch = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<ItachiResearchSettings>;
      const settings = await saveUserItachiResearchSettings(req.dbUser!.id, patch);
      return res.json({ settings });
    } catch {
      return res.status(500).json({ error: 'Failed to save research appearance settings.' });
    }
  });

  return router;
}
