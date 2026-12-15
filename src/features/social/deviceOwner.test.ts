import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
const { claimDevice } = await import('./deviceOwner');
const { usePlan } = await import('@/stores/plan');
const { useGame } = await import('@/stores/game');

describe('a shared computer', () => {
  beforeEach(() => store.clear());
  it('a guest’s own progress survives making an account', () => {
    usePlan.getState().addTask({ title: 'Guest essay' });
    expect(claimDevice('ana')).toBe(false);
    expect(usePlan.getState().tasks.map((t) => t.title)).toContain('Guest essay');
  });
  it('signing back in as the same person keeps everything', () => {
    claimDevice('ana');
    usePlan.getState().addTask({ title: 'Ana’s private task' });
    expect(claimDevice('ana')).toBe(false);
    expect(usePlan.getState().tasks.map((t) => t.title)).toContain('Ana’s private task');
  });
  it('the next person never sees or syncs the last person’s planner or house', () => {
    claimDevice('ana');
    usePlan.getState().addTask({ title: 'Ana’s private task' });
    usePlan.getState().saveNote({ title: 'Diary', body: 'secret' });
    useGame.setState({ house: { ...useGame.getState().house, floors: { '0:1,1': { m: 'floor-oak' } } } });
    expect(claimDevice('ben')).toBe(true);
    expect(usePlan.getState().tasks).toEqual([]);
    expect(usePlan.getState().notes).toEqual([]);
    expect(useGame.getState().house.floors).toEqual({});
  });
});
