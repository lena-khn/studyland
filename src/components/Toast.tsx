import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useGame } from '@/stores/game';
import { Companion } from '@/assets/characters';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { PointCoin, XpLeaf } from './brand';

/** Reward toast with a little coin pop. Announced politely to screen readers. */
export function RewardToast() {
  const toast = useGame((s) => s.lastToast);
  const dismiss = useGame((s) => s.dismissToast);
  const companion = useGame((s) => s.companion);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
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
            initial={reduced ? { opacity: 0 } : { y: 30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 20, opacity: 0 }}
            transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 30 }}
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-card bg-card py-2.5 pl-3 pr-4 font-display text-lead font-semibold shadow-lift ring-1 ring-white/70"
          >
            {/* your companion celebrates with you: it peeks out of the toast and does one happy hop */}
            <span className="-my-4 -ml-1 grid h-12 w-12 shrink-0 place-items-end" aria-hidden>
              <svg viewBox="-20 -34 40 36" width={48} height={44} className="overflow-visible">
                <g className={reduced ? undefined : 'm-hop'} style={{ animationDelay: '.2s' }}>
                  <Companion kind={companion.kind} mood="happy" accessory={companion.accessory} coat={companion.coat} />
                </g>
              </svg>
            </span>
            <span>{toast.text}</span>
            {!!toast.points && (
              <span className="anim-coin flex items-center gap-1 rounded-full bg-butter px-2.5 py-1 text-sm font-extrabold shadow-[inset_0_-2px_0_var(--sl-yellow-strong)]">
                <PointCoin size={18} />+{toast.points}
              </span>
            )}
            {!!toast.xp && (
              <span className="anim-coin flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-sm font-extrabold shadow-[inset_0_-2px_0_#b8dfb4]">
                <XpLeaf size={16} />+{toast.xp} XP
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
