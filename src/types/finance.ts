export type ThemeMode = 'dark' | 'light';

export type ActiveView = 'chat' | 'expenses' | 'goals' | 'insights';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type ExpenseCategory =
  | 'food_drinks'
  | 'subscriptions'
  | 'transport'
  | 'study'
  | 'entertainment'
  | 'shopping'
  | 'health'
  | 'bills'
  | 'other';

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly';

export interface SplitParticipant {
  name: string;
  settled: boolean;
}

export interface SplitInfo {
  totalBill: number;
  splitCount: number;
  perPerson: number;
  participants: SplitParticipant[];
}

export interface Expense {
  id: string;
  title: string;
  amount: number; // Always the user's own share
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD (local date)
  recurring: boolean;
  frequency?: RecurringFrequency;
  note?: string;
  createdAt: string; // ISO string
  source: 'chat' | 'manual' | 'csv' | 'sample' | 'receipt' | 'voice' | 'split';
  split?: SplitInfo;
}

export interface GoalContribution {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  createdAt: string;
  contributions: GoalContribution[];
  completedAt?: string;
}

export interface WeeklyReminderConfig {
  enabled: boolean;
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  time: string; // HH:mm (24h)
  browserNotifications: boolean;
  lastSentAt?: string; // ISO string
  lastCheckInWeekKey?: string; // YYYY-MM-DD (Monday start)
  snoozedUntil?: string; // ISO string
}

export interface WeeklyCheckIn {
  id: string;
  weekStart: string; // YYYY-MM-DD
  weekEnd: string; // YYYY-MM-DD
  createdAt: string;
  totalSpent: number;
  prevWeekSpent: number;
  budget: number;
  smallSpent: number;
  smallCount: number;
  recurringWeeklyEstimate: number;
  topCategory: ExpenseCategory | null;
  topCategoryAmount: number;
  savedThisWeek: number;
  weeklyGoalTarget: number;
  tip: string;
}

export interface CustomCategoryRule {
  keyword: string;
  category: ExpenseCategory;
}

export interface AiCoachConfig {
  enabled: boolean;
  endpoint: string;
  model: string;
  apiKey: string; // Runtime memory only — NEVER persisted to localStorage
}

/** Optional cloud keys for enhanced Voice (Whisper) and Receipt Vision (Gemini/OpenAI).
 *  Strictly kept in runtime memory — NEVER persisted to localStorage or committed. */
export interface MultimodalApiKeys {
  groqApiKey: string;
  geminiApiKey: string;
  openaiApiKey: string;
}

export interface RecurringLeak {
  key: string;
  label: string;
  category: ExpenseCategory;
  kind: 'subscription' | 'habit';
  count: number;
  averageAmount: number;
  weeklyEstimate: number;
  monthlyEstimate: number;
  annualEstimate: number;
  frequencyLabel: string;
}

export interface CategoryTotal {
  category: ExpenseCategory;
  total: number;
  count: number;
  percent: number;
}

export interface WeeklyTrendPoint {
  weekStart: string;
  label: string;
  total: number;
  smallTotal: number;
  largeTotal: number;
  recurringTotal: number;
}

export interface HeatmapDay {
  date: string; // YYYY-MM-DD
  spent: number;
  saved: number;
  expenseCount: number;
  isNoSpend: boolean;
  isOverDailyPace: boolean;
  isFuture: boolean;
  level: 0 | 1 | 2 | 3 | 4; // 0=neutral/future, 1=over pace, 2=moderate, 3=no-spend, 4=saved (+ no-spend boost)
}

export interface ImpulseCheckData {
  id: string;
  itemName: string;
  amount: number;
  category: ExpenseCategory;
  verdict: 'hold_off' | 'caution' | 'safe';
  weeklySpentBefore: number;
  weeklyRemainingAfter: number;
  overBudgetBy: number;
  primaryGoalId?: string;
  primaryGoalName?: string;
  goalPctIfSaved: number;
  delayWeeks: number;
  status: 'pending' | 'skipped' | 'bought';
  resolvedAt?: string;
}

export interface ReceiptScanData {
  id: string;
  merchant: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  recurring: boolean;
  rawText: string;
  thumbnailDataUrl?: string;
  engine: 'tesseract_ocr' | 'gemini_vision' | 'openai_vision';
  status: 'pending' | 'logged' | 'skipped';
}

export type ChatCard =
  | { type: 'expenses_logged'; expenseIds: string[] }
  | { type: 'goal_updated'; goalId: string; delta?: number }
  | { type: 'goals_overview' }
  | { type: 'weekly_digest'; digest: WeeklyCheckIn }
  | { type: 'category_chart'; periodLabel: string }
  | { type: 'leaks_summary' }
  | { type: 'reminder_status' }
  | { type: 'help_guide' }
  | { type: 'impulse_check'; check: ImpulseCheckData }
  | { type: 'receipt_scanned'; receipt: ReceiptScanData };

export interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  timestamp: string; // ISO string
  card?: ChatCard;
  suggestions?: string[];
  aiSupplement?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning';
}

export interface PersistedPocketData {
  version: number;
  currency: CurrencyCode;
  weeklyBudget: number;
  smallExpenseThreshold: number;
  theme: ThemeMode;
  expenses: Expense[];
  goals: SavingsGoal[];
  reminder: WeeklyReminderConfig;
  checkIns: WeeklyCheckIn[];
  customRules: CustomCategoryRule[];
  messages: ChatMessage[];
  resistedSavings: number;
  resistedCount: number;
  aiCoachMeta: {
    enabled: boolean;
    endpoint: string;
    model: string;
  };
}
