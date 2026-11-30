/** Isometric projection helpers. Grid units: x,y in tiles; z in screen pixels. */
export const HALF_W = 32; // half tile width in px
export const HALF_H = 16; // half tile height in px
export const WALL_H = 96; // full wall height (px)
export const STUB_H = 14; // lowered wall height in cutaway mode
export const SLAB = 10; // floor slab thickness
export const LEVEL_H = WALL_H + SLAB;
export const MAX_LEVELS = 3;

export type Pt = [number, number];

export function iso(x: number, y: number, z = 0): Pt {
  return [(x - y) * HALF_W, (x + y) * HALF_H - z];
}

/** Inverse projection at a given height plane. Returns fractional grid coords. */
export function unIso(sx: number, sy: number, z = 0): { x: number; y: number } {
  const a = sx / HALF_W;
  const b = (sy + z) / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

export const pts = (list: Pt[]) => list.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/** Transform mapping a flat drawing (32px per tile, u→+x, w→+y) onto the horizontal plane at z. */
export function topMatrix(x: number, y: number, z: number) {
  const [sx, sy] = iso(x, y, z);
  return `matrix(1,0.5,-1,0.5,${sx},${sy})`;
}
/** Vertical plane y=const facing the viewer (+y normal). u→+x, v down from height z. */
export function faceYMatrix(x: number, y: number, z: number) {
  const [sx, sy] = iso(x, y, z);
  return `matrix(1,0.5,0,1,${sx},${sy})`;
}
/** Vertical plane x=const facing the viewer (+x normal). Origin at (x, yFront, z); u→−y, v down. */
export function faceXMatrix(x: number, yFront: number, z: number) {
  const [sx, sy] = iso(x, yFront, z);
  return `matrix(1,-0.5,0,1,${sx},${sy})`;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** amt > 0 lightens toward white, amt < 0 darkens toward a warm brown (not black — keeps the pastel look). */
export function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = amt >= 0 ? [255, 255, 255] : [92, 62, 58];
  const t = Math.abs(amt);
  const mix = (c: number, i: number) => Math.round(c + (target[i] - c) * t);
  return `#${[mix(r, 0), mix(g, 1), mix(b, 2)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
