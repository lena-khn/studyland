import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isWalkable } from '@/features/town/pathing';
import { CAFE_GRID, CAFE_SEATS, DOOR, routeToDoor, routeToSeat } from './layout';
import { viewFor, viewForSeat, walkAt, walkDuration } from '../motion';

describe('café layout', () => {
  it('has 18 chairs, matching the server’s seat count for the café', () => {
    expect(CAFE_SEATS).toHaveLength(18);
    const sql = readFileSync(resolve(__dirname, '../../../../supabase/migrations/0019_cafe_seats_lighting.sql'), 'utf8');
    expect(sql).toContain("'cafe', 'rainy-cafe') then 18");
  });

  it('chairs are apart from each other', () => {
    CAFE_SEATS.forEach((a, i) =>
      CAFE_SEATS.slice(i + 1).forEach((b) => {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.8);
      }),
    );
  });

  it('every chair can be reached from the door and back', () => {
    CAFE_SEATS.forEach((seat) => {
      expect(isWalkable(CAFE_GRID, seat.approach[0] * 2, seat.approach[1] * 2)).toBe(true);
      const path = routeToSeat(DOOR, seat);
      expect(path[0]).toEqual(DOOR);
      expect(path[path.length - 1]).toEqual([seat.x, seat.y]);
      // the route stays on the floor until the last step into the chair
      path.slice(0, -1).forEach(([x, y]) => expect(isWalkable(CAFE_GRID, x * 2, y * 2)).toBe(true));
      const out = routeToDoor([seat.x, seat.y], seat);
      expect(out[out.length - 1][0]).toBeLessThan(0);
    });
  });

  it('chairs face their table', () => {
    CAFE_SEATS.filter((s) => s.table).forEach((s) => {
      const dx = s.table!.x - s.x;
      const dy = s.table!.y - s.y;
      const axis = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '+x' : '-x') : dy > 0 ? '+y' : '-y';
      expect(axis).toBe(s.facing);
    });
  });
});

describe('walking', () => {
  it('moves along the path at a steady pace and arrives', () => {
    const path: Array<[number, number]> = [
      [0, 0],
      [2, 0],
      [2, 2],
    ];
    const total = walkDuration(path);
    expect(walkAt(path, 0).pos).toEqual([0, 0]);
    const mid = walkAt(path, total / 2);
    expect(mid.pos[0]).toBeCloseTo(2);
    expect(mid.pos[1]).toBeCloseTo(0);
    expect(walkAt(path, total + 10)).toMatchObject({ pos: [2, 2], done: true });
  });

  it('shows the back when walking away and the front when coming closer', () => {
    expect(viewFor([0, -1]).view).toBe('back');
    expect(viewFor([-1, 0]).view).toBe('back');
    expect(viewFor([1, 0])).toEqual({ view: 'front', facing: 'right' });
    expect(viewFor([0, 1])).toEqual({ view: 'front', facing: 'left' });
    expect(viewForSeat('-y').view).toBe('back');
  });
});
