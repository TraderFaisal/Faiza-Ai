import type {
  OhlcvCandle,
  TradingMarketRegime,
  TradingNumericalMetrics,
} from '../../types/faiza.ts';
import {
  calculateADX,
  calculateATR,
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateStochastic,
  formatPrice,
  inspectOhlcvDataQuality,
} from './indicators.ts';

export interface TrendEngineResult {
  direction: 'BULLISH' | 'BEARISH' | 'SIDEWAYS';
  strength: number; // 0..100
  isSideways: boolean;
  isWhipsaw: boolean;
  isExtended: boolean;
  recentCrossoverOnly: boolean;
  crossesInWindow: number;
  ema7: number | null;
  ema21: number | null;
  ema7SlopePct: number | null;
  ema21SlopePct: number | null;
  emaSeparationPct: number | null;
  priceVsEma7: 'ABOVE' | 'BELOW' | 'AT';
  priceVsEma21: 'ABOVE' | 'BELOW' | 'AT';
  regime: TradingMarketRegime;
  summary: string;
}

export interface CandlePatternSignal {
  name: string;
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  barOffset: number;
  detail: string;
}

export interface PriceActionEngineResult {
  patterns: CandlePatternSignal[];
  latestBodyRatio: number;
  latestUpperWickRatio: number;
  latestLowerWickRatio: number;
  wickToBodyRatio: number;
  relativeSizeVsAvg: number;
  closingLocation: 'UPPER' | 'MIDDLE' | 'LOWER';
  expansionState: 'EXPANDING' | 'COMPRESSING' | 'NORMAL';
  latestBullish: boolean;
  isMomentumCandle: boolean;
  isRejectionCandle: boolean;
  rejectionBias: 'BULLISH' | 'BEARISH' | 'NONE';
  last20Summary: string;
  summary: string;
}

export interface SupportResistanceZone {
  level: number;
  zoneLow: number;
  zoneHigh: number;
  widthPct: number;
  distancePct: number;
  recencyBars: number;
  touches: number;
  roleReversal: boolean;
  broken: boolean;
  type: 'SUPPORT' | 'RESISTANCE';
}

export interface SupportResistanceEngineResult {
  swingHighs: number[];
  swingLows: number[];
  swingHighIndices: number[];
  swingLowIndices: number[];
  supportZones: SupportResistanceZone[];
  resistanceZones: SupportResistanceZone[];
  nearestSupport: number | null;
  nearestResistance: number | null;
  nearSupport: boolean;
  nearResistance: boolean;
  stuckMidRange: boolean;
  roomToTargetAtr: number | null;
  breakoutDirection: 'BULLISH_BREAKOUT' | 'BEARISH_BREAKOUT' | 'NONE';
  breakoutLevel: number | null;
  retestStatus: 'BULLISH_RETEST_HOLD' | 'BEARISH_RETEST_HOLD' | 'FAILED_BREAKOUT' | 'NONE';
  supportLabel: string;
  resistanceLabel: string;
}

export interface LiquidityPool {
  kind: 'EQUAL_HIGHS' | 'EQUAL_LOWS' | 'SWING_HIGH' | 'SWING_LOW' | 'RANGE_HIGH' | 'RANGE_LOW';
  level: number;
  touches: number;
  barIndex: number;
}

export interface LiquidityEngineResult {
  equalHighs: LiquidityPool[];
  equalLows: LiquidityPool[];
  rangeHigh: number | null;
  rangeLow: number | null;
  sweepDetected: 'BULLISH_SWEEP' | 'BEARISH_SWEEP' | 'NONE';
  sweptLevel: number | null;
  sweepChecks: {
    meaningfulLiquidityLevel: boolean;
    tradedBeyondLevel: boolean;
    returnedBackInside: boolean;
    rejectionVisible: boolean;
    structureShiftConfirmed: boolean;
    confirmationCandlePresent: boolean;
  };
  summary: string;
}

export interface MomentumEngineResult {
  rsi14: number | null;
  rsiDirection: 'RISING' | 'FALLING' | 'FLAT' | 'UNAVAILABLE';
  rsiVs50: 'ABOVE' | 'BELOW' | 'NEUTRAL';
  divergence: 'BULLISH_DIVERGENCE' | 'BEARISH_DIVERGENCE' | 'NONE';
  atr14: number | null;
  volatilityPct: number | null;
  volatilityRegime: 'LOW' | 'NORMAL' | 'HIGH' | 'SUDDEN_EXPANSION';
  candleAcceleration: 'ACCELERATING_UP' | 'ACCELERATING_DOWN' | 'DECELERATING' | 'FLAT';
  hasMeaningfulVolume: boolean;
  volumeTrend: 'EXPANDING' | 'CONTRACTING' | 'NEUTRAL' | 'UNAVAILABLE';
  momentumDirection: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  overbought: boolean;
  oversold: boolean;
  summary: string;
}

export interface MarketStructureEngineResult {
  pattern: 'HH_HL' | 'LH_LL' | 'RANGE' | 'TRANSITION' | 'UNCLEAR';
  breakType: 'BOS' | 'CHOCH' | 'FAILED_BREAKOUT' | 'NONE';
  structureBreak: 'BULLISH_BOS' | 'BEARISH_BOS' | 'NONE';
  reversalShiftDetected: 'BULLISH_CHOCH' | 'BEARISH_CHOCH' | 'NONE';
  wickOnlyBreakWarning: boolean;
  summary: string;
}

export interface AdvancedIndicatorsResult {
  ema50: number | null;
  macdLine: number | null;
  macdSignal: number | null;
  macdHistogram: number | null;
  prevMacdHistogram: number | null;
  macdCross: 'BULLISH_CROSS' | 'BEARISH_CROSS' | 'NONE';
  bollingerUpper: number | null;
  bollingerMiddle: number | null;
  bollingerLower: number | null;
  bollingerBandwidthPct: number | null;
  bollingerPercentB: number | null;
  bollingerSqueeze: boolean;
  stochasticK: number | null;
  stochasticD: number | null;
  prevStochasticK: number | null;
  prevStochasticD: number | null;
  stochCross: 'BULLISH_CROSS' | 'BEARISH_CROSS' | 'NONE';
  adx14: number | null;
  summary: string;
}

export interface FullEngineAnalysis {
  trend: TrendEngineResult;
  priceAction: PriceActionEngineResult;
  supportResistance: SupportResistanceEngineResult;
  liquidity: LiquidityEngineResult;
  momentum: MomentumEngineResult;
  marketStructure: MarketStructureEngineResult;
  advanced: AdvancedIndicatorsResult;
  metrics: TradingNumericalMetrics;
}

