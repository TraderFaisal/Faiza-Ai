import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Check,
  Copy,
  CreditCard,
  Download,
  FolderOpen,
  LayoutGrid,
  Loader2,
  Music,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAssetRecord,
  AutoEditorProjectDetail,
  AutoEditorProjectSummary,
  AutoEditorRenderJobRecord,
} from '../../types/autoEditor.ts';
import type {
  MotionTemplateCategory,
  TypographyLayerConfig,
  TypographyStyleId,
} from '../../types/vfxEngine.ts';
import {
  MOTION_TEMPLATE_CATEGORIES,
  listMotionTemplates,
} from '../../services/vfxEngine/motionLibrary.ts';
import {
  TYPOGRAPHY_STYLE_LIST,
  createDefaultTypographyLayer,
  hasBengaliConjuncts,
} from '../../services/vfxEngine/typographyStyles.ts';
import { SFX_CATALOG, playProceduralSfxPreview } from '../../services/vfxEngine/sfxSync.ts';
import { createDefaultVfxPlan } from '../../services/vfxEngine/vfxDefaults.ts';
import { removeSolidProductBackground } from '../../services/vfxEngine/productAnimation.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { formatFileSize, formatTimecode } from './studioTypes.ts';
import { ThreeTypographyStage } from './ThreeTypographyStage.tsx';

