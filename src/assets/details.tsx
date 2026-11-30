/**
 * Higher-level illustration helpers shared by furniture and structure art.
 * Built on the primitives in ./draw — rounded ("soft") boxes, tapered legs,
 * pillows, leaves, pots and the small storytelling props (mugs, books, steam)
 * that make the world feel lived-in. Everything is plain paths: no filters,
 * masks or per-item gradients, so scenes with hundreds of items stay light.
 */
import type { Pt } from '@/engine/iso';
import { Cyl, Shadow, Top, iso, shade, tol } from './draw';

const f = (n: number) => n.toFixed(1);
export const sp = (p: Pt) => `${f(p[0])},${f(p[1])}`;
/** iso point as "sx,sy" string. */
export const I = (x: number, y: number, z = 0) => sp(iso(x, y, z));
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Closed polygon path with rounded corners (radius per corner or one for all, in screen px). */
export function roundPath(points: Pt[], r: number | number[]): string {
  const n = points.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const ri = Array.isArray(r) ? r[i] ?? 0 : r;
    if (ri <= 0) {
      d += `${i ? 'L' : 'M'}${sp(p1)} `;
      continue;
    }
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    const a = lerp(p1, p0, Math.min(ri, l1 / 2) / l1);
    const b = lerp(p1, p2, Math.min(ri, l2 / 2) / l2);
    d += `${i ? 'L' : 'M'}${sp(a)} Q${sp(p1)} ${sp(b)} `;
  }
  return `${d}Z`;
}

/** Polyline through iso points. */
export const isoPath = (list: Array<[number, number, number]>) => list.map(([x, y, z], i) => `${i ? 'L' : 'M'}${I(x, y, z)}`).join(' ');

interface SoftProps {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  c: string;
  /** corner radius in screen px */
  r?: number;
  top?: string;
  side?: string;
  hl?: boolean;
}
/** A box with softened corners — the base shape of upholstered and painted furniture. */
export function Soft({ x, y, z, w, d, h, c, r = 2.5, top, side, hl = true }: SoftProps) {
  const T0 = iso(x, y, z + h);
  const T1 = iso(x + w, y, z + h);
  const T2 = iso(x + w, y + d, z + h);
  const T3 = iso(x, y + d, z + h);
  const B1 = iso(x + w, y, z);
  const B2 = iso(x + w, y + d, z);
  const B3 = iso(x, y + d, z);
  const s = tol(c);
  const rb = Math.min(r, h / 2);
  const rt = Math.min(r, ((w + d) * 16) / 2);
  return (
    <g>
      {h > 0 && <path d={roundPath([T0, T1, B1, B2, B3, T3], [rt, rt, rb, rb, rb, rt])} fill={c} {...s} />}
      {h > 0 && <path d={roundPath([T2, T1, B1, B2], [0, rt, rb, rb])} fill={side ?? shade(c, -0.14)} />}
      <path d={roundPath([T0, T1, T2, T3], rt)} fill={top ?? shade(c, 0.22)} {...s} />
      {hl && (w + d) * 32 > 12 && (
        <path d={`M${sp(lerp(T3, T0, 0.18))} L${sp(lerp(T3, T0, 0.86))}`} transform="translate(0.6 1)" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} strokeLinecap="round" />
      )}
    </g>
  );
}

/** Thin tapered leg (one path). */
export function Leg({ x, y, z = 0, h, c, w = 2.6, taper = 0.6 }: { x: number; y: number; z?: number; h: number; c: string; w?: number; taper?: number }) {
  const [tx, ty] = iso(x, y, z + h);
  const [bx, by] = iso(x, y, z);
  const b = (w * taper) / 2;
  return <path d={`M${f(tx - w / 2)},${f(ty)} L${f(tx + w / 2)},${f(ty)} L${f(bx + b)},${f(by)} Q${f(bx)},${f(by + 1)} ${f(bx - b)},${f(by)} Z`} fill={shade(c, -0.1)} {...tol(c)} />;
}

