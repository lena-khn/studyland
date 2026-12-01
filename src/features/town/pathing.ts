/**
 * Walking around town: a tile walkability grid, A* path finding with
 * string-pulling (so paths look natural rather than staircase-y), and
 * time-based interpolation along a path.
 *
 * Multiplayer only ever sends a path once (when someone clicks); every client
 * animates it locally from the same data, so nothing is streamed per frame.
 */
import { BEACH, BUILDINGS, PARK, buildingBounds } from './layout';
import { PLOTS, PLOT_SIZE, TOWN_D, TOWN_W, tileKind } from '@/game/town';

export type Pt = [number, number];

export interface Grid {
  w: number;
  h: number;
  /** 1 = walkable */
  cells: Uint8Array;
}

export function makeGrid(w: number, h: number, walkable: (x: number, y: number) => boolean): Grid {
  const cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells[y * w + x] = walkable(x, y) ? 1 : 0;
  return { w, h, cells };
}

export function isWalkable(g: Grid, x: number, y: number) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  return tx >= 0 && ty >= 0 && tx < g.w && ty < g.h && g.cells[ty * g.w + tx] === 1;
}

/** Nearest walkable point to (x, y) (breadth-first over tiles), or null if none. */
export function nearestWalkable(g: Grid, x: number, y: number, maxRadius = 6): Pt | null {
  if (isWalkable(g, x, y)) return [x, y];
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  let best: Pt | null = null;
  let bestD = Infinity;
  for (let r = 1; r <= maxRadius && !best; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = sx + dx;
        const ty = sy + dy;
        if (!isWalkable(g, tx, ty)) continue;
        const cx = tx + 0.5;
        const cy = ty + 0.5;
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = [cx, cy];
        }
      }
  return best;
}

/** Straight segment stays on walkable tiles? (sampled every 0.2 tiles, with a little body width) */
export function lineOfSight(g: Grid, a: Pt, b: Pt) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(len / 0.2));
  const r = 0.18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    if (!isWalkable(g, x - r, y - r) || !isWalkable(g, x + r, y - r) || !isWalkable(g, x - r, y + r) || !isWalkable(g, x + r, y + r)) return false;
  }
  return true;
}

/**
 * A* over tiles (8-way, no corner cutting), then string-pulled.
 * Returns points from `from` to `to` inclusive, or null if unreachable.
 */
export function findPath(g: Grid, from: Pt, to: Pt, maxNodes = 4000): Pt[] | null {
  const start = nearestWalkable(g, from[0], from[1]);
  const goal = nearestWalkable(g, to[0], to[1]);
  if (!start || !goal) return null;
  const sx = Math.floor(start[0]);
  const sy = Math.floor(start[1]);
  const gx = Math.floor(goal[0]);
  const gy = Math.floor(goal[1]);
  const W = g.w;
  const idx = (x: number, y: number) => y * W + x;
  if (sx === gx && sy === gy) return [start, goal];

  const gScore = new Float64Array(g.w * g.h).fill(Infinity);
  const came = new Int32Array(g.w * g.h).fill(-1);
  const closed = new Uint8Array(g.w * g.h);
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - gx);
    const dy = Math.abs(y - gy);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  // small binary heap of [f, index]
  const heap: Array<[number, number]> = [];
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };

  gScore[idx(sx, sy)] = 0;
  push(h(sx, sy), idx(sx, sy));
  let expanded = 0;
  let found = false;
  while (heap.length && expanded < maxNodes) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    expanded++;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    if (cx === gx && cy === gy) {
      found = true;
      break;
    }
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!isWalkable(g, nx, ny)) continue;
        if (dx && dy && (!isWalkable(g, cx + dx, cy) || !isWalkable(g, cx, cy + dy))) continue;
        const ni = idx(nx, ny);
        if (closed[ni]) continue;
        const ng = gScore[cur] + (dx && dy ? Math.SQRT2 : 1);
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          came[ni] = cur;
          push(ng + h(nx, ny), ni);
        }
      }
  }
  if (!found) return null;

  const tiles: Pt[] = [];
  for (let c = idx(gx, gy); c !== -1; c = came[c]) tiles.push([(c % W) + 0.5, Math.floor(c / W) + 0.5]);
  tiles.reverse();
  const raw: Pt[] = [start, ...tiles.slice(1, -1), goal];
  return smooth(g, raw);
}

