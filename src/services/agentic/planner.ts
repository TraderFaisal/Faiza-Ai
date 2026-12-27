import { callDeepSeek, extractSafeJsonObject } from './deepseekEngine.ts';
import {
  classifyStepRisk,
  getAgenticToolByName,
  listAgenticToolMetas,
  sanitizeUntrustedText,
} from './toolRegistry.ts';
import type {
  AgenticComplexity,
  AgenticDomain,
  AgenticModelId,
  AgenticRetryPolicy,
  AgenticRiskLevel,
} from '../../types/agentic.ts';

export interface PlannedAgenticStep {
  stepIndex: number;
  title: string;
  description: string;
  objective: string;
  toolName: string;
  inputParams: Record<string, unknown>;
  expectedResult: string;
  riskLevel: AgenticRiskLevel;
  requiresApproval: boolean;
  verificationMethod: string;
  retryPolicy: AgenticRetryPolicy;
  dependencies: number[];
}

export interface AgenticPlanResult {
  complexity: AgenticComplexity;
  domain: AgenticDomain;
  summary: string;
  steps: PlannedAgenticStep[];
  providerUsed: string;
  modelUsed: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  usedFallbackPlanner: boolean;
}

export function classifyObjective(objective: string): {
  complexity: AgenticComplexity;
  domain: AgenticDomain;
  suggestedMinSteps: number;
} {
  const low = objective.toLowerCase();

  let domain: AgenticDomain = 'GENERAL';
  if (/android|launch app|accessibility|tap button|phone screen|mobile app/.test(low)) {
    domain = 'ANDROID_AUTOMATION';
  } else if (/youtube|yt channel|subscribers|video views|thumbnail|watch time/.test(low)) {
    domain = 'YOUTUBE_RESEARCH';
  } else if (/instagram|ig account|reels|professional dashboard|followers|ig insights/.test(low)) {
    domain = 'INSTAGRAM_AUDIT';
  } else if (/email|gmail|send message|whatsapp|publish post|social post/.test(low)) {
    domain = 'COMMUNICATION';
  } else if (/browse|open website|navigate to|scrape|read page/.test(low)) {
    domain = 'BROWSER_AUTOMATION';
  } else if (/research|analyze|compare|strategy|market|competitor|seo|growth|audit/.test(low)) {
    domain = 'WEB_RESEARCH';
  }

  const wordCount = objective.trim().split(/\s+/).length;
  const multiSignals = (low.match(/\b(and|also|then|analyze|research|compare|create|strategy|report|calendar|seo|audit|why|growth|competitor|steps?)\b/g) || []).length;

  let complexity: AgenticComplexity = 'MODERATE';
  let suggestedMinSteps = 8;

  if (domain === 'YOUTUBE_RESEARCH' || domain === 'INSTAGRAM_AUDIT' || multiSignals >= 4 || wordCount >= 22) {
    complexity = 'DEEP_RESEARCH';
    suggestedMinSteps = 25;
  } else if (multiSignals >= 2 || wordCount >= 12 || domain === 'WEB_RESEARCH') {
    complexity = 'COMPLEX';
    suggestedMinSteps = 14;
  } else if (wordCount <= 6 && domain === 'GENERAL') {
    complexity = 'SIMPLE';
    suggestedMinSteps = 4;
  }

  return { complexity, domain, suggestedMinSteps };
}

