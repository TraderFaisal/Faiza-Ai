import express from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  createAgentPairing,
  createAutomationTask,
  emergencyStopAll,
  executeAutomationTask,
  listActionLogs,
  listAutomationTasks,
  listDeviceConnections,
  listUserPermissions,
  PERMISSION_CATALOG,
  revokeDeviceConnection,
  updateUserPermission,
} from '../services/deviceControlService.ts';
import {
  analyzeScreenFrame,
  analyzeTradingChartFrame,
  listRecentScreenSessions,
  startScreenSession,
  updateScreenSession,
} from '../services/screenVisionService.ts';
import {
  decideNextUiStep,
  planNaturalLanguageTask,
} from '../services/automationPlannerService.ts';
import {
  deleteTradingHistoryRecord,
  listTradingHistory,
  saveTradingAnalysisRecord,
  verifyTradingOutcome,
} from '../services/trading/historyService.ts';
import { parseOhlcvInput } from '../services/trading/indicators.ts';
import { buildOhlcvTradingAnalysis } from '../services/trading/scoringEngine.ts';
import {
  generateBenchmarkDataset,
  runValidationFramework,
  type BenchmarkDatasetId,
} from '../services/trading/validationEngine.ts';
import { marketDataService } from '../services/marketData/marketDataService.ts';
import {
  runLiveTwelveDataAnalysis,
  toEngineCandles,
} from '../services/marketData/marketAnalysisBridge.ts';
import { MarketDataError } from '../services/marketData/providerInterface.ts';
import type { PermissionKey, TradingOutcome } from '../types/faiza.ts';

