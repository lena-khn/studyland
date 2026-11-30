import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useGame } from '@/stores/game';
import { Sprig } from '@/components/illustrations';
import { PointCoin, XpLeaf } from './brand';

/** Reward toast with a little coin pop. Announced politely to screen readers. */
export function RewardToast() {
  const toast = useGame((s) => s.lastToast);
  const dismiss = useGame((s) => s.dismissToast);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(dismiss, 3800);
    return () => window.clearTimeout(t);
  }, [toast, dismiss]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-6">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ y: 30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-[1.6rem] bg-card py-2.5 pl-3 pr-4 font-display text-[1.05rem] font-semibold shadow-lift ring-1 ring-white/70"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mint" aria-hidden>
              <Sprig className="h-6 w-6" />
            </span>
            <span>{toast.text}</span>
            {!!toast.points && (
              <span className="anim-coin flex items-center gap-1 rounded-full bg-butter px-2.5 py-1 text-sm font-extrabold shadow-[inset_0_-2px_0_var(--sl-yellow-strong)]">
                <PointCoin size={18} />+{toast.points}
              </span>
            )}
            {!!toast.xp && (
              <span className="anim-coin flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-sm font-extrabold shadow-[inset_0_-2px_0_#9fd3a6]">
                <XpLeaf size={16} />+{toast.xp} XP
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
