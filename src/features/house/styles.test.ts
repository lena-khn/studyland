import { describe, expect, it } from 'vitest';
import { getItem } from '@/engine/catalog';
import { countRooms, placedCounts } from '@/engine/layout';
import { emptyHouse } from '@/engine/types';
import { isPlus } from '@/game/plans';
import { ROOF_STYLES } from '@/assets/roofs';
import { demoStages, freeHouse, plusHouse } from './demo';
import { HOUSE_STYLES, applyStyle, plantGarden, quoteStyle } from './styles';

const pieces = (s: (typeof HOUSE_STYLES)[number]) => [s.floor, s.wall, s.roof, s.door[0], s.window[0], s.paint, s.facade, ...(s.roofColor ? [s.roofColor] : []), ...s.decor, ...s.garden];
let n = 0;
const id = () => `t${n++}`;

describe('house styles', () => {
  it.each(HOUSE_STYLES.map((s) => [s.id, s] as const))('%s is made of real pieces in the right places', (_id, s) => {
    for (const p of pieces(s)) expect(getItem(p), p).toBeTruthy();
    expect(getItem(s.floor)!.placement).toBe('floor-tile');
    expect(getItem(s.wall)!.placement).toBe('wall-piece');
    expect(ROOF_STYLES[s.roof], s.roof).toBeTruthy();
    for (const [o, c] of [s.door, s.window]) if (c) expect(getItem(o)!.colors!.length, o).toBeGreaterThan(c);
  });
  it('free styles use only free pieces, and the others really include Plus ones', () => {
    expect(HOUSE_STYLES.filter((s) => !s.plus)).toHaveLength(2);
    for (const s of HOUSE_STYLES) {
      const plus = pieces(s).filter((p) => isPlus('item', p));
      if (s.plus) expect(plus.length, s.id).toBeGreaterThan(0);
      else expect(plus, s.id).toEqual([]);
    }
  });
  it('changes the look and nothing else', () => {
    for (const h of [freeHouse(), plusHouse(), demoStages()[4]])
      for (const s of HOUSE_STYLES) {
        const before = JSON.stringify(h);
        const next = applyStyle(h, s);
        expect(JSON.stringify(h)).toBe(before); // a preview can't touch the saved house
        expect(next.objects).toEqual(h.objects);
        expect(Object.keys(next.walls).sort()).toEqual(Object.keys(h.walls).sort());
        expect(Object.keys(next.roofs).sort()).toEqual(Object.keys(h.roofs).sort());
        expect(countRooms(next)).toBe(countRooms(h));
        for (const [k, w] of Object.entries(h.walls)) if (['wall-fence', 'wall-railing'].includes(w.m)) expect(next.walls[k].m).toBe(w.m);
        for (const [k, w] of Object.entries(h.walls)) expect(!!next.walls[k].open).toBe(!!w.open);
      }
  });
  it('the garden only uses free grass, and leaves out what does not fit', () => {
    for (const s of HOUSE_STYLES) {
      const { next, planted } = plantGarden(freeHouse(), s, id);
      expect(planted, s.id).toBeGreaterThanOrEqual(2);
      expect(next.objects.length).toBe(freeHouse().objects.length + planted);
    }
  });
  it('costs only what is missing', () => {
    const s = HOUSE_STYLES[1];
    const next = applyStyle(freeHouse(), s);
    const all = quoteStyle(next, {}, 0);
    expect(all.cost).toBeGreaterThan(0);
    const owned = { ...placedCounts(next), ...Object.fromEntries(all.unlock.map((u) => [u, 1])) };
    expect(quoteStyle(next, owned, 0)).toEqual({ cost: 0, unlock: [], needsStep: null });
    expect(quoteStyle(applyStyle(emptyHouse(6), HOUSE_STYLES[0]), { 'paint-cream': 1, 'decor-chimney': 1 }, 0).cost).toBe(0);
  });
});
