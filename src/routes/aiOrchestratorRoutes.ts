import { Router, type Response } from 'express';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { recordAdminAction } from '../services/licensing/licenseEngine.ts';
import {
  getOrchestratorStatusSnapshot,
  resetProviderHealth,
  testAllConfiguredProviders,
  testSingleProvider,
} from '../services/aiOrchestrator/orchestrator.ts';
import {
  deleteCustomProviderRecord,
  saveCustomProviderRecord,
  updateOrchestratorConfig,
} from '../services/aiOrchestrator/providerRegistry.ts';

export function createAiOrchestratorRouter(): Router {
  const router = Router();

  /**
   * GET /api/ai-orchestrator/status
   * Returns provider registry, health dashboard, circuit states, and live failover logs.
   * ZERO secret API keys are ever returned.
   */
  router.get('/status', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const status = await getOrchestratorStatusSnapshot();
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI orchestrator status.' });
    }
  });

  /**
   * PUT /api/ai-orchestrator/config
   * Updates failover priority, retry limits, timeout, cooldown, routing strategy, and per-provider overrides.
   */
  router.put('/config', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const updated = await updateOrchestratorConfig({
        autoFailoverEnabled:
          typeof body.autoFailoverEnabled === 'boolean' ? body.autoFailoverEnabled : undefined,
        autoModelSelection:
          typeof body.autoModelSelection === 'boolean' ? body.autoModelSelection : undefined,
        routingStrategy:
          typeof body.routingStrategy === 'string' ? (body.routingStrategy as never) : undefined,
        providerPriority: Array.isArray(body.providerPriority)
          ? (body.providerPriority.filter((p) => typeof p === 'string') as string[])
          : undefined,
        primaryProvider: typeof body.primaryProvider === 'string' ? body.primaryProvider : undefined,
        fallbackProvider: typeof body.fallbackProvider === 'string' ? body.fallbackProvider : undefined,
        maxRetriesPerModel:
          body.maxRetriesPerModel !== undefined ? Number(body.maxRetriesPerModel) : undefined,
        maxProviderAttempts:
          body.maxProviderAttempts !== undefined ? Number(body.maxProviderAttempts) : undefined,
        timeoutMs: body.timeoutMs !== undefined ? Number(body.timeoutMs) : undefined,
        cooldownSeconds:
          body.cooldownSeconds !== undefined ? Number(body.cooldownSeconds) : undefined,
        circuitFailureThreshold:
          body.circuitFailureThreshold !== undefined ? Number(body.circuitFailureThreshold) : undefined,
        defaultConcurrencyLimit:
          body.defaultConcurrencyLimit !== undefined ? Number(body.defaultConcurrencyLimit) : undefined,
        providers:
          body.providers && typeof body.providers === 'object'
            ? (body.providers as Record<string, Record<string, unknown>>)
            : undefined,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'AI_ORCHESTRATOR_CONFIG_UPDATED',
        ipAddress: req.clientIp,
        details: {
          autoFailoverEnabled: updated.autoFailoverEnabled,
          routingStrategy: updated.routingStrategy,
          primaryProvider: updated.primaryProvider,
          fallbackProvider: updated.fallbackProvider,
          priorityCount: updated.providerPriority.length,
        },
      });

      const snapshot = await getOrchestratorStatusSnapshot();
      res.json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid orchestrator configuration.' });
    }
  });

  /**
   * POST /api/ai-orchestrator/providers/:providerId/toggle
   */
  router.post('/providers/:providerId/toggle', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const providerId = String(req.params.providerId || '').trim();
      const enabled = req.body?.enabled !== false;
      if (!providerId) return res.status(400).json({ error: 'Provider ID required.' });
      await updateOrchestratorConfig({
        providers: {
          [providerId]: { enabled },
        },
      });
      res.json(await getOrchestratorStatusSnapshot());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to toggle provider.' });
    }
  });

  /**
   * POST /api/ai-orchestrator/providers/:providerId/reset-health
   */
  router.post('/providers/:providerId/reset-health', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const providerId = String(req.params.providerId || '').trim();
      if (!providerId) return res.status(400).json({ error: 'Provider ID required.' });
      resetProviderHealth(providerId);
      res.json(await getOrchestratorStatusSnapshot());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset provider health.' });
    }
  });

  /**
   * POST /api/ai-orchestrator/providers/:providerId/test
   */
  router.post('/providers/:providerId/test', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const providerId = String(req.params.providerId || '').trim();
      if (!providerId) return res.status(400).json({ error: 'Provider ID required.' });
      const result = await testSingleProvider(providerId);
      res.json({ result, status: await getOrchestratorStatusSnapshot() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Provider test failed.' });
    }
  });

  /**
   * POST /api/ai-orchestrator/test-all
   */
  router.post('/test-all', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const results = await testAllConfiguredProviders();
      res.json({ results, status: await getOrchestratorStatusSnapshot() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to test all providers.' });
    }
  });

  /**
   * POST /api/ai-orchestrator/custom-providers
   * Creates a custom OpenAI-compatible provider with encrypted API key storage and SSRF validation.
   */
  router.post('/custom-providers', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const record = await saveCustomProviderRecord({
        label: String(b.label || ''),
        baseUrl: String(b.baseUrl || ''),
        defaultModel: String(b.defaultModel || ''),
        fallbackModels: Array.isArray(b.fallbackModels)
          ? b.fallbackModels.filter((m): m is string => typeof m === 'string')
          : undefined,
        apiKey: typeof b.apiKey === 'string' ? b.apiKey : undefined,
        enabled: b.enabled !== false,
        capabilities: b.capabilities && typeof b.capabilities === 'object' ? (b.capabilities as never) : undefined,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'AI_CUSTOM_PROVIDER_ADDED',
        ipAddress: req.clientIp,
        details: { id: record.id, label: record.label, baseUrl: record.baseUrl, model: record.defaultModel },
      });

      res.status(201).json({
        provider: { ...record, apiKeyEncrypted: undefined },
        status: await getOrchestratorStatusSnapshot(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add custom provider.' });
    }
  });

  /**
   * PATCH /api/ai-orchestrator/custom-providers/:id
   */
  router.patch('/custom-providers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const id = String(req.params.id || '');
      const record = await saveCustomProviderRecord({
        id,
        label: String(b.label || 'Custom Provider'),
        baseUrl: String(b.baseUrl || ''),
        defaultModel: String(b.defaultModel || ''),
        fallbackModels: Array.isArray(b.fallbackModels)
          ? b.fallbackModels.filter((m): m is string => typeof m === 'string')
          : undefined,
        apiKey: typeof b.apiKey === 'string' && b.apiKey.trim() ? b.apiKey : undefined,
        enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
        capabilities: b.capabilities && typeof b.capabilities === 'object' ? (b.capabilities as never) : undefined,
      });
      res.json({
        provider: { ...record, apiKeyEncrypted: undefined },
        status: await getOrchestratorStatusSnapshot(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update custom provider.' });
    }
  });

  /**
   * DELETE /api/ai-orchestrator/custom-providers/:id
   */
  router.delete('/custom-providers/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await deleteCustomProviderRecord(String(req.params.id || ''));
      if (!deleted) return res.status(404).json({ error: 'Custom provider not found.' });
      res.json({ deleted: true, status: await getOrchestratorStatusSnapshot() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete custom provider.' });
    }
  });

  return router;
}
