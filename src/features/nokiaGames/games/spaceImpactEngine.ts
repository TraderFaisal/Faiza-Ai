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

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'laser' | 'missile' | 'enemy';
  active: boolean;
}

interface Enemy {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: 'scout' | 'sine' | 'saucer' | 'boss';
  ageMs: number;
  vx: number;
  vy: number;
  shootCooldownMs: number;
}

interface Pickup {
  x: number;
  y: number;
  kind: 'missile' | 'heart';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttlMs: number;
}

export function createSpaceImpactEngine(options?: NokiaEngineOptions): NokiaGameEngine {
  const difficulty = options?.difficulty ?? 'normal';
  let shipX = 24;
  let shipY = 78;
  const shipW = 16;
  const shipH = 10;

  let lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
  let missiles = 3;
  let score = 0;
  let stage = 1;
  let killsInStage = 0;
  let invulnMs = 0;
  let fireCooldownMs = 0;
  let spawnCooldownMs = 650;
  let gameOver = false;
  let gameOverReason = '';

  const held = {
    UP: false,
    DOWN: false,
    LEFT: false,
    RIGHT: false,
    ACTION: false,
  };

  let stars: Array<{ x: number; y: number; speed: number }> = [];
  let bullets: Bullet[] = [];
  let enemies: Enemy[] = [];
  let pickups: Pickup[] = [];
  let particles: Particle[] = [];

  const initStars = () => {
    stars = Array.from({ length: 24 }, (_, idx) => ({
      x: (idx * 37) % NOKIA_CANVAS_WIDTH,
      y: 8 + ((idx * 53) % (NOKIA_CANVAS_HEIGHT - 16)),
      speed: 25 + (idx % 3) * 20,
    }));
  };

  const reset = () => {
    shipX = 24;
    shipY = 78;
    lives = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : 3;
    missiles = 3;
    score = 0;
    stage = 1;
    killsInStage = 0;
    invulnMs = 0;
    fireCooldownMs = 0;
    spawnCooldownMs = 600;
    gameOver = false;
    gameOverReason = '';
    held.UP = false;
    held.DOWN = false;
    held.LEFT = false;
    held.RIGHT = false;
    held.ACTION = false;
    bullets = [];
    enemies = [];
    pickups = [];
    particles = [];
    initStars();
  };

  reset();

  const spawnExplosion = (cx: number, cy: number, count = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const spd = 40 + Math.random() * 55;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        ttlMs: 260 + Math.random() * 140,
      });
    }
  };

  const fireLaser = () => {
    if (gameOver || fireCooldownMs > 0) return;
    fireCooldownMs = 155;
    bullets.push({
      x: shipX + shipW,
      y: shipY + Math.floor(shipH / 2),
      vx: 250,
      vy: 0,
      kind: 'laser',
      active: true,
    });
    nokiaAudio.playLaser();
  };

  const fireMissile = () => {
    if (gameOver || missiles <= 0) return;
    missiles -= 1;
    bullets.push({
      x: shipX + shipW,
      y: shipY + Math.floor(shipH / 2) - 2,
      vx: 210,
      vy: 0,
      kind: 'missile',
      active: true,
    });
    nokiaAudio.playBonus();
  };

  const spawnEnemyWave = () => {
    const hasBoss = enemies.some((e) => e.kind === 'boss');
    if (hasBoss) return;

    if (killsInStage >= 16) {
      // Spawn Stage Boss
      const bossHp = 14 + stage * 6;
      enemies.push({
        x: NOKIA_CANVAS_WIDTH + 10,
        y: Math.floor(NOKIA_CANVAS_HEIGHT / 2) - 18,
        w: 28,
        h: 34,
        hp: bossHp,
        maxHp: bossHp,
        kind: 'boss',
        ageMs: 0,
        vx: 38,
        vy: 38 + stage * 6,
        shootCooldownMs: 1000,
      });
      return;
    }

    const roll = Math.random();
    if (roll < 0.45) {
      const y = 14 + Math.random() * (NOKIA_CANVAS_HEIGHT - 34);
      enemies.push({
        x: NOKIA_CANVAS_WIDTH + 4,
        y,
        w: 12,
        h: 10,
        hp: 1,
        maxHp: 1,
        kind: 'scout',
        ageMs: 0,
        vx: 78 + stage * 10,
        vy: 0,
        shootCooldownMs: 99999,
      });
    } else if (roll < 0.8) {
      const y = 26 + Math.random() * (NOKIA_CANVAS_HEIGHT - 56);
      enemies.push({
        x: NOKIA_CANVAS_WIDTH + 4,
        y,
        w: 14,
        h: 12,
        hp: 2,
        maxHp: 2,
        kind: 'sine',
        ageMs: Math.random() * 1200,
        vx: 64 + stage * 8,
        vy: 0,
        shootCooldownMs: 1900,
      });
    } else {
      const y = 18 + Math.random() * (NOKIA_CANVAS_HEIGHT - 44);
      enemies.push({
        x: NOKIA_CANVAS_WIDTH + 4,
        y,
        w: 16,
        h: 14,
        hp: 3,
        maxHp: 3,
        kind: 'saucer',
        ageMs: 0,
        vx: 50 + stage * 6,
        vy: 0,
        shootCooldownMs: 1450,
      });
    }
  };

  const damagePlayer = () => {
    if (invulnMs > 0 || gameOver) return;
    lives -= 1;
    invulnMs = 1500;
    spawnExplosion(shipX + shipW / 2, shipY + shipH / 2, 10);
    if (lives <= 0) {
      lives = 0;
      gameOver = true;
      gameOverReason = `Defeated on Stage ${stage}`;
      nokiaAudio.playGameOver();
    } else {
      nokiaAudio.playHit();
    }
  };

  const rectsOverlap = (
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  const update = (dtMs: number) => {
    if (gameOver) return;
    const dt = Math.min(0.04, dtMs / 1000);

    if (invulnMs > 0) invulnMs = Math.max(0, invulnMs - dtMs);
    if (fireCooldownMs > 0) fireCooldownMs = Math.max(0, fireCooldownMs - dtMs);

    // Move Player Ship
    const speed = 132;
    if (held.LEFT) shipX -= speed * dt;
    if (held.RIGHT) shipX += speed * dt;
    if (held.UP) shipY -= speed * dt;
    if (held.DOWN) shipY += speed * dt;

    shipX = Math.max(4, Math.min(NOKIA_CANVAS_WIDTH - shipW - 40, shipX));
    shipY = Math.max(4, Math.min(NOKIA_CANVAS_HEIGHT - shipH - 4, shipY));

    if (held.ACTION) {
      fireLaser();
    }

    // Parallax stars
    for (const st of stars) {
      st.x -= st.speed * dt;
      if (st.x < 0) {
        st.x = NOKIA_CANVAS_WIDTH - 1;
        st.y = 6 + ((Math.floor(st.y) + 29) % (NOKIA_CANVAS_HEIGHT - 12));
      }
    }

    // Spawn waves
    spawnCooldownMs -= dtMs;
    if (spawnCooldownMs <= 0) {
      spawnEnemyWave();
      spawnCooldownMs = Math.max(480, 1180 - stage * 110);
    }

    // Update bullets
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -12 || b.x > NOKIA_CANVAS_WIDTH + 12 || b.y < -10 || b.y > NOKIA_CANVAS_HEIGHT + 10) {
        b.active = false;
      }
    }

    // Update enemies
    for (const en of enemies) {
      en.ageMs += dtMs;
      if (en.kind === 'boss') {
        if (en.x > NOKIA_CANVAS_WIDTH - 42) {
          en.x -= en.vx * dt;
        } else {
          en.y += en.vy * dt;
          if (en.y < 10) {
            en.y = 10;
            en.vy = Math.abs(en.vy);
          } else if (en.y + en.h > NOKIA_CANVAS_HEIGHT - 10) {
            en.y = NOKIA_CANVAS_HEIGHT - 10 - en.h;
            en.vy = -Math.abs(en.vy);
          }
        }
        en.shootCooldownMs -= dtMs;
        if (en.shootCooldownMs <= 0) {
          en.shootCooldownMs = Math.max(680, 1300 - stage * 90);
          for (const vy of [-36, 0, 36]) {
            bullets.push({
              x: en.x - 4,
              y: en.y + en.h / 2,
              vx: -125,
              vy,
              kind: 'enemy',
              active: true,
            });
          }
        }
      } else {
        en.x -= en.vx * dt;
        if (en.kind === 'sine') {
          en.y += Math.sin(en.ageMs / 240) * 58 * dt;
          en.y = Math.max(6, Math.min(NOKIA_CANVAS_HEIGHT - en.h - 6, en.y));
        }
        en.shootCooldownMs -= dtMs;
        if (en.shootCooldownMs <= 0) {
          en.shootCooldownMs = 1750;
          bullets.push({
            x: en.x - 2,
            y: en.y + en.h / 2,
            vx: -130,
            vy: 0,
            kind: 'enemy',
            active: true,
          });
        }
      }

      // Ship collision with enemy
      if (rectsOverlap(shipX + 2, shipY + 1, shipW - 3, shipH - 2, en.x, en.y, en.w, en.h)) {
        damagePlayer();
        if (en.kind !== 'boss') en.hp = 0;
      }
    }

    // Bullet collisions
    for (const b of bullets) {
      if (!b.active) continue;
      if (b.kind === 'enemy') {
        if (rectsOverlap(b.x, b.y, 4, 3, shipX + 2, shipY + 1, shipW - 3, shipH - 2)) {
          b.active = false;
          damagePlayer();
        }
      } else {
        const bw = b.kind === 'missile' ? 10 : 7;
        const bh = b.kind === 'missile' ? 5 : 2;
        const dmg = b.kind === 'missile' ? 4 : 1;
        for (const en of enemies) {
          if (en.hp <= 0) continue;
          if (rectsOverlap(b.x, b.y, bw, bh, en.x, en.y, en.w, en.h)) {
            b.active = false;
            en.hp -= dmg;
            spawnExplosion(b.x, b.y, b.kind === 'missile' ? 10 : 4);
            if (en.hp <= 0) {
              nokiaAudio.playExplosion();
              spawnExplosion(en.x + en.w / 2, en.y + en.h / 2, en.kind === 'boss' ? 18 : 8);
              if (en.kind === 'boss') {
                score += 200 * stage;
                stage += 1;
                killsInStage = 0;
                pickups.push({ x: en.x, y: en.y + 8, kind: 'missile' });
                pickups.push({ x: en.x - 14, y: en.y + 20, kind: 'heart' });
              } else {
                killsInStage += 1;
                score += en.kind === 'saucer' ? 35 : en.kind === 'sine' ? 20 : 10;
                if (Math.random() < 0.14) {
                  pickups.push({
                    x: en.x,
                    y: en.y + 2,
                    kind: Math.random() < 0.65 ? 'missile' : 'heart',
                  });
                }
              }
            }
            break;
          }
        }
      }
    }

    // Update Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.x -= 48 * dt;
      if (rectsOverlap(shipX, shipY, shipW, shipH, p.x, p.y, 10, 10)) {
        if (p.kind === 'missile') missiles = Math.min(9, missiles + 2);
        else lives = Math.min(5, lives + 1);
        score += 15;
        nokiaAudio.playBonus();
        pickups.splice(i, 1);
      } else if (p.x < -12) {
        pickups.splice(i, 1);
      }
    }

    enemies = enemies.filter((en) => en.hp > 0 && en.x + en.w > -10);
    bullets = bullets.filter((b) => b.active);

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.ttlMs -= dtMs;
      if (pt.ttlMs <= 0) particles.splice(i, 1);
    }
  };

  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    clearNokiaLcd(ctx, width, height);

    // Stars
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
    for (const st of stars) {
      ctx.fillRect(Math.round(st.x), Math.round(st.y), 2, 1);
    }

    // In-game mini top strip (Hearts + Missiles + Stage)
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    for (let i = 0; i < lives; i++) {
      const hx = 4 + i * 9;
      ctx.fillRect(hx, 4, 3, 2);
      ctx.fillRect(hx + 4, 4, 3, 2);
      ctx.fillRect(hx, 6, 7, 2);
      ctx.fillRect(hx + 1, 8, 5, 2);
      ctx.fillRect(hx + 3, 10, 1, 1);
    }
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`M:${missiles} ST:${stage}`, width - 66, 10);

    // Player Ship (blinks if invulnerable)
    if (invulnMs === 0 || Math.floor(invulnMs / 90) % 2 === 0) {
      const sx = Math.round(shipX);
      const sy = Math.round(shipY);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      // Classic Nokia Space Impact ship silhouette
      ctx.fillRect(sx + 2, sy + 3, 10, 4);
      ctx.fillRect(sx + 12, sy + 4, 4, 2);
      ctx.fillRect(sx, sy + 1, 5, 2);
      ctx.fillRect(sx, sy + 7, 5, 2);
      ctx.fillRect(sx + 6, sy, 4, 3);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.fillRect(sx + 8, sy + 4, 3, 2);
    }

    // Bullets
    for (const b of bullets) {
      const bx = Math.round(b.x);
      const by = Math.round(b.y);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      if (b.kind === 'laser') {
        ctx.fillRect(bx, by, 7, 2);
      } else if (b.kind === 'missile') {
        ctx.fillRect(bx, by, 10, 4);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(bx + 2, by + 1, 3, 2);
      } else {
        ctx.fillRect(bx, by, 4, 3);
      }
    }

    // Enemies
    for (const en of enemies) {
      const ex = Math.round(en.x);
      const ey = Math.round(en.y);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      if (en.kind === 'boss') {
        ctx.fillRect(ex + 6, ey + 2, 20, 30);
        ctx.fillRect(ex, ey + 10, 8, 14);
        ctx.fillRect(ex + 10, ey - 2, 10, 4);
        ctx.fillRect(ex + 10, ey + 32, 10, 4);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(ex + 10, ey + 10, 6, 4);
        ctx.fillRect(ex + 10, ey + 20, 6, 4);
        // Boss HP bar
        ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
        ctx.fillRect(ex, ey - 6, Math.round((en.w * en.hp) / en.maxHp), 2);
      } else if (en.kind === 'saucer') {
        ctx.fillRect(ex + 3, ey, 10, 3);
        ctx.fillRect(ex, ey + 3, 16, 6);
        ctx.fillRect(ex + 4, ey + 9, 8, 4);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(ex + 4, ey + 5, 2, 2);
        ctx.fillRect(ex + 10, ey + 5, 2, 2);
      } else if (en.kind === 'sine') {
        ctx.fillRect(ex + 2, ey + 2, 10, 8);
        ctx.fillRect(ex, ey + 5, 14, 2);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(ex + 4, ey + 4, 3, 4);
      } else {
        ctx.fillRect(ex + 2, ey, 8, 10);
        ctx.fillRect(ex, ey + 3, 12, 4);
        ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
        ctx.fillRect(ex + 3, ey + 4, 2, 2);
      }
    }

    // Pickups
    for (const p of pickups) {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.fillRect(px, py, 10, 10);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.fillRect(px + 1, py + 1, 8, 8);
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
      ctx.font = 'bold 8px monospace';
      ctx.fillText(p.kind === 'missile' ? 'M' : '+', px + 2, py + 8);
    }

    // Particles
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    for (const pt of particles) {
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 2, 2);
    }
  };

  const handleAction = (action: NokiaInputAction, isPressed: boolean) => {
    if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
      held[action] = isPressed;
      return;
    }
    if (action === 'ACTION' || action === 'CONFIRM') {
      held.ACTION = isPressed;
      if (isPressed) fireLaser();
      return;
    }
    if (action === 'SECONDARY' && isPressed) {
      fireMissile();
    }
  };

  const getSnapshot = (): NokiaGameEngineSnapshot => ({
    score,
    lives,
    level: stage,
    statusText: `STG ${stage} · M:${missiles}`,
    gameOver,
    gameOverReason,
  });

  return {
    id: 'space-impact',
    reset,
    update,
    render,
    handleAction,
    getSnapshot,
  };
}
