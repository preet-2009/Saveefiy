import { describe, expect, it } from 'vitest';
import { categorizeExpense, detectRecurringFrequency, resolveCategoryFromLabel } from '../src/lib/categories';

describe('categorizeExpense', () => {
  it('categorizes common student expenses accurately', () => {
    expect(categorizeExpense('Iced coffee at cafe').category).toBe('food_drinks');
    expect(categorizeExpense('Spotify Student').category).toBe('subscriptions');
    expect(categorizeExpense('Auto to college').category).toBe('transport');
    expect(categorizeExpense('Xerox and prints').category).toBe('study');
    expect(categorizeExpense('Movie ticket').category).toBe('entertainment');
    expect(categorizeExpense('Mobile recharge').category).toBe('bills');
    expect(categorizeExpense('Gym membership').category).toBe('health');
  });

  it('prefers user-taught custom rules over built-in keywords', () => {
    const result = categorizeExpense('Campus coffee mug', [
      { keyword: 'coffee mug', category: 'shopping' },
    ]);
    expect(result.category).toBe('shopping');
    expect(result.fromCustomRule).toBe(true);
  });

  it('detects recurring frequencies from natural text', () => {
    expect(detectRecurringFrequency('Netflix 199 monthly')).toBe('monthly');
    expect(detectRecurringFrequency('Bus pass every week')).toBe('weekly');
    expect(detectRecurringFrequency('Chai daily')).toBe('daily');
    expect(detectRecurringFrequency('Pizza night')).toBeNull();
  });

  it('resolves category aliases', () => {
    expect(resolveCategoryFromLabel('study')).toBe('study');
    expect(resolveCategoryFromLabel('subs')).toBe('subscriptions');
    expect(resolveCategoryFromLabel('transit')).toBe('transport');
    expect(resolveCategoryFromLabel('unknown-xyz')).toBeNull();
  });
});
