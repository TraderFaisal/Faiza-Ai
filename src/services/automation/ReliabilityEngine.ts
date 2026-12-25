/**
 * Reliability, Error Classification, Retry, and Loop-Protection Engine
 * for FAIZA Mobile Control Agent.
 */

export type AutomationErrorCategory =
  | 'permission_missing'
  | 'target_not_found'
  | 'stale_target'
  | 'action_rejected'
  | 'protected_screen'
  | 'timeout'
  | 'cancelled'
  | 'unsupported_app'
  | 'network_error'
  | 'duplicate_action'
  | 'unknown';

export interface StructuredActionError {
  category: AutomationErrorCategory;
  target: string;
  method: string;
  fallbackMethod?: string;
  reason: string;
  nextStep: string;
  retryable: boolean;
  timestamp: string;
}

export function classifyAutomationError(rawMessage: string, explicitCategory?: string): AutomationErrorCategory {
  if (explicitCategory) {
    const valid: AutomationErrorCategory[] = [
      'permission_missing',
      'target_not_found',
      'stale_target',
      'action_rejected',
      'protected_screen',
      'timeout',
      'cancelled',
      'unsupported_app',
      'network_error',
      'duplicate_action',
      'unknown',
    ];
    if (valid.includes(explicitCategory as AutomationErrorCategory)) {
      return explicitCategory as AutomationErrorCategory;
    }
  }
  const msg = (rawMessage || '').toLowerCase();
  if (/cancel|aborted|emergency stop/.test(msg)) return 'cancelled';
  if (/accessibility_disabled|permission|not granted|denied/.test(msg)) return 'permission_missing';
  if (/password|otp|pin|banking|secure|protected/.test(msg)) return 'protected_screen';
  if (/timeout|timed out/.test(msg)) return 'timeout';
  if (/stale|generation changed|outdated/.test(msg)) return 'stale_target';
  if (/not found|unavailable|no editable|no matching/.test(msg)) return 'target_not_found';
  if (/declined|rejected|did not accept|failed to dispatch/.test(msg)) return 'action_rejected';
  if (/not installed|unsupported/.test(msg)) return 'unsupported_app';
  if (/network|fetch|offline|5\d\d/.test(msg)) return 'network_error';
  return 'unknown';
}

export function buildStructuredError(params: {
  target: string;
  method: string;
  reason: string;
  fallbackMethod?: string;
  explicitCategory?: string;
}): StructuredActionError {
  const category = classifyAutomationError(params.reason, params.explicitCategory);
  const retryable =
    category === 'target_not_found' ||
    category === 'stale_target' ||
    category === 'timeout' ||
    category === 'network_error' ||
    category === 'action_rejected';

  const nextStepMap: Record<AutomationErrorCategory, string> = {
    permission_missing: 'Grant the required Android permission in Permission Center and retry.',
    target_not_found: 'Refresh the screen, scroll slightly, or request user assistance.',
    stale_target: 'Re-observe the screen hierarchy and re-resolve target before retrying.',
    action_rejected: 'Fall back to coordinate gesture tap or ask the user to tap manually.',
    protected_screen: 'Blocked for security. Ask the user to complete this protected screen manually.',
    timeout: 'Retry once with bounded backoff or check device responsiveness.',
    cancelled: 'Task stopped by user request.',
    unsupported_app: 'Inform the user and suggest a supported alternative.',
    network_error: 'Check internet connectivity and retry.',
    duplicate_action: 'Break the loop and ask the user for clarification.',
    unknown: 'Inspect the error log and request user assistance.',
  };

  return {
    category,
    target: params.target,
    method: params.method,
    fallbackMethod: params.fallbackMethod,
    reason: params.reason,
    nextStep: nextStepMap[category],
    retryable,
    timestamp: new Date().toISOString(),
  };
}

export function formatStructuredErrorMessage(err: StructuredActionError): string {
  const parts = [
    `Target: ${err.target}`,
    `Method: ${err.method}`,
    `Result: Failed (${err.category})`,
  ];
  if (err.fallbackMethod) parts.push(`Fallback: ${err.fallbackMethod}`);
  parts.push(`Reason: ${err.reason}`);
  parts.push(`Next step: ${err.nextStep}`);
  return parts.join(' | ');
}

export class DuplicateActionGuard {
  private signatures: string[] = [];
  private readonly maxRepeat: number;

  constructor(maxRepeat = 2) {
    this.maxRepeat = Math.max(1, maxRepeat);
  }

  recordAndCheck(signature: string): { isDuplicateLoop: boolean; count: number } {
    this.signatures.push(signature);
    if (this.signatures.length > 20) {
      this.signatures.shift();
    }
    const recent = this.signatures.slice(-6);
    const count = recent.filter((s) => s === signature).length;
    return {
      isDuplicateLoop: count > this.maxRepeat,
      count,
    };
  }

  reset() {
    this.signatures = [];
  }
}

export async function withActionTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label = 'Action'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms.`));
        }, Math.max(200, timeoutMs));
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function executeWithBoundedRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: {
    maxRetries?: number;
    baseDelayMs?: number;
    shouldRetry?: (resultOrErr: unknown, isError: boolean) => boolean;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const maxRetries = Math.max(0, Math.min(4, options.maxRetries ?? 2));
  const baseDelayMs = Math.max(50, options.baseDelayMs ?? 250);
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new Error('Cancelled by user.');
    }
    try {
      const result = await fn(attempt);
      if (attempt < maxRetries && options.shouldRetry && options.shouldRetry(result, false)) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
        continue;
      }
      return result;
    } catch (err) {
      lastError = err;
      const retryable = options.shouldRetry ? options.shouldRetry(err, true) : true;
      if (attempt >= maxRetries || !retryable) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}