export function analyzeTrendEngine(candles: OhlcvCandle[]): TrendEngineResult {
  const closes = candles.map((c) => c.close);
  const ema7Series = calculateEMA(closes, 7);
  const ema21Series = calculateEMA(closes, 21);
  const n = candles.length - 1;
  const lastClose = closes[n];
  const ema7 = ema7Series[n];
  const ema21 = ema21Series[n];
  const prevEma7 = n >= 3 ? ema7Series[n - 3] : null;
  const prevEma21 = n >= 3 ? ema21Series[n - 3] : null;
  const prev1Ema7 = n >= 1 ? ema7Series[n - 1] : null;
  const prev1Ema21 = n >= 1 ? ema21Series[n - 1] : null;

  if (ema7 === null || ema21 === null) {
    return {
      direction: 'SIDEWAYS',
      strength: 0,
      isSideways: true,
      isWhipsaw: false,
      isExtended: false,
      recentCrossoverOnly: false,
      crossesInWindow: 0,
      ema7,
      ema21,
      ema7SlopePct: null,
      ema21SlopePct: null,
      emaSeparationPct: null,
      priceVsEma7: 'AT',
      priceVsEma21: 'AT',
      regime: 'TRANSITION_UNCLEAR',
      summary: 'Insufficient bars for EMA 7 and EMA 21 calculation (need >= 21 closed candles).',
    };
  }

  const ema7SlopePct = prevEma7 ? ((ema7 - prevEma7) / prevEma7) * 100 : 0;
  const ema21SlopePct = prevEma21 ? ((ema21 - prevEma21) / prevEma21) * 100 : 0;
  const emaSeparationPct = ((ema7 - ema21) / ema21) * 100;
  const absSep = Math.abs(emaSeparationPct);

  const atrSeries = calculateATR(candles, 14);
  const atr = atrSeries[n] || Math.max(candles[n].high - candles[n].low, lastClose * 0.0005);
  const distFromEma21InAtr = Math.abs(lastClose - ema21) / Math.max(atr, 1e-9);
  const distFromEma7InAtr = Math.abs(lastClose - ema7) / Math.max(atr, 1e-9);

  const priceVsEma7 =
    lastClose > ema7 + atr * 0.05 ? 'ABOVE' : lastClose < ema7 - atr * 0.05 ? 'BELOW' : 'AT';
  const priceVsEma21 =
    lastClose > ema21 + atr * 0.05 ? 'ABOVE' : lastClose < ema21 - atr * 0.05 ? 'BELOW' : 'AT';

  let crossesInWindow = 0;
  for (let i = Math.max(22, n - 15); i <= n; i++) {
    const a1 = ema7Series[i - 1];
    const b1 = ema21Series[i - 1];
    const a2 = ema7Series[i];
    const b2 = ema21Series[i];
    if (a1 !== null && b1 !== null && a2 !== null && b2 !== null) {
      if ((a1 - b1) * (a2 - b2) < 0) crossesInWindow++;
    }
  }

  const crossedJustNow =
    prev1Ema7 !== null &&
    prev1Ema21 !== null &&
    (prev1Ema7 - prev1Ema21) * (ema7 - ema21) <= 0;

  const isWhipsaw = crossesInWindow >= 3;
  const isSideways =
    crossesInWindow >= 2 ||
    (absSep < 0.032 && Math.abs(ema21SlopePct) < 0.02) ||
    (Math.abs(ema7SlopePct) < 0.015 && Math.abs(ema21SlopePct) < 0.015);

  const isExtended = distFromEma21InAtr > 2.35 && distFromEma7InAtr > 1.25;

  let direction: 'BULLISH' | 'BEARISH' | 'SIDEWAYS' = 'SIDEWAYS';
  if (!isSideways) {
    if (ema7 > ema21 && ema7SlopePct > 0 && lastClose >= ema21) {
      direction = 'BULLISH';
    } else if (ema7 < ema21 && ema7SlopePct < 0 && lastClose <= ema21) {
      direction = 'BEARISH';
    }
  }

  // Flag if crossover just happened without EMA 21 directional slope confirmation
  const recentCrossoverOnly =
    crossedJustNow &&
    ((ema7 > ema21 && ema21SlopePct <= 0) || (ema7 < ema21 && ema21SlopePct >= 0));

  const strength = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (isSideways ? 18 : 42) +
          Math.min(30, absSep * 180) +
          Math.min(20, Math.abs(ema21SlopePct) * 260) -
          crossesInWindow * 14
      )
    )
  );

  const summary = isSideways
    ? `Sideways / choppy EMAs (${crossesInWindow} crossovers in 16 bars). EMA 7 (${formatPrice(ema7)}) & EMA 21 (${formatPrice(ema21)}) have narrow separation (${emaSeparationPct.toFixed(3)}%).`
    : `${direction} trend: EMA 7 (${formatPrice(ema7)}, slope ${ema7SlopePct >= 0 ? '+' : ''}${ema7SlopePct.toFixed(3)}%) is ${ema7 > ema21 ? 'above' : 'below'} EMA 21 (${formatPrice(ema21)}, slope ${ema21SlopePct >= 0 ? '+' : ''}${ema21SlopePct.toFixed(3)}%), sep ${emaSeparationPct >= 0 ? '+' : ''}${emaSeparationPct.toFixed(3)}%. Price is ${priceVsEma7.toLowerCase()} EMA 7 and ${priceVsEma21.toLowerCase()} EMA 21.${isExtended ? ' Warning: extended >2.35 ATR from EMA 21.' : ''}${recentCrossoverOnly ? ' Note: EMA crossover occurred without EMA 21 slope confirmation.' : ''}`;

  return {
    direction,
    strength,
    isSideways,
    isWhipsaw,
    isExtended,
    recentCrossoverOnly,
    crossesInWindow,
    ema7,
    ema21,
    ema7SlopePct,
    ema21SlopePct,
    emaSeparationPct,
    priceVsEma7,
    priceVsEma21,
    regime: 'TRANSITION_UNCLEAR',
    summary,
  };
}

