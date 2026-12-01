/** Community feed, replies and showcases (migration 0011). */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
let general: string;
beforeAll(async () => {
  db = await createDb();
  general = (await db.admin<{ id: string }>(`select id from community_channels where slug = 'general'`))[0].id;
});

describe('feed', () => {
  it('paginates newest first with a cursor', async () => {
    const a = await db.user();
    const reader = await db.user();
    for (let i = 0; i < 4; i++) {
      await db.rpc(a, 'create_post', [general, `Feed post number ${i}`, null, 'post', null]);
      await db.admin(`update community_posts set created_at = now() - make_interval(mins => $2) where author = $1 and body = $3`, [a, 10 - i, `Feed post number ${i}`]);
    }
    const p1 = await db.rows<{ body: string; created_at: string }>(reader, 'feed_posts', [null, 'all', null, 2, null, null]);
    expect(p1.map((p) => p.body)).toEqual(['Feed post number 3', 'Feed post number 2']);
    const p2 = await db.rows<{ body: string }>(reader, 'feed_posts', [null, 'all', p1[1].created_at, 2, null, null]);
    expect(p2.map((p) => p.body)).toEqual(['Feed post number 1', 'Feed post number 0']);
  });

  it('keeps teen and adult communities apart', async () => {
    const teen = await db.user({ age: 'teen' });
    const adult = await db.user({ age: 'adult' });
    const post = await db.rpc<string>(adult, 'create_post', [general, 'Adults only chatter', null, 'post', null]);
    expect(await db.as(teen, `select id from community_posts where id = $1`, [post])).toHaveLength(0);
    const feed = await db.rows<{ id: string }>(teen, 'feed_posts', [null, 'all', null, 50, null, null]);
    expect(feed.map((p) => p.id)).not.toContain(post);
    await rejects(db.rpc(teen, 'create_post', [general, 'sneaky reply', post, 'post', null]), /invalid thread/);
  });

  it('counts replies, notifies the author and filters by friends', async () => {
    const author = await db.user();
    const friend = await db.user();
    const other = await db.user();
    await db.befriend(author, friend);
    const post = await db.rpc<string>(author, 'create_post', [general, 'What do you read before bed?', null, 'post', null]);
    await db.rpc(friend, 'create_post', [general, 'Poetry, always', post, 'post', null]);
    await db.rpc(other, 'create_post', [general, 'Comics!', post, 'post', null]);
    const [row] = (await db.rows<{ id: string; reply_count: number }>(friend, 'feed_posts', [general, 'all', null, 50, null, null])).filter((p) => p.id === post);
    expect(row.reply_count).toBe(2);
    const n = await db.as<{ title: string }>(author, `select title from notifications where user_id = auth.uid() and type = 'community'`);
    expect(n.length).toBeGreaterThanOrEqual(2);
    const friendsFeed = await db.rows<{ author: string }>(friend, 'feed_posts', [null, 'friends', null, 50, null, null]);
    expect(friendsFeed.every((p) => p.author === author || p.author === friend)).toBe(true);
    const replies = await db.rows<{ body: string }>(author, 'feed_posts', [general, 'all', null, 50, null, post]);
    expect(replies.map((r) => r.body)).toEqual(['Poetry, always', 'Comics!']);
  });

  it('rejects contact details and suspended authors', async () => {
    const a = await db.user();
    await rejects(db.rpc(a, 'create_post', [general, 'dm me on discord', null, 'post', null]), /content/);
    await db.admin(`update profiles set community_suspended_until = now() + interval '1 day' where id = $1`, [a]);
    await rejects(db.rpc(a, 'create_post', [general, 'hello again', null, 'post', null]), /paused/);
  });

  it('attached houses are the server copy, not the client payload', async () => {
    const a = await db.user();
    const fake = { house: { floors: { '0:0,0': { m: 'gold-floor' } } } };
    const id = await db.rpc<string>(a, 'create_post', [general, 'My house!', null, 'showcase', fake]);
    const [row] = await db.admin<{ attachment: { house: unknown } }>(`select attachment from community_posts where id = $1`, [id]);
    const [real] = await db.admin<{ layout: unknown }>(`select layout from user_houses where user_id = $1`, [a]);
    expect(row.attachment.house).toEqual(real.layout);
  });
});

describe('showcases', () => {
  it('lists real opted-in houses within the age group', async () => {
    const owner = await db.user({ name: 'Builder' });
    const viewer = await db.user();
    const adult = await db.user({ age: 'adult' });
    await db.rpc(owner, 'publish_house_share', [{}, 'Seaside cottage']);
    const list = await db.rows<{ user_id: string; title: string; layout: unknown }>(viewer, 'list_showcase', ['newest', 0, false]);
    const mine = list.find((x) => x.user_id === owner)!;
    expect(mine.title).toBe('Seaside cottage');
    const [real] = await db.admin<{ layout: unknown }>(`select layout from user_houses where user_id = $1`, [owner]);
    expect(mine.layout).toEqual(real.layout);
    expect((await db.rows<{ user_id: string }>(adult, 'list_showcase', ['newest', 0, false])).map((x) => x.user_id)).not.toContain(owner);
    await db.rpc(viewer, 'react_to_house', [owner, 'cozy']);
    await rejects(db.rpc(adult, 'react_to_house', [owner, 'cozy']), /not visible/);
    await rejects(db.rpc(owner, 'react_to_house', [owner, 'cozy']), /own house/);
  });
});
