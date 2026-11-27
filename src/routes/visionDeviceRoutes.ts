import express from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  createAgentPairing,
  createAutomationTask,
  emergencyStopAll,
  executeAutomationTask,
  listActionLogs,
  listAutomationTasks,
  listDeviceConnections,
  listUserPermissions,
  PERMISSION_CATALOG,
  revokeDeviceConnection,
  updateUserPermission,
} from '../services/deviceControlService.ts';
import {
  analyzeScreenFrame,
  listRecentScreenSessions,
  startScreenSession,
  updateScreenSession,
} from '../services/screenVisionService.ts';
import type { PermissionKey } from '../types/faiza.ts';

export function createVisionDeviceRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  // ---------------- Screen Vision Routes ----------------

  router.get('/vision/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessions = await listRecentScreenSessions(req.dbUser!.id);
      return res.json({ sessions });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load screen sessions.',
      });
    }
  });

  router.post('/vision/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const session = await startScreenSession(req.dbUser!.id, {
        captureSource:
          typeof req.body?.captureSource === 'string' ? req.body.captureSource : 'screen',
        captureMode: req.body?.captureMode,
        intervalSec: Number(req.body?.intervalSec),
      });
      return res.json({ session });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to start screen share session.',
      });
    }
  });

  router.patch('/vision/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const session = await updateScreenSession(req.dbUser!.id, req.params.id, {
        status: req.body?.status,
        captureMode: req.body?.captureMode,
        intervalSec:
          req.body?.intervalSec !== undefined ? Number(req.body.intervalSec) : undefined,
      });
      if (!session) {
        return res.status(404).json({ error: 'Screen share session not found.' });
      }
      return res.json({ session });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update screen session.',
      });
    }
  });

  router.post('/vision/analyze', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vision-analyze:${userId}`, 20, 60_000)) {
      return res
        .status(429)
        .json({ error: 'Screen Vision analysis rate limit reached. Please pause briefly.' });
    }
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    if (!imageBase64) {
      return res.status(400).json({ error: 'Captured frame imageBase64 is required.' });
    }

    const result = await analyzeScreenFrame(userId, {
      imageBase64,
      mimeType: typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/jpeg',
      prompt: typeof req.body?.prompt === 'string' ? req.body.prompt : undefined,
      sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined,
    });

    if (!result.success) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ analysis: result.analysis });
  });

  // ---------------- Device Control & Permissions Routes ----------------

  router.get('/device-control/permissions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const permissions = await listUserPermissions(req.dbUser!.id);
      return res.json({ permissions });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load permissions.',
      });
    }
  });

  router.put('/device-control/permissions/:key', requireAuth, async (req: AuthRequest, res) => {
    const key = req.params.key as PermissionKey;
    if (!PERMISSION_CATALOG.some((p) => p.permissionKey === key)) {
      return res.status(400).json({ error: 'Unknown permission key.' });
    }
    try {
      const updated = await updateUserPermission(req.dbUser!.id, key, {
        granted: typeof req.body?.granted === 'boolean' ? req.body.granted : undefined,
        requiresConfirmation:
          typeof req.body?.requiresConfirmation === 'boolean'
            ? req.body.requiresConfirmation
            : undefined,
      });
      return res.json({ permission: updated });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update permission.',
      });
    }
  });

  router.get('/device-control/devices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const devices = await listDeviceConnections(req.dbUser!.id);
      return res.json({ devices });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load device connections.',
      });
    }
  });

  router.post('/device-control/devices/pair', requireAuth, async (req: AuthRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const platform = req.body?.platform;
    if (!['WINDOWS', 'ANDROID', 'MACOS', 'LINUX'].includes(platform)) {
      return res
        .status(400)
        .json({ error: 'Platform must be WINDOWS, ANDROID, MACOS, or LINUX.' });
    }
    try {
      const paired = await createAgentPairing(req.dbUser!.id, {
        name: name || `${platform} Companion Agent`,
        platform,
      });
      return res.json(paired);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create agent pairing.',
      });
    }
  });

  router.delete('/device-control/devices/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const revoked = await revokeDeviceConnection(req.dbUser!.id, req.params.id);
      if (!revoked) {
        return res
          .status(404)
          .json({ error: 'Device agent not found or cannot be revoked.' });
      }
      return res.json({ revoked: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to revoke device agent.',
      });
    }
  });

  // ---------------- Automation Task Planning & Execution ----------------

  router.get('/device-control/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tasks = await listAutomationTasks(req.dbUser!.id);
      return res.json({ tasks });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load automation tasks.',
      });
    }
  });

  router.post('/device-control/tasks', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-create:${userId}`, 25, 60_000)) {
      return res.status(429).json({ error: 'Automation planning rate limit reached.' });
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : title;
    const rawSteps = Array.isArray(req.body?.steps) ? req.body.steps : [];
    if (!title || rawSteps.length === 0) {
      return res.status(400).json({ error: 'Task title and at least one step are required.' });
    }
    try {
      const task = await createAutomationTask(userId, {
        title,
        goal,
        steps: rawSteps.map((s: Record<string, unknown>) => ({
          actionType: String(s?.actionType || 'browser_navigate'),
          target: typeof s?.target === 'string' ? s.target : '',
          payload:
            s?.payload && typeof s.payload === 'object'
              ? (s.payload as Record<string, unknown>)
              : undefined,
        })),
      });
      return res.json({ task });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create automation task.',
      });
    }
  });

  router.post('/device-control/tasks/:id/execute', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-exec:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Automation execution rate limit reached.' });
    }
    try {
      const result = await executeAutomationTask(userId, req.params.id, {
        confirmed: Boolean(req.body?.confirmed),
      });
      if (!result.task) {
        return res.status(404).json({ error: result.blockedReason || 'Task not found.' });
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Automation execution failed.',
      });
    }
  });

  router.post('/device-control/emergency-stop', requireAuth, async (req: AuthRequest, res) => {
    try {
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 200)
          : 'User triggered Emergency Stop';
      const result = await emergencyStopAll(req.dbUser!.id, reason);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Emergency stop failed.',
      });
    }
  });

  router.get('/device-control/logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const limit = Number(req.query.limit) || 60;
      const logs = await listActionLogs(req.dbUser!.id, limit);
      return res.json({ logs });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load action audit logs.',
      });
    }
  });

  return router;
}
