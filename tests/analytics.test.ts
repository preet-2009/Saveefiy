import { describe, expect, it } from 'vitest';
import {
  computeActivityHeatmap,
  computeCategoryTotals,
  computeSavingsStreakWeeks,
  detectRecurringLeaks,
  getGoalMetrics,
  simulateGoalAcceleration,
} from '../src/lib/analytics';
import type { Expense, SavingsGoal } from '../src/types/finance';

const NOW = new Date(2026, 11, 19, 18, 0, 0, 0); // 2026-12-19

describe('analytics', () => {
  const sampleExpenses: Expense[] = [
    {
      id: '1',
      title: 'Iced Coffee',
      amount: 140,
      category: 'food_drinks',
      date: '2026-12-19',
      recurring: false,
      createdAt: NOW.toISOString(),
      source: 'chat',
    },
    {
      id: '2',
      title: 'Iced Coffee',
      amount: 140,
      category: 'food_drinks',
      date: '2026-12-15',
      recurring: false,
      createdAt: NOW.toISOString(),
      source: 'chat',
    },
    {
      id: '3',
      title: 'Spotify Student',
      amount: 59,
      category: 'subscriptions',
      date: '2026-12-10',
      recurring: true,
      frequency: 'monthly',
      createdAt: NOW.toISOString(),
      source: 'chat',
    },
    {
      id: '4',
      title: 'College Hoodie',
      amount: 900,
      category: 'shopping',
      date: '2026-12-08',
      recurring: false,
      createdAt: NOW.toISOString(),
      source: 'chat',
    },
  ];

  it('computes sorted category percentages summing to 100', () => {
    const totals = computeCategoryTotals(sampleExpenses);
    expect(totals[0]?.category).toBe('shopping');
    const sumPct = totals.reduce((s, c) => s + c.percent, 0);
    expect(Math.round(sumPct)).toBe(100);
  });

  it('detects both explicit subscriptions and repeated small habits', () => {
    const leaks = detectRecurringLeaks(sampleExpenses, 200, NOW);
    expect(leaks.some((l) => l.kind === 'subscription' && l.label === 'Spotify Student')).toBe(true);
    expect(leaks.some((l) => l.kind === 'habit' && l.label === 'Iced Coffee' && l.count === 2)).toBe(true);
  });

  it('calculates goal pace and leak-cutting acceleration', () => {
    const goal: SavingsGoal = {
      id: 'g1',
      name: 'Headphones',
      targetAmount: 3000,
      savedAmount: 1000,
      targetDate: '2027-02-27', // 70 days = 10 weeks from Dec 19
      createdAt: NOW.toISOString(),
      contributions: [],
    };
    const m = getGoalMetrics(goal, NOW);
    expect(m.remaining).toBe(2000);
    expect(m.weeksLeft).toBe(10);
    expect(m.weeklyNeeded).toBe(200);

    const accel = simulateGoalAcceleration(goal, 200, NOW);
    expect(accel.acceleratedWeeks).toBe(5);
    expect(accel.weeksSaved).toBe(5);
  });

  it('counts consecutive weekly savings streak', () => {
    const goals: SavingsGoal[] = [
      {
        id: 'g1',
        name: 'Trip',
        targetAmount: 2000,
        savedAmount: 600,
        targetDate: '2027-03-01',
        createdAt: NOW.toISOString(),
        contributions: [
          { id: 'c1', amount: 200, date: '2026-12-18' }, // current week
          { id: 'c2', amount: 200, date: '2026-12-10' }, // prev week
          { id: 'c3', amount: 200, date: '2026-12-02' }, // 2 weeks ago
        ],
      },
    ];
    expect(computeSavingsStreakWeeks(goals, NOW)).toBe(3);
  });

  it('builds a 12-week no-spend & savings heatmap accurately', () => {
    const goals: SavingsGoal[] = [
      {
        id: 'g1',
        name: 'Trip',
        targetAmount: 2000,
        savedAmount: 300,
        targetDate: '2027-03-01',
        createdAt: NOW.toISOString(),
        contributions: [{ id: 'c1', amount: 300, date: '2026-12-19' }],
      },
    ];
    const hm = computeActivityHeatmap(sampleExpenses, goals, 1400, 12, NOW);
    expect(hm.days).toHaveLength(84);
    const todayCell = hm.days.find((d) => d.date === '2026-12-19');
    expect(todayCell?.level).toBe(4); // saved day
    expect(todayCell?.saved).toBe(300);
    const noSpendCell = hm.days.find((d) => d.date === '2026-12-18');
    expect(noSpendCell?.isNoSpend).toBe(true);
    expect(noSpendCell?.level).toBe(3);
    expect(hm.noSpendLast30).toBeGreaterThan(20);
    expect(hm.savingsDaysLast30).toBe(1);
  });
});
