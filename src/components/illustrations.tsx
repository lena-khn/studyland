/**
 * Original StudyLand UI illustrations: illustrated navigation icons, section
 * badges, loading critters, confetti and ambient creatures.
 *
 * Style rules (docs/ASSET_STYLE_GUIDE.md §UI icons): 28×28 viewBox, 1.6px
 * rounded ink outline (#39473e at 85%), flat pastel fills with one lighter
 * highlight shape, light from the upper-left. No gradients, no emoji.
 */
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const INK = '#39473e';
const s = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const, strokeOpacity: 0.85 };

function Icon({ children, size = 28, className, label }: { children: ReactNode; size?: number; className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} className={cn('shrink-0', className)} aria-hidden={!label} role={label ? 'img' : undefined} aria-label={label}>
      {children}
    </svg>
  );
}

export type NavIconName =
  | 'home'
  | 'build'
  | 'town'
  | 'focus'
  | 'friends'
  | 'community'
  | 'showcase'
  | 'shop'
  | 'inventory'
  | 'planner'
  | 'achievements'
  | 'stats'
  | 'settings'
  | 'bell'
  | 'land'
  | 'companion'
  | 'avatar'
  | 'more';

export function NavIcon({ name, size = 28, className }: { name: NavIconName; size?: number; className?: string }) {
  return (
    <Icon size={size} className={className}>
      {ICONS[name]}
    </Icon>
  );
}

