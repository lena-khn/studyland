/**
 * StudyLand landing — motion design system.
 *
 * One vocabulary for every sequence on the page so motion reads as directed,
 * not decorated. Each chapter picks a *different* technique (mask reveal,
 * scrubbed growth, motion path, construction drops, toy springs, camera
 * pull-back, relighting) but they all draw durations, eases and staggers
 * from here.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, MotionPathPlugin);
export { gsap, ScrollTrigger, SplitText };

/** Seconds. `micro` is feedback, `scene` is a full choreographed entrance. */
export const DUR = { micro: 0.18, short: 0.38, base: 0.7, long: 1.1, scene: 1.8 } as const;

export const EASE = {
  /** default for things arriving */
  out: 'power3.out',
  /** things leaving: quick, never lingering */
  in: 'power2.in',
  /** ambient loops, camera drift */
  drift: 'sine.inOut',
  /** soft landing with a little overshoot (windows, furniture) */
  land: 'back.out(1.7)',
  /** toy-like pop (flowers, coins, selections) */
  pop: 'back.out(2.6)',
  /** heavy pieces settling (walls, roof): elastic but damped */
  settle: 'elastic.out(1, 0.55)',
  /** headline lines: the Ponpon-style springy line reveal */
  title: 'elastic.out(0.7, 0.7)',
  /** camera moves */
  camera: 'expo.inOut',
  /** scroll scrubs are linear in time; easing lives inside the tweens */
  scrub: 'none',
} as const;

export const STAGGER = { letters: 0.035, words: 0.07, lines: 0.06, items: 0.08, scene: 0.14 } as const;

/** Damped springs (stiffness k, damping c, mass 1) for the pointer field. */
export const SPRING = {
  /** clouds, parallax layers: floaty, slow to return */
  soft: { k: 38, c: 9 },
  /** flowers and grass: springy, wobble once or twice */
  stem: { k: 140, c: 7 },
  /** characters turning to look: calm, no wobble */
  look: { k: 70, c: 15 },
  /** hanging lamps & signs: pendulum, low damping */
  swing: { k: 26, c: 2.2 },
  /** small decorations: snappy toy nudge with squash */
  toy: { k: 260, c: 11 },
} as const;

/** Is the user asking for less motion? (OS setting or in-app toggle class) */
export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');
}

/** Coarse pointer = touch device; interactions become taps instead of hovers. */
export function isTouch() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Split a heading into lines/words/chars and give it the signature StudyLand
 * entrance: words rise out of a mask with a springy tilt (a calmer cousin of
 * Ponpon's skewed line reveal). Returns the tween so callers can attach it to a
 * ScrollTrigger or a timeline.
 */
export function titleReveal(el: HTMLElement, opts: { delay?: number; paused?: boolean } = {}) {
  const split = SplitText.create(el, { type: 'words,chars', wordsClass: 'sl-w', charsClass: 'sl-c' });
  return gsap.from(split.chars, {
    yPercent: 90,
    autoAlpha: 0,
    rotate: (i) => ((i % 3) - 1) * 12,
    scaleY: 0.4,
    scaleX: 1.3,
    transformOrigin: '50% 100%',
    duration: DUR.long,
    ease: EASE.title,
    stagger: STAGGER.letters,
    delay: opts.delay ?? 0,
    paused: opts.paused,
  });
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Remap v from [a, b] to [0, 1], clamped. */
export const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));

/**
 * Scroll-scrubbed headline: words slide in from the right with a random skew
 * and settle with an elastic ease (Ponpon's line reveal, per word). Used inside
 * normalised chapter timelines, so durations are fractions of the chapter.
 */
export function scrubTitle(tl: gsap.core.Timeline, el: Element | undefined, at: number, span = 0.12) {
  if (!el) return;
  const split = SplitText.create(el as HTMLElement, { type: 'words', wordsClass: 'sl-w' });
  const n = split.words.length;
  tl.from(
    split.words,
    {
      xPercent: 60,
      skewX: () => gsap.utils.random(-25, 25),
      rotate: 5,
      autoAlpha: 0,
      ease: EASE.title,
      duration: span * 0.7,
      stagger: (span * 0.3) / Math.max(1, n - 1),
    },
    at,
  );
}

/** Body copy fades up softly (never springy: it is for reading). */
export function scrubCopy(tl: gsap.core.Timeline, el: Element | Element[] | undefined, at: number, span = 0.06) {
  if (!el) return;
  tl.from(el, { y: 22, autoAlpha: 0, ease: EASE.out, duration: span }, at);
}
