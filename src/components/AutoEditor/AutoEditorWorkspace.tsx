import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  History,
  LayoutTemplate,
  Loader2,
  Menu,
  MoreHorizontal,
  Music,
  PanelLeft,
  PanelRight,
  Save,
  SlidersHorizontal,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAspectRatio,
  AutoEditorCapabilities,
  AutoEditorPlatform,
  AutoEditorProjectDetail,
  AutoEditorProjectSummary,
  AutoEditorRenderJobRecord,
  AutoEditorSilenceRange,
  AutoEditorTranscriptSegment,
} from '../../types/autoEditor.ts';
import type { TypographyLayerConfig } from '../../types/vfxEngine.ts';
import {
  cancelAutoEditorJobApi,
  connectAutoEditorWebSocket,
  createAutoEditorProject,
  deleteAutoEditorProject,
  exportAutoEditorToMotion,
  fetchAutoEditorCapabilities,
  fetchAutoEditorJob,
  fetchAutoEditorProjectDetail,
  listAutoEditorProjects,
  regenerateAutoEditorPlan,
  retryAutoEditorJobApi,
  saveAutoEditorPlan,
  startAutoEditorAnalysis,
  startAutoEditorRender,
  updateAutoEditorSilences,
  updateAutoEditorTranscript,
  uploadAutoEditorFileChunked,
  uploadAutoEditorSmallAsset,
} from '../../services/autoEditor/autoEditorClient.ts';
import { getMotionTemplateById } from '../../services/vfxEngine/motionLibrary.ts';
import { applyTemplateToVfxPlan, createDefaultVfxPlan } from '../../services/vfxEngine/vfxDefaults.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { PlanUpgradeModal } from '../Billing/PlanUpgradeModal.tsx';
import { AutoEditorAnalysisPanel } from './AutoEditorAnalysisPanel.tsx';
import { AutoEditorRenderModal } from './AutoEditorRenderModal.tsx';
import { AutoEditorMediaPanel } from './AutoEditorMediaPanel.tsx';
import { AutoEditorStudioPreview } from './AutoEditorStudioPreview.tsx';
import { AutoEditorPropertiesPanel } from './AutoEditorPropertiesPanel.tsx';
import { AutoEditorTimeline } from './AutoEditorTimeline.tsx';
import {
  StudioAudioSection,
  StudioExportHistorySection,
  StudioMotionGraphicsSection,
  StudioPlansCreditsSection,
  StudioProjectsSection,
  StudioTemplatesSection,
  StudioTypography3DSection,
} from './AutoEditorStudioSections.tsx';
import {
  DEFAULT_TRACK_STATE,
  clonePlan,
  computePlanDuration,
  recomputeCutTimeline,
  type InspectorTab,
  type SelectedTimelineItem,
  type StudioNavSection,
  type TimelineTrackId,
  type TimelineTrackMap,
} from './studioTypes.ts';

interface Props {
  onOpenInManualEditor?: (motionProject: Record<string, unknown>) => void;
}

const NAV_ITEMS: Array<{
  id: StudioNavSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'auto_editor', label: 'Auto Editor', shortLabel: 'Editor', icon: Wand2 },
  { id: 'projects', label: 'My Projects', shortLabel: 'Projects', icon: FolderOpen },
  { id: 'templates', label: 'Templates', shortLabel: 'Templates', icon: LayoutTemplate },
  { id: 'motion_graphics', label: 'Motion Graphics', shortLabel: 'Motion', icon: Sparkles },
  { id: 'typography_3d', label: '3D Typography', shortLabel: '3D Text', icon: Type },
  { id: 'audio_studio', label: 'Audio Studio', shortLabel: 'Audio', icon: Music },
  { id: 'export_history', label: 'Export History', shortLabel: 'Exports', icon: History },
  { id: 'plans_credits', label: 'Plans & Credits', shortLabel: 'Plans', icon: CreditCard },
];

const MAX_HISTORY = 40;

