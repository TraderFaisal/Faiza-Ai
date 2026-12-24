import type { OhlcvCandle, TradingMarketRegime, TradingMarketType } from '../../types/faiza.ts';

export interface OhlcvDataQualityReport {
  valid: boolean;
  totalRows: number;
  gapsDetected: number;
  duplicateTimestamps: number;
  flatCandles: number;
  outlierSpikes: number;
  hasVolume: boolean;
  dataTimestamp: string;
  completenessLabel: string;
  consistencyLabel: string;
  notes: string[];
}

export function inferMarketType(asset: string, explicit?: TradingMarketType): TradingMarketType {
  if (explicit && explicit !== 'Unknown') return explicit;
  const s = (asset || '').toUpperCase();
  if (!s || /UNKNOWN|OHLCV ASSET/.test(s)) return 'Unknown';
  if (/\bOTC\b|\(OTC\)|_OTC|-OTC/.test(s)) return 'OTC';
  if (/BTC|ETH|SOL|XRP|BNB|DOGE|ADA|AVAX|USDT|USDC/.test(s)) return 'Crypto';
  if (/EUR|USD|GBP|JPY|CHF|AUD|NZD|CAD/.test(s) && !/XAU|XAG|NAS|SPX|US30/.test(s)) {
    return 'Forex';
  }
  if (/XAU|XAG|WTI|BRENT|OIL|GOLD|SILVER/.test(s)) return 'Commodities';
  if (/NAS100|US30|SPX|SP500|NDX|DAX|FTSE|NIFTY/.test(s)) return 'Indices';
  if (/AAPL|TSLA|NVDA|MSFT|AMZN|META|GOOG/.test(s)) return 'Stocks';
  return 'Unknown';
}

export function formatMarketRegimeLabel(regime: TradingMarketRegime): string {
  switch (regime) {
    case 'STRONG_BULLISH_TREND':
      return 'Strong Bullish Trend';
    case 'WEAK_BULLISH_TREND':
      return 'Weak Bullish Trend';
    case 'STRONG_BEARISH_TREND':
      return 'Strong Bearish Trend';
    case 'WEAK_BEARISH_TREND':
      return 'Weak Bearish Trend';
    case 'SIDEWAYS_RANGE':
      return 'Sideways / Range';
    case 'VOLATILITY_EXPANSION':
      return 'Volatility Expansion';
    case 'VOLATILITY_COMPRESSION':
      return 'Volatility Compression';
    case 'TRANSITION_UNCLEAR':
    default:
      return 'Transition / Unclear';
  }
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return 'N/A';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 0.1) return value.toFixed(6);
  if (abs < 20) return value.toFixed(5);
  if (abs < 500) return value.toFixed(3);
  return value.toFixed(2);
}

export function toNumericTimestamp(ts: number | string, fallbackIndex: number): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts < 1e12 ? ts * 1000 : ts;
  }
  if (typeof ts === 'string') {
    const trimmed = ts.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      return n < 1e12 ? n * 1000 : n;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallbackIndex * 60_000;
}

