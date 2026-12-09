/**
 * StudyLand Plus collections: "Atelier" (interior) and "Wisteria Garden"
 * (outdoor). Original procedural art drawn with the same primitives, light
 * direction, tinted outlines and one-highlight rule as ./furniture.tsx, so
 * Plus pieces sit in a room next to free pieces without looking imported.
 *
 * The Plus look is materials, not glitter: deeper walnut, brass, velvet,
 * glass and stone, in the same muted palette. No gold badges are drawn on the
 * art itself; the small Plus mark is UI only.
 */
import type { ReactElement } from 'react';
import { Ball, Box, Cyl, FaceY, Shadow, Top, iso, shade, tol } from './draw';
import { Bloom, BookStack, Glow, Leg, Mug, OpenBook, PlantPot, Soft, leafAt } from './details';

type R = (c: string) => ReactElement;
const WALNUT = '#8f5f3f';
const WALNUT_L = '#a8744f';
const BRASS = '#d6a94f';
const STONE = '#d9d2c4';
const LEAF = '#7fae7a';
const LEAF_D = '#5f9467';
const WISTERIA = ['#b7a3dc', '#cbb9ea', '#a08bcb'];
const n1 = (v: number) => v.toFixed(1);
const BOOKS = ['#c98f84', '#7fa88f', '#e0b866', '#8ea4c8', '#b39bc9', '#d9a074'];

/** Upright books along a shelf on the +y face (face px), bottoms at b. */
function Spines({ x, b, n, h = 13, s = 0 }: { x: number; b: number; n: number; h?: number; s?: number }) {
  let u = x;
  const out: ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    const w = 2.6 + ((i + s) % 3) * 0.6;
    const hh = h - ((i * 5 + s) % 4);
    const c = BOOKS[(i + s) % BOOKS.length];
    out.push(<rect key={i} x={n1(u)} y={n1(b - hh)} width={n1(w)} height={n1(hh)} rx={0.5} fill={c} {...tol(c, 0.55)} strokeWidth={0.45} />);
    u += w + 0.3;
  }
  return <>{out}</>;
}

