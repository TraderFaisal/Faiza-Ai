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

interface EnemyCar {
  x: number;
  y: number;
  w: number;
  h: number;
  lane: number;
  kind: 'sedan' | 'truck' | 'racer';
  speedOffset: number;
  passed: boolean;
}

interface RoadPickup {
  x: number;
  y: number;
  kind: 'coin' | 'turbo';
}

const ROAD_LEFT = 46;
const ROAD_RIGHT = 206;
const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT; // 160
const LANE_COUNT = 4;
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT; // 40

export function createCarRacingEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  const carW = 18;
  const carH = 26;

  let carX = ROAD_LEFT + LANE_WIDTH * 1.5 - carW / 2;
  const carY = NOKIA_CANVAS_HEIGHT - 34;
  let score = 0;
  let lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
  let level = 1;
  let elapsedMs = 0;
  let roadScroll = 0;
  let baseSpeed = difficulty === 'easy' ? 92 : difficulty === 'hard' ? 132 : 112;
  let nitroCharge = 100;
  let nitroActiveMs = 0;
  let invulnMs = 0;
  let spawnTimerMs = 650;
  let pickupTimerMs = 2600;
  let gameOver = false;
  let gameOverReason = '';

  const held = {
    LEFT: false,
    RIGHT: false,
    UP: false,
    DOWN: false,
  };

  let traffic: EnemyCar[] = [];
  let pickups: RoadPickup[] = [];

  const reset = () => {
    carX = ROAD_LEFT + LANE_WIDTH * 1.5 - carW / 2;
    score = 0;
    lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
    level = 1;
    elapsedMs = 0;
    roadScroll = 0;
    baseSpeed = difficulty === 'easy' ? 92 : difficulty === 'hard' ? 132 : 112;
    nitroCharge = 100;
    nitroActiveMs = 0;
    invulnMs = 0;
    spawnTimerMs = 650;
    pickupTimerMs = 2400;
    gameOver = false;
    gameOverReason = '';
    held.LEFT = false;
    held.RIGHT = false;
    held.UP = false;
    held.DOWN = false;
    traffic = [];
    pickups = [];
  };

  reset();

  const spawnTrafficWave = () => {
    const lanes = [0, 1, 2, 3];
    // Shuffle lanes cleanly and never block all 4 lanes at the same height
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }
    const count = level >= 4 && Math.random() < 0.45 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const lane = lanes[i];
      const roll = Math.random();
      const kind: EnemyCar['kind'] =
        roll < 0.3 ? 'truck' : roll < 0.72 ? 'sedan' : 'racer';
      const w = kind === 'truck' ? 20 : 18;
      const h = kind === 'truck' ? 32 : 25;
      const x = ROAD_LEFT + lane * LANE_WIDTH + (LANE_WIDTH - w) / 2;
      traffic.push({
        x,
        y: -h - i * 18,
        w,
        h,
        lane,
        kind,
        speedOffset: kind === 'truck' ? -18 : kind === 'racer' ? 16 : 0,
        passed: false,
      });
    }
  };

  const triggerNitro = () => {
    if (gameOver || nitroCharge < 40 || nitroActiveMs > 0) return;
    nitroCharge = Math.max(0, nitroCharge - 50);
    nitroActiveMs = 1500;
    nokiaAudio.playBonus();
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.05, dtMs / 1000);
    elapsedMs += dtMs;

    if (invulnMs > 0) invulnMs = Math.max(0, invulnMs - dtMs);
    if (nitroActiveMs > 0) nitroActiveMs = Math.max(0, nitroActiveMs - dtMs);
    else nitroCharge = Math.min(100, nitroCharge + dt * 9);

    level = 1 + Math.floor(elapsedMs / 16000);
    const speedBonus = (level - 1) * 14;
    const throttleMult = nitroActiveMs > 0 ? 1.55 : held.UP ? 1.32 : held.DOWN ? 0.65 : 1;
    const currentSpeed = (baseSpeed + speedBonus) * throttleMult;

    roadScroll = (roadScroll + currentSpeed * dt) % 24;
    score += currentSpeed * dt * 0.08;

    // Lateral car steering
    const steerSpeed = 128;
    if (held.LEFT) carX -= steerSpeed * dt;
    if (held.RIGHT) carX += steerSpeed * dt;
    carX = Math.max(ROAD_LEFT + 3, Math.min(ROAD_RIGHT - carW - 3, carX));

    // Spawn traffic
    spawnTimerMs -= dtMs * (throttleMult > 1.2 ? 1.2 : 1);
    if (spawnTimerMs <= 0) {
      spawnTrafficWave();
      const minInterval = difficulty === 'hard' ? 480 : 620;
      spawnTimerMs = Math.max(minInterval, 1180 - level * 85);
    }

    // Spawn coins / turbo
    pickupTimerMs -= dtMs;
    if (pickupTimerMs <= 0) {
      const lane = Math.floor(Math.random() * LANE_COUNT);
      pickups.push({
        x: ROAD_LEFT + lane * LANE_WIDTH + LANE_WIDTH / 2,
        y: -12,
        kind: Math.random() < 0.72 ? 'coin' : 'turbo',
      });
      pickupTimerMs = 2400 + Math.random() * 1400;
    }

    // Update traffic and check collisions
    for (const enemy of traffic) {
      enemy.y += (currentSpeed * 0.76 + enemy.speedOffset) * dt;
      if (!enemy.passed && enemy.y > carY + carH) {
        enemy.passed = true;
        score += 15;
      }

      if (
        invulnMs === 0 &&
        carX + 2 < enemy.x + enemy.w - 2 &&
        carX + carW - 2 > enemy.x + 2 &&
        carY + 2 < enemy.y + enemy.h - 2 &&
        carY + carH - 2 > enemy.y + 2
      ) {
        lives -= 1;
        invulnMs = 1500;
        enemy.y = NOKIA_CANVAS_HEIGHT + 50;
        if (lives <= 0) {
          lives = 0;
          gameOver = true;
          const secs = Math.floor(elapsedMs / 1000);
          gameOverReason = `Crashed after ${secs}s`;
          nokiaAudio.playGameOver();
          return;
        } else {
          nokiaAudio.playHit();
        }
      }
    }
    traffic = traffic.filter((e) => e.y < NOKIA_CANVAS_HEIGHT + 40);

    // Update pickups
    for (const p of pickups) {
      p.y += currentSpeed * 0.85 * dt;
      if (Math.hypot(carX + carW / 2 - p.x, carY + carH / 2 - p.y) < 15) {
        if (p.kind === 'coin') {
          score += 50;
          nokiaAudio.playEat();
        } else {
          nitroCharge = 100;
          nitroActiveMs = 1600;
          score += 30;
          nokiaAudio.playBonus();
        }
        p.y = NOKIA_CANVAS_HEIGHT + 40;
      }
    }
    pickups = pickups.filter((p) => p.y < NOKIA_CANVAS_HEIGHT + 24);
  };

  const renderCarSprite = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    isPlayer: boolean,
    kind: 'player' | EnemyCar['kind']
  ) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.fillStyle = isPlayer ? '#0F380F' : kind === 'racer' ? '#7F1D1D' : NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(rx + 2, ry, w - 4, h);
    // Wheels
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(rx, ry + 3, 2, 6);
    ctx.fillRect(rx + w - 2, ry + 3, 2, 6);
    ctx.fillRect(rx, ry + h - 9, 2, 6);
    ctx.fillRect(rx + w - 2, ry + h - 9, 2, 6);

    // Windshield & roof highlight
    ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
    ctx.fillRect(rx + 4, ry + 5, w - 8, 5);
    if (isPlayer) {
      ctx.fillStyle = '#9BBC0F';
      ctx.fillRect(rx + w / 2 - 1, ry + 12, 2, h - 16);
    } else if (kind === 'truck') {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
      ctx.fillRect(rx + 4, ry + 12, w - 8, h - 15);
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Roadside shoulders & scrolling grass markers
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(0, 0, ROAD_LEFT, height);
    ctx.fillRect(ROAD_RIGHT, 0, width - ROAD_RIGHT, height);

    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(ROAD_LEFT - 2, 0, 2, height);
    ctx.fillRect(ROAD_RIGHT, 0, 2, height);

    // Roadside pixel posts
    for (let y = Math.floor(roadScroll) - 24; y < height; y += 24) {
      ctx.fillRect(ROAD_LEFT - 8, y, 4, 8);
      ctx.fillRect(ROAD_RIGHT + 4, y, 4, 8);
    }

    // Highway lane dividers
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const lx = ROAD_LEFT + lane * LANE_WIDTH;
      for (let y = Math.floor(roadScroll) - 24; y < height; y += 24) {
        ctx.fillRect(lx - 1, y, 2, 12);
      }
    }

    // Pickups
    for (const p of pickups) {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.fillRect(px - 2, py - 2, 4, 4);
      if (p.kind === 'turbo') {
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(px - 1, py - 3, 2, 6);
      }
    }

    // Traffic
    for (const e of traffic) {
      renderCarSprite(ctx, e.x, e.y, e.w, e.h, false, e.kind);
    }

    // Player Car
    if (invulnMs === 0 || Math.floor(invulnMs / 80) % 2 === 0) {
      renderCarSprite(ctx, carX, carY, carW, carH, true, 'player');
      if (nitroActiveMs > 0) {
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(Math.round(carX + 5), carY + carH, 3, 5);
        ctx.fillRect(Math.round(carX + carW - 8), carY + carH, 3, 5);
      }
    }

    // Side HUD panel (Time + Nitro)
    const secs = Math.floor(elapsedMs / 1000);
    ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
    ctx.fillRect(3, 6, 36, 44);
    ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(3, 6, 36, 44);
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 8px monospace';
    ctx.fillText('TIME', 6, 15);
    ctx.fillText(`${secs}s`, 6, 25);
    ctx.fillText('NITRO', 6, 37);
    ctx.fillRect(6, 41, Math.round((nitroCharge / 100) * 30), 5);
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'LEFT') held.LEFT = isPressed;
    else if (action === 'RIGHT') held.RIGHT = isPressed;
    else if (action === 'UP') held.UP = isPressed;
    else if (action === 'DOWN') held.DOWN = isPressed;
    else if ((action === 'ACTION' || action === 'SECONDARY' || action === 'CONFIRM') && isPressed) {
      triggerNitro();
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => {
    const secs = Math.floor(elapsedMs / 1000);
    return {
      score: Math.floor(score),
      lives,
      level,
      statusText: nitroActiveMs > 0 ? 'TURBO BOOST!' : `TIME ${secs}s · NITRO ${Math.floor(nitroCharge)}%`,
      gameOver,
      gameOverReason,
    };
  };

  return {
    id: 'car-racing',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
