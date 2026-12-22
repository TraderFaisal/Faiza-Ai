import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { memories } from '../../db/schema.ts';
import { fetchReadableWebpage, searchWebWithGemini } from '../browserService.ts';
import { assertSafePublicUrl } from '../publicApisEngine.ts';
import { runWithGeminiFailover } from '../gemini/serverClient.ts';
import { recordUltronToolAudit } from './store.ts';
import type {
  UltronModeConfig,
  UltronToolAuditEntry,
  UltronToolDefinition,
  UltronToolId,
} from '../../types/ultron.ts';

export const ULTRON_TOOL_CATALOG: UltronToolDefinition[] = [
  {
    id: 'calculator',
    name: 'Precision Calculator',
    description: 'Safely evaluates mathematical expressions without dynamic code execution.',
    requiresConfirmation: false,
    platformNote: 'Web & Android',
    inputHint: '{ expression: "(128 * 4.5) / 2" }',
    permissionKey: 'calculator',
  },
  {
    id: 'web_search',
    name: 'Web Search',
    description: 'Searches live web sources via FAIZA Gemini grounded search.',
    requiresConfirmation: false,
    platformNote: 'Web & Android (requires internet)',
    inputHint: '{ query: "latest Nemotron models" }',
    permissionKey: 'webSearch',
  },
  {
    id: 'browser_fetch',
    name: 'Browser Reader',
    description: 'Fetches readable content from a public HTTPS webpage with SSRF guards.',
    requiresConfirmation: true,
    platformNote: 'Web & Android (public HTTP/HTTPS only)',
    inputHint: '{ url: "https://example.com" }',
    permissionKey: 'browserAccess',
  },
  {
    id: 'file_analysis',
    name: 'File & Code Analysis',
    description: 'Analyzes pasted code, logs, or JSON/text for structure, size, and secret hygiene.',
    requiresConfirmation: false,
    platformNote: 'Web & Android',
    inputHint: '{ content: "...", filename: "app.ts" }',
    permissionKey: 'fileAnalysis',
  },
  {
    id: 'screenshot_analysis',
    name: 'Screenshot / Vision Inspector',
    description: 'Analyzes an uploaded screenshot or image using Gemini Vision.',
    requiresConfirmation: false,
    platformNote: 'Web & Android (image data URL required)',
    inputHint: '{ imageDataUrl: "data:image/png;base64,...", question: "Explain this screen" }',
    permissionKey: 'visionAccess',
  },
  {
    id: 'memory_lookup',
    name: 'Memory Context Lookup',
    description: 'Reads relevant entries from your existing FAIZA memory store without duplicating data.',
    requiresConfirmation: false,
    platformNote: 'Web & Android (respects user privacy settings)',
    inputHint: '{ query: "preferred language" }',
    permissionKey: 'memoryAccess',
  },
  {
    id: 'device_action',
    name: 'Device Action Bridge',
    description: 'Prepares a permitted Android/device action request (never executes arbitrary shell commands).',
    requiresConfirmation: true,
    platformNote: 'Android uses supported Capacitor APIs; Windows PC control requires an optional separate companion app.',
    inputHint: '{ action: "open_browser", target: "https://example.com" }',
    permissionKey: 'deviceActions',
  },
];

const TOOL_MAP = new Map<UltronToolId, UltronToolDefinition>(
  ULTRON_TOOL_CATALOG.map((t) => [t.id, t])
);

const SAFE_DEVICE_ACTIONS = new Set([
  'open_url',
  'open_settings',
  'toggle_voice',
  'notify_user',
]);

/**
 * Safe recursive-descent arithmetic evaluator supporting +, -, *, /, %, ^, and parentheses.
 * Never uses eval() or new Function().
 */
