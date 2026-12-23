import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  Layers,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Redo2,
  RotateCcw,
  Share2,
  Sliders,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { AdvancedEffectsPanel } from '../../components/RetroSms/AdvancedEffectsPanel.tsx';
import { ExportPanel } from '../../components/RetroSms/ExportPanel.tsx';
import { GradientEditor } from '../../components/RetroSms/GradientEditor.tsx';
import { ImageUploadPanel } from '../../components/RetroSms/ImageUploadPanel.tsx';
import { LayerManager } from '../../components/RetroSms/LayerManager.tsx';
import { PresetGallery } from '../../components/RetroSms/PresetGallery.tsx';
import { RetroScreenPreview } from '../../components/RetroSms/RetroScreenPreview.tsx';
import { StatusBarEditor } from '../../components/RetroSms/StatusBarEditor.tsx';
import { TextEditorPanel } from '../../components/RetroSms/TextEditorPanel.tsx';
import {
  applyTemplateToDesign,
  cloneDesign,
  DEFAULT_RETRO_DESIGN,
  RETRO_THEME_PRESETS,
} from '../../constants/retroSmsPresets.ts';
import {
  canShareImageFiles,
  exportRetroSmsImage,
  formatFileSize,
  shareExportedImage,
  triggerBlobDownload,
  type RetroExportResult,
} from '../../services/retroSmsExport.ts';
import {
  deleteSavedDesign,
  loadAutosavedDesign,
  loadSavedDesigns,
  persistAutosavedDesign,
  saveNamedDesign,
} from '../../services/retroSmsStorage.ts';
import type {
  RetroExportSettings,
  RetroLayerId,
  RetroSmsDesign,
  RetroTemplatePreset,
  SavedRetroDesign,
} from '../../types/retroSms.ts';

type LeftTab = 'text' | 'color' | 'image' | 'status' | 'fx';
type RightTab = 'presets' | 'layers' | 'export';
type MobileTab = LeftTab | 'presets' | 'layers' | 'export';

const MAX_HISTORY = 40;

