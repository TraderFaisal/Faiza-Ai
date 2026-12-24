import type {
  FalseSignalExample,
  OhlcvCandle,
  RegimePerformanceStats,
  StrategyPerformanceStats,
  TradingMarketRegime,
  TradingSignalDecision,
  TradingStrategyId,
  TradingValidationReport,
  WalkForwardFoldResult,
} from '../../types/faiza.ts';
import { inspectOhlcvDataQuality } from './indicators.ts';
import { evaluateNumericalConfluence, STRATEGY_VERSION } from './scoringEngine.ts';

export type BenchmarkDatasetId =
  | 'multi-regime-eurusd-1m'
  | 'trending-up-btc-15m'
  | 'choppy-range-xauusd-5m'
  | 'breakout-retest-nas100-5m';

function createSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateBenchmarkDataset(datasetId: BenchmarkDatasetId): {
  name: string;
  asset: string;
  timeframe: string;
  candles: OhlcvCandle[];
} {
  const rng = createSeededRng(
    datasetId === 'multi-regime-eurusd-1m'
      ? 104729
      : datasetId === 'trending-up-btc-15m'
        ? 224737
        : datasetId === 'choppy-range-xauusd-5m'
          ? 350377
          : 479909
  );

  const count = 240;
  const candles: OhlcvCandle[] = [];
  const startMs = Date.UTC(2026, 0, 15, 9, 0, 0);
  const stepMs =
    datasetId === 'trending-up-btc-15m'
      ? 15 * 60_000
      : datasetId === 'multi-regime-eurusd-1m'
        ? 60_000
        : 5 * 60_000;

  let price =
    datasetId === 'multi-regime-eurusd-1m'
      ? 1.085
      : datasetId === 'trending-up-btc-15m'
        ? 92400
        : datasetId === 'choppy-range-xauusd-5m'
          ? 2725
          : 21450;
  const scale = price * 0.00075;

  for (let i = 0; i < count; i++) {
    let drift = 0;
    let vol = scale;

    if (datasetId === 'multi-regime-eurusd-1m') {
      if (i < 65) drift = scale * 0.35;
      else if (i < 115) {
        drift = Math.sin(i * 0.6) * scale * 0.45;
        vol = scale * 0.65;
      } else if (i < 175) drift = -scale * 0.38;
      else {
        drift = i > 205 ? scale * 0.52 : -scale * 0.1;
        vol = scale * 1.45;
      }
      if (i % 9 === 5 || i % 9 === 6) drift *= -0.9;
    } else if (datasetId === 'trending-up-btc-15m') {
      drift = scale * 0.42;
      if (i % 8 === 4 || i % 8 === 5) drift = -scale * 0.55;
      vol = scale * 1.1;
    } else if (datasetId === 'choppy-range-xauusd-5m') {
      drift = Math.sin(i * 0.85) * scale * 0.7;
      vol = scale * 0.9;
    } else {
      if (i % 40 < 24) drift = Math.sin(i * 0.7) * scale * 0.35;
      else if (i % 40 === 25) drift = scale * 2.1;
      else if (i % 40 === 27) drift = -scale * 0.85;
      else drift = scale * 0.55;
      vol = scale * 1.05;
    }

    const noise = (rng() - 0.5) * 2 * vol;
    const open = price;
    const close = Math.max(open * 0.5, open + drift + noise);
    const wickUp = rng() * vol * 0.75;
    const wickDown = rng() * vol * 0.75;
    const high = Math.max(open, close) + wickUp;
    const low = Math.min(open, close) - wickDown;
    const volume = Math.round(
      450 + rng() * 900 + (Math.abs(close - open) / Math.max(scale, 1e-6)) * 220
    );

    candles.push({
      timestamp: new Date(startMs + i * stepMs).toISOString(),
      open,
      high,
      low,
      close,
      volume,
    });
    price = close;
  }

  const meta = {
    'multi-regime-eurusd-1m': {
      name: 'Benchmark: Multi-Regime EUR/USD (1m · 240 bars)',
      asset: 'EUR/USD',
      timeframe: '1m',
    },
    'trending-up-btc-15m': {
      name: 'Benchmark: Uptrend + Pullbacks BTC/USD (15m · 240 bars)',
      asset: 'BTC/USD',
      timeframe: '15m',
    },
    'choppy-range-xauusd-5m': {
      name: 'Benchmark: Sideways / Choppy XAU/USD (5m · 240 bars)',
      asset: 'XAU/USD',
      timeframe: '5m',
    },
    'breakout-retest-nas100-5m': {
      name: 'Benchmark: Breakout & Retest NAS100 (5m · 240 bars)',
      asset: 'NAS100',
      timeframe: '5m',
    },
  }[datasetId];

  return { ...meta, candles };
}

