import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAspectRatio,
  NormalizedBox,
} from '../../types/autoEditor.ts';
import type { TypographyLayerConfig } from '../../types/vfxEngine.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';
import { buildCssPreviewFilter } from '../../services/vfxEngine/colorGrading.ts';
import { evaluateProductPose } from '../../services/vfxEngine/productAnimation.ts';
import { ThreeTypographyStage } from './ThreeTypographyStage.tsx';
import {
  formatTimecode,
  type SelectedTimelineItem,
  type TimelineTrackMap,
} from './studioTypes.ts';

interface AutoEditorStudioPreviewProps {
  streamUrl: string | null;
  plan: AutoEditPlan | null;
  faceBoxes: NormalizedBox[];
  hasAudio: boolean;
  fps: number;
  currentTimeSec: number;
  durationSec: number;
  isPlaying: boolean;
  onTimeChange: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onDurationDetected: (d: number) => void;
  onAspectRatioChange: (ar: AutoEditorAspectRatio) => void;
  onPreviewQualityChange: (q: 'draft' | 'balanced' | 'high') => void;
  onSelectItem: (item: SelectedTimelineItem) => void;
  trackState: TimelineTrackMap;
  onRequestUpload: () => void;
}

const ASPECT_OPTIONS: AutoEditorAspectRatio[] = ['9:16', '16:9', '1:1', '4:5'];

