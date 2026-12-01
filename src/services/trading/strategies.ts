import type { OhlcvCandle, TradingStrategyId } from '../../types/faiza.ts';
import type { FullEngineAnalysis } from './engines.ts';

export interface StrategyCandidateResult {
  strategyId: TradingStrategyId;
  strategyName: string;
  matched: boolean;
  developing: boolean;
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  confidenceBoost: number;
  passedRules: string[];
  failedRules: string[];
  summary: string;
}

/**
 * Section 8: Strategy A — Trend Continuation
 * Required: Established directional trend (EMA7/21 aligned, not sideways/whipsaw),
 * pullback toward EMA 7/21 or flipped S/R zone, directional candle confirmation,
 * RSI not extreme against direction, and NOT extended.
 */
export function evaluateStrategyA_TrendContinuation(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_A_TREND_CONTINUATION';
  const strategyName = 'Strategy A — Trend Continuation';
  const passedRules: string[] = [];
  const failedRules: string[] = [];

  const { trend, priceAction, supportResistance, momentum, marketStructure } = engines;
  if (candles.length < 25 || trend.ema7 === null || trend.ema21 === null) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Insufficient candle history (< 25 bars) for EMA trend continuation.'],
      summary: 'Insufficient candle history.',
    };
  }

  if (trend.isSideways || trend.isWhipsaw || trend.direction === 'SIDEWAYS') {
    failedRules.push('Market is sideways/choppy — trend continuation disqualified.');
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules,
      summary: 'Disqualified due to sideways/choppy regime.',
    };
  }

  if (trend.isExtended) {
    failedRules.push('Price is extended >2.35 ATR from EMA 21 — late continuation chase avoided.');
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules,
      summary: 'Avoided extended entry far from EMA 21.',
    };
  }

  const n = candles.length - 1;
  const curr = candles[n];
  const prev = candles[n - 1];
  const atr = momentum.atr14 || Math.max(curr.high - curr.low, curr.close * 0.0005);

  if (trend.direction === 'BULLISH') {
    passedRules.push('EMA 7 > EMA 21 with positive upward slope.');
    const pulledBack =
      curr.low <= trend.ema7 + atr * 0.45 ||
      prev.low <= trend.ema7 + atr * 0.45 ||
      curr.low <= trend.ema21 + atr * 0.65 ||
      supportResistance.nearSupport;
    if (pulledBack) passedRules.push('Pullback tested EMA 7/21 or support value zone.');
    else failedRules.push('No pullback into EMA 7/21 or support zone yet.');

    const bullConfirm =
      priceAction.latestBullish &&
      (priceAction.latestBodyRatio >= 0.45 ||
        priceAction.rejectionBias === 'BULLISH' ||
        priceAction.patterns.some((p) => p.bias === 'BULLISH'));
    if (bullConfirm) passedRules.push('Bullish rejection/momentum confirmation candle closed.');
    else failedRules.push('Awaiting bullish confirmation candle close after pullback.');

    if (marketStructure.pattern === 'LH_LL') {
      failedRules.push('Structure remains LH/LL — lacks HH/HL bullish confirmation.');
    } else if (marketStructure.pattern === 'HH_HL' || marketStructure.structureBreak === 'BULLISH_BOS') {
      passedRules.push('Market structure confirms HH/HL or Bullish BOS.');
    }

    if (momentum.overbought) {
      failedRules.push('RSI >= 70 (overbought) — unfavorable bullish continuation risk.');
    }

    const matched = failedRules.length === 0 && passedRules.length >= 3;
    const developing = !matched && pulledBack && !momentum.overbought && failedRules.length <= 1;
    return {
      strategyId,
      strategyName,
      matched,
      developing,
      direction: matched || developing ? 'BULLISH' : 'NEUTRAL',
      confidenceBoost: matched ? 24 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bullish continuation: aligned EMA 7/21, pullback to value zone, confirmation candle, and HH/HL structure.'
        : failedRules[0] || 'Bullish trend continuation developing.',
    };
  }

  // BEARISH continuation
  passedRules.push('EMA 7 < EMA 21 with downward slope.');
  const pulledBack =
    curr.high >= trend.ema7 - atr * 0.45 ||
    prev.high >= trend.ema7 - atr * 0.45 ||
    curr.high >= trend.ema21 - atr * 0.65 ||
    supportResistance.nearResistance;
  if (pulledBack) passedRules.push('Pullback bounced into EMA 7/21 or resistance zone.');
  else failedRules.push('No bounce into EMA 7/21 or resistance zone yet.');

  const bearConfirm =
    !priceAction.latestBullish &&
    (priceAction.latestBodyRatio >= 0.45 ||
      priceAction.rejectionBias === 'BEARISH' ||
      priceAction.patterns.some((p) => p.bias === 'BEARISH'));
  if (bearConfirm) passedRules.push('Bearish rejection/momentum confirmation candle closed.');
  else failedRules.push('Awaiting bearish confirmation candle close after bounce.');

  if (marketStructure.pattern === 'HH_HL') {
    failedRules.push('Structure remains HH/HL — lacks LH/LL bearish confirmation.');
  } else if (marketStructure.pattern === 'LH_LL' || marketStructure.structureBreak === 'BEARISH_BOS') {
    passedRules.push('Market structure confirms LH/LL or Bearish BOS.');
  }

  if (momentum.oversold) {
    failedRules.push('RSI <= 30 (oversold) — unfavorable bearish continuation risk.');
  }

  const matched = failedRules.length === 0 && passedRules.length >= 3;
  const developing = !matched && pulledBack && !momentum.oversold && failedRules.length <= 1;
  return {
    strategyId,
    strategyName,
    matched,
    developing,
    direction: matched || developing ? 'BEARISH' : 'NEUTRAL',
    confidenceBoost: matched ? 24 : 0,
    passedRules,
    failedRules,
    summary: matched
      ? 'Bearish continuation: aligned EMA 7/21, bounce to resistance/EMA zone, confirmation candle, and LH/LL structure.'
      : failedRules[0] || 'Bearish trend continuation developing.',
  };
}