export const RetroSmsStudioPage: React.FC = () => {
  const [design, setDesign] = useState<RetroSmsDesign>(() => loadAutosavedDesign());
  const [past, setPast] = useState<RetroSmsDesign[]>([]);
  const [future, setFuture] = useState<RetroSmsDesign[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<SavedRetroDesign[]>(() => loadSavedDesigns());

  const [leftTab, setLeftTab] = useState<LeftTab>('text');
  const [rightTab, setRightTab] = useState<RightTab>('presets');
  const [mobileTab, setMobileTab] = useState<MobileTab | null>('text');
  const [mobilePreviewVisible, setMobilePreviewVisible] = useState(true);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  const [exportSettings, setExportSettings] = useState<RetroExportSettings>({
    format: 'png',
    scope: 'framed',
    preset: 'high',
    customWidth: 1080,
    customHeight: 1920,
    jpgQuality: 0.94,
  });
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedResult, setExportedResult] = useState<RetroExportResult | null>(null);
  const [sharingExport, setSharingExport] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 }
  );

  const frameRef = useRef<HTMLDivElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const historyDebounceRef = useRef<number | null>(null);
  const pendingSnapshotRef = useRef<RetroSmsDesign | null>(null);
  const exportedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    exportedUrlRef.current = exportedResult?.previewUrl ?? null;
  }, [exportedResult]);

  useEffect(() => {
    return () => {
      if (exportedUrlRef.current) {
        URL.revokeObjectURL(exportedUrlRef.current);
      }
    };
  }, []);

  const closeExportModal = useCallback(() => {
    setExportedResult((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    const onResize = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Autosave current design locally
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistAutosavedDesign(design);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [design]);

  const commitChange = useCallback(
    (updater: (prev: RetroSmsDesign) => RetroSmsDesign, immediate = false) => {
      setDesign((prev) => {
        const next = updater(prev);
        if (immediate) {
          if (historyDebounceRef.current) {
            window.clearTimeout(historyDebounceRef.current);
            historyDebounceRef.current = null;
          }
          pendingSnapshotRef.current = null;
          setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneDesign(prev)]);
          setFuture([]);
        } else {
          if (!pendingSnapshotRef.current) {
            pendingSnapshotRef.current = cloneDesign(prev);
          }
          if (historyDebounceRef.current) {
            window.clearTimeout(historyDebounceRef.current);
          }
          historyDebounceRef.current = window.setTimeout(() => {
            if (pendingSnapshotRef.current) {
              const snap = pendingSnapshotRef.current;
              setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), snap]);
              setFuture([]);
              pendingSnapshotRef.current = null;
            }
          }, 300);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setFuture((f) => [cloneDesign(design), ...f.slice(0, MAX_HISTORY - 1)]);
    setPast((p) => p.slice(0, -1));
    setDesign(cloneDesign(previous));
  }, [design, past]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), cloneDesign(design)]);
    setFuture((f) => f.slice(1));
    setDesign(cloneDesign(next));
  }, [design, future]);

  // Keyboard shortcuts for Undo / Redo / Close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exportedResult) {
          closeExportModal();
          return;
        }
        if (fullscreenPreview) {
          setFullscreenPreview(false);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isEditable) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeExportModal, exportedResult, fullscreenPreview, handleRedo, handleUndo]);

  const handleSelectTheme = (themeId: string) => {
    const preset = RETRO_THEME_PRESETS.find((t) => t.id === themeId);
    if (!preset) return;
    commitChange(
      (prev) => ({
        ...prev,
        background: { ...preset.background, themeId: preset.id },
        text: { ...prev.text, color: preset.textColor },
        footer: { ...prev.footer, signatureColor: preset.textColor },
        statusBar: { ...prev.statusBar, iconColor: preset.textColor },
      }),
      true
    );
  };

  const handleSelectTemplate = (template: RetroTemplatePreset) => {
    commitChange((prev) => applyTemplateToDesign(prev, template), true);
  };

  const handleToggleLayer = (layer: RetroLayerId) => {
    commitChange((prev) => {
      switch (layer) {
        case 'statusbar':
          return { ...prev, statusBar: { ...prev.statusBar, visible: !prev.statusBar.visible } };
        case 'message':
          return { ...prev, text: { ...prev.text, visible: !prev.text.visible } };
        case 'image':
          return prev.image
            ? { ...prev, image: { ...prev.image, visible: !prev.image.visible } }
            : prev;
        case 'footer':
          return { ...prev, footer: { ...prev.footer, visible: !prev.footer.visible } };
        case 'effects':
          return { ...prev, effects: { ...prev.effects, visible: !prev.effects.visible } };
        default:
          return prev;
      }
    }, true);
  };

  const handleReset = () => {
    commitChange(() => cloneDesign(DEFAULT_RETRO_DESIGN), true);
    setSaveToast('Reset to Classic Orange Nokia');
    window.setTimeout(() => setSaveToast(null), 2200);
  };

  const handleSaveDesign = (name: string) => {
    const result = saveNamedDesign(name, design);
    setSavedDesigns(result.items);
    if (result.ok) {
      setSaveToast(`Saved "${name}"`);
    } else {
      setSaveToast(result.error || 'Could not save design.');
    }
    window.setTimeout(() => setSaveToast(null), 2600);
  };

  const handleLoadDesign = (saved: SavedRetroDesign) => {
    commitChange(() => cloneDesign(saved.design), true);
    setSaveToast(`Loaded "${saved.name}"`);
    window.setTimeout(() => setSaveToast(null), 2200);
  };

  const handleDeleteDesign = (id: string) => {
    setSavedDesigns(deleteSavedDesign(id));
  };

  const handleExport = async () => {
    const targetNode =
      exportSettings.scope === 'screen' ? screenRef.current : frameRef.current;
    setExporting(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const result = await exportRetroSmsImage({
        targetNode,
        design,
        designName: design.name,
        backdropColor: design.effects.backdropColor || '#000000',
        settings: exportSettings,
      });
      setExportedResult((prev) => {
        if (prev?.previewUrl) {
          URL.revokeObjectURL(prev.previewUrl);
        }
        return result;
      });
      setExportMessage(
        result.autoDownloaded
          ? `Downloaded ${result.filename} (${formatFileSize(result.byteSize)})`
          : `Image ready — tap Share or Download below`
      );
      window.setTimeout(() => setExportMessage(null), 5000);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Export failed. Try lowering custom dimensions.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadAgain = () => {
    if (!exportedResult) return;
    const ok = triggerBlobDownload(exportedResult.blob, exportedResult.filename);
    if (ok) {
      setExportMessage(`Download started: ${exportedResult.filename}`);
      setExportError(null);
      window.setTimeout(() => setExportMessage(null), 4000);
    } else {
      setExportError('Direct download blocked here. Use Share / Save or long-press the image.');
    }
  };

  const handleShareExport = async () => {
    if (!exportedResult) return;
    setSharingExport(true);
    setExportError(null);
    try {
      const outcome = await shareExportedImage(
        exportedResult.blob,
        exportedResult.filename,
        exportedResult.mimeType
      );
      if (outcome.shared) {
        setExportMessage(`Shared ${exportedResult.filename}`);
        window.setTimeout(() => setExportMessage(null), 4000);
      } else if (!outcome.supported) {
        setExportError('Share menu unavailable here. Use Download File or long-press the image.');
      } else if (!outcome.cancelled) {
        setExportError('Could not open share menu. Long-press the image to save.');
      }
    } finally {
      setSharingExport(false);
    }
  };

  // Compute exact viewport-aware scale (both width & height) so screen is never clipped or causing scrollbars
  const framePad = design.effects.blackBackdrop ? 64 : 0;
  const totalW = design.effects.screenWidth + framePad;
  const totalH = design.effects.screenHeight + framePad;
  const ambientGlowColor = design.background.color2 || design.background.color1 || '#FF9500';

  const visualScale = useMemo(() => {
    if (viewport.width < 640) {
      const maxW = Math.max(220, viewport.width - 36);
      const maxH = Math.max(220, Math.min(340, viewport.height * 0.42));
      return Math.min(1, maxW / totalW, maxH / totalH);
    }
    if (viewport.width < 1024) {
      const maxW = Math.max(280, viewport.width - 72);
      const maxH = Math.max(260, Math.min(420, viewport.height * 0.48));
      return Math.min(1, maxW / totalW, maxH / totalH);
    }
    const colW = viewport.width < 1380 ? viewport.width - 700 : viewport.width - 740;
    const availW = Math.max(260, colW);
    const availH = Math.max(280, viewport.height - 210);
    return Math.min(1.06, Math.max(0.5, Math.min(availW / totalW, availH / totalH)));
  }, [totalH, totalW, viewport.height, viewport.width]);

  const fullscreenScale = useMemo(() => {
    const availW = Math.max(240, viewport.width - 48);
    const availH = Math.max(240, viewport.height - 140);
    return Math.min(1.35, Math.max(0.45, Math.min(availW / totalW, availH / totalH)));
  }, [totalH, totalW, viewport.height, viewport.width]);

  const leftTabs: Array<{ id: LeftTab; label: string; icon: typeof Type }> = [
    { id: 'text', label: 'Text', icon: Type },
    { id: 'color', label: 'Colors', icon: Palette },
    { id: 'image', label: 'Image', icon: ImageIcon },
    { id: 'status', label: 'Bar', icon: Monitor },
    { id: 'fx', label: 'Effects', icon: Sliders },
  ];

  const mobileTabs: Array<{ id: MobileTab; label: string; icon: typeof Type }> = [
    { id: 'text', label: 'Text', icon: Type },
    { id: 'color', label: 'Colors', icon: Palette },
    { id: 'image', label: 'Image', icon: ImageIcon },
    { id: 'status', label: 'Bar', icon: Monitor },
    { id: 'fx', label: 'Effects', icon: Sliders },
    { id: 'presets', label: 'Presets', icon: LayoutGrid },
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'export', label: 'Export', icon: Download },
  ];

  const renderLeftContent = (tab: LeftTab) => {
    switch (tab) {
      case 'text':
        return (
          <TextEditorPanel
            text={design.text}
            footer={design.footer}
            onTextChange={(patch) => commitChange((p) => ({ ...p, text: { ...p.text, ...patch } }))}
            onFooterChange={(patch) =>
              commitChange((p) => ({ ...p, footer: { ...p.footer, ...patch } }))
            }
          />
        );
      case 'color':
        return (
          <GradientEditor
            background={design.background}
            onChange={(patch) =>
              commitChange((p) => ({ ...p, background: { ...p.background, ...patch } }))
            }
            onSelectTheme={handleSelectTheme}
          />
        );
      case 'image':
        return (
          <ImageUploadPanel
            image={design.image}
            onChange={(nextImg) => commitChange((p) => ({ ...p, image: nextImg }), true)}
          />
        );
      case 'status':
        return (
          <StatusBarEditor
            statusBar={design.statusBar}
            onChange={(patch) =>
              commitChange((p) => ({ ...p, statusBar: { ...p.statusBar, ...patch } }))
            }
          />
        );
      case 'fx':
        return (
          <AdvancedEffectsPanel
            effects={design.effects}
            onChange={(patch) =>
              commitChange((p) => ({ ...p, effects: { ...p.effects, ...patch } }))
            }
          />
        );
    }
  };

  const renderExportPanel = () => (
    <ExportPanel
      design={design}
      exportSettings={exportSettings}
      onExportSettingsChange={(patch) => setExportSettings((s) => ({ ...s, ...patch }))}
      onExport={handleExport}
      exporting={exporting}
      exportMessage={exportMessage}
      exportError={exportError}
      savedDesigns={savedDesigns}
      onSaveDesign={handleSaveDesign}
      onLoadDesign={handleLoadDesign}
      onDeleteDesign={handleDeleteDesign}
    />
  );

  return (
    <div className="flex-1 h-full min-h-0 flex flex-col bg-[#08080A] text-neutral-100 overflow-hidden">
      {/* Studio Toolbar (Refined 1-line obsidian chrome) */}
      <div className="shrink-0 h-14 px-3 sm:px-5 border-b border-white/[0.08] bg-[#101014]/95 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3 z-20">
        <div className="min-w-0 flex items-center gap-2.5">
          <span
            className="w-2.5 h-2.5 rounded-sm shrink-0 shadow-[0_0_10px_#FF9900]"
            style={{ backgroundColor: ambientGlowColor }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex items-baseline gap-2">
            <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate whitespace-nowrap tracking-tight">
              Retro SMS Studio
            </h1>
            <span className="hidden md:inline text-[11px] text-neutral-500 whitespace-nowrap">
              by Faisal Ahmed
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {saveToast && (
            <span className="hidden md:inline text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-md whitespace-nowrap">
              {saveToast}
            </span>
          )}
          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 disabled:opacity-30 transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 disabled:opacity-30 transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset design"
            title="Reset to Classic Orange Nokia"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSaveDesign(design.name)}
            aria-label="Quick save design"
            title="Save snapshot locally"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-white/10 bg-white/[0.02] text-xs font-medium text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 whitespace-nowrap transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#FF9900]" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreenPreview(true)}
            aria-label="Full-screen preview"
            title="Full-screen preview"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-[36px] rounded-lg bg-[#FF9900] hover:bg-[#FFA726] text-black text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 shadow-[0_0_20px_rgba(255,153,0,0.2)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{exporting ? 'Exporting...' : 'Export'}</span>
          </button>
        </div>
      </div>

      {/* DESKTOP 3-COLUMN STUDIO (Strict grid-rows minmax(0,1fr) so sidebars scroll cleanly end-to-end) */}
      <div className="hidden lg:grid lg:grid-cols-[340px_minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)] flex-1 h-full min-h-0 overflow-hidden">
        {/* LEFT EDITOR PANEL */}
        <aside className="flex flex-col h-full min-h-0 overflow-hidden border-r border-white/[0.08] bg-[#111115]">
          <div className="shrink-0 grid grid-cols-5 gap-1 p-2 border-b border-white/[0.08] bg-[#0E0E12]">
            {leftTabs.map((t) => {
              const Icon = t.icon;
              const active = leftTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition-all ${
                    active
                      ? 'bg-[#FF9900]/16 text-[#FFB340] ring-1 ring-[#FF9900]/40'
                      : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 pb-12 touch-pan-y">
            {renderLeftContent(leftTab)}
          </div>
        </aside>

        {/* CENTER LIVE RETRO SCREEN STAGE */}
        <section className="relative flex flex-col items-center justify-center h-full min-w-0 min-h-0 overflow-hidden bg-[#060608] p-6">
          {/* Subtle live ambient glow matching the active LCD backlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20 transition-colors duration-300"
            style={{
              background: `radial-gradient(ellipse 52% 48% at 50% 48%, ${ambientGlowColor}55 0%, transparent 72%)`,
            }}
          />
          <div className="relative z-10 flex-1 w-full flex items-center justify-center min-h-0">
            <RetroScreenPreview
              design={design}
              frameRef={viewport.width >= 1024 ? frameRef : undefined}
              screenRef={viewport.width >= 1024 ? screenRef : undefined}
              visualScale={visualScale}
            />
          </div>
          <div className="relative z-10 shrink-0 pt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-neutral-500 tabular-nums">
            <span className="text-neutral-300 font-medium">{design.name}</span>
            <span aria-hidden="true">·</span>
            <span>
              {design.effects.screenWidth} × {design.effects.screenHeight}px
            </span>
            <span aria-hidden="true">·</span>
            <span>Zoom {Math.round(visualScale * 100)}%</span>
            <span aria-hidden="true">·</span>
            <span>Ctrl+Z Undo</span>
          </div>
        </section>

        {/* RIGHT PANEL: PRESETS / LAYERS / EXPORT */}
        <aside className="flex flex-col h-full min-h-0 overflow-hidden border-l border-white/[0.08] bg-[#111115]">
          <div className="shrink-0 grid grid-cols-3 gap-1 p-2 border-b border-white/[0.08] bg-[#0E0E12]">
            {(
              [
                { id: 'presets', label: 'Presets', icon: LayoutGrid },
                { id: 'layers', label: 'Layers', icon: Layers },
                { id: 'export', label: 'Export', icon: Download },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = rightTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#FF9900]/16 text-[#FFB340] ring-1 ring-[#FF9900]/40'
                      : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 pb-12 touch-pan-y">
            {rightTab === 'presets' && (
              <PresetGallery
                activeName={design.name}
                onSelectTemplate={handleSelectTemplate}
              />
            )}
            {rightTab === 'layers' && (
              <LayerManager
                design={design}
                onToggleLayer={handleToggleLayer}
                onJumpToTab={(tab) => setLeftTab(tab)}
              />
            )}
            {rightTab === 'export' && renderExportPanel()}
          </div>
        </aside>
      </div>

      {/* MOBILE / TABLET: SINGLE SMOOTH SCROLLING STUDIO (No cramped double-scroll trap!) */}
      <div className="lg:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y bg-[#08080A]">
        {/* Mobile Preview Stage */}
        <div className="relative bg-[#060608] border-b border-white/[0.08]">
          {mobilePreviewVisible && (
            <div className="relative px-3 pt-4 pb-2 flex items-center justify-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  background: `radial-gradient(ellipse 68% 60% at 50% 50%, ${ambientGlowColor}66 0%, transparent 72%)`,
                }}
              />
              <div className="relative z-10 flex items-center justify-center">
                <RetroScreenPreview
                  design={design}
                  frameRef={viewport.width < 1024 ? frameRef : undefined}
                  screenRef={viewport.width < 1024 ? screenRef : undefined}
                  visualScale={visualScale}
                />
              </div>
            </div>
          )}

          {/* Compact Preview Bar */}
          <div className="px-3 py-2 flex items-center justify-between gap-2 text-[11px] border-t border-white/[0.06] bg-[#0B0B0F]">
            <div className="min-w-0 flex items-center gap-2 text-neutral-400 tabular-nums">
              <span className="truncate font-medium text-neutral-200">{design.name}</span>
              <span className="shrink-0">
                {design.effects.screenWidth}×{design.effects.screenHeight}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {saveToast && (
                <span className="text-amber-300 text-[10px] truncate max-w-[110px]">
                  {saveToast}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleSaveDesign(design.name)}
                aria-label="Quick save"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/10 text-neutral-200 bg-white/[0.03]"
              >
                <Bookmark className="w-3 h-3 text-[#FF9900]" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePreviewVisible((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/10 text-neutral-200 bg-white/[0.03]"
              >
                {mobilePreviewVisible ? (
                  <>
                    <EyeOff className="w-3 h-3" />
                    <span>Hide</span>
                    <ChevronUp className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3 text-[#FF9900]" />
                    <span>Preview</span>
                    <ChevronDown className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Horizontal Touch Tab Strip */}
        <div className="sticky top-0 z-20 flex items-center gap-1.5 px-2.5 py-2 bg-[#101014]/95 backdrop-blur-md border-b border-white/[0.08] overflow-x-auto no-scrollbar">
          {mobileTabs.map((t) => {
            const Icon = t.icon;
            const active = mobileTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileTab((prev) => (prev === t.id ? null : t.id))}
                className={`min-h-[42px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium shrink-0 whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FF9900] text-black font-semibold shadow-[0_0_16px_rgba(255,153,0,0.22)]'
                    : 'text-neutral-300 bg-white/[0.04] border border-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Full-Height Naturally Scrollable Editor Panel (Generous bottom clearance for mobile nav) */}
        <div className="bg-[#111115] px-4 py-5 pb-28 min-h-[380px]">
          {mobileTab === null ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-xs text-neutral-400">
                Editor panel collapsed for a distraction-free preview.
              </p>
              <button
                type="button"
                onClick={() => setMobileTab('text')}
                className="px-4 py-2.5 rounded-lg bg-[#FF9900] text-black text-xs font-semibold min-h-[44px]"
              >
                Open Text Editor
              </button>
            </div>
          ) : mobileTab === 'presets' ? (
            <PresetGallery
              activeName={design.name}
              onSelectTemplate={(tpl) => {
                handleSelectTemplate(tpl);
                setMobilePreviewVisible(true);
              }}
            />
          ) : mobileTab === 'layers' ? (
            <LayerManager
              design={design}
              onToggleLayer={handleToggleLayer}
              onJumpToTab={(tab) => setMobileTab(tab)}
            />
          ) : mobileTab === 'export' ? (
            renderExportPanel()
          ) : (
            renderLeftContent(mobileTab)
          )}
        </div>
      </div>

      {/* FULL-SCREEN PREVIEW MODAL */}
      {fullscreenPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen retro SMS preview"
          className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-lg bg-[#FF9900] text-black text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
            <button
              type="button"
              aria-label="Close full-screen preview"
              onClick={() => setFullscreenPreview(false)}
              className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-lg bg-neutral-900 border border-white/15 text-white"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
          <RetroScreenPreview design={design} visualScale={fullscreenScale} />
          <p className="mt-5 text-xs text-neutral-500">
            FAIZA Retro SMS Studio · Developed by Faisal Ahmed
          </p>
        </div>
      )}
      {/* GLOBAL EXPORT STATUS TOAST (visible from any tab & over fullscreen preview) */}
      {(exportMessage || exportError) && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] sm:max-w-md px-3.5 py-2.5 rounded-xl border shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs font-medium ${
            exportError
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
          }`}
        >
          {exportError ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          )}
          <span className="min-w-0 break-words">{exportError || exportMessage}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setExportError(null);
              setExportMessage(null);
            }}
            className="shrink-0 p-1 rounded-md hover:bg-white/10 text-current"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SAVE / SHARE EXPORT PREVIEW MODAL (Fixes Android WebView, Mobile Chrome & iFrame downloads) */}
      {exportedResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save or share exported image"
          onClick={closeExportModal}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#121216] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white truncate">Image Ready to Save</h2>
                <p className="text-[11px] text-neutral-400 tabular-nums truncate">
                  {exportedResult.width}×{exportedResult.height}px ·{' '}
                  {formatFileSize(exportedResult.byteSize)} ·{' '}
                  {exportedResult.mimeType === 'image/jpeg' ? 'JPG' : 'PNG'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close save dialog"
                onClick={closeExportModal}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-neutral-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-3.5">
              <div className="w-full rounded-xl bg-black/80 border border-white/10 p-2.5 flex items-center justify-center">
                <img
                  src={exportedResult.previewUrl}
                  alt={exportedResult.filename}
                  className="max-h-[48dvh] w-auto max-w-full rounded-lg object-contain select-auto"
                />
              </div>

              <div className="w-full text-center space-y-1">
                <p className="text-[11px] font-mono text-neutral-300 break-all">
                  {exportedResult.filename}
                </p>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  On phone: tap <span className="text-amber-300 font-medium">Share / Save</span> to
                  save to Gallery, or long-press the image above &rarr;{' '}
                  <span className="text-neutral-200">Download image</span>.
                </p>
                {exportedResult.method === 'canvas' && (
                  <p className="text-[10px] text-amber-300/80">
                    Rendered with compatibility canvas mode for reliable device saving.
                  </p>
                )}
              </div>

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {canShareImageFiles(exportedResult.mimeType) && (
                  <button
                    type="button"
                    disabled={sharingExport}
                    onClick={() => void handleShareExport()}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#FF9900] hover:bg-[#FFA726] text-black text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{sharingExport ? 'Opening...' : 'Share / Save'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadAgain}
                  className={`w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                    canShareImageFiles(exportedResult.mimeType)
                      ? 'bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white'
                      : 'sm:col-span-2 bg-[#FF9900] hover:bg-[#FFA726] text-black'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  <span>Download File</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
