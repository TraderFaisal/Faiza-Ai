import React, { useEffect, useRef, useState } from 'react';
import { formatDateTime12h } from '../../utils/timeFormat.ts';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CandlestickChart,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Eye,
  Globe,
  Layers,
  Mic,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Timer,
  TrendingDown,
  TrendingUp,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type {
  MarketSymbolSearchResult,
  TradingChartAnalysis,
  TradingMarketType,
  TradingSignalDecision,
  TradingVoiceCommandType,
  TwelveDataInterval,
} from '../../types/faiza.ts';
import { LiveMarketChart } from './LiveMarketChart.tsx';
import { MarketWatchlistPanel } from './MarketWatchlistPanel.tsx';

const TWELVE_DATA_INTERVALS: TwelveDataInterval[] = [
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
];

const SAMPLE_OHLCV_CSV = `timestamp,open,high,low,close,volume
2026-11-30T10:00:00Z,1.08420,1.08455,1.08405,1.08448,142
2026-11-30T10:01:00Z,1.08448,1.08482,1.08438,1.08475,168
2026-11-30T10:02:00Z,1.08475,1.08505,1.08468,1.08496,155
2026-11-30T10:03:00Z,1.08496,1.08518,1.08482,1.08510,149
2026-11-30T10:04:00Z,1.08510,1.08542,1.08502,1.08534,173
2026-11-30T10:05:00Z,1.08534,1.08558,1.08520,1.08550,164
2026-11-30T10:06:00Z,1.08550,1.08572,1.08538,1.08565,152
2026-11-30T10:07:00Z,1.08565,1.08586,1.08548,1.08574,148
2026-11-30T10:08:00Z,1.08574,1.08595,1.08555,1.08588,162
2026-11-30T10:09:00Z,1.08588,1.08612,1.08576,1.08605,179
2026-11-30T10:10:00Z,1.08605,1.08620,1.08585,1.08592,135
2026-11-30T10:11:00Z,1.08592,1.08602,1.08565,1.08572,128
2026-11-30T10:12:00Z,1.08572,1.08580,1.08548,1.08556,131
2026-11-30T10:13:00Z,1.08556,1.08564,1.08535,1.08542,124
2026-11-30T10:14:00Z,1.08542,1.08555,1.08524,1.08532,129
2026-11-30T10:15:00Z,1.08532,1.08545,1.08518,1.08536,138
2026-11-30T10:16:00Z,1.08536,1.08562,1.08522,1.08555,158
2026-11-30T10:17:00Z,1.08555,1.08584,1.08545,1.08578,184
2026-11-30T10:18:00Z,1.08578,1.08610,1.08570,1.08602,196
2026-11-30T10:19:00Z,1.08602,1.08638,1.08595,1.08632,218
2026-11-30T10:20:00Z,1.08632,1.08660,1.08622,1.08654,226
2026-11-30T10:21:00Z,1.08654,1.08675,1.08640,1.08668,205
2026-11-30T10:22:00Z,1.08668,1.08692,1.08655,1.08685,214
2026-11-30T10:23:00Z,1.08685,1.08710,1.08672,1.08702,231
2026-11-30T10:24:00Z,1.08702,1.08718,1.08665,1.08672,144
2026-11-30T10:25:00Z,1.08672,1.08684,1.08642,1.08648,139
2026-11-30T10:26:00Z,1.08648,1.08658,1.08622,1.08634,132
2026-11-30T10:27:00Z,1.08634,1.08678,1.08628,1.08674,195
2026-11-30T10:28:00Z,1.08674,1.08712,1.08668,1.08706,242`;

export function formatFaizaMarketIntelligenceReport(a: TradingChartAnalysis): string {
  const sb = a.scoreBreakdown;
  return [
    'FAIZA MARKET INTELLIGENCE',
    '-------------------------',
    `Asset: ${a.asset}`,
    `Market Type: ${a.marketType || 'Unknown'}`,
    `Broker / Provider: ${a.brokerOrProvider || 'Unknown'}`,
    `Data Source: ${a.dataSource}`,
    ...(a.marketSourceClassification ? [`Source Classification: ${a.marketSourceClassification}`] : []),
    ...(a.providerDeliveryMode ? [`Feed Mode: ${a.providerDeliveryMode}`] : []),
    ...(typeof a.providerDataAgeSec === 'number' ? [`Feed Age: ${a.providerDataAgeSec}s`] : []),
    `Timeframe: ${a.timeframe}`,
    `Data Timestamp: ${a.dataTimestamp || a.analyzedAt}`,
    `Candle Status: ${a.candleState}`,
    '',
    `MARKET REGIME: ${a.marketCondition}`,
    `TREND: ${a.trend}`,
    `MARKET STRUCTURE: ${a.marketStructure}`,
    `EMA 7: ${a.ema7Label || 'N/A'}`,
    `EMA 21: ${a.ema21Label || 'N/A'}`,
    `RSI: ${a.rsiSummary || 'N/A'}`,
    `ATR / VOLATILITY: ${a.atrVolatility || 'N/A'}`,
    `SUPPORT: ${a.support}`,
    `RESISTANCE: ${a.resistance}`,
    `LIQUIDITY: ${a.liquidity || 'N/A'}`,
    `PRICE ACTION: ${a.candleAnalysis}`,
    `MOMENTUM: ${a.momentum}`,
    `MULTI-TIMEFRAME: ${a.multiTimeframe?.summary || 'Single-timeframe analysis only.'}`,
    '',
    `STRATEGY DETECTED: ${a.strategyDetected}`,
    `BULLISH SCORE: ${a.bullishScore}`,
    `BEARISH SCORE: ${a.bearishScore}`,
    `SETUP QUALITY: ${a.setupStrength}/100 (${sb?.setupQualityBand || 'Analytical Confluence Only'}) [Trend ${sb?.trendAlignment ?? 0}/20 · Zone ${sb?.keyZoneQuality ?? 0}/20 · PA ${sb?.priceActionConfirmation ?? 0}/20 · Mom ${sb?.momentum ?? 0}/15 · Struct ${sb?.marketStructure ?? 0}/15 · Risk ${sb?.riskAndContext ?? 0}/10]`,
    '',
    `DECISION: ${a.decision}`,
    `CONFIRMATION: ${a.confirmation || 'N/A'}`,
    `INVALIDATION: ${a.invalidationConditions}`,
    `OPPOSING EVIDENCE: ${a.conflictingEvidence.length ? a.conflictingEvidence.join(' | ') : 'None'}`,
    `REASONS: ${a.evidence.length ? a.evidence.join(' | ') : 'None'}`,
    `HARD NO-SIGNAL FILTERS: ${a.hardNoSignalFilters?.length ? a.hardNoSignalFilters.join(' | ') : 'None'}`,
    `EXPIRY / RISK GUIDANCE: ${a.riskAndExpiry?.stopInvalidation || a.invalidationConditions} · ${a.riskAndExpiry?.expiryGuidance || ''}`,
    `DATA QUALITY: ${a.dataQuality} (${a.dataCompleteness || ''} · ${a.priceFeedConsistency || ''})`,
    `ANALYSIS LIMITATIONS: ${a.analysisLimitations?.length ? a.analysisLimitations.join(' | ') : 'None'}`,
    `FINAL SUMMARY: ${a.summary}`,
  ].join('\n');
}

