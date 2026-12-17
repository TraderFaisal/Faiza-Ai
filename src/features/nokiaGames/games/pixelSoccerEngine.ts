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

interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
}

const GOAL_TOP = 54;
const GOAL_BOTTOM = 114;
const PITCH_LEFT = 12;
const PITCH_RIGHT = NOKIA_CANVAS_WIDTH - 12;
const PITCH_TOP = 10;
const PITCH_BOTTOM = NOKIA_CANVAS_HEIGHT - 10;

export function createPixelSoccerEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  const matchDurationMs = 90_000;

  let you: PlayerEntity = { x: 86, y: 84, vx: 0, vy: 0, facingX: 1, facingY: 0 };
  let mate: PlayerEntity = { x: 112, y: 46, vx: 0, vy: 0, facingX: 1, facingY: 0 };
  let cpuStriker: PlayerEntity = { x: 166, y: 84, vx: 0, vy: 0, facingX: -1, facingY: 0 };
  let cpuKeeper: PlayerEntity = { x: PITCH_RIGHT - 10, y: 84, vx: 0, vy: 0, facingX: -1, facingY: 0 };

  let ballX = NOKIA_CANVAS_WIDTH / 2;
  let ballY = NOKIA_CANVAS_HEIGHT / 2;
  let ballVx = 0;
  let ballVy = 0;

  let playerGoals = 0;
  let cpuGoals = 0;
  let remainingMs = matchDurationMs;
  let goalBannerMs = 0;
  let goalBannerText = '';
  let gameOver = false;
  let gameOverReason = '';
  let victory = false;
  let dashCooldownMs = 0;

  const held = {
    UP: false,
    DOWN: false,
    LEFT: false,
    RIGHT: false,
  };

  const resetPositions = () => {
    you = { x: 92, y: 84, vx: 0, vy: 0, facingX: 1, facingY: 0 };
    mate = { x: 120, y: 44, vx: 0, vy: 0, facingX: 1, facingY: 0 };
    cpuStriker = { x: 160, y: 84, vx: 0, vy: 0, facingX: -1, facingY: 0 };
    cpuKeeper = { x: PITCH_RIGHT - 9, y: 84, vx: 0, vy: 0, facingX: -1, facingY: 0 };
    ballX = NOKIA_CANVAS_WIDTH / 2;
    ballY = NOKIA_CANVAS_HEIGHT / 2;
    ballVx = 0;
    ballVy = 0;
  };

  const reset = () => {
    playerGoals = 0;
    cpuGoals = 0;
    remainingMs = matchDurationMs;
    goalBannerMs = 0;
    goalBannerText = '';
    gameOver = false;
    gameOverReason = '';
    victory = false;
    dashCooldownMs = 0;
    held.UP = false;
    held.DOWN = false;
    held.LEFT = false;
    held.RIGHT = false;
    resetPositions();
  };

  reset();

  const kickBall = (fromX: number, fromY: number, dirX: number, dirY: number, power: number) => {
    const dist = Math.hypot(ballX - fromX, ballY - fromY);
    if (dist > 17) return false;
    const len = Math.hypot(dirX, dirY) || 1;
    ballVx = (dirX / len) * power;
    ballVy = (dirY / len) * power;
    nokiaAudio.playJump();
    return true;
  };

  const performShoot = () => {
    if (gameOver || goalBannerMs > 0) return;
    const dx = held.RIGHT ? 1 : held.LEFT ? -0.4 : 1;
    const dy = held.UP ? -0.55 : held.DOWN ? 0.55 : (84 - ballY) * 0.012;
    if (!kickBall(you.x, you.y, dx, dy, 215)) {
      // Sprint dash toward ball if out of reach
      if (dashCooldownMs <= 0) {
        const toBallX = ballX - you.x;
        const toBallY = ballY - you.y;
        const len = Math.hypot(toBallX, toBallY) || 1;
        you.vx = (toBallX / len) * 145;
        you.vy = (toBallY / len) * 145;
        dashCooldownMs = 450;
        nokiaAudio.playKeyBeep('dash');
      }
    }
  };

  const performPass = () => {
    if (gameOver || goalBannerMs > 0) return;
    const toMateX = mate.x - ballX;
    const toMateY = mate.y - ballY;
    if (!kickBall(you.x, you.y, toMateX, toMateY, 155)) {
      // If teammate has ball nearby, switch control to teammate
      if (Math.hypot(mate.x - ballX, mate.y - ballY) < 28) {
        const temp = { ...you };
        you = { ...mate };
        mate = temp;
        nokiaAudio.playMenuBlip();
      }
    }
  };

  const clampPlayer = (p: PlayerEntity) => {
    p.x = Math.max(PITCH_LEFT + 5, Math.min(PITCH_RIGHT - 5, p.x));
    p.y = Math.max(PITCH_TOP + 5, Math.min(PITCH_BOTTOM - 5, p.y));
  };

  const collideWithBall = (p: PlayerEntity, dribbleBoost: number) => {
    const dx = ballX - p.x;
    const dy = ballY - p.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 9;
    if (dist > 0 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      ballX = p.x + nx * minDist;
      ballY = p.y + ny * minDist;
      ballVx = nx * dribbleBoost + p.vx * 0.65;
      ballVy = ny * dribbleBoost + p.vy * 0.65;
      nokiaAudio.playKeyBeep('dribble');
    }
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.05, dtMs / 1000);

    if (dashCooldownMs > 0) dashCooldownMs = Math.max(0, dashCooldownMs - dtMs);

    if (goalBannerMs > 0) {
      goalBannerMs = Math.max(0, goalBannerMs - dtMs);
      if (goalBannerMs === 0) {
        resetPositions();
      }
      return;
    }

    remainingMs = Math.max(0, remainingMs - dtMs);
    if (remainingMs === 0) {
      gameOver = true;
      victory = playerGoals > cpuGoals;
      if (playerGoals > cpuGoals) {
        gameOverReason = `FULL TIME: WIN ${playerGoals}-${cpuGoals}`;
        nokiaAudio.playLineClear(3);
      } else if (playerGoals === cpuGoals) {
        gameOverReason = `FULL TIME: DRAW ${playerGoals}-${cpuGoals}`;
        nokiaAudio.playBonus();
      } else {
        gameOverReason = `FULL TIME: LOST ${playerGoals}-${cpuGoals}`;
        nokiaAudio.playGameOver();
      }
      return;
    }

    // Move Player
    const playerSpeed = 88;
    const inputX = (held.RIGHT ? 1 : 0) - (held.LEFT ? 1 : 0);
    const inputY = (held.DOWN ? 1 : 0) - (held.UP ? 1 : 0);
    if (inputX !== 0 || inputY !== 0) {
      const len = Math.hypot(inputX, inputY);
      you.vx = (inputX / len) * playerSpeed;
      you.vy = (inputY / len) * playerSpeed;
      you.facingX = inputX / len;
      you.facingY = inputY / len;
    } else {
      you.vx *= 0.78;
      you.vy *= 0.78;
    }
    you.x += you.vx * dt;
    you.y += you.vy * dt;
    clampPlayer(you);

    // Move Teammate AI (supports forward flank & shoots if open near ball)
    const mateTargetX = Math.min(PITCH_RIGHT - 36, Math.max(60, ballX + 26));
    const mateTargetY = ballY < 84 ? 116 : 48;
    const mdx = mateTargetX - mate.x;
    const mdy = mateTargetY - mate.y;
    const mDist = Math.hypot(mdx, mdy) || 1;
    if (mDist > 4) {
      mate.vx = (mdx / mDist) * 58;
      mate.vy = (mdy / mDist) * 58;
      mate.x += mate.vx * dt;
      mate.y += mate.vy * dt;
    }
    clampPlayer(mate);
    if (Math.hypot(mate.x - ballX, mate.y - ballY) < 12 && ballX > 140) {
      kickBall(mate.x, mate.y, PITCH_RIGHT - ballX, 84 - ballY, 195);
    }

    // CPU Striker AI
    const cpuSpeed = difficulty === 'easy' ? 54 : difficulty === 'hard' ? 84 : 68;
    const cdx = ballX - cpuStriker.x;
    const cdy = ballY - cpuStriker.y;
    const cDist = Math.hypot(cdx, cdy) || 1;
    cpuStriker.vx = (cdx / cDist) * cpuSpeed;
    cpuStriker.vy = (cdy / cDist) * cpuSpeed;
    cpuStriker.x += cpuStriker.vx * dt;
    cpuStriker.y += cpuStriker.vy * dt;
    clampPlayer(cpuStriker);
    if (Math.hypot(cpuStriker.x - ballX, cpuStriker.y - ballY) < 12 && cpuStriker.x > ballX) {
      const shotPower = difficulty === 'hard' ? 195 : 165;
      kickBall(cpuStriker.x, cpuStriker.y, PITCH_LEFT - ballX, 84 - ballY, shotPower);
    }

    // CPU Goalkeeper AI
    const gkSpeed = difficulty === 'easy' ? 42 : difficulty === 'hard' ? 74 : 58;
    const desiredGkY = Math.max(GOAL_TOP + 6, Math.min(GOAL_BOTTOM - 6, ballY));
    const gkDy = desiredGkY - cpuKeeper.y;
    cpuKeeper.vy = Math.sign(gkDy) * Math.min(gkSpeed, Math.abs(gkDy) * 4);
    cpuKeeper.y += cpuKeeper.vy * dt;
    if (Math.hypot(cpuKeeper.x - ballX, cpuKeeper.y - ballY) < 12) {
      kickBall(cpuKeeper.x, cpuKeeper.y, -1, (Math.random() - 0.5) * 0.7, 175);
    }

    // Collisions
    collideWithBall(you, 66);
    collideWithBall(mate, 56);
    collideWithBall(cpuStriker, 58);

    // Ball motion + grass friction
    ballX += ballVx * dt;
    ballY += ballVy * dt;
    ballVx *= Math.pow(0.982, dt * 60);
    ballVy *= Math.pow(0.982, dt * 60);

    // Top & Bottom pitch walls
    if (ballY < PITCH_TOP + 4) {
      ballY = PITCH_TOP + 4;
      ballVy = Math.abs(ballVy) * 0.85;
    } else if (ballY > PITCH_BOTTOM - 4) {
      ballY = PITCH_BOTTOM - 4;
      ballVy = -Math.abs(ballVy) * 0.85;
    }

    // Left Goal (CPU scores) or left touchline
    const inGoalMouth = ballY >= GOAL_TOP && ballY <= GOAL_BOTTOM;
    if (ballX <= PITCH_LEFT) {
      if (inGoalMouth) {
        cpuGoals += 1;
        goalBannerMs = 1250;
        goalBannerText = 'CPU GOAL!';
        nokiaAudio.playHit();
        return;
      }
      ballX = PITCH_LEFT + 4;
      ballVx = Math.abs(ballVx) * 0.85;
    } else if (ballX >= PITCH_RIGHT) {
      if (inGoalMouth) {
        playerGoals += 1;
        goalBannerMs = 1250;
        goalBannerText = 'GOAL! YOU SCORED!';
        nokiaAudio.playBonus();
        return;
      }
      ballX = PITCH_RIGHT - 4;
      ballVx = -Math.abs(ballVx) * 0.85;
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Pitch stripes & perimeter markings
    ctx.fillStyle = NOKIA_LCD_COLORS.screenLight;
    for (let x = PITCH_LEFT; x < PITCH_RIGHT; x += 28) {
      ctx.fillRect(x, PITCH_TOP, 14, PITCH_BOTTOM - PITCH_TOP);
    }

    ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT - PITCH_LEFT, PITCH_BOTTOM - PITCH_TOP);

    // Center line & circle
    ctx.beginPath();
    ctx.moveTo(width / 2, PITCH_TOP);
    ctx.lineTo(width / 2, PITCH_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Goal areas & Goal frames
    ctx.strokeRect(PITCH_LEFT, GOAL_TOP - 8, 22, GOAL_BOTTOM - GOAL_TOP + 16);
    ctx.strokeRect(PITCH_RIGHT - 22, GOAL_TOP - 8, 22, GOAL_BOTTOM - GOAL_TOP + 16);

    ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(2, GOAL_TOP, PITCH_LEFT - 2, GOAL_BOTTOM - GOAL_TOP);
    ctx.fillRect(PITCH_RIGHT, GOAL_TOP, width - PITCH_RIGHT - 2, GOAL_BOTTOM - GOAL_TOP);

    // Draw players: YOU (solid filled + head dot), Mate (solid square), CPU (outlined + dark core)
    const drawFootballer = (p: PlayerEntity, team: 'you' | 'mate' | 'cpu' | 'gk') => {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      if (team === 'you') {
        ctx.fillStyle = '#0F380F';
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.fillStyle = '#9BBC0F';
        ctx.fillRect(px - 2, py - 5, 4, 2);
        // Active selector arrow
        ctx.fillStyle = '#0F380F';
        ctx.fillRect(px - 1, py - 9, 2, 2);
      } else if (team === 'mate') {
        ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
        ctx.lineWidth = 1;
        ctx.strokeRect(px - 4, py - 4, 8, 8);
      } else {
        ctx.fillStyle = team === 'gk' ? '#7F1D1D' : '#1E293B';
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    };

    drawFootballer(you, 'you');
    drawFootballer(mate, 'mate');
    drawFootballer(cpuStriker, 'cpu');
    drawFootballer(cpuKeeper, 'gk');

    // Soccer Ball
    ctx.fillStyle = '#0F380F';
    ctx.beginPath();
    ctx.arc(Math.round(ballX), Math.round(ballY), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.round(ballX) - 2, Math.round(ballY) - 2, 2, 2);

    // Top Scoreboard & Match Clock
    const secs = Math.ceil(remainingMs / 1000);
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(width / 2 - 46, 0, 92, 11);
    ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`YOU ${playerGoals}-${cpuGoals} CPU  ${secs}s`, width / 2 - 42, 8);

    if (goalBannerMs > 0) {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(width / 2 - 66, height / 2 - 12, 132, 22);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(goalBannerText, width / 2 - 54, height / 2 + 3);
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'UP') held.UP = isPressed;
    else if (action === 'DOWN') held.DOWN = isPressed;
    else if (action === 'LEFT') held.LEFT = isPressed;
    else if (action === 'RIGHT') held.RIGHT = isPressed;
    else if ((action === 'ACTION' || action === 'CONFIRM') && isPressed) performShoot();
    else if (action === 'SECONDARY' && isPressed) performPass();
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => {
    const secs = Math.ceil(remainingMs / 1000);
    return {
      score: Math.max(0, playerGoals * 100 + Math.max(0, playerGoals - cpuGoals) * 50),
      statusText: `YOU ${playerGoals} - ${cpuGoals} CPU · ${secs}s LEFT`,
      gameOver,
      gameOverReason,
      victory,
    };
  };

  return {
    id: 'pixel-soccer',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
