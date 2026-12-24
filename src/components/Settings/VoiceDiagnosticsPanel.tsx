import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  faizaVoiceManager,
  type VoiceDiagnosticsSnapshot,
} from '../../services/voice/speechSynthesis.ts';

interface VoiceDiagnosticsPanelProps {
  configuredVoiceId?: string;
  speed?: number;
  volume?: number;
}

const STATUS_LABEL: Record<VoiceDiagnosticsSnapshot['status'], string> = {
  idle: 'Idle',
  loading: 'Loading custom voice',
  playing: 'Playing custom voice',
  paused: 'Paused',
  error: 'Error (silent)',
};

export const VoiceDiagnosticsPanel: React.FC<VoiceDiagnosticsPanelProps> = ({
  configuredVoiceId = 'Kore',
  speed = 0.96,
  volume = 1.0,
}) => {
  const [diag, setDiag] = useState<VoiceDiagnosticsSnapshot>(() =>
    faizaVoiceManager.getDiagnostics()
  );
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    return faizaVoiceManager.subscribeDiagnostics((snap) => {
      setDiag(snap);
    });
  }, []);

  const hasRetryableFailure = Boolean(faizaVoiceManager.getLastFailedRequest());

  const handleTestCustomVoice = () => {
    setTesting(true);
    faizaVoiceManager.unlockAudio();
    void faizaVoiceManager.speak({
      text: 'Hello, this is your exclusive custom FAIZA voice engine. Robotic fallback is disabled.',
      voiceId: configuredVoiceId || 'Kore',
      speed: Number(speed) || 0.96,
      volume: Number(volume) || 1.0,
      allowReplay: true,
      modeLabel: 'Voice Diagnostics',
      onEnd: () => setTesting(false),
      onError: () => setTesting(false),
    });
  };

  const handleRetry = () => {
    setTesting(true);
    faizaVoiceManager.unlockAudio();
    void faizaVoiceManager.retryLastFailed({
      onEnd: () => setTesting(false),
      onError: () => setTesting(false),
    });
  };

  const handleStop = () => {
    faizaVoiceManager.stop();
    setTesting(false);
  };

  return (
    <div
      data-testid="voice-diagnostics-panel"
      className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#77DDF7]" />
            Voice Engine Diagnostics
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
            Single authoritative playback pipeline. Browser and native robotic TTS are permanently
            disabled so only your configured custom voice can speak.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTestCustomVoice}
            disabled={testing || diag.status === 'loading'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#77DDF7]/15 text-[#0C7A96] dark:text-[#77DDF7] border border-[#77DDF7]/35 hover:bg-[#77DDF7]/25 disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            Test Custom Voice
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-[#EAF0FA] border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"
          >
            <Square className="w-3 h-3" />
            Stop
          </button>
        </div>
      </div>

      {/* Mandatory Exclusive Engine Guarantees */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-[#071612]">
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Exclusive Custom Voice</span>
          </div>
          <div className="mt-1 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {diag.exclusiveCustomVoiceEnabled ? 'ENABLED' : 'DISABLED'}
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-[#071612]">
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
            <span>Robotic Fallback</span>
          </div>
          <div className="mt-1 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {diag.roboticFallbackDisabled ? 'DISABLED' : 'ENABLED'}
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-[#77DDF7]/30 bg-[#77DDF7]/5 dark:bg-[#07131B]">
          <div className="flex items-center gap-1.5 text-[11px] text-[#0C7A96] dark:text-[#77DDF7] font-medium">
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Concurrent TTS Engines</span>
          </div>
          <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-[#EAF0FA]">
            {diag.concurrentTtsEngines}
          </div>
        </div>
      </div>

      {/* Live Engine Telemetry */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] divide-y divide-slate-200/80 dark:divide-white/5 text-[11px]">
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Active TTS provider</span>
          <span className="font-mono text-slate-900 dark:text-[#EAF0FA] text-right">
            {diag.activeProvider}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Custom voice ID</span>
          <span className="font-mono text-slate-900 dark:text-[#EAF0FA]">
            {diag.activeVoiceId || configuredVoiceId}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Last personality mode</span>
          <span className="font-mono text-slate-900 dark:text-[#EAF0FA]">{diag.lastMode}</span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Playback status</span>
          <span
            className={`font-mono font-medium ${
              diag.status === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : diag.status === 'playing'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-[#EAF0FA]'
            }`}
          >
            {STATUS_LABEL[diag.status]}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Active audio sessions</span>
          <span className="font-mono tabular-nums text-slate-900 dark:text-[#EAF0FA]">
            {diag.activeAudioSessions}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Audio playback session ID</span>
          <span className="font-mono text-slate-700 dark:text-[#B9C5DA] truncate max-w-[60%]">
            {diag.sessionId || 'none'}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Browser SpeechSynthesis disabled</span>
          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            {diag.browserTtsDisabled ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Native Android TTS disabled</span>
          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            {diag.nativeTtsDisabled ? 'YES' : 'NO'}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-[#8E9BB2]">Duplicate playback guard</span>
          <span className="font-mono text-slate-900 dark:text-[#EAF0FA] text-right">
            {diag.duplicateDetectionStatus}
          </span>
        </div>
      </div>

      {diag.lastError && (
        <div className="p-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 text-[11px] text-rose-700 dark:text-rose-200 min-w-0 flex-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="break-words">{diag.lastError}</span>
          </div>
          {hasRetryableFailure && (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-rose-600 text-white hover:bg-rose-500 shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              Retry Custom Voice
            </button>
          )}
        </div>
      )}
    </div>
  );
};
