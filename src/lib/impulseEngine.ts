import type {
  CurrencyCode,
  CustomCategoryRule,
  Expense,
  ImpulseCheckData,
  SavingsGoal,
} from '../types/finance';
import { getGoalMetrics, getThisWeekExpenses, sumExpenses } from './analytics';
import { categorizeExpense } from './categories';
import { formatMoney } from './currency';

export function evaluateImpulsePurchase(params: {
  itemName: string;
  amount: number;
  expenses: Expense[];
  goals: SavingsGoal[];
  weeklyBudget: number;
  currency: CurrencyCode;
  customRules: CustomCategoryRule[];
  now?: Date;
}): { check: ImpulseCheckData; summary: string } {
  const now = params.now ?? new Date();
  const thisWeek = getThisWeekExpenses(params.expenses, now);
  const weeklySpentBefore = sumExpenses(thisWeek);
  const afterTotal = weeklySpentBefore + params.amount;
  const weeklyRemainingAfter = params.weeklyBudget - afterTotal;
  const overBudgetBy = Math.max(0, afterTotal - params.weeklyBudget);

  const activeGoal =
    params.goals.find((g) => g.savedAmount < g.targetAmount) ?? params.goals[0] ?? undefined;
  const goalMetrics = activeGoal ? getGoalMetrics(activeGoal, now) : null;
  const delayWeeks =
    goalMetrics && goalMetrics.weeklyNeeded > 0
      ? Math.round((params.amount / goalMetrics.weeklyNeeded) * 10) / 10
      : 0;
  const goalPctIfSaved =
    activeGoal && activeGoal.targetAmount > 0
      ? Math.min(100, Math.round((params.amount / activeGoal.targetAmount) * 100))
      : 0;

  let verdict: ImpulseCheckData['verdict'] = 'safe';
  if (overBudgetBy > 0 || delayWeeks >= 1.5 || params.amount >= params.weeklyBudget * 0.55) {
    verdict = 'hold_off';
  } else if (weeklyRemainingAfter < params.weeklyBudget * 0.2 || delayWeeks >= 0.6) {
    verdict = 'caution';
  }

  const category = categorizeExpense(params.itemName, params.customRules).category;

  const check: ImpulseCheckData = {
    id: `impulse-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    itemName: params.itemName,
    amount: params.amount,
    category,
    verdict,
    weeklySpentBefore,
    weeklyRemainingAfter,
    overBudgetBy,
    primaryGoalId: activeGoal?.id,
    primaryGoalName: activeGoal?.name,
    goalPctIfSaved,
    delayWeeks,
    status: 'pending',
  };

  const moneyAmt = formatMoney(params.amount, params.currency);
  let summary: string;

  if (verdict === 'hold_off') {
    const budgetPart =
      overBudgetBy > 0
        ? `It pushes you **${formatMoney(overBudgetBy, params.currency)} over** this week's budget.`
        : `That eats **${Math.round((params.amount / Math.max(params.weeklyBudget, 1)) * 100)}%** of your weekly budget.`;
    const goalPart = activeGoal
      ? ` Skipping it instead funds **${goalPctIfSaved}%** of **${activeGoal.name}** (or avoids a **${delayWeeks}w** delay).`
      : '';
    summary = `**Impulse Shield says: Hold Off on ${params.itemName} (${moneyAmt}).** ${budgetPart}${goalPart}`;
  } else if (verdict === 'caution') {
    const goalPart = activeGoal
      ? ` That equals **${delayWeeks} week${delayWeeks === 1 ? '' : 's'}** of progress toward **${activeGoal.name}**.`
      : '';
    summary = `**Pause & check:** **${params.itemName} (${moneyAmt})** still fits this week with **${formatMoney(weeklyRemainingAfter, params.currency)}** left, though it's tight.${goalPart}`;
  } else {
    summary = `**Green light** if you really need it — **${params.itemName} (${moneyAmt})** leaves **${formatMoney(weeklyRemainingAfter, params.currency)}** in your weekly budget.`;
  }

  return { check, summary };
}
