/**
 * House styles: coordinated architecture for the home you already have. A style swaps materials
 * (walls, floors, roof, doors, windows, outside) and can add a matching garden; it never changes the
 * shape of a house, moves furniture or removes anything. Pure: the screen previews, prices and confirms.
 *
 * Every piece is a real catalogue item, so a style is owned piece by piece like anything else.
 */
import { getItem } from '@/engine/catalog';
import { canPlaceObject, placedCounts, withObject } from '@/engine/layout';
import { landBounds } from '@/engine/land';
import type { HouseLayout } from '@/engine/types';
import { stepFromMinutes } from '@/game/config';
import { restyle } from './tools';
import { restyleRoofs } from '@/features/exterior/apply';

export interface HouseStyle {
  id: string;
  name: string;
  blurb: string;
  /** outside Free: previewing on your own house uses one of three tries, keeping it needs Plus */
  plus: boolean;
  floor: string;
  wall: string;
  roof: string;
  door: [id: string, color: number];
  window: [id: string, color: number];
  paint: string;
  facade: string;
  roofColor?: string;
  decor: string[];
  garden: string[];
}

export const HOUSE_STYLES: readonly HouseStyle[] = [
  { id: 'cottage', name: 'Countryside cottage', blurb: 'Cream walls, a terracotta roof and flowers by the door.', plus: false, floor: 'floor-oak', wall: 'wall-cream', roof: 'roof-terracotta', door: ['door-wood', 0], window: ['window-square', 0], paint: 'paint-cream', facade: 'facade-siding', decor: ['decor-chimney'], garden: ['flower-bed', 'bush', 'tree', 'flower-bed'] },
  { id: 'farmhouse', name: 'Mint farmhouse', blurb: 'Board and batten, curtains in the windows, wood inside.', plus: false, floor: 'floor-oak', wall: 'wall-wood', roof: 'roof-red', door: ['door-wood', 1], window: ['window-curtain', 0], paint: 'paint-mint', facade: 'facade-board', decor: ['decor-chimney', 'decor-lantern'], garden: ['tree', 'garden-bench', 'flower-bed', 'bush'] },
  { id: 'japanese', name: 'Japanese countryside', blurb: 'A kawara temple roof, timber frame and a blossom tree.', plus: true, floor: 'floor-walnut', wall: 'wall-cream', roof: 'plus-roof-kawara', door: ['door-wood', 0], window: ['window-square', 0], paint: 'paint-cream', facade: 'facade-timber', roofColor: 'roofc-charcoal', decor: ['decor-lantern'], garden: ['tree-sakura', 'plus-garden-lanterns', 'plus-koi-pond', 'garden-lantern'] },
  { id: 'forest-cabin', name: 'Forest cabin', blurb: 'Cedar shingles under tall pines, a log pile for winter.', plus: true, floor: 'floor-walnut', wall: 'wall-wood', roof: 'roof-shake', door: ['door-wood', 0], window: ['window-square', 0], paint: 'plus-paint-forest', facade: 'plus-facade-shingle', roofColor: 'roofc-cedar', decor: ['decor-chimney', 'decor-lantern'], garden: ['tree-pine', 'log-pile', 'campfire', 'tree-pine', 'mossy-stump'] },
  { id: 'villa', name: 'Modern villa', blurb: 'Smooth plaster, dark slate, nothing in the way.', plus: true, floor: 'floor-herringbone', wall: 'wall-cream', roof: 'roof-slate', door: ['door-wood', 2], window: ['window-square', 0], paint: 'paint-cream', facade: 'facade-plaster', roofColor: 'roofc-charcoal', decor: [], garden: ['plus-topiary', 'tree-birch', 'plus-topiary', 'patio-set'] },
  { id: 'manor', name: 'European manor', blurb: 'Old brick, arched windows and a fish-scale roof.', plus: true, floor: 'floor-herringbone', wall: 'wall-sage-leaf', roof: 'plus-roof-victorian', door: ['door-arch', 3], window: ['window-arch', 0], paint: 'paint-peach', facade: 'facade-brick', roofColor: 'roofc-plum', decor: ['plus-decor-trim', 'decor-ivy', 'decor-weathervane'], garden: ['fountain', 'plus-topiary', 'plus-topiary', 'plus-garden-arbor', 'street-lamp'] },
  { id: 'beach', name: 'Beach cottage', blurb: 'Sky-blue boards, portholes and a deck for sandy feet.', plus: true, floor: 'floor-oak', wall: 'wall-cream', roof: 'roof-cream', door: ['door-arch', 0], window: ['window-round', 0], paint: 'paint-sky', facade: 'facade-board', roofColor: 'roofc-blue', decor: ['decor-shutters', 'decor-lantern'], garden: ['plant-palm', 'bench', 'plant-palm', 'balcony-planter'] },
  { id: 'fairy', name: 'Mushroom fairy house', blurb: 'A red scallop cap, round windows and mossy stumps.', plus: true, floor: 'floor-cream-carpet', wall: 'wall-pink-dots', roof: 'roof-pink', door: ['door-arch', 2], window: ['window-round', 0], paint: 'paint-cream', facade: 'facade-plaster', roofColor: 'roofc-red', decor: ['plus-decor-trim', 'decor-ivy'], garden: ['mossy-stump', 'mushroom-lamp', 'flower-bed', 'mossy-stump', 'birdbath'] },
  { id: 'chalet', name: 'Mountain chalet', blurb: 'Fieldstone below, dark timber, a fire outside.', plus: true, floor: 'floor-walnut', wall: 'wall-wood', roof: 'roof-slate', door: ['door-wood', 0], window: ['window-curtain', 1], paint: 'paint-cream', facade: 'facade-stone', roofColor: 'roofc-indigo', decor: ['decor-chimney', 'decor-shutters'], garden: ['tree-pine', 'campfire', 'log-pile', 'tree-pine'] },
  { id: 'greenhouse', name: 'Botanical greenhouse', blurb: 'A living roof, verdigris copper and plants everywhere.', plus: true, floor: 'floor-mint-tile', wall: 'wall-sage-leaf', roof: 'roof-moss', door: ['door-arch', 0], window: ['window-arch', 0], paint: 'paint-mint', facade: 'facade-plaster', roofColor: undefined, decor: ['decor-ivy', 'decor-lantern'], garden: ['garden-planter', 'plant-lavender', 'flower-cart', 'garden-planter', 'tree-oak'] },
  { id: 'mediterranean', name: 'Mediterranean courtyard', blurb: 'Sun-warm plaster, barrel tiles, a fountain in the shade.', plus: true, floor: 'floor-pink-tile', wall: 'wall-peach-stripe', roof: 'roof-terracotta', door: ['door-arch', 3], window: ['window-arch', 0], paint: 'paint-peach', facade: 'facade-plaster', roofColor: 'roofc-terracotta', decor: ['decor-ivy', 'decor-lantern'], garden: ['fountain', 'plant-palm', 'plant-lavender', 'patio-set', 'plant-palm'] },
];
export const styleById = (id: string) => HOUSE_STYLES.find((s) => s.id === id);

