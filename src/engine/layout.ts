/**
 * Pure construction rules for the freeform house builder.
 * Every function here is side-effect free and covered by unit tests; the
 * PostgreSQL `save_house` function re-validates ownership counts server-side.
 */
import { CATALOG_BY_ID, getItem, type CatalogItem } from './catalog';
import { MAX_LEVELS } from './iso';
import type { HouseLayout, PlacedObject, WallPiece } from './types';
import { ownsTile } from './land';

export type Dir = 'h' | 'v';
export interface Check {
  ok: boolean;
  reason?: string;
}
const OK: Check = { ok: true };
const no = (reason: string): Check => ({ ok: false, reason });

export const tileKey = (L: number, x: number, y: number) => `${L}:${x},${y}`;
export const wallKey = (L: number, dir: Dir, x: number, y: number) => `${L}:${dir}:${x},${y}`;

export function parseTileKey(k: string) {
  const [L, rest] = k.split(':');
  const [x, y] = rest.split(',').map(Number);
  return { L: Number(L), x, y };
}
export function parseWallKey(k: string) {
  const [L, dir, rest] = k.split(':');
  const [x, y] = rest.split(',').map(Number);
  return { L: Number(L), dir: dir as Dir, x, y };
}

export const LOW_WALLS = new Set(['wall-fence', 'wall-railing']);
export const isLowWall = (w?: WallPiece) => !!w && LOW_WALLS.has(w.m);

/** Is tile (x,y) on land the player owns? (Supports irregular, expanded plots.) */
export function inLand(h: HouseLayout, x: number, y: number) {
  return ownsTile(h, x, y);
}
export function floorAt(h: HouseLayout, L: number, x: number, y: number) {
  return h.floors[tileKey(L, x, y)];
}
export function isOutdoorFloor(h: HouseLayout, L: number, x: number, y: number) {
  const f = floorAt(h, L, x, y);
  return !!f && !!getItem(f.m)?.outdoorFloor;
}
/** Building floor = a floor tile that is not an outdoor path. */
export function hasBuildingFloor(h: HouseLayout, L: number, x: number, y: number) {
  const f = floorAt(h, L, x, y);
  return !!f && !getItem(f.m)?.outdoorFloor;
}

export function footprint(item: CatalogItem, rot: 0 | 1): [number, number] {
  const [w, d] = item.size ?? [1, 1];
  return rot ? [d, w] : [w, d];
}
export function objectTiles(o: Pick<PlacedObject, 'item' | 'x' | 'y' | 'rot'>): Array<[number, number]> {
  const item = CATALOG_BY_ID[o.item];
  if (!item) return [];
  const [w, d] = footprint(item, o.rot);
  const out: Array<[number, number]> = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push([o.x + i, o.y + j]);
  return out;
}

export function maxLevelsFor(owned: Record<string, number>) {
  if (owned['permit-floor-3']) return Math.min(3, MAX_LEVELS);
  if (owned['permit-floor-2']) return 2;
  return 1;
}

function stairsCovering(h: HouseLayout, L: number, x: number, y: number) {
  return h.objects.find(
    (o) => o.level === L && getItem(o.item)?.category === 'stairs' && objectTiles(o).some(([tx, ty]) => tx === x && ty === y),
  );
}