export function analyzePriceActionEngine(candles: OhlcvCandle[]): PriceActionEngineResult {
  const n = candles.length - 1;
  const curr = candles[n];
  const prev = n >= 1 ? candles[n - 1] : null;
  const prev2 = n >= 2 ? candles[n - 2] : null;

  const recent20 = candles.slice(Math.max(0, candles.length - 20));
  const avgRange =
    recent20.reduce((acc, c) => acc + Math.max(0, c.high - c.low), 0) /
    Math.max(1, recent20.length);

  const range = Math.max(curr.high - curr.low, 1e-12);
  const body = Math.abs(curr.close - curr.open);
  const upperWick = curr.high - Math.max(curr.open, curr.close);
  const lowerWick = Math.min(curr.open, curr.close) - curr.low;
  const latestBodyRatio = body / range;
  const latestUpperWickRatio = upperWick / range;
  const latestLowerWickRatio = lowerWick / range;
  const wickToBodyRatio = (upperWick + lowerWick) / Math.max(body, range * 0.05);
  const relativeSizeVsAvg = range / Math.max(avgRange, 1e-12);
  const latestBullish = curr.close > curr.open;

  const closePosInRange = (curr.close - curr.low) / range;
  const closingLocation: PriceActionEngineResult['closingLocation'] =
    closePosInRange >= 0.67 ? 'UPPER' : closePosInRange <= 0.33 ? 'LOWER' : 'MIDDLE';

  const expansionState: PriceActionEngineResult['expansionState'] =
    relativeSizeVsAvg >= 1.45 ? 'EXPANDING' : relativeSizeVsAvg <= 0.62 ? 'COMPRESSING' : 'NORMAL';

  const patterns: CandlePatternSignal[] = [];

  if (latestBodyRatio <= 0.14) {
    patterns.push({
      name: 'Doji',
      bias: 'NEUTRAL',
      barOffset: 0,
      detail: `Body is ${(latestBodyRatio * 100).toFixed(0)}% of candle range — indecision between buyers and sellers.`,
    });
  }

  if (
    latestLowerWickRatio >= 0.55 &&
    latestBodyRatio <= 0.35 &&
    upperWick <= range * 0.18 &&
    closePosInRange >= 0.62
  ) {
    patterns.push({
      name: 'Hammer / Bullish Pin Bar',
      bias: 'BULLISH',
      barOffset: 0,
      detail: `Lower wick is ${(latestLowerWickRatio * 100).toFixed(0)}% of range with upper-third close — downward rejection.`,
    });
  } else if (
    latestUpperWickRatio >= 0.55 &&
    latestBodyRatio <= 0.35 &&
    lowerWick <= range * 0.18 &&
    closePosInRange <= 0.38
  ) {
    patterns.push({
      name: 'Shooting Star / Bearish Pin Bar',
      bias: 'BEARISH',
      barOffset: 0,
      detail: `Upper wick is ${(latestUpperWickRatio * 100).toFixed(0)}% of range with lower-third close — upward rejection.`,
    });
  } else if (latestLowerWickRatio >= 0.52 && latestBodyRatio <= 0.38) {
    patterns.push({
      name: 'Bullish Rejection Candle',
      bias: 'BULLISH',
      barOffset: 0,
      detail: `Long lower wick (${(latestLowerWickRatio * 100).toFixed(0)}% of range) rejecting lower prices.`,
    });
  } else if (latestUpperWickRatio >= 0.52 && latestBodyRatio <= 0.38) {
    patterns.push({
      name: 'Bearish Rejection Candle',
      bias: 'BEARISH',
      barOffset: 0,
      detail: `Long upper wick (${(latestUpperWickRatio * 100).toFixed(0)}% of range) rejecting higher prices.`,
    });
  }

  if (prev) {
    const prevBody = Math.abs(prev.close - prev.open);
    const prevBull = prev.close > prev.open;
    const prevBear = prev.close < prev.open;

    if (
      prevBear &&
      latestBullish &&
      curr.close >= prev.open &&
      curr.open <= prev.close &&
      body > prevBody * 1.05
    ) {
      patterns.push({
        name: 'Bullish Engulfing',
        bias: 'BULLISH',
        barOffset: 0,
        detail: 'Current bullish body fully engulfs prior bearish body.',
      });
    } else if (
      prevBull &&
      curr.close < curr.open &&
      curr.open >= prev.close &&
      curr.close <= prev.open &&
      body > prevBody * 1.05
    ) {
      patterns.push({
        name: 'Bearish Engulfing',
        bias: 'BEARISH',
        barOffset: 0,
        detail: 'Current bearish body fully engulfs prior bullish body.',
      });
    }

    if (curr.high <= prev.high && curr.low >= prev.low) {
      patterns.push({
        name: 'Inside Bar',
        bias: 'NEUTRAL',
        barOffset: 0,
        detail: 'Latest candle range stays inside prior candle range (compression / pause).',
      });
    } else if (curr.high > prev.high && curr.low < prev.low && latestBodyRatio >= 0.45) {
      patterns.push({
        name: latestBullish ? 'Bullish Outside Bar' : 'Bearish Outside Bar',
        bias: latestBullish ? 'BULLISH' : 'BEARISH',
        barOffset: 0,
        detail: `Outside bar expanding past both prior high and low, closing in ${closingLocation.toLowerCase()} third.`,
      });
    }
  }

  const isMomentumCandle = latestBodyRatio >= 0.62 && relativeSizeVsAvg >= 1.15;
  if (isMomentumCandle) {
    patterns.push({
      name: latestBullish ? 'Bullish Momentum Candle' : 'Bearish Momentum Candle',
      bias: latestBullish ? 'BULLISH' : 'BEARISH',
      barOffset: 0,
      detail: `${(latestBodyRatio * 100).toFixed(0)}% body ratio at ${relativeSizeVsAvg.toFixed(2)}x average range.`,
    });
  }

  let rejectionBias: 'BULLISH' | 'BEARISH' | 'NONE' = 'NONE';
  if (patterns.some((p) => p.bias === 'BULLISH' && (p.name.includes('Pin') || p.name.includes('Rejection') || p.name.includes('Hammer')))) {
    rejectionBias = 'BULLISH';
  } else if (patterns.some((p) => p.bias === 'BEARISH' && (p.name.includes('Pin') || p.name.includes('Rejection') || p.name.includes('Shooting')))) {
    rejectionBias = 'BEARISH';
  } else if (prev2 && prev) {
    const pRange = Math.max(prev.high - prev.low, 1e-12);
    const pBody = Math.abs(prev.close - prev.open) / pRange;
    const pLowWick = (Math.min(prev.open, prev.close) - prev.low) / pRange;
    const pHighWick = (prev.high - Math.max(prev.open, prev.close)) / pRange;
    if (pLowWick >= 0.5 && pBody <= 0.35 && latestBullish) rejectionBias = 'BULLISH';
    if (pHighWick >= 0.5 && pBody <= 0.35 && !latestBullish) rejectionBias = 'BEARISH';
  }

  const bullishCount = recent20.filter((c) => c.close > c.open).length;
  const bearishCount = recent20.filter((c) => c.close < c.open).length;
  const first20Open = recent20[0]?.open ?? curr.open;
  const netMovePct = ((curr.close - first20Open) / Math.max(first20Open, 1e-12)) * 100;
  const last20Summary = `Last ${recent20.length} candles: ${bullishCount} bullish vs ${bearishCount} bearish (${netMovePct >= 0 ? '+' : ''}${netMovePct.toFixed(3)}% net move), avg range ${formatPrice(avgRange)}.`;

  const patternNames = patterns.map((p) => p.name).join(', ') || 'No clear named candle pattern';
  const summary = `${patternNames}. Body ${(latestBodyRatio * 100).toFixed(0)}%, upper wick ${(latestUpperWickRatio * 100).toFixed(0)}%, lower wick ${(latestLowerWickRatio * 100).toFixed(0)}%, close in ${closingLocation.toLowerCase()} third (${relativeSizeVsAvg.toFixed(2)}x avg size, ${expansionState.toLowerCase()}).`;

  return {
    patterns,
    latestBodyRatio,
    latestUpperWickRatio,
    latestLowerWickRatio,
    wickToBodyRatio,
    relativeSizeVsAvg,
    closingLocation,
    expansionState,
    latestBullish,
    isMomentumCandle,
    isRejectionCandle: rejectionBias !== 'NONE',
    rejectionBias,
    last20Summary,
    summary,
  };
}

