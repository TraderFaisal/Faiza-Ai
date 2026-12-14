import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { assistantItems, automationTasks, conversations, userPreferences } from '../../db/schema.ts';
import type { DailyBriefingData, ProactiveSuggestion } from '../../types/faiza.ts';

function parseTimeToMinutes(hhmm: string | null | undefined, fallbackMin: number): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return fallbackMin;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackMin;
  return Math.max(0, Math.min(23, h)) * 60 + Math.max(0, Math.min(59, m));
}

export function isWithinQuietHours(
  startHhmm: string | null | undefined,
  endHhmm: string | null | undefined,
  now = new Date()
): boolean {
  const start = parseTimeToMinutes(startHhmm, 23 * 60);
  const end = parseTimeToMinutes(endHhmm, 7 * 60);
  if (start === end) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return cur >= start && cur < end;
  }
  return cur >= start || cur < end;
}

export async function generateProactiveSuggestions(userId: number): Promise<{
  suppressed: boolean;
  reason?: string;
  suggestions: ProactiveSuggestion[];
}> {
  const [prefRows, items, recentConvs, pendingTasks] = await Promise.all([
    db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1),
    db
      .select()
      .from(assistantItems)
      .where(and(eq(assistantItems.userId, userId), eq(assistantItems.completed, false)))
      .orderBy(desc(assistantItems.updatedAt))
      .limit(30),
    db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt))
      .limit(3),
    db
      .select()
      .from(automationTasks)
      .where(eq(automationTasks.userId, userId))
      .orderBy(desc(automationTasks.createdAt))
      .limit(4),
  ]);

  const prefs = prefRows[0];
  if (prefs) {
    if (!prefs.proactiveConversation) {
      return { suppressed: true, reason: 'Proactive suggestions paused by user.', suggestions: [] };
    }
    if (prefs.quietMode || prefs.focusMode) {
      return {
        suppressed: true,
        reason: prefs.focusMode ? 'Focus Mode is active.' : 'Quiet Mode is active.',
        suggestions: [],
      };
    }
    if (isWithinQuietHours(prefs.proactiveQuietStart, prefs.proactiveQuietEnd)) {
      return { suppressed: true, reason: 'Within user quiet hours.', suggestions: [] };
    }
  }

  const now = Date.now();
  const isBangla = prefs?.language === 'Bangla';
  const suggestions: ProactiveSuggestion[] = [];

  const overdueReminders = items.filter((it) => {
    if (!it.dueAt) return false;
    if (it.snoozedUntil) {
      const snoozeMs = Date.parse(it.snoozedUntil);
      if (Number.isFinite(snoozeMs) && snoozeMs > now) return false;
    }
    const dueMs = Date.parse(it.dueAt);
    return Number.isFinite(dueMs) && dueMs <= now + 30 * 60_000;
  });

  if (overdueReminders.length > 0) {
    const first = overdueReminders[0];
    suggestions.push({
      id: `rem-${first.id}`,
      kind: 'reminder_due',
      title: isBangla ? `রিমাইন্ডার: ${first.title}` : `Due Reminder: ${first.title}`,
      message: isBangla
        ? `"${first.title}" নির্ধারিত সময়ে পৌঁছেছে। চাইলে সম্পন্ন বা স্নুজ করতে পারেন।`
        : `"${first.title}" is due soon or overdue. Would you like to complete or snooze it?`,
      actionLabel: isBangla ? 'টাস্ক খুলুন' : 'Open Tasks',
      actionType: 'open_page',
      actionTarget: 'tasks',
      itemId: first.id,
      emotionHint: 'Gentle',
    });
  }

  const highPriorityTasks = items.filter((it) => it.itemType === 'task' && it.priority === 'high');
  if (highPriorityTasks.length > 0) {
    const task = highPriorityTasks[0];
    suggestions.push({
      id: `task-${task.id}`,
      kind: 'unfinished_task',
      title: isBangla ? 'অসমাপ্ত গুরুত্বপূর্ণ কাজ' : 'Unfinished High-Priority Task',
      message: isBangla
        ? `"${task.title}" এখনও বাকি আছে — আমি কি এটা নিয়ে এগোতে সাহায্য করবো?`
        : `"${task.title}" is still open. Want me to help break down or finish it now?`,
      actionLabel: isBangla ? 'সাহায্য নিন' : 'Assist Now',
      actionType: 'prompt',
      actionPrompt: isBangla
        ? `আমার "${task.title}" কাজটি দ্রুত শেষ করার একটি ধাপে ধাপে প্ল্যান দাও।`
        : `Help me complete my high-priority task "${task.title}" step by step.`,
      emotionHint: 'Curious',
    });
  }

  const awaitingConfirm = pendingTasks.find((t) => t.status === 'AWAITING_CONFIRMATION');
  if (awaitingConfirm) {
    suggestions.push({
      id: `auto-${awaitingConfirm.id}`,
      kind: 'workflow_followup',
      title: isBangla ? 'অনুমোদনের অপেক্ষায় ওয়ার্কফ্লো' : 'Workflow Awaiting Review',
      message: isBangla
        ? `"${awaitingConfirm.title}" আপনার চূড়ান্ত অনুমোদনের অপেক্ষায় রয়েছে।`
        : `"${awaitingConfirm.title}" is paused waiting for your confirmation.`,
      actionLabel: isBangla ? 'ডিভাইস কন্ট্রোল' : 'Review Workflow',
      actionType: 'open_page',
      actionTarget: 'mobile-control',
      emotionHint: 'Calm',
    });
  }

  if (suggestions.length === 0 && recentConvs[0]) {
    const title = recentConvs[0].title;
    suggestions.push({
      id: `conv-${recentConvs[0].id}`,
      kind: 'daily_checkin',
      title: isBangla ? 'দৈনিক ব্রিফিং প্রস্তুত' : 'Daily Check-In Ready',
      message: isBangla
        ? `আজকের অগ্রাধিকার, রিমাইন্ডার ও "${title}" নিয়ে সংক্ষিপ্ত ব্রিফিং দেখতে চান?`
        : `Ready for your daily briefing covering open tasks and "${title}"?`,
      actionLabel: isBangla ? 'ব্রিফিং শুনুন' : 'Daily Briefing',
      actionType: 'daily_briefing',
      emotionHint: 'Happy',
    });
  }

  const maxCount = prefs?.proactiveFrequency === 'Low' ? 1 : prefs?.proactiveFrequency === 'High' ? 3 : 2;
  return {
    suppressed: false,
    suggestions: suggestions.slice(0, maxCount),
  };
}

