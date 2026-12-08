import { describe, expect, it } from 'vitest';
import { pause, resume, type ActiveTimer } from '@/game/timer';
import type { SessionRecord } from '@/stores/timer';
import { cueLength, cueNotes } from '@/lib/sfx';
import { clock, FRESH_START_MS, msUntilDone, ROOM_SETTLE_MS, roomTransitions, timerTitle, timerTransitions, type RoomSnap, type TimerSnap } from './transitions';

const T0 = 1_700_000_000_000;
const timer = (p: Partial<ActiveTimer> = {}): ActiveTimer => ({ id: 's1', mode: 'focus', targetMs: 25 * 60_000, startedAt: T0, elapsedBefore: 0, running: true, label: '', subjectId: null, taskId: null, location: 'home', createdAt: T0, ...p });
const record = (p: Partial<SessionRecord> = {}): SessionRecord => ({ id: 's1', mode: 'focus', kind: 'focus', startedAt: T0, endedAt: T0 + 25 * 60_000, durationMs: 25 * 60_000, label: '', subjectId: null, taskId: null, location: 'home', points: 25, xp: 10, ...p });
const snap = (active: ActiveTimer | null, last: SessionRecord | null = null): TimerSnap => ({ active, last });
const types = (e: { type: string }[]) => e.map((x) => x.type);

describe('timerTransitions', () => {
  it('start → pause → resume, each with a unique key', () => {
    const a = timer();
    const start = timerTransitions(snap(null), snap(a), T0 + 10);
    expect(start).toEqual([{ type: 'start', key: 'start:s1', id: 's1', mode: 'focus' }]);

    const p = pause(a, T0 + 60_000);
    const ev1 = timerTransitions(snap(a), snap(p));
    expect(types(ev1)).toEqual(['pause']);
    const r = resume(p, T0 + 90_000);
    const ev2 = timerTransitions(snap(p), snap(r));
    expect(types(ev2)).toEqual(['resume']);

    // a second pause later in the same session gets its own key
    const p2 = pause(r, T0 + 120_000);
    const ev3 = timerTransitions(snap(r), snap(p2));
    expect(ev3[0].key).not.toBe(ev1[0].key);
  });

  it('completes only when the running session’s record lands in history', () => {
    const a = timer();
    const ev = timerTransitions(snap(a), snap(null, record()));
    expect(ev).toEqual([{ type: 'complete', key: 'done:s1', id: 's1', mode: 'focus', kind: 'focus', points: 25, minutes: 25 }]);
  });

  it('no false completion: a reset, or a record for some other session', () => {
    const a = timer();
    expect(types(timerTransitions(snap(a), snap(null)))).toEqual(['reset']);
    expect(types(timerTransitions(snap(a), snap(null, record({ id: 'other' }))))).toEqual(['reset']);
    // history changing with nothing running (cloud import, clear) says nothing
    expect(timerTransitions(snap(null), snap(null, record()))).toEqual([]);
    // a zero-length record is not a completion
    expect(types(timerTransitions(snap(a), snap(null, record({ durationMs: 0 }))))).toEqual(['reset']);
  });

  it('the same completion is never reported twice', () => {
    const a = timer();
    const after = snap(null, record());
    expect(types(timerTransitions(snap(a), after))).toEqual(['complete']);
    expect(timerTransitions(after, after)).toEqual([]);
    expect(timerTransitions(after, snap(null, record()))).toEqual([]);
  });

  it('a restored session (reload, old tab) is not a fresh start', () => {
    const old = timer({ createdAt: T0 });
    expect(timerTransitions(snap(null), snap(old), T0 + FRESH_START_MS + 1)).toEqual([]);
    // nor is one that arrives paused
    expect(timerTransitions(snap(null), snap(timer({ running: false })), T0)).toEqual([]);
  });

  it('auto-started break after a completion: complete, then start', () => {
    const a = timer();
    const mid = snap(null, record());
    const brk = timer({ id: 's2', mode: 'short', targetMs: 5 * 60_000, createdAt: T0 + 25 * 60_000 });
    expect(types(timerTransitions(snap(a), mid))).toEqual(['complete']);
    expect(timerTransitions(mid, snap(brk, record()), T0 + 25 * 60_000 + 5)).toEqual([{ type: 'start', key: 'start:s2', id: 's2', mode: 'short' }]);
  });
});