export function analyzeSupportResistanceEngine(
  candles: OhlcvCandle[]
): SupportResistanceEngineResult {
  const n = candles.length - 1;
  const curr = candles[n];
  const prev = n >= 1 ? candles[n - 1] : curr;
  const atrSeries = calculateATR(candles, 14);
  const atr = atrSeries[n] || Math.max(curr.high - curr.low, curr.close * 0.001);
  const zoneTolerance = Math.max(atr * 0.45, curr.close * 0.0003);

  const swingHighEntries: Array<{ level: number; idx: number }> = [];
  const swingLowEntries: Array<{ level: number; idx: number }> = [];

  // Strict non-repainting pivot lookback on bars <= n - 2
  const lookbackStart = Math.max(2, candles.length - 85);
  for (let i = lookbackStart; i <= n - 2; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    if (
      h > candles[i - 1].high &&
      h >= candles[i - 2].high &&
      h > candles[i + 1].high &&
      h >= candles[i + 2].high
    ) {
      swingHighEntries.push({ level: h, idx: i });
    }
    if (
      l < candles[i - 1].low &&
      l <= candles[i - 2].low &&
      l < candles[i + 1].low &&
      l <= candles[i + 2].low
    ) {
      swingLowEntries.push({ level: l, idx: i });
    }
  }

  const clusterZones = (
    entries: Array<{ level: number; idx: number }>,
    type: 'SUPPORT' | 'RESISTANCE'
  ): SupportResistanceZone[] => {
    const zones: SupportResistanceZone[] = [];
    for (const e of entries) {
      const existing = zones.find((z) => Math.abs(z.level - e.level) <= zoneTolerance);
      if (existing) {
        const nextTouches = existing.touches + 1;
        existing.level = (existing.level * existing.touches + e.level) / nextTouches;
        existing.zoneLow = Math.min(existing.zoneLow, e.level - zoneTolerance * 0.35);
        existing.zoneHigh = Math.max(existing.zoneHigh, e.level + zoneTolerance * 0.35);
        existing.touches = nextTouches;
        existing.recencyBars = Math.min(existing.recencyBars, n - e.idx);
        existing.widthPct = ((existing.zoneHigh - existing.zoneLow) / Math.max(existing.level, 1e-12)) * 100;
        existing.distancePct = (Math.abs(curr.close - existing.level) / Math.max(curr.close, 1e-12)) * 100;
      } else {
        const zLow = e.level - zoneTolerance * 0.35;
        const zHigh = e.level + zoneTolerance * 0.35;
        zones.push({
          level: e.level,
          zoneLow: zLow,
          zoneHigh: zHigh,
          widthPct: ((zHigh - zLow) / Math.max(e.level, 1e-12)) * 100,
          distancePct: (Math.abs(curr.close - e.level) / Math.max(curr.close, 1e-12)) * 100,
          recencyBars: n - e.idx,
          touches: 1,
          roleReversal: false,
          broken: type === 'SUPPORT' ? curr.close < zLow : curr.close > zHigh,
          type,
        });
      }
    }
    return zones.sort((a, b) => b.touches * 2 - b.recencyBars * 0.08 - (a.touches * 2 - a.recencyBars * 0.08));
  };

  // Include role-reversal: broken prior swing high below current price can act as support; broken low above price can act as resistance
  const supportCandidates = [
    ...swingLowEntries.filter((l) => l.level <= curr.close + zoneTolerance * 1.2),
    ...swingHighEntries.filter((h) => h.level < curr.close - zoneTolerance * 0.5),
  ];
  const resistanceCandidates = [
    ...swingHighEntries.filter((h) => h.level >= curr.close - zoneTolerance * 1.2),
    ...swingLowEntries.filter((l) => l.level > curr.close + zoneTolerance * 0.5),
  ];

  const allSupports = clusterZones(supportCandidates, 'SUPPORT').map((z) => ({
    ...z,
    roleReversal: swingHighEntries.some(
      (h) => Math.abs(h.level - z.level) <= zoneTolerance && curr.close > z.zoneHigh
    ),
  }));
  const allResistances = clusterZones(resistanceCandidates, 'RESISTANCE').map((z) => ({
    ...z,
    roleReversal: swingLowEntries.some(
      (l) => Math.abs(l.level - z.level) <= zoneTolerance && curr.close < z.zoneLow
    ),
  }));

  const supportsBelow = allSupports
    .filter((z) => z.level <= curr.close + zoneTolerance * 0.6)
    .sort((a, b) => Math.abs(curr.close - a.level) - Math.abs(curr.close - b.level));
  const resistancesAbove = allResistances
    .filter((z) => z.level >= curr.close - zoneTolerance * 0.6)
    .sort((a, b) => Math.abs(curr.close - a.level) - Math.abs(curr.close - b.level));

  const swingHighs = swingHighEntries.map((e) => e.level);
  const swingLows = swingLowEntries.map((e) => e.level);

  const nearestSupportZone = supportsBelow[0] ?? null;
  const nearestResistanceZone = resistancesAbove[0] ?? null;
  const nearestSupport = nearestSupportZone?.level ?? (swingLows.length ? Math.min(...swingLows.slice(-3)) : null);
  const nearestResistance =
    nearestResistanceZone?.level ?? (swingHighs.length ? Math.max(...swingHighs.slice(-3)) : null);

  const nearSupport = nearestSupport !== null && Math.abs(curr.low - nearestSupport) <= zoneTolerance * 1.3;
  const nearResistance =
    nearestResistance !== null && Math.abs(curr.high - nearestResistance) <= zoneTolerance * 1.3;

  let stuckMidRange = false;
  let roomToTargetAtr: number | null = null;
  if (nearestSupport !== null && nearestResistance !== null && nearestResistance > nearestSupport) {
    const span = nearestResistance - nearestSupport;
    const pos = (curr.close - nearestSupport) / span;
    if (pos > 0.34 && pos < 0.66 && span < atr * 4.5) {
      stuckMidRange = true;
    }
    const minDist = Math.min(
      Math.max(0, curr.close - nearestSupport),
      Math.max(0, nearestResistance - curr.close)
    );
    roomToTargetAtr = minDist / Math.max(atr, 1e-12);
  }

  let breakoutDirection: 'BULLISH_BREAKOUT' | 'BEARISH_BREAKOUT' | 'NONE' = 'NONE';
  let breakoutLevel: number | null = null;
  let retestStatus: SupportResistanceEngineResult['retestStatus'] = 'NONE';

  const priorHigh = swingHighs.length ? swingHighs[swingHighs.length - 1] : null;
  const priorLow = swingLows.length ? swingLows[swingLows.length - 1] : null;

  if (priorHigh !== null && curr.close > priorHigh + atr * 0.15 && prev.close <= priorHigh) {
    breakoutDirection = 'BULLISH_BREAKOUT';
    breakoutLevel = priorHigh;
  } else if (priorLow !== null && curr.close < priorLow - atr * 0.15 && prev.close >= priorLow) {
    breakoutDirection = 'BEARISH_BREAKOUT';
    breakoutLevel = priorLow;
  } else if (n >= 4 && priorHigh !== null) {
    const brokeOutRecently = candles
      .slice(Math.max(0, n - 4), n)
      .some((c) => c.close > priorHigh + atr * 0.15);
    if (brokeOutRecently && curr.low <= priorHigh + zoneTolerance * 0.85) {
      if (curr.close > priorHigh) {
        breakoutDirection = 'BULLISH_BREAKOUT';
        breakoutLevel = priorHigh;
        retestStatus = 'BULLISH_RETEST_HOLD';
      } else {
        retestStatus = 'FAILED_BREAKOUT';
      }
    }
  }

  if (retestStatus === 'NONE' && n >= 4 && priorLow !== null) {
    const brokeDownRecently = candles
      .slice(Math.max(0, n - 4), n)
      .some((c) => c.close < priorLow - atr * 0.15);
    if (brokeDownRecently && curr.high >= priorLow - zoneTolerance * 0.85) {
      if (curr.close < priorLow) {
        breakoutDirection = 'BEARISH_BREAKOUT';
        breakoutLevel = priorLow;
        retestStatus = 'BEARISH_RETEST_HOLD';
      } else {
        retestStatus = 'FAILED_BREAKOUT';
      }
    }
  }

  const supportLabel = nearestSupportZone
    ? `Zone ${formatPrice(nearestSupportZone.zoneLow)}–${formatPrice(nearestSupportZone.zoneHigh)} (${nearestSupportZone.touches} reaction${nearestSupportZone.touches > 1 ? 's' : ''}, ${nearestSupportZone.recencyBars} bars ago${nearestSupportZone.roleReversal ? ', flipped resistance->support' : ''}${nearSupport ? ' · testing now' : ''})`
    : nearestSupport !== null
      ? `Approx ${formatPrice(nearestSupport)} swing low`
      : 'No clear recent swing support zone below price';

  const resistanceLabel = nearestResistanceZone
    ? `Zone ${formatPrice(nearestResistanceZone.zoneLow)}–${formatPrice(nearestResistanceZone.zoneHigh)} (${nearestResistanceZone.touches} reaction${nearestResistanceZone.touches > 1 ? 's' : ''}, ${nearestResistanceZone.recencyBars} bars ago${nearestResistanceZone.roleReversal ? ', flipped support->resistance' : ''}${nearResistance ? ' · testing now' : ''})`
    : nearestResistance !== null
      ? `Approx ${formatPrice(nearestResistance)} swing high`
      : 'No clear recent swing resistance zone above price';

  return {
    swingHighs: swingHighs.slice(-6),
    swingLows: swingLows.slice(-6),
    swingHighIndices: swingHighEntries.slice(-6).map((e) => e.idx),
    swingLowIndices: swingLowEntries.slice(-6).map((e) => e.idx),
    supportZones: supportsBelow.slice(0, 3),
    resistanceZones: resistancesAbove.slice(0, 3),
    nearestSupport,
    nearestResistance,
    nearSupport,
    nearResistance,
    stuckMidRange,
    roomToTargetAtr,
    breakoutDirection,
    breakoutLevel,
    retestStatus,
    supportLabel,
    resistanceLabel,
  };
}

