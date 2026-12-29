import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileAudio,
  FileVideo,
  History,
  Languages,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_AUDIO_PROCESSING,
  DEFAULT_CAPTION_STYLE,
  VOICE_STUDIO_LANGUAGES,
  VOICE_STUDIO_MAX_FILE_BYTES,
  VOICE_STUDIO_SUPPORTED_EXTS,
  type VoiceStudioAspectRatio,
  type VoiceStudioAudioProcessingOptions,
  type VoiceStudioCaptionStyle,
  type VoiceStudioExportFormat,
  type VoiceStudioExportRecord,
  type VoiceStudioHighlight,
  type VoiceStudioProject,
  type VoiceStudioProjectDetail,
  type VoiceStudioProviderInfo,
  type VoiceStudioSttProviderId,
  type VoiceStudioTranslatedSegment,
  type VoiceStudioTranslationStyle,
} from '../../types/voiceStudio.ts';
import {
  analyzeProjectAudioSilence,
  cancelVoiceStudioTranscription,
  deleteVoiceStudioProjectById,
  detectProjectHighlights,
  downloadVoiceStudioExport,
  duplicateVoiceStudioProjectById,
  fetchVoiceStudioProviders,
  formatBytes,
  formatClock,
  generateAiCorrectedTranscript,
  generatePodcastTools,
  getVoiceStudioProject,
  listVoiceStudioProjects,
  mergeTranscriptSegmentWithNext,
  renameVoiceStudioProjectById,
  requestVoiceStudioExport,
  restoreOriginalProjectTranscript,
  resumeVoiceStudioTranscription,
  saveCaptionStyleSettings,
  saveProjectHighlightsList,
  saveProjectSpeakers,
  saveTranscriptSegments,
  saveTranslationSegmentEdits,
  splitTranscriptSegment,
  startVoiceStudioTranscription,
  translateProjectTranscript,
  updateRetentionHours,
  uploadVoiceStudioMedia,
} from '../../services/voiceStudioClient.ts';
import { WaveformTimeline } from '../../components/VoiceStudio/WaveformTimeline.tsx';
import { CaptionsStudioV2Tab } from '../../components/VoiceStudio/CaptionsStudioV2Tab.tsx';
import { HighlightsTab } from '../../components/VoiceStudio/HighlightsTab.tsx';
import { TranslateTab } from '../../components/VoiceStudio/TranslateTab.tsx';
import { PodcastToolsTab } from '../../components/VoiceStudio/PodcastToolsTab.tsx';
import { TranscriptEditorTab } from '../../components/VoiceStudio/TranscriptEditorTab.tsx';
import { ExportTab } from '../../components/VoiceStudio/ExportTab.tsx';

type StudioTabId =
  | 'transcribe'
  | 'captions'
  | 'highlights'
  | 'translate'
  | 'podcast_ai'
  | 'editor'
  | 'export';

const TABS: Array<{ id: StudioTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'transcribe', label: 'Transcribe', icon: Mic },
  { id: 'captions', label: 'Captions', icon: Subtitles },
  { id: 'highlights', label: 'Highlights', icon: Scissors },
  { id: 'translate', label: 'Translate', icon: Languages },
  { id: 'podcast_ai', label: 'Podcast AI', icon: Sparkles },
  { id: 'editor', label: 'Editor', icon: Edit3 },
  { id: 'export', label: 'Export', icon: Download },
];

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

const ACTIVE_JOB_STATUSES = new Set([
  'queued',
  'probing',
  'extracting_audio',
  'processing_audio',
  'chunking',
  'transcribing',
  'post_processing',
]);

type ConcreteProviderId = Exclude<VoiceStudioSttProviderId, 'auto'>;

