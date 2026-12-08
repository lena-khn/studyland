/** Immersive rooms (migration 0018): seats, pause/resume, host-only timer, open rooms. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const CAFE = '00000000-0000-4000-8000-000000000002';

async function roomWith(n: number, opts: { env?: string } = {}) {
  const host = await db.user();
  const room = await db.rpc<string>(host, 'create_study_room', ['Café', opts.env ?? 'cafe', 25, 5]);
  const others: string[] = [];
  for (let i = 0; i < n; i++) {
    const f = await db.user();
    await db.befriend(host, f);
    await db.rpc(host, 'invite_friend_to_room', [room, f]);
    await db.rpc(f, 'respond_room_invite', [room, true]);
    others.push(f);
  }
  return { host, room, others };
}

describe('seats', () => {
  it('one person per chair, one chair per person', async () => {
    const { host, room, others } = await roomWith(1);
    const [b] = others;
    expect(await db.rpc(host, 'claim_seat', [room, 3])).toBe(3);
    await rejects(db.rpc(b, 'claim_seat', [room, 3]), /seat taken/);
    expect(await db.rpc(b, 'claim_seat', [room, 4])).toBe(4);
    // moving frees the old chair
    expect(await db.rpc(host, 'claim_seat', [room, 5])).toBe(5);
    expect(await db.rpc(b, 'claim_seat', [room, 3])).toBe(3);
    const map = await db.rows<{ seat: number; user_id: string }>(host, 'room_seat_map', [room]);
    expect(map).toEqual([
      { seat: 3, user_id: b },
      { seat: 5, user_id: host },
    ]);
  });

  it('auto-assigns the first free chair and keeps an existing one', async () => {
    const { host, room, others } = await roomWith(1);
    expect(await db.rpc(host, 'claim_seat', [room, null])).toBe(0);
    expect(await db.rpc(others[0], 'claim_seat', [room, null])).toBe(1);
    expect(await db.rpc(host, 'claim_seat', [room, null])).toBe(0);
  });

  it('rejects chairs that do not exist and outsiders', async () => {
    const { host, room } = await roomWith(0);
    expect(await db.rpc(host, 'claim_seat', [room, 17])).toBe(17); // the full-room café has 18 chairs (0–17, migration 0019)
    await rejects(db.rpc(host, 'claim_seat', [room, 18]), /unknown seat/);
    const outsider = await db.user();
    await rejects(db.rpc(outsider, 'claim_seat', [room, 1]), /not a member/);
    await rejects(db.rows(outsider, 'room_seat_map', [room]), /not a member/);
    await rejects(db.as(host, `insert into room_seats (room_id, age_group, seat, user_id) values ($1, 'teen', 9, $2)`, [room, host]), /permission denied/);
  });

  it('releases chairs when people leave, are removed, or go quiet', async () => {
    const { host, room, others } = await roomWith(3);
    const [b, c, d] = others;
    await db.rpc(b, 'claim_seat', [room, 1]);
    await db.rpc(c, 'claim_seat', [room, 2]);
    await db.rpc(d, 'claim_seat', [room, 3]);
    await db.rpc(b, 'leave_room', [room]);
    await db.rpc(host, 'remove_room_member', [room, c]);
    // d's last heartbeat was 5 minutes ago
    await db.rpc(d, 'room_heartbeat', [room, 'focusing']);
    await db.admin(`update room_presence set last_seen = now() - interval '5 minutes' where user_id = $1`, [d]);
    await db.admin(`update room_seats set claimed_at = now() - interval '5 minutes' where user_id = $1`, [d]);
    expect(await db.rpc(host, 'claim_seat', [room, 3])).toBe(3);
    const map = await db.rows<{ seat: number }>(host, 'room_seat_map', [room]);
    expect(map.map((m) => m.seat)).toEqual([3]);
  });

  it('a fresh claim survives until the first heartbeat arrives', async () => {
    const { host, room, others } = await roomWith(1);
    await db.rpc(others[0], 'claim_seat', [room, 2]);
    await rejects(db.rpc(host, 'claim_seat', [room, 2]), /seat taken/);
  });

  it('public spaces seat teens and adults separately', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    await db.rpc(teen, 'join_public_space', [CAFE]);
    await db.rpc(adult, 'join_public_space', [CAFE]);
    expect(await db.rpc(teen, 'claim_seat', [CAFE, 0])).toBe(0);
    expect(await db.rpc(adult, 'claim_seat', [CAFE, 0])).toBe(0);
    const seen = await db.rows<{ user_id: string }>(teen, 'room_seat_map', [CAFE]);
    expect(seen.map((s) => s.user_id)).toEqual([teen]);
  });
});

describe('pause and resume', () => {
  it('only the host controls the timer in a private room', async () => {
    const { host, room, others } = await roomWith(1);
    await rejects(db.rec(others[0], 'start_room_timer', [room, 25, 5, 1]), /only the host/);
    await db.rec(host, 'start_room_timer', [room, 25, 5, 1]);
    await rejects(db.rec(others[0], 'pause_room_timer', [room]), /only the host/);
    const p = await db.rec<{ paused_at: string | null }>(host, 'pause_room_timer', [room]);
    expect(p.paused_at).toBeTruthy();
    await rejects(db.rec(others[0], 'resume_room_timer', [room]), /only the host/);
  });

  it('paused time is left out of the phase and is never credited', async () => {
    const { host, room, others } = await roomWith(1);
    const [b] = others;
    const s = await db.rec<{ id: string }>(host, 'start_room_timer', [room, 25, 5, 1]);
    await db.rpc(b, 'room_heartbeat', [room, 'focusing']);
    // started 10 min ago, paused for the last 8 of them
    await db.admin(`update study_room_sessions set started_at = now() - interval '10 minutes', paused_at = now() - interval '8 minutes' where id = $1`, [s.id]);
    await db.admin(`update room_attendance set last_seen = now() - interval '60 seconds' where session_id = $1`, [s.id]);
    const hb = await db.rpc<{ focus_seconds: number; phase: string }>(b, 'room_heartbeat', [room, 'focusing']);
    expect(hb.phase).toBe('paused');
    expect(hb.focus_seconds).toBe(0);
    const r = await db.rec<{ paused_at: string | null; paused_sec: number }>(host, 'resume_room_timer', [room]);
    expect(r.paused_at).toBeNull();
    expect(r.paused_sec).toBeGreaterThanOrEqual(479);
    // 2 minutes of real focus elapsed, so 23 minutes remain in the focus phase
    const el = await db.admin<{ m: number }>(`select room_elapsed_min(s, now()) as m from study_room_sessions s where id = $1`, [s.id]);
    expect(Number(el[0].m)).toBeGreaterThan(1.9);
    expect(Number(el[0].m)).toBeLessThan(2.1);
  });

  it('a paused session stays live, and a forgotten pause ends after 2 hours', async () => {
    const { host, room } = await roomWith(0);
    const s = await db.rec<{ id: string }>(host, 'start_room_timer', [room, 25, 5, 1]);
    await db.admin(`update study_room_sessions set started_at = now() - interval '90 minutes', paused_at = now() - interval '70 minutes' where id = $1`, [s.id]);
    const again = await db.rec<{ id: string }>(host, 'start_room_timer', [room, 25, 5, 1]);
    expect(again.id).toBe(s.id);
    await db.admin(`update study_room_sessions set paused_at = now() - interval '3 hours' where id = $1`, [s.id]);
    const fresh = await db.rec<{ id: string }>(host, 'start_room_timer', [room, 25, 5, 1]);
    expect(fresh.id).not.toBe(s.id);
  });
});

describe('room settings and open rooms', () => {
  it('stores subject, access and capacity, and filters the subject', async () => {
    const host = await db.user();
    const room = await db.rpc<string>(host, 'create_study_room', ['Bio', 'cafe', 50, 10, 'Biology', 'friends', 20, 'rain']);
    const r = (await db.admin<{ subject: string; access: string; max_members: number; ambience: string }>(`select * from study_rooms where id = $1`, [room]))[0];
    expect(r).toMatchObject({ subject: 'Biology', access: 'friends', max_members: 12, ambience: 'rain' });
    await rejects(db.rpc(host, 'update_room', [room, null, null, null, null, null, 'call me 555-123-4567', null, null, null]), /content not allowed/);
    await rejects(db.rpc(host, 'update_room', [room, null, null, null, null, null, null, 'everyone', null, null]), /access/);
  });

  it('friends-only rooms admit the host’s friends, public rooms admit the age group', async () => {
    const host = await db.user({ age: 'teen' });
    const friend = await db.user({ age: 'teen' });
    const stranger = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    await db.befriend(host, friend);
    const room = await db.rpc<string>(host, 'create_study_room', ['Friends', 'cafe', 25, 5, '', 'friends', 3, null]);
    const lobby = await db.rows<{ id: string; open_to_me: boolean }>(friend, 'room_lobby');
    expect(lobby.find((r) => r.id === room)?.open_to_me).toBe(true);
    expect((await db.rows<{ id: string }>(stranger, 'room_lobby')).some((r) => r.id === room)).toBe(false);
    await rejects(db.rpc(stranger, 'join_open_room', [room]), /not allowed/);
    expect(await db.rpc(friend, 'join_open_room', [room])).toBe(room);

    await db.rpc(host, 'update_room', [room, null, null, null, null, null, null, 'public', null, null]);
    expect(await db.rpc(stranger, 'join_open_room', [room])).toBe(room);
    await rejects(db.rpc(adult, 'join_open_room', [room]), /not allowed/);
    // capacity 3 is now reached
    const late = await db.user({ age: 'teen' });
    await rejects(db.rpc(late, 'join_open_room', [room]), /full/);
  });

  it('invite-only rooms stay closed', async () => {
    const host = await db.user();
    const friend = await db.user();
    await db.befriend(host, friend);
    const room = await db.rpc<string>(host, 'create_study_room', ['Closed', 'cafe', 25, 5]);
    await rejects(db.rpc(friend, 'join_open_room', [room]), /not allowed/);
  });
});

describe('shared café lighting (0019)', () => {
  it('only the host can pin the light, and only to known moods', async () => {
    const { host, room, others } = await roomWith(1);
    const get = async () => (await db.admin<{ lighting: string }>(`select lighting from study_rooms where id = $1`, [room]))[0].lighting;
    expect(await get()).toBe('auto');
    await db.rpc(host, 'set_room_lighting', [room, 'night']);
    expect(await get()).toBe('night');
    await rejects(db.rpc(others[0], 'set_room_lighting', [room, 'day']), /only the host/);
    await rejects(db.rpc(host, 'set_room_lighting', [room, 'disco']), /unknown lighting/);
    expect(await get()).toBe('night');
  });
});