export function analyzeLiquidityEngine(
  candles: OhlcvCandle[],
  sr: SupportResistanceEngineResult,
  priceAction: PriceActionEngineResult,
  marketStructure: MarketStructureEngineResult
): LiquidityEngineResult {
  const n = candles.length - 1;
  const curr = candles[n];
  const prev = n >= 1 ? candles[n - 1] : curr;
  const atrSeries = calculateATR(candles, 14);
  const atr = atrSeries[n] || Math.max(curr.high - curr.low, curr.close * 0.001);
  const eqTolerance = Math.max(atr * 0.25, curr.close * 0.00025);

  const equalHighs: LiquidityPool[] = [];
  for (let i = 0; i < sr.swingHighs.length; i++) {
    for (let j = i + 1; j < sr.swingHighs.length; j++) {
      if (Math.abs(sr.swingHighs[i] - sr.swingHighs[j]) <= eqTolerance) {
        const avg = (sr.swingHighs[i] + sr.swingHighs[j]) / 2;
        const existing = equalHighs.find((p) => Math.abs(p.level - avg) <= eqTolerance);
        if (existing) existing.touches += 1;
        else {
          equalHighs.push({
            kind: 'EQUAL_HIGHS',
            level: avg,
            touches: 2,
            barIndex: sr.swingHighIndices[j] ?? n - 2,
          });
        }
      }
    }
  }

  const equalLows: LiquidityPool[] = [];
  for (let i = 0; i < sr.swingLows.length; i++) {
    for (let j = i + 1; j < sr.swingLows.length; j++) {
      if (Math.abs(sr.swingLows[i] - sr.swingLows[j]) <= eqTolerance) {
        const avg = (sr.swingLows[i] + sr.swingLows[j]) / 2;
        const existing = equalLows.find((p) => Math.abs(p.level - avg) <= eqTolerance);
        if (existing) existing.touches += 1;
        else {
          equalLows.push({
            kind: 'EQUAL_LOWS',
            level: avg,
            touches: 2,
            barIndex: sr.swingLowIndices[j] ?? n - 2,
          });
        }
      }
    }
  }

  const lookback = candles.slice(Math.max(0, n - 30), n);
  const rangeHigh = lookback.length ? Math.max(...lookback.map((c) => c.high)) : null;
  const rangeLow = lookback.length ? Math.min(...lookback.map((c) => c.low)) : null;

  const keyLowTarget =
    equalLows[equalLows.length - 1]?.level ??
    (sr.swingLows.length ? sr.swingLows[sr.swingLows.length - 1] : rangeLow);
  const keyHighTarget =
    equalHighs[equalHighs.length - 1]?.level ??
    (sr.swingHighs.length ? sr.swingHighs[sr.swingHighs.length - 1] : rangeHigh);

  let sweepDetected: LiquidityEngineResult['sweepDetected'] = 'NONE';
  let sweptLevel: number | null = null;

  // Check if current or immediately preceding bar swept below keyLowTarget and closed back above
  const bullSweepCurr =
    keyLowTarget !== null && curr.low < keyLowTarget - atr * 0.04 && curr.close > keyLowTarget;
  const bullSweepPrev =
    keyLowTarget !== null &&
    prev.low < keyLowTarget - atr * 0.04 &&
    prev.close > keyLowTarget &&
    curr.close > keyLowTarget;

  const bearSweepCurr =
    keyHighTarget !== null && curr.high > keyHighTarget + atr * 0.04 && curr.close < keyHighTarget;
  const bearSweepPrev =
    keyHighTarget !== null &&
    prev.high > keyHighTarget + atr * 0.04 &&
    prev.close < keyHighTarget &&
    curr.close < keyHighTarget;

  if (bullSweepCurr || bullSweepPrev) {
    sweepDetected = 'BULLISH_SWEEP';
    sweptLevel = keyLowTarget;
  } else if (bearSweepCurr || bearSweepPrev) {
    sweepDetected = 'BEARISH_SWEEP';
    sweptLevel = keyHighTarget;
  }

  const meaningfulLiquidityLevel =
    sweepDetected === 'BULLISH_SWEEP'
      ? equalLows.length > 0 || sr.swingLows.length > 0
      : sweepDetected === 'BEARISH_SWEEP'
        ? equalHighs.length > 0 || sr.swingHighs.length > 0
        : false;
  const tradedBeyondLevel = sweepDetected !== 'NONE';
  const returnedBackInside = sweepDetected !== 'NONE';
  const rejectionVisible =
    (sweepDetected === 'BULLISH_SWEEP' &&
      (priceAction.rejectionBias === 'BULLISH' || priceAction.latestLowerWickRatio >= 0.38)) ||
    (sweepDetected === 'BEARISH_SWEEP' &&
      (priceAction.rejectionBias === 'BEARISH' || priceAction.latestUpperWickRatio >= 0.38));
  const structureShiftConfirmed =
    (sweepDetected === 'BULLISH_SWEEP' &&
      (marketStructure.reversalShiftDetected === 'BULLISH_CHOCH' ||
        marketStructure.structureBreak === 'BULLISH_BOS')) ||
    (sweepDetected === 'BEARISH_SWEEP' &&
      (marketStructure.reversalShiftDetected === 'BEARISH_CHOCH' ||
        marketStructure.structureBreak === 'BEARISH_BOS'));
  const confirmationCandlePresent =
    (sweepDetected === 'BULLISH_SWEEP' && priceAction.latestBullish) ||
    (sweepDetected === 'BEARISH_SWEEP' && !priceAction.latestBullish);

  const parts: string[] = [];
  if (equalHighs.length > 0) {
    parts.push(`Equal Highs pool near ${equalHighs.map((e) => formatPrice(e.level)).join(', ')}`);
  }
  if (equalLows.length > 0) {
    parts.push(`Equal Lows pool near ${equalLows.map((e) => formatPrice(e.level)).join(', ')}`);
  }
  if (sweepDetected !== 'NONE' && sweptLevel !== null) {
    parts.push(
      `${sweepDetected === 'BULLISH_SWEEP' ? 'Low-side liquidity sweep' : 'High-side liquidity sweep'} around ${formatPrice(sweptLevel)} with close back inside range${rejectionVisible ? ' & rejection wick' : ''}${structureShiftConfirmed ? ' + structure shift' : ' (awaiting CHoCH/BOS)'}.`
    );
  } else {
    parts.push(
      `Range highs/lows (${rangeLow !== null ? formatPrice(rangeLow) : 'N/A'}–${rangeHigh !== null ? formatPrice(rangeHigh) : 'N/A'}); no confirmed liquidity sweep & reclaim yet.`
    );
  }

  return {
    equalHighs,
    equalLows,
    rangeHigh,
    rangeLow,
    sweepDetected,
    sweptLevel,
    sweepChecks: {
      meaningfulLiquidityLevel,
      tradedBeyondLevel,
      returnedBackInside,
      rejectionVisible,
      structureShiftConfirmed,
      confirmationCandlePresent,
    },
    summary: parts.join(' · '),
  };
}

