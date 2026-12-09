/**
 * The commons' corners (community channels): a small illustrated mark for each, drawn in the
 * same ink-and-pastel language as features/community/art.tsx, plus the one-line hello each
 * corner shows when you open it. Marks wiggle softly on hover (`.cm-mark`, community.css).
 *
 * Tints stay inside the muted product palette: one soft fill per mark, never a saturated card.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import './community.css';

const INK = '#1d2a24';
const s = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Main corners in display order (slugs match supabase/migrations/0022). */
export const MAIN_CORNERS = ['general', 'study-together', 'study-partner', 'house-showcase', 'garden-inspiration', 'achievements', 'study-tips', 'cozy', 'events', 'suggestions'];

export const CORNER_HELLO: Record<string, string> = {
  announcements: 'News from the StudyLand team.',
  general: 'Say hi, share your day, meet your neighbours.',
  'study-together': 'Plan shared sessions and keep each other company.',
  'study-partner': 'Share your subject and session length. Meet in public study rooms.',
  'house-showcase': 'Cottages, apartments and everything cozy in between.',
  'garden-inspiration': 'Flower beds, orchards and quiet corners outside.',
  achievements: 'One thing you’re proud of today. Every size counts.',
  'study-tips': 'Routines and gentle tricks that help you start.',
  cozy: 'Tea, rainy days and the little things between sessions.',
  events: 'Gentle group challenges and seasonal festivals.',
  suggestions: 'Ideas for StudyLand. The team reads every one.',
};

const TINT: Record<string, string> = {
  announcements: '#f2e4bb',
  general: '#dfe7d9',
  'study-together': '#d5e3e6',
  'study-partner': '#ecd6d2',
  'house-showcase': '#f0dccb',
  'garden-inspiration': '#dfe7d9',
  achievements: '#f2e4bb',
  'study-tips': '#e2deea',
  cozy: '#f0dccb',
  events: '#ecd6d2',
  suggestions: '#d5e3e6',
};

