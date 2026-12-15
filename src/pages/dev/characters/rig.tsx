/**
 * Character concept rig (design exploration, DEV only).
 *
 * One layered 2D rig drawn three ways. Every figure is 100 units tall with its
 * feet on y = 0 (centred on x = 0), so scenes can place it like the current
 * avatar. Layers are drawn back to front: back hair → backpack → legs →
 * shoes → top → hood → arms/hands → neck/head → face → front hair →
 * accessories. Shapes are point lists smoothed with Catmull-Rom curves, so the
 * silhouettes stay organic rather than primitive circles and rectangles.
 */
import type { ReactNode } from 'react';

/* ───────────── styles (the three directions) ───────────── */

export interface ConceptStyle {
  id: 'A' | 'B' | 'C';
  name: string;
  /** body height in heads */
  heads: number;
  /** head width as a fraction of head height */
  headW: number;
  /** outline colour, or null for lineless */
  line: string | null;
  lw: number;
  /** cel-shade strength (0..1) */
  shade: number;
  eyes: 'brow' | 'soft' | 'lid';
  /** hand-made edge: displaces outlines with a little noise */
  rough: boolean;
  /** paper grain on fills */
  grain: boolean;
  /** cheeks: none, or a faint warm wash */
  cheek: number;
  /** colour treatment applied to every fill */
  tint: (c: string) => string;
}

/* ───────────── colour helpers ───────────── */
const hex = (c: string) => {
  const h = c.length === 4 ? '#' + [...c.slice(1)].map((d) => d + d).join('') : c;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const toHex = (a: number[]) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
};
const desat = (c: string, t: number) => {
  const [r, g, b] = hex(c);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return toHex([r + (l - r) * t, g + (l - g) * t, b + (l - b) * t]);
};

export const STYLES: Record<'A' | 'B' | 'C', ConceptStyle> = {
  A: { id: 'A', name: 'Slice of life', heads: 3.8, headW: 0.84, line: '#3b2f29', lw: 1.35, shade: 0.16, eyes: 'brow', rough: false, grain: false, cheek: 0, tint: (c) => c },
  B: { id: 'B', name: 'Stationery soft', heads: 3.5, headW: 0.92, line: null, lw: 0, shade: 0.1, eyes: 'soft', rough: false, grain: false, cheek: 0.18, tint: (c) => mix(c, '#fbf7f0', 0.12) },
  C: { id: 'C', name: 'Gouache storybook', heads: 4.1, headW: 0.8, line: '#4d3d34', lw: 1.05, shade: 0.13, eyes: 'lid', rough: true, grain: true, cheek: 0.08, tint: (c) => desat(mix(c, '#efe6d6', 0.06), 0.12) },
};

/* ───────────── character spec ───────────── */

export type HairCut = 'messy' | 'curtain' | 'wavy' | 'bun' | 'hijab' | 'short';
export type Top = 'hoodie' | 'sweater' | 'cardigan' | 'denim' | 'varsity';
export type Bottom = 'wide' | 'cargo' | 'skirt' | 'dress';
export type Shoe = 'sneaker' | 'loafer';
export interface CharSpec {
  name: string;
  skin: string;
  hair: HairCut;
  hairColor: string;
  top: Top;
  topColor: string;
  /** shirt/tee under open layers, or varsity sleeves */
  innerColor: string;
  bottom: Bottom;
  bottomColor: string;
  shoe: Shoe;
  shoeColor: string;
  headphones?: string;
  glasses?: boolean;
  tote?: string;
  backpack?: string;
  beanie?: string;
  scarf?: string;
  /** how the arms rest in the standing front pose */
  arms?: 'relaxed' | 'pocket' | 'book' | 'straps';
  /** head tilt in degrees (breaks the symmetry) */
  tilt?: number;
}

export const CAST: CharSpec[] = [
  { name: 'Kai', skin: '#e3b48f', hair: 'messy', hairColor: '#2c2522', top: 'hoodie', topColor: '#9fb39a', innerColor: '#f2ede4', bottom: 'cargo', bottomColor: '#6e6a5a', shoe: 'sneaker', shoeColor: '#f3efe7', headphones: '#3a3f3c', arms: 'pocket', tilt: -4 },
  { name: 'Theo', skin: '#8a5a3e', hair: 'curtain', hairColor: '#2a201c', top: 'cardigan', topColor: '#d8cab0', innerColor: '#f4efe6', bottom: 'wide', bottomColor: '#4b504c', shoe: 'loafer', shoeColor: '#4a3328', glasses: true, arms: 'book', tilt: 3 },
  { name: 'Mina', skin: '#f2d5c0', hair: 'wavy', hairColor: '#4a3329', top: 'sweater', topColor: '#aec7d4', innerColor: '#f4efe6', bottom: 'skirt', bottomColor: '#c9b896', shoe: 'loafer', shoeColor: '#5a3d2e', tote: '#e7dac2', tilt: -5 },
  { name: 'Aisha', skin: '#c08a63', hair: 'hijab', hairColor: '#c7a59b', top: 'denim', topColor: '#7f97ad', innerColor: '#ebe3d3', bottom: 'dress', bottomColor: '#ebe3d3', shoe: 'sneaker', shoeColor: '#f3efe7', backpack: '#a87b57', arms: 'straps', tilt: 4 },
];

/* ───────────── geometry helpers ───────────── */