export function analyzeMomentumEngine(
  candles: OhlcvCandle[],
  trend: TrendEngineResult,
  sr: SupportResistanceEngineResult
): MomentumEngineResult {
  const n = candles.length - 1;
  const closes = candles.map((c) => c.close);
  const rsiSeries = calculateRSI(closes, 14);
  const atrSeries = calculateATR(candles, 14);
  const rsi14 = rsiSeries[n];
  const prevRsi = n >= 2 ? rsiSeries[n - 2] : null;
  const atr14 = atrSeries[n];
  const prevAtr = n >= 10 ? atrSeries[n - 10] : null;
  const volatilityPct = atr14 !== null ? (atr14 / Math.max(closes[n], 1e-12)) * 100 : null;

  let rsiDirection: MomentumEngineResult['rsiDirection'] = 'UNAVAILABLE';
  if (rsi14 !== null && prevRsi !== null) {
    const diff = rsi14 - prevRsi;
    rsiDirection = diff > 1.5 ? 'RISING' : diff < -1.5 ? 'FALLING' : 'FLAT';
  }
  const rsiVs50: MomentumEngineResult['rsiVs50'] =
    rsi14 === null ? 'NEUTRAL' : rsi14 > 51.5 ? 'ABOVE' : rsi14 < 48.5 ? 'BELOW' : 'NEUTRAL';

  // Objective RSI/swing divergence check across last 20 bars
  let divergence: MomentumEngineResult['divergence'] = 'NONE';
  if (n >= 22 && rsi14 !== null) {
    const recentHalf = candles.slice(Math.max(0, n - 10), n + 1);
    const priorHalf = candles.slice(Math.max(0, n - 21), Math.max(0, n - 10));
    const recentRsiSlice = rsiSeries.slice(Math.max(0, n - 10), n + 1).filter((v): v is number => v !== null);
    const priorRsiSlice = rsiSeries.slice(Math.max(0, n - 21), Math.max(0, n - 10)).filter((v): v is number => v !== null);
    if (recentHalf.length && priorHalf.length && recentRsiSlice.length && priorRsiSlice.length) {
      const rLow = Math.min(...recentHalf.map((c) => c.low));
      const pLow = Math.min(...priorHalf.map((c) => c.low));
      const rRsiMin = Math.min(...recentRsiSlice);
      const pRsiMin = Math.min(...priorRsiSlice);
      if (rLow < pLow && rRsiMin > pRsiMin + 2.5 && rsi14 < 48) {
        divergence = 'BULLISH_DIVERGENCE';
      }

      const rHigh = Math.max(...recentHalf.map((c) => c.high));
      const pHigh = Math.max(...priorHalf.map((c) => c.high));
      const rRsiMax = Math.max(...recentRsiSlice);
      const pRsiMax = Math.max(...priorRsiSlice);
      if (rHigh > pHigh && rRsiMax < pRsiMax - 2.5 && rsi14 > 52) {
        divergence = 'BEARISH_DIVERGENCE';
      }
    }
  }

  let volatilityRegime: MomentumEngineResult['volatilityRegime'] = 'NORMAL';
  if (atr14 !== null && prevAtr !== null && prevAtr > 0) {
    const atrRatio = atr14 / prevAtr;
    if (atrRatio >= 1.65) volatilityRegime = 'SUDDEN_EXPANSION';
    else if (atrRatio >= 1.28 || (volatilityPct !== null && volatilityPct > 0.48)) volatilityRegime = 'HIGH';
    else if (atrRatio <= 0.72 || (volatilityPct !== null && volatilityPct < 0.04)) volatilityRegime = 'LOW';
  } else if (volatilityPct !== null) {
    if (volatilityPct > 0.55) volatilityRegime = 'HIGH';
    else if (volatilityPct < 0.04) volatilityRegime = 'LOW';
  }

  // Candle acceleration over last 3 bars
  const b1 = n >= 2 ? candles[n - 2].close - candles[n - 2].open : 0;
  const b2 = n >= 1 ? candles[n - 1].close - candles[n - 1].open : 0;
  const b3 = candles[n].close - candles[n].open;
  let candleAcceleration: MomentumEngineResult['candleAcceleration'] = 'FLAT';
  if (b3 > 0 && b3 > Math.abs(b2) && b2 >= 0) candleAcceleration = 'ACCELERATING_UP';
  else if (b3 < 0 && Math.abs(b3) > Math.abs(b2) && b2 <= 0) candleAcceleration = 'ACCELERATING_DOWN';
  else if (Math.abs(b3) < Math.abs(b1) * 0.65) candleAcceleration = 'DECELERATING';

  const quality = inspectOhlcvDataQuality(candles);
  let volumeTrend: MomentumEngineResult['volumeTrend'] = 'UNAVAILABLE';
  if (quality.hasVolume && candles.length >= 12) {
    const recentVol = candles.slice(-3).reduce((s, c) => s + (c.volume || 0), 0) / 3;
    const baseVol = candles.slice(-12, -3).reduce((s, c) => s + (c.volume || 0), 0) / 9;
    if (baseVol > 0) {
      if (recentVol > baseVol * 1.25) volumeTrend = 'EXPANDING';
      else if (recentVol < baseVol * 0.78) volumeTrend = 'CONTRACTING';
      else volumeTrend = 'NEUTRAL';
    }
  }

  const overbought = rsi14 !== null && rsi14 >= 70;
  const oversold = rsi14 !== null && rsi14 <= 30;

  const last3Net = n >= 3 ? candles[n].close - candles[n - 3].close : 0;
  let momentumDirection: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  if (rsi14 !== null) {
    if (rsi14 > 54 && last3Net > 0 && !overbought) momentumDirection = 'BULLISH';
    else if (rsi14 < 46 && last3Net < 0 && !oversold) momentumDirection = 'BEARISH';
    else if (trend.direction === 'BULLISH' && rsi14 > 50 && !overbought) momentumDirection = 'BULLISH';
    else if (trend.direction === 'BEARISH' && rsi14 < 50 && !oversold) momentumDirection = 'BEARISH';
  }

  const parts: string[] = [];
  if (rsi14 !== null) {
    parts.push(
      `RSI(14) ${rsi14.toFixed(1)} (${rsiDirection.toLowerCase()}, ${rsiVs50.toLowerCase()} 50${overbought ? ', overbought' : oversold ? ', oversold' : ''})`
    );
  }
  if (divergence !== 'NONE') parts.push(divergence.replace('_', ' ').toLowerCase());
  if (trend.emaSeparationPct !== null) {
    parts.push(`EMA sep ${trend.emaSeparationPct >= 0 ? '+' : ''}${trend.emaSeparationPct.toFixed(3)}%`);
  }
  if (volatilityPct !== null) {
    parts.push(`ATR ${volatilityPct.toFixed(3)}% (${volatilityRegime.toLowerCase().replace('_', ' ')})`);
  }
  parts.push(quality.hasVolume ? `Volume ${volumeTrend.toLowerCase()}` : 'Volume unavailable/omitted');
  if (sr.stuckMidRange) parts.push('mid-range compression');

  return {
    rsi14,
    rsiDirection,
    rsiVs50,
    divergence,
    atr14,
    volatilityPct,
    volatilityRegime,
    candleAcceleration,
    hasMeaningfulVolume: quality.hasVolume,
    volumeTrend,
    momentumDirection,
    overbought,
    oversold,
    summary: parts.join(' · '),
  };
}

