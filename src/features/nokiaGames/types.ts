export type NokiaGameId =
  | 'snake'
  | 'space-impact'
  | 'bounce'
  | 'tetris'
  | 'car-racing'
  | 'pixel-soccer'
  | 'ping-pong'
  | 'brick-breaker'
  | 'memory-match';

export type NokiaDifficulty = 'easy' | 'normal' | 'hard';

export type NokiaScreenState =
  | 'BOOT'
  | 'MENU'
  | 'LOADING'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export type NokiaInputAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'ACTION'
  | 'SECONDARY'
  | 'CONFIRM'
  | 'P2_UP'
  | 'P2_DOWN'
  | 'PAUSE'
  | 'BACK'
  | 'RESTART'
  | 'SOUND_TOGGLE';

export interface NokiaEngineOptions {
  difficulty?: NokiaDifficulty;
  twoPlayer?: boolean;
}

export interface NokiaGameMeta {
  id: NokiaGameId;
  title: string;
  genre: string;
  subtitle: string;
  controlsSummary: string;
  supportsTwoPlayer?: boolean;
  keypadLegend: Array<{ key: string; action: string }>;
}

export const NOKIA_GAMES_CATALOG: NokiaGameMeta[] = [
  {
    id: 'snake',
    title: 'Snake Xenzia',
    genre: 'Arcade',
    subtitle: 'Guide the green pixel snake, eat dots & bonus bugs, beat your record.',
    controlsSummary: '2/4/6/8 or Arrows steer · 5/Space quick turn · 7 Pause · 9 Restart',
    keypadLegend: [
      { key: '2 / ▲', action: 'Up' },
      { key: '8 / ▼', action: 'Down' },
      { key: '4 / 6', action: 'Left / Right' },
      { key: '7', action: 'Pause' },
    ],
  },
  {
    id: 'space-impact',
    title: 'Space Impact',
    genre: 'Shooter',
    subtitle: 'Side-scrolling starfighter shooter with waves, boss fights & missiles.',
    controlsSummary: '2/4/6/8 fly ship · 5 Fire laser · 1 Missile · 7 Pause',
    keypadLegend: [
      { key: '2/4/6/8', action: 'Fly Ship' },
      { key: '5 / #', action: 'Fire Laser' },
      { key: '1', action: 'Missile' },
      { key: '7', action: 'Pause' },
    ],
  },
  {
    id: 'bounce',
    title: 'Bounce',
    genre: 'Platformer',
    subtitle: 'Roll the red bouncing ball through rings, bounce pads & spike traps.',
    controlsSummary: '4/6 roll · 2/5/Space jump · collect all rings to unlock exit gate',
    keypadLegend: [
      { key: '4 / 6', action: 'Roll L/R' },
      { key: '2 / 5', action: 'Jump' },
      { key: '7', action: 'Pause' },
      { key: '9', action: 'Restart' },
    ],
  },
  {
    id: 'tetris',
    title: 'Tetris Classic',
    genre: 'Puzzle',
    subtitle: 'Seven classic falling blocks, wall-kick rotation & multi-line clears.',
    controlsSummary: '4/6 move · 2/5 rotate · 8 soft drop · 1 or # hard drop',
    keypadLegend: [
      { key: '4 / 6', action: 'Move L/R' },
      { key: '2 / 5', action: 'Rotate' },
      { key: '8 / ▼', action: 'Soft Drop' },
      { key: '1 / #', action: 'Hard Drop' },
    ],
  },
  {
    id: 'car-racing',
    title: 'Retro Car Racing',
    genre: 'Racing',
    subtitle: 'Dodge AI traffic on a scrolling pixel highway at escalating speeds.',
    controlsSummary: '4/6 change lane · 2 turbo boost · 8 brake · 5 nitro dash',
    keypadLegend: [
      { key: '4 / 6', action: 'Steer L/R' },
      { key: '2 / 8', action: 'Boost / Brake' },
      { key: '1 / 5', action: 'Nitro Burst' },
      { key: '7', action: 'Pause' },
    ],
  },
  {
    id: 'pixel-soccer',
    title: 'Pixel Soccer',
    genre: 'Sports',
    subtitle: 'Top-down retro football match with pass, shoot, AI rival & match timer.',
    controlsSummary: '2/4/6/8 move player · 5 Shoot · 1 Pass / Dash · outscore CPU in 90s',
    keypadLegend: [
      { key: '2/4/6/8', action: 'Dribble' },
      { key: '5 / #', action: 'Shoot Goal' },
      { key: '1', action: 'Pass / Dash' },
      { key: '7', action: 'Pause' },
    ],
  },
  {
    id: 'ping-pong',
    title: 'Pocket Ping Pong',
    genre: 'Sports',
    subtitle: 'Classic pixel Pong rally with AI opponent or 2-player local match.',
    controlsSummary: '2/8 (or W/S) move P1 · Up/Down moves P2 in 2P mode · 1 toggle 1P/2P',
    supportsTwoPlayer: true,
    keypadLegend: [
      { key: '2 / 8', action: 'P1 Up/Down' },
      { key: '▲ / ▼', action: 'P2 (2P Mode)' },
      { key: '1', action: '1P / 2P Mode' },
      { key: '5 / #', action: 'Serve / Smash' },
    ],
  },
  {
    id: 'brick-breaker',
    title: 'Brick Breaker',
    genre: 'Arcade',
    subtitle: 'Smash multi-color pixel bricks, catch power-ups & clear 3 arcade stages.',
    controlsSummary: '4/6 move paddle · 5 launch / magnet release · 1 laser paddle shot',
    keypadLegend: [
      { key: '4 / 6', action: 'Move Paddle' },
      { key: '5 / #', action: 'Launch Ball' },
      { key: '1', action: 'Laser Shot' },
      { key: '7', action: 'Pause' },
    ],
  },
  {
    id: 'memory-match',
    title: 'Memory Match',
    genre: 'Puzzle',
    subtitle: 'Flip retro pixel cards to match pairs quickly in fewest moves.',
    controlsSummary: '2/4/6/8 move cursor · 5/# or Tap card to flip · 1 hint peek',
    keypadLegend: [
      { key: '2/4/6/8', action: 'Move Cursor' },
      { key: '5 / #', action: 'Flip Card' },
      { key: '1', action: 'Quick Peek' },
      { key: '7', action: 'Pause' },
    ],
  },
];

export interface NokiaGameEngineSnapshot {
  score: number;
  lives?: number;
  level?: number;
  statusText?: string;
  gameOver: boolean;
  gameOverReason?: string;
  victory?: boolean;
}

export interface NokiaGameEngine {
  readonly id: NokiaGameId;
  reset: () => void;
  update: (dtMs: number) => void;
  render: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  handleAction: (action: NokiaInputAction, isPressed: boolean) => void;
  handlePointerTap?: (normX: number, normY: number) => void;
  getSnapshot: () => NokiaGameEngineSnapshot;
  getProgressState?: () => unknown;
  restoreProgressState?: (state: unknown) => boolean;
}
