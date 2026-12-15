import { describe, expect, it } from 'vitest';
import { giftAmountIssue, livePhase, mergeMessages, projectStage, requestId, roomPhase, sessionMinutes } from './rules';

const T0 = Date.parse('2026-12-01T10:00:00Z');
const session = { started_at: new Date(T0).toISOString(), duration_min: sessionMinutes(25, 5, 2), focus_min: 25, break_min: 5, cycles: 2 };

describe('roomPhase (mirrors public.room_phase)', () => {
  it('walks focus → break → focus → done', () => {
    expect(session.duration_min).toBe(55);
    expect(roomPhase(session, T0 + 60_000).phase).toBe('focus');
    expect(roomPhase(session, T0 + 25 * 60_000).phase).toBe('break');
    const second = roomPhase(session, T0 + 31 * 60_000);
    expect(second.phase).toBe('focus');
    expect(second.cycle).toBe(2);
    expect(second.phaseLeftMs).toBe(24 * 60_000);
    expect(roomPhase(session, T0 + 55 * 60_000).phase).toBe('done');
  });
  it('stops at ended_at and before start', () => {
    expect(roomPhase({ ...session, ended_at: new Date(T0 + 60_000).toISOString() }, T0 + 120_000).phase).toBe('done');
    expect(roomPhase(session, T0 - 1000).phase).toBe('done');
  });
  it('reads a session that starts a moment in the future as just started (clock skew)', () => {
    const p = livePhase(session, T0 - 3000);
    expect(p.phase).toBe('focus');
    expect(p.phaseLeftMs).toBe(25 * 60_000);
    expect(livePhase(session, T0 + 55 * 60_000).phase).toBe('done');
  });
  it('freezes while paused and leaves paused time out after resuming', () => {
    const paused = { ...session, paused_at: new Date(T0 + 10 * 60_000).toISOString() };
    const p = roomPhase(paused, T0 + 40 * 60_000);
    expect(p.paused).toBe(true);
    expect(p.phase).toBe('focus');
    expect(p.phaseLeftMs).toBe(15 * 60_000);
    // resumed after 30 min paused: 12 min of focus done at T0+42
    const resumed = { ...session, paused_sec: 30 * 60 };
    const r = roomPhase(resumed, T0 + 42 * 60_000);
    expect(r.paused).toBe(false);
    expect(r.phaseLeftMs).toBe(13 * 60_000);
  });
});

describe('giftAmountIssue', () => {
  const a = { gifts_left: 3, points_left: 60, items_left: 10, item_value_left: 400, giftable_balance: 40, min: 5, max: 100, level_ok: true };
  it('explains each limit', () => {
    expect(giftAmountIssue(20, a)).toBeNull();
    expect(giftAmountIssue(2, a)).toMatch(/between 5 and 100/);
    expect(giftAmountIssue(80, a)).toMatch(/60 more/);
    expect(giftAmountIssue(50, a)).toMatch(/earned yourself/);
    expect(giftAmountIssue(10, { ...a, gifts_left: 0 })).toMatch(/all the point gifts/);
    expect(giftAmountIssue(10, { ...a, level_ok: false })).toMatch(/level 2/);
    expect(giftAmountIssue(10.5, a)).toMatch(/between/);
  });
});

describe('requestId', () => {
  it('is a unique uuid each time', () => {
    const ids = new Set(Array.from({ length: 50 }, requestId));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('mergeMessages', () => {
  it('dedupes, orders and replaces optimistic copies', () => {
    const tmp = { id: 'tmp:1', client_id: 'c1', created_at: '2026-12-01T10:00:02Z', body: 'hi' };
    const a = { id: 'a', client_id: 'c0', created_at: '2026-12-01T10:00:00Z', body: 'hello' };
    const real = { id: 'r1', client_id: 'c1', created_at: '2026-12-01T10:00:01Z', body: 'hi' };
    const out = mergeMessages([a, tmp], [real, a]);
    expect(out.map((m) => m.id)).toEqual(['a', 'r1']);
  });
});

describe('projectStage', () => {
  it('grows in four steps', () => {
    expect([0, 10, 120, 250, 300].map((p) => projectStage(p, 300))).toEqual([0, 1, 2, 3, 4]);
  });
});
