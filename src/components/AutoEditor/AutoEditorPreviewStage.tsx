import React, { useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { AutoEditPlan, NormalizedBox } from '../../types/autoEditor.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';
import { buildCssPreviewFilter } from '../../services/vfxEngine/colorGrading.ts';

interface Props {
  streamUrl: string | null;
  plan: AutoEditPlan | null;
  faceBoxes: NormalizedBox[];
  hasAudio: boolean;
}

export const AutoEditorPreviewStage: React.FC<Props> = ({
  streamUrl,
  plan,
  faceBoxes,
  hasAudio,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showFaceBoxes, setShowFaceBoxes] = useState(true);

  const aspectClass =
    plan?.outputFormat.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[420px]'
      : plan?.outputFormat.aspectRatio === '4:5'
        ? 'aspect-[4/5] max-h-[420px]'
        : plan?.outputFormat.aspectRatio === '1:1'
          ? 'aspect-square max-h-[380px]'
          : 'aspect-video max-h-[360px]';

  const activeCaption = useMemo(() => {
    if (!plan?.captions.enabled) return null;
    return plan.captions.items.find((c) => currentTime >= c.startSec && currentTime <= c.endSec) || null;
  }, [plan, currentTime]);

  const activeOverlay = useMemo(() => {
    if (!plan) return null;
    return plan.typography.find((t) => currentTime >= t.startSec && currentTime <= t.endSec) || null;
  }, [plan, currentTime]);

  const activeVfxLayer = useMemo(() => {
    if (!plan?.vfx?.enabled) return null;
    return (
      plan.vfx.typographyLayers.find(
        (t) => currentTime >= t.startSec && currentTime <= t.startSec + t.durationSec
      ) || null
    );
  }, [plan, currentTime]);

  const colorGradeCss = useMemo(() => {
    if (!plan?.vfx?.enabled) return undefined;
    const filter = buildCssPreviewFilter(plan.vfx.colorGrading);
    return filter === 'none' ? undefined : filter;
  }, [plan]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  if (!streamUrl) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/40 aspect-video max-h-[320px] flex items-center justify-center text-xs text-slate-400">
        Upload a source video to preview reframing, safe zones &amp; captions.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#060911] p-4 flex flex-col items-center gap-3">
      <div className={`relative w-full ${aspectClass} rounded-xl overflow-hidden bg-black border border-white/10 shadow-2xl`}>
        <video
          ref={videoRef}
          src={resolveAutoEditorUrl(streamUrl)}
          className="h-full w-full object-cover"
          style={colorGradeCss ? { filter: colorGradeCss } : undefined}
          muted={muted || !hasAudio}
          playsInline
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />

        {/* Optional face detection safe-zone boxes */}
        {showFaceBoxes &&
          faceBoxes.map((box, idx) => (
            <div
              key={idx}
              style={{
                left: `${box.x * 100}%`,
                top: `${box.y * 100}%`,
                width: `${box.w * 100}%`,
                height: `${box.h * 100}%`,
              }}
              className="pointer-events-none absolute border-2 border-emerald-400/80 rounded-md"
            >
              <span className="absolute -top-4 left-0 text-[9px] bg-emerald-500 text-slate-950 font-bold px-1 rounded">
                face {Math.round(box.confidence * 100)}%
              </span>
            </div>
          ))}

        {/* Live kinetic overlay preview */}
        {activeOverlay && (
          <div
            style={{ top: `${activeOverlay.yPercent}%`, left: `${activeOverlay.xPercent}%`, transform: 'translate(-50%, -50%)' }}
            className="pointer-events-none absolute px-3 py-1 rounded-lg bg-black/70 border border-white/25 text-center shadow-lg max-w-[88%]"
          >
            <div
              className="text-xs sm:text-sm font-extrabold tracking-tight"
              style={{ color: activeOverlay.accentColor || '#67DFFF' }}
            >
              {activeOverlay.text}
            </div>
          </div>
        )}

        {/* Active 3D VFX headline indicator */}
        {activeVfxLayer && (
          <div
            style={{
              top: `${activeVfxLayer.posY * 100}%`,
              left: `${activeVfxLayer.posX * 100}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute px-3 py-1 rounded-lg bg-black/55 border border-cyan-400/40 text-center max-w-[90%]"
          >
            <div className="text-xs sm:text-sm font-extrabold tracking-tight text-amber-200">
              {activeVfxLayer.text}
            </div>
          </div>
        )}

        {/* Live caption preview */}
        {activeCaption && (
          <div
            style={{
              top: activeCaption.position === 'top' ? `${activeCaption.marginYPercent}%` : undefined,
              bottom: activeCaption.position !== 'top' ? `${Math.max(4, 100 - activeCaption.marginYPercent)}%` : undefined,
            }}
            className="pointer-events-none absolute left-3 right-3 text-center"
          >
            <span className="inline-block rounded-lg bg-black/65 px-3 py-1 text-xs sm:text-sm font-bold text-white shadow">
              {activeCaption.text}
            </span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full flex items-center gap-2.5 text-xs">
        <button
          type="button"
          onClick={togglePlay}
          className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-white"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <input
          type="range"
          min={0}
          max={Math.max(0.1, duration)}
          step={0.05}
          value={Math.min(currentTime, duration || 0)}
          onChange={(e) => {
            const v = videoRef.current;
            const next = Number(e.target.value);
            if (v) v.currentTime = next;
            setCurrentTime(next);
          }}
          className="flex-1 accent-cyan-400"
        />

        <span className="font-mono text-[11px] text-slate-300 shrink-0">
          {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
        </span>

        <button
          type="button"
          disabled={!hasAudio}
          onClick={() => setMuted((m) => !m)}
          className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 flex items-center justify-center text-white"
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted || !hasAudio ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => setShowFaceBoxes((s) => !s)}
          className={`h-8 px-2 rounded-lg border text-[10px] font-medium flex items-center gap-1 ${
            showFaceBoxes
              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
              : 'border-white/10 bg-white/5 text-slate-300'
          }`}
          title="Toggle face safe-zone overlay"
        >
          {showFaceBoxes ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          Faces
        </button>
      </div>
    </div>
  );
};
