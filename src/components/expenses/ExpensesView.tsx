import { useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Upload,
  Download,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import type { ExpenseCategory, RecurringFrequency } from '../../types/finance';
import { CATEGORY_LIST, categorizeExpense } from '../../lib/categories';
import { CURRENCIES, formatMoney } from '../../lib/currency';
import { toLocalDateStr } from '../../lib/dateUtils';
import { downloadCsvFile, parseExpensesCsv, serializeExpensesToCsv } from '../../lib/csvImport';
import { CategoryPill } from '../ui/CategoryPill';

type FilterKind = 'all' | 'small' | 'recurring';

export function ExpensesView() {
  const expenses = usePocketStore((s) => s.expenses);
  const currency = usePocketStore((s) => s.currency);
  const smallThreshold = usePocketStore((s) => s.smallExpenseThreshold);
  const customRules = usePocketStore((s) => s.customRules);
  const addExpense = usePocketStore((s) => s.addExpense);
  const importExpenses = usePocketStore((s) => s.importExpenses);
  const updateExpense = usePocketStore((s) => s.updateExpense);
  const deleteExpense = usePocketStore((s) => s.deleteExpense);
  const pushToast = usePocketStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [kindFilter, setKindFilter] = useState<FilterKind>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add form state
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toLocalDateStr());
  const [categoryOverride, setCategoryOverride] = useState<'auto' | ExpenseCategory>('auto');
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const meta = CURRENCIES[currency];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter((e) => {
        if (q && !e.title.toLowerCase().includes(q)) return false;
        if (catFilter !== 'all' && e.category !== catFilter) return false;
        if (kindFilter === 'small' && e.amount > smallThreshold) return false;
        if (kindFilter === 'recurring' && !e.recurring) return false;
        return true;
      });
  }, [expenses, query, catFilter, kindFilter, smallThreshold]);

  const filteredTotal = useMemo(() => filtered.reduce((s, e) => s + e.amount, 0), [filtered]);
  const previewAuto = useMemo(
    () => (title.trim() ? categorizeExpense(title, customRules).category : 'other'),
    [title, customRules],
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(amount);
    if (!title.trim() || !Number.isFinite(num) || num <= 0) return;

    addExpense({
      title: title.trim(),
      amount: Math.round(num * 100) / 100,
      category: categoryOverride === 'auto' ? previewAuto : categoryOverride,
      date: date || toLocalDateStr(),
      recurring,
      frequency: recurring ? frequency : undefined,
      source: 'manual',
    });

    setTitle('');
    setAmount('');
    setCategoryOverride('auto');
    setRecurring(false);
    setShowAddForm(false);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = parseExpensesCsv(text, customRules);
    if (result.error) {
      pushToast('CSV import error', result.error, 'warning');
    } else if (result.expenses.length === 0) {
      pushToast('No valid rows found', 'Expected columns: Date, Description, Amount', 'warning');
    } else {
      importExpenses(result.expenses);
      if (result.skippedRows > 0) {
        pushToast(
          `Skipped ${result.skippedRows} row(s)`,
          'Rows without a valid description or positive amount were skipped.',
          'info',
        );
      }
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink">Expenses &amp; Categorizer</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Change any category to teach Saveefiy your personal merchant rules automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleCsvUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#18181b] border border-white/15 hover:border-white/35 text-xs font-semibold text-white transition"
          >
            <Upload className="w-3.5 h-3.5 text-zinc-300" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => {
              downloadCsvFile(serializeExpensesToCsv(filtered));
              pushToast('CSV exported', `${filtered.length} expenses downloaded`, 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#18181b] border border-white/15 hover:border-white/35 text-xs font-semibold text-white transition"
          >
            <Download className="w-3.5 h-3.5 text-zinc-300" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#050505] text-xs font-bold hover:opacity-90 transition"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showAddForm ? 'Cancel' : 'Add Expense'}
          </button>
        </div>
      </div>

      {/* Add Expense Form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="card-surface rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2 space-y-1">
            <label htmlFor="exp-title" className="text-xs font-semibold text-ink-secondary">
              Description
            </label>
            <input
              id="exp-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cold coffee, Auto ride, Spotify"
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm text-ink outline-none focus:border-aurora"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="exp-amount" className="text-xs font-semibold text-ink-secondary">
              Amount ({meta.symbol})
            </label>
            <input
              id="exp-amount"
              type="number"
              required
              min={0.01}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="120"
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-aurora"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="exp-cat" className="text-xs font-semibold text-ink-secondary">
              Category
            </label>
            <select
              id="exp-cat"
              value={categoryOverride}
              onChange={(e) => setCategoryOverride(e.target.value as 'auto' | ExpenseCategory)}
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm text-ink outline-none focus:border-aurora"
            >
              <option value="auto">
                Auto ({CATEGORY_LIST.find((c) => c.id === previewAuto)?.shortLabel ?? 'Other'})
              </option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="exp-date" className="text-xs font-semibold text-ink-secondary">
              Date
            </label>
            <input
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl bg-elevated border border-line px-3 py-2 text-sm font-mono text-ink outline-none focus:border-aurora"
            />
          </div>

            <button
              type="submit"
              className="rounded-xl bg-white text-[#050505] font-bold text-sm px-4 py-2 hover:opacity-90 transition h-[38px]"
            >
              Save
            </button>

          <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center gap-4 pt-1 text-xs text-ink-secondary">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={recurring}
                onChange={(e) => setRecurring(e.target.checked)}
                className="accent-white"
              />
              Recurring / subscription expense
            </label>
            {recurring && (
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                aria-label="Recurring frequency"
                className="rounded-lg bg-elevated border border-line px-2.5 py-1 text-xs text-ink outline-none"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            )}
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="card-surface rounded-2xl p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search expenses (e.g. coffee, spotify, metro)..."
            className="w-full rounded-xl bg-elevated border border-line pl-9 pr-3 py-2 text-sm text-ink outline-none focus:border-aurora"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | ExpenseCategory)}
          className="rounded-xl bg-elevated border border-line px-3 py-2 text-xs font-medium text-ink outline-none focus:border-aurora"
        >
          <option value="all">All categories</option>
          {CATEGORY_LIST.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-xl bg-elevated border border-line p-0.5 text-xs">
          {([
            ['all', 'All'],
            ['small', `Small ≤ ${formatMoney(smallThreshold, currency, { showDecimals: false })}`],
            ['recurring', 'Recurring'],
          ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKindFilter(id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap ${
                    kindFilter === id ? 'bg-white text-[#050505]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto text-right">
          <p className="text-[10px] font-mono uppercase text-ink-muted">
            {filtered.length} item{filtered.length === 1 ? '' : 's'}
          </p>
          <p className="text-sm font-mono font-bold text-ink">
            {formatMoney(filteredTotal, currency)}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="card-surface rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            No matching expenses found. Add one above or log directly in Chat!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-[11px] font-mono uppercase tracking-wider text-ink-muted bg-elevated/40">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Expense</th>
                  <th className="py-3 px-4">Category (editable)</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 text-sm">
                {filtered.map((item) => {
                  const isSmall = item.amount <= smallThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-elevated/40 transition">
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-ink">{item.title}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Change category for ${item.title}`}
                            value={item.category}
                            onChange={(e) => {
                              updateExpense(
                                item.id,
                                { category: e.target.value as ExpenseCategory },
                                true,
                              );
                              pushToast(
                                'Category rule learned',
                                `Future "${item.title}" entries will auto-match this category`,
                                'info',
                              );
                            }}
                            className="rounded-lg bg-elevated border border-line px-2 py-1 text-xs text-ink outline-none focus:border-aurora"
                          >
                            {CATEGORY_LIST.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <span className="hidden xl:inline-flex">
                            <CategoryPill category={item.category} compact />
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {isSmall && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-zinc-300 border border-white/15">
                              Small
                            </span>
                          )}
                          {item.split && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-[#050505] font-semibold">
                              ÷{item.split.splitCount}
                            </span>
                          )}
                          {(item.source === 'voice' || item.source === 'receipt') && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-zinc-300 border border-white/15 capitalize">
                              {item.source}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              updateExpense(item.id, {
                                recurring: !item.recurring,
                                frequency: !item.recurring ? 'monthly' : undefined,
                              })
                            }
                            className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border transition ${
                              item.recurring
                                ? 'bg-white text-[#050505] border-white font-semibold'
                                : 'bg-[#18181b] text-zinc-400 border-white/12 hover:text-white'
                            }`}
                          >
                            <Repeat className="w-2.5 h-2.5" />
                            {item.recurring ? item.frequency ?? 'monthly' : 'One-off'}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-ink whitespace-nowrap">
                        {formatMoney(item.amount, currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deleteExpense(item.id)}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-coral hover:bg-coral/10 transition"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
