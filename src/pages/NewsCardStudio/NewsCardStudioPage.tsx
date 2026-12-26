import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Clock,
  Download,
  ImagePlus,
  LayoutGrid,
  Layers,
  Newspaper,
  Palette,
  Redo2,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type {
  ImageLayer,
  PosterDocument,
  PosterExportOptions,
  PosterFontDef,
  PosterLayer,
  RightDockTab,
} from '../../types/posterStudio.ts';
import type {
  DesignReferenceItem,
  NewsCardCategory,
  NewsCardDraft,
} from '../../types/visualDesign.ts';
import {
  buildNewsCardDocument,
  getEditorialReferences,
  NEWS_CARD_CATEGORIES,
} from '../../services/visualDesign/referenceLibrary.ts';
import {
  formatCurrentUtc6Timestamp,
  saveImageToGallery,
  shareImageExternal,
} from '../../services/visualDesign/nativeExport.ts';
import {
  cloneValue,
  generatePosterId,
  pushHistory,
  redoHistory,
  reorderLayerZ,
  undoHistory,
  type HistoryState,
} from '../../services/posterStudio/documentUtils.ts';
import {
  copyPosterToClipboard,
  exportPosterNode,
  generateThumbnailDataUrl,
  triggerDownload,
} from '../../services/posterStudio/exportEngine.ts';
import {
  listCustomFonts,
  savePosterProject,
} from '../../services/posterStudio/posterApiClient.ts';
import {
  mapSavedFontToDef,
  registerCustomFontFace,
} from '../../services/posterStudio/fontRegistry.ts';
import { clampCanvasDimension } from '../../services/posterStudio/canvasPresets.ts';
import { PosterCanvas } from '../../components/PosterStudio/PosterCanvas.tsx';
import { PosterRenderSurface } from '../../components/PosterStudio/PosterRenderSurface.tsx';
import { LayersPanel } from '../../components/PosterStudio/LayersPanel.tsx';
import { PropertiesPanel } from '../../components/PosterStudio/PropertiesPanel.tsx';
import { ExportPanel } from '../../components/PosterStudio/ExportPanel.tsx';
import { ReferenceLibraryPanel } from '../../components/VisualDesign/ReferenceLibraryPanel.tsx';
import { DesignPlannerModal } from '../../components/VisualDesign/DesignPlannerModal.tsx';
import { TemplateLibraryPanel } from '../../components/NewsCardStudio/TemplateLibraryPanel.tsx';
import { FidelityComparePanel } from '../../components/NewsCardStudio/FidelityComparePanel.tsx';
import type {
  CompareViewMode,
  FidelityMode,
  NewsCardQueueState,
  NewsCardTemplateRecord,
  RefCode,
} from '../../types/newsCardStudio.ts';
import { getReferenceProfileByCode } from '../../services/newsCardStudio/referenceProfiles.ts';
import { validateTemplateFidelity } from '../../services/newsCardStudio/fidelityValidator.ts';
import {
  deleteTemplateRecord,
  duplicateTemplateRecord,
  loadMergedTemplates,
  loadQueueState,
  regenerateUniqueDesigns,
  renameTemplateRecord,
  resetBuiltInTemplateOverride,
  revalidateAllReferences,
  revalidateSingleReference,
  saveTemplateChanges,
  toggleTemplateFavorite,
} from '../../services/newsCardStudio/templateStore.ts';

const NEWS_DRAFT_STORAGE_KEY = 'faiza_news_card_draft_v1';

const BENGALI_FONTS: Array<NewsCardDraft['fontFamily']> = [
  'Hind Siliguri',
  'Noto Serif Bengali',
  'Anek Bangla',
  'Tiro Bangla',
  'Baloo Da 2',
  'Noto Sans Bengali',
];

function createInitialDraft(): NewsCardDraft {
  const editorial = getEditorialReferences();
  const def: NewsCardDraft = {
    category: 'breaking',
    headline: '',
    highlightPhrase: '',
    supportingText: '',
    brandName: '',
    sourceAttribution: '',
    dateTimeText: '',
    footerText: '',
    watermarkText: '',
    watermarkOpacity: 0.14,
    logoDataUrl: null,
    mainImageDataUrl: null,
    imageOutlineEnabled: true,
    referenceId: editorial[0]?.id || 'ref-04',
    width: 1080,
    height: 1350,
    fontFamily: 'Hind Siliguri',
    useCustomAccent: false,
    accentHex: '#DC2626',
  };
  try {
    const raw = localStorage.getItem(NEWS_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NewsCardDraft>;
      return { ...def, ...parsed, logoDataUrl: null, mainImageDataUrl: null };
    }
  } catch {
    // ignore corrupt draft
  }
  return def;
}

type LeftNewsTab = 'templates' | 'content' | 'fidelity' | 'references';

