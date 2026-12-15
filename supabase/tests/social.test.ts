/**
 * Permission tests for friends, privacy, blocking, muting, reports, presence and private
 * messages (migration 0009). Every call runs as a signed-in user under RLS.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

describe('friend search and requests', () => {
  it('finds discoverable people by prefix and others only by exact username', async () => {
    const me = await db.user({ username: 'searcher' });
    const open = await db.user({ username: 'maple_open' });
    const hidden = await db.user({ username: 'maple_hidden' });
    await db.admin(`update profiles set discoverable = true where id = $1`, [open]);
    let r = await db.rows<{ username: string }>(me, 'search_users', ['maple']);
    expect(r.map((x) => x.username)).toEqual(['maple_open']);
    r = await db.rows<{ username: string }>(me, 'search_users', ['maple_hidden']);
    expect(r.map((x) => x.username)).toEqual(['maple_hidden']);
    await db.admin(`update profiles set friend_requests = 'nobody' where id = $1`, [hidden]);
    r = await db.rows(me, 'search_users', ['maple_hidden']);
    expect(r).toHaveLength(0);
  });

  it('never lets teens and adults find or befriend each other', async () => {
    const teen = await db.user({ username: 'teen_tulip', age: 'teen' });
    const adult = await db.user({ username: 'adult_aster', age: 'adult' });
    expect(await db.rows(adult, 'search_users', ['teen_tulip'])).toHaveLength(0);
    expect(await db.rows(teen, 'search_users', ['adult_aster'])).toHaveLength(0);
    await rejects(db.rpc(adult, 'send_friend_request', [teen]), /age/);
    await rejects(db.rpc(teen, 'send_friend_request', [adult]), /age/);
  });

  it('keeps under-13s out of every social path', async () => {
    const kid = await db.user({ username: 'kid_clover', age: 'child' });
    const kid2 = await db.user({ username: 'kid_daisy', age: 'child' });
    expect(await db.rows(kid, 'search_users', ['kid_daisy'])).toHaveLength(0);
    await rejects(db.rpc(kid, 'send_friend_request', [kid2]), /age/);
  });

  it('accepts, declines with a cooldown, and auto-accepts crossed requests', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.rpc(a, 'send_friend_request', [b]);
    const [req] = await db.as<{ id: string }>(b, `select id from friend_requests where to_user = auth.uid() and status = 'pending'`);
    await db.rpc(b, 'respond_friend_request', [req.id, false]);
    await rejects(db.rpc(a, 'send_friend_request', [b]), /wait/);
    // b changes their mind and asks a; a asking back accepts it
    await db.rpc(b, 'send_friend_request', [a]);
    await db.rpc(a, 'send_friend_request', [b]);
    const f = await db.as(a, `select * from friendships where user_id = auth.uid()`);
    expect(f).toHaveLength(1);
    const n = await db.as<{ title: string }>(b, `select title from notifications where user_id = auth.uid() order by created_at desc`);
    expect(n[0].title).toMatch(/accepted/);
  });

  it('cannot respond to someone else’s request', async () => {
    const a = await db.user();
    const b = await db.user();
    const c = await db.user();
    await db.rpc(a, 'send_friend_request', [b]);
    const [req] = await db.admin<{ id: string }>(`select id from friend_requests where from_user = $1 and to_user = $2`, [a, b]);
    await rejects(db.rpc(c, 'respond_friend_request', [req.id, true]), /not found/);
  });

  it('rate limits requests', async () => {
    const spammer = await db.user();
    const targets = await Promise.all(Array.from({ length: 21 }, () => db.user()));
    for (const t of targets.slice(0, 20)) await db.rpc(spammer, 'send_friend_request', [t]);
    await rejects(db.rpc(spammer, 'send_friend_request', [targets[20]]), /rate/);
  });
});

describe('profiles and privacy', () => {
  it('shows strangers only the basics of a private profile, friends the rest', async () => {
    const owner = await db.user({ name: 'Owner' });
    const friend = await db.user();
    const stranger = await db.user();
    await db.admin(`update profiles set bio = 'I love tea' where id = $1`, [owner]);
    await db.befriend(owner, friend);
    const s = await db.rpc<Record<string, unknown>>(stranger, 'get_profile', [owner]);
    expect(s.display_name).toBe('Owner');
    expect(s.bio).toBeNull();
    expect(s.study_hours).toBeNull(); // hours studied replaced level (0025), same privacy
    const f = await db.rpc<Record<string, unknown>>(friend, 'get_profile', [owner]);
    expect(f.bio).toBe('I love tea');
    expect(f.study_hours).toBe(0);
    expect(f.relationship).toBe('friend');
    expect(JSON.stringify(f)).not.toMatch(/example\.test|email/);
  });

  it('hides a profile completely across age groups and blocks', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    expect(await db.rpc(adult, 'get_profile', [teen])).toBeNull();
    const a = await db.user();
    const b = await db.user();
    await db.rpc(a, 'block_user', [b]);
    expect(await db.rpc(b, 'get_profile', [a])).toBeNull();
    expect(await db.rpc(a, 'get_profile', [b])).toBeNull();
  });

  it('cannot read anyone’s private columns directly', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    await rejects(db.as(a, `select age_group from profiles where id = $1`, [b]), /permission denied/);
    await rejects(db.as(a, `select * from auth.users`), /permission denied/);
    // no update policy exists: direct writes silently match zero rows
    await db.as(a, `update profiles set role = 'admin' where id = auth.uid()`);
    expect((await db.admin<{ role: string }>(`select role from profiles where id = $1`, [a]))[0].role).toBe('member');
  });

  it('keeps internal age helpers private', async () => {
    const a = await db.user();
    await rejects(db.rpc(a, 'age_of', [a]), /permission denied/);
    await rejects(db.rpc(a, 'can_interact', [a, a]), /permission denied/);
    await rejects(db.rpc(a, 'notify', [a, 'system', 'x', null, null, null]), /permission denied/);
  });
});

describe('blocking and muting', () => {
  it('blocking removes the friendship and stops requests', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    await db.rpc(a, 'block_user', [b]);
    expect(await db.as(a, `select * from friendships where user_id = auth.uid()`)).toHaveLength(0);
    await rejects(db.rpc(b, 'send_friend_request', [a]), /blocked|not available/);
    await db.rpc(a, 'unblock_user', [b]);
    await db.rpc(b, 'send_friend_request', [a]);
  });

  it('muting hides posts and suppresses notifications without telling them', async () => {
    const a = await db.user();
    const b = await db.user();
    const [ch] = await db.admin<{ id: string }>(`select id from community_channels where slug = 'general'`);
    const post = await db.rpc<string>(b, 'create_post', [ch.id, 'Hello garden friends', null, 'post', null]);
    expect(await db.as(a, `select id from community_posts where id = $1`, [post])).toHaveLength(1);
    await db.rpc(a, 'mute_user', [b, true]);
    expect(await db.as(a, `select id from community_posts where id = $1`, [post])).toHaveLength(0);
    await db.rpc(b, 'send_friend_request', [a]);
    expect(await db.as(a, `select * from notifications where user_id = auth.uid() and actor = $1`, [b])).toHaveLength(0);
    // b can't see that they were muted
    expect(await db.as(b, `select * from muted_users`)).toHaveLength(0);
  });
});

describe('presence', () => {
  it('honours everyone / friends / nobody', async () => {
    const owner = await db.user();
    const friend = await db.user();
    const stranger = await db.user();
    await db.befriend(owner, friend);
    await db.rpc(owner, 'update_my_profile', [{ privacy: { onlineVisibility: 'friends' } }]);
    await db.rpc(owner, 'heartbeat', ['focusing', null]);
    expect(await db.as(friend, `select status from user_presence where user_id = $1`, [owner])).toHaveLength(1);
    expect(await db.as(stranger, `select status from user_presence where user_id = $1`, [owner])).toHaveLength(0);
    await db.rpc(owner, 'update_my_profile', [{ privacy: { onlineVisibility: 'everyone' } }]);
    expect(await db.as(stranger, `select status from user_presence where user_id = $1`, [owner])).toHaveLength(1);
    const adult = await db.user({ age: 'adult' });
    expect(await db.as(adult, `select status from user_presence where user_id = $1`, [owner])).toHaveLength(0);
    await db.rpc(owner, 'update_my_profile', [{ privacy: { onlineVisibility: 'nobody' } }]);
    expect(await db.as(friend, `select status from user_presence where user_id = $1`, [owner])).toHaveLength(0);
  });

  it('cannot write presence rows directly', async () => {
    const a = await db.user();
    await rejects(db.as(a, `insert into user_presence (user_id) values (auth.uid())`), /permission denied/);
  });
});

describe('private messages', () => {
  it('only friends who allow messages can talk', async () => {
    const a = await db.user();
    const b = await db.user();
    await rejects(db.rpc(a, 'open_direct_conversation', [b]), /only between friends/);
    await db.befriend(a, b);
    const c = await db.rpc<string>(a, 'open_direct_conversation', [b]);
    expect(await db.rpc(b, 'open_direct_conversation', [a])).toBe(c);
    await db.rpc(a, 'send_message', [c, 'Want to study at 4?', 'm1']);
    const rows = await db.as<{ body: string }>(b, `select body from messages where conversation_id = $1`, [c]);
    expect(rows.map((r) => r.body)).toEqual(['Want to study at 4?']);
    const list = await db.rows<{ unread: number }>(b, 'list_conversations');
    expect(list[0].unread).toBe(1);
    await db.rpc(b, 'mark_conversation_read', [c]);
    expect((await db.rows<{ unread: number }>(b, 'list_conversations'))[0].unread).toBe(0);
    await db.rpc(b, 'update_my_profile', [{ privacy: { messages: 'nobody' } }]);
    await rejects(db.rpc(a, 'send_message', [c, 'hello?', 'm2']), /only between friends/);
  });

  it('outsiders can neither read nor post', async () => {
    const a = await db.user();
    const b = await db.user();
    const eve = await db.user();
    await db.befriend(a, b);
    const c = await db.rpc<string>(a, 'open_direct_conversation', [b]);
    await db.rpc(a, 'send_message', [c, 'secret plans for the garden', 'x1']);
    expect(await db.as(eve, `select * from messages where conversation_id = $1`, [c])).toHaveLength(0);
    expect(await db.as(eve, `select * from conversations where id = $1`, [c])).toHaveLength(0);
    await rejects(db.rpc(eve, 'send_message', [c, 'hi', 'e1']), /not allowed/);
    await rejects(db.as(eve, `insert into messages (conversation_id, sender, client_id, body) values ($1, auth.uid(), 'z', 'hi')`, [c]), /permission denied/);
  });

  it('there is no adult–minor path even if a friendship already existed', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'teen' });
    await db.befriend(teen, adult);
    const c = await db.rpc<string>(teen, 'open_direct_conversation', [adult]);
    await db.admin(`update profiles set age_group = 'adult' where id = $1`, [adult]);
    await rejects(db.rpc(adult, 'send_message', [c, 'hi', 'a1']), /only between friends/);
    await rejects(db.rpc(adult, 'open_direct_conversation', [teen]), /only between friends/);
  });

  it('blocks contact details, is idempotent and rate limited', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    const c = await db.rpc<string>(a, 'open_direct_conversation', [b]);
    await rejects(db.rpc(a, 'send_message', [c, 'add me on snapchat', 's1']), /content/);
    await rejects(db.rpc(a, 'send_message', [c, 'mail me: me@example.com', 's2']), /content/);
    const m1 = await db.rec<{ id: string }>(a, 'send_message', [c, 'one', 'same']);
    const m2 = await db.rec<{ id: string }>(a, 'send_message', [c, 'one', 'same']);
    expect(m2).toEqual(m1);
    for (let i = 0; i < 7; i++) await db.rpc(a, 'send_message', [c, `msg ${i}`, `r${i}`]);
    await rejects(db.rpc(a, 'send_message', [c, 'one too many', 'r9']), /rate/);
  });

  it('suspended people cannot message', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    const c = await db.rpc<string>(a, 'open_direct_conversation', [b]);
    await db.admin(`update profiles set community_suspended_until = now() + interval '1 day' where id = $1`, [a]);
    await rejects(db.rpc(a, 'send_message', [c, 'hi', 'q1']), /paused|only between/);
  });
});

describe('reports and moderation', () => {
  it('three reporters hide a message; only moderators see the queue', async () => {
    const a = await db.user();
    const b = await db.user();
    await db.befriend(a, b);
    const c = await db.rpc<string>(a, 'open_direct_conversation', [b]);
    const m = await db.rec<{ id: string }>(a, 'send_message', [c, 'rude words here', 'rp1']);
    await db.rpc(b, 'submit_report', ['message', m.id, null, 'harassment', '']);
    const outsider = await db.user();
    await rejects(db.rpc(outsider, 'submit_report', ['message', m.id, null, 'spam', '']), /not found/);
    await rejects(db.rows(b, 'moderation_queue'), /moderators only/);
    const mod = await db.user();
    await db.admin(`update profiles set role = 'moderator' where id = $1`, [mod]);
    const q = await db.rows<{ target_user: string; content: string; report_id: string }>(mod, 'moderation_queue');
    const item = q.find((x) => x.content === 'rude words here')!;
    expect(item.target_user).toBe(a);
    await db.rpc(mod, 'moderate', [item.report_id, 'hide_message', m.id, 'kindness reminder']);
    expect(await db.as(b, `select * from messages where id = $1`, [m.id])).toHaveLength(0);
    await db.rpc(mod, 'moderate', [null, 'suspend_user_1d', a, '']);
    await rejects(db.rpc(a, 'send_message', [c, 'still here', 'rp2']), /paused|only between/);
  });

  it('members cannot moderate', async () => {
    const a = await db.user();
    await rejects(db.rpc(a, 'moderate', [null, 'suspend_user', a, '']), /moderators only/);
  });
});
