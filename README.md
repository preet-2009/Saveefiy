# Saveefiy

**Saveefiy** is a student expense and savings chatbot with a pure black & snow-white **DotMorph** UI, ambient snowfall, and a custom sculpted chrome **S** crest.

It helps students stop overspending on small, recurring expenses and build weekly savings habits through one conversational interface:

- **Auto-Categorized Expense Tracking** — Type naturally (`chai 25, auto 45 and xerox 30` or `Paid 199 monthly for Netflix`). Saveefiy categorizes spends across 9 student categories, flags small and recurring expenses, learns custom merchant rules when you recategorize an item, and supports CSV import/export.
- **Small & Recurring Leak Detection** — Flags both explicit subscriptions and repeated small purchases over the last 30 days with monthly and annual projections.
- **Savings Goals & Leak Simulator** — Create goals via chat (`Save 4000 for headphones in 8 weeks`) or the Goals view, track weekly/daily pace and savings streaks, log deposits, and simulate how cutting specific leaks speeds up hitting your goal.
- **Weekly Reminders & Check-Ins** — Schedule weekly check-in reminders (`Remind me every Sunday at 7pm`), preview weekly digests inside chat, opt in to browser notifications, or download a recurring `.ics` calendar reminder.
- **Private & Offline-First** — Runs 100% offline in the browser with `localStorage` persistence (default `INR`, switchable to `USD`, `EUR`, or `GBP`). Includes an optional OpenAI-compatible AI Coach in Settings whose API key is kept strictly in runtime memory.

## Tech Stack

- React 18, TypeScript, Vite
- Tailwind CSS (monochrome `#050505` / `#ffffff` design system)
- Custom HTML5 Canvas `DotMorph` particle-swarm & ambient snow engines
- ECharts (grayscale category donut & weekly stacked bar charts)
- Zustand, PapaParse, Lucide Icons, Vitest

## Local Development

```bash
npm install
npm run dev
```

## Checks & Build

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
