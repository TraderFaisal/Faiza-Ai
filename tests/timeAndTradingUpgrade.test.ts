import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateTime12h,
  formatHourMinute12h,
  formatTime12h,
  from12HourParts,
  getDhakaTimeParts,
  getTradingSessionInfo,
  to12HourParts,
} from '../src/utils/timeFormat.ts';
import { isWithinWorkingHours } from '../src/services/autoReply/ruleEngine.ts';
import { DEFAULT_AUTO_REPLY_RULES } from '../src/types/autoReply.ts';
import type { OhlcvCandle } from '../src/types/faiza.ts';
import {
  calculateADX,
  calculateBollingerBands,
  calculateMACD,
  calculateStochastic,
} from '../src/services/trading/indicators.ts';
import { runAllAnalysisEngines } from '../src/services/trading/engines.ts';
import {
  evaluateStrategyD_EmaMacdMomentum,
  evaluateStrategyE_BollingerSqueezeReversion,
  evaluateStrategyF_BinaryConfluenceScalp,
} from '../src/services/trading/strategies.ts';
import { buildActionableTradePlan, buildOhlcvTradingAnalysis } from '../src/services/trading/scoringEngine.ts';

function makeTrendingCandles(count: number, direction: 'UP' | 'DOWN'): OhlcvCandle[] {
  const candles: OhlcvCandle[] = [];
  let price = 1.1;
  const step = direction === 'UP' ? 0.0008 : -0.0008;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.45) * 0.00018;
    const open = price;
    const close = price + step + wave;
    const high = Math.max(open, close) + 0.0002;
    const low = Math.min(open, close) - 0.0002;
    candles.push({
      timestamp: Date.UTC(2026, 11, 24, 13, i, 0),
      open,
      high,
      low,
      close,
      volume: 1000 + i * 15,
    });
    price = close;
  }
  return candles;
}

describe('UTC+6 (Asia/Dhaka) 12-Hour Time System', () => {
  it('converts UTC timestamps to exact UTC+6 12-hour AM/PM strings', () => {
    // 2026-12-24 14:30:00 UTC === 2026-12-24 8:30 PM UTC+6
    const evening = new Date('2026-12-24T14:30:00Z');
    assert.equal(formatTime12h(evening, { includeZone: true }), '8:30 PM UTC+6');
    assert.match(formatDateTime12h(evening), /8:30 PM UTC\+6$/);

    // 2026-12-24 18:05:00 UTC === 2026-12-25 12:05 AM UTC+6
    const midnight = new Date('2026-12-24T18:05:00Z');
    const parts = getDhakaTimeParts(midnight);
    assert.equal(parts.hour, 0);
    assert.equal(parts.minute, 5);
    assert.equal(parts.day, 25);
    assert.equal(formatTime12h(midnight, { includeZone: true }), '12:05 AM UTC+6');
  });

  it('round-trips 12-hour AM/PM picker values accurately', () => {
    assert.deepEqual(to12HourParts(0, 15), { hour12: 12, minute: 15, period: 'AM' });
    assert.deepEqual(to12HourParts(12, 30), { hour12: 12, minute: 30, period: 'PM' });
    assert.deepEqual(to12HourParts(22, 45), { hour12: 10, minute: 45, period: 'PM' });
    assert.deepEqual(from12HourParts(12, 0, 'AM'), { hour24: 0, minute: 0 });
    assert.deepEqual(from12HourParts(12, 0, 'PM'), { hour24: 12, minute: 0 });
    assert.deepEqual(from12HourParts(9, 5, 'PM'), { hour24: 21, minute: 5 });
    assert.equal(formatHourMinute12h(21, 5), '9:05 PM');
    assert.equal(formatHourMinute12h(0, 5), '12:05 AM');
  });

  it('evaluates Auto Reply working hours strictly in UTC+6 (including overnight)', () => {
    const baseRules = {
      ...DEFAULT_AUTO_REPLY_RULES,
      workingHours: {
        enabled: true,
        startHour: 22, // 10:00 PM UTC+6
        startMinute: 0,
        endHour: 7, // 7:00 AM UTC+6
        endMinute: 0,
        days: [0, 1, 2, 3, 4, 5, 6],
      },
    };
    // 17:00 UTC === 11:00 PM UTC+6 (INSIDE overnight window)
    assert.equal(isWithinWorkingHours(baseRules, new Date('2026-12-24T17:00:00Z')), true);
    // 06:00 UTC === 12:00 PM UTC+6 (OUTSIDE overnight window)
    assert.equal(isWithinWorkingHours(baseRules, new Date('2026-12-24T06:00:00Z')), false);
  });

  it('classifies global trading sessions in UTC+6 12-hour format', () => {
    // Thursday 14:30 UTC === Thursday 8:30 PM UTC+6 => London-NY Overlap
    const overlap = getTradingSessionInfo(new Date('2026-12-24T14:30:00Z'));
    assert.equal(overlap.id, 'OVERLAP_LONDON_NY');
    assert.equal(overlap.volatility, 'VERY_HIGH');
    assert.match(overlap.dhakaTime12h, /PM UTC\+6$/);

    // Thursday 09:00 UTC === Thursday 3:00 PM UTC+6 => London
    assert.equal(getTradingSessionInfo(new Date('2026-12-24T09:00:00Z')).id, 'LONDON');
    // Thursday 02:00 UTC === Thursday 8:00 AM UTC+6 => Asian
    assert.equal(getTradingSessionInfo(new Date('2026-12-24T02:00:00Z')).id, 'ASIAN');
    // Thursday 22:00 UTC === Friday 4:00 AM UTC+6 => Rollover
    assert.equal(getTradingSessionInfo(new Date('2026-12-24T22:00:00Z')).id, 'ROLLOVER');
  });
});

