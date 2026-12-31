import { asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { managedApiKeys, systemSettings } from '../../db/schema.ts';
import {
  decryptApiKey,
  getApiKeyControls,
  isProviderControlEnabled,
  maskApiKey,
  resolveUnifiedProviderKey,
} from '../gemini/apiKeyManager.ts';
import { getDecryptedVaultSecretSync } from '../admin/runtimeSecretsVault.ts';
import type {
  MarketDataConfigSettings,
  MarketDataFeedState,
  MarketDataLatestQuote,
  MarketDataProviderStatus,
  MarketDataSeriesResult,
  MarketSymbolSearchResult,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import { MarketDataNormalizer } from './normalizer.ts';
import {
  assertValidTwelveDataInterval,
  classifyMarketSource,
  isOtcSymbolOrLabel,
  MarketDataError,
  TWELVE_DATA_SUPPORTED_INTERVALS,
  type MarketDataProvider,
  type ProviderApiUsageInfo,
} from './providerInterface.ts';
import { TwelveDataProvider } from './twelveDataProvider.ts';
import { MarketDataValidator } from './validator.ts';

const MARKET_DATA_CONFIG_KEY = 'market_data_config';

export function getDefaultMarketDataConfig(): MarketDataConfigSettings {
  const envSymbol = (process.env.TWELVE_DATA_DEFAULT_SYMBOL || 'EUR/USD').trim() || 'EUR/USD';
  const envIntervalRaw = (process.env.TWELVE_DATA_DEFAULT_INTERVAL || '5min').trim();
  const envInterval: TwelveDataInterval = (
    TWELVE_DATA_SUPPORTED_INTERVALS as readonly string[]
  ).includes(envIntervalRaw)
    ? (envIntervalRaw as TwelveDataInterval)
    : '5min';

  const envTtl = Number(process.env.TWELVE_DATA_CACHE_TTL_SEC);
  const envRefresh = Number(process.env.TWELVE_DATA_REFRESH_SEC);

  return {
    provider: 'twelvedata',
    defaultSymbol: envSymbol,
    defaultInterval: envInterval,
    defaultOutputSize: 120,
    cacheDurationSec: Number.isFinite(envTtl) && envTtl >= 5 && envTtl <= 3600 ? Math.round(envTtl) : 30,
    requestTimeoutMs: 12_000,
    retryCount: 1,
    refreshIntervalSec:
      Number.isFinite(envRefresh) && envRefresh >= 5 && envRefresh <= 600
        ? Math.round(envRefresh)
        : 15,
    maxRequestsPerMinute: 40,
    staleThresholdMultiplier: 4,
  };
}

interface CacheEntry<T> {
  value: T;
  storedAtMs: number;
  expiresAtMs: number;
}

export class MarketDataService {
  private readonly provider: MarketDataProvider;
  private readonly customResolveKey?: () => Promise<{
    apiKey: string | null;
    source: 'ENV' | 'ADMIN_VAULT' | 'NONE';
    masked: string | null;
  }>;

  private configCache: { value: MarketDataConfigSettings; loadedAtMs: number } | null = null;
  private configInFlight: Promise<MarketDataConfigSettings> | null = null;
  private readonly seriesCache = new Map<string, CacheEntry<MarketDataSeriesResult>>();
  private readonly latestCache = new Map<string, CacheEntry<MarketDataLatestQuote>>();
  private readonly searchCache = new Map<string, CacheEntry<MarketSymbolSearchResult[]>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly requestTimestampsMs: number[] = [];

  private cacheHits = 0;
  private cacheMisses = 0;
  private inFlightDeduped = 0;
  private lastSuccessfulFetchAt: string | null = null;
  private lastError: string | null = null;
  private lastFeedState: MarketDataFeedState = 'DISCONNECTED';
  private lastUsageInfo: ProviderApiUsageInfo = {
    currentUsage: null,
    planLimit: null,
    planCategory: null,
  };

  constructor(options?: {
    provider?: MarketDataProvider;
    resolveKey?: () => Promise<{
      apiKey: string | null;
      source: 'ENV' | 'ADMIN_VAULT' | 'NONE';
      masked: string | null;
    }>;
  }) {
    this.provider = options?.provider || new TwelveDataProvider();
    this.customResolveKey = options?.resolveKey;
  }

  public async getConfig(forceRefresh = false): Promise<MarketDataConfigSettings> {
    const defaults = getDefaultMarketDataConfig();
    if (!forceRefresh && this.configCache && Date.now() - this.configCache.loadedAtMs < 30_000) {
      return this.configCache.value;
    }
    if (!forceRefresh && this.configInFlight) {
      return this.configInFlight;
    }
    const loader = (async () => {
      try {
        const [row] = await db
          .select()
          .from(systemSettings)
          .where(eq(systemSettings.key, MARKET_DATA_CONFIG_KEY))
          .limit(1);
        const raw = (row?.value || {}) as Partial<MarketDataConfigSettings>;
        const merged: MarketDataConfigSettings = {
          ...defaults,
          defaultSymbol:
            typeof raw.defaultSymbol === 'string' && raw.defaultSymbol.trim()
              ? MarketDataNormalizer.normalizeSymbol(raw.defaultSymbol)
              : defaults.defaultSymbol,
          defaultInterval:
            typeof raw.defaultInterval === 'string' &&
            (TWELVE_DATA_SUPPORTED_INTERVALS as readonly string[]).includes(raw.defaultInterval)
              ? (raw.defaultInterval as TwelveDataInterval)
              : defaults.defaultInterval,
          defaultOutputSize:
            typeof raw.defaultOutputSize === 'number' &&
            raw.defaultOutputSize >= 25 &&
            raw.defaultOutputSize <= 5000
              ? Math.round(raw.defaultOutputSize)
              : defaults.defaultOutputSize,
          cacheDurationSec:
            typeof raw.cacheDurationSec === 'number' &&
            raw.cacheDurationSec >= 5 &&
            raw.cacheDurationSec <= 3600
              ? Math.round(raw.cacheDurationSec)
              : defaults.cacheDurationSec,
          requestTimeoutMs:
            typeof raw.requestTimeoutMs === 'number' &&
            raw.requestTimeoutMs >= 3000 &&
            raw.requestTimeoutMs <= 30_000
              ? Math.round(raw.requestTimeoutMs)
              : defaults.requestTimeoutMs,
          retryCount:
            typeof raw.retryCount === 'number' && raw.retryCount >= 0 && raw.retryCount <= 3
              ? Math.round(raw.retryCount)
              : defaults.retryCount,
          refreshIntervalSec:
            typeof raw.refreshIntervalSec === 'number' &&
            raw.refreshIntervalSec >= 5 &&
            raw.refreshIntervalSec <= 600
              ? Math.round(raw.refreshIntervalSec)
              : defaults.refreshIntervalSec,
          maxRequestsPerMinute:
            typeof raw.maxRequestsPerMinute === 'number' &&
            raw.maxRequestsPerMinute >= 5 &&
            raw.maxRequestsPerMinute <= 1000
              ? Math.round(raw.maxRequestsPerMinute)
              : defaults.maxRequestsPerMinute,
          staleThresholdMultiplier:
            typeof raw.staleThresholdMultiplier === 'number' &&
            raw.staleThresholdMultiplier >= 2 &&
            raw.staleThresholdMultiplier <= 24
              ? Math.round(raw.staleThresholdMultiplier)
              : defaults.staleThresholdMultiplier,
        };
        this.configCache = { value: merged, loadedAtMs: Date.now() };
        if (this.provider instanceof TwelveDataProvider) {
          this.provider.configureRuntime(merged.requestTimeoutMs, merged.retryCount);
        }
        return merged;
      } catch {
        this.configCache = { value: defaults, loadedAtMs: Date.now() };
        return defaults;
      } finally {
        this.configInFlight = null;
      }
    })();
    this.configInFlight = loader;
    return loader;
  }

  public async updateConfig(
    patch: Partial<MarketDataConfigSettings>
  ): Promise<MarketDataConfigSettings> {
    const current = await this.getConfig(true);
    const next: MarketDataConfigSettings = {
      ...current,
      provider: 'twelvedata',
      defaultSymbol:
        typeof patch.defaultSymbol === 'string' && patch.defaultSymbol.trim()
          ? MarketDataNormalizer.normalizeSymbol(patch.defaultSymbol).slice(0, 32)
          : current.defaultSymbol,
      defaultInterval:
        typeof patch.defaultInterval === 'string'
          ? assertValidTwelveDataInterval(patch.defaultInterval)
          : current.defaultInterval,
      defaultOutputSize:
        patch.defaultOutputSize !== undefined &&
        Number.isFinite(Number(patch.defaultOutputSize))
          ? Math.min(5000, Math.max(25, Math.round(Number(patch.defaultOutputSize))))
          : current.defaultOutputSize,
      cacheDurationSec:
        patch.cacheDurationSec !== undefined && Number.isFinite(Number(patch.cacheDurationSec))
          ? Math.min(3600, Math.max(5, Math.round(Number(patch.cacheDurationSec))))
          : current.cacheDurationSec,
      requestTimeoutMs:
        patch.requestTimeoutMs !== undefined && Number.isFinite(Number(patch.requestTimeoutMs))
          ? Math.min(30_000, Math.max(3000, Math.round(Number(patch.requestTimeoutMs))))
          : current.requestTimeoutMs,
      retryCount:
        patch.retryCount !== undefined && Number.isFinite(Number(patch.retryCount))
          ? Math.min(3, Math.max(0, Math.round(Number(patch.retryCount))))
          : current.retryCount,
      refreshIntervalSec:
        patch.refreshIntervalSec !== undefined &&
        Number.isFinite(Number(patch.refreshIntervalSec))
          ? Math.min(600, Math.max(5, Math.round(Number(patch.refreshIntervalSec))))
          : current.refreshIntervalSec,
      maxRequestsPerMinute:
        patch.maxRequestsPerMinute !== undefined &&
        Number.isFinite(Number(patch.maxRequestsPerMinute))
          ? Math.min(1000, Math.max(5, Math.round(Number(patch.maxRequestsPerMinute))))
          : current.maxRequestsPerMinute,
      staleThresholdMultiplier:
        patch.staleThresholdMultiplier !== undefined &&
        Number.isFinite(Number(patch.staleThresholdMultiplier))
          ? Math.min(24, Math.max(2, Math.round(Number(patch.staleThresholdMultiplier))))
          : current.staleThresholdMultiplier,
    };

    await db
      .insert(systemSettings)
      .values({
        key: MARKET_DATA_CONFIG_KEY,
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: next as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
      });

    this.configCache = { value: next, loadedAtMs: Date.now() };
    if (this.provider instanceof TwelveDataProvider) {
      this.provider.configureRuntime(next.requestTimeoutMs, next.retryCount);
    }
    return next;
  }

  private async resolveApiKey(): Promise<{
    apiKey: string | null;
    source: 'ENV' | 'ADMIN_VAULT' | 'NONE';
    masked: string | null;
  }> {
    if (this.customResolveKey) {
      return this.customResolveKey();
    }

    const controls = await getApiKeyControls().catch(() => null);
    if (!isProviderControlEnabled('TWELVE_DATA', controls)) {
      return { apiKey: null, source: 'NONE', masked: null };
    }

    const resolved = await resolveUnifiedProviderKey('TWELVE_DATA', 'TWELVE_DATA_API_KEY');
    if (resolved) {
      const envKey = (process.env.TWELVE_DATA_API_KEY || '').trim();
      const fromVault = Boolean(getDecryptedVaultSecretSync('TWELVE_DATA'));
      let hasManaged = false;
      try {
        const rows = await db
          .select({ id: managedApiKeys.id, isActive: managedApiKeys.isActive, keyEncrypted: managedApiKeys.keyEncrypted })
          .from(managedApiKeys)
          .where(eq(managedApiKeys.provider, 'TWELVE_DATA'))
          .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt));
        hasManaged = rows.some((r) => r.isActive && decryptApiKey(r.keyEncrypted)?.trim() === resolved);
      } catch {
        hasManaged = false;
      }
      const source: 'ENV' | 'ADMIN_VAULT' =
        hasManaged || fromVault || resolved !== envKey ? 'ADMIN_VAULT' : 'ENV';
      return {
        apiKey: resolved,
        source,
        masked: maskApiKey(resolved),
      };
    }

    return { apiKey: null, source: 'NONE', masked: null };
  }

  private enforceLocalRateLimit(maxPerMinute: number) {
    const cutoff = Date.now() - 60_000;
    while (this.requestTimestampsMs.length > 0 && this.requestTimestampsMs[0] < cutoff) {
      this.requestTimestampsMs.shift();
    }
    if (this.requestTimestampsMs.length >= maxPerMinute) {
      this.lastFeedState = 'RATE_LIMITED';
      this.lastError = `Local market data rate guard (${maxPerMinute} req/min) reached.`;
      throw new MarketDataError(
        `Market data rate limit guard reached (${maxPerMinute} upstream calls/min). Serving cached data or pause briefly.`,
        429,
        'LOCAL_RATE_LIMIT',
        'RATE_LIMITED'
      );
    }
    this.requestTimestampsMs.push(Date.now());
  }

  private assertNotOtcFeed(symbol: string) {
    if (isOtcSymbolOrLabel(symbol)) {
      throw new MarketDataError(
        `Broker OTC feed "${symbol}" is proprietary and is NOT available on Twelve Data. Never substitute OTC charts with spot Forex data — upload or share the OTC chart screenshot instead.`,
        422,
        'OTC_NOT_SUPPORTED_BY_PROVIDER',
        'DISCONNECTED'
      );
    }
  }

  private async runWithDedup<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) {
      this.inFlightDeduped++;
      return existing;
    }
    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  public clearCache() {
    this.seriesCache.clear();
    this.latestCache.clear();
    this.searchCache.clear();
  }

  public async fetchHistoricalSeries(params: {
    symbol: string;
    interval: string;
    outputsize?: number;
    exchange?: string;
    startDate?: string;
    endDate?: string;
    bypassCache?: boolean;
  }): Promise<MarketDataSeriesResult> {
    const config = await this.getConfig();
    const symbol = MarketDataNormalizer.normalizeSymbol(params.symbol);
    if (!symbol) {
      throw new MarketDataError('A valid market symbol is required.', 400, 'INVALID_SYMBOL', 'ERROR');
    }
    this.assertNotOtcFeed(symbol);
    const interval = assertValidTwelveDataInterval(params.interval);
    const outputsize = Math.min(
      5000,
      Math.max(10, Math.round(params.outputsize ?? config.defaultOutputSize))
    );
    const exchange = params.exchange?.trim() || undefined;
    const startDate = params.startDate?.trim() || undefined;
    const endDate = params.endDate?.trim() || undefined;

    const cacheKey = [
      'series',
      symbol,
      interval,
      outputsize,
      exchange || '',
      startDate || '',
      endDate || '',
    ].join('|');

    const nowMs = Date.now();
    if (!params.bypassCache) {
      const hit = this.seriesCache.get(cacheKey);
      if (hit && hit.expiresAtMs > nowMs) {
        this.cacheHits++;
        const ageSec = Math.max(0, Math.round((nowMs - hit.storedAtMs) / 1000));
        return {
          ...hit.value,
          cached: true,
          dataAgeSec: ageSec,
          deliveryMode: 'CACHED',
          feedState: 'CACHED',
        };
      }
    }

    const keyInfo = await this.resolveApiKey();
    if (!keyInfo.apiKey) {
      this.lastFeedState = 'DISCONNECTED';
      this.lastError = 'TWELVE_DATA_API_KEY is not configured.';
      throw new MarketDataError(
        'Twelve Data API key is not configured. Add TWELVE_DATA_API_KEY in Secrets or Admin API Key Vault.',
        503,
        'TWELVE_DATA_NOT_CONFIGURED',
        'DISCONNECTED'
      );
    }

    this.cacheMisses++;

    return this.runWithDedup(cacheKey, async () => {
      this.enforceLocalRateLimit(config.maxRequestsPerMinute);
      try {
        const rawResp = await this.provider.fetchCandles(keyInfo.apiKey!, {
          symbol,
          interval,
          outputsize,
          exchange,
          timezone: 'UTC',
          startDate,
          endDate,
        });

        const marketClassification = classifyMarketSource(
          rawResp.symbol,
          rawResp.instrumentType,
          true
        );

        const validation = MarketDataValidator.validateSeries({
          candles: rawResp.candles,
          interval,
          duplicateCount: rawResp.duplicateCount,
          invalidOhlcCount: rawResp.invalidOhlcCount,
          marketClassification,
          staleThresholdMultiplier: config.staleThresholdMultiplier,
        });

        const candles = rawResp.candles;
        const latest = candles[candles.length - 1] ?? null;
        const closedCount = candles.filter((c) => c.isClosed).length;
        const candleStatus: MarketDataSeriesResult['candleStatus'] =
          candles.length === 0
            ? 'UNKNOWN'
            : closedCount === candles.length
              ? 'CLOSED'
              : !latest?.isClosed && closedCount === candles.length - 1
                ? 'MIXED'
                : latest?.isClosed === false
                  ? 'FORMING'
                  : 'MIXED';

        const isHistorical = Boolean(startDate || endDate);
        const deliveryMode: MarketDataSeriesResult['deliveryMode'] = isHistorical
          ? 'HISTORICAL'
          : validation.staleData
            ? 'DELAYED'
            : 'POLLING';
        const feedState: MarketDataFeedState = validation.staleData ? 'DELAYED' : 'CONNECTED';

        const warnings = [...validation.notes];
        if (!latest?.isClosed && latest) {
          warnings.push('Latest active bar is still FORMING in UTC; wait for close before confirming signals.');
        }

        const result: MarketDataSeriesResult = {
          provider: 'Twelve Data',
          symbol: rawResp.symbol,
          interval,
          exchange: rawResp.exchange,
          timezone: 'UTC',
          currencyBase: rawResp.currencyBase,
          currencyQuote: rawResp.currencyQuote,
          instrumentType: rawResp.instrumentType,
          marketClassification,
          deliveryMode,
          feedState,
          cached: false,
          dataAgeSec: 0,
          candleStatus,
          latestPrice: latest ? latest.close : null,
          dataTimestamp: latest ? latest.datetime : rawResp.fetchedAt,
          fetchedAt: rawResp.fetchedAt,
          candles,
          validation,
          warnings,
        };

        const ttlMs = (isHistorical ? Math.max(config.cacheDurationSec, 120) : config.cacheDurationSec) * 1000;
        this.seriesCache.set(cacheKey, {
          value: result,
          storedAtMs: Date.now(),
          expiresAtMs: Date.now() + ttlMs,
        });

        this.lastSuccessfulFetchAt = result.fetchedAt;
        this.lastError = null;
        this.lastFeedState = feedState;

        return result;
      } catch (err) {
        if (err instanceof MarketDataError) {
          this.lastFeedState = err.feedState;
          this.lastError = err.message;
        } else {
          this.lastFeedState = 'ERROR';
          this.lastError = err instanceof Error ? err.message : 'Market data fetch failed.';
        }
        throw err;
      }
    });
  }

  public async fetchLatestQuote(params: {
    symbol: string;
    interval?: string;
    exchange?: string;
    bypassCache?: boolean;
  }): Promise<MarketDataLatestQuote> {
    const config = await this.getConfig();
    const symbol = MarketDataNormalizer.normalizeSymbol(params.symbol);
    if (!symbol) {
      throw new MarketDataError('A valid market symbol is required.', 400, 'INVALID_SYMBOL', 'ERROR');
    }
    this.assertNotOtcFeed(symbol);
    const interval = assertValidTwelveDataInterval(params.interval || config.defaultInterval);
    const exchange = params.exchange?.trim() || undefined;
    const cacheKey = ['latest', symbol, interval, exchange || ''].join('|');

    const nowMs = Date.now();
    if (!params.bypassCache) {
      const hit = this.latestCache.get(cacheKey);
      if (hit && hit.expiresAtMs > nowMs) {
        this.cacheHits++;
        const ageSec = Math.max(0, Math.round((nowMs - hit.storedAtMs) / 1000));
        return {
          ...hit.value,
          cached: true,
          dataAgeSec: ageSec,
          deliveryMode: 'CACHED',
          feedState: 'CACHED',
        };
      }
    }

    const keyInfo = await this.resolveApiKey();
    if (!keyInfo.apiKey) {
      this.lastFeedState = 'DISCONNECTED';
      this.lastError = 'TWELVE_DATA_API_KEY is not configured.';
      throw new MarketDataError(
        'Twelve Data API key is not configured. Add TWELVE_DATA_API_KEY in Secrets or Admin API Key Vault.',
        503,
        'TWELVE_DATA_NOT_CONFIGURED',
        'DISCONNECTED'
      );
    }

    this.cacheMisses++;

    return this.runWithDedup(cacheKey, async () => {
      this.enforceLocalRateLimit(config.maxRequestsPerMinute);
      try {
        const raw = await this.provider.fetchLatest(keyInfo.apiKey!, {
          symbol,
          interval,
          exchange,
        });

        const feedState: MarketDataFeedState =
          raw.isMarketOpen === false ? 'DELAYED' : 'CONNECTED';
        const deliveryMode: MarketDataLatestQuote['deliveryMode'] =
          raw.isMarketOpen === false ? 'DELAYED' : 'POLLING';

        const result: MarketDataLatestQuote = {
          ...raw,
          cached: false,
          dataAgeSec: 0,
          deliveryMode,
          feedState,
        };

        const ttlMs = Math.min(config.cacheDurationSec, 20) * 1000;
        this.latestCache.set(cacheKey, {
          value: result,
          storedAtMs: Date.now(),
          expiresAtMs: Date.now() + ttlMs,
        });

        this.lastSuccessfulFetchAt = result.fetchedAt;
        this.lastError = null;
        this.lastFeedState = feedState;

        return result;
      } catch (err) {
        if (err instanceof MarketDataError) {
          this.lastFeedState = err.feedState;
          this.lastError = err.message;
        } else {
          this.lastFeedState = 'ERROR';
          this.lastError = err instanceof Error ? err.message : 'Latest quote fetch failed.';
        }
        throw err;
      }
    });
  }

  public async searchSymbols(params: {
    query: string;
    outputsize?: number;
  }): Promise<MarketSymbolSearchResult[]> {
    const cleanQuery = (params.query || '').trim();
    if (!cleanQuery || cleanQuery.length < 1) {
      throw new MarketDataError('Search query is required.', 400, 'INVALID_QUERY', 'ERROR');
    }

    if (isOtcSymbolOrLabel(cleanQuery)) {
      return [];
    }

    const cacheKey = `search|${cleanQuery.toLowerCase()}|${params.outputsize ?? 25}`;
    const hit = this.searchCache.get(cacheKey);
    if (hit && hit.expiresAtMs > Date.now()) {
      this.cacheHits++;
      return hit.value;
    }

    const keyInfo = await this.resolveApiKey();
    if (!keyInfo.apiKey) {
      this.lastFeedState = 'DISCONNECTED';
      this.lastError = 'TWELVE_DATA_API_KEY is not configured.';
      throw new MarketDataError(
        'Twelve Data API key is not configured. Add TWELVE_DATA_API_KEY in Secrets or Admin API Key Vault.',
        503,
        'TWELVE_DATA_NOT_CONFIGURED',
        'DISCONNECTED'
      );
    }

    const config = await this.getConfig();
    this.cacheMisses++;

    return this.runWithDedup(cacheKey, async () => {
      this.enforceLocalRateLimit(config.maxRequestsPerMinute);
      const results = await this.provider.searchSymbols(keyInfo.apiKey!, {
        query: cleanQuery,
        outputsize: params.outputsize,
      });
      this.searchCache.set(cacheKey, {
        value: results,
        storedAtMs: Date.now(),
        expiresAtMs: Date.now() + 5 * 60_000,
      });
      this.lastSuccessfulFetchAt = new Date().toISOString();
      this.lastError = null;
      this.lastFeedState = 'CONNECTED';
      return results;
    });
  }

  public async getProviderStatus(includeUsageProbe = false): Promise<MarketDataProviderStatus> {
    const [config, keyInfo] = await Promise.all([this.getConfig(), this.resolveApiKey()]);

    if (includeUsageProbe && keyInfo.apiKey) {
      this.lastUsageInfo = await this.provider.fetchApiUsage(keyInfo.apiKey);
    }

    const cutoff = Date.now() - 60_000;
    const recentCount = this.requestTimestampsMs.filter((t) => t >= cutoff).length;

    return {
      provider: 'Twelve Data',
      configured: Boolean(keyInfo.apiKey),
      keySource: keyInfo.source,
      keyMasked: keyInfo.masked,
      feedState: !keyInfo.apiKey
        ? 'DISCONNECTED'
        : this.lastFeedState === 'DISCONNECTED'
          ? 'CONNECTED'
          : this.lastFeedState,
      deliveryMode: !keyInfo.apiKey ? 'UNAVAILABLE' : 'POLLING',
      supportedIntervals: [...TWELVE_DATA_SUPPORTED_INTERVALS],
      lastSuccessfulFetchAt: this.lastSuccessfulFetchAt,
      lastError: this.lastError,
      rateLimit: {
        requestsLastMinute: recentCount,
        maxRequestsPerMinute: config.maxRequestsPerMinute,
        upstreamCurrentUsage: this.lastUsageInfo.currentUsage,
        upstreamPlanLimit: this.lastUsageInfo.planLimit,
        upstreamPlanCategory: this.lastUsageInfo.planCategory,
      },
      cache: {
        entries: this.seriesCache.size + this.latestCache.size + this.searchCache.size,
        hits: this.cacheHits,
        misses: this.cacheMisses,
        inFlightDeduped: this.inFlightDeduped,
        ttlSec: config.cacheDurationSec,
      },
      config,
    };
  }
}

export const marketDataService = new MarketDataService();
