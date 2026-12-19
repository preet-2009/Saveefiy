import { useMemo, useState } from 'react';
import { Target, Plus, Flame, Trash2, Sparkles, CheckCircle2, X } from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import {
  computeSavingsStreakWeeks,
  detectRecurringLeaks,
  getGoalMetrics,
  simulateGoalAcceleration,
} from '../../lib/analytics';
import { CURRENCIES, formatMoney } from '../../lib/currency';
import { addDays, formatFullDate, toLocalDateStr } from '../../lib/dateUtils';

export function GoalsView() {
  const goals = usePocketStore((s) => s.goals);
  const expenses = usePocketStore((s) => s.expenses);
  const currency = usePocketStore((s) => s.currency);
  const smallThreshold = usePocketStore((s) => s.smallExpenseThreshold);
  const createGoal = usePocketStore((s) => s.createGoal);
  const contributeToGoal = usePocketStore((s) => s.contributeToGoal);
  const deleteGoal = usePocketStore((s) => s.deleteGoal);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState(addDays(toLocalDateStr(), 56));
  const [savedNow, setSavedNow] = useState('0');
  const [customDeposits, setCustomDeposits] = useState<Record<string, string>>({});
  const [cutLeakKeys, setCutLeakKeys] = useState<string[]>([]);

  const meta = CURRENCIES[currency];
  const streak = useMemo(() => computeSavingsStreakWeeks(goals), [goals]);
  const leaks = useMemo(
    () => detectRecurringLeaks(expenses, smallThreshold).slice(0, 5),
    [expenses, smallThreshold],
  );

  const simulatedWeeklySavings = useMemo(
    () =>
      leaks
        .filter((l) => cutLeakKeys.includes(l.key))
        .reduce((sum, l) => sum + l.weeklyEstimate, 0),
    [leaks, cutLeakKeys],
  );

  const toggleLeak = (key: string) => {
    setCutLeakKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseFloat(targetAmount);
    const initial = Number.parseFloat(savedNow) || 0;
    if (!name.trim() || !Number.isFinite(target) || target <= 0) return;

    createGoal({
      name: name.trim(),
      targetAmount: Math.round(target * 100) / 100,
      savedAmount: Math.max(0, Math.min(target * 2, Math.round(initial * 100) / 100)),
      targetDate: targetDate || addDays(toLocalDateStr(), 56),
    });
    setName('');
    setTargetAmount('');
    setSavedNow('0');
    setShowForm(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink">Savings Goals &amp; Habits</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Turn small weekly wins into real milestones — and see how trimming recurring leaks speeds them up.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/[0.07] border border-white/20 text-xs font-mono font-semibold text-white">
            <Flame className="w-4 h-4" />
            {streak}-week savings streak
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#050505] text-xs font-bold hover:opacity-90 transition"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? 'Cancel' : 'New Goal'}
          </button>
        </div>
      </div>

      {/* Create Goal Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="card-surface rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div className="space-y-1">
            <label htmlFor="goal-name" className="text-xs font-semibold text-ink-secondary">
              Goal Name
            </label>
            <input
              id="goal-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Exam Laptop Fund"
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm text-ink outline-none focus:border-aurora"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="goal-target" className="text-xs font-semibold text-ink-secondary">
              Target ({meta.symbol})
            </label>
            <input
              id="goal-target"
              type="number"
              required
              min={1}
              step="any"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="5000"
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-aurora"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="goal-saved" className="text-xs font-semibold text-ink-secondary">
              Already Saved ({meta.symbol})
            </label>
            <input
              id="goal-saved"
              type="number"
              min={0}
              step="any"
              value={savedNow}
              onChange={(e) => setSavedNow(e.target.value)}
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-aurora"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="goal-date" className="text-xs font-semibold text-ink-secondary">
              Target Date
            </label>
            <input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-aurora"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-white text-[#050505] font-bold text-sm px-4 py-2 hover:opacity-90 transition h-[38px]"
          >
            Create Goal
          </button>
        </form>
      )}

      {/* Goal Cards */}
      {goals.length === 0 ? (
        <div className="card-surface rounded-3xl p-10 text-center space-y-2">
          <Target className="w-8 h-8 text-aurora mx-auto" />
          <p className="font-display font-bold text-ink text-lg">No savings goals yet</p>
          <p className="text-sm text-ink-muted">
            Click <strong>New Goal</strong> above or tell the chatbot “Save 5000 for headphones in 8 weeks”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const m = getGoalMetrics(goal);
            const accel = simulateGoalAcceleration(goal, simulatedWeeklySavings);
            const depositDraft = customDeposits[goal.id] ?? '';
            return (
              <div key={goal.id} className="card-surface rounded-2xl p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold text-lg text-ink">{goal.name}</h2>
                      {m.isComplete && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-aurora/15 text-aurora border border-aurora/35">
                          <CheckCircle2 className="w-3 h-3" /> Complete
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-ink-muted mt-0.5">
                      Target: {formatFullDate(goal.targetDate)} · {m.weeksLeft}w left
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteGoal(goal.id)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-coral hover:bg-coral/10 transition"
                    aria-label={`Delete ${goal.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress bar */}
                <div className="space-y-2">
                  <div className="flex items-end justify-between">
                    <span className="text-2xl font-display font-bold text-ink tabular-nums">
                      {formatMoney(goal.savedAmount, currency)}
                    </span>
                    <span className="text-xs font-mono text-ink-muted">
                      of {formatMoney(goal.targetAmount, currency)} ({Math.round(m.progressPct)}%)
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${goal.name} savings progress`}
                    aria-valuenow={Math.round(m.progressPct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-3 rounded-full bg-elevated overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-zinc-400 to-white transition-all duration-300"
                      style={{ width: `${m.progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Pace & leak acceleration */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-elevated p-3">
                    <p className="text-[10px] font-mono uppercase text-ink-muted">Weekly Pace</p>
                    <p className="text-sm font-mono font-bold text-aurora mt-0.5">
                      {m.isComplete ? 'Done!' : `${formatMoney(m.weeklyNeeded, currency)}/wk`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-elevated p-3">
                    <p className="text-[10px] font-mono uppercase text-ink-muted">Daily Equivalent</p>
                    <p className="text-sm font-mono font-bold text-glacial mt-0.5">
                      {m.isComplete ? 'Done!' : `${formatMoney(m.dailyNeeded, currency)}/day`}
                    </p>
                  </div>
                </div>

                {!m.isComplete && simulatedWeeklySavings > 0 && accel.weeksSaved > 0 && (
                  <div className="rounded-xl bg-white/[0.08] border border-white/25 px-3 py-2 text-xs text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      Cutting selected leaks (+{formatMoney(simulatedWeeklySavings, currency)}/wk) hits{' '}
                      <strong>{goal.name}</strong>{' '}
                      <strong>
                        {accel.weeksSaved} week{accel.weeksSaved === 1 ? '' : 's'} earlier!
                      </strong>
                    </span>
                  </div>
                )}

                {/* Quick deposits */}
                {!m.isComplete && (
                  <div className="pt-2 border-t border-line space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {meta.quickDeposits.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => contributeToGoal(goal.id, amt, 'Quick deposit')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/[0.08] border border-white/20 text-xs font-mono font-semibold text-white hover:bg-white hover:text-[#050505] transition"
                        >
                          <Plus className="w-3 h-3" />
                          {formatMoney(amt, currency, { showDecimals: false })}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Number.parseFloat(depositDraft);
                        if (!Number.isFinite(val) || val <= 0) return;
                        contributeToGoal(goal.id, val, 'Custom deposit');
                        setCustomDeposits((prev) => ({ ...prev, [goal.id]: '' }));
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={depositDraft}
                        onChange={(e) =>
                          setCustomDeposits((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        placeholder={`Custom (${meta.symbol})`}
                        aria-label={`Custom deposit for ${goal.name}`}
                        className="flex-1 min-w-0 rounded-xl bg-elevated border border-line px-3 py-1.5 text-xs font-mono text-ink outline-none focus:border-aurora"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-elevated border border-line-strong hover:border-aurora/50 text-xs font-semibold text-ink transition"
                      >
                        Add Savings
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Leak-Cutter Simulator */}
      <section className="card-surface rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-display font-bold text-ink flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-solar" />
              Cut-a-Leak Goal Simulator
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Toggle off a recurring subscription or repeated small spend to see how much faster you reach your goals.
            </p>
          </div>
          {simulatedWeeklySavings > 0 && (
            <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-full bg-white text-[#050505]">
              +{formatMoney(simulatedWeeklySavings, currency)}/wk freed up
            </span>
          )}
        </div>

        {leaks.length === 0 ? (
          <p className="text-xs text-ink-muted">
            Log a few repeated small purchases or subscriptions so Saveefiy can suggest what to trim.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {leaks.map((leak) => {
              const active = cutLeakKeys.includes(leak.key);
              return (
                    <button
                      key={leak.key}
                      type="button"
                      onClick={() => toggleLeak(leak.key)}
                      className={`text-left rounded-xl p-3 border transition ${
                        active
                          ? 'bg-white text-[#050505] border-white'
                          : 'bg-[#18181b] border-white/12 hover:border-white/30 text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{leak.label}</span>
                        <span className={`text-[11px] font-mono shrink-0 ${active ? 'text-[#050505] font-bold' : 'text-zinc-300'}`}>
                          +{formatMoney(leak.weeklyEstimate, currency)}/wk
                        </span>
                      </div>
                      <p className={`text-[10px] font-mono mt-1 ${active ? 'text-zinc-700' : 'text-zinc-500'}`}>
                        {leak.frequencyLabel} · {formatMoney(leak.annualEstimate, currency)}/yr
                      </p>
                    </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
