import { describe, expect, it } from 'vitest';
import { extractReceiptFieldsFromText } from '../src/lib/receiptScanner';

describe('receiptScanner', () => {
  it('extracts merchant, amount, date, and category from a café receipt', () => {
    const sample = [
      'TAX INVOICE',
      'Third Wave Coffee Roasters',
      'Date: 19/12/2026',
      'Iced Latte       180.00',
      'CGST 2.5%          4.50',
      'SGST 2.5%          4.50',
      'Grand Total: ₹189.00',
      'Thank you visit again',
    ].join('\n');

    const res = extractReceiptFieldsFromText(sample);
    expect(res.merchant).toContain('Third Wave Coffee');
    expect(res.amount).toBe(189);
    expect(res.date).toBe('2026-12-19');
    expect(res.category).toBe('food_drinks');
    expect(res.recurring).toBe(false);
  });

  it('extracts paid-to merchant and amount from a UPI screenshot', () => {
    const upi = [
      'Google Pay',
      'Payment Successful',
      'Paid to Spotify India',
      '₹59',
      'Monthly subscription',
      '15 Dec 2026',
      'UTR: 435012345678',
    ].join('\n');

    const res = extractReceiptFieldsFromText(upi);
    expect(res.merchant).toBe('Spotify India');
    expect(res.amount).toBe(59);
    expect(res.date).toBe('2026-12-15');
    expect(res.category).toBe('subscriptions');
    expect(res.recurring).toBe(true);
  });
});
