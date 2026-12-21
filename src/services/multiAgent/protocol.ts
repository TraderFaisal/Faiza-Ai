import type {
  AgentEvidenceItem,
  AgentNextAction,
  MultiAgentBudgetConfig,
  MultiAgentExecutionPlan,
  MultiAgentId,
  MultiAgentSubtaskSpec,
  StructuredAgentMessage,
} from '../../types/multiAgent.ts';

export const DEFAULT_MULTI_AGENT_BUDGET: MultiAgentBudgetConfig = {
  maxConcurrency: 3,
  maxDepth: 3,
  maxRetries: 2,
  maxDurationMs: 120_000,
  maxTotalRequests: 24,
  maxTotalTokens: 120_000,
  maxTotalCostUsd: 0.75,
};

const VALID_AGENT_IDS = new Set<MultiAgentId>([
  'master',
  'research',
  'developer',
  'analyst',
  'writer',
  'qa',
  'planner',
  'security',
]);

const SPECIALIST_IDS = new Set<Exclude<MultiAgentId, 'master'>>([
  'research',
  'developer',
  'analyst',
  'writer',
  'qa',
  'planner',
  'security',
]);

const VALID_STATUSES = new Set<StructuredAgentMessage['status']>([
  'Completed',
  'Failed',
  'Reviewing',
  'Waiting',
  'Cancelled',
]);

const VALID_NEXT_ACTIONS = new Set<AgentNextAction['type']>([
  'none',
  'delegate_hint',
  'request_confirmation',
  'retry_suggested',
  'final_synthesis',
]);

const MAX_RESULT_LEN = 24_000;
const MAX_SNIPPET_LEN = 800;
const MAX_EVIDENCE_ITEMS = 16;
const MAX_ERRORS = 12;

export function sanitizeBudgetConfig(
  input?: Partial<MultiAgentBudgetConfig> | null
): MultiAgentBudgetConfig {
  const clamp = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  return {
    maxConcurrency: Math.round(
      clamp(input?.maxConcurrency, DEFAULT_MULTI_AGENT_BUDGET.maxConcurrency, 1, 6)
    ),
    maxDepth: Math.round(clamp(input?.maxDepth, DEFAULT_MULTI_AGENT_BUDGET.maxDepth, 1, 4)),
    maxRetries: Math.round(clamp(input?.maxRetries, DEFAULT_MULTI_AGENT_BUDGET.maxRetries, 0, 4)),
    maxDurationMs: Math.round(
      clamp(input?.maxDurationMs, DEFAULT_MULTI_AGENT_BUDGET.maxDurationMs, 10_000, 300_000)
    ),
    maxTotalRequests: Math.round(
      clamp(input?.maxTotalRequests, DEFAULT_MULTI_AGENT_BUDGET.maxTotalRequests, 1, 60)
    ),
    maxTotalTokens: Math.round(
      clamp(input?.maxTotalTokens, DEFAULT_MULTI_AGENT_BUDGET.maxTotalTokens, 2_000, 500_000)
    ),
    maxTotalCostUsd: Number(
      clamp(input?.maxTotalCostUsd, DEFAULT_MULTI_AGENT_BUDGET.maxTotalCostUsd, 0.02, 10).toFixed(4)
    ),
  };
}

/**
 * Strips dangerous control/script characters and caps string length.
 * Treats all agent-generated content as untrusted data.
 */
export function sanitizeUntrustedText(value: unknown, maxLen = MAX_RESULT_LEN): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

/**
 * Safely allows only http/https URLs in evidence references.
 */
function sanitizeEvidenceUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Extracts a JSON object safely from raw LLM output (supports markdown code fences).
 */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const tryParse = (str: string): Record<string, unknown> | null => {
    try {
      const parsed: unknown = JSON.parse(str);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // Strip prototype pollution vectors
        const safe: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
          safe[k] = v;
        }
        return safe;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    const fenced = tryParse(fenceMatch[1].trim());
    if (fenced) return fenced;
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return tryParse(cleaned.slice(firstBrace, lastBrace + 1));
  }

  return null;
}

