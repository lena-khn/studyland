/**
 * The player's lot as a place in StudyLand town (My Land, Build mode).
 *
 * Instead of a floating island, the land is a lawn on Maple-Lane-style ground:
 * the town's own grass, cobbled street, paving, hedges, picket fence, trees,
 * bushes, flower beds and lanterns (the same components and pre-rendered
 * sprites TownWorld draws), so walking in from Town feels like stepping closer,
 * not into another world.
 *
 * Layout around the owned land (tile units, b = landBounds):
 *   - one block (2 tiles) of open verge on every side — where land expansion goes
 *   - back & sides: neighbours' hedges and gardens, a tree line behind
 *   - front (y > b.y1): sidewalk, a cobbled street, the far sidewalk and gardens
 *
 * Depth: everything here sits outside the lot's footprint, so it needs no
 * per-object sorting with the house — `LotScenery part="back"` draws before the
 * house, `part="front"` (across the street) after it.
 */
import { memo, useMemo } from 'react';
import { Box, Top } from '@/assets/draw';
import { BLOCK, blockKey, landBounds, ownedBlocks, parseBlockKey, type Bounds } from '@/engine/land';
import { iso } from '@/engine/iso';
import type { HouseLayout } from '@/engine/types';
import { Bush, FlowerPatch, Mailbox, ParkBench, StreetLight, Tree, type TreeKind } from '@/features/town/art';
import { hash01 } from '@/engine/LandView';
import { GROUND } from '@/world/palette';

type Land = Pick<HouseLayout, 'land' | 'plots'>;

/** Town palette (TownWorld GroundLayer) — kept identical on purpose. */
export const LOT = {
  grass: GROUND.grass,
  blade: GROUND.blade,
  dot: GROUND.dot,
  lawn: GROUND.lawn,
  lawnAlt: GROUND.lawnAlt,
  edge: GROUND.edge,
  hedge: GROUND.hedge,
  hedgeTop: GROUND.hedgeTop,
  cobble: '#eadbc3',
  apron: '#e2d1b5',
  paving: '#f1e4cf',
  picket: '#fffaf3',
} as const;

/** How far the town ground extends past the lot (tiles). */
const REACH = 26;

/** Street geometry in front of the lot. */
export function streetOf(b: Bounds) {
  const walk0 = b.y1 + BLOCK + 0.15; // near sidewalk
  const road0 = walk0 + 0.6;
  const road1 = road0 + 1.7;
  const far1 = road1 + 0.6;
  return { walk0, road0, road1, far1 };
}

export const LotDefs = memo(function LotDefs() {
  return (
    <defs>
      <pattern id="lot-grass" width={48} height={48} patternUnits="userSpaceOnUse">
        <rect width={48} height={48} fill={LOT.grass} />
        <path d="M8 18 l1.6 -4 l1.6 4 M30 40 l1.6 -4 l1.6 4 M38 12 l1.2 -3 l1.2 3" stroke={LOT.blade} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <circle cx={22} cy={8} r={1.2} fill={LOT.dot} />
        <circle cx={6} cy={36} r={1} fill={LOT.dot} />
      </pattern>
      {/* the lot itself: a tended lawn, mown in one-tile stripes */}
      <pattern id="lot-lawn" width={64} height={64} patternUnits="userSpaceOnUse">
        <rect width={64} height={64} fill={LOT.lawn} />
        <rect width={32} height={64} fill={LOT.lawnAlt} />
        <path d="M10 14 l1.2 -3 l1.2 3 M44 50 l1.2 -3 l1.2 3 M52 20 l1 -2.6 l1 2.6" stroke={LOT.blade} strokeOpacity={0.7} strokeWidth={1} fill="none" strokeLinecap="round" />
      </pattern>
      <pattern id="lot-cobble" width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill={LOT.cobble} />
        <rect x={0.8} y={0.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
        <rect x={8.6} y={0.8} width={6.6} height={6.4} rx={2.2} fill="#f3e7d3" />
        <rect x={-3.2} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f3e7d3" />
        <rect x={4.6} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
        <rect x={12.6} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
        <path d="M1.8 2 h3 M9.6 2 h3 M5.6 10 h3" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
      </pattern>
      <pattern id="lot-paving" width={32} height={16} patternUnits="userSpaceOnUse">
        <rect width={32} height={16} fill={LOT.paving} />
        <path d="M0 0.5 H32 M16 0 V16" stroke="#e0cfb4" strokeWidth={1} />
      </pattern>
      <pattern id="lot-build-grid" width={32} height={32} patternUnits="userSpaceOnUse">
        <rect width={32} height={32} fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1} />
        <circle cx={0} cy={0} r={1.5} fill="#ffffff" opacity={0.85} />
      </pattern>
      <radialGradient id="lot-cloud-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#24382c" stopOpacity={0.16} />
        <stop offset="70%" stopColor="#24382c" stopOpacity={0.07} />
        <stop offset="100%" stopColor="#24382c" stopOpacity={0} />
      </radialGradient>
    </defs>
  );
});

