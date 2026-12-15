import { describe, expect, it } from 'vitest';
import { planRevision, revisionId, revisionOf, revisionTitle, topicOf, uncovered } from './revision';

const base = { exam: '2027-01-25', from: '2027-01-11', topics: ['Cells', 'Genetics', 'Ecology'], perDay: 1, rest: [0] }; // 11 Jan 2027 is a Monday

describe('revision planner', () => {
  it('meets every topic once before any comes back, and stays inside the days left', () => {
    const p = planRevision(base);
    expect(p.slice(0, 3).map((s) => `${s.step} ${s.topic}`)).toEqual(['Learn Cells', 'Learn Genetics', 'Learn Ecology']);
    expect(p.every((s) => s.date >= base.from && s.date < base.exam)).toBe(true);
    expect([...p].sort((a, b) => a.date.localeCompare(b.date)).map((s) => s.date)).toEqual(p.map((s) => s.date));
  });
  it('respects rest days and the daily limit', () => {
    const p = planRevision({ ...base, perDay: 2, rest: [0, 6] });
    expect(p.some((s) => [0, 6].includes(new Date(`${s.date}T12:00`).getDay()))).toBe(false);
    const per: Record<string, number> = {};
    p.forEach((s) => (per[s.date] = (per[s.date] ?? 0) + 1));
    expect(Math.max(...Object.values(per))).toBeLessThanOrEqual(2);
  });
  it('keeps the day before light and the exam day empty', () => {
    const p = planRevision({ ...base, rest: [] });
    expect(p.filter((s) => s.date === '2027-01-24')).toEqual([{ date: '2027-01-24', topic: 'Cells, Genetics, Ecology', step: 'Light look over' }]);
    expect(p.some((s) => s.date === base.exam)).toBe(false);
  });
  it('re-planning skips what is already done', () => {
    const p = planRevision({ ...base, done: { Cells: 2, Genetics: 1 } });
    expect(p.filter((s) => s.topic === 'Cells').map((s) => s.step)).toEqual(['Review']);
    expect(p[0]).toMatchObject({ topic: 'Ecology', step: 'Learn' });
  });
  it('says which topics do not fit', () => {
    expect(uncovered({ ...base, from: '2027-01-23', rest: [] })).toEqual(['Genetics', 'Ecology']);
    expect(uncovered(base)).toEqual([]);
  });
  it('is empty, not broken, with no topics or no days', () => {
    expect(planRevision({ ...base, topics: [' '] })).toEqual([]);
    expect(planRevision({ ...base, from: base.exam })).toEqual([]);
    expect(planRevision({ ...base, rest: [0, 1, 2, 3, 4, 5, 6] })).toEqual([]);
  });
  it('session ids and titles read back', () => {
    expect(revisionOf(revisionId('ev_ab12', '3'))).toBe('ev_ab12');
    expect(revisionOf('ev_ab12')).toBeNull();
    expect(topicOf(revisionTitle({ date: '', topic: 'Cells', step: 'Review' }))).toBe('Cells');
  });
});