export const PLUS_FURNITURE: Record<string, R> = {
  /* ───────── Atelier ───────── */

  /** Slant-top writing bureau with a brass task lamp and a letter in progress. */
  'plus-writing-desk': (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.92} />
      {[
        [0.14, 0.84],
        [1.86, 0.84],
        [1.86, 0.2],
      ].map(([x, y], i) => (
        <Leg key={i} x={x} y={y} h={14} c={shade(c, -0.1)} w={3} taper={0.55} />
      ))}
      <Box x={0.08} y={0.16} z={14} w={1.84} d={0.7} h={18} c={c} />
      <FaceY x={0.08} y={0.86} z={32}>
        {[3, 21, 39].map((u) => (
          <g key={u}>
            <rect x={u} y={3} width={16} height={12} rx={1.6} fill={shade(c, 0.08)} {...tol(c, 0.6)} strokeWidth={0.7} />
            <circle cx={u + 8} cy={9} r={1.3} fill={BRASS} {...tol(BRASS)} strokeWidth={0.5} />
          </g>
        ))}
      </FaceY>
      {/* the hutch with pigeonholes */}
      <Box x={0.08} y={0.12} z={32} w={1.84} d={0.22} h={24} c={shade(c, -0.04)} />
      <FaceY x={0.08} y={0.34} z={56}>
        {[2, 14, 26, 38, 50].map((u) => (
          <rect key={u} x={u} y={3} width={9} height={8} rx={1} fill={shade(c, -0.32)} opacity={0.75} />
        ))}
        {[2, 14, 26, 38, 50].map((u, i) => (
          <rect key={`l${u}`} x={u + 1.5} y={6 + (i % 2)} width={6} height={5 - (i % 2)} rx={0.5} fill={i % 2 ? '#fbf3e6' : '#efe2c9'} />
        ))}
        <rect x={2} y={14} width={57} height={8} rx={1} fill={shade(c, -0.25)} opacity={0.6} />
      </FaceY>
      {/* writing surface: letter, ink, a pressed flower */}
      <Top x={0.5} y={0.42} z={32.5}>
        <rect x={0} y={0} width={16} height={11} rx={0.8} fill="#fffaf0" {...tol('#fffaf0', 0.4)} strokeWidth={0.5} transform="rotate(-6)" />
        <path d="M2 3 h10 M2 5.4 h8 M2 7.8 h11" stroke="#8a7a6c" strokeWidth={0.5} strokeLinecap="round" transform="rotate(-6)" />
      </Top>
      <Cyl cx={1.42} cy={0.62} z={32} r={0.05} h={5} c="#2f3b44" top="#1d2530" />
      {(() => {
        const [sx, sy] = iso(1.44, 0.6, 37);
        return <path d={`M${n1(sx)} ${n1(sy)} l5 -9`} stroke="#f2ead9" strokeWidth={1.2} strokeLinecap="round" />;
      })()}
      {/* brass lamp */}
      {(() => {
        const [bx, by] = iso(1.74, 0.5, 32);
        return (
          <g>
            <ellipse cx={bx} cy={by} rx={4} ry={2} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
            <path d={`M${n1(bx)} ${n1(by)} v-16 l-8 -4`} stroke={shade(BRASS, -0.2)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
            <path d={`M${n1(bx - 14)} ${n1(by - 17)} q6 -6 11 -2 l-2 5 z`} fill="#3f6b58" {...tol('#3f6b58')} strokeWidth={0.6} />
            <Glow sx={bx - 10} sy={by - 12} rx={9} ry={5} />
          </g>
        );
      })()}
    </g>
  ),

  /** Channel-tufted velvet sofa with bolster cushions and a folded throw. */
  'plus-velvet-sofa': (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.94} />
      {[
        [0.16, 0.84],
        [1.84, 0.84],
        [1.84, 0.18],
      ].map(([x, y], i) => (
        <g key={i}>
          <Leg x={x} y={y} h={6} c={BRASS} w={2.4} taper={0.5} />
        </g>
      ))}
      <Soft x={0.06} y={0.12} z={6} w={1.88} d={0.78} h={11} c={shade(c, -0.08)} r={4} />
      <Soft x={0.06} y={0.06} z={17} w={1.88} d={0.24} h={24} c={c} r={8} />
      <FaceY x={0.06} y={0.3} z={41}>
        {[10, 20, 30, 40, 50].map((u) => (
          <path key={u} d={`M${u} 5 V22`} stroke={shade(c, -0.25)} strokeWidth={0.9} strokeOpacity={0.55} strokeLinecap="round" />
        ))}
        <path d="M6 4 Q30 -1 54 4" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      </FaceY>
      {/* seat cushions */}
      <Soft x={0.2} y={0.3} z={17} w={0.8} d={0.56} h={5} c={shade(c, 0.06)} r={3} />
      <Soft x={1.0} y={0.3} z={17} w={0.8} d={0.56} h={5} c={shade(c, 0.06)} r={3} />
      {/* rolled arms */}
      <Cyl cx={0.12} cy={0.52} z={14} r={0.1} h={14} c={c} />
      <Cyl cx={1.88} cy={0.52} z={14} r={0.1} h={14} c={c} />
      {/* bolster + throw */}
      <Soft x={0.24} y={0.32} z={22} w={0.36} d={0.14} h={7} c="#efe2c9" r={3} />
      <Soft x={1.28} y={0.4} z={22} w={0.5} d={0.4} h={2.6} c="#c9b28f" r={1.2} />
      <Top x={1.28} y={0.4} z={24.8}>
        <path d="M2 2 h12 M2 6 h12 M2 10 h12" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.7} />
      </Top>
    </g>
  ),

  /** Wingback reading chair with a footstool, a lamp-lit book and a tasselled cushion. */
  'plus-reading-chair': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.5} />
      <Leg x={0.16} y={0.86} h={6} c={WALNUT} w={2.6} />
      <Leg x={0.84} y={0.86} h={6} c={WALNUT} w={2.6} />
      <Leg x={0.84} y={0.18} h={6} c={WALNUT} w={2.6} />
      <Soft x={0.1} y={0.18} z={6} w={0.8} d={0.72} h={10} c={shade(c, -0.08)} r={3} />
      <Soft x={0.1} y={0.1} z={16} w={0.8} d={0.2} h={34} c={c} r={6} />
      {/* wings */}
      <Soft x={0.06} y={0.18} z={20} w={0.14} d={0.42} h={22} c={shade(c, -0.04)} r={4} />
      <Soft x={0.8} y={0.18} z={20} w={0.14} d={0.42} h={22} c={shade(c, -0.12)} r={4} />
      <Soft x={0.2} y={0.32} z={16} w={0.6} d={0.52} h={5} c={shade(c, 0.08)} r={2.4} />
      <Soft x={0.32} y={0.28} z={21} w={0.36} d={0.12} h={9} c="#e0b866" r={3} />
      <OpenBook x={0.5} y={0.6} z={21.5} c="#8ea4c8" />
    </g>
  ),

  /** Tall arched bookcase with a rolling-ladder rail and a sleeping lamp. */
  'plus-arched-bookcase': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.5} />
      <Box x={0.06} y={0.08} z={0} w={0.88} d={0.42} h={78} c={c} />
      <FaceY x={0.06} y={0.5} z={78}>
        <path d="M3 76 V14 Q14 2 25 14 V76 Z" fill={shade(c, -0.35)} opacity={0.85} />
        {[30, 46, 62].map((v) => (
          <rect key={v} x={3} y={v} width={22.4} height={1.8} fill={shade(c, 0.1)} />
        ))}
        <Spines x={4} b={30} n={6} h={12} />
        <Spines x={4.5} b={46} n={5} h={13} s={2} />
        <Spines x={4} b={62} n={6} h={12} s={4} />
        <Spines x={5} b={75.5} n={4} h={11} s={1} />
        {/* a little arched window of light at the top */}
        <path d="M8 22 Q14 12 20 22 Z" fill="#ffe7b0" opacity={0.85} />
      </FaceY>
      <FaceY x={0.06} y={0.5} z={80}>
        <path d="M0 2 Q14 -10 28 2" stroke={shade(c, -0.2)} strokeWidth={1.6} fill="none" />
      </FaceY>
      <Box x={0.02} y={0.06} z={78} w={0.96} d={0.46} h={3} c={shade(c, 0.06)} />
      <Ball cx={0.5} cy={0.3} z={86} r={0.06} c={BRASS} />
    </g>
  ),

  /** Floor lamp with a hand-blown glass globe on a brass stem. */
  'plus-glass-lamp': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.28} />
      <Cyl cx={0.5} cy={0.5} z={0} r={0.16} h={3} c={BRASS} />
      <Cyl cx={0.5} cy={0.5} z={3} r={0.03} h={56} c={shade(BRASS, -0.1)} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 66);
        return (
          <g>
            <Glow sx={sx} sy={sy} rx={18} ry={14} />
            <circle cx={sx} cy={sy} r={8.5} fill={c} opacity={0.92} {...tol(c, 0.5)} strokeWidth={0.7} />
            <path d={`M${n1(sx - 4.5)} ${n1(sy - 3)} q2 -3 5 -3`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} fill="none" strokeLinecap="round" />
            <ellipse cx={sx} cy={sy + 7.5} rx={3} ry={1.2} fill={BRASS} />
          </g>
        );
      })()}
    </g>
  ),

  /** Glass terrarium cabinet: a tiny forest under a dome. */
  'plus-terrarium': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.46} />
      {[
        [0.16, 0.84],
        [0.84, 0.84],
        [0.84, 0.16],
      ].map(([x, y], i) => (
        <Leg key={i} x={x} y={y} h={18} c={c} w={2.6} taper={0.6} />
      ))}
      <Box x={0.1} y={0.1} z={18} w={0.8} d={0.8} h={5} c={c} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 23);
        return (
          <g>
            <ellipse cx={sx} cy={sy} rx={18} ry={9} fill="#7a5a3e" />
            <path d={leafAt(sx - 6, sy, 14, 3.2, -14) + leafAt(sx - 2, sy, 18, 3.4, 4) + leafAt(sx + 5, sy, 12, 3, 22)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
            <path d={leafAt(sx + 2, sy + 2, 9, 2.6, -30) + leafAt(sx + 8, sy + 1, 8, 2.4, 40)} fill={LEAF_D} {...tol(LEAF_D)} strokeWidth={0.6} />
            <circle cx={sx - 8} cy={sy + 2} r={2} fill="#e8836f" />
            <circle cx={sx - 8} cy={sy + 1.3} r={0.6} fill="#fff" />
            <path d={`M${n1(sx - 18)} ${n1(sy)} V${n1(sy - 14)} Q${n1(sx)} ${n1(sy - 40)} ${n1(sx + 18)} ${n1(sy - 14)} V${n1(sy)}`} fill="#dff1f2" fillOpacity={0.28} stroke="#a9c7c9" strokeWidth={0.9} />
            <path d={`M${n1(sx - 12)} ${n1(sy - 10)} Q${n1(sx - 8)} ${n1(sy - 26)} ${n1(sx + 2)} ${n1(sy - 30)}`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.3} fill="none" strokeLinecap="round" />
            <circle cx={sx} cy={sy - 33} r={1.8} fill={BRASS} />
          </g>
        );
      })()}
    </g>
  ),

  /** A brass-and-walnut tea trolley: teapot, cups, a lemon cake. */
  'plus-tea-cart': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.46} />
      {[
        [0.14, 0.86],
        [0.86, 0.86],
        [0.86, 0.14],
        [0.14, 0.14],
      ].map(([x, y], i) => (
        <Cyl key={i} cx={x} cy={y} z={2} r={0.025} h={28} c={BRASS} />
      ))}
      {(() => {
        const [wx, wy] = iso(0.14, 0.86, 2);
        const [vx, vy] = iso(0.86, 0.86, 2);
        return (
          <g>
            <circle cx={wx} cy={wy} r={2.6} fill="#3e4a43" />
            <circle cx={vx} cy={vy} r={2.6} fill="#3e4a43" />
          </g>
        );
      })()}
      <Box x={0.1} y={0.1} z={10} w={0.8} d={0.8} h={2} c={c} />
      <Box x={0.1} y={0.1} z={28} w={0.8} d={0.8} h={2} c={c} />
      <BookStack x={0.3} y={0.5} z={12} n={2} />
      <Cyl cx={0.36} cy={0.4} z={30} r={0.13} h={9} c="#f2ebdf" top="#fbf6ee" />
      {(() => {
        const [sx, sy] = iso(0.36, 0.4, 39);
        return <path d={`M${n1(sx + 4)} ${n1(sy + 4)} q6 -1 7 -6 M${n1(sx - 4)} ${n1(sy + 3)} q-4 0 -3 4`} stroke="#c9bba5" strokeWidth={1.2} fill="none" strokeLinecap="round" />;
      })()}
      <Mug x={0.7} y={0.64} z={30} c="#fbf3e6" steam />
      <Cyl cx={0.66} cy={0.3} z={30} r={0.12} h={6} c="#f3d27a" top="#fff1c9" />
    </g>
  ),

  /** A desk globe on a brass meridian, slowly turning. */
  'plus-globe': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.3} />
      {[
        [0.3, 0.7],
        [0.7, 0.7],
        [0.7, 0.3],
      ].map(([x, y], i) => (
        <Leg key={i} x={x} y={y} h={20} c={WALNUT} w={2.4} taper={0.6} />
      ))}
      <Cyl cx={0.5} cy={0.5} z={20} r={0.24} h={2} c={WALNUT_L} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 36);
        return (
          <g>
            <circle cx={sx} cy={sy} r={11} fill={c} {...tol(c, 0.6)} strokeWidth={0.8} />
            <g className="anim-sway sl-ambient" style={{ transformOrigin: `${sx}px ${sy}px` }}>
              <path d={`M${n1(sx - 7)} ${n1(sy - 4)} q4 -4 7 -1 q3 3 -1 5 q-4 2 -6 -4 Z M${n1(sx + 2)} ${n1(sy + 3)} q4 -1 5 3 q-2 4 -5 1 Z`} fill="#d9c79b" opacity={0.9} />
            </g>
            <path d={`M${n1(sx - 6)} ${n1(sy - 6)} q3 -3 7 -3`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.2} fill="none" strokeLinecap="round" />
            <path d={`M${n1(sx - 14)} ${n1(sy + 6)} A15 15 0 0 1 ${n1(sx + 6)} ${n1(sy - 14)}`} stroke={BRASS} strokeWidth={1.6} fill="none" />
          </g>
        );
      })()}
    </g>
  ),

  /* ───────── Wisteria Garden ───────── */

  /** A timber arbour dripping with wisteria, with a bench underneath. */
  'plus-garden-arbor': (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.9} />
      {[
        [0.12, 0.2],
        [0.12, 0.8],
        [1.88, 0.2],
        [1.88, 0.8],
      ].map(([x, y], i) => (
        <Box key={i} x={x - 0.05} y={y - 0.05} z={0} w={0.1} d={0.1} h={70} c={c} />
      ))}
      {/* bench */}
      <Box x={0.4} y={0.36} z={10} w={1.2} d={0.3} h={3} c={shade(c, 0.04)} />
      <Leg x={0.46} y={0.6} h={10} c={c} w={2.4} />
      <Leg x={1.54} y={0.6} h={10} c={c} w={2.4} />
      {/* rafters */}
      {[0.1, 0.5, 0.9].map((y) => (
        <Box key={y} x={0} y={y - 0.04} z={70} w={2} d={0.08} h={4} c={shade(c, -0.05)} />
      ))}
      <Box x={0.06} y={0} z={74} w={0.08} d={1} h={3} c={c} />
      <Box x={1.86} y={0} z={74} w={0.08} d={1} h={3} c={c} />
      {/* hanging blooms */}
      {Array.from({ length: 14 }).map((_, i) => {
        const x = 0.15 + (i % 7) * 0.28;
        const y = i < 7 ? 0.14 : 0.86;
        const [sx, sy] = iso(x, y, 72);
        const len = 10 + ((i * 7) % 9);
        const col = WISTERIA[i % 3];
        return (
          <g key={i} className="anim-sway sl-ambient" style={{ transformOrigin: `${sx}px ${sy}px`, animationDelay: `${-i * 0.4}s` }}>
            <path d={`M${n1(sx)} ${n1(sy)} q-3 ${len / 2} 0 ${len} q3 -${len / 2} 0 -${len} Z`} fill={col} {...tol(col, 0.45)} strokeWidth={0.5} />
            <circle cx={sx} cy={sy + len * 0.3} r={1.1} fill="#e9e0f6" />
          </g>
        );
      })}
      {(() => {
        const [ax, ay] = iso(0.1, 0.5, 74);
        const [bx, by] = iso(1.9, 0.5, 74);
        return <path d={leafAt(ax, ay, 12, 4, -70) + leafAt(bx, by, 12, 4, 110) + leafAt((ax + bx) / 2, (ay + by) / 2 - 2, 10, 4, -90)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />;
      })()}
    </g>
  ),

  /** A stone-rimmed koi pond with a little arched footbridge and lily pads. */
  'plus-koi-pond': () => (
    <g>
      <Top x={0} y={0} z={0.5}>
        <path d="M6 32 C 4 10 32 2 50 8 C 64 14 62 46 46 56 C 26 64 8 54 6 32 Z" fill={STONE} stroke="#c8beac" strokeWidth={7} strokeLinejoin="round" />
        <path d="M6 32 C 4 10 32 2 50 8 C 64 14 62 46 46 56 C 26 64 8 54 6 32 Z" fill="#6fa8b6" />
        <path d="M10 32 C 10 16 32 8 48 13 C 58 18 58 42 44 50 C 28 58 12 50 10 32 Z" fill="#82b9c4" />
        <path d="M16 22 C 20 14 32 10 40 14" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <g className="anim-sway sl-ambient" style={{ transformOrigin: '30px 34px' }}>
          <path d="M22 30 q6 -4 12 0 q-6 4 -12 0 l-3 -2 0 4 Z" fill="#f08a5d" />
          <circle cx={27} cy={29.6} r={1.2} fill="#fff8ec" />
          <path d="M38 42 q5 -3 10 0 q-5 3 -10 0 l-2.6 -1.6 0 3.2 Z" fill="#fff8ec" />
          <circle cx={42} cy={41.6} r={1.1} fill="#f08a5d" />
        </g>
        <path d="M44 22 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z M44 22 l5 -2 l-1 -3 Z" fill="#8fbf86" {...tol('#8fbf86')} />
        <circle cx={44} cy={21} r={1.6} fill="#f2c6d2" />
        <path d="M18 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z" fill="#8fbf86" {...tol('#8fbf86')} />
        <ellipse className="anim-ripple sl-ambient" cx={34} cy={36} rx={4} ry={4} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} />
      </Top>
      {/* moss stones on the rim */}
      <Ball cx={1.7} cy={0.4} z={0} r={0.12} c="#cfc6b4" />
      <Ball cx={0.3} cy={1.6} z={0} r={0.1} c="#c7bea9" />
      {(() => {
        const [sx, sy] = iso(1.72, 0.36, 8);
        return <path d={leafAt(sx, sy, 6, 2, -60) + leafAt(sx, sy, 6, 2, -120)} fill={LEAF} />;
      })()}
      {/* stone lantern */}
      <Box x={1.6} y={1.5} z={0} w={0.16} d={0.16} h={14} c={STONE} />
      <Box x={1.52} y={1.42} z={14} w={0.32} d={0.32} h={8} c={shade(STONE, 0.04)} />
      <FaceY x={1.52} y={1.74} z={22}>
        <rect x={3} y={2} width={4} height={4} rx={1} fill="#ffd98a" />
      </FaceY>
      <Box x={1.46} y={1.36} z={22} w={0.44} d={0.44} h={3} c={shade(STONE, -0.06)} />
    </g>
  ),

  /** A clipped topiary in a stone urn. */
  'plus-topiary': (c) => (
    <g>
      <PlantPot cx={0.5} cy={0.5} r={0.24} h={14} c={STONE} band={shade(STONE, -0.1)} />
      <Cyl cx={0.5} cy={0.5} z={14} r={0.03} h={14} c={WALNUT} />
      <Ball cx={0.5} cy={0.5} z={22} r={0.2} c={c} />
      <Ball cx={0.5} cy={0.5} z={40} r={0.27} c={c} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 48);
        return (
          <g>
            <path d={`M${n1(sx - 6)} ${n1(sy - 6)} q3 -3 7 -2`} stroke="#fff" strokeOpacity={0.45} strokeWidth={1.2} fill="none" strokeLinecap="round" />
            <Bloom sx={sx + 5} sy={sy + 2} r={1.8} c="#f6e7c8" />
            <Bloom sx={sx - 6} sy={sy + 6} r={1.6} c="#f6e7c8" />
          </g>
        );
      })()}
    </g>
  ),

  /** Three paper lanterns on a bent bamboo pole, glowing at dusk. */
  'plus-garden-lanterns': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.3} />
      <Cyl cx={0.3} cy={0.6} z={0} r={0.05} h={4} c={STONE} />
      {(() => {
        const [bx, by] = iso(0.3, 0.6, 4);
        const lamps = [
          [12, 46],
          [24, 38],
          [32, 26],
        ];
        return (
          <g>
            <path d={`M${n1(bx)} ${n1(by)} V${n1(by - 54)} q6 -10 30 -4`} stroke="#b5a06a" strokeWidth={2.2} fill="none" strokeLinecap="round" />
            {lamps.map(([dx, dy], i) => (
              <g key={i} className="anim-sway sl-ambient" style={{ transformOrigin: `${bx + dx}px ${by - dy - 14}px`, animationDelay: `${-i}s` }}>
                <path d={`M${n1(bx + dx)} ${n1(by - 54 + (i === 2 ? -2 : 0))} V${n1(by - dy - 8)}`} stroke="#6f5a3e" strokeWidth={0.6} />
                <Glow sx={bx + dx} sy={by - dy} rx={8} ry={6} />
                <ellipse cx={bx + dx} cy={by - dy} rx={4.4} ry={6} fill={i === 1 ? '#f4c27a' : c} {...tol(c, 0.5)} strokeWidth={0.6} />
                <path d={`M${n1(bx + dx - 4)} ${n1(by - dy)} h8`} stroke="#fff" strokeOpacity={0.4} strokeWidth={0.6} />
              </g>
            ))}
          </g>
        );
      })()}
    </g>
  ),
};

