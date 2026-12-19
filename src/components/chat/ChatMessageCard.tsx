import { useMemo } from 'react';
import {
  Repeat,
  Target,
  Bell,
  CalendarPlus,
  TrendingUp,
  AlertCircle,
  Plus,
  Trash2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import type { ChatCard, ChatMessage, ExpenseCategory } from '../../types/finance';
import { usePocketStore } from '../../store/usePocketStore';
import { CATEGORY_LIST, getCategoryMeta } from '../../lib/categories';
import { CURRENCIES, formatMoney } from '../../lib/currency';
import {
  computeCategoryTotals,
  detectRecurringLeaks,
  getGoalMetrics,
  getLastNDaysExpenses,
  getThisWeekExpenses,
} from '../../lib/analytics';
import {
  DAY_NAMES,
  formatFullDate,
  formatRelativeCountdown,
  formatTime12h,
  getNextWeeklyOccurrence,
} from '../../lib/dateUtils';
import { buildWeeklyReminderIcs, downloadIcsFile } from '../../lib/reminders';
import { SaveefiyCrest } from '../ui/SaveefiyCrest';
import { CategoryPill } from '../ui/CategoryPill';
import { EChartBox } from '../charts/EChartBox';
import { buildCategoryDonutOption, getMonoCategoryColor } from '../charts/ChartBuilders';
import { DotMorph } from '../../lib/dotMorph';

/** Safe inline **bold** and `code` renderer without dangerouslySetInnerHTML. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 text-[12px] font-mono text-white"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

function CardRenderer({ card }: { card: ChatCard }) {
  const currency = usePocketStore((s) => s.currency);
  const theme = usePocketStore((s) => s.theme);
  const expenses = usePocketStore((s) => s.expenses);
  const goals = usePocketStore((s) => s.goals);
  const reminder = usePocketStore((s) => s.reminder);
  const smallThreshold = usePocketStore((s) => s.smallExpenseThreshold);
  const updateExpense = usePocketStore((s) => s.updateExpense);
  const deleteExpense = usePocketStore((s) => s.deleteExpense);
  const contributeToGoal = usePocketStore((s) => s.contributeToGoal);
  const setActiveView = usePocketStore((s) => s.setActiveView);
  const sendChatMessage = usePocketStore((s) => s.sendChatMessage);
  const pushToast = usePocketStore((s) => s.pushToast);

  const quickDeposits = CURRENCIES[currency].quickDeposits;

  const chartData = useMemo(() => {
    if (card.type !== 'category_chart') return null;
    const subset =
      card.periodLabel === 'Last 30 days'
        ? getLastNDaysExpenses(expenses, 30)
        : getThisWeekExpenses(expenses);
    return computeCategoryTotals(subset);
  }, [card, expenses]);

  const jumpWithMorph = (view: 'goals' | 'insights' | 'expenses') => {
    const mainEl = document.getElementById('main-content');
    const pts = DotMorph.capture(mainEl, 180);
    setActiveView(view);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        DotMorph.playTo(pts, document.getElementById('main-content'), { duration: 760, count: 180 });
      });
    });
  };

  if (card.type === 'expenses_logged') {
    const items = card.expenseIds
      .map((id) => expenses.find((e) => e.id === id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e));

    if (items.length === 0) {
      return (
        <div className="mt-3 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-zinc-500">
          Expense entry was removed.
        </div>
      );
    }

    return (
      <div className="mt-3 space-y-2">
        {items.map((item) => {
          const isSmall = item.amount <= smallThreshold;
          return (
            <div
              key={item.id}
              className="rounded-xl bg-[#050505] border border-white/12 p-3 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="text-sm font-semibold text-white truncate">{item.title}</span>
                    {isSmall && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-zinc-300 border border-white/15">
                        Small
                      </span>
                    )}
                    {item.recurring && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-[#050505] font-semibold inline-flex items-center gap-0.5">
                        <Repeat className="w-2.5 h-2.5" />
                        {item.frequency ?? 'monthly'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-zinc-500 mt-0.5">{item.date}</p>
                </div>
                <span className="font-mono font-semibold text-sm text-white shrink-0">
                  {formatMoney(item.amount, currency)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span>Category:</span>
                  <select
                    aria-label={`Category for ${item.title}`}
                    value={item.category}
                    onChange={(e) =>
                      updateExpense(item.id, { category: e.target.value as ExpenseCategory }, true)
                    }
                    className="rounded-lg bg-[#18181b] border border-white/15 px-2 py-1 text-[11px] font-medium text-white outline-none focus:border-white/40"
                  >
                    {CATEGORY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateExpense(item.id, {
                        recurring: !item.recurring,
                        frequency: !item.recurring ? 'monthly' : undefined,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition ${
                      item.recurring
                        ? 'bg-white text-[#050505] border-white'
                        : 'bg-[#18181b] border-white/12 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    {item.recurring ? 'Recurring' : 'Mark recurring'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteExpense(item.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (card.type === 'goal_updated') {
    const goal = goals.find((g) => g.id === card.goalId);
    if (!goal) return null;
    const m = getGoalMetrics(goal);
    return (
      <div className="mt-3 rounded-xl bg-[#050505] border border-white/20 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-white text-[#050505] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-display font-bold text-white">{goal.name}</p>
              <p className="text-[11px] font-mono text-zinc-500">
                Target date: {formatFullDate(goal.targetDate)}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-white">
            {Math.round(m.progressPct)}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={`${goal.name} savings progress`}
          aria-valuenow={Math.round(m.progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-zinc-400 to-white transition-all duration-300"
            style={{ width: `${m.progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-zinc-300">
            {formatMoney(goal.savedAmount, currency)} / {formatMoney(goal.targetAmount, currency)}
          </span>
          <span className="text-[11px] text-zinc-400">
            {m.isComplete
              ? 'Goal complete!'
              : `Pace: ${formatMoney(m.weeklyNeeded, currency)}/week`}
          </span>
        </div>

        {!m.isComplete && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {quickDeposits.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => contributeToGoal(goal.id, amt, 'Quick chat deposit')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/20 text-[11px] font-mono font-semibold text-white hover:bg-white hover:text-[#050505] transition"
              >
                <Plus className="w-3 h-3" />
                {formatMoney(amt, currency, { showDecimals: false })}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (card.type === 'goals_overview') {
    return (
      <div className="mt-3 space-y-2">
        {goals.map((g) => {
          const m = getGoalMetrics(g);
          return (
            <div key={g.id} className="rounded-xl bg-[#050505] border border-white/12 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{g.name}</span>
                <span className="text-[11px] font-mono text-zinc-300">
                  {Math.round(m.progressPct)}% · {formatMoney(m.weeklyNeeded, currency)}/wk
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`${g.name} savings progress`}
                aria-valuenow={Math.round(m.progressPct)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2 rounded-full bg-white/10 overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${m.progressPct}%` }}
                />
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => jumpWithMorph('goals')}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:underline"
        >
          Open Goals Planner <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    );
  }

  if (card.type === 'weekly_digest') {
    const d = card.digest;
    const delta = d.prevWeekSpent > 0 ? ((d.totalSpent - d.prevWeekSpent) / d.prevWeekSpent) * 100 : 0;
    const overBudget = d.totalSpent > d.budget;
    return (
      <div className="mt-3 rounded-xl bg-[#050505] border border-white/25 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-white text-xs font-bold uppercase tracking-wider font-mono">
            <Bell className="w-3.5 h-3.5" />
            Weekly Check-In Digest
          </div>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
              overBudget
                ? 'bg-white text-[#050505] border-white font-semibold'
                : 'bg-white/[0.08] text-zinc-200 border-white/20'
            }`}
          >
            {overBudget ? 'Over budget' : 'Within budget'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="rounded-lg bg-[#18181b] border border-white/10 p-2.5">
            <p className="text-[10px] text-zinc-500 font-mono">Spent</p>
            <p className="text-sm font-mono font-bold text-white">{formatMoney(d.totalSpent, currency)}</p>
            <p className="text-[10px] text-zinc-500">
              vs {formatMoney(d.budget, currency)} budget
            </p>
          </div>
          <div className="rounded-lg bg-[#18181b] border border-white/10 p-2.5">
            <p className="text-[10px] text-zinc-500 font-mono">Small Spends</p>
            <p className="text-sm font-mono font-bold text-white">{formatMoney(d.smallSpent, currency)}</p>
            <p className="text-[10px] text-zinc-500">{d.smallCount} purchases</p>
          </div>
          <div className="rounded-lg bg-[#18181b] border border-white/10 p-2.5 col-span-2 sm:col-span-1">
            <p className="text-[10px] text-zinc-500 font-mono">Saved This Wk</p>
            <p className="text-sm font-mono font-bold text-white">
              {formatMoney(d.savedThisWeek, currency)}
            </p>
            <p className="text-[10px] text-zinc-500">
              Pace {formatMoney(d.weeklyGoalTarget, currency)}
            </p>
          </div>
        </div>

        {d.prevWeekSpent > 0 && (
          <p className="text-[11px] font-mono text-zinc-400">
            Week-over-week change:{' '}
            <span className="text-white font-semibold">
              {delta > 0 ? `+${Math.round(delta)}%` : `${Math.round(delta)}%`}
            </span>{' '}
            vs last week ({formatMoney(d.prevWeekSpent, currency)})
          </p>
        )}

        <div className="rounded-lg bg-[#18181b] border border-white/12 p-2.5 flex items-start gap-2">
          <TrendingUp className="w-4 h-4 text-white shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-300 leading-relaxed">{d.tip}</p>
        </div>

        {d.topCategory && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500">Top category:</span>
            <div className="flex items-center gap-2">
              <CategoryPill category={d.topCategory} compact />
              <span className="font-mono text-white font-semibold">
                {formatMoney(d.topCategoryAmount, currency)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (card.type === 'category_chart' && chartData) {
    if (chartData.length === 0) {
      return (
        <div className="mt-3 rounded-xl bg-[#050505] border border-white/12 p-3 text-xs text-zinc-500">
          No expenses logged for {card.periodLabel.toLowerCase()} yet.
        </div>
      );
    }
    return (
      <div className="mt-3 rounded-xl bg-[#050505] border border-white/12 p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-white">{card.periodLabel} Breakdown</span>
          <button
            type="button"
            onClick={() => jumpWithMorph('insights')}
            className="text-[11px] font-semibold text-zinc-300 hover:text-white hover:underline"
          >
            Full charts
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3 items-center">
          <EChartBox
            option={buildCategoryDonutOption(chartData, currency, true)}
            theme={theme}
            height={155}
            ariaLabel={`${card.periodLabel} spending category donut chart`}
          />
          <div className="space-y-1.5">
            {chartData.slice(0, 5).map((c) => {
              const meta = getCategoryMeta(c.category);
              return (
                <div key={c.category} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getMonoCategoryColor(c.category) }}
                    />
                    <span className="text-zinc-300 truncate">{meta.label}</span>
                  </div>
                  <span className="font-mono text-white shrink-0">
                    {formatMoney(c.total, currency)}{' '}
                    <span className="text-zinc-500">({Math.round(c.percent)}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (card.type === 'leaks_summary') {
    const leaks = detectRecurringLeaks(expenses, smallThreshold).slice(0, 5);
    return (
      <div className="mt-3 rounded-xl bg-[#050505] border border-white/15 p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <AlertCircle className="w-3.5 h-3.5" />
          Small &amp; Recurring Spend Leaks
        </div>
        {leaks.length === 0 ? (
          <p className="text-xs text-zinc-500">No recurring leaks detected yet.</p>
        ) : (
          <div className="space-y-2">
            {leaks.map((l) => (
              <div
                key={l.key}
                className="rounded-lg bg-[#18181b] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{l.label}</p>
                  <p className="text-[10px] text-zinc-500 font-mono">
                    {l.kind === 'subscription' ? 'Subscription' : 'Repeated small habit'} ·{' '}
                    {l.frequencyLabel}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-mono font-bold text-white">
                    {formatMoney(l.monthlyEstimate, currency)}/mo
                  </p>
                  <p className="text-[10px] font-mono text-zinc-500">
                    {formatMoney(l.annualEstimate, currency)}/yr
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => jumpWithMorph('goals')}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:underline"
        >
          Simulate cutting a leak toward a goal <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    );
  }

  if (card.type === 'reminder_status') {
    const nextRun = getNextWeeklyOccurrence(reminder.dayOfWeek, reminder.time);
    return (
      <div className="mt-3 rounded-xl bg-[#050505] border border-white/15 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            {reminder.enabled
              ? `Every ${DAY_NAMES[reminder.dayOfWeek]} at ${formatTime12h(reminder.time)}`
              : 'Weekly reminders paused'}
          </p>
          {reminder.enabled && (
            <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
              Next check-in in {formatRelativeCountdown(nextRun)}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            downloadIcsFile(buildWeeklyReminderIcs(reminder));
            pushToast('Calendar reminder downloaded', 'Open the .ics file to add it to Calendar', 'success');
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#050505] text-xs font-bold hover:opacity-90 transition shrink-0"
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          Download .ics
        </button>
      </div>
    );
  }

  // help_guide
  const examples = [
    { label: 'Log & auto-categorize', cmd: 'Chai 25, metro 40, xerox 30' },
    { label: 'Track subscription', cmd: 'Spotify 59 monthly' },
    { label: 'Set savings goal', cmd: 'Save 5000 for laptop in 10 weeks' },
    { label: 'Weekly reminder', cmd: 'Remind me every Sunday at 7pm' },
  ];

  return (
    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      {examples.map((ex) => (
        <button
          key={ex.cmd}
          type="button"
          onClick={() => void sendChatMessage(ex.cmd)}
          className="text-left rounded-xl bg-[#050505] border border-white/12 hover:border-white/35 px-3 py-2 transition group"
        >
          <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            {ex.label}
          </span>
          <span className="block text-xs font-medium text-white mt-0.5">
            “{ex.cmd}”
          </span>
        </button>
      ))}
    </div>
  );
}

interface Props {
  message: ChatMessage;
}

export function ChatMessageCard({ message }: Props) {
  const sendChatMessage = usePocketStore((s) => s.sendChatMessage);
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div data-msg-id={message.id} className="flex justify-end">
        <div className="saveefiy-user-bubble max-w-[82%] rounded-[18px] rounded-br-[5px] px-4 py-3 bg-[#18181b] border border-white/25 text-white text-[15px] leading-relaxed shadow-[0_4px_16px_rgba(0,0,0,0.4)]">
          <p className="whitespace-pre-wrap">{message.text}</p>
        </div>
      </div>
    );
  }

  return (
    <div data-msg-id={message.id} className="flex items-start gap-3">
      <span className="saveefiy-bot-avatar w-[34px] h-[34px] min-w-[34px] rounded-[10px] bg-[#0b0b0d] border border-white/24 flex items-center justify-center mt-0.5 shadow-[0_4px_14px_rgba(0,0,0,0.45)] shrink-0">
        <SaveefiyCrest size={20} variant="avatar" />
      </span>

      <div className="saveefiy-bot-bubble max-w-[86%] sm:max-w-[82%] rounded-[18px] rounded-tl-[5px] px-5 py-4 bg-[#0e0e10] border border-white/12 text-zinc-200 text-[15px] leading-relaxed">
        <p className="whitespace-pre-wrap">
          <RichText text={message.text} />
        </p>

        {message.card && <CardRenderer card={message.card} />}

        {message.aiSupplement && (
          <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/15 p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-white font-semibold mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Optional AI Coach Note
            </p>
            <p className="text-xs text-zinc-200 leading-relaxed">{message.aiSupplement}</p>
          </div>
        )}

        {message.suggestions && message.suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {message.suggestions.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={(e) => {
                  DotMorph.burst(e.currentTarget, 32);
                  void sendChatMessage(chip);
                }}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#18181b] border border-white/12 hover:border-white/35 text-zinc-300 hover:text-white transition"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
