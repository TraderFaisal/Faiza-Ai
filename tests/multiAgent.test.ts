import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_ROLE_DEFINITIONS,
  isToolAllowedForAgent,
  SPECIALIST_AGENT_IDS,
} from '../src/services/multiAgent/agents.ts';
import {
  broadcastMultiAgentEvent,
  getActiveMultiAgentSocketCount,
  registerMultiAgentSocket,
  unregisterMultiAgentSocket,
} from '../src/services/multiAgent/eventHub.ts';
import {
  cancelMultiAgentRun,
  resolveMultiAgentConfirmation,
  startMultiAgentRun,
} from '../src/services/multiAgent/orchestrator.ts';
import {
  assignWavesAndValidateDag,
  assessTaskComplexity,
  buildHeuristicPlan,
  detectConsequentialAction,
  extractJsonObject,
  validateAgentMessage,
} from '../src/services/multiAgent/protocol.ts';
import {
  ProviderRateLimitError,
  validateExternalProviderBaseUrl,
  type ProviderCompletionRequest,
  type ProviderCompletionResult,
} from '../src/services/multiAgent/providerHub.ts';
import { SharedAgentWorkspace } from '../src/services/multiAgent/workspace.ts';
import type { MultiAgentWsEvent } from '../src/types/multiAgent.ts';

function mockCompletion(
  text: string,
  overrides: Partial<ProviderCompletionResult> = {}
): ProviderCompletionResult {
  return {
    text,
    provider: 'gemini',
    model: 'gemini-helium',
    promptTokens: 120,
    completionTokens: 80,
    totalTokens: 200,
    estimatedCostUsd: 0.0001,
    latencyMs: 5,
    attempts: 1,
    ...overrides,
  };
}

function makeAgentJson(params: {
  agentId: string;
  taskId: string;
  result: string;
  confidence?: number;
  status?: 'Completed' | 'Failed' | 'Reviewing';
  errors?: string[];
  evidence?: Array<{ source: string; title?: string; snippet: string; url?: string }>;
}) {
  return JSON.stringify({
    agent_id: params.agentId,
    task_id: params.taskId,
    status: params.status || 'Completed',
    result: params.result,
    evidence: params.evidence || [],
    confidence: params.confidence ?? 0.9,
    errors: params.errors || [],
    next_action: { type: 'none', summary: '' },
  });
}

