import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Layers,
  Palette,
  Pause,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { AutoEditPlan, AutoEditorEditPlanRecord, NormalizedBox } from '../../types/autoEditor.ts';
import type {
  AutoEditVfxPlan,
  ColorGradePresetId,
  KineticAnimationId,
  MotionTemplateCategory,
  TypographyLayerConfig,
  TypographyStyleId,
  VfxEasingId,
  VfxSfxKind,
  VfxTransitionId,
} from '../../types/vfxEngine.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';
import {
  applyColorPreset,
  buildCssPreviewFilter,
  COLOR_GRADE_PRESETS,
} from '../../services/vfxEngine/colorGrading.ts';
import {
  EASING_LIST,
  KINETIC_ANIMATION_LIST,
} from '../../services/vfxEngine/kineticTypography.ts';
import {
  getMotionLibraryStats,
  getMotionTemplateById,
  listMotionTemplates,
  MOTION_TEMPLATE_CATEGORIES,
} from '../../services/vfxEngine/motionLibrary.ts';
import {
  evaluateProductPose,
  removeSolidProductBackground,
} from '../../services/vfxEngine/productAnimation.ts';
import {
  buildSynchronizedSfxEvents,
  playProceduralSfxPreview,
  SFX_CATALOG,
} from '../../services/vfxEngine/sfxSync.ts';
import {
  computeSubjectForegroundMask,
  createTemporalMaskState,
  maskToGrayscaleRgba,
} from '../../services/vfxEngine/subjectCompositor.ts';
import { placeTemplateLayersAwareOfSubject } from '../../services/vfxEngine/subjectPlacement.ts';
import {
  createDefaultTransition,
  evaluateTransitionPreviewStyle,
  VFX_TRANSITION_LIST,
} from '../../services/vfxEngine/transitionEngine.ts';
import {
  createDefaultTypographyLayer,
  TYPOGRAPHY_STYLES,
} from '../../services/vfxEngine/typographyStyles.ts';
import {
  applyTemplateToVfxPlan,
  createDefaultVfxPlan,
} from '../../services/vfxEngine/vfxDefaults.ts';
import { ThreeTypographyStage } from './ThreeTypographyStage.tsx';

type VfxTab =
  | 'typography'
  | 'compositing'
  | 'kinetic'
  | 'templates'
  | 'color'
  | 'transitions'
  | 'product'
  | 'sfx';

interface Props {
  planRecord: AutoEditorEditPlanRecord;
  streamUrl: string | null;
  faceBoxes: NormalizedBox[];
  bodyBoxes: NormalizedBox[];
  productBoxes?: NormalizedBox[];
  onSavePlan: (nextPlan: AutoEditPlan) => Promise<void>;
  onOpenRender: () => void;
  isBusy?: boolean;
}

const STYLE_LIST = Object.values(TYPOGRAPHY_STYLES);
const PRESET_LIST = Object.values(COLOR_GRADE_PRESETS);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, suffix = '', onChange }) => (
  <label className="flex flex-col gap-1">
    <div className="flex items-center justify-between text-[11px] text-slate-300">
      <span>{label}</span>
      <span className="font-mono tabular-nums text-cyan-200">
        {step < 0.1 ? value.toFixed(2) : step < 1 ? value.toFixed(1) : Math.round(value)}
        {suffix}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-cyan-400"
    />
  </label>
);

