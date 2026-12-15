/**
 * The guided first room (Phase 2 of the product audit): after the first real focus
 * session, Build offers a cozy 3×3 room one step at a time (floor, walls, a door,
 * a roof). Each step is just a proposed layout; Build shows it as a preview with
 * its cost, and the player confirms or cancels as with anything else they build.
 *
 * Pure: no store access, so it's easy to test.
 */
import { getItem } from '@/engine/catalog';
import { canPlaceFloor, canPlaceOpening, canPlaceRoof, canPlaceWall, floorAt, hasBuildingFloor, parseTileKey, tileKey, wallKey, withFloor, withOpening, withRoof, withWall } from '@/engine/layout';
import type { HouseLayout } from '@/engine/types';

/** Where the room goes and what it's made of: the cheapest standard pieces, so it fits a first session's points. */
export const STARTER_ROOM = {
  x0: 1,
  y0: 1,
  size: 3,
  floor: 'floor-oak',
  wall: 'wall-cream',
  door: 'door-wood',
  roof: 'roof-terracotta',
} as const;

const floorKey = (k: string): [number, number, number] => {
  const t = parseTileKey(k);
  return [t.L, t.x, t.y];
};

export type StarterStepId = 'floor' | 'walls' | 'door' | 'roof';

export interface StarterStep {
  id: StarterStepId;
  /** 1-based position, for "step 2 of 4" */
  index: number;
  title: string;
  body: string;
  /** label shown in Build's confirm bar */
  label: string;
  next: HouseLayout;
}

export const STARTER_STEPS = 4;

const R = STARTER_ROOM;
const tiles = (): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  for (let x = R.x0; x < R.x0 + R.size; x++) for (let y = R.y0; y < R.y0 + R.size; y++) out.push([x, y]);
  return out;
};
/** The 12 wall edges around the room. */
const edges = (): Array<{ dir: 'h' | 'v'; x: number; y: number }> => {
  const out: Array<{ dir: 'h' | 'v'; x: number; y: number }> = [];
  for (let i = 0; i < R.size; i++) {
    out.push({ dir: 'h', x: R.x0 + i, y: R.y0 }, { dir: 'h', x: R.x0 + i, y: R.y0 + R.size });
    out.push({ dir: 'v', x: R.x0, y: R.y0 + i }, { dir: 'v', x: R.x0 + R.size, y: R.y0 + i });
  }
  return out;
};
/** The front door: middle of the side that faces the garden path and the camera. */
export const DOOR_KEY = wallKey(0, 'h', R.x0 + 1, R.y0 + R.size);

/**
 * The next step of the starter room, or null when there's nothing to guide:
 * the room is finished, or the player has already started building their own way
 * (floors somewhere else), or the spot can't take it.
 */
export function starterStep(h: HouseLayout, maxLevels = 1): StarterStep | null {
  const room = tiles();
  const anyFloor = Object.keys(h.floors).length > 0;
  const roomFloored = room.every(([x, y]) => floorAt(h, 0, x, y));
  // someone who built elsewhere first knows their way around: don't steer them
  if (anyFloor && !roomFloored) return null;
  // nor someone whose house has outgrown this room: "missing" walls would cut it in two
  if (Object.keys(h.floors).some((k) => hasBuildingFloor(h, ...floorKey(k)) && !room.some(([x, y]) => k === tileKey(0, x, y)))) return null;

  if (!roomFloored) {
    let next = h;
    for (const [x, y] of room) {
      if (!canPlaceFloor(next, 0, x, y, R.floor, maxLevels).ok) return null;
      next = withFloor(next, 0, x, y, R.floor);
    }
    return {
      id: 'floor',
      index: 1,
      title: 'Lay the floor',
      body: `A cozy ${R.size}×${R.size} room of ${getItem(R.floor)?.name ?? 'planks'}. You can move or change everything later.`,
      label: `Room floor (${R.size}×${R.size})`,
      next,
    };
  }

  const missingWalls = edges().filter((e) => {
    const w = h.walls[wallKey(0, e.dir, e.x, e.y)];
    return !w || w.m === 'wall-fence' || w.m === 'wall-railing';
  });
  if (missingWalls.length) {
    let next = h;
    for (const e of missingWalls) {
      if (!canPlaceWall(next, 0, e.dir, e.x, e.y, R.wall, maxLevels).ok) continue;
      next = withWall(next, 0, e.dir, e.x, e.y, R.wall);
    }
    if (next !== h)
      return {
        id: 'walls',
        index: 2,
        title: 'Raise the walls',
        body: 'Plaster walls all the way round. Wallpaper can come later.',
        label: 'Room walls',
        next,
      };
  }

  const hasOpening = edges().some((e) => !!h.walls[wallKey(0, e.dir, e.x, e.y)]?.open);
  if (!hasOpening && h.walls[DOOR_KEY] && canPlaceOpening(h, DOOR_KEY, R.door).ok) {
    return {
      id: 'door',
      index: 3,
      title: 'Add a front door',
      body: 'So you and your buddy can get in. Windows are in Build → Windows.',
      label: getItem(R.door)?.name ?? 'Front door',
      next: withOpening(h, DOOR_KEY, R.door),
    };
  }

  const unroofed = room.filter(([x, y]) => !h.roofs[tileKey(0, x, y)] && !floorAt(h, 1, x, y));
  if (unroofed.length) {
    let next = h;
    for (const [x, y] of unroofed) {
      if (!canPlaceRoof(next, 0, x, y, R.roof).ok) continue;
      next = withRoof(next, 0, x, y, R.roof);
    }
    if (next !== h)
      return {
        id: 'roof',
        index: 4,
        title: 'Put a roof on',
        body: 'The last piece. Your first house is complete.',
        label: 'Room roof',
        next,
      };
  }
  return null;
}