export function analyzeMarketStructureEngine(
  candles: OhlcvCandle[],
  sr: SupportResistanceEngineResult
): MarketStructureEngineResult {
  const highs = sr.swingHighs;
  const lows = sr.swingLows;
  const lastCandle = candles[candles.length - 1];
  const lastClose = lastCandle?.close ?? 0;

  if (highs.length < 2 || lows.length < 2) {
    return {
      pattern: 'UNCLEAR',
      breakType: 'NONE',
      structureBreak: 'NONE',
      reversalShiftDetected: 'NONE',
      wickOnlyBreakWarning: false,
      summary: 'Insufficient confirmed swing high/low pivots to verify HH/HL or LH/LL.',
    };
  }

  const hPrev = highs[highs.length - 2];
  const hLast = highs[highs.length - 1];
  const lPrev = lows[lows.length - 2];
  const lLast = lows[lows.length - 1];

  const hh = hLast > hPrev;
  const hl = lLast > lPrev;
  const lh = hLast < hPrev;
  const ll = lLast < lPrev;

  let structureBreak: MarketStructureEngineResult['structureBreak'] = 'NONE';
  let reversalShiftDetected: MarketStructureEngineResult['reversalShiftDetected'] = 'NONE';
  let breakType: MarketStructureEngineResult['breakType'] = 'NONE';
  let wickOnlyBreakWarning = false;

  if (lastClose > hLast) {
    structureBreak = 'BULLISH_BOS';
  } else if (lastClose < lLast) {
    structureBreak = 'BEARISH_BOS';
  } else if (lastCandle && (lastCandle.high > hLast || lastCandle.low < lLast)) {
    wickOnlyBreakWarning = true;
    breakType = 'FAILED_BREAKOUT';
  }

  // Distinguish BOS (continuation in prior swing direction) vs CHoCH (reversal against prior swing sequence)
  if (lh && ll && structureBreak === 'BULLISH_BOS') {
    reversalShiftDetected = 'BULLISH_CHOCH';
    breakType = 'CHOCH';
  } else if (hh && hl && structureBreak === 'BEARISH_BOS') {
    reversalShiftDetected = 'BEARISH_CHOCH';
    breakType = 'CHOCH';
  } else if (structureBreak !== 'NONE') {
    breakType = 'BOS';
  }

  let pattern: MarketStructureEngineResult['pattern'] = 'TRANSITION';
  let summary = '';
  if (hh && hl) {
    pattern = 'HH_HL';
    summary = `Bullish HH/HL (${formatPrice(hPrev)}->${formatPrice(hLast)}, ${formatPrice(lPrev)}->${formatPrice(lLast)})${reversalShiftDetected === 'BEARISH_CHOCH' ? ' — Bearish CHoCH close below HL!' : structureBreak === 'BULLISH_BOS' ? ' — Bullish BOS continuation close.' : wickOnlyBreakWarning ? ' — wick poked level without close acceptance.' : '.'}`;
  } else if (lh && ll) {
    pattern = 'LH_LL';
    summary = `Bearish LH/LL (${formatPrice(hPrev)}->${formatPrice(hLast)}, ${formatPrice(lPrev)}->${formatPrice(lLast)})${reversalShiftDetected === 'BULLISH_CHOCH' ? ' — Bullish CHoCH close above LH!' : structureBreak === 'BEARISH_BOS' ? ' — Bearish BOS continuation close.' : wickOnlyBreakWarning ? ' — wick poked level without close acceptance.' : '.'}`;
  } else if ((hh && ll) || (lh && hl)) {
    pattern = 'RANGE';
    summary = `Range / mixed swing structure between ${formatPrice(lLast)} and ${formatPrice(hLast)}${wickOnlyBreakWarning ? ' (wick fakeout at boundary)' : ''}.`;
  } else {
    pattern = 'TRANSITION';
    summary = `Transitional structure between ${formatPrice(lLast)} and ${formatPrice(hLast)}${breakType !== 'NONE' ? ` (${breakType})` : ''}.`;
  }

  return {
    pattern,
    breakType,
    structureBreak,
    reversalShiftDetected,
    wickOnlyBreakWarning,
    summary,
  };
}

export function classifyMarketRegime(
  trend: TrendEngineResult,
  momentum: MomentumEngineResult,
  structure: MarketStructureEngineResult
): TradingMarketRegime {
  if (trend.ema7 === null || trend.ema21 === null) {
    return 'TRANSITION_UNCLEAR';
  }
  if (momentum.volatilityRegime === 'SUDDEN_EXPANSION') {
    return 'VOLATILITY_EXPANSION';
  }
  if (momentum.volatilityRegime === 'LOW' && trend.isSideways) {
    return 'VOLATILITY_COMPRESSION';
  }
  if (trend.isSideways || structure.pattern === 'RANGE') {
    return 'SIDEWAYS_RANGE';
  }
  if (trend.direction === 'BULLISH') {
    if (trend.strength >= 64 && structure.pattern === 'HH_HL' && !trend.recentCrossoverOnly) {
      return 'STRONG_BULLISH_TREND';
    }
    return 'WEAK_BULLISH_TREND';
  }
  if (trend.direction === 'BEARISH') {
    if (trend.strength >= 64 && structure.pattern === 'LH_LL' && !trend.recentCrossoverOnly) {
      return 'STRONG_BEARISH_TREND';
    }
    return 'WEAK_BEARISH_TREND';
  }
  if (momentum.volatilityRegime === 'LOW') {
    return 'VOLATILITY_COMPRESSION';
  }
  return 'TRANSITION_UNCLEAR';
}