interface BarEvalOutcome {
  barIndex: number;
  inSample: boolean;
  timestamp: string;
  decision: TradingSignalDecision;
  strategyId: TradingStrategyId;
  regime: TradingMarketRegime;
  setupStrength: number;
  outcome: 'WIN' | 'LOSS' | 'BREAKEVEN' | 'NONE';
  returnR: number;
  conflicting: string[];
}

function isDirectionalSignal(d: TradingSignalDecision): boolean {
  return (
    d === 'CALL BIAS' ||
    d === 'PUT BIAS' ||
    d === 'CONFIRMED BULLISH SETUP' ||
    d === 'CONFIRMED BEARISH SETUP'
  );
}

function isBullishSignal(d: TradingSignalDecision): boolean {
  return d === 'CALL BIAS' || d === 'CONFIRMED BULLISH SETUP';
}

function isBearishSignal(d: TradingSignalDecision): boolean {
  return d === 'PUT BIAS' || d === 'CONFIRMED BEARISH SETUP';
}

/**
 * Deterministic Historical Backtesting & Walk-Forward Engine (Section 22).
 * Zero look-ahead guarantee: at bar `i`, engines ONLY receive `candles.slice(0, i + 1)`.
 * Applies realistic spread, slippage, and commission friction on every simulated signal.
 */
