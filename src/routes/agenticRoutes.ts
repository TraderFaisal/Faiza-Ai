import { Router, type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { testDeepSeekConnectivity } from '../services/agentic/deepseekEngine.ts';
import {
  cancelAgenticTask,
  createPlannedAgenticTask,
  getAgenticSystemStatus,
  pauseAgenticTask,
  resolveStepApproval,
  runAgenticTaskLoop,
  subscribeToAgenticTask,
} from '../services/agentic/executionEngine.ts';
import {
  deleteAgenticTaskRecord,
  getAgenticTaskFull,
  listAgenticTasksForUser,
} from '../services/agentic/persistence.ts';
import { listAgenticToolMetas } from '../services/agentic/toolRegistry.ts';
import type { AgenticBudgetConfig } from '../types/agentic.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createAgenticRouter(
  checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean
): Router {
  const router = Router();

  router.get('/agentic/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const status = await getAgenticSystemStatus(req.dbUser!.id);
      return res.json({
        ...status,
        tools: listAgenticToolMetas(),
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load agentic status.' });
    }
  });

  router.get('/agentic/tools', requireAuth, (_req: AuthRequest, res: Response) => {
    return res.json({ tools: listAgenticToolMetas() });
  });

  router.post('/agentic/test-deepseek', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!checkRateLimit(`agentic_test_${req.dbUser!.id}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Too many connectivity checks. Wait a minute.' });
    }
    try {
      const result = await testDeepSeekConnectivity(req.dbUser!.id);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Test failed.' });
    }
  });

  router.get('/agentic/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 25));
      const tasks = await listAgenticTasksForUser(req.dbUser!.id, limit);
      return res.json({ tasks });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list agentic tasks.' });
    }
  });

  router.get('/agentic/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    try {
      const task = await getAgenticTaskFull(req.dbUser!.id, id);
      if (!task) return res.status(404).json({ error: 'Agentic task not found.' });
      return res.json({ task });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load task.' });
    }
  });

  router.post('/agentic/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`agentic_create_${userId}`, 15, 60_000)) {
      return res.status(429).json({ error: 'Too many agentic tasks started recently. Please wait a moment.' });
    }
    const objective = typeof req.body?.objective === 'string' ? req.body.objective.trim() : '';
    if (objective.length < 4) {
      return res.status(400).json({ error: 'Please describe your task objective (at least 4 characters).' });
    }
    const budget = (req.body?.budget || {}) as Partial<AgenticBudgetConfig>;
    const autoStart = req.body?.autoStart !== false;

    try {
      const task = await createPlannedAgenticTask({ userId, objective, budget });
      if (autoStart) {
        void runAgenticTaskLoop(userId, task.id, {
          maxParallelReadOnly: budget.maxParallelReadOnly,
        });
      }
      return res.status(201).json({ task, started: autoStart });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create agentic task.' });
    }
  });

  router.post('/agentic/tasks/:id/start', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    const existing = await getAgenticTaskFull(req.dbUser!.id, id);
    if (!existing) return res.status(404).json({ error: 'Task not found.' });
    void runAgenticTaskLoop(req.dbUser!.id, id);
    return res.json({ task: existing, started: true });
  });

  router.post('/agentic/tasks/:id/pause', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    const task = await pauseAgenticTask(req.dbUser!.id, id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ task });
  });

  router.post('/agentic/tasks/:id/resume', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    const existing = await getAgenticTaskFull(req.dbUser!.id, id);
    if (!existing) return res.status(404).json({ error: 'Task not found.' });
    void runAgenticTaskLoop(req.dbUser!.id, id);
    return res.json({ task: existing, resumed: true });
  });

  const handleStop = async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    const task = await cancelAgenticTask(req.dbUser!.id, id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ task });
  };
  router.post('/agentic/tasks/:id/stop', requireAuth, handleStop);
  router.post('/agentic/tasks/:id/cancel', requireAuth, handleStop);

  router.post('/agentic/tasks/:id/steps/:stepId/approve', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    const stepId = String(req.params.stepId || '');
    if (!UUID_REGEX.test(id) || !UUID_REGEX.test(stepId)) {
      return res.status(400).json({ error: 'Invalid task or step ID.' });
    }
    const task = await resolveStepApproval(req.dbUser!.id, id, stepId, 'approve');
    if (!task) return res.status(404).json({ error: 'Task or step not found.' });
    return res.json({ task });
  });

  router.post('/agentic/tasks/:id/steps/:stepId/reject', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    const stepId = String(req.params.stepId || '');
    if (!UUID_REGEX.test(id) || !UUID_REGEX.test(stepId)) {
      return res.status(400).json({ error: 'Invalid task or step ID.' });
    }
    const task = await resolveStepApproval(req.dbUser!.id, id, stepId, 'reject');
    if (!task) return res.status(404).json({ error: 'Task or step not found.' });
    return res.json({ task });
  });

  router.get('/agentic/tasks/:id/stream', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    const task = await getAgenticTaskFull(req.dbUser!.id, id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'snapshot', taskId: id, task, timestamp: new Date().toISOString() })}\n\n`);

    const unsubscribe = subscribeToAgenticTask(id, (ev) => {
      try {
        res.write(`data: ${JSON.stringify(ev)}\n\n`);
      } catch {
        // ignore broken pipe
      }
    });

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // ignore
      }
    }, 15_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
      try {
        res.end();
      } catch {
        // ignore
      }
    });
  });

  router.delete('/agentic/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_REGEX.test(id)) return res.status(400).json({ error: 'Invalid task ID.' });
    await cancelAgenticTask(req.dbUser!.id, id);
    const deleted = await deleteAgenticTaskRecord(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ deleted: true, id });
  });

  return router;
}