/** Can a building/outdoor floor tile go at (L,x,y)? Upper storeys need support below, or a 1-tile balcony overhang. */
export function canPlaceFloor(h: HouseLayout, L: number, x: number, y: number, mat: string, maxLevels: number): Check {
  const item = getItem(mat);
  if (!item || item.placement !== 'floor-tile') return no('Not a floor material.');
  if (!inLand(h, x, y)) return no('Outside your land.');
  if (L >= maxLevels) return no('You need a construction permit for this floor.');
  if (item.outdoorFloor && L > 0) return no('Paths go on the ground floor.');
  const existing = floorAt(h, L, x, y);
  if (existing?.m === mat) return no('Already built.');
  if (existing && !!getItem(existing.m)?.outdoorFloor !== !!item.outdoorFloor) {
    // swapping between outdoor and indoor is allowed only if no incompatible objects stand here
    const blocked = h.objects.some((o) => o.level === L && objectTiles(o).some(([a, b]) => a === x && b === y));
    if (blocked) return no('Move the objects here first.');
  }
  if (L === 0) return OK;
  if (stairsCovering(h, L - 1, x, y)) return no('Leave the space above stairs open.');
  if (hasBuildingFloor(h, L - 1, x, y)) return OK;
  const neighbours: Array<[number, number]> = [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
  const overhang = neighbours.some(([a, b]) => floorAt(h, L, a, b) && hasBuildingFloor(h, L - 1, a, b));
  return overhang ? OK : no('Upper floors need support below (balconies can stick out one tile).');
}

export function canRemoveFloor(h: HouseLayout, L: number, x: number, y: number): Check {
  if (!floorAt(h, L, x, y)) return no('Nothing to remove.');
  if (floorAt(h, L + 1, x, y)) return no('Remove the floor above first.');
  // An overhang neighbour above might depend on this tile's column
  const dependants = [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ].some(([a, b]) => floorAt(h, L + 1, a, b) && !hasBuildingFloor(h, L, a, b));
  if (dependants) return no('A balcony above leans on this tile.');
  return OK;
}

/** A wall edge is buildable when at least one of its two tiles is owned land. */
export function edgeInLand(h: HouseLayout, dir: Dir, x: number, y: number) {
  const [a, b] = edgeTiles(dir, x, y);
  return ownsTile(h, a[0], a[1]) || ownsTile(h, b[0], b[1]);
}
export function edgeTiles(dir: Dir, x: number, y: number): [[number, number], [number, number]] {
  return dir === 'h'
    ? [
        [x, y - 1],
        [x, y],
      ]
    : [
        [x - 1, y],
        [x, y],
      ];
}

export function canPlaceWall(h: HouseLayout, L: number, dir: Dir, x: number, y: number, mat: string, maxLevels: number): Check {
  const item = getItem(mat);
  if (!item || item.placement !== 'wall-piece') return no('Not a wall material.');
  if (!edgeInLand(h, dir, x, y)) return no('Outside your land.');
  if (L >= maxLevels) return no('You need a construction permit for this floor.');
  const existing = h.walls[wallKey(L, dir, x, y)];
  if (existing?.m === mat) return no('Already built.');
  const [a, b] = edgeTiles(dir, x, y);
  const anyFloor = !!floorAt(h, L, ...a) || !!floorAt(h, L, ...b);
  if (mat === 'wall-fence') {
    if (L !== 0) return no('Fences go on the ground.');
  } else if (!anyFloor) return no('Walls need a floor next to them.');
  // must not cut through a multi-tile object or stairs
  const cuts = h.objects.some((o) => {
    if (o.level !== L || o.wall) return false;
    const t = objectTiles(o);
    const has = (p: [number, number]) => t.some(([tx, ty]) => tx === p[0] && ty === p[1]);
    return has(a) && has(b);
  });
  if (cuts) return no('That would cut through furniture.');
  if (existing && (existing.open || h.objects.some((o) => o.wall === wallKey(L, dir, x, y))) && LOW_WALLS.has(mat))
    return no('Remove the door, window or decor first.');
  return OK;
}

export function canPlaceOpening(h: HouseLayout, key: string, itemId: string, color = 0): Check {
  const item = getItem(itemId);
  if (!item || item.placement !== 'opening') return no('Not a door or window.');
  const w = h.walls[key];
  if (!w) return no('Doors and windows go into walls.');
  if (isLowWall(w)) return no('Fences and railings can’t hold windows.');
  if (w.open === itemId && (w.oc ?? 0) === color) return no('Already there.');
  if (h.objects.some((o) => o.wall === key)) return no('Remove the wall decor first.');
  return OK;
}

export function canPlaceRoof(h: HouseLayout, L: number, x: number, y: number, mat: string): Check {
  const item = getItem(mat);
  if (!item || item.placement !== 'roof') return no('Not a roof material.');
  if (!hasBuildingFloor(h, L, x, y)) return no('Roofs sit on top of a floor.');
  if (floorAt(h, L + 1, x, y)) return no('There’s a floor above — roof the top storey instead.');
  if (h.roofs[tileKey(L, x, y)]?.m === mat) return no('Already roofed.');
  return OK;
}

export function canPlaceObject(
  h: HouseLayout,
  itemId: string,
  L: number,
  x: number,
  y: number,
  rot: 0 | 1,
  maxLevels: number,
  ignoreId?: string,
): Check {
  const item = getItem(itemId);
  if (!item) return no('Unknown item.');
  if (!['floor', 'outdoor', 'any', 'rug'].includes(item.placement)) return no('This item hangs on walls.');
  if (L >= maxLevels) return no('You need a construction permit for this floor.');
  const tiles = objectTiles({ item: itemId, x, y, rot });
  for (const [tx, ty] of tiles) {
    if (!inLand(h, tx, ty)) return no('Outside your land.');
    const building = hasBuildingFloor(h, L, tx, ty);
    const ground = L === 0 && (!floorAt(h, 0, tx, ty) || isOutdoorFloor(h, 0, tx, ty));
    if (item.placement === 'floor' && !building) return no('Place this on a floor inside your house.');
    if (item.placement === 'rug' && !floorAt(h, L, tx, ty)) return no('Rugs need a floor.');
    if (item.placement === 'outdoor' && !ground) return no('This belongs in the garden.');
    if (item.placement === 'any' && !building && !ground && !floorAt(h, L, tx, ty)) return no('Needs a floor or grass.');
  }
  const isRug = item.placement === 'rug';
  const clash = h.objects.some((o) => {
    if (o.id === ignoreId || o.level !== L || o.wall) return false;
    const oi = getItem(o.item);
    if (!oi || (oi.placement === 'rug') !== isRug) return false;
    const ot = objectTiles(o);
    return ot.some(([ax, ay]) => tiles.some(([bx, by]) => ax === bx && ay === by));
  });
  if (clash) return no('Something is already there.');
  // stairs on the level below poke up through this level? (can't place on top of open stairwell)
  if (L > 0 && tiles.some(([tx, ty]) => stairsCovering(h, L - 1, tx, ty))) return no('That’s the stairwell.');
  // walls must not cross the footprint
  for (const [tx, ty] of tiles) {
    if (tiles.some(([a, b]) => a === tx + 1 && b === ty) && h.walls[wallKey(L, 'v', tx + 1, ty)]) return no('A wall is in the way.');
    if (tiles.some(([a, b]) => a === tx && b === ty + 1) && h.walls[wallKey(L, 'h', tx, ty + 1)]) return no('A wall is in the way.');
  }
  if (item.category === 'stairs') {
    if (L + 1 >= maxLevels) return no('You need a permit for the next floor first.');
    if (tiles.some(([tx, ty]) => floorAt(h, L + 1, tx, ty))) return no('Stairs need open space above.');
  }
  return OK;
}

export function canPlaceWallDecor(h: HouseLayout, key: string, itemId: string, ignoreId?: string): Check {
  const item = getItem(itemId);
  if (!item || item.placement !== 'wall-decor') return no('This item doesn’t hang on walls.');
  const w = h.walls[key];
  if (!w) return no('Hang decor on a wall.');
  if (isLowWall(w)) return no('Fences can’t hold decor.');
  if (w.open) return no('There’s a door or window there.');
  if (h.objects.some((o) => o.wall === key && o.id !== ignoreId)) return no('That wall spot is taken.');
  return OK;
}

/* ─────────────── mutations (return new layouts) ─────────────── */

export function withFloor(h: HouseLayout, L: number, x: number, y: number, mat: string): HouseLayout {
  return { ...h, floors: { ...h.floors, [tileKey(L, x, y)]: { m: mat } } };
}

/** Removes a floor tile plus everything that depended on it (returned to inventory automatically). */
export function withoutFloor(h: HouseLayout, L: number, x: number, y: number): HouseLayout {
  const floors = { ...h.floors };
  delete floors[tileKey(L, x, y)];
  const roofs = { ...h.roofs };
  delete roofs[tileKey(L, x, y)];
  const next: HouseLayout = { ...h, floors, roofs };
  const walls = { ...h.walls };
  const removedWalls = new Set<string>();
  for (const [dir, ex, ey] of [
    ['h', x, y],
    ['h', x, y + 1],
    ['v', x, y],
    ['v', x + 1, y],
  ] as Array<[Dir, number, number]>) {
    const k = wallKey(L, dir, ex, ey);
    const w = walls[k];
    if (!w || w.m === 'wall-fence') continue;
    const [a, b] = edgeTiles(dir, ex, ey);
    if (!floorAt(next, L, ...a) && !floorAt(next, L, ...b)) {
      delete walls[k];
      removedWalls.add(k);
    }
  }
  const objects = h.objects.filter((o) => {
    if (o.level !== L) return true;
    if (o.wall) return !removedWalls.has(o.wall);
    const item = getItem(o.item);
    const covers = objectTiles(o).some(([a, b]) => a === x && b === y);
    if (!covers) return true;
    // garden objects can stay on grass once a path is removed
    return item?.placement === 'outdoor' || (item?.placement === 'any' && L === 0);
  });
  return { ...next, walls, objects };
}

export function withWall(h: HouseLayout, L: number, dir: Dir, x: number, y: number, mat: string): HouseLayout {
  const k = wallKey(L, dir, x, y);
  const prev = h.walls[k];
  const keepOpen = prev?.open && !LOW_WALLS.has(mat) ? { open: prev.open, ...(prev.oc ? { oc: prev.oc } : {}) } : {};
  return { ...h, walls: { ...h.walls, [k]: { m: mat, ...keepOpen } } };
}
export function withoutWall(h: HouseLayout, key: string): HouseLayout {
  const walls = { ...h.walls };
  delete walls[key];
  return { ...h, walls, objects: h.objects.filter((o) => o.wall !== key) };
}
export function withOpening(h: HouseLayout, key: string, itemId: string | undefined, color = 0): HouseLayout {
  const w = h.walls[key];
  if (!w) return h;
  const nw: WallPiece = { m: w.m };
  if (itemId) nw.open = itemId;
  if (itemId && color > 0) nw.oc = color;
  return { ...h, walls: { ...h.walls, [key]: nw } };
}
export function withRoof(h: HouseLayout, L: number, x: number, y: number, mat: string, rot: 0 | 1 = 0): HouseLayout {
  return { ...h, roofs: { ...h.roofs, [tileKey(L, x, y)]: { m: mat, rot } } };
}
export function withoutRoof(h: HouseLayout, L: number, x: number, y: number): HouseLayout {
  const roofs = { ...h.roofs };
  delete roofs[tileKey(L, x, y)];
  return { ...h, roofs };
}
export function withObject(h: HouseLayout, o: PlacedObject): HouseLayout {
  return { ...h, objects: [...h.objects.filter((p) => p.id !== o.id), o] };
}
export function withoutObject(h: HouseLayout, id: string): HouseLayout {
  return { ...h, objects: h.objects.filter((o) => o.id !== id) };
}

/** Floors placed on a new upper storey automatically clear the roof below. */
export function clearRoofBelow(h: HouseLayout, L: number, x: number, y: number): HouseLayout {
  return L > 0 && h.roofs[tileKey(L - 1, x, y)] ? withoutRoof(h, L - 1, x, y) : h;
}

/** Indoor tiles open to the sky: a building floor with no roof on it and no storey above. */
export function isUnroofed(h: HouseLayout, L: number, x: number, y: number) {
  return hasBuildingFloor(h, L, x, y) && !h.roofs[tileKey(L, x, y)] && !floorAt(h, L + 1, x, y);
}
export function unroofedTiles(h: HouseLayout) {
  return Object.keys(h.floors)
    .map(parseTileKey)
    .filter((t) => isUnroofed(h, t.L, t.x, t.y));
}

/* ─────────────── accounting ─────────────── */

/** How many of each catalog item the layout currently uses. Inventory "available" = owned − placed. */
export function placedCounts(h: HouseLayout): Record<string, number> {
  const c: Record<string, number> = {};
  const add = (id: string) => (c[id] = (c[id] ?? 0) + 1);
  Object.values(h.floors).forEach((f) => add(f.m));
  Object.values(h.walls).forEach((w) => {
    add(w.m);
    if (w.open) add(w.open);
  });
  Object.values(h.roofs).forEach((r) => add(r.m));
  h.objects.forEach((o) => add(o.item));
  return c;
}

export function houseStats(h: HouseLayout) {
  const levels = new Set<number>();
  let indoorTiles = 0;
  Object.entries(h.floors).forEach(([k, f]) => {
    if (!getItem(f.m)?.outdoorFloor) {
      indoorTiles++;
      levels.add(parseTileKey(k).L);
    }
  });
  const furniture = h.objects.filter((o) => !['stairs'].includes(getItem(o.item)?.category ?? '')).length;
  const plants = h.objects.filter((o) => getItem(o.item)?.category === 'plant').length;
  const garden = h.objects.filter((o) => getItem(o.item)?.category === 'garden').length;
  const roofs = Object.keys(h.roofs).length;
  const openings = Object.values(h.walls).filter((w) => w.open).length;
  return {
    indoorTiles,
    storeys: levels.size,
    walls: Object.keys(h.walls).length,
    furniture,
    plants,
    garden,
    roofs,
    openings,
    /** A friendly "size" score used for the opt-in showcase. */
    score: indoorTiles * 2 + furniture * 3 + levels.size * 20 + roofs + openings * 2 + garden * 2,
  };
}

/** Straight run of wall edges between two fractional grid points (snaps to the dominant axis). */
export function wallLine(a: { x: number; y: number }, b: { x: number; y: number }): Array<{ dir: Dir; x: number; y: number }> {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const out: Array<{ dir: Dir; x: number; y: number }> = [];
  if (dx >= dy) {
    const y = Math.round(a.y);
    const x0 = Math.floor(Math.min(a.x, b.x));
    const x1 = Math.floor(Math.max(a.x, b.x));
    for (let x = x0; x <= x1; x++) out.push({ dir: 'h', x, y });
  } else {
    const x = Math.round(a.x);
    const y0 = Math.floor(Math.min(a.y, b.y));
    const y1 = Math.floor(Math.max(a.y, b.y));
    for (let y = y0; y <= y1; y++) out.push({ dir: 'v', x, y });
  }
  return out;
}

/** Nearest wall edge to a fractional grid point. */
export function nearestEdge(p: { x: number; y: number }): { dir: Dir; x: number; y: number } {
  const dy = Math.abs(p.y - Math.round(p.y));
  const dx = Math.abs(p.x - Math.round(p.x));
  return dy < dx ? { dir: 'h', x: Math.floor(p.x), y: Math.round(p.y) } : { dir: 'v', x: Math.round(p.x), y: Math.floor(p.y) };
}

export function rectTiles(a: { x: number; y: number }, b: { x: number; y: number }): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([x, y]);
  return out;
}

