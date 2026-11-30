import { describe, expect, it } from 'vitest';
import { elapsed, finishedAt, isDone, pause, remaining, resume, type ActiveTimer } from './timer';

const t0 = 1_000_000;
const base: ActiveTimer = { id: 's', mode: 'focus', targetMs: 25 * 60_000, startedAt: t0, elapsedBefore: 0, running: true, label: '', subjectId: null, taskId: null, location: 'home', createdAt: t0 };

describe('timestamp timer', () => {
  it('computes elapsed from timestamps (robust to throttled tabs)', () => {
    expect(elapsed(base, t0 + 60_000)).toBe(60_000);
    expect(remaining(base, t0 + 60_000)).toBe(24 * 60_000);
  });
  it('pauses and resumes without drift', () => {
    const p = pause(base, t0 + 10 * 60_000);
    expect(elapsed(p, t0 + 99 * 60_000)).toBe(10 * 60_000);
    const r = resume(p, t0 + 30 * 60_000);
    expect(elapsed(r, t0 + 35 * 60_000)).toBe(15 * 60_000);
    expect(isDone(r, t0 + 44 * 60_000)).toBe(false);
    expect(isDone(r, t0 + 45 * 60_000)).toBe(true);
    expect(finishedAt(r)).toBe(t0 + 45 * 60_000);
  });
  it('stopwatch never completes on its own', () => {
    const sw = { ...base, targetMs: null };
    expect(isDone(sw, t0 + 10 * 3_600_000)).toBe(false);
    expect(remaining(sw)).toBeNull();
  });
});