/** Boundary segments of the owned blocks, per side. */
function boundary(land: Land) {
  const blocks = ownedBlocks(land).map(parseBlockKey);
  const set = new Set(ownedBlocks(land));
  const back: Array<[number, number, number]> = []; // y-const edges (x0..x1 at y) on the north side
  const left: Array<[number, number, number]> = []; // x-const edges on the west side
  const front: Array<[number, number, number]> = []; // y-const edges on the south side (faces the street)
  const right: Array<[number, number, number]> = []; // x-const edges on the east side
  for (const { bx, by } of blocks) {
    const x = bx * BLOCK;
    const y = by * BLOCK;
    if (!set.has(blockKey(bx, by - 1))) back.push([x, x + BLOCK, y]);
    if (!set.has(blockKey(bx - 1, by))) left.push([y, y + BLOCK, x]);
    if (!set.has(blockKey(bx, by + 1))) front.push([x, x + BLOCK, y + BLOCK]);
    if (!set.has(blockKey(bx + 1, by))) right.push([y, y + BLOCK, x + BLOCK]);
  }
  return { back, left, front, right };
}

/**
 * Ground: town grass to the horizon, the street, the lawn, the garden path.
 * Drawn first. `flat` (Town thumbnails) draws only the lawn.
 */
export const LotGround = memo(function LotGround({ house, fresh = [], flat }: { house: Land; fresh?: string[]; flat?: boolean }) {
  const b = landBounds(house);
  const blocks = ownedBlocks(house).map(parseBlockKey);
  const S = BLOCK * 32;
  const freshSet = new Set(fresh);
  const st = streetOf(b);
  const gateX = gateOf(house, b);
  const patches = useMemo(() => {
    const out: Array<{ x: number; y: number; rx: number; ry: number; c: string; o: number }> = [];
    for (let i = 0; i < 30; i++) {
      const x = b.x0 - REACH + hash01(i, 1, 4) * (b.x1 - b.x0 + REACH * 2);
      const y = b.y0 - REACH + hash01(i, 2, 4) * (st.walk0 - b.y0 + REACH);
      out.push({ x, y, rx: 0.8 + hash01(i, 3, 4) * 1.8, ry: 0.6 + hash01(i, 4, 4) * 1.2, c: i % 3 ? '#b4e597' : '#8fd173', o: 0.22 + hash01(i, 5, 4) * 0.18 });
    }
    return out;
  }, [b.x0, b.x1, b.y0, st.walk0]);

  if (flat)
    return (
      <Top x={0} y={0} z={0}>
        {blocks.map(({ bx, by }) => (
          <rect key={`${bx},${by}`} x={bx * S - 0.4} y={by * S - 0.4} width={S + 0.8} height={S + 0.8} fill="url(#lot-lawn)" />
        ))}
      </Top>
    );

  const X0 = b.x0 - REACH;
  const X1 = b.x1 + REACH;
  const W = (X1 - X0) * 32;
  return (
    <g pointerEvents="none">
      <Top x={0} y={0} z={0}>
        {/* the town's grass, everywhere */}
        <rect x={X0 * 32} y={(b.y0 - REACH) * 32} width={W} height={(b.y1 + REACH - b.y0 + REACH) * 32} fill="url(#lot-grass)" />
        {patches.map((p, i) => (
          <ellipse key={i} cx={p.x * 32} cy={p.y * 32} rx={p.rx * 32} ry={p.ry * 32} fill={p.c} opacity={p.o} />
        ))}
        {/* a gravel lane along the east neighbour, back to the woods */}
        <rect x={(b.x1 + BLOCK + 1.05) * 32} y={(b.y0 - REACH) * 32} width={0.9 * 32} height={(st.walk0 - b.y0 + REACH) * 32} rx={12} fill={LOT.apron} />
        <rect x={(b.x1 + BLOCK + 1.15) * 32} y={(b.y0 - REACH) * 32} width={0.7 * 32} height={(st.walk0 - b.y0 + REACH) * 32} rx={10} fill="url(#lot-paving)" opacity={0.9} />
        {/* the street: kerbs, sidewalks, cobbles */}
        <rect x={X0 * 32} y={st.walk0 * 32} width={W} height={(st.far1 - st.walk0) * 32} fill={LOT.apron} />
        <rect x={X0 * 32} y={(st.walk0 + 0.06) * 32} width={W} height={0.48 * 32} fill="url(#lot-paving)" />
        <rect x={X0 * 32} y={st.road0 * 32} width={W} height={(st.road1 - st.road0) * 32} fill="url(#lot-cobble)" />
        <rect x={X0 * 32} y={(st.road1 + 0.06) * 32} width={W} height={0.48 * 32} fill="url(#lot-paving)" />
        <path d={`M${X0 * 32} ${st.road0 * 32 + 1} H${X1 * 32} M${X0 * 32} ${st.road1 * 32 - 1} H${X1 * 32}`} stroke="#d6c4a6" strokeWidth={2} />
        {/* the garden path from the gate to the sidewalk: stepping stones */}
        {Array.from({ length: Math.max(1, Math.round((st.walk0 - b.y1) / 0.55)) }, (_, i) => {
          const y = b.y1 + 0.3 + i * 0.55;
          if (y > st.walk0 - 0.15) return null;
          const dx = i % 2 ? 0.12 : -0.08;
          return (
            <g key={`s${i}`}>
              <ellipse cx={(gateX + dx) * 32} cy={y * 32 + 1.5} rx={7} ry={5.4} fill="#d8c6a8" />
              <ellipse cx={(gateX + dx) * 32} cy={y * 32} rx={7} ry={5.4} fill="#efe2cf" />
            </g>
          );
        })}
        {/* the lawn */}
        {blocks.map(({ bx, by }) => {
          const k = blockKey(bx, by);
          return <rect key={k} className={freshSet.has(k) ? 'anim-grow' : undefined} x={bx * S - 0.4} y={by * S - 0.4} width={S + 0.8} height={S + 0.8} fill="url(#lot-lawn)" />;
        })}
      </Top>
      <LawnEdge house={house} />
      {fresh.map((k) => {
        const { bx, by } = parseBlockKey(k);
        const [sx, sy] = iso(bx * BLOCK + 1, by * BLOCK + 1, 0);
        return (
          <g key={`f${k}`} transform={`translate(${sx} ${sy})`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d="M0 -5 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z" fill={i % 2 ? '#fff6a8' : '#ffffff'} className="anim-sparkle" style={{ animationDelay: `${0.15 + i * 0.12}s` }} transform={`translate(${Math.cos(i * 1.3) * 20} ${Math.sin(i * 1.3) * 10 - 6})`} />
            ))}
          </g>
        );
      })}
    </g>
  );
});

