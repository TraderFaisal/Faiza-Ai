import type {
  MarketDataLatestQuote,
  MarketSymbolSearchResult,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import {
  MarketDataNormalizer,
  type RawTwelveDataCandle,
  type RawTwelveDataSymbolItem,
} from './normalizer.ts';
import {
  classifyMarketSource,
  MarketDataError,
  type MarketDataProvider,
  type ProviderApiUsageInfo,
  type ProviderTimeSeriesRequest,
  type ProviderTimeSeriesResponse,
} from './providerInterface.ts';

const DEFAULT_BASE_URL = 'https://api.twelvedata.com';

export interface TwelveDataProviderOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retryCount?: number;
}

interface TwelveDataMeta {
  symbol?: string;
  interval?: string;
  currency?: string;
  currency_base?: string;
  currency_quote?: string;
  exchange?: string;
  exchange_timezone?: string;
  mic_code?: string;
  type?: string;
}

interface TwelveDataTimeSeriesJson {
  status?: string;
  code?: number;
  message?: string;
  meta?: TwelveDataMeta;
  values?: RawTwelveDataCandle[];
}

interface TwelveDataQuoteJson {
  status?: string;
  code?: number;
  message?: string;
  symbol?: string;
  name?: string;
  exchange?: string;
  currency?: string;
  datetime?: string;
  timestamp?: number;
  open?: string | number;
  high?: string | number;
  low?: string | number;
  close?: string | number;
  volume?: string | number;
  previous_close?: string | number;
  change?: string | number;
  percent_change?: string | number;
  is_market_open?: boolean;
}

interface TwelveDataPriceJson {
  status?: string;
  code?: number;
  message?: string;
  price?: string | number;
}

interface TwelveDataSymbolSearchJson {
  status?: string;
  code?: number;
  message?: string;
  data?: RawTwelveDataSymbolItem[];
}

interface TwelveDataUsageJson {
  status?: string;
  code?: number;
  message?: string;
  timestamp?: string;
  current_usage?: number;
  plan_limit?: number;
  plan_category?: string;
}

function sanitizeUpstreamMessage(rawMsg: string, apiKey: string): string {
  let msg = rawMsg || 'Upstream market data error.';
  if (apiKey && apiKey.length >= 4) {
    msg = msg.split(apiKey).join('[REDACTED]');
  }
  return msg.replace(/apikey=[^\s&]+/gi, 'apikey=[REDACTED]').slice(0, 320);
}

