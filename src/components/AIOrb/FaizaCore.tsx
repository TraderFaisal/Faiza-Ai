import React, { useEffect, useRef } from 'react';
import { getThemeColorMeta } from '../../constants/themes.ts';
import type { AccentColorId, EmotionSignal, JarvisState, ScaleLevel, UiDesignId } from '../../types/faiza.ts';

interface FaizaCoreProps {
  state: JarvisState;
  emotion?: EmotionSignal | null;
  audioLevel?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  accentColor?: AccentColorId;
  animationIntensity?: ScaleLevel;
  variant?: UiDesignId;
  onClick?: () => void;
  label?: string;
}

const SIZE_MAP = {
  sm: 120,
  md: 184,
  lg: 256,
  xl: 320,
};

function getStatePalette(
  state: JarvisState,
  accentColor: AccentColorId,
  emotion?: EmotionSignal | null,
  variant: UiDesignId = 'cinematic'
) {
  const themeMeta = getThemeColorMeta(accentColor);
  let primaryHex =
    accentColor && accentColor !== 'violet'
      ? themeMeta.primaryHex
      : variant === 'minimal'
        ? '#38BDF8'
        : variant === 'neural'
          ? '#B78CFF'
          : variant === 'command'
            ? '#77DDF7'
            : variant === 'sentinel'
              ? '#60A5FA'
              : themeMeta.primaryHex;

  let secondaryHex =
    accentColor && accentColor !== 'violet'
      ? themeMeta.secondaryHex
      : variant === 'minimal'
        ? '#94A3B8'
        : variant === 'sentinel'
          ? '#8B5CF6'
          : themeMeta.secondaryHex;

  if (emotion && (state === 'READY' || state === 'SPEAKING' || state === 'WAITING_FOR_USER')) {
    if (emotion.orbTone === 'cyan') primaryHex = '#77DDF7';
    else if (emotion.orbTone === 'rose') primaryHex = '#F0A8D5';
    else if (emotion.orbTone === 'emerald') primaryHex = '#34D399';
    else if (emotion.orbTone === 'amber') primaryHex = '#FBBF24';
    else primaryHex = themeMeta.primaryHex;
  }

  switch (state) {
    case 'LISTENING':
      return { primary: '#77DDF7', secondary: '#38BDF8', glow: 'rgba(119, 221, 247, 0.42)', speed: 1.55 };
    case 'TRANSCRIBING':
      return { primary: '#38BDF8', secondary: themeMeta.primaryHex, glow: 'rgba(56, 189, 248, 0.38)', speed: 2.1 };
    case 'SEARCHING':
      return { primary: themeMeta.secondaryHex, secondary: '#F0A8D5', glow: themeMeta.glowRgba, speed: 2.6 };
    case 'ANALYZING':
    case 'THINKING':
      return { primary: themeMeta.primaryHex, secondary: themeMeta.secondaryHex, glow: themeMeta.glowRgba, speed: 2.35 };
    case 'EXECUTING':
      return { primary: '#34D399', secondary: themeMeta.secondaryHex, glow: 'rgba(52, 211, 153, 0.38)', speed: 2.4 };
    case 'SPEAKING':
      return { primary: '#F0A8D5', secondary: primaryHex, glow: 'rgba(240, 168, 213, 0.45)', speed: 1.75 };
    case 'WAITING_FOR_USER':
      return { primary: themeMeta.secondaryHex, secondary: themeMeta.primaryHex, glow: themeMeta.glowRgba, speed: 0.75 };
    case 'QUIET_MODE':
      return { primary: '#6D5CAE', secondary: '#475569', glow: 'rgba(109, 92, 174, 0.16)', speed: 0.32 };
    case 'ERROR':
      return { primary: '#FB7185', secondary: '#F43F5E', glow: 'rgba(244, 63, 94, 0.38)', speed: 1.0 };
    case 'OFFLINE':
      return { primary: '#64748B', secondary: '#334155', glow: 'rgba(100, 116, 139, 0.18)', speed: 0.22 };
    case 'READY':
      return { primary: primaryHex, secondary: secondaryHex, glow: themeMeta.glowRgba, speed: 0.9 };
    case 'IDLE':
    default:
      return { primary: primaryHex, secondary: secondaryHex, glow: themeMeta.glowRgba, speed: 0.55 };
  }
}

