import { Type } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { actionLogs, permissionRecords, screenShareSessions } from '../db/schema.ts';
import type {
  OhlcvCandle,
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenVisionAnalysis,
  TradingChartAnalysis,
  TradingHistoryRecord,
  TradingVoiceCommandType,
} from '../types/faiza.ts';
import {
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  resolveThinkingConfig,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from './gemini/serverClient.ts';
import { executeOrchestratedCompletion } from './aiOrchestrator/orchestrator.ts';
import { parseOhlcvInput } from './trading/indicators.ts';
import {
  normalizeAndScoreTradingReport,
  type ProviderAnalysisMetadata,
  type VisionRawChartReport,
} from './trading/scoringEngine.ts';
import { marketDataService } from './marketData/marketDataService.ts';
import {
  checkVisionVsProviderCompatibility,
  toEngineCandles,
} from './marketData/marketAnalysisBridge.ts';
import { isOtcSymbolOrLabel, mapUiTimeframeToTwelveDataInterval } from './marketData/providerInterface.ts';
import type { MarketDataSeriesResult } from '../types/faiza.ts';
import { saveTradingAnalysisRecord } from './trading/historyService.ts';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FRAME_BYTES = 6 * 1024 * 1024; // 6 MB decoded frame cap

function mapSession(row: typeof screenShareSessions.$inferSelect): ScreenShareSessionRecord {
  return {
    id: row.id,
    status: (row.status as ScreenShareSessionRecord['status']) || 'ACTIVE',
    captureSource: row.captureSource,
    captureMode: (row.captureMode as ScreenCaptureMode) || 'ON_DEMAND',
    intervalSec: row.intervalSec,
    lastAnalyzedAt: row.lastAnalyzedAt ? row.lastAnalyzedAt.toISOString() : null,
    lastSummary: row.lastSummary ?? null,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
  };
}

export async function startScreenSession(
  userId: number,
  params: {
    captureSource?: string;
    captureMode?: ScreenCaptureMode;
    intervalSec?: number;
  }
): Promise<ScreenShareSessionRecord> {
  // Close any stale active sessions for cleanliness
  await db
    .update(screenShareSessions)
    .set({ status: 'STOPPED', endedAt: new Date() })
    .where(and(eq(screenShareSessions.userId, userId), eq(screenShareSessions.status, 'ACTIVE')));

  // Ensure explicit user-initiated screen viewing & analysis permissions are active when user clicks Start Share
  for (const key of ['screen_viewing', 'screen_analysis']) {
    await db
      .insert(permissionRecords)
      .values({
        userId,
        permissionKey: key,
        granted: true,
        requiresConfirmation: false,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [permissionRecords.userId, permissionRecords.permissionKey],
        set: { granted: true, updatedAt: new Date() },
      });
  }

  const mode: ScreenCaptureMode =
    params.captureMode === 'CHANGE_TRIGGERED' || params.captureMode === 'INTERVAL'
      ? params.captureMode
      : 'ON_DEMAND';

  const intervalSec =
    typeof params.intervalSec === 'number' && Number.isFinite(params.intervalSec)
      ? Math.min(120, Math.max(4, Math.round(params.intervalSec)))
      : 10;

  const [created] = await db
    .insert(screenShareSessions)
    .values({
      userId,
      status: 'ACTIVE',
      captureSource: (params.captureSource || 'screen').slice(0, 80),
      captureMode: mode,
      intervalSec,
    })
    .returning();

  await db.insert(actionLogs).values({
    userId,
    module: 'VISION',
    action: 'start_screen_share',
    target: created.captureSource,
    status: 'ALLOWED',
    details: { sessionId: created.id, captureMode: mode, intervalSec },
  });

  return mapSession(created);
}

export async function updateScreenSession(
  userId: number,
  sessionId: string,
  patch: {
    status?: 'ACTIVE' | 'PAUSED' | 'STOPPED';
    captureMode?: ScreenCaptureMode;
    intervalSec?: number;
  }
): Promise<ScreenShareSessionRecord | null> {
  const updates: Partial<typeof screenShareSessions.$inferInsert> = {};
  if (patch.status === 'ACTIVE' || patch.status === 'PAUSED' || patch.status === 'STOPPED') {
    updates.status = patch.status;
    if (patch.status === 'STOPPED') updates.endedAt = new Date();
  }
  if (
    patch.captureMode === 'ON_DEMAND' ||
    patch.captureMode === 'CHANGE_TRIGGERED' ||
    patch.captureMode === 'INTERVAL'
  ) {
    updates.captureMode = patch.captureMode;
  }
  if (typeof patch.intervalSec === 'number' && Number.isFinite(patch.intervalSec)) {
    updates.intervalSec = Math.min(120, Math.max(4, Math.round(patch.intervalSec)));
  }

  const [updated] = await db
    .update(screenShareSessions)
    .set(updates)
    .where(and(eq(screenShareSessions.id, sessionId), eq(screenShareSessions.userId, userId)))
    .returning();

  if (!updated) return null;

  await db.insert(actionLogs).values({
    userId,
    module: 'VISION',
    action: `screen_share_${updated.status.toLowerCase()}`,
    target: updated.id,
    status: updated.status === 'STOPPED' ? 'STOPPED' : 'ALLOWED',
    details: { captureMode: updated.captureMode, intervalSec: updated.intervalSec },
  });

  return mapSession(updated);
}

export async function listRecentScreenSessions(userId: number): Promise<ScreenShareSessionRecord[]> {
  const rows = await db
    .select()
    .from(screenShareSessions)
    .where(eq(screenShareSessions.userId, userId))
    .orderBy(desc(screenShareSessions.startedAt))
    .limit(12);
  return rows.map(mapSession);
}

export async function analyzeScreenFrame(
  userId: number,
  params: {
    imageBase64: string;
    mimeType?: string;
    prompt?: string;
    sessionId?: string;
  }
): Promise<{ success: boolean; analysis?: ScreenVisionAnalysis; error?: string; status?: number }> {
  // Check granular Screen Viewing & Screen Analysis permissions in PostgreSQL
  const permRows = await db
    .select()
    .from(permissionRecords)
    .where(eq(permissionRecords.userId, userId));

  const permMap = new Map(permRows.map((r) => [r.permissionKey, r.granted]));
  if (permMap.get('screen_viewing') === false || permMap.get('screen_analysis') === false) {
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'active-screen',
      status: 'BLOCKED',
      details: { reason: 'Screen viewing or analysis permission is revoked.' },
    });
    return {
      success: false,
      status: 403,
      error: 'Screen viewing or screen analysis permission is disabled in Device Control > Permissions.',
    };
  }

  const mimeType = (params.mimeType || 'image/jpeg').toLowerCase().trim();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      success: false,
      status: 400,
      error: 'Unsupported image format. Capture must be image/jpeg, image/png, or image/webp.',
    };
  }

  const cleanBase64 = params.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .trim();

  if (!cleanBase64) {
    return { success: false, status: 400, error: 'Captured screen frame is empty.' };
  }

  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes > MAX_FRAME_BYTES) {
    return {
      success: false,
      status: 413,
      error: 'Captured frame exceeds 6 MB limit. Reduce capture scale and try again.',
    };
  }

  const userQuestion =
    (params.prompt || '').trim() ||
    'Analyze what is currently visible on the screen, extract important OCR text, identify active apps or errors, and recommend the clearest next step.';

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        inlineData: {
                          mimeType,
                          data: cleanBase64,
                        },
                      },
                      {
                        text: `You are FAIZA Screen Vision Inspector. Carefully examine this real screen capture and answer: "${userQuestion}". Extract real visible OCR text, active applications/windows, key clickable UI elements with approximate positions, any error messages, and one concise actionable next step. Never invent UI elements not visible in the image.`,
                      },
                    ],
                  },
                ],
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      summary: { type: Type.STRING },
                      ocrText: { type: Type.STRING },
                      visibleApps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      uiElements: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            elementType: { type: Type.STRING },
                            locationHint: { type: Type.STRING },
                          },
                          required: ['label', 'elementType', 'locationHint'],
                        },
                      },
                      detectedErrors: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      suggestedNextStep: { type: Type.STRING },
                    },
                    required: [
                      'summary',
                      'ocrText',
                      'visibleApps',
                      'uiElements',
                      'detectedErrors',
                      'suggestedNextStep',
                    ],
                  },
                },
              }),
            { timeoutMs: 28000, maxRetries: 1 }
          );
        } catch (err) {
          lastErr = err;
          if (isModelNotFoundError(err)) {
            markModelUnsupported(model);
            continue;
          }
          if (isTransientModelFallbackError(err)) {
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    }).catch(async (geminiErr) => {
      // Capability-aware failover strictly to vision-capable configured providers
      try {
        const orch = await executeOrchestratedCompletion({
          userId,
          module: 'screen_vision',
          systemInstruction:
            'You are FAIZA Screen Vision Inspector. Return ONLY valid JSON with keys: summary (string), ocrText (string), visibleApps (string[]), uiElements ({label,elementType,locationHint}[]), detectedErrors (string[]), suggestedNextStep (string). Never invent UI elements not visible.',
          messages: [
            {
              role: 'user',
              content: userQuestion,
              attachments: [{ mimeType, dataBase64: cleanBase64 }],
            },
          ],
          jsonMode: true,
          requirements: { vision: true },
        });
        return { text: orch.text };
      } catch {
        throw geminiErr;
      }
    });

    const parsed = JSON.parse((resp.text || '{}').trim()) as Partial<ScreenVisionAnalysis>;
    const analysis: ScreenVisionAnalysis = {
      summary: typeof parsed.summary === 'string' ? parsed.summary : 'Screen analyzed.',
      ocrText: typeof parsed.ocrText === 'string' ? parsed.ocrText.slice(0, 8000) : '',
      visibleApps: Array.isArray(parsed.visibleApps)
        ? parsed.visibleApps.filter((x): x is string => typeof x === 'string').slice(0, 15)
        : [],
      uiElements: Array.isArray(parsed.uiElements)
        ? parsed.uiElements.slice(0, 25).map((el) => ({
            label: String(el?.label || ''),
            elementType: String(el?.elementType || 'element'),
            locationHint: String(el?.locationHint || ''),
          }))
        : [],
      detectedErrors: Array.isArray(parsed.detectedErrors)
        ? parsed.detectedErrors.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : [],
      suggestedNextStep:
        typeof parsed.suggestedNextStep === 'string'
          ? parsed.suggestedNextStep
          : 'Continue working or ask FAIZA a follow-up question.',
      analyzedAt: new Date().toISOString(),
    };

    // Persist ONLY short text metadata summary — NEVER store raw screenshot image in DB
    if (params.sessionId) {
      await db
        .update(screenShareSessions)
        .set({
          lastAnalyzedAt: new Date(),
          lastSummary: analysis.summary.slice(0, 500),
        })
        .where(
          and(
            eq(screenShareSessions.id, params.sessionId),
            eq(screenShareSessions.userId, userId)
          )
        );
    }

    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'transient-frame',
      status: 'EXECUTED',
      details: {
        visibleApps: analysis.visibleApps.slice(0, 6),
        errorsFound: analysis.detectedErrors.length,
      },
    });

    return { success: true, analysis };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_screen_frame',
      target: params.sessionId || 'transient-frame',
      status: 'FAILED',
      details: { error: clean.message },
    });
    return { success: false, status: clean.status, error: clean.message };
  }
}

