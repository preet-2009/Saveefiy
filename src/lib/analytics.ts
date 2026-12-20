import type {
  CategoryTotal,
  Expense,
  ExpenseCategory,
  HeatmapDay,
  RecurringFrequency,
  RecurringLeak,
  SavingsGoal,
  WeeklyTrendPoint,
} from '../types/finance';
import { addDays, daysBetween, formatShortDate, getWeekEnd, getWeekStart, toLocalDateStr } from './dateUtils';
import { normalizeMerchantKey } from './categories';

export function frequencyToWeeklyFactor(freq: RecurringFrequency | undefined): number {
  if (freq === 'daily') return 7;
  if (freq === 'weekly') return 1;
  return 12 / 52; // monthly -> weekly
}

export function frequencyToMonthlyFactor(freq: RecurringFrequency | undefined): number {
  if (freq === 'daily') return 30;
  if (freq === 'weekly') return 52 / 12;
  return 1;
}

export function filterExpensesInRange(expenses: Expense[], start: string, end: string): Expense[] {
  return expenses.filter((e) => e.date >= start && e.date <= end);
}

export function getThisWeekExpenses(expenses: Expense[], now: Date = new Date()): Expense[] {
  const start = getWeekStart(now);
  const end = getWeekEnd(start);
  return filterExpensesInRange(expenses, start, end);
}

export function getPrevWeekExpenses(expenses: Expense[], now: Date = new Date()): Expense[] {
  const thisStart = getWeekStart(now);
  const prevStart = addDays(thisStart, -7);
  const prevEnd = getWeekEnd(prevStart);
  return filterExpensesInRange(expenses, prevStart, prevEnd);
}

export function getLastNDaysExpenses(expenses: Expense[], days: number, now: Date = new Date()): Expense[] {
  const end = toLocalDateStr(now);
  const start = addDays(end, -(days - 1));
  return filterExpensesInRange(expenses, start, end);
}