/** String-pulling: drop waypoints that can be skipped with a clear straight line. */
export function smooth(g: Grid, pts: Pt[]): Pt[] {
  if (pts.length <= 2) return pts;
  const out: Pt[] = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !lineOfSight(g, pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

export function pathLength(path: Pt[]) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

/** Position and heading at distance `d` along the path (clamped). */
export function pointAt(path: Pt[], d: number): { x: number; y: number; dx: number; dy: number; done: boolean } {
  if (!path.length) return { x: 0, y: 0, dx: 0, dy: 1, done: true };
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const seg = Math.hypot(bx - ax, by - ay);
    if (left <= seg && seg > 0) {
      const t = left / seg;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dx: (bx - ax) / seg, dy: (by - ay) / seg, done: false };
    }
    left -= seg;
  }
  const n = path.length;
  const last = path[n - 1];
  const prev = path[Math.max(0, n - 2)];
  const seg = Math.hypot(last[0] - prev[0], last[1] - prev[1]) || 1;
  return { x: last[0], y: last[1], dx: (last[0] - prev[0]) / seg, dy: (last[1] - prev[1]) / seg, done: true };
}

/* ───────── the town's grid ───────── */

const inRect = (x: number, y: number, r: { x0: number; x1: number; y0: number; y1: number }) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

let townGrid: Grid | null = null;
/** Walkability of StudyLand town (built once, lazily). */
export function getTownGrid(): Grid {
  if (townGrid) return townGrid;
  const blocks = [
    ...BUILDINGS.map((b) => buildingBounds(b)),
    { x0: PARK.pond.x, x1: PARK.pond.x + PARK.pond.w, y0: PARK.pond.y, y1: PARK.pond.y + PARK.pond.d },
    { x0: PARK.plaza.x - 1, x1: PARK.plaza.x + 1, y0: PARK.plaza.y - 1, y1: PARK.plaza.y + 1 },
    // the back two rows of each home plot hold the house; the front row is the garden path
    ...PLOTS.map((p) => ({ x0: p.x + 0.15, x1: p.x + PLOT_SIZE - 0.15, y0: p.y + 0.15, y1: p.y + PLOT_SIZE - 1 })),
  ];
  const pierX = Math.floor(BEACH.pier.x);
  townGrid = makeGrid(TOWN_W, TOWN_D, (x, y) => {
    const cx = x + 0.5;
    const cy = y + 0.5;
    const k = tileKind(x, y);
    const pier = x === pierX && y >= Math.floor(BEACH.pier.y) && y < BEACH.pier.y + BEACH.pier.len;
    if (!pier && (k === 'water' || k === 'sea' || k === 'rail')) return false;
    return !blocks.some((r) => inRect(cx, cy, r));
  });
  return townGrid;
}

/** Where someone stands to "enter" a building: just in front of its door. */
export function buildingDoor(id: string): Pt | null {
  const b = BUILDINGS.find((q) => q.id === id);
  if (!b) return null;
  const r = buildingBounds(b);
  const g = getTownGrid();
  return nearestWalkable(g, b.x + b.w / 2, r.y1 + 0.5) ?? null;
}

/** The garden path in front of a home plot. */
export function plotFront(plotId: number): Pt {
  const p = PLOTS.find((q) => q.id === plotId) ?? PLOTS[0];
  return nearestWalkable(getTownGrid(), p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE - 0.5) ?? [p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE + 0.5];
}

/** Benches you can sit on: seat position + the spot to walk to. */
export function benchSeats(): Array<{ id: string; seat: Pt; approach: Pt }> {
  const g = getTownGrid();
  return PARK.benches.map((b, i) => {
    const seat: Pt = b.alongY ? [b.x + 0.15, b.y + 0.45] : [b.x + 0.45, b.y + 0.15];
    return { id: `bench${i}`, seat, approach: nearestWalkable(g, seat[0] + (b.alongY ? 0.6 : 0), seat[1] + (b.alongY ? 0 : 0.6)) ?? seat };
  });
}