export async function buildDailyBriefing(userId: number): Promise<DailyBriefingData> {
  const [prefRows, allItems] = await Promise.all([
    db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1),
    db
      .select()
      .from(assistantItems)
      .where(eq(assistantItems.userId, userId))
      .orderBy(assistantItems.completed, desc(assistantItems.createdAt))
      .limit(50),
  ]);

  const prefs = prefRows[0];
  const isBangla = prefs?.language === 'Bangla';
  const hour = new Date().getHours();

  const greeting = isBangla
    ? hour < 12
      ? 'সুপ্রভাত! আজকের ডেইলি ব্রিফিংয়ে স্বাগতম।'
      : hour < 18
        ? 'শুভ অপরাহ্ণ! আজকের কাজের আপডেট দেখে নিন।'
        : 'শুভ সন্ধ্যা! আজকের বাকি কাজগুলোর সারসংক্ষেপ।'
    : hour < 12
      ? 'Good morning! Here is your FAIZA daily briefing.'
      : hour < 18
        ? 'Good afternoon! Here is your current daily status.'
        : 'Good evening! Here is your evening wrap-up.';

  const openItems = allItems.filter((it) => !it.completed);
  const openTasks = openItems.filter((it) => it.itemType === 'task');
  const openReminders = openItems.filter((it) => it.itemType === 'reminder');
  const completedCount = allItems.filter((it) => it.completed).length;

  const now = Date.now();
  const dueOrOverdue = openItems.filter((it) => {
    if (!it.dueAt) return false;
    const ms = Date.parse(it.dueAt);
    return Number.isFinite(ms) && ms <= now + 12 * 3600_000;
  });

  const topPriorities = openItems
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 } as Record<string, number>;
      return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
    })
    .slice(0, 4)
    .map((it) => ({
      id: it.id,
      title: it.title,
      itemType: it.itemType as 'task' | 'note' | 'reminder',
      priority: it.priority as 'low' | 'medium' | 'high',
      dueAt: it.dueAt,
      repeatRule: it.repeatRule,
    }));

  const spokenSummary = isBangla
    ? `${greeting} আপনার ${openTasks.length}টি অসমাপ্ত কাজ এবং ${openReminders.length}টি রিমাইন্ডার রয়েছে।${
        topPriorities[0] ? ` সবচেয়ে জরুরি হলো: ${topPriorities[0].title}।` : ' আজকের সব কাজ নিয়ন্ত্রণে আছে।'
      }`
    : `${greeting} You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and ${openReminders.length} upcoming reminder${openReminders.length === 1 ? '' : 's'}.${
        topPriorities[0] ? ` Top priority: ${topPriorities[0].title}.` : ' Everything looks clear right now.'
      }`;

  return {
    greeting,
    openTasksCount: openTasks.length,
    openRemindersCount: openReminders.length,
    dueSoonCount: dueOrOverdue.length,
    completedCount,
    topPriorities,
    spokenSummary,
    generatedAt: new Date().toISOString(),
  };
}