export function sumExpenses(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function computeCategoryTotals(expenses: Expense[]): CategoryTotal[] {
  const grandTotal = sumExpenses(expenses);
  const bucket = new Map<ExpenseCategory, { total: number; count: number }>();

  for (const e of expenses) {
    const prev = bucket.get(e.category) ?? { total: 0, count: 0 };
    bucket.set(e.category, { total: prev.total + e.amount, count: prev.count + 1 });
  }

  return Array.from(bucket.entries())
    .map(([category, data]) => ({
      category,
      total: data.total,
      count: data.count,
      percent: grandTotal > 0 ? (data.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeWeeklyTrend(
  expenses: Expense[],
  smallThreshold: number,
  weeksCount = 5,
  now: Date = new Date(),
): WeeklyTrendPoint[] {
  const currentStart = getWeekStart(now);
  const points: WeeklyTrendPoint[] = [];

  for (let i = weeksCount - 1; i >= 0; i -= 1) {
    const weekStart = addDays(currentStart, -7 * i);
    const weekEnd = getWeekEnd(weekStart);
    const items = filterExpensesInRange(expenses, weekStart, weekEnd);
    let smallTotal = 0;
    let largeTotal = 0;
    let recurringTotal = 0;
    for (const item of items) {
      if (item.amount <= smallThreshold) smallTotal += item.amount;
      else largeTotal += item.amount;
      if (item.recurring) recurringTotal += item.amount;
    }
    points.push({
      weekStart,
      label: i === 0 ? 'This wk' : formatShortDate(weekStart),
      total: smallTotal + largeTotal,
      smallTotal,
      largeTotal,
      recurringTotal,
    });
  }

  return points;
}

/**
 * Detects BOTH explicitly recurring subscriptions AND repeated small habit expenses
 * (e.g., iced coffee appearing >= 2 times in the last 30 days).
 */
export function detectRecurringLeaks(
  expenses: Expense[],
  smallThreshold: number,
  now: Date = new Date(),
): RecurringLeak[] {
  const leaks: RecurringLeak[] = [];
  const seenSubKeys = new Set<string>();

  // 1. Explicit recurring expenses (deduplicate by normalized merchant key, pick latest).
  const recurringItems = [...expenses]
    .filter((e) => e.recurring)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const item of recurringItems) {
    const key = `sub:${normalizeMerchantKey(item.title) || item.id}`;
    if (seenSubKeys.has(key)) continue;
    seenSubKeys.add(key);

    const freq: RecurringFrequency = item.frequency ?? 'monthly';
    const weeklyEstimate = item.amount * frequencyToWeeklyFactor(freq);
    const monthlyEstimate = item.amount * frequencyToMonthlyFactor(freq);
    leaks.push({
      key,
      label: item.title,
      category: item.category,
      kind: 'subscription',
      count: recurringItems.filter((r) => `sub:${normalizeMerchantKey(r.title) || r.id}` === key).length,
      averageAmount: item.amount,
      weeklyEstimate,
      monthlyEstimate,
      annualEstimate: monthlyEstimate * 12,
      frequencyLabel: freq === 'daily' ? 'Daily' : freq === 'weekly' ? 'Weekly' : 'Monthly',
    });
  }

  // 2. Repeated small non-recurring expenses over the past 30 days.
  const recent = getLastNDaysExpenses(expenses, 30, now).filter(
    (e) => !e.recurring && e.amount <= smallThreshold,
  );

  const habitMap = new Map<string, Expense[]>();
  for (const item of recent) {
    const norm = normalizeMerchantKey(item.title);
    if (!norm) continue;
    const list = habitMap.get(norm) ?? [];
    list.push(item);
    habitMap.set(norm, list);
  }

  for (const [norm, items] of habitMap.entries()) {
    if (items.length < 2) continue;
    const avg = sumExpenses(items) / items.length;
    const sample = items[0];
    if (!sample) continue;
    const monthlyEstimate = sumExpenses(items); // total in last 30 days
    const weeklyEstimate = monthlyEstimate / (30 / 7);
    const freqPerWeek = Math.max(0.5, items.length / (30 / 7));

    leaks.push({
      key: `habit:${norm}`,
      label: sample.title,
      category: sample.category,
      kind: 'habit',
      count: items.length,
      averageAmount: avg,
      weeklyEstimate,
      monthlyEstimate,
      annualEstimate: monthlyEstimate * 12,
      frequencyLabel: `~${freqPerWeek < 1 ? freqPerWeek.toFixed(1) : Math.round(freqPerWeek)}× / week`,
    });
  }

  return leaks.sort((a, b) => b.monthlyEstimate - a.monthlyEstimate);
}

export function getGoalMetrics(goal: SavingsGoal, now: Date = new Date()) {
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const progressPct =
    goal.targetAmount > 0 ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100) : 100;
  const today = toLocalDateStr(now);
  const daysLeft = Math.max(1, daysBetween(today, goal.targetDate));
  const weeksLeft = Math.max(1, Math.ceil(daysLeft / 7));
  const weeklyNeeded = remaining / weeksLeft;
  const dailyNeeded = remaining / daysLeft;
  const isOverdue = daysBetween(today, goal.targetDate) < 0 && remaining > 0;
  const isComplete = goal.savedAmount >= goal.targetAmount;

  return {
    remaining,
    progressPct,
    daysLeft,
    weeksLeft,
    weeklyNeeded,
    dailyNeeded,
    isOverdue,
    isComplete,
  };
}

export function getTotalWeeklyGoalTarget(goals: SavingsGoal[], now: Date = new Date()): number {
  return goals.reduce((sum, g) => {
    const m = getGoalMetrics(g, now);
    return sum + (m.isComplete ? 0 : m.weeklyNeeded);
  }, 0);
}

export function getSavedInRange(goals: SavingsGoal[], start: string, end: string): number {
  let total = 0;
  for (const g of goals) {
    for (const c of g.contributions) {
      if (c.date >= start && c.date <= end) {
        total += c.amount;
      }
    }
  }
  return total;
}

/** Counts consecutive weeks (ending with this week or last week) that have at least one savings deposit. */
export function computeSavingsStreakWeeks(goals: SavingsGoal[], now: Date = new Date()): number {
  const savedWeeks = new Set<string>();
  for (const g of goals) {
    for (const c of g.contributions) {
      if (c.amount > 0) savedWeeks.add(getWeekStart(c.date));
    }
  }
  if (savedWeeks.size === 0) return 0;

  let cursor = getWeekStart(now);
  if (!savedWeeks.has(cursor)) {
    cursor = addDays(cursor, -7);
    if (!savedWeeks.has(cursor)) return 0;
  }

  let streak = 0;
  while (savedWeeks.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

/** Projects how many weeks earlier a goal completes when trimming extraWeeklySavings. */
export function simulateGoalAcceleration(
  goal: SavingsGoal,
  extraWeeklySavings: number,
  now: Date = new Date(),
): { baseWeeks: number; acceleratedWeeks: number; weeksSaved: number } {
  const m = getGoalMetrics(goal, now);
  if (m.remaining <= 0) {
    return { baseWeeks: 0, acceleratedWeeks: 0, weeksSaved: 0 };
  }
  const baseWeekly = Math.max(m.weeklyNeeded, 0.01);
  const baseWeeks = m.weeksLeft;
  const newWeekly = baseWeekly + Math.max(0, extraWeeklySavings);
  const acceleratedWeeks = Math.max(1, Math.ceil(m.remaining / newWeekly));
  return {
    baseWeeks,
    acceleratedWeeks,
    weeksSaved: Math.max(0, baseWeeks - acceleratedWeeks),
  };
}

/**
 * Builds an 84-day (12-week, Monday-aligned) activity heatmap for No-Spend & Savings discipline.
 * Levels:
 *  0 = future day (not yet reached)
 *  1 = spent over daily budget pace
 *  2 = spent within daily budget pace
 *  3 = no-spend day (zero spent!)
 *  4 = savings deposit day (glowing snow white!)
 */
export function computeActivityHeatmap(
  expenses: Expense[],
  goals: SavingsGoal[],
  weeklyBudget: number,
  weeks = 12,
  now: Date = new Date(),
): {
  days: HeatmapDay[];
  noSpendLast30: number;
  savingsDaysLast30: number;
  disciplineStreakDays: number;
} {
  const todayStr = toLocalDateStr(now);
  const currentWeekStart = getWeekStart(now);
  const startDate = addDays(currentWeekStart, -(weeks - 1) * 7);
  const totalDays = weeks * 7;
  const dailyPace = weeklyBudget / 7;

  const spentMap = new Map<string, { total: number; count: number }>();
  for (const e of expenses) {
    const prev = spentMap.get(e.date) ?? { total: 0, count: 0 };
    spentMap.set(e.date, { total: prev.total + e.amount, count: prev.count + 1 });
  }

  const savedMap = new Map<string, number>();
  for (const g of goals) {
    for (const c of g.contributions) {
      if (c.amount > 0) {
        savedMap.set(c.date, (savedMap.get(c.date) ?? 0) + c.amount);
      }
    }
  }

  const days: HeatmapDay[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    const date = addDays(startDate, i);
    const isFuture = date > todayStr;
    const spendEntry = spentMap.get(date) ?? { total: 0, count: 0 };
    const saved = savedMap.get(date) ?? 0;
    const isNoSpend = !isFuture && spendEntry.total === 0;
    const isOverDailyPace = !isFuture && dailyPace > 0 && spendEntry.total > dailyPace;

    let level: HeatmapDay['level'] = 0;
    if (!isFuture) {
      if (saved > 0) level = 4;
      else if (isNoSpend) level = 3;
      else if (isOverDailyPace) level = 1;
      else level = 2;
    }

    days.push({
      date,
      spent: spendEntry.total,
      saved,
      expenseCount: spendEntry.count,
      isNoSpend,
      isOverDailyPace,
      isFuture,
      level,
    });
  }

  const cutoff30 = addDays(todayStr, -29);
  let noSpendLast30 = 0;
  let savingsDaysLast30 = 0;
  for (const d of days) {
    if (!d.isFuture && d.date >= cutoff30) {
      if (d.isNoSpend) noSpendLast30 += 1;
      if (d.saved > 0) savingsDaysLast30 += 1;
    }
  }

  // Consecutive days ending today (or yesterday) that were either no-spend or had a savings deposit
  let disciplineStreakDays = 0;
  const byDate = new Map(days.map((d) => [d.date, d]));
  let cursor = todayStr;
  const todayEntry = byDate.get(cursor);
  if (todayEntry && !todayEntry.isNoSpend && todayEntry.saved <= 0) {
    cursor = addDays(cursor, -1);
  }
  while (true) {
    const entry = byDate.get(cursor);
    if (!entry || entry.isFuture) break;
    if (entry.isNoSpend || entry.saved > 0) {
      disciplineStreakDays += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  return { days, noSpendLast30, savingsDaysLast30, disciplineStreakDays };
}