function Mark({ slug }: { slug: string }): ReactNode {
  switch (slug) {
    case 'announcements':
      return (
        <g>
          <path d="M16 31 q0 -13 8 -14 q8 1 8 14 l3 3 h-22 z" fill="#ffd23f" {...s} />
          <circle cx={24} cy={36} r={2.4} fill="#fff8ec" {...s} />
          <path d="M20 15 q4 -4 8 0 l-4 3z" fill="#e2553f" {...s} />
          <path d="M36 18 l3 -2 M37 24 h4 M11 18 l-3 -2" {...s} fill="none" />
        </g>
      );
    case 'general':
      // the panda says hello from a speech bubble
      return (
        <g>
          <path d="M9 14 h30 a4 4 0 0 1 4 4 v13 a4 4 0 0 1 -4 4 h-17 l-6 5 v-5 h-7 a4 4 0 0 1 -4 -4 v-13 a4 4 0 0 1 4 -4z" fill="#fff8ec" {...s} />
          <circle cx={18} cy={20} r={3} fill={INK} />
          <circle cx={30} cy={20} r={3} fill={INK} />
          <ellipse cx={24} cy={25} rx={7.5} ry={6.5} fill="#fff" {...s} />
          <ellipse cx={21} cy={24.5} rx={1.8} ry={2.3} fill={INK} transform="rotate(25 21 24.5)" />
          <ellipse cx={27} cy={24.5} rx={1.8} ry={2.3} fill={INK} transform="rotate(-25 27 24.5)" />
          <ellipse cx={24} cy={28} rx={1} ry={0.7} fill={INK} />
        </g>
      );
    case 'study-together':
      return (
        <g>
          <rect x={10} y={30} width={26} height={6} rx={1.5} fill="#8f86ad" {...s} />
          <rect x={13} y={24} width={22} height={6} rx={1.5} fill="#6f99a8" {...s} />
          <rect x={11} y={18} width={20} height={6} rx={1.5} fill="#ecd6d2" {...s} />
          <circle cx={36} cy={15} r={6} fill="#fff8ec" {...s} />
          <path d="M36 12 v3 l2 1.5" {...s} fill="none" />
        </g>
      );
    case 'study-partner':
      // two little plush friends side by side
      return (
        <g>
          <ellipse cx={17} cy={27} rx={8} ry={7.5} fill="#fff" {...s} />
          <circle cx={11.5} cy={20.5} r={2.6} fill={INK} />
          <circle cx={22.5} cy={20.5} r={2.6} fill={INK} />
          <circle cx={14.5} cy={26} r={1.3} fill={INK} />
          <circle cx={19.5} cy={26} r={1.3} fill={INK} />
          <ellipse cx={31} cy={28} rx={7.5} ry={7} fill="#fdf3e2" {...s} />
          <ellipse cx={27.5} cy={19} rx={1.8} ry={4} fill="#fdf3e2" {...s} transform="rotate(-10 27.5 19)" />
          <ellipse cx={34.5} cy={19} rx={1.8} ry={4} fill="#fdf3e2" {...s} transform="rotate(10 34.5 19)" />
          <circle cx={29} cy={27} r={1.2} fill={INK} />
          <circle cx={33.5} cy={27} r={1.2} fill={INK} />
          <path d="M22 37 q2 -3 4 0 q2 -3 4 0" fill="none" stroke="#c48a82" strokeWidth={1.6} strokeLinecap="round" />
          <path d="M24 10 c-1.5 -2 -4 -1 -3 1 l3 3 l3 -3 c1 -2 -1.5 -3 -3 -1z" fill="#ec97bd" {...s} strokeWidth={1.2} />
        </g>
      );
    case 'house-showcase':
      return (
        <g>
          <path d="M12 23 l12 -10 l12 10" fill="none" {...s} />
          <path d="M14 22 v14 h20 v-14 l-10 -8z" fill="#fff8ec" {...s} />
          <path d="M10 24 l14 -12 l14 12" fill="none" {...s} stroke="#bf6e4b" strokeWidth={2.4} />
          <rect x={21} y={28} width={6} height={8} rx={1} fill="#bf6e4b" {...s} />
          <rect x={16.5} y={24} width={4} height={4} rx={0.8} fill="#ffd23f" {...s} strokeWidth={1.2} />
          <path d="M30 12 v-3 h3 v6" fill="#e3dccd" {...s} />
        </g>
      );
    case 'garden-inspiration':
      return (
        <g>
          <path d="M16 30 h16 l-2 8 h-12z" fill="#bf6e4b" {...s} />
          <path d="M24 30 v-10" {...s} stroke="#4a7757" fill="none" />
          <path d="M24 25 q-6 -1 -7 -6 q5 0 7 4" fill="#9fcf5a" {...s} />
          <g transform="translate(24 15)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx={0} cy={-3.6} rx={2.6} ry={3.6} fill="#ec97bd" {...s} strokeWidth={1.1} transform={`rotate(${a})`} />
            ))}
            <circle r={2} fill="#ffd23f" {...s} strokeWidth={1.1} />
          </g>
        </g>
      );
    case 'achievements':
      // small wins: a sprout wearing a little star
      return (
        <g>
          <path d="M13 37 q11 -5 22 0" fill="#dfe7d9" {...s} />
          <path d="M24 36 v-12" {...s} stroke="#4a7757" fill="none" />
          <path d="M24 28 q-7 0 -8 -6 q6 0 8 4" fill="#9fcf5a" {...s} />
          <path d="M24 26 q7 0 8 -6 q-6 0 -8 4" fill="#8daf92" {...s} />
          <path d="M24 8 l2.4 5 l5.4 0.6 l-4 3.6 l1.2 5.4 l-5 -2.8 l-5 2.8 l1.2 -5.4 l-4 -3.6 l5.4 -0.6z" fill="#ffd23f" {...s} strokeWidth={1.3} />
        </g>
      );
    case 'study-tips':
      return (
        <g>
          <path d="M14 36 h20" {...s} />
          <path d="M18 36 l4 -12 l8 -6" fill="none" {...s} />
          <path d="M26 15 l10 -4 l2 8 l-10 3z" fill="#9f9af0" {...s} />
          <path d="M30 21 q2 6 8 7" fill="none" stroke="#ffd23f" strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
          <rect x={30} y={30} width={2.6} height={6} fill="#ffd23f" {...s} strokeWidth={1.1} transform="rotate(20 31 33)" />
        </g>
      );
    case 'cozy':
      return (
        <g>
          <path d="M13 22 h18 v7 a8 8 0 0 1 -8 8 h-2 a8 8 0 0 1 -8 -8z" fill="#fff8ec" {...s} />
          <path d="M31 24 h2.5 a3.5 3.5 0 0 1 0 7 h-3" fill="none" {...s} />
          <path d="M10 38 h26" {...s} />
          <path d="M18 18 q-2 -3 0 -6 M23 18 q-2 -3 0 -6 M28 18 q-2 -3 0 -6" fill="none" {...s} strokeOpacity={0.5} />
          <path d="M20 28 c-1 -1.5 -3 -0.6 -2.2 0.8 l2.2 2.2 l2.2 -2.2 c0.8 -1.4 -1.2 -2.3 -2.2 -0.8z" fill="#ec97bd" stroke="none" />
        </g>
      );
    case 'events':
      return (
        <g>
          <path d="M7 13 q17 10 34 0" fill="none" {...s} />
          <path d="M11 15 l3 9 l4 -7z" fill="#f0893a" {...s} strokeWidth={1.3} />
          <path d="M20 18 l2 9 l4 -8z" fill="#9f9af0" {...s} strokeWidth={1.3} />
          <path d="M29 18 l1 9 l5 -8z" fill="#9fcf5a" {...s} strokeWidth={1.3} />
          <path d="M37 15 l-1 9 l4 -10z" fill="#ec97bd" {...s} strokeWidth={1.3} />
          <circle cx={16} cy={34} r={1.6} fill="#ffd23f" {...s} strokeWidth={1} />
          <circle cx={32} cy={36} r={1.6} fill="#ec97bd" {...s} strokeWidth={1} />
          <path d="M24 31 l1 2 l2 1 l-2 1 l-1 2 l-1 -2 l-2 -1 l2 -1z" fill="#ffd23f" {...s} strokeWidth={1} />
        </g>
      );
    case 'suggestions':
      return (
        <g>
          <path d="M24 9 a10 10 0 0 1 6 18 v4 h-12 v-4 a10 10 0 0 1 6 -18z" fill="#f2e4bb" {...s} />
          <path d="M19 35 h10 M20 39 h8" {...s} />
          <path d="M24 31 v-7 q0 -3 3 -4" fill="none" {...s} stroke="#4a7757" />
          <path d="M27 20 q4 -2 5 2 q-3 2 -5 -2z" fill="#9fcf5a" {...s} strokeWidth={1.2} />
        </g>
      );
    default:
      return (
        <g>
          <path d="M10 14 h28 a4 4 0 0 1 4 4 v12 a4 4 0 0 1 -4 4 h-16 l-6 5 v-5 h-6 a4 4 0 0 1 -4 -4 v-12 a4 4 0 0 1 4 -4z" fill="#fff8ec" {...s} />
          <circle cx={18} cy={24} r={1.8} fill={INK} />
          <circle cx={24} cy={24} r={1.8} fill={INK} />
          <circle cx={30} cy={24} r={1.8} fill={INK} />
        </g>
      );
  }
}

/** A corner's illustrated mark on its soft tint. `bare` drops the tinted disc. */
export function CornerMark({ slug, size = 36, bare, className }: { slug: string | null; size?: number; bare?: boolean; className?: string }) {
  const key = slug ?? 'all';
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className={cn('cm-mark shrink-0 overflow-visible', className)}>
      {!bare && <circle cx={24} cy={24} r={22} fill={slug ? (TINT[slug] ?? '#e3dccd') : '#e3dccd'} />}
      <g className="cm-figure">{key === 'all' ? <AllMark /> : <Mark slug={key} />}</g>
    </svg>
  );
}

/** "Everything": three tiny roofs of the commons. */
function AllMark() {
  return (
    <g>
      <path d="M8 34 h32" {...s} />
      <path d="M10 34 v-9 l6 -5 l6 5 v9" fill="#fff8ec" {...s} />
      <path d="M22 34 v-12 l7 -6 l7 6 v12" fill="#f0dccb" {...s} />
      <rect x={27} y={27} width={4} height={7} rx={1} fill="#bf6e4b" {...s} strokeWidth={1.2} />
      <rect x={14} y={27} width={4} height={4} rx={0.8} fill="#ffd23f" {...s} strokeWidth={1.1} />
    </g>
  );
}
