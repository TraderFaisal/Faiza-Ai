import React from 'react';
import {
  Copy,
  Download,
  Film,
  Layers,
  LayoutGrid,
  Lock,
  Plus,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type { MotionProject } from '../../types/motionStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';
import { MotionProEmblemSvg } from '../Icons/PremiumIcons.tsx';
import { GoldCrownSvg } from '../Billing/GoldTierBadge.tsx';

export type MotionInspectorTab = 'captions' | 'templates' | 'graphics' | 'effects';

interface MotionHomeScreenProps {
  recentProjects: MotionProject[];
  currentPlanCode?: string;
  unlockedPresetLimit?: number;
  totalPresets?: number;
  canHdExport?: boolean;
  can4kExport?: boolean;
  canUseAiMotion?: boolean;
  isAdmin?: boolean;
  onRequestUpgrade?: (featureTitle: string, reason: string, recommendedCode?: string) => void;
  onImportVideo: () => void;
  onStartBlank: (initialTab?: MotionInspectorTab) => void;
  onOpenProject: (project: MotionProject, initialTab?: MotionInspectorTab) => void;
  onOpenExportCenter: () => void;
  onDuplicateProject: (project: MotionProject) => void;
  onDeleteProject: (projectId: string) => void;
}

const WORKFLOW_CARDS: Array<{
  id: string;
  title: string;
  desc: string;
  accent: string;
  iconBg: string;
  icon: React.ReactNode;
  tab: MotionInspectorTab | 'export';
}> = [
  {
    id: 'auto-caption',
    title: 'AI Auto Caption',
    desc: 'Multilingual speech-to-text for Bangla, English, Hindi, Urdu & Arabic with speaker labels.',
    accent: 'border-white/10 hover:border-yellow-300/45 bg-[#0A0F1A]/95',
    iconBg: 'border-emerald-400/30 bg-emerald-400/10',
    icon: <Subtitles className="w-5 h-5 text-emerald-300" />,
    tab: 'captions',
  },
  {
    id: 'motion-captions',
    title: 'Motion Caption Studio',
    desc: '18 kinetic, karaoke, elastic, glow, neon, 3D & viral punch animations synced per word.',
    accent: 'border-white/10 hover:border-yellow-300/45 bg-[#0A0F1A]/95',
    iconBg: 'border-cyan-400/30 bg-cyan-400/10',
    icon: <Sparkles className="w-5 h-5 text-cyan-300" />,
    tab: 'templates',
  },
  {
    id: 'templates',
    title: '100 V2 Presets Library',
    desc: 'Cinematic intros, news motion graphics, luxury reels, lower thirds & viral typography.',
    accent: 'border-yellow-300/25 hover:border-yellow-300/60 bg-gradient-to-br from-[#14100A] via-[#0B0F1A] to-[#0B0F1A]',
    iconBg: 'border-yellow-300/40 bg-amber-400/15',
    icon: <LayoutGrid className="w-5 h-5 text-yellow-200" />,
    tab: 'templates',
  },
  {
    id: 'graphics',
    title: 'Motion Graphics Studio',
    desc: '14 animated overlays: lower thirds, name tags, subscribe CTAs, arrows, callouts & intros.',
    accent: 'border-white/10 hover:border-yellow-300/45 bg-[#0A0F1A]/95',
    iconBg: 'border-amber-300/30 bg-amber-400/10',
    icon: <Layers className="w-5 h-5 text-amber-200" />,
    tab: 'graphics',
  },
  {
    id: 'effects',
    title: 'Video Effects Studio',
    desc: '8 color grades, blur fill, smart crop, silence removal, scene cuts, BGM mixer & local SFX.',
    accent: 'border-white/10 hover:border-yellow-300/45 bg-[#0A0F1A]/95',
    iconBg: 'border-violet-400/30 bg-violet-400/10',
    icon: <Wand2 className="w-5 h-5 text-violet-300" />,
    tab: 'effects',
  },
  {
    id: 'export',
    title: 'Export Center',
    desc: 'Render real 720p, 1080p, 1440p, or 4K video in H.264 MP4 (FFmpeg), WebM, GIF or PNG.',
    accent: 'border-white/10 hover:border-yellow-300/45 bg-[#0A0F1A]/95',
    iconBg: 'border-yellow-300/30 bg-amber-400/10',
    icon: <Download className="w-5 h-5 text-yellow-200" />,
    tab: 'export',
  },
];

export const MotionHomeScreen: React.FC<MotionHomeScreenProps> = ({
  recentProjects,
  currentPlanCode = 'FREE',
  unlockedPresetLimit = 10,
  totalPresets = 100,
  canHdExport = false,
  can4kExport = false,
  canUseAiMotion = false,
  isAdmin = false,
  onRequestUpgrade,
  onImportVideo,
  onStartBlank,
  onOpenProject,
  onOpenExportCenter,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [brokenThumbs, setBrokenThumbs] = React.useState<Record<string, boolean>>({});
  const effectivePresets = isAdmin ? totalPresets : Math.min(totalPresets, unlockedPresetLimit);
  const maxExportLabel = can4kExport || isAdmin ? '4K · 60 FPS' : canHdExport ? '1080p HD · 60 FPS' : '720p · 30 FPS';
  const showUpgradeCta = !isAdmin && (effectivePresets < totalPresets || !can4kExport || !canUseAiMotion);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain bg-[#05070D] text-[#F4F7FD]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-[calc(2.5rem+env(safe-area-inset-bottom))] space-y-7 sm:space-y-8">
        {/* Luxury Obsidian-Gold Studio Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-yellow-300/25 bg-gradient-to-br from-[#141008] via-[#0B0F1A] to-[#080B14] p-5 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,240,180,0.16)]">
          <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-amber-400/12 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-12 h-64 w-64 rounded-full bg-emerald-400/8 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold tracking-[0.16em] uppercase text-yellow-200">
                <MotionProEmblemSvg className="w-5 h-5 shrink-0" />
                <span>FAIZA Motion Studio V2</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/35 bg-amber-400/12 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-yellow-100">
                  <GoldCrownSvg className="w-3 h-3" />
                  {isAdmin ? 'ADMIN FULL' : currentPlanCode}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight text-balance">
                Cinema-Grade Editing, Kinetic Captions &amp; Motion Graphics
              </h1>
              <p className="text-sm sm:text-base text-[#A8B3C7] leading-relaxed">
                Import video, generate word-synced multilingual captions, layer 100 V2 motion presets and color grades on a precision multi-track timeline, and export real MP4 or WebM.
              </p>

              {/* Plan-wise Access Quota Strip */}
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/25 bg-black/45 px-3 py-1.5 text-yellow-100">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                  <span>
                    {effectivePresets}/{totalPresets} V2 Presets
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-3 py-1.5 text-slate-200">
                  <Download className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>Max {maxExportLabel}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 ${
                    canUseAiMotion || isAdmin
                      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-amber-300/25 bg-amber-400/8 text-amber-200'
                  }`}
                >
                  {canUseAiMotion || isAdmin ? (
                    <Wand2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{canUseAiMotion || isAdmin ? 'AI Motion Ready' : 'AI Motion Pro'}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onImportVideo}
                className="faiza-plan-gold-ribbon inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 min-h-[44px] whitespace-nowrap text-sm font-bold shadow-[0_10px_28px_rgba(245,190,22,0.22)] hover:brightness-105 transition cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Import Video</span>
              </button>
              <button
                type="button"
                onClick={() => onStartBlank('captions')}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-6 py-3 min-h-[44px] whitespace-nowrap text-sm font-semibold text-white hover:border-yellow-300/40 hover:bg-white/[0.07] transition cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>New Blank Canvas</span>
              </button>
              {showUpgradeCta && onRequestUpgrade && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestUpgrade(
                      'Unlock Full Motion Studio V2',
                      'Upgrade to unlock all 100 cinematic V2 presets, 1080p/4K 60 FPS exports, and AI Text-to-Motion generation.',
                      'PLAN_30D'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-yellow-300/35 bg-amber-400/10 px-4 py-2 min-h-[38px] whitespace-nowrap text-xs font-semibold text-yellow-200 hover:bg-amber-400/20 transition cursor-pointer"
                >
                  <GoldCrownSvg className="w-3.5 h-3.5" />
                  <span>Upgrade Limits</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Studio Modules Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Creative Modules</h2>
            <span className="text-xs text-[#8E9BB2]">Select any module to launch the editor</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {WORKFLOW_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  if (card.tab === 'export') {
                    onOpenExportCenter();
                  } else if (recentProjects.length > 0) {
                    onOpenProject(recentProjects[0], card.tab);
                  } else {
                    onStartBlank(card.tab);
                  }
                }}
                className={`group text-left rounded-2xl border p-4 sm:p-5 min-h-[112px] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(0,0,0,0.45)] cursor-pointer ${card.accent}`}
              >
                <div className="flex items-center gap-3 mb-2.5">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${card.iconBg}`}>
                    {card.icon}
                  </div>
                  <h3 className="font-display text-base font-semibold text-white group-hover:text-yellow-100 transition truncate">
                    {card.title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-[#A1AEC4]">{card.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Projects */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent Projects</h2>
            <span className="font-mono tabular-nums text-xs text-[#8E9BB2]">
              {recentProjects.length} saved locally
            </span>
          </div>

          {recentProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0A0F1A]/75 p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-yellow-300/25 mx-auto flex items-center justify-center">
                <Film className="w-5 h-5 text-yellow-200/80" />
              </div>
              <p className="text-sm text-slate-200 font-medium">No saved motion projects yet</p>
              <p className="text-xs text-[#7F8CA4] max-w-md mx-auto">
                Import a video or open a blank canvas. Project edits save locally in your browser; re-attach the source video when reopening later.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="group rounded-2xl border border-white/10 bg-[#0A0F1A] overflow-hidden hover:border-yellow-300/40 transition flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj, 'captions')}
                    className="relative h-36 w-full bg-gradient-to-br from-[#121826] to-[#080B12] flex items-center justify-center overflow-hidden cursor-pointer"
                  >
                    {proj.thumbnailDataUrl && !brokenThumbs[proj.id] ? (
                      <img
                        src={proj.thumbnailDataUrl}
                        alt={proj.title}
                        onError={() =>
                          setBrokenThumbs((prev) => ({ ...prev, [proj.id]: true }))
                        }
                        className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <Film className="w-8 h-8 text-yellow-200/50" />
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/85 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-200">
                      <span>{proj.aspectRatio}</span>
                      <span>{formatClock(proj.durationSec)}</span>
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj, 'captions')}
                        className="text-left font-display text-sm font-semibold text-white hover:text-yellow-200 transition line-clamp-1 cursor-pointer"
                      >
                        {proj.title}
                      </button>
                      <p className="text-[11px] text-[#8E9BB2] mt-1 font-mono tabular-nums">
                        {proj.captions.length} captions · {proj.graphics.length} graphics
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj, 'captions')}
                        className="text-xs font-semibold text-yellow-200 hover:text-yellow-100 min-h-[36px] flex items-center cursor-pointer"
                      >
                        Open Editor
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj)}
                          title="Duplicate project"
                          aria-label="Duplicate project"
                          className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(proj.id)}
                          title="Delete project"
                          aria-label="Delete project"
                          className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="pt-2 pb-4 text-center text-xs text-slate-500">
          Developed by Faisal Ahmed.
        </footer>
      </div>
    </div>
  );
};
