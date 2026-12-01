/**
 * Little landscape postcards for the five land surroundings (onboarding,
 * settings). Each has its own recognisable silhouette — wildflowers, pines,
 * a stream, blossom trees, golden fields — around the same tiny plot, so the
 * choice is obvious at a glance. Original art, style-guide line rules.
 */
import type { LandTheme } from '@/components/GardenBackdrop';

const line = { stroke: '#39473e', strokeOpacity: 0.35, strokeWidth: 1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Plot({ x = 80, y = 64 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={9} rx={26} ry={5} fill="#2f4a3a" opacity={0.12} />
      <path d="M0 -8 L24 2 L0 12 L-24 2 Z" fill="#9ddc7f" {...line} />
      <path d="M-24 2 v4 L0 16 v-4 Z" fill="#d9a66f" {...line} />
      <path d="M24 2 v4 L0 16 v-4 Z" fill="#c08955" {...line} />
      {/* tiny cottage */}
      <path d="M-6 2 v-8 l6 -6 l6 6 v8 l-6 3z" fill="#fff6e6" {...line} />
      <path d="M-8 -6 l8 -8 l8 8 l-2 1 l-6 -6 l-6 6z" fill="#f7a7bf" {...line} />
      <rect x={-1.5} y={-2} width={3} height={4.5} rx={1} fill="#b98458" />
    </g>
  );
}

function Pine({ x, y, s = 1, c = '#3f9a63' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-1.2} y={-2} width={2.4} height={5} fill="#8a6b4a" />
      <path d="M0 -24 L9 -6 H-9 Z M0 -16 L11 0 H-11 Z" fill={c} {...line} />
    </g>
  );
}

function Round({ x, y, s = 1, c = '#79c99e', fruit }: { x: number; y: number; s?: number; c?: string; fruit?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-1.3} y={-6} width={2.6} height={8} rx={1} fill="#a07a55" />
      <circle cx={0} cy={-13} r={9} fill={c} {...line} />
      <path d="M-5 -17 a6 6 0 0 1 5 -3" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {fruit && [[-4, -12], [3, -15], [4, -9]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={1.5} fill={fruit} />)}
    </g>
  );
}

function Flower({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0 v4" stroke="#57ad82" strokeWidth={1} />
      <circle r={2} fill={c} />
      <circle r={0.8} fill="#ffe08a" />
    </g>
  );
}

export function ThemeThumb({ theme, className }: { theme: LandTheme; className?: string }) {
  const sky = theme === 'countryside' ? ['#bfe6f5', '#fff1cf'] : theme === 'blossom' ? ['#cde9f7', '#fde9f0'] : ['#a9dcf3', '#e3f5fb'];
  const hill = theme === 'forest' ? ['#6fbf7d', '#57ad6a'] : theme === 'countryside' ? ['#c9e08a', '#b5d36f'] : ['#a6dc8c', '#8fd176'];
  const id = `tt-${theme}`;
  return (
    <svg viewBox="0 0 160 84" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width={160} height={84} fill={`url(#${id})`} />
      <circle cx={132} cy={16} r={7} fill="#fff4b8" />
      <path d="M14 20 q4 -7 11 -4 q4 -5 10 -1 q6 0 6 5 h-28z" fill="#fff" opacity={0.9} />
      <path d="M0 50 q30 -16 64 -6 q34 -14 96 2 v40 h-160z" fill={hill[0]} />
      <path d="M0 62 q46 -12 92 -2 q36 -8 68 0 v26 h-160z" fill={hill[1]} />

      {theme === 'meadow' && (
        <>
          <Round x={28} y={52} s={0.9} />
          <Round x={136} y={50} s={0.8} c="#8fd18a" />
          {[[18, 70, '#f7a7bf'], [36, 76, '#fff'], [56, 72, '#ffd86b'], [108, 74, '#c6b3f2'], [124, 70, '#f7a7bf'], [142, 76, '#fff'], [98, 80, '#ffd86b'], [10, 80, '#c6b3f2']].map(([x, y, c], i) => (
            <Flower key={i} x={x as number} y={y as number} c={c as string} />
          ))}
        </>
      )}
      {theme === 'forest' && (
        <>
          <Pine x={14} y={58} s={1.1} c="#2f8a55" />
          <Pine x={30} y={54} c="#3f9a63" />
          <Pine x={44} y={62} s={0.8} c="#2f8a55" />
          <Pine x={118} y={58} s={0.9} c="#3f9a63" />
          <Pine x={134} y={54} s={1.15} c="#2f8a55" />
          <Pine x={150} y={62} s={0.85} c="#3f9a63" />
          <circle cx={112} cy={78} r={2.6} fill="#ef6f86" />
          <rect x={111.4} y={78} width={1.2} height={3} fill="#fff" />
        </>
      )}
      {theme === 'riverside' && (
        <>
          <path d="M108 84 q-6 -10 10 -16 q14 -6 8 -14 q-4 -6 34 -8 v38z" fill="#8fd0ea" />
          <path d="M120 70 q6 -2 8 -6 M140 58 h8" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
          <Round x={24} y={56} s={0.85} />
          <path d="M100 76 v-10 M103 77 v-12 M97 77 v-8" stroke="#57ad82" strokeWidth={1.4} strokeLinecap="round" />
          <ellipse cx={103} cy={64} rx={1.6} ry={3} fill="#a07a55" />
        </>
      )}
      {theme === 'blossom' && (
        <>
          <Round x={26} y={56} s={1.05} c="#f9bdd1" />
          <Round x={138} y={54} s={0.95} c="#f7a7bf" />
          {[[60, 20], [78, 30], [100, 14], [118, 34], [44, 36], [146, 26]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={2} ry={1.2} fill="#f7a7bf" transform={`rotate(${i * 40} ${x} ${y})`} />
          ))}
          <path d="M8 80 q20 -4 40 0" stroke="#f9bdd1" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
        </>
      )}
      {theme === 'countryside' && (
        <>
          <path d="M0 66 q40 -8 70 -2 v20 h-70z" fill="#f2cf6b" />
          <path d="M6 70 l4 -3 M16 69 l4 -3 M26 68 l4 -3 M36 68 l4 -3 M46 68 l4 -3 M56 68 l4 -3 M10 76 l4 -3 M22 75 l4 -3 M34 75 l4 -3 M46 75 l4 -3" stroke="#d9a63f" strokeWidth={1} strokeLinecap="round" />
          <Round x={140} y={54} s={0.9} c="#79c99e" fruit="#ef6f86" />
          <path d="M108 72 h28 M108 72 v6 M122 72 v6 M136 72 v6 M108 76 h28" stroke="#c08955" strokeWidth={1.4} strokeLinecap="round" />
        </>
      )}
      <Plot />
    </svg>
  );
}
