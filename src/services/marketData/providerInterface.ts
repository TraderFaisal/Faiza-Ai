import type {
  MarketDataLatestQuote,
  MarketDataSourceClassification,
  MarketSymbolSearchResult,
  NormalizedOhlcvCandle,
  TradingMarketType,
  TwelveDataInterval,
} from '../../types/faiza.ts';

export const TWELVE_DATA_SUPPORTED_INTERVALS: readonly TwelveDataInterval[] = [
  '1min',
  '5min',
  '15min',
  '30min',
  '45min',
  '1h',
  '2h',
  '4h',
  '1day',
  '1week',
  '1month',
] as const;

const INTERVAL_MS_MAP: Record<TwelveDataInterval, number> = {
  '1min': 60_000,
  '5min': 5 * 60_000,
  '15min': 15 * 60_000,
  '30min': 30 * 60_000,
  '45min': 45 * 60_000,
  '1h': 60 * 60_000,
  '2h': 2 * 60 * 60_000,
  '4h': 4 * 60 * 60_000,
  '1day': 24 * 60 * 60_000,
  '1week': 7 * 24 * 60 * 60_000,
  '1month': 30 * 24 * 60 * 60_000,
};

export function isSupportedTwelveDataInterval(raw: string): raw is TwelveDataInterval {
  return (TWELVE_DATA_SUPPORTED_INTERVALS as readonly string[]).includes(raw);
}

/**
 * Validates requested timeframe strictly against Twelve Data's supported interval list.
 * Never silently substitutes an arbitrary fallback timeframe when the user specifies an invalid one.
 */
export function assertValidTwelveDataInterval(raw: string | undefined | null): TwelveDataInterval {
  const clean = (raw || '').trim();
  if (!clean) {
    throw new MarketDataError(
      'Timeframe interval is required.',
      400,
      'INVALID_INTERVAL',
      'ERROR'
    );
  }
  if (isSupportedTwelveDataInterval(clean)) {
    return clean;
  }

  // Provide helpful hint for common shorthand like "5m" -> "5min", without silently substituting
  const lower = clean.toLowerCase();
  const suggestionMap: Record<string, TwelveDataInterval> = {
    '1m': '1min',
    '5m': '5min',
    '15m': '15min',
    '30m': '30min',
    '45m': '45min',
    '60m': '1h',
    '1hr': '1h',
    '2hr': '2h',
    '4hr': '4h',
    '1d': '1day',
    '1w': '1week',
    '1mo': '1month',
  };
  const hint = suggestionMap[lower];
  throw new MarketDataError(
    `Unsupported interval "${clean}".${hint ? ` Did you mean "${hint}"?` : ''} Supported intervals: ${TWELVE_DATA_SUPPORTED_INTERVALS.join(', ')}.`,
    400,
    'INVALID_INTERVAL',
    'ERROR'
  );
}

/**
 * Normalizes UI shorthand (e.g. "5m", "15m", "1d") ONLY when an explicit UI mapper calls it,
 * returning null if it does not map cleanly to a Twelve Data interval.
 */
export function mapUiTimeframeToTwelveDataInterval(raw: string): TwelveDataInterval | null {
  const clean = (raw || '').trim().toLowerCase();
  if (isSupportedTwelveDataInterval(clean)) return clean;
  const map: Record<string, TwelveDataInterval> = {
    '1m': '1min',
    '5m': '5min',
    '15m': '15min',
    '30m': '30min',
    '45m': '45min',
    '60m': '1h',
    '1hr': '1h',
    '2hr': '2h',
    '4hr': '4h',
    '1d': '1day',
    'd1': '1day',
    '1w': '1week',
    'w1': '1week',
    '1mo': '1month',
    'mn1': '1month',
  };
  return map[clean] || null;
}

export function intervalToMs(interval: TwelveDataInterval): number {
  return INTERVAL_MS_MAP[interval];
}

export function isOtcSymbolOrLabel(raw: string): boolean {
  const upper = (raw || '').toUpperCase();
  return /(^|[\s(/\-_])OTC($|[\s)/\-_])|\(OTC\)|_OTC|-OTC/.test(upper);
}