export function parseOhlcvInput(raw: string | OhlcvCandle[]): {
  candles: OhlcvCandle[];
  error?: string;
} {
  if (Array.isArray(raw)) {
    const cleaned = normalizeCandleArray(raw);
    if (cleaned.length === 0) {
      return { candles: [], error: 'Provided candle array has no valid OHLCV rows.' };
    }
    return { candles: cleaned };
  }

  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { candles: [], error: 'OHLCV input is empty.' };
  }

  // Attempt JSON parse first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { candles?: unknown[] }).candles)
          ? (parsed as { candles: unknown[] }).candles
          : parsed && typeof parsed === 'object' && Array.isArray((parsed as { data?: unknown[] }).data)
            ? (parsed as { data: unknown[] }).data
            : null;
      if (arr) {
        const cleaned = normalizeCandleArray(arr);
        if (cleaned.length === 0) {
          return { candles: [], error: 'JSON did not contain valid {open, high, low, close} candles.' };
        }
        return { candles: cleaned };
      }
    } catch {
      // fall through to CSV parser if invalid JSON
    }
  }

  // CSV / TSV parser: timestamp,open,high,low,close[,volume] OR open,high,low,close
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length < 2) {
    return { candles: [], error: 'Provide at least a few OHLCV rows (JSON array or CSV).' };
  }

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = lines[0].split(delimiter).map((c) => c.trim().toLowerCase());
  const hasHeader = firstCols.some((c) =>
    ['open', 'high', 'low', 'close', 'o', 'h', 'l', 'c', 'time', 'timestamp', 'date'].includes(c)
  );

  let idxTime = 0;
  let idxOpen = 1;
  let idxHigh = 2;
  let idxLow = 3;
  let idxClose = 4;
  let idxVol = 5;
  let startRow = 0;

  if (hasHeader) {
    startRow = 1;
    idxTime = firstCols.findIndex((c) => ['time', 'timestamp', 'date', 'datetime'].includes(c));
    idxOpen = firstCols.findIndex((c) => c === 'open' || c === 'o');
    idxHigh = firstCols.findIndex((c) => c === 'high' || c === 'h');
    idxLow = firstCols.findIndex((c) => c === 'low' || c === 'l');
    idxClose = firstCols.findIndex((c) => c === 'close' || c === 'c');
    idxVol = firstCols.findIndex((c) => c === 'volume' || c === 'vol' || c === 'v');
    if (idxOpen < 0 || idxHigh < 0 || idxLow < 0 || idxClose < 0) {
      return {
        candles: [],
        error: 'CSV header must include open, high, low, close columns.',
      };
    }
  } else if (firstCols.length === 4) {
    idxTime = -1;
    idxOpen = 0;
    idxHigh = 1;
    idxLow = 2;
    idxClose = 3;
    idxVol = -1;
  }

  const parsedCandles: OhlcvCandle[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    const open = Number(cols[idxOpen]);
    const high = Number(cols[idxHigh]);
    const low = Number(cols[idxLow]);
    const close = Number(cols[idxClose]);
    const volume = idxVol >= 0 && cols[idxVol] !== undefined ? Number(cols[idxVol]) : undefined;
    const ts =
      idxTime >= 0 && cols[idxTime]
        ? cols[idxTime]
        : new Date(Date.now() - (lines.length - i) * 60_000).toISOString();

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }

    parsedCandles.push({
      timestamp: ts,
      open,
      high: Math.max(high, open, close, low),
      low: Math.min(low, open, close, high),
      close,
      volume: volume !== undefined && Number.isFinite(volume) && volume >= 0 ? volume : undefined,
    });
  }

  if (parsedCandles.length === 0) {
    return { candles: [], error: 'No valid numerical OHLCV candles found in CSV input.' };
  }

  return { candles: parsedCandles.slice(-2000) };
}

function normalizeCandleArray(items: unknown[]): OhlcvCandle[] {
  const out: OhlcvCandle[] = [];
  for (let i = 0; i < items.length; i++) {
    const row = items[i] as Record<string, unknown> | null;
    if (!row || typeof row !== 'object') continue;
    const open = Number(row.open ?? row.o);
    const high = Number(row.high ?? row.h);
    const low = Number(row.low ?? row.l);
    const close = Number(row.close ?? row.c);
    const rawVol = row.volume ?? row.vol ?? row.v;
    const volume = rawVol !== undefined && rawVol !== null ? Number(rawVol) : undefined;
    const ts =
      typeof row.timestamp === 'number' || typeof row.timestamp === 'string'
        ? row.timestamp
        : typeof row.time === 'number' || typeof row.time === 'string'
          ? row.time
          : i * 60_000;

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }

    out.push({
      timestamp: ts,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume: volume !== undefined && Number.isFinite(volume) && volume >= 0 ? volume : undefined,
    });
  }
  return out.slice(-2000);
}

