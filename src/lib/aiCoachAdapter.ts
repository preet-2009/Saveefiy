import type { AiCoachConfig, CurrencyCode, Expense, SavingsGoal } from '../types/finance';
import { computeCategoryTotals, detectRecurringLeaks, getGoalMetrics, getThisWeekExpenses, sumExpenses } from './analytics';
import { getCategoryMeta } from './categories';
import { formatMoney } from './currency';

/**
 * Optional, provider-agnostic AI Coach adapter.
 * Strictly disabled by default when no endpoint is supplied.
 * API keys live strictly in runtime memory (never hardcoded, logged, or persisted).
 */
export async function askOptionalAiCoach(params: {
  config: AiCoachConfig;
  question: string;
  expenses: Expense[];
  goals: SavingsGoal[];
  currency: CurrencyCode;
  weeklyBudget: number;
  smallThreshold: number;
}): Promise<string> {
  const { config, question, expenses, goals, currency, weeklyBudget, smallThreshold } = params;
  if (!config.enabled || !config.endpoint.trim()) {
    throw new Error('Optional AI Coach is not configured.');
  }

  const thisWeek = getThisWeekExpenses(expenses);
  const weekTotal = sumExpenses(thisWeek);
  const catSummary = computeCategoryTotals(thisWeek)
    .slice(0, 5)
    .map((c) => `${getCategoryMeta(c.category).label}: ${formatMoney(c.total, currency)}`);
  const leaks = detectRecurringLeaks(expenses, smallThreshold)
    .slice(0, 4)
    .map((l) => `${l.label} (${formatMoney(l.monthlyEstimate, currency)}/mo)`);
  const goalSummary = goals.map((g) => {
    const m = getGoalMetrics(g);
    return `${g.name}: ${formatMoney(g.savedAmount, currency)}/${formatMoney(g.targetAmount, currency)} (${Math.round(m.progressPct)}%, needs ${formatMoney(m.weeklyNeeded, currency)}/wk)`;
  });

  const systemPrompt = [
    'You are Saveefiy, a friendly, practical student finance coach.',
    'Help students cut small recurring expenses, build weekly savings habits, and hit realistic goals.',
    'Keep answers concise (2–4 sentences), encouraging, and strictly grounded in the provided numbers.',
  ].join(' ');

  const context = JSON.stringify({
    currency,
    weeklyBudget,
    spentThisWeek: weekTotal,
    topCategoriesThisWeek: catSummary,
    recurringLeaks: leaks,
    savingsGoals: goalSummary,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const response = await fetch(config.endpoint.trim(), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model.trim() || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Student summary: ${context}\n\nMessage: ${question}` },
      ],
      temperature: 0.35,
      max_tokens: 220,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI Coach endpoint returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    reply?: string;
    answer?: string;
  };
  const content = data.choices?.[0]?.message?.content ?? data.reply ?? data.answer;
  if (!content) {
    throw new Error('Endpoint responded without a readable message.');
  }
  return content.trim();
}