function extractSubjectName(objective: string): string {
  const ytMatch = objective.match(/research\s+(?:the\s+)?(.+?)\s+(?:youtube|yt)\s+channel/i);
  if (ytMatch?.[1]) return ytMatch[1].trim().replace(/["']/g, '');
  const igMatch = objective.match(/@([a-zA-Z0-9._]+)/);
  if (igMatch?.[1]) return igMatch[1];
  const quoted = objective.match(/["']([^"']{3,60})["']/);
  if (quoted?.[1]) return quoted[1].trim();
  return objective.trim().slice(0, 60);
}

/**
 * Prevents duplicate step signatures, unknown tool names, and circular dependencies.
 */
export function sanitizeAndValidateSteps(
  rawSteps: Array<Record<string, unknown>>,
  maxSteps: number
): PlannedAgenticStep[] {
  const cleaned: PlannedAgenticStep[] = [];
  const seenSignatures = new Set<string>();

  for (const raw of rawSteps) {
    if (cleaned.length >= maxSteps) break;
    const title = sanitizeUntrustedText(String(raw.title || `Step ${cleaned.length + 1}`), 120);
    const description = sanitizeUntrustedText(String(raw.description || title), 320);
    const objective = sanitizeUntrustedText(String(raw.objective || description), 240);
    let toolName = String(raw.toolName || raw.tool || 'ai_analyze').trim();
    if (!getAgenticToolByName(toolName)) {
      toolName = 'ai_analyze';
    }

    const inputParams =
      raw.inputParams && typeof raw.inputParams === 'object' && !Array.isArray(raw.inputParams)
        ? (raw.inputParams as Record<string, unknown>)
        : {};

    const sig = `${toolName}::${title.toLowerCase()}::${JSON.stringify(inputParams).slice(0, 120).toLowerCase()}`;
    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);

    const stepIndex = cleaned.length + 1;
    const { riskLevel, requiresApproval } = classifyStepRisk(toolName, `${title} ${description}`);
    const rawDeps = Array.isArray(raw.dependencies) ? raw.dependencies : [];
    // Strictly acyclic: a step can only depend on earlier steps (< stepIndex)
    const dependencies = Array.from(
      new Set(
        rawDeps
          .map((d) => Number(d))
          .filter((n) => Number.isInteger(n) && n >= 1 && n < stepIndex)
      )
    );

    const rawRetry = raw.retryPolicy as { maxAttempts?: number; backoffMs?: number; fallbackTool?: string } | undefined;
    const retryPolicy: AgenticRetryPolicy = {
      maxAttempts: Math.min(3, Math.max(1, Number(rawRetry?.maxAttempts) || (requiresApproval ? 1 : 2))),
      backoffMs: Math.min(6000, Math.max(300, Number(rawRetry?.backoffMs) || 800)),
      fallbackTool:
        rawRetry?.fallbackTool && getAgenticToolByName(rawRetry.fallbackTool)
          ? rawRetry.fallbackTool
          : toolName === 'browser_read'
            ? 'web_search'
            : toolName === 'youtube_channel_research'
              ? 'youtube_search'
              : undefined,
    };

    cleaned.push({
      stepIndex,
      title,
      description,
      objective,
      toolName,
      inputParams,
      expectedResult: sanitizeUntrustedText(String(raw.expectedResult || `Verified output from ${toolName}`), 240),
      riskLevel,
      requiresApproval,
      verificationMethod: sanitizeUntrustedText(
        String(raw.verificationMethod || 'Check tool exit status, non-empty evidence, and source validity.'),
        200
      ),
      retryPolicy,
      dependencies,
    });
  }

  // Ensure every multi-step plan concludes with final report synthesis
  if (cleaned.length > 0 && cleaned[cleaned.length - 1].toolName !== 'generate_report' && cleaned.length < maxSteps) {
    const finalIdx = cleaned.length + 1;
    cleaned.push({
      stepIndex: finalIdx,
      title: 'Synthesize Final Comprehensive Report',
      description: 'Compile verified findings, recommendations, limitations, data gaps, and sources into the final Markdown report.',
      objective: 'Deliver a verified, grounded final report answering the user objective.',
      toolName: 'generate_report',
      inputParams: { includeCalendar: true },
      expectedResult: 'Structured Markdown report with findings, recommendations, limitations, and sources.',
      riskLevel: 'LOW',
      requiresApproval: false,
      verificationMethod: 'Confirm non-empty reportMarkdown with evidence citations.',
      retryPolicy: { maxAttempts: 2, backoffMs: 1000 },
      dependencies: [finalIdx - 1],
    });
  }

  return cleaned;
}

/**
 * Generates structured 25+ step domain blueprint ONLY as an intelligent fallback
 * when DeepSeek is unavailable / unconfigured so tests and users never hit dead ends.
 */
function buildStructuredFallbackSteps(
  objective: string,
  domain: AgenticDomain,
  complexity: AgenticComplexity,
  maxSteps: number
): PlannedAgenticStep[] {
  const subject = extractSubjectName(objective);

  if (domain === 'YOUTUBE_RESEARCH') {
    const raw: Array<Record<string, unknown>> = [
      { title: 'Lookup User Context & Saved Notes', toolName: 'memory_lookup', inputParams: { query: subject }, dependencies: [] },
      { title: 'Search Target YouTube Channel', toolName: 'youtube_search', inputParams: { query: `${subject} youtube channel`, limit: 8 }, dependencies: [] },
      { title: 'Search Web References for Channel', toolName: 'web_search', inputParams: { query: `${subject} YouTube channel`, maxSources: 6 }, dependencies: [] },
      { title: 'Audit Public Channel Metadata & Videos', toolName: 'youtube_channel_research', inputParams: { channelName: subject }, dependencies: [2] },
      { title: 'Confirm Channel Identity & Niche Positioning', toolName: 'ai_analyze', inputParams: { focus: 'Confirm exact channel identity, niche, and target audience from public evidence.' }, dependencies: [2, 3, 4] },
      { title: 'Collect Recent & Popular Video Listings', toolName: 'youtube_search', inputParams: { query: subject, limit: 10 }, dependencies: [4] },
      { title: 'Analyze Video Title Patterns & Hooks', toolName: 'ai_analyze', inputParams: { focus: 'Analyze title clarity, curiosity gap, emotional hooks, length, and keyword placement.' }, dependencies: [4, 6] },
      { title: 'Evaluate Thumbnail Visual Concepts', toolName: 'ai_analyze', inputParams: { focus: 'Evaluate likely thumbnail contrast, subject focus, text density, and mobile readability from titles/topics.' }, dependencies: [6] },
      { title: 'Assess Descriptions & Metadata Gaps', toolName: 'ai_analyze', inputParams: { focus: 'Identify SEO description, chaptering, hashtag, and playlist structure opportunities.' }, dependencies: [4, 6] },
      { title: 'Categorize Content Topics & Formats', toolName: 'ai_analyze', inputParams: { focus: 'Group observed videos by topic, format (Shorts vs long-form), and viewer intent.' }, dependencies: [6] },
      { title: 'Evaluate Video Duration & Pacing Fit', toolName: 'ai_analyze', inputParams: { focus: 'Analyze parsed video durations vs viewer expectations in this niche.' }, dependencies: [6] },
      { title: 'Inspect Available Public Engagement Signals', toolName: 'ai_analyze', inputParams: { focus: 'Review ONLY publicly visible view counts/labels and note unavailable private Analytics (CTR, retention).' }, dependencies: [4, 6] },
      { title: 'Compare Higher vs Lower Performing Uploads', toolName: 'ai_analyze', inputParams: { focus: 'Compare stronger vs weaker public videos cautiously without claiming causation from correlation.' }, dependencies: [12] },
      { title: 'Identify Recurring Content Bottlenecks', toolName: 'ai_analyze', inputParams: { focus: 'Synthesize recurring title, topic, pacing, or packaging weaknesses.' }, dependencies: [7, 8, 9, 13] },
      { title: 'Research Niche Competitors on YouTube', toolName: 'youtube_search', inputParams: { query: `${subject} similar niche popular videos`, limit: 8 }, dependencies: [5] },
      { title: 'Search Competitor Growth Case Studies', toolName: 'web_search', inputParams: { query: `YouTube growth strategy ${subject.split(' ')[0]} niche SEO`, maxSources: 6 }, dependencies: [5] },
      { title: 'Benchmark Competitor Packaging & Topics', toolName: 'ai_analyze', inputParams: { focus: 'Compare competitor hooks, formats, and upload positioning against target channel.' }, dependencies: [15, 16] },
      { title: 'Analyze YouTube SEO & Search Demand', toolName: 'ai_analyze', inputParams: { focus: 'Identify searchable keywords, browse-feature triggers, and suggested-video clustering.' }, dependencies: [15, 17] },
      { title: 'Diagnose Content Positioning & Branding', toolName: 'ai_analyze', inputParams: { focus: 'Assess channel value proposition and consistency for first-time viewers.' }, dependencies: [5, 17] },
      { title: 'Evaluate Audience Mismatch Risks', toolName: 'ai_analyze', inputParams: { focus: 'Check for topic fragmentation or audience-retention mismatch hypotheses.' }, dependencies: [10, 14, 19] },
      { title: 'Formulate Testable Growth Hypotheses', toolName: 'ai_analyze', inputParams: { focus: 'Convert observations into ranked A/B testable growth hypotheses with clear assumptions.' }, dependencies: [14, 18, 20] },
      { title: 'Brainstorm 10 High-Potential Video Ideas', toolName: 'ai_analyze', inputParams: { focus: 'Generate 10 specific original video ideas tailored to the audience and niche.' }, dependencies: [18, 21] },
      { title: 'Draft Improved Title Variations', toolName: 'ai_analyze', inputParams: { focus: 'Rewrite sample titles with stronger CTR hooks while staying truthful (no misleading clickbait).' }, dependencies: [7, 22] },
      { title: 'Design Thumbnail Concept Blueprints', toolName: 'ai_analyze', inputParams: { focus: 'Specify visual focal points, color contrast, expression, and 2-3 word overlays.' }, dependencies: [8, 23] },
      { title: 'Define 30-Day Publishing & Calendar Strategy', toolName: 'ai_analyze', inputParams: { focus: 'Build a realistic weekly upload cadence, Shorts funnel, and 30-day content calendar.' }, dependencies: [22, 23, 24] },
      { title: 'Document Data Gaps & Private Analytics Limits', toolName: 'ai_analyze', inputParams: { focus: 'List exact metrics requiring YouTube Studio OAuth (CTR, retention, impressions, traffic sources).' }, dependencies: [12, 25] },
      { title: 'Synthesize Final YouTube Growth Strategy Report', toolName: 'generate_report', inputParams: { title: `${subject} — YouTube Growth Audit`, includeCalendar: true }, dependencies: [26] },
    ];
    return sanitizeAndValidateSteps(raw, maxSteps);
  }

  if (domain === 'INSTAGRAM_AUDIT') {
    const raw: Array<Record<string, unknown>> = [
      { title: 'Check User Account Context & Memory', toolName: 'memory_lookup', inputParams: { query: 'instagram' }, dependencies: [] },
      { title: 'Check Instagram Authorization & Public Profile', toolName: 'instagram_public_inspect', inputParams: { handle: subject }, dependencies: [] },
      { title: 'Search Instagram Reels & Algorithm Best Practices', toolName: 'web_search', inputParams: { query: 'Instagram Reels reach engagement optimization 2026', maxSources: 6 }, dependencies: [] },
      { title: 'Check Screen Vision OCR Inputs (if uploaded)', toolName: 'screen_vision_ocr', inputParams: { prompt: 'Extract Instagram Professional Dashboard insights if screenshot is attached.' }, dependencies: [] },
      { title: 'Evaluate Available Account Scope & Data Gaps', toolName: 'ai_analyze', inputParams: { focus: 'List verified public/API scope vs unavailable private Insights metrics.' }, dependencies: [2, 4] },
      { title: 'Analyze Reach & Discovery Diagnostics', toolName: 'ai_analyze', inputParams: { focus: 'Diagnose non-follower reach bottlenecks, Explore eligibility, and hook drop-off.' }, dependencies: [3, 5] },
      { title: 'Analyze Views & Watch-Time Hypotheses', toolName: 'ai_analyze', inputParams: { focus: 'Assess 3-second hook retention, pacing, replay loops, and Reels duration fit.' }, dependencies: [6] },
      { title: 'Evaluate Engagement Signals (Saves/Shares/Comments)', toolName: 'ai_analyze', inputParams: { focus: 'Design share/save-driven formats vs passive likes.' }, dependencies: [3, 6] },
      { title: 'Review Follower Growth & Profile Conversion', toolName: 'ai_analyze', inputParams: { focus: 'Audit bio clarity, pinned posts, highlights, and follow CTA structure.' }, dependencies: [2, 5] },
      { title: 'Compare Reels vs Carousel vs Static Strategy', toolName: 'ai_analyze', inputParams: { focus: 'Break down ideal content mix for discovery vs trust building.' }, dependencies: [7, 8] },
      { title: 'Identify Weak Content Patterns & Fatigue', toolName: 'ai_analyze', inputParams: { focus: 'Highlight common low-performing format, hook, and caption mistakes.' }, dependencies: [7, 8, 10] },
      { title: 'Build Practical Hashtag, Audio & SEO Framework', toolName: 'ai_analyze', inputParams: { focus: 'Optimize keyword-rich captions, on-screen text, and niche audio matching.' }, dependencies: [3, 11] },
      { title: 'Create 14-Day Reels & Content Sprint Plan', toolName: 'ai_analyze', inputParams: { focus: 'Create actionable daily/weekly content hooks and filming templates.' }, dependencies: [11, 12] },
      { title: 'Synthesize Final Instagram Growth Audit Report', toolName: 'generate_report', inputParams: { title: `Instagram Audit & Growth Plan — @${subject}`, includeCalendar: true }, dependencies: [13] },
    ];
    return sanitizeAndValidateSteps(raw, maxSteps);
  }

  if (domain === 'ANDROID_AUTOMATION') {
    const raw: Array<Record<string, unknown>> = [
      { title: 'Check User Permissions & Context', toolName: 'memory_lookup', inputParams: { query: subject }, dependencies: [] },
      { title: 'Observe Current Screen State (Accessibility)', toolName: 'android_ui_action', inputParams: { action: 'read_screen', selector: 'root' }, dependencies: [] },
      { title: 'Launch Requested Android App', toolName: 'android_launch_app', inputParams: { appName: subject }, dependencies: [2] },
      { title: 'Verify Screen State After App Launch', toolName: 'android_ui_action', inputParams: { action: 'read_screen', selector: 'root' }, dependencies: [3] },
      { title: 'Analyze Android UI Hierarchy & Next Action', toolName: 'ai_analyze', inputParams: { focus: 'Determine safest semantic Accessibility selector and next step based on device feedback.' }, dependencies: [4] },
      { title: 'Summarize Android Execution & Verification Report', toolName: 'generate_report', inputParams: { title: `Android Task Report: ${subject}` }, dependencies: [5] },
    ];
    return sanitizeAndValidateSteps(raw, maxSteps);
  }

  const targetCount = complexity === 'DEEP_RESEARCH' ? Math.min(maxSteps, 25) : complexity === 'COMPLEX' ? Math.min(maxSteps, 12) : 5;
  const raw: Array<Record<string, unknown>> = [
    { title: 'Retrieve Relevant User Context', toolName: 'memory_lookup', inputParams: { query: subject }, dependencies: [] },
    { title: 'Primary Live Web Search', toolName: 'web_search', inputParams: { query: objective.slice(0, 100), maxSources: 6 }, dependencies: [] },
    { title: 'Secondary Deep Search (Trends & Evidence)', toolName: 'web_search', inputParams: { query: `${subject} analysis strategy best practices`, maxSources: 6 }, dependencies: [] },
  ];

  while (raw.length < targetCount - 1) {
    const n = raw.length + 1;
    raw.push({
      title: `Analytical Pass ${n - 3}: Evaluate Aspect ${n - 3}`,
      toolName: 'ai_analyze',
      inputParams: { focus: `Analyze dimension #${n - 3} of "${objective}" using verified observations so far.` },
      dependencies: [n - 1],
    });
  }

  raw.push({
    title: 'Synthesize Final Comprehensive Report',
    toolName: 'generate_report',
    inputParams: { title: objective.slice(0, 90) },
    dependencies: [raw.length],
  });

  return sanitizeAndValidateSteps(raw, maxSteps);
}

export async function generateDynamicAgenticPlan(params: {
  userId: number;
  objective: string;
  maxSteps: number;
  model: AgenticModelId;
  allowFallback: boolean;
  signal?: AbortSignal;
}): Promise<AgenticPlanResult> {
  const { complexity, domain, suggestedMinSteps } = classifyObjective(params.objective);
  const effectiveMaxSteps = Math.min(100, Math.max(4, params.maxSteps));
  const targetStepsHint = Math.min(effectiveMaxSteps, suggestedMinSteps);
  const toolsList = listAgenticToolMetas()
    .map((t) => `- ${t.name} (${t.riskLevel}, approval=${t.requiresApproval}): ${t.description}`)
    .join('\n');

  try {
    const ds = await callDeepSeek({
      userId: params.userId,
      model: params.model,
      allowFallback: params.allowFallback,
      signal: params.signal,
      jsonMode: true,
      temperature: 0.25,
      maxTokens: 3800,
      timeoutMs: 45_000,
      maxRetries: 2,
      messages: [
        {
          role: 'system',
          content:
            'You are FAIZA AI Autonomous Task Planner powered by DeepSeek. ' +
            'Analyze the user request and generate a DYNAMIC, non-repetitive, acyclic execution plan. ' +
            'Do NOT hardcode a fixed number—produce 25+ distinct meaningful steps ONLY when complexity justifies deep research/multi-phase analysis (e.g. YouTube channel growth audit, Instagram account analysis, deep competitive research). ' +
            'For simple requests produce 4–10 crisp steps. ' +
            'NEVER invent fake tools or arbitrary shell commands. ONLY use tools from this registry:\n' +
            `${toolsList}\n\n` +
            'ALWAYS flag sending messages/emails, publishing posts, deleting content, purchases, or security changes with the matching approval-gate tool. ' +
            'ALWAYS end with toolName "generate_report". ' +
            'Return STRICT JSON ONLY:\n' +
            '{"summary":"string","complexity":"SIMPLE"|"MODERATE"|"COMPLEX"|"DEEP_RESEARCH","domain":"YOUTUBE_RESEARCH"|"INSTAGRAM_AUDIT"|"WEB_RESEARCH"|"BROWSER_AUTOMATION"|"ANDROID_AUTOMATION"|"COMMUNICATION"|"GENERAL","steps":[{"title":"...","description":"...","objective":"...","toolName":"...","inputParams":{},"expectedResult":"...","verificationMethod":"...","dependencies":[1]}]}',
        },
        {
          role: 'user',
          content: `User Objective: ${params.objective}\nDetected Domain Hint: ${domain}\nComplexity Hint: ${complexity}\nSuggested Minimum Meaningful Steps: ${targetStepsHint} (hard max: ${effectiveMaxSteps})`,
        },
      ],
    });

    const parsed = extractSafeJsonObject(ds.text);
    const rawSteps = Array.isArray(parsed?.steps) ? (parsed!.steps as Array<Record<string, unknown>>) : [];
    const validated = sanitizeAndValidateSteps(rawSteps, effectiveMaxSteps);

    if (validated.length >= 3) {
      return {
        complexity: (parsed?.complexity as AgenticComplexity) || complexity,
        domain: (parsed?.domain as AgenticDomain) || domain,
        summary: sanitizeUntrustedText(String(parsed?.summary || `Dynamic ${validated.length}-step plan created.`), 400),
        steps: validated,
        providerUsed: ds.provider,
        modelUsed: ds.model,
        promptTokens: ds.promptTokens,
        completionTokens: ds.completionTokens,
        estimatedCostUsd: ds.estimatedCostUsd,
        usedFallbackPlanner: ds.usedFallback,
      };
    }
  } catch {
    // Graceful fallback blueprint when API key is unset or temporarily unavailable
  }

  const fallbackSteps = buildStructuredFallbackSteps(params.objective, domain, complexity, effectiveMaxSteps);
  return {
    complexity,
    domain,
    summary: `Structured ${fallbackSteps.length}-step execution plan created (${domain}). Configure DEEPSEEK_API_KEY for full DeepSeek dynamic planning.`,
    steps: fallbackSteps,
    providerUsed: 'local_planner_fallback',
    modelUsed: params.model,
    promptTokens: 0,
    completionTokens: 0,
    estimatedCostUsd: 0,
    usedFallbackPlanner: true,
  };
}
