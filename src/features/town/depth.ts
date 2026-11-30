/**
 * Painter's-order sorting for isometric scenes (town map and study rooms).
 *
 * Every drawable declares its footprint in tile space (x0..x1, y0..y1). A
 * drawable is "behind" another when it lies entirely on the far side of it
 * along x or y. We build that partial order and topologically sort it, falling
 * back to the footprint-centre sum for ties. Scenes are static, so callers sort
 * once inside a useMemo.
 */
import type { ReactNode } from 'react';

export interface DepthItem {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Tie-break nudge (e.g. a character sitting on a chair in the same tile: +0.1). */
  bias?: number;
  node: ReactNode;
}

const EPS = 1e-3;

function behind(a: DepthItem, b: DepthItem) {
  return (a.x1 <= b.x0 + EPS && a.y0 < b.y1 - EPS) || (a.y1 <= b.y0 + EPS && a.x0 < b.x1 - EPS);
}

const centre = (d: DepthItem) => (d.x0 + d.x1) / 2 + (d.y0 + d.y1) / 2 + (d.bias ?? 0);

export function depthSort(items: DepthItem[]): DepthItem[] {
  const n = items.length;
  const indeg = new Array<number>(n).fill(0);
  const out: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const ij = behind(items[i], items[j]);
      const ji = behind(items[j], items[i]);
      // overlapping footprints or mutual "behind": decide by centre sum only
      if (ij && !ji) {
        out[i].push(j);
        indeg[j]++;
      } else if (ij && ji && centre(items[i]) < centre(items[j])) {
        out[i].push(j);
        indeg[j]++;
      }
    }
  const ready = items.map((_, i) => i).filter((i) => indeg[i] === 0);
  const result: DepthItem[] = [];
  const done = new Array<boolean>(n).fill(false);
  while (result.length < n) {
    if (!ready.length) {
      // cycle (rare with sane footprints): take the furthest remaining item
      let best = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (best < 0 || centre(items[i]) < centre(items[best]))) best = i;
      ready.push(best);
      indeg[best] = 0;
    }
    ready.sort((a, b) => centre(items[a]) - centre(items[b]));
    const i = ready.shift()!;
    if (done[i]) continue;
    done[i] = true;
    result.push(items[i]);
    for (const j of out[i]) if (!done[j] && --indeg[j] === 0) ready.push(j);
  }
  return result;
}

/** Tiny deterministic PRNG so scenery placement is stable between renders. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
