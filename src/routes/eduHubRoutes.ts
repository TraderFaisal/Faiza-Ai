import crypto from 'node:crypto';
import express, { type Response } from 'express';
import multer from 'multer';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  eduExams,
  eduHomeworkItems,
  eduMathHistory,
  eduMcqSets,
  eduOcrScans,
  eduPdfDocuments,
  eduPracticeLogs,
  eduStudentProfiles,
  eduTutorSessions,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { getSubjectById, NCTB_BOARDS, NCTB_CURRICULUM_NOTICE, NCTB_SUBJECTS } from '../data/nctbCurriculum.ts';
import { getMultiAgentProviderAvailability } from '../services/multiAgent/providerHub.ts';
import {
  extractPdfPagesViaGemini,
  friendlyEduAiError,
  parseLooseJson,
  runEduTextOrVision,
} from '../services/eduHub/aiService.ts';
import {
  buildBalancedHomeworkSchedule,
  extractIncorrectQuestions,
  isExamExpired,
  scoreExamAttempt,
} from '../services/eduHub/examScorer.ts';
import {
  buildGroundedContextBlock,
  retrieveRelevantPdfChunks,
} from '../services/eduHub/retrievalService.ts';
import {
  renderDocumentTextPdf,
  renderExamReportPdf,
  renderMcqPdf,
} from '../services/eduHub/pdfExportService.ts';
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
  EduMathGraphSpec,
  EduMathResult,
  EduMcqQuestion,
  EduOcrScan,
  EduPdfDocument,
  EduPdfFlashcard,
  EduPdfPageChunk,
  EduPdfQaEntry,
  EduPriority,
  EduStudentProfile,
  EduStudyNoteItem,
  EduTutorMessage,
  EduTutorSession,
} from '../types/eduHub.ts';

type RateLimitFn = (key: string, maxRequests?: number, windowMs?: number) => boolean;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_LANGS = new Set<EduExplanationLanguage>(['bangla', 'banglish', 'english']);
const ALLOWED_DIFF = new Set<EduDifficulty>(['easy', 'medium', 'hard']);
const ALLOWED_EXAM_TYPES = new Set<EduExamType>(['ssc_mock', 'school', 'custom']);
const ALLOWED_PRIORITIES = new Set<EduPriority>(['low', 'medium', 'high']);
const ALLOWED_HW_STATUS = new Set<EduHomeworkStatus>(['pending', 'in_progress', 'completed']);
const ALLOWED_ENG_LEVELS = new Set<EduEnglishLevel>(['beginner', 'intermediate', 'advanced']);
const ALLOWED_ENG_MODES = new Set<EduEnglishMode>(['conversation', 'daily_challenge', 'ielts']);
const ALLOWED_BANGLA_MODES = new Set<EduBanglaMode>([
  'spelling_grammar',
  'sentence_polish',
  'punctuation',
  'sadhu_to_chalit',
  'chalit_to_sadhu',
  'essay_improve',
  'paragraph',
  'formal',
  'informal',
]);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_MIMES.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only PNG, JPG, or WebP images are supported.'));
  },
});

const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 14 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF documents are supported.'));
    }
  },
});