const FOCUS_INSTRUCTIONS: Record<TradingVoiceCommandType, string> = {
  full_analysis:
    'Perform a disciplined Elite Price Action & Market Intelligence analysis across Data Integrity, Market Structure (BOS/CHoCH), EMA 7/21, S/R Zones, Liquidity Sweeps, Momentum, and Strategies A/B/C.',
  explain_trend:
    'In spokenSummary, focus concisely on the current EMA 7/21 alignment, slope, HH/HL vs LH/LL structure, and exact Market Regime.',
  find_sr:
    'In spokenSummary, focus concisely on key Support/Resistance zones and Liquidity pools (equal highs/lows) and whether price is testing, rejecting, breaking, or stuck mid-range.',
  explain_last_20:
    'In spokenSummary, summarize the last ~20 visible candles (bull/bear balance, volatility expansion/compression, rejection wicks, engulfing/inside/outside bars).',
  detect_breakout:
    'In spokenSummary, evaluate specifically whether Strategy B — Breakout & Retest criteria (close acceptance + retest hold) are satisfied or if it looks like a false breakout/wick fakeout.',
  check_reversal:
    'In spokenSummary, evaluate specifically whether Strategy C — Liquidity Sweep & Reversal (sweep + reclaim + rejection + CHoCH/BOS shift) is confirmed, rejecting single-candle guesses.',
  explain_no_signal:
    'In spokenSummary, state clearly which hard filters, conflicts, or missing confirmations triggered NO SIGNAL or WAIT.',
  reanalyze_next_candle:
    'Analyze the current candle state (FORMING vs CLOSED) and deliver a crisp 6-step voice update in spokenSummary.',
};