export function inspectOhlcvDataQuality(candles: OhlcvCandle[]): OhlcvDataQualityReport {
  const notes: string[] = [];
  if (candles.length === 0) {
    return {
      valid: false,
      totalRows: 0,
      gapsDetected: 0,
      duplicateTimestamps: 0,
      flatCandles: 0,
      outlierSpikes: 0,
      hasVolume: false,
      dataTimestamp: 'Unavailable',
      completenessLabel: '0 candles (incomplete)',
      consistencyLabel: 'No data supplied',
      notes: ['No valid candle rows provided.'],
    };
  }

  let flatCandles = 0;
  let duplicateTimestamps = 0;
  let gapsDetected = 0;
  let outlierSpikes = 0;
  let nonZeroVolumeCount = 0;

  const timestamps = candles.map((c, idx) => toNumericTimestamp(c.timestamp, idx));
  const deltas: number[] = [];
  for (let i = 1; i < timestamps.length; i++) {
    const d = timestamps[i] - timestamps[i - 1];
    if (d === 0) duplicateTimestamps++;
    else if (d > 0) deltas.push(d);
  }
  const sortedDeltas = [...deltas].sort((a, b) => a - b);
  const medianDelta = sortedDeltas.length > 0 ? sortedDeltas[Math.floor(sortedDeltas.length / 2)] : 60_000;

  for (let i = 1; i < timestamps.length; i++) {
    const d = timestamps[i] - timestamps[i - 1];
    if (medianDelta > 0 && d > medianDelta * 2.5) {
      gapsDetected++;
    }
  }

  const ranges: number[] = [];
  for (const c of candles) {
    const range = c.high - c.low;
    ranges.push(range);
    if (range === 0) flatCandles++;
    if (typeof c.volume === 'number' && c.volume > 0) nonZeroVolumeCount++;
  }

  const sortedRanges = [...ranges].sort((a, b) => a - b);
  const medianRange = sortedRanges[Math.floor(sortedRanges.length / 2)] || 0;
  if (medianRange > 0) {
    for (const r of ranges) {
      if (r > medianRange * 5.5) outlierSpikes++;
    }
  }

  const hasVolume = nonZeroVolumeCount >= Math.max(5, Math.floor(candles.length * 0.5));
  if (candles.length < 25) {
    notes.push(`Only ${candles.length} candles supplied — EMA 21 & swing context have limited history.`);
  }
  if (gapsDetected > 0) notes.push(`${gapsDetected} timestamp gap(s) detected.`);
  if (duplicateTimestamps > 0) notes.push(`${duplicateTimestamps} duplicate timestamp(s) detected.`);
  if (flatCandles > candles.length * 0.25) {
    notes.push(`${flatCandles} flat zero-range candles detected (low liquidity / stale feed).`);
  }
  if (outlierSpikes > 0) {
    notes.push(`${outlierSpikes} extreme volatility spike(s) (>5.5x median range).`);
  }
  if (notes.length === 0) {
    notes.push('Verified OHLCV sequence with consistent spacing and clean price bounds.');
  }

  const rawLastTs = candles[candles.length - 1]?.timestamp;
  const lastTsStr =
    typeof rawLastTs === 'string' && rawLastTs.trim()
      ? rawLastTs.trim()
      : new Date(timestamps[timestamps.length - 1]).toISOString();

  const completenessLabel =
    candles.length >= 60
      ? `Complete (${candles.length} bars)`
      : candles.length >= 25
        ? `Adequate (${candles.length} bars; 60+ preferred)`
        : `Incomplete (${candles.length} bars < 25 minimum)`;

  const consistencyLabel =
    gapsDetected === 0 && duplicateTimestamps === 0 && flatCandles <= candles.length * 0.15
      ? 'Consistent timestamps & continuous OHLC bounds'
      : `Anomalies (${gapsDetected} gaps, ${duplicateTimestamps} duplicates, ${flatCandles} flat bars)`;

  return {
    valid: candles.length >= 25 && flatCandles < candles.length * 0.6,
    totalRows: candles.length,
    gapsDetected,
    duplicateTimestamps,
    flatCandles,
    outlierSpikes,
    hasVolume,
    dataTimestamp: lastTsStr,
    completenessLabel,
    consistencyLabel,
    notes,
  };
}

export function calculateEMA(values: number[], period: number): Array<number | null> {
  if (values.length === 0 || period <= 0) return [];
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let ema = sum / period;
  out[period - 1] = ema;
  const k = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function calculateRSI(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function calculateATR(candles: OhlcvCandle[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trs.push(tr);
  }

  let atr = trs.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = atr;
  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = atr;
  }
  return out;
}

export interface MacdResult {
  macd: Array<number | null>;
  signal: Array<number | null>;
  histogram: Array<number | null>;
}

/** Standard MACD (12, 26, 9) computed purely from closing prices. */
export function calculateMACD(
  closes: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdResult {
  const len = closes.length;
  const macd: Array<number | null> = new Array(len).fill(null);
  const signal: Array<number | null> = new Array(len).fill(null);
  const histogram: Array<number | null> = new Array(len).fill(null);
  if (len < slowPeriod) return { macd, signal, histogram };

  const fastEma = calculateEMA(closes, fastPeriod);
  const slowEma = calculateEMA(closes, slowPeriod);

  const validMacd: number[] = [];
  const validIndices: number[] = [];
  for (let i = 0; i < len; i++) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      const m = (fastEma[i] as number) - (slowEma[i] as number);
      macd[i] = m;
      validMacd.push(m);
      validIndices.push(i);
    }
  }

  const sigEma = calculateEMA(validMacd, signalPeriod);
  for (let j = 0; j < sigEma.length; j++) {
    const idx = validIndices[j];
    const s = sigEma[j];
    if (s !== null && macd[idx] !== null) {
      signal[idx] = s;
      histogram[idx] = (macd[idx] as number) - s;
    }
  }
  return { macd, signal, histogram };
}

export interface BollingerBandsResult {
  upper: Array<number | null>;
  middle: Array<number | null>;
  lower: Array<number | null>;
  bandwidthPct: Array<number | null>;
  percentB: Array<number | null>;
}

