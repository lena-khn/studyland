export type Level = 0 | 1 | 2;

export interface FloorTile {
  m: string; // floor material catalog id
}
export interface WallPiece {
  m: string; // wall material (interior wallpaper / fence / railing)
  open?: string; // door or window catalog id
  oc?: number; // colour variant of the door or window
}
export interface RoofPiece {
  m: string; // roof material
  rot?: 0 | 1; // ridge direction
}
export interface PlacedObject {
  id: string; // unique instance id
  item: string; // catalog id
  level: number;
  x: number;
  y: number;
  rot: 0 | 1; // 0 = default orientation, 1 = mirrored (footprint swapped)
  color: number; // color variant index
  wall?: string; // wall key for wall-mounted decor
}
export interface HouseLayout {
  version: 1;
  land: number; // legacy: side length of the original square plot (tiles); kept for older clients
  /** Owned land blocks ("bx,by", 2×2 tiles each). Authoritative when present. */
  plots?: string[];
  floors: Record<string, FloorTile>; // "L:x,y"
  walls: Record<string, WallPiece>; // "L:h:x,y" (along +x at line y) | "L:v:x,y" (along +y at line x)
  roofs: Record<string, RoofPiece>; // "L:x,y"
  objects: PlacedObject[];
  paint: string; // exterior paint catalog id
  /** Exterior wall material (facade-*). Missing = lap siding. */
  facade?: string;
  /** House-wide roof colour (roofc-*). Missing = each roof style's own colour. */
  roofColor?: string;
  /** Architectural decorations switched on (exdecor ids). */
  decor?: string[];
}

/** The house-wide exterior look, passed to walls, roofs and thumbnails. */
export interface Exterior {
  paint: string;
  facade?: string;
  roofColor?: string;
  decor?: string[];
}
export const exteriorOf = (h: Pick<HouseLayout, 'paint' | 'facade' | 'roofColor' | 'decor'>): Exterior => ({ paint: h.paint, facade: h.facade, roofColor: h.roofColor, decor: h.decor });

export const emptyHouse = (land = 6): HouseLayout => ({
  version: 1,
  land,
  plots: starterPlots(land),
  floors: {},
  walls: {},
  roofs: {},
  objects: [],
  paint: 'paint-cream',
});

/** Block keys for a square plot at the origin (2×2-tile blocks). */
export function starterPlots(size: number): string[] {
  const n = Math.ceil(size / 2);
  const out: string[] = [];
  for (let bx = 0; bx < n; bx++) for (let by = 0; by < n; by++) out.push(`${bx},${by}`);
  return out;
}
