import {
  NOKIA_CANVAS_HEIGHT,
  NOKIA_CANVAS_WIDTH,
  NOKIA_LCD_COLORS,
  clearNokiaLcd,
} from '../lcdPalette.ts';
import { nokiaAudio } from '../nokiaAudio.ts';
import type {
  NokiaEngineOptions,
  NokiaGameEngine,
  NokiaGameEngineSnapshot,
  NokiaInputAction,
} from '../types.ts';

interface Point {
  x: number;
  y: number;
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const CELL = 12;
const COLS = Math.floor(NOKIA_CANVAS_WIDTH / CELL); // 21
const ROWS = Math.floor(NOKIA_CANVAS_HEIGHT / CELL); // 14

const OPPOSITE_DIR: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

const DIR_DELTA: Record<Direction, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export function createSnakeEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  let snake: Point[] = [];
  let dir: Direction = 'RIGHT';
  let turnQueue: Direction[] = [];
  let food: Point = { x: 14, y: 7 };
  let bonusFood: { pos: Point; ttlMs: number; maxTtlMs: number } | null = null;
  let applesEaten = 0;
  let score = 0;
  let gameOver = false;
  let gameOverReason = '';
  let stepAccumulatorMs = 0;
  let digestIndices: Set<string> = new Set();

  const isOccupied = (pt: Point, includeBonus = true): boolean => {
    if (snake.some((seg) => seg.x === pt.x && seg.y === pt.y)) return true;
    if (food.x === pt.x && food.y === pt.y && includeBonus) return true;
    if (includeBonus && bonusFood && bonusFood.pos.x === pt.x && bonusFood.pos.y === pt.y) {
      return true;
    }
    return false;
  };

  const spawnFreeCell = (excludeFood = false): Point => {
    const candidates: Point[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const pt = { x, y };
        const onSnake = snake.some((s) => s.x === x && s.y === y);
        const onFood = excludeFood && food.x === x && food.y === y;
        if (!onSnake && !onFood) candidates.push(pt);
      }
    }
    if (candidates.length === 0) return { x: 0, y: 0 };
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  const getStepIntervalMs = (): number => {
    const baseMs = difficulty === 'easy' ? 180 : difficulty === 'hard' ? 116 : 148;
    const minMs = difficulty === 'easy' ? 92 : difficulty === 'hard' ? 54 : 68;
    return Math.max(minMs, baseMs - Math.floor(applesEaten * 2.4));
  };

  const reset = () => {
    const midY = Math.floor(ROWS / 2);
    snake = [
      { x: 6, y: midY },
      { x: 5, y: midY },
      { x: 4, y: midY },
      { x: 3, y: midY },
    ];
    dir = 'RIGHT';
    turnQueue = [];
    score = 0;
    applesEaten = 0;
    bonusFood = null;
    digestIndices = new Set();
    gameOver = false;
    gameOverReason = '';
    stepAccumulatorMs = 0;
    food = spawnFreeCell(false);
  };

  reset();

  const queueDirection = (nextDir: Direction) => {
    if (gameOver) return;
    const reference = turnQueue.length > 0 ? turnQueue[turnQueue.length - 1] : dir;
    if (nextDir === reference || OPPOSITE_DIR[reference] === nextDir) return;
    if (turnQueue.length < 2) {
      turnQueue.push(nextDir);
    }
  };

  const step = () => {
    if (gameOver) return;
    if (turnQueue.length > 0) {
      dir = turnQueue.shift()!;
    }

    const delta = DIR_DELTA[dir];
    const head = snake[0];
    // Classic Nokia Snake wrap-around border traversal
    const nextHead: Point = {
      x: (head.x + delta.x + COLS) % COLS,
      y: (head.y + delta.y + ROWS) % ROWS,
    };

    const willEatFood = nextHead.x === food.x && nextHead.y === food.y;
    const willEatBonus =
      bonusFood !== null && nextHead.x === bonusFood.pos.x && nextHead.y === bonusFood.pos.y;

    // Check self-collision (tail cell vacates unless growing)
    const bodyToCheck = willEatFood || willEatBonus ? snake : snake.slice(0, snake.length - 1);
    if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
      gameOver = true;
      gameOverReason = 'Snake bit itself!';
      nokiaAudio.playGameOver();
      return;
    }

    snake.unshift(nextHead);

