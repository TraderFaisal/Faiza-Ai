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

const TILE = 12;

// 14 rows high (14 * 12 = 168px)
const LEVELS: string[][] = [
  [
    '##############################################',
    '#............................................#',
    '#...............O...............O............#',
    '#............................................#',
    '#.........###..........###...................#',
    '#.......................................O....#',
    '#....O.............C.........................#',
    '#..............B.......###...........###.....#',
    '#.....####................L..................#',
    '#..........................................E.#',
    '#.............^^^......^^^........^^^.....####',
    '#..S.........................................#',
    '##############################################',
    '##############################################',
  ],
  [
    '####################################################',
    '#..................................................#',
    '#.......O...............O.............O............#',
    '#..................................................#',
    '#.....#####...........#####......................O.#',
    '#...................................#####..........#',
    '#..............C...........M.......................#',
    '#.........B..........###..................###......#',
    '#...###..........................................E.#',
    '#..............O.............L........B.........####',
    '#............^^^^^^........^^^^^^......^^^^^^......#',
    '#..S...............................................#',
    '####################################################',
    '####################################################',
  ],
  [
    '########################################################',
    '#......................................................#',
    '#.....O............O............O.............O........#',
    '#......................................................#',
    '#...#####........#####........#####.........#####......#',
    '#......................................................#',
    '#..........B..........C...............M................#',
    '#.....................###........###..........###....E.#',
    '#.......###....O....................................####',
    '#.........................B...............L............#',
    '#......^^^^.....^^^^^^^......^^^^^^....^^^^^^..........#',
    '#..S...................................................#',
    '########################################################',
    '########################################################',
  ],
];

interface RingObj {
  tx: number;
  ty: number;
  collected: boolean;
}

interface MovingSpike {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  vx: number;
}