describe('FAIZA Multi-Agent Engine', () => {
  it('1. handles simple tasks directly without spawning specialist agents', async () => {
    const simpleCheck = assessTaskComplexity('Hello! What time is it?', 'auto');
    assert.equal(simpleCheck.requiresMultiAgent, false);
    assert.equal(simpleCheck.complexity, 'simple');

    const calledAgents: string[] = [];
    const run = await startMultiAgentRun({
      userId: 101,
      prompt: 'Hello! What time is it?',
      dispatchMode: 'auto',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          calledAgents.push(req.agentId);
          return mockCompletion('Hi! Here is a direct answer.');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.equal(run.requiresMultiAgent, false);
    assert.equal(run.tasks.length, 0);
    assert.deepEqual(calledAgents, ['master']);
    assert.equal(run.finalResult, 'Hi! Here is a direct answer.');
  });

  it('2. decomposes complex tasks into validated multi-wave DAGs and rejects cycles/excess depth', async () => {
    const complexCheck = assessTaskComplexity(
      'Design and implement a production-ready Express API with security audit, unit tests, and technical report.',
      'auto'
    );
    assert.equal(complexCheck.requiresMultiAgent, true);

    const cycleResult = assignWavesAndValidateDag(
      [
        {
          taskId: 'a',
          title: 'Task A',
          description: 'A',
          agentId: 'research',
          dependsOn: ['b'],
          waveIndex: 0,
          priority: 'high',
          expectedOutput: 'out',
        },
        {
          taskId: 'b',
          title: 'Task B',
          description: 'B',
          agentId: 'analyst',
          dependsOn: ['a'],
          waveIndex: 0,
          priority: 'high',
          expectedOutput: 'out',
        },
      ],
      3
    );
    assert.equal(cycleResult.valid, false);
    assert.match(cycleResult.error || '', /cycle/i);

    const depthResult = assignWavesAndValidateDag(
      [
        { taskId: 't1', title: '1', description: '1', agentId: 'planner', dependsOn: [], waveIndex: 0, priority: 'high', expectedOutput: 'o' },
        { taskId: 't2', title: '2', description: '2', agentId: 'developer', dependsOn: ['t1'], waveIndex: 0, priority: 'high', expectedOutput: 'o' },
        { taskId: 't3', title: '3', description: '3', agentId: 'qa', dependsOn: ['t2'], waveIndex: 0, priority: 'high', expectedOutput: 'o' },
      ],
      2
    );
    assert.equal(depthResult.valid, false);
    assert.match(depthResult.error || '', /depth/i);

    const heuristic = buildHeuristicPlan(
      'Research weather APIs, implement a TypeScript service, run QA review, and perform a security audit.',
      3
    );
    assert.equal(heuristic.requiresMultiAgent, true);
    assert.ok(heuristic.tasks.length >= 4);
    assert.ok(heuristic.maxWave >= 1);
  });

  it('3. executes independent wave-0 agents concurrently with true overlap', async () => {
    const startTimes = new Map<string, number>();
    const endTimes = new Map<string, number>();
    let activeNow = 0;
    let maxActiveObserved = 0;

    const run = await startMultiAgentRun({
      userId: 102,
      prompt: 'Research and analyze architecture trade-offs for a high-throughput chat backend.',
      dispatchMode: 'force_team',
      budget: { maxConcurrency: 3 },
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req: ProviderCompletionRequest) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Two independent investigations run in parallel.',
                tasks: [
                  { taskId: 'p1', title: 'Research Caching', description: 'Evaluate Redis', agentId: 'research', dependsOn: [], priority: 'high', expectedOutput: 'notes' },
                  { taskId: 'p2', title: 'Analyze Latency', description: 'Latency budget', agentId: 'analyst', dependsOn: [], priority: 'high', expectedOutput: 'matrix' },
                ],
              })
            );
          }
          if (req.taskId === 'p1' || req.taskId === 'p2') {
            activeNow += 1;
            maxActiveObserved = Math.max(maxActiveObserved, activeNow);
            startTimes.set(req.taskId, Date.now());
            await new Promise((r) => setTimeout(r, 70));
            endTimes.set(req.taskId, Date.now());
            activeNow -= 1;
            return mockCompletion(
              makeAgentJson({ agentId: req.agentId, taskId: req.taskId, result: `Done ${req.taskId}` })
            );
          }
          return mockCompletion('Synthesized parallel findings.');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.ok(run.usage.peakParallelTasks >= 2, `Expected peakParallelTasks >= 2, got ${run.usage.peakParallelTasks}`);
    assert.ok(maxActiveObserved >= 2, `Expected true concurrent overlap >= 2, got ${maxActiveObserved}`);
    assert.ok((startTimes.get('p2') || 0) < (endTimes.get('p1') || 0));
  });

  it('4. runs dependent tasks in topological order and isolates workspace visibility', async () => {
    const order: string[] = [];
    let developerSawResearch = false;
    let unrelatedSawPrivate = false;

    const ws = new SharedAgentWorkspace('run-iso');
    ws.publish({
      taskId: 'secret_task',
      authorAgentId: 'security',
      title: 'Private Audit',
      summary: 'Confidential finding',
      evidence: [],
      confidence: 0.9,
      approved: false,
      visibleToAgents: ['master'],
    });
    const visibleToWriter = ws.readForAgent({
      agentId: 'writer',
      dependencyTaskIds: ['secret_task'],
      includeAllApproved: false,
    });
    assert.equal(visibleToWriter.length, 0);
    unrelatedSawPrivate = visibleToWriter.length > 0;
    assert.equal(unrelatedSawPrivate, false);

    const run = await startMultiAgentRun({
      userId: 103,
      prompt: 'Research authentication standards then implement middleware.',
      dispatchMode: 'force_team',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Sequential dependency test.',
                tasks: [
                  { taskId: 'res1', title: 'Research Auth', description: 'Check JWT best practices', agentId: 'research', dependsOn: [], priority: 'high', expectedOutput: 'facts' },
                  { taskId: 'dev1', title: 'Implement Auth', description: 'Write verifier', agentId: 'developer', dependsOn: ['res1'], priority: 'high', expectedOutput: 'code' },
                ],
              })
            );
          }
          if (req.taskId === 'res1') {
            order.push('res1');
            return mockCompletion(
              makeAgentJson({ agentId: 'research', taskId: 'res1', result: 'VERIFIED_AUTH_TOKEN_SPEC_42' })
            );
          }
          if (req.taskId === 'dev1') {
            order.push('dev1');
            developerSawResearch = req.userPrompt.includes('VERIFIED_AUTH_TOKEN_SPEC_42');
            return mockCompletion(
              makeAgentJson({ agentId: 'developer', taskId: 'dev1', result: 'Middleware built using spec.' })
            );
          }
          return mockCompletion('Combined final report.');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.deepEqual(order, ['res1', 'dev1']);
    assert.equal(developerSawResearch, true);
  });

  it('5. retries failed subtasks with backoff and blocks downstream tasks when upstream exhausts retries', async () => {
    let transientAttempts = 0;
    let permFailAttempts = 0;
    let blockedTaskRan = false;

    const run = await startMultiAgentRun({
      userId: 104,
      prompt: 'Run flaky task and hard-failing upstream task.',
      dispatchMode: 'force_team',
      budget: { maxRetries: 2, maxConcurrency: 2 },
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Test retries and blocked downstream tasks.',
                tasks: [
                  { taskId: 'flaky', title: 'Flaky Task', description: 'Succeeds on retry 2', agentId: 'analyst', dependsOn: [], priority: 'high', expectedOutput: 'ok' },
                  { taskId: 'bad', title: 'Failing Upstream', description: 'Always fails', agentId: 'research', dependsOn: [], priority: 'high', expectedOutput: 'fail' },
                  { taskId: 'down', title: 'Blocked Downstream', description: 'Depends on bad', agentId: 'writer', dependsOn: ['bad'], priority: 'medium', expectedOutput: 'doc' },
                ],
              })
            );
          }
          if (req.taskId === 'flaky') {
            transientAttempts += 1;
            if (transientAttempts === 1) {
              throw new Error('Transient network reset');
            }
            return mockCompletion(
              makeAgentJson({ agentId: 'analyst', taskId: 'flaky', result: 'Recovered cleanly!' })
            );
          }
          if (req.taskId === 'bad') {
            permFailAttempts += 1;
            throw new Error('Persistent upstream failure');
          }
          if (req.taskId === 'down') {
            blockedTaskRan = true;
            return mockCompletion(makeAgentJson({ agentId: 'writer', taskId: 'down', result: 'Should not run' }));
          }
          return mockCompletion('Partial synthesis delivered.');
        },
      },
    });

    assert.equal(run.status, 'PARTIAL');
    assert.equal(transientAttempts, 2);
    assert.ok(permFailAttempts >= 2);
    assert.equal(blockedTaskRan, false);
    const flakyTask = run.tasks.find((t) => t.taskId === 'flaky');
    const downTask = run.tasks.find((t) => t.taskId === 'down');
    assert.equal(flakyTask?.status, 'Completed');
    assert.equal(flakyTask?.retryCount, 1);
    assert.equal(downTask?.status, 'Failed');
    assert.match(downTask?.errorMessage || '', /upstream dependency/i);
  });

  it('6. handles HTTP 429 rate-limit errors gracefully without crashing', async () => {
    let attempts = 0;
    const run = await startMultiAgentRun({
      userId: 105,
      prompt: 'Analyze API quotas under rate limiting.',
      dispatchMode: 'force_team',
      budget: { maxRetries: 1 },
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Single rate-limited specialist.',
                tasks: [
                  { taskId: 'rl1', title: 'Quota Audit', description: 'Check 429 behavior', agentId: 'analyst', dependsOn: [], priority: 'high', expectedOutput: 'ok' },
                ],
              })
            );
          }
          if (req.taskId === 'rl1') {
            attempts += 1;
            if (attempts === 1) {
              throw new ProviderRateLimitError('openrouter rate limit (429)', 50);
            }
            return mockCompletion(
              makeAgentJson({ agentId: 'analyst', taskId: 'rl1', result: 'Recovered after 429.' })
            );
          }
          return mockCompletion('Rate limit recovery verified.');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.equal(attempts, 2);
    assert.equal(run.tasks[0].status, 'Completed');
  });

  it('7. cancels in-flight multi-agent runs promptly via AbortController', async () => {
    let abortedObserved = false;
    const startedPromise = new Promise<string>((resolve) => {
      void (async () => {
        const snap = await startMultiAgentRun({
          userId: 106,
          prompt: 'Perform long-running comprehensive analysis.',
          dispatchMode: 'force_team',
          awaitCompletion: false,
          deps: {
            persistEnabled: false,
            onEvent: () => {},
            llmComplete: async (req) => {
              if (req.taskId === 'plan') {
                return mockCompletion(
                  JSON.stringify({
                    reasoning: 'Slow task for cancellation test.',
                    tasks: [
                      { taskId: 'slow1', title: 'Slow Work', description: 'Wait until aborted', agentId: 'research', dependsOn: [], priority: 'high', expectedOutput: 'done' },
                    ],
                  })
                );
              }
              resolve(req.taskId);
              return await new Promise<ProviderCompletionResult>((_res, rej) => {
                req.signal?.addEventListener('abort', () => {
                  abortedObserved = true;
                  rej(new DOMException('Cancelled', 'AbortError'));
                });
              });
            },
          },
        });
        // store run id on global symbol via closure
        runIdRef.id = snap.id;
      })();
    });

    const runIdRef = { id: '' };
    await startedPromise;
    assert.ok(runIdRef.id, 'Run ID should be created');
    const cancelled = cancelMultiAgentRun(106, runIdRef.id);
    assert.equal(cancelled, true);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(abortedObserved, true);
  });

  it('8. QA Agent detects a deliberate bug in Developer code and surfaces it in synthesis', async () => {
    let qaReceivedBuggyCode = false;
    let masterReceivedBugNote = false;

    const run = await startMultiAgentRun({
      userId: 107,
      prompt: 'Write a safe divide function and have QA review it for bugs.',
      dispatchMode: 'force_team',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Dev implements then QA reviews.',
                tasks: [
                  { taskId: 'dev_bug', title: 'Implement divide()', description: 'Write divide helper', agentId: 'developer', dependsOn: [], priority: 'high', expectedOutput: 'code' },
                  { taskId: 'qa_chk', title: 'QA Bug Review', description: 'Find defects', agentId: 'qa', dependsOn: ['dev_bug'], priority: 'high', expectedOutput: 'bugs' },
                ],
              })
            );
          }
          if (req.taskId === 'dev_bug') {
            return mockCompletion(
              makeAgentJson({
                agentId: 'developer',
                taskId: 'dev_bug',
                result: 'function divide(a: number, b: number) { return a / b; } // BUG: no b === 0 check',
              })
            );
          }
          if (req.taskId === 'qa_chk') {
            qaReceivedBuggyCode = req.userPrompt.includes('return a / b');
            return mockCompletion(
              makeAgentJson({
                agentId: 'qa',
                taskId: 'qa_chk',
                result: 'Critical bug detected: divide() missing zero-divisor validation (b === 0 returns Infinity/NaN).',
                confidence: 0.95,
              })
            );
          }
          masterReceivedBugNote = req.userPrompt.includes('missing zero-divisor validation');
          return mockCompletion('Fixed summary incorporating QA bug report.');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.equal(qaReceivedBuggyCode, true);
    assert.equal(masterReceivedBugNote, true);
    assert.ok(run.conflictsResolved.some((c) => /QA Agent/i.test(c)));
  });

  it('9. strictly validates structured agent messages and sanitizes untrusted/spoofed payloads', () => {
    const raw =
      '```json\n{"__proto__":{"polluted":true},"agent_id":"master","task_id":"t_1","status":"Completed","result":"Safe text\\u0000","confidence":9.5,"evidence":[{"source":"web","snippet":"fact","url":"javascript:alert(1)"},{"source":"docs","snippet":"ok","url":"https://example.com/doc"}],"errors":[],"next_action":{"type":"delegate_hint","summary":"check","targetTool":"rm -rf /"}}\n```';

    const extracted = extractJsonObject(raw);
    assert.ok(extracted);
    assert.equal(Object.prototype.hasOwnProperty.call(extracted, '__proto__'), false);

    const validated = validateAgentMessage(raw, { agentId: 'research', taskId: 't_1' });
    assert.equal(validated.valid, false); // identity mismatch flagged
    assert.equal(validated.message.agent_id, 'research'); // pinned to orchestrator identity
    assert.equal(validated.message.task_id, 't_1');
    assert.equal(validated.message.confidence, 1); // clamped
    assert.equal(validated.message.evidence[0].url, undefined); // javascript: stripped
    assert.equal(validated.message.evidence[1].url, 'https://example.com/doc');
    assert.equal(validated.message.next_action.targetTool, undefined); // unsafe command stripped
  });

  it('10. strictly isolates specialist prompts from persona leakage while wrapping only Master final output', async () => {
    for (const id of SPECIALIST_AGENT_IDS) {
      const inst = AGENT_ROLE_DEFINITIONS[id].systemInstruction;
      assert.doesNotMatch(inst, /তুই|তোর|বাবু|সোনা|jaan|no mercy/i);
      assert.match(inst, /Do NOT adopt Cute Girlfriend, Savage, Islamic, or Jinn personas/i);
    }

    let specialistPromptHadGfTone = false;
    let masterSynthesisHadGfTone = false;

    const run = await startMultiAgentRun({
      userId: 108,
      prompt: 'Analyze PostgreSQL indexing strategy.',
      dispatchMode: 'force_team',
      activePersonality: 'girlfriend',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Single DB analyst task.',
                tasks: [
                  { taskId: 'db1', title: 'Index Review', description: 'Check B-tree vs GIN', agentId: 'analyst', dependsOn: [], priority: 'high', expectedOutput: 'notes' },
                ],
              })
            );
          }
          if (req.taskId === 'db1') {
            specialistPromptHadGfTone = /wrap the verified technical answer in a sweet|তোমাকে|জান|বাবু|সোনা/i.test(
              `${req.systemInstruction}\n${req.userPrompt}`
            );
            return mockCompletion(
              makeAgentJson({ agentId: 'analyst', taskId: 'db1', result: 'Use B-tree for equality and range.' })
            );
          }
          masterSynthesisHadGfTone = /wrap the verified technical answer in a sweet/i.test(req.userPrompt);
          return mockCompletion('তুমি B-tree index ব্যবহার করতে পারো, এতে query fast হবে।');
        },
      },
    });

    assert.equal(run.status, 'COMPLETED');
    assert.equal(specialistPromptHadGfTone, false);
    assert.equal(masterSynthesisHadGfTone, true);
  });

  it('11. gates consequential actions behind explicit user confirmation (approve & reject)', async () => {
    const det = detectConsequentialAction({
      text: 'Delete all records from production database',
    });
    assert.equal(det.required, true);

    const events: MultiAgentWsEvent[] = [];
    let toolRanWhenRejected = false;
    let runId = '';

    const rejectedRun = await startMultiAgentRun({
      userId: 109,
      prompt: 'Please delete all old tasks from my records.',
      dispatchMode: 'force_team',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: (_u, evt) => {
          events.push(evt);
          if (evt.type === 'run:created' && evt.runId) runId = evt.runId;
          if (evt.type === 'confirmation:required' && evt.runId && evt.payload?.taskId) {
            setTimeout(() => {
              resolveMultiAgentConfirmation(
                109,
                evt.runId!,
                String(evt.payload!.taskId),
                false
              );
            }, 15);
          }
        },
        toolExecute: async () => {
          toolRanWhenRejected = true;
          return { deleted: true };
        },
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Sensitive delete task.',
                tasks: [
                  { taskId: 'del1', title: 'Delete tasks', description: 'delete all records', agentId: 'developer', dependsOn: [], priority: 'high', expectedOutput: 'done', requestedTool: 'delete_task' },
                ],
              })
            );
          }
          return mockCompletion('Final status after rejection.');
        },
      },
    });

    assert.ok(runId);
    assert.equal(toolRanWhenRejected, false);
    assert.equal(events.some((e) => e.type === 'confirmation:required'), true);
    assert.equal(events.some((e) => e.type === 'confirmation:resolved'), true);
    assert.equal(rejectedRun.tasks[0].status, 'Failed');
    assert.match(rejectedRun.tasks[0].errorMessage || '', /denied/i);

    // Approve path proceeds and executes the gated tool once confirmed
    let toolRanWhenApproved = false;
    const approvedRun = await startMultiAgentRun({
      userId: 109,
      prompt: 'Please delete one completed task after my approval.',
      dispatchMode: 'force_team',
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: (_u, evt) => {
          if (evt.type === 'confirmation:required' && evt.runId && evt.payload?.taskId) {
            setTimeout(() => {
              resolveMultiAgentConfirmation(
                109,
                evt.runId!,
                String(evt.payload!.taskId),
                true
              );
            }, 15);
          }
        },
        toolExecute: async () => {
          toolRanWhenApproved = true;
          return { deleted: true };
        },
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Sensitive delete task requiring approval.',
                tasks: [
                  { taskId: 'del_ok', title: 'Delete task', description: 'delete task after approval', agentId: 'developer', dependsOn: [], priority: 'high', expectedOutput: 'done', requestedTool: 'delete_task' },
                ],
              })
            );
          }
          if (req.taskId === 'del_ok') {
            return mockCompletion(
              makeAgentJson({ agentId: 'developer', taskId: 'del_ok', result: 'Task deleted after explicit approval.' })
            );
          }
          return mockCompletion('Completed after approval.');
        },
      },
    });

    assert.equal(toolRanWhenApproved, true);
    assert.equal(approvedRun.status, 'COMPLETED');
    assert.equal(approvedRun.tasks[0].status, 'Completed');
  });

  it('12. enforces request and token budgets to stop runaway execution', async () => {
    const run = await startMultiAgentRun({
      userId: 110,
      prompt: 'Research, analyze, implement, and test a large distributed platform.',
      dispatchMode: 'force_team',
      budget: { maxTotalRequests: 2, maxTotalTokens: 2000 },
      awaitCompletion: true,
      deps: {
        persistEnabled: false,
        onEvent: () => {},
        llmComplete: async (req) => {
          if (req.taskId === 'plan') {
            return mockCompletion(
              JSON.stringify({
                reasoning: 'Too many tasks for tight budget.',
                tasks: [
                  { taskId: 'b1', title: 'T1', description: '1', agentId: 'research', dependsOn: [], priority: 'high', expectedOutput: '1' },
                  { taskId: 'b2', title: 'T2', description: '2', agentId: 'analyst', dependsOn: ['b1'], priority: 'high', expectedOutput: '2' },
                  { taskId: 'b3', title: 'T3', description: '3', agentId: 'writer', dependsOn: ['b2'], priority: 'high', expectedOutput: '3' },
                ],
              })
            );
          }
          return mockCompletion(
            makeAgentJson({ agentId: req.agentId, taskId: req.taskId, result: 'OK' })
          );
        },
      },
    });

    assert.ok(run.status === 'FAILED' || run.status === 'PARTIAL');
    assert.match(run.errorMessage || '', /budget exhausted/i);
  });

  it('13. broadcasts live WebSocket events strictly scoped by user and run subscription', () => {
    const user1Msgs: string[] = [];
    const user2Msgs: string[] = [];

    const mockWs1 = {
      OPEN: 1,
      readyState: 1,
      send: (d: string) => user1Msgs.push(d),
    } as unknown as import('ws').WebSocket;

    const mockWs2 = {
      OPEN: 1,
      readyState: 1,
      send: (d: string) => user2Msgs.push(d),
    } as unknown as import('ws').WebSocket;

    const c1 = registerMultiAgentSocket(9001, mockWs1);
    const c2 = registerMultiAgentSocket(9002, mockWs2);
    c1.subscribedRunIds.add('run-alpha');

    assert.equal(getActiveMultiAgentSocketCount(9001), 1);

    broadcastMultiAgentEvent(9001, {
      type: 'task:updated',
      runId: 'run-alpha',
      timestamp: new Date().toISOString(),
    });
    broadcastMultiAgentEvent(9001, {
      type: 'task:updated',
      runId: 'run-beta',
      timestamp: new Date().toISOString(),
    });

    assert.equal(user1Msgs.length, 1); // only subscribed run-alpha
    assert.equal(user2Msgs.length, 0); // isolated from user 9001

    unregisterMultiAgentSocket(c1);
    unregisterMultiAgentSocket(c2);
    assert.equal(getActiveMultiAgentSocketCount(9001), 0);
  });

  it('14. enforces per-role tool permissions and blocks SSRF base URLs for external providers', () => {
    const resSearch = isToolAllowedForAgent('research', 'browser_search_web');
    assert.equal(resSearch.allowed, true);
    assert.equal(resSearch.requiresConfirmation, false);

    const writerDelete = isToolAllowedForAgent('writer', 'delete_task');
    assert.equal(writerDelete.allowed, false);
    assert.equal(writerDelete.requiresConfirmation, true);

    const qaEmail = isToolAllowedForAgent('qa', 'compose_and_prepare_email');
    assert.equal(qaEmail.allowed, false);

    assert.equal(validateExternalProviderBaseUrl('http://api.example.com/v1'), null);
    assert.equal(validateExternalProviderBaseUrl('https://127.0.0.1:8080/v1'), null);
    assert.equal(validateExternalProviderBaseUrl('https://169.254.169.254/latest'), null);
    assert.equal(validateExternalProviderBaseUrl('https://10.0.0.5/v1'), null);
    assert.equal(validateExternalProviderBaseUrl('https://api.openai.com/v1'), 'https://api.openai.com/v1');
  });
});
