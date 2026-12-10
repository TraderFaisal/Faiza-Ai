import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  isSpeechRecognitionSupported,
  startVoiceCapture,
  type RecognitionSession,
} from '../../services/voice/speechRecognition.ts';
import { looksLikeDeviceControlCommand } from '../../services/automation/TaskPlanner.ts';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type { FloatingOrbVisualState } from '../../services/automation/types.ts';
import {
  computePetCoords,
  getPetSizeForViewport,
  getPlatformFloatingCapability,
  getSafeViewportBounds,
  loadPetMinimizedPref,
  loadSavedPetPosition,
  PET_INACTIVITY_SLEEP_MS,
  resolvePetAnimationState,
  savePetMinimizedPref,
  savePetPosition,
  snapCoordsToEdge,
  toNativeOrbState,
  type PetEdgePosition,
  type PetScreenCoords,
} from './FaizaFloatingController.ts';
import { FaizaPetAnimations } from './FaizaPetAnimations.tsx';
import { FaizaQuickPanel } from './FaizaQuickPanel.tsx';

export const FaizaFloatingPet: React.FC = () => {
  const {
    jarvisState,
    audioLevel,
    setAudioLevel,
    isSpeaking,
    isStreaming,
    streamingText,
    liveUserTranscript,
    chatError,
    setChatError,
    continuousVoiceActive,
    toggleContinuousVoice,
    stopContinuousVoice,
    sendMessage,
    stopSpeaking,
    stopGeneration,
    setActivePage,
    setHudChatOpen,
    callModeOpen,
    setCallModeOpen,
    preferences,
    agentSession,
    runDeviceCommand,
  } = useFaiza();

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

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
  const [dictationInterim, setDictationInterim] = useState('');
  const [nativeOrbState, setNativeOrbState] = useState<FloatingOrbVisualState>('IDLE');
  const [nativeOverlayActive, setNativeOverlayActive] = useState(false);

  const [isSleeping, setIsSleeping] = useState(false);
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
  const lastTapRef = useRef(0);
  const lastActivityRef = useRef(Date.now());
  const prevBusyRef = useRef(false);
  const lastNativeSyncRef = useRef<FloatingOrbVisualState | null>(null);

  const wakePet = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIsSleeping(false);
  }, []);

  // Track reduced-motion accessibility preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const reducedMotion = prefersReducedMotion || preferences.animationIntensity === 'Low';

  // Keep pet responsive & snapped inside viewport bounds on window resize / rotation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h });
      const nextSize = getPetSizeForViewport(w);
      setCoords(computePetCoords(edgePos, w, h, nextSize));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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
    const busy = isStreaming || isSpeaking || jarvisState === 'THINKING' || jarvisState === 'EXECUTING';
    if (busy || continuousVoiceActive || singleDictationActive || expanded) {
      wakePet();
    }
    if (prevBusyRef.current && !busy && !chatError && jarvisState !== 'ERROR') {
      const until = Date.now() + 2200;
      setSuccessUntil(until);
      const timer = window.setTimeout(() => setSuccessUntil(0), 2250);
      prevBusyRef.current = busy;
      return () => window.clearTimeout(timer);
    }
    prevBusyRef.current = busy;
    return undefined;
  }, [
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

  // Inactivity timer -> SLEEPING after 45s idle
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (
        !expanded &&
        !quickMenuOpen &&
        !isDragging &&
        !continuousVoiceActive &&
        !singleDictationActive &&
        !isSpeaking &&
        !isStreaming &&
        Date.now() - lastActivityRef.current >= PET_INACTIVITY_SLEEP_MS
      ) {
        setIsSleeping(true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [
    expanded,
    quickMenuOpen,
    isDragging,
    continuousVoiceActive,
    singleDictationActive,
    isSpeaking,
    isStreaming,
  ]);

  // Cleanup active voice dictation on unmount
  useEffect(() => {
    return () => {
      dictationRef.current?.abort();
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
    };
  }, []);

  const petState = resolvePetAnimationState({
    jarvisState,
    isSpeaking,
    isStreaming,
    continuousVoiceActive,
    singleDictationActive,
    chatError,
    agentSession,
    nativeOrbState,
    successUntil,
    errorUntil,
    isSleeping,
  });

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

  const handleStopSpeaking = useCallback(() => {
    wakePet();
    stopSpeaking();
    if (isStreaming) stopGeneration();
    void DeviceAutomationBridge.stopNativeSpeech();
  }, [isStreaming, stopGeneration, stopSpeaking, wakePet]);

  const handleSendText = useCallback(
    async (text: string) => {
      wakePet();
      setChatError(null);
      if (looksLikeDeviceControlCommand(text)) {
        await runDeviceCommand(text, { speakFeedback: true });
        return;
      }
      const res = await sendMessage({
        text,
        isVoiceOrCallMode: false,
        speakResponse: !preferences.quietMode && preferences.autoSpeak,
      });
      if (res?.text) {
        setSuccessUntil(Date.now() + 2200);
        window.setTimeout(() => setSuccessUntil(0), 2250);
      }
    },
    [
      preferences.autoSpeak,
      preferences.quietMode,
      runDeviceCommand,
      sendMessage,
      setChatError,
      wakePet,
    ]
  );

  const handleToggleVoiceInput = useCallback(async () => {
    wakePet();

    if (continuousVoiceActive) {
      stopContinuousVoice();
      return;
    }

    if (singleDictationActive) {
      dictationRef.current?.stop();
      dictationRef.current = null;
      setSingleDictationActive(false);
      setDictationInterim('');
      setAudioLevel(0);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setChatError('Voice input requires microphone access in a supported browser or the Android app.');
      return;
    }

    if (isSpeaking) stopSpeaking();
    setChatError(null);
    setDictationInterim('');
    setSingleDictationActive(true);

    const session = await startVoiceCapture({
      language: preferences.language || 'Auto',
      onInterim: (interim) => {
        setDictationInterim(interim);
      },
      onLevel: (lvl) => {
        setAudioLevel(lvl);
      },
      onFinal: (finalText) => {
        setSingleDictationActive(false);
        setDictationInterim('');
        setAudioLevel(0);
        dictationRef.current = null;
        const clean = finalText.trim();
        if (!clean) return;
        if (looksLikeDeviceControlCommand(clean)) {
          void runDeviceCommand(clean, { speakFeedback: true });
        } else {
          void sendMessage({
            text: clean,
            isVoiceOrCallMode: true,
            speakResponse: !preferences.quietMode,
          });
        }
      },
      onError: (msg) => {
        setSingleDictationActive(false);
        setDictationInterim('');
        setAudioLevel(0);
        dictationRef.current = null;
        setChatError(msg);
      },
      onEnd: () => {
        setSingleDictationActive(false);
        setAudioLevel(0);
        dictationRef.current = null;
      },
    });

    dictationRef.current = session;
  }, [
    continuousVoiceActive,
    isSpeaking,
    preferences.language,
    preferences.quietMode,
    runDeviceCommand,
    sendMessage,
    setAudioLevel,
    setChatError,
    singleDictationActive,
    stopContinuousVoice,
    stopSpeaking,
    wakePet,
  ]);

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
    wakePet();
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
      return;
    }

    if (start.longPressFired) {
      return;
    }

    // Distinguish Double Tap (voice toggle) vs Single Tap (open/toggle panel)
    const now = Date.now();
    if (now - lastTapRef.current < 240) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      setQuickMenuOpen(false);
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
      wakePet();
      setQuickMenuOpen(false);
      setExpanded((prev) => !prev);
    }
  };

  if (callModeOpen) {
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
      <FaizaQuickPanel
        expanded={expanded}
        quickMenuOpen={quickMenuOpen}
        side={coords.side}
        openUpward={openUpward}
        petState={petState}
        audioLevel={audioLevel}
        isListening={isListening}
        isSpeaking={isSpeaking}
        isStreaming={isStreaming}
        continuousVoiceActive={continuousVoiceActive}
        singleDictationActive={singleDictationActive}
        liveTranscript={combinedTranscript}
        streamingText={streamingText}
        chatError={chatError}
        language={preferences.language}
        platformInfo={platformInfo}
        nativeOverlayActive={nativeOverlayActive}
        reducedMotion={reducedMotion}
        onMinimize={() => setExpanded(false)}
        onCloseQuickMenu={() => setQuickMenuOpen(false)}
        onToggleVoiceInput={() => void handleToggleVoiceInput()}
        onToggleContinuousVoice={() => void toggleContinuousVoice()}
        onStopSpeaking={handleStopSpeaking}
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
        onToggleNativeOverlay={() => void handleToggleNativeOverlay()}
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
        onKeyDown={handleKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={`FAIZA AI Companion (${petState.toLowerCase()}). Tap to open, double-tap for voice, long-press for quick actions, drag to move.`}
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
        />
      </button>
    </div>
  );
};
