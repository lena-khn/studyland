/**
 * The plan of a shared home: four bedrooms, a living room and a garden on 12 × 10 tiles.
 * Mirrored by `shared_zone()` in supabase/migrations/0029_shared_homes.sql (a test compares every tile).
 */
import type { HouseLayout } from '@/engine/types';

export const SHARED_LAND = { w: 12, d: 10 } as const;
export type Zone = 'out' | 'bed0' | 'bed1' | 'bed2' | 'bed3' | 'living' | 'garden';

export function sharedZone(x: number, y: number): Zone {
  if (x < 0 || y < 0 || x >= SHARED_LAND.w || y >= SHARED_LAND.d) return 'out';
  const back = y >= 1 && y <= 3;
  const front = y >= 4 && y <= 6;
  if (back && x >= 1 && x <= 3) return 'bed0';
  if (back && x >= 4 && x <= 6) return 'bed1';
  if (back && x >= 7 && x <= 9) return 'bed2';
  if (front && x >= 7 && x <= 9) return 'bed3';
  if (front && x >= 1 && x <= 6) return 'living';
  return 'garden';
}

export interface SharedItem {
  id: string;
  item: string;
  x: number;
  y: number;
  rot: 0 | 1;
  color: number;
  /** who bought it; only they can take it away */
  by: string;
}

const PAPER = ['wall-peach-stripe', 'wall-sage-leaf', 'wall-cream', 'wall-wood'];
const FLOOR = ['floor-oak', 'floor-cream-carpet', 'floor-oak', 'floor-mint-tile'];

/** The house with its furniture, ready for the same scene every other house uses. */
export function sharedLayout(items: SharedItem[]): HouseLayout {
  const h: HouseLayout = { version: 1, land: 12, plots: [], floors: {}, walls: {}, roofs: {}, objects: [], paint: 'paint-cream', decor: ['decor-chimney', 'decor-lantern'] };
  for (let bx = 0; bx < SHARED_LAND.w / 2; bx++) for (let by = 0; by < SHARED_LAND.d / 2; by++) h.plots!.push(`${bx},${by}`);
  for (let x = 0; x < SHARED_LAND.w; x++)
    for (let y = 0; y < SHARED_LAND.d; y++) {
      const z = sharedZone(x, y);
      if (z === 'garden') continue;
      const bed = z.startsWith('bed') ? Number(z[3]) : -1;
      h.floors[`0:${x},${y}`] = { m: bed < 0 ? 'floor-oak' : FLOOR[bed] };
      h.roofs[`0:${x},${y}`] = { m: 'roof-terracotta' };
      const paper = bed < 0 ? 'wall-cream' : PAPER[bed];
      // a wall wherever two zones meet, once per edge
      if (sharedZone(x - 1, y) !== z) h.walls[`0:v:${x},${y}`] = { m: paper };
      if (sharedZone(x, y - 1) !== z) h.walls[`0:h:${x},${y}`] = { m: paper };
      if (sharedZone(x + 1, y) === 'garden') h.walls[`0:v:${x + 1},${y}`] = { m: paper };
      if (sharedZone(x, y + 1) === 'garden') h.walls[`0:h:${x},${y + 1}`] = { m: paper };
    }
  // the third bedroom is reached through the fourth's landing; every other room opens onto the living room
  for (const k of ['0:h:2,4', '0:h:5,4', '0:h:8,4', '0:v:7,5', '0:h:3,7']) h.walls[k].open = 'door-wood';
  for (const k of ['0:h:2,1', '0:h:5,1', '0:h:8,1', '0:v:10,5', '0:h:5,7', '0:v:1,5']) h.walls[k].open = 'window-square';
  h.floors['0:3,7'] = h.floors['0:3,8'] = h.floors['0:3,9'] = { m: 'path-stone' };
  h.objects = items.map((i) => ({ id: i.id, item: i.item, level: 0, x: i.x, y: i.y, rot: i.rot, color: i.color }));
  return h;
}

/** What the house has to show for the hours everyone put in. */
export const HOME_MILESTONES = [
  { min: 300, name: 'Moved in' },
  { min: 1200, name: 'A proper household' },
  { min: 3000, name: 'The kettle is always on' },
  { min: 6000, name: 'An old, happy house' },
] as const;
