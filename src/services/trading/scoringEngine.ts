import type {
  CandleFormationState,
  FeatureConfluenceItem,
  MarketDataDeliveryMode,
  MarketDataSourceClassification,
  MarketDataValidationReport,
  OhlcvCandle,
  TradingActionPlan,
  TradingChartAnalysis,
  TradingMarketRegime,
  TradingMarketType,
  TradingMultiTimeframeContext,
  TradingRiskAndExpiry,
  TradingScoreBreakdown,
  TradingSignalDecision,
  TradingStrategyId,
  TradingValidationChecklistItem,
} from '../../types/faiza.ts';
import { getTradingSessionInfo } from '../../utils/timeFormat.ts';
import {
  formatMarketRegimeLabel,
  formatPrice,
  inferMarketType,
  inspectOhlcvDataQuality,
} from './indicators.ts';
import {
  analyzeTrendEngine,
  analyzeMarketStructureEngine,
  analyzeSupportResistanceEngine,
  runAllAnalysisEngines,
  type FullEngineAnalysis,
} from './engines.ts';
import {
  evaluateStrategyA_TrendContinuation,
  evaluateStrategyB_BreakoutRetest,
  evaluateStrategyC_LiquiditySweepReversal,
  evaluateStrategyD_EmaMacdMomentum,
  evaluateStrategyE_BollingerSqueezeReversion,
  evaluateStrategyF_BinaryConfluenceScalp,
  type StrategyCandidateResult,
} from './strategies.ts';

export const STRATEGY_VERSION = '4.0.0';

export interface MtfFeedInput {
  htfTimeframe?: string;
  htfCandles?: OhlcvCandle[];
  mtfTimeframe?: string;
  mtfCandles?: OhlcvCandle[];
}

export interface RiskExpiryOptions {
  contractStyle?: 'CONVENTIONAL' | 'BINARY';
  payoutPct?: number | null;
}

export interface NumericalEvaluationResult {
  engines: FullEngineAnalysis;
  strategies: StrategyCandidateResult[];
  matchedStrategy: StrategyCandidateResult | null;
  developingStrategy: StrategyCandidateResult | null;
  features: FeatureConfluenceItem[];
  scoreBreakdown: TradingScoreBreakdown;
  bullishScore: number;
  bearishScore: number;
  setupStrength: number;
  decision: TradingSignalDecision;
  confirmation: string;
  evidence: string[];
  conflictingEvidence: string[];
  hardNoSignalFilters: string[];
  validationChecklist: TradingValidationChecklistItem[];
  invalidationConditions: string;
  analysisLimitations: string[];
  dataQualityLabel: string;
  dataTimestamp: string;
  dataCompleteness: string;
  priceFeedConsistency: string;
  multiTimeframe: TradingMultiTimeframeContext;
}

function getSetupQualityBand(score: number): TradingScoreBreakdown['setupQualityBand'] {
  if (score >= 85) return 'Very Strong Rule Alignment';
  if (score >= 70) return 'Strong Analytical Alignment';
  if (score >= 60) return 'Developing (Wait)';
  if (score >= 40) return 'Insufficient (No Signal)';
  return 'Weak (No Signal)';
}

function buildMultiTimeframeContext(
  entryTrendDirection: 'BULLISH' | 'BEARISH' | 'SIDEWAYS',
  mtf?: MtfFeedInput
): TradingMultiTimeframeContext {
  const hasHtf = Boolean(mtf?.htfCandles && mtf.htfCandles.length >= 25);
  const hasMtf = Boolean(mtf?.mtfCandles && mtf.mtfCandles.length >= 25);

  if (!hasHtf && !hasMtf) {
    return {
      isSingleTimeframe: true,
      summary: 'Single-timeframe analysis only (no higher-timeframe feed supplied).',
      alignmentStatus: 'SINGLE_TIMEFRAME',
    };
  }

  let htfTrendStr: string | undefined;
  let htfStructStr: string | undefined;
  let htfDir: 'BULLISH' | 'BEARISH' | 'SIDEWAYS' = 'SIDEWAYS';
  if (hasHtf && mtf?.htfCandles) {
    const t = analyzeTrendEngine(mtf.htfCandles);
    const sr = analyzeSupportResistanceEngine(mtf.htfCandles);
    const ms = analyzeMarketStructureEngine(mtf.htfCandles, sr);
    htfDir = t.direction;
    htfTrendStr = `${t.direction} (EMA7 ${t.ema7 ? formatPrice(t.ema7) : 'N/A'} vs EMA21 ${t.ema21 ? formatPrice(t.ema21) : 'N/A'})`;
    htfStructStr = ms.summary;
  }

  let mtfTrendStr: string | undefined;
  let mtfDir: 'BULLISH' | 'BEARISH' | 'SIDEWAYS' = 'SIDEWAYS';
  if (hasMtf && mtf?.mtfCandles) {
    const t = analyzeTrendEngine(mtf.mtfCandles);
    mtfDir = t.direction;
    mtfTrendStr = `${t.direction} (${t.strength}/100 trend strength)`;
  }

  let alignmentStatus: TradingMultiTimeframeContext['alignmentStatus'] = 'ALIGNED';
  if (
    (hasHtf && htfDir !== 'SIDEWAYS' && entryTrendDirection !== 'SIDEWAYS' && htfDir !== entryTrendDirection) ||
    (hasMtf && mtfDir !== 'SIDEWAYS' && entryTrendDirection !== 'SIDEWAYS' && mtfDir !== entryTrendDirection) ||
    (hasHtf && htfDir === 'SIDEWAYS')
  ) {
    alignmentStatus = 'CONFLICTING';
  }

  const parts: string[] = [];
  if (hasHtf) parts.push(`HTF (${mtf?.htfTimeframe || 'HTF'}): ${htfTrendStr}`);
  if (hasMtf) parts.push(`MTF (${mtf?.mtfTimeframe || 'MTF'}): ${mtfTrendStr}`);
  parts.push(
    alignmentStatus === 'ALIGNED'
      ? 'Multi-timeframe directional bias is aligned.'
      : 'Multi-timeframe caution: entry timeframe faces HTF/MTF conflict or HTF range.'
  );

  return {
    isSingleTimeframe: false,
    summary: parts.join(' · '),
    htfTimeframe: mtf?.htfTimeframe || (hasHtf ? 'HTF' : undefined),
    htfTrend: htfTrendStr,
    htfStructure: htfStructStr,
    mtfTimeframe: mtf?.mtfTimeframe || (hasMtf ? 'MTF' : undefined),
    mtfTrend: mtfTrendStr,
    alignmentStatus,
  };
}

export function buildRiskAndExpiryGuidance(params: {
  decision: TradingSignalDecision;
  timeframe: string;
  engines: FullEngineAnalysis;
  riskOptions?: RiskExpiryOptions;
}): TradingRiskAndExpiry {
  const contractStyle = params.riskOptions?.contractStyle || 'CONVENTIONAL';
  const rawPayout = params.riskOptions?.payoutPct;
  const payoutPct =
    typeof rawPayout === 'number' && Number.isFinite(rawPayout) && rawPayout > 0 && rawPayout <= 100
      ? Number(rawPayout.toFixed(1))
      : null;
  const breakEvenWinRatePct =
    payoutPct !== null ? Number(((100 / (100 + payoutPct)) * 100).toFixed(2)) : null;

  const { supportResistance, trend, momentum } = params.engines;
  const atrStr = momentum.atr14 ? formatPrice(momentum.atr14) : 'recent volatility';
  const supStr = supportResistance.nearestSupport
    ? formatPrice(supportResistance.nearestSupport)
    : 'swing low';
  const resStr = supportResistance.nearestResistance
    ? formatPrice(supportResistance.nearestResistance)
    : 'swing high';
  const ema21Str = trend.ema21 ? formatPrice(trend.ema21) : 'EMA 21';

  const isBull =
    params.decision === 'CALL BIAS' || params.decision === 'CONFIRMED BULLISH SETUP';
  const isBear =
    params.decision === 'PUT BIAS' || params.decision === 'CONFIRMED BEARISH SETUP';

  const stopInvalidation = isBull
    ? `Structural invalidation below support (${supStr}) / EMA 21 (${ema21Str}) — minimum ~1.0–1.5x ATR (${atrStr}) buffer.`
    : isBear
      ? `Structural invalidation above resistance (${resStr}) / EMA 21 (${ema21Str}) — minimum ~1.0–1.5x ATR (${atrStr}) buffer.`
      : 'No active entry — keep capital sidelined until invalidation and structure align.';

  const roomNote =
    supportResistance.roomToTargetAtr !== null
      ? `Nearest opposing zone distance ~${supportResistance.roomToTargetAtr.toFixed(2)}x ATR.${supportResistance.roomToTargetAtr < 1.2 ? ' Caution: limited room before opposing zone.' : ' Adequate structural room for R:R >= 1.5.'}`
      : 'Opposing zone distance cannot be reliably bounded from current sample — verify room before entering.';

  const tfLower = (params.timeframe || '').toLowerCase();
  const expiryGuidance =
    contractStyle === 'BINARY'
      ? `Short-duration expiry cannot be mechanically guaranteed from a ${params.timeframe} chart alone. If trading candle-close follow-through on ${tfLower || 'this timeframe'}, wait for closed-candle confirmation rather than mid-bar spikes, and verify payout >= break-even threshold.`
      : 'Conventional position sizing: size strictly to fixed account risk (e.g., <=1% per setup) against structural invalidation.';

  const riskWarnings: string[] = [
    'Never use martingale, doubling-down, or revenge sizing to recover losses.',
    'Do not trade directly into major opposing support/resistance or scheduled high-impact news.',
  ];
  if (contractStyle === 'BINARY') {
    riskWarnings.push(
      'Short-duration fixed-payout contracts carry total stake loss risk on adverse ticks; 1m chart != automatic 1m expiry edge.'
    );
    if (breakEvenWinRatePct !== null) {
      riskWarnings.push(
        `At ${payoutPct}% payout, mathematical break-even win rate is ${breakEvenWinRatePct}% (any true edge must exceed ${breakEvenWinRatePct}% after fees/slippage).`
      );
    }
  }

  return {
    contractStyle,
    stopInvalidation,
    rewardToRiskNote: roomNote,
    expiryGuidance,
    payoutPct,
    breakEvenWinRatePct,
    riskWarnings,
  };
}

