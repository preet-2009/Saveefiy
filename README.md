# Saveefiy

**Saveefiy** is a student expense and savings chatbot with a pure black & snow-white **DotMorph** UI, ambient snowfall, and a custom sculpted chrome **S** crest.

It helps students stop overspending on small, recurring expenses and build weekly savings habits through one conversational interface:

- **Voice Expense Logging** — Tap the mic button inside the snow-capped bar and speak naturally using the built-in browser Web Speech API (zero API keys needed).
- **Receipt & UPI Screenshot Scanner** — Click the image icon or drag-and-drop a bill or GPay/PhonePe/Paytm screenshot straight into chat. Runs 100% offline via lazy-loaded **Tesseract.js OCR**.
- **Impulse Shield ("Should I Buy This?")** — Ask `Should I buy a 900 hoodie?` before spending. Saveefiy checks your remaining weekly budget and goal delay impact, then lets you hit **Skip & Save** to move the resisted amount straight into your goal with a DotMorph burst.
- **Split-Bill Mode** — Log `pizza 600 split 3 ways with Rahul and Priya` and Saveefiy records only your share (`₹200`) with clickable settlement chips to track who paid you back.
- **Auto-Categorized Expense Tracking** — Type multiple items at once (`chai 25, auto 45 and xerox 30` or `Paid 199 monthly for Netflix`). Learns custom merchant rules when you recategorize an item, plus CSV import/export.
- **No-Spend & Savings Habit Heatmap** — 20-week GitHub-style glowing monochrome calendar grid on Insights & Reminders highlighting savings days, no-spend days, daily pace, discipline streaks, and resisted impulse wins.
- **Savings Goals & Leak Simulator** — Create goals via chat (`Save 4000 for headphones in 8 weeks`), track weekly/daily pace and streaks, and simulate how cutting specific recurring leaks speeds up hitting your goal.
- **Weekly Reminders & Check-Ins** — Schedule weekly check-in reminders (`Remind me every Sunday at 7pm`), preview digests in chat, opt in to browser notifications, or download recurring `.ics` calendar invites.

## Tech Stack

- React 18, TypeScript, Vite
- Tailwind CSS (monochrome `#050505` / `#ffffff` design system)
- Custom HTML5 Canvas `DotMorph` particle-swarm & ambient snow engines
- Tesseract.js OCR (lazy-loaded), Web Speech API, ECharts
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
