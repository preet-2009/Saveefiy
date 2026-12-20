import { X } from 'lucide-react';
import { SaveefiyCrest } from '../ui/SaveefiyCrest';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="About Saveefiy"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#0e0e10] border border-white/20 rounded-3xl w-full max-w-md max-h-[88vh] overflow-y-auto shadow-float">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <SaveefiyCrest size={22} variant="topbar" />
            <span className="font-display font-bold text-sm tracking-wider text-white">
              ABOUT SAVEEFIY
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition"
            aria-label="Close about dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm text-zinc-300 leading-relaxed">
          <div>
            <h3 className="font-display font-semibold text-white mb-1">Student Expense &amp; Savings Coach</h3>
            <p className="text-xs text-zinc-400">
              Saveefiy pairs a pure black &amp; snow-white DotMorph experience with smart student expense tracking, recurring leak detection, savings goals, and weekly check-in reminders.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-display font-semibold text-white text-xs uppercase tracking-wider">
              Chat Commands to Try
            </h3>
            <ul className="space-y-1.5 text-xs text-zinc-400">
              <li>
                <strong className="text-white">Voice logging:</strong> Tap the mic icon in the input bar and speak your expenses
              </li>
              <li>
                <strong className="text-white">Receipt scanner:</strong> Upload or drag-and-drop any bill or UPI screenshot
              </li>
              <li>
                <strong className="text-white">Split bills:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">pizza 600 split 3 ways with Rahul and Priya</code>
              </li>
              <li>
                <strong className="text-white">Impulse Shield:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Should I buy a 900 hoodie?</code>
              </li>
              <li>
                <strong className="text-white">Log expenses:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">chai 25, auto 45, xerox 30</code>
              </li>
              <li>
                <strong className="text-white">Track subscriptions:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Spotify 59 monthly</code>
              </li>
              <li>
                <strong className="text-white">Set a goal:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Save 4000 for headphones in 8 weeks</code>
              </li>
              <li>
                <strong className="text-white">Log savings:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Saved 500 toward headphones</code>
              </li>
              <li>
                <strong className="text-white">Spot leaks:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Where am I overspending?</code>
              </li>
              <li>
                <strong className="text-white">Weekly reminders:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">Remind me every Sunday at 7pm</code>
              </li>
              <li>
                <strong className="text-white">Instant digest:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white font-mono">weekly report</code>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
