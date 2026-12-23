/*
 * FAIZA SKYDIVE MODE — Authenticated REST & MCP Bridge Routes
 *
 * Adapted from Open Skydive (https://github.com/Anil-matcha/open-skydive), MIT License:
 * Copyright (c) 2026 Freefall contributors (original work, https://github.com/walidboulanouar/freefall)
 * Copyright (c) 2026 Open Skydive contributors
 * See src/services/skydive/OPEN_SKYDIVE_LICENSE.txt for the full license text.
 */

import express from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  DEFAULT_SKYDIVE_SETTINGS,
  type SkydiveMode,
  type SkydivePlatform,
  type SkydiveSettings,
} from '../types/skydive.ts';
import {
  controlSkydiveTask,
  disconnectCompanionById,
  getConnectedCompanionForUser,
  getLatestScreenshot,
  getUserElements,
  isCompanionConnected,
  resolveSkydiveConfirmation,
  startSkydiveTask,
  triggerEmergencyStop,
} from '../services/skydive/skydiveBridge.ts';
import {
  appendUserAuditLog,
  authenticateCompanionToken,
  clearUserAuditLogs,
  completeCompanionPairing,
  createPairingCode,
  getActivePairingCode,
  getUserSkydiveSettings,
  getUserSkydiveTask,
  indexCompanionOwner,
  listUserAuditLogs,
  listUserCompanions,
  listUserSkydiveTasks,
  revokeUserCompanion,
  saveUserSkydiveSettings,
  toPublicCompanion,
} from '../services/skydive/skydiveStore.ts';

const AVAILABLE_SKYDIVE_MODELS = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast Planner)', provider: 'Gemini' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', provider: 'Gemini' },
  { id: 'gemini-3.8-pro', label: 'Gemini 3.8 Pro (Complex Tasks)', provider: 'Gemini' },
];

const MCP_TOOLS = [
  {
    name: 'openskydive_observe',
    description: 'Return desktop companion connection status, non-secure visible elements, and screenshot availability (respects user consent).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'openskydive_run_task',
    description: 'Start a safe Open Skydive computer-use task in dry-run, guide, background, or drive mode.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Natural language desktop instruction' },
        mode: { type: 'string', enum: ['dry-run', 'guide', 'background', 'drive'] },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'openskydive_task_status',
    description: 'Check progress and action log of a Skydive task owned by the authenticated user.',
    inputSchema: {
      type: 'object',
      properties: { taskId: { type: 'string' } },
      required: ['taskId'],
    },
  },
  {
    name: 'openskydive_stop',
    description: 'Trigger immediate stop / emergency stop for active Skydive automation tasks.',
    inputSchema: {
      type: 'object',
      properties: { taskId: { type: 'string' } },
    },
  },
];

