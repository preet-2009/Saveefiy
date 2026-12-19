import {
  MessageSquare,
  ReceiptText,
  Target,
  BarChart3,
  Settings,
  HelpCircle,
  Bell,
} from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import type { ActiveView } from '../../types/finance';
import { SaveefiyCrest } from '../ui/SaveefiyCrest';
import { DotMorph } from '../../lib/dotMorph';

interface TopbarProps {
  onOpenHelp: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string; Icon: typeof MessageSquare }> = [
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'expenses', label: 'Expenses', Icon: ReceiptText },
  { id: 'goals', label: 'Goals', Icon: Target },
  { id: 'insights', label: 'Insights & Reminders', Icon: BarChart3 },
];

export function Topbar({ onOpenHelp }: TopbarProps) {
  const activeView = usePocketStore((s) => s.activeView);
  const setActiveView = usePocketStore((s) => s.setActiveView);
  const setSettingsOpen = usePocketStore((s) => s.setSettingsOpen);
  const reminderBannerDue = usePocketStore((s) => s.reminderBannerDue);
  const triggerWeeklyCheckIn = usePocketStore((s) => s.triggerWeeklyCheckIn);
  const aiEnabled = usePocketStore((s) => s.aiCoach.enabled && Boolean(s.aiCoach.endpoint.trim()));

  const navigateWithMorph = (target: ActiveView, triggerEl: HTMLElement | null) => {
    if (target === activeView) return;
    const mainEl = document.getElementById('main-content');
    const sourcePts = DotMorph.capture(mainEl ?? triggerEl, 190);
    setActiveView(target);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const destEl = document.getElementById('main-content');
        DotMorph.playTo(sourcePts, destEl, {
          duration: 760,
          count: 190,
          revealAt: 0.42,
        });
      });
    });
  };

  return (
    <header className="sticky top-0 z-30 h-[60px] border-b border-white/10 bg-[#050505]/85 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-2 relative">
        {/* Left — minimal icon navigation */}
        <nav aria-label="Primary navigation" className="flex items-center gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={(e) => navigateWithMorph(id, e.currentTarget)}
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={`p-2 rounded-lg transition border ${
                  active
                    ? 'bg-white/[0.1] border-white/25 text-white'
                    : 'bg-transparent border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={(e) => {
              DotMorph.burst(e.currentTarget, 48);
              setSettingsOpen(true);
            }}
            title="Settings"
            aria-label="Open settings"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              DotMorph.burst(e.currentTarget, 48);
              onOpenHelp();
            }}
            title="About & Commands"
            aria-label="Open help guide"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition hidden sm:flex"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>
        </nav>

        {/* Center — Sculpted octagonal chrome Saveefiy brand pill */}
        <div className="sm:absolute sm:left-1/2 sm:-translate-x-1/2 flex items-center">
          <button
            type="button"
            onClick={(e) => navigateWithMorph('chat', e.currentTarget)}
            className="brand-pill"
            id="brandPill"
            aria-label="Saveefiy Student Expense & Savings Home"
            title="Saveefiy — Student Expense & Savings Coach"
          >
            <SaveefiyCrest size={24} variant="topbar" />
            <span className="font-display font-bold text-[14.5px] tracking-[1.6px] text-white">
              Saveefiy
            </span>
            {aiEnabled && (
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-white/10 text-zinc-300 border border-white/15">
                AI+
              </span>
            )}
          </button>
        </div>

        {/* Right — Weekly Check-In trigger */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              const pill = document.getElementById('brandPill');
              DotMorph.burst(pill ?? e.currentTarget, 70);
              triggerWeeklyCheckIn({ openChat: true });
            }}
            title="Run Weekly Check-In Digest in Chat"
            aria-label="Run weekly check-in"
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium transition ${
              reminderBannerDue
                ? 'bg-white text-[#050505] border-white shadow-[0_0_20px_rgba(255,255,255,0.3)]'
                : 'bg-[#0e0e10] border-white/12 text-zinc-300 hover:text-white hover:border-white/30'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Check-In</span>
            {reminderBannerDue && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#050505]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
