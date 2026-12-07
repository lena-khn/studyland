/**
 * Friendly reactions people can send in a study room. Each has a small drawn
 * glyph for the speech bubble in the scene (centred on 0,0, about 14 px) and a
 * label for buttons and screen readers. No free text, so nothing to moderate.
 */
import type { ReactNode } from 'react';

export type ReactionId = 'wave' | 'heart' | 'cheer' | 'coffee' | 'star' | 'focus';

export const REACTIONS: Array<{ id: ReactionId; label: string }> = [
  { id: 'wave', label: 'Wave hello' },
  { id: 'heart', label: 'Send a heart' },
  { id: 'cheer', label: 'You’ve got this' },
  { id: 'star', label: 'Great job' },
  { id: 'coffee', label: 'Break soon?' },
  { id: 'focus', label: 'Back to focus' },
];

export const isReaction = (x: unknown): x is ReactionId => REACTIONS.some((r) => r.id === x);

export const REACTION_ART: Record<ReactionId, ReactNode> = {
  wave: (
    <g>
      <path d="M-3 6 C-7 2 -7 -2 -5 -3 L-5 -6 a1.5 1.5 0 0 1 3 0 V-7.5 a1.5 1.5 0 0 1 3 0 V-6.6 a1.5 1.5 0 0 1 3 0 V-4.6 a1.5 1.5 0 0 1 3 0 V1 C7 5 4 7 0.5 7Z" fill="#ffd8b8" stroke="#c98f6a" strokeWidth={0.9} />
      <path d="M7 -8 q2 2 2 4 M9 -10 q3 3 3 6" stroke="#e7b85a" strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  ),
  heart: <path d="M0 6 C-8 0 -8 -6 -4 -7 C-2 -7.5 -0.6 -6.4 0 -5 C0.6 -6.4 2 -7.5 4 -7 C8 -6 8 0 0 6Z" fill="#ef6f86" stroke="#c94f68" strokeWidth={0.9} />,
  cheer: (
    <g>
      <path d="M-6 6 L-2 -6 L6 2Z" fill="#ffd86b" stroke="#d6a94f" strokeWidth={0.9} strokeLinejoin="round" />
      <circle cx={4} cy={-6} r={1.4} fill="#ef6f86" />
      <circle cx={7} cy={-2} r={1.1} fill="#9ed8f7" />
      <path d="M1 -9 l1 -2 M8 -6 l2 -1" stroke="#8fd18a" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  ),
  star: <path d="M0 -8 L2.3 -2.6 L8 -2.2 L3.6 1.5 L5 7 L0 4 L-5 7 L-3.6 1.5 L-8 -2.2 L-2.3 -2.6Z" fill="#ffd86b" stroke="#d6a94f" strokeWidth={0.9} strokeLinejoin="round" />,
  coffee: (
    <g>
      <path d="M-6 -2 h10 v5 a4 4 0 0 1 -4 4 h-2 a4 4 0 0 1 -4 -4Z" fill="#fff8ec" stroke="#b98458" strokeWidth={0.9} />
      <path d="M4 -0.5 a2.4 2.4 0 1 1 0 4" stroke="#b98458" strokeWidth={0.9} fill="none" />
      <path d="M-3 -4.5 q-1 -2 0 -4 M0 -4.5 q-1 -2 0 -4" stroke="#c9b9a6" strokeWidth={0.9} fill="none" strokeLinecap="round" />
    </g>
  ),
  focus: (
    <g>
      <circle r={7} fill="#cfe7d6" stroke="#57ad82" strokeWidth={0.9} />
      <circle r={4} fill="#fff" stroke="#57ad82" strokeWidth={0.9} />
      <circle r={1.6} fill="#57ad82" />
    </g>
  ),
};

/** The same glyph as a standalone SVG icon (toolbar buttons). */
export function ReactionIcon({ id, size = 22 }: { id: ReactionId; size?: number }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size} aria-hidden>
      {REACTION_ART[id]}
    </svg>
  );
}