export const AutoEditorWorkspace: React.FC<Props> = ({ onOpenInManualEditor }) => {
  const { entitlement, setActivePage } = useFaiza();

  // Studio navigation & responsive panel toggles
  const [section, setSection] = useState<StudioNavSection>('auto_editor');
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [showMediaPanel, setShowMediaPanel] = useState(true);
  const [showPropertiesPanel, setShowPropertiesPanel] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'media' | 'properties' | 'more'>('none');
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  // Project & backend state
  const [capabilities, setCapabilities] = useState<AutoEditorCapabilities | null>(null);
  const [projects, setProjects] = useState<AutoEditorProjectSummary[]>([]);
  const [activeProject, setActiveProject] = useState<AutoEditorProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Working draft plan + Undo/Redo history
  const [draftPlan, setDraftPlan] = useState<AutoEditPlan | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [historyPast, setHistoryPast] = useState<AutoEditPlan[]>([]);
  const [historyFuture, setHistoryFuture] = useState<AutoEditPlan[]>([]);

  // Transport & timeline state
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [mediaDurationSec, setMediaDurationSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackState, setTrackState] = useState<TimelineTrackMap>(DEFAULT_TRACK_STATE);
  const [selectedItem, setSelectedItem] = useState<SelectedTimelineItem>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('text');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(64);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const lastUploadRef = useRef<{
    file: File;
    config: {
      title: string;
      description: string;
      targetPlatform: AutoEditorPlatform;
      aspectRatio: AutoEditorAspectRatio;
      stylePreset: string;
      language: string;
      silenceThresholdDb: number;
      silenceMinSec: number;
    };
  } | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  // Render modal & active job
  const [renderOpen, setRenderOpen] = useState(false);
  const [activeJob, setActiveJob] = useState<AutoEditorRenderJobRecord | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  const refreshProjectList = useCallback(async () => {
    const list = await listAutoEditorProjects();
    setProjects(list);
    return list;
  }, []);

  const syncDraftFromDetail = useCallback((detail: AutoEditorProjectDetail, resetHistory = true) => {
    const rec = detail.plans.find((p) => p.id === detail.activePlanId) || detail.plans[0] || null;
    if (rec) {
      setDraftPlan(clonePlan(rec.plan));
      setIsDirty(false);
      if (resetHistory) {
        setHistoryPast([]);
        setHistoryFuture([]);
      }
    } else {
      setDraftPlan(null);
      setIsDirty(false);
    }
    const probeDur = detail.latestAnalysis?.probe.durationSec || detail.sourceDurationSec || 0;
    if (probeDur > 0) setMediaDurationSec(probeDur);
  }, []);

  const loadProject = useCallback(
    async (projectId: string, resetHistory = true) => {
      const detail = await fetchAutoEditorProjectDetail(projectId);
      setActiveProject(detail);
      syncDraftFromDetail(detail, resetHistory);
      const latestJob = detail.jobs[0] || null;
      setActiveJob(latestJob);
      return detail;
    },
    [syncDraftFromDetail]
  );

  // Bootstrap
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [caps, list] = await Promise.all([
          fetchAutoEditorCapabilities().catch(() => null),
          listAutoEditorProjects(),
        ]);
        if (!mounted) return;
        setCapabilities(caps);
        setProjects(list);
        if (list.length > 0) {
          await loadProject(list[0].id);
        }
      } catch (err) {
        if (mounted) setBannerError(err instanceof Error ? err.message : 'Failed to load Auto Editor.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadProject]);

  // WebSocket live updates
  const activeProjectId = activeProject?.id;
  const activeJobId = activeJob?.id;
  const activeJobStatus = activeJob?.status;

  useEffect(() => {
    if (!activeProjectId) return;
    let disconnect: (() => void) | null = null;
    let cancelled = false;
    void connectAutoEditorWebSocket({
      projectId: activeProjectId,
      onEvent: (evt) => {
        if (evt.jobId && ['job_progress', 'job_completed', 'job_failed', 'job_cancelled'].includes(evt.type)) {
          setActiveJob((prev) => {
            if (!prev || prev.id !== evt.jobId) return prev;
            const p = evt.payload;
            return {
              ...prev,
              status: (p.status as AutoEditorRenderJobRecord['status']) || prev.status,
              stage: (p.stage as AutoEditorRenderJobRecord['stage']) || prev.stage,
              stageLabel: String(p.stageLabel || prev.stageLabel),
              progressPct: Number(p.progressPct ?? prev.progressPct),
              errorMessage: (p.errorMessage as string | null) ?? prev.errorMessage,
              outputAssetId: (p.outputAssetId as string | null) ?? prev.outputAssetId,
            };
          });
          if (evt.type === 'job_completed' || evt.type === 'job_failed' || evt.type === 'job_cancelled') {
            void loadProject(activeProjectId, false);
            void refreshProjectList();
          }
        }
      },
    }).then((fn) => {
      if (cancelled) fn();
      else disconnect = fn;
    });
    return () => {
      cancelled = true;
      disconnect?.();
    };
  }, [activeProjectId, loadProject, refreshProjectList]);

  // Polling fallback while a job is active
  useEffect(() => {
    if (!activeJobId || (activeJobStatus !== 'queued' && activeJobStatus !== 'running')) return;
    const timer = setInterval(async () => {
      try {
        const updated = await fetchAutoEditorJob(activeJobId);
        setActiveJob(updated);
        if (updated.status === 'completed' || updated.status === 'failed' || updated.status === 'cancelled') {
          if (activeProjectId) {
            await loadProject(activeProjectId, false);
            await refreshProjectList();
          }
          if (updated.status === 'completed') {
            showToast(updated.jobType === 'analyze' ? 'Video analysis & AI plan ready.' : 'Export verified & ready.');
          }
        }
      } catch {
        // transient poll error ignored
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [activeJobId, activeJobStatus, activeProjectId, loadProject, refreshProjectList, showToast]);

  // History helpers
  const pushHistorySnapshot = useCallback((snapshot: AutoEditPlan) => {
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), clonePlan(snapshot)]);
    setHistoryFuture([]);
  }, []);

  const handleChangePlan = useCallback(
    (updater: (prev: AutoEditPlan) => AutoEditPlan, label?: string) => {
      setDraftPlan((prev) => {
        if (!prev) return prev;
        if (label) {
          setHistoryPast((h) => [...h.slice(-(MAX_HISTORY - 1)), clonePlan(prev)]);
          setHistoryFuture([]);
        }
        const next = updater(prev);
        setIsDirty(true);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0 || !draftPlan) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((fut) => [clonePlan(draftPlan), ...fut.slice(0, MAX_HISTORY - 1)]);
      setDraftPlan(clonePlan(previous));
      setIsDirty(true);
      return past.slice(0, -1);
    });
  }, [draftPlan]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0 || !draftPlan) return fut;
      const next = fut[0];
      setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), clonePlan(draftPlan)]);
      setDraftPlan(clonePlan(next));
      setIsDirty(true);
      return fut.slice(1);
    });
  }, [draftPlan]);

  const handleSavePlan = useCallback(async () => {
    if (!activeProject || !activeProject.activePlanId || !draftPlan) return;
    setSavingPlan(true);
    try {
      await saveAutoEditorPlan(activeProject.id, activeProject.activePlanId, draftPlan);
      setIsDirty(false);
      await loadProject(activeProject.id, false);
      showToast('Timeline edits saved.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to save timeline changes.');
    } finally {
      setSavingPlan(false);
    }
  }, [activeProject, draftPlan, loadProject, showToast]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedItem || !draftPlan) return;
    if (trackState[selectedItem.track].locked) {
      showToast('Unlock this track before deleting items.');
      return;
    }
    pushHistorySnapshot(draftPlan);
    handleChangePlan((prev) => {
      if (selectedItem.track === 'video') {
        if (prev.cuts.length <= 1) return prev;
        return { ...prev, cuts: recomputeCutTimeline(prev.cuts.filter((c) => c.id !== selectedItem.id)) };
      }
      if (selectedItem.track === 'captions') {
        return {
          ...prev,
          captions: { ...prev.captions, items: prev.captions.items.filter((c) => c.id !== selectedItem.id) },
        };
      }
      if (selectedItem.track === 'typography' && prev.vfx) {
        return {
          ...prev,
          vfx: { ...prev.vfx, typographyLayers: prev.vfx.typographyLayers.filter((l) => l.id !== selectedItem.id) },
        };
      }
      if (selectedItem.track === 'overlays') {
        return { ...prev, typography: prev.typography.filter((o) => o.id !== selectedItem.id) };
      }
      if (selectedItem.track === 'motion_graphics' && selectedItem.id === 'product_animation' && prev.vfx) {
        return {
          ...prev,
          vfx: { ...prev.vfx, productAnimation: { ...prev.vfx.productAnimation, enabled: false } },
        };
      }
      if (selectedItem.track === 'audio' && prev.vfx) {
        return {
          ...prev,
          vfx: { ...prev.vfx, sfxEvents: prev.vfx.sfxEvents.filter((s) => s.id !== selectedItem.id) },
        };
      }
      return prev;
    });
    setSelectedItem(null);
  }, [selectedItem, draftPlan, trackState, pushHistorySnapshot, handleChangePlan, showToast]);

  const handleSplitAtPlayhead = useCallback(() => {
    if (!draftPlan || trackState.video.locked) return;
    const idx = draftPlan.cuts.findIndex(
      (c) => currentTimeSec > c.timelineStartSec + 0.25 && currentTimeSec < c.timelineStartSec + c.durationSec - 0.25
    );
    if (idx < 0) {
      showToast('Move the playhead inside a video clip to split.');
      return;
    }
    const target = draftPlan.cuts[idx];
    const speed = target.speed > 0.1 ? target.speed : 1;
    const splitSrc = target.sourceStartSec + (currentTimeSec - target.timelineStartSec) * speed;
    pushHistorySnapshot(draftPlan);
    handleChangePlan((prev) => {
      const nextCuts = [...prev.cuts];
      const first = { ...target, sourceEndSec: Number(splitSrc.toFixed(3)) };
      const second = {
        ...target,
        id: `cut_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        sourceStartSec: Number(splitSrc.toFixed(3)),
      };
      nextCuts.splice(idx, 1, first, second);
      return { ...prev, cuts: recomputeCutTimeline(nextCuts) };
    });
    showToast('Clip split at playhead.');
  }, [draftPlan, trackState.video.locked, currentTimeSec, pushHistorySnapshot, handleChangePlan, showToast]);

  const effectiveFps = draftPlan?.outputFormat.fps || activeProject?.latestAnalysis?.probe.fps || 30;
  const totalDuration = useMemo(
    () => Math.max(mediaDurationSec, computePlanDuration(draftPlan), 1),
    [mediaDurationSec, draftPlan]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (section !== 'auto_editor') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTimeSec((t) => Math.max(0, t - 1 / Math.max(12, effectiveFps)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTimeSec((t) => Math.min(totalDuration, t + 1 / Math.max(12, effectiveFps)));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isDirty) void handleSavePlan();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setSnapEnabled((s) => !s);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedItem) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, effectiveFps, totalDuration, handleUndo, handleRedo, handleSavePlan, isDirty, selectedItem, handleDeleteSelected]);

  // Project Actions
  const handleCreateNewProject = () => {
    setActiveProject(null);
    setDraftPlan(null);
    setIsDirty(false);
    setActiveJob(null);
    setUploadPct(0);
    setUploadError(null);
    setSelectedItem(null);
    setCurrentTimeSec(0);
    setSection('auto_editor');
    setShowMediaPanel(true);
    setMobileDrawer('media');
  };

  const handleDuplicateProject = async (summary: AutoEditorProjectSummary) => {
    try {
      const copyTitle = `${summary.title} (Copy)`.slice(0, 120);
      const created = await createAutoEditorProject({
        title: copyTitle,
        targetPlatform: summary.targetPlatform,
        aspectRatio: summary.aspectRatio,
        stylePreset: summary.stylePreset,
        language: summary.language,
        silenceThresholdDb: summary.silenceThresholdDb,
        silenceMinSec: summary.silenceMinSec,
      });
      await refreshProjectList();
      await loadProject(created.id);
      showToast(`Created copy "${copyTitle}".`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to duplicate project.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteAutoEditorProject(id);
      const list = await refreshProjectList();
      if (activeProject?.id === id) {
        setActiveProject(null);
        setDraftPlan(null);
        setIsDirty(false);
        if (list[0]) await loadProject(list[0].id);
      }
      showToast('Project deleted.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  const handleStartUpload = async (
    file: File,
    config: {
      title: string;
      description: string;
      targetPlatform: AutoEditorPlatform;
      aspectRatio: AutoEditorAspectRatio;
      stylePreset: string;
      language: string;
      silenceThresholdDb: number;
      silenceMinSec: number;
    }
  ) => {
    lastUploadRef.current = { file, config };
    setUploadError(null);
    setBannerError(null);
    setUploading(true);
    setUploadPct(0);
    setUploadStatusText('Preparing upload session…');
    const ctrl = new AbortController();
    uploadAbortRef.current = ctrl;

    try {
      let projectId = activeProject?.id;
      if (!projectId || activeProject?.sourceAssetId) {
        const created = await createAutoEditorProject(config);
        projectId = created.id;
      }
      const result = await uploadAutoEditorFileChunked({
        projectId,
        file,
        kind: 'source_video',
        chunkSizeBytes: capabilities?.chunkSizeBytes,
        signal: ctrl.signal,
        onProgress: (info) => {
          setUploadPct(info.pct);
          setUploadStatusText(
            `Chunk ${info.chunkIndex}/${info.totalChunks} (${(info.uploadedBytes / (1024 * 1024)).toFixed(1)} MB)`
          );
        },
      });
      setUploadStatusText('Verified by FFprobe.');
      await refreshProjectList();
      await loadProject(projectId);
      setMobileDrawer('none');
      showToast(`Uploaded ${result.asset.originalFilename}.`);
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setUploadError(err instanceof Error ? err.message : 'Upload failed.');
      }
    } finally {
      setUploading(false);
      uploadAbortRef.current = null;
    }
  };

  const handleAnalyze = async () => {
    if (!activeProject) return;
    try {
      setBannerError(null);
      const { jobId } = await startAutoEditorAnalysis(activeProject.id);
      const job = await fetchAutoEditorJob(jobId);
      setActiveJob(job);
      showToast('AI Video Analysis queued…');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to start analysis.');
    }
  };

  const handleSaveTranscript = async (segments: AutoEditorTranscriptSegment[]) => {
    if (!activeProject) return;
    await updateAutoEditorTranscript(activeProject.id, segments);
    await loadProject(activeProject.id, false);
    showToast('Transcript saved.');
  };

  const handleUpdateSilences = async (ranges: AutoEditorSilenceRange[]) => {
    if (!activeProject) return;
    await updateAutoEditorSilences(activeProject.id, { silenceRanges: ranges });
    await loadProject(activeProject.id, false);
    showToast('Silence cuts updated.');
  };

  const handleRedetectSilences = async (noiseDb: number, minSec: number) => {
    if (!activeProject) return;
    await updateAutoEditorSilences(activeProject.id, {
      redetect: true,
      silenceThresholdDb: noiseDb,
      silenceMinSec: minSec,
    });
    await loadProject(activeProject.id, false);
    showToast('Silences re-detected.');
  };

  const handleRegeneratePlan = async (prompt?: string) => {
    if (!activeProject) return;
    try {
      await regenerateAutoEditorPlan(activeProject.id, { prompt });
      await loadProject(activeProject.id, true);
      setAnalysisOpen(false);
      setSection('auto_editor');
      showToast('New AI Edit Plan generated.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to generate AI plan.');
    }
  };

  const handleUploadBgm = async (file: File) => {
    if (!activeProject) return;
    const asset = await uploadAutoEditorSmallAsset(activeProject.id, file, 'bgm');
    await loadProject(activeProject.id, false);
    showToast(`BGM "${asset.originalFilename}" added.`);
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = getMotionTemplateById(templateId);
    if (!tpl || !draftPlan) return;
    handleChangePlan((prev) => {
      const baseVfx = prev.vfx || createDefaultVfxPlan({ enabled: true });
      const cutTimes = prev.cuts.slice(0, -1).map((c) => c.timelineStartSec + c.durationSec);
      const nextVfx = applyTemplateToVfxPlan(baseVfx, tpl, cutTimes);
      return { ...prev, vfx: nextVfx };
    }, 'apply_template');
    setSection('auto_editor');
    showToast(`Template "${tpl.name}" applied.`);
  };

  const handleAddTypographyLayer = (layer: TypographyLayerConfig) => {
    if (!draftPlan) return;
    handleChangePlan((prev) => {
      const nv = prev.vfx ? { ...prev.vfx, enabled: true } : createDefaultVfxPlan({ enabled: true });
      return {
        ...prev,
        vfx: { ...nv, typographyLayers: [...nv.typographyLayers, layer] },
      };
    }, 'add_typography');
    setSelectedItem({ track: 'typography', id: layer.id });
    setInspectorTab('3d');
    setSection('auto_editor');
    showToast('3D headline added to timeline.');
  };

  const handleStartRender = async (settings: {
    jobType: 'preview_render' | 'final_render';
    resolution: AutoEditPlan['outputFormat']['resolution'];
    fps: number;
    quality: AutoEditPlan['renderSettings']['quality'];
    codec: AutoEditPlan['outputFormat']['codec'];
    burnCaptions: boolean;
  }) => {
    if (!activeProject || !activeProject.activePlanId) return;
    if (isDirty && draftPlan) {
      await saveAutoEditorPlan(activeProject.id, activeProject.activePlanId, draftPlan);
      setIsDirty(false);
    }
    const { jobId } = await startAutoEditorRender(activeProject.id, activeProject.activePlanId, settings);
    const job = await fetchAutoEditorJob(jobId);
    setActiveJob(job);
    showToast('Render job queued.');
  };

  const handleExportToManual = async () => {
    if (!activeProject) return;
    const motionProject = await exportAutoEditorToMotion(activeProject.id, activeProject.activePlanId || undefined);
    setRenderOpen(false);
    if (onOpenInManualEditor) {
      onOpenInManualEditor(motionProject);
    } else {
      showToast('Exported plan prepared for Manual Editor.');
    }
  };

  const sourceAsset =
    activeProject?.assets.find((a) => a.kind === 'proxy_video') ||
    activeProject?.assets.find((a) => a.kind === 'source_video') ||
    null;
  const bgmAssets = activeProject?.assets.filter((a) => a.kind === 'bgm') || [];
  const isJobRunning = activeJob?.status === 'queued' || activeJob?.status === 'running';

  const handleToggleTrackProp = (track: TimelineTrackId, prop: 'visible' | 'locked' | 'muted') => {
    setTrackState((prev) => ({
      ...prev,
      [track]: { ...prev[track], [prop]: !prev[track][prop] },
    }));
  };

  const handleSelectItem = (item: SelectedTimelineItem) => {
    setSelectedItem(item);
    if (item?.track === 'captions' || item?.track === 'overlays') setInspectorTab('text');
    else if (item?.track === 'typography') setInspectorTab('3d');
    else if (item?.track === 'video') setInspectorTab('motion');
    else if (item?.track === 'audio') setInspectorTab('audio');
    else if (item?.track === 'motion_graphics') setInspectorTab('transform');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#05070B] text-slate-100">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop / Tablet Primary Navigation Rail */}
        <nav
          aria-label="Studio navigation"
          className={`hidden md:flex flex-col shrink-0 border-r border-white/[0.08] bg-[#070B13] transition-[width] duration-150 ${
            navCollapsed ? 'w-[54px]' : 'w-[184px]'
          }`}
        >
          <div className="h-11 shrink-0 flex items-center justify-between px-2.5 border-b border-white/[0.08]">
            {!navCollapsed && (
              <span className="font-display text-xs font-semibold tracking-tight text-slate-100 truncate">
                Auto Editor
              </span>
            )}
            <button
              type="button"
              onClick={() => setNavCollapsed((c) => !c)}
              className="h-7 w-7 rounded inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] mx-auto"
              aria-label={navCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {navCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={navCollapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full h-9 px-2.5 rounded-md flex items-center gap-2.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    active
                      ? 'bg-cyan-400/14 text-cyan-200 border border-cyan-400/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] border border-transparent'
                  } ${navCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!navCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Studio Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Compact Top Header Bar */}
          <header className="h-11 shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#080C16] px-3">
            <div className="flex items-center gap-2 min-w-0">
              {section === 'auto_editor' && (
                <button
                  type="button"
                  onClick={() => setShowMediaPanel((v) => !v)}
                  className={`hidden lg:inline-flex h-8 w-8 rounded items-center justify-center transition-colors ${
                    showMediaPanel ? 'bg-white/[0.08] text-slate-100' : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                  aria-label="Toggle media panel"
                  title="Toggle media panel"
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
              )}
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                  {activeProject ? activeProject.title : 'FAIZA Auto Editor'}
                </div>
              </div>
              {activeProject && (
                <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  · {activeProject.aspectRatio} · {isDirty ? 'Unsaved' : activeProject.status.replace('_', ' ')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {section === 'auto_editor' && activeProject?.latestAnalysis && (
                <button
                  type="button"
                  onClick={() => setAnalysisOpen(true)}
                  className="h-8 px-2.5 rounded-md border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                >
                  Analysis
                </button>
              )}
              {activeProject && (
                <button
                  type="button"
                  onClick={() => void handleDuplicateProject(activeProject)}
                  className="hidden sm:inline-flex h-8 w-8 rounded-md border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.07] items-center justify-center"
                  aria-label="Duplicate project"
                  title="Duplicate project"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
              {draftPlan && (
                <button
                  type="button"
                  onClick={() => void handleSavePlan()}
                  disabled={savingPlan || !isDirty}
                  className={`hidden sm:inline-flex h-8 px-2.5 rounded-md items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                    isDirty
                      ? 'bg-white/[0.12] hover:bg-white/[0.18] text-white'
                      : 'bg-white/[0.04] text-slate-500 disabled:opacity-50'
                  }`}
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingPlan ? 'Saving…' : 'Save'}
                </button>
              )}
              {draftPlan && (
                <button
                  type="button"
                  onClick={() => void handleExportToManual()}
                  className="hidden xl:inline-flex h-8 px-2.5 rounded-md border border-white/[0.1] text-slate-300 hover:text-white hover:bg-white/[0.06] items-center gap-1 text-[11px] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Manual
                </button>
              )}
              {section === 'auto_editor' && (
                <button
                  type="button"
                  onClick={() => setShowPropertiesPanel((v) => !v)}
                  className={`hidden lg:inline-flex h-8 w-8 rounded items-center justify-center transition-colors ${
                    showPropertiesPanel ? 'bg-white/[0.08] text-slate-100' : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                  aria-label="Toggle properties panel"
                  title="Toggle properties panel"
                >
                  <PanelRight className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                disabled={!draftPlan}
                onClick={() => setRenderOpen(true)}
                className="h-8 px-3 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </button>
            </div>
          </header>

          {/* Live Job Progress Strip */}
          {activeJob && (activeJob.status === 'queued' || activeJob.status === 'running') && (
            <div className="shrink-0 flex items-center gap-3 px-3 py-1.5 border-b border-cyan-400/25 bg-cyan-950/30 text-[11px]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400 shrink-0" />
              <span className="truncate text-cyan-100">{activeJob.stageLabel}</span>
              <div className="flex-1 max-w-xs h-1 rounded-full bg-white/[0.1] overflow-hidden hidden sm:block">
                <div className="h-full bg-cyan-400 transition-all duration-200" style={{ width: `${activeJob.progressPct}%` }} />
              </div>
              <span className="font-mono tabular-nums text-cyan-300 shrink-0">{activeJob.progressPct}%</span>
              <button
                type="button"
                onClick={() => void cancelAutoEditorJobApi(activeJob.id)}
                className="text-rose-300 hover:text-rose-200 shrink-0"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Error Banner */}
          {bannerError && (
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-rose-500/35 bg-rose-950/40 text-xs text-rose-200">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                <span className="truncate">{bannerError}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="h-6 w-6 rounded hover:bg-white/[0.1] inline-flex items-center justify-center shrink-0"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Active Section Content */}
          {section === 'auto_editor' && (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Mobile Panel Switcher Bar */}
              <div className="flex lg:hidden items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/[0.08] bg-[#070B13] shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileDrawer('media')}
                  className="h-8 flex-1 rounded-md border border-white/[0.1] bg-white/[0.04] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1.5"
                >
                  <Film className="h-3.5 w-3.5 text-cyan-300" /> Media
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawer('properties')}
                  className="h-8 flex-1 rounded-md border border-white/[0.1] bg-white/[0.04] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1.5"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-300" /> Properties
                </button>
              </div>

              {/* Upper 3-Panel Split (Media | Preview | Properties) */}
              <div className="flex-1 min-h-0 flex overflow-hidden">
                {showMediaPanel && (
                  <div className="hidden lg:flex w-[272px] xl:w-[300px] shrink-0 border-r border-white/[0.08] min-h-0 flex-col">
                    <AutoEditorMediaPanel
                      project={activeProject}
                      plan={draftPlan}
                      capabilities={capabilities}
                      uploading={uploading}
                      uploadPct={uploadPct}
                      uploadStatusText={uploadStatusText}
                      uploadError={uploadError}
                      isAnalyzing={Boolean(isJobRunning && activeJob?.jobType === 'analyze')}
                      onStartUpload={(file, cfg) => void handleStartUpload(file, cfg)}
                      onCancelUpload={() => uploadAbortRef.current?.abort()}
                      onRetryUpload={() => {
                        if (lastUploadRef.current) {
                          void handleStartUpload(lastUploadRef.current.file, lastUploadRef.current.config);
                        }
                      }}
                      onAnalyzeNow={() => void handleAnalyze()}
                      onUploadBgm={handleUploadBgm}
                      onSelectBgm={(assetId) =>
                        handleChangePlan((prev) => ({ ...prev, audio: { ...prev.audio, bgmAssetId: assetId } }), 'bgm')
                      }
                      onOpenAnalysis={() => setAnalysisOpen(true)}
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0 min-h-0 flex flex-col">
                  <AutoEditorStudioPreview
                    streamUrl={sourceAsset?.streamUrl || null}
                    plan={draftPlan}
                    faceBoxes={activeProject?.latestAnalysis?.visual.faceBoxes || []}
                    hasAudio={Boolean(activeProject?.latestAnalysis?.probe.hasAudio ?? true)}
                    fps={effectiveFps}
                    currentTimeSec={currentTimeSec}
                    durationSec={totalDuration}
                    isPlaying={isPlaying}
                    onTimeChange={setCurrentTimeSec}
                    onPlayingChange={setIsPlaying}
                    onDurationDetected={setMediaDurationSec}
                    onAspectRatioChange={(ar) =>
                      handleChangePlan((prev) => ({ ...prev, outputFormat: { ...prev.outputFormat, aspectRatio: ar } }), 'aspect')
                    }
                    onPreviewQualityChange={(q) =>
                      handleChangePlan(
                        (prev) => ({
                          ...prev,
                          vfx: { ...(prev.vfx || createDefaultVfxPlan({ enabled: true })), previewQuality: q },
                        }),
                        undefined
                      )
                    }
                    onSelectItem={handleSelectItem}
                    trackState={trackState}
                    onRequestUpload={() => {
                      setShowMediaPanel(true);
                      setMobileDrawer('media');
                    }}
                  />
                </div>

                {showPropertiesPanel && (
                  <div className="hidden lg:flex w-[276px] xl:w-[308px] shrink-0 border-l border-white/[0.08] min-h-0 flex-col">
                    <AutoEditorPropertiesPanel
                      plan={draftPlan}
                      selectedItem={selectedItem}
                      bgmAssets={bgmAssets}
                      activeTab={inspectorTab}
                      onTabChange={setInspectorTab}
                      onChangePlan={handleChangePlan}
                      onDeleteSelected={handleDeleteSelected}
                      onUploadBgm={handleUploadBgm}
                      currentTimeSec={currentTimeSec}
                    />
                  </div>
                )}
              </div>

              {/* Lower Multi-Track Timeline */}
              <div className="h-[210px] sm:h-[246px] shrink-0 min-h-0">
                <AutoEditorTimeline
                  plan={draftPlan}
                  currentTimeSec={currentTimeSec}
                  durationSec={totalDuration}
                  trackState={trackState}
                  selectedItem={selectedItem}
                  canUndo={historyPast.length > 0}
                  canRedo={historyFuture.length > 0}
                  isDirty={isDirty}
                  isSaving={savingPlan}
                  snapEnabled={snapEnabled}
                  zoomPxPerSec={zoomPxPerSec}
                  onSeek={setCurrentTimeSec}
                  onSelectItem={handleSelectItem}
                  onToggleTrackProp={handleToggleTrackProp}
                  onToggleSnap={() => setSnapEnabled((s) => !s)}
                  onZoomChange={setZoomPxPerSec}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onSplitAtPlayhead={handleSplitAtPlayhead}
                  onDeleteSelected={handleDeleteSelected}
                  onCommitSave={() => void handleSavePlan()}
                  onChangePlan={handleChangePlan}
                  onPushHistorySnapshot={pushHistorySnapshot}
                />
              </div>
            </div>
          )}

          {section === 'projects' && (
            <StudioProjectsSection
              projects={projects}
              activeProjectId={activeProject?.id || null}
              loading={loading}
              onOpenProject={(id) => {
                void loadProject(id).then(() => setSection('auto_editor'));
              }}
              onCreateNew={handleCreateNewProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {section === 'templates' && (
            <StudioTemplatesSection
              hasActivePlan={Boolean(draftPlan)}
              onApplyTemplate={handleApplyTemplate}
            />
          )}

          {section === 'motion_graphics' && (
            <StudioMotionGraphicsSection
              plan={draftPlan}
              onChangePlan={handleChangePlan}
              onGoToEditor={() => setSection('auto_editor')}
            />
          )}

          {section === 'typography_3d' && (
            <StudioTypography3DSection
              hasActivePlan={Boolean(draftPlan)}
              currentTimeSec={currentTimeSec}
              onAddTypographyLayer={handleAddTypographyLayer}
            />
          )}

          {section === 'audio_studio' && (
            <StudioAudioSection
              plan={draftPlan}
              bgmAssets={bgmAssets}
              currentTimeSec={currentTimeSec}
              onUploadBgm={handleUploadBgm}
              onChangePlan={handleChangePlan}
            />
          )}

          {section === 'export_history' && (
            <StudioExportHistorySection
              project={activeProject}
              onCancelJob={async (id) => {
                await cancelAutoEditorJobApi(id);
                if (activeProject) await loadProject(activeProject.id, false);
              }}
              onRetryJob={async (id) => {
                await retryAutoEditorJobApi(id);
                const j = await fetchAutoEditorJob(id);
                setActiveJob(j);
              }}
              onOpenRenderModal={() => setRenderOpen(true)}
            />
          )}

          {section === 'plans_credits' && (
            <StudioPlansCreditsSection onOpenUpgrade={() => setUpgradeOpen(true)} />
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation (compact <= 15% viewport height cap) */}
      <nav
        aria-label="Mobile studio navigation"
        className="md:hidden shrink-0 grid grid-cols-5 items-center h-14 border-t border-white/[0.08] bg-[#080C16] pb-[env(safe-area-inset-bottom)]"
      >
        {(
          [
            { id: 'auto_editor', label: 'Editor', icon: Wand2 },
            { id: 'projects', label: 'Projects', icon: FolderOpen },
            { id: 'templates', label: 'Templates', icon: LayoutTemplate },
            { id: 'typography_3d', label: '3D Text', icon: Box },
          ] as Array<{ id: StudioNavSection; label: string; icon: React.FC<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawer('more')}
          className="h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-400"
          aria-label="More studio sections"
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Drawers (Media / Properties / More) */}
      {mobileDrawer !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-end lg:hidden"
          onClick={() => setMobileDrawer('none')}
        >
          <div
            className="w-full max-h-[82vh] bg-[#080C16] border-t border-white/[0.14] rounded-t-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08]">
              <span className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                {mobileDrawer === 'more' && <Menu className="h-3.5 w-3.5" />}
                {mobileDrawer === 'media' ? 'Media' : mobileDrawer === 'properties' ? 'Properties' : 'More Sections'}
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawer('none')}
                className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-300"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {mobileDrawer === 'media' && (
                <AutoEditorMediaPanel
                  project={activeProject}
                  plan={draftPlan}
                  capabilities={capabilities}
                  uploading={uploading}
                  uploadPct={uploadPct}
                  uploadStatusText={uploadStatusText}
                  uploadError={uploadError}
                  isAnalyzing={Boolean(isJobRunning && activeJob?.jobType === 'analyze')}
                  onStartUpload={(file, cfg) => void handleStartUpload(file, cfg)}
                  onCancelUpload={() => uploadAbortRef.current?.abort()}
                  onRetryUpload={() => {
                    if (lastUploadRef.current) {
                      void handleStartUpload(lastUploadRef.current.file, lastUploadRef.current.config);
                    }
                  }}
                  onAnalyzeNow={() => void handleAnalyze()}
                  onUploadBgm={handleUploadBgm}
                  onSelectBgm={(assetId) =>
                    handleChangePlan((prev) => ({ ...prev, audio: { ...prev.audio, bgmAssetId: assetId } }), 'bgm')
                  }
                  onOpenAnalysis={() => {
                    setMobileDrawer('none');
                    setAnalysisOpen(true);
                  }}
                />
              )}
              {mobileDrawer === 'properties' && (
                <AutoEditorPropertiesPanel
                  plan={draftPlan}
                  selectedItem={selectedItem}
                  bgmAssets={bgmAssets}
                  activeTab={inspectorTab}
                  onTabChange={setInspectorTab}
                  onChangePlan={handleChangePlan}
                  onDeleteSelected={handleDeleteSelected}
                  onUploadBgm={handleUploadBgm}
                  currentTimeSec={currentTimeSec}
                />
              )}
              {mobileDrawer === 'more' && (
                <div className="p-3 space-y-1">
                  {NAV_ITEMS.filter((n) => ['motion_graphics', 'audio_studio', 'export_history', 'plans_credits'].includes(n.id)).map((n) => {
                    const Icon = n.icon;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setSection(n.id);
                          setMobileDrawer('none');
                        }}
                        className="w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm text-slate-200 hover:bg-white/[0.06]"
                      >
                        <Icon className="h-4 w-4 text-cyan-300" />
                        <span>{n.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Analysis & Transcript Modal */}
      {analysisOpen && activeProject?.latestAnalysis && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setAnalysisOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] bg-[#080C16] border border-white/[0.12] rounded-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <h2 className="font-display text-sm font-semibold text-white">
                Video Analysis &amp; Transcript
              </h2>
              <button
                type="button"
                onClick={() => setAnalysisOpen(false)}
                className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-300 hover:bg-white/[0.08]"
                aria-label="Close analysis modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <AutoEditorAnalysisPanel
                analysis={activeProject.latestAnalysis}
                silenceThresholdDb={activeProject.silenceThresholdDb}
                silenceMinSec={activeProject.silenceMinSec}
                onSaveTranscript={handleSaveTranscript}
                onUpdateSilences={handleUpdateSilences}
                onRedetectSilences={handleRedetectSilences}
                onRegeneratePlan={() => handleRegeneratePlan()}
                isBusy={Boolean(isJobRunning)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Export / Render Modal */}
      <AutoEditorRenderModal
        open={renderOpen}
        onClose={() => setRenderOpen(false)}
        plan={draftPlan}
        activeJob={activeJob}
        onStartRender={handleStartRender}
        onCancelJob={async (id) => {
          await cancelAutoEditorJobApi(id);
          if (activeProject) await loadProject(activeProject.id, false);
        }}
        onRetryJob={async (id) => {
          await retryAutoEditorJobApi(id);
          const j = await fetchAutoEditorJob(id);
          setActiveJob(j);
        }}
        onOpenInManualEditor={handleExportToManual}
      />

      {/* Plan Upgrade Modal */}
      <PlanUpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        onOpenBilling={() => {
          setUpgradeOpen(false);
          setActivePage('billing');
        }}
        featureTitle="Upgrade Studio Plan"
        reason="Unlock higher export resolution limits, faster processing queues, and full creator templates."
        currentPlanCode={entitlement?.effectivePlanCode || 'FREE'}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-5 right-4 z-50 rounded-lg border border-white/[0.15] bg-[#0B1220] px-3.5 py-2 text-xs font-medium text-slate-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