type P = [number, number] | [number, number, 1];
/** Smooth closed (or open) path through points; a third element 1 marks a sharp corner. */
export function sm(pts: P[], closed = true, k = 0.2): string {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const r = (v: number) => +v.toFixed(2);
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const s1 = p1[2] ? 0 : k;
    const s2 = p2[2] ? 0 : k;
    const c1 = [p1[0] + (p2[0] - p0[0]) * s1, p1[1] + (p2[1] - p0[1]) * s1];
    const c2 = [p2[0] - (p3[0] - p1[0]) * s2, p2[1] - (p3[1] - p1[1]) * s2];
    d += `C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(p2[0])} ${r(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
const mirror = (pts: P[]): P[] => pts.map((p) => (p[2] ? [-p[0], p[1], 1] : [-p[0], p[1]]) as P).reverse();
/** Symmetric outline from its left half (top → bottom). */
const sym = (left: P[]): P[] => [...left, ...mirror(left)];

/* ───────────── body measurements ───────────── */

function body(S: ConceptStyle) {
  const H = 100 / S.heads;
  const B = 100 - H;
  const y0 = -100;
  const chin = y0 + H;
  const shY = chin + 0.05 * B + 0.04 * H;
  return {
    H,
    B,
    w: (S.headW * H) / 2,
    y0,
    chin,
    shY,
    waistY: chin + 0.3 * B,
    hipY: chin + 0.43 * B,
    kneeY: chin + 0.7 * B,
    ankle: -3.6,
    SW: 0.6 * H * Math.pow(3.8 / S.heads, -0.15),
    HW: 0.43 * H,
  };
}
type Body = ReturnType<typeof body>;

/* ───────────── drawing context ───────────── */

function ctx(S: ConceptStyle) {
  const line = S.line ?? 'none';
  const ink = S.line ?? '#3b2f29';
  const filt = S.grain ? 'url(#cc-grain)' : undefined;
  /** a filled, outlined shape */
  const F = (d: string, fill: string, extra?: { sw?: number; key?: string; o?: number }) => (
    <path key={extra?.key} d={d} fill={S.tint(fill)} stroke={line} strokeWidth={extra?.sw ?? S.lw} strokeLinejoin="round" strokeLinecap="round" filter={filt} opacity={extra?.o} />
  );
  /** a shading shape (no outline) */
  const Sh = (d: string, strength = 1, key?: string) => <path key={key} d={d} fill="#2a1f1a" opacity={S.shade * strength} />;
  /** detail line (seams, folds) */
  const L = (d: string, o = 0.55, key?: string, sw?: number) => <path key={key} d={d} fill="none" stroke={ink} strokeWidth={sw ?? Math.max(0.7, S.lw * 0.7)} strokeLinecap="round" strokeLinejoin="round" opacity={S.line ? o : o * 0.5} />;
  return { F, Sh, L, ink };
}
type Ctx = ReturnType<typeof ctx>;

/* ═════════════════════════ FRONT, STANDING / SEATED ═════════════════════════ */

function hairBackFront(b: Body, c: CharSpec, x: Ctx) {
  const { H, w, y0 } = b;
  const hc = c.hairColor;
  switch (c.hair) {
    case 'wavy':
      return x.F(
        sm([
          [-w - 0.06 * H, y0 + 0.4 * H],
          [-w + 0.02 * H, y0 + 0.02 * H],
          [w - 0.02 * H, y0 + 0.02 * H],
          [w + 0.06 * H, y0 + 0.4 * H],
          [w + 0.16 * H, y0 + 0.95 * H],
          [w + 0.08 * H, y0 + 1.35 * H],
          [w + 0.2 * H, y0 + 1.75 * H],
          [w - 0.08 * H, y0 + 1.95 * H, 1],
          [-w + 0.08 * H, y0 + 1.95 * H, 1],
          [-w - 0.2 * H, y0 + 1.75 * H],
          [-w - 0.08 * H, y0 + 1.35 * H],
          [-w - 0.16 * H, y0 + 0.95 * H],
        ]),
        hc,
      );
    case 'bun':
      return (
        <>
          {x.F(sm([[-0.2 * H, y0 + 0.02 * H], [-0.22 * H, y0 - 0.22 * H], [0, y0 - 0.3 * H], [0.22 * H, y0 - 0.22 * H], [0.2 * H, y0 + 0.02 * H]]), hc)}
          {x.F(sm([[-w - 0.04 * H, y0 + 0.62 * H], [-w, y0 + 0.08 * H], [w, y0 + 0.08 * H], [w + 0.04 * H, y0 + 0.62 * H]]), hc)}
        </>
      );
    case 'hijab':
      return x.F(
        sm([
          [-w - 0.12 * H, y0 + 0.5 * H],
          [-w - 0.04 * H, y0 + 0.0 * H],
          [0, y0 - 0.1 * H],
          [w + 0.04 * H, y0 + 0.0 * H],
          [w + 0.12 * H, y0 + 0.5 * H],
          [w + 0.18 * H, y0 + 1.05 * H],
          [b.SW + 0.02 * H, b.shY + 0.5 * H],
          [0, b.shY + 0.72 * H],
          [-b.SW - 0.02 * H, b.shY + 0.5 * H],
          [-w - 0.18 * H, y0 + 1.05 * H],
        ]),
        hc,
      );
    case 'curtain':
    case 'short':
    case 'messy':
    default:
      return x.F(sm([[-w - 0.05 * H, y0 + 0.66 * H], [-w - 0.02 * H, y0 + 0.08 * H], [0, y0 - 0.06 * H], [w + 0.02 * H, y0 + 0.08 * H], [w + 0.05 * H, y0 + 0.66 * H], [w - 0.1 * H, y0 + 0.82 * H], [-w + 0.1 * H, y0 + 0.82 * H]]), hc);
  }
}

function hairFrontFront(b: Body, c: CharSpec, x: Ctx, S: ConceptStyle) {
  const { H, w, y0 } = b;
  const hc = c.hairColor;
  const strand = (d: string, k: string) => x.L(d, 0.45, k);
  switch (c.hair) {
    case 'messy': {
      const d = sm([
        [-w - 0.05 * H, y0 + 0.56 * H, 1],
        [-w - 0.06 * H, y0 + 0.14 * H],
        [-0.35 * w, y0 - 0.08 * H],
        [0.4 * w, y0 - 0.07 * H],
        [w + 0.07 * H, y0 + 0.14 * H],
        [w + 0.05 * H, y0 + 0.54 * H, 1],
        [w - 0.06 * H, y0 + 0.36 * H, 1],
        [0.62 * w, y0 + 0.43 * H, 1],
        [0.38 * w, y0 + 0.3 * H, 1],
        [0.08 * w, y0 + 0.42 * H, 1],
        [-0.2 * w, y0 + 0.31 * H, 1],
        [-0.48 * w, y0 + 0.44 * H, 1],
        [-0.72 * w, y0 + 0.33 * H, 1],
        [-w + 0.02 * H, y0 + 0.44 * H, 1],
      ]);
      return (
        <>
          {x.F(d, hc)}
          {strand(sm([[-0.3 * w, y0 + 0.02 * H], [-0.36 * w, y0 + 0.2 * H], [-0.48 * w, y0 + 0.4 * H]], false), 'a')}
          {strand(sm([[0.3 * w, y0 + 0.02 * H], [0.36 * w, y0 + 0.16 * H], [0.38 * w, y0 + 0.28 * H]], false), 'b')}
          {S.shade > 0 && <path d={sm([[-0.6 * w, y0 + 0.08 * H], [0, y0 + 0.0 * H], [0.5 * w, y0 + 0.06 * H], [0.2 * w, y0 + 0.12 * H], [-0.3 * w, y0 + 0.14 * H]])} fill="#fff" opacity={0.08} />}
        </>
      );
    }
    case 'curtain': {
      const d = sm([
        [-w - 0.05 * H, y0 + 0.62 * H, 1],
        [-w - 0.05 * H, y0 + 0.14 * H],
        [-0.3 * w, y0 - 0.07 * H],
        [0.3 * w, y0 - 0.07 * H],
        [w + 0.05 * H, y0 + 0.14 * H],
        [w + 0.05 * H, y0 + 0.62 * H, 1],
        [w - 0.08 * H, y0 + 0.44 * H],
        [0.4 * w, y0 + 0.3 * H],
        [0.06 * w, y0 + 0.2 * H, 1],
        [-0.06 * w, y0 + 0.2 * H, 1],
        [-0.4 * w, y0 + 0.3 * H],
        [-w + 0.08 * H, y0 + 0.44 * H],
      ]);
      return (
        <>
          {x.F(d, hc)}
          {strand(sm([[0, y0 - 0.04 * H], [0.02 * w, y0 + 0.1 * H], [0, y0 + 0.2 * H]], false), 'p')}
          {strand(sm([[0.25 * w, y0 + 0.08 * H], [0.6 * w, y0 + 0.24 * H], [0.82 * w, y0 + 0.44 * H]], false), 'r')}
          {strand(sm([[-0.25 * w, y0 + 0.08 * H], [-0.6 * w, y0 + 0.24 * H], [-0.82 * w, y0 + 0.44 * H]], false), 'l')}
        </>
      );
    }
    case 'wavy': {
      const d = sm([
        [-w - 0.06 * H, y0 + 0.9 * H, 1],
        [-w - 0.06 * H, y0 + 0.14 * H],
        [-0.3 * w, y0 - 0.07 * H],
        [0.4 * w, y0 - 0.06 * H],
        [w + 0.06 * H, y0 + 0.16 * H],
        [w + 0.08 * H, y0 + 0.9 * H, 1],
        [w - 0.04 * H, y0 + 0.62 * H],
        [w - 0.08 * H, y0 + 0.36 * H],
        [0.2 * w, y0 + 0.2 * H],
        [-0.3 * w, y0 + 0.34 * H],
        [-w + 0.06 * H, y0 + 0.44 * H],
        [-w + 0.02 * H, y0 + 0.66 * H],
      ]);
      return (
        <>
          {x.F(d, hc)}
          {strand(sm([[0.5 * w, y0 + 0.0 * H], [0.1 * w, y0 + 0.14 * H], [-0.4 * w, y0 + 0.3 * H]], false), 's')}
          {strand(sm([[w + 0.02 * H, y0 + 0.5 * H], [w - 0.03 * H, y0 + 0.66 * H], [w + 0.03 * H, y0 + 0.84 * H]], false), 't')}
        </>
      );
    }
    case 'bun':
      return x.F(sm([[-w - 0.03 * H, y0 + 0.5 * H, 1], [-w - 0.02 * H, y0 + 0.12 * H], [0, y0 - 0.04 * H], [w + 0.02 * H, y0 + 0.12 * H], [w + 0.03 * H, y0 + 0.5 * H, 1], [w - 0.1 * H, y0 + 0.26 * H], [0.1 * w, y0 + 0.16 * H], [-0.5 * w, y0 + 0.3 * H], [-w + 0.06 * H, y0 + 0.36 * H]]), hc);
    case 'hijab': {
      // face-framing fabric: an outer head shape with the face cut out
      const outer = sm([[-w - 0.1 * H, y0 + 0.5 * H], [-w - 0.04 * H, y0 + 0.02 * H], [0, y0 - 0.09 * H], [w + 0.04 * H, y0 + 0.02 * H], [w + 0.1 * H, y0 + 0.5 * H], [w + 0.06 * H, y0 + 1.0 * H], [0, y0 + 1.16 * H], [-w - 0.06 * H, y0 + 1.0 * H]]);
      const face = sm([[-w + 0.06 * H, y0 + 0.55 * H], [-w + 0.1 * H, y0 + 0.22 * H], [0, y0 + 0.12 * H], [w - 0.1 * H, y0 + 0.22 * H], [w - 0.06 * H, y0 + 0.55 * H], [0.5 * w, y0 + 0.94 * H], [0, y0 + 1.0 * H], [-0.5 * w, y0 + 0.94 * H]]);
      return (
        <>
          <path d={outer + face} fillRule="evenodd" fill={S.tint(hc)} stroke={S.line ?? 'none'} strokeWidth={S.lw} strokeLinejoin="round" filter={S.grain ? 'url(#cc-grain)' : undefined} />
          {x.L(sm([[w - 0.02 * H, y0 + 0.2 * H], [w + 0.04 * H, y0 + 0.6 * H], [0.55 * w, y0 + 1.1 * H]], false), 0.4, 'f1')}
          {x.Sh(sm([[-w + 0.06 * H, y0 + 0.55 * H], [-w + 0.1 * H, y0 + 0.22 * H], [0, y0 + 0.12 * H], [w - 0.1 * H, y0 + 0.22 * H], [w - 0.06 * H, y0 + 0.3 * H], [0, y0 + 0.2 * H], [-w + 0.12 * H, y0 + 0.32 * H]]), 0.8, 'hs')}
        </>
      );
    }
    default:
      return x.F(sm([[-w - 0.04 * H, y0 + 0.5 * H, 1], [-w - 0.03 * H, y0 + 0.1 * H], [0, y0 - 0.05 * H], [w + 0.03 * H, y0 + 0.1 * H], [w + 0.04 * H, y0 + 0.5 * H, 1], [0.6 * w, y0 + 0.26 * H], [-0.6 * w, y0 + 0.28 * H]]), hc);
  }
}

function faceFront(b: Body, S: ConceptStyle, c: CharSpec, _x: Ctx) {
  const { H, w, y0 } = b;
  const ey = y0 + 0.6 * H;
  const ex = 0.43 * w;
  const ink = '#2b211d';
  const eyes =
    S.eyes === 'brow' ? (
      <>
        <ellipse cx={-ex} cy={ey} rx={0.034 * H} ry={0.056 * H} fill={ink} />
        <ellipse cx={ex} cy={ey} rx={0.034 * H} ry={0.056 * H} fill={ink} />
        <circle cx={-ex + 0.012 * H} cy={ey - 0.02 * H} r={0.011 * H} fill="#fff" opacity={0.8} />
        <circle cx={ex + 0.012 * H} cy={ey - 0.02 * H} r={0.011 * H} fill="#fff" opacity={0.8} />
      </>
    ) : S.eyes === 'soft' ? (
      <>
        <ellipse cx={-ex} cy={ey} rx={0.036 * H} ry={0.042 * H} fill={ink} />
        <ellipse cx={ex} cy={ey} rx={0.036 * H} ry={0.042 * H} fill={ink} />
      </>
    ) : (
      <>
        <circle cx={-ex} cy={ey + 0.01 * H} r={0.03 * H} fill={ink} />
        <circle cx={ex} cy={ey + 0.01 * H} r={0.03 * H} fill={ink} />
        <path d={`M${-ex - 0.06 * H} ${ey - 0.02 * H} q${0.06 * H} ${-0.04 * H} ${0.12 * H} 0 M${ex - 0.06 * H} ${ey - 0.02 * H} q${0.06 * H} ${-0.04 * H} ${0.12 * H} 0`} stroke={ink} strokeWidth={0.8} fill="none" strokeLinecap="round" />
      </>
    );
  const browY = ey - 0.13 * H;
  const covered = c.hair === 'messy' || c.hair === 'curtain' ? 0.85 : 1;
  return (
    <g>
      <g className="cc-blink" style={{ transformOrigin: `0px ${ey}px` }}>
        {eyes}
      </g>
      {S.eyes !== 'soft' && (
        <path d={`M${-ex - 0.06 * H} ${browY + 0.01 * H} q${0.06 * H} ${-0.03 * H} ${0.12 * H} ${-0.005 * H} M${ex - 0.06 * H} ${browY - 0.005 * H} q${0.06 * H} ${-0.025 * H} ${0.12 * H} ${0.01 * H}`} stroke={mix(c.hairColor, '#000', 0.2)} strokeWidth={0.9} fill="none" strokeLinecap="round" opacity={0.85 * covered} />
      )}
      {S.cheek > 0 && (
        <>
          <ellipse cx={-ex - 0.03 * H} cy={ey + 0.11 * H} rx={0.07 * H} ry={0.035 * H} fill="#d98a78" opacity={S.cheek} />
          <ellipse cx={ex + 0.03 * H} cy={ey + 0.11 * H} rx={0.07 * H} ry={0.035 * H} fill="#d98a78" opacity={S.cheek} />
        </>
      )}
      {S.eyes !== 'soft' && <path d={`M${-0.005 * H} ${ey + 0.08 * H} q${0.018 * H} ${0.03 * H} ${-0.012 * H} ${0.045 * H}`} stroke={mix(c.skin, '#3b2f29', 0.45)} strokeWidth={0.75} fill="none" strokeLinecap="round" />}
      <path d={`M${-0.05 * H} ${ey + 0.19 * H} q${0.05 * H} ${0.035 * H} ${0.1 * H} 0`} stroke={ink} strokeWidth={0.85} fill="none" strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

function headFront(b: Body, S: ConceptStyle, c: CharSpec, x: Ctx) {
  const { H, w, y0, chin } = b;
  const head = sm([[-w, y0 + 0.48 * H], [-w * 0.92, y0 + 0.12 * H], [0, y0 + 0.0 * H], [w * 0.92, y0 + 0.12 * H], [w, y0 + 0.48 * H], [w * 0.86, y0 + 0.76 * H], [w * 0.4, chin - 0.02 * H], [0, chin], [-w * 0.4, chin - 0.02 * H], [-w * 0.86, y0 + 0.76 * H]]);
  const ear = (s: number) => x.F(sm([[s * w * 0.96, y0 + 0.5 * H], [s * (w + 0.07 * H), y0 + 0.5 * H], [s * (w + 0.07 * H), y0 + 0.66 * H], [s * w * 0.94, y0 + 0.68 * H]]), c.skin, { key: `ear${s}` });
  return (
    <g>
      {c.hair !== 'hijab' && ear(-1)}
      {c.hair !== 'hijab' && ear(1)}
      {x.F(head, c.skin)}
      {/* soft shadow from the fringe */}
      {x.Sh(sm([[-w * 0.9, y0 + 0.36 * H], [0, y0 + 0.3 * H], [w * 0.9, y0 + 0.36 * H], [w * 0.9, y0 + 0.46 * H], [0, y0 + 0.4 * H], [-w * 0.9, y0 + 0.46 * H]]), 0.55)}
      {faceFront(b, S, c, x)}
    </g>
  );
}

function neck(b: Body, c: CharSpec, x: Ctx, dy = 0) {
  const { H, chin, shY } = b;
  return (
    <g>
      {x.F(sm([[-0.1 * H, chin - 0.12 * H + dy, 1], [0.1 * H, chin - 0.12 * H + dy, 1], [0.11 * H, shY + 0.08 * H + dy, 1], [-0.11 * H, shY + 0.08 * H + dy, 1]]), c.skin)}
      {x.Sh(sm([[-0.1 * H, chin - 0.04 * H + dy], [0.1 * H, chin - 0.04 * H + dy], [0.1 * H, chin + 0.06 * H + dy], [0, chin + 0.1 * H + dy], [-0.1 * H, chin + 0.06 * H + dy]]), 1.1)}
    </g>
  );
}

function torsoFront(b: Body, c: CharSpec, x: Ctx) {
  const { H, shY, hipY, SW, HW } = b;
  const hemY = hipY + (c.top === 'denim' ? -0.06 * H : 0.1 * H);
  const outline = sym([
    [-0.15 * H, shY - 0.03 * H, 1],
    [-SW + 0.08 * H, shY + 0.02 * H],
    [-SW, shY + 0.16 * H],
    [-SW + 0.02 * H, shY + 0.5 * H],
    [-HW - 0.07 * H, hemY - 0.12 * H],
    [-HW - 0.08 * H, hemY, 1],
  ]);
  const body = sm(outline);
  const parts: ReactNode[] = [x.F(body, c.topColor, { key: 'torso' })];
  // cel shade: the far side of the torso
  parts.push(x.Sh(sm([[0.18 * H, shY + 0.1 * H], [SW - 0.04 * H, shY + 0.14 * H], [SW - 0.02 * H, shY + 0.5 * H], [HW + 0.06 * H, hemY - 0.02 * H, 1], [0.3 * H, hemY - 0.02 * H, 1], [0.34 * H, shY + 0.5 * H]]), 1, 'ts'));
  const hem = hemY - 0.11 * H;
  if (c.top === 'hoodie') {
    parts.push(x.L(sm([[-HW - 0.07 * H, hem], [0, hem + 0.02 * H], [HW + 0.07 * H, hem]], false), 0.5, 'hem'));
    parts.push(x.F(sm([[-0.26 * H, hem - 0.04 * H, 1], [-0.2 * H, hem - 0.34 * H], [0.2 * H, hem - 0.34 * H], [0.26 * H, hem - 0.04 * H, 1]]), c.topColor, { key: 'pocket', sw: Math.max(0.6, (x.ink ? 1 : 0) * 0.8) }));
    parts.push(x.L(`M${-0.05 * H} ${shY + 0.08 * H} l${-0.01 * H} ${0.3 * H} M${0.05 * H} ${shY + 0.08 * H} l${0.01 * H} ${0.28 * H}`, 0.6, 'str'));
    parts.push(<circle key="t1" cx={-0.06 * H} cy={shY + 0.4 * H} r={0.02 * H} fill={c.innerColor} />, <circle key="t2" cx={0.06 * H} cy={shY + 0.38 * H} r={0.02 * H} fill={c.innerColor} />);
  }
  if (c.top === 'sweater') {
    parts.push(x.L(sm([[-HW - 0.07 * H, hem], [0, hem + 0.02 * H], [HW + 0.07 * H, hem]], false), 0.5, 'hem'));
    for (let i = -5; i <= 5; i++) parts.push(x.L(`M${i * 0.07 * H} ${hem + 0.03 * H} l0 ${0.07 * H}`, 0.3, `rib${i}`, 0.6));
    // cable knit down the front
    parts.push(x.L(sm([[-0.08 * H, shY + 0.14 * H], [-0.04 * H, shY + 0.3 * H], [-0.08 * H, shY + 0.46 * H], [-0.04 * H, shY + 0.62 * H], [-0.08 * H, hem]], false), 0.35, 'c1'));
    parts.push(x.L(sm([[0.08 * H, shY + 0.14 * H], [0.04 * H, shY + 0.3 * H], [0.08 * H, shY + 0.46 * H], [0.04 * H, shY + 0.62 * H], [0.08 * H, hem]], false), 0.35, 'c2'));
    parts.push(x.L(sm([[-0.16 * H, shY - 0.01 * H], [0, shY + 0.1 * H], [0.16 * H, shY - 0.01 * H]], false), 0.6, 'neck'));
  }
  if (c.top === 'cardigan') {
    parts.push(x.F(sm([[-0.15 * H, shY - 0.02 * H, 1], [0.15 * H, shY - 0.02 * H, 1], [0.07 * H, hemY - 0.02 * H, 1], [-0.07 * H, hemY - 0.02 * H, 1]]), c.innerColor, { key: 'tee' }));
    parts.push(x.L(sm([[-0.13 * H, shY + 0.0 * H], [0, shY + 0.07 * H], [0.13 * H, shY + 0.0 * H]], false), 0.45, 'teeneck'));
    for (let i = 0; i < 4; i++) parts.push(<circle key={`b${i}`} cx={-0.1 * H + i * 0.008 * H} cy={shY + 0.22 * H + i * 0.18 * H} r={0.022 * H} fill={mix(c.topColor, '#3b2f29', 0.45)} />);
    parts.push(x.L(sm([[-HW - 0.07 * H, hem], [0, hem + 0.02 * H], [HW + 0.07 * H, hem]], false), 0.45, 'hem'));
  }
  if (c.top === 'denim') {
    parts.push(x.F(sm([[-0.13 * H, shY - 0.02 * H, 1], [0.13 * H, shY - 0.02 * H, 1], [0.11 * H, hemY, 1], [-0.11 * H, hemY, 1]]), c.innerColor, { key: 'inner' }));
    // collar
    parts.push(x.F(sm([[-0.17 * H, shY - 0.04 * H, 1], [-0.06 * H, shY + 0.16 * H, 1], [-0.24 * H, shY + 0.12 * H, 1]]), c.topColor, { key: 'cl' }));
    parts.push(x.F(sm([[0.17 * H, shY - 0.04 * H, 1], [0.06 * H, shY + 0.16 * H, 1], [0.24 * H, shY + 0.12 * H, 1]]), c.topColor, { key: 'cr' }));
    // chest pockets
    for (const s of [-1, 1]) {
      parts.push(x.F(sm([[s * 0.2 * H, shY + 0.3 * H, 1], [s * 0.38 * H, shY + 0.3 * H, 1], [s * 0.37 * H, shY + 0.46 * H, 1], [s * 0.21 * H, shY + 0.46 * H, 1]]), c.topColor, { key: `pk${s}`, sw: 0.8 }));
      parts.push(<circle key={`pb${s}`} cx={s * 0.29 * H} cy={shY + 0.35 * H} r={0.016 * H} fill="#c9a46a" />);
    }
    parts.push(x.L(sm([[-HW - 0.07 * H, hemY - 0.08 * H], [-0.11 * H, hemY - 0.08 * H]], false), 0.4, 'w1'));
    parts.push(x.L(sm([[0.11 * H, hemY - 0.08 * H], [HW + 0.07 * H, hemY - 0.08 * H]], false), 0.4, 'w2'));
  }
  return { node: <g>{parts}</g>, hemY };
}

function hoodFront(b: Body, c: CharSpec, x: Ctx) {
  if (c.top !== 'hoodie') return null;
  const { H, shY } = b;
  return x.F(sm([[-0.34 * H, shY + 0.1 * H], [-0.32 * H, shY - 0.08 * H], [0, shY - 0.13 * H], [0.32 * H, shY - 0.08 * H], [0.34 * H, shY + 0.1 * H], [0.12 * H, shY + 0.18 * H], [0, shY + 0.1 * H], [-0.12 * H, shY + 0.18 * H]]), mix(c.topColor, '#2a1f1a', 0.06));
}

/** A relaxed hand: palm, a thumb and a hint of fingers — no ball hands. */
function hand(x: Ctx, cx: number, cy: number, s: number, H: number, skin: string, k: string, rot = 0) {
  const u = H * 0.075;
  const d = sm([
    [-0.9 * u, -0.9 * u],
    [0.85 * u, -0.9 * u],
    [0.95 * u, 0.3 * u],
    [0.6 * u, 1.25 * u],
    [-0.1 * u, 1.45 * u],
    [-0.75 * u, 1.05 * u],
    [-0.95 * u, 0.1 * u],
  ]);
  const thumb = sm([[-0.5 * u, -0.2 * u], [-1.35 * u, 0.2 * u], [-1.25 * u, 0.75 * u], [-0.6 * u, 0.5 * u]]);
  return (
    <g key={k} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${s} 1)`}>
      {x.F(thumb, skin, { sw: 1 })}
      {x.F(d, skin, { sw: 1 })}
      {x.L(`M${0.1 * u} ${0.55 * u} l${0.05 * u} ${0.6 * u} M${0.45 * u} ${0.4 * u} l${0.05 * u} ${0.55 * u}`, 0.35, undefined, 0.6)}
    </g>
  );
}

