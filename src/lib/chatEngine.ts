import type {
  ChatCard,
  CurrencyCode,
  CustomCategoryRule,
  Expense,
  ExpenseCategory,
  RecurringFrequency,
  SavingsGoal,
  SplitParticipant,
  WeeklyCheckIn,
  WeeklyReminderConfig,
} from '../types/finance';
import {
  computeCategoryTotals,
  detectRecurringLeaks,
  getGoalMetrics,
  getLastNDaysExpenses,
  getThisWeekExpenses,
  sumExpenses,
} from './analytics';
import {
  categorizeExpense,
  detectRecurringFrequency,
  getCategoryMeta,
  normalizeMerchantKey,
  resolveCategoryFromLabel,
} from './categories';
import { CURRENCIES, formatMoney } from './currency';
import {
  DAY_NAMES,
  addDays,
  formatFullDate,
  formatTime12h,
  toLocalDateStr,
} from './dateUtils';
import { evaluateImpulsePurchase } from './impulseEngine';
import { buildWeeklyCheckIn } from './reminders';

export interface ChatContext {
  expenses: Expense[];
  goals: SavingsGoal[];
  currency: CurrencyCode;
  weeklyBudget: number;
  smallThreshold: number;
  reminder: WeeklyReminderConfig;
  customRules: CustomCategoryRule[];
  now?: Date;
  source?: 'chat' | 'voice';
}

export type ChatAction =
  | { type: 'add_expenses'; expenses: Expense[] }
  | { type: 'delete_expense'; id: string }
  | { type: 'update_expense_category'; id: string; category: ExpenseCategory; learnRule?: boolean }
  | { type: 'create_goal'; goal: SavingsGoal }
  | { type: 'contribute_goal'; goalId: string; amount: number; date: string; note?: string }
  | { type: 'update_reminder'; patch: Partial<WeeklyReminderConfig> }
  | { type: 'record_check_in'; checkIn: WeeklyCheckIn }
  | { type: 'set_weekly_budget'; amount: number }
  | { type: 'set_small_threshold'; amount: number };

export interface ChatEngineResult {
  reply: string;
  actions: ChatAction[];
  card?: ChatCard;
  suggestions?: string[];
}