/** Bollinger Bands (20, 2) with bandwidth percentage and %B position. */
export function calculateBollingerBands(
  closes: number[],
  period = 20,
  stdDevMult = 2
): BollingerBandsResult {
  const len = closes.length;
  const upper: Array<number | null> = new Array(len).fill(null);
  const middle: Array<number | null> = new Array(len).fill(null);
  const lower: Array<number | null> = new Array(len).fill(null);
  const bandwidthPct: Array<number | null> = new Array(len).fill(null);
  const percentB: Array<number | null> = new Array(len).fill(null);
  if (len < period) return { upper, middle, lower, bandwidthPct, percentB };

  for (let i = period - 1; i < len; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += closes[j];
    const mean = sum / period;
    let varSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = closes[j] - mean;
      varSum += diff * diff;
    }
    const sd = Math.sqrt(varSum / period);
    const up = mean + stdDevMult * sd;
    const lo = mean - stdDevMult * sd;
    middle[i] = mean;
    upper[i] = up;
    lower[i] = lo;
    bandwidthPct[i] = mean > 0 ? ((up - lo) / mean) * 100 : null;
    percentB[i] = up - lo > 1e-12 ? (closes[i] - lo) / (up - lo) : 0.5;
  }
  return { upper, middle, lower, bandwidthPct, percentB };
}

export interface StochasticResult {
  k: Array<number | null>;
  d: Array<number | null>;
}

/** Slow-smoothed Stochastic Oscillator (14, 3). */
export function calculateStochastic(
  candles: OhlcvCandle[],
  kPeriod = 14,
  dPeriod = 3
): StochasticResult {
  const len = candles.length;
  const k: Array<number | null> = new Array(len).fill(null);
  const d: Array<number | null> = new Array(len).fill(null);
  if (len < kPeriod) return { k, d };

  for (let i = kPeriod - 1; i < len; i++) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > highest) highest = candles[j].high;
      if (candles[j].low < lowest) lowest = candles[j].low;
    }
    const span = highest - lowest;
    k[i] = span <= 1e-12 ? 50 : ((candles[i].close - lowest) / span) * 100;
  }

  for (let i = kPeriod - 1 + dPeriod - 1; i < len; i++) {
    let sum = 0;
    let count = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) {
      if (k[j] !== null) {
        sum += k[j] as number;
        count += 1;
      }
    }
    if (count === dPeriod) d[i] = sum / dPeriod;
  }
  return { k, d };
}

/** Wilder Average Directional Index (ADX 14) measuring trend strength (0–100). */
export function calculateADX(candles: OhlcvCandle[], period = 14): Array<number | null> {
  const len = candles.length;
  const out: Array<number | null> = new Array(len).fill(null);
  if (len < period * 2 + 1) return out;

  const tr: number[] = [0];
  const plusDm: number[] = [0];
  const minusDm: number[] = [0];

  for (let i = 1; i < len; i++) {
    const curr = candles[i];
    const prev = candles[i - 1];
    const upMove = curr.high - prev.high;
    const downMove = prev.low - curr.low;
    plusDm.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDm.push(downMove > upMove && downMove > 0 ? downMove : 0);
    tr.push(
      Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prev.close),
        Math.abs(curr.low - prev.close)
      )
    );
  }

  let smoothTr = 0;
  let smoothPlus = 0;
  let smoothMinus = 0;
  for (let i = 1; i <= period; i++) {
    smoothTr += tr[i];
    smoothPlus += plusDm[i];
    smoothMinus += minusDm[i];
  }

  const dxValues: number[] = [];
  const dxIndices: number[] = [];
  const calcDx = (sTr: number, sP: number, sM: number) => {
    if (sTr <= 1e-12) return 0;
    const pDi = (sP / sTr) * 100;
    const mDi = (sM / sTr) * 100;
    const sum = pDi + mDi;
    return sum <= 1e-12 ? 0 : (Math.abs(pDi - mDi) / sum) * 100;
  };

  dxValues.push(calcDx(smoothTr, smoothPlus, smoothMinus));
  dxIndices.push(period);

  for (let i = period + 1; i < len; i++) {
    smoothTr = smoothTr - smoothTr / period + tr[i];
    smoothPlus = smoothPlus - smoothPlus / period + plusDm[i];
    smoothMinus = smoothMinus - smoothMinus / period + minusDm[i];
    dxValues.push(calcDx(smoothTr, smoothPlus, smoothMinus));
    dxIndices.push(i);
  }

  if (dxValues.length < period) return out;
  let adx = dxValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[dxIndices[period - 1]] = adx;
  for (let j = period; j < dxValues.length; j++) {
    adx = (adx * (period - 1) + dxValues[j]) / period;
    out[dxIndices[j]] = adx;
  }
  return out;
}

