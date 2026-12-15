/**
 * The StudyLand plush kit: the shared drawing language of every character
 * (avatars, companions, guides).
 *
 * Look (slice of life, matching the people in ../slice): one warm
 * charcoal-brown outline on every silhouette, flat muted colour with a single
 * soft shadow step, small solid eyes with one tiny catch-light and only a
 * faint warm cheek. No felt sheen, no stitched seams, no doll-like gloss. Everything sets its own `stroke`, and the
 * character roots carry `sl-noink lw-noink`, so the illustration ink passes
 * (svg.sl-inked / .lw-ink) leave the characters alone.
 *
 * Sizes are given for the avatar frame (≈ 58 units tall). The companions are
 * drawn ~6.3× larger and pass `k` to scale line widths.
 */
import { useId, type CSSProperties } from 'react';
import './plush.css';

export const INK = '#3b2f29';
export const BLUSH = '#d9947f';
export const MOUTH = '#7a463c';
export const TONGUE = '#c98a80';
/** Outline width in avatar units. */
export const LW = 0.72;

/** Class for character roots: the ink passes skip them (they draw their own lines). */
export const NOINK = 'sl-noink lw-noink';

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [200, 180, 170];
}
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

/** Mix `a` toward `b` by t (0..1). */
export function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
/** Lighter (+) or darker (−) copy of a colour. */
export function tone(c: string, amt: number) {
  return amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#2a1a17', -amt);
}
/**
 * The outline colour: one warm charcoal-brown for every shape (the same line
 * the people are drawn with), lifted slightly on very dark fills so it still reads.
 */
export function line(c: string) {
  const [r, g, b] = rgb(c);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.22 ? mix(c, '#000000', 0.45) : '#3b2f29';
}

/** Outline props for a filled silhouette. `k` scales the width (companions use ≈ 6.3). */
export function outline(c: string, opacity = 1, k = 1) {
  return { stroke: line(c), strokeWidth: LW * k, strokeOpacity: opacity, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
}

/**
 * A soft limb: an outlined round-capped tube (arms, legs, tails, straps).
 * The highlight runs along the upper edge.
 */
export function Tube({ d, c, w = 4.4, k = 1, className, style }: { d: string; c: string; w?: number; k?: number; className?: string; style?: CSSProperties }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
      <path d={d} stroke={line(c)} strokeWidth={w + LW * 2 * k} />
      <path d={d} stroke={c} strokeWidth={w} />
    </g>
  );
}

/** Stitched seam (dashed) in a deeper tone of the fabric. */
export function Stitch({ d, c, k = 1, light = false, opacity = 0.75 }: { d: string; c: string; k?: number; light?: boolean; opacity?: number }) {
  // the slice-of-life line has no plush seams; kept as a no-op for older callers
  if (opacity >= 0) return null;
  return (
    <path
      d={d}
      fill="none"
      stroke={light ? '#fffaf3' : tone(c, -0.32)}
      strokeOpacity={opacity}
      strokeWidth={0.42 * k}
      strokeDasharray={`${0.95 * k} ${0.75 * k}`}
      strokeLinecap="round"
    />
  );
}

/**
 * Per-character gradients: a felt sheen (light upper-left, soft falloff at the
 * lower-right rim). Returns the defs node and the two fill URLs.
 */
