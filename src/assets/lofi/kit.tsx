/**
 * Shared drawing kit for the /dev/art direction boards. Every shape is a
 * hand-placed bezier path rendered through the active direction's tokens:
 * line colour and weight, how shadows are cut (hard cel / soft airbrushed /
 * barely there), paper grain and a hand-drawn wobble.
 */
import { createContext, useContext, useId, type ReactNode } from 'react';

export type DirId = string;

export interface Look {
  name: string;
  skin: string;
  hair: string;
  hairStyle: 'long' | 'bun' | 'messy' | 'short';
  top: string;
  inner: string;
  topKind: 'cardigan' | 'sweater' | 'hoodie' | 'jacket';
  bottom: string;
  bottomKind: 'skirt' | 'wide' | 'jeans' | 'chinos';
  shoe: string;
  sock: string;
  extra?: 'glasses' | 'beanie' | 'clip';
  extraC?: string;
}

export interface PetPal {
  cat: string; catMark: string;
  bunny: string; bunnyIn: string;
  fox: string; foxBelly: string; foxDark: string;
  panda: string; pandaDark: string;
  frog: string; frogBelly: string; stone: string;
  nose: string;
}

export interface ScenePal {
  wall: string; wallLow: string; trim: string; floor: string; floorDark: string; rug: string; rugEdge: string;
  wood: string; woodDark: string; sky: string; skyLow: string; window: string; lamp: string; glow: string;
  leaf: string; leafDark: string; grass: string; grassDark: string; hill: string; hillFar: string;
  path: string; water: string; roof: string; roofDark: string; plaster: string; door: string; flowers: string[];
  book: string[]; night: boolean;
}

export interface Dir {
  id: DirId;
  name: string;
  tagline: string;
  notes: string[];
  /** Outline colour; null → each shape is lined with a deeper tint of its own fill. */
  ink: string | null;
  inkTint: string;
  lw: number;
  detail: number;
  wobble: number;
  shadeC: string;
  shadeOp: number;
  soft: number;
  hiC: string;
  hiOp: number;
  grain: number;
  headScale: number;
  /** body (below the neck) scale, pivoting at the feet */
  body: [number, number];
  eyes: 'oval' | 'lidded' | 'dot';
  paper: string;
  cast: Look[];
  pets: PetPal;
  scene: ScenePal;
}

/* ───────── colour ───────── */

const hex = (c: string) => {
  const h = c.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const f = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${f(r1, r2)}${f(g1, g2)}${f(b1, b2)}`;
}

/* ───────── context ───────── */

const Ctx = createContext<Dir | null>(null);
export const DirProvider = ({ dir, children }: { dir: Dir; children: ReactNode }) => <Ctx.Provider value={dir}>{children}</Ctx.Provider>;
export function useDir() {
  const d = useContext(Ctx);
  if (!d) throw new Error('no direction');
  return d;
}

/** Only the rendering tokens — what characters need. */
export type Render = Pick<Dir, 'id' | 'ink' | 'inkTint' | 'lw' | 'detail' | 'wobble' | 'shadeC' | 'shadeOp' | 'soft' | 'hiC' | 'hiOp' | 'headScale' | 'body' | 'eyes'>;

/**
 * The shipped Dusk Lofi tokens: self-tinted line, violet form shadow, warm
 * light catch. No filters (no blur, no wobble) so a crowd of characters stays
 * cheap and never depends on <defs> being present.
 */
export const LOFI: Render = {
  id: 'lofi',
  ink: null,
  inkTint: '#2a2140',
  lw: 2.6,
  detail: 1.5,
  wobble: 0,
  shadeC: '#3c2f5c',
  shadeOp: 0.22,
  soft: 0,
  hiC: '#fff1d6',
  hiOp: 0.4,
  headScale: 0.93,
  body: [0.94, 1.07],
  eyes: 'lidded',
};

/** Rendering tokens: a dev board's direction if one is provided, else the shipped look. */
export function useRender(): Render {
  return useContext(Ctx) ?? LOFI;
}

export function reducedMotion() {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export const inkFor = (dir: Render, fill: string) => dir.ink ?? (fill.startsWith('#') ? mix(fill, dir.inkTint, 0.55) : dir.inkTint);

/* ───────── primitives ───────── */

/** A filled, outlined shape; children are shading drawn clipped inside it. */
export function Part({ d, c, children, lw, line = true }: { d: string; c: string; children?: ReactNode; lw?: number; line?: boolean }) {
  const dir = useRender();
  const id = 'p' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <g>
      <path d={d} fill={c} />
      {children && (
        <>
          <clipPath id={id}>
            <path d={d} />
          </clipPath>
          <g clipPath={`url(#${id})`}>{children}</g>
        </>
      )}
      {line && <path d={d} fill="none" stroke={inkFor(dir, c)} strokeWidth={lw ?? dir.lw} strokeLinejoin="round" strokeLinecap="round" />}
    </g>
  );
}

