import { useEffect, useRef, useState } from 'react';
import { Send, Bell, Clock, RotateCcw, Sparkles, ReceiptText, Repeat, Target, CalendarCheck } from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';
import { CURRENCIES } from '../../lib/currency';
import { SaveefiyCrest } from '../ui/SaveefiyCrest';
import { SnowInputDecor } from '../ui/SnowInputDecor';
import { ChatMessageCard } from './ChatMessageCard';
import { DotMorph } from '../../lib/dotMorph';

export function ChatWorkspace() {
  const messages = usePocketStore((s) => s.messages);
  const currency = usePocketStore((s) => s.currency);
  const aiLoading = usePocketStore((s) => s.aiLoading);
  const reminderBannerDue = usePocketStore((s) => s.reminderBannerDue);
  const sendChatMessage = usePocketStore((s) => s.sendChatMessage);
  const clearChat = usePocketStore((s) => s.clearChat);
  const triggerWeeklyCheckIn = usePocketStore((s) => s.triggerWeeklyCheckIn);
  const snoozeWeeklyReminder = usePocketStore((s) => s.snoozeWeeklyReminder);

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevLenRef = useRef(messages.length);

  const meta = CURRENCIES[currency];
  const isEmpty = messages.length === 0;

  const starterCards = [
    {
      title: 'Log & categorize spends',
      desc: 'Auto-sort coffee, rides, prints & snacks',
      prompt: `chai ${currency === 'INR' ? '25' : '2'}, auto ${currency === 'INR' ? '45' : '3'}, xerox ${currency === 'INR' ? '30' : '2'}`,
      Icon: ReceiptText,
    },
    {
      title: 'Spot recurring leaks',
      desc: 'Catch repeated habits & subscriptions',
      prompt: 'Where am I overspending?',
      Icon: Repeat,
    },
    {
      title: 'Set a savings goal',
      desc: 'Turn spare cash into weekly milestones',
      prompt: `Save ${currency === 'INR' ? '4000' : '160'} for headphones in 8 weeks`,
      Icon: Target,
    },
    {
      title: 'Weekly check-in digest',
      desc: 'Spending vs budget & savings pace',
      prompt: 'weekly report',
      Icon: CalendarCheck,
    },
  ];

  // Auto-scroll inner chat panel & trigger Saveefiy's top-pill DotMorph into new bot replies!
  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      const latest = messages[messages.length - 1];
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
        if (latest && latest.role === 'bot') {
          const brandEl = document.getElementById('brandPill');
          const rowEl = document.querySelector(`[data-msg-id="${latest.id}"]`);
          const bubbleEl = rowEl?.querySelector('.saveefiy-bot-bubble') ?? null;
          const avatarEl = rowEl?.querySelector('.saveefiy-bot-avatar') ?? null;
          if (brandEl && bubbleEl) {
            const pts = DotMorph.capture(brandEl, 95);
            const targets = avatarEl ? [avatarEl, bubbleEl] : [bubbleEl];
            DotMorph.playTo(pts, targets, {
              duration: 780,
              count: 95,
              outlineOnly: true,
              noBlur: true,
              revealAt: 0.44,
            });
          }
        }
      });
    }
    prevLenRef.current = messages.length;
  }, [messages]);

  const dispatchPrompt = async (text: string, originEl?: Element | null) => {
    const q = text.trim();
    if (!q) return;
    if (isEmpty && originEl) {
      const hero = document.getElementById('welcomeHero');
      const pts = DotMorph.capture(hero ?? originEl, 180);
      await sendChatMessage(q);
      requestAnimationFrame(() => {
        const msgBox = scrollRef.current?.querySelector('.saveefiy-user-bubble') ?? null;
        if (pts && msgBox) {
          DotMorph.playTo(pts, msgBox, { duration: 680, count: 140, revealAt: 0.42 });
        }
      });
      return;
    }
    if (originEl) {
      DotMorph.burst(originEl, 42);
    }
    await sendChatMessage(q);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    const sendBtn = document.getElementById('saveefiySendBtn');
    await dispatchPrompt(q, sendBtn);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e as unknown as React.FormEvent);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-60px)] relative">
      {/* Weekly Reminder Due Banner */}
      {reminderBannerDue && (
        <div className="max-w-[780px] w-full mx-auto px-4 pt-3 z-10">
          <div
            role="status"
            className="rounded-2xl bg-[#111114]/95 border border-white/25 p-3 flex flex-wrap items-center justify-between gap-3 shadow-panel"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white text-[#050505] flex items-center justify-center shrink-0">
                <Bell className="w-3.5 h-3.5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-white">Weekly check-in reminder is due</p>
                <p className="text-[11px] text-zinc-400">
                  Review small recurring spends and keep your savings streak moving.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => snoozeWeeklyReminder(24)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-zinc-300 hover:text-white transition"
              >
                <Clock className="w-3 h-3" />
                Snooze
              </button>
              <button
                type="button"
                onClick={() => triggerWeeklyCheckIn({ openChat: true })}
                className="px-3 py-1.5 rounded-full bg-white text-[#050505] text-[11px] font-bold hover:opacity-90 transition"
              >
                View Digest
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Message / Welcome Scroll Region */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6">
        {isEmpty ? (
          <section
            id="welcomeHero"
            aria-label="Saveefiy student finance welcome"
            className="min-h-full flex flex-col items-center justify-center text-center py-8 gap-4 max-w-[720px] mx-auto"
          >
            <SaveefiyCrest variant="hero" />

            <div className="presence-pill">
              <span className="presence-dot" />
              <span>Tracks small spends, goals &amp; weekly reminders</span>
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-white">
              Ready to save smarter?
            </h1>

            <p className="text-sm sm:text-[15px] text-zinc-400 max-w-[470px] leading-relaxed">
              Log everyday expenses in plain English. I auto-categorize them, catch small recurring leaks, plan savings goals, and nudge you every week.
            </p>

            {/* 2×2 Monochrome Starter Card Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-[650px] mt-2">
              {starterCards.map(({ title, desc, prompt, Icon }) => (
                <button
                  key={title}
                  type="button"
                  onClick={(e) => void dispatchPrompt(prompt, e.currentTarget)}
                  className="starter-card group"
                >
                  <div className="starter-icon">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <strong className="font-display text-[13.5px] font-semibold text-white truncate">
                      {title}
                    </strong>
                    <span className="text-xs text-zinc-400 truncate">{desc}</span>
                  </div>
                  <span className="starter-arrow" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="max-w-[820px] mx-auto py-6 space-y-5">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={(e) => {
                  const pts = DotMorph.capture(scrollRef.current, 160);
                  clearChat();
                  requestAnimationFrame(() => {
                    const hero = document.getElementById('welcomeHero');
                    if (pts && hero) DotMorph.playTo(pts, hero, { duration: 760, count: 160 });
                  });
                  DotMorph.burst(e.currentTarget, 36);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0e0e10] border border-white/12 text-xs text-zinc-400 hover:text-white hover:border-white/30 transition"
              >
                <RotateCcw className="w-3 h-3" />
                New Chat
              </button>
            </div>

            {messages.map((msg) => (
              <ChatMessageCard key={msg.id} message={msg} />
            ))}

            {aiLoading && (
              <div className="flex items-start gap-3">
                <span className="saveefiy-bot-avatar w-[34px] h-[34px] rounded-[10px] bg-[#0b0b0d] border border-white/25 flex items-center justify-center shrink-0">
                  <SaveefiyCrest size={20} variant="avatar" />
                </span>
                <div className="rounded-2xl bg-[#0e0e10] border border-white/12 px-4 py-3 text-xs text-zinc-300 font-mono inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                  Thinking with connected AI Coach…
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Snow-Capped Frosted Composer */}
      <div className="px-4 sm:px-5 pt-2 pb-4 bg-gradient-to-t from-[#050505] via-[#050505]/92 to-transparent relative z-10">
        <div className="max-w-[780px] mx-auto">
          <form onSubmit={(e) => void handleSubmit(e)} className="saveefiy-input-box">
            <SnowInputDecor />

            <textarea
              ref={inputRef}
              id="messageInput"
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder={`Log spend ("coffee ${meta.symbol}120"), set goal, or ask "weekly report"...`}
              aria-label="Message Saveefiy"
              className="flex-1 bg-transparent border-0 outline-none resize-none text-[15px] text-white placeholder:text-zinc-500 px-2.5 py-1.5 leading-snug max-h-[140px]"
            />

            <button
              id="saveefiySendBtn"
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="saveefiy-send-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" strokeWidth={2.3} />
            </button>
          </form>

          <p className="text-center text-[11px] text-zinc-500 mt-2 tracking-wide">
            Saveefiy categorizes expenses, tracks savings goals &amp; sends weekly reminders · Press Enter to send
          </p>
        </div>
      </div>
    </div>
  );
}
