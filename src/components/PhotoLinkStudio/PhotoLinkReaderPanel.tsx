import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImageUp,
  Loader2,
  ScanLine,
  ShieldAlert,
  Square,
  X,
  XCircle,
} from 'lucide-react';
import {
  decodePhotoLinkFromFile,
  decodePhotoLinkFromVideoFrame,
} from '../../services/photolink/photoLinkBrowser.ts';
import {
  isSafeHttpUrl,
  type PhotoLinkDecodeResult,
} from '../../services/photolink/rippleSignalEngine.ts';

interface DecodedViewState {
  previewDataUrl?: string;
  fileName: string;
  width?: number;
  height?: number;
  orientation?: 'portrait' | 'landscape' | 'square';
  source: 'file' | 'camera';
  result: PhotoLinkDecodeResult;
}

export const PhotoLinkReaderPanel: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<DecodedViewState | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmOpenUrl, setConfirmOpenUrl] = useState<string | null>(null);

  // Camera scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(true);
  const [cameraStatus, setCameraStatus] = useState<string>('');

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStatus('');
  }, []);

  useEffect(() => {
    setCameraSupported(
      typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    );
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleDecodeFile = async (file: File) => {
    stopCamera();
    setErrorMsg(null);
    setCopied(false);
    setDecoding(true);
    try {
      const output = await decodePhotoLinkFromFile(file);
      setDecoded({
        previewDataUrl: output.previewDataUrl,
        fileName: output.fileName,
        width: output.width,
        height: output.height,
        orientation: output.orientation,
        source: 'file',
        result: output.result,
      });
    } catch (err) {
      setDecoded(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read image.');
    } finally {
      setDecoding(false);
    }
  };

  const scanCurrentCameraFrame = useCallback(
    (manual = false) => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        if (manual) setCameraStatus('Camera frame is still initializing...');
        return;
      }
      const res = decodePhotoLinkFromVideoFrame(video);
      if (!res) {
        if (manual) setCameraStatus('Could not capture frame yet.');
        return;
      }
      if (res.found && res.url) {
        stopCamera();
        setErrorMsg(null);
        setCopied(false);
        setDecoded({
          fileName: 'Live Camera Scan',
          width: video.videoWidth,
          height: video.videoHeight,
          orientation:
            video.videoHeight > video.videoWidth
              ? 'portrait'
              : video.videoWidth > video.videoHeight
                ? 'landscape'
                : 'square',
          source: 'camera',
          result: res,
        });
      } else if (manual) {
        setCameraStatus(
          res.error ||
            'No intact Ripple Signal detected in this frame. Note: photographing a screen introduces optical distortion; PNG file upload gives exact decoding.'
        );
      }
    },
    [stopCamera]
  );

  const startCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraSupported(false);
      setErrorMsg('Camera API is unavailable on this browser/device.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus('Point camera straight at the lossless PhotoLink image. Scanning...');
      // Attach after state update so videoRef is mounted
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
      scanTimerRef.current = window.setInterval(() => {
        scanCurrentCameraFrame(false);
      }, 1100);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Camera access denied or unavailable: ${err.message}`
          : 'Could not open camera.'
      );
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Clipboard access blocked. Please select and copy the URL manually.');
    }
  };

  const handleConfirmedOpen = () => {
    if (!confirmOpenUrl || !isSafeHttpUrl(confirmOpenUrl)) {
      setConfirmOpenUrl(null);
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = confirmOpenUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setConfirmOpenUrl(null);
  };

  return (
    <div className="space-y-5">
      {/* Upload & Camera Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
            if (file) void handleDecodeFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`group cursor-pointer rounded-2xl border border-dashed p-6 transition-all backdrop-blur-xl ${
            isDragging
              ? 'border-[#22D3EE] bg-[#22D3EE]/10'
              : 'border-white/15 bg-white/[0.03] hover:border-[#4ADE80]/60 hover:bg-[#4ADE80]/[0.05]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleDecodeFile(file);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#22C55E]/20 to-[#22D3EE]/20 border border-[#4ADE80]/30 flex items-center justify-center">
              {decoding ? (
                <Loader2 className="w-6 h-6 text-[#4ADE80] animate-spin" />
              ) : (
                <ImageUp className="w-6 h-6 text-[#4ADE80]" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                {decoding ? 'Analyzing pixels locally...' : 'Upload PhotoLink Image to Decode'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Lossless PNG recommended. JPG &amp; WebP accepted for inspection.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#22D3EE]">
              Drag &amp; drop or tap to select
            </span>
          </div>
        </div>

        {/* Camera Scan Card */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#22D3EE]/15 border border-[#22D3EE]/35 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">Camera Frame Reader</h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Uses your device camera locally. Optical recapture degrades ±1 LSB ripple signals,
                so file upload is always the most reliable exact-match reader.
              </p>
            </div>
          </div>

          {cameraActive && (
            <div className="space-y-2.5">
              <div className="relative rounded-xl overflow-hidden border border-[#22D3EE]/40 bg-black aspect-video">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full h-full object-contain"
                />
                <div className="pointer-events-none absolute inset-4 rounded-lg border border-[#4ADE80]/60 shadow-[0_0_24px_rgba(34,197,94,0.25)]" />
              </div>
              {cameraStatus && (
                <p className="text-[11px] text-cyan-200/90 leading-snug">{cameraStatus}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {!cameraActive ? (
              <button
                type="button"
                disabled={!cameraSupported}
                onClick={() => void startCamera()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#22D3EE]/15 text-[#67E8F9] border border-[#22D3EE]/40 hover:bg-[#22D3EE]/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Camera className="w-4 h-4" />
                {cameraSupported ? 'Scan with Camera' : 'Camera Unsupported'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => scanCurrentCameraFrame(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#22C55E]/20 text-[#4ADE80] border border-[#4ADE80]/40 hover:bg-[#22C55E]/30 transition-colors"
                >
                  <ScanLine className="w-4 h-4" />
                  Scan Frame Now
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/35 hover:bg-rose-500/25 transition-colors"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Decode Output Panel */}
      {decoded && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {decoded.result.found && decoded.result.crcValid ? (
                <CheckCircle2 className="w-5 h-5 text-[#4ADE80]" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-400" />
              )}
              <span className="text-sm font-semibold text-white">
                {decoded.result.found && decoded.result.crcValid
                  ? 'Hidden PhotoLink Recovered'
                  : 'No Valid PhotoLink Found'}
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                decoded.result.found && decoded.result.crcValid
                  ? 'bg-[#22C55E]/15 text-[#4ADE80] border-[#4ADE80]/40'
                  : 'bg-rose-500/15 text-rose-300 border-rose-400/35'
              }`}
            >
              {decoded.result.found && decoded.result.crcValid ? 'CRC32 VERIFIED' : 'NOT DETECTED'}
            </span>
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {decoded.previewDataUrl && (
              <div className="md:col-span-4 rounded-xl overflow-hidden border border-white/10 bg-black flex items-center justify-center">
                <img
                  src={decoded.previewDataUrl}
                  alt={decoded.fileName}
                  className="max-h-64 w-auto h-auto object-contain"
                />
              </div>
            )}

            <div className={`${decoded.previewDataUrl ? 'md:col-span-8' : 'md:col-span-12'} space-y-4`}>
              {decoded.result.found && decoded.result.url ? (
                <>
                  <div className="rounded-xl border border-[#4ADE80]/35 bg-[#050C08] p-3.5 space-y-2">
                    <p className="text-[11px] uppercase tracking-wider text-[#4ADE80]/90 font-medium">
                      Extracted Destination URL
                    </p>
                    <p className="text-sm font-mono text-white break-all select-all">
                      {decoded.result.url}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(decoded.result.url!)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copied ? 'Copied URL' : 'Copy URL'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmOpenUrl(decoded.result.url!)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#22C55E] to-[#22D3EE] text-black hover:brightness-110 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open URL (Confirm First)
                    </button>
                  </div>

                  <div className="rounded-lg border border-amber-400/25 bg-amber-500/5 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-200/90">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                    <span>
                      Verify the domain carefully before opening. Hidden URLs are not encrypted
                      and can be created by anyone.
                    </span>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5 text-xs text-rose-200/90 leading-relaxed">
                  {decoded.result.error ||
                    'No compatible FAIZA Ripple Signal v1 URL was recovered from this image.'}
                </div>
              )}

              {/* Technical Telemetry Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                  <p className="text-[10px] text-slate-400">Dimensions</p>
                  <p className="font-mono text-white mt-0.5">
                    {decoded.width && decoded.height ? `${decoded.width}×${decoded.height}` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                  <p className="text-[10px] text-slate-400">Confidence</p>
                  <p className="font-mono text-[#4ADE80] mt-0.5">
                    {decoded.result.found ? `${Math.round(decoded.result.confidence * 100)}%` : '0%'}
                  </p>
                </div>
                <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                  <p className="text-[10px] text-slate-400">ECC Fixes</p>
                  <p className="font-mono text-[#22D3EE] mt-0.5">
                    {decoded.result.hammingCorrections}
                  </p>
                </div>
                <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                  <p className="text-[10px] text-slate-400">Decode Time</p>
                  <p className="font-mono text-white mt-0.5">
                    {decoded.result.decodingDurationMs} ms
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before Opening Decoded External URL */}
      {confirmOpenUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photolink-open-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#22D3EE]/35 bg-[#0A0F10] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h3 id="photolink-open-confirm-title" className="text-sm font-semibold text-white">
                  Confirm Opening External Link
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpenUrl(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This link was extracted from the image pixels. Only open destinations you trust:
            </p>
            <div className="rounded-xl border border-white/10 bg-black/60 p-3 font-mono text-xs text-[#67E8F9] break-all">
              {confirmOpenUrl}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpenUrl(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 border border-white/15 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedOpen}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#22C55E] to-[#22D3EE] text-black hover:brightness-110"
              >
                Open in New Tab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
