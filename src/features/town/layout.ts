/**
 * Static layout of StudyLand town: civic buildings (with the app routes they
 * open), park features, trees, lights and the routes villagers stroll along.
 * Pure data — rendering lives in TownWorld.tsx / art.tsx.
 */
import { BEACH_Y, PLOTS, PLOT_SIZE, SEA_Y, TOWN_D, TOWN_W, tileKind } from '@/game/town';
import type { CompanionKind } from '@/assets/characters';
import type { BuildingSpec, TreeKind } from './art';
import { seeded } from './depth';
import { ROAD_BY_ID, lampSpots, offsetLine, roadClearance, sample, slice, type P } from './roads';
import type { VillagerPose } from './villagers';

export const BUILDINGS: BuildingSpec[] = [
  { id: 'library', name: 'Public Library', kind: 'library', x: 0.8, y: 3.3, w: 4, d: 3.2, h: 64, wall: '#f6e3c6', roof: '#8eaad0', route: '/app/focus', desc: 'Quiet study spaces under golden lamps' },
  { id: 'university', name: 'University', kind: 'university', x: 5.7, y: 1.4, w: 4.6, d: 4.4, h: 74, wall: '#fff6ee', roof: '#9fb6e0', route: '/app/planner', desc: 'Planner & calendar' },
  { id: 'cafe', name: 'Study Café', kind: 'cafe', x: 13, y: 4.2, w: 3, d: 2.8, h: 52, wall: '#f8cbd8', roof: '#ef9db7', route: '/app/focus', desc: 'Focus with ambient café sounds' },
  { id: 'community', name: 'Community Hall', kind: 'community', x: 17.4, y: 2.4, w: 4.6, d: 3.8, h: 62, wall: '#e2d5f6', roof: '#b9a2e3', route: '/app/community', desc: 'Friendly, moderated discussions' },
  { id: 'shop', name: 'Furniture Shop', kind: 'shop', x: 28, y: 3.6, w: 4, d: 3, h: 56, wall: '#ffd5bf', roof: '#e5896f', route: '/app/shop', desc: 'Decorations & materials' },
  { id: 'office', name: 'Construction Office', kind: 'office', x: 33.4, y: 4.4, w: 2.8, d: 2.2, h: 46, wall: '#fff1dc', roof: '#f3c86b', route: '/app/upgrades', desc: 'Land & permits' },
  { id: 'garden', name: 'Botanical Garden', kind: 'greenhouse', x: 28, y: 10.8, w: 4, d: 3.2, h: 48, wall: '#d4eef7', roof: '#bfe6d6', route: '/app/achievements', desc: 'Achievements gallery' },
  { id: 'showcase', name: 'Town Hall Showcase', kind: 'showcase', x: 28, y: 15, w: 4, d: 2.8, h: 68, wall: '#fffaf3', roof: '#e98aa9', route: '/app/showcase', desc: 'Community house showcase' },
  { id: 'station', name: 'Train Station', kind: 'station', x: 33.2, y: 11.2, w: 2.8, d: 4.6, h: 48, wall: '#e8c39c', roof: '#8a6a5a', route: '/app/stats', desc: 'Your journey so far' },
  { id: 'beachcafe', name: 'Beach Café', kind: 'beachcafe', x: 14, y: 28.3, w: 3, d: 1.8, h: 46, wall: '#cfe6f3', roof: '#f5b9cc', route: '/app/focus', desc: 'Study by the waves' },
];

/** Footprint used for depth sorting (includes porches, tables and platforms). */
export function buildingBounds(b: BuildingSpec) {
  const front = b.kind === 'cafe' ? 1.15 : b.kind === 'library' || b.kind === 'showcase' || b.kind === 'community' || b.kind === 'university' ? 0.45 : b.kind === 'office' ? 0.75 : 0.3;
  const right = b.kind === 'station' ? 1.5 : b.kind === 'beachcafe' ? 0.9 : b.kind === 'office' ? 0.3 : 0;
  return { x0: b.x - 0.15, x1: b.x + b.w + right, y0: b.y - 0.15, y1: b.y + b.d + front };
}

/** Park & recreation features. */
export const PARK = {
  pond: { x: 13, y: 11.3, w: 5, d: 3.4 },
  plaza: { x: 20.3, y: 12.4, r: 1.6 },
  gazebo: { x: 19.3, y: 15.6 },
  playground: { x: 12.6, y: 15.8 },
  court: { x: 1, y: 10.7, w: 4.2, d: 2.5 },
  benches: [
    { x: 18.6, y: 11.6, alongY: true },
    { x: 21.3, y: 14.6 },
    { x: 15.2, y: 15.2 },
    { x: 6.3, y: 11.2 },
  ] as Array<{ x: number; y: number; alongY?: boolean }>,
};