export function createVisionDeviceRouter(
  checkRateLimit: (key: string, max: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  // ---------------- Screen Vision Routes ----------------

  router.get('/vision/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessions = await listRecentScreenSessions(req.dbUser!.id);
      return res.json({ sessions });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load screen sessions.',
      });
    }
  });

  router.post('/vision/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const session = await startScreenSession(req.dbUser!.id, {
        captureSource:
          typeof req.body?.captureSource === 'string' ? req.body.captureSource : 'screen',
        captureMode: req.body?.captureMode,
        intervalSec: Number(req.body?.intervalSec),
      });
      return res.json({ session });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to start screen share session.',
      });
    }
  });

  router.patch('/vision/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const session = await updateScreenSession(req.dbUser!.id, req.params.id, {
        status: req.body?.status,
        captureMode: req.body?.captureMode,
        intervalSec:
          req.body?.intervalSec !== undefined ? Number(req.body.intervalSec) : undefined,
      });
      if (!session) {
        return res.status(404).json({ error: 'Screen share session not found.' });
      }
      return res.json({ session });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update screen session.',
      });
    }
  });

  router.post('/vision/analyze', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vision-analyze:${userId}`, 20, 60_000)) {
      return res
        .status(429)
        .json({ error: 'Screen Vision analysis rate limit reached. Please pause briefly.' });
    }
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    if (!imageBase64) {
      return res.status(400).json({ error: 'Captured frame imageBase64 is required.' });
    }

    const result = await analyzeScreenFrame(userId, {
      imageBase64,
      mimeType: typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/jpeg',
      prompt: typeof req.body?.prompt === 'string' ? req.body.prompt : undefined,
      sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined,
    });

    if (!result.success) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ analysis: result.analysis });
  });

  router.post('/vision/trading-chart', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`vision-chart:${userId}`, 20, 60_000)) {
      return res
        .status(429)
        .json({ error: 'Trading chart analysis rate limit reached. Please pause briefly.' });
    }
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    if (!imageBase64) {
      return res.status(400).json({ error: 'Chart screenshot imageBase64 is required.' });
    }

    const result = await analyzeTradingChartFrame(userId, {
      imageBase64,
      mimeType: typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/jpeg',
      prompt: typeof req.body?.prompt === 'string' ? req.body.prompt : undefined,
      sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined,
      candlesInput:
        typeof req.body?.candlesInput === 'string' || Array.isArray(req.body?.candlesInput)
          ? req.body.candlesInput
          : undefined,
      htfCandlesInput:
        typeof req.body?.htfCandlesInput === 'string' || Array.isArray(req.body?.htfCandlesInput)
          ? req.body.htfCandlesInput
          : undefined,
      htfTimeframe:
        typeof req.body?.htfTimeframe === 'string' ? req.body.htfTimeframe : undefined,
      mtfCandlesInput:
        typeof req.body?.mtfCandlesInput === 'string' || Array.isArray(req.body?.mtfCandlesInput)
          ? req.body.mtfCandlesInput
          : undefined,
      mtfTimeframe:
        typeof req.body?.mtfTimeframe === 'string' ? req.body.mtfTimeframe : undefined,
      contractStyle:
        req.body?.contractStyle === 'BINARY' || req.body?.contractStyle === 'CONVENTIONAL'
          ? req.body.contractStyle
          : undefined,
      payoutPct:
        req.body?.payoutPct !== undefined && Number.isFinite(Number(req.body.payoutPct))
          ? Number(req.body.payoutPct)
          : undefined,
      focusMode:
        typeof req.body?.focusMode === 'string' ? req.body.focusMode : undefined,
      saveSnapshot: Boolean(req.body?.saveSnapshot),
      liveSymbol: typeof req.body?.liveSymbol === 'string' ? req.body.liveSymbol : undefined,
      liveInterval: typeof req.body?.liveInterval === 'string' ? req.body.liveInterval : undefined,
      liveExchange: typeof req.body?.liveExchange === 'string' ? req.body.liveExchange : undefined,
      useLiveMarketFeed: req.body?.useLiveMarketFeed !== false,
    });

    if (!result.success) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ analysis: result.analysis, historyRecord: result.historyRecord });
  });

  // ---------------- Twelve Data Real-Time & Historical Market Data Routes ----------------

  router.get('/trading/market-data/status', requireAuth, async (req: AuthRequest, res) => {
    const includeUsage = req.query.probe === 'true';
    try {
      const status = await marketDataService.getProviderStatus(includeUsage);
      return res.json({ status });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to read market data provider status.',
      });
    }
  });

  router.get('/trading/market-data/symbol-search', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`market-search:${userId}`, 40, 60_000)) {
      return res.status(429).json({ error: 'Symbol search rate limit reached.' });
    }
    const q = typeof req.query.query === 'string' ? req.query.query : typeof req.query.q === 'string' ? req.query.q : '';
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : '';
    const exchangeFilter =
      typeof req.query.exchange === 'string' ? req.query.exchange.trim().toLowerCase() : '';
    try {
      const raw = await marketDataService.searchSymbols({
        query: q,
        outputsize: Number(req.query.limit) || 25,
      });
      const results = raw.filter((item) => {
        if (
          typeFilter &&
          !item.instrumentType.toLowerCase().includes(typeFilter) &&
          item.marketClassification.toLowerCase() !== typeFilter
        ) {
          return false;
        }
        if (exchangeFilter && !item.exchange.toLowerCase().includes(exchangeFilter)) {
          return false;
        }
        return true;
      });
      return res.json({ results });
    } catch (err) {
      if (err instanceof MarketDataError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          feedState: err.feedState,
        });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Symbol search failed.',
      });
    }
  });

  router.get('/trading/market-data/latest', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`market-latest:${userId}`, 60, 60_000)) {
      return res.status(429).json({ error: 'Market quote polling rate limit reached.' });
    }
    const symbol = typeof req.query.symbol === 'string' ? req.query.symbol : '';
    const interval = typeof req.query.interval === 'string' ? req.query.interval : undefined;
    const exchange = typeof req.query.exchange === 'string' ? req.query.exchange : undefined;
    const bypassCache = req.query.fresh === 'true';

    try {
      const quote = await marketDataService.fetchLatestQuote({
        symbol,
        interval,
        exchange,
        bypassCache,
      });
      return res.json({ quote });
    } catch (err) {
      if (err instanceof MarketDataError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          feedState: err.feedState,
        });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch latest market quote.',
      });
    }
  });

  router.get('/trading/market-data', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`market-series:${userId}`, 45, 60_000)) {
      return res.status(429).json({ error: 'Market data series rate limit reached.' });
    }
    const cfg = await marketDataService.getConfig();
    const symbol =
      typeof req.query.symbol === 'string' && req.query.symbol.trim()
        ? req.query.symbol
        : cfg.defaultSymbol;
    const interval =
      typeof req.query.interval === 'string' && req.query.interval.trim()
        ? req.query.interval
        : cfg.defaultInterval;
    const outputsize =
      req.query.outputsize !== undefined ? Number(req.query.outputsize) : cfg.defaultOutputSize;
    const exchange = typeof req.query.exchange === 'string' ? req.query.exchange : undefined;
    const startDate = typeof req.query.start_date === 'string' ? req.query.start_date : undefined;
    const endDate = typeof req.query.end_date === 'string' ? req.query.end_date : undefined;
    const bypassCache = req.query.fresh === 'true';

    try {
      const data = await marketDataService.fetchHistoricalSeries({
        symbol,
        interval,
        outputsize: Number.isFinite(outputsize) ? outputsize : cfg.defaultOutputSize,
        exchange,
        startDate,
        endDate,
        bypassCache,
      });
      return res.json({ marketData: data });
    } catch (err) {
      if (err instanceof MarketDataError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          feedState: err.feedState,
        });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch Twelve Data candle series.',
      });
    }
  });

  router.post('/trading/analyze-live', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`trading-live:${userId}`, 30, 60_000)) {
      return res.status(429).json({ error: 'Live market analysis rate limit reached.' });
    }
    const cfg = await marketDataService.getConfig();
    const symbol =
      typeof req.body?.symbol === 'string' && req.body.symbol.trim()
        ? req.body.symbol
        : cfg.defaultSymbol;
    const interval =
      typeof req.body?.interval === 'string' && req.body.interval.trim()
        ? req.body.interval
        : cfg.defaultInterval;
    const outputsize =
      req.body?.outputsize !== undefined && Number.isFinite(Number(req.body.outputsize))
        ? Number(req.body.outputsize)
        : cfg.defaultOutputSize;

    try {
      const result = await runLiveTwelveDataAnalysis({
        userId,
        symbol,
        interval,
        outputsize,
        exchange: typeof req.body?.exchange === 'string' ? req.body.exchange : undefined,
        includeHtf: Boolean(req.body?.includeHtf),
        riskOptions: {
          contractStyle:
            req.body?.contractStyle === 'BINARY' || req.body?.contractStyle === 'CONVENTIONAL'
              ? req.body.contractStyle
              : undefined,
          payoutPct:
            req.body?.payoutPct !== undefined && Number.isFinite(Number(req.body.payoutPct))
              ? Number(req.body.payoutPct)
              : undefined,
        },
        saveToHistory: req.body?.saveToHistory !== false,
      });

      return res.json({
        analysis: result.analysis,
        historyRecord: result.historyRecord,
        marketData: {
          symbol: result.series.symbol,
          interval: result.series.interval,
          exchange: result.series.exchange,
          marketClassification: result.series.marketClassification,
          deliveryMode: result.series.deliveryMode,
          feedState: result.series.feedState,
          cached: result.series.cached,
          dataAgeSec: result.series.dataAgeSec,
          candleStatus: result.series.candleStatus,
          latestPrice: result.series.latestPrice,
          dataTimestamp: result.series.dataTimestamp,
          validation: result.series.validation,
          warnings: result.series.warnings,
          candleCount: result.series.candles.length,
        },
      });
    } catch (err) {
      if (err instanceof MarketDataError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          feedState: err.feedState,
        });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Live market analysis failed.',
      });
    }
  });

  // ---------------- Trading Intelligence OHLCV, History & Validation Routes ----------------

  router.post('/trading/analyze-ohlcv', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`trading-ohlcv:${userId}`, 30, 60_000)) {
      return res.status(429).json({ error: 'Trading OHLCV analysis rate limit reached.' });
    }
    const rawInput = req.body?.candlesInput ?? req.body?.candles;
    const parsed = parseOhlcvInput(rawInput);
    if (parsed.error || parsed.candles.length === 0) {
      return res.status(400).json({ error: parsed.error || 'Valid OHLCV candle data is required.' });
    }

    const asset =
      typeof req.body?.asset === 'string' && req.body.asset.trim()
        ? req.body.asset.trim().slice(0, 60)
        : 'OHLCV Asset';
    const timeframe =
      typeof req.body?.timeframe === 'string' && req.body.timeframe.trim()
        ? req.body.timeframe.trim().slice(0, 30)
        : 'Unspecified';
    const candleState =
      req.body?.candleState === 'FORMING' || req.body?.candleState === 'CLOSED'
        ? req.body.candleState
        : 'CLOSED';

    const allowedMarketTypes = ['Forex', 'OTC', 'Crypto', 'Stocks', 'Indices', 'Commodities', 'Unknown'];
    const marketType = allowedMarketTypes.includes(req.body?.marketType)
      ? req.body.marketType
      : undefined;

    const htfParsed = req.body?.htfCandlesInput ? parseOhlcvInput(req.body.htfCandlesInput) : null;
    const mtfParsed = req.body?.mtfCandlesInput ? parseOhlcvInput(req.body.mtfCandlesInput) : null;

    const analysis = buildOhlcvTradingAnalysis({
      asset,
      marketType,
      brokerOrProvider:
        typeof req.body?.brokerOrProvider === 'string' && req.body.brokerOrProvider.trim()
          ? req.body.brokerOrProvider.trim().slice(0, 60)
          : undefined,
      timeframe,
      candles: parsed.candles,
      candleState,
      mtf: {
        htfCandles: htfParsed && htfParsed.candles.length >= 25 ? htfParsed.candles : undefined,
        htfTimeframe: typeof req.body?.htfTimeframe === 'string' ? req.body.htfTimeframe : undefined,
        mtfCandles: mtfParsed && mtfParsed.candles.length >= 25 ? mtfParsed.candles : undefined,
        mtfTimeframe: typeof req.body?.mtfTimeframe === 'string' ? req.body.mtfTimeframe : undefined,
      },
      riskOptions: {
        contractStyle:
          req.body?.contractStyle === 'BINARY' || req.body?.contractStyle === 'CONVENTIONAL'
            ? req.body.contractStyle
            : undefined,
        payoutPct:
          req.body?.payoutPct !== undefined && Number.isFinite(Number(req.body.payoutPct))
            ? Number(req.body.payoutPct)
            : undefined,
      },
    });

    const saveToHistory = req.body?.saveToHistory !== false;
    const historyRecord = saveToHistory
      ? await saveTradingAnalysisRecord(userId, analysis)
      : undefined;
    if (historyRecord) analysis.id = historyRecord.id;

    return res.json({ analysis, historyRecord });
  });

  router.get('/trading/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const records = await listTradingHistory(req.dbUser!.id, {
        asset: typeof req.query.asset === 'string' ? req.query.asset : undefined,
        strategy: typeof req.query.strategy === 'string' ? req.query.strategy : undefined,
        timeframe: typeof req.query.timeframe === 'string' ? req.query.timeframe : undefined,
        outcome:
          typeof req.query.outcome === 'string'
            ? (req.query.outcome as TradingOutcome | 'ALL')
            : undefined,
        fromDate: typeof req.query.from === 'string' ? req.query.from : undefined,
        toDate: typeof req.query.to === 'string' ? req.query.to : undefined,
      });
      return res.json({ records });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load trading analysis history.',
      });
    }
  });

  router.patch('/trading/history/:id/outcome', requireAuth, async (req: AuthRequest, res) => {
    const outcome = String(req.body?.outcome || '').toUpperCase() as TradingOutcome;
    const valid: TradingOutcome[] = ['PENDING', 'WIN', 'LOSS', 'BREAKEVEN', 'SKIPPED'];
    if (!valid.includes(outcome)) {
      return res
        .status(400)
        .json({ error: 'Outcome must be PENDING, WIN, LOSS, BREAKEVEN, or SKIPPED.' });
    }
    try {
      const updated = await verifyTradingOutcome(
        req.dbUser!.id,
        req.params.id,
        outcome,
        typeof req.body?.outcomeNotes === 'string' ? req.body.outcomeNotes : undefined
      );
      if (!updated) {
        return res.status(404).json({ error: 'Trading analysis record not found.' });
      }
      return res.json({ record: updated });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update trading outcome.',
      });
    }
  });

  router.delete('/trading/history/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await deleteTradingHistoryRecord(req.dbUser!.id, req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Trading analysis record not found.' });
      }
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete trading analysis record.',
      });
    }
  });

  router.post('/trading/validate', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`trading-validate:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Validation framework rate limit reached.' });
    }

    const horizonBars = Number(req.body?.horizonBars) || 3;
    const rawCandles = req.body?.candlesInput ?? req.body?.candles;
    let datasetName =
      typeof req.body?.datasetName === 'string' && req.body.datasetName.trim()
        ? req.body.datasetName.trim().slice(0, 80)
        : '';
    let candles = [] as ReturnType<typeof parseOhlcvInput>['candles'];
    let timeframe = '5m';

    if (req.body?.sourceMode === 'twelvedata') {
      const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol.trim() : '';
      const interval = typeof req.body?.interval === 'string' ? req.body.interval.trim() : '5min';
      const outputsize = Math.min(2000, Math.max(40, Number(req.body?.outputsize) || 240));
      try {
        const series = await marketDataService.fetchHistoricalSeries({
          symbol,
          interval,
          outputsize,
          exchange: typeof req.body?.exchange === 'string' ? req.body.exchange : undefined,
          startDate: typeof req.body?.startDate === 'string' ? req.body.startDate : undefined,
          endDate: typeof req.body?.endDate === 'string' ? req.body.endDate : undefined,
        });
        if (series.candles.length < 40) {
          return res.status(400).json({
            error: `Twelve Data returned only ${series.candles.length} valid candles for ${series.symbol} (${series.interval}). Minimum 40 bars required for walk-forward validation.`,
          });
        }
        candles = toEngineCandles(series);
        timeframe = series.interval;
        if (!datasetName) {
          datasetName = `Twelve Data: ${series.symbol} (${series.interval} · ${series.candles.length} bars)`;
        }
      } catch (err) {
        if (err instanceof MarketDataError) {
          return res.status(err.statusCode).json({
            error: err.message,
            code: err.code,
            feedState: err.feedState,
          });
        }
        return res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to fetch historical candles from Twelve Data.',
        });
      }
    } else if (rawCandles) {
      const parsed = parseOhlcvInput(rawCandles);
      if (parsed.error || parsed.candles.length < 40) {
        return res.status(400).json({
          error:
            parsed.error ||
            'Custom validation requires at least 40 OHLCV candles for walk-forward and out-of-sample testing.',
        });
      }
      candles = parsed.candles;
      if (!datasetName) datasetName = `Custom OHLCV Dataset (${candles.length} bars)`;
    } else {
      const allowedIds: BenchmarkDatasetId[] = [
        'multi-regime-eurusd-1m',
        'trending-up-btc-15m',
        'choppy-range-xauusd-5m',
        'breakout-retest-nas100-5m',
      ];
      const requestedId = allowedIds.includes(req.body?.datasetId)
        ? (req.body.datasetId as BenchmarkDatasetId)
        : 'multi-regime-eurusd-1m';
      const bench = generateBenchmarkDataset(requestedId);
      datasetName = bench.name;
      timeframe = bench.timeframe;
      candles = bench.candles;
    }

    const report = runValidationFramework({
      datasetName,
      candles,
      timeframe,
      horizonBars,
      spreadBps: req.body?.spreadBps !== undefined ? Number(req.body.spreadBps) : undefined,
      slippageBps: req.body?.slippageBps !== undefined ? Number(req.body.slippageBps) : undefined,
      commissionBps:
        req.body?.commissionBps !== undefined ? Number(req.body.commissionBps) : undefined,
      binaryPayoutPct:
        req.body?.binaryPayoutPct !== undefined && req.body.binaryPayoutPct !== null
          ? Number(req.body.binaryPayoutPct)
          : undefined,
    });
    return res.json({ report });
  });

  // ---------------- Device Control & Permissions Routes ----------------

  router.get('/device-control/permissions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const permissions = await listUserPermissions(req.dbUser!.id);
      return res.json({ permissions });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load permissions.',
      });
    }
  });

  router.put('/device-control/permissions/:key', requireAuth, async (req: AuthRequest, res) => {
    const key = req.params.key as PermissionKey;
    if (!PERMISSION_CATALOG.some((p) => p.permissionKey === key)) {
      return res.status(400).json({ error: 'Unknown permission key.' });
    }
    try {
      const updated = await updateUserPermission(req.dbUser!.id, key, {
        granted: typeof req.body?.granted === 'boolean' ? req.body.granted : undefined,
        requiresConfirmation:
          typeof req.body?.requiresConfirmation === 'boolean'
            ? req.body.requiresConfirmation
            : undefined,
      });
      return res.json({ permission: updated });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update permission.',
      });
    }
  });

  router.get('/device-control/devices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const devices = await listDeviceConnections(req.dbUser!.id);
      return res.json({ devices });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load device connections.',
      });
    }
  });

  router.post('/device-control/devices/pair', requireAuth, async (req: AuthRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const platform = req.body?.platform;
    if (!['WINDOWS', 'ANDROID', 'MACOS', 'LINUX'].includes(platform)) {
      return res
        .status(400)
        .json({ error: 'Platform must be WINDOWS, ANDROID, MACOS, or LINUX.' });
    }
    try {
      const paired = await createAgentPairing(req.dbUser!.id, {
        name: name || `${platform} Companion Agent`,
        platform,
      });
      return res.json(paired);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create agent pairing.',
      });
    }
  });

  router.delete('/device-control/devices/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const revoked = await revokeDeviceConnection(req.dbUser!.id, req.params.id);
      if (!revoked) {
        return res
          .status(404)
          .json({ error: 'Device agent not found or cannot be revoked.' });
      }
      return res.json({ revoked: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to revoke device agent.',
      });
    }
  });

  // ---------------- Automation Task Planning & Execution ----------------

  router.get('/device-control/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tasks = await listAutomationTasks(req.dbUser!.id);
      return res.json({ tasks });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load automation tasks.',
      });
    }
  });

  router.post('/device-control/tasks', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-create:${userId}`, 25, 60_000)) {
      return res.status(429).json({ error: 'Automation planning rate limit reached.' });
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : title;
    const rawSteps = Array.isArray(req.body?.steps) ? req.body.steps : [];
    if (!title || rawSteps.length === 0) {
      return res.status(400).json({ error: 'Task title and at least one step are required.' });
    }
    try {
      const task = await createAutomationTask(userId, {
        title,
        goal,
        steps: rawSteps.map((s: Record<string, unknown>) => ({
          actionType: String(s?.actionType || 'browser_navigate'),
          target: typeof s?.target === 'string' ? s.target : '',
          payload:
            s?.payload && typeof s.payload === 'object'
              ? (s.payload as Record<string, unknown>)
              : undefined,
        })),
      });
      return res.json({ task });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create automation task.',
      });
    }
  });

  router.post('/device-control/tasks/:id/execute', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-exec:${userId}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Automation execution rate limit reached.' });
    }
    try {
      const result = await executeAutomationTask(userId, req.params.id, {
        confirmed: Boolean(req.body?.confirmed),
      });
      if (!result.task) {
        return res.status(404).json({ error: result.blockedReason || 'Task not found.' });
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Automation execution failed.',
      });
    }
  });

  router.post('/device-control/emergency-stop', requireAuth, async (req: AuthRequest, res) => {
    try {
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 200)
          : 'User triggered Emergency Stop';
      const result = await emergencyStopAll(req.dbUser!.id, reason);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Emergency stop failed.',
      });
    }
  });

  router.get('/device-control/logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const limit = Number(req.query.limit) || 60;
      const logs = await listActionLogs(req.dbUser!.id, limit);
      return res.json({ logs });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load action audit logs.',
      });
    }
  });

  // ---------------- Autonomous Android UI Agent Planning ----------------

  router.post('/automation/plan', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-plan:${userId}`, 30, 60_000)) {
      return res.status(429).json({ error: 'Task planner rate limit reached.' });
    }
    const command = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    if (!command) {
      return res.status(400).json({ error: 'Command text is required.' });
    }
    const result = await planNaturalLanguageTask(userId, {
      command,
      foregroundApp:
        req.body?.foregroundApp && typeof req.body.foregroundApp === 'object'
          ? req.body.foregroundApp
          : undefined,
      installedApps: Array.isArray(req.body?.installedApps) ? req.body.installedApps : undefined,
      screenElements: Array.isArray(req.body?.screenElements) ? req.body.screenElements : undefined,
    });
    if (!result.success) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ plan: result.plan });
  });

  router.post('/automation/next-step', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`automation-next-step:${userId}`, 45, 60_000)) {
      return res.status(429).json({ error: 'UI agent loop rate limit reached.' });
    }
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';
    if (!goal) {
      return res.status(400).json({ error: 'Goal is required.' });
    }
    const result = await decideNextUiStep(userId, {
      goal,
      stepIndex: Number(req.body?.stepIndex) || 1,
      previousActions: Array.isArray(req.body?.previousActions) ? req.body.previousActions : [],
      foregroundApp:
        req.body?.foregroundApp && typeof req.body.foregroundApp === 'object'
          ? req.body.foregroundApp
          : undefined,
      elements: Array.isArray(req.body?.elements) ? req.body.elements : [],
      screenshotBase64:
        typeof req.body?.screenshotBase64 === 'string' ? req.body.screenshotBase64 : undefined,
    });
    if (!result.success) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ decision: result.decision });
  });

  return router;
}
