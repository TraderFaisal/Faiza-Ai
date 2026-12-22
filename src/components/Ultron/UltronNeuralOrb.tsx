import React, { useEffect, useMemo, useRef } from 'react';
import {
  ULTRON_ORB_PALETTES,
  type UltronOrbColorPreset,
  type UltronOrbState,
} from '../../types/ultron.ts';

export interface UltronNeuralOrbProps {
  state: UltronOrbState;
  audioLevel?: number;
  colorPreset?: UltronOrbColorPreset;
  animationEnabled?: boolean;
  sizePx?: number;
  label?: string;
  sublabel?: string;
  onClick?: () => void;
}

const STATE_LABELS: Record<UltronOrbState, string> = {
  IDLE: 'STANDBY',
  LISTENING: 'LISTENING',
  THINKING: 'THINKING',
  RESEARCHING: 'RESEARCHING',
  EXECUTING: 'EXECUTING',
  SPEAKING: 'SPEAKING',
  SUCCESS: 'COMPLETE',
  ERROR: 'ERROR',
};

interface Particle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  phase: number;
}

/**
 * OpenUltron-inspired reactive Neural Orb HUD built on crisp high-DPI Canvas2D.
 * Works reliably on Web & Android WebView with zero WebGL context-loss issues.
 */
export const UltronNeuralOrb: React.FC<UltronNeuralOrbProps> = ({
  state,
  audioLevel = 0,
  colorPreset = 'crimson_orange',
  animationEnabled = true,
  sizePx = 220,
  label,
  sublabel,
  onClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const audioRef = useRef(audioLevel);
  audioRef.current = Math.max(0, Math.min(1, audioLevel));

  const palette = ULTRON_ORB_PALETTES[colorPreset] || ULTRON_ORB_PALETTES.crimson_orange;
  const paletteRef = useRef(palette);
  paletteRef.current = palette;

  const particles = useMemo<Particle[]>(() => {
    const list: Particle[] = [];
    for (let i = 0; i < 42; i++) {
      list.push({
        angle: (i / 42) * Math.PI * 2,
        radius: 0.42 + ((i * 19) % 37) / 100,
        speed: (0.28 + ((i * 7) % 15) * 0.04) * (i % 2 === 0 ? 1 : -1),
        size: 1.4 + ((i * 5) % 4) * 0.55,
        phase: (i * 0.7) % (Math.PI * 2),
      });
    }
    return list;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const allowMotion = animationEnabled && !prefersReduced;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(sizePx * dpr);
    canvas.height = Math.round(sizePx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let time = 0;

    const draw = () => {
      const current = stateRef.current;
      const pal = paletteRef.current;
      const amp = audioRef.current;
      const cx = sizePx / 2;
      const cy = sizePx / 2;
      const baseR = sizePx * 0.29;

      const speedMul =
        current === 'THINKING'
          ? 2.1
          : current === 'EXECUTING'
            ? 2.7
            : current === 'RESEARCHING'
              ? 1.8
              : current === 'SPEAKING'
                ? 1.9 + amp * 2.2
                : current === 'LISTENING'
                  ? 1.4 + amp * 1.6
                  : current === 'ERROR'
                    ? 2.8
                    : 0.75;

      if (allowMotion) time += 0.016 * speedMul;

      ctx.clearRect(0, 0, sizePx, sizePx);

      const primary = current === 'ERROR' ? '#FF1744' : current === 'SUCCESS' ? '#FB923C' : pal.primary;
      const secondary = current === 'ERROR' ? '#FF5252' : current === 'SUCCESS' ? '#FDE047' : pal.secondary;

      // Ambient outer radial bloom
      const auraR = baseR * (1.72 + amp * 0.28 + Math.sin(time * 2.1) * 0.05);
      const aura = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, auraR);
      aura.addColorStop(0, `${primary}55`);
      aura.addColorStop(0.45, `${secondary}22`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Dual counter-rotating HUD orbital rings
      const drawArcRing = (
        radius: number,
        rotation: number,
        stroke: string,
        alpha: number,
        lineWidth: number,
        segments: number[]
      ) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.strokeStyle = stroke;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        let start = 0;
        for (const arc of segments) {
          ctx.beginPath();
          ctx.arc(0, 0, radius, start, start + arc);
          ctx.stroke();
          start += arc + 0.42;
        }
        ctx.restore();
      };

      const ringAlpha =
        current === 'EXECUTING' || current === 'RESEARCHING' || current === 'THINKING'
          ? 0.9
          : current === 'IDLE'
            ? 0.48
            : 0.78;

      drawArcRing(baseR * 1.46, time * 0.45, primary, ringAlpha, 1.8, [1.5, 0.9, 1.1]);
      drawArcRing(baseR * 1.24, -time * 0.72, secondary, ringAlpha * 0.85, 1.4, [0.9, 1.3, 0.7, 0.8]);

      if (current === 'EXECUTING' || current === 'RESEARCHING') {
        drawArcRing(baseR * 1.62, time * 1.25, primary, 0.65, 1.1, [0.55, 0.35, 0.55, 0.35, 0.55]);
      }

      // Morphing plasma core wave shell
      const jitter =
        current === 'ERROR'
          ? 5.5
          : current === 'SPEAKING'
            ? 3.2 + amp * 9
            : current === 'LISTENING'
              ? 2.2 + amp * 7
              : current === 'THINKING'
                ? 4.0
                : 1.5;

      const coreR = baseR * (0.94 + amp * 0.16 + Math.sin(time * 2.5) * 0.035);
      const grad = ctx.createRadialGradient(
        cx - coreR * 0.22,
        cy - coreR * 0.22,
        coreR * 0.08,
        cx,
        cy,
        coreR * 1.15
      );
      grad.addColorStop(0, pal.core);
      grad.addColorStop(0.32, secondary);
      grad.addColorStop(0.75, primary);
      grad.addColorStop(1, '#120305');

      ctx.save();
      ctx.beginPath();
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const wave =
          Math.sin(theta * 5 + time * 3.1) * jitter * 0.55 +
          Math.cos(theta * 3 - time * 2.3) * jitter * 0.45;
        const glitch = current === 'ERROR' ? Math.sin(theta * 17 + time * 14) * 3.5 : 0;
        const r = coreR + wave + glitch;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = `${pal.core}88`;
      ctx.stroke();
      ctx.restore();

      // Orbiting neural dust / synapse particles + faint connectors
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const a = p.angle + time * p.speed;
        const orbit =
          sizePx * 0.5 * p.radius + Math.sin(time * 2 + p.phase) * (current === 'THINKING' ? 9 : 4);
        const x = cx + Math.cos(a) * orbit;
        const y = cy + Math.sin(a) * orbit;
        pts.push({ x, y });

        ctx.fillStyle = i % 3 === 0 ? pal.core : i % 2 === 0 ? secondary : primary;
        ctx.globalAlpha = current === 'IDLE' ? 0.55 : 0.88;
        ctx.beginPath();
        ctx.arc(x, y, p.size * (current === 'SPEAKING' ? 1 + amp * 0.5 : 1), 0, Math.PI * 2);
        ctx.fill();
      }

      if (current === 'THINKING' || current === 'RESEARCHING' || current === 'EXECUTING') {
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 0.7;
        for (let i = 0; i < pts.length; i += 2) {
          const next = pts[(i + 5) % pts.length];
          const dist = Math.hypot(pts[i].x - next.x, pts[i].y - next.y);
          if (dist < sizePx * 0.36) {
            ctx.globalAlpha = Math.max(0.08, (1 - dist / (sizePx * 0.36)) * 0.42);
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(next.x, next.y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      if (allowMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [animationEnabled, particles, sizePx]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (animationEnabled && !prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(sizePx * dpr);
    canvas.height = Math.round(sizePx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = sizePx / 2;
    const cy = sizePx / 2;
    const baseR = sizePx * 0.29;
    const primary = state === 'ERROR' ? '#FF1744' : state === 'SUCCESS' ? '#FB923C' : palette.primary;
    const secondary = state === 'ERROR' ? '#FF5252' : state === 'SUCCESS' ? '#FDE047' : palette.secondary;

    ctx.clearRect(0, 0, sizePx, sizePx);
    const aura = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, baseR * 1.7);
    aura.addColorStop(0, `${primary}55`);
    aura.addColorStop(0.45, `${secondary}22`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    const grad = ctx.createRadialGradient(cx - baseR * 0.2, cy - baseR * 0.2, baseR * 0.08, cx, cy, baseR);
    grad.addColorStop(0, palette.core);
    grad.addColorStop(0.35, secondary);
    grad.addColorStop(0.8, primary);
    grad.addColorStop(1, '#120305');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 0.94, 0, Math.PI * 2);
    ctx.fill();
  }, [animationEnabled, palette, sizePx, state]);

  const statusText = label || STATE_LABELS[state] || 'STANDBY';

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <button
        type="button"
        onClick={onClick}
        aria-label={`Ultron Neural Orb — ${statusText}`}
        className={`relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
          onClick ? 'cursor-pointer' : 'cursor-default'
        }`}
        style={{ width: sizePx, height: sizePx }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: sizePx, height: sizePx }}
          className="block rounded-full"
        />
      </button>
      <div className="text-center space-y-0.5">
        <p
          className="font-mono text-[11px] tracking-[0.26em] uppercase"
          style={{ color: state === 'ERROR' ? '#FF5252' : palette.secondary }}
        >
          {statusText}
        </p>
        {sublabel && <p className="text-xs text-neutral-400 max-w-xs">{sublabel}</p>}
      </div>
    </div>
  );
};
