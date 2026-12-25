import React, { useState } from 'react';
import { Copy, FolderOpen, Save, Trash2, X } from 'lucide-react';
import type { SavedPosterProjectMeta } from '../../types/posterStudio.ts';

interface ProjectManagerModalProps {
  open: boolean;
  projects: SavedPosterProjectMeta[];
  source: 'cloud' | 'local';
  currentTitle: string;
  onClose: () => void;
  onOpenProject: (project: SavedPosterProjectMeta) => void;
  onDuplicateProject?: (project: SavedPosterProjectMeta) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onSaveAsNew: (title: string) => Promise<void>;
  onSaveAsTemplate: (name: string) => Promise<void>;
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  open,
  projects,
  source,
  currentTitle,
  onClose,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onSaveAsNew,
  onSaveAsTemplate,
}) => {
  const [newTitle, setNewTitle] = useState(currentTitle);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[82vh] rounded-2xl border border-white/15 bg-[#0D111C] shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-white">Projects & Custom Templates</h2>
            <p className="text-[11px] text-slate-400">
              Storage: {source === 'cloud' ? 'Synced to your FAIZA Cloud SQL account' : 'Local browser backup (sign in to cloud sync)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close projects modal"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row gap-2 shrink-0">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Project or template name..."
            className="flex-1 h-9 px-3 rounded-lg bg-[#141926] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
          />
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSaveAsNew(newTitle.trim() || 'Untitled Poster');
              } finally {
                setBusy(false);
              }
            }}
            className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" /> Save Project
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSaveAsTemplate(newTitle.trim() || 'Custom Template');
              } finally {
                setBusy(false);
              }
            }}
            className="h-9 px-3.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            Save as Template
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {projects.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <FolderOpen className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-xs text-slate-400">No saved poster projects yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 flex gap-3 items-center"
                >
                  <div className="w-16 h-16 rounded-lg bg-black/50 overflow-hidden shrink-0 flex items-center justify-center border border-white/10">
                    {p.thumbnailDataUrl ? (
                      <img
                        src={p.thumbnailDataUrl}
                        alt={p.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FolderOpen className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">{p.title}</div>
                    <div className="text-[10px] text-slate-400">
                      {p.category} · {p.width}×{p.height}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {new Date(p.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProject(p);
                        onClose();
                      }}
                      className="h-7 px-2.5 rounded bg-rose-600/90 hover:bg-rose-500 text-[11px] font-medium text-white"
                    >
                      Open
                    </button>
                    <div className="flex gap-1">
                      {onDuplicateProject && (
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(p)}
                          title={`Duplicate ${p.title}`}
                          className="flex-1 h-6 px-1.5 rounded border border-white/10 text-slate-300 hover:bg-white/10 flex items-center justify-center"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteProject(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="flex-1 h-6 px-1.5 rounded border border-white/10 text-rose-400 hover:bg-rose-500/15 flex items-center justify-center"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
