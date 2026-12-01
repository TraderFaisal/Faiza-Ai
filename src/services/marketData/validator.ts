import type {
  MarketDataSourceClassification,
  MarketDataValidationReport,
  NormalizedOhlcvCandle,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import { intervalToMs } from './providerInterface.ts';

export class MarketDataValidator {
  /**
   * Validates normalized OHLC candles for mathematical integrity, ordering, gaps,
   * duplicates, and feed staleness without silently altering market values.
   */
  static validateSeries(params: {
    candles: NormalizedOhlcvCandle[];
    interval: TwelveDataInterval;
    duplicateCount?: number;
    invalidOhlcCount?: number;
    marketClassification?: MarketDataSourceClassification;
    staleThresholdMultiplier?: number;
    nowMs?: number;
  }): MarketDataValidationReport {
    const nowMs = params.nowMs ?? Date.now();
    const intervalMs = intervalToMs(params.interval);
    const candles = params.candles;
    const duplicateCount = params.duplicateCount ?? 0;
    let invalidOhlcCount = params.invalidOhlcCount ?? 0;
    let gapCount = 0;
    let outOfOrderCount = 0;

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      if (
        !Number.isFinite(c.open) ||
        !Number.isFinite(c.high) ||
        !Number.isFinite(c.low) ||
        !Number.isFinite(c.close) ||
        c.open <= 0 ||
        c.high <= 0 ||
        c.low <= 0 ||
        c.close <= 0 ||
        c.high < Math.max(c.open, c.close) ||
        c.low > Math.min(c.open, c.close) ||
        c.high < c.low
      ) {
        invalidOhlcCount++;
      }

      if (i > 0) {
        const prev = candles[i - 1];
        const delta = c.timestamp - prev.timestamp;
        if (delta <= 0) {
          outOfOrderCount++;
        } else if (delta > intervalMs * 1.8 && delta < 48 * 60 * 60_000) {
          // Only flag intra-session gaps (<48h to avoid false-positives across market weekends/holidays)
          gapCount++;
        }
      }
    }

    const latest = candles[candles.length - 1];
    const dataAgeSec = latest
      ? Math.max(0, Math.round((nowMs - latest.timestamp) / 1000))
      : null;

    // Crypto trades 24/7, while Forex/Stocks close on weekends or after hours.
    // We only treat short intraday gaps as "stale" during continuous trading or when far beyond threshold.
    const mult = Math.max(2, params.staleThresholdMultiplier ?? 4);
    const maxAcceptableAgeMs =
      params.marketClassification === 'CRYPTO'
        ? intervalMs * mult
        : Math.max(intervalMs * mult, 15 * 60_000);
    const staleData = latest ? nowMs - latest.timestamp > maxAcceptableAgeMs : true;

    const notes: string[] = [];
    if (candles.length === 0) {
      notes.push('Zero valid candles returned.');
    } else if (candles.length < 25) {
      notes.push(`Only ${candles.length} valid bars available (minimum 25 required for EMA 21/strategy rules).`);
    }
    if (invalidOhlcCount > 0) {
      notes.push(`${invalidOhlcCount} candle(s) rejected for invalid OHLC bounds.`);
    }
    if (duplicateCount > 0) {
      notes.push(`${duplicateCount} duplicate timestamp(s) removed.`);
    }
    if (outOfOrderCount > 0) {
      notes.push(`${outOfOrderCount} out-of-order candle(s) detected.`);
    }
    if (gapCount > 0) {
      notes.push(`${gapCount} intra-session candle gap(s) detected.`);
    }
    if (staleData && dataAgeSec !== null) {
      notes.push(
        `Latest bar timestamp is ${dataAgeSec}s old (market may be closed/halted or feed delayed).`
      );
    }

    const valid = candles.length > 0 && outOfOrderCount === 0 && invalidOhlcCount === 0;
    let qualityTier: MarketDataValidationReport['qualityTier'] = 'HIGH';
    if (candles.length === 0 || outOfOrderCount > 0 || (invalidOhlcCount > 0 && candles.length < 25)) {
      qualityTier = 'INVALID';
    } else if (candles.length < 25 || invalidOhlcCount >= 3) {
      qualityTier = 'LOW';
    } else if (gapCount > 2 || staleData || invalidOhlcCount > 0) {
      qualityTier = 'ACCEPTABLE';
    }

    if (notes.length === 0) {
      notes.push(`${candles.length} chronological OHLCV bars passed integrity checks.`);
    }

    return {
      valid,
      qualityTier,
      totalCandles: candles.length + invalidOhlcCount,
      validCandles: candles.length,
      invalidOhlcCount,
      duplicateCount,
      gapCount,
      staleData,
      dataAgeSec,
      notes,
    };
  }
}
