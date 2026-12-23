import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CandlestickChart,
  Check,
  Copy,
  Eye,
  EyeOff,
  FlaskConical,
  History,
  ImagePlus,
  Loader2,
  Monitor,
  OctagonAlert,
  Pause,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { ScreenCaptureMode } from '../../types/faiza.ts';
import { isNativeAndroidScreenSupported } from '../../utils/mobileControl.ts';
import { TradingVisionDashboard } from '../../components/Vision/TradingVisionDashboard.tsx';
import { TradingHistoryTab } from '../../components/Vision/TradingHistoryTab.tsx';
import { TradingValidationTab } from '../../components/Vision/TradingValidationTab.tsx';

type TradingSubTab = 'live' | 'history' | 'validation';

export const ScreenVisionPage: React.FC = () => {
  const {
    screenStream,
    nativeScreenFrameUrl,
    screenSourceType,
    screenShareStatus,
    screenSession,
    screenCaptureMode,
    setScreenCaptureMode,
    screenIntervalSec,
    setScreenIntervalSec,
    isAnalyzingScreen,
    lastScreenAnalysis,
    screenVisionMode,
    setScreenVisionMode,
    screenError,
    setScreenError,
    startScreenShare,
    startCameraVision,
    analyzeImageSnapshot,
    analyzeTradingChartSnapshot,
    pauseScreenShare,
    resumeScreenShare,
    stopScreenShare,
    captureAndAnalyzeScreen,
    captureAndAnalyzeTradingChart,
    emergencyStopAll,
    speakText,
    setActivePage,
  } = useFaiza();

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [copiedOcr, setCopiedOcr] = useState(false);
  const [tradingTab, setTradingTab] = useState<TradingSubTab>('live');

  const isNativeAndroid = isNativeAndroidScreenSupported();
  const hasDisplayMedia =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia);
  const hasCameraMedia =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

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

  const handleFileUpload = (file: File | null | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (screenVisionMode === 'chart') {
          setTradingTab('live');
          void analyzeTradingChartSnapshot(reader.result, file.name || 'chart', customPrompt || undefined);
        } else {
          void analyzeImageSnapshot(reader.result, file.name || 'screenshot', customPrompt || undefined);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeActive = () => {
    if (screenVisionMode === 'chart') {
      void captureAndAnalyzeTradingChart(customPrompt || undefined);
    } else {
      void captureAndAnalyzeScreen(customPrompt || undefined);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          handleFileUpload(file);
          return;
        }
      }
    }
  };

  const hasVisualPreview = Boolean(screenStream || nativeScreenFrameUrl);

  const capturePanel = (
    <section className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {screenShareStatus === 'ACTIVE' ? (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          ) : (
            <EyeOff className="w-4 h-4 text-slate-400" />
          )}
          <span className="font-mono text-xs font-semibold">
            STATUS: {screenShareStatus}
          </span>
          {screenSourceType !== 'NONE' && (
            <span className="font-mono text-[10px] text-[#77DDF7] px-1.5 py-0.5 rounded bg-[#77DDF7]/10 border border-[#77DDF7]/25">
              {screenSourceType}
            </span>
          )}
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
            <>
              {(isNativeAndroid || hasDisplayMedia) && (
                <button
                  type="button"
                  onClick={() => void startScreenShare()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
                >
                  {isNativeAndroid ? (
                    <Smartphone className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                  <span>
                    {isNativeAndroid ? 'Share Android Screen' : 'Start Screen Share'}
                  </span>
                </button>
              )}

              {hasCameraMedia && (
                <button
                  type="button"
                  onClick={() => void startCameraVision()}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    !isNativeAndroid && !hasDisplayMedia
                      ? 'bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] border-transparent'
                      : 'border-slate-200 dark:border-white/15 hover:border-[#77DDF7]'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera Vision</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#B78CFF]" />
                <span>Upload Screenshot</span>
              </button>
            </>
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
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#B78CFF]" />
                <span>New Image</span>
              </button>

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

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFileUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {!isNativeAndroid && !hasDisplayMedia && (
        <div className="p-3 rounded-lg border border-[#77DDF7]/35 bg-[#77DDF7]/10 text-xs text-slate-700 dark:text-[#CBD5EA] leading-relaxed">
          <strong className="text-[#77DDF7]">Mobile Browser Mode:</strong> OS-level <code>getDisplayMedia</code> is restricted by mobile web browsers. Use <strong>Camera Vision</strong> above, paste/upload any <strong>Screenshot</strong>, or open the <strong>FAIZA Android APK</strong> for native system-wide <code>MediaProjection</code> capture.
        </div>
      )}

      {screenError && (
        <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 flex items-start justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{screenError}</span>
          </div>
          <button
            type="button"
            onClick={() => setScreenError(null)}
            className="text-rose-700 dark:text-rose-200 hover:text-rose-900 dark:hover:text-white shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live Screen Video or Native/Uploaded Frame Preview */}
      <div
        className={`relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-white/15 bg-slate-900 flex items-center justify-center ${
          screenVisionMode === 'chart' ? 'aspect-[21/9] max-h-80' : 'aspect-video'
        }`}
      >
        <video
          ref={videoPreviewRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-contain ${screenStream ? 'block' : 'hidden'}`}
        />
        {!screenStream && nativeScreenFrameUrl && (
          <img
            src={nativeScreenFrameUrl}
            alt="Captured screen preview"
            className="w-full h-full object-contain"
          />
        )}
        {!hasVisualPreview && (
          <div className="p-6 text-center space-y-2 max-w-md">
            {screenVisionMode === 'chart' ? (
              <CandlestickChart className="w-10 h-10 mx-auto text-[#77DDF7]/60" />
            ) : (
              <Monitor className="w-10 h-10 mx-auto text-[#77DDF7]/60" />
            )}
            <p className="text-sm font-medium text-[#EAF0FA]">
              {screenShareStatus === 'ACTIVE'
                ? 'Waiting for first Android screen frame...'
                : screenVisionMode === 'chart'
                  ? 'No Trading Chart Screen Shared'
                  : 'No Screen Currently Shared'}
            </p>
            <p className="text-xs text-[#8E9BB2]">
              Start Screen Share, open Camera Vision, or paste/upload a screenshot (Ctrl+V). FAIZA isolates the chart region and never saves images unless you opt in.
            </p>
          </div>
        )}
        {screenShareStatus === 'PAUSED' && hasVisualPreview && (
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
            placeholder={
              screenVisionMode === 'chart'
                ? 'Optional chart context (e.g. "Check 1m EUR/USD pullback to EMA 21")...'
                : 'Ask FAIZA what to inspect on your screen...'
            }
            className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <button
            type="button"
            disabled={screenShareStatus !== 'ACTIVE' || isAnalyzingScreen}
            onClick={handleAnalyzeActive}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/50 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap"
          >
            {isAnalyzingScreen ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#77DDF7]" />
            ) : screenVisionMode === 'chart' ? (
              <CandlestickChart className="w-4 h-4 text-[#77DDF7]" />
            ) : (
              <Camera className="w-4 h-4 text-[#77DDF7]" />
            )}
            <span>
              {isAnalyzingScreen
                ? 'Analyzing...'
                : screenVisionMode === 'chart'
                  ? 'Analyze Chart Now'
                  : 'Analyze Screen Now'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <div
      onPaste={handlePaste}
      className="flex-1 min-h-0 faiza-mobile-scroll p-3.5 sm:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))] bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Mode Switcher */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {screenVisionMode === 'chart' ? (
                <CandlestickChart className="w-5 h-5 text-[#77DDF7]" />
              ) : (
                <Monitor className="w-5 h-5 text-[#77DDF7]" />
              )}
              <h1 className="font-display text-xl sm:text-2xl font-semibold">
                {screenVisionMode === 'chart'
                  ? 'FAIZA Trading Vision & Intelligence'
                  : 'FAIZA Screen Vision & OCR Inspector'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
              {screenVisionMode === 'chart'
                ? 'Multi-Confirmation Price Action (EMA 7/21, S/R, Candle Confirmation, Momentum), Hybrid Numerical OHLCV Fusion, History Verification & Walk-Forward Validation.'
                : 'Share your screen natively (Desktop getDisplayMedia or Android MediaProjection), stream live Camera Vision, or inspect a screenshot in memory without storing raw frames.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#070911] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setScreenVisionMode('screen')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    screenVisionMode === 'screen'
                      ? 'bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45'
                      : 'text-slate-600 dark:text-[#8E9BB2]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>General Screen &amp; OCR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreenVisionMode('chart')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    screenVisionMode === 'chart'
                      ? 'bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45'
                      : 'text-slate-600 dark:text-[#8E9BB2]'
                  }`}
                >
                  <CandlestickChart className="w-3.5 h-3.5" />
                  <span>Trading Vision &amp; Intelligence</span>
                </button>
              </div>

              {screenVisionMode === 'chart' && (
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#070911] p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setTradingTab('live')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      tradingTab === 'live'
                        ? 'bg-[#17112A] text-[#B78CFF] border border-[#B78CFF]/45'
                        : 'text-slate-600 dark:text-[#8E9BB2]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Chart Vision</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradingTab('history')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      tradingTab === 'history'
                        ? 'bg-[#17112A] text-[#B78CFF] border border-[#B78CFF]/45'
                        : 'text-slate-600 dark:text-[#8E9BB2]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History &amp; Outcomes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradingTab('validation')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      tradingTab === 'validation'
                        ? 'bg-[#17112A] text-[#B78CFF] border border-[#B78CFF]/45'
                        : 'text-slate-600 dark:text-[#8E9BB2]'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Validation Lab</span>
                  </button>
                </div>
              )}
            </div>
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

        {/* Mode Content */}
        {screenVisionMode === 'chart' ? (
          tradingTab === 'history' ? (
            <TradingHistoryTab />
          ) : tradingTab === 'validation' ? (
            <TradingValidationTab />
          ) : (
            <div className="space-y-5">
              {capturePanel}
              <TradingVisionDashboard />
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">{capturePanel}</div>

            {/* General Screen & OCR Inspector */}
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
                    Share your screen, open Camera Vision, or upload a screenshot and click Analyze Screen Now.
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
        )}
      </div>
    </div>
  );
};
