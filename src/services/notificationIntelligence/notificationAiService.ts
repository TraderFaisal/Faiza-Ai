import { executeProviderCompletion } from '../multiAgent/providerHub.ts';
import type { AutoReplyLanguage } from '../../types/autoReply.ts';
import type {
  NotificationAiAnalysis,
  NotificationCategory,
  NotificationPriority,
  NotificationRecord,
  NotificationSummary,
  NotificationSummaryWindow,
} from '../../types/notificationIntelligence.ts';
import {
  buildLocalNotificationSummary,
  classifyNotificationLocally,
  maskSensitiveContent,
} from './classifierAndRules.ts';

const VALID_CATEGORIES = new Set<NotificationCategory>([
  'urgent',
  'important',
  'personal',
  'business',
  'normal',
  'promotional',
  'security',
  'financial',
  'spam_like',
  'uncertain',
]);

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Performs AI-assisted deep notification classification using FAIZA's existing
 * multi-provider hub with automatic fallback. Strictly refuses to send OTP/financial
 * raw secrets to external models and enforces confidence threshold.
 */
export async function analyzeNotificationWithAi(params: {
  userId: number;
  record: NotificationRecord;
  preferredProvider?: string;
  fallbackEnabled?: boolean;
  privacyMode?: boolean;
  confidenceThreshold?: number;
}): Promise<{
  category: NotificationCategory;
  confidence: number;
  priority: NotificationPriority;
  analysis: NotificationAiAnalysis;
  usedFallback: boolean;
}> {
  const { userId, record } = params;
  const threshold = params.confidenceThreshold ?? 0.65;
  const masked = maskSensitiveContent(record.messagePreview, true);
  const local = classifyNotificationLocally(
    {
      packageName: record.packageName,
      appId: record.appId,
      appName: record.appName,
      sender: record.sender,
      title: record.title,
      messageText: masked.maskedText,
      isGroup: record.isGroup,
      isSilent: record.isSilent,
    },
    { confidenceThreshold: threshold }
  );

  // Never send sensitive security/financial messages or privacy-mode content to external AI
  if (
    params.privacyMode ||
    local.safetyLevel === 'blocked' ||
    local.category === 'security' ||
    local.category === 'financial' ||
    !masked.maskedText.trim()
  ) {
    return {
      category: local.category,
      confidence: local.confidence,
      priority: local.priority,
      analysis: local.analysis,
      usedFallback: false,
    };
  }

  const orderedProviders =
    params.fallbackEnabled === false
      ? [params.preferredProvider || 'gemini']
      : Array.from(
          new Set([
            params.preferredProvider || 'gemini',
            'gemini',
            'deepseek',
            'groq',
            'openrouter',
          ])
        );

  const systemInstruction = [
    'You are FAIZA Notification Intelligence classifier.',
    'Analyze the incoming notification metadata and masked message text.',
    'Return ONLY a valid JSON object matching this schema:',
    '{"category":"urgent|important|personal|business|normal|promotional|security|financial|spam_like|uncertain","confidence":0.0,"intent":"short string","contextSummary":"1 concise sentence","tone":"short string","urgencyScore":0,"businessRelevance":"none|low|medium|high","actionRequired":false,"suggestedAction":"short actionable string","replyNecessary":false}',
    'Rules: Be conservative. If unsure, return category "uncertain" and confidence < 0.6.',
    'Never invent sender relationships or hidden facts.',
  ].join('\n');

  const userPrompt = [
    `App: ${record.appName}`,
    `Sender: ${record.sender.slice(0, 80)}`,
    `Group Chat: ${record.isGroup ? 'yes' : 'no'}`,
    `Message (masked): ${masked.maskedText.slice(0, 400)}`,
  ].join('\n');

  for (const provider of orderedProviders) {
    try {
      const completion = await executeProviderCompletion({
        userId,
        agentId: 'notification_intelligence',
        taskId: `ni_analyze_${record.id}`,
        preferredProvider: provider as Parameters<typeof executeProviderCompletion>[0]['preferredProvider'],
        systemInstruction,
        userPrompt,
        timeoutMs: 12_000,
        maxRetries: 1,
        jsonMode: true,
        thinkingLevel: 'minimal',
      });
      const parsed = extractJsonObject(completion.text);
      if (!parsed) continue;

      const rawCat = String(parsed.category || 'uncertain').toLowerCase() as NotificationCategory;
      const conf = Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5));
      const finalCategory: NotificationCategory =
        VALID_CATEGORIES.has(rawCat) && (conf >= threshold || rawCat === 'security' || rawCat === 'financial')
          ? rawCat
          : 'uncertain';

      let priority: NotificationPriority = 'normal';
      if (record.isSilent) priority = 'silent';
      else if (finalCategory === 'urgent' || finalCategory === 'security') priority = 'urgent';
      else if (finalCategory === 'important' || finalCategory === 'business' || finalCategory === 'financial') priority = 'high';
      else if (finalCategory === 'promotional' || finalCategory === 'spam_like') priority = 'low';

      const bizRel =
        parsed.businessRelevance === 'high' ||
        parsed.businessRelevance === 'medium' ||
        parsed.businessRelevance === 'low'
          ? parsed.businessRelevance
          : 'none';

      return {
        category: finalCategory,
        confidence: Math.round(conf * 100) / 100,
        priority,
        usedFallback: provider !== orderedProviders[0],
        analysis: {
          intent: String(parsed.intent || local.analysis.intent).slice(0, 120),
          contextSummary: String(parsed.contextSummary || local.analysis.contextSummary).slice(0, 240),
          tone: String(parsed.tone || local.analysis.tone).slice(0, 60),
          urgencyScore: Math.max(0, Math.min(100, Math.round(Number(parsed.urgencyScore) || local.analysis.urgencyScore))),
          businessRelevance: bizRel,
          actionRequired: finalCategory === 'uncertain' ? false : Boolean(parsed.actionRequired),
          suggestedAction: String(parsed.suggestedAction || local.analysis.suggestedAction).slice(0, 180),
          replyNecessary:
            finalCategory === 'security' || finalCategory === 'financial' || finalCategory === 'spam_like'
              ? false
              : Boolean(parsed.replyNecessary),
          isDuplicate: local.analysis.isDuplicate,
          sensitiveDetected: local.analysis.sensitiveDetected || masked.wasMasked,
          sensitiveCategories: Array.from(new Set([...local.analysis.sensitiveCategories, ...masked.categories])),
          providerUsed: completion.provider || provider,
          modelUsed: completion.model,
          analyzedBy: 'ai_model',
          analyzedAt: new Date().toISOString(),
        },
      };
    } catch {
      continue;
    }
  }

  return {
    category: local.category,
    confidence: local.confidence,
    priority: local.priority,
    analysis: local.analysis,
    usedFallback: true,
  };
}