export function createBounceEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  let levelIdx = 0;
  let score = 0;
  let lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
  let gameOver = false;
  let gameOverReason = '';

  let grid: string[][] = [];
  let rings: RingObj[] = [];
  let movingSpikes: MovingSpike[] = [];
  let exitTile: { tx: number; ty: number } = { tx: 42, ty: 9 };
  let spawnX = 36;
  let spawnY = 128;

  // Ball physics
  const radius = 5;
  let ballX = 36;
  let ballY = 128;
  let vx = 0;
  let vy = 0;
  let grounded = false;
  let coyoteMs = 0;
  let jumpBufferMs = 0;
  let invulnMs = 0;
  let stageBannerMs = 0;
  let cameraX = 0;

  const held = {
    LEFT: false,
    RIGHT: false,
    JUMP: false,
  };

  const loadLevel = (idx: number) => {
    levelIdx = idx;
    const raw = LEVELS[idx % LEVELS.length];
    grid = raw.map((row) => row.split(''));
    rings = [];
    movingSpikes = [];
    spawnX = 36;
    spawnY = 128;
    exitTile = { tx: raw[0].length - 3, ty: 9 };

    for (let ty = 0; ty < grid.length; ty++) {
      for (let tx = 0; tx < grid[ty].length; tx++) {
        const ch = grid[ty][tx];
        if (ch === 'S') {
          spawnX = tx * TILE + TILE / 2;
          spawnY = ty * TILE + TILE / 2;
          grid[ty][tx] = '.';
        } else if (ch === 'O') {
          rings.push({ tx, ty, collected: false });
          grid[ty][tx] = '.';
        } else if (ch === 'M') {
          movingSpikes.push({
            x: tx * TILE,
            y: ty * TILE,
            minX: Math.max(TILE, (tx - 3) * TILE),
            maxX: Math.min((grid[ty].length - 2) * TILE, (tx + 3) * TILE),
            vx: 44 + Math.min(30, idx * 8),
          });
          grid[ty][tx] = '.';
        } else if (ch === 'E') {
          exitTile = { tx, ty };
        }
      }
    }

    ballX = spawnX;
    ballY = spawnY;
    vx = 0;
    vy = 0;
    grounded = false;
    coyoteMs = 0;
    jumpBufferMs = 0;
    cameraX = 0;
    stageBannerMs = 1100;
  };

  const reset = () => {
    score = 0;
    lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
    gameOver = false;
    gameOverReason = '';
    invulnMs = 0;
    held.LEFT = false;
    held.RIGHT = false;
    held.JUMP = false;
    loadLevel(0);
  };

  reset();

  const isSolidAtTile = (tx: number, ty: number): boolean => {
    if (ty < 0 || ty >= grid.length) return true;
    if (tx < 0 || tx >= grid[0].length) return true;
    const ch = grid[ty][tx];
    return ch === '#' || ch === 'B';
  };

  const tileAt = (tx: number, ty: number): string => {
    if (ty < 0 || ty >= grid.length || tx < 0 || tx >= grid[0].length) return '#';
    return grid[ty][tx];
  };

  const hurtBall = () => {
    if (invulnMs > 0 || gameOver) return;
    lives -= 1;
    if (lives <= 0) {
      lives = 0;
      gameOver = true;
      gameOverReason = `Out of lives on Stage ${levelIdx + 1}`;
      nokiaAudio.playGameOver();
    } else {
      nokiaAudio.playHit();
      ballX = spawnX;
      ballY = spawnY;
      vx = 0;
      vy = 0;
      invulnMs = 1200;
    }
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.032, dtMs / 1000);
    if (invulnMs > 0) invulnMs = Math.max(0, invulnMs - dtMs);
    if (stageBannerMs > 0) stageBannerMs = Math.max(0, stageBannerMs - dtMs);
    if (coyoteMs > 0) coyoteMs = Math.max(0, coyoteMs - dtMs);
    if (jumpBufferMs > 0) jumpBufferMs = Math.max(0, jumpBufferMs - dtMs);

    // Moving hazard blocks
    for (const ms of movingSpikes) {
      ms.x += ms.vx * dt;
      if (ms.x <= ms.minX) {
        ms.x = ms.minX;
        ms.vx = Math.abs(ms.vx);
      } else if (ms.x >= ms.maxX) {
        ms.x = ms.maxX;
        ms.vx = -Math.abs(ms.vx);
      }
    }

    // Horizontal acceleration
    const targetVx = (held.RIGHT ? 1 : 0) * 108 - (held.LEFT ? 1 : 0) * 108;
    const accel = grounded ? 680 : 480;
    if (vx < targetVx) vx = Math.min(targetVx, vx + accel * dt);
    else if (vx > targetVx) vx = Math.max(targetVx, vx - accel * dt);

    // Gravity
    vy = Math.min(265, vy + 490 * dt);

    // Jump trigger (coyote time + buffer)
    if ((jumpBufferMs > 0 || held.JUMP) && (grounded || coyoteMs > 0)) {
      vy = -196;
      grounded = false;
      coyoteMs = 0;
      jumpBufferMs = 0;
      nokiaAudio.playJump();
    }

    // Move X + resolve horizontal collisions
    ballX += vx * dt;
    const leftT = Math.floor((ballX - radius) / TILE);
    const rightT = Math.floor((ballX + radius) / TILE);
    const topT = Math.floor((ballY - radius + 1) / TILE);
    const botT = Math.floor((ballY + radius - 1) / TILE);

    for (let ty = topT; ty <= botT; ty++) {
      for (let tx = leftT; tx <= rightT; tx++) {
        if (isSolidAtTile(tx, ty)) {
          if (vx > 0) ballX = tx * TILE - radius - 0.01;
          else if (vx < 0) ballX = (tx + 1) * TILE + radius + 0.01;
          vx = 0;
        }
      }
    }

    // Move Y + resolve vertical collisions
    ballY += vy * dt;
    const leftTY = Math.floor((ballX - radius + 1) / TILE);
    const rightTY = Math.floor((ballX + radius - 1) / TILE);
    const topTY = Math.floor((ballY - radius) / TILE);
    const botTY = Math.floor((ballY + radius) / TILE);

    let landedOnBooster = false;
    let touchedGround = false;

    for (let ty = topTY; ty <= botTY; ty++) {
      for (let tx = leftTY; tx <= rightTY; tx++) {
        const ch = tileAt(tx, ty);
        if (ch === '#' || ch === 'B') {
          if (vy > 0) {
            ballY = ty * TILE - radius - 0.01;
            if (ch === 'B') {
              landedOnBooster = true;
            } else {
              touchedGround = true;
            }
          } else if (vy < 0) {
            ballY = (ty + 1) * TILE + radius + 0.01;
            vy = 0;
          }
        }
      }
    }

    if (landedOnBooster) {
      vy = -268;
      grounded = false;
      nokiaAudio.playBonus();
    } else if (touchedGround) {
      if (vy > 95 && !held.JUMP) {
        // Gentle classic Bounce rebound
        vy = -vy * 0.36;
        grounded = true;
      } else {
        vy = 0;
        grounded = true;
      }
      coyoteMs = 95;
    } else {
      grounded = false;
    }

    // Tile pickups & hazards
    const centerTX = Math.floor(ballX / TILE);
    const centerTY = Math.floor(ballY / TILE);
    for (let ty = centerTY - 1; ty <= centerTY + 1; ty++) {
      for (let tx = centerTX - 1; tx <= centerTX + 1; tx++) {
        const ch = tileAt(tx, ty);
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        const dist = Math.hypot(ballX - cx, ballY - cy);
        if (ch === '^' && dist < radius + 4) {
          hurtBall();
          return;
        }
        if (ch === 'C' && dist < radius + 5) {
          grid[ty][tx] = '.';
          spawnX = cx;
          spawnY = cy;
          score += 25;
          nokiaAudio.playEat();
        }
        if (ch === 'L' && dist < radius + 5) {
          grid[ty][tx] = '.';
          lives = Math.min(5, lives + 1);
          score += 40;
          nokiaAudio.playBonus();
        }
      }
    }

    // Moving spike collision
    for (const ms of movingSpikes) {
      if (
        ballX + radius > ms.x + 2 &&
        ballX - radius < ms.x + TILE - 2 &&
        ballY + radius > ms.y + 2 &&
        ballY - radius < ms.y + TILE - 2
      ) {
        hurtBall();
        return;
      }
    }

    // Collectible Rings
    for (const ring of rings) {
      if (ring.collected) continue;
      const rx = ring.tx * TILE + TILE / 2;
      const ry = ring.ty * TILE + TILE / 2;
      if (Math.hypot(ballX - rx, ballY - ry) < radius + 6) {
        ring.collected = true;
        score += 50;
        nokiaAudio.playBonus();
      }
    }

    // Exit Gate when all rings are collected
    const allCollected = rings.every((r) => r.collected);
    if (allCollected) {
      const ex = exitTile.tx * TILE + TILE / 2;
      const ey = exitTile.ty * TILE + TILE / 2;
      if (Math.hypot(ballX - ex, ballY - ey) < radius + 7) {
        score += 200;
        nokiaAudio.playLineClear(3);
        loadLevel(levelIdx + 1);
        return;
      }
    }

    // Camera scroll
    const levelPixelWidth = grid[0].length * TILE;
    const targetCam = Math.max(
      0,
      Math.min(levelPixelWidth - NOKIA_CANVAS_WIDTH, ballX - NOKIA_CANVAS_WIDTH * 0.42)
    );
    cameraX += (targetCam - cameraX) * Math.min(1, dt * 8);
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);
    const cam = Math.round(cameraX);
    const startCol = Math.max(0, Math.floor(cam / TILE));
    const endCol = Math.min(grid[0].length - 1, Math.ceil((cam + width) / TILE));
    const allRingsCollected = rings.every((r) => r.collected);

    for (let ty = 0; ty < grid.length; ty++) {
      for (let tx = startCol; tx <= endCol; tx++) {
        const ch = grid[ty][tx];
        const px = tx * TILE - cam;
        const py = ty * TILE;

        if (ch === '#') {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
          ctx.fillRect(px + 1, py + 5, TILE - 2, 1);
          ctx.fillRect(px + 5, py + 1, 1, 4);
          ctx.fillRect(px + 10, py + 6, 1, 5);
        } else if (ch === 'B') {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(px, py + 4, TILE, TILE - 4);
          ctx.fillRect(px + 2, py + 1, TILE - 4, 2);
          ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
          ctx.fillRect(px + 3, py + 6, TILE - 6, 2);
        } else if (ch === '^') {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(px + 1, py + 9, TILE - 2, 3);
          ctx.fillRect(px + 3, py + 5, 6, 4);
          ctx.fillRect(px + 5, py + 2, 2, 3);
        } else if (ch === 'C') {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(px + 4, py + 2, 4, 8);
          ctx.fillRect(px + 2, py + 4, 8, 4);
        } else if (ch === 'L') {
          ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
          ctx.fillRect(px + 2, py + 3, 3, 3);
          ctx.fillRect(px + 7, py + 3, 3, 3);
          ctx.fillRect(px + 2, py + 5, 8, 3);
          ctx.fillRect(px + 4, py + 8, 4, 2);
        } else if (ch === 'E') {
          ctx.fillStyle = allRingsCollected ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
          ctx.fillRect(px + 1, py, TILE - 2, TILE);
          ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
          ctx.fillRect(px + 3, py + 2, TILE - 6, TILE - 3);
          if (allRingsCollected && Math.floor(Date.now() / 220) % 2 === 0) {
            ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
            ctx.fillRect(px + 5, py + 4, 2, 5);
          }
        }
      }
    }

    // Draw Rings
    for (const r of rings) {
      const rx = r.tx * TILE - cam;
      const ry = r.ty * TILE;
      if (rx < -TILE || rx > width) continue;
      ctx.strokeStyle = r.collected ? NOKIA_LCD_COLORS.pixelMid : NOKIA_LCD_COLORS.pixelDark;
      ctx.lineWidth = r.collected ? 1 : 2;
      ctx.strokeRect(rx + 2, ry + 1, TILE - 4, TILE - 2);
    }

    // Draw Moving Spikes
    for (const ms of movingSpikes) {
      const mx = Math.round(ms.x - cam);
      const my = Math.round(ms.y);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(mx + 2, my + 2, TILE - 4, TILE - 4);
      ctx.fillRect(mx, my + 5, TILE, 2);
      ctx.fillRect(mx + 5, my, 2, TILE);
    }

    // Draw Red Bouncing Ball (iconic Nokia Bounce red ball with crisp dark rim & pixel highlight)
    if (invulnMs === 0 || Math.floor(invulnMs / 80) % 2 === 0) {
      const bx = Math.round(ballX - cam);
      const by = Math.round(ballY);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.beginPath();
      ctx.arc(bx, by, radius + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C82828';
      ctx.beginPath();
      ctx.arc(bx, by, radius - 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF9090';
      ctx.fillRect(bx - 2, by - 2, 2, 2);
    }

    // Stage banner / Rings remaining overlay
    const remaining = rings.filter((r) => !r.collected).length;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`RINGS:${remaining}`, 4, 10);
    ctx.fillText(`STG:${levelIdx + 1}`, width - 38, 10);

    if (stageBannerMs > 0) {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(width / 2 - 44, height / 2 - 12, 88, 20);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`STAGE ${levelIdx + 1}`, width / 2 - 24, height / 2 + 2);
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'LEFT') held.LEFT = isPressed;
    else if (action === 'RIGHT') held.RIGHT = isPressed;
    else if (action === 'UP' || action === 'ACTION' || action === 'CONFIRM') {
      held.JUMP = isPressed;
      if (isPressed) jumpBufferMs = 120;
    }
  };

  const remainingRings = rings.filter((r) => !r.collected).length;
  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score,
    lives,
    level: levelIdx + 1,
    statusText: remainingRings === 0 ? 'GO TO EXIT!' : `RINGS LEFT: ${remainingRings}`,
    gameOver,
    gameOverReason,
  });

  return {
    id: 'bounce',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
