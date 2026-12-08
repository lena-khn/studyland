/**
 * Expressive timer typography.
 *
 * Each digit is its own slot: when it changes, the old figure lifts away and
 * the new one settles in on a soft spring (with a breath of blur), so the
 * clock feels alive without flickering. Whole words (mode names, "Well done")
 * enter letter by letter with a slight skew, like a title card.
 */
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

export function Clock({ text, reduced, className }: { text: string; reduced: boolean; className?: string }) {
  return (
    <span className={cn('sl-clock inline-flex items-baseline justify-center whitespace-nowrap', className)} aria-hidden>
      {[...text].map((ch, i) =>
        ch === ':' ? (
          <span key={`c${i}`} className="relative -top-[0.08em] mx-[0.01em] opacity-55">
            :
          </span>
        ) : (
          <span key={`d${i}`} className="relative inline-grid">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={ch}
                className="col-start-1 row-start-1"
                initial={reduced ? false : { y: '0.14em', opacity: 0, filter: 'blur(3px)' }}
                animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { y: '-0.12em', opacity: 0, filter: 'blur(3px)', transition: { duration: 0.22, ease: 'easeIn' } }}
                transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        ),
      )}
    </span>
  );
}

/** A short phrase that arrives letter by letter. */
export function TitleCard({ text, reduced, className, delay = 0 }: { text: string; reduced: boolean; className?: string; delay?: number }) {
  return (
    <span className={cn('inline-block', className)} aria-label={text}>
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={reduced ? false : { y: '0.5em', opacity: 0, skewX: -10, rotate: -4 }}
          animate={{ y: 0, opacity: 1, skewX: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20, delay: delay + i * 0.035 }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}
