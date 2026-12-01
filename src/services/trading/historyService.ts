import { and, desc, eq, gte, ilike, lte } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { tradingAnalyses } from '../../db/schema.ts';
import type {
  TradingChartAnalysis,
  TradingDataSource,
  TradingHistoryFilters,
  TradingHistoryRecord,
  TradingOutcome,
  TradingSignalDecision,
} from '../../types/faiza.ts';

function mapHistoryRow(row: typeof tradingAnalyses.$inferSelect): TradingHistoryRecord {
  const analysis = row.analysisJson as unknown as TradingChartAnalysis;
  let normalizedStrat = row.strategyDetected;
  if (normalizedStrat === 'Strategy B — Reversal') {
    normalizedStrat = 'Strategy C — Liquidity Sweep & Reversal (Legacy B)';
  } else if (normalizedStrat === 'Strategy C — Breakout & Retest') {
    normalizedStrat = 'Strategy B — Breakout & Retest (Legacy C)';
  }
  return {
    id: row.id,
    asset: row.asset,
    marketType: analysis?.marketType || 'Unknown',
    timeframe: row.timeframe,
    dataSource: (row.dataSource as TradingDataSource) || 'SCREEN_VISION',
    marketCondition: row.marketCondition,
    marketRegime: analysis?.marketRegime,
    strategyDetected: normalizedStrat,
    decision: (row.decision as TradingSignalDecision) || 'NO SIGNAL',
    setupStrength: row.setupStrength,
    bullishScore: row.bullishScore,
    bearishScore: row.bearishScore,
    dataQuality: row.dataQuality,
    strategyVersion: row.strategyVersion,
    reasoning: row.reasoning,
    analysis: {
      ...analysis,
      id: row.id,
      analyzedAt: row.analyzedAt.toISOString(),
    },
    hasSnapshot: Boolean(row.snapshotDataUrl),
    snapshotDataUrl: row.snapshotDataUrl ?? null,
    outcome: (row.outcome as TradingOutcome) || 'PENDING',
    outcomeNotes: row.outcomeNotes ?? null,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    analyzedAt: row.analyzedAt.toISOString(),
  };
}

/**
 * Persists a Trading Chart Analysis summary + metadata to PostgreSQL.
 * Privacy rule: Snapshot image is NEVER saved unless the user explicitly opted in (`saveSnapshot: true`).
 */
export async function saveTradingAnalysisRecord(
  userId: number,
  analysis: TradingChartAnalysis,
  options?: { saveSnapshot?: boolean; snapshotDataUrl?: string }
): Promise<TradingHistoryRecord> {
  const safeSnapshot =
    options?.saveSnapshot &&
    typeof options.snapshotDataUrl === 'string' &&
    options.snapshotDataUrl.startsWith('data:image/') &&
    options.snapshotDataUrl.length < 1_500_000
      ? options.snapshotDataUrl
      : null;

  const reasoning = [
    ...(analysis.evidence || []).slice(0, 4),
    ...(analysis.conflictingEvidence || []).slice(0, 2).map((c) => `Conflict: ${c}`),
  ]
    .join(' · ')
    .slice(0, 1400);

  const [created] = await db
    .insert(tradingAnalyses)
    .values({
      userId,
      asset: analysis.asset.slice(0, 80),
      timeframe: analysis.timeframe.slice(0, 40),
      dataSource: analysis.dataSource,
      marketCondition: analysis.marketCondition.slice(0, 120),
      strategyDetected: analysis.strategyDetected.slice(0, 140),
      decision: analysis.decision,
      setupStrength: analysis.setupStrength,
      bullishScore: analysis.bullishScore,
      bearishScore: analysis.bearishScore,
      dataQuality: analysis.dataQuality.slice(0, 220),
      strategyVersion: analysis.strategyVersion,
      analysisJson: analysis as unknown as Record<string, unknown>,
      reasoning,
      snapshotDataUrl: safeSnapshot,
      outcome: 'PENDING',
    })
    .returning();

  return mapHistoryRow(created);
}

export async function listTradingHistory(
  userId: number,
  filters: TradingHistoryFilters = {}
): Promise<TradingHistoryRecord[]> {
  const conditions = [eq(tradingAnalyses.userId, userId)];

  if (filters.asset && filters.asset.trim()) {
    conditions.push(ilike(tradingAnalyses.asset, `%${filters.asset.trim()}%`));
  }
  if (filters.strategy && filters.strategy.trim() && filters.strategy !== 'ALL') {
    conditions.push(ilike(tradingAnalyses.strategyDetected, `%${filters.strategy.trim()}%`));
  }
  if (filters.timeframe && filters.timeframe.trim() && filters.timeframe !== 'ALL') {
    conditions.push(ilike(tradingAnalyses.timeframe, `%${filters.timeframe.trim()}%`));
  }
  if (filters.outcome && filters.outcome !== 'ALL') {
    conditions.push(eq(tradingAnalyses.outcome, filters.outcome));
  }
  if (filters.fromDate && filters.fromDate.trim()) {
    const d = new Date(filters.fromDate);
    if (Number.isFinite(d.getTime())) {
      conditions.push(gte(tradingAnalyses.analyzedAt, d));
    }
  }
  if (filters.toDate && filters.toDate.trim()) {
    const d = new Date(filters.toDate);
    if (Number.isFinite(d.getTime())) {
      d.setHours(23, 59, 59, 999);
      conditions.push(lte(tradingAnalyses.analyzedAt, d));
    }
  }

  const rows = await db
    .select()
    .from(tradingAnalyses)
    .where(and(...conditions))
    .orderBy(desc(tradingAnalyses.analyzedAt))
    .limit(100);

  return rows.map(mapHistoryRow);
}

/**
 * Records an independently verified trade/setup outcome.
 * Important: Verification records observational outcomes ONLY and NEVER mutates strategy rules or weights.
 */
export async function verifyTradingOutcome(
  userId: number,
  id: string,
  outcome: TradingOutcome,
  outcomeNotes?: string
): Promise<TradingHistoryRecord | null> {
  const validOutcomes: TradingOutcome[] = ['PENDING', 'WIN', 'LOSS', 'BREAKEVEN', 'SKIPPED'];
  if (!validOutcomes.includes(outcome)) {
    return null;
  }

  const [updated] = await db
    .update(tradingAnalyses)
    .set({
      outcome,
      outcomeNotes: typeof outcomeNotes === 'string' ? outcomeNotes.trim().slice(0, 600) : null,
      verifiedAt: outcome === 'PENDING' ? null : new Date(),
    })
    .where(and(eq(tradingAnalyses.id, id), eq(tradingAnalyses.userId, userId)))
    .returning();

  return updated ? mapHistoryRow(updated) : null;
}

export async function deleteTradingHistoryRecord(userId: number, id: string): Promise<boolean> {
  const deleted = await db
    .delete(tradingAnalyses)
    .where(and(eq(tradingAnalyses.id, id), eq(tradingAnalyses.userId, userId)))
    .returning();
  return Boolean(deleted[0]);
}
