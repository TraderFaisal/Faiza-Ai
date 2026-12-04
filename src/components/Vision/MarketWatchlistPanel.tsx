import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  BookmarkPlus,
  CandlestickChart,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { MarketDataLatestQuote, TwelveDataInterval } from '../../types/faiza.ts';

export interface PriceAlertRule {
  id: string;
  symbol: string;
  direction: 'ABOVE' | 'BELOW';
  targetPrice: number;
  speakAlert: boolean;
  triggeredAt: string | null;
  triggeredPrice: number | null;
}

interface WatchlistEntry {
  symbol: string;
  quote: MarketDataLatestQuote | null;
  error: string | null;
}

interface MarketWatchlistPanelProps {
  activeSymbol: string;
  activeInterval: TwelveDataInterval;
  activeQuote: MarketDataLatestQuote | null;
  providerConfigured: boolean;
  isAnalyzing: boolean;
  onSelectSymbol: (symbol: string) => void;
  onAnalyzeSymbol: (symbol: string) => void;
  onSpeakAlert: (text: string) => Promise<void> | void;
}

const WATCHLIST_STORAGE_KEY = 'faiza_market_watchlist_v1';
const ALERTS_STORAGE_KEY = 'faiza_market_alerts_v1';
const DEFAULT_WATCHLIST = ['EUR/USD', 'BTC/USD', 'XAU/USD', 'AAPL'];