// ── 1. My Projects ──────────────────────────────────────────────────────────
interface ProjectsViewProps {
  projects: AutoEditorProjectSummary[];
  activeProjectId: string | null;
  loading: boolean;
  onOpenProject: (id: string) => void;
  onCreateNew: () => void;
  onDuplicateProject: (summary: AutoEditorProjectSummary) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

export const StudioProjectsSection: React.FC<ProjectsViewProps> = ({
  projects,
  activeProjectId,
  loading,
  onOpenProject,
  onCreateNew,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !(p.sourceFilename || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, query, statusFilter]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">My Projects</h1>
          <p className="text-xs text-slate-400 mt-0.5">Open, duplicate, or manage your Auto Editor timelines.</p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="h-9 px-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects…"
            className="w-full h-9 rounded-md border border-white/[0.1] bg-[#080C16] pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-9 rounded-md border border-white/[0.1] bg-[#080C16] px-2.5 text-xs text-slate-200 focus:border-cyan-400/60 focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="plan_ready">Plan ready</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-md border border-white/[0.06] bg-white/[0.02]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-white/[0.08] rounded-lg p-10 text-center space-y-3 bg-[#080C16]">
          <FolderOpen className="h-8 w-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-200 font-medium">No matching projects</p>
          <p className="text-xs text-slate-400">Create a new project and upload a video to begin editing.</p>
          <button
            type="button"
            onClick={onCreateNew}
            className="h-9 px-4 rounded-md bg-cyan-400 text-slate-950 text-xs font-semibold"
          >
            Create Project
          </button>
        </div>
      ) : (
        <div className="border border-white/[0.08] rounded-lg overflow-hidden bg-[#080C16]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Project</th>
                  <th className="py-2.5 px-3 font-medium">Format</th>
                  <th className="py-2.5 px-3 font-medium">Duration</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((p) => {
                  const active = p.id === activeProjectId;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenProject(p.id)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-cyan-400/[0.07]' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-3 px-3 max-w-[260px]">
                        <div className="font-medium text-slate-100 truncate">{p.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{p.sourceFilename || 'No source video'}</div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {p.aspectRatio} · {p.targetPlatform}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {p.sourceDurationSec ? formatTimecode(p.sourceDurationSec) : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-300 capitalize whitespace-nowrap">
                        {p.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => {
                              setBusyId(p.id);
                              void onDuplicateProject(p).finally(() => setBusyId(null));
                            }}
                            className="h-8 px-2 rounded hover:bg-white/[0.08] text-slate-300 hover:text-white inline-flex items-center gap-1 text-[11px]"
                            aria-label={`Duplicate ${p.title}`}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Duplicate</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => {
                              setBusyId(p.id);
                              void onDeleteProject(p.id).finally(() => setBusyId(null));
                            }}
                            className="h-8 w-8 rounded hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center"
                            aria-label={`Delete ${p.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ── 2. Templates ────────────────────────────────────────────────────────────
interface TemplatesViewProps {
  hasActivePlan: boolean;
  onApplyTemplate: (templateId: string) => void;
}

export const StudioTemplatesSection: React.FC<TemplatesViewProps> = ({
  hasActivePlan,
  onApplyTemplate,
}) => {
  const [category, setCategory] = useState<MotionTemplateCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const templates = useMemo(() => {
    const base = listMotionTemplates(category);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.purpose.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [category, query]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">Templates</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            36 subject-aware motion templates across 12 categories with Bengali &amp; English typography.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates…"
            className="w-full h-9 rounded-md border border-white/[0.1] bg-[#080C16] pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`shrink-0 h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap border transition-colors ${
            category === 'all'
              ? 'border-cyan-400/45 bg-cyan-400/15 text-cyan-100'
              : 'border-white/[0.08] bg-[#080C16] text-slate-400 hover:text-slate-100'
          }`}
        >
          All ({listMotionTemplates('all').length})
        </button>
        {MOTION_TEMPLATE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`shrink-0 h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap border transition-colors ${
              category === c.id
                ? 'border-cyan-400/45 bg-cyan-400/15 text-cyan-100'
                : 'border-white/[0.08] bg-[#080C16] text-slate-400 hover:text-slate-100'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-lg border border-white/[0.08] bg-[#080C16] overflow-hidden flex flex-col"
          >
            <div
              className="h-24 p-3 flex flex-col justify-between relative"
              style={{
                background: `linear-gradient(135deg, ${tpl.colors.backgroundStart}, ${tpl.colors.backgroundEnd})`,
              }}
            >
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/70">
                {tpl.category.replace('_', ' ')} · {tpl.durationSec}s
              </span>
              <div className="font-display text-sm font-semibold text-white truncate">
                {tpl.editableFields.headline}
              </div>
            </div>
            <div className="p-3 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-100 truncate">{tpl.name}</div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{tpl.purpose}</p>
              </div>
              <button
                type="button"
                disabled={!hasActivePlan}
                onClick={() => onApplyTemplate(tpl.id)}
                className="w-full h-8 rounded-md bg-white/[0.06] hover:bg-cyan-400 hover:text-slate-950 disabled:opacity-40 text-xs font-medium text-slate-100 transition-colors"
              >
                {hasActivePlan ? 'Apply to Timeline' : 'Open a Project First'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── 3. Motion Graphics (Product Card & Subject-Aware Compositing) ───────────
interface MotionGraphicsViewProps {
  plan: AutoEditPlan | null;
  onChangePlan: (updater: (prev: AutoEditPlan) => AutoEditPlan, label?: string) => void;
  onGoToEditor: () => void;
}

export const StudioMotionGraphicsSection: React.FC<MotionGraphicsViewProps> = ({
  plan,
  onChangePlan,
  onGoToEditor,
}) => {
  const imgRef = useRef<HTMLInputElement>(null);
  const [cuttingOut, setCuttingOut] = useState(false);

  if (!plan) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#05070B]">
        <LayoutGrid className="h-8 w-8 text-slate-500 mb-3" />
        <h1 className="font-display text-lg font-semibold text-white">Motion Graphics</h1>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">Open a project with an edit plan to configure product callouts and subject-aware compositing.</p>
      </div>
    );
  }

  const vfx = plan.vfx || createDefaultVfxPlan({ enabled: false });
  const prod = vfx.productAnimation;

  const ensureVfx = (prev: AutoEditPlan) => (prev.vfx ? { ...prev.vfx, enabled: true } : createDefaultVfxPlan({ enabled: true }));

  const handleProductImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!rawUrl) return;
      onChangePlan((prev) => {
        const nv = ensureVfx(prev);
        return {
          ...prev,
          vfx: {
            ...nv,
            productAnimation: { ...nv.productAnimation, enabled: true, imageDataUrl: rawUrl },
          },
        };
      });
    };
    reader.readAsDataURL(file);
  };

  const runCutout = () => {
    if (!prod.imageDataUrl) return;
    setCuttingOut(true);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const cutout = removeSolidProductBackground(data.data, canvas.width, canvas.height, prod.cutoutTolerance);
        data.data.set(cutout);
        ctx.putImageData(data, 0, 0);
        const cutoutUrl = canvas.toDataURL('image/png');
        onChangePlan((prev) => {
          const nv = ensureVfx(prev);
          return {
            ...prev,
            vfx: {
              ...nv,
              productAnimation: { ...nv.productAnimation, imageDataUrl: cutoutUrl, backgroundRemoval: true },
            },
          };
        });
      } finally {
        setCuttingOut(false);
      }
    };
    img.onerror = () => setCuttingOut(false);
    img.src = prod.imageDataUrl;
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">Motion Graphics</h1>
          <p className="text-xs text-slate-400 mt-0.5">Floating product showcase cards, background cutout, and foreground masking.</p>
        </div>
        <button
          type="button"
          onClick={onGoToEditor}
          className="h-9 px-3.5 rounded-md border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-100"
        >
          Back to Timeline
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">Floating product showcase</span>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prod.enabled}
                onChange={(e) =>
                  onChangePlan((prev) => {
                    const nv = ensureVfx(prev);
                    return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, enabled: e.target.checked } } };
                  })
                }
                className="accent-cyan-400"
              />
              Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="text-slate-400">
              Product name
              <input
                value={prod.productName}
                onChange={(e) =>
                  onChangePlan((prev) => {
                    const nv = ensureVfx(prev);
                    return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, productName: e.target.value } } };
                  })
                }
                placeholder="e.g., Wireless Earbuds"
                className="mt-1 w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-slate-100"
              />
            </label>
            <label className="text-slate-400">
              Price / Offer
              <input
                value={prod.priceText}
                onChange={(e) =>
                  onChangePlan((prev) => {
                    const nv = ensureVfx(prev);
                    return { ...prev, vfx: { ...nv, productAnimation: { ...nv.productAnimation, priceText: e.target.value } } };
                  })
                }
                placeholder="৳2,490"
                className="mt-1 w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-slate-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => imgRef.current?.click()}
              className="h-9 px-3 rounded-md border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs text-slate-100 inline-flex items-center gap-1.5"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Product Image
            </button>
            <input
              ref={imgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleProductImage(f);
                e.target.value = '';
              }}
            />
            {prod.imageDataUrl && (
              <button
                type="button"
                disabled={cuttingOut}
                onClick={runCutout}
                className="h-9 px-3 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {cuttingOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Remove Solid Background
              </button>
            )}
          </div>

          {prod.imageDataUrl && (
            <div className="h-36 rounded-md border border-white/[0.08] bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06),transparent_70%)] flex items-center justify-center p-3">
              <img src={prod.imageDataUrl} alt={prod.productName} className="max-h-full max-w-full object-contain" />
            </div>
          )}
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-3">
          <div className="text-sm font-medium text-white">Subject compositing &amp; depth</div>
          <p className="text-xs text-slate-400">
            Keep large 3D headlines behind the speaker while protecting hair, face, and fine edges.
          </p>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
            <span>Enable foreground subject mask</span>
            <input
              type="checkbox"
              checked={vfx.compositing.enabled}
              onChange={(e) =>
                onChangePlan((prev) => {
                  const nv = ensureVfx(prev);
                  return { ...prev, vfx: { ...nv, compositing: { ...nv.compositing, enabled: e.target.checked } } };
                })
              }
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
            <span>Protect speaker face</span>
            <input
              type="checkbox"
              checked={vfx.compositing.protectFace}
              onChange={(e) =>
                onChangePlan((prev) => {
                  const nv = ensureVfx(prev);
                  return { ...prev, vfx: { ...nv, compositing: { ...nv.compositing, protectFace: e.target.checked } } };
                })
              }
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
            <span>Low-light edge boost</span>
            <input
              type="checkbox"
              checked={vfx.compositing.lowLightBoost}
              onChange={(e) =>
                onChangePlan((prev) => {
                  const nv = ensureVfx(prev);
                  return { ...prev, vfx: { ...nv, compositing: { ...nv.compositing, lowLightBoost: e.target.checked } } };
                })
              }
              className="accent-cyan-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

