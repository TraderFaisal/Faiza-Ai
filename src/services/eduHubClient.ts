import { auth } from '../lib/firebase.ts';
import { getDeviceHeaders } from './deviceClient.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../utils/safeJson.ts';
import type {
  EduBanglaCheckResult,
  EduBanglaMode,
  EduClassLevel,
  EduDifficulty,
  EduEnglishLevel,
  EduEnglishMode,
  EduEnglishTurn,
  EduExamAnalysis,
  EduExamRecord,
  EduExamType,
  EduExplanationLanguage,
  EduHomeworkItem,
  EduHomeworkStatus,
  EduMathResult,
  EduMcqSet,
  EduOcrScan,
  EduOverviewResponse,
  EduPdfDocument,
  EduPriority,
  EduStudentProfile,
  EduStudyNoteItem,
  EduTutorSession,
} from '../types/eduHub.ts';

async function getBearerHeaders(isFormData = false): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to access AI Sir Education Hub.');
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function reqJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const headers = await getBearerHeaders(isFormData);
  const res = await fetchWithRetry(resolveApiUrl(path), {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `Education Hub API (${path})`);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, `Education Hub API (${path})`);
}

async function reqBlob(path: string, body?: unknown): Promise<Blob> {
  const headers = await getBearerHeaders(false);
  const res = await fetch(resolveApiUrl(path), {
    method: 'POST',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `Education Hub Export (${path})`);
    throw new Error(detail.message);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    await safeParseJsonResponse(res, `Education Hub Export (${path})`);
  }
  return res.blob();
}

