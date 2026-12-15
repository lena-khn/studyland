/** Geometry and colour helpers for the slice-of-life character rig. */

export type P = [number, number] | [number, number, 1];

/**
 * Smooth path through points (Catmull-Rom → cubic Béziers). A third element
 * of 1 marks a sharp corner, so one list can mix soft curves and crisp tips.
 */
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
    const c1x = p1[0] + (p2[0] - p0[0]) * s1;
    const c1y = p1[1] + (p2[1] - p0[1]) * s1;
    const c2x = p2[0] - (p3[0] - p1[0]) * s2;
    const c2y = p2[1] - (p3[1] - p1[1]) * s2;
    d += `C${r(c1x)} ${r(c1y)} ${r(c2x)} ${r(c2y)} ${r(p2[0])} ${r(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/** Mirror a left-half outline (listed top → bottom) into a closed symmetric one. */
export function sym(left: P[]): P[] {
  const right = left.map((p) => (p[2] ? [-p[0], p[1], 1] : [-p[0], p[1]]) as P).reverse();
  return [...left, ...right];
}

/** A bumpy outline around a centre — curls, knits and puffs. */
export function bumpy(cx: number, cy: number, rx: number, ry: number, n: number, amp: number, from = 0, to = Math.PI * 2): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n;
    const k = i % 2 ? 1 + amp : 1 - amp * 0.4;
    out.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  return out;
}

const parse = (c: string) => {
  let h = c.trim();
  if (!h.startsWith('#')) return [128, 128, 128];
  if (h.length === 4) h = '#' + [...h.slice(1)].map((d) => d + d).join('');
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
};
const hex = (a: number[]) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

export function mix(a: string, b: string, t: number) {
  const A = parse(a);
  const B = parse(b);
  return hex(A.map((v, i) => v + (B[i] - v) * t));
}
export function desat(c: string, t: number) {
  const [r, g, b] = parse(c);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return hex([r + (l - r) * t, g + (l - g) * t, b + (l - b) * t]);
}
export function lum(c: string) {
  const [r, g, b] = parse(c);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
}

/**
 * Saved avatars carry the old candy palette. Rather than rewrite anyone's data,
 * colours are calmed at draw time: less saturation, a touch of warm grey.
 */
export const calm = (c: string) => mix(desat(c, 0.32), '#e6dfd2', 0.1);
export const calmHair = (c: string) => mix(desat(c, 0.38), '#5a4a40', 0.12);
export const dark = (c: string, t = 0.18) => mix(c, '#2a1f1a', t);
