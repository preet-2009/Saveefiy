import { describe, expect, it } from 'vitest';
import { escapeCsvCell, parseExpensesCsv, serializeExpensesToCsv } from '../src/lib/csvImport';

describe('csvImport', () => {
  it('parses student UPI/bank CSV rows and auto-categorizes them', () => {
    const csv = [
      'Date,Description,Amount,Recurring',
      '2026-12-18,Iced Coffee Cafe,140,No',
      '2026-12-15,Spotify Student,59,Yes',
      '2026-12-14,Metro recharge,200,No',
      '2026-12-14,Bad row,,',
    ].join('\n');

    const res = parseExpensesCsv(csv);
    expect(res.expenses).toHaveLength(3);
    expect(res.skippedRows).toBe(1);
    expect(res.expenses[0]?.category).toBe('food_drinks');
    expect(res.expenses[1]?.category).toBe('subscriptions');
    expect(res.expenses[1]?.recurring).toBe(true);
    expect(res.expenses[2]?.category).toBe('transport');
  });

  it('neutralizes CSV formula injection characters on export', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    const serialized = serializeExpensesToCsv([
      {
        id: '1',
        title: '@malicious',
        amount: 50,
        category: 'other',
        date: '2026-12-19',
        recurring: false,
        createdAt: '2026-12-19T10:00:00.000Z',
        source: 'manual',
      },
    ]);
    expect(serialized).toContain('"\'@malicious"');
  });
});
