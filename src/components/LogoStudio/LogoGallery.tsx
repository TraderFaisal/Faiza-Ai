import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Heart,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { VECTOR_LOGO_TEMPLATES } from '../../services/logoStudio/logoPromptEngine.ts';
import { exportLogoFile } from '../../services/logoStudio/logoExportEngine.ts';
import type { SavedLogoProject } from '../../types/logoStudio.ts';

type GalleryFilter = 'all' | 'recent' | 'favorites' | 'saved' | 'templates' | 'user-created';

interface LogoGalleryProps {
  projects: SavedLogoProject[];
  storageSource: 'cloud' | 'local';
  onEditProject: (project: SavedLogoProject) => void;
  onRegenerateFromProject: (project: SavedLogoProject) => void;
  onToggleFavorite: (project: SavedLogoProject) => void;
  onDeleteProject: (project: SavedLogoProject) => void;
}

export const LogoGallery: React.FC<LogoGalleryProps> = ({
  projects,
  storageSource,
  onEditProject,
  onRegenerateFromProject,
  onToggleFavorite,
  onDeleteProject,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [previewItem, setPreviewItem] = useState<SavedLogoProject | null>(null);

  const templateProjects: SavedLogoProject[] = useMemo(
    () =>
      VECTOR_LOGO_TEMPLATES.map((t) => ({
        id: t.id,
        title: t.title,
        logoCategory: t.logoCategory,
        styleCategory: t.styleCategory,
        sourceType: 'template',
        isFavorite: false,
        thumbnailDataUrl: null,
        providerUsed: 'Vector Engine',
        modelUsed: 'True SVG',
        documentJson: t.document,
        configJson: null,
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
      })),
    []
  );

  const filteredItems = useMemo(() => {
    const merged = [...projects, ...templateProjects];
    if (filter === 'recent') return [...projects].slice(0, 12);
    if (filter === 'favorites') return projects.filter((p) => p.isFavorite);
    if (filter === 'saved') return projects;
    if (filter === 'templates') return templateProjects;
    if (filter === 'user-created') return projects.filter((p) => p.sourceType === 'user-created');
    return merged;
  }, [filter, projects, templateProjects]);

  const handleQuickDownload = async (item: SavedLogoProject) => {
    try {
      await exportLogoFile(item.documentJson, {
        format: 'png',
        preset: item.documentJson.aspectRatio === '4:5' ? '4:5' : item.documentJson.aspectRatio === '16:9' ? '16:9' : '1:1',
        width: 1024,
        height: 1024,
        scale: 1,
        jpgQuality: 0.92,
        transparentBg: false,
      });
    } catch {
      // ignore quick download failure
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'all', label: 'All' },
            { id: 'recent', label: 'Recent' },
            { id: 'favorites', label: 'Favorites' },
            { id: 'saved', label: 'Saved Projects' },
            { id: 'templates', label: 'Vector Templates' },
            { id: 'user-created', label: 'User Created' },
          ] as Array<{ id: GalleryFilter; label: string }>).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                  : 'bg-[#0C0F1A] border-white/10 text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-[#94A3B8]">
          {storageSource === 'cloud' ? 'Synced to Database' : 'Saved Locally'}
        </span>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-[#0C0F1A]/80 border border-white/10 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No logos in this view yet</p>
          <p className="text-xs text-[#94A3B8]">
            Generate an original mascot or customize a Vector Template to save it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const isTemplate = item.sourceType === 'template';
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#0C0F1A]/85 border border-white/10 hover:border-[#A855F7]/50 overflow-hidden flex flex-col transition-all"
              >
                <div
                  className="aspect-square relative flex items-center justify-center overflow-hidden"
                  style={{ backgroundColor: item.documentJson.backgroundColor || '#07080F' }}
                >
                  {item.thumbnailDataUrl || item.documentJson.mascotImageDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl || item.documentJson.mascotImageDataUrl || undefined}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-4 space-y-1">
                      <div
                        className="text-3xl font-extrabold tracking-wider uppercase"
                        style={{
                          color: item.documentJson.brandText.gradientStart || '#FFFFFF',
                          textShadow: `0 0 22px ${item.documentJson.backgroundAccentColor}`,
                        }}
                      >
                        {item.documentJson.brandText.text}
                      </div>
                      <div
                        className="text-[11px] font-semibold tracking-[0.22em] uppercase"
                        style={{ color: item.documentJson.backgroundSecondaryColor }}
                      >
                        {item.documentJson.taglineText.text || 'VECTOR EMBLEM'}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-white truncate">{item.title}</h4>
                      <span className="text-[10px] text-[#22FF88] shrink-0">
                        {isTemplate ? 'Vector' : item.providerUsed || 'Saved'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                      {item.logoCategory.replace(/-/g, ' ')} · {item.styleCategory.replace(/-/g, ' ')}
                    </p>
                  </div>

                  <div className="grid grid-cols-6 gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      aria-label="Preview logo"
                      className="min-h-[38px] rounded-lg bg-white/5 hover:bg-white/10 text-[#CBD5E1] flex items-center justify-center"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditProject(item)}
                      aria-label="Edit logo"
                      className="min-h-[38px] rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/35 text-[#E9D5FF] flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRegenerateFromProject(item)}
                      aria-label="Regenerate logo"
                      className="min-h-[38px] rounded-lg bg-white/5 hover:bg-white/10 text-[#22FF88] flex items-center justify-center"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isTemplate}
                      onClick={() => onToggleFavorite(item)}
                      aria-label="Toggle favorite"
                      className={`min-h-[38px] rounded-lg flex items-center justify-center disabled:opacity-30 ${
                        item.isFavorite
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-white/5 hover:bg-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickDownload(item)}
                      aria-label="Download logo"
                      className="min-h-[38px] rounded-lg bg-white/5 hover:bg-white/10 text-[#CBD5E1] flex items-center justify-center"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isTemplate}
                      onClick={() => onDeleteProject(item)}
                      aria-label="Delete logo"
                      className="min-h-[38px] rounded-lg bg-white/5 hover:bg-rose-500/20 text-[#94A3B8] hover:text-rose-400 flex items-center justify-center disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0C0F1A] border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white truncate">{previewItem.title}</h4>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              className="aspect-square rounded-2xl overflow-hidden flex items-center justify-center border border-white/10"
              style={{ backgroundColor: previewItem.documentJson.backgroundColor || '#07080F' }}
            >
              {previewItem.thumbnailDataUrl || previewItem.documentJson.mascotImageDataUrl ? (
                <img
                  src={previewItem.thumbnailDataUrl || previewItem.documentJson.mascotImageDataUrl || undefined}
                  alt={previewItem.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6 space-y-1">
                  <div
                    className="text-4xl font-extrabold uppercase"
                    style={{ color: previewItem.documentJson.brandText.gradientStart }}
                  >
                    {previewItem.documentJson.brandText.text}
                  </div>
                  <div className="text-xs tracking-[0.2em] uppercase text-[#22FF88]">
                    {previewItem.documentJson.taglineText.text}
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onEditProject(previewItem);
                  setPreviewItem(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#A855F7] text-white text-xs font-semibold"
              >
                Open in Editor
              </button>
              <button
                type="button"
                onClick={() => void handleQuickDownload(previewItem)}
                className="min-h-[44px] rounded-xl bg-[#22FF88] text-[#050806] text-xs font-bold"
              >
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
