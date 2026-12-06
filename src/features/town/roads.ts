/**
 * Organic road & path network for StudyLand town (pure data + geometry).
 *
 * Roads are smooth Catmull-Rom curves through hand-placed control points that
 * meander through the gaps between blocks, plots and buildings. The creek is
 * still crossed only at the bridges (y = AVENUES), so walkability (which never
 * depended on roads — see pathing.ts) is unchanged.
 *
 * Everything is in grid units; `topPath` returns an SVG path in the flat
 * "Top" drawing space (32 px per tile) and `screenPath` in isometric screen
 * space (for CSS offset-path walkers). The iso projection is affine, so
 * projecting Bézier control points is exact.
 */
import { iso } from '@/engine/iso';
import { AVENUES, BEACH_Y, CREEK_X, RAIL_X, STREETS } from '@/game/town';

export type P = [number, number];
export type RoadKind = 'road' | 'lane' | 'footpath' | 'boardwalk';

export interface Road {
  id: string;
  kind: RoadKind;
  /** width in tiles */
  width: number;
  pts: P[];
}

const A1 = AVENUES[0] + 0.5; // 9.5
const A2 = AVENUES[1] + 0.5; // 19.5
const S1 = STREETS[0] + 0.5; // 11.5
const S2 = STREETS[1] + 0.5; // 23.5

export const ROADS: Road[] = [
  // ── main cobbled roads (gentle meanders inside the old corridors) ──
  {
    id: 'maple-way',
    kind: 'road',
    width: 1,
    pts: [[-0.6, A1 + 0.1], [3.5, A1 - 0.3], [7.6, A1 + 0.22], [S1, A1], [15, A1 - 0.3], [19, A1 + 0.25], [S2, A1], [CREEK_X - 0.4, A1], [CREEK_X + 2.4, A1], [30.5, A1 + 0.3], [34.5, A1 - 0.25], [RAIL_X - 0.2, A1]],
  },
  {
    id: 'clover-road',
    kind: 'road',
    width: 1,
    pts: [[-0.6, A2 + 0.1], [4, A2 - 0.28], [8, A2 + 0.25], [S1, A2], [15.2, A2 - 0.3], [19.2, A2 + 0.26], [S2, A2], [CREEK_X - 0.4, A2], [CREEK_X + 2.4, A2], [31, A2 - 0.3], [34.6, A2 + 0.22], [RAIL_X - 0.2, A2]],
  },
  {
    id: 'peony-path',
    kind: 'road',
    width: 1,
    pts: [[S1, -0.6], [S1 - 0.3, 3], [S1 + 0.28, 6.4], [S1, A1], [S1 - 0.3, 12.6], [S1 + 0.28, 16.4], [S1, A2], [S1 - 0.25, 22.8], [S1 + 0.22, 25.6], [S1, BEACH_Y - 0.2]],
  },
  {
    id: 'harbor-lane',
    kind: 'road',
    width: 1,
    pts: [[S2, -0.6], [S2 + 0.25, 3.8], [S2 - 0.3, 7.4], [S2, A1], [S2 - 0.2, 12.5], [S2 + 0.25, 16.4], [S2, A2], [S2 + 0.25, 23], [S2 - 0.2, 25.8], [S2, BEACH_Y - 0.2]],
  },
  // ── narrow lanes & garden walks ──
  {
    id: 'garden-walk',
    kind: 'lane',
    width: 0.55,
    pts: [[-0.4, 26.1], [3, 25.8], [6.5, 26.25], [S1, 26.0], [15, 25.75], [19, 26.2], [S2, 26.0], [CREEK_X - 0.6, 26.05]],
  },
  {
    id: 'garden-walk-east',
    kind: 'lane',
    width: 0.55,
    pts: [[CREEK_X + 2.6, 26.0], [30.5, 25.75], [34, 26.25], [RAIL_X - 0.4, 26.0]],
  },
  { id: 'windmill-lane', kind: 'footpath', width: 0.45, pts: [[10.3, A1 + 0.3], [10.4, 10.9], [9.9, 11.8], [9.15, 12.0]] },
  { id: 'park-path', kind: 'footpath', width: 0.45, pts: [[S1 + 0.4, 15.2], [14.5, 14.75], [17.2, 15.5], [19.5, 15.15], [21.2, 14.2], [S2 - 0.4, 15.0]] },
  { id: 'plaza-north', kind: 'footpath', width: 0.45, pts: [[20.3, A1 + 0.4], [20.1, 10.2], [20.3, 10.8]] },
  { id: 'pond-loop', kind: 'footpath', width: 0.4, pts: [[S1 + 0.4, 12.2], [12.6, 11.0], [14.5, 10.6], [17, 10.65], [18.6, 11.2]] },
  { id: 'beach-steps-w', kind: 'boardwalk', width: 0.5, pts: [[5.2, 26.1], [5.0, 27.2], [5.3, 28.4]] },
  { id: 'beach-steps-c', kind: 'boardwalk', width: 0.5, pts: [[18.2, 26.1], [18.5, 27.2], [18.1, 28.4]] },
  { id: 'beach-steps-e', kind: 'boardwalk', width: 0.5, pts: [[31.5, 26.0], [31.2, 27.2], [30.7, 28.4]] },
];