async function resolveMcpPrincipal(req: express.Request): Promise<{ userId: number; via: 'user' | 'companion' } | null> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  const companionId =
    typeof req.headers['x-skydive-companion-id'] === 'string'
      ? req.headers['x-skydive-companion-id'].trim()
      : '';

  if (companionId && bearer.startsWith('sd_')) {
    const companion = await authenticateCompanionToken(companionId, bearer);
    if (!companion) return null;
    return { userId: companion.userId, via: 'companion' };
  }

  if (bearer && !bearer.startsWith('sd_')) {
    try {
      const decoded = await adminAuth.verifyIdToken(bearer);
      const found = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.uid, decoded.uid))
        .limit(1);
      if (found.length) {
        return { userId: found[0].id, via: 'user' };
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function createSkydiveRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  router.get('/skydive/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`skydive-boot:${userId}`, 30, 60_000)) {
      return res.status(429).json({ error: 'Rate limit reached. Please wait briefly.' });
    }
    try {
      const [settings, companions, tasks, auditLogs] = await Promise.all([
        getUserSkydiveSettings(userId),
        listUserCompanions(userId),
        listUserSkydiveTasks(userId),
        listUserAuditLogs(userId),
      ]);
      const publicCompanions = companions.map((c) => toPublicCompanion(c, isCompanionConnected(c.id)));
      return res.json({
        settings: settings || DEFAULT_SKYDIVE_SETTINGS,
        companions: publicCompanions,
        activeCompanionConnected: publicCompanions.some((c) => c.connected),
        latestScreenshot: settings.allowScreenshots ? getLatestScreenshot(userId) : null,
        tasks,
        auditLogs,
        pairing: getActivePairingCode(userId),
        availableModels: AVAILABLE_SKYDIVE_MODELS,
        mcpEndpoint: '/api/skydive/mcp',
        wsEndpoint: '/ws/skydive',
        licenseNotice: 'MIT License — © 2026 Freefall contributors & Open Skydive contributors',
      });
    } catch {
      return res.status(500).json({ error: 'Could not load Skydive status.' });
    }
  });

  router.put('/skydive/settings', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`skydive-settings:${userId}`, 24, 60_000)) {
      return res.status(429).json({ error: 'Too many settings updates. Please slow down.' });
    }
    try {
      const patch = (req.body || {}) as Partial<SkydiveSettings>;
      const next = await saveUserSkydiveSettings(userId, patch);
      await appendUserAuditLog(userId, {
        action: 'settings.updated',
        mode: next.defaultMode,
        summary: `Updated settings (mode: ${next.defaultMode}, confirmEveryAction: ${next.confirmEveryAction}, cloudVisionConsent: ${next.cloudVisionConsent}).`,
      });
      return res.json({ settings: next });
    } catch {
      return res.status(500).json({ error: 'Failed to save Skydive settings.' });
    }
  });

  router.post('/skydive/pair/start', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`skydive-pair-start:${userId}`, 10, 60_000)) {
      return res.status(429).json({ error: 'Too many pairing requests. Please wait a minute.' });
    }
    const pairing = createPairingCode(userId);
    await appendUserAuditLog(userId, {
      action: 'pairing.code_created',
      summary: 'Generated one-time 6-character desktop companion pairing code (10 min expiry).',
    });
    return res.json({ pairing });
  });

  // Public exchange route strictly protected by single-use CSPRNG 6-char pairing code + IP rate limit
  router.post('/skydive/pair/complete', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`skydive-pair-complete:${ip}`, 8, 60_000)) {
      return res.status(429).json({ error: 'Too many pairing attempts. Try again later.' });
    }
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const name = typeof req.body?.name === 'string' ? req.body.name : 'Desktop Companion';
    const rawPlatform = typeof req.body?.platform === 'string' ? req.body.platform.toLowerCase() : 'windows';
    const platform: SkydivePlatform =
      rawPlatform === 'macos' || rawPlatform === 'linux' ? rawPlatform : 'windows';
    const capabilities = Array.isArray(req.body?.capabilities) ? req.body.capabilities : undefined;

    if (code.trim().length < 6) {
      return res.status(400).json({ error: 'Valid 6-character pairing code is required.' });
    }

    try {
      const result = await completeCompanionPairing({
        code,
        name,
        platform,
        capabilities,
        screenWidth: typeof req.body?.screenWidth === 'number' ? req.body.screenWidth : null,
        screenHeight: typeof req.body?.screenHeight === 'number' ? req.body.screenHeight : null,
      });
      if (!result) {
        return res.status(401).json({ error: 'Invalid or expired pairing code.' });
      }
      await indexCompanionOwner(result.companion.id, result.companion.userId);
      await appendUserAuditLog(result.companion.userId, {
        action: 'pairing.completed',
        companionId: result.companion.id,
        summary: `Paired desktop companion "${result.companion.name}" (${platform}).`,
      });
      return res.status(201).json({
        companion: toPublicCompanion(result.companion, false),
        token: result.rawToken,
        wsEndpoint: '/ws/skydive',
        mcpEndpoint: '/api/skydive/mcp',
      });
    } catch {
      return res.status(500).json({ error: 'Could not complete desktop pairing.' });
    }
  });

  router.delete('/skydive/companions/:id', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    const companionId = String(req.params.id || '').trim();
    if (!companionId) {
      return res.status(400).json({ error: 'Companion id is required.' });
    }
    const revoked = await revokeUserCompanion(userId, companionId);
    if (!revoked) {
      return res.status(404).json({ error: 'Companion not found.' });
    }
    disconnectCompanionById(companionId);
    await appendUserAuditLog(userId, {
      action: 'pairing.revoked',
      companionId,
      summary: `Revoked and disconnected desktop companion ${companionId}.`,
    });
    return res.json({ revoked: true });
  });

  router.post('/skydive/tasks', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`skydive-task:${userId}`, 15, 60_000)) {
      return res.status(429).json({ error: 'Task rate limit reached. Please wait briefly.' });
    }
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (prompt.length < 2) {
      return res.status(400).json({ error: 'Please describe the desktop task you want FAIZA SKYDIVE to plan.' });
    }
    const validModes: SkydiveMode[] = ['dry-run', 'guide', 'background', 'drive'];
    const mode = validModes.includes(req.body?.mode as SkydiveMode)
      ? (req.body.mode as SkydiveMode)
      : undefined;
    const boundAppName =
      typeof req.body?.boundAppName === 'string' ? req.body.boundAppName.trim().slice(0, 80) : null;

    try {
      const task = await startSkydiveTask({ userId, prompt, mode, boundAppName });
      return res.status(201).json({ task });
    } catch {
      return res.status(500).json({ error: 'Could not start Skydive task.' });
    }
  });

  router.get('/skydive/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    const taskId = String(req.params.id || '').trim();
    const task = await getUserSkydiveTask(userId, taskId);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ task });
  });

  router.post('/skydive/tasks/:id/control', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    const taskId = String(req.params.id || '').trim();
    const action = req.body?.action;
    if (!['pause', 'resume', 'stop', 'emergency_stop'].includes(action)) {
      return res.status(400).json({ error: 'Invalid control action.' });
    }
    const task = await controlSkydiveTask(userId, taskId, action);
    return res.json({ task });
  });

  router.post('/skydive/emergency-stop', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    await triggerEmergencyStop(userId, 'Emergency stop activated by user.');
    return res.json({ stopped: true });
  });

  router.post('/skydive/tasks/:id/confirm', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    const taskId = String(req.params.id || '').trim();
    const approved = Boolean(req.body?.approved);
    const resolved = resolveSkydiveConfirmation(userId, taskId, approved);
    if (!resolved) {
      return res.status(409).json({ error: 'No pending confirmation for this task.' });
    }
    return res.json({ resolved: true, approved });
  });

  router.delete('/skydive/audit', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    await clearUserAuditLogs(userId);
    return res.json({ cleared: true });
  });

  // Authenticated Open Skydive MCP JSON-RPC Bridge
  router.post('/skydive/mcp', async (req, res) => {
    const principal = await resolveMcpPrincipal(req);
    if (!principal) {
      return res.status(401).json({
        jsonrpc: '2.0',
        error: { code: -32001, message: 'Unauthorized: provide a valid Firebase Bearer token or paired companion credentials.' },
        id: req.body?.id ?? null,
      });
    }
    if (!checkRateLimit(`skydive-mcp:${principal.userId}`, 30, 60_000)) {
      return res.status(429).json({
        jsonrpc: '2.0',
        error: { code: -32002, message: 'MCP rate limit exceeded.' },
        id: req.body?.id ?? null,
      });
    }

    const { jsonrpc = '2.0', id = null, method, params } = req.body || {};

    if (method === 'initialize') {
      return res.json({
        jsonrpc,
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'faiza-open-skydive-mcp', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      });
    }

    if (method === 'tools/list') {
      return res.json({ jsonrpc, id, result: { tools: MCP_TOOLS } });
    }

    if (method === 'tools/call') {
      const toolName = typeof params?.name === 'string' ? params.name : '';
      const args = (params?.arguments && typeof params.arguments === 'object') ? params.arguments : {};

      if (toolName === 'openskydive_observe') {
        const settings = await getUserSkydiveSettings(principal.userId);
        const connected = getConnectedCompanionForUser(principal.userId);
        const elements = getUserElements(principal.userId).filter((el) => !el.secure);
        const payload = {
          connected: Boolean(connected),
          platform: connected?.platform || settings.platform,
          screenWidth: connected?.screenWidth ?? null,
          screenHeight: connected?.screenHeight ?? null,
          hasScreenshot: Boolean(settings.allowScreenshots && getLatestScreenshot(principal.userId)),
          cloudVisionConsent: settings.cloudVisionConsent,
          elementsCount: elements.length,
          elements: elements.slice(0, 30),
        };
        return res.json({
          jsonrpc,
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
        });
      }

      if (toolName === 'openskydive_run_task') {
        const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (prompt.length < 2) {
          return res.status(400).json({
            jsonrpc,
            id,
            error: { code: -32602, message: 'prompt is required.' },
          });
        }
        const validModes: SkydiveMode[] = ['dry-run', 'guide', 'background', 'drive'];
        const mode = validModes.includes(args.mode as SkydiveMode) ? (args.mode as SkydiveMode) : undefined;
        const task = await startSkydiveTask({ userId: principal.userId, prompt, mode });
        return res.json({
          jsonrpc,
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(task) }] },
        });
      }

      if (toolName === 'openskydive_task_status') {
        const taskId = typeof args.taskId === 'string' ? args.taskId : '';
        const task = await getUserSkydiveTask(principal.userId, taskId);
        if (!task) {
          return res.status(404).json({
            jsonrpc,
            id,
            error: { code: -32004, message: 'Task not found.' },
          });
        }
        return res.json({
          jsonrpc,
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(task) }] },
        });
      }

      if (toolName === 'openskydive_stop') {
        const taskId = typeof args.taskId === 'string' ? args.taskId : '';
        if (taskId) {
          await controlSkydiveTask(principal.userId, taskId, 'stop');
        } else {
          await triggerEmergencyStop(principal.userId, 'Stopped via MCP bridge.');
        }
        return res.json({
          jsonrpc,
          id,
          result: { content: [{ type: 'text', text: JSON.stringify({ stopped: true }) }] },
        });
      }

      return res.status(404).json({
        jsonrpc,
        id,
        error: { code: -32601, message: `Unknown MCP tool: ${toolName}` },
      });
    }

    return res.status(404).json({
      jsonrpc,
      id,
      error: { code: -32601, message: `Unsupported MCP method: ${String(method)}` },
    });
  });

  return router;
}
