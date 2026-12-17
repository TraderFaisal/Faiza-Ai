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

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  color: string;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  attached: boolean;
}

interface PowerUp {
  x: number;
  y: number;
  kind: 'wide' | 'multi' | 'laser' | 'life';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttlMs: number;
}

interface LaserBeam {
  x: number;
  y: number;
}

const BRICK_COLORS = ['#DC2626', '#D97706', '#15803D', '#1D4ED8', '#0F380F'];

const STAGE_MAPS: string[][] = [
  [
    '1111111111',
    '2222222222',
    '3333333333',
    '4444444444',
  ],
  [
    '5115555115',
    '2233443322',
    '1122552211',
    '3333..3333',
  ],
  [
    '5511551155',
    '1234554321',
    '5432112345',
    '2255..5522',
    '3333333333',
  ],
];

export function createBrickBreakerEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  const basePaddleW = difficulty === 'easy' ? 54 : difficulty === 'hard' ? 38 : 46;

  let paddleW = basePaddleW;
  let paddleX = (NOKIA_CANVAS_WIDTH - paddleW) / 2;
  const paddleY = NOKIA_CANVAS_HEIGHT - 14;
  const paddleH = 6;

  let levelIdx = 0;
  let lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
  let score = 0;
  let laserAmmo = 0;
  let wideTimerMs = 0;
  let stageBannerMs = 0;
  let gameOver = false;
  let gameOverReason = '';
  let victory = false;

  const held = { LEFT: false, RIGHT: false };
  let bricks: Brick[] = [];
  let balls: Ball[] = [];
  let powerUps: PowerUp[] = [];
  let particles: Particle[] = [];
  let lasers: LaserBeam[] = [];

  const spawnAttachedBall = () => {
    const speed = difficulty === 'easy' ? 115 : difficulty === 'hard' ? 154 : 132;
    balls = [
      {
        x: paddleX + paddleW / 2,
        y: paddleY - 4,
        vx: speed * 0.48,
        vy: -speed,
        attached: true,
      },
    ];
  };

  const buildStage = (idx: number) => {
    levelIdx = idx;
    const map = STAGE_MAPS[idx % STAGE_MAPS.length];
    bricks = [];
    const cols = map[0].length;
    const padX = 10;
    const gap = 2;
    const bw = Math.floor((NOKIA_CANVAS_WIDTH - padX * 2 - gap * (cols - 1)) / cols);
    const bh = 9;

    for (let r = 0; r < map.length; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = map[r][c];
        if (ch === '.') continue;
        const tier = Number(ch) || 1;
        bricks.push({
          x: padX + c * (bw + gap),
          y: 16 + r * (bh + gap),
          w: bw,
          h: bh,
          hp: tier === 5 ? 2 : 1,
          color: BRICK_COLORS[(tier - 1) % BRICK_COLORS.length],
        });
      }
    }

    paddleW = basePaddleW;
    wideTimerMs = 0;
    powerUps = [];
    lasers = [];
    spawnAttachedBall();
    stageBannerMs = 950;
  };

  const reset = () => {
    score = 0;
    lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
    laserAmmo = 0;
    particles = [];
    gameOver = false;
    gameOverReason = '';
    victory = false;
    held.LEFT = false;
    held.RIGHT = false;
    paddleX = (NOKIA_CANVAS_WIDTH - basePaddleW) / 2;
    buildStage(0);
  };

  reset();

  const spawnBurst = (cx: number, cy: number) => {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * 55,
        vy: Math.sin(angle) * 55,
        ttlMs: 220,
      });
    }
  };

  const damageBrick = (brick: Brick) => {
    brick.hp -= 1;
    spawnBurst(brick.x + brick.w / 2, brick.y + brick.h / 2);
    if (brick.hp <= 0) {
      score += 25;
      nokiaAudio.playEat();
      if (Math.random() < 0.22) {
        const kinds: PowerUp['kind'][] = ['wide', 'multi', 'laser', 'life'];
        powerUps.push({
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          kind: kinds[Math.floor(Math.random() * kinds.length)],
        });
      }
    } else {
      nokiaAudio.playRotate();
    }
  };

  const launchBalls = () => {
    let launched = false;
    for (const b of balls) {
      if (b.attached) {
        b.attached = false;
        launched = true;
      }
    }
    if (launched) nokiaAudio.playJump();
  };

  const fireLaser = () => {
    if (gameOver || laserAmmo <= 0) return;
    laserAmmo -= 1;
    lasers.push({ x: paddleX + 4, y: paddleY - 4 });
    lasers.push({ x: paddleX + paddleW - 4, y: paddleY - 4 });
    nokiaAudio.playLaser();
  };

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.05, dtMs / 1000);

    if (stageBannerMs > 0) stageBannerMs = Math.max(0, stageBannerMs - dtMs);
    if (wideTimerMs > 0) {
      wideTimerMs = Math.max(0, wideTimerMs - dtMs);
      if (wideTimerMs === 0) paddleW = basePaddleW;
    }

    const paddleSpeed = 168;
    if (held.LEFT) paddleX -= paddleSpeed * dt;
    if (held.RIGHT) paddleX += paddleSpeed * dt;
    paddleX = Math.max(4, Math.min(NOKIA_CANVAS_WIDTH - 4 - paddleW, paddleX));

    // Update lasers
    for (const l of lasers) {
      l.y -= 210 * dt;
      for (const brick of bricks) {
        if (
          brick.hp > 0 &&
          l.x >= brick.x &&
          l.x <= brick.x + brick.w &&
          l.y >= brick.y &&
          l.y <= brick.y + brick.h
        ) {
          damageBrick(brick);
          l.y = -20;
          break;
        }
      }
    }
    lasers = lasers.filter((l) => l.y > -10);

    // Update balls
    for (const b of balls) {
      if (b.attached) {
        b.x = paddleX + paddleW / 2;
        b.y = paddleY - 4;
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x <= 4) {
        b.x = 4;
        b.vx = Math.abs(b.vx);
      } else if (b.x >= NOKIA_CANVAS_WIDTH - 4) {
        b.x = NOKIA_CANVAS_WIDTH - 4;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y <= 4) {
        b.y = 4;
        b.vy = Math.abs(b.vy);
      }

      // Paddle bounce
      if (
        b.vy > 0 &&
        b.y + 3 >= paddleY &&
        b.y - 3 <= paddleY + paddleH &&
        b.x + 3 >= paddleX &&
        b.x - 3 <= paddleX + paddleW
      ) {
        b.y = paddleY - 3;
        const hitRel = (b.x - (paddleX + paddleW / 2)) / (paddleW / 2);
        const speed = Math.min(220, Math.hypot(b.vx, b.vy) * 1.02);
        const angle = hitRel * 1.05;
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.cos(angle) * speed;
        nokiaAudio.playRotate();
      }

      // Brick collisions
      for (const brick of bricks) {
        if (brick.hp <= 0) continue;
        if (
          b.x + 3 >= brick.x &&
          b.x - 3 <= brick.x + brick.w &&
          b.y + 3 >= brick.y &&
          b.y - 3 <= brick.y + brick.h
        ) {
          const overlapX = Math.min(
            Math.abs(b.x + 3 - brick.x),
            Math.abs(brick.x + brick.w - (b.x - 3))
          );
          const overlapY = Math.min(
            Math.abs(b.y + 3 - brick.y),
            Math.abs(brick.y + brick.h - (b.y - 3))
          );
          if (overlapX < overlapY) b.vx = -b.vx;
          else b.vy = -b.vy;
          damageBrick(brick);
          break;
        }
      }
    }

    bricks = bricks.filter((br) => br.hp > 0);
    balls = balls.filter((b) => b.y <= NOKIA_CANVAS_HEIGHT + 10);

    if (balls.length === 0) {
      lives -= 1;
      if (lives <= 0) {
        lives = 0;
        gameOver = true;
        victory = false;
        gameOverReason = 'No balls remaining!';
        nokiaAudio.playGameOver();
        return;
      }
      nokiaAudio.playHit();
      spawnAttachedBall();
    }

    // Power-ups
    for (const pu of powerUps) {
      pu.y += 64 * dt;
      if (
        pu.x + 5 >= paddleX &&
        pu.x - 5 <= paddleX + paddleW &&
        pu.y + 4 >= paddleY &&
        pu.y - 4 <= paddleY + paddleH
      ) {
        score += 40;
        nokiaAudio.playBonus();
        if (pu.kind === 'wide') {
          paddleW = Math.min(82, basePaddleW + 24);
          wideTimerMs = 10000;
        } else if (pu.kind === 'laser') {
          laserAmmo += 6;
        } else if (pu.kind === 'life') {
          lives += 1;
        } else if (pu.kind === 'multi' && balls.length < 3) {
          const src = balls[0];
          if (src) {
            balls.push({
              x: src.x,
              y: src.y,
              vx: -src.vx || 90,
              vy: src.vy || -120,
              attached: false,
            });
          }
        }
        pu.y = NOKIA_CANVAS_HEIGHT + 30;
      }
    }
    powerUps = powerUps.filter((pu) => pu.y < NOKIA_CANVAS_HEIGHT + 16);

    // Particles
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.ttlMs -= dtMs;
    }
    particles = particles.filter((pt) => pt.ttlMs > 0);

    // Stage cleared!
    if (bricks.length === 0) {
      score += 150;
      if (levelIdx + 1 >= STAGE_MAPS.length) {
        gameOver = true;
        victory = true;
        gameOverReason = 'VICTORY! ALL STAGES CLEARED';
        nokiaAudio.playLineClear(4);
      } else {
        nokiaAudio.playLineClear(3);
        buildStage(levelIdx + 1);
      }
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(br.x + 1, br.y + 1, br.w - 2, 2);
      if (br.hp > 1) {
        ctx.strokeStyle = '#9BBC0F';
        ctx.lineWidth = 1;
        ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
      }
    }

    // Power-ups
    for (const pu of powerUps) {
      const label = pu.kind === 'wide' ? 'W' : pu.kind === 'laser' ? 'L' : pu.kind === 'life' ? '+' : 'M';
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(Math.round(pu.x) - 5, Math.round(pu.y) - 4, 10, 9);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 7px monospace';
      ctx.fillText(label, Math.round(pu.x) - 2, Math.round(pu.y) + 3);
    }

    // Lasers
    ctx.fillStyle = '#B91C1C';
    for (const l of lasers) {
      ctx.fillRect(Math.round(l.x) - 1, Math.round(l.y), 2, 6);
    }

    // Particles
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    for (const pt of particles) {
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 2, 2);
    }

    // Paddle
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(Math.round(paddleX), paddleY, paddleW, paddleH);
    if (laserAmmo > 0) {
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(Math.round(paddleX) + 2, paddleY - 2, 3, 2);
      ctx.fillRect(Math.round(paddleX + paddleW) - 5, paddleY - 2, 3, 2);
    }

    // Balls
    for (const b of balls) {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.beginPath();
      ctx.arc(Math.round(b.x), Math.round(b.y), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stageBannerMs > 0) {
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(width / 2 - 44, height / 2 - 12, 88, 22);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`STAGE ${levelIdx + 1}`, width / 2 - 24, height / 2 + 3);
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'LEFT') held.LEFT = isPressed;
    else if (action === 'RIGHT') held.RIGHT = isPressed;
    else if ((action === 'UP' || action === 'ACTION' || action === 'CONFIRM') && isPressed) {
      launchBalls();
    } else if (action === 'SECONDARY' && isPressed) {
      fireLaser();
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score,
    lives,
    level: levelIdx + 1,
    statusText:
      balls.some((b) => b.attached)
        ? 'PRESS 5 / OK TO LAUNCH'
        : laserAmmo > 0
          ? `BRICKS:${bricks.length} · LASERS:${laserAmmo}`
          : `STAGE ${levelIdx + 1} · BRICKS:${bricks.length}`,
    gameOver,
    gameOverReason,
    victory,
  });

  return {
    id: 'brick-breaker',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
