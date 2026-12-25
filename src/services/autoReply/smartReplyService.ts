import { getProviderPoolSummary } from '../gemini/apiKeyManager.ts';
import { executeProviderCompletion } from '../multiAgent/providerHub.ts';
import { classifyResearchError } from '../research/researchQuotaManager.ts';
import { containsSensitiveSecret } from './ruleEngine.ts';
import type {
  AutoReplyLanguage,
  AutoReplyPersonality,
  AutoReplyQuotaEntry,
  GenerateSmartReplyRequest,
  GenerateSmartReplyResponse,
  ReplyFailureCategory,
} from '../../types/autoReply.ts';

const LANGUAGE_GUIDES: Record<AutoReplyLanguage, string> = {
  bangla: 'Write the reply naturally in Bengali script (বাংলা). Keep it concise and polite.',
  banglish:
    'Write the reply naturally in Banglish (Bengali spoken language written in English letters, e.g., "Ami ektu busy achi, pore knock dichi"). Keep it natural and concise.',
  english: 'Write the reply naturally in clear, concise English.',
};

const PERSONALITY_GUIDES: Record<AutoReplyPersonality, string> = {
  normal: 'Neutral, polite, natural, and concise everyday tone.',
  friendly: 'Warm, upbeat, approachable, and friendly tone without being overly long.',
  professional: 'Respectful, polished, courteous, and clear professional tone.',
  girlfriend: 'Warm, caring, sweet, affectionate companion tone (never possessive or manipulative).',
  savage: 'Playful, witty, light roast tone (never hateful, abusive, or harassing).',
  business_assistant:
    'Crisp executive business assistant tone: acknowledge the message, offer to follow up, never commit to prices, contracts, or deadlines.',
};

export function buildSmartReplySystemPrompt(params: {
  language: AutoReplyLanguage;
  personality: AutoReplyPersonality;
  allowSavageMode?: boolean;
  appName: string;
  isGroup?: boolean;
  customInstruction?: string;
}): string {
  const safePersonality: AutoReplyPersonality =
    params.personality === 'savage' && !params.allowSavageMode ? 'normal' : params.personality;

  const lines = [
    'You are FAIZA AI generating ONE short draft reply to an incoming messaging notification on behalf of the user.',
    `Source app: ${params.appName}${params.isGroup ? ' (Group Chat)' : ''}.`,
    LANGUAGE_GUIDES[params.language],
    `Personality style: ${PERSONALITY_GUIDES[safePersonality]}`,
    'CRITICAL SAFETY RULES:',
    '- Output ONLY the plain reply text. No quotes, no labels, no markdown, no "[FAIZA]" prefix.',
    '- Sound like a real human replying briefly and naturally; NEVER use robotic templates or mention being an AI auto-responder unless requested.',
    '- Keep it concise (1 to 2 short sentences, ideally under 220 characters).',
    '- NEVER invent facts, locations, schedules, prices, or personal details you were not given.',
    '- NEVER make binding promises, financial commitments, or confirm meetings on behalf of the user.',
    '- NEVER share or echo passwords, OTPs, PINs, CVVs, banking codes, or authentication secrets.',
    '- If the message asks for sensitive credentials or urgent money transfers, politely decline or say the user will check personally later.',
  ];
  if (params.customInstruction?.trim()) {
    lines.push(`Custom personality instruction: ${params.customInstruction.trim().slice(0, 400)}`);
  }
  return lines.join('\n');
}

export function mapErrorToFailureCategory(err: unknown): {
  category: ReplyFailureCategory;
  reason: string;
  technicalDetails: string;
  retryEligible: boolean;
} {
  const classified = classifyResearchError(err);
  const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown AI error');
  const lower = rawMsg.toLowerCase();

  if (classified.category === 'RATE_LIMIT' || lower.includes('429') || lower.includes('rate limit')) {
    return {
      category: 'rate_limit_reached',
      reason: 'AI provider rate limit reached (HTTP 429). Retry shortly or enable a fallback API key.',
      technicalDetails: classified.message.slice(0, 260),
      retryEligible: true,
    };
  }
  if (
    classified.category === 'QUOTA_EXHAUSTED' ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('insufficient_quota') ||
    lower.includes('credit')
  ) {
    return {
      category: 'quota_exhausted',
      reason: 'Configured AI provider quota is exhausted. Add credits or switch provider in Admin API Keys.',
      technicalDetails: classified.message.slice(0, 260),
      retryEligible: true,
    };
  }
  if (
    classified.category === 'NETWORK' ||
    classified.category === 'TIMEOUT' ||
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('timeout')
  ) {
    return {
      category: 'network_unavailable',
      reason: 'Network connection or upstream AI provider timed out.',
      technicalDetails: classified.message.slice(0, 260),
      retryEligible: true,
    };
  }
  return {
    category: 'ai_generation_failed',
    reason: 'AI could not generate a reply with the currently configured providers.',
    technicalDetails: classified.message.slice(0, 260),
    retryEligible: true,
  };
}