/** The house in this style. Fences, railings, terraces, wall art and furniture stay exactly as they were. */
export function applyStyle(h: HouseLayout, s: HouseStyle): HouseLayout {
  let next = h;
  for (const L of [0, 1, 2]) for (const id of [s.wall, s.floor]) next = restyle(next, L, getItem(id)!)?.next ?? next;
  next = restyleRoofs(next, s.roof);
  const walls = { ...next.walls };
  for (const [k, w] of Object.entries(walls)) {
    const to = w.open?.startsWith('door') ? s.door : w.open?.startsWith('window') ? s.window : null;
    if (!to) continue;
    const { oc: _old, ...rest } = w;
    void _old;
    walls[k] = { ...rest, open: to[0], ...(to[1] ? { oc: to[1] } : {}) };
  }
  return { ...next, walls, paint: s.paint, facade: s.facade === 'facade-siding' ? undefined : s.facade, roofColor: s.roofColor, decor: s.decor.length ? [...s.decor] : undefined };
}

/** The style's garden on free grass, spread around the lot. Pieces that don't fit are left out. */
export function plantGarden(h: HouseLayout, s: HouseStyle, newId: () => string): { next: HouseLayout; planted: number } {
  const b = landBounds(h);
  const corners: Array<[number, number]> = [[b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1], [b.x0, b.y0], [(b.x0 + b.x1) / 2, b.y1]];
  let next = h;
  let planted = 0;
  s.garden.forEach((item, i) => {
    const [cx, cy] = corners[i % corners.length];
    const spots: Array<[number, number]> = [];
    for (let x = b.x0; x < b.x1; x++) for (let y = b.y0; y < b.y1; y++) spots.push([x, y]);
    spots.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy));
    const at = spots.find(([x, y]) => !next.floors[`0:${x},${y}`] && canPlaceObject(next, item, 0, x, y, 0, 1).ok);
    if (!at) return;
    next = withObject(next, { id: newId(), item, level: 0, x: at[0], y: at[1], rot: 0, color: 0 });
    planted++;
  });
  return { next, planted };
}

export interface StyleQuote {
  cost: number;
  /** one-time exterior pieces to unlock first */
  unlock: string[];
  /** the piece that needs the most study hours still, if any */
  needsStep: number | null;
}
/** What it costs to go from what you own to `next`, worked out the same way Build does. */
export function quoteStyle(next: HouseLayout, owned: Record<string, number>, studyMin: number): StyleQuote {
  let cost = 0;
  let step = 0;
  const unlock = [next.paint, next.facade, next.roofColor, ...(next.decor ?? [])].filter((id): id is string => !!id && !owned[id] && (getItem(id)?.price ?? 0) > 0);
  const wants: Record<string, number> = { ...placedCounts(next) };
  for (const id of unlock) wants[id] = 1;
  for (const [id, n] of Object.entries(wants)) {
    const missing = n - (owned[id] ?? 0);
    const item = getItem(id);
    if (missing <= 0 || !item) continue;
    cost += item.price * missing;
    step = Math.max(step, item.requires?.level ?? 0);
  }
  return { cost, unlock, needsStep: step > stepFromMinutes(studyMin) ? step : null };
}
