import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NCTB_CURRICULUM_NOTICE, NCTB_SUBJECTS, getSubjectById } from '../src/data/nctbCurriculum.ts';
import { compileMathExpression, sampleMathFunction } from '../src/services/eduHub/mathExpr.ts';
import {
  buildGroundedContextBlock,
  retrieveRelevantPdfChunks,
} from '../src/services/eduHub/retrievalService.ts';
import {
  buildBalancedHomeworkSchedule,
  estimateSscGradeLabel,
  extractIncorrectQuestions,
  isExamExpired,
  scoreExamAttempt,
} from '../src/services/eduHub/examScorer.ts';
import type { EduHomeworkItem, EduMcqQuestion } from '../src/types/eduHub.ts';

describe('AI Sir — NCTB Curriculum Catalog', () => {
  it('includes all 13 requested Class 9-10 subjects with chapters and honest edition notice', () => {
    assert.equal(NCTB_SUBJECTS.length, 13);
    assert.ok(NCTB_CURRICULUM_NOTICE.length > 20);

    const requiredNames = [
      'বাংলা ১ম পত্র',
      'বাংলা ২য় পত্র',
      'English 1st Paper',
      'English 2nd Paper',
      'Mathematics',
      'Higher Mathematics',
      'Accounting',
      'Finance & Banking',
      'Business Entrepreneurship',
      'General Science',
      'ICT',
      'Bangladesh & Global Studies',
      'Religion and Moral Education',
    ];
    for (const req of requiredNames) {
      assert.ok(
        NCTB_SUBJECTS.some((s) => s.name === req || s.nameBn === req),
        `Missing required subject: ${req}`
      );
    }

    for (const subj of NCTB_SUBJECTS) {
      assert.ok(subj.chapters.length >= 2, `Subject ${subj.id} should define chapters`);
      assert.ok(subj.editionNote.length > 10);
      assert.ok(getSubjectById(subj.id)?.id === subj.id);
    }
  });
});

describe('AI Sir — Safe Math Expression Evaluator', () => {
  it('evaluates algebra, implicit multiplication, powers, and trig safely', () => {
    const f1 = compileMathExpression('2x + 3');
    assert.ok(f1);
    assert.equal(f1(4), 11);

    const f2 = compileMathExpression('x^2 - 4');
    assert.ok(f2);
    assert.equal(f2(2), 0);
    assert.equal(f2(-3), 5);

    const f3 = compileMathExpression('sin(pi/2)');
    assert.ok(f3);
    assert.ok(Math.abs(f3(0) - 1) < 1e-9);

    const points = sampleMathFunction('x^2', -2, 2, 40);
    assert.equal(points.length, 41);
    assert.ok(points[0] !== null && Math.abs(points[0].y - 4) < 1e-6);
    assert.ok(points[20] !== null && Math.abs(points[20].y - 0) < 1e-6);
  });

  it('rejects unsafe code or invalid tokens', () => {
    assert.throws(() => compileMathExpression('process.exit(1)'));
    assert.throws(() => compileMathExpression('constructor("return 1")()'));
    assert.throws(() => compileMathExpression('alert(1)')(0));
  });
});

describe('AI Sir — PDF Grounded Chunk Retrieval', () => {
  const chunks = [
    {
      pageNumber: 1,
      heading: 'Chapter 1',
      text: 'নিউটনের গতির প্রথম সূত্র বলে যে বাহ্যিক বল প্রয়োগ না করলে স্থির বস্তু স্থির থাকবে এবং গতিশীল বস্তু সমবেগে চলবে।',
    },
    {
      pageNumber: 2,
      heading: 'Chapter 2',
      text: 'Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen inside plant chloroplasts.',
    },
    {
      pageNumber: 3,
      heading: 'Chapter 3',
      text: 'Accounting double-entry bookkeeping requires every transaction to have equal debit and credit entries.',
    },
  ];

  it('ranks English and Bengali queries to matching page chunks', () => {
    const bnHits = retrieveRelevantPdfChunks(chunks, 'নিউটনের প্রথম সূত্র ও বাহ্যিক বল', 2);
    assert.ok(bnHits.length >= 1);
    assert.equal(bnHits[0].chunk.pageNumber, 1);

    const enHits = retrieveRelevantPdfChunks(chunks, 'chloroplasts glucose photosynthesis', 2);
    assert.ok(enHits.length >= 1);
    assert.equal(enHits[0].chunk.pageNumber, 2);

    const ctx = buildGroundedContextBlock(enHits);
    assert.ok(ctx.includes('Page 2'));
  });
});