export function evaluateNumericalConfluence(
  candles: OhlcvCandle[],
  options?: {
    assumeLastCandleForming?: boolean;
    timeframe?: string;
    mtf?: MtfFeedInput;
    feedConflictNote?: string | null;
  }
): NumericalEvaluationResult {
  const quality = inspectOhlcvDataQuality(candles);
  const engines = runAllAnalysisEngines(candles);
  const multiTimeframe = buildMultiTimeframeContext(engines.trend.direction, options?.mtf);

  const sA = evaluateStrategyA_TrendContinuation(candles, engines);
  const sB = evaluateStrategyB_BreakoutRetest(candles, engines);
  const sC = evaluateStrategyC_LiquiditySweepReversal(candles, engines);
  const sD = evaluateStrategyD_EmaMacdMomentum(candles, engines);
  const sE = evaluateStrategyE_BollingerSqueezeReversion(candles, engines);
  const sF = evaluateStrategyF_BinaryConfluenceScalp(candles, engines);
  const strategies = [sA, sB, sC, sD, sE, sF];

  const features: FeatureConfluenceItem[] = [];

  // 1. Trend Alignment — Max 20
  const trendDir =
    engines.trend.direction === 'BULLISH'
      ? 'BULLISH'
      : engines.trend.direction === 'BEARISH'
        ? 'BEARISH'
        : 'NEUTRAL';
  const trendScore =
    engines.trend.ema7 === null || engines.trend.ema21 === null || trendDir === 'NEUTRAL'
      ? 0
      : Math.min(20, Math.round((engines.trend.strength / 100) * 20));
  features.push({
    featureName: 'Trend Alignment (EMA 7 & EMA 21)',
    category: 'TREND',
    direction: trendDir,
    weight: 20,
    score: trendScore,
    evidence: engines.trend.summary,
    evidenceSource: 'CALCULATED',
  });

  // 2. Key Zone Quality (S/R & Liquidity Sweeps) — Max 20
  let zoneDir: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  let zoneScore = 0;
  let zoneEv = 'Price is between key swing zones without immediate test.';
  if (engines.supportResistance.retestStatus === 'BULLISH_RETEST_HOLD') {
    zoneDir = 'BULLISH';
    zoneScore = 20;
    zoneEv = 'Breakout retest holding cleanly above flipped resistance->support zone.';
  } else if (engines.supportResistance.retestStatus === 'BEARISH_RETEST_HOLD') {
    zoneDir = 'BEARISH';
    zoneScore = 20;
    zoneEv = 'Breakdown retest holding cleanly below flipped support->resistance zone.';
  } else if (engines.liquidity.sweepDetected === 'BULLISH_SWEEP') {
    zoneDir = 'BULLISH';
    zoneScore = 18;
    zoneEv = engines.liquidity.summary;
  } else if (engines.liquidity.sweepDetected === 'BEARISH_SWEEP') {
    zoneDir = 'BEARISH';
    zoneScore = 18;
    zoneEv = engines.liquidity.summary;
  } else if (engines.supportResistance.nearSupport) {
    zoneDir = 'BULLISH';
    zoneScore = 14;
    zoneEv = engines.supportResistance.supportLabel;
  } else if (engines.supportResistance.nearResistance) {
    zoneDir = 'BEARISH';
    zoneScore = 14;
    zoneEv = engines.supportResistance.resistanceLabel;
  }
  features.push({
    featureName: 'Key Zone & Liquidity Quality',
    category: 'KEY_ZONE',
    direction: zoneDir,
    weight: 20,
    score: zoneScore,
    evidence: zoneEv,
    evidenceSource: 'CALCULATED',
  });

  // 3. Price Action Confirmation — Max 20
  let paDir: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  let paScore = 0;
  const bullPatterns = engines.priceAction.patterns.filter((p) => p.bias === 'BULLISH');
  const bearPatterns = engines.priceAction.patterns.filter((p) => p.bias === 'BEARISH');
  if (bullPatterns.length > bearPatterns.length) {
    paDir = 'BULLISH';
    paScore = Math.min(20, 12 + bullPatterns.length * 4);
  } else if (bearPatterns.length > bullPatterns.length) {
    paDir = 'BEARISH';
    paScore = Math.min(20, 12 + bearPatterns.length * 4);
  } else if (engines.priceAction.latestBodyRatio >= 0.55) {
    paDir = engines.priceAction.latestBullish ? 'BULLISH' : 'BEARISH';
    paScore = 11;
  }
  features.push({
    featureName: 'Price Action Confirmation',
    category: 'PRICE_ACTION',
    direction: paDir,
    weight: 20,
    score: paScore,
    evidence: engines.priceAction.summary,
    evidenceSource: 'CALCULATED',
  });

  // 4. Momentum — Max 15
  const momDir: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = engines.momentum.momentumDirection;
  let momScore = momDir === 'NEUTRAL' ? 0 : 12;
  if (
    (engines.momentum.overbought && momDir === 'BULLISH') ||
    (engines.momentum.oversold && momDir === 'BEARISH')
  ) {
    momScore = 4;
  }
  if (engines.momentum.hasMeaningfulVolume && engines.momentum.volumeTrend === 'EXPANDING') {
    momScore = Math.min(15, momScore + 3);
  }
  if (
    (engines.momentum.divergence === 'BULLISH_DIVERGENCE' && momDir === 'BULLISH') ||
    (engines.momentum.divergence === 'BEARISH_DIVERGENCE' && momDir === 'BEARISH')
  ) {
    momScore = 15;
  }
  features.push({
    featureName: 'Momentum (RSI, Divergence, ATR & Vol)',
    category: 'MOMENTUM',
    direction: momDir,
    weight: 15,
    score: momScore,
    evidence: engines.momentum.summary,
    evidenceSource: 'CALCULATED',
  });

  // 5. Market Structure — Max 15
  let structDir: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  if (
    engines.marketStructure.pattern === 'HH_HL' ||
    engines.marketStructure.structureBreak === 'BULLISH_BOS' ||
    engines.marketStructure.reversalShiftDetected === 'BULLISH_CHOCH'
  ) {
    structDir = 'BULLISH';
  } else if (
    engines.marketStructure.pattern === 'LH_LL' ||
    engines.marketStructure.structureBreak === 'BEARISH_BOS' ||
    engines.marketStructure.reversalShiftDetected === 'BEARISH_CHOCH'
  ) {
    structDir = 'BEARISH';
  }
  const structScore =
    structDir === 'NEUTRAL'
      ? 0
      : engines.marketStructure.breakType === 'BOS' || engines.marketStructure.breakType === 'CHOCH'
        ? 15
        : 11;
  features.push({
    featureName: 'Market Structure (BOS / CHoCH)',
    category: 'MARKET_STRUCTURE',
    direction: structDir,
    weight: 15,
    score: structScore,
    evidence: engines.marketStructure.summary,
    evidenceSource: 'CALCULATED',
  });

  // 6. Risk & Context (Room, Volatility, Cleanliness) — Max 10
  let riskDir: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  let riskScore = 0;
  const cleanContext =
    !engines.trend.isExtended &&
    !engines.supportResistance.stuckMidRange &&
    engines.supportResistance.retestStatus !== 'FAILED_BREAKOUT' &&
    engines.momentum.volatilityRegime !== 'SUDDEN_EXPANSION' &&
    multiTimeframe.alignmentStatus !== 'CONFLICTING';
  if (cleanContext && (trendDir !== 'NEUTRAL' || zoneDir !== 'NEUTRAL')) {
    riskDir = trendDir !== 'NEUTRAL' ? trendDir : zoneDir;
    riskScore =
      engines.supportResistance.roomToTargetAtr !== null &&
      engines.supportResistance.roomToTargetAtr < 1.0
        ? 5
        : 10;
  }
  features.push({
    featureName: 'Risk & Market Context',
    category: 'RISK_CONTEXT',
    direction: riskDir,
    weight: 10,
    score: riskScore,
    evidence: cleanContext
      ? 'Not extended, clear of mid-range trap, and clean volatility context.'
      : 'Elevated context risk (extended, mid-range, sudden spike, or MTF conflict).',
    evidenceSource: 'CALCULATED',
  });

  const bullishScore = Math.min(
    100,
    features.filter((f) => f.direction === 'BULLISH').reduce((acc, f) => acc + f.score, 0)
  );
  const bearishScore = Math.min(
    100,
    features.filter((f) => f.direction === 'BEARISH').reduce((acc, f) => acc + f.score, 0)
  );

  // Strategy matching
  const matchedList = strategies
    .filter((s) => s.matched && s.direction !== 'NEUTRAL')
    .sort((a, b) => b.confidenceBoost - a.confidenceBoost);
  const matchedStrategy = matchedList[0] ?? null;
  const developingStrategy = !matchedStrategy
    ? strategies.find((s) => s.developing && s.direction !== 'NEUTRAL') ?? null
    : null;

  const activeDir = matchedStrategy?.direction || developingStrategy?.direction || (bullishScore >= bearishScore ? 'BULLISH' : 'BEARISH');
  const getCatScore = (cat: FeatureConfluenceItem['category']) =>
    features
      .filter((f) => f.category === cat && f.direction === activeDir)
      .reduce((s, f) => s + f.score, 0);

  const scoreBreakdown: TradingScoreBreakdown = {
    trendAlignment: getCatScore('TREND'),
    keyZoneQuality: getCatScore('KEY_ZONE'),
    priceActionConfirmation: getCatScore('PRICE_ACTION'),
    momentum: getCatScore('MOMENTUM'),
    marketStructure: getCatScore('MARKET_STRUCTURE'),
    riskAndContext: getCatScore('RISK_CONTEXT'),
    total: 0,
    setupQualityBand: 'Weak (No Signal)',
  };
  scoreBreakdown.total =
    scoreBreakdown.trendAlignment +
    scoreBreakdown.keyZoneQuality +
    scoreBreakdown.priceActionConfirmation +
    scoreBreakdown.momentum +
    scoreBreakdown.marketStructure +
    scoreBreakdown.riskAndContext;

  // Section 14: Explicit Hard No-Signal Filters
  const hardNoSignalFilters: string[] = [];
  if (!quality.valid || candles.length < 25) {
    hardNoSignalFilters.push('Insufficient valid historical candles (< 25) or corrupt OHLC sequence.');
  }
  if (!options?.timeframe || /unknown|unspecified|unclear/i.test(options.timeframe)) {
    hardNoSignalFilters.push('Timeframe is unspecified or unclear.');
  }
  if (options?.feedConflictNote) {
    hardNoSignalFilters.push(`Price feed conflict detected: ${options.feedConflictNote}`);
  }
  if (engines.trend.isWhipsaw) {
    hardNoSignalFilters.push('Repeated EMA 7/21 whipsaw crossings (choppy market).');
  } else if (engines.trend.isSideways && !matchedStrategy) {
    hardNoSignalFilters.push('Flat / sideways market regime with overlapping EMAs.');
  }
  if (engines.trend.isExtended) {
    hardNoSignalFilters.push('Price extended >2.35 ATR away from EMA 21.');
  }
  if (engines.supportResistance.stuckMidRange) {
    hardNoSignalFilters.push('Price trapped mid-range between nearby support and resistance.');
  }
  if (engines.supportResistance.retestStatus === 'FAILED_BREAKOUT') {
    hardNoSignalFilters.push('False breakout detected (price fell back inside broken level).');
  }
  if (engines.marketStructure.wickOnlyBreakWarning && !matchedStrategy) {
    hardNoSignalFilters.push('Wick-only break without decisive candle close acceptance.');
  }
  if (engines.momentum.volatilityRegime === 'SUDDEN_EXPANSION') {
    hardNoSignalFilters.push('Sudden extreme volatility spike (>1.65x prior ATR).');
  }
  if (multiTimeframe.alignmentStatus === 'CONFLICTING') {
    hardNoSignalFilters.push('Higher-timeframe trend/structure conflicts with entry timeframe.');
  }
  if (
    engines.supportResistance.roomToTargetAtr !== null &&
    engines.supportResistance.roomToTargetAtr < 0.75 &&
    !matchedStrategy
  ) {
    hardNoSignalFilters.push('Immediate opposing zone overhead/underfoot (<0.75 ATR room).');
  }
  if (options?.assumeLastCandleForming) {
    hardNoSignalFilters.push('Active signal candle is still FORMING (await candle close confirmation).');
  }
  if (bullishScore >= 25 && bearishScore >= 25 && Math.abs(bullishScore - bearishScore) < 22) {
    hardNoSignalFilters.push(`Contradictory confluence signals (Bullish ${bullishScore} vs Bearish ${bearishScore}).`);
  }

  const conflictingEvidence = [...hardNoSignalFilters];
  if (engines.momentum.overbought) {
    conflictingEvidence.push(`RSI(14) overbought (${engines.momentum.rsi14?.toFixed(1)}).`);
  }
  if (engines.momentum.oversold) {
    conflictingEvidence.push(`RSI(14) oversold (${engines.momentum.rsi14?.toFixed(1)}).`);
  }

  // Section 15: 16-Item Signal Validation Checklist
  const validationChecklist: TradingValidationChecklistItem[] = [
    {
      id: '1_data_integrity',
      label: '1. Data source verified & asset/timeframe clear',
      passed: quality.valid && Boolean(options?.timeframe && !/unspecified|unknown/i.test(options.timeframe)),
      note: quality.completenessLabel,
    },
    {
      id: '2_candle_closed',
      label: '2. Latest signal candle is CLOSED (not forming)',
      passed: !options?.assumeLastCandleForming,
      note: options?.assumeLastCandleForming ? 'Candle still forming' : 'Closed candle confirmed',
    },
    {
      id: '3_no_feed_conflict',
      label: '3. No OHLCV vs visual price feed conflict',
      passed: !options?.feedConflictNote,
      note: options?.feedConflictNote || 'Single clean feed / consistent',
    },
    {
      id: '4_regime_tradable',
      label: '4. Market regime supports strategy (not extreme whipsaw)',
      passed: !engines.trend.isWhipsaw && engines.momentum.volatilityRegime !== 'SUDDEN_EXPANSION',
      note: formatMarketRegimeLabel(engines.trend.regime),
    },
    {
      id: '5_trend_ema',
      label: '5. EMA 7 & EMA 21 direction/slope assessed',
      passed: engines.trend.ema7 !== null && engines.trend.ema21 !== null && !engines.trend.recentCrossoverOnly,
      note: engines.trend.recentCrossoverOnly ? 'Crossover without EMA 21 slope' : engines.trend.direction,
    },
    {
      id: '6_not_extended',
      label: '6. Price is NOT over-extended far from EMA 21',
      passed: !engines.trend.isExtended,
      note: engines.trend.isExtended ? '>2.35 ATR extended' : 'Reasonable EMA distance',
    },
    {
      id: '7_structure_clear',
      label: '7. Market structure (BOS / CHoCH / HH-HL / LH-LL) clear',
      passed: engines.marketStructure.pattern !== 'UNCLEAR' && !engines.marketStructure.wickOnlyBreakWarning,
      note: `${engines.marketStructure.pattern} (${engines.marketStructure.breakType})`,
    },
    {
      id: '8_key_zone',
      label: '8. Relevant S/R zone or liquidity pool identified',
      passed:
        engines.supportResistance.nearestSupport !== null ||
        engines.supportResistance.nearestResistance !== null,
      note:
        engines.supportResistance.nearSupport
          ? 'At support zone'
          : engines.supportResistance.nearResistance
            ? 'At resistance zone'
            : 'Swing zones mapped',
    },
    {
      id: '9_not_midrange',
      label: '9. Price is NOT stuck mid-range between tight zones',
      passed: !engines.supportResistance.stuckMidRange,
      note: engines.supportResistance.stuckMidRange ? 'Mid-range trap' : 'Clear of mid-range trap',
    },
    {
      id: '10_no_fakeout',
      label: '10. No failed breakout / fakeout filter triggered',
      passed: engines.supportResistance.retestStatus !== 'FAILED_BREAKOUT',
      note: engines.supportResistance.retestStatus,
    },
    {
      id: '11_pa_confirm',
      label: '11. Candlestick confirmation pattern present',
      passed: paDir !== 'NEUTRAL' && paScore >= 11,
      note: engines.priceAction.patterns[0]?.name || 'No clear confirmation candle',
    },
    {
      id: '12_momentum_align',
      label: '12. Momentum (RSI/ATR/vol) does not contradict setup',
      passed: momDir !== 'NEUTRAL' && momScore >= 8,
      note: `RSI ${engines.momentum.rsi14?.toFixed(1) ?? 'N/A'}`,
    },
    {
      id: '13_strategy_matched',
      label: '13. Exact Strategy A–F rule set satisfied',
      passed: Boolean(matchedStrategy),
      note: matchedStrategy ? matchedStrategy.strategyName : 'Unconfirmed',
    },
    {
      id: '14_mtf_check',
      label: '14. Multi-timeframe check has no HTF opposition',
      passed: multiTimeframe.alignmentStatus !== 'CONFLICTING',
      note: multiTimeframe.isSingleTimeframe ? 'Single-TF only (noted)' : multiTimeframe.alignmentStatus,
    },
    {
      id: '15_room_to_target',
      label: '15. Sufficient structural room before opposing zone',
      passed:
        engines.supportResistance.roomToTargetAtr === null ||
        engines.supportResistance.roomToTargetAtr >= 1.0,
      note:
        engines.supportResistance.roomToTargetAtr !== null
          ? `${engines.supportResistance.roomToTargetAtr.toFixed(2)}x ATR room`
          : 'Unbounded',
    },
    {
      id: '16_score_threshold',
      label: '16. Net directional confluence >= 70/100 (or >= 60 for WAIT)',
      passed: scoreBreakdown.total >= 70 && Math.abs(bullishScore - bearishScore) >= 25,
      note: `Total ${scoreBreakdown.total}/100 (B:${bullishScore} vs S:${bearishScore})`,
    },
  ];

  const allChecklistPassed = validationChecklist.every((c) => c.passed);

  // Section 16: 7 Signal Decision Labels
  let decision: TradingSignalDecision = 'NO SIGNAL';
  let setupStrength = scoreBreakdown.total;
  const evidence: string[] = [];

  if (!quality.valid || candles.length < 25) {
    decision = 'INSUFFICIENT DATA';
    setupStrength = 0;
  } else if (hardNoSignalFilters.length > 0 && !options?.assumeLastCandleForming) {
    // Hard no-signal filter overrides numeric score!
    decision = 'NO SIGNAL';
    setupStrength = Math.min(58, scoreBreakdown.total);
  } else if (options?.assumeLastCandleForming && (matchedStrategy || developingStrategy) && scoreBreakdown.total >= 60) {
    decision = 'WAIT';
    setupStrength = Math.min(69, scoreBreakdown.total);
  } else if (matchedStrategy && allChecklistPassed && scoreBreakdown.total >= 70) {
    decision =
      matchedStrategy.direction === 'BULLISH'
        ? 'CONFIRMED BULLISH SETUP'
        : 'CONFIRMED BEARISH SETUP';
    evidence.push(...matchedStrategy.passedRules);
  } else if (matchedStrategy && scoreBreakdown.total >= 60 && hardNoSignalFilters.length === 0) {
    decision = matchedStrategy.direction === 'BULLISH' ? 'CALL BIAS' : 'PUT BIAS';
    evidence.push(...matchedStrategy.passedRules);
  } else if (developingStrategy && scoreBreakdown.total >= 60 && hardNoSignalFilters.length === 0) {
    decision = 'WAIT';
    setupStrength = Math.min(69, Math.max(60, scoreBreakdown.total));
    evidence.push(...developingStrategy.passedRules);
    conflictingEvidence.push(...developingStrategy.failedRules);
  } else {
    decision = 'NO SIGNAL';
    setupStrength = Math.min(59, scoreBreakdown.total);
    if (!matchedStrategy) {
      conflictingEvidence.push('No complete Strategy A–F confirmation satisfied.');
    }
  }

  scoreBreakdown.total = Math.max(0, Math.min(100, Math.round(setupStrength)));
  scoreBreakdown.setupQualityBand = getSetupQualityBand(scoreBreakdown.total);

  for (const f of features) {
    if (
      ((decision === 'CONFIRMED BULLISH SETUP' || decision === 'CALL BIAS') &&
        f.direction === 'BULLISH') ||
      ((decision === 'CONFIRMED BEARISH SETUP' || decision === 'PUT BIAS') &&
        f.direction === 'BEARISH') ||
      ((decision === 'NO SIGNAL' || decision === 'WAIT') && f.direction !== 'NEUTRAL')
    ) {
      evidence.push(`${f.featureName} [${f.evidenceSource}]: ${f.evidence}`);
    }
  }

  const invSup = engines.supportResistance.nearestSupport
    ? formatPrice(engines.supportResistance.nearestSupport)
    : 'recent swing low';
  const invRes = engines.supportResistance.nearestResistance
    ? formatPrice(engines.supportResistance.nearestResistance)
    : 'recent swing high';

  const invalidationConditions =
    decision === 'CONFIRMED BULLISH SETUP' || decision === 'CALL BIAS'
      ? `Invalidated on candle close below support zone (${invSup})${engines.trend.ema21 ? ` or EMA 21 (${formatPrice(engines.trend.ema21)})` : ''}.`
      : decision === 'CONFIRMED BEARISH SETUP' || decision === 'PUT BIAS'
        ? `Invalidated on candle close above resistance zone (${invRes})${engines.trend.ema21 ? ` or EMA 21 (${formatPrice(engines.trend.ema21)})` : ''}.`
        : `Stand aside until a closed candle resolves outside ${invSup}–${invRes} with Strategy A/B/C confirmation.`;

  const confirmation = matchedStrategy
    ? matchedStrategy.passedRules.join(' · ')
    : developingStrategy
      ? `Developing (${developingStrategy.strategyName}): ${developingStrategy.failedRules[0] || 'awaiting candle close'}`
      : 'No confirmed trigger candle or structural retest/sweep confirmation.';

  const analysisLimitations: string[] = [];
  if (multiTimeframe.isSingleTimeframe) {
    analysisLimitations.push('Single-timeframe feed only (no HTF context provided).');
  }
  if (!engines.momentum.hasMeaningfulVolume) {
    analysisLimitations.push('No meaningful volume feed available in OHLCV data.');
  }
  if (candles.length < 60) {
    analysisLimitations.push(`Sample covers ${candles.length} candles; 60+ closed bars preferred for broader swing history.`);
  }
  if (analysisLimitations.length === 0) {
    analysisLimitations.push('Calculated strictly from supplied numerical OHLCV bars; no future candles or profit guarantees.');
  }

  return {
    engines,
    strategies,
    matchedStrategy,
    developingStrategy,
    features,
    scoreBreakdown,
    bullishScore,
    bearishScore,
    setupStrength: scoreBreakdown.total,
    decision,
    confirmation,
    evidence: Array.from(new Set(evidence)).slice(0, 8),
    conflictingEvidence: Array.from(new Set(conflictingEvidence)).slice(0, 8),
    hardNoSignalFilters: Array.from(new Set(hardNoSignalFilters)),
    validationChecklist,
    invalidationConditions,
    analysisLimitations,
    dataQualityLabel: quality.valid
      ? `Verified OHLCV (${candles.length} bars · ${quality.notes[0]})`
      : `Low / Incomplete OHLCV (${quality.notes.join(' ')})`,
    dataTimestamp: quality.dataTimestamp,
    dataCompleteness: quality.completenessLabel,
    priceFeedConsistency: quality.consistencyLabel,
    multiTimeframe,
  };
}

