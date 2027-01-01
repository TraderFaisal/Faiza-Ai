import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Film,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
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
import { AutoEditorUploadPanel } from './AutoEditorUploadPanel.tsx';
import { AutoEditorAnalysisPanel } from './AutoEditorAnalysisPanel.tsx';
import { AutoEditorPreviewStage } from './AutoEditorPreviewStage.tsx';
import { AutoEditorPlanTimeline } from './AutoEditorPlanTimeline.tsx';
import { AutoEditorRenderModal } from './AutoEditorRenderModal.tsx';

type WorkspaceTab = 'upload' | 'analyze' | 'plan';

interface Props {
  onOpenInManualEditor?: (motionProject: Record<string, unknown>) => void;
}

export const AutoEditorWorkspace: React.FC<Props> = ({ onOpenInManualEditor }) => {
  const [capabilities, setCapabilities] = useState<AutoEditorCapabilities | null>(null);
  const [projects, setProjects] = useState<AutoEditorProjectSummary[]>([]);
  const [activeProject, setActiveProject] = useState<AutoEditorProjectDetail | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('upload');
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const lastUploadRef = useRef<{ file: File; config: Parameters<React.ComponentProps<typeof AutoEditorUploadPanel>['onStartUpload']>[1] } | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  // Render modal & live job
  const [renderOpen, setRenderOpen] = useState(false);
  const [activeJob, setActiveJob] = useState<AutoEditorRenderJobRecord | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  const refreshProjectList = useCallback(async () => {
    const list = await listAutoEditorProjects();
    setProjects(list);
    return list;
  }, []);

  const loadProject = useCallback(async (projectId: string) => {
    const detail = await fetchAutoEditorProjectDetail(projectId);
    setActiveProject(detail);
    const latestJob = detail.jobs[0] || null;
    if (latestJob) setActiveJob(latestJob);
    if (detail.plans.length > 0) setTab((prev) => (prev === 'upload' ? 'plan' : prev));
    else if (detail.latestAnalysis) setTab((prev) => (prev === 'upload' ? 'analyze' : prev));
    return detail;
  }, []);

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

  // Live WebSocket + fallback polling while a job is active
  const activeJobId = activeJob?.id;
  const activeJobStatus = activeJob?.status;
  const activeProjectId = activeProject?.id;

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
            void loadProject(activeProjectId);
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

  useEffect(() => {
    if (!activeJobId || (activeJobStatus !== 'queued' && activeJobStatus !== 'running')) return;
    const timer = window.setInterval(async () => {
      try {
        const updated = await fetchAutoEditorJob(activeJobId);
        setActiveJob(updated);
        if (updated.status === 'completed' || updated.status === 'failed' || updated.status === 'cancelled') {
          if (activeProjectId) {
            await loadProject(activeProjectId);
            await refreshProjectList();
          }
          if (updated.status === 'completed') {
            showToast(updated.jobType === 'analyze' ? 'Video analysis & AI plan ready.' : 'Render verified & ready for download.');
          }
        }
      } catch {
        // transient poll error ignored
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeJobId, activeJobStatus, activeProjectId, loadProject, refreshProjectList, showToast]);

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
    setUploadStatusText('Preparing upload session...');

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
            `Uploading chunk ${info.chunkIndex}/${info.totalChunks} (${(info.uploadedBytes / (1024 * 1024)).toFixed(1)} MB)`
          );
        },
      });

      setUploadStatusText('Video validated by FFprobe. Ready for analysis.');
      await refreshProjectList();
      await loadProject(projectId);
      showToast(`Uploaded ${result.asset.originalFilename} (${result.probe?.displayWidth}x${result.probe?.displayHeight}).`);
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
      showToast('AI Video Analysis queued...');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to start analysis.');
    }
  };

  const handleSaveTranscript = async (segments: AutoEditorTranscriptSegment[]) => {
    if (!activeProject) return;
    await updateAutoEditorTranscript(activeProject.id, segments);
    await loadProject(activeProject.id);
    showToast('Transcript edits saved.');
  };

  const handleUpdateSilences = async (ranges: AutoEditorSilenceRange[]) => {
    if (!activeProject) return;
    await updateAutoEditorSilences(activeProject.id, { silenceRanges: ranges });
    await loadProject(activeProject.id);
    showToast('Silence cut overrides saved.');
  };

  const handleRedetectSilences = async (noiseDb: number, minSec: number) => {
    if (!activeProject) return;
    await updateAutoEditorSilences(activeProject.id, {
      redetect: true,
      silenceThresholdDb: noiseDb,
      silenceMinSec: minSec,
    });
    await loadProject(activeProject.id);
    showToast('Silences re-detected via FFmpeg.');
  };

  const handleRegeneratePlan = async (prompt?: string) => {
    if (!activeProject) return;
    try {
      await regenerateAutoEditorPlan(activeProject.id, { prompt });
      await loadProject(activeProject.id);
      setTab('plan');
      showToast('New AI Edit Plan generated.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to generate AI plan.');
    }
  };

  const handleSavePlan = async (nextPlan: AutoEditPlan) => {
    if (!activeProject || !activeProject.activePlanId) return;
    await saveAutoEditorPlan(activeProject.id, activeProject.activePlanId, nextPlan);
    await loadProject(activeProject.id);
    showToast('Edit plan updated & validated.');
  };

  const handleUploadBgm = async (file: File) => {
    if (!activeProject) return;
    const asset = await uploadAutoEditorSmallAsset(activeProject.id, file, 'bgm');
    await loadProject(activeProject.id);
    showToast(`BGM "${asset.originalFilename}" added.`);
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
    const { jobId } = await startAutoEditorRender(activeProject.id, activeProject.activePlanId, settings);
    const job = await fetchAutoEditorJob(jobId);
    setActiveJob(job);
    showToast('Render job queued on FFmpeg worker.');
  };

  const handleExportToManual = async () => {
    if (!activeProject) return;
    const motionProject = await exportAutoEditorToMotion(activeProject.id, activeProject.activePlanId || undefined);
    setRenderOpen(false);
    if (onOpenInManualEditor) {
      onOpenInManualEditor(motionProject);
    } else {
      showToast('Exported plan prepared for Motion Studio.');
    }
  };

  const activePlanRecord =
    activeProject?.plans.find((p) => p.id === activeProject.activePlanId) || activeProject?.plans[0] || null;
  const sourceAsset =
    activeProject?.assets.find((a) => a.kind === 'proxy_video') ||
    activeProject?.assets.find((a) => a.kind === 'source_video') ||
    null;
  const bgmAssets = activeProject?.assets.filter((a) => a.kind === 'bgm') || [];
  const isJobRunning = activeJob?.status === 'queued' || activeJob?.status === 'running';

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#05070D]">
      {/* Sidebar Projects */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#070B14] p-3 flex flex-col gap-3 max-h-48 lg:max-h-none overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Wand2 className="h-4 w-4 text-cyan-400" />
            <span>Auto Editor 2.0</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveProject(null);
              setActiveJob(null);
              setUploadPct(0);
              setUploadError(null);
              setTab('upload');
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 px-2 py-1 text-[10px] font-semibold text-cyan-200"
          >
            <Plus className="h-3 w-3" /> New
          </button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-4">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading projects...
          </div>
        ) : projects.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-2">
            No Auto Edit projects yet. Upload a raw video to start.
          </p>
        ) : (
          <div className="space-y-1.5">
            {projects.map((p) => {
              const selected = p.id === activeProject?.id;
              return (
                <div
                  key={p.id}
                  onClick={() => void loadProject(p.id)}
                  className={`group rounded-xl border p-2.5 cursor-pointer transition ${
                    selected
                      ? 'border-cyan-400/50 bg-cyan-500/10'
                      : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{p.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 capitalize">
                        {p.aspectRatio} · {p.status.replace('_', ' ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteAutoEditorProject(p.id).then(async () => {
                          const list = await refreshProjectList();
                          if (activeProject?.id === p.id) {
                            setActiveProject(null);
                            if (list[0]) await loadProject(list[0].id);
                          }
                        });
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-300 transition p-0.5"
                      title="Delete project"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              {activeProject ? activeProject.title : 'FAIZA Auto Editor 2.0'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real FFmpeg analysis, silence cutting, Bengali/English STT, AI Director &amp; verified MP4 rendering.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activePlanRecord && (
              <button
                type="button"
                onClick={() => void handleExportToManual()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-medium text-slate-200"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Manual Editor
              </button>
            )}
            {activePlanRecord && (
              <button
                type="button"
                onClick={() => setRenderOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold text-slate-950"
              >
                <Film className="h-3.5 w-3.5" /> Render &amp; Export
              </button>
            )}
          </div>
        </div>

        {/* Inline live job bar */}
        {activeJob && (activeJob.status === 'queued' || activeJob.status === 'running') && (
          <div className="rounded-xl border border-cyan-400/30 bg-cyan-950/25 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-cyan-100 flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                {activeJob.stageLabel} ({activeJob.jobType.replace('_', ' ')})
              </span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-cyan-300">{activeJob.progressPct}%</span>
                <button
                  type="button"
                  onClick={() => void cancelAutoEditorJobApi(activeJob.id)}
                  className="text-[11px] text-rose-300 hover:text-rose-200"
                >
                  Cancel
                </button>
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${activeJob.progressPct}%` }}
              />
            </div>
          </div>
        )}

        {bannerError && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-3 flex items-center gap-2 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{bannerError}</span>
          </div>
        )}

        {/* Stage Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {(
            [
              { id: 'upload', label: '1. Upload & Setup', enabled: true },
              { id: 'analyze', label: '2. Analysis & Transcript', enabled: Boolean(activeProject?.latestAnalysis) },
              { id: 'plan', label: '3. AI Plan & Timeline', enabled: Boolean(activePlanRecord) },
            ] as Array<{ id: WorkspaceTab; label: string; enabled: boolean }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={!t.enabled}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition border ${
                tab === t.id
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white disabled:opacity-40'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {tab === 'upload' && (
          <AutoEditorUploadPanel
            capabilities={capabilities}
            uploading={uploading}
            uploadPct={uploadPct}
            uploadStatusText={uploadStatusText}
            uploadError={uploadError}
            hasSourceVideo={Boolean(activeProject?.sourceAssetId)}
            sourceFilename={activeProject?.sourceFilename || null}
            onStartUpload={(file, cfg) => void handleStartUpload(file, cfg)}
            onCancelUpload={() => uploadAbortRef.current?.abort()}
            onRetryUpload={() => {
              if (lastUploadRef.current) {
                void handleStartUpload(lastUploadRef.current.file, lastUploadRef.current.config);
              }
            }}
            onAnalyzeNow={() => void handleAnalyze()}
            isAnalyzing={Boolean(isJobRunning && activeJob?.jobType === 'analyze')}
          />
        )}

        {tab === 'analyze' && activeProject?.latestAnalysis && (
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
        )}

        {tab === 'plan' && activePlanRecord && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-4">
              <AutoEditorPreviewStage
                streamUrl={sourceAsset?.streamUrl || null}
                plan={activePlanRecord.plan}
                faceBoxes={activeProject?.latestAnalysis?.visual.faceBoxes || []}
                hasAudio={Boolean(activeProject?.latestAnalysis?.probe.hasAudio ?? true)}
              />
            </div>
            <div className="xl:col-span-8">
              <AutoEditorPlanTimeline
                planRecord={activePlanRecord}
                bgmAssets={bgmAssets}
                onSavePlan={handleSavePlan}
                onUploadBgm={handleUploadBgm}
                onOpenRender={() => setRenderOpen(true)}
                onRegeneratePlan={(prompt) => handleRegeneratePlan(prompt)}
                isBusy={Boolean(isJobRunning)}
              />
            </div>
          </div>
        )}
      </div>

      <AutoEditorRenderModal
        open={renderOpen}
        onClose={() => setRenderOpen(false)}
        plan={activePlanRecord?.plan || null}
        activeJob={activeJob}
        onStartRender={handleStartRender}
        onCancelJob={async (id) => {
          await cancelAutoEditorJobApi(id);
          if (activeProject) await loadProject(activeProject.id);
        }}
        onRetryJob={async (id) => {
          await retryAutoEditorJobApi(id);
          const j = await fetchAutoEditorJob(id);
          setActiveJob(j);
        }}
        onOpenInManualEditor={handleExportToManual}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-400/35 bg-[#08121E] px-4 py-2.5 text-xs font-medium text-cyan-100 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
};