function armsFront(b: Body, c: CharSpec, x: Ctx, pose: 'stand' | 'sit', dy: number) {
  const { H, shY, hipY, SW, HW } = b;
  const out: ReactNode[] = [];
  const sleeve = c.top === 'varsity' ? c.innerColor : c.topColor;
  for (const s of [-1, 1]) {
    const mode = c.arms ?? 'relaxed';
    if (pose === 'stand' && mode === 'pocket') {
      // forearms bend in; the hands disappear into the kangaroo pocket
      const pk = hipY - 0.12 * H;
      out.push(x.F(sm([
        [s * (SW - 0.1 * H), shY + 0.02 * H],
        [s * (SW + 0.03 * H), shY + 0.16 * H],
        [s * (SW + 0.1 * H), shY + 0.62 * H],
        [s * 0.3 * H, pk + 0.02 * H, 1],
        [s * 0.2 * H, pk - 0.1 * H, 1],
        [s * (SW - 0.08 * H), shY + 0.5 * H],
        [s * (SW - 0.16 * H), shY + 0.28 * H],
      ]), sleeve, { key: `arm${s}` }));
      out.push(x.L(sm([[s * (SW + 0.04 * H), shY + 0.56 * H], [s * (SW - 0.04 * H), shY + 0.6 * H]], false), 0.3, `fold${s}`));
      continue;
    }
    if (pose === 'stand' && mode === 'straps') {
      // hands hold the backpack straps at the chest
      const wy = shY + 0.42 * H;
      out.push(x.F(sm([
        [s * (SW - 0.1 * H), shY + 0.02 * H],
        [s * (SW + 0.04 * H), shY + 0.18 * H],
        [s * (SW + 0.1 * H), shY + 0.66 * H],
        [s * (SW - 0.02 * H), shY + 0.78 * H],
        [s * 0.34 * H, wy + 0.06 * H, 1],
        [s * 0.24 * H, wy - 0.04 * H, 1],
        [s * (SW - 0.1 * H), shY + 0.56 * H],
        [s * (SW - 0.16 * H), shY + 0.3 * H],
      ]), sleeve, { key: `arm${s}` }));
      out.push(hand(x, s * 0.26 * H, wy - 0.02 * H, -s, H, c.skin, `h${s}`, s * -30));
      continue;
    }
    if (pose === 'stand') {
      const wristY = hipY + 0.2 * H;
      const pts: P[] = [
        [s * (SW - 0.1 * H), shY + 0.02 * H + dy],
        [s * (SW + 0.02 * H), shY + 0.14 * H + dy],
        [s * (SW + 0.08 * H), shY + 0.6 * H + dy],
        [s * (HW + 0.19 * H), wristY + dy, 1],
        [s * (HW + 0.01 * H), wristY + 0.01 * H + dy, 1],
        [s * (SW - 0.08 * H), shY + 0.62 * H + dy],
        [s * (SW - 0.16 * H), shY + 0.3 * H + dy],
      ];
      if (!(mode === 'book' && s === 1)) out.push(hand(x, s * (HW + 0.1 * H), wristY + 0.06 * H + dy, -s, H, c.skin, `h${s}`, s * 4));
      out.push(x.F(sm(pts), sleeve, { key: `arm${s}` }));
      out.push(x.L(`M${s * (HW + 0.03 * H)} ${wristY - 0.06 * H + dy} L${s * (HW + 0.18 * H)} ${wristY - 0.07 * H + dy}`, 0.4, `cuff${s}`));
      out.push(x.L(sm([[s * (SW + 0.02 * H), shY + 0.42 * H + dy], [s * (SW - 0.02 * H), shY + 0.48 * H + dy]], false), 0.3, `fold${s}`));
      if (mode === 'book' && s === 1) {
        // a closed notebook held against the hip
        const bx = HW + 0.02 * H;
        const by = wristY - 0.1 * H;
        out.push(x.F(sm([[bx, by, 1], [bx + 0.2 * H, by - 0.02 * H, 1], [bx + 0.24 * H, by + 0.42 * H, 1], [bx + 0.04 * H, by + 0.44 * H, 1]]), '#b7836a', { key: 'book' }));
        out.push(x.L(`M${bx + 0.05 * H} ${by + 0.02 * H} L${bx + 0.08 * H} ${by + 0.42 * H}`, 0.4, 'bk'));
        out.push(hand(x, bx + 0.12 * H, by + 0.18 * H, -1, H, c.skin, 'hb', 10));
      }
    } else {
      // seated: elbows out, forearms resting toward the lap
      const lapY = hipY + dy + 0.02 * H;
      const pts: P[] = [
        [s * (SW - 0.1 * H), shY + 0.02 * H + dy],
        [s * (SW + 0.04 * H), shY + 0.16 * H + dy],
        [s * (SW + 0.08 * H), shY + 0.58 * H + dy],
        [s * (SW + 0.02 * H), lapY - 0.06 * H],
        [s * 0.2 * H, lapY + 0.02 * H, 1],
        [s * 0.16 * H, lapY - 0.14 * H, 1],
        [s * (SW - 0.12 * H), shY + 0.56 * H + dy],
        [s * (SW - 0.16 * H), shY + 0.3 * H + dy],
      ];
      out.push(x.F(sm(pts), sleeve, { key: `arm${s}` }));
      out.push(hand(x, s * 0.12 * H, lapY - 0.02 * H, -s, H, c.skin, `h${s}`, s * 70));
    }
  }
  return <g>{out}</g>;
}

