/** Clubs, building projects, events and live-town presence rules (migration 0013). */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

async function points(u: string) {
  return (await db.admin<{ points: number }>(`select points from coin_wallets where user_id = $1`, [u]))[0].points;
}

describe('clubs', () => {
  it('open clubs are joinable in the same age group only', async () => {
    const host = await db.user();
    const teen = await db.user();
    const adult = await db.user({ age: 'adult' });
    const club = await db.rpc<string>(host, 'create_club', ['Night Owls', 'Late study crew', 'moon', 'lav', 'open']);
    await db.rpc(teen, 'join_club', [club]);
    await rejects(db.rpc(adult, 'join_club', [club]), /not available/);
    expect((await db.rows<{ id: string }>(adult, 'list_clubs', [null, false])).map((c) => c.id)).not.toContain(club);
    const roster = await db.rows<{ user_id: string }>(teen, 'club_roster', [club]);
    expect(roster.map((r) => r.user_id).sort()).toEqual([host, teen].sort());
  });

  it('invite-only clubs need an invite from a friend', async () => {
    const host = await db.user();
    const friend = await db.user();
    const stranger = await db.user();
    await db.befriend(host, friend);
    const club = await db.rpc<string>(host, 'create_club', ['Secret Garden', '', 'sprout', 'mint', 'invite']);
    await rejects(db.rpc(stranger, 'join_club', [club]), /invite-only/);
    expect((await db.rows<{ id: string }>(stranger, 'list_clubs', [null, false])).map((c) => c.id)).not.toContain(club);
    await rejects(db.rpc(host, 'invite_to_club', [club, stranger]), /only invite friends/);
    await db.rpc(host, 'invite_to_club', [club, friend]);
    await db.rpc(friend, 'join_club', [club]);
    expect(await db.rpc(friend, 'is_club_member', [club])).toBe(true);
  });

  it('club chat is for members only and roles are enforced', async () => {
    const host = await db.user();
    const member = await db.user();
    const outsider = await db.user();
    const club = await db.rpc<string>(host, 'create_club', ['Chemistry Cats', '', 'flask', 'pink', 'open']);
    await db.rpc(member, 'join_club', [club]);
    const chat = await db.rpc<string>(member, 'open_club_chat', [club]);
    await db.rpc(member, 'send_message', [chat, 'Hello club!', 'k1']);
    expect(await db.as(host, `select * from messages where conversation_id = $1`, [chat])).toHaveLength(1);
    expect(await db.as(outsider, `select * from messages where conversation_id = $1`, [chat])).toHaveLength(0);
    await rejects(db.rpc(member, 'manage_club_member', [club, host, 'remove']), /only club hosts/);
    await db.rpc(host, 'manage_club_member', [club, member, 'remove']);
    await rejects(db.rpc(member, 'send_message', [chat, 'still here?', 'k2']), /not allowed/);
  });

  it('a host leaving hands the club to the next member', async () => {
    const host = await db.user();
    const m = await db.user();
    const club = await db.rpc<string>(host, 'create_club', ['Hand Off Club', '', 'book', 'sky', 'open']);
    await db.rpc(m, 'join_club', [club]);
    await db.rpc(host, 'leave_club', [club]);
    expect((await db.admin<{ owner: string }>(`select owner from clubs where id = $1`, [club]))[0].owner).toBe(m);
  });
});

describe('collaborative building projects', () => {
  it('members chip in points atomically, only what is needed, idempotently', async () => {
    const host = await db.user();
    const m = await db.user();
    const club = await db.rpc<string>(host, 'create_club', ['Builders', '', 'palette', 'peach', 'open']);
    await db.rpc(m, 'join_club', [club]);
    await rejects(db.rpc(m, 'start_club_project', [club, 'gazebo', 'Our gazebo']), /only club hosts/);
    const pid = await db.rpc<string>(host, 'start_club_project', [club, 'flower-garden', 'Spring beds']);
    await rejects(db.rpc(host, 'start_club_project', [club, 'gazebo', 'Two at once']), /finish the current/);
    await db.admin(`update coin_wallets set points = 1000 where user_id in ($1, $2)`, [host, m]);
    await db.admin(`update club_projects set progress = 280 where id = $1`, [pid]);
    const req = randomUUID();
    const r = await db.rpc<{ taken: number; completed: boolean }>(m, 'contribute_to_project', [pid, 50, req]);
    expect(r.taken).toBe(20);
    expect(r.completed).toBe(true);
    expect(await points(m)).toBe(980);
    await db.rpc(m, 'contribute_to_project', [pid, 50, req]);
    expect(await points(m)).toBe(980);
    await rejects(db.rpc(m, 'contribute_to_project', [pid, 10, randomUUID()]), /already finished/);
    const n = await db.as(host, `select * from notifications where user_id = auth.uid() and title like '%finished building%'`);
    expect(n).toHaveLength(1);
  });

  it('caps daily contributions and refuses outsiders and overdrafts', async () => {
    const host = await db.user();
    const outsider = await db.user();
    const club = await db.rpc<string>(host, 'create_club', ['Cappers', '', 'star', 'butter', 'open']);
    const pid = await db.rpc<string>(host, 'start_club_project', [club, 'lighthouse', '']);
    await rejects(db.rpc(outsider, 'contribute_to_project', [pid, 10, randomUUID()]), /not a member/);
    await db.admin(`update coin_wallets set points = 30 where user_id = $1`, [host]);
    await rejects(db.rpc(host, 'contribute_to_project', [pid, 50, randomUUID()]), /insufficient/);
    await db.admin(`update coin_wallets set points = 1000 where user_id = $1`, [host]);
    await db.rpc(host, 'contribute_to_project', [pid, 50, randomUUID()]);
    await db.rpc(host, 'contribute_to_project', [pid, 50, randomUUID()]);
    await rejects(db.rpc(host, 'contribute_to_project', [pid, 5, randomUUID()]), /100 points a day/);
    const kinds = await db.admin<{ kind: string }>(`select distinct kind from coin_transactions where user_id = $1 and points < 0`, [host]);
    expect(kinds.map((k) => k.kind)).toEqual(['project']);
  });
});

