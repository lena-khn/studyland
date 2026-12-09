/**
 * Roofs. Every roof style is its own little piece of architecture: pitch, slope
 * profile (straight, flared, swept or rounded), tile material, ridge, eave and
 * verge overhangs and trim. Colour is separate (a house-wide roof colour, or the
 * style's own), so any style can be combined with any colour.
 *
 * The slope surface is drawn in a flat "roof space" (u across the slope, 32 px
 * per tile; v down the slope from the ridge, VS px per tile of run) and mapped
 * onto each plane with an affine transform, so tile patterns stay continuous
 * from tile to tile and the same texture works on every pitch.
 */
import type { ReactNode } from 'react';
import { Box, FaceX, FaceY, Top, shade, tol } from './draw';
import { LEVEL_H, SLAB, WALL_H, iso, pts, type Pt } from '@/engine/iso';
import type { Exterior, RoofPiece } from '@/engine/types';
import { FacadePolygon } from './facade';

const floorTop = (L: number) => L * LEVEL_H + SLAB;
const DK = '#2e1f1a';
const TRIM_WHITE = '#fffaf3';
const VS = 36;

export type RoofTex = 'barrel' | 'seam' | 'scallop' | 'slate' | 'shake' | 'glazed' | 'plain' | 'pantile' | 'moss' | 'kawara' | 'victorian';
type Ridge = 'caps' | 'metal' | 'lead' | 'board' | 'tufts' | 'kawara' | 'cresting';
type Vent = 'round' | 'lattice' | 'lancet' | 'none';

export interface RoofStyle {
  tex: RoofTex;
  /** The style's own colour (used when the house has no roof colour). */
  color: string;
  /** Rise multiplier (1 = the classic StudyLand gable). */
  pitch: number;
  /** Slope profile: [t, h] with t 0 → 1 from ridge to eave and h 1 → 0 (height fraction). */
  profile: Array<[number, number]>;
  /** Eave overhang past the wall (tiles). */
  eave: number;
  /** Verge overhang past the gable wall (tiles). */
  verge: number;
  /** Extra lift at the eave tip (px) — swept, upturned eaves. */
  flick?: number;
  /** Fascia, bargeboard and ridge-board colour. */
  trim: string;
  ridge: Ridge;
  /** Visible roof edge thickness (px). */
  thick: number;
  vent: Vent;
}

const STRAIGHT: Array<[number, number]> = [
  [0, 1],
  [1, 0],
];

export const ROOF_STYLES: Record<string, RoofStyle> = {
  'roof-terracotta': { tex: 'barrel', color: '#d9714f', pitch: 0.95, profile: STRAIGHT, eave: 0.13, verge: 0.1, trim: '#9c6b4a', ridge: 'caps', thick: 4, vent: 'round' },
  'roof-mint': { tex: 'seam', color: '#8fae8b', pitch: 0.95, profile: STRAIGHT, eave: 0.1, verge: 0.08, trim: TRIM_WHITE, ridge: 'metal', thick: 3, vent: 'round' },
  'roof-pink': { tex: 'scallop', color: '#e9a0b4', pitch: 1.08, profile: [[0, 1], [0.6, 0.3], [1, 0]], eave: 0.15, verge: 0.12, trim: TRIM_WHITE, ridge: 'caps', thick: 5, vent: 'round' },
  'roof-lav': { tex: 'scallop', color: '#b9a2e3', pitch: 1.08, profile: [[0, 1], [0.6, 0.3], [1, 0]], eave: 0.15, verge: 0.12, trim: TRIM_WHITE, ridge: 'caps', thick: 5, vent: 'round' },
  'roof-slate': { tex: 'slate', color: '#5d6470', pitch: 1.18, profile: STRAIGHT, eave: 0.08, verge: 0.06, trim: '#e9e4dc', ridge: 'lead', thick: 3, vent: 'lancet' },
  'roof-shake': { tex: 'shake', color: '#b98a5e', pitch: 1.04, profile: STRAIGHT, eave: 0.15, verge: 0.12, trim: '#8a5e3f', ridge: 'board', thick: 6, vent: 'round' },
  'roof-ceramic': { tex: 'glazed', color: '#5b8fc4', pitch: 1, profile: STRAIGHT, eave: 0.1, verge: 0.09, trim: TRIM_WHITE, ridge: 'caps', thick: 4, vent: 'round' },
  'roof-red': { tex: 'plain', color: '#c4453c', pitch: 1.1, profile: STRAIGHT, eave: 0.1, verge: 0.08, trim: TRIM_WHITE, ridge: 'caps', thick: 4, vent: 'round' },
  'roof-cream': { tex: 'pantile', color: '#efe0bf', pitch: 0.82, profile: STRAIGHT, eave: 0.18, verge: 0.13, trim: '#b58463', ridge: 'caps', thick: 4, vent: 'none' },
  'roof-moss': { tex: 'moss', color: '#7fa564', pitch: 1, profile: [[0, 1], [0.3, 0.86], [0.72, 0.4], [1, 0]], eave: 0.14, verge: 0.12, trim: '#8a5e3f', ridge: 'tufts', thick: 8, vent: 'round' },
  'plus-roof-kawara': { tex: 'kawara', color: '#4f5d73', pitch: 1.08, profile: [[0, 1], [0.38, 0.5], [0.78, 0.12], [1, 0]], eave: 0.24, verge: 0.2, flick: 7, trim: '#4a3a30', ridge: 'kawara', thick: 6, vent: 'lattice' },
  'plus-roof-victorian': { tex: 'victorian', color: '#7b5a78', pitch: 1.5, profile: STRAIGHT, eave: 0.1, verge: 0.1, trim: TRIM_WHITE, ridge: 'cresting', thick: 4, vent: 'lancet' },
};

