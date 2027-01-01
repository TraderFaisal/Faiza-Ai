import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Layers,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  MOTION_SUPPORTED_AUDIO_ACCEPT,
  MOTION_SUPPORTED_VIDEO_ACCEPT,
  type MotionAspectRatio,
  type MotionCapabilities,
  type MotionProject,
} from '../../types/motionStudio.ts';
import type { MotionV2Preset } from '../../types/creativeCatalog.ts';
import {
  buildWordTimings,
  createEmptyMotionProject,
  resolveCanvasDimensions,
} from '../../services/motionStudio/presets.ts';
import { renderMotionFrame } from '../../services/motionStudio/canvasRenderer.ts';
import {
  fetchMotionCapabilities,
  generateAutoCaptionsFromVideo,
  translateMotionCaptions,
} from '../../services/motionStudio/motionClient.ts';
import {
  deleteMotionProject,
  detectScenesFromVideo,
  detectSilenceFromVideoFile,
  duplicateMotionProject,
  getNextNonSilentTime,
  listMotionProjects,
  moveCaption,
  saveMotionProject,
  splitCaptionAtTime,
  splitClipAtTime,
  trimCaption,
} from '../../services/motionStudio/motionProjectStore.ts';
import { playMotionSfx } from '../../services/motionStudio/sfxEngine.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';
import {
  MotionHomeScreen,
  type MotionInspectorTab,
} from '../../components/MotionStudio/MotionHomeScreen.tsx';
import {
  MotionTimeline,
  type TimelineSelection,
} from '../../components/MotionStudio/MotionTimeline.tsx';
import { MotionInspectorPanels } from '../../components/MotionStudio/MotionInspectorPanels.tsx';
import { MotionExportModal } from '../../components/MotionStudio/MotionExportModal.tsx';
import { MotionV2PresetsPanel } from '../../components/MotionStudio/MotionV2PresetsPanel.tsx';
import { AutoEditorWorkspace } from '../../components/AutoEditor/AutoEditorWorkspace.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { getEffectiveStudioAccess } from '../../services/licensing/planAccess.ts';
import { PlanUpgradeModal } from '../../components/Billing/PlanUpgradeModal.tsx';
import { GoldCrownSvg } from '../../components/Billing/GoldTierBadge.tsx';
import { MotionProEmblemSvg } from '../../components/Icons/PremiumIcons.tsx';

const MAX_HISTORY = 40;

