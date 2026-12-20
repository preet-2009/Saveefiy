import { describe, expect, it } from 'vitest';
import { processChatMessage, type ChatContext } from '../src/lib/chatEngine';

const NOW = new Date(2026, 11, 19, 18, 0, 0, 0);

function baseCtx(overrides: Partial<ChatContext> = {}): ChatContext {
  return {
    expenses: [],
    goals: [],
    currency: 'INR',
    weeklyBudget: 1800,
    smallThreshold: 200,
    reminder: {
      enabled: true,
      dayOfWeek: 0,
      time: '19:00',
      browserNotifications: false,
    },
    customRules: [],
    now: NOW,
    ...overrides,
  };
}

describe('processChatMessage', () => {
  it('logs and auto-categorizes multiple expenses from one message', () => {
    const res = processChatMessage('chai 25, auto 45 and xerox 30', baseCtx());
    expect(res.actions[0]?.type).toBe('add_expenses');
    if (res.actions[0]?.type !== 'add_expenses') return;
    const list = res.actions[0].expenses;
    expect(list).toHaveLength(3);
    expect(list[0]?.category).toBe('food_drinks');
    expect(list[1]?.category).toBe('transport');
    expect(list[2]?.category).toBe('study');
  });

  it('flags recurring monthly subscriptions automatically', () => {
    const res = processChatMessage('Paid 199 monthly for Netflix', baseCtx());
    expect(res.actions[0]?.type).toBe('add_expenses');
    if (res.actions[0]?.type !== 'add_expenses') return;
    const item = res.actions[0].expenses[0];
    expect(item?.category).toBe('subscriptions');
    expect(item?.recurring).toBe(true);
    expect(item?.frequency).toBe('monthly');
    expect(item?.amount).toBe(199);
  });

  it('creates a savings goal from natural language and handles deposits', () => {
    const createRes = processChatMessage('Save 4000 for headphones in 8 weeks', baseCtx());
    expect(createRes.actions[0]?.type).toBe('create_goal');
    if (createRes.actions[0]?.type !== 'create_goal') return;
    const goal = createRes.actions[0].goal;
    expect(goal.targetAmount).toBe(4000);
    expect(goal.name).toBe('Headphones');

    const depositRes = processChatMessage(
      'Saved 500 toward headphones',
      baseCtx({ goals: [goal] }),
    );
    expect(depositRes.actions[0]?.type).toBe('contribute_goal');
    if (depositRes.actions[0]?.type !== 'contribute_goal') return;
    expect(depositRes.actions[0].amount).toBe(500);
    expect(depositRes.actions[0].goalId).toBe(goal.id);
  });

  it('schedules and pauses weekly reminders', () => {
    const sched = processChatMessage('Remind me every Friday at 6:30pm', baseCtx());
    expect(sched.actions[0]?.type).toBe('update_reminder');
    if (sched.actions[0]?.type !== 'update_reminder') return;
    expect(sched.actions[0].patch).toMatchObject({
      enabled: true,
      dayOfWeek: 5,
      time: '18:30',
    });

    const off = processChatMessage('Turn off reminders', baseCtx());
    expect(off.actions[0]).toEqual({ type: 'update_reminder', patch: { enabled: false } });
  });

  it('generates weekly digest check-in on demand', () => {
    const res = processChatMessage('weekly report', baseCtx());
    expect(res.card?.type).toBe('weekly_digest');
    expect(res.actions[0]?.type).toBe('record_check_in');
  });

  it('supports undo and recategorizing the last expense', () => {
    const lastExp = {
      id: 'exp-1',
      title: 'Mystery Item',
      amount: 100,
      category: 'other' as const,
      date: '2026-12-19',
      recurring: false,
      createdAt: NOW.toISOString(),
      source: 'chat' as const,
    };

    const recat = processChatMessage('change last category to study', baseCtx({ expenses: [lastExp] }));
    expect(recat.actions[0]).toEqual({
      type: 'update_expense_category',
      id: 'exp-1',
      category: 'study',
      learnRule: true,
    });

    const undo = processChatMessage('undo', baseCtx({ expenses: [lastExp] }));
    expect(undo.actions[0]).toEqual({ type: 'delete_expense', id: 'exp-1' });
  });

  it('updates weekly budget cleanly without logging an expense', () => {
    const res = processChatMessage('set weekly budget to 2500', baseCtx());
    expect(res.actions).toEqual([{ type: 'set_weekly_budget', amount: 2500 }]);
  });

  it('evaluates Impulse Shield purchases against budget and active goals', () => {
    const goal = {
      id: 'g-hp',
      name: 'Headphones',
      targetAmount: 3000,
      savedAmount: 1000,
      targetDate: '2027-02-27',
      createdAt: NOW.toISOString(),
      contributions: [],
    };
    const res = processChatMessage(
      'Should I buy a 900 hoodie?',
      baseCtx({ goals: [goal], weeklyBudget: 1000 }),
    );
    expect(res.card?.type).toBe('impulse_check');
    if (res.card?.type !== 'impulse_check') return;
    expect(res.card.check.verdict).toBe('hold_off');
    expect(res.card.check.amount).toBe(900);
    expect(res.card.check.itemName).toBe('Hoodie');
    expect(res.card.check.primaryGoalName).toBe('Headphones');
    expect(res.actions).toHaveLength(0);
  });

  it('splits group bills and logs only the user share with participant tracking', () => {
    const res = processChatMessage('pizza 600 split 3 ways with Rahul and Priya', baseCtx());
    expect(res.actions[0]?.type).toBe('add_expenses');
    if (res.actions[0]?.type !== 'add_expenses') return;
    const exp = res.actions[0].expenses[0];
    expect(exp?.title).toBe('Pizza');
    expect(exp?.amount).toBe(200);
    expect(exp?.category).toBe('food_drinks');
    expect(exp?.source).toBe('split');
    expect(exp?.split?.totalBill).toBe(600);
    expect(exp?.split?.splitCount).toBe(3);
    expect(exp?.split?.participants.map((p) => p.name)).toEqual(['Rahul', 'Priya']);
  });

  it('infers split count from named friends when no explicit number is provided', () => {
    const res = processChatMessage('dinner 1200 split with Rahul, Amit and Sara', baseCtx());
    if (res.actions[0]?.type !== 'add_expenses') return;
    const exp = res.actions[0].expenses[0];
    expect(exp?.split?.splitCount).toBe(4);
    expect(exp?.amount).toBe(300);
  });
});