export function analyzeAdvancedIndicatorsEngine(
  candles: OhlcvCandle[]
): AdvancedIndicatorsResult {
  const n = candles.length - 1;
  const closes = candles.map((c) => c.close);
  const ema50Series = calculateEMA(closes, 50);
  const macdRes = calculateMACD(closes, 12, 26, 9);
  const bb = calculateBollingerBands(closes, 20, 2);
  const stoch = calculateStochastic(candles, 14, 3);
  const adxSeries = calculateADX(candles, 14);

  const ema50 = n >= 0 ? ema50Series[n] : null;
  const macdLine = n >= 0 ? macdRes.macd[n] : null;
  const macdSignal = n >= 0 ? macdRes.signal[n] : null;
  const macdHistogram = n >= 0 ? macdRes.histogram[n] : null;
  const prevMacdHistogram = n >= 1 ? macdRes.histogram[n - 1] : null;

  let macdCross: AdvancedIndicatorsResult['macdCross'] = 'NONE';
  if (macdHistogram !== null && prevMacdHistogram !== null) {
    if (prevMacdHistogram <= 0 && macdHistogram > 0) macdCross = 'BULLISH_CROSS';
    else if (prevMacdHistogram >= 0 && macdHistogram < 0) macdCross = 'BEARISH_CROSS';
  }

  const bollingerUpper = n >= 0 ? bb.upper[n] : null;
  const bollingerMiddle = n >= 0 ? bb.middle[n] : null;
  const bollingerLower = n >= 0 ? bb.lower[n] : null;
  const bollingerBandwidthPct = n >= 0 ? bb.bandwidthPct[n] : null;
  const bollingerPercentB = n >= 0 ? bb.percentB[n] : null;

  // Squeeze: current bandwidth below 35th percentile of last 25 bars
  let bollingerSqueeze = false;
  if (bollingerBandwidthPct !== null && n >= 25) {
    const bwSlice = bb.bandwidthPct
      .slice(Math.max(0, n - 25), n)
      .filter((v): v is number => v !== null);
    if (bwSlice.length >= 10) {
      const avgBw = bwSlice.reduce((a, b) => a + b, 0) / bwSlice.length;
      bollingerSqueeze = bollingerBandwidthPct <= avgBw * 0.78;
    }
  }

  const stochasticK = n >= 0 ? stoch.k[n] : null;
  const stochasticD = n >= 0 ? stoch.d[n] : null;
  const prevStochasticK = n >= 1 ? stoch.k[n - 1] : null;
  const prevStochasticD = n >= 1 ? stoch.d[n - 1] : null;

  let stochCross: AdvancedIndicatorsResult['stochCross'] = 'NONE';
  if (
    stochasticK !== null &&
    stochasticD !== null &&
    prevStochasticK !== null &&
    prevStochasticD !== null
  ) {
    if (prevStochasticK <= prevStochasticD && stochasticK > stochasticD) stochCross = 'BULLISH_CROSS';
    else if (prevStochasticK >= prevStochasticD && stochasticK < stochasticD) stochCross = 'BEARISH_CROSS';
  }

  const adx14 = n >= 0 ? adxSeries[n] : null;
  const parts: string[] = [];
  if (macdHistogram !== null) {
    parts.push(
      `MACD Hist ${macdHistogram >= 0 ? '+' : ''}${macdHistogram.toFixed(5)}${macdCross !== 'NONE' ? ` (${macdCross.toLowerCase().replace('_', ' ')})` : ''}`
    );
  }
  if (stochasticK !== null && stochasticD !== null) {
    parts.push(
      `Stoch ${stochasticK.toFixed(1)}/${stochasticD.toFixed(1)}${stochCross !== 'NONE' ? ` (${stochCross.toLowerCase().replace('_', ' ')})` : ''}`
    );
  }
  if (adx14 !== null) {
    parts.push(`ADX(14) ${adx14.toFixed(1)}${adx14 >= 25 ? ' (strong trend)' : adx14 < 18 ? ' (weak/range)' : ''}`);
  }
  if (bollingerBandwidthPct !== null) {
    parts.push(
      `BB Width ${bollingerBandwidthPct.toFixed(3)}%${bollingerSqueeze ? ' (squeeze)' : ''}`
    );
  }

  return {
    ema50,
    macdLine,
    macdSignal,
    macdHistogram,
    prevMacdHistogram,
    macdCross,
    bollingerUpper,
    bollingerMiddle,
    bollingerLower,
    bollingerBandwidthPct,
    bollingerPercentB,
    bollingerSqueeze,
    stochasticK,
    stochasticD,
    prevStochasticK,
    prevStochasticD,
    stochCross,
    adx14,
    summary: parts.join(' · ') || 'Advanced indicators require more candle history.',
  };
}

export function runAllAnalysisEngines(candles: OhlcvCandle[]): FullEngineAnalysis {
  const trend = analyzeTrendEngine(candles);
  const priceAction = analyzePriceActionEngine(candles);
  const supportResistance = analyzeSupportResistanceEngine(candles);
  const momentum = analyzeMomentumEngine(candles, trend, supportResistance);
  const marketStructure = analyzeMarketStructureEngine(candles, supportResistance);
  const advanced = analyzeAdvancedIndicatorsEngine(candles);
  trend.regime = classifyMarketRegime(trend, momentum, marketStructure);

  const liquidity = analyzeLiquidityEngine(candles, supportResistance, priceAction, marketStructure);

  const metrics: TradingNumericalMetrics = {
    candleCount: candles.length,
    lastClose: candles[candles.length - 1]?.close ?? 0,
    ema7: trend.ema7,
    ema21: trend.ema21,
    ema50: advanced.ema50,
    ema7SlopePct: trend.ema7SlopePct,
    ema21SlopePct: trend.ema21SlopePct,
    emaSeparationPct: trend.emaSeparationPct,
    rsi14: momentum.rsi14,
    atr14: momentum.atr14,
    macdLine: advanced.macdLine,
    macdSignal: advanced.macdSignal,
    macdHistogram: advanced.macdHistogram,
    bollingerUpper: advanced.bollingerUpper,
    bollingerMiddle: advanced.bollingerMiddle,
    bollingerLower: advanced.bollingerLower,
    bollingerBandwidthPct: advanced.bollingerBandwidthPct,
    stochasticK: advanced.stochasticK,
    stochasticD: advanced.stochasticD,
    adx14: advanced.adx14,
    volatilityPct: momentum.volatilityPct,
    hasMeaningfulVolume: momentum.hasMeaningfulVolume,
    supportLevels: supportResistance.supportZones.map((z) => z.level),
    resistanceLevels: supportResistance.resistanceZones.map((z) => z.level),
    swingHighs: supportResistance.swingHighs,
    swingLows: supportResistance.swingLows,
    last20Summary: priceAction.last20Summary,
  };

  return {
    trend,
    priceAction,
    supportResistance,
    liquidity,
    momentum,
    marketStructure,
    advanced,
    metrics,
  };
}
