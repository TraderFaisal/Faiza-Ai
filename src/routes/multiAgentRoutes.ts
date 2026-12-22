import { Router, type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import type { FaizaPersonalityMode } from '../types/faiza.ts';
import type { MultiAgentDispatchMode } from '../types/multiAgent.ts';
import { AGENT_ROLE_DEFINITIONS } from '../services/multiAgent/agents.ts';
import {
  cancelMultiAgentRun,
  getLiveActiveRun,
  resolveMultiAgentConfirmation,
  retryMultiAgentSubtask,
  startMultiAgentRun,
} from '../services/multiAgent/orchestrator.ts';
import {
  getUserMultiAgentRun,
  getUserMultiAgentUsageSummary,
  listUserMultiAgentRuns,
} from '../services/multiAgent/persistence.ts';
import { DEFAULT_MULTI_AGENT_BUDGET, sanitizeBudgetConfig } from '../services/multiAgent/protocol.ts';
import { getMultiAgentProviderAvailability } from '../services/multiAgent/providerHub.ts';

const VALID_PERSONALITIES = new Set<FaizaPersonalityMode>([
  'normal',
  'girlfriend',
  'savage',
  'islamic',
  'business',
  'jinn',
  'ultron',
  'doctor',
]);

const VALID_DISPATCH_MODES = new Set<MultiAgentDispatchMode>(['auto', 'force_team', 'direct']);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createMultiAgentRouter(
  checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean
): Router {
  const router = Router();

  router.get('/agents/catalog', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const providers = await getMultiAgentProviderAvailability();
      const agents = Object.values(AGENT_ROLE_DEFINITIONS).map((def) => ({
        id: def.id,
        name: def.name,
        shortRole: def.shortRole,
        description: def.description,
        accentHex: def.accentHex,
        preferredProvider: def.preferredProvider,
        preferredModelTier: def.preferredModelTier,
        defaultGeminiModel: def.defaultGeminiModel,
        defaultOpenRouterModel: def.defaultOpenRouterModel,
        maxRetries: def.maxRetries,
        timeoutMs: def.timeoutMs,
        toolPermissions: def.toolPermissions,
      }));
      return res.json({
        agents,
        providers,
        defaultBudget: DEFAULT_MULTI_AGENT_BUDGET,
      });
    } catch (err) {
      console.error('Error loading agent catalog:', err);
      return res.status(500).json({ error: 'Failed to load multi-agent catalog.' });
    }
  });

  router.get('/agents/usage', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const summary = await getUserMultiAgentUsageSummary(userId);
      return res.json({ summary });
    } catch (err) {
      console.error('Error fetching agent usage summary:', err);
      return res.status(500).json({ error: 'Failed to fetch multi-agent usage.' });
    }
  });

  router.get('/agents/runs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const limit = Number(req.query.limit) || 20;
      const runs = await listUserMultiAgentRuns(userId, limit);
      return res.json({ runs });
    } catch (err) {
      console.error('Error listing multi-agent runs:', err);
      return res.status(500).json({ error: 'Failed to list multi-agent runs.' });
    }
  });

  router.get('/agents/runs/:runId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const runId = String(req.params.runId || '').trim();
      if (!UUID_REGEX.test(runId)) {
        return res.status(400).json({ error: 'Invalid run ID format.' });
      }
      const live = getLiveActiveRun(userId, runId);
      if (live) {
        return res.json({ run: live });
      }
      const run = await getUserMultiAgentRun(userId, runId);
      if (!run) {
        return res.status(404).json({ error: 'Multi-agent run not found.' });
      }
      return res.json({ run });
    } catch (err) {
      console.error('Error fetching multi-agent run:', err);
      return res.status(500).json({ error: 'Failed to load multi-agent run.' });
    }
  });

  router.post('/agents/runs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`agents_run:${userId}`, 12, 60_000)) {
        return res
          .status(429)
          .json({ error: 'Too many multi-agent tasks started. Please wait a moment.' });
      }

      const body = (req.body || {}) as {
        prompt?: unknown;
        dispatchMode?: unknown;
        activePersonality?: unknown;
        budget?: Record<string, unknown>;
        awaitCompletion?: unknown;
      };

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt || prompt.length < 2) {
        return res.status(400).json({ error: 'Please provide a task prompt.' });
      }
      if (prompt.length > 8_000) {
        return res.status(400).json({ error: 'Task prompt is too long (max 8000 characters).' });
      }

      const dispatchMode: MultiAgentDispatchMode =
        typeof body.dispatchMode === 'string' &&
        VALID_DISPATCH_MODES.has(body.dispatchMode as MultiAgentDispatchMode)
          ? (body.dispatchMode as MultiAgentDispatchMode)
          : 'auto';

      const activePersonality: FaizaPersonalityMode =
        typeof body.activePersonality === 'string' &&
        VALID_PERSONALITIES.has(body.activePersonality as FaizaPersonalityMode)
          ? (body.activePersonality as FaizaPersonalityMode)
          : 'normal';

      const budget = sanitizeBudgetConfig(body.budget);
      const awaitCompletion = body.awaitCompletion === true;

      const run = await startMultiAgentRun({
        userId,
        prompt,
        dispatchMode,
        activePersonality,
        budget,
        awaitCompletion,
      });

      return res.status(awaitCompletion ? 200 : 202).json({ run });
    } catch (err) {
      console.error('Error starting multi-agent run:', err);
      return res.status(500).json({ error: 'Failed to start multi-agent run.' });
    }
  });

  router.post('/agents/runs/:runId/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const runId = String(req.params.runId || '').trim();
      if (!UUID_REGEX.test(runId)) {
        return res.status(400).json({ error: 'Invalid run ID format.' });
      }
      const cancelled = cancelMultiAgentRun(userId, runId);
      if (!cancelled) {
        const existing = await getUserMultiAgentRun(userId, runId);
        if (!existing) return res.status(404).json({ error: 'Multi-agent run not found.' });
        return res.json({ cancelled: false, status: existing.status });
      }
      return res.json({ cancelled: true, status: 'CANCELLED' });
    } catch (err) {
      console.error('Error cancelling multi-agent run:', err);
      return res.status(500).json({ error: 'Failed to cancel multi-agent run.' });
    }
  });

  router.post('/agents/runs/:runId/confirm', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const runId = String(req.params.runId || '').trim();
      if (!UUID_REGEX.test(runId)) {
        return res.status(400).json({ error: 'Invalid run ID format.' });
      }
      const body = (req.body || {}) as { taskId?: unknown; approved?: unknown };
      const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
      if (!taskId || typeof body.approved !== 'boolean') {
        return res.status(400).json({ error: 'taskId and boolean approved are required.' });
      }
      const resolved = resolveMultiAgentConfirmation(userId, runId, taskId, body.approved);
      if (!resolved) {
        return res.status(404).json({ error: 'No pending confirmation found for that task.' });
      }
      return res.json({ resolved: true, taskId, approved: body.approved });
    } catch (err) {
      console.error('Error resolving agent confirmation:', err);
      return res.status(500).json({ error: 'Failed to resolve confirmation.' });
    }
  });

  router.post(
    '/agents/runs/:runId/tasks/:taskId/retry',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = req.dbUser!.id;
        const runId = String(req.params.runId || '').trim();
        const taskId = String(req.params.taskId || '').trim();
        if (!UUID_REGEX.test(runId) || !/^[a-z0-9_-]{1,32}$/i.test(taskId)) {
          return res.status(400).json({ error: 'Invalid runId or taskId.' });
        }
        if (!checkRateLimit(`agents_retry:${userId}`, 15, 60_000)) {
          return res.status(429).json({ error: 'Retry rate limit exceeded.' });
        }
        const existing = await getUserMultiAgentRun(userId, runId);
        if (!existing) {
          return res.status(404).json({ error: 'Multi-agent run not found.' });
        }
        const updated = await retryMultiAgentSubtask({
          userId,
          runSnapshot: existing,
          taskId,
        });
        return res.json({ run: updated });
      } catch (err) {
        console.error('Error retrying multi-agent task:', err);
        return res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to retry subtask.',
        });
      }
    }
  );

  return router;
}