describe('timestamp timer helpers', () => {
  it('msUntilDone follows timestamps, not ticks (a sleeping tab is still exact)', () => {
    const a = timer();
    expect(msUntilDone(a, T0)).toBe(25 * 60_000);
    expect(msUntilDone(a, T0 + 24 * 60_000)).toBe(60_000);
    // the tab slept through the end: due now, not later
    expect(msUntilDone(a, T0 + 40 * 60_000)).toBe(0);
    // paused time doesn't count
    const p = pause(a, T0 + 10 * 60_000);
    expect(msUntilDone(p, T0 + 20 * 60_000)).toBeNull();
    const r = resume(p, T0 + 20 * 60_000);
    expect(msUntilDone(r, T0 + 20 * 60_000)).toBe(15 * 60_000);
    expect(msUntilDone(timer({ targetMs: null }))).toBeNull();
    expect(msUntilDone(null)).toBeNull();
  });

  it('timerTitle shows the remaining time and the state', () => {
    const a = timer();
    expect(timerTitle(a, T0 + 1000)).toBe('24:59 · Focus — StudyLand');
    expect(timerTitle(pause(a, T0 + 60_000), T0 + 5 * 60_000)).toBe('❚❚ 24:00 · Paused — StudyLand');
    expect(timerTitle(timer({ mode: 'short', targetMs: 5 * 60_000 }), T0)).toBe('05:00 · Break — StudyLand');
    expect(timerTitle(timer({ mode: 'stopwatch', targetMs: null }), T0 + 61_000)).toBe('01:01 · Stopwatch — StudyLand');
  });

  it('clock rounds up and handles hours', () => {
    expect(clock(0)).toBe('00:00');
    expect(clock(1)).toBe('00:01');
    expect(clock(59_001)).toBe('01:00');
    expect(clock(3_600_000 + 65_000)).toBe('1:01:05');
    expect(clock(-5)).toBe('00:00');
  });
});

describe('roomTransitions', () => {
  const me = 'me';
  const base = (p: Partial<RoomSnap> = {}): RoomSnap => ({ roomId: 'r', sessionId: null, startedAt: null, startedBy: null, phase: null, paused: false, pausedAt: null, pausedSec: 0, cycle: 0, cycles: 2, focusMin: 25, breakMin: 5, present: [me], summaryPoints: null, summaryMinutes: 0, ...p });
  const running = (p: Partial<RoomSnap> = {}) => base({ sessionId: 'x', startedAt: T0, startedBy: 'host', phase: 'focus', cycle: 1, ...p });
  const at = { now: T0 + 1000, enteredAt: T0 - 60_000 };

  it('says nothing on the first snapshot', () => {
    expect(roomTransitions(null, running(), me, at)).toEqual([]);
  });

  it('host starts a session', () => {
    const ev = roomTransitions(base(), running(), me, at);
    expect(ev).toEqual([{ type: 'room-start', key: 'room:x:start', by: 'host', mine: false, focusMin: 25 }]);
  });

  it('an old session found on arrival is not a start', () => {
    expect(roomTransitions(base(), running(), me, { ...at, now: T0 + 10 * 60_000 })).toEqual([]);
  });

  it('shared pause and resume', () => {
    const p = running({ paused: true, pausedAt: '2026-12-09T10:00:00Z' });
    expect(types(roomTransitions(running(), p, me, at))).toEqual(['room-pause']);
    expect(types(roomTransitions(p, running({ pausedSec: 30 }), me, at))).toEqual(['room-resume']);
  });

  it('group break, break end, session end', () => {
    const brk = running({ phase: 'break' });
    expect(types(roomTransitions(running(), brk, me, at))).toEqual(['room-break']);
    const f2 = running({ phase: 'focus', cycle: 2 });
    expect(roomTransitions(brk, f2, me, at)[0]).toMatchObject({ type: 'room-break-end', cycle: 2 });
    expect(types(roomTransitions(f2, running({ phase: 'done' }), me, at))).toEqual(['room-end']);
  });

  it('someone joins: quiet during a running focus block, audible otherwise', () => {
    const during = roomTransitions(running(), running({ present: [me, 'amy'] }), me, at);
    expect(during).toEqual([{ type: 'room-join', key: 'room:r:join:amy', userId: 'amy', quiet: true }]);
    const onBreak = roomTransitions(running({ phase: 'break' }), running({ phase: 'break', present: [me, 'amy'] }), me, at);
    expect(onBreak[0]).toMatchObject({ type: 'room-join', quiet: false });
    const paused = roomTransitions(running({ paused: true }), running({ paused: true, present: [me, 'amy'] }), me, at);
    expect(paused[0]).toMatchObject({ quiet: false });
  });

  it('presence filling in right after I arrive is not a join', () => {
    expect(roomTransitions(base(), base({ present: [me, 'amy', 'bo'] }), me, { now: T0, enteredAt: T0 - ROOM_SETTLE_MS + 500 })).toEqual([]);
  });

  it('my points once the session is claimed, only once', () => {
    const done = running({ phase: 'done' });
    const claimed = running({ phase: 'done', summaryPoints: 30, summaryMinutes: 50 });
    expect(roomTransitions(done, claimed, me, at)).toEqual([{ type: 'room-points', key: 'room:x:points', points: 30, minutes: 50 }]);
    expect(roomTransitions(claimed, claimed, me, at)).toEqual([]);
  });
});

describe('sound cues', () => {
  it('every cue has notes or a click, and completion melodies can be silent', () => {
    for (const c of ['start', 'resume', 'focusEnd', 'breakStart', 'breakEnd', 'points', 'invite', 'join'] as const) expect(cueNotes(c).length).toBeGreaterThan(0);
    expect(cueNotes('pause')).toEqual([]);
    expect(cueNotes('focusEnd', 'none')).toEqual([]);
    // the reward follows the completion phrase without overlapping its attack
    expect(cueLength('points')).toBeLessThan(cueLength('focusEnd'));
  });
});