/**
 * Section 9: Strategy B — Breakout & Retest
 * Required: meaningful boundary broken decisively on candle close (not wick alone),
 * pullback retest holding flipped zone + rejection/confirmation, no failed breakout.
 */
export function evaluateStrategyB_BreakoutRetest(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_B_BREAKOUT_RETEST';
  const strategyName = 'Strategy B — Breakout & Retest';
  const passedRules: string[] = [];
  const failedRules: string[] = [];

  const { supportResistance, priceAction, trend, marketStructure } = engines;
  if (candles.length < 30) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Insufficient candle history (< 30 bars) for breakout & retest validation.'],
      summary: 'Insufficient candle history.',
    };
  }

  if (supportResistance.retestStatus === 'FAILED_BREAKOUT' || marketStructure.wickOnlyBreakWarning) {
    failedRules.push('False breakout / wick-only sweep without close acceptance detected.');
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules,
      summary: 'False breakout filtered out.',
    };
  }

  if (supportResistance.retestStatus === 'BULLISH_RETEST_HOLD') {
    passedRules.push('Prior resistance broken on close and retested as support.');
    if (priceAction.latestBullish && priceAction.closingLocation !== 'LOWER') {
      passedRules.push('Bullish hold confirmation on retest.');
    } else {
      failedRules.push('Retest bar has not closed firmly bullish yet.');
    }
    if (priceAction.latestUpperWickRatio > 0.52) {
      failedRules.push('Heavy upper rejection wick on retest raises false-break risk.');
    }

    const matched = failedRules.length === 0;
    const developing = !matched && failedRules.length === 1;
    return {
      strategyId,
      strategyName,
      matched,
      developing,
      direction: 'BULLISH',
      confidenceBoost: matched ? 26 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Verified bullish breakout & retest holding above prior resistance.'
        : failedRules[0] || 'Bullish breakout retest developing.',
    };
  }

  if (supportResistance.retestStatus === 'BEARISH_RETEST_HOLD') {
    passedRules.push('Prior support broken on close and retested as resistance.');
    if (!priceAction.latestBullish && priceAction.closingLocation !== 'UPPER') {
      passedRules.push('Bearish hold confirmation on retest.');
    } else {
      failedRules.push('Retest bar has not closed firmly bearish yet.');
    }
    if (priceAction.latestLowerWickRatio > 0.52) {
      failedRules.push('Heavy lower rejection wick on retest raises false-breakdown risk.');
    }

    const matched = failedRules.length === 0;
    const developing = !matched && failedRules.length === 1;
    return {
      strategyId,
      strategyName,
      matched,
      developing,
      direction: 'BEARISH',
      confidenceBoost: matched ? 26 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Verified bearish breakdown & retest holding below prior support.'
        : failedRules[0] || 'Bearish breakdown retest developing.',
    };
  }

  // Fresh breakout candle requires decisive body close + low opposing wick + trend compatibility
  if (supportResistance.breakoutDirection === 'BULLISH_BREAKOUT') {
    passedRules.push('Candle closed decisively above prior swing resistance.');
    if (priceAction.isMomentumCandle && priceAction.latestUpperWickRatio < 0.35) {
      passedRules.push('Strong breakout body with low upper wick (clean close acceptance).');
    } else {
      failedRules.push('Fresh breakout lacks momentum body or clean close — wait for retest hold.');
    }
    if (trend.direction === 'BEARISH') {
      failedRules.push('Breakout opposes bearish EMA trend — wait for retest confirmation.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched,
      direction: 'BULLISH',
      confidenceBoost: matched ? 22 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Clean bullish momentum breakout above swing resistance.'
        : failedRules[0] || 'Breakout awaiting retest confirmation.',
    };
  }

  if (supportResistance.breakoutDirection === 'BEARISH_BREAKOUT') {
    passedRules.push('Candle closed decisively below prior swing support.');
    if (priceAction.isMomentumCandle && priceAction.latestLowerWickRatio < 0.35) {
      passedRules.push('Strong breakdown body with low lower wick (clean close acceptance).');
    } else {
      failedRules.push('Fresh breakdown lacks momentum body or clean close — wait for retest hold.');
    }
    if (trend.direction === 'BULLISH') {
      failedRules.push('Breakdown opposes bullish EMA trend — wait for retest confirmation.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched,
      direction: 'BEARISH',
      confidenceBoost: matched ? 22 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Clean bearish momentum breakdown below swing support.'
        : failedRules[0] || 'Breakdown awaiting retest confirmation.',
    };
  }

  return {
    strategyId,
    strategyName,
    matched: false,
    developing: false,
    direction: 'NEUTRAL',
    confidenceBoost: 0,
    passedRules,
    failedRules: ['No decisive swing breakout or retest sequence active.'],
    summary: 'No breakout/retest detected.',
  };
}

/**
 * Section 10: Strategy C — Liquidity Sweep & Reversal
 * Strict anti-premature-reversal rules:
 * Must sweep recognizable liquidity (equal highs/lows, swing high/low) + reclaim back inside,
 * show rejection/engulfing candle + structure shift (CHoCH/BOS) or momentum divergence,
 * and NEVER assume smart-money intent from a single wick alone.
 */
export function evaluateStrategyC_LiquiditySweepReversal(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_C_LIQUIDITY_SWEEP_REVERSAL';
  const strategyName = 'Strategy C — Liquidity Sweep & Reversal';
  const passedRules: string[] = [];
  const failedRules: string[] = [];

  const { priceAction, supportResistance, liquidity, momentum, marketStructure, trend } = engines;
  if (candles.length < 30) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Insufficient candle history (< 30 bars) for liquidity sweep & reversal check.'],
      summary: 'Insufficient candle history.',
    };
  }

  // Bullish Liquidity Sweep & Reversal
  const hasBullSweepOrSupport =
    liquidity.sweepDetected === 'BULLISH_SWEEP' ||
    (supportResistance.nearSupport && supportResistance.nearestSupport !== null);

  if (hasBullSweepOrSupport && (liquidity.sweepDetected === 'BULLISH_SWEEP' || priceAction.rejectionBias === 'BULLISH' || priceAction.patterns.some((p) => p.name === 'Bullish Engulfing'))) {
    if (liquidity.sweepDetected === 'BULLISH_SWEEP') {
      passedRules.push('Price swept below swing/equal-low liquidity and reclaimed back inside range.');
    } else {
      passedRules.push('Price testing recognized swing support zone.');
    }

    const hasRejectionOrEngulf =
      priceAction.rejectionBias === 'BULLISH' ||
      priceAction.patterns.some((p) => p.name === 'Bullish Engulfing' || p.name.includes('Hammer'));
    if (hasRejectionOrEngulf) {
      passedRules.push('Bullish rejection wick / hammer / engulfing candle verified.');
    } else {
      failedRules.push('Missing bullish rejection or engulfing confirmation candle.');
    }

    const structureOrMomentumShift =
      marketStructure.reversalShiftDetected === 'BULLISH_CHOCH' ||
      marketStructure.structureBreak === 'BULLISH_BOS' ||
      momentum.divergence === 'BULLISH_DIVERGENCE' ||
      (momentum.rsi14 !== null && momentum.rsi14 <= 42 && momentum.rsiDirection === 'RISING');
    if (structureOrMomentumShift) {
      passedRules.push('Bullish structure shift (CHoCH/BOS) or RSI exhaustion divergence confirmed.');
    } else {
      failedRules.push('Awaiting bullish CHoCH/BOS or RSI momentum shift (wick sweep alone is insufficient).');
    }

    if (
      trend.direction === 'BEARISH' &&
      trend.strength >= 76 &&
      marketStructure.reversalShiftDetected !== 'BULLISH_CHOCH'
    ) {
      failedRules.push('Counter-trend reversal blocked against strong bearish trend without CHoCH close.');
    }

    const matched = failedRules.length === 0 && passedRules.length >= 3;
    const developing = !matched && liquidity.sweepDetected === 'BULLISH_SWEEP' && hasRejectionOrEngulf;
    return {
      strategyId,
      strategyName,
      matched,
      developing,
      direction: matched || developing ? 'BULLISH' : 'NEUTRAL',
      confidenceBoost: matched ? 24 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bullish liquidity sweep/support rejection confirmed with reversal candle and structure/momentum shift.'
        : failedRules[0] || 'Bullish liquidity sweep reversal developing — wait for CHoCH confirmation.',
    };
  }

  // Bearish Liquidity Sweep & Reversal
  const hasBearSweepOrResistance =
    liquidity.sweepDetected === 'BEARISH_SWEEP' ||
    (supportResistance.nearResistance && supportResistance.nearestResistance !== null);

  if (hasBearSweepOrResistance && (liquidity.sweepDetected === 'BEARISH_SWEEP' || priceAction.rejectionBias === 'BEARISH' || priceAction.patterns.some((p) => p.name === 'Bearish Engulfing'))) {
    if (liquidity.sweepDetected === 'BEARISH_SWEEP') {
      passedRules.push('Price swept above swing/equal-high liquidity and reclaimed back inside range.');
    } else {
      passedRules.push('Price testing recognized swing resistance zone.');
    }

    const hasRejectionOrEngulf =
      priceAction.rejectionBias === 'BEARISH' ||
      priceAction.patterns.some((p) => p.name === 'Bearish Engulfing' || p.name.includes('Shooting Star'));
    if (hasRejectionOrEngulf) {
      passedRules.push('Bearish rejection wick / shooting star / engulfing candle verified.');
    } else {
      failedRules.push('Missing bearish rejection or engulfing confirmation candle.');
    }

    const structureOrMomentumShift =
      marketStructure.reversalShiftDetected === 'BEARISH_CHOCH' ||
      marketStructure.structureBreak === 'BEARISH_BOS' ||
      momentum.divergence === 'BEARISH_DIVERGENCE' ||
      (momentum.rsi14 !== null && momentum.rsi14 >= 58 && momentum.rsiDirection === 'FALLING');
    if (structureOrMomentumShift) {
      passedRules.push('Bearish structure shift (CHoCH/BOS) or RSI exhaustion divergence confirmed.');
    } else {
      failedRules.push('Awaiting bearish CHoCH/BOS or RSI momentum shift (wick sweep alone is insufficient).');
    }

    if (
      trend.direction === 'BULLISH' &&
      trend.strength >= 76 &&
      marketStructure.reversalShiftDetected !== 'BEARISH_CHOCH'
    ) {
      failedRules.push('Counter-trend reversal blocked against strong bullish trend without CHoCH close.');
    }

    const matched = failedRules.length === 0 && passedRules.length >= 3;
    const developing = !matched && liquidity.sweepDetected === 'BEARISH_SWEEP' && hasRejectionOrEngulf;
    return {
      strategyId,
      strategyName,
      matched,
      developing,
      direction: matched || developing ? 'BEARISH' : 'NEUTRAL',
      confidenceBoost: matched ? 24 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bearish liquidity sweep/resistance rejection confirmed with reversal candle and structure/momentum shift.'
        : failedRules[0] || 'Bearish liquidity sweep reversal developing — wait for CHoCH confirmation.',
    };
  }

  return {
    strategyId,
    strategyName,
    matched: false,
    developing: false,
    direction: 'NEUTRAL',
    confidenceBoost: 0,
    passedRules,
    failedRules: ['No liquidity sweep + reclaim or key S/R reversal shift active.'],
    summary: 'No liquidity sweep reversal detected.',
  };
}
