/**
 * StudyLand motion tokens — the single source for timing in JS (motion/react) and CSS (index.css).
 *
 * Three families:
 *  · durations  — quick 150 · base 240 · gentle 420 · scene 1200 (ms). Mirrors --sl-dur-*.
 *  · easings    — out (settle), inOut (scene changes), spring-ish overshoot for CSS.
 *  · springs    — snappy (controls), soft (panels/sheets), bouncy (rewards, characters), settle (layout).
 *
 * Choreography rules (see docs/DESIGN_SYSTEM.md › Motion):
 *  1. Things that respond to a press are *snappy* and never exceed 240ms.
 *  2. Things that arrive (popovers, sheets, toasts) rise 6–12px with *soft*; they leave faster than they arrive.
 *  3. Only rewards and characters get *bouncy* overshoot. UI chrome does not wobble.
 *  4. Reduced motion swaps every transform for a short opacity fade (REDUCED).
 */
import type { Transition, Variants } from 'motion/react';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from './hooks';

export const DUR = { quick: 0.15, base: 0.24, gentle: 0.42, scene: 1.2 } as const;

export const EASE = {
  out: [0.2, 0.8, 0.3, 1] as [number, number, number, number],
  inOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
  in: [0.5, 0, 0.75, 0] as [number, number, number, number],
} as const;

export const SPRING = {
  /** Buttons, toggles, tab indicators: fast and damped, no visible overshoot. */
  snappy: { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 },
  /** Popovers, menus, sheets: a calm arrival with the faintest settle. */
  soft: { type: 'spring', stiffness: 340, damping: 30 },
  /** Rewards, coins, companions: visible squash-and-settle. */
  bouncy: { type: 'spring', stiffness: 420, damping: 16 },
  /** Layout shifts (layoutId indicators, reordering). */
  settle: { type: 'spring', stiffness: 400, damping: 34 },
} as const satisfies Record<string, Transition>;

export const REDUCED: Transition = { duration: 0.12, ease: 'linear' };

/** True when the user (settings) or the OS asked for less motion. */
export function useReducedMotion() {
  return usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
}

/** Pick the full transition or the reduced fallback. */
export const tr = (reduced: boolean, t: Transition): Transition => (reduced ? REDUCED : t);

/* ───────── Shared variants ─────────
 * Use with initial="hidden" animate="shown" exit="gone". Every variant has an opacity-only twin for reduced motion.
 */
type V = (reduced: boolean) => Variants;

/** Floating surfaces anchored to a trigger (popover, menu, tooltip). `from` is the side they grow out of. */
export const float: (from?: 'top' | 'bottom') => V = (from = 'top') => (reduced) =>
  reduced
    ? { hidden: { opacity: 0 }, shown: { opacity: 1, transition: REDUCED }, gone: { opacity: 0, transition: REDUCED } }
    : {
        hidden: { opacity: 0, y: from === 'top' ? -6 : 6, scale: 0.97 },
        shown: { opacity: 1, y: 0, scale: 1, transition: SPRING.soft },
        gone: { opacity: 0, y: from === 'top' ? -4 : 4, scale: 0.98, transition: { duration: DUR.quick, ease: EASE.in } },
      };

/** Dialog sheets: rise from below on phones, settle in place on larger screens. */
export const sheet: V = (reduced) =>
  reduced
    ? { hidden: { opacity: 0 }, shown: { opacity: 1, transition: REDUCED }, gone: { opacity: 0, transition: REDUCED } }
    : {
        hidden: { opacity: 0, y: 24, scale: 0.985 },
        shown: { opacity: 1, y: 0, scale: 1, transition: SPRING.soft },
        gone: { opacity: 0, y: 14, scale: 0.99, transition: { duration: 0.18, ease: EASE.in } },
      };

export const veil: V = (reduced) => ({
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: reduced ? REDUCED : { duration: DUR.base, ease: EASE.out } },
  gone: { opacity: 0, transition: reduced ? REDUCED : { duration: DUR.quick, ease: EASE.in } },
});

/** Rewards and pickups: pop in with squash. */
export const pop: V = (reduced) =>
  reduced
    ? { hidden: { opacity: 0 }, shown: { opacity: 1, transition: REDUCED }, gone: { opacity: 0, transition: REDUCED } }
    : {
        hidden: { opacity: 0, scale: 0.6, y: 8 },
        shown: { opacity: 1, scale: 1, y: 0, transition: SPRING.bouncy },
        gone: { opacity: 0, scale: 0.9, transition: { duration: DUR.quick } },
      };

/** Lists that arrive together: children rise in sequence, 40ms apart, capped so long lists don't drag. */
export const stagger = (count: number, step = 0.04, max = 0.32): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: Math.min(step, max / Math.max(1, count)) } },
});
export const rise: V = (reduced) =>
  reduced
    ? { hidden: { opacity: 0 }, shown: { opacity: 1, transition: REDUCED } }
    : { hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: SPRING.soft } };