const ICONS: Record<NavIconName, ReactNode> = {
  home: (
    <g>
      <path d="M5.5 13.5 V23 a1.5 1.5 0 0 0 1.5 1.5 h14 a1.5 1.5 0 0 0 1.5 -1.5 V13.5" fill="#fff3df" {...s} />
      <path d="M3 14 L14 4.5 L25 14" fill="#f7a7bf" {...s} />
      <path d="M7 11.5 L14 5.8 L18.5 9.5" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} strokeLinecap="round" />
      <path d="M11.5 24.5 V18.5 a2.5 2.5 0 0 1 5 0 V24.5" fill="#79c99e" {...s} />
      <rect x={18.5} y={15} width={3} height={3} rx={0.8} fill="#bce7f5" {...s} strokeWidth={1.2} />
    </g>
  ),
  build: (
    <g>
      <rect x={3.5} y={18} width={9} height={6.5} rx={1.4} fill="#ffb999" {...s} />
      <path d="M3.5 21.2 h9 M8 18 v3.2 M6 21.2 v3.3 M10 21.2 v3.3" stroke={INK} strokeOpacity={0.45} strokeWidth={1.1} />
      <rect x={-1.9} y={-8} width={3.8} height={16} rx={1.9} fill="#d9a777" {...s} transform="translate(17.2 16.5) rotate(33)" />
      <path d="M16 6.5 l6 -2.8 a1.4 1.4 0 0 1 1.9 0.7 l1.6 3.4 a1.4 1.4 0 0 1 -0.7 1.9 l-6 2.8 z" fill="#a9bfd9" {...s} />
      <path d="M17.6 7.2 l5 -2.3" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} strokeLinecap="round" />
    </g>
  ),
  town: (
    <g>
      <path d="M3.5 7 l6.5 -2.5 l8 2.5 l6.5 -2.5 v16.5 l-6.5 2.5 l-8 -2.5 l-6.5 2.5 z" fill="#c9ebcb" {...s} />
      <path d="M10 4.5 v16.5 M18 7 v16.5" stroke={INK} strokeOpacity={0.45} strokeWidth={1.2} />
      <path d="M5.5 16 q4 -5 7 -1 t7 -3 t3.5 -1" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M5.5 16 q4 -5 7 -1 t7 -3 t3.5 -1" fill="none" stroke="#e58aab" strokeWidth={1.2} strokeDasharray="1.5 2" strokeLinecap="round" />
      <path d="M20 5.5 a3 3 0 0 1 6 0 c0 2.4 -3 5 -3 5 s-3 -2.6 -3 -5z" fill="#f7a7bf" {...s} transform="translate(-4 2)" />
      <circle cx={19} cy={7.4} r={1} fill="#fff" />
    </g>
  ),
  focus: (
    <g>
      <path d="M6 6.5 l3 -2.5 M22 6.5 l-3 -2.5" {...s} fill="none" />
      <circle cx={14} cy={15} r={9.5} fill="#ffe49a" {...s} />
      <circle cx={14} cy={15} r={6.8} fill="#fffaf0" stroke={INK} strokeOpacity={0.35} strokeWidth={1} />
      <path d="M14 10.5 V15 l3 2" fill="none" {...s} />
      <circle cx={14} cy={15} r={1.1} fill={INK} />
      <path d="M8.5 23.5 l-1.5 2 M19.5 23.5 l1.5 2" {...s} fill="none" />
      <path d="M8 11 a7.5 7.5 0 0 1 3.5 -3.4" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </g>
  ),
  friends: (
    <g>
      <path d="M14.5 24.5 a6 6 0 0 1 12 0 z" fill="#dcd1f6" {...s} />
      <circle cx={20.5} cy={12.5} r={4.6} fill="#ffe3cf" {...s} />
      <path d="M16 11.5 q4.5 -6 9 0 q-2 -1 -4.5 -1 t-4.5 1z" fill="#9b7bc9" {...s} strokeWidth={1.2} />
      <path d="M1.5 24.5 a6.5 6.5 0 0 1 13 0 z" fill="#c9ebcb" {...s} />
      <circle cx={8} cy={12} r={5.2} fill="#f6cfae" {...s} />
      <path d="M2.8 11 q0 -6 5.2 -6 q5.2 0 5.2 6 q-2 -3 -5.2 -3 q-3.2 0 -5.2 3z" fill="#6b4c3b" {...s} strokeWidth={1.2} />
      <circle cx={6.3} cy={12.8} r={0.8} fill={INK} />
      <circle cx={9.7} cy={12.8} r={0.8} fill={INK} />
      <circle cx={19.2} cy={13.2} r={0.7} fill={INK} />
      <circle cx={22} cy={13.2} r={0.7} fill={INK} />
      <path d="M7 14.8 q1 0.9 2 0" fill="none" stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
    </g>
  ),
  community: (
    <g>
      <path d="M3.5 6.5 a2.5 2.5 0 0 1 2.5 -2.5 h11 a2.5 2.5 0 0 1 2.5 2.5 v6 a2.5 2.5 0 0 1 -2.5 2.5 h-6 l-4 3.5 v-3.5 h-1 a2.5 2.5 0 0 1 -2.5 -2.5z" fill="#bce7f5" {...s} />
      <path d="M12 13.5 a2.5 2.5 0 0 1 2.5 -2.5 h8 a2.5 2.5 0 0 1 2.5 2.5 v5 a2.5 2.5 0 0 1 -2.5 2.5 h-0.5 v3.5 l-4 -3.5 h-3.5 a2.5 2.5 0 0 1 -2.5 -2.5z" fill="#f7c2d4" {...s} />
      <circle cx={16.5} cy={16} r={0.9} fill={INK} />
      <circle cx={19} cy={16} r={0.9} fill={INK} />
      <circle cx={21.5} cy={16} r={0.9} fill={INK} />
      <path d="M7 8.5 h7" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  ),
  showcase: (
    <g>
      <rect x={3.5} y={4.5} width={21} height={17} rx={2.5} fill="#ffd5b8" {...s} />
      <rect x={6.5} y={7.5} width={15} height={11} rx={1.2} fill="#bce7f5" stroke={INK} strokeOpacity={0.5} strokeWidth={1.1} />
      <path d="M6.5 18.5 l4.5 -5 l3 3 l2.5 -2 l5 4" fill="#79c99e" stroke={INK} strokeOpacity={0.5} strokeWidth={1.1} strokeLinejoin="round" />
      <circle cx={18} cy={10.5} r={1.6} fill="#ffe49a" />
      <path d="M14 21.5 v3 M10 24.5 h8" {...s} fill="none" />
      <path d="M23.5 2.5 l0.8 1.8 1.8 0.8 -1.8 0.8 -0.8 1.8 -0.8 -1.8 -1.8 -0.8 1.8 -0.8z" fill="#ffe49a" stroke={INK} strokeOpacity={0.7} strokeWidth={0.9} strokeLinejoin="round" />
    </g>
  ),
  shop: (
    <g>
      <path d="M5 9.5 h18 l-1.3 13.2 a2 2 0 0 1 -2 1.8 h-11.4 a2 2 0 0 1 -2 -1.8z" fill="#ffd5b8" {...s} />
      <path d="M10 12 v-3.5 a4 4 0 0 1 8 0 V12" fill="none" {...s} />
      <path d="M7.5 12 h3" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.4} strokeLinecap="round" />
      <path d="M14 15.5 c-1.4 -1.6 -4 -0.4 -3 1.8 c0.6 1.3 3 3 3 3 s2.4 -1.7 3 -3 c1 -2.2 -1.6 -3.4 -3 -1.8z" fill="#f093b0" stroke={INK} strokeOpacity={0.7} strokeWidth={1.1} strokeLinejoin="round" />
    </g>
  ),
  inventory: (
    <g>
      <path d="M4 12 h20 v10.5 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2z" fill="#e7b88d" {...s} />
      <path d="M4 12 a10 6 0 0 1 20 0z" fill="#f2cfa6" {...s} />
      <path d="M4 15.5 h20" stroke={INK} strokeOpacity={0.5} strokeWidth={1.2} />
      <rect x={12} y={13.5} width={4} height={5} rx={1} fill="#ffe49a" {...s} strokeWidth={1.2} />
      <path d="M8 8.5 a7 4 0 0 1 4 -2" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </g>
  ),
  planner: (
    <g>
      <rect x={4} y={5.5} width={20} height={19} rx={3} fill="#fffaf0" {...s} />
      <path d="M4 10.5 v-2 a3 3 0 0 1 3 -3 h14 a3 3 0 0 1 3 3 v2z" fill="#79c99e" {...s} />
      <path d="M9 3.5 v4 M19 3.5 v4" {...s} fill="none" />
      <rect x={7.5} y={13} width={3.4} height={3} rx={0.8} fill="#f7c2d4" />
      <rect x={12.3} y={13} width={3.4} height={3} rx={0.8} fill="#dcd1f6" />
      <rect x={17.1} y={13} width={3.4} height={3} rx={0.8} fill="#ffe49a" />
      <rect x={7.5} y={18} width={3.4} height={3} rx={0.8} fill="#bce7f5" />
      <path d="M12.6 19.6 l1.3 1.3 2.4 -2.6" stroke={INK} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  achievements: (
    <g>
      <path d="M8 5 h12 v5.5 a6 6 0 0 1 -12 0z" fill="#ffe49a" {...s} />
      <path d="M8 7 h-3 a3.5 3.5 0 0 0 4 5 M20 7 h3 a3.5 3.5 0 0 1 -4 5" fill="none" {...s} />
      <path d="M14 16.5 v3.5" {...s} />
      <path d="M9.5 24.5 a4.5 3.5 0 0 1 9 0z" fill="#f2bd4b" {...s} />
      <path d="M14 7.5 l0.9 1.9 2 0.3 -1.5 1.4 0.4 2 -1.8 -1 -1.8 1 0.4 -2 -1.5 -1.4 2 -0.3z" fill="#fff" stroke={INK} strokeOpacity={0.5} strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M10 6.8 v3.4" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.3} strokeLinecap="round" />
    </g>
  ),
  stats: (
    <g>
      <rect x={3.5} y={3.5} width={21} height={21} rx={4} fill="#f0f8f3" {...s} />
      <rect x={7} y={14} width={3.6} height={7} rx={1.2} fill="#bce7f5" {...s} strokeWidth={1.2} />
      <rect x={12.2} y={10} width={3.6} height={11} rx={1.2} fill="#79c99e" {...s} strokeWidth={1.2} />
      <rect x={17.4} y={7} width={3.6} height={14} rx={1.2} fill="#f7c2d4" {...s} strokeWidth={1.2} />
    </g>
  ),
  settings: (
    <g>
      <path
        d="M12 3.5 h4 l0.7 2.8 a8 8 0 0 1 2.3 1.3 l2.8 -0.8 2 3.4 -2.1 2 a8 8 0 0 1 0 2.6 l2.1 2 -2 3.4 -2.8 -0.8 a8 8 0 0 1 -2.3 1.3 l-0.7 2.8 h-4 l-0.7 -2.8 a8 8 0 0 1 -2.3 -1.3 l-2.8 0.8 -2 -3.4 2.1 -2 a8 8 0 0 1 0 -2.6 l-2.1 -2 2 -3.4 2.8 0.8 a8 8 0 0 1 2.3 -1.3z"
        fill="#dcd1f6"
        {...s}
      />
      <circle cx={14} cy={14} r={3.6} fill="#fffaf0" {...s} />
    </g>
  ),
  bell: (
    <g>
      <path d="M7 19 v-6 a7 7 0 0 1 14 0 v6 l2 2.5 h-18z" fill="#ffe49a" {...s} />
      <path d="M11.5 23.5 a2.5 2.5 0 0 0 5 0" fill="#f2bd4b" {...s} />
      <path d="M10 10.5 a4.5 4.5 0 0 1 3 -2.5" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <circle cx={14} cy={4.8} r={1.3} fill="#f2bd4b" {...s} strokeWidth={1.2} />
    </g>
  ),
  land: (
    <g>
      <path d="M14 22.5 L25 16.5 L14 10.5 L3 16.5z" fill="#a8dc9c" {...s} />
      <path d="M3 16.5 v2.5 L14 25 L25 19 v-2.5 L14 22.5z" fill="#d8a77b" {...s} />
      <path d="M14 10.5 V4 l5 2 -5 2" fill="#f7a7bf" {...s} strokeWidth={1.3} />
      <path d="M8 16.5 l1 -1.5 1 1.5 M17 18 l1 -1.5 1 1.5" stroke="#5aa86f" strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  ),
  companion: (
    <g>
      {/* a round little cat sitting, tail curled around */}
      <path d="M19.5 23.5 q5 0 4.6 -4.4 q-0.3 -2.4 -2.4 -2" fill="none" {...s} stroke="#e3a477" strokeOpacity={1} strokeWidth={2.6} />
      <path d="M19.5 23.5 q5 0 4.6 -4.4 q-0.3 -2.4 -2.4 -2" fill="none" {...s} strokeWidth={0.9} strokeOpacity={0.5} />
      <path d="M7.2 24.5 q-1.2 -6.4 6.8 -7.4 q8 1 6.8 7.4z" fill="#ffd5b8" {...s} />
      <path d="M6.8 12.6 L7.2 5.2 L11.6 8.4 M21.2 12.6 L20.8 5.2 L16.4 8.4" fill="#ffd5b8" {...s} />
      <path d="M8.2 7.2 l0.2 2.4 1.6 -1z M19.8 7.2 l-0.2 2.4 -1.6 -1z" fill="#f7a7bf" />
      <ellipse cx={14} cy={13} rx={7.6} ry={6.4} fill="#ffd5b8" {...s} />
      <path d="M10.2 9.4 q1.4 -1.4 3 -1.4" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <ellipse cx={11.3} cy={12.9} rx={1} ry={1.25} fill={INK} />
      <ellipse cx={16.7} cy={12.9} rx={1} ry={1.25} fill={INK} />
      <circle cx={11} cy={12.5} r={0.38} fill="#fff" />
      <circle cx={16.4} cy={12.5} r={0.38} fill="#fff" />
      <path d="M13.4 14.6 l0.6 0.5 0.6 -0.5" fill="#e98aa9" />
      <path d="M12.6 15.6 q0.7 0.7 1.4 0 q0.7 0.7 1.4 0" stroke={INK} strokeWidth={0.9} fill="none" strokeLinecap="round" />
      <ellipse cx={9.4} cy={15} rx={1.2} ry={0.8} fill="#f7a7bf" opacity={0.8} />
      <ellipse cx={18.6} cy={15} rx={1.2} ry={0.8} fill="#f7a7bf" opacity={0.8} />
      <path d="M11 24.4 v-2 M17 24.4 v-2" stroke={INK} strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" />
    </g>
  ),
  avatar: (
    <g>
      <path d="M5.5 25 a8.5 7.5 0 0 1 17 0z" fill="#bce7f5" {...s} />
      <circle cx={14} cy={12} r={6.5} fill="#f6cfae" {...s} />
      <path d="M7.3 12 q-0.5 -8 6.7 -8 q7.2 0 6.7 8 q-2.5 -4 -6.7 -4.2 q-4.2 0.2 -6.7 4.2z" fill="#6b4c3b" {...s} />
      <circle cx={11.7} cy={12.8} r={0.9} fill={INK} />
      <circle cx={16.3} cy={12.8} r={0.9} fill={INK} />
      <path d="M13 15 q1 0.8 2 0" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />
    </g>
  ),
  more: (
    <g>
      <rect x={4} y={4} width={8.5} height={8.5} rx={2.5} fill="#c9ebcb" {...s} />
      <rect x={15.5} y={4} width={8.5} height={8.5} rx={2.5} fill="#f7c2d4" {...s} />
      <rect x={4} y={15.5} width={8.5} height={8.5} rx={2.5} fill="#bce7f5" {...s} />
      <rect x={15.5} y={15.5} width={8.5} height={8.5} rx={2.5} fill="#ffe49a" {...s} />
    </g>
  ),
};