/** Screen-space puffy pillow centred on an iso point. */
export function Pillow({ x, y, z, w = 12, h = 9, c, tilt = 0, tuft = true }: { x: number; y: number; z: number; w?: number; h?: number; c: string; tilt?: number; tuft?: boolean }) {
  const [sx, sy] = iso(x, y, z);
  const a = w / 2;
  const b = h / 2;
  return (
    <g transform={`translate(${f(sx)} ${f(sy)}) rotate(${tilt})`}>
      <path d={`M${-a},${-b} Q0,${-b - 2.5} ${a},${-b} Q${a + 2.5},0 ${a},${b} Q0,${b + 2.5} ${-a},${b} Q${-a - 2.5},0 ${-a},${-b} Z`} fill={c} {...tol(c)} />
      <path d={`M${f(-a * 0.55)},${f(-b * 0.4)} q${f(a * 0.4)},${f(-b * 0.35)} ${f(a * 0.8)},${f(-b * 0.2)}`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
      {tuft && <circle cx={0} cy={1} r={0.9} fill={shade(c, -0.3)} opacity={0.6} />}
    </g>
  );
}

/** Mug / cup with optional rising steam. */
export function Mug({ x, y, z, c = '#fffaf3', steam = false, r = 0.055, h = 6 }: { x: number; y: number; z: number; c?: string; steam?: boolean; r?: number; h?: number }) {
  const [sx, sy] = iso(x, y, z);
  const rx = r * 45;
  return (
    <g>
      <path d={`M${f(sx + rx - 0.3)},${f(sy - h + 1.5)} q3.2,0.5 2.6,2.6 q-0.5,1.6 -2.6,1.4`} fill="none" {...tol(c, 0.9)} strokeWidth={1.2} />
      <Cyl cx={x} cy={y} z={z} r={r} h={h} c={c} top="#9a6a4c" />
      {steam && <Steam sx={sx} sy={sy - h - 2} />}
    </g>
  );
}

export function Steam({ sx, sy, s = 1 }: { sx: number; sy: number; s?: number }) {
  return (
    <path
      className="anim-steam sl-ambient"
      d={`M${f(sx - 1.5 * s)},${f(sy)} q${-2 * s},${-3 * s} 0,${-6 * s} q${2 * s},${-3 * s} 0,${-6 * s} M${f(sx + 1.8 * s)},${f(sy - 1)} q${-2 * s},${-3 * s} 0,${-5 * s} q${2 * s},${-2.5 * s} 0,${-5 * s}`}
      fill="none"
      stroke="#ffffff"
      strokeOpacity={0.85}
      strokeWidth={1.1}
      strokeLinecap="round"
    />
  );
}

const BOOK_COLS = ['#e98aa9', '#8fc1a9', '#f3c86b', '#9fb6e0', '#c7a4e6', '#f2a07b'];
/** A small stack of closed books lying flat (iso, centred at x,y). */
export function BookStack({ x, y, z, n = 2, cols = BOOK_COLS, start = 0 }: { x: number; y: number; z: number; n?: number; cols?: string[]; start?: number }) {
  return (
    <g>
      {Array.from({ length: n }).map((_, i) => {
        const c = cols[(i + start) % cols.length];
        const o = i % 2 ? 0.02 : -0.015;
        return <Soft key={i} x={x - 0.13 + o} y={y - 0.09 - o} z={z + i * 3} w={0.26 - i * 0.03} d={0.18 - i * 0.015} h={3} c={c} top="#fbf3e6" r={1} hl={false} />;
      })}
    </g>
  );
}

/** Open book lying on a horizontal surface (pages up). */
export function OpenBook({ x, y, z, c = '#9fb6e0' }: { x: number; y: number; z: number; c?: string }) {
  return (
    <Top x={x} y={y} z={z + 0.6}>
      <path d="M-1 -1 H17 V12 H-1 Z" fill={c} {...tol(c)} />
      <path d="M0 0 Q4 -1.5 8 0.5 Q12 -1.5 16 0 V11 Q12 9.6 8 11.5 Q4 9.6 0 11 Z" fill="#fffaf0" {...tol('#f1e2cc')} />
      <path d="M8 0.5 V11.5 M2 3 H6 M2 5.5 H6.5 M2 8 H5 M10 3 H14 M10 5.5 H13.5" stroke="#b9a48e" strokeOpacity={0.6} strokeWidth={0.6} />
    </Top>
  );
}

/** Leaf pointing up from its stem base (local coords) with a vein. */
export const leafD = (len: number, wid: number) => `M0,0 Q${wid},${-len * 0.45} 0,${-len} Q${-wid},${-len * 0.45} 0,0 Z`;
export function Leaf({ sx, sy, len, wid, rot, c, vein = true }: { sx: number; sy: number; len: number; wid: number; rot: number; c: string; vein?: boolean }) {
  return (
    <g transform={`translate(${f(sx)} ${f(sy)}) rotate(${rot})`}>
      <path d={leafD(len, wid)} fill={c} {...tol(c)} />
      {vein && <path d={`M0,${f(-len * 0.12)} L0,${f(-len * 0.8)}`} stroke={shade(c, -0.35)} strokeOpacity={0.45} strokeWidth={0.7} />}
    </g>
  );
}

/** Tapered flower pot with rim and soil; returns soil height via `h`. */
export function PlantPot({ cx = 0.5, cy = 0.5, z = 0, r = 0.22, h = 14, c = '#e8a27f', shadow = true, band }: { cx?: number; cy?: number; z?: number; r?: number; h?: number; c?: string; shadow?: boolean; band?: string }) {
  const [sx, sy] = iso(cx, cy, z);
  const rt = r * 45;
  const rb = rt * 0.74;
  const ry = (v: number) => v * 0.5;
  const top = sy - h;
  return (
    <g>
      {shadow && <Shadow cx={cx} cy={cy} r={r + 0.04} z={z} />}
      <path d={`M${f(sx - rt * 0.92)},${f(top + 2)} L${f(sx - rb)},${f(sy)} A${f(rb)},${f(ry(rb))} 0 0 0 ${f(sx + rb)},${f(sy)} L${f(sx + rt * 0.92)},${f(top + 2)} Z`} fill={c} {...tol(c)} />
      <path d={`M${f(sx + rt * 0.15)},${f(top + 2 + ry(rt) * 0.95)} L${f(sx + rb * 0.15)},${f(sy + ry(rb) * 0.98)} A${f(rb)},${f(ry(rb))} 0 0 0 ${f(sx + rb)},${f(sy)} L${f(sx + rt * 0.92)},${f(top + 2)} Z`} fill={shade(c, -0.14)} opacity={0.75} />
      {band && <path d={`M${f(sx - rt * 0.88)},${f(top + 6)} A${f(rt * 0.88)},${f(ry(rt * 0.88))} 0 0 0 ${f(sx + rt * 0.88)},${f(top + 6)}`} stroke={band} strokeWidth={2} fill="none" />}
      <path d={`M${f(sx - rt)},${f(top)} v2.6 A${f(rt)},${f(ry(rt))} 0 0 0 ${f(sx + rt)},${f(top + 2.6)} v-2.6 Z`} fill={shade(c, 0.08)} {...tol(c)} />
      <ellipse cx={sx} cy={top} rx={rt} ry={ry(rt)} fill={shade(c, 0.2)} {...tol(c)} />
      <ellipse cx={sx} cy={top + 0.6} rx={rt * 0.8} ry={ry(rt * 0.8)} fill="#8b6a55" />
      <path d={`M${f(sx - rt * 0.8)},${f(top + 5)} v${f(h * 0.45)}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}

/** Tiny 2-leaf sprout (storytelling detail). */
export function Sprout({ sx, sy, c = '#7fc47a' }: { sx: number; sy: number; c?: string }) {
  return (
    <g>
      <path d={`M${f(sx)},${f(sy)} v-4`} stroke={shade(c, -0.3)} strokeWidth={0.9} />
      <path d={`M${f(sx)},${f(sy - 4)} q-3.5,-0.5 -4,-3 q3,-0.4 4,3 Z M${f(sx)},${f(sy - 3.4)} q3.2,-0.8 3.8,-3.4 q-3,0 -3.8,3.4 Z`} fill={c} {...tol(c)} strokeWidth={0.7} />
    </g>
  );
}

/** Loaf-shaped sleeping cat (storytelling detail). */
export function SleepyCat({ x, y, z, c = '#f2b37b' }: { x: number; y: number; z: number; c?: string }) {
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <path d={`M${f(sx - 9)},${f(sy)} q-1,-7 6,-8 q6,-1 10,3 q2,3 1,5 Z`} fill={c} {...tol(c)} />
      <path d={`M${f(sx + 4)},${f(sy - 1)} q-1,-5 2,-6.5 l0.6,-2.6 1.6,2 h1.6 l1.6,-2 0.4,2.8 q2,2.2 0.8,5.6 Z`} fill={shade(c, 0.08)} {...tol(c)} />
      <path d={`M${f(sx + 6.5)},${f(sy - 4.2)} q0.8,0.6 1.6,0 M${f(sx + 9.4)},${f(sy - 4.2)} q0.8,0.6 1.6,0 M${f(sx - 9)},${f(sy)} q-1,-3 3,-3 M${f(sx - 4)},${f(sy - 6.5)} q2,1 4,0`} stroke={shade(c, -0.5)} strokeOpacity={0.6} strokeWidth={0.8} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Soft warm light pool, uses the shared `#glow` gradient from MaterialDefs. */
export function Glow({ sx, sy, rx, ry, anim = true }: { sx: number; sy: number; rx: number; ry: number; anim?: boolean }) {
  return <ellipse className={anim ? 'anim-glow' : undefined} cx={sx} cy={sy} rx={rx} ry={ry} fill="url(#glow)" />;
}

/** Group with tinted texture strokes (seams, stitching). */
export function Seams({ d, c, o = 0.35, w = 0.8, dash }: { d: string; c: string; o?: number; w?: number; dash?: string }) {
  return <path d={d} fill="none" stroke={shade(c, -0.45)} strokeOpacity={o} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />;
}

/** Small flower head (screen space). */
export function Bloom({ sx, sy, r = 2.6, c, eye = '#f3c86b' }: { sx: number; sy: number; r?: number; c: string; eye?: string }) {
  const pet = [0, 72, 144, 216, 288]
    .map((a) => {
      const rad = (a * Math.PI) / 180;
      return `M${f(sx + Math.sin(rad) * r * 0.55)},${f(sy - Math.cos(rad) * r * 0.55)} m${f(-r * 0.45)},0 a${f(r * 0.45)},${f(r * 0.45)} 0 1 0 ${f(r * 0.9)},0 a${f(r * 0.45)},${f(r * 0.45)} 0 1 0 ${f(-r * 0.9)},0`;
    })
    .join(' ');
  return (
    <g>
      <path d={pet} fill={c} {...tol(c, 0.55)} strokeWidth={0.6} />
      <circle cx={sx} cy={sy} r={r * 0.32} fill={eye} />
    </g>
  );
}

/** Leaf outline at an absolute screen position (angle in degrees, 0 = straight up) — combine many into one path. */
export function leafAt(sx: number, sy: number, len: number, wid: number, ang: number): string {
  const r = (ang * Math.PI) / 180;
  const ux = Math.sin(r);
  const uy = -Math.cos(r);
  const mx = sx + ux * len * 0.45;
  const my = sy + uy * len * 0.45;
  return `M${f(sx)},${f(sy)} Q${f(mx - uy * wid)},${f(my + ux * wid)} ${f(sx + ux * len)},${f(sy + uy * len)} Q${f(mx + uy * wid)},${f(my - ux * wid)} ${f(sx)},${f(sy)} Z `;
}
/** Centre vein for leafAt. */
export function veinAt(sx: number, sy: number, len: number, ang: number): string {
  const r = (ang * Math.PI) / 180;
  const ux = Math.sin(r);
  const uy = -Math.cos(r);
  return `M${f(sx + ux * len * 0.12)},${f(sy + uy * len * 0.12)} L${f(sx + ux * len * 0.8)},${f(sy + uy * len * 0.8)} `;
}

/** Serrated fern/palm frond along a gently curling spine. Returns outline + midrib path data. */
export function frondAt(sx: number, sy: number, len: number, wid: number, ang: number, curl = 0.25, n = 6): { d: string; rib: string } {
  const r = (ang * Math.PI) / 180;
  const ux = Math.sin(r);
  const uy = -Math.cos(r);
  const px = -uy;
  const py = ux;
  const bend = ang >= 0 ? 1 : -1;
  const at = (t: number): Pt => [sx + ux * len * t + px * curl * len * t * t * bend, sy + uy * len * t + py * curl * len * t * t * bend];
  const left: string[] = [];
  const right: string[] = [];
  for (let k = 1; k < n * 2; k++) {
    const t = k / (n * 2);
    const wv = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.8) * (k % 2 ? 1 : 0.45);
    const [cx, cy] = at(t);
    left.push(`${f(cx + px * wv)},${f(cy + py * wv)}`);
    right.unshift(`${f(cx - px * wv)},${f(cy - py * wv)}`);
  }
  const tip = at(1);
  const rib = `M${f(sx)},${f(sy)} Q${sp(at(0.5))} ${sp(tip)} `;
  return { d: `M${f(sx)},${f(sy)} L${left.join(' L')} L${sp(tip)} L${right.join(' L')} Z `, rib };
}
