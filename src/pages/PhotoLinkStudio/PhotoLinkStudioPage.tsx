import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  ImagePlus,
  Info,
  Link2,
  Loader2,
  LockOpen,
  RotateCcw,
  Save,
  ScanLine,
  Share2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  decodePixelsFromPngBlob,
  downloadPhotoLinkPng,
  embedAndVerifyPhotoLink,
  loadPhotoFileToPixels,
  savePhotoLinkToGallery,
  sharePhotoLinkImage,
  type EmbeddedPhotoLinkOutput,
  type LoadedSourcePhoto,
} from '../../services/photolink/photoLinkBrowser.ts';
import {
  decodePhotoLinkFromPixels,
  PHOTOLINK_ALGORITHM_LABEL,
  PHOTOLINK_FRAME_BYTES,
  PHOTOLINK_HAMMING_BITS,
  PHOTOLINK_MAX_PAYLOAD_BYTES,
  PHOTOLINK_RIPPLINK_LIMITATION,
  validatePhotoLinkUrl,
} from '../../services/photolink/rippleSignalEngine.ts';
import { PhotoLinkReaderPanel } from '../../components/PhotoLinkStudio/PhotoLinkReaderPanel.tsx';

type StudioTab = 'embed' | 'reader' | 'about';

const SUPPORTED_COMMANDS = [
  'FAIZA, hide this link inside my photo.',
  'FAIZA, create an invisible PhotoLink.',
  'FAIZA, embed my website into this portrait.',
  'FAIZA, make this picture carry a hidden URL.',
  'FAIZA, decode the hidden link from this image.',
  'FAIZA, verify my PhotoLink.',
  'FAIZA, save the generated image to my gallery.',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PhotoLinkStudioPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>('embed');
  const [sourcePhoto, setSourcePhoto] = useState<LoadedSourcePhoto | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);

  const [output, setOutput] = useState<EmbeddedPhotoLinkOutput | null>(null);
  const [previewMode, setPreviewMode] = useState<'after' | 'before' | 'split'>('after');
  const [splitPct, setSplitPct] = useState(50);

  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [verifyingAgain, setVerifyingAgain] = useState(false);
  const [savingGallery, setSavingGallery] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Listen to permanent skill handoff events from MobileSkillsRegistry
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ mode?: 'embed' | 'reader'; url?: string }>).detail;
      if (detail?.mode === 'reader') setActiveTab('reader');
      else if (detail?.mode === 'embed') setActiveTab('embed');
      if (typeof detail?.url === 'string' && detail.url.trim()) {
        setUrlInput(detail.url.trim());
      }
    };
    window.addEventListener('faiza:open-photolink-studio', handler);
    return () => window.removeEventListener('faiza:open-photolink-studio', handler);
  }, []);

  const urlValidation = useMemo(() => validatePhotoLinkUrl(urlInput), [urlInput]);
  const utf8Ratio = Math.min(100, Math.round((urlValidation.utf8Bytes / PHOTOLINK_MAX_PAYLOAD_BYTES) * 100));

  const handleSelectPhoto = async (file: File) => {
    setStatusBanner(null);
    setOutput(null);
    try {
      const loaded = await loadPhotoFileToPixels(file);
      setSourcePhoto(loaded);
      setStatusBanner({
        kind: 'info',
        text: `Loaded ${loaded.fileName} (${loaded.width}×${loaded.height}, ${loaded.orientation}) locally on your device. No upload performed.`,
      });
    } catch (err) {
      setSourcePhoto(null);
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load image.',
      });
    }
  };

  const handleEmbed = async () => {
    if (!sourcePhoto) {
      setStatusBanner({ kind: 'error', text: 'Please upload a photo first.' });
      return;
    }
    if (!urlValidation.valid || !urlValidation.normalizedUrl) {
      setStatusBanner({
        kind: 'error',
        text: urlValidation.error || 'Please enter a valid http:// or https:// URL within 61 UTF-8 bytes.',
      });
      return;
    }

    setProcessing(true);
    setOutput(null);
    setStatusBanner(null);
    setProgressLabel('Initializing local Ripple Signal engine...');
    setProgressPercent(8);

    try {
      // Yield a frame so the progress indicator renders honestly before pixel loop
      await new Promise((r) => setTimeout(r, 20));
      const result = await embedAndVerifyPhotoLink(
        sourcePhoto,
        urlValidation.normalizedUrl,
        (label, pct) => {
          setProgressLabel(label);
          setProgressPercent(pct);
        }
      );
      setOutput(result);
      setPreviewMode('after');

      if (result.verification.verified) {
        setStatusBanner({
          kind: 'success',
          text: `VERIFIED — Lossless PNG exported and independently decoded back to the exact URL (${result.stats.psnrDb} dB PSNR).`,
        });
      } else {
        setStatusBanner({
          kind: 'error',
          text:
            result.verification.error ||
            'Round-trip verification failed: decoded PNG did not match the original URL.',
        });
      }
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to embed PhotoLink.',
      });
      setProgressPercent(0);
      setProgressLabel('');
    } finally {
      setProcessing(false);
    }
  };

  const handleVerifyAgain = async () => {
    if (!output) return;
    setVerifyingAgain(true);
    try {
      const pixels = await decodePixelsFromPngBlob(output.pngBlob);
      const decoded = decodePhotoLinkFromPixels(pixels);
      const exactMatch = decoded.found && decoded.url === urlValidation.normalizedUrl;
      const verified = Boolean(exactMatch && decoded.crcValid);

      setOutput((prev) =>
        prev
          ? {
              ...prev,
              verification: { ...decoded, exactMatch, verified },
            }
          : prev
      );
      setStatusBanner({
        kind: verified ? 'success' : 'error',
        text: verified
          ? `Re-verified: exact URL "${decoded.url}" extracted from exported PNG bytes.`
          : decoded.error || 'Verification mismatch: decoded URL did not match input URL.',
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Verification error.',
      });
    } finally {
      setVerifyingAgain(false);
    }
  };

  const handleDownloadPng = () => {
    if (!output) return;
    downloadPhotoLinkPng(output.pngDataUrl, output.filename);
    setStatusBanner({
      kind: 'success',
      text: `Downloaded lossless PNG: ${output.filename}`,
    });
  };

  const handleSaveToGallery = async () => {
    if (!output) return;
    setSavingGallery(true);
    try {
      const res = await savePhotoLinkToGallery(output.pngDataUrl, output.filename);
      setStatusBanner({
        kind: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } finally {
      setSavingGallery(false);
    }
  };

  const handleShare = async () => {
    if (!output) return;
    setSharing(true);
    try {
      const res = await sharePhotoLinkImage(output.pngDataUrl, output.filename);
      setStatusBanner({
        kind: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } finally {
      setSharing(false);
    }
  };

  const handleReset = () => {
    setSourcePhoto(null);
    setUrlInput('');
    setOutput(null);
    setProgressLabel('');
    setProgressPercent(0);
    setStatusBanner(null);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain scroll-smooth w-full bg-[#050708] text-white px-3 sm:px-6 py-5 pb-24">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#071411] via-[#050708] to-[#061216] p-5 sm:p-6 backdrop-blur-xl">
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#22C55E]/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#22D3EE]/12 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#22C55E]/25 to-[#22D3EE]/25 border border-[#4ADE80]/40 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(34,197,94,0.2)]">
                <Link2 className="w-6 h-6 text-[#4ADE80]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Invisible PhotoLink Studio
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#22C55E]/15 text-[#4ADE80] border border-[#4ADE80]/35">
                    LOCAL ONLY
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Embed &amp; decode invisible URLs inside real photos using lossless PNG &amp;{' '}
                  <span className="text-[#22D3EE] font-medium">FAIZA Ripple Signal v1</span>
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Permanent Skill: <span className="text-slate-200">FAIZA Invisible PhotoLink Engine</span>{' '}
                  · Developed by <span className="text-[#4ADE80] font-medium">Faisal Ahmed</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-300 rounded-xl border border-white/10 bg-black/40 px-3 py-2 shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
              <span>Zero server upload · Max {PHOTOLINK_MAX_PAYLOAD_BYTES} bytes</span>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="relative mt-5 flex flex-wrap gap-2">
            {(
              [
                { id: 'embed', label: 'Embed Link', icon: Sparkles },
                { id: 'reader', label: 'PhotoLink Reader', icon: ScanLine },
                { id: 'about', label: 'About & Limitations', icon: Info },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#22C55E]/20 to-[#22D3EE]/20 text-white border-[#4ADE80]/50 shadow-[0_0_16px_rgba(34,197,94,0.18)]'
                      : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/[0.07]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#4ADE80]' : 'text-slate-400'}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Feedback */}
        {statusBanner && (
          <div
            className={`rounded-2xl border px-4 py-3 flex items-start gap-2.5 text-xs ${
              statusBanner.kind === 'success'
                ? 'border-[#4ADE80]/40 bg-[#22C55E]/10 text-emerald-100'
                : statusBanner.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-100'
                  : 'border-[#22D3EE]/35 bg-[#22D3EE]/10 text-cyan-100'
            }`}
          >
            {statusBanner.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ADE80]" />
            ) : statusBanner.kind === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#22D3EE]" />
            )}
            <span className="leading-relaxed">{statusBanner.text}</span>
          </div>
        )}

        {/* TAB 1: EMBED LINK */}
        {activeTab === 'embed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Controls */}
            <div className="lg:col-span-5 space-y-4">
              {/* Step 1: Upload Photo */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4ADE80]">
                    1. Upload Source Photo
                  </h2>
                  {sourcePhoto && (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleSelectPhoto(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                  className={`cursor-pointer rounded-xl border border-dashed p-5 text-center transition-all ${
                    isDragging
                      ? 'border-[#22D3EE] bg-[#22D3EE]/10'
                      : 'border-white/15 bg-black/30 hover:border-[#4ADE80]/55 hover:bg-[#22C55E]/[0.05]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleSelectPhoto(file);
                      e.target.value = '';
                    }}
                  />
                  <ImagePlus className="w-7 h-7 mx-auto text-[#4ADE80]" />
                  <p className="text-xs font-semibold text-white mt-2">
                    {sourcePhoto ? `Replace photo (${sourcePhoto.fileName})` : 'Select JPG, PNG, or WebP'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Original aspect ratio, orientation &amp; resolution preserved — no cropping.
                  </p>
                </div>

                {sourcePhoto && (
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                      <span className="text-slate-400 block">Resolution</span>
                      <span className="font-mono text-white">
                        {sourcePhoto.width}×{sourcePhoto.height}
                      </span>
                    </div>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                      <span className="text-slate-400 block">Orientation</span>
                      <span className="capitalize text-[#22D3EE]">{sourcePhoto.orientation}</span>
                    </div>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                      <span className="text-slate-400 block">File Size</span>
                      <span className="font-mono text-white">
                        {formatBytes(sourcePhoto.fileSizeBytes)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Destination URL */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="photolink-url-input"
                    className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]"
                  >
                    2. Enter Destination URL
                  </label>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      urlValidation.utf8Bytes > PHOTOLINK_MAX_PAYLOAD_BYTES
                        ? 'text-rose-400'
                        : urlValidation.utf8Bytes >= 50
                          ? 'text-amber-300'
                          : 'text-[#4ADE80]'
                    }`}
                  >
                    {urlValidation.utf8Bytes} / {PHOTOLINK_MAX_PAYLOAD_BYTES} bytes
                  </span>
                </div>

                <input
                  id="photolink-url-input"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com or https://faiza.ai/you"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#4ADE80]/70 font-mono"
                />

                {/* UTF-8 Capacity Bar */}
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      urlValidation.utf8Bytes > PHOTOLINK_MAX_PAYLOAD_BYTES
                        ? 'bg-rose-500'
                        : urlValidation.utf8Bytes >= 50
                          ? 'bg-amber-400'
                          : 'bg-gradient-to-r from-[#22C55E] to-[#22D3EE]'
                    }`}
                    style={{ width: `${utf8Ratio}%` }}
                  />
                </div>

                {urlInput.trim().length > 0 && !urlValidation.valid && (
                  <p className="text-[11px] text-rose-300 leading-snug">{urlValidation.error}</p>
                )}

                <p className="text-[11px] text-slate-400">
                  Payloads over {PHOTOLINK_MAX_PAYLOAD_BYTES} UTF-8 bytes are rejected — never silently
                  truncated. Use a shorter link if needed.
                </p>
              </div>

              {/* Step 3: Embed Trigger & Honest Progress */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-4 space-y-3">
                <button
                  type="button"
                  disabled={processing || !sourcePhoto || !urlValidation.valid}
                  onClick={() => void handleEmbed()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#22C55E] to-[#22D3EE] text-black hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_24px_rgba(34,197,94,0.22)]"
                >
                  {processing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Embedding &amp; Verifying PNG...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Embed Hidden Link
                    </>
                  )}
                </button>

                {(processing || progressPercent > 0) && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span>{progressLabel}</span>
                      <span className="font-mono text-[#4ADE80]">{progressPercent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#22C55E] to-[#22D3EE] transition-all duration-200"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-200/90">
                  <LockOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    Privacy notice: steganography is <strong>not encryption</strong>. Anyone with
                    the PhotoLink Reader can extract the hidden URL.
                  </span>
                </div>
              </div>
            </div>

            {/* Right Preview & Export */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#22D3EE]" />
                    <span className="text-xs font-semibold text-white">Preview Image</span>
                    {output && (
                      <span
                        className={`ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          output.verification.verified
                            ? 'bg-[#22C55E]/15 text-[#4ADE80] border-[#4ADE80]/45'
                            : 'bg-rose-500/15 text-rose-300 border-rose-400/40'
                        }`}
                      >
                        {output.verification.verified ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {output.verification.verified ? 'VERIFIED' : 'UNVERIFIED'}
                      </span>
                    )}
                  </div>

                  {output && (
                    <div className="flex items-center gap-1 rounded-lg bg-black/50 p-1 border border-white/10 text-[11px]">
                      {(['after', 'before', 'split'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPreviewMode(mode)}
                          className={`px-2.5 py-1 rounded-md capitalize font-medium transition-colors ${
                            previewMode === mode
                              ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {mode === 'after' ? 'Embedded PNG' : mode === 'before' ? 'Original' : 'Compare'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Preview Canvas Container preserving exact orientation & aspect ratio */}
                <div className="p-4 flex items-center justify-center min-h-[280px] bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.06),transparent_70%)]">
                  {!sourcePhoto ? (
                    <div className="text-center space-y-2 py-12 px-4">
                      <Link2 className="w-10 h-10 mx-auto text-slate-600" />
                      <p className="text-sm font-medium text-slate-300">
                        Upload your own photo to start
                      </p>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto">
                        FAIZA never replaces your photo with demo images or AI-generated portraits.
                      </p>
                    </div>
                  ) : output && previewMode === 'split' ? (
                    <div className="relative inline-block max-w-full rounded-xl overflow-hidden border border-white/15 bg-black">
                      <img
                        src={output.pngDataUrl}
                        alt="Embedded PhotoLink PNG"
                        className="block max-h-[460px] w-auto h-auto select-none"
                      />
                      <img
                        src={sourcePhoto.previewDataUrl}
                        alt="Original uploaded photo"
                        className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[#4ADE80] shadow-[0_0_12px_rgba(74,222,128,0.9)] pointer-events-none"
                        style={{ left: `${splitPct}%` }}
                      />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={splitPct}
                        onChange={(e) => setSplitPct(Number(e.target.value))}
                        aria-label="Before and after comparison slider"
                        className="absolute inset-x-0 bottom-2 mx-auto w-[85%] accent-[#4ADE80] cursor-ew-resize"
                      />
                    </div>
                  ) : (
                    <img
                      src={output && previewMode === 'after' ? output.pngDataUrl : sourcePhoto.previewDataUrl}
                      alt={output && previewMode === 'after' ? 'Embedded PhotoLink PNG' : 'Uploaded source photo'}
                      className="max-h-[460px] w-auto h-auto rounded-xl border border-white/15 object-contain"
                    />
                  )}
                </div>

                {/* Output Metrics & Actions */}
                {output && (
                  <div className="border-t border-white/10 p-4 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                        <p className="text-[10px] text-slate-400">PSNR Fidelity</p>
                        <p className="font-mono text-[#4ADE80] font-semibold mt-0.5">
                          {output.stats.psnrDb} dB
                        </p>
                      </div>
                      <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                        <p className="text-[10px] text-slate-400">Max Delta</p>
                        <p className="font-mono text-[#22D3EE] font-semibold mt-0.5">
                          ±{output.stats.maxChannelDelta} / 255
                        </p>
                      </div>
                      <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                        <p className="text-[10px] text-slate-400">Redundancy</p>
                        <p className="font-mono text-white font-semibold mt-0.5">
                          {output.stats.redundancyFactor}× ripple
                        </p>
                      </div>
                      <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                        <p className="text-[10px] text-slate-400">PNG Size</p>
                        <p className="font-mono text-white font-semibold mt-0.5">
                          {formatBytes(output.pngBlob.size)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/40 p-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          Independent Reader Verification
                        </p>
                        <p className="font-mono text-[#4ADE80] break-all mt-0.5">
                          {output.verification.url || 'No URL decoded'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={verifyingAgain}
                        onClick={() => void handleVerifyAgain()}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold border border-[#22D3EE]/40 text-[#67E8F9] bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20"
                      >
                        {verifyingAgain ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        Verify Link
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={handleDownloadPng}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Download PNG
                      </button>
                      <button
                        type="button"
                        disabled={savingGallery}
                        onClick={() => void handleSaveToGallery()}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#22C55E]/20 text-[#4ADE80] border border-[#4ADE80]/45 hover:bg-[#22C55E]/30 transition-colors"
                      >
                        {savingGallery ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        Save to Gallery
                      </button>
                      <button
                        type="button"
                        disabled={sharing}
                        onClick={() => void handleShare()}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#22D3EE]/15 text-[#67E8F9] border border-[#22D3EE]/40 hover:bg-[#22D3EE]/25 transition-colors"
                      >
                        {sharing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                        Share Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: READER */}
        {activeTab === 'reader' && <PhotoLinkReaderPanel />}

        {/* TAB 3: ABOUT & LIMITATIONS */}
        {activeTab === 'about' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#4ADE80]">
                Algorithm Specification
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">{PHOTOLINK_ALGORITHM_LABEL}</p>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                <li>Frame size: {PHOTOLINK_FRAME_BYTES} bytes (4-byte magic FPL1 + version + flags + length + 61-byte UTF-8 payload + CRC32).</li>
                <li>Error correction: Hamming(7,4) encodes every nibble into 7 bits ({PHOTOLINK_HAMMING_BITS} coded bits total).</li>
                <li>Spatial distribution: deterministic phyllotaxis concentric ripple rings (up to 9× majority-vote redundancy).</li>
                <li>Channel modulation: Blue-channel LSB (±1 max change out of 255) for high perceptual fidelity (~55–72 dB PSNR).</li>
                <li>Zero external metadata or EXIF headers required for decoding.</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.04] backdrop-blur-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-amber-300">
                Reference Repository &amp; Honest Limitations
              </h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                {PHOTOLINK_RIPPLINK_LIMITATION}
              </p>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                <li>Always export, store, and send PhotoLink images as <strong>lossless PNG</strong>. Lossy JPEG recompression, screenshots, or heavy filters on messaging apps may destroy the hidden signal.</li>
                <li>Maximum destination URL length is strictly <strong>{PHOTOLINK_MAX_PAYLOAD_BYTES} UTF-8 bytes</strong>.</li>
                <li><strong>Steganography is not encryption.</strong> Do not embed private tokens, passwords, or secrets.</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#22D3EE]">
                Supported FAIZA Voice &amp; Chat Commands
              </h2>
              <ul className="space-y-1.5 text-xs text-slate-200 font-mono">
                {SUPPORTED_COMMANDS.map((cmd) => (
                  <li
                    key={cmd}
                    className="rounded-lg bg-black/40 border border-white/10 px-3 py-1.5"
                  >
                    “{cmd}”
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Privacy &amp; Attribution</h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Every photo upload, Ripple Signal embedding, lossless PNG export, decoding, and
                verification runs strictly in your browser or Android WebView memory. No portraits
                are transmitted to external APIs or stored on any server.
              </p>
              <div className="rounded-xl border border-[#4ADE80]/30 bg-[#22C55E]/10 p-3 text-xs text-[#86EFAC]">
                <strong>FAIZA Invisible PhotoLink Engine</strong> — Developed by{' '}
                <strong>Faisal Ahmed</strong>.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