function legsFront(b: Body, c: CharSpec, x: Ctx, pose: 'stand' | 'sit') {
  const { H, hipY, kneeY, HW, ankle } = b;
  const top = hipY - 0.12 * H;
  const parts: ReactNode[] = [];
  const skinLeg = (s: number, y1: number, k: string) => x.F(sm([[s * 0.09 * H - 0.05 * H, y1, 1], [s * 0.09 * H + 0.05 * H, y1, 1], [s * 0.09 * H + 0.045 * H, ankle, 1], [s * 0.09 * H - 0.045 * H, ankle, 1]]), c.skin, { key: k });
  if (pose === 'sit') {
    // thighs come toward us (foreshortened); shins drop to the floor
    const hip = kneeY - 0.09 * b.B;
    if (c.bottom === 'skirt' || c.bottom === 'dress') {
      parts.push(skinLeg(-1, kneeY, 'sl'), skinLeg(1, kneeY, 'sr'));
      parts.push(x.F(sm([[-HW - 0.04 * H, hip, 1], [HW + 0.04 * H, hip, 1], [HW + 0.18 * H, kneeY + 0.55 * H], [0, kneeY + 0.6 * H], [-HW - 0.18 * H, kneeY + 0.55 * H]]), c.bottomColor, { key: 'sk' }));
      parts.push(x.L(sm([[-0.12 * H, kneeY + 0.05 * H], [-0.16 * H, kneeY + 0.5 * H]], false), 0.35, 'f1'));
      parts.push(x.L(sm([[0.14 * H, kneeY + 0.05 * H], [0.18 * H, kneeY + 0.5 * H]], false), 0.35, 'f2'));
    } else {
      for (const s of [-1, 1]) {
        const wide = c.bottom === 'wide' ? 0.06 * H : 0;
        parts.push(x.F(sm([[s * 0.02 * H, kneeY - 0.02 * H, 1], [s * (HW - 0.02 * H), kneeY - 0.02 * H, 1], [s * (HW + wide), ankle, 1], [s * (0.03 * H - wide * 0.3), ankle, 1]]), c.bottomColor, { key: `shin${s}` }));
      }
      parts.push(x.F(sm([[-HW - 0.04 * H, hip, 1], [HW + 0.04 * H, hip, 1], [HW + 0.02 * H, kneeY + 0.04 * H], [0.24 * H, kneeY + 0.08 * H], [0, kneeY + 0.02 * H], [-0.24 * H, kneeY + 0.08 * H], [-HW - 0.02 * H, kneeY + 0.04 * H]]), c.bottomColor, { key: 'thigh' }));
      parts.push(x.Sh(sm([[-HW, kneeY - 0.02 * H], [HW, kneeY - 0.02 * H], [HW, kneeY + 0.1 * H], [-HW, kneeY + 0.1 * H]]), 0.8, 'ks'));
    }
    return <g>{parts}</g>;
  }
  if (c.bottom === 'skirt') {
    const hem = -0.2 * H - 6;
    parts.push(skinLeg(-1, hem - 2, 'sl'), skinLeg(1, hem - 2, 'sr'));
    parts.push(x.F(sm([[-HW, top, 1], [HW, top, 1], [HW + 0.24 * H, hem, 1], [-HW - 0.24 * H, hem, 1]]), c.bottomColor, { key: 'skirt' }));
    parts.push(x.L(sm([[-0.18 * H, hipY + 0.2 * H], [-0.26 * H, hem]], false), 0.35, 'f1'), x.L(sm([[0.1 * H, hipY + 0.25 * H], [0.16 * H, hem]], false), 0.35, 'f2'));
    parts.push(x.Sh(sm([[0.2 * H, top, 1], [HW, top, 1], [HW + 0.24 * H, hem, 1], [0.3 * H, hem, 1]]), 1, 'ss'));
    return <g>{parts}</g>;
  }
  if (c.bottom === 'dress') {
    const hem = ankle - 2.2;
    parts.push(skinLeg(-1, hem - 2, 'sl'), skinLeg(1, hem - 2, 'sr'));
    parts.push(x.F(sm([[-HW, top, 1], [HW, top, 1], [HW + 0.2 * H, hem], [0, hem + 0.4], [-HW - 0.2 * H, hem]]), c.bottomColor, { key: 'dress' }));
    parts.push(x.L(sm([[-0.12 * H, hipY + 0.1 * H], [-0.2 * H, hem]], false), 0.3, 'f1'), x.L(sm([[0.14 * H, hipY + 0.2 * H], [0.2 * H, hem]], false), 0.3, 'f2'));
    parts.push(x.Sh(sm([[0.18 * H, top, 1], [HW, top, 1], [HW + 0.2 * H, hem, 1], [0.26 * H, hem, 1]]), 0.9, 'ds'));
    return <g>{parts}</g>;
  }
  const wide = c.bottom === 'wide';
  const crotch = hipY + 0.2 * H;
  const pts: P[] = sym([
    [-HW, top, 1],
    [-HW - 0.02 * H, kneeY],
    [-(HW + (wide ? 0.08 : 0.0) * H), ankle, 1],
    [-0.04 * H, ankle, 1],
    [-0.03 * H, crotch, 1],
  ]);
  parts.push(x.F(sm(pts), c.bottomColor, { key: 'pants' }));
  parts.push(x.Sh(sm([[0.04 * H, crotch, 1], [0.2 * H, top + 0.3 * H], [HW - 0.02 * H, kneeY], [HW + (wide ? 0.08 : 0) * H, ankle, 1], [0.05 * H, ankle, 1]]), 0.9, 'ps'));
  parts.push(x.L(sm([[-0.2 * H, crotch + 0.2 * H], [-0.22 * H, ankle]], false), 0.25, 'cr1'), x.L(sm([[0.2 * H, crotch + 0.2 * H], [0.22 * H, ankle]], false), 0.25, 'cr2'));
  if (!wide) {
    for (const s of [-1, 1]) parts.push(x.F(sm([[s * (HW - 0.14 * H), kneeY - 0.2 * H, 1], [s * (HW + 0.03 * H), kneeY - 0.2 * H, 1], [s * (HW + 0.04 * H), kneeY + 0.02 * H, 1], [s * (HW - 0.13 * H), kneeY + 0.02 * H, 1]]), c.bottomColor, { key: `cp${s}`, sw: 0.8 }));
    parts.push(x.L(`M${-HW} ${ankle - 0.12 * H} q${0.2 * H} ${0.04 * H} ${HW - 0.06 * H} 0 M${0.06 * H} ${ankle - 0.12 * H} q${0.2 * H} ${0.04 * H} ${HW - 0.06 * H} 0`, 0.4, 'cuffs'));
  }
  return <g>{parts}</g>;
}

