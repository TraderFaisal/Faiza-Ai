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

export function createPingPongEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  let twoPlayer = Boolean(options?.twoPlayer);
  const winScore = 7;

  const paddleW = 6;
  const paddleH = 34;
  const p1X = 12;
  const p2X = NOKIA_CANVAS_WIDTH - 12 - paddleW;

  let p1Y = NOKIA_CANVAS_HEIGHT / 2 - paddleH / 2;
  let p2Y = NOKIA_CANVAS_HEIGHT / 2 - paddleH / 2;

  let ballX = NOKIA_CANVAS_WIDTH / 2;
  let ballY = NOKIA_CANVAS_HEIGHT / 2;
  let ballVx = 120;
  let ballVy = 55;
  let rallyCount = 0;

  let p1Score = 0;
  let p2Score = 0;
  let serveDelayMs = 600;
  let gameOver = false;
  let gameOverReason = '';
  let victory = false;

  const held = {
    P1_UP: false,
    P1_DOWN: false,
    P2_UP: false,
    P2_DOWN: false,
  };

  const resetBall = (towardRight: boolean) => {
    ballX = NOKIA_CANVAS_WIDTH / 2;
    ballY = NOKIA_CANVAS_HEIGHT / 2;
    const baseSpeed = difficulty === 'easy' ? 115 : difficulty === 'hard' ? 162 : 138;
    const angle = (Math.random() - 0.5) * 0.9;
    ballVx = (towardRight ? 1 : -1) * Math.cos(angle) * baseSpeed;
    ballVy = Math.sin(angle) * baseSpeed;
    serveDelayMs = 550;
  };

  const reset = () => {
    p1Y = NOKIA_CANVAS_HEIGHT / 2 - paddleH / 2;
    p2Y = NOKIA_CANVAS_HEIGHT / 2 - paddleH / 2;
    p1Score = 0;
    p2Score = 0;
    rallyCount = 0;
    gameOver = false;
    gameOverReason = '';
    victory = false;
    held.P1_UP = false;
    held.P1_DOWN = false;
    held.P2_UP = false;
    held.P2_DOWN = false;
    resetBall(Math.random() < 0.5);
  };

  reset();

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.05, dtMs / 1000);

    const paddleSpeed = 148;
    if (held.P1_UP) p1Y -= paddleSpeed * dt;
    if (held.P1_DOWN) p1Y += paddleSpeed * dt;
    p1Y = Math.max(12, Math.min(NOKIA_CANVAS_HEIGHT - 12 - paddleH, p1Y));

    if (twoPlayer) {
      if (held.P2_UP) p2Y -= paddleSpeed * dt;
      if (held.P2_DOWN) p2Y += paddleSpeed * dt;
    } else {
      const aiSpeed = difficulty === 'easy' ? 86 : difficulty === 'hard' ? 148 : 114;
      const targetCenter = ballVx > 0 ? ballY : NOKIA_CANVAS_HEIGHT / 2;
      const p2Center = p2Y + paddleH / 2;
      const delta = targetCenter - p2Center;
      if (Math.abs(delta) > 3) {
        p2Y += Math.sign(delta) * Math.min(aiSpeed * dt, Math.abs(delta));
      }
    }
    p2Y = Math.max(12, Math.min(NOKIA_CANVAS_HEIGHT - 12 - paddleH, p2Y));

    if (serveDelayMs > 0) {
      serveDelayMs = Math.max(0, serveDelayMs - dtMs);
      return;
    }

    ballX += ballVx * dt;
    ballY += ballVy * dt;

    // Top & bottom rails
    if (ballY <= 12) {
      ballY = 12;
      ballVy = Math.abs(ballVy);
      nokiaAudio.playKeyBeep('wall');
    } else if (ballY >= NOKIA_CANVAS_HEIGHT - 12) {
      ballY = NOKIA_CANVAS_HEIGHT - 12;
      ballVy = -Math.abs(ballVy);
      nokiaAudio.playKeyBeep('wall');
    }

    // Left Paddle (P1)
    if (
      ballVx < 0 &&
      ballX - 3 <= p1X + paddleW &&
      ballX + 3 >= p1X &&
      ballY + 3 >= p1Y &&
      ballY - 3 <= p1Y + paddleH
    ) {
      ballX = p1X + paddleW + 3;
      const hitRel = (ballY - (p1Y + paddleH / 2)) / (paddleH / 2);
      const speed = Math.min(265, Math.hypot(ballVx, ballVy) * 1.055);
      const bounceAngle = hitRel * 0.95;
      ballVx = Math.cos(bounceAngle) * speed;
      ballVy = Math.sin(bounceAngle) * speed;
      rallyCount += 1;
      nokiaAudio.playRotate();
    }

    // Right Paddle (P2 / AI)
    if (
      ballVx > 0 &&
      ballX + 3 >= p2X &&
      ballX - 3 <= p2X + paddleW &&
      ballY + 3 >= p2Y &&
      ballY - 3 <= p2Y + paddleH
    ) {
      ballX = p2X - 3;
      const hitRel = (ballY - (p2Y + paddleH / 2)) / (paddleH / 2);
      const speed = Math.min(265, Math.hypot(ballVx, ballVy) * 1.055);
      const bounceAngle = hitRel * 0.95;
      ballVx = -Math.cos(bounceAngle) * speed;
      ballVy = Math.sin(bounceAngle) * speed;
      rallyCount += 1;
      nokiaAudio.playRotate();
    }

    // Scoring
    if (ballX < 0) {
      p2Score += 1;
      nokiaAudio.playHit();
      if (p2Score >= winScore) {
        gameOver = true;
        victory = false;
        gameOverReason = twoPlayer
          ? `P2 WINS ${p2Score}-${p1Score}`
          : `CPU WINS ${p2Score}-${p1Score}`;
        nokiaAudio.playGameOver();
        return;
      }
      resetBall(true);
    } else if (ballX > NOKIA_CANVAS_WIDTH) {
      p1Score += 1;
      nokiaAudio.playBonus();
      if (p1Score >= winScore) {
        gameOver = true;
        victory = true;
        gameOverReason = `YOU WIN ${p1Score}-${p2Score}!`;
        nokiaAudio.playLineClear(3);
        return;
      }
      resetBall(false);
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Arena rails & center net
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(4, 8, width - 8, 2);
    ctx.fillRect(4, height - 10, width - 8, 2);

    for (let y = 14; y < height - 12; y += 10) {
      ctx.fillRect(width / 2 - 1, y, 2, 5);
    }

    // Paddles
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(p1X, Math.round(p1Y), paddleW, paddleH);
    ctx.fillStyle = twoPlayer ? '#1E3A8A' : NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(p2X, Math.round(p2Y), paddleW, paddleH);

    // Ball
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(Math.round(ballX) - 3, Math.round(ballY) - 3, 6, 6);

    // Score numerals on table
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 14px monospace';
    ctx.fillText(String(p1Score), width / 2 - 34, 28);
    ctx.fillText(String(p2Score), width / 2 + 22, 28);

    ctx.font = 'bold 8px monospace';
    ctx.fillText(twoPlayer ? '2P LOCAL (1:MODE)' : '1P VS AI (1:MODE)', width / 2 - 46, height - 14);
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'UP') held.P1_UP = isPressed;
    else if (action === 'DOWN') held.P1_DOWN = isPressed;
    else if (action === 'LEFT') held.P1_UP = isPressed;
    else if (action === 'RIGHT') held.P1_DOWN = isPressed;
    else if (action === 'P2_UP') held.P2_UP = isPressed;
    else if (action === 'P2_DOWN') held.P2_DOWN = isPressed;
    else if (action === 'SECONDARY' && isPressed) {
      twoPlayer = !twoPlayer;
      nokiaAudio.playMenuBlip();
    } else if ((action === 'ACTION' || action === 'CONFIRM') && isPressed) {
      if (serveDelayMs > 0) serveDelayMs = 0;
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score: p1Score * 100 + rallyCount * 10,
    statusText: `${twoPlayer ? '2P' : '1P'} · P1 ${p1Score} - ${p2Score} ${twoPlayer ? 'P2' : 'CPU'}`,
    gameOver,
    gameOverReason,
    victory,
  });

  return {
    id: 'ping-pong',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
