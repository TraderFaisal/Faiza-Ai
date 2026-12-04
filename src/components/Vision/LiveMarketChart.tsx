import React, { useMemo, useRef, useState } from 'react';
import { Activity, Eye, Layers, TrendingUp } from 'lucide-react';
import type { NormalizedOhlcvCandle, TradingChartAnalysis } from '../../types/faiza.ts';

interface LiveMarketChartProps {
  symbol: string;
  interval: string;
  exchange?: string | null;
  candles: NormalizedOhlcvCandle[];
  analysis?: TradingChartAnalysis | null;
  loading?: boolean;
  onRefreshSeries?: () => void;
}

function computeEmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period || period <= 0) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let ema = sum / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function computeRsiSeries(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function formatAxisPrice(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 0.1) return value.toFixed(5);
  if (abs < 20) return value.toFixed(5);
  if (abs < 500) return value.toFixed(3);
  return value.toFixed(2);
}

function formatUtcShort(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (!Number.isFinite(d.getTime())) return String(isoOrMs);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}Z`;
}

export const LiveMarketChart: React.FC<LiveMarketChartProps> = ({
  symbol,
  interval,
  exchange,
  candles,
  analysis,
  loading = false,
  onRefreshSeries,
}) => {
  const [barWindow, setBarWindow] = useState<30 | 60 | 120>(60);
  const [showEmas, setShowEmas] = useState(true);
  const [showSrLevels, setShowSrLevels] = useState(true);
  const [showRsi, setShowRsi] = useState(true);
  const [showVolume, setShowVolume] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const computed = useMemo(() => {
    if (!candles.length) return null;
    const closes = candles.map((c) => c.close);
    const ema7All = computeEmaSeries(closes, 7);
    const ema21All = computeEmaSeries(closes, 21);
    const rsi14All = computeRsiSeries(closes, 14);

    const startIdx = Math.max(0, candles.length - barWindow);
    const visible = candles.slice(startIdx);
    const ema7 = ema7All.slice(startIdx);
    const ema21 = ema21All.slice(startIdx);
    const rsi14 = rsi14All.slice(startIdx);

    let minPrice = Infinity;
    let maxPrice = -Infinity;
    let maxVol = 0;

    for (let i = 0; i < visible.length; i++) {
      const c = visible[i];
      if (c.low < minPrice) minPrice = c.low;
      if (c.high > maxPrice) maxPrice = c.high;
      if (showEmas) {
        const e7 = ema7[i];
        const e21 = ema21[i];
        if (e7 !== null) {
          if (e7 < minPrice) minPrice = e7;
          if (e7 > maxPrice) maxPrice = e7;
        }
        if (e21 !== null) {
          if (e21 < minPrice) minPrice = e21;
          if (e21 > maxPrice) maxPrice = e21;
        }
      }
      if (c.volume !== null && c.volume > maxVol) maxVol = c.volume;
    }

    const analysisMatchesSymbol =
      analysis &&
      analysis.asset.replace(/[^A-Z0-9]/gi, '').toUpperCase() ===
        symbol.replace(/[^A-Z0-9]/gi, '').toUpperCase();

    const supportLevels =
      showSrLevels && analysisMatchesSymbol && analysis?.numericalMetrics?.supportLevels
        ? analysis.numericalMetrics.supportLevels.slice(0, 3)
        : [];
    const resistanceLevels =
      showSrLevels && analysisMatchesSymbol && analysis?.numericalMetrics?.resistanceLevels
        ? analysis.numericalMetrics.resistanceLevels.slice(0, 3)
        : [];

    for (const lvl of [...supportLevels, ...resistanceLevels]) {
      if (Number.isFinite(lvl) && lvl > minPrice * 0.96 && lvl < maxPrice * 1.04) {
        if (lvl < minPrice) minPrice = lvl;
        if (lvl > maxPrice) maxPrice = lvl;
      }
    }

    const span = Math.max(1e-9, maxPrice - minPrice);
    const pad = span * 0.08;
    minPrice -= pad;
    maxPrice += pad;

    return {
      visible,
      ema7,
      ema21,
      rsi14,
      minPrice,
      maxPrice,
      maxVol,
      supportLevels,
      resistanceLevels,
    };
  }, [analysis, barWindow, candles, showEmas, showSrLevels, symbol]);

  if (!candles.length || !computed) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] p-5 text-center space-y-2">
        <Activity className="w-6 h-6 mx-auto text-[#77DDF7]/70" />
        <p className="text-xs font-medium text-slate-800 dark:text-[#EAF0FA]">
          Interactive Live Candlestick Terminal ({symbol} · {interval})
        </p>
        <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] max-w-md mx-auto">
          Click <strong>Refresh</strong> above to load normalized Twelve Data OHLCV candles with EMA 7/21, Support/Resistance levels, and RSI (14).
        </p>
        {onRefreshSeries && (
          <button
            type="button"
            disabled={loading}
            onClick={onRefreshSeries}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#77DDF7]/45 text-sky-600 dark:text-[#77DDF7] hover:bg-[#77DDF7]/10 disabled:opacity-45"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{loading ? 'Loading Candles...' : 'Load Candlestick Chart'}</span>
          </button>
        )}
      </div>
    );
  }

  const width = 920;
  const priceTop = 16;
  const priceHeight = showRsi ? 210 : 265;
  const priceBottom = priceTop + priceHeight;
  const rsiTop = priceBottom + 24;
  const rsiHeight = showRsi ? 68 : 0;
  const totalHeight = showRsi ? rsiTop + rsiHeight + 22 : priceBottom + 24;
  const padLeft = 10;
  const padRight = 74;
  const plotWidth = width - padLeft - padRight;

  const { visible, ema7, ema21, rsi14, minPrice, maxPrice, maxVol, supportLevels, resistanceLevels } =
    computed;

  const priceToY = (p: number) =>
    priceTop + ((maxPrice - p) / Math.max(1e-9, maxPrice - minPrice)) * priceHeight;
  const rsiToY = (r: number) => rsiTop + ((100 - Math.min(100, Math.max(0, r))) / 100) * rsiHeight;

  const stepX = plotWidth / Math.max(1, visible.length);
  const candleW = Math.max(2, Math.min(11, stepX * 0.62));
  const xAt = (idx: number) => padLeft + idx * stepX + stepX / 2;

  const buildPath = (arr: Array<number | null>, yFn: (v: number) => number) => {
    let d = '';
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (v === null || !Number.isFinite(v)) continue;
      d += `${d ? ' L' : 'M'} ${xAt(i).toFixed(1)} ${yFn(v).toFixed(1)}`;
    }
    return d;
  };

  const ema7Path = showEmas ? buildPath(ema7, priceToY) : '';
  const ema21Path = showEmas ? buildPath(ema21, priceToY) : '';
  const rsiPath = showRsi ? buildPath(rsi14, rsiToY) : '';

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < visible.length
      ? hoverIdx
      : visible.length - 1;
  const activeCandle = visible[activeIdx];
  const activeEma7 = ema7[activeIdx];
  const activeEma21 = ema21[activeIdx];
  const activeRsi = rsi14[activeIdx];

  const handlePointerClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const viewX = ((clientX - rect.left) / rect.width) * width;
    const rawIdx = Math.floor((viewX - padLeft) / stepX);
    if (rawIdx >= 0 && rawIdx < visible.length) {
      setHoverIdx(rawIdx);
    }
  };

  const priceTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxPrice - t * (maxPrice - minPrice));
  const lastCandle = visible[visible.length - 1];
  const firstCandle = visible[0];
  const periodChangePct =
    firstCandle && firstCandle.open > 0
      ? ((lastCandle.close - firstCandle.open) / firstCandle.open) * 100
      : 0;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] p-3 sm:p-4 space-y-2.5">
      {/* Chart Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-[#EAF0FA]">
            {symbol} · {interval}
            {exchange ? ` · ${exchange}` : ''}
          </span>
          <span
            className={`font-semibold ${
              periodChangePct >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {periodChangePct >= 0 ? '+' : ''}
            {periodChangePct.toFixed(2)}% ({visible.length} bars)
          </span>
          <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
            {lastCandle.isClosed ? 'CLOSED' : 'FORMING'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {([30, 60, 120] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setBarWindow(w)}
              className={`px-2 py-1 rounded font-mono whitespace-nowrap shrink-0 transition-colors ${
                barWindow === w
                  ? 'bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45'
                  : 'border border-slate-200 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {w}B
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowEmas((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono whitespace-nowrap shrink-0 border ${
              showEmas
                ? 'border-[#77DDF7]/45 bg-[#77DDF7]/10 text-sky-600 dark:text-[#77DDF7]'
                : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
            }`}
          >
            <TrendingUp className="w-3 h-3" />
            <span>EMA 7/21</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSrLevels((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono whitespace-nowrap shrink-0 border ${
              showSrLevels
                ? 'border-[#B78CFF]/45 bg-[#B78CFF]/10 text-violet-600 dark:text-[#B78CFF]'
                : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>S/R</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRsi((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono whitespace-nowrap shrink-0 border ${
              showRsi
                ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>RSI</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVolume((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono whitespace-nowrap shrink-0 border ${
              showVolume
                ? 'border-slate-400/50 bg-slate-200/60 dark:bg-white/10 text-slate-800 dark:text-[#EAF0FA]'
                : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Vol</span>
          </button>
        </div>
      </div>

      {/* Interactive OHLCV Crosshair Readout */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-slate-600 dark:text-[#CBD5EA] border-y border-slate-200/80 dark:border-white/10 py-1.5">
        <span className="text-slate-500 dark:text-[#8E9BB2]">
          {formatUtcShort(activeCandle.datetime)}
        </span>
        <span>
          O <strong className="text-slate-900 dark:text-white">{formatAxisPrice(activeCandle.open)}</strong>
        </span>
        <span>
          H <strong className="text-emerald-600 dark:text-emerald-400">{formatAxisPrice(activeCandle.high)}</strong>
        </span>
        <span>
          L <strong className="text-rose-600 dark:text-rose-400">{formatAxisPrice(activeCandle.low)}</strong>
        </span>
        <span>
          C <strong className="text-slate-900 dark:text-white">{formatAxisPrice(activeCandle.close)}</strong>
        </span>
        {activeCandle.volume !== null && (
          <span>
            Vol <strong>{activeCandle.volume.toLocaleString()}</strong>
          </span>
        )}
        {showEmas && activeEma7 !== null && (
          <span className="text-sky-600 dark:text-[#77DDF7]">
            EMA7 {formatAxisPrice(activeEma7)}
          </span>
        )}
        {showEmas && activeEma21 !== null && (
          <span className="text-violet-600 dark:text-[#B78CFF]">
            EMA21 {formatAxisPrice(activeEma21)}
          </span>
        )}
        {showRsi && activeRsi !== null && (
          <span
            className={
              activeRsi >= 70
                ? 'text-rose-600 dark:text-rose-400'
                : activeRsi <= 30
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-[#CBD5EA]'
            }
          >
            RSI14 {activeRsi.toFixed(1)}
          </span>
        )}
      </div>

      {/* Responsive SVG Candlestick + Indicator Canvas */}
      <div className="w-full overflow-hidden select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${totalHeight}`}
          className="w-full h-auto block cursor-crosshair touch-pan-y"
          onMouseMove={(e) => handlePointerClientX(e.clientX)}
          onMouseLeave={() => setHoverIdx(null)}
          onTouchStart={(e) => {
            if (e.touches[0]) handlePointerClientX(e.touches[0].clientX);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerClientX(e.touches[0].clientX);
          }}
        >
          {/* Price Grid & Axis Labels */}
          {priceTicks.map((tick, i) => {
            const y = priceToY(tick);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-white/10"
                  strokeDasharray="3 4"
                  strokeWidth={1}
                />
                <text
                  x={width - padRight + 6}
                  y={y + 3}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  className="fill-slate-500 dark:fill-[#8E9BB2]"
                >
                  {formatAxisPrice(tick)}
                </text>
              </g>
            );
          })}

          {/* Support & Resistance Lines */}
          {supportLevels.map((lvl, idx) => {
            const y = priceToY(lvl);
            if (y < priceTop || y > priceBottom) return null;
            return (
              <g key={`sup-${idx}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#10B981"
                  strokeOpacity={0.55}
                  strokeDasharray="5 4"
                  strokeWidth={1.2}
                />
                <text
                  x={padLeft + 4}
                  y={y - 4}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#10B981"
                >
                  S {formatAxisPrice(lvl)}
                </text>
              </g>
            );
          })}

          {resistanceLevels.map((lvl, idx) => {
            const y = priceToY(lvl);
            if (y < priceTop || y > priceBottom) return null;
            return (
              <g key={`res-${idx}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#F43F5E"
                  strokeOpacity={0.55}
                  strokeDasharray="5 4"
                  strokeWidth={1.2}
                />
                <text
                  x={padLeft + 4}
                  y={y - 4}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#F43F5E"
                >
                  R {formatAxisPrice(lvl)}
                </text>
              </g>
            );
          })}

          {/* Volume Histogram */}
          {showVolume &&
            maxVol > 0 &&
            visible.map((c, i) => {
              if (c.volume === null || c.volume <= 0) return null;
              const h = (c.volume / maxVol) * (priceHeight * 0.22);
              const x = xAt(i) - candleW / 2;
              const isUp = c.close >= c.open;
              return (
                <rect
                  key={`vol-${i}`}
                  x={x}
                  y={priceBottom - h}
                  width={candleW}
                  height={h}
                  fill={isUp ? '#10B981' : '#F43F5E'}
                  fillOpacity={0.18}
                  rx={1}
                />
              );
            })}

          {/* Candles */}
          {visible.map((c, i) => {
            const xCenter = xAt(i);
            const yHigh = priceToY(c.high);
            const yLow = priceToY(c.low);
            const yOpen = priceToY(c.open);
            const yClose = priceToY(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(1.5, Math.abs(yClose - yOpen));
            const isUp = c.close >= c.open;
            const color = isUp ? '#10B981' : '#F43F5E';
            const isHovered = hoverIdx === i;

            return (
              <g key={c.timestamp}>
                <line
                  x1={xCenter}
                  y1={yHigh}
                  x2={xCenter}
                  y2={yLow}
                  stroke={color}
                  strokeWidth={isHovered ? 1.8 : 1.2}
                />
                <rect
                  x={xCenter - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyHeight}
                  fill={c.isClosed ? color : 'transparent'}
                  stroke={color}
                  strokeWidth={1.2}
                  rx={1}
                />
              </g>
            );
          })}

          {/* EMA 21 & EMA 7 */}
          {ema21Path && (
            <path d={ema21Path} fill="none" stroke="#B78CFF" strokeWidth={1.7} strokeLinejoin="round" />
          )}
          {ema7Path && (
            <path d={ema7Path} fill="none" stroke="#77DDF7" strokeWidth={1.7} strokeLinejoin="round" />
          )}

          {/* Crosshair Guide */}
          {hoverIdx !== null && hoverIdx >= 0 && hoverIdx < visible.length && (
            <g>
              <line
                x1={xAt(hoverIdx)}
                y1={priceTop}
                x2={xAt(hoverIdx)}
                y2={showRsi ? rsiTop + rsiHeight : priceBottom}
                stroke="#77DDF7"
                strokeOpacity={0.45}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <line
                x1={padLeft}
                y1={priceToY(visible[hoverIdx].close)}
                x2={width - padRight}
                y2={priceToY(visible[hoverIdx].close)}
                stroke="#77DDF7"
                strokeOpacity={0.3}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            </g>
          )}

          {/* Last Close Price Pill Tag on Axis */}
          {(() => {
            const yLast = priceToY(lastCandle.close);
            const isUp = lastCandle.close >= lastCandle.open;
            return (
              <g>
                <rect
                  x={width - padRight + 2}
                  y={yLast - 9}
                  width={padRight - 4}
                  height={18}
                  rx={4}
                  fill={isUp ? '#10B981' : '#F43F5E'}
                />
                <text
                  x={width - padRight + 6}
                  y={yLast + 3.5}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#070911"
                >
                  {formatAxisPrice(lastCandle.close)}
                </text>
              </g>
            );
          })()}

          {/* RSI Sub-Panel */}
          {showRsi && (
            <g>
              <text
                x={padLeft}
                y={rsiTop - 7}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                className="fill-slate-500 dark:fill-[#8E9BB2]"
              >
                RSI (14)
              </text>
              {[70, 50, 30].map((lvl) => {
                const y = rsiToY(lvl);
                return (
                  <g key={lvl}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke={lvl === 70 ? '#F43F5E' : lvl === 30 ? '#10B981' : 'currentColor'}
                      strokeOpacity={lvl === 50 ? 0.16 : 0.4}
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                    <text
                      x={width - padRight + 6}
                      y={y + 3}
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      className="fill-slate-500 dark:fill-[#8E9BB2]"
                    >
                      {lvl}
                    </text>
                  </g>
                );
              })}
              {rsiPath && (
                <path d={rsiPath} fill="none" stroke="#38BDF8" strokeWidth={1.5} strokeLinejoin="round" />
              )}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