function shoesFront(b: Body, c: CharSpec, x: Ctx, S: ConceptStyle) {
  const { H } = b;
  const out: ReactNode[] = [];
  for (const s of [-1, 1]) {
    const cx = s * 0.13 * H;
    const d = sm([[cx - 0.12 * H, -0.3, 1], [cx - 0.12 * H, -3.6], [cx, -4.3], [cx + 0.12 * H, -3.6], [cx + 0.13 * H + s * 0.02 * H, -0.3, 1]]);
    out.push(x.F(d, c.shoeColor, { key: `sh${s}` }));
    if (c.shoe === 'sneaker') out.push(<path key={`sol${s}`} d={`M${cx - 0.12 * H} -1.3 L${cx + 0.13 * H} -1.3`} stroke={S.line ?? '#b9b2a6'} strokeWidth={0.7} opacity={0.6} />);
    else out.push(<path key={`sol${s}`} d={`M${cx - 0.06 * H} -3 q${0.06 * H} 0.8 ${0.12 * H} 0`} stroke="#fff" strokeWidth={0.7} opacity={0.25} fill="none" />);
  }
  return <g>{out}</g>;
}

function headAccessories(b: Body, c: CharSpec, x: Ctx) {
  const { H, w, y0 } = b;
  const out: ReactNode[] = [];
  if (c.glasses) {
    const ey = y0 + 0.6 * H;
    const ex = 0.43 * w;
    out.push(
      <g key="gl" fill="none" stroke="#4a3a30" strokeWidth={0.95}>
        <circle cx={-ex} cy={ey} r={0.1 * H} />
        <circle cx={ex} cy={ey} r={0.1 * H} />
        <path d={`M${-ex + 0.1 * H} ${ey - 0.01 * H} q${ex - 0.1 * H} ${-0.04 * H} ${2 * (ex - 0.1 * H)} 0`} />
      </g>,
    );
  }
  if (c.headphones) {
    out.push(x.F(sm([[-w - 0.1 * H, y0 + 0.5 * H, 1], [-w - 0.06 * H, y0 + 0.02 * H], [0, y0 - 0.14 * H], [w + 0.06 * H, y0 + 0.02 * H], [w + 0.1 * H, y0 + 0.5 * H, 1], [w + 0.04 * H, y0 + 0.5 * H, 1], [w, y0 + 0.06 * H], [0, y0 - 0.08 * H], [-w, y0 + 0.06 * H], [-w - 0.04 * H, y0 + 0.5 * H, 1]]), c.headphones, { key: 'band' }));
    for (const s of [-1, 1]) out.push(x.F(sm([[s * (w - 0.04 * H), y0 + 0.44 * H], [s * (w + 0.13 * H), y0 + 0.42 * H], [s * (w + 0.15 * H), y0 + 0.74 * H], [s * (w - 0.02 * H), y0 + 0.76 * H]]), c.headphones, { key: `cup${s}` }));
  }
  return <g>{out}</g>;
}

