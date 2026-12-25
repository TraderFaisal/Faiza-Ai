import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  executeOrchestratedCompletion,
  executeOrchestratedStream,
  executeToolWithIdempotency,
  selectOrderedProviders,
} from '../src/services/aiOrchestrator/orchestrator.ts';
import {
  getBuiltInProviders,
  getDefaultOrchestratorConfig,
  validateSafeProviderUrl,
} from '../src/services/aiOrchestrator/providerRegistry.ts';
import { classifyProviderError } from '../src/services/aiOrchestrator/errorClassifier.ts';
import {
  getProviderRuntimeStats,
  isProviderEligibleNow,
  resetAllOrchestratorMetricsForTests,
} from '../src/services/aiOrchestrator/healthMonitor.ts';
import type {
  OrchestratorConfig,
  ProviderDescriptor,
} from '../src/types/aiOrchestrator.ts';

function makeConfig(overrides: Partial<OrchestratorConfig> = {}): OrchestratorConfig {
  return {
    ...getDefaultOrchestratorConfig(),
    routingStrategy: 'priority',
    autoFailoverEnabled: true,
    maxRetriesPerModel: 0,
    maxProviderAttempts: 8,
    cooldownSeconds: 60,
    circuitFailureThreshold: 3,
    ...overrides,
  };
}

function makeProviders(ids: string[]): ProviderDescriptor[] {
  const builtIns = getBuiltInProviders();
  return ids.map((id) => {
    const found = builtIns.find((p) => p.id === id);
    assert.ok(found, `Expected built-in provider ${id}`);
    return found;
  });
}

async function resolveFakeKeys(descriptor: ProviderDescriptor) {
  return [
    {
      label: `${descriptor.id}-test-key`,
      source: 'env' as const,
      apiKey: `test-key-${descriptor.id}`,
    },
  ];
}

