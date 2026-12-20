import { X, RotateCcw, Trash2, Sparkles } from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import { CURRENCY_LIST, CURRENCIES } from '../../lib/currency';
import type { CurrencyCode } from '../../types/finance';

export function SettingsModal() {
  const open = usePocketStore((s) => s.settingsOpen);
  const setOpen = usePocketStore((s) => s.setSettingsOpen);
  const currency = usePocketStore((s) => s.currency);
  const setCurrency = usePocketStore((s) => s.setCurrency);
  const weeklyBudget = usePocketStore((s) => s.weeklyBudget);
  const setWeeklyBudget = usePocketStore((s) => s.setWeeklyBudget);
  const smallThreshold = usePocketStore((s) => s.smallExpenseThreshold);
  const setSmallThreshold = usePocketStore((s) => s.setSmallExpenseThreshold);
  const aiCoach = usePocketStore((s) => s.aiCoach);
  const setAiCoach = usePocketStore((s) => s.setAiCoach);
  const apiKeys = usePocketStore((s) => s.apiKeys);
  const setApiKeys = usePocketStore((s) => s.setApiKeys);
  const loadSampleData = usePocketStore((s) => s.loadSampleData);
  const clearAllData = usePocketStore((s) => s.clearAllData);

  if (!open) return null;

  const meta = CURRENCIES[currency];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Saveefiy settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="bg-[#0e0e10] border border-white/20 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-float">
        <div className="flex items-center justify-between mb-5 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-xl font-display font-bold text-white">Settings</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Budgets, small-expense leak limit, and optional AI Coach.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Currency */}
          <div className="space-y-1.5">
            <label htmlFor="currency-select" className="text-xs font-semibold text-zinc-300 block">
              Currency
            </label>
            <select
              id="currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode, true)}
              className="w-full rounded-xl bg-[#18181b] border border-white/12 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/40"
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-zinc-500">
              Updates budget and small-expense threshold defaults automatically.
            </p>
          </div>

          {/* Weekly budget & small threshold */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="weekly-budget" className="text-xs font-semibold text-zinc-300 block">
                Weekly Budget ({meta.symbol})
              </label>
              <input
                id="weekly-budget"
                type="number"
                min={1}
                step="any"
                value={weeklyBudget}
                onChange={(e) => setWeeklyBudget(Number.parseFloat(e.target.value))}
                className="w-full rounded-xl bg-[#18181b] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white outline-none focus:border-white/40"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="small-threshold" className="text-xs font-semibold text-zinc-300 block">
                Small Expense Limit ({meta.symbol})
              </label>
              <input
                id="small-threshold"
                type="number"
                min={1}
                step="any"
                value={smallThreshold}
                onChange={(e) => setSmallThreshold(Number.parseFloat(e.target.value))}
                className="w-full rounded-xl bg-[#18181b] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white outline-none focus:border-white/40"
              />
            </div>
          </div>

          {/* Optional AI Coach */}
          <div className="rounded-2xl bg-[#18181b]/80 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-white" />
                <span className="text-xs font-bold text-white">Optional AI Coach (LLM Endpoint)</span>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={aiCoach.enabled}
                  onChange={(e) => setAiCoach({ enabled: e.target.checked })}
                  className="accent-white"
                />
                Enable
              </label>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Saveefiy works 100% offline by default. Optionally attach an OpenAI-compatible chat endpoint for extra advice. API keys stay strictly in memory for this session.
            </p>
            {aiCoach.enabled && (
              <div className="space-y-2.5 pt-1">
                <input
                  type="url"
                  value={aiCoach.endpoint}
                  onChange={(e) => setAiCoach({ endpoint: e.target.value })}
                  placeholder="https://api.openai.com/v1/chat/completions"
                  className="w-full rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={aiCoach.model}
                    onChange={(e) => setAiCoach({ model: e.target.value })}
                    placeholder="gpt-4o-mini"
                    className="rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs font-mono text-white outline-none focus:border-white/40"
                  />
                  <input
                    type="password"
                    value={aiCoach.apiKey}
                    onChange={(e) => setAiCoach({ apiKey: e.target.value })}
                    placeholder="API key (memory only)"
                    className="rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs font-mono text-white outline-none focus:border-white/40"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Optional Voice & Receipt Vision API Keys */}
          <div className="rounded-2xl bg-[#18181b]/80 border border-white/10 p-4 space-y-3">
            <div>
              <span className="text-xs font-bold text-white block">
                Optional Voice &amp; Receipt Vision API Keys
              </span>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                Voice &amp; Receipt scanning already work free with zero keys (Web Speech + offline OCR). Add keys below for higher accuracy — stored <strong className="text-white">strictly in memory</strong> and never saved.
              </p>
            </div>
            <div className="space-y-2">
              <div className="space-y-1">
                <label htmlFor="groq-key" className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Groq API Key (Whisper Voice — fast &amp; free tier)
                </label>
                <input
                  id="groq-key"
                  type="password"
                  value={apiKeys.groqApiKey}
                  onChange={(e) => setApiKeys({ groqApiKey: e.target.value })}
                  placeholder="gsk_..."
                  className="w-full rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs font-mono text-white outline-none focus:border-white/40"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="gemini-key" className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Google Gemini API Key (Receipt &amp; UPI Vision — free tier)
                </label>
                <input
                  id="gemini-key"
                  type="password"
                  value={apiKeys.geminiApiKey}
                  onChange={(e) => setApiKeys({ geminiApiKey: e.target.value })}
                  placeholder="AIza..."
                  className="w-full rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs font-mono text-white outline-none focus:border-white/40"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="openai-key" className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  OpenAI API Key (Fallback for Whisper + Vision)
                </label>
                <input
                  id="openai-key"
                  type="password"
                  value={apiKeys.openaiApiKey}
                  onChange={(e) => setApiKeys({ openaiApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl bg-[#050505] border border-white/15 px-3 py-2 text-xs font-mono text-white outline-none focus:border-white/40"
                />
              </div>
            </div>
          </div>

          {/* Data Controls */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2 justify-between">
            <button
              type="button"
              onClick={() => {
                loadSampleData();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181b] border border-white/15 hover:border-white/35 text-xs font-semibold text-white transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Sample Data
            </button>

            <button
              type="button"
              onClick={() => {
                clearAllData();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-transparent border border-white/15 hover:bg-white hover:text-[#050505] text-xs font-semibold text-zinc-300 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
