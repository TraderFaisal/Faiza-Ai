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

interface MemoryCard {
  id: number;
  symbolIdx: number;
  flipped: boolean;
  matched: boolean;
}

const SYMBOL_LABELS = ['♥', '★', '◆', '⚡', '♛', '♪', '✚', '▲', '●', '✿', '☀', '⚑'];

export function createMemoryMatchEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  const cols = difficulty === 'hard' ? 6 : 4;
  const rows = difficulty === 'easy' ? 3 : 4;
  const totalCards = cols * rows;

  const boardLeft = 14;
  const boardTop = 20;
  const boardW = NOKIA_CANVAS_WIDTH - boardLeft * 2;
  const boardH = NOKIA_CANVAS_HEIGHT - boardTop - 8;
  const gap = 4;
  const cardW = Math.floor((boardW - gap * (cols - 1)) / cols);
  const cardH = Math.floor((boardH - gap * (rows - 1)) / rows);

  let cards: MemoryCard[] = [];
  let cursorIdx = 0;
  let selectedIndices: number[] = [];
  let mismatchTimerMs = 0;
  let peekTimerMs = 0;
  let peekUsed = false;
  let moves = 0;
  let streak = 0;
  let score = 0;
  let remainingMs = difficulty === 'easy' ? 90_000 : difficulty === 'hard' ? 150_000 : 120_000;
  let gameOver = false;
  let gameOverReason = '';
  let victory = false;
  let winAnimMs = 0;

  const buildDeck = () => {
    const pairCount = totalCards / 2;
    const pool: number[] = [];
    for (let i = 0; i < pairCount; i++) {
      pool.push(i, i);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    cards = pool.map((sym, idx) => ({
      id: idx,
      symbolIdx: sym,
      flipped: false,
      matched: false,
    }));
  };

  const reset = () => {
    buildDeck();
    cursorIdx = 0;
    selectedIndices = [];
    mismatchTimerMs = 0;
    peekTimerMs = 0;
    peekUsed = false;
    moves = 0;
    streak = 0;
    score = 0;
    remainingMs = difficulty === 'easy' ? 90_000 : difficulty === 'hard' ? 150_000 : 120_000;
    gameOver = false;
    gameOverReason = '';
    victory = false;
    winAnimMs = 0;
  };

  reset();

  const flipAt = (idx: number) => {
    if (gameOver || mismatchTimerMs > 0 || peekTimerMs > 0) return;
    const card = cards[idx];
    if (!card || card.flipped || card.matched) return;

    card.flipped = true;
    selectedIndices.push(idx);
    nokiaAudio.playRotate();

    if (selectedIndices.length === 2) {
      moves += 1;
      const [firstIdx, secondIdx] = selectedIndices;
      const first = cards[firstIdx];
      const second = cards[secondIdx];
      if (first && second && first.symbolIdx === second.symbolIdx) {
        first.matched = true;
        second.matched = true;
        streak += 1;
        score += 60 + streak * 20;
        selectedIndices = [];
        nokiaAudio.playBonus();

        if (cards.every((c) => c.matched)) {
          const timeBonus = Math.ceil(remainingMs / 1000) * 5;
          score += timeBonus;
          victory = true;
          winAnimMs = 950;
          nokiaAudio.playLineClear(4);
        }
      } else {
        streak = 0;
        mismatchTimerMs = 620;
        nokiaAudio.playKeyBeep('mismatch');
      }
    }
  };

  const triggerPeek = () => {
    if (gameOver || peekUsed || mismatchTimerMs > 0 || peekTimerMs > 0) return;
    peekUsed = true;
    score = Math.max(0, score - 20);
    peekTimerMs = 1100;
    nokiaAudio.playMenuBlip();
  };

  const update = (dtMs: number) => {
    if (gameOver) return;

    if (victory && winAnimMs > 0) {
      winAnimMs = Math.max(0, winAnimMs - dtMs);
      if (winAnimMs === 0) {
        gameOver = true;
        gameOverReason = `CLEARED IN ${moves} MOVES!`;
      }
      return;
    }

    if (peekTimerMs > 0) {
      peekTimerMs = Math.max(0, peekTimerMs - dtMs);
    }

    if (mismatchTimerMs > 0) {
      mismatchTimerMs = Math.max(0, mismatchTimerMs - dtMs);
      if (mismatchTimerMs === 0 && selectedIndices.length === 2) {
        for (const i of selectedIndices) {
          if (cards[i] && !cards[i].matched) {
            cards[i].flipped = false;
          }
        }
        selectedIndices = [];
      }
    }

    remainingMs = Math.max(0, remainingMs - dtMs);
    if (remainingMs === 0 && !victory) {
      gameOver = true;
      victory = false;
      gameOverReason = 'TIME EXPIRED!';
      nokiaAudio.playGameOver();
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Top bar: Moves & Time
    const secs = Math.ceil(remainingMs / 1000);
    const matchedPairs = cards.filter((c) => c.matched).length / 2;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`PAIRS:${matchedPairs}/${totalCards / 2}`, 14, 12);
    ctx.fillText(`MOVES:${moves}`, 106, 12);
    ctx.fillText(`${secs}s`, width - 34, 12);

    const forceShowAll = peekTimerMs > 0;

    for (let idx = 0; idx < cards.length; idx++) {
      const card = cards[idx];
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = boardLeft + c * (cardW + gap);
      const y = boardTop + r * (cardH + gap);
      const isCursor = idx === cursorIdx;
      const faceUp = card.flipped || card.matched || forceShowAll;

      if (card.matched) {
        ctx.fillStyle = NOKIA_LCD_COLORS.screenLight;
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeStyle = NOKIA_LCD_COLORS.pixelMid;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);
      } else if (faceUp) {
        ctx.fillStyle = '#E5F29E';
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);
      } else {
        ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
        ctx.fillRect(x, y, cardW, cardH);
        ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
        ctx.fillRect(x + 3, y + 3, cardW - 6, cardH - 6);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(x + Math.floor(cardW / 2) - 1, y + Math.floor(cardH / 2) - 1, 2, 2);
      }

      if (faceUp) {
        const sym = SYMBOL_LABELS[card.symbolIdx % SYMBOL_LABELS.length];
        ctx.fillStyle = card.matched ? NOKIA_LCD_COLORS.pixelMid : NOKIA_LCD_COLORS.pixelDark;
        ctx.font = `bold ${cardH >= 28 ? 14 : 11}px monospace`;
        ctx.fillText(sym, x + Math.floor(cardW / 2) - 5, y + Math.floor(cardH / 2) + 5);
      }

      if (isCursor) {
        ctx.strokeStyle = '#B91C1C';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 1, y - 1, cardW + 2, cardH + 2);
      }
    }

    if (victory && winAnimMs > 0) {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(width / 2 - 58, height / 2 - 14, 116, 26);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 10px monospace';
      ctx.fillText('ALL PAIRS MATCHED!', width / 2 - 52, height / 2 + 2);
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (!isPressed || gameOver) return;
    const col = cursorIdx % cols;
    const row = Math.floor(cursorIdx / cols);
    if (action === 'LEFT') {
      cursorIdx = row * cols + ((col - 1 + cols) % cols);
      nokiaAudio.playMenuBlip();
    } else if (action === 'RIGHT') {
      cursorIdx = row * cols + ((col + 1) % cols);
      nokiaAudio.playMenuBlip();
    } else if (action === 'UP') {
      cursorIdx = ((row - 1 + rows) % rows) * cols + col;
      nokiaAudio.playMenuBlip();
    } else if (action === 'DOWN') {
      cursorIdx = ((row + 1) % rows) * cols + col;
      nokiaAudio.playMenuBlip();
    } else if (action === 'ACTION' || action === 'CONFIRM') {
      flipAt(cursorIdx);
    } else if (action === 'SECONDARY') {
      triggerPeek();
    }
  };

  const handlePointerTap = (normX: number, normY: number) => {
    const px = normX * NOKIA_CANVAS_WIDTH;
    const py = normY * NOKIA_CANVAS_HEIGHT;
    for (let idx = 0; idx < cards.length; idx++) {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = boardLeft + c * (cardW + gap);
      const y = boardTop + r * (cardH + gap);
      if (px >= x && px <= x + cardW && py >= y && py <= y + cardH) {
        cursorIdx = idx;
        flipAt(idx);
        break;
      }
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => {
    const matchedPairs = cards.filter((c) => c.matched).length / 2;
    const secs = Math.ceil(remainingMs / 1000);
    return {
      score,
      statusText: peekTimerMs > 0 ? 'PEEK ACTIVE!' : `PAIRS ${matchedPairs}/${totalCards / 2} · MOVES ${moves} · ${secs}s`,
      gameOver,
      gameOverReason,
      victory,
    };
  };

  const getProgressState = () => ({
    cards,
    moves,
    score,
    remainingMs,
    streak,
    peekUsed,
    cursorIdx,
  });

  const restoreProgressState = (state: unknown): boolean => {
    if (!state || typeof state !== 'object') return false;
    const st = state as {
      cards?: MemoryCard[];
      moves?: number;
      score?: number;
      remainingMs?: number;
      streak?: number;
      peekUsed?: boolean;
      cursorIdx?: number;
    };
    if (!Array.isArray(st.cards) || st.cards.length !== totalCards) return false;
    cards = st.cards.map((c) => ({ ...c, flipped: Boolean(c.matched) }));
    moves = typeof st.moves === 'number' ? st.moves : 0;
    score = typeof st.score === 'number' ? st.score : 0;
    remainingMs = typeof st.remainingMs === 'number' ? st.remainingMs : remainingMs;
    streak = typeof st.streak === 'number' ? st.streak : 0;
    peekUsed = Boolean(st.peekUsed);
    cursorIdx = typeof st.cursorIdx === 'number' ? st.cursorIdx : 0;
    selectedIndices = [];
    return true;
  };

  return {
    id: 'memory-match',
    reset,
    update,
    render,
    handleAction,
    handlePointerTap,
    getSnapshot,
    getProgressState,
    restoreProgressState,
  };
}