export interface ProviderAnalysisMetadata {
  marketSourceClassification?: MarketDataSourceClassification;
  providerDataAgeSec?: number | null;
  providerCandleCount?: number | null;
  providerDeliveryMode?: MarketDataDeliveryMode;
  validationReport?: MarketDataValidationReport;
  brokerDataSourceLabel?: string;
}

export function buildOhlcvTradingAnalysis(params: {
  asset: string;
  marketType?: TradingMarketType;
  brokerOrProvider?: string;
  timeframe: string;
  candles: OhlcvCandle[];
  candleState?: CandleFormationState;
  mtf?: MtfFeedInput;
  riskOptions?: RiskExpiryOptions;
  feedConflictReport?: string | null;
  providerMetadata?: ProviderAnalysisMetadata;
}): TradingChartAnalysis {
  const candleState = params.candleState || 'CLOSED';
  const validationLowOrInvalid =
    params.providerMetadata?.validationReport &&
    (params.providerMetadata.validationReport.qualityTier === 'LOW' ||
      params.providerMetadata.validationReport.qualityTier === 'INVALID');
  const combinedConflict = [
    params.feedConflictReport,
    validationLowOrInvalid
      ? `Market data validation (${params.providerMetadata!.validationReport!.qualityTier}): ${params.providerMetadata!.validationReport!.notes[0] || 'Data quality below confirmation threshold.'}`
      : null,
  ]
    .filter((s): s is string => Boolean(s && s.trim()))
    .join(' ');

  const evalRes = evaluateNumericalConfluence(params.candles, {
    assumeLastCandleForming: candleState === 'FORMING',
    timeframe: params.timeframe,
    mtf: params.mtf,
    feedConflictNote: combinedConflict || null,
  });
  const {
    engines,
    matchedStrategy,
    developingStrategy,
    features,
    scoreBreakdown,
    bullishScore,
    bearishScore,
    setupStrength,
    decision,
  } = evalRes;

  const marketType = inferMarketType(params.asset, params.marketType);
  const strategyDetected = matchedStrategy
    ? matchedStrategy.strategyName
    : developingStrategy
      ? `${developingStrategy.strategyName} (Developing — Awaiting Confirmation)`
      : 'No Confirmed Strategy (A/B/C rules unsatisfied)';
  const strategyId: TradingStrategyId = matchedStrategy
    ? matchedStrategy.strategyId
    : developingStrategy
      ? developingStrategy.strategyId
      : 'NONE';

  const riskAndExpiry = buildRiskAndExpiryGuidance({
    decision,
    timeframe: params.timeframe,
    engines,
    riskOptions: params.riskOptions,
  });

  const tradePlan = buildActionableTradePlan({
    decision,
    setupStrength,
    timeframe: params.timeframe,
    lastClose: engines.metrics.lastClose,
    engines,
    matchedStrategy,
    riskOptions: params.riskOptions,
  });

  const regimeLabel = formatMarketRegimeLabel(engines.trend.regime);

  const summary =
    decision === 'INSUFFICIENT DATA'
      ? `Insufficient numerical OHLCV history (${params.candles.length} bars) to evaluate ${params.asset} (${params.timeframe}) reliably.`
      : decision === 'NO SIGNAL'
        ? `NO SIGNAL on ${params.asset} (${params.timeframe}) [${regimeLabel}]. Confluence ${setupStrength}/100 (${scoreBreakdown.setupQualityBand}). ${evalRes.conflictingEvidence[0] || 'Multi-confirmation criteria not satisfied.'}`
        : decision === 'WAIT'
          ? `WAIT on ${params.asset} (${params.timeframe}) [${regimeLabel}]. ${strategyDetected} (${setupStrength}/100 — Developing). ${evalRes.confirmation}`
          : `${decision} via ${strategyDetected} on ${params.asset} (${params.timeframe}) [${regimeLabel}]. Confluence ${setupStrength}/100 (${scoreBreakdown.setupQualityBand}; Bullish ${bullishScore} vs Bearish ${bearishScore}). Analytical confluence score only — NOT win probability.`;

  // Section 20: Concise 6-part Voice Response Mode
  const spokenSummary =
    decision === 'NO SIGNAL' || decision === 'INSUFFICIENT DATA'
      ? `${params.asset} on ${params.timeframe} is currently in ${regimeLabel}. There is ${decision} because ${evalRes.conflictingEvidence[0] || 'multi-confirmation criteria are unconfirmed'}. Wait for a clear closed-candle setup.`
      : `${params.asset} on ${params.timeframe} is in ${regimeLabel}. ${strategyDetected} shows ${decision}, ${evalRes.confirmation}. Main caution: ${evalRes.conflictingEvidence[0] || evalRes.invalidationConditions}. Decision: ${decision} at ${setupStrength} out of 100 confluence.`;

  const ema7Label =
    engines.trend.ema7 !== null
      ? `${formatPrice(engines.trend.ema7)} (slope ${engines.trend.ema7SlopePct !== null && engines.trend.ema7SlopePct >= 0 ? '+' : ''}${engines.trend.ema7SlopePct?.toFixed(3) ?? '0'}%, price ${engines.trend.priceVsEma7.toLowerCase()})`
      : 'Insufficient bars (<7)';
  const ema21Label =
    engines.trend.ema21 !== null
      ? `${formatPrice(engines.trend.ema21)} (slope ${engines.trend.ema21SlopePct !== null && engines.trend.ema21SlopePct >= 0 ? '+' : ''}${engines.trend.ema21SlopePct?.toFixed(3) ?? '0'}%, price ${engines.trend.priceVsEma21.toLowerCase()})`
      : 'Insufficient bars (<21)';
  const rsiSummary =
    engines.momentum.rsi14 !== null
      ? `${engines.momentum.rsi14.toFixed(1)} (${engines.momentum.rsiDirection.toLowerCase()}, ${engines.momentum.rsiVs50.toLowerCase()} 50${engines.momentum.divergence !== 'NONE' ? `, ${engines.momentum.divergence.toLowerCase().replace('_', ' ')}` : ''})`
      : 'Insufficient bars (<15)';
  const atrVolatility =
    engines.momentum.atr14 !== null
      ? `${formatPrice(engines.momentum.atr14)} (${engines.momentum.volatilityPct?.toFixed(3) ?? '0'}% · ${engines.momentum.volatilityRegime.toLowerCase().replace('_', ' ')})`
      : 'Insufficient bars (<15)';

  return {
    asset: params.asset || 'OHLCV Asset',
    marketType,
    brokerOrProvider: params.brokerOrProvider || 'User Numerical OHLCV Feed',
    timeframe: params.timeframe || 'Unspecified',
    dataSource: 'NUMERICAL_OHLCV',
    dataTimestamp: evalRes.dataTimestamp,
    dataCompleteness: evalRes.dataCompleteness,
    priceFeedConsistency: evalRes.priceFeedConsistency,
    feedConflictReport: params.feedConflictReport || null,
    marketCondition: regimeLabel,
    marketRegime: engines.trend.regime,
    trend: engines.trend.summary,
    marketStructure: engines.marketStructure.summary,
    ema7Label,
    ema21Label,
    rsiSummary,
    atrVolatility,
    support: engines.supportResistance.supportLabel,
    resistance: engines.supportResistance.resistanceLabel,
    liquidity: engines.liquidity.summary,
    momentum: engines.momentum.summary,
    candleAnalysis: `${engines.priceAction.summary} ${engines.priceAction.last20Summary}`,
    strategyDetected,
    strategyId,
    bullishScore,
    bearishScore,
    setupStrength,
    scoreBreakdown,
    dataQuality: evalRes.dataQualityLabel,
    decision,
    confirmation: evalRes.confirmation,
    evidence: evalRes.evidence,
    conflictingEvidence: evalRes.conflictingEvidence,
    hardNoSignalFilters: evalRes.hardNoSignalFilters,
    validationChecklist: evalRes.validationChecklist,
    invalidationConditions: evalRes.invalidationConditions,
    analysisLimitations: evalRes.analysisLimitations,
    multiTimeframe: evalRes.multiTimeframe,
    riskAndExpiry,
    tradePlan,
    summary,
    spokenSummary,
    chartDetected: true,
    chartDetectionNotes: 'Evaluated strictly from verified numerical OHLCV candle dataset.',
    chartType: 'Numerical OHLCV Candles',
    candleState,
    zoomAndVisibility: `${params.candles.length} exact OHLCV bars supplied.`,
    visibleIndicators: [
      'EMA 7 / 21 / 50 (Calculated)',
      'RSI 14 (Calculated)',
      'MACD 12/26/9 (Calculated)',
      'Bollinger Bands 20/2 (Calculated)',
      'Stochastic 14/3 (Calculated)',
      'ADX 14 & ATR 14 (Calculated)',
    ],
    isBlurryOrObstructed: false,
    featureBreakdown: features,
    numericalMetrics: engines.metrics,
    marketSourceClassification: params.providerMetadata?.marketSourceClassification,
    providerDataAgeSec: params.providerMetadata?.providerDataAgeSec ?? null,
    providerCandleCount: params.providerMetadata?.providerCandleCount ?? params.candles.length,
    providerDeliveryMode: params.providerMetadata?.providerDeliveryMode,
    strategyVersion: STRATEGY_VERSION,
    analyzedAt: new Date().toISOString(),
  };
}

