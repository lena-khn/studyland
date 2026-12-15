/** Study rooms (migration 0010): lobby, invites, age separation, synced timer, verified points. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const LIBRARY = '00000000-0000-4000-8000-000000000001';

async function points(u: string) {
  return (await db.admin<{ points: number }>(`select points from coin_wallets where user_id = $1`, [u]))[0].points;
}

describe('rooms and invitations', () => {
  it('friend invites stay inside the host’s age group', async () => {
    const host = await db.user();
    const friend = await db.user();
    const stranger = await db.user();
    await db.befriend(host, friend);
    const room = await db.rpc<string>(host, 'create_study_room', ['Night owls', 'library', 25, 5]);
    await rejects(db.rpc(host, 'invite_friend_to_room', [room, stranger]), /only invite friends/);
    await db.rpc(host, 'invite_friend_to_room', [room, friend]);
    const lobby = await db.rows<{ id: string; invited_by: string; mine: boolean }>(friend, 'room_lobby');
    const row = lobby.find((r) => r.id === room)!;
    expect(row.invited_by).toBeTruthy();
    expect(row.mine).toBe(false);
    expect(await db.rpc(friend, 'respond_room_invite', [room, true])).toBe(room);
    // a stranger cannot accept an invite they never got
    await rejects(db.rpc(stranger, 'respond_room_invite', [room, true]), /not found/);
  });

  it('share links refuse other age groups and blocked people', async () => {
    const host = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    const blocked = await db.user({ age: 'teen' });
    const room = await db.rpc<string>(host, 'create_study_room', ['Maths', 'cafe', 25, 5]);
    const token = await db.rpc<string>(host, 'create_room_invite', [room, 24, 5]);
    await rejects(db.rpc(adult, 'join_room_with_invite', [token]), /age/);
    await db.rpc(host, 'block_user', [blocked]);
    await rejects(db.rpc(blocked, 'join_room_with_invite', [token]), /invalid/);
    const ok = await db.user({ age: 'teen' });
    expect(await db.rpc(ok, 'join_room_with_invite', [token])).toBe(room);
  });

  it('only members see a private room, its people and its chat', async () => {
    const host = await db.user();
    const outsider = await db.user();
    const room = await db.rpc<string>(host, 'create_study_room', ['Quiet corner', 'forest', 25, 5]);
    expect(await db.as(outsider, `select * from study_rooms where id = $1`, [room])).toHaveLength(0);
    await rejects(db.rows(outsider, 'room_people', [room]), /not a member/);
    await rejects(db.rpc(outsider, 'open_room_chat', [room]), /not a member/);
    const chat = await db.rpc<string>(host, 'open_room_chat', [room]);
    await rejects(db.rpc(outsider, 'send_message', [chat, 'hi', 'c1']), /not allowed/);
    await db.rpc(host, 'send_message', [chat, 'Welcome!', 'c2']);
    expect(await db.as(outsider, `select * from messages where conversation_id = $1`, [chat])).toHaveLength(0);
  });

  it('public spaces have no chat and separate teens from adults', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    await db.rpc(teen, 'join_public_space', [LIBRARY]);
    await db.rpc(adult, 'join_public_space', [LIBRARY]);
    await db.rpc(teen, 'room_heartbeat', [LIBRARY, 'focusing']);
    await db.rpc(adult, 'room_heartbeat', [LIBRARY, 'focusing']);
    const seenByTeen = await db.rows<{ user_id: string }>(teen, 'room_people', [LIBRARY]);
    expect(seenByTeen.map((p) => p.user_id)).not.toContain(adult);
    const seenByAdult = await db.rows<{ user_id: string }>(adult, 'room_people', [LIBRARY]);
    expect(seenByAdult.map((p) => p.user_id)).not.toContain(teen);
    await rejects(db.rpc(teen, 'open_room_chat', [LIBRARY]), /chat is off/);
    expect(await db.rpc(teen, 'can_use_room_topic', [`room:${LIBRARY}:teen`])).toBe(true);
    expect(await db.rpc(teen, 'can_use_room_topic', [`room:${LIBRARY}:adult`])).toBe(false);
    expect(await db.rpc(adult, 'can_use_room_topic', [`room:${LIBRARY}:teen`])).toBe(false);
  });

  it('a host leaving hands the room on; the last one out removes it', async () => {
    const host = await db.user();
    const friend = await db.user();
    await db.befriend(host, friend);
    const room = await db.rpc<string>(host, 'create_study_room', ['Hand-off', 'cafe', 25, 5]);
    await db.rpc(host, 'invite_friend_to_room', [room, friend]);
    await db.rpc(friend, 'respond_room_invite', [room, true]);
    await db.rpc(host, 'leave_room', [room]);
    expect((await db.admin<{ owner: string }>(`select owner from study_rooms where id = $1`, [room]))[0].owner).toBe(friend);
    await db.rpc(friend, 'leave_room', [room]);
    expect(await db.admin(`select * from study_rooms where id = $1`, [room])).toHaveLength(0);
  });
});

describe('synced timer and verified points', () => {
  async function roomWithTwo() {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    const room = await db.rpc<string>(a, 'create_study_room', ['Together', 'library', 25, 5]);
    await db.rpc(a, 'invite_friend_to_room', [room, b]);
    await db.rpc(b, 'respond_room_invite', [room, true]);
    const s = await db.rec<{ id: string; duration_min: number }>(a, 'start_room_timer', [room, 25, 5, 2]);
    return { a, b, room, s };
  }

  it('computes duration from focus, break and cycles and keeps one live session', async () => {
    const { a, b, room, s } = await roomWithTwo();
    expect(s.duration_min).toBe(55);
    const again = await db.rec<{ id: string }>(b, 'start_room_timer', [room, 50, 10, 1]);
    expect(again.id).toBe(s.id);
    await rejects(db.rpc(b, 'end_room_session', [room]), /only the host/);
    await db.rpc(a, 'end_room_session', [room]);
  });

  it('credits only continuous presence during focus, then grants points once', async () => {
    const { a, b, s } = await roomWithTwo();
    const room = (await db.admin<{ room_id: string }>(`select room_id from study_room_sessions where id = $1`, [s.id]))[0].room_id;
    await db.rpc(a, 'room_heartbeat', [room, 'focusing']);
    await db.rpc(b, 'room_heartbeat', [room, 'focusing']);
    // the session began 5 minutes ago; the last heartbeat was 60 seconds ago: credited
    await db.admin(`update study_room_sessions set started_at = now() - interval '5 minutes' where id = $1`, [s.id]);
    await db.admin(`update room_attendance set last_seen = now() - interval '60 seconds' where session_id = $1`, [s.id]);
    const hb = await db.rpc<{ focus_seconds: number }>(a, 'room_heartbeat', [room, 'focusing']);
    expect(hb.focus_seconds).toBeGreaterThanOrEqual(59);
    expect(hb.focus_seconds).toBeLessThanOrEqual(61);
    // a 10-minute gap (tab closed) is not credited
    await db.admin(`update room_attendance set last_seen = now() - interval '10 minutes' where session_id = $1 and user_id = $2`, [s.id, a]);
    const hb2 = await db.rpc<{ focus_seconds: number }>(a, 'room_heartbeat', [room, 'focusing']);
    expect(hb2.focus_seconds).toBe(hb.focus_seconds);
    // under 10 verified minutes: no points, no penalty
    const before = await points(a);
    const early = await db.rpc<{ points: number }>(a, 'claim_room_reward', [s.id]);
    expect(early.points).toBe(0);
    expect(await points(a)).toBe(before);
    // a fresh session where both genuinely studied 20 minutes
    await db.admin(`update study_room_sessions set ended_at = now() where id = $1`, [s.id]);
    const s2 = await db.rec<{ id: string }>(a, 'start_room_timer', [room, 25, 5, 1]);
    await db.rpc(a, 'room_heartbeat', [room, 'focusing']);
    await db.rpc(b, 'room_heartbeat', [room, 'focusing']);
    await db.admin(`update room_attendance set focus_seconds = 1200 where session_id = $1`, [s2.id]);
    const r1 = await db.rpc<{ points: number }>(a, 'claim_room_reward', [s2.id]);
    expect(r1.points).toBe(10);
    const r2 = await db.rpc<{ points: number; already: boolean }>(a, 'claim_room_reward', [s2.id]);
    expect(r2.already).toBe(true);
    expect(await points(a)).toBe(before + 10);
    const summary = await db.rows<{ minutes: number; is_me: boolean }>(b, 'room_session_summary', [s2.id]);
    expect(summary).toHaveLength(2);
    expect(summary.every((x) => x.minutes === 20)).toBe(true);
  });

  it('studying alone in a room never earns together points', async () => {
    const a = await db.user();
    const room = await db.rpc<string>(a, 'create_study_room', ['Solo', 'library', 25, 5]);
    const s = await db.rec<{ id: string }>(a, 'start_room_timer', [room, 25, 5, 1]);
    await db.rpc(a, 'room_heartbeat', [room, 'focusing']);
    await db.admin(`update room_attendance set focus_seconds = 1500 where session_id = $1`, [s.id]);
    expect((await db.rpc<{ points: number }>(a, 'claim_room_reward', [s.id])).points).toBe(0);
  });

  it('attendance cannot be written directly', async () => {
    const { a, s } = await roomWithTwo();
    await rejects(db.as(a, `insert into room_attendance (session_id, user_id, focus_seconds) values ($1, auth.uid(), 9999)`, [s.id]), /permission denied/);
    await rejects(db.as(a, `update room_attendance set focus_seconds = 9999`), /permission denied/);
  });
});

describe('invite links and age groups (0027)', () => {
  const noAge = async () => {
    const u = await db.user({ age: 'adult' });
    await db.admin(`update public.profiles set age_group = null where id = $1`, [u]);
    return u;
  };
  it('a room opened before giving an age opens to adult friends once the host says they are one', async () => {
    const host = await noAge();
    const friend = await db.user({ age: 'adult' });
    const room = await db.rpc<string>(host, 'create_study_room', ['Mine', 'cafe', 25, 5]);
    const link = await db.rpc<string>(host, 'create_room_invite', [room, 24, 5]);
    await rejects(db.rpc(friend, 'join_room_with_invite', [link]), /different age group/);
    await db.rpc(host, 'update_my_profile', [JSON.stringify({ age_group: 'adult' })]);
    expect(await db.rpc<string>(friend, 'join_room_with_invite', [link])).toBe(room);
  });
  it('a room that already has teens in it never becomes an adult room', async () => {
    const host = await noAge();
    const teen = await db.user({ age: 'teen' });
    const room = await db.rpc<string>(host, 'create_study_room', ['Mixed', 'cafe', 25, 5]);
    await db.rpc(teen, 'join_room_with_invite', [await db.rpc<string>(host, 'create_room_invite', [room, 24, 5])]);
    await db.rpc(host, 'update_my_profile', [JSON.stringify({ age_group: 'adult' })]);
    const [r] = await db.admin<{ age_group: string }>(`select age_group from public.study_rooms where id = $1`, [room]);
    expect(r.age_group).toBe('teen');
  });
});
