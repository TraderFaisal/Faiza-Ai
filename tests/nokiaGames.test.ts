import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectNokiaGameCommand } from '../src/utils/nokiaGameCommands.ts';
import { createSnakeEngine } from '../src/features/nokiaGames/games/snakeEngine.ts';
import { createSpaceImpactEngine } from '../src/features/nokiaGames/games/spaceImpactEngine.ts';
import { createBounceEngine } from '../src/features/nokiaGames/games/bounceEngine.ts';
import { createTetrisEngine } from '../src/features/nokiaGames/games/tetrisEngine.ts';
import { createCarRacingEngine } from '../src/features/nokiaGames/games/carRacingEngine.ts';
import { createPixelSoccerEngine } from '../src/features/nokiaGames/games/pixelSoccerEngine.ts';
import { createPingPongEngine } from '../src/features/nokiaGames/games/pingPongEngine.ts';
import { createBrickBreakerEngine } from '../src/features/nokiaGames/games/brickBreakerEngine.ts';
import { createMemoryMatchEngine } from '../src/features/nokiaGames/games/memoryMatchEngine.ts';
import {
  NOKIA_CANVAS_HEIGHT,
  NOKIA_CANVAS_WIDTH,
} from '../src/features/nokiaGames/lcdPalette.ts';
import {
  appendNokiaGameHistory,
  clearNokiaGameProgress,
  loadNokiaDifficulty,
  loadNokiaFavorites,
  loadNokiaGameHistory,
  loadNokiaGameProgress,
  loadNokiaHighScores,
  loadNokiaSoundEnabled,
  saveNokiaDifficulty,
  saveNokiaGameProgress,
  saveNokiaHighScore,
  saveNokiaSoundEnabled,
  toggleNokiaFavorite,
} from '../src/features/nokiaGames/nokiaStorage.ts';
import {
  NOKIA_GAMES_CATALOG,
  type NokiaDifficulty,
  type NokiaGameEngine,
} from '../src/features/nokiaGames/types.ts';

function createMockCanvasCtx(): CanvasRenderingContext2D {
  const noop = () => {};
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '10px monospace',
    textAlign: 'left',
    textBaseline: 'top',
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    strokeText: noop,
    measureText: () => ({ width: 10 }),
    setLineDash: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
  } as unknown as CanvasRenderingContext2D;
}

describe('Nokia Retro Arcade command detection', () => {
  it('recognizes launch commands for the hub and all 9 games', () => {
    assert.deepEqual(detectNokiaGameCommand('Faiza, open Nokia games'), {
      action: 'open_hub',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, play Snake'), {
      action: 'launch_game',
      gameId: 'snake',
      gameTitle: 'Snake Xenzia',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, start Space Impact'), {
      action: 'launch_game',
      gameId: 'space-impact',
      gameTitle: 'Space Impact',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, start Bounce'), {
      action: 'launch_game',
      gameId: 'bounce',
      gameTitle: 'Bounce',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, launch Tetris'), {
      action: 'launch_game',
      gameId: 'tetris',
      gameTitle: 'Tetris Classic',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, play car racing'), {
      action: 'launch_game',
      gameId: 'car-racing',
      gameTitle: 'Retro Car Racing',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, open Pixel Soccer'), {
      action: 'launch_game',
      gameId: 'pixel-soccer',
      gameTitle: 'Pixel Soccer',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, play Ping Pong'), {
      action: 'launch_game',
      gameId: 'ping-pong',
      gameTitle: 'Pocket Ping Pong',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, start Brick Breaker'), {
      action: 'launch_game',
      gameId: 'brick-breaker',
      gameTitle: 'Brick Breaker',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, open Memory Match'), {
      action: 'launch_game',
      gameId: 'memory-match',
      gameTitle: 'Memory Match',
    });
  });

  it('recognizes pause, resume, restart, and exit runtime voice controls', () => {
    assert.deepEqual(detectNokiaGameCommand('Faiza, pause game'), {
      action: 'control',
      control: 'pause',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, resume game'), {
      action: 'control',
      control: 'resume',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, restart game'), {
      action: 'control',
      control: 'restart',
    });
    assert.deepEqual(detectNokiaGameCommand('Faiza, exit game'), {
      action: 'control',
      control: 'exit',
    });
  });

  it('ignores non-launch informational queries', () => {
    assert.equal(detectNokiaGameCommand('tell me about the history of nokia 3310'), null);
    assert.equal(detectNokiaGameCommand('how does tetris work'), null);
    assert.equal(detectNokiaGameCommand(''), null);
  });
});