// ── 4. 3D Typography Studio ─────────────────────────────────────────────────
interface TypographyStudioProps {
  hasActivePlan: boolean;
  currentTimeSec: number;
  onAddTypographyLayer: (layer: TypographyLayerConfig) => void;
}

export const StudioTypography3DSection: React.FC<TypographyStudioProps> = ({
  hasActivePlan,
  currentTimeSec,
  onAddTypographyLayer,
}) => {
  const [draft, setDraft] = useState<TypographyLayerConfig>(() =>
    createDefaultTypographyLayer({
      text: 'STUDIO PRO',
      styleId: 'gold_metallic',
      startSec: 0,
      durationSec: 4,
      scale: 1.05,
    })
  );

  const previewTime = 1.4;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">3D Typography</h1>
          <p className="text-xs text-slate-400 mt-0.5">Preview all 14 metallic, neon, glass, and Bengali-safe 2.5D text styles.</p>
        </div>
        <button
          type="button"
          disabled={!hasActivePlan}
          onClick={() =>
            onAddTypographyLayer({
              ...draft,
              id: `typo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              startSec: Number(currentTimeSec.toFixed(2)),
            })
          }
          className="h-9 px-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          {hasActivePlan ? 'Add to Timeline' : 'Open a Project First'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 relative h-[280px] sm:h-[360px] rounded-lg border border-white/[0.1] bg-[#04060A] overflow-hidden">
          <ThreeTypographyStage
            layer={{ ...draft, startSec: 0, durationSec: 10 }}
            currentTimeSec={previewTime}
            width={640}
            height={360}
            previewQuality="balanced"
          />
          {hasBengaliConjuncts(draft.text) && (
            <div className="absolute bottom-3 left-3 right-3 text-[11px] text-amber-200 bg-[#05070B]/88 border border-amber-400/30 rounded px-2.5 py-1.5">
              Bengali conjuncts detected — auto-switched to shaped 2.5D SVG to preserve ligatures.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-4">
          <label className="block text-xs text-slate-400">
            Headline text (English or বাংলা)
            <input
              value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              className="mt-1 w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            {TYPOGRAPHY_STYLE_LIST.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setDraft({ ...draft, styleId: st.id as TypographyStyleId })}
                className={`h-8 px-2 rounded-md border text-[11px] font-medium truncate text-left transition-colors ${
                  draft.styleId === st.id
                    ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-100'
                    : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08] text-xs">
            <label className="text-slate-400">
              Depth
              <select
                value={draft.depthLayer}
                onChange={(e) =>
                  setDraft({ ...draft, depthLayer: e.target.value as 'behind_subject' | 'front_overlay' })
                }
                className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-slate-100"
              >
                <option value="behind_subject">Behind Subject</option>
                <option value="front_overlay">Front Overlay</option>
              </select>
            </label>
            <label className="text-slate-400">
              Duration (s)
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={draft.durationSec}
                onChange={(e) => setDraft({ ...draft, durationSec: Math.max(0.5, Number(e.target.value) || 3) })}
                className="mt-1 w-full h-8 rounded-md border border-white/[0.1] bg-[#05070B] px-2 font-mono tabular-nums text-slate-100"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── 5. Audio Studio ─────────────────────────────────────────────────────────
interface AudioStudioProps {
  plan: AutoEditPlan | null;
  bgmAssets: AutoEditorAssetRecord[];
  currentTimeSec: number;
  onUploadBgm: (file: File) => Promise<void>;
  onChangePlan: (updater: (prev: AutoEditPlan) => AutoEditPlan, label?: string) => void;
}

export const StudioAudioSection: React.FC<AudioStudioProps> = ({
  plan,
  bgmAssets,
  currentTimeSec,
  onUploadBgm,
  onChangePlan,
}) => {
  const bgmRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">Audio Studio</h1>
          <p className="text-xs text-slate-400 mt-0.5">Background music, voice mastering, ducking, and synchronized SFX pads.</p>
        </div>
        <button
          type="button"
          disabled={!plan || uploading}
          onClick={() => bgmRef.current?.click()}
          className="h-9 px-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          Upload BGM Track
        </button>
        <input
          ref={bgmRef}
          type="file"
          accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setUploading(true);
              void onUploadBgm(f).finally(() => setUploading(false));
            }
            e.target.value = '';
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-3">
          <div className="text-sm font-medium text-white">BGM tracks</div>
          {bgmAssets.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No BGM files uploaded to this project yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {bgmAssets.map((a) => {
                const active = plan?.audio.bgmAssetId === a.id;
                return (
                  <div key={a.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="text-slate-100 truncate">{a.originalFilename}</div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500">
                        {formatFileSize(a.sizeBytes)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!plan}
                      onClick={() =>
                        onChangePlan((prev) => ({
                          ...prev,
                          audio: { ...prev.audio, bgmAssetId: active ? null : a.id },
                        }))
                      }
                      className={`h-8 px-2.5 rounded-md text-[11px] font-medium border ${
                        active
                          ? 'border-cyan-400/45 bg-cyan-400/15 text-cyan-200'
                          : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {active ? <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Active</span> : 'Use Track'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">Procedural SFX pads</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              Playhead {formatTimecode(currentTimeSec)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SFX_CATALOG.map((s) => (
              <div key={s.kind} className="rounded-md border border-white/[0.08] bg-[#05070B] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-slate-100 truncate">{s.label}</span>
                  <button
                    type="button"
                    onClick={() => playProceduralSfxPreview(s.kind, s.defaultVolume)}
                    className="h-7 w-7 rounded hover:bg-white/[0.08] text-cyan-300 inline-flex items-center justify-center"
                    aria-label={`Preview ${s.label}`}
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!plan}
                  onClick={() =>
                    onChangePlan((prev) => {
                      const nv = prev.vfx ? { ...prev.vfx, enabled: true } : createDefaultVfxPlan({ enabled: true });
                      return {
                        ...prev,
                        vfx: {
                          ...nv,
                          sfxSyncEnabled: true,
                          sfxEvents: [
                            ...nv.sfxEvents,
                            {
                              id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              kind: s.kind,
                              trigger: 'typography_entrance',
                              timeSec: Number(currentTimeSec.toFixed(2)),
                              volume: s.defaultVolume,
                              source: 'procedural_synth',
                              label: s.label,
                            },
                          ],
                        },
                      };
                    })
                  }
                  className="h-7 rounded border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-40 text-[10px] text-slate-200"
                >
                  + Add at {currentTimeSec.toFixed(1)}s
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {plan && (plan.vfx?.sfxEvents.length || 0) > 0 && (
        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-2">
          <div className="text-sm font-medium text-white flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-cyan-300" />
            Queued SFX cues ({plan.vfx!.sfxEvents.length})
          </div>
          <div className="divide-y divide-white/[0.06]">
            {plan.vfx!.sfxEvents.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <span className="font-mono tabular-nums text-cyan-300">{ev.timeSec.toFixed(2)}s</span>
                <span className="flex-1 text-slate-200 truncate">{ev.label || ev.kind}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangePlan((prev) => {
                      if (!prev.vfx) return prev;
                      return {
                        ...prev,
                        vfx: {
                          ...prev.vfx,
                          sfxEvents: prev.vfx.sfxEvents.filter((x) => x.id !== ev.id),
                        },
                      };
                    })
                  }
                  className="h-7 w-7 rounded hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center"
                  aria-label={`Remove ${ev.kind} cue`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── 6. Export History ───────────────────────────────────────────────────────
interface ExportHistoryProps {
  project: AutoEditorProjectDetail | null;
  onCancelJob: (jobId: string) => Promise<void>;
  onRetryJob: (jobId: string) => Promise<void>;
  onOpenRenderModal: () => void;
}

export const StudioExportHistorySection: React.FC<ExportHistoryProps> = ({
  project,
  onCancelJob,
  onRetryJob,
  onOpenRenderModal,
}) => {
  const jobs: AutoEditorRenderJobRecord[] = project?.jobs || [];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">Export History</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {project ? `Render & analysis jobs for "${project.title}".` : 'Select a project to view render history.'}
          </p>
        </div>
        {project?.plans.length ? (
          <button
            type="button"
            onClick={onOpenRenderModal}
            className="h-9 px-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold"
          >
            New Export
          </button>
        ) : null}
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-10 text-center space-y-2">
          <p className="text-sm text-slate-200 font-medium">No render jobs yet</p>
          <p className="text-xs text-slate-400">Run an analysis or start an export to track progress and quality checks here.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((job) => (
            <div key={job.id} className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white capitalize">
                    {job.jobType.replace('_', ' ')} · {job.stageLabel}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                    {job.status} · {job.progressPct}% · {new Date(job.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(job.status === 'queued' || job.status === 'running') && (
                    <button
                      type="button"
                      onClick={() => void onCancelJob(job.id)}
                      className="h-8 px-2.5 rounded-md border border-rose-500/35 bg-rose-500/10 text-rose-200 text-xs inline-flex items-center gap-1"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                  {(job.status === 'failed' || job.status === 'cancelled') && (
                    <button
                      type="button"
                      onClick={() => void onRetryJob(job.id)}
                      className="h-8 px-2.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-amber-200 text-xs inline-flex items-center gap-1"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Retry
                    </button>
                  )}
                  {job.status === 'completed' && job.downloadUrl && (
                    <a
                      href={resolveAutoEditorUrl(job.downloadUrl)}
                      download
                      className="h-8 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  )}
                </div>
              </div>
              {job.errorMessage && (
                <div className="text-[11px] text-rose-200 flex items-start gap-1.5 border-t border-white/[0.06] pt-2">
                  <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{job.errorMessage}</span>
                </div>
              )}
              {job.qualityReport && (
                <div className="text-[11px] font-mono tabular-nums text-slate-300 border-t border-white/[0.06] pt-2">
                  QC {job.qualityReport.passed ? 'passed' : 'failed'} · {job.qualityReport.width}×{job.qualityReport.height} ·{' '}
                  {job.qualityReport.durationSec.toFixed(2)}s · {formatFileSize(job.qualityReport.fileSizeBytes)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── 7. Plans & Credits ──────────────────────────────────────────────────────
interface PlansCreditsProps {
  onOpenUpgrade: () => void;
}

export const StudioPlansCreditsSection: React.FC<PlansCreditsProps> = ({ onOpenUpgrade }) => {
  const { entitlement, publicPlans, setActivePage } = useFaiza();
  const activePlanName = entitlement?.effectivePlanName || entitlement?.effectivePlanCode || 'Free';
  const dailyUsed = entitlement?.dailyMessagesUsed ?? 0;
  const dailyLimit = entitlement?.limits?.dailyMessages ?? 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#05070B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">Plans &amp; Credits</h1>
          <p className="text-xs text-slate-400 mt-0.5">Live account tier, studio limits, and available upgrades.</p>
        </div>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="h-9 px-3.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <CreditCard className="h-3.5 w-3.5" /> Upgrade Plan
        </button>
      </div>

      <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <div className="text-slate-400">Active plan</div>
          <div className="text-lg font-display font-semibold text-white mt-0.5">{activePlanName}</div>
        </div>
        <div>
          <div className="text-slate-400">Daily quota used</div>
          <div className="text-lg font-mono tabular-nums font-semibold text-white mt-0.5">
            {dailyUsed} / {dailyLimit > 0 ? dailyLimit : '∞'}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Billing center</div>
          <button
            type="button"
            onClick={() => setActivePage('billing')}
            className="mt-1 text-cyan-300 hover:text-cyan-200 font-medium"
          >
            Open Billing &amp; Invoices →
          </button>
        </div>
      </div>

      {publicPlans.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {publicPlans.map((plan) => (
            <div key={plan.code} className="rounded-lg border border-white/[0.08] bg-[#080C16] p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="text-sm font-display font-semibold text-white">{plan.name}</div>
                <div className="text-xl font-mono tabular-nums font-semibold text-cyan-200 mt-1">
                  {plan.currency === 'BDT' ? '৳' : `${plan.currency} `}{Math.round(plan.priceCents / 100)}
                  {plan.badge && <span className="text-xs text-slate-400 font-sans ml-1.5">{plan.badge}</span>}
                </div>
                {plan.description && <p className="text-xs text-slate-400 mt-1.5">{plan.description}</p>}
              </div>
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="w-full h-9 rounded-md border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-white"
              >
                {entitlement?.effectivePlanCode === plan.code ? 'Current Plan' : 'Select Plan'}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-white/[0.08] bg-[#080C16] p-6 text-xs text-slate-400 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Box className="h-4 w-4 text-slate-500" />
            <span>Open the upgrade dialog to compare passes and monthly creator plans.</span>
          </div>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="h-8 px-3 rounded-md border border-white/[0.12] text-slate-100 hover:bg-white/[0.06] whitespace-nowrap"
          >
            View Plans
          </button>
        </div>
      )}
    </div>
  );
};
