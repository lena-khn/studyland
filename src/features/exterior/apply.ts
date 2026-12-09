/**
 * Exterior Studio helpers: apply one choice to a house layout. All pure, so the
 * studio can preview any combination on the player's own house before buying.
 */
import { getItem } from '@/engine/catalog';
import { edgeTiles, hasBuildingFloor, parseWallKey } from '@/engine/layout';
import type { HouseLayout } from '@/engine/types';

export type OpeningKind = 'door' | 'window';
export const openingKind = (id?: string): OpeningKind | null => (!id ? null : id.startsWith('door') ? 'door' : id.startsWith('window') ? 'window' : null);

/** Wall keys facing outside (a building floor on exactly one side) that hold a door or window of this kind. */
export function exteriorOpenings(h: HouseLayout, kind: OpeningKind): string[] {
  return Object.entries(h.walls)
    .filter(([k, w]) => {
      if (openingKind(w.open) !== kind) return false;
      const { L, dir, x, y } = parseWallKey(k);
      const [a, b] = edgeTiles(dir, x, y);
      return hasBuildingFloor(h, L, a[0], a[1]) !== hasBuildingFloor(h, L, b[0], b[1]);
    })
    .map(([k]) => k);
}

/** Every pitched roof tile takes the new style (flat terraces stay flat). */
export function restyleRoofs(h: HouseLayout, m: string): HouseLayout {
  const roofs = Object.fromEntries(Object.entries(h.roofs).map(([k, r]) => [k, r.m === 'roof-flat' ? r : { ...r, m }]));
  return { ...h, roofs };
}

/** Swap every outside door (or window) for this item and colour. */
export function restyleOpenings(h: HouseLayout, kind: OpeningKind, item: string, color: number): HouseLayout {
  const walls = { ...h.walls };
  for (const k of exteriorOpenings(h, kind)) {
    const w = { ...walls[k], open: item };
    if (color > 0) w.oc = color;
    else delete w.oc;
    walls[k] = w;
  }
  return { ...h, walls };
}

export interface ExteriorChoice {
  category: 'paint' | 'facade' | 'roof' | 'roofcolor' | 'door' | 'window' | 'exdecor';
  id: string;
  color?: number;
}

/** The house as it would look with this choice. */
export function withChoice(h: HouseLayout, c: ExteriorChoice): HouseLayout {
  switch (c.category) {
    case 'paint':
      return { ...h, paint: c.id };
    case 'facade':
      return { ...h, facade: c.id === 'facade-siding' ? undefined : c.id };
    case 'roofcolor':
      return { ...h, roofColor: c.id === 'roofc-none' ? undefined : c.id };
    case 'roof':
      return restyleRoofs(h, c.id);
    case 'door':
    case 'window':
      return restyleOpenings(h, c.category, c.id, c.color ?? 0);
    case 'exdecor': {
      const on = new Set(h.decor ?? []);
      if (on.has(c.id)) on.delete(c.id);
      else on.add(c.id);
      return { ...h, decor: on.size ? [...on] : undefined };
    }
  }
}

/** Is this choice what the house already shows? */
export function isEquipped(h: HouseLayout, c: ExteriorChoice): boolean {
  switch (c.category) {
    case 'paint':
      return h.paint === c.id;
    case 'facade':
      return (h.facade ?? 'facade-siding') === c.id;
    case 'roofcolor':
      return (h.roofColor ?? 'roofc-none') === c.id;
    case 'roof': {
      const pitched = Object.values(h.roofs).filter((r) => r.m !== 'roof-flat');
      return pitched.length > 0 && pitched.every((r) => r.m === c.id);
    }
    case 'door':
    case 'window': {
      const keys = exteriorOpenings(h, c.category);
      return keys.length > 0 && keys.every((k) => h.walls[k].open === c.id && (h.walls[k].oc ?? 0) === (c.color ?? 0));
    }
    case 'exdecor':
      return !!h.decor?.includes(c.id);
  }
}

/** A house worth previewing on: the player's own, or the sample cottage if theirs has no outside yet. */
export function hasExterior(h: HouseLayout) {
  return Object.keys(h.roofs).length > 0 || Object.values(h.walls).some((w) => getItem(w.m)?.category === 'wall' && !w.m.startsWith('wall-fence'));
}