let uidCounter = 0;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now()}-${uidCounter}`;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function cleanAmount(raw: string): number {
  const num = Number.parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : Number.NaN;
}

function parseDateFromPhrase(text: string, now: Date): string {
  const lower = text.toLowerCase();
  const today = toLocalDateStr(now);
  if (/\byesterday\b/.test(lower)) return addDays(today, -1);
  const daysAgo = lower.match(/\b(\d+)\s+days?\s+ago\b/);
  if (daysAgo?.[1]) {
    const n = Number.parseInt(daysAgo[1], 10);
    if (n > 0 && n <= 365) return addDays(today, -n);
  }
  return today;
}

function parseTargetDate(text: string, now: Date): string {
  const lower = text.toLowerCase();
  const today = toLocalDateStr(now);

  const inWeeks = lower.match(/\bin\s+(\d+(?:\.\d+)?)\s*(?:weeks?|wks?)\b/);
  if (inWeeks?.[1]) {
    return addDays(today, Math.max(7, Math.round(Number.parseFloat(inWeeks[1]) * 7)));
  }

  const inMonths = lower.match(/\bin\s+(\d+(?:\.\d+)?)\s*(?:months?|mos?)\b/);
  if (inMonths?.[1]) {
    return addDays(today, Math.max(14, Math.round(Number.parseFloat(inMonths[1]) * 30)));
  }

  const inDays = lower.match(/\bin\s+(\d+)\s*days?\b/);
  if (inDays?.[1]) {
    return addDays(today, Math.max(1, Number.parseInt(inDays[1], 10)));
  }

  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch?.[1]) return isoMatch[1];

  const byMonth = lower.match(
    /\b(?:by|before|until)\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{1,2}))?(?:,?\s+(20\d{2}))?\b/,
  );
  if (byMonth?.[1]) {
    const monthIdx = MONTH_MAP[byMonth[1]];
    if (monthIdx !== undefined) {
      const day = byMonth[2] ? Math.min(28, Math.max(1, Number.parseInt(byMonth[2], 10))) : 28;
      let year = byMonth[3] ? Number.parseInt(byMonth[3], 10) : now.getFullYear();
      const candidate = new Date(year, monthIdx, day, 12, 0, 0, 0);
      if (!byMonth[3] && candidate.getTime() <= now.getTime()) {
        year += 1;
        candidate.setFullYear(year);
      }
      return toLocalDateStr(candidate);
    }
  }

  // Default: 8 weeks from today
  return addDays(today, 56);
}

function parseTime24(text: string): string | null {
  const match = text.toLowerCase().match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (!match?.[1]) return null;
  let hour = Number.parseInt(match[1], 10);
  const minute = match[2] ? Number.parseInt(match[2], 10) : 0;
  const meridiem = match[3];

  if (!meridiem && !match[2] && !/\bat\s+\d/.test(text.toLowerCase())) {
    return null;
  }
  if (minute < 0 || minute > 59 || hour < 0 || hour > 23) return null;

  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function parseDayOfWeek(text: string): number | null {
  const lower = text.toLowerCase();
  const entries: Array<[RegExp, number]> = [
    [/\b(?:sun|sunday)s?\b/, 0],
    [/\b(?:mon|monday)s?\b/, 1],
    [/\b(?:tue|tues|tuesday)s?\b/, 2],
    [/\b(?:wed|wednesday)s?\b/, 3],
    [/\b(?:thu|thur|thurs|thursday)s?\b/, 4],
    [/\b(?:fri|friday)s?\b/, 5],
    [/\b(?:sat|saturday)s?\b/, 6],
  ];
  for (const [re, idx] of entries) {
    if (re.test(lower)) return idx;
  }
  return null;
}

function titleCase(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

function cleanupExpenseTitle(raw: string): string {
  const cleaned = raw
    .replace(
      /\b(?:i\s+)?(?:spent|paid|bought|got|had|ordered|grabbed|logged|add|log|expense|for|on|at|rs\.?|inr|usd|eur|gbp|rupees?|dollars?|bucks?|monthly|weekly|daily|every\s*month|every\s*week|every\s*day|each\s*month|each\s*week|each\s*day|per\s*month|per\s*week|per\s*day|\/mo|\/month|\/wk|\/week|recurring|yesterday|today|\d+\s+days?\s+ago|just|again|some|a|an|my|the)\b/gi,
      ' ',
    )
    .replace(/[₹$€£,:;—–-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? titleCase(cleaned) : 'Expense';
}

function extractExpensesFromText(text: string, ctx: ChatContext, now: Date): Expense[] {
  // Split multi-item messages like "chai 20, metro 40 and prints 30"
  const segments = text
    .split(/(?:,|\n|;|\s+\band\b\s+|\s+\+\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const sharedDate = parseDateFromPhrase(text, now);
  const sharedFreq = detectRecurringFrequency(text);
  const results: Expense[] = [];

  for (const seg of segments) {
    const segFreq: RecurringFrequency | null = detectRecurringFrequency(seg) ?? sharedFreq;
    const segDate = parseDateFromPhrase(seg, now) || sharedDate;

    // Match amount with optional currency symbol / rs / inr
    const amountMatch = seg.match(
      /(?:[₹$€£]|rs\.?|inr|usd)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?|dollars?|bucks?)?/i,
    );
    if (!amountMatch?.[1]) continue;
    const amount = cleanAmount(amountMatch[1]);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) continue;

    // Strip ONLY the matched amount token (preserving words around it)
    const rawWithoutAmount = seg.replace(amountMatch[0], ' ');
    const title = cleanupExpenseTitle(rawWithoutAmount);
    const auto = categorizeExpense(title, ctx.customRules);
    const isSub = segFreq !== null && auto.category === 'other' && /\b(plan|pass|sub|member)\b/i.test(seg);
    const finalCategory: ExpenseCategory = isSub ? 'subscriptions' : auto.category;

    results.push({
      id: nextId('exp'),
      title: title === 'Expense' && auto.matchedKeyword ? titleCase(auto.matchedKeyword) : title,
      amount,
      category: finalCategory,
      date: segDate,
      recurring: segFreq !== null,
      frequency: segFreq ?? undefined,
      createdAt: now.toISOString(),
      source: ctx.source ?? 'chat',
    });
  }

  return results;
}

function tryParseImpulseCheck(text: string): { itemName: string; amount: number } | null {
  const trigger =
    /\b(?:should\s+i\s+(?:buy|get|order|spend\s+on)|can\s+i\s+afford|is\s+it\s+(?:worth|ok|okay)\s+(?:to\s+)?buy(?:ing)?|thinking\s+(?:of|about)\s+buying|want\s+to\s+buy|buy\s+or\s+skip|do\s+i\s+need)\b/i;
  if (!trigger.test(text)) return null;

  const amountMatch = text.match(
    /(?:[₹$€£]|rs\.?|inr|usd)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?|dollars?|bucks?)?/i,
  );
  if (!amountMatch?.[1]) return null;
  const amount = cleanAmount(amountMatch[1]);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;

  const rawItem = text
    .replace(trigger, ' ')
    .replace(amountMatch[0], ' ')
    .replace(/[₹$€£?!.,:;-]+/g, ' ')
    .replace(/\b(?:worth|it|this|that|for|on|a|an|my|the|today|now|please|rs\.?|inr)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    itemName: rawItem ? titleCase(rawItem) : 'This item',
    amount,
  };
}

function parseSplitParticipants(text: string): string[] {
  const afterWith = text.match(/\b(?:with|between|among)\s+(.+)$/i);
  if (!afterWith?.[1]) return [];
  const rawNames = afterWith[1]
    .replace(/\b(?:equally|evenly|split|ways?|people|persons?|friends?|today|yesterday)\b/gi, ' ')
    .replace(/[.,;]+/g, ',')
    .split(/,|\band\b|\b&\b/i)
    .map((n) => n.trim())
    .filter((n) => n.length >= 2 && !/^(me|myself|i|\d+)$/i.test(n));

  return rawNames.map((n) => titleCase(n)).slice(0, 12);
}

function tryParseSplitBill(text: string, ctx: ChatContext, now: Date): Expense | null {
  if (!/\b(?:split|divided\s+by|shared\s+with)\b/i.test(text)) return null;

  const splitClauseMatch = text.match(/\b(?:split|divided\s+by|shared\s+with)\b.*$/i);
  const beforeSplit = splitClauseMatch ? text.slice(0, splitClauseMatch.index).trim() : text;
  const afterSplit = splitClauseMatch ? splitClauseMatch[0] : '';

  const amountMatch = text.match(
    /(?:[₹$€£]|rs\.?|inr|usd)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?|dollars?|bucks?)?/i,
  );
  if (!amountMatch?.[1]) return null;
  const totalBill = cleanAmount(amountMatch[1]);
  if (!Number.isFinite(totalBill) || totalBill <= 0 || totalBill > 10_000_000) return null;

  // Explicit split count: "split 3 ways", "split by 4", "divided by 3", "between 4"
  const countMatch = afterSplit.match(
    /\b(?:split(?:\s+(?:equally|evenly))?\s*(?:by|into|in)?\s*(\d{1,2})|divided\s+by\s*(\d{1,2})|between\s*(\d{1,2})\s*(?:people|friends|of\s+us)?|(\d{1,2})\s*ways?)\b/i,
  );
  const explicitCount = Number.parseInt(
    countMatch?.[1] ?? countMatch?.[2] ?? countMatch?.[3] ?? countMatch?.[4] ?? '',
    10,
  );

  const namedList = parseSplitParticipants(afterSplit);
  let splitCount = Number.isFinite(explicitCount) && explicitCount >= 2 ? explicitCount : 0;
  if (splitCount < 2) {
    splitCount = namedList.length > 0 ? namedList.length + 1 : 2;
  }

  const perPerson = Math.round((totalBill / splitCount) * 100) / 100;
  const participants: SplitParticipant[] = namedList.map((name) => ({ name, settled: false }));
  if (participants.length === 0) {
    for (let i = 1; i < splitCount; i += 1) {
      participants.push({ name: `Friend ${i}`, settled: false });
    }
  }

  const titleRaw = (beforeSplit || text)
    .replace(amountMatch[0].trim(), ' ')
    .trim();
  const title = cleanupExpenseTitle(titleRaw);
  const auto = categorizeExpense(title, ctx.customRules);

  return {
    id: nextId('split'),
    title: title === 'Expense' && auto.matchedKeyword ? titleCase(auto.matchedKeyword) : title,
    amount: perPerson,
    category: auto.category,
    date: parseDateFromPhrase(text, now),
    recurring: false,
    createdAt: now.toISOString(),
    source: 'split',
    split: {
      totalBill,
      splitCount,
      perPerson,
      participants,
    },
  };
}

function findMatchingGoal(query: string, goals: SavingsGoal[]): SavingsGoal | null {
  const q = query.trim().toLowerCase();
  if (!q) return goals[0] ?? null;
  const exact = goals.find((g) => g.name.toLowerCase() === q);
  if (exact) return exact;
  const partial = goals.find(
    (g) => g.name.toLowerCase().includes(q) || q.includes(g.name.toLowerCase()),
  );
  if (partial) return partial;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  return goals.find((g) => words.some((w) => g.name.toLowerCase().includes(w))) ?? null;
}

export function processChatMessage(rawInput: string, ctx: ChatContext): ChatEngineResult {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const now = ctx.now ?? new Date();
  const currencyMeta = CURRENCIES[ctx.currency];

  if (!text) {
    return {
      reply: 'Type an expense like "coffee 140", a goal like "save 5000 for headphones in 8 weeks", or ask "show my leaks".',
      actions: [],
      suggestions: ['Coffee 140', 'Save 5000 for headphones in 8 weeks', 'Where am I overspending?'],
    };
  }

  // 1. Undo / Delete last expense
  if (/\b(undo|delete last|remove last|cancel last)\b/.test(lower)) {
    const sorted = [...ctx.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latest = sorted[0];
    if (!latest) {
      return {
        reply: 'There are no expenses to undo right now.',
        actions: [],
      };
    }
    return {
      reply: `Removed your last expense: **${latest.title}** (${formatMoney(latest.amount, ctx.currency)}).`,
      actions: [{ type: 'delete_expense', id: latest.id }],
      suggestions: ['Show spending breakdown', 'Where am I overspending?'],
    };
  }

  // 2. Recategorize last expense ("change last category to Study")
  const recatMatch = lower.match(
    /\b(?:change|move|recategorize|set|mark)\s+(?:the\s+)?last(?:\s+expense)?(?:\s+category)?\s+(?:to|as)\s+([a-z\s&]+)$/i,
  );
  if (recatMatch?.[1]) {
    const newCat = resolveCategoryFromLabel(recatMatch[1]);
    const latest = [...ctx.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!latest) {
      return { reply: 'Log an expense first, then I can recategorize it for you.', actions: [] };
    }
    if (!newCat) {
      return {
        reply: `I didn't recognize "${recatMatch[1].trim()}". Try Food, Subscriptions, Transport, Study, Entertainment, Shopping, Health, Bills, or Other.`,
        actions: [],
      };
    }
    const meta = getCategoryMeta(newCat);
    return {
      reply: `Updated **${latest.title}** to **${meta.label}** and remembered that preference for future expenses.`,
      actions: [{ type: 'update_expense_category', id: latest.id, category: newCat, learnRule: true }],
      card: { type: 'expenses_logged', expenseIds: [latest.id] },
      suggestions: ['Show spending breakdown', 'Weekly report'],
    };
  }

  // 3. Weekly reminder: trigger digest now
  if (
    /\b(weekly\s+(?:report|summary|digest|check-?in|review|recap)|send\s+(?:weekly\s+)?reminder(?:\s+now)?|run\s+check-?in|preview\s+reminder|check-?in\s+now)\b/.test(
      lower,
    )
  ) {
    const digest = buildWeeklyCheckIn({
      expenses: ctx.expenses,
      goals: ctx.goals,
      currency: ctx.currency,
      weeklyBudget: ctx.weeklyBudget,
      smallThreshold: ctx.smallThreshold,
      now,
    });
    return {
      reply: `Here's your weekly check-in for **${formatFullDate(digest.weekStart)} – ${formatFullDate(digest.weekEnd)}**.`,
      actions: [{ type: 'record_check_in', checkIn: digest }],
      card: { type: 'weekly_digest', digest },
      suggestions: [
        `Save ${currencyMeta.quickDeposits[1] ?? 250} toward my goal`,
        'Where am I overspending?',
        'Show my goals',
      ],
    };
  }

  // 4. Weekly reminder: turn off / pause
  if (/\b(turn\s*off|disable|stop|pause|mute)\b.*\bremind/.test(lower)) {
    return {
      reply: 'Weekly reminders are now paused. Say **"turn on reminders"** or **"remind me every Sunday at 7pm"** anytime to resume.',
      actions: [{ type: 'update_reminder', patch: { enabled: false } }],
      card: { type: 'reminder_status' },
    };
  }

  // 5. Weekly reminder: schedule or turn on
  if (
    /\b(remind\s+me|weekly\s+reminder|set\s+(?:a\s+)?reminder|schedule\s+reminder|turn\s*on\s+reminder|enable\s+reminder)\b/.test(
      lower,
    )
  ) {
    const day = parseDayOfWeek(text) ?? ctx.reminder.dayOfWeek;
    const time = parseTime24(text) ?? ctx.reminder.time;
    return {
      reply: `Weekly check-in reminder set for **every ${DAY_NAMES[day]} at ${formatTime12h(time)}**. You can also download the calendar `.concat(
        '`.ics` file from Insights so it pings you even when the browser is closed.',
      ),
      actions: [{ type: 'update_reminder', patch: { enabled: true, dayOfWeek: day, time, snoozedUntil: undefined } }],
      card: { type: 'reminder_status' },
      suggestions: ['Preview weekly check-in', 'Show my goals'],
    };
  }

  // 6. Set weekly budget
  const budgetMatch = text.match(
    /\b(?:set|change|update)?\s*(?:my\s+)?(?:weekly\s+)?budget\s+(?:to\s+)?(?:[₹$€£]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/i,
  );
  if (budgetMatch?.[1]) {
    const amount = cleanAmount(budgetMatch[1]);
    if (Number.isFinite(amount) && amount > 0) {
      return {
        reply: `Updated your weekly budget to **${formatMoney(amount, ctx.currency)}**. I'll compare every weekly check-in against this target.`,
        actions: [{ type: 'set_weekly_budget', amount }],
        suggestions: ['Weekly report', 'Show spending breakdown'],
      };
    }
  }

  // 7. Set small-expense threshold
  const thresholdMatch = text.match(
    /\bsmall(?:\s+expense)?\s*(?:limit|threshold|cap)\s*(?:to\s+)?(?:[₹$€£]|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i,
  );
  if (thresholdMatch?.[1]) {
    const amount = cleanAmount(thresholdMatch[1]);
    if (Number.isFinite(amount) && amount > 0) {
      return {
        reply: `Got it — any purchase at or below **${formatMoney(amount, ctx.currency)}** is now flagged as a small expense for leak tracking.`,
        actions: [{ type: 'set_small_threshold', amount }],
        card: { type: 'leaks_summary' },
      };
    }
  }

  // 7b. Impulse Shield ("Should I buy a ₹900 hoodie?", "Can I afford 1200 sneakers?")
  const impulseParsed = tryParseImpulseCheck(text);
  if (impulseParsed) {
    const { check, summary } = evaluateImpulsePurchase({
      itemName: impulseParsed.itemName,
      amount: impulseParsed.amount,
      expenses: ctx.expenses,
      goals: ctx.goals,
      weeklyBudget: ctx.weeklyBudget,
      currency: ctx.currency,
      customRules: ctx.customRules,
      now,
    });
    return {
      reply: summary,
      actions: [],
      card: { type: 'impulse_check', check },
      suggestions: ['Where am I overspending?', 'Show my goals'],
    };
  }

  // 7c. Split-Bill Mode ("pizza 600 split 3 ways with Rahul and Priya")
  const splitExpense = tryParseSplitBill(text, ctx, now);
  if (splitExpense && splitExpense.split) {
    const { totalBill, splitCount, perPerson, participants } = splitExpense.split;
    const names = participants.map((p) => p.name).join(', ');
    return {
      reply: `Split **${splitExpense.title}** (${formatMoney(totalBill, ctx.currency)} ÷ ${splitCount}). Logged **only your share: ${formatMoney(perPerson, ctx.currency)}** under **${getCategoryMeta(splitExpense.category).label}** · ${names} owe ${formatMoney(perPerson, ctx.currency)} each.`,
      actions: [{ type: 'add_expenses', expenses: [splitExpense] }],
      card: { type: 'expenses_logged', expenseIds: [splitExpense.id] },
      suggestions: ['Show spending breakdown', 'Undo'],
    };
  }

  // 8. Contribute to an existing savings goal ("saved 300 toward headphones", "add 500 to goal")
  const contribMatch = text.match(
    /\b(?:saved|deposited|put|added?|contribute[d]?)\s+(?:[₹$€£]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(?:toward|towards|into|to|in|for)?\s*(.*)$/i,
  );
  if (contribMatch?.[1] && !/\b(goal|target)\s*:/i.test(lower)) {
    const amount = cleanAmount(contribMatch[1]);
    const targetPhrase = (contribMatch[2] ?? '')
      .replace(/\b(my\s+)?(savings\s+)?goals?\b/gi, '')
      .replace(/\b(today|yesterday)\b/gi, '')
      .trim();

    if (Number.isFinite(amount) && amount > 0 && ctx.goals.length > 0) {
      const targetGoal = findMatchingGoal(targetPhrase, ctx.goals);
      if (targetGoal) {
        const nextSaved = targetGoal.savedAmount + amount;
        const pct = Math.min(100, Math.round((nextSaved / targetGoal.targetAmount) * 100));
        const reached = nextSaved >= targetGoal.targetAmount;
        return {
          reply: reached
            ? `🎉 Goal crushed! You added **${formatMoney(amount, ctx.currency)}** to **${targetGoal.name}** and hit **100%** (${formatMoney(nextSaved, ctx.currency)} / ${formatMoney(targetGoal.targetAmount, ctx.currency)})!`
            : `Nice habit! Added **${formatMoney(amount, ctx.currency)}** toward **${targetGoal.name}** (${pct}% funded — ${formatMoney(Math.max(0, targetGoal.targetAmount - nextSaved), ctx.currency)} to go).`,
          actions: [
            {
              type: 'contribute_goal',
              goalId: targetGoal.id,
              amount,
              date: parseDateFromPhrase(text, now),
              note: 'Logged via chat',
            },
          ],
          card: { type: 'goal_updated', goalId: targetGoal.id, delta: amount },
          suggestions: ['Show my goals', 'Weekly report'],
        };
      }
    }
  }

  // 9. Create a new savings goal ("save 5000 for headphones by March", "goal: laptop 25000 in 5 months")
  const createGoalRegexes = [
    /\b(?:i\s+want\s+to\s+|help\s+me\s+)?save\s+(?:[₹$€£]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s+(?:for|toward|towards)\s+(.+)$/i,
    /\b(?:new\s+)?(?:savings\s+)?goal\s*[:-]?\s*([a-z][a-z0-9\s'-]{1,36}?)\s+(?:[₹$€£]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)(?:\s+(.+))?$/i,
    /\b(?:new\s+)?(?:savings\s+)?goal\s*[:-]?\s*(?:[₹$€£]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s+(?:for\s+)?(.+)$/i,
  ];

  let goalAmount = Number.NaN;
  let goalNameRaw = '';

  const g1 = text.match(createGoalRegexes[0] as RegExp);
  const g2 = text.match(createGoalRegexes[1] as RegExp);
  const g3 = text.match(createGoalRegexes[2] as RegExp);

  if (g1?.[1] && g1[2]) {
    goalAmount = cleanAmount(g1[1]);
    goalNameRaw = g1[2];
  } else if (g2?.[1] && g2[2]) {
    goalNameRaw = g2[1];
    goalAmount = cleanAmount(g2[2]);
  } else if (g3?.[1] && g3[2]) {
    goalAmount = cleanAmount(g3[1]);
    goalNameRaw = g3[2];
  }

  if (Number.isFinite(goalAmount) && goalAmount > 0 && goalNameRaw) {
    const cleanedName = goalNameRaw
      .replace(
        /\b(?:by|before|until|in)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d+(?:\.\d+)?\s*(?:days?|weeks?|wks?|months?|mos?)|20\d{2}-\d{2}-\d{2})(?:\s+\d{1,2})?(?:,?\s+20\d{2})?/gi,
        '',
      )
      .replace(/[.,!?]+$/g, '')
      .replace(/^(?:a|an|my|the)\s+/i, '')
      .trim();

    const goalName = cleanedName ? titleCase(cleanedName) : 'Savings Goal';
    const targetDate = parseTargetDate(text, now);
    const goal: SavingsGoal = {
      id: nextId('goal'),
      name: goalName,
      targetAmount: goalAmount,
      savedAmount: 0,
      targetDate,
      createdAt: now.toISOString(),
      contributions: [],
    };
    const m = getGoalMetrics(goal, now);
    const leaks = detectRecurringLeaks(ctx.expenses, ctx.smallThreshold, now);
    const topLeak = leaks[0];
    const leakHint = topLeak
      ? ` Cutting back on **${topLeak.label}** (~${formatMoney(topLeak.weeklyEstimate, ctx.currency)}/wk) covers **${Math.min(100, Math.round((topLeak.weeklyEstimate / Math.max(m.weeklyNeeded, 0.01)) * 100))}%** of that weekly pace!`
      : '';

    return {
      reply: `Goal created! To save **${formatMoney(goalAmount, ctx.currency)}** for **${goalName}** by **${formatFullDate(targetDate)}**, aim for **${formatMoney(m.weeklyNeeded, ctx.currency)}/week** (~${formatMoney(m.dailyNeeded, ctx.currency)}/day).${leakHint}`,
      actions: [{ type: 'create_goal', goal }],
      card: { type: 'goal_updated', goalId: goal.id },
      suggestions: [
        `Saved ${currencyMeta.quickDeposits[1] ?? 250} toward ${goalName}`,
        'Where am I overspending?',
        'Remind me every Sunday at 7pm',
      ],
    };
  }

  // 10. Show savings goals
  if (/\b(my\s+goals?|show\s+goals?|savings?\s+(?:goals?|progress|status)|how\s+(?:are|is)\s+my\s+(?:goals?|savings?))\b/.test(lower)) {
    if (ctx.goals.length === 0) {
      return {
        reply: 'You have no savings goals yet! Try saying **"Save 5000 for headphones in 8 weeks"** to set your first one.',
        actions: [],
        suggestions: ['Save 5000 for headphones in 8 weeks', 'Where am I overspending?'],
      };
    }
    return {
      reply: `You have **${ctx.goals.length} active savings goal${ctx.goals.length > 1 ? 's' : ''}**. Here's your progress:`,
      actions: [],
      card: { type: 'goals_overview' },
      suggestions: [
        `Saved ${currencyMeta.quickDeposits[1] ?? 250} toward ${ctx.goals[0]?.name ?? 'my goal'}`,
        'Weekly report',
      ],
    };
  }

  // 11. Leaks / overspending / recurring / tips
  if (/\b(overspend(?:ing)?|leak|leaks|recurring|subscription|subscriptions|where\s+is\s+my\s+money|save\s+more|cut\s+back|tips?)\b/.test(lower) && !/\d/.test(lower)) {
    const leaks = detectRecurringLeaks(ctx.expenses, ctx.smallThreshold, now);
    const totalMonthlyLeak = leaks.reduce((sum, l) => sum + l.monthlyEstimate, 0);
    if (leaks.length === 0) {
      return {
        reply: 'No recurring subscriptions or repeated small spending leaks detected yet! Log a few expenses or mark subscriptions with "monthly" and I will analyze them.',
        actions: [],
        suggestions: ['Spotify 59 monthly', 'Iced coffee 140'],
      };
    }
    const top = leaks[0];
    return {
      reply: `I spotted **${leaks.length} recurring expense${leaks.length > 1 ? 's' : ''} / small habits** totaling **${formatMoney(totalMonthlyLeak, ctx.currency)}/month** (${formatMoney(totalMonthlyLeak * 12, ctx.currency)}/year). Biggest leak: **${top?.label ?? 'N/A'}** (~${formatMoney(top?.monthlyEstimate ?? 0, ctx.currency)}/mo).`,
      actions: [],
      card: { type: 'leaks_summary' },
      suggestions: ['Show spending breakdown', 'Weekly report'],
    };
  }

  // 12. Spending breakdown / chart / summary
  if (/\b(breakdown|category|categories|chart|summary|how\s+much\s+(?:did\s+i|have\s+i)\s+spen|total\s+spent|this\s+week|this\s+month|last\s+30\s+days)\b/.test(lower)) {
    const useMonth = /\bmonth|30\s+days\b/.test(lower);
    const subset = useMonth
      ? getLastNDaysExpenses(ctx.expenses, 30, now)
      : getThisWeekExpenses(ctx.expenses, now);
    const total = sumExpenses(subset);
    const cats = computeCategoryTotals(subset);
    const topCat = cats[0];
    const periodLabel = useMonth ? 'Last 30 days' : 'This week';
    const topMsg = topCat
      ? ` Top category: **${getCategoryMeta(topCat.category).label}** (${Math.round(topCat.percent)}%).`
      : '';
    return {
      reply: `${periodLabel}, you've logged **${subset.length} expense${subset.length === 1 ? '' : 's'}** totaling **${formatMoney(total, ctx.currency)}**.${topMsg}`,
      actions: [],
      card: { type: 'category_chart', periodLabel },
      suggestions: ['Where am I overspending?', 'Weekly report', 'Show my goals'],
    };
  }

  // 13. Reminder status check
  if (/\b(reminder\s+status|when\s+is\s+my\s+reminder|next\s+reminder)\b/.test(lower)) {
    return {
      reply: ctx.reminder.enabled
        ? `Weekly reminders are **ON** — scheduled every **${DAY_NAMES[ctx.reminder.dayOfWeek]} at ${formatTime12h(ctx.reminder.time)}**.`
        : 'Weekly reminders are currently **OFF**. Say **"remind me every Sunday at 7pm"** to turn them on.',
      actions: [],
      card: { type: 'reminder_status' },
      suggestions: ['Preview weekly check-in', 'Remind me every Sunday at 7pm'],
    };
  }

  // 14. Help / greeting
  if (/^(hi|hello|hey|yo|sup|help|commands|what can you do|how does this work|\?)[!.\s]*$/i.test(text)) {
    return {
      reply: 'Hey! I\'m **Saveefiy**, your student expense & savings chatbot. Just type naturally — I auto-categorize expenses, catch small recurring leaks, track savings goals, and send weekly reminders.',
      actions: [],
      card: { type: 'help_guide' },
      suggestions: [
        'Iced coffee 140',
        'Spotify 59 monthly',
        'Save 5000 for headphones in 8 weeks',
        'Where am I overspending?',
      ],
    };
  }

  // 15. Default expense extraction (single or multi-item!)
  const logged = extractExpensesFromText(text, ctx, now);
  if (logged.length > 0) {
    const total = sumExpenses(logged);
    const smallOnes = logged.filter((e) => e.amount <= ctx.smallThreshold);
    const thisWeekTotal = sumExpenses(getThisWeekExpenses([...ctx.expenses, ...logged], now));
    const budgetPct = ctx.weeklyBudget > 0 ? Math.round((thisWeekTotal / ctx.weeklyBudget) * 100) : 0;

    // Check if any logged expense repeats a recent small habit
    let habitNote = '';
    const recent = getLastNDaysExpenses(ctx.expenses, 30, now);
    for (const item of logged) {
      if (item.recurring || item.amount > ctx.smallThreshold) continue;
      const key = normalizeMerchantKey(item.title);
      if (!key) continue;
      const matches = recent.filter((r) => normalizeMerchantKey(r.title) === key);
      if (matches.length >= 1) {
        const count = matches.length + 1;
        const projMonth = sumExpenses(matches) + item.amount;
        habitNote = ` Heads up: that's **${count}× "${item.title}"** in 30 days (~${formatMoney(projMonth, ctx.currency)}/month).`;
        break;
      }
    }

    const header =
      logged.length === 1 && logged[0]
        ? `Logged **${logged[0].title}** (${formatMoney(logged[0].amount, ctx.currency)}) under **${getCategoryMeta(logged[0].category).label}**${logged[0].recurring ? ` · Recurring ${logged[0].frequency ?? 'monthly'}` : ''}.`
        : `Logged **${logged.length} expenses** totaling **${formatMoney(total, ctx.currency)}** and auto-categorized each one.`;

    const smallNote =
      !habitNote && smallOnes.length > 0 && smallOnes.length === logged.length
        ? ` Small spend check: you're at **${budgetPct}%** of your weekly budget.`
        : ` Weekly total: **${formatMoney(thisWeekTotal, ctx.currency)}** (${budgetPct}% of budget).`;

    return {
      reply: `${header}${smallNote}${habitNote}`,
      actions: [{ type: 'add_expenses', expenses: logged }],
      card: { type: 'expenses_logged', expenseIds: logged.map((e) => e.id) },
      suggestions: ['Where am I overspending?', 'Change last category to Study', 'Undo'],
    };
  }

  // Fallback
  return {
    reply: 'I didn\'t quite catch an amount or command there. Try logging an expense like **"chai 25, metro 40"**, setting a goal like **"save 4000 for shoes in 6 weeks"**, or asking **"where am I overspending?"**.',
    actions: [],
    card: { type: 'help_guide' },
    suggestions: ['Chai 25, metro 40', 'Where am I overspending?', 'Weekly report'],
  };
}