export const VfxStudioPanel: React.FC<Props> = ({
  planRecord,
  streamUrl,
  faceBoxes,
  bodyBoxes,
  productBoxes = [],
  onSavePlan,
  onOpenRender,
  isBusy = false,
}) => {
  const [vfx, setVfx] = useState<AutoEditVfxPlan>(() =>
    planRecord.plan.vfx ? { ...planRecord.plan.vfx } : createDefaultVfxPlan({ enabled: true })
  );
  const [activeTab, setActiveTab] = useState<VfxTab>('typography');
  const [categoryFilter, setCategoryFilter] = useState<MotionTemplateCategory | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0.55);
  const [duration, setDuration] = useState(() =>
    Math.max(4, planRecord.plan.cuts.reduce((acc, c) => acc + c.durationSec, 0) || 6)
  );
  const [transitionPreviewProgress, setTransitionPreviewProgress] = useState<number | null>(null);
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string | null>(null);
  const [fgMaskDataUrl, setFgMaskDataUrl] = useState<string | null>(null);
  const [placementNote, setPlacementNote] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskStateRef = useRef(createTemporalMaskState());

  // Resync when switching projects/plans
  useEffect(() => {
    setVfx(planRecord.plan.vfx ? { ...planRecord.plan.vfx } : createDefaultVfxPlan({ enabled: true }));
    setDuration(Math.max(4, planRecord.plan.cuts.reduce((acc, c) => acc + c.durationSec, 0) || 6));
  }, [planRecord.id]);

  const cutTransitionTimesSec = useMemo(
    () =>
      planRecord.plan.cuts.slice(0, -1).map((c) => Number((c.timelineStartSec + c.durationSec).toFixed(2))),
    [planRecord.plan.cuts]
  );

  const activeLayer: TypographyLayerConfig = useMemo(
    () => vfx.typographyLayers[0] || createDefaultTypographyLayer(),
    [vfx.typographyLayers]
  );

  const updateActiveLayer = useCallback((patch: Partial<TypographyLayerConfig>) => {
    setVfx((prev) => {
      const current = prev.typographyLayers[0] || createDefaultTypographyLayer();
      const updated: TypographyLayerConfig = { ...current, ...patch };
      return {
        ...prev,
        enabled: true,
        typographyLayers: [updated, ...prev.typographyLayers.slice(1)],
      };
    });
  }, []);

  // Playback timer when no real video stream is playing
  useEffect(() => {
    if (!playing || streamUrl) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((t) => (t + dt > duration ? 0 : t + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, streamUrl, duration]);

  // Real-time subject mask extraction for behind-speaker compositing preview
  useEffect(() => {
    if (!vfx.compositing.enabled || activeLayer.depthLayer !== 'behind_subject') {
      setFgMaskDataUrl(null);
      return;
    }
    const video = videoRef.current;
    const canvas = maskCanvasRef.current;
    if (!video || !canvas || !streamUrl || video.readyState < 2 || video.videoWidth === 0) {
      setFgMaskDataUrl(null);
      return;
    }
    const mw = 160;
    const mh = Math.max(90, Math.round((mw * video.videoHeight) / video.videoWidth));
    canvas.width = mw;
    canvas.height = mh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    try {
      ctx.drawImage(video, 0, 0, mw, mh);
      const frame = ctx.getImageData(0, 0, mw, mh);
      const mask = computeSubjectForegroundMask({
        rgba: frame.data,
        width: mw,
        height: mh,
        faceBoxes,
        bodyBoxes,
        config: vfx.compositing,
        state: maskStateRef.current,
      });
      const out = ctx.createImageData(mw, mh);
      const gray = maskToGrayscaleRgba(mask);
      for (let i = 0; i < mw * mh; i += 1) {
        const o = i * 4;
        out.data[o] = frame.data[o];
        out.data[o + 1] = frame.data[o + 1];
        out.data[o + 2] = frame.data[o + 2];
        out.data[o + 3] = gray[o];
      }
      ctx.putImageData(out, 0, 0);
      setFgMaskDataUrl(canvas.toDataURL('image/png'));
    } catch {
      // Cross-origin video frames fall back cleanly without breaking preview
      setFgMaskDataUrl(null);
    }
  }, [currentTime, streamUrl, faceBoxes, bodyBoxes, vfx.compositing, activeLayer.depthLayer]);

  // Client-side solid background removal on uploaded product images
  useEffect(() => {
    const src = vfx.productAnimation.imageDataUrl;
    if (!src || !vfx.productAnimation.backgroundRemoval) {
      setCutoutDataUrl(src || null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const maxDim = 420;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(16, Math.round(img.width * scale));
      const h = Math.max(16, Math.round(img.height * scale));
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const id = ctx.getImageData(0, 0, w, h);
      const processed = removeSolidProductBackground(
        id.data,
        w,
        h,
        vfx.productAnimation.cutoutTolerance
      );
      id.data.set(processed);
      ctx.putImageData(id, 0, 0);
      setCutoutDataUrl(off.toDataURL('image/png'));
    };
    img.onerror = () => {
      if (!cancelled) setCutoutDataUrl(src);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [
    vfx.productAnimation.imageDataUrl,
    vfx.productAnimation.backgroundRemoval,
    vfx.productAnimation.cutoutTolerance,
  ]);

  // Trigger a short live transition preview animation
  const triggerTransitionPreview = useCallback(() => {
    const durMs = Math.max(220, Math.round(vfx.defaultTransition.durationSec * 1000));
    const start = performance.now();
    const step = (now: number) => {
      const p = (now - start) / durMs;
      if (p >= 1) {
        setTransitionPreviewProgress(null);
        return;
      }
      setTransitionPreviewProgress(p);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (vfx.sfxSyncEnabled) {
      playProceduralSfxPreview(
        vfx.defaultTransition.id === 'flash'
          ? 'impact'
          : vfx.defaultTransition.id === 'glitch'
            ? 'glitch_tick'
            : 'whoosh',
        0.3
      );
    }
  }, [vfx.defaultTransition.durationSec, vfx.defaultTransition.id, vfx.sfxSyncEnabled]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (v && streamUrl) {
      if (v.paused) {
        void v.play().catch(() => {});
        setPlaying(true);
      } else {
        v.pause();
        setPlaying(false);
      }
    } else {
      setPlaying((p) => !p);
    }
  };

  const handleSaveVfx = async () => {
    setSaving(true);
    try {
      const finalVfx: AutoEditVfxPlan = {
        ...vfx,
        enabled: true,
        sfxEvents: vfx.sfxSyncEnabled
          ? vfx.sfxEvents.length > 0
            ? vfx.sfxEvents
            : buildSynchronizedSfxEvents({ vfx, cutTransitionTimesSec })
          : vfx.sfxEvents,
      };
      await onSavePlan({ ...planRecord.plan, vfx: finalVfx });
    } finally {
      setSaving(false);
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = getMotionTemplateById(templateId);
    if (!tpl) return;
    const orientation =
      planRecord.plan.outputFormat.aspectRatio === '9:16'
        ? 'portrait'
        : planRecord.plan.outputFormat.aspectRatio === '1:1'
          ? 'square'
          : 'landscape';
    const placements = placeTemplateLayersAwareOfSubject({
      layers: tpl.layers,
      faceBoxes,
      bodyBoxes,
      productBoxes,
      orientation,
    });
    const next = applyTemplateToVfxPlan(vfx, tpl, cutTransitionTimesSec);
    const headlinePlacement = placements.find((p) => p.kind === 'headline');
    if (headlinePlacement && next.typographyLayers[0]) {
      next.typographyLayers[0] = {
        ...next.typographyLayers[0],
        posX: headlinePlacement.x,
        posY: headlinePlacement.y,
      };
      setPlacementNote(`${tpl.name}: ${headlinePlacement.reason}`);
    } else {
      setPlacementNote(`Applied ${tpl.name}`);
    }
    setVfx(next);
    setCurrentTime(0.35);
  };

  const colorFilterCss = useMemo(() => buildCssPreviewFilter(vfx.colorGrading), [vfx.colorGrading]);
  const transitionStyle = useMemo(
    () =>
      transitionPreviewProgress !== null
        ? evaluateTransitionPreviewStyle(vfx.defaultTransition, transitionPreviewProgress)
        : null,
    [vfx.defaultTransition, transitionPreviewProgress]
  );
  const productPose = useMemo(
    () => evaluateProductPose(vfx.productAnimation, currentTime - vfx.productAnimation.startSec),
    [vfx.productAnimation, currentTime]
  );

  const activeTemplate = useMemo(
    () => getMotionTemplateById(vfx.activeTemplateId),
    [vfx.activeTemplateId]
  );
  const filteredTemplates = useMemo(
    () => listMotionTemplates(categoryFilter),
    [categoryFilter]
  );
  const libraryStats = useMemo(() => getMotionLibraryStats(), []);

  const aspectClass =
    planRecord.plan.outputFormat.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[420px] mx-auto'
      : planRecord.plan.outputFormat.aspectRatio === '4:5'
        ? 'aspect-[4/5] max-h-[420px] mx-auto'
        : planRecord.plan.outputFormat.aspectRatio === '1:1'
          ? 'aspect-square max-h-[380px] mx-auto'
          : 'aspect-video max-h-[400px] w-full';

  const stageDims =
    planRecord.plan.outputFormat.aspectRatio === '9:16'
      ? { w: 420, h: 746 }
      : planRecord.plan.outputFormat.aspectRatio === '1:1'
        ? { w: 560, h: 560 }
        : { w: 720, h: 405 };

  const tabs: Array<{ id: VfxTab; label: string }> = [
    { id: 'typography', label: '3D Type' },
    { id: 'compositing', label: 'Compositing' },
    { id: 'kinetic', label: 'Kinetic' },
    { id: 'templates', label: `Templates (${libraryStats.totalTemplates})` },
    { id: 'color', label: 'Color' },
    { id: 'transitions', label: 'Transitions' },
    { id: 'product', label: 'Product' },
    { id: 'sfx', label: 'SFX Sync' },
  ];

  return (
    <div className="space-y-4">
      <canvas ref={maskCanvasRef} className="hidden" aria-hidden="true" />

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            VFX &amp; 3D Compositing Engine
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {STYLE_LIST.length} 3D styles · {libraryStats.totalTemplates} templates across {libraryStats.categoryCount} categories · Real FFmpeg &amp; WAV export
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || isBusy}
            onClick={() => void handleSaveVfx()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save VFX to Plan'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              void handleSaveVfx().then(() => onOpenRender());
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3.5 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-50"
          >
            <Film className="h-3.5 w-3.5" />
            Render with VFX
          </button>
        </div>
      </div>

      {/* Unobstructed Central Preview Stage */}
      <div className="rounded-2xl border border-white/10 bg-[#050810] p-4 space-y-3">
        <div
          className={`relative overflow-hidden rounded-xl border border-white/10 bg-[#070B14] ${aspectClass}`}
          style={{
            filter: transitionStyle?.filter
              ? `${colorFilterCss === 'none' ? '' : colorFilterCss} ${transitionStyle.filter}`.trim()
              : colorFilterCss,
            transform: transitionStyle?.transform,
            clipPath: transitionStyle?.maskClipPath,
          }}
        >
          {/* Base Video or Studio Dark Backdrop */}
          {streamUrl ? (
            <video
              ref={videoRef}
              src={resolveAutoEditorUrl(streamUrl)}
              crossOrigin="anonymous"
              className="absolute inset-0 h-full w-full object-cover"
              playsInline
              muted
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                if (e.currentTarget.duration) setDuration(e.currentTarget.duration);
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-[#0E1729] via-[#09111F] to-[#04070D]" />
          )}

          {/* Optional decorative template background (Islamic geometric / HUD radar) */}
          {activeTemplate?.background.kind === 'islamic_star' && (
            <svg
              viewBox="0 0 600 340"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ opacity: activeTemplate.background.opacity || 0.35 }}
            >
              <g transform="translate(300 130)" fill="none" stroke={activeTemplate.colors.accent} strokeWidth="1.5">
                <circle r="92" strokeDasharray="8 6" />
                <circle r="66" />
                <rect x="-56" y="-56" width="112" height="112" />
                <rect x="-56" y="-56" width="112" height="112" transform="rotate(45)" />
              </g>
            </svg>
          )}
          {activeTemplate?.background.kind === 'hud_radar' && (
            <svg
              viewBox="0 0 600 340"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ opacity: activeTemplate.background.opacity || 0.4 }}
            >
              <g transform="translate(300 140)" fill="none" stroke={activeTemplate.colors.accent} strokeWidth="1.5">
                <circle r="96" strokeDasharray="28 12 6 10" />
                <circle r="72" strokeOpacity="0.6" />
                <line x1="-120" y1="0" x2="-82" y2="0" />
                <line x1="82" y1="0" x2="120" y2="0" />
              </g>
            </svg>
          )}

          {/* Behind-subject 3D Typography layer */}
          {vfx.enabled && activeLayer.depthLayer === 'behind_subject' && (
            <ThreeTypographyStage
              layer={activeLayer}
              currentTimeSec={currentTime}
              width={stageDims.w}
              height={stageDims.h}
              previewQuality={vfx.previewQuality}
              forceNoGpuFallback={vfx.forceNoGpuFallback}
            />
          )}

          {/* Foreground subject cutout layer (keeps speaker cleanly in front of behind-subject text) */}
          {vfx.enabled && activeLayer.depthLayer === 'behind_subject' && vfx.compositing.enabled && fgMaskDataUrl && (
            <img
              src={fgMaskDataUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* Front-overlay 3D Typography layer */}
          {vfx.enabled && activeLayer.depthLayer === 'front_overlay' && (
            <ThreeTypographyStage
              layer={activeLayer}
              currentTimeSec={currentTime}
              width={stageDims.w}
              height={stageDims.h}
              previewQuality={vfx.previewQuality}
              forceNoGpuFallback={vfx.forceNoGpuFallback}
            />
          )}

          {/* Product Animation Cutout + Price Card */}
          {vfx.enabled && vfx.productAnimation.enabled && productPose.opacity > 0.02 && (
            <div
              className="pointer-events-none absolute flex flex-col items-center"
              style={{
                left: `${vfx.productAnimation.posX * 100}%`,
                top: `${(vfx.productAnimation.posY + productPose.offsetYNorm) * 100}%`,
                transform: `translate(-50%, -50%) perspective(700px) rotateY(${productPose.rotYDeg.toFixed(1)}deg) scale(${productPose.scale.toFixed(3)})`,
                opacity: productPose.opacity,
              }}
            >
              {cutoutDataUrl && (
                <div className="relative flex flex-col items-center">
                  <img
                    src={cutoutDataUrl}
                    alt={vfx.productAnimation.productName}
                    className="h-24 w-24 object-contain drop-shadow-2xl"
                  />
                  {vfx.productAnimation.reflectionEnabled && (
                    <img
                      src={cutoutDataUrl}
                      alt=""
                      className="h-12 w-24 -mt-1 object-contain scale-y-[-1] opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]"
                      style={{ opacity: vfx.productAnimation.reflectionOpacity }}
                    />
                  )}
                  {vfx.productAnimation.shadowEnabled && (
                    <div
                      className="h-2 w-20 rounded-full bg-black/70 blur-sm"
                      style={{
                        transform: `scaleX(${productPose.shadowScale})`,
                        opacity: productPose.shadowOpacity,
                      }}
                    />
                  )}
                </div>
              )}
              <div
                className="mt-1 rounded-xl border bg-[#070E1C]/90 px-3 py-2 text-left min-w-[140px]"
                style={{ borderColor: vfx.productAnimation.accentColor }}
              >
                <div
                  className="text-[10px] font-bold tracking-wide uppercase"
                  style={{ color: vfx.productAnimation.accentColor }}
                >
                  {vfx.productAnimation.promoText}
                </div>
                <div className="text-xs font-semibold text-white truncate">
                  {vfx.productAnimation.productName}
                </div>
                <div className="text-sm font-bold text-emerald-300 tabular-nums">
                  {vfx.productAnimation.priceText}
                </div>
              </div>
            </div>
          )}

          {/* Live Transition Flash / Light Leak Overlay */}
          {transitionStyle && transitionStyle.flashOpacity > 0.01 && (
            <div
              className="pointer-events-none absolute inset-0 bg-white"
              style={{ opacity: transitionStyle.flashOpacity }}
            />
          )}
          {transitionStyle && transitionStyle.lightLeakOpacity > 0.01 && (
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-amber-500/70 via-orange-300/40 to-transparent mix-blend-screen"
              style={{ opacity: transitionStyle.lightLeakOpacity }}
            />
          )}
        </div>

        {/* Transport & Preview Controls */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={togglePlay}
            className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-white shrink-0"
            title={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.05}
            value={Math.min(currentTime, duration)}
            onChange={(e) => {
              const t = Number(e.target.value);
              setCurrentTime(t);
              if (videoRef.current) videoRef.current.currentTime = t;
            }}
            className="flex-1 min-w-[120px] accent-cyan-400"
          />

          <span className="font-mono tabular-nums text-[11px] text-slate-300 shrink-0">
            {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
          </span>

          <select
            value={vfx.previewQuality}
            onChange={(e) =>
              setVfx((p) => ({
                ...p,
                previewQuality: e.target.value as AutoEditVfxPlan['previewQuality'],
              }))
            }
            className="rounded-lg border border-white/10 bg-[#0A101E] px-2 py-1 text-[11px] text-slate-200"
            title="Preview Quality"
          >
            <option value="draft">Draft</option>
            <option value="balanced">Balanced</option>
            <option value="high">High</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={vfx.forceNoGpuFallback}
              onChange={(e) =>
                setVfx((p) => ({ ...p, forceNoGpuFallback: e.target.checked }))
              }
              className="accent-cyan-400"
            />
            2.5D Fallback
          </label>
        </div>

        {placementNote && (
          <p className="text-[11px] text-cyan-200/90">{placementNote}</p>
        )}
      </div>

      {/* Control Dock Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition border ${
              activeTab === t.id
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Active Control Tab Panel */}
      <div className="rounded-2xl border border-white/10 bg-[#070B14] p-4 space-y-4">
        {activeTab === 'typography' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Headline (English or বাংলা)
                <input
                  type="text"
                  value={activeLayer.text}
                  onChange={(e) => updateActiveLayer({ text: e.target.value })}
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-3 py-2 text-sm text-white"
                  placeholder="Enter headline or বাংলা টেক্সট"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Subtext
                <input
                  type="text"
                  value={activeLayer.subtext || ''}
                  onChange={(e) => updateActiveLayer({ subtext: e.target.value })}
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-3 py-2 text-sm text-white"
                  placeholder="Optional subtitle"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-2">
              {STYLE_LIST.map((st) => {
                const selected = activeLayer.styleId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      updateActiveLayer({
                        styleId: st.id as TypographyStyleId,
                        extrusionDepth: st.depth,
                        bevelSize: st.bevelSize,
                        bevelThickness: st.bevelThickness,
                        reflectionIntensity: st.reflectionIntensity,
                        glowIntensity: st.glowIntensity,
                        frontColorOverride: undefined,
                        glowColorOverride: undefined,
                      })
                    }
                    className={`rounded-lg border p-2 text-left transition ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div
                      className="h-3 w-full rounded mb-1.5"
                      style={{
                        background: `linear-gradient(90deg, ${st.frontColor}, ${st.frontColorSecondary})`,
                      }}
                    />
                    <div className="text-[11px] font-medium text-white truncate">{st.label}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Depth Placement
                <select
                  value={activeLayer.depthLayer}
                  onChange={(e) =>
                    updateActiveLayer({
                      depthLayer: e.target.value as TypographyLayerConfig['depthLayer'],
                    })
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="behind_subject">Behind Speaker</option>
                  <option value="front_overlay">Front Overlay</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Render Mode
                <select
                  value={activeLayer.renderMode}
                  onChange={(e) =>
                    updateActiveLayer({
                      renderMode: e.target.value as TypographyLayerConfig['renderMode'],
                    })
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="auto">Auto (3D + Bengali Fallback)</option>
                  <option value="three_3d">Three.js 3D</option>
                  <option value="svg_25d">SVG 2.5D</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Language Shaping
                <select
                  value={activeLayer.language}
                  onChange={(e) =>
                    updateActiveLayer({
                      language: e.target.value as TypographyLayerConfig['language'],
                    })
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="auto">Auto Detect</option>
                  <option value="bn">Bengali (বাংলা)</option>
                  <option value="en">English</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SliderRow label="Extrusion Depth" value={activeLayer.extrusionDepth} min={0} max={1.2} step={0.02} onChange={(v) => updateActiveLayer({ extrusionDepth: v })} />
              <SliderRow label="Bevel Size" value={activeLayer.bevelSize} min={0} max={0.15} step={0.005} onChange={(v) => updateActiveLayer({ bevelSize: v })} />
              <SliderRow label="Bevel Thickness" value={activeLayer.bevelThickness} min={0} max={0.2} step={0.005} onChange={(v) => updateActiveLayer({ bevelThickness: v })} />
              <SliderRow label="Reflection" value={activeLayer.reflectionIntensity} min={0} max={2} step={0.05} onChange={(v) => updateActiveLayer({ reflectionIntensity: v })} />
              <SliderRow label="Glow" value={activeLayer.glowIntensity} min={0} max={2} step={0.05} onChange={(v) => updateActiveLayer({ glowIntensity: v })} />
              <SliderRow label="Scale" value={activeLayer.scale} min={0.4} max={2.0} step={0.05} suffix="x" onChange={(v) => updateActiveLayer({ scale: v })} />
              <SliderRow label="Position X" value={activeLayer.posX} min={0.1} max={0.9} step={0.01} onChange={(v) => updateActiveLayer({ posX: v })} />
              <SliderRow label="Position Y" value={activeLayer.posY} min={0.1} max={0.9} step={0.01} onChange={(v) => updateActiveLayer({ posY: v })} />
              <SliderRow label="Rotate X" value={activeLayer.rotationX} min={-45} max={45} step={1} suffix="°" onChange={(v) => updateActiveLayer({ rotationX: v })} />
              <SliderRow label="Rotate Y" value={activeLayer.rotationY} min={-45} max={45} step={1} suffix="°" onChange={(v) => updateActiveLayer({ rotationY: v })} />
              <SliderRow label="Opacity" value={activeLayer.opacity} min={0.1} max={1} step={0.02} onChange={(v) => updateActiveLayer({ opacity: v })} />
              <SliderRow label="Duration" value={activeLayer.durationSec} min={0.8} max={12} step={0.2} suffix="s" onChange={(v) => updateActiveLayer({ durationSec: v })} />
            </div>
          </div>
        )}

        {activeTab === 'compositing' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.compositing.enabled}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      compositing: { ...p.compositing, enabled: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Enable Behind-Speaker Compositing
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.compositing.protectFace}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      compositing: { ...p.compositing, protectFace: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Protect Face Zone
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.compositing.lowLightBoost}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      compositing: { ...p.compositing, lowLightBoost: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Low-Light Boost
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SliderRow
                label="Edge Feather"
                value={vfx.compositing.featherRadiusPx}
                min={0}
                max={24}
                step={1}
                suffix="px"
                onChange={(val) =>
                  setVfx((p) => ({ ...p, compositing: { ...p.compositing, featherRadiusPx: val } }))
                }
              />
              <SliderRow
                label="Hair-Edge Refine"
                value={vfx.compositing.edgeRefineStrength}
                min={0}
                max={1}
                step={0.05}
                onChange={(val) =>
                  setVfx((p) => ({
                    ...p,
                    compositing: { ...p.compositing, edgeRefineStrength: val },
                  }))
                }
              />
              <SliderRow
                label="Temporal Smooth"
                value={vfx.compositing.temporalSmoothing}
                min={0}
                max={0.95}
                step={0.02}
                onChange={(val) =>
                  setVfx((p) => ({
                    ...p,
                    compositing: { ...p.compositing, temporalSmoothing: val },
                  }))
                }
              />
              <SliderRow
                label="Matte Threshold"
                value={vfx.compositing.matteThreshold}
                min={0.1}
                max={0.9}
                step={0.02}
                onChange={(val) =>
                  setVfx((p) => ({ ...p, compositing: { ...p.compositing, matteThreshold: val } }))
                }
              />
            </div>

            <div className="flex items-center gap-3 text-xs">
              <Layers className="h-4 w-4 text-cyan-400" />
              <select
                value={vfx.compositing.multiPersonMode}
                onChange={(e) =>
                  setVfx((p) => ({
                    ...p,
                    compositing: {
                      ...p.compositing,
                      multiPersonMode: e.target.value as AutoEditVfxPlan['compositing']['multiPersonMode'],
                    },
                  }))
                }
                className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="all_people">All Detected People</option>
                <option value="primary_speaker">Primary Speaker Only</option>
              </select>
              <span className="text-slate-400 tabular-nums">
                {faceBoxes.length} face(s) · {bodyBoxes.length} body box(es) detected
              </span>
            </div>
          </div>
        )}

        {activeTab === 'kinetic' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {KINETIC_ANIMATION_LIST.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => {
                    updateActiveLayer({ kineticAnimation: anim.id as KineticAnimationId });
                    setCurrentTime(activeLayer.startSec + 0.15);
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                    activeLayer.kineticAnimation === anim.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                      : 'border-white/10 bg-white/[0.02] text-slate-300 hover:text-white'
                  }`}
                >
                  {anim.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Easing Curve
                <select
                  value={activeLayer.easing}
                  onChange={(e) =>
                    updateActiveLayer({ easing: e.target.value as VfxEasingId })
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                >
                  {EASING_LIST.map((ez) => (
                    <option key={ez.id} value={ez.id}>
                      {ez.label}
                    </option>
                  ))}
                </select>
              </label>

              <SliderRow
                label="Start Time"
                value={activeLayer.startSec}
                min={0}
                max={Math.max(4, duration - 0.5)}
                step={0.1}
                suffix="s"
                onChange={(val) => updateActiveLayer({ startSec: val })}
              />

              <button
                type="button"
                onClick={() => {
                  setCurrentTime(activeLayer.startSec);
                  setPlaying(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-100"
              >
                <Play className="h-3.5 w-3.5" /> Replay Entrance
              </button>
            </div>
          </div>
        )}

        {activeTab === 'templates' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] border ${
                  categoryFilter === 'all'
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                    : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                All ({libraryStats.totalTemplates})
              </button>
              {MOTION_TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] border ${
                    categoryFilter === cat.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                      : 'border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {filteredTemplates.map((tpl) => {
                const selected = vfx.activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div
                      className="h-1.5 w-full rounded mb-2"
                      style={{
                        background: `linear-gradient(90deg, ${tpl.colors.primary}, ${tpl.colors.accent})`,
                      }}
                    />
                    <div className="text-xs font-semibold text-white">{tpl.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                      {tpl.purpose}
                    </div>
                    <div className="text-[10px] text-cyan-300/90 mt-1.5 tabular-nums">
                      {tpl.durationSec.toFixed(1)}s · {tpl.category.replace('_', ' ')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'color' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2">
              {PRESET_LIST.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setVfx((p) => ({
                      ...p,
                      enabled: true,
                      colorGrading: applyColorPreset(
                        preset.id as ColorGradePresetId,
                        p.colorGrading.intensity || 0.8,
                        p.colorGrading.skinToneProtection
                      ),
                    }))
                  }
                  className={`rounded-lg border p-2 text-left transition ${
                    vfx.colorGrading.preset === preset.id
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div
                    className="h-3 w-full rounded mb-1"
                    style={{
                      background: `linear-gradient(90deg, ${preset.swatch[0]}, ${preset.swatch[1]})`,
                    }}
                  />
                  <div className="text-[11px] font-medium text-white truncate">{preset.label}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.colorGrading.skinToneProtection}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      colorGrading: { ...p.colorGrading, skinToneProtection: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Skin Tone Protection
              </label>
              <div className="flex items-center gap-2 text-slate-400">
                <Palette className="h-3.5 w-3.5 text-cyan-400" />
                <span>Intensity</span>
              </div>
              <div className="w-40">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={vfx.colorGrading.intensity}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      colorGrading: { ...p.colorGrading, intensity: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SliderRow label="Exposure" value={vfx.colorGrading.exposure} min={-2} max={2} step={0.05} suffix=" EV" onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, exposure: val } }))} />
              <SliderRow label="Contrast" value={vfx.colorGrading.contrast} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, contrast: val } }))} />
              <SliderRow label="Saturation" value={vfx.colorGrading.saturation} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, saturation: val } }))} />
              <SliderRow label="Temperature" value={vfx.colorGrading.temperature} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, temperature: val } }))} />
              <SliderRow label="Tint" value={vfx.colorGrading.tint} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, tint: val } }))} />
              <SliderRow label="Highlights" value={vfx.colorGrading.highlights} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, highlights: val } }))} />
              <SliderRow label="Shadows" value={vfx.colorGrading.shadows} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, shadows: val } }))} />
              <SliderRow label="Whites" value={vfx.colorGrading.whites} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, whites: val } }))} />
              <SliderRow label="Blacks" value={vfx.colorGrading.blacks} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, blacks: val } }))} />
              <SliderRow label="Vibrance" value={vfx.colorGrading.vibrance} min={-100} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, vibrance: val } }))} />
              <SliderRow label="Sharpness" value={vfx.colorGrading.sharpness} min={0} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, sharpness: val } }))} />
              <SliderRow label="Vignette" value={vfx.colorGrading.vignette} min={0} max={100} step={2} onChange={(val) => setVfx((p) => ({ ...p, colorGrading: { ...p.colorGrading, vignette: val } }))} />
            </div>
          </div>
        )}

        {activeTab === 'transitions' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {VFX_TRANSITION_LIST.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() =>
                    setVfx((p) => ({
                      ...p,
                      enabled: true,
                      defaultTransition: {
                        ...createDefaultTransition(tr.id as VfxTransitionId),
                        direction: p.defaultTransition.direction,
                        intensity: p.defaultTransition.intensity,
                      },
                    }))
                  }
                  className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                    vfx.defaultTransition.id === tr.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                      : 'border-white/10 bg-white/[0.02] text-slate-300 hover:text-white'
                  }`}
                >
                  {tr.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <SliderRow
                label="Duration"
                value={vfx.defaultTransition.durationSec}
                min={0.15}
                max={1.6}
                step={0.05}
                suffix="s"
                onChange={(val) =>
                  setVfx((p) => ({
                    ...p,
                    defaultTransition: { ...p.defaultTransition, durationSec: val },
                  }))
                }
              />
              <SliderRow
                label="Intensity"
                value={vfx.defaultTransition.intensity}
                min={0.1}
                max={1}
                step={0.05}
                onChange={(val) =>
                  setVfx((p) => ({
                    ...p,
                    defaultTransition: { ...p.defaultTransition, intensity: val },
                  }))
                }
              />
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Direction
                <select
                  value={vfx.defaultTransition.direction}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      defaultTransition: {
                        ...p.defaultTransition,
                        direction: e.target.value as AutoEditVfxPlan['defaultTransition']['direction'],
                      },
                    }))
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="up">Up</option>
                  <option value="down">Down</option>
                </select>
              </label>
              <button
                type="button"
                onClick={triggerTransitionPreview}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-100"
              >
                <Wand2 className="h-3.5 w-3.5" /> Preview Transition
              </button>
            </div>
          </div>
        )}

        {activeTab === 'product' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.productAnimation.enabled}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      enabled: true,
                      productAnimation: { ...p.productAnimation, enabled: e.target.checked },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Enable Product Card &amp; Animation
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.productAnimation.backgroundRemoval}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      productAnimation: {
                        ...p.productAnimation,
                        backgroundRemoval: e.target.checked,
                      },
                    }))
                  }
                  className="accent-cyan-400"
                />
                Remove Solid Background
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 cursor-pointer text-xs text-white">
                <Upload className="h-3.5 w-3.5" /> Upload Product PNG/JPG
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setVfx((p) => ({
                        ...p,
                        enabled: true,
                        productAnimation: {
                          ...p.productAnimation,
                          enabled: true,
                          imageDataUrl: String(reader.result || ''),
                        },
                      }));
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Product Name
                <input
                  type="text"
                  value={vfx.productAnimation.productName}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      productAnimation: { ...p.productAnimation, productName: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Price Text
                <input
                  type="text"
                  value={vfx.productAnimation.priceText}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      productAnimation: { ...p.productAnimation, priceText: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Promo Label
                <input
                  type="text"
                  value={vfx.productAnimation.promoText}
                  onChange={(e) =>
                    setVfx((p) => ({
                      ...p,
                      productAnimation: { ...p.productAnimation, promoText: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-white/10 bg-[#0A101E] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SliderRow label="Cutout Tolerance" value={vfx.productAnimation.cutoutTolerance} min={0.05} max={0.5} step={0.02} onChange={(val) => setVfx((p) => ({ ...p, productAnimation: { ...p.productAnimation, cutoutTolerance: val } }))} />
              <SliderRow label="Float Height" value={vfx.productAnimation.floatAmplitude} min={0} max={0.06} step={0.005} onChange={(val) => setVfx((p) => ({ ...p, productAnimation: { ...p.productAnimation, floatAmplitude: val } }))} />
              <SliderRow label="3D Rotation" value={vfx.productAnimation.rotationYDeg} min={-35} max={35} step={1} suffix="°" onChange={(val) => setVfx((p) => ({ ...p, productAnimation: { ...p.productAnimation, rotationYDeg: val } }))} />
              <SliderRow label="Reflection" value={vfx.productAnimation.reflectionOpacity} min={0} max={0.6} step={0.02} onChange={(val) => setVfx((p) => ({ ...p, productAnimation: { ...p.productAnimation, reflectionOpacity: val } }))} />
            </div>
          </div>
        )}

        {activeTab === 'sfx' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vfx.sfxSyncEnabled}
                  onChange={(e) =>
                    setVfx((p) => ({ ...p, sfxSyncEnabled: e.target.checked }))
                  }
                  className="accent-cyan-400"
                />
                Auto-Sync Sound Effects into Export WAV
              </label>
              <button
                type="button"
                onClick={() =>
                  setVfx((p) => ({
                    ...p,
                    sfxEvents: buildSynchronizedSfxEvents({ vfx: p, cutTransitionTimesSec }),
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-100"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sync Cues to Timeline
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SFX_CATALOG.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => playProceduralSfxPreview(item.kind as VfxSfxKind, item.defaultVolume)}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] px-2.5 py-2 text-[11px] text-slate-200"
                >
                  <span className="truncate">{item.label}</span>
                  <Volume2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                </button>
              ))}
            </div>

            {vfx.sfxEvents.length > 0 && (
              <div className="divide-y divide-white/5 rounded-xl border border-white/10 overflow-hidden">
                {vfx.sfxEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white/[0.015]"
                  >
                    <div className="min-w-0 truncate text-slate-200">
                      <span className="font-mono tabular-nums text-cyan-300 mr-2">
                        {ev.timeSec.toFixed(2)}s
                      </span>
                      <span>{ev.label || ev.kind}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => playProceduralSfxPreview(ev.kind, ev.volume)}
                      className="text-cyan-300 hover:text-cyan-200 shrink-0"
                      title="Preview cue"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