export const FaizaCore: React.FC<FaizaCoreProps> = ({
  state,
  emotion = null,
  audioLevel = 0,
  size = 'lg',
  accentColor = 'violet',
  animationIntensity = 'Balanced',
  variant = 'cinematic',
  onClick,
  label,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const emotionRef = useRef(emotion);
  const audioRef = useRef(audioLevel);
  const accentRef = useRef(accentColor);
  const intensityRef = useRef(animationIntensity);
  const variantRef = useRef(variant);

  stateRef.current = state;
  emotionRef.current = emotion;
  audioRef.current = audioLevel;
  accentRef.current = accentColor;
  intensityRef.current = animationIntensity;
  variantRef.current = variant;

  const px = SIZE_MAP[size];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = px * dpr;
    canvas.height = px * dpr;
    ctx.scale(dpr, dpr);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const particles = Array.from({ length: 32 }, (_, i) => ({
      angle: (i / 32) * Math.PI * 2,
      radiusOffset: (i % 6) * 6 - 15,
      speed: 0.0035 + (i % 5) * 0.0018,
      size: 1.0 + (i % 3) * 0.65,
    }));

    let rafId = 0;
    let time = 0;
    let smoothedLevel = 0;

    const render = () => {
      const currentState = stateRef.current;
      const activeVariant = variantRef.current;
      const palette = getStatePalette(
        currentState,
        accentRef.current,
        emotionRef.current,
        activeVariant
      );
      const motionScale = prefersReducedMotion
        ? 0.05
        : intensityRef.current === 'Low'
          ? 0.45
          : intensityRef.current === 'High'
            ? 1.35
            : 1;

      const emotionIntensity = emotionRef.current?.intensity ?? 0.4;
      const emotionTempoBoost =
        emotionRef.current?.emotion === 'WHISPERING' ||
        emotionRef.current?.emotion === 'CALM' ||
        emotionRef.current?.emotion === 'SAD'
          ? 0.82
          : 0.9 + emotionIntensity * 0.35;

      smoothedLevel += (audioRef.current - smoothedLevel) * 0.24;
      time += 0.016 * palette.speed * motionScale * emotionTempoBoost;

      ctx.clearRect(0, 0, px, px);
      const cx = px / 2;
      const cy = px / 2;
      const baseR = px * 0.27;

      const isActiveAudio = currentState === 'SPEAKING' || currentState === 'LISTENING';
      const isBusy =
        currentState === 'THINKING' ||
        currentState === 'ANALYZING' ||
        currentState === 'SEARCHING' ||
        currentState === 'EXECUTING' ||
        currentState === 'TRANSCRIBING';

      const reactivity = isActiveAudio
        ? smoothedLevel * (px * 0.08)
        : isBusy
          ? Math.sin(time * 3.4) * 4.2
          : Math.sin(time * 1.4) * (1.5 + emotionIntensity * 1.4);

      // 1. Atmospheric outer radial bloom
      const bloomGrad = ctx.createRadialGradient(cx, cy, baseR * 0.18, cx, cy, px * 0.49);
      bloomGrad.addColorStop(0, palette.glow);
      bloomGrad.addColorStop(
        0.55,
        activeVariant === 'minimal' ? 'rgba(56, 189, 248, 0.05)' : 'rgba(119, 221, 247, 0.08)'
      );
      bloomGrad.addColorStop(1, 'rgba(7, 9, 17, 0)');
      ctx.fillStyle = bloomGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, px * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // 2. Neural synaptic web (dense in Neural Core variant, subtle in Cinematic/Command, omitted in Minimal)
      if (activeVariant !== 'minimal') {
        const nodeCount = activeVariant === 'neural' ? 10 : 6;
        const neuralR = baseR * (activeVariant === 'neural' ? 1.48 : 1.38) + reactivity * 0.28;
        const nodeCoords: Array<{ x: number; y: number }> = [];
        for (let n = 0; n < nodeCount; n++) {
          const na = (n / nodeCount) * Math.PI * 2 + time * (activeVariant === 'neural' ? 0.28 : 0.35);
          const wobble = Math.sin(time * 2.1 + n) * (activeVariant === 'neural' ? 6 : 4);
          nodeCoords.push({
            x: cx + Math.cos(na) * (neuralR + wobble),
            y: cy + Math.sin(na) * (neuralR + wobble),
          });
        }
        ctx.strokeStyle =
          activeVariant === 'neural' ? `${palette.secondary}48` : `${palette.secondary}28`;
        ctx.lineWidth = activeVariant === 'neural' ? 1.0 : 0.8;
        for (let i = 0; i < nodeCoords.length; i++) {
          const next = nodeCoords[(i + 1) % nodeCoords.length];
          const opp = nodeCoords[(i + 2) % nodeCoords.length];
          ctx.beginPath();
          ctx.moveTo(nodeCoords[i].x, nodeCoords[i].y);
          ctx.lineTo(next.x, next.y);
          if (activeVariant === 'neural' || isBusy || isActiveAudio) {
            ctx.moveTo(nodeCoords[i].x, nodeCoords[i].y);
            ctx.lineTo(opp.x, opp.y);
          }
          ctx.stroke();

          if (activeVariant === 'neural') {
            ctx.fillStyle = i % 2 === 0 ? palette.secondary : palette.primary;
            ctx.beginPath();
            ctx.arc(nodeCoords[i].x, nodeCoords[i].y, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 3. Outer rotating segmented calibration arcs + radar sweep
      const outerR = baseR * 1.5 + reactivity * 0.32;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * (activeVariant === 'minimal' ? 0.2 : 0.48));
      if (activeVariant === 'minimal') {
        ctx.strokeStyle = `${palette.primary}55`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, outerR * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const segmentCount = activeVariant === 'command' ? 8 : 4;
        const arcSpan = (Math.PI * 2) / segmentCount;
        ctx.lineWidth = currentState === 'SEARCHING' ? 2.0 : activeVariant === 'command' ? 1.6 : 1.25;
        for (let i = 0; i < segmentCount; i++) {
          const start = i * arcSpan + 0.12;
          const end = start + arcSpan - 0.24;
          ctx.strokeStyle = i % 2 === 0 ? `${palette.secondary}AA` : `${palette.primary}88`;
          ctx.beginPath();
          ctx.arc(0, 0, outerR, start, end);
          ctx.stroke();
        }
      }
      if (currentState === 'SEARCHING' || activeVariant === 'command') {
        ctx.strokeStyle = '#77DDF7';
        ctx.lineWidth = currentState === 'SEARCHING' ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, outerR + 5, 0, 0.75);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Counter-rotating inner dashed ring with glowing orbital nodes
      const midR = baseR * 1.2 + reactivity * 0.25;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-time * 0.78);
      ctx.strokeStyle = `${palette.primary}66`;
      ctx.lineWidth = 1;
      if (activeVariant !== 'minimal') ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, midR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (activeVariant !== 'minimal') {
        for (let n = 0; n < 3; n++) {
          const na = (n / 3) * Math.PI * 2;
          ctx.fillStyle = n === 0 ? palette.secondary : palette.primary;
          ctx.beginPath();
          ctx.arc(Math.cos(na) * midR, Math.sin(na) * midR, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // 5. Sound-reactive radial waveform ring
      const waveCount = activeVariant === 'minimal' ? 40 : 64;
      const waveBase = baseR * 0.92 + reactivity * 0.42;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < waveCount; i++) {
        const angle = (i / waveCount) * Math.PI * 2 + time * 0.22;
        const harmonic =
          Math.sin(i * 0.55 + time * 4.4) * 0.5 +
          Math.cos(i * 0.85 - time * 3.2) * 0.5;
        const amp = isActiveAudio
          ? (3.5 + smoothedLevel * 20) * (0.45 + 0.55 * Math.abs(harmonic))
          : isBusy
            ? 3.8 + Math.abs(harmonic) * 7.2
            : 1.4 + Math.abs(harmonic) * 2.4;

        const r1 = waveBase - amp * 0.35;
        const r2 = waveBase + amp;
        ctx.strokeStyle =
          i % 3 === 0 ? `${palette.secondary}CC` : `${palette.primary}AA`;
        ctx.lineWidth = px > 200 ? 1.85 : 1.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
        ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // 6. Orbital micro-particles
      if (intensityRef.current !== 'Low' && activeVariant !== 'minimal') {
        for (const p of particles) {
          p.angle += p.speed * palette.speed * motionScale;
          const pr = baseR * 1.32 + p.radiusOffset + Math.sin(time * 2 + p.angle) * 3.2;
          const pxPos = cx + Math.cos(p.angle) * pr;
          const pyPos = cy + Math.sin(p.angle) * pr;
          ctx.fillStyle = `${palette.secondary}90`;
          ctx.beginPath();
          ctx.arc(pxPos, pyPos, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. Luminous inner nucleus
      const coreR = baseR * 0.54 + reactivity * 0.45;
      const coreGrad = ctx.createRadialGradient(
        cx - coreR * 0.25,
        cy - coreR * 0.25,
        coreR * 0.08,
        cx,
        cy,
        coreR
      );
      coreGrad.addColorStop(0, '#EAF0FA');
      coreGrad.addColorStop(0.36, palette.primary);
      coreGrad.addColorStop(0.8, palette.secondary);
      coreGrad.addColorStop(1, 'rgba(17, 24, 39, 0.15)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(234, 240, 250, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [px]);

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={label || `FAIZA AI Core (${state})`}
      className={`relative inline-flex items-center justify-center rounded-full select-none transition-transform duration-200 ${
        onClick
          ? 'cursor-pointer hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77DDF7]/70'
          : ''
      }`}
      style={{ width: px, height: px }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: px, height: px }}
        className="block pointer-events-none"
      />
    </Wrapper>
  );
};
