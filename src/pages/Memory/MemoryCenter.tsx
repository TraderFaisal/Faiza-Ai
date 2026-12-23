import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Cpu,
  Layers,
  List,
  Maximize2,
  Minimize2,
  Pause,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  buildNeuralBrainGraph,
  formatRawCategoryLabel,
  mapMemoryToNeuralCluster,
  MEMORY_FORM_CATEGORY_OPTIONS,
  NEURAL_CLUSTER_LIST,
  NEURAL_CLUSTERS,
  type NeuralClusterId,
} from '../../features/memory/neuralBrainModel.ts';
import { NeuralBrainCanvas } from '../../components/Memory/NeuralBrainCanvas.tsx';
import { MemoryDetailPanel } from '../../components/Memory/MemoryDetailPanel.tsx';
import { MemoryConfirmModal } from '../../components/Memory/MemoryConfirmModal.tsx';
import type { MemoryCategory, MemoryItem } from '../../types/faiza.ts';

function resolveInitialCluster(extFilter: string): NeuralClusterId | 'ALL' {
  if (!extFilter || extFilter === 'ALL') return 'ALL';
  if (extFilter in NEURAL_CLUSTERS) return extFilter as NeuralClusterId;
  return mapMemoryToNeuralCluster(extFilter);
}

const ANATOMY_SPECTRUM_GUIDE = [
  { lobe: 'Frontal', colors: ['#22D3EE', '#3B82F6'], role: 'Identity & Preferences' },
  { lobe: 'Parietal', colors: ['#10B981', '#F59E0B'], role: 'Projects & Key Facts' },
  { lobe: 'Temporal', colors: ['#A855F7', '#EC4899'], role: 'Personal & Dialogues' },
  { lobe: 'Occipital', colors: ['#FB7185', '#2DD4BF'], role: 'Behavior & Core' },
];