/** Street lamps along the kerbs of the winding roads (derived from ./roads). Filled in below. */
export const STREET_LIGHTS: Array<[number, number]> = [];

/** Landmarks and small set-dressing (rendered sprites) that fill the gaps between blocks. */
export const LANDMARKS = {
  windmill: { x: 8.6, y: 10.6 },
  watermill: { x: 24.05, y: 13.2 },
  stalls: [
    { x: 18.6, y: 10.6, kind: 'prop/stall-rose' as const },
    { x: 22.0, y: 14.2, kind: 'prop/stall-mint' as const },
  ],
  carts: [{ x: 21.6, y: 10.7 }],
  rocks: [
    [24.55, 4.6], [24.5, 22.4], [27.45, 7.6], [27.4, 25.2], [0.7, 25.0], [38.6, 6.2],
  ] as Array<[number, number]>,
  stumps: [
    [1.1, 1.2], [36.6, 1.0], [0.8, 18.2],
  ] as Array<[number, number]>,
  lilies: [
    [14.2, 12.3], [16.9, 13.7], [15.6, 11.9], [17.4, 12.5],
  ] as Array<[number, number]>,
  canoe: { x: 17.2, y: 28.9 },
};

const lampBlocked = (x: number, y: number) =>
  BUILDINGS.some((b) => {
    const r = buildingBounds(b);
    return x > r.x0 - 0.4 && x < r.x1 + 0.4 && y > r.y0 - 0.4 && y < r.y1 + 0.4;
  }) ||
  PLOTS.some((p) => x > p.x - 0.3 && x < p.x + PLOT_SIZE + 0.3 && y > p.y - 0.3 && y < p.y + PLOT_SIZE + 0.3) ||
  (x > PARK.pond.x - 0.4 && x < PARK.pond.x + PARK.pond.w + 0.4 && y > PARK.pond.y - 0.4 && y < PARK.pond.y + PARK.pond.d + 0.4) ||
  (x > LANDMARKS.windmill.x - 0.5 && x < LANDMARKS.windmill.x + 1.5 && y > LANDMARKS.windmill.y - 0.5 && y < LANDMARKS.windmill.y + 1.5) ||
  (x > LANDMARKS.watermill.x - 0.5 && x < LANDMARKS.watermill.x + 1.6 && y > LANDMARKS.watermill.y - 0.5 && y < LANDMARKS.watermill.y + 1.5) ||
  PARK.benches.some((b) => x > b.x - 0.4 && x < b.x + 1.3 && y > b.y - 0.4 && y < b.y + 1.3) ||
  Math.hypot(x - PARK.plaza.x, y - PARK.plaza.y) < PARK.plaza.r + 0.4;
STREET_LIGHTS.push(...lampSpots(lampBlocked));

interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
const RESERVED: Rect[] = [
  ...BUILDINGS.map((b) => {
    const r = buildingBounds(b);
    return { x0: r.x0 - 0.35, x1: r.x1 + 0.35, y0: r.y0 - 0.35, y1: r.y1 + 0.35 };
  }),
  ...PLOTS.map((p) => ({ x0: p.x - 0.2, x1: p.x + PLOT_SIZE + 0.2, y0: p.y - 0.2, y1: p.y + PLOT_SIZE + 0.4 })),
  { x0: PARK.pond.x - 0.3, x1: PARK.pond.x + PARK.pond.w + 0.3, y0: PARK.pond.y - 0.3, y1: PARK.pond.y + PARK.pond.d + 0.3 },
  { x0: PARK.plaza.x - 2, x1: PARK.plaza.x + 2, y0: PARK.plaza.y - 2, y1: PARK.plaza.y + 2 },
  { x0: PARK.gazebo.x - 0.4, x1: PARK.gazebo.x + 2, y0: PARK.gazebo.y - 0.4, y1: PARK.gazebo.y + 2 },
  { x0: PARK.playground.x - 0.3, x1: PARK.playground.x + 3.3, y0: PARK.playground.y - 0.3, y1: PARK.playground.y + 2.3 },
  { x0: PARK.court.x - 0.3, x1: PARK.court.x + PARK.court.w + 0.5, y0: PARK.court.y - 0.3, y1: PARK.court.y + PARK.court.d + 0.3 },
  ...PARK.benches.map((b) => ({ x0: b.x - 0.3, x1: b.x + 1.2, y0: b.y - 0.3, y1: b.y + 1.2 })),
  ...STREET_LIGHTS.map(([x, y]) => ({ x0: x - 0.4, x1: x + 0.4, y0: y - 0.4, y1: y + 0.4 })),
  { x0: LANDMARKS.windmill.x - 0.4, x1: LANDMARKS.windmill.x + 1.6, y0: LANDMARKS.windmill.y - 0.4, y1: LANDMARKS.windmill.y + 1.8 },
  { x0: LANDMARKS.watermill.x - 0.3, x1: LANDMARKS.watermill.x + 1.4, y0: LANDMARKS.watermill.y - 0.4, y1: LANDMARKS.watermill.y + 1.4 },
  ...LANDMARKS.stalls.map((t) => ({ x0: t.x - 0.7, x1: t.x + 0.7, y0: t.y - 0.6, y1: t.y + 0.6 })),
  ...LANDMARKS.carts.map((t) => ({ x0: t.x - 0.6, x1: t.x + 0.6, y0: t.y - 0.5, y1: t.y + 0.5 })),
  ...[...LANDMARKS.rocks, ...LANDMARKS.stumps].map(([x, y]) => ({ x0: x - 0.5, x1: x + 0.5, y0: y - 0.5, y1: y + 0.5 })),
  // footpath through the park & the south garden walk
  { x0: 12, x1: 23, y0: 14.9, y1: 15.5 },
];