export function useSheen() {
  const id = `pl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const defs = (
    <defs>
      <radialGradient id={`${id}h`} cx="0.36" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff" stopOpacity={0.06} />
        <stop offset="0.4" stopColor="#fff" stopOpacity={0} />
        <stop offset="0.8" stopColor="#3b2622" stopOpacity={0} />
        <stop offset="1" stopColor="#3b2622" stopOpacity={0.1} />
      </radialGradient>
      <radialGradient id={`${id}b`} cx="0.3" cy="0.18" r="0.98">
        <stop offset="0" stopColor="#fff" stopOpacity={0.05} />
        <stop offset="0.5" stopColor="#fff" stopOpacity={0} />
        <stop offset="1" stopColor="#3b2622" stopOpacity={0.12} />
      </radialGradient>
    </defs>
  );
  return { defs, head: `url(#${id}h)`, body: `url(#${id}b)` };
}

/**
 * The plush "one step of shading" for any outlined shape `d`: a soft crescent
 * of shadow along the lower-right rim — the shape itself, clipped to
 * everything outside a copy nudged up-left. Same treatment the companions use,
 * so avatars and animals share one material. The big cut-out lives inside the
 * clipPath (which never counts as geometry), so the drawn element is only the
 * shape: `transform-box: fill-box` animations keep their pivots, and a vector
 * clip stays crisp where a mask would be rasterised.
 */
export function Shade({ d, dx = 1.5, dy = 1.5, opacity = 0.15, c = '#6b3f35' }: { d: string; dx?: number; dy?: number; opacity?: number; c?: string }) {
  const id = `sh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <g pointerEvents="none">
      <clipPath id={id}>
        <path d={`M-400 -400 H400 V400 H-400Z ${d}`} clipRule="evenodd" transform={`translate(${-dx} ${-dy})`} />
      </clipPath>
      <path d={d} fill={c} opacity={opacity} clipPath={`url(#${id})`} />
    </g>
  );
}

/** An ellipse as a path (for Shade / clip use). */
export const ellipseD = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;

/** A small soft highlight blob (for round parts: hands, feet, buns). */
export function Gloss({ x, y, rx, ry = rx * 0.6, rot = -30, opacity = 0.5 }: { x: number; y: number; rx: number; ry?: number; rot?: number; opacity?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={opacity * 0.2} transform={`rotate(${rot} ${x} ${y})`} />;
}

/** Four-point sparkle. */
export function Sparkle({ x, y, s = 2.4, c = '#ffd86b', className, style }: { x: number; y: number; s?: number; c?: string; className?: string; style?: CSSProperties }) {
  return (
    <path
      d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
      fill={c}
      stroke={line(c)}
      strokeWidth={s * 0.12}
      strokeLinejoin="round"
      className={className}
      style={style}
    />
  );
}

export function Zzz({ x, y, size = 8 }: { x: number; y: number; size?: number }) {
  return (
    <g fill="#9d86d6" fontWeight={800} fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" aria-hidden>
      <text x={x} y={y} fontSize={size} className="anim-zzz">
        z
      </text>
      <text x={x + size * 0.38} y={y - size * 0.38} fontSize={size * 0.75} className="anim-zzz" style={{ animationDelay: '0.8s' }}>
        z
      </text>
      <text x={x + size * 0.62} y={y - size * 0.75} fontSize={size * 0.6} className="anim-zzz" style={{ animationDelay: '1.6s' }}>
        z
      </text>
    </g>
  );
}

export function Heart({ x, y, s = 1, c = '#f78fa7', className, style }: { x: number; y: number; s?: number; c?: string; className?: string; style?: CSSProperties }) {
  return (
    <path
      d={`M${x} ${y + 2.6 * s} C${x - 4.4 * s} ${y - 0.2 * s} ${x - 2.6 * s} ${y - 3.8 * s} ${x} ${y - 1.6 * s} C${x + 2.6 * s} ${y - 3.8 * s} ${x + 4.4 * s} ${y - 0.2 * s} ${x} ${y + 2.6 * s}Z`}
      fill={c}
      stroke={line(c)}
      strokeWidth={0.4 * s}
      strokeLinejoin="round"
      className={className}
      style={style}
    />
  );
}

export type EyeLook = 'lashes' | 'round' | 'sparkle' | 'gentle';

/**
 * One open glossy eye. `side` is −1 for the viewer's left eye and 1 for the
 * right (lashes flick outward). Coordinates are the eye centre; `s` scales.
 */
export function GlossEye({ x, y, look = 'round', iris = INK, side = 1, s = 1, ry = 2.6, dx = 0 }: { x: number; y: number; look?: EyeLook; iris?: string; side?: number; s?: number; ry?: number; dx?: number }) {
  // small, solid, natural eyes: one dark shape and a single tiny catch-light (no doll gloss)
  const cx = x + dx * s;
  const rx = 1.45 * s;
  const ryy = (look === 'gentle' ? ry * 0.6 : ry * 0.78) * s;
  const cy = look === 'gentle' ? y + 0.4 * s : y;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ryy} fill={mix(iris, '#231c22', 0.4)} />
      <circle cx={cx + 0.45 * s} cy={cy - ryy * 0.38} r={0.42 * s} fill="#fff" opacity={0.85} />
      {look === 'lashes' && <path d={`M${cx + side * rx * 0.7} ${cy - ryy * 0.8} l${side * 0.7 * s} ${-0.6 * s}`} stroke={INK} strokeWidth={0.5 * s} strokeLinecap="round" />}
      {look === 'gentle' && <path d={`M${cx - rx * 1.2} ${cy - ryy * 0.5} Q${cx} ${cy - ryy * 1.4} ${cx + rx * 1.2} ${cy - ryy * 0.5}`} stroke={INK} strokeWidth={0.55 * s} fill="none" strokeLinecap="round" />}
    </g>
  );
}

/** Closed or smiling eye arcs. */
export function ArcEye({ x, y, up, s = 1 }: { x: number; y: number; up: boolean; s?: number }) {
  return (
    <path
      d={up ? `M${x - 2.3 * s} ${y + 0.8 * s} Q${x} ${y - 2.3 * s} ${x + 2.3 * s} ${y + 0.8 * s}` : `M${x - 2.3 * s} ${y} Q${x} ${y + 2.1 * s} ${x + 2.3 * s} ${y}`}
      stroke={INK}
      strokeWidth={1.25 * s}
      fill="none"
      strokeLinecap="round"
    />
  );
}

/** Rosy cheeks with a tiny highlight. */
export function Blush({ x, y, rx = 2.6, ry = 1.7, opacity = 0.75 }: { x: number; y: number; rx?: number; ry?: number; opacity?: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={BLUSH} opacity={opacity * 0.3} />
    </g>
  );
}
