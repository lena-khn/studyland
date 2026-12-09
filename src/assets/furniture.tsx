/**
 * Original StudyLand furniture & decoration illustrations, drawn procedurally
 * with the shared isometric primitives. Each renderer draws the item at its
 * footprint origin (tile 0,0 = back corner, z=0 = floor) in default rotation.
 *
 * Art direction (docs/ASSET_STYLE_GUIDE.md): soft rounded silhouettes, tinted
 * outlines (`tol`), one highlight per surface, contact shadows and at least one
 * small storytelling detail per item. Prefer a few well-shaped paths over many
 * tiny elements — scenes can hold hundreds of these.
 *
 * To replace an asset with a hand-drawn PNG/SVG later, register an entry in
 * IMAGE_OVERRIDES (see ./registry.tsx) — the renderer is chosen per item id.
 */
import type { ReactElement } from 'react';
import { Ball, Box, Cyl, FaceX, FaceY, Shadow, Top, iso, pts, shade, tol } from './draw';
import { SPRITE_FURNITURE } from './spriteItems';
import { PLUS_FURNITURE } from './plusFurniture';
import { Bloom, BookStack, Glow, I, Leg, Mug, OpenBook, PlantPot, Pillow, Seams, SleepyCat, Soft, Sprout, Steam, frondAt, isoPath, leafAt, roundPath, veinAt } from './details';

type R = (c: string) => ReactElement;
const WOOD = '#d9a77c';
const WALNUT = '#b98458';
const BIRCH = '#f1d6b0';
const CREAM = '#fffaf3';
const LINEN = '#fbf3e6';
const METAL = '#d6d6de';
const BRASS = '#e6bf6a';
const LEAF = '#8fc488';
const LEAF2 = '#a8d69c';
const BOOKS = ['#e98aa9', '#8fc1a9', '#f3c86b', '#9fb6e0', '#c7a4e6', '#f2a07b'];
const n1 = (v: number) => v.toFixed(1);

/** Upright books in face space, bottoms on baseline b, starting at u = x. */
function ShelfBooks({ x, b, n, s = 0, h = 14, lean = false }: { x: number; b: number; n: number; s?: number; h?: number; lean?: boolean }) {
  let u = x;
  let bands = '';
  const out: ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    const w = 2.8 + ((i + s) % 3) * 0.7;
    const hh = h - ((i * 7 + s * 3) % 4);
    const c = BOOKS[(i + s) % BOOKS.length];
    out.push(<rect key={i} x={n1(u)} y={n1(b - hh)} width={n1(w)} height={n1(hh)} rx={0.6} fill={c} {...tol(c, 0.6)} strokeWidth={0.5} />);
    bands += `M${n1(u + 0.5)} ${n1(b - hh + 2)} h${n1(w - 1)} M${n1(u + 0.5)} ${n1(b - 3)} h${n1(w - 1)} `;
    u += w + 0.3;
  }
  if (lean) {
    const c = BOOKS[(n + s) % BOOKS.length];
    out.push(<rect key="lean" x={n1(u + 0.5)} y={n1(b - h + 1)} width={3} height={h - 1} rx={0.6} fill={c} {...tol(c, 0.6)} strokeWidth={0.5} transform={`rotate(20 ${n1(u + 0.5)} ${b})`} />);
  }
  out.push(<path key="b" d={bands} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.6} />);
  return <>{out}</>;
}

/** Rounded drawer / door front with a bar pull, in face space. */
function Drawer({ x, y, w, h, c, pull = 'bar' }: { x: number; y: number; w: number; h: number; c: string; pull?: 'bar' | 'knob' | 'none' }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={1.6} fill={shade(c, 0.1)} {...tol(c, 0.65)} strokeWidth={0.8} />
      {pull === 'bar' && <rect x={x + w / 2 - 3} y={y + h / 2 - 0.9} width={6} height={1.8} rx={0.9} fill={BRASS} {...tol(BRASS)} strokeWidth={0.5} />}
      {pull === 'knob' && <circle cx={x + w / 2} cy={y + h / 2} r={1.4} fill={BRASS} {...tol(BRASS)} strokeWidth={0.5} />}
    </g>
  );
}

/** Wicker basket in face space. */
function Basket({ x, b, w, h, c = '#e2bf8c' }: { x: number; b: number; w: number; h: number; c?: string }) {
  let weave = '';
  for (let v = b - h + 3; v < b - 0.5; v += 2.4) weave += `M${n1(x + 0.8)} ${n1(v)} h${n1(w - 1.6)} `;
  return (
    <g>
      <rect x={x} y={b - h} width={w} height={h} rx={1.4} fill={c} {...tol(c)} strokeWidth={0.7} />
      <path d={weave} stroke={shade(c, -0.45)} strokeOpacity={0.35} strokeWidth={0.6} strokeDasharray="1.6 1" />
      <rect x={x + w / 2 - 2} y={b - h + 1.2} width={4} height={1.6} rx={0.8} fill={shade(c, -0.3)} />
    </g>
  );
}

/** Pencil cup with pencils. */
function PencilCup({ x, y, z, c = '#f5b9cc' }: { x: number; y: number; z: number; c?: string }) {
  const [sx, sy] = iso(x, y, z + 8);
  return (
    <g>
      <path d={`M${n1(sx - 1.5)},${n1(sy + 1)} l-2.4,-8 M${n1(sx + 0.5)},${n1(sy)} l1,-9 M${n1(sx + 2)},${n1(sy + 1)} l3,-6.5`} stroke="#f3c86b" strokeWidth={1.6} strokeLinecap="round" />
      <path d={`M${n1(sx - 3.9)},${n1(sy - 7)} l0.6,-1.2 M${n1(sx + 1.5)},${n1(sy - 9)} l0,-1.2 M${n1(sx + 5)},${n1(sy - 5.5)} l0.7,-1`} stroke="#59483f" strokeWidth={1.2} strokeLinecap="round" />
      <Cyl cx={x} cy={y} z={z} r={0.07} h={8} c={c} top={shade(c, -0.2)} />
    </g>
  );
}

/** Small flowering vase. */
function Posy({ x, y, z, c = '#d8c9f1', f = '#f5b9cc' }: { x: number; y: number; z: number; c?: string; f?: string }) {
  const [sx, sy] = iso(x, y, z + 8);
  return (
    <g>
      <path d={`M${n1(sx)},${n1(sy)} q-3,-5 -5,-9 M${n1(sx)},${n1(sy)} q1,-7 1,-12 M${n1(sx)},${n1(sy)} q4,-4 5,-8`} stroke="#6fae6a" strokeWidth={1} fill="none" />
      <path d={leafAt(sx - 1, sy - 3, 6, 2, -50) + leafAt(sx + 1, sy - 4, 6, 2, 45)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
      <Cyl cx={x} cy={y} z={z} r={0.06} h={8} c={c} />
      <Bloom sx={sx - 5} sy={sy - 9} c={f} r={2.4} />
      <Bloom sx={sx + 1} sy={sy - 12} c="#fff6e9" r={2.4} />
      <Bloom sx={sx + 5} sy={sy - 8} c={f} r={2.2} />
    </g>
  );
}

/* ───────── desks ───────── */
function deskBase(c: string, extra?: ReactElement) {
  return (
    <g>
      <Shadow cx={1} cy={0.5} r={0.92} />
      <Soft x={0.7} y={0.14} z={12} w={1.16} d={0.05} h={21} c={shade(c, -0.08)} r={1} hl={false} />
      <Leg x={1.88} y={0.2} h={33} c={c} w={3.2} taper={0.7} />
      <Leg x={1.88} y={0.84} h={33} c={c} w={3.2} taper={0.7} />
      <Soft x={0.08} y={0.14} z={0} w={0.62} d={0.74} h={33} c={c} r={2} />
      <FaceY x={0.08} y={0.88} z={33}>
        <Drawer x={2} y={3} w={16} h={8.5} c={c} />
        <Drawer x={2} y={13} w={16} h={8.5} c={c} />
        <Drawer x={2} y={23} w={16} h={8.5} c={c} />
      </FaceY>
      <Soft x={0} y={0.06} z={33} w={2} d={0.88} h={5} c={c} r={2} />
      <Top x={0} y={0.06} z={38}>
        <Seams d="M3 9.5 H61 M3 19 H61" c={c} o={0.22} />
      </Top>
      {extra}
    </g>
  );
}

/* ───────── upholstery helpers ───────── */
function couch(c: string, w: number, opts: { pillows: string[]; extra?: ReactElement }) {
  const base = shade(c, -0.06);
  const seatW = (w - 0.36) / Math.max(1, Math.round(w));
  const seats = Array.from({ length: Math.round(w) }).map((_, i) => 0.18 + i * seatW);
  return (
    <g>
      <Shadow cx={w / 2} cy={0.5} r={w / 2 - 0.04} />
      <Leg x={0.14} y={0.86} h={5} c={WALNUT} w={3} />
      <Leg x={w - 0.14} y={0.86} h={5} c={WALNUT} w={3} />
      <Leg x={w - 0.14} y={0.16} h={5} c={WALNUT} w={3} />
      <Soft x={0.08} y={0.12} z={5} w={w - 0.16} d={0.76} h={10} c={base} r={4} />
      <Soft x={0.08} y={0.08} z={15} w={w - 0.16} d={0.22} h={27} c={c} r={7} />
      <Soft x={0.04} y={0.28} z={12} w={0.17} d={0.62} h={17} c={c} r={5} />
      {seats.map((sx, i) => (
        <g key={i}>
          <Soft x={sx + 0.01} y={0.3} z={15} w={seatW - 0.02} d={0.58} h={7} c={shade(c, 0.06)} r={3.5} />
          <FaceY x={sx + 0.01} y={0.88} z={22}>
            <Seams d={`M2 2 H${n1(seatW * 32 - 2.6)}`} c={c} o={0.35} dash="1.6 1.4" />
          </FaceY>
        </g>
      ))}
      {opts.pillows.map((pc, i) => (
        <Pillow key={i} x={seats[i] + seatW / 2 - (i === 0 ? 0.06 : -0.04)} y={0.32} z={31} w={13} h={10} c={pc} tilt={i === 0 ? -12 : 10} />
      ))}
      {opts.extra}
      <Soft x={w - 0.21} y={0.28} z={12} w={0.17} d={0.62} h={17} c={c} r={5} />
      <FaceY x={w - 0.21} y={0.9} z={29}>
        <path d="M2.7 5 a2 2 0 1 1 0.1 0" fill="none" stroke={shade(c, -0.45)} strokeOpacity={0.35} strokeWidth={0.7} />
      </FaceY>
      <FaceY x={0.08} y={0.88} z={15}>
        <Seams d={`M2 1.2 H${n1((w - 0.16) * 32 - 2)}`} c={c} o={0.3} />
      </FaceY>
    </g>
  );
}

/** Knitted throw hanging over a backrest, in face space at the given origin. */
const Throw = ({ c = '#a8dcb6' }: { c?: string }) => (
  <g>
    <path d="M1 0 h11 l-1 14 l-1.2 2 -1.2 -2 -1.2 2 -1.2 -2 -1.2 2 -1.2 -2 -1.2 2 -1.2 -2 Z" fill={c} {...tol(c)} />
    <path d="M3 3 l-0.4 10 M6 3 l-0.3 11 M9 3 l-0.2 10.5" stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} strokeDasharray="1.2 1" />
    <path d="M2 1.5 h8" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} strokeLinecap="round" />
  </g>
);

/* ───────── beds ───────── */
function quilt(c: string, x: number, y: number, z: number, wPx: number, dPx: number) {
  let d = '';
  for (let v = 10; v < dPx - 3; v += 10) d += `M2 ${v} H${wPx - 2} `;
  d += `M${wPx / 2} 2 V${dPx - 2}`;
  return (
    <Top x={x} y={y} z={z}>
      <Seams d={d} c={c} o={0.35} dash="2 1.6" />
    </Top>
  );
}