export async function analyzeTradingChartFrame(
  userId: number,
  params: {
    imageBase64: string;
    mimeType?: string;
    prompt?: string;
    sessionId?: string;
    candlesInput?: string | OhlcvCandle[];
    htfCandlesInput?: string | OhlcvCandle[];
    htfTimeframe?: string;
    mtfCandlesInput?: string | OhlcvCandle[];
    mtfTimeframe?: string;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    focusMode?: TradingVoiceCommandType;
    saveSnapshot?: boolean;
    liveSymbol?: string;
    liveInterval?: string;
    liveExchange?: string;
    useLiveMarketFeed?: boolean;
  }
): Promise<{
  success: boolean;
  analysis?: TradingChartAnalysis;
  historyRecord?: TradingHistoryRecord;
  error?: string;
  status?: number;
}> {
  const permRows = await db
    .select()
    .from(permissionRecords)
    .where(eq(permissionRecords.userId, userId));

  const permMap = new Map(permRows.map((r) => [r.permissionKey, r.granted]));
  if (permMap.get('screen_viewing') === false || permMap.get('screen_analysis') === false) {
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_trading_chart',
      target: params.sessionId || 'chart-frame',
      status: 'BLOCKED',
      details: { reason: 'Screen viewing or analysis permission is revoked.' },
    });
    return {
      success: false,
      status: 403,
      error: 'Screen viewing or screen analysis permission is disabled in Device Control > Permissions.',
    };
  }

  const mimeType = (params.mimeType || 'image/jpeg').toLowerCase().trim();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      success: false,
      status: 400,
      error: 'Unsupported image format. Capture must be image/jpeg, image/png, or image/webp.',
    };
  }

  const cleanBase64 = params.imageBase64
    .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    .trim();

  if (!cleanBase64) {
    return { success: false, status: 400, error: 'Chart frame is empty.' };
  }

  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes > MAX_FRAME_BYTES) {
    return {
      success: false,
      status: 413,
      error: 'Chart frame exceeds 6 MB limit. Reduce image size and try again.',
    };
  }

  let parsedCandles: OhlcvCandle[] | undefined;
  if (params.candlesInput) {
    const parsedOhlcv = parseOhlcvInput(params.candlesInput);
    if (parsedOhlcv.candles.length >= 25) {
      parsedCandles = parsedOhlcv.candles;
    }
  }
  let parsedHtfCandles: OhlcvCandle[] | undefined;
  if (params.htfCandlesInput) {
    const p = parseOhlcvInput(params.htfCandlesInput);
    if (p.candles.length >= 25) parsedHtfCandles = p.candles;
  }
  let parsedMtfCandles: OhlcvCandle[] | undefined;
  if (params.mtfCandlesInput) {
    const p = parseOhlcvInput(params.mtfCandlesInput);
    if (p.candles.length >= 25) parsedMtfCandles = p.candles;
  }

  const focusMode: TradingVoiceCommandType = params.focusMode || 'full_analysis';
  const focusNote = FOCUS_INSTRUCTIONS[focusMode] || FOCUS_INSTRUCTIONS.full_analysis;
  const userContextNote = (params.prompt || '').trim();

  const analystPrompt = `You are FAIZA, an Elite Price Action & Market Intelligence Analyst.
You are NOT a gambling signal generator. Accuracy, discipline, explicit uncertainty, and honest NO SIGNAL / WAIT / INSUFFICIENT DATA decisions matter far more than signal frequency.

STEP 1 — DATA INTEGRITY & CHART REGION:
- Verify if this image genuinely shows a trading chart (chartDetected: true/false). Ignore unrelated browser tabs, chat panels, or toolbars.
- Extract ONLY clearly visible metadata: asset, marketType ("Forex" | "OTC" | "Crypto" | "Stocks" | "Indices" | "Commodities" | "Unknown"), brokerOrProvider (e.g. TradingView, Quotex, Pocket Option, Binance, MetaTrader, or "Unknown"), timeframe, dataTimestamp (if visible on axis, else "Visual Capture"), chartType, candleState ("FORMING" | "CLOSED" | "UNKNOWN"), zoomAndVisibility, visibleIndicators, isBlurryOrObstructed.
- NEVER fabricate hidden OHLC ticks, exact EMA/RSI numbers not printed on screen, or unprinted volume. Never assume OTC chart prices match real Forex spot prices.

STEP 2 — STRUCTURAL, LIQUIDITY & 6-CATEGORY CONFLUENCE ANALYSIS:
Emit \`featureBreakdown\` across these 6 categories (weights summing near 100):
1. TREND (max 20): EMA 7 & EMA 21 direction/slope if plotted, price vs EMAs, whipsaw/extended check.
2. KEY_ZONE (max 20): Support/Resistance zones (bands, not guaranteed single ticks) & Liquidity pools (equal highs/lows, sweep & reclaim — NEVER claim "bank/institutional intent" from a wick alone!).
3. PRICE_ACTION (max 20): Bullish/Bearish Engulfing, Pin Bar, Hammer, Shooting Star, Doji, Inside/Outside Bar, Momentum/Rejection candle, closing location.
4. MOMENTUM (max 15): Visible RSI / divergence / volatility expansion vs compression / meaningful volume ONLY if plotted.
5. MARKET_STRUCTURE (max 15): HH/HL vs LH/LL, distinguish BOS (continuation close) vs CHoCH (reversal close) vs Failed Breakout (wick-only).
6. RISK_CONTEXT (max 10): Room before opposing zone, not extended, not mid-range trapped.

Classify marketCondition into one of:
"Strong Bullish Trend", "Weak Bullish Trend", "Strong Bearish Trend", "Weak Bearish Trend", "Sideways / Range", "Volatility Expansion", "Volatility Compression", or "Transition / Unclear".

STEP 3 — SIX STRATEGIES (A–F) & 7 DECISION LABELS:
- Strategy A — Trend Continuation (aligned EMA 7/21 + pullback + candle confirmation; no extended chasing)
- Strategy B — Breakout & Retest (decisive close acceptance + retest hold; reject wick fakeouts)
- Strategy C — Liquidity Sweep & Reversal (sweep of equal highs/lows or swing + reclaim + rejection + CHoCH/BOS; never 1 candle alone)
- Strategy D — EMA + MACD Momentum Crossover (only if MACD is visibly plotted; aligned trend + histogram flip)
- Strategy E — Bollinger Squeeze & Mean Reversion (only if Bollinger Bands are visibly plotted; squeeze breakout or outer-band rejection)
- Strategy F — Binary/Scalp CALL/PUT Confluence (aligned EMA 7/21 + clean closed candle + room to opposing S/R + momentum turn)
Set \`suggestedBias\` to ONE of:
- "INSUFFICIENT DATA": not a chart, blurry, cropped, or unreadable.
- "NO SIGNAL": timeframe unclear, sideways/choppy, mid-range trap, failed breakout, extended, or contradictory signals.
- "WAIT": developing setup (60-69) or active candle still FORMING awaiting close confirmation.
- "CALL BIAS" / "PUT BIAS": UP/CALL/BUY or DOWN/PUT/SELL directional edge without every strict confirmation.
- "CONFIRMED BULLISH SETUP" / "CONFIRMED BEARISH SETUP": complete Strategy A–F rules satisfied on CLOSED candle with strong alignment (>=70).
Note explicitly in \`analysisLimitations\` that single screenshot analysis lacks higher-timeframe data unless supplied. Never call any score a win probability.

STEP 4 — VOICE & SUMMARY FOCUS:
${focusNote}
Write \`spokenSummary\` as a crisp 6-beat voice delivery (condition, bias, setup, key confirmation, main risk/opposing zone, decision — 2-3 spoken sentences).
${userContextNote ? `\nUser prompt: "${userContextNote}"` : ''}`;

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        inlineData: {
                          mimeType,
                          data: cleanBase64,
                        },
                      },
                      { text: analystPrompt },
                    ],
                  },
                ],
                config: {
                  thinkingConfig: resolveThinkingConfig(model, 'LOW'),
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      chartDetected: { type: Type.BOOLEAN },
                      chartDetectionNotes: { type: Type.STRING },
                      chartType: { type: Type.STRING },
                      candleState: {
                        type: Type.STRING,
                        enum: ['FORMING', 'CLOSED', 'UNKNOWN'],
                      },
                      zoomAndVisibility: { type: Type.STRING },
                      isBlurryOrObstructed: { type: Type.BOOLEAN },
                      visibleIndicators: { type: Type.ARRAY, items: { type: Type.STRING } },
                      asset: { type: Type.STRING },
                      marketType: {
                        type: Type.STRING,
                        enum: ['Forex', 'OTC', 'Crypto', 'Stocks', 'Indices', 'Commodities', 'Unknown'],
                      },
                      brokerOrProvider: { type: Type.STRING },
                      timeframe: { type: Type.STRING },
                      dataTimestamp: { type: Type.STRING },
                      marketCondition: { type: Type.STRING },
                      trend: { type: Type.STRING },
                      marketStructure: { type: Type.STRING },
                      ema7Reading: { type: Type.STRING },
                      ema21Reading: { type: Type.STRING },
                      rsiReading: { type: Type.STRING },
                      atrReading: { type: Type.STRING },
                      support: { type: Type.STRING },
                      resistance: { type: Type.STRING },
                      liquidity: { type: Type.STRING },
                      momentum: { type: Type.STRING },
                      candleAnalysis: { type: Type.STRING },
                      strategyDetected: { type: Type.STRING },
                      suggestedBias: {
                        type: Type.STRING,
                        enum: [
                          'CALL BIAS',
                          'PUT BIAS',
                          'CONFIRMED BULLISH SETUP',
                          'CONFIRMED BEARISH SETUP',
                          'WAIT',
                          'NO SIGNAL',
                          'INSUFFICIENT DATA',
                        ],
                      },
                      confirmation: { type: Type.STRING },
                      featureBreakdown: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            featureName: { type: Type.STRING },
                            category: {
                              type: Type.STRING,
                              enum: [
                                'TREND',
                                'KEY_ZONE',
                                'PRICE_ACTION',
                                'MOMENTUM',
                                'MARKET_STRUCTURE',
                                'RISK_CONTEXT',
                              ],
                            },
                            direction: {
                              type: Type.STRING,
                              enum: ['BULLISH', 'BEARISH', 'NEUTRAL'],
                            },
                            weight: { type: Type.INTEGER },
                            score: { type: Type.INTEGER },
                            evidence: { type: Type.STRING },
                          },
                          required: [
                            'featureName',
                            'category',
                            'direction',
                            'weight',
                            'score',
                            'evidence',
                          ],
                        },
                      },
                      evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                      conflictingEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                      invalidationConditions: { type: Type.STRING },
                      analysisLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
                      dataQuality: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      spokenSummary: { type: Type.STRING },
                    },
                    required: [
                      'chartDetected',
                      'chartDetectionNotes',
                      'chartType',
                      'candleState',
                      'zoomAndVisibility',
                      'isBlurryOrObstructed',
                      'visibleIndicators',
                      'asset',
                      'marketType',
                      'brokerOrProvider',
                      'timeframe',
                      'marketCondition',
                      'trend',
                      'marketStructure',
                      'support',
                      'resistance',
                      'liquidity',
                      'momentum',
                      'candleAnalysis',
                      'strategyDetected',
                      'suggestedBias',
                      'confirmation',
                      'featureBreakdown',
                      'evidence',
                      'conflictingEvidence',
                      'invalidationConditions',
                      'analysisLimitations',
                      'dataQuality',
                      'summary',
                      'spokenSummary',
                    ],
                  },
                },
              }),
            { timeoutMs: 34000, maxRetries: 1 }
          );
        } catch (err) {
          lastErr = err;
          if (isModelNotFoundError(err)) {
            markModelUnsupported(model);
            continue;
          }
          if (isTransientModelFallbackError(err)) {
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    });

    const parsedVision = JSON.parse((resp.text || '{}').trim()) as VisionRawChartReport;

    let providerSeries: MarketDataSeriesResult | null = null;
    let providerMetadata: ProviderAnalysisMetadata | undefined;
    let extraConflictReport: string | null = null;
    let preferredAsset: string | undefined;
    let preferredTimeframe: string | undefined;
    let preferredCandleState: 'CLOSED' | 'FORMING' | 'UNKNOWN' | undefined;

    const visualIsOtc =
      parsedVision.marketType === 'OTC' || isOtcSymbolOrLabel(parsedVision.asset || '');

    if (!parsedCandles && !visualIsOtc && (params.useLiveMarketFeed !== false)) {
      const targetSymbol =
        params.liveSymbol?.trim() ||
        (parsedVision.asset && !/unknown|unclear/i.test(parsedVision.asset)
          ? parsedVision.asset.trim()
          : '');
      const mappedInterval =
        (params.liveInterval && mapUiTimeframeToTwelveDataInterval(params.liveInterval)) ||
        (parsedVision.timeframe ? mapUiTimeframeToTwelveDataInterval(parsedVision.timeframe) : null);

      if (targetSymbol && mappedInterval && !isOtcSymbolOrLabel(targetSymbol)) {
        try {
          providerSeries = await marketDataService.fetchHistoricalSeries({
            symbol: targetSymbol,
            interval: mappedInterval,
            outputsize: 120,
            exchange: params.liveExchange,
          });
          if (providerSeries.candles.length >= 25) {
            parsedCandles = toEngineCandles(providerSeries);
            preferredAsset = providerSeries.symbol;
            preferredTimeframe = providerSeries.interval;
            const lastBar = providerSeries.candles[providerSeries.candles.length - 1];
            preferredCandleState = lastBar ? (lastBar.isClosed ? 'CLOSED' : 'FORMING') : 'UNKNOWN';
            providerMetadata = {
              marketSourceClassification: providerSeries.marketClassification,
              providerDataAgeSec: providerSeries.dataAgeSec,
              providerCandleCount: providerSeries.candles.length,
              providerDeliveryMode: providerSeries.deliveryMode,
              validationReport: providerSeries.validation,
              brokerDataSourceLabel: `Twelve Data (${providerSeries.deliveryMode}) + Screen Vision`,
            };
            extraConflictReport = checkVisionVsProviderCompatibility({
              visualAsset: parsedVision.asset,
              visualTimeframe: parsedVision.timeframe,
              visualMarketType: parsedVision.marketType,
              visualSummaryText: `${parsedVision.trend} ${parsedVision.support} ${parsedVision.resistance} ${parsedVision.summary}`,
              providerSeries,
            });
          }
        } catch {
          // Graceful degradation: continue with pure Screen Vision analysis if Twelve Data is unconfigured or symbol not found
        }
      }
    } else if (visualIsOtc) {
      parsedVision.analysisLimitations = [
        ...(parsedVision.analysisLimitations || []),
        'OTC chart detected on screen: proprietary broker OTC price feed is unavailable on Twelve Data and cannot be substituted with spot Forex candles.',
      ];
    }

    const analysis = normalizeAndScoreTradingReport({
      vision: parsedVision,
      candles: parsedCandles,
      mtf: {
        htfCandles: parsedHtfCandles,
        htfTimeframe: params.htfTimeframe,
        mtfCandles: parsedMtfCandles,
        mtfTimeframe: params.mtfTimeframe,
      },
      riskOptions: {
        contractStyle: params.contractStyle,
        payoutPct: params.payoutPct,
      },
      providerMetadata,
      extraConflictReport,
      preferredAsset,
      preferredTimeframe,
      preferredCandleState,
    });

    const historyRecord = await saveTradingAnalysisRecord(userId, analysis, {
      saveSnapshot: Boolean(params.saveSnapshot),
      snapshotDataUrl: params.saveSnapshot ? `data:${mimeType};base64,${cleanBase64}` : undefined,
    });
    analysis.id = historyRecord.id;

    if (params.sessionId) {
      await db
        .update(screenShareSessions)
        .set({
          lastAnalyzedAt: new Date(),
          lastSummary: `${analysis.asset} (${analysis.timeframe}) · ${analysis.decision} · Confluence ${analysis.setupStrength}/100`.slice(
            0,
            500
          ),
        })
        .where(
          and(
            eq(screenShareSessions.id, params.sessionId),
            eq(screenShareSessions.userId, userId)
          )
        );
    }

    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_trading_chart',
      target: `${analysis.asset} (${analysis.timeframe})`,
      status: 'EXECUTED',
      details: {
        decision: analysis.decision,
        dataSource: analysis.dataSource,
        bullishScore: analysis.bullishScore,
        bearishScore: analysis.bearishScore,
        setupStrength: analysis.setupStrength,
        strategyDetected: analysis.strategyDetected,
      },
    });

    return { success: true, analysis, historyRecord };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    await db.insert(actionLogs).values({
      userId,
      module: 'VISION',
      action: 'analyze_trading_chart',
      target: params.sessionId || 'chart-frame',
      status: 'FAILED',
      details: { error: clean.message },
    });
    return { success: false, status: clean.status, error: clean.message };
  }
}