function free(x: number, y: number, margin = 0.45) {
  if (x < 0.5 || y < 0.5 || x > TOWN_W - 0.5 || y > BEACH_Y - 0.6) return false;
  for (const dx of [-margin, margin])
    for (const dy of [-margin, margin]) {
      const k = tileKind(Math.floor(x + dx), Math.floor(y + dy));
      // straight road tiles are mostly grass now; roads are checked by roadClearance below
      if (k !== 'grass' && k !== 'road') return false;
    }
  if (roadClearance(x, y) < margin * 0.8) return false;
  return !RESERVED.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1);
}

export interface TreeSpot {
  x: number;
  y: number;
  kind: TreeKind;
  s: number;
}

/** Lush but deterministic scatter of trees, bushes and flower patches. */
export const SCENERY = (() => {
  const rnd = seeded(20260527);
  const trees: TreeSpot[] = [];
  const bushes: Array<{ x: number; y: number; flowers?: string }> = [];
  const flowers: Array<{ x: number; y: number; colors: string[] }> = [];
  const taken: Array<[number, number]> = [];
  const near = (x: number, y: number, d: number) => taken.some(([a, b]) => Math.abs(a - x) < d && Math.abs(b - y) < d);
  const kinds: TreeKind[] = ['round', 'oak', 'blossom', 'pine', 'fruit', 'birch', 'round', 'oak'];
  const forest: TreeKind[] = ['pine', 'tallpine', 'pine', 'oak', 'tallpine', 'birch'];
  for (let gx = 0.8; gx < TOWN_W; gx += 1.15)
    for (let gy = 0.8; gy < BEACH_Y; gy += 1.15) {
      const x = gx + (rnd() - 0.5) * 0.5;
      const y = gy + (rnd() - 0.5) * 0.5;
      const roll = rnd();
      if (!free(x, y) || near(x, y, 0.95)) continue;
      // the park and edges are leafier; blocks near the avenues stay open
      const edge = x < 1.5 || y < 1.5 || x > TOWN_W - 2.5 || (y > 24.6 && y < 27.6);
      const park = x > 12 && x < 23 && y > 10 && y < 19;
      const p = edge ? 0.62 : park ? 0.42 : 0.26;
      if (roll < p) {
        const pick = rnd();
        const kind = park && pick < 0.4 ? 'blossom' : edge ? forest[Math.floor(pick * forest.length)] : kinds[Math.floor(pick * kinds.length)];
        trees.push({ x, y, kind, s: 0.85 + rnd() * 0.3 });
        taken.push([x, y]);
      } else if (roll < p + 0.12) {
        bushes.push({ x, y, flowers: rnd() < 0.5 ? ['#f7a7bf', '#ffd86b', '#c6b3f2', '#fff'][Math.floor(rnd() * 4)] : undefined });
        taken.push([x, y]);
      } else if (roll < p + 0.2 && free(x + 0.6, y + 0.4, 0.3)) {
        flowers.push({ x: x - 0.4, y: y - 0.2, colors: rnd() < 0.5 ? ['#f7a7bf', '#fff', '#ffd86b'] : ['#c6b3f2', '#9fd3f0', '#fff'] });
      }
    }
  return { trees, bushes, flowers };
})();

