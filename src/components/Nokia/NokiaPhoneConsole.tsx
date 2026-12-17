import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  NOKIA_CANVAS_HEIGHT,
  NOKIA_CANVAS_WIDTH,
  NOKIA_LCD_COLORS,
} from '../../features/nokiaGames/lcdPalette.ts';
import { nokiaAudio } from '../../features/nokiaGames/nokiaAudio.ts';
import {
  appendNokiaGameHistory,
  clearNokiaGameProgress,
  loadNokiaGameProgress,
  loadNokiaHighScores,
  loadNokiaSoundEnabled,
  saveNokiaGameProgress,
  saveNokiaHighScore,
  saveNokiaSoundEnabled,
  type NokiaGameHistoryEntry,
  type NokiaHighScoreMap,
} from '../../features/nokiaGames/nokiaStorage.ts';
import {
  NOKIA_GAMES_CATALOG,
  type NokiaDifficulty,
  type NokiaEngineOptions,
  type NokiaGameEngine,
  type NokiaGameId,
  type NokiaInputAction,
  type NokiaScreenState,
} from '../../features/nokiaGames/types.ts';
import type { NokiaRuntimeControlAction } from '../../utils/nokiaGameCommands.ts';
import { createSnakeEngine } from '../../features/nokiaGames/games/snakeEngine.ts';
import { createSpaceImpactEngine } from '../../features/nokiaGames/games/spaceImpactEngine.ts';
import { createBounceEngine } from '../../features/nokiaGames/games/bounceEngine.ts';
import { createTetrisEngine } from '../../features/nokiaGames/games/tetrisEngine.ts';
import { createCarRacingEngine } from '../../features/nokiaGames/games/carRacingEngine.ts';
import { createPixelSoccerEngine } from '../../features/nokiaGames/games/pixelSoccerEngine.ts';
import { createPingPongEngine } from '../../features/nokiaGames/games/pingPongEngine.ts';
import { createBrickBreakerEngine } from '../../features/nokiaGames/games/brickBreakerEngine.ts';
import { createMemoryMatchEngine } from '../../features/nokiaGames/games/memoryMatchEngine.ts';
import { apiClient } from '../../services/apiClient.ts';
import { auth } from '../../lib/firebase.ts';
import {
  renderMultiplayerSnapshotOnLcd,
  type ClientMultiplayerSnapshot,
} from '../../features/nokiaGames/multiplayerCanvasRenderer.ts';
import type { ArcadeTelemetrySnapshot } from '../../types/faiza.ts';

export interface NokiaCompletedRunPayload {
  sessionToken: string | null;
  gameId: NokiaGameId;
  difficulty: NokiaDifficulty;
  score: number;
  won: boolean;
  durationSec: number;
  livesRemaining: number | null;
  levelsCleared: number;
}

export interface NokiaMultiplayerAdapter {
  status: 'WAITING' | 'COUNTDOWN' | 'PLAYING' | 'FINISHED';
  countdownSec?: number;
  yourSide: 'p1' | 'p2';
  opponentName: string;
  snapshot: ClientMultiplayerSnapshot | null;
  onInput: (
    action: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'ACTION' | 'SECONDARY',
    pressed: boolean
  ) => void;
}

interface NokiaPhoneConsoleProps {
  requestedGame?: NokiaGameId | null;
  launchNonce?: number;
  difficulty: NokiaDifficulty;
  controlCommand?: NokiaRuntimeControlAction | null;
  controlNonce?: number;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onHighScoresChange?: (scores: NokiaHighScoreMap) => void;
  onHistoryUpdate?: (history: NokiaGameHistoryEntry[]) => void;
  onTelemetryChange?: (telemetry: ArcadeTelemetrySnapshot) => void;
  onRunComplete?: (run: NokiaCompletedRunPayload) => void;
  multiplayerAdapter?: NokiaMultiplayerAdapter | null;
}

function instantiateEngine(gameId: NokiaGameId, options: NokiaEngineOptions): NokiaGameEngine {
  switch (gameId) {
    case 'snake':
      return createSnakeEngine(options);
    case 'space-impact':
      return createSpaceImpactEngine(options);
    case 'bounce':
      return createBounceEngine(options);
    case 'tetris':
      return createTetrisEngine(options);
    case 'car-racing':
      return createCarRacingEngine(options);
    case 'pixel-soccer':
      return createPixelSoccerEngine(options);
    case 'ping-pong':
      return createPingPongEngine(options);
    case 'brick-breaker':
      return createBrickBreakerEngine(options);
    case 'memory-match':
      return createMemoryMatchEngine(options);
  }
}

