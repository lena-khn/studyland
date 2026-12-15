import { describe, expect, it } from 'vitest';
import { COMPANIONS } from '@/assets/characters';
import { STUDY_PLACES } from '@/features/studyroom/themes';
import { MEMORIES, PERSONALITY, friendship, studiedTogether } from './companions';

describe('companions', () => {
  it('every companion has a personality, and every memory a real place', () => {
    for (const c of COMPANIONS) expect(PERSONALITY[c.kind]?.habits.length, c.kind).toBeGreaterThan(0);
    for (const m of MEMORIES) expect(STUDY_PLACES.some((p) => p.id === m.place), m.place).toBe(true);
  });
  it('friendship only grows, for everyone who was there', () => {
    const a = studiedTogether({}, [{ kind: 'cat', name: 'Miso' }, { kind: 'fox', name: 'Maple' }], 25);
    expect(a.book).toEqual({ cat: ['Miso', 25], fox: ['Maple', 25] });
    expect(a.reached.map((r) => r.name)).toEqual(['Miso', 'Maple']);
    const b = studiedTogether(a.book, [{ kind: 'cat', name: 'Miso' }], 50);
    expect(b.book.cat).toEqual(['Miso', 75]);
    expect(b.book.fox).toEqual(['Maple', 25]);
    expect(b.reached).toEqual([]);
    expect(studiedTogether(b.book, [{ kind: 'cat', name: 'Miso' }], -10).book.cat).toEqual(['Miso', 75]);
  });
  it('steps and progress line up', () => {
    expect(friendship(0)).toMatchObject({ title: 'Just met', memories: 0 });
    expect(friendship(120)).toMatchObject({ title: 'Good friends', memories: 2, pct: 0 });
    expect(friendship(99999)).toMatchObject({ next: null, pct: 1 });
  });
});
