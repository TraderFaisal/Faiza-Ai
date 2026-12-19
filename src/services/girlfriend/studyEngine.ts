export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';

export interface StudyGoalItem {
  id: string;
  title: string;
  subject: string;
  completed: boolean;
  createdAt: string;
}

export interface StudySessionStats {
  sessionsCompleted: number;
  minutesFocused: number;
  lastSessionAt: string | null;
  selectedSubject: string;
  goals: StudyGoalItem[];
}

export const STUDY_SUBJECTS: string[] = [
  'General',
  'Mathematics',
  'Physics',
  'Programming',
  'English',
  'Bangla',
  'Biology',
  'History',
  'Business',
  'Exam Prep',
];

export const POMODORO_PRESETS: Record<PomodoroPhase, { label: string; minutes: number }> = {
  focus: { label: 'Focus', minutes: 25 },
  short_break: { label: 'Short Break', minutes: 5 },
  long_break: { label: 'Long Break', minutes: 15 },
};

export const GAMING_MOODS = [
  { id: 'hype', label: 'Hype', emoji: '🔥', emotion: 'ENERGETIC' as const, line: 'Game mode ON! আজকে high score break করি!' },
  { id: 'chill', label: 'Chill', emoji: '😌', emotion: 'RELAXED' as const, line: 'No rush, cozy chill gaming vibe!' },
  { id: 'tactical', label: 'Tactical', emoji: '🧠', emotion: 'FOCUSED' as const, line: 'Sharp focus, smart moves, clean win!' },
  { id: 'funny', label: 'Funny', emoji: '🤭', emotion: 'WITTY' as const, line: 'Win হোক বা lose, হাসি বন্ধ হবে না!' },
];

export interface GamingTriviaQuestion {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  funFact: string;
}

export const GAMING_QUICK_QUIZ: GamingTriviaQuestion[] = [
  {
    id: 'nokia-snake',
    question: 'Which iconic Nokia game first shipped on the Nokia 6110 in 1997?',
    options: ['Snake', 'Space Impact', 'Bounce', 'Tetris'],
    answerIndex: 0,
    funFact: 'Taneli Armanto created the original Nokia Snake — and you can play Snake Xenzia right inside FAIZA Arcade!',
  },
  {
    id: 'tetris-blocks',
    question: 'How many squares are in every standard Tetris piece (tetromino)?',
    options: ['3', '4', '5', '6'],
    answerIndex: 1,
    funFact: 'Every tetromino is built from exactly 4 connected squares ("tetra" means four).',
  },
  {
    id: 'pacman-color',
    question: 'What is the color of Blinky, the red ghost in Pac-Man?',
    options: ['Cyan', 'Pink', 'Red', 'Orange'],
    answerIndex: 2,
    funFact: 'Blinky is the red ghost that directly chases the player.',
  },
  {
    id: 'healthy-break',
    question: 'What is a healthy screen break habit during long gaming sessions?',
    options: ['20-20-20 eye rule', 'Skip water', 'Zero sleep', 'Dim screen to 0%'],
    answerIndex: 0,
    funFact: 'Every 20 minutes, look 20 feet away for 20 seconds and drink water!',
  },
];

export const BREAK_REMINDERS = [
  '💧 একটু পানি খেয়ে নাও — eyes & wrists relax করো!',
  '👀 20-20-20 rule: ২০ সেকেন্ড দূরের কিছু দেখো।',
  '🙆 কাঁধটা একটু stretch করো, তারপর পরের রাউন্ড!',
  '🌿 লম্বা শ্বাস নাও — calm mind = better focus!',
];

const STUDY_STORAGE_KEY = 'faiza_gf_study_stats_v1';

export const DEFAULT_STUDY_STATS: StudySessionStats = {
  sessionsCompleted: 0,
  minutesFocused: 0,
  lastSessionAt: null,
  selectedSubject: 'General',
  goals: [],
};

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadStudyStats(): StudySessionStats {
  if (!hasStorage()) return { ...DEFAULT_STUDY_STATS, goals: [] };
  try {
    const raw = window.localStorage.getItem(STUDY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STUDY_STATS, goals: [] };
    const parsed = JSON.parse(raw) as Partial<StudySessionStats>;
    return {
      sessionsCompleted: Math.max(0, Number(parsed.sessionsCompleted) || 0),
      minutesFocused: Math.max(0, Number(parsed.minutesFocused) || 0),
      lastSessionAt: parsed.lastSessionAt || null,
      selectedSubject:
        typeof parsed.selectedSubject === 'string' && parsed.selectedSubject.trim()
          ? parsed.selectedSubject
          : 'General',
      goals: Array.isArray(parsed.goals) ? parsed.goals.slice(0, 40) : [],
    };
  } catch {
    return { ...DEFAULT_STUDY_STATS, goals: [] };
  }
}

export function saveStudyStats(stats: StudySessionStats): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

export function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