const VOICE_QUICK_COMMANDS: Array<{
  id: TradingVoiceCommandType;
  label: string;
  phrase: string;
}> = [
  { id: 'full_analysis', label: 'Analyze Chart', phrase: 'Faiza, analyze this chart.' },
  { id: 'explain_trend', label: 'Current Trend', phrase: 'Explain the current trend.' },
  { id: 'find_sr', label: 'Zones & Liquidity', phrase: 'Find support, resistance, and liquidity.' },
  { id: 'explain_last_20', label: 'Last 20 Candles', phrase: 'Explain the last 20 candles.' },
  { id: 'detect_breakout', label: 'Breakout & Retest', phrase: 'Check Strategy B breakout and retest.' },
  { id: 'check_reversal', label: 'Sweep & Reversal', phrase: 'Check Strategy C liquidity sweep and reversal.' },
  { id: 'explain_no_signal', label: 'Why No Signal?', phrase: 'Explain why there is no signal.' },
  { id: 'reanalyze_next_candle', label: 'Next Candle Close', phrase: 'Reanalyze after the next candle closes.' },
];

function getDecisionTone(decision: TradingSignalDecision): {
  colorClass: string;
  kind: 'BULL' | 'BEAR' | 'WAIT' | 'NEUTRAL';
} {
  if (decision === 'CONFIRMED BULLISH SETUP' || decision === 'CALL BIAS') {
    return { colorClass: 'text-emerald-600 dark:text-emerald-400', kind: 'BULL' };
  }
  if (decision === 'CONFIRMED BEARISH SETUP' || decision === 'PUT BIAS') {
    return { colorClass: 'text-rose-600 dark:text-rose-400', kind: 'BEAR' };
  }
  if (decision === 'WAIT') {
    return { colorClass: 'text-sky-600 dark:text-[#77DDF7]', kind: 'WAIT' };
  }
  return { colorClass: 'text-amber-600 dark:text-amber-300', kind: 'NEUTRAL' };
}

