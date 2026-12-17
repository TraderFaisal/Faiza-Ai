import { NOKIA_LCD_COLORS } from './lcdPalette.ts';

export interface ClientMultiplayerSnapshot {
  gameId: 'ping-pong' | 'pixel-soccer' | 'snake' | 'car-racing';
  width: number;
  height: number;
  tick: number;
  elapsedSec: number;
  timeRemainingSec: number;
  p1Score: number;
  p2Score: number;
  finished: boolean;
  winnerSide: 'p1' | 'p2' | 'draw' | null;
  endReason?: string;
  bannerText?: string;
  pong?: {
    p1Y: number;
    p2Y: number;
    paddleH: number;
    ballX: number;
    ballY: number;
  };
  soccer?: {
    p1X: number;
    p1Y: number;
    p2X: number;
    p2Y: number;
    g1Y: number;
    g2Y: number;
    ballX: number;
    ballY: number;
  };
  snake?: {
    cols: number;
    rows: number;
    p1Body: Array<[number, number]>;
    p2Body: Array<[number, number]>;
    p1Dir: string;
    p2Dir: string;
    food: [number, number];
    bonusFood: [number, number] | null;
    p1Alive: boolean;
    p2Alive: boolean;
  };
  racing?: {
    p1Lane: number;
    p2Lane: number;
    p1Y: number;
    p2Y: number;
    p1Speed: number;
    p2Speed: number;
    p1StunMs: number;
    p2StunMs: number;
    obstacles: Array<{ lane: number; y: number; kind: 'car' | 'cone' }>;
  };
}

