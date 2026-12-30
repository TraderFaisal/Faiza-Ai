import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALargeSmall,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FilePlus2,
  FolderOpen,
  Frame,
  Grid3X3,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Newspaper,
  Palette,
  Redo2,
  Save,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Type,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ImageLayer,
  LeftDockTab,
  PosterBackground,
  PosterDocument,
  PosterExportOptions,
  PosterFontDef,
  PosterLayer,
  PosterTemplate,
  PosterTextRole,
  RightDockTab,
  SavedPosterAsset,
  SavedPosterProjectMeta,
  ShapeElementKind,
  TextLayer,
} from '../../types/posterStudio.ts';
import { DEFAULT_BACKGROUND } from '../../services/posterStudio/backgroundPresets.ts';
import { CANVAS_SIZE_PRESETS, clampCanvasDimension } from '../../services/posterStudio/canvasPresets.ts';
import {
  cloneDocumentStructural,
  cloneLayerStructural,
  createDocumentFromTemplate,
  createImageLayer,
  createShapeLayer,
  createTextLayer,
  generatePosterId,
  getNextZIndex,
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
  mapSavedFontToDef,
  registerCustomFontFace,
} from '../../services/posterStudio/fontRegistry.ts';
import { applyPaletteThemeToDocument } from '../../services/posterStudio/paletteThemes.ts';
import {
  deleteCustomFont,
  deleteCustomTemplate,
  deletePosterAsset,
  deletePosterProject,
  duplicatePosterProject,
  listCustomFonts,
  listCustomTemplates,
  listPosterAssets,
  listPosterProjects,
  saveCustomTemplate,
  savePosterAsset,
  savePosterProject,
  uploadCustomFont,
} from '../../services/posterStudio/posterApiClient.ts';
import { smartReflowDocument } from '../../services/posterStudio/smartReflow.ts';
import { POSTER_TEMPLATES } from '../../services/posterStudio/templateCatalog.ts';
import { AiPosterModal } from '../../components/PosterStudio/AiPosterModal.tsx';
import { BackgroundPanel } from '../../components/PosterStudio/BackgroundPanel.tsx';
import { CharacterAndUploadsPanel } from '../../components/PosterStudio/CharacterAndUploadsPanel.tsx';
import { CutoutRefineModal } from '../../components/PosterStudio/CutoutRefineModal.tsx';
import { ElementLibraryPanel } from '../../components/PosterStudio/ElementLibraryPanel.tsx';
import { ExportPanel } from '../../components/PosterStudio/ExportPanel.tsx';
import { FloatingSelectionBar } from '../../components/PosterStudio/FloatingSelectionBar.tsx';
import { FontLibraryPanel } from '../../components/PosterStudio/FontLibraryPanel.tsx';
import { LayersPanel } from '../../components/PosterStudio/LayersPanel.tsx';
import { PosterCanvas } from '../../components/PosterStudio/PosterCanvas.tsx';
import { PosterRenderSurface } from '../../components/PosterStudio/PosterRenderSurface.tsx';
import { ProjectManagerModal } from '../../components/PosterStudio/ProjectManagerModal.tsx';
import { PropertiesPanel } from '../../components/PosterStudio/PropertiesPanel.tsx';
import { TemplateGallery } from '../../components/PosterStudio/TemplateGallery.tsx';
import { TextAndHighlightPanel } from '../../components/PosterStudio/TextAndHighlightPanel.tsx';
import { ReferenceLibraryPanel } from '../../components/VisualDesign/ReferenceLibraryPanel.tsx';
import { DesignPlannerModal } from '../../components/VisualDesign/DesignPlannerModal.tsx';
import { combineReferenceProfiles } from '../../services/visualDesign/referenceLibrary.ts';
import { saveImageToGallery, shareImageExternal } from '../../services/visualDesign/nativeExport.ts';
import type { DesignReferenceItem } from '../../types/visualDesign.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { PlanUpgradeModal } from '../../components/Billing/PlanUpgradeModal.tsx';
import { TemplateUnlockModal } from '../../components/Billing/TemplateUnlockModal.tsx';
import { GoldTierBadge } from '../../components/Billing/GoldTierBadge.tsx';
import { useTemplatePurchases } from '../../hooks/useTemplatePurchases.ts';
import { getEffectiveStudioAccess } from '../../services/licensing/planAccess.ts';
import {
  clearPendingCaptionHandoff,
  consumePendingCaptionHandoff,
  POSTER_STUDIO_HANDOFF_TARGETS,
  subscribeCaptionHandoff,
} from '../../services/captionStudio/studioHandoff.ts';
import type { CaptionStudioHandoff } from '../../types/captionStudio.ts';
import {
  resolveTemplatePricing,
  type TemplatePricingInfo,
} from '../../services/creativeCatalog/templatePricing.ts';

const AUTOSAVE_DRAFT_KEY = 'faiza_poster_studio_autosave_draft_v1';

