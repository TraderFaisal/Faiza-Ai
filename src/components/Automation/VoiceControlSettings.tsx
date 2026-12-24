import React, { useCallback, useEffect, useState } from 'react';
import {
  Languages,
  Layers,
  Mic,
  MicOff,
  Radio,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import { faizaVoiceManager } from '../../services/voice/speechSynthesis.ts';
import type { NativeVoiceStatus } from '../../services/automation/types.ts';

const VOICE_LANGUAGES = [
  { code: 'bn-BD', label: 'Bangla (Bangladesh)' },
  { code: 'bn-IN', label: 'Bangla (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-IN', label: 'English / Banglish (IN)' },
];

export const VoiceControlSettings: React.FC = () => {
  const isNative = DeviceAutomationBridge.isNativeAndroid();
  const [voiceStatus, setVoiceStatus] = useState<NativeVoiceStatus>({
    state: 'IDLE',
    continuousMode: false,
    wakeWordRequired: true,
    languageTag: 'bn-BD',
    ttsReady: false,
    backgroundServiceRunning: false,
  });
  const [wakeWord, setWakeWord] = useState(true);
  const [languageTag, setLanguageTag] = useState('bn-BD');
  const [orbActive, setOrbActive] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    const [vs, perm] = await Promise.all([
      DeviceAutomationBridge.getVoiceStatus(),
      DeviceAutomationBridge.getPermissionStatus(),
    ]);
    setVoiceStatus(vs);
    setOrbActive(Boolean(perm.floatingOrbActive));
  }, []);

  useEffect(() => {
    void refreshStatus();

    const onVoiceState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ state?: string; continuous?: boolean }>).detail;
      if (!detail) return;
      setVoiceStatus((prev) => ({
        ...prev,
        state: detail.state || prev.state,
        continuousMode: detail.continuous ?? prev.continuousMode,
      }));
    };

    const onTranscript = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string }>).detail;
      if (detail?.text) setLastTranscript(detail.text);
    };

    const onError = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      if (detail?.message) setFeedback(detail.message);
    };

    window.addEventListener('faiza-voice-state', onVoiceState);
    window.addEventListener('faiza-voice-transcript', onTranscript);
    window.addEventListener('faiza-voice-error', onError);
    return () => {
      window.removeEventListener('faiza-voice-state', onVoiceState);
      window.removeEventListener('faiza-voice-transcript', onTranscript);
      window.removeEventListener('faiza-voice-error', onError);
    };
  }, [refreshStatus]);

  const handleToggleBackgroundVoice = async () => {
    setFeedback(null);
    if (voiceStatus.backgroundServiceRunning) {
      await DeviceAutomationBridge.stopBackgroundVoice();
      setFeedback('Background voice microphone service stopped.');
    } else {
      const res = await DeviceAutomationBridge.startBackgroundVoice({
        continuous: true,
        wakeWord,
        languageTag,
      });
      if (!res.started) {
        setFeedback(res.error || 'Could not start foreground microphone service.');
      } else {
        setFeedback(
          wakeWord
            ? 'Foreground microphone service active with "Hey Faiza" wake-word and visible Android notification.'
            : 'Continuous background listening active with visible Android notification.'
        );
      }
    }
    await refreshStatus();
  };

  const handlePushToTalk = async () => {
    setFeedback(null);
    const res = await DeviceAutomationBridge.startSingleVoiceListen(languageTag);
    if (!res.started && res.error) {
      setFeedback(res.error);
    }
    await refreshStatus();
  };

  const handleToggleOrb = async () => {
    setFeedback(null);
    if (orbActive) {
      await DeviceAutomationBridge.stopFloatingOrb();
      setOrbActive(false);
    } else {
      const res = await DeviceAutomationBridge.startFloatingOrb();
      if (!res.started) {
        if (res.needsOverlayPermission) {
          await DeviceAutomationBridge.requestPermission('overlay');
        }
        setFeedback(res.error || 'Grant "Display over other apps" to launch Floating FAIZA Orb.');
      } else {
        setOrbActive(true);
      }
    }
  };

  const handleTestVoice = async () => {
    faizaVoiceManager.unlockAudio();
    await faizaVoiceManager.speak({
      text: 'হ্যাঁ জান, বলো। আমি শুনছি।',
      allowReplay: true,
      modeLabel: 'Voice Control Test',
      onError: (err) => setFeedback(err),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#77DDF7]" />
            <span>Background Voice Intelligence &amp; Floating Orb</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
            User-controlled foreground microphone service with visible Android notification, wake-word detection (&quot;Hey Faiza&quot;), and Floating AI Orb.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
            voiceStatus.state === 'LISTENING'
              ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
              : voiceStatus.state === 'SPEAKING'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
          }`}
        >
          STATE: {voiceStatus.state}
        </span>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl border border-[#77DDF7]/40 bg-[#77DDF7]/10 text-xs text-slate-800 dark:text-[#77DDF7]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-2">
              {voiceStatus.backgroundServiceRunning ? (
                <Mic className="w-4 h-4 text-emerald-400 animate-pulse" />
              ) : (
                <MicOff className="w-4 h-4 text-slate-400" />
              )}
              <span>Foreground Background Listening</span>
            </span>
            <button
              type="button"
              onClick={() => void handleToggleBackgroundVoice()}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                voiceStatus.backgroundServiceRunning
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810]'
              }`}
            >
              {voiceStatus.backgroundServiceRunning ? 'Stop Service' : 'Start Listening'}
            </button>
          </div>

          <label className="flex items-center justify-between text-xs text-slate-600 dark:text-[#9AA8C7] pt-1">
            <span>Require Wake Word (&quot;Hey Faiza&quot; / &quot;হে ফাইজা&quot;)</span>
            <input
              type="checkbox"
              checked={wakeWord}
              onChange={(e) => setWakeWord(e.target.checked)}
              className="rounded border-white/20"
            />
          </label>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-[#9AA8C7]">
              <Languages className="w-3.5 h-3.5" />
              <span>Voice Language</span>
            </span>
            <select
              value={languageTag}
              onChange={(e) => setLanguageTag(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 text-xs"
            >
              {VOICE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handlePushToTalk()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]"
            >
              <Waves className="w-3.5 h-3.5 text-[#77DDF7]" />
              <span>Push-to-Talk Once</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTestVoice()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]"
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Test Voice</span>
            </button>
            <button
              type="button"
              onClick={() => void DeviceAutomationBridge.emergencyStop()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-400 text-xs hover:bg-rose-500/10"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop All</span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#B78CFF]" />
              <span>System Floating FAIZA Orb</span>
            </span>
            <button
              type="button"
              onClick={() => void handleToggleOrb()}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                orbActive
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'border border-[#B78CFF]/50 bg-[#B78CFF]/15 text-[#C4A5FF] hover:bg-[#B78CFF]/25'
              }`}
            >
              {orbActive ? 'Hide Floating Orb' : 'Show Floating Orb'}
            </button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-[#9AA8C7] leading-relaxed">
            {isNative
              ? 'Displays a draggable glowing FAIZA Orb above WhatsApp, Chrome, and any screen with one-tap Mic, Screen Read, and Emergency Stop controls.'
              : 'System-wide floating overlay renders above other apps inside the FAIZA Android APK; inside the browser, the in-app floating orb provides quick controls.'}
          </p>
          {lastTranscript && (
            <div className="p-2.5 rounded-lg border border-white/10 bg-black/25 text-[11px] font-mono text-[#77DDF7]">
              Last heard: &quot;{lastTranscript}&quot;
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
