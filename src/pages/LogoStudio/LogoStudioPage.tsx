import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  FolderHeart,
  Layers,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { PlanUpgradeModal } from '../../components/Billing/PlanUpgradeModal.tsx';
import { getEffectiveStudioAccess } from '../../services/licensing/planAccess.ts';
import { LogoCanvas } from '../../components/LogoStudio/LogoCanvas.tsx';
import { LogoExportPanel } from '../../components/LogoStudio/LogoExportPanel.tsx';
import { LogoGallery } from '../../components/LogoStudio/LogoGallery.tsx';
import { LogoGenerationPanel } from '../../components/LogoStudio/LogoGenerationPanel.tsx';
import { LogoTextEditor } from '../../components/LogoStudio/LogoTextEditor.tsx';
import { MascotStyleSelector } from '../../components/LogoStudio/MascotStyleSelector.tsx';
import { ReferenceAnalyzer } from '../../components/LogoStudio/ReferenceAnalyzer.tsx';
import {
  createDefaultLogoConfig,
  createDefaultLogoDocument,
  getStyleMeta,
  synthesizeUnifiedReferenceProfile,
  VECTOR_LOGO_TEMPLATES,
} from '../../services/logoStudio/logoPromptEngine.ts';
import { generateCompactThumbnail } from '../../services/logoStudio/logoExportEngine.ts';
import {
  deleteLogoProject,
  fetchLogoProviders,
  generateMascotLogo,
  listLogoProjects,
  saveLogoProject,
  toggleLogoFavorite,
} from '../../services/logoStudio/logoStudioClient.ts';
import type {
  LogoCanvasDocument,
  LogoGenerationConfig,
  LogoGenerationResult,
  LogoProviderStatus,
  LogoVariationItem,
  ReferenceImageItem,
  SavedLogoProject,
  UnifiedReferenceProfile,
} from '../../types/logoStudio.ts';

type StudioTab = 'generate' | 'canvas' | 'gallery';

