import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Globe,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { HologramStage } from '../../components/Avatar/HologramStage.tsx';
import { FaizaAutomationPanel } from '../../components/Automation/FaizaAutomationPanel.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import { parseVoiceConfirmation } from '../../services/automation/ConfirmationManager.ts';
import { detectBusinessVoiceCommand } from '../../services/business/businessCalculator.ts';
import {
  startContinuousVadCall,
  type ContinuousCallController,
} from '../../services/voice/speechRecognition.ts';
import {
  connectLiveVoiceSession,
  type LiveVoiceController,
} from '../../services/voice/liveVoiceSession.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import { loadGirlfriendUltraSettings } from '../../services/girlfriend/storage.ts';
import type { JarvisState } from '../../types/faiza.ts';

function getCallStateLabel(state: JarvisState): string {
  switch (state) {
    case 'USER_SPEAKING':
      return 'HEARING YOUR VOICE...';
    case 'LISTENING':
      return 'LISTENING TO YOU...';
    case 'TRANSCRIBING':
      return 'TRANSCRIBING SPEECH...';
    case 'ANALYZING':
      return 'ANALYZING CONTEXT...';
    case 'THINKING':
      return 'FAIZA IS THINKING...';
    case 'SEARCHING':
      return 'SEARCHING LIVE SOURCES...';
    case 'TOOL_EXECUTING':
    case 'EXECUTING':
      return 'EXECUTING ASSISTANT TOOL...';
    case 'SPEAKING':
      return 'FAIZA IS SPEAKING';
    case 'INTERRUPTED':
      return 'INTERRUPTED · LISTENING TO YOU';
    case 'WAITING_FOR_USER':
      return 'HANDS-FREE · LISTENING FOR VOICE';
    case 'QUIET_MODE':
      return 'QUIET MODE · SPEECH MUTED';
    case 'OFFLINE':
      return 'SYSTEM OFFLINE';
    case 'ERROR':
      return 'VOICE ATTENTION NEEDED';
    case 'READY':
    default:
      return 'CALL CONNECTED · SPEAK NATURALLY';
  }
}

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VoiceModeOverlay: React.FC = () => {
  const {
    callModeOpen,
    setCallModeOpen,
    jarvisState,
    setJarvisState,
    currentEmotion,
    activeTools,
    audioLevel,
    setAudioLevel,
    avatarGesture,
    avatarMode,
    setAvatarMode,
    restorePreviousAvatarMode,
    setActivePage,
    preferences,
    updatePreferences,
    activeConversationId,
    health,
    refreshHealth,
    sendMessage,
    speakText,
    stopSpeaking,
    stopGeneration,
    isSpeaking,
    isStreaming,
    streamingText,
    executeClientAction,
    applyLiveConversation,
    applyLiveVoiceTurn,
    refreshAssistantItems,
    emergencyStopAll,
    agentSession,
    stopDeviceAgent,
    confirmAgentAction,
    cancelAgentAction,
    selectAgentContact,
    retryAgentPermission,
    dismissAgentPanel,
    isIslamicModeActive,
    madhhabPreference,
    islamicIncludeTransliteration,
    isBusinessModeActive,
    activateBusinessMode,
    deactivateBusinessMode,
    isSavageModeActive,
    isUltronModeActive,
    ultronSettings,
    ultronSuccessActive,
    setUltronFullscreenOpen,
    openSettingsTab,
    chatError,
  } = useFaiza();

  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [callSeconds, setCallSeconds] = useState(0);
  const [userTranscript, setUserTranscript] = useState('');
  const [faizaCaption, setFaizaCaption] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveSpeaking, setLiveSpeaking] = useState(false);
  const [liveBrainNonce, setLiveBrainNonce] = useState(0);

  const controllerRef = useRef<ContinuousCallController | null>(null);
  const liveCtrlRef = useRef<LiveVoiceController | null>(null);
  const callOpenRef = useRef(callModeOpen);
  const prefsRef = useRef(preferences);
  const activeConvRef = useRef(activeConversationId);
  const busyRef = useRef(false);
  const speakingRef = useRef(false);
  const proactiveSentForPauseRef = useRef(false);
  const sendMessageRef = useRef(sendMessage);
  const speakTextRef = useRef(speakText);
  const stopSpeakingRef = useRef(stopSpeaking);
  const stopGenerationRef = useRef(stopGeneration);
  const isStreamingRef = useRef(isStreaming);
  const liveSpeakingRef = useRef(liveSpeaking);
  const agentSessionRef = useRef(agentSession);
  const isIslamicModeRef = useRef(isIslamicModeActive);
  const isBusinessModeRef = useRef(isBusinessModeActive);
  const isSavageModeRef = useRef(isSavageModeActive);
  const avatarModeRef = useRef(avatarMode);
  const madhhabRef = useRef(madhhabPreference);
  const islamicTranslitRef = useRef(islamicIncludeTransliteration);

  callOpenRef.current = callModeOpen;
  prefsRef.current = preferences;
  activeConvRef.current = activeConversationId;
  speakingRef.current = isSpeaking;
  liveSpeakingRef.current = liveSpeaking;
  sendMessageRef.current = sendMessage;
  speakTextRef.current = speakText;
  stopSpeakingRef.current = stopSpeaking;
  stopGenerationRef.current = stopGeneration;
  isStreamingRef.current = isStreaming;
  agentSessionRef.current = agentSession;
  isIslamicModeRef.current = isIslamicModeActive;
  isBusinessModeRef.current = isBusinessModeActive;
  isSavageModeRef.current = isSavageModeActive;
  avatarModeRef.current = avatarMode;
  madhhabRef.current = madhhabPreference;
  islamicTranslitRef.current = islamicIncludeTransliteration;

  const cleanupCall = useCallback(() => {
    liveCtrlRef.current?.destroy();
    liveCtrlRef.current = null;
    controllerRef.current?.destroy();
    controllerRef.current = null;
    busyRef.current = false;
    proactiveSentForPauseRef.current = false;
    setLiveSpeaking(false);
    stopSpeaking();
    stopGeneration();
    setAudioLevel(0);
    setPaused(false);
    setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'READY');
  }, [setAudioLevel, setJarvisState, stopGeneration, stopSpeaking]);

  // Keep VAD / Live controllers synchronized with assistant busy / speaking / mute state
  useEffect(() => {
    controllerRef.current?.setAssistantBusy(isStreaming || busyRef.current);
  }, [isStreaming]);

  useEffect(() => {
    controllerRef.current?.setAssistantSpeaking(isSpeaking || liveSpeaking);
  }, [isSpeaking, liveSpeaking]);

  useEffect(() => {
    controllerRef.current?.setMuted(muted);
    liveCtrlRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    liveCtrlRef.current?.setOutputMuted(preferences.quietMode);
  }, [preferences.quietMode]);

  // Live Call Timer
  useEffect(() => {
    if (!callModeOpen) {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callModeOpen]);

  const isDisconnected = health?.geminiApi === 'DISCONNECTED' || jarvisState === 'OFFLINE';

  // Initialize continuous VAD Call Engine when Call Mode opens
  useEffect(() => {
    if (!callModeOpen || isDisconnected) {
      if (!callModeOpen) cleanupCall();
      return;
    }

    let cancelled = false;
    setVoiceError(null);
    setUserTranscript('');
    setFaizaCaption('');
    setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');

    const handleUtterance = async (transcript: string) => {
      if (!callOpenRef.current || busyRef.current) return;
      busyRef.current = true;
      proactiveSentForPauseRef.current = false;
      controllerRef.current?.setAssistantBusy(true);

      setVoiceError(null);
      setUserTranscript(transcript);
      setFaizaCaption('');
      setJarvisState('THINKING');

      try {
        const result = await sendMessageRef.current({
          text: transcript,
          isVoiceOrCallMode: true,
          speakResponse: !prefsRef.current.quietMode,
        });

        if (!callOpenRef.current) return;

        if (result?.text) {
          setFaizaCaption(result.text);
        }
      } finally {
        busyRef.current = false;
        controllerRef.current?.setAssistantBusy(false);
        controllerRef.current?.setAssistantSpeaking(false);
        if (callOpenRef.current) {
          setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
        }
      }
    };

    const handleSilence = async (silentSec: number) => {
      if (!callOpenRef.current || busyRef.current || speakingRef.current) return;
      const p = prefsRef.current;
      if (p.quietMode || p.silenceBehavior === 'Silent') return;
      const timeout = Math.max(6, Number(p.silenceTimeoutSec) || 16);
      if (silentSec < timeout || proactiveSentForPauseRef.current) return;

      proactiveSentForPauseRef.current = true;
      busyRef.current = true;
      controllerRef.current?.setAssistantBusy(true);

      try {
        const res = await apiClient.requestProactiveCallPrompt(activeConvRef.current);
        if (callOpenRef.current && res.shouldSpeak && res.text.trim() && !prefsRef.current.quietMode) {
          setFaizaCaption(res.text);
          controllerRef.current?.setAssistantSpeaking(true);
          await speakTextRef.current(res.text);
          controllerRef.current?.setAssistantSpeaking(false);
        }
      } catch {
        // remain silent gracefully on background check-in failure
      } finally {
        busyRef.current = false;
        controllerRef.current?.setAssistantBusy(false);
        if (callOpenRef.current) {
          setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
        }
      }
    };

    const startVadFallback = () => {
      if (cancelled || !callOpenRef.current) return;
      void startContinuousVadCall({
        onLevel: setAudioLevel,
        onVoiceActivityStart: () => {
          proactiveSentForPauseRef.current = false;
          setVoiceError(null);
          setJarvisState('USER_SPEAKING');
        },
        onBargeIn: () => {
          stopSpeakingRef.current();
          if (isStreamingRef.current) stopGenerationRef.current();
          busyRef.current = false;
          proactiveSentForPauseRef.current = false;
          setPaused(false);
          setJarvisState('INTERRUPTED');
          setTimeout(() => {
            if (callOpenRef.current) setJarvisState('USER_SPEAKING');
          }, 180);
        },
        onTranscribingStart: () => {
          setJarvisState('TRANSCRIBING');
        },
        onTranscribingEnd: (didCapture) => {
          if (!didCapture && callOpenRef.current && !busyRef.current) {
            setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
          }
        },
        onUtteranceCaptured: (transcript) => {
          void handleUtterance(transcript);
        },
        onSilenceTick: (silentSec) => {
          void handleSilence(silentSec);
        },
        onError: (errMsg) => {
          setVoiceError(errMsg);
          if (/permission|unable to access microphone/i.test(errMsg)) {
            setJarvisState('ERROR');
          } else if (callOpenRef.current && !busyRef.current) {
            setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
          }
        },
      }).then((ctrl) => {
        if (cancelled) {
          ctrl.destroy();
        } else {
          controllerRef.current = ctrl;
          ctrl.setMuted(muted);
        }
      });
    };

    const gfSettings = loadGirlfriendUltraSettings();
    const isLiveSavage =
      !isBusinessModeRef.current &&
      !isIslamicModeRef.current &&
      prefsRef.current.savageModeEnabled !== false &&
      isSavageModeRef.current;
    const isLiveGirlfriend =
      !isBusinessModeRef.current &&
      !isIslamicModeRef.current &&
      !isLiveSavage &&
      avatarModeRef.current === 'girlfriend' &&
      gfSettings.enabled !== false;

    void connectLiveVoiceSession({
      conversationId: activeConvRef.current,
      quietMode: prefsRef.current.quietMode,
      businessMode: isBusinessModeRef.current,
      islamicMode: !isBusinessModeRef.current && isIslamicModeRef.current,
      savageMode: isLiveSavage,
      girlfriendMode: isLiveGirlfriend,
      gfNickname: isLiveGirlfriend ? gfSettings.nickname : undefined,
      gfPreset: isLiveGirlfriend ? gfSettings.personalityPreset : undefined,
      savageIntensity: prefsRef.current.savageIntensity ?? 4,
      savageStyle: prefsRef.current.savageStyle,
      savageVoicePersonality: prefsRef.current.savageVoicePersonality ?? 'Savage Queen',
      madhhabPreference: madhhabRef.current,
      includeTransliteration: islamicTranslitRef.current,
      onLevel: setAudioLevel,
      onInputTranscript: (text) => {
        setVoiceError(null);
        setUserTranscript(text);
        setJarvisState('USER_SPEAKING');
        if (/\b(faiza\s*,?\s*stop|stop\s+automation|emergency\s+stop|stop\s+sharing)\b/i.test(text)) {
          void emergencyStopAll('Voice Call stop command');
          return;
        }
        const businessCmd = detectBusinessVoiceCommand(text);
        if (businessCmd === 'activate' && !isBusinessModeRef.current) {
          activateBusinessMode({ switchAvatar: true });
          liveCtrlRef.current?.interruptOutput();
          setLiveBrainNonce((n) => n + 1);
          return;
        }
        if (businessCmd === 'deactivate' && isBusinessModeRef.current) {
          deactivateBusinessMode();
          liveCtrlRef.current?.interruptOutput();
          setLiveBrainNonce((n) => n + 1);
          return;
        }
        if (agentSessionRef.current?.state === 'WAITING_FOR_CONFIRMATION') {
          const verdict = parseVoiceConfirmation(text);
          if (verdict === 'confirm') {
            liveCtrlRef.current?.interruptOutput();
            confirmAgentAction();
          } else if (verdict === 'cancel') {
            liveCtrlRef.current?.interruptOutput();
            cancelAgentAction();
          }
        }
      },
      onOutputTranscript: (text) => {
        setFaizaCaption(text);
      },
      onSpeakingChange: (speaking) => {
        liveSpeakingRef.current = speaking;
        setLiveSpeaking(speaking);
        if (callOpenRef.current) {
          setJarvisState(
            speaking ? 'SPEAKING' : prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER'
          );
        }
      },
      onInterrupted: () => {
        liveSpeakingRef.current = false;
        setLiveSpeaking(false);
        setPaused(false);
        setJarvisState('INTERRUPTED');
        setTimeout(() => {
          if (callOpenRef.current) {
            setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
          }
        }, 160);
      },
      onTurnComplete: () => {
        if (callOpenRef.current && !liveSpeakingRef.current) {
          setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'WAITING_FOR_USER');
        }
      },
      onConversation: applyLiveConversation,
      onSavedTurn: (payload) => {
        applyLiveVoiceTurn(payload.conversationId, payload.userMessage, payload.assistantMessage);
      },
      onTool: () => {
        void refreshAssistantItems();
      },
      onAction: executeClientAction,
      onStatus: (state) => {
        if (state === 'TOOL_EXECUTING') setJarvisState('TOOL_EXECUTING');
      },
      onDisconnected: () => {
        liveCtrlRef.current = null;
        setLiveSpeaking(false);
        if (!cancelled && callOpenRef.current) {
          startVadFallback();
        }
      },
      onError: (errMsg) => {
        setVoiceError(errMsg);
        if (/permission|unable to access microphone/i.test(errMsg)) {
          setJarvisState('ERROR');
        }
      },
    }).then((res) => {
      if (cancelled) {
        if (res.mode === 'live') res.controller.destroy();
        return;
      }
      if (res.mode === 'live') {
        liveCtrlRef.current = res.controller;
        res.controller.setMuted(muted);
        return;
      }
      if (/permission|unable to access microphone/i.test(res.reason)) {
        setVoiceError(res.reason);
        setJarvisState('ERROR');
        return;
      }
      startVadFallback();
    });

    return () => {
      cancelled = true;
      liveCtrlRef.current?.destroy();
      liveCtrlRef.current = null;
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
    // Intentionally initialize voice call stream when Call Mode opens/reconnects or Business Brain toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callModeOpen, isDisconnected, liveBrainNonce]);

  const togglePauseSpeech = () => {
    if (faizaVoicePlayer.getPaused()) {
      faizaVoicePlayer.resume();
      setPaused(false);
    } else {
      faizaVoicePlayer.pause();
      setPaused(true);
    }
  };

  const handleClose = () => {
    cleanupCall();
    setCallModeOpen(false);
  };

  if (!callModeOpen) return null;

  const isWaveActive =
    jarvisState === 'LISTENING' ||
    jarvisState === 'USER_SPEAKING' ||
    jarvisState === 'INTERRUPTED' ||
    jarvisState === 'SPEAKING' ||
    jarvisState === 'THINKING' ||
    jarvisState === 'SEARCHING' ||
    jarvisState === 'TOOL_EXECUTING' ||
    jarvisState === 'EXECUTING';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAIZA Live Call Mode"
      className="fixed inset-0 z-50 bg-[#070911] text-[#EAF0FA] flex flex-col justify-between gap-2 p-3.5 sm:p-8 faiza-mobile-scroll"
    >
      {/* Atmospheric Radial Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(23, 17, 42, 0.88) 0%, rgba(12, 18, 32, 0.48) 46%, rgba(7, 9, 17, 1) 82%)',
        }}
      />

      {/* Top Call Telemetry Header */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleClose}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#8E9BB2] hover:text-[#EAF0FA] hover:bg-white/5 border border-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Return to HUD</span>
        </button>

        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <p className="font-display text-sm tracking-[0.22em] text-[#F4F6FF]">FAIZA CALL</p>
            <span className="font-mono text-xs text-[#67DFFF]">
              · {formatCallDuration(callSeconds)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-center flex-wrap gap-2">
            <select
              aria-label="Voice Persona"
              value={preferences.voiceId}
              onChange={(e) => void updatePreferences({ voiceId: e.target.value })}
              className="rounded-lg border border-white/15 bg-[#0A0D16] px-2 py-0.5 font-mono text-[11px] text-[#67DFFF] focus:outline-none"
            >
              {['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].map((v) => (
                <option key={v} value={v}>
                  Voice: {v}
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-[#A2A8BC]">
              {isBusinessModeActive
                ? 'BUSINESS BRAIN · '
                : isIslamicModeActive
                  ? 'ISLAMIC GUIDE · '
                  : isSavageModeActive
                    ? 'SAVAGE MODE · '
                    : isUltronModeActive
                      ? 'ULTRON MODE · '
                      : ''}
              {preferences.voiceSpeed}x · {preferences.routingMode.toUpperCase()}
              {currentEmotion && currentEmotion.emotion.toUpperCase() !== 'NEUTRAL'
                ? ` · ${currentEmotion.emotion.toUpperCase()}`
                : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            aria-label={showCaptions ? 'Hide captions' : 'Show captions'}
            title="Toggle Live Captions"
            className={`p-2 rounded-lg border text-xs transition-colors ${
              showCaptions
                ? 'border-[#77DDF7]/40 text-[#77DDF7] bg-[#77DDF7]/10'
                : 'border-white/10 text-[#8E9BB2] hover:text-[#EAF0FA]'
            }`}
          >
            <Captions className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const nextQuiet = !preferences.quietMode;
              if (nextQuiet) stopSpeaking();
              void updatePreferences({ quietMode: nextQuiet });
              setJarvisState(nextQuiet ? 'QUIET_MODE' : 'WAITING_FOR_USER');
            }}
            aria-label={preferences.quietMode ? 'Disable Quiet Mode' : 'Enable Quiet Mode'}
            title="Toggle Quiet Mode"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-mono transition-colors ${
              preferences.quietMode
                ? 'border-[#B78CFF]/50 text-[#B78CFF] bg-[#B78CFF]/15'
                : 'border-white/10 text-[#8E9BB2] hover:text-[#EAF0FA]'
            }`}
          >
            {preferences.quietMode ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{preferences.quietMode ? 'QUIET' : 'VOICE ON'}</span>
          </button>
        </div>
      </div>

      {/* Central Reactive Hologram 2.0 Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3 sm:gap-4 py-1 sm:py-2 min-w-0 min-h-0">
        <HologramStage
          mode={avatarMode}
          state={isDisconnected ? 'OFFLINE' : jarvisState}
          emotion={currentEmotion}
          audioLevel={audioLevel}
          isSpeaking={isSpeaking || liveSpeaking}
          isStreaming={isStreaming}
          hasError={Boolean(voiceError || chatError || isDisconnected)}
          successActive={ultronSuccessActive}
          ultronSettings={ultronSettings}
          gesture={avatarGesture}
          accentColor={preferences.accentColor}
          animationIntensity={preferences.animationIntensity}
          sizePx={252}
          heightCss="clamp(250px, 42dvh, 360px)"
          showModeSwitcher
          onChangeMode={setAvatarMode}
          onOpenIslamicGuide={() => {
            setCallModeOpen(false);
            setActivePage('islamic');
          }}
          onOpenBusinessDashboard={() => {
            setCallModeOpen(false);
            setActivePage('business');
          }}
          onOpenSavageStudio={() => {
            setCallModeOpen(false);
            setActivePage('savage');
          }}
          onOpenUltronSettings={() => {
            setCallModeOpen(false);
            openSettingsTab('APPEARANCE');
          }}
          onOpenUltronFullscreen={() => {
            setCallModeOpen(false);
            setUltronFullscreenOpen(true);
          }}
          onOpenUltronStudio={() => {
            setCallModeOpen(false);
            setActivePage('ultron');
          }}
          onReturnPreviousMode={restorePreviousAvatarMode}
          onClick={() => {
            if (jarvisState === 'SPEAKING') {
              stopSpeaking();
              setJarvisState('WAITING_FOR_USER');
            } else if (jarvisState === 'LISTENING') {
              controllerRef.current?.forceCommitUtterance();
            }
          }}
        />

        {/* Audio Waveform Strip */}
        <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: 28 }, (_, idx) => {
            const centerDist = Math.abs(idx - 13.5) / 14;
            const liveAudioReactive =
              jarvisState === 'LISTENING' ||
              jarvisState === 'USER_SPEAKING' ||
              jarvisState === 'INTERRUPTED' ||
              jarvisState === 'SPEAKING' ||
              jarvisState === 'WAITING_FOR_USER';
            const heightPct = liveAudioReactive
              ? Math.max(14, Math.min(100, (1 - centerDist * 0.52) * (16 + audioLevel * 90)))
              : isWaveActive
                ? 26 + Math.sin(idx * 0.8) * 10
                : 14;
            return (
              <span
                key={idx}
                className="w-1 rounded-full transition-all duration-75"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor:
                    jarvisState === 'LISTENING' || jarvisState === 'USER_SPEAKING' || jarvisState === 'INTERRUPTED'
                      ? '#77DDF7'
                      : jarvisState === 'SPEAKING'
                        ? '#F0A8D5'
                        : jarvisState === 'SEARCHING' || jarvisState === 'EXECUTING' || jarvisState === 'TOOL_EXECUTING'
                          ? '#34D399'
                          : '#B78CFF',
                  opacity: jarvisState === 'WAITING_FOR_USER' ? Math.max(0.45, Math.min(0.95, 0.45 + audioLevel)) : 0.92,
                }}
              />
            );
          })}
        </div>

        {/* Status, Active Tools & Captions */}
        <div className="w-full max-w-2xl px-4 py-3.5 sm:py-4 rounded-2xl border border-white/10 bg-[#0B101D]/80 backdrop-blur-md text-center space-y-2.5 min-h-[84px] max-h-[38dvh] sm:max-h-[34dvh] faiza-mobile-scroll">
          <p className="font-mono text-xs tracking-[0.2em] text-[#77DDF7]">
            {getCallStateLabel(jarvisState)}
          </p>

          {jarvisState === 'SEARCHING' && (
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#77DDF7]">
              <Globe className="w-3.5 h-3.5 animate-spin" />
              <span>Checking live web information...</span>
            </p>
          )}

          {activeTools.length > 0 && (jarvisState === 'EXECUTING' || jarvisState === 'THINKING') && (
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
              <Wrench className="w-3.5 h-3.5" />
              <span>{activeTools[activeTools.length - 1]?.name}</span>
            </p>
          )}

          {showCaptions && userTranscript && (
            <p dir="auto" className="text-sm text-[#A2A8BC] italic faiza-multilingual-text whitespace-pre-wrap">
              &ldquo;{userTranscript}&rdquo;
            </p>
          )}

          {showCaptions && (streamingText || faizaCaption) && (
            <p dir="auto" className="text-[15.5px] sm:text-lg text-[#F4F6FF] faiza-multilingual-text whitespace-pre-wrap">
              {streamingText || faizaCaption}
            </p>
          )}

          {voiceError && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5 inline-block text-left max-w-md space-y-1">
              <p>{voiceError}</p>
              {/permission|microphone/i.test(voiceError) && (
                <p className="text-[11px] text-[#A2A8BC]">
                  Allow microphone access in your browser or Android app settings, then tap Reconnect or close &amp; reopen Call Mode.
                </p>
              )}
            </div>
          )}

          {isDisconnected && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => void refreshHealth()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#111827] border border-white/15 hover:border-[#77DDF7]/60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reconnect Core</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Android Automation Panel inside Live Call */}
      {agentSession && agentSession.state !== 'IDLE' && (
        <div className="relative z-20 mb-3 w-full">
          <FaizaAutomationPanel
            session={agentSession}
            onStop={() => void stopDeviceAgent()}
            onDismiss={dismissAgentPanel}
            onConfirmSend={confirmAgentAction}
            onCancelConfirmation={cancelAgentAction}
            onSelectContact={selectAgentContact}
            onRetryPermission={retryAgentPermission}
          />
        </div>
      )}

      {/* Bottom Hands-Free Call Controls */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => {
            faizaVoicePlayer.unlockAudio();
            setMuted((m) => !m);
          }}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          title={muted ? 'Unmute Mic' : 'Mute Mic'}
          className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
            muted
              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
              : 'bg-[#111827] border-white/15 text-[#EAF0FA] hover:border-[#77DDF7]/50'
          }`}
        >
          {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        {(jarvisState === 'LISTENING' || jarvisState === 'USER_SPEAKING') && controllerRef.current && (
          <button
            type="button"
            onClick={() => {
              faizaVoicePlayer.unlockAudio();
              controllerRef.current?.forceCommitUtterance();
            }}
            className="px-5 h-12 rounded-full font-medium text-xs bg-[#77DDF7] text-[#070911] hover:bg-[#99e6fa] flex items-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>Send Now</span>
          </button>
        )}

        {(jarvisState === 'WAITING_FOR_USER' || jarvisState === 'READY' || jarvisState === 'ERROR') &&
          !preferences.quietMode && (
            <button
              type="button"
              onClick={() => {
                faizaVoicePlayer.unlockAudio();
                if (liveCtrlRef.current) {
                  liveCtrlRef.current.sendText('Say a brief friendly hello to confirm our live voice connection is crystal clear.');
                } else {
                  void speakText("I'm here and listening. How can I help you?");
                }
              }}
              className="px-4 h-12 rounded-full font-medium text-xs bg-[#111827] border border-white/15 text-[#EAF0FA] hover:border-[#B78CFF]/60 flex items-center gap-2 transition-colors"
            >
              <Volume2 className="w-4 h-4 text-[#F0A8D5]" />
              <span>Test FAIZA Voice</span>
            </button>
          )}

        {jarvisState === 'SPEAKING' && (
          <>
            {!liveSpeaking && (
              <button
                type="button"
                onClick={togglePauseSpeech}
                aria-label={paused ? 'Resume FAIZA speech' : 'Pause FAIZA speech'}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-[#111827] border border-white/15 text-[#EAF0FA] hover:border-[#B78CFF]/60"
              >
                {paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                liveCtrlRef.current?.interruptOutput();
                setLiveSpeaking(false);
                stopSpeaking();
                setPaused(false);
                setJarvisState('WAITING_FOR_USER');
              }}
              aria-label="Interrupt FAIZA speech"
              className="px-5 h-12 rounded-full flex items-center gap-2 bg-[#17112A] border border-[#F0A8D5]/45 text-[#F0A8D5] hover:border-[#F0A8D5] text-xs font-medium"
            >
              <VolumeX className="w-4 h-4" />
              <span>Interrupt</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleClose}
          aria-label="End Call"
          title="End Call"
          className="px-5 h-12 rounded-full flex items-center gap-2 bg-rose-500/20 border border-rose-500/45 text-rose-300 hover:bg-rose-500/30 transition-colors text-xs font-medium"
        >
          <PhoneOff className="w-4 h-4" />
          <span>End Call</span>
        </button>
      </div>
    </div>
  );
};
