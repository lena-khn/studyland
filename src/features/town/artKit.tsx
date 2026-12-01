/**
 * Architectural drawing kit for the town: wall textures, framed windows and
 * doors, shingled roofs, dormers, domes, lanterns, signage glyphs and party
 * bunting. Everything is built on the shared isometric primitives so it keeps
 * the projection, tinted outlines and upper-left light of the rest of the game
 * (docs/ASSET_STYLE_GUIDE.md).
 *
 * Night lighting: the town's night grade (src/styles/index.css) recolours the
 * glass fills `#bfe6f5`, `#bce7f5`, `#cfeaf5` (and `#ffe9b3`) to warm light and
 * brightens `#ffe680` lamp glass, so every window pane here uses those fills.
 */
import type { ReactNode } from 'react';
import { Ball, Box, Cyl, FaceX, FaceY, iso, pts, shade, tol } from '@/assets/draw';
import type { Pt } from '@/engine/iso';

/* ───────── palette ───────── */
export const GLASS = '#bfe6f5'; // windows (lit at night)
export const ATTIC = '#bce7f5'; // attic / round windows (lit at night)
export const CONSERVATORY = '#cfeaf5'; // greenhouse panes (lit at night)
export const GLASS_HI = '#e9f8fd';
export const LAMP = '#ffe680'; // lantern glass (brightens at night)
export const WOOD = '#d9a77c';
export const WALNUT = '#b98458';
export const TRIM = '#fffaf3';
export const STONE = '#ebdfcc';
export const IRON = '#6f8a7d';
export const INK = '#59483f';
export const GOLD = '#f2bd4b';

const RX = 32 * Math.SQRT2;
const RY = 16 * Math.SQRT2;
const f = (n: number) => n.toFixed(1);
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const isoP = (p: [number, number, number]) => iso(p[0], p[1], p[2]);

/** A row of shingle scallops between two screen points. */
export function scallops(p0: Pt, p1: Pt, n: number, depth = 2.6) {
  const dx = (p1[0] - p0[0]) / n;
  const dy = (p1[1] - p0[1]) / n;
  let d = `M${f(p0[0])} ${f(p0[1])}`;
  for (let i = 0; i < n; i++) d += ` q${f(dx / 2)} ${f(dy / 2 + depth)} ${f(dx)} ${f(dy)}`;
  return d;
}
const segs = (p0: Pt, p1: Pt, px = 8) => Math.max(2, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / px));

/* ───────── wall surfaces (face space) ───────── */
export type WallTexture = 'siding' | 'brick' | 'stone' | 'boards' | 'plank' | 'plaster';

export function WallTex({ kind, w, h, c, from = 0, to }: { kind: WallTexture; w: number; h: number; c: string; from?: number; to?: number }) {
  const ink = shade(c, -0.55);
  const end = to ?? h - 7;
  let d = '';
  if (kind === 'siding' || kind === 'plank') {
    const step = kind === 'siding' ? 6 : 8;
    for (let v = from + step; v < end; v += step) d += `M0 ${v}h${w}`;
    return <path d={d} stroke={ink} strokeOpacity={0.14} strokeWidth={0.8} fill="none" />;
  }
  if (kind === 'boards') {
    for (let u = 8; u < w; u += 8) d += `M${u} ${from}V${end}`;
    return <path d={d} stroke={ink} strokeOpacity={0.12} strokeWidth={0.9} fill="none" />;
  }
  if (kind === 'plaster') {
    for (let i = 0; i < Math.round((w * (end - from)) / 420); i++) {
      const u = (i * 37) % Math.max(1, w - 6);
      const v = from + 6 + ((i * 23) % Math.max(1, end - from - 10));
      d += `M${u} ${v}h4`;
    }
    return <path d={d} stroke={ink} strokeOpacity={0.12} strokeWidth={0.8} strokeLinecap="round" fill="none" />;
  }
  const row = kind === 'brick' ? 5 : 9;
  const joint = kind === 'brick' ? 11 : 19;
  let r = 0;
  for (let v = from + row; v < end; v += row, r++) {
    d += `M0 ${v}h${w}`;
    for (let u = (r % 2) * (joint / 2) + joint / 2; u < w; u += joint) d += `M${f(u)} ${v - row}v${row}`;
  }
  return <path d={d} stroke={ink} strokeOpacity={kind === 'brick' ? 0.13 : 0.11} strokeWidth={0.75} fill="none" />;
}

