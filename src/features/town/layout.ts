/**
 * Static layout of StudyLand town: civic buildings (with the app routes they
 * open), park features, trees, lights and the routes villagers stroll along.
 * Pure data — rendering lives in TownWorld.tsx / art.tsx.
 */
import { AVENUES, BEACH_Y, CREEK_X, PLOTS, PLOT_SIZE, RAIL_X, SEA_Y, STREETS, TOWN_D, TOWN_W, tileKind } from '@/game/town';
import type { CompanionKind } from '@/assets/characters';
import type { BuildingSpec, TreeKind } from './art';
import { seeded } from './depth';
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

export const STREET_LIGHTS: Array<[number, number]> = [
  [2, 8.7], [7.5, 8.7], [14, 8.7], [20, 8.7], [29.5, 8.7], [34.5, 8.7],
  [3.5, 18.7], [8.5, 18.7], [16.5, 18.7], [21.5, 18.7], [30, 18.7], [35, 18.7],
  [10.7, 4], [10.7, 14], [10.7, 24.5], [22.7, 3], [22.7, 13.5], [22.7, 24.5],
];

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
  // footpath through the park & the south garden walk
  { x0: 12, x1: 23, y0: 14.9, y1: 15.5 },
  { x0: 0, x1: CREEK_X, y0: 25.6, y1: 26.4 },
  { x0: CREEK_X + 2, x1: RAIL_X, y0: 25.6, y1: 26.4 },
];

function free(x: number, y: number, margin = 0.45) {
  if (x < 0.5 || y < 0.5 || x > TOWN_W - 0.5 || y > BEACH_Y - 0.6) return false;
  for (const dx of [-margin, margin])
    for (const dy of [-margin, margin]) {
      const k = tileKind(Math.floor(x + dx), Math.floor(y + dy));
      if (k !== 'grass') return false;
    }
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
  const kinds: TreeKind[] = ['round', 'round', 'blossom', 'pine', 'fruit', 'birch'];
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
        const kind = park && rnd() < 0.4 ? 'blossom' : kinds[Math.floor(rnd() * kinds.length)];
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
  /** seconds for a full round trip */
  dur: number;
  delay: number;
}

const av = (skin: number, hair: number, hairColor: number, outfit: number, outfitColor: number, accessory = 0): VillagerLook => ({ type: 'avatar', skin, hair, hairColor, outfit, outfitColor, accessory });
const an = (kind: AnimalKind, color?: string): VillagerLook => ({ type: 'animal', kind, color });

const A1 = AVENUES[0] + 0.5;
const A2 = AVENUES[1] + 0.5;
const S1 = STREETS[0] + 0.5;
const S2 = STREETS[1] + 0.5;

/** Villagers strolling back and forth along the roads (calm, 50–90 s loops). */
export const WALKERS: Walker[] = [
  { id: 'w1', look: av(1, 0, 0, 0, 0), from: [1, A1 - 0.2], to: [21, A1 - 0.2], dur: 80, delay: -10 },
  { id: 'w2', look: an('dog'), from: [36, A1 + 0.2], to: [13, A1 + 0.2], dur: 90, delay: -50 },
  { id: 'w3', look: av(3, 4, 2, 1, 2, 4), from: [S1, 1.5], to: [S1, 26.5], dur: 84, delay: -30 },
  { id: 'w4', look: an('bunny'), from: [2, A2 + 0.2], to: [21.5, A2 + 0.2], dur: 76, delay: -5 },
  { id: 'w5', look: av(4, 2, 4, 3, 3, 1), from: [S2, 26.5], to: [S2, 2], dur: 88, delay: -60 },
  { id: 'w6', look: an('bear', '#d9a77c'), from: [28, A2 - 0.2], to: [37, A2 - 0.2], dur: 56, delay: -20 },
  { id: 'w7', look: av(0, 5, 5, 2, 4, 5), from: [1, 26], to: [23.5, 26], dur: 92, delay: -40 },
  { id: 'w8', look: an('duckling'), from: [3, 28.5], to: [12.5, 28.6], dur: 70, delay: -12 },
];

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