/** A thin stone kerb around the lawn, so the property line reads without a raised island. */
function LawnEdge({ house }: { house: Land }) {
  const e = boundary(house);
  const d: string[] = [];
  e.back.forEach(([a, c, y]) => d.push(`M${a * 32} ${y * 32}H${c * 32}`));
  e.front.forEach(([a, c, y]) => d.push(`M${a * 32} ${y * 32}H${c * 32}`));
  e.left.forEach(([a, c, x]) => d.push(`M${x * 32} ${a * 32}V${c * 32}`));
  e.right.forEach(([a, c, x]) => d.push(`M${x * 32} ${a * 32}V${c * 32}`));
  return (
    <Top x={0} y={0} z={0.4}>
      <path d={d.join('')} stroke="#efe2cf" strokeWidth={3.2} strokeLinecap="round" fill="none" />
      <path d={d.join('')} stroke="#d6c4a6" strokeWidth={1} strokeLinecap="round" fill="none" transform="translate(1 1)" opacity={0.7} />
    </Top>
  );
}

/** Where the garden gate sits: the middle of the longest street-facing edge run. */
function gateOf(house: Land, b: Bounds) {
  const front = boundary(house).front.filter(([, , y]) => y === b.y1);
  if (!front.length) return (b.x0 + b.x1) / 2;
  const xs = front.map(([a]) => a).sort((p, q) => p - q);
  return xs[Math.floor(xs.length / 2)] + BLOCK / 2;
}

