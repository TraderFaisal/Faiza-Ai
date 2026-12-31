import type {
  EduExamAnalysis,
  EduHomeworkItem,
  EduMcqQuestion,
  EduPriority,
} from '../../types/eduHub.ts';

export function estimateSscGradeLabel(scorePercent: number): string {
  if (scorePercent >= 80) return 'A+ (5.00)';
  if (scorePercent >= 70) return 'A (4.00)';
  if (scorePercent >= 60) return 'A- (3.50)';
  if (scorePercent >= 50) return 'B (3.00)';
  if (scorePercent >= 40) return 'C (2.00)';
  if (scorePercent >= 33) return 'D (1.00)';
  return 'F (0.00)';
}

export function scoreExamAttempt(
  questions: EduMcqQuestion[],
  answers: Record<string, number>,
  improvementPlan: string | null = null
): EduExamAnalysis {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;
  let wrongCount = 0;

  const subjectMap = new Map<string, { total: number; correct: number }>();
  const chapterMap = new Map<string, { subjectName: string; chapterTitle: string; total: number; correct: number; wrongCount: number }>();

  for (const q of questions) {
    const subjEntry = subjectMap.get(q.subjectName) || { total: 0, correct: 0 };
    subjEntry.total += 1;

    const chKey = `${q.subjectName}::${q.chapterTitle}`;
    const chEntry = chapterMap.get(chKey) || {
      subjectName: q.subjectName,
      chapterTitle: q.chapterTitle,
      total: 0,
      correct: 0,
      wrongCount: 0,
    };
    chEntry.total += 1;

    const chosen = answers[q.id];
    const isAnswered = typeof chosen === 'number' && Number.isInteger(chosen) && chosen >= 0 && chosen <= 3;
    if (isAnswered) {
      answeredCount += 1;
      if (chosen === q.correctIndex) {
        correctCount += 1;
        subjEntry.correct += 1;
        chEntry.correct += 1;
      } else {
        wrongCount += 1;
        chEntry.wrongCount += 1;
      }
    } else {
      chEntry.wrongCount += 1;
    }

    subjectMap.set(q.subjectName, subjEntry);
    chapterMap.set(chKey, chEntry);
  }

  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const scorePercent =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const subjectBreakdown = Array.from(subjectMap.entries()).map(([subjectName, val]) => ({
    subjectName,
    total: val.total,
    correct: val.correct,
    accuracy: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
  }));

  const weakChapters = Array.from(chapterMap.values())
    .map((ch) => ({
      subjectName: ch.subjectName,
      chapterTitle: ch.chapterTitle,
      wrongCount: ch.wrongCount,
      total: ch.total,
      accuracy: ch.total > 0 ? Math.round((ch.correct / ch.total) * 100) : 0,
    }))
    .filter((ch) => ch.accuracy < 75)
    .sort((a, b) => a.accuracy - b.accuracy || b.wrongCount - a.wrongCount);

  return {
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount,
    unansweredCount,
    scorePercent,
    estimatedGpaLabel: estimateSscGradeLabel(scorePercent),
    subjectBreakdown,
    weakChapters,
    improvementPlan,
  };
}

export function extractIncorrectQuestions(
  questions: EduMcqQuestion[],
  answers: Record<string, number>
): EduMcqQuestion[] {
  return questions.filter((q) => {
    const chosen = answers[q.id];
    return typeof chosen !== 'number' || chosen !== q.correctIndex;
  });
}

export function isExamExpired(endsAtIso: string, nowMs = Date.now()): boolean {
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(endMs)) return false;
  return nowMs >= endMs;
}

const PRIORITY_WEIGHT: Record<EduPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Deterministically balances pending homework across upcoming days respecting
 * a student's daily goal minutes, priority, and due date.
 */
export function buildBalancedHomeworkSchedule(
  items: EduHomeworkItem[],
  dailyGoalMinutes: number,
  todayIsoDate: string
): Array<{ id: string; scheduledDate: string; scheduledSlot: string }> {
  const cap = Math.max(30, Math.min(360, dailyGoalMinutes || 120));
  const pending = items
    .filter((i) => i.status !== 'completed')
    .sort((a, b) => {
      const dueCmp = a.dueDate.localeCompare(b.dueDate);
      if (dueCmp !== 0) return dueCmp;
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });

  const baseDate = new Date(`${todayIsoDate}T00:00:00Z`);
  if (Number.isNaN(baseDate.getTime())) {
    return [];
  }

  const dayLoads = new Map<string, number>();
  const slots = ['04:30 PM', '06:00 PM', '07:30 PM', '09:00 PM'];
  const daySlotIdx = new Map<string, number>();

  const assignments: Array<{ id: string; scheduledDate: string; scheduledSlot: string }> = [];

  for (const item of pending) {
    const est = Math.max(15, Math.min(240, item.estimatedMinutes || 45));
    let chosenDate = todayIsoDate;

    for (let offset = 0; offset < 14; offset += 1) {
      const d = new Date(baseDate.getTime() + offset * 86_400_000);
      const iso = d.toISOString().slice(0, 10);
      const currentLoad = dayLoads.get(iso) || 0;
      if (currentLoad + est <= cap || iso === item.dueDate) {
        chosenDate = iso;
        break;
      }
      if (iso > item.dueDate) {
        chosenDate = item.dueDate >= todayIsoDate ? item.dueDate : todayIsoDate;
        break;
      }
    }

    dayLoads.set(chosenDate, (dayLoads.get(chosenDate) || 0) + est);
    const slotNum = daySlotIdx.get(chosenDate) || 0;
    daySlotIdx.set(chosenDate, slotNum + 1);

    assignments.push({
      id: item.id,
      scheduledDate: chosenDate,
      scheduledSlot: slots[slotNum % slots.length],
    });
  }

  return assignments;
}
