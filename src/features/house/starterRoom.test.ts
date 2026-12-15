import { describe, expect, it } from 'vitest';
import { emptyHouse } from '@/engine/types';
import { placedCounts, withFloor } from '@/engine/layout';
import { getItem } from '@/engine/catalog';
import { DOOR_KEY, starterStep } from './starterRoom';

const costOf = (from: ReturnType<typeof emptyHouse>, to: ReturnType<typeof emptyHouse>) => {
  const a = placedCounts(from);
  return Object.entries(placedCounts(to)).reduce((s, [id, n]) => s + Math.max(0, n - (a[id] ?? 0)) * (getItem(id)?.price ?? 0), 0);
};

import { freeHouse } from './demo';

describe('a bigger house', () => {
  it('is never told to wall off the first room', () => {
    expect(starterStep(freeHouse())).toBeNull();
  });
});

describe('starter room guide', () => {
  it('walks floor → walls → door → roof, then stops', () => {
    let h = emptyHouse(6);
    const seen: string[] = [];
    let total = 0;
    for (let i = 0; i < 6; i++) {
      const s = starterStep(h);
      if (!s) break;
      seen.push(s.id);
      total += costOf(h, s.next);
      h = s.next;
    }
    expect(seen).toEqual(['floor', 'walls', 'door', 'roof']);
    expect(Object.keys(h.floors)).toHaveLength(9);
    expect(Object.values(h.walls).filter((w) => w.m === 'wall-cream')).toHaveLength(12);
    expect(h.walls[DOOR_KEY].open).toBe('door-wood');
    expect(Object.keys(h.roofs)).toHaveLength(9);
    // fits roughly one welcome gift plus one session (60 + 25 + first badge)
    expect(total).toBeLessThanOrEqual(95);
    expect(starterStep(h)).toBeNull();
  });

  it('steps aside for someone who started building elsewhere', () => {
    const h = withFloor(emptyHouse(6), 0, 5, 5, 'floor-oak');
    expect(starterStep(h)).toBeNull();
  });

  it('picks up where the player left off', () => {
    let h = emptyHouse(6);
    h = starterStep(h)!.next; // floor
    expect(starterStep(h)?.id).toBe('walls');
  });
});
