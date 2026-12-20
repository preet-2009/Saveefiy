import { create } from 'zustand';
import type {
  ActiveView,
  AiCoachConfig,
  ChatMessage,
  CurrencyCode,
  CustomCategoryRule,
  Expense,
  ExpenseCategory,
  MultimodalApiKeys,
  PersistedPocketData,
  ReceiptScanData,
  RecurringFrequency,
  SavingsGoal,
  ThemeMode,
  ToastItem,
  WeeklyCheckIn,
  WeeklyReminderConfig,
} from '../types/finance';
import { createSeedData } from '../data/seedData';
import { CURRENCIES, formatMoney } from '../lib/currency';
import { normalizeMerchantKey } from '../lib/categories';
import { buildWeeklyCheckIn, isWeeklyCheckInDue, sendBrowserNotification } from '../lib/reminders';
import { processChatMessage } from '../lib/chatEngine';
import { askOptionalAiCoach } from '../lib/aiCoachAdapter';
import { getWeekStart, toLocalDateStr } from '../lib/dateUtils';

const STORAGE_KEY = 'saveefiy_state_v1';
const STORAGE_VERSION = 2;

function loadPersistedState(): PersistedPocketData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPocketData>;
    if (parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.expenses) || !Array.isArray(parsed.goals)) {
      return null;
    }
    return {
      version: STORAGE_VERSION,
      currency: parsed.currency ?? 'INR',
      weeklyBudget:
        typeof parsed.weeklyBudget === 'number' && parsed.weeklyBudget > 0
          ? parsed.weeklyBudget
          : CURRENCIES[parsed.currency ?? 'INR'].defaultWeeklyBudget,
      smallExpenseThreshold:
        typeof parsed.smallExpenseThreshold === 'number' && parsed.smallExpenseThreshold > 0
          ? parsed.smallExpenseThreshold
          : CURRENCIES[parsed.currency ?? 'INR'].defaultSmallThreshold,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      expenses: parsed.expenses,
      goals: parsed.goals,
      reminder: parsed.reminder ?? {
        enabled: true,
        dayOfWeek: 0,
        time: '19:00',
        browserNotifications: false,
      },
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      resistedSavings:
        typeof parsed.resistedSavings === 'number' && parsed.resistedSavings >= 0
          ? parsed.resistedSavings
          : 0,
      resistedCount:
        typeof parsed.resistedCount === 'number' && parsed.resistedCount >= 0
          ? parsed.resistedCount
          : 0,
      aiCoachMeta: parsed.aiCoachMeta ?? { enabled: false, endpoint: '', model: 'gpt-4o-mini' },
    };
  } catch {
    return null;
  }
}