export function runValidationFramework(params: {
  datasetName: string;
  candles: OhlcvCandle[];
  timeframe?: string;
  horizonBars?: number;
  inSampleRatio?: number;
  walkForwardFolds?: number;
  spreadBps?: number;
  slippageBps?: number;
  commissionBps?: number;
  binaryPayoutPct?: number | null;
}): TradingValidationReport {
  const horizonBars = Math.max(1, Math.min(12, Math.round(params.horizonBars ?? 3)));
  const inSampleRatio = Math.max(0.4, Math.min(0.8, params.inSampleRatio ?? 0.6));
  const foldCount = Math.max(2, Math.min(6, Math.round(params.walkForwardFolds ?? 4)));
  const spreadBps = Math.max(0, Math.min(100, Number(params.spreadBps ?? 1.5)));
  const slippageBps = Math.max(0, Math.min(100, Number(params.slippageBps ?? 1.0)));
  const commissionBps = Math.max(0, Math.min(100, Number(params.commissionBps ?? 0.5)));
  const totalFrictionBps = Number((spreadBps + slippageBps + commissionBps).toFixed(2));
  const binaryPayoutPct =
    typeof params.binaryPayoutPct === 'number' &&
    Number.isFinite(params.binaryPayoutPct) &&
    params.binaryPayoutPct > 0 &&
    params.binaryPayoutPct <= 100
      ? Number(params.binaryPayoutPct.toFixed(1))
      : null;
  const breakEvenWinRatePct =
    binaryPayoutPct !== null
      ? Number(((100 / (100 + binaryPayoutPct)) * 100).toFixed(2))
      : null;

  const candles = params.candles;
  const dataQuality = inspectOhlcvDataQuality(candles);

  const warmupBars = 32;
  const maxEvalIndex = candles.length - 1 - horizonBars;
  const evaluated: BarEvalOutcome[] = [];

  if (maxEvalIndex >= warmupBars) {
    const splitBoundary =
      warmupBars + Math.floor((maxEvalIndex - warmupBars + 1) * inSampleRatio);

    for (let i = warmupBars; i <= maxEvalIndex; i++) {
      const historyWindow = candles.slice(0, i + 1);
      const res = evaluateNumericalConfluence(historyWindow, {
        timeframe: params.timeframe || '5m',
      });
      const entryClose = candles[i].close;
      const futureClose = candles[i + horizonBars].close;
      const atr = res.engines.momentum.atr14 || Math.max(entryClose * 0.0005, 1e-9);
      const frictionCost = entryClose * (totalFrictionBps / 10_000);
      const rawDelta = futureClose - entryClose;
      const minMove = atr * 0.08;

      let outcome: BarEvalOutcome['outcome'] = 'NONE';
      let returnR = 0;

      if (isBullishSignal(res.decision)) {
        const netDelta = rawDelta - frictionCost;
        if (Math.abs(rawDelta) <= minMove && netDelta <= 0) {
          outcome = netDelta < -frictionCost * 0.5 ? 'LOSS' : 'BREAKEVEN';
          returnR = netDelta / atr;
        } else if (netDelta > 0) {
          outcome = 'WIN';
          returnR = netDelta / atr;
        } else {
          outcome = 'LOSS';
          returnR = netDelta / atr;
        }
      } else if (isBearishSignal(res.decision)) {
        const netDelta = -rawDelta - frictionCost;
        if (Math.abs(rawDelta) <= minMove && netDelta <= 0) {
          outcome = netDelta < -frictionCost * 0.5 ? 'LOSS' : 'BREAKEVEN';
          returnR = netDelta / atr;
        } else if (netDelta > 0) {
          outcome = 'WIN';
          returnR = netDelta / atr;
        } else {
          outcome = 'LOSS';
          returnR = netDelta / atr;
        }
      }

      evaluated.push({
        barIndex: i,
        inSample: i < splitBoundary,
        timestamp: String(candles[i].timestamp),
        decision: res.decision,
        strategyId: res.matchedStrategy ? res.matchedStrategy.strategyId : 'NONE',
        regime: res.engines.trend.regime,
        setupStrength: res.setupStrength,
        outcome,
        returnR,
        conflicting: res.conflictingEvidence,
      });
    }
  }

  const signals = evaluated.filter((e) => isDirectionalSignal(e.decision));
  const noSignals = evaluated.filter((e) => !isDirectionalSignal(e.decision));
  const wins = signals.filter((s) => s.outcome === 'WIN').length;
  const losses = signals.filter((s) => s.outcome === 'LOSS').length;
  const breakeven = signals.filter((s) => s.outcome === 'BREAKEVEN').length;

  const inSampleList = evaluated.filter((e) => e.inSample);
  const outSampleList = evaluated.filter((e) => !e.inSample);
  const inSampleSignals = inSampleList.filter((e) => isDirectionalSignal(e.decision));
  const outSampleSignals = outSampleList.filter((e) => isDirectionalSignal(e.decision));

  const calcHitRate = (list: BarEvalOutcome[]) => {
    const decided = list.filter((x) => x.outcome === 'WIN' || x.outcome === 'LOSS');
    if (decided.length === 0) return null;
    const w = decided.filter((x) => x.outcome === 'WIN').length;
    return Number(((w / decided.length) * 100).toFixed(1));
  };

  const calcProfitFactor = (list: BarEvalOutcome[]) => {
    const gains = list.filter((x) => x.returnR > 0).reduce((s, x) => s + x.returnR, 0);
    const lossAbs = Math.abs(list.filter((x) => x.returnR < 0).reduce((s, x) => s + x.returnR, 0));
    if (lossAbs <= 1e-6) return gains > 0 ? 9.99 : null;
    return Number((gains / lossAbs).toFixed(2));
  };

  const strategyDefs: Array<{ id: TradingStrategyId; name: string }> = [
    { id: 'STRATEGY_A_TREND_CONTINUATION', name: 'Strategy A — Trend Continuation' },
    { id: 'STRATEGY_B_BREAKOUT_RETEST', name: 'Strategy B — Breakout & Retest' },
    {
      id: 'STRATEGY_C_LIQUIDITY_SWEEP_REVERSAL',
      name: 'Strategy C — Liquidity Sweep & Reversal',
    },
    { id: 'STRATEGY_D_EMA_MACD_MOMENTUM', name: 'Strategy D — EMA + MACD Momentum' },
    {
      id: 'STRATEGY_E_BOLLINGER_SQUEEZE_REVERSION',
      name: 'Strategy E — Bollinger Squeeze & Reversion',
    },
    {
      id: 'STRATEGY_F_BINARY_CONFLUENCE_SCALP',
      name: 'Strategy F — Binary/Scalp CALL/PUT Confluence',
    },
  ];
  const strategyComparison: StrategyPerformanceStats[] = strategyDefs.map((s) => {
    const rows = signals.filter((e) => e.strategyId === s.id);
    const sw = rows.filter((r) => r.outcome === 'WIN').length;
    const sl = rows.filter((r) => r.outcome === 'LOSS').length;
    const sb = rows.filter((r) => r.outcome === 'BREAKEVEN').length;
    const avgStrength = rows.length
      ? Math.round(rows.reduce((sum, r) => sum + r.setupStrength, 0) / rows.length)
      : 0;
    const avgR = rows.length
      ? Number((rows.reduce((sum, r) => sum + r.returnR, 0) / rows.length).toFixed(2))
      : null;
    return {
      strategyId: s.id,
      strategyName: s.name,
      signalsGenerated: rows.length,
      wins: sw,
      losses: sl,
      breakeven: sb,
      rawHitRatePct: calcHitRate(rows),
      avgSetupStrength: avgStrength,
      expectancyR: avgR,
      profitFactor: calcProfitFactor(rows),
    };
  });

  const regimes: TradingMarketRegime[] = [
    'STRONG_BULLISH_TREND',
    'WEAK_BULLISH_TREND',
    'STRONG_BEARISH_TREND',
    'WEAK_BEARISH_TREND',
    'SIDEWAYS_RANGE',
    'VOLATILITY_EXPANSION',
    'VOLATILITY_COMPRESSION',
    'TRANSITION_UNCLEAR',
  ];
  const regimeBreakdown: RegimePerformanceStats[] = regimes.map((reg) => {
    const rows = evaluated.filter((e) => e.regime === reg);
    const rSignals = rows.filter((e) => isDirectionalSignal(e.decision));
    return {
      regime: reg,
      bars: rows.length,
      signals: rSignals.length,
      wins: rSignals.filter((r) => r.outcome === 'WIN').length,
      losses: rSignals.filter((r) => r.outcome === 'LOSS').length,
      rawHitRatePct: calcHitRate(rSignals),
      noSignalRatePct: rows.length
        ? Number((((rows.length - rSignals.length) / rows.length) * 100).toFixed(1))
        : 100,
    };
  });

  const walkForwardFolds: WalkForwardFoldResult[] = [];
  if (evaluated.length >= foldCount * 16) {
    const chunkSize = Math.floor(evaluated.length / (foldCount + 1));
    for (let f = 0; f < foldCount; f++) {
      const trainStart = f * chunkSize;
      const trainEnd = trainStart + chunkSize;
      const testEnd = Math.min(evaluated.length, trainEnd + chunkSize);
      const trainSlice = evaluated.slice(trainStart, trainEnd);
      const testSlice = evaluated.slice(trainEnd, testEnd);
      const trainSigs = trainSlice.filter((e) => isDirectionalSignal(e.decision));
      const testSigs = testSlice.filter((e) => isDirectionalSignal(e.decision));

      walkForwardFolds.push({
        foldIndex: f + 1,
        trainBars: trainSlice.length,
        testBars: testSlice.length,
        trainSignals: trainSigs.length,
        testSignals: testSigs.length,
        testWins: testSigs.filter((x) => x.outcome === 'WIN').length,
        testLosses: testSigs.filter((x) => x.outcome === 'LOSS').length,
        testHitRatePct: calcHitRate(testSigs),
        testNoSignalRatePct: testSlice.length
          ? Number((((testSlice.length - testSigs.length) / testSlice.length) * 100).toFixed(1))
          : 100,
      });
    }
  }

  const falseSignals: FalseSignalExample[] = signals
    .filter((s) => s.outcome === 'LOSS')
    .slice(0, 12)
    .map((s) => ({
      barIndex: s.barIndex,
      timestamp: s.timestamp,
      decision: s.decision,
      strategyId: s.strategyId,
      regime: s.regime,
      setupStrength: s.setupStrength,
      rootCause:
        s.conflicting[0] ||
        `Adverse net return after ${totalFrictionBps} bps friction over ${horizonBars}-bar horizon in ${s.regime}.`,
    }));

  const validationStatus: TradingValidationReport['validationStatus'] =
    !dataQuality.valid || signals.length < 30 || evaluated.length < 60
      ? 'STRATEGY NOT YET VALIDATED.'
      : signals.length < 60
        ? 'PRELIMINARY — SMALL SAMPLE'
        : 'STRATEGY VALIDATED';

  const sampleSizeWarning =
    validationStatus === 'STRATEGY NOT YET VALIDATED.'
      ? `STRATEGY NOT YET VALIDATED. (${signals.length} directional signals across ${evaluated.length} bars — need >= 30 signals & clean multi-regime OOS history before claiming statistical edge).`
      : validationStatus === 'PRELIMINARY — SMALL SAMPLE'
        ? `Preliminary sample (${signals.length} signals). Expand historical test sample before live deployment.`
        : null;

  const netExpectancyR = signals.length
    ? Number((signals.reduce((sum, s) => sum + s.returnR, 0) / signals.length).toFixed(2))
    : null;

  return {
    datasetName: params.datasetName,
    strategyVersion: STRATEGY_VERSION,
    horizonBars,
    totalBarsEvaluated: evaluated.length,
    inSampleBars: inSampleList.length,
    outOfSampleBars: outSampleList.length,
    validationStatus,
    sampleSizeWarning,
    lookAheadBiasGuard:
      'Strict zero look-ahead slicing (`candles.slice(0, i + 1)`) enforced before every indicator, pivot, sweep, and strategy call.',
    executionAssumptions: {
      spreadBps,
      slippageBps,
      commissionBps,
      totalFrictionBps,
      binaryPayoutPct,
      breakEvenWinRatePct,
    },
    dataQuality,
    overall: {
      evaluatedBars: evaluated.length,
      totalSignals: signals.length,
      noSignalCount: noSignals.length,
      noSignalRatePct: evaluated.length
        ? Number(((noSignals.length / evaluated.length) * 100).toFixed(1))
        : 100,
      wins,
      losses,
      breakeven,
      rawHitRatePct: calcHitRate(signals),
      inSampleHitRatePct: calcHitRate(inSampleSignals),
      outOfSampleSignals: outSampleSignals.length,
      outOfSampleHitRatePct: calcHitRate(outSampleSignals),
      profitFactor: calcProfitFactor(signals),
      netExpectancyR,
    },
    strategyComparison,
    regimeBreakdown,
    walkForwardFolds,
    falseSignals,
    generatedAt: new Date().toISOString(),
  };
}
