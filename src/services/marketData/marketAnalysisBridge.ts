import type {
  MarketDataSeriesResult,
  MarketDataValidationReport,
  OhlcvCandle,
  TradingChartAnalysis,
  TradingHistoryRecord,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import { formatPrice } from '../trading/indicators.ts';
import { saveTradingAnalysisRecord } from '../trading/historyService.ts';
import {
  buildOhlcvTradingAnalysis,
  type MtfFeedInput,
  type RiskExpiryOptions,
} from '../trading/scoringEngine.ts';
import {
  assertValidTwelveDataInterval,
  isOtcSymbolOrLabel,
  mapMarketClassificationToTradingType,
} from './providerInterface.ts';
import { marketDataService } from './marketDataService.ts';

const AUTO_HTF_MAP: Partial<Record<TwelveDataInterval, TwelveDataInterval>> = {
  '1min': '15min',
  '5min': '1h',
  '15min': '4h',
  '30min': '4h',
  '45min': '4h',
  '1h': '1day',
  '2h': '1day',
  '4h': '1day',
  '1day': '1week',
  '1week': '1month',
};

export function toEngineCandles(series: MarketDataSeriesResult): OhlcvCandle[] {
  return series.candles.map((c) => ({
    timestamp: c.datetime,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume ?? undefined,
  }));
}

export async function runLiveTwelveDataAnalysis(params: {
  userId: number;
  symbol: string;
  interval: string;
  outputsize?: number;
  exchange?: string;
  includeHtf?: boolean;
  riskOptions?: RiskExpiryOptions;
  saveToHistory?: boolean;
}): Promise<{
  series: MarketDataSeriesResult;
  htfSeries?: MarketDataSeriesResult | null;
  analysis: TradingChartAnalysis;
  historyRecord?: TradingHistoryRecord;
}> {
  const interval = assertValidTwelveDataInterval(params.interval);
  const series = await marketDataService.fetchHistoricalSeries({
    symbol: params.symbol,
    interval,
    outputsize: params.outputsize,
    exchange: params.exchange,
  });

  let htfSeries: MarketDataSeriesResult | null = null;
  let mtfInput: MtfFeedInput | undefined;
  const htfInterval = params.includeHtf ? AUTO_HTF_MAP[interval] : undefined;
  if (htfInterval) {
    try {
      htfSeries = await marketDataService.fetchHistoricalSeries({
        symbol: series.symbol,
        interval: htfInterval,
        outputsize: 80,
        exchange: params.exchange,
      });
      if (htfSeries.candles.length >= 25) {
        mtfInput = {
          htfTimeframe: htfInterval,
          htfCandles: toEngineCandles(htfSeries),
        };
      }
    } catch {
      // HTF failure is non-fatal; single-TF limitation is documented transparently
      htfSeries = null;
    }
  }

  const engineCandles = toEngineCandles(series);
  const latestBar = series.candles[series.candles.length - 1];
  const candleState = latestBar ? (latestBar.isClosed ? 'CLOSED' : 'FORMING') : 'UNKNOWN';

  const validationNote =
    series.validation.qualityTier === 'LOW' || series.validation.qualityTier === 'INVALID'
      ? `Market data validation (${series.validation.qualityTier}): ${series.validation.notes.join(' ')}`
      : null;

  const analysis = buildOhlcvTradingAnalysis({
    asset: series.symbol,
    marketType: mapMarketClassificationToTradingType(series.marketClassification),
    brokerOrProvider: series.exchange
      ? `Twelve Data (${series.exchange})`
      : 'Twelve Data API',
    timeframe: series.interval,
    candles: engineCandles,
    candleState,
    mtf: mtfInput,
    riskOptions: params.riskOptions,
    feedConflictReport: validationNote,
    providerMetadata: {
      marketSourceClassification: series.marketClassification,
      providerDataAgeSec: series.dataAgeSec,
      providerCandleCount: series.candles.length,
      providerDeliveryMode: series.deliveryMode,
      validationReport: series.validation,
      brokerDataSourceLabel: `Twelve Data (${series.deliveryMode})`,
    },
  });

  if (series.validation.staleData) {
    analysis.analysisLimitations = [
      ...analysis.analysisLimitations,
      `Twelve Data latest candle timestamp (${series.dataTimestamp}) is ${series.dataAgeSec}s old — market may be closed or delayed.`,
    ];
  }

  const historyRecord =
    params.saveToHistory !== false
      ? await saveTradingAnalysisRecord(params.userId, analysis)
      : undefined;
  if (historyRecord) {
    analysis.id = historyRecord.id;
  }

  return {
    series,
    htfSeries,
    analysis,
    historyRecord,
  };
}

export function checkVisionVsProviderCompatibility(params: {
  visualAsset?: string;
  visualTimeframe?: string;
  visualMarketType?: string;
  visualSummaryText?: string;
  providerSeries: MarketDataSeriesResult;
  validation?: MarketDataValidationReport;
}): string | null {
  const conflicts: string[] = [];

  if (
    params.visualMarketType === 'OTC' ||
    isOtcSymbolOrLabel(params.visualAsset || '')
  ) {
    conflicts.push(
      `Chart screenshot shows an OTC market (${params.visualAsset || 'OTC'}), whereas Twelve Data (${params.providerSeries.symbol}) provides standard spot/exchange data. Do NOT mix OTC prices with spot Forex.`
    );
  }

  const cleanVisual = (params.visualAsset || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const cleanProvider = params.providerSeries.symbol.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (
    cleanVisual &&
    !/UNKNOWN|UNCLEAR/.test(cleanVisual) &&
    cleanProvider &&
    !cleanVisual.includes(cleanProvider) &&
    !cleanProvider.includes(cleanVisual)
  ) {
    conflicts.push(
      `Symbol mismatch: chart screenshot appears to show "${params.visualAsset}" while Twelve Data feed is "${params.providerSeries.symbol}".`
    );
  }

  if (params.visualTimeframe && !/unknown|unclear/i.test(params.visualTimeframe)) {
    const tfNorm = (s: string) =>
      s
        .toLowerCase()
        .replace(/min$/i, 'm')
        .replace(/day$/i, 'd')
        .replace(/week$/i, 'w')
        .replace(/month$/i, 'mo')
        .trim();
    if (tfNorm(params.visualTimeframe) !== tfNorm(params.providerSeries.interval)) {
      conflicts.push(
        `Timeframe mismatch: screenshot shows "${params.visualTimeframe}" while Twelve Data feed is "${params.providerSeries.interval}".`
      );
    }
  }

  if (params.providerSeries.validation.staleData) {
    conflicts.push(
      `Twelve Data feed age is ${params.providerSeries.dataAgeSec}s (${params.providerSeries.dataTimestamp}); verify whether the live chart market is open or delayed.`
    );
  }

  if (params.providerSeries.latestPrice && params.visualSummaryText) {
    const numMatches = params.visualSummaryText.match(/\b\d+\.\d{2,6}\b/g);
    if (numMatches && numMatches.length > 0) {
      const refPrice = params.providerSeries.latestPrice;
      const parsedPrices = numMatches
        .map((m) => Number(m))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (parsedPrices.length > 0) {
        const closestDiffPct = Math.min(
          ...parsedPrices.map((p) => (Math.abs(p - refPrice) / refPrice) * 100)
        );
        if (closestDiffPct > 2.5) {
          conflicts.push(
            `Visible chart price level differs by ${closestDiffPct.toFixed(2)}% from Twelve Data latest close (${formatPrice(refPrice)}).`
          );
        }
      }
    }
  }

  return conflicts.length > 0 ? conflicts.join(' ') : null;
}