/**
 * Rooms in a house: patches of indoor floor closed in by full-height walls (a door counts as
 * wall). Fences and railings don't close a room, so terraces and half-built houses aren't counted.
 * The same rule as `count_rooms()` in supabase/migrations/0026_feature_access.sql.
 */
export function countRooms(h: Pick<HouseLayout, 'floors' | 'walls'>): number {
  const indoor = (k: string) => !!h.floors[k] && !h.floors[k].m.startsWith('path-');
  const seen = new Set<string>();
  let rooms = 0;
  for (const start of Object.keys(h.floors)) {
    if (seen.has(start) || !indoor(start)) continue;
    seen.add(start);
    const todo = [start];
    let closed = true;
    while (todo.length) {
      const { L, x, y } = parseTileKey(todo.pop()!);
      const sides: Array<[string, string]> = [
        [wallKey(L, 'v', x + 1, y), tileKey(L, x + 1, y)],
        [wallKey(L, 'v', x, y), tileKey(L, x - 1, y)],
        [wallKey(L, 'h', x, y + 1), tileKey(L, x, y + 1)],
        [wallKey(L, 'h', x, y), tileKey(L, x, y - 1)],
      ];
      for (const [w, next] of sides) {
        if (h.walls[w] && !isLowWall(h.walls[w])) continue;
        if (!indoor(next)) closed = false;
        else if (!seen.has(next)) {
          seen.add(next);
          todo.push(next);
        }
      }
    }
    if (closed) rooms++;
  }
  return rooms;
}