export const eduHubClient = {
  // Overview & Profile
  getOverview: () => reqJson<EduOverviewResponse>('/api/edu/overview'),
  getProfile: () => reqJson<{ profile: EduStudentProfile }>('/api/edu/profile'),
  updateProfile: (patch: Partial<EduStudentProfile>) =>
    reqJson<{ profile: EduStudentProfile }>('/api/edu/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // 1. NCTB Smart Tutor
  listTutorSessions: () => reqJson<{ sessions: EduTutorSession[] }>('/api/edu/tutor/sessions'),
  createTutorSession: (payload: {
    subjectId: string;
    classLevel: EduClassLevel;
    chapterTitle: string;
    topic?: string;
    language: EduExplanationLanguage;
    title?: string;
  }) =>
    reqJson<{ session: EduTutorSession }>('/api/edu/tutor/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTutorSession: (id: string) =>
    reqJson<{ session: EduTutorSession }>(`/api/edu/tutor/sessions/${encodeURIComponent(id)}`),
  deleteTutorSession: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/tutor/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  askTutor: (
    sessionId: string,
    payload: { question: string; language: EduExplanationLanguage; beginnerMode?: boolean; image?: File | null }
  ) => {
    const fd = new FormData();
    fd.append('question', payload.question);
    fd.append('language', payload.language);
    fd.append('beginnerMode', String(Boolean(payload.beginnerMode)));
    if (payload.image) fd.append('image', payload.image);
    return reqJson<{ session: EduTutorSession }>(
      `/api/edu/tutor/sessions/${encodeURIComponent(sessionId)}/ask`,
      { method: 'POST', body: fd }
    );
  },
  generateTutorNotes: (sessionId: string) =>
    reqJson<{ note: EduStudyNoteItem; session: EduTutorSession }>(
      `/api/edu/tutor/sessions/${encodeURIComponent(sessionId)}/notes`,
      { method: 'POST' }
    ),

  // 2. Math Solver
  listMathHistory: () => reqJson<{ history: EduMathResult[] }>('/api/edu/math/history'),
  deleteMathEntry: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/math/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  solveMath: (payload: {
    problemText: string;
    studentAttempt?: string;
    category: string;
    language: EduExplanationLanguage;
    image?: File | null;
  }) => {
    const fd = new FormData();
    fd.append('problemText', payload.problemText);
    fd.append('studentAttempt', payload.studentAttempt || '');
    fd.append('category', payload.category);
    fd.append('language', payload.language);
    if (payload.image) fd.append('image', payload.image);
    return reqJson<{ result: EduMathResult }>('/api/edu/math/solve', { method: 'POST', body: fd });
  },

  // 3. MCQ Generator
  listMcqSets: () => reqJson<{ sets: EduMcqSet[] }>('/api/edu/mcq/sets'),
  generateMcqSet: (payload: {
    classLevel: EduClassLevel;
    subjectId: string;
    chapterTitle: string;
    topic?: string;
    difficulty: EduDifficulty;
    count: number;
    language: EduExplanationLanguage;
  }) =>
    reqJson<{ set: EduMcqSet }>('/api/edu/mcq/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  recordMcqAttempt: (id: string, answers: Record<string, number>) =>
    reqJson<{ analysis: EduExamAnalysis; bestScore: number; attemptsCount: number }>(
      `/api/edu/mcq/sets/${encodeURIComponent(id)}/attempt`,
      { method: 'POST', body: JSON.stringify({ answers }) }
    ),
  deleteMcqSet: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/mcq/sets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  exportMcqPdf: (id: string, includeAnswerKey = true) =>
    reqBlob(`/api/edu/mcq/sets/${encodeURIComponent(id)}/export-pdf`, { includeAnswerKey }),

  // 4. Exam Simulator
  listExams: () => reqJson<{ exams: EduExamRecord[] }>('/api/edu/exams'),
  createExam: (payload: {
    title?: string;
    examType: EduExamType;
    classLevel: EduClassLevel;
    subjectIds: string[];
    chapterTitle?: string;
    topic?: string;
    difficulty: EduDifficulty;
    questionCount: number;
    durationMinutes: number;
    language: EduExplanationLanguage;
  }) =>
    reqJson<{ exam: EduExamRecord }>('/api/edu/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveExamProgress: (id: string, answers: Record<string, number>, reviewFlags: string[]) =>
    reqJson<{ exam: EduExamRecord }>(`/api/edu/exams/${encodeURIComponent(id)}/progress`, {
      method: 'PATCH',
      body: JSON.stringify({ answers, reviewFlags }),
    }),
  submitExam: (id: string, answers: Record<string, number>, autoSubmitted = false) =>
    reqJson<{ exam: EduExamRecord }>(`/api/edu/exams/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, autoSubmitted }),
    }),
  retryWrongExam: (id: string) =>
    reqJson<{ exam: EduExamRecord }>(`/api/edu/exams/${encodeURIComponent(id)}/retry-wrong`, {
      method: 'POST',
    }),
  generateExamPlan: (id: string) =>
    reqJson<{ exam: EduExamRecord }>(`/api/edu/exams/${encodeURIComponent(id)}/improvement-plan`, {
      method: 'POST',
    }),
  deleteExam: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/exams/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  exportExamPdf: (id: string) => reqBlob(`/api/edu/exams/${encodeURIComponent(id)}/export-pdf`),

  // 5. Handwriting Scanner (OCR)
  listOcrScans: () => reqJson<{ scans: EduOcrScan[] }>('/api/edu/ocr/scans'),
  scanHandwriting: (payload: { image: File; sourceMode: 'upload' | 'camera'; title?: string }) => {
    const fd = new FormData();
    fd.append('image', payload.image);
    fd.append('sourceMode', payload.sourceMode);
    if (payload.title) fd.append('title', payload.title);
    return reqJson<{ scan: EduOcrScan }>('/api/edu/ocr/scan', { method: 'POST', body: fd });
  },
  proofreadOcrScan: (id: string) =>
    reqJson<{ scan: EduOcrScan }>(`/api/edu/ocr/scans/${encodeURIComponent(id)}/proofread`, {
      method: 'POST',
    }),
  applyOcrDecision: (id: string, decision: 'approve' | 'reject') =>
    reqJson<{ scan: EduOcrScan }>(`/api/edu/ocr/scans/${encodeURIComponent(id)}/apply`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),
  exportOcrPdf: (id: string, version: 'active' | 'raw' = 'active') =>
    reqBlob(`/api/edu/ocr/scans/${encodeURIComponent(id)}/export-pdf`, { version }),
  deleteOcrScan: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/ocr/scans/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // 6. PDF Study Notes
  listPdfDocs: () => reqJson<{ docs: EduPdfDocument[] }>('/api/edu/pdf/docs'),
  uploadPdf: (payload: { pdf: File; title?: string; subjectName?: string; chapterTitle?: string }) => {
    const fd = new FormData();
    fd.append('pdf', payload.pdf);
    if (payload.title) fd.append('title', payload.title);
    if (payload.subjectName) fd.append('subjectName', payload.subjectName);
    if (payload.chapterTitle) fd.append('chapterTitle', payload.chapterTitle);
    return reqJson<{ doc: EduPdfDocument }>('/api/edu/pdf/upload', { method: 'POST', body: fd });
  },
  generatePdfArtifact: (
    id: string,
    kind: 'summary' | 'shortNotes' | 'detailedNotes' | 'definitions' | 'formulas' | 'revisionSheet' | 'flashcards' | 'mcqs',
    language: EduExplanationLanguage
  ) =>
    reqJson<{ doc: EduPdfDocument }>(`/api/edu/pdf/docs/${encodeURIComponent(id)}/generate`, {
      method: 'POST',
      body: JSON.stringify({ kind, language }),
    }),
  askPdf: (id: string, question: string, language: EduExplanationLanguage) =>
    reqJson<{ doc: EduPdfDocument }>(`/api/edu/pdf/docs/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question, language }),
    }),
  exportPdfNotes: (id: string) => reqBlob(`/api/edu/pdf/docs/${encodeURIComponent(id)}/export-pdf`),
  deletePdfDoc: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/pdf/docs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // 7. Homework Planner
  listHomework: () => reqJson<{ items: EduHomeworkItem[] }>('/api/edu/homework'),
  createHomework: (payload: {
    title: string;
    subjectName: string;
    chapterTitle?: string;
    dueDate: string;
    priority: EduPriority;
    estimatedMinutes: number;
    scheduledDate?: string;
    scheduledSlot?: string;
    notes?: string;
    reminderEnabled?: boolean;
    reminderAt?: string | null;
  }) =>
    reqJson<{ item: EduHomeworkItem }>('/api/edu/homework', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateHomework: (
    id: string,
    patch: Partial<{
      title: string;
      subjectName: string;
      chapterTitle: string;
      dueDate: string;
      priority: EduPriority;
      estimatedMinutes: number;
      scheduledDate: string;
      scheduledSlot: string;
      status: EduHomeworkStatus;
      notes: string;
      reminderEnabled: boolean;
      reminderAt: string | null;
    }>
  ) =>
    reqJson<{ item: EduHomeworkItem }>(`/api/edu/homework/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  smartPlanHomework: (dailyGoalMinutes?: number) =>
    reqJson<{ items: EduHomeworkItem[]; scheduledCount: number; dailyGoalMinutes: number }>(
      '/api/edu/homework/smart-plan',
      { method: 'POST', body: JSON.stringify({ dailyGoalMinutes }) }
    ),
  deleteHomework: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/homework/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // 8. English Speaking Coach
  listEnglishHistory: () => reqJson<{ turns: EduEnglishTurn[] }>('/api/edu/english/history'),
  practiceEnglish: (payload: {
    userText: string;
    level: EduEnglishLevel;
    mode: EduEnglishMode;
    dailyPrompt?: string;
  }) =>
    reqJson<{ turn: EduEnglishTurn }>('/api/edu/english/practice', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteEnglishTurn: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/english/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // 9. Bangla Grammar Checker
  listBanglaHistory: () => reqJson<{ checks: EduBanglaCheckResult[] }>('/api/edu/bangla/history'),
  checkBangla: (payload: { text: string; mode: EduBanglaMode }) =>
    reqJson<{ result: EduBanglaCheckResult }>('/api/edu/bangla/check', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBanglaCheck: (id: string) =>
    reqJson<{ ok: true }>(`/api/edu/bangla/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