function getInitialDocument(): PosterDocument {
  try {
    const raw = localStorage.getItem(AUTOSAVE_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PosterDocument;
      if (parsed && Array.isArray(parsed.layers) && parsed.width && parsed.height && parsed.background) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt draft
  }
  return createDocumentFromTemplate(POSTER_TEMPLATES[0]);
}

export const PosterStudioPage: React.FC = () => {
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: getInitialDocument(),
    future: [],
  }));
  const doc = history.present;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clipboard, setClipboard] = useState<PosterLayer[]>([]);
  const [leftTab, setLeftTab] = useState<LeftDockTab>('templates');
  const [rightTab, setRightTab] = useState<RightDockTab>('properties');
  const [mobileSheet, setMobileSheet] = useState<null | 'left' | 'right'>(null);
  const [topChromeHidden, setTopChromeHidden] = useState(false);

  const [zoom, setZoom] = useState(0.5);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [transparentExport, setTransparentExport] = useState(false);
  const [smartReflow, setSmartReflow] = useState(true);

  const [customTemplates, setCustomTemplates] = useState<PosterTemplate[]>([]);
  const [assets, setAssets] = useState<SavedPosterAsset[]>([]);
  const [customFonts, setCustomFonts] = useState<PosterFontDef[]>([]);
  const [projects, setProjects] = useState<SavedPosterProjectMeta[]>([]);
  const [projectsSource, setProjectsSource] = useState<'cloud' | 'local'>('cloud');
  const [activeProjectId, setActiveProjectId] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  const { setActivePage, entitlement, userProfile } = useFaiza();
  const isAdmin = Boolean(userProfile?.isAdmin);
  const studioAccess = useMemo(
    () => getEffectiveStudioAccess(entitlement, isAdmin),
    [entitlement, isAdmin]
  );
  const [upgradeModal, setUpgradeModal] = useState<{
    open: boolean;
    title: string;
    reason: string;
    recommendedCode?: string;
  }>({ open: false, title: '', reason: '' });
  const openUpgrade = useCallback(
    (title: string, reason: string, recommendedCode = 'PLAN_30D') => {
      setUpgradeModal({ open: true, title, reason, recommendedCode });
    },
    []
  );
  const tplPurchases = useTemplatePurchases();
  const [unlockModal, setUnlockModal] = useState<{
    open: boolean;
    templateName: string;
    pricing: TemplatePricingInfo | null;
  }>({ open: false, templateName: '', pricing: null });
  const isPosterTplUnlocked = useCallback(
    (index: number, tpl?: PosterTemplate) =>
      isAdmin ||
      index < studioAccess.posterMaxTemplates ||
      Boolean(tpl && tplPurchases.isOwned('poster', tpl.id)),
    [isAdmin, studioAccess.posterMaxTemplates, tplPurchases]
  );
  const openSingleTemplateUnlock = useCallback(
    (tpl: PosterTemplate, globalIndex: number) => {
      const pricing = resolveTemplatePricing({
        studio: 'poster',
        templateId: tpl.id,
        globalIndex,
        tags: tpl.tags,
        isCustom: tpl.isCustom,
      });
      setUnlockModal({
        open: true,
        templateName: tpl.name,
        pricing,
      });
    },
    []
  );
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [selectedRefIds, setSelectedRefIds] = useState<string[]>([]);
  const [plannerRefs, setPlannerRefs] = useState<DesignReferenceItem[]>([]);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [cutoutLayerId, setCutoutLayerId] = useState<string | null>(null);
  const [sampledTargetRgb, setSampledTargetRgb] = useState<[number, number, number] | null>(null);
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [customW, setCustomW] = useState(String(doc.width));
  const [customH, setCustomH] = useState(String(doc.height));
  const [pendingPlaceholderId, setPendingPlaceholderId] = useState<string | null>(null);

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const exportSurfaceRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Load saved cloud/local studio libraries after first paint so mobile opens instantly
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      void (async () => {
        const results = await Promise.allSettled([
          listCustomTemplates(),
          listPosterAssets(),
          listCustomFonts(),
          listPosterProjects(),
        ]);
        if (!active) return;
        const tpls = results[0].status === 'fulfilled' ? results[0].value : [];
        const savedAssets = results[1].status === 'fulfilled' ? results[1].value : [];
        const savedFonts = results[2].status === 'fulfilled' ? results[2].value : [];
        const savedProjects =
          results[3].status === 'fulfilled'
            ? results[3].value
            : { items: [], source: 'local' as const };
        startTransition(() => {
          setCustomTemplates(tpls);
          setAssets(savedAssets);
          setProjects(savedProjects.items);
          setProjectsSource(savedProjects.source);
        });

        const defs = savedFonts.map(mapSavedFontToDef);
        await Promise.allSettled(
          savedFonts.map((f) => registerCustomFontFace(f))
        );
        if (active) setCustomFonts(defs);
      })();
    }, 32);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  // Auto-fit zoom on initial load or canvas size change
  const fitToViewport = useCallback((targetW = doc.width, targetH = doc.height) => {
    const el = canvasHostRef.current;
    if (!el) return;
    const pad = window.innerWidth < 768 ? 36 : 80;
    const availW = Math.max(220, el.clientWidth - pad);
    const availH = Math.max(220, el.clientHeight - pad);
    const next = Math.min(availW / targetW, availH / targetH, 1);
    setZoom(Math.max(0.18, Number(next.toFixed(2))));
  }, [doc.height, doc.width]);

  useEffect(() => {
    const id = window.setTimeout(() => fitToViewport(doc.width, doc.height), 50);
    return () => window.clearTimeout(id);
  }, [doc.width, doc.height, topChromeHidden, fitToViewport]);

  const quickStripTemplates = useMemo(() => POSTER_TEMPLATES.slice(0, 14), []);

  // Keep canvas fitted across viewport resize, tablet rotation, and dock toggles
  useEffect(() => {
    const el = canvasHostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let timer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        fitToViewport(doc.width, doc.height);
      }, 90);
    });
    ro.observe(el);
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [doc.height, doc.width, fitToViewport]);

  // Safe debounced autosave draft in localStorage (strips heavy inline data URLs BEFORE stringify)
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const hasHeavyBg =
          doc.background.mode === 'image' &&
          Boolean(doc.background.imageUrl?.startsWith('data:')) &&
          (doc.background.imageUrl?.length || 0) > 40_000;
        const hasHeavyLayer = doc.layers.some(
          (l) => l.type === 'image' && l.src?.startsWith('data:') && l.src.length > 40_000
        );
        const docToSave: PosterDocument =
          hasHeavyBg || hasHeavyLayer
            ? {
                ...doc,
                background: hasHeavyBg
                  ? { ...doc.background, mode: 'solid', imageUrl: null }
                  : doc.background,
                layers: doc.layers.map((l) =>
                  l.type === 'image' && l.src?.startsWith('data:') && l.src.length > 40_000
                    ? { ...l, src: '' }
                    : l
                ),
              }
            : doc;
        const serialized = JSON.stringify(docToSave);
        if (serialized.length <= 1_200_000) {
          localStorage.setItem(AUTOSAVE_DRAFT_KEY, serialized);
        }
      } catch {
        // ignore storage quota
      }
    }, 1500);
    return () => window.clearTimeout(t);
  }, [doc]);

  const commitDocument = useCallback((next: PosterDocument, recordHistory = false) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setHistory((h) =>
      recordHistory ? pushHistory(h, stamped) : { ...h, present: stamped }
    );
  }, []);

  const appliedCaptionHandoffRef = useRef<Set<string>>(new Set());

  const applyCaptionHandoff = useCallback(
    (handoff: CaptionStudioHandoff) => {
      if (!handoff || !POSTER_STUDIO_HANDOFF_TARGETS.includes(handoff.target)) return;
      if (appliedCaptionHandoffRef.current.has(handoff.id)) return;
      appliedCaptionHandoffRef.current.add(handoff.id);
      clearPendingCaptionHandoff();

      const hasBangla = /[\u0980-\u09FF]/.test(handoff.text);
      const role: PosterTextRole = handoff.text.length <= 68 ? 'heading' : 'quote';
      const insertedId = generatePosterId('text');

      setHistory((h) => {
        const layer = createTextLayer(h.present, role, handoff.text);
        layer.id = insertedId;
        layer.name = `Caption • ${handoff.categoryLabel}`;
        layer.fontFamily = hasBangla ? 'Hind Siliguri' : 'Poppins';
        layer.fontSize =
          handoff.text.length <= 45
            ? Math.min(68, Math.round(h.present.width * 0.062))
            : handoff.text.length <= 120
              ? Math.min(48, Math.round(h.present.width * 0.044))
              : Math.min(36, Math.round(h.present.width * 0.034));
        layer.textAlign = 'center';
        layer.width = Math.round(Math.min(h.present.width * 0.82, 860));
        layer.height = Math.round(
          Math.max(120, Math.min(h.present.height * 0.45, Math.ceil(handoff.text.length / 24) * layer.fontSize * 1.45))
        );
        layer.x = Math.round((h.present.width - layer.width) / 2);
        layer.y = Math.round((h.present.height - layer.height) / 2);
        const next: PosterDocument = {
          ...h.present,
          updatedAt: new Date().toISOString(),
          layers: [...h.present.layers, layer],
        };
        return pushHistory(h, next);
      });

      setSelectedIds([insertedId]);
      setRightTab('properties');
      showNotice(`Inserted ${handoff.language} caption from ${handoff.categoryLabel}`);
    },
    [showNotice]
  );

  useEffect(() => {
    const pending = consumePendingCaptionHandoff(POSTER_STUDIO_HANDOFF_TARGETS);
    if (pending) {
      applyCaptionHandoff(pending);
    }
    return subscribeCaptionHandoff((handoff) => {
      applyCaptionHandoff(handoff);
    });
  }, [applyCaptionHandoff]);

  const pushHistorySnapshot = useCallback((snapshot: PosterDocument) => {
    setHistory((h) => ({
      past: [...h.past, cloneDocumentStructural(snapshot)].slice(-30),
      present: h.present,
      future: [],
    }));
  }, []);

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

  const selectedLayers = useMemo(
    () => doc.layers.filter((l) => selectedIds.includes(l.id)),
    [doc.layers, selectedIds]
  );
  const selectedTextLayer =
    selectedLayers.length === 1 && selectedLayers[0].type === 'text'
      ? (selectedLayers[0] as TextLayer)
      : null;
  const selectedImageLayer =
    selectedLayers.length === 1 && selectedLayers[0].type === 'image'
      ? (selectedLayers[0] as ImageLayer)
      : null;
  const cutoutLayer = useMemo(() => {
    if (!cutoutLayerId) return null;
    const found = doc.layers.find((l) => l.id === cutoutLayerId);
    return found && found.type === 'image' && (found as ImageLayer).src
      ? (found as ImageLayer)
      : null;
  }, [cutoutLayerId, doc.layers]);

  const handleDuplicateIds = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setHistory((h) => {
      let z = getNextZIndex(h.present.layers);
      const clones: PosterLayer[] = [];
      for (const id of ids) {
        const orig = h.present.layers.find((l) => l.id === id);
        if (!orig) continue;
        clones.push({
          ...cloneLayerStructural(orig),
          id: generatePosterId(orig.type),
          name: `${orig.name} Copy`,
          x: orig.x + 28,
          y: orig.y + 28,
          zIndex: z++,
        });
      }
      if (clones.length === 0) return h;
      setSelectedIds(clones.map((c) => c.id));
      return pushHistory(h, {
        ...h.present,
        layers: [...h.present.layers, ...clones],
        updatedAt: new Date().toISOString(),
      });
    });
  }, []);

  const handleDeleteIds = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setHistory((h) =>
      pushHistory(h, {
        ...h.present,
        layers: h.present.layers.filter((l) => !ids.includes(l.id)),
        updatedAt: new Date().toISOString(),
      })
    );
    setSelectedIds([]);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setHistory((h) => (e.shiftKey ? redoHistory(h) : undoHistory(h)));
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        setHistory((h) => redoHistory(h));
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateIds(selectedIds);
      } else if (mod && e.key.toLowerCase() === 'c' && selectedIds.length > 0) {
        setClipboard(doc.layers.filter((l) => selectedIds.includes(l.id)).map((l) => cloneLayerStructural(l)));
      } else if (mod && e.key.toLowerCase() === 'v' && clipboard.length > 0) {
        e.preventDefault();
        setHistory((h) => {
          let z = getNextZIndex(h.present.layers);
          const pasted = clipboard.map((c) => ({
            ...cloneLayerStructural(c),
            id: generatePosterId(c.type),
            x: c.x + 24,
            y: c.y + 24,
            zIndex: z++,
          }));
          setSelectedIds(pasted.map((p) => p.id));
          return pushHistory(h, {
            ...h.present,
            layers: [...h.present.layers, ...pasted],
            updatedAt: new Date().toISOString(),
          });
        });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        handleDeleteIds(selectedIds);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commitDocument(
          {
            ...doc,
            layers: doc.layers.map((l) =>
              selectedIds.includes(l.id) && !l.locked
                ? { ...l, x: l.x + dx, y: l.y + dy }
                : l
            ),
          },
          !e.repeat
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clipboard, commitDocument, doc, handleDeleteIds, handleDuplicateIds, selectedIds]);

  const handleSelectTemplate = (template: PosterTemplate) => {
    if (!template.isCustom) {
      const idx = POSTER_TEMPLATES.findIndex((t) => t.id === template.id);
      if (idx >= 0 && !isPosterTplUnlocked(idx, template)) {
        openSingleTemplateUnlock(template, idx);
        return;
      }
    }
    const next = createDocumentFromTemplate(template);
    commitDocument(next, true);
    setSelectedIds([]);
    setActiveProjectId(undefined);
    setCustomW(String(next.width));
    setCustomH(String(next.height));
    setPendingPlaceholderId(null);
    if (window.innerWidth < 1024) setMobileSheet(null);
    showNotice(`Loaded template "${template.name}"`);
  };

  const handleAddText = (role: PosterTextRole, initialText?: string) => {
    const layer = createTextLayer(doc, role, initialText);
    commitDocument({ ...doc, layers: [...doc.layers, layer] }, true);
    setSelectedIds([layer.id]);
  };

  const handleNewBlankCanvas = () => {
    const now = new Date().toISOString();
    const blank: PosterDocument = {
      id: generatePosterId('doc'),
      title: 'Untitled Poster',
      category: doc.category,
      width: doc.width,
      height: doc.height,
      background: {
        ...DEFAULT_BACKGROUND,
        mode: 'solid',
        color: '#0f172a',
        splitRightColor: null,
        splitRightWidthPct: 0,
      },
      layers: [],
      updatedAt: now,
    };
    const heading = createTextLayer(blank, 'heading', 'আপনার শিরোনাম এখানে লিখুন');
    heading.color = '#f8fafc';
    heading.textAlign = 'center';
    blank.layers = [heading];
    commitDocument(blank, true);
    setSelectedIds([heading.id]);
    setActiveProjectId(undefined);
    setPendingPlaceholderId(null);
    showNotice('Started a fresh blank canvas.');
  };

  const handleAddShape = (kind: ShapeElementKind) => {
    const layer = createShapeLayer(doc, kind);
    commitDocument({ ...doc, layers: [...doc.layers, layer] }, true);
    setSelectedIds([layer.id]);
  };

  const handleChangeBackground = (patch: Partial<PosterBackground>, record = false) => {
    commitDocument({ ...doc, background: { ...doc.background, ...patch } }, record);
  };

  const handleAddOrReplaceImage = (
    dataUrl: string,
    name: string,
    natW: number,
    natH: number,
    replaceLayerId?: string | null
  ) => {
    if (replaceLayerId) {
      updateLayer(
        replaceLayerId,
        {
          src: dataUrl,
          isCharacterPlaceholder: false,
          name,
        },
        true
      );
      setSelectedIds([replaceLayerId]);
      setPendingPlaceholderId(null);
      return;
    }
    const imgLayer = createImageLayer(doc, dataUrl, name, natW, natH, true);
    commitDocument({ ...doc, layers: [...doc.layers, imgLayer] }, true);
    setSelectedIds([imgLayer.id]);
  };

  const handleApplyFont = (family: string) => {
    if (selectedTextLayer) {
      updateLayer(selectedTextLayer.id, { fontFamily: family }, true);
      showNotice(`Applied font "${family}"`);
    } else {
      showNotice('Select a text layer on the canvas to apply this font.');
    }
  };

  const handleGroupToggle = () => {
    if (selectedLayers.length < 2) return;
    const allGroupedSame = selectedLayers.every(
      (l) => l.groupId && l.groupId === selectedLayers[0].groupId
    );
    const gid = allGroupedSame ? null : generatePosterId('grp');
    commitDocument(
      {
        ...doc,
        layers: doc.layers.map((l) =>
          selectedIds.includes(l.id) ? { ...l, groupId: gid } : l
        ),
      },
      true
    );
  };

  const handleApplySize = (w: number, h: number) => {
    const nw = clampCanvasDimension(w);
    const nh = clampCanvasDimension(h);
    const next = smartReflow
      ? smartReflowDocument(doc, nw, nh)
      : { ...doc, width: nw, height: nh };
    commitDocument(next, true);
    setCustomW(String(nw));
    setCustomH(String(nh));
    setSizeMenuOpen(false);
    fitToViewport(nw, nh);
    showNotice(smartReflow ? `Resized & auto-reflowed to ${nw}×${nh}` : `Resized canvas to ${nw}×${nh}`);
  };

  const handleQuickSave = async (titleOverride?: string) => {
    const thumb = surfaceRef.current
      ? await generateThumbnailDataUrl(surfaceRef.current, doc.width, doc.height)
      : null;
    const nextTitle = titleOverride || doc.title || 'Untitled Poster';
    const nextDoc = { ...doc, title: nextTitle };
    const res = await savePosterProject({
      id: titleOverride ? undefined : activeProjectId,
      title: nextTitle,
      category: doc.category,
      width: doc.width,
      height: doc.height,
      thumbnailDataUrl: thumb,
      documentJson: nextDoc,
    });
    setActiveProjectId(res.project.id);
    setProjectsSource(res.source);
    setProjects((prev) => [res.project, ...prev.filter((p) => p.id !== res.project.id)]);
    commitDocument(nextDoc, false);
    showNotice(
      res.source === 'cloud'
        ? `Saved "${nextTitle}" to Cloud SQL.`
        : `Saved "${nextTitle}" locally (sign in for cloud sync).`
    );
  };

  const handleSaveAsTemplate = async (name: string) => {
    const tpl: PosterTemplate = {
      id: generatePosterId('tpl'),
      name: name || doc.title || 'My Template',
      category: doc.category,
      subCategory: 'Custom',
      tags: ['custom', doc.category.toLowerCase()],
      width: doc.width,
      height: doc.height,
      layoutArchetype: 'custom',
      background: { ...doc.background },
      layers: doc.layers.map((l) => cloneLayerStructural(l)),
      isCustom: true,
    };
    const saved = await saveCustomTemplate(tpl);
    setCustomTemplates((prev) => [saved, ...prev]);
    showNotice(`Saved custom template "${saved.name}".`);
  };

  const handleExport = async (options: PosterExportOptions) => {
    if (options.scale > 1 && !studioAccess.hdExport) {
      openUpgrade(
        'HD Poster Export Locked',
        'Free Starter includes 1x PNG export. Upgrade to a 1-Day Pass (৳29) or higher for HD watermark-free downloads.',
        'PASS_1D'
      );
      throw new Error('HD export requires a 1-Day Pass or higher. Switch to 1x or upgrade.');
    }
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const safeOptions: PosterExportOptions =
      isMobile && options.scale > 2 ? { ...options, scale: 2 } : options;
    if (isMobile && options.scale > 2) {
      showNotice('Using 2x safe export on mobile to prevent memory crash.');
    }
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Poster canvas is not ready for export.');
    const result = await exportPosterNode(node, doc.width, doc.height, safeOptions);
    triggerDownload(result.dataUrl, result.filename);
    return { filename: result.filename, bytesEstimate: result.bytesEstimate };
  };

  const handleSaveToGallery = async (options: PosterExportOptions) => {
    if (options.scale > 1 && !studioAccess.hdExport) {
      openUpgrade(
        'HD Gallery Save Locked',
        'Upgrade to a 1-Day Pass (৳29) or higher for HD gallery saves.',
        'PASS_1D'
      );
      return { ok: false, method: 'failed' as const, message: 'Upgrade required for HD export.' };
    }
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Poster canvas is not ready.');
    const result = await exportPosterNode(node, doc.width, doc.height, options);
    const mime =
      options.format === 'jpeg' ? 'image/jpeg' : options.format === 'webp' ? 'image/webp' : 'image/png';
    return saveImageToGallery(result.dataUrl, result.filename, mime);
  };

  const handleShare = async (options: PosterExportOptions) => {
    if (options.scale > 1 && !studioAccess.hdExport) {
      openUpgrade(
        'HD Share Locked',
        'Upgrade to a 1-Day Pass (৳29) or higher for HD sharing.',
        'PASS_1D'
      );
      return { ok: false, method: 'failed' as const, message: 'Upgrade required for HD share.' };
    }
    const node = exportSurfaceRef.current || surfaceRef.current;
    if (!node) throw new Error('Poster canvas is not ready.');
    const result = await exportPosterNode(node, doc.width, doc.height, options);
    const mime =
      options.format === 'jpeg' ? 'image/jpeg' : options.format === 'webp' ? 'image/webp' : 'image/png';
    return shareImageExternal(result.dataUrl, result.filename, mime, doc.title || 'FAIZA Poster');
  };

  const handleToggleRef = (item: DesignReferenceItem) => {
    setSelectedRefIds((prev) => {
      if (prev.includes(item.id)) return prev.filter((id) => id !== item.id);
      if (prev.length >= 3) return [...prev.slice(1), item.id];
      return [...prev, item.id];
    });
  };

  const handleApplyReferences = (refs: DesignReferenceItem[]) => {
    if (refs.length === 0) return;
    const mixed = combineReferenceProfiles(refs);
    const nextLayers = doc.layers.map((layer) => {
      if (layer.type === 'text') {
        const t = layer as TextLayer;
        return {
          ...t,
          fontFamily: t.role === 'heading' || t.role === 'quote' ? mixed.bengaliFontStyle : t.fontFamily,
          color: t.role === 'heading' || t.role === 'quote' ? mixed.textColor : t.color,
          segments: t.segments.map((seg) =>
            seg.highlightColor
              ? { ...seg, highlightColor: mixed.accentColor }
              : seg
          ),
        };
      }
      if (layer.type === 'shape' && (layer.shapeKind === 'rect' || layer.shapeKind === 'ribbon-banner' || layer.shapeKind === 'divider-ornate')) {
        return { ...layer, fillColor: mixed.accentColor };
      }
      return layer;
    });
    commitDocument(
      {
        ...doc,
        background: {
          ...doc.background,
          mode: 'gradient',
          color: mixed.bgPrimary,
          gradient: `linear-gradient(145deg, ${mixed.bgPrimary} 0%, ${mixed.bgSecondary} 100%)`,
          splitRightColor: null,
        },
        layers: nextLayers,
      },
      true
    );
    showNotice(
      refs.length > 1
        ? `Mixed ${refs.length} reference styles onto canvas.`
        : `Applied "${refs[0].title}" style profile.`
    );
    if (window.innerWidth < 1024) setMobileSheet(null);
  };

  const leftNavItems: Array<{ id: LeftDockTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'references', label: 'Refs', icon: BookOpen },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'fonts', label: 'Fonts', icon: ALargeSmall },
    { id: 'uploads', label: 'Portraits', icon: ImagePlus },
    { id: 'backgrounds', label: 'Backdrop', icon: Palette },
    { id: 'elements', label: 'Elements', icon: Shapes },
  ];

  const renderLeftPanelContent = () => {
    switch (leftTab) {
      case 'templates':
        return (
          <TemplateGallery
            customTemplates={customTemplates}
            customFonts={customFonts}
            activeTemplateId={doc.sourceTemplateId}
            freeTemplateCount={studioAccess.posterMaxTemplates}
            isTemplateUnlocked={(idx, tpl) => isPosterTplUnlocked(idx, tpl)}
            isTemplateOwned={(tpl) => tplPurchases.isOwned('poster', tpl.id)}
            isTemplatePending={(tpl) => tplPurchases.isPending('poster', tpl.id)}
            onSelectTemplate={handleSelectTemplate}
            onLockedClick={(tpl, idx) => openSingleTemplateUnlock(tpl, idx)}
            onDeleteCustomTemplate={async (id) => {
              await deleteCustomTemplate(id);
              setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
            }}
          />
        );
      case 'references':
        return (
          <ReferenceLibraryPanel
            selectedIds={selectedRefIds}
            onToggleSelect={handleToggleRef}
            onApplyReference={handleApplyReferences}
            onOpenPlanner={(refs) => {
              if (!studioAccess.aiDesignAccess) {
                openUpgrade(
                  'AI Design Plan Locked',
                  'Upgrade to a 1-Day Pass (৳29) or higher to generate complete editable poster layouts with AI.',
                  'PASS_1D'
                );
                return;
              }
              setPlannerRefs(refs);
              setPlannerOpen(true);
            }}
            compact
          />
        );
      case 'text':
        return (
          <TextAndHighlightPanel
            selectedTextLayer={selectedTextLayer}
            onAddText={handleAddText}
            onUpdateTextLayer={(id, patch, rec) => updateLayer(id, patch, rec)}
          />
        );
      case 'fonts':
        return (
          <FontLibraryPanel
            customFonts={customFonts}
            selectedTextLayer={selectedTextLayer}
            onApplyFont={handleApplyFont}
            onUploadFont={async (payload) => {
              const saved = await uploadCustomFont(payload);
              await registerCustomFontFace(saved);
              setCustomFonts((prev) => [mapSavedFontToDef(saved), ...prev]);
              if (selectedTextLayer) {
                updateLayer(selectedTextLayer.id, { fontFamily: saved.familyName }, true);
              }
            }}
            onDeleteCustomFont={async (id) => {
              await deleteCustomFont(id);
              setCustomFonts((prev) => prev.filter((f) => f.id !== `custom-${id}`));
            }}
          />
        );
      case 'uploads':
        return (
          <CharacterAndUploadsPanel
            assets={assets}
            selectedImageLayer={selectedImageLayer}
            targetPlaceholderId={pendingPlaceholderId}
            onAddOrReplaceImage={handleAddOrReplaceImage}
            onSaveAsset={async (payload) => {
              const saved = await savePosterAsset(payload);
              setAssets((prev) => [saved, ...prev]);
            }}
            onDeleteAsset={async (id) => {
              await deletePosterAsset(id);
              setAssets((prev) => prev.filter((a) => a.id !== id));
            }}
            onUpdateImageLayer={(id, patch, rec) => updateLayer(id, patch, rec)}
            onOpenCutoutRefine={(layer) => setCutoutLayerId(layer.id)}
            sampledTargetRgb={sampledTargetRgb}
            onClearSampledRgb={() => setSampledTargetRgb(null)}
          />
        );
      case 'backgrounds':
        return (
          <BackgroundPanel
            background={doc.background}
            onChangeBackground={handleChangeBackground}
            onApplyPaletteTheme={(theme) => {
              commitDocument(applyPaletteThemeToDocument(doc, theme), true);
              showNotice(`Applied "${theme.name}" theme`);
            }}
          />
        );
      case 'elements':
        return <ElementLibraryPanel onAddShape={handleAddShape} />;
    }
  };

  const renderRightPanelContent = () => {
    switch (rightTab) {
      case 'properties':
        return (
          <PropertiesPanel
            selectedLayers={selectedLayers}
            canvasWidth={doc.width}
            canvasHeight={doc.height}
            onUpdateLayer={updateLayer}
            onDuplicateSelected={() => handleDuplicateIds(selectedIds)}
            onDeleteSelected={() => handleDeleteIds(selectedIds)}
            onGroupToggle={handleGroupToggle}
          />
        );
      case 'layers':
        return (
          <LayersPanel
            layers={doc.layers}
            selectedIds={selectedIds}
            onSelect={setSelectedIds}
            onUpdateLayer={updateLayer}
            onReorder={(id, dir) =>
              commitDocument({ ...doc, layers: reorderLayerZ(doc.layers, id, dir) }, true)
            }
            onDuplicate={(id) => handleDuplicateIds([id])}
            onDelete={(id) => handleDeleteIds([id])}
          />
        );
      case 'export':
        return (
          <ExportPanel
            defaultTitle={doc.title}
            width={doc.width}
            height={doc.height}
            transparentBackground={transparentExport}
            onTransparentBackgroundChange={setTransparentExport}
            onExport={handleExport}
            onCopyToClipboard={async (transparent) => {
              const node = exportSurfaceRef.current || surfaceRef.current;
              if (!node) throw new Error('Poster canvas is not ready.');
              await copyPosterToClipboard(node, doc.width, doc.height, transparent);
            }}
            onSaveToGallery={handleSaveToGallery}
            onShare={handleShare}
            onResizeCanvas={handleApplySize}
          />
        );
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full w-full min-h-0 bg-[#070911] text-slate-100 overflow-hidden">
      {/* Top Studio Toolbar (collapsible via Less/More for full poster view) */}
      {!topChromeHidden ? (
      <div className="h-12 shrink-0 border-b border-white/10 bg-[#0B0F1A] px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-20 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <input
            type="text"
            value={doc.title}
            onChange={(e) => commitDocument({ ...doc, title: e.target.value }, false)}
            aria-label="Poster project title"
            className="h-8 w-24 sm:w-44 lg:w-52 px-2 sm:px-2.5 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-white truncate focus:outline-none focus:border-rose-500"
          />

          <div className="flex items-center gap-0.5 border-l border-white/10 pl-1.5 shrink-0">
            <button
              type="button"
              onClick={handleNewBlankCanvas}
              title="Start Blank Canvas"
              className="hidden sm:flex h-8 px-2 rounded-lg hover:bg-white/10 text-slate-300 items-center gap-1 text-[11px] font-medium whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Blank</span>
            </button>
            <button
              type="button"
              onClick={() => setHistory((h) => undoHistory(h))}
              disabled={history.past.length === 0}
              aria-label="Undo"
              title={`Undo (Ctrl+Z) · ${history.past.length} steps`}
              className="h-8 w-8 rounded-lg hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHistory((h) => redoHistory(h))}
              disabled={history.future.length === 0}
              aria-label="Redo"
              title={`Redo (Ctrl+Shift+Z) · ${history.future.length} steps`}
              className="h-8 w-8 rounded-lg hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setSizeMenuOpen((o) => !o)}
              className="h-8 px-2.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 whitespace-nowrap tabular-nums"
            >
              {doc.width}×{doc.height}
            </button>
            {sizeMenuOpen && (
              <div className="absolute left-0 top-10 w-64 rounded-xl border border-white/15 bg-[#0F1422] shadow-2xl p-2 z-50 space-y-1.5">
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {CANVAS_SIZE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleApplySize(p.width, p.height)}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center justify-between text-xs text-slate-200"
                    >
                      <span>{p.label}</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {p.width}×{p.height}
                      </span>
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 px-1 py-1 text-[11px] text-slate-300 border-t border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smartReflow}
                    onChange={(e) => setSmartReflow(e.target.checked)}
                    className="accent-rose-500"
                  />
                  Smart Reflow layers on resize
                </label>
                <div className="border-t border-white/10 pt-2 flex gap-1.5 items-center">
                  <input
                    type="number"
                    value={customW}
                    onChange={(e) => setCustomW(e.target.value)}
                    className="w-16 h-7 px-1.5 rounded bg-black/40 border border-white/15 text-[11px]"
                    aria-label="Custom width"
                  />
                  <span className="text-slate-500 text-xs">×</span>
                  <input
                    type="number"
                    value={customH}
                    onChange={(e) => setCustomH(e.target.value)}
                    className="w-16 h-7 px-1.5 rounded bg-black/40 border border-white/15 text-[11px]"
                    aria-label="Custom height"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplySize(Number(customW), Number(customH))}
                    className="flex-1 h-7 rounded bg-rose-600 text-[11px] font-medium text-white"
                  >
                    Set
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Zoom + Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1 mr-1">
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle Grid"
              className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
                showGrid
                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                  : 'border-transparent hover:bg-white/10 text-slate-300'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSafeZone((s) => !s)}
              title="Toggle Social Safe Margin Guide"
              className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
                showSafeZone
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-transparent hover:bg-white/10 text-slate-300'
              }`}
            >
              <Frame className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSnapToGrid((s) => !s)}
              title="Snap to Grid"
              className={`h-8 px-2 rounded-lg text-[10px] font-medium border ${
                snapToGrid
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-transparent hover:bg-white/10 text-slate-400'
              }`}
            >
              Snap
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.18, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              className="h-8 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center"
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
              className="h-8 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('news-card-studio')}
            title="Open News Card Studio Pro"
            className="hidden sm:flex h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 items-center gap-1.5 whitespace-nowrap"
          >
            <Newspaper className="w-3.5 h-3.5 text-[#22FF88]" />
            <span className="hidden xl:inline">News Card</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!studioAccess.aiDesignAccess) {
                openUpgrade(
                  'AI Design Plan Locked',
                  'AI Plan builds structured multi-layer posters automatically. Upgrade to a 1-Day Pass (৳29) or higher.',
                  'PASS_1D'
                );
                return;
              }
              setPlannerRefs([]);
              setPlannerOpen(true);
            }}
            className="h-8 px-2.5 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-xs font-semibold text-[#22FF88] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Plan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!studioAccess.aiDesignAccess) {
                openUpgrade(
                  'AI Poster Generator Locked',
                  'Unlock instant AI Poster generation with a 1-Day Pass (৳29) or higher.',
                  'PASS_1D'
                );
                return;
              }
              setAiModalOpen(true);
            }}
            className="h-8 px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AI Poster</span>
          </button>

          <button
            type="button"
            onClick={() => setProjectsModalOpen(true)}
            title="Projects & Templates"
            className="h-8 px-2.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Projects</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickSave()}
            title="Save Project"
            className="h-8 px-2.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => setTopChromeHidden(true)}
            title="Hide top bar for full poster view"
            aria-label="Less"
            className="h-8 px-2 rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-bold text-amber-200 flex items-center gap-1 whitespace-nowrap"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Less</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('export');
              if (window.innerWidth < 1024) setMobileSheet('right');
            }}
            className="h-8 px-2.5 sm:px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>
      ) : (
        <div className="shrink-0 h-8 px-2.5 bg-[#0B0F1A]/95 border-b border-white/10 flex items-center justify-between gap-2 z-20">
          <span className="text-[11px] font-semibold text-slate-300 truncate">
            Full Poster Preview · {doc.width}×{doc.height}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => fitToViewport()}
              className="h-6 px-2 rounded-md bg-white/10 text-[10px] font-medium text-slate-200"
            >
              Fit
            </button>
            <button
              type="button"
              onClick={() => setTopChromeHidden(false)}
              className="h-6 px-2.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <ChevronDown className="w-3 h-3" />
              More
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Left Icon Rail */}
        <aside className="hidden lg:flex w-16 shrink-0 flex-col items-center gap-1 py-2 border-r border-white/10 bg-[#0A0E18]">
          {leftNavItems.map(({ id, label, icon: Icon }) => {
            const active = leftTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`w-13 h-13 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium">{label}</span>
              </button>
            );
          })}
        </aside>

        {/* Desktop Left Panel Drawer */}
        <aside className="hidden lg:flex w-68 xl:w-80 shrink-0 flex-col border-r border-white/10 bg-[#0D111C] min-h-0 overflow-hidden">
          {renderLeftPanelContent()}
        </aside>

        {/* Center Interactive Canvas */}
        <div ref={canvasHostRef} className="flex-1 min-w-0 min-h-0 relative flex flex-col">
          {/* Compact Quick Format Resize & Canvas Aids Strip (mobile + desktop) */}
          {!topChromeHidden && (
          <div className="shrink-0 h-9 px-2.5 border-b border-white/10 bg-[#0A0E18]/90 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar z-10">
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-mono text-slate-400 mr-1">
                {doc.width}×{doc.height}
              </span>
              {(
                [
                  ['1:1', 1080, 1080],
                  ['4:5', 1080, 1350],
                  ['9:16', 1080, 1920],
                  ['16:9', 1280, 720],
                ] as const
              ).map(([label, w, h]) => {
                const active = doc.width === w && doc.height === h;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleApplySize(w, h)}
                    className={`h-6 px-2 rounded text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'text-slate-400 hover:text-white hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1 shrink-0 lg:hidden">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                aria-label="Toggle grid"
                className={`h-6 w-6 rounded flex items-center justify-center ${
                  showGrid ? 'bg-rose-500/20 text-rose-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowSafeZone((s) => !s)}
                aria-label="Toggle safe zone"
                className={`h-6 w-6 rounded flex items-center justify-center ${
                  showSafeZone ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Frame className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fitToViewport()}
                className="h-6 px-2 rounded bg-white/5 hover:bg-white/10 text-[10px] font-medium text-slate-200 tabular-nums"
              >
                Fit {Math.round(zoom * 100)}%
              </button>
            </div>
          </div>
          )}

          {/* Mobile / Tablet Live Quick Template Strip (templates immediately visible!) */}
          {!topChromeHidden && (
            <div className="lg:hidden shrink-0 border-b border-white/10 bg-[#0B0F1A]/95 px-2 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar z-10">
              <button
                type="button"
                onClick={() => {
                  setLeftTab('templates');
                  setMobileSheet('left');
                }}
                className="shrink-0 h-[76px] w-[72px] rounded-xl border border-amber-400/45 bg-gradient-to-b from-amber-500/20 to-amber-500/5 px-1.5 flex flex-col items-center justify-center gap-1 text-amber-200"
              >
                <LayoutTemplate className="w-4 h-4" />
                <span className="text-[10px] font-bold leading-tight text-center">
                  All {POSTER_TEMPLATES.length + customTemplates.length}
                </span>
              </button>
              {quickStripTemplates.map((tpl, idx) => {
                const pr = resolveTemplatePricing({
                  studio: 'poster',
                  templateId: tpl.id,
                  globalIndex: idx,
                  tags: tpl.tags,
                });
                const owned = tplPurchases.isOwned('poster', tpl.id);
                const unlocked = isPosterTplUnlocked(idx, tpl);
                const active = doc.sourceTemplateId === tpl.id;
                const sc = Math.min(68 / Math.max(1, tpl.width), 74 / Math.max(1, tpl.height));
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      if (!unlocked) {
                        openSingleTemplateUnlock(tpl, idx);
                        return;
                      }
                      handleSelectTemplate(tpl);
                    }}
                    className={`relative shrink-0 w-[68px] h-[76px] rounded-xl overflow-hidden border bg-black/50 transition ${
                      active
                        ? 'border-rose-400 ring-2 ring-rose-500/50'
                        : !pr.isFree
                          ? 'border-amber-400/45'
                          : 'border-white/15'
                    }`}
                    title={tpl.name}
                  >
                    <div className="w-full h-full flex items-center justify-center overflow-hidden">
                      <div
                        style={{
                          width: `${tpl.width}px`,
                          height: `${tpl.height}px`,
                          transform: `scale(${sc})`,
                          transformOrigin: 'center center',
                          pointerEvents: 'none',
                          flexShrink: 0,
                        }}
                      >
                        <PosterRenderSurface
                          width={tpl.width}
                          height={tpl.height}
                          background={tpl.background}
                          layers={tpl.layers}
                          customFonts={customFonts}
                          exportMode
                          thumbnailMode
                        />
                      </div>
                    </div>
                    <div className="absolute top-1 left-1 pointer-events-none z-10">
                      <GoldTierBadge
                        variant={owned ? 'owned' : pr.isFree ? 'free' : pr.isPro ? 'pro' : 'paid'}
                        label={owned ? 'OWN' : pr.isFree ? 'FREE' : pr.isPro ? 'PRO' : 'PAID'}
                        showPrice={false}
                        size="xs"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <PosterCanvas
            document={doc}
            customFonts={customFonts}
            selectedIds={selectedIds}
            zoom={zoom}
            snapToGrid={snapToGrid}
            showGrid={showGrid}
            showSafeZone={showSafeZone}
            surfaceRef={surfaceRef}
            onSelect={setSelectedIds}
            onUpdateLayer={updateLayer}
            onCommitDocument={(next) => commitDocument(next, false)}
            onPushHistorySnapshot={pushHistorySnapshot}
            onZoomChange={setZoom}
            onPlaceholderClick={(layer) => {
              setPendingPlaceholderId(layer.id);
              setLeftTab('uploads');
              if (window.innerWidth < 1024) setMobileSheet('left');
              showNotice('Upload a portrait photo to fill this cutout frame.');
            }}
            floatingBar={
              <FloatingSelectionBar
                layer={selectedLayers.length === 1 ? selectedLayers[0] : null}
                selectedCount={selectedLayers.length}
                onUpdate={updateLayer}
                onReorder={(id, dir) =>
                  commitDocument({ ...doc, layers: reorderLayerZ(doc.layers, id, dir) }, true)
                }
                onCenterH={(layer) =>
                  updateLayer(
                    layer.id,
                    { x: Math.round((doc.width - layer.width) / 2) },
                    true
                  )
                }
                onDuplicate={() => handleDuplicateIds(selectedIds)}
                onDelete={() => handleDeleteIds(selectedIds)}
                onOpenCutoutRefine={(layer) => setCutoutLayerId(layer.id)}
              />
            }
          />

          {/* Toast Feedback */}
          {toast && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0F172A]/95 border border-white/15 text-xs font-medium text-slate-100 shadow-2xl z-30 whitespace-nowrap">
              {toast}
            </div>
          )}
        </div>

        {/* Desktop Right Inspector */}
        <aside className="hidden lg:flex w-64 xl:w-76 shrink-0 flex-col border-l border-white/10 bg-[#0D111C] min-h-0 overflow-hidden">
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
                    ? 'border-rose-500 text-white bg-white/[0.03]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">{renderRightPanelContent()}</div>
        </aside>

        {/* Mobile Bottom Sheet Drawer */}
        {mobileSheet && (
          <>
            <button
              type="button"
              aria-label="Close panel backdrop"
              onClick={() => setMobileSheet(null)}
              className="lg:hidden absolute inset-0 bg-black/50 z-30"
            />
            <div className="lg:hidden absolute inset-x-0 bottom-0 top-2 bg-[#0D111C] border-t border-white/15 z-40 flex flex-col shadow-2xl rounded-t-2xl overflow-hidden">
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {mobileSheet === 'left'
                  ? leftNavItems.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setLeftTab(id)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                          leftTab === id ? 'bg-rose-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    ))
                  : (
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
                        className={`h-8 px-3 rounded-lg text-xs font-medium ${
                          rightTab === id ? 'bg-rose-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
              </div>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                aria-label="Close panel"
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {mobileSheet === 'left' ? renderLeftPanelContent() : renderRightPanelContent()}
            </div>
            </div>
          </>
        )}
      </div>

      {/* Mobile Bottom Tool Dock */}
      <div className="lg:hidden h-14 shrink-0 border-t border-white/10 bg-[#0B0F1A] grid grid-cols-6 gap-0.5 px-1 z-30">
        {[
          { id: 'templates' as LeftDockTab, label: 'Templates', icon: LayoutTemplate },
          { id: 'references' as LeftDockTab, label: 'Refs', icon: BookOpen },
          { id: 'text' as LeftDockTab, label: 'Text', icon: Type },
          { id: 'uploads' as LeftDockTab, label: 'Photo', icon: ImagePlus },
          { id: 'backgrounds' as LeftDockTab, label: 'BG', icon: Palette },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setLeftTab(id);
              setMobileSheet('left');
            }}
            className="flex flex-col items-center justify-center gap-0.5 text-slate-300 active:text-rose-400 min-h-[44px]"
          >
            <Icon className="w-4 h-4" />
            <span className="text-[10px]">{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setRightTab('properties');
            setMobileSheet('right');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-rose-300 min-h-[44px]"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="text-[10px]">Edit</span>
        </button>
      </div>

      {/* Lazily Mounted Clean Export Surface (saves mobile RAM when not exporting) */}
      {rightTab === 'export' && (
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
      )}

      <PlanUpgradeModal
        open={upgradeModal.open}
        onClose={() => setUpgradeModal((m) => ({ ...m, open: false }))}
        onOpenBilling={() => setActivePage('billing')}
        featureTitle={upgradeModal.title}
        reason={upgradeModal.reason}
        currentPlanCode={studioAccess.planCode}
        recommendedCode={upgradeModal.recommendedCode}
      />

      <TemplateUnlockModal
        open={unlockModal.open}
        onClose={() => setUnlockModal((m) => ({ ...m, open: false }))}
        onOpenBilling={() => {
          setUnlockModal((m) => ({ ...m, open: false }));
          setActivePage('billing');
        }}
        templateName={unlockModal.templateName}
        pricing={unlockModal.pricing}
        currentPlanCode={studioAccess.planCode}
        isOwned={Boolean(
          unlockModal.pricing &&
            tplPurchases.isOwned(unlockModal.pricing.studio, unlockModal.pricing.templateId)
        )}
        isPending={Boolean(
          unlockModal.pricing &&
            tplPurchases.isPending(unlockModal.pricing.studio, unlockModal.pricing.templateId)
        )}
        onOrderSubmitted={(studio, id) => {
          tplPurchases.markPending(studio, id);
          showNotice('Order submitted! Admin verification pending.');
        }}
      />

      <AiPosterModal
        open={aiModalOpen}
        width={doc.width}
        height={doc.height}
        onClose={() => setAiModalOpen(false)}
        onGenerated={(tpl) => {
          handleSelectTemplate(tpl);
          showNotice('Generated editable AI poster layout!');
        }}
      />

      <ProjectManagerModal
        open={projectsModalOpen}
        projects={projects}
        source={projectsSource}
        currentTitle={doc.title}
        onClose={() => setProjectsModalOpen(false)}
        onOpenProject={(p) => {
          if (p.documentJson) {
            commitDocument(p.documentJson, true);
            setActiveProjectId(p.id);
            setSelectedIds([]);
            showNotice(`Opened "${p.title}"`);
          }
        }}
        onDuplicateProject={async (p) => {
          const res = await duplicatePosterProject(p);
          setProjects((prev) => [res.project, ...prev]);
          showNotice(`Duplicated "${p.title}"`);
        }}
        onDeleteProject={async (id) => {
          await deletePosterProject(id);
          setProjects((prev) => prev.filter((p) => p.id !== id));
          if (activeProjectId === id) setActiveProjectId(undefined);
        }}
        onSaveAsNew={handleQuickSave}
        onSaveAsTemplate={handleSaveAsTemplate}
      />

      <CutoutRefineModal
        open={Boolean(cutoutLayer)}
        src={cutoutLayer?.src || ''}
        onClose={() => setCutoutLayerId(null)}
        onApply={(dataUrl) => {
          if (cutoutLayer) {
            updateLayer(cutoutLayer.id, { src: dataUrl, hasCutoutApplied: true }, true);
            showNotice('Applied refined cutout to poster.');
          }
        }}
        onPickTargetColor={(rgb) => {
          setSampledTargetRgb(rgb);
          showNotice('Sampled background color — click Auto Cutout to apply.');
        }}
      />

      <DesignPlannerModal
        open={plannerOpen}
        mode="poster"
        selectedReferences={plannerRefs}
        defaultWidth={doc.width}
        defaultHeight={doc.height}
        onClose={() => setPlannerOpen(false)}
        onApplyDocument={(nextDoc) => {
          commitDocument(nextDoc, true);
          setSelectedIds([]);
          setActiveProjectId(undefined);
          setCustomW(String(nextDoc.width));
          setCustomH(String(nextDoc.height));
          showNotice('Built editable layers from 10-step AI Design Plan.');
        }}
      />
    </div>
  );
};
