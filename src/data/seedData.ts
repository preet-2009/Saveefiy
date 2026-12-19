import type { ChatMessage, CurrencyCode, Expense, SavingsGoal, WeeklyReminderConfig } from '../types/finance';
import { addDays, toLocalDateStr } from '../lib/dateUtils';

interface SeedData {
  expenses: Expense[];
  goals: SavingsGoal[];
  messages: ChatMessage[];
  reminder: WeeklyReminderConfig;
}

function scaleAmount(inr: number, currency: CurrencyCode): number {
  if (currency === 'INR') return inr;
  const raw = inr / 25;
  if (raw < 1) return 1;
  return Math.round(raw * 2) / 2;
}

export function createSeedData(currency: CurrencyCode = 'INR', now: Date = new Date()): SeedData {
  const today = toLocalDateStr(now);

  const rawExpenses: Array<{
    title: string;
    inr: number;
    category: Expense['category'];
    daysAgo: number;
    recurring?: boolean;
    frequency?: Expense['frequency'];
  }> = [
    // Current week (past 0-5 days)
    { title: 'Iced Coffee', inr: 140, category: 'food_drinks', daysAgo: 0 },
    { title: 'Auto to College', inr: 45, category: 'transport', daysAgo: 0 },
    { title: 'Chai & Samosa', inr: 55, category: 'food_drinks', daysAgo: 1 },
    { title: 'Xerox & Lab Prints', inr: 60, category: 'study', daysAgo: 1 },
    { title: 'Swiggy Late-Night Pizza', inr: 290, category: 'food_drinks', daysAgo: 2 },
    { title: 'Iced Coffee', inr: 140, category: 'food_drinks', daysAgo: 3 },
    { title: 'Metro Card Top-Up', inr: 200, category: 'transport', daysAgo: 3 },
    { title: 'Spotify Student', inr: 59, category: 'subscriptions', daysAgo: 4, recurring: true, frequency: 'monthly' },
    // Week -1
    { title: 'Chai & Samosa', inr: 55, category: 'food_drinks', daysAgo: 7 },
    { title: 'Iced Coffee', inr: 140, category: 'food_drinks', daysAgo: 8 },
    { title: 'Netflix Split Plan', inr: 199, category: 'subscriptions', daysAgo: 9, recurring: true, frequency: 'monthly' },
    { title: 'Movie Night Ticket', inr: 260, category: 'entertainment', daysAgo: 10 },
    { title: 'Mobile Recharge', inr: 299, category: 'bills', daysAgo: 11, recurring: true, frequency: 'monthly' },
    { title: 'Notebooks Pack', inr: 180, category: 'study', daysAgo: 12 },
    // Week -2
    { title: 'Chai & Samosa', inr: 55, category: 'food_drinks', daysAgo: 15 },
    { title: 'Iced Coffee', inr: 140, category: 'food_drinks', daysAgo: 16 },
    { title: 'Auto to College', inr: 45, category: 'transport', daysAgo: 17 },
    { title: 'Hostel Wi-Fi Share', inr: 350, category: 'bills', daysAgo: 18, recurring: true, frequency: 'monthly' },
    { title: 'Graphic Tee', inr: 499, category: 'shopping', daysAgo: 19 },
    // Week -3
    { title: 'Iced Coffee', inr: 140, category: 'food_drinks', daysAgo: 22 },
    { title: 'Gym Membership', inr: 600, category: 'health', daysAgo: 24, recurring: true, frequency: 'monthly' },
    { title: 'Chai & Samosa', inr: 55, category: 'food_drinks', daysAgo: 25 },
    { title: 'College Hoodie', inr: 899, category: 'shopping', daysAgo: 26 },
  ];

  const expenses: Expense[] = rawExpenses.map((e, idx) => ({
    id: `sample-${idx + 1}`,
    title: e.title,
    amount: scaleAmount(e.inr, currency),
    category: e.category,
    date: addDays(today, -e.daysAgo),
    recurring: Boolean(e.recurring),
    frequency: e.frequency,
    createdAt: new Date(now.getTime() - (rawExpenses.length - idx) * 60_000).toISOString(),
    source: 'sample',
  }));

  const goals: SavingsGoal[] = [
    {
      id: 'goal-headphones',
      name: 'Wireless Headphones',
      targetAmount: scaleAmount(3500, currency),
      savedAmount: scaleAmount(1100, currency),
      targetDate: addDays(today, 49),
      createdAt: addDays(today, -20) + 'T10:00:00.000Z',
      contributions: [
        { id: 'c-1', amount: scaleAmount(350, currency), date: addDays(today, -14), note: 'Skipped eating out' },
        { id: 'c-2', amount: scaleAmount(400, currency), date: addDays(today, -7), note: 'Weekly savings' },
        { id: 'c-3', amount: scaleAmount(350, currency), date: addDays(today, -1), note: 'Saved coffee money' },
      ],
    },
    {
      id: 'goal-trip',
      name: 'Weekend Class Trip',
      targetAmount: scaleAmount(5000, currency),
      savedAmount: scaleAmount(1250, currency),
      targetDate: addDays(today, 70),
      createdAt: addDays(today, -12) + 'T10:00:00.000Z',
      contributions: [
        { id: 'c-4', amount: scaleAmount(750, currency), date: addDays(today, -10), note: 'Pocket money set aside' },
        { id: 'c-5', amount: scaleAmount(500, currency), date: addDays(today, -3), note: 'Tutoring gig' },
      ],
    },
  ];

  const messages: ChatMessage[] = [];

  const reminder: WeeklyReminderConfig = {
    enabled: true,
    dayOfWeek: 0, // Sunday
    time: '19:00',
    browserNotifications: false,
  };

  return { expenses, goals, messages, reminder };
}
