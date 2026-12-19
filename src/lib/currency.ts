import type { CurrencyCode } from '../types/finance';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
  defaultWeeklyBudget: number;
  defaultSmallThreshold: number;
  quickDeposits: number[];
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  INR: {
    code: 'INR',
    symbol: '₹',
    label: 'Indian Rupee (₹)',
    locale: 'en-IN',
    defaultWeeklyBudget: 1800,
    defaultSmallThreshold: 200,
    quickDeposits: [100, 250, 500],
  },
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'US Dollar ($)',
    locale: 'en-US',
    defaultWeeklyBudget: 75,
    defaultSmallThreshold: 12,
    quickDeposits: [5, 10, 25],
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    label: 'Euro (€)',
    locale: 'en-IE',
    defaultWeeklyBudget: 70,
    defaultSmallThreshold: 12,
    quickDeposits: [5, 10, 20],
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    label: 'British Pound (£)',
    locale: 'en-GB',
    defaultWeeklyBudget: 60,
    defaultSmallThreshold: 10,
    quickDeposits: [5, 10, 20],
  },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES);

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { showDecimals?: boolean; signed?: boolean },
): string {
  const meta = CURRENCIES[currency];
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safeAmount);
  const showDecimals = options?.showDecimals ?? (!Number.isInteger(abs) && abs < 100);
  const formatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);
  const sign = safeAmount < 0 ? '-' : options?.signed && safeAmount > 0 ? '+' : '';
  return `${sign}${meta.symbol}${formatted}`;
}
