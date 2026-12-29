import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Heart,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BUILT_IN_REFERENCES,
  DESIGN_STYLE_FAMILIES,
  getStyleFamilyMeta,
} from '../../services/visualDesign/referenceLibrary.ts';
import {
  analyzeDesignReferenceApi,
  deleteCustomReference,
  listCustomReferences,
  saveCustomReference,
  toggleReferenceFavorite,
} from '../../services/visualDesign/visualDesignClient.ts';
import type {
  DesignReferenceItem,
  DesignStyleFamilyId,
  DesignStyleProfile,
} from '../../types/visualDesign.ts';

interface ReferenceLibraryPanelProps {
  selectedIds: string[];
  onToggleSelect: (refItem: DesignReferenceItem) => void;
  onApplyReference: (refs: DesignReferenceItem[]) => void;
  onOpenPlanner: (refs: DesignReferenceItem[]) => void;
  initialFilter?: FilterMode;
  compact?: boolean;
}

type FilterMode =
  | 'all'
  | 'mine'
  | 'favorites'
  | DesignStyleFamilyId;

const LOCAL_FAV_KEY = 'faiza_builtin_ref_favs_v1';

function readBuiltInFavs(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_FAV_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeBuiltInFavs(ids: string[]): void {
  try {
    localStorage.setItem(LOCAL_FAV_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export const ReferenceLibraryPanel: React.FC<ReferenceLibraryPanelProps> = ({
  selectedIds,
  onToggleSelect,
  onApplyReference,
  onOpenPlanner,
  initialFilter = 'all',
  compact = false,
}) => {
  const [filter, setFilter] = useState<FilterMode>(initialFilter);
  const [query, setQuery] = useState('');
  const [customRefs, setCustomRefs] = useState<DesignReferenceItem[]>([]);
  const [builtInFavs, setBuiltInFavs] = useState<string[]>(() => readBuiltInFavs());
  const [inspectRef, setInspectRef] = useState<DesignReferenceItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusErr, setStatusErr] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void listCustomReferences().then(({ items }) => {
      if (active) setCustomRefs(items);
    });
    return () => {
      active = false;
    };
  }, []);

  const allRefs = useMemo<DesignReferenceItem[]>(() => {
    const builtIns = BUILT_IN_REFERENCES.map((r) => ({
      ...r,
      isFavorite: builtInFavs.includes(r.id),
    }));
    return [...customRefs, ...builtIns];
  }, [customRefs, builtInFavs]);

  const filteredRefs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRefs.filter((r) => {
      if (filter === 'mine' && r.isBuiltIn) return false;
      if (filter === 'favorites' && !r.isFavorite) return false;
      if (
        filter !== 'all' &&
        filter !== 'mine' &&
        filter !== 'favorites' &&
        r.familyId !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q)) ||
        getStyleFamilyMeta(r.familyId).label.toLowerCase().includes(q)
      );
    });
  }, [allRefs, filter, query]);

  const selectedRefs = useMemo(
    () =>
      selectedIds
        .map((id) => allRefs.find((r) => r.id === id))
        .filter((x): x is DesignReferenceItem => Boolean(x)),
    [allRefs, selectedIds]
  );

  const handleToggleFavorite = async (item: DesignReferenceItem) => {
    if (item.isBuiltIn) {
      const next = builtInFavs.includes(item.id)
        ? builtInFavs.filter((id) => id !== item.id)
        : [...builtInFavs, item.id];
      setBuiltInFavs(next);
      writeBuiltInFavs(next);
      return;
    }
    const nextVal = !item.isFavorite;
    setCustomRefs((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, isFavorite: nextVal } : r))
    );
    await toggleReferenceFavorite(item.id, nextVal);
  };

  const handleDeleteCustom = async (item: DesignReferenceItem) => {
    if (item.isBuiltIn) return;
    await deleteCustomReference(item.id);
    setCustomRefs((prev) => prev.filter((r) => r.id !== item.id));
    if (inspectRef?.id === item.id) setInspectRef(null);
    setStatusErr(false);
    setStatusMsg('Removed custom reference.');
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setStatusErr(true);
      setStatusMsg('Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setStatusErr(true);
      setStatusMsg('Image must be under 4.5 MB.');
      return;
    }

    setUploading(true);
    setStatusErr(false);
    setStatusMsg('Analyzing reference visual style (17 fields)...');

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      let title = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Custom Reference';
      let familyId: DesignStyleFamilyId = 'ban-marketing';
      let summary = 'User-uploaded visual reference profile.';
      let tags = ['custom', 'uploaded'];
      let profile: DesignStyleProfile = BUILT_IN_REFERENCES[0].profile;

      try {
        const analyzed = await analyzeDesignReferenceApi(dataUrl);
        title = analyzed.suggestedTitle || title;
        familyId = analyzed.familyId;
        summary = analyzed.summary || summary;
        tags = analyzed.tags?.length ? analyzed.tags : tags;
        profile = analyzed.profile;
        setStatusMsg(`Analyzed via ${analyzed.model} & saved to library.`);
      } catch (err) {
        setStatusMsg(
          err instanceof Error
            ? `Saved locally (AI analyzer unavailable: ${err.message}).`
            : 'Saved locally with starter style profile.'
        );
      }

      const saved = await saveCustomReference({
        title,
        familyId,
        imageDataUrl: dataUrl,
        tags,
        summary,
        profile,
      });

      setCustomRefs((prev) => [saved.item, ...prev]);
      setInspectRef(saved.item);
    } catch (err) {
      setStatusErr(true);
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const filterChips: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'mine', label: 'Mine' },
    { id: 'favorites', label: 'Saved' },
    ...DESIGN_STYLE_FAMILIES.map((f) => ({ id: f.id as FilterMode, label: f.shortLabel })),
  ];

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#070b10] text-slate-100">
      <div className="p-3 space-y-2.5 border-b border-white/10 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
              Visual References
            </h3>
            <p className="text-[11px] text-slate-400">
              {allRefs.length} profiles · pick up to 3 to mix
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="h-10 px-3 rounded-lg bg-[#22FF88]/15 border border-[#22FF88]/40 hover:bg-[#22FF88]/25 text-[#22FF88] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Upload
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleUploadFile}
          />
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search style, mood, layout..."
            className="w-full h-10 pl-8 pr-3 rounded-lg bg-[#0d141c] border border-white/12 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#22FF88]"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`h-8 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                filter === chip.id
                  ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <p
            className={`text-[11px] leading-snug ${
              statusErr ? 'text-rose-300' : 'text-[#22FF88]'
            }`}
          >
            {statusMsg}
          </p>
        )}
      </div>

      {/* Scrollable Thumbnail Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {filteredRefs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No references match this filter.
          </div>
        ) : (
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-2'}`}>
            {filteredRefs.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const familyMeta = getStyleFamilyMeta(item.familyId);
              return (
                <div
                  key={item.id}
                  className={`group rounded-xl overflow-hidden border bg-[#0d131b] transition-all flex flex-col ${
                    isSelected
                      ? 'border-[#22FF88] ring-1 ring-[#22FF88]/50'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleSelect(item)}
                    className="relative aspect-[4/5] w-full bg-[#090d12] overflow-hidden text-left"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-top"
                        onError={(ev) => {
                          (ev.currentTarget as HTMLImageElement).style.opacity = '0.15';
                        }}
                      />
                    ) : null}
                    <div
                      className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none"
                    />
                    <span
                      className={`absolute top-2 left-2 w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#22FF88] border-[#22FF88] text-[#05140c]'
                          : 'bg-black/55 border-white/30 text-transparent group-hover:text-white/60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                    <div className="absolute bottom-1.5 inset-x-2">
                      <div className="text-[11px] font-semibold text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">
                        {familyMeta.shortLabel}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center justify-between px-2 py-1.5 border-t border-white/5 gap-1">
                    <div className="flex items-center gap-0.5">
                      {item.profile.colorPalette.slice(0, 3).map((hex, i) => (
                        <span
                          key={`${item.id}-sw-${i}`}
                          className="w-3 h-3 rounded-sm border border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(item)}
                        aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite reference'}
                        className={`w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/10 ${
                          item.isFavorite ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectRef(item)}
                        aria-label="Inspect 17-field profile"
                        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-300 hover:bg-white/10 hover:text-[#22FF88]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Action Bar */}
      <div className="p-3 border-t border-white/10 bg-[#090f16] space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[11px] text-slate-300">
          <span>
            {selectedRefs.length === 0
              ? 'Select 1–3 references to mix'
              : `${selectedRefs.length} selected${selectedRefs.length > 1 ? ' (mixed)' : ''}`}
          </span>
          {selectedRefs.length > 0 && (
            <button
              type="button"
              onClick={() => selectedRefs.forEach((r) => onToggleSelect(r))}
              className="text-slate-400 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={selectedRefs.length === 0}
            onClick={() => onApplyReference(selectedRefs)}
            className="h-11 rounded-lg bg-[#22FF88] hover:bg-[#1be679] disabled:opacity-40 text-[#05140c] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Apply Style
          </button>
          <button
            type="button"
            onClick={() => onOpenPlanner(selectedRefs)}
            className="h-11 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-[#22FF88] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Planner
          </button>
        </div>
      </div>

      {/* 17-Field Reference Profile Inspector Modal */}
      {inspectRef && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl border border-white/15 bg-[#0a1017] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">{inspectRef.title}</h4>
                <p className="text-[11px] text-[#22FF88]">
                  {getStyleFamilyMeta(inspectRef.familyId).code} · {getStyleFamilyMeta(inspectRef.familyId).label}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {!inspectRef.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(inspectRef)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-rose-400 hover:bg-rose-500/15"
                    aria-label="Delete custom reference"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectRef(null)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:bg-white/10"
                  aria-label="Close inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4">
                {inspectRef.imageUrl ? (
                  <img
                    src={inspectRef.imageUrl}
                    alt={inspectRef.title}
                    className="w-full aspect-[4/5] object-cover rounded-xl border border-white/10"
                  />
                ) : (
                  <div className="w-full aspect-[4/5] rounded-xl border border-white/10 bg-[#090d12]" />
                )}
                <div className="space-y-3">
                  <p className="text-xs text-slate-300 leading-relaxed">{inspectRef.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectRef.profile.colorPalette.map((hex, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/10 bg-white/[0.03]"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[11px] font-mono text-slate-300">{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-white/10 pt-3">
                {[
                  ['Composition', inspectRef.profile.composition],
                  ['Canvas Ratio', inspectRef.profile.canvasRatio],
                  ['Background Type', inspectRef.profile.backgroundType],
                  ['Subject Position', inspectRef.profile.mainSubjectPosition],
                  ['Subject Scale', inspectRef.profile.subjectScale],
                  ['Typography Hierarchy', inspectRef.profile.typographyHierarchy],
                  ['Bengali Font Style', inspectRef.profile.bengaliFontStyle],
                  ['Contrast', inspectRef.profile.contrast],
                  ['Lighting', inspectRef.profile.lighting],
                  ['Image Treatment', inspectRef.profile.imageTreatment],
                  ['Shapes & Elements', inspectRef.profile.shapesAndElements.join(', ')],
                  ['Logo Placement', inspectRef.profile.logoPlacement],
                  ['Footer Structure', inspectRef.profile.footerStructure],
                  ['Text Alignment', inspectRef.profile.textAlignment],
                  ['Negative Space', inspectRef.profile.negativeSpace],
                  ['Visual Density', inspectRef.profile.visualDensity],
                ].map(([label, val]) => (
                  <div key={label} className="space-y-0.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">
                      {label}
                    </div>
                    <div className="text-slate-200 leading-snug">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 border-t border-white/10 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyReference([inspectRef]);
                  setInspectRef(null);
                }}
                className="flex-1 h-11 rounded-lg bg-[#22FF88] hover:bg-[#1be679] text-[#05140c] text-xs font-bold"
              >
                Apply This Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenPlanner([inspectRef]);
                  setInspectRef(null);
                }}
                className="flex-1 h-11 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-[#22FF88] text-xs font-semibold"
              >
                Plan With AI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
