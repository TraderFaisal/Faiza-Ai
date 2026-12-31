export type EduClassLevel = '9' | '10';
export type EduExplanationLanguage = 'bangla' | 'banglish' | 'english';
export type EduDifficulty = 'easy' | 'medium' | 'hard';
export type EduExamType = 'ssc_mock' | 'school' | 'custom';
export type EduPriority = 'low' | 'medium' | 'high';
export type EduHomeworkStatus = 'pending' | 'in_progress' | 'completed';
export type EduEnglishLevel = 'beginner' | 'intermediate' | 'advanced';
export type EduEnglishMode = 'conversation' | 'daily_challenge' | 'ielts';
export type EduBanglaMode =
  | 'spelling_grammar'
  | 'sentence_polish'
  | 'punctuation'
  | 'sadhu_to_chalit'
  | 'chalit_to_sadhu'
  | 'essay_improve'
  | 'paragraph'
  | 'formal'
  | 'informal';

export type EduToolId =
  | 'home'
  | 'tutor'
  | 'math'
  | 'mcq'
  | 'exam'
  | 'ocr'
  | 'pdf'
  | 'homework'
  | 'english'
  | 'bangla';

export interface NctbChapter {
  id: string;
  number: string;
  title: string;
  titleBn?: string;
  topics: string[];
  classLevel: EduClassLevel | '9-10';
}

export interface NctbSubject {
  id: string;
  name: string;
  nameBn: string;
  group: 'compulsory' | 'science' | 'business' | 'general';
  textbookTitle: string;
  editionNote: string;
  chapters: NctbChapter[];
}

export interface EduStudentProfile {
  studentName: string;
  classLevel: EduClassLevel;
  board: string;
  preferredLanguage: EduExplanationLanguage;
  memoryConsent: boolean;
  targetExamName: string;
  targetExamDate: string | null;
  dailyGoalMinutes: number;
  selectedSubjectId: string | null;
  learningNotesSummary: string;
  updatedAt: string;
}

export interface EduTutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageAttached?: boolean;
  language?: EduExplanationLanguage;
  sourceNotice?: string;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduStudyNoteItem {
  id: string;
  title: string;
  content: string;
  subject: string;
  chapter: string;
  createdAt: string;
}

export interface EduTutorSession {
  id: string;
  title: string;
  classLevel: EduClassLevel;
  subjectId: string;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  language: EduExplanationLanguage;
  curriculumEdition: string;
  messages: EduTutorMessage[];
  studyNotes: EduStudyNoteItem[];
  updatedAt: string;
  createdAt: string;
}

export interface EduMathStep {
  stepNumber: number;
  title: string;
  expression: string;
  explanation: string;
}

export interface EduMathGraphSpec {
  expression: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  label: string;
  pointsOfInterest?: Array<{ x: number; y: number; label: string }>;
}

