import { describe, expect, it } from 'vitest';
import { duplicate, restyle } from './tools';
import { freeHouse, plusHouse } from './demo';
import { getItem } from '@/engine/catalog';
import { countRooms } from '@/engine/layout';

describe('advanced building tools', () => {
  it('restyles every wall of one storey and keeps its doors and windows', () => {
    const h = plusHouse();
    const r = restyle(h, 1, getItem('wall-brick')!)!;
    const on = (L: number) => Object.entries(r.next.walls).filter(([k]) => k.startsWith(`${L}:`));
    expect(on(1).every(([, w]) => w.m === 'wall-brick')).toBe(true);
    expect(on(0).some(([, w]) => w.m === 'wall-brick')).toBe(false);
    expect(Object.values(r.next.walls).filter((w) => w.open).length).toBe(Object.values(h.walls).filter((w) => w.open).length);
    expect(countRooms(r.next)).toBe(countRooms(h));
  });
  it('restyles indoor floors and leaves paths alone', () => {
    const r = restyle(freeHouse(), 0, getItem('floor-cream-carpet')!)!;
    expect(r.next.floors['0:2,6'].m).toBe('path-stone');
    expect(r.next.floors['0:2,2'].m).toBe('floor-cream-carpet');
  });
  it('has nothing to offer when nothing would change, or for a fence', () => {
    expect(restyle(freeHouse(), 0, getItem('wall-cream')!)).toBeNull();
    expect(restyle(freeHouse(), 0, getItem('wall-fence')!)).toBeNull();
  });
  it('duplicates furniture onto a free spot nearby', () => {
    const h = freeHouse();
    const tree = h.objects.find((o) => o.item === 'bush')!;
    const next = duplicate(h, tree, 1, 'copy')!;
    const copy = next.objects.find((o) => o.id === 'copy')!;
    expect([copy.item, copy.x === tree.x && copy.y === tree.y]).toEqual(['bush', false]);
  });
});
