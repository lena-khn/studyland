/**
 * The StudyLand plush kit: the shared drawing language of every character
 * (avatars, companions, guides).
 *
 * Look: soft rounded plush / premium sticker. Every silhouette gets a clean
 * warm outline in a deep version of its own colour (never flat black), a soft
 * sheen from the upper left with a gentle falloff to the lower right (like felt
 * under a window), small stitched seams on fabric, glossy eyes with two
 * catch-lights and rosy blush. Everything sets its own `stroke`, and the
 * character roots carry `sl-noink lw-noink`, so the illustration ink passes
 * (svg.sl-inked / .lw-ink) leave the characters alone.
 *
 * Sizes are given for the avatar frame (≈ 58 units tall). The companions are
 * drawn ~6.3× larger and pass `k` to scale line widths.
 */
import { useId, type CSSProperties } from 'react';
import './plush.css';

export const INK = '#3a2b28';
export const BLUSH = '#f79f9c';
export const MOUTH = '#b4505f';
export const TONGUE = '#f58ea0';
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
/** The outline colour for a fill: a deep, warm version of itself. */
export function line(c: string) {
  const [r, g, b] = rgb(c);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // pale fills need a firmer line, very dark ones a slightly lifted one
  return lum < 0.22 ? mix(c, '#000000', 0.45) : mix(c, '#3b2622', lum > 0.8 ? 0.6 : 0.55);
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
      <path d={d} stroke="#fff" strokeOpacity={0.22} strokeWidth={w * 0.28} transform={`translate(${-w * 0.16} ${-w * 0.18})`} />
    </g>
  );
}

/** Stitched seam (dashed) in a deeper tone of the fabric. */
export function Stitch({ d, c, k = 1, light = false, opacity = 0.75 }: { d: string; c: string; k?: number; light?: boolean; opacity?: number }) {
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
        <stop offset="0" stopColor="#fff" stopOpacity={0.42} />
        <stop offset="0.4" stopColor="#fff" stopOpacity={0} />
        <stop offset="0.78" stopColor="#3b2622" stopOpacity={0.03} />
        <stop offset="1" stopColor="#3b2622" stopOpacity={0.2} />
      </radialGradient>
      <radialGradient id={`${id}b`} cx="0.3" cy="0.18" r="0.98">
        <stop offset="0" stopColor="#fff" stopOpacity={0.34} />
        <stop offset="0.42" stopColor="#fff" stopOpacity={0} />
        <stop offset="1" stopColor="#3b2622" stopOpacity={0.24} />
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
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={opacity} transform={`rotate(${rot} ${x} ${y})`} />;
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
  const cx = x + dx * s;
  const sparkle = look === 'sparkle';
  const gentle = look === 'gentle';
  const rx = (sparkle ? 2.45 : gentle ? 2.15 : 2.2) * s;
  const ryy = (sparkle ? ry * 1.1 : gentle ? ry * 0.74 : ry) * s;
  const cy = gentle ? y + 0.45 * s : y;
  const dark = line(iris);
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ryy} fill={iris} stroke={INK} strokeWidth={0.38 * s} />
      {/* lower iris glow + pupil */}
      <ellipse cx={cx} cy={cy + ryy * 0.42} rx={rx * 0.72} ry={ryy * 0.42} fill={tone(iris, 0.45)} opacity={0.55} />
      <ellipse cx={cx} cy={cy + ryy * 0.08} rx={rx * 0.5} ry={ryy * 0.56} fill={dark} opacity={0.9} />
      {/* catch-lights */}
      {sparkle ? (
        <path
          d={`M${cx + 0.8 * s} ${cy - ryy * 0.62} q0.12 ${0.62 * s} ${0.74 * s} ${0.74 * s} q${-0.62 * s} 0.12 ${-0.74 * s} ${0.74 * s} q-0.12 ${-0.62 * s} ${-0.74 * s} ${-0.74 * s} q${0.62 * s} -0.12 ${0.74 * s} ${-0.74 * s}z`}
          fill="#fff"
        />
      ) : (
        <circle cx={cx + 0.78 * s} cy={cy - ryy * 0.4} r={0.92 * s} fill="#fff" />
      )}
      <circle cx={cx - 0.72 * s} cy={cy + ryy * 0.42} r={0.42 * s} fill="#fff" opacity={0.85} />
      {/* lids & lashes */}
      {look === 'lashes' && (
        <path
          d={`M${cx - rx * 1.02} ${cy - ryy * 0.5} Q${cx} ${cy - ryy * 1.28} ${cx + rx * 1.02} ${cy - ryy * 0.5} M${cx + side * rx * 0.86} ${cy - ryy * 0.78} l${side * 0.95 * s} ${-0.85 * s}`}
          stroke={INK}
          strokeWidth={0.72 * s}
          fill="none"
          strokeLinecap="round"
        />
      )}
      {gentle && <path d={`M${cx - rx * 1.08} ${cy - ryy * 0.42} Q${cx} ${cy - ryy * 1.34} ${cx + rx * 1.08} ${cy - ryy * 0.42}`} stroke={INK} strokeWidth={0.8 * s} fill="none" strokeLinecap="round" />}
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
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={BLUSH} opacity={opacity} />
      <circle cx={x - rx * 0.35} cy={y - ry * 0.3} r={ry * 0.26} fill="#fff" opacity={0.6} />
    </g>
  );
}