export const LogoStudioPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>('generate');
  const [config, setConfig] = useState<LogoGenerationConfig>(() => createDefaultLogoConfig());
  const [doc, setDoc] = useState<LogoCanvasDocument>(() => {
    const starter = VECTOR_LOGO_TEMPLATES[0].document;
    return { ...starter, id: `draft-${Date.now().toString(36)}` };
  });
  const [history, setHistory] = useState<LogoCanvasDocument[]>([]);
  const [future, setFuture] = useState<LogoCanvasDocument[]>([]);

  const [references, setReferences] = useState<ReferenceImageItem[]>([]);
  const [unifiedProfile, setUnifiedProfile] = useState<UnifiedReferenceProfile | null>(null);
  const [userCustomizedColor, setUserCustomizedColor] = useState(false);

  const [providers, setProviders] = useState<LogoProviderStatus[]>([]);
  const [hasVisionAnalyzer, setHasVisionAnalyzer] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationAttempts, setGenerationAttempts] = useState<LogoGenerationResult['attempts']>([]);
  const [lastResult, setLastResult] = useState<LogoGenerationResult | null>(null);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);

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
    recommendedCode: string;
  }>({
    open: false,
    title: 'Upgrade Your Studio Plan',
    reason: '',
    recommendedCode: 'PLAN_30D',
  });

  const openUpgrade = useCallback(
    (title: string, reason: string, recommendedCode = 'PLAN_30D') => {
      setUpgradeModal({ open: true, title, reason, recommendedCode });
    },
    []
  );

  const [projects, setProjects] = useState<SavedLogoProject[]>([]);
  const [storageSource, setStorageSource] = useState<'cloud' | 'local'>('local');
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void fetchLogoProviders()
      .then((res) => {
        if (!mounted) return;
        setProviders(res.providers || []);
        setHasVisionAnalyzer(Boolean(res.hasVisionAnalyzer));
      })
      .catch(() => {
        if (mounted) setProviders([]);
      });

    void listLogoProjects()
      .then((res) => {
        if (!mounted) return;
        setProjects(res.items);
        setStorageSource(res.source);
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, []);

  const updateDoc = useCallback(
    (updater: (prev: LogoCanvasDocument) => LogoCanvasDocument, recordHistory = true) => {
      setDoc((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistory((h) => [...h.slice(-24), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [doc, ...f.slice(0, 24)]);
      setDoc(previous);
      return h.slice(0, -1);
    });
  }, [doc]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-24), doc]);
      setDoc(next);
      return f.slice(1);
    });
  }, [doc]);

  const handleConfigChange = useCallback(
    (rawPatch: Partial<LogoGenerationConfig>) => {
      const patch = { ...rawPatch };
      if (
        !studioAccess.isAdmin &&
        patch.variationCount !== undefined &&
        patch.variationCount > studioAccess.logoVariationsMax
      ) {
        openUpgrade(
          'Unlock Multiple Logo Variations',
          `Your current plan (${studioAccess.planCode}) supports up to ${studioAccess.logoVariationsMax} variation per generation. Upgrade to a 7-Day Pass (৳99) or higher to generate up to 4 concepts at once.`,
          'PASS_7D'
        );
        patch.variationCount = Math.max(1, studioAccess.logoVariationsMax) as 1 | 2 | 3 | 4;
      }
      if (!studioAccess.isAdmin && !studioAccess.hdExport && patch.qualityTier === 'high') {
        openUpgrade(
          'Unlock High-Quality 2K Logo AI',
          `High-quality 2K logo rendering requires a 1-Day Pass (৳29) or higher. Your current plan (${studioAccess.planCode}) uses Standard 1K quality.`,
          'PASS_1D'
        );
        patch.qualityTier = 'standard';
      }
      if (patch.paletteId !== undefined || patch.primaryColor !== undefined || patch.secondaryColor !== undefined) {
        setUserCustomizedColor(patch.paletteId === 'custom');
      }
      setConfig((prev) => ({ ...prev, ...patch }));

    // Keep live preview typography & colors synchronized with generator controls
    setDoc((prev) => {
      const updates: Partial<LogoCanvasDocument> = {};
      if (patch.brandName !== undefined) {
        updates.brandText = { ...prev.brandText, text: patch.brandName };
        updates.backdropWord = patch.brandName;
        updates.title = `${patch.brandName || 'Brand'} Logo`;
      }
      if (patch.tagline !== undefined) {
        updates.taglineText = {
          ...prev.taglineText,
          text: patch.tagline,
          visible: Boolean(patch.tagline.trim()),
        };
      }
      if (patch.primaryColor !== undefined) {
        updates.backgroundAccentColor = patch.primaryColor;
        updates.brandText = {
          ...(updates.brandText || prev.brandText),
          gradientEnd: patch.primaryColor,
          glowColor: patch.primaryColor,
        };
      }
      if (patch.secondaryColor !== undefined) {
        updates.backgroundSecondaryColor = patch.secondaryColor;
        updates.taglineText = {
          ...(updates.taglineText || prev.taglineText),
          solidColor: patch.secondaryColor,
          glowColor: patch.secondaryColor,
        };
      }
      if (patch.glowColor !== undefined) {
        updates.mascotTransform = { ...prev.mascotTransform, glowColor: patch.glowColor };
      }
      if (patch.backgroundStyle !== undefined) {
        updates.backgroundStyle = patch.backgroundStyle;
      }
      if (patch.backgroundColor !== undefined) {
        updates.backgroundColor = patch.backgroundColor;
      }
      if (patch.aspectRatio !== undefined) {
        updates.aspectRatio = patch.aspectRatio;
      }
      if (patch.logoCategory !== undefined) {
        updates.logoCategory = patch.logoCategory;
      }
      if (patch.styleCategory !== undefined) {
        updates.styleCategory = patch.styleCategory;
      }
    return { ...prev, ...updates };
    });
  }, [openUpgrade, studioAccess.hdExport, studioAccess.isAdmin, studioAccess.logoVariationsMax, studioAccess.planCode]);

  const handleChangeReferences = useCallback(
    (nextRefs: ReferenceImageItem[]) => {
      if (!studioAccess.isAdmin && !studioAccess.logoMultiReference && nextRefs.length > 1) {
        openUpgrade(
          'Unlock Multi-Reference Style Blending',
          `Your current plan (${studioAccess.planCode}) allows 1 reference image. Upgrade to the 7-Day Plan (৳99) or higher to analyze & blend multiple reference images together.`,
          'PASS_7D'
        );
        nextRefs = nextRefs.slice(0, 1);
      }
      setReferences(nextRefs);
      if (nextRefs.length === 0) {
        setUnifiedProfile(null);
        return;
      }
      const analyzed = nextRefs
        .filter((r) => Boolean(r.analysis))
        .map((r) => ({ id: r.id, label: r.label, isPrimary: r.isPrimary, analysis: r.analysis! }));
      if (analyzed.length === nextRefs.length && analyzed.length > 0) {
        setUnifiedProfile(synthesizeUnifiedReferenceProfile(analyzed));
      } else if (analyzed.length === 0) {
        setUnifiedProfile(null);
      }
    },
    [openUpgrade, studioAccess.isAdmin, studioAccess.logoMultiReference, studioAccess.planCode]
  );

  const handleSetPrimary = useCallback(
    (id: string) => {
      const nextRefs = references.map((r) => ({ ...r, isPrimary: r.id === id }));
      setReferences(nextRefs);
      const analyzed = nextRefs
        .filter((r) => Boolean(r.analysis))
        .map((r) => ({ id: r.id, label: r.label, isPrimary: r.isPrimary, analysis: r.analysis! }));
      if (analyzed.length > 0) {
        const rebuilt = synthesizeUnifiedReferenceProfile(analyzed, id);
        if (rebuilt) setUnifiedProfile(rebuilt);
      }
    },
    [references]
  );

  const handleProfileComplete = useCallback(
    (profile: UnifiedReferenceProfile) => {
      setUnifiedProfile(profile);
      const m = profile.merged;
      setUserCustomizedColor(false);
      handleConfigChange({
        styleCategory: m.suggestedStyleCategory,
        logoCategory: m.suggestedLogoCategory,
        ...(m.colorPalette[0] ? { primaryColor: m.colorPalette[0] } : {}),
        ...(m.colorPalette[1] ? { secondaryColor: m.colorPalette[1] } : {}),
        ...(m.colorPalette[0] ? { glowColor: m.colorPalette[0] } : {}),
      });
    },
    [handleConfigChange]
  );

  const applyVariationToDoc = useCallback(
    (variation: LogoVariationItem, recordHistory = true) => {
      const nextDoc = createDefaultLogoDocument(
        {
          title: `${config.brandName || 'Original'} ${variation.conceptNote || 'Logo'}`,
          mascotImageDataUrl: variation.imageDataUrl,
          mascotOriginalDataUrl: variation.imageDataUrl,
          hasVectorOnlyContent: false,
          backgroundStyle: variation.transparentBackground ? 'transparent' : config.backgroundStyle,
          backgroundColor: config.backgroundColor,
          backgroundAccentColor: config.primaryColor,
          backgroundSecondaryColor: config.secondaryColor,
          logoCategory: config.logoCategory,
          styleCategory: config.styleCategory,
          aspectRatio: config.aspectRatio,
          providerUsed: variation.provider,
          modelUsed: variation.model,
          promptUsed: variation.promptUsed,
          shapes: [],
          updatedAt: new Date().toISOString(),
        },
        config
      );
      if (recordHistory) {
        setHistory((h) => [...h.slice(-24), doc]);
        setFuture([]);
      }
      setDoc(nextDoc);
      return nextDoc;
    },
    [config, doc]
  );

  const handleSaveProject = async (
    overrideDoc?: LogoCanvasDocument,
    sourceType: SavedLogoProject['sourceType'] = 'user-created'
  ) => {
    const targetDoc = overrideDoc || doc;
    setSaving(true);
    setSaveToast(null);
    try {
      const thumb = await generateCompactThumbnail(targetDoc);
      const isUuid = /^[0-9a-f-]{36}$/i.test(targetDoc.id);
      const res = await saveLogoProject({
        id: isUuid ? targetDoc.id : undefined,
        title: targetDoc.title || `${config.brandName || 'Brand'} Logo`,
        logoCategory: targetDoc.logoCategory,
        styleCategory: targetDoc.styleCategory,
        sourceType,
        thumbnailDataUrl: thumb,
        providerUsed: targetDoc.providerUsed || lastResult?.provider || null,
        modelUsed: targetDoc.modelUsed || lastResult?.model || null,
        documentJson: targetDoc,
        configJson: config,
      });
      setDoc((prev) => ({ ...prev, id: res.project.id }));
      setProjects((prev) => [res.project, ...prev.filter((p) => p.id !== res.project.id)]);
      setStorageSource(res.source);
      setSaveToast(res.source === 'cloud' ? 'Saved to gallery.' : 'Saved locally.');
      setTimeout(() => setSaveToast(null), 2600);
    } catch {
      setSaveToast('Could not save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!studioAccess.isAdmin && !studioAccess.logoMultiReference && references.length > 1) {
      openUpgrade(
        'Multi-Reference Logo Blending Locked',
        `Your current plan (${studioAccess.planCode}) supports 1 reference image. Remove extra references or upgrade to the 7-Day Plan (৳99) or higher.`,
        'PASS_7D'
      );
      return;
    }
    if (!studioAccess.isAdmin && (config.variationCount || 1) > studioAccess.logoVariationsMax) {
      openUpgrade(
        'Multiple Variations Locked',
        `Your current plan (${studioAccess.planCode}) allows up to ${studioAccess.logoVariationsMax} variation per run. Upgrade to unlock up to 4 concept variations.`,
        'PASS_7D'
      );
      return;
    }

    const effectiveConfig: LogoGenerationConfig =
      !studioAccess.isAdmin && !studioAccess.hdExport && config.qualityTier === 'high'
        ? { ...config, qualityTier: 'standard' }
        : config;

    setIsGenerating(true);
    setGenerationError(null);
    setGenerationAttempts([]);
    try {
      const result = await generateMascotLogo(effectiveConfig, unifiedProfile?.merged || null, {
        referenceImages: references,
        unifiedProfile,
        maxRetries: references.length > 0 ? 1 : 0,
        overrideColorWithUser: userCustomizedColor,
      });
      setLastResult(result);
      setGenerationAttempts(result.attempts || []);
      if (result.unifiedProfile) {
        setUnifiedProfile(result.unifiedProfile);
      }

      const bestVariation: LogoVariationItem = result.variations?.[0] || {
        id: `var-1-${Date.now().toString(36)}`,
        imageDataUrl: result.imageDataUrl,
        mimeType: result.mimeType,
        conceptNote: result.conceptNote || 'Signature Emblem',
        provider: result.provider,
        model: result.model,
        promptUsed: result.promptUsed,
        transparentBackground: result.transparentBackground,
        referenceConditioningUsed: result.referenceConditioningUsed,
        conditioningMode: result.conditioningMode,
        fidelityValidation: result.fidelityValidation,
        attemptsCount: result.attemptsCount,
      };
      setSelectedVariationId(bestVariation.id);

      const nextDoc = applyVariationToDoc(bestVariation, true);
      // Stay on generate tab if user requested multiple variations so they can pick one immediately!
      if (!result.variations || result.variations.length <= 1) {
        setActiveTab('canvas');
      }
      void handleSaveProject(nextDoc, 'generated');
    } catch (err) {
      const typed = err as Error & { attempts?: LogoGenerationResult['attempts'] };
      setGenerationError(typed.message || 'Logo generation failed.');
      if (Array.isArray(typed.attempts)) {
        setGenerationAttempts(typed.attempts);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectVariation = (variation: LogoVariationItem) => {
    setSelectedVariationId(variation.id);
    applyVariationToDoc(variation, true);
  };

  const handleResetCanvas = () => {
    const style = getStyleMeta(config.styleCategory);
    updateDoc(() =>
      createDefaultLogoDocument(
        {
          title: `${config.brandName || 'Brand'} Logo`,
          backgroundAccentColor: style.accentHex,
          backgroundSecondaryColor: style.secondaryHex,
          hasVectorOnlyContent: false,
        },
        config
      )
    );
  };

  const handleEditProject = (project: SavedLogoProject) => {
    if (project.sourceType === 'template' && !studioAccess.isAdmin) {
      const tplIndex = VECTOR_LOGO_TEMPLATES.findIndex((t) => t.id === project.id || t.title === project.title);
      if (tplIndex >= studioAccess.logoMaxTemplates) {
        openUpgrade(
          'Unlock Premium Vector Logo Template',
          `Your current plan (${studioAccess.planCode}) includes the first ${studioAccess.logoMaxTemplates} vector logo templates. Upgrade to a 1-Day Pass (৳29) or higher to unlock more.`,
          'PASS_1D'
        );
        return;
      }
    }
    setHistory((h) => [...h.slice(-24), doc]);
    setDoc({
      ...project.documentJson,
      id: project.sourceType === 'template' ? `draft-${Date.now().toString(36)}` : project.id,
    });
    if (project.configJson) {
      setConfig((prev) => ({ ...prev, ...project.configJson }));
    } else {
      setConfig((prev) => ({
        ...prev,
        brandName: project.documentJson.brandText.text,
        tagline: project.documentJson.taglineText.text,
        logoCategory: project.logoCategory,
        styleCategory: project.styleCategory,
      }));
    }
    setActiveTab('canvas');
  };

  const handleRegenerateFromProject = (project: SavedLogoProject) => {
    if (project.configJson) {
      setConfig((prev) => ({ ...prev, ...project.configJson }));
    } else {
      setConfig((prev) => ({
        ...prev,
        brandName: project.documentJson.brandText.text,
        tagline: project.documentJson.taglineText.text,
        logoCategory: project.logoCategory,
        styleCategory: project.styleCategory,
      }));
    }
    setActiveTab('generate');
  };

  const handleToggleFavorite = async (project: SavedLogoProject) => {
    const nextFav = !project.isFavorite;
    setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, isFavorite: nextFav } : p)));
    await toggleLogoFavorite(project.id, nextFav);
  };

  const handleDeleteProject = async (project: SavedLogoProject) => {
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    await deleteLogoProject(project.id);
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'generate', label: 'AI Generate', icon: Sparkles },
    { id: 'canvas', label: 'Edit Canvas', icon: Layers },
    { id: 'gallery', label: 'Logo Gallery', icon: FolderHeart },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#06070B] text-white">
      <div className="relative min-h-full bg-[radial-gradient(ellipse_at_top_left,rgba(168,85,247,0.14),transparent_48%),radial-gradient(ellipse_at_bottom_right,rgba(34,255,136,0.09),transparent_46%)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 pb-24 md:pb-12">
          {/* Header Bar */}
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#22FF88] p-[1px] shrink-0">
                  <div className="w-full h-full rounded-[11px] bg-[#090B12] flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-[#22FF88]" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                    FAIZA Logo Studio
                  </h1>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    Reference-accurate brand, emblem &amp; mascot logo designer · Developed by Faisal Ahmed
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {saveToast && (
                <span className="text-[11px] text-[#22FF88] flex items-center gap-1 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {saveToast}
                </span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveProject()}
                className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#22FF88]" />}
                <span>Save Project</span>
              </button>
            </div>
          </header>

          {/* Plan Quota Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0C0F1A]/75 px-3.5 py-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                {studioAccess.planName}
              </span>
              <span className="text-white/25">|</span>
              <span>
                AI Logos/day:{' '}
                <strong className="text-[#22FF88]">
                  {studioAccess.logoDailyGenerations >= 999 ? 'Unlimited' : studioAccess.logoDailyGenerations}
                </strong>
              </span>
              <span>
                Multi-Ref:{' '}
                <strong className={studioAccess.logoMultiReference ? 'text-[#22FF88]' : 'text-amber-300'}>
                  {studioAccess.logoMultiReference ? 'Unlocked' : '1 Ref Only'}
                </strong>
              </span>
              <span>
                Max Variations:{' '}
                <strong className="text-white">{studioAccess.logoVariationsMax}×</strong>
              </span>
              <span>
                Export:{' '}
                <strong className="text-white">
                  {studioAccess.svgExport ? 'HD + SVG' : studioAccess.hdExport ? 'HD 2× PNG' : 'Standard 1×'}
                </strong>
              </span>
            </div>
            {!studioAccess.isAdmin && studioAccess.planCode === 'FREE' && (
              <button
                type="button"
                onClick={() =>
                  openUpgrade(
                    'Upgrade FAIZA Logo Studio',
                    'Unlock multi-reference blending, up to 4 variations per run, HD 2× exports, SVG downloads, and higher daily AI logo quotas starting at ৳29/day.',
                    'PASS_7D'
                  )
                }
                className="min-h-[32px] px-3 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold hover:brightness-110 transition-all whitespace-nowrap"
              >
                Upgrade from ৳29
              </button>
            )}
          </div>

          {/* Studio Sub-Navigation */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#171226] border-[#A855F7] text-white shadow-[0_0_20px_rgba(168,85,247,0.22)]'
                      : 'bg-[#0C0F1A]/75 border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#22FF88]' : ''}`} />
                  <span>{tab.label}</span>
                  {tab.id === 'gallery' && projects.length > 0 && (
                    <span className="text-[10px] font-mono text-[#22FF88]">{projects.length}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: AI Generate Workspace */}
          {activeTab === 'generate' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-5">
                <ReferenceAnalyzer
                  references={references}
                  unifiedProfile={unifiedProfile}
                  hasVisionAnalyzer={hasVisionAnalyzer}
                  onChangeReferences={handleChangeReferences}
                  onSetPrimary={handleSetPrimary}
                  onProfileComplete={handleProfileComplete}
                  onGenerateInspired={() => void handleGenerate()}
                  isGenerating={isGenerating}
                />

                <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4">
                  <MascotStyleSelector
                    logoCategory={config.logoCategory}
                    styleCategory={config.styleCategory}
                    onSelectLogoCategory={(cat, defaultStyle) =>
                      handleConfigChange({ logoCategory: cat, styleCategory: defaultStyle })
                    }
                    onSelectStyleCategory={(styleId) => {
                      const meta = getStyleMeta(styleId);
                      handleConfigChange({
                        styleCategory: styleId,
                        effects: meta.recommendedEffects,
                        backgroundStyle: meta.recommendedBg,
                      });
                    }}
                  />
                </div>

                <LogoGenerationPanel
                  config={config}
                  providers={providers}
                  referenceCount={references.length}
                  unifiedProfile={unifiedProfile}
                  isGenerating={isGenerating}
                  generationError={generationError}
                  generationAttempts={generationAttempts}
                  lastResult={lastResult}
                  selectedVariationId={selectedVariationId}
                  onSelectVariation={handleSelectVariation}
                  onChangeConfig={handleConfigChange}
                  onGenerate={() => void handleGenerate()}
                />
              </div>

              <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
                <LogoCanvas
                  doc={doc}
                  canUndo={history.length > 0}
                  canRedo={future.length > 0}
                  onUpdateDoc={updateDoc}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onResetCanvas={handleResetCanvas}
                  compactPreviewOnly
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('canvas')}
                    className="min-h-[44px] rounded-xl bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/60 text-xs font-semibold text-white transition-colors"
                  >
                    Open Full Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('gallery')}
                    className="min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#CBD5E1] transition-colors"
                  >
                    Browse Templates
                  </button>
                </div>
                <LogoExportPanel
                  doc={doc}
                  hdExportAllowed={studioAccess.hdExport}
                  svgExportAllowed={studioAccess.svgExport}
                  onRequireUpgrade={openUpgrade}
                />
              </div>
            </div>
          )}

          {/* Tab 2: Full Layered Canvas Editor */}
          {activeTab === 'canvas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <LogoCanvas
                  doc={doc}
                  canUndo={history.length > 0}
                  canRedo={future.length > 0}
                  onUpdateDoc={updateDoc}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onResetCanvas={handleResetCanvas}
                />
                {lastResult?.variations && lastResult.variations.length > 1 && (
                  <div className="rounded-2xl bg-[#0C0F1A]/85 border border-white/10 p-3 space-y-2">
                    <span className="text-[11px] font-semibold text-[#CBD5E1]">Switch Concept Variation</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {lastResult.variations.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelectVariation(v)}
                          className={`rounded-xl overflow-hidden border text-left transition-all ${
                            v.id === selectedVariationId
                              ? 'border-[#22FF88] ring-1 ring-[#22FF88]/40'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="aspect-square bg-black">
                            <img src={v.imageDataUrl} alt={v.conceptNote} className="w-full h-full object-contain" />
                          </div>
                          <div className="px-2 py-1 text-[10px] text-[#E2E8F0] truncate">{v.conceptNote}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="lg:col-span-5 space-y-4">
                <LogoTextEditor
                  brandText={doc.brandText}
                  taglineText={doc.taglineText}
                  backdropWord={doc.backdropWord}
                  showBackdropWord={doc.showBackdropWord}
                  onChangeBrandText={(patch) =>
                    updateDoc((prev) => ({
                      ...prev,
                      brandText: { ...prev.brandText, ...patch },
                      ...(patch.text !== undefined ? { title: `${patch.text || 'Brand'} Logo` } : {}),
                    }))
                  }
                  onChangeTaglineText={(patch) =>
                    updateDoc((prev) => ({
                      ...prev,
                      taglineText: { ...prev.taglineText, ...patch },
                    }))
                  }
                  onChangeBackdrop={(patch) => updateDoc((prev) => ({ ...prev, ...patch }))}
                />
                <LogoExportPanel
                  doc={doc}
                  hdExportAllowed={studioAccess.hdExport}
                  svgExportAllowed={studioAccess.svgExport}
                  onRequireUpgrade={openUpgrade}
                />
              </div>
            </div>
          )}

          {/* Tab 3: Logo Gallery & Vector Templates */}
          {activeTab === 'gallery' && (
            <LogoGallery
              projects={projects}
              storageSource={storageSource}
              onEditProject={handleEditProject}
              onRegenerateFromProject={handleRegenerateFromProject}
              onToggleFavorite={(p) => void handleToggleFavorite(p)}
              onDeleteProject={(p) => void handleDeleteProject(p)}
            />
          )}

          {/* Subtle Attribution Footer */}
          <footer className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>FAIZA AI — Reference-Accurate Logo Studio</span>
            <span className="text-[#94A3B8]">Developed by Faisal Ahmed</span>
          </footer>
        </div>
      </div>

      <PlanUpgradeModal
        open={upgradeModal.open}
        onClose={() => setUpgradeModal((prev) => ({ ...prev, open: false }))}
        onOpenBilling={() => setActivePage('billing')}
        featureTitle={upgradeModal.title}
        reason={upgradeModal.reason}
        currentPlanCode={studioAccess.planCode}
        recommendedCode={upgradeModal.recommendedCode}
      />
    </div>
  );
};