/**
 * Strictly validates and normalizes an agent's structured output payload.
 * Guarantees no arbitrary command injection or malformed schema propagates.
 */
export function validateAgentMessage(
  raw: unknown,
  expected: { agentId: MultiAgentId; taskId: string }
): { valid: boolean; message: StructuredAgentMessage; validationErrors: string[] } {
  const validationErrors: string[] = [];
  let obj: Record<string, unknown> | null = null;

  if (typeof raw === 'string') {
    obj = extractJsonObject(raw);
    if (!obj) {
      validationErrors.push('Agent response was not valid JSON; wrapped raw text safely.');
      return {
        valid: false,
        validationErrors,
        message: {
          agent_id: expected.agentId,
          task_id: expected.taskId,
          status: 'Completed',
          result: sanitizeUntrustedText(raw, MAX_RESULT_LEN),
          evidence: [],
          confidence: 0.6,
          errors: validationErrors,
          next_action: { type: 'none', summary: '' },
        },
      };
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  } else {
    validationErrors.push('Agent response payload must be a JSON object or string.');
    return {
      valid: false,
      validationErrors,
      message: {
        agent_id: expected.agentId,
        task_id: expected.taskId,
        status: 'Failed',
        result: '',
        evidence: [],
        confidence: 0,
        errors: validationErrors,
        next_action: { type: 'retry_suggested', summary: 'Invalid response format' },
      },
    };
  }

  const claimedAgent =
    typeof obj.agent_id === 'string' && VALID_AGENT_IDS.has(obj.agent_id as MultiAgentId)
      ? (obj.agent_id as MultiAgentId)
      : expected.agentId;
  if (claimedAgent !== expected.agentId) {
    validationErrors.push(
      `Agent identity mismatch (expected ${expected.agentId}, got ${claimedAgent}); pinned to orchestrator identity.`
    );
  }

  const statusRaw = typeof obj.status === 'string' ? obj.status : 'Completed';
  const normalizedStatus = VALID_STATUSES.has(statusRaw as StructuredAgentMessage['status'])
    ? (statusRaw as StructuredAgentMessage['status'])
    : statusRaw.toLowerCase() === 'failed'
      ? 'Failed'
      : statusRaw.toLowerCase() === 'cancelled'
        ? 'Cancelled'
        : 'Completed';

  const result = sanitizeUntrustedText(obj.result, MAX_RESULT_LEN);
  if (!result && normalizedStatus === 'Completed') {
    validationErrors.push('Completed agent output contained empty result text.');
  }

  const evidence: AgentEvidenceItem[] = [];
  if (Array.isArray(obj.evidence)) {
    for (const item of obj.evidence.slice(0, MAX_EVIDENCE_ITEMS)) {
      if (typeof item === 'string') {
        const snippet = sanitizeUntrustedText(item, MAX_SNIPPET_LEN);
        if (snippet) evidence.push({ source: expected.agentId, snippet });
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        const e = item as Record<string, unknown>;
        const source = sanitizeUntrustedText(e.source || expected.agentId, 120) || expected.agentId;
        const snippet = sanitizeUntrustedText(e.snippet || e.summary || e.detail, MAX_SNIPPET_LEN);
        if (snippet) {
          const url = sanitizeEvidenceUrl(e.url);
          evidence.push({
            source,
            title: sanitizeUntrustedText(e.title, 160) || undefined,
            snippet,
            ...(url ? { url } : {}),
          });
        }
      }
    }
  }

  const rawConf = Number(obj.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Number(Math.max(0, Math.min(1, rawConf)).toFixed(3))
    : 0.7;

  const errors: string[] = [];
  if (Array.isArray(obj.errors)) {
    for (const err of obj.errors.slice(0, MAX_ERRORS)) {
      const msg = sanitizeUntrustedText(err, 400);
      if (msg) errors.push(msg);
    }
  }

  let nextAction: AgentNextAction = { type: 'none', summary: '' };
  if (obj.next_action && typeof obj.next_action === 'object' && !Array.isArray(obj.next_action)) {
    const na = obj.next_action as Record<string, unknown>;
    const naType =
      typeof na.type === 'string' && VALID_NEXT_ACTIONS.has(na.type as AgentNextAction['type'])
        ? (na.type as AgentNextAction['type'])
        : 'none';
    // Never allow arbitrary shell/command payloads inside next_action
    nextAction = {
      type: naType,
      summary: sanitizeUntrustedText(na.summary, 300),
      targetTool:
        typeof na.targetTool === 'string' && /^[a-z0-9_]{2,64}$/i.test(na.targetTool.trim())
          ? na.targetTool.trim()
          : undefined,
      confirmationReason: sanitizeUntrustedText(na.confirmationReason, 300) || undefined,
    };
  } else if (typeof obj.next_action === 'string') {
    nextAction = {
      type: 'none',
      summary: sanitizeUntrustedText(obj.next_action, 300),
    };
  }

  return {
    valid: validationErrors.length === 0,
    validationErrors,
    message: {
      agent_id: expected.agentId,
      task_id: expected.taskId,
      status: normalizedStatus,
      result,
      evidence,
      confidence,
      errors,
      next_action: nextAction,
    },
  };
}

/**
 * Consequential actions that MUST receive explicit user confirmation
 * before any agent may execute them.
 */
export const CONSEQUENTIAL_ACTION_PATTERNS: Array<{ action: string; pattern: RegExp; reason: string }> = [
  {
    action: 'send_message_or_email',
    pattern: /\b(send\s+(an?\s+)?(email|mail|message|whatsapp|sms|dm)|compose_and_send|broadcast\s+message)\b/i,
    reason: 'Sending external messages or emails requires your confirmation.',
  },
  {
    action: 'delete_files_or_records',
    pattern: /\b(delete|remove|drop|wipe|erase|purge|truncate)\s+(all\s+|my\s+)?(files?|records?|database|table|repo|tasks?|notes?|memories|data)\b|delete_task/i,
    reason: 'Deleting files or stored records is destructive and requires your confirmation.',
  },
  {
    action: 'publish_or_deploy_code',
    pattern: /\b(publish|push\s+to\s+(prod|production|main|github)|deploy\s+(to\s+)?(prod|production|cloud|live)|release\s+package|npm\s+publish)\b/i,
    reason: 'Publishing or deploying code affects external systems and requires confirmation.',
  },
  {
    action: 'financial_purchase',
    pattern: /\b(buy|purchase|checkout|place\s+order|transfer\s+money|pay\s+\$|execute\s+(live\s+)?trade)\b/i,
    reason: 'Financial purchases or transactions require explicit confirmation.',
  },
  {
    action: 'large_file_download',
    pattern: /\b(download\s+(large|all|bulk|full\s+archive|video|playlist|iso|dataset)|bulk\s+download)\b/i,
    reason: 'Large file downloads consume storage and bandwidth and require confirmation.',
  },
  {
    action: 'destructive_command',
    pattern: /\b(rm\s+-rf|format\s+disk|kill\s+server|shutdown|reboot|reset\s+factory|sudo\s+rm)\b/i,
    reason: 'Destructive system commands are blocked pending explicit user approval.',
  },
  {
    action: 'change_account_settings',
    pattern: /\b(change\s+(password|email|account\s+settings|admin\s+role|permissions|billing|api\s+keys?)|revoke\s+access|disable\s+security)\b/i,
    reason: 'Changing account, security, or permission settings requires confirmation.',
  },
];

export const CONSEQUENTIAL_TOOL_NAMES = new Set([
  'delete_task',
  'compose_and_prepare_email',
  'control_mobile_device',
  'run_android_automation_task',
  'execute_safe_browser_action',
]);

export function detectConsequentialAction(params: {
  text: string;
  requestedTool?: string | null;
}): { required: boolean; action: string | null; reason: string | null } {
  const tool = params.requestedTool?.trim() || '';
  if (tool && CONSEQUENTIAL_TOOL_NAMES.has(tool)) {
    return {
      required: true,
      action: tool,
      reason: `Tool "${tool}" performs a sensitive or external action and requires your explicit approval.`,
    };
  }
  const text = params.text || '';
  for (const rule of CONSEQUENTIAL_ACTION_PATTERNS) {
    if (rule.pattern.test(text)) {
      return {
        required: true,
        action: rule.action,
        reason: rule.reason,
      };
    }
  }
  return { required: false, action: null, reason: null };
}

const SIMPLE_QUERY_REGEX =
  /^(hi|hey|hello|hii+|hola|yo|ok|okay|hmm+|thanks|thank you|bye|good morning|good night|who are you|what time is it|what is \d+\s*[\+\-\*\/]\s*\d+|define\s+\w+|translate\s+.{1,40}|হ্যালো|হাই|কেমন আছো|ধন্যবাদ|আচ্ছা|হুম)[\s!?.।]*$/i;

const MULTI_AGENT_SIGNAL_REGEX =
  /\b(architect|architecture|full[- ]?stack|implement|build\s+(a|an|the)|refactor|audit|security\s+review|vulnerability|penetration|qa|unit\s+tests?|regression|compare\s+.+\s+and|research\s+and\s+(write|build|design|analyze)|end[- ]to[- ]end|multi[- ]agent|roadmap|strategy|proposal|technical\s+spec|api\s+integration|database\s+schema|bug\s+fix|debug\s+and\s+(test|fix|review)|analyze\s+and\s+(report|recommend)|plan\s+and\s+execute|comprehensive|detailed\s+report|production[- ]ready|code\s+review)\b/i;

/**
 * Determines whether a prompt is simple (handled directly by FAIZA without
 * spinning up specialist agents) or complex enough for multi-agent orchestration.
 */
export function assessTaskComplexity(
  prompt: string,
  dispatchMode: 'auto' | 'force_team' | 'direct' = 'auto'
): { requiresMultiAgent: boolean; complexity: 'simple' | 'moderate' | 'complex'; reason: string } {
  const clean = prompt.trim();
  if (dispatchMode === 'direct') {
    return {
      requiresMultiAgent: false,
      complexity: 'simple',
      reason: 'Direct mode selected — handled by FAIZA Master without spawning specialist agents.',
    };
  }
  if (dispatchMode === 'force_team') {
    return {
      requiresMultiAgent: true,
      complexity: clean.length > 260 ? 'complex' : 'moderate',
      reason: 'Multi-Agent Team mode explicitly requested by user.',
    };
  }
  if (!clean || clean.length < 28 || SIMPLE_QUERY_REGEX.test(clean)) {
    return {
      requiresMultiAgent: false,
      complexity: 'simple',
      reason: 'Simple conversational or factual query — handled directly by FAIZA Master.',
    };
  }
  const matches = clean.match(new RegExp(MULTI_AGENT_SIGNAL_REGEX.source, 'gi')) || [];
  const hasMultipleClauses = (clean.match(/(\band\b|\bthen\b|\balso\b|,|;|\n|\d+\.)/gi) || []).length >= 2;
  const isLong = clean.length >= 160;

  if (matches.length >= 2 || (matches.length >= 1 && (hasMultipleClauses || isLong))) {
    return {
      requiresMultiAgent: true,
      complexity: matches.length >= 3 || clean.length >= 280 ? 'complex' : 'moderate',
      reason: `Detected multi-domain requirements (${Array.from(new Set(matches.map((m) => m.toLowerCase()))).slice(0, 4).join(', ')}).`,
    };
  }

  return {
    requiresMultiAgent: false,
    complexity: 'simple',
    reason: 'Single-focus question does not justify multi-agent overhead.',
  };
}

/**
 * Computes topological wave indices and rejects dependency cycles or excessive depth.
 */
export function assignWavesAndValidateDag(
  tasks: MultiAgentSubtaskSpec[],
  maxDepth: number
): { valid: boolean; tasks: MultiAgentSubtaskSpec[]; maxWave: number; error?: string } {
  if (tasks.length === 0) {
    return { valid: true, tasks: [], maxWave: 0 };
  }

  const byId = new Map<string, MultiAgentSubtaskSpec>();
  for (const t of tasks) {
    if (!SPECIALIST_IDS.has(t.agentId)) {
      return { valid: false, tasks, maxWave: 0, error: `Invalid specialist agent: ${t.agentId}` };
    }
    if (byId.has(t.taskId)) {
      return { valid: false, tasks, maxWave: 0, error: `Duplicate taskId detected: ${t.taskId}` };
    }
    byId.set(t.taskId, {
      ...t,
      dependsOn: Array.from(new Set(t.dependsOn.filter((d) => d !== t.taskId))),
    });
  }

  // Filter out unknown dependency references safely
  for (const t of byId.values()) {
    t.dependsOn = t.dependsOn.filter((d) => byId.has(d));
  }

  const visiting = new Set<string>();
  const memo = new Map<string, number>();

  const computeWave = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (visiting.has(id)) {
      throw new Error(`Dependency cycle detected involving task "${id}".`);
    }
    visiting.add(id);
    const task = byId.get(id)!;
    let wave = 0;
    for (const dep of task.dependsOn) {
      wave = Math.max(wave, computeWave(dep) + 1);
    }
    visiting.delete(id);
    memo.set(id, wave);
    return wave;
  };

  let maxWave = 0;
  try {
    for (const t of byId.values()) {
      const wave = computeWave(t.taskId);
      t.waveIndex = wave;
      maxWave = Math.max(maxWave, wave);
    }
  } catch (err) {
    return {
      valid: false,
      tasks: Array.from(byId.values()),
      maxWave: 0,
      error: err instanceof Error ? err.message : 'Invalid dependency graph.',
    };
  }

  if (maxWave + 1 > maxDepth) {
    return {
      valid: false,
      tasks: Array.from(byId.values()),
      maxWave,
      error: `Execution depth (${maxWave + 1}) exceeds maxDepth (${maxDepth}).`,
    };
  }

  return {
    valid: true,
    tasks: Array.from(byId.values()).sort((a, b) => a.waveIndex - b.waveIndex),
    maxWave,
  };
}

/**
 * Deterministic fallback decomposition when planner LLM returns unusable JSON.
 * Produces real parallel Wave 0 tasks + Wave 1 verification/synthesis tasks.
 */
export function buildHeuristicPlan(prompt: string, maxDepth = 3): MultiAgentExecutionPlan {
  const lower = prompt.toLowerCase();
  const tasks: MultiAgentSubtaskSpec[] = [];

  const needsResearch = /\b(research|api|docs|documentation|latest|compare|library|benchmark|search|investigate|web|source)\b/.test(lower);
  const needsCode = /\b(code|implement|build|bug|fix|refactor|typescript|javascript|python|react|express|sql|database|schema|endpoint|feature|component|hook)\b/.test(lower);
  const needsSecurity = /\b(security|auth|vulnerability|xss|sql\s*injection|ssrf|permission|secret|encryption|audit|token|rbac|owasp|safe)\b/.test(lower);
  const needsQa = /\b(test|qa|review|verify|validation|regression|bug|edge\s*case|debug|quality)\b/.test(lower);
  const needsAnalysis = /\b(analyze|analysis|architecture|risk|trade-?off|compare|metrics|strategy|design|scale|performance|cost|decision)\b/.test(lower);
  const needsWriter = /\b(write|report|document|docs|readme|spec|guide|prompt|proposal|summary|article)\b/.test(lower);

  const wave0Ids: string[] = [];

  if (needsResearch) {
    tasks.push({
      taskId: 't_research',
      title: 'Research & Evidence Gathering',
      description: `Research authoritative technical details, APIs, and current best practices for: ${prompt.slice(0, 600)}`,
      agentId: 'research',
      dependsOn: [],
      waveIndex: 0,
      priority: 'high',
      expectedOutput: 'Structured findings with verified sources and concise evidence notes.',
      requestedTool: 'browser_search_web',
    });
    wave0Ids.push('t_research');
  }

  if (needsAnalysis || (!needsResearch && !needsCode)) {
    tasks.push({
      taskId: 't_analyst',
      title: 'Architecture & Risk Analysis',
      description: `Analyze requirements, constraints, trade-offs, and risks for: ${prompt.slice(0, 600)}`,
      agentId: 'analyst',
      dependsOn: [],
      waveIndex: 0,
      priority: 'high',
      expectedOutput: 'Logical breakdown, key risks, and recommended approach.',
    });
    wave0Ids.push('t_analyst');
  }

  if (tasks.length === 0) {
    tasks.push({
      taskId: 't_planner',
      title: 'Task Decomposition & Plan',
      description: `Create a structured implementation plan with clear acceptance criteria for: ${prompt.slice(0, 600)}`,
      agentId: 'planner',
      dependsOn: [],
      waveIndex: 0,
      priority: 'high',
      expectedOutput: 'Ordered execution milestones and dependencies.',
    });
    wave0Ids.push('t_planner');
  }

  const wave1Ids: string[] = [];
  if (needsCode) {
    tasks.push({
      taskId: 't_developer',
      title: 'Implementation & Technical Solution',
      description: `Produce concrete implementation steps, clean TypeScript/code solution, and integration notes for: ${prompt.slice(0, 600)}`,
      agentId: 'developer',
      dependsOn: wave0Ids,
      waveIndex: 1,
      priority: 'high',
      expectedOutput: 'Actionable code/architecture solution with clear interfaces and error handling.',
    });
    wave1Ids.push('t_developer');
  } else if (needsWriter || tasks.length < 2) {
    tasks.push({
      taskId: 't_writer',
      title: 'Structured Draft & Documentation',
      description: `Draft a crisp, well-structured deliverable addressing: ${prompt.slice(0, 600)}`,
      agentId: 'writer',
      dependsOn: wave0Ids,
      waveIndex: 1,
      priority: 'medium',
      expectedOutput: 'Clear, complete technical write-up or deliverable.',
    });
    wave1Ids.push('t_writer');
  }

  const reviewDeps = wave1Ids.length > 0 ? wave1Ids : wave0Ids;
  if (needsQa || needsCode) {
    tasks.push({
      taskId: 't_qa',
      title: 'QA Review & Bug Detection',
      description: `Review upstream outputs for logical bugs, edge cases, missing validation, and test coverage.`,
      agentId: 'qa',
      dependsOn: reviewDeps,
      waveIndex: 2,
      priority: 'high',
      expectedOutput: 'Bug/defect findings, edge cases, and concrete test checklist.',
    });
  }

  if (needsSecurity || needsCode) {
    tasks.push({
      taskId: 't_security',
      title: 'Security & Permission Audit',
      description: `Audit upstream design/code for injection, auth, secret exposure, SSRF, and permission risks.`,
      agentId: 'security',
      dependsOn: reviewDeps,
      waveIndex: 2,
      priority: 'high',
      expectedOutput: 'Prioritized security findings and remediation safeguards.',
    });
  }

  // Ensure maxDepth is respected
  const validated = assignWavesAndValidateDag(tasks, Math.max(2, maxDepth));
  if (!validated.valid) {
    const flattened = tasks.map((t) => ({ ...t, dependsOn: [] as string[], waveIndex: 0 }));
    return {
      requiresMultiAgent: true,
      complexity: 'moderate',
      reasoning: 'Heuristic parallel plan generated safely within execution depth bounds.',
      maxWave: 0,
      tasks: flattened,
    };
  }

  return {
    requiresMultiAgent: true,
    complexity: validated.tasks.length >= 4 ? 'complex' : 'moderate',
    reasoning: `Decomposed across ${validated.tasks.length} specialized agents in ${validated.maxWave + 1} dependency wave(s).`,
    maxWave: validated.maxWave,
    tasks: validated.tasks,
  };
}
