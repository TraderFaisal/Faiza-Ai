import React, { useEffect, useState } from 'react';
import { Eye, Mic, OctagonAlert, Smartphone, Sparkles, X } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type { FloatingOrbVisualState } from '../../services/automation/types.ts';

export const FloatingFaizaOrb: React.FC = () => {
  const {
    jarvisState,
    continuousVoiceActive,
    toggleContinuousVoice,
    setActivePage,
    runDeviceCommand,
    emergencyStopAll,
    agentSession,
  } = useFaiza();

  const [expanded, setExpanded] = useState(false);
  const [orbState, setOrbState] = useState<FloatingOrbVisualState>('IDLE');

  useEffect(() => {
    const onWebOrbState = (ev: Event) => {
      const st = (ev as CustomEvent<{ state?: FloatingOrbVisualState }>).detail?.state;
      if (st) setOrbState(st);
    };
    window.addEventListener('faiza-web-orb-state', onWebOrbState);
    return () => window.removeEventListener('faiza-web-orb-state', onWebOrbState);
  }, []);

  const derivedState: FloatingOrbVisualState =
    orbState !== 'IDLE'
      ? orbState
      : continuousVoiceActive || jarvisState === 'LISTENING' || jarvisState === 'USER_SPEAKING'
        ? 'LISTENING'
        : jarvisState === 'THINKING' || jarvisState === 'ANALYZING'
          ? 'THINKING'
          : jarvisState === 'EXECUTING' || jarvisState === 'TOOL_EXECUTING'
            ? 'EXECUTING'
            : jarvisState === 'SPEAKING'
              ? 'SPEAKING'
              : agentSession?.state === 'FAILED'
                ? 'ERROR'
                : agentSession?.state === 'COMPLETED'
                  ? 'SUCCESS'
                  : 'IDLE';

  const ringClass =
    derivedState === 'LISTENING'
      ? 'from-cyan-400 to-sky-500 shadow-cyan-500/40 animate-pulse'
      : derivedState === 'THINKING'
        ? 'from-violet-400 to-purple-600 shadow-violet-500/40 animate-pulse'
        : derivedState === 'EXECUTING'
          ? 'from-amber-400 to-pink-500 shadow-amber-500/40 animate-pulse'
          : derivedState === 'SPEAKING'
            ? 'from-emerald-400 to-cyan-500 shadow-emerald-500/40 animate-pulse'
            : derivedState === 'SUCCESS'
              ? 'from-emerald-400 to-teal-500 shadow-emerald-500/35'
              : derivedState === 'ERROR'
                ? 'from-rose-500 to-red-600 shadow-rose-500/45'
                : 'from-[#67DFFF] to-[#9870FF] shadow-[#67DFFF]/30';

  return (
    <div className="fixed right-4 bottom-24 md:bottom-6 z-40 flex flex-col items-end gap-2">
      {expanded && (
        <div className="w-60 p-3 rounded-2xl border border-[#67DFFF]/35 bg-[#0A0F1E]/95 backdrop-blur-xl shadow-2xl space-y-2 text-xs text-[#EAF0FA]">
          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
            <span className="font-mono text-[11px] text-[#77DDF7]">
              FAIZA ORB · {derivedState}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Close orb menu"
              className="p-1 rounded hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                void toggleContinuousVoice();
                setExpanded(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-[#67DFFF]/20 text-[11px]"
            >
              <Mic className="w-3.5 h-3.5 text-[#67DFFF]" />
              <span>{continuousVoiceActive ? 'Stop Mic' : 'Voice Mic'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActivePage('vision');
                void runDeviceCommand('এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো', { speakFeedback: true });
                setExpanded(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-[#B78CFF]/20 text-[11px]"
            >
              <Eye className="w-3.5 h-3.5 text-[#C4A5FF]" />
              <span>Read Screen</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActivePage('mobile-control');
                setExpanded(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-emerald-500/20 text-[11px]"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Control Hub</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void emergencyStopAll('Floating Orb Emergency Stop');
                setExpanded(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px]"
            >
              <OctagonAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>Stop All</span>
            </button>
          </div>

          {DeviceAutomationBridge.isNativeAndroid() && (
            <button
              type="button"
              onClick={() => {
                void DeviceAutomationBridge.startFloatingOrb();
                setExpanded(false);
              }}
              className="w-full py-1.5 rounded-xl border border-[#67DFFF]/40 bg-[#67DFFF]/10 text-[#77DDF7] text-[11px] font-medium"
            >
              Launch System-Wide Overlay Orb
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label="Toggle FAIZA Floating Orb"
        className={`w-12 h-12 rounded-full bg-gradient-to-br ${ringClass} shadow-xl border border-white/40 flex items-center justify-center text-[#070911] transition-transform hover:scale-105 active:scale-95`}
      >
        <Sparkles className="w-5 h-5" />
      </button>
    </div>
  );
};
