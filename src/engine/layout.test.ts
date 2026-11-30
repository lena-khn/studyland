import { describe, expect, it } from 'vitest';
import { emptyHouse } from './types';
import {
  canPlaceFloor,
  canPlaceObject,
  canPlaceOpening,
  canPlaceRoof,
  canPlaceWall,
  canPlaceWallDecor,
  canRemoveFloor,
  houseStats,
  placedCounts,
  wallKey,
  wallLine,
  withFloor,
  withObject,
  withWall,
  withoutFloor,
} from './layout';

function room() {
  let h = emptyHouse(8);
  for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) h = withFloor(h, 0, x, y, 'floor-oak');
  return h;
}

describe('construction rules', () => {
  it('places floors inside the land only', () => {
    const h = emptyHouse(8);
    expect(canPlaceFloor(h, 0, 0, 0, 'floor-oak', 1).ok).toBe(true);
    expect(canPlaceFloor(h, 0, 8, 0, 'floor-oak', 1).ok).toBe(false);
  });
  it('requires a permit and support for upper floors', () => {
    const h = room();
    expect(canPlaceFloor(h, 1, 1, 1, 'floor-oak', 1).ok).toBe(false); // no permit
    expect(canPlaceFloor(h, 1, 1, 1, 'floor-oak', 2).ok).toBe(true);
    expect(canPlaceFloor(h, 1, 6, 6, 'floor-oak', 2).ok).toBe(false); // floating
    const up = withFloor(h, 1, 3, 3, 'floor-oak');
    expect(canPlaceFloor(up, 1, 4, 3, 'floor-oak', 2).ok).toBe(true); // one-tile balcony overhang
    expect(canPlaceFloor(up, 1, 5, 3, 'floor-oak', 2).ok).toBe(false);
  });
  it('walls need an adjacent floor, fences do not', () => {
    const h = room();
    expect(canPlaceWall(h, 0, 'h', 1, 1, 'wall-cream', 1).ok).toBe(true);
    expect(canPlaceWall(h, 0, 'h', 6, 6, 'wall-cream', 1).ok).toBe(false);
    expect(canPlaceWall(h, 0, 'h', 6, 6, 'wall-fence', 1).ok).toBe(true);
  });
  it('openings and decor need a solid wall', () => {
    let h = room();
    const k = wallKey(0, 'h', 1, 1);
    expect(canPlaceOpening(h, k, 'door-wood').ok).toBe(false);
    h = withWall(h, 0, 'h', 1, 1, 'wall-cream');
    expect(canPlaceOpening(h, k, 'door-wood').ok).toBe(true);
    expect(canPlaceWallDecor(h, k, 'poster').ok).toBe(true);
  });
  it('furniture needs floor, garden items need grass, and nothing overlaps', () => {
    let h = room();
    expect(canPlaceObject(h, 'desk', 0, 1, 1, 0, 1).ok).toBe(true);
    expect(canPlaceObject(h, 'desk', 0, 3, 1, 0, 1).ok).toBe(false); // second tile off the floor
    expect(canPlaceObject(h, 'tree', 0, 1, 1, 0, 1).ok).toBe(false);
    expect(canPlaceObject(h, 'tree', 0, 6, 6, 0, 1).ok).toBe(true);
    h = withObject(h, { id: 'a', item: 'desk', level: 0, x: 1, y: 1, rot: 0, color: 0 });
    expect(canPlaceObject(h, 'chair', 0, 2, 1, 0, 1).ok).toBe(false);
    expect(canPlaceObject(h, 'rug-round', 0, 1, 1, 0, 1).ok).toBe(true); // rugs go under furniture
  });
  it('rotation swaps the footprint', () => {
    const h = room();
    expect(canPlaceObject(h, 'desk', 0, 3, 1, 1, 1).ok).toBe(true); // 1×2 when rotated
  });
  it('furniture cannot straddle a wall', () => {
    const h = withWall(room(), 0, 'v', 2, 1, 'wall-cream');
    expect(canPlaceObject(h, 'desk', 0, 1, 1, 0, 1).ok).toBe(false);
  });
  it('stairs need a permit and open space above', () => {
    const h = room();
    expect(canPlaceObject(h, 'stairs-wood', 0, 1, 1, 0, 1).ok).toBe(false);
    expect(canPlaceObject(h, 'stairs-wood', 0, 1, 1, 0, 2).ok).toBe(true);
  });
  it('roofs sit on the top storey only', () => {
    const h = withFloor(room(), 1, 1, 1, 'floor-oak');
    expect(canPlaceRoof(h, 0, 1, 1, 'roof-pink').ok).toBe(false);
    expect(canPlaceRoof(h, 0, 2, 2, 'roof-pink').ok).toBe(true);
    expect(canPlaceRoof(h, 1, 1, 1, 'roof-pink').ok).toBe(true);
  });
  it('removing a floor returns its contents and orphaned walls to the inventory', () => {
    let h = withWall(room(), 0, 'h', 1, 1, 'wall-cream');
    h = withObject(h, { id: 'c', item: 'chair', level: 0, x: 1, y: 1, rot: 0, color: 0 });
    const after = withoutFloor(h, 0, 1, 1);
    expect(after.objects).toHaveLength(0);
    expect(after.walls[wallKey(0, 'h', 1, 1)]).toBeUndefined();
    expect(placedCounts(after)['floor-oak']).toBe(8);
  });
  it('cannot remove a floor that supports the storey above', () => {
    const h = withFloor(room(), 1, 1, 1, 'floor-oak');
    expect(canRemoveFloor(h, 0, 1, 1).ok).toBe(false);
  });
  it('counts placed pieces for inventory accounting', () => {
    let h = withWall(room(), 0, 'h', 1, 1, 'wall-cream');
    h = { ...h, walls: { ...h.walls, [wallKey(0, 'h', 1, 1)]: { m: 'wall-cream', open: 'window-square' } } };
    const c = placedCounts(h);
    expect(c['floor-oak']).toBe(9);
    expect(c['wall-cream']).toBe(1);
    expect(c['window-square']).toBe(1);
    expect(houseStats(h).indoorTiles).toBe(9);
  });
  it('draws straight wall runs along the dominant axis', () => {
    expect(wallLine({ x: 1.1, y: 1.05 }, { x: 3.9, y: 1.2 })).toEqual([
      { dir: 'h', x: 1, y: 1 },
      { dir: 'h', x: 2, y: 1 },
      { dir: 'h', x: 3, y: 1 },
    ]);
  });
});