/** House-wide roof colours. */
export const ROOF_COLORS: Record<string, string> = {
  'roofc-terracotta': '#d9714f',
  'roofc-sage': '#8fae8b',
  'roofc-pink': '#e9a0b4',
  'roofc-charcoal': '#5d6470',
  'roofc-cedar': '#b98a5e',
  'roofc-blue': '#5b8fc4',
  'roofc-red': '#c4453c',
  'roofc-cream': '#efe0bf',
  'roofc-moss': '#7fa564',
  'roofc-indigo': '#4f5d73',
  'roofc-plum': '#7b5a78',
  'plus-roofc-verdigris': '#6fa79a',
};

export const roofStyle = (m: string): RoofStyle => ROOF_STYLES[m] ?? ROOF_STYLES['roof-terracotta'];
export const roofColorFor = (m: string, roofColor?: string) => (roofColor && ROOF_COLORS[roofColor]) || roofStyle(m).color;
export const FLAT_ROOF = '#e8dccd';

/* ───────────────────────── textures (roof space) ───────────────────────── */

/** Colourless overlays: shadows in warm dark, highlights in white, so each works on any colour. */
export function RoofPatterns() {
  const d = (o: number) => ({ fill: DK, fillOpacity: o });
  const w = (o: number) => ({ fill: '#fff', fillOpacity: o });
  const sd = (o: number, sw = 0.8) => ({ stroke: DK, strokeOpacity: o, strokeWidth: sw, fill: 'none', strokeLinecap: 'round' as const });
  const sw = (o: number, wd = 0.6) => ({ stroke: '#fff', strokeOpacity: o, strokeWidth: wd, fill: 'none', strokeLinecap: 'round' as const });
  const P = (id: string, width: number, height: number, children: ReactNode) => (
    <pattern id={`rt-${id}`} width={width} height={height} patternUnits="userSpaceOnUse">
      {children}
    </pattern>
  );
  return (
    <>
      <linearGradient id="rt-sheen" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={96}>
        <stop offset={0} stopColor="#fff" stopOpacity={0.18} />
        <stop offset={0.45} stopColor="#fff" stopOpacity={0} />
        <stop offset={1} stopColor={DK} stopOpacity={0.16} />
      </linearGradient>
      <linearGradient id="rt-eave-shade" x1={0} y1={0} x2={0} y2={1}>
        <stop offset={0} stopColor={DK} stopOpacity={0.3} />
        <stop offset={1} stopColor={DK} stopOpacity={0} />
      </linearGradient>
      {/* half-round clay barrels: a lit crown, a shaded flank and arched tile ends */}
      {P('barrel', 8, 10, (
        <>
          <rect x={5} width={3} height={10} {...d(0.2)} />
          <rect x={0} width={1} height={10} {...d(0.1)} />
          <rect x={1.7} width={1.7} height={10} {...w(0.26)} />
          <path d="M0.2 10 V9 Q0.2 6.8 4 6.8 Q7.8 6.8 7.8 9 V10 Z" {...d(0.12)} />
          <path d="M0.4 9.2 Q0.6 7.2 4 7.2 Q7.4 7.2 7.6 9.2" {...sd(0.45, 0.8)} />
          <path d="M1.6 7.9 Q2.6 7.4 4 7.4" {...sw(0.5, 0.6)} />
        </>
      ))}
      {/* standing seam metal: crisp raised seams, faint panel oil-canning */}
      {P('seam', 8, 72, (
        <>
          <rect x={4} width={4} height={72} {...w(0.05)} />
          <rect x={0} width={0.9} height={72} {...d(0.32)} />
          <rect x={0.9} width={0.7} height={72} {...w(0.45)} />
          <path d="M3 10 q1 8 0 18 M5.5 40 q-1 9 0 18" {...sw(0.12, 0.8)} />
        </>
      ))}
      {/* fish-scale cottage shingles in staggered rows */}
      {P('scallop', 8, 12, (
        <>
          <path d="M0 0 V2.6 A4 3.4 0 0 0 8 2.6 V0" {...sd(0.34, 0.9)} />
          <path d="M-4 6 V8.6 A4 3.4 0 0 0 4 8.6 V6 M4 6 V8.6 A4 3.4 0 0 0 12 8.6 V6" {...sd(0.34, 0.9)} />
          <path d="M1.6 2.4 A2.6 2 0 0 0 4 4.4 M-2.4 8.4 A2.6 2 0 0 0 0 10.4 M5.6 8.4 A2.6 2 0 0 0 8 10.4" {...sw(0.42, 0.7)} />
          <path d="M0.6 5.5 A3.4 1.4 0 0 0 7.4 5.5" {...sd(0.1, 1.6)} />
        </>
      ))}
      {/* slim slates: staggered joints, a lit top edge and slight tonal variety */}
      {P('slate', 16, 20, (
        <>
          <rect x={8.5} y={0} width={7.5} height={9.5} {...w(0.05)} />
          <rect x={0.5} y={10} width={8} height={9.5} {...d(0.06)} />
          <path d="M0 9.6 H16 M0 19.6 H16" {...sd(0.42, 1.1)} />
          <path d="M0.5 0 V9.6 M8.5 10 V19.6" {...sd(0.3, 0.7)} />
          <path d="M1 10.6 H8 M9 0.6 H15.6" {...sw(0.22, 0.7)} />
        </>
      ))}
      {/* hand-split cedar shakes: uneven widths, grain lines and deep course shadows */}
      {P('shake', 32, 24, (
        <>
          <rect x={6} width={7} height={12} {...w(0.07)} />
          <rect x={21} width={5} height={12} {...d(0.07)} />
          <rect x={3} y={12} width={6} height={12} {...d(0.06)} />
          <rect x={17} y={12} width={7} height={12} {...w(0.08)} />
          <path d="M0 11.4 H32 M0 23.4 H32" {...sd(0.38, 1.7)} />
          <path d="M6 12.2 v-0.8 M13 12.6 v-1.2 M21 12.4 v-1" {...sd(0.38, 1.6)} />
          <path d="M0.4 0 V11 M6 0 V11 M13 0 V11 M21 0 V11 M26 0 V11 M3 12 V23 M9 12 V23 M17 12 V23 M24 12 V23 M30 12 V23" {...sd(0.3, 0.75)} />
          <path d="M2.5 2 v6 M9 1.5 v8 M16.5 3 v6 M23.5 2 v7 M29 1 v8 M5.5 14 v7 M12.5 13.5 v8 M20 15 v6 M27 14 v7" {...sw(0.18, 0.5)} />
          <path d="M4 4 v5 M18 2 v7 M11 15 v6 M26 16 v5" {...sd(0.12, 0.5)} />
        </>
      ))}
      {/* glazed ceramic: glossy tiles with a bright streak, alternating depth */}
      {P('glazed', 16, 16, (
        <>
          <rect x={0} y={0} width={8} height={8} {...w(0.08)} />
          <rect x={8} y={8} width={8} height={8} {...w(0.08)} />
          <rect x={0} y={5.4} width={16} height={2.4} {...d(0.1)} />
          <rect x={0} y={13.4} width={16} height={2.4} {...d(0.1)} />
          <path d="M0 7.7 H16 M0 15.7 H16 M0.3 0 V7.7 M8.3 0 V7.7 M4.3 8 V15.7 M12.3 8 V15.7" {...sd(0.36, 0.8)} />
          <path d="M1.8 2.2 l3 -0.9 M9.8 2.2 l3 -0.9 M5.8 10.2 l3 -0.9 M13.8 10.2 l2 -0.6" {...sw(0.75, 1.1)} />
          <circle cx={6.4} cy={4.4} r={0.5} {...w(0.6)} />
          <circle cx={10.4} cy={12.4} r={0.5} {...w(0.6)} />
        </>
      ))}
      {/* small plain clay tiles in tight courses */}
      {P('plain', 8, 12, (
        <>
          <rect x={4.2} y={0} width={3.8} height={6} {...d(0.05)} />
          <rect x={0.2} y={6} width={4} height={6} {...w(0.06)} />
          <path d="M0 5.7 H8 M0 11.7 H8" {...sd(0.42, 1)} />
          <path d="M0.2 0 V5.7 M4.2 6 V11.7" {...sd(0.3, 0.7)} />
          <path d="M0.8 6.5 H3.6 M4.8 0.5 H7.4" {...sw(0.28, 0.6)} />
        </>
      ))}
      {/* S-shaped pantiles: alternating crowns and troughs, wavy course ends */}
      {P('pantile', 32 / 3, 10, (
        <>
          <rect x={1} width={3.4} height={10} {...w(0.22)} />
          <rect x={6.4} width={4.267} height={10} {...d(0.15)} />
          <path d="M0 9.6 C2 6.6 4.2 6.6 5.4 8.6 S9 11 10.667 9.6" {...sd(0.38, 1)} />
          <path d="M1.2 8.4 C2.4 7.2 3.6 7.2 4.6 8" {...sw(0.4, 0.6)} />
        </>
      ))}
      {/* living moss: soft cushions, tiny ferns and wildflowers */}
      {P('moss', 32, 28, (
        <>
          <path d="M1 6 q2 -2.4 4 0 q2 -2 4 0.4 M15 19 q2 -2.4 4 -0.2 q2.4 -2 4.4 0.4 M22 6 q1.6 -2 3.4 0 M3 22 q1.8 -2 3.6 0" {...sw(0.32, 1.1)} />
          <path d="M1 7.4 q4 1.4 8 0.4 M15 20.4 q4.4 1.4 8.4 0.4 M22 7.2 q1.8 0.8 3.4 0 M3 23.2 q1.8 0.8 3.6 0" {...sd(0.18, 1)} />
          <circle cx={11} cy={3} r={1.2} {...w(0.12)} />
          <circle cx={27} cy={12} r={1.4} {...d(0.08)} />
          <circle cx={8} cy={15} r={1.1} {...d(0.08)} />
          <path d="M11 14 q2 -3 5 -3 M12.5 13 l-0.8 -1.6 M14 12.1 l-0.2 -1.8 M15.5 11.6 l0.6 -1.6" stroke="#3f6b35" strokeOpacity={0.45} strokeWidth={0.7} fill="none" strokeLinecap="round" />
          <path d="M26 26 q1.6 -2.6 4.4 -2.8 M27.4 25 l-0.6 -1.4 M28.8 24 l0.1 -1.6" stroke="#3f6b35" strokeOpacity={0.4} strokeWidth={0.7} fill="none" strokeLinecap="round" />
          <circle cx={4} cy={12} r={1} fill="#f7c1d3" />
          <circle cx={4} cy={12} r={0.4} fill="#f2bd4b" />
          <circle cx={20} cy={11} r={0.9} fill="#fff6e9" />
          <circle cx={13} cy={24} r={1} fill="#ffe08a" />
          <circle cx={29} cy={13} r={0.8} fill="#d8c9f1" />
          <circle cx={9} cy={2} r={0.7} fill="#fff6e9" />
          <path d="M1 27 q3 -1.4 6 0 M17 2 q2 -1 4 0" {...sw(0.25, 0.7)} />
        </>
      ))}
      {/* kawara: bold round ribs and a crisp edge on every course */}
      {P('kawara', 8, 12, (
        <>
          <rect x={4.8} width={3.2} height={12} {...d(0.28)} />
          <rect x={0} width={1} height={12} {...d(0.12)} />
          <rect x={1.5} width={1.8} height={12} {...w(0.3)} />
          <path d="M0 11.6 H8" {...sd(0.5, 1.2)} />
          <path d="M0.6 11 a3.4 1.6 0 0 0 6.8 0" {...sw(0.25, 0.6)} />
        </>
      ))}
      {/* Victorian bands: straight courses, two rows of fish-scales, then a darker band */}
      {P('victorian', 8, 24, (
        <>
          <path d="M0 5.6 H8" {...sd(0.38, 0.9)} />
          <path d="M0.3 0 V5.6" {...sd(0.28, 0.7)} />
          <path d="M0 6 V8.4 A4 3.2 0 0 0 8 8.4 V6" {...sd(0.36, 0.9)} />
          <path d="M-4 12 V14.4 A4 3.2 0 0 0 4 14.4 V12 M4 12 V14.4 A4 3.2 0 0 0 12 14.4 V12" {...sd(0.36, 0.9)} />
          <path d="M1.6 8.2 A2.6 2 0 0 0 4 10 M5.6 14.2 A2.6 2 0 0 0 8 16" {...sw(0.4, 0.6)} />
          <rect y={18} width={8} height={6} {...d(0.14)} />
          <path d="M0 23.6 H8 M4.3 18 V23.6" {...sd(0.36, 0.8)} />
          <path d="M0.5 18.6 H3.6" {...sw(0.25, 0.6)} />
        </>
      ))}
    </>
  );
}