function bodyAccessories(b: Body, c: CharSpec, x: Ctx, pose: 'stand' | 'sit', layer: 'under' | 'over') {
  const { H, shY, hipY, SW, HW } = b;
  const dy = 0;
  const out: ReactNode[] = [];
  if (layer === 'under') {
  if (c.backpack) {
    for (const s of [-1, 1]) out.push(x.F(sm([[s * 0.2 * H, shY - 0.02 * H + dy, 1], [s * 0.3 * H, shY - 0.02 * H + dy, 1], [s * 0.34 * H, shY + 0.62 * H + dy, 1], [s * 0.25 * H, shY + 0.62 * H + dy, 1]]), c.backpack, { key: `strap${s}` }));
  }
  } else {
  if (c.tote && pose === 'stand') {
    const bx = -(HW + 0.06 * H);
    out.push(x.L(sm([[-(SW - 0.12 * H), shY + 0.02 * H], [bx - 0.12 * H, hipY - 0.12 * H]], false), 0.9, 'tstrap', 1.1));
    out.push(x.F(sm([[bx - 0.02 * H, hipY - 0.12 * H, 1], [bx - 0.42 * H, hipY - 0.12 * H, 1], [bx - 0.46 * H, hipY + 0.42 * H, 1], [bx + 0.02 * H, hipY + 0.42 * H, 1]]), c.tote, { key: 'tote' }));
    out.push(x.L(sm([[bx - 0.12 * H, hipY + 0.06 * H], [bx - 0.3 * H, hipY + 0.06 * H]], false), 0.35, 'tl'));
  }
  }
  return <g>{out}</g>;
}

function backpackBehind(b: Body, c: CharSpec, x: Ctx, dy: number) {
  if (!c.backpack) return null;
  const { H, shY, SW } = b;
  return x.F(sm([[-SW + 0.06 * H, shY + 0.06 * H + dy], [-SW + 0.1 * H, shY - 0.1 * H + dy], [SW - 0.1 * H, shY - 0.1 * H + dy], [SW - 0.06 * H, shY + 0.06 * H + dy], [SW, shY + 0.9 * H + dy], [-SW, shY + 0.9 * H + dy]]), c.backpack);
}

function chair(b: Body, x: Ctx) {
  const { H, kneeY, shY, SW } = b;
  const wood = '#b48a64';
  const seatY = kneeY - 0.06 * b.B;
  return (
    <g>
      {x.F(sm([[-SW - 0.02 * H, shY + 0.3 * H, 1], [SW + 0.02 * H, shY + 0.3 * H, 1], [SW + 0.02 * H, shY + 0.5 * H, 1], [-SW - 0.02 * H, shY + 0.5 * H, 1]]), wood)}
      {x.F(sm([[-SW + 0.02 * H, shY + 0.3 * H, 1], [-SW + 0.12 * H, shY + 0.3 * H, 1], [-SW + 0.12 * H, 0, 1], [-SW + 0.02 * H, 0, 1]]), wood)}
      {x.F(sm([[SW - 0.12 * H, shY + 0.3 * H, 1], [SW - 0.02 * H, shY + 0.3 * H, 1], [SW - 0.02 * H, 0, 1], [SW - 0.12 * H, 0, 1]]), wood)}
      {x.F(sm([[-SW - 0.1 * H, seatY - 0.04 * H, 1], [SW + 0.1 * H, seatY - 0.04 * H, 1], [SW + 0.12 * H, seatY + 0.1 * H, 1], [-SW - 0.12 * H, seatY + 0.1 * H, 1]]), mix(wood, '#ffffff', 0.1))}
    </g>
  );
}

