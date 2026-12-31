import React, { useMemo, useState } from 'react';
import { sampleMathFunction } from '../../../services/eduHub/mathExpr.ts';
import type { EduMathGraphSpec } from '../../../types/eduHub.ts';

interface MathGraphCanvasProps {
  spec: EduMathGraphSpec;
}

export const MathGraphCanvas: React.FC<MathGraphCanvasProps> = ({ spec }) => {
  const [exprInput, setExprInput] = useState(spec.expression);
  const [range, setRange] = useState(Math.max(4, Math.min(20, Math.abs(spec.xMax) || 8)));

  const width = 560;
  const height = 320;
  const pad = 34;

  const { pathD, yMin, yMax, error } = useMemo(() => {
    try {
      const pts = sampleMathFunction(exprInput, -range, range, 260);
      const validY = pts.filter((p): p is { x: number; y: number } => Boolean(p)).map((p) => p.y);
      if (validY.length < 2) {
        return { pathD: '', yMin: -range, yMax: range, error: 'Expression has no finite real values in this range.' };
      }
      const rawMinY = Math.min(...validY, -1);
      const rawMaxY = Math.max(...validY, 1);
      const span = Math.max(2, rawMaxY - rawMinY);
      const clampedMin = Math.max(-50, rawMinY - span * 0.12);
      const clampedMax = Math.min(50, rawMaxY + span * 0.12);

      const toX = (x: number) => pad + ((x + range) / (2 * range)) * (width - 2 * pad);
      const toY = (y: number) =>
        height - pad - ((y - clampedMin) / Math.max(0.001, clampedMax - clampedMin)) * (height - 2 * pad);

      let d = '';
      let penDown = false;
      let prevY = 0;
      for (const p of pts) {
        if (!p || p.y < clampedMin - 4 || p.y > clampedMax + 4) {
          penDown = false;
          continue;
        }
        const sx = toX(p.x);
        const sy = toY(p.y);
        if (!penDown || Math.abs(sy - prevY) > height * 0.65) {
          d += `M ${sx.toFixed(1)} ${sy.toFixed(1)} `;
          penDown = true;
        } else {
          d += `L ${sx.toFixed(1)} ${sy.toFixed(1)} `;
        }
        prevY = sy;
      }

      return { pathD: d.trim(), yMin: clampedMin, yMax: clampedMax, error: null };
    } catch (err) {
      return {
        pathD: '',
        yMin: -range,
        yMax: range,
        error: err instanceof Error ? err.message : 'Unable to plot this expression.',
      };
    }
  }, [exprInput, range]);

  const axisX = pad + ((0 + range) / (2 * range)) * (width - 2 * pad);
  const axisY =
    yMin <= 0 && yMax >= 0
      ? height - pad - ((0 - yMin) / Math.max(0.001, yMax - yMin)) * (height - 2 * pad)
      : height - pad;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#070B14] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
            Interactive Graph Visualizer
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Adjust domain or edit y = f(x) safely (supports sin, cos, tan, sqrt, abs, ln, log, ^)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
          <label htmlFor="graph-range">Range ±{range}</label>
          <input
            id="graph-range"
            type="range"
            min={2}
            max={20}
            step={1}
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            className="w-24 accent-emerald-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-emerald-700 dark:text-[#4ADE80] shrink-0">y =</span>
        <input
          type="text"
          value={exprInput}
          onChange={(e) => setExprInput(e.target.value)}
          placeholder="e.g. x^2 - 4 or sin(x)"
          className="flex-1 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1320] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
        />
      </div>

      {error ? (
        <p className="text-xs text-rose-500 py-4 text-center">{error}</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto max-h-[300px] rounded-xl bg-white dark:bg-[#0A101C] border border-slate-200/70 dark:border-white/5"
            role="img"
            aria-label={`Graph of y = ${exprInput}`}
          >
            {/* Grid */}
            {Array.from({ length: 9 }).map((_, idx) => {
              const gx = pad + (idx / 8) * (width - 2 * pad);
              const gy = pad + (idx / 8) * (height - 2 * pad);
              return (
                <g key={idx}>
                  <line
                    x1={gx}
                    y1={pad}
                    x2={gx}
                    y2={height - pad}
                    stroke="currentColor"
                    className="text-slate-200/70 dark:text-white/[0.06]"
                    strokeWidth="1"
                  />
                  <line
                    x1={pad}
                    y1={gy}
                    x2={width - pad}
                    y2={gy}
                    stroke="currentColor"
                    className="text-slate-200/70 dark:text-white/[0.06]"
                    strokeWidth="1"
                  />
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={pad}
              y1={axisY}
              x2={width - pad}
              y2={axisY}
              stroke="currentColor"
              className="text-slate-400 dark:text-slate-500"
              strokeWidth="1.5"
            />
            <line
              x1={axisX}
              y1={pad}
              x2={axisX}
              y2={height - pad}
              stroke="currentColor"
              className="text-slate-400 dark:text-slate-500"
              strokeWidth="1.5"
            />

            {/* Plotted curve */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="#22C55E"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Axis Bounds Labels */}
            <text x={pad} y={height - 10} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
              x: -{range}
            </text>
            <text x={width - pad - 34} y={height - 10} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
              +{range}
            </text>
            <text x={8} y={pad + 8} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
              {yMax.toFixed(1)}
            </text>
            <text x={8} y={height - pad} className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">
              {yMin.toFixed(1)}
            </text>
          </svg>
        </div>
      )}
    </div>
  );
};