function readStoredList<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const MarketWatchlistPanel: React.FC<MarketWatchlistPanelProps> = ({
  activeSymbol,
  activeInterval,
  activeQuote,
  providerConfigured,
  isAnalyzing,
  onSelectSymbol,
  onAnalyzeSymbol,
  onSpeakAlert,
}) => {
  const [symbols, setSymbols] = useState<string[]>(() =>
    readStoredList<string[]>(WATCHLIST_STORAGE_KEY, DEFAULT_WATCHLIST)
  );
  const [quotesBySymbol, setQuotesBySymbol] = useState<Record<string, WatchlistEntry>>({});
  const [alerts, setAlerts] = useState<PriceAlertRule[]>(() =>
    readStoredList<PriceAlertRule[]>(ALERTS_STORAGE_KEY, [])
  );
  const [newWatchSymbol, setNewWatchSymbol] = useState('');
  const [alertDirection, setAlertDirection] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [alertTargetInput, setAlertTargetInput] = useState('');
  const [alertSpeak, setAlertSpeak] = useState(true);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [recentTriggerBanner, setRecentTriggerBanner] = useState<string | null>(null);
  const spokenAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(symbols));
    } catch {
      // ignore storage errors
    }
  }, [symbols]);

  useEffect(() => {
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
    } catch {
      // ignore storage errors
    }
  }, [alerts]);

  const evaluateAlertsForQuote = useCallback(
    (quote: MarketDataLatestQuote) => {
      const symNorm = quote.symbol.toUpperCase();
      setAlerts((prev) => {
        let changed = false;
        const next = prev.map((rule) => {
          if (rule.triggeredAt) return rule;
          if (rule.symbol.toUpperCase() !== symNorm) return rule;
          const hit =
            (rule.direction === 'ABOVE' && quote.price >= rule.targetPrice) ||
            (rule.direction === 'BELOW' && quote.price <= rule.targetPrice);
          if (!hit) return rule;
          changed = true;
          const nowIso = new Date().toISOString();
          const msg = `Price alert triggered: ${quote.symbol} reached ${quote.price} (${rule.direction.toLowerCase()} target ${rule.targetPrice}).`;
          setRecentTriggerBanner(msg);
          if (rule.speakAlert && !spokenAlertIdsRef.current.has(rule.id)) {
            spokenAlertIdsRef.current.add(rule.id);
            void onSpeakAlert(msg);
          }
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification('FAIZA Market Price Alert', { body: msg });
            } catch {
              // ignore browser notification failure
            }
          }
          return {
            ...rule,
            triggeredAt: nowIso,
            triggeredPrice: quote.price,
          };
        });
        return changed ? next : prev;
      });
    },
    [onSpeakAlert]
  );

  // Sync active quote from FaizaContext into watchlist & evaluate active price alerts
  useEffect(() => {
    if (!activeQuote) return;
    const sym = activeQuote.symbol.toUpperCase();
    setQuotesBySymbol((prev) => ({
      ...prev,
      [sym]: { symbol: sym, quote: activeQuote, error: null },
    }));
    evaluateAlertsForQuote(activeQuote);
  }, [activeQuote, evaluateAlertsForQuote]);

  const handlePinSymbol = (symRaw: string) => {
    const sym = symRaw.trim().toUpperCase();
    if (!sym) return;
    setSymbols((prev) => (prev.includes(sym) ? prev : [...prev, sym].slice(0, 16)));
    setNewWatchSymbol('');
  };

  const handleRemoveSymbol = (sym: string) => {
    setSymbols((prev) => prev.filter((s) => s !== sym));
  };

  const handleRefreshWatchlist = async () => {
    if (!providerConfigured || symbols.length === 0) return;
    setRefreshingAll(true);
    try {
      const results = await Promise.allSettled(
        symbols.map(async (sym) => {
          const res = await apiClient.getMarketDataLatest({
            symbol: sym,
            interval: activeInterval,
            fresh: true,
          });
          return { sym, quote: res.quote };
        })
      );

      results.forEach((res, idx) => {
        const sym = symbols[idx];
        if (res.status === 'fulfilled') {
          setQuotesBySymbol((prev) => ({
            ...prev,
            [sym]: { symbol: sym, quote: res.value.quote, error: null },
          }));
          evaluateAlertsForQuote(res.value.quote);
        } else {
          const errMsg =
            res.reason instanceof Error ? res.reason.message : 'Unavailable';
          setQuotesBySymbol((prev) => ({
            ...prev,
            [sym]: { symbol: sym, quote: prev[sym]?.quote || null, error: errMsg },
          }));
        }
      });
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(alertTargetInput);
    if (!Number.isFinite(target) || target <= 0 || !activeSymbol.trim()) return;
    const rule: PriceAlertRule = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      symbol: activeSymbol.trim().toUpperCase(),
      direction: alertDirection,
      targetPrice: target,
      speakAlert: alertSpeak,
      triggeredAt: null,
      triggeredPrice: null,
    };
    setAlerts((prev) => [rule, ...prev].slice(0, 20));
    setAlertTargetInput('');
  };

  const handleDeleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] p-3.5 space-y-3 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CandlestickChart className="w-3.5 h-3.5 text-[#B78CFF]" />
          <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-[#EAF0FA]">
            WATCHLIST &amp; LIVE PRICE ALERTS
          </span>
          <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
            · {symbols.length} symbols · {alerts.filter((a) => !a.triggeredAt).length} armed
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!symbols.includes(activeSymbol.toUpperCase()) && activeSymbol.trim() && (
            <button
              type="button"
              onClick={() => handlePinSymbol(activeSymbol)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3 h-3 text-[#77DDF7]" />
              <span>Pin {activeSymbol.toUpperCase()}</span>
            </button>
          )}
          <button
            type="button"
            disabled={!providerConfigured || refreshingAll || symbols.length === 0}
            onClick={() => void handleRefreshWatchlist()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${refreshingAll ? 'animate-spin' : ''}`} />
            <span>{refreshingAll ? 'Scanning...' : 'Scan Watchlist'}</span>
          </button>
        </div>
      </div>

      {recentTriggerBanner && (
        <div className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>{recentTriggerBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecentTriggerBanner(null)}
            className="font-mono text-[10px] underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Watchlist Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {symbols.map((sym) => {
          const entry = quotesBySymbol[sym];
          const q = entry?.quote;
          const isSelected = activeSymbol.toUpperCase() === sym;
          const pct = q?.percentChange;
          return (
            <div
              key={sym}
              className={`p-2.5 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'border-[#77DDF7]/60 bg-white dark:bg-[#0B1020]'
                  : 'border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0B1020]/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectSymbol(sym)}
                  className="text-left min-w-0"
                >
                  <span className="font-mono font-semibold text-sky-600 dark:text-[#77DDF7] block truncate">
                    {sym}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] block truncate">
                    {q ? `${q.marketClassification}${q.exchange ? ` · ${q.exchange}` : ''}` : 'Tap to load chart'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveSymbol(sym)}
                  aria-label={`Remove ${sym} from watchlist`}
                  className="text-slate-400 hover:text-rose-400 p-0.5 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                {q ? (
                  <div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                      {q.price}
                    </span>
                    {pct !== null && pct !== undefined && (
                      <span
                        className={`ml-1.5 text-[10px] ${
                          pct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {pct >= 0 ? '+' : ''}
                        {pct.toFixed(2)}%
                      </span>
                    )}
                  </div>
                ) : entry?.error ? (
                  <span className="text-[10px] text-rose-500 truncate">{entry.error}</span>
                ) : (
                  <span className="text-[11px] text-slate-400">—</span>
                )}

                <button
                  type="button"
                  disabled={!providerConfigured || isAnalyzing}
                  onClick={() => onAnalyzeSymbol(sym)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF] disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <Zap className="w-2.5 h-2.5 text-[#B78CFF]" />
                  <span>Analyze</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Symbol & Create Price Alert Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 pt-2 border-t border-slate-200 dark:border-white/10 items-center">
        <div className="lg:col-span-4 flex items-center gap-1.5">
          <input
            type="text"
            value={newWatchSymbol}
            onChange={(e) => setNewWatchSymbol(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handlePinSymbol(newWatchSymbol);
              }
            }}
            placeholder="Pin ticker (e.g. NVDA, ETH/USD)"
            className="flex-1 px-2.5 py-1.5 rounded-lg font-mono bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <button
            type="button"
            onClick={() => handlePinSymbol(newWatchSymbol)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Pin</span>
          </button>
        </div>

        <form onSubmit={handleAddAlert} className="lg:col-span-8 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] whitespace-nowrap">
            <Bell className="w-3 h-3 text-[#77DDF7]" />
            <span>Alert {activeSymbol}:</span>
          </span>
          <select
            value={alertDirection}
            onChange={(e) => setAlertDirection(e.target.value as 'ABOVE' | 'BELOW')}
            className="px-2 py-1.5 rounded-lg font-mono bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15"
          >
            <option value="ABOVE">Crosses Above</option>
            <option value="BELOW">Crosses Below</option>
          </select>
          <input
            type="number"
            step="any"
            value={alertTargetInput}
            onChange={(e) => setAlertTargetInput(e.target.value)}
            placeholder={activeQuote ? `Target (now ${activeQuote.price})` : 'Target price'}
            className="w-36 px-2.5 py-1.5 rounded-lg font-mono bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-[#CBD5EA] cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={alertSpeak}
              onChange={(e) => setAlertSpeak(e.target.checked)}
              className="accent-[#77DDF7] rounded"
            />
            <Volume2 className="w-3 h-3" />
            <span>Voice</span>
          </label>
          <button
            type="submit"
            disabled={!alertTargetInput.trim()}
            className="px-3 py-1.5 rounded-lg font-medium bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            Set Alert
          </button>
        </form>
      </div>

      {/* Active & Triggered Alerts List */}
      {alerts.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-white/10 border-t border-slate-200 dark:border-white/10 pt-1">
          {alerts.map((rule) => (
            <div
              key={rule.id}
              className="py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-800 dark:text-[#EAF0FA]">
                  {rule.symbol}
                </span>
                <span className="text-slate-500 dark:text-[#8E9BB2]">
                  {rule.direction === 'ABOVE' ? '≥' : '≤'} {rule.targetPrice}
                </span>
                {rule.triggeredAt ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    TRIGGERED @ {rule.triggeredPrice} ({new Date(rule.triggeredAt).toLocaleTimeString()})
                  </span>
                ) : (
                  <span className="text-sky-600 dark:text-[#77DDF7]">ARMED</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDeleteAlert(rule.id)}
                aria-label="Delete alert"
                className="text-slate-400 hover:text-rose-400 p-0.5"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
