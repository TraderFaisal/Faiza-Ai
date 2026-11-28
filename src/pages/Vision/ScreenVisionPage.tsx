import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Monitor,
  OctagonAlert,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { ScreenCaptureMode } from '../../types/faiza.ts';

export const ScreenVisionPage: React.FC = () => {
  const {
    screenStream,
    screenShareStatus,
    screenSession,
    screenCaptureMode,
    setScreenCaptureMode,
    screenIntervalSec,
    setScreenIntervalSec,
    isAnalyzingScreen,
    lastScreenAnalysis,
    screenError,
    setScreenError,
    startScreenShare,
    pauseScreenShare,
    resumeScreenShare,
    stopScreenShare,
    captureAndAnalyzeScreen,
    emergencyStopAll,
    speakText,
    setActivePage,
  } = useFaiza();

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const [customPrompt, setCustomPrompt] = useState(
    'Analyze what is currently visible on screen, read any important text or errors, and suggest the helpful next step.'
  );
  const [copiedOcr, setCopiedOcr] = useState(false);

  useEffect(() => {
    const vid = videoPreviewRef.current;
    if (!vid) return;
    vid.srcObject = screenStream;
  }, [screenStream]);

  const handleCopyOcr = async () => {
    if (!lastScreenAnalysis?.ocrText) return;
    try {
      await navigator.clipboard.writeText(lastScreenAnalysis.ocrText);
      setCopiedOcr(true);
      setTimeout(() => setCopiedOcr(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Privacy Contract */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Monitor className="w-5 h-5 text-[#77DDF7]" />
              <h1 className="font-display text-xl sm:text-2xl font-semibold">
                FAIZA Screen Vision &amp; OCR Inspector
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
              Share a screen, window, or browser tab explicitly with your consent. Screenshots are analyzed transiently in memory and never stored in the database.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('device')}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
            >
              Manage Vision Permissions
            </button>
            <button
              type="button"
              onClick={() => void emergencyStopAll('Emergency Stop from Screen Vision')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/45 hover:bg-rose-500/25"
            >
              <OctagonAlert className="w-4 h-4" />
              <span>Emergency Stop</span>
            </button>
          </div>
        </div>

        {/* Live Sharing Status & Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {screenShareStatus === 'ACTIVE' ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                ) : (
                  <EyeOff className="w-4 h-4 text-slate-400" />
                )}
                <span className="font-mono text-xs font-semibold">
                  STATUS: {screenShareStatus}
                </span>
                {screenSession && (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums">
                    · {screenSession.captureSource}
                    {screenSession.lastAnalyzedAt
                      ? ` · Last ${new Date(screenSession.lastAnalyzedAt).toLocaleTimeString()}`
                      : ''}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {screenShareStatus === 'OFF' ? (
                  <button
                    type="button"
                    onClick={() => void startScreenShare()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Start Screen Share</span>
                  </button>
                ) : (
                  <>
                    {screenShareStatus === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => void pauseScreenShare()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-400/50 text-amber-300 hover:bg-amber-500/10"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void resumeScreenShare()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void stopScreenShare()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-500/45 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Sharing</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {screenError && (
              <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 flex items-start justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{screenError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setScreenError(null)}
                  className="text-rose-700 dark:text-rose-200 hover:text-rose-900 dark:hover:text-white"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Live Screen Video Preview */}
            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-white/15 bg-slate-900 flex items-center justify-center">
              <video
                ref={videoPreviewRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-contain ${
                  screenStream ? 'block' : 'hidden'
                }`}
              />
              {!screenStream && (
                <div className="p-6 text-center space-y-2 max-w-md">
                  <Monitor className="w-10 h-10 mx-auto text-[#77DDF7]/60" />
                  <p className="text-sm font-medium text-[#EAF0FA]">
                    No Screen Currently Shared
                  </p>
                  <p className="text-xs text-[#8E9BB2]">
                    Click Start Screen Share and select a browser tab, application window, or display. FAIZA will never record or capture frames without your active indicator on screen.
                  </p>
                </div>
              )}
              {screenShareStatus === 'PAUSED' && screenStream && (
                <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center">
                  <p className="font-mono text-xs tracking-wider text-amber-300">
                    SCREEN CAPTURE PAUSED · NO FRAMES SENT
                  </p>
                </div>
              )}
            </div>

            {/* Capture Mode & Custom Analysis Trigger */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Capture Trigger Mode</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'ON_DEMAND', label: 'On-Demand (Manual)' },
                        { id: 'CHANGE_TRIGGERED', label: 'Change-Triggered' },
                        { id: 'INTERVAL', label: 'Timed Interval' },
                      ] as Array<{ id: ScreenCaptureMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setScreenCaptureMode(m.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          screenCaptureMode === m.id
                            ? 'bg-[#17112A] text-[#77DDF7] border-[#77DDF7]'
                            : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {screenCaptureMode === 'INTERVAL' && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium block">
                      Interval (<span className="font-mono tabular-nums">{screenIntervalSec}s</span>)
                    </label>
                    <input
                      type="range"
                      min={4}
                      max={60}
                      step={2}
                      value={screenIntervalSec}
                      onChange={(e) => setScreenIntervalSec(Number(e.target.value))}
                      className="w-36 accent-[#77DDF7]"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Ask FAIZA what to inspect on your screen..."
                  className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                />
                <button
                  type="button"
                  disabled={screenShareStatus !== 'ACTIVE' || isAnalyzingScreen}
                  onClick={() => void captureAndAnalyzeScreen(customPrompt)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/50 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap"
                >
                  {isAnalyzingScreen ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#77DDF7]" />
                  ) : (
                    <Camera className="w-4 h-4 text-[#77DDF7]" />
                  )}
                  <span>{isAnalyzingScreen ? 'Inspecting...' : 'Analyze Screen Now'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Vision & OCR Analysis Inspector */}
          <section className="lg:col-span-5 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B78CFF]" />
                <h2 className="font-display text-sm font-semibold">
                  Multimodal Screen &amp; OCR Findings
                </h2>
              </div>
              {lastScreenAnalysis && (
                <button
                  type="button"
                  onClick={() => void speakText(lastScreenAnalysis.summary)}
                  className="text-xs font-mono text-[#77DDF7] hover:underline"
                >
                  Speak Summary
                </button>
              )}
            </div>

            {!lastScreenAnalysis ? (
              <div className="py-10 text-center space-y-2 text-xs text-slate-500 dark:text-[#8E9BB2]">
                <ShieldCheck className="w-8 h-8 mx-auto text-[#B78CFF]/60" />
                <p>
                  Share your screen and click Analyze Screen Now (or ask FAIZA &ldquo;What is on my screen?&rdquo;).
                </p>
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto pr-1">
                <div className="p-3.5 rounded-xl border border-[#77DDF7]/35 bg-slate-50 dark:bg-[#070911] space-y-1.5">
                  <p className="font-mono text-[10px] text-[#77DDF7]">SCREEN SUMMARY</p>
                  <p className="text-xs sm:text-sm leading-relaxed">{lastScreenAnalysis.summary}</p>
                </div>

                {lastScreenAnalysis.suggestedNextStep && (
                  <div className="p-3.5 rounded-xl border border-[#B78CFF]/35 bg-[#B78CFF]/5 space-y-1">
                    <p className="font-mono text-[10px] text-[#B78CFF]">SUGGESTED NEXT STEP</p>
                    <p className="text-xs leading-relaxed">
                      {lastScreenAnalysis.suggestedNextStep}
                    </p>
                  </div>
                )}

                {lastScreenAnalysis.detectedErrors.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-1.5">
                    <p className="font-mono text-[10px] text-rose-300">
                      DETECTED ERRORS / WARNINGS
                    </p>
                    <ul className="list-disc list-inside text-xs text-rose-200 space-y-1">
                      {lastScreenAnalysis.detectedErrors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {lastScreenAnalysis.visibleApps.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      VISIBLE APPS / CONTEXTS
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {lastScreenAnalysis.visibleApps.map((app, i) => (
                        <span
                          key={i}
                          className="px-2 py-1 rounded-md text-xs font-mono border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]"
                        >
                          {app}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {lastScreenAnalysis.uiElements.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                      DETECTED UI ELEMENTS ({lastScreenAnalysis.uiElements.length})
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {lastScreenAnalysis.uiElements.map((el, i) => (
                        <div
                          key={i}
                          className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-medium truncate">{el.label}</span>
                          <span className="font-mono text-[10px] text-[#77DDF7] shrink-0">
                            {el.elementType} · {el.locationHint}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lastScreenAnalysis.ocrText && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        EXTRACTED OCR TEXT
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCopyOcr()}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#77DDF7]"
                      >
                        {copiedOcr ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedOcr ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="p-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] font-mono text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                      {lastScreenAnalysis.ocrText}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
