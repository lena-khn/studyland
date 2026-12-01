/**
 * Isometric SVG drawing primitives shared by every StudyLand asset, so all
 * furniture, walls and buildings share one perspective, outline and lighting.
 * Light comes from the upper-left: top faces lightest, +y faces mid, +x faces darkest.
 */
import type { ReactNode } from 'react';
import { faceXMatrix, faceYMatrix, iso, pts, shade, topMatrix } from '@/engine/iso';

export const OUTLINE = '#6b5246';
export const ol = { stroke: OUTLINE, strokeWidth: 1, strokeOpacity: 0.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
/** Tinted outline (style guide §4): the fill darkened toward warm brown, never black. */
export const tol = (fill: string, opacity = 0.7) => ({ stroke: shade(fill, -0.45), strokeWidth: 1, strokeOpacity: opacity, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });

interface BoxProps {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  c: string;
  top?: string;
  noOutline?: boolean;
}
/** Axis aligned box. x,y,w,d in tiles; z,h in px. */
export function Box({ x, y, z, w, d, h, c, top, noOutline }: BoxProps) {
  const s = noOutline ? {} : tol(c);
  const t = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
  const l = [iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)];
  const r = [iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)];
  // one highlight along the lit (upper-left) edges of the top face
  const big = (w + d) * 32 > 14 && !noOutline;
  const hl = big ? [iso(x, y + d, z + h), iso(x, y, z + h), iso(x + w, y, z + h)] : null;
  return (
    <g>
      {h > 0 && <polygon points={pts(l)} fill={c} {...s} />}
      {h > 0 && <polygon points={pts(r)} fill={shade(c, -0.14)} {...s} />}
      <polygon points={pts(t)} fill={top ?? shade(c, 0.22)} {...s} />
      {hl && <polyline points={pts(hl)} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 0.9)" />}
    </g>
  );
}

/** Flat drawing on a horizontal plane. 32 local px = 1 tile. */
export const Top = ({ x, y, z, children }: { x: number; y: number; z: number; children: ReactNode }) => (
  <g transform={topMatrix(x, y, z)}>{children}</g>
);
/** Flat drawing on the visible +y face of a vertical plane y=const. v grows downward from z. */
export const FaceY = ({ x, y, z, children }: { x: number; y: number; z: number; children: ReactNode }) => (
  <g transform={faceYMatrix(x, y, z)}>{children}</g>
);
/** Flat drawing on the visible +x face of a vertical plane x=const, origin at its front end. */
export const FaceX = ({ x, y, z, children }: { x: number; y: number; z: number; children: ReactNode }) => (
  <g transform={faceXMatrix(x, y, z)}>{children}</g>
);

const RX = 32 * Math.SQRT2;
const RY = 16 * Math.SQRT2;

/** Vertical cylinder centred on tile coords (cx, cy). r in tiles. */
export function Cyl({ cx, cy, z, r, h, c, top }: { cx: number; cy: number; z: number; r: number; h: number; c: string; top?: string }) {
  const [sx, sy] = iso(cx, cy, z);
  const rx = r * RX;
  const ry = r * RY;
  return (
    <g>
      <path
        d={`M${sx - rx},${sy - h} L${sx - rx},${sy} A${rx},${ry} 0 0 0 ${sx + rx},${sy} L${sx + rx},${sy - h} Z`}
        fill={c}
        {...tol(c)}
      />
      <path d={`M${sx},${sy + ry} A${rx},${ry} 0 0 0 ${sx + rx},${sy} L${sx + rx},${sy - h} L${sx},${sy - h} Z`} fill={shade(c, -0.12)} opacity={0.6} />
      <ellipse cx={sx} cy={sy - h} rx={rx} ry={ry} fill={top ?? shade(c, 0.22)} {...tol(c)} />
    </g>
  );
}

/** Soft round blob (foliage, cushions). Centre in tile coords + height. */
export function Ball({ cx, cy, z, r, c }: { cx: number; cy: number; z: number; r: number; c: string }) {
  const [sx, sy] = iso(cx, cy, z);
  return (
    <g>
      <circle cx={sx} cy={sy} r={r} fill={c} {...tol(c)} />
      <circle cx={sx - r * 0.35} cy={sy - r * 0.35} r={r * 0.4} fill={shade(c, 0.3)} opacity={0.7} />
      {r > 4 && <path d={`M${sx - r * 0.62} ${sy - r * 0.1} a${r * 0.65} ${r * 0.65} 0 0 1 ${r * 0.5} ${-r * 0.5}`} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} strokeLinecap="round" />}
    </g>
  );
}

/** Shadow ellipse under objects. */
export function Shadow({ cx, cy, r, z = 0 }: { cx: number; cy: number; r: number; z?: number }) {
  const [sx, sy] = iso(cx, cy, z);
  // soft contact shadow: a faint warm halo with a slightly darker core (no gradient defs needed)
  return (
    <g pointerEvents="none">
      <ellipse cx={sx} cy={sy} rx={r * RX} ry={r * RY} fill="#4a3b2c" opacity={0.07} />
      <ellipse cx={sx} cy={sy} rx={r * RX * 0.72} ry={r * RY * 0.7} fill="#4a3b2c" opacity={0.08} />
    </g>
  );
}

/** Terracotta pot used by plants. */
export function Pot({ cx = 0.5, cy = 0.5, r = 0.22, h = 14, c = '#e8a27f', z = 0 }: { cx?: number; cy?: number; r?: number; h?: number; c?: string; z?: number }) {
  return (
    <g>
      <Shadow cx={cx} cy={cy} r={r + 0.05} z={z} />
      <Cyl cx={cx} cy={cy} z={z} r={r * 0.85} h={h} c={c} />
      <Cyl cx={cx} cy={cy} z={z + h - 3} r={r} h={4} c={shade(c, 0.1)} top="#8b6a55" />
    </g>
  );
}

export { iso, pts, shade };
