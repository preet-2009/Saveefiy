import Papa from 'papaparse';
import type { CustomCategoryRule, Expense } from '../types/finance';
import { categorizeExpense, detectRecurringFrequency, getCategoryMeta } from './categories';
import { toLocalDateStr } from './dateUtils';

export interface CsvImportSummary {
  expenses: Expense[];
  skippedRows: number;
  error?: string;
}

function normalizeDate(raw: string | undefined): string {
  if (!raw) return toLocalDateStr();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalDateStr(parsed);
  }
  return toLocalDateStr();
}

function parseAmount(raw: string | undefined): number {
  if (!raw) return Number.NaN;
  const cleaned = raw.replace(/[₹$€£,\s]/g, '');
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) ? Math.abs(val) : Number.NaN;
}

function pickField(row: Record<string, string>, candidates: string[]): string | undefined {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const match = keys.find((k) => k.trim().toLowerCase() === cand);
    if (match && row[match]?.trim()) return row[match];
  }
  for (const cand of candidates) {
    const match = keys.find((k) => k.trim().toLowerCase().includes(cand));
    if (match && row[match]?.trim()) return row[match];
  }
  return undefined;
}

export function parseExpensesCsv(
  csvText: string,
  customRules: CustomCategoryRule[] = [],
): CsvImportSummary {
  if (!csvText.trim()) {
    return { expenses: [], skippedRows: 0, error: 'CSV content is empty.' };
  }

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      expenses: [],
      skippedRows: 0,
      error: parsed.errors[0]?.message ?? 'Could not parse CSV file.',
    };
  }

  const nowIso = new Date().toISOString();
  const expenses: Expense[] = [];
  let skippedRows = 0;

  parsed.data.forEach((row, idx) => {
    const title = pickField(row, ['description', 'title', 'merchant', 'name', 'narration', 'item', 'details']);
    const amountRaw = pickField(row, ['amount', 'debit', 'price', 'cost', 'spent', 'value']);
    const dateRaw = pickField(row, ['date', 'txn date', 'transaction date', 'day']);
    const freqRaw = pickField(row, ['recurring', 'frequency', 'repeat']);

    const amount = parseAmount(amountRaw);
    if (!title || !Number.isFinite(amount) || amount <= 0) {
      skippedRows += 1;
      return;
    }

    const auto = categorizeExpense(title, customRules);
    const freq =
      detectRecurringFrequency(`${title} ${freqRaw ?? ''}`) ??
      (/^(yes|true|1)$/i.test((freqRaw ?? '').trim()) ? 'monthly' : null);

    expenses.push({
      id: `csv-${Date.now()}-${idx}`,
      title: title.trim(),
      amount: Math.round(amount * 100) / 100,
      category: auto.category,
      date: normalizeDate(dateRaw),
      recurring: freq !== null,
      frequency: freq ?? undefined,
      createdAt: nowIso,
      source: 'csv',
    });
  });

  return { expenses, skippedRows };
}

/** Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV values. */
export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function serializeExpensesToCsv(expenses: Expense[]): string {
  const header = ['Date', 'Title', 'Category', 'Amount', 'Recurring', 'Frequency', 'Source'];
  const rows = expenses.map((e) => [
    escapeCsvCell(e.date),
    escapeCsvCell(e.title),
    escapeCsvCell(getCategoryMeta(e.category).label),
    escapeCsvCell(e.amount),
    escapeCsvCell(e.recurring ? 'Yes' : 'No'),
    escapeCsvCell(e.frequency ?? ''),
    escapeCsvCell(e.source),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function downloadCsvFile(csvContent: string, filename = 'saveefiy-expenses.csv'): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