/* ───────────────────────── geometry ───────────────────────── */

function profileAt(st: RoofStyle, t: number) {
  const P = st.profile;
  if (t <= 0) return P[0][1];
  for (let i = 0; i < P.length - 1; i++) {
    const [ta, ha] = P[i];
    const [tb, hb] = P[i + 1];
    if (t <= tb) return ha + ((hb - ha) * (t - ta)) / (tb - ta);
  }
  // past the eave: continue the last segment
  const [ta, ha] = P[P.length - 2];
  const [tb, hb] = P[P.length - 1];
  return hb + ((hb - ha) / (tb - ta)) * (t - tb);
}

export interface GableGeom {
  st: RoofStyle;
  rot: 0 | 1;
  a0: number;
  a1: number;
  mid: number;
  half: number;
  R: number;
  ze: number;
  /** Roof surface height at a position along the slope axis. */
  hAt: (a: number) => number;
  /** Screen point at (along, across, z). */
  P: (along: number, across: number, z: number) => Pt;
}

export function gableGeom(L: number, rot: 0 | 1, span: [number, number], runM: string): GableGeom {
  const st = roofStyle(runM);
  const [a0, a1] = span;
  const width = a1 - a0;
  const half = width / 2;
  const mid = (a0 + a1) / 2;
  const ze = floorTop(L) + WALL_H;
  const R = Math.min((18 + 16 * width) * st.pitch, 108);
  const hAt = (a: number) => {
    const t = Math.abs(a - mid) / half;
    let z = ze + R * profileAt(st, t);
    if (t > 1 && st.flick) z += st.flick * Math.min(1, ((t - 1) * half) / st.eave);
    return z;
  };
  const P = (along: number, across: number, z: number): Pt => (rot ? iso(along, across, z) : iso(across, along, z));
  return { st, rot, a0, a1, mid, half, R, ze, hAt, P };
}

