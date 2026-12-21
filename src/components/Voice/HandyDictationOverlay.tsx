import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  CornerDownLeft,
  History,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings2,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { startVoiceCapture, type RecognitionSession } from '../../services/voice/speechRecognition.ts';
import {
  appendHandyHistory,
  DEFAULT_HANDY_SETTINGS,
  formatHotkeyLabel,
  HANDY_OPEN_EVENT,
  insertTextIntoElement,
  isEditableElement,
  isPasswordField,
  loadHandyHistory,
  loadHandySettings,
  matchesHotkey,
  matchesHotkeyReleaseKey,
  parseHotkeyEvent,
  playDictationCue,
  saveHandyHistory,
  saveHandySettings,
  type HandyDictationEntry,
  type HandyDictationLanguage,
  type HandyDictationMode,
  type HandyDictationSettings,
  type HandyOpenEventDetail,
} from '../../services/voice/handyDictation.ts';

type DictationPhase = 'idle' | 'listening' | 'transcribing' | 'done' | 'error';

const LANGUAGE_OPTIONS: HandyDictationLanguage[] = ['Auto', 'Bangla', 'Banglish', 'English'];
const WAVE_MULTIPLIERS = [0.42, 0.72, 1.0, 0.84, 0.56, 0.9, 0.48];

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const HandyDictationOverlay: React.FC = () => {
  const { callModeOpen, preferences, sendMessage, setActivePage, setHudChatOpen } = useFaiza();

  const [settings, setSettings] = useState<HandyDictationSettings>(() => loadHandySettings());
  const [history, setHistory] = useState<HandyDictationEntry[]>(() => loadHandyHistory());
  const [panelOpen, setPanelOpen] = useState(false);
  const [phase, setPhase] = useState<DictationPhase>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [interimText, setInterimText] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [recordingHotkey, setRecordingHotkey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [holdPadActive, setHoldPadActive] = useState(false);

  const sessionRef = useRef<RecognitionSession | null>(null);
  const startingRef = useRef(false);
  const holdKeyActiveRef = useRef(false);
  const startedAtRef = useRef(0);
  const phaseRef = useRef<DictationPhase>('idle');
  const settingsRef = useRef<HandyDictationSettings>(settings);
  const panelOpenRef = useRef(panelOpen);
  const recordingHotkeyRef = useRef(recordingHotkey);
  const callModeOpenRef = useRef(callModeOpen);
  const lastFocusedEditableRef = useRef<HTMLElement | null>(null);
  const doneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  phaseRef.current = phase;
  settingsRef.current = settings;
  panelOpenRef.current = panelOpen;
  recordingHotkeyRef.current = recordingHotkey;
  callModeOpenRef.current = callModeOpen;

  const updateSettings = useCallback((patch: Partial<HandyDictationSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveHandySettings(next);
      return next;
    });
  }, []);

  const clearTimers = useCallback(() => {
    if (doneTimerRef.current) {
      clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const scheduleIdleReset = useCallback((delayMs: number) => {
    if (doneTimerRef.current) clearTimeout(doneTimerRef.current);
    doneTimerRef.current = setTimeout(() => {
      if (phaseRef.current === 'done' || phaseRef.current === 'error') {
        setPhase('idle');
        setStatusMessage('');
        setErrorMessage('');
        setInterimText('');
      }
    }, delayMs);
  }, []);

  // Track last editable element inside FAIZA AI so auto-insert still targets it after clicking UI controls
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('[data-handy-studio="true"]')) return;
      if (isEditableElement(target)) {
        lastFocusedEditableRef.current = target;
      }
    };
    document.addEventListener('focusin', handleFocusIn, true);
    return () => document.removeEventListener('focusin', handleFocusIn, true);
  }, []);

  const copyToClipboard = useCallback(async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(trimmed);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const temp = document.createElement('textarea');
      temp.value = trimmed;
      temp.setAttribute('readonly', 'true');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      temp.style.pointerEvents = 'none';
      document.body.appendChild(temp);
      temp.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(temp);
      return ok;
    } catch {
      return false;
    }
  }, []);

  const markCopied = useCallback((id: string) => {
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1600);
  }, []);

  const maybeCue = useCallback(
    (kind: 'start' | 'stop' | 'done' | 'error') => {
      if (settingsRef.current.playCue && !preferences.quietMode) {
        playDictationCue(kind);
      }
    },
    [preferences.quietMode]
  );

  const sendTextToChat = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      setPanelOpen(false);
      setActivePage('hud');
      setHudChatOpen(true);
      await sendMessage({ text });
    },
    [sendMessage, setActivePage, setHudChatOpen]
  );

  const handleFinalTranscript = useCallback(
    async (rawText: string, modeUsed: HandyDictationMode) => {
      const text = rawText.trim();
      if (!text) return;
      const cfg = settingsRef.current;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      setLastTranscript(text);
      setInterimText('');

      let inserted = false;
      if (cfg.autoInsert && !cfg.autoSendToChat) {
        const activeEl =
          document.activeElement instanceof HTMLElement &&
          !document.activeElement.closest('[data-handy-studio="true"]') &&
          isEditableElement(document.activeElement)
            ? document.activeElement
            : lastFocusedEditableRef.current;
        inserted = insertTextIntoElement(activeEl, text);
      }

      let copied = false;
      if (cfg.autoCopy) {
        copied = await copyToClipboard(text);
      }

      const entry: HandyDictationEntry = {
        id: `handy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text,
        language: cfg.language,
        mode: modeUsed,
        durationSec,
        createdAt: new Date().toISOString(),
        inserted,
        copied,
      };

      setHistory((prev) => {
        const next = appendHandyHistory(prev, entry);
        saveHandyHistory(next);
        return next;
      });

      if (cfg.autoSendToChat) {
        setStatusMessage(copied ? 'Sent to FAIZA & copied' : 'Sent to FAIZA');
        setPhase('done');
        maybeCue('done');
        scheduleIdleReset(2200);
        await sendTextToChat(text);
        return;
      }

      if (inserted && copied) setStatusMessage('Inserted & copied');
      else if (inserted) setStatusMessage('Inserted at cursor');
      else if (copied) setStatusMessage('Copied to clipboard');
      else setStatusMessage('Transcript ready');

      setPhase('done');
      maybeCue('done');
      scheduleIdleReset(3200);
    },
    [copyToClipboard, maybeCue, scheduleIdleReset, sendTextToChat]
  );

  const stopDictation = useCallback(() => {
    holdKeyActiveRef.current = false;
    setHoldPadActive(false);
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (sessionRef.current) {
      maybeCue('stop');
      setStatusMessage('Finalizing audio...');
      sessionRef.current.stop();
    } else if (phaseRef.current === 'listening') {
      setPhase('idle');
    }
  }, [maybeCue]);

  const cancelDictation = useCallback(() => {
    holdKeyActiveRef.current = false;
    setHoldPadActive(false);
    startingRef.current = false;
    clearTimers();
    const active = sessionRef.current;
    sessionRef.current = null;
    active?.abort();
    setAudioLevel(0);
    setElapsedSec(0);
    setInterimText('');
    setStatusMessage('');
    setErrorMessage('');
    setPhase('idle');
  }, [clearTimers]);

  const startDictation = useCallback(
    async (modeOverride?: HandyDictationMode) => {
      if (callModeOpenRef.current) return;
      if (sessionRef.current || startingRef.current || phaseRef.current === 'transcribing') return;

      const cfg = settingsRef.current;
      const modeUsed = modeOverride ?? cfg.mode;
      startingRef.current = true;
      clearTimers();
      setErrorMessage('');
      setInterimText('');
      setStatusMessage(modeUsed === 'hold' ? 'Hold to speak...' : 'Listening...');
      setElapsedSec(0);
      setAudioLevel(0);
      setPhase('listening');
      startedAtRef.current = Date.now();
      maybeCue('start');

      timerIntervalRef.current = setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 250);

      let hadFinal = false;

      try {
        const session = await startVoiceCapture({
          language: cfg.language,
          disableAutoStop: true,
          maxDurationMs: 120_000,
          onInterim: (text) => setInterimText(text),
          onLevel: (level) => setAudioLevel(level),
          onTranscribingStart: () => {
            if (timerIntervalRef.current) {
              clearInterval(timerIntervalRef.current);
              timerIntervalRef.current = null;
            }
            setAudioLevel(0);
            setStatusMessage('Transcribing...');
            setPhase('transcribing');
          },
          onTranscribingEnd: () => {
            // Handled cleanly in onFinal / onError / onEnd
          },
          onFinal: (transcript) => {
            hadFinal = true;
            void handleFinalTranscript(transcript, modeUsed);
          },
          onError: (msg) => {
            setErrorMessage(msg);
            setStatusMessage(msg);
            setPhase('error');
            maybeCue('error');
            scheduleIdleReset(4200);
          },
          onEnd: () => {
            sessionRef.current = null;
            startingRef.current = false;
            setHoldPadActive(false);
            holdKeyActiveRef.current = false;
            if (timerIntervalRef.current) {
              clearInterval(timerIntervalRef.current);
              timerIntervalRef.current = null;
            }
            setAudioLevel(0);
            if (!hadFinal && phaseRef.current === 'listening') {
              setPhase('idle');
            }
          },
        });
        // If user released Hold key before getUserMedia resolved, stop immediately
        if (!startingRef.current) {
          session.abort();
          return;
        }
        sessionRef.current = session;
        if (modeUsed === 'hold' && !holdKeyActiveRef.current && !panelOpenRef.current) {
          // Released while mic was initializing
          stopDictation();
        }
      } catch (err) {
        startingRef.current = false;
        const msg = err instanceof Error ? err.message : 'Unable to start voice dictation.';
        setErrorMessage(msg);
        setStatusMessage(msg);
        setPhase('error');
        maybeCue('error');
        scheduleIdleReset(4200);
      }
    },
    [clearTimers, handleFinalTranscript, maybeCue, scheduleIdleReset, stopDictation]
  );

  // Listen to global custom event from Tools Center / Command Palette / other launchers
  useEffect(() => {
    const handleOpen = (e: Event) => {
      const custom = e as CustomEvent<HandyOpenEventDetail>;
      const openPanel = custom.detail?.openPanel ?? true;
      if (openPanel) setPanelOpen(true);
      if (custom.detail?.startImmediately) {
        void startDictation();
      }
    };
    window.addEventListener(HANDY_OPEN_EVENT, handleOpen as EventListener);
    return () => window.removeEventListener(HANDY_OPEN_EVENT, handleOpen as EventListener);
  }, [startDictation]);

  // Global keyboard shortcut listener (Toggle + Hold Push-to-Talk + Escape Cancel + Hotkey Recorder)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Hotkey recorder mode inside studio
      if (recordingHotkeyRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') {
          setRecordingHotkey(false);
          return;
        }
        const combo = parseHotkeyEvent(e);
        if (combo) {
          updateSettings({ hotkey: combo });
          setRecordingHotkey(false);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (phaseRef.current === 'listening') {
          e.preventDefault();
          cancelDictation();
          return;
        }
        if (panelOpenRef.current) {
          e.preventDefault();
          setPanelOpen(false);
        }
        return;
      }

      const cfg = settingsRef.current;
      if (!cfg.enabled || callModeOpenRef.current) return;
      if (isPasswordField(document.activeElement)) return;
      if (!matchesHotkey(e, cfg.hotkey)) return;

      e.preventDefault();
      if (e.repeat) return;

      if (cfg.mode === 'hold') {
        if (phaseRef.current === 'idle' || phaseRef.current === 'done' || phaseRef.current === 'error') {
          holdKeyActiveRef.current = true;
          void startDictation('hold');
        }
      } else {
        if (phaseRef.current === 'listening') {
          stopDictation();
        } else if (phaseRef.current !== 'transcribing') {
          void startDictation('toggle');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!holdKeyActiveRef.current) return;
      const cfg = settingsRef.current;
      if (cfg.mode !== 'hold') return;
      if (matchesHotkeyReleaseKey(e, cfg.hotkey)) {
        holdKeyActiveRef.current = false;
        if (phaseRef.current === 'listening') {
          stopDictation();
        }
      }
    };

    const onWindowBlur = () => {
      if (holdKeyActiveRef.current) {
        holdKeyActiveRef.current = false;
        if (phaseRef.current === 'listening') {
          stopDictation();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [cancelDictation, startDictation, stopDictation, updateSettings]);

  // Clean up mic/timers on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      sessionRef.current?.abort();
    };
  }, [clearTimers]);

  const handleHoldPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    if (phase === 'transcribing') return;
    if (phase === 'listening') return;
    holdKeyActiveRef.current = true;
    setHoldPadActive(true);
    void startDictation('hold');
  };

  const handleHoldPointerEnd = () => {
    if (!holdPadActive && !holdKeyActiveRef.current) return;
    holdKeyActiveRef.current = false;
    setHoldPadActive(false);
    if (phaseRef.current === 'listening') {
      stopDictation();
    }
  };

  const handleReinsert = (text: string) => {
    const ok = insertTextIntoElement(lastFocusedEditableRef.current, text);
    if (ok) {
      setStatusMessage('Inserted into last active field');
      setPhase('done');
      scheduleIdleReset(2200);
    } else {
      void copyToClipboard(text).then((copied) => {
        if (copied) {
          setStatusMessage('No active input — copied instead');
          setPhase('done');
          scheduleIdleReset(2500);
        }
      });
    }
  };

  const handleDeleteEntry = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveHandyHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHandyHistory([]);
  };

  const showFloatingPill = !panelOpen && phase !== 'idle';

  return (
    <>
      {/* Active Floating Dictation Pill Overlay */}
      {showFloatingPill && (
        <div
          data-handy-studio="true"
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-md pointer-events-auto"
        >
          <div className="rounded-2xl border border-[#67DFFF]/45 bg-[#070810]/95 backdrop-blur-xl shadow-2xl shadow-black/70 px-3.5 py-2.5 flex items-center gap-3">
            {/* Status Indicator / Waveform */}
            <div className="w-10 h-10 rounded-xl border border-white/10 bg-[#101421] flex items-center justify-center shrink-0">
              {phase === 'listening' ? (
                <div className="flex items-end gap-[2px] h-5" aria-hidden="true">
                  {WAVE_MULTIPLIERS.slice(0, 5).map((mult, idx) => {
                    const heightPct = Math.max(20, Math.min(100, Math.round((0.18 + audioLevel * 1.15) * mult * 100)));
                    return (
                      <span
                        key={idx}
                        style={{ height: `${heightPct}%` }}
                        className="w-[3px] rounded-full bg-[#67DFFF] transition-[height] duration-75"
                      />
                    );
                  })}
                </div>
              ) : phase === 'transcribing' ? (
                <Loader2 className="w-4 h-4 text-[#67DFFF] animate-spin" />
              ) : phase === 'done' ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <MicOff className="w-4 h-4 text-rose-400" />
              )}
            </div>

            {/* Status Text */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#67DFFF]">
                  {settings.mode === 'hold' ? 'HOLD' : 'TOGGLE'}
                </span>
                <span className="font-mono text-[10px] text-[#6F768C]">{settings.language}</span>
                {phase === 'listening' && (
                  <span className="font-mono text-[11px] text-[#F4F6FF] tabular-nums ml-auto">
                    {formatElapsed(elapsedSec)}
                  </span>
                )}
              </div>
              <p
                dir="auto"
                className={`faiza-multilingual-text text-xs truncate mt-0.5 ${
                  phase === 'error'
                    ? 'text-rose-300'
                    : phase === 'done'
                      ? 'text-emerald-300'
                      : 'text-[#F4F6FF]'
                }`}
              >
                {interimText || statusMessage || (phase === 'listening' ? 'Listening...' : '')}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {phase === 'listening' && (
                <>
                  <button
                    type="button"
                    onClick={stopDictation}
                    aria-label="Stop and transcribe"
                    title="Stop & transcribe"
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-[#67DFFF] text-[#070810] inline-flex items-center justify-center hover:brightness-110 transition"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelDictation}
                    aria-label="Cancel dictation"
                    title="Cancel (Esc)"
                    className="min-w-[38px] min-h-[38px] rounded-xl border border-white/15 bg-[#101421] text-[#A2A8BC] hover:text-white inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}
              {phase !== 'listening' && (
                <button
                  type="button"
                  onClick={() => setPanelOpen(true)}
                  aria-label="Open Quick Dictation Studio"
                  className="min-w-[38px] min-h-[38px] rounded-xl border border-white/15 bg-[#101421] text-[#A2A8BC] hover:text-[#67DFFF] inline-flex items-center justify-center"
                >
                  <Settings2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Dictation Studio Modal / Drawer */}
      {panelOpen && (
        <div
          data-handy-studio="true"
          role="dialog"
          aria-modal="true"
          aria-label="FAIZA Quick Dictation Studio"
          onClick={() => setPanelOpen(false)}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#0A0D16] text-[#F4F6FF] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl border border-[#67DFFF]/40 bg-[#101421] flex items-center justify-center shrink-0">
                  <Mic className="w-4 h-4 text-[#67DFFF]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold truncate">
                    Quick Dictation
                  </h2>
                  <p className="text-[11px] text-[#A2A8BC] truncate">
                    Shortcut: <span className="font-mono text-[#67DFFF]">{formatHotkeyLabel(settings.hotkey)}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close Quick Dictation"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-white/10 bg-[#101421] text-[#A2A8BC] hover:text-white inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto faiza-mobile-scroll p-4 sm:p-5 space-y-4">
              {/* Live Capture Pad */}
              <div className="rounded-2xl border border-white/10 bg-[#070810] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#67DFFF]">
                    {phase === 'listening'
                      ? 'LISTENING LIVE'
                      : phase === 'transcribing'
                        ? 'TRANSCRIBING'
                        : phase === 'done'
                          ? 'CAPTURED'
                          : phase === 'error'
                            ? 'MIC ERROR'
                            : 'READY TO DICTATE'}
                  </span>
                  <span className="font-mono text-xs text-[#A2A8BC] tabular-nums">
                    {phase === 'listening' ? formatElapsed(elapsedSec) : settings.language}
                  </span>
                </div>

                {/* Live Waveform */}
                <div className="h-10 rounded-xl bg-[#0D111E] border border-white/5 flex items-center justify-center gap-1.5 px-3">
                  {WAVE_MULTIPLIERS.map((mult, idx) => {
                    const activeBoost = phase === 'listening' ? 0.16 + audioLevel * 1.15 : 0.08;
                    const heightPct = Math.max(16, Math.min(96, Math.round(activeBoost * mult * 100)));
                    return (
                      <span
                        key={idx}
                        style={{ height: `${heightPct}%` }}
                        className={`w-1.5 rounded-full transition-[height] duration-75 ${
                          phase === 'listening'
                            ? 'bg-[#67DFFF]'
                            : phase === 'transcribing'
                              ? 'bg-[#9870FF] animate-pulse'
                              : phase === 'error'
                                ? 'bg-rose-400/60'
                                : 'bg-white/15'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Touch Controls (Mobile & Desktop) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={phase === 'transcribing'}
                    onClick={() => {
                      if (phase === 'listening') stopDictation();
                      else void startDictation('toggle');
                    }}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 border transition disabled:opacity-50 ${
                      phase === 'listening' && !holdPadActive
                        ? 'bg-[#67DFFF] text-[#070810] border-[#67DFFF]'
                        : 'bg-[#101421] text-[#F4F6FF] border-white/15 hover:border-[#67DFFF]/60'
                    }`}
                  >
                    {phase === 'listening' && !holdPadActive ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span>Tap to Stop</span>
                      </>
                    ) : phase === 'transcribing' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#67DFFF]" />
                        <span>Working...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-[#67DFFF]" />
                        <span>Tap to Toggle</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={phase === 'transcribing'}
                    onPointerDown={handleHoldPointerDown}
                    onPointerUp={handleHoldPointerEnd}
                    onPointerCancel={handleHoldPointerEnd}
                    onPointerLeave={handleHoldPointerEnd}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 border select-none touch-none transition disabled:opacity-50 ${
                      holdPadActive
                        ? 'bg-[#9870FF] text-white border-[#9870FF]'
                        : 'bg-[#101421] text-[#F4F6FF] border-white/15 hover:border-[#9870FF]/60'
                    }`}
                  >
                    <Mic className={`w-4 h-4 ${holdPadActive ? 'text-white' : 'text-[#C4A5FF]'}`} />
                    <span>{holdPadActive ? 'Release to Send' : 'Hold to Talk'}</span>
                  </button>
                </div>

                {phase === 'listening' && (
                  <button
                    type="button"
                    onClick={cancelDictation}
                    className="w-full min-h-[38px] rounded-xl border border-white/10 text-xs text-[#A2A8BC] hover:text-white hover:border-rose-400/50 transition"
                  >
                    Cancel Recording (Esc)
                  </button>
                )}

                {(errorMessage || statusMessage) && (
                  <p
                    className={`text-xs ${
                      phase === 'error'
                        ? 'text-rose-300'
                        : phase === 'done'
                          ? 'text-emerald-300'
                          : 'text-[#A2A8BC]'
                    }`}
                  >
                    {errorMessage || statusMessage}
                  </p>
                )}

                {/* Last Transcript Preview */}
                {lastTranscript && (
                  <div className="rounded-xl border border-white/10 bg-[#0D111E] p-3 space-y-2.5">
                    <p
                      dir="auto"
                      className="faiza-multilingual-text text-sm text-[#F4F6FF] leading-relaxed"
                    >
                      {lastTranscript}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(lastTranscript).then((ok) => {
                            if (ok) markCopied('latest');
                          })
                        }
                        className="min-h-[36px] px-3 rounded-lg border border-white/15 bg-[#101421] text-[11px] font-medium inline-flex items-center gap-1.5 hover:border-[#67DFFF]/60"
                      >
                        {copiedId === 'latest' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ClipboardCopy className="w-3.5 h-3.5 text-[#67DFFF]" />
                        )}
                        <span>{copiedId === 'latest' ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReinsert(lastTranscript)}
                        className="min-h-[36px] px-3 rounded-lg border border-white/15 bg-[#101421] text-[11px] font-medium inline-flex items-center gap-1.5 hover:border-[#67DFFF]/60"
                      >
                        <CornerDownLeft className="w-3.5 h-3.5 text-[#C4A5FF]" />
                        <span>Insert</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void sendTextToChat(lastTranscript)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#67DFFF] text-[#070810] text-[11px] font-semibold inline-flex items-center gap-1.5 ml-auto"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send to FAIZA</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Shortcut & Behavior Settings */}
              <div className="rounded-2xl border border-white/10 bg-[#070810] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F4F6FF]">
                    <Keyboard className="w-4 h-4 text-[#67DFFF]" />
                    <span>Global Shortcut</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRecordingHotkey((prev) => !prev)}
                      className={`min-h-[36px] px-3 rounded-lg border text-xs font-mono transition ${
                        recordingHotkey
                          ? 'border-[#67DFFF] bg-[#67DFFF]/15 text-[#67DFFF]'
                          : 'border-white/15 bg-[#101421] text-[#F4F6FF] hover:border-[#67DFFF]/50'
                      }`}
                    >
                      {recordingHotkey ? 'Press keys...' : formatHotkeyLabel(settings.hotkey)}
                    </button>
                    {settings.hotkey !== DEFAULT_HANDY_SETTINGS.hotkey && (
                      <button
                        type="button"
                        onClick={() => updateSettings({ hotkey: DEFAULT_HANDY_SETTINGS.hotkey })}
                        title="Reset shortcut to Alt + Space"
                        aria-label="Reset shortcut"
                        className="min-w-[36px] min-h-[36px] rounded-lg border border-white/10 bg-[#101421] text-[#A2A8BC] hover:text-white inline-flex items-center justify-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Mode Switch */}
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#A2A8BC]">Shortcut Recording Mode</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'toggle', label: 'Toggle (Tap Twice)' },
                        { id: 'hold', label: 'Hold (Push-to-Talk)' },
                      ] as Array<{ id: HandyDictationMode; label: string }>
                    ).map((item) => {
                      const active = settings.mode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateSettings({ mode: item.id })}
                          className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition ${
                            active
                              ? 'border-[#67DFFF]/70 bg-[#67DFFF]/15 text-[#F4F6FF]'
                              : 'border-white/10 bg-[#101421] text-[#A2A8BC] hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Language Selector */}
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#A2A8BC]">Speech Language</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LANGUAGE_OPTIONS.map((lang) => {
                      const active = settings.language === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => updateSettings({ language: lang })}
                          className={`min-h-[38px] px-2 rounded-xl text-[11px] font-medium border transition ${
                            active
                              ? 'border-[#9870FF]/70 bg-[#9870FF]/20 text-[#F4F6FF]'
                              : 'border-white/10 bg-[#101421] text-[#A2A8BC] hover:text-white'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Toggles */}
                <div className="divide-y divide-white/10 pt-1">
                  {[
                    {
                      key: 'enabled' as const,
                      label: 'Enable global shortcut',
                      hint: 'Listen for shortcut anywhere inside FAIZA AI',
                    },
                    {
                      key: 'autoInsert' as const,
                      label: 'Auto-insert at cursor',
                      hint: 'Paste transcript into active input or textarea',
                    },
                    {
                      key: 'autoCopy' as const,
                      label: 'Auto-copy to clipboard',
                      hint: 'Quickly paste into WhatsApp, notes, or other apps',
                    },
                    {
                      key: 'autoSendToChat' as const,
                      label: 'Auto-send to FAIZA chat',
                      hint: 'Skip draft insert and send directly to assistant',
                    },
                    {
                      key: 'playCue' as const,
                      label: 'Subtle audio cues',
                      hint: 'Soft chime when starting, stopping, or completing',
                    },
                  ].map((toggle) => {
                    const checked = settings[toggle.key];
                    return (
                      <label
                        key={toggle.key}
                        className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F4F6FF] flex items-center gap-1.5">
                            {toggle.key === 'playCue' &&
                              (checked ? (
                                <Volume2 className="w-3.5 h-3.5 text-[#67DFFF]" />
                              ) : (
                                <VolumeX className="w-3.5 h-3.5 text-[#6F768C]" />
                              ))}
                            <span>{toggle.label}</span>
                          </p>
                          <p className="text-[11px] text-[#6F768C]">{toggle.hint}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          onClick={() => updateSettings({ [toggle.key]: !checked })}
                          className={`relative w-11 h-6 rounded-full border shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#67DFFF] border-[#67DFFF]'
                              : 'bg-[#101421] border-white/15'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 rounded-full transition-transform ${
                              checked ? 'translate-x-5 bg-[#070810]' : 'translate-x-0.5 bg-[#A2A8BC]'
                            }`}
                          />
                        </button>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Recent Dictation History */}
              <div className="rounded-2xl border border-white/10 bg-[#070810] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F4F6FF]">
                    <History className="w-4 h-4 text-[#C4A5FF]" />
                    <span>Recent Dictations ({history.length})</span>
                  </div>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="text-[11px] text-[#A2A8BC] hover:text-rose-300 transition"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <p className="text-xs text-[#6F768C] py-2">
                    Your recent voice dictations will appear here for one-tap copy, insert, or send.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto faiza-mobile-scroll pr-1">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-[#0D111E] p-3 space-y-2"
                      >
                        <p
                          dir="auto"
                          className="faiza-multilingual-text text-xs text-[#F4F6FF] leading-relaxed"
                        >
                          {item.text}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6F768C]">
                          <span className="font-mono">
                            {item.language} · {item.mode === 'hold' ? 'Hold' : 'Toggle'} · {item.durationSec}s
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(item.text).then((ok) => {
                                  if (ok) markCopied(item.id);
                                })
                              }
                              aria-label="Copy transcript"
                              className="min-w-[30px] min-h-[30px] rounded-lg border border-white/10 bg-[#101421] inline-flex items-center justify-center text-[#A2A8BC] hover:text-[#67DFFF]"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <ClipboardCopy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReinsert(item.text)}
                              aria-label="Insert transcript"
                              className="min-w-[30px] min-h-[30px] rounded-lg border border-white/10 bg-[#101421] inline-flex items-center justify-center text-[#A2A8BC] hover:text-[#C4A5FF]"
                            >
                              <CornerDownLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void sendTextToChat(item.text)}
                              aria-label="Send transcript to FAIZA"
                              className="min-w-[30px] min-h-[30px] rounded-lg border border-white/10 bg-[#101421] inline-flex items-center justify-center text-[#A2A8BC] hover:text-[#67DFFF]"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(item.id)}
                              aria-label="Delete transcript"
                              className="min-w-[30px] min-h-[30px] rounded-lg border border-white/10 bg-[#101421] inline-flex items-center justify-center text-[#A2A8BC] hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-[#6F768C] leading-relaxed">
                Uses FAIZA&apos;s server transcription (<span className="font-mono">gemini-3.5-transcribe</span>) with Bangla, Banglish, and English support. For OS-wide offline desktop dictation outside the browser, run the native Handy app on your PC.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
