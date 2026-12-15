/**
 * Advanced building tools: restyle every wall or floor of one storey at once, and duplicate a piece of
 * furniture. Pure: each returns a proposed layout that Build previews, prices and confirms.
 */
import { getItem, type CatalogItem } from '@/engine/catalog';
import { canPlaceObject, parseTileKey, parseWallKey, withObject } from '@/engine/layout';
import type { HouseLayout, PlacedObject } from '@/engine/types';

const LOW = ['wall-fence', 'wall-railing'];

/** The layout after a restyle and how many pieces change. Null when there is nothing to change. */
export function restyle(h: HouseLayout, L: number, item: CatalogItem): { next: HouseLayout; changed: number } | null {
  let changed = 0;
  if (item.placement === 'wall-piece' && !LOW.includes(item.id)) {
    const walls = { ...h.walls };
    for (const [k, w] of Object.entries(h.walls))
      if (parseWallKey(k).L === L && !LOW.includes(w.m) && w.m !== item.id) {
        walls[k] = { ...w, m: item.id };
        changed++;
      }
    return changed ? { next: { ...h, walls }, changed } : null;
  }
  if (item.placement === 'floor-tile' && !item.outdoorFloor) {
    const floors = { ...h.floors };
    for (const [k, f] of Object.entries(h.floors))
      if (parseTileKey(k).L === L && !getItem(f.m)?.outdoorFloor && f.m !== item.id) {
        floors[k] = { ...f, m: item.id };
        changed++;
      }
    return changed ? { next: { ...h, floors }, changed } : null;
  }
  return null;
}

/** A copy of `o` on the nearest free spot of the same storey, or null if there's no room. */
export function duplicate(h: HouseLayout, o: PlacedObject, maxLevels: number, id: string): HouseLayout | null {
  if (o.wall) return null;
  for (let r = 1; r <= 8; r++)
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (canPlaceObject(h, o.item, o.level, o.x + dx, o.y + dy, o.rot, maxLevels).ok) return withObject(h, { ...o, id, x: o.x + dx, y: o.y + dy });
      }
  return null;
}