describe('Upgraded Trading Indicators, Strategies (D-F) & Actionable Trade Plan', () => {
  it('calculates MACD, Bollinger Bands, Stochastic, and ADX accurately', () => {
    const candles = makeTrendingCandles(70, 'UP');
    const closes = candles.map((c) => c.close);

    const macd = calculateMACD(closes, 12, 26, 9);
    assert.ok(macd.macd[69] !== null && macd.macd[69]! > 0);
    assert.ok(macd.signal[69] !== null);
    assert.ok(macd.histogram[69] !== null);

    const bb = calculateBollingerBands(closes, 20, 2);
    assert.ok(bb.upper[69]! > bb.middle[69]!);
    assert.ok(bb.middle[69]! > bb.lower[69]!);
    assert.ok(bb.bandwidthPct[69]! > 0);

    const stoch = calculateStochastic(candles, 14, 3);
    assert.ok(stoch.k[69]! >= 0 && stoch.k[69]! <= 100);
    assert.ok(stoch.d[69]! >= 0 && stoch.d[69]! <= 100);

    const adx = calculateADX(candles, 14);
    assert.ok(adx[69] !== null && adx[69]! >= 0 && adx[69]! <= 100);
  });

  it('evaluates Strategies D, E, and F and populates metrics & tradePlan in analysis output', () => {
    const upCandles = makeTrendingCandles(75, 'UP');
    const downCandles = makeTrendingCandles(75, 'DOWN');

    const upEngines = runAllAnalysisEngines(upCandles);
    assert.ok(upEngines.metrics.macdLine !== null);
    assert.ok(upEngines.metrics.bollingerUpper !== null);
    assert.ok(upEngines.metrics.stochasticK !== null);
    assert.ok(upEngines.metrics.adx14 !== null);

    const sDUp = evaluateStrategyD_EmaMacdMomentum(upCandles, upEngines);
    const sEUp = evaluateStrategyE_BollingerSqueezeReversion(upCandles, upEngines);
    const sFUp = evaluateStrategyF_BinaryConfluenceScalp(upCandles, upEngines);
    assert.equal(sDUp.strategyId, 'STRATEGY_D_EMA_MACD_MOMENTUM');
    assert.equal(sEUp.strategyId, 'STRATEGY_E_BOLLINGER_SQUEEZE_REVERSION');
    assert.equal(sFUp.strategyId, 'STRATEGY_F_BINARY_CONFLUENCE_SCALP');

    const analysis = buildOhlcvTradingAnalysis({
      asset: 'EUR/USD',
      timeframe: '5m',
      candles: upCandles,
      riskOptions: { contractStyle: 'BINARY', payoutPct: 85 },
    });
    assert.equal(analysis.strategyVersion, '4.0.0');
    assert.ok(analysis.tradePlan);
    assert.match(analysis.tradePlan!.sessionLabel, /UTC\+6/);

    const bullPlan = buildActionableTradePlan({
      decision: 'CONFIRMED BULLISH SETUP',
      setupStrength: 82,
      timeframe: '5m',
      lastClose: upEngines.metrics.lastClose,
      engines: upEngines,
      matchedStrategy: sDUp,
      riskOptions: { contractStyle: 'BINARY', payoutPct: 85 },
    });
    assert.equal(bullPlan.action, 'UP / CALL / BUY');
    assert.equal(bullPlan.binaryAction, 'CALL (UP)');
    assert.equal(bullPlan.spotAction, 'BUY (LONG)');
    assert.equal(bullPlan.confidenceTier, 'HIGH CONFLUENCE');
    assert.match(bullPlan.suggestedExpiry, /10–15 minutes/);

    const downEngines = runAllAnalysisEngines(downCandles);
    const bearPlan = buildActionableTradePlan({
      decision: 'PUT BIAS',
      setupStrength: 68,
      timeframe: '1m',
      lastClose: downEngines.metrics.lastClose,
      engines: downEngines,
      matchedStrategy: null,
      riskOptions: { contractStyle: 'BINARY', payoutPct: 82 },
    });
    assert.equal(bearPlan.action, 'DOWN / PUT / SELL');
    assert.equal(bearPlan.binaryAction, 'PUT (DOWN)');
    assert.equal(bearPlan.spotAction, 'SELL (SHORT)');
    assert.match(bearPlan.suggestedExpiry, /2–3 minutes/);

    const waitPlan = buildActionableTradePlan({
      decision: 'NO SIGNAL',
      setupStrength: 42,
      timeframe: '5m',
      lastClose: upEngines.metrics.lastClose,
      engines: upEngines,
      matchedStrategy: null,
    });
    assert.equal(waitPlan.action, 'WAIT / NO TRADE');
    assert.equal(waitPlan.binaryAction, 'WAIT');
    assert.equal(waitPlan.spotAction, 'NO TRADE');
  });
});