/* ───────── Sprout (empty states) ───────── */
export function SproutPot({ size = 96, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className={className} aria-hidden>
      <ellipse cx={48} cy={84} rx={26} ry={5} fill={INK} opacity={0.08} />
      <path d="M28 58 h40 l-5 22 a4 4 0 0 1 -4 3 h-22 a4 4 0 0 1 -4 -3z" fill="#ffb999" {...s} />
      <rect x={24} y={52} width={48} height={9} rx={4} fill="#ffcdb3" {...s} />
      <path d="M30 56 h14" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" />
      <g className="anim-sway">
        <path d="M48 52 V32" stroke="#57ad82" strokeWidth={3} strokeLinecap="round" />
        <path d="M48 38 c-4 -10 -16 -12 -20 -8 c2 8 12 12 20 8z" fill="#a8dc9c" {...s} />
        <path d="M48 32 c3 -11 16 -14 21 -9 c-2 9 -13 13 -21 9z" fill="#c9ebcb" {...s} />
        <path d="M52 28 q6 -4 12 -3" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </g>
      <circle cx={39} cy={69} r={1.8} fill={INK} />
      <circle cx={57} cy={69} r={1.8} fill={INK} />
      <path d="M45 72 q3 2.5 6 0" stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <circle cx={34} cy={73} r={2.6} fill="#f7a7bf" opacity={0.6} />
      <circle cx={62} cy={73} r={2.6} fill="#f7a7bf" opacity={0.6} />
    </svg>
  );
}