export function renderMultiplayerSnapshotOnLcd(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: ClientMultiplayerSnapshot,
  yourSide: 'p1' | 'p2'
) {
  ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = NOKIA_LCD_COLORS.pixelDark;
  ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;

  if (snap.gameId === 'ping-pong' && snap.pong) {
    // Center dashed line
    for (let y = 6; y < h - 6; y += 10) {
      ctx.fillRect(Math.floor(w / 2) - 1, y, 2, 5);
    }
    // P1 paddle (left) & P2 paddle (right)
    ctx.fillStyle = yourSide === 'p1' ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(12, Math.round(snap.pong.p1Y), 5, snap.pong.paddleH);

    ctx.fillStyle = yourSide === 'p2' ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(w - 17, Math.round(snap.pong.p2Y), 5, snap.pong.paddleH);

    // Ball
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(Math.round(snap.pong.ballX) - 3, Math.round(snap.pong.ballY) - 3, 6, 6);
  } else if (snap.gameId === 'pixel-soccer' && snap.soccer) {
    // Pitch border & halfway circle
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 6, w - 16, h - 12);
    ctx.beginPath();
    ctx.moveTo(w / 2, 6);
    ctx.lineTo(w / 2, h - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Goal mouths
    const goalTop = h / 2 - 22;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
    ctx.fillRect(4, goalTop, 6, 44);
    ctx.fillRect(w - 10, goalTop, 6, 44);

    // Keepers
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(13, Math.round(snap.soccer.g1Y) - 6, 4, 12);
    ctx.fillRect(w - 17, Math.round(snap.soccer.g2Y) - 6, 4, 12);

    // P1 & P2 markers
    const drawPlayer = (px: number, py: number, label: string, highlight: boolean) => {
      ctx.fillStyle = highlight ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
      ctx.fillRect(Math.round(px) - 5, Math.round(py) - 5, 10, 10);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.font = 'bold 7px monospace';
      ctx.fillText(label, Math.round(px) - 2, Math.round(py) + 2);
    };
    drawPlayer(snap.soccer.p1X, snap.soccer.p1Y, '1', yourSide === 'p1');
    drawPlayer(snap.soccer.p2X, snap.soccer.p2Y, '2', yourSide === 'p2');

    // Ball
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.beginPath();
    ctx.arc(snap.soccer.ballX, snap.soccer.ballY, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (snap.gameId === 'snake' && snap.snake) {
    const cellW = Math.floor(w / snap.snake.cols);
    const cellH = Math.floor((h - 14) / snap.snake.rows);
    const offY = 14;

    ctx.strokeRect(0, offY, snap.snake.cols * cellW, snap.snake.rows * cellH);

    // Food
    const [fx, fy] = snap.snake.food;
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(fx * cellW + 2, offY + fy * cellH + 2, cellW - 4, cellH - 4);

    // Snakes
    const drawSnake = (body: Array<[number, number]>, solid: boolean) => {
      body.forEach(([sx, sy], i) => {
        ctx.fillStyle =
          solid || i === 0 ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
        ctx.fillRect(sx * cellW + 1, offY + sy * cellH + 1, cellW - 2, cellH - 2);
      });
    };
    drawSnake(snap.snake.p1Body, yourSide === 'p1');
    drawSnake(snap.snake.p2Body, yourSide === 'p2');
  } else if (snap.gameId === 'car-racing' && snap.racing) {
    const roadX = 46;
    const roadW = w - 92;
    const laneW = roadW / 4;

    // Road borders & dashed lanes
    ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
    ctx.fillRect(roadX - 3, 0, 3, h);
    ctx.fillRect(roadX + roadW, 0, 3, h);

    const scrollOff = (snap.tick * 6) % 16;
    for (let lane = 1; lane < 4; lane++) {
      const lx = roadX + lane * laneW;
      for (let y = -16 + scrollOff; y < h; y += 16) {
        ctx.fillRect(Math.round(lx) - 1, Math.round(y), 2, 8);
      }
    }

    // Obstacles
    for (const obs of snap.racing.obstacles) {
      const ox = roadX + obs.lane * laneW + laneW / 2 - 8;
      ctx.fillStyle = NOKIA_LCD_COLORS.pixelMid;
      ctx.fillRect(Math.round(ox), Math.round(obs.y), 16, obs.kind === 'car' ? 22 : 10);
    }

    // Player cars
    const drawCar = (lane: number, y: number, label: string, stunned: boolean, isMe: boolean) => {
      if (stunned && snap.tick % 4 < 2) return;
      const cx = roadX + lane * laneW + laneW / 2 - 8;
      ctx.fillStyle = isMe ? NOKIA_LCD_COLORS.pixelDark : NOKIA_LCD_COLORS.pixelMid;
      ctx.fillRect(Math.round(cx), Math.round(y), 16, 24);
      ctx.fillStyle = NOKIA_LCD_COLORS.screenBg;
      ctx.fillRect(Math.round(cx) + 3, Math.round(y) + 4, 10, 6);
      ctx.font = 'bold 7px monospace';
      ctx.fillText(label, Math.round(cx) + 5, Math.round(y) + 20);
    };
    drawCar(snap.racing.p1Lane, snap.racing.p1Y, '1', snap.racing.p1StunMs > 0, yourSide === 'p1');
    drawCar(snap.racing.p2Lane, snap.racing.p2Y, '2', snap.racing.p2StunMs > 0, yourSide === 'p2');
  }

  // Top live score bar overlay
  ctx.fillStyle = NOKIA_LCD_COLORS.screenLight;
  ctx.fillRect(0, 0, w, 13);
  ctx.fillStyle = NOKIA_LCD_COLORS.pixelDark;
  ctx.font = 'bold 9px monospace';
  const p1Tag = yourSide === 'p1' ? `YOU:${snap.p1Score}` : `P1:${snap.p1Score}`;
  const p2Tag = yourSide === 'p2' ? `YOU:${snap.p2Score}` : `P2:${snap.p2Score}`;
  ctx.fillText(p1Tag, 6, 10);
  ctx.fillText(`${snap.timeRemainingSec}s`, w / 2 - 10, 10);
  ctx.fillText(p2Tag, w - 58, 10);
}
