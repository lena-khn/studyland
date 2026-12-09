/**
 * StudyLand stickers: the reactions people leave on posts. Eight small inked drawings that
 * match the corner marks; each one does a single, short move when you add it (it hops off the
 * post and drifts up as it fades, see `StickerBurst`). The ids are validated server-side
 * (post_reactions_reaction_check, migration 0022).
 *
 * Also here: the tiny flower that blooms the first time someone's achievement or small win
 * appears in the feed (`WinBloom`).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from '@/lib/motion';
import './community.css';

const INK = '#1d2a24';
const s = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export type StickerId = 'heart' | 'star' | 'sparkle' | 'wave' | 'sprout' | 'tea' | 'clap' | 'hug';

export const STICKERS: Array<{ id: StickerId; label: string }> = [
  { id: 'heart', label: 'Love' },
  { id: 'clap', label: 'Well done' },
  { id: 'sprout', label: 'Keep growing' },
  { id: 'hug', label: 'Sending a hug' },
  { id: 'star', label: 'Inspiring' },
  { id: 'tea', label: 'Cozy' },
  { id: 'wave', label: 'Hello' },
  { id: 'sparkle', label: 'Cheer' },
];
/** Shown in every post's footer; the rest sit behind the sticker drawer. */
export const QUICK_STICKERS: StickerId[] = ['heart', 'clap', 'sprout'];

function Art({ id }: { id: StickerId }): ReactNode {
  switch (id) {
    case 'heart':
      return <path d="M12 20 C4 14 2 9.5 5 6.5 C7.5 4 11 5 12 8 C13 5 16.5 4 19 6.5 C22 9.5 20 14 12 20Z" fill="#ec97bd" {...s} />;
    case 'star':
      return <path d="M12 3 l2.6 5.4 l5.9 0.8 l-4.3 4.1 l1 5.8 l-5.2 -2.8 l-5.2 2.8 l1 -5.8 l-4.3 -4.1 l5.9 -0.8z" fill="#ffd23f" {...s} />;
    case 'sparkle':
      return (
        <g>
          <path d="M10 4 C11 9 12 10 17 11 C12 12 11 13 10 18 C9 13 8 12 3 11 C8 10 9 9 10 4Z" fill="#9f9af0" {...s} />
          <path d="M18 3 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 l2 -0.8z" fill="#ffd23f" {...s} strokeWidth={1.1} />
        </g>
      );
    case 'wave':
      // a plush paw, waving
      return (
        <g>
          <path d="M7 20 q-2 -7 1 -11 q2 -2 4 0 l0 4 l0 -7 q2 -2 4 0 l0 7 l0 -5 q2 -2 4 0 v7 q0 6 -6 7 h-3 q-3 -1 -4 -2z" fill="#fff8ec" {...s} />
          <ellipse cx={13} cy={15.5} rx={2.6} ry={2} fill="#f6a9b4" />
          <path d="M3 6 q-1 2 0 4 M21 4 q2 2 1 4" fill="none" {...s} strokeOpacity={0.5} />
        </g>
      );
    case 'sprout':
      return (
        <g>
          <path d="M5 20 q7 -3 14 0" fill="#dfe7d9" {...s} />
          <path d="M12 19 v-8" {...s} stroke="#4a7757" fill="none" />
          <path d="M12 13 q-6 0 -7 -6 q6 0 7 4" fill="#9fcf5a" {...s} />
          <path d="M12 11 q6 0 7 -6 q-6 0 -7 4" fill="#8daf92" {...s} />
        </g>
      );
    case 'tea':
      return (
        <g>
          <path d="M4 10 h13 v4 a6 6 0 0 1 -6 6 h-1 a6 6 0 0 1 -6 -6z" fill="#f0dccb" {...s} />
          <path d="M17 11.5 h1.5 a2.5 2.5 0 0 1 0 5 h-2" fill="none" {...s} />
          <path d="M8 7 q-1 -2 0 -4 M12 7 q-1 -2 0 -4" fill="none" {...s} strokeOpacity={0.5} />
        </g>
      );
    case 'clap':
      return (
        <g>
          <path d="M6 13 l5 -6 q1.5 -1.5 3 0 l-3 4 l5 -5 q1.5 -1.5 3 0 l-5 6 l4 -3 q1.5 -1 2.5 0.5 l-5 6 q-4 4 -8 1 q-3 -2 -1.5 -3.5z" fill="#ffd23f" {...s} />
          <path d="M3 6 l2 2 M7 3 l0.6 2.6 M2 11 l2.4 0.2" fill="none" {...s} />
        </g>
      );
    case 'hug':
      return (
        <g>
          <circle cx={12} cy={12} r={8.5} fill="#ecd6d2" {...s} />
          <path d="M8.5 11 q1 -1 2 0 M13.5 11 q1 -1 2 0" fill="none" {...s} />
          <path d="M10 14.5 q2 2 4 0" fill="none" {...s} />
          <path d="M3 16 q4 4 9 0 q5 4 9 0" fill="none" {...s} stroke="#c48a82" strokeWidth={2} />
        </g>
      );
  }
}

export function Sticker({ id, size = 20, className }: { id: StickerId | string; size?: number; className?: string }) {
  if (!STICKERS.some((x) => x.id === id)) return null;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={className}>
      <Art id={id as StickerId} />
    </svg>
  );
}

/** The sticker hops off the post and floats up with two tiny sparkles. Unmounts itself. */
export function StickerBurst({ id, onDone }: { id: StickerId; onDone: () => void }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const t = window.setTimeout(onDone, reduced ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [onDone, reduced]);
  if (reduced) return null;
  return (
    <span className="cs-burst" aria-hidden>
      <Sticker id={id} size={30} />
      <i className="cs-spark" style={{ ['--dx' as string]: '-14px' }} />
      <i className="cs-spark" style={{ ['--dx' as string]: '16px', animationDelay: '60ms' }} />
    </span>
  );
}

/** A tiny flower that opens once beside an achievement or small win. */
export function WinBloom({ size = 30 }: { size?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <svg viewBox="0 0 30 30" width={size} height={size} aria-hidden className={on ? 'cs-bloom is-on' : 'cs-bloom'}>
      <path className="cs-bloom-stem" d="M15 28 q-1 -6 0 -12" fill="none" stroke="#4a7757" strokeWidth={1.6} strokeLinecap="round" />
      <path className="cs-bloom-leaf" d="M15 23 q-5 0 -6 -4 q4 0 6 3" fill="#9fcf5a" {...s} strokeWidth={1.1} />
      <g className="cs-bloom-head" transform="translate(15 12)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx={0} cy={-4} rx={2.8} ry={4} fill="#ec97bd" {...s} strokeWidth={1.1} transform={`rotate(${a})`} />
        ))}
        <circle r={2.2} fill="#ffd23f" {...s} strokeWidth={1.1} />
      </g>
    </svg>
  );
}