/* ───────── Loading critter: a little chick hopping on a seed ───────── */
export function LoadingCritter({ size = 72 }: { size?: number }) {
  return (
    <svg viewBox="0 0 72 72" width={size} height={size} aria-hidden>
      <ellipse cx={36} cy={64} rx={16} ry={3.5} fill={INK} opacity={0.08} />
      <g className="anim-bob" style={{ animationDuration: '0.9s' }}>
        <path d="M18 44 c0 -14 8 -24 18 -24 s18 10 18 24 c0 10 -8 16 -18 16 s-18 -6 -18 -16z" fill="#ffe49a" {...s} />
        <path d="M30 18 q2 -6 6 -4 q-1 2 0 4" fill="#ffe49a" {...s} strokeWidth={1.3} />
        <circle cx={30} cy={38} r={2} fill={INK} />
        <circle cx={42} cy={38} r={2} fill={INK} />
        <path d="M33 43 l3 3 3 -3z" fill="#ffa86b" {...s} strokeWidth={1.2} />
        <circle cx={25} cy={44} r={3} fill="#f7a7bf" opacity={0.55} />
        <circle cx={47} cy={44} r={3} fill="#f7a7bf" opacity={0.55} />
        <path d="M18 46 q-6 -2 -6 -8 q5 1 7 4" fill="#f2cf6e" {...s} strokeWidth={1.3} />
        <path d="M54 46 q6 -2 6 -8 q-5 1 -7 4" fill="#f2cf6e" {...s} strokeWidth={1.3} />
        <path d="M24 28 q4 -5 9 -6" stroke="#fff" strokeOpacity={0.8} strokeWidth={2} strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/* ───────── Confetti burst (celebrations) ───────── */
const CONFETTI_COLORS = ['#79c99e', '#f7c2d4', '#ffe49a', '#bce7f5', '#dcd1f6', '#ffd5b8', '#e58aab'];
export function Confetti({ count = 36, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute inset-x-0 top-0 h-0 overflow-visible', className)} aria-hidden>
      {Array.from({ length: count }).map((_, i) => {
        const left = (i * 37) % 100;
        const delay = (i % 9) * 0.08;
        const dur = 2.1 + (i % 5) * 0.25;
        const shape = i % 3;
        const st: CSSProperties = { left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${dur}s`, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length] };
        return <span key={i} className={cn('anim-confetti absolute top-0 block', shape === 0 ? 'h-2.5 w-1.5 rounded-sm' : shape === 1 ? 'h-2 w-2 rounded-full' : 'h-1.5 w-3 rounded-full')} style={st} />;
      })}
    </div>
  );
}

/* ───────── Ambient creatures (SVG <g>, used inside scenes) ───────── */
export function Butterfly({ color = '#f7a7bf', x = 0, y = 0, className }: { color?: string; x?: number; y?: number; className?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} className={className}>
      <g className="anim-flutter">
        <path d="M0 0 c-5 -6 -9 -3 -7 1 c-3 3 0 6 4 3z" fill={color} stroke={INK} strokeOpacity={0.6} strokeWidth={0.7} />
        <path d="M0 0 c5 -6 9 -3 7 1 c3 3 0 6 -4 3z" fill={color} stroke={INK} strokeOpacity={0.6} strokeWidth={0.7} />
      </g>
      <ellipse cx={0} cy={1} rx={0.9} ry={3} fill={INK} opacity={0.8} />
    </g>
  );
}

export function Bird({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 30 16" width={30} height={16} className={className} style={style} aria-hidden>
      <g className="anim-flap">
        <path d="M2 8 q6 -7 13 0 q7 -7 13 0" fill="none" stroke="#5b6f66" strokeWidth={2} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Fluffy illustrated cloud with soft shading. */
export function CloudArt({ width = 150, className, style }: { width?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 150 64" width={width} className={className} style={style} aria-hidden>
      <path d="M22 56 a18 18 0 0 1 6 -34 a26 26 0 0 1 48 -8 a22 22 0 0 1 40 14 a16 16 0 0 1 8 28z" fill="#ffffff" />
      <path d="M22 56 h102 a16 16 0 0 0 4 -8 q-50 10 -112 0 a14 14 0 0 0 6 8z" fill="#e8f4f8" />
    </svg>
  );
}

/* ───────── Study Points coin pile for reward screens ───────── */
export function CoinPile({ size = 90 }: { size?: number }) {
  const coin = (x: number, y: number, k: number) => (
    <g key={k} transform={`translate(${x} ${y})`} className="anim-coin" style={{ animationDelay: `${k * 0.08}s` }}>
      <ellipse cx={0} cy={3} rx={11} ry={5} fill="#d99a2b" />
      <ellipse cx={0} cy={0} rx={11} ry={5} fill="#ffd45e" stroke="#b8801f" strokeWidth={1.2} />
      <ellipse cx={0} cy={0} rx={6.5} ry={2.8} fill="#ffe79c" />
      <path d="M-4 -1.5 q3 -2 8 0" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.9} />
    </g>
  );
  return (
    <svg viewBox="0 0 90 60" width={size} height={(size * 60) / 90} aria-hidden>
      <ellipse cx={45} cy={54} rx={34} ry={5} fill={INK} opacity={0.08} />
      {[
        [24, 48],
        [45, 50],
        [66, 48],
        [34, 42],
        [56, 42],
        [45, 35],
      ].map(([x, y], i) => coin(x, y, i))}
      <g className="anim-coin" style={{ animationDelay: '0.5s' }}>
        <circle cx={45} cy={18} r={12} fill="#ffd45e" stroke="#b8801f" strokeWidth={1.4} />
        <circle cx={45} cy={18} r={8.5} fill="#ffe79c" stroke="#e0a93a" strokeWidth={1} strokeDasharray="2 1.6" />
        <path d="M45 11.5 l1.8 3.7 4 .6 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.6z" fill="#fff6d6" stroke="#b8801f" strokeWidth={0.8} strokeLinejoin="round" />
      </g>
      <path d="M14 14 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2z" fill="#fff3b0" className="anim-twinkle" />
      <path d="M76 8 l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1z" fill="#fff3b0" className="anim-twinkle" style={{ animationDelay: '0.6s' }} />
    </svg>
  );
}

/** Small decorative leaf sprig used next to section titles. */
export function Sprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} className={className} aria-hidden>
      <path d="M4 20 C 4 11 10 5 20 4 C 20 13 14 20 4 20 Z" fill="#a8dc9c" {...s} />
      <path d="M6 18 C 10 13 13 10 17 7" stroke="#57ad82" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </svg>
  );
}
