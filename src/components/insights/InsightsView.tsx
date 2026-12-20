import { useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Send,
  AlertTriangle,
  CheckCircle2,
  Repeat,
} from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import {
  computeCategoryTotals,
  computeWeeklyTrend,
  detectRecurringLeaks,
  getLastNDaysExpenses,
  sumExpenses,
} from '../../lib/analytics';
import { formatMoney } from '../../lib/currency';
import {
  DAY_NAMES,
  formatFullDate,
  formatRelativeCountdown,
  formatTime12h,
  getNextWeeklyOccurrence,
} from '../../lib/dateUtils';
import {
  buildWeeklyReminderIcs,
  downloadIcsFile,
  getNotificationSupport,
  requestNotificationPermission,
  sendBrowserNotification,
} from '../../lib/reminders';
import { EChartBox } from '../charts/EChartBox';
import { buildCategoryDonutOption, buildWeeklySpendBarOption } from '../charts/ChartBuilders';
import { CategoryPill } from '../ui/CategoryPill';
import { ActivityHeatmap } from './ActivityHeatmap';

export function InsightsView() {
  const expenses = usePocketStore((s) => s.expenses);
  const currency = usePocketStore((s) => s.currency);
  const theme = usePocketStore((s) => s.theme);
  const weeklyBudget = usePocketStore((s) => s.weeklyBudget);
  const smallThreshold = usePocketStore((s) => s.smallExpenseThreshold);
  const reminder = usePocketStore((s) => s.reminder);
  const checkIns = usePocketStore((s) => s.checkIns);
  const updateReminder = usePocketStore((s) => s.updateReminder);
  const triggerWeeklyCheckIn = usePocketStore((s) => s.triggerWeeklyCheckIn);
  const pushToast = usePocketStore((s) => s.pushToast);

  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationSupport(),
  );

  const last30 = useMemo(() => getLastNDaysExpenses(expenses, 30), [expenses]);
  const categoryTotals = useMemo(() => computeCategoryTotals(last30), [last30]);
  const weeklyTrend = useMemo(
    () => computeWeeklyTrend(expenses, smallThreshold, 5),
    [expenses, smallThreshold],
  );
  const leaks = useMemo(
    () => detectRecurringLeaks(expenses, smallThreshold),
    [expenses, smallThreshold],
  );

  const total30 = sumExpenses(last30);
  const small30 = sumExpenses(last30.filter((e) => e.amount <= smallThreshold));
  const smallShare = total30 > 0 ? Math.round((small30 / total30) * 100) : 0;
  const totalMonthlyLeak = leaks.reduce((s, l) => s + l.monthlyEstimate, 0);
  const nextReminder = getNextWeeklyOccurrence(reminder.dayOfWeek, reminder.time);

  const handleToggleBrowserNotify = async () => {
    if (reminder.browserNotifications) {
      updateReminder({ browserNotifications: false });
      return;
    }
    const result = await requestNotificationPermission();
    setPermState(result);
    if (result === 'granted') {
      updateReminder({ browserNotifications: true });
      sendBrowserNotification(
        'Saveefiy Reminders Enabled',
        `You'll get weekly check-in nudges every ${DAY_NAMES[reminder.dayOfWeek]} at ${formatTime12h(reminder.time)}.`,
      );
      pushToast('Browser notifications enabled', 'Test notification sent', 'success');
    } else if (result === 'denied') {
      pushToast(
        'Notifications blocked',
        'Use the in-app reminder banner or Download .ics calendar reminder instead.',
        'warning',
      );
    } else {
      pushToast(
        'Notifications unsupported',
        'Download the .ics calendar reminder to get pings on any device.',
        'info',
      );
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink">
          Insights, Leak Detector &amp; Weekly Reminders
        </h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Spot how small recurring spends add up over 30 days and schedule your weekly check-in habit.
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Last 30 Days Total
          </p>
          <p className="text-2xl font-display font-bold text-ink mt-1 tabular-nums">
            {formatMoney(total30, currency)}
          </p>
          <p className="text-xs text-ink-muted mt-0.5">{last30.length} logged expenses</p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Small Spend Share
          </p>
          <p className="text-2xl font-display font-bold text-solar mt-1 tabular-nums">
            {smallShare}%
          </p>
          <p className="text-xs text-ink-muted mt-0.5">
            {formatMoney(small30, currency)} spent in items ≤ {formatMoney(smallThreshold, currency)}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            Recurring Leak Rate
          </p>
          <p className="text-2xl font-display font-bold text-coral mt-1 tabular-nums">
            {formatMoney(totalMonthlyLeak, currency)}/mo
          </p>
          <p className="text-xs text-ink-muted mt-0.5">
            ≈ {formatMoney(totalMonthlyLeak * 12, currency)} per year
          </p>
        </div>
      </div>

      {/* No-Spend & Savings Habit Heatmap */}
      <ActivityHeatmap />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-surface rounded-2xl p-5">
          <h2 className="text-base font-display font-bold text-ink mb-1">
            Category Breakdown (Last 30 Days)
          </h2>
          <p className="text-xs text-ink-muted mb-3">
            Hover slices to inspect exact spend and percentage share.
          </p>
          {categoryTotals.length === 0 ? (
            <div className="h-[290px] flex items-center justify-center text-sm text-ink-muted">
              Log expenses to visualize categories.
            </div>
          ) : (
            <EChartBox
              option={buildCategoryDonutOption(categoryTotals, currency, false)}
              theme={theme}
              height={300}
              ariaLabel="Category spending breakdown donut chart"
            />
          )}
        </section>

        <section className="card-surface rounded-2xl p-5">
          <h2 className="text-base font-display font-bold text-ink mb-1">
            Small vs Larger Spends by Week
          </h2>
          <p className="text-xs text-ink-muted mb-3">
            White bars show purchases ≤ {formatMoney(smallThreshold, currency)} compared against your weekly budget.
          </p>
          <EChartBox
            option={buildWeeklySpendBarOption(weeklyTrend, weeklyBudget, currency)}
            theme={theme}
            height={300}
            ariaLabel="Weekly small versus larger spending stacked bar chart"
          />
        </section>
      </div>

      {/* Leak Detector + Weekly Reminder Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5">
        {/* Leak Detector */}
        <section className="card-surface rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-ink flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-solar" />
              Small &amp; Recurring Leak Detector
            </h2>
            <span className="text-xs font-mono text-ink-muted">{leaks.length} detected</span>
          </div>

          {leaks.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">
              No recurring subscriptions or repeated small purchases detected yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {leaks.map((leak) => (
                <div
                  key={leak.key}
                  className="rounded-xl bg-elevated border border-line p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm font-semibold text-ink">{leak.label}</span>
                      <CategoryPill category={leak.category} compact />
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface border border-line text-ink-muted inline-flex items-center gap-0.5">
                        <Repeat className="w-2.5 h-2.5" />
                        {leak.kind === 'subscription' ? 'Subscription' : 'Habit'} · {leak.frequencyLabel}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-ink-muted">
                      Avg {formatMoney(leak.averageAmount, currency)} per occurrence
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-mono font-bold text-coral">
                      {formatMoney(leak.monthlyEstimate, currency)}/mo
                    </p>
                    <p className="text-[11px] font-mono text-ink-muted">
                      {formatMoney(leak.annualEstimate, currency)}/year
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Weekly Reminder Studio */}
        <section className="card-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-ink flex items-center gap-2">
              <Bell className="w-4 h-4 text-glacial" />
              Weekly Reminder Studio
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={reminder.enabled}
                onChange={(e) => updateReminder({ enabled: e.target.checked })}
                className="accent-white"
              />
              {reminder.enabled ? 'Active' : 'Paused'}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="rem-day" className="text-xs font-semibold text-ink-secondary">
                Day of Week
              </label>
              <select
                id="rem-day"
                value={reminder.dayOfWeek}
                onChange={(e) =>
                  updateReminder({ dayOfWeek: Number.parseInt(e.target.value, 10) })
                }
                className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm text-ink outline-none focus:border-glacial"
              >
                {DAY_NAMES.map((day, idx) => (
                  <option key={day} value={idx}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="rem-time" className="text-xs font-semibold text-ink-secondary">
                Time
              </label>
              <input
                id="rem-time"
                type="time"
                value={reminder.time}
                onChange={(e) => updateReminder({ time: e.target.value })}
                className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-glacial"
              />
            </div>
          </div>

          {reminder.enabled && (
            <div className="rounded-xl bg-glacial/10 border border-glacial/30 px-3.5 py-2.5 text-xs text-ink-secondary flex items-center justify-between gap-2">
              <span>
                Next: <strong>{DAY_NAMES[reminder.dayOfWeek]}</strong> at{' '}
                <strong>{formatTime12h(reminder.time)}</strong>
              </span>
              <span className="font-mono text-glacial font-semibold">
                in {formatRelativeCountdown(nextReminder)}
              </span>
            </div>
          )}

          {/* Browser Notification Opt-in */}
          <div className="rounded-xl bg-elevated border border-line p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-ink">Browser Notifications</p>
              <p className="text-[11px] text-ink-muted">
                Permission:{' '}
                <span className="font-mono">
                  {permState === 'unsupported' ? 'not supported' : permState}
                </span>
                {' · '}
                {reminder.browserNotifications && permState === 'granted' ? 'active' : 'off'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleBrowserNotify()}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  reminder.browserNotifications && permState === 'granted'
                    ? 'bg-white text-[#050505] border-white'
                    : 'bg-[#050505] text-white border-white/20 hover:border-white/45'
              }`}
            >
              {reminder.browserNotifications && permState === 'granted'
                ? 'Enabled'
                : permState === 'granted'
                  ? 'Turn On'
                  : 'Enable'}
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => triggerWeeklyCheckIn({ openChat: true })}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white text-[#050505] text-xs font-bold hover:opacity-90 transition"
            >
              <Send className="w-3.5 h-3.5" />
              Preview Check-In in Chat
            </button>

            <button
              type="button"
              onClick={() => {
                downloadIcsFile(buildWeeklyReminderIcs(reminder));
                pushToast(
                  'Weekly .ics reminder downloaded',
                  'Import into Google, Apple, or Outlook Calendar for off-browser pings.',
                  'success',
                );
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#18181b] border border-white/15 hover:border-white/35 text-xs font-semibold text-white transition"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-glacial" />
              Download .ics
            </button>
          </div>

          {/* Check-In History */}
          {checkIns.length > 0 && (
            <div className="pt-3 border-t border-line space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                Recent Check-Ins
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {checkIns.slice(0, 5).map((ci) => (
                  <div
                    key={ci.id}
                    className="rounded-lg bg-elevated px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                      <CheckCircle2 className="w-3.5 h-3.5 text-aurora shrink-0" />
                      Week of {formatFullDate(ci.weekStart)}
                    </span>
                    <span className="font-mono text-ink font-semibold">
                      {formatMoney(ci.totalSpent, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