/** Stone plinth band along the foot of a wall. */
export function Plinth({ w, h, c = STONE, tall = 7 }: { w: number; h: number; c?: string; tall?: number }) {
  let d = '';
  for (let u = 9; u < w; u += 14) d += `M${u} ${h - tall}v${tall}`;
  return (
    <g>
      <rect x={0} y={h - tall} width={w} height={tall} fill={c} />
      <path d={`M0 ${h - tall}h${w}`} stroke={shade(c, -0.4)} strokeOpacity={0.45} strokeWidth={0.9} />
      <path d={`M0 ${h - tall + 1.2}h${w}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} />
      <path d={d} stroke={shade(c, -0.5)} strokeOpacity={0.18} strokeWidth={0.8} />
    </g>
  );
}

/** Alternating corner stones up both edges of a wall face. */
export function Quoins({ w, h, c = TRIM, from = 4, plinth = 7 }: { w: number; h: number; c?: string; from?: number; plinth?: number }) {
  const out: ReactNode[] = [];
  let i = 0;
  for (let v = from; v < h - plinth - 4; v += 8, i++) {
    const long = i % 2 === 0;
    out.push(<rect key={`l${v}`} x={0} y={v} width={long ? 8 : 5} height={7} fill={c} {...tol(c, 0.35)} />);
    out.push(<rect key={`r${v}`} x={w - (long ? 8 : 5)} y={v} width={long ? 8 : 5} height={7} fill={c} {...tol(c, 0.35)} />);
  }
  return <g>{out}</g>;
}

/**
 * A textured box building body: walls, plinth, eave shadow and optional
 * quoins on both visible faces. `children` draws onto the front (+y) face,
 * `side` onto the right (+x) face, both in face space (v down from the eave).
 */
export function Walls({ x, y, w, d, h, c, tex, z = 0, quoins, plinth = true, children, side }: { x: number; y: number; w: number; d: number; h: number; c: string; tex: WallTexture; z?: number; quoins?: string; plinth?: boolean | string; children?: ReactNode; side?: ReactNode }) {
  const pc = typeof plinth === 'string' ? plinth : STONE;
  const face = (len: number) => (
    <g>
      <WallTex kind={tex} w={len} h={h} c={c} to={plinth ? h - 7 : h} />
      {quoins && <Quoins w={len} h={h} c={quoins} plinth={plinth ? 7 : 0} />}
      {plinth && <Plinth w={len} h={h} c={pc} />}
      <rect x={0} y={0} width={len} height={6} fill={shade(c, -0.35)} opacity={0.16} />
    </g>
  );
  return (
    <g>
      <Box x={x} y={y} z={z} w={w} d={d} h={h} c={c} />
      <FaceY x={x} y={y + d} z={z + h}>
        {face(w * 32)}
        {children}
      </FaceY>
      <FaceX x={x + w} y={y + d} z={z + h}>
        {face(d * 32)}
        {side}
      </FaceX>
    </g>
  );
}

/* ───────── openings (face space) ───────── */
interface WinProps {
  u: number;
  v: number;
  w?: number;
  h?: number;
  arch?: boolean;
  curtain?: string;
  shutter?: string;
  box?: string[];
  books?: boolean;
  trim?: string;
  glass?: string;
  sill?: boolean;
}
/** Framed window: trim, mullions, sill and lintel; optional shutters, curtains, flower box. */
export function Win({ u, v, w = 14, h = 18, arch, curtain, shutter, box, books, trim = TRIM, glass = GLASS, sill = true }: WinProps) {
  const shape = (x0: number, y0: number, ww: number, hh: number) =>
    arch ? `M${x0} ${y0 + hh}V${y0 + ww / 2}A${ww / 2} ${ww / 2} 0 0 1 ${x0 + ww} ${y0 + ww / 2}V${y0 + hh}Z` : `M${x0 + 1.5} ${y0}h${ww - 3}q1.5 0 1.5 1.5v${hh - 3}q0 1.5 -1.5 1.5h${-(ww - 3)}q-1.5 0 -1.5 -1.5v${-(hh - 3)}q0 -1.5 1.5 -1.5z`;
  const midV = arch ? v + w / 2 + (h - w / 2) / 2 : v + h / 2;
  return (
    <g>
      {shutter &&
        [-1, 1].map((s) => {
          const sx = s < 0 ? u - w * 0.5 - 2.5 : u + w + 2.5;
          return (
            <g key={s}>
              <rect x={sx} y={v - 1} width={w * 0.5} height={h + 2} rx={1.2} fill={shutter} {...tol(shutter, 0.6)} />
              <path d={Array.from({ length: Math.floor(h / 4) }, (_, i) => `M${sx + 1.5} ${v + 2 + i * 4}h${w * 0.5 - 3}`).join('')} stroke={shade(shutter, -0.4)} strokeOpacity={0.35} strokeWidth={0.8} />
            </g>
          );
        })}
      <path d={shape(u - 2, v - 2, w + 4, h + 4)} fill={trim} {...tol(trim, 0.6)} />
      <path d={shape(u, v, w, h)} fill={glass} />
      {curtain && <path d={`M${u} ${midV - h * 0.4}q${w * 0.22} ${h * 0.35} 0 ${h * 0.7}z M${u + w} ${midV - h * 0.4}q${-w * 0.22} ${h * 0.35} 0 ${h * 0.7}z`} fill={curtain} opacity={0.9} />}
      {books && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={u + 1.5 + i * ((w - 3) / 5)} y={v + h - 6 + (i % 2)} width={(w - 3) / 5 - 0.6} height={6 - (i % 2)} fill={['#ef9a7a', '#8eaad0', '#f2bd4b', '#a8dcb6', '#c6b3f2'][i]} opacity={0.9} />
          ))}
        </g>
      )}
      <path d={`M${u + 2.5} ${v + h - 4}l${w * 0.42} ${-h * 0.5}`} stroke={GLASS_HI} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
      <path d={`M${u + w / 2} ${v + (arch ? 1 : 0)}V${v + h}M${u} ${midV}h${w}`} stroke={trim} strokeWidth={1.4} />
      {arch ? (
        <path d={`M${u + w / 2 - 2} ${v - 3.5}h4l-0.8 3.5h-2.4z`} fill={shade(trim, -0.06)} {...tol(trim, 0.5)} />
      ) : (
        <rect x={u - 3} y={v - 4.5} width={w + 6} height={2.6} rx={1} fill={shade(trim, -0.05)} {...tol(trim, 0.45)} />
      )}
      {sill && <rect x={u - 3.5} y={v + h + 1.5} width={w + 7} height={2.8} rx={1} fill={shade(trim, -0.08)} {...tol(trim, 0.55)} />}
      {box && (
        <g>
          {box.map((c, i) => (
            <g key={i}>
              <circle cx={u - 1 + ((i + 0.5) * (w + 2)) / box.length} cy={v + h + 3.4} r={2.6} fill={i % 2 ? '#86cf6c' : '#76c27a'} />
              <circle cx={u - 0.5 + ((i + 0.5) * (w + 2)) / box.length} cy={v + h + 2.4} r={1.5} fill={c} />
            </g>
          ))}
          <rect x={u - 2} y={v + h + 4.2} width={w + 4} height={4.5} rx={1.2} fill={WOOD} {...tol(WOOD)} />
        </g>
      )}
    </g>
  );
}

/** Arched panelled door with fanlight and a step. */
export function Door({ u, v, w = 16, h = 28, c, double, glass, fan = true }: { u: number; v: number; w?: number; h?: number; c: string; double?: boolean; glass?: boolean; fan?: boolean }) {
  const r = w / 2;
  const arch = (x0: number, y0: number, ww: number, hh: number) => `M${x0} ${y0 + hh}V${y0 + ww / 2}A${ww / 2} ${ww / 2} 0 0 1 ${x0 + ww} ${y0 + ww / 2}V${y0 + hh}Z`;
  return (
    <g>
      <path d={arch(u - 2.5, v - 2.5, w + 5, h + 2.5)} fill={TRIM} {...tol(TRIM, 0.6)} />
      <path d={arch(u, v, w, h)} fill={c} {...tol(c)} />
      {fan && <path d={`M${u + 1.2} ${v + r}A${r - 1.2} ${r - 1.2} 0 0 1 ${u + w - 1.2} ${v + r}Z`} fill={ATTIC} />}
      {fan && <path d={`M${u + r} ${v + r}v${-(r - 1.5)}M${u + r} ${v + r}l${-(r - 3)} ${-(r - 4)}M${u + r} ${v + r}l${r - 3} ${-(r - 4)}`} stroke={TRIM} strokeWidth={0.9} />}
      {double ? (
        <g>
          <path d={`M${u + r} ${v + r}V${v + h}`} stroke={shade(c, -0.4)} strokeOpacity={0.5} />
          {[u + 2, u + r + 1.5].map((px) => (
            <rect key={px} x={px} y={v + r + 3} width={r - 3.5} height={glass ? h * 0.35 : h * 0.22} rx={1} fill={glass ? GLASS : shade(c, 0.12)} {...tol(c, 0.4)} />
          ))}
          <circle cx={u + r - 2} cy={v + h * 0.62} r={1.1} fill={GOLD} />
          <circle cx={u + r + 2} cy={v + h * 0.62} r={1.1} fill={GOLD} />
        </g>
      ) : (
        <g>
          {glass ? <rect x={u + 3} y={v + r + 2} width={w - 6} height={h * 0.32} rx={1.2} fill={GLASS} {...tol(c, 0.4)} /> : <rect x={u + 3} y={v + r + 2} width={w - 6} height={h * 0.22} rx={1.2} fill={shade(c, 0.12)} {...tol(c, 0.4)} />}
          <rect x={u + 3} y={v + h - h * 0.3} width={w - 6} height={h * 0.2} rx={1.2} fill={shade(c, 0.12)} {...tol(c, 0.4)} />
          <circle cx={u + w - 3.4} cy={v + h * 0.6} r={1.3} fill={GOLD} />
        </g>
      )}
      <rect x={u - 4} y={v + h - 1} width={w + 8} height={3} rx={1} fill={STONE} {...tol(STONE, 0.5)} />
    </g>
  );
}

/** Wall lantern in face space; the glass glows at night. */
export function WallLamp({ u, v }: { u: number; v: number }) {
  return (
    <g>
      <path d={`M${u} ${v + 9}v-3h-2.5`} stroke={IRON} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <path d={`M${u - 3.6} ${v}h7.2l-1.4 -3h-4.4z`} fill={IRON} {...tol(IRON)} />
      <rect x={u - 2.8} y={v} width={5.6} height={6.5} rx={1} fill={LAMP} stroke={IRON} strokeWidth={0.9} />
      <path d={`M${u - 3} ${v + 6.5}h6l-1 2h-4z`} fill={IRON} />
      <circle cx={u} cy={v - 4} r={0.9} fill={IRON} />
    </g>
  );
}

/** Small balustrade (face space), baseline at v. */
export function Railing({ u, v, w, h = 9, c = TRIM }: { u: number; v: number; w: number; h?: number; c?: string }) {
  let d = '';
  for (let x = u + 3; x < u + w - 1; x += 4.5) d += `M${f(x)} ${v - h + 2}v${h - 3}`;
  return (
    <g>
      <path d={d} stroke={c} strokeWidth={2} strokeLinecap="round" />
      <path d={d} stroke={shade(c, -0.45)} strokeOpacity={0.3} strokeWidth={0.6} transform="translate(0.8 0)" />
      <rect x={u} y={v - h} width={w} height={2.6} rx={1.2} fill={c} {...tol(c, 0.55)} />
      <rect x={u} y={v - 1.5} width={w} height={2} rx={1} fill={shade(c, -0.08)} {...tol(c, 0.45)} />
    </g>
  );
}

/* ───────── signage ───────── */
export type GlyphKind = 'book' | 'cup' | 'chair' | 'hammer' | 'leaf' | 'train' | 'star' | 'shell' | 'heart' | 'cap' | 'clock';
/** Shop-sign pictograms, ~14px, centred on (0,0). */
export function Glyph({ k, c = INK, s = 1 }: { k: GlyphKind; c?: string; s?: number }) {
  const st = { stroke: c, strokeWidth: 1.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  let g: ReactNode = null;
  switch (k) {
    case 'book':
      g = (
        <g>
          <path d="M0 -2.6 C-2.4 -4 -5 -4 -6.6 -3 V3.6 C-5 2.6 -2.4 2.6 0 4 C2.4 2.6 5 2.6 6.6 3.6 V-3 C5 -4 2.4 -4 0 -2.6Z" fill={c} />
          <path d="M0 -2 V3.4 M-5.2 -1.4 q2 -0.8 4 0 M1.2 -1.4 q2 -0.8 4 0" stroke="#fff" strokeWidth={0.8} strokeOpacity={0.8} fill="none" strokeLinecap="round" />
        </g>
      );
      break;
    case 'cup':
      g = (
        <g>
          <path d="M-5.4 -2 H3.4 V1.4 A4.4 4.4 0 0 1 -1 5.4 A4.4 4.4 0 0 1 -5.4 1.4Z" fill={c} />
          <path d="M3.4 -0.6 a2.2 2.2 0 1 1 0 4" {...st} />
          <path d="M-2.8 -4.2 q-1.2 -1.4 0 -2.8 M0.6 -4.2 q-1.2 -1.4 0 -2.8" {...st} strokeWidth={1} />
        </g>
      );
      break;
    case 'chair':
      g = (
        <g>
          <path d="M-6 2.4 V-1.8 A2 2 0 0 1 -2 -1.8 V0 H2 V-1.8 A2 2 0 0 1 6 -1.8 V2.4Z" fill={c} />
          <path d="M-3.6 -1 V-4.6 Q0 -6.6 3.6 -4.6 V-1" fill={c} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} />
          <path d="M-5 2.4 v2.4 M5 2.4 v2.4" {...st} />
        </g>
      );
      break;
    case 'hammer':
      g = (
        <g>
          <path d="M-4 5 L2.6 -1.6" {...st} strokeWidth={2} />
          <path d="M-0.2 -4.6 L3.4 -6.4 L6.4 -3.4 L4.4 0.2 Z" fill={c} />
        </g>
      );
      break;
    case 'leaf':
      g = (
        <g>
          <path d="M-5.5 4.5 C-5.5 -2.5 0.5 -6 6 -6 C6 0.5 2.5 5 -5.5 4.5Z" fill={c} />
          <path d="M-5 4 L3.6 -3.6 M-1.6 1 l0 -3 M0.8 -1.2 l2.6 0.4" stroke="#fff" strokeOpacity={0.75} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        </g>
      );
      break;
    case 'train':
      g = (
        <g>
          <path d="M-5 3.6 V-3 A2.4 2.4 0 0 1 -2.6 -5.4 H2.6 A2.4 2.4 0 0 1 5 -3 V3.6Z" fill={c} />
          <rect x={-3.4} y={-4} width={6.8} height={3.2} rx={0.8} fill="#fff" opacity={0.85} />
          <circle cx={-2.6} cy={1.4} r={0.9} fill="#fff" />
          <circle cx={2.6} cy={1.4} r={0.9} fill="#fff" />
          <path d="M-3.6 3.6 l-1.6 2.4 M3.6 3.6 l1.6 2.4" {...st} />
        </g>
      );
      break;
    case 'star':
      g = <path d="M0 -6.4 l1.9 4 4.4 .6 -3.2 3 .8 4.4 -3.9 -2.1 -3.9 2.1 .8 -4.4 -3.2 -3 4.4 -.6z" fill={c} />;
      break;
    case 'shell':
      g = (
        <g>
          <path d="M0 5 L-6.4 -0.6 A6.6 6.6 0 0 1 6.4 -0.6Z" fill={c} />
          <path d="M0 5 L-3.6 -4.6 M0 5 V-5.6 M0 5 L3.6 -4.6" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
        </g>
      );
      break;
    case 'heart':
      g = <path d="M0 5 C-7 0.4 -6 -5.6 -2.2 -5 C-1 -4.8 -0.4 -4 0 -3 C0.4 -4 1 -4.8 2.2 -5 C6 -5.6 7 0.4 0 5Z" fill={c} />;
      break;
    case 'cap':
      g = (
        <g>
          <path d="M-7 -1.4 L0 -4.8 L7 -1.4 L0 2Z" fill={c} />
          <path d="M-4 0.2 V3 Q0 5.4 4 3 V0.2" fill={c} />
          <path d="M5.6 -0.8 V4" stroke={GOLD} strokeWidth={1.1} strokeLinecap="round" />
        </g>
      );
      break;
    case 'clock':
      g = (
        <g>
          <circle r={5.6} fill="#fff" stroke={c} strokeWidth={1.3} />
          <path d="M0 0 V-3.6 M0 0 L2.6 1.4" {...st} />
        </g>
      );
      break;
  }
  return <g transform={s !== 1 ? `scale(${s})` : undefined}>{g}</g>;
}

/** Rounded sign board (face space) with a glyph. */
export function Plaque({ u, v, w = 24, h = 14, c = TRIM, ink = INK, k, shape = 'round' }: { u: number; v: number; w?: number; h?: number; c?: string; ink?: string; k: GlyphKind; shape?: 'round' | 'ribbon' | 'oval' }) {
  const body =
    shape === 'oval' ? (
      <ellipse cx={u + w / 2} cy={v + h / 2} rx={w / 2} ry={h / 2} fill={c} {...tol(c, 0.7)} />
    ) : shape === 'ribbon' ? (
      <path d={`M${u} ${v}h${w}l-3 ${h / 2}l3 ${h / 2}h${-w}l3 ${-h / 2}z`} fill={c} {...tol(c, 0.7)} />
    ) : (
      <rect x={u} y={v} width={w} height={h} rx={h / 2.6} fill={c} {...tol(c, 0.7)} />
    );
  return (
    <g>
      {body}
      {shape === 'round' && <rect x={u + 2} y={v + 2} width={w - 4} height={h - 4} rx={h / 3.4} fill="none" stroke={shade(c, -0.3)} strokeOpacity={0.4} strokeWidth={0.8} />}
      <g transform={`translate(${u + w / 2} ${v + h / 2})`}>
        <Glyph k={k} c={ink} s={Math.min(1, (h - 3) / 13)} />
      </g>
    </g>
  );
}

/** Blade sign sticking out of the front wall on an iron bracket (perpendicular to the wall). */
export function BladeSign({ x, y, z, c, k, ink = INK }: { x: number; y: number; z: number; c: string; k: GlyphKind; ink?: string }) {
  // x: along the front wall; y: wall plane; z: bracket height
  return (
    <g>
      <polyline points={pts([iso(x, y, z), iso(x, y + 0.5, z), iso(x, y + 0.5, z - 3)])} stroke={IRON} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <path d={`M${f(iso(x, y + 0.1, z)[0])} ${f(iso(x, y + 0.1, z)[1])} q${f(-4)} 5 ${f(-9.6)} 4.8`} stroke={IRON} strokeWidth={0.9} fill="none" />
      <FaceX x={x} y={y + 0.52} z={z - 2}>
        <rect x={1} y={0} width={14} height={16} rx={4} fill={c} {...tol(c)} />
        <rect x={2.6} y={1.6} width={10.8} height={12.8} rx={3} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} />
        <g transform="translate(8 8)">
          <Glyph k={k} c={ink} s={0.78} />
        </g>
      </FaceX>
    </g>
  );
}

/* ───────── roofs ───────── */
export type Vent = 'round' | 'rose' | 'louver' | 'none';
function GableVent({ u, v, kind, r = 5.5 }: { u: number; v: number; kind: Vent; r?: number }) {
  if (kind === 'none') return null;
  if (kind === 'louver')
    return (
      <g>
        <path d={`M${u - r} ${v + r}V${v}A${r} ${r} 0 0 1 ${u + r} ${v}V${v + r}Z`} fill={TRIM} {...tol(TRIM, 0.6)} />
        <path d={`M${u - r + 2} ${v + 1}h${2 * r - 4}M${u - r + 2} ${v + 3}h${2 * r - 4}M${u - r + 2} ${v + 5}h${2 * r - 4}`} stroke={shade(TRIM, -0.4)} strokeOpacity={0.5} strokeWidth={0.9} />
      </g>
    );
  return (
    <g>
      <circle cx={u} cy={v} r={r + 2} fill={TRIM} {...tol(TRIM, 0.6)} />
      <circle cx={u} cy={v} r={r} fill={ATTIC} />
      {kind === 'rose' ? (
        <g>
          {[0, 45, 90, 135].map((a) => (
            <path key={a} d={`M${u} ${v - r}V${v + r}`} transform={`rotate(${a} ${u} ${v})`} stroke={TRIM} strokeWidth={1} />
          ))}
          <circle cx={u} cy={v} r={r * 0.36} fill={TRIM} />
        </g>
      ) : (
        <path d={`M${u} ${v - r}V${v + r}M${u - r} ${v}H${u + r}`} stroke={TRIM} strokeWidth={1.2} />
      )}
    </g>
  );
}

/** Gable roof, ridge along x, shingled, with fascia, ridge cap and a gable vent on the +x end. */
export function GableRoof({ x, y, w, d, h, c, wall, rise = 26, over = 0.14, vent = 'round', glass, rows = 5 }: { x: number; y: number; w: number; d: number; h: number; c: string; wall: string; rise?: number; over?: number; vent?: Vent; glass?: boolean; rows?: number }) {
  const r = h + rise;
  const o = over;
  const back = [iso(x - o, y - o, h), iso(x + w + o, y - o, h), iso(x + w + o, y + d / 2, r), iso(x - o, y + d / 2, r)];
  const front = [iso(x - o, y + d / 2, r), iso(x + w + o, y + d / 2, r), iso(x + w + o, y + d + o, h), iso(x - o, y + d + o, h)];
  const gable = [iso(x + w, y, h), iso(x + w, y + d / 2, r - 1), iso(x + w, y + d, h)];
  const eave = [iso(x - o, y + d + o, h), iso(x + w + o, y + d + o, h)];
  const line = shade(c, -0.45);
  return (
    <g>
      <polygon points={pts(back)} fill={shade(c, 0.18)} {...tol(c)} />
      <polygon points={pts(gable)} fill={shade(wall, -0.14)} {...tol(wall)} />
      <FaceX x={x + w} y={y + d} z={h}>
        <WallTex kind="siding" w={d * 32} h={0} c={shade(wall, -0.14)} from={-rise} to={-1} />
        {!glass && <GableVent u={d * 16} v={-rise * 0.42} kind={vent} r={Math.min(6.5, rise * 0.2)} />}
      </FaceX>
      <polygon points={pts(front)} fill={c} {...tol(c)} />
      {glass
        ? Array.from({ length: Math.round(w * 3) + 1 }).map((_, i) => {
            const xx = x - o + ((w + 2 * o) * i) / Math.round(w * 3);
            return <polyline key={i} points={pts([iso(xx, y + d / 2, r), iso(xx, y + d + o, h)])} stroke="#fff" strokeWidth={1.8} strokeOpacity={0.9} fill="none" />;
          })
        : Array.from({ length: rows }).map((_, i) => {
            const t = (i + 0.7) / rows;
            const yy = y + d / 2 + (d / 2 + o) * t;
            const zz = r - (r - h) * t;
            const p0 = iso(x - o, yy, zz);
            const p1 = iso(x + w + o, yy, zz);
            return <path key={i} d={scallops(p0, p1, segs(p0, p1, 7), 2.4)} stroke={line} strokeOpacity={0.3} strokeWidth={0.9} fill="none" />;
          })}
      {glass && <polygon points={pts(front)} fill="#fff" opacity={0.12} />}
      {/* fascia board along the front eave */}
      <polygon points={pts([eave[0], eave[1], [eave[1][0], eave[1][1] + 3], [eave[0][0], eave[0][1] + 3]])} fill={shade(c, -0.18)} {...tol(c, 0.6)} />
      {/* bargeboard on the gable end */}
      <polyline points={pts([iso(x + w + o, y - o, h), iso(x + w + o, y + d / 2, r), iso(x + w + o, y + d + o, h)])} stroke={glass ? '#fff' : TRIM} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {/* ridge cap */}
      <polyline points={pts([iso(x - o, y + d / 2, r), iso(x + w + o, y + d / 2, r)])} stroke={shade(c, -0.2)} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <polyline points={pts([iso(x - o, y + d / 2, r), iso(x + w + o, y + d / 2, r)])} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.1} fill="none" strokeLinecap="round" transform="translate(0 -1)" />
    </g>
  );
}

/** Gable roof with its ridge along y, so the gable faces the viewer (+y). */
export function FrontGable({ x, y, w, d, h, c, wall, rise = 20, over = 0.1, vent = 'round', children }: { x: number; y: number; w: number; d: number; h: number; c: string; wall: string; rise?: number; over?: number; vent?: Vent; children?: ReactNode }) {
  const r = h + rise;
  const o = over;
  const m = x + w / 2;
  const L = [iso(x - o, y - o, h), iso(m, y - o, r), iso(m, y + d, r), iso(x - o, y + d, h)];
  const R = [iso(m, y - o, r), iso(x + w + o, y - o, h), iso(x + w + o, y + d, h), iso(m, y + d, r)];
  const gable = [iso(x, y + d, h), iso(m, y + d, r - 1), iso(x + w, y + d, h)];
  const Lf = [iso(x - o, y + d, h), iso(m, y + d, r), iso(m, y + d + o, r), iso(x - o, y + d + o, h)];
  const Rf = [iso(m, y + d, r), iso(x + w + o, y + d, h), iso(x + w + o, y + d + o, h), iso(m, y + d + o, r)];
  const line = shade(c, -0.45);
  return (
    <g>
      <polygon points={pts(L)} fill={shade(c, 0.16)} {...tol(c)} />
      <polygon points={pts(R)} fill={shade(c, -0.08)} {...tol(c)} />
      {[0.35, 0.65].map((t) => {
        const xx = m + (w / 2 + o) * t;
        const zz = r - rise * t;
        const p0 = iso(xx, y - o, zz);
        const p1 = iso(xx, y + d, zz);
        return <path key={t} d={scallops(p0, p1, segs(p0, p1, 7), 2.2)} stroke={line} strokeOpacity={0.28} strokeWidth={0.9} fill="none" />;
      })}
      <polygon points={pts(gable)} fill={shade(wall, -0.04)} {...tol(wall)} />
      <FaceY x={x} y={y + d} z={h}>
        {vent !== 'none' && <GableVent u={w * 16} v={-rise * 0.42} kind={vent} r={Math.min(7, rise * 0.24)} />}
        {children}
      </FaceY>
      <polygon points={pts(Lf)} fill={shade(c, 0.16)} {...tol(c)} />
      <polygon points={pts(Rf)} fill={shade(c, -0.08)} {...tol(c)} />
      <polyline points={pts([iso(x - o, y + d + o, h), iso(m, y + d + o, r), iso(x + w + o, y + d + o, h)])} stroke={TRIM} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

/** Hip roof (pyramid when square, with a ridge along the long side otherwise), shingled. */
export function HipRoof({ x, y, w, d, h, c, rise = 30, over = 0.12, rows = 4, fringe }: { x: number; y: number; w: number; d: number; h: number; c: string; rise?: number; over?: number; rows?: number; fringe?: string }) {
  const o = over;
  const z1 = h + rise;
  const A: [number, number, number] = [x - o, y + d + o, h];
  const B: [number, number, number] = [x + w + o, y + d + o, h];
  const E: [number, number, number] = [x + w + o, y - o, h];
  const F: [number, number, number] = [x - o, y - o, h];
  let P: [number, number, number];
  let Q: [number, number, number];
  if (w >= d) {
    P = [x + Math.min(d, w) / 2, y + d / 2, z1];
    Q = [x + w - Math.min(d, w) / 2, y + d / 2, z1];
  } else {
    P = [x + w / 2, y + w / 2, z1];
    Q = [x + w / 2, y + d - w / 2, z1];
  }
  const alongX = w >= d;
  // faces: front, right, back, left (P = left/back ridge end, Q = right/front end)
  const front = alongX ? [A, B, Q, P] : [A, B, Q];
  const right = alongX ? [B, E, Q] : [B, E, P, Q];
  const back = alongX ? [E, F, P, Q] : [E, F, P];
  const left = alongX ? [F, A, P] : [F, A, Q, P];
  const poly = (list: Array<[number, number, number]>) => pts(list.map(isoP));
  const line = shade(c, -0.45);
  const rowsFront = Array.from({ length: rows }).map((_, i) => {
    const t = (i + 0.6) / (rows + 0.4);
    const a = isoP(lerp3(A, alongX ? P : Q, t));
    const b = isoP(lerp3(B, Q, t));
    return <path key={`f${i}`} d={scallops(a, b, segs(a, b, 7), 2.2)} stroke={line} strokeOpacity={0.3} strokeWidth={0.9} fill="none" />;
  });
  const rowsRight = Array.from({ length: rows }).map((_, i) => {
    const t = (i + 0.6) / (rows + 0.4);
    const a = isoP(lerp3(B, Q, t));
    const b = isoP(lerp3(E, alongX ? Q : P, t));
    return <path key={`r${i}`} d={scallops(a, b, segs(a, b, 7), 2.2)} stroke={line} strokeOpacity={0.26} strokeWidth={0.9} fill="none" />;
  });
  const eaveA = isoP(A);
  const eaveB = isoP(B);
  const eaveE = isoP(E);
  return (
    <g>
      <polygon points={poly(back)} fill={shade(c, 0.2)} {...tol(c)} />
      <polygon points={poly(left)} fill={shade(c, 0.12)} {...tol(c)} />
      <polygon points={poly(front)} fill={c} {...tol(c)} />
      <polygon points={poly(right)} fill={shade(c, -0.14)} {...tol(c)} />
      {rowsFront}
      {rowsRight}
      <polygon points={pts([eaveA, eaveB, [eaveB[0], eaveB[1] + 3], [eaveA[0], eaveA[1] + 3]])} fill={shade(c, -0.2)} {...tol(c, 0.6)} />
      <polygon points={pts([eaveB, eaveE, [eaveE[0], eaveE[1] + 3], [eaveB[0], eaveB[1] + 3]])} fill={shade(c, -0.3)} {...tol(c, 0.6)} />
      {fringe && (
        <g>
          <path d={scallops([eaveA[0], eaveA[1] + 3], [eaveB[0], eaveB[1] + 3], segs(eaveA, eaveB, 9), 4)} fill={fringe} stroke={shade(fringe, -0.4)} strokeOpacity={0.6} strokeWidth={0.8} />
          <path d={scallops([eaveB[0], eaveB[1] + 3], [eaveE[0], eaveE[1] + 3], segs(eaveB, eaveE, 9), 4)} fill={shade(fringe, -0.1)} stroke={shade(fringe, -0.4)} strokeOpacity={0.6} strokeWidth={0.8} />
        </g>
      )}
      <polyline points={pts([isoP(A), isoP(alongX ? P : Q), isoP(Q), isoP(B)])} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} fill="none" strokeLinejoin="round" />
      {alongX && <polyline points={pts([isoP(P), isoP(Q)])} stroke={shade(c, -0.22)} strokeWidth={3} strokeLinecap="round" />}
      {!alongX && <polyline points={pts([isoP(P), isoP(Q)])} stroke={shade(c, -0.22)} strokeWidth={3} strokeLinecap="round" />}
    </g>
  );
}

/**
 * Dormer on the front slope of a GableRoof (ridge along x). Same roof
 * params as the GableRoof it sits on.
 */
export function Dormer({ x0, ww = 0.7, roof, wall, c, at = 0.55, curtain }: { x0: number; ww?: number; roof: { y: number; d: number; h: number; rise: number; over?: number }; wall: string; c: string; at?: number; curtain?: string }) {
  const o = roof.over ?? 0.14;
  const yr = roof.y + roof.d / 2;
  const run = roof.d / 2 + o;
  const zAt = (yy: number) => roof.h + roof.rise - ((yy - yr) / run) * roof.rise;
  const yf = yr + run * at;
  const yb = yf - 0.42;
  const zf = zAt(yf);
  const zb = zAt(yb);
  const H = 15;
  const front = [iso(x0, yf, zf), iso(x0 + ww, yf, zf), iso(x0 + ww, yf, zf + H), iso(x0, yf, zf + H)];
  const side = [iso(x0 + ww, yf, zf), iso(x0 + ww, yf, zf + H), iso(x0 + ww, yb, zf + H), iso(x0 + ww, yb, Math.min(zb, zf + H))];
  return (
    <g>
      <polygon points={pts(side)} fill={shade(wall, -0.16)} {...tol(wall)} />
      <polygon points={pts(front)} fill={wall} {...tol(wall)} />
      <FaceY x={x0} y={yf} z={zf + H}>
        <Win u={ww * 16 - 5} v={3} w={10} h={9} curtain={curtain} sill={false} />
      </FaceY>
      <FrontGable x={x0} y={yb - 0.05} w={ww} d={yf - yb + 0.05} h={zf + H} c={c} wall={wall} rise={11} over={0.08} vent="none" />
    </g>
  );
}

/** Onion-free round dome on a drum; tile coords, z at the dome's base. */
export function Dome({ cx, cy, z, r, c, finial = GOLD, tall = 0.85 }: { cx: number; cy: number; z: number; r: number; c: string; finial?: string; tall?: number }) {
  const [sx, sy] = iso(cx, cy, z);
  const rx = r * RX;
  const ry = r * RY;
  const H = rx * tall;
  return (
    <g>
      <path d={`M${f(sx - rx)} ${f(sy)}A${f(rx)} ${f(H)} 0 0 1 ${f(sx + rx)} ${f(sy)}A${f(rx)} ${f(ry)} 0 0 1 ${f(sx - rx)} ${f(sy)}Z`} fill={c} {...tol(c)} />
      <path d={`M${f(sx)} ${f(sy + ry)}A${f(rx)} ${f(ry)} 0 0 0 ${f(sx + rx)} ${f(sy)}A${f(rx)} ${f(H)} 0 0 0 ${f(sx)} ${f(sy - H)}Z`} fill={shade(c, -0.14)} opacity={0.55} />
      {[-0.55, 0, 0.55].map((k) => (
        <path key={k} d={`M${f(sx + k * rx)} ${f(sy + ry * Math.sqrt(1 - k * k))}Q${f(sx + k * rx * 1.05)} ${f(sy - H * 0.7)} ${f(sx)} ${f(sy - H)}`} stroke={shade(c, -0.4)} strokeOpacity={0.35} strokeWidth={0.9} fill="none" />
      ))}
      <path d={`M${f(sx - rx * 0.7)} ${f(sy - H * 0.35)}Q${f(sx - rx * 0.55)} ${f(sy - H * 0.8)} ${f(sx - rx * 0.1)} ${f(sy - H * 0.95)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <path d={`M${f(sx)} ${f(sy - H)}v-7`} stroke={shade(finial, -0.3)} strokeWidth={1.4} strokeLinecap="round" />
      <circle cx={sx} cy={sy - H - 8} r={2.6} fill={finial} {...tol(finial)} />
    </g>
  );
}

/** Classical column (tile coords). */
export function Column({ cx, cy, z, h, c = TRIM, r = 0.07 }: { cx: number; cy: number; z: number; h: number; c?: string; r?: number }) {
  return (
    <g>
      <Box x={cx - r - 0.03} y={cy - r - 0.03} z={z} w={2 * r + 0.06} d={2 * r + 0.06} h={3} c={shade(c, -0.04)} noOutline />
      <Cyl cx={cx} cy={cy} z={z + 3} r={r} h={h - 7} c={c} />
      <path d={`M${f(iso(cx, cy, 0)[0] - 1.2)} ${f(iso(cx, cy, z + h - 5)[1])}V${f(iso(cx, cy, z + 4)[1])}`} stroke={shade(c, -0.4)} strokeOpacity={0.25} strokeWidth={0.8} />
      <Box x={cx - r - 0.04} y={cy - r - 0.04} z={z + h - 4} w={2 * r + 0.08} d={2 * r + 0.08} h={4} c={c} />
    </g>
  );
}

/** Chimney with a cap and a couple of brick courses. */
export function Chimney({ x, y, z, h = 22, c = '#e8a27f', s = 0.32 }: { x: number; y: number; z: number; h?: number; c?: string; s?: number }) {
  return (
    <g>
      <Box x={x} y={y} z={z} w={s} d={s} h={h} c={c} />
      <FaceY x={x} y={y + s} z={z + h}>
        <path d={`M0 5h${s * 32}M0 10h${s * 32}M0 15h${s * 32}M${s * 10} 0v5M${s * 22} 5v5M${s * 10} 10v5`} stroke={shade(c, -0.5)} strokeOpacity={0.2} strokeWidth={0.7} />
      </FaceY>
      <Box x={x - 0.04} y={y - 0.04} z={z + h} w={s + 0.08} d={s + 0.08} h={4} c={shade(c, -0.12)} />
      <Box x={x + s * 0.25} y={y + s * 0.25} z={z + h + 4} w={s * 0.5} d={s * 0.5} h={3} c={shade(c, -0.25)} noOutline />
    </g>
  );
}

/* ───────── garlands ───────── */
/** Sagging string between two screen points with pennants or fairy lights. */
export function Garland({ a, b, sag = 8, kind = 'flags', colors = ['#f7a7bf', '#ffd86b', '#9fd3f0', '#a8dcb6'] }: { a: Pt; b: Pt; sag?: number; kind?: 'flags' | 'lights'; colors?: string[] }) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
  const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + sag * 4 * t * (1 - t)];
  const mid = at(0.5);
  return (
    <g>
      <path d={`M${f(a[0])} ${f(a[1])}Q${f(2 * mid[0] - (a[0] + b[0]) / 2)} ${f(2 * mid[1] - (a[1] + b[1]) / 2)} ${f(b[0])} ${f(b[1])}`} stroke={INK} strokeOpacity={0.45} strokeWidth={0.7} fill="none" />
      {Array.from({ length: n - 1 }).map((_, i) => {
        const p = at((i + 1) / n);
        return kind === 'flags' ? (
          <path key={i} d={`M${f(p[0] - 2.6)} ${f(p[1])}l2.6 5.4l2.6 -5.4z`} fill={colors[i % colors.length]} stroke={shade(colors[i % colors.length], -0.4)} strokeOpacity={0.5} strokeWidth={0.6} />
        ) : (
          <circle key={i} cx={p[0]} cy={p[1] + 1.6} r={1.6} fill={LAMP} stroke="#e0b94c" strokeWidth={0.5} />
        );
      })}
    </g>
  );
}

