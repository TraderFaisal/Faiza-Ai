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

/**
 * Strategy D — EMA + MACD Momentum Crossover (Up/Buy or Down/Sell)
 * Confirms trend alignment (EMA7/21 + optional EMA50), MACD histogram flip or rising momentum,
 * ADX >= 18 trend filter (avoids dead chop), and RSI room (not extreme against entry).
 */
export function evaluateStrategyD_EmaMacdMomentum(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_D_EMA_MACD_MOMENTUM';
  const strategyName = 'Strategy D — EMA + MACD Momentum';
  const passedRules: string[] = [];
  const failedRules: string[] = [];
  const { trend, momentum, advanced, priceAction } = engines;

  if (candles.length < 36 || advanced.macdHistogram === null || trend.ema7 === null || trend.ema21 === null) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Need >= 36 candles for MACD(12,26,9) + EMA momentum confirmation.'],
      summary: 'Insufficient candle history for MACD momentum.',
    };
  }

  if (trend.isWhipsaw) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Whipsaw EMA crossings — MACD crossover disqualified.'],
      summary: 'Disqualified due to whipsaw chop.',
    };
  }

  const hist = advanced.macdHistogram;
  const prevHist = advanced.prevMacdHistogram ?? 0;
  const adxOk = advanced.adx14 === null || advanced.adx14 >= 18;
  const curr = candles[candles.length - 1];

  const isBull =
    trend.ema7 > trend.ema21 &&
    hist > 0 &&
    (advanced.macdCross === 'BULLISH_CROSS' || hist > prevHist) &&
    !momentum.overbought;

  const isBear =
    trend.ema7 < trend.ema21 &&
    hist < 0 &&
    (advanced.macdCross === 'BEARISH_CROSS' || hist < prevHist) &&
    !momentum.oversold;

  if (isBull) {
    passedRules.push('EMA 7 > EMA 21 bullish alignment with positive expanding MACD histogram.');
    if (advanced.ema50 === null || curr.close >= advanced.ema50) {
      passedRules.push('Price trading above macro EMA 50 baseline.');
    } else {
      failedRules.push('Price still below EMA 50 — counter-macro momentum caution.');
    }
    if (adxOk) passedRules.push(`ADX trend filter healthy (${advanced.adx14?.toFixed(1) ?? 'N/A'}).`);
    else failedRules.push(`ADX weak (${advanced.adx14?.toFixed(1)} < 18) — lacks trend conviction.`);
    if (priceAction.latestBullish && !trend.isExtended) {
      passedRules.push('Bullish closed candle without over-extension.');
    } else {
      failedRules.push('Need bullish non-extended candle close.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BULLISH',
      confidenceBoost: matched ? 25 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bullish EMA + MACD momentum confirmed for UP / CALL / BUY bias.'
        : failedRules[0] || 'Bullish MACD momentum developing.',
    };
  }

  if (isBear) {
    passedRules.push('EMA 7 < EMA 21 bearish alignment with negative expanding MACD histogram.');
    if (advanced.ema50 === null || curr.close <= advanced.ema50) {
      passedRules.push('Price trading below macro EMA 50 baseline.');
    } else {
      failedRules.push('Price still above EMA 50 — counter-macro momentum caution.');
    }
    if (adxOk) passedRules.push(`ADX trend filter healthy (${advanced.adx14?.toFixed(1) ?? 'N/A'}).`);
    else failedRules.push(`ADX weak (${advanced.adx14?.toFixed(1)} < 18) — lacks trend conviction.`);
    if (!priceAction.latestBullish && !trend.isExtended) {
      passedRules.push('Bearish closed candle without over-extension.');
    } else {
      failedRules.push('Need bearish non-extended candle close.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BEARISH',
      confidenceBoost: matched ? 25 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bearish EMA + MACD momentum confirmed for DOWN / PUT / SELL bias.'
        : failedRules[0] || 'Bearish MACD momentum developing.',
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
    failedRules: ['EMA and MACD histogram are not aligned with momentum expansion.'],
    summary: 'No EMA + MACD momentum setup active.',
  };
}

/**
 * Strategy E — Bollinger Band Squeeze Breakout & Range Mean Reversion
 * Two clean modes:
 * 1) Range Reversion (CALL/BUY at lower band rejection + oversold Stoch/RSI; PUT/SELL at upper band rejection + overbought Stoch/RSI)
 * 2) Squeeze Breakout (decisive momentum close outside band after bandwidth compression)
 */
export function evaluateStrategyE_BollingerSqueezeReversion(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_E_BOLLINGER_SQUEEZE_REVERSION';
  const strategyName = 'Strategy E — Bollinger Squeeze & Reversion';
  const passedRules: string[] = [];
  const failedRules: string[] = [];
  const { advanced, priceAction, momentum, trend } = engines;

  if (
    candles.length < 25 ||
    advanced.bollingerUpper === null ||
    advanced.bollingerLower === null ||
    advanced.bollingerMiddle === null
  ) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Need >= 25 candles for Bollinger Bands(20,2) analysis.'],
      summary: 'Insufficient candle history for Bollinger Bands.',
    };
  }

  const curr = candles[candles.length - 1];
  const up = advanced.bollingerUpper;
  const lo = advanced.bollingerLower;
  const k = advanced.stochasticK;

  // Mode 1: Squeeze Breakout
  if (advanced.bollingerSqueeze && priceAction.isMomentumCandle) {
    if (curr.close > up && priceAction.latestBullish) {
      passedRules.push('Bullish momentum breakout above upper Bollinger Band after volatility squeeze.');
      if (momentum.rsi14 === null || momentum.rsi14 < 76) {
        passedRules.push('RSI has expansion room without extreme exhaustion.');
      } else {
        failedRules.push('RSI extremely overbought (>76) on squeeze breakout.');
      }
      return {
        strategyId,
        strategyName,
        matched: failedRules.length === 0,
        developing: failedRules.length === 1,
        direction: 'BULLISH',
        confidenceBoost: failedRules.length === 0 ? 23 : 0,
        passedRules,
        failedRules,
        summary: 'Bullish Bollinger squeeze breakout confirmed (UP / CALL / BUY).',
      };
    }
    if (curr.close < lo && !priceAction.latestBullish) {
      passedRules.push('Bearish momentum breakdown below lower Bollinger Band after volatility squeeze.');
      if (momentum.rsi14 === null || momentum.rsi14 > 24) {
        passedRules.push('RSI has downside room without extreme exhaustion.');
      } else {
        failedRules.push('RSI extremely oversold (<24) on squeeze breakdown.');
      }
      return {
        strategyId,
        strategyName,
        matched: failedRules.length === 0,
        developing: failedRules.length === 1,
        direction: 'BEARISH',
        confidenceBoost: failedRules.length === 0 ? 23 : 0,
        passedRules,
        failedRules,
        summary: 'Bearish Bollinger squeeze breakdown confirmed (DOWN / PUT / SELL).',
      };
    }
  }

  // Mode 2: Mean Reversion inside non-parabolic market
  const touchedLower = curr.low <= lo && curr.close >= lo;
  const touchedUpper = curr.high >= up && curr.close <= up;
  const notRunawayBear = trend.strength < 72 || trend.isSideways;
  const notRunawayBull = trend.strength < 72 || trend.isSideways;

  if (touchedLower && notRunawayBear) {
    passedRules.push('Lower Bollinger Band pierced and reclaimed inside band.');
    if (priceAction.rejectionBias === 'BULLISH' || priceAction.latestBullish) {
      passedRules.push('Bullish rejection/close reversal candle verified.');
    } else {
      failedRules.push('Awaiting bullish close back inside lower band.');
    }
    if ((k !== null && k <= 30) || (momentum.rsi14 !== null && momentum.rsi14 <= 38)) {
      passedRules.push('Oversold Stochastic/RSI exhaustion supports mean reversion UP/CALL.');
    } else {
      failedRules.push('Oscillator not oversold enough for mean-reversion CALL/BUY.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BULLISH',
      confidenceBoost: matched ? 22 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bollinger lower-band rejection + oversold oscillator — mean reversion UP / CALL / BUY.'
        : failedRules[0] || 'Bollinger lower-band bounce developing.',
    };
  }

  if (touchedUpper && notRunawayBull) {
    passedRules.push('Upper Bollinger Band pierced and rejected back inside band.');
    if (priceAction.rejectionBias === 'BEARISH' || !priceAction.latestBullish) {
      passedRules.push('Bearish rejection/close reversal candle verified.');
    } else {
      failedRules.push('Awaiting bearish close back inside upper band.');
    }
    if ((k !== null && k >= 70) || (momentum.rsi14 !== null && momentum.rsi14 >= 62)) {
      passedRules.push('Overbought Stochastic/RSI exhaustion supports mean reversion DOWN/PUT.');
    } else {
      failedRules.push('Oscillator not overbought enough for mean-reversion PUT/SELL.');
    }
    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BEARISH',
      confidenceBoost: matched ? 22 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Bollinger upper-band rejection + overbought oscillator — mean reversion DOWN / PUT / SELL.'
        : failedRules[0] || 'Bollinger upper-band rejection developing.',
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
    failedRules: ['No Bollinger Band squeeze breakout or outer-band rejection active.'],
    summary: 'No Bollinger Band setup active.',
  };
}

/**
 * Strategy F — Binary / Options Candle-Close Scalp (1m–5m CALL/PUT)
 * High-precision short-duration setup requiring triple confluence:
 * 1) EMA 7/21 directional alignment (not whipsaw)
 * 2) Stochastic hook or RSI directional turn in pullback zone
 * 3) Clean rejection / engulfing / momentum candle closing in direction
 */
export function evaluateStrategyF_BinaryConfluenceScalp(
  candles: OhlcvCandle[],
  engines: FullEngineAnalysis
): StrategyCandidateResult {
  const strategyId: TradingStrategyId = 'STRATEGY_F_BINARY_CONFLUENCE_SCALP';
  const strategyName = 'Strategy F — Binary/Scalp CALL/PUT Confluence';
  const passedRules: string[] = [];
  const failedRules: string[] = [];
  const { trend, momentum, priceAction, advanced, supportResistance } = engines;

  if (candles.length < 25 || trend.ema7 === null || trend.ema21 === null) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Need >= 25 closed candles for Binary/Scalp CALL/PUT confluence.'],
      summary: 'Insufficient candle history.',
    };
  }

  if (trend.isWhipsaw || trend.isExtended || supportResistance.stuckMidRange) {
    return {
      strategyId,
      strategyName,
      matched: false,
      developing: false,
      direction: 'NEUTRAL',
      confidenceBoost: 0,
      passedRules,
      failedRules: ['Avoid short-expiry CALL/PUT during whipsaw, extension, or mid-range chop.'],
      summary: 'Filtered out for binary/scalp safety.',
    };
  }

  const bullSignal = trend.direction === 'BULLISH' && priceAction.latestBullish;
  const bearSignal = trend.direction === 'BEARISH' && !priceAction.latestBullish;
  const k = advanced.stochasticK;
  const d = advanced.stochasticD;

  if (bullSignal) {
    passedRules.push('EMA 7 > EMA 21 uptrend with bullish signal candle close.');
    const stochOk =
      (k !== null && d !== null && k > d && k < 82) ||
      (momentum.rsi14 !== null && momentum.rsi14 >= 45 && momentum.rsi14 <= 68 && momentum.rsiDirection === 'RISING');
    if (stochOk) passedRules.push('Stochastic K>D or rising RSI confirms bullish short-term impulse.');
    else failedRules.push('Stochastic/RSI not confirming upward turn.');

    const cleanCandle =
      priceAction.latestUpperWickRatio <= 0.35 &&
      (priceAction.latestBodyRatio >= 0.42 || priceAction.rejectionBias === 'BULLISH');
    if (cleanCandle) passedRules.push('Clean candle close with low upper rejection wick.');
    else failedRules.push('Upper wick rejection too heavy for immediate CALL.');

    const roomOk =
      supportResistance.roomToTargetAtr === null || supportResistance.roomToTargetAtr >= 0.9;
    if (roomOk) passedRules.push('Sufficient room before nearest resistance zone.');
    else failedRules.push('Too close to overhead resistance (<0.9 ATR) for CALL.');

    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BULLISH',
      confidenceBoost: matched ? 24 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Triple-confluence CALL (UP) scalp ready on next candle open (2–3 bar expiry).'
        : failedRules[0] || 'CALL scalp developing.',
    };
  }

  if (bearSignal) {
    passedRules.push('EMA 7 < EMA 21 downtrend with bearish signal candle close.');
    const stochOk =
      (k !== null && d !== null && k < d && k > 18) ||
      (momentum.rsi14 !== null && momentum.rsi14 <= 55 && momentum.rsi14 >= 32 && momentum.rsiDirection === 'FALLING');
    if (stochOk) passedRules.push('Stochastic K<D or falling RSI confirms bearish short-term impulse.');
    else failedRules.push('Stochastic/RSI not confirming downward turn.');

    const cleanCandle =
      priceAction.latestLowerWickRatio <= 0.35 &&
      (priceAction.latestBodyRatio >= 0.42 || priceAction.rejectionBias === 'BEARISH');
    if (cleanCandle) passedRules.push('Clean candle close with low lower rejection wick.');
    else failedRules.push('Lower wick rejection too heavy for immediate PUT.');

    const roomOk =
      supportResistance.roomToTargetAtr === null || supportResistance.roomToTargetAtr >= 0.9;
    if (roomOk) passedRules.push('Sufficient room before nearest support zone.');
    else failedRules.push('Too close to nearby support (<0.9 ATR) for PUT.');

    const matched = failedRules.length === 0;
    return {
      strategyId,
      strategyName,
      matched,
      developing: !matched && failedRules.length === 1,
      direction: 'BEARISH',
      confidenceBoost: matched ? 24 : 0,
      passedRules,
      failedRules,
      summary: matched
        ? 'Triple-confluence PUT (DOWN) scalp ready on next candle open (2–3 bar expiry).'
        : failedRules[0] || 'PUT scalp developing.',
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
    failedRules: ['Trend direction and latest closed candle do not align for binary/scalp entry.'],
    summary: 'No CALL/PUT scalp setup active.',
  };
}