export const ROAD_BY_ID = Object.fromEntries(ROADS.map((r) => [r.id, r])) as Record<string, Road>;

/** Junctions where two cobbled roads meet (softened with a round paved apron). */
export const JUNCTIONS: P[] = [
  [S1, A1],
  [S2, A1],
  [S1, A2],
  [S2, A2],
];

/** Catmull-Rom (uniform) → cubic Bézier segments through every control point. */
function beziers(pts: P[]): Array<[P, P, P, P]> {
  const out: Array<[P, P, P, P]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    out.push([p1, c1, c2, p2]);
  }
  return out;
}

const f = (n: number) => n.toFixed(1);

/** SVG path in the flat Top drawing space (32 px / tile). */
export function topPath(pts: P[]) {
  const segs = beziers(pts);
  const s = (p: P) => `${f(p[0] * 32)} ${f(p[1] * 32)}`;
  return `M${s(segs[0][0])}` + segs.map(([, a, b, c]) => ` C${s(a)} ${s(b)} ${s(c)}`).join('');
}

/** Dense polyline sampling of the smooth curve (≈ every `step` tiles). */
export function sample(pts: P[], step = 0.2): P[] {
  const out: P[] = [];
  for (const [p0, c1, c2, p1] of beziers(pts)) {
    const n = Math.max(2, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / step));
    for (let i = out.length ? 1 : 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
      ]);
    }
  }
  return out;
}

/** Polyline shifted sideways by `d` tiles (positive = to the right of travel). */
export function offsetLine(line: P[], d: number): P[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] - (dy / l) * d, p[1] + (dx / l) * d];
  });
}

/** Sub-range [t0, t1] (fractions of arc length) of a polyline. */
export function slice(line: P[], t0: number, t1: number): P[] {
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (d: number): P => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k];
  };
  const d0 = t0 * L;
  const d1 = t1 * L;
  return [at(d0), ...line.filter((_, i) => cum[i] > d0 && cum[i] < d1), at(d1)];
}

/** Isometric screen-space polyline path (for CSS offset-path). */
export function screenPath(line: P[]) {
  return line.map((p, i) => `${i ? 'L' : 'M'}${iso(p[0], p[1], 0).map(f).join(' ')}`).join(' ');
}

const SAMPLES = ROADS.map((r) => ({ r, line: sample(r.pts, 0.25) }));

/** Distance (tiles) from a point to the nearest road edge; negative = on the road. */
export function roadClearance(x: number, y: number, kinds: RoadKind[] = ['road', 'lane', 'footpath', 'boardwalk']) {
  let best = Infinity;
  for (const { r, line } of SAMPLES) {
    if (!kinds.includes(r.kind)) continue;
    for (const [px, py] of line) best = Math.min(best, Math.hypot(px - x, py - y) - r.width / 2);
  }
  for (const [jx, jy] of JUNCTIONS) best = Math.min(best, Math.hypot(jx - x, jy - y) - 0.8);
  return best;
}

/**
 * Street-lamp spots: every ~`gap` tiles along the cobbled roads, alternating
 * kerb sides, skipping junctions, bridges and anything `blocked` says no to.
 */
export function lampSpots(blocked: (x: number, y: number) => boolean, gap = 5.2): P[] {
  const out: P[] = [];
  for (const { r, line } of SAMPLES) {
    if (r.kind !== 'road') continue;
    let since = gap * 0.55;
    let side = 1;
    for (let i = 1; i < line.length; i++) {
      since += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (since < gap) continue;
      const [p] = offsetLine([line[i - 1], line[i], line[Math.min(line.length - 1, i + 1)]], side * 0.78).slice(1, 2);
      const nearJunction = JUNCTIONS.some(([jx, jy]) => Math.hypot(jx - p[0], jy - p[1]) < 1.6);
      const nearCreek = p[0] > CREEK_X - 0.7 && p[0] < CREEK_X + 2.7;
      if (nearJunction || nearCreek || p[0] < 0.5 || p[0] > RAIL_X - 0.4 || p[1] < 0.5 || blocked(p[0], p[1]) || out.some(([a, b]) => Math.hypot(a - p[0], b - p[1]) < 2.5)) continue;
      out.push([+p[0].toFixed(2), +p[1].toFixed(2)]);
      since = 0;
      side = -side;
    }
  }
  return out;
}