/**
 * Generates a grounded notification summary using FAIZA's existing provider hub,
 * falling back cleanly to a deterministic local digest if privacy mode is on or providers fail.
 */
export async function generateNotificationSummaryWithAi(params: {
  userId: number;
  records: NotificationRecord[];
  window: NotificationSummaryWindow;
  fromIso: string;
  toIso: string;
  language: AutoReplyLanguage;
  preferredProvider?: string;
  fallbackEnabled?: boolean;
  privacyMode?: boolean;
}): Promise<NotificationSummary> {
  const localDigest = buildLocalNotificationSummary(
    params.records,
    params.window,
    params.fromIso,
    params.toIso,
    params.language
  );

  // Skip LLM call if privacy mode is enabled or there are zero notifications
  const safeRecords = params.records
    .filter((r) => r.category !== 'security' && r.safetyLevel !== 'blocked')
    .slice(0, 45);

  if (params.privacyMode || safeRecords.length === 0) {
    return localDigest;
  }

  const lines = safeRecords.map((r) => {
    const masked = maskSensitiveContent(r.messagePreview, true).maskedText.slice(0, 120);
    return `[${r.category.toUpperCase()}${r.isRead ? ', read' : ', unread'}] ${r.appName} | ${r.sender}: ${masked}`;
  });

  const langLabel =
    params.language === 'bangla'
      ? 'Bengali script (বাংলা)'
      : params.language === 'banglish'
        ? 'Banglish (Bengali written in English letters)'
        : 'concise clear English';

  const systemInstruction = [
    'You are FAIZA Notification Intelligence summarizer.',
    `Write ONLY in ${langLabel}.`,
    'Summarize ONLY the real notifications provided below. Never invent messages, senders, or facts.',
    'Return ONLY a valid JSON object:',
    '{"headline":"1 crisp sentence","importantMessages":["..."],"businessMessages":["..."],"pendingReplies":["..."],"urgentAlerts":["..."],"suggestedActions":["..."]}',
  ].join('\n');

  const orderedProviders =
    params.fallbackEnabled === false
      ? [params.preferredProvider || 'gemini']
      : Array.from(
          new Set([
            params.preferredProvider || 'gemini',
            'gemini',
            'deepseek',
            'groq',
            'openrouter',
          ])
        );

  for (const provider of orderedProviders) {
    try {
      const completion = await executeProviderCompletion({
        userId: params.userId,
        agentId: 'notification_summary',
        taskId: `ni_sum_${Date.now()}`,
        preferredProvider: provider as Parameters<typeof executeProviderCompletion>[0]['preferredProvider'],
        systemInstruction,
        userPrompt: `Window: ${params.window}\nNotifications:\n${lines.join('\n')}`,
        timeoutMs: 15_000,
        maxRetries: 1,
        jsonMode: true,
        thinkingLevel: 'minimal',
      });
      const parsed = extractJsonObject(completion.text);
      if (!parsed || typeof parsed.headline !== 'string' || !parsed.headline.trim()) {
        continue;
      }
      const asStringList = (val: unknown, fallback: string[]) =>
        Array.isArray(val) ? val.slice(0, 6).map((x) => String(x || '').slice(0, 160)).filter(Boolean) : fallback;

      return {
        ...localDigest,
        headline: String(parsed.headline).trim().slice(0, 220),
        importantMessages: asStringList(parsed.importantMessages, localDigest.importantMessages),
        businessMessages: asStringList(parsed.businessMessages, localDigest.businessMessages),
        pendingReplies: asStringList(parsed.pendingReplies, localDigest.pendingReplies),
        urgentAlerts: asStringList(parsed.urgentAlerts, localDigest.urgentAlerts),
        suggestedActions: asStringList(parsed.suggestedActions, localDigest.suggestedActions),
        generatedBy: 'ai_model',
        providerUsed: completion.provider || provider,
      };
    } catch {
      continue;
    }
  }

  return localDigest;
}
