import React, { useEffect, useState } from 'react';
import { formatDateTime12h } from '../../utils/timeFormat.ts';
import {
  CheckCircle2,
  Filter,
  History,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { TradingHistoryFilters, TradingOutcome } from '../../types/faiza.ts';

const OUTCOMES: Array<TradingOutcome> = ['PENDING', 'WIN', 'LOSS', 'BREAKEVEN', 'SKIPPED'];

export const TradingHistoryTab: React.FC = () => {
  const {
    tradingHistory,
    tradingHistoryLoading,
    refreshTradingHistory,
    verifyTradingHistoryOutcome,
    deleteTradingHistoryEntry,
  } = useFaiza();

  const [filters, setFilters] = useState<TradingHistoryFilters>({
    asset: '',
    strategy: '',
    timeframe: '',
    outcome: 'ALL',
    fromDate: '',
    toDate: '',
  });

  const [snapshotPreviewUrl, setSnapshotPreviewUrl] = useState<string | null>(null);
  const [notesDraftById, setNotesDraftById] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    void refreshTradingHistory();
  }, [refreshTradingHistory]);

  const applyFilters = () => {
    void refreshTradingHistory(filters);
  };

  const resetFilters = () => {
    const empty: TradingHistoryFilters = {
      asset: '',
      strategy: '',
      timeframe: '',
      outcome: 'ALL',
      fromDate: '',
      toDate: '',
    };
    setFilters(empty);
    void refreshTradingHistory(empty);
  };

  const handleVerify = async (id: string, outcome: TradingOutcome) => {
    setSavingId(id);
    try {
      await verifyTradingHistoryOutcome(id, outcome, notesDraftById[id]);
    } finally {
      setSavingId(null);
    }
  };

  const totalRecords = tradingHistory.length;
  const noSignals = tradingHistory.filter(
    (r) => r.decision === 'NO SIGNAL' || r.decision === 'INSUFFICIENT DATA' || r.decision === 'WAIT'
  ).length;
  const verifiedWins = tradingHistory.filter((r) => r.outcome === 'WIN').length;
  const verifiedLosses = tradingHistory.filter((r) => r.outcome === 'LOSS').length;

  return (
    <div className="space-y-4">
      {/* Audit Privacy & Non-Mutation Notice + Stats */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-[#77DDF7]" />
              <span>Analysis History &amp; Independent Outcome Ledger</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
              Screenshots are omitted unless you opted in. Outcome verification is strictly for honest audit tracking and never auto-mutates strategy rules.
            </p>
          </div>
          <button
            type="button"
            disabled={tradingHistoryLoading}
            onClick={applyFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${tradingHistoryLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10">
            <span className="text-[10px] text-[#8E9BB2] block">LOGGED ANALYSES</span>
            <span className="text-base font-bold">{totalRecords}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10">
            <span className="text-[10px] text-[#8E9BB2] block">WAIT / NO SIGNAL DISCIPLINE</span>
            <span className="text-base font-bold text-amber-300">{noSignals}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10">
            <span className="text-[10px] text-[#8E9BB2] block">VERIFIED WINS</span>
            <span className="text-base font-bold text-emerald-400">{verifiedWins}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10">
            <span className="text-[10px] text-[#8E9BB2] block">VERIFIED LOSSES</span>
            <span className="text-base font-bold text-rose-400">{verifiedLosses}</span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="pt-2 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2 text-xs">
          <input
            type="text"
            value={filters.asset || ''}
            onChange={(e) => setFilters((f) => ({ ...f, asset: e.target.value }))}
            placeholder="Filter Asset (EUR/USD)"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <input
            type="text"
            value={filters.strategy || ''}
            onChange={(e) => setFilters((f) => ({ ...f, strategy: e.target.value }))}
            placeholder="Strategy (A / B / C)"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <input
            type="text"
            value={filters.timeframe || ''}
            onChange={(e) => setFilters((f) => ({ ...f, timeframe: e.target.value }))}
            placeholder="Timeframe (1m, 5m)"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <select
            value={filters.outcome || 'ALL'}
            onChange={(e) =>
              setFilters((f) => ({ ...f, outcome: e.target.value as TradingOutcome | 'ALL' }))
            }
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          >
            <option value="ALL">All Outcomes</option>
            {OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={filters.fromDate || ''}
            onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
            aria-label="From date"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <input
            type="date"
            value={filters.toDate || ''}
            onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
            aria-label="To date"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={applyFilters}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg font-medium bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45"
            >
              <Filter className="w-3 h-3" />
              <span>Apply</span>
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:border-white/30"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* History List */}
      {tradingHistoryLoading && tradingHistory.length === 0 ? (
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]">
          <Loader2 className="w-4 h-4 animate-spin text-[#77DDF7]" />
          <span>Loading historical chart analyses...</span>
        </div>
      ) : tradingHistory.length === 0 ? (
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] text-center text-xs text-slate-500 dark:text-[#8E9BB2]">
          No trading analyses match your filters yet. Run a Chart Vision or OHLCV analysis to start building your audit ledger.
        </div>
      ) : (
        <div className="space-y-2.5">
          {tradingHistory.map((rec) => {
            const notesVal =
              notesDraftById[rec.id] !== undefined
                ? notesDraftById[rec.id]
                : rec.outcomeNotes || '';
            const isBull =
              rec.decision === 'CALL BIAS' || rec.decision === 'CONFIRMED BULLISH SETUP';
            const isBear =
              rec.decision === 'PUT BIAS' || rec.decision === 'CONFIRMED BEARISH SETUP';
            const isWait = rec.decision === 'WAIT';
            return (
              <div
                key={rec.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold">{rec.asset}</span>
                    {rec.marketType && rec.marketType !== 'Unknown' && (
                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        {rec.marketType}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-sky-600 dark:text-[#77DDF7]">
                      {rec.timeframe}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      {rec.marketCondition}
                    </span>
                    <span
                      className={`font-mono text-xs font-bold ${
                        isBull
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isBear
                            ? 'text-rose-600 dark:text-rose-400'
                            : isWait
                              ? 'text-sky-600 dark:text-[#77DDF7]'
                              : 'text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {rec.decision}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums">
                      Score {rec.setupStrength}/100 (B:{rec.bullishScore} / S:{rec.bearishScore})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                    <span>{rec.dataSource}</span>
                    <span>·</span>
                    <span>{formatDateTime12h(rec.analyzedAt)}</span>
                    {rec.hasSnapshot && rec.snapshotDataUrl && (
                      <button
                        type="button"
                        onClick={() => setSnapshotPreviewUrl(rec.snapshotDataUrl)}
                        className="inline-flex items-center gap-1 text-[#77DDF7] hover:underline"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Snapshot</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteTradingHistoryEntry(rec.id)}
                      title="Delete record"
                      className="text-rose-400 hover:text-rose-300 ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-slate-600 dark:text-[#CBD5EA] leading-relaxed">
                  <strong className="text-slate-900 dark:text-[#EAF0FA]">
                    {rec.strategyDetected}:
                  </strong>{' '}
                  {rec.reasoning}
                </p>

                <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] text-[#8E9BB2] mr-1">
                      VERIFY OUTCOME:
                    </span>
                    {OUTCOMES.map((out) => (
                      <button
                        key={out}
                        type="button"
                        disabled={savingId === rec.id}
                        onClick={() => void handleVerify(rec.id, out)}
                        className={`px-2 py-1 rounded-md font-mono text-[10px] font-semibold border transition-colors ${
                          rec.outcome === out
                            ? out === 'WIN'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : out === 'LOSS'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                                : 'bg-[#17112A] text-[#77DDF7] border-[#77DDF7]/50'
                            : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:border-white/30'
                        }`}
                      >
                        {out}
                      </button>
                    ))}
                    {rec.verifiedAt && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400 ml-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Logged</span>
                      </span>
                    )}
                  </div>

                  <input
                    type="text"
                    value={notesVal}
                    onChange={(e) =>
                      setNotesDraftById((prev) => ({ ...prev, [rec.id]: e.target.value }))
                    }
                    onBlur={() => {
                      if (notesDraftById[rec.id] !== undefined && notesDraftById[rec.id] !== (rec.outcomeNotes || '')) {
                        void handleVerify(rec.id, rec.outcome);
                      }
                    }}
                    placeholder="Optional audit note (e.g. hit target +1.8R, slippage)..."
                    className="sm:w-64 px-2.5 py-1 rounded-lg text-[11px] bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {snapshotPreviewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-4xl w-full rounded-2xl border border-white/15 bg-[#0B1020] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#77DDF7]">OPT-IN SAVED CHART SNAPSHOT</span>
              <button
                type="button"
                onClick={() => setSnapshotPreviewUrl(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={snapshotPreviewUrl}
              alt="Saved chart snapshot"
              className="w-full max-h-[75dvh] object-contain rounded-xl border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
