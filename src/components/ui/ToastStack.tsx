import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, AlertCircle, X } from 'lucide-react';
import { usePocketStore } from '../../store/usePocketStore';

export function ToastStack() {
  const toasts = usePocketStore((s) => s.toasts);
  const dismissToast = usePocketStore((s) => s.dismissToast);

  return (
    <div
      aria-live="polite"
      className="fixed top-[72px] right-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success' ? Check : t.tone === 'warning' ? AlertCircle : Info;

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto rounded-2xl bg-[#111114]/95 backdrop-blur-md border border-white/20 shadow-float px-3.5 py-3 flex items-start gap-2.5"
            >
              <span className="w-5 h-5 rounded-full bg-white text-[#050505] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-3 h-3" strokeWidth={2.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white">{t.title}</p>
                {t.description && (
                  <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-zinc-500 hover:text-white p-0.5 transition"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