export const NokiaPhoneConsole: React.FC<NokiaPhoneConsoleProps> = ({
  requestedGame = null,
  launchNonce = 0,
  difficulty,
  controlCommand = null,
  controlNonce = 0,
  fullscreen = false,
  onToggleFullscreen,
  onHighScoresChange,
  onHistoryUpdate,
  onTelemetryChange,
  onRunComplete,
  multiplayerAdapter = null,
}) => {
  const [screenState, setScreenState] = useState<NokiaScreenState>(() =>
    multiplayerAdapter ? 'PLAYING' : requestedGame ? 'LOADING' : 'BOOT'
  );
  const [selectedMenuIndex, setSelectedMenuIndex] = useState<number>(() => {
    if (!requestedGame) return 0;
    const idx = NOKIA_GAMES_CATALOG.findIndex((g) => g.id === requestedGame);
    return idx >= 0 ? idx : 0;
  });
  const [activeGameId, setActiveGameId] = useState<NokiaGameId>(requestedGame ?? 'snake');
  const [pongTwoPlayer, setPongTwoPlayer] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const enabled = loadNokiaSoundEnabled();
    nokiaAudio.setMuted(!enabled);
    return enabled;
  });
  const [highScores, setHighScores] = useState<NokiaHighScoreMap>(() => loadNokiaHighScores());
  const [hudScore, setHudScore] = useState(0);
  const [hudLives, setHudLives] = useState<number | undefined>(undefined);
  const [hudLevel, setHudLevel] = useState<number | undefined>(undefined);
  const [hudStatusText, setHudStatusText] = useState<string | undefined>(undefined);
  const [gameOverReason, setGameOverReason] = useState<string>('GAME OVER');
  const [isVictoryOutcome, setIsVictoryOutcome] = useState(false);
  const [newRecordAchieved, setNewRecordAchieved] = useState(false);
  const [bootProgress, setBootProgress] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [activeKeyCode, setActiveKeyCode] = useState<string | null>(null);
  const activeKeyCodeRef = useRef<string | null>(null);
  activeKeyCodeRef.current = activeKeyCode;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NokiaGameEngine | null>(null);
  const screenStateRef = useRef<NokiaScreenState>(screenState);
  screenStateRef.current = screenState;
  const activeGameIdRef = useRef<NokiaGameId>(activeGameId);
  activeGameIdRef.current = activeGameId;
  const difficultyRef = useRef<NokiaDifficulty>(difficulty);
  difficultyRef.current = difficulty;
  const pongTwoPlayerRef = useRef<boolean>(pongTwoPlayer);
  pongTwoPlayerRef.current = pongTwoPlayer;
  const highScoresRef = useRef<NokiaHighScoreMap>(highScores);
  highScoresRef.current = highScores;
  const swipeOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastLaunchNonceRef = useRef<number>(launchNonce);
  const lastControlNonceRef = useRef<number>(controlNonce);
  const historyLoggedForRunRef = useRef<boolean>(false);
  const activeSessionTokenRef = useRef<string | null>(null);
  const runStartedAtMsRef = useRef<number>(Date.now());
  const multiplayerAdapterRef = useRef<NokiaMultiplayerAdapter | null>(multiplayerAdapter);
  multiplayerAdapterRef.current = multiplayerAdapter;
  const lastTelemetryEmitMsRef = useRef<number>(0);
  const lastMpScoreRef = useRef<number | null>(null);
  const lastMpBannerRef = useRef<string | null>(null);

  useEffect(() => {
    if (multiplayerAdapter) {
      setScreenState('PLAYING');
      setActiveGameId(multiplayerAdapter.snapshot?.gameId || requestedGame || 'ping-pong');
    }
  }, [multiplayerAdapter?.status, multiplayerAdapter?.snapshot?.gameId, requestedGame]);

  const activeMeta = useMemo(
    () => NOKIA_GAMES_CATALOG.find((g) => g.id === activeGameId) ?? NOKIA_GAMES_CATALOG[0],
    [activeGameId]
  );

  const triggerHaptic = useCallback((ms = 10) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported vibration errors
    }
  }, []);

  const persistProgressIfSupported = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !engine.getProgressState) return;
    const snap = engine.getSnapshot();
    if (!snap.gameOver) {
      saveNokiaGameProgress(engine.id, engine.getProgressState());
    }
  }, []);

  useEffect(() => {
    return () => {
      if (!multiplayerAdapterRef.current) {
        persistProgressIfSupported();
      }
    };
  }, [persistProgressIfSupported]);

  const syncSnapshotToHud = useCallback(
    (engine: NokiaGameEngine) => {
      const snap = engine.getSnapshot();
      setHudScore(snap.score);
      setHudLives(snap.lives);
      setHudLevel(snap.level);
      setHudStatusText(snap.statusText);

      if (snap.score > highScoresRef.current[engine.id]) {
        const updated = saveNokiaHighScore(engine.id, snap.score);
        setHighScores(updated);
        onHighScoresChange?.(updated);
        setNewRecordAchieved(true);
      }

      const nowMs = Date.now();
      if (snap.gameOver || nowMs - lastTelemetryEmitMsRef.current >= 350) {
        lastTelemetryEmitMsRef.current = nowMs;
        onTelemetryChange?.({
          gameId: engine.id,
          score: snap.score,
          lives: snap.lives,
          level: snap.level,
          screenState: snap.gameOver ? 'GAME_OVER' : screenStateRef.current,
        });
      }

      if (snap.gameOver && screenStateRef.current === 'PLAYING') {
        clearNokiaGameProgress(engine.id);
        const finalHigh = saveNokiaHighScore(engine.id, snap.score);
        setHighScores(finalHigh);
        onHighScoresChange?.(finalHigh);
        setGameOverReason(snap.gameOverReason || (snap.victory ? 'VICTORY!' : 'GAME OVER'));
        setIsVictoryOutcome(Boolean(snap.victory));
        setScreenState('GAME_OVER');

        if (!historyLoggedForRunRef.current) {
          historyLoggedForRunRef.current = true;
          const meta = NOKIA_GAMES_CATALOG.find((g) => g.id === engine.id);
          const updatedHistory = appendNokiaGameHistory({
            gameId: engine.id,
            title: meta?.title || engine.id,
            score: snap.score,
            difficulty: difficultyRef.current,
            outcome: snap.victory ? 'completed' : 'game-over',
          });
          onHistoryUpdate?.(updatedHistory);

          const durationSec = Math.max(
            2,
            Math.round((Date.now() - runStartedAtMsRef.current) / 1000)
          );
          const tokenToSubmit = activeSessionTokenRef.current;
          activeSessionTokenRef.current = null;
          onRunComplete?.({
            sessionToken: tokenToSubmit,
            gameId: engine.id,
            difficulty: difficultyRef.current,
            score: snap.score,
            won: Boolean(snap.victory),
            durationSec,
            livesRemaining: typeof snap.lives === 'number' ? snap.lives : null,
            levelsCleared:
              typeof snap.level === 'number' ? Math.max(0, snap.level - 1) : snap.victory ? 1 : 0,
          });
        }
      }
    },
    [onHighScoresChange, onHistoryUpdate, onRunComplete, onTelemetryChange]
  );

  const startGame = useCallback(
    (
      gameId: NokiaGameId,
      opts?: { playSound?: boolean; skipLoading?: boolean; restoreSaved?: boolean }
    ) => {
      nokiaAudio.unlock();
      if (opts?.playSound !== false) nokiaAudio.playMenuBlip();
      const idx = NOKIA_GAMES_CATALOG.findIndex((g) => g.id === gameId);
      if (idx >= 0) setSelectedMenuIndex(idx);

      const engine = instantiateEngine(gameId, {
        difficulty: difficultyRef.current,
        twoPlayer: gameId === 'ping-pong' ? pongTwoPlayerRef.current : false,
      });
      engine.reset();
      if (opts?.restoreSaved && engine.restoreProgressState) {
        const saved = loadNokiaGameProgress(gameId);
        if (saved) engine.restoreProgressState(saved);
      } else {
        clearNokiaGameProgress(gameId);
      }

      engineRef.current = engine;
      historyLoggedForRunRef.current = false;
      activeSessionTokenRef.current = null;
      runStartedAtMsRef.current = Date.now();
      if (auth.currentUser) {
        void apiClient
          .startArcadeSession({
            gameId,
            difficulty: difficultyRef.current,
            mode: 'solo',
          })
          .then((res) => {
            activeSessionTokenRef.current = res.sessionToken;
          })
          .catch(() => {
            activeSessionTokenRef.current = null;
          });
      }

      setActiveGameId(gameId);
      setHudScore(engine.getSnapshot().score);
      setNewRecordAchieved(false);
      setIsVictoryOutcome(false);
      setGameOverReason('GAME OVER');
      const snap = engine.getSnapshot();
      setHudLives(snap.lives);
      setHudLevel(snap.level);
      setHudStatusText(snap.statusText);
      onTelemetryChange?.({
        gameId,
        score: snap.score,
        lives: snap.lives,
        level: snap.level,
        screenState: opts?.skipLoading ? 'PLAYING' : 'LOADING',
      });

      if (opts?.skipLoading) {
        setScreenState('PLAYING');
      } else {
        setLoadingProgress(15);
        setScreenState('LOADING');
      }
    },
    [onTelemetryChange]
  );

  // Initialize requested game on first mount if passed directly (solo mode only)
  useEffect(() => {
    if (requestedGame && !multiplayerAdapterRef.current) {
      startGame(requestedGame, { playSound: false, skipLoading: false, restoreSaved: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Respond to external launch requests (voice commands or page game cards)
  useEffect(() => {
    if (launchNonce !== lastLaunchNonceRef.current) {
      lastLaunchNonceRef.current = launchNonce;
      if (requestedGame) {
        startGame(requestedGame, { playSound: true, skipLoading: false });
      } else {
        persistProgressIfSupported();
        nokiaAudio.unlock();
        setScreenState('MENU');
      }
    }
  }, [launchNonce, persistProgressIfSupported, requestedGame, startGame]);

  // Respond to FAIZA voice runtime commands (pause, resume, restart, exit)
  useEffect(() => {
    if (controlNonce === lastControlNonceRef.current || !controlCommand) return;
    lastControlNonceRef.current = controlNonce;

    if (controlCommand === 'pause') {
      if (screenStateRef.current === 'PLAYING') {
        persistProgressIfSupported();
        nokiaAudio.playMenuBlip();
        setScreenState('PAUSED');
      }
    } else if (controlCommand === 'resume') {
      if (screenStateRef.current === 'PAUSED') {
        nokiaAudio.playMenuBlip();
        setScreenState('PLAYING');
      } else if (screenStateRef.current === 'MENU' || screenStateRef.current === 'BOOT') {
        startGame(activeGameIdRef.current, { playSound: true, skipLoading: true, restoreSaved: true });
      }
    } else if (controlCommand === 'restart') {
      startGame(activeGameIdRef.current, { playSound: true, skipLoading: true });
    } else if (controlCommand === 'exit') {
      persistProgressIfSupported();
      nokiaAudio.playMenuBlip();
      setScreenState('MENU');
    }
  }, [controlCommand, controlNonce, persistProgressIfSupported, startGame]);

  // Classic Nokia startup animation
  useEffect(() => {
    if (screenState !== 'BOOT') return;
    setBootProgress(0);
    const interval = window.setInterval(() => {
      setBootProgress((prev) => Math.min(100, prev + 8));
    }, 150);
    const doneTimer = window.setTimeout(() => {
      setScreenState('MENU');
    }, 2050);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(doneTimer);
    };
  }, [screenState]);

  // Retro game cartridge loading splash (~320ms)
  useEffect(() => {
    if (screenState !== 'LOADING') return;
    setLoadingProgress(20);
    const step1 = window.setTimeout(() => setLoadingProgress(65), 110);
    const step2 = window.setTimeout(() => setLoadingProgress(100), 220);
    const done = window.setTimeout(() => setScreenState('PLAYING'), 340);
    return () => {
      window.clearTimeout(step1);
      window.clearTimeout(step2);
      window.clearTimeout(done);
    };
  }, [screenState]);

  // 60 FPS Canvas Game Loop (solo engine or authoritative WebSocket multiplayer mirror)
  useEffect(() => {
    if (screenState !== 'PLAYING' && screenState !== 'PAUSED' && screenState !== 'GAME_OVER') {
      return;
    }
    if (!multiplayerAdapterRef.current && (!engineRef.current || engineRef.current.id !== activeGameId)) {
      engineRef.current = instantiateEngine(activeGameId, {
        difficulty: difficultyRef.current,
        twoPlayer: activeGameId === 'ping-pong' ? pongTwoPlayerRef.current : false,
      });
    }

    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAcc = 0;

    const frame = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTs));
      lastTs = now;

      const canvas = canvasRef.current;
      const mp = multiplayerAdapterRef.current;
      if (mp && canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx && mp.snapshot) {
          renderMultiplayerSnapshotOnLcd(
            ctx,
            NOKIA_CANVAS_WIDTH,
            NOKIA_CANVAS_HEIGHT,
            mp.snapshot,
            mp.yourSide
          );
          const nextMpScore = mp.yourSide === 'p1' ? mp.snapshot.p1Score : mp.snapshot.p2Score;
          const nextMpBanner = mp.snapshot.bannerText || `VS ${mp.opponentName}`;
          if (lastMpScoreRef.current !== nextMpScore) {
            lastMpScoreRef.current = nextMpScore;
            setHudScore(nextMpScore);
          }
          if (lastMpBannerRef.current !== nextMpBanner) {
            lastMpBannerRef.current = nextMpBanner;
            setHudStatusText(nextMpBanner);
          }
        } else if (ctx) {
          ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
          ctx.fillRect(0, 0, NOKIA_CANVAS_WIDTH, NOKIA_CANVAS_HEIGHT);
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            mp.status === 'COUNTDOWN'
              ? `MATCH STARTING IN ${mp.countdownSec || 3}...`
              : `VS ${mp.opponentName}`,
            NOKIA_CANVAS_WIDTH / 2,
            NOKIA_CANVAS_HEIGHT / 2
          );
          ctx.textAlign = 'left';
        }
        rafId = window.requestAnimationFrame(frame);
        return;
      }

      const engine = engineRef.current;
      if (engine && canvas) {
        if (screenStateRef.current === 'PLAYING') {
          engine.update(dtMs);
          hudSyncAcc += dtMs;
          if (hudSyncAcc >= 90 || engine.getSnapshot().gameOver) {
            hudSyncAcc = 0;
            syncSnapshotToHud(engine);
          }
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.render(ctx, NOKIA_CANVAS_WIDTH, NOKIA_CANVAS_HEIGHT);
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeGameId, screenState, syncSnapshotToHud]);

  const toggleSound = useCallback(() => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    nokiaAudio.setMuted(!next);
    saveNokiaSoundEnabled(next);
    if (next) {
      nokiaAudio.unlock();
      nokiaAudio.playMenuBlip();
    }
  }, [soundEnabled]);

  const replayBootSplash = useCallback(() => {
    nokiaAudio.unlock();
    nokiaAudio.playStartupJingle();
    setScreenState('BOOT');
  }, []);

  const dispatchInput = useCallback(
    (action: NokiaInputAction, isPressed: boolean, keyVisualId?: string) => {
      nokiaAudio.unlock();

      if (isPressed) {
        if (keyVisualId) setActiveKeyCode(keyVisualId);
        triggerHaptic(8);
      } else if (keyVisualId) {
        setActiveKeyCode((prev) => (prev === keyVisualId ? null : prev));
      }

      if (action === 'SOUND_TOGGLE') {
        if (isPressed) toggleSound();
        return;
      }

      const currentScreen = screenStateRef.current;

      if (currentScreen === 'BOOT' || currentScreen === 'LOADING') {
        if (isPressed && currentScreen === 'BOOT') {
          nokiaAudio.playMenuBlip();
          setScreenState('MENU');
        }
        return;
      }

      if (currentScreen === 'MENU') {
        if (!isPressed) return;
        if (action === 'UP' || action === 'LEFT') {
          nokiaAudio.playMenuBlip();
          setSelectedMenuIndex(
            (prev) => (prev - 1 + NOKIA_GAMES_CATALOG.length) % NOKIA_GAMES_CATALOG.length
          );
        } else if (action === 'DOWN' || action === 'RIGHT') {
          nokiaAudio.playMenuBlip();
          setSelectedMenuIndex((prev) => (prev + 1) % NOKIA_GAMES_CATALOG.length);
        } else if (action === 'ACTION' || action === 'CONFIRM') {
          const picked = NOKIA_GAMES_CATALOG[selectedMenuIndex];
          if (picked) startGame(picked.id, { playSound: true });
        }
        return;
      }

      if (currentScreen === 'PAUSED') {
        if (!isPressed) return;
        if (action === 'PAUSE' || action === 'ACTION' || action === 'CONFIRM') {
          nokiaAudio.playMenuBlip();
          setScreenState('PLAYING');
        } else if (action === 'RESTART') {
          startGame(activeGameIdRef.current, { playSound: true, skipLoading: true });
        } else if (action === 'BACK') {
          persistProgressIfSupported();
          nokiaAudio.playMenuBlip();
          setScreenState('MENU');
        }
        return;
      }

      if (currentScreen === 'GAME_OVER') {
        if (!isPressed) return;
        if (action === 'ACTION' || action === 'CONFIRM' || action === 'RESTART') {
          startGame(activeGameIdRef.current, { playSound: true, skipLoading: true });
        } else if (action === 'BACK') {
          nokiaAudio.playMenuBlip();
          setScreenState('MENU');
        }
        return;
      }

      // Forward directly to live WebSocket multiplayer server when in multiplayer mode
      const mp = multiplayerAdapterRef.current;
      if (mp) {
        if (keyVisualId && isPressed) nokiaAudio.playKeyBeep(keyVisualId);
        if (
          action === 'UP' ||
          action === 'DOWN' ||
          action === 'LEFT' ||
          action === 'RIGHT' ||
          action === 'ACTION' ||
          action === 'SECONDARY'
        ) {
          mp.onInput(action, isPressed);
        }
        return;
      }

      // PLAYING state
      if (isPressed) {
        if (action === 'PAUSE') {
          persistProgressIfSupported();
          nokiaAudio.playMenuBlip();
          setScreenState('PAUSED');
          return;
        }
        if (action === 'RESTART') {
          startGame(activeGameIdRef.current, { playSound: true, skipLoading: true });
          return;
        }
        if (action === 'BACK') {
          persistProgressIfSupported();
          nokiaAudio.playMenuBlip();
          setScreenState('MENU');
          return;
        }
      }

      if (keyVisualId && isPressed) {
        nokiaAudio.playKeyBeep(keyVisualId);
      }
      engineRef.current?.handleAction(action, isPressed);
      if (engineRef.current && isPressed) {
        syncSnapshotToHud(engineRef.current);
      }
    },
    [persistProgressIfSupported, selectedMenuIndex, startGame, syncSnapshotToHud, toggleSound, triggerHaptic]
  );

  // Physical Keyboard Support (WASD, Arrows, 0-9, *, #, Space, Enter, P, R, Esc)
  useEffect(() => {
    const mapKeyToAction = (e: KeyboardEvent): { action: NokiaInputAction; code: string } | null => {
      const isTwoPlayerPong =
        activeGameIdRef.current === 'ping-pong' && pongTwoPlayerRef.current;

      if (isTwoPlayerPong) {
        if (e.key === 'ArrowUp') return { action: 'P2_UP', code: '▲' };
        if (e.key === 'ArrowDown') return { action: 'P2_DOWN', code: '▼' };
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
        case '2':
          return { action: 'UP', code: '2' };
        case 'ArrowDown':
        case 's':
        case 'S':
        case '8':
          return { action: 'DOWN', code: '8' };
        case 'ArrowLeft':
        case 'a':
        case 'A':
        case '4':
          return { action: 'LEFT', code: '4' };
        case 'ArrowRight':
        case 'd':
        case 'D':
        case '6':
          return { action: 'RIGHT', code: '6' };
        case ' ':
        case '5':
          return { action: 'ACTION', code: '5' };
        case 'Enter':
        case '#':
          return { action: 'CONFIRM', code: '#' };
        case '1':
        case 'Shift':
        case 'x':
        case 'X':
          return { action: 'SECONDARY', code: '1' };
        case '7':
        case 'p':
        case 'P':
          return { action: 'PAUSE', code: '7' };
        case '9':
        case 'r':
        case 'R':
          return { action: 'RESTART', code: '9' };
        case '0':
        case 'Backspace':
          return { action: 'BACK', code: '0' };
        case '*':
        case 'm':
        case 'M':
          return { action: 'SOUND_TOGGLE', code: '*' };
        case 'Escape':
          if (fullscreen && onToggleFullscreen) {
            onToggleFullscreen();
            return null;
          }
          return { action: 'BACK', code: '0' };
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const mapped = mapKeyToAction(e);
      if (!mapped) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (
        e.repeat &&
        mapped.action !== 'UP' &&
        mapped.action !== 'DOWN' &&
        mapped.action !== 'LEFT' &&
        mapped.action !== 'RIGHT' &&
        mapped.action !== 'P2_UP' &&
        mapped.action !== 'P2_DOWN'
      ) {
        return;
      }
      dispatchInput(mapped.action, true, mapped.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = mapKeyToAction(e);
      if (!mapped) return;
      dispatchInput(mapped.action, false, mapped.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dispatchInput, fullscreen, onToggleFullscreen]);

  // LCD Touch, Swipe & Direct Tap Coordinates
  const handleLcdPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    nokiaAudio.unlock();
    swipeOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
  };

  const handleLcdPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = swipeOriginRef.current;
    if (!origin || origin.moved) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const threshold = 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    origin.moved = true;
    const dir: NokiaInputAction =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';
    dispatchInput(dir, true);
    window.setTimeout(() => dispatchInput(dir, false), 110);
  };

  const handleLcdPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = swipeOriginRef.current;
    swipeOriginRef.current = null;
    if (origin && !origin.moved) {
      if (
        screenStateRef.current === 'PLAYING' &&
        stageRef.current &&
        engineRef.current?.handlePointerTap
      ) {
        const rect = stageRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
          engineRef.current.handlePointerTap(normX, normY);
          syncSnapshotToHud(engineRef.current);
          return;
        }
      }
      dispatchInput('ACTION', true);
      window.setTimeout(() => dispatchInput('ACTION', false), 90);
    }
  };

  const makeKeypadProps = (
    keyId: string,
    action: NokiaInputAction | 'NOOP',
    extraSoundFreq?: number
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (action === 'NOOP') {
        nokiaAudio.unlock();
        setActiveKeyCode(keyId);
        triggerHaptic(6);
        if (extraSoundFreq) nokiaAudio.playTone(extraSoundFreq, 0.045, { volume: 0.03 });
        return;
      }
      dispatchInput(action, true, keyId);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (action === 'NOOP') {
        setActiveKeyCode((prev) => (prev === keyId ? null : prev));
        return;
      }
      dispatchInput(action, false, keyId);
    },
    onPointerLeave: () => {
      if (activeKeyCodeRef.current === keyId) {
        if (action !== 'NOOP') dispatchInput(action, false, keyId);
        else setActiveKeyCode(null);
      }
    },
    onPointerCancel: () => {
      if (action !== 'NOOP') dispatchInput(action, false, keyId);
      else setActiveKeyCode(null);
    },
  });

  // Exact Requested Keypad Mapping:
  // 1 = Secondary action, 2 = Up, 4 = Left, 5 = Select/Action, 6 = Right,
  // 7 = Pause, 8 = Down, 9 = Restart, * = Sound toggle, 0 = Back to menu, # = Confirm
  const numericKeys: Array<{
    digit: string;
    sub: string;
    hint?: string;
    action: NokiaInputAction | 'NOOP';
    toneFreq?: number;
  }> = [
    { digit: '1', sub: '.,?!', hint: '2ND', action: 'SECONDARY' },
    { digit: '2', sub: 'ABC', hint: '▲', action: 'UP' },
    { digit: '3', sub: 'DEF', action: 'NOOP', toneFreq: 840 },
    { digit: '4', sub: 'GHI', hint: '◀', action: 'LEFT' },
    { digit: '5', sub: 'JKL', hint: 'ACT', action: 'ACTION' },
    { digit: '6', sub: 'MNO', hint: '▶', action: 'RIGHT' },
    { digit: '7', sub: 'PQRS', hint: '⏸', action: 'PAUSE' },
    { digit: '8', sub: 'TUV', hint: '▼', action: 'DOWN' },
    { digit: '9', sub: 'WXYZ', hint: '↻', action: 'RESTART' },
    { digit: '*', sub: '+', hint: '♪', action: 'SOUND_TOGGLE' },
    { digit: '0', sub: '␣', hint: 'MENU', action: 'BACK' },
    { digit: '#', sub: '⇧', hint: 'OK', action: 'CONFIRM' },
  ];

  const handleTogglePongMode = () => {
    const next = !pongTwoPlayer;
    setPongTwoPlayer(next);
    pongTwoPlayerRef.current = next;
    if (activeGameId === 'ping-pong') {
      startGame('ping-pong', { playSound: true, skipLoading: true });
    }
  };

  return (
    <div
      className={`flex flex-col ${
        fullscreen ? 'lg:flex-row items-center justify-center gap-6' : 'lg:flex-row items-center lg:items-start justify-center gap-6'
      } w-full`}
    >
      {/* Classic Nokia 3310 Handset Body */}
      <div
        className={`relative w-full ${
          fullscreen ? 'max-w-[388px]' : 'max-w-[356px] sm:max-w-[376px]'
        } select-none rounded-t-[44px] rounded-b-[56px] p-4 sm:p-5 border border-[#434F73]/70 shadow-[0_26px_65px_rgba(0,0,0,0.72),inset_0_2px_3px_rgba(255,255,255,0.22),inset_0_-8px_16px_rgba(0,0,0,0.65)]`}
        style={{
          background:
            'radial-gradient(circle at 28% 12%, #333E5F 0%, #20273F 44%, #14192A 100%)',
        }}
      >
        {/* Subtle Plastic Grip Contour */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-6 bottom-8 rounded-[36px] border border-white/[0.06]"
        />

        {/* Classic Nokia Earpiece Holes */}
        <div className="flex items-center justify-center gap-1.5 pt-1 pb-3">
          {[0, 1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className="w-1.5 h-1.5 rounded-full bg-[#090D18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)]"
            />
          ))}
        </div>

        {/* Metallic Silver Screen Bezel */}
        <div
          className="relative rounded-t-[24px] rounded-b-[30px] p-3 pt-2.5 border border-[#E5EAF2]/60 shadow-[inset_0_2px_4px_rgba(255,255,255,0.65),0_6px_14px_rgba(0,0,0,0.5)]"
          style={{
            background:
              'linear-gradient(175deg, #DCE2EC 0%, #B4BECE 48%, #8F99AB 100%)',
          }}
        >
          {/* Engraved Brand Plate */}
          <div className="flex items-center justify-center pb-2">
            <span className="px-2.5 py-0.5 rounded bg-[#182034] text-[#DFE6F3] font-display text-[11px] font-bold tracking-[0.28em] shadow-[inset_0_1px_2px_rgba(0,0,0,0.85)]">
              NOKIA
            </span>
          </div>

          {/* Monochrome Olive-Green Backlit LCD Screen */}
          <div
            onPointerDown={handleLcdPointerDown}
            onPointerMove={handleLcdPointerMove}
            onPointerUp={handleLcdPointerUp}
            onPointerCancel={() => {
              swipeOriginRef.current = null;
            }}
            className="relative rounded-lg overflow-hidden border-[3px] border-[#1D2816] shadow-[inset_0_2px_8px_rgba(15,56,15,0.45)] touch-none"
            style={{ backgroundColor: NOKIA_LCD_COLORS.screenBg }}
          >
            {/* LCD Top Status Strip */}
            <div
              className="flex items-center justify-between px-2 py-1 text-[10px] font-mono font-bold border-b tabular-nums"
              style={{
                backgroundColor: NOKIA_LCD_COLORS.screenLight,
                borderColor: 'rgba(15,56,15,0.28)',
                color: NOKIA_LCD_COLORS.pixelDark,
              }}
            >
              <span className="flex items-center gap-1 truncate">
                <span className="inline-flex items-end gap-[1px]" aria-hidden="true">
                  <span className="w-[2px] h-[4px] bg-[#0F380F]" />
                  <span className="w-[2px] h-[6px] bg-[#0F380F]" />
                  <span className="w-[2px] h-[8px] bg-[#0F380F]" />
                  <span className="w-[2px] h-[10px] bg-[#0F380F]" />
                </span>
                <span className="truncate uppercase">
                  {screenState === 'BOOT'
                    ? 'FAIZA-3310'
                    : screenState === 'MENU'
                      ? 'ARCADE MENU'
                      : activeMeta.title}
                </span>
              </span>

              <span className="flex items-center gap-2 shrink-0">
                {(screenState === 'PLAYING' ||
                  screenState === 'PAUSED' ||
                  screenState === 'GAME_OVER') && (
                  <>
                    <span>SC:{String(hudScore).padStart(4, '0')}</span>
                    {typeof hudLives === 'number' && <span>♥{hudLives}</span>}
                    {typeof hudLevel === 'number' && activeGameId !== 'tetris' && (
                      <span>L{hudLevel}</span>
                    )}
                  </>
                )}
                <span>{soundEnabled ? '♪' : '✕'}</span>
                <span className="inline-flex items-center border border-[#0F380F] px-[1px] py-[1px]">
                  <span className="w-2 h-1.5 bg-[#0F380F]" />
                </span>
              </span>
            </div>

            {/* 3:2 Pixel LCD Screen Stage */}
            <div ref={stageRef} className="relative w-full aspect-[3/2] overflow-hidden">
              {screenState === 'BOOT' && (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-4 text-center font-mono"
                  style={{ color: NOKIA_LCD_COLORS.pixelDark }}
                >
                  <div className="mb-2 flex items-center gap-1.5">
                    <div className="w-5 h-3 border-2 border-[#0F380F] rounded-sm rotate-[-8deg] bg-[#306230]/35" />
                    <span className="text-xs font-black tracking-tighter">⇌</span>
                    <div className="w-5 h-3 border-2 border-[#0F380F] rounded-sm rotate-[8deg] bg-[#0F380F]/25" />
                  </div>
                  <p className="text-xl font-black tracking-[0.26em] leading-none">NOKIA</p>
                  <p className="text-[10px] font-bold tracking-[0.18em] mt-1">
                    RETRO ARCADE
                  </p>
                  <div className="mt-3 w-36 h-2 border border-[#0F380F] p-[1px]">
                    <div
                      className="h-full bg-[#0F380F] transition-all duration-150"
                      style={{ width: `${bootProgress}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[9px] font-bold opacity-80">
                    Press any key to skip
                  </p>
                </div>
              )}

              {screenState === 'LOADING' && (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-4 text-center font-mono"
                  style={{ color: NOKIA_LCD_COLORS.pixelDark }}
                >
                  <p className="text-xs font-black tracking-[0.16em] uppercase">LOADING GAME</p>
                  <p className="text-sm font-black mt-1">{activeMeta.title}</p>
                  <div className="mt-3 w-40 h-2.5 border-2 border-[#0F380F] p-[1px]">
                    <div
                      className="h-full bg-[#0F380F] transition-all duration-100"
                      style={{ width: `${loadingProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {screenState === 'MENU' && (
                <div
                  className="w-full h-full flex flex-col justify-between p-2 font-mono"
                  style={{ color: NOKIA_LCD_COLORS.pixelDark }}
                >
                  <div className="flex items-center justify-between border-b border-[#0F380F]/40 pb-1">
                    <span className="text-[10px] font-black tracking-wider">SELECT GAME (1-9)</span>
                    <span className="text-[10px] font-bold tabular-nums">
                      {selectedMenuIndex + 1}/{NOKIA_GAMES_CATALOG.length}
                    </span>
                  </div>

                  {/* Scrollable Nokia Menu List showing 5 items at a time cleanly */}
                  <div className="flex-1 overflow-y-auto space-y-0.5 py-1 pr-0.5">
                    {NOKIA_GAMES_CATALOG.map((game, idx) => {
                      const selected = idx === selectedMenuIndex;
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => {
                            setSelectedMenuIndex(idx);
                            startGame(game.id, { playSound: true });
                          }}
                          className={`w-full px-1.5 py-1 text-left flex items-center justify-between text-[11px] font-bold transition-none ${
                            selected
                              ? 'bg-[#0F380F] text-[#9BBC0F]'
                              : 'hover:bg-[#306230]/20 text-[#0F380F]'
                          }`}
                        >
                          <span className="truncate">
                            {selected ? '▶ ' : '  '}
                            {idx + 1}. {game.title}
                          </span>
                          <span className="text-[9px] shrink-0 tabular-nums">
                            HI:{String(highScores[game.id]).padStart(3, '0')}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#0F380F]/40 pt-1 text-[9px] font-bold">
                    <span>2/8: MOVE</span>
                    <span>5/# : PLAY</span>
                  </div>
                </div>
              )}

              {(screenState === 'PLAYING' ||
                screenState === 'PAUSED' ||
                screenState === 'GAME_OVER') && (
                <>
                  <canvas
                    ref={canvasRef}
                    width={NOKIA_CANVAS_WIDTH}
                    height={NOKIA_CANVAS_HEIGHT}
                    className="w-full h-full block"
                    style={{ imageRendering: 'pixelated' }}
                  />

                  {screenState === 'PAUSED' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-3 font-mono text-center"
                      style={{
                        backgroundColor: 'rgba(155, 188, 15, 0.92)',
                        color: NOKIA_LCD_COLORS.pixelDark,
                      }}
                    >
                      <div className="border-2 border-[#0F380F] bg-[#9BBC0F] px-4 py-2.5 shadow-[3px_3px_0_#0F380F] max-w-[216px] w-full">
                        <p className="text-sm font-black tracking-[0.2em]">PAUSED</p>
                        <p className="text-[10px] font-bold mt-0.5 truncate">{activeMeta.title}</p>
                        <div className="mt-2.5 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => dispatchInput('PAUSE', true)}
                            className="w-full py-1 bg-[#0F380F] text-[#9BBC0F] text-[11px] font-bold"
                          >
                            ▶ RESUME (7 / #)
                          </button>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                startGame(activeGameId, { playSound: true, skipLoading: true })
                              }
                              className="py-1 border border-[#0F380F] text-[10px] font-bold"
                            >
                              RESTART (9)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                persistProgressIfSupported();
                                setScreenState('MENU');
                              }}
                              className="py-1 border border-[#0F380F] text-[10px] font-bold"
                            >
                              MENU (0)
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {screenState === 'GAME_OVER' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-3 font-mono text-center"
                      style={{
                        backgroundColor: 'rgba(155, 188, 15, 0.92)',
                        color: NOKIA_LCD_COLORS.pixelDark,
                      }}
                    >
                      <div className="border-2 border-[#0F380F] bg-[#9BBC0F] px-3.5 py-2.5 shadow-[3px_3px_0_#0F380F] max-w-[228px] w-full">
                        <p className="text-xs font-black tracking-[0.12em] uppercase">
                          {isVictoryOutcome ? '★ VICTORY ★' : gameOverReason}
                        </p>
                        {isVictoryOutcome && (
                          <p className="text-[10px] font-bold mt-0.5 truncate">{gameOverReason}</p>
                        )}
                        {newRecordAchieved && (
                          <p className="mt-1 inline-block px-1.5 py-0.5 bg-[#0F380F] text-[#9BBC0F] text-[9px] font-black tracking-wider">
                            NEW HIGH SCORE!
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold border-y border-[#0F380F]/40 py-1 tabular-nums">
                          <span>SCORE: {hudScore}</span>
                          <span>BEST: {highScores[activeGameId]}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              startGame(activeGameId, { playSound: true, skipLoading: true })
                            }
                            className="py-1.5 bg-[#0F380F] text-[#9BBC0F] text-[10px] font-black"
                          >
                            PLAY AGAIN
                          </button>
                          <button
                            type="button"
                            onClick={() => setScreenState('MENU')}
                            className="py-1.5 border border-[#0F380F] text-[10px] font-black"
                          >
                            ARCADE MENU
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom LCD Hint Strip */}
            {hudStatusText && screenState === 'PLAYING' && (
              <div
                className="px-2 py-0.5 text-[9px] font-mono font-bold truncate border-t tabular-nums"
                style={{
                  backgroundColor: NOKIA_LCD_COLORS.screenLight,
                  borderColor: 'rgba(15,56,15,0.22)',
                  color: NOKIA_LCD_COLORS.pixelDark,
                }}
              >
                {hudStatusText}
              </div>
            )}
          </div>
        </div>

        {/* Upper Navigation Deck */}
        <div className="mt-3.5 px-1 space-y-2.5">
          <div className="grid grid-cols-3 items-center gap-2.5">
            <button
              type="button"
              aria-label="Back to game menu"
              {...makeKeypadProps('C', 'BACK')}
              className={`min-h-[44px] rounded-tl-xl rounded-bl-2xl rounded-r-md border border-white/25 font-display text-xs font-bold tracking-wider text-slate-800 shadow-[0_3px_0_#4E5971] active:translate-y-[2px] active:shadow-[0_1px_0_#4E5971] transition-transform touch-manipulation ${
                activeKeyCode === 'C' ? 'translate-y-[2px]' : ''
              }`}
              style={{
                background: 'linear-gradient(180deg, #E5EAF3 0%, #B4BECD 100%)',
              }}
            >
              MENU
            </button>

            <button
              type="button"
              aria-label="OK, Select or Action"
              {...makeKeypadProps('NAVI', 'ACTION')}
              className={`min-h-[46px] rounded-xl border border-[#84B6FF]/55 font-display text-xs font-bold tracking-widest text-white shadow-[0_3px_0_#132959] active:translate-y-[2px] active:shadow-[0_1px_0_#132959] transition-transform touch-manipulation ${
                activeKeyCode === 'NAVI' ? 'translate-y-[2px]' : ''
              }`}
              style={{
                background: 'linear-gradient(180deg, #3D73DA 0%, #1F4BA3 100%)',
              }}
            >
              OK / ACT
            </button>

            <button
              type="button"
              aria-label="Restart current game"
              {...makeKeypadProps('END', 'RESTART')}
              className={`min-h-[44px] rounded-tr-xl rounded-br-2xl rounded-l-md border border-white/25 font-display text-xs font-bold tracking-wider text-slate-800 shadow-[0_3px_0_#4E5971] active:translate-y-[2px] active:shadow-[0_1px_0_#4E5971] transition-transform touch-manipulation ${
                activeKeyCode === 'END' ? 'translate-y-[2px]' : ''
              }`}
              style={{
                background: 'linear-gradient(180deg, #E5EAF3 0%, #B4BECD 100%)',
              }}
            >
              RESTART
            </button>
          </div>

          {/* Rocker Deck */}
          <div className="grid grid-cols-2 gap-2.5 max-w-[208px] mx-auto">
            <button
              type="button"
              aria-label={activeGameId === 'ping-pong' && pongTwoPlayer ? 'Player 2 Up' : 'Up'}
              {...makeKeypadProps(
                'UP',
                activeGameId === 'ping-pong' && pongTwoPlayer ? 'P2_UP' : 'UP'
              )}
              className={`min-h-[38px] rounded-full border border-white/25 text-xs font-bold text-slate-800 shadow-[0_2px_0_#4E5971] active:translate-y-[1px] touch-manipulation ${
                activeKeyCode === 'UP' ? 'translate-y-[1px]' : ''
              }`}
              style={{ background: 'linear-gradient(180deg, #DEE5F0 0%, #AEB9CA 100%)' }}
            >
              {activeGameId === 'ping-pong' && pongTwoPlayer ? '▲ P2 UP' : '▲ UP'}
            </button>
            <button
              type="button"
              aria-label={activeGameId === 'ping-pong' && pongTwoPlayer ? 'Player 2 Down' : 'Down'}
              {...makeKeypadProps(
                'DOWN',
                activeGameId === 'ping-pong' && pongTwoPlayer ? 'P2_DOWN' : 'DOWN'
              )}
              className={`min-h-[38px] rounded-full border border-white/25 text-xs font-bold text-slate-800 shadow-[0_2px_0_#4E5971] active:translate-y-[1px] touch-manipulation ${
                activeKeyCode === 'DOWN' ? 'translate-y-[1px]' : ''
              }`}
              style={{ background: 'linear-gradient(180deg, #DEE5F0 0%, #AEB9CA 100%)' }}
            >
              {activeGameId === 'ping-pong' && pongTwoPlayer ? '▼ P2 DN' : '▼ DOWN'}
            </button>
          </div>

          {/* Physical 4x3 Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {numericKeys.map((k) => {
              const pressed = activeKeyCode === k.digit;
              return (
                <button
                  key={k.digit}
                  type="button"
                  aria-label={`Keypad ${k.digit} ${k.sub}`}
                  {...makeKeypadProps(k.digit, k.action, k.toneFreq)}
                  className={`min-h-[48px] px-2 py-1.5 rounded-[14px] border border-white/35 flex items-center justify-between gap-1 text-slate-900 shadow-[0_3px_0_#4A556E] active:translate-y-[2px] active:shadow-[0_1px_0_#4A556E] transition-transform touch-manipulation ${
                    pressed ? 'translate-y-[2px] brightness-95' : ''
                  }`}
                  style={{
                    background: 'linear-gradient(180deg, #E8EDF5 0%, #C2CBD9 58%, #AEB8C9 100%)',
                  }}
                >
                  <span className="font-display text-base font-extrabold leading-none">
                    {k.digit}
                  </span>
                  <span className="flex flex-col items-end leading-tight">
                    <span className="text-[9px] font-bold tracking-wider text-slate-600">
                      {k.sub}
                    </span>
                    {k.hint && (
                      <span className="text-[9px] font-extrabold text-[#1E479E]">{k.hint}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Mic Hole */}
        <div className="mt-3.5 flex items-center justify-center">
          <span className="w-2 h-2 rounded-full bg-[#090D18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]" />
        </div>
      </div>

      {/* Console Controls, Mode Switches & Active Keypad Legend */}
      <div className="w-full max-w-[376px] space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-mono text-[#689F38] dark:text-[#9BBC0F]">
                Nokia 3310 Console · {difficulty}
              </p>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EAF0FA] truncate">
                {screenState === 'MENU' ? 'Arcade Game Selector' : activeMeta.title}
              </h3>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute retro audio' : 'Enable retro audio'}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  soundEnabled
                    ? 'border-[#8BC34A]/50 bg-[#8BC34A]/15 text-[#689F38] dark:text-[#9BBC0F]'
                    : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>

              {onToggleFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={fullscreen ? 'Exit fullscreen arcade' : 'Enter fullscreen arcade'}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-[#8BC34A]"
                >
                  {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          {multiplayerAdapter ? (
            <div className="rounded-lg border border-[#8BC34A]/45 bg-[#9BBC0F]/10 px-3 py-2 text-xs font-mono text-[#5A8A18] dark:text-[#9BBC0F]">
              Live Multiplayer Active · VS {multiplayerAdapter.opponentName} (
              {multiplayerAdapter.yourSide === 'p1' ? 'Player 1' : 'Player 2'})
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (screenState === 'PLAYING') {
                    persistProgressIfSupported();
                    setScreenState('PAUSED');
                  } else if (screenState === 'PAUSED') {
                    setScreenState('PLAYING');
                  } else {
                    startGame(activeGameId, { playSound: true });
                  }
                }}
                className="min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#9BBC0F]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {screenState === 'PLAYING' ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{screenState === 'PAUSED' ? 'Resume' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => startGame(activeGameId, { playSound: true, skipLoading: true })}
                className="min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#9BBC0F]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={replayBootSplash}
                className="col-span-2 sm:col-span-1 min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#9BBC0F]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Boot Intro</span>
              </button>
            </div>
          )}

          {activeMeta.supportsTwoPlayer && !multiplayerAdapter && (
            <button
              type="button"
              onClick={handleTogglePongMode}
              className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101627] hover:border-[#9BBC0F]/60 text-xs font-medium text-slate-800 dark:text-[#EAF0FA] flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#9BBC0F]" />
                <span>Ping Pong Mode</span>
              </span>
              <span className="font-mono text-[#689F38] dark:text-[#9BBC0F]">
                {pongTwoPlayer ? '2P Local (W/S vs ▲/▼)' : '1P vs AI'}
              </span>
            </button>
          )}
        </div>

        {/* Keypad Reference Card */}
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101D] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Controls — {activeMeta.title}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#689F38] dark:text-[#9BBC0F]">
              Best: {highScores[activeGameId]}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">{activeMeta.controlsSummary}</p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {activeMeta.keypadLegend.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#11172A] border border-slate-200 dark:border-white/10 text-xs"
              >
                <span className="font-mono font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  {item.key}
                </span>
                <span className="text-slate-600 dark:text-[#A2A8BC]">{item.action}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#6F768C] pt-1">
            Keypad shortcuts: 7 Pause · 9 Restart · 0 Menu · * Sound · # Confirm. Swipes and taps on
            the green LCD also work.
          </p>
        </div>
      </div>
    </div>
  );
};
