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

const GRID_W = 10;
const GRID_H = 20;
const CELL = 8;
const BOARD_X = 28;
const BOARD_Y = 4;

type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

const SHAPES: Record<PieceKey, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

function rotateMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const res = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      res[c][n - 1 - r] = matrix[r][c];
    }
  }
  return res;
}

export function createTetrisEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  const startLevel = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 4 : 2;
  let board: number[][] = [];
  let bag: PieceKey[] = [];
  let activeMatrix: number[][] = [];
  let activeX = 3;
  let activeY = 0;
  let nextKey: PieceKey = 'T';

  let score = 0;
  let lines = 0;
  let level = startLevel;
  let gameOver = false;
  let gameOverReason = '';

  let dropAccumMs = 0;
  let softDropping = false;
  let clearingRows: number[] = [];
  let clearFlashMs = 0;

  const refillBag = () => {
    const keys: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    bag.push(...keys);
  };

  const pullKey = (): PieceKey => {
    if (bag.length === 0) refillBag();
    return bag.shift()!;
  };

  const collides = (mat: number[][], px: number, py: number): boolean => {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const bx = px + c;
        const by = py + r;
        if (bx < 0 || bx >= GRID_W || by >= GRID_H) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  };

  const spawnNextPiece = () => {
    const currentKey = nextKey;
    nextKey = pullKey();
    activeMatrix = SHAPES[currentKey].map((row) => [...row]);
    activeX = Math.floor((GRID_W - activeMatrix[0].length) / 2);
    activeY = 0;
    if (collides(activeMatrix, activeX, activeY)) {
      gameOver = true;
      gameOverReason = 'Stack reached the top!';
      nokiaAudio.playGameOver();
    }
  };

  const reset = () => {
    board = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(0));
    bag = [];
    refillBag();
    nextKey = pullKey();
    score = 0;
    lines = 0;
    level = startLevel;
    gameOver = false;
    gameOverReason = '';
    dropAccumMs = 0;
    softDropping = false;
    clearingRows = [];
    clearFlashMs = 0;
    spawnNextPiece();
  };

  reset();

  const finishClearRows = () => {
    if (clearingRows.length === 0) return;
    const clearedSet = new Set(clearingRows);
    const kept = board.filter((_, idx) => !clearedSet.has(idx));
    while (kept.length < GRID_H) {
      kept.unshift(Array(GRID_W).fill(0));
    }
    board = kept;
    const count = clearingRows.length;
    lines += count;
    level = 1 + Math.floor(lines / 10);
    const pts = [0, 100, 300, 500, 800][count] ?? count * 200;
    score += pts * level;
    clearingRows = [];
    spawnNextPiece();
  };

  const lockPiece = () => {
    for (let r = 0; r < activeMatrix.length; r++) {
      for (let c = 0; c < activeMatrix[r].length; c++) {
        if (!activeMatrix[r][c]) continue;
        const bx = activeX + c;
        const by = activeY + r;
        if (by >= 0 && by < GRID_H && bx >= 0 && bx < GRID_W) {
          board[by][bx] = 1;
        }
      }
    }

    const fullRows: number[] = [];
    for (let r = 0; r < GRID_H; r++) {
      if (board[r].every((cell) => cell === 1)) {
        fullRows.push(r);
      }
    }

    if (fullRows.length > 0) {
      clearingRows = fullRows;
      clearFlashMs = 170;
      nokiaAudio.playLineClear(fullRows.length);
    } else {
      nokiaAudio.playKeyBeep('lock');
      spawnNextPiece();
    }
  };

  const tryMove = (dx: number, dy: number): boolean => {
    if (gameOver || clearingRows.length > 0) return false;
    if (!collides(activeMatrix, activeX + dx, activeY + dy)) {
      activeX += dx;
      activeY += dy;
      return true;
    }
    return false;
  };

  const tryRotate = () => {
    if (gameOver || clearingRows.length > 0) return;
    const rotated = rotateMatrix(activeMatrix);
    for (const kickX of [0, -1, 1, -2, 2]) {
      if (!collides(rotated, activeX + kickX, activeY)) {
        activeMatrix = rotated;
        activeX += kickX;
        nokiaAudio.playRotate();
        return;
      }
    }
  };

  const hardDrop = () => {
    if (gameOver || clearingRows.length > 0) return;
    let dropped = 0;
    while (tryMove(0, 1)) {
      dropped += 1;
    }
    score += dropped * 2;
    lockPiece();
  };

  const getDropIntervalMs = (): number => {
    const base = Math.max(95, 760 - (level - 1) * 65);
    return softDropping ? Math.min(60, base) : base;
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    if (clearingRows.length > 0) {
      clearFlashMs -= dtMs;
      if (clearFlashMs <= 0) {
        finishClearRows();
      }
      return;
    }

    dropAccumMs += dtMs;
    const interval = getDropIntervalMs();
    while (dropAccumMs >= interval && !gameOver && clearingRows.length === 0) {
      dropAccumMs -= interval;
      if (!tryMove(0, 1)) {
        lockPiece();
        break;
      } else if (softDropping) {
        score += 1;
      }
    }
  };

  const drawBrickCell = (
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    ghost = false
  ) => {
    const x = BOARD_X + bx * CELL;
    const y = BOARD_Y + by * CELL;
    if (ghost) {
      ctx.strokeStyle = NOKIA_LCD_COLORS.pixelMid;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
      return;
    }
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(x, y, CELL - 1, CELL - 1);
    ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
    ctx.fillRect(x + 2, y + 2, 2, 2);
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    const boardPixelW = GRID_W * CELL;
    const boardPixelH = GRID_H * CELL;

    // Board double border
    ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(BOARD_X - 2.5, BOARD_Y - 1.5, boardPixelW + 4, boardPixelH + 3);

    // Ghost landing preview
    if (!gameOver && clearingRows.length === 0) {
      let ghostY = activeY;
      while (!collides(activeMatrix, activeX, ghostY + 1)) {
        ghostY += 1;
      }
      for (let r = 0; r < activeMatrix.length; r++) {
        for (let c = 0; c < activeMatrix[r].length; c++) {
          if (activeMatrix[r][c] && ghostY + r >= 0) {
            drawBrickCell(ctx, activeX + c, ghostY + r, true);
          }
        }
      }
    }

    // Locked blocks
    for (let r = 0; r < GRID_H; r++) {
      const isClearing = clearingRows.includes(r);
      const flashHide = isClearing && Math.floor(clearFlashMs / 45) % 2 === 0;
      if (flashHide) continue;
      for (let c = 0; c < GRID_W; c++) {
        if (board[r][c]) drawBrickCell(ctx, c, r, false);
      }
    }

    // Active piece
    if (clearingRows.length === 0) {
      for (let r = 0; r < activeMatrix.length; r++) {
        for (let c = 0; c < activeMatrix[r].length; c++) {
          if (activeMatrix[r][c] && activeY + r >= 0) {
            drawBrickCell(ctx, activeX + c, activeY + r, false);
          }
        }
      }
    }

    // Right Sidebar Info (NEXT + SCORE + LEVEL + LINES)
    const sideX = BOARD_X + boardPixelW + 18;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 9px monospace';
    ctx.fillText('NEXT', sideX, 16);

    ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.strokeRect(sideX, 20, 44, 36);
    const nextShape = SHAPES[nextKey];
    for (let r = 0; r < nextShape.length; r++) {
      for (let c = 0; c < nextShape[r].length; c++) {
        if (nextShape[r][c]) {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(sideX + 7 + c * 7, 25 + r * 7, 6, 6);
        }
      }
    }

    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 9px monospace';
    ctx.fillText('SCORE', sideX, 74);
    ctx.fillText(String(score).padStart(5, '0'), sideX, 86);

    ctx.fillText('LINES', sideX, 106);
    ctx.fillText(String(lines), sideX, 118);

    ctx.fillText('LEVEL', sideX, 138);
    ctx.fillText(String(level), sideX, 150);

    ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
    ctx.font = '8px monospace';
    ctx.fillText('# DROP · 2 ROT', sideX, 164);
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'DOWN') {
      softDropping = isPressed;
      if (isPressed) tryMove(0, 1);
      return;
    }
    if (!isPressed) return;
    if (action === 'LEFT') {
      if (tryMove(-1, 0)) nokiaAudio.playKeyBeep('L');
    } else if (action === 'RIGHT') {
      if (tryMove(1, 0)) nokiaAudio.playKeyBeep('R');
    } else if (action === 'UP' || action === 'ACTION') {
      tryRotate();
    } else if (action === 'SECONDARY' || action === 'CONFIRM') {
      hardDrop();
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score,
    level,
    statusText: `LINES: ${lines}`,
    gameOver,
    gameOverReason,
  });

  return {
    id: 'tetris',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
