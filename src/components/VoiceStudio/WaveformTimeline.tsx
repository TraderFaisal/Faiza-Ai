import React, { useEffect, useRef, useState } from 'react';
import type { VoiceStudioSegment, VoiceStudioSpeaker } from '../../types/voiceStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

interface WaveformTimelineProps {
  peaks: number[];
  durationSec: number;
  currentTimeSec: number;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  onSeek: (timeSec: number) => void;
}

export const WaveformTimeline: React.FC<WaveformTimelineProps> = ({
  peaks,
  durationSec,
  currentTimeSec,
  segments,
  speakers,
  onSeek,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [hoverState, setHoverState] = useState<{ ratio: number; timeSec: number } | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(0);

  const safeDuration = Math.max(0.1, durationSec || 1);

  // Keep canvas razor-sharp across window / sidebar resizes
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width || 0;
      setCanvasWidth(Math.round(width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const midY = h * 0.45;
    const waveHeight = h * 0.62;
    const speakerColorMap = new Map(speakers.map((s) => [s.labelKey, s.color]));

    ctx.clearRect(0, 0, w, h);

    // Subtle studio floor gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0B100E');
    bgGrad.addColorStop(1, '#070A09');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Hairline center reference axis
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, midY, w, 1);

    // Speaker segment rail along bottom edge
    const railY = h - 7;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, railY, w, 4);
    for (const seg of segments) {
      const x1 = Math.max(0, (seg.startSec / safeDuration) * w);
      const x2 = Math.min(w, (Math.max(seg.startSec + 0.15, seg.endSec) / safeDuration) * w);
      const active = currentTimeSec >= seg.startSec && currentTimeSec <= seg.endSec;
      const color = speakerColorMap.get(seg.speakerKey) || '#34d399';
      ctx.globalAlpha = active ? 1 : 0.42;
      ctx.fillStyle = color;
      ctx.fillRect(x1, railY, Math.max(2, x2 - x1 - 1.5), 4);
    }
    ctx.globalAlpha = 1;

    // Waveform bars (rounded caps) from real FFmpeg peaks
    const bars = peaks.length > 0 ? peaks : Array.from({ length: 120 }, (_, i) => 0.12 + 0.08 * Math.sin(i * 0.4));
    const step = w / bars.length;
    const barW = Math.max(1.5, Math.min(5, step * 0.58));
    const playRatio = Math.max(0, Math.min(1, currentTimeSec / safeDuration));

    const playedGrad = ctx.createLinearGradient(0, midY - waveHeight / 2, 0, midY + waveHeight / 2);
    playedGrad.addColorStop(0, '#6EE7B7');
    playedGrad.addColorStop(0.5, '#10B981');
    playedGrad.addColorStop(1, '#059669');

    for (let i = 0; i < bars.length; i++) {
      const x = i * step + (step - barW) / 2;
      const amp = Math.max(0.06, Math.min(1, bars[i]));
      const bh = amp * waveHeight;
      const y = midY - bh / 2;
      const ratio = i / bars.length;
      const radius = Math.min(2, barW / 2);

      if (ratio <= playRatio) {
        ctx.fillStyle = playedGrad;
      } else if (hoverState && ratio <= hoverState.ratio) {
        ctx.fillStyle = 'rgba(110, 231, 183, 0.28)';
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      }

      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, radius);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, barW, bh);
      }
    }

    // Hover preview hairline
    if (hoverState) {
      const hx = hoverState.ratio * w;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(hx, 0, 1, h - 8);
    }

    // Playhead indicator
    const headX = playRatio * w;
    ctx.fillStyle = '#A7F3D0';
    ctx.fillRect(Math.max(0, headX - 0.75), 0, 1.5, h);
    ctx.beginPath();
    ctx.arc(headX, 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#34D399';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#070A09';
    ctx.stroke();
  }, [peaks, safeDuration, currentTimeSec, segments, speakers, hoverState, canvasWidth]);

  const computePoint = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return { ratio, timeSec: Math.round(ratio * safeDuration * 100) / 100 };
  };

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
        <span className="text-emerald-300 font-medium">{formatClock(currentTimeSec)}</span>
        <span className="text-zinc-500">
          {hoverState ? `Jump to ${formatClock(hoverState.timeSec)}` : `${segments.length} segments`}
        </span>
        <span>{formatClock(durationSec)}</span>
      </div>
      <div className="relative rounded-xl border border-white/[0.08] overflow-hidden bg-[#080B0A] select-none touch-none">
        <canvas
          ref={canvasRef}
          className="w-full h-[88px] block cursor-pointer"
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            const pt = computePoint(e.clientX);
            if (pt) onSeek(pt.timeSec);
          }}
          onPointerMove={(e) => {
            const pt = computePoint(e.clientX);
            if (pt) {
              setHoverState(pt);
              if (draggingRef.current) onSeek(pt.timeSec);
            }
          }}
          onPointerLeave={() => {
            if (!draggingRef.current) setHoverState(null);
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            setHoverState(null);
          }}
          aria-label="Audio waveform timeline"
        />
      </div>
    </div>
  );
};