/** Form shadow (light comes from the upper left). */
export function Sh({ d, k = 1 }: { d: string; k?: number }) {
  const dir = useRender();
  return <path d={d} fill={dir.shadeC} opacity={dir.shadeOp * k} filter={dir.soft ? `url(#soft-${dir.id})` : undefined} />;
}

/** Light catch / rim. */
export function Hi({ d, k = 1 }: { d: string; k?: number }) {
  const dir = useRender();
  if (!dir.hiOp) return null;
  return <path d={d} fill={dir.hiC} opacity={dir.hiOp * k} filter={dir.soft ? `url(#soft-${dir.id})` : undefined} />;
}

/** Interior line (folds, seams, creases) — lighter than the outline. */
export function Ln({ d, c, w, o = 0.8 }: { d: string; c: string; w?: number; o?: number }) {
  const dir = useRender();
  return <path d={d} fill="none" stroke={inkFor(dir, c)} strokeWidth={w ?? dir.detail} strokeLinecap="round" strokeLinejoin="round" opacity={o} />;
}

/** Filters for one board: wobble (hand-drawn line), soft shadow blur, paper grain. */
export function Defs() {
  const dir = useDir();
  return (
    <defs>
      <filter id={`wob-${dir.id}`} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale={dir.wobble} />
      </filter>
      <filter id={`soft-${dir.id}`} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={dir.soft || 0.01} />
      </filter>
      <filter id={`grain-${dir.id}`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="3" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0 0.1  0 0 0 -1.4 1.1" />
      </filter>
      <radialGradient id={`glow-${dir.id}`}>
        <stop offset="0" stopColor={dir.scene.glow} stopOpacity="0.75" />
        <stop offset="1" stopColor={dir.scene.glow} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`sky-${dir.id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={dir.scene.sky} />
        <stop offset="1" stopColor={dir.scene.skyLow} />
      </linearGradient>
    </defs>
  );
}

/** Wraps art in the direction's hand-drawn wobble. */
export function Ink({ children }: { children: ReactNode }) {
  const dir = useRender();
  return <g filter={dir.wobble ? `url(#wob-${dir.id})` : undefined}>{children}</g>;
}

/** Paper grain laid over a panel. */
export function Grain({ w, h, x = 0, y = 0 }: { w: number; h: number; x?: number; y?: number }) {
  const dir = useDir();
  if (!dir.grain) return null;
  return <rect x={x} y={y} width={w} height={h} filter={`url(#grain-${dir.id})`} opacity={dir.grain} style={{ mixBlendMode: 'multiply' }} pointerEvents="none" />;
}

/** Scalloped outline through points — curls, foliage, wool. */
export function scallop(pts: [number, number][], bulge = -0.55) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i <= pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i % pts.length];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const nx = -(y1 - y0) * bulge;
    const ny = (x1 - x0) * bulge;
    d += ` Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${x1} ${y1}`;
  }
  return d + 'Z';
}

/** Points on an ellipse (for scallop). */
export function ring(cx: number, cy: number, rx: number, ry: number, n: number, rot = 0): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return [+(cx + Math.cos(a) * rx).toFixed(1), +(cy + Math.sin(a) * ry).toFixed(1)] as [number, number];
  });
}

/** SMIL loop (additive, so it stacks on a group's own transform). */
export function Anim({ type, v, dur, begin = 0, kt }: { type: 'rotate' | 'translate' | 'scale' | 'skewX'; v: (string | number)[]; dur: number; begin?: number; kt?: number[] }) {
  if (reducedMotion()) return null;
  const keyTimes = kt ?? v.map((_, i) => i / (v.length - 1));
  return (
    <animateTransform
      attributeName="transform"
      type={type}
      additive="sum"
      values={v.join(';')}
      keyTimes={keyTimes.join(';')}
      calcMode="spline"
      keySplines={Array(v.length - 1).fill('0.42 0 0.58 1').join(';')}
      dur={`${dur}s`}
      begin={`${begin}s`}
      repeatCount="indefinite"
    />
  );
}

/** Looping attribute animation (opacity, ry…). */
export function Tween({ attr, v, dur, begin = 0, kt }: { attr: string; v: (string | number)[]; dur: number; begin?: number; kt?: number[] }) {
  if (reducedMotion()) return null;
  const keyTimes = kt ?? v.map((_, i) => i / (v.length - 1));
  return <animate attributeName={attr} values={v.join(';')} keyTimes={keyTimes.join(';')} dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" />;
}