export const NewsCardStudioPage: React.FC = () => {
  const { setActivePage } = useFaiza();
  const editorialRefs = useMemo(() => getEditorialReferences(), []);

  const [fidelityMode, setFidelityMode] = useState<FidelityMode>('ADAPTIVE');
  const [templates, setTemplates] = useState<NewsCardTemplateRecord[]>(() =>
    loadMergedTemplates('ADAPTIVE')
  );
  const [queueState, setQueueState] = useState<NewsCardQueueState>(() => loadQueueState('ADAPTIVE'));
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    () => templates.find((t) => t.id === 'NCST-REF01-T01')?.id || templates[0]?.id || null
  );
  const [compareMode, setCompareMode] = useState<CompareViewMode>('edit');
  const [overlayOpacity, setOverlayOpacity] = useState(0.45);
  const [splitPercent, setSplitPercent] = useState(50);

  const [draft, setDraft] = useState<NewsCardDraft>(() => createInitialDraft());
  const [selectedRef, setSelectedRef] = useState<DesignReferenceItem | null>(
    () => editorialRefs.find((r) => r.id === createInitialDraft().referenceId) || editorialRefs[0] || null
  );
  const [history, setHistory] = useState<HistoryState>(() => {
    const initialTpl = templates.find((t) => t.id === 'NCST-REF01-T01') || templates[0];
    return {
      past: [],
      present: initialTpl
        ? cloneValue(initialTpl.document)
        : buildNewsCardDocument(createInitialDraft(), editorialRefs[0] || null),
      future: [],
    };
  });
  const doc = history.present;

  const [customFonts, setCustomFonts] = useState<PosterFontDef[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [leftTab, setLeftTab] = useState<LeftNewsTab>('templates');
  const [rightTab, setRightTab] = useState<RightDockTab>('export');
  const [mobileSheet, setMobileSheet] = useState<null | 'left' | 'right'>(null);
  const [zoom, setZoom] = useState(0.45);
  const [transparentExport, setTransparentExport] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [plannerRefs, setPlannerRefs] = useState<DesignReferenceItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || null,
    [templates, activeTemplateId]
  );

  const activeRefProfile = useMemo(() => {
    if (activeTemplate) return getReferenceProfileByCode(activeTemplate.refCode);
    const refMatch = selectedRef?.id?.match(/^ref-(\d{2})$/i);
    if (refMatch) {
      return getReferenceProfileByCode(`REF${refMatch[1]}` as RefCode);
    }
    return null;
  }, [activeTemplate, selectedRef]);

  const liveFidelityReport = useMemo(() => {
    if (!activeRefProfile) return null;
    return validateTemplateFidelity(doc, activeRefProfile, fidelityMode);
  }, [doc, activeRefProfile, fidelityMode]);

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const exportSurfaceRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const mainImgInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Load user's uploaded custom Bengali fonts
  useEffect(() => {
    let active = true;
    void listCustomFonts().then(async (savedFonts) => {
      const defs = savedFonts.map(mapSavedFontToDef);
      await Promise.all(savedFonts.map((f) => registerCustomFontFace(f)));
      if (active) setCustomFonts(defs);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist non-image text preferences locally
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const { logoDataUrl: _l, mainImageDataUrl: _m, ...meta } = draft;
        localStorage.setItem(NEWS_DRAFT_STORAGE_KEY, JSON.stringify(meta));
      } catch {
        // ignore quota
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [draft]);

  const fitToViewport = useCallback(
    (targetW = doc.width, targetH = doc.height) => {
      const el = canvasHostRef.current;
      if (!el) return;
      const pad = window.innerWidth < 768 ? 28 : 68;
      const availW = Math.max(220, el.clientWidth - pad);
      const availH = Math.max(220, el.clientHeight - pad);
      const next = Math.min(availW / targetW, availH / targetH, 1);
      setZoom(Math.max(0.18, Number(next.toFixed(2))));
    },
    [doc.height, doc.width]
  );

  useEffect(() => {
    const id = window.setTimeout(() => fitToViewport(doc.width, doc.height), 50);
    return () => window.clearTimeout(id);
  }, [doc.width, doc.height, fitToViewport]);

  const rebuildFromDraft = useCallback(
    (nextDraft: NewsCardDraft, refOverride?: DesignReferenceItem | null, record = false) => {
      setDraft(nextDraft);
      const refToUse =
        refOverride !== undefined
          ? refOverride
          : selectedRef || editorialRefs.find((r) => r.id === nextDraft.referenceId) || null;
      const rebuilt = buildNewsCardDocument(nextDraft, refToUse);
      setHistory((h) => (record ? pushHistory(h, rebuilt) : { ...h, present: rebuilt }));
    },
    [editorialRefs, selectedRef]
  );

  const updateLayer = useCallback(
    (layerId: string, patch: Partial<PosterLayer>, recordHistory = false) => {
      setHistory((h) => {
        const next: PosterDocument = {
          ...h.present,
          updatedAt: new Date().toISOString(),
          layers: h.present.layers.map((l) =>
            l.id === layerId ? ({ ...l, ...patch } as PosterLayer) : l
          ),
        };
        return recordHistory ? pushHistory(h, next) : { ...h, present: next };
      });
    },
    []
  );

  const commitDocument = useCallback((next: PosterDocument, recordHistory = false) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setHistory((h) => (recordHistory ? pushHistory(h, stamped) : { ...h, present: stamped }));
  }, []);

  const pushHistorySnapshot = useCallback((snapshot: PosterDocument) => {
    setHistory((h) => ({
      past: [...h.past, cloneValue(snapshot)].slice(-40),
      present: h.present,
      future: [],
    }));
  }, []);

  const readImageFile = (file: File, onLoaded: (dataUrl: string) => void) => {
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      showNotice('Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      showNotice('Image must be under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onLoaded(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSelectTemplate = useCallback(
    (tpl: NewsCardTemplateRecord, openCompare = false) => {
      setActiveTemplateId(tpl.id);
      const nextDoc = cloneValue(tpl.document);
      setHistory((h) => pushHistory(h, nextDoc));
      setSelectedIds([]);
      setCompareMode(openCompare ? 'split' : 'edit');
      if (openCompare) {
        setLeftTab('fidelity');
      }
      if (window.innerWidth < 1024 && !openCompare) {
        setMobileSheet(null);
      }
      window.setTimeout(() => fitToViewport(nextDoc.width, nextDoc.height), 40);
      showNotice(
        openCompare
          ? `Comparing ${tpl.id} against ${tpl.refCode} reference.`
          : `Loaded editable template ${tpl.id}.`
      );
    },
    [fitToViewport, showNotice]
  );

  const handleToggleFavoriteTpl = useCallback(
    (tpl: NewsCardTemplateRecord) => {
      toggleTemplateFavorite(tpl.id, !tpl.isFavorite);
      setTemplates(loadMergedTemplates(fidelityMode));
    },
    [fidelityMode]
  );

  const handleDuplicateTpl = useCallback(
    (tpl: NewsCardTemplateRecord) => {
      const created = duplicateTemplateRecord(tpl);
      setTemplates(loadMergedTemplates(fidelityMode));
      setActiveTemplateId(created.id);
      showNotice(`Duplicated ${tpl.id} as an editable copy.`);
    },
    [fidelityMode, showNotice]
  );

  const handleRenameTpl = useCallback(
    (tpl: NewsCardTemplateRecord, newName: string) => {
      renameTemplateRecord(tpl, newName);
      setTemplates(loadMergedTemplates(fidelityMode));
      showNotice(`Renamed template to "${newName}".`);
    },
    [fidelityMode, showNotice]
  );

  const handleDeleteTpl = useCallback(
    (tpl: NewsCardTemplateRecord) => {
      if (deleteTemplateRecord(tpl.id)) {
        const nextList = loadMergedTemplates(fidelityMode);
        setTemplates(nextList);
        if (activeTemplateId === tpl.id) {
          setActiveTemplateId(nextList[0]?.id || null);
        }
        showNotice(`Deleted copy ${tpl.id}.`);
      }
    },
    [activeTemplateId, fidelityMode, showNotice]
  );

  const handleResetBuiltInTpl = useCallback(
    (tpl: NewsCardTemplateRecord) => {
      resetBuiltInTemplateOverride(tpl.id);
      const nextList = loadMergedTemplates(fidelityMode);
      setTemplates(nextList);
      const restored = nextList.find((t) => t.id === tpl.id);
      if (restored && activeTemplateId === tpl.id) {
        setHistory((h) => pushHistory(h, cloneValue(restored.document)));
      }
      showNotice(`Reset ${tpl.id} to original faithful reconstruction.`);
    },
    [activeTemplateId, fidelityMode, showNotice]
  );

  const handleFidelityModeChange = useCallback((mode: FidelityMode) => {
    setFidelityMode(mode);
    setTemplates(loadMergedTemplates(mode));
    setQueueState(revalidateAllReferences(mode));
  }, []);

  const handleAlignSelected = useCallback(
    (edge: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
      if (selectedIds.length === 0) return;
      setHistory((h) => {
        const cw = h.present.width;
        const ch = h.present.height;
        const nextLayers = h.present.layers.map((l) => {
          if (!selectedIds.includes(l.id) || l.locked) return l;
          let x = l.x;
          let y = l.y;
          if (edge === 'left') x = 40;
          if (edge === 'center-h') x = Math.round((cw - l.width) / 2);
          if (edge === 'right') x = Math.max(0, cw - l.width - 40);
          if (edge === 'top') y = 40;
          if (edge === 'center-v') y = Math.round((ch - l.height) / 2);
          if (edge === 'bottom') y = Math.max(0, ch - l.height - 40);
          return { ...l, x, y } as PosterLayer;
        });
        return pushHistory(h, {
          ...h.present,
          updatedAt: new Date().toISOString(),
          layers: nextLayers,
        });
      });
    },
    [selectedIds]
  );

  const handleMainImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      if (activeTemplate) {
        const imgLayer =
          doc.layers.find((l): l is ImageLayer => l.type === 'image' && selectedIds.includes(l.id)) ||
          doc.layers.find(
            (l): l is ImageLayer =>
              l.type === 'image' && !/logo/i.test(l.name) && !l.locked
          ) ||
          doc.layers.find((l): l is ImageLayer => l.type === 'image');
        if (imgLayer) {
          updateLayer(imgLayer.id, { src: dataUrl, placeholderLabel: undefined }, true);
          showNotice(`Replaced photo in "${imgLayer.name}".`);
          return;
        }
      }
      rebuildFromDraft({ ...draft, mainImageDataUrl: dataUrl }, undefined, true);
      showNotice('Updated news card photo.');
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      if (activeTemplate) {
        const logoLayer = doc.layers.find(
          (l): l is ImageLayer => l.type === 'image' && /logo|brand/i.test(l.name)
        );
        if (logoLayer) {
          updateLayer(logoLayer.id, { src: dataUrl, placeholderLabel: undefined }, true);
          showNotice('Replaced brand logo layer.');
          return;
        }
      }
      rebuildFromDraft({ ...draft, logoDataUrl: dataUrl }, undefined, true);
      showNotice('Updated brand logo.');
    });
  };

  const handleSaveProject = async () => {
    setSaving(true);
    try {
      if (activeTemplate) {
        saveTemplateChanges(activeTemplate, doc);
        setTemplates(loadMergedTemplates(fidelityMode));
      }
      const thumb = surfaceRef.current
        ? await generateThumbnailDataUrl(surfaceRef.current, doc.width, doc.height)
        : null;
      const title =
        activeTemplate?.name ||
        draft.headline.trim().slice(0, 60) ||
        `News Card (${draft.category})`;
      const res = await savePosterProject({
        title,
        category: 'News & Awareness',
        width: doc.width,
        height: doc.height,
        thumbnailDataUrl: thumb,
        documentJson: { ...doc, title },
      });
      showNotice(
        res.source === 'cloud'
          ? 'Saved template edits & synced to cloud.'
          : 'Saved template edits locally.'
      );
    } catch {
      showNotice('Saved locally (cloud sync unavailable).');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (options: PosterExportOptions) => {
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Canvas is not ready yet.');
    const result = await exportPosterNode(node, doc.width, doc.height, options);
    triggerDownload(result.dataUrl, result.filename);
    return { filename: result.filename, bytesEstimate: result.bytesEstimate };
  };

  const handleSaveToGallery = async (options: PosterExportOptions) => {
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Canvas is not ready.');
    const result = await exportPosterNode(node, doc.width, doc.height, options);
    const mime =
      options.format === 'jpeg' ? 'image/jpeg' : options.format === 'webp' ? 'image/webp' : 'image/png';
    return saveImageToGallery(result.dataUrl, result.filename, mime);
  };

  const handleShare = async (options: PosterExportOptions) => {
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Canvas is not ready.');
    const result = await exportPosterNode(node, doc.width, doc.height, options);
    const mime =
      options.format === 'jpeg' ? 'image/jpeg' : options.format === 'webp' ? 'image/webp' : 'image/png';
    return shareImageExternal(
      result.dataUrl,
      result.filename,
      mime,
      draft.headline.trim() || 'FAIZA News Card'
    );
  };

  const handleResizeCanvas = (w: number, h: number) => {
    const nw = clampCanvasDimension(w);
    const nh = clampCanvasDimension(h);
    rebuildFromDraft({ ...draft, width: nw, height: nh }, undefined, true);
    fitToViewport(nw, nh);
  };

  const selectedLayers = useMemo(
    () => doc.layers.filter((l) => selectedIds.includes(l.id)),
    [doc.layers, selectedIds]
  );

  const renderEditorialForm = () => (
    <div className="p-3.5 space-y-4 overflow-y-auto h-full min-h-0">
      <div className="space-y-1">
        <div className="text-xs font-semibold uppercase tracking-wider text-white">
          News Card Content
        </div>
        <p className="text-[11px] text-slate-400 leading-snug">
          Enter your verified headline, source, and timestamp. FAIZA never fabricates real news or dates.
        </p>
      </div>

      {/* Category Grid */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-300">Category</span>
        <div className="grid grid-cols-2 gap-1.5">
          {NEWS_CARD_CATEGORIES.map((cat) => {
            const active = draft.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  rebuildFromDraft(
                    {
                      ...draft,
                      category: cat.id as NewsCardCategory,
                      useCustomAccent: true,
                      accentHex: cat.accentHex,
                    },
                    undefined,
                    true
                  )
                }
                className={`h-10 px-2.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                  active
                    ? 'border-[#22FF88] bg-[#22FF88]/12 text-white'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.accentHex }}
                />
                <span className="text-[11px] font-medium truncate">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reference Layout Quick Strip */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-300">Editorial Layout</span>
        <div className="grid grid-cols-4 gap-1.5">
          {editorialRefs.map((ref) => {
            const active = draft.referenceId === ref.id;
            return (
              <button
                key={ref.id}
                type="button"
                onClick={() => {
                  setSelectedRef(ref);
                  rebuildFromDraft({ ...draft, referenceId: ref.id }, ref, true);
                }}
                title={ref.title}
                className={`aspect-[4/5] rounded-lg overflow-hidden border transition-all ${
                  active ? 'border-[#22FF88] ring-1 ring-[#22FF88]/60' : 'border-white/15 opacity-80 hover:opacity-100'
                }`}
              >
                <img src={ref.imageUrl} alt={ref.title} className="w-full h-full object-cover" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Headline & Highlight */}
      <label className="block space-y-1">
        <span className="text-[11px] font-medium text-slate-300">Main Headline (Bengali / English)</span>
        <textarea
          rows={3}
          value={draft.headline}
          onChange={(e) => rebuildFromDraft({ ...draft, headline: e.target.value })}
          placeholder="আপনার মূল সংবাদ শিরোনাম এখানে লিখুন..."
          className="w-full p-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-sm text-white focus:outline-none focus:border-[#22FF88] resize-none"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] font-medium text-slate-300">Highlight Phrase (Optional)</span>
        <input
          type="text"
          value={draft.highlightPhrase}
          onChange={(e) => rebuildFromDraft({ ...draft, highlightPhrase: e.target.value })}
          placeholder="Exact word/phrase to highlight"
          className="w-full h-10 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] font-medium text-slate-300">Supporting Lead (Optional)</span>
        <textarea
          rows={2}
          value={draft.supportingText}
          onChange={(e) => rebuildFromDraft({ ...draft, supportingText: e.target.value })}
          placeholder="Short subheading or verified summary..."
          className="w-full p-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88] resize-none"
        />
      </label>

      {/* Media Uploads */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => mainImgInputRef.current?.click()}
          className="h-11 px-2.5 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-[#22FF88] text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <ImagePlus className="w-4 h-4 shrink-0" />
          {draft.mainImageDataUrl ? 'Change Photo' : 'Main Photo'}
        </button>
        <button
          type="button"
          onClick={() => logoInputRef.current?.click()}
          className="h-11 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Upload className="w-4 h-4 shrink-0" />
          {draft.logoDataUrl ? 'Change Logo' : 'Brand Logo'}
        </button>
        <input ref={mainImgInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleMainImageUpload} />
        <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogoUpload} />
      </div>

      {(draft.mainImageDataUrl || draft.logoDataUrl) && (
        <div className="flex items-center gap-2 text-[11px]">
          {draft.mainImageDataUrl && (
            <button
              type="button"
              onClick={() => rebuildFromDraft({ ...draft, mainImageDataUrl: null }, undefined, true)}
              className="text-rose-300 hover:text-rose-200 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Clear photo
            </button>
          )}
          {draft.logoDataUrl && (
            <button
              type="button"
              onClick={() => rebuildFromDraft({ ...draft, logoDataUrl: null }, undefined, true)}
              className="text-rose-300 hover:text-rose-200 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Clear logo
            </button>
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={draft.imageOutlineEnabled}
          onChange={(e) => rebuildFromDraft({ ...draft, imageOutlineEnabled: e.target.checked }, undefined, true)}
          className="accent-[#22FF88] w-4 h-4"
        />
        Cutout subject outline frame
      </label>

      {/* Brand, Source, Date/Time, Footer */}
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Brand Name</span>
          <input
            type="text"
            value={draft.brandName}
            onChange={(e) => rebuildFromDraft({ ...draft, brandName: e.target.value })}
            placeholder="Your outlet"
            className="w-full h-10 px-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Source Credit</span>
          <input
            type="text"
            value={draft.sourceAttribution}
            onChange={(e) => rebuildFromDraft({ ...draft, sourceAttribution: e.target.value })}
            placeholder="e.g. Verified Source"
            className="w-full h-10 px-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
          />
        </label>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-300">Date & Time (Optional)</span>
          <button
            type="button"
            onClick={() =>
              rebuildFromDraft({ ...draft, dateTimeText: formatCurrentUtc6Timestamp() }, undefined, true)
            }
            className="text-[11px] font-medium text-[#22FF88] hover:underline flex items-center gap-1"
          >
            <Clock className="w-3 h-3" /> Use UTC+6 now
          </button>
        </div>
        <input
          type="text"
          value={draft.dateTimeText}
          onChange={(e) => rebuildFromDraft({ ...draft, dateTimeText: e.target.value })}
          placeholder="Blank unless you enter or tap UTC+6"
          className="w-full h-10 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Footer Line</span>
          <input
            type="text"
            value={draft.footerText}
            onChange={(e) => rebuildFromDraft({ ...draft, footerText: e.target.value })}
            placeholder="Website or tagline"
            className="w-full h-10 px-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Watermark</span>
          <input
            type="text"
            value={draft.watermarkText}
            onChange={(e) => rebuildFromDraft({ ...draft, watermarkText: e.target.value })}
            placeholder="Optional"
            className="w-full h-10 px-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
          />
        </label>
      </div>

      {/* Typography & Accent */}
      <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Bengali Font</span>
          <select
            value={draft.fontFamily}
            onChange={(e) =>
              rebuildFromDraft(
                { ...draft, fontFamily: e.target.value as NewsCardDraft['fontFamily'] },
                undefined,
                true
              )
            }
            className="w-full h-10 px-2.5 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22FF88]"
          >
            {BENGALI_FONTS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-300">Accent</span>
          <input
            type="color"
            value={draft.accentHex}
            onChange={(e) =>
              rebuildFromDraft({ ...draft, useCustomAccent: true, accentHex: e.target.value })
            }
            aria-label="Accent color"
            className="w-11 h-10 rounded-lg bg-[#0d141d] border border-white/15 p-1 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full w-full min-h-0 bg-[#05080d] text-slate-100 overflow-hidden">
      {/* Top Studio Header */}
      <header className="h-12 shrink-0 border-b border-white/10 bg-[#080d14] px-2.5 sm:px-4 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#22FF88]/15 border border-[#22FF88]/40 text-[#22FF88] flex items-center justify-center shrink-0">
            <Newspaper className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold text-white truncate leading-tight">
              News Card Studio Pro
            </h1>
          </div>

          <div className="hidden sm:flex items-center gap-1 border-l border-white/10 pl-2">
            <button
              type="button"
              onClick={() => setHistory((h) => undoHistory(h))}
              disabled={history.past.length === 0}
              aria-label="Undo"
              className="w-8 h-8 rounded-lg hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHistory((h) => redoHistory(h))}
              disabled={history.future.length === 0}
              aria-label="Redo"
              className="w-8 h-8 rounded-lg hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1 mr-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.18, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fitToViewport()}
              className="h-8 px-1.5 rounded-lg hover:bg-white/10 text-[11px] tabular-nums text-slate-300"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('poster-studio')}
            className="hidden md:flex h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 items-center gap-1.5 whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-[#22FF88]" />
            Poster Studio
          </button>

          <button
            type="button"
            onClick={() => {
              setPlannerRefs(selectedRef ? [selectedRef] : []);
              setPlannerOpen(true);
            }}
            className="h-8 px-2.5 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-xs font-semibold text-[#22FF88] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Plan</span>
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            disabled={saving}
            className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('export');
              if (window.innerWidth < 1024) setMobileSheet('right');
            }}
            className="h-8 px-3 rounded-lg bg-[#22FF88] hover:bg-[#1be679] text-xs font-bold text-[#05140c] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Left Panel */}
        <aside className="hidden lg:flex w-88 shrink-0 flex-col border-r border-white/10 bg-[#080d14] min-h-0 overflow-hidden">
          <div className="flex items-center border-b border-white/10 shrink-0 overflow-x-auto no-scrollbar">
            {(
              [
                ['templates', 'Templates'],
                ['fidelity', 'Fidelity'],
                ['content', 'Form'],
                ['references', 'Refs'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`flex-1 min-w-[72px] h-10 px-2 text-[11px] font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  leftTab === id
                    ? 'border-[#22FF88] text-[#22FF88] bg-[#22FF88]/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
                {id === 'templates' ? ` (${templates.length})` : ''}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            {leftTab === 'templates' && (
              <TemplateLibraryPanel
                templates={templates}
                activeTemplateId={activeTemplateId}
                customFonts={customFonts}
                onSelectTemplate={handleSelectTemplate}
                onToggleFavorite={handleToggleFavoriteTpl}
                onDuplicate={handleDuplicateTpl}
                onRename={handleRenameTpl}
                onDelete={handleDeleteTpl}
                onResetBuiltIn={handleResetBuiltInTpl}
                onRegenerateUnique={() => {
                  const res = regenerateUniqueDesigns(fidelityMode);
                  setTemplates(res.templates);
                  setQueueState(res.queue);
                  if (activeTemplateId) {
                    const updated = res.templates.find((t) => t.id === activeTemplateId);
                    if (updated && !updated.isUserModified) {
                      setHistory((h) => pushHistory(h, cloneValue(updated.document)));
                    }
                  }
                  showNotice(
                    `Regenerated ${res.summary.uniquePassing}/${res.summary.builtInCount} unique V3 designs (${res.summary.averageUniqueness}% avg diff).`
                  );
                  return res.summary;
                }}
              />
            )}
            {leftTab === 'fidelity' && (
              <FidelityComparePanel
                profile={activeRefProfile}
                report={liveFidelityReport}
                activeUniqueness={activeTemplate?.uniqueness || null}
                fidelityMode={fidelityMode}
                onFidelityModeChange={handleFidelityModeChange}
                compareMode={compareMode}
                onCompareModeChange={setCompareMode}
                overlayOpacity={overlayOpacity}
                onOverlayOpacityChange={setOverlayOpacity}
                splitPercent={splitPercent}
                onSplitPercentChange={setSplitPercent}
                queueState={queueState}
                onRevalidateAll={() => {
                  setQueueState(revalidateAllReferences(fidelityMode));
                  setTemplates(loadMergedTemplates(fidelityMode));
                  showNotice('Revalidated all 20 references / 100 unique V3 templates.');
                }}
                onRetryReference={(refCode) => {
                  setQueueState((q) => revalidateSingleReference(q, refCode, fidelityMode));
                  showNotice(`Revalidated ${refCode} (T01-T05).`);
                }}
                onApplyCleanBackground={(dataUrl) => {
                  commitDocument(
                    { ...doc, background: { ...doc.background, mode: 'image', imageUrl: dataUrl, opacity: 1 } },
                    true
                  );
                  showNotice('Applied text-free AI background plate.');
                }}
                onJumpToRef={(refCode) => {
                  const target = templates.find((t) => t.refCode === refCode && t.variantCode === 'T01');
                  if (target) handleSelectTemplate(target, true);
                }}
                onJumpToTemplateId={(id) => {
                  const target = templates.find((t) => t.id === id);
                  if (target) handleSelectTemplate(target, false);
                }}
              />
            )}
            {leftTab === 'content' && renderEditorialForm()}
            {leftTab === 'references' && (
              <ReferenceLibraryPanel
                selectedIds={selectedRef ? [selectedRef.id] : []}
                onToggleSelect={(refItem) => {
                  setSelectedRef(refItem);
                  setActiveTemplateId(null);
                  rebuildFromDraft({ ...draft, referenceId: refItem.id }, refItem, true);
                }}
                onApplyReference={(refs) => {
                  const first = refs[0];
                  if (first) {
                    setSelectedRef(first);
                    setActiveTemplateId(null);
                    rebuildFromDraft({ ...draft, referenceId: first.id }, first, true);
                    showNotice(`Applied "${first.title}" editorial layout.`);
                  }
                }}
                onOpenPlanner={(refs) => {
                  setPlannerRefs(refs);
                  setPlannerOpen(true);
                }}
                initialFilter="editorial-news"
                compact
              />
            )}
          </div>
        </aside>

        {/* Center Interactive Canvas */}
        <div ref={canvasHostRef} className="flex-1 min-w-0 min-h-0 relative flex flex-col bg-[#04070b]">
          {/* Active Template / Alignment / Compare Strip */}
          <div className="shrink-0 h-10 px-2.5 border-b border-white/10 bg-[#080d14]/90 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar z-10">
            <div className="flex items-center gap-1.5 shrink-0">
              {activeRefProfile && (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-[#22FF88]/15 border border-[#22FF88]/30 text-[10px] font-mono font-bold text-[#22FF88]">
                    {activeTemplate?.id || activeRefProfile.refCode}
                  </span>
                  {liveFidelityReport && (
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${
                        liveFidelityReport.passed
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {liveFidelityReport.overallScore}%
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400 hidden sm:inline">
                    {doc.width}×{doc.height}
                  </span>
                </>
              )}
            </div>

            {/* Alignment Tools (visible when layer selected) */}
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-0.5 border-x border-white/10 px-1.5 shrink-0">
                {(
                  [
                    ['left', AlignStartVertical, 'Align left'],
                    ['center-h', AlignCenterVertical, 'Center horizontally'],
                    ['right', AlignEndVertical, 'Align right'],
                    ['top', AlignStartHorizontal, 'Align top'],
                    ['center-v', AlignCenterHorizontal, 'Center vertically'],
                    ['bottom', AlignEndHorizontal, 'Align bottom'],
                  ] as const
                ).map(([edge, Icon, title]) => (
                  <button
                    key={edge}
                    type="button"
                    onClick={() => handleAlignSelected(edge)}
                    title={title}
                    aria-label={title}
                    className="w-7 h-7 rounded hover:bg-white/10 text-slate-300 hover:text-[#22FF88] flex items-center justify-center"
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            )}

            {/* Quick Compare Controls */}
            {activeRefProfile && (
              <div className="flex items-center gap-1 shrink-0">
                {(['edit', 'overlay', 'split', 'side-by-side'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCompareMode(m)}
                    className={`h-6 px-2 rounded text-[10px] font-semibold capitalize whitespace-nowrap transition-colors ${
                      compareMode === m
                        ? 'bg-[#22FF88] text-[#05140c]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {m === 'side-by-side' ? 'Side' : m}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Canvas + Non-Exported Reference Comparison Viewport */}
          <div className="flex-1 min-h-0 relative flex overflow-hidden">
            {compareMode === 'side-by-side' && activeRefProfile && (
              <div className="w-1/2 h-full border-r border-white/15 bg-[#030508] flex flex-col items-center justify-center p-3 overflow-auto">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Original {activeRefProfile.refCode} ({activeRefProfile.originalWidth}×{activeRefProfile.originalHeight})
                </div>
                <img
                  src={activeRefProfile.imageUrl}
                  alt={`Original ${activeRefProfile.refCode}`}
                  className="max-w-full max-h-[calc(100%-28px)] object-contain rounded border border-white/15 shadow-2xl"
                />
              </div>
            )}

            <div className="flex-1 min-w-0 min-h-0 relative">
              <PosterCanvas
                document={doc}
                customFonts={customFonts}
                selectedIds={selectedIds}
                zoom={zoom}
                snapToGrid
                showGrid={false}
                showSafeZone={false}
                surfaceRef={surfaceRef}
                onSelect={setSelectedIds}
                onUpdateLayer={updateLayer}
                onCommitDocument={(next) => commitDocument(next, false)}
                onPushHistorySnapshot={pushHistorySnapshot}
                onZoomChange={setZoom}
                onPlaceholderClick={(layer: ImageLayer) => {
                  setSelectedIds([layer.id]);
                  mainImgInputRef.current?.click();
                }}
              />

              {/* Non-Exported Overlay / Split Reference Guide */}
              {activeRefProfile && (compareMode === 'overlay' || compareMode === 'split') && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-20">
                  <div
                    className="relative"
                    style={{
                      width: `${doc.width * zoom}px`,
                      height: `${doc.height * zoom}px`,
                    }}
                  >
                    <img
                      src={activeRefProfile.imageUrl}
                      alt={`${activeRefProfile.refCode} compare guide`}
                      className="w-full h-full object-fill select-none"
                      style={
                        compareMode === 'overlay'
                          ? { opacity: overlayOpacity }
                          : { clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }
                      }
                    />
                    {compareMode === 'split' && (
                      <div
                        className="absolute inset-y-0 w-0.5 bg-[#22FF88] shadow-[0_0_8px_#22FF88]"
                        style={{ left: `${splitPercent}%` }}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Compact On-Canvas Slider for Overlay / Split */}
              {activeRefProfile && (compareMode === 'overlay' || compareMode === 'split') && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#080d14]/90 border border-[#22FF88]/40 shadow-xl">
                  <span className="text-[10px] font-mono text-[#22FF88] whitespace-nowrap">
                    {compareMode === 'overlay'
                      ? `Ref ${Math.round(overlayOpacity * 100)}%`
                      : `Split ${splitPercent}%`}
                  </span>
                  <input
                    type="range"
                    min={compareMode === 'overlay' ? 0.1 : 5}
                    max={compareMode === 'overlay' ? 0.95 : 95}
                    step={compareMode === 'overlay' ? 0.05 : 1}
                    value={compareMode === 'overlay' ? overlayOpacity : splitPercent}
                    onChange={(e) =>
                      compareMode === 'overlay'
                        ? setOverlayOpacity(Number(e.target.value))
                        : setSplitPercent(Number(e.target.value))
                    }
                    className="w-28 accent-[#22FF88]"
                  />
                </div>
              )}
            </div>
          </div>

          {toast && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0d141d]/95 border border-[#22FF88]/30 text-xs font-medium text-[#22FF88] shadow-2xl z-30 whitespace-nowrap">
              {toast}
            </div>
          )}
        </div>

        {/* Desktop Right Inspector */}
        <aside className="hidden lg:flex w-76 shrink-0 flex-col border-l border-white/10 bg-[#080d14] min-h-0 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-white/10 shrink-0">
            {(
              [
                ['properties', 'Style', SlidersHorizontal],
                ['layers', 'Layers', Layers],
                ['export', 'Export', Download],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRightTab(id)}
                className={`h-10 flex items-center justify-center gap-1.5 text-xs font-medium border-b-2 transition-colors ${
                  rightTab === id
                    ? 'border-[#22FF88] text-[#22FF88] bg-[#22FF88]/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            {rightTab === 'properties' && (
              <PropertiesPanel
                selectedLayers={selectedLayers}
                canvasWidth={doc.width}
                canvasHeight={doc.height}
                onUpdateLayer={updateLayer}
                onDuplicateSelected={() => {
                  const targets = doc.layers.filter((l) => selectedIds.includes(l.id));
                  if (targets.length === 0) return;
                  const clones = targets.map((l, i) => ({
                    ...cloneValue(l),
                    id: generatePosterId(l.type),
                    x: l.x + 24,
                    y: l.y + 24,
                    zIndex: doc.layers.length + i + 1,
                  }));
                  commitDocument({ ...doc, layers: [...doc.layers, ...clones] }, true);
                  setSelectedIds(clones.map((c) => c.id));
                }}
                onDeleteSelected={() => {
                  commitDocument(
                    { ...doc, layers: doc.layers.filter((l) => !selectedIds.includes(l.id)) },
                    true
                  );
                  setSelectedIds([]);
                }}
                onGroupToggle={() => undefined}
              />
            )}
            {rightTab === 'layers' && (
              <LayersPanel
                layers={doc.layers}
                selectedIds={selectedIds}
                onSelect={setSelectedIds}
                onUpdateLayer={updateLayer}
                onReorder={(id, dir) =>
                  commitDocument({ ...doc, layers: reorderLayerZ(doc.layers, id, dir) }, true)
                }
                onDuplicate={(id) => {
                  const orig = doc.layers.find((l) => l.id === id);
                  if (!orig) return;
                  const copy = {
                    ...cloneValue(orig),
                    id: generatePosterId(orig.type),
                    x: orig.x + 24,
                    y: orig.y + 24,
                    zIndex: doc.layers.length + 1,
                  };
                  commitDocument({ ...doc, layers: [...doc.layers, copy] }, true);
                  setSelectedIds([copy.id]);
                }}
                onDelete={(id) => {
                  commitDocument({ ...doc, layers: doc.layers.filter((l) => l.id !== id) }, true);
                  setSelectedIds([]);
                }}
              />
            )}
            {rightTab === 'export' && (
              <ExportPanel
                defaultTitle={draft.headline.trim().slice(0, 40) || `faiza-news-${draft.category}`}
                width={doc.width}
                height={doc.height}
                transparentBackground={transparentExport}
                onTransparentBackgroundChange={setTransparentExport}
                onExport={handleExport}
                onSaveToGallery={handleSaveToGallery}
                onShare={handleShare}
                onResizeCanvas={handleResizeCanvas}
                onCopyToClipboard={async (transparent) => {
                  const node = exportSurfaceRef.current || surfaceRef.current;
                  if (!node) throw new Error('Canvas is not ready.');
                  await copyPosterToClipboard(node, doc.width, doc.height, transparent);
                }}
              />
            )}
          </div>
        </aside>

        {/* Mobile Bottom Sheet */}
        {mobileSheet && (
          <div className="lg:hidden absolute inset-x-0 bottom-0 top-10 bg-[#080d14] border-t border-white/15 z-40 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {mobileSheet === 'left' ? (
                  <>
                    {(
                      [
                        ['templates', '100 Tpl'],
                        ['fidelity', 'Fidelity'],
                        ['content', 'Form'],
                        ['references', 'Refs'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setLeftTab(id)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                          leftTab === id ? 'bg-[#22FF88] text-[#05140c]' : 'text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </>
                ) : (
                  (
                    [
                      ['properties', 'Style'],
                      ['layers', 'Layers'],
                      ['export', 'Export'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRightTab(id)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold ${
                        rightTab === id ? 'bg-[#22FF88] text-[#05140c]' : 'text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                aria-label="Close drawer"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {mobileSheet === 'left' ? (
                leftTab === 'templates' ? (
                  <TemplateLibraryPanel
                    templates={templates}
                    activeTemplateId={activeTemplateId}
                    customFonts={customFonts}
                    onSelectTemplate={handleSelectTemplate}
                    onToggleFavorite={handleToggleFavoriteTpl}
                    onDuplicate={handleDuplicateTpl}
                    onRename={handleRenameTpl}
                    onDelete={handleDeleteTpl}
                    onResetBuiltIn={handleResetBuiltInTpl}
                    onRegenerateUnique={() => {
                      const res = regenerateUniqueDesigns(fidelityMode);
                      setTemplates(res.templates);
                      setQueueState(res.queue);
                      if (activeTemplateId) {
                        const updated = res.templates.find((t) => t.id === activeTemplateId);
                        if (updated && !updated.isUserModified) {
                          setHistory((h) => pushHistory(h, cloneValue(updated.document)));
                        }
                      }
                      showNotice(
                        `Regenerated ${res.summary.uniquePassing}/${res.summary.builtInCount} unique V3 designs (${res.summary.averageUniqueness}% avg diff).`
                      );
                      return res.summary;
                    }}
                  />
                ) : leftTab === 'fidelity' ? (
                  <FidelityComparePanel
                    profile={activeRefProfile}
                    report={liveFidelityReport}
                    activeUniqueness={activeTemplate?.uniqueness || null}
                    fidelityMode={fidelityMode}
                    onFidelityModeChange={handleFidelityModeChange}
                    compareMode={compareMode}
                    onCompareModeChange={(mode) => {
                      setCompareMode(mode);
                      if (mode !== 'edit') setMobileSheet(null);
                    }}
                    overlayOpacity={overlayOpacity}
                    onOverlayOpacityChange={setOverlayOpacity}
                    splitPercent={splitPercent}
                    onSplitPercentChange={setSplitPercent}
                    queueState={queueState}
                    onRevalidateAll={() => {
                      setQueueState(revalidateAllReferences(fidelityMode));
                      setTemplates(loadMergedTemplates(fidelityMode));
                      showNotice('Revalidated all 20 references / 100 unique V3 templates.');
                    }}
                    onRetryReference={(refCode) => {
                      setQueueState((q) => revalidateSingleReference(q, refCode, fidelityMode));
                      showNotice(`Revalidated ${refCode} (T01-T05).`);
                    }}
                    onApplyCleanBackground={(dataUrl) => {
                      commitDocument(
                        {
                          ...doc,
                          background: { ...doc.background, mode: 'image', imageUrl: dataUrl, opacity: 1 },
                        },
                        true
                      );
                      setMobileSheet(null);
                      showNotice('Applied text-free AI background plate.');
                    }}
                    onJumpToRef={(refCode) => {
                      const target = templates.find(
                        (t) => t.refCode === refCode && t.variantCode === 'T01'
                      );
                      if (target) handleSelectTemplate(target, true);
                    }}
                    onJumpToTemplateId={(id) => {
                      const target = templates.find((t) => t.id === id);
                      if (target) handleSelectTemplate(target, false);
                    }}
                  />
                ) : leftTab === 'content' ? (
                  renderEditorialForm()
                ) : (
                  <ReferenceLibraryPanel
                    selectedIds={selectedRef ? [selectedRef.id] : []}
                    onToggleSelect={(refItem) => {
                      setSelectedRef(refItem);
                      setActiveTemplateId(null);
                      rebuildFromDraft({ ...draft, referenceId: refItem.id }, refItem, true);
                    }}
                    onApplyReference={(refs) => {
                      const first = refs[0];
                      if (first) {
                        setSelectedRef(first);
                        setActiveTemplateId(null);
                        rebuildFromDraft({ ...draft, referenceId: first.id }, first, true);
                        setMobileSheet(null);
                      }
                    }}
                    onOpenPlanner={(refs) => {
                      setPlannerRefs(refs);
                      setPlannerOpen(true);
                    }}
                    initialFilter="editorial-news"
                    compact
                  />
                )
              ) : rightTab === 'export' ? (
                <ExportPanel
                  defaultTitle={draft.headline.trim().slice(0, 40) || `faiza-news-${draft.category}`}
                  width={doc.width}
                  height={doc.height}
                  transparentBackground={transparentExport}
                  onTransparentBackgroundChange={setTransparentExport}
                  onExport={handleExport}
                  onSaveToGallery={handleSaveToGallery}
                  onShare={handleShare}
                  onResizeCanvas={handleResizeCanvas}
                />
              ) : rightTab === 'layers' ? (
                <LayersPanel
                  layers={doc.layers}
                  selectedIds={selectedIds}
                  onSelect={setSelectedIds}
                  onUpdateLayer={updateLayer}
                  onReorder={(id, dir) =>
                    commitDocument({ ...doc, layers: reorderLayerZ(doc.layers, id, dir) }, true)
                  }
                  onDuplicate={(id) => {
                    const orig = doc.layers.find((l) => l.id === id);
                    if (!orig) return;
                    const copy = {
                      ...cloneValue(orig),
                      id: generatePosterId(orig.type),
                      x: orig.x + 24,
                      y: orig.y + 24,
                      zIndex: doc.layers.length + 1,
                    };
                    commitDocument({ ...doc, layers: [...doc.layers, copy] }, true);
                  }}
                  onDelete={(id) => {
                    commitDocument({ ...doc, layers: doc.layers.filter((l) => l.id !== id) }, true);
                    setSelectedIds([]);
                  }}
                />
              ) : (
                <PropertiesPanel
                  selectedLayers={selectedLayers}
                  canvasWidth={doc.width}
                  canvasHeight={doc.height}
                  onUpdateLayer={updateLayer}
                  onDuplicateSelected={() => undefined}
                  onDeleteSelected={() => {
                    commitDocument(
                      { ...doc, layers: doc.layers.filter((l) => !selectedIds.includes(l.id)) },
                      true
                    );
                    setSelectedIds([]);
                  }}
                  onGroupToggle={() => undefined}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Dock (>=44px touch targets) */}
      <nav className="lg:hidden h-14 shrink-0 border-t border-white/10 bg-[#080d14] grid grid-cols-5 px-1 z-30">
        <button
          type="button"
          onClick={() => {
            setLeftTab('templates');
            setMobileSheet('left');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-200 min-h-[44px]"
        >
          <LayoutGrid className="w-4 h-4 text-[#22FF88]" />
          <span className="text-[10px]">100 Tpl</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setLeftTab('fidelity');
            setMobileSheet('left');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-300 min-h-[44px]"
        >
          <ShieldCheck className="w-4 h-4" />
          <span className="text-[10px]">Fidelity</span>
        </button>
        <button
          type="button"
          onClick={() => mainImgInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-300 min-h-[44px]"
        >
          <ImagePlus className="w-4 h-4" />
          <span className="text-[10px]">Photo</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('layers');
            setMobileSheet('right');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-slate-300 min-h-[44px]"
        >
          <Layers className="w-4 h-4" />
          <span className="text-[10px]">Layers</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('export');
            setMobileSheet('right');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-[#22FF88] min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          <span className="text-[10px]">Export</span>
        </button>
      </nav>

      {/* Hidden Clean Export Surface */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-12000px',
          top: '0',
          pointerEvents: 'none',
          opacity: 1,
        }}
      >
        <PosterRenderSurface
          surfaceRef={exportSurfaceRef}
          width={doc.width}
          height={doc.height}
          background={doc.background}
          layers={doc.layers}
          customFonts={customFonts}
          transparentBackground={transparentExport}
          exportMode
        />
      </div>

      <DesignPlannerModal
        open={plannerOpen}
        mode="news-card"
        selectedReferences={plannerRefs}
        defaultWidth={draft.width}
        defaultHeight={draft.height}
        defaultHeadline={draft.headline}
        defaultSupporting={draft.supportingText}
        onClose={() => setPlannerOpen(false)}
        onApplyDocument={(nextDoc) => {
          commitDocument(nextDoc, true);
          setSelectedIds([]);
          showNotice('Built editable news card layers from AI Design Plan.');
        }}
      />
    </div>
  );
};