    if (willEatFood) {
      applesEaten += 1;
      score += 10 + Math.floor(applesEaten / 5) * 2;
      digestIndices.add(`${nextHead.x},${nextHead.y}`);
      nokiaAudio.playEat();
      food = spawnFreeCell(false);

      if (applesEaten % 5 === 0 && !bonusFood) {
        const bonusPos = spawnFreeCell(true);
        if (!isOccupied(bonusPos, false)) {
          bonusFood = { pos: bonusPos, ttlMs: 6500, maxTtlMs: 6500 };
        }
      }
    } else if (willEatBonus && bonusFood) {
      const bonusPts = 25 + Math.ceil((bonusFood.ttlMs / bonusFood.maxTtlMs) * 25);
      score += bonusPts;
      digestIndices.add(`${nextHead.x},${nextHead.y}`);
      bonusFood = null;
      nokiaAudio.playBonus();
    } else {
      const popped = snake.pop();
      if (popped) {
        digestIndices.delete(`${popped.x},${popped.y}`);
      }
    }
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    if (bonusFood) {
      bonusFood.ttlMs -= dtMs;
      if (bonusFood.ttlMs <= 0) {
        bonusFood = null;
      }
    }
    stepAccumulatorMs += dtMs;
    const interval = getStepIntervalMs();
    while (stepAccumulatorMs >= interval && !gameOver) {
      stepAccumulatorMs -= interval;
      step();
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Subtle pixel arena frame
    ctx.strokeStyle = NOKIA_LCD_COLORS.pixelMid;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    // Draw Normal Apple (classic Nokia 4-dot pixel diamond)
    const fx = food.x * CELL;
    const fy = food.y * CELL;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(fx + 4, fy + 1, 4, 3);
    ctx.fillRect(fx + 1, fy + 4, 3, 4);
    ctx.fillRect(fx + 8, fy + 4, 3, 4);
    ctx.fillRect(fx + 4, fy + 8, 4, 3);

    // Draw Bonus Bug if active (blinking pixel beetle)
    if (bonusFood) {
      const bx = bonusFood.pos.x * CELL;
      const by = bonusFood.pos.y * CELL;
      const flash = Math.floor(bonusFood.ttlMs / 160) % 2 === 0;
      ctx.fillStyle = flash ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
      ctx.fillRect(bx + 2, by + 2, 8, 8);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.fillRect(bx + 4, by + 4, 4, 4);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(bx + 1, by + 3, 1, 2);
      ctx.fillRect(bx + 10, by + 3, 1, 2);
      ctx.fillRect(bx + 1, by + 7, 1, 2);
      ctx.fillRect(bx + 10, by + 7, 1, 2);

      // Tiny bonus timer bar on bottom edge
      const ratio = Math.max(0, bonusFood.ttlMs / bonusFood.maxTtlMs);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(2, height - 3, Math.round((width - 4) * ratio), 2);
    }

    // Draw Snake segments
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const sx = seg.x * CELL;
      const sy = seg.y * CELL;
      const isHead = i === 0;
      const isTail = i === snake.length - 1;
      const isDigesting = digestIndices.has(`${seg.x},${seg.y}`);

      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      if (isHead) {
        ctx.fillRect(sx + 1, sy + 1, CELL - 2, CELL - 2);
        // Eyes facing direction
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        if (dir === 'RIGHT') {
          ctx.fillRect(sx + 7, sy + 3, 2, 2);
          ctx.fillRect(sx + 7, sy + 7, 2, 2);
        } else if (dir === 'LEFT') {
          ctx.fillRect(sx + 3, sy + 3, 2, 2);
          ctx.fillRect(sx + 3, sy + 7, 2, 2);
        } else if (dir === 'UP') {
          ctx.fillRect(sx + 3, sy + 3, 2, 2);
          ctx.fillRect(sx + 7, sy + 3, 2, 2);
        } else {
          ctx.fillRect(sx + 3, sy + 7, 2, 2);
          ctx.fillRect(sx + 7, sy + 7, 2, 2);
        }
      } else if (isTail) {
        ctx.fillRect(sx + 3, sy + 3, CELL - 6, CELL - 6);
      } else if (isDigesting) {
        ctx.fillRect(sx + 1, sy + 1, CELL - 2, CELL - 2);
      } else {
        ctx.fillRect(sx + 2, sy + 2, CELL - 4, CELL - 4);
        // Retro pixel checker gap
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(sx + 5, sy + 5, 2, 2);
      }
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (!isPressed) return;
    if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
      queueDirection(action);
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score,
    level: 1 + Math.floor(applesEaten / 5),
    statusText: bonusFood ? 'BONUS BUG!' : `LEN ${snake.length}`,
    gameOver,
    gameOverReason,
  });

  return {
    id: 'snake',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