function saveState(state: {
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
  aiCoach: AiCoachConfig;
}) {
  try {
    const payload: PersistedPocketData = {
      version: STORAGE_VERSION,
      currency: state.currency,
      weeklyBudget: state.weeklyBudget,
      smallExpenseThreshold: state.smallExpenseThreshold,
      theme: state.theme,
      expenses: state.expenses,
      goals: state.goals,
      reminder: state.reminder,
      checkIns: state.checkIns.slice(0, 26),
      customRules: state.customRules,
      messages: state.messages.slice(-80),
      resistedSavings: state.resistedSavings,
      resistedCount: state.resistedCount,
      aiCoachMeta: {
        enabled: state.aiCoach.enabled,
        endpoint: state.aiCoach.endpoint,
        model: state.aiCoach.model,
        // Intentionally omit apiKey so secrets are never persisted
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

function applyThemeAttr(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

const persisted = loadPersistedState();
const defaultSeed = persisted ? null : createSeedData('INR');
const initialTheme: ThemeMode = persisted?.theme ?? 'dark';
applyThemeAttr(initialTheme);

interface PocketStoreState {
  activeView: ActiveView;
  settingsOpen: boolean;
  theme: ThemeMode;
  currency: CurrencyCode;
  weeklyBudget: number;
  smallExpenseThreshold: number;
  expenses: Expense[];
  goals: SavingsGoal[];
  reminder: WeeklyReminderConfig;
  checkIns: WeeklyCheckIn[];
  customRules: CustomCategoryRule[];
  messages: ChatMessage[];
  resistedSavings: number;
  resistedCount: number;
  aiCoach: AiCoachConfig;
  apiKeys: MultimodalApiKeys;
  aiLoading: boolean;
  toasts: ToastItem[];
  reminderBannerDue: boolean;

  setActiveView: (view: ActiveView) => void;
  setSettingsOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setCurrency: (currency: CurrencyCode, adjustDefaults?: boolean) => void;
  setWeeklyBudget: (amount: number) => void;
  setSmallExpenseThreshold: (amount: number) => void;
  setAiCoach: (patch: Partial<AiCoachConfig>) => void;
  setApiKeys: (patch: Partial<MultimodalApiKeys>) => void;

  sendChatMessage: (text: string, source?: 'chat' | 'voice') => Promise<void>;
  clearChat: () => void;

  appendReceiptScanMessage: (receipt: ReceiptScanData) => void;
  resolveReceiptScan: (messageId: string, decision: 'logged' | 'skipped', draft: ReceiptScanData, targetGoalId?: string) => void;
  resolveImpulseCheck: (messageId: string, decision: 'skipped' | 'bought', targetGoalId?: string) => void;
  toggleSplitParticipantSettled: (expenseId: string, participantName: string) => void;

  addExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  importExpenses: (expenses: Expense[]) => void;
  updateExpense: (id: string, patch: Partial<Expense>, learnCategoryRule?: boolean) => void;
  deleteExpense: (id: string) => void;

  createGoal: (goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'contributions' | 'savedAmount'> & { savedAmount?: number }) => void;
  contributeToGoal: (goalId: string, amount: number, note?: string, date?: string, silent?: boolean) => void;
  deleteGoal: (goalId: string) => void;

  updateReminder: (patch: Partial<WeeklyReminderConfig>) => void;
  checkWeeklyReminderDue: () => void;
  triggerWeeklyCheckIn: (options?: { openChat?: boolean; notifyBrowser?: boolean }) => WeeklyCheckIn;
  snoozeWeeklyReminder: (hours?: number) => void;

  loadSampleData: () => void;
  clearAllData: () => void;

  pushToast: (title: string, description?: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

let toastSeq = 0;

export const usePocketStore = create<PocketStoreState>((set, get) => {
  const persist = () => {
    const s = get();
    saveState(s);
  };

  return {
    activeView: 'chat',
    settingsOpen: false,
    theme: initialTheme,
    currency: persisted?.currency ?? 'INR',
    weeklyBudget: persisted?.weeklyBudget ?? CURRENCIES.INR.defaultWeeklyBudget,
    smallExpenseThreshold: persisted?.smallExpenseThreshold ?? CURRENCIES.INR.defaultSmallThreshold,
    expenses: persisted?.expenses ?? defaultSeed?.expenses ?? [],
    goals: persisted?.goals ?? defaultSeed?.goals ?? [],
    reminder: persisted?.reminder ?? defaultSeed?.reminder ?? {
      enabled: true,
      dayOfWeek: 0,
      time: '19:00',
      browserNotifications: false,
    },
    checkIns: persisted?.checkIns ?? [],
    customRules: persisted?.customRules ?? [],
    messages: persisted?.messages ?? defaultSeed?.messages ?? [],
    resistedSavings: persisted?.resistedSavings ?? 0,
    resistedCount: persisted?.resistedCount ?? 0,
    aiCoach: {
      enabled: persisted?.aiCoachMeta.enabled ?? false,
      endpoint: persisted?.aiCoachMeta.endpoint ?? '',
      model: persisted?.aiCoachMeta.model ?? 'gpt-4o-mini',
      apiKey: '',
    },
    apiKeys: {
      groqApiKey: '',
      geminiApiKey: '',
      openaiApiKey: '',
    },
    aiLoading: false,
    toasts: [],
    reminderBannerDue: false,

    setActiveView: (view) => set({ activeView: view }),
    setSettingsOpen: (open) => set({ settingsOpen: open }),

    toggleTheme: () => {
      const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
      applyThemeAttr(next);
      set({ theme: next });
      persist();
    },

    setCurrency: (currency, adjustDefaults = true) => {
      const meta = CURRENCIES[currency];
      set((s) => ({
        currency,
        weeklyBudget: adjustDefaults ? meta.defaultWeeklyBudget : s.weeklyBudget,
        smallExpenseThreshold: adjustDefaults ? meta.defaultSmallThreshold : s.smallExpenseThreshold,
      }));
      persist();
      get().pushToast(`Currency switched to ${meta.code}`, `Default formatting set to ${meta.symbol}`);
    },

    setWeeklyBudget: (amount) => {
      if (!Number.isFinite(amount) || amount <= 0) return;
      set({ weeklyBudget: Math.round(amount * 100) / 100 });
      persist();
    },

    setSmallExpenseThreshold: (amount) => {
      if (!Number.isFinite(amount) || amount <= 0) return;
      set({ smallExpenseThreshold: Math.round(amount * 100) / 100 });
      persist();
    },

    setAiCoach: (patch) => {
      set((s) => ({ aiCoach: { ...s.aiCoach, ...patch } }));
      persist();
    },

    setApiKeys: (patch) => {
      // Strictly runtime memory only — never written to localStorage
      set((s) => ({ apiKeys: { ...s.apiKeys, ...patch } }));
    },

    sendChatMessage: async (text, source = 'chat') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date();
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: now.toISOString(),
      };

      const stateBefore = get();
      const result = processChatMessage(trimmed, {
        expenses: stateBefore.expenses,
        goals: stateBefore.goals,
        currency: stateBefore.currency,
        weeklyBudget: stateBefore.weeklyBudget,
        smallThreshold: stateBefore.smallExpenseThreshold,
        reminder: stateBefore.reminder,
        customRules: stateBefore.customRules,
        now,
        source,
      });

      // Apply actions cleanly
      let nextExpenses = [...stateBefore.expenses];
      let nextGoals = [...stateBefore.goals];
      let nextReminder = { ...stateBefore.reminder };
      let nextCheckIns = [...stateBefore.checkIns];
      let nextRules = [...stateBefore.customRules];
      let nextBudget = stateBefore.weeklyBudget;
      let nextThreshold = stateBefore.smallExpenseThreshold;
      let nextBannerDue = stateBefore.reminderBannerDue;

      for (const action of result.actions) {
        switch (action.type) {
          case 'add_expenses':
            nextExpenses = [...action.expenses, ...nextExpenses];
            break;
          case 'delete_expense':
            nextExpenses = nextExpenses.filter((e) => e.id !== action.id);
            break;
          case 'update_expense_category': {
            const target = nextExpenses.find((e) => e.id === action.id);
            nextExpenses = nextExpenses.map((e) =>
              e.id === action.id ? { ...e, category: action.category } : e,
            );
            if (target && action.learnRule) {
              const kw = normalizeMerchantKey(target.title);
              if (kw) {
                nextRules = [
                  ...nextRules.filter((r) => r.keyword !== kw),
                  { keyword: kw, category: action.category },
                ];
              }
            }
            break;
          }
          case 'create_goal':
            nextGoals = [action.goal, ...nextGoals];
            get().pushToast('Savings goal created', action.goal.name, 'success');
            break;
          case 'contribute_goal':
            nextGoals = nextGoals.map((g) => {
              if (g.id !== action.goalId) return g;
              const newSaved = Math.round((g.savedAmount + action.amount) * 100) / 100;
              const completedNow = newSaved >= g.targetAmount && !g.completedAt;
              if (completedNow) {
                get().pushToast('Goal completed!', `${g.name} is 100% funded`, 'success');
              }
              return {
                ...g,
                savedAmount: newSaved,
                completedAt: completedNow ? now.toISOString() : g.completedAt,
                contributions: [
                  ...g.contributions,
                  {
                    id: `contrib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    amount: action.amount,
                    date: action.date,
                    note: action.note,
                  },
                ],
              };
            });
            break;
          case 'update_reminder':
            nextReminder = { ...nextReminder, ...action.patch };
            break;
          case 'record_check_in':
            nextCheckIns = [action.checkIn, ...nextCheckIns];
            nextReminder = {
              ...nextReminder,
              lastSentAt: now.toISOString(),
              lastCheckInWeekKey: getWeekStart(now),
              snoozedUntil: undefined,
            };
            nextBannerDue = false;
            break;
          case 'set_weekly_budget':
            nextBudget = action.amount;
            break;
          case 'set_small_threshold':
            nextThreshold = action.amount;
            break;
        }
      }

      const botMsgId = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const botMsg: ChatMessage = {
        id: botMsgId,
        role: 'bot',
        text: result.reply,
        timestamp: new Date(now.getTime() + 10).toISOString(),
        card: result.card,
        suggestions: result.suggestions,
      };

      set({
        expenses: nextExpenses,
        goals: nextGoals,
        reminder: nextReminder,
        checkIns: nextCheckIns,
        customRules: nextRules,
        weeklyBudget: nextBudget,
        smallExpenseThreshold: nextThreshold,
        reminderBannerDue: nextBannerDue,
        messages: [...stateBefore.messages, userMsg, botMsg],
      });
      persist();

      // Optional AI Coach supplement (strictly opt-in)
      const aiCfg = get().aiCoach;
      if (aiCfg.enabled && aiCfg.endpoint.trim()) {
        set({ aiLoading: true });
        try {
          const supplement = await askOptionalAiCoach({
            config: aiCfg,
            question: trimmed,
            expenses: get().expenses,
            goals: get().goals,
            currency: get().currency,
            weeklyBudget: get().weeklyBudget,
            smallThreshold: get().smallExpenseThreshold,
          });
          set((s) => ({
            messages: s.messages.map((m) =>
              m.id === botMsgId ? { ...m, aiSupplement: supplement } : m,
            ),
          }));
          persist();
        } catch (err) {
          get().pushToast(
            'Optional AI Coach unavailable',
            err instanceof Error ? err.message : 'Offline engine handled your message.',
            'warning',
          );
        } finally {
          set({ aiLoading: false });
        }
      }
    },

    clearChat: () => {
      set({ messages: [] });
      persist();
    },

    appendReceiptScanMessage: (receipt) => {
      const now = new Date();
      const label =
        receipt.engine === 'gemini_vision'
          ? 'Gemini Vision'
          : receipt.engine === 'openai_vision'
            ? 'OpenAI Vision'
            : 'Offline OCR';
      const userMsg: ChatMessage = {
        id: `user-rcpt-${now.getTime()}`,
        role: 'user',
        text: `📎 Scanned receipt image (${label})`,
        timestamp: now.toISOString(),
      };
      const botMsg: ChatMessage = {
        id: `bot-rcpt-${now.getTime()}`,
        role: 'bot',
        text:
          receipt.amount > 0
            ? `Scanned **${receipt.merchant}** (${formatMoney(receipt.amount, get().currency)}) via **${label}**. Verify the details below and log it (or skip & save it!).`
            : `Read your receipt via **${label}**, though I couldn't spot a clear total. Enter the amount below and confirm.`,
        timestamp: new Date(now.getTime() + 10).toISOString(),
        card: { type: 'receipt_scanned', receipt },
      };
      set((s) => ({ messages: [...s.messages, userMsg, botMsg] }));
      persist();
    },

    resolveReceiptScan: (messageId, decision, draft, targetGoalId) => {
      const state = get();
      const now = new Date();
      const updatedMsgs = state.messages.map((m) => {
        if (m.id !== messageId || m.card?.type !== 'receipt_scanned') return m;
        return {
          ...m,
          card: { ...m.card, receipt: { ...draft, status: decision } },
        };
      });
      set({ messages: updatedMsgs });

      if (decision === 'logged' && draft.amount > 0) {
        get().addExpense({
          title: draft.merchant.trim() || 'Scanned Receipt',
          amount: Math.round(draft.amount * 100) / 100,
          category: draft.category,
          date: draft.date || toLocalDateStr(now),
          recurring: draft.recurring,
          frequency: draft.recurring ? 'monthly' : undefined,
          source: 'receipt',
        });
      } else if (decision === 'skipped' && draft.amount > 0) {
        const goal = state.goals.find((g) => g.id === targetGoalId) ?? state.goals[0];
        if (goal) {
          get().contributeToGoal(goal.id, draft.amount, `Skipped ${draft.merchant}`, undefined, true);
        }
        set((s) => ({
          resistedSavings: Math.round((s.resistedSavings + draft.amount) * 100) / 100,
          resistedCount: s.resistedCount + 1,
        }));
        persist();
        get().pushToast(
          `Saved ${formatMoney(draft.amount, state.currency)}!`,
          goal ? `Moved to ${goal.name}` : 'Counted as an Impulse Win',
          'success',
        );
      } else {
        persist();
      }
    },

    resolveImpulseCheck: (messageId, decision, targetGoalId) => {
      const state = get();
      const msg = state.messages.find((m) => m.id === messageId);
      if (!msg || msg.card?.type !== 'impulse_check') return;
      const check = msg.card.check;
      if (check.status !== 'pending') return;

      const now = new Date();
      set({
        messages: state.messages.map((m) => {
          if (m.id !== messageId || m.card?.type !== 'impulse_check') return m;
          return {
            ...m,
            card: {
              ...m.card,
              check: { ...m.card.check, status: decision, resolvedAt: now.toISOString() },
            },
          };
        }),
      });

      if (decision === 'skipped') {
        const goal = state.goals.find((g) => g.id === (targetGoalId ?? check.primaryGoalId)) ?? state.goals[0];
        if (goal) {
          get().contributeToGoal(goal.id, check.amount, `Skipped buying ${check.itemName}`, undefined, true);
        }
        set((s) => ({
          resistedSavings: Math.round((s.resistedSavings + check.amount) * 100) / 100,
          resistedCount: s.resistedCount + 1,
        }));
        persist();
        get().pushToast(
          `Impulse Win! +${formatMoney(check.amount, state.currency)}`,
          goal ? `Added straight to ${goal.name}` : `Skipped ${check.itemName}`,
          'success',
        );
      } else {
        get().addExpense({
          title: check.itemName,
          amount: check.amount,
          category: check.category,
          date: toLocalDateStr(now),
          recurring: false,
          source: 'chat',
        });
      }
    },

    toggleSplitParticipantSettled: (expenseId, participantName) => {
      set((s) => ({
        expenses: s.expenses.map((e) => {
          if (e.id !== expenseId || !e.split) return e;
          return {
            ...e,
            split: {
              ...e.split,
              participants: e.split.participants.map((p) =>
                p.name === participantName ? { ...p, settled: !p.settled } : p,
              ),
            },
          };
        }),
      }));
      persist();
    },

    addExpense: (expense) => {
      const entry: Expense = {
        ...expense,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      set((s) => ({ expenses: [entry, ...s.expenses] }));
      persist();
      get().pushToast('Expense added', `${entry.title} · ${formatMoney(entry.amount, get().currency)}`, 'success');
    },

    importExpenses: (imported) => {
      if (imported.length === 0) return;
      set((s) => ({ expenses: [...imported, ...s.expenses] }));
      persist();
      get().pushToast(
        `Imported ${imported.length} expenses`,
        'Auto-categorized and added to your history',
        'success',
      );
    },

    updateExpense: (id, patch, learnCategoryRule = false) => {
      const state = get();
      const target = state.expenses.find((e) => e.id === id);
      if (!target) return;

      const updated = state.expenses.map((e) => {
        if (e.id !== id) return e;
        const nextRecurring = patch.recurring ?? e.recurring;
        const nextFrequency: RecurringFrequency | undefined = nextRecurring
          ? patch.frequency ?? e.frequency ?? 'monthly'
          : undefined;
        return { ...e, ...patch, recurring: nextRecurring, frequency: nextFrequency };
      });

      let nextRules = state.customRules;
      if (learnCategoryRule && patch.category) {
        const kw = normalizeMerchantKey(target.title);
        if (kw) {
          nextRules = [
            ...state.customRules.filter((r) => r.keyword !== kw),
            { keyword: kw, category: patch.category as ExpenseCategory },
          ];
        }
      }

      set({ expenses: updated, customRules: nextRules });
      persist();
    },

    deleteExpense: (id) => {
      set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }));
      persist();
      get().pushToast('Expense deleted', undefined, 'info');
    },

    createGoal: (goalInput) => {
      const goal: SavingsGoal = {
        id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: goalInput.name.trim(),
        targetAmount: goalInput.targetAmount,
        savedAmount: goalInput.savedAmount ?? 0,
        targetDate: goalInput.targetDate,
        createdAt: new Date().toISOString(),
        contributions:
          goalInput.savedAmount && goalInput.savedAmount > 0
            ? [{ id: `c-init-${Date.now()}`, amount: goalInput.savedAmount, date: toLocalDateStr(), note: 'Starting balance' }]
            : [],
      };
      set((s) => ({ goals: [goal, ...s.goals] }));
      persist();
      get().pushToast('Savings goal added', goal.name, 'success');
    },

    contributeToGoal: (goalId, amount, note, date, silent = false) => {
      if (!Number.isFinite(amount) || amount <= 0) return;
      const now = new Date();
      let goalName = 'Goal';
      let hitComplete = false;
      set((s) => ({
        goals: s.goals.map((g) => {
          if (g.id !== goalId) return g;
          goalName = g.name;
          const nextSaved = Math.round((g.savedAmount + amount) * 100) / 100;
          if (nextSaved >= g.targetAmount && !g.completedAt) hitComplete = true;
          return {
            ...g,
            savedAmount: nextSaved,
            completedAt: hitComplete ? now.toISOString() : g.completedAt,
            contributions: [
              ...g.contributions,
              {
                id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                amount,
                date: date ?? toLocalDateStr(now),
                note,
              },
            ],
          };
        }),
      }));
      persist();
      if (!silent) {
        get().pushToast(
          hitComplete ? `Goal reached: ${goalName}!` : `Saved ${formatMoney(amount, get().currency)}`,
          hitComplete ? 'Awesome consistency — time to set a new target!' : `Added to ${goalName}`,
          'success',
        );
      }
    },

    deleteGoal: (goalId) => {
      set((s) => ({ goals: s.goals.filter((g) => g.id !== goalId) }));
      persist();
      get().pushToast('Goal removed', undefined, 'info');
    },

    updateReminder: (patch) => {
      set((s) => ({ reminder: { ...s.reminder, ...patch } }));
      persist();
    },

    checkWeeklyReminderDue: () => {
      const s = get();
      const due = isWeeklyCheckInDue(s.reminder, new Date());
      set({ reminderBannerDue: due });
    },

    triggerWeeklyCheckIn: (options) => {
      const s = get();
      const now = new Date();
      const digest = buildWeeklyCheckIn({
        expenses: s.expenses,
        goals: s.goals,
        currency: s.currency,
        weeklyBudget: s.weeklyBudget,
        smallThreshold: s.smallExpenseThreshold,
        now,
      });
      const msg: ChatMessage = {
        id: `digest-msg-${now.getTime()}`,
        role: 'bot',
        text: `Weekly Check-In ready! You spent **${formatMoney(digest.totalSpent, s.currency)}** this week (${digest.smallCount} small purchases totaling ${formatMoney(digest.smallSpent, s.currency)}).`,
        timestamp: now.toISOString(),
        card: { type: 'weekly_digest', digest },
        suggestions: ['Where am I overspending?', 'Show my goals'],
      };

      set({
        checkIns: [digest, ...s.checkIns],
        reminder: {
          ...s.reminder,
          lastSentAt: now.toISOString(),
          lastCheckInWeekKey: getWeekStart(now),
          snoozedUntil: undefined,
        },
        reminderBannerDue: false,
        messages: [...s.messages, msg],
        activeView: options?.openChat ? 'chat' : s.activeView,
      });
      persist();

      if (options?.notifyBrowser ?? s.reminder.browserNotifications) {
        sendBrowserNotification(
          'Saveefiy Weekly Check-In',
          `Spent ${formatMoney(digest.totalSpent, s.currency)} this week. ${digest.tip}`,
        );
      }

      get().pushToast('Weekly check-in posted to chat', digest.tip, 'info');
      return digest;
    },

    snoozeWeeklyReminder: (hours = 24) => {
      const snoozedUntil = new Date(Date.now() + hours * 3_600_000).toISOString();
      set((s) => ({
        reminder: { ...s.reminder, snoozedUntil },
        reminderBannerDue: false,
      }));
      persist();
      get().pushToast('Reminder snoozed', `We'll check back in ${hours} hours`, 'info');
    },

    loadSampleData: () => {
      const cur = get().currency;
      const seed = createSeedData(cur);
      const meta = CURRENCIES[cur];
      set({
        expenses: seed.expenses,
        goals: seed.goals,
        messages: seed.messages,
        reminder: seed.reminder,
        checkIns: [],
        weeklyBudget: meta.defaultWeeklyBudget,
        smallExpenseThreshold: meta.defaultSmallThreshold,
      });
      persist();
      get().pushToast('Sample student data loaded', `Reset with realistic ${cur} expenses & goals`, 'success');
    },

    clearAllData: () => {
      set({
        expenses: [],
        goals: [],
        checkIns: [],
        customRules: [],
        messages: [],
        resistedSavings: 0,
        resistedCount: 0,
      });
      persist();
      get().pushToast('All data cleared', undefined, 'info');
    },

    pushToast: (title, description, tone = 'info') => {
      toastSeq += 1;
      const id = `toast-${Date.now()}-${toastSeq}`;
      set((s) => ({ toasts: [...s.toasts.slice(-3), { id, title, description, tone }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
  };
});
