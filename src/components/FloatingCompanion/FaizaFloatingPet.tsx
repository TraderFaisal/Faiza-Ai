import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  isSpeechRecognitionSupported,
  startVoiceCapture,
  type RecognitionSession,
} from '../../services/voice/speechRecognition.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import { looksLikeDeviceControlCommand } from '../../services/automation/TaskPlanner.ts';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type { FloatingOrbVisualState } from '../../services/automation/types.ts';
import type { EmotionSignal } from '../../types/faiza.ts';
import {
  computePetCoords,
  getPetSizeForViewport,
  getPlatformFloatingCapability,
  getSafeViewportBounds,
  loadPetMinimizedPref,
  loadSavedPetPosition,
  PET_INACTIVITY_SLEEP_MS,
  resolveAssistantLifecycleState,
  resolvePetAnimationState,
  savePetMinimizedPref,
  savePetPosition,
  snapCoordsToEdge,
  toNativeOrbState,
  type PetEdgePosition,
  type PetScreenCoords,
} from './FaizaFloatingController.ts';
import { FaizaPetAnimations } from './FaizaPetAnimations.tsx';
import { FaizaQuickMenu, FaizaQuickPanel, type FloatingVoiceLanguage } from './FaizaQuickPanel.tsx';

export const FaizaFloatingPet: React.FC = () => {
  const {
    jarvisState,
    audioLevel,
    setAudioLevel,
    isSpeaking,
    isStreaming,
    streamingText,
    liveUserTranscript,
    messages,
    chatError,
    setChatError,
    continuousVoiceActive,
    toggleContinuousVoice,
    stopContinuousVoice,
    sendMessage,
    speakText,
    stopSpeaking,
    stopGeneration,
    updatePreferences,
    setActivePage,
    setHudChatOpen,
    callModeOpen,
    setCallModeOpen,
    preferences,
    agentSession,
    runDeviceCommand,
    isIslamicModeActive,
    isBusinessModeActive,
    avatarMode,
    deactivateBusinessMode,
    restorePreviousAvatarMode,
    featureFlags,
  } = useFaiza();

  const [gfFloatingEnabled, setGfFloatingEnabled] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem('faiza_gf_ultra_settings_v1');
      if (!raw) return true;
      const parsed = JSON.parse(raw) as { floatingCompanionEnabled?: boolean };
      return parsed.floatingCompanionEnabled !== false;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPref = (ev: Event) => {
      const next = (ev as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (typeof next === 'boolean') setGfFloatingEnabled(next);
    };
    window.addEventListener('faiza-gf-floating-pref', onPref);
    return () => window.removeEventListener('faiza-gf-floating-pref', onPref);
  }, []);

  const isGirlfriendFloatingMode =
    avatarMode === 'girlfriend' && !isIslamicModeActive && !isBusinessModeActive;

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h:
      typeof window !== 'undefined'
        ? Math.round(window.visualViewport?.height ?? window.innerHeight)
        : 800,
  }));
  const [keyboardOpen, setKeyboardOpen] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.dataset.keyboardOpen === 'true' : false
  );

  const [edgePos, setEdgePos] = useState<PetEdgePosition>(() => loadSavedPetPosition());
  const petSize = getPetSizeForViewport(viewport.w);

  const [coords, setCoords] = useState<PetScreenCoords>(() =>
    computePetCoords(loadSavedPetPosition(), viewport.w, viewport.h, petSize)
  );

  const [isDragging, setIsDragging] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [minimized, setMinimized] = useState(() => loadPetMinimizedPref());

  const [singleDictationActive, setSingleDictationActive] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [dictationInterim, setDictationInterim] = useState('');
  const [lastUserPrompt, setLastUserPrompt] = useState<string | null>(null);
  const [lastReply, setLastReply] = useState<{ text: string; emotion?: EmotionSignal | null } | null>(
    null
  );
  const [nativeOrbState, setNativeOrbState] = useState<FloatingOrbVisualState>('IDLE');
  const [nativeOverlayActive, setNativeOverlayActive] = useState(false);

  const [isSleeping, setIsSleeping] = useState(false);
  const [wakingUntil, setWakingUntil] = useState(0);
  const [curiousUntil, setCuriousUntil] = useState(0);
  const [successUntil, setSuccessUntil] = useState(0);
  const [errorUntil, setErrorUntil] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const platformInfo = useMemo(() => getPlatformFloatingCapability(), []);

  const dictationRef = useRef<RecognitionSession | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    petX: number;
    petY: number;
    moved: boolean;
    longPressFired: boolean;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);
  const wakeTimerRef = useRef<number | null>(null);
  const curiousTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef(0);
  const lastActivityRef = useRef(Date.now());
  const prevBusyRef = useRef(false);
  const lastNativeSyncRef = useRef<FloatingOrbVisualState | null>(null);

  const sleepTimeoutMs = Math.max(
    10_000,
    (preferences.sleepTimeoutSec ?? Math.round(PET_INACTIVITY_SLEEP_MS / 1000)) * 1000
  );

  const wakePet = useCallback(
    (source: 'touch' | 'voice' | 'system' = 'system') => {
      if (source === 'touch' && preferences.wakeTouchEnabled === false) return;
      if (source === 'voice' && preferences.wakeVoiceEnabled === false) return;
      lastActivityRef.current = Date.now();
      setIsSleeping((wasSleeping) => {
        if (wasSleeping) {
          const until = Date.now() + 1250;
          setWakingUntil(until);
          if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);
          wakeTimerRef.current = window.setTimeout(() => setWakingUntil(0), 1300);
        }
        return false;
      });
    },
    [preferences.wakeTouchEnabled, preferences.wakeVoiceEnabled]
  );

  const triggerCuriosity = useCallback(() => {
    if (isSleeping || preferences.batteryOptimizationMode === 'Saver') return;
    const until = Date.now() + 2400;
    setCuriousUntil(until);
    if (curiousTimerRef.current) window.clearTimeout(curiousTimerRef.current);
    curiousTimerRef.current = window.setTimeout(() => setCuriousUntil(0), 2450);
  }, [isSleeping, preferences.batteryOptimizationMode]);

  // Keep latest reply synced from active conversation history so Replay always works seamlessly
  useEffect(() => {
    const latestAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && m.content?.trim());
    if (latestAssistant) {
      setLastReply({
        text: latestAssistant.content,
        emotion: null,
      });
    }
    const latestUser = [...messages].reverse().find((m) => m.role === 'user' && m.content?.trim());
    if (latestUser) {
      setLastUserPrompt(latestUser.content);
    }
  }, [messages]);

  // Track reduced-motion accessibility preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const reducedMotion =
    prefersReducedMotion ||
    preferences.animationIntensity === 'Low' ||
    preferences.batteryOptimizationMode === 'Saver';

  // Keep pet responsive & snapped inside visualViewport bounds on resize, rotation, or soft keyboard open
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const onResize = () => {
      const w = Math.round(vv?.width ?? window.innerWidth);
      const h = Math.round(vv?.height ?? window.innerHeight);
      setViewport({ w, h });
      const nextSize = getPetSizeForViewport(w);
      setCoords(computePetCoords(edgePos, w, h, nextSize));
    };
    const onKeyboard = (ev: Event) => {
      const open = Boolean((ev as CustomEvent<{ open?: boolean }>).detail?.open);
      setKeyboardOpen(open);
      onResize();
    };
    window.addEventListener('resize', onResize);
    vv?.addEventListener('resize', onResize);
    window.addEventListener('faiza-viewport-keyboard', onKeyboard);
    return () => {
      window.removeEventListener('resize', onResize);
      vv?.removeEventListener('resize', onResize);
      window.removeEventListener('faiza-viewport-keyboard', onKeyboard);
    };
  }, [edgePos]);

  // Listen to native orb events from TaskExecutor / Android overlay
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onWebOrbState = (ev: Event) => {
      const st = (ev as CustomEvent<{ state?: FloatingOrbVisualState }>).detail?.state;
      if (st) {
        setNativeOrbState(st);
        if (st !== 'IDLE') wakePet();
      }
    };
    window.addEventListener('faiza-web-orb-state', onWebOrbState);
    return () => window.removeEventListener('faiza-web-orb-state', onWebOrbState);
  }, [wakePet]);

  // Check native overlay service status once on native Android
  useEffect(() => {
    if (!platformInfo.isNativeAndroid) return;
    let cancelled = false;
    void DeviceAutomationBridge.getPermissionStatus().then((perm) => {
      if (!cancelled) setNativeOverlayActive(Boolean(perm.floatingOrbActive));
    });
    return () => {
      cancelled = true;
    };
  }, [platformInfo.isNativeAndroid]);

  // Wake pet on real voice/AI/error activity & trigger real brief celebration/error pulses
  useEffect(() => {
    const busy =
      isTranscribing ||
      isStreaming ||
      isSpeaking ||
      jarvisState === 'THINKING' ||
      jarvisState === 'EXECUTING';
    if (busy || continuousVoiceActive || singleDictationActive || expanded) {
      wakePet();
    }
    if (prevBusyRef.current && !busy && !chatError && jarvisState !== 'ERROR') {
      const until = Date.now() + 2200;
      setSuccessUntil(until);
      if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
      successTimerRef.current = window.setTimeout(() => setSuccessUntil(0), 2250);
    }
    prevBusyRef.current = busy;
    return undefined;
  }, [
    isTranscribing,
    isStreaming,
    isSpeaking,
    jarvisState,
    continuousVoiceActive,
    singleDictationActive,
    expanded,
    chatError,
    wakePet,
  ]);

  useEffect(() => {
    if (chatError) {
      wakePet();
      setErrorUntil(Date.now() + 3600);
      const timer = window.setTimeout(() => setErrorUntil(0), 3650);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [chatError, wakePet]);

  // Inactivity timer -> SLEEPING after configurable sleepTimeoutSec
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (
        !expanded &&
        !quickMenuOpen &&
        !isDragging &&
        !continuousVoiceActive &&
        !singleDictationActive &&
        !isTranscribing &&
        !isSpeaking &&
        !isStreaming &&
        Date.now() - lastActivityRef.current >= sleepTimeoutMs
      ) {
        setIsSleeping(true);
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [
    expanded,
    quickMenuOpen,
    isDragging,
    continuousVoiceActive,
    singleDictationActive,
    isTranscribing,
    isSpeaking,
    isStreaming,
    sleepTimeoutMs,
  ]);

  // Cleanup active voice dictation and timers on unmount
  useEffect(() => {
    return () => {
      dictationRef.current?.abort();
      dictationRef.current = null;
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
      if (wakeTimerRef.current) window.clearTimeout(wakeTimerRef.current);
      if (curiousTimerRef.current) window.clearTimeout(curiousTimerRef.current);
    };
  }, []);

  const petState = resolvePetAnimationState({
    jarvisState,
    isSpeaking,
    isStreaming,
    isTranscribing,
    continuousVoiceActive,
    singleDictationActive,
    chatError,
    agentSession,
    nativeOrbState,
    successUntil,
    errorUntil,
    isSleeping,
    wakingUntil,
    curiousUntil,
    isFocused: preferences.focusMode,
    isBusinessMode: isBusinessModeActive,
    emotionSignal: lastReply?.emotion ?? null,
  });

  const assistantState = resolveAssistantLifecycleState(petState);

  // Sync visual state to Android system overlay when running natively
  useEffect(() => {
    if (!platformInfo.isNativeAndroid) return;
    const mapped = toNativeOrbState(petState);
    if (lastNativeSyncRef.current === mapped) return;
    lastNativeSyncRef.current = mapped;
    void DeviceAutomationBridge.setFloatingOrbState(mapped, '');
  }, [petState, platformInfo.isNativeAndroid]);

  const isListening =
    singleDictationActive ||
    continuousVoiceActive ||
    jarvisState === 'LISTENING' ||
    jarvisState === 'USER_SPEAKING';

  const isProcessing =
    isTranscribing ||
    isStreaming ||
    jarvisState === 'TRANSCRIBING' ||
    jarvisState === 'ANALYZING' ||
    jarvisState === 'THINKING' ||
    jarvisState === 'SEARCHING' ||
    jarvisState === 'EXECUTING' ||
    jarvisState === 'TOOL_EXECUTING';

  const handleStopSpeaking = useCallback(() => {
    wakePet();
    dictationRef.current?.abort();
    dictationRef.current = null;
    setSingleDictationActive(false);
    setIsTranscribing(false);
    stopSpeaking();
    if (isStreaming) stopGeneration();
  }, [isStreaming, stopGeneration, stopSpeaking, wakePet]);

  const handleChangeLanguage = useCallback(
    (lang: FloatingVoiceLanguage) => {
      wakePet();
      void updatePreferences({ language: lang }).catch(() => {
        setChatError('Could not save language preference.');
      });
    },
    [setChatError, updatePreferences, wakePet]
  );

  const handleUnmuteVoice = useCallback(() => {
    faizaVoicePlayer.unlockAudio();
    wakePet();
    void updatePreferences({ quietMode: false }).catch(() => {
      setChatError('Could not update voice mute setting.');
    });
  }, [setChatError, updatePreferences, wakePet]);

  const handleReplayReply = useCallback(() => {
    if (!lastReply?.text) return;
    // Synchronously unlock audio inside the user click before async TTS fetch
    faizaVoicePlayer.unlockAudio();
    wakePet();
    setChatError(null);
    setErrorUntil(0);
    stopSpeaking();
    if (preferences.quietMode) {
      void updatePreferences({ quietMode: false });
    }
    void speakText(lastReply.text, lastReply.emotion, true);
  }, [lastReply, preferences.quietMode, setChatError, speakText, stopSpeaking, updatePreferences, wakePet]);

  const dispatchUserTurn = useCallback(
    async (text: string, isVoice: boolean) => {
      const clean = text.trim();
      if (!clean) return;
      setLastUserPrompt(clean);
      setChatError(null);
      setErrorUntil(0);

      if (looksLikeDeviceControlCommand(clean)) {
        const res = await runDeviceCommand(clean, { speakFeedback: !preferences.quietMode });
        const summary = res.spokenSummary || res.statusText;
        if (summary) {
          setLastReply({ text: summary, emotion: null });
        }
        return;
      }

      const res = await sendMessage({
        text: clean,
        isVoiceOrCallMode: isVoice,
        speakResponse: isVoice ? !preferences.quietMode : !preferences.quietMode && preferences.autoSpeak,
      });

      if (res?.text) {
        setLastReply({ text: res.text, emotion: res.emotion ?? null });
        setSuccessUntil(Date.now() + 2200);
        if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
        successTimerRef.current = window.setTimeout(() => setSuccessUntil(0), 2250);
      }
    },
    [preferences.autoSpeak, preferences.quietMode, runDeviceCommand, sendMessage, setChatError]
  );

  const handleSendText = useCallback(
    async (text: string) => {
      // Unlock Web Audio synchronously before async streaming response arrives
      if (!preferences.quietMode) {
        faizaVoicePlayer.unlockAudio();
      }
      wakePet();
      await dispatchUserTurn(text, false);
    },
    [dispatchUserTurn, preferences.quietMode, wakePet]
  );

  const handleToggleVoiceInput = useCallback(async () => {
    // Synchronously unlock audio inside user tap so spoken reply plays after transcription + LLM
    faizaVoicePlayer.unlockAudio();
    wakePet();

    if (continuousVoiceActive) {
      stopContinuousVoice();
      return;
    }

    if (singleDictationActive) {
      // Stop recording and allow recorder.onstop -> Gemini transcribe to proceed smoothly
      dictationRef.current?.stop();
      setSingleDictationActive(false);
      setAudioLevel(0);
      return;
    }

    if (isTranscribing) {
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setChatError('Voice input requires microphone access in a supported browser or the Android app.');
      return;
    }

    // Prevent overlapping audio streams by cancelling active TTS before opening the mic
    if (isSpeaking) stopSpeaking();
    setChatError(null);
    setErrorUntil(0);
    setDictationInterim('');
    setSingleDictationActive(true);

    const session = await startVoiceCapture({
      language: preferences.language || 'Auto',
      onInterim: (interim) => {
        setDictationInterim(interim);
      },
      onTranscribingStart: () => {
        setSingleDictationActive(false);
        setIsTranscribing(true);
      },
      onTranscribingEnd: () => {
        setIsTranscribing(false);
      },
      onLevel: (lvl) => {
        setAudioLevel(lvl);
      },
      onFinal: (finalText) => {
        setSingleDictationActive(false);
        setIsTranscribing(false);
        setDictationInterim('');
        setAudioLevel(0);
        dictationRef.current = null;
        void dispatchUserTurn(finalText, true);
      },
      onError: (msg) => {
        setSingleDictationActive(false);
        setIsTranscribing(false);
        setDictationInterim('');
        setAudioLevel(0);
        dictationRef.current = null;
        setChatError(msg);
      },
      onEnd: () => {
        setSingleDictationActive(false);
        setIsTranscribing(false);
        setAudioLevel(0);
        dictationRef.current = null;
      },
    });

    dictationRef.current = session;
  }, [
    continuousVoiceActive,
    dispatchUserTurn,
    isSpeaking,
    isTranscribing,
    preferences.language,
    setAudioLevel,
    setChatError,
    singleDictationActive,
    stopContinuousVoice,
    stopSpeaking,
    wakePet,
  ]);

  const handleToggleContinuousVoice = useCallback(() => {
    faizaVoicePlayer.unlockAudio();
    wakePet();
    if (singleDictationActive) {
      dictationRef.current?.abort();
      dictationRef.current = null;
      setSingleDictationActive(false);
    }
    void toggleContinuousVoice();
  }, [singleDictationActive, toggleContinuousVoice, wakePet]);

  const handleToggleNativeOverlay = useCallback(async () => {
    wakePet();
    if (!platformInfo.isNativeAndroid) return;
    if (nativeOverlayActive) {
      await DeviceAutomationBridge.stopFloatingOrb();
      setNativeOverlayActive(false);
      return;
    }
    const res = await DeviceAutomationBridge.startFloatingOrb();
    if (!res.started && res.needsOverlayPermission) {
      await DeviceAutomationBridge.requestPermission('overlay');
      setChatError(
        res.error || 'Please grant "Display over other apps" permission, then tap again.'
      );
      return;
    }
    setNativeOverlayActive(Boolean(res.started));
  }, [nativeOverlayActive, platformInfo.isNativeAndroid, setChatError, wakePet]);

  // Unified pointer interaction: Drag (with smooth magnetic edge snap), Long Press, Single Tap, Double Tap
  const clearTimers = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    wakePet('touch');
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPressed(true);

    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      petX: coords.x,
      petY: coords.y,
      moved: false,
      longPressFired: false,
    };

    clearTimers();
    longPressTimerRef.current = window.setTimeout(() => {
      if (dragStartRef.current && !dragStartRef.current.moved) {
        dragStartRef.current.longPressFired = true;
        setExpanded(false);
        setQuickMenuOpen((prev) => !prev);
      }
    }, 480);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.pointerX;
    const dy = e.clientY - start.pointerY;

    if (!start.moved && Math.hypot(dx, dy) > 7) {
      start.moved = true;
      clearTimers();
      setIsDragging(true);
      setQuickMenuOpen(false);
    }

    if (start.moved) {
      const bounds = getSafeViewportBounds(viewport.w, viewport.h, petSize);
      const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, start.petX + dx));
      const nextY = Math.max(bounds.minY, Math.min(bounds.maxY, start.petY + dy));
      setCoords((prev) => ({
        ...prev,
        x: Math.round(nextX),
        y: Math.round(nextY),
      }));
    }
  };

  const handlePointerUp = () => {
    clearTimers();
    setIsPressed(false);
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;

    if (start.moved) {
      setIsDragging(false);
      const snapped = snapCoordsToEdge(coords.x, coords.y, viewport.w, viewport.h, petSize);
      setCoords(snapped);
      const nextEdge: PetEdgePosition = { side: snapped.side, yRatio: snapped.yRatio };
      setEdgePos(nextEdge);
      savePetPosition(nextEdge);
      void updatePreferences({
        floatingSide: snapped.side,
        floatingYRatio: Number(snapped.yRatio.toFixed(2)),
      }).catch(() => {});
      return;
    }

    if (start.longPressFired) {
      return;
    }

    // Unlock audio context synchronously on tap/double-tap gesture
    faizaVoicePlayer.unlockAudio();

    // Distinguish Double Tap (voice toggle) vs Single Tap (open/toggle panel)
    const now = Date.now();
    if (now - lastTapRef.current < 240) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      setQuickMenuOpen(false);
      setExpanded(true);
      void handleToggleVoiceInput();
      return;
    }

    lastTapRef.current = now;
    if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      setQuickMenuOpen(false);
      setExpanded((prev) => !prev);
    }, 220);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      faizaVoicePlayer.unlockAudio();
      wakePet();
      setQuickMenuOpen(false);
      setExpanded((prev) => !prev);
    }
  };

  if (
    !featureFlags.floatingCompanion ||
    !gfFloatingEnabled ||
    callModeOpen ||
    (keyboardOpen && !expanded && viewport.w < 768)
  ) {
    return null;
  }

  // Minimized unobtrusive edge restore handle so user is always in control
  if (minimized) {
    const restoreStyle: React.CSSProperties = {
      top: coords.y + Math.round(petSize / 2) - 22,
      [coords.side]: 0,
    };
    return (
      <button
        type="button"
        onClick={() => {
          faizaVoicePlayer.unlockAudio();
          setMinimized(false);
          savePetMinimizedPref(false);
          wakePet();
        }}
        style={restoreStyle}
        aria-label="Show FAIZA Floating Companion"
        className={`fixed z-40 h-11 px-2.5 bg-[#0C1122]/90 backdrop-blur-md border border-[#9870FF]/45 text-[11px] font-display font-medium text-[#C4A5FF] shadow-lg flex items-center gap-1.5 hover:text-white transition-colors ${
          coords.side === 'right' ? 'rounded-l-2xl border-r-0' : 'rounded-r-2xl border-l-0'
        }`}
      >
        <span>FAIZA</span>
      </button>
    );
  }

  const openUpward = coords.y > viewport.h * 0.45;
  const combinedTranscript = dictationInterim || liveUserTranscript;

  return (
    <>
      <div
        style={{
          transform: `translate3d(${coords.x}px, ${coords.y}px, 0)`,
          transition: isDragging
            ? 'none'
            : reducedMotion
              ? 'none'
              : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          width: petSize,
          height: petSize,
        }}
        className="fixed top-0 left-0 z-40 touch-none select-none"
      >
        <FaizaQuickMenu
          open={quickMenuOpen && !expanded}
          side={coords.side}
          openUpward={openUpward}
          statusLabel={
            isListening
              ? 'Listening'
              : isProcessing
                ? 'Thinking'
                : isSpeaking
                  ? 'Speaking'
                  : 'Ready'
          }
          isListening={isListening}
          isSpeaking={isSpeaking}
          isStreaming={isStreaming}
          isProcessing={isProcessing}
          reducedMotion={reducedMotion}
          onClose={() => setQuickMenuOpen(false)}
          onToggleVoiceInput={() => void handleToggleVoiceInput()}
          onOpenCallMode={() => {
            setExpanded(false);
            setCallModeOpen(true);
          }}
          onOpenFullChat={() => {
            setExpanded(false);
            setActivePage('hud');
            setHudChatOpen(true);
          }}
          onOpenScreenVision={() => {
            setExpanded(false);
            setActivePage('vision');
          }}
          onStopSpeaking={handleStopSpeaking}
          onDockHide={() => {
            setExpanded(false);
            setQuickMenuOpen(false);
            setMinimized(true);
            savePetMinimizedPref(true);
          }}
        />

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onMouseEnter={triggerCuriosity}
          onFocus={triggerCuriosity}
          onKeyDown={handleKeyDown}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={`FAIZA AI Companion (${assistantState.toLowerCase()}). Tap to open, double-tap for voice, long-press for quick actions, drag to move.`}
          aria-expanded={expanded}
          className="w-full h-full rounded-full bg-transparent border-0 p-0 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C084FC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070810]"
        >
          <FaizaPetAnimations
            state={petState}
            audioLevel={audioLevel}
            size={petSize}
            isDragging={isDragging}
            isPressed={isPressed}
            reducedMotion={reducedMotion}
            micActive={isListening}
            isIslamicMode={isIslamicModeActive}
            isBusinessMode={isBusinessModeActive}
            isGirlfriendMode={isGirlfriendFloatingMode}
          />
        </button>
      </div>

      {/* Rendered outside the transformed orb container so fixed positioning uses the real viewport */}
      <FaizaQuickPanel
        expanded={expanded}
        quickMenuOpen={false}
        side={coords.side}
        openUpward={openUpward}
        petState={petState}
        assistantState={assistantState}
        audioLevel={audioLevel}
        isListening={isListening}
        isProcessing={isProcessing}
        isSpeaking={isSpeaking}
        isStreaming={isStreaming}
        continuousVoiceActive={continuousVoiceActive}
        singleDictationActive={singleDictationActive}
        liveTranscript={combinedTranscript}
        streamingText={streamingText}
        messages={messages}
        lastUserText={lastUserPrompt}
        lastReplyText={lastReply?.text || null}
        chatError={chatError}
        language={preferences.language}
        quietMode={preferences.quietMode}
        platformInfo={platformInfo}
        nativeOverlayActive={nativeOverlayActive}
        reducedMotion={reducedMotion}
        onMinimize={() => setExpanded(false)}
        onCloseQuickMenu={() => setQuickMenuOpen(false)}
        onToggleVoiceInput={() => void handleToggleVoiceInput()}
        onToggleContinuousVoice={handleToggleContinuousVoice}
        onStopSpeaking={handleStopSpeaking}
        onReplayReply={handleReplayReply}
        onChangeLanguage={handleChangeLanguage}
        onUnmuteVoice={handleUnmuteVoice}
        onSendText={handleSendText}
        onOpenFullChat={() => {
          setExpanded(false);
          setActivePage('hud');
          setHudChatOpen(true);
        }}
        onOpenCallMode={() => {
          setExpanded(false);
          setCallModeOpen(true);
        }}
        onOpenScreenVision={() => {
          setExpanded(false);
          setActivePage('vision');
        }}
        onOpenSearch={(query) => {
          if (query?.trim()) {
            void handleSendText(`Search the web for: ${query.trim()}`);
          } else {
            setExpanded(false);
            setActivePage('browser');
          }
        }}
        isIslamicMode={isIslamicModeActive}
        isBusinessMode={isBusinessModeActive}
        onOpenIslamicGuide={() => {
          setExpanded(false);
          setActivePage('islamic');
        }}
        onOpenBusinessDashboard={() => {
          setExpanded(false);
          setActivePage('business');
        }}
        onExitBusinessMode={() => {
          deactivateBusinessMode();
        }}
        onReturnPreviousMode={() => {
          restorePreviousAvatarMode();
        }}
        onToggleNativeOverlay={() => void handleToggleNativeOverlay()}
        onDockHide={() => {
          setExpanded(false);
          setQuickMenuOpen(false);
          setMinimized(true);
          savePetMinimizedPref(true);
        }}
      />
    </>
  );
};