export interface VisionRawChartReport {
  chartDetected: boolean;
  chartDetectionNotes: string;
  chartType: string;
  candleState: CandleFormationState;
  zoomAndVisibility: string;
  isBlurryOrObstructed: boolean;
  visibleIndicators: string[];
  asset: string;
  marketType?: TradingMarketType;
  brokerOrProvider?: string;
  timeframe: string;
  dataTimestamp?: string;
  marketCondition: string;
  trend: string;
  marketStructure: string;
  ema7Reading?: string;
  ema21Reading?: string;
  rsiReading?: string;
  atrReading?: string;
  support: string;
  resistance: string;
  liquidity?: string;
  momentum: string;
  candleAnalysis: string;
  strategyDetected: string;
  suggestedBias: TradingSignalDecision;
  confirmation?: string;
  featureBreakdown: Array<{
    featureName: string;
    category: FeatureConfluenceItem['category'];
    direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    weight: number;
    score: number;
    evidence: string;
  }>;
  evidence: string[];
  conflictingEvidence: string[];
  invalidationConditions: string;
  analysisLimitations?: string[];
  dataQuality: string;
  summary: string;
  spokenSummary: string;
}

function mapVisualRegime(rawCond: string): TradingMarketRegime {
  const s = (rawCond || '').toLowerCase();
  if (s.includes('strong') && (s.includes('bull') || s.includes('up'))) return 'STRONG_BULLISH_TREND';
  if (s.includes('weak') && (s.includes('bull') || s.includes('up'))) return 'WEAK_BULLISH_TREND';
  if (s.includes('bull') || s.includes('up')) return 'STRONG_BULLISH_TREND';
  if (s.includes('strong') && (s.includes('bear') || s.includes('down'))) return 'STRONG_BEARISH_TREND';
  if (s.includes('weak') && (s.includes('bear') || s.includes('down'))) return 'WEAK_BEARISH_TREND';
  if (s.includes('bear') || s.includes('down')) return 'STRONG_BEARISH_TREND';
  if (s.includes('compress') || s.includes('tight') || s.includes('squeeze')) return 'VOLATILITY_COMPRESSION';
  if (s.includes('expan') || s.includes('spike') || s.includes('volatil')) return 'VOLATILITY_EXPANSION';
  if (s.includes('side') || s.includes('range') || s.includes('chop')) return 'SIDEWAYS_RANGE';
  return 'TRANSITION_UNCLEAR';
}