describe('Universal AI Orchestrator & Automatic Failover Engine', () => {
  beforeEach(() => {
    resetAllOrchestratorMetricsForTests();
  });

  it('fails over from Gemini 429 rate limit to DeepSeek and succeeds', async () => {
    const providers = makeProviders(['gemini', 'deepseek', 'freemodel']);
    const called: string[] = [];

    const result = await executeOrchestratedCompletion(
      {
        module: 'chat',
        systemInstruction: 'You are FAIZA.',
        messages: [{ role: 'user', content: 'Hello FAIZA' }],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek', 'freemodel'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor, model }) => {
          called.push(`${descriptor.id}:${model}`);
          if (descriptor.id === 'gemini') {
            const err = new Error('Resource exhausted') as Error & { status: number };
            err.status = 429;
            throw err;
          }
          return {
            text: 'Answered by DeepSeek',
            toolCalls: [],
            promptTokens: 12,
            completionTokens: 8,
            totalTokens: 20,
            latencyMs: 10,
          };
        },
        sleep: async () => {},
      }
    );

    assert.equal(result.provider, 'deepseek');
    assert.equal(result.text, 'Answered by DeepSeek');
    assert.equal(result.failoverUsed, true);
    assert.equal(called[0].startsWith('gemini:'), true);
    assert.equal(called[1].startsWith('deepseek:'), true);
    assert.equal(getProviderRuntimeStats('gemini').circuitState, 'OPEN');
    assert.equal(getProviderRuntimeStats('gemini').rateLimitHits, 1);
  });

  it('fails over from Gemini 500 server error to FreeModel and succeeds', async () => {
    const providers = makeProviders(['gemini', 'freemodel', 'openrouter']);
    const result = await executeOrchestratedCompletion(
      {
        module: 'research',
        systemInstruction: 'You are FAIZA Research.',
        messages: [{ role: 'user', content: 'Summarize today news' }],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'freemodel', 'openrouter'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor }) => {
          if (descriptor.id === 'gemini') {
            const err = new Error('Internal server error') as Error & { status: number };
            err.status = 500;
            throw err;
          }
          if (descriptor.id === 'freemodel') {
            return {
              text: 'Answered by FreeModel',
              toolCalls: [],
              promptTokens: 10,
              completionTokens: 10,
              totalTokens: 20,
              latencyMs: 10,
            };
          }
          throw new Error('Should not reach OpenRouter');
        },
        sleep: async () => {},
      }
    );

    assert.equal(result.provider, 'freemodel');
    assert.equal(result.text, 'Answered by FreeModel');
    assert.equal(result.failoverUsed, true);
  });

  it('fails over from Gemini timeout to OpenRouter and succeeds', async () => {
    const providers = makeProviders(['gemini', 'openrouter']);
    const result = await executeOrchestratedCompletion(
      {
        module: 'chat',
        systemInstruction: 'You are FAIZA.',
        messages: [{ role: 'user', content: 'Quick answer' }],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'openrouter'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor }) => {
          if (descriptor.id === 'gemini') {
            const err = new Error('Request timed out after 25000ms');
            err.name = 'TimeoutError';
            throw err;
          }
          return {
            text: 'Recovered via OpenRouter',
            toolCalls: [],
            promptTokens: 9,
            completionTokens: 6,
            totalTokens: 15,
            latencyMs: 10,
          };
        },
        sleep: async () => {},
      }
    );

    assert.equal(result.provider, 'openrouter');
    assert.equal(result.text, 'Recovered via OpenRouter');
    assert.equal(result.failoverUsed, true);
    assert.equal(result.trace[0].errorCategory, 'TIMEOUT');
  });

  it('preserves workflowState and attempt trace when all providers fail', async () => {
    const providers = makeProviders(['gemini', 'deepseek', 'freemodel']);
    const workflowState = {
      step: 'draft_email',
      recipient: 'ali@example.com',
      approved: false,
    };

    let caught: { exhausted?: boolean; trace?: Array<{ providerId: string }>; workflowState?: Record<string, unknown> } | null =
      null;
    try {
      await executeOrchestratedCompletion(
        {
          module: 'agent',
          taskId: 'task-42',
          systemInstruction: 'You are FAIZA Agent.',
          workflowState,
          messages: [{ role: 'user', content: 'Continue workflow' }],
        },
        {
          providers,
          config: makeConfig({ providerPriority: ['gemini', 'deepseek', 'freemodel'] }),
          resolveKeys: resolveFakeKeys,
          adapterExecutor: async ({ descriptor }) => {
            const err = new Error(`${descriptor.id} unavailable`) as Error & { status: number };
            err.status = 503;
            throw err;
          },
          sleep: async () => {},
        }
      );
    } catch (err) {
      caught = err as { exhausted?: boolean; trace?: Array<{ providerId: string }>; workflowState?: Record<string, unknown> };
    }

    assert.ok(caught);
    assert.equal(caught!.exhausted, true);
    assert.deepEqual(caught!.workflowState, workflowState);
    assert.ok(Array.isArray(caught!.trace) && caught!.trace.length >= 3);
    const triedProviders = new Set(caught!.trace!.map((t) => t.providerId));
    assert.deepEqual([...triedProviders].sort(), ['deepseek', 'freemodel', 'gemini']);
  });

  it('recovers a provider automatically after its cooldown expires (OPEN -> HALF_OPEN -> CLOSED)', async () => {
    const providers = makeProviders(['gemini', 'deepseek']);
    let fakeNow = Date.now();
    let geminiShouldFail = true;

    const first = await executeOrchestratedCompletion(
      { module: 'chat', systemInstruction: 'You are FAIZA.', messages: [{ role: 'user', content: 'First' }] },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'], cooldownSeconds: 30 }),
        resolveKeys: resolveFakeKeys,
        now: () => fakeNow,
        adapterExecutor: async ({ descriptor }) => {
          if (descriptor.id === 'gemini' && geminiShouldFail) {
            const err = new Error('Too many requests') as Error & { status: number };
            err.status = 429;
            throw err;
          }
          return {
            text: `From ${descriptor.id}`,
            toolCalls: [],
            promptTokens: 5,
            completionTokens: 5,
            totalTokens: 10,
            latencyMs: 10,
          };
        },
        sleep: async () => {},
      }
    );
    assert.equal(first.provider, 'deepseek');
    assert.equal(isProviderEligibleNow('gemini', fakeNow), false);

    // Advance past cooldown window
    fakeNow += 35_000;
    assert.equal(getProviderRuntimeStats('gemini', fakeNow).circuitState, 'HALF_OPEN');
    assert.equal(isProviderEligibleNow('gemini', fakeNow), true);

    geminiShouldFail = false;
    const recovered = await executeOrchestratedCompletion(
      { module: 'chat', systemInstruction: 'You are FAIZA.', messages: [{ role: 'user', content: 'Second' }] },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'], cooldownSeconds: 30 }),
        resolveKeys: resolveFakeKeys,
        now: () => fakeNow,
        adapterExecutor: async ({ descriptor }) => ({
          text: `Recovered from ${descriptor.id}`,
          toolCalls: [],
          promptTokens: 5,
          completionTokens: 5,
          totalTokens: 10,
          latencyMs: 10,
        }),
        sleep: async () => {},
      }
    );
    assert.equal(recovered.provider, 'gemini');
    assert.equal(getProviderRuntimeStats('gemini', fakeNow).circuitState, 'CLOSED');
  });

  it('prevents duplicated tool side effects across retries and failover via idempotency cache', async () => {
    let sideEffectRuns = 0;
    const executeSend = () =>
      executeToolWithIdempotency({
        idempotencyKey: 'msg:conv-9:step-2',
        toolCallId: 'tc_1',
        name: 'send_notification',
        executor: async () => {
          sideEffectRuns += 1;
          return { delivered: true, runCount: sideEffectRuns };
        },
      });

    const firstExec = await executeSend();
    const replayedExec = await executeSend();

    assert.equal(firstExec.replayed, false);
    assert.equal(replayedExec.replayed, true);
    assert.equal(sideEffectRuns, 1);

    const providers = makeProviders(['gemini', 'deepseek']);
    let receivedAlreadyExecuted = false;
    const finalRes = await executeOrchestratedCompletion(
      {
        module: 'agent',
        systemInstruction: 'You are FAIZA Agent.',
        messages: [{ role: 'user', content: 'Finish after sending notification' }],
        executedToolResults: [firstExec.result],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor, request }) => {
          if (descriptor.id === 'gemini') {
            const err = new Error('503 backend overloaded') as Error & { status: number };
            err.status = 503;
            throw err;
          }
          receivedAlreadyExecuted = Boolean(
            request.executedToolResults?.some((t) => t.toolCallId === 'tc_1' && t.name === 'send_notification')
          );
          return {
            text: 'Notification already delivered once; task finished.',
            toolCalls: [],
            promptTokens: 8,
            completionTokens: 8,
            totalTokens: 16,
            latencyMs: 10,
          };
        },
        sleep: async () => {},
      }
    );

    assert.equal(finalRes.provider, 'deepseek');
    assert.equal(receivedAlreadyExecuted, true);
    assert.equal(sideEffectRuns, 1);
  });

  it('never bypasses safety rejections by failing over to another provider', async () => {
    const providers = makeProviders(['gemini', 'deepseek', 'openrouter']);
    const attempted: string[] = [];

    const result = await executeOrchestratedCompletion(
      {
        module: 'chat',
        systemInstruction: 'You are FAIZA.',
        messages: [{ role: 'user', content: 'Blocked request' }],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek', 'openrouter'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor }) => {
          attempted.push(descriptor.id);
          const err = new Error('Response blocked due to SAFETY policy violation') as Error & {
            isSafetyRejection: boolean;
          };
          err.isSafetyRejection = true;
          throw err;
        },
        sleep: async () => {},
      }
    );

    assert.deepEqual(attempted, ['gemini']);
    assert.equal(result.stoppedForSafety, true);
    assert.equal(result.failoverUsed, false);
    assert.equal(getProviderRuntimeStats('gemini').circuitState, 'CLOSED');
  });

  it('filters providers by capability (skips text-only for vision and tool-incapable for tools)', () => {
    const providers = makeProviders(['deepseek', 'groq', 'arena', 'gemini', 'openrouter']);
    const config = makeConfig({
      providerPriority: ['deepseek', 'groq', 'arena', 'gemini', 'openrouter'],
    });

    const visionOrdered = selectOrderedProviders(providers, config, {
      module: 'screen_vision',
      systemInstruction: 'Inspect screen.',
      messages: [
        {
          role: 'user',
          content: 'Inspect screenshot',
          attachments: [{ mimeType: 'image/png', dataBase64: 'AAA=' }],
        },
      ],
      requirements: { vision: true },
    });
    assert.deepEqual(
      visionOrdered.map((p) => p.id),
      ['gemini', 'openrouter']
    );

    const toolOrdered = selectOrderedProviders(providers, config, {
      module: 'agent',
      systemInstruction: 'Run tool.',
      messages: [{ role: 'user', content: 'Call a tool' }],
      tools: [{ name: 'lookup', description: 'Lookup data', parameters: { type: 'object' } }],
      requirements: { tools: true },
    });
    assert.equal(
      toolOrdered.some((p) => p.id === 'arena'),
      false
    );
    assert.equal(toolOrdered[0].id, 'deepseek');
  });

  it('resumes streaming cleanly mid-stream without repeating delivered prefix text', async () => {
    const providers = makeProviders(['gemini', 'deepseek']);
    const chunks: string[] = [];
    let deepSeekSawPrefix = '';

    const result = await executeOrchestratedStream(
      {
        module: 'chat',
        systemInstruction: 'You are FAIZA.',
        messages: [{ role: 'user', content: 'Write two words' }],
      },
      {
        onChunk: (delta) => chunks.push(delta),
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor, request, onTextDelta }) => {
          if (descriptor.id === 'gemini') {
            onTextDelta?.('Hello ');
            const err = new Error('Connection reset mid-stream') as Error & { status: number };
            err.status = 502;
            throw err;
          }
          deepSeekSawPrefix = request.alreadyEmittedText || '';
          // Simulate provider accidentally echoing the trailing prefix first
          onTextDelta?.('Hello ');
          onTextDelta?.('world!');
          return {
            text: 'world!',
            toolCalls: [],
            promptTokens: 5,
            completionTokens: 3,
            totalTokens: 8,
            latencyMs: 10,
          };
        },
        sleep: async () => {},
      }
    );

    assert.equal(deepSeekSawPrefix, 'Hello ');
    assert.equal(result.provider, 'deepseek');
    assert.equal(result.failoverUsed, true);
    assert.equal(chunks.join(''), 'Hello world!');
    assert.equal(result.text, 'Hello world!');
  });

  it('classifies 401/402/404/400 accurately and redacts secrets', async () => {
    const authErr = classifyProviderError(new Error('401 Unauthorized Bearer sk-secret1234567890abcdef'));
    assert.equal(authErr.category, 'AUTH_INVALID');
    assert.equal(authErr.shouldDisableProvider, true);
    assert.equal(authErr.message.includes('sk-secret'), false);
    assert.equal(authErr.message.includes('[REDACTED]'), true);

    const balErr = classifyProviderError(Object.assign(new Error('Credit balance is too low'), { status: 402 }));
    assert.equal(balErr.category, 'INSUFFICIENT_BALANCE');
    assert.equal(balErr.shouldSwitchProvider, true);

    const notFoundErr = classifyProviderError(Object.assign(new Error('model not found'), { status: 404 }));
    assert.equal(notFoundErr.category, 'MODEL_UNAVAILABLE');
    assert.equal(notFoundErr.shouldTryNextModel, true);

    const badReqErr = classifyProviderError(Object.assign(new Error('Invalid argument'), { status: 400 }));
    assert.equal(badReqErr.category, 'INVALID_REQUEST');
    assert.equal(badReqErr.shouldRetrySameModel, false);
    assert.equal(badReqErr.shouldSwitchProvider, false);

    // Confirm 404 tries next compatible model on the same provider
    const geminiModelsTried: string[] = [];
    const res404 = await executeOrchestratedCompletion(
      { module: 'chat', systemInstruction: 'You are FAIZA.', messages: [{ role: 'user', content: 'Hi' }] },
      {
        providers: makeProviders(['gemini']),
        config: makeConfig({ providerPriority: ['gemini'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ model }) => {
          geminiModelsTried.push(model);
          if (geminiModelsTried.length === 1) {
            throw Object.assign(new Error('Model deprecated'), { status: 404 });
          }
          return { text: 'Worked on fallback model', toolCalls: [], promptTokens: 4, completionTokens: 4, totalTokens: 8, latencyMs: 10 };
        },
        sleep: async () => {},
      }
    );
    assert.equal(res404.text, 'Worked on fallback model');
    assert.equal(geminiModelsTried.length, 2);
    assert.notEqual(geminiModelsTried[0], geminiModelsTried[1]);

    // Confirm 400 does NOT retry or switch provider
    const providers = makeProviders(['gemini', 'deepseek']);
    let attempts400 = 0;
    await assert.rejects(
      () =>
        executeOrchestratedCompletion(
          { module: 'chat', systemInstruction: 'You are FAIZA.', messages: [{ role: 'user', content: 'Bad input' }] },
          {
            providers,
            config: makeConfig({ providerPriority: ['gemini', 'deepseek'] }),
            resolveKeys: resolveFakeKeys,
            adapterExecutor: async () => {
              attempts400 += 1;
              throw Object.assign(new Error('Bad request malformed payload'), { status: 400 });
            },
            sleep: async () => {},
          }
        ),
      /Bad request/i
    );
    assert.equal(attempts400, 1);

    // Confirm 401 marks provider authStatus INVALID and skips immediately to DeepSeek
    const res401 = await executeOrchestratedCompletion(
      { module: 'chat', systemInstruction: 'You are FAIZA.', messages: [{ role: 'user', content: 'After auth err' }] },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor }) => {
          if (descriptor.id === 'gemini') {
            throw Object.assign(new Error('Invalid API key'), { status: 401 });
          }
          return { text: 'DeepSeek ok', toolCalls: [], promptTokens: 2, completionTokens: 2, totalTokens: 4, latencyMs: 10 };
        },
        sleep: async () => {},
      }
    );
    assert.equal(res401.provider, 'deepseek');
    assert.equal(getProviderRuntimeStats('gemini').authStatus, 'INVALID');
  });

  it('preserves full context (systemInstruction, personality, memory, history, attachments, jsonMode)', async () => {
    const providers = makeProviders(['gemini', 'deepseek']);
    let captured: Record<string, unknown> | null = null;

    await executeOrchestratedCompletion(
      {
        module: 'poster_studio',
        systemInstruction: 'You are FAIZA.',
        personalityLabel: 'executive',
        memoryContext: 'User prefers UTC+6 12-hour format.',
        jsonMode: true,
        messages: [
          { role: 'user', content: 'Prev question' },
          { role: 'assistant', content: 'Prev answer' },
          { role: 'user', content: 'New JSON question' },
        ],
      },
      {
        providers,
        config: makeConfig({ providerPriority: ['gemini', 'deepseek'] }),
        resolveKeys: resolveFakeKeys,
        adapterExecutor: async ({ descriptor, request }) => {
          if (descriptor.id === 'gemini') {
            throw Object.assign(new Error('500 internal error'), { status: 500 });
          }
          captured = {
            systemInstruction: request.systemInstruction,
            personalityLabel: request.personalityLabel,
            memoryContext: request.memoryContext,
            jsonMode: request.jsonMode,
            messageCount: request.messages.length,
          };
          return { text: '{"ok":true}', toolCalls: [], promptTokens: 10, completionTokens: 5, totalTokens: 15, latencyMs: 10 };
        },
        sleep: async () => {},
      }
    );

    assert.deepEqual(captured, {
      systemInstruction: 'You are FAIZA.',
      personalityLabel: 'executive',
      memoryContext: 'User prefers UTC+6 12-hour format.',
      jsonMode: true,
      messageCount: 3,
    });
  });

  it('blocks SSRF / unsafe URLs and allows valid public HTTPS provider endpoints', () => {
    const blocked = [
      'http://api.example.com/v1',
      'https://localhost/v1',
      'https://127.0.0.1/v1',
      'https://169.254.169.254/latest/meta-data',
      'https://10.0.0.5/v1',
      'https://172.16.1.10/v1',
      'https://192.168.1.1/v1',
      'https://100.64.0.1/v1',
      'https://metadata.google.internal/v1',
      'https://[::1]/v1',
    ];
    for (const url of blocked) {
      assert.equal(validateSafeProviderUrl(url), null, `Expected SSRF block for ${url}`);
    }

    assert.equal(
      validateSafeProviderUrl('https://api.my-gateway.example.com/v1///'),
      'https://api.my-gateway.example.com/v1'
    );
  });
});