export const AutoEditorStudioPreview: React.FC<AutoEditorStudioPreviewProps> = ({
  streamUrl,
  plan,
  faceBoxes,
  hasAudio,
  fps,
  currentTimeSec,
  durationSec,
  isPlaying,
  onTimeChange,
  onPlayingChange,
  onDurationDetected,
  onAspectRatioChange,
  onPreviewQualityChange,
  onSelectItem,
  trackState,
  onRequestUpload,
}) => {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSyncRef = useRef<number>(0);

  const [muted, setMuted] = useState(false);
  const [showFaceBoxes, setShowFaceBoxes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 480, height: 270 });

  const aspectRatio: AutoEditorAspectRatio = plan?.outputFormat.aspectRatio || '9:16';
  const previewQuality = plan?.vfx?.previewQuality || 'balanced';
  const effectiveFps = Math.max(12, Math.min(120, fps || plan?.outputFormat.fps || 30));

  // Measure actual preview frame for deterministic Three.js / SVG typography sizing
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 40 && rect.height > 40) {
        setFrameSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspectRatio, streamUrl]);

  // Keep fullscreen state in sync
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Sync play/pause from external controls (e.g. Space shortcut, timeline)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying && v.paused) {
      void v.play().catch(() => onPlayingChange(false));
    } else if (!isPlaying && !v.paused) {
      v.pause();
    }
  }, [isPlaying, onPlayingChange]);

  // Seek video when user scrubs playhead externally
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (Math.abs(v.currentTime - currentTimeSec) > 0.12 && Math.abs(lastSyncRef.current - currentTimeSec) > 0.05) {
      try {
        v.currentTime = Math.max(0, Math.min(v.duration || durationSec || 0, currentTimeSec));
      } catch {
        // ignore seek before ready
      }
    }
  }, [currentTimeSec, durationSec]);

  // Fallback rAF timer when there is no video element loaded (template / 3D preview mode)
  useEffect(() => {
    if (streamUrl || !isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const next = currentTimeSec + dt;
      if (next >= Math.max(1, durationSec)) {
        onTimeChange(0);
        onPlayingChange(false);
        return;
      }
      onTimeChange(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [streamUrl, isPlaying, currentTimeSec, durationSec, onTimeChange, onPlayingChange]);

  const effectiveMuted = muted || !hasAudio || trackState.video.muted || trackState.audio.muted;

  const colorGradeCss = useMemo(() => {
    if (!plan?.vfx?.enabled) return undefined;
    const f = buildCssPreviewFilter(plan.vfx.colorGrading);
    return f === 'none' ? undefined : f;
  }, [plan]);

  const activeCaption = useMemo(() => {
    if (!plan?.captions.enabled || !trackState.captions.visible) return null;
    return plan.captions.items.find((c) => currentTimeSec >= c.startSec && currentTimeSec <= c.endSec) || null;
  }, [plan, currentTimeSec, trackState.captions.visible]);

  const activeOverlay = useMemo(() => {
    if (!plan || !trackState.overlays.visible) return null;
    return plan.typography.find((t) => currentTimeSec >= t.startSec && currentTimeSec <= t.endSec) || null;
  }, [plan, currentTimeSec, trackState.overlays.visible]);

  const activeBehindLayers: TypographyLayerConfig[] = useMemo(() => {
    if (!plan?.vfx?.enabled || !trackState.typography.visible) return [];
    return plan.vfx.typographyLayers.filter(
      (l) => l.depthLayer === 'behind_subject' && currentTimeSec >= l.startSec - 0.05 && currentTimeSec <= l.startSec + l.durationSec + 0.1
    );
  }, [plan, currentTimeSec, trackState.typography.visible]);

  const activeFrontLayers: TypographyLayerConfig[] = useMemo(() => {
    if (!plan?.vfx?.enabled || !trackState.typography.visible) return [];
    return plan.vfx.typographyLayers.filter(
      (l) => l.depthLayer !== 'behind_subject' && currentTimeSec >= l.startSec - 0.05 && currentTimeSec <= l.startSec + l.durationSec + 0.1
    );
  }, [plan, currentTimeSec, trackState.typography.visible]);

  const activeProduct = useMemo(() => {
    const p = plan?.vfx?.productAnimation;
    if (!p?.enabled || !trackState.motion_graphics.visible) return null;
    const local = currentTimeSec - p.startSec;
    if (local < 0 || local > p.durationSec) return null;
    return { config: p, pose: evaluateProductPose(p, local) };
  }, [plan, currentTimeSec, trackState.motion_graphics.visible]);

  const activeCut = useMemo(() => {
    if (!plan) return null;
    return (
      plan.cuts.find(
        (c) => currentTimeSec >= c.timelineStartSec && currentTimeSec <= c.timelineStartSec + c.durationSec
      ) || null
    );
  }, [plan, currentTimeSec]);

  const activeZoomScale = useMemo(() => {
    if (!activeCut?.zoom.enabled) return 1;
    const t = Math.max(0, Math.min(1, (currentTimeSec - activeCut.timelineStartSec) / Math.max(0.1, activeCut.durationSec)));
    return activeCut.zoom.startScale + (activeCut.zoom.endScale - activeCut.zoom.startScale) * t;
  }, [activeCut, currentTimeSec]);

  const frameClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] h-full max-h-full w-auto max-w-full'
      : aspectRatio === '4:5'
        ? 'aspect-[4/5] h-full max-h-full w-auto max-w-full'
        : aspectRatio === '1:1'
          ? 'aspect-square h-full max-h-full w-auto max-w-full'
          : 'aspect-video w-full max-w-full max-h-full h-auto';

  const stepFrame = (delta: number) => {
    onPlayingChange(false);
    const next = Math.max(0, Math.min(Math.max(0.1, durationSec), currentTimeSec + delta / effectiveFps));
    onTimeChange(next);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stageWrapperRef.current?.requestFullscreen) {
        await stageWrapperRef.current.requestFullscreen();
      }
    } catch {
      // fullscreen blocked by browser context
    }
  };

  return (
    <div ref={stageWrapperRef} className="flex flex-col h-full min-h-0 bg-[#04060A]">
      {/* Top Preview Toolbar */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-1.5 bg-[#080C16] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Aspect ratio">
          {ASPECT_OPTIONS.map((ar) => {
            const active = aspectRatio === ar;
            return (
              <button
                key={ar}
                type="button"
                onClick={() => onAspectRatioChange(ar)}
                className={`h-7 px-2 rounded text-[11px] font-mono tabular-nums whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                  active
                    ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/45'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] border border-transparent'
                }`}
                aria-pressed={active}
              >
                {ar}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Preview quality"
            value={previewQuality}
            onChange={(e) => onPreviewQualityChange(e.target.value as 'draft' | 'balanced' | 'high')}
            className="h-7 rounded border border-white/[0.1] bg-[#05070B] px-2 text-[11px] text-slate-200 focus:border-cyan-400/60 focus:outline-none"
          >
            <option value="draft">Draft</option>
            <option value="balanced">Balanced</option>
            <option value="high">High</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFaceBoxes((s) => !s)}
            className={`h-7 px-2 rounded inline-flex items-center gap-1 text-[11px] whitespace-nowrap border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
              showFaceBoxes
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/[0.1] bg-transparent text-slate-400 hover:text-slate-100'
            }`}
            aria-label="Toggle face safe zones"
            aria-pressed={showFaceBoxes}
          >
            {showFaceBoxes ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Safe zones</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Dominant Preview Canvas Well (NO backdrop-filter over WebGL) */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
        <div
          ref={frameRef}
          className={`relative ${frameClass} bg-[#020307] border border-white/[0.12] rounded-lg overflow-hidden flex items-center justify-center shadow-[0_18px_50px_rgba(0,0,0,0.65)]`}
        >
          {/* Base Video Layer */}
          {streamUrl && trackState.video.visible ? (
            <video
              ref={videoRef}
              src={resolveAutoEditorUrl(streamUrl)}
              className="h-full w-full object-cover transition-transform duration-150"
              style={{
                filter: colorGradeCss,
                transform: activeZoomScale > 1.001
                  ? `scale(${activeZoomScale.toFixed(3)})`
                  : undefined,
                transformOrigin: activeCut
                  ? `${activeCut.zoom.focusX * 100}% ${activeCut.zoom.focusY * 100}%`
                  : '50% 50%',
              }}
              muted={effectiveMuted}
              playsInline
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                lastSyncRef.current = t;
                onTimeChange(t);
              }}
              onLoadedMetadata={(e) => {
                if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                  onDurationDetected(e.currentTarget.duration);
                }
              }}
              onPlay={() => onPlayingChange(true)}
              onPause={() => onPlayingChange(false)}
              onEnded={() => onPlayingChange(false)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 bg-[radial-gradient(circle_at_50%_35%,rgba(103,223,255,0.08),transparent_62%)]">
              <div className="text-sm font-display font-semibold text-slate-200">
                {streamUrl ? 'Video track hidden' : 'Ready for footage'}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                {streamUrl
                  ? 'Enable the Video track eye toggle on the timeline to view footage.'
                  : 'Upload a video or apply a template to preview framing, typography, and grading.'}
              </p>
              {!streamUrl && (
                <button
                  type="button"
                  onClick={onRequestUpload}
                  className="mt-4 h-9 px-4 rounded-md bg-cyan-400 hover:bg-cyan-300 text-xs font-semibold text-slate-950 transition-colors"
                >
                  Upload Video
                </button>
              )}
            </div>
          )}

          {/* Behind-subject 3D / 2.5D Typography Layer */}
          {activeBehindLayers.map((layer) => (
            <ThreeTypographyStage
              key={`behind-${layer.id}`}
              layer={layer}
              currentTimeSec={currentTimeSec}
              width={frameSize.width}
              height={frameSize.height}
              previewQuality={previewQuality}
              forceNoGpuFallback={plan?.vfx?.forceNoGpuFallback}
              className="z-10"
            />
          ))}

          {/* Floating Product Animation Overlay */}
          {activeProduct && (
            <button
              type="button"
              onClick={() => onSelectItem({ track: 'motion_graphics', id: 'product_animation' })}
              style={{
                left: `${activeProduct.config.posX * 100}%`,
                top: `${activeProduct.config.posY * 100}%`,
                opacity: activeProduct.pose.opacity,
                transform: `translate(-50%, calc(-50% + ${(activeProduct.pose.offsetYNorm * 100).toFixed(2)}%)) scale(${activeProduct.pose.scale.toFixed(3)}) perspective(600px) rotateY(${activeProduct.pose.rotYDeg.toFixed(1)}deg)`,
              }}
              className="absolute z-20 rounded-lg border border-white/25 bg-[#070B14]/88 px-3 py-2 text-left max-w-[46%] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
              aria-label={`Select product card ${activeProduct.config.productName}`}
            >
              {activeProduct.config.imageDataUrl && (
                <img
                  src={activeProduct.config.imageDataUrl}
                  alt={activeProduct.config.productName}
                  className="h-16 w-full object-contain mb-1.5"
                />
              )}
              <div className="text-[11px] font-semibold text-white truncate">{activeProduct.config.productName || 'Product'}</div>
              <div className="text-[10px] font-mono tabular-nums" style={{ color: activeProduct.config.accentColor || '#67DFFF' }}>
                {activeProduct.config.priceText}
                {activeProduct.config.promoText ? ` · ${activeProduct.config.promoText}` : ''}
              </div>
            </button>
          )}

          {/* Front 3D / 2.5D Typography Layer */}
          {activeFrontLayers.map((layer) => (
            <ThreeTypographyStage
              key={`front-${layer.id}`}
              layer={layer}
              currentTimeSec={currentTimeSec}
              width={frameSize.width}
              height={frameSize.height}
              previewQuality={previewQuality}
              forceNoGpuFallback={plan?.vfx?.forceNoGpuFallback}
              className="z-20"
            />
          ))}

          {/* Legacy Kinetic Overlay */}
          {activeOverlay && (
            <button
              type="button"
              onClick={() => onSelectItem({ track: 'overlays', id: activeOverlay.id })}
              style={{
                top: `${activeOverlay.yPercent}%`,
                left: `${activeOverlay.xPercent}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 px-3 py-1 rounded bg-[#030509]/85 border border-white/20 text-center max-w-[88%] cursor-pointer"
            >
              <div
                className="text-xs sm:text-sm font-display font-bold tracking-tight"
                style={{ color: activeOverlay.accentColor || '#67DFFF' }}
              >
                {activeOverlay.text}
              </div>
              {activeOverlay.subtext && (
                <div className="text-[10px] text-slate-200 mt-0.5 truncate">{activeOverlay.subtext}</div>
              )}
            </button>
          )}

          {/* Active Caption Layer with high-contrast scrim */}
          {activeCaption && (
            <button
              type="button"
              onClick={() => onSelectItem({ track: 'captions', id: activeCaption.id })}
              style={{
                top: activeCaption.position === 'top' ? `${activeCaption.marginYPercent}%` : undefined,
                bottom: activeCaption.position !== 'top' ? `${Math.max(4, 100 - activeCaption.marginYPercent)}%` : undefined,
              }}
              className="absolute z-30 left-3 right-3 text-center cursor-pointer"
            >
              <span
                className="inline-block rounded bg-[#03050A]/82 px-3 py-1 text-xs sm:text-sm font-semibold leading-snug"
                style={{ color: plan?.captions.primaryColor || '#FFFFFF' }}
              >
                {activeCaption.text}
              </span>
            </button>
          )}

          {/* Optional Face Detection Safe Zones */}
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
                className="pointer-events-none absolute z-30 border border-emerald-400/80"
              >
                <span className="absolute -top-4 left-0 text-[9px] font-mono tabular-nums bg-emerald-500 text-slate-950 font-semibold px-1">
                  face {Math.round(box.confidence * 100)}%
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Transport Controls Bar */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2 bg-[#080C16]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono tabular-nums text-xs text-slate-100 whitespace-nowrap">
            {formatTimecode(currentTimeSec, true, effectiveFps)}
          </span>
          <span className="text-slate-600 text-xs">/</span>
          <span className="font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
            {formatTimecode(durationSec, true, effectiveFps)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-md inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label="Previous frame"
            title="Previous frame (←)"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onPlayingChange(!isPlaying)}
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-md inline-flex items-center justify-center bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => stepFrame(1)}
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-md inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label="Next frame"
            title="Next frame (→)"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline font-mono tabular-nums text-[10px] text-slate-500 whitespace-nowrap">
            {effectiveFps} fps
          </span>
          <button
            type="button"
            disabled={!hasAudio}
            onClick={() => setMuted((m) => !m)}
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-md inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            aria-label={effectiveMuted ? 'Unmute preview audio' : 'Mute preview audio'}
          >
            {effectiveMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
