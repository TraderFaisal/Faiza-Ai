import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Loader2,
  Search,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  MotionAtmosphereConfig,
  MotionCameraConfig,
  MotionEasingName,
  MotionV2Preset,
  MotionV2PresetCategory,
} from '../../types/creativeCatalog.ts';
import type { MotionAspectRatio } from '../../types/motionStudio.ts';
import {
  MOTION_V2_CATEGORIES,
  MOTION_V2_PRESETS,
} from '../../services/motionStudio/motionV2Presets.ts';
import { generateAiMotionPreset } from '../../services/motionStudio/motionClient.ts';

interface MotionV2PresetsPanelProps {
  activePresetId?: string | null;
  aspectRatio: MotionAspectRatio;
  atmosphere?: MotionAtmosphereConfig;
  camera?: MotionCameraConfig;
  easing?: MotionEasingName;
  onApplyPreset: (preset: MotionV2Preset) => void;
  onUpdateAtmosphere: (patch: Partial<MotionAtmosphereConfig>) => void;
  onUpdateCamera: (patch: Partial<MotionCameraConfig>) => void;
  onUpdateEasing: (easing: MotionEasingName) => void;
}

const PAGE_SIZE = 12;

export const MotionV2PresetsPanel: React.FC<MotionV2PresetsPanelProps> = ({
  activePresetId,
  aspectRatio,
  atmosphere,
  camera,
  easing = 'easeInOut',
  onApplyPreset,
  onUpdateAtmosphere,
  onUpdateCamera,
  onUpdateEasing,
}) => {
  const [subView, setSubView] = useState<'presets' | 'engine'>('presets');
  const [category, setCategory] = useState<'all' | MotionV2PresetCategory>('all');
  const [tier, setTier] = useState<'all' | 'free' | 'premium'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOTION_V2_PRESETS.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (tier !== 'all' && p.tier !== tier) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [category, tier, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = aiPrompt.trim();
    if (!text || aiBusy) return;
    setAiBusy(true);
    setAiMessage(null);
    try {
      const res = await generateAiMotionPreset({ prompt: text, aspectRatio });
      onApplyPreset(res.preset);
      setAiMessage(res.summary);
      setAiPrompt('');
    } catch (err) {
      setAiMessage(err instanceof Error ? err.message : 'Could not generate motion preset.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-3 pb-4 text-xs text-slate-200">
      {/* Sub-view switch */}
      <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
        <button
          type="button"
          onClick={() => setSubView('presets')}
          className={`flex-1 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition ${
            subView === 'presets'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          100 V2 Presets
        </button>
        <button
          type="button"
          onClick={() => setSubView('engine')}
          className={`flex-1 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition ${
            subView === 'engine'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Motion Engine
        </button>
      </div>

      {/* AI Motion Generator */}
      <form
        onSubmit={handleAiGenerate}
        className="rounded-xl border border-violet-500/25 bg-gradient-to-br from-violet-950/40 via-slate-900/60 to-cyan-950/30 p-3 space-y-2"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-violet-200">
            <Wand2 className="h-3.5 w-3.5 text-violet-400" />
            AI Motion Generator
          </span>
          <span className="text-[10px] text-slate-400">Text → Motion</span>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. Neon tech logo reveal with sparks…"
            className="flex-1 min-w-0 rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 text-[11px] text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
          />
          <button
            type="submit"
            disabled={aiBusy || !aiPrompt.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-500 to-cyan-500 px-3 py-2 text-[11px] font-bold text-slate-950 disabled:opacity-50"
          >
            {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Go
          </button>
        </div>
        {aiMessage && (
          <p className="text-[10px] leading-relaxed text-emerald-300/90">{aiMessage}</p>
        )}
      </form>

      {subView === 'presets' ? (
        <>
          {/* Search + tier */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search 100 motion presets…"
                className="w-full rounded-lg border border-white/10 bg-black/35 py-1.5 pl-8 pr-2 text-[11px] text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
              />
            </div>
            <select
              value={tier}
              onChange={(e) => {
                setTier(e.target.value as 'all' | 'free' | 'premium');
                setPage(1);
              }}
              aria-label="Filter preset tier"
              className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200 outline-none"
            >
              <option value="all">All</option>
              <option value="free">Free</option>
              <option value="premium">Pro</option>
            </select>
          </div>

          {/* 10 Category pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setPage(1);
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                category === 'all'
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              All ({MOTION_V2_PRESETS.length})
            </button>
            {MOTION_V2_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                  category === cat.id
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Paginated grid */}
          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-[11px] text-slate-500">
              No motion presets match your search.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {visible.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className={`group overflow-hidden rounded-xl border text-left transition ${
                      isActive
                        ? 'border-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-400/40'
                        : 'border-white/10 bg-white/[0.025] hover:border-cyan-400/40 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div
                      className="relative flex h-16 items-center justify-center overflow-hidden px-2"
                      style={{
                        background: `linear-gradient(135deg, ${preset.palette.bgPrimary} 0%, ${preset.palette.bgSecondary} 100%)`,
                      }}
                    >
                      <span
                        className="absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{
                          backgroundColor: `${preset.palette.accent}28`,
                          color: preset.palette.accent,
                        }}
                      >
                        {preset.durationSec}s
                      </span>
                      {preset.tier === 'premium' && (
                        <Crown className="absolute left-1.5 top-1.5 h-3 w-3 text-amber-400" />
                      )}
                      <span
                        className="truncate text-center text-[11px] font-extrabold tracking-tight"
                        style={{ color: preset.palette.textPrimary }}
                      >
                        {preset.typography.badge}
                      </span>
                      <span
                        className="absolute bottom-0 left-0 right-0 h-0.5 opacity-80"
                        style={{ backgroundColor: preset.palette.accent }}
                      />
                    </div>
                    <div className="p-2">
                      <div className="truncate text-[11px] font-semibold text-white">
                        {preset.name}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[9px] text-slate-400">
                        <span className="truncate">{preset.camera.type.replace(/_/g, ' ')}</span>
                        <span>{preset.aspectRatio}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-slate-500">
              {filtered.length} presets • Page {safePage}/{totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 disabled:opacity-40"
                aria-label="Previous presets page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 disabled:opacity-40"
                aria-label="Next presets page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-200">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            Live V2 Atmosphere & Camera
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">Particles</span>
              <select
                value={atmosphere?.particles ?? 'none'}
                onChange={(e) =>
                  onUpdateAtmosphere({
                    particles: e.target.value as MotionAtmosphereConfig['particles'],
                    particleDensity: e.target.value === 'none' ? 0 : Math.max(35, atmosphere?.particleDensity ?? 45),
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
              >
                <option value="none">Off</option>
                <option value="dust">Cinema Dust</option>
                <option value="sparks">Golden Sparks</option>
                <option value="bokeh">Bokeh Glow</option>
                <option value="embers">Embers</option>
                <option value="snow">Snow</option>
                <option value="matrix">Cyber Rain</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] text-slate-400">Shapes</span>
              <select
                value={atmosphere?.shapes ?? 'none'}
                onChange={(e) =>
                  onUpdateAtmosphere({ shapes: e.target.value as MotionAtmosphereConfig['shapes'] })
                }
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
              >
                <option value="none">Off</option>
                <option value="rings">Orbit Rings</option>
                <option value="brackets">Viewfinder</option>
                <option value="stripes">Speed Stripes</option>
                <option value="globe_arcs">Globe Arcs</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[10px] text-slate-400">Animated Background</span>
            <select
              value={atmosphere?.bgStyle ?? 'dark_mesh'}
              onChange={(e) =>
                onUpdateAtmosphere({ bgStyle: e.target.value as MotionAtmosphereConfig['bgStyle'] })
              }
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
            >
              <option value="dark_mesh">Dark Studio Mesh</option>
              <option value="aurora_wave">Aurora Wave</option>
              <option value="crimson_pulse">Crimson News Pulse</option>
              <option value="gold_luxury">Gold Luxury Glow</option>
              <option value="neon_grid">Neon Cyber Grid</option>
              <option value="cyber_scanlines">Scanlines</option>
              <option value="news_studio_bars">Broadcast Bars</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(atmosphere?.lightStreaks)}
                onChange={(e) => onUpdateAtmosphere({ lightStreaks: e.target.checked })}
                className="accent-emerald-400"
              />
              <span className="text-[10px] font-medium">Light Streaks</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(atmosphere?.smokeDust)}
                onChange={(e) => onUpdateAtmosphere({ smokeDust: e.target.checked })}
                className="accent-emerald-400"
              />
              <span className="text-[10px] font-medium">Smoke Haze</span>
            </label>
          </div>

          <label className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-2 cursor-pointer">
            <span className="text-[10px] font-semibold text-emerald-200">Audio-Reactive Beat Pulse</span>
            <input
              type="checkbox"
              checked={Boolean(atmosphere?.audioReactive)}
              onChange={(e) => onUpdateAtmosphere({ audioReactive: e.target.checked })}
              className="accent-emerald-400"
            />
          </label>

          {atmosphere?.audioReactive && (
            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Beat Sync BPM</span>
                <span className="text-emerald-300">{atmosphere?.beatBpm ?? 118} BPM</span>
              </div>
              <input
                type="range"
                min={60}
                max={160}
                value={atmosphere?.beatBpm ?? 118}
                onChange={(e) => onUpdateAtmosphere({ beatBpm: Number(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </label>
          )}

          <div className="border-t border-white/10 pt-2.5 space-y-2">
            <label className="block space-y-1">
              <span className="text-[10px] text-slate-400">Easing Curve</span>
              <select
                value={easing}
                onChange={(e) => onUpdateEasing(e.target.value as MotionEasingName)}
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
              >
                <option value="easeInOut">Ease In-Out</option>
                <option value="easeOutCubic">Ease Out Cubic</option>
                <option value="easeInOutQuart">Ease In-Out Quart</option>
                <option value="spring">Spring Physics</option>
                <option value="bounce">Bounce</option>
                <option value="cinematicSlow">Cinematic Slow</option>
                <option value="snapFast">Snap Fast</option>
                <option value="linear">Linear</option>
              </select>
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Camera Zoom End</span>
                <span>{(camera?.zoomTo ?? 1).toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={1.35}
                step={0.02}
                value={camera?.zoomTo ?? 1}
                onChange={(e) => onUpdateCamera({ zoomTo: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Camera Shake</span>
                <span>{camera?.shakeIntensity ?? 0}</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={camera?.shakeIntensity ?? 0}
                onChange={(e) => onUpdateCamera({ shakeIntensity: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>
      )}

      <p className="pt-1 text-center text-[10px] text-slate-500">
        FAIZA Motion Studio V2.0 • Developed by Faisal Ahmed
      </p>
    </div>
  );
};