export const MotionStudioPage: React.FC = () => {
  const { entitlement, userProfile, setActivePage } = useFaiza();
  const isAdmin = Boolean(userProfile?.isAdmin);
  const studioAccess = getEffectiveStudioAccess(entitlement, isAdmin);
  const currentPlanCode = isAdmin ? 'ADMIN' : studioAccess.planCode;
  const unlockedPresetLimit = isAdmin ? 100 : studioAccess.motionV2Presets;
  const canHdExport = isAdmin || studioAccess.hdExport;
  const can4kExport = isAdmin || studioAccess.motionV2Presets >= 70;
  const can60Fps = isAdmin || studioAccess.hdExport;
  const canUseAiMotion = isAdmin || studioAccess.aiDesignAccess;

  const [upgradeModal, setUpgradeModal] = useState<{
    open: boolean;
    title: string;
    reason: string;
    recommendedCode: string;
  }>({ open: false, title: '', reason: '', recommendedCode: 'PLAN_30D' });

  const openUpgradeModal = useCallback(
    (featureTitle: string, reason: string, recommendedCode = 'PLAN_30D') => {
      setUpgradeModal({ open: true, title: featureTitle, reason, recommendedCode });
    },
    []
  );

  const [studioMode, setStudioMode] = useState<'manual' | 'auto_editor'>('manual');
  const [recentProjects, setRecentProjects] = useState<MotionProject[]>(() => listMotionProjects());
  const [project, setProject] = useState<MotionProject | null>(null);
  const [inspectorTab, setInspectorTab] = useState<MotionInspectorTab>('captions');
  const [mobilePane, setMobilePane] = useState<'timeline' | MotionInspectorTab>('timeline');
  const [selected, setSelected] = useState<TimelineSelection | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [v2DrawerOpen, setV2DrawerOpen] = useState(false);
  const [capabilities, setCapabilities] = useState<MotionCapabilities | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [bgmUrl, setBgmUrl] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [aiCaptionBusy, setAiCaptionBusy] = useState(false);
  const [aiCaptionStatus, setAiCaptionStatus] = useState('');
  const [aiCaptionPct, setAiCaptionPct] = useState(0);
  const [aiCaptionError, setAiCaptionError] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [detectingSilence, setDetectingSilence] = useState(false);
  const [detectingScenes, setDetectingScenes] = useState(false);

  const undoStackRef = useRef<MotionProject[]>([]);
  const redoStackRef = useRef<MotionProject[]>([]);
  const [historyTick, setHistoryTick] = useState(0);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const bgmInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const bgmElRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectRef = useRef<MotionProject | null>(null);
  const timeRef = useRef(0);
  const firedSfxRef = useRef<Set<string>>(new Set());

  projectRef.current = project;
  timeRef.current = currentTimeSec;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    fetchMotionCapabilities()
      .then(setCapabilities)
      .catch(() => setCapabilities(null));
  }, []);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (bgmUrl) URL.revokeObjectURL(bgmUrl);
    };
  }, [bgmUrl]);

  // Autosave active project to localStorage
  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      const updatedList = saveMotionProject(project);
      setRecentProjects(updatedList);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project]);

  const pushUndoSnapshot = useCallback(() => {
    const current = projectRef.current;
    if (!current) return;
    undoStackRef.current.push(current);
    if (undoStackRef.current.length > MAX_HISTORY) undoStackRef.current.shift();
    redoStackRef.current = [];
    setHistoryTick((t) => t + 1);
  }, []);

  const updateProject = useCallback(
    (updater: (prev: MotionProject) => MotionProject, recordHistory = true) => {
      setProject((prev) => {
        if (!prev) return prev;
        if (recordHistory) {
          undoStackRef.current.push(prev);
          if (undoStackRef.current.length > MAX_HISTORY) undoStackRef.current.shift();
          redoStackRef.current = [];
          setHistoryTick((t) => t + 1);
        }
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev || !projectRef.current) return;
    redoStackRef.current.push(projectRef.current);
    setProject(prev);
    setHistoryTick((t) => t + 1);
  }, []);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next || !projectRef.current) return;
    undoStackRef.current.push(projectRef.current);
    setProject(next);
    setHistoryTick((t) => t + 1);
  }, []);

  const handleSeek = useCallback((t: number) => {
    const maxD = projectRef.current?.durationSec ?? 15;
    const clamped = Math.max(0, Math.min(maxD, t));
    setCurrentTimeSec(clamped);
    timeRef.current = clamped;
    firedSfxRef.current.clear();
    try {
      if (videoElRef.current && Number.isFinite(videoElRef.current.duration)) {
        videoElRef.current.currentTime = Math.min(videoElRef.current.duration, clamped);
      }
      if (bgmElRef.current && Number.isFinite(bgmElRef.current.duration) && bgmElRef.current.duration > 0) {
        bgmElRef.current.currentTime = clamped % bgmElRef.current.duration;
      }
    } catch {
      // ignore seek errors before metadata is ready
    }
  }, []);

  const togglePlay = useCallback(() => {
    setPlaying((wasPlaying) => {
      const next = !wasPlaying;
      const vid = videoElRef.current;
      const bgm = bgmElRef.current;
      if (next) {
        if (timeRef.current >= (projectRef.current?.durationSec ?? 15) - 0.08) {
          handleSeek(0);
        }
        if (vid && vid.src) {
          vid.volume = Math.max(0, Math.min(1, projectRef.current?.videoVolume ?? 1));
          void vid.play().catch(() => undefined);
        }
        if (bgm && bgm.src) {
          bgm.volume = Math.max(0, Math.min(1, projectRef.current?.bgmVolume ?? 0.35));
          void bgm.play().catch(() => undefined);
        }
      } else {
        vid?.pause();
        bgm?.pause();
      }
      return next;
    });
  }, [handleSeek]);

  // Keep live volume synced
  useEffect(() => {
    if (videoElRef.current && project) {
      videoElRef.current.volume = Math.max(0, Math.min(1, project.videoVolume));
    }
    if (bgmElRef.current && project) {
      bgmElRef.current.volume = Math.max(0, Math.min(1, project.bgmVolume));
    }
  }, [project?.videoVolume, project?.bgmVolume]);

  // Main 60fps canvas render loop
  useEffect(() => {
    if (!project) return;
    let rafId = 0;
    let lastMs = performance.now();

    const draw = (nowMs: number) => {
      const dt = Math.min(0.1, (nowMs - lastMs) / 1000);
      lastMs = nowMs;

      const proj = projectRef.current;
      if (!proj) return;

      let t = timeRef.current;
      if (playing) {
        const vid = videoElRef.current;
        if (vid && vid.src && !vid.paused && Number.isFinite(vid.currentTime)) {
          t = vid.currentTime;
        } else {
          t += dt;
        }

        // Skip silence if enabled
        if (proj.skipSilence && proj.silenceRanges.length > 0) {
          const jumped = getNextNonSilentTime(t, proj.silenceRanges);
          if (jumped > t + 0.05) {
            t = jumped;
            if (vid && vid.src) vid.currentTime = Math.min(vid.duration || jumped, jumped);
          }
        }

        // Fire SFX cues as playhead crosses them
        for (const clip of proj.audioClips) {
          if (clip.kind === 'sfx' && clip.sfxId && !firedSfxRef.current.has(clip.id)) {
            if (t >= clip.startSec && t <= clip.startSec + 0.25) {
              firedSfxRef.current.add(clip.id);
              playMotionSfx(clip.sfxId, clip.volume);
            }
          }
        }

        if (t >= proj.durationSec) {
          t = proj.durationSec;
          setPlaying(false);
          videoElRef.current?.pause();
          bgmElRef.current?.pause();
          firedSfxRef.current.clear();
        }
        timeRef.current = t;
        setCurrentTimeSec(t);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dims = resolveCanvasDimensions(proj.aspectRatio, '720p');
        if (canvas.width !== dims.width || canvas.height !== dims.height) {
          canvas.width = dims.width;
          canvas.height = dims.height;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderMotionFrame({
            ctx,
            width: dims.width,
            height: dims.height,
            video: videoElRef.current,
            project: proj,
            timeSec: t,
          });
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [project !== null, playing]);

  const handleSplitAtPlayhead = useCallback(() => {
    const t = timeRef.current;
    updateProject((prev) => ({
      ...prev,
      clips: splitClipAtTime(prev.clips, t),
      captions: splitCaptionAtTime(prev.captions, t),
    }));
    showToast(`Split at ${formatClock(t)}`);
  }, [updateProject, showToast]);

  const handleDeleteSelected = useCallback(() => {
    if (!selected) return;
    updateProject((prev) => {
      if (selected.kind === 'caption') {
        return { ...prev, captions: prev.captions.filter((c) => c.id !== selected.id) };
      }
      if (selected.kind === 'graphic') {
        return { ...prev, graphics: prev.graphics.filter((g) => g.id !== selected.id) };
      }
      if (selected.kind === 'audio') {
        return { ...prev, audioClips: prev.audioClips.filter((a) => a.id !== selected.id) };
      }
      if (selected.kind === 'clip' && prev.clips.length > 1) {
        return { ...prev, clips: prev.clips.filter((c) => c.id !== selected.id) };
      }
      return prev;
    });
    setSelected(null);
  }, [selected, updateProject]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'ArrowLeft') {
        handleSeek(timeRef.current - 1);
      } else if (e.key === 'ArrowRight') {
        handleSeek(timeRef.current + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project !== null, togglePlay, handleUndo, handleRedo, handleSplitAtPlayhead, handleSeek]);

  const handleVideoFileSelected = (file: File | null) => {
    if (!file) return;
    setPlaying(false);
    videoElRef.current?.pause();
    bgmElRef.current?.pause();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(nextUrl);

    const baseTitle = file.name.replace(/\.[^/.]+$/, '').slice(0, 60) || 'Motion Video';
    let applied = false;

    const applyLoadedVideo = (duration: number, isPortrait: boolean) => {
      if (applied) return;
      applied = true;
      const safeDur = Number.isFinite(duration) && duration > 0 ? Math.max(1, Number(duration.toFixed(2))) : 15;

      if (projectRef.current) {
        updateProject((prev) => ({
          ...prev,
          mediaName: file.name,
          mediaSizeBytes: file.size,
          mediaType: file.type,
          durationSec: safeDur,
          clips: [
            {
              id: `clip_${Date.now()}`,
              label: baseTitle,
              sourceStartSec: 0,
              sourceEndSec: safeDur,
              timelineStartSec: 0,
              volume: 1,
              muted: false,
              speed: 1,
            },
          ],
        }));
      } else {
        const created = createEmptyMotionProject(baseTitle);
        created.aspectRatio = isPortrait ? '9:16' : '16:9';
        created.durationSec = safeDur;
        created.mediaName = file.name;
        created.mediaSizeBytes = file.size;
        created.mediaType = file.type;
        created.clips = [
          {
            id: `clip_${Date.now()}`,
            label: baseTitle,
            sourceStartSec: 0,
            sourceEndSec: safeDur,
            timelineStartSec: 0,
            volume: 1,
            muted: false,
            speed: 1,
          },
        ];
        undoStackRef.current = [];
        redoStackRef.current = [];
        setProject(created);
        setInspectorTab('captions');
        setMobilePane('captions');
      }
      setCurrentTimeSec(0);
      showToast(`Loaded ${file.name}`);
    };

    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    probe.playsInline = true;
    probe.src = nextUrl;

    const fallbackTimer = window.setTimeout(() => {
      if (!applied) applyLoadedVideo(15, false);
    }, 2500);

    probe.onerror = () => {
      window.clearTimeout(fallbackTimer);
      if (!applied) {
        showToast('Could not read video metadata. Please choose a valid MP4, MOV, or WEBM file.');
      }
    };

    probe.onloadedmetadata = () => {
      window.clearTimeout(fallbackTimer);
      const rawDur = Number(probe.duration);
      const duration = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 15;
      const isPortrait = probe.videoHeight > probe.videoWidth;
      applyLoadedVideo(duration, isPortrait);

      // Opportunistically capture poster thumbnail without blocking video import on mobile WebViews
      try {
        probe.currentTime = Math.min(0.4, duration / 2);
        probe.onseeked = () => {
          try {
            const tc = document.createElement('canvas');
            tc.width = 320;
            tc.height = 180;
            const tctx = tc.getContext('2d');
            if (tctx) {
              tctx.drawImage(probe, 0, 0, tc.width, tc.height);
              const thumb = tc.toDataURL('image/jpeg', 0.72);
              updateProject((prev) => ({ ...prev, thumbnailDataUrl: thumb || prev.thumbnailDataUrl }), false);
            }
          } catch {
            // thumbnail is optional
          }
        };
      } catch {
        // thumbnail seek unsupported on this browser
      }
    };
  };

  const handleQuickAddCaption = useCallback(() => {
    const curr = projectRef.current;
    if (!curr) return;
    const startSec = Number(Math.max(0, Math.min(curr.durationSec - 1, timeRef.current)).toFixed(2));
    const endSec = Number(Math.min(curr.durationSec, startSec + 2.5).toFixed(2));
    const text = 'New viral caption';
    const item = {
      id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      startSec,
      endSec,
      text,
      words: buildWordTimings(text, startSec, endSec),
    };
    updateProject((prev) => ({
      ...prev,
      captions: [...prev.captions, item].sort((a, b) => a.startSec - b.startSec),
    }));
    setSelected({ kind: 'caption', id: item.id });
    setInspectorTab('captions');
  }, [updateProject]);

  const handleBgmSelected = (file: File | null) => {
    if (!file) return;
    if (bgmUrl) URL.revokeObjectURL(bgmUrl);
    setBgmUrl(URL.createObjectURL(file));
    updateProject((prev) => ({ ...prev, bgmName: file.name }));
    showToast(`Added BGM: ${file.name}`);
  };

  const handleRunAutoCaptions = async (language: string, removeFillers: boolean) => {
    if (!videoFile || !project) {
      showToast('Please import a video file first.');
      return;
    }
    setAiCaptionBusy(true);
    setAiCaptionError(null);
    setAiCaptionPct(4);
    setAiCaptionStatus('Preparing media for AI transcription…');
    try {
      const res = await generateAutoCaptionsFromVideo({
        file: videoFile,
        title: project.title,
        language,
        enableDiarization: true,
        removeFillerWords: removeFillers,
        onStatus: (label, pct) => {
          setAiCaptionStatus(label);
          setAiCaptionPct(pct);
        },
      });
      updateProject((prev) => ({
        ...prev,
        voiceStudioProjectId: res.voiceStudioProjectId,
        language: res.detectedLanguage,
        captions: res.captions,
      }));
      showToast(`Generated ${res.captions.length} AI caption segments!`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Auto caption failed.';
      setAiCaptionError(message);
      showToast(message);
    } finally {
      setAiCaptionBusy(false);
    }
  };

  const handleTranslateCaptions = async (targetLanguage: string) => {
    if (!project?.voiceStudioProjectId) return;
    setTranslating(true);
    try {
      const translated = await translateMotionCaptions(project.voiceStudioProjectId, targetLanguage);
      updateProject((prev) => ({ ...prev, captions: translated }));
      showToast(`Translated ${translated.length} captions to ${targetLanguage.toUpperCase()}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const handleDetectSilence = async () => {
    if (!videoFile) return;
    setDetectingSilence(true);
    try {
      const ranges = await detectSilenceFromVideoFile(videoFile);
      updateProject((prev) => ({ ...prev, silenceRanges: ranges }));
      showToast(
        ranges.length > 0
          ? `Detected ${ranges.length} silent sections.`
          : 'No long silences detected.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silence analysis failed.');
    } finally {
      setDetectingSilence(false);
    }
  };

  const handleDetectScenes = async () => {
    if (!videoUrl || !project) return;
    setDetectingScenes(true);
    try {
      const markers = await detectScenesFromVideo(videoUrl, project.durationSec);
      updateProject((prev) => ({ ...prev, sceneMarkers: markers }));
      showToast(
        markers.length > 0 ? `Detected ${markers.length} scene changes.` : 'No sharp scene cuts found.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Scene detection failed.');
    } finally {
      setDetectingScenes(false);
    }
  };

  const hiddenInputs = (
    <>
      <input
        ref={videoInputRef}
        type="file"
        accept={`video/*,${MOTION_SUPPORTED_VIDEO_ACCEPT}`}
        className="hidden"
        onChange={(e) => {
          handleVideoFileSelected(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
      <input
        ref={bgmInputRef}
        type="file"
        accept={`audio/*,${MOTION_SUPPORTED_AUDIO_ACCEPT}`}
        className="hidden"
        onChange={(e) => {
          handleBgmSelected(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
    </>
  );

  if (!project) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#05070D]">
        {hiddenInputs}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#070B14] px-4 py-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1 gap-1">
            <button
              type="button"
              onClick={() => setStudioMode('manual')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                studioMode === 'manual'
                  ? 'bg-gradient-to-r from-yellow-400/20 to-amber-500/20 border border-yellow-300/35 text-yellow-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Manual Motion Studio
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('auto_editor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                studioMode === 'auto_editor'
                  ? 'bg-gradient-to-r from-cyan-400/25 to-emerald-400/25 border border-cyan-400/40 text-cyan-100'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Auto Editor 2.0
            </button>
          </div>
          {studioMode === 'auto_editor' && (
            <span className="text-[11px] text-cyan-300/80 hidden sm:inline">
              AI-powered automatic editing, silence cutting &amp; verified FFmpeg rendering
            </span>
          )}
        </div>

        {studioMode === 'auto_editor' ? (
          <AutoEditorWorkspace
            onOpenInManualEditor={(exported) => {
              const name = typeof exported.name === 'string' ? exported.name : 'Auto Edit Export';
              const nextProj = createEmptyMotionProject(name);
              const aspect = exported.aspectRatio as MotionAspectRatio | undefined;
              if (aspect && ['9:16', '16:9', '1:1', '4:5'].includes(aspect)) {
                nextProj.aspectRatio = aspect;
              }
              if (typeof exported.duration === 'number' && exported.duration > 0) {
                nextProj.durationSec = exported.duration;
              }
              const layers = Array.isArray(exported.layers)
                ? (exported.layers as Array<Record<string, unknown>>)
                : [];
              const importedCaptions = layers
                .filter((l) => l.type === 'caption' && typeof l.text === 'string')
                .map((l, idx) => {
                  const startSec = Number(l.startTime) || 0;
                  const dur = Math.max(0.4, Number(l.duration) || 2);
                  const text = String(l.text);
                  return {
                    id: String(l.id || `ae_cap_${idx}`),
                    startSec,
                    endSec: startSec + dur,
                    text,
                    words: buildWordTimings(text, startSec, startSec + dur),
                  };
                });
              if (importedCaptions.length > 0) {
                nextProj.captions = importedCaptions;
              }
              setStudioMode('manual');
              setProject(nextProj);
              setInspectorTab('captions');
              setMobilePane('captions');
              setCurrentTimeSec(0);
              showToast('Imported Auto Edit plan into Manual Motion Studio.');
            }}
          />
        ) : (
          <MotionHomeScreen
            recentProjects={recentProjects}
            currentPlanCode={currentPlanCode}
            unlockedPresetLimit={unlockedPresetLimit}
            totalPresets={100}
            canHdExport={canHdExport}
            can4kExport={can4kExport}
            canUseAiMotion={canUseAiMotion}
            isAdmin={isAdmin}
            onRequestUpgrade={openUpgradeModal}
            onImportVideo={() => videoInputRef.current?.click()}
            onStartBlank={(initialTab) => {
              undoStackRef.current = [];
              redoStackRef.current = [];
              setHistoryTick((t) => t + 1);
              setProject(createEmptyMotionProject('New Motion Edit'));
              const nextTab = initialTab || 'captions';
              setInspectorTab(nextTab);
              setMobilePane(nextTab);
              setCurrentTimeSec(0);
            }}
            onOpenProject={(proj, tab) => {
              undoStackRef.current = [];
              redoStackRef.current = [];
              setHistoryTick((t) => t + 1);
              setProject(proj);
              const nextTab = tab || 'captions';
              setInspectorTab(nextTab);
              setMobilePane(nextTab);
              setCurrentTimeSec(0);
              if (proj.mediaName && !videoUrl) {
                showToast('Re-import the source video file to preview and export.');
              }
            }}
            onOpenExportCenter={() => {
              if (recentProjects.length > 0) {
                setProject(recentProjects[0]);
                setExportOpen(true);
              } else {
                setProject(createEmptyMotionProject('Quick Motion Export'));
                setExportOpen(true);
              }
            }}
            onDuplicateProject={(proj) => {
              duplicateMotionProject(proj);
              setRecentProjects(listMotionProjects());
              showToast('Project duplicated.');
            }}
            onDeleteProject={(id) => {
              setRecentProjects(deleteMotionProject(id));
              showToast('Project deleted.');
            }}
          />
        )}
        <PlanUpgradeModal
          open={upgradeModal.open}
          onClose={() => setUpgradeModal((prev) => ({ ...prev, open: false }))}
          onOpenBilling={() => {
            setUpgradeModal((prev) => ({ ...prev, open: false }));
            setActivePage('billing');
          }}
          featureTitle={upgradeModal.title}
          reason={upgradeModal.reason}
          currentPlanCode={currentPlanCode}
          recommendedCode={upgradeModal.recommendedCode}
        />
        {toast && (
          <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 rounded-xl border border-yellow-300/35 bg-[#120F09] px-4 py-2.5 text-xs font-medium text-yellow-100 shadow-xl text-center sm:text-left">
            {toast}
          </div>
        )}
      </div>
    );
  }

  const aspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] h-full w-auto max-w-full max-h-full min-w-0 min-h-0'
      : project.aspectRatio === '4:5'
        ? 'aspect-[4/5] h-full w-auto max-w-full max-h-full min-w-0 min-h-0'
        : project.aspectRatio === '1:1'
          ? 'aspect-square h-full w-auto max-w-full max-h-full min-w-0 min-h-0'
          : 'aspect-video w-full h-auto max-w-full max-h-full min-w-0 min-h-0';

  const canUndo = undoStackRef.current.length > 0;
  const canRedo = redoStackRef.current.length > 0;

  const mobileTabs: Array<{ id: 'timeline' | MotionInspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'timeline', label: 'Timeline', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'captions', label: 'Captions', icon: <Subtitles className="w-3.5 h-3.5" /> },
    { id: 'templates', label: 'Style', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'graphics', label: 'Graphics', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'effects', label: 'Effects', icon: <Wand2 className="w-3.5 h-3.5" /> },
  ];

  // Ensure undo/redo buttons re-evaluate when historyTick updates
  void historyTick;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#05070B] text-white">
      {hiddenInputs}
      {/* Hidden media elements powering the live canvas & Web Audio */}
      <video
        ref={videoElRef}
        src={videoUrl || undefined}
        playsInline
        preload="metadata"
        crossOrigin="anonymous"
        onEnded={() => {
          setPlaying(false);
          bgmElRef.current?.pause();
          firedSfxRef.current.clear();
        }}
        className="hidden"
      />
      <audio ref={bgmElRef} src={bgmUrl || undefined} loop preload="metadata" crossOrigin="anonymous" className="hidden" />

      {/* Top Studio Bar */}
      <header className="flex items-center justify-between gap-2 px-2.5 sm:px-4 py-2 border-b border-yellow-300/15 bg-gradient-to-r from-[#0B0E16] via-[#090C14] to-[#110F0A] shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              videoElRef.current?.pause();
              bgmElRef.current?.pause();
              setProject(null);
            }}
            className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
            title="Back to Motion Studio Home"
            aria-label="Back to Motion Studio Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <MotionProEmblemSvg className="w-5 h-5 shrink-0 hidden sm:block" />
          <input
            type="text"
            value={project.title}
            onChange={(e) => updateProject((prev) => ({ ...prev, title: e.target.value }), false)}
            aria-label="Project title"
            className="min-w-0 w-full max-w-[140px] sm:max-w-[230px] bg-transparent font-display text-sm font-bold text-white border-b border-transparent focus:border-yellow-300 outline-none truncate py-1"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Compact Mobile Aspect Ratio Selector */}
          <select
            aria-label="Aspect ratio"
            value={project.aspectRatio}
            onChange={(e) =>
              updateProject((prev) => ({ ...prev, aspectRatio: e.target.value as MotionAspectRatio }))
            }
            className="sm:hidden h-10 rounded-xl border border-white/15 bg-[#090D14] px-2 text-[11px] font-mono tabular-nums font-semibold text-emerald-200 outline-none"
          >
            {(['9:16', '16:9', '1:1', '4:5'] as MotionAspectRatio[]).map((ar) => (
              <option key={ar} value={ar}>
                {ar}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex items-center rounded-xl border border-white/10 bg-[#090D14] p-0.5 text-[11px] font-semibold">
            {(['9:16', '16:9', '1:1', '4:5'] as MotionAspectRatio[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => updateProject((prev) => ({ ...prev, aspectRatio: ar }))}
                className={`px-2 py-1.5 rounded-lg font-mono tabular-nums cursor-pointer ${
                  project.aspectRatio === ar
                    ? 'bg-emerald-400/20 text-emerald-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            aria-label={videoFile ? 'Replace video' : 'Import video'}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] w-10 sm:w-auto sm:px-3 h-10 text-xs font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
          >
            <Upload className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">{videoFile ? 'Replace' : 'Import'}</span>
          </button>
          <button
            type="button"
            onClick={() => setV2DrawerOpen((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3 h-10 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              v2DrawerOpen
                ? 'border-yellow-300 bg-amber-400/20 text-yellow-100'
                : 'border-yellow-300/35 bg-amber-400/10 text-yellow-200 hover:bg-amber-400/18'
            }`}
            title="Open Motion Studio V2 Presets & AI Generator"
          >
            <GoldCrownSvg className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline font-mono tabular-nums">
              V2 ({unlockedPresetLimit}/100)
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              videoElRef.current?.pause();
              bgmElRef.current?.pause();
              setExportOpen(true);
            }}
            className="faiza-plan-gold-ribbon inline-flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-3.5 h-10 text-xs font-bold hover:brightness-105 transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace: CapCut-style pinned preview + tabbed pane on < lg, full split on lg+ */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left: Preview Canvas + Transport + (Desktop Docked Timeline) */}
        <div className="flex flex-col min-w-0 lg:flex-1 lg:min-h-0 shrink-0 lg:shrink">
          {/* Canvas Stage */}
          <div className="h-[28dvh] min-h-[168px] max-h-[260px] sm:h-[36dvh] sm:max-h-[360px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-[260px] flex items-center justify-center p-2 sm:p-4 lg:p-5 bg-[radial-gradient(circle_at_center,rgba(0,245,160,0.06),transparent_65%)] overflow-hidden relative">
            <div className={`relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black ${aspectClass} flex items-center justify-center`}>
              <canvas ref={canvasRef} className="w-full h-full object-contain block" />
              {!videoUrl && (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/25 hover:bg-black/15 transition cursor-pointer p-3 text-center"
                >
                  <div className="w-11 h-11 rounded-2xl bg-emerald-400/15 border border-emerald-400/35 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-emerald-300" />
                  </div>
                  <span className="text-xs font-semibold text-white">Tap to Import Video</span>
                  <span className="text-[10px] text-slate-400">MP4 · MOV · WEBM · MKV</span>
                </button>
              )}
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 py-1.5 sm:py-2 px-3 border-t border-white/[0.06] bg-[#080B12] shrink-0">
            <button
              type="button"
              onClick={() => handleSeek(Math.max(0, currentTimeSec - 2))}
              className="w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/[0.07] cursor-pointer"
              title="Back 2s"
              aria-label="Back 2 seconds"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00D9FF] text-[#05070B] flex items-center justify-center shadow-lg shadow-emerald-400/20 hover:brightness-110 transition cursor-pointer"
              title={playing ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => handleSeek(Math.min(project.durationSec, currentTimeSec + 2))}
              className="w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/[0.07] cursor-pointer"
              title="Forward 2s"
              aria-label="Forward 2 seconds"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSeek(Math.max(0, currentTimeSec - 1 / 30))}
              className="hidden sm:inline-flex px-2 h-8 items-center justify-center rounded-lg border border-white/10 text-[10px] font-mono text-slate-300 hover:text-white hover:bg-white/[0.07] cursor-pointer"
              title="Previous frame (-1f)"
            >
              -1f
            </button>
            <button
              type="button"
              onClick={() => handleSeek(Math.min(project.durationSec, currentTimeSec + 1 / 30))}
              className="hidden sm:inline-flex px-2 h-8 items-center justify-center rounded-lg border border-white/10 text-[10px] font-mono text-slate-300 hover:text-white hover:bg-white/[0.07] cursor-pointer"
              title="Next frame (+1f)"
            >
              +1f
            </button>
            <button
              type="button"
              onClick={() => updateProject((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }), false)}
              className={`hidden sm:inline-flex px-2.5 h-8 items-center justify-center rounded-lg border text-[10px] font-semibold cursor-pointer ${
                project.snapToGrid
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 text-slate-400 hover:text-white'
              }`}
              title="Toggle snap to 0.5s grid"
            >
              Snap
            </button>
            <span className="ml-1 sm:ml-2 font-mono tabular-nums text-[11px] sm:text-xs text-slate-300 whitespace-nowrap">
              {formatClock(currentTimeSec)} / {formatClock(project.durationSec)}
            </span>
          </div>

          {/* Desktop Docked Timeline */}
          <div className="hidden lg:flex flex-col shrink-0">
            <MotionTimeline
              project={project}
              currentTimeSec={currentTimeSec}
              selected={selected}
              canUndo={canUndo}
              canRedo={canRedo}
              onSeek={handleSeek}
              onSelect={setSelected}
              onSplitAtPlayhead={handleSplitAtPlayhead}
              onDeleteSelected={handleDeleteSelected}
              onZoomChange={(zoom) => updateProject((prev) => ({ ...prev, timelineZoom: zoom }), false)}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onDragStart={pushUndoSnapshot}
              onAddCaption={handleQuickAddCaption}
              onMoveCaption={(id, ns) =>
                updateProject(
                  (prev) => ({ ...prev, captions: moveCaption(prev.captions, id, ns, prev.durationSec) }),
                  false
                )
              }
              onTrimCaption={(id, ns, ne) =>
                updateProject(
                  (prev) => ({
                    ...prev,
                    captions: trimCaption(prev.captions, id, ns, ne, prev.durationSec),
                  }),
                  false
                )
              }
              onMoveGraphic={(id, ns) =>
                updateProject(
                  (prev) => ({
                    ...prev,
                    graphics: prev.graphics.map((g) => {
                      if (g.id !== id || g.locked) return g;
                      const snapped = prev.snapToGrid ? Math.round(ns * 2) / 2 : ns;
                      const len = Math.max(0.5, g.endSec - g.startSec);
                      const startSec = Number(Math.max(0, Math.min(prev.durationSec - len, snapped)).toFixed(2));
                      return { ...g, startSec, endSec: Number((startSec + len).toFixed(2)) };
                    }),
                  }),
                  false
                )
              }
            />
          </div>
        </div>

        {/* Mobile/Tablet Segmented Tab Bar */}
        <div className="lg:hidden grid grid-cols-5 border-y border-white/10 bg-[#070A10] shrink-0">
          {mobileTabs.map((tab) => {
            const active = mobilePane === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMobilePane(tab.id);
                  if (tab.id !== 'timeline') setInspectorTab(tab.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 min-h-[48px] text-[10px] font-semibold transition border-b-2 cursor-pointer ${
                  active
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-400/[0.06]'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {tab.icon}
                <span className="truncate max-w-full px-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile/Tablet Active Pane (Timeline OR Inspector) */}
        <div className="lg:hidden flex-1 min-h-0 flex flex-col overflow-hidden">
          {mobilePane === 'timeline' ? (
            <MotionTimeline
              project={project}
              currentTimeSec={currentTimeSec}
              selected={selected}
              canUndo={canUndo}
              canRedo={canRedo}
              fullHeight
              onSeek={handleSeek}
              onSelect={setSelected}
              onSplitAtPlayhead={handleSplitAtPlayhead}
              onDeleteSelected={handleDeleteSelected}
              onZoomChange={(zoom) => updateProject((prev) => ({ ...prev, timelineZoom: zoom }), false)}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onDragStart={pushUndoSnapshot}
              onAddCaption={handleQuickAddCaption}
              onMoveCaption={(id, ns) =>
                updateProject(
                  (prev) => ({ ...prev, captions: moveCaption(prev.captions, id, ns, prev.durationSec) }),
                  false
                )
              }
              onTrimCaption={(id, ns, ne) =>
                updateProject(
                  (prev) => ({
                    ...prev,
                    captions: trimCaption(prev.captions, id, ns, ne, prev.durationSec),
                  }),
                  false
                )
              }
              onMoveGraphic={(id, ns) =>
                updateProject(
                  (prev) => ({
                    ...prev,
                    graphics: prev.graphics.map((g) => {
                      if (g.id !== id || g.locked) return g;
                      const snapped = prev.snapToGrid ? Math.round(ns * 2) / 2 : ns;
                      const len = Math.max(0.5, g.endSec - g.startSec);
                      const startSec = Number(Math.max(0, Math.min(prev.durationSec - len, snapped)).toFixed(2));
                      return { ...g, startSec, endSec: Number((startSec + len).toFixed(2)) };
                    }),
                  }),
                  false
                )
              }
            />
          ) : (
            <MotionInspectorPanels
              activeTab={mobilePane}
              onTabChange={(tab) => {
                setInspectorTab(tab);
                setMobilePane(tab);
              }}
              hideTabsOnMobile
              project={project}
              currentTimeSec={currentTimeSec}
              selected={selected}
              hasVideoFile={Boolean(videoFile)}
              aiCaptionBusy={aiCaptionBusy}
              aiCaptionStatus={aiCaptionStatus}
              aiCaptionPct={aiCaptionPct}
              aiCaptionError={aiCaptionError}
              onClearCaptionError={() => setAiCaptionError(null)}
              translating={translating}
              detectingSilence={detectingSilence}
              detectingScenes={detectingScenes}
              onUpdateProject={updateProject}
              onSelect={setSelected}
              onSeek={handleSeek}
              onRunAutoCaptions={handleRunAutoCaptions}
              onTranslateCaptions={handleTranslateCaptions}
              onDetectSilence={handleDetectSilence}
              onDetectScenes={handleDetectScenes}
              onUploadBgm={() => bgmInputRef.current?.click()}
              onClearBgm={() => {
                if (bgmUrl) URL.revokeObjectURL(bgmUrl);
                setBgmUrl(null);
                updateProject((prev) => ({ ...prev, bgmName: undefined }));
              }}
            />
          )}
        </div>

        {/* Desktop Right Docked Inspector */}
        <div className="hidden lg:flex min-h-0 shrink-0">
          <MotionInspectorPanels
            activeTab={inspectorTab}
            onTabChange={(tab) => {
              setInspectorTab(tab);
              setMobilePane(tab);
            }}
            project={project}
            currentTimeSec={currentTimeSec}
            selected={selected}
            hasVideoFile={Boolean(videoFile)}
            aiCaptionBusy={aiCaptionBusy}
            aiCaptionStatus={aiCaptionStatus}
            aiCaptionPct={aiCaptionPct}
            aiCaptionError={aiCaptionError}
            onClearCaptionError={() => setAiCaptionError(null)}
            translating={translating}
            detectingSilence={detectingSilence}
            detectingScenes={detectingScenes}
            onUpdateProject={updateProject}
            onSelect={setSelected}
            onSeek={handleSeek}
            onRunAutoCaptions={handleRunAutoCaptions}
            onTranslateCaptions={handleTranslateCaptions}
            onDetectSilence={handleDetectSilence}
            onDetectScenes={handleDetectScenes}
            onUploadBgm={() => bgmInputRef.current?.click()}
            onClearBgm={() => {
              if (bgmUrl) URL.revokeObjectURL(bgmUrl);
              setBgmUrl(null);
              updateProject((prev) => ({ ...prev, bgmName: undefined }));
            }}
          />
        </div>
      </div>

      {/* Motion Studio V2 Presets & AI Generator Slide-Over Drawer */}
      {v2DrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setV2DrawerOpen(false);
          }}
        >
          <aside className="flex h-full w-full max-w-sm flex-col border-l border-yellow-300/20 bg-[#070B12] shadow-2xl">
            <div className="flex items-center justify-between border-b border-yellow-300/15 bg-[#120F09] px-4 py-3">
              <div className="flex items-center gap-2">
                <MotionProEmblemSvg className="w-5 h-5 shrink-0" />
                <div>
                  <h2 className="font-display text-sm font-bold text-white">Motion Studio V2.0</h2>
                  <p className="text-[10px] text-amber-200/80 font-mono tabular-nums">
                    {unlockedPresetLimit}/100 presets · {currentPlanCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setV2DrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                aria-label="Close V2 presets drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3.5">
              <MotionV2PresetsPanel
                activePresetId={project.activePresetId}
                aspectRatio={project.aspectRatio}
                atmosphere={project.atmosphere}
                camera={project.camera}
                easing={project.easing}
                unlockedPresetLimit={unlockedPresetLimit}
                canUseAiMotion={canUseAiMotion}
                isAdmin={isAdmin}
                currentPlanCode={currentPlanCode}
                onRequestUpgrade={openUpgradeModal}
                onApplyPreset={(preset: MotionV2Preset) => {
                  updateProject((prev) => {
                    const nextDur = Math.max(prev.durationSec, preset.durationSec);
                    const introLayer = {
                      id: `v2_${preset.id}_${Date.now()}`,
                      type: (preset.category === 'outro_end_screen'
                        ? 'outro'
                        : preset.category === 'news_motion_graphics'
                          ? 'lower_third'
                          : 'intro') as 'intro' | 'outro' | 'lower_third',
                      label: preset.name,
                      text: preset.typography.headline,
                      subtext: preset.typography.subtitle,
                      startSec: preset.category === 'outro_end_screen' ? Math.max(0, nextDur - 4) : 0,
                      endSec: preset.category === 'outro_end_screen' ? nextDur : Math.min(nextDur, preset.durationSec),
                      x: 50,
                      y: preset.category === 'news_motion_graphics' ? 78 : 48,
                      scale: 1,
                      rotation: 0,
                      accentColor: preset.palette.accent,
                      secondaryColor: preset.palette.accentSecondary,
                      opacity: 1,
                      animation: 'pop' as const,
                    };
                    return {
                      ...prev,
                      activePresetId: preset.id,
                      aspectRatio: prev.mediaName ? prev.aspectRatio : preset.aspectRatio,
                      durationSec: nextDur,
                      easing: preset.easing,
                      camera: preset.camera,
                      atmosphere: preset.atmosphere,
                      effects: {
                        ...prev.effects,
                        transition: preset.transition,
                      },
                      captionStyle: {
                        ...prev.captionStyle,
                        fontFamily: preset.typography.fontFamily,
                        fontWeight: preset.typography.fontWeight,
                        color: preset.palette.textPrimary,
                        highlightColor: preset.palette.accent,
                        glowColor: preset.palette.accentSecondary,
                        glowIntensity: Math.min(30, preset.atmosphere.glowIntensity),
                        animation: preset.typography.animation,
                        uppercase: preset.typography.uppercase,
                      },
                      graphics: [
                        ...prev.graphics.filter((g) => !g.id.startsWith('v2_')),
                        introLayer,
                      ],
                    };
                  });
                  handleSeek(0.2);
                  showToast(`Applied V2 preset "${preset.name}"`);
                }}
                onUpdateAtmosphere={(patch) =>
                  updateProject((prev) => ({
                    ...prev,
                    atmosphere: {
                      bgStyle: prev.atmosphere?.bgStyle ?? 'dark_mesh',
                      particles: prev.atmosphere?.particles ?? 'none',
                      particleDensity: prev.atmosphere?.particleDensity ?? 0,
                      lightStreaks: prev.atmosphere?.lightStreaks ?? false,
                      smokeDust: prev.atmosphere?.smokeDust ?? false,
                      glowIntensity: prev.atmosphere?.glowIntensity ?? 12,
                      shapes: prev.atmosphere?.shapes ?? 'none',
                      audioReactive: prev.atmosphere?.audioReactive ?? false,
                      beatBpm: prev.atmosphere?.beatBpm ?? 118,
                      ...patch,
                    },
                  }))
                }
                onUpdateCamera={(patch) =>
                  updateProject((prev) => ({
                    ...prev,
                    camera: {
                      type: prev.camera?.type ?? 'static',
                      zoomFrom: prev.camera?.zoomFrom ?? 1,
                      zoomTo: prev.camera?.zoomTo ?? 1,
                      panX: prev.camera?.panX ?? 0,
                      panY: prev.camera?.panY ?? 0,
                      shakeIntensity: prev.camera?.shakeIntensity ?? 0,
                      parallaxDepth: prev.camera?.parallaxDepth ?? 0,
                      ...patch,
                    },
                  }))
                }
                onUpdateEasing={(nextEasing) =>
                  updateProject((prev) => ({ ...prev, easing: nextEasing }))
                }
              />
            </div>
          </aside>
        </div>
      )}

      <MotionExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        videoUrl={videoUrl}
        bgmUrl={bgmUrl}
        capabilities={capabilities}
        previewVideoRef={videoElRef}
        currentTimeSec={currentTimeSec}
        canHdExport={canHdExport}
        can4kExport={can4kExport}
        can60Fps={can60Fps}
        currentPlanCode={currentPlanCode}
        onRequestUpgrade={openUpgradeModal}
      />

      <PlanUpgradeModal
        open={upgradeModal.open}
        onClose={() => setUpgradeModal((prev) => ({ ...prev, open: false }))}
        onOpenBilling={() => {
          setUpgradeModal((prev) => ({ ...prev, open: false }));
          setActivePage('billing');
        }}
        featureTitle={upgradeModal.title}
        reason={upgradeModal.reason}
        currentPlanCode={currentPlanCode}
        recommendedCode={upgradeModal.recommendedCode}
      />

      {toast && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 rounded-xl border border-yellow-300/35 bg-[#120F09] px-4 py-2.5 text-xs font-medium text-yellow-100 shadow-xl text-center sm:text-left">
          {toast}
        </div>
      )}
    </div>
  );
};