/* ───────── boundaries ───────── */

function HedgeRun({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  const alongX = y0 === y1;
  const len = alongX ? x1 - x0 : y1 - y0;
  const n = Math.max(1, Math.round(len * 2.4));
  return (
    <g>
      {alongX ? <Box x={x0 + 0.05} y={y0 - 0.1} z={0} w={len - 0.1} d={0.22} h={9} c={LOT.hedge} /> : <Box x={x0 - 0.1} y={y0 + 0.05} z={0} w={0.22} d={len - 0.1} h={9} c={LOT.hedge} />}
      {Array.from({ length: n }).map((_, i) => {
        const t = (i + 0.5) / n;
        const [sx, sy] = alongX ? iso(x0 + len * t, y0 + 0.01, 10) : iso(x0 + 0.01, y0 + len * t, 10);
        return <path key={i} d={`M${(sx - 6.5).toFixed(1)} ${(sy + 1).toFixed(1)}a6.5 4.4 0 0 1 13 0`} fill={LOT.hedgeTop} />;
      })}
    </g>
  );
}

/** White picket fence along a street-facing edge, with an open gate at `gate` (x). */
function Picket({ x0, x1, y, gate }: { x0: number; x1: number; y: number; gate?: number }) {
  const posts: number[] = [];
  for (let x = x0 + 0.15; x <= x1 - 0.1; x += 0.36) if (gate == null || Math.abs(x - gate) > 0.5) posts.push(x);
  const rail = (z: number) => {
    const segs: string[] = [];
    let run: number[] = [];
    const flush = () => {
      if (run.length > 1) {
        const [a1, a2] = iso(run[0], y, z);
        const [b1, b2] = iso(run[run.length - 1], y, z);
        segs.push(`M${a1.toFixed(1)} ${a2.toFixed(1)}L${b1.toFixed(1)} ${b2.toFixed(1)}`);
      }
      run = [];
    };
    posts.forEach((x, i) => {
      if (i && x - posts[i - 1] > 0.5) flush();
      run.push(x);
    });
    flush();
    return segs.join('');
  };
  return (
    <g>
      <path d={rail(5)} stroke="#e8dccb" strokeWidth={1.6} />
      <path d={rail(10)} stroke="#e8dccb" strokeWidth={1.6} />
      {posts.map((x) => {
        const [sx, sy] = iso(x, y, 0);
        return <path key={x.toFixed(2)} d={`M${(sx - 1.3).toFixed(1)} ${sy.toFixed(1)}v-12l1.3 -2l1.3 2v12z`} fill={LOT.picket} stroke="#d8c9b4" strokeWidth={0.6} />;
      })}
    </g>
  );
}

/* ───────── scenery ───────── */

interface Item {
  k: number; // depth key
  node: JSX.Element;
}

const BACK_TREES: TreeKind[] = ['oak', 'round', 'pine', 'birch', 'tallpine', 'fruit', 'blossom', 'round'];

function sceneryFor(house: Land) {
  const b = landBounds(house);
  const st = streetOf(b);
  const e = boundary(house);
  const back: Item[] = [];
  const front: Item[] = [];
  const add = (list: Item[], x: number, y: number, node: JSX.Element) => list.push({ k: x + y, node });

  // property line: hedges behind and beside, a picket fence on the street side
  e.back.forEach(([a, c, y], i) => add(back, (a + c) / 2, y - 0.2, <HedgeRun key={`hb${i}`} x0={a} y0={y} x1={c} y1={y} />));
  e.left.forEach(([a, c, x], i) => add(back, x - 0.2, (a + c) / 2, <HedgeRun key={`hl${i}`} x0={x} y0={a} x1={x} y1={c} />));
  const gate = gateOf(house, b);
  e.front.forEach(([a, c, y], i) => add(front, (a + c) / 2, y + 0.05, <Picket key={`pf${i}`} x0={a} x1={c} y={y} gate={y === b.y1 ? gate : undefined} />));
  e.right.forEach(([a, c, x], i) => add(front, x, (a + c) / 2, <HedgeRun key={`hr${i}`} x0={x} y0={a} x1={x} y1={c} />));
  add(front, gate + 0.9, b.y1 + 0.35, <Mailbox key="mail" x={gate + 0.9} y={b.y1 + 0.35} c="#a8dcb6" />);

  // the tree line behind, two rows deep, with a little jitter
  for (let row = 0; row < 2; row++) {
    const y = b.y0 - BLOCK - 1.1 - row * 2.2;
    for (let x = b.x0 - 8 + (row % 2) * 1.6; x < b.x1 + 8; x += 2.8 + hash01(Math.round(x * 3), row, 7) * 1.4) {
      const jy = y - hash01(Math.round(x * 5), row, 8) * 0.6;
      const kind = BACK_TREES[Math.floor(hash01(Math.round(x * 7), row, 9) * BACK_TREES.length)];
      const s = 0.95 + hash01(Math.round(x * 11), row, 10) * 0.3;
      add(back, x, jy, <Tree key={`tb${row},${x.toFixed(1)}`} x={x} y={jy} kind={kind} s={s} />);
    }
  }
  // west neighbour: their hedge, a fruit tree and flower bed
  const wx = b.x0 - BLOCK - 0.3;
  add(back, wx, (b.y0 + b.y1) / 2, <HedgeRun key="nw" x0={wx} y0={b.y0 - 1} x1={wx} y1={st.walk0 - 0.2} />);
  for (let y = b.y0; y < b.y1 + 1; y += 2.6) {
    const kind: TreeKind = hash01(3, Math.round(y), 2) < 0.5 ? 'fruit' : 'round';
    add(back, wx - 1.6, y + 0.4, <Tree key={`tw${y}`} x={wx - 1.6} y={y + 0.4} kind={kind} />);
  }
  add(back, wx - 3.2, b.y1 - 1.2, <FlowerPatch key="fw" x={wx - 3.2} y={b.y1 - 1.2} colors={['#f7a7bf', '#fff', '#ffd86b']} />);
  // east neighbour across the gravel lane
  const ex = b.x1 + BLOCK + 2.3;
  add(back, ex, (b.y0 + b.y1) / 2, <HedgeRun key="ne" x0={ex} y0={b.y0 - 1} x1={ex} y1={st.walk0 - 0.2} />);
  for (let y = b.y0 + 0.6; y < b.y1; y += 2.8) add(back, ex + 1.4, y, <Tree key={`te${y}`} x={ex + 1.4} y={y} kind={hash01(7, Math.round(y), 3) < 0.5 ? 'birch' : 'oak'} />);
  add(back, ex + 0.6, b.y1 - 0.6, <Bush key="be" x={ex + 0.6} y={b.y1 - 0.6} flowers="#f7a7bf" />);
  // the near sidewalk: lanterns, a bench
  for (let x = b.x0 - 7; x < b.x1 + 8; x += 5) add(front, x, st.walk0 + 0.3, <StreetLight key={`sl${x}`} x={x} y={st.walk0 + 0.3} />);
  add(front, b.x1 + 0.8, st.walk0 + 0.25, <ParkBench key="bench" x={b.x1 + 0.8} y={st.walk0 + 0.25} />);
  // across the street: low front gardens (nothing tall in front of the house)
  const fy = st.far1 + 0.5;
  add(front, b.x0 - 12, fy, <HedgeRun key="nf" x0={b.x0 - 12} y0={fy} x1={b.x1 + 12} y1={fy} />);
  for (let x = b.x0 - 4; x < b.x1 + 4; x += 2.4) add(front, x, fy + 0.8, hash01(Math.round(x * 3), 5, 5) < 0.5 ? <Bush key={`bf${x}`} x={x} y={fy + 0.8} flowers={hash01(Math.round(x), 6, 6) < 0.5 ? '#ffd86b' : undefined} /> : <FlowerPatch key={`ff${x}`} x={x - 0.4} y={fy + 0.6} colors={['#f7a7bf', '#c6b3f2', '#fff']} />);
  for (const x of [b.x0 - 7, b.x0 - 10.5, b.x1 + 6.5, b.x1 + 10]) add(front, x, fy + 1.6, <Tree key={`tf${x}`} x={x} y={fy + 1.6} kind={x < b.x0 ? 'blossom' : 'round'} />);

  back.sort((p, q) => p.k - q.k);
  front.sort((p, q) => p.k - q.k);
  return { back, front };
}

/** Hedges, fences, trees and street furniture. `part` picks the layer (see file header). */
export const LotScenery = memo(function LotScenery({ house, part }: { house: Land; part: 'back' | 'front' }) {
  const s = useMemo(() => sceneryFor(house), [house]);
  return <g pointerEvents="none">{s[part].map((i) => i.node)}</g>;
});

/** Soft cloud shadows drifting over the whole scene (above everything; skipped when still). */
export const CloudShadows = memo(function CloudShadows({ house }: { house: Land }) {
  const b = landBounds(house);
  const [cx, cy] = iso((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0);
  return (
    <g pointerEvents="none" className="sl-ambient" style={{ mixBlendMode: 'multiply' }} aria-hidden>
      {[
        { dx: -520, dy: -120, rx: 260, ry: 120, dur: 70, delay: 0 },
        { dx: -820, dy: 140, rx: 320, ry: 140, dur: 95, delay: -40 },
      ].map((c, i) => (
        <ellipse key={i} cx={cx + c.dx} cy={cy + c.dy} rx={c.rx} ry={c.ry} fill="url(#lot-cloud-shadow)" className="lot-cloud" style={{ animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }} />
      ))}
    </g>
  );
});

/** Build grid over owned land (town style). */
export const LotGrid = memo(function LotGrid({ house }: { house: Land }) {
  const S = BLOCK * 32;
  return (
    <Top x={0} y={0} z={0.5}>
      <g pointerEvents="none" opacity={0.8}>
        {ownedBlocks(house).map((k) => {
          const { bx, by } = parseBlockKey(k);
          return <rect key={k} x={bx * S} y={by * S} width={S} height={S} fill="url(#lot-build-grid)" />;
        })}
      </g>
    </Top>
  );
});