const sp = (p: Pt) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];

/** Along-slope cut points inside [lo, hi]: tile edges, profile knots and the ridge. */
function cutsFor(g: GableGeom, lo: number, hi: number) {
  const set = new Set<number>([lo, hi]);
  if (g.mid > lo && g.mid < hi) set.add(g.mid);
  for (const [t] of g.st.profile) {
    if (t <= 0 || t >= 1) continue;
    for (const a of [g.mid - t * g.half, g.mid + t * g.half]) if (a > lo + 1e-6 && a < hi - 1e-6) set.add(a);
  }
  return [...set].sort((a, b) => a - b);
}

interface Strip {
  p: number;
  q: number;
  cFrom: number;
  cTo: number;
}

/* ───────────────────────── RoofView ───────────────────────── */

/**
 * One roof tile. Tiles side by side across the ridge direction merge into one
 * continuous gable: `span` is the [start, end) run (tiles) the tile belongs to,
 * and `runM` the style that sets the run's shape (so mixed tiles never gap).
 */
export function RoofView({
  L,
  x,
  y,
  piece,
  paint,
  ext,
  openEnd,
  startOpen = true,
  ghost,
  span,
  runM,
  eaveWall,
}: {
  L: number;
  x: number;
  y: number;
  piece: RoofPiece;
  paint: string;
  ext?: Partial<Exterior>;
  openEnd: boolean; // gable end visible (+across side)
  startOpen?: boolean; // no roof continues on the −across side
  ghost?: 'ok' | 'bad';
  span?: [number, number];
  runM?: string;
  /** A wall stands under this tile's front eave (draws its soft eave shadow). */
  eaveWall?: boolean;
}) {
  const exterior: Exterior = { paint, ...ext };
  const tint = ghost ? (ghost === 'ok' ? '#9fe0a0' : '#f28b8b') : undefined;
  const op = ghost ? 0.72 : 1;
  const ze = floorTop(L) + WALL_H;

  if (piece.m === 'roof-flat') {
    const base = tint ?? FLAT_ROOF;
    const o = 0.04;
    return (
      <g opacity={op}>
        <Box x={x - o} y={y - o} z={ze} w={1 + 2 * o} d={1 + 2 * o} h={6} c={base} top={shade(base, 0.25)} />
        {!ghost && (
          <Top x={x} y={y} z={ze + 6}>
            <rect x={2.5} y={2.5} width={27} height={27} rx={2} fill={shade(base, 0.32)} {...tol(base, 0.35)} />
            <path d="M2.5 16 H29.5 M16 2.5 V29.5" stroke={shade(base, -0.4)} strokeOpacity={0.25} strokeWidth={0.7} />
            <circle cx={26} cy={26} r={1.4} fill={shade(base, -0.3)} />
          </Top>
        )}
      </g>
    );
  }

  const rot = (piece.rot ?? 0) as 0 | 1;
  const g = gableGeom(L, rot, span ?? (rot ? [x, x + 1] : [y, y + 1]), runM ?? piece.m);
  const st = roofStyle(piece.m); // texture, ridge and trim come from this tile's own style
  const base = tint ?? roofColorFor(piece.m, exterior.roofColor);
  const { a0, a1, mid, hAt, P } = g;
  const s0 = rot ? x : y;
  const s1 = s0 + 1;
  const c0 = rot ? y : x;
  const c1 = c0 + 1;
  const cA = c0 - (startOpen ? g.st.verge : 0);
  const cB = c1 + (openEnd ? g.st.verge : 0);
  const eA = a0 - g.st.eave;
  const eB = a1 + g.st.eave;
  const lo = s0 === a0 ? eA : s0;
  const hi = s1 === a1 ? eB : s1;
  const trim = tint ?? st.trim;
  const thick = st.thick;

  /** One flat piece of slope between p and q (along) and cFrom..cTo (across), textured in roof space. */
  const strip = ({ p, q, cFrom, cTo }: Strip, key: string) => {
    const back = (p + q) / 2 < mid;
    const zp = hAt(p);
    const zq = hAt(q);
    const vp = Math.abs(p - mid) * VS;
    const vq = Math.abs(q - mid) * VS;
    const O0 = P(p, c0, zp);
    const U = sub(P(p, c0 + 1, zp), O0).map((v) => v / 32) as Pt;
    const V = sub(P(q, c0, zq), O0).map((v) => v / (vq - vp)) as Pt;
    const O: Pt = [O0[0] - vp * V[0], O0[1] - vp * V[1]];
    const tone = back ? shade(base, 0.1) : rot ? shade(base, -0.1) : base;
    const u0 = (cFrom - c0) * 32;
    const uw = (cTo - cFrom) * 32;
    const v0 = Math.min(vp, vq);
    const vh = Math.abs(vq - vp);
    return (
      <g key={key} transform={`matrix(${U[0].toFixed(4)},${U[1].toFixed(4)},${V[0].toFixed(4)},${V[1].toFixed(4)},${O[0].toFixed(2)},${O[1].toFixed(2)})`}>
        <rect x={u0} y={v0} width={uw} height={vh} fill={tone} stroke={tone} strokeWidth={0.7} />
        {!ghost && <rect x={u0} y={v0} width={uw} height={vh} fill={`url(#rt-${st.tex})`} />}
        {!ghost && <rect x={u0} y={v0} width={uw} height={vh} fill="url(#rt-sheen)" />}
      </g>
    );
  };

  /** Fascia board along an eave and bargeboard along a verge (the roof's visible thickness). */
  const edges = ({ p, q, cFrom, cTo }: Strip, key: string, verge: boolean) => {
    const out: ReactNode[] = [];
    const zp = hAt(p);
    const zq = hAt(q);
    const atEaveB = Math.abs(q - eB) < 1e-6;
    const atEaveA = Math.abs(p - eA) < 1e-6;
    if (atEaveB) {
      const poly = [P(q, cFrom, zq), P(q, cTo, zq), P(q, cTo, zq - thick), P(q, cFrom, zq - thick)];
      out.push(<polygon key={`${key}f`} points={pts(poly)} fill={shade(trim, -0.06)} {...tol(trim, 0.55)} />);
      out.push(<path key={`${key}fl`} d={`M${sp(P(q, cFrom, zq))} L${sp(P(q, cTo, zq))}`} stroke={shade(base, -0.45)} strokeOpacity={0.55} strokeWidth={1} />);
    }
    if (atEaveA) out.push(<path key={`${key}bl`} d={`M${sp(P(p, cFrom, zp))} L${sp(P(p, cTo, zp))}`} stroke={shade(base, -0.45)} strokeOpacity={0.4} strokeWidth={0.9} />);
    if (verge) {
      const poly = [P(p, cTo, zp), P(q, cTo, zq), P(q, cTo, zq - thick), P(p, cTo, zp - thick)];
      out.push(<polygon key={`${key}v`} points={pts(poly)} fill={shade(trim, -0.14)} {...tol(trim, 0.55)} />);
      out.push(<path key={`${key}vl`} d={`M${sp(P(p, cTo, zp))} L${sp(P(q, cTo, zq))}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={0.8} />);
    }
    return out;
  };

  // ── 1. soft shadow the eave throws on the wall below it
  const shadow: ReactNode[] = [];
  if (!ghost && eaveWall && s1 === a1) {
    const depth = 10 + g.st.eave * 40;
    shadow.push(
      rot ? (
        <FaceX key="es" x={a1} y={c1} z={ze}>
          <rect width={32} height={depth} fill="url(#rt-eave-shade)" />
        </FaceX>
      ) : (
        <FaceY key="es" x={c0} y={a1} z={ze}>
          <rect width={32} height={depth} fill="url(#rt-eave-shade)" />
        </FaceY>
      ),
    );
  }

  // ── 2. the slope itself
  const cuts = cutsFor(g, lo, hi);
  const planes: ReactNode[] = [];
  const planeEdges: ReactNode[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const s: Strip = { p: cuts[i], q: cuts[i + 1], cFrom: cA, cTo: cB };
    planes.push(strip(s, `p${i}`));
    if (!ghost) planeEdges.push(...edges(s, `e${i}`, openEnd));
  }

  // ── 3. ridge
  const ridge: ReactNode[] = [];
  if (!ghost && mid >= s0 && mid < s1) ridge.push(<RidgeArt key="r" g={g} st={st} base={base} cFrom={cA} cTo={cB} endCap={openEnd} />);

  // ── 4. gable end: facade-filled triangle following the profile, then the verge drawn over it
  const gable: ReactNode[] = [];
  if (openEnd && s1 === a1) {
    const knots = cutsFor(g, a0, a1);
    const tri = knots.map((a) => [a, a === a0 || a === a1 ? g.ze : hAt(a)] as [number, number]);
    const top = g.ze + g.R;
    // the gable wall lies on the plane across = c1; draw it in that face's own 2-D space
    const local = tri.map(([a, z]) => (rot ? [(a - a0) * 32, top - z] : [(a1 - a) * 32, top - z]) as Pt);
    const apexU = rot ? (mid - a0) * 32 : (a1 - mid) * 32;
    const face = (
      <>
        <FacadePolygon points={local} exterior={exterior} tint={tint} />
        {!ghost && (
          <>
            {/* shadow under the bargeboard */}
            <polyline points={pts(local)} fill="none" stroke={DK} strokeOpacity={0.14} strokeWidth={7} strokeLinejoin="round" />
            <polyline points={pts(local)} transform="translate(0 2)" fill="none" stroke={st.trim} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <GableVent kind={st.vent} u={apexU} v={g.R * 0.58} />
          </>
        )}
      </>
    );
    gable.push(
      rot ? (
        <FaceY key="g" x={a0} y={c1} z={top}>
          {face}
        </FaceY>
      ) : (
        <FaceX key="g" x={c1} y={a1} z={top}>
          {face}
        </FaceX>
      ),
    );
    if (!ghost) {
      // re-draw the whole run's verge (in front of the gable wall) with its bargeboard
      const runCuts = cutsFor(g, eA, eB);
      for (let i = 0; i < runCuts.length - 1; i++) {
        const s: Strip = { p: runCuts[i], q: runCuts[i + 1], cFrom: c1, cTo: cB };
        gable.push(strip(s, `gv${i}`));
        gable.push(...edges(s, `ge${i}`, true));
      }
      gable.push(<RidgeArt key="gr" g={g} st={st} base={base} cFrom={c1} cTo={cB} endCap />);
      if (exterior.decor?.includes('plus-decor-trim')) gable.push(<VergeLace key="gl" g={g} cEnd={cB} thick={thick} />);
    }
  }

  // ── 5. gingerbread lace under the front eave
  const lace: ReactNode[] = [];
  if (!ghost && exterior.decor?.includes('plus-decor-trim') && s1 === a1) {
    const zq = hAt(eB) - thick;
    const w = (cB - cA) * 32;
    const scal = Math.max(1, Math.round(w / 5));
    const step = w / scal;
    let d = 'M0 0';
    for (let i = 0; i < scal; i++) d += ` a${(step / 2).toFixed(2)} 3.2 0 0 0 ${step.toFixed(2)} 0`;
    const holes = Array.from({ length: scal }, (_, i) => `M${(i * step + step / 2).toFixed(2)} 1.3 h0.01`).join(' ');
    const body = (
      <>
        <path d={`${d} Z`} fill={TRIM_WHITE} {...tol('#e8d6c0', 0.8)} strokeWidth={0.6} />
        <path d={holes} stroke={shade(base, -0.3)} strokeOpacity={0.5} strokeWidth={1.4} strokeLinecap="round" />
      </>
    );
    lace.push(
      rot ? (
        <FaceX key="lc" x={eB} y={cB} z={zq}>
          {body}
        </FaceX>
      ) : (
        <FaceY key="lc" x={cA} y={eB} z={zq}>
          {body}
        </FaceY>
      ),
    );
  }

  return (
    <g opacity={op}>
      {shadow}
      {planes}
      {planeEdges}
      {lace}
      {ridge}
      {gable}
    </g>
  );
}

/* ───────────────────────── details ───────────────────────── */

function RidgeArt({ g, st, base, cFrom, cTo, endCap }: { g: GableGeom; st: RoofStyle; base: string; cFrom: number; cTo: number; endCap: boolean }) {
  const z = g.hAt(g.mid) + 1;
  const r0 = g.P(g.mid, cFrom, z);
  const r1 = g.P(g.mid, cTo, z);
  const d = `M${sp(r0)} L${sp(r1)}`;
  const at = (t: number, dz = 0): Pt => g.P(g.mid, cFrom + (cTo - cFrom) * t, z + dz);
  switch (st.ridge) {
    case 'metal':
      return (
        <g>
          <path d={d} stroke={shade(base, -0.4)} strokeOpacity={0.75} strokeWidth={3.6} strokeLinecap="round" />
          <path d={d} stroke={shade(base, 0.28)} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    case 'lead':
      return (
        <g>
          <path d={d} stroke="#2f3338" strokeOpacity={0.85} strokeWidth={4.4} strokeLinecap="round" />
          <path d={d} stroke="#7d848e" strokeWidth={2.6} strokeLinecap="round" />
          <path d={d} transform="translate(0 -0.8)" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.7} />
        </g>
      );
    case 'board':
      return (
        <g>
          <path d={d} stroke="#5f3f2a" strokeOpacity={0.85} strokeWidth={5} strokeLinecap="butt" />
          <path d={d} stroke={st.trim} strokeWidth={3.4} strokeLinecap="butt" />
          <path d={d} transform="translate(0 -1)" stroke="#fff" strokeOpacity={0.3} strokeWidth={0.8} />
        </g>
      );
    case 'tufts': {
      const n = Math.max(3, Math.round((cTo - cFrom) * 5));
      return (
        <g>
          <path d={d} stroke={shade(base, -0.3)} strokeWidth={5.4} strokeLinecap="round" />
          {Array.from({ length: n }, (_, i) => {
            const [px, py] = at((i + 0.5) / n, 1.5);
            const r = 2.6 + ((i * 7) % 3) * 0.6;
            return <circle key={i} cx={px} cy={py} r={r} fill={shade(base, i % 2 ? 0.12 : 0.02)} {...tol(base, 0.5)} strokeWidth={0.7} />;
          })}
          {Array.from({ length: Math.ceil(n / 2) }, (_, i) => {
            const [px, py] = at((i * 2 + 1) / n, 4.5);
            return <circle key={`f${i}`} cx={px} cy={py} r={1} fill={['#f7c1d3', '#fff6e9', '#ffe08a'][i % 3]} />;
          })}
        </g>
      );
    }
    case 'kawara': {
      const lift = (t: number) => at(t, 3);
      const d2 = `M${sp(lift(0))} L${sp(lift(1))}`;
      const end = lift(1);
      return (
        <g>
          <path d={d} stroke={shade(base, -0.5)} strokeWidth={8} strokeLinecap="butt" />
          <path d={d2} stroke={shade(base, -0.15)} strokeWidth={6} strokeLinecap="butt" />
          <path d={d2} transform="translate(0 -2)" stroke="#fff" strokeOpacity={0.3} strokeWidth={1} />
          {endCap && (
            <g transform={`translate(${end[0].toFixed(1)} ${end[1].toFixed(1)})`}>
              <path d="M-4 3 Q-4 -6 1 -9 Q5 -10 6 -6 Q3 -6 2 -3 Q5 -1 4 3 Z" fill={shade(base, -0.2)} {...tol(base, 0.8)} />
              <circle cx={0.6} cy={-1} r={1.4} fill={shade(base, 0.3)} />
            </g>
          )}
        </g>
      );
    }
    case 'cresting': {
      const n = Math.max(2, Math.round((cTo - cFrom) * 4));
      const end = at(1);
      return (
        <g>
          <path d={d} stroke="#3b3440" strokeOpacity={0.9} strokeWidth={4} strokeLinecap="round" />
          <path d={d} stroke={shade(base, 0.15)} strokeWidth={2.2} strokeLinecap="round" />
          <path
            d={Array.from({ length: n }, (_, i) => {
              const [px, py] = at((i + 0.5) / n);
              return `M${px.toFixed(1)} ${(py - 1).toFixed(1)} v-6 M${(px - 2).toFixed(1)} ${(py - 4).toFixed(1)} q2 -1.4 4 0 M${px.toFixed(1)} ${(py - 8.6).toFixed(1)} v0.1`;
            }).join(' ')}
            stroke="#3b3440"
            strokeWidth={1}
            strokeLinecap="round"
            fill="none"
          />
          {endCap && (
            <g transform={`translate(${end[0].toFixed(1)} ${end[1].toFixed(1)})`}>
              <path d="M0 0 V-12" stroke="#3b3440" strokeWidth={1.4} />
              <circle cy={-13} r={1.8} fill="#c9a46a" stroke="#3b3440" strokeWidth={0.8} />
              <path d="M-2.2 -6 h4.4" stroke="#3b3440" strokeWidth={1.2} strokeLinecap="round" />
            </g>
          )}
        </g>
      );
    }
    default: {
      // rounded ridge tiles with visible joints
      return (
        <g>
          <path d={d} stroke={shade(base, -0.42)} strokeOpacity={0.75} strokeWidth={5.4} strokeLinecap="round" />
          <path d={d} stroke={shade(base, 0.1)} strokeWidth={3.8} strokeLinecap="round" />
          <path d={d} stroke={shade(base, -0.4)} strokeOpacity={0.45} strokeWidth={3.8} strokeDasharray="0.9 7" />
          <path d={d} transform="translate(0 -1.1)" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.9} strokeLinecap="round" />
        </g>
      );
    }
  }
}

function GableVent({ kind, u, v }: { kind: Vent; u: number; v: number }) {
  if (kind === 'none') return null;
  if (kind === 'lattice')
    return (
      <g>
        <rect x={u - 7} y={v - 4} width={14} height={8} rx={1} fill="#4a3a30" />
        <path d={`M${u - 5} ${v - 4} V${v + 4} M${u - 1.7} ${v - 4} V${v + 4} M${u + 1.7} ${v - 4} V${v + 4} M${u + 5} ${v - 4} V${v + 4}`} stroke="#c9b28f" strokeWidth={1} />
      </g>
    );
  if (kind === 'lancet')
    return (
      <g>
        <path d={`M${u - 4} ${v + 6} V${v - 1} Q${u - 4} ${v - 7} ${u} ${v - 9} Q${u + 4} ${v - 7} ${u + 4} ${v - 1} V${v + 6} Z`} fill="#ffe9b3" stroke={TRIM_WHITE} strokeWidth={2} />
        <path d={`M${u} ${v - 8} V${v + 6} M${u - 4} ${v + 1} H${u + 4}`} stroke={TRIM_WHITE} strokeWidth={1} />
      </g>
    );
  return (
    <g>
      <circle cx={u} cy={v} r={5} fill="#ffe9b3" stroke={TRIM_WHITE} strokeWidth={2} />
      <circle cx={u} cy={v} r={6.2} fill="none" stroke={DK} strokeOpacity={0.18} strokeWidth={0.8} />
      <path d={`M${u} ${v - 5} v10 M${u - 5} ${v} h10`} stroke={TRIM_WHITE} strokeWidth={1} />
    </g>
  );
}

/** Lace drops hanging under the bargeboards (gingerbread trim). */
function VergeLace({ g, cEnd, thick }: { g: GableGeom; cEnd: number; thick: number }) {
  const n = 6;
  const out: ReactNode[] = [];
  for (const side of [-1, 1]) {
    for (let i = 1; i < n; i++) {
      const a = g.mid + side * (i / n) * (g.half + g.st.eave * 0.6);
      const [px, py] = g.P(a, cEnd, g.hAt(a) - thick);
      out.push(<path key={`${side}${i}`} d={`M${px.toFixed(1)} ${py.toFixed(1)} v3.4 a1.6 1.6 0 1 0 0.1 0`} stroke={TRIM_WHITE} strokeWidth={1.2} fill={TRIM_WHITE} />);
    }
  }
  return <g>{out}</g>;
}

/* ───────────────────────── roof-mounted decorations ───────────────────────── */

/** A brick chimney on the front slope near the ridge, with a curl of smoke. */
export function Chimney({ g, c }: { g: GableGeom; c: number }) {
  const along = g.mid + Math.min(0.32, g.half * 0.55);
  const base = g.hAt(along) - 8;
  const top = g.hAt(g.mid) + 20;
  const w = 0.3;
  const x = g.rot ? along - w / 2 : c - w / 2;
  const y = g.rot ? c - w / 2 : along - w / 2;
  const brick = '#b9654e';
  const [sx, sy] = iso(x + w / 2, y + w / 2, top + 6);
  return (
    <g>
      <Box x={x} y={y} z={base} w={w} d={w} h={top - base} c={brick} top="#5a3a30" />
      <FaceY x={x} y={y + w} z={top}>
        <path d={Array.from({ length: Math.floor((top - base) / 5) }, (_, i) => `M0 ${i * 5 + 4} H${w * 32}`).join(' ')} stroke="#fff" strokeOpacity={0.22} strokeWidth={0.7} />
        <path d={Array.from({ length: Math.floor((top - base) / 5) }, (_, i) => `M${i % 2 ? 3 : 6} ${i * 5 - 1} v5`).join(' ')} stroke="#fff" strokeOpacity={0.18} strokeWidth={0.6} />
      </FaceY>
      <Box x={x - 0.03} y={y - 0.03} z={top - 2} w={w + 0.06} d={w + 0.06} h={4} c="#d9c4a3" />
      <g className="sl-smoke" opacity={0.75}>
        <circle cx={sx + 2} cy={sy - 6} r={3.6} fill="#fff" />
        <circle cx={sx + 6} cy={sy - 13} r={4.6} fill="#fff" opacity={0.8} />
        <circle cx={sx + 2} cy={sy - 21} r={5.4} fill="#fff" opacity={0.55} />
      </g>
    </g>
  );
}

/** A rooster weathervane standing on the ridge. */
export function Weathervane({ g, c }: { g: GableGeom; c: number }) {
  const z = g.hAt(g.mid) + 2;
  const [x, y] = g.P(g.mid, c, z);
  const ink = '#3b3440';
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <path d="M0 0 V-30" stroke={ink} strokeWidth={1.4} />
      <path d="M-7 -12 H7 M0 -19 V-5" stroke={ink} strokeWidth={0.9} />
      <text x={-9.6} y={-10.5} fontSize={4} fontWeight={800} fill={ink}>
        W
      </text>
      <text x={7.6} y={-10.5} fontSize={4} fontWeight={800} fill={ink}>
        E
      </text>
      <g className="sl-vane">
        <path d="M-9 -27 H9 l-3 -2 M9 -27 l-3 2 M-9 -27 l-2 -2 M-9 -27 l-2 2" stroke={ink} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <path d="M-3 -30 q1 -6 5 -5 l2 -3 1 3 q3 1 2 4 q-1 3 -5 3 l-5 0 q-3 -1 -5 -4 q3 1 5 2 Z" fill="#c9a46a" stroke={ink} strokeWidth={0.9} strokeLinejoin="round" />
      </g>
      <circle cy={-30} r={1.3} fill="#c9a46a" stroke={ink} strokeWidth={0.6} />
    </g>
  );
}