export function classifyMarketSource(
  symbol: string,
  instrumentType?: string | null,
  fromExternalProvider = false
): MarketDataSourceClassification {
  const upper = (symbol || '').toUpperCase();
  if (isOtcSymbolOrLabel(upper)) return 'OTC';

  const typeLower = (instrumentType || '').toLowerCase();
  if (typeLower.includes('digital currency') || typeLower.includes('crypto')) return 'CRYPTO';
  if (typeLower.includes('physical currency') || typeLower.includes('forex')) {
    return fromExternalProvider ? 'FOREX_PROVIDER_DATA' : 'FOREX';
  }
  if (typeLower.includes('index') || typeLower.includes('indices')) return 'INDEX';
  if (typeLower.includes('commodity')) return 'COMMODITY';
  if (typeLower.includes('stock') || typeLower.includes('equity') || typeLower.includes('etf')) {
    return 'STOCK';
  }

  if (/BTC|ETH|SOL|XRP|BNB|DOGE|ADA|AVAX|DOT|LTC|USDT|USDC/.test(upper)) return 'CRYPTO';
  if (/XAU|XAG|WTI|BRENT|USOIL|UKOIL/.test(upper)) return 'COMMODITY';
  if (/SPX|NDX|NAS100|US30|DJI|DAX|FTSE|IXIC/.test(upper)) return 'INDEX';
  if (
    /^(EUR|GBP|USD|JPY|CHF|AUD|NZD|CAD)\/(EUR|GBP|USD|JPY|CHF|AUD|NZD|CAD)$/.test(upper) ||
    /^(EUR|GBP|USD|JPY|CHF|AUD|NZD|CAD)(EUR|GBP|USD|JPY|CHF|AUD|NZD|CAD)$/.test(upper)
  ) {
    return fromExternalProvider ? 'FOREX_PROVIDER_DATA' : 'FOREX';
  }
  if (/^[A-Z]{1,5}(\.[A-Z]{1,3})?$/.test(upper)) return 'STOCK';
  return 'UNKNOWN';
}

export function mapMarketClassificationToTradingType(
  c: MarketDataSourceClassification
): TradingMarketType {
  switch (c) {
    case 'FOREX':
    case 'FOREX_PROVIDER_DATA':
      return 'Forex';
    case 'OTC':
      return 'OTC';
    case 'CRYPTO':
      return 'Crypto';
    case 'STOCK':
      return 'Stocks';
    case 'INDEX':
      return 'Indices';
    case 'COMMODITY':
      return 'Commodities';
    default:
      return 'Unknown';
  }
}

export class MarketDataError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly feedState:
    | 'ERROR'
    | 'DISCONNECTED'
    | 'RATE_LIMITED'
    | 'DELAYED';

  constructor(
    message: string,
    statusCode = 400,
    code = 'MARKET_DATA_ERROR',
    feedState: 'ERROR' | 'DISCONNECTED' | 'RATE_LIMITED' | 'DELAYED' = 'ERROR'
  ) {
    super(message);
    this.name = 'MarketDataError';
    this.statusCode = statusCode;
    this.code = code;
    this.feedState = feedState;
  }
}

export interface ProviderTimeSeriesRequest {
  symbol: string;
  interval: TwelveDataInterval;
  outputsize: number;
  exchange?: string;
  timezone?: 'UTC';
  startDate?: string;
  endDate?: string;
}

export interface ProviderTimeSeriesResponse {
  symbol: string;
  interval: TwelveDataInterval;
  exchange: string | null;
  currencyBase: string | null;
  currencyQuote: string | null;
  instrumentType: string | null;
  candles: NormalizedOhlcvCandle[];
  rawCount: number;
  duplicateCount: number;
  invalidOhlcCount: number;
  fetchedAt: string;
}

export interface ProviderApiUsageInfo {
  currentUsage: number | null;
  planLimit: number | null;
  planCategory: string | null;
}

export interface MarketDataProvider {
  readonly name: 'Twelve Data';
  fetchCandles(
    apiKey: string,
    req: ProviderTimeSeriesRequest
  ): Promise<ProviderTimeSeriesResponse>;
  fetchLatest(
    apiKey: string,
    params: { symbol: string; interval: TwelveDataInterval; exchange?: string }
  ): Promise<Omit<MarketDataLatestQuote, 'cached' | 'dataAgeSec' | 'deliveryMode' | 'feedState'>>;
  searchSymbols(
    apiKey: string,
    params: { query: string; outputsize?: number }
  ): Promise<MarketSymbolSearchResult[]>;
  fetchApiUsage(apiKey: string): Promise<ProviderApiUsageInfo>;
}