export interface EduMathResult {
  id: string;
  category: string;
  problemText: string;
  language: EduExplanationLanguage;
  detectedEquation: string;
  finalAnswer: string;
  steps: EduMathStep[];
  formulasUsed: Array<{ name: string; formula: string; note: string }>;
  verification: { status: 'verified' | 'estimated' | 'check_needed'; detail: string };
  studentMistakeAnalysis: {
    hasMistake: boolean;
    summary: string;
    correctionHint: string;
  } | null;
  graph: EduMathGraphSpec | null;
  imageAttached: boolean;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduMcqQuestion {
  id: string;
  subjectId: string;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty: EduDifficulty;
  sourceNote?: string;
}

export interface EduMcqSet {
  id: string;
  title: string;
  classLevel: EduClassLevel;
  subjectId: string;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  difficulty: EduDifficulty;
  questionCount: number;
  questions: EduMcqQuestion[];
  bestScore: number | null;
  attemptsCount: number;
  lastScore: number | null;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduExamAnalysis {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  scorePercent: number;
  estimatedGpaLabel: string;
  subjectBreakdown: Array<{
    subjectName: string;
    total: number;
    correct: number;
    accuracy: number;
  }>;
  weakChapters: Array<{
    subjectName: string;
    chapterTitle: string;
    wrongCount: number;
    total: number;
    accuracy: number;
  }>;
  improvementPlan: string | null;
}

export interface EduExamRecord {
  id: string;
  title: string;
  examType: EduExamType;
  classLevel: EduClassLevel;
  subjectIds: string[];
  subjectNames: string[];
  chapterTitle: string;
  durationSec: number;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  status: 'in_progress' | 'submitted';
  autoSubmitted: boolean;
  parentExamId: string | null;
  questions: EduMcqQuestion[];
  answers: Record<string, number>;
  reviewFlags: string[];
  analysis: EduExamAnalysis | null;
  createdAt: string;
}

export interface EduOcrScan {
  id: string;
  title: string;
  sourceMode: 'upload' | 'camera';
  detectedLanguage: string;
  rawText: string;
  formattedText: string;
  suggestedCorrections: string | null;
  correctionSummary: string | null;
  correctionStatus: 'none' | 'suggested' | 'approved' | 'rejected';
  activeText: string;
  mathFormulas: string[];
  headings: string[];
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduPdfPageChunk {
  pageNumber: number;
  text: string;
  heading?: string;
}

export interface EduPdfFlashcard {
  id: string;
  front: string;
  back: string;
  pageNumber: number | null;
}

export interface EduPdfQaEntry {
  id: string;
  question: string;
  answer: string;
  citations: Array<{ pageNumber: number; snippet: string }>;
  createdAt: string;
}

export interface EduPdfDocument {
  id: string;
  title: string;
  subjectName: string;
  chapterTitle: string;
  filename: string;
  pageCount: number;
  sizeBytes: number;
  summary: string | null;
  shortNotes: string | null;
  detailedNotes: string | null;
  definitions: Array<{ term: string; definition: string; pageNumber: number | null }>;
  formulas: Array<{ name: string; formula: string; note: string; pageNumber: number | null }>;
  revisionSheet: string | null;
  flashcards: EduPdfFlashcard[];
  generatedMcqs: EduMcqQuestion[];
  qaHistory: EduPdfQaEntry[];
  chunkCount: number;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduHomeworkItem {
  id: string;
  title: string;
  subjectName: string;
  chapterTitle: string;
  dueDate: string;
  priority: EduPriority;
  estimatedMinutes: number;
  scheduledDate: string | null;
  scheduledSlot: string | null;
  status: EduHomeworkStatus;
  notes: string;
  reminderEnabled: boolean;
  reminderAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EduEnglishTurn {
  id: string;
  level: EduEnglishLevel;
  mode: EduEnglishMode;
  userText: string;
  replyText: string;
  correctedText: string;
  pronunciationFeedback: string;
  grammarNotesBn: string;
  vocabularyUpgrades: Array<{ basic: string; better: string; meaningBn: string }>;
  fluencyScore: number;
  fluencyAdvice: string;
  encouragement: string;
  dailyPrompt?: string;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduBanglaCheckResult {
  id: string;
  mode: EduBanglaMode;
  originalText: string;
  correctedText: string;
  changes: Array<{ original: string; corrected: string; rule: string }>;
  summaryNote: string;
  styleRegister: string;
  provider?: string;
  model?: string;
  createdAt: string;
}

export interface EduOverviewResponse {
  profile: EduStudentProfile;
  stats: {
    tutorSessionsCount: number;
    mathSolvedCount: number;
    mcqSetsCount: number;
    examsCompletedCount: number;
    avgExamScore: number | null;
    ocrScansCount: number;
    pdfDocsCount: number;
    homeworkCompletedCount: number;
    homeworkPendingCount: number;
    englishSessionsCount: number;
    banglaChecksCount: number;
    studyStreakDays: number;
    weeklyMinutesLogged: number;
  };
  recentSessions: Array<{
    id: string;
    title: string;
    subjectName: string;
    chapterTitle: string;
    classLevel: EduClassLevel;
    updatedAt: string;
    messageCount: number;
  }>;
  upcomingHomework: EduHomeworkItem[];
  activeExam: {
    id: string;
    title: string;
    endsAt: string;
    durationSec: number;
    questionCount: number;
  } | null;
  recentExams: Array<{
    id: string;
    title: string;
    examType: EduExamType;
    scorePercent: number | null;
    status: 'in_progress' | 'submitted';
    submittedAt: string | null;
  }>;
  providersAvailable: string[];
}