export type VillagerLook =
  | { type: 'avatar'; skin: number; hair: number; hairColor: number; outfit: number; outfitColor: number; accessory: number }
  | { type: 'animal'; kind: AnimalKind; color?: string };

export type AnimalKind = Exclude<CompanionKind, 'star' | 'cloud'>;

export interface Walker {
  id: string;
  look: VillagerLook;
  from: [number, number];
  to: [number, number];
  /** grid-space polyline the walker follows (there and back) */
  route: Array<[number, number]>;
  /** seconds for a full round trip */
  dur: number;
  delay: number;
}

const av = (skin: number, hair: number, hairColor: number, outfit: number, outfitColor: number, accessory = 0): VillagerLook => ({ type: 'avatar', skin, hair, hairColor, outfit, outfitColor, accessory });
const an = (kind: AnimalKind, color?: string): VillagerLook => ({ type: 'animal', kind, color });

/** A stretch of a named road, shifted to one side of the cobbles so two-way traffic doesn't overlap. */
function along(road: string, t0: number, t1: number, side: number): P[] {
  return slice(offsetLine(sample(ROAD_BY_ID[road].pts, 0.2), side), t0, t1);
}

/** Villagers strolling back and forth along the winding roads (calm, 50–90 s loops). */
export const WALKERS: Walker[] = [
  walker('w1', av(1, 0, 0, 0, 0), along('maple-way', 0.04, 0.55, -0.2), 80, -10),
  walker('w2', an('dog'), along('maple-way', 0.95, 0.35, 0.2), 90, -50),
  walker('w3', av(3, 4, 2, 1, 2, 4), along('peony-path', 0.05, 0.95, 0.18), 84, -30),
  walker('w4', an('bunny'), along('clover-road', 0.05, 0.56, 0.2), 76, -5),
  walker('w5', av(4, 2, 4, 3, 3, 1), along('harbor-lane', 0.95, 0.08, -0.18), 88, -60),
  walker('w6', an('bear', '#d9a77c'), along('clover-road', 0.72, 0.97, -0.2), 56, -20),
  walker('w7', av(0, 5, 5, 2, 4, 5), along('garden-walk', 0.03, 0.96, 0), 92, -40),
  walker('w8', an('duckling'), [[3, 28.5], [7.5, 28.75], [12.5, 28.6]], 70, -12),
];

function walker(id: string, look: VillagerLook, route: P[], dur: number, delay: number): Walker {
  return { id, look, from: route[0], to: route[route.length - 1], route, dur, delay };
}

export interface Idler {
  id: string;
  look: VillagerLook;
  x: number;
  y: number;
  pose: VillagerPose;
  /** height above ground (e.g. sitting on a bench) */
  z?: number;
}

/** Villagers resting around town. */
export const IDLERS: Idler[] = [
  { id: 'i1', look: an('cat', '#ffd8c2'), x: 18.78, y: 12.05, pose: 'read', z: 12 },
  { id: 'i2', look: an('bunny'), x: 15.8, y: 15.9, pose: 'happy' },
  { id: 'i3', look: av(2, 1, 3, 1, 1, 0), x: 21.75, y: 14.8, pose: 'study', z: 7 },
  { id: 'i4', look: an('bear', '#d9a77c'), x: 12.9, y: 8.3, pose: 'happy' },
  { id: 'i5', look: av(5, 3, 1, 0, 5, 3), x: 3.3, y: 12, pose: 'wave' },
  { id: 'i6', look: an('cat', '#c9c3bd'), x: 31.6, y: 18.4, pose: 'nap' },
  { id: 'i7', look: an('penguin'), x: 9.5, y: 29.4, pose: 'happy' },
  { id: 'i8', look: av(1, 4, 6, 3, 2, 2), x: 2.6, y: 7.4, pose: 'read' },
  { id: 'i9', look: an('fox'), x: 24.4, y: 20.6, pose: 'happy' },
];

export const BEACH = {
  umbrellas: [
    { x: 4.5, y: 29.3, c: '#f7a7bf' },
    { x: 9, y: 29.6, c: '#ffd86b' },
    { x: 20.5, y: 29.4, c: '#a8dcb6' },
    { x: 33.5, y: 29.5, c: '#9fd3f0' },
  ],
  castle: { x: 6.6, y: 29.8 },
  pier: { x: 30.2, y: BEACH_Y + 0.8, len: 4.5 },
  boat: { x: 21.5, y: SEA_Y + 1.6 },
  lighthouse: { x: 37.6, y: 29.6 },
};

export { TOWN_D, TOWN_W };