export const FURNITURE: Record<string, R> = {
  ...SPRITE_FURNITURE,
  ...PLUS_FURNITURE,
  desk: (c) =>
    deskBase(
      c,
      <g>
        <PencilCup x={0.28} y={0.3} z={38} />
        <OpenBook x={0.72} y={0.36} z={38} c="#9fb6e0" />
        <Top x={1.0} y={0.72} z={38.5}>
          <path d="M0 0 l10 -2" stroke="#f3c86b" strokeWidth={1.4} strokeLinecap="round" />
          <path d="M10 -2 l1.6 -0.3" stroke="#59483f" strokeWidth={1.4} strokeLinecap="round" />
        </Top>
        <BookStack x={1.64} y={0.3} z={38} n={3} />
        <Mug x={1.4} y={0.7} z={38} c="#fff6e9" steam />
      </g>,
    ),
  'desk-laptop': (c) =>
    deskBase(
      c,
      <g>
        <Top x={0.18} y={0.56} z={38.4}>
          <rect width={8} height={8} rx={0.8} fill="#ffe5a3" transform="rotate(-8 4 4)" {...tol('#ffe5a3')} strokeWidth={0.6} />
          <path d="M2 3 h4 M2 5 h3" stroke="#b39b5a" strokeWidth={0.6} transform="rotate(-8 4 4)" />
        </Top>
        <Soft x={0.7} y={0.32} z={38} w={0.76} d={0.48} h={1.6} c="#dfe3ea" r={1.4} />
        <Top x={0.74} y={0.36} z={39.7}>
          <path d="M1.5 1.5 H21 M1.5 4 H21 M1.5 6.5 H21" stroke="#aab1bd" strokeWidth={1.4} strokeDasharray="1.6 0.7" />
          <rect x={8} y={9} width={7} height={4.5} rx={0.8} fill="#d3d8e0" />
        </Top>
        <Soft x={0.7} y={0.28} z={39.6} w={0.76} d={0.04} h={17} c="#c9cfd9" r={1.6} hl={false} />
        <FaceY x={0.7} y={0.32} z={56.6}>
          <rect x={2} y={1.8} width={20.3} height={13} rx={1} fill="#d9f0f7" />
          <rect x={4} y={4} width={7} height={8.5} rx={1} fill="#fff" opacity={0.9} />
          <path d="M13 5 h7 M13 7.5 h6 M13 10 h4.5 M5.5 6 h4 M5.5 8 h3" stroke="#8bbfd2" strokeWidth={0.9} strokeLinecap="round" />
          <path d="M3 3 l4 -0.2" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" />
        </FaceY>
        <PlantPot cx={1.72} cy={0.3} z={38} r={0.09} h={7} c="#f4c3a8" shadow={false} />
        <path d={(() => { const [sx, sy] = iso(1.72, 0.3, 45); return leafAt(sx, sy, 7, 2.6, -35) + leafAt(sx, sy, 8, 2.6, 5) + leafAt(sx, sy, 7, 2.6, 40); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.7} />
        <Mug x={1.62} y={0.7} z={38} c="#fbe0ea" steam />
      </g>,
    ),
  'desk-computer': (c) =>
    deskBase(
      c,
      <g>
        <Soft x={0.86} y={0.26} z={38} w={0.32} d={0.2} h={1.6} c="#e6e3dd" r={2} hl={false} />
        <Soft x={0.99} y={0.3} z={39.6} w={0.06} d={0.06} h={8} c="#e6e3dd" r={1} hl={false} />
        <Soft x={0.48} y={0.26} z={46} w={1.06} d={0.06} h={25} c="#f2efe9" r={2.4} />
        <FaceY x={0.48} y={0.32} z={71}>
          <rect x={2} y={2} width={29.9} height={19} rx={1.2} fill="#dff1f7" />
          <circle cx={11} cy={11.5} r={5.6} fill="#fff" />
          <path d="M11 5.9 a5.6 5.6 0 1 1 -5.3 3.8" fill="none" stroke="#ef6f86" strokeWidth={1.6} strokeLinecap="round" />
          <path d="M20 7 h8 M20 10 h6 M20 13 h7 M20 16 h4" stroke="#8bbfd2" strokeWidth={1} strokeLinecap="round" />
          <path d="M3.5 3.5 l5 -0.3" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" />
          <rect x={27} y={-1.4} width={5.5} height={5.5} rx={0.6} fill="#ffe5a3" transform="rotate(10 30 1)" />
        </FaceY>
        <Soft x={0.56} y={0.56} z={38} w={0.86} d={0.2} h={1.8} c="#fbfbfb" r={1.2} />
        <Top x={0.58} y={0.58} z={39.9}>
          <path d="M1 1.4 H25 M1 3.4 H25" stroke="#c9ccd4" strokeWidth={1.2} strokeDasharray="1.5 0.6" />
        </Top>
        <Top x={1.48} y={0.54} z={38.3}>
          <rect width={10} height={8} rx={2} fill="#f7c6d4" />
        </Top>
        <path d={`M${I(1.6, 0.64, 39.6)} m-2.2,0 a2.2,1.5 0 1 0 4.4,0 a2.2,1.5 0 1 0 -4.4,0`} fill="#fff" {...tol('#d9d9e0')} />
        <PlantPot cx={1.78} cy={0.28} z={38} r={0.1} h={8} c="#fffaf3" shadow={false} band="#9fd3f0" />
        <path d={(() => { const [sx, sy] = iso(1.78, 0.28, 46); return leafAt(sx, sy, 9, 3, -40) + leafAt(sx, sy, 11, 3, -5) + leafAt(sx, sy, 9, 3, 35); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.7} />
        <Mug x={0.26} y={0.66} z={38} c="#bfe6d6" steam />
      </g>,
    ),

  /* ───────── seating ───────── */
  chair: (c) => {
    const cush = '#fbe3ea';
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.36} />
        <Leg x={0.24} y={0.24} h={45} c={c} w={3} taper={0.75} />
        <Leg x={0.76} y={0.24} h={45} c={c} w={3} taper={0.75} />
        <path d={`M${I(0.37, 0.22, 22)} V${n1(iso(0.37, 0.22, 36)[1])} M${I(0.5, 0.22, 22)} V${n1(iso(0.5, 0.22, 36)[1])} M${I(0.63, 0.22, 22)} V${n1(iso(0.63, 0.22, 36)[1])}`} stroke={shade(c, -0.12)} strokeWidth={1.8} strokeLinecap="round" />
        <Soft x={0.2} y={0.19} z={35} w={0.6} d={0.07} h={10} c={c} r={3.5} />
        <FaceY x={0.2} y={0.26} z={45}>
          <path d="M9.6 4 q-1.4 -1.6 -2.6 0 q-0.8 1.4 2.6 3.6 q3.4 -2.2 2.6 -3.6 q-1.2 -1.6 -2.6 0 Z" fill={shade(c, -0.35)} />
        </FaceY>
        <Leg x={0.24} y={0.78} h={18} c={c} w={3} taper={0.75} />
        <Leg x={0.76} y={0.78} h={18} c={c} w={3} taper={0.75} />
        <path d={isoPath([[0.24, 0.78, 6], [0.76, 0.78, 6]])} stroke={shade(c, -0.15)} strokeWidth={1.6} strokeLinecap="round" />
        <Soft x={0.2} y={0.22} z={18} w={0.6} d={0.6} h={4} c={c} r={2} />
        <Soft x={0.26} y={0.28} z={22} w={0.5} d={0.48} h={3} c={cush} r={3} />
        <Top x={0.26} y={0.28} z={25}>
          <Seams d="M2 2 H14 V13.4 H2 Z" c={cush} o={0.45} dash="1.4 1.2" />
        </Top>
        <path d={`M${I(0.3, 0.76, 23)} q-1,4 -2.4,5 M${I(0.3, 0.76, 23)} q1,4 0.4,5.4`} stroke="#ef9fb8" strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <FaceY x={0.6} y={0.27} z={44}>
          <path d="M0 0 h3.4 v13 h-3.4 Z" fill="#a8dcb6" {...tol('#a8dcb6')} />
          <path d="M0 3 h3.4 M0 6 h3.4 M0 9 h3.4" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
          <path d="M0.4 13 v1.6 M1.7 13 v2 M3 13 v1.6" stroke="#7fbf95" strokeWidth={0.6} />
        </FaceY>
      </g>
    );
  },
  armchair: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.46} />
      <Leg x={0.84} y={0.18} h={5} c={WALNUT} w={3} />
      <Leg x={0.18} y={0.84} h={5} c={WALNUT} w={3} />
      <Leg x={0.84} y={0.84} h={5} c={WALNUT} w={3} />
      <Soft x={0.12} y={0.14} z={5} w={0.76} d={0.72} h={11} c={shade(c, -0.06)} r={4} />
      <Soft x={0.12} y={0.1} z={16} w={0.76} d={0.2} h={29} c={c} r={7} />
      <FaceY x={0.16} y={0.3} z={44}>
        <Throw />
      </FaceY>
      <Soft x={0.08} y={0.28} z={13} w={0.18} d={0.6} h={17} c={c} r={5} />
      <Soft x={0.26} y={0.3} z={16} w={0.48} d={0.56} h={7} c={shade(c, 0.06)} r={3.5} />
      <FaceY x={0.26} y={0.86} z={23}>
        <Seams d="M2 2 H13.4" c={c} o={0.35} dash="1.6 1.4" />
      </FaceY>
      <Pillow x={0.56} y={0.3} z={31} w={13} h={10} c="#fff0e0" tilt={10} />
      <Soft x={0.74} y={0.28} z={13} w={0.18} d={0.6} h={17} c={c} r={5} />
      <FaceY x={0.74} y={0.88} z={30}>
        <path d="M2.9 5 a2 2 0 1 1 0.1 0" fill="none" stroke={shade(c, -0.45)} strokeOpacity={0.35} strokeWidth={0.7} />
      </FaceY>
      <FaceY x={0.12} y={0.86} z={16}>
        <Seams d="M2 1.2 H22.3" c={c} o={0.3} />
      </FaceY>
    </g>
  ),
  sofa: (c) =>
    couch(c, 2, {
      pillows: ['#ffe5a3', '#fff6e9'],
      extra: (
        <g>
          <OpenBook x={1.15} y={0.5} z={22} c="#e98aa9" />
          <Soft x={0.3} y={0.56} z={22} w={0.42} d={0.26} h={3.5} c="#a8dcb6" r={2} />
          <Top x={0.3} y={0.56} z={25.5}>
            <Seams d="M2 2.6 H11.4 M2 5.6 H11.4" c="#a8dcb6" o={0.4} dash="1.2 1" />
          </Top>
        </g>
      ),
    }),
  loveseat: (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.92} />
      {[
        [0.16, 0.84],
        [1.84, 0.84],
        [1.84, 0.18],
      ].map(([x, y], i) => (
        <g key={i}>
          <Leg x={x} y={y} h={9} c={WALNUT} w={3.2} taper={0.55} />
          <circle cx={iso(x, y, 0)[0]} cy={iso(x, y, 0)[1]} r={1.3} fill={BRASS} />
        </g>
      ))}
      <Soft x={0.1} y={0.14} z={9} w={1.8} d={0.72} h={9} c={shade(c, -0.06)} r={4} />
      <FaceY x={0.1} y={0.12} z={52}>
        <path d="M0 16 V12 Q0 4 8 4 Q12 0 18 2 Q28 -3 28.8 -3 Q29.6 -3 39.6 2 Q45.6 0 49.6 4 Q57.6 4 57.6 12 V43 H0 Z" fill={c} {...tol(c)} />
        <path d="M6 9 Q14 2 24 3" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <path d="M14 14 l0.1 0 M28.8 12 l0.1 0 M43.6 14 l0.1 0 M21 24 l0.1 0 M36.6 24 l0.1 0" stroke={shade(c, -0.4)} strokeWidth={1.8} strokeLinecap="round" />
        <Seams d="M14 14 L21 24 L28.8 12 L36.6 24 L43.6 14" c={c} o={0.25} />
      </FaceY>
      <Soft x={0.06} y={0.18} z={14} w={0.18} d={0.7} h={16} c={c} r={6} />
      <Soft x={0.24} y={0.24} z={18} w={1.52} d={0.62} h={7} c={shade(c, 0.06)} r={3.5} />
      <FaceY x={0.24} y={0.86} z={25}>
        <Seams d="M2 2 H46.6 M24.3 1 V6" c={c} o={0.35} dash="1.6 1.4" />
      </FaceY>
      {(() => {
        const [sx, sy] = iso(0.32, 0.5, 30);
        return (
          <g>
            <ellipse cx={sx} cy={sy} rx={4.5} ry={6.5} fill={LINEN} {...tol(LINEN)} transform={`rotate(-30 ${sx} ${sy})`} />
            <path d={`M${n1(sx - 2)} ${n1(sy - 4)} q2 4 0 8`} stroke={shade(c, -0.2)} strokeWidth={1} fill="none" />
          </g>
        );
      })()}
      <Pillow x={1.2} y={0.32} z={33} w={11} h={10} c="#fff0e0" tilt={12} />
      <Mug x={1.5} y={0.6} z={25} c="#fff6e9" steam />
      <Soft x={1.76} y={0.18} z={14} w={0.18} d={0.7} h={16} c={c} r={6} />
    </g>
  ),
  bench: (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.86} />
      {[
        [0.14, 0.28],
        [1.86, 0.28],
        [0.14, 0.72],
        [1.86, 0.72],
      ].map(([x, y], i) => (
        <Leg key={i} x={x} y={y} h={15} c={WOOD} w={3} taper={0.7} />
      ))}
      <Soft x={0.16} y={0.32} z={4} w={1.68} d={0.38} h={2} c={WOOD} r={1} hl={false} />
      <path d={`M${I(0.5, 0.52, 6)} m-4,0 q0,-3 3,-3 h3 q1,3 -1,3 Z M${I(0.62, 0.56, 6)} m-4,0 q0,-3 3,-3 h3 q1,3 -1,3 Z`} fill="#f2a07b" {...tol('#f2a07b')} strokeWidth={0.7} />
      <Soft x={1.3} y={0.38} z={6} w={0.3} d={0.24} h={7} c="#e2bf8c" r={2} />
      <Soft x={0.1} y={0.26} z={15} w={1.8} d={0.48} h={4} c={WOOD} r={2} />
      <Soft x={0.12} y={0.27} z={19} w={1.76} d={0.46} h={5} c={c} r={3} />
      <Top x={0.12} y={0.27} z={24}>
        <path d="M14 7.4 h0.1 M28 7.4 h0.1 M42 7.4 h0.1" stroke={shade(c, -0.4)} strokeWidth={1.6} strokeLinecap="round" />
      </Top>
      <FaceY x={0.12} y={0.73} z={24}>
        <Seams d="M2 1.6 H54" c={c} o={0.35} dash="1.6 1.4" />
      </FaceY>
      <Pillow x={0.4} y={0.42} z={29} w={10} h={8} c={LINEN} tilt={-8} />
    </g>
  ),
  beanbag: (c) => {
    const [sx, sy] = iso(0.5, 0.55, 0);
    const P = (dx: number, dy: number) => `${n1(sx + dx)},${n1(sy + dy)}`;
    return (
      <g>
        <Shadow cx={0.5} cy={0.55} r={0.44} />
        <path d={`M${P(-21, 6)} C${P(-26, -10)} ${P(-14, -31)} ${P(2, -29)} C${P(18, -28)} ${P(25, -11)} ${P(21, 5)} C${P(17, 13)} ${P(-17, 14)} ${P(-21, 6)} Z`} fill={c} {...tol(c)} />
        <path d={`M${P(4, -28)} C${P(18, -26)} ${P(25, -11)} ${P(21, 5)} C${P(18, 11)} ${P(6, 12)} ${P(0, 12)} C${P(10, 4)} ${P(12, -14)} ${P(4, -28)} Z`} fill={shade(c, -0.14)} opacity={0.7} />
        <path d={`M${P(-11, -15)} C${P(-6, -21)} ${P(8, -21)} ${P(12, -14)} C${P(6, -10)} ${P(-6, -10)} ${P(-11, -15)} Z`} fill={shade(c, -0.08)} />
        <Seams d={`M${P(-19, 2)} C${P(-12, 8)} ${P(10, 8)} ${P(19, 1)} M${P(-2, -10)} C${P(-3, -2)} ${P(-1, 6)} ${P(0, 11)}`} c={c} o={0.35} dash="1.6 1.4" />
        <path d={`M${P(-19, -6)} C${P(-18, -16)} ${P(-11, -24)} ${P(-3, -26)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <g transform={`translate(${P(-1, -18)}) rotate(-14)`}>
          <path d="M-6 -1.5 Q-3 -3 0 -1.5 Q3 -3 6 -1.5 L6 2 Q3 0.6 0 2 Q-3 0.6 -6 2 Z" fill="#fffaf0" {...tol('#e98aa9')} strokeWidth={0.8} />
          <path d="M0 -1.5 V2" stroke="#e98aa9" strokeWidth={0.8} />
        </g>
      </g>
    );
  },
  'pet-bed': (c) => {
    const [bx, by] = iso(0.5, 0.5, 9);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.4} />
        <Cyl cx={0.5} cy={0.5} z={0} r={0.37} h={9} c={c} />
        <ellipse cx={bx} cy={by + 0.6} rx={0.26 * 45} ry={0.26 * 22.6} fill={LINEN} {...tol(LINEN)} />
        <path d={`M${n1(bx - 11.5)},${n1(by + 0.6)} a11.5,5.8 0 0 0 23,0`} fill="none" stroke={shade(c, 0.25)} strokeWidth={3} strokeLinecap="round" />
        <path d={`M${n1(bx - 14)},${n1(by - 2)} a16,8 0 0 1 12,-6`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <FaceY x={0.42} y={0.87} z={6}>
          <path d="M3 4 a1.4 1.4 0 1 1 0.1 0 M1 2 a0.7 0.7 0 1 1 0.1 0 M3 1 a0.7 0.7 0 1 1 0.1 0 M5 2 a0.7 0.7 0 1 1 0.1 0" fill={shade(c, -0.25)} />
        </FaceY>
        <path d={`M${n1(bx - 4)},${n1(by + 1)} h6 m-6,0 a1.2,1.2 0 1 1 -1,-1.6 a1.2,1.2 0 1 1 1,-0.4 M${n1(bx + 2)},${n1(by + 1)} a1.2,1.2 0 1 0 1,-1.6 a1.2,1.2 0 1 0 -1,-0.4`} fill="#fff6e9" stroke="#c9a46a" strokeWidth={0.8} strokeLinecap="round" />
        <circle cx={bx + 6} cy={by + 4} r={3} fill="#c6b3f2" {...tol('#c6b3f2')} />
        <path d={`M${n1(bx + 3.6)},${n1(by + 3)} q2.4,2 4.8,0 M${n1(bx + 4.4)},${n1(by + 5.6)} q2,-2.6 3.4,-4`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.6} fill="none" />
      </g>
    );
  },
  'cat-tree': (c) => {
    const rope = '#e7cfa5';
    const wrap = (cx: number, cy: number, z0: number, z1: number) => {
      let d = '';
      for (let z = z0 + 3; z < z1 - 1; z += 3) {
        const [sx, sy] = iso(cx, cy, z);
        d += `M${n1(sx - 4)},${n1(sy)} q4,2.4 8,0 `;
      }
      return d;
    };
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.42} />
        <Soft x={0.08} y={0.08} z={0} w={0.84} d={0.84} h={6} c={c} r={3} />
        <Cyl cx={0.4} cy={0.42} z={6} r={0.09} h={58} c={rope} />
        <path d={wrap(0.4, 0.42, 6, 64)} stroke={shade(rope, -0.4)} strokeOpacity={0.4} strokeWidth={0.7} fill="none" />
        <Cyl cx={0.7} cy={0.68} z={6} r={0.08} h={26} c={rope} />
        <path d={wrap(0.7, 0.68, 6, 32)} stroke={shade(rope, -0.4)} strokeOpacity={0.4} strokeWidth={0.7} fill="none" />
        <Soft x={0.46} y={0.42} z={32} w={0.48} d={0.48} h={5} c={c} r={3} />
        <path d={`M${I(0.9, 0.86, 32)} v10`} stroke="#c9a46a" strokeWidth={0.8} />
        <circle cx={iso(0.9, 0.86, 32)[0]} cy={iso(0.9, 0.86, 32)[1] + 12} r={2.6} fill="#f7a7bf" {...tol('#f7a7bf')} />
        <Cyl cx={0.4} cy={0.42} z={64} r={0.3} h={7} c={c} />
        <ellipse cx={iso(0.4, 0.42, 71)[0]} cy={iso(0.4, 0.42, 71)[1] + 0.5} rx={10} ry={5} fill={shade(c, -0.15)} />
        <path d={`M${n1(iso(0.4, 0.42, 71)[0] - 13)},${n1(iso(0.4, 0.42, 71)[1] - 1)} a14,7 0 0 1 10,-5`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <FaceY x={0.12} y={0.92} z={4.4}>
          <path d="M4 2 a1 1 0 1 1 0.1 0 M7 1.2 a1 1 0 1 1 0.1 0" fill={shade(c, -0.3)} />
        </FaceY>
      </g>
    );
  },

  /* ───────── beds ───────── */
  bed: (c) => (
    <g>
      <Shadow cx={0.5} cy={1} r={0.86} />
      <Soft x={0.04} y={0.02} z={0} w={0.92} d={0.1} h={40} c={WOOD} r={2} />
      <FaceY x={0.04} y={0.12} z={40}>
        <path d="M0.4 0.5 Q14.7 -10 29 0.5 Z" fill={shade(WOOD, 0.06)} {...tol(WOOD)} />
        <rect x={4} y={4} width={21.4} height={20} rx={2} fill={shade(WOOD, 0.1)} {...tol(WOOD, 0.5)} />
        <Seams d="M9.4 5 V23 M14.7 5 V23 M20 5 V23" c={WOOD} o={0.25} />
        <path d="M5 -1.2 Q14.7 -7.6 24 -1.6" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
      </FaceY>
      <Leg x={0.92} y={0.12} h={5} c={WOOD} w={3} />
      <Soft x={0.04} y={0.1} z={4} w={0.92} d={1.86} h={9} c={WOOD} r={2} />
      <Soft x={0.07} y={0.12} z={13} w={0.86} d={1.8} h={8} c={CREAM} r={3} />
      <Pillow x={0.5} y={0.34} z={25} w={20} h={9} c="#fff6ee" tilt={26} />
      <Soft x={0.05} y={0.7} z={13} w={0.9} d={1.24} h={11} c={c} r={4} />
      <Soft x={0.05} y={0.66} z={22.5} w={0.9} d={0.2} h={2.5} c={shade(c, 0.4)} r={2} />
      {quilt(c, 0.05, 0.86, 24, 28.8, 34)}
      <OpenBook x={0.36} y={1.24} z={24} c="#f3c86b" />
      <Soft x={0.04} y={1.9} z={0} w={0.92} d={0.08} h={22} c={WOOD} r={2} />
      <FaceY x={0.04} y={1.98} z={22}>
        <Seams d="M3 4 H26.4" c={WOOD} o={0.3} />
      </FaceY>
    </g>
  ),
  'bed-canopy': (c) => {
    const post = '#f6e3c6';
    const drape = (x: number, y: number, s: number) => {
      const [tx, ty] = iso(x, y, 84);
      const [mx, my] = iso(x, y, 48);
      const [bx, by] = iso(x, y, 16);
      return `M${n1(tx)},${n1(ty)} L${n1(tx + s * 7)},${n1(ty + 3)} Q${n1(mx + s * 2)},${n1(my - 10)} ${n1(mx + s * 1.5)},${n1(my)} Q${n1(mx + s * 8)},${n1(by - 10)} ${n1(bx + s * 7)},${n1(by)} L${n1(bx - s * 1)},${n1(by)} Q${n1(mx - s * 2)},${n1(my + 10)} ${n1(mx - s * 0.5)},${n1(my)} Q${n1(tx - s * 1)},${n1(ty + 18)} ${n1(tx)},${n1(ty)} Z`;
    };
    const ties = (pp: Array<[number, number]>) => pp.map(([x, y]) => `M${I(x, y, 48)} m-2.4,0 a2.4,1.6 0 1 0 4.8,0 a2.4,1.6 0 1 0 -4.8,0`).join(' ');
    return (
      <g>
        <Shadow cx={1} cy={1} r={1.12} />
        <Cyl cx={0.08} cy={0.08} z={0} r={0.045} h={88} c={post} />
        <Cyl cx={1.92} cy={0.08} z={0} r={0.045} h={88} c={post} />
        <Cyl cx={0.08} cy={1.92} z={0} r={0.045} h={88} c={post} />
        <Soft x={0.1} y={0.04} z={0} w={1.8} d={0.1} h={46} c={shade(c, 0.25)} r={3} />
        <FaceY x={0.1} y={0.14} z={46}>
          <path d="M0.5 0.5 Q28.8 -12 57.1 0.5 Z" fill={shade(c, 0.3)} {...tol(c)} />
          <path d="M14 10 h0.1 M28.8 8 h0.1 M43.6 10 h0.1 M21 18 h0.1 M36.6 18 h0.1" stroke={shade(c, -0.3)} strokeWidth={1.8} strokeLinecap="round" />
          <Seams d="M14 10 L21 18 L28.8 8 L36.6 18 L43.6 10" c={c} o={0.22} />
        </FaceY>
        <Soft x={0.1} y={0.14} z={4} w={1.8} d={1.78} h={10} c={post} r={2} />
        <Soft x={0.13} y={0.16} z={14} w={1.74} d={1.72} h={8} c={CREAM} r={3} />
        <Pillow x={0.62} y={0.36} z={26} w={18} h={10} c="#fff6ee" tilt={26} />
        <Pillow x={1.4} y={0.36} z={26} w={18} h={10} c="#fff6ee" tilt={26} />
        <path d={`M${I(1.02, 0.56, 30)} q-1.8,-2.4 -3.6,0 q-1.1,2 3.6,5 q4.7,-3 3.6,-5 q-1.8,-2.4 -3.6,0 Z`} fill={shade(c, -0.08)} {...tol(c)} />
        <Soft x={0.11} y={0.78} z={14} w={1.78} d={1.14} h={11} c={c} r={4} />
        <Soft x={0.11} y={0.74} z={23.5} w={1.78} d={0.2} h={2.5} c={shade(c, 0.45)} r={2} />
        {quilt(c, 0.11, 0.94, 25, 57, 31)}
        <OpenBook x={1.2} y={1.3} z={25} c="#9fb6e0" />
        <path d={drape(0.08, 1.92, -1) + drape(1.92, 0.08, 1)} fill={shade(c, 0.35)} {...tol(c)} />
        <path d={ties([[0.08, 1.92], [1.92, 0.08]])} fill={BRASS} />
        <Soft x={0.03} y={0.03} z={86} w={1.94} d={1.94} h={5} c={shade(c, 0.1)} top={shade(c, 0.35)} r={2} />
        <FaceY x={0.03} y={1.97} z={86}>
          <path d="M0 0 V5 q7.8 9 15.5 0 q7.8 9 15.5 0 q7.8 9 15.5 0 q7.8 9 15.6 0 V0 Z" fill={shade(c, 0.25)} {...tol(c)} />
        </FaceY>
        <FaceX x={1.97} y={1.97} z={86}>
          <path d="M0 0 V5 q7.8 9 15.5 0 q7.8 9 15.5 0 q7.8 9 15.5 0 q7.8 9 15.6 0 V0 Z" fill={shade(c, 0.12)} {...tol(c)} />
        </FaceX>
        <Cyl cx={1.92} cy={1.92} z={0} r={0.045} h={88} c={post} />
        <path d={drape(1.92, 1.92, 1)} fill={shade(c, 0.35)} {...tol(c)} />
        <path d={ties([[1.92, 1.92]])} fill={BRASS} />
        <Ball cx={1.92} cy={1.92} z={93} r={2.6} c={BRASS} />
      </g>
    );
  },

  /* ───────── storage ───────── */
  bookshelf: (c) => {
    const rec = shade(c, -0.34);
    return (
      <g>
        <Shadow cx={0.5} cy={0.36} r={0.44} />
        <Soft x={0.08} y={0.13} z={0} w={0.84} d={0.42} h={3} c={shade(c, -0.2)} r={1} hl={false} />
        <Soft x={0.05} y={0.1} z={3} w={0.9} d={0.45} h={87} c={c} r={2} />
        <FaceY x={0.05} y={0.55} z={90}>
          {[6, 28, 50, 72].map((v) => (
            <g key={v}>
              <rect x={2.4} y={v} width={24} height={v === 72 ? 15 : 19} rx={1} fill={rec} />
              <rect x={2.4} y={v} width={24} height={2.4} fill="#2f2020" opacity={0.16} />
            </g>
          ))}
          <ShelfBooks x={3.2} b={25} n={4} s={0} h={15} lean />
          <path d="M20.5 25 h4.6 l-0.6 -4.4 h-3.4 Z" fill="#e8a27f" {...tol('#e8a27f')} strokeWidth={0.6} />
          <path d={leafAt(22.8, 20.6, 6, 2.2, -25) + leafAt(22.8, 20.6, 7, 2.2, 20)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.5} />
          <rect x={3.6} y={38} width={8} height={9} rx={0.8} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
          <rect x={5} y={39.4} width={5.2} height={6.2} fill="#cfeaf5" />
          <path d="M5 45.6 l2.2 -3 1.6 1.6 1.4 -1.6 V45.6 Z" fill="#8fcf86" />
          <rect x={13} y={44} width={12} height={3} rx={0.6} fill="#9fb6e0" {...tol('#9fb6e0', 0.6)} strokeWidth={0.5} />
          <rect x={14} y={41} width={10} height={3} rx={0.6} fill="#f3c86b" {...tol('#f3c86b', 0.6)} strokeWidth={0.5} />
          <ShelfBooks x={3.2} b={69} n={6} s={3} h={16} />
          <Basket x={3.4} b={87} w={10.4} h={9} />
          <Basket x={14.6} b={87} w={10.4} h={9} c="#d8b383" />
        </FaceY>
        <Soft x={0.02} y={0.07} z={90} w={0.96} d={0.51} h={4} c={shade(c, 0.06)} r={2} />
        <PlantPot cx={0.68} cy={0.32} z={94} r={0.1} h={7} c="#fffaf3" shadow={false} band="#f7a7bf" />
        <path d={(() => { const [sx, sy] = iso(0.68, 0.32, 101); return leafAt(sx, sy, 6, 2.4, -60) + leafAt(sx, sy, 7, 2.4, -10) + leafAt(sx, sy, 6, 2.4, 40) + leafAt(sx + 5, sy + 6, 5, 2, 120) + leafAt(sx + 6, sy + 13, 5, 2, 150) + leafAt(sx + 6, sy + 19, 4.5, 1.8, 200); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
        <path d={`M${I(0.68, 0.32, 101)} q6,4 5,10 q0,6 1,12`} stroke="#6fae6a" strokeWidth={0.8} fill="none" />
      </g>
    );
  },
  'bookcase-low': (c) => {
    const rec = shade(c, -0.34);
    return (
      <g>
        <Shadow cx={1} cy={0.42} r={0.9} />
        <Soft x={0.08} y={0.18} z={0} w={1.84} d={0.5} h={3} c={shade(c, -0.2)} r={1} hl={false} />
        <Soft x={0.05} y={0.15} z={3} w={1.9} d={0.55} h={35} c={c} r={2} />
        <FaceY x={0.05} y={0.7} z={38}>
          {[
            [2.4, 3],
            [31, 3],
            [2.4, 19],
            [31, 19],
          ].map(([u, v]) => (
            <g key={`${u}${v}`}>
              <rect x={u} y={v} width={27.4} height={14} rx={1} fill={rec} />
              <rect x={u} y={v} width={27.4} height={2} fill="#2f2020" opacity={0.16} />
            </g>
          ))}
          <ShelfBooks x={3.2} b={17} n={6} s={1} h={12} lean />
          <Basket x={33} b={17} w={22} h={9} />
          <Basket x={3.6} b={33} w={16} h={9} c="#d8b383" />
          <ShelfBooks x={32} b={33} n={5} s={4} h={12} />
          <path d="M51 33 a3 3 0 1 1 0.1 0 Z" fill="#9fd3f0" {...tol('#9fd3f0')} strokeWidth={0.6} />
        </FaceY>
        <Soft x={0.03} y={0.13} z={38} w={1.94} d={0.59} h={3} c={shade(c, 0.06)} r={2} />
        <SleepyCat x={0.62} y={0.44} z={41} c="#f2b37b" />
        <FaceY x={1.08} y={0.3} z={52}>
          <rect width={9} height={11} rx={0.8} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
          <rect x={1.4} y={1.4} width={6.2} height={8.2} fill="#fde0e8" />
          <circle cx={4.5} cy={4.6} r={1.6} fill="#f2b37b" />
          <path d="M2 9.6 q2.5 -4 5 0" fill="#9fb6e0" />
        </FaceY>
        <PlantPot cx={1.66} cy={0.42} z={41} r={0.12} h={8} shadow={false} />
        <path d={(() => { const [sx, sy] = iso(1.66, 0.42, 49); return leafAt(sx, sy, 9, 3.4, -45) + leafAt(sx, sy, 11, 3.4, -8) + leafAt(sx, sy, 9, 3.4, 30) + leafAt(sx, sy, 7, 3, 70); })()} fill={LEAF2} {...tol(LEAF2)} strokeWidth={0.7} />
        <path d={(() => { const [sx, sy] = iso(1.66, 0.42, 49); return veinAt(sx, sy, 9, -45) + veinAt(sx, sy, 11, -8) + veinAt(sx, sy, 9, 30); })()} stroke={shade(LEAF2, -0.4)} strokeOpacity={0.45} strokeWidth={0.6} />
      </g>
    );
  },
  wardrobe: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.4} r={0.48} />
      <Leg x={0.1} y={0.66} h={5} c={WALNUT} w={3} />
      <Leg x={0.9} y={0.66} h={5} c={WALNUT} w={3} />
      <Leg x={0.9} y={0.14} h={5} c={WALNUT} w={3} />
      <Soft x={0.05} y={0.1} z={5} w={0.9} d={0.6} h={92} c={c} r={2.5} />
      <FaceY x={0.05} y={0.7} z={97}>
        <rect x={1.6} y={4} width={12.4} height={70} rx={2} fill={shade(c, 0.08)} {...tol(c, 0.65)} strokeWidth={0.8} />
        <rect x={14.8} y={4} width={12.4} height={70} rx={2} fill={shade(c, 0.08)} {...tol(c, 0.65)} strokeWidth={0.8} />
        <path d="M4 34 V14 a3.8 3.8 0 0 1 7.6 0 V34 Z M17.2 34 V14 a3.8 3.8 0 0 1 7.6 0 V34 Z M4 68 V40 H11.6 V68 Z M17.2 68 V40 H24.8 V68 Z" fill="none" {...tol(c, 0.45)} strokeWidth={0.7} />
        <path d="M14.4 46 q-1.4 6 0.6 12 q1 4 -1 8 h3 q1.4 -4 0 -8 q-1.4 -6 0.4 -12 Z" fill="#a8dcb6" {...tol('#a8dcb6')} strokeWidth={0.7} />
        <path d="M14 52 h3 M14.4 58 h3" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
        <circle cx={12.2} cy={40} r={1.3} fill={BRASS} />
        <circle cx={16.6} cy={40} r={1.3} fill={BRASS} />
        <Drawer x={1.6} y={76.5} w={25.6} h={12} c={c} />
        <path d="M3.4 8 V30" stroke="#fff" strokeOpacity={0.5} strokeWidth={1} strokeLinecap="round" />
      </FaceY>
      <Soft x={0.02} y={0.07} z={97} w={0.96} d={0.66} h={5} c={shade(c, 0.08)} r={2} />
      <Cyl cx={0.38} cy={0.36} z={102} r={0.18} h={9} c="#fbe0ea" top="#fdf0f4" />
      <path d={`M${I(0.38, 0.36, 111)} m-6,3 q6,3 12,-1`} stroke="#ef6f86" strokeWidth={1.2} fill="none" />
      <path d={`M${I(0.38, 0.36, 111)} m0,1 q-4,-3 -3,0.6 q1.5,1.6 3,-0.6 q4,-3 3,0.6 q-1.5,1.6 -3,-0.6 Z`} fill="#ef6f86" />
    </g>
  ),
  dresser: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.42} r={0.46} />
      <Leg x={0.1} y={0.66} h={6} c={c} w={3} taper={0.6} />
      <Leg x={0.9} y={0.66} h={6} c={c} w={3} taper={0.6} />
      <Leg x={0.9} y={0.18} h={6} c={c} w={3} taper={0.6} />
      <Soft x={0.06} y={0.15} z={6} w={0.88} d={0.55} h={30} c={c} r={2.5} />
      <FaceY x={0.06} y={0.7} z={36}>
        <Drawer x={2} y={2.5} w={24.2} h={8} c={c} />
        <Drawer x={2} y={11.5} w={24.2} h={8} c={c} />
        <Drawer x={2} y={20.5} w={24.2} h={8} c={c} />
      </FaceY>
      <Soft x={0.03} y={0.13} z={36} w={0.94} d={0.59} h={3} c={shade(c, 0.05)} r={2} />
      <FaceY x={0.18} y={0.28} z={74}>
        <path d="M4 35 l-2 4 M16 35 l2 4" stroke={WALNUT} strokeWidth={1.4} strokeLinecap="round" />
        <ellipse cx={10} cy={18} rx={9} ry={16} fill={BRASS} {...tol(BRASS)} />
        <ellipse cx={10} cy={18} rx={6.8} ry={13.4} fill="#dcf0f6" />
        <path d="M6 10 l5 -4 M6 15 l3 -2.4" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
      </FaceY>
      <Soft x={0.62} y={0.38} z={39} w={0.2} d={0.16} h={5} c="#c6b3f2" r={1.5} />
      <path d={`M${I(0.62, 0.38, 44)} l2,-5 h${n1(0.2 * 32 * 0.7)} l-2,5`} fill="#d8c9f1" {...tol('#c6b3f2')} strokeWidth={0.7} />
      <path d={`M${I(0.66, 0.54, 44.5)} q2,2 5,1 q2,-0.6 4,1`} stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeDasharray="0.1 1.6" />
      <Cyl cx={0.3} cy={0.55} z={39} r={0.05} h={6} c="#fbe0ea" />
      <Ball cx={0.3} cy={0.55} z={47} r={1.8} c={BRASS} />
    </g>
  ),
  nightstand: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.32} />
      <Leg x={0.28} y={0.72} h={6} c={c} w={2.6} />
      <Leg x={0.72} y={0.72} h={6} c={c} w={2.6} />
      <Leg x={0.72} y={0.28} h={6} c={c} w={2.6} />
      <Soft x={0.24} y={0.24} z={6} w={0.52} d={0.52} h={18} c={c} r={2} />
      <FaceY x={0.24} y={0.76} z={24}>
        <Drawer x={1.6} y={1.6} w={13.4} h={6.4} c={c} pull="knob" />
        <rect x={1.6} y={9.4} width={13.4} height={7} rx={1} fill={shade(c, -0.34)} />
        <rect x={2.6} y={13.2} width={9} height={3.2} rx={0.5} fill="#9fb6e0" {...tol('#9fb6e0', 0.6)} strokeWidth={0.5} />
      </FaceY>
      <Soft x={0.22} y={0.22} z={24} w={0.56} d={0.56} h={2} c={shade(c, 0.05)} r={1.5} />
      <Cyl cx={0.42} cy={0.42} z={26} r={0.08} h={3} c="#f6e3c6" />
      <path d={`M${I(0.42, 0.42, 29)} v-9`} stroke={BRASS} strokeWidth={1.4} />
      {(() => {
        const [sx, sy] = iso(0.42, 0.42, 38);
        return (
          <g>
            <Glow sx={sx} sy={sy + 4} rx={13} ry={9} />
            <path d={`M${n1(sx - 4.5)},${n1(sy - 6)} h9 l3.2,8 q-7.7,2.4 -15.4,0 Z`} fill="#ffe5a3" {...tol('#ffe5a3')} />
            <path d={`M${n1(sx - 3)},${n1(sy - 4.6)} l-1.6,4.6`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} strokeLinecap="round" />
          </g>
        );
      })()}
      <FaceY x={0.56} y={0.66} z={33}>
        <circle cx={3.4} cy={3.6} r={3.4} fill="#f7a7bf" {...tol('#f7a7bf')} />
        <circle cx={3.4} cy={3.6} r={2.3} fill={CREAM} />
        <path d="M3.4 3.6 V2 M3.4 3.6 h1.3" stroke="#59483f" strokeWidth={0.6} />
        <path d="M0.8 0.6 l1 1 M6 0.6 l-1 1 M1.4 7 l-0.6 1 M5.4 7 l0.6 1" stroke="#c97d93" strokeWidth={0.9} strokeLinecap="round" />
      </FaceY>
    </g>
  ),
  'display-cabinet': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.4} r={0.48} />
      <Soft x={0.08} y={0.12} z={0} w={0.84} d={0.56} h={4} c={shade(c, -0.2)} r={1} hl={false} />
      <Soft x={0.05} y={0.1} z={4} w={0.9} d={0.6} h={34} c={c} r={2} />
      <FaceY x={0.05} y={0.7} z={38}>
        <Drawer x={1.6} y={2} w={25.6} h={7} c={c} />
        <Drawer x={1.6} y={10.5} w={12.4} h={21} c={c} pull="knob" />
        <Drawer x={14.8} y={10.5} w={12.4} h={21} c={c} pull="knob" />
      </FaceY>
      <Soft x={0.03} y={0.08} z={38} w={0.94} d={0.64} h={3} c={shade(c, 0.06)} r={2} />
      <Soft x={0.08} y={0.12} z={41} w={0.84} d={0.36} h={52} c={c} r={2} />
      <FaceY x={0.08} y={0.48} z={93}>
        <rect x={1.6} y={2.4} width={23.6} height={46} rx={1.4} fill="#e6f3f6" {...tol(c, 0.6)} />
        <path d="M13.4 2.4 V48.4 M1.6 18 H25.2 M1.6 33 H25.2" stroke={c} strokeWidth={1.4} />
        <path d="M3.6 16.6 a3.6 3.6 0 1 1 0.1 0 M10 16.6 a3.6 3.6 0 1 1 0.1 0 M16.6 16.6 a3.6 3.6 0 1 1 0.1 0" fill="#fffaf3" stroke="#9fb6e0" strokeWidth={0.8} />
        <path d="M2.6 31.6 h5 v-3.4 q-2.5 -1 -5 0 Z M9.4 31.6 h4.4 v-4 h-4.4 Z M16 31.6 h7 v-2 h-7 Z M16.6 29.6 h5.8 v-2 h-5.8 Z" fill="#f7c6d4" {...tol('#ef9fb8', 0.6)} strokeWidth={0.6} />
        <path d="M3 46.8 h6 v-5 q-3 -2.4 -6 0 Z" fill="#fffaf3" stroke="#a8dcb6" strokeWidth={0.8} />
        <path d="M15 46.8 l3 -7 l3 7 Z" fill="#ffe5a3" {...tol('#f2bd4b', 0.6)} strokeWidth={0.6} />
        <path d="M3.4 5 l5 -2 M3.4 8 l2.4 -1" stroke="#fff" strokeWidth={1} strokeLinecap="round" />
        <circle cx={12} cy={26} r={0.9} fill={BRASS} />
        <circle cx={14.8} cy={26} r={0.9} fill={BRASS} />
      </FaceY>
      <Soft x={0.05} y={0.09} z={93} w={0.9} d={0.42} h={4} c={shade(c, 0.08)} r={2} />
      <PlantPot cx={0.7} cy={0.3} z={97} r={0.08} h={6} c="#e8a27f" shadow={false} />
      <path d={(() => { const [sx, sy] = iso(0.7, 0.3, 103); return leafAt(sx, sy, 6, 2.2, -30) + leafAt(sx, sy, 6, 2.2, 30); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
    </g>
  ),
  'coffee-table': (c) => {
    const [px, py] = iso(0.6, 0.56, 21);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.42} />
        <Leg x={0.5} y={0.26} h={17} c={c} w={3} taper={0.6} />
        <Leg x={0.28} y={0.66} h={17} c={c} w={3} taper={0.6} />
        <Leg x={0.72} y={0.66} h={17} c={c} w={3} taper={0.6} />
        <Cyl cx={0.5} cy={0.5} z={14} r={0.3} h={3} c={shade(c, -0.06)} />
        <Cyl cx={0.5} cy={0.5} z={17} r={0.38} h={4} c={c} />
        <path d={`M${n1(iso(0.5, 0.5, 21)[0] - 15)},${n1(iso(0.5, 0.5, 21)[1] - 1)} a17,8.5 0 0 1 12,-6.4`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <ellipse cx={iso(0.36, 0.42, 21)[0]} cy={iso(0.36, 0.42, 21)[1]} rx={5} ry={2.5} fill={CREAM} {...tol('#e7d8c6')} />
        <Mug x={0.36} y={0.42} z={21} c="#fbe0ea" r={0.05} h={5} steam />
        <path d={`M${n1(px - 6)},${n1(py - 2)} a6,6 0 0 1 12,0 q0,4 -6,4.6 q-6,-0.6 -6,-4.6 Z`} fill="#bfe6d6" {...tol('#bfe6d6')} />
        <path d={`M${n1(px + 5.6)},${n1(py - 3)} q4,-1 5,-5`} stroke="#bfe6d6" strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={`M${n1(px - 5.6)},${n1(py - 4)} q-3,-1 -2.6,3 q0.6,2 2.6,2`} stroke="#bfe6d6" strokeWidth={1.4} fill="none" />
        <ellipse cx={px} cy={py - 8} rx={3.4} ry={1.4} fill={shade('#bfe6d6', 0.2)} {...tol('#bfe6d6')} />
        <circle cx={px} cy={py - 9.6} r={1.2} fill={BRASS} />
        <path d={`M${n1(px - 3)},${n1(py - 4)} q2,-2.4 4,-2.6`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" />
        <path d={`M${I(0.46, 0.72, 21.4)} m-2.6,0 a2.6,1.3 0 1 0 5.2,0 a2.6,1.3 0 1 0 -5.2,0 M${I(0.56, 0.74, 21.4)} m-2.4,0 a2.4,1.2 0 1 0 4.8,0 a2.4,1.2 0 1 0 -4.8,0`} fill="#e0ad7c" {...tol('#e0ad7c')} strokeWidth={0.7} />
      </g>
    );
  },
  'dining-table': (c) => (
    <g>
      <Shadow cx={1} cy={0.5} r={0.92} />
      {[
        [0.14, 0.16],
        [1.86, 0.16],
        [0.14, 0.84],
        [1.86, 0.84],
      ].map(([x, y], i) => (
        <Leg key={i} x={x} y={y} h={28} c={c} w={3.4} taper={0.65} />
      ))}
      <Soft x={0.1} y={0.12} z={23} w={1.8} d={0.76} h={5} c={shade(c, -0.05)} r={1} hl={false} />
      <Soft x={0.04} y={0.06} z={28} w={1.92} d={0.88} h={4} c={c} r={2} />
      <Top x={0.04} y={0.06} z={32}>
        <Seams d="M2 9.4 H59.4 M2 18.8 H59.4" c={c} o={0.22} />
        <rect x={6} y={9} width={50} height={10} rx={1} fill="#fff6e9" />
        <path d="M6 10.4 H56 M6 17.6 H56" stroke="#ef9fb8" strokeWidth={0.8} strokeDasharray="2 1.2" />
      </Top>
      {[0.42, 1.58].map((x) => (
        <g key={x}>
          <path d={`M${I(x, 0.62, 32.3)} m-6,0 a6,3 0 1 0 12,0 a6,3 0 1 0 -12,0`} fill={CREAM} {...tol('#e7d8c6')} />
          <path d={`M${I(x, 0.62, 32.3)} m-3.6,0 a3.6,1.8 0 1 0 7.2,0 a3.6,1.8 0 1 0 -7.2,0`} fill="none" stroke="#9fd3f0" strokeWidth={0.7} />
          <path d={`M${I(x + 0.2, 0.62, 32.4)} l4,2`} stroke="#c9ccd4" strokeWidth={1.1} strokeLinecap="round" />
        </g>
      ))}
      <path d={`M${I(1.62, 0.6, 32.6)} m-1,-1 q1,-2 3,-1.4 q1,1.4 -1,2.6 Z`} fill="#ef6f86" />
      <Posy x={1} y={0.46} z={32} c="#d8c9f1" f="#f7a7bf" />
    </g>
  ),
  piano: (c) => (
    <g>
      <Shadow cx={1} cy={0.48} r={0.92} />
      <Soft x={0.05} y={0.08} z={3} w={1.9} d={0.42} h={69} c={c} r={3} />
      <Soft x={0.08} y={0.1} z={0} w={1.84} d={0.38} h={3} c={shade(c, -0.25)} r={1} hl={false} />
      <FaceY x={0.05} y={0.5} z={72}>
        <rect x={5} y={4} width={50.8} height={20} rx={3} fill="none" {...tol(c, 0.45)} />
        <rect x={5} y={46} width={50.8} height={18} rx={2} fill={shade(c, 0.06)} {...tol(c, 0.45)} />
        <path d="M24 64 v3 M32 64 v3" stroke={BRASS} strokeWidth={1.6} strokeLinecap="round" />
      </FaceY>
      <FaceY x={0.58} y={0.5} z={64}>
        <path d="M0 0 Q6 -1.6 12 0.4 Q18 -1.6 24 0 V15 Q18 13.4 12 15.4 Q6 13.4 0 15 Z" fill="#fffaf0" {...tol('#e7d8c6')} />
        <path d="M1.6 4 H10.4 M1.6 8 H10.4 M1.6 12 H10.4 M13.6 4 H22.4 M13.6 8 H22.4 M13.6 12 H22.4" stroke="#c9b6a4" strokeWidth={0.5} />
        <path d="M3 4 v-2.6 M6 8 v-2.6 M9 4 v-2 M15 8 v-2.6 M19 12 v-2.6" stroke="#59483f" strokeWidth={0.7} />
        <path d="M3 4 a0.9 0.7 0 1 1 0.1 0 M6 8 a0.9 0.7 0 1 1 0.1 0 M15 8 a0.9 0.7 0 1 1 0.1 0 M19 12 a0.9 0.7 0 1 1 0.1 0" fill="#59483f" />
      </FaceY>
      <Leg x={0.14} y={0.76} h={28} c={c} w={3.6} taper={0.55} />
      <Leg x={1.86} y={0.76} h={28} c={c} w={3.6} taper={0.55} />
      <Soft x={0.08} y={0.5} z={28} w={1.84} d={0.3} h={6} c={shade(c, 0.04)} r={2} />
      <Soft x={0.1} y={0.48} z={34} w={1.8} d={0.06} h={5} c={c} r={1} hl={false} />
      <Top x={0.12} y={0.54} z={34.2}>
        <rect x={0} y={0} width={56.6} height={7} fill="#fffdf8" {...tol('#e7d8c6')} />
        <path d={Array.from({ length: 20 }).map((_, i) => `M${n1(2.8 + i * 2.8)} 0 V7`).join(' ')} stroke="#d9cdbf" strokeWidth={0.4} />
        <path d={[1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15, 16, 18, 19].map((i) => `M${n1(i * 2.8 + 0.7)} 0 h1.6 v4 h-1.6 Z`).join(' ')} fill="#4b3a36" />
      </Top>
      <path d={`M${I(0.4, 0.28, 72)} l-3,-12 h6 Z`} fill={WALNUT} {...tol(WALNUT)} />
      <path d={`M${I(0.4, 0.28, 74)} l2.6,-8`} stroke={BRASS} strokeWidth={0.9} />
      <Posy x={1.62} y={0.28} z={72} c="#fffaf3" f="#ef9fb8" />
    </g>
  ),
  'tv-console': (c) => (
    <g>
      <Shadow cx={1} cy={0.46} r={0.92} />
      <Leg x={0.12} y={0.66} h={6} c={WALNUT} w={3} />
      <Leg x={1.88} y={0.66} h={6} c={WALNUT} w={3} />
      <Leg x={1.88} y={0.24} h={6} c={WALNUT} w={3} />
      <Soft x={0.05} y={0.2} z={6} w={1.9} d={0.5} h={17} c={c} r={2.5} />
      <FaceY x={0.05} y={0.7} z={23}>
        <Drawer x={2} y={2} w={18} h={13} c={c} pull="none" />
        <Drawer x={40.8} y={2} w={18} h={13} c={c} pull="none" />
        <Seams d="M4 5 H18 M4 8 H18 M4 11 H18 M42.8 5 H56.8 M42.8 8 H56.8 M42.8 11 H56.8" c={c} o={0.3} />
        <rect x={21.4} y={2} width={18} height={13} rx={1} fill={shade(c, -0.34)} />
        <rect x={23} y={9} width={9} height={6} rx={1.4} fill="#f2efe9" {...tol('#d9d9e0')} strokeWidth={0.6} />
        <circle cx={30} cy={12} r={0.8} fill="#8fcf86" />
        <ShelfBooks x={33} b={15} n={2} s={2} h={10} />
      </FaceY>
      <Soft x={0.03} y={0.18} z={23} w={1.94} d={0.54} h={2} c={shade(c, 0.06)} r={2} />
      <Soft x={0.82} y={0.34} z={25} w={0.36} d={0.18} h={1.5} c="#6e6770" r={1.5} hl={false} />
      <Soft x={0.97} y={0.38} z={26.5} w={0.06} d={0.06} h={8} c="#6e6770" r={1} hl={false} />
      <Soft x={0.3} y={0.36} z={33} w={1.4} d={0.06} h={36} c="#5a5560" r={3} />
      <FaceY x={0.3} y={0.42} z={69}>
        <rect x={2} y={2} width={40.8} height={31} rx={1.6} fill="#a9d6e8" />
        <path d="M2 26 Q10 16 18 22 Q26 12 36 19 Q40 21 42.8 18 V33 H2 Z" fill="#b9d8b5" />
        <path d="M2 29 Q14 24 26 28 Q34 30 42.8 26 V33 H2 Z" fill="#9fcf97" />
        <circle cx={33} cy={9} r={3.4} fill="#ffe5a3" />
        <path d="M7 9 q2 -2 4 0 q2 -1.4 3 0.6 h-7.4 Z" fill="#fff" opacity={0.9} />
        <path d="M4 4 l8 -0.4 M4 6.4 l3 -0.2" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.9} strokeLinecap="round" />
      </FaceY>
      <path d={`M${I(0.3, 0.5, 25.2)} m-4,0 q1,-2.6 4,-2 h2 q3,-0.6 4,2 q0.4,2 -1.6,1.6 l-1.4,-1 h-4 l-1.4,1 q-2,0.4 -1.6,-1.6 Z`} fill="#f7a7bf" {...tol('#f7a7bf')} strokeWidth={0.7} />
      <PlantPot cx={1.78} cy={0.42} z={25} r={0.1} h={8} c="#fffaf3" shadow={false} band="#a8dcb6" />
      <path d={(() => { const [sx, sy] = iso(1.78, 0.42, 33); return leafAt(sx, sy, 10, 2.4, -25) + leafAt(sx, sy, 13, 2.4, 0) + leafAt(sx, sy, 10, 2.4, 25); })()} fill="#98c28b" {...tol('#98c28b')} strokeWidth={0.6} />
    </g>
  ),
  fireplace: (c) => {
    let mortar = '';
    for (let v = 8; v < 58; v += 8) mortar += `M0 ${v} H57.6 `;
    for (let r = 0; r < 7; r++) for (let u = r % 2 ? 6 : 12; u < 57; u += 12) mortar += `M${u} ${r * 8} v8 `;
    return (
      <g>
        <Shadow cx={1} cy={0.42} r={0.9} />
        <Soft x={0.1} y={0.05} z={0} w={1.8} d={0.45} h={58} c={c} r={2} />
        <FaceY x={0.1} y={0.5} z={58}>
          <path d={mortar} stroke={shade(c, -0.4)} strokeOpacity={0.28} strokeWidth={0.8} />
          <path d="M2 2 h9 v5 h-9 Z M26 18 h10 v5 h-10 Z M44 34 h10 v5 h-10 Z M8 42 h9 v5 h-9 Z" fill={shade(c, 0.14)} opacity={0.7} />
          <path d="M14.8 58 V32 a14 14 0 0 1 28 0 V58 Z" fill={shade(c, -0.15)} {...tol(c)} />
          <path d="M17.8 58 V33 a11 11 0 0 1 22 0 V58 Z" fill="#4b3a36" />
          <Glow sx={28.8} sy={50} rx={14} ry={10} />
          <path d="M20 57 h17.6 v-2.6 h-17.6 Z" fill="#8b5a3c" {...tol('#8b5a3c')} strokeWidth={0.7} />
          <path d="M21 54 l15 -3" stroke="#a8714b" strokeWidth={3} strokeLinecap="round" />
          <path className="anim-glow" d="M22 54 q-1 -8 4 -13 q0 5 3 6 q-1 -8 4 -12 q1 7 3 9 q2 4 0 10 Z" fill="#ffb36b" />
          <path d="M25.6 54 q0 -5 3 -8 q2 3 3.6 4 q0.6 2 -0.6 4 Z" fill="#ffe5a3" />
        </FaceY>
        <Soft x={0.05} y={0.5} z={0} w={1.9} d={0.16} h={3} c="#e3d6c6" r={1.5} />
        <Soft x={0.04} y={0.02} z={58} w={1.92} d={0.56} h={5} c={WOOD} r={2} />
        <FaceY x={0.24} y={0.58} z={58}>
          <path d="M0 0 v12 q0 3 -4 3.4 q-3 0.6 -2 2.6 q4 1 8 -2 V0 Z" fill="#ef6f86" {...tol('#ef6f86')} strokeWidth={0.8} />
          <rect x={-1} y={-0.4} width={4} height={3.4} rx={1} fill={CREAM} />
        </FaceY>
        <Cyl cx={0.36} cy={0.3} z={63} r={0.05} h={11} c={CREAM} />
        <Cyl cx={0.5} cy={0.24} z={63} r={0.05} h={7} c={CREAM} />
        <path d={`M${I(0.36, 0.3, 75)} q-1.6,-2.4 0,-4.6 q1.6,2.2 0,4.6 Z M${I(0.5, 0.24, 71)} q-1.6,-2.4 0,-4.6 q1.6,2.2 0,4.6 Z`} fill="#ffc768" />
        <FaceY x={0.96} y={0.24} z={78}>
          <rect width={11} height={13} rx={0.8} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
          <rect x={1.6} y={1.6} width={7.8} height={9.8} fill="#cfeaf5" />
          <path d="M1.6 11.4 l3 -4 2 2 2.8 -3 V11.4 Z" fill="#9fcf97" />
          <circle cx={7.4} cy={4} r={1.3} fill="#fff6c9" />
        </FaceY>
        <PlantPot cx={1.68} cy={0.3} z={63} r={0.1} h={7} c="#bfe6d6" shadow={false} />
        <path d={(() => { const [sx, sy] = iso(1.68, 0.3, 70); return leafAt(sx, sy, 6, 2.2, -40) + leafAt(sx, sy, 6, 2.2, 10) + leafAt(sx + 4, sy + 4, 5, 2, 130) + leafAt(sx + 5, sy + 10, 5, 2, 170); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
      </g>
    );
  },
  'storage-boxes': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.42} />
      <Soft x={0.1} y={0.14} z={0} w={0.5} d={0.5} h={18} c={c} r={2.4} top={shade(c, -0.3)} />
      <ellipse cx={iso(0.36, 0.36, 18)[0]} cy={iso(0.36, 0.36, 18)[1] + 1} rx={4.6} ry={3.6} fill="#c6b3f2" {...tol('#c6b3f2')} />
      <path d={`M${I(0.2, 0.36, 18)} q2,-6 6,-4 q3,-5 6,0`} fill="#f2b37b" {...tol('#f2b37b')} strokeWidth={0.8} />
      <FaceY x={0.1} y={0.64} z={18}>
        <rect x={5} y={3} width={6} height={2.6} rx={1.3} fill={shade(c, -0.35)} />
        <rect x={4.2} y={8} width={7.6} height={5} rx={0.8} fill={CREAM} {...tol('#e7d8c6')} strokeWidth={0.6} />
        <path d="M5.4 10.4 h5" stroke="#b9a48e" strokeWidth={0.7} />
      </FaceY>
      <Soft x={0.55} y={0.5} z={0} w={0.38} d={0.38} h={13} c={shade(c, 0.12)} r={2} />
      <FaceY x={0.55} y={0.88} z={13}>
        <rect x={3.6} y={3} width={5} height={2.2} rx={1.1} fill={shade(c, -0.25)} />
      </FaceY>
      <Soft x={0.56} y={0.16} z={0} w={0.34} d={0.3} h={9} c={LINEN} r={2} />
      <Soft x={0.54} y={0.14} z={9} w={0.38} d={0.34} h={3} c="#f6e3c6" r={2} />
      <path d={`M${I(0.73, 0.14, 12)} L${I(0.73, 0.48, 12)} L${I(0.73, 0.48, 3)}`} stroke="#ef9fb8" strokeWidth={1.2} fill="none" />
    </g>
  ),
  'record-player': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.42} />
      <Leg x={0.16} y={0.8} h={8} c={c} w={2.6} taper={0.55} />
      <Leg x={0.84} y={0.8} h={8} c={c} w={2.6} taper={0.55} />
      <Leg x={0.84} y={0.2} h={8} c={c} w={2.6} taper={0.55} />
      <Soft x={0.12} y={0.15} z={8} w={0.76} d={0.7} h={23} c={c} r={2.5} />
      <FaceY x={0.12} y={0.85} z={31}>
        <rect x={2} y={2.6} width={11} height={17} rx={1} fill={shade(c, -0.34)} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={2.8 + i * 2.6} y={5 + (i % 2)} width={2.2} height={14 - (i % 2)} rx={0.3} fill={BOOKS[i]} />
        ))}
        <circle cx={18.6} cy={11} r={4.8} fill={shade(c, -0.12)} {...tol(c, 0.6)} />
        <circle cx={18.6} cy={11} r={2} fill={shade(c, -0.3)} />
      </FaceY>
      <Soft x={0.17} y={0.2} z={31} w={0.66} d={0.6} h={4} c="#f6e3c6" r={2} />
      <Top x={0.22} y={0.24} z={35.1}>
        <circle cx={9} cy={9.4} r={8} fill="#3f3639" />
        <circle cx={9} cy={9.4} r={5.6} fill="none" stroke="#6a5e62" strokeWidth={0.5} />
        <circle cx={9} cy={9.4} r={2.5} fill="#f7a7bf" />
        <path d="M5 4.4 a6 6 0 0 1 6 -1.6" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.7} fill="none" />
        <path d="M18.6 2.6 L17 12 L13 14" stroke="#c9ccd4" strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <circle cx={18.6} cy={2.6} r={1.4} fill="#c9ccd4" />
      </Top>
      <FaceY x={0.17} y={0.2} z={48}>
        <rect width={21} height={13} rx={1} fill="#ffffff" opacity={0.28} {...tol('#c9ccd4', 0.6)} />
        <path d="M3 3 l6 -1.6" stroke="#fff" strokeWidth={1} strokeLinecap="round" />
      </FaceY>
      <path className="anim-float sl-ambient" d={`M${I(0.7, 0.5, 52)} v-6 l4,-1.4 v6 M${I(0.7, 0.5, 52)} m-1.4,0 a1.4,1.1 0 1 0 2.8,0 a1.4,1.1 0 1 0 -2.8,0`} fill="#c6b3f2" stroke="#9b85d6" strokeWidth={1} />
    </g>
  ),
  stool: (c) => {
    const [sx, sy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.26} />
        <path d={`M${n1(sx - 5)},${n1(sy - 16)} q-1,8 -0.5,16 q5,2.4 11,0 q0.5,-8 -0.5,-16 Z`} fill="#fff3df" {...tol('#f1d6b0')} />
        <path d={`M${n1(sx + 2.4)},${n1(sy - 15)} q0.6,7 0.2,14.6 q2,-0.4 3,-1.2 q0.4,-7 -0.6,-13.4 Z`} fill={shade('#fff3df', -0.12)} />
        <path d={`M${n1(sx - 15)},${n1(sy - 16)} Q${n1(sx - 15)},${n1(sy - 31)} ${n1(sx)},${n1(sy - 31)} Q${n1(sx + 15)},${n1(sy - 31)} ${n1(sx + 15)},${n1(sy - 16)} Q${n1(sx)},${n1(sy - 10)} ${n1(sx - 15)},${n1(sy - 16)} Z`} fill={c} {...tol(c)} />
        <path d={`M${n1(sx + 4)},${n1(sy - 30)} Q${n1(sx + 15)},${n1(sy - 28)} ${n1(sx + 15)},${n1(sy - 16)} Q${n1(sx + 9)},${n1(sy - 12)} ${n1(sx + 3)},${n1(sy - 12)} Q${n1(sx + 9)},${n1(sy - 20)} ${n1(sx + 4)},${n1(sy - 30)} Z`} fill={shade(c, -0.14)} opacity={0.6} />
        <path d={`M${n1(sx - 6)},${n1(sy - 24)} a2.4,1.8 0 1 1 0.1,0 M${n1(sx + 3)},${n1(sy - 27)} a1.8,1.3 0 1 1 0.1,0 M${n1(sx + 8)},${n1(sy - 21)} a2,1.6 0 1 1 0.1,0 M${n1(sx - 10)},${n1(sy - 18)} a1.4,1.1 0 1 1 0.1,0`} fill="#fff" />
        <path d={`M${n1(sx - 12)},${n1(sy - 20)} Q${n1(sx - 10)},${n1(sy - 28)} ${n1(sx - 2)},${n1(sy - 29)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <Sprout sx={sx + 8} sy={sy + 2} />
      </g>
    );
  },
  easel: (c) => {
    const leg = (a: [number, number, number], b: [number, number, number], w = 3) => (
      <g>
        <path d={isoPath([a, b])} stroke={shade(c, -0.45)} strokeOpacity={0.7} strokeWidth={w + 1.4} strokeLinecap="round" />
        <path d={isoPath([a, b])} stroke={shade(c, -0.05)} strokeWidth={w} strokeLinecap="round" />
      </g>
    );
    return (
      <g>
        <Shadow cx={0.5} cy={0.55} r={0.32} />
        {leg([0.5, 0.2, 0], [0.5, 0.44, 76], 2.6)}
        {leg([0.26, 0.62, 0], [0.48, 0.46, 78])}
        {leg([0.74, 0.62, 0], [0.52, 0.46, 78])}
        <Soft x={0.22} y={0.44} z={46} w={0.56} d={0.04} h={30} c="#fffdf8" r={1} />
        <FaceY x={0.22} y={0.48} z={76}>
          <rect x={1.2} y={1.2} width={15.5} height={27.6} fill="#e8f5fa" />
          <path d="M1.2 22 Q6 15 10 19 Q13 15 16.7 18 V28.8 H1.2 Z" fill="#b9d8b5" />
          <circle cx={12} cy={7} r={3} fill="#ffe5a3" />
          <path d="M4 28.8 v-6 M4 22.8 a2 2 0 1 1 0.1 0" stroke="#6fae6a" strokeWidth={0.8} fill="#f7a7bf" />
          <path d="M3 9 q2 -2 4 0 q2 -1 3 0.6" stroke="#9fb6e0" strokeWidth={0.6} fill="none" strokeDasharray="1 0.8" />
        </FaceY>
        <Soft x={0.18} y={0.44} z={43} w={0.64} d={0.1} h={3} c={c} r={1} />
        <path d={`M${I(0.32, 0.5, 46)} l9,-3`} stroke="#59483f" strokeWidth={1.2} strokeLinecap="round" />
        <path d={`M${I(0.32, 0.5, 46)} l-1.6,0.6`} stroke="#ef6f86" strokeWidth={1.6} strokeLinecap="round" />
        <Top x={0.54} y={0.66} z={0.6}>
          <path d="M0 4 Q0 0 6 0 Q13 0 13 5 Q13 9 7 9 Q5 6 3 8 Q0 8 0 4 Z" fill={BIRCH} {...tol(BIRCH)} />
          <path d="M3 3 a1.2 1.2 0 1 1 0.1 0" fill="#ef6f86" />
          <path d="M6.4 2.4 a1.2 1.2 0 1 1 0.1 0" fill="#9fd3f0" />
          <path d="M9.6 3.4 a1.2 1.2 0 1 1 0.1 0" fill="#ffd86b" />
          <path d="M10 6.4 a1.2 1.2 0 1 1 0.1 0" fill="#a8dcb6" />
        </Top>
      </g>
    );
  },

  /* ───────── kitchen ───────── */
  counter: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.45} r={0.46} />
      <Soft x={0.06} y={0.12} z={0} w={0.88} d={0.56} h={3} c={shade(c, -0.25)} r={1} hl={false} />
      <Soft x={0.03} y={0.1} z={3} w={0.94} d={0.62} h={32} c={c} r={2} />
      <FaceY x={0.03} y={0.72} z={35}>
        <Drawer x={1.6} y={2} w={27} h={6} c={c} />
        <Drawer x={1.6} y={9.6} w={13} h={20.4} c={c} pull="none" />
        <Drawer x={15.6} y={9.6} w={13} h={20.4} c={c} pull="none" />
        <path d="M12.4 14 v6 M18.8 14 v6" stroke={BRASS} strokeWidth={1.6} strokeLinecap="round" />
      </FaceY>
      <Soft x={0} y={0.02} z={35} w={1} d={0.06} h={13} c="#e9f4f7" r={1} />
      <FaceY x={0} y={0.08} z={48}>
        <path d="M0 4.3 H32 M0 8.6 H32 M8 0 V4.3 M24 0 V4.3 M16 4.3 V8.6 M8 8.6 V13 M24 8.6 V13" stroke="#b6cfd8" strokeWidth={0.6} />
      </FaceY>
      <Soft x={0} y={0.06} z={35} w={1} d={0.7} h={4} c={CREAM} r={1.5} />
      <Top x={0.18} y={0.2} z={39.1}>
        <path d={roundPath([[0, 0], [17, 0], [17, 12], [0, 12]], 3)} fill="#b9c9d0" {...tol('#c5dde8')} />
        <path d={roundPath([[1.4, 1.4], [15.6, 1.4], [15.6, 10.6], [1.4, 10.6]], 2.4)} fill="#d8ecf3" />
        <circle cx={8.5} cy={6} r={1} fill="#8aa1ab" />
      </Top>
      <path d={`M${I(0.46, 0.14, 39)} v-11 q0,-3 3,-2 q2.6,1 2,4`} stroke={METAL} strokeWidth={2} fill="none" strokeLinecap="round" />
      <path d={`M${I(0.46, 0.14, 39)} v-11 q0,-3 3,-2`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.6} fill="none" />
      <Cyl cx={0.82} cy={0.24} z={39} r={0.045} h={8} c="#a8dcb6" />
      <path d={`M${I(0.82, 0.24, 47)} v-2.4 h2.4`} stroke={METAL} strokeWidth={1.2} fill="none" />
      <path d={`M${I(0.74, 0.62, 39.6)} m-3,0 l4,-2 l4,2 l-4,2 Z`} fill="#ffd86b" {...tol('#ffd86b')} strokeWidth={0.6} />
    </g>
  ),
  'kitchen-sink': (c) => (
    <g>
      <Shadow cx={0.5} cy={0.45} r={0.47} />
      <Soft x={0.06} y={0.12} z={0} w={0.88} d={0.56} h={3} c={shade(c, -0.25)} r={1} hl={false} />
      <Soft x={0.03} y={0.1} z={3} w={0.94} d={0.62} h={32} c={c} r={2} />
      <FaceY x={0.03} y={0.72} z={35}>
        <path d="M4 14 v16 M26 14 v16" stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.8} />
        <path d="M2 30 v-14 q0 -2 2 -2 h22.2 q2 0 2 2 v14" fill="none" {...tol(c, 0.5)} />
        <rect x={6} y={18} width={18} height={10} rx={1} fill="#fffaf3" opacity={0.6} />
        <path d="M8 20 h14 M8 23 h14 M8 26 h14" stroke="#ef9fb8" strokeWidth={0.8} />
      </FaceY>
      <Soft x={0.06} y={0.72} z={20} w={0.88} d={0.04} h={14} c="#ffffff" r={2.4} />
      <Soft x={0} y={0.06} z={35} w={1} d={0.7} h={3} c={WOOD} r={1.5} />
      <Top x={0} y={0.06} z={38}>
        <Seams d="M2 7 H30 M2 14 H30" c={WOOD} o={0.25} />
      </Top>
      <Top x={0.16} y={0.24} z={38.1}>
        <path d={roundPath([[0, 0], [21, 0], [21, 15], [0, 15]], 3.4)} fill="#e7eef1" {...tol('#c5dde8')} />
        <path d={roundPath([[1.6, 1.6], [19.4, 1.6], [19.4, 13.4], [1.6, 13.4]], 2.6)} fill="#cfe2ea" />
        <path d="M4 10 q4 -2 8 0 q4 2 7 0" stroke="#fff" strokeOpacity={0.8} strokeWidth={0.7} fill="none" />
      </Top>
      <path d={`M${I(0.32, 0.14, 38)} v-6 M${I(0.68, 0.14, 38)} v-6 M${I(0.32, 0.14, 44)} L${I(0.68, 0.14, 44)} M${I(0.5, 0.14, 44)} v-4 q0,-3 3,-2.4 q2,0.8 1.6,3.6`} stroke={BRASS} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <path d={`M${I(0.86, 0.3, 38)} v-9 M${I(0.86, 0.5, 38)} v-9 M${I(0.86, 0.3, 46)} L${I(0.86, 0.5, 46)}`} stroke={METAL} strokeWidth={1.1} />
      <path d={`M${I(0.86, 0.36, 39)} a5,7 0 0 1 0,-11 M${I(0.86, 0.43, 39)} a5,7 0 0 1 0,-11`} fill="#fffaf3" stroke="#9fd3f0" strokeWidth={0.8} />
      <Mug x={0.84} y={0.66} z={38} c="#bfe6d6" />
    </g>
  ),
  stove: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.45} r={0.46} />
      <Soft x={0.06} y={0.12} z={0} w={0.88} d={0.56} h={3} c="#6e6770" r={1} hl={false} />
      <Soft x={0.02} y={0.1} z={3} w={0.96} d={0.65} h={35} c={c} r={2.4} />
      <FaceY x={0.02} y={0.75} z={38}>
        <path d="M5 4.6 a1.6 1.6 0 1 1 0.1 0 M11 4.6 a1.6 1.6 0 1 1 0.1 0 M20 4.6 a1.6 1.6 0 1 1 0.1 0 M26 4.6 a1.6 1.6 0 1 1 0.1 0" fill="#fff" {...tol('#c9ccd4')} strokeWidth={0.6} />
        <rect x={3} y={9} width={24.7} height={23} rx={3} fill={shade(c, -0.08)} {...tol(c)} />
        <rect x={6} y={14} width={18.7} height={12} rx={2} fill="#6b5d63" />
        <rect x={7} y={15} width={16.7} height={10} rx={1.6} fill="#ffcf8f" opacity={0.75} />
        <path d="M9 24 q6.4 -6 12.6 0 Z" fill="#e0ad7c" />
        <path d="M11 22 l1 -1 M15 21 l0 -1.4 M19 22 l-1 -1" stroke="#b98458" strokeWidth={0.6} />
        <rect x={7} y={10.6} width={16.7} height={1.8} rx={0.9} fill={METAL} />
      </FaceY>
      <Soft x={0.02} y={0.04} z={38} w={0.96} d={0.08} h={10} c={c} r={2} />
      <Top x={0.05} y={0.14} z={38.1}>
        <rect width={28.6} height={19} rx={2} fill="#5b4f55" />
        <path d="M9 7 m-4.6 0 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 M21 7 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M9 15 m-3 0 a3 2.6 0 1 0 6 0 a3 2.6 0 1 0 -6 0 M21 15 m-3 0 a3 2.6 0 1 0 6 0 a3 2.6 0 1 0 -6 0" fill="none" stroke="#7d7076" strokeWidth={1.4} />
      </Top>
      {(() => {
        const [kx, ky] = iso(0.36, 0.36, 38);
        return (
          <g>
            <path d={`M${n1(kx - 7)},${n1(ky - 1)} q-1,-9 7,-10 q8,1 7,10 q-7,3 -14,0 Z`} fill="#f7a7bf" {...tol('#f7a7bf')} />
            <path d={`M${n1(kx + 6)},${n1(ky - 4)} l5,-4 l0.8,1`} stroke="#f7a7bf" strokeWidth={2} fill="none" strokeLinecap="round" />
            <path d={`M${n1(kx - 4)},${n1(ky - 10)} q4,-6 8,0`} stroke="#6b5246" strokeWidth={1.2} fill="none" />
            <path d={`M${n1(kx - 4.6)},${n1(ky - 5)} q1,-3.6 4,-4.4`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} fill="none" strokeLinecap="round" />
            <Steam sx={kx + 12} sy={ky - 10} s={0.9} />
          </g>
        );
      })()}
    </g>
  ),
  fridge: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.46} r={0.46} />
      <Leg x={0.16} y={0.76} h={4} c="#8a8a96" w={3} />
      <Leg x={0.86} y={0.76} h={4} c="#8a8a96" w={3} />
      <Soft x={0.1} y={0.12} z={3} w={0.8} d={0.66} h={92} c={c} r={7} />
      <FaceY x={0.1} y={0.78} z={95}>
        <rect x={1.4} y={3} width={22.8} height={26} rx={4} fill={shade(c, 0.08)} {...tol(c, 0.6)} />
        <rect x={1.4} y={31} width={22.8} height={58} rx={4} fill={shade(c, 0.08)} {...tol(c, 0.6)} />
        <rect x={19.4} y={13} width={2.6} height={12} rx={1.3} fill={METAL} {...tol(METAL)} strokeWidth={0.6} />
        <rect x={19.4} y={35} width={2.6} height={18} rx={1.3} fill={METAL} {...tol(METAL)} strokeWidth={0.6} />
        <path d="M6 44 q-1.6 -2 -3 0 q-1 1.6 3 4 q4 -2.4 3 -4 q-1.4 -2 -3 0 Z" fill="#ef6f86" />
        <rect x={5} y={51} width={9} height={11} rx={0.6} fill="#fffaf0" transform="rotate(-6 9 56)" {...tol('#e7d8c6')} strokeWidth={0.5} />
        <path d="M6.6 54 h5.6 M6.6 56.4 h5 M6.6 58.8 h3.6" stroke="#b9a48e" strokeWidth={0.6} transform="rotate(-6 9 56)" />
        <circle cx={9.5} cy={51} r={1} fill="#9fd3f0" />
        <path d="M4 8 V22 M4 36 V56" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} strokeLinecap="round" />
        <rect x={9} y={5} width={6} height={1.8} rx={0.9} fill={METAL} />
      </FaceY>
      <Ball cx={0.5} cy={0.44} z={98} r={4} c="#f2a07b" />
      <Ball cx={0.6} cy={0.5} z={98} r={3.4} c="#ef6f86" />
      <Ball cx={0.42} cy={0.56} z={97} r={3.4} c="#a8dcb6" />
    </g>
  ),
  'kitchen-shelf': (c) => {
    const shelf = (z: number) => <Soft x={0.08} y={0.14} z={z} w={0.84} d={0.44} h={2.5} c={c} r={1} />;
    const jar = (x: number, y: number, z: number, fill: string, h = 9) => (
      <g>
        <Cyl cx={x} cy={y} z={z} r={0.07} h={h} c="#eef6f8" top={fill} />
        <path d={`M${I(x, y, z)} m-2.8,-2 v-${h - 4} h5.6 v${h - 4} Z`} fill={fill} opacity={0.85} />
        <Cyl cx={x} cy={y} z={z + h} r={0.075} h={2} c={WOOD} />
      </g>
    );
    return (
      <g>
        <Shadow cx={0.5} cy={0.38} r={0.42} />
        <Soft x={0.08} y={0.1} z={0} w={0.84} d={0.05} h={74} c={shade(c, -0.12)} r={1.5} />
        <Soft x={0.06} y={0.12} z={0} w={0.05} d={0.48} h={74} c={c} r={1} hl={false} />
        {shelf(2)}
        <Soft x={0.2} y={0.22} z={4.5} w={0.32} d={0.28} h={8} c="#e2bf8c" r={2} top="#f2d9a8" />
        <path d={`M${I(0.36, 0.36, 12.5)} m-5,0 q2,-5 5,-3 q3,-3 5,1`} fill="#e0ad7c" {...tol('#e0ad7c')} />
        <Ball cx={0.72} cy={0.4} z={8} r={3.6} c="#f2a07b" />
        <Ball cx={0.66} cy={0.48} z={7} r={3.4} c="#ef6f86" />
        {shelf(24)}
        {jar(0.3, 0.32, 26.5, '#ffe5a3')}
        {jar(0.5, 0.34, 26.5, '#f7c6d4', 11)}
        {jar(0.72, 0.34, 26.5, '#c6b3f2', 8)}
        {shelf(46)}
        <Cyl cx={0.36} cy={0.36} z={48.5} r={0.17} h={1.6} c="#fffaf3" />
        <Cyl cx={0.36} cy={0.36} z={50.1} r={0.17} h={1.6} c="#bfe6d6" />
        <Cyl cx={0.36} cy={0.36} z={51.7} r={0.17} h={1.6} c="#fffaf3" />
        <Mug x={0.72} y={0.4} z={48.5} c="#f7a7bf" />
        {shelf(68)}
        <PlantPot cx={0.5} cy={0.36} z={70.5} r={0.09} h={6} c="#e8a27f" shadow={false} />
        <path d={(() => { const [sx, sy] = iso(0.5, 0.36, 76.5); return leafAt(sx, sy, 5, 2, -50) + leafAt(sx, sy, 6, 2, -10) + leafAt(sx, sy, 5, 2, 30) + leafAt(sx + 4, sy + 3, 5, 2, 140) + leafAt(sx + 5, sy + 9, 5, 1.8, 175); })()} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
        <Soft x={0.89} y={0.12} z={0} w={0.05} d={0.48} h={74} c={c} r={1} />
        <path d={`M${I(0.8, 0.58, 66)} v6 M${I(0.66, 0.58, 66)} v8 M${I(0.6, 0.58, 66)} L${I(0.84, 0.58, 66)}`} stroke={METAL} strokeWidth={1} />
        <path d={`M${I(0.8, 0.58, 60)} a1.6,2.2 0 1 1 0.1,0 M${I(0.66, 0.58, 58)} m-1.6,0 h3.2 v1.4 h-3.2 Z`} fill={BRASS} />
      </g>
    );
  },
  stairs: () => <g />, // replaced at runtime by stairs renderer (needs material)

  /* ───────── bathroom ───────── */
  bathtub: (c) => {
    const foot = (x: number, y: number) => `M${I(x, y, 0)} m-2.6,0 q0.4,-4 2.6,-6 q2.2,2 2.6,6 q-1.3,0.8 -2.6,0 q-1.3,0.8 -2.6,0 Z `;
    const rim = [iso(0.1, 0.15, 30), iso(1.9, 0.15, 30), iso(1.9, 0.85, 30), iso(0.1, 0.85, 30)];
    const basin = [iso(0.22, 0.25, 30), iso(1.78, 0.25, 30), iso(1.78, 0.75, 30), iso(0.22, 0.75, 30)];
    const [dx, dy] = iso(0.62, 0.5, 31);
    return (
      <g>
        <Shadow cx={1} cy={0.5} r={0.92} />
        <path d={foot(1.72, 0.22) + foot(0.28, 0.8) + foot(1.72, 0.8)} fill={BRASS} {...tol(BRASS)} />
        <path d={`M${I(1.9, 0.15, 30)} L${I(1.9, 0.85, 30)} Q${I(1.9, 0.85, 6)} ${I(1.62, 0.8, 5)} L${I(1.62, 0.22, 5)} Q${I(1.9, 0.15, 6)} ${I(1.9, 0.15, 30)} Z`} fill={shade(c, -0.14)} {...tol(c)} />
        <path d={`M${I(0.1, 0.85, 30)} L${I(1.9, 0.85, 30)} Q${I(1.9, 0.85, 5)} ${I(1.55, 0.85, 4)} L${I(0.45, 0.85, 4)} Q${I(0.1, 0.85, 5)} ${I(0.1, 0.85, 30)} Z`} fill={c} {...tol(c)} />
        <path d={`M${I(0.3, 0.85, 24)} L${I(1.0, 0.85, 24)}`} stroke="#fff" strokeOpacity={0.65} strokeWidth={1.2} strokeLinecap="round" />
        <path d={roundPath(rim, 9)} fill={shade(c, 0.22)} {...tol(c)} />
        <path d={roundPath(basin, 7)} fill="#bfe3f0" {...tol('#9fcfe0', 0.6)} />
        <path d={`M${I(0.5, 0.4, 30)} q8,-2 16,0 M${I(1.1, 0.6, 30)} q6,-1.6 12,0`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" />
        <path d={[[0.9, 0.42, 3.4], [1.04, 0.5, 4.2], [1.2, 0.44, 3.2], [1.3, 0.58, 3.6], [1.06, 0.64, 2.6]].map(([x, y, r]) => `M${I(x, y, 32)} m-${r},0 a${r},${r * 0.8} 0 1 0 ${r * 2},0 a${r},${r * 0.8} 0 1 0 -${r * 2},0`).join(' ')} fill="#ffffff" {...tol('#cfe3ec', 0.8)} strokeWidth={0.7} />
        <path d={`M${n1(dx - 4)},${n1(dy)} q0,-4 4,-3.6 q-0.4,-4.6 3,-4.4 q3,0.2 2.2,3.4 l2.4,0.6 l-2.4,1.2 q1,3 -1,4 q-4,1 -8.2,-1.2 Z`} fill="#ffd86b" {...tol('#ffd86b')} />
        <circle cx={dx + 1.8} cy={dy - 6.2} r={0.6} fill="#39473e" />
        <path d={`M${I(1.82, 0.5, 30)} v-12 q0,-4 -4,-4 q-3,0 -3,3`} stroke={METAL} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <path d={`M${I(1.82, 0.4, 36)} m-2,0 h4 M${I(1.82, 0.6, 36)} m-2,0 h4`} stroke={BRASS} strokeWidth={1.8} strokeLinecap="round" />
      </g>
    );
  },
  toilet: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.48} r={0.34} />
      <Soft x={0.26} y={0.1} z={22} w={0.48} d={0.18} h={22} c={c} r={3} />
      <Soft x={0.24} y={0.08} z={44} w={0.52} d={0.22} h={3} c={shade(c, 0.05)} r={2} />
      <path d={`M${I(0.66, 0.08, 40)} m0,0 h3`} stroke={METAL} strokeWidth={1.6} strokeLinecap="round" />
      {(() => {
        const [sx, sy] = iso(0.5, 0.52, 0);
        return (
          <g>
            <path d={`M${n1(sx - 5)},${n1(sy - 1)} q-1,-9 -4,-14 h18 q-3,5 -4,14 q-5,2 -10,0 Z`} fill={c} {...tol(c)} />
            <path d={`M${n1(sx + 3)},${n1(sy - 15)} h6 q-3,5 -4,14 q-1,0.6 -2.4,0.8 q1,-8 0.4,-14.8 Z`} fill={shade(c, -0.14)} opacity={0.7} />
          </g>
        );
      })()}
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 18);
        return (
          <g>
            <ellipse cx={sx} cy={sy} rx={13} ry={7.6} fill={shade(c, 0.15)} {...tol(c)} />
            <ellipse cx={sx} cy={sy + 0.6} rx={8.6} ry={4.6} fill="#cfe6ee" />
            <path d={`M${n1(sx - 13)},${n1(sy)} v3 a13,7.6 0 0 0 26,0 v-3`} fill={c} {...tol(c)} />
            <path d={`M${n1(sx - 10)},${n1(sy - 3)} a12,6 0 0 1 8,-4`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} fill="none" strokeLinecap="round" />
          </g>
        );
      })()}
      <FaceY x={0.28} y={0.28} z={40}>
        <path d="M0 0 h15.4 v-1 h-15.4 Z" fill={shade(c, -0.1)} />
      </FaceY>
      <PlantPot cx={0.36} cy={0.18} z={47} r={0.07} h={5} c="#e8a27f" shadow={false} />
      <Sprout sx={iso(0.36, 0.18, 52)[0]} sy={iso(0.36, 0.18, 52)[1]} />
      <path d={`M${I(0.9, 0.5, 24)} h-4`} stroke={METAL} strokeWidth={1.2} />
      <Cyl cx={0.86} cy={0.6} z={18} r={0.07} h={8} c="#ffffff" top="#e9e2d8" />
    </g>
  ),
  'bath-sink': (c) => {
    const [sx, sy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.26} />
        <path d={`M${n1(sx - 6)},${n1(sy)} q2,-14 1,-28 h10 q-1,14 1,28 q-6,2.4 -12,0 Z`} fill={c} {...tol(c)} />
        <path d={`M${n1(sx + 2)},${n1(sy - 28)} h3 q-1,14 1,28 q-1.6,0.8 -3,1 q1,-14 -1,-29 Z`} fill={shade(c, -0.14)} opacity={0.7} />
        <path d={`M${n1(sx - 4.2)},${n1(sy - 4)} q1.4,-10 0.6,-20`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <Cyl cx={0.5} cy={0.5} z={28} r={0.32} h={6} c={c} />
        <ellipse cx={sx} cy={sy - 34} rx={11} ry={5.4} fill="#cfe6ee" {...tol('#9fcfe0', 0.5)} />
        <path d={`M${I(0.5, 0.2, 34)} v-7 q0,-2 3,-1.6 q2,0.4 1.6,3`} stroke={METAL} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Cyl cx={0.26} cy={0.38} z={34} r={0.045} h={6} c="#a8dcb6" />
        <path d={`M${I(0.26, 0.38, 38)} l-1,-6 M${I(0.26, 0.38, 38)} l2,-5`} stroke="#f7a7bf" strokeWidth={1.2} strokeLinecap="round" />
        <path d={`M${I(0.74, 0.4, 34.5)} m-2.6,0 a2.6,1.5 0 1 0 5.2,0 a2.6,1.5 0 1 0 -5.2,0`} fill="#ffd86b" {...tol('#ffd86b')} strokeWidth={0.6} />
      </g>
    );
  },
  shower: (c) => {
    const glass = (a: [number, number, number][]) => <polygon points={pts(a.map(([x, y, z]) => iso(x, y, z)))} fill="#e6f5fa" fillOpacity={0.35} {...tol('#9fcfe0', 0.8)} />;
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.46} />
        <Soft x={0.05} y={0.05} z={0} w={0.9} d={0.9} h={5} c={CREAM} r={2} />
        <Top x={0.12} y={0.12} z={5.1}>
          <rect width={24} height={24} rx={2} fill={shade(c, 0.3)} />
          <path d="M0 8 H24 M0 16 H24 M8 0 V24 M16 0 V24" stroke={shade(c, -0.2)} strokeOpacity={0.4} strokeWidth={0.5} />
          <circle cx={12} cy={12} r={1.4} fill="#a8b4ba" />
        </Top>
        <Soft x={0.06} y={0.06} z={5} w={0.06} d={0.06} h={88} c={METAL} r={1} hl={false} />
        <path d={`M${I(0.2, 0.12, 5)} V${n1(iso(0.2, 0.12, 80)[1])} q0,-4 4,-4 h6`} stroke={METAL} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d={`M${I(0.38, 0.22, 78)} m-5,0 a5,2.2 0 1 0 10,0 Z`} fill={METAL} {...tol(METAL)} />
        <path className="sl-ambient" d={`M${I(0.38, 0.22, 76)} m-3,2 l-2,10 M${I(0.38, 0.22, 76)} m0,2.4 v10 M${I(0.38, 0.22, 76)} m3,2 l2,10`} stroke="#9fd3f0" strokeWidth={0.8} strokeDasharray="2 3" strokeLinecap="round" />
        <Cyl cx={0.2} cy={0.36} z={5} r={0.05} h={9} c={c} />
        <Cyl cx={0.32} cy={0.24} z={5} r={0.045} h={7} c="#f7a7bf" />
        {glass([[0.95, 0.05, 5], [0.95, 0.95, 5], [0.95, 0.95, 90], [0.95, 0.05, 90]])}
        {glass([[0.05, 0.95, 5], [0.95, 0.95, 5], [0.95, 0.95, 90], [0.05, 0.95, 90]])}
        <path d={`M${I(0.2, 0.95, 70)} l8,-10 M${I(0.3, 0.95, 74)} l4,-5 M${I(0.95, 0.75, 70)} l-5,-8`} stroke="#fff" strokeOpacity={0.85} strokeWidth={1.2} strokeLinecap="round" />
        <path d={`M${I(0.05, 0.95, 90)} L${I(0.95, 0.95, 90)} L${I(0.95, 0.05, 90)}`} stroke={METAL} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={`M${I(0.7, 0.95, 92)} q-1,4 -0.6,20 h8 q-1,-14 0.6,-20 Z`} fill={c} {...tol(c)} />
        <path d={`M${I(0.7, 0.95, 92)} m1.4,8 h6.4 M${I(0.7, 0.95, 92)} m1,14 h6.6`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
        <path d={`M${I(0.83, 0.95, 40)} v14`} stroke={METAL} strokeWidth={2} strokeLinecap="round" />
      </g>
    );
  },

  /* ───────── lighting ───────── */
  'floor-lamp': (c) => {
    const [sx, sy] = iso(0.5, 0.5, 74);
    return (
      <g>
        <Glow sx={iso(0.5, 0.5, 0)[0]} sy={iso(0.5, 0.5, 0)[1]} rx={26} ry={13} />
        <Shadow cx={0.5} cy={0.5} r={0.2} />
        <Cyl cx={0.5} cy={0.5} z={0} r={0.14} h={3} c={WALNUT} />
        <path d={`M${I(0.5, 0.5, 3)} V${n1(sy)}`} stroke={BRASS} strokeWidth={2} />
        <path d={`M${I(0.5, 0.5, 3)} m-0.6,-2 V${n1(sy + 4)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.6} />
        <path d={`M${n1(sx - 4)},${n1(sy + 4)} v-12`} stroke="#c9a46a" strokeWidth={0.6} />
        <circle cx={sx - 4} cy={sy + 4.4} r={1.1} fill={BRASS} />
        <path d={`M${n1(sx - 12)},${n1(sy)} Q${n1(sx - 14)},${n1(sy - 16)} ${n1(sx - 4)},${n1(sy - 20)} Q${n1(sx)},${n1(sy - 22)} ${n1(sx + 4)},${n1(sy - 20)} Q${n1(sx + 14)},${n1(sy - 16)} ${n1(sx + 12)},${n1(sy)} Q${n1(sx + 9)},${n1(sy + 4)} ${n1(sx + 6)},${n1(sy + 1)} Q${n1(sx + 3)},${n1(sy + 5)} ${n1(sx)},${n1(sy + 1.6)} Q${n1(sx - 3)},${n1(sy + 5)} ${n1(sx - 6)},${n1(sy + 1)} Q${n1(sx - 9)},${n1(sy + 4)} ${n1(sx - 12)},${n1(sy)} Z`} fill={c} {...tol(c)} />
        <path d={`M${n1(sx - 6)},${n1(sy + 1)} Q${n1(sx - 7)},${n1(sy - 10)} ${n1(sx - 2)},${n1(sy - 19)} M${n1(sx + 6)},${n1(sy + 1)} Q${n1(sx + 7)},${n1(sy - 10)} ${n1(sx + 2)},${n1(sy - 19)}`} stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} fill="none" />
        <path d={`M${n1(sx - 9)},${n1(sy - 4)} Q${n1(sx - 10)},${n1(sy - 14)} ${n1(sx - 4)},${n1(sy - 18)}`} stroke="#fff" strokeOpacity={0.65} strokeWidth={1} fill="none" strokeLinecap="round" />
        <ellipse cx={sx} cy={sy + 1.4} rx={6} ry={1.6} fill="#fff6c9" />
        <BookStack x={0.7} y={0.72} z={0} n={2} start={3} />
      </g>
    );
  },
  'mushroom-lamp': (c) => {
    const [sx, sy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Glow sx={sx} sy={sy} rx={24} ry={12} />
        <Shadow cx={0.5} cy={0.5} r={0.18} />
        <path d={`M${n1(sx - 4)},${n1(sy)} q-1,-7 0,-14 h8 q1,7 0,14 q-4,1.6 -8,0 Z`} fill="#fff3df" {...tol('#f1d6b0')} />
        <path d={`M${n1(sx + 1.6)},${n1(sy - 14)} h2.4 q1,7 0,14 q-1,0.4 -2,0.4 q0.6,-7 -0.4,-14.4 Z`} fill={shade('#fff3df', -0.12)} />
        <path d={`M${n1(sx - 13)},${n1(sy - 13)} Q${n1(sx - 13)},${n1(sy - 28)} ${n1(sx)},${n1(sy - 28)} Q${n1(sx + 13)},${n1(sy - 28)} ${n1(sx + 13)},${n1(sy - 13)} Q${n1(sx)},${n1(sy - 8)} ${n1(sx - 13)},${n1(sy - 13)} Z`} fill={c} {...tol(c)} />
        <path d={`M${n1(sx - 11)},${n1(sy - 12.4)} Q${n1(sx)},${n1(sy - 8.6)} ${n1(sx + 11)},${n1(sy - 12.4)}`} stroke="#fff6c9" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d={`M${n1(sx - 5)},${n1(sy - 21)} a2.2,1.7 0 1 1 0.1,0 M${n1(sx + 4)},${n1(sy - 24)} a1.7,1.3 0 1 1 0.1,0 M${n1(sx + 7)},${n1(sy - 17)} a1.9,1.5 0 1 1 0.1,0`} fill="#fff" />
        <path d={`M${n1(sx - 10)},${n1(sy - 17)} Q${n1(sx - 8)},${n1(sy - 25)} ${n1(sx - 1)},${n1(sy - 26)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
        <Sprout sx={sx - 8} sy={sy + 2} />
      </g>
    );
  },
  lantern: (c) => {
    const [sx, sy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Glow sx={sx} sy={sy} rx={22} ry={11} />
        <Shadow cx={0.5} cy={0.5} r={0.2} />
        <Cyl cx={0.5} cy={0.5} z={0} r={0.12} h={3} c={WALNUT} />
        <path d={`M${n1(sx - 8)},${n1(sy - 6)} Q${n1(sx - 11)},${n1(sy - 17)} ${n1(sx - 7)},${n1(sy - 28)} H${n1(sx + 7)} Q${n1(sx + 11)},${n1(sy - 17)} ${n1(sx + 8)},${n1(sy - 6)} Q${n1(sx)},${n1(sy - 3)} ${n1(sx - 8)},${n1(sy - 6)} Z`} fill={c} {...tol(c)} />
        <ellipse cx={sx} cy={sy - 17} rx={5} ry={7} fill="#fff8d6" opacity={0.75} />
        <path d={`M${n1(sx - 9.6)},${n1(sy - 12)} Q${n1(sx)},${n1(sy - 9)} ${n1(sx + 9.6)},${n1(sy - 12)} M${n1(sx - 10)},${n1(sy - 18)} Q${n1(sx)},${n1(sy - 15)} ${n1(sx + 10)},${n1(sy - 18)} M${n1(sx - 9)},${n1(sy - 24)} Q${n1(sx)},${n1(sy - 21)} ${n1(sx + 9)},${n1(sy - 24)}`} stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} fill="none" />
        <path d={`M${n1(sx - 7)},${n1(sy - 9)} Q${n1(sx - 9.4)},${n1(sy - 17)} ${n1(sx - 6)},${n1(sy - 25)}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} fill="none" strokeLinecap="round" />
        <path d={`M${n1(sx - 7)},${n1(sy - 28)} h14 v-2.4 q-7,-2 -14,0 Z`} fill={WALNUT} {...tol(WALNUT)} />
        <path d={`M${n1(sx - 5)},${n1(sy - 30)} q5,-9 10,0`} stroke={WALNUT} strokeWidth={1.2} fill="none" />
        <path d={`M${n1(sx)},${n1(sy - 3.6)} v4 M${n1(sx - 1)},${n1(sy + 0.4)} h2`} stroke="#ef6f86" strokeWidth={1} />
      </g>
    );
  },

  /* ───────── rugs (flat) ───────── */
  'rug-round': (c) => (
    <Top x={0} y={0} z={0.5}>
      <circle cx={32} cy={32} r={29} fill={c} {...tol(c)} />
      <circle cx={32} cy={32} r={24} fill="none" stroke={shade(c, 0.35)} strokeWidth={4} />
      <circle cx={32} cy={32} r={19} fill="none" stroke={shade(c, -0.45)} strokeOpacity={0.35} strokeWidth={0.8} strokeDasharray="2 1.8" />
      <path d="M32 22 q4 6 0 10 q-4 -4 0 -10 Z M42 32 q-6 4 -10 0 q4 -4 10 0 Z M32 42 q-4 -6 0 -10 q4 4 0 10 Z M22 32 q6 -4 10 0 q-4 4 -10 0 Z" fill={shade(c, 0.4)} {...tol(c, 0.4)} strokeWidth={0.6} />
      <circle cx={32} cy={32} r={2.4} fill="#ffd86b" />
      <path d="M10 22 a24 24 0 0 1 12 -12" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Top>
  ),
  'rug-stripe': (c) => (
    <Top x={0} y={0} z={0.5}>
      <path d="M4 6 v20 M2.6 7 h1.4 M2.6 10 h1.4 M2.6 13 h1.4 M2.6 16 h1.4 M2.6 19 h1.4 M2.6 22 h1.4 M2.6 25 h1.4 M60 7 h1.4 M60 10 h1.4 M60 13 h1.4 M60 16 h1.4 M60 19 h1.4 M60 22 h1.4 M60 25 h1.4" stroke={shade(c, -0.2)} strokeWidth={0.8} />
      <rect x={4} y={5} width={56} height={22} rx={2} fill={c} {...tol(c)} />
      <path d="M10 5 h4 v22 h-4 Z M22 5 h4 v22 h-4 Z M38 5 h4 v22 h-4 Z M50 5 h4 v22 h-4 Z" fill="#fff" opacity={0.55} />
      <path d="M30 7 l2 3 2 -3 M30 25 l2 -3 2 3 M28 16 h8" stroke={shade(c, -0.35)} strokeOpacity={0.5} strokeWidth={0.9} fill="none" />
      <path d="M6 7 h52" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} />
    </Top>
  ),
  'rug-heart': (c) => (
    <Top x={0} y={0} z={0.5}>
      <path d="M32 57 C 5 39 3 17 18 11 C 26 8 30 13 32 17 C 34 13 38 8 46 11 C 61 17 59 39 32 57 Z" fill={c} {...tol(c)} />
      <path d="M32 50 C 12 36 10 21 20 16.5 C 26 14 30 18 32 21.5 C 34 18 38 14 44 16.5 C 54 21 52 36 32 50 Z" fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1} strokeDasharray="2 1.6" />
      <path d="M32 40 C 22 33 22 26 27 25 C 29.6 24.6 31 26 32 27.6 C 33 26 34.4 24.6 37 25 C 42 26 42 33 32 40 Z" fill={shade(c, 0.35)} />
      <path d="M13 20 q3 -6 9 -6" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Top>
  ),
  'rug-cloud': (c) => (
    <Top x={0} y={0} z={0.5}>
      <path d="M12 48 a11 11 0 0 1 1 -21 a13 13 0 0 1 21 -11 a13 13 0 0 1 21 8 a11 11 0 0 1 -1 24 Z" fill={c} {...tol(c === '#ffffff' ? '#cfdde6' : c)} />
      <path d="M14 43 a7 7 0 0 1 1 -12 a9 9 0 0 1 16 -8 a9 9 0 0 1 17 6 a7 7 0 0 1 -1 14 Z" fill="none" stroke={shade(c, -0.3)} strokeOpacity={0.35} strokeWidth={0.9} strokeDasharray="2 1.6" />
      <path d="M38 35 l1 2.2 2.4 0.3 -1.8 1.6 0.5 2.4 -2.1 -1.2 -2.1 1.2 0.5 -2.4 -1.8 -1.6 2.4 -0.3 Z" fill="#ffd86b" />
      <path d="M8 32 a10 10 0 0 1 8 -6" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Top>
  ),
  'bath-mat': (c) => (
    <Top x={0} y={0} z={0.5}>
      <rect x={4} y={6} width={24} height={20} rx={7} fill={c} {...tol(c)} />
      <rect x={7} y={9} width={18} height={14} rx={5} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.9} strokeDasharray="1.6 1.4" />
      <path d="M10 13 h0.1 M14 13 h0.1 M18 13 h0.1 M22 13 h0.1 M12 16 h0.1 M16 16 h0.1 M20 16 h0.1 M10 19 h0.1 M14 19 h0.1 M18 19 h0.1 M22 19 h0.1" stroke={shade(c, -0.25)} strokeOpacity={0.5} strokeWidth={1.4} strokeLinecap="round" />
      <path d="M2 28 q1.6 -1.6 3 0 M5 30 q1.6 -1.6 3 0" stroke="#9fd3f0" strokeWidth={0.8} fill="none" />
    </Top>
  ),

  /* ───────── plants ───────── */
  'plant-fern': () => {
    const [sx, sy] = iso(0.5, 0.5, 15);
    const back = [-95, -60, 60, 95].map((a) => frondAt(sx, sy, 20, 4, a, 0.35, 6));
    const front = [-35, -10, 15, 40].map((a, i) => frondAt(sx, sy + 1, 24 - (i % 2) * 3, 4.4, a, 0.25, 7));
    return (
      <g>
        <PlantPot c="#e8a27f" h={14} band="#f7c6a8" />
        <path d={back.map((b) => b.d).join('')} fill="#7fb877" {...tol('#7fb877')} />
        <path d={front.map((b) => b.d).join('')} fill={LEAF2} {...tol(LEAF2)} />
        <path d={[...back, ...front].map((b) => b.rib).join('')} stroke="#5f9a5a" strokeOpacity={0.6} strokeWidth={0.7} fill="none" />
        <Sprout sx={sx + 5} sy={sy + 2} c="#b4e0a4" />
      </g>
    );
  },
  'plant-monstera': () => {
    const [sx, sy] = iso(0.5, 0.5, 17);
    const leaves: Array<[number, number, number]> = [
      [-50, 20, 9],
      [45, 22, 9],
      [-15, 28, 10],
      [20, 30, 10],
      [-2, 18, 8],
    ];
    const tipOf = (ang: number, len: number) => [sx + Math.sin((ang * Math.PI) / 180) * len, sy - Math.cos((ang * Math.PI) / 180) * len];
    return (
      <g className="anim-sway">
        <PlantPot c="#f4c3a8" r={0.25} h={16} />
        <path d={leaves.map(([a, l]) => { const [ex, ey] = tipOf(a, l * 0.55); return `M${n1(sx)},${n1(sy)} Q${n1(sx + (ex - sx) * 0.3)},${n1(ey + 4)} ${n1(ex)},${n1(ey)} `; }).join('')} stroke="#6d9b63" strokeWidth={1.3} fill="none" />
        {leaves.map(([a, l, w], i) => {
          const [bx, by] = tipOf(a, l * 0.55);
          const c = i % 2 ? '#79b873' : '#8fca86';
          const len = l * 0.75;
          let slits = '';
          const r = (a * Math.PI) / 180;
          const ux = Math.sin(r);
          const uy = -Math.cos(r);
          for (const t of [0.3, 0.52, 0.72]) {
            const mx = bx + ux * len * t;
            const my = by + uy * len * t;
            const hw = w * 2 * t * (1 - t) * 1.6;
            slits += `M${n1(mx - uy * hw * 0.3)},${n1(my + ux * hw * 0.3)} L${n1(mx - uy * hw * 1.05 + ux * 1.5)},${n1(my + ux * hw * 1.05 + uy * 1.5)} M${n1(mx + uy * hw * 0.35)},${n1(my - ux * hw * 0.35)} L${n1(mx + uy * hw * 1.05 + ux * 1.2)},${n1(my - ux * hw * 1.05 + uy * 1.2)} `;
          }
          return (
            <g key={i}>
              <path d={leafAt(bx, by, len, w, a)} fill={c} {...tol(c)} />
              <path d={veinAt(bx, by, len, a) + slits} stroke={shade(c, -0.4)} strokeOpacity={0.55} strokeWidth={0.9} strokeLinecap="round" />
            </g>
          );
        })}
      </g>
    );
  },
  'plant-cactus': () => {
    const [sx, sy] = iso(0.5, 0.5, 14);
    const g = '#94c98c';
    return (
      <g>
        <PlantPot c="#d8c9f1" h={14} band="#fff" />
        <path d={`M${n1(sx + 5)},${n1(sy - 12)} q6,0 6,-6 v-4 q0,-2.6 2,-2.6 q2,0 2,2.6 v4 q0,10 -10,10 Z`} fill={shade(g, 0.06)} {...tol(g)} />
        <path d={`M${n1(sx - 7)},${n1(sy)} V${n1(sy - 22)} q0,-7 7,-7 q7,0 7,7 V${n1(sy)} Q${n1(sx)},${n1(sy + 2)} ${n1(sx - 7)},${n1(sy)} Z`} fill={g} {...tol(g)} />
        <path d={`M${n1(sx + 1.6)},${n1(sy - 28.6)} q5,1 5.4,6.6 V${n1(sy)} q-2,1 -4,1.2 Z`} fill={shade(g, -0.14)} opacity={0.7} />
        <path d={`M${n1(sx - 3.5)},${n1(sy - 1)} V${n1(sy - 25)} M${n1(sx)},${n1(sy)} V${n1(sy - 28)} M${n1(sx + 3.5)},${n1(sy - 1)} V${n1(sy - 25)}`} stroke={shade(g, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} />
        <path d={`M${n1(sx - 5)},${n1(sy - 8)} l-1.4,-0.6 M${n1(sx - 5)},${n1(sy - 16)} l-1.4,-0.6 M${n1(sx - 2)},${n1(sy - 12)} l-1,-1 M${n1(sx + 2)},${n1(sy - 20)} l1,-1 M${n1(sx + 5)},${n1(sy - 6)} l1.4,-0.6 M${n1(sx + 5)},${n1(sy - 14)} l1.4,-0.6 M${n1(sx - 1.6)},${n1(sy - 22)} l-1,-1`} stroke="#fffaf0" strokeWidth={0.8} strokeLinecap="round" />
        <path d={`M${n1(sx - 5)},${n1(sy - 4)} V${n1(sy - 22)} q0,-4 3,-5`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
        <Bloom sx={sx} sy={sy - 29} c="#f28fae" r={3} />
      </g>
    );
  },
  'plant-succulents': () => {
    const rosette = (x: number, y: number, pc: string, leaf: string, z = 9, s = 1) => {
      const [sx, sy] = iso(x, y, z);
      const outer = [-80, -45, -15, 15, 45, 80].map((a) => leafAt(sx, sy + 1, 6 * s, 2.4 * s, a)).join('');
      const inner = [-40, 0, 40].map((a) => leafAt(sx, sy, 4.4 * s, 1.8 * s, a)).join('');
      return (
        <g>
          <Cyl cx={x} cy={y} z={0} r={0.11} h={9} c={pc} />
          <path d={outer} fill={leaf} {...tol(leaf)} strokeWidth={0.7} />
          <path d={inner} fill={shade(leaf, 0.2)} {...tol(leaf)} strokeWidth={0.6} />
        </g>
      );
    };
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.38} />
        <Top x={0.15} y={0.15} z={0.5}>
          <rect width={22} height={22} rx={3} fill={BIRCH} {...tol(BIRCH)} />
        </Top>
        {rosette(0.3, 0.32, '#f5b9cc', '#9cc7b6')}
        {rosette(0.66, 0.36, '#ffe5a3', '#a3cfa0', 9, 1.1)}
        {rosette(0.42, 0.68, '#bfdff0', '#b4c9a0', 9, 0.95)}
        <Bloom sx={iso(0.66, 0.36, 9)[0] + 1} sy={iso(0.66, 0.36, 9)[1] - 6} c="#f7a7bf" r={2} />
      </g>
    );
  },
  'plant-palm': () => {
    const [sx, sy] = iso(0.5, 0.5, 19);
    const fr = [-70, -42, -14, 14, 42, 70].map((a, i) => frondAt(sx, sy, 34 - Math.abs(a) * 0.12, 5, a, 0.45, 9 + (i % 2)));
    return (
      <g className="anim-sway">
        <PlantPot c="#fff1dc" r={0.25} h={18} band="#a8dcb6" />
        <path d={`M${n1(sx - 2)},${n1(sy)} q-1,-8 -3,-12 M${n1(sx + 2)},${n1(sy)} q1,-8 3,-12 M${n1(sx)},${n1(sy)} v-14`} stroke="#7a9a5a" strokeWidth={1.2} fill="none" />
        <path d={fr.filter((_, i) => i % 2).map((f) => f.d).join('')} fill="#7ab972" {...tol('#7ab972')} />
        <path d={fr.filter((_, i) => !(i % 2)).map((f) => f.d).join('')} fill={LEAF} {...tol(LEAF)} />
        <path d={fr.map((f) => f.rib).join('')} stroke="#5f9a5a" strokeOpacity={0.55} strokeWidth={0.7} fill="none" />
      </g>
    );
  },
  'plant-tulips': (c) => {
    const [sx, sy] = iso(0.5, 0.5, 12);
    const tips: Array<[number, number]> = [
      [-9, -26],
      [0, -32],
      [9, -27],
    ];
    return (
      <g>
        <PlantPot c="#bfdff0" r={0.2} h={12} band="#fff" />
        <path d={tips.map(([dx, dy]) => `M${n1(sx + dx * 0.3)},${n1(sy)} Q${n1(sx + dx * 0.4)},${n1(sy + dy * 0.6)} ${n1(sx + dx)},${n1(sy + dy)} `).join('')} stroke="#6d9b63" strokeWidth={1.5} fill="none" />
        <path d={leafAt(sx - 2, sy, 18, 3.4, -22) + leafAt(sx + 2, sy, 16, 3.2, 26)} fill={LEAF} {...tol(LEAF)} />
        <path d={veinAt(sx - 2, sy, 18, -22) + veinAt(sx + 2, sy, 16, 26)} stroke={shade(LEAF, -0.4)} strokeOpacity={0.45} strokeWidth={0.6} />
        <path d={tips.map(([dx, dy]) => { const x = sx + dx; const y = sy + dy; return `M${n1(x - 4)},${n1(y - 7)} l2,3 2,-3.6 2,3.6 2,-3 q0.4,7 -4,8 q-4.4,-1 -4,-8 Z `; }).join('')} fill={c} {...tol(c)} />
        <path d={tips.map(([dx, dy]) => `M${n1(sx + dx - 2.6)},${n1(sy + dy - 4)} q0,2.6 1.4,3.6 `).join('')} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.9} fill="none" strokeLinecap="round" />
      </g>
    );
  },
  'plant-bonsai': () => {
    const pad = (x: number, y: number, z: number, rx: number, c: string) => {
      const [sx, sy] = iso(x, y, z);
      return `M${n1(sx - rx)},${n1(sy)} q0,-${n1(rx * 0.55)} ${n1(rx * 0.5)},-${n1(rx * 0.55)} q${n1(rx * 0.25)},-${n1(rx * 0.3)} ${n1(rx * 0.6)},0 q${n1(rx * 0.5)},-${n1(rx * 0.1)} ${n1(rx * 0.9)},${n1(rx * 0.5)} q0,${n1(rx * 0.35)} -${n1(rx * 0.4)},${n1(rx * 0.35)} h-${n1(rx * 1.6)} q-${n1(rx * 0.4)},0 -${n1(rx * 0.4)},-${n1(rx * 0.35)} Z` + (c ? '' : '');
    };
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.32} />
        <Soft x={0.22} y={0.3} z={0} w={0.56} d={0.4} h={8} c="#7da7c9" r={2} top="#7b6a5a" />
        <Top x={0.26} y={0.34} z={8.1}>
          <ellipse cx={9} cy={6.4} rx={7} ry={4} fill="#9cc98e" />
        </Top>
        <path d={`M${I(0.5, 0.5, 8)} q-7,-8 1,-16 q6,-5 0,-12 M${I(0.5, 0.5, 18)} q5,-1 8,-6`} stroke="#8b6a55" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={`M${I(0.5, 0.5, 8)} q-7,-8 1,-16`} stroke="#b08a6c" strokeWidth={1} fill="none" strokeLinecap="round" />
        <path d={pad(0.36, 0.62, 26, 9, '') + pad(0.68, 0.4, 31, 8, '') + pad(0.48, 0.46, 42, 9, '')} fill="#92c98a" {...tol('#92c98a')} />
        <path d={`M${I(0.36, 0.62, 30)} m-5,0 q4,-3 8,-2 M${I(0.48, 0.46, 46)} m-5,0 q4,-3 8,-2 M${I(0.68, 0.4, 35)} m-4,0 q3,-2.4 6,-1.6`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
        <path d={`M${I(0.66, 0.6, 8.2)} m-2,0 a2,1.2 0 1 0 4,0 a2,1.2 0 1 0 -4,0`} fill="#d9d2c7" {...tol('#d9d2c7')} strokeWidth={0.6} />
      </g>
    );
  },
  'plant-snake': () => {
    const [sx, sy] = iso(0.5, 0.5, 14);
    const blades: Array<[number, number, number, string]> = [
      [-9, 28, -12, '#7fae74'],
      [-3, 36, -3, '#98c28b'],
      [3, 32, 5, '#7fae74'],
      [8, 26, 14, '#98c28b'],
    ];
    return (
      <g>
        <PlantPot c="#f6e3c6" r={0.2} h={14} band="#c6b3f2" />
        {blades.map(([dx, h, lean, c], i) => {
          const bx = sx + dx;
          const d = `M${n1(bx - 3)},${n1(sy)} Q${n1(bx - 4 + lean * 0.3)},${n1(sy - h * 0.6)} ${n1(bx + lean * 0.4)},${n1(sy - h)} Q${n1(bx + 4 + lean * 0.3)},${n1(sy - h * 0.6)} ${n1(bx + 3)},${n1(sy)} Z`;
          let bands = '';
          for (let k = 1; k < 5; k++) {
            const y = sy - (h * k) / 5.4;
            bands += `M${n1(bx - 2 + lean * 0.1 * k)},${n1(y)} q2,-1.4 4,0 `;
          }
          return (
            <g key={i}>
              <path d={d} fill={c} stroke="#e3d27a" strokeWidth={1} strokeLinejoin="round" />
              <path d={bands} stroke={shade(c, -0.35)} strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
            </g>
          );
        })}
      </g>
    );
  },
  'plant-lavender': () => {
    let stems = '';
    let buds = '';
    for (let i = 0; i < 9; i++) {
      const [sx, sy] = iso(0.2 + i * 0.075, 0.5 + (i % 2) * 0.06, 12);
      const h = 18 + ((i * 5) % 7);
      const lean = (i - 4) * 0.8;
      stems += `M${n1(sx)},${n1(sy)} q${n1(lean * 0.4)},-${n1(h * 0.5)} ${n1(lean)},-${n1(h)} `;
      for (let k = 0; k < 3; k++) {
        const bx = sx + lean * (1 - k * 0.06);
        const by = sy - h - 1 + k * 3;
        buds += `M${n1(bx - 1.8)},${n1(by)} a1.8,2 0 1 0 3.6,0 a1.8,2 0 1 0 -3.6,0 `;
      }
    }
    const [bx, by] = iso(0.7, 0.4, 40);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.4} />
        <path d={stems} stroke="#7fae74" strokeWidth={1.1} fill="none" />
        <path d={buds} fill="#b79be3" {...tol('#b79be3', 0.55)} strokeWidth={0.5} />
        <Soft x={0.14} y={0.3} z={0} w={0.72} d={0.4} h={12} c="#e8c9a5" r={2} top="#8b6a55" />
        <FaceY x={0.14} y={0.7} z={12}>
          <Seams d="M2 6 H21" c="#e8c9a5" o={0.3} />
        </FaceY>
        <g className="anim-bob sl-ambient">
          <ellipse cx={bx} cy={by} rx={3} ry={2.2} fill="#ffd86b" {...tol('#ffd86b')} strokeWidth={0.6} />
          <path d={`M${n1(bx - 0.6)},${n1(by - 2)} v4 M${n1(bx + 1.2)},${n1(by - 1.8)} v3.6`} stroke="#59483f" strokeWidth={0.8} />
          <path d={`M${n1(bx - 1)},${n1(by - 2)} q-2,-3 0,-3.4 q1.6,0.6 1,3.4 Z`} fill="#fff" opacity={0.85} />
        </g>
      </g>
    );
  },
  'plant-ficus': () => {
    const [tx, ty] = iso(0.5, 0.5, 16);
    return (
      <g className="anim-sway">
        <PlantPot c="#ffffff" r={0.25} h={16} band="#f7a7bf" />
        <path d={`M${n1(tx)},${n1(ty)} q-3,-8 0,-16 q3,-8 -1,-16 M${n1(tx)},${n1(ty)} q3,-8 0,-16 q-3,-8 1,-16`} stroke="#a07a5c" strokeWidth={1.8} fill="none" />
        <Ball cx={0.45} cy={0.55} z={54} r={13} c="#86c07f" />
        <Ball cx={0.62} cy={0.38} z={64} r={11} c="#9ed096" />
        <Ball cx={0.34} cy={0.4} z={68} r={9.5} c="#acd9a2" />
        <path d={leafAt(tx - 12, ty - 30, 6, 2.4, -60) + leafAt(tx + 13, ty - 42, 6, 2.4, 70) + leafAt(tx - 4, ty - 60, 6, 2.4, -20) + leafAt(tx + 8, ty - 26, 5, 2.2, 120)} fill="#79b873" {...tol('#79b873')} strokeWidth={0.7} />
        <path d={leafAt(iso(0.82, 0.74, 0)[0], iso(0.82, 0.74, 0)[1], 5, 2.2, 100)} fill="#c9d77f" {...tol('#c9d77f')} strokeWidth={0.6} />
      </g>
    );
  },
  'balcony-planter': (c) => {
    let stems = '';
    const blooms: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const [sx, sy] = iso(0.18 + i * 0.13, 0.45 + (i % 2) * 0.08, 14);
      const h = 9 + ((i * 3) % 5);
      stems += `M${n1(sx)},${n1(sy)} q${i % 2 ? 2 : -2},-${n1(h / 2)} ${i % 2 ? 1 : -1},-${h} `;
      blooms.push([sx + (i % 2 ? 1 : -1), sy - h]);
    }
    const leaves = blooms.map(([x, y], i) => leafAt(x, y + 6, 5, 2.2, i % 2 ? 50 : -50)).join('');
    const [tx, ty] = iso(0.86, 0.5, 14);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.42} />
        <path d={stems} stroke="#6fae6a" strokeWidth={1} fill="none" />
        <path d={leaves} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
        {blooms.map(([x, y], i) => (
          <Bloom key={i} sx={x} sy={y} c={i % 3 === 1 ? '#fff6e9' : c} r={2.6} />
        ))}
        <Soft x={0.08} y={0.3} z={0} w={0.84} d={0.4} h={14} c="#e8a27f" r={2} top="#8b6a55" />
        <FaceY x={0.08} y={0.7} z={14}>
          <path d="M2 3 H24.9" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} strokeLinecap="round" />
          <path d="M5 8 a1.4 1.4 0 1 1 0.1 0 M13.4 8 a1.4 1.4 0 1 1 0.1 0 M21.8 8 a1.4 1.4 0 1 1 0.1 0" fill={shade('#e8a27f', -0.25)} />
          <path d="M2 12 q1 3 0 7 M8 12 q2 4 1 9 M18 12 q-1 3 0 6 M23 12 q1 4 -1 8" stroke="#6fae6a" strokeWidth={1} fill="none" />
          <path d="M2.6 16 l-1.4 1 M8.8 18 l1.4 0.8 M18 16 l-1.4 0.6 M22.6 17 l1.4 0.8" stroke={LEAF} strokeWidth={2} strokeLinecap="round" />
        </FaceY>
        <path d={`M${n1(tx)},${n1(ty)} l3,-8 M${n1(tx + 1.6)},${n1(ty - 10)} m-1.6,0 a2,2.6 0 1 0 4,0 a2,2.6 0 1 0 -4,0`} stroke="#c9ccd4" strokeWidth={1.2} fill="#d6d6de" />
      </g>
    );
  },

  /* ───────── garden ───────── */
  'garden-bench': (c) => {
    const iron = '#6e6770';
    const side = (x: number) => (
      <path d={`M${I(x, 0.72, 0)} q1,-8 0,-15 M${I(x, 0.3, 0)} q-1,-8 0,-15 M${I(x, 0.72, 15)} L${I(x, 0.3, 15)} M${I(x, 0.72, 15)} q-2,6 0,10 q3,2 3,-2 M${I(x, 0.26, 15)} L${I(x, 0.22, 40)} M${I(x, 0.6, 22)} a2.2,2.2 0 1 1 3,2`} stroke={iron} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    );
    return (
      <g>
        <Shadow cx={1} cy={0.5} r={0.88} />
        {side(0.18)}
        <Soft x={0.08} y={0.2} z={25} w={1.84} d={0.05} h={5} c={c} r={1.4} />
        <Soft x={0.08} y={0.2} z={33} w={1.84} d={0.05} h={5} c={c} r={1.4} />
        {[0.3, 0.46, 0.62].map((y) => (
          <Soft key={y} x={0.08} y={y} z={15} w={1.84} d={0.13} h={3} c={c} r={1.2} />
        ))}
        <Top x={0.5} y={0.42} z={18.2}>
          <path d="M0 0 l9 -1 l1 6 l-9 1 Z" fill="#9fb6e0" {...tol('#9fb6e0')} />
          <path d="M1.4 0.6 l7 -0.8" stroke="#fff" strokeWidth={0.8} />
        </Top>
        {side(1.82)}
        {(() => {
          const [bx, by] = iso(1.55, 0.22, 38);
          return (
            <g>
              <path d={`M${n1(bx - 4)},${n1(by)} q0,-5 4,-5 q2,-3 4,0 l2.6,1 -2.4,0.8 q0,3.2 -4,3.2 Z`} fill="#9fd3f0" {...tol('#9fd3f0')} />
              <path d={`M${n1(bx - 4)},${n1(by - 1)} l-3,-1`} stroke="#9fd3f0" strokeWidth={1.6} strokeLinecap="round" />
              <circle cx={bx + 2.2} cy={by - 5} r={0.6} fill="#39473e" />
              <path d={`M${n1(bx - 1)},${n1(by)} v2 M${n1(bx + 1)},${n1(by)} v2`} stroke="#c9a46a" strokeWidth={0.7} />
            </g>
          );
        })()}
      </g>
    );
  },
  'patio-set': (c) => {
    const chair = (x: number, y: number) => (
      <g>
        <Leg x={x - 0.16} y={y + 0.16} h={16} c="#6e6770" w={2} />
        <Leg x={x + 0.16} y={y + 0.16} h={16} c="#6e6770" w={2} />
        <Leg x={x + 0.16} y={y - 0.16} h={34} c="#6e6770" w={2} />
        <Leg x={x - 0.16} y={y - 0.16} h={34} c="#6e6770" w={2} />
        <Cyl cx={x} cy={y} z={16} r={0.2} h={2.4} c={shade(c, 0.1)} />
        <path d={`M${I(x - 0.16, y - 0.16, 34)} Q${I(x, y - 0.18, 40)} ${I(x + 0.16, y - 0.16, 34)}`} stroke="#6e6770" strokeWidth={2} fill="none" />
      </g>
    );
    const [ux, uy] = iso(1, 1, 88);
    return (
      <g>
        <Shadow cx={1} cy={1} r={0.9} />
        {chair(0.5, 0.5)}
        {chair(1.5, 0.6)}
        <Leg x={1} y={1} h={26} c="#6e6770" w={3} taper={1} />
        <path d={`M${I(1, 1, 0)} m-8,0 q8,-5 16,0 M${I(1, 1, 0)} m0,0 v-3`} stroke="#6e6770" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Cyl cx={1} cy={1} z={26} r={0.32} h={3} c="#f2efe9" />
        <path d={`M${I(1, 1, 29)} V${n1(uy)}`} stroke="#c9a46a" strokeWidth={1.6} />
        <Mug x={0.86} y={1.12} z={29} c="#fffaf3" steam />
        <path d={`M${I(1.14, 0.94, 29.4)} m-3,0 a3,1.6 0 1 0 6,0 a3,1.6 0 1 0 -6,0`} fill="#ef6f86" {...tol('#ef6f86')} strokeWidth={0.6} />
        {chair(0.6, 1.5)}
        <path d={`M${n1(ux - 34)},${n1(uy + 12)} Q${n1(ux - 20)},${n1(uy - 8)} ${n1(ux)},${n1(uy - 10)} Q${n1(ux + 20)},${n1(uy - 8)} ${n1(ux + 34)},${n1(uy + 12)} Q${n1(ux + 26)},${n1(uy + 9)} ${n1(ux + 17)},${n1(uy + 14)} Q${n1(ux + 9)},${n1(uy + 10)} ${n1(ux)},${n1(uy + 15)} Q${n1(ux - 9)},${n1(uy + 10)} ${n1(ux - 17)},${n1(uy + 14)} Q${n1(ux - 26)},${n1(uy + 9)} ${n1(ux - 34)},${n1(uy + 12)} Z`} fill={c} {...tol(c)} />
        <path d={`M${n1(ux)},${n1(uy - 10)} Q${n1(ux + 6)},${n1(uy + 2)} ${n1(ux + 17)},${n1(uy + 14)} M${n1(ux)},${n1(uy - 10)} Q${n1(ux - 6)},${n1(uy + 2)} ${n1(ux - 17)},${n1(uy + 14)} M${n1(ux)},${n1(uy - 10)} V${n1(uy + 15)}`} stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.8} fill="none" />
        <path d={`M${n1(ux)},${n1(uy - 10)} Q${n1(ux + 20)},${n1(uy - 8)} ${n1(ux + 34)},${n1(uy + 12)} Q${n1(ux + 26)},${n1(uy + 9)} ${n1(ux + 17)},${n1(uy + 14)} Q${n1(ux + 6)},${n1(uy + 2)} ${n1(ux)},${n1(uy - 10)} Z`} fill="#fff" opacity={0.4} />
        <path d={`M${n1(ux - 26)},${n1(uy + 4)} Q${n1(ux - 16)},${n1(uy - 6)} ${n1(ux - 4)},${n1(uy - 8)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <circle cx={ux} cy={uy - 11.6} r={1.6} fill={BRASS} />
      </g>
    );
  },
  fountain: () => {
    const stone = '#ece6f0';
    const water = '#a9d8ec';
    const [cx, cy] = iso(1, 1, 0);
    return (
      <g>
        <Shadow cx={1} cy={1} r={0.95} />
        <Cyl cx={1} cy={1} z={0} r={0.86} h={13} c={stone} />
        <ellipse cx={cx} cy={cy - 13} rx={0.72 * 45} ry={0.72 * 22.6} fill={water} />
        <ellipse className="anim-ripple sl-ambient" cx={cx} cy={cy - 13} rx={12} ry={6} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
        <path d={`M${n1(cx - 22)},${n1(cy - 15)} q6,-2 12,0 M${n1(cx + 10)},${n1(cy - 8)} q6,-2 12,0`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" />
        <path d={`M${n1(cx - 20)},${n1(cy - 6)} a4,2 0 1 1 6,1 l-3,-1 Z`} fill="#9ccf93" {...tol('#9ccf93')} strokeWidth={0.6} />
        <path d={`M${n1(cx + 18)},${n1(cy - 20)} l1.6,0.6`} stroke="#f2bd4b" strokeWidth={1.6} strokeLinecap="round" />
        <Cyl cx={1} cy={1} z={0} r={0.13} h={36} c={stone} />
        <Cyl cx={1} cy={1} z={34} r={0.4} h={5} c={stone} top={water} />
        <Cyl cx={1} cy={1} z={39} r={0.07} h={14} c={stone} />
        <Cyl cx={1} cy={1} z={52} r={0.18} h={3} c={stone} top={water} />
        <Ball cx={1} cy={1} z={58} r={2.6} c={stone} />
        <path className="anim-shimmer" d={`M${n1(cx)},${n1(cy - 60)} q-10,-4 -14,4 v8 M${n1(cx)},${n1(cy - 60)} q10,-4 14,4 v8 M${n1(cx - 6)},${n1(cy - 38)} q-12,0 -16,22 M${n1(cx + 6)},${n1(cy - 38)} q12,0 16,22`} stroke={water} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={`M${n1(cx - 15)},${n1(cy - 43)} v1.2 M${n1(cx + 15)},${n1(cy - 43)} v1.2 M${n1(cx - 22)},${n1(cy - 18)} v1.2 M${n1(cx + 22)},${n1(cy - 18)} v1.2`} stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
        <path d={`M${n1(cx - 36)},${n1(cy - 4)} a40,20 0 0 1 20,-14`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      </g>
    );
  },
  'flower-bed': (c) => {
    const greens = [0.22, 0.5, 0.78]
      .flatMap((y) => [0.22, 0.5, 0.78].map((x) => { const [sx, sy] = iso(x, y, 8); return leafAt(sx, sy, 6, 2.6, -45) + leafAt(sx, sy, 6, 2.6, 40); }))
      .join('');
    return (
      <g>
        <Soft x={0.04} y={0.04} z={0} w={0.92} d={0.92} h={7} c="#d9b38c" top="#8b6a55" r={2} />
        <FaceY x={0.04} y={0.96} z={7}>
          <Seams d="M9.8 0 V7 M19.6 0 V7" c="#d9b38c" o={0.3} />
        </FaceY>
        <FaceX x={0.96} y={0.96} z={7}>
          <Seams d="M9.8 0 V7 M19.6 0 V7" c="#d9b38c" o={0.3} />
        </FaceX>
        <path d={greens} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
        {[0.22, 0.5, 0.78].flatMap((y, j) =>
          [0.22, 0.5, 0.78].map((x, i) => {
            const [sx, sy] = iso(x, y, 15);
            return <Bloom key={`${i}${j}`} sx={sx} sy={sy - ((i + j) % 2) * 2} c={(i + j) % 2 ? '#fff6e9' : c} r={3} />;
          }),
        )}
        <path d={`M${I(0.86, 0.12, 6)} l4,-10`} stroke="#9c6c4a" strokeWidth={1.4} strokeLinecap="round" />
        <path d={`M${I(0.86, 0.12, 14)} m4,-2 l2,-6 h4 l-2,6 Z`} fill="#c9ccd4" {...tol('#c9ccd4')} strokeWidth={0.6} />
      </g>
    );
  },
  tree: (c) => (
    <g className="anim-sway">
      <Shadow cx={0.5} cy={0.5} r={0.52} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 0);
        return (
          <g>
            <path d={`M${n1(sx - 9)},${n1(sy + 1)} q5,-2 6,-8 V${n1(sy - 40)} h6 V${n1(sy - 7)} q1,6 7,8 q-6,2 -10,0.4 q-4,1.6 -9,-0.4 Z`} fill="#b58463" {...tol('#b58463')} />
            <path d={`M${n1(sx + 1)},${n1(sy - 4)} V${n1(sy - 36)} M${n1(sx + 3)},${n1(sy - 28)} l6,-8`} stroke="#8b6247" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
            <path d={`M${n1(sx - 2)},${n1(sy - 10)} V${n1(sy - 34)}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={1} strokeLinecap="round" />
          </g>
        );
      })()}
      <Ball cx={0.32} cy={0.62} z={46} r={15} c={shade(c, -0.08)} />
      <Ball cx={0.72} cy={0.36} z={50} r={14} c={shade(c, -0.02)} />
      <Ball cx={0.5} cy={0.5} z={62} r={21} c={c} />
      <Ball cx={0.4} cy={0.42} z={84} r={13} c={shade(c, 0.12)} />
      {(() => {
        const [sx, sy] = iso(0.5, 0.5, 62);
        const dots = [
          [-14, 6],
          [10, -6],
          [-4, -14],
          [16, 10],
          [-18, -6],
          [4, 12],
        ];
        return (
          <g>
            <path d={dots.map(([dx, dy]) => `M${n1(sx + dx - 1.8)},${n1(sy + dy)} a1.8,1.8 0 1 0 3.6,0 a1.8,1.8 0 1 0 -3.6,0 `).join('')} fill={c === '#9fcf97' ? '#ef6f86' : '#fff6f9'} {...tol(c === '#9fcf97' ? '#ef6f86' : '#f7c1d3')} strokeWidth={0.6} />
            <path d={`M${n1(sx + 8)},${n1(sy + 30)} q-3,0 -3,-3 q3,-2 6,0 q0,3 -3,3 Z`} fill="#c98f5f" {...tol('#c98f5f')} />
            <path d={`M${n1(sx + 5)},${n1(sy + 27.4)} h6`} stroke="#8b6247" strokeWidth={0.8} />
          </g>
        );
      })()}
    </g>
  ),
  bush: () => {
    const [sx, sy] = iso(0.5, 0.5, 14);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.42} />
        <Ball cx={0.36} cy={0.58} z={11} r={11} c="#86c07f" />
        <Ball cx={0.66} cy={0.4} z={12} r={11} c="#93c98b" />
        <Ball cx={0.5} cy={0.5} z={18} r={12} c="#a5d59b" />
        <path d={leafAt(sx - 13, sy + 4, 5, 2, -70) + leafAt(sx + 12, sy - 4, 5, 2, 70) + leafAt(sx - 2, sy - 12, 5, 2, -10)} fill="#93c98b" {...tol('#93c98b')} strokeWidth={0.6} />
        <path d={[[-6, -4], [4, -8], [7, 2], [-9, 4], [0, 4]].map(([dx, dy]) => `M${n1(sx + dx - 1.6)},${n1(sy + dy)} a1.6,1.6 0 1 0 3.2,0 a1.6,1.6 0 1 0 -3.2,0 `).join('')} fill="#f5b9cc" {...tol('#f5b9cc')} strokeWidth={0.6} />
        <path d={`M${n1(sx - 6.6)},${n1(sy - 4.6)} l0.6,0`} stroke="#fff" strokeWidth={0.8} strokeLinecap="round" />
      </g>
    );
  },
  mailbox: (c) => (
    <g>
      <Shadow cx={0.5} cy={0.5} r={0.22} />
      <Box x={0.44} y={0.44} z={0} w={0.12} d={0.12} h={28} c={WALNUT} />
      <path d={`M${I(0.5, 0.56, 4)} q-3,-2 -4,-6 M${I(0.5, 0.56, 6)} q3,-2 3,-7`} stroke="#7fbe72" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Soft x={0.28} y={0.36} z={28} w={0.44} d={0.28} h={10} c={c} r={2} />
      <FaceX x={0.72} y={0.64} z={38}>
        <path d="M0 0 Q4.5 -6 9 0 V-0.1 Z" fill={c} {...tol(c)} />
      </FaceX>
      <FaceY x={0.28} y={0.64} z={38}>
        <path d="M0 0 Q7 -8 14 0 Z" fill={shade(c, 0.12)} {...tol(c)} />
        <path d="M3 -1.4 Q7 -6 11 -1.4" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <rect x={2} y={2} width={10} height={6} rx={1} fill="none" {...tol(c, 0.45)} />
        <circle cx={7} cy={5} r={0.9} fill={BRASS} />
        <path d="M3 -2 l6 -3 l1 2.4 l-6 2.6 Z" fill={CREAM} {...tol('#e7d8c6')} strokeWidth={0.6} />
        <path d="M4.6 -2.4 l3 -1.4" stroke="#ef6f86" strokeWidth={0.8} />
      </FaceY>
      <path d={`M${I(0.72, 0.42, 34)} v-12 h5 v4 h-5`} fill="#ef6f86" stroke="#ef6f86" strokeWidth={1.4} strokeLinejoin="round" />
    </g>
  ),
  'lamp-post': () => {
    const iron = '#6e6770';
    const [sx, sy] = iso(0.5, 0.5, 84);
    return (
      <g>
        <Glow sx={sx} sy={sy - 8} rx={22} ry={22} />
        <Shadow cx={0.5} cy={0.5} r={0.2} />
        <Cyl cx={0.5} cy={0.5} z={0} r={0.12} h={6} c={iron} />
        <Cyl cx={0.5} cy={0.5} z={6} r={0.06} h={6} c={iron} />
        <path d={`M${I(0.5, 0.5, 12)} V${n1(sy)}`} stroke={iron} strokeWidth={2.6} />
        <path d={`M${I(0.5, 0.5, 12)} m-0.6,-2 V${n1(sy + 4)}`} stroke="#fff" strokeOpacity={0.4} strokeWidth={0.6} />
        <path d={`M${n1(sx)},${n1(sy + 6)} q-6,0 -6,-4 q0,-3 3,-2 M${n1(sx)},${n1(sy + 6)} q6,0 6,-4 q0,-3 -3,-2`} stroke={iron} strokeWidth={1.2} fill="none" />
        <path d={`M${n1(sx - 6)},${n1(sy - 2)} h12 l-2,-16 h-8 Z`} fill="#fff3b8" {...tol('#c9a46a')} />
        <path d={`M${n1(sx)},${n1(sy - 2)} v-16 M${n1(sx - 4)},${n1(sy - 6)} l1,-8`} stroke={iron} strokeOpacity={0.6} strokeWidth={0.8} />
        <path d={`M${n1(sx - 8)},${n1(sy - 18)} h16 l-5,-5 h-6 Z`} fill={iron} {...tol(iron)} />
        <path d={`M${n1(sx)},${n1(sy - 23)} v-3`} stroke={iron} strokeWidth={1.6} strokeLinecap="round" />
        <circle cx={sx} cy={sy - 27} r={1.4} fill={iron} />
        <path d={`M${I(0.5, 0.5, 40)} m1.4,0 q6,2 4,8 q-1,3 -3,2`} stroke="#7fbe72" strokeWidth={1} fill="none" />
        <path d={leafAt(iso(0.5, 0.5, 40)[0] + 5, iso(0.5, 0.5, 40)[1] + 5, 4, 1.8, 120) + leafAt(iso(0.5, 0.5, 40)[0] + 3, iso(0.5, 0.5, 40)[1] - 1, 4, 1.8, 40)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.5} />
      </g>
    );
  },
  'street-lamp': () => {
    const iron = '#5d6a73';
    const [px, py] = iso(0.3, 0.3, 0);
    const top = py - 92;
    const [hx, hy] = [px + 22, top + 8];
    return (
      <g>
        <Glow sx={hx} sy={hy + 14} rx={26} ry={20} />
        <Shadow cx={0.3} cy={0.3} r={0.2} />
        <Cyl cx={0.3} cy={0.3} z={0} r={0.13} h={8} c={iron} />
        <path d={`M${n1(px)},${n1(py - 8)} V${n1(top)}`} stroke={iron} strokeWidth={3} />
        <path d={`M${n1(px - 0.8)},${n1(py - 10)} V${n1(top + 4)}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={0.7} />
        <path d={`M${n1(px - 3)},${n1(py - 30)} h6`} stroke={iron} strokeWidth={2.4} strokeLinecap="round" />
        <path d={`M${n1(px)},${n1(top)} Q${n1(px + 2)},${n1(top - 6)} ${n1(px + 12)},${n1(top - 4)} Q${n1(hx)},${n1(top - 3)} ${n1(hx)},${n1(hy - 4)} M${n1(px)},${n1(top + 10)} q10,0 12,-10`} stroke={iron} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <path d={`M${n1(px + 4)},${n1(top + 5)} a2.6,2.6 0 1 1 3,-2`} stroke={iron} strokeWidth={1} fill="none" />
        <path d={`M${n1(hx - 6)},${n1(hy - 3)} h12 l-3,-3 h-6 Z`} fill={iron} {...tol(iron)} />
        <path d={`M${n1(hx - 5)},${n1(hy - 3)} h10 l-1.6,13 h-6.8 Z`} fill="#fff1b8" {...tol('#c9a46a')} />
        <path d={`M${n1(hx)},${n1(hy - 3)} v13`} stroke={iron} strokeOpacity={0.6} strokeWidth={0.8} />
        <path d={`M${n1(hx - 4)},${n1(hy + 10)} h8 l-2,3 h-4 Z`} fill={iron} />
        <path d={`M${n1(hx - 3.6)},${n1(hy - 1)} l0.6,8`} stroke="#fff" strokeOpacity={0.8} strokeWidth={0.9} strokeLinecap="round" />
        <path d={`M${n1(px)},${n1(py - 48)} h6 v8 h-6`} fill="#9fd3f0" stroke="#7fb4c9" strokeWidth={0.8} />
        <path d={`M${n1(px + 1.6)},${n1(py - 45)} h3 M${n1(px + 1.6)},${n1(py - 43)} h2`} stroke="#fff" strokeWidth={0.7} />
      </g>
    );
  },
  pillar: (c) => {
    let flutes = '';
    for (const t of [-0.6, -0.2, 0.2, 0.6]) {
      const [sx, sy] = iso(0.5, 0.5, 0);
      const dx = t * 0.17 * 45;
      const dy = Math.sqrt(1 - t * t) * 0.17 * 22.6;
      flutes += `M${n1(sx + dx)},${n1(sy + dy - 14)} V${n1(sy + dy - 80)} `;
    }
    const [vx, vy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.36} />
        <Soft x={0.18} y={0.18} z={0} w={0.64} d={0.64} h={6} c={shade(c, -0.05)} r={1.5} />
        <Cyl cx={0.5} cy={0.5} z={6} r={0.24} h={5} c={c} />
        <Cyl cx={0.5} cy={0.5} z={11} r={0.17} h={73} c={c} />
        <path d={flutes} stroke={shade(c, -0.45)} strokeOpacity={0.22} strokeWidth={0.8} />
        <path d={`M${n1(vx - 5.5)},${n1(vy - 14)} V${n1(vy - 80)}`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
        <Cyl cx={0.5} cy={0.5} z={84} r={0.23} h={4} c={c} />
        <Soft x={0.16} y={0.16} z={88} w={0.68} d={0.68} h={6} c={shade(c, 0.04)} r={1.5} />
        <path d={`M${n1(vx - 6)},${n1(vy - 6)} q-4,-10 2,-18 q6,-8 -1,-18 q-6,-8 2,-16 q5,-6 2,-14`} stroke="#6fae6a" strokeWidth={1.1} fill="none" />
        <path d={leafAt(vx - 8, vy - 14, 5, 2.2, -70) + leafAt(vx - 2, vy - 26, 5, 2.2, 60) + leafAt(vx - 8, vy - 40, 5, 2.2, -60) + leafAt(vx - 2, vy - 52, 5, 2.2, 70) + leafAt(vx - 5, vy - 62, 4.6, 2, -40) + leafAt(vx - 4, vy - 8, 4.6, 2, 50)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
        <Bloom sx={vx - 3} sy={vy - 34} c="#f7a7bf" r={2.2} />
      </g>
    );
  },
  birdbath: () => {
    const stone = '#ece6f0';
    const [sx, sy] = iso(0.5, 0.5, 0);
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.3} />
        <Cyl cx={0.5} cy={0.5} z={0} r={0.18} h={4} c={stone} />
        <path d={`M${n1(sx - 4)},${n1(sy - 4)} q2,-10 -1,-20 h10 q-3,10 -1,20 Z`} fill={stone} {...tol(stone)} />
        <path d={`M${n1(sx + 1.6)},${n1(sy - 4)} q-1,-10 1,-20 h2.4 q-3,10 -1,20 Z`} fill={shade(stone, -0.12)} />
        <path d={`M${n1(sx - 15)},${n1(sy - 26)} q2,6 15,6.6 q13,-0.6 15,-6.6 Z`} fill={stone} {...tol(stone)} />
        <ellipse cx={sx} cy={sy - 26} rx={15} ry={7} fill={shade(stone, 0.2)} {...tol(stone)} />
        <ellipse cx={sx} cy={sy - 25.6} rx={11.6} ry={5.2} fill="#a9d8ec" />
        <ellipse className="anim-ripple sl-ambient" cx={sx - 2} cy={sy - 25.6} rx={4} ry={2} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
        <g transform={`translate(${n1(sx + 10)} ${n1(sy - 29)})`}>
          <path d="M-4 0 q0,-5 4,-5 q2,-3 4.4,0 l2.6,1 -2.4,0.8 q0,3.2 -4.6,3.2 Z" fill="#f7a7bf" {...tol('#f7a7bf')} />
          <path d="M-4 -1 l-3 -1.4" stroke="#f7a7bf" strokeWidth={1.6} strokeLinecap="round" />
          <circle cx={2.2} cy={-5} r={0.6} fill="#39473e" />
          <path d="M-1.6 -2 q1.6 -2 3 0" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} fill="none" />
        </g>
      </g>
    );
  },
  pond: () => (
    <g>
      <Top x={0} y={0} z={0.5}>
        <path d="M10 30 C 6 12 30 4 46 10 C 62 16 60 44 44 54 C 28 62 12 50 10 30 Z" fill="#cbbca9" stroke="#bfae98" strokeWidth={6} strokeLinejoin="round" />
        <path d="M10 30 C 6 12 30 4 46 10 C 62 16 60 44 44 54 C 28 62 12 50 10 30 Z" fill="#9fd2e8" stroke="#efe7dc" strokeWidth={3.4} strokeDasharray="5 1.4" strokeLinejoin="round" />
        <path d="M18 24 C 20 16 32 12 40 16" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <path d="M26 26 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M26 26 l6 -2 l-1 -3 Z M41 41 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z" fill="#9ccf93" {...tol('#9ccf93')} />
        <path d="M27 24.4 a1.6 1.6 0 1 1 0.1 0 M25 26 a1.6 1.6 0 1 1 0.1 0 M28.4 26.6 a1.6 1.6 0 1 1 0.1 0" fill="#f7a7bf" />
        <circle cx={26.8} cy={26} r={0.8} fill="#ffd86b" />
        <path d="M34 34 q4 -2 6 1 q-3 3 -6 1 l-2.4 1.4 0.6 -2.4 -0.6 -2.4 Z" fill="#f2a07b" />
        <ellipse className="anim-ripple sl-ambient" cx={20} cy={42} rx={4} ry={4} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} />
      </Top>
      {(() => {
        const [sx, sy] = iso(1.4, 0.3, 0);
        return (
          <g>
            <path d={`M${n1(sx - 3)},${n1(sy)} q-1,-12 -3,-20 M${n1(sx)},${n1(sy)} v-24 M${n1(sx + 3)},${n1(sy)} q2,-10 5,-16`} stroke="#6fae6a" strokeWidth={1.1} fill="none" />
            <path d={`M${n1(sx - 7)},${n1(sy - 21)} v-5 M${n1(sx)},${n1(sy - 25)} v-6 M${n1(sx + 8)},${n1(sy - 17)} v-4`} stroke="#9c6c4a" strokeWidth={2.4} strokeLinecap="round" />
            <path d={leafAt(sx - 1, sy, 14, 1.6, -10) + leafAt(sx + 1, sy, 12, 1.6, 18)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
          </g>
        );
      })()}
    </g>
  ),
  'veggie-patch': () => {
    let carrots = '';
    let tops = '';
    for (const y of [0.25, 0.5, 0.75]) {
      const [sx, sy] = iso(0.3, y, 7);
      carrots += `M${n1(sx - 2)},${n1(sy)} h4 l-2,2.4 Z `;
      tops += leafAt(sx, sy - 0.4, 6, 1.6, -25) + leafAt(sx, sy - 0.4, 7, 1.6, 0) + leafAt(sx, sy - 0.4, 6, 1.6, 25);
    }
    return (
      <g>
        <Shadow cx={0.5} cy={0.5} r={0.48} />
        <Soft x={0.05} y={0.05} z={0} w={0.9} d={0.9} h={7} c="#c99a72" top="#8b6a55" r={2} />
        <FaceY x={0.05} y={0.95} z={7}>
          <Seams d="M2 3.5 H26.8" c="#c99a72" o={0.3} />
        </FaceY>
        <FaceX x={0.95} y={0.95} z={7}>
          <Seams d="M2 3.5 H26.8" c="#c99a72" o={0.3} />
        </FaceX>
        <Top x={0.05} y={0.05} z={7.1}>
          <Seams d="M4 9 H25 M4 19 H25" c="#8b6a55" o={0.45} />
        </Top>
        <path d={tops} fill="#8fc488" {...tol('#8fc488')} strokeWidth={0.6} />
        <path d={carrots} fill="#f2a07b" />
        {[0.25, 0.5, 0.75].map((y) => (
          <g key={y}>
            <Ball cx={0.7} cy={y} z={10} r={4.6} c="#a8d69c" />
            <path d={`M${I(0.7, y, 10)} m-2.4,1 q2.4,-3 4.8,0`} stroke={shade('#a8d69c', -0.35)} strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
          </g>
        ))}
        <path d={`M${I(0.9, 0.1, 6)} v-14`} stroke="#c9a46a" strokeWidth={1.2} />
        <rect x={iso(0.9, 0.1, 20)[0] - 4} y={iso(0.9, 0.1, 20)[1] - 3} width={8} height={5} rx={1} fill={CREAM} {...tol('#e7d8c6')} strokeWidth={0.6} />
        <path d={`M${n1(iso(0.9, 0.1, 20)[0] - 2)},${n1(iso(0.9, 0.1, 20)[1] - 0.5)} h4`} stroke="#f2a07b" strokeWidth={1} />
      </g>
    );
  },
  'garden-bridge': (c) => {
    const H = 18;
    const deckZ = (x: number) => H * Math.sin(Math.PI * Math.min(1, Math.max(0, x / 2))) + 2;
    const xs = Array.from({ length: 13 }).map((_, i) => 0.02 + (i * 1.96) / 12);
    const side = (y: number) => xs.map((x, i) => `${i ? 'L' : 'M'}${I(x, y, deckZ(x))}`).join(' ') + ` L${I(1.98, y, 0)} L${I(0.02, y, 0)} Z`;
    const top = xs.map((x, i) => `${i ? 'L' : 'M'}${I(x, 0.2, deckZ(x))}`).join(' ') + ' ' + [...xs].reverse().map((x) => `L${I(x, 0.8, deckZ(x))}`).join(' ') + ' Z';
    let planks = '';
    for (let i = 1; i < 12; i++) planks += `M${I(xs[i], 0.2, deckZ(xs[i]))} L${I(xs[i], 0.8, deckZ(xs[i]))} `;
    const rail = (y: number) => xs.map((x, i) => `${i ? 'L' : 'M'}${I(x, y, deckZ(x) + 14)}`).join(' ');
    const posts = (y: number) => [0.1, 0.55, 1, 1.45, 1.9].map((x) => `M${I(x, y, deckZ(x))} L${I(x, y, deckZ(x) + 14)}`).join(' ');
    return (
      <g>
        <Shadow cx={1} cy={0.5} r={0.92} />
        <path d={`M${I(0.4, 0.5, 0.5)} q20,-4 40,6`} stroke="#9fd2e8" strokeWidth={6} strokeLinecap="round" opacity={0.7} />
        <path d={posts(0.22)} stroke={shade(c, -0.1)} strokeWidth={2.2} strokeLinecap="round" />
        <path d={rail(0.22)} stroke={shade(c, -0.4)} strokeOpacity={0.6} strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={rail(0.22)} stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={top} fill={shade(c, 0.18)} {...tol(c)} />
        <path d={planks} stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} />
        <path d={side(0.8)} fill={c} {...tol(c)} />
        <path d={`M${I(0.5, 0.8, 0)} Q${I(1, 0.8, 24)} ${I(1.5, 0.8, 0)}`} fill={shade(c, -0.35)} opacity={0.5} />
        <path d={posts(0.78)} stroke={shade(c, -0.1)} strokeWidth={2.2} strokeLinecap="round" />
        <path d={rail(0.78)} stroke={shade(c, -0.4)} strokeOpacity={0.6} strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={rail(0.78)} stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={rail(0.78)} transform="translate(0 -0.8)" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.6} fill="none" />
        <path d={`M${I(1.36, 0.8, deckZ(1.36) + 14)} m0,0 v5`} stroke="#ef6f86" strokeWidth={1.2} />
        <path d={`M${I(1.36, 0.8, deckZ(1.36) + 9)} m-2.2,0 a2.2,2.6 0 1 0 4.4,0 a2.2,2.6 0 1 0 -4.4,0`} fill="#ffe5a3" {...tol('#f2bd4b')} strokeWidth={0.6} />
      </g>
    );
  },
  'stepping-stones': () => {
    const stone = '#ece6dc';
    const stones: Array<[number, number, number, number]> = [
      [9, 8, 6, 4.5],
      [21, 13, 5.5, 4],
      [11, 22, 6, 4.6],
      [24, 26, 4.5, 3.6],
    ];
    const blob = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y} q0 ${-ry} ${rx} ${-ry} q${rx} 0 ${rx} ${ry} q0 ${ry * 0.9} ${-rx} ${ry} q${-rx} 0 ${-rx} ${-ry} Z `;
    return (
      <g>
        <Top x={0} y={0} z={0.6}>
          <path d={stones.map(([x, y, rx, ry]) => blob(x + 0.6, y + 0.9, rx, ry)).join('')} fill="#bfae98" />
          <path d={stones.map(([x, y, rx, ry]) => blob(x, y, rx, ry)).join('')} fill={stone} {...tol(stone)} />
          <path d="M5 6 q2 -2 5 -2.4 M18 11 q2 -1.6 4 -1.6 M7 20 q2 -2 5 -2.2" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" strokeLinecap="round" />
          <path d="M12 9 a2.4 1.4 0 1 0 0.1 0 M23 27 a1.8 1 0 1 0 0.1 0" fill="#a8d69c" opacity={0.85} />
        </Top>
        {(() => {
          const [sx, sy] = iso(0.84, 0.2, 0);
          return (
            <g>
              <path d={`M${n1(sx - 1)},${n1(sy)} v-4 h2 v4 Z`} fill="#fff3df" {...tol('#f1d6b0')} strokeWidth={0.6} />
              <path d={`M${n1(sx - 4)},${n1(sy - 3.6)} q4,-6 8,0 Z`} fill="#ef6f86" {...tol('#ef6f86')} strokeWidth={0.7} />
              <circle cx={sx - 1} cy={sy - 5.4} r={0.7} fill="#fff" />
            </g>
          );
        })()}
        <Sprout sx={iso(0.2, 0.84, 0)[0]} sy={iso(0.2, 0.84, 0)[1]} />
      </g>
    );
  },
};

/** Wall-mounted decorations, drawn front-facing in a 32×96 wall-face space (v down from wall top). */
export const WALL_DECOR: Record<string, (c: string) => ReactElement> = {
  poster: (c) => (
    <g>
      <rect x={6.6} y={18.6} width={20} height={26} rx={1} fill="#5c3e3a" opacity={0.1} />
      <path d="M6 18 H26 V41 L23 44 H6 Z" fill="#fffaf3" {...tol('#e7d8c6')} />
      <path d="M23 44 V41 H26 Z" fill="#efe3d2" {...tol('#e7d8c6')} strokeWidth={0.6} />
      <rect x={8} y={20} width={16} height={18} fill={c} />
      <path d="M8 38 l5 -10 3 4 3 -6 5 12 Z" fill="#fff" opacity={0.85} />
      <path d="M13 28 l-1.4 2.8 h2.8 Z M19 26 l-1.6 3 h3.2 Z" fill="#fff" />
      <circle cx={19.5} cy={23.5} r={2} fill="#ffe5a3" />
      <path d="M10 41 h10" stroke={shade(c, -0.3)} strokeOpacity={0.6} strokeWidth={0.8} />
      <path d="M4.6 16.4 l4 2.6 M27.4 16.4 l-4 2.6" stroke="#f7a7bf" strokeWidth={2.4} strokeOpacity={0.85} />
    </g>
  ),
  painting: (c) => (
    <g>
      <rect x={4.6} y={20.6} width={24} height={21} rx={1.4} fill="#5c3e3a" opacity={0.1} />
      <rect x={4} y={20} width={24} height={21} rx={1.6} fill="#e0ad7c" {...tol('#e0ad7c')} />
      <rect x={6} y={22} width={20} height={17} fill={shade('#e0ad7c', -0.15)} />
      <rect x={7} y={23} width={18} height={15} fill={c} />
      <path d="M13 38 l1 -5 h4 l1 5 Z" fill="#9fb6e0" {...tol('#9fb6e0', 0.6)} strokeWidth={0.5} />
      <path d="M16 33 q-3 -3 -4 -6 M16 33 v-6 M16 33 q2 -3 4 -5" stroke="#6d9b63" strokeWidth={0.8} fill="none" />
      <path d="M12 27 a1.6 1.6 0 1 1 0.1 0 M16 26 a1.6 1.6 0 1 1 0.1 0 M20 28 a1.6 1.6 0 1 1 0.1 0" fill="#ef6f86" />
      <path d="M5.4 21.6 H26.4" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} />
      <path d="M14 20 l2 -4 2 4" stroke="#c9a46a" strokeWidth={0.6} fill="none" />
    </g>
  ),
  mirror: (c) => (
    <g>
      <path d="M16 16 l-5 6 M16 16 l5 6" stroke="#c9a46a" strokeWidth={0.7} fill="none" />
      <circle cx={16} cy={16} r={1} fill={BRASS} />
      <ellipse cx={16.6} cy={35} rx={10} ry={13.6} fill="#5c3e3a" opacity={0.1} />
      <ellipse cx={16} cy={34} rx={10} ry={13.6} fill={c} {...tol(c)} />
      <ellipse cx={16} cy={34} rx={7.6} ry={11} fill="#e2f3f8" />
      <path d="M10 36 q6 -6 12 6 v2 q-6 4 -12 0 Z" fill="#cfe6ee" opacity={0.8} />
      <path d="M11 28 l6 -5 M12 31 l3 -2.6" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      <path d={leafAt(22, 23, 6, 2.2, 40) + leafAt(22, 23, 5, 2, 90)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.5} />
    </g>
  ),
  clock: (c) => (
    <g>
      <path d="M5 31 L16 18 L27 31 Z" fill={shade(c, -0.12)} {...tol(c)} />
      <path d="M8 30 L16 21 L24 30" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
      <path d="M13 26 h6 v4 h-6 Z" fill="#5c4a46" />
      <path d="M14 29 q2 -3 4 0 Z" fill="#ffd86b" />
      <rect x={7.5} y={30} width={17} height={17} rx={3} fill={c} {...tol(c)} />
      <circle cx={16} cy={38.4} r={5.8} fill="#fffaf3" {...tol('#e7d8c6')} />
      <path d="M16 33.6 v1 M20.8 38.4 h-1 M16 43.2 v-1 M11.2 38.4 h1" stroke="#a08876" strokeWidth={0.8} />
      <path d="M16 38.4 V35 M16 38.4 H18.8" stroke="#59483f" strokeWidth={1} strokeLinecap="round" />
      <path d="M9 32 v10" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.9} strokeLinecap="round" />
      <path d="M16 47 V56 M12 47 v6 M20 47 v4" stroke="#c9a46a" strokeWidth={0.8} />
      <circle cx={16} cy={57} r={2.4} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
      <path d="M11 53 h2 v3 l-1 1.6 -1 -1.6 Z M19 51 h2 v3 l-1 1.6 -1 -1.6 Z" fill="#a8714b" />
    </g>
  ),
  'wall-shelf': (c) => (
    <g>
      <path d="M6 40 v4 q0 2 2.4 2 M26 40 v4 q0 2 -2.4 2" stroke="#6e6770" strokeWidth={1.2} fill="none" />
      <g transform="translate(4 36.2)">
        <ShelfBooks x={0} b={0} n={3} s={1} h={11} lean />
      </g>
      <path d="M22 36 h6 l-0.8 -4.6 h-4.4 Z" fill="#f4c3a8" {...tol('#f4c3a8')} strokeWidth={0.7} />
      <path d={leafAt(25, 31.4, 6, 2.4, -30) + leafAt(25, 31.4, 6, 2.4, 25) + leafAt(27, 34, 5, 2, 150)} fill={LEAF} {...tol(LEAF)} strokeWidth={0.6} />
      <path d="M17 36 v-4 h3 v4 Z" fill={CREAM} {...tol('#e7d8c6')} strokeWidth={0.6} />
      <path d="M18.5 32 q-1.2 -1.6 0 -3 q1.2 1.4 0 3 Z" fill="#ffc768" />
      <rect x={2} y={36} width={28} height={4} rx={1} fill={c} {...tol(c)} />
      <path d="M3.4 37 h25" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} />
    </g>
  ),
  corkboard: () => (
    <g>
      <rect x={3.6} y={18.6} width={26} height={23} rx={2} fill="#5c3e3a" opacity={0.1} />
      <rect x={3} y={18} width={26} height={23} rx={2} fill={WOOD} {...tol(WOOD)} />
      <rect x={5} y={20} width={22} height={19} rx={1} fill="#d9b38c" />
      <path d="M8 24 h0.1 M14 33 h0.1 M23 36 h0.1 M19 22 h0.1 M7 37 h0.1" stroke="#b98458" strokeWidth={1} strokeLinecap="round" />
      <rect x={6} y={21} width={8} height={9} fill="#fffaf3" transform="rotate(-6 10 25)" {...tol('#e7d8c6')} strokeWidth={0.5} />
      <rect x={7} y={22} width={6} height={5} fill="#9fd3f0" transform="rotate(-6 10 25)" />
      <rect x={16} y={22} width={8} height={7} fill="#ffe5a3" {...tol('#ffe5a3')} strokeWidth={0.5} />
      <path d="M17.4 24.4 h5 M17.4 26.4 h4" stroke="#b39b5a" strokeWidth={0.6} />
      <rect x={9} y={31} width={12} height={6} fill="#f5b9cc" transform="rotate(4 15 34)" {...tol('#f5b9cc')} strokeWidth={0.5} />
      <path d="M10 22 L20 23 L15 32" stroke="#ef6f86" strokeWidth={0.5} fill="none" />
      <circle cx={10} cy={22} r={1.2} fill="#ef6f86" />
      <circle cx={20} cy={23} r={1.2} fill="#57ad82" />
      <circle cx={15} cy={32} r={1.2} fill="#9fb6e0" />
      <path d="M4 19.4 H28" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} />
    </g>
  ),
  bunting: () => (
    <g>
      <path d="M0 14 q16 9 32 0" stroke="#b58463" strokeWidth={0.9} fill="none" />
      {['#f5b9cc', '#ffe5a3', '#b9d8b5', '#d8c9f1'].map((col, i) => {
        const x = 2.4 + i * 7.4;
        const y = 15.4 + (i === 1 || i === 2 ? 3 : 1);
        return (
          <g key={i}>
            <path d={`M${x} ${y} l6 0 -3 8.6 z`} fill={col} {...tol(col)} strokeWidth={0.7} />
            <path d={`M${x + 1.2} ${y + 1.2} h3.6 l-1.8 5`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.5} fill="none" strokeDasharray="0.8 0.7" />
          </g>
        );
      })}
    </g>
  ),
  'string-lights': (c) => (
    <g>
      <path d="M0 10 q8 8 16 0 q8 8 16 0" stroke="#7a6a5a" strokeWidth={0.8} fill="none" />
      {[3, 8, 13, 19, 24, 29].map((x, i) => {
        const y = 12.4 + (i % 3 === 1 ? 3 : 1);
        return (
          <g key={i}>
            <circle className="anim-twinkle" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy={y + 2} r={4} fill={i % 2 ? c : '#fff1b8'} opacity={0.3} />
            <rect x={x - 1} y={y - 2} width={2} height={1.8} rx={0.4} fill="#7a6a5a" />
            <ellipse cx={x} cy={y + 1.4} rx={1.9} ry={2.4} fill={i % 2 ? c : '#fff1b8'} {...tol(i % 2 ? c : '#f2d77a', 0.6)} strokeWidth={0.5} />
          </g>
        );
      })}
    </g>
  ),
  sconce: (c) => (
    <g>
      <ellipse className="anim-glow" cx={16} cy={36} rx={14} ry={16} fill="#fff1b8" opacity={0.3} />
      <rect x={13} y={38} width={6} height={9} rx={2} fill={BRASS} {...tol(BRASS)} strokeWidth={0.6} />
      <path d="M16 42 q0 -4 0 -6" stroke="#c9a46a" strokeWidth={1.4} />
      <path d="M9 34 q0 -12 7 -12 q7 0 7 12 q-7 2.6 -14 0 Z" fill={c} {...tol(c)} />
      <path d="M11 32 q0 -7 4 -8.4" stroke="#fff" strokeOpacity={0.65} strokeWidth={1} fill="none" strokeLinecap="round" />
      <ellipse cx={16} cy={34.4} rx={5} ry={1.2} fill="#fff6c9" />
    </g>
  ),
  'plant-hanging': () => (
    <g>
      <path d="M16 4 L10 17 M16 4 L22 17 M16 4 V17" stroke="#d9b38c" strokeWidth={0.8} fill="none" />
      <path d="M11.6 13.4 l4.4 1.4 4.4 -1.4" stroke="#d9b38c" strokeWidth={0.8} fill="none" strokeDasharray="1 0.6" />
      <circle cx={16} cy={4} r={1.4} fill="none" stroke="#c9a46a" strokeWidth={0.8} />
      <path d="M10 22 q-2 10 1 18 q1 6 -1 10 M14 23 q2 8 0 14 M19 23 q-1 8 1 16 q2 6 0 10 M22 22 q3 6 1 12" stroke="#6fae6a" strokeWidth={0.9} fill="none" />
      <path d={leafAt(10, 30, 4, 1.8, -60) + leafAt(11, 38, 4, 1.8, 60) + leafAt(10.6, 46, 4, 1.8, -50) + leafAt(14, 32, 4, 1.8, 60) + leafAt(20, 32, 4, 1.8, -60) + leafAt(20, 42, 4, 1.8, 60) + leafAt(21, 50, 4, 1.8, -40) + leafAt(23, 28, 4, 1.8, 60) + leafAt(16, 22, 4.6, 2, -30) + leafAt(16, 22, 4.6, 2, 30)} fill="#98c28b" {...tol('#98c28b')} strokeWidth={0.5} />
      <path d="M9 16 h14 l-2 7.4 q-5 1.6 -10 0 Z" fill="#f4c3a8" {...tol('#f4c3a8')} />
      <path d="M10.4 18 h10" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.8} strokeLinecap="round" />
    </g>
  ),
};