describe('events', () => {
  it('only moderators create community events; progress uses verified focus minutes', async () => {
    const member = await db.user();
    const mod = await db.user();
    await db.admin(`update profiles set role = 'moderator' where id = $1`, [mod]);
    const start = new Date(Date.now() - 3600_000).toISOString();
    const end = new Date(Date.now() + 3600_000).toISOString();
    await rejects(db.rpc(member, 'create_event', ['Sneaky event', '', 'study-marathon', start, end, 100, null]), /only moderators/);
    const ev = await db.rpc<string>(mod, 'create_event', ['Sunday Marathon', 'Study together all day', 'study-marathon', start, end, 600, null]);
    await db.rpc(member, 'join_event', [ev, true]);
    await db.admin(
      `insert into focus_sessions (user_id, client_id, mode, started_at, completed_at, minutes, rewarded) values ($1, 'ev1', 'focus', now() - interval '40 minutes', now() - interval '10 minutes', 30, true)`,
      [member],
    );
    const [e] = (await db.rows<{ id: string; minutes: number; my_minutes: number; live: boolean; joined: boolean }>(member, 'list_events', [null])).filter((x) => x.id === ev);
    expect(e.live).toBe(true);
    expect(e.joined).toBe(true);
    expect(e.minutes).toBe(30);
    expect(e.my_minutes).toBe(30);
    const adult = await db.user({ age: 'adult' });
    expect((await db.rows<{ id: string }>(adult, 'list_events', [null])).map((x) => x.id)).not.toContain(ev);
    await rejects(db.rpc(adult, 'join_event', [ev, true]), /not available/);
  });

  it('club events are visible to club members only', async () => {
    const host = await db.user();
    const outsider = await db.user();
    const club = await db.rpc<string>(host, 'create_club', ['Event Club', '', 'music', 'sky', 'open']);
    const start = new Date(Date.now() + 3600_000).toISOString();
    const end = new Date(Date.now() + 7200_000).toISOString();
    const ev = await db.rpc<string>(host, 'create_event', ['Reading hour', '', 'reading-hour', start, end, 0, club]);
    expect((await db.rows<{ id: string }>(outsider, 'list_events', [null])).map((x) => x.id)).not.toContain(ev);
    await rejects(db.rpc(outsider, 'join_event', [ev, true]), /not available/);
  });
});

describe('live town presence rules', () => {
  it('only public-presence players may send on town and community topics', async () => {
    const u = await db.user();
    const [inst] = await db.rows<{ instance_id: string }>(u, 'join_town');
    const send = (topic: string) =>
      db.pg.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)`, [u, topic]);
        await tx.query(`set local role authenticated`);
        await tx.query(`insert into realtime.messages (topic, extension, event, payload) values ($1, 'presence', 'track', '{}')`, [topic]);
      });
    const read = (topic: string) =>
      db.pg.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)`, [u, topic]);
        await tx.query(`set local role authenticated`);
        return (await tx.query(`select count(*)::int n from realtime.messages where topic = $1`, [topic])).rows;
      });
    await rejects(send(`town:${inst.instance_id}`), /row-level security/);
    await rejects(send('community:teen'), /row-level security/);
    await db.rpc(u, 'update_my_profile', [{ privacy: { onlineVisibility: 'everyone' } }]);
    await send(`town:${inst.instance_id}`);
    await send('community:teen');
    // watching is allowed either way
    await db.rpc(u, 'update_my_profile', [{ privacy: { onlineVisibility: 'friends' } }]);
    expect((await read(`town:${inst.instance_id}`))[0]).toEqual({ n: 1 });
    await rejects(send('community:adult'), /row-level security/);
  });

  it('offline residents’ shared houses stay listed', async () => {
    const owner = await db.user();
    await db.admin(`update profiles set house_visibility = 'public', online_visibility = 'nobody' where id = $1`, [owner]);
    const [inst] = await db.rows<{ instance_id: string }>(owner, 'join_town');
    const visitor = await db.user();
    await db.rows(visitor, 'join_town');
    const homes = await db.rows<{ user_id: string; layout: unknown; visible: boolean }>(visitor, 'list_town_homes', [inst.instance_id]);
    const h = homes.find((x) => x.user_id === owner);
    expect(h?.visible).toBe(true);
    expect(h?.layout).toBeTruthy();
  });
});