describe('AI Sir — Exam Scoring & Homework Balancer', () => {
  const sampleQs: EduMcqQuestion[] = [
    {
      id: 'q1',
      subjectId: 'mathematics',
      subjectName: 'Mathematics',
      chapterTitle: 'Algebraic Expressions',
      topic: 'Factoring',
      question: 'x^2 - 9 = ?',
      options: ['(x-3)(x+3)', '(x-9)(x+1)', '(x-3)^2', '(x+3)^2'],
      correctIndex: 0,
      explanation: 'Difference of squares.',
      difficulty: 'easy',
    },
    {
      id: 'q2',
      subjectId: 'mathematics',
      subjectName: 'Mathematics',
      chapterTitle: 'Trigonometry',
      topic: 'Ratios',
      question: 'sin(90°) = ?',
      options: ['0', '1', '0.5', '-1'],
      correctIndex: 1,
      explanation: 'sin(90°) equals 1.',
      difficulty: 'easy',
    },
    {
      id: 'q3',
      subjectId: 'ict',
      subjectName: 'ICT',
      chapterTitle: 'Binary',
      topic: 'Conversion',
      question: 'Binary of 2?',
      options: ['01', '10', '11', '00'],
      correctIndex: 1,
      explanation: '2 in base 2 is 10.',
      difficulty: 'medium',
    },
  ];

  it('scores answers, flags weak chapters, and extracts wrong questions', () => {
    assert.equal(estimateSscGradeLabel(85), 'A+ (5.00)');
    assert.equal(estimateSscGradeLabel(25), 'F (0.00)');

    const analysis = scoreExamAttempt(sampleQs, { q1: 0, q2: 0 });
    assert.equal(analysis.totalQuestions, 3);
    assert.equal(analysis.answeredCount, 2);
    assert.equal(analysis.correctCount, 1);
    assert.equal(analysis.wrongCount, 1);
    assert.equal(analysis.unansweredCount, 1);
    assert.equal(analysis.scorePercent, 33);
    assert.ok(analysis.weakChapters.length >= 1);

    const wrong = extractIncorrectQuestions(sampleQs, { q1: 0, q2: 0 });
    assert.deepEqual(
      wrong.map((q) => q.id),
      ['q2', 'q3']
    );
  });

  it('checks exam expiry accurately', () => {
    const past = new Date(Date.now() - 5000).toISOString();
    const future = new Date(Date.now() + 60_000).toISOString();
    assert.equal(isExamExpired(past), true);
    assert.equal(isExamExpired(future), false);
  });

  it('balances pending homework tasks within daily minute goal', () => {
    const mk = (id: string, priority: 'high' | 'medium' | 'low', minutes: number, dueDate: string): EduHomeworkItem => ({
      id,
      title: `Task ${id}`,
      subjectName: 'Mathematics',
      chapterTitle: 'Ch 1',
      dueDate,
      priority,
      estimatedMinutes: minutes,
      scheduledDate: null,
      scheduledSlot: null,
      status: 'pending',
      notes: '',
      reminderEnabled: false,
      reminderAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const tasks = [
      mk('1', 'high', 50, '2027-01-05'),
      mk('2', 'high', 50, '2027-01-05'),
      mk('3', 'low', 40, '2027-01-06'),
    ];
    const plan = buildBalancedHomeworkSchedule(tasks, 60, '2026-12-31');
    assert.equal(plan.length, 3);
    // High priority 50 min goes first, second 50 min spills to next day under 60 min cap
    const dayMap = new Map(plan.map((p) => [p.id, p.scheduledDate]));
    assert.notEqual(dayMap.get('1'), dayMap.get('2'));
  });
});
