import type {
  CurrencyCode,
  Expense,
  SavingsGoal,
  WeeklyCheckIn,
  WeeklyReminderConfig,
} from '../types/finance';
import {
  computeCategoryTotals,
  detectRecurringLeaks,
  getPrevWeekExpenses,
  getSavedInRange,
  getThisWeekExpenses,
  getTotalWeeklyGoalTarget,
  sumExpenses,
} from './analytics';
import { getCategoryMeta } from './categories';
import { formatMoney } from './currency';
import {
  DAY_NAMES,
  ICS_DAYS,
  formatTime12h,
  getNextWeeklyOccurrence,
  getWeekEnd,
  getWeekStart,
} from './dateUtils';

export function buildWeeklyCheckIn(params: {
  expenses: Expense[];
  goals: SavingsGoal[];
  currency: CurrencyCode;
  weeklyBudget: number;
  smallThreshold: number;
  now?: Date;
}): WeeklyCheckIn {
  const now = params.now ?? new Date();
  const weekStart = getWeekStart(now);
  const weekEnd = getWeekEnd(weekStart);

  const thisWeek = getThisWeekExpenses(params.expenses, now);
  const prevWeek = getPrevWeekExpenses(params.expenses, now);
  const totalSpent = sumExpenses(thisWeek);
  const prevWeekSpent = sumExpenses(prevWeek);
  const smallItems = thisWeek.filter((e) => e.amount <= params.smallThreshold);
  const smallSpent = sumExpenses(smallItems);
  const catTotals = computeCategoryTotals(thisWeek);
  const topCat = catTotals[0] ?? null;

  const leaks = detectRecurringLeaks(params.expenses, params.smallThreshold, now);
  const recurringWeeklyEstimate = leaks.reduce((sum, l) => sum + l.weeklyEstimate, 0);
  const savedThisWeek = getSavedInRange(params.goals, weekStart, weekEnd);
  const weeklyGoalTarget = getTotalWeeklyGoalTarget(params.goals, now);

  let tip: string;
  if (totalSpent > params.weeklyBudget) {
    const over = formatMoney(totalSpent - params.weeklyBudget, params.currency);
    tip = leaks[0]
      ? `You're ${over} over budget. Trimming "${leaks[0].label}" saves ~${formatMoney(leaks[0].weeklyEstimate, params.currency)}/week.`
      : `You're ${over} over budget this week. Try setting a no-spend day tomorrow!`;
  } else if (smallItems.length >= 4) {
    tip = `${smallItems.length} small purchases added up to ${formatMoney(smallSpent, params.currency)} this week. Batching snacks/drinks or skipping 2 runs keeps that cash in your goals.`;
  } else if (weeklyGoalTarget > 0 && savedThisWeek < weeklyGoalTarget) {
    const gap = formatMoney(weeklyGoalTarget - savedThisWeek, params.currency);
    tip = `Deposit ${gap} more this week to stay right on schedule for your active savings goals.`;
  } else if (weeklyGoalTarget > 0) {
    tip = `Awesome habit! You hit your weekly savings pace of ${formatMoney(weeklyGoalTarget, params.currency)} and stayed within budget.`;
  } else {
    tip = topCat
      ? `Top category was ${getCategoryMeta(topCat.category).label} (${formatMoney(topCat.total, params.currency)}). Set a savings goal to turn spare budget into progress!`
      : 'Start logging small daily expenses so Saveefiy can catch recurring leaks early.';
  }

  return {
    id: `checkin-${weekStart}-${now.getTime()}`,
    weekStart,
    weekEnd,
    createdAt: now.toISOString(),
    totalSpent,
    prevWeekSpent,
    budget: params.weeklyBudget,
    smallSpent,
    smallCount: smallItems.length,
    recurringWeeklyEstimate,
    topCategory: topCat ? topCat.category : null,
    topCategoryAmount: topCat ? topCat.total : 0,
    savedThisWeek,
    weeklyGoalTarget,
    tip,
  };
}

/**
 * Checks whether a weekly reminder check-in is due right now.
 * Returns true if reminders are enabled, not snoozed, today is at/after the scheduled time
 * on the reminder day of week (or we passed it this week without sending yet), and we
 * haven't already sent a check-in for the current week.
 */
export function isWeeklyCheckInDue(
  config: WeeklyReminderConfig,
  now: Date = new Date(),
): boolean {
  if (!config.enabled) return false;
  if (config.snoozedUntil && new Date(config.snoozedUntil).getTime() > now.getTime()) {
    return false;
  }

  const currentWeekKey = getWeekStart(now);
  if (config.lastCheckInWeekKey === currentWeekKey) return false;

  const [hRaw, mRaw] = config.time.split(':');
  const hour = Number.parseInt(hRaw ?? '19', 10) || 19;
  const minute = Number.parseInt(mRaw ?? '0', 10) || 0;

  // Convert JS day (0=Sun..6=Sat) to Monday-first offset (0=Mon..6=Sun)
  const toMonIndex = (d: number) => (d === 0 ? 6 : d - 1);
  const nowMonIdx = toMonIndex(now.getDay());
  const scheduledMonIdx = toMonIndex(config.dayOfWeek);

  if (nowMonIdx > scheduledMonIdx) return true;
  if (nowMonIdx < scheduledMonIdx) return false;

  const scheduledToday = new Date(now);
  scheduledToday.setHours(hour, minute, 0, 0);
  return now.getTime() >= scheduledToday.getTime();
}

export function getNotificationSupport(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      icon: './favicon.svg',
      tag: 'saveefiy-weekly-reminder',
    });
    return true;
  } catch {
    return false;
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsLocalDateTime(dt: Date): string {
  return (
    `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}` +
    `T${pad2(dt.getHours())}${pad2(dt.getMinutes())}00`
  );
}

/** Generates a standards-compliant weekly recurring .ics calendar reminder. */
export function buildWeeklyReminderIcs(
  config: WeeklyReminderConfig,
  now: Date = new Date(),
): string {
  const firstStart = getNextWeeklyOccurrence(config.dayOfWeek, config.time, now);
  const firstEnd = new Date(firstStart.getTime() + 15 * 60_000);
  const byDay = ICS_DAYS[config.dayOfWeek] ?? 'SU';
  const dayLabel = DAY_NAMES[config.dayOfWeek] ?? 'Sunday';
  const timeLabel = formatTime12h(config.time);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Saveefiy//Weekly Savings Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:saveefiy-weekly-${firstStart.getTime()}@saveefiy.local`,
    `DTSTAMP:${formatIcsLocalDateTime(now)}`,
    `DTSTART:${formatIcsLocalDateTime(firstStart)}`,
    `DTEND:${formatIcsLocalDateTime(firstEnd)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    'SUMMARY:Saveefiy Weekly Expense & Savings Check-In',
    `DESCRIPTION:Review small recurring expenses, categorize new spends, and log this week's savings goal deposit. Scheduled every ${dayLabel} at ${timeLabel}.`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your weekly Saveefiy savings check-in!',
    'TRIGGER:-PT5M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function downloadIcsFile(content: string, filename = 'saveefiy-weekly-reminder.ics'): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
