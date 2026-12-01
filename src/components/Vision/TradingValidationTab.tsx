import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FlaskConical,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { TradingValidationReport, TwelveDataInterval } from '../../types/faiza.ts';

type BenchmarkId =
  | 'multi-regime-eurusd-1m'
  | 'trending-up-btc-15m'
  | 'choppy-range-xauusd-5m'
  | 'breakout-retest-nas100-5m';

const BENCHMARK_DATASETS: Array<{ id: BenchmarkId; label: string }> = [
  { id: 'multi-regime-eurusd-1m', label: 'Multi-Regime EUR/USD 1m (240 bars)' },
  { id: 'trending-up-btc-15m', label: 'Trending Uptrend + Pullback BTC 15m (240 bars)' },
  { id: 'choppy-range-xauusd-5m', label: 'Choppy Range-Bound XAU/USD 5m (240 bars)' },
  { id: 'breakout-retest-nas100-5m', label: 'Breakout & Retest NAS100 5m (240 bars)' },
];

const TD_INTERVALS: TwelveDataInterval[] = [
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

export const TradingValidationTab: React.FC = () => {
  const [sourceMode, setSourceMode] = useState<'benchmark' | 'twelvedata' | 'custom'>('benchmark');
  const [datasetId, setDatasetId] = useState<BenchmarkId>('multi-regime-eurusd-1m');
  const [tdSymbol, setTdSymbol] = useState('EUR/USD');
  const [tdInterval, setTdInterval] = useState<TwelveDataInterval>('5min');
  const [tdOutputSize, setTdOutputSize] = useState(200);
  const [tdStartDate, setTdStartDate] = useState('');
  const [tdEndDate, setTdEndDate] = useState('');
  const [customCsv, setCustomCsv] = useState('');
  const [horizonBars, setHorizonBars] = useState(3);
  const [spreadBps, setSpreadBps] = useState(1.5);
  const [slippageBps, setSlippageBps] = useState(1.0);
  const [commissionBps, setCommissionBps] = useState(0.5);
  const [binaryPayoutPct, setBinaryPayoutPct] = useState('85');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<TradingValidationReport | null>(null);

  const handleRunValidation = async () => {
    setError(null);
    setLoading(true);
    try {
      const parsedPayout = Number(binaryPayoutPct);
      const payoutOpt =
        binaryPayoutPct.trim() && Number.isFinite(parsedPayout) && parsedPayout > 0
          ? parsedPayout
          : null;
      const res = await apiClient.runTradingValidation(
        sourceMode === 'custom'
          ? {
              sourceMode: 'custom',
              candlesInput: customCsv,
              horizonBars,
              spreadBps,
              slippageBps,
              commissionBps,
              binaryPayoutPct: payoutOpt,
            }
          : sourceMode === 'twelvedata'
            ? {
                sourceMode: 'twelvedata',
                symbol: tdSymbol.trim() || 'EUR/USD',
                interval: tdInterval,
                outputsize: Math.min(2000, Math.max(40, Number(tdOutputSize) || 200)),
                startDate: tdStartDate.trim() || undefined,
                endDate: tdEndDate.trim() || undefined,
                horizonBars,
                spreadBps,
                slippageBps,
                commissionBps,
                binaryPayoutPct: payoutOpt,
              }
            : {
                sourceMode: 'benchmark',
                datasetId,
                horizonBars,
                spreadBps,
                slippageBps,
                commissionBps,
                binaryPayoutPct: payoutOpt,
              }
      );
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Validation run failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Configuration Strip */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#B78CFF]" />
              <span>Realistic Backtesting &amp; Walk-Forward Validation Lab</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
              Zero look-ahead evaluation across Strategy A/B/C and all 8 market regimes with spread, slippage, commission friction, profit factor, and fixed-payout break-even math.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
          <div className="md:col-span-4 space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
              DATASET MODE
            </label>
            <div className="flex rounded-lg border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#070911] p-0.5">
              <button
                type="button"
                onClick={() => setSourceMode('benchmark')}
                className={`flex-1 py-1.5 rounded-md font-medium ${
                  sourceMode === 'benchmark'
                    ? 'bg-[#17112A] text-[#77DDF7]'
                    : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                Benchmark
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('twelvedata')}
                className={`flex-1 py-1.5 rounded-md font-medium ${
                  sourceMode === 'twelvedata'
                    ? 'bg-[#17112A] text-[#77DDF7]'
                    : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                Twelve Data
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('custom')}
                className={`flex-1 py-1.5 rounded-md font-medium ${
                  sourceMode === 'custom'
                    ? 'bg-[#17112A] text-[#77DDF7]'
                    : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                Custom OHLCV
              </button>
            </div>
          </div>

          {sourceMode === 'benchmark' ? (
            <div className="md:col-span-4 space-y-1">
              <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                BENCHMARK DATASET
              </label>
              <select
                value={datasetId}
                onChange={(e) => setDatasetId(e.target.value as BenchmarkId)}
                className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              >
                {BENCHMARK_DATASETS.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.label}
                  </option>
                ))}
              </select>
            </div>
          ) : sourceMode === 'twelvedata' ? (
            <div className="md:col-span-4 grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                  SYMBOL
                </label>
                <input
                  type="text"
                  value={tdSymbol}
                  onChange={(e) => setTdSymbol(e.target.value)}
                  placeholder="EUR/USD"
                  className="w-full px-2.5 py-2 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                  INTERVAL
                </label>
                <select
                  value={tdInterval}
                  onChange={(e) => setTdInterval(e.target.value as TwelveDataInterval)}
                  className="w-full px-2 py-2 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                >
                  {TD_INTERVALS.map((iv) => (
                    <option key={iv} value={iv}>
                      {iv}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                  BARS (40-2000)
                </label>
                <input
                  type="number"
                  min={40}
                  max={2000}
                  value={tdOutputSize}
                  onChange={(e) =>
                    setTdOutputSize(Math.min(2000, Math.max(40, Number(e.target.value) || 200)))
                  }
                  className="w-full px-2.5 py-2 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
              </div>
            </div>
          ) : (
            <div className="md:col-span-4 space-y-1">
              <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                CUSTOM OHLCV INPUT (MIN 40 BARS)
              </label>
              <input
                type="text"
                value={customCsv}
                onChange={(e) => setCustomCsv(e.target.value)}
                placeholder="Paste CSV or JSON OHLCV dataset (40+ bars)..."
                className="w-full px-3 py-2 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />
            </div>
          )}

          <div className="md:col-span-2 space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
              HORIZON (BARS)
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={horizonBars}
              onChange={(e) =>
                setHorizonBars(Math.min(12, Math.max(1, Number(e.target.value) || 3)))
              }
              className="w-full px-3 py-2 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              disabled={
                loading ||
                (sourceMode === 'custom' && !customCsv.trim()) ||
                (sourceMode === 'twelvedata' && !tdSymbol.trim())
              }
              onClick={() => void handleRunValidation()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BarChart3 className="w-4 h-4" />
              )}
              <span>{loading ? 'Running...' : 'Run Validation'}</span>
            </button>
          </div>
        </div>

        {sourceMode === 'twelvedata' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
            <div className="space-y-1">
              <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                OPTIONAL START DATE (UTC ISO OR YYYY-MM-DD)
              </label>
              <input
                type="text"
                value={tdStartDate}
                onChange={(e) => setTdStartDate(e.target.value)}
                placeholder="e.g. 2026-11-01"
                className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] uppercase block">
                OPTIONAL END DATE (UTC ISO OR YYYY-MM-DD)
              </label>
              <input
                type="text"
                value={tdEndDate}
                onChange={(e) => setTdEndDate(e.target.value)}
                placeholder="e.g. 2026-11-30"
                className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />
            </div>
          </div>
        )}

        {/* Realistic Execution Friction Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
          <div className="space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
              SPREAD (BPS)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={spreadBps}
              onChange={(e) => setSpreadBps(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
            />
          </div>
          <div className="space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
              SLIPPAGE (BPS)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={slippageBps}
              onChange={(e) => setSlippageBps(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
            />
          </div>
          <div className="space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
              COMMISSION (BPS)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={commissionBps}
              onChange={(e) => setCommissionBps(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
            />
          </div>
          <div className="space-y-1">
            <label className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
              FIXED PAYOUT % (OPTIONAL)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={binaryPayoutPct}
              onChange={(e) => setBinaryPayoutPct(e.target.value)}
              placeholder="e.g. 85"
              className="w-full px-2.5 py-1.5 rounded-lg font-mono bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-500 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Results */}
      {!report && (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] text-xs text-slate-500 dark:text-[#8E9BB2] text-center">
          <p className="font-mono font-semibold text-amber-600 dark:text-amber-300">
            STRATEGY NOT YET VALIDATED.
          </p>
          <p className="mt-1">
            Run a walk-forward validation test above to inspect out-of-sample results after realistic spread, slippage, and commission costs.
          </p>
        </div>
      )}

      {report && (
        <div className="space-y-4 text-xs">
          {/* Status, Guard & Friction Assumptions */}
          <div className="p-3.5 rounded-xl border border-[#77DDF7]/30 bg-white dark:bg-[#0B1020] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>{report.lookAheadBiasGuard}</span>
              </div>
              <span
                className={`font-mono text-[11px] font-bold ${
                  report.validationStatus === 'STRATEGY VALIDATED'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-300'
                }`}
              >
                {report.validationStatus}
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
              Friction applied: {report.executionAssumptions.totalFrictionBps} bps (Spread{' '}
              {report.executionAssumptions.spreadBps} + Slippage{' '}
              {report.executionAssumptions.slippageBps} + Commission{' '}
              {report.executionAssumptions.commissionBps})
              {report.executionAssumptions.breakEvenWinRatePct !== null
                ? ` · Break-Even @ ${report.executionAssumptions.binaryPayoutPct}% payout: ${report.executionAssumptions.breakEvenWinRatePct}%`
                : ''}
            </p>
            {report.sampleSizeWarning && (
              <div className="flex items-start gap-2 text-amber-600 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{report.sampleSizeWarning}</span>
              </div>
            )}
          </div>

          {/* Overall Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 font-mono tabular-nums">
            {[
              { label: 'EVALUATED BARS', value: String(report.overall.evaluatedBars) },
              { label: 'TOTAL SIGNALS', value: String(report.overall.totalSignals) },
              { label: 'NO-SIGNAL RATE', value: `${report.overall.noSignalRatePct}%` },
              {
                label: 'IN-SAMPLE HIT',
                value:
                  report.overall.inSampleHitRatePct !== null
                    ? `${report.overall.inSampleHitRatePct}%`
                    : 'N/A',
              },
              {
                label: 'OOS HIT RATE',
                value:
                  report.overall.outOfSampleHitRatePct !== null
                    ? `${report.overall.outOfSampleHitRatePct}%`
                    : 'N/A',
              },
              { label: 'OOS SIGNALS', value: String(report.overall.outOfSampleSignals) },
              {
                label: 'PROFIT FACTOR',
                value:
                  report.overall.profitFactor !== null
                    ? String(report.overall.profitFactor)
                    : 'N/A',
              },
              {
                label: 'NET EXP (R)',
                value:
                  report.overall.netExpectancyR !== null
                    ? `${report.overall.netExpectancyR}R`
                    : 'N/A',
              },
            ].map((m) => (
              <div
                key={m.label}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020]"
              >
                <span className="text-[10px] text-slate-500 dark:text-[#8E9BB2] block">
                  {m.label}
                </span>
                <span className="text-base font-bold text-sky-600 dark:text-[#77DDF7] mt-0.5 block">
                  {m.value}
                </span>
              </div>
            ))}
          </div>

          {/* Data Quality Audit */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7]">
                DATA QUALITY AUDIT · {report.datasetName}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {report.dataQuality.totalRows} rows · Gaps: {report.dataQuality.gapsDetected} · Duplicates:{' '}
                  {report.dataQuality.duplicateTimestamps} · Outliers: {report.dataQuality.outlierSpikes}
                </span>
              </span>
            </div>
            {report.dataQuality.notes.length > 0 && (
              <p className="text-slate-500 dark:text-[#8E9BB2]">
                {report.dataQuality.notes.join(' · ')}
              </p>
            )}
          </div>

          {/* Strategy Comparison Table */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2">
            <p className="font-mono text-[10px] font-semibold text-violet-600 dark:text-[#B78CFF]">
              STRATEGY A / B / C COMPARISON (AFTER FRICTION)
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                    <th className="py-1.5 pr-3">Strategy</th>
                    <th className="py-1.5 pr-3 text-right">Signals</th>
                    <th className="py-1.5 pr-3 text-right">Wins</th>
                    <th className="py-1.5 pr-3 text-right">Losses</th>
                    <th className="py-1.5 pr-3 text-right">Hit Rate</th>
                    <th className="py-1.5 pr-3 text-right">Profit Factor</th>
                    <th className="py-1.5 text-right">Net Expectancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  {report.strategyComparison.map((s) => (
                    <tr key={s.strategyId}>
                      <td className="py-2 pr-3 font-sans font-medium">{s.strategyName}</td>
                      <td className="py-2 pr-3 text-right">{s.signalsGenerated}</td>
                      <td className="py-2 pr-3 text-right text-emerald-600 dark:text-emerald-400">
                        {s.wins}
                      </td>
                      <td className="py-2 pr-3 text-right text-rose-600 dark:text-rose-400">
                        {s.losses}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {s.rawHitRatePct !== null ? `${s.rawHitRatePct}%` : '—'}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {s.profitFactor !== null ? s.profitFactor : '—'}
                      </td>
                      <td className="py-2 text-right">
                        {s.expectancyR !== null ? `${s.expectancyR}R` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Market Regime Breakdown & Walk-Forward Folds */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2">
              <p className="font-mono text-[10px] font-semibold text-sky-600 dark:text-[#77DDF7]">
                PERFORMANCE ACROSS 8 MARKET REGIMES
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      <th className="py-1.5 pr-2">Regime</th>
                      <th className="py-1.5 pr-2 text-right">Bars</th>
                      <th className="py-1.5 pr-2 text-right">Signals</th>
                      <th className="py-1.5 pr-2 text-right">Hit %</th>
                      <th className="py-1.5 text-right">No-Sig %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                    {report.regimeBreakdown.map((r) => (
                      <tr key={r.regime}>
                        <td className="py-1.5 pr-2 font-semibold">{r.regime}</td>
                        <td className="py-1.5 pr-2 text-right">{r.bars}</td>
                        <td className="py-1.5 pr-2 text-right">{r.signals}</td>
                        <td className="py-1.5 pr-2 text-right">
                          {r.rawHitRatePct !== null ? `${r.rawHitRatePct}%` : '—'}
                        </td>
                        <td className="py-1.5 text-right text-amber-600 dark:text-amber-300">
                          {r.noSignalRatePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2">
              <p className="font-mono text-[10px] font-semibold text-violet-600 dark:text-[#B78CFF]">
                ROLLING WALK-FORWARD FOLDS
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      <th className="py-1.5 pr-2">Fold</th>
                      <th className="py-1.5 pr-2 text-right">Train/Test</th>
                      <th className="py-1.5 pr-2 text-right">OOS Signals</th>
                      <th className="py-1.5 pr-2 text-right">OOS W/L</th>
                      <th className="py-1.5 text-right">OOS Hit %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                    {report.walkForwardFolds.map((f) => (
                      <tr key={f.foldIndex}>
                        <td className="py-1.5 pr-2 font-semibold">Fold {f.foldIndex}</td>
                        <td className="py-1.5 pr-2 text-right">
                          {f.trainBars}/{f.testBars}
                        </td>
                        <td className="py-1.5 pr-2 text-right">{f.testSignals}</td>
                        <td className="py-1.5 pr-2 text-right">
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {f.testWins}
                          </span>
                          /<span className="text-rose-600 dark:text-rose-400">{f.testLosses}</span>
                        </td>
                        <td className="py-1.5 text-right">
                          {f.testHitRatePct !== null ? `${f.testHitRatePct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* False-Signal Root-Cause Analysis */}
          {report.falseSignals.length > 0 && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
              <p className="font-mono text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                FALSE-SIGNAL ROOT-CAUSE EXAMPLES ({report.falseSignals.length})
              </p>
              <div className="space-y-1.5">
                {report.falseSignals.map((fs, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-300">
                        Bar #{fs.barIndex} · {fs.decision} · {fs.regime}
                      </span>
                      <p className="text-slate-600 dark:text-[#CBD5EA] mt-0.5">{fs.rootCause}</p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] shrink-0">
                      Score {fs.setupStrength}/100
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