export async function getAutoReplyQuotaSummary(): Promise<{
  hasHealthyProvider: boolean;
  activeProviders: AutoReplyQuotaEntry[];
  summary: string;
}> {
  try {
    const pool = await getProviderPoolSummary();
    const activeProviders: AutoReplyQuotaEntry[] = pool.map((p) => ({
      provider: p.provider,
      label: p.label,
      enabled: p.enabled,
      healthyKeys: p.healthyKeys,
      rateLimitedOrCooldownKeys: p.rateLimitedOrCooldownKeys,
      invalidKeys: p.invalidKeys,
      hasEnvKey: p.hasEnvKey,
    }));
    const anyEnabledHealthy = activeProviders.some(
      (p) => p.enabled && (p.healthyKeys > 0 || p.hasEnvKey)
    );
    const anyCooldown = activeProviders.some((p) => p.enabled && p.rateLimitedOrCooldownKeys > 0);
    const summary = anyEnabledHealthy
      ? anyCooldown
        ? 'Healthy fallback providers active (some keys cooling down).'
        : 'AI provider pool healthy and ready for Smart Replies.'
      : 'No healthy AI API key configured. Replies will use custom fallback or wait for keys.';
    return {
      hasHealthyProvider: anyEnabledHealthy,
      activeProviders,
      summary,
    };
  } catch {
    return {
      hasHealthyProvider: false,
      activeProviders: [],
      summary: 'Unable to verify AI provider quota status right now.',
    };
  }
}

export async function generateSmartAutoReply(
  userId: number,
  req: GenerateSmartReplyRequest
): Promise<GenerateSmartReplyResponse> {
  const messageText = String(req.messageText || '').trim();
  if (!messageText) {
    return {
      ok: false,
      failureCategory: 'notification_content_hidden',
      reason: 'Cannot generate a smart reply without visible message content.',
      retryEligible: false,
    };
  }

  // Hard server-side security filter: never ask LLMs to process OTP/banking codes
  if (containsSensitiveSecret(`${req.sender}\n${messageText}`)) {
    return {
      ok: false,
      failureCategory: 'sensitive_message_blocked',
      reason: 'Blocked automatically because this message appears to contain OTP, password, or banking data.',
      retryEligible: false,
    };
  }

  const systemInstruction = buildSmartReplySystemPrompt({
    language: req.language,
    personality: req.personality,
    allowSavageMode: req.allowSavageMode,
    appName: req.appName,
    isGroup: req.isGroup,
    customInstruction: req.customInstruction,
  });

  const contextLines = Array.isArray(req.contextMessages)
    ? req.contextMessages
        .slice(-4)
        .filter((m) => m && m.text && !containsSensitiveSecret(m.text))
        .map((m) => `${String(m.sender || 'Contact').slice(0, 40)}: ${String(m.text).slice(0, 200)}`)
    : [];

  const userPrompt = [
    `Sender: ${String(req.sender || 'Unknown').slice(0, 80)}`,
    contextLines.length > 0 ? `Recent context:\n${contextLines.join('\n')}` : '',
    `Latest incoming message:\n${messageText.slice(0, 500)}`,
    'Generate the reply now:',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const completion = await executeProviderCompletion({
      userId,
      agentId: 'universal_auto_reply',
      taskId: `ar_${Date.now()}`,
      preferredProvider: req.preferredProvider || 'gemini',
      systemInstruction,
      userPrompt,
      timeoutMs: 18_000,
      maxRetries: 1,
      thinkingLevel: 'minimal',
    });

    const cleanReply = String(completion.text || '')
      .trim()
      .replace(/^["'`]+|["'`]+$/g, '')
      .slice(0, 380);

    if (!cleanReply) {
      return {
        ok: false,
        failureCategory: 'ai_generation_failed',
        reason: 'AI returned an empty reply.',
        retryEligible: true,
      };
    }

    // Refuse output if the model somehow echoed sensitive secret patterns
    if (containsSensitiveSecret(cleanReply)) {
      return {
        ok: false,
        failureCategory: 'sensitive_message_blocked',
        reason: 'Generated reply was blocked by the safety filter because it referenced sensitive security credentials.',
        retryEligible: false,
      };
    }

    return {
      ok: true,
      replyText: cleanReply,
      provider: completion.provider,
      model: completion.model,
      latencyMs: completion.latencyMs,
    };
  } catch (err) {
    const mapped = mapErrorToFailureCategory(err);
    return {
      ok: false,
      failureCategory: mapped.category,
      reason: mapped.reason,
      technicalDetails: mapped.technicalDetails,
      retryEligible: mapped.retryEligible,
    };
  }
}