describe('Nokia Retro Arcade 9-game catalog and engines', () => {
  it('registers all 9 games in NOKIA_GAMES_CATALOG with unique ids and keypad orders', () => {
    assert.equal(NOKIA_GAMES_CATALOG.length, 9);
    const ids = new Set(NOKIA_GAMES_CATALOG.map((g) => g.id));
    assert.equal(ids.size, 9);
  });

  it('initializes, updates across difficulties, handles keypad + tap input, renders, and resets all 9 engines', () => {
    const mockCtx = createMockCanvasCtx();
    const factories: Array<(opts: { difficulty: NokiaDifficulty }) => NokiaGameEngine> = [
      (o) => createSnakeEngine(o),
      (o) => createSpaceImpactEngine(o),
      (o) => createBounceEngine(o),
      (o) => createTetrisEngine(o),
      (o) => createCarRacingEngine(o),
      (o) => createPixelSoccerEngine(o),
      (o) => createPingPongEngine(o),
      (o) => createBrickBreakerEngine(o),
      (o) => createMemoryMatchEngine(o),
    ];

    const difficulties: NokiaDifficulty[] = ['easy', 'normal', 'hard'];

    for (const difficulty of difficulties) {
      for (const makeEngine of factories) {
        const engine = makeEngine({ difficulty });
        const initial = engine.getSnapshot();
        assert.equal(initial.score, 0);
        assert.equal(initial.gameOver, false);

        engine.handleAction('RIGHT', true);
        engine.handleAction('UP', true);
        for (let i = 0; i < 12; i++) {
          engine.update(32);
        }
        engine.handleAction('RIGHT', false);
        engine.handleAction('UP', false);

        engine.handleAction('ACTION', true);
        engine.update(32);
        engine.handleAction('ACTION', false);

        engine.handleAction('SECONDARY', true);
        engine.update(32);
        engine.handleAction('SECONDARY', false);

        engine.handleAction('CONFIRM', true);
        engine.update(32);
        engine.handleAction('CONFIRM', false);

        if (engine.id === 'memory-match' && engine.handlePointerTap) {
          engine.handlePointerTap(0.25, 0.35);
          engine.update(32);
        }

        engine.render(mockCtx, NOKIA_CANVAS_WIDTH, NOKIA_CANVAS_HEIGHT);

        if (engine.getProgressState && engine.restoreProgressState) {
          const saved = engine.getProgressState();
          engine.restoreProgressState(saved);
        }

        engine.reset();
        const afterReset = engine.getSnapshot();
        assert.equal(afterReset.score, 0);
        assert.equal(afterReset.gameOver, false);
      }
    }
  });
});

describe('Nokia Retro Arcade storage (scores, favorites, difficulty, history, progress)', () => {
  it('handles missing localStorage safely and persists all arcade preferences cleanly', () => {
    const safeDefault = loadNokiaHighScores();
    assert.equal(safeDefault.snake, 0);
    assert.equal(safeDefault['memory-match'], 0);
    assert.equal(loadNokiaDifficulty(), 'normal');

    const store = new Map<string, string>();
    const originalStorage = (globalThis as { localStorage?: Storage }).localStorage;

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => store.clear(),
        key: () => null,
        get length() {
          return store.size;
        },
      },
    });

    try {
      // High scores across all 9 games
      const updated = saveNokiaHighScore('car-racing', 420);
      assert.equal(updated['car-racing'], 420);
      const notLowered = saveNokiaHighScore('car-racing', 100);
      assert.equal(notLowered['car-racing'], 420);
      assert.equal(loadNokiaHighScores()['car-racing'], 420);

      // Sound preference
      saveNokiaSoundEnabled(false);
      assert.equal(loadNokiaSoundEnabled(), false);
      saveNokiaSoundEnabled(true);
      assert.equal(loadNokiaSoundEnabled(), true);

      // Difficulty
      saveNokiaDifficulty('hard');
      assert.equal(loadNokiaDifficulty(), 'hard');

      // Favorites
      assert.deepEqual(loadNokiaFavorites(), []);
      assert.deepEqual(toggleNokiaFavorite('pixel-soccer'), ['pixel-soccer']);
      assert.deepEqual(toggleNokiaFavorite('snake'), ['pixel-soccer', 'snake']);
      assert.deepEqual(toggleNokiaFavorite('pixel-soccer'), ['snake']);

      // History log
      const hist = appendNokiaGameHistory({
        gameId: 'brick-breaker',
        title: 'Brick Breaker',
        score: 680,
        difficulty: 'normal',
        outcome: 'completed',
      });
      assert.equal(hist.length, 1);
      assert.equal(hist[0].gameId, 'brick-breaker');
      assert.equal(hist[0].outcome, 'completed');
      assert.equal(loadNokiaGameHistory().length, 1);

      // Progress save / load / clear
      saveNokiaGameProgress('memory-match', { moves: 9, score: 250 });
      const loaded = loadNokiaGameProgress('memory-match') as { moves?: number } | null;
      assert.equal(loaded?.moves, 9);
      assert.equal(loadNokiaGameProgress('car-racing'), null);
      clearNokiaGameProgress('memory-match');
      assert.equal(loadNokiaGameProgress('memory-match'), null);
    } finally {
      if (originalStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      } else {
        Object.defineProperty(globalThis, 'localStorage', {
          configurable: true,
          value: originalStorage,
        });
      }
    }
  });
});
