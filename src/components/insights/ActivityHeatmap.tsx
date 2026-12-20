import { useMemo, useState } from 'react';
import { Flame, ShieldCheck, PiggyBank } from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import { computeActivityHeatmap } from '../../lib/analytics';
import { formatMoney } from '../../lib/currency';
import { formatFullDate } from '../../lib/dateUtils';
import type { HeatmapDay } from '../../types/finance';

const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as const;

function squareClass(level: HeatmapDay['level']): string {
  switch (level) {
    case 4:
      // Savings deposit day — brightest glowing snow white!
      return 'bg-white border-white shadow-[0_0_10px_rgba(255,255,255,0.55)]';
    case 3:
      // No-spend day — crisp high-silver
      return 'bg-zinc-200/80 border-zinc-200/90';
    case 2:
      // Within daily budget pace
      return 'bg-zinc-600/55 border-zinc-500/40';
    case 1:
      // Over daily pace
      return 'bg-[#1f1f24] border-dashed border-white/25';
    default:
      // Future day
      return 'bg-transparent border-white/[0.06]';
  }
}

function statusLabel(day: HeatmapDay): string {
  if (day.isFuture) return 'Upcoming';
  if (day.saved > 0 && day.isNoSpend) return 'Saved + No-Spend Day';
  if (day.saved > 0) return 'Savings Deposit Day';
  if (day.isNoSpend) return 'No-Spend Day';
  if (day.isOverDailyPace) return 'Over Daily Pace';
  return 'Within Daily Pace';
}

export function ActivityHeatmap() {
  const expenses = usePocketStore((s) => s.expenses);
  const goals = usePocketStore((s) => s.goals);
  const weeklyBudget = usePocketStore((s) => s.weeklyBudget);
  const currency = usePocketStore((s) => s.currency);
  const resistedSavings = usePocketStore((s) => s.resistedSavings);
  const resistedCount = usePocketStore((s) => s.resistedCount);

  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  const WEEKS = 20;
  const data = useMemo(
    () => computeActivityHeatmap(expenses, goals, weeklyBudget, WEEKS),
    [expenses, goals, weeklyBudget],
  );

  // Organize into week columns of 7 rows (Mon..Sun)
  const columns = useMemo(() => {
    const cols: HeatmapDay[][] = [];
    for (let w = 0; w < WEEKS; w += 1) {
      cols.push(data.days.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [data.days]);

  return (
    <section className="card-surface rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
            <Flame className="w-4 h-4 text-white" />
            No-Spend &amp; Savings Habit Heatmap
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Last 20 weeks — brighter snow-white squares mark no-spend days and savings deposits.
          </p>
        </div>

        {/* Discipline Mini KPIs */}
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-[11px] font-mono text-white">
            {data.noSpendLast30} no-spend days (30d)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#050505] text-[11px] font-mono font-bold">
            <PiggyBank className="w-3 h-3" />
            {data.disciplineStreakDays}d streak
          </span>
          {resistedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.1] border border-white/25 text-[11px] font-mono text-white">
              <ShieldCheck className="w-3 h-3" />
              {formatMoney(resistedSavings, currency)} resisted ({resistedCount})
            </span>
          )}
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="flex items-start gap-2.5 w-full min-w-[600px]">
          {/* Day labels */}
          <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] font-mono text-zinc-500 leading-none shrink-0">
            {DAY_LABELS.map((lbl, idx) => (
              <span key={idx} className="h-[22px] sm:h-[26px] flex items-center">
                {lbl}
              </span>
            ))}
          </div>

          {/* 20 week columns stretched cleanly across card */}
          <div className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}>
            {columns.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day) => (
                  <button
                    key={day.date}
                    type="button"
                    aria-label={`${formatFullDate(day.date)}: ${statusLabel(day)}, spent ${formatMoney(day.spent, currency)}, saved ${formatMoney(day.saved, currency)}`}
                    onMouseEnter={() => setHovered(day)}
                    onFocus={() => setHovered(day)}
                    onMouseLeave={() => setHovered(null)}
                    className={`w-full h-[22px] sm:h-[26px] rounded-[5px] border transition-transform hover:scale-110 focus:scale-110 outline-none ${squareClass(day.level)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer: Hovered Day Details + Legend */}
      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="min-h-[20px] font-mono text-[11px] text-zinc-300">
          {hovered ? (
            <>
              <strong className="text-white">{formatFullDate(hovered.date)}</strong>
              {' · '}
              <span>{statusLabel(hovered)}</span>
              {!hovered.isFuture && (
                <>
                  {' · '}Spent <span className="text-white">{formatMoney(hovered.spent, currency)}</span>
                  {hovered.saved > 0 && (
                    <>
                      {' · '}Saved <span className="text-white font-semibold">+{formatMoney(hovered.saved, currency)}</span>
                    </>
                  )}
                </>
              )}
            </>
          ) : (
            <span className="text-zinc-500">Hover or focus any square to inspect daily spending &amp; savings.</span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] border border-dashed border-white/25 bg-[#1f1f24]" />
            Over pace
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] border border-zinc-500/40 bg-zinc-600/55" />
            Under pace
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-zinc-200/80" />
            No-spend
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]" />
            Saved
          </span>
        </div>
      </div>
    </section>
  );
}