function mapTwelveDataError(
  httpStatus: number,
  bodyCode: number | undefined,
  rawMessage: string | undefined,
  apiKey: string
): MarketDataError {
  const code = bodyCode || httpStatus;
  const cleanMsg = sanitizeUpstreamMessage(rawMessage || '', apiKey);
  const lower = cleanMsg.toLowerCase();

  if (code === 401 || code === 403 || lower.includes('apikey') || lower.includes('api key')) {
    return new MarketDataError(
      'Twelve Data API key is invalid, unauthorized, or missing plan access for this request.',
      401,
      'TWELVE_DATA_UNAUTHORIZED',
      'ERROR'
    );
  }
  if (code === 429 || lower.includes('run out of api credits') || lower.includes('rate limit')) {
    return new MarketDataError(
      'Twelve Data API rate limit / credit quota reached. Please wait briefly or increase cache duration.',
      429,
      'TWELVE_DATA_RATE_LIMITED',
      'RATE_LIMITED'
    );
  }
  if (code === 404 || lower.includes('symbol or figi') || lower.includes('not found') || lower.includes('no data')) {
    return new MarketDataError(
      cleanMsg || 'Symbol or requested market data interval was not found on Twelve Data.',
      404,
      'TWELVE_DATA_NOT_FOUND',
      'ERROR'
    );
  }
  if (code === 400 || code === 414) {
    return new MarketDataError(
      cleanMsg || 'Invalid market data parameters sent to Twelve Data.',
      400,
      'TWELVE_DATA_BAD_REQUEST',
      'ERROR'
    );
  }
  return new MarketDataError(
    cleanMsg || `Twelve Data upstream error (HTTP ${code}).`,
    httpStatus >= 400 ? httpStatus : 502,
    'TWELVE_DATA_UPSTREAM_ERROR',
    'ERROR'
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TwelveDataProvider implements MarketDataProvider {
  public readonly name = 'Twelve Data' as const;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private defaultTimeoutMs: number;
  private defaultRetryCount: number;

  constructor(options: TwelveDataProviderOptions = {}) {
    this.baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl || fetch;
    this.defaultTimeoutMs = options.timeoutMs ?? 12_000;
    this.defaultRetryCount = options.retryCount ?? 1;
  }

  public configureRuntime(timeoutMs: number, retryCount: number) {
    this.defaultTimeoutMs = Math.max(3000, Math.min(30_000, timeoutMs));
    this.defaultRetryCount = Math.max(0, Math.min(3, retryCount));
  }

  private async requestJson<T extends { status?: string; code?: number; message?: string }>(
    path: string,
    params: Record<string, string | number | undefined>,
    apiKey: string
  ): Promise<T> {
    if (!apiKey || !apiKey.trim()) {
      throw new MarketDataError(
        'TWELVE_DATA_API_KEY is not configured on the server.',
        503,
        'TWELVE_DATA_NOT_CONFIGURED',
        'DISCONNECTED'
      );
    }

    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v).trim());
      }
    }
    const url = `${this.baseUrl}${path}?${qs.toString()}`;
    const maxAttempts = 1 + this.defaultRetryCount;

    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const resp = await this.fetchImpl(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            // Header auth keeps API key out of URLs and HTTP access logs
            Authorization: `apikey ${apiKey.trim()}`,
          },
          signal: AbortSignal.timeout(this.defaultTimeoutMs),
        });

        let payload: T;
        try {
          payload = (await resp.json()) as T;
        } catch {
          throw new MarketDataError(
            `Twelve Data returned malformed JSON (HTTP ${resp.status}).`,
            502,
            'TWELVE_DATA_INVALID_JSON',
            'ERROR'
          );
        }

        if (!resp.ok || payload.status === 'error') {
          const err = mapTwelveDataError(resp.status, payload.code, payload.message, apiKey);
          const isTransient = err.statusCode >= 500 || err.statusCode === 429;
          if (isTransient && attempt < maxAttempts) {
            await sleep(450 * attempt);
            continue;
          }
          throw err;
        }

        return payload;
      } catch (err) {
        lastErr = err;
        if (err instanceof MarketDataError) {
          if ((err.statusCode >= 500 || err.statusCode === 429) && attempt < maxAttempts) {
            await sleep(450 * attempt);
            continue;
          }
          throw err;
        }

        const errName = (err as { name?: string })?.name || '';
        const errMsg = sanitizeUpstreamMessage(
          err instanceof Error ? err.message : String(err),
          apiKey
        );
        const isTimeout = errName === 'TimeoutError' || errName === 'AbortError' || /timeout|aborted/i.test(errMsg);
        if (attempt < maxAttempts) {
          await sleep(450 * attempt);
          continue;
        }
        throw new MarketDataError(
          isTimeout
            ? `Twelve Data request timed out after ${this.defaultTimeoutMs}ms.`
            : `Network error connecting to Twelve Data: ${errMsg}`,
          isTimeout ? 504 : 502,
          isTimeout ? 'TWELVE_DATA_TIMEOUT' : 'TWELVE_DATA_NETWORK_ERROR',
          isTimeout ? 'DELAYED' : 'ERROR'
        );
      }
    }

    throw lastErr instanceof Error
      ? lastErr
      : new MarketDataError('Twelve Data request failed.', 502, 'TWELVE_DATA_FAILED', 'ERROR');
  }

  public async fetchCandles(
    apiKey: string,
    req: ProviderTimeSeriesRequest
  ): Promise<ProviderTimeSeriesResponse> {
    const json = await this.requestJson<TwelveDataTimeSeriesJson>(
      '/time_series',
      {
        symbol: req.symbol,
        interval: req.interval,
        outputsize: req.outputsize,
        order: 'asc',
        timezone: req.timezone || 'UTC',
        exchange: req.exchange,
        start_date: req.startDate,
        end_date: req.endDate,
      },
      apiKey
    );

    const rawValues = Array.isArray(json.values) ? json.values : [];
    const normalized = MarketDataNormalizer.normalizeCandles(rawValues, req.interval);

    if (rawValues.length === 0) {
      throw new MarketDataError(
        `Twelve Data returned 0 candles for ${req.symbol} (${req.interval}). Market may be closed or symbol/exchange invalid.`,
        404,
        'TWELVE_DATA_EMPTY_SERIES',
        'ERROR'
      );
    }

    return {
      symbol: json.meta?.symbol || req.symbol,
      interval: (json.meta?.interval as TwelveDataInterval) || req.interval,
      exchange: json.meta?.exchange || req.exchange || null,
      currencyBase: json.meta?.currency_base || null,
      currencyQuote: json.meta?.currency_quote || json.meta?.currency || null,
      instrumentType: json.meta?.type || null,
      candles: normalized.candles,
      rawCount: normalized.rawCount,
      duplicateCount: normalized.duplicateCount,
      invalidOhlcCount: normalized.invalidOhlcCount,
      fetchedAt: new Date().toISOString(),
    };
  }

  public async fetchLatest(
    apiKey: string,
    params: { symbol: string; interval: TwelveDataInterval; exchange?: string }
  ): Promise<Omit<MarketDataLatestQuote, 'cached' | 'dataAgeSec' | 'deliveryMode' | 'feedState'>> {
    // Request both /quote (OHLC + market open flag) and fallback gracefully to /price if quote lacks close
    const quote = await this.requestJson<TwelveDataQuoteJson>(
      '/quote',
      {
        symbol: params.symbol,
        interval: params.interval,
        timezone: 'UTC',
        exchange: params.exchange,
      },
      apiKey
    );

    let price = Number(quote.close);
    if (!Number.isFinite(price) || price <= 0) {
      const priceResp = await this.requestJson<TwelveDataPriceJson>(
        '/price',
        {
          symbol: params.symbol,
          exchange: params.exchange,
        },
        apiKey
      );
      price = Number(priceResp.price);
    }

    if (!Number.isFinite(price) || price <= 0) {
      throw new MarketDataError(
        `Twelve Data returned no valid latest price for ${params.symbol}.`,
        502,
        'TWELVE_DATA_INVALID_PRICE',
        'ERROR'
      );
    }

    const tsObj =
      MarketDataNormalizer.normalizeTimestamp(quote.timestamp ?? quote.datetime) || {
        timestamp: Date.now(),
        datetime: new Date().toISOString(),
      };

    const toOptNum = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    return {
      provider: 'Twelve Data',
      symbol: quote.symbol || params.symbol,
      interval: params.interval,
      price,
      timestamp: tsObj.timestamp,
      datetime: tsObj.datetime,
      open: toOptNum(quote.open),
      high: toOptNum(quote.high),
      low: toOptNum(quote.low),
      close: toOptNum(quote.close) ?? price,
      previousClose: toOptNum(quote.previous_close),
      change: toOptNum(quote.change),
      percentChange: toOptNum(quote.percent_change),
      volume: toOptNum(quote.volume),
      exchange: quote.exchange || params.exchange || null,
      currency: quote.currency || null,
      isMarketOpen: typeof quote.is_market_open === 'boolean' ? quote.is_market_open : null,
      marketClassification: classifyMarketSource(quote.symbol || params.symbol, null, true),
      fetchedAt: new Date().toISOString(),
    };
  }

  public async searchSymbols(
    apiKey: string,
    params: { query: string; outputsize?: number }
  ): Promise<MarketSymbolSearchResult[]> {
    const json = await this.requestJson<TwelveDataSymbolSearchJson>(
      '/symbol_search',
      {
        symbol: params.query,
        outputsize: Math.min(50, Math.max(5, params.outputsize ?? 25)),
      },
      apiKey
    );
    const items = Array.isArray(json.data) ? json.data : [];
    return MarketDataNormalizer.normalizeSearchResults(items);
  }

  public async fetchApiUsage(apiKey: string): Promise<ProviderApiUsageInfo> {
    try {
      const json = await this.requestJson<TwelveDataUsageJson>('/api_usage', {}, apiKey);
      return {
        currentUsage: typeof json.current_usage === 'number' ? json.current_usage : null,
        planLimit: typeof json.plan_limit === 'number' ? json.plan_limit : null,
        planCategory: typeof json.plan_category === 'string' ? json.plan_category : null,
      };
    } catch {
      return {
        currentUsage: null,
        planLimit: null,
        planCategory: null,
      };
    }
  }
}
