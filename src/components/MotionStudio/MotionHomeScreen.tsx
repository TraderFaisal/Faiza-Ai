import React from 'react';
import {
  Clapperboard,
  Copy,
  Download,
  Film,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type { MotionProject } from '../../types/motionStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

export type MotionInspectorTab = 'captions' | 'templates' | 'graphics' | 'effects';

interface MotionHomeScreenProps {
  recentProjects: MotionProject[];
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
  icon: React.ReactNode;
  tab: MotionInspectorTab | 'export';
}> = [
  {
    id: 'auto-caption',
    title: 'AI Auto Caption',
    desc: 'Multilingual speech-to-text for Bangla, English, Hindi, Urdu & Arabic with speaker labels.',
    accent: 'from-emerald-400/20 to-cyan-400/10 border-emerald-400/25 hover:border-emerald-400/50',
    icon: <Subtitles className="w-5 h-5 text-emerald-300" />,
    tab: 'captions',
  },
  {
    id: 'motion-captions',
    title: 'Motion Caption Studio',
    desc: '18 kinetic, karaoke, elastic, glow, neon, 3D & viral punch animations synced per word.',
    accent: 'from-cyan-400/20 to-blue-400/10 border-cyan-400/25 hover:border-cyan-400/50',
    icon: <Sparkles className="w-5 h-5 text-cyan-300" />,
    tab: 'templates',
  },
  {
    id: 'templates',
    title: 'Caption Templates Library',
    desc: '16 customizable styles across Viral Reels, TikTok, Shorts, Podcast, Bangla Creator & Luxury.',
    accent: 'from-violet-400/20 to-fuchsia-400/10 border-violet-400/25 hover:border-violet-400/50',
    icon: <LayoutGrid className="w-5 h-5 text-violet-300" />,
    tab: 'templates',
  },
  {
    id: 'graphics',
    title: 'Motion Graphics Studio',
    desc: '14 animated overlays: lower thirds, name tags, subscribe CTAs, arrows, callouts & intros.',
    accent: 'from-emerald-400/15 to-violet-400/15 border-white/15 hover:border-emerald-400/45',
    icon: <Layers className="w-5 h-5 text-emerald-200" />,
    tab: 'graphics',
  },
  {
    id: 'effects',
    title: 'Video Effects Studio',
    desc: '8 color grades, blur fill, smart crop, silence removal, scene cuts, BGM mixer & local SFX.',
    accent: 'from-cyan-400/15 to-violet-400/15 border-white/15 hover:border-cyan-400/45',
    icon: <Wand2 className="w-5 h-5 text-cyan-200" />,
    tab: 'effects',
  },
  {
    id: 'export',
    title: 'Export Center',
    desc: 'Render real 720p, 1080p, or 4K video in H.264 MP4 (FFmpeg) or WebM at 24/30/60 FPS.',
    accent: 'from-amber-400/15 to-emerald-400/10 border-white/15 hover:border-amber-300/45',
    icon: <Download className="w-5 h-5 text-amber-200" />,
    tab: 'export',
  },
];

export const MotionHomeScreen: React.FC<MotionHomeScreenProps> = ({
  recentProjects,
  onImportVideo,
  onStartBlank,
  onOpenProject,
  onOpenExportCenter,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [brokenThumbs, setBrokenThumbs] = React.useState<Record<string, boolean>>({});

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain bg-[#05070B] text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-[calc(2.5rem+env(safe-area-inset-bottom))] space-y-7 sm:space-y-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0B141D] via-[#090D14] to-[#110D1D] p-5 sm:p-8 shadow-2xl">
          <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-12 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-2.5 text-emerald-300 text-xs font-semibold tracking-[0.16em] uppercase">
                <Clapperboard className="w-4 h-4 shrink-0" />
                FAIZA Motion Studio
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight text-balance">
                AI Video Editing, Kinetic Captions &amp; Motion Graphics
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Import any video, generate word-synced multilingual captions using Voice Studio AI, layer motion graphics and color grades, edit on a multi-track timeline, and export real MP4 or WebM video.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <button
                type="button"
                onClick={onImportVideo}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#00F5A0] to-[#00D9FF] px-6 py-3.5 min-h-[44px] whitespace-nowrap text-sm font-bold text-[#05070B] shadow-lg shadow-emerald-500/20 hover:brightness-110 transition cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                Import Video
              </button>
              <button
                type="button"
                onClick={() => onStartBlank('captions')}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-white/15 bg-white/[0.04] px-6 py-3 min-h-[44px] whitespace-nowrap text-sm font-semibold text-white hover:bg-white/[0.08] transition cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                New Blank Canvas
              </button>
            </div>
          </div>
        </section>

        {/* Studio Modules Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Creative Modules</h2>
            <span className="text-xs text-slate-400">Select any module to launch the editor</span>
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
                className={`group text-left rounded-2xl border bg-gradient-to-br p-4 sm:p-5 min-h-[108px] transition duration-200 hover:-translate-y-0.5 cursor-pointer ${card.accent}`}
              >
                <div className="flex items-center gap-3 mb-2.5">
                  <div className="w-10 h-10 rounded-xl bg-black/35 border border-white/10 flex items-center justify-center">
                    {card.icon}
                  </div>
                  <h3 className="font-display text-base font-semibold text-white group-hover:text-emerald-200 transition">
                    {card.title}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-slate-300/90">{card.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Projects */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent Projects</h2>
            <span className="font-mono tabular-nums text-xs text-slate-400">
              {recentProjects.length} saved locally
            </span>
          </div>

          {recentProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#090D14]/70 p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 mx-auto flex items-center justify-center">
                <Film className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-sm text-slate-300 font-medium">No saved motion projects yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Import a video or open a blank canvas. Note: browsers store project edits locally; re-attach the source video file when reopening a project later.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="group rounded-2xl border border-white/10 bg-[#090D14] overflow-hidden hover:border-emerald-400/35 transition flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj, 'captions')}
                    className="relative h-36 w-full bg-gradient-to-br from-[#0F1722] to-[#080B10] flex items-center justify-center overflow-hidden cursor-pointer"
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
                      <Film className="w-8 h-8 text-emerald-300/60" />
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 to-transparent" />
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
                        className="text-left font-display text-sm font-semibold text-white hover:text-emerald-300 transition line-clamp-1 cursor-pointer"
                      >
                        {proj.title}
                      </button>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                        {proj.captions.length} captions · {proj.graphics.length} graphics
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj, 'captions')}
                        className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 min-h-[36px] flex items-center cursor-pointer"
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