/* ───────── small exterior props ───────── */
/** Potted topiary / shrub (tile coords). */
export function PotPlant({ x, y, c = '#e8a27f', leaf = '#86cf6c', bloom, tall }: { x: number; y: number; c?: string; leaf?: string; bloom?: string; tall?: boolean }) {
  const [sx, sy] = iso(x, y, tall ? 24 : 15);
  return (
    <g>
      <Cyl cx={x} cy={y} z={0} r={0.1} h={8} c={c} />
      <Cyl cx={x} cy={y} z={7} r={0.12} h={2.5} c={shade(c, 0.1)} top="#8b6a55" />
      {tall && <path d={`M${f(iso(x, y, 9)[0])} ${f(iso(x, y, 9)[1])}v-8`} stroke={WALNUT} strokeWidth={1.6} />}
      <Ball cx={x} cy={y} z={tall ? 24 : 15} r={tall ? 7 : 6.5} c={leaf} />
      {tall && <Ball cx={x} cy={y} z={34} r={5} c={shade(leaf, 0.08)} />}
      {bloom && [[-3, -2], [2.5, -4], [3.5, 1.5]].map(([dx, dy], i) => <circle key={i} cx={sx + dx} cy={sy + dy} r={1.5} fill={bloom} />)}
    </g>
  );
}
