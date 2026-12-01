import type {
  MarketSymbolSearchResult,
  NormalizedOhlcvCandle,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import {
  classifyMarketSource,
  intervalToMs,
  isOtcSymbolOrLabel,
} from './providerInterface.ts';

const FX_CODES = new Set(['EUR', 'GBP', 'USD', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD', 'XAU', 'XAG']);

export interface RawTwelveDataCandle {
  datetime?: unknown;
  open?: unknown;
  high?: unknown;
  low?: unknown;
  close?: unknown;
  volume?: unknown;
}

export interface RawTwelveDataSymbolItem {
  symbol?: unknown;
  instrument_name?: unknown;
  exchange?: unknown;
  mic_code?: unknown;
  instrument_type?: unknown;
  country?: unknown;
  currency?: unknown;
  currency_base?: unknown;
  currency_quote?: unknown;
}

export class MarketDataNormalizer {
  /**
   * Normalizes user-entered symbol cleanly.
   * Preserves slashes/tickers (AAPL, BTC/USD, EUR/USD).
   * Converts compact 6-char FX pairs (EURUSD -> EUR/USD) only when both halves are standard FX codes
   * and preserves OTC markers so OTC safety checks trigger accurately.
   */
  static normalizeSymbol(raw: string): string {
    const trimmed = (raw || '').trim().replace(/\s+/g, ' ');
    if (!trimmed) return '';
    if (isOtcSymbolOrLabel(trimmed)) {
      return trimmed.toUpperCase();
    }
    const upper = trimmed.toUpperCase();
    if (!upper.includes('/') && /^[A-Z]{6}$/.test(upper)) {
      const base = upper.slice(0, 3);
      const quote = upper.slice(3, 6);
      if (FX_CODES.has(base) && FX_CODES.has(quote)) {
        return `${base}/${quote}`;
      }
    }
    return upper;
  }

  /**
   * Converts Twelve Data datetime string (UTC) or epoch into UTC epoch ms + ISO-8601 string.
   */
  static normalizeTimestamp(raw: unknown): { timestamp: number; datetime: string } | null {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const ms = raw < 1e12 ? raw * 1000 : raw;
      const d = new Date(ms);
      return Number.isFinite(d.getTime()) ? { timestamp: ms, datetime: d.toISOString() } : null;
    }
    if (typeof raw !== 'string') return null;
    const s = raw.trim();
    if (!s) return null;

    if (/^\d+(\.\d+)?$/.test(s)) {
      const n = Number(s);
      const ms = n < 1e12 ? n * 1000 : n;
      const d = new Date(ms);
      return Number.isFinite(d.getTime()) ? { timestamp: ms, datetime: d.toISOString() } : null;
    }

    // Twelve Data UTC datetime formats: "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD" or ISO
    let isoCandidate = s;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
      isoCandidate = s.replace(' ', 'T') + 'Z';
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      isoCandidate = `${s}T00:00:00Z`;
    } else if (
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)
    ) {
      isoCandidate = `${s}Z`;
    }

    const parsed = Date.parse(isoCandidate);
    if (!Number.isFinite(parsed)) return null;
    return {
      timestamp: parsed,
      datetime: new Date(parsed).toISOString(),
    };
  }

  /**
   * Converts raw provider OHLCV rows into strictly ascending, deduplicated NormalizedOhlcvCandle[].
   * Note: Invalid OHLC relations (e.g., high < open) are counted and NOT silently rewritten.
   */
  static normalizeCandles(
    rawValues: RawTwelveDataCandle[],
    interval: TwelveDataInterval,
    nowMs = Date.now()
  ): {
    candles: NormalizedOhlcvCandle[];
    duplicateCount: number;
    invalidOhlcCount: number;
    rawCount: number;
  } {
    const intervalMs = intervalToMs(interval);
    const byTimestamp = new Map<number, NormalizedOhlcvCandle>();
    let duplicateCount = 0;
    let invalidOhlcCount = 0;

    for (const row of rawValues) {
      if (!row || typeof row !== 'object') {
        invalidOhlcCount++;
        continue;
      }

      const ts = MarketDataNormalizer.normalizeTimestamp(row.datetime);
      if (!ts) {
        invalidOhlcCount++;
        continue;
      }

      const open = Number(row.open);
      const high = Number(row.high);
      const low = Number(row.low);
      const close = Number(row.close);

      const rawVol = row.volume;
      let volume: number | null = null;
      if (rawVol !== undefined && rawVol !== null && String(rawVol).trim() !== '') {
        const parsedVol = Number(rawVol);
        volume = Number.isFinite(parsedVol) && parsedVol >= 0 ? parsedVol : null;
      }

      const finitePositive =
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(low) &&
        Number.isFinite(close) &&
        open > 0 &&
        high > 0 &&
        low > 0 &&
        close > 0;

      const validOhlcBounds =
        finitePositive &&
        high >= Math.max(open, close) &&
        low <= Math.min(open, close) &&
        high >= low;

      if (!validOhlcBounds) {
        invalidOhlcCount++;
        continue;
      }

      if (byTimestamp.has(ts.timestamp)) {
        duplicateCount++;
      }

      const isClosed = nowMs >= ts.timestamp + intervalMs;

      byTimestamp.set(ts.timestamp, {
        timestamp: ts.timestamp,
        datetime: ts.datetime,
        open,
        high,
        low,
        close,
        volume,
        isClosed,
      });
    }

    const candles = Array.from(byTimestamp.values()).sort((a, b) => a.timestamp - b.timestamp);

    return {
      candles,
      duplicateCount,
      invalidOhlcCount,
      rawCount: rawValues.length,
    };
  }

  static normalizeSearchResults(items: RawTwelveDataSymbolItem[]): MarketSymbolSearchResult[] {
    const results: MarketSymbolSearchResult[] = [];
    const seen = new Set<string>();

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const symbol = String(item.symbol || '').trim();
      if (!symbol) continue;
      const exchange = String(item.exchange || '').trim();
      const instrumentType = String(item.instrument_type || 'Unknown').trim();
      const dedupeKey = `${symbol}|${exchange}|${instrumentType}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      results.push({
        symbol,
        instrumentName: String(item.instrument_name || symbol).trim(),
        exchange,
        micCode: item.mic_code ? String(item.mic_code).trim() : undefined,
        instrumentType,
        marketClassification: classifyMarketSource(symbol, instrumentType, true),
        country: item.country ? String(item.country).trim() : undefined,
        currency: item.currency ? String(item.currency).trim() : undefined,
        currencyBase: item.currency_base ? String(item.currency_base).trim() : undefined,
        currencyQuote: item.currency_quote ? String(item.currency_quote).trim() : undefined,
      });
    }

    return results;
  }
}