export const VoiceStudioPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTabId>('transcribe');
  const [projects, setProjects] = useState<VoiceStudioProject[]>([]);
  const [activeProject, setActiveProject] = useState<VoiceStudioProjectDetail | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [providers, setProviders] = useState<VoiceStudioProviderInfo[]>([]);
  const [bengaliFontAvailable, setBengaliFontAvailable] = useState(true);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Project Dashboard state
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VoiceStudioProject | null>(null);

  // Upload & transcription settings
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState('auto');
  const [selectedProvider, setSelectedProvider] = useState<VoiceStudioSttProviderId>('auto');
  const [providerPriority, setProviderPriority] = useState<ConcreteProviderId[]>([
    'gemini_transcribe',
    'whisper_compat',
    'google_stt',
  ]);
  const [enableDiarization, setEnableDiarization] = useState(true);
  const [removeFillerWords, setRemoveFillerWords] = useState(false);
  const [autoCorrectGrammar, setAutoCorrectGrammar] = useState(true);
  const [audioProcessing, setAudioProcessing] = useState<VoiceStudioAudioProcessingOptions>(
    DEFAULT_AUDIO_PROCESSING
  );
  const [showAdvancedOrchestrator, setShowAdvancedOrchestrator] = useState(false);
  const [showLogsDrawer, setShowLogsDrawer] = useState(false);

  // Operation busy flags
  const [analyzingAudio, setAnalyzingAudio] = useState(false);
  const [savingEdits, setSavingEdits] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [savingCaptions, setSavingCaptions] = useState(false);
  const [detectingHighlights, setDetectingHighlights] = useState(false);
  const [savingHighlights, setSavingHighlights] = useState(false);
  const [renderingClipId, setRenderingClipId] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [savingTranslation, setSavingTranslation] = useState(false);
  const [generatingTools, setGeneratingTools] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<VoiceStudioExportFormat | null>(null);
  const [captionDraft, setCaptionDraft] = useState<VoiceStudioCaptionStyle>(DEFAULT_CAPTION_STYLE);

  // Feedback banners
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Playback & scroll UX
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);

  const showNotice = useCallback((msg: string) => {
    setNoticeBanner(msg);
    setErrorBanner(null);
    window.setTimeout(() => {
      setNoticeBanner((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await listVoiceStudioProjects();
      setProjects(list);
      return list;
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load projects.');
      return [];
    }
  }, []);

  const openProject = useCallback(async (projectId: string) => {
    try {
      const { project, streamUrl: nextStream } = await getVoiceStudioProject(projectId);
      setActiveProject(project);
      setStreamUrl(nextStream);
      setCaptionDraft(project.captionStyle || DEFAULT_CAPTION_STYLE);
      setSelectedLanguage(project.sourceLanguage || 'auto');
      setSelectedProvider(project.sttProviderRequested || 'auto');
      setEnableDiarization(project.enableDiarization);
      setRemoveFillerWords(project.removeFillerWords);
      if (project.lastJobOptions?.audioProcessing) {
        setAudioProcessing({
          ...DEFAULT_AUDIO_PROCESSING,
          ...project.lastJobOptions.audioProcessing,
        });
      }
      if (typeof project.lastJobOptions?.autoCorrectGrammar === 'boolean') {
        setAutoCorrectGrammar(project.lastJobOptions.autoCorrectGrammar);
      }
      if (project.lastJobOptions?.providerPriority?.length) {
        setProviderPriority(project.lastJobOptions.providerPriority);
      }
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not open project.');
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [provData, list] = await Promise.all([
          fetchVoiceStudioProviders().catch(() => ({
            providers: [],
            bengaliFontAvailable: true,
            maxFileBytes: VOICE_STUDIO_MAX_FILE_BYTES,
          })),
          listVoiceStudioProjects().catch(() => []),
        ]);
        if (!mounted) return;
        setProviders(provData.providers);
        setBengaliFontAvailable(provData.bengaliFontAvailable);
        setProjects(list);
        if (list.length > 0) {
          await openProject(list[0].id);
        }
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [openProject]);

  // Poll active transcription job
  useEffect(() => {
    if (!activeProject || !ACTIVE_JOB_STATUSES.has(activeProject.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const { project, streamUrl: nextStream } = await getVoiceStudioProject(activeProject.id);
        setActiveProject(project);
        if (nextStream) setStreamUrl(nextStream);
        setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
        if (project.status === 'completed') {
          showNotice('Transcription complete! Open Editor, Captions, or Highlights.');
        } else if (project.status === 'failed' && project.errorMessage) {
          setErrorBanner(project.errorMessage);
        }
      } catch {
        // transient poll error ignored
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeProject?.id, activeProject?.status, showNotice]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.detectedLanguage || '').toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }, [projects, projectSearch]);

  const moveProviderPriorityUp = (idx: number) => {
    if (idx <= 0) return;
    setProviderPriority((prev) => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorBanner(null);

    const ext = `.${(file.name.split('.').pop() || '').toLowerCase()}`;
    if (!(VOICE_STUDIO_SUPPORTED_EXTS as readonly string[]).includes(ext)) {
      setErrorBanner(
        `Unsupported file "${file.name}". Use MP3, WAV, M4A, AAC, FLAC, OGG, MP4, MOV, MKV, or WEBM.`
      );
      return;
    }
    if (file.size > VOICE_STUDIO_MAX_FILE_BYTES) {
      setErrorBanner(
        `File exceeds ${Math.round(VOICE_STUDIO_MAX_FILE_BYTES / (1024 * 1024))} MB limit.`
      );
      return;
    }

    setUploading(true);
    setUploadPct(0);
    try {
      const { project, streamUrl: nextStream } = await uploadVoiceStudioMedia({
        file,
        language: selectedLanguage,
        provider: selectedProvider,
        onProgress: setUploadPct,
      });
      setActiveProject(project);
      setStreamUrl(nextStream);
      setCaptionDraft(project.captionStyle || DEFAULT_CAPTION_STYLE);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
      setActiveTab('transcribe');
      showNotice(`Uploaded "${file.name}" (${formatClock(project.media.durationSec)}).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setUploadPct(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleStartTranscription = async () => {
    if (!activeProject) return;
    setErrorBanner(null);
    try {
      await startVoiceStudioTranscription(activeProject.id, {
        language: selectedLanguage,
        provider: selectedProvider,
        providerPriority: selectedProvider === 'auto' ? providerPriority : undefined,
        enableDiarization,
        removeFillerWords,
        autoCorrectGrammar,
        audioProcessing,
      });
      const { project } = await getVoiceStudioProject(activeProject.id);
      setActiveProject(project);
      setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to start transcription.');
    }
  };

  const handleResumeJob = async (projectId: string) => {
    setErrorBanner(null);
    try {
      await resumeVoiceStudioTranscription(projectId);
      await openProject(projectId);
      await refreshProjects();
      showNotice('Resumed transcription job with saved settings.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to resume job.');
    }
  };

  const handleCancelJob = async () => {
    if (!activeProject) return;
    try {
      await cancelVoiceStudioTranscription(activeProject.id);
      const { project } = await getVoiceStudioProject(activeProject.id);
      setActiveProject(project);
      showNotice('Transcription job cancelled.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to cancel job.');
    }
  };

  const handleAnalyzeAudio = async () => {
    if (!activeProject) return;
    setAnalyzingAudio(true);
    setErrorBanner(null);
    try {
      const report = await analyzeProjectAudioSilence(activeProject.id, audioProcessing);
      setActiveProject((prev) => (prev ? { ...prev, audioProcessingReport: report } : prev));
      showNotice(
        `Detected ${report.silenceRanges.length} silence range(s) (${report.totalSilenceSec}s total). Original file untouched.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Audio silence analysis failed.');
    } finally {
      setAnalyzingAudio(false);
    }
  };

  const handleRenameSubmit = async (projectId: string) => {
    const clean = renameDraft.trim();
    if (!clean) return;
    try {
      await renameVoiceStudioProjectById(projectId, clean);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, title: clean } : p)));
      setActiveProject((prev) => (prev && prev.id === projectId ? { ...prev, title: clean } : prev));
      setEditingProjectId(null);
      showNotice(`Renamed project to "${clean}".`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const handleDuplicateProject = async (projectId: string) => {
    try {
      const copy = await duplicateVoiceStudioProjectById(projectId);
      setProjects((prev) => [copy, ...prev]);
      setActiveProject(copy);
      setStreamUrl(null);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setShowHistoryDrawer(false);
      showNotice(`Duplicated project as "${copy.title}".`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Duplicate failed.');
    }
  };

  const handleSeek = useCallback((timeSec: number) => {
    const duration = activeProject?.media.durationSec || Infinity;
    const clamped = Math.max(0, Math.min(duration, timeSec));
    setCurrentTimeSec(clamped);
    if (mediaRef.current) {
      mediaRef.current.currentTime = clamped;
    }
  }, [activeProject?.media.durationSec]);

  const togglePlayback = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  }, []);

  const cyclePlaybackRate = useCallback((rate: number) => {
    setPlaybackRate(rate);
    if (mediaRef.current) {
      mediaRef.current.playbackRate = rate;
    }
  }, []);

  // Sync playbackRate whenever media source changes
  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.playbackRate = playbackRate;
    }
  }, [streamUrl, playbackRate]);

  // Keyboard transport shortcuts (Space = play/pause, Left/Right = +/-5s)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (!activeProject || activeProject.mediaExpired || !streamUrl) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayback();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTimeSec - 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTimeSec + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject, streamUrl, togglePlayback, handleSeek, currentTimeSec]);

  const activeCaptionLine = useMemo(() => {
    if (!activeProject?.segments?.length) return null;
    return (
      activeProject.segments.find(
        (s) => currentTimeSec >= s.startSec && currentTimeSec <= s.endSec
      ) || null
    );
  }, [activeProject?.segments, currentTimeSec]);

  const projectAnalytics = useMemo(() => {
    if (!activeProject) return null;
    const segs = activeProject.segments;
    const wordCount = segs.reduce(
      (acc, seg) => acc + seg.text.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    const confList = segs
      .map((s) => s.confidence)
      .filter((c): c is number => typeof c === 'number' && Number.isFinite(c));
    const avgConfidence =
      confList.length > 0
        ? Math.round(confList.reduce((a, b) => a + b, 0) / confList.length)
        : null;
    const durationMin = Math.max(0.05, (activeProject.media.durationSec || 0) / 60);
    const wpm = wordCount > 0 ? Math.round(wordCount / durationMin) : null;
    return {
      wordCount,
      avgConfidence,
      wpm,
      speakerCount: activeProject.speakers.length,
    };
  }, [activeProject]);

  const handleSaveSegments = async (
    updates: Array<{ id: string; text?: string; speakerKey?: string; startSec?: number; endSec?: number }>
  ) => {
    if (!activeProject) return;
    setSavingEdits(true);
    try {
      const updatedSegments = await saveTranscriptSegments(activeProject.id, updates);
      setActiveProject((prev) => (prev ? { ...prev, segments: updatedSegments } : prev));
      showNotice('Transcript edits saved.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save edits.');
    } finally {
      setSavingEdits(false);
    }
  };

  const handleGenerateCorrection = async (applyToEditable: boolean) => {
    if (!activeProject) return;
    setCorrecting(true);
    setErrorBanner(null);
    try {
      const { segments } = await generateAiCorrectedTranscript(activeProject.id, applyToEditable);
      setActiveProject((prev) =>
        prev ? { ...prev, segments, hasCorrectedTranscript: true } : prev
      );
      showNotice('AI-corrected version generated. Original verbatim transcript preserved.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Grammar correction failed.');
    } finally {
      setCorrecting(false);
    }
  };

  const handleSplitSegment = async (segmentId: string) => {
    if (!activeProject) return;
    setSavingEdits(true);
    try {
      const segments = await splitTranscriptSegment(activeProject.id, segmentId);
      setActiveProject((prev) => (prev ? { ...prev, segments } : prev));
      showNotice('Segment split.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to split segment.');
    } finally {
      setSavingEdits(false);
    }
  };

  const handleMergeSegment = async (segmentId: string) => {
    if (!activeProject) return;
    setSavingEdits(true);
    try {
      const segments = await mergeTranscriptSegmentWithNext(activeProject.id, segmentId);
      setActiveProject((prev) => (prev ? { ...prev, segments } : prev));
      showNotice('Segments merged.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to merge segments.');
    } finally {
      setSavingEdits(false);
    }
  };

  const handleRenameSpeakers = async (
    speakers: Array<{ labelKey: string; displayName: string; color?: string }>
  ) => {
    if (!activeProject) return;
    setSavingEdits(true);
    try {
      const updated = await saveProjectSpeakers(activeProject.id, speakers);
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              speakers: updated.map((sp) => ({
                ...sp,
                segmentCount: prev.segments.filter((s) => s.speakerKey === sp.labelKey).length,
              })),
            }
          : prev
      );
      showNotice('Speaker names updated.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to rename speakers.');
    } finally {
      setSavingEdits(false);
    }
  };

  const handleRestoreOriginal = async () => {
    if (!activeProject) return;
    setSavingEdits(true);
    try {
      const restored = await restoreOriginalProjectTranscript(activeProject.id);
      setActiveProject((prev) => (prev ? { ...prev, segments: restored } : prev));
      showNotice('Original unmodified transcript restored.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setSavingEdits(false);
    }
  };

  const handleTranslate = async (targetLanguage: string, style: VoiceStudioTranslationStyle) => {
    if (!activeProject) return;
    setTranslating(true);
    setErrorBanner(null);
    try {
      const tr = await translateProjectTranscript(activeProject.id, targetLanguage, style);
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              translations: [
                tr,
                ...prev.translations.filter((t) => t.targetLanguage !== tr.targetLanguage),
              ],
            }
          : prev
      );
      showNotice(`Translated into ${targetLanguage.toUpperCase()} (${style.replace('_', ' ')}).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const handleSaveTranslationEdits = async (
    translationId: string,
    segments: VoiceStudioTranslatedSegment[]
  ) => {
    if (!activeProject) return;
    setSavingTranslation(true);
    try {
      const updated = await saveTranslationSegmentEdits(activeProject.id, translationId, segments);
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              translations: prev.translations.map((t) => (t.id === updated.id ? updated : t)),
            }
          : prev
      );
      showNotice('Translation edits saved.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save translation edits.');
    } finally {
      setSavingTranslation(false);
    }
  };

  const handleDetectHighlights = async () => {
    if (!activeProject) return;
    setDetectingHighlights(true);
    setErrorBanner(null);
    try {
      const highlights = await detectProjectHighlights(activeProject.id);
      setActiveProject((prev) => (prev ? { ...prev, highlights } : prev));
      showNotice(`Detected ${highlights.length} highlight moment(s).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Highlight detection failed.');
    } finally {
      setDetectingHighlights(false);
    }
  };

  const handleSaveHighlights = async (next: VoiceStudioHighlight[]) => {
    if (!activeProject) return;
    setSavingHighlights(true);
    try {
      const saved = await saveProjectHighlightsList(activeProject.id, next);
      setActiveProject((prev) => (prev ? { ...prev, highlights: saved } : prev));
      showNotice('Highlight clips saved.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save highlights.');
    } finally {
      setSavingHighlights(false);
    }
  };

  const handleRenderHighlightClip = async (
    highlight: VoiceStudioHighlight,
    aspectRatio: VoiceStudioAspectRatio
  ) => {
    if (!activeProject) return;
    setRenderingClipId(highlight.id);
    setErrorBanner(null);
    try {
      const { exportRecord, downloadUrl } = await requestVoiceStudioExport({
        projectId: activeProject.id,
        format: 'mp4_burned',
        aspectRatio,
        resolution: captionDraft.videoResolution,
        quality: captionDraft.videoQuality,
        clipStartSec: highlight.startSec,
        clipEndSec: highlight.endSec,
      });
      const result = await downloadVoiceStudioExport(exportRecord, downloadUrl);
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              exportCount: prev.exportCount + 1,
              exports: [exportRecord, ...prev.exports.filter((e) => e.id !== exportRecord.id)],
            }
          : prev
      );
      showNotice(`Clip rendered! ${result.locationNote}`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Clip rendering failed.');
    } finally {
      setRenderingClipId(null);
    }
  };

  const handleGeneratePodcastTools = async (outputLanguage: string) => {
    if (!activeProject) return;
    setGeneratingTools(true);
    setErrorBanner(null);
    try {
      const podcastTools = await generatePodcastTools(activeProject.id, outputLanguage);
      setActiveProject((prev) => (prev ? { ...prev, podcastTools } : prev));
      showNotice('AI Podcast Intelligence report ready.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to generate podcast report.');
    } finally {
      setGeneratingTools(false);
    }
  };

  const handleSaveCaptions = async () => {
    if (!activeProject) return;
    setSavingCaptions(true);
    try {
      const saved = await saveCaptionStyleSettings(activeProject.id, captionDraft);
      setCaptionDraft(saved);
      setActiveProject((prev) => (prev ? { ...prev, captionStyle: saved } : prev));
      showNotice('Caption style saved.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save caption style.');
    } finally {
      setSavingCaptions(false);
    }
  };

  const handleExport = async (params: {
    format: VoiceStudioExportFormat;
    language?: string | null;
    includeSpeakers?: boolean;
    useOriginal?: boolean;
    useCorrected?: boolean;
  }) => {
    if (!activeProject) return;
    setExportingFormat(params.format);
    setErrorBanner(null);
    try {
      const { exportRecord, downloadUrl } = await requestVoiceStudioExport({
        projectId: activeProject.id,
        format: params.format,
        language: params.language,
        includeSpeakers: params.includeSpeakers,
        useOriginal: params.useOriginal,
        useCorrected: params.useCorrected,
        aspectRatio: captionDraft.aspectRatio,
        resolution: captionDraft.videoResolution,
        quality: captionDraft.videoQuality,
      });
      const result = await downloadVoiceStudioExport(exportRecord, downloadUrl);
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              exportCount: prev.exportCount + 1,
              exports: [exportRecord, ...prev.exports.filter((e) => e.id !== exportRecord.id)],
            }
          : prev
      );
      showNotice(result.locationNote);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadHistoryItem = async (item: VoiceStudioExportRecord) => {
    try {
      const result = await downloadVoiceStudioExport(
        item,
        `/api/voice-studio/exports/${encodeURIComponent(item.id)}/download`
      );
      showNotice(result.locationNote);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleUpdateRetention = async (hours: number) => {
    if (!activeProject) return;
    try {
      const updated = await updateRetentionHours(activeProject.id, hours);
      setActiveProject((prev) =>
        prev ? { ...prev, retentionHours: updated.retentionHours, expiresAt: updated.expiresAt } : prev
      );
      showNotice(`Media retention updated to ${updated.retentionHours} hours.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not update retention.');
    }
  };

  const confirmDeleteProject = async () => {
    if (!deleteTarget) return;
    try {
      await deleteVoiceStudioProjectById(deleteTarget.id);
      const nextList = await refreshProjects();
      if (activeProject?.id === deleteTarget.id) {
        if (nextList.length > 0) await openProject(nextList[0].id);
        else {
          setActiveProject(null);
          setStreamUrl(null);
        }
      }
      showNotice(`Deleted "${deleteTarget.title}" and purged stored media files.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const isJobRunning = activeProject ? ACTIVE_JOB_STATUSES.has(activeProject.status) : false;

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => setShowBackToTop(e.currentTarget.scrollTop > 380)}
      className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain scroll-smooth w-full bg-[#070908] text-zinc-100 pb-[calc(6rem+env(safe-area-inset-bottom))]"
    >
      <div
        className="w-full"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 70% 320px at 50% 0%, rgba(16,185,129,0.09), transparent 72%)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
          {/* Header Bar */}
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Mic className="w-5 h-5 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h1
                    className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-50 truncate"
                    style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    Voice Studio
                  </h1>
                  <p className="text-xs text-zinc-400 mt-0.5 truncate">
                    Transcription · Captions · Highlights · Translation · Studio Export
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowHistoryDrawer((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-white/[0.1] bg-[#0E1311] text-xs font-medium text-zinc-200 hover:border-emerald-400/40 hover:bg-[#131917] transition-colors whitespace-nowrap shrink-0"
              >
                <History className="w-3.5 h-3.5 text-emerald-400" />
                Projects ({projects.length})
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Media
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={`audio/*,video/*,${VOICE_STUDIO_SUPPORTED_EXTS.join(',')}`}
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />
            </div>
          </header>

        {/* Feedback Banners */}
        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span className="flex-1">{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-red-300 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {noticeBanner && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span className="flex-1">{noticeBanner}</span>
            <button
              type="button"
              onClick={() => setNoticeBanner(null)}
              className="text-emerald-300 hover:text-white"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Project Dashboard Drawer */}
        {showHistoryDrawer && (
          <div className="rounded-xl border border-zinc-800 bg-[#121715] p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                <span>Projects Dashboard</span>
                <span className="font-mono text-zinc-500">({filteredProjects.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="Search title, language, status..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#0D1210] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-100 px-2"
                >
                  Close
                </button>
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <p className="text-xs text-zinc-500 py-3">No matching projects found.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredProjects.map((p) => {
                  const canResume = (p.status === 'failed' || p.status === 'cancelled' || p.status === 'uploaded') && !p.mediaExpired;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-lg border p-2.5 space-y-2 ${
                        activeProject?.id === p.id
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-zinc-800 bg-[#0D1210]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {p.thumbnailDataUrl ? (
                          <img
                            src={p.thumbnailDataUrl}
                            alt={p.title}
                            className="w-14 h-10 rounded object-cover border border-zinc-800 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-10 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                            {p.media.hasVideo ? (
                              <FileVideo className="w-4 h-4 text-zinc-600" />
                            ) : (
                              <FileAudio className="w-4 h-4 text-zinc-600" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {editingProjectId === p.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleRenameSubmit(p.id);
                                  else if (e.key === 'Escape') setEditingProjectId(null);
                                }}
                                className="w-full rounded border border-emerald-500/60 bg-black px-2 py-1 text-xs text-zinc-100"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => void handleRenameSubmit(p.id)}
                                className="p-2 text-emerald-400 shrink-0"
                                aria-label="Save name"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                void openProject(p.id);
                                setShowHistoryDrawer(false);
                              }}
                              className="text-left w-full"
                            >
                              <p className="text-xs font-semibold text-zinc-100 truncate">{p.title}</p>
                            </button>
                          )}
                          <p className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                            {formatClock(p.media.durationSec)} · {(p.detectedLanguage || p.sourceLanguage).toUpperCase()} · {p.status} · {p.exportCount} exp
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 border-t border-zinc-800/70 pt-1.5 text-[11px]">
                        {canResume && (
                          <button
                            type="button"
                            onClick={() => void handleResumeJob(p.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                          >
                            <RotateCw className="w-3 h-3" />
                            Resume
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProjectId(p.id);
                            setRenameDraft(p.title);
                          }}
                          className="p-1 text-zinc-400 hover:text-zinc-100"
                          title="Rename project"
                          aria-label={`Rename ${p.title}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicateProject(p.id)}
                          className="p-1 text-zinc-400 hover:text-zinc-100"
                          title="Duplicate project"
                          aria-label={`Duplicate ${p.title}`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1 text-zinc-500 hover:text-red-400"
                          title="Delete project"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Main Content */}
        {loadingInitial ? (
          <div className="rounded-xl border border-zinc-800 bg-[#121715] p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            Loading Voice Studio V2...
          </div>
        ) : !activeProject ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-2xl border border-dashed p-10 sm:p-16 text-center transition-colors ${
              dragActive
                ? 'border-emerald-400 bg-emerald-500/[0.08]'
                : 'border-white/[0.14] bg-[#0E1311]'
            }`}
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/12 border border-emerald-400/30 flex items-center justify-center mb-5">
              {uploading ? (
                <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              ) : (
                <Upload className="w-6 h-6 text-emerald-400" />
              )}
            </div>
            <h2
              className="text-lg sm:text-xl font-semibold text-zinc-50 tracking-tight"
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif" }}
            >
              {uploading ? `Uploading media (${uploadPct}%)...` : 'Drop audio or video to begin'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-2 max-w-lg mx-auto leading-relaxed">
              Accurate multilingual transcription, speaker detection, viral captions, and studio-grade exports up to 200 MB.
            </p>
            {uploading && (
              <div className="max-w-xs mx-auto mt-5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${uploadPct}%` }} />
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Choose Media File
            </button>
            <div className="mt-8 pt-6 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto text-left">
              <div>
                <p className="text-[11px] font-medium text-emerald-400">Audio</p>
                <p className="text-xs text-zinc-400 mt-0.5">MP3 · WAV · M4A · AAC · FLAC · OGG</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-emerald-400">Video</p>
                <p className="text-xs text-zinc-400 mt-0.5">MP4 · MOV · MKV · WEBM</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-emerald-400">Languages</p>
                <p className="text-xs text-zinc-400 mt-0.5">Bengali · Banglish · English · Hindi · Urdu · Arabic</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Persistent Media Player + Waveform + Real Transport Controls */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0E1311] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {activeProject.media.hasVideo ? (
                      <FileVideo className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <FileAudio className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <h2 className="text-sm sm:text-base font-semibold text-zinc-50 truncate">
                      {activeProject.title}
                    </h2>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-zinc-400 mt-1">
                    {activeProject.media.originalFilename} · {formatBytes(activeProject.media.sizeBytes)}
                    {activeProject.detectedLanguage ? ` · ${activeProject.detectedLanguage.toUpperCase()}` : ''}
                    {activeProject.sttProviderUsed ? ` · ${activeProject.sttProviderUsed}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowLogsDrawer((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.09] bg-black/25 text-xs text-zinc-300 hover:border-white/20 hover:text-white transition-colors"
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    Logs
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(activeProject)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.09] bg-black/25 text-xs text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {/* Clean Real Analytics Strip (unboxed tabular numerals) */}
              {projectAnalytics && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-2.5 border-y border-white/[0.06] text-xs">
                  <div>
                    <span className="text-zinc-500 mr-1.5">Duration</span>
                    <span className="font-mono tabular-nums text-zinc-100">{formatClock(activeProject.media.durationSec)}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 mr-1.5">Words</span>
                    <span className="font-mono tabular-nums text-zinc-100">{projectAnalytics.wordCount}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 mr-1.5">Speakers</span>
                    <span className="font-mono tabular-nums text-zinc-100">{projectAnalytics.speakerCount}</span>
                  </div>
                  {projectAnalytics.wpm !== null && (
                    <div>
                      <span className="text-zinc-500 mr-1.5">Pace</span>
                      <span className="font-mono tabular-nums text-zinc-100">{projectAnalytics.wpm} wpm</span>
                    </div>
                  )}
                  {projectAnalytics.avgConfidence !== null && (
                    <div>
                      <span className="text-zinc-500 mr-1.5">Confidence</span>
                      <span className="font-mono tabular-nums text-emerald-300">{projectAnalytics.avgConfidence}%</span>
                    </div>
                  )}
                  <div>
                    <span className="text-zinc-500 mr-1.5">Exports</span>
                    <span className="font-mono tabular-nums text-zinc-100">{activeProject.exportCount}</span>
                  </div>
                </div>
              )}

              {streamUrl && !activeProject.mediaExpired ? (
                <div className="space-y-2.5">
                  {activeProject.media.hasVideo ? (
                    <video
                      ref={mediaRef as React.RefObject<HTMLVideoElement>}
                      src={streamUrl}
                      controls
                      playsInline
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
                      className="w-full max-h-[280px] sm:max-h-[340px] rounded-xl bg-black border border-white/[0.08]"
                    />
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#080B0A] px-3 py-2.5">
                      <audio
                        ref={mediaRef as React.RefObject<HTMLAudioElement>}
                        src={streamUrl}
                        controls
                        preload="metadata"
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        onEnded={() => setIsPlaying(false)}
                        onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
                        className="w-full h-10"
                      />
                    </div>
                  )}

                  {/* Compact Transport & Playback Speed Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSeek(currentTimeSec - 5)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#080B0A] text-zinc-300 hover:border-emerald-400/40 hover:text-white transition-colors"
                        title="Back 5 seconds (Left Arrow)"
                      >
                        <RotateCcw className="w-3 h-3" />
                        -5s
                      </button>
                      <button
                        type="button"
                        onClick={togglePlayback}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#080B0A] text-zinc-200 hover:border-emerald-400/40 transition-colors"
                        title="Play / Pause (Space)"
                      >
                        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {isPlaying ? 'Pause' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSeek(currentTimeSec + 5)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#080B0A] text-zinc-300 hover:border-emerald-400/40 hover:text-white transition-colors"
                        title="Forward 5 seconds (Right Arrow)"
                      >
                        +5s
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <span className="hidden sm:inline text-zinc-600 ml-1">Space · ←/→</span>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg bg-[#080B0A] p-0.5 border border-white/[0.08]">
                      {PLAYBACK_RATES.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => cyclePlaybackRate(rate)}
                          className={`px-2 py-0.5 rounded-md font-mono tabular-nums transition-colors ${
                            playbackRate === rate
                              ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                              : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                  Original media file is no longer stored (expired or duplicated project). Transcript, translations, highlights, and text exports remain available.
                </div>
              )}

              <WaveformTimeline
                peaks={activeProject.media.waveformPeaks || []}
                durationSec={activeProject.media.durationSec}
                currentTimeSec={currentTimeSec}
                segments={activeProject.segments}
                speakers={activeProject.speakers}
                onSeek={handleSeek}
              />

              {/* Live Active Caption Line Preview */}
              {activeCaptionLine && (
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className="w-full text-left rounded-xl bg-black/30 border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:border-emerald-400/30 transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="font-mono tabular-nums text-[11px] text-emerald-400 shrink-0">
                      {formatClock(activeCaptionLine.startSec)}
                    </span>
                    <span
                      className="text-xs text-zinc-200 truncate"
                      style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                    >
                      {activeCaptionLine.text}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 shrink-0 hidden sm:inline">
                    Edit →
                  </span>
                </button>
              )}

              {/* Active Job Progress Bar */}
              {(isJobRunning || activeProject.status === 'failed') && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={activeProject.status === 'failed' ? 'text-red-300' : 'text-emerald-300'}>
                      {activeProject.stageLabel}
                      {activeProject.chunksTotal > 1 ? ` (${activeProject.chunksDone}/${activeProject.chunksTotal})` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-zinc-400">{activeProject.progressPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        activeProject.status === 'failed' ? 'bg-red-500' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${activeProject.progressPct}%` }}
                    />
                  </div>
                  {activeProject.errorMessage && (
                    <p className="text-xs text-red-300 mt-1">{activeProject.errorMessage}</p>
                  )}
                </div>
              )}

              {/* Processing Logs & Usage Stats Drawer */}
              {showLogsDrawer && (
                <div className="rounded-lg border border-zinc-800 bg-[#0D1210] p-3 space-y-2 text-[11px] font-mono">
                  {activeProject.usageStats && (
                    <div className="flex flex-wrap gap-4 pb-2 border-b border-zinc-800 text-zinc-300">
                      <span>Provider: <strong className="text-emerald-400">{activeProject.usageStats.providerUsed || 'n/a'}</strong></span>
                      <span>Chunks: {activeProject.usageStats.chunksProcessed}</span>
                      <span>Retries: {activeProject.usageStats.retriesUsed}</span>
                      <span>Elapsed: {(activeProject.usageStats.elapsedMs / 1000).toFixed(1)}s</span>
                      <span>Words: {activeProject.usageStats.wordCount}</span>
                      <span>Word timings: {activeProject.usageStats.hasRealWordTimings ? 'Real' : 'Segment-only'}</span>
                    </div>
                  )}
                  <div className="max-h-36 overflow-y-auto space-y-1 text-zinc-400">
                    {(activeProject.processingLogs || []).map((log, i) => (
                      <p key={i} className={log.level === 'error' ? 'text-red-400' : log.level === 'warn' ? 'text-amber-300' : ''}>
                        [{log.stage}] {log.message}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Sticky Frosted 7-Tab Rail */}
            <nav
              className="sticky top-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-[#070908]/92 backdrop-blur-xl border-b border-white/[0.08] flex items-center gap-1 overflow-x-auto overscroll-x-contain"
              aria-label="Voice Studio sections"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-emerald-400 text-emerald-300'
                        : 'border-transparent text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* Tab Views */}
            <div>
              {activeTab === 'transcribe' && (
                <div className="space-y-4">
                  {/* Orchestrator & Audio Processing Controls */}
                  <section className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs w-full lg:w-auto">
                        <select
                          value={selectedLanguage}
                          onChange={(e) => setSelectedLanguage(e.target.value)}
                          disabled={isJobRunning}
                          className="flex-1 sm:flex-none min-w-[140px] min-h-[38px] sm:min-h-0 rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-zinc-100"
                          aria-label="Audio language"
                        >
                          {VOICE_STUDIO_LANGUAGES.map((lang) => (
                            <option key={lang.code} value={lang.code} className="bg-zinc-900">
                              {lang.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={selectedProvider}
                          onChange={(e) => setSelectedProvider(e.target.value as VoiceStudioSttProviderId)}
                          disabled={isJobRunning}
                          className="flex-1 sm:flex-none min-w-[150px] min-h-[38px] sm:min-h-0 rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-zinc-100"
                          aria-label="Speech-to-text engine"
                        >
                          {(providers.length > 0
                            ? providers
                            : [{ id: 'auto', label: 'Auto (Recommended)', configured: true, supportsWordTimings: false }]
                          ).map((p) => (
                            <option
                              key={p.id}
                              value={p.id}
                              disabled={!p.configured && p.id !== 'auto'}
                              className="bg-zinc-900"
                            >
                              {p.label}
                              {p.supportsWordTimings ? ' · Word Timings' : ''}
                              {!p.configured && p.id !== 'auto' ? ' (not configured)' : ''}
                            </option>
                          ))}
                        </select>

                        <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer min-h-[36px] sm:min-h-0">
                          <input
                            type="checkbox"
                            checked={enableDiarization}
                            disabled={isJobRunning}
                            onChange={(e) => setEnableDiarization(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4 sm:w-3.5 sm:h-3.5"
                          />
                          Speakers
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer min-h-[36px] sm:min-h-0">
                          <input
                            type="checkbox"
                            checked={removeFillerWords}
                            disabled={isJobRunning}
                            onChange={(e) => setRemoveFillerWords(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4 sm:w-3.5 sm:h-3.5"
                          />
                          Remove fillers
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer min-h-[36px] sm:min-h-0">
                          <input
                            type="checkbox"
                            checked={autoCorrectGrammar}
                            disabled={isJobRunning}
                            onChange={(e) => setAutoCorrectGrammar(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4 sm:w-3.5 sm:h-3.5"
                          />
                          AI grammar pass
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedOrchestrator((v) => !v)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 rounded-lg border border-zinc-800 text-xs text-zinc-300 hover:border-zinc-700 whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Audio &amp; Priority
                        </button>
                        {isJobRunning ? (
                          <button
                            type="button"
                            onClick={() => void handleCancelJob()}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-lg border border-red-500/50 bg-red-500/10 text-red-300 text-xs font-semibold hover:bg-red-500/20 whitespace-nowrap"
                          >
                            <Square className="w-3.5 h-3.5 fill-current" />
                            Cancel
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleStartTranscription()}
                            disabled={activeProject.mediaExpired}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-4 py-2 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            {activeProject.segments.length > 0 ? 'Re-Transcribe' : 'Start Transcription'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* FFmpeg Audio Processing & Provider Priority Panel */}
                    {showAdvancedOrchestrator && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-zinc-800 text-xs">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <p className="font-semibold text-zinc-200">
                              Audio Enhancement (Derived Copy Only)
                            </p>
                            <button
                              type="button"
                              disabled={analyzingAudio || activeProject.mediaExpired}
                              onClick={() => void handleAnalyzeAudio()}
                              className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[11px] font-medium hover:bg-emerald-500/20 disabled:opacity-40"
                            >
                              {analyzingAudio ? 'Analyzing...' : 'Analyze Silence'}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-zinc-300">
                            {(
                              [
                                ['noiseReduction', 'Noise reduction (afftdn)'],
                                ['voiceEnhancement', 'Voice enhancement'],
                                ['normalization', 'Loudness norm (loudnorm)'],
                                ['detectSilence', 'Silence detection'],
                                ['autoTrimSilence', 'Auto trim silence'],
                              ] as Array<[keyof VoiceStudioAudioProcessingOptions, string]>
                            ).map(([key, label]) => (
                              <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(audioProcessing[key])}
                                  onChange={(e) =>
                                    setAudioProcessing((prev) => ({
                                      ...prev,
                                      [key]: e.target.checked,
                                    }))
                                  }
                                  className="accent-emerald-500 w-3.5 h-3.5"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>
                          {activeProject.audioProcessingReport && (
                            <p className="text-[11px] font-mono text-zinc-400">
                              Silence detected: {activeProject.audioProcessingReport.silenceRanges.length} span(s),{' '}
                              {activeProject.audioProcessingReport.totalSilenceSec}s total.
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <p className="font-semibold text-zinc-200">
                            Auto Mode Provider Priority
                          </p>
                          <div className="space-y-1.5">
                            {providerPriority.map((pid, idx) => (
                              <div
                                key={pid}
                                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5"
                              >
                                <span className="font-mono text-[11px] text-zinc-200">
                                  {idx + 1}. {pid}
                                </span>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveProviderPriorityUp(idx)}
                                  className="p-1 text-zinc-400 hover:text-emerald-400 disabled:opacity-25"
                                  aria-label={`Move ${pid} up`}
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Quick Transcript Preview (single natural page scroll — no nested scrollbar trap) */}
                  {activeProject.segments.length > 0 ? (
                    <section className="rounded-2xl border border-white/[0.08] bg-[#0E1311] overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-100">
                          Transcript Preview ({activeProject.segments.length} segments)
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('editor')}
                          className="text-emerald-400 hover:text-emerald-300 font-medium whitespace-nowrap"
                        >
                          Open Full Editor →
                        </button>
                      </div>
                      <div className="divide-y divide-white/[0.06]">
                        {(previewExpanded
                          ? activeProject.segments
                          : activeProject.segments.slice(0, 15)
                        ).map((seg) => {
                          const sp = activeProject.speakers.find((s) => s.labelKey === seg.speakerKey);
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              onClick={() => handleSeek(seg.startSec)}
                              className={`w-full text-left px-4 py-3 flex items-start gap-3 text-xs transition-colors hover:bg-white/[0.03] ${
                                currentTimeSec >= seg.startSec && currentTimeSec <= seg.endSec
                                  ? 'bg-emerald-500/[0.08]'
                                  : ''
                              }`}
                            >
                              <span className="font-mono tabular-nums text-emerald-400 shrink-0 mt-0.5">
                                {formatClock(seg.startSec)}
                              </span>
                              <div className="min-w-0">
                                <span
                                  className="font-semibold mr-2"
                                  style={{ color: sp?.color || '#34d399' }}
                                >
                                  {sp?.displayName || seg.speakerKey}
                                </span>
                                <span
                                  className="text-zinc-200 leading-relaxed"
                                  style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                                >
                                  {seg.text}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {activeProject.segments.length > 15 && (
                        <div className="px-4 py-3 border-t border-white/[0.06] flex justify-center">
                          <button
                            type="button"
                            onClick={() => setPreviewExpanded((v) => !v)}
                            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                          >
                            {previewExpanded
                              ? 'Show fewer segments'
                              : `Show all ${activeProject.segments.length} segments`}
                          </button>
                        </div>
                      )}
                    </section>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0E1311] p-10 text-center text-xs text-zinc-400">
                      Click Start Transcription above to transcribe with speaker diarization, timestamps, and optional FFmpeg audio enhancement.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'captions' && (
                <CaptionsStudioV2Tab
                  style={captionDraft}
                  segments={activeProject.segments}
                  speakers={activeProject.speakers}
                  translations={activeProject.translations}
                  currentTimeSec={currentTimeSec}
                  hasMedia={!activeProject.mediaExpired && Boolean(streamUrl)}
                  hasVideo={activeProject.media.hasVideo}
                  thumbnailDataUrl={activeProject.thumbnailDataUrl}
                  saving={savingCaptions}
                  exportingBurn={exportingFormat === 'mp4_burned'}
                  exportingSoft={exportingFormat === 'mp4_soft'}
                  onChangeStyle={setCaptionDraft}
                  onSaveStyle={handleSaveCaptions}
                  onBurnVideoExport={() => handleExport({ format: 'mp4_burned' })}
                  onSoftSubExport={() => handleExport({ format: 'mp4_soft' })}
                />
              )}

              {activeTab === 'highlights' && (
                <HighlightsTab
                  hasTranscript={activeProject.segments.length > 0}
                  hasMedia={!activeProject.mediaExpired && Boolean(streamUrl)}
                  durationSec={activeProject.media.durationSec}
                  highlights={activeProject.highlights}
                  detecting={detectingHighlights}
                  saving={savingHighlights}
                  renderingClipId={renderingClipId}
                  defaultAspectRatio={captionDraft.aspectRatio}
                  onDetect={handleDetectHighlights}
                  onSaveHighlights={handleSaveHighlights}
                  onSeek={handleSeek}
                  onRenderHighlightClip={handleRenderHighlightClip}
                />
              )}

              {activeTab === 'translate' && (
                <TranslateTab
                  segments={activeProject.segments}
                  speakers={activeProject.speakers}
                  translations={activeProject.translations}
                  translating={translating}
                  savingEdits={savingTranslation}
                  onTranslate={handleTranslate}
                  onSaveTranslationEdits={handleSaveTranslationEdits}
                  onSeek={handleSeek}
                />
              )}

              {activeTab === 'podcast_ai' && (
                <PodcastToolsTab
                  hasTranscript={activeProject.segments.length > 0}
                  tools={activeProject.podcastTools}
                  generating={generatingTools}
                  onGenerate={handleGeneratePodcastTools}
                  onSeek={handleSeek}
                />
              )}

              {activeTab === 'editor' && (
                <TranscriptEditorTab
                  segments={activeProject.segments}
                  speakers={activeProject.speakers}
                  currentTimeSec={currentTimeSec}
                  saving={savingEdits}
                  correcting={correcting}
                  hasCorrectedTranscript={activeProject.hasCorrectedTranscript}
                  onSeek={handleSeek}
                  onSaveSegments={handleSaveSegments}
                  onRenameSpeakers={handleRenameSpeakers}
                  onRestoreOriginal={handleRestoreOriginal}
                  onGenerateCorrection={handleGenerateCorrection}
                  onSplitSegment={handleSplitSegment}
                  onMergeSegment={handleMergeSegment}
                />
              )}

              {activeTab === 'export' && (
                <ExportTab
                  hasTranscript={activeProject.segments.length > 0}
                  hasCorrectedTranscript={activeProject.hasCorrectedTranscript}
                  hasMedia={!activeProject.mediaExpired}
                  hasVideo={activeProject.media.hasVideo}
                  captionStyle={captionDraft}
                  translations={activeProject.translations}
                  exportsHistory={activeProject.exports}
                  retentionHours={activeProject.retentionHours}
                  exportingFormat={exportingFormat}
                  bengaliFontAvailable={bengaliFontAvailable}
                  onExport={handleExport}
                  onDownloadHistoryItem={handleDownloadHistoryItem}
                  onUpdateRetention={handleUpdateRetention}
                />
              )}
            </div>
          </div>
        )}

        <footer className="pt-8 border-t border-white/[0.06] text-center text-[11px] text-zinc-500">
          FAIZA Voice Studio V2 · Developed by Faisal Ahmed.
        </footer>
        </div>
      </div>

      {/* Smooth Back-to-Top Floating Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 right-5 z-30 w-11 h-11 rounded-full border border-emerald-400/35 bg-[#0E1311]/95 backdrop-blur-md text-emerald-300 shadow-lg flex items-center justify-center hover:bg-emerald-500 hover:text-zinc-950 transition-colors"
          aria-label="Scroll to top"
          title="Back to top"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Delete Project Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#0E1311] p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-zinc-100">Delete Voice Studio Project?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This permanently removes &ldquo;{deleteTarget.title}&rdquo;, its uploaded media file, transcripts, translations, highlights, and generated exports.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-white/[0.1] text-xs text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteProject()}
                className="px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold hover:bg-red-400"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
