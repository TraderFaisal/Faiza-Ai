import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FolderHeart,
  Layers,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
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
  ReferenceStyleAnalysis,
  SavedLogoProject,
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

  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(null);
  const [referenceAnalysis, setReferenceAnalysis] = useState<ReferenceStyleAnalysis | null>(null);

  const [providers, setProviders] = useState<LogoProviderStatus[]>([]);
  const [hasVisionAnalyzer, setHasVisionAnalyzer] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationAttempts, setGenerationAttempts] = useState<LogoGenerationResult['attempts']>([]);
  const [lastGeneratedMeta, setLastGeneratedMeta] = useState<{ provider: string; model: string } | null>(null);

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

  const handleConfigChange = useCallback((patch: Partial<LogoGenerationConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      return next;
    });

    // Keep live preview typography & colors synchronized with generator controls
    setDoc((prev) => {
      const updates: Partial<LogoCanvasDocument> = {};
      if (patch.brandName !== undefined) {
        updates.brandText = { ...prev.brandText, text: patch.brandName };
        updates.backdropWord = patch.brandName;
        updates.title = `${patch.brandName || 'Brand'} Mascot Logo`;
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
  }, []);

  const handleSaveProject = async (overrideDoc?: LogoCanvasDocument, sourceType: SavedLogoProject['sourceType'] = 'user-created') => {
    const targetDoc = overrideDoc || doc;
    setSaving(true);
    setSaveToast(null);
    try {
      const thumb = await generateCompactThumbnail(targetDoc);
      const isUuid = /^[0-9a-f-]{36}$/i.test(targetDoc.id);
      const res = await saveLogoProject({
        id: isUuid ? targetDoc.id : undefined,
        title: targetDoc.title || `${config.brandName || 'Mascot'} Logo`,
        logoCategory: targetDoc.logoCategory,
        styleCategory: targetDoc.styleCategory,
        sourceType,
        thumbnailDataUrl: thumb,
        providerUsed: targetDoc.providerUsed || lastGeneratedMeta?.provider || null,
        modelUsed: targetDoc.modelUsed || lastGeneratedMeta?.model || null,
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
    setIsGenerating(true);
    setGenerationError(null);
    setGenerationAttempts([]);
    try {
      const result = await generateMascotLogo(config, referenceAnalysis);
      setLastGeneratedMeta({ provider: result.provider, model: result.model });
      setGenerationAttempts(result.attempts || []);

      const nextDoc = createDefaultLogoDocument(
        {
          title: `${config.brandName || 'Original'} Mascot Logo`,
          mascotImageDataUrl: result.imageDataUrl,
          mascotOriginalDataUrl: result.imageDataUrl,
          hasVectorOnlyContent: false,
          backgroundStyle: result.transparentBackground ? 'transparent' : config.backgroundStyle,
          backgroundColor: config.backgroundColor,
          backgroundAccentColor: config.primaryColor,
          backgroundSecondaryColor: config.secondaryColor,
          logoCategory: config.logoCategory,
          styleCategory: config.styleCategory,
          aspectRatio: config.aspectRatio,
          providerUsed: result.provider,
          modelUsed: result.model,
          promptUsed: result.promptUsed,
          shapes: [],
          updatedAt: new Date().toISOString(),
        },
        config
      );

      setHistory((h) => [...h.slice(-24), doc]);
      setFuture([]);
      setDoc(nextDoc);
      setActiveTab('canvas');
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

  const handleResetCanvas = () => {
    const style = getStyleMeta(config.styleCategory);
    updateDoc(() =>
      createDefaultLogoDocument(
        {
          title: `${config.brandName || 'Brand'} Mascot Logo`,
          backgroundAccentColor: style.accentHex,
          backgroundSecondaryColor: style.secondaryHex,
          hasVectorOnlyContent: false,
        },
        config
      )
    );
  };

  const handleEditProject = (project: SavedLogoProject) => {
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
      {/* Ambient Neon Radial Glow */}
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
                    FAIZA Mascot Logo Studio
                  </h1>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    Original esports, anime &amp; creator mascot designer · Developed by Faisal Ahmed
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
                  referenceImageUrl={referenceImageUrl}
                  analysis={referenceAnalysis}
                  hasVisionAnalyzer={hasVisionAnalyzer}
                  onChangeReference={(url) => {
                    setReferenceImageUrl(url);
                    if (!url) setReferenceAnalysis(null);
                  }}
                  onAnalysisComplete={(analysis) => {
                    setReferenceAnalysis(analysis);
                    handleConfigChange({
                      styleCategory: analysis.suggestedStyleCategory,
                      logoCategory: analysis.suggestedLogoCategory,
                      ...(analysis.colorPalette[0] ? { primaryColor: analysis.colorPalette[0] } : {}),
                      ...(analysis.colorPalette[1] ? { secondaryColor: analysis.colorPalette[1] } : {}),
                      ...(analysis.colorPalette[0] ? { glowColor: analysis.colorPalette[0] } : {}),
                    });
                  }}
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
                  isGenerating={isGenerating}
                  generationError={generationError}
                  generationAttempts={generationAttempts}
                  lastGeneratedMeta={lastGeneratedMeta}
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
                <LogoExportPanel doc={doc} />
              </div>
            </div>
          )}

          {/* Tab 2: Full Layered Canvas Editor */}
          {activeTab === 'canvas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <LogoCanvas
                  doc={doc}
                  canUndo={history.length > 0}
                  canRedo={future.length > 0}
                  onUpdateDoc={updateDoc}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onResetCanvas={handleResetCanvas}
                />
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
                      ...(patch.text !== undefined ? { title: `${patch.text || 'Brand'} Mascot Logo` } : {}),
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
                <LogoExportPanel doc={doc} />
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
            <span>FAIZA AI — Premium Mascot Logo Studio</span>
            <span className="text-[#94A3B8]">Developed by Faisal Ahmed</span>
          </footer>
        </div>
      </div>
    </div>
  );
};
