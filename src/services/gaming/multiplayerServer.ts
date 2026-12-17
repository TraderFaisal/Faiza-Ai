import crypto from 'node:crypto';
import type http from 'node:http';
import type { WebSocket, WebSocketServer } from 'ws';
import { getOrCreateUser } from '../../db/users.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { ensureUserProfile } from '../licensing/licenseEngine.ts';
import {
  MULTIPLAYER_GAME_IDS,
  type MultiplayerGameId,
} from './arcadeDefinitions.ts';
import {
  ensureArcadePlayerProfile,
  recordMultiplayerMatchResult,
} from './arcadeService.ts';

export type MultiplayerActionKey =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'ACTION'
  | 'SECONDARY';

export type MultiplayerRoomStatus =
  | 'WAITING'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'FINISHED';

export interface PlayerInputState {
  UP: boolean;
  DOWN: boolean;
  LEFT: boolean;
  RIGHT: boolean;
  ACTION: boolean;
  SECONDARY: boolean;
}

export interface RoomParticipant {
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  ready: boolean;
  connected: boolean;
  rematchVoted: boolean;
  disconnectedAt: number | null;
  input: PlayerInputState;
}

export interface MultiplayerMatchSnapshot {
  gameId: MultiplayerGameId;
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
  // Game-specific state payloads rendered deterministically on the Nokia LCD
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
    stepAccumMs: number;
  };
  racing?: {
    p1Lane: number;
    p2Lane: number;
    p1Y: number;
    p2Y: number;
    p1Speed: number;
    p2Speed: number;
    p1NitroMs: number;
    p2NitroMs: number;
    p1StunMs: number;
    p2StunMs: number;
    obstacles: Array<{ lane: number; y: number; kind: 'car' | 'cone' }>;
    spawnCooldownMs: number;
  };
}

export interface SerializedRoomParticipant {
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  ready: boolean;
  connected: boolean;
  rematchVoted: boolean;
}

export interface SerializedRoomState {
  roomCode: string;
  gameId: MultiplayerGameId;
  isPrivate: boolean;
  status: MultiplayerRoomStatus;
  countdownSec: number;
  hostUserId: number;
  host: SerializedRoomParticipant | null;
  guest: SerializedRoomParticipant | null;
  createdAt: string;
}

export interface OnlinePlayerSummary {
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  inRoomCode: string | null;
}

interface MultiplayerRoom {
  roomCode: string;
  gameId: MultiplayerGameId;
  isPrivate: boolean;
  status: MultiplayerRoomStatus;
  countdownSec: number;
  countdownTimer?: ReturnType<typeof setInterval>;
  tickTimer?: ReturnType<typeof setInterval>;
  graceTimer?: ReturnType<typeof setTimeout>;
  host: RoomParticipant | null;
  guest: RoomParticipant | null;
  createdAt: string;
  startedAtMs: number;
  matchState: MultiplayerMatchSnapshot | null;
}

interface ConnectedClient {
  ws: WebSocket;
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  roomCode: string | null;
  rateTimestamps: number[];
}

const LCD_W = 252;
const LCD_H = 168;
const DISCONNECT_GRACE_MS = 15_000;
const TICK_INTERVAL_MS = 33; // ~30Hz authoritative tick

const connectedClients = new Map<number, ConnectedClient>();
const rooms = new Map<string, MultiplayerRoom>();

function emptyInput(): PlayerInputState {
  return {
    UP: false,
    DOWN: false,
    LEFT: false,
    RIGHT: false,
    ACTION: false,
    SECONDARY: false,
  };
}

