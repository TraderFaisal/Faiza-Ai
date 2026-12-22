import { Router, type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  getUltronProviderHealth,
  hasActiveManagedGeminiKey,
  testUltronProviderConnection,
  validateOllamaBaseUrl,
} from '../services/ultron/omniRoute.ts';
import {
  ULTRON_AGENT_CATALOG,
  cancelUltronRun,
  executeUltronRun,
  resolveUltronConfirmation,
} from '../services/ultron/orchestrator.ts';
import {
  getUserUltronConfig,
  getUserUltronKeyStatuses,
  listUserUltronToolAudits,
  saveUserUltronConfig,
  setUserUltronApiKey,
} from '../services/ultron/store.ts';
import { ULTRON_TOOL_CATALOG, executeUltronTool } from '../services/ultron/toolRegistry.ts';
import type {
  UltronConcreteProviderId,
  UltronModeConfig,
  UltronSecretProviderId,
  UltronToolId,
} from '../types/ultron.ts';

const VALID_SECRET_PROVIDERS = new Set<UltronSecretProviderId>(['groq', 'gemini', 'openrouter', 'ollama']);
const VALID_TEST_PROVIDERS = new Set<UltronConcreteProviderId>(['groq', 'gemini', 'openrouter', 'ollama']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createUltronRouter(
  checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean
): Router {
  const router = Router();

  router.get('/ultron/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const managedGeminiActive = await hasActiveManagedGeminiKey();
      const [providers, keyStatuses, config] = await Promise.all([
        getUltronProviderHealth(userId),
        getUserUltronKeyStatuses(userId, { managedGeminiActive }),
        getUserUltronConfig(userId),
      ]);
      return res.json({
        agents: ULTRON_AGENT_CATALOG,
        tools: ULTRON_TOOL_CATALOG,
        providers,
        keyStatuses,
        config,
        platformCapabilities: {
          webVoiceRecognition: 'Uses browser / WebView Speech Recognition + FAIZA TTS streaming when supported.',
          offlineWakeWordOnAndroid: 'Not bundled offline in this web/Capacitor build; use the mic button or hands-free listening.',
          windowsPcControl: 'Disabled directly on Web/Android; requires an optional separate local Windows companion service.',
          shellExecution: 'Arbitrary shell execution is disabled by design; only allowlisted tools run.',
        },
      });
    } catch (err) {
      console.error('OpenUltron status error:', err);
      return res.status(500).json({ error: 'Failed to load OpenUltron status.' });
    }
  });

  router.get('/ultron/config', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const managedGeminiActive = await hasActiveManagedGeminiKey();
      const [config, keyStatuses] = await Promise.all([
        getUserUltronConfig(userId),
        getUserUltronKeyStatuses(userId, { managedGeminiActive }),
      ]);
      return res.json({ config, keyStatuses });
    } catch {
      return res.status(500).json({ error: 'Failed to fetch OpenUltron config.' });
    }
  });

  router.put('/ultron/config', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ultron_cfg:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Too many config updates. Please pause briefly.' });
      }
      const patch = (req.body || {}) as Partial<UltronModeConfig>;
      if (typeof patch.ollamaBaseUrl === 'string' && patch.ollamaBaseUrl.trim()) {
        if (!validateOllamaBaseUrl(patch.ollamaBaseUrl)) {
          return res.status(400).json({
            error:
              'Invalid Ollama base URL. Provide an HTTPS URL (local HTTP loopback requires ALLOW_LOCAL_OLLAMA=true).',
          });
        }
      }
      const config = await saveUserUltronConfig(userId, patch);
      return res.json({ config });
    } catch {
      return res.status(500).json({ error: 'Failed to save Ultron config.' });
    }
  });

  router.put('/ultron/keys', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ultron_keys:${userId}`, 15, 60_000)) {
        return res.status(429).json({ error: 'Too many key updates. Please wait a moment.' });
      }
      const provider = typeof req.body?.provider === 'string' ? req.body.provider.trim().toLowerCase() : '';
      const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      if (!VALID_SECRET_PROVIDERS.has(provider as UltronSecretProviderId)) {
        return res.status(400).json({ error: 'Invalid provider. Choose groq, gemini, openrouter, or ollama.' });
      }
      if (apiKey.length > 500) {
        return res.status(400).json({ error: 'API key or URL is too long.' });
      }
      if (provider === 'ollama' && apiKey && !validateOllamaBaseUrl(apiKey)) {
        return res.status(400).json({
          error:
            'Invalid Ollama endpoint URL. Use HTTPS (or local HTTP only when ALLOW_LOCAL_OLLAMA=true).',
        });
      }
      await setUserUltronApiKey(userId, provider as UltronSecretProviderId, apiKey);
      const managedGeminiActive = await hasActiveManagedGeminiKey();
      const [keyStatuses, providers] = await Promise.all([
        getUserUltronKeyStatuses(userId, { managedGeminiActive }),
        getUltronProviderHealth(userId),
      ]);
      return res.json({ keyStatuses, providers });
    } catch {
      return res.status(500).json({ error: 'Failed to update provider key.' });
    }
  });

  router.post('/ultron/providers/test', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ultron_test:${userId}`, 12, 60_000)) {
        return res.status(429).json({ error: 'Too many connection tests. Please wait a moment.' });
      }
      const provider = typeof req.body?.provider === 'string' ? req.body.provider.trim().toLowerCase() : '';
      if (!VALID_TEST_PROVIDERS.has(provider as UltronConcreteProviderId)) {
        return res.status(400).json({ error: 'Invalid provider. Choose groq, gemini, openrouter, or ollama.' });
      }
      const model = typeof req.body?.model === 'string' ? req.body.model.trim().slice(0, 120) : undefined;
      const draftApiKey =
        typeof req.body?.apiKey === 'string' && req.body.apiKey.trim().length <= 500
          ? req.body.apiKey.trim()
          : undefined;
      const result = await testUltronProviderConnection({
        userId,
        provider: provider as UltronConcreteProviderId,
        model,
        draftApiKey,
      });
      return res.status(result.ok ? 200 : 200).json(result);
    } catch {
      return res.status(500).json({ error: 'Connection test failed unexpectedly.' });
    }
  });

  router.get('/ultron/audit', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const limit = Number(req.query.limit) || 25;
      const entries = await listUserUltronToolAudits(userId, limit);
      return res.json({ entries });
    } catch {
      return res.status(500).json({ error: 'Failed to load Ultron audit logs.' });
    }
  });

  router.post('/ultron/tools/execute', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ultron_tool:${userId}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Tool execution rate limit reached.' });
      }
      const toolId = typeof req.body?.toolId === 'string' ? req.body.toolId.trim() : '';
      const input =
        req.body?.input && typeof req.body.input === 'object' && !Array.isArray(req.body.input)
          ? (req.body.input as Record<string, unknown>)
          : {};
      const confirmed = req.body?.confirmed === true;
      const config = await getUserUltronConfig(userId);
      const result = await executeUltronTool({
        userId,
        config,
        toolId: toolId as UltronToolId,
        input,
        confirmed,
      });
      if (result.requiresConfirmation) {
        return res.status(202).json(result);
      }
      if (result.blocked) {
        return res.status(403).json(result);
      }
      return res.status(result.ok ? 200 : 400).json(result);
    } catch {
      return res.status(500).json({ error: 'Tool execution failed.' });
    }
  });

  router.post('/ultron/run', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`ultron_run:${userId}`, 15, 60_000)) {
      return res.status(429).json({ error: 'Ultron run rate limit reached. Please pause briefly.' });
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length < 1) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }
    if (prompt.length > 8_000) {
      return res.status(400).json({ error: 'Prompt is too long (max 8,000 characters).' });
    }

    const rawMode = req.body?.mode;
    const mode: 'auto' | 'single' | 'multi_agent' =
      rawMode === 'single' || rawMode === 'multi_agent' ? rawMode : 'auto';
    const imageDataUrl =
      typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.startsWith('data:image/')
        ? req.body.imageDataUrl
        : undefined;
    const conversationContext =
      typeof req.body?.conversationContext === 'string'
        ? req.body.conversationContext.slice(0, 2000)
        : undefined;

    const config = await getUserUltronConfig(userId);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (event: unknown) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    };

    let activeRunId = '';
    res.on('close', () => {
      if (activeRunId && !res.writableEnded) {
        cancelUltronRun(userId, activeRunId);
      }
    });

    try {
      await executeUltronRun({
        userId,
        prompt,
        config,
        mode,
        imageDataUrl,
        conversationContext,
        emit: (event) => {
          if (event.type === 'run_started') activeRunId = event.runId;
          writeEvent(event);
        },
      });
    } catch (err) {
      writeEvent({
        type: 'error',
        message: err instanceof Error ? err.message : 'Ultron run failed unexpectedly.',
      });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  router.post('/ultron/runs/:runId/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const runId = String(req.params.runId || '').trim();
    if (!UUID_RE.test(runId)) {
      return res.status(400).json({ error: 'Invalid run ID format.' });
    }
    const cancelled = cancelUltronRun(userId, runId);
    return res.json({ cancelled });
  });

  router.post('/ultron/runs/:runId/confirm', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const runId = String(req.params.runId || '').trim();
    const confirmationId =
      typeof req.body?.confirmationId === 'string' ? req.body.confirmationId.trim() : '';
    const approved = req.body?.approved === true;
    if (!UUID_RE.test(runId) || !confirmationId) {
      return res.status(400).json({ error: 'Invalid run ID or confirmation ID.' });
    }
    const resolved = resolveUltronConfirmation(userId, runId, confirmationId, approved);
    return res.json({ resolved, approved });
  });

  return router;
}