export function evaluateSafeArithmetic(raw: string): number {
  const expr = raw.replace(/\s+/g, '');
  if (!expr || expr.length > 200) {
    throw new Error('Expression must be between 1 and 200 characters.');
  }
  if (!/^[0-9+\-*/%^().]+$/.test(expr)) {
    throw new Error('Expression contains unsupported characters.');
  }

  let pos = 0;

  const peek = () => expr[pos] || '';
  const consume = () => expr[pos++] || '';

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) {
        throw new Error('Division by zero is not allowed.');
      }
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exponent = parsePower();
      if (Math.abs(exponent) > 100) throw new Error('Exponent too large.');
      base = Math.pow(base, exponent);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Mismatched parentheses.');
      return val;
    }
    const start = pos;
    let dots = 0;
    while (/[0-9.]/.test(peek())) {
      if (peek() === '.') {
        dots += 1;
        if (dots > 1) throw new Error('Invalid decimal number.');
      }
      consume();
    }
    if (pos === start) throw new Error(`Unexpected token at position ${pos}.`);
    const num = Number(expr.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Result is not finite.');
    return num;
  };

  const result = parseExpression();
  if (pos !== expr.length) {
    throw new Error(`Unexpected trailing input at position ${pos}.`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Calculated result exceeded finite bounds.');
  }
  return Number(result.toPrecision(12));
}

export function analyzeTextContent(content: string, filename = 'input.txt'): {
  filename: string;
  chars: number;
  lines: number;
  words: number;
  secretWarnings: string[];
  jsonValid?: boolean;
  summary: string;
} {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 80) || 'input.txt';
  const trimmed = content.slice(0, 40_000);
  const lines = trimmed ? trimmed.split(/\r?\n/).length : 0;
  const words = trimmed.trim() ? trimmed.trim().split(/\s+/).length : 0;
  const secretWarnings: string[] = [];

  if (/\bAIza[0-9A-Za-z_-]{20,}\b/.test(trimmed)) secretWarnings.push('Possible Google API key pattern detected.');
  if (/\bsk-[0-9A-Za-z_-]{16,}\b/.test(trimmed)) secretWarnings.push('Possible OpenAI/OpenRouter secret key detected.');
  if (/\bgsk_[0-9A-Za-z]{20,}\b/.test(trimmed)) secretWarnings.push('Possible Groq API key detected.');
  if (/\bnvapi-[0-9A-Za-z_-]{16,}\b/.test(trimmed)) secretWarnings.push('Possible NVIDIA API key detected.');
  if (/\bghp_[0-9A-Za-z]{20,}\b/.test(trimmed)) secretWarnings.push('Possible GitHub token detected.');
  if (/BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/.test(trimmed)) secretWarnings.push('Private key block detected.');

  let jsonValid: boolean | undefined;
  if (safeName.toLowerCase().endsWith('.json') || trimmed.trim().startsWith('{') || trimmed.trim().startsWith('[')) {
    try {
      JSON.parse(trimmed);
      jsonValid = true;
    } catch {
      jsonValid = false;
    }
  }

  const summary =
    `${safeName}: ${lines} lines, ${words} words, ${trimmed.length} chars` +
    (typeof jsonValid === 'boolean' ? `, JSON ${jsonValid ? 'valid' : 'invalid'}` : '') +
    (secretWarnings.length > 0 ? `. Warnings: ${secretWarnings.join(' ')}` : '. No obvious secret leaks detected.');

  return {
    filename: safeName,
    chars: trimmed.length,
    lines,
    words,
    secretWarnings,
    jsonValid,
    summary,
  };
}

export function getUltronToolDefinition(toolId: string): UltronToolDefinition | null {
  return TOOL_MAP.get(toolId as UltronToolId) || null;
}

export interface ExecuteUltronToolResult {
  ok: boolean;
  toolId: UltronToolId;
  requiresConfirmation?: boolean;
  blocked?: boolean;
  summary: string;
  data?: unknown;
  error?: string;
  auditEntry: UltronToolAuditEntry;
}

function withToolTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Tool timed out after ${timeoutMs}ms.`)), timeoutMs);
    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function executeUltronTool(params: {
  userId: number;
  config: UltronModeConfig;
  toolId: UltronToolId;
  input: Record<string, unknown>;
  confirmed?: boolean;
  timeoutMs?: number;
}): Promise<ExecuteUltronToolResult> {
  const def = getUltronToolDefinition(params.toolId);
  if (!def) {
    const auditEntry = await recordUltronToolAudit({
      userId: params.userId,
      toolId: String(params.toolId),
      target: 'unknown',
      status: 'BLOCKED',
      summary: 'Tool is not in the Ultron allowlist.',
    });
    return {
      ok: false,
      toolId: params.toolId,
      blocked: true,
      summary: 'Blocked: Tool is not permitted in the Ultron allowlist.',
      error: 'Tool not allowlisted.',
      auditEntry,
    };
  }

  if (!params.config.toolPermissions[def.permissionKey]) {
    const auditEntry = await recordUltronToolAudit({
      userId: params.userId,
      toolId: def.id,
      target: def.permissionKey,
      status: 'BLOCKED',
      summary: `Permission "${def.permissionKey}" is disabled in Ultron Settings.`,
    });
    return {
      ok: false,
      toolId: def.id,
      blocked: true,
      summary: `Blocked: Enable "${def.name}" permission in Ultron Settings to run this tool.`,
      error: 'Permission denied.',
      auditEntry,
    };
  }

  const mustConfirm =
    def.requiresConfirmation &&
    (params.config.requireConfirmation || def.id === 'device_action') &&
    !params.confirmed;

  if (mustConfirm) {
    const targetPreview = String(
      params.input.url || params.input.target || params.input.action || def.id
    ).slice(0, 140);
    const auditEntry = await recordUltronToolAudit({
      userId: params.userId,
      toolId: def.id,
      target: targetPreview,
      status: 'PENDING_CONFIRM',
      summary: `Awaiting user confirmation for ${def.name}.`,
    });
    return {
      ok: false,
      toolId: def.id,
      requiresConfirmation: true,
      summary: `Confirmation required before executing ${def.name} (${targetPreview}).`,
      auditEntry,
    };
  }

  const timeoutMs = Math.max(2_000, Math.min(35_000, params.timeoutMs ?? 15_000));

  try {
    if (def.id === 'calculator') {
      const expression = typeof params.input.expression === 'string' ? params.input.expression : '';
      const result = evaluateSafeArithmetic(expression);
      const summary = `${expression.trim()} = ${result}`;
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: expression.slice(0, 100),
        status: 'EXECUTED',
        summary,
      });
      return { ok: true, toolId: def.id, summary, data: { expression, result }, auditEntry };
    }

    if (def.id === 'web_search') {
      const query = typeof params.input.query === 'string' ? params.input.query.trim() : '';
      if (!query || query.length > 300) {
        throw new Error('Provide a search query between 1 and 300 characters.');
      }
      const res = await withToolTimeout(searchWebWithGemini(params.userId, query), timeoutMs);
      const topTitles = (res.results || [])
        .slice(0, 5)
        .map((r) => `- ${r.title} (${r.url}): ${r.snippet || ''}`)
        .join('\n');
      const summary =
        res.results && res.results.length > 0
          ? `Found ${res.results.length} sources for "${query}".\n${topTitles}`
          : res.error || `No web results found for "${query}".`;
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: query,
        status: 'EXECUTED',
        summary: `Retrieved ${res.results?.length || 0} web sources.`,
      });
      return { ok: true, toolId: def.id, summary, data: res, auditEntry };
    }

    if (def.id === 'browser_fetch') {
      const rawUrl = typeof params.input.url === 'string' ? params.input.url.trim() : '';
      if (!rawUrl) throw new Error('Target URL is required.');
      // Reuse FAIZA's strict public URL / SSRF protection
      assertSafePublicUrl(rawUrl);
      const page = await withToolTimeout(fetchReadableWebpage(params.userId, rawUrl, false), timeoutMs);
      const excerpt = page.textContent.slice(0, 1600);
      const summary = `Fetched "${page.title}" (${page.finalUrl}): ${excerpt}`;
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: page.finalUrl,
        status: 'EXECUTED',
        summary: `Read webpage "${page.title}" (${page.textContent.length} chars).`,
      });
      return {
        ok: true,
        toolId: def.id,
        summary,
        data: { title: page.title, url: page.finalUrl, excerpt },
        auditEntry,
      };
    }

    if (def.id === 'file_analysis') {
      const content = typeof params.input.content === 'string' ? params.input.content : '';
      const filename = typeof params.input.filename === 'string' ? params.input.filename : 'snippet.txt';
      if (!content.trim()) throw new Error('Provide text or code content to analyze.');
      const report = analyzeTextContent(content, filename);
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: report.filename,
        status: 'EXECUTED',
        summary: report.summary,
      });
      return { ok: true, toolId: def.id, summary: report.summary, data: report, auditEntry };
    }

    if (def.id === 'screenshot_analysis') {
      const imageDataUrl =
        typeof params.input.imageDataUrl === 'string' ? params.input.imageDataUrl.trim() : '';
      const question =
        typeof params.input.question === 'string' && params.input.question.trim()
          ? params.input.question.trim().slice(0, 500)
          : 'Describe this screenshot concisely and note any actionable items.';
      const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        throw new Error('Provide a valid PNG/JPEG/WebP image data URL for screenshot analysis.');
      }
      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const base64 = match[2];
      if (base64.length > 6_000_000) {
        throw new Error('Image is too large (max ~4MB base64).');
      }
      const analysis = await withToolTimeout(
        runWithGeminiFailover(
          params.userId,
          async ({ ai }) => {
            const resp = await ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              input: [
                { type: 'text', text: question },
                { type: 'image', data: base64, mime_type: mimeType },
              ],
              store: false,
            });
            return (resp.output_text ?? '').trim();
          },
          { endpoint: 'ultron_vision', model: 'gemini-3.5-flash-lite' }
        ),
        timeoutMs
      );
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: mimeType,
        status: 'EXECUTED',
        summary: `Vision analyzed screenshot (${analysis.length} chars).`,
      });
      return {
        ok: true,
        toolId: def.id,
        summary: analysis || 'Image analyzed with no text returned.',
        data: { analysis },
        auditEntry,
      };
    }

    if (def.id === 'memory_lookup') {
      const query = typeof params.input.query === 'string' ? params.input.query.trim().toLowerCase() : '';
      const rows = await db
        .select({
          id: memories.id,
          title: memories.title,
          memoryType: memories.memoryType,
          memoryContent: memories.memoryContent,
          updatedAt: memories.updatedAt,
        })
        .from(memories)
        .where(and(eq(memories.userId, params.userId)))
        .orderBy(desc(memories.updatedAt))
        .limit(40)
        .catch(() => []);

      const tokens = query.split(/\s+/).filter((t) => t.length >= 2);
      const filtered =
        tokens.length === 0
          ? rows.slice(0, 6)
          : rows
              .filter((r) => {
                const hay = `${r.title} ${r.memoryType} ${r.memoryContent}`.toLowerCase();
                return tokens.some((tok) => hay.includes(tok));
              })
              .slice(0, 8);

      const summary =
        filtered.length > 0
          ? filtered.map((m) => `[${m.memoryType}] ${m.title}: ${m.memoryContent}`).join('\n')
          : 'No matching memories found in your existing FAIZA memory store.';

      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: query || 'recent',
        status: 'EXECUTED',
        summary: `Retrieved ${filtered.length} relevant memory records.`,
      });
      return { ok: true, toolId: def.id, summary, data: { memories: filtered }, auditEntry };
    }

    if (def.id === 'device_action') {
      const action = typeof params.input.action === 'string' ? params.input.action.trim().toLowerCase() : '';
      const target = typeof params.input.target === 'string' ? params.input.target.trim().slice(0, 200) : '';
      if (!SAFE_DEVICE_ACTIONS.has(action)) {
        const auditEntry = await recordUltronToolAudit({
          userId: params.userId,
          toolId: def.id,
          target: action || 'invalid',
          status: 'BLOCKED',
          summary: `Blocked unsupported or shell-like action "${action}".`,
        });
        return {
          ok: false,
          toolId: def.id,
          blocked: true,
          summary: `Blocked: "${action}" is not allowed. Arbitrary shell execution and direct Windows PC control are disabled.`,
          error: 'Action not allowlisted.',
          auditEntry,
        };
      }
      if (action === 'open_url' && target) {
        assertSafePublicUrl(target);
      }
      const summary = `Approved safe client action "${action}"${target ? ` (${target})` : ''}. Direct Windows PC mouse/keyboard automation requires an optional local companion service.`;
      const auditEntry = await recordUltronToolAudit({
        userId: params.userId,
        toolId: def.id,
        target: `${action}:${target}`,
        status: 'EXECUTED',
        summary,
      });
      return {
        ok: true,
        toolId: def.id,
        summary,
        data: { clientAction: { action, target }, windowsCompanionRequired: true },
        auditEntry,
      };
    }

    throw new Error('Unhandled tool.');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution failed.';
    const auditEntry = await recordUltronToolAudit({
      userId: params.userId,
      toolId: def.id,
      target: String(params.input.url || params.input.query || params.input.expression || def.id).slice(0, 140),
      status: 'FAILED',
      summary: message,
    });
    return { ok: false, toolId: def.id, summary: message, error: message, auditEntry };
  }
}