function mugInLap(b: Body, x: Ctx, dy: number) {
  const { H, hipY } = b;
  const y = hipY + dy - 0.2 * H;
  return (
    <g>
      {x.F(sm([[-0.11 * H, y, 1], [0.11 * H, y, 1], [0.1 * H, y + 0.24 * H, 1], [-0.1 * H, y + 0.24 * H, 1]]), '#f0e9dc')}
      {x.L(`M${0.11 * H} ${y + 0.05 * H} q${0.08 * H} ${0.02 * H} 0 ${0.12 * H}`, 0.7)}
      <path className="cc-steam" d={`M${-0.02 * H} ${y - 0.05 * H} q${0.04 * H} ${-0.08 * H} 0 ${-0.16 * H} q${-0.04 * H} ${-0.08 * H} 0 ${-0.16 * H}`} stroke="#b9b2a6" strokeWidth={0.8} fill="none" strokeLinecap="round" opacity={0.6} />
    </g>
  );
}

/* ═════════════════════════ SIDE (profile, facing right) ═════════════════════════ */

function side(S: ConceptStyle, b: Body, c: CharSpec, x: Ctx) {
  const { H, w, y0, chin, shY, hipY, kneeY, ankle } = b;
  const D = w * 1.08; // skull depth
  const parts: ReactNode[] = [];
  const hc = c.hairColor;
  const hemY = hipY + (c.top === 'denim' ? -0.06 * H : 0.1 * H);
  // back hair / hijab drape (behind everything)
  if (c.hair === 'wavy') parts.push(x.F(sm([[0.1 * H, y0 + 0.02 * H], [-D, y0 + 0.2 * H], [-D - 0.1 * H, y0 + 0.9 * H], [-D + 0.04 * H, y0 + 1.5 * H], [-D - 0.06 * H, y0 + 1.9 * H], [-0.1 * H, y0 + 1.9 * H, 1], [-0.06 * H, y0 + 0.9 * H]]), hc, { key: 'bh' }));
  if (c.hair === 'bun') parts.push(x.F(sm([[-D + 0.02 * H, y0 + 0.0 * H], [-D - 0.18 * H, y0 - 0.08 * H], [-D - 0.16 * H, y0 + 0.18 * H], [-D + 0.04 * H, y0 + 0.2 * H]]), hc, { key: 'bun' }));
  if (c.backpack) parts.push(x.F(sm([[-0.26 * H, shY + 0.0 * H], [-0.62 * H, shY + 0.04 * H], [-0.68 * H, shY + 0.5 * H], [-0.6 * H, shY + 0.92 * H, 1], [-0.24 * H, shY + 0.92 * H, 1]]), c.backpack, { key: 'bp' }));
  // legs: back leg slightly behind, front leg slightly forward
  const leg = (dx: number, k: string, tone = 0) => {
    const col = mix(c.bottomColor, '#2a1f1a', tone);
    if (c.bottom === 'skirt' || c.bottom === 'dress') return x.F(sm([[dx - 0.05 * H, kneeY, 1], [dx + 0.05 * H, kneeY, 1], [dx + 0.045 * H, ankle, 1], [dx - 0.045 * H, ankle, 1]]), mix(c.skin, '#2a1f1a', tone), { key: k });
    const wide = c.bottom === 'wide' ? 0.07 * H : 0.02 * H;
    return x.F(sm([[dx - 0.2 * H, hipY - 0.1 * H, 1], [dx + 0.2 * H, hipY - 0.1 * H, 1], [dx + 0.16 * H, kneeY], [dx + 0.13 * H + wide, ankle, 1], [dx - 0.15 * H - wide, ankle, 1], [dx - 0.17 * H, kneeY]]), col, { key: k });
  };
  const shoe = (dx: number, k: string, tone = 0) => x.F(sm([[dx - 0.13 * H, -0.3, 1], [dx - 0.13 * H, -3.8], [dx + 0.06 * H, -4.2], [dx + 0.3 * H, -1.8], [dx + 0.31 * H, -0.3, 1]]), mix(c.shoeColor, '#2a1f1a', tone), { key: k });
  parts.push(leg(-0.06 * H, 'lb', 0.08), shoe(-0.08 * H, 'sb', 0.08), leg(0.07 * H, 'lf'), shoe(0.06 * H, 'sf'));
  if (c.bottom === 'skirt' || c.bottom === 'dress') {
    const hem = c.bottom === 'dress' ? ankle - 2.2 : -0.2 * H - 6;
    parts.push(x.F(sm([[-0.24 * H, hipY - 0.12 * H, 1], [0.24 * H, hipY - 0.12 * H, 1], [0.4 * H, hem], [0.02 * H, hem + 0.6], [-0.4 * H, hem]]), c.bottomColor, { key: 'sk' }));
    parts.push(x.L(sm([[0.04 * H, hipY + 0.1 * H], [0.12 * H, hem]], false), 0.35, 'skf'));
  }
  // torso
  parts.push(x.F(sm([[0.12 * H, shY - 0.04 * H, 1], [0.26 * H, shY + 0.14 * H], [0.32 * H, shY + 0.5 * H], [0.36 * H, hemY, 1], [-0.34 * H, hemY, 1], [-0.32 * H, shY + 0.4 * H], [-0.26 * H, shY + 0.06 * H], [-0.12 * H, shY - 0.06 * H, 1]]), c.topColor, { key: 'torso' }));
  if (c.top === 'hoodie') parts.push(x.F(sm([[-0.08 * H, shY - 0.1 * H], [-0.36 * H, shY - 0.06 * H], [-0.38 * H, shY + 0.16 * H], [-0.12 * H, shY + 0.14 * H]]), mix(c.topColor, '#2a1f1a', 0.06), { key: 'hood' }));
  if (c.top === 'cardigan' || c.top === 'denim') parts.push(x.F(sm([[0.12 * H, shY - 0.04 * H, 1], [0.26 * H, shY + 0.14 * H], [0.3 * H, shY + 0.4 * H], [0.2 * H, shY + 0.4 * H], [0.08 * H, shY + 0.04 * H]]), c.innerColor, { key: 'inner' }));
  if (c.top === 'sweater' || c.top === 'hoodie' || c.top === 'cardigan') parts.push(x.L(sm([[-0.34 * H, hemY - 0.1 * H], [0.36 * H, hemY - 0.1 * H]], false), 0.4, 'hem'));
  // neck + head
  parts.push(x.F(sm([[-0.08 * H, chin - 0.14 * H, 1], [0.1 * H, chin - 0.1 * H, 1], [0.12 * H, shY + 0.06 * H, 1], [-0.1 * H, shY + 0.06 * H, 1]]), c.skin, { key: 'neck' }));
  const head = sm([
    [-D, y0 + 0.46 * H],
    [-D * 0.78, y0 + 0.1 * H],
    [0.05 * H, y0 + 0.0 * H],
    [w * 0.82, y0 + 0.16 * H],
    [w * 0.98, y0 + 0.44 * H],
    [w * 1.08, y0 + 0.64 * H, 1],
    [w * 0.96, y0 + 0.7 * H],
    [w * 0.98, y0 + 0.8 * H],
    [w * 0.78, y0 + 0.94 * H],
    [w * 0.3, chin],
    [-0.1 * H, y0 + 0.88 * H],
    [-D * 0.7, y0 + 0.8 * H],
  ]);
  parts.push(x.F(head, c.skin, { key: 'head' }));
  if (c.hair !== 'hijab') parts.push(x.F(sm([[-0.12 * H, y0 + 0.5 * H], [0.02 * H, y0 + 0.5 * H], [0.03 * H, y0 + 0.68 * H], [-0.1 * H, y0 + 0.7 * H]]), c.skin, { key: 'ear' }));
  // face
  const ex = w * 0.58;
  const ey = y0 + 0.6 * H;
  parts.push(
    <g key="face">
      <g className="cc-blink" style={{ transformOrigin: `0px ${ey}px` }}>
        <ellipse cx={ex} cy={ey} rx={S.eyes === 'soft' ? 0.028 * H : 0.024 * H} ry={S.eyes === 'brow' ? 0.054 * H : 0.04 * H} fill="#2b211d" />
      </g>
      {S.eyes !== 'soft' && <path d={`M${ex - 0.05 * H} ${ey - 0.13 * H} q${0.05 * H} ${-0.03 * H} ${0.1 * H} 0`} stroke={mix(hc, '#000', 0.2)} strokeWidth={0.9} fill="none" strokeLinecap="round" />}
      {S.cheek > 0 && <ellipse cx={ex - 0.02 * H} cy={ey + 0.12 * H} rx={0.06 * H} ry={0.03 * H} fill="#d98a78" opacity={S.cheek} />}
      <path d={`M${w * 0.84} ${y0 + 0.82 * H} q${0.03 * H} ${0.015 * H} ${0.06 * H} 0`} stroke="#2b211d" strokeWidth={0.8} fill="none" strokeLinecap="round" />
    </g>,
  );
  // hair (profile)
  if (c.hair === 'hijab') {
    const outer = sm([[w * 0.86, y0 + 0.26 * H], [0.1 * H, y0 - 0.08 * H], [-D - 0.1 * H, y0 + 0.14 * H], [-D - 0.14 * H, y0 + 0.8 * H], [-0.34 * H, shY + 0.42 * H], [0.3 * H, shY + 0.46 * H], [0.36 * H, shY + 0.16 * H], [w * 0.5, chin + 0.02 * H], [w * 0.5, y0 + 0.9 * H], [w * 0.46, y0 + 0.6 * H]]);
    parts.push(x.F(outer, hc, { key: 'hij' }));
    parts.push(x.L(sm([[-0.1 * H, y0 + 0.4 * H], [-0.16 * H, shY], [-0.02 * H, shY + 0.4 * H]], false), 0.35, 'hf'));
  } else {
    const fringe: Record<string, P[]> = {
      messy: [[w * 0.9, y0 + 0.36 * H, 1], [w * 0.98, y0 + 0.16 * H], [0.1 * H, y0 - 0.08 * H], [-D - 0.06 * H, y0 + 0.12 * H], [-D - 0.04 * H, y0 + 0.66 * H, 1], [-0.16 * H, y0 + 0.5 * H, 1], [0.02 * H, y0 + 0.38 * H, 1], [w * 0.5, y0 + 0.42 * H, 1], [w * 0.6, y0 + 0.3 * H, 1]],
      curtain: [[w * 0.9, y0 + 0.44 * H, 1], [w * 0.96, y0 + 0.16 * H], [0.1 * H, y0 - 0.07 * H], [-D - 0.06 * H, y0 + 0.14 * H], [-D - 0.04 * H, y0 + 0.7 * H, 1], [-0.14 * H, y0 + 0.5 * H], [w * 0.4, y0 + 0.3 * H]],
      wavy: [[w * 0.92, y0 + 0.4 * H, 1], [w * 0.98, y0 + 0.16 * H], [0.1 * H, y0 - 0.07 * H], [-D - 0.06 * H, y0 + 0.16 * H], [-D - 0.04 * H, y0 + 0.8 * H, 1], [-0.12 * H, y0 + 0.6 * H], [w * 0.36, y0 + 0.32 * H]],
      bun: [[w * 0.86, y0 + 0.36 * H, 1], [w * 0.92, y0 + 0.14 * H], [0.06 * H, y0 - 0.04 * H], [-D - 0.03 * H, y0 + 0.16 * H], [-D, y0 + 0.66 * H, 1], [-0.14 * H, y0 + 0.44 * H], [w * 0.36, y0 + 0.26 * H]],
      short: [[w * 0.86, y0 + 0.34 * H, 1], [w * 0.92, y0 + 0.14 * H], [0.06 * H, y0 - 0.05 * H], [-D - 0.03 * H, y0 + 0.16 * H], [-D, y0 + 0.62 * H, 1], [-0.14 * H, y0 + 0.44 * H], [w * 0.36, y0 + 0.26 * H]],
    };
    parts.push(x.F(sm(fringe[c.hair] ?? fringe.short), hc, { key: 'hair' }));
  }
  if (c.headphones) {
    parts.push(x.L(sm([[-0.04 * H, y0 + 0.5 * H], [-0.02 * H, y0 + 0.0 * H], [-0.04 * H, y0 - 0.12 * H]], false), 1, 'hband', 2.4));
    parts.push(x.F(sm([[-0.16 * H, y0 + 0.44 * H], [0.06 * H, y0 + 0.44 * H], [0.07 * H, y0 + 0.74 * H], [-0.15 * H, y0 + 0.76 * H]]), c.headphones, { key: 'cup' }));
  }
  if (c.glasses) parts.push(<g key="gl" fill="none" stroke="#4a3a30" strokeWidth={0.95}><path d={`M${ex - 0.06 * H} ${ey - 0.09 * H} l${0.13 * H} 0 l0 ${0.17 * H} l${-0.13 * H} 0Z`} /><path d={`M${ex - 0.06 * H} ${ey - 0.04 * H} L${-0.04 * H} ${ey - 0.04 * H}`} /></g>);
  // arm (near side), hanging relaxed and slightly forward
  const wristY = hipY + 0.2 * H;
  parts.push(hand(x, 0.08 * H, wristY + 0.07 * H, 1, H, c.skin, 'hand', -8));
  parts.push(x.F(sm([[-0.14 * H, shY + 0.04 * H], [0.12 * H, shY + 0.06 * H], [0.18 * H, shY + 0.6 * H], [0.18 * H, wristY, 1], [-0.04 * H, wristY, 1], [-0.12 * H, shY + 0.58 * H]]), c.top === 'varsity' ? c.innerColor : c.topColor, { key: 'arm' }));
  parts.push(x.L(sm([[-0.03 * H, wristY - 0.06 * H], [0.17 * H, wristY - 0.06 * H]], false), 0.4, 'cuff'));
  if (c.tote) {
    parts.push(x.L(sm([[0.02 * H, shY + 0.02 * H], [-0.12 * H, hipY - 0.12 * H]], false), 0.9, 'ts', 1.1));
    parts.push(x.F(sm([[-0.36 * H, hipY - 0.12 * H, 1], [0.06 * H, hipY - 0.12 * H, 1], [0.08 * H, hipY + 0.42 * H, 1], [-0.38 * H, hipY + 0.42 * H, 1]]), c.tote, { key: 'tote' }));
  }
  if (c.backpack) parts.push(x.F(sm([[0.0 * H, shY - 0.04 * H, 1], [0.1 * H, shY - 0.02 * H, 1], [-0.12 * H, shY + 0.62 * H, 1], [-0.22 * H, shY + 0.6 * H, 1]]), c.backpack, { key: 'strap' }));
  return parts;
}