export const TradingVisionDashboard: React.FC = () => {
  const {
    screenSourceType,
    screenShareStatus,
    isAnalyzingScreen,
    lastChartAnalysis,
    saveChartSnapshotsOptIn,
    setSaveChartSnapshotsOptIn,
    pendingOhlcvInput,
    setPendingOhlcvInput,
    analyzeTradingOhlcv,
    nextCandleCountdownSec,
    nextCandleTargetLabel,
    scheduleNextCandleReanalysis,
    cancelNextCandleReanalysis,
    handleTradingVisionCommand,
    speakText,
    marketSymbol,
    setMarketSymbol,
    marketInterval,
    setMarketInterval,
    marketExchange,
    setMarketExchange,
    marketQuote,
    marketSeries,
    marketStatus,
    marketFeedState,
    marketError,
    marketAutoRefresh,
    setMarketAutoRefresh,
    marketHybridPairEnabled,
    setMarketHybridPairEnabled,
    recentMarketSymbols,
    refreshMarketStatus,
    refreshMarketFeed,
    analyzeLiveMarketSymbol,
  } = useFaiza();

  const [ohlcvOpen, setOhlcvOpen] = useState(false);
  const [mtfOpen, setMtfOpen] = useState(false);
  const [ohlcvAsset, setOhlcvAsset] = useState('EUR/USD');
  const [ohlcvMarketType, setOhlcvMarketType] = useState<TradingMarketType>('Forex');
  const [ohlcvBroker, setOhlcvBroker] = useState('');
  const [ohlcvTimeframe, setOhlcvTimeframe] = useState('1m');
  const [ohlcvCandleState, setOhlcvCandleState] = useState<'CLOSED' | 'FORMING'>('CLOSED');
  const [contractStyle, setContractStyle] = useState<'CONVENTIONAL' | 'BINARY'>('CONVENTIONAL');
  const [payoutPctInput, setPayoutPctInput] = useState('85');
  const [htfTimeframe, setHtfTimeframe] = useState('15m');
  const [htfCandlesInput, setHtfCandlesInput] = useState('');
  const [mtfTimeframe, setMtfTimeframe] = useState('5m');
  const [mtfCandlesInput, setMtfCandlesInput] = useState('');
  const [selectedScheduleTf, setSelectedScheduleTf] = useState('1m');
  const [copiedReport, setCopiedReport] = useState(false);

  // Twelve Data Symbol Search & Live Controls
  const [symbolQuery, setSymbolQuery] = useState(marketSymbol);
  const [searchResults, setSearchResults] = useState<MarketSymbolSearchResult[]>([]);
  const [searchingSymbols, setSearchingSymbols] = useState(false);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [includeHtfLive, setIncludeHtfLive] = useState(true);
  const [loadingLiveFeed, setLoadingLiveFeed] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSymbolQuery(marketSymbol);
  }, [marketSymbol]);

  useEffect(() => {
    void refreshMarketStatus(false);
  }, [refreshMarketStatus]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = symbolQuery.trim();
    if (!searchDropdownOpen || trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearchingSymbols(true);
      void apiClient
        .searchMarketSymbols({ query: trimmed, limit: 12 })
        .then((res) => setSearchResults(res.results || []))
        .catch(() => setSearchResults([]))
        .finally(() => setSearchingSymbols(false));
    }, 320);
    return () => clearTimeout(timer);
  }, [symbolQuery, searchDropdownOpen]);

  const handleSelectMarketSymbol = (item: MarketSymbolSearchResult) => {
    setMarketSymbol(item.symbol);
    setMarketExchange(item.exchange || '');
    setSymbolQuery(item.symbol);
    setSearchDropdownOpen(false);
    void refreshMarketFeed({
      symbol: item.symbol,
      interval: marketInterval,
      exchange: item.exchange || '',
      fresh: true,
      includeSeries: true,
    });
  };

  const handleRefreshLiveFeed = async () => {
    const targetSym = symbolQuery.trim() || marketSymbol;
    if (!targetSym) return;
    setMarketSymbol(targetSym);
    setLoadingLiveFeed(true);
    try {
      await refreshMarketFeed({
        symbol: targetSym,
        interval: marketInterval,
        exchange: marketExchange,
        fresh: true,
        includeSeries: true,
      });
    } finally {
      setLoadingLiveFeed(false);
    }
  };

  const handleAnalyzeLiveChart = async () => {
    const targetSym = symbolQuery.trim() || marketSymbol;
    if (!targetSym) return;
    setMarketSymbol(targetSym);
    const payoutNum = Number(payoutPctInput);
    await analyzeLiveMarketSymbol({
      symbol: targetSym,
      interval: marketInterval,
      exchange: marketExchange || undefined,
      includeHtf: includeHtfLive,
      contractStyle,
      payoutPct:
        contractStyle === 'BINARY' && Number.isFinite(payoutNum) && payoutNum > 0
          ? payoutNum
          : undefined,
      saveToHistory: true,
    });
  };

  const handleCopyReport = async () => {
    if (!lastChartAnalysis) return;
    try {
      await navigator.clipboard.writeText(formatFaizaMarketIntelligenceReport(lastChartAnalysis));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRunOhlcv = () => {
    if (!pendingOhlcvInput.trim()) return;
    const payoutNum = Number(payoutPctInput);
    void analyzeTradingOhlcv({
      asset: ohlcvAsset.trim() || 'OHLCV Asset',
      marketType: ohlcvMarketType,
      brokerOrProvider: ohlcvBroker.trim() || undefined,
      timeframe: ohlcvTimeframe.trim() || '1m',
      candlesInput: pendingOhlcvInput,
      candleState: ohlcvCandleState,
      htfCandlesInput: htfCandlesInput.trim() || undefined,
      htfTimeframe: htfTimeframe.trim() || undefined,
      mtfCandlesInput: mtfCandlesInput.trim() || undefined,
      mtfTimeframe: mtfTimeframe.trim() || undefined,
      contractStyle,
      payoutPct:
        contractStyle === 'BINARY' && Number.isFinite(payoutNum) && payoutNum > 0
          ? payoutNum
          : undefined,
      saveToHistory: true,
    });
  };

  const a = lastChartAnalysis;
  const totalConfluence = a ? Math.max(1, a.bullishScore + a.bearishScore) : 1;
  const bullPct = a ? Math.round((a.bullishScore / totalConfluence) * 100) : 50;
  const decisionTone = a ? getDecisionTone(a.decision) : getDecisionTone('NO SIGNAL');

  return (
    <div className="space-y-4">
      {/* Trading Vision Status & Candle-Close Scheduler Strip */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-sky-600 dark:text-[#77DDF7]">
              <Eye className="w-3.5 h-3.5" />
              <span>VISION SOURCE: {screenSourceType}</span>
            </span>
            <span className="text-slate-300 dark:text-white/25">|</span>
            <span className="font-mono text-[11px] text-slate-600 dark:text-[#8E9BB2]">
              STREAM: {screenShareStatus}
            </span>
            {a && (
              <>
                <span className="text-slate-300 dark:text-white/25">|</span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    a.chartDetected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {a.chartDetected ? 'CHART DETECTED' : 'NO VALID CHART'}
                </span>
                <span className="text-slate-300 dark:text-white/25">|</span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    a.candleState === 'FORMING'
                      ? 'text-amber-600 dark:text-amber-300'
                      : a.candleState === 'CLOSED'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  CANDLE: {a.candleState}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#CBD5EA] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveChartSnapshotsOptIn}
                onChange={(e) => setSaveChartSnapshotsOptIn(e.target.checked)}
                className="accent-[#77DDF7] rounded"
              />
              <span>Save snapshot to history (opt-in)</span>
            </label>

            <div className="flex items-center gap-1.5">
              <select
                value={selectedScheduleTf}
                onChange={(e) => setSelectedScheduleTf(e.target.value)}
                aria-label="Candle timeframe for scheduled reanalysis"
                className="px-2 py-1 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              >
                {['1m', '3m', '5m', '15m', '1h'].map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
              {nextCandleCountdownSec !== null ? (
                <button
                  type="button"
                  onClick={cancelNextCandleReanalysis}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 tabular-nums"
                >
                  <Timer className="w-3.5 h-3.5 animate-pulse" />
                  <span>
                    {nextCandleTargetLabel} close in {nextCandleCountdownSec}s
                  </span>
                  <X className="w-3 h-3" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={screenShareStatus !== 'ACTIVE'}
                  onClick={() => scheduleNextCandleReanalysis(selectedScheduleTf)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] disabled:opacity-45"
                >
                  <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-[#77DDF7]" />
                  <span>Auto-Reanalyze on Close</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Twelve Data Real-Time Market Feed & Symbol Control */}
        <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-sky-600 dark:text-[#77DDF7]">
                <Globe className="w-3.5 h-3.5" />
                <span>TWELVE DATA LIVE MARKET FEED</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                  marketFeedState === 'CONNECTED'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : marketFeedState === 'CACHED' || marketFeedState === 'UPDATING' || marketFeedState === 'LOADING'
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-[#77DDF7]'
                      : marketFeedState === 'DELAYED' || marketFeedState === 'RATE_LIMITED'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                }`}
              >
                {marketFeedState}
              </span>
              {marketStatus && (
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                  {marketStatus.configured
                    ? `KEY: ${marketStatus.keySource} (${marketStatus.keyMasked || 'SET'}) · ${marketStatus.deliveryMode}`
                    : 'API KEY NOT SET'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#CBD5EA] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={marketHybridPairEnabled}
                  onChange={(e) => setMarketHybridPairEnabled(e.target.checked)}
                  className="accent-[#77DDF7] rounded"
                />
                <span>Pair live feed with Vision charts</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#CBD5EA] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={marketAutoRefresh}
                  onChange={(e) => setMarketAutoRefresh(e.target.checked)}
                  className="accent-[#B78CFF] rounded"
                />
                <span>Auto-Refresh</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#CBD5EA] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeHtfLive}
                  onChange={(e) => setIncludeHtfLive(e.target.checked)}
                  className="accent-[#77DDF7] rounded"
                />
                <span>Auto HTF Check</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
            {/* Debounced Symbol Search */}
            <div ref={searchBoxRef} className="sm:col-span-5 relative">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={symbolQuery}
                  onFocus={() => setSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setSymbolQuery(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setSearchDropdownOpen(false);
                      void handleRefreshLiveFeed();
                    }
                  }}
                  placeholder="Search symbol (EUR/USD, BTC/USD, AAPL, XAU/USD...)"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
              </div>

              {searchDropdownOpen && symbolQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-1 z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1020] shadow-xl p-1 space-y-0.5">
                  {searchingSymbols ? (
                    <div className="px-3 py-2 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                      Searching Twelve Data instruments...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-3 py-2 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                      No matching Twelve Data symbols found.
                    </div>
                  ) : (
                    searchResults.map((item, idx) => (
                      <button
                        key={`${item.symbol}-${item.exchange}-${idx}`}
                        type="button"
                        onClick={() => handleSelectMarketSymbol(item)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-sky-600 dark:text-[#77DDF7]">
                            {item.symbol}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-600 dark:text-[#CBD5EA] truncate">
                            {item.instrumentName}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] shrink-0">
                          {item.exchange || item.marketClassification} · {item.instrumentType}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <input
                type="text"
                value={marketExchange}
                onChange={(e) => setMarketExchange(e.target.value)}
                placeholder="Exchange (opt)"
                aria-label="Market exchange"
                className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />
            </div>

            <div className="sm:col-span-2">
              <select
                value={marketInterval}
                onChange={(e) => setMarketInterval(e.target.value as TwelveDataInterval)}
                aria-label="Twelve Data interval"
                className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              >
                {TWELVE_DATA_INTERVALS.map((iv) => (
                  <option key={iv} value={iv}>
                    {iv}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 flex items-center gap-1.5">
              <button
                type="button"
                disabled={loadingLiveFeed || isAnalyzingScreen}
                onClick={() => void handleRefreshLiveFeed()}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] disabled:opacity-45"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLiveFeed ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={isAnalyzingScreen || !marketStatus?.configured}
                onClick={() => void handleAnalyzeLiveChart()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Analyze Live Chart</span>
              </button>
            </div>
          </div>

          {/* Recent Quick Symbols & Live Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">RECENT:</span>
              {recentMarketSymbols.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    setMarketSymbol(sym);
                    setSymbolQuery(sym);
                    void refreshMarketFeed({
                      symbol: sym,
                      interval: marketInterval,
                      exchange: '',
                      fresh: false,
                      includeSeries: true,
                    });
                  }}
                  className={`px-2 py-0.5 rounded font-mono text-[10px] border transition-colors ${
                    marketSymbol === sym
                      ? 'border-[#77DDF7]/60 bg-[#77DDF7]/15 text-sky-600 dark:text-[#77DDF7]'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/40'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>

            {marketQuote && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="font-semibold text-sky-600 dark:text-[#77DDF7]">
                  {marketQuote.symbol}: {marketQuote.price}
                </span>
                <span className="text-slate-500 dark:text-[#8E9BB2]">
                  {marketQuote.marketClassification}
                  {marketQuote.exchange ? ` · ${marketQuote.exchange}` : ''}
                </span>
                <span className="text-slate-500 dark:text-[#8E9BB2]">
                  {marketSeries ? `${marketSeries.candles.length} bars (${marketSeries.candleStatus})` : ''}
                  {` · Age ${marketQuote.dataAgeSec}s`}
                </span>
              </div>
            )}
          </div>

          {/* OTC Protection Banner */}
          <div className="px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 shrink-0" />
            <span>
              <strong>OTC Separation Active:</strong> Proprietary broker OTC feeds (e.g. Quotex OTC) are strictly excluded from Twelve Data spot Forex feeds and analyzed visually or via verified broker exports only.
            </span>
          </div>

          {marketError && (
            <div className="px-3 py-2 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[11px] text-rose-600 dark:text-rose-300">
              Market Data Notice: {marketError}
            </div>
          )}

          {/* Interactive Live Candlestick Terminal */}
          <LiveMarketChart
            symbol={marketSymbol}
            interval={marketInterval}
            exchange={marketExchange || marketSeries?.exchange}
            candles={marketSeries?.candles || []}
            analysis={lastChartAnalysis}
            loading={loadingLiveFeed}
            onRefreshSeries={() => void handleRefreshLiveFeed()}
          />

          {/* Persistent Watchlist & Price Alerts Engine */}
          <MarketWatchlistPanel
            activeSymbol={marketSymbol}
            activeInterval={marketInterval}
            activeQuote={marketQuote}
            providerConfigured={Boolean(marketStatus?.configured)}
            isAnalyzing={isAnalyzingScreen}
            onSelectSymbol={(sym) => {
              setMarketSymbol(sym);
              setSymbolQuery(sym);
              setMarketExchange('');
              void refreshMarketFeed({
                symbol: sym,
                interval: marketInterval,
                exchange: '',
                fresh: true,
                includeSeries: true,
              });
            }}
            onAnalyzeSymbol={(sym) => {
              setMarketSymbol(sym);
              setSymbolQuery(sym);
              setMarketExchange('');
              const payoutNum = Number(payoutPctInput);
              void analyzeLiveMarketSymbol({
                symbol: sym,
                interval: marketInterval,
                includeHtf: includeHtfLive,
                contractStyle,
                payoutPct:
                  contractStyle === 'BINARY' && Number.isFinite(payoutNum) && payoutNum > 0
                    ? payoutNum
                    : undefined,
                saveToHistory: true,
              });
            }}
            onSpeakAlert={(msg) => speakText(msg)}
          />
        </div>

        {/* Voice Command Quick Bar */}
        <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
              <Mic className="w-3 h-3 text-[#B78CFF]" />
              <span>Voice &amp; One-Tap Intelligence Commands</span>
            </span>
            <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
              Works via HUD Mic, Call Mode &amp; Chat
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
            {VOICE_QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                disabled={isAnalyzingScreen}
                title={cmd.phrase}
                onClick={() =>
                  void handleTradingVisionCommand(
                    cmd.id,
                    cmd.phrase,
                    cmd.id === 'reanalyze_next_candle' ? selectedScheduleTf : undefined
                  )
                }
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7] hover:text-sky-600 dark:hover:text-[#77DDF7] transition-colors truncate disabled:opacity-45"
              >
                {cmd.label}
              </button>
            ))}
          </div>
        </div>

        {/* Source B / Hybrid Numerical OHLCV + MTF + Expiry Options */}
        <div className="pt-2 border-t border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setOhlcvOpen((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-700 dark:text-[#CBD5EA] hover:text-sky-600 dark:hover:text-[#77DDF7]"
          >
            <span className="inline-flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#B78CFF]" />
              <span>
                Numerical OHLCV Feed, Market Type, Multi-Timeframe &amp; Risk Options
                {pendingOhlcvInput.trim() ? ' · Loaded' : ''}
              </span>
            </span>
            {ohlcvOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {ohlcvOpen && (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <input
                  type="text"
                  value={ohlcvAsset}
                  onChange={(e) => setOhlcvAsset(e.target.value)}
                  placeholder="Asset (e.g. EUR/USD)"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
                <select
                  value={ohlcvMarketType}
                  onChange={(e) => setOhlcvMarketType(e.target.value as TradingMarketType)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                >
                  {(['Forex', 'OTC', 'Crypto', 'Stocks', 'Indices', 'Commodities', 'Unknown'] as const).map(
                    (mt) => (
                      <option key={mt} value={mt}>
                        Type: {mt}
                      </option>
                    )
                  )}
                </select>
                <input
                  type="text"
                  value={ohlcvBroker}
                  onChange={(e) => setOhlcvBroker(e.target.value)}
                  placeholder="Broker / Feed (optional)"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
                <input
                  type="text"
                  value={ohlcvTimeframe}
                  onChange={(e) => setOhlcvTimeframe(e.target.value)}
                  placeholder="Timeframe (e.g. 1m, 5m)"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
                <select
                  value={ohlcvCandleState}
                  onChange={(e) => setOhlcvCandleState(e.target.value as 'CLOSED' | 'FORMING')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                >
                  <option value="CLOSED">Candle: CLOSED</option>
                  <option value="FORMING">Candle: FORMING</option>
                </select>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingOhlcvInput(SAMPLE_OHLCV_CSV)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]"
                  >
                    Load Sample
                  </button>
                  {pendingOhlcvInput && (
                    <button
                      type="button"
                      onClick={() => setPendingOhlcvInput('')}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-rose-500/35 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <select
                  value={contractStyle}
                  onChange={(e) =>
                    setContractStyle(e.target.value as 'CONVENTIONAL' | 'BINARY')
                  }
                  className="px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                >
                  <option value="CONVENTIONAL">Risk Mode: Conventional Stop &amp; Target</option>
                  <option value="BINARY">Risk Mode: Short-Duration Fixed Payout</option>
                </select>
                {contractStyle === 'BINARY' && (
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={payoutPctInput}
                    onChange={(e) => setPayoutPctInput(e.target.value)}
                    placeholder="Payout % (e.g. 85)"
                    className="px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setMtfOpen((p) => !p)}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
                >
                  <Layers className="w-3.5 h-3.5 text-[#B78CFF]" />
                  <span>{mtfOpen ? 'Hide MTF / HTF Feeds' : 'Optional HTF / MTF Feeds'}</span>
                </button>
              </div>

              <textarea
                rows={4}
                value={pendingOhlcvInput}
                onChange={(e) => setPendingOhlcvInput(e.target.value)}
                placeholder="Paste Entry-Timeframe CSV (timestamp,open,high,low,close,volume) or JSON OHLCV array. Numerical data strictly overrides visual guesses in HYBRID mode."
                className="w-full p-2.5 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />

              {mtfOpen && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        HIGHER TIMEFRAME (HTF) OHLCV
                      </span>
                      <input
                        type="text"
                        value={htfTimeframe}
                        onChange={(e) => setHtfTimeframe(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={htfCandlesInput}
                      onChange={(e) => setHtfCandlesInput(e.target.value)}
                      placeholder="Optional HTF CSV/JSON (25+ bars)..."
                      className="w-full p-2 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        MIDDLE TIMEFRAME (MTF) OHLCV
                      </span>
                      <input
                        type="text"
                        value={mtfTimeframe}
                        onChange={(e) => setMtfTimeframe(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={mtfCandlesInput}
                      onChange={(e) => setMtfCandlesInput(e.target.value)}
                      placeholder="Optional MTF CSV/JSON (25+ bars)..."
                      className="w-full p-2 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                  Minimum 25 closed candles required for deterministic EMA 7/21, RSI 14, ATR 14, Liquidity Sweep &amp; BOS/CHoCH.
                </p>
                <button
                  type="button"
                  disabled={!pendingOhlcvInput.trim() || isAnalyzingScreen}
                  onClick={handleRunOhlcv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/50 hover:border-[#77DDF7] disabled:opacity-45"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Run Market Intelligence</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Elite Intelligence Report */}
      {!a ? (
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] text-center space-y-2.5">
          <CandlestickChart className="w-9 h-9 mx-auto text-[#77DDF7]/70" />
          <p className="text-sm font-semibold">FAIZA Elite Price Action &amp; Market Intelligence</p>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2] max-w-xl mx-auto">
            Share a live chart screen, upload or paste a chart image (Ctrl+V), or feed verified OHLCV data above. Evaluates Data Integrity, 8 Market Regimes, BOS vs CHoCH, Liquidity Sweeps, Strategies A/B/C, 6-Category Confluence Scoring, and 16-Item Signal Validation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Feed Conflict / Quality / Forming Warnings */}
          {(a.feedConflictReport ||
            a.isBlurryOrObstructed ||
            !a.chartDetected ||
            a.candleState === 'FORMING') && (
            <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                {a.feedConflictReport && (
                  <p className="font-semibold">Feed Conflict Warning: {a.feedConflictReport}</p>
                )}
                {!a.chartDetected && (
                  <p className="font-semibold">
                    No valid candlestick chart detected: {a.chartDetectionNotes}
                  </p>
                )}
                {a.isBlurryOrObstructed && (
                  <p>
                    Visual quality warning: {a.zoomAndVisibility} — refusing to fabricate unseen data.
                  </p>
                )}
                {a.candleState === 'FORMING' && (
                  <p>
                    Latest candle is still <strong>FORMING</strong>. Confirmation awaits candle close or{' '}
                    <em>Auto-Reanalyze on Close</em>.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Hero Decision & 6-Category Confluence Strip */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                  <span>SOURCE: {a.dataSource}</span>
                  <span>·</span>
                  <span>TYPE: {a.marketType || 'Unknown'}</span>
                  <span>·</span>
                  <span>PROVIDER: {a.brokerOrProvider || 'Unknown'}</span>
                  {a.marketSourceClassification && (
                    <>
                      <span>·</span>
                      <span>CLASS: {a.marketSourceClassification}</span>
                    </>
                  )}
                  {a.providerDeliveryMode && (
                    <>
                      <span>·</span>
                      <span>FEED: {a.providerDeliveryMode}</span>
                    </>
                  )}
                  {typeof a.providerDataAgeSec === 'number' && (
                    <>
                      <span>·</span>
                      <span>AGE: {a.providerDataAgeSec}s</span>
                    </>
                  )}
                  <span>·</span>
                  <span>v{a.strategyVersion}</span>
                </div>
                <div className="flex items-center gap-2.5 pt-0.5">
                  {decisionTone.kind === 'BULL' && (
                    <TrendingUp className={`w-6 h-6 ${decisionTone.colorClass}`} />
                  )}
                  {decisionTone.kind === 'BEAR' && (
                    <TrendingDown className={`w-6 h-6 ${decisionTone.colorClass}`} />
                  )}
                  {decisionTone.kind === 'WAIT' && (
                    <Clock className={`w-6 h-6 ${decisionTone.colorClass}`} />
                  )}
                  {decisionTone.kind === 'NEUTRAL' && (
                    <ShieldAlert className={`w-6 h-6 ${decisionTone.colorClass}`} />
                  )}
                  <span className={`font-display text-2xl font-bold tracking-wide ${decisionTone.colorClass}`}>
                    {a.decision}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                  {a.scoreBreakdown?.setupQualityBand || 'Analytical Confluence'} — Setup score measures technical rule alignment only, NOT win probability.
                </p>
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="text-right">
                  <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase">
                    CONFLUENCE SCORE
                  </p>
                  <p className="font-mono text-2xl font-bold text-sky-600 dark:text-[#77DDF7] tabular-nums">
                    {a.setupStrength}
                    <span className="text-xs text-slate-500 dark:text-[#8E9BB2]">/100</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyReport()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-white/15 text-sky-600 dark:text-[#77DDF7] hover:border-[#77DDF7]"
                  >
                    {copiedReport ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedReport ? 'Copied Report' : 'Copy Intelligence'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void speakText(a.spokenSummary || a.summary)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-white/15 text-violet-600 dark:text-[#B78CFF] hover:border-[#B78CFF]"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Voice 6-Beat</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Dual Bullish vs Bearish Confluence Bar */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  BULLISH SCORE: {a.bullishScore}
                </span>
                <span className="text-slate-500 dark:text-[#8E9BB2]">
                  SPREAD: {Math.abs(a.bullishScore - a.bearishScore)}
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  BEARISH SCORE: {a.bearishScore}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#070911] overflow-hidden flex border border-slate-300 dark:border-white/10">
                <div
                  className="bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                  style={{ width: `${bullPct}%` }}
                />
                <div
                  className="bg-rose-500 dark:bg-rose-400 transition-all duration-300"
                  style={{ width: `${100 - bullPct}%` }}
                />
              </div>
            </div>

            {/* 6-Category Transparent 100-Point Breakdown */}
            {a.scoreBreakdown && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1 text-xs font-mono tabular-nums">
                {[
                  { label: 'TREND ALIGN', val: a.scoreBreakdown.trendAlignment, max: 20 },
                  { label: 'KEY ZONE', val: a.scoreBreakdown.keyZoneQuality, max: 20 },
                  { label: 'PRICE ACTION', val: a.scoreBreakdown.priceActionConfirmation, max: 20 },
                  { label: 'MOMENTUM', val: a.scoreBreakdown.momentum, max: 15 },
                  { label: 'STRUCTURE', val: a.scoreBreakdown.marketStructure, max: 15 },
                  { label: 'RISK / CTX', val: a.scoreBreakdown.riskAndContext, max: 10 },
                ].map((cat) => (
                  <div
                    key={cat.label}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <span className="text-[9px] text-slate-500 dark:text-[#8E9BB2] block">
                      {cat.label}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-[#EAF0FA]">
                      {cat.val} / {cat.max}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Data Integrity & Strategy Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1 text-xs">
              {[
                { label: 'ASSET · TYPE', value: `${a.asset} · ${a.marketType || 'Unknown'}` },
                { label: 'TIMEFRAME · STATUS', value: `${a.timeframe} · ${a.candleState}` },
                { label: 'MARKET REGIME', value: a.marketCondition },
                { label: 'STRATEGY DETECTED', value: a.strategyDetected },
                { label: 'DATA TIMESTAMP (UTC+6)', value: formatDateTime12h(a.dataTimestamp || a.analyzedAt) },
                { label: 'COMPLETENESS / FEED', value: `${a.dataCompleteness || a.dataQuality}` },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">
                    {cell.label}
                  </p>
                  <p className="font-semibold mt-0.5 break-words text-slate-900 dark:text-[#EAF0FA]">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Actionable Trade Signal Card: UP/CALL/BUY · DOWN/PUT/SELL · WAIT */}
            {a.tradePlan && (
              <div
                data-testid="actionable-trade-plan"
                className={`p-4 rounded-xl border space-y-3 ${
                  a.tradePlan.action === 'UP / CALL / BUY'
                    ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-[#071611]'
                    : a.tradePlan.action === 'DOWN / PUT / SELL'
                      ? 'border-rose-500/40 bg-rose-500/5 dark:bg-[#19090D]'
                      : 'border-amber-500/35 bg-amber-500/5 dark:bg-[#141008]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                      Actionable Trade Plan · {a.tradePlan.confidenceTier}
                    </p>
                    <p
                      className={`font-display text-lg font-bold tracking-wide ${
                        a.tradePlan.action === 'UP / CALL / BUY'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : a.tradePlan.action === 'DOWN / PUT / SELL'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {a.tradePlan.action}
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-600 dark:text-[#B9C5DA]">
                    <div>Binary: <strong>{a.tradePlan.binaryAction}</strong></div>
                    <div>Spot/FX: <strong>{a.tradePlan.spotAction}</strong></div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">ENTRY ZONE</p>
                    <p className="font-semibold tabular-nums mt-0.5 break-words">{a.tradePlan.entryZone}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">STOP LOSS (SL)</p>
                    <p className="font-semibold text-rose-600 dark:text-rose-300 tabular-nums mt-0.5 break-words">{a.tradePlan.stopLoss}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">TP1 (1.5R)</p>
                    <p className="font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums mt-0.5">{a.tradePlan.takeProfit1}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">TP2 (2.5R)</p>
                    <p className="font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums mt-0.5">{a.tradePlan.takeProfit2}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">EXPIRY / HORIZON</p>
                    <p className="font-semibold mt-0.5 break-words">{a.tradePlan.suggestedExpiry}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/10">
                    <p className="font-mono text-[9px] text-slate-500 dark:text-[#8E9BB2]">SESSION (UTC+6 · 12H)</p>
                    <p className="font-semibold mt-0.5 break-words">{a.tradePlan.sessionLabel}</p>
                    <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">{a.tradePlan.sessionVolatility} · {a.tradePlan.bestPairsNote}</p>
                  </div>
                </div>

                {a.tradePlan.rationale.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-[#CBD5EA]">
                    <strong>Confluence:</strong> {a.tradePlan.rationale.join(' · ')}
                  </p>
                )}
                <p className="text-[10px] text-amber-700 dark:text-amber-300">
                  {a.tradePlan.caution}
                </p>
              </div>
            )}
          </div>

          {/* Core Analytical Engines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              { title: 'TREND ENGINE (EMA 7 / EMA 21)', body: `${a.trend} · EMA 7: ${a.ema7Label || 'N/A'} · EMA 21: ${a.ema21Label || 'N/A'}`, accent: 'text-sky-600 dark:text-[#77DDF7]' },
              { title: 'MARKET STRUCTURE (BOS vs CHoCH)', body: a.marketStructure, accent: 'text-violet-600 dark:text-[#B78CFF]' },
              { title: 'SUPPORT & RESISTANCE ZONES', body: `Support: ${a.support} | Resistance: ${a.resistance}`, accent: 'text-emerald-600 dark:text-emerald-400' },
              { title: 'LIQUIDITY POOLS & SWEEP VALIDATOR', body: a.liquidity || 'No liquidity pool or sweep detected.', accent: 'text-amber-600 dark:text-amber-300' },
              { title: 'MOMENTUM (RSI / ATR / VOL)', body: `${a.momentum} · ATR: ${a.atrVolatility || 'N/A'}`, accent: 'text-sky-600 dark:text-[#77DDF7]' },
              { title: 'CANDLE & PRICE ACTION ENGINE', body: a.candleAnalysis, accent: 'text-violet-600 dark:text-[#B78CFF]' },
            ].map((card) => (
              <div
                key={card.title}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-1"
              >
                <p className={`font-mono text-[10px] font-semibold ${card.accent}`}>{card.title}</p>
                <p className="leading-relaxed text-slate-700 dark:text-[#D7E2F7]">{card.body}</p>
              </div>
            ))}
          </div>

          {/* Multi-Timeframe & Expiry / Risk Intelligence */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-1.5">
              <p className="font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7]">
                MULTI-TIMEFRAME CONTEXT ({a.multiTimeframe?.alignmentStatus || 'SINGLE_TIMEFRAME'})
              </p>
              <p className="leading-relaxed text-slate-700 dark:text-[#D7E2F7]">
                {a.multiTimeframe?.summary || 'Single-timeframe analysis only.'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-1.5">
              <p className="font-mono text-[10px] font-semibold text-violet-600 dark:text-[#B78CFF]">
                EXPIRY &amp; RISK INTELLIGENCE ({a.riskAndExpiry?.contractStyle || 'CONVENTIONAL'})
              </p>
              <p className="text-slate-700 dark:text-[#D7E2F7]">{a.riskAndExpiry?.stopInvalidation}</p>
              <p className="text-slate-600 dark:text-[#CBD5EA]">{a.riskAndExpiry?.rewardToRiskNote}</p>
              <p className="text-slate-600 dark:text-[#CBD5EA]">{a.riskAndExpiry?.expiryGuidance}</p>
              {a.riskAndExpiry?.breakEvenWinRatePct !== null &&
                a.riskAndExpiry?.breakEvenWinRatePct !== undefined && (
                  <p className="font-mono font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                    Break-Even Win Rate @ {a.riskAndExpiry.payoutPct}% payout:{' '}
                    {a.riskAndExpiry.breakEvenWinRatePct}%
                  </p>
                )}
            </div>
          </div>

          {/* Numerical Metrics Strip (when OHLCV / Hybrid is active) */}
          {a.numericalMetrics && (
            <div className="p-4 rounded-xl border border-[#77DDF7]/30 bg-white dark:bg-[#0B1020] space-y-2 text-xs">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7]">
                <Activity className="w-3.5 h-3.5" />
                <span>DETERMINISTIC NUMERICAL INDICATORS ({a.numericalMetrics.candleCount} CANDLES)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 font-mono tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">CLOSE</span>
                  <span className="font-semibold">{a.numericalMetrics.lastClose}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">EMA 7</span>
                  <span className="font-semibold">{a.numericalMetrics.ema7 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">EMA 21</span>
                  <span className="font-semibold">{a.numericalMetrics.ema21 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">RSI 14</span>
                  <span className="font-semibold">
                    {a.numericalMetrics.rsi14 !== null ? a.numericalMetrics.rsi14.toFixed(1) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">ATR 14</span>
                  <span className="font-semibold">{a.numericalMetrics.atr14 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">VOLATILITY</span>
                  <span className="font-semibold">
                    {a.numericalMetrics.volatilityPct !== null
                      ? `${a.numericalMetrics.volatilityPct.toFixed(3)}%`
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 16-Item Signal Validation Checklist */}
          {a.validationChecklist && a.validationChecklist.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7] uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Signal Validation Checklist</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#8E9BB2]">
                  {a.validationChecklist.filter((c) => c.passed).length} /{' '}
                  {a.validationChecklist.length} passed
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {a.validationChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2 py-1 px-2 rounded-lg bg-slate-50 dark:bg-[#070911]"
                  >
                    {item.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-[#EAF0FA]">{item.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                        {item.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Multi-Confluence Feature Breakdown Table */}
          {a.featureBreakdown.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5 text-xs">
              <p className="font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7] uppercase">
                Multi-Confluence Feature Breakdown
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      <th className="py-1.5 pr-3">Feature</th>
                      <th className="py-1.5 pr-3">Direction</th>
                      <th className="py-1.5 pr-3 text-right">Max</th>
                      <th className="py-1.5 pr-3 text-right">Score</th>
                      <th className="py-1.5 pr-3">Source</th>
                      <th className="py-1.5">Evidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                    {a.featureBreakdown.map((f, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 font-medium whitespace-nowrap">{f.featureName}</td>
                        <td
                          className={`py-2 pr-3 font-mono font-semibold whitespace-nowrap ${
                            f.direction === 'BULLISH'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : f.direction === 'BEARISH'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {f.direction}
                        </td>
                        <td className="py-2 pr-3 font-mono text-right tabular-nums">{f.weight}</td>
                        <td className="py-2 pr-3 font-mono text-right tabular-nums">{f.score}</td>
                        <td className="py-2 pr-3 font-mono text-[10px] text-violet-600 dark:text-[#B78CFF] whitespace-nowrap">
                          {f.evidenceSource}
                        </td>
                        <td className="py-2 text-slate-600 dark:text-[#CBD5EA]">{f.evidence}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Evidence, Conflicting Evidence / Hard Filters, Invalidation, Limitations & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
              <p className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                CONFIRMATION &amp; SUPPORTING EVIDENCE
              </p>
              <p className="font-medium text-slate-800 dark:text-[#EAF0FA]">{a.confirmation}</p>
              {a.evidence.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-[#D7E2F7]">
                  {a.evidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
              <p className="font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                OPPOSING EVIDENCE &amp; HARD NO-SIGNAL FILTERS
              </p>
              {a.conflictingEvidence.length > 0 ? (
                <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-[#FDE68A]">
                  {a.conflictingEvidence.map((ce, i) => (
                    <li key={i}>{ce}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500 dark:text-[#8E9BB2]">No major counter-trend conflicts flagged.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1">
              <p className="font-mono text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                INVALIDATION CONDITIONS
              </p>
              <p className="leading-relaxed text-rose-800 dark:text-[#FECDD3]">
                {a.invalidationConditions}
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-1">
              <p className="font-mono text-[10px] font-semibold text-slate-500 dark:text-[#8E9BB2]">
                ANALYSIS LIMITATIONS &amp; DATA QUALITY
              </p>
              <p className="text-slate-700 dark:text-[#D7E2F7]">
                {a.dataQuality} · {a.priceFeedConsistency}
              </p>
              {a.analysisLimitations?.length > 0 && (
                <p className="text-slate-500 dark:text-[#8E9BB2]">
                  {a.analysisLimitations.join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#B78CFF]/40 bg-[#B78CFF]/10 space-y-1 text-xs">
            <p className="font-mono text-[10px] font-semibold text-violet-700 dark:text-[#B78CFF]">
              FINAL INTELLIGENCE SUMMARY
            </p>
            <p className="leading-relaxed text-sm text-slate-900 dark:text-[#F4F6FF]">{a.summary}</p>
          </div>
        </div>
      )}
    </div>
  );
};