function isPdfMagicBytes(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

function isValidUuid(id: string): boolean {
  return UUID_RE.test(id);
}

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function sanitizeFilename(name: string, fallback: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return cleaned || fallback;
}

function languageDirective(lang: EduExplanationLanguage): string {
  if (lang === 'bangla') {
    return 'Explain clearly in simple, warm, natural Bangladeshi Bengali (বাংলা ইউনিকোড). Keep technical/math terms alongside Bangla where helpful for Class 9–10 students.';
  }
  if (lang === 'banglish') {
    return 'Explain clearly in natural, friendly Banglish (Romanized Bangla mixed cleanly with English study terms). Avoid Bengali Unicode characters so it reads smoothly as Banglish.';
  }
  return 'Explain clearly in simple, encouraging English suitable for Bangladesh NCTB Class 9–10 students.';
}

async function getOrInitProfile(userId: number, fallbackName?: string | null): Promise<EduStudentProfile> {
  const existing = await db
    .select()
    .from(eduStudentProfiles)
    .where(eq(eduStudentProfiles.userId, userId))
    .limit(1);

  if (existing[0]) {
    const p = existing[0];
    return {
      studentName: p.studentName,
      classLevel: p.classLevel === '9' ? '9' : '10',
      board: p.board,
      preferredLanguage: ALLOWED_LANGS.has(p.preferredLanguage as EduExplanationLanguage)
        ? (p.preferredLanguage as EduExplanationLanguage)
        : 'bangla',
      memoryConsent: p.memoryConsent,
      targetExamName: p.targetExamName,
      targetExamDate: p.targetExamDate,
      dailyGoalMinutes: p.dailyGoalMinutes,
      selectedSubjectId: p.selectedSubjectId,
      learningNotesSummary: p.learningNotesSummary,
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  const safeName = (fallbackName || 'Student').trim().slice(0, 80) || 'Student';
  const [inserted] = await db
    .insert(eduStudentProfiles)
    .values({
      userId,
      studentName: safeName,
      classLevel: '10',
      board: 'Dhaka',
      preferredLanguage: 'bangla',
      memoryConsent: false,
      targetExamName: 'SSC Final Exam',
      targetExamDate: null,
      dailyGoalMinutes: 120,
      selectedSubjectId: 'mathematics',
      learningNotesSummary: '',
    })
    .returning();

  return {
    studentName: inserted.studentName,
    classLevel: inserted.classLevel === '9' ? '9' : '10',
    board: inserted.board,
    preferredLanguage: 'bangla',
    memoryConsent: false,
    targetExamName: inserted.targetExamName,
    targetExamDate: null,
    dailyGoalMinutes: inserted.dailyGoalMinutes,
    selectedSubjectId: inserted.selectedSubjectId,
    learningNotesSummary: '',
    updatedAt: inserted.updatedAt.toISOString(),
  };
}

function mapHomeworkRow(row: typeof eduHomeworkItems.$inferSelect): EduHomeworkItem {
  return {
    id: row.id,
    title: row.title,
    subjectName: row.subjectName,
    chapterTitle: row.chapterTitle,
    dueDate: row.dueDate,
    priority: ALLOWED_PRIORITIES.has(row.priority as EduPriority) ? (row.priority as EduPriority) : 'medium',
    estimatedMinutes: row.estimatedMinutes,
    scheduledDate: row.scheduledDate,
    scheduledSlot: row.scheduledSlot,
    status: ALLOWED_HW_STATUS.has(row.status as EduHomeworkStatus) ? (row.status as EduHomeworkStatus) : 'pending',
    notes: row.notes,
    reminderEnabled: row.reminderEnabled,
    reminderAt: row.reminderAt,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapTutorSessionRow(row: typeof eduTutorSessions.$inferSelect): EduTutorSession {
  return {
    id: row.id,
    title: row.title,
    classLevel: row.classLevel === '9' ? '9' : '10',
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    chapterTitle: row.chapterTitle,
    topic: row.topic,
    language: ALLOWED_LANGS.has(row.language as EduExplanationLanguage)
      ? (row.language as EduExplanationLanguage)
      : 'bangla',
    curriculumEdition: row.curriculumEdition,
    messages: Array.isArray(row.messagesJson) ? (row.messagesJson as EduTutorMessage[]) : [],
    studyNotes: Array.isArray(row.studyNotesJson) ? (row.studyNotesJson as EduStudyNoteItem[]) : [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapExamRow(row: typeof eduExams.$inferSelect): EduExamRecord {
  return {
    id: row.id,
    title: row.title,
    examType: ALLOWED_EXAM_TYPES.has(row.examType as EduExamType) ? (row.examType as EduExamType) : 'ssc_mock',
    classLevel: row.classLevel === '9' ? '9' : '10',
    subjectIds: Array.isArray(row.subjectIdsJson) ? (row.subjectIdsJson as string[]) : [],
    subjectNames: Array.isArray(row.subjectNamesJson) ? (row.subjectNamesJson as string[]) : [],
    chapterTitle: row.chapterTitle,
    durationSec: row.durationSec,
    startedAt: row.startedAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    status: row.status === 'submitted' ? 'submitted' : 'in_progress',
    autoSubmitted: row.autoSubmitted,
    parentExamId: row.parentExamId,
    questions: Array.isArray(row.questionsJson) ? (row.questionsJson as EduMcqQuestion[]) : [],
    answers: row.answersJson && typeof row.answersJson === 'object' ? (row.answersJson as Record<string, number>) : {},
    reviewFlags: Array.isArray(row.reviewFlagsJson) ? (row.reviewFlagsJson as string[]) : [],
    analysis: row.analysisJson ? (row.analysisJson as EduExamAnalysis) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapPdfRow(row: typeof eduPdfDocuments.$inferSelect): EduPdfDocument {
  const artifacts = (row.artifactsJson || {}) as Record<string, unknown>;
  const chunks = Array.isArray(row.chunksJson) ? (row.chunksJson as EduPdfPageChunk[]) : [];
  return {
    id: row.id,
    title: row.title,
    subjectName: row.subjectName,
    chapterTitle: row.chapterTitle,
    filename: row.filename,
    pageCount: row.pageCount,
    sizeBytes: row.sizeBytes,
    summary: typeof artifacts.summary === 'string' ? artifacts.summary : null,
    shortNotes: typeof artifacts.shortNotes === 'string' ? artifacts.shortNotes : null,
    detailedNotes: typeof artifacts.detailedNotes === 'string' ? artifacts.detailedNotes : null,
    definitions: Array.isArray(artifacts.definitions)
      ? (artifacts.definitions as EduPdfDocument['definitions'])
      : [],
    formulas: Array.isArray(artifacts.formulas)
      ? (artifacts.formulas as EduPdfDocument['formulas'])
      : [],
    revisionSheet: typeof artifacts.revisionSheet === 'string' ? artifacts.revisionSheet : null,
    flashcards: Array.isArray(artifacts.flashcards) ? (artifacts.flashcards as EduPdfFlashcard[]) : [],
    generatedMcqs: Array.isArray(artifacts.generatedMcqs) ? (artifacts.generatedMcqs as EduMcqQuestion[]) : [],
    qaHistory: Array.isArray(artifacts.qaHistory) ? (artifacts.qaHistory as EduPdfQaEntry[]) : [],
    chunkCount: chunks.length,
    provider: row.providerUsed || undefined,
    model: row.modelUsed || undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapOcrRow(row: typeof eduOcrScans.$inferSelect): EduOcrScan {
  return {
    id: row.id,
    title: row.title,
    sourceMode: row.sourceMode === 'camera' ? 'camera' : 'upload',
    detectedLanguage: row.detectedLanguage,
    rawText: row.rawText,
    formattedText: row.formattedText,
    suggestedCorrections: row.suggestedCorrections,
    correctionSummary: row.correctionSummary,
    correctionStatus:
      row.correctionStatus === 'suggested' ||
      row.correctionStatus === 'approved' ||
      row.correctionStatus === 'rejected'
        ? row.correctionStatus
        : 'none',
    activeText: row.activeText,
    mathFormulas: Array.isArray(row.mathFormulasJson) ? (row.mathFormulasJson as string[]) : [],
    headings: Array.isArray(row.headingsJson) ? (row.headingsJson as string[]) : [],
    provider: row.providerUsed || undefined,
    model: row.modelUsed || undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

function normalizeMcqArray(
  rawList: unknown,
  defaults: { subjectId: string; subjectName: string; chapterTitle: string; topic: string; difficulty: EduDifficulty; sourceNote?: string },
  maxCount: number
): EduMcqQuestion[] {
  if (!Array.isArray(rawList)) return [];
  const out: EduMcqQuestion[] = [];
  for (let i = 0; i < rawList.length && out.length < maxCount; i += 1) {
    const item = rawList[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') continue;
    const question = cleanStr(item.question, 600);
    const rawOpts = Array.isArray(item.options) ? item.options : [];
    if (!question || rawOpts.length < 4) continue;
    const opts = rawOpts.slice(0, 4).map((o) => cleanStr(o, 220)) as [string, string, string, string];
    if (opts.some((o) => !o)) continue;
    let correctIdx = Number(item.correctIndex);
    if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
      correctIdx = 0;
    }
    const explanation = cleanStr(item.explanation, 800) || 'Review the textbook concept for this chapter to verify.';
    out.push({
      id: `q-${crypto.randomUUID().slice(0, 8)}-${out.length + 1}`,
      subjectId: cleanStr(item.subjectId, 60) || defaults.subjectId,
      subjectName: cleanStr(item.subjectName, 100) || defaults.subjectName,
      chapterTitle: cleanStr(item.chapterTitle, 140) || defaults.chapterTitle,
      topic: cleanStr(item.topic, 140) || defaults.topic,
      question,
      options: opts,
      correctIndex: correctIdx,
      explanation,
      difficulty: ALLOWED_DIFF.has(item.difficulty as EduDifficulty)
        ? (item.difficulty as EduDifficulty)
        : defaults.difficulty,
      sourceNote: cleanStr(item.sourceNote, 200) || defaults.sourceNote,
    });
  }
  return out;
}

async function generateMcqBatch(params: {
  userId: number;
  classLevel: EduClassLevel;
  subjectId: string;
  subjectName: string;
  chapterTitle: string;
  topic: string;
  difficulty: EduDifficulty;
  count: number;
  language: EduExplanationLanguage;
  groundedContext?: string;
}): Promise<{ questions: EduMcqQuestion[]; provider: string; model: string }> {
  const target = Math.max(5, Math.min(50, params.count));
  const chunkSize = 20;
  const collected: EduMcqQuestion[] = [];
  let lastProvider = '';
  let lastModel = '';

  const batches = Math.ceil(target / chunkSize);
  for (let b = 0; b < batches && collected.length < target; b += 1) {
    const remaining = target - collected.length;
    const askCount = Math.min(chunkSize, remaining);
    const existingStems = collected.slice(-15).map((q) => q.question).join('\n- ');

    const systemInstruction = [
      'You are AI Sir, an experienced Bangladesh NCTB SSC teacher crafting accurate curriculum-grounded multiple-choice questions.',
      'Return ONLY valid JSON of the exact shape: {"questions":[{"question":"...","options":["optA","optB","optC","optD"],"correctIndex":0,"explanation":"...","chapterTitle":"...","topic":"..."}]}',
      'Rules:',
      '- Every question MUST have EXACTLY 4 distinct options and EXACTLY 1 unambiguously correct answer (`correctIndex`: 0, 1, 2, or 3).',
      '- Never invent fake textbook page numbers, fake historical dates, fake Qur’an/Hadith citations, or dubious statistics.',
      '- Include a clear, concise explanation teaching why the right answer is correct.',
      languageDirective(params.language),
    ].join('\n');

    const userPrompt = [
      `Class: ${params.classLevel} (NCTB Bangladesh SSC Curriculum)`,
      `Subject: ${params.subjectName}`,
      `Chapter: ${params.chapterTitle}`,
      params.topic ? `Topic focus: ${params.topic}` : '',
      `Difficulty: ${params.difficulty}`,
      `Generate EXACTLY ${askCount} unique MCQs.`,
      params.groundedContext
        ? `\nBase questions strictly on this uploaded textbook excerpt (do not fabricate outside facts):\n${params.groundedContext}`
        : `\n${NCTB_CURRICULUM_NOTICE}`,
      existingStems ? `\nDo NOT repeat these already generated questions:\n- ${existingStems}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const aiRes = await runEduTextOrVision({
      userId: params.userId,
      moduleTag: 'edu_mcq',
      systemInstruction,
      userPrompt,
      jsonMode: true,
      timeoutMs: 55_000,
      thinkingLevel: 'low',
    });
    lastProvider = aiRes.provider;
    lastModel = aiRes.model;

    const parsed = parseLooseJson<{ questions?: unknown[] } | unknown[]>(aiRes.text);
    const rawArr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.questions)
        ? parsed.questions
        : [];
    const batch = normalizeMcqArray(
      rawArr,
      {
        subjectId: params.subjectId,
        subjectName: params.subjectName,
        chapterTitle: params.chapterTitle,
        topic: params.topic,
        difficulty: params.difficulty,
        sourceNote: params.groundedContext ? 'Grounded in uploaded PDF' : 'NCTB Curriculum Topic',
      },
      remaining
    );
    const seen = new Set(collected.map((q) => q.question.toLowerCase()));
    for (const q of batch) {
      if (!seen.has(q.question.toLowerCase())) {
        seen.add(q.question.toLowerCase());
        collected.push(q);
      }
    }
  }

  return { questions: collected.slice(0, target), provider: lastProvider, model: lastModel };
}

export function createEduHubRouter(checkRateLimit: RateLimitFn) {
  const router = express.Router();

  const enforceEduRate = (userId: number, bucket: string, max: number, res: Response): boolean => {
    if (!checkRateLimit(`edu:${bucket}:${userId}`, max, 60_000)) {
      res.status(429).json({ error: 'Too many requests in a short time. Please wait a minute and retry.' });
      return false;
    }
    return true;
  };

  // ==================== OVERVIEW & PROFILE ====================

  router.get('/edu/overview', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [
        profile,
        sessions,
        mathRows,
        mcqRows,
        examsRows,
        ocrRows,
        pdfRows,
        hwRows,
        practiceRows,
        providers,
      ] = await Promise.all([
        getOrInitProfile(userId, req.dbUser?.displayName),
        db.select().from(eduTutorSessions).where(eq(eduTutorSessions.userId, userId)).orderBy(desc(eduTutorSessions.updatedAt)).limit(6),
        db.select({ id: eduMathHistory.id }).from(eduMathHistory).where(eq(eduMathHistory.userId, userId)),
        db.select({ id: eduMcqSets.id }).from(eduMcqSets).where(eq(eduMcqSets.userId, userId)),
        db.select().from(eduExams).where(eq(eduExams.userId, userId)).orderBy(desc(eduExams.createdAt)).limit(30),
        db.select({ id: eduOcrScans.id }).from(eduOcrScans).where(eq(eduOcrScans.userId, userId)),
        db.select({ id: eduPdfDocuments.id }).from(eduPdfDocuments).where(eq(eduPdfDocuments.userId, userId)),
        db.select().from(eduHomeworkItems).where(eq(eduHomeworkItems.userId, userId)).orderBy(asc(eduHomeworkItems.dueDate)),
        db.select({ toolKind: eduPracticeLogs.toolKind, minutesSpent: eduPracticeLogs.minutesSpent, createdAt: eduPracticeLogs.createdAt }).from(eduPracticeLogs).where(eq(eduPracticeLogs.userId, userId)),
        getMultiAgentProviderAvailability().catch(() => []),
      ]);

      // Auto-submit any expired in-progress exams so server state stays truthful
      let activeExam: { id: string; title: string; endsAt: string; durationSec: number; questionCount: number } | null = null;
      const submittedScores: number[] = [];
      for (const ex of examsRows) {
        if (ex.status === 'in_progress') {
          if (isExamExpired(ex.endsAt.toISOString())) {
            const analysis = scoreExamAttempt(
              (ex.questionsJson as EduMcqQuestion[]) || [],
              (ex.answersJson as Record<string, number>) || {}
            );
            await db
              .update(eduExams)
              .set({
                status: 'submitted',
                autoSubmitted: true,
                submittedAt: new Date(),
                analysisJson: analysis,
              })
              .where(and(eq(eduExams.id, ex.id), eq(eduExams.userId, userId)));
            ex.status = 'submitted';
            ex.analysisJson = analysis;
            ex.submittedAt = new Date();
          } else if (!activeExam) {
            activeExam = {
              id: ex.id,
              title: ex.title,
              endsAt: ex.endsAt.toISOString(),
              durationSec: ex.durationSec,
              questionCount: Array.isArray(ex.questionsJson) ? ex.questionsJson.length : 0,
            };
          }
        }
        if (ex.status === 'submitted' && ex.analysisJson) {
          const score = (ex.analysisJson as EduExamAnalysis).scorePercent;
          if (typeof score === 'number') submittedScores.push(score);
        }
      }

      const hwCompleted = hwRows.filter((h) => h.status === 'completed').length;
      const hwPending = hwRows.length - hwCompleted;
      const upcomingHomework = hwRows
        .filter((h) => h.status !== 'completed')
        .slice(0, 5)
        .map(mapHomeworkRow);

      const englishSessionsCount = practiceRows.filter((r) => r.toolKind === 'english').length;
      const banglaChecksCount = practiceRows.filter((r) => r.toolKind === 'bangla').length;

      const weekAgo = Date.now() - 7 * 86_400_000;
      const weeklyMinutes =
        practiceRows
          .filter((r) => r.createdAt.getTime() >= weekAgo)
          .reduce((s, r) => s + (r.minutesSpent || 0), 0) +
        sessions.filter((s) => s.updatedAt.getTime() >= weekAgo).length * 10 +
        submittedScores.length * 15;

      const activeDays = new Set<string>();
      for (const s of sessions) activeDays.add(s.updatedAt.toISOString().slice(0, 10));
      for (const p of practiceRows) activeDays.add(p.createdAt.toISOString().slice(0, 10));
      for (const e of examsRows) activeDays.add(e.createdAt.toISOString().slice(0, 10));
      let streak = 0;
      for (let offset = 0; offset < 30; offset += 1) {
        const d = new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
        if (activeDays.has(d)) streak += 1;
        else if (offset > 0) break;
      }

      res.json({
        profile,
        stats: {
          tutorSessionsCount: sessions.length,
          mathSolvedCount: mathRows.length,
          mcqSetsCount: mcqRows.length,
          examsCompletedCount: submittedScores.length,
          avgExamScore:
            submittedScores.length > 0
              ? Math.round(submittedScores.reduce((a, b) => a + b, 0) / submittedScores.length)
              : null,
          ocrScansCount: ocrRows.length,
          pdfDocsCount: pdfRows.length,
          homeworkCompletedCount: hwCompleted,
          homeworkPendingCount: hwPending,
          englishSessionsCount,
          banglaChecksCount,
          studyStreakDays: streak,
          weeklyMinutesLogged: weeklyMinutes,
        },
        recentSessions: sessions.map((s) => ({
          id: s.id,
          title: s.title,
          subjectName: s.subjectName,
          chapterTitle: s.chapterTitle,
          classLevel: s.classLevel === '9' ? '9' : '10',
          updatedAt: s.updatedAt.toISOString(),
          messageCount: Array.isArray(s.messagesJson) ? s.messagesJson.length : 0,
        })),
        upcomingHomework,
        activeExam,
        recentExams: examsRows.slice(0, 5).map((e) => ({
          id: e.id,
          title: e.title,
          examType: e.examType as EduExamType,
          scorePercent: e.analysisJson ? (e.analysisJson as EduExamAnalysis).scorePercent : null,
          status: e.status === 'submitted' ? 'submitted' : 'in_progress',
          submittedAt: e.submittedAt ? e.submittedAt.toISOString() : null,
        })),
        providersAvailable: providers.filter((p) => p.configured).map((p) => p.id),
      });
    } catch (err) {
      console.error('[edu/overview] error:', err);
      res.status(500).json({ error: 'Unable to load Education Hub overview.' });
    }
  });

  router.get('/edu/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const profile = await getOrInitProfile(req.dbUser!.id, req.dbUser?.displayName);
      res.json({ profile });
    } catch {
      res.status(500).json({ error: 'Unable to load student profile.' });
    }
  });

  router.put('/edu/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const current = await getOrInitProfile(userId, req.dbUser?.displayName);
      const body = (req.body || {}) as Record<string, unknown>;

      const studentName = cleanStr(body.studentName, 80) || current.studentName;
      const classLevel: EduClassLevel = body.classLevel === '9' ? '9' : body.classLevel === '10' ? '10' : current.classLevel;
      const boardRaw = cleanStr(body.board, 40);
      const board = (NCTB_BOARDS as readonly string[]).includes(boardRaw) ? boardRaw : current.board;
      const langRaw = cleanStr(body.preferredLanguage, 20) as EduExplanationLanguage;
      const preferredLanguage = ALLOWED_LANGS.has(langRaw) ? langRaw : current.preferredLanguage;
      const memoryConsent = typeof body.memoryConsent === 'boolean' ? body.memoryConsent : current.memoryConsent;
      const targetExamName = cleanStr(body.targetExamName, 80) || current.targetExamName;
      const targetExamDate =
        body.targetExamDate === null || body.targetExamDate === ''
          ? null
          : typeof body.targetExamDate === 'string' && DATE_RE.test(body.targetExamDate)
            ? body.targetExamDate
            : current.targetExamDate;
      const dailyGoalMinutes = Number.isFinite(Number(body.dailyGoalMinutes))
        ? Math.max(15, Math.min(480, Math.round(Number(body.dailyGoalMinutes))))
        : current.dailyGoalMinutes;
      const selectedSubjectId =
        typeof body.selectedSubjectId === 'string' && NCTB_SUBJECTS.some((s) => s.id === body.selectedSubjectId)
          ? body.selectedSubjectId
          : current.selectedSubjectId;
      const learningNotesSummary = memoryConsent
        ? cleanStr(body.learningNotesSummary ?? current.learningNotesSummary, 1000)
        : '';

      const [updated] = await db
        .update(eduStudentProfiles)
        .set({
          studentName,
          classLevel,
          board,
          preferredLanguage,
          memoryConsent,
          targetExamName,
          targetExamDate,
          dailyGoalMinutes,
          selectedSubjectId,
          learningNotesSummary,
          updatedAt: new Date(),
        })
        .where(eq(eduStudentProfiles.userId, userId))
        .returning();

      res.json({
        profile: {
          studentName: updated.studentName,
          classLevel: updated.classLevel === '9' ? '9' : '10',
          board: updated.board,
          preferredLanguage: updated.preferredLanguage,
          memoryConsent: updated.memoryConsent,
          targetExamName: updated.targetExamName,
          targetExamDate: updated.targetExamDate,
          dailyGoalMinutes: updated.dailyGoalMinutes,
          selectedSubjectId: updated.selectedSubjectId,
          learningNotesSummary: updated.learningNotesSummary,
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      console.error('[edu/profile] update error:', err);
      res.status(500).json({ error: 'Unable to update student profile.' });
    }
  });

  // ==================== 1. NCTB SMART TUTOR ====================

  router.get('/edu/tutor/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const rows = await db
        .select()
        .from(eduTutorSessions)
        .where(eq(eduTutorSessions.userId, userId))
        .orderBy(desc(eduTutorSessions.updatedAt))
        .limit(40);
      res.json({ sessions: rows.map(mapTutorSessionRow) });
    } catch {
      res.status(500).json({ error: 'Unable to load tutor sessions.' });
    }
  });

  router.post('/edu/tutor/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const body = (req.body || {}) as Record<string, unknown>;
      const subject = getSubjectById(cleanStr(body.subjectId, 60));
      const classLevel: EduClassLevel = body.classLevel === '9' ? '9' : '10';
      const chapterTitle = cleanStr(body.chapterTitle, 160) || subject.chapters[0]?.title || 'General Study';
      const topic = cleanStr(body.topic, 160);
      const langRaw = cleanStr(body.language, 20) as EduExplanationLanguage;
      const language = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
      const title = cleanStr(body.title, 120) || `${subject.nameBn} — ${chapterTitle.slice(0, 50)}`;

      const [created] = await db
        .insert(eduTutorSessions)
        .values({
          userId,
          title,
          classLevel,
          subjectId: subject.id,
          subjectName: subject.nameBn,
          chapterTitle,
          topic,
          language,
          curriculumEdition: subject.editionNote,
          messagesJson: [],
          studyNotesJson: [],
        })
        .returning();
      res.status(201).json({ session: mapTutorSessionRow(created) });
    } catch (err) {
      console.error('[edu/tutor/sessions] create error:', err);
      res.status(500).json({ error: 'Unable to create tutor session.' });
    }
  });

  router.get('/edu/tutor/sessions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    try {
      const [row] = await db
        .select()
        .from(eduTutorSessions)
        .where(and(eq(eduTutorSessions.id, req.params.id), eq(eduTutorSessions.userId, req.dbUser!.id)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Session not found.' });
        return;
      }
      res.json({ session: mapTutorSessionRow(row) });
    } catch {
      res.status(500).json({ error: 'Unable to load session.' });
    }
  });

  router.delete('/edu/tutor/sessions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    try {
      await db
        .delete(eduTutorSessions)
        .where(and(eq(eduTutorSessions.id, req.params.id), eq(eduTutorSessions.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete session.' });
    }
  });

  router.post(
    '/edu/tutor/sessions/:id/ask',
    requireAuth,
    uploadImage.single('image'),
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser!.id;
      if (!isValidUuid(req.params.id)) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
      }
      if (!enforceEduRate(userId, 'tutor', 24, res)) return;

      try {
        const [sessionRow] = await db
          .select()
          .from(eduTutorSessions)
          .where(and(eq(eduTutorSessions.id, req.params.id), eq(eduTutorSessions.userId, userId)))
          .limit(1);
        if (!sessionRow) {
          res.status(404).json({ error: 'Tutor session not found.' });
          return;
        }

        const profile = await getOrInitProfile(userId, req.dbUser?.displayName);
        const question = cleanStr(req.body?.question, 2000);
        const langRaw = cleanStr(req.body?.language, 20) as EduExplanationLanguage;
        const language: EduExplanationLanguage = ALLOWED_LANGS.has(langRaw)
          ? langRaw
          : (sessionRow.language as EduExplanationLanguage) || 'bangla';
        const beginnerMode = req.body?.beginnerMode === 'true' || req.body?.beginnerMode === true;

        const imgFile = req.file;
        if (!question && !imgFile) {
          res.status(400).json({ error: 'Please type a question, speak a query, or attach an image.' });
          return;
        }
        if (imgFile && !isImageMagicBytes(imgFile.buffer)) {
          res.status(400).json({ error: 'Uploaded file is not a valid PNG/JPG/WebP image.' });
          return;
        }

        const history = Array.isArray(sessionRow.messagesJson)
          ? (sessionRow.messagesJson as EduTutorMessage[])
          : [];
        const recentHistory = history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'Student' : 'AI Sir'}: ${m.text.slice(0, 600)}`)
          .join('\n');

        const systemInstruction = [
          'You are "AI Sir" — a patient, deeply knowledgeable Bangladesh NCTB Class 9 and Class 10 tutor inside FAIZA AI.',
          `Active Class: ${sessionRow.classLevel} | Subject: ${sessionRow.subjectName} | Chapter: ${sessionRow.chapterTitle} | Topic: ${sessionRow.topic || 'General'}.`,
          `Curriculum provenance: ${sessionRow.curriculumEdition}.`,
          languageDirective(language),
          beginnerMode
            ? 'Teach strictly in beginner-friendly step-by-step style with everyday Bangladeshi analogies and at least one worked example.'
            : 'Explain conceptually with clear headings, bullet points, and practical examples.',
          'CRITICAL INTEGRITY RULES:',
          '- NEVER invent or fabricate verbatim NCTB textbook quotes, page numbers, or unverified Qur’an/Hadith citations.',
          '- If asked about a specific textbook passage you do not have in context, honestly state that you can explain the verified concept and recommend checking the printed NCTB textbook edition.',
          '- Keep a respectful, encouraging teacher tone (no sarcasm, no emojis).',
          profile.memoryConsent && profile.learningNotesSummary
            ? `Student learning preferences (consented): ${profile.learningNotesSummary}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');

        const userPrompt = [
          recentHistory ? `Recent conversation:\n${recentHistory}\n` : '',
          `Student Question: ${question || 'Please explain what is shown in the attached textbook or notebook image.'}`,
        ]
          .filter(Boolean)
          .join('\n');

        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_tutor',
          systemInstruction,
          userPrompt,
          attachments: imgFile
            ? [
                {
                  mimeType: imgFile.mimetype,
                  dataBase64: imgFile.buffer.toString('base64'),
                  fileName: sanitizeFilename(imgFile.originalname, 'study-image.jpg'),
                },
              ]
            : undefined,
          thinkingLevel: 'low',
        });

        const nowIso = new Date().toISOString();
        const userMsg: EduTutorMessage = {
          id: `m-${crypto.randomUUID().slice(0, 8)}`,
          role: 'user',
          text: question || 'Attached image for explanation',
          imageAttached: Boolean(imgFile),
          language,
          createdAt: nowIso,
        };
        const assistantMsg: EduTutorMessage = {
          id: `m-${crypto.randomUUID().slice(0, 8)}`,
          role: 'assistant',
          text: aiRes.text.trim(),
          language,
          sourceNotice: sessionRow.curriculumEdition,
          provider: aiRes.provider,
          model: aiRes.model,
          createdAt: new Date().toISOString(),
        };

        const updatedMessages = [...history, userMsg, assistantMsg].slice(-80);
        const [updatedRow] = await db
          .update(eduTutorSessions)
          .set({
            messagesJson: updatedMessages,
            language,
            updatedAt: new Date(),
          })
          .where(and(eq(eduTutorSessions.id, sessionRow.id), eq(eduTutorSessions.userId, userId)))
          .returning();

        // Update consented learning progress summary without bloating
        if (profile.memoryConsent) {
          const noteLine = `Studied ${sessionRow.subjectName} (${sessionRow.chapterTitle})`;
          const nextSummary = profile.learningNotesSummary.includes(noteLine)
            ? profile.learningNotesSummary
            : [profile.learningNotesSummary, noteLine].filter(Boolean).join('; ').slice(-950);
          await db
            .update(eduStudentProfiles)
            .set({ learningNotesSummary: nextSummary, updatedAt: new Date() })
            .where(eq(eduStudentProfiles.userId, userId));
        }

        res.json({ session: mapTutorSessionRow(updatedRow) });
      } catch (err) {
        const mapped = friendlyEduAiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  router.post('/edu/tutor/sessions/:id/notes', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    if (!enforceEduRate(userId, 'tutor-notes', 12, res)) return;

    try {
      const [sessionRow] = await db
        .select()
        .from(eduTutorSessions)
        .where(and(eq(eduTutorSessions.id, req.params.id), eq(eduTutorSessions.userId, userId)))
        .limit(1);
      if (!sessionRow) {
        res.status(404).json({ error: 'Session not found.' });
        return;
      }

      const messages = Array.isArray(sessionRow.messagesJson)
        ? (sessionRow.messagesJson as EduTutorMessage[])
        : [];
      const transcript = messages
        .slice(-14)
        .map((m) => `${m.role === 'user' ? 'Student' : 'AI Sir'}: ${m.text.slice(0, 700)}`)
        .join('\n\n');

      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_tutor_notes',
        systemInstruction: [
          'Create concise, high-value revision study notes in clean Markdown (bullet points, key terms, formulas, and 3 quick recall questions).',
          languageDirective(sessionRow.language as EduExplanationLanguage),
          'Do not fabricate textbook page numbers.',
        ].join('\n'),
        userPrompt: `Subject: ${sessionRow.subjectName}\nChapter: ${sessionRow.chapterTitle}\nTopic: ${sessionRow.topic || 'Core concepts'}\n\n${transcript || 'Create an introductory revision sheet covering key concepts for this chapter outline.'}`,
        thinkingLevel: 'low',
      });

      const note: EduStudyNoteItem = {
        id: `n-${crypto.randomUUID().slice(0, 8)}`,
        title: `${sessionRow.chapterTitle} — Study Notes`,
        content: aiRes.text.trim(),
        subject: sessionRow.subjectName,
        chapter: sessionRow.chapterTitle,
        createdAt: new Date().toISOString(),
      };
      const existingNotes = Array.isArray(sessionRow.studyNotesJson)
        ? (sessionRow.studyNotesJson as EduStudyNoteItem[])
        : [];

      const [updated] = await db
        .update(eduTutorSessions)
        .set({ studyNotesJson: [note, ...existingNotes].slice(0, 20), updatedAt: new Date() })
        .where(and(eq(eduTutorSessions.id, sessionRow.id), eq(eduTutorSessions.userId, userId)))
        .returning();

      res.json({ note, session: mapTutorSessionRow(updated) });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ==================== 2. AI MATH SOLVER ====================

  router.get('/edu/math/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduMathHistory)
        .where(eq(eduMathHistory.userId, req.dbUser!.id))
        .orderBy(desc(eduMathHistory.createdAt))
        .limit(30);
      res.json({ history: rows.map((r) => r.resultJson as EduMathResult) });
    } catch {
      res.status(500).json({ error: 'Unable to load math history.' });
    }
  });

  router.delete('/edu/math/history/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid math entry ID.' });
      return;
    }
    try {
      await db
        .delete(eduMathHistory)
        .where(and(eq(eduMathHistory.id, req.params.id), eq(eduMathHistory.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete math history entry.' });
    }
  });

  router.post(
    '/edu/math/solve',
    requireAuth,
    uploadImage.single('image'),
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser!.id;
      if (!enforceEduRate(userId, 'math', 20, res)) return;

      try {
        const problemText = cleanStr(req.body?.problemText, 1800);
        const studentAttempt = cleanStr(req.body?.studentAttempt, 1400);
        const category = cleanStr(req.body?.category, 60) || 'algebra';
        const langRaw = cleanStr(req.body?.language, 20) as EduExplanationLanguage;
        const language: EduExplanationLanguage = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
        const imgFile = req.file;

        if (!problemText && !imgFile) {
          res.status(400).json({ error: 'Enter a math problem or upload an image of the equation.' });
          return;
        }
        if (imgFile && !isImageMagicBytes(imgFile.buffer)) {
          res.status(400).json({ error: 'Uploaded file is not a valid image.' });
          return;
        }

        const systemInstruction = [
          'You are AI Sir Math Solver — a rigorous NCTB Class 9–10 & Higher Mathematics teacher.',
          'NEVER give only the final answer. ALWAYS teach the full reasoning step-by-step.',
          languageDirective(language),
          'Return ONLY valid JSON with this exact shape:',
          JSON.stringify({
            detectedEquation: 'clean equation text',
            finalAnswer: 'verified concise final answer',
            steps: [{ stepNumber: 1, title: 'short step title', expression: 'math step', explanation: 'why this step works' }],
            formulasUsed: [{ name: 'formula name', formula: 'a^2 - b^2 = (a+b)(a-b)', note: 'when to apply' }],
            verification: { status: 'verified', detail: 'plug-back or sanity check explanation' },
            studentMistakeAnalysis: { hasMistake: false, summary: '', correctionHint: '' },
            graph: { expression: 'x^2 - 4', xMin: -8, xMax: 8, yMin: -8, yMax: 8, label: 'y = x^2 - 4' },
          }),
          'IMPORTANT: For `graph`, ONLY populate it if the equation can be written as a single-variable plottable function `y = f(x)` using operators + - * / ^ and functions sin, cos, tan, sqrt, abs, ln, log, exp with variable `x`. Otherwise set `graph` to null.',
          'If no studentAttempt is supplied, set `studentMistakeAnalysis` to null.',
        ].join('\n');

        const userPrompt = [
          `Category: ${category}`,
          `Problem: ${problemText || 'Read the math problem from the attached image carefully.'}`,
          studentAttempt ? `Student's Attempt to check for mistakes:\n${studentAttempt}` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_math',
          systemInstruction,
          userPrompt,
          attachments: imgFile
            ? [
                {
                  mimeType: imgFile.mimetype,
                  dataBase64: imgFile.buffer.toString('base64'),
                  fileName: sanitizeFilename(imgFile.originalname, 'math-problem.jpg'),
                },
              ]
            : undefined,
          jsonMode: true,
          timeoutMs: 50_000,
          thinkingLevel: 'medium',
        });

        const parsed = parseLooseJson<{
          detectedEquation?: string;
          finalAnswer?: string;
          steps?: Array<{ stepNumber?: number; title?: string; expression?: string; explanation?: string }>;
          formulasUsed?: Array<{ name?: string; formula?: string; note?: string }>;
          verification?: { status?: string; detail?: string };
          studentMistakeAnalysis?: { hasMistake?: boolean; summary?: string; correctionHint?: string } | null;
          graph?: EduMathGraphSpec | null;
        }>(aiRes.text);

        const id = crypto.randomUUID();
        const result: EduMathResult = {
          id,
          category,
          problemText: problemText || 'Solved from uploaded image',
          language,
          detectedEquation: cleanStr(parsed?.detectedEquation, 400) || problemText,
          finalAnswer: cleanStr(parsed?.finalAnswer, 400) || 'See step-by-step reasoning below.',
          steps: Array.isArray(parsed?.steps) && parsed.steps.length > 0
            ? parsed.steps.slice(0, 20).map((s, idx) => ({
                stepNumber: Number(s.stepNumber) || idx + 1,
                title: cleanStr(s.title, 120) || `Step ${idx + 1}`,
                expression: cleanStr(s.expression, 300),
                explanation: cleanStr(s.explanation, 800),
              }))
            : [{ stepNumber: 1, title: 'Solution Reasoning', expression: '', explanation: aiRes.text.slice(0, 2000) }],
          formulasUsed: Array.isArray(parsed?.formulasUsed)
            ? parsed.formulasUsed.slice(0, 10).map((f) => ({
                name: cleanStr(f.name, 100),
                formula: cleanStr(f.formula, 200),
                note: cleanStr(f.note, 300),
              }))
            : [],
          verification: {
            status:
              parsed?.verification?.status === 'verified' ||
              parsed?.verification?.status === 'check_needed'
                ? parsed.verification.status
                : 'estimated',
            detail: cleanStr(parsed?.verification?.detail, 500) || 'Verify final substitution manually.',
          },
          studentMistakeAnalysis:
            studentAttempt && parsed?.studentMistakeAnalysis
              ? {
                  hasMistake: Boolean(parsed.studentMistakeAnalysis.hasMistake),
                  summary: cleanStr(parsed.studentMistakeAnalysis.summary, 600),
                  correctionHint: cleanStr(parsed.studentMistakeAnalysis.correctionHint, 600),
                }
              : null,
          graph:
            parsed?.graph && typeof parsed.graph.expression === 'string' && parsed.graph.expression.trim().length > 0
              ? {
                  expression: cleanStr(parsed.graph.expression, 160),
                  xMin: Number.isFinite(Number(parsed.graph.xMin)) ? Number(parsed.graph.xMin) : -8,
                  xMax: Number.isFinite(Number(parsed.graph.xMax)) ? Number(parsed.graph.xMax) : 8,
                  yMin: Number.isFinite(Number(parsed.graph.yMin)) ? Number(parsed.graph.yMin) : -8,
                  yMax: Number.isFinite(Number(parsed.graph.yMax)) ? Number(parsed.graph.yMax) : 8,
                  label: cleanStr(parsed.graph.label, 120) || `y = ${parsed.graph.expression}`,
                }
              : null,
          imageAttached: Boolean(imgFile),
          provider: aiRes.provider,
          model: aiRes.model,
          createdAt: new Date().toISOString(),
        };

        await db.insert(eduMathHistory).values({
          id,
          userId,
          category,
          problemText: result.problemText,
          language,
          imageAttached: result.imageAttached,
          resultJson: result,
          providerUsed: aiRes.provider,
          modelUsed: aiRes.model,
        });

        res.json({ result });
      } catch (err) {
        const mapped = friendlyEduAiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // ==================== 3. AI MCQ GENERATOR ====================

  router.get('/edu/mcq/sets', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduMcqSets)
        .where(eq(eduMcqSets.userId, req.dbUser!.id))
        .orderBy(desc(eduMcqSets.createdAt))
        .limit(40);
      res.json({
        sets: rows.map((r) => ({
          id: r.id,
          title: r.title,
          classLevel: r.classLevel === '9' ? '9' : '10',
          subjectId: r.subjectId,
          subjectName: r.subjectName,
          chapterTitle: r.chapterTitle,
          topic: r.topic,
          difficulty: r.difficulty as EduDifficulty,
          questionCount: r.questionCount,
          questions: Array.isArray(r.questionsJson) ? (r.questionsJson as EduMcqQuestion[]) : [],
          bestScore: r.bestScore,
          lastScore: r.lastScore,
          attemptsCount: r.attemptsCount,
          provider: r.providerUsed || undefined,
          model: r.modelUsed || undefined,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load saved MCQ sets.' });
    }
  });

  router.post('/edu/mcq/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!enforceEduRate(userId, 'mcq', 10, res)) return;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const subject = getSubjectById(cleanStr(body.subjectId, 60));
      const classLevel: EduClassLevel = body.classLevel === '9' ? '9' : '10';
      const chapterTitle = cleanStr(body.chapterTitle, 160) || subject.chapters[0]?.title || 'General';
      const topic = cleanStr(body.topic, 160);
      const diffRaw = cleanStr(body.difficulty, 16) as EduDifficulty;
      const difficulty = ALLOWED_DIFF.has(diffRaw) ? diffRaw : 'medium';
      const langRaw = cleanStr(body.language, 20) as EduExplanationLanguage;
      const language = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
      const allowedCounts = [5, 10, 20, 30, 50];
      const requestedCount = Number(body.count) || 10;
      const count = allowedCounts.includes(requestedCount) ? requestedCount : 10;

      const generated = await generateMcqBatch({
        userId,
        classLevel,
        subjectId: subject.id,
        subjectName: subject.nameBn,
        chapterTitle,
        topic,
        difficulty,
        count,
        language,
      });

      if (generated.questions.length === 0) {
        res.status(502).json({ error: 'AI returned no valid MCQs. Please try again.' });
        return;
      }

      const title =
        cleanStr(body.title, 120) ||
        `${subject.nameBn} — ${chapterTitle.slice(0, 42)} (${generated.questions.length} Qs)`;

      const [saved] = await db
        .insert(eduMcqSets)
        .values({
          userId,
          title,
          classLevel,
          subjectId: subject.id,
          subjectName: subject.nameBn,
          chapterTitle,
          topic,
          difficulty,
          questionCount: generated.questions.length,
          questionsJson: generated.questions,
          providerUsed: generated.provider,
          modelUsed: generated.model,
        })
        .returning();

      res.status(201).json({
        set: {
          id: saved.id,
          title: saved.title,
          classLevel,
          subjectId: saved.subjectId,
          subjectName: saved.subjectName,
          chapterTitle: saved.chapterTitle,
          topic: saved.topic,
          difficulty,
          questionCount: saved.questionCount,
          questions: generated.questions,
          bestScore: null,
          lastScore: null,
          attemptsCount: 0,
          provider: saved.providerUsed || undefined,
          model: saved.modelUsed || undefined,
          createdAt: saved.createdAt.toISOString(),
        },
      });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/edu/mcq/sets/:id/attempt', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid MCQ set ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [row] = await db
        .select()
        .from(eduMcqSets)
        .where(and(eq(eduMcqSets.id, req.params.id), eq(eduMcqSets.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'MCQ set not found.' });
        return;
      }
      const answers = (req.body?.answers || {}) as Record<string, number>;
      const analysis = scoreExamAttempt((row.questionsJson as EduMcqQuestion[]) || [], answers);
      const nextBest = row.bestScore === null ? analysis.scorePercent : Math.max(row.bestScore, analysis.scorePercent);
      await db
        .update(eduMcqSets)
        .set({
          lastScore: analysis.scorePercent,
          bestScore: nextBest,
          attemptsCount: row.attemptsCount + 1,
        })
        .where(and(eq(eduMcqSets.id, row.id), eq(eduMcqSets.userId, userId)));
      res.json({ analysis, bestScore: nextBest, attemptsCount: row.attemptsCount + 1 });
    } catch {
      res.status(500).json({ error: 'Unable to record MCQ score.' });
    }
  });

  router.delete('/edu/mcq/sets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid MCQ set ID.' });
      return;
    }
    try {
      await db
        .delete(eduMcqSets)
        .where(and(eq(eduMcqSets.id, req.params.id), eq(eduMcqSets.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete MCQ set.' });
    }
  });

  router.post('/edu/mcq/sets/:id/export-pdf', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid MCQ set ID.' });
      return;
    }
    try {
      const [row] = await db
        .select()
        .from(eduMcqSets)
        .where(and(eq(eduMcqSets.id, req.params.id), eq(eduMcqSets.userId, req.dbUser!.id)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'MCQ set not found.' });
        return;
      }
      const includeAnswerKey = req.body?.includeAnswerKey !== false;
      const pdfBuf = await renderMcqPdf({
        title: row.title,
        subtitle: `Class ${row.classLevel} · ${row.subjectName} · Difficulty: ${row.difficulty.toUpperCase()} · ${row.questionCount} MCQs`,
        questions: (row.questionsJson as EduMcqQuestion[]) || [],
        includeAnswerKey,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFilename(row.title, 'mcq-set')}.pdf"`);
      res.send(pdfBuf);
    } catch (err) {
      console.error('[edu/mcq/export-pdf] error:', err);
      res.status(500).json({ error: 'Unable to export MCQ PDF.' });
    }
  });

  // ==================== 4. AI EXAM SIMULATOR ====================

  router.get('/edu/exams', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const rows = await db
        .select()
        .from(eduExams)
        .where(eq(eduExams.userId, userId))
        .orderBy(desc(eduExams.createdAt))
        .limit(40);

      const mapped: EduExamRecord[] = [];
      for (const r of rows) {
        if (r.status === 'in_progress' && isExamExpired(r.endsAt.toISOString())) {
          const analysis = scoreExamAttempt(
            (r.questionsJson as EduMcqQuestion[]) || [],
            (r.answersJson as Record<string, number>) || {}
          );
          const [upd] = await db
            .update(eduExams)
            .set({ status: 'submitted', autoSubmitted: true, submittedAt: new Date(), analysisJson: analysis })
            .where(and(eq(eduExams.id, r.id), eq(eduExams.userId, userId)))
            .returning();
          mapped.push(mapExamRow(upd));
        } else {
          mapped.push(mapExamRow(r));
        }
      }
      res.json({ exams: mapped });
    } catch {
      res.status(500).json({ error: 'Unable to load exams.' });
    }
  });

  router.post('/edu/exams', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!enforceEduRate(userId, 'exam-create', 8, res)) return;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const examTypeRaw = cleanStr(body.examType, 20) as EduExamType;
      const examType = ALLOWED_EXAM_TYPES.has(examTypeRaw) ? examTypeRaw : 'ssc_mock';
      const classLevel: EduClassLevel = body.classLevel === '9' ? '9' : '10';
      const subjectIdRaw = Array.isArray(body.subjectIds) && body.subjectIds.length > 0
        ? body.subjectIds.map((id) => cleanStr(id, 60)).filter(Boolean).slice(0, 3)
        : [cleanStr(body.subjectId, 60) || 'mathematics'];
      const subjects = subjectIdRaw.map((id) => getSubjectById(id));
      const chapterTitle = cleanStr(body.chapterTitle, 160) || 'Mixed NCTB Chapters';
      const diffRaw = cleanStr(body.difficulty, 16) as EduDifficulty;
      const difficulty = ALLOWED_DIFF.has(diffRaw) ? diffRaw : examType === 'ssc_mock' ? 'medium' : 'easy';
      const langRaw = cleanStr(body.language, 20) as EduExplanationLanguage;
      const language = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
      const questionCount = Math.max(5, Math.min(40, Number(body.questionCount) || (examType === 'ssc_mock' ? 20 : 10)));
      const durationMin = Math.max(5, Math.min(120, Number(body.durationMinutes) || questionCount));
      const durationSec = durationMin * 60;

      // Distribute question counts cleanly across chosen subjects
      const perSubject = Math.max(1, Math.floor(questionCount / subjects.length));
      const allQuestions: EduMcqQuestion[] = [];
      for (let i = 0; i < subjects.length; i += 1) {
        const s = subjects[i];
        const count = i === subjects.length - 1 ? questionCount - allQuestions.length : perSubject;
        if (count <= 0) continue;
        const batch = await generateMcqBatch({
          userId,
          classLevel,
          subjectId: s.id,
          subjectName: s.nameBn,
          chapterTitle: subjects.length === 1 ? chapterTitle : `${s.nameBn} core chapters`,
          topic: cleanStr(body.topic, 140),
          difficulty,
          count,
          language,
        });
        allQuestions.push(...batch.questions);
      }

      if (allQuestions.length === 0) {
        res.status(502).json({ error: 'Unable to generate exam questions right now.' });
        return;
      }

      const now = new Date();
      const endsAt = new Date(now.getTime() + durationSec * 1000);
      const title =
        cleanStr(body.title, 120) ||
        `${examType === 'ssc_mock' ? 'SSC Mock Test' : examType === 'school' ? 'School Exam' : 'Custom Exam'} — ${subjects.map((s) => s.nameBn).join(', ').slice(0, 50)}`;

      const [created] = await db
        .insert(eduExams)
        .values({
          userId,
          title,
          examType,
          classLevel,
          subjectIdsJson: subjects.map((s) => s.id),
          subjectNamesJson: subjects.map((s) => s.nameBn),
          chapterTitle,
          durationSec,
          startedAt: now,
          endsAt,
          status: 'in_progress',
          autoSubmitted: false,
          questionsJson: allQuestions,
          answersJson: {},
          reviewFlagsJson: [],
        })
        .returning();

      res.status(201).json({ exam: mapExamRow(created) });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.patch('/edu/exams/:id/progress', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [row] = await db
        .select()
        .from(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Exam not found.' });
        return;
      }
      if (row.status === 'submitted') {
        res.json({ exam: mapExamRow(row) });
        return;
      }

      const rawAnswers = (req.body?.answers || {}) as Record<string, unknown>;
      const validIds = new Set(((row.questionsJson as EduMcqQuestion[]) || []).map((q) => q.id));
      const cleanAnswers: Record<string, number> = {};
      for (const [qid, val] of Object.entries(rawAnswers)) {
        if (validIds.has(qid) && Number.isInteger(Number(val)) && Number(val) >= 0 && Number(val) <= 3) {
          cleanAnswers[qid] = Number(val);
        }
      }
      const rawFlags = Array.isArray(req.body?.reviewFlags) ? req.body.reviewFlags : [];
      const cleanFlags = Array.from(
        new Set(rawFlags.filter((id: unknown): id is string => typeof id === 'string' && validIds.has(id)))
      );

      if (isExamExpired(row.endsAt.toISOString())) {
        const analysis = scoreExamAttempt((row.questionsJson as EduMcqQuestion[]) || [], cleanAnswers);
        const [submitted] = await db
          .update(eduExams)
          .set({
            answersJson: cleanAnswers,
            reviewFlagsJson: cleanFlags,
            status: 'submitted',
            autoSubmitted: true,
            submittedAt: new Date(),
            analysisJson: analysis,
          })
          .where(and(eq(eduExams.id, row.id), eq(eduExams.userId, userId)))
          .returning();
        res.json({ exam: mapExamRow(submitted) });
        return;
      }

      const [updated] = await db
        .update(eduExams)
        .set({ answersJson: cleanAnswers, reviewFlagsJson: cleanFlags })
        .where(and(eq(eduExams.id, row.id), eq(eduExams.userId, userId)))
        .returning();
      res.json({ exam: mapExamRow(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to save exam progress.' });
    }
  });

  router.post('/edu/exams/:id/submit', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [row] = await db
        .select()
        .from(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Exam not found.' });
        return;
      }
      if (row.status === 'submitted') {
        res.json({ exam: mapExamRow(row) });
        return;
      }

      const questions = (row.questionsJson as EduMcqQuestion[]) || [];
      const validIds = new Set(questions.map((q) => q.id));
      const rawAnswers = (req.body?.answers ?? row.answersJson ?? {}) as Record<string, unknown>;
      const cleanAnswers: Record<string, number> = {};
      for (const [qid, val] of Object.entries(rawAnswers)) {
        if (validIds.has(qid) && Number.isInteger(Number(val)) && Number(val) >= 0 && Number(val) <= 3) {
          cleanAnswers[qid] = Number(val);
        }
      }
      const expired = isExamExpired(row.endsAt.toISOString());
      const analysis = scoreExamAttempt(questions, cleanAnswers);

      const [updated] = await db
        .update(eduExams)
        .set({
          answersJson: cleanAnswers,
          status: 'submitted',
          autoSubmitted: Boolean(req.body?.autoSubmitted) || expired,
          submittedAt: new Date(),
          analysisJson: analysis,
        })
        .where(and(eq(eduExams.id, row.id), eq(eduExams.userId, userId)))
        .returning();
      res.json({ exam: mapExamRow(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to submit exam.' });
    }
  });

  router.post('/edu/exams/:id/retry-wrong', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [row] = await db
        .select()
        .from(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, userId)))
        .limit(1);
      if (!row || row.status !== 'submitted') {
        res.status(404).json({ error: 'Submitted exam not found.' });
        return;
      }
      const wrongQs = extractIncorrectQuestions(
        (row.questionsJson as EduMcqQuestion[]) || [],
        (row.answersJson as Record<string, number>) || {}
      );
      if (wrongQs.length === 0) {
        res.status(400).json({ error: 'You answered every question correctly — nothing to retry!' });
        return;
      }
      const durationSec = Math.max(300, wrongQs.length * 60);
      const now = new Date();
      const [created] = await db
        .insert(eduExams)
        .values({
          userId,
          title: `Retry Wrong — ${row.title}`.slice(0, 120),
          examType: 'custom',
          classLevel: row.classLevel,
          subjectIdsJson: row.subjectIdsJson,
          subjectNamesJson: row.subjectNamesJson,
          chapterTitle: row.chapterTitle,
          durationSec,
          startedAt: now,
          endsAt: new Date(now.getTime() + durationSec * 1000),
          status: 'in_progress',
          autoSubmitted: false,
          parentExamId: row.id,
          questionsJson: wrongQs,
          answersJson: {},
          reviewFlagsJson: [],
        })
        .returning();
      res.status(201).json({ exam: mapExamRow(created) });
    } catch {
      res.status(500).json({ error: 'Unable to create retry exam.' });
    }
  });

  router.post('/edu/exams/:id/improvement-plan', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    if (!enforceEduRate(userId, 'exam-plan', 10, res)) return;

    try {
      const [row] = await db
        .select()
        .from(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, userId)))
        .limit(1);
      if (!row || !row.analysisJson) {
        res.status(404).json({ error: 'Submitted exam analysis not found.' });
        return;
      }
      const analysis = row.analysisJson as EduExamAnalysis;
      const profile = await getOrInitProfile(userId);
      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_improvement_plan',
        systemInstruction: [
          'You are AI Sir creating a practical 7-day SSC improvement study plan based strictly on the student exam performance data provided.',
          languageDirective(profile.preferredLanguage),
          'Keep it actionable, encouraging, structured day-by-day (Day 1 to Day 7), and free of fluff.',
        ].join('\n'),
        userPrompt: JSON.stringify({
          examTitle: row.title,
          scorePercent: analysis.scorePercent,
          grade: analysis.estimatedGpaLabel,
          subjects: analysis.subjectBreakdown,
          weakChapters: analysis.weakChapters,
        }),
        thinkingLevel: 'low',
      });

      const nextAnalysis: EduExamAnalysis = { ...analysis, improvementPlan: aiRes.text.trim() };
      const [updated] = await db
        .update(eduExams)
        .set({ analysisJson: nextAnalysis })
        .where(and(eq(eduExams.id, row.id), eq(eduExams.userId, userId)))
        .returning();
      res.json({ exam: mapExamRow(updated) });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/edu/exams/:id/export-pdf', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    try {
      const [row] = await db
        .select()
        .from(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, req.dbUser!.id)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Exam not found.' });
        return;
      }
      const exam = mapExamRow(row);
      const pdfBuf = await renderExamReportPdf(exam);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFilename(exam.title, 'exam-report')}.pdf"`);
      res.send(pdfBuf);
    } catch {
      res.status(500).json({ error: 'Unable to export exam PDF.' });
    }
  });

  router.delete('/edu/exams/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid exam ID.' });
      return;
    }
    try {
      await db
        .delete(eduExams)
        .where(and(eq(eduExams.id, req.params.id), eq(eduExams.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete exam.' });
    }
  });

  // ==================== 5. AI HANDWRITING SCANNER (OCR) ====================

  router.get('/edu/ocr/scans', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduOcrScans)
        .where(eq(eduOcrScans.userId, req.dbUser!.id))
        .orderBy(desc(eduOcrScans.createdAt))
        .limit(30);
      res.json({ scans: rows.map(mapOcrRow) });
    } catch {
      res.status(500).json({ error: 'Unable to load OCR scan history.' });
    }
  });

  router.post(
    '/edu/ocr/scan',
    requireAuth,
    uploadImage.single('image'),
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser!.id;
      if (!enforceEduRate(userId, 'ocr', 16, res)) return;

      try {
        const imgFile = req.file;
        if (!imgFile) {
          res.status(400).json({ error: 'Please upload or capture an image of your handwritten notes.' });
          return;
        }
        if (!isImageMagicBytes(imgFile.buffer)) {
          res.status(400).json({ error: 'Uploaded file is not a valid PNG/JPG/WebP image.' });
          return;
        }

        const sourceMode = req.body?.sourceMode === 'camera' ? 'camera' : 'upload';
        const title = cleanStr(req.body?.title, 120) || `Handwriting Scan — ${new Date().toLocaleDateString()}`;

        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_ocr',
          systemInstruction: [
            'You are a high-accuracy OCR engine for Bengali handwriting, English handwriting, and mathematical formulas.',
            'CRITICAL RULE: Do NOT silently rewrite, paraphrase, or "fix" spelling in `rawText`. Transcribe EXACTLY what is written in the image, preserving headings, paragraph breaks, and symbols.',
            'In `formattedText`, preserve the original words faithfully while organizing clean Markdown headings/paragraphs/bullet structure.',
            'Put recognized mathematical equations separately into `mathFormulas`.',
            'Return ONLY valid JSON:',
            '{"detectedLanguage":"Bangla|English|Mixed|Math","rawText":"exact transcription","formattedText":"cleanly laid out version without altering words","mathFormulas":["formula1"],"headings":["heading1"]}',
          ].join('\n'),
          userPrompt: 'Transcribe this handwritten note image verbatim into the JSON schema.',
          attachments: [
            {
              mimeType: imgFile.mimetype,
              dataBase64: imgFile.buffer.toString('base64'),
              fileName: sanitizeFilename(imgFile.originalname, 'handwriting.jpg'),
            },
          ],
          jsonMode: true,
          timeoutMs: 50_000,
          thinkingLevel: 'low',
        });

        const parsed = parseLooseJson<{
          detectedLanguage?: string;
          rawText?: string;
          formattedText?: string;
          mathFormulas?: string[];
          headings?: string[];
        }>(aiRes.text);

        const rawText = cleanStr(parsed?.rawText, 25000) || aiRes.text.trim();
        const formattedText = cleanStr(parsed?.formattedText, 25000) || rawText;

        const [created] = await db
          .insert(eduOcrScans)
          .values({
            userId,
            title,
            sourceMode,
            detectedLanguage: cleanStr(parsed?.detectedLanguage, 40) || 'Auto',
            rawText,
            formattedText,
            activeText: formattedText,
            correctionStatus: 'none',
            mathFormulasJson: Array.isArray(parsed?.mathFormulas) ? parsed.mathFormulas.slice(0, 30) : [],
            headingsJson: Array.isArray(parsed?.headings) ? parsed.headings.slice(0, 20) : [],
            providerUsed: aiRes.provider,
            modelUsed: aiRes.model,
          })
          .returning();

        res.status(201).json({ scan: mapOcrRow(created) });
      } catch (err) {
        const mapped = friendlyEduAiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  router.post('/edu/ocr/scans/:id/proofread', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid scan ID.' });
      return;
    }
    if (!enforceEduRate(userId, 'ocr-proof', 12, res)) return;

    try {
      const [row] = await db
        .select()
        .from(eduOcrScans)
        .where(and(eq(eduOcrScans.id, req.params.id), eq(eduOcrScans.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Scan not found.' });
        return;
      }

      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_ocr_proofread',
        systemInstruction: [
          'Proofread the extracted Bengali/English study text for clear spelling and punctuation errors ONLY, without changing the author meaning or deleting sentences.',
          'Return ONLY valid JSON: {"suggestedText":"...","summary":"brief list of proposed edits in Bangla or English"}',
        ].join('\n'),
        userPrompt: row.rawText,
        jsonMode: true,
        thinkingLevel: 'low',
      });

      const parsed = parseLooseJson<{ suggestedText?: string; summary?: string }>(aiRes.text);
      const suggested = cleanStr(parsed?.suggestedText, 25000) || row.formattedText;
      const summary = cleanStr(parsed?.summary, 1000) || 'Suggested spelling & punctuation cleanup ready for your review.';

      const [updated] = await db
        .update(eduOcrScans)
        .set({
          suggestedCorrections: suggested,
          correctionSummary: summary,
          correctionStatus: 'suggested',
        })
        .where(and(eq(eduOcrScans.id, row.id), eq(eduOcrScans.userId, userId)))
        .returning();

      res.json({ scan: mapOcrRow(updated) });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.patch('/edu/ocr/scans/:id/apply', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid scan ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [row] = await db
        .select()
        .from(eduOcrScans)
        .where(and(eq(eduOcrScans.id, req.params.id), eq(eduOcrScans.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Scan not found.' });
        return;
      }
      const decision = req.body?.decision === 'approve' ? 'approved' : 'rejected';
      const activeText =
        decision === 'approved' && row.suggestedCorrections
          ? row.suggestedCorrections
          : row.formattedText;

      const [updated] = await db
        .update(eduOcrScans)
        .set({ correctionStatus: decision, activeText })
        .where(and(eq(eduOcrScans.id, row.id), eq(eduOcrScans.userId, userId)))
        .returning();
      res.json({ scan: mapOcrRow(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to update scan.' });
    }
  });

  router.post('/edu/ocr/scans/:id/export-pdf', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid scan ID.' });
      return;
    }
    try {
      const [row] = await db
        .select()
        .from(eduOcrScans)
        .where(and(eq(eduOcrScans.id, req.params.id), eq(eduOcrScans.userId, req.dbUser!.id)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Scan not found.' });
        return;
      }
      const useRaw = req.body?.version === 'raw';
      const formulas = Array.isArray(row.mathFormulasJson) ? (row.mathFormulasJson as string[]) : [];
      const sections = [
        { heading: useRaw ? 'Original Extracted Text (Raw)' : 'Formatted Study Text', body: useRaw ? row.rawText : row.activeText },
      ];
      if (formulas.length > 0) {
        sections.push({ heading: 'Detected Mathematical Formulas', body: formulas.map((f) => `• ${f}`).join('\n') });
      }
      const pdfBuf = await renderDocumentTextPdf({
        title: row.title,
        subtitle: `Language: ${row.detectedLanguage} · Source: ${row.sourceMode}`,
        sections,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFilename(row.title, 'handwriting-scan')}.pdf"`);
      res.send(pdfBuf);
    } catch {
      res.status(500).json({ error: 'Unable to export scan PDF.' });
    }
  });

  router.delete('/edu/ocr/scans/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid scan ID.' });
      return;
    }
    try {
      await db
        .delete(eduOcrScans)
        .where(and(eq(eduOcrScans.id, req.params.id), eq(eduOcrScans.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete scan.' });
    }
  });

  // ==================== 6. AI PDF STUDY NOTES ====================

  router.get('/edu/pdf/docs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduPdfDocuments)
        .where(eq(eduPdfDocuments.userId, req.dbUser!.id))
        .orderBy(desc(eduPdfDocuments.createdAt))
        .limit(25);
      res.json({ docs: rows.map(mapPdfRow) });
    } catch {
      res.status(500).json({ error: 'Unable to load PDF study documents.' });
    }
  });

  router.post(
    '/edu/pdf/upload',
    requireAuth,
    uploadPdf.single('pdf'),
    async (req: AuthRequest, res: Response) => {
      const userId = req.dbUser!.id;
      if (!enforceEduRate(userId, 'pdf-upload', 6, res)) return;

      try {
        const pdfFile = req.file;
        if (!pdfFile) {
          res.status(400).json({ error: 'Please select a PDF textbook or note file to upload.' });
          return;
        }
        if (!isPdfMagicBytes(pdfFile.buffer)) {
          res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
          return;
        }

        const safeName = sanitizeFilename(pdfFile.originalname, 'study-chapter.pdf');
        const title = cleanStr(req.body?.title, 120) || safeName.replace(/\.pdf$/i, '');
        const subjectName = cleanStr(req.body?.subjectName, 100) || 'General';
        const chapterTitle = cleanStr(req.body?.chapterTitle, 140);

        const extracted = await extractPdfPagesViaGemini({
          userId,
          pdfBuffer: pdfFile.buffer,
          filename: safeName,
        });

        const [created] = await db
          .insert(eduPdfDocuments)
          .values({
            userId,
            title,
            subjectName,
            chapterTitle,
            filename: safeName,
            pageCount: extracted.pageCount,
            sizeBytes: pdfFile.size,
            chunksJson: extracted.chunks,
            artifactsJson: { qaHistory: [] },
            providerUsed: extracted.provider,
            modelUsed: extracted.model,
          })
          .returning();

        res.status(201).json({ doc: mapPdfRow(created) });
      } catch (err) {
        const mapped = friendlyEduAiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  router.post('/edu/pdf/docs/:id/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid PDF ID.' });
      return;
    }
    if (!enforceEduRate(userId, 'pdf-gen', 14, res)) return;

    try {
      const [row] = await db
        .select()
        .from(eduPdfDocuments)
        .where(and(eq(eduPdfDocuments.id, req.params.id), eq(eduPdfDocuments.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'PDF document not found.' });
        return;
      }

      const kind = cleanStr(req.body?.kind, 32);
      const langRaw = cleanStr(req.body?.language, 20) as EduExplanationLanguage;
      const language: EduExplanationLanguage = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
      const chunks = Array.isArray(row.chunksJson) ? (row.chunksJson as EduPdfPageChunk[]) : [];
      const combinedContext = buildGroundedContextBlock(
        chunks.slice(0, 12).map((c) => ({ chunk: c, score: 1, snippet: '' }))
      ).slice(0, 18000);
      const artifacts = { ...((row.artifactsJson || {}) as Record<string, unknown>) };

      if (kind === 'summary' || kind === 'shortNotes' || kind === 'detailedNotes' || kind === 'revisionSheet') {
        const taskLabel =
          kind === 'summary'
            ? 'a clear chapter summary with [Page X] citations'
            : kind === 'shortNotes'
              ? 'crisp bullet-point short notes for fast exam revision with [Page X] citations'
              : kind === 'detailedNotes'
                ? 'structured detailed study notes with headings, examples, and [Page X] citations'
                : 'a one-page exam-night revision sheet highlighting key points, terms, and formulas with [Page X] citations';

        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: `edu_pdf_${kind}`,
          systemInstruction: [
            `Generate ${taskLabel} grounded STRICTLY in the provided PDF pages.`,
            'Do NOT invent facts or cite pages not present in the context.',
            languageDirective(language),
          ].join('\n'),
          userPrompt: `PDF: ${row.title}\nSubject: ${row.subjectName}\n\n${combinedContext}`,
          timeoutMs: 55_000,
          thinkingLevel: 'low',
        });
        artifacts[kind] = aiRes.text.trim();
      } else if (kind === 'definitions') {
        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_pdf_defs',
          systemInstruction: `Extract important definitions strictly from the PDF pages. Return ONLY valid JSON: {"definitions":[{"term":"...","definition":"...","pageNumber":1}]}. ${languageDirective(language)}`,
          userPrompt: combinedContext,
          jsonMode: true,
          thinkingLevel: 'low',
        });
        const parsed = parseLooseJson<{ definitions?: Array<{ term?: string; definition?: string; pageNumber?: number }> }>(aiRes.text);
        artifacts.definitions = Array.isArray(parsed?.definitions)
          ? parsed.definitions.slice(0, 30).map((d) => ({
              term: cleanStr(d.term, 120),
              definition: cleanStr(d.definition, 600),
              pageNumber: Number.isInteger(d.pageNumber) ? d.pageNumber : null,
            }))
          : [];
      } else if (kind === 'formulas') {
        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_pdf_formulas',
          systemInstruction: `Extract all mathematical, scientific, or accounting formulas present in the PDF pages. Return ONLY valid JSON: {"formulas":[{"name":"...","formula":"...","note":"...","pageNumber":1}]}. ${languageDirective(language)}`,
          userPrompt: combinedContext,
          jsonMode: true,
          thinkingLevel: 'low',
        });
        const parsed = parseLooseJson<{ formulas?: Array<{ name?: string; formula?: string; note?: string; pageNumber?: number }> }>(aiRes.text);
        artifacts.formulas = Array.isArray(parsed?.formulas)
          ? parsed.formulas.slice(0, 30).map((f) => ({
              name: cleanStr(f.name, 120),
              formula: cleanStr(f.formula, 260),
              note: cleanStr(f.note, 400),
              pageNumber: Number.isInteger(f.pageNumber) ? f.pageNumber : null,
            }))
          : [];
      } else if (kind === 'flashcards') {
        const aiRes = await runEduTextOrVision({
          userId,
          moduleTag: 'edu_pdf_flashcards',
          systemInstruction: `Generate 10 high-yield active-recall flashcards strictly from the PDF pages. Return ONLY valid JSON: {"flashcards":[{"front":"question/term","back":"clear concise answer","pageNumber":1}]}. ${languageDirective(language)}`,
          userPrompt: combinedContext,
          jsonMode: true,
          thinkingLevel: 'low',
        });
        const parsed = parseLooseJson<{ flashcards?: Array<{ front?: string; back?: string; pageNumber?: number }> }>(aiRes.text);
        artifacts.flashcards = Array.isArray(parsed?.flashcards)
          ? parsed.flashcards.slice(0, 20).map((fc, idx) => ({
              id: `fc-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
              front: cleanStr(fc.front, 300),
              back: cleanStr(fc.back, 600),
              pageNumber: Number.isInteger(fc.pageNumber) ? fc.pageNumber : null,
            }))
          : [];
      } else if (kind === 'mcqs') {
        const generated = await generateMcqBatch({
          userId,
          classLevel: '10',
          subjectId: 'pdf-source',
          subjectName: row.subjectName,
          chapterTitle: row.chapterTitle || row.title,
          topic: row.title,
          difficulty: 'medium',
          count: 10,
          language,
          groundedContext: combinedContext,
        });
        artifacts.generatedMcqs = generated.questions;
      } else {
        res.status(400).json({ error: 'Unsupported study artifact type.' });
        return;
      }

      const [updated] = await db
        .update(eduPdfDocuments)
        .set({ artifactsJson: artifacts })
        .where(and(eq(eduPdfDocuments.id, row.id), eq(eduPdfDocuments.userId, userId)))
        .returning();
      res.json({ doc: mapPdfRow(updated) });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/edu/pdf/docs/:id/ask', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid PDF ID.' });
      return;
    }
    if (!enforceEduRate(userId, 'pdf-ask', 20, res)) return;

    try {
      const [row] = await db
        .select()
        .from(eduPdfDocuments)
        .where(and(eq(eduPdfDocuments.id, req.params.id), eq(eduPdfDocuments.userId, userId)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'PDF document not found.' });
        return;
      }
      const question = cleanStr(req.body?.question, 1000);
      if (!question) {
        res.status(400).json({ error: 'Please ask a question about this PDF.' });
        return;
      }
      const langRaw = cleanStr(req.body?.language, 20) as EduExplanationLanguage;
      const language: EduExplanationLanguage = ALLOWED_LANGS.has(langRaw) ? langRaw : 'bangla';
      const chunks = Array.isArray(row.chunksJson) ? (row.chunksJson as EduPdfPageChunk[]) : [];
      const retrieved = retrieveRelevantPdfChunks(chunks, question, 5);
      const context = buildGroundedContextBlock(retrieved);

      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_pdf_qa',
        systemInstruction: [
          'Answer the student question STRICTLY using the retrieved PDF excerpts below.',
          'Cite exact page numbers like [Page 3] next to each claim derived from that page.',
          'If the answer is not found in the retrieved pages, state clearly that the uploaded PDF excerpt does not mention it — NEVER hallucinate.',
          languageDirective(language),
        ].join('\n'),
        userPrompt: `Retrieved PDF Excerpts:\n${context}\n\nQuestion: ${question}`,
        thinkingLevel: 'low',
      });

      const entry: EduPdfQaEntry = {
        id: `qa-${crypto.randomUUID().slice(0, 8)}`,
        question,
        answer: aiRes.text.trim(),
        citations: retrieved.map((r) => ({ pageNumber: r.chunk.pageNumber, snippet: r.snippet })),
        createdAt: new Date().toISOString(),
      };
      const artifacts = { ...((row.artifactsJson || {}) as Record<string, unknown>) };
      const existingQa = Array.isArray(artifacts.qaHistory) ? (artifacts.qaHistory as EduPdfQaEntry[]) : [];
      artifacts.qaHistory = [entry, ...existingQa].slice(0, 30);

      const [updated] = await db
        .update(eduPdfDocuments)
        .set({ artifactsJson: artifacts })
        .where(and(eq(eduPdfDocuments.id, row.id), eq(eduPdfDocuments.userId, userId)))
        .returning();
      res.json({ doc: mapPdfRow(updated), entry });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/edu/pdf/docs/:id/export-pdf', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid PDF ID.' });
      return;
    }
    try {
      const [row] = await db
        .select()
        .from(eduPdfDocuments)
        .where(and(eq(eduPdfDocuments.id, req.params.id), eq(eduPdfDocuments.userId, req.dbUser!.id)))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'PDF document not found.' });
        return;
      }
      const doc = mapPdfRow(row);
      const sections: Array<{ heading: string; body: string }> = [];
      if (doc.summary) sections.push({ heading: 'Chapter Summary', body: doc.summary });
      if (doc.shortNotes) sections.push({ heading: 'Short Notes', body: doc.shortNotes });
      if (doc.detailedNotes) sections.push({ heading: 'Detailed Notes', body: doc.detailedNotes });
      if (doc.definitions.length > 0) {
        sections.push({
          heading: 'Key Definitions',
          body: doc.definitions.map((d) => `• ${d.term}${d.pageNumber ? ` [p.${d.pageNumber}]` : ''}: ${d.definition}`).join('\n'),
        });
      }
      if (doc.formulas.length > 0) {
        sections.push({
          heading: 'Important Formulas',
          body: doc.formulas.map((f) => `• ${f.name}: ${f.formula}${f.pageNumber ? ` [p.${f.pageNumber}]` : ''} — ${f.note}`).join('\n'),
        });
      }
      if (doc.revisionSheet) sections.push({ heading: 'Revision Sheet', body: doc.revisionSheet });
      if (sections.length === 0) {
        sections.push({ heading: 'Uploaded Document Info', body: `Generate summaries or notes first to include them in this polished PDF export.` });
      }
      const pdfBuf = await renderDocumentTextPdf({
        title: `${doc.title} — Study Notes`,
        subtitle: `Subject: ${doc.subjectName} · Pages Indexed: ${doc.chunkCount}/${doc.pageCount}`,
        sections,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFilename(doc.title, 'study-notes')}-notes.pdf"`);
      res.send(pdfBuf);
    } catch {
      res.status(500).json({ error: 'Unable to export study notes PDF.' });
    }
  });

  router.delete('/edu/pdf/docs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid PDF ID.' });
      return;
    }
    try {
      await db
        .delete(eduPdfDocuments)
        .where(and(eq(eduPdfDocuments.id, req.params.id), eq(eduPdfDocuments.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete PDF document.' });
    }
  });

  // ==================== 7. AI HOMEWORK PLANNER ====================

  router.get('/edu/homework', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduHomeworkItems)
        .where(eq(eduHomeworkItems.userId, req.dbUser!.id))
        .orderBy(asc(eduHomeworkItems.dueDate), desc(eduHomeworkItems.createdAt));
      res.json({ items: rows.map(mapHomeworkRow) });
    } catch {
      res.status(500).json({ error: 'Unable to load homework items.' });
    }
  });

  router.post('/edu/homework', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const body = (req.body || {}) as Record<string, unknown>;
      const title = cleanStr(body.title, 140);
      const subjectName = cleanStr(body.subjectName, 100) || 'General';
      if (!title) {
        res.status(400).json({ error: 'Please enter a homework title.' });
        return;
      }
      const dueDate =
        typeof body.dueDate === 'string' && DATE_RE.test(body.dueDate)
          ? body.dueDate
          : new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const priorityRaw = cleanStr(body.priority, 16) as EduPriority;
      const priority = ALLOWED_PRIORITIES.has(priorityRaw) ? priorityRaw : 'medium';
      const estimatedMinutes = Math.max(10, Math.min(300, Math.round(Number(body.estimatedMinutes) || 45)));

      const [created] = await db
        .insert(eduHomeworkItems)
        .values({
          userId,
          title,
          subjectName,
          chapterTitle: cleanStr(body.chapterTitle, 140),
          dueDate,
          priority,
          estimatedMinutes,
          scheduledDate:
            typeof body.scheduledDate === 'string' && DATE_RE.test(body.scheduledDate) ? body.scheduledDate : dueDate,
          scheduledSlot: cleanStr(body.scheduledSlot, 32) || '06:00 PM',
          status: 'pending',
          notes: cleanStr(body.notes, 800),
          reminderEnabled: Boolean(body.reminderEnabled),
          reminderAt: typeof body.reminderAt === 'string' ? cleanStr(body.reminderAt, 40) : null,
        })
        .returning();
      res.status(201).json({ item: mapHomeworkRow(created) });
    } catch {
      res.status(500).json({ error: 'Unable to create homework item.' });
    }
  });

  router.patch('/edu/homework/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid homework ID.' });
      return;
    }
    try {
      const userId = req.dbUser!.id;
      const [existing] = await db
        .select()
        .from(eduHomeworkItems)
        .where(and(eq(eduHomeworkItems.id, req.params.id), eq(eduHomeworkItems.userId, userId)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Homework item not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const statusRaw = cleanStr(body.status, 20) as EduHomeworkStatus;
      const priorityRaw = cleanStr(body.priority, 16) as EduPriority;

      const [updated] = await db
        .update(eduHomeworkItems)
        .set({
          title: cleanStr(body.title, 140) || existing.title,
          subjectName: cleanStr(body.subjectName, 100) || existing.subjectName,
          chapterTitle: body.chapterTitle !== undefined ? cleanStr(body.chapterTitle, 140) : existing.chapterTitle,
          dueDate: typeof body.dueDate === 'string' && DATE_RE.test(body.dueDate) ? body.dueDate : existing.dueDate,
          priority: ALLOWED_PRIORITIES.has(priorityRaw) ? priorityRaw : existing.priority,
          estimatedMinutes:
            body.estimatedMinutes !== undefined
              ? Math.max(10, Math.min(300, Math.round(Number(body.estimatedMinutes) || 45)))
              : existing.estimatedMinutes,
          scheduledDate:
            typeof body.scheduledDate === 'string' && DATE_RE.test(body.scheduledDate)
              ? body.scheduledDate
              : existing.scheduledDate,
          scheduledSlot:
            body.scheduledSlot !== undefined ? cleanStr(body.scheduledSlot, 32) || null : existing.scheduledSlot,
          status: ALLOWED_HW_STATUS.has(statusRaw) ? statusRaw : existing.status,
          notes: body.notes !== undefined ? cleanStr(body.notes, 800) : existing.notes,
          reminderEnabled:
            typeof body.reminderEnabled === 'boolean' ? body.reminderEnabled : existing.reminderEnabled,
          reminderAt:
            body.reminderAt !== undefined
              ? (typeof body.reminderAt === 'string' ? cleanStr(body.reminderAt, 40) : null)
              : existing.reminderAt,
          updatedAt: new Date(),
        })
        .where(and(eq(eduHomeworkItems.id, existing.id), eq(eduHomeworkItems.userId, userId)))
        .returning();

      res.json({ item: mapHomeworkRow(updated) });
    } catch {
      res.status(500).json({ error: 'Unable to update homework item.' });
    }
  });

  router.post('/edu/homework/smart-plan', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const profile = await getOrInitProfile(userId);
      const rows = await db
        .select()
        .from(eduHomeworkItems)
        .where(eq(eduHomeworkItems.userId, userId));
      const items = rows.map(mapHomeworkRow);
      const todayIso = new Date().toISOString().slice(0, 10);
      const goal = Number(req.body?.dailyGoalMinutes) || profile.dailyGoalMinutes || 120;
      const assignments = buildBalancedHomeworkSchedule(items, goal, todayIso);

      for (const a of assignments) {
        await db
          .update(eduHomeworkItems)
          .set({ scheduledDate: a.scheduledDate, scheduledSlot: a.scheduledSlot, updatedAt: new Date() })
          .where(and(eq(eduHomeworkItems.id, a.id), eq(eduHomeworkItems.userId, userId)));
      }

      const refreshed = await db
        .select()
        .from(eduHomeworkItems)
        .where(eq(eduHomeworkItems.userId, userId))
        .orderBy(asc(eduHomeworkItems.dueDate));

      res.json({
        items: refreshed.map(mapHomeworkRow),
        scheduledCount: assignments.length,
        dailyGoalMinutes: goal,
      });
    } catch {
      res.status(500).json({ error: 'Unable to balance homework schedule.' });
    }
  });

  router.delete('/edu/homework/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid homework ID.' });
      return;
    }
    try {
      await db
        .delete(eduHomeworkItems)
        .where(and(eq(eduHomeworkItems.id, req.params.id), eq(eduHomeworkItems.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete homework item.' });
    }
  });

  // ==================== 8. AI ENGLISH SPEAKING COACH ====================

  router.get('/edu/english/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduPracticeLogs)
        .where(and(eq(eduPracticeLogs.userId, req.dbUser!.id), eq(eduPracticeLogs.toolKind, 'english')))
        .orderBy(desc(eduPracticeLogs.createdAt))
        .limit(30);
      res.json({ turns: rows.map((r) => r.payloadJson as EduEnglishTurn) });
    } catch {
      res.status(500).json({ error: 'Unable to load English speaking history.' });
    }
  });

  router.post('/edu/english/practice', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!enforceEduRate(userId, 'english', 24, res)) return;

    try {
      const userText = cleanStr(req.body?.userText, 1800);
      if (!userText) {
        res.status(400).json({ error: 'Please type or speak your English response first.' });
        return;
      }
      const levelRaw = cleanStr(req.body?.level, 20) as EduEnglishLevel;
      const level = ALLOWED_ENG_LEVELS.has(levelRaw) ? levelRaw : 'beginner';
      const modeRaw = cleanStr(req.body?.mode, 24) as EduEnglishMode;
      const mode = ALLOWED_ENG_MODES.has(modeRaw) ? modeRaw : 'conversation';
      const dailyPrompt = cleanStr(req.body?.dailyPrompt, 400);

      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_english',
        systemInstruction: [
          'You are AI Sir — a warm, confidence-building English Speaking Coach for Bangladeshi students.',
          'NEVER shame, mock, or harshly criticize mistakes. Praise effort first, then gently teach better phrasing.',
          `Student level: ${level}. Mode: ${mode === 'ielts' ? 'IELTS Speaking Part 1–3 style' : mode === 'daily_challenge' ? 'Daily English Challenge' : 'Friendly Conversational Practice'}.`,
          'Return ONLY valid JSON:',
          JSON.stringify({
            replyText: 'natural conversational reply + a follow-up question to keep them speaking',
            correctedText: 'politely polished version of student sentence',
            pronunciationFeedback: 'specific practical pronunciation tips for words likely tricky for Bengali speakers',
            grammarNotesBn: 'warm, clear explanation of any grammar improvements in simple Bangla (বাংলা)',
            vocabularyUpgrades: [{ basic: 'very good', better: 'excellent', meaningBn: 'চমৎকার' }],
            fluencyScore: 76,
            fluencyAdvice: 'short tip to sound smoother and more confident',
            encouragement: 'kind motivational sentence',
          }),
        ].join('\n'),
        userPrompt: dailyPrompt ? `Prompt: ${dailyPrompt}\nStudent said: ${userText}` : `Student said: ${userText}`,
        jsonMode: true,
        thinkingLevel: 'low',
      });

      const parsed = parseLooseJson<{
        replyText?: string;
        correctedText?: string;
        pronunciationFeedback?: string;
        grammarNotesBn?: string;
        vocabularyUpgrades?: Array<{ basic?: string; better?: string; meaningBn?: string }>;
        fluencyScore?: number;
        fluencyAdvice?: string;
        encouragement?: string;
      }>(aiRes.text);

      const id = crypto.randomUUID();
      const turn: EduEnglishTurn = {
        id,
        level,
        mode,
        userText,
        replyText: cleanStr(parsed?.replyText, 1200) || aiRes.text.slice(0, 1000),
        correctedText: cleanStr(parsed?.correctedText, 1200) || userText,
        pronunciationFeedback: cleanStr(parsed?.pronunciationFeedback, 600) || 'Keep speaking clearly at a steady pace.',
        grammarNotesBn: cleanStr(parsed?.grammarNotesBn, 900) || 'আপনার বাক্যটি ভালো হয়েছে, আরও চর্চা করলে সাবলীলতা বাড়বে।',
        vocabularyUpgrades: Array.isArray(parsed?.vocabularyUpgrades)
          ? parsed.vocabularyUpgrades.slice(0, 6).map((v) => ({
              basic: cleanStr(v.basic, 60),
              better: cleanStr(v.better, 60),
              meaningBn: cleanStr(v.meaningBn, 80),
            }))
          : [],
        fluencyScore: Math.max(20, Math.min(100, Math.round(Number(parsed?.fluencyScore) || 72))),
        fluencyAdvice: cleanStr(parsed?.fluencyAdvice, 400) || 'Pause briefly after each complete idea.',
        encouragement: cleanStr(parsed?.encouragement, 280) || 'Great effort — keep practicing a little every day.',
        dailyPrompt: dailyPrompt || undefined,
        provider: aiRes.provider,
        model: aiRes.model,
        createdAt: new Date().toISOString(),
      };

      await db.insert(eduPracticeLogs).values({
        id,
        userId,
        toolKind: 'english',
        mode,
        minutesSpent: 5,
        payloadJson: turn,
        providerUsed: aiRes.provider,
        modelUsed: aiRes.model,
      });

      res.json({ turn });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.delete('/edu/english/history/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid practice ID.' });
      return;
    }
    try {
      await db
        .delete(eduPracticeLogs)
        .where(and(eq(eduPracticeLogs.id, req.params.id), eq(eduPracticeLogs.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete entry.' });
    }
  });

  // ==================== 9. AI BANGLA GRAMMAR CHECKER ====================

  router.get('/edu/bangla/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(eduPracticeLogs)
        .where(and(eq(eduPracticeLogs.userId, req.dbUser!.id), eq(eduPracticeLogs.toolKind, 'bangla')))
        .orderBy(desc(eduPracticeLogs.createdAt))
        .limit(30);
      res.json({ checks: rows.map((r) => r.payloadJson as EduBanglaCheckResult) });
    } catch {
      res.status(500).json({ error: 'Unable to load Bangla grammar history.' });
    }
  });

  router.post('/edu/bangla/check', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!enforceEduRate(userId, 'bangla', 24, res)) return;

    try {
      const text = cleanStr(req.body?.text, 5000);
      if (!text) {
        res.status(400).json({ error: 'অনুগ্রহ করে যাচাই করার জন্য বাংলা লেখা দিন।' });
        return;
      }
      const modeRaw = cleanStr(req.body?.mode, 32) as EduBanglaMode;
      const mode = ALLOWED_BANGLA_MODES.has(modeRaw) ? modeRaw : 'spelling_grammar';

      const modeInstructions: Record<EduBanglaMode, string> = {
        spelling_grammar: 'Fix Bangla spelling (প্রমিত বানান), ণ-ত্ব/ষ-ত্ব errors, grammar, and verb agreement.',
        sentence_polish: 'Improve sentence structure, clarity, and natural Bengali flow without changing the meaning.',
        punctuation: 'Fix Bengali punctuation (দাঁড়ি, কমা, সেমিকোলন, প্রশ্নবোধক ও বিস্ময়সূচক চিহ্ন).',
        sadhu_to_chalit: 'Convert strictly from সাধু ভাষা to natural প্রমিত চলিত ভাষা.',
        chalit_to_sadhu: 'Convert strictly from চলিত ভাষা to accurate সাধু ভাষা (correct সর্বনাম ও ক্রিয়াপদ).',
        essay_improve: 'Elevate this বাংলা রচনা draft with richer academic transitions, cohesive paragraphs, and clear thesis flow.',
        paragraph: 'Refine or expand this text into a cohesive, exam-ready বাংলা অনুচ্ছেদ (paragraph).',
        formal: 'Rewrite in respectful, formal Bengali suitable for applications, reports, or official letters.',
        informal: 'Rewrite in warm, natural informal Bengali suitable for personal letters or everyday messages.',
      };

      const aiRes = await runEduTextOrVision({
        userId,
        moduleTag: 'edu_bangla',
        systemInstruction: [
          'You are AI Sir — a senior Bangla language & NCTB ব্যাকরণ teacher following Bangla Academy standard spelling (প্রমিত বানান).',
          `Task: ${modeInstructions[mode]}`,
          'Return ONLY valid JSON:',
          JSON.stringify({
            correctedText: 'complete improved Bangla text',
            styleRegister: 'চলিত / সাধু / ফরমাল / প্রমিত',
            changes: [{ original: 'wrong word/phrase', corrected: 'right word/phrase', rule: 'simple grammar rule explanation in Bangla' }],
            summaryNote: 'brief encouraging overview of improvements in Bangla',
          }),
        ].join('\n'),
        userPrompt: text,
        jsonMode: true,
        thinkingLevel: 'low',
      });

      const parsed = parseLooseJson<{
        correctedText?: string;
        styleRegister?: string;
        changes?: Array<{ original?: string; corrected?: string; rule?: string }>;
        summaryNote?: string;
      }>(aiRes.text);

      const id = crypto.randomUUID();
      const result: EduBanglaCheckResult = {
        id,
        mode,
        originalText: text,
        correctedText: cleanStr(parsed?.correctedText, 8000) || text,
        styleRegister: cleanStr(parsed?.styleRegister, 60) || 'প্রমিত চলিত',
        changes: Array.isArray(parsed?.changes)
          ? parsed.changes.slice(0, 25).map((c) => ({
              original: cleanStr(c.original, 220),
              corrected: cleanStr(c.corrected, 220),
              rule: cleanStr(c.rule, 420),
            }))
          : [],
        summaryNote: cleanStr(parsed?.summaryNote, 600) || 'ব্যাকরণ ও বানান বিশ্লেষণ সম্পন্ন হয়েছে।',
        provider: aiRes.provider,
        model: aiRes.model,
        createdAt: new Date().toISOString(),
      };

      await db.insert(eduPracticeLogs).values({
        id,
        userId,
        toolKind: 'bangla',
        mode,
        minutesSpent: 5,
        payloadJson: result,
        providerUsed: aiRes.provider,
        modelUsed: aiRes.model,
      });

      res.json({ result });
    } catch (err) {
      const mapped = friendlyEduAiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.delete('/edu/bangla/history/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!isValidUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid check ID.' });
      return;
    }
    try {
      await db
        .delete(eduPracticeLogs)
        .where(and(eq(eduPracticeLogs.id, req.params.id), eq(eduPracticeLogs.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete entry.' });
    }
  });

  return router;
}