export function isMultiplayerGameId(value: unknown): value is MultiplayerGameId {
  return typeof value === 'string' && MULTIPLAYER_GAME_IDS.includes(value as MultiplayerGameId);
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return `RM${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function serializeParticipant(p: RoomParticipant | null): SerializedRoomParticipant | null {
  if (!p) return null;
  return {
    userId: p.userId,
    username: p.username,
    avatarUrl: p.avatarUrl,
    level: p.level,
    ready: p.ready,
    connected: p.connected,
    rematchVoted: p.rematchVoted,
  };
}

function serializeRoom(room: MultiplayerRoom): SerializedRoomState {
  return {
    roomCode: room.roomCode,
    gameId: room.gameId,
    isPrivate: room.isPrivate,
    status: room.status,
    countdownSec: room.countdownSec,
    hostUserId: room.host?.userId ?? 0,
    host: serializeParticipant(room.host),
    guest: serializeParticipant(room.guest),
    createdAt: room.createdAt,
  };
}

export function stripWireMatchState(next: MultiplayerMatchSnapshot): MultiplayerMatchSnapshot {
  return {
    gameId: next.gameId,
    width: next.width,
    height: next.height,
    tick: next.tick,
    elapsedSec: Number(next.elapsedSec.toFixed(1)),
    timeRemainingSec: Math.ceil(next.timeRemainingSec),
    p1Score: next.p1Score,
    p2Score: next.p2Score,
    finished: next.finished,
    winnerSide: next.winnerSide,
    endReason: next.endReason,
    bannerText: next.bannerText,
    pong: next.pong,
    soccer: next.soccer,
    snake: next.snake,
    racing: next.racing,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randomSnakeFood(
  cols: number,
  rows: number,
  p1: Array<[number, number]>,
  p2: Array<[number, number]>
): [number, number] {
  const occupied = new Set([...p1, ...p2].map(([x, y]) => `${x},${y}`));
  for (let tries = 0; tries < 60; tries++) {
    const fx = Math.floor(Math.random() * cols);
    const fy = Math.floor(Math.random() * rows);
    if (!occupied.has(`${fx},${fy}`)) return [fx, fy];
  }
  return [Math.floor(cols / 2), Math.floor(rows / 2)];
}

export function createInitialMatchState(gameId: MultiplayerGameId): MultiplayerMatchSnapshot {
  const base = {
    gameId,
    width: LCD_W,
    height: LCD_H,
    tick: 0,
    elapsedSec: 0,
    timeRemainingSec: gameId === 'ping-pong' ? 120 : 90,
    p1Score: 0,
    p2Score: 0,
    finished: false,
    winnerSide: null,
  };

  if (gameId === 'ping-pong') {
    const dirX = Math.random() > 0.5 ? 1 : -1;
    const dirY = (Math.random() * 2 - 1) * 0.65;
    return {
      ...base,
      pong: {
        p1Y: LCD_H / 2 - 18,
        p2Y: LCD_H / 2 - 18,
        paddleH: 36,
        ballX: LCD_W / 2,
        ballY: LCD_H / 2,
      },
      // Store internal velocities via hidden private fields on pong? No — keep explicit on snapshot or state wrapper:
      bannerText: 'First to 7 wins!',
    } as MultiplayerMatchSnapshot & { _pongVx?: number; _pongVy?: number };
  }

  if (gameId === 'pixel-soccer') {
    return {
      ...base,
      soccer: {
        p1X: 78,
        p1Y: LCD_H / 2,
        p2X: LCD_W - 78,
        p2Y: LCD_H / 2,
        g1Y: LCD_H / 2,
        g2Y: LCD_H / 2,
        ballX: LCD_W / 2,
        ballY: LCD_H / 2,
      },
      bannerText: '90s Kickoff! Press 5 to Shoot',
    };
  }

  if (gameId === 'snake') {
    const cols = 28;
    const rows = 18;
    const p1Body: Array<[number, number]> = [
      [5, 8],
      [4, 8],
      [3, 8],
    ];
    const p2Body: Array<[number, number]> = [
      [cols - 6, 9],
      [cols - 5, 9],
      [cols - 4, 9],
    ];
    return {
      ...base,
      snake: {
        cols,
        rows,
        p1Body,
        p2Body,
        p1Dir: 'R',
        p2Dir: 'L',
        food: randomSnakeFood(cols, rows, p1Body, p2Body),
        bonusFood: null,
        p1Alive: true,
        p2Alive: true,
        stepAccumMs: 0,
      },
      bannerText: 'Eat food & outlast rival!',
    };
  }

  // car-racing
  return {
    ...base,
    racing: {
      p1Lane: 1,
      p2Lane: 2,
      p1Y: LCD_H - 30,
      p2Y: LCD_H - 30,
      p1Speed: 105,
      p2Speed: 105,
      p1NitroMs: 0,
      p2NitroMs: 0,
      p1StunMs: 0,
      p2StunMs: 0,
      obstacles: [
        { lane: 0, y: 12, kind: 'car' },
        { lane: 3, y: -42, kind: 'cone' },
      ],
      spawnCooldownMs: 420,
    },
    bannerText: '4/6 Steer · 2/5 Nitro!',
  };
}

interface InternalSimulationMutable extends MultiplayerMatchSnapshot {
  _pongVx?: number;
  _pongVy?: number;
  _ballVx?: number;
  _ballVy?: number;
  _kickLockMs?: number;
  _g1Dir?: number;
  _g2Dir?: number;
  _p1PendingDir?: string;
  _p2PendingDir?: string;
  _p1LaneCooldownMs?: number;
  _p2LaneCooldownMs?: number;
}

export function stepMultiplayerSimulation(
  rawState: MultiplayerMatchSnapshot,
  p1Input: PlayerInputState,
  p2Input: PlayerInputState,
  dtMs: number
): MultiplayerMatchSnapshot {
  const s = rawState as InternalSimulationMutable;
  if (s.finished) return s;

  const dtSec = dtMs / 1000;
  s.tick += 1;
  s.elapsedSec += dtSec;
  s.timeRemainingSec = Math.max(0, s.timeRemainingSec - dtSec);

  if (s.gameId === 'ping-pong' && s.pong) {
    if (typeof s._pongVx !== 'number') {
      s._pongVx = Math.random() > 0.5 ? 116 : -116;
      s._pongVy = (Math.random() * 2 - 1) * 72;
    }
    const paddleSpeed = 148;
    if (p1Input.UP) s.pong.p1Y -= paddleSpeed * dtSec;
    if (p1Input.DOWN) s.pong.p1Y += paddleSpeed * dtSec;
    if (p2Input.UP) s.pong.p2Y -= paddleSpeed * dtSec;
    if (p2Input.DOWN) s.pong.p2Y += paddleSpeed * dtSec;

    s.pong.p1Y = clamp(s.pong.p1Y, 4, LCD_H - s.pong.paddleH - 4);
    s.pong.p2Y = clamp(s.pong.p2Y, 4, LCD_H - s.pong.paddleH - 4);

    s.pong.ballX += (s._pongVx || 110) * dtSec;
    s.pong.ballY += (s._pongVy || 40) * dtSec;

    if (s.pong.ballY <= 5) {
      s.pong.ballY = 5;
      s._pongVy = Math.abs(s._pongVy || 50);
    } else if (s.pong.ballY >= LCD_H - 5) {
      s.pong.ballY = LCD_H - 5;
      s._pongVy = -Math.abs(s._pongVy || 50);
    }

    // Left paddle (P1 at x=12..17)
    if (
      s._pongVx! < 0 &&
      s.pong.ballX <= 19 &&
      s.pong.ballX >= 10 &&
      s.pong.ballY >= s.pong.p1Y - 4 &&
      s.pong.ballY <= s.pong.p1Y + s.pong.paddleH + 4
    ) {
      const hitRel = (s.pong.ballY - (s.pong.p1Y + s.pong.paddleH / 2)) / (s.pong.paddleH / 2);
      const boost = p1Input.ACTION ? 1.14 : 1.04;
      s._pongVx = Math.min(220, Math.abs(s._pongVx!) * boost);
      s._pongVy = hitRel * 130;
      s.pong.ballX = 20;
      s.bannerText = p1Input.ACTION ? 'P1 SMASH!' : 'RALLY!';
    }

    // Right paddle (P2 at x=LCD_W-17..LCD_W-12)
    if (
      s._pongVx! > 0 &&
      s.pong.ballX >= LCD_W - 19 &&
      s.pong.ballX <= LCD_W - 10 &&
      s.pong.ballY >= s.pong.p2Y - 4 &&
      s.pong.ballY <= s.pong.p2Y + s.pong.paddleH + 4
    ) {
      const hitRel = (s.pong.ballY - (s.pong.p2Y + s.pong.paddleH / 2)) / (s.pong.paddleH / 2);
      const boost = p2Input.ACTION ? 1.14 : 1.04;
      s._pongVx = -Math.min(220, Math.abs(s._pongVx!) * boost);
      s._pongVy = hitRel * 130;
      s.pong.ballX = LCD_W - 20;
      s.bannerText = p2Input.ACTION ? 'P2 SMASH!' : 'RALLY!';
    }

    // Goal check
    if (s.pong.ballX < 0) {
      s.p2Score += 1;
      s.pong.ballX = LCD_W / 2;
      s.pong.ballY = LCD_H / 2;
      s._pongVx = 114;
      s._pongVy = (Math.random() * 2 - 1) * 65;
      s.bannerText = 'P2 SCORED!';
    } else if (s.pong.ballX > LCD_W) {
      s.p1Score += 1;
      s.pong.ballX = LCD_W / 2;
      s.pong.ballY = LCD_H / 2;
      s._pongVx = -114;
      s._pongVy = (Math.random() * 2 - 1) * 65;
      s.bannerText = 'P1 SCORED!';
    }

    if (s.p1Score >= 7 || s.p2Score >= 7 || s.timeRemainingSec <= 0) {
      s.finished = true;
      s.winnerSide =
        s.p1Score === s.p2Score ? 'draw' : s.p1Score > s.p2Score ? 'p1' : 'p2';
      s.endReason = s.p1Score >= 7 || s.p2Score >= 7 ? 'Target 7 reached' : 'Time expired';
    }
    return s;
  }

  if (s.gameId === 'pixel-soccer' && s.soccer) {
    if (typeof s._ballVx !== 'number') {
      s._ballVx = 0;
      s._ballVy = 0;
      s._g1Dir = 1;
      s._g2Dir = -1;
      s._kickLockMs = 0;
    }
    s._kickLockMs = Math.max(0, (s._kickLockMs || 0) - dtMs);

    const p1Speed = p1Input.SECONDARY ? 116 : 86;
    const p2Speed = p2Input.SECONDARY ? 116 : 86;

    if (p1Input.UP) s.soccer.p1Y -= p1Speed * dtSec;
    if (p1Input.DOWN) s.soccer.p1Y += p1Speed * dtSec;
    if (p1Input.LEFT) s.soccer.p1X -= p1Speed * dtSec;
    if (p1Input.RIGHT) s.soccer.p1X += p1Speed * dtSec;

    if (p2Input.UP) s.soccer.p2Y -= p2Speed * dtSec;
    if (p2Input.DOWN) s.soccer.p2Y += p2Speed * dtSec;
    if (p2Input.LEFT) s.soccer.p2X -= p2Speed * dtSec;
    if (p2Input.RIGHT) s.soccer.p2X += p2Speed * dtSec;

    s.soccer.p1X = clamp(s.soccer.p1X, 16, LCD_W - 16);
    s.soccer.p1Y = clamp(s.soccer.p1Y, 12, LCD_H - 12);
    s.soccer.p2X = clamp(s.soccer.p2X, 16, LCD_W - 16);
    s.soccer.p2Y = clamp(s.soccer.p2Y, 12, LCD_H - 12);

    // Goalkeepers oscillate over goal mouth
    const goalTop = LCD_H / 2 - 22;
    const goalBottom = LCD_H / 2 + 22;
    s.soccer.g1Y += (s._g1Dir || 1) * 44 * dtSec;
    if (s.soccer.g1Y >= goalBottom - 6) s._g1Dir = -1;
    if (s.soccer.g1Y <= goalTop + 6) s._g1Dir = 1;

    s.soccer.g2Y += (s._g2Dir || -1) * 44 * dtSec;
    if (s.soccer.g2Y >= goalBottom - 6) s._g2Dir = -1;
    if (s.soccer.g2Y <= goalTop + 6) s._g2Dir = 1;

    // Move & dampen ball
    s.soccer.ballX += (s._ballVx || 0) * dtSec;
    s.soccer.ballY += (s._ballVy || 0) * dtSec;
    s._ballVx = (s._ballVx || 0) * Math.pow(0.985, dtMs / 16);
    s._ballVy = (s._ballVy || 0) * Math.pow(0.985, dtMs / 16);

    // Field bounds bounce (except goal mouths)
    if (s.soccer.ballY <= 9) {
      s.soccer.ballY = 9;
      s._ballVy = Math.abs(s._ballVy || 0);
    } else if (s.soccer.ballY >= LCD_H - 9) {
      s.soccer.ballY = LCD_H - 9;
      s._ballVy = -Math.abs(s._ballVy || 0);
    }

    const inGoalMouth = s.soccer.ballY >= goalTop && s.soccer.ballY <= goalBottom;
    if (!inGoalMouth) {
      if (s.soccer.ballX <= 12) {
        s.soccer.ballX = 12;
        s._ballVx = Math.abs(s._ballVx || 0);
      } else if (s.soccer.ballX >= LCD_W - 12) {
        s.soccer.ballX = LCD_W - 12;
        s._ballVx = -Math.abs(s._ballVx || 0);
      }
    }

    // Dribble / shoot collision for both players & keepers
    const interactPlayer = (
      px: number,
      py: number,
      shootPressed: boolean,
      attackDirX: number
    ) => {
      const dx = s.soccer!.ballX - px;
      const dy = s.soccer!.ballY - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 11) {
        const nx = dist > 0.1 ? dx / dist : attackDirX;
        const ny = dist > 0.1 ? dy / dist : 0;
        if (shootPressed && s._kickLockMs! <= 0) {
          s._ballVx = nx * 165 + attackDirX * 35;
          s._ballVy = ny * 155;
          s._kickLockMs = 150;
          s.bannerText = 'POWER SHOT!';
        } else {
          s._ballVx = nx * 74;
          s._ballVy = ny * 74;
          s.soccer!.ballX = px + nx * 11.5;
          s.soccer!.ballY = py + ny * 11.5;
        }
      }
    };

    interactPlayer(s.soccer.p1X, s.soccer.p1Y, p1Input.ACTION, 1);
    interactPlayer(s.soccer.p2X, s.soccer.p2Y, p2Input.ACTION, -1);

    // Keeper deflections
    if (Math.hypot(s.soccer.ballX - 15, s.soccer.ballY - s.soccer.g1Y) < 8) {
      s._ballVx = Math.max(85, Math.abs(s._ballVx || 85));
      s.bannerText = 'KEEPER SAVE!';
    }
    if (Math.hypot(s.soccer.ballX - (LCD_W - 15), s.soccer.ballY - s.soccer.g2Y) < 8) {
      s._ballVx = -Math.max(85, Math.abs(s._ballVx || 85));
      s.bannerText = 'KEEPER SAVE!';
    }

    // Check goals
    if (inGoalMouth && s.soccer.ballX < 6) {
      s.p2Score += 1;
      s.soccer.ballX = LCD_W / 2;
      s.soccer.ballY = LCD_H / 2;
      s._ballVx = 0;
      s._ballVy = 0;
      s.soccer.p1X = 78;
      s.soccer.p1Y = LCD_H / 2;
      s.soccer.p2X = LCD_W - 78;
      s.soccer.p2Y = LCD_H / 2;
      s.bannerText = 'GOAL P2!';
    } else if (inGoalMouth && s.soccer.ballX > LCD_W - 6) {
      s.p1Score += 1;
      s.soccer.ballX = LCD_W / 2;
      s.soccer.ballY = LCD_H / 2;
      s._ballVx = 0;
      s._ballVy = 0;
      s.soccer.p1X = 78;
      s.soccer.p1Y = LCD_H / 2;
      s.soccer.p2X = LCD_W - 78;
      s.soccer.p2Y = LCD_H / 2;
      s.bannerText = 'GOAL P1!';
    }

    if (s.timeRemainingSec <= 0 || s.p1Score >= 5 || s.p2Score >= 5) {
      s.finished = true;
      s.winnerSide =
        s.p1Score === s.p2Score ? 'draw' : s.p1Score > s.p2Score ? 'p1' : 'p2';
      s.endReason = s.p1Score >= 5 || s.p2Score >= 5 ? '5 goals scored' : 'Full time';
    }
    return s;
  }

  if (s.gameId === 'snake' && s.snake) {
    const opp: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L' };
    const pickDir = (cur: string, inp: PlayerInputState): string => {
      let desired = cur;
      if (inp.UP) desired = 'U';
      else if (inp.DOWN) desired = 'D';
      else if (inp.LEFT) desired = 'L';
      else if (inp.RIGHT) desired = 'R';
      return opp[cur] === desired ? cur : desired;
    };

    s._p1PendingDir = pickDir(s._p1PendingDir || s.snake.p1Dir, p1Input);
    s._p2PendingDir = pickDir(s._p2PendingDir || s.snake.p2Dir, p2Input);

    s.snake.stepAccumMs += dtMs;
    const stepMs = 145;
    if (s.snake.stepAccumMs >= stepMs) {
      s.snake.stepAccumMs -= stepMs;
      s.snake.p1Dir = s._p1PendingDir || s.snake.p1Dir;
      s.snake.p2Dir = s._p2PendingDir || s.snake.p2Dir;

      const moveDelta = (dir: string): [number, number] =>
        dir === 'U' ? [0, -1] : dir === 'D' ? [0, 1] : dir === 'L' ? [-1, 0] : [1, 0];

      const [d1x, d1y] = moveDelta(s.snake.p1Dir);
      const [d2x, d2y] = moveDelta(s.snake.p2Dir);
      const n1: [number, number] = [s.snake.p1Body[0][0] + d1x, s.snake.p1Body[0][1] + d1y];
      const n2: [number, number] = [s.snake.p2Body[0][0] + d2x, s.snake.p2Body[0][1] + d2y];

      const outOfBounds = ([x, y]: [number, number]) =>
        x < 0 || x >= s.snake!.cols || y < 0 || y >= s.snake!.rows;

      const p1HitsBody =
        s.snake.p1Body.some(([x, y]) => x === n1[0] && y === n1[1]) ||
        s.snake.p2Body.some(([x, y]) => x === n1[0] && y === n1[1]);
      const p2HitsBody =
        s.snake.p2Body.some(([x, y]) => x === n2[0] && y === n2[1]) ||
        s.snake.p1Body.some(([x, y]) => x === n2[0] && y === n2[1]);
      const headOn = n1[0] === n2[0] && n1[1] === n2[1];

      if (outOfBounds(n1) || p1HitsBody || headOn) s.snake.p1Alive = false;
      if (outOfBounds(n2) || p2HitsBody || headOn) s.snake.p2Alive = false;

      if (s.snake.p1Alive && s.snake.p2Alive) {
        const ate1 = n1[0] === s.snake.food[0] && n1[1] === s.snake.food[1];
        const ate2 = n2[0] === s.snake.food[0] && n2[1] === s.snake.food[1];

        s.snake.p1Body.unshift(n1);
        if (!ate1) s.snake.p1Body.pop();
        else s.p1Score += 20;

        s.snake.p2Body.unshift(n2);
        if (!ate2) s.snake.p2Body.pop();
        else s.p2Score += 20;

        if (ate1 || ate2) {
          s.snake.food = randomSnakeFood(
            s.snake.cols,
            s.snake.rows,
            s.snake.p1Body,
            s.snake.p2Body
          );
          s.bannerText = ate1 ? 'P1 ATE FOOD!' : 'P2 ATE FOOD!';
        }
      } else {
        if (s.snake.p1Alive && !s.snake.p2Alive) s.p1Score += 80;
        if (s.snake.p2Alive && !s.snake.p1Alive) s.p2Score += 80;
        s.finished = true;
        s.winnerSide =
          !s.snake.p1Alive && !s.snake.p2Alive
            ? s.p1Score === s.p2Score
              ? 'draw'
              : s.p1Score > s.p2Score
                ? 'p1'
                : 'p2'
            : s.snake.p1Alive
              ? 'p1'
              : 'p2';
        s.endReason = headOn ? 'Head-on collision' : 'Arena knockout';
        return s;
      }
    }

    if (s.timeRemainingSec <= 0) {
      s.finished = true;
      s.winnerSide =
        s.p1Score === s.p2Score ? 'draw' : s.p1Score > s.p2Score ? 'p1' : 'p2';
      s.endReason = 'Time expired';
    }
    return s;
  }

  if (s.gameId === 'car-racing' && s.racing) {
    s._p1LaneCooldownMs = Math.max(0, (s._p1LaneCooldownMs || 0) - dtMs);
    s._p2LaneCooldownMs = Math.max(0, (s._p2LaneCooldownMs || 0) - dtMs);
    s.racing.p1StunMs = Math.max(0, s.racing.p1StunMs - dtMs);
    s.racing.p2StunMs = Math.max(0, s.racing.p2StunMs - dtMs);

    if (s._p1LaneCooldownMs <= 0) {
      if (p1Input.LEFT) {
        s.racing.p1Lane = clamp(s.racing.p1Lane - 1, 0, 3);
        s._p1LaneCooldownMs = 155;
      } else if (p1Input.RIGHT) {
        s.racing.p1Lane = clamp(s.racing.p1Lane + 1, 0, 3);
        s._p1LaneCooldownMs = 155;
      }
    }
    if (s._p2LaneCooldownMs <= 0) {
      if (p2Input.LEFT) {
        s.racing.p2Lane = clamp(s.racing.p2Lane - 1, 0, 3);
        s._p2LaneCooldownMs = 155;
      } else if (p2Input.RIGHT) {
        s.racing.p2Lane = clamp(s.racing.p2Lane + 1, 0, 3);
        s._p2LaneCooldownMs = 155;
      }
    }

    s.racing.p1Speed =
      s.racing.p1StunMs > 0
        ? 45
        : p1Input.UP || p1Input.ACTION
          ? 165
          : p1Input.DOWN
            ? 75
            : 115;
    s.racing.p2Speed =
      s.racing.p2StunMs > 0
        ? 45
        : p2Input.UP || p2Input.ACTION
          ? 165
          : p2Input.DOWN
            ? 75
            : 115;

    // Accumulate distance points proportional to speed
    if (s.tick % 4 === 0) {
      s.p1Score += Math.round(s.racing.p1Speed / 30);
      s.p2Score += Math.round(s.racing.p2Speed / 30);
    }

    const avgRoadSpeed = (s.racing.p1Speed + s.racing.p2Speed) * 0.55;
    for (const obs of s.racing.obstacles) {
      obs.y += avgRoadSpeed * dtSec;
      if (obs.y >= LCD_H - 42 && obs.y <= LCD_H - 16) {
        if (obs.lane === s.racing.p1Lane && s.racing.p1StunMs <= 0) {
          s.racing.p1StunMs = 1100;
          s.p1Score = Math.max(0, s.p1Score - 25);
          s.bannerText = 'P1 HIT TRAFFIC!';
        }
        if (obs.lane === s.racing.p2Lane && s.racing.p2StunMs <= 0) {
          s.racing.p2StunMs = 1100;
          s.p2Score = Math.max(0, s.p2Score - 25);
          s.bannerText = 'P2 HIT TRAFFIC!';
        }
      }
    }
    s.racing.obstacles = s.racing.obstacles.filter((o) => o.y < LCD_H + 25);

    s.racing.spawnCooldownMs -= dtMs;
    if (s.racing.spawnCooldownMs <= 0) {
      s.racing.spawnCooldownMs = 480 + Math.random() * 340;
      const lane = Math.floor(Math.random() * 4);
      s.racing.obstacles.push({
        lane,
        y: -22,
        kind: Math.random() > 0.35 ? 'car' : 'cone',
      });
    }

    if (s.timeRemainingSec <= 0) {
      s.finished = true;
      s.winnerSide =
        s.p1Score === s.p2Score ? 'draw' : s.p1Score > s.p2Score ? 'p1' : 'p2';
      s.endReason = 'Finish line reached';
    }
  }

  return s;
}

export function getMultiplayerLobbySnapshot(): {
  onlinePlayers: OnlinePlayerSummary[];
  openRooms: SerializedRoomState[];
  totalOnline: number;
} {
  const onlinePlayers: OnlinePlayerSummary[] = [];
  for (const c of connectedClients.values()) {
    onlinePlayers.push({
      userId: c.userId,
      username: c.username,
      avatarUrl: c.avatarUrl,
      level: c.level,
      inRoomCode: c.roomCode,
    });
  }

  const openRooms: SerializedRoomState[] = [];
  for (const room of rooms.values()) {
    if (!room.isPrivate && (room.status === 'WAITING' || room.status === 'PLAYING')) {
      openRooms.push(serializeRoom(room));
    }
  }

  return {
    onlinePlayers,
    openRooms,
    totalOnline: onlinePlayers.length,
  };
}

function sendJson(ws: WebSocket | undefined, payload: Record<string, unknown>) {
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendToUser(userId: number, payload: Record<string, unknown>) {
  const client = connectedClients.get(userId);
  if (client) sendJson(client.ws, payload);
}

function sendToRoom(room: MultiplayerRoom, payload: Record<string, unknown>) {
  if (room.host) sendToUser(room.host.userId, payload);
  if (room.guest) sendToUser(room.guest.userId, payload);
}

function broadcastLobbySnapshot() {
  const snap = getMultiplayerLobbySnapshot();
  for (const client of connectedClients.values()) {
    sendJson(client.ws, {
      type: 'lobby:update',
      ...snap,
    });
  }
}

function clearRoomTimers(room: MultiplayerRoom) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = undefined;
  }
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = undefined;
  }
  if (room.graceTimer) {
    clearTimeout(room.graceTimer);
    room.graceTimer = undefined;
  }
}

async function finishRoomMatch(
  room: MultiplayerRoom,
  winnerSide: 'p1' | 'p2' | 'draw',
  reason: 'normal' | 'forfeit' | 'timeout',
  reasonText: string,
  opts?: { hostId?: number; guestId?: number; skipUserId?: number }
) {
  if (room.status === 'FINISHED') return;
  clearRoomTimers(room);
  room.status = 'FINISHED';

  const hostId = opts?.hostId ?? room.host?.userId ?? 0;
  const guestId = opts?.guestId ?? room.guest?.userId ?? 0;
  const p1Score = room.matchState?.p1Score ?? 0;
  const p2Score = room.matchState?.p2Score ?? 0;
  const durationSec = Math.max(
    5,
    Math.round((Date.now() - (room.startedAtMs || Date.now())) / 1000)
  );
  const isDraw = winnerSide === 'draw';
  const winnerUserId =
    winnerSide === 'p1' ? hostId : winnerSide === 'p2' ? guestId : null;

  if (room.host) room.host.rematchVoted = false;
  if (room.guest) room.guest.rematchVoted = false;

  sendToRoom(room, {
    type: 'room:update',
    room: serializeRoom(room),
  });

  let hostSummary: Awaited<ReturnType<typeof recordMultiplayerMatchResult>>['hostSummary'] = null;
  let guestSummary: Awaited<ReturnType<typeof recordMultiplayerMatchResult>>['guestSummary'] = null;

  if (hostId > 0 && guestId > 0) {
    try {
      const saved = await recordMultiplayerMatchResult({
        roomCode: room.roomCode,
        gameId: room.gameId,
        hostUserId: hostId,
        guestUserId: guestId,
        hostScore: p1Score,
        guestScore: p2Score,
        winnerUserId,
        isDraw,
        durationSec,
        endedReason: reason,
      });
      hostSummary = saved.hostSummary;
      guestSummary = saved.guestSummary;
    } catch (err) {
      console.error('Failed to record multiplayer match result:', err);
    }
  }

  if (room.host && room.host.userId !== opts?.skipUserId) {
    sendToUser(room.host.userId, {
      type: 'match:result',
      roomCode: room.roomCode,
      gameId: room.gameId,
      yourSide: 'p1',
      winnerSide,
      winnerUserId,
      isDraw,
      p1Score,
      p2Score,
      reason: reasonText,
      durationSec,
      rewards: hostSummary
        ? {
            xpGained: hostSummary.xpGained,
            coinsGained: hostSummary.coinsGained,
            newlyUnlockedAchievements: hostSummary.newlyUnlockedAchievements,
            completedDailyChallenges: hostSummary.completedDailyChallenges,
            profile: hostSummary.profile,
          }
        : null,
    });
  }

  if (room.guest && room.guest.userId !== opts?.skipUserId) {
    sendToUser(room.guest.userId, {
      type: 'match:result',
      roomCode: room.roomCode,
      gameId: room.gameId,
      yourSide: 'p2',
      winnerSide,
      winnerUserId,
      isDraw,
      p1Score,
      p2Score,
      reason: reasonText,
      durationSec,
      rewards: guestSummary
        ? {
            xpGained: guestSummary.xpGained,
            coinsGained: guestSummary.coinsGained,
            newlyUnlockedAchievements: guestSummary.newlyUnlockedAchievements,
            completedDailyChallenges: guestSummary.completedDailyChallenges,
            profile: guestSummary.profile,
          }
        : null,
    });
  }

  broadcastLobbySnapshot();
}

function startCountdownAndMatch(room: MultiplayerRoom) {
  if (!room.host || !room.guest) return;
  clearRoomTimers(room);
  room.status = 'COUNTDOWN';
  room.countdownSec = 3;
  room.host.input = emptyInput();
  room.guest.input = emptyInput();
  room.host.rematchVoted = false;
  room.guest.rematchVoted = false;

  sendToRoom(room, {
    type: 'room:update',
    room: serializeRoom(room),
  });

  room.countdownTimer = setInterval(() => {
    if (!rooms.has(room.roomCode) || !room.host || !room.guest) {
      clearRoomTimers(room);
      return;
    }
    room.countdownSec -= 1;
    if (room.countdownSec > 0) {
      sendToRoom(room, {
        type: 'room:update',
        room: serializeRoom(room),
      });
      return;
    }

    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = undefined;
    }

    room.status = 'PLAYING';
    room.startedAtMs = Date.now();
    room.matchState = createInitialMatchState(room.gameId);

    sendToRoom(room, {
      type: 'room:update',
      room: serializeRoom(room),
    });

    room.tickTimer = setInterval(() => {
      if (room.status !== 'PLAYING' || !room.host || !room.guest || !room.matchState) {
        return;
      }
      const next = stepMultiplayerSimulation(
        room.matchState,
        room.host.input,
        room.guest.input,
        TICK_INTERVAL_MS
      );
      room.matchState = next;

      const wireState = stripWireMatchState(next);

      sendToRoom(room, {
        type: 'match:state',
        state: wireState,
      });

      if (next.finished && next.winnerSide) {
        void finishRoomMatch(
          room,
          next.winnerSide,
          next.timeRemainingSec <= 0 ? 'timeout' : 'normal',
          next.endReason || 'Match completed'
        );
      }
    }, TICK_INTERVAL_MS);
  }, 1000);
}

function handleUserLeaveRoom(userId: number, explicitLeave: boolean) {
  const client = connectedClients.get(userId);
  const code = client?.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (client) client.roomCode = null;
  if (!room) return;

  const isHost = room.host?.userId === userId;
  const isGuest = room.guest?.userId === userId;
  if (!isHost && !isGuest) return;

  if (room.status === 'PLAYING' || room.status === 'COUNTDOWN') {
    if (explicitLeave) {
      const winnerSide = isHost ? 'p2' : 'p1';
      const origHostId = room.host?.userId ?? 0;
      const origGuestId = room.guest?.userId ?? 0;
      if (isHost) room.host = null;
      else room.guest = null;
      void finishRoomMatch(room, winnerSide, 'forfeit', 'Opponent left the match', {
        hostId: origHostId,
        guestId: origGuestId,
        skipUserId: userId,
      });
      // Keep room cleaned if empty
      if (!room.host && !room.guest) {
        clearRoomTimers(room);
        rooms.delete(room.roomCode);
      }
      broadcastLobbySnapshot();
      return;
    }

    // Disconnect grace window (15s reconnect)
    const target = isHost ? room.host : room.guest;
    if (target) {
      target.connected = false;
      target.disconnectedAt = Date.now();
      target.input = emptyInput();
    }
    sendToRoom(room, {
      type: 'room:update',
      room: serializeRoom(room),
    });
    sendToRoom(room, {
      type: 'player:disconnected',
      userId,
      graceSec: Math.round(DISCONNECT_GRACE_MS / 1000),
    });

    if (room.graceTimer) clearTimeout(room.graceTimer);
    room.graceTimer = setTimeout(() => {
      const r = rooms.get(code);
      if (!r) return;
      const missingHost = r.host && !r.host.connected;
      const missingGuest = r.guest && !r.guest.connected;
      if (r.status === 'PLAYING' || r.status === 'COUNTDOWN') {
        if (missingHost && missingGuest) {
          clearRoomTimers(r);
          rooms.delete(code);
        } else if (missingHost) {
          void finishRoomMatch(r, 'p2', 'forfeit', 'Host disconnected');
        } else if (missingGuest) {
          void finishRoomMatch(r, 'p1', 'forfeit', 'Guest disconnected');
        }
      }
    }, DISCONNECT_GRACE_MS);

    broadcastLobbySnapshot();
    return;
  }

  // Waiting or Finished state
  if (isHost) {
    if (room.guest && room.guest.connected) {
      // Promote guest to host cleanly
      room.host = { ...room.guest, ready: true };
      room.guest = null;
      room.status = 'WAITING';
      sendToRoom(room, {
        type: 'room:update',
        room: serializeRoom(room),
      });
    } else {
      clearRoomTimers(room);
      rooms.delete(room.roomCode);
    }
  } else {
    room.guest = null;
    if (room.status === 'FINISHED') {
      room.status = 'WAITING';
    }
    sendToRoom(room, {
      type: 'room:update',
      room: serializeRoom(room),
    });
  }
  broadcastLobbySnapshot();
}

function attachClientToRoom(client: ConnectedClient, room: MultiplayerRoom, asHost: boolean) {
  const participant: RoomParticipant = {
    userId: client.userId,
    username: client.username,
    avatarUrl: client.avatarUrl,
    level: client.level,
    ready: asHost,
    connected: true,
    rematchVoted: false,
    disconnectedAt: null,
    input: emptyInput(),
  };
  if (asHost) room.host = participant;
  else room.guest = participant;
  client.roomCode = room.roomCode;

  sendJson(client.ws, {
    type: 'room:joined',
    room: serializeRoom(room),
    yourSide: asHost ? 'p1' : 'p2',
  });
  sendToRoom(room, {
    type: 'room:update',
    room: serializeRoom(room),
  });
  broadcastLobbySnapshot();
}

export function attachArcadeMultiplayerWebSocket(arcadeWss: WebSocketServer) {
  arcadeWss.on('connection', async (ws: WebSocket, request: http.IncomingMessage) => {
    let authedUserId: number | null = null;

    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const token = reqUrl.searchParams.get('token') || '';
      if (!token) {
        sendJson(ws, { type: 'error', error: 'Unauthorized multiplayer session.' });
        ws.close(1008, 'Unauthorized');
        return;
      }

      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || `${decoded.uid}@faiza.local`;
      const dbUser = await getOrCreateUser(
        decoded.uid,
        email,
        typeof decoded.name === 'string' ? decoded.name : null
      );

      const userSecProfile = await ensureUserProfile(dbUser.id);
      if (
        userSecProfile?.accountStatus === 'BANNED' ||
        userSecProfile?.accountStatus === 'SUSPENDED'
      ) {
        sendJson(ws, { type: 'error', error: 'Account access restricted.' });
        ws.close(1008, 'Forbidden');
        return;
      }

      const arcadeProfile = await ensureArcadePlayerProfile(dbUser.id);
      authedUserId = dbUser.id;

      // Close previous stale socket if same user opens another tab
      const previousClient = connectedClients.get(authedUserId);
      if (previousClient && previousClient.ws !== ws) {
        try {
          previousClient.ws.close(4001, 'Replaced by newer connection');
        } catch {
          // ignore
        }
      }

      const client: ConnectedClient = {
        ws,
        userId: authedUserId,
        username: arcadeProfile.username,
        avatarUrl: arcadeProfile.avatarUrl,
        level: arcadeProfile.level,
        roomCode: previousClient?.roomCode ?? null,
        rateTimestamps: [],
      };
      connectedClients.set(authedUserId, client);

      // Reconnect user to active match if they were in disconnect grace period
      let reconnectedRoom: MultiplayerRoom | null = null;
      if (client.roomCode && rooms.has(client.roomCode)) {
        const candidate = rooms.get(client.roomCode)!;
        if (candidate.host?.userId === client.userId) {
          candidate.host.connected = true;
          candidate.host.disconnectedAt = null;
          reconnectedRoom = candidate;
        } else if (candidate.guest?.userId === client.userId) {
          candidate.guest.connected = true;
          candidate.guest.disconnectedAt = null;
          reconnectedRoom = candidate;
        }
      } else {
        // Scan all rooms just in case client opened fresh tab within grace period
        for (const r of rooms.values()) {
          if (r.host?.userId === client.userId || r.guest?.userId === client.userId) {
            client.roomCode = r.roomCode;
            if (r.host?.userId === client.userId) {
              r.host.connected = true;
              r.host.disconnectedAt = null;
            }
            if (r.guest?.userId === client.userId) {
              r.guest.connected = true;
              r.guest.disconnectedAt = null;
            }
            reconnectedRoom = r;
            break;
          }
        }
      }

      sendJson(ws, {
        type: 'connected',
        user: {
          userId: client.userId,
          username: client.username,
          level: client.level,
        },
        ...getMultiplayerLobbySnapshot(),
      });

      if (reconnectedRoom) {
        const bothConnected =
          Boolean(!reconnectedRoom.host || reconnectedRoom.host.connected) &&
          Boolean(!reconnectedRoom.guest || reconnectedRoom.guest.connected);
        if (bothConnected && reconnectedRoom.graceTimer) {
          clearTimeout(reconnectedRoom.graceTimer);
          reconnectedRoom.graceTimer = undefined;
        }
        sendJson(ws, {
          type: 'room:joined',
          room: serializeRoom(reconnectedRoom),
          yourSide: reconnectedRoom.host?.userId === client.userId ? 'p1' : 'p2',
        });
        sendToRoom(reconnectedRoom, {
          type: 'room:update',
          room: serializeRoom(reconnectedRoom),
        });
        if (reconnectedRoom.status === 'PLAYING' && reconnectedRoom.matchState) {
          sendJson(ws, {
            type: 'match:state',
            state: stripWireMatchState(reconnectedRoom.matchState),
          });
        }
      }

      broadcastLobbySnapshot();

      ws.on('message', (raw) => {
        if (!authedUserId) return;
        const activeClient = connectedClients.get(authedUserId);
        if (!activeClient || activeClient.ws !== ws) return;

        // Per-socket flood guard: max 120 input/control packets per second
        const now = Date.now();
        activeClient.rateTimestamps = activeClient.rateTimestamps.filter((t) => now - t < 1000);
        if (activeClient.rateTimestamps.length >= 120) return;
        activeClient.rateTimestamps.push(now);

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'ping') {
          sendJson(ws, { type: 'pong', ts: now });
          return;
        }

        if (type === 'lobby:refresh') {
          sendJson(ws, {
            type: 'lobby:update',
            ...getMultiplayerLobbySnapshot(),
          });
          return;
        }

        if (type === 'room:create') {
          const gameId = isMultiplayerGameId(msg.gameId) ? msg.gameId : 'ping-pong';
          const isPrivate = Boolean(msg.isPrivate);
          handleUserLeaveRoom(activeClient.userId, true);

          const roomCode = generateRoomCode();
          const newRoom: MultiplayerRoom = {
            roomCode,
            gameId,
            isPrivate,
            status: 'WAITING',
            countdownSec: 0,
            host: null,
            guest: null,
            createdAt: new Date().toISOString(),
            startedAtMs: 0,
            matchState: null,
          };
          rooms.set(roomCode, newRoom);
          attachClientToRoom(activeClient, newRoom, true);
          return;
        }

        if (type === 'room:join') {
          const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
          const targetRoom = rooms.get(code);
          if (!targetRoom) {
            sendJson(ws, { type: 'error', error: 'Room not found or expired.' });
            return;
          }

          if (targetRoom.host?.userId === activeClient.userId || targetRoom.guest?.userId === activeClient.userId) {
            activeClient.roomCode = targetRoom.roomCode;
            if (targetRoom.host?.userId === activeClient.userId) targetRoom.host.connected = true;
            if (targetRoom.guest?.userId === activeClient.userId) targetRoom.guest.connected = true;
            sendJson(ws, {
              type: 'room:joined',
              room: serializeRoom(targetRoom),
              yourSide: targetRoom.host?.userId === activeClient.userId ? 'p1' : 'p2',
            });
            sendToRoom(targetRoom, { type: 'room:update', room: serializeRoom(targetRoom) });
            return;
          }

          if (targetRoom.guest) {
            sendJson(ws, { type: 'error', error: 'Room is already full (2/2 players).' });
            return;
          }
          if (targetRoom.status !== 'WAITING') {
            sendJson(ws, { type: 'error', error: 'Match already started in this room.' });
            return;
          }

          handleUserLeaveRoom(activeClient.userId, true);
          attachClientToRoom(activeClient, targetRoom, false);
          return;
        }

        if (type === 'room:matchmake') {
          const gameId = isMultiplayerGameId(msg.gameId) ? msg.gameId : 'ping-pong';
          handleUserLeaveRoom(activeClient.userId, true);

          let matchedRoom: MultiplayerRoom | null = null;
          for (const candidate of rooms.values()) {
            if (
              !candidate.isPrivate &&
              candidate.status === 'WAITING' &&
              candidate.gameId === gameId &&
              candidate.host &&
              !candidate.guest &&
              candidate.host.userId !== activeClient.userId
            ) {
              matchedRoom = candidate;
              break;
            }
          }

          if (matchedRoom) {
            attachClientToRoom(activeClient, matchedRoom, false);
          } else {
            const roomCode = generateRoomCode();
            const createdRoom: MultiplayerRoom = {
              roomCode,
              gameId,
              isPrivate: false,
              status: 'WAITING',
              countdownSec: 0,
              host: null,
              guest: null,
              createdAt: new Date().toISOString(),
              startedAtMs: 0,
              matchState: null,
            };
            rooms.set(roomCode, createdRoom);
            attachClientToRoom(activeClient, createdRoom, true);
          }
          return;
        }

        if (type === 'room:leave') {
          handleUserLeaveRoom(activeClient.userId, true);
          sendJson(ws, { type: 'room:left' });
          return;
        }

        const room = activeClient.roomCode ? rooms.get(activeClient.roomCode) : undefined;
        if (!room) return;

        if (type === 'room:ready') {
          if (room.status !== 'WAITING') return;
          const ready = Boolean(msg.ready);
          if (room.host?.userId === activeClient.userId) {
            room.host.ready = ready;
          } else if (room.guest?.userId === activeClient.userId) {
            room.guest.ready = ready;
          }
          sendToRoom(room, { type: 'room:update', room: serializeRoom(room) });
          return;
        }

        if (type === 'room:switch_game') {
          if (room.host?.userId !== activeClient.userId || room.status !== 'WAITING') return;
          if (!isMultiplayerGameId(msg.gameId)) return;
          room.gameId = msg.gameId;
          sendToRoom(room, { type: 'room:update', room: serializeRoom(room) });
          broadcastLobbySnapshot();
          return;
        }

        if (type === 'room:start') {
          if (room.host?.userId !== activeClient.userId) {
            sendJson(ws, { type: 'error', error: 'Only the room host can start the match.' });
            return;
          }
          if (!room.guest) {
            sendJson(ws, { type: 'error', error: 'Waiting for opponent to join.' });
            return;
          }
          if (!room.guest.ready) {
            sendJson(ws, { type: 'error', error: 'Opponent is not ready yet.' });
            return;
          }
          startCountdownAndMatch(room);
          return;
        }

        if (type === 'room:rematch') {
          if (room.status !== 'FINISHED' || !room.host || !room.guest) return;
          if (room.host.userId === activeClient.userId) room.host.rematchVoted = true;
          if (room.guest.userId === activeClient.userId) room.guest.rematchVoted = true;

          sendToRoom(room, { type: 'room:update', room: serializeRoom(room) });
          if (room.host.rematchVoted && room.guest.rematchVoted) {
            startCountdownAndMatch(room);
          }
          return;
        }

        if (type === 'room:input') {
          if (room.status !== 'PLAYING') return;
          const action = msg.action;
          const pressed = Boolean(msg.pressed);
          if (
            action !== 'UP' &&
            action !== 'DOWN' &&
            action !== 'LEFT' &&
            action !== 'RIGHT' &&
            action !== 'ACTION' &&
            action !== 'SECONDARY'
          ) {
            return;
          }
          const participant =
            room.host?.userId === activeClient.userId
              ? room.host
              : room.guest?.userId === activeClient.userId
                ? room.guest
                : null;
          if (participant) {
            participant.input[action] = pressed;
          }
        }
      });

      ws.on('close', () => {
        if (authedUserId !== null) {
          const cur = connectedClients.get(authedUserId);
          if (cur && cur.ws === ws) {
            handleUserLeaveRoom(authedUserId, false);
            connectedClients.delete(authedUserId);
            broadcastLobbySnapshot();
          }
        }
      });
    } catch (err) {
      console.error('Arcade WebSocket error:', err);
      sendJson(ws, { type: 'error', error: 'Multiplayer authentication failed.' });
      ws.close(1008, 'Authentication error');
    }
  });
}
