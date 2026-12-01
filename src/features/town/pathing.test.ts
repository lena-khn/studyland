import { describe, expect, it } from 'vitest';
import { buildingDoor, findPath, getTownGrid, isWalkable, lineOfSight, makeGrid, nearestWalkable, pathLength, plotFront, pointAt, type Pt } from './pathing';
import { BUILDINGS, PARK, buildingBounds } from './layout';
import { PLOTS } from '@/game/town';

// 10×6 grid with a wall at x=4 (open only at y=5)
const wall = makeGrid(10, 6, (x, y) => !(x === 4 && y < 5));

describe('pathing', () => {
  it('walks around obstacles and never crosses blocked tiles', () => {
    const path = findPath(wall, [1.5, 1.5], [8.5, 1.5])!;
    expect(path).not.toBeNull();
    expect(path[0]).toEqual([1.5, 1.5]);
    expect(path[path.length - 1]).toEqual([8.5, 1.5]);
    for (let i = 1; i < path.length; i++) expect(lineOfSight(wall, path[i - 1], path[i])).toBe(true);
    // must detour through the gap at the bottom
    expect(path.some(([, y]) => y >= 5)).toBe(true);
  });

  it('string-pulls straight lines to two points', () => {
    const open = makeGrid(10, 10, () => true);
    expect(findPath(open, [0.5, 0.5], [9.5, 9.5])).toEqual([
      [0.5, 0.5],
      [9.5, 9.5],
    ]);
  });

  it('returns null when the goal is unreachable', () => {
    const split = makeGrid(10, 3, (x) => x !== 5);
    expect(findPath(split, [1.5, 1.5], [8.5, 1.5])).toBeNull();
  });

  it('snaps a blocked destination to the nearest walkable tile', () => {
    expect(nearestWalkable(wall, 4.5, 2.5)).not.toBeNull();
    expect(isWalkable(wall, ...(nearestWalkable(wall, 4.5, 2.5) as Pt))).toBe(true);
  });

  it('interpolates along the path by distance', () => {
    const p: Pt[] = [
      [0, 0],
      [3, 0],
      [3, 4],
    ];
    expect(pathLength(p)).toBe(7);
    expect(pointAt(p, 1.5)).toMatchObject({ x: 1.5, y: 0, done: false });
    expect(pointAt(p, 5)).toMatchObject({ x: 3, y: 2, dx: 0, dy: 1 });
    expect(pointAt(p, 99)).toMatchObject({ x: 3, y: 4, done: true });
  });
});

describe('town grid', () => {
  const g = getTownGrid();
  it('keeps people out of buildings, the pond and the creek', () => {
    for (const b of BUILDINGS) {
      const r = buildingBounds(b);
      expect(isWalkable(g, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), b.id).toBe(false);
    }
    expect(isWalkable(g, PARK.pond.x + PARK.pond.w / 2, PARK.pond.y + PARK.pond.d / 2)).toBe(false);
    expect(isWalkable(g, 25.5, 5.5)).toBe(false); // creek
    expect(isWalkable(g, 25.5, 9.5)).toBe(true); // bridge
  });

  it('connects every home to every public building', () => {
    for (const p of PLOTS)
      for (const b of BUILDINGS) {
        const door = buildingDoor(b.id)!;
        expect(door, b.id).not.toBeNull();
        expect(findPath(g, plotFront(p.id), door), `plot ${p.id} → ${b.id}`).not.toBeNull();
      }
  });
});