export const MemoryCenter: React.FC = () => {
  const {
    firebaseUser,
    memories: contextMemories,
    refreshMemories,
    preferences,
    updatePreferences,
    memoryCategoryFilter,
    setMemoryCategoryFilter,
  } = useFaiza();
  const uid = firebaseUser?.uid ?? null;

  const [memories, setMemories] = useState<MemoryItem[]>(contextMemories);
  const [isLoading, setIsLoading] = useState<boolean>(contextMemories.length === 0 && Boolean(uid));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [activeCluster, setActiveCluster] = useState<NeuralClusterId | 'ALL'>(() =>
    resolveInitialCluster(memoryCategoryFilter)
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showIndexDrawer, setShowIndexDrawer] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showWireOverlay, setShowWireOverlay] = useState<boolean>(true);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [zoomCommand, setZoomCommand] = useState<{ type: 'in' | 'out'; nonce: number } | null>(null);

  // Add Memory form state
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newType, setNewType] = useState<MemoryCategory>('IMPORTANT_CONTEXT');
  const [newContent, setNewContent] = useState<string>('');
  const [newImportance, setNewImportance] = useState<number>(3);
  const [newPinned, setNewPinned] = useState<boolean>(false);
  const [savingNew, setSavingNew] = useState<boolean>(false);

  // Confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<MemoryItem | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [deletingBusy, setDeletingBusy] = useState<boolean>(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const memoriesCountRef = useRef(memories.length);
  memoriesCountRef.current = memories.length;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncMemories = useCallback(async () => {
    if (!uid) {
      setMemories([]);
      setIsLoading(false);
      setLoadError('Sign in with your FAIZA account to access your Neural Memory Brain.');
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await apiClient.listMemories('ALL', '');
      if (!mountedRef.current) return;
      setMemories(list);
      void refreshMemories('ALL', '');
    } catch (err) {
      if (!mountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Unable to load saved memories.';
      if (memoriesCountRef.current > 0) {
        setActionError(msg);
      } else {
        setLoadError(msg);
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [refreshMemories, uid]);

  useEffect(() => {
    void syncMemories();
  }, [syncMemories]);

  const prevContextMemoriesRef = useRef(contextMemories);

  // Keep Brain synced if background chat memory extraction updates contextMemories
  useEffect(() => {
    if (!uid) return;
    if (prevContextMemoriesRef.current !== contextMemories) {
      prevContextMemoriesRef.current = contextMemories;
      setMemories(contextMemories);
    }
  }, [contextMemories, uid]);

  // Sync external category filter triggers
  useEffect(() => {
    if (memoryCategoryFilter && memoryCategoryFilter !== 'ALL') {
      setActiveCluster(resolveInitialCluster(memoryCategoryFilter));
    }
  }, [memoryCategoryFilter]);

  // Keyboard shortcuts (Escape exits fullscreen or closes detail panel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget || confirmClearAll) {
        setDeleteTarget(null);
        setConfirmClearAll(false);
      } else if (showAddForm) {
        setShowAddForm(false);
      } else if (selectedMemoryId) {
        setSelectedMemoryId(null);
      } else if (isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClearAll, deleteTarget, isFullscreen, selectedMemoryId, showAddForm]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Build deterministic 3D neural graph strictly from real DB memories
  const graph = useMemo(() => buildNeuralBrainGraph(memories), [memories]);

  const { clusterCounts, activeClusterCount, pinnedCount } = useMemo(() => {
    const counts: Record<NeuralClusterId, number> = {
      USER_IDENTITY: 0,
      PREFERENCES: 0,
      PERSONAL_INFO: 0,
      PROJECTS: 0,
      CONVERSATIONS: 0,
      IMPORTANT_FACTS: 0,
      BEHAVIORAL_INSTRUCTIONS: 0,
      OTHER_MEMORIES: 0,
    };
    let pinned = 0;
    for (const node of graph.nodes) {
      counts[node.clusterId] += 1;
      if (node.memory.isPinned) pinned += 1;
    }
    const populatedClusters = Object.values(counts).filter((c) => c > 0).length;
    return {
      clusterCounts: counts,
      activeClusterCount: populatedClusters,
      pinnedCount: pinned,
    };
  }, [graph.nodes]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const searchActive = normalizedQuery.length > 0;

  const matchingMemories = useMemo(() => {
    return memories.filter((m) => {
      const clusterId = mapMemoryToNeuralCluster(m.memoryType);
      if (activeCluster !== 'ALL' && clusterId !== activeCluster) return false;
      if (!normalizedQuery) return true;
      const clusterLabel = NEURAL_CLUSTERS[clusterId].label.toLowerCase();
      const rawLabel = formatRawCategoryLabel(m.memoryType).toLowerCase();
      return (
        m.title.toLowerCase().includes(normalizedQuery) ||
        m.memoryContent.toLowerCase().includes(normalizedQuery) ||
        m.memoryType.toLowerCase().includes(normalizedQuery) ||
        clusterLabel.includes(normalizedQuery) ||
        rawLabel.includes(normalizedQuery)
      );
    });
  }, [activeCluster, memories, normalizedQuery]);

  const matchingIds = useMemo(
    () => new Set(matchingMemories.map((m) => m.id)),
    [matchingMemories]
  );

  // Clear selection if selected memory was deleted
  useEffect(() => {
    if (selectedMemoryId && !graph.nodeMap[selectedMemoryId]) {
      setSelectedMemoryId(null);
    }
  }, [graph.nodeMap, selectedMemoryId]);

  const selectedMemory = useMemo(
    () => (selectedMemoryId ? memories.find((m) => m.id === selectedMemoryId) || null : null),
    [memories, selectedMemoryId]
  );

  const connectedNodes = useMemo(() => {
    if (!selectedMemoryId) return [];
    const ids = graph.neighborsById[selectedMemoryId] || [];
    return ids.map((id) => graph.nodeMap[id]).filter(Boolean);
  }, [graph.neighborsById, graph.nodeMap, selectedMemoryId]);

  const handleClusterSelect = (cluster: NeuralClusterId | 'ALL') => {
    setActiveCluster(cluster);
    setMemoryCategoryFilter(cluster);
    if (
      selectedMemoryId &&
      cluster !== 'ALL' &&
      graph.nodeMap[selectedMemoryId]?.clusterId !== cluster
    ) {
      setSelectedMemoryId(null);
    }
  };

  const handleFocusSearchMatch = (memoryId: string) => {
    setSelectedMemoryId(memoryId);
    setSearchFocused(false);
    setShowIndexDrawer(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && matchingMemories.length > 0) {
      e.preventDefault();
      handleFocusSearchMatch(matchingMemories[0].id);
    }
  };

  const handleSaveNewMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (!newTitle.trim() || !newContent.trim()) {
      setActionError('Memory title and content are required.');
      return;
    }
    setSavingNew(true);
    try {
      const created = await apiClient.createMemory({
        title: newTitle.trim(),
        memoryType: newType,
        memoryContent: newContent.trim(),
        importance: newImportance,
        isPinned: newPinned || newImportance >= 5,
      });
      setNewTitle('');
      setNewContent('');
      setNewImportance(3);
      setNewPinned(false);
      setShowAddForm(false);
      await syncMemories();
      setActiveCluster('ALL');
      setMemoryCategoryFilter('ALL');
      setSelectedMemoryId(created.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setSavingNew(false);
    }
  };

  const handleUpdateMemory = async (
    id: string,
    patch: Partial<Pick<MemoryItem, 'title' | 'memoryType' | 'memoryContent' | 'importance' | 'isPinned'>>
  ) => {
    setActionError(null);
    await apiClient.updateMemory(id, patch);
    await syncMemories();
  };

  const handleConfirmDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeletingBusy(true);
    setActionError(null);
    try {
      await apiClient.deleteMemory(deleteTarget.id);
      if (selectedMemoryId === deleteTarget.id) {
        setSelectedMemoryId(null);
      }
      setDeleteTarget(null);
      await syncMemories();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete memory.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setDeletingBusy(true);
    setActionError(null);
    try {
      await apiClient.clearAllMemories();
      setSelectedMemoryId(null);
      setConfirmClearAll(false);
      await syncMemories();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to clear memories.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const visibleCount =
    activeCluster === 'ALL' && !searchActive ? memories.length : matchingMemories.length;

  const wrapperClasses = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[#040714] text-slate-100 p-3 sm:p-5 overflow-hidden'
    : 'flex-1 min-h-0 faiza-mobile-scroll bg-[#F4F7FB] dark:bg-[#050814] p-3 sm:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))]';

  return (
    <div className={wrapperClasses}>
      <div
        className={
          isFullscreen
            ? 'flex-1 flex flex-col gap-3 min-h-0 max-w-[1620px] w-full mx-auto'
            : 'max-w-[1400px] mx-auto space-y-4'
        }
      >
        {/* Top FAIZA Neural Memory Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3.5 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl border border-cyan-400/45 bg-gradient-to-br from-[#0B1738] to-[#1A103D] text-cyan-300 flex items-center justify-center shrink-0"
              style={{ boxShadow: '0 0 22px rgba(34, 211, 238, 0.18)' }}
            >
              <Brain className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className={`font-display text-xl sm:text-2xl font-semibold truncate ${
                    isFullscreen ? 'text-white' : 'text-slate-900 dark:text-[#EAF0FA]'
                  }`}
                >
                  FAIZA Neural Memory Brain
                </h1>
                <span className="hidden sm:inline-flex items-center rounded-md border border-cyan-400/35 bg-cyan-400/12 px-2 py-0.5 font-mono text-[10px] font-medium text-cyan-600 dark:text-cyan-300 shrink-0">
                  3D CORTEX
                </span>
              </div>
              <p
                className={`text-xs sm:text-sm truncate ${
                  isFullscreen ? 'text-slate-300' : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                Anatomical multi-spectrum 3D memory cortex synced with {memories.length}{' '}
                {memories.length === 1 ? 'saved record' : 'saved records'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                void updatePreferences({ memoryEnabled: !preferences.memoryEnabled })
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                preferences.memoryEnabled
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-100 dark:bg-[#0D1326] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10'
              }`}
            >
              {preferences.memoryEnabled ? 'Memory Active' : 'Memory Paused'}
            </button>

            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setShowAddForm((v) => !v);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-400 text-[#050814] hover:bg-cyan-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Memory</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isFullscreen
                  ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                  : 'border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1124] text-slate-700 dark:text-slate-200 hover:border-cyan-400/45'
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </>
              )}
            </button>

            {memories.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium text-rose-500 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </header>

        {/* Real-Data Neural Metrics Summary Strip (hidden in fullscreen to maximize brain area) */}
        {!isFullscreen && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Memory Nodes
                </p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {memories.length}
                </p>
              </div>
              <Cpu className="w-4 h-4 text-cyan-500 dark:text-cyan-400 shrink-0" />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Synaptic Pathways
                </p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {graph.edges.length}
                </p>
              </div>
              <Share2 className="w-4 h-4 text-violet-500 dark:text-violet-400 shrink-0" />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Pinned Cores
                </p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {pinnedCount}
                </p>
              </div>
              <Pin className="w-4 h-4 text-pink-500 dark:text-pink-400 shrink-0" />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Active Clusters
                </p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {activeClusterCount}
                  <span className="text-xs text-slate-400 font-normal"> / 8</span>
                </p>
              </div>
              <Layers className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
            </div>
          </div>
        )}

        {actionError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-2.5 text-xs text-rose-500 dark:text-rose-300 flex items-center justify-between gap-3 shrink-0">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-mono underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Add Memory Form Drawer */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleSaveNewMemory(e)}
            className="rounded-2xl border border-cyan-400/40 bg-white dark:bg-[#0A1124] p-4 sm:p-5 space-y-3.5 shrink-0 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Add Neural Memory Node
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                aria-label="Close add memory form"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <label htmlFor="add-memory-title">Title</label>
                  <span className="tabular-nums">{newTitle.length}/120</span>
                </div>
                <input
                  id="add-memory-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Memory title (e.g. Preferred Tech Architecture)"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050916] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="add-memory-category" className="block text-[11px] font-mono text-slate-400">
                  Category Cluster
                </label>
                <select
                  id="add-memory-category"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as MemoryCategory)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050916] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                >
                  {MEMORY_FORM_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <label htmlFor="add-memory-content">Memory Details</label>
                <span className="tabular-nums">{newContent.length}/1000</span>
              </div>
              <textarea
                id="add-memory-content"
                rows={2}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                maxLength={1000}
                placeholder="Write the exact memory FAIZA should store and connect in her 3D neural graph..."
                className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050916] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 flex items-center gap-2.5">
                  <span>Importance ({newImportance}/5)</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={newImportance}
                    onChange={(e) => setNewImportance(Number(e.target.value))}
                    className="accent-cyan-400"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setNewPinned((v) => !v)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    newPinned
                      ? 'border-violet-400/55 bg-violet-500/18 text-violet-600 dark:text-violet-200'
                      : 'border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>{newPinned ? 'Pinned Core' : 'Pin Core'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={savingNew}
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-400 text-[#050814] hover:bg-cyan-300 disabled:opacity-50"
              >
                {savingNew ? 'Storing Node...' : 'Save Memory'}
              </button>
            </div>
          </form>
        )}

        {/* Search Bar & Cluster Filter Strip */}
        <div className="space-y-2.5 shrink-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input + Quick Jump Popover */}
            <div ref={searchContainerRef} className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search saved memories by text or category..."
                aria-label="Search memories"
                className={`w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl text-xs sm:text-sm border focus:outline-none focus:border-cyan-400 ${
                  isFullscreen
                    ? 'bg-[#091024] border-white/15 text-white placeholder:text-slate-400'
                    : 'bg-white dark:bg-[#0A1022] border-slate-200 dark:border-white/12 text-slate-900 dark:text-white placeholder:text-slate-400'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-cyan-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Live Matching Memories Quick-Jump Popover */}
              {searchFocused && searchActive && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-cyan-400/40 bg-[#070E22]/[0.97] shadow-2xl overflow-hidden">
                  {matchingMemories.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-300">
                      No matching memories found
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-white/8">
                      {matchingMemories.slice(0, 8).map((m) => {
                        const cluster = NEURAL_CLUSTERS[mapMemoryToNeuralCluster(m.memoryType)];
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleFocusSearchMatch(m.id)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-cyan-400/12 transition-colors flex items-start gap-2.5"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                              style={{ backgroundColor: cluster.color }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {m.title}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {m.memoryContent}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Real Memory Count & Sync Indicator */}
            <div className="flex items-center justify-between md:justify-end gap-3 text-xs font-mono tabular-nums">
              <span className={isFullscreen ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'}>
                {searchActive && matchingMemories.length === 0
                  ? 'No matching memories found'
                  : `${visibleCount} of ${memories.length} nodes visible`}
              </span>
              <button
                type="button"
                onClick={() => void syncMemories()}
                aria-label="Sync memories from database"
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                  isFullscreen
                    ? 'border-white/15 bg-[#091024] text-slate-200 hover:border-cyan-400/50'
                    : 'border-slate-200 dark:border-white/12 bg-white dark:bg-[#0A1022] text-slate-700 dark:text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* 8 Visual Category Clusters Legend / Filter Bar */}
          <div
            role="group"
            aria-label="Neural memory category clusters"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            <button
              type="button"
              onClick={() => handleClusterSelect('ALL')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                activeCluster === 'ALL'
                  ? 'border-cyan-400/70 bg-cyan-400/16 text-cyan-700 dark:text-cyan-200'
                  : isFullscreen
                    ? 'border-white/10 bg-[#0A1022] text-slate-300 hover:text-white'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Clusters ({memories.length})
            </button>

            {NEURAL_CLUSTER_LIST.map((cluster) => {
              const active = activeCluster === cluster.id;
              const count = clusterCounts[cluster.id];
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => handleClusterSelect(cluster.id)}
                  style={
                    active
                      ? {
                          borderColor: cluster.color,
                          boxShadow: `0 0 14px ${cluster.color}28`,
                        }
                      : undefined
                  }
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-[#0F1A38] text-white'
                      : isFullscreen
                        ? 'border-white/10 bg-[#0A1022] text-slate-300 hover:border-white/25'
                        : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A1022] text-slate-600 dark:text-slate-300 hover:border-cyan-400/35'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: cluster.color,
                      boxShadow: count > 0 ? `0 0 8px ${cluster.color}` : undefined,
                    }}
                  />
                  <span>{cluster.label}</span>
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive 3D Sculpted Brain Viewport */}
        <section
          aria-label="Holographic Neural Memory Workspace"
          className={`relative rounded-2xl border border-cyan-500/30 bg-[#040714] overflow-hidden shadow-2xl ${
            isFullscreen ? 'flex-1 min-h-[340px]' : 'h-[62vh] min-h-[450px] max-h-[760px]'
          }`}
        >
          <NeuralBrainCanvas
            graph={graph}
            selectedMemoryId={selectedMemoryId}
            onSelectMemory={setSelectedMemoryId}
            activeClusterFilter={activeCluster}
            matchingIds={matchingIds}
            searchActive={searchActive}
            resetNonce={resetNonce}
            zoomCommand={zoomCommand}
            autoRotate={autoRotate}
            showWireOverlay={showWireOverlay}
          />

          {/* Top-Left Guidance Strip (no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 max-w-[60%] sm:max-w-md rounded-xl border border-white/12 bg-[#070E22]/[0.90] px-3 py-2 text-[11px] text-slate-300">
            <span className="font-medium text-cyan-300">3D Cortex Controls</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span>Drag to orbit · Pinch or scroll to zoom · Tap node to inspect</span>
          </div>

          {/* Top-Right Camera & Overlay Controls */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowWireOverlay((v) => !v)}
              aria-label="Toggle holographic sulci contour filaments"
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                showWireOverlay
                  ? 'border-cyan-400/55 bg-[#0A1838]/[0.92] text-cyan-200'
                  : 'border-white/15 bg-[#070E22]/[0.92] text-slate-300 hover:border-cyan-400/45'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Holo Contours</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              aria-label={autoRotate ? 'Pause brain rotation' : 'Resume brain rotation'}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#070E22]/[0.92] text-xs font-medium text-slate-200 hover:border-cyan-400/50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoRotate ? 'Pause' : 'Spin'}</span>
            </button>

            <button
              type="button"
              onClick={() => setZoomCommand((prev) => ({ type: 'in', nonce: (prev?.nonce || 0) + 1 }))}
              aria-label="Zoom in brain"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-[#070E22]/[0.92] text-slate-200 hover:border-cyan-400/50 transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setZoomCommand((prev) => ({ type: 'out', nonce: (prev?.nonce || 0) + 1 }))}
              aria-label="Zoom out brain"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-[#070E22]/[0.92] text-slate-200 hover:border-cyan-400/50 transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMemoryId(null);
                setResetNonce((n) => n + 1);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#070E22]/[0.92] text-xs font-medium text-slate-200 hover:border-cyan-400/50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset View</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIndexDrawer((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                showIndexDrawer
                  ? 'border-cyan-400/60 bg-[#0D1E46]/[0.95] text-cyan-200'
                  : 'border-white/15 bg-[#070E22]/[0.92] text-slate-200 hover:border-cyan-400/50'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Memory List</span>
            </button>
          </div>

          {/* Bottom-Right Subtle Anatomical Lobe Spectrum Key */}
          {!selectedMemory && !showIndexDrawer && memories.length > 0 && (
            <div
              aria-label="Anatomical Cortex Spectrum"
              className="pointer-events-none hidden md:flex items-center gap-3 absolute bottom-3 right-4 z-10 rounded-xl border border-white/12 bg-[#070E22]/[0.90] px-3.5 py-2 text-[11px] text-slate-300"
            >
              {ANATOMY_SPECTRUM_GUIDE.map((region) => (
                <div key={region.lobe} className="flex items-center gap-1.5">
                  <span
                    className="w-3 h-2 rounded-sm shrink-0"
                    style={{
                      background: `linear-gradient(90deg, ${region.colors[0]}, ${region.colors[1]})`,
                    }}
                  />
                  <span className="font-medium text-white">{region.lobe}</span>
                </div>
              ))}
            </div>
          )}

          {/* Loading State Overlay */}
          {isLoading && memories.length === 0 && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#040714]/85 p-4">
              <div className="rounded-2xl border border-cyan-400/35 bg-[#070E22]/[0.96] px-6 py-5 text-center space-y-2 max-w-sm">
                <RefreshCw className="w-6 h-6 text-cyan-300 animate-spin mx-auto" />
                <p className="font-display text-sm font-semibold text-white">
                  Loading Neural Memory Bank
                </p>
                <p className="text-xs text-slate-400">
                  Mapping your saved database memories into 3D cortical lobes...
                </p>
              </div>
            </div>
          )}

          {/* Error State Overlay */}
          {!isLoading && loadError && memories.length === 0 && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
              <div className="rounded-2xl border border-rose-500/45 bg-[#070E22]/[0.96] px-6 py-5 text-center space-y-3 max-w-md">
                <p className="font-display text-sm font-semibold text-white">
                  Unable to Load Memories
                </p>
                <p className="text-xs text-rose-200">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void syncMemories()}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-400 text-[#050814] text-xs font-semibold hover:bg-cyan-300"
                >
                  Retry Connection
                </button>
              </div>
            </div>
          )}

          {/* Empty Memory Bank Overlay */}
          {!isLoading && !loadError && memories.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-4">
              <div className="pointer-events-auto rounded-2xl border border-cyan-400/35 bg-[#070E22]/[0.95] px-5 py-4 text-center space-y-2.5 max-w-md shadow-2xl">
                <p className="font-display text-sm font-semibold text-white">
                  No Stored Memories Yet
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  FAIZA automatically extracts important memories from your conversations when Memory is active, or you can store your first neural node manually.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-400 text-[#050814] text-xs font-semibold hover:bg-cyan-300 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Memory</span>
                </button>
              </div>
            </div>
          )}

          {/* Empty Search / Filter State Overlay */}
          {!isLoading && memories.length > 0 && matchingMemories.length === 0 && !selectedMemory && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-4">
              <div className="pointer-events-auto rounded-xl border border-white/15 bg-[#070E22]/[0.95] px-4 py-3 text-center space-y-2 max-w-sm shadow-2xl">
                <p className="text-xs font-medium text-white">
                  {searchActive
                    ? 'No matching memories found'
                    : 'No memories stored in this category cluster'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    handleClusterSelect('ALL');
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-cyan-400/40 text-xs text-cyan-300 hover:bg-cyan-400/10"
                >
                  Show All Memories
                </button>
              </div>
            </div>
          )}

          {/* Quick Accessible Memory Index Drawer */}
          {showIndexDrawer && !selectedMemory && (
            <aside
              aria-label="Memory Index"
              className="absolute z-20 bottom-3 left-3 right-3 md:left-auto md:top-16 md:bottom-3 md:right-4 md:w-80 rounded-2xl border border-cyan-400/30 bg-[#070E22]/[0.96] p-3.5 flex flex-col gap-2.5 max-h-[58dvh] md:max-h-none shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-semibold text-white">
                  Indexed Nodes ({matchingMemories.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowIndexDrawer(false)}
                  aria-label="Close memory list"
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {matchingMemories.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No matching memories found
                </p>
              ) : (
                <div className="flex-1 overflow-y-auto divide-y divide-white/8 pr-1">
                  {matchingMemories.map((m) => {
                    const cluster = NEURAL_CLUSTERS[mapMemoryToNeuralCluster(m.memoryType)];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleFocusSearchMatch(m.id)}
                        className="w-full text-left py-2.5 px-2 rounded-lg hover:bg-cyan-400/12 transition-colors space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: cluster.color }}
                          />
                          <span className="text-xs font-semibold text-white truncate">
                            {m.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-2">
                          {m.memoryContent}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>
          )}

          {/* Floating Selected Memory Detail Panel */}
          {selectedMemory && (
            <div className="absolute z-20 bottom-3 left-3 right-3 md:left-auto md:top-16 md:bottom-3 md:right-4 flex justify-end items-end md:items-stretch pointer-events-none">
              <div className="pointer-events-auto w-full md:w-auto flex">
                <MemoryDetailPanel
                  memory={selectedMemory}
                  connectedNodes={connectedNodes}
                  onSelectMemory={(id) => setSelectedMemoryId(id)}
                  onUpdateMemory={handleUpdateMemory}
                  onRequestDelete={(m) => setDeleteTarget(m)}
                  onClose={() => setSelectedMemoryId(null)}
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Delete Single Memory Confirmation Modal */}
      <MemoryConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Memory Node?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from FAIZA's memory database? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Memory"
        busy={deletingBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDeleteSingle()}
      />

      {/* Clear All Memories Confirmation Modal */}
      <MemoryConfirmModal
        open={confirmClearAll}
        title="Erase All Neural Memories?"
        description={`Permanently delete all ${memories.length} saved memories from FAIZA's database? This cannot be undone.`}
        confirmLabel="Erase All Memories"
        busy={deletingBusy}
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={() => void handleConfirmClearAll()}
      />
    </div>
  );
};
