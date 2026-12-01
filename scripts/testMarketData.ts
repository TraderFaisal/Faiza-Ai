import assert from 'node:assert/strict';
import { MarketDataNormalizer } from '../src/services/marketData/normalizer.ts';
import {
  assertValidTwelveDataInterval,
  MarketDataError,
} from '../src/services/marketData/providerInterface.ts';
import { TwelveDataProvider } from '../src/services/marketData/twelveDataProvider.ts';
import { MarketDataService } from '../src/services/marketData/marketDataService.ts';
import { MarketDataValidator } from '../src/services/marketData/validator.ts';
import { checkVisionVsProviderCompatibility, toEngineCandles } from '../src/services/marketData/marketAnalysisBridge.ts';
import { buildOhlcvTradingAnalysis } from '../src/services/trading/scoringEngine.ts';
import { executeFaizaTool } from '../src/services/gemini/tools.ts';

function generateSyntheticTwelveDataBars(count: number, startIso = '2026-12-01T00:00:00Z', stepMin = 5) {
  const startMs = Date.parse(startIso);
  const rows: Array<Record<string, string>> = [];
  let price = 1.085;
  for (let i = 0; i < count; i++) {
    const t = new Date(startMs + i * stepMin * 60_000);
    const open = price;
    const delta = (i % 5 === 0 ? -0.00018 : 0.00024);
    const close = Number((open + delta).toFixed(5));
    const high = Number((Math.max(open, close) + 0.00015).toFixed(5));
    const low = Number((Math.min(open, close) - 0.00012).toFixed(5));
    price = close;
    rows.push({
      datetime: t.toISOString().replace('T', ' ').slice(0, 19),
      open: String(open),
      high: String(high),
      low: String(low),
      close: String(close),
      volume: i % 3 === 0 ? '' : String(120 + i * 3),
    });
  }
  // Twelve Data returns newest-first
  return rows.reverse();
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`PASS [${passed}]: ${name}`);
  };

  // 1. Missing API key error
  await test('Missing API key throws TWELVE_DATA_NOT_CONFIGURED (503)', async () => {
    const svc = new MarketDataService({
      provider: new TwelveDataProvider({
        fetchImpl: async () => {
          throw new Error('Should not call fetch when key missing');
        },
      }),
      resolveKey: async () => ({ apiKey: null, source: 'NONE', masked: null }),
    });
    await assert.rejects(
      () => svc.fetchHistoricalSeries({ symbol: 'EUR/USD', interval: '5min' }),
      (err: unknown) =>
        err instanceof MarketDataError &&
        err.code === 'TWELVE_DATA_NOT_CONFIGURED' &&
        err.statusCode === 503
    );
  });

  // 2. Invalid API key 401/403 sanitized error (key never leaked)
  await test('Invalid API key 401 sanitizes secret key from error message', async () => {
    const fakeSecret = 'td_super_secret_token_998877';
    const svc = new MarketDataService({
      provider: new TwelveDataProvider({
        retryCount: 0,
        fetchImpl: async (_input, init) => {
          const authHeader = (init?.headers as Record<string, string>)?.Authorization;
          assert.equal(authHeader, `apikey ${fakeSecret}`);
          return new Response(
            JSON.stringify({
              status: 'error',
              code: 401,
              message: `apikey=${fakeSecret} is invalid (${fakeSecret})`,
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          );
        },
      }),
      resolveKey: async () => ({ apiKey: fakeSecret, source: 'ENV', masked: 'td_s***877' }),
    });
    await assert.rejects(
      () => svc.fetchHistoricalSeries({ symbol: 'EUR/USD', interval: '5min' }),
      (err: unknown) => {
        assert(err instanceof MarketDataError);
        assert.equal(err.code, 'TWELVE_DATA_UNAUTHORIZED');
        assert.equal(err.statusCode, 401);
        assert(!err.message.includes(fakeSecret), 'Secret key leaked into error message');
        return true;
      }
    );
  });

  // 3. Invalid symbol 404 error
  await test('Invalid symbol returns TWELVE_DATA_NOT_FOUND (404)', async () => {
    const svc = new MarketDataService({
      provider: new TwelveDataProvider({
        retryCount: 0,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({ status: 'error', code: 404, message: 'symbol or figi not found' }),
            { status: 404, headers: { 'Content-Type': 'application/json' } }
          ),
      }),
      resolveKey: async () => ({ apiKey: 'test_key_1234', source: 'ENV', masked: 'test***234' }),
    });
    await assert.rejects(
      () => svc.fetchHistoricalSeries({ symbol: 'FAKE/ZZZ', interval: '5min' }),
      (err: unknown) => err instanceof MarketDataError && err.code === 'TWELVE_DATA_NOT_FOUND'
    );
  });

  // 4. Unsupported interval rejection
  await test('Unsupported interval rejects cleanly without silent fallback', () => {
    assert.equal(assertValidTwelveDataInterval('5min'), '5min');
    assert.throws(
      () => assertValidTwelveDataInterval('7min'),
      (err: unknown) => err instanceof MarketDataError && err.code === 'INVALID_INTERVAL'
    );
  });

  // 5. Timestamp & OHLC normalization
  await test('Normalizes descending Twelve Data bars to ascending UTC ISO-8601, deduplicates, null-safe volume', () => {
    const raw = [
      { datetime: '2026-12-01 01:05:00', open: '1.1000', high: '1.1020', low: '1.0990', close: '1.1015', volume: '' },
      { datetime: '2026-12-01 01:00:00', open: '1.0980', high: '1.1005', low: '1.0975', close: '1.1000', volume: '250' },
      { datetime: '2026-12-01 01:00:00', open: '1.0980', high: '1.1005', low: '1.0975', close: '1.1000', volume: '250' },
    ];
    const norm = MarketDataNormalizer.normalizeCandles(raw, '5min', Date.parse('2026-12-01T02:00:00Z'));
    assert.equal(norm.candles.length, 2);
    assert.equal(norm.duplicateCount, 1);
    assert.equal(norm.invalidOhlcCount, 0);
    assert.equal(norm.candles[0].datetime, '2026-12-01T01:00:00.000Z');
    assert.equal(norm.candles[1].datetime, '2026-12-01T01:05:00.000Z');
    assert.equal(norm.candles[0].volume, 250);
    assert.equal(norm.candles[1].volume, null);
    assert.equal(norm.candles[1].isClosed, true);
  });

  // 6. Strict OHLC validation without rewriting invalid bars + gap & stale detection
  await test('Strict OHLC validation flags invalid bars without clamping, detects gaps & staleness', () => {
    const raw = [
      { datetime: '2026-11-30 10:00:00', open: '1.1000', high: '1.1020', low: '1.0990', close: '1.1010' },
      { datetime: '2026-11-30 10:05:00', open: '1.1010', high: '1.0950', low: '1.1020', close: '1.1015' }, // invalid high < open & low > close
      { datetime: '2026-11-30 10:30:00', open: '1.1015', high: '1.1030', low: '1.1005', close: '1.1025' }, // gap from 10:05
    ];
    const norm = MarketDataNormalizer.normalizeCandles(raw, '5min', Date.parse('2026-12-01T10:30:00Z'));
    assert.equal(norm.invalidOhlcCount, 1);
    assert.equal(norm.candles.length, 2);
    const val = MarketDataValidator.validateSeries({
      candles: norm.candles,
      interval: '5min',
      invalidOhlcCount: norm.invalidOhlcCount,
      marketClassification: 'CRYPTO',
      nowMs: Date.parse('2026-12-01T10:30:00Z'),
    });
    assert.equal(val.invalidOhlcCount, 1);
    assert.equal(val.gapCount, 1);
    assert.equal(val.staleData, true);
    assert.equal(val.qualityTier, 'INVALID');
  });

  // 7. Deterministic quantitative indicators & scoring on Twelve Data bars
  await test('Deterministic EMA 7/21, RSI 14, ATR 14 & scoring execute cleanly on fetched Twelve Data bars', async () => {
    const recentStart = new Date(Date.now() - 40 * 5 * 60_000).toISOString();
    const bars = generateSyntheticTwelveDataBars(40, recentStart, 5);
    const svc = new MarketDataService({
      provider: new TwelveDataProvider({
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              status: 'ok',
              meta: {
                symbol: 'EUR/USD',
                interval: '5min',
                currency_base: 'Euro',
                currency_quote: 'US Dollar',
                type: 'Physical Currency',
              },
              values: bars,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          ),
      }),
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });

    const series = await svc.fetchHistoricalSeries({ symbol: 'EUR/USD', interval: '5min', outputsize: 40 });
    assert.equal(series.candles.length, 40);
    assert.equal(series.validation.qualityTier, 'HIGH');

    const analysis = buildOhlcvTradingAnalysis({
      asset: series.symbol,
      marketType: 'Forex',
      brokerOrProvider: 'Twelve Data',
      timeframe: series.interval,
      candles: toEngineCandles(series),
      candleState: series.candleStatus === 'FORMING' ? 'FORMING' : 'CLOSED',
      providerMetadata: {
        marketSourceClassification: series.marketClassification,
        providerDataAgeSec: series.dataAgeSec,
        providerCandleCount: series.candles.length,
        providerDeliveryMode: series.deliveryMode,
        validationReport: series.validation,
      },
    });

    assert.ok(analysis.numericalMetrics);
    assert.ok(analysis.numericalMetrics.ema7 !== null);
    assert.ok(analysis.numericalMetrics.ema21 !== null);
    assert.ok(analysis.numericalMetrics.rsi14 !== null);
    assert.ok(analysis.numericalMetrics.atr14 !== null);
    assert.equal(analysis.marketSourceClassification, 'FOREX_PROVIDER_DATA');
  });

  // 8. TTL caching hit, in-flight deduplication, local rate limit, timeout, malformed JSON
  await test('Supports TTL caching, in-flight deduplication, local rate limit, timeout (504), and malformed JSON (502)', async () => {
    const recentStart = new Date(Date.now() - 30 * 5 * 60_000).toISOString();
    const bars = generateSyntheticTwelveDataBars(30, recentStart, 5);
    let fetchCount = 0;

    const svc = new MarketDataService({
      provider: new TwelveDataProvider({
        retryCount: 0,
        fetchImpl: async () => {
          fetchCount++;
          await new Promise((r) => setTimeout(r, 60));
          return new Response(
            JSON.stringify({
              status: 'ok',
              meta: { symbol: 'BTC/USD', interval: '5min', type: 'Digital Currency' },
              values: bars,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        },
      }),
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });

    await svc.getConfig();
    const [a, b] = await Promise.all([
      svc.fetchHistoricalSeries({ symbol: 'BTC/USD', interval: '5min', outputsize: 30 }),
      svc.fetchHistoricalSeries({ symbol: 'BTC/USD', interval: '5min', outputsize: 30 }),
    ]);
    assert.equal(fetchCount, 1, 'In-flight concurrent identical fetches should share one upstream call');
    assert.equal(a.candles.length, 30);
    assert.equal(b.candles.length, 30);

    const c = await svc.fetchHistoricalSeries({ symbol: 'BTC/USD', interval: '5min', outputsize: 30 });
    assert.equal(fetchCount, 1, 'TTL cache hit should avoid extra upstream call');
    assert.equal(c.cached, true);
    assert.equal(c.feedState, 'CACHED');

    const status = await svc.getProviderStatus(false);
    assert.ok(status.cache.hits >= 1);
    assert.ok(status.cache.inFlightDeduped >= 1);

    // Timeout test -> 504
    const timeoutSvc = new MarketDataService({
      provider: new TwelveDataProvider({
        timeoutMs: 30,
        retryCount: 0,
        fetchImpl: async (_input, init) =>
          new Promise((_resolve, reject) => {
            const t = setTimeout(() => {
              const err = new Error('The operation was aborted due to timeout');
              err.name = 'TimeoutError';
              reject(err);
            }, 30);
            init?.signal?.addEventListener('abort', () => {
              clearTimeout(t);
              const err = new Error('The operation was aborted due to timeout');
              err.name = 'TimeoutError';
              reject(err);
            });
          }),
      }),
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });
    await assert.rejects(
      () => timeoutSvc.fetchHistoricalSeries({ symbol: 'AAPL', interval: '5min' }),
      (err: unknown) => err instanceof MarketDataError && err.statusCode === 504
    );

    // Malformed JSON test -> 502
    const badJsonSvc = new MarketDataService({
      provider: new TwelveDataProvider({
        retryCount: 0,
        fetchImpl: async () => new Response('<<<NOT JSON>>>', { status: 200 }),
      }),
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });
    await assert.rejects(
      () => badJsonSvc.fetchHistoricalSeries({ symbol: 'AAPL', interval: '5min' }),
      (err: unknown) => err instanceof MarketDataError && err.statusCode === 502
    );

    // Local rate-limit guard -> 429
    const rateSvc = new MarketDataService({
      provider: new TwelveDataProvider({
        retryCount: 0,
        fetchImpl: async () =>
          new Response(
            JSON.stringify({ status: 'ok', meta: { symbol: 'ETH/USD', interval: '5min' }, values: bars }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          ),
      }),
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });
    // Exhaust default 40 req/min limit via bypassCache
    let rateLimited = false;
    for (let i = 0; i < 45; i++) {
      try {
        await rateSvc.fetchHistoricalSeries({
          symbol: 'ETH/USD',
          interval: '5min',
          outputsize: 30,
          bypassCache: true,
        });
      } catch (err) {
        if (err instanceof MarketDataError && err.statusCode === 429 && err.code === 'LOCAL_RATE_LIMIT') {
          rateLimited = true;
          break;
        }
      }
    }
    assert.equal(rateLimited, true, 'Local rate limit guard should trip on burst traffic');
  });

  // 9. Hybrid vision vs Twelve Data conflict detection
  await test('Hybrid vision compatibility check flags symbol, timeframe, price divergence, and OTC conflicts', () => {
    const series = {
      provider: 'Twelve Data' as const,
      symbol: 'EUR/USD',
      interval: '5min' as const,
      timezone: 'UTC' as const,
      marketClassification: 'FOREX_PROVIDER_DATA' as const,
      deliveryMode: 'POLLING' as const,
      feedState: 'CONNECTED' as const,
      cached: false,
      dataAgeSec: 4,
      candleStatus: 'CLOSED' as const,
      latestPrice: 1.085,
      dataTimestamp: new Date().toISOString(),
      fetchedAt: new Date().toISOString(),
      candles: [],
      validation: {
        valid: true,
        qualityTier: 'HIGH' as const,
        totalCandles: 30,
        validCandles: 30,
        invalidOhlcCount: 0,
        duplicateCount: 0,
        gapCount: 0,
        staleData: false,
        dataAgeSec: 4,
        notes: [],
      },
      warnings: [],
    };

    const conflict = checkVisionVsProviderCompatibility({
      visualAsset: 'GBP/USD (OTC)',
      visualTimeframe: '1m',
      visualMarketType: 'OTC',
      visualSummaryText: 'Price hovering near 1.29400 on Quotex',
      providerSeries: series,
    });

    assert.ok(conflict);
    assert.ok(conflict.includes('OTC market'));
    assert.ok(conflict.includes('Symbol mismatch'));
    assert.ok(conflict.includes('Timeframe mismatch'));
    assert.ok(conflict.includes('differs by'));
  });

  // 10. OTC protection rejects proprietary OTC symbols
  await test('OTC protection rejects EUR/USD (OTC) with OTC_NOT_SUPPORTED_BY_PROVIDER', async () => {
    const svc = new MarketDataService({
      resolveKey: async () => ({ apiKey: 'td_valid_123', source: 'ENV', masked: 'td_v***123' }),
    });
    await assert.rejects(
      () => svc.fetchHistoricalSeries({ symbol: 'EUR/USD (OTC)', interval: '5min' }),
      (err: unknown) =>
        err instanceof MarketDataError &&
        err.code === 'OTC_NOT_SUPPORTED_BY_PROVIDER' &&
        err.statusCode === 422
    );
  });

  // 11. AI tool analyze_live_market missing-symbol prompt safety & OTC rejection
  await test('AI tool analyze_live_market requires symbol clarification when none is active and blocks OTC', async () => {
    const missing = await executeFaizaTool(1, 'analyze_live_market', {}, { activeTradingContext: null });
    assert.equal(missing.result.success, false);
    assert.equal(missing.result.needsSymbolSelection, true);

    const otcBlocked = await executeFaizaTool(
      1,
      'analyze_live_market',
      { symbol: 'Quotex USD/JPY OTC', interval: '1min' },
      {}
    );
    assert.equal(otcBlocked.result.success, false);
    assert.equal(otcBlocked.result.otcRejected, true);
  });

  console.log(`\nALL ${passed} MARKET DATA TESTS PASSED.`);
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