export function normalizeAndScoreTradingReport(params: {
  vision: VisionRawChartReport;
  candles?: OhlcvCandle[];
  mtf?: MtfFeedInput;
  riskOptions?: RiskExpiryOptions;
  providerMetadata?: ProviderAnalysisMetadata;
  extraConflictReport?: string | null;
  preferredAsset?: string;
  preferredTimeframe?: string;
  preferredCandleState?: CandleFormationState;
}): TradingChartAnalysis {
  const v = params.vision;
  const hasNumerical = Boolean(params.candles && params.candles.length >= 25);

  if (hasNumerical && params.candles) {
    // Check for screenshot vs OHLCV data conflicts before merging
    const visualAssetClean = (v.asset || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const visualBullish = /bull|call/i.test(v.suggestedBias || '');
    const visualBearish = /bear|put/i.test(v.suggestedBias || '');
    const quickTrend = analyzeTrendEngine(params.candles);
    const conflictParts: string[] = [];

    if (params.extraConflictReport) {
      conflictParts.push(params.extraConflictReport);
    }
    if (
      /otc/i.test(v.asset || '') &&
      v.marketType !== 'OTC'
    ) {
      conflictParts.push('Visual chart indicates OTC feed — OTC prices may differ from spot FX feeds.');
    }
    if (visualBullish && quickTrend.direction === 'BEARISH') {
      conflictParts.push('Visual chart appeared bullish while numerical OHLCV EMA 7/21 is BEARISH.');
    } else if (visualBearish && quickTrend.direction === 'BULLISH') {
      conflictParts.push('Visual chart appeared bearish while numerical OHLCV EMA 7/21 is BULLISH.');
    }
    const feedConflictReport = conflictParts.length > 0 ? conflictParts.join(' ') : null;

    const numReport = buildOhlcvTradingAnalysis({
      asset:
        params.preferredAsset ||
        (v.asset && !/unknown|unclear/i.test(v.asset) ? v.asset : 'OHLCV + Screen Chart'),
      marketType: v.marketType && v.marketType !== 'Unknown' ? v.marketType : undefined,
      brokerOrProvider:
        params.providerMetadata?.brokerDataSourceLabel ||
        v.brokerOrProvider ||
        'Screen + Numerical OHLCV',
      timeframe:
        params.preferredTimeframe ||
        (v.timeframe && !/unknown|unclear/i.test(v.timeframe) ? v.timeframe : 'Unspecified'),
      candles: params.candles,
      candleState: params.preferredCandleState || v.candleState || 'UNKNOWN',
      mtf: params.mtf,
      riskOptions: params.riskOptions,
      feedConflictReport,
      providerMetadata: params.providerMetadata,
    });

    const visualFeatureNotes: FeatureConfluenceItem[] = Array.isArray(v.featureBreakdown)
      ? v.featureBreakdown.slice(0, 4).map((f) => ({
          featureName: `${f.featureName} (Visual Cross-Check)`,
          category: f.category || 'PRICE_ACTION',
          direction: f.direction || 'NEUTRAL',
          weight: 0,
          score: 0,
          evidence: f.evidence,
          evidenceSource: 'VISUAL',
        }))
      : [];

    if (visualAssetClean && /OTC/.test(visualAssetClean)) {
      numReport.marketType = 'OTC';
    }

    return {
      ...numReport,
      dataSource: 'HYBRID',
      chartDetected: v.chartDetected,
      chartDetectionNotes: `${v.chartDetectionNotes} Numerical OHLCV calculations strictly prioritized over visual approximations.`,
      chartType: v.chartType || 'Candlestick Chart',
      zoomAndVisibility: v.zoomAndVisibility || numReport.zoomAndVisibility,
      visibleIndicators: Array.from(
        new Set([...(v.visibleIndicators || []), ...numReport.visibleIndicators])
      ),
      featureBreakdown: [...numReport.featureBreakdown, ...visualFeatureNotes],
      summary: `${numReport.summary} Visual context: ${v.chartDetectionNotes}`,
    };
  }

  // SOURCE A: SCREEN VISION ONLY
  const features: FeatureConfluenceItem[] = Array.isArray(v.featureBreakdown)
    ? v.featureBreakdown.slice(0, 8).map((f) => {
        const w = Math.max(5, Math.min(25, Number(f.weight) || 15));
        const s = Math.max(0, Math.min(w, Number(f.score) || 0));
        return {
          featureName: String(f.featureName || 'Visual Feature'),
          category: f.category || 'PRICE_ACTION',
          direction: f.direction === 'BULLISH' || f.direction === 'BEARISH' ? f.direction : 'NEUTRAL',
          weight: w,
          score: s,
          evidence: String(f.evidence || 'Observed visually on chart.'),
          evidenceSource: 'VISUAL' as const,
        };
      })
    : [];

  const totalWeight = features.reduce((sum, f) => sum + f.weight, 0) || 100;
  const rawBull = features.filter((f) => f.direction === 'BULLISH').reduce((sum, f) => sum + f.score, 0);
  const rawBear = features.filter((f) => f.direction === 'BEARISH').reduce((sum, f) => sum + f.score, 0);

  const bullishScore = Math.min(100, Math.round((rawBull / totalWeight) * 100));
  const bearishScore = Math.min(100, Math.round((rawBear / totalWeight) * 100));
  const spread = Math.abs(bullishScore - bearishScore);

  const missingAssetOrTf =
    !v.chartDetected ||
    v.isBlurryOrObstructed ||
    /unknown|unclear|unreadable/i.test(v.timeframe || '');

  const conflicting = Array.isArray(v.conflictingEvidence)
    ? v.conflictingEvidence.filter((x) => typeof x === 'string' && x.trim().length > 0)
    : [];

  const hardNoSignalFilters: string[] = [];
  if (!v.chartDetected) {
    hardNoSignalFilters.push('Shared image does not clearly contain a readable trading chart.');
  }
  if (v.isBlurryOrObstructed) {
    hardNoSignalFilters.push('Chart region is blurry, cropped, or obstructed.');
  }
  if (/unknown|unclear|unreadable/i.test(v.timeframe || '')) {
    hardNoSignalFilters.push('Timeframe could not be reliably read from the screenshot.');
  }
  if (v.candleState === 'FORMING') {
    hardNoSignalFilters.push('Active candle appears still FORMING — confirmation may invalidate before close.');
  }
  if (/sideways|choppy|range|compression/i.test(v.marketCondition || '')) {
    hardNoSignalFilters.push('Market condition appears sideways / range / compressed.');
  }

  for (const h of hardNoSignalFilters) {
    if (!conflicting.some((c) => c.toLowerCase() === h.toLowerCase())) {
      conflicting.unshift(h);
    }
  }

  const dominantDir: 'BULLISH' | 'BEARISH' = bullishScore >= bearishScore ? 'BULLISH' : 'BEARISH';
  const catSum = (cat: FeatureConfluenceItem['category'], maxCap: number) =>
    Math.min(
      maxCap,
      features
        .filter((f) => f.category === cat && f.direction === dominantDir)
        .reduce((s, f) => s + f.score, 0)
    );

  const scoreBreakdown: TradingScoreBreakdown = {
    trendAlignment: catSum('TREND', 20),
    keyZoneQuality: catSum('KEY_ZONE', 20),
    priceActionConfirmation: catSum('PRICE_ACTION', 20),
    momentum: catSum('MOMENTUM', 15),
    marketStructure: catSum('MARKET_STRUCTURE', 15),
    riskAndContext: catSum('RISK_CONTEXT', 10),
    total: Math.max(bullishScore, bearishScore),
    setupQualityBand: 'Weak (No Signal)',
  };

  let decision: TradingSignalDecision = 'NO SIGNAL';
  let setupStrength = 0;

  if (!v.chartDetected || v.isBlurryOrObstructed || v.suggestedBias === 'INSUFFICIENT DATA') {
    decision = 'INSUFFICIENT DATA';
    setupStrength = 0;
  } else if (missingAssetOrTf || v.suggestedBias === 'NO SIGNAL' || spread < 22) {
    decision = 'NO SIGNAL';
    setupStrength = Math.min(54, Math.max(0, spread));
  } else if (v.candleState === 'FORMING' || v.suggestedBias === 'WAIT') {
    decision = 'WAIT';
    setupStrength = Math.min(69, Math.max(60, Math.round(Math.max(bullishScore, bearishScore) * 0.85)));
  } else if (
    (v.suggestedBias === 'CONFIRMED BULLISH SETUP' || v.suggestedBias === 'CALL BIAS') &&
    bullishScore >= 52 &&
    bullishScore > bearishScore
  ) {
    const cleanStrong = bullishScore >= 72 && spread >= 28 && hardNoSignalFilters.length === 0;
    decision =
      v.suggestedBias === 'CONFIRMED BULLISH SETUP' && cleanStrong
        ? 'CONFIRMED BULLISH SETUP'
        : 'CALL BIAS';
    setupStrength = Math.max(45, Math.min(92, Math.round(bullishScore - bearishScore * 0.3)));
  } else if (
    (v.suggestedBias === 'CONFIRMED BEARISH SETUP' || v.suggestedBias === 'PUT BIAS') &&
    bearishScore >= 52 &&
    bearishScore > bullishScore
  ) {
    const cleanStrong = bearishScore >= 72 && spread >= 28 && hardNoSignalFilters.length === 0;
    decision =
      v.suggestedBias === 'CONFIRMED BEARISH SETUP' && cleanStrong
        ? 'CONFIRMED BEARISH SETUP'
        : 'PUT BIAS';
    setupStrength = Math.max(45, Math.min(92, Math.round(bearishScore - bullishScore * 0.3)));
  } else {
    decision = 'NO SIGNAL';
    setupStrength = Math.min(48, spread);
  }

  scoreBreakdown.total = setupStrength;
  scoreBreakdown.setupQualityBand = getSetupQualityBand(setupStrength);

  const lowerStrat = (v.strategyDetected || '').toLowerCase();
  const strategyId: TradingStrategyId = lowerStrat.includes('continuation')
    ? 'STRATEGY_A_TREND_CONTINUATION'
    : lowerStrat.includes('breakout')
      ? 'STRATEGY_B_BREAKOUT_RETEST'
      : lowerStrat.includes('sweep') || lowerStrat.includes('reversal')
        ? 'STRATEGY_C_LIQUIDITY_SWEEP_REVERSAL'
        : 'NONE';

  const marketRegime = mapVisualRegime(v.marketCondition);
  const marketType = inferMarketType(v.asset, v.marketType);
  const riskOptions = params.riskOptions;
  const payoutPct =
    typeof riskOptions?.payoutPct === 'number' && riskOptions.payoutPct > 0
      ? riskOptions.payoutPct
      : null;

  const visualChecklist: TradingValidationChecklistItem[] = [
    {
      id: '1_chart_detected',
      label: '1. Chart detected & unobstructed',
      passed: Boolean(v.chartDetected) && !v.isBlurryOrObstructed,
      note: v.chartDetectionNotes || 'Visual frame checked',
    },
    {
      id: '2_asset_tf',
      label: '2. Asset & timeframe clearly visible',
      passed: !missingAssetOrTf,
      note: `${v.asset || 'Unknown'} · ${v.timeframe || 'Unknown'}`,
    },
    {
      id: '3_candle_state',
      label: '3. Signal candle CLOSED',
      passed: v.candleState === 'CLOSED',
      note: v.candleState || 'UNKNOWN',
    },
    {
      id: '4_strategy_match',
      label: '4. Strategy A / B / C visual alignment',
      passed: strategyId !== 'NONE',
      note: v.strategyDetected || 'None',
    },
    {
      id: '5_single_tf_note',
      label: '5. Higher-timeframe limitation acknowledged',
      passed: true,
      note: 'Single-timeframe visual frame only',
    },
  ];

  const limitations = Array.isArray(v.analysisLimitations) && v.analysisLimitations.length > 0
    ? v.analysisLimitations
    : [
        'Screen Vision analysis only — exact OHLC ticks and hidden indicator buffers are approximated from pixels.',
        'Single-timeframe view only (no multi-timeframe feed supplied).',
      ];

  return {
    asset: v.asset || 'Unknown',
    marketType,
    brokerOrProvider: v.brokerOrProvider || 'Visual Screen Chart',
    timeframe: v.timeframe || 'Unknown',
    dataSource: 'SCREEN_VISION',
    dataTimestamp: v.dataTimestamp || new Date().toISOString(),
    dataCompleteness: v.zoomAndVisibility || 'Visual chart region captured',
    priceFeedConsistency:
      marketType === 'OTC'
        ? 'OTC visual feed (not interchangeable with spot market)'
        : 'Visual screenshot feed only (no numerical OHLC cross-check)',
    feedConflictReport: null,
    marketCondition: formatMarketRegimeLabel(marketRegime),
    marketRegime,
    trend: v.trend || 'Unclear',
    marketStructure: v.marketStructure || 'Unclear',
    ema7Label: v.ema7Reading || 'Not explicitly readable on screen',
    ema21Label: v.ema21Reading || 'Not explicitly readable on screen',
    rsiSummary: v.rsiReading || 'Not visibly plotted / unreadable',
    atrVolatility: v.atrReading || 'Estimated visually (ATR uncalculated without OHLCV)',
    support: v.support || 'Not clearly defined',
    resistance: v.resistance || 'Not clearly defined',
    liquidity: v.liquidity || 'No confirmed liquidity pool/sweep clearly visible.',
    momentum: v.momentum || 'Insufficient visual momentum data',
    candleAnalysis: v.candleAnalysis || 'Insufficient visual candle clarity',
    strategyDetected: v.strategyDetected || 'None',
    strategyId,
    bullishScore,
    bearishScore,
    setupStrength,
    scoreBreakdown,
    dataQuality: v.dataQuality || 'Visual screenshot estimation (prices/values approximate)',
    decision,
    confirmation: v.confirmation || (Array.isArray(v.evidence) && v.evidence[0]) || 'Pending visual confirmation',
    evidence: Array.isArray(v.evidence) ? v.evidence.slice(0, 8) : [],
    conflictingEvidence: Array.from(new Set(conflicting)).slice(0, 8),
    hardNoSignalFilters,
    validationChecklist: visualChecklist,
    invalidationConditions: v.invalidationConditions || 'Not clearly defined',
    analysisLimitations: limitations,
    multiTimeframe: {
      isSingleTimeframe: true,
      summary: 'Single-timeframe analysis only (no higher-timeframe feed supplied).',
      alignmentStatus: 'SINGLE_TIMEFRAME',
    },
    riskAndExpiry: {
      contractStyle: riskOptions?.contractStyle || 'CONVENTIONAL',
      stopInvalidation: v.invalidationConditions || 'Place stop beyond nearest swing structure.',
      rewardToRiskNote: 'Verify distance to opposing support/resistance zone visually before entering.',
      expiryGuidance:
        riskOptions?.contractStyle === 'BINARY'
          ? 'Short-duration expiry cannot be validated from a single screenshot; wait for candle close confirmation.'
          : 'Conventional sizing against structural invalidation.',
      payoutPct,
      breakEvenWinRatePct:
        payoutPct !== null ? Number(((100 / (100 + payoutPct)) * 100).toFixed(2)) : null,
      riskWarnings: [
        'Never use martingale or revenge sizing.',
        'Visual screenshot estimates are approximate — supply numerical OHLCV for exact EMA/RSI/ATR calculations.',
      ],
    },
    tradePlan: buildVisualTradePlan({
      decision,
      setupStrength,
      timeframe: v.timeframe || 'Unspecified',
      invalidation: v.invalidationConditions || 'Place stop beyond nearest swing structure.',
      evidence: Array.isArray(v.evidence) ? v.evidence : [],
    }),
    summary:
      v.summary ||
      `${decision} on ${v.asset || 'chart'} (${v.timeframe || 'unknown timeframe'}). Confluence ${setupStrength}/100 (${scoreBreakdown.setupQualityBand} — NOT win probability).`,
    spokenSummary:
      v.spokenSummary ||
      (decision === 'NO SIGNAL' || decision === 'INSUFFICIENT DATA'
        ? `On ${v.asset || 'this screen'}, there is ${decision} because ${conflicting[0] || 'visual conditions are unclear or unconfirmed'}.`
        : `${v.asset || 'The chart'} on ${v.timeframe || 'this timeframe'} is in ${formatMarketRegimeLabel(marketRegime)}, showing ${decision} via ${v.strategyDetected || 'price action'}. Confluence is ${setupStrength} out of 100.`),
    chartDetected: Boolean(v.chartDetected),
    chartDetectionNotes: v.chartDetectionNotes || '',
    chartType: v.chartType || 'Unknown',
    candleState: v.candleState || 'UNKNOWN',
    zoomAndVisibility: v.zoomAndVisibility || 'Unknown',
    visibleIndicators: Array.isArray(v.visibleIndicators) ? v.visibleIndicators.slice(0, 12) : [],
    isBlurryOrObstructed: Boolean(v.isBlurryOrObstructed),
    featureBreakdown: features,
    numericalMetrics: null,
    strategyVersion: STRATEGY_VERSION,
    analyzedAt: new Date().toISOString(),
  };
}

function resolveSuggestedExpiry(timeframe: string, isBinary: boolean): string {
  const tf = (timeframe || '').toLowerCase();
  if (!isBinary) {
    if (tf.includes('1m') || tf.includes('5m')) return 'Intraday scalp (manage with SL/TP)';
    if (tf.includes('15m') || tf.includes('30m')) return 'Short swing (2–6 hours)';
    return 'Swing / position (manage at S/R zones)';
  }
  if (/^1\s*m|1min/.test(tf)) return '2–3 minutes (2–3 candles after close)';
  if (/^5\s*m|5min/.test(tf)) return '10–15 minutes (2–3 candles after close)';
  if (/^15\s*m|15min/.test(tf)) return '30–45 minutes (2–3 candles after close)';
  return '2–3 candle closes from confirmed entry (never mid-bar spike)';
}

export function buildActionableTradePlan(params: {
  decision: TradingSignalDecision;
  setupStrength: number;
  timeframe: string;
  lastClose: number;
  engines: FullEngineAnalysis;
  matchedStrategy: StrategyCandidateResult | null;
  riskOptions?: RiskExpiryOptions;
}): TradingActionPlan {
  const session = getTradingSessionInfo(new Date());
  const isBull =
    params.decision === 'CONFIRMED BULLISH SETUP' || params.decision === 'CALL BIAS';
  const isBear =
    params.decision === 'CONFIRMED BEARISH SETUP' || params.decision === 'PUT BIAS';
  const isConfirmed =
    params.decision === 'CONFIRMED BULLISH SETUP' || params.decision === 'CONFIRMED BEARISH SETUP';

  const atr =
    params.engines.momentum.atr14 ||
    Math.max(params.lastClose * 0.001, 1e-6);
  const entryLow = params.lastClose - atr * 0.15;
  const entryHigh = params.lastClose + atr * 0.15;
  const isBinary = params.riskOptions?.contractStyle === 'BINARY';

  const rationale: string[] = [];
  if (params.matchedStrategy) {
    rationale.push(`${params.matchedStrategy.strategyName}: ${params.matchedStrategy.summary}`);
  }
  if (params.engines.advanced.summary) {
    rationale.push(params.engines.advanced.summary);
  }
  if (params.engines.trend.summary) {
    rationale.push(params.engines.trend.summary);
  }

  if (!isBull && !isBear) {
    return {
      action: 'WAIT / NO TRADE',
      binaryAction: 'WAIT',
      spotAction: 'NO TRADE',
      confidenceTier: params.decision === 'WAIT' ? 'DEVELOPING' : 'NO EDGE',
      entryZone: 'Stand aside — wait for confirmed closed candle',
      stopLoss: 'N/A',
      takeProfit1: 'N/A',
      takeProfit2: 'N/A',
      riskRewardRatio: '—',
      suggestedExpiry: 'Wait until setup passes A–F rules',
      sessionLabel: `${session.label} (${session.dhakaTime12h})`,
      sessionVolatility: session.volatility,
      bestPairsNote: session.bestPairs,
      rationale: rationale.slice(0, 3),
      caution:
        'Capital preservation comes first. Do not force a CALL/PUT or BUY/SELL trade without multi-indicator confluence.',
    };
  }

  const slDist = atr * 1.4;
  const stopLossVal = isBull
    ? Math.min(
        params.engines.supportResistance.nearestSupport
          ? params.engines.supportResistance.nearestSupport - atr * 0.25
          : params.lastClose - slDist,
        params.lastClose - atr * 0.9
      )
    : Math.max(
        params.engines.supportResistance.nearestResistance
          ? params.engines.supportResistance.nearestResistance + atr * 0.25
          : params.lastClose + slDist,
        params.lastClose + atr * 0.9
      );

  const actualRisk = Math.max(Math.abs(params.lastClose - stopLossVal), atr * 0.5);
  const tp1Val = isBull ? params.lastClose + actualRisk * 1.5 : params.lastClose - actualRisk * 1.5;
  const tp2Val = isBull ? params.lastClose + actualRisk * 2.5 : params.lastClose - actualRisk * 2.5;

  return {
    action: isBull ? 'UP / CALL / BUY' : 'DOWN / PUT / SELL',
    binaryAction: isBull ? 'CALL (UP)' : 'PUT (DOWN)',
    spotAction: isBull ? 'BUY (LONG)' : 'SELL (SHORT)',
    confidenceTier: isConfirmed && params.setupStrength >= 75 ? 'HIGH CONFLUENCE' : 'MODERATE CONFLUENCE',
    entryZone: `${formatPrice(entryLow)} – ${formatPrice(entryHigh)} (close confirmation)`,
    stopLoss: formatPrice(stopLossVal),
    takeProfit1: formatPrice(tp1Val),
    takeProfit2: formatPrice(tp2Val),
    riskRewardRatio: '1:1.5 (TP1) / 1:2.5 (TP2)',
    suggestedExpiry: resolveSuggestedExpiry(params.timeframe, isBinary),
    sessionLabel: `${session.label} (${session.dhakaTime12h})`,
    sessionVolatility: session.volatility,
    bestPairsNote: session.bestPairs,
    rationale: rationale.slice(0, 3),
    caution:
      'Analytical confluence only — NOT a guaranteed win. Risk max 1% per trade and never use martingale.',
  };
}

function buildVisualTradePlan(params: {
  decision: TradingSignalDecision;
  setupStrength: number;
  timeframe: string;
  invalidation: string;
  evidence: string[];
}): TradingActionPlan {
  const session = getTradingSessionInfo(new Date());
  const isBull =
    params.decision === 'CONFIRMED BULLISH SETUP' || params.decision === 'CALL BIAS';
  const isBear =
    params.decision === 'CONFIRMED BEARISH SETUP' || params.decision === 'PUT BIAS';
  return {
    action: isBull ? 'UP / CALL / BUY' : isBear ? 'DOWN / PUT / SELL' : 'WAIT / NO TRADE',
    binaryAction: isBull ? 'CALL (UP)' : isBear ? 'PUT (DOWN)' : 'WAIT',
    spotAction: isBull ? 'BUY (LONG)' : isBear ? 'SELL (SHORT)' : 'NO TRADE',
    confidenceTier: !isBull && !isBear
      ? params.decision === 'WAIT'
        ? 'DEVELOPING'
        : 'NO EDGE'
      : params.setupStrength >= 75
        ? 'HIGH CONFLUENCE'
        : 'MODERATE CONFLUENCE',
    entryZone: isBull || isBear ? 'Verify live candle close on broker chart before entry' : 'Stand aside',
    stopLoss: params.invalidation,
    takeProfit1: isBull || isBear ? 'Next visible S/R reaction zone (~1.5R)' : 'N/A',
    takeProfit2: isBull || isBear ? 'Major swing liquidity target (~2.5R)' : 'N/A',
    riskRewardRatio: isBull || isBear ? 'Verify visually (>= 1:1.5)' : '—',
    suggestedExpiry: isBull || isBear ? resolveSuggestedExpiry(params.timeframe, true) : 'Wait',
    sessionLabel: `${session.label} (${session.dhakaTime12h})`,
    sessionVolatility: session.volatility,
    bestPairsNote: session.bestPairs,
    rationale: params.evidence.slice(0, 3),
    caution:
      'Visual screenshot estimation only — supply numerical OHLCV or live market feed for exact SL/TP prices.',
  };
}