/* ═════════════════════════ the figure ═════════════════════════ */

export function ConceptFigure({ S, c, pose = 'stand', view = 'front' }: { S: ConceptStyle; c: CharSpec; pose?: 'stand' | 'sit'; view?: 'front' | 'side' }) {
  const b = body(S);
  const x = ctx(S);
  const rough = S.rough ? 'url(#cc-rough)' : undefined;
  if (view === 'side') {
    return (
      <g filter={rough}>
        <ellipse cx={0} cy={0} rx={0.5 * b.H} ry={1.6} fill="#2a1f1a" opacity={0.12} />
        <g className="cc-breathe">{side(S, b, c, x)}</g>
      </g>
    );
  }
  const dy = pose === 'sit' ? b.kneeY - 0.09 * b.B - b.hipY : 0;
  const t = torsoFront(b, c, x);
  return (
    <g filter={rough}>
      <ellipse cx={0} cy={0} rx={0.62 * b.H} ry={1.8} fill="#2a1f1a" opacity={0.12} />
      {pose === 'sit' && chair(b, x)}
      {legsFront(b, c, x, pose)}
      {shoesFront(b, c, x, S)}
      <g className="cc-breathe">
        <g transform={`translate(0 ${dy})`}>
          <g transform={`rotate(${c.tilt ?? 0} 0 ${b.chin})`}>{hairBackFront(b, c, x)}</g>
          {backpackBehind(b, c, x, 0)}
          {t.node}
          {hoodFront(b, c, x)}
          {bodyAccessories(b, c, x, pose, 'under')}
        </g>
        {armsFront(b, c, x, pose, dy)}
        {pose === 'sit' && mugInLap(b, x, dy)}
        <g transform={`translate(0 ${dy})`}>
          {neck(b, c, x)}
          <g transform={`rotate(${c.tilt ?? 0} 0 ${b.chin})`}>
            {headFront(b, S, c, x)}
            {hairFrontFront(b, c, x, S)}
            {headAccessories(b, c, x)}
          </g>
          {bodyAccessories(b, c, x, pose, 'over')}
        </g>
      </g>
    </g>
  );
}

/** Filters used by the hand-made direction; render once per SVG. */
export function ConceptDefs() {
  return (
    <defs>
      <filter id="cc-rough" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
        <feDisplacementMap in="SourceGraphic" scale={0.9} />
      </filter>
      <filter id="cc-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves={2} seed={8} result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0 0.1  0 0 0 0.22 0" result="g" />
        <feComposite in="g" in2="SourceGraphic" operator="in" result="gi" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="gi" />
        </feMerge>
      </filter>
    </defs>
  );
}
