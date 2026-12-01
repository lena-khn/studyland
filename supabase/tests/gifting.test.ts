/**
 * Transfer logic (migration 0012): point and item gifts must be atomic, idempotent, limited,
 * friends-only, never negative and kept out of study statistics.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Age, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

async function points(u: string) {
  return (await db.admin<{ points: number }>(`select points from coin_wallets where user_id = $1`, [u]))[0].points;
}
async function qty(u: string, item: string) {
  return (await db.admin<{ q: number }>(`select coalesce(sum(quantity_owned), 0)::int q from user_inventory where user_id = $1 and item_id = $2`, [u, item]))[0].q;
}
/** Two established friends: accounts 10 days old, friends for 2 days, sender at level 3 with 400 points. */
async function pair(age: Age = 'teen') {
  const a = await db.user({ age });
  const b = await db.user({ age });
  await db.befriend(a, b);
  await db.admin(`update profiles set created_at = now() - interval '10 days' where id in ($1, $2)`, [a, b]);
  await db.admin(`update friendships set created_at = now() - interval '2 days' where user_id in ($1, $2)`, [a, b]);
  await db.admin(`update coin_wallets set points = 400, xp = 400 where user_id in ($1, $2)`, [a, b]);
  return { a, b };
}

describe('point gifts', () => {
  it('moves points atomically and records separate gift kinds without XP', async () => {
    const { a, b } = await pair();
    const xpBefore = (await db.admin<{ xp: number }>(`select xp from coin_wallets where user_id = $1`, [b]))[0].xp;
    await db.rpc(a, 'gift_points', [b, 40, randomUUID(), 'Good luck on your exam']);
    expect(await points(a)).toBe(360);
    expect(await points(b)).toBe(440);
    const kinds = await db.admin<{ kind: string; points: number }>(`select kind, points from coin_transactions where idempotency_key like 'gift:%' and user_id in ($1, $2) order by points`, [a, b]);
    expect(kinds).toEqual([{ kind: 'gift-sent', points: -40 }, { kind: 'gift-received', points: 40 }]);
    expect((await db.admin<{ xp: number }>(`select xp from coin_wallets where user_id = $1`, [b]))[0].xp).toBe(xpBefore);
    // weekly ranking only counts study kinds
    await db.admin(`update profiles set ranking_opt_in = true where id = $1`, [b]);
    const rank = await db.rows<{ user_id: string }>(b, 'weekly_balanced_ranking');
    expect(rank.map((r) => r.user_id)).not.toContain(b);
  });

  it('is idempotent: a retried request never gifts twice', async () => {
    const { a, b } = await pair();
    const req = randomUUID();
    await db.rpc(a, 'gift_points', [b, 25, req, '']);
    const again = await db.rpc<{ duplicate: boolean }>(a, 'gift_points', [b, 25, req, '']);
    expect(again.duplicate).toBe(true);
    expect(await points(a)).toBe(375);
    expect(await points(b)).toBe(425);
    // someone else can't reuse my request id
    const { a: c } = await pair();
    await rejects(db.rpc(c, 'gift_points', [b, 25, req, '']), /invalid request/);
  });

  it('never goes negative and refuses out-of-range amounts', async () => {
    const { a, b } = await pair();
    await db.admin(`update coin_wallets set points = 20 where user_id = $1`, [a]);
    await rejects(db.rpc(a, 'gift_points', [b, 50, randomUUID(), '']), /insufficient/);
    await rejects(db.rpc(a, 'gift_points', [b, 1, randomUUID(), '']), /between/);
    await rejects(db.rpc(a, 'gift_points', [b, 101, randomUUID(), '']), /between/);
    await rejects(db.rpc(a, 'gift_points', [b, -10, randomUUID(), '']), /between/);
    expect(await points(a)).toBe(20);
    await rejects(db.as(a, `update coin_wallets set points = 99999`), /permission denied|policy/);
  });

  it('enforces daily, per-friend and receiving limits', async () => {
    const { a, b } = await pair();
    await db.rpc(a, 'gift_points', [b, 100, randomUUID(), '']);
    await rejects(db.rpc(a, 'gift_points', [b, 5, randomUUID(), '']), /this friend/);
    const c = await db.user();
    await db.befriend(a, c);
    await db.admin(`update profiles set created_at = now() - interval '10 days' where id = $1`, [c]);
    await db.admin(`update friendships set created_at = now() - interval '2 days' where (user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1)`, [a, c]);
    await db.rpc(a, 'gift_points', [c, 50, randomUUID(), '']);
    await rejects(db.rpc(a, 'gift_points', [c, 5, randomUUID(), '']), /daily gifting limit/);
    const allowance = await db.rpc<{ points_left: number }>(a, 'my_gift_allowance');
    expect(allowance.points_left).toBe(0);
  });

  it('blocks relaying received gifts to another account', async () => {
    const { a, b } = await pair();
    await db.admin(`update coin_wallets set points = 0 where user_id = $1`, [b]);
    await db.rpc(a, 'gift_points', [b, 60, randomUUID(), '']);
    const c = await db.user();
    await db.befriend(b, c);
    await db.admin(`update profiles set created_at = now() - interval '10 days' where id = $1`, [c]);
    await db.admin(`update friendships set created_at = now() - interval '2 days' where (user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1)`, [b, c]);
    await rejects(db.rpc(b, 'gift_points', [c, 30, randomUUID(), '']), /earned yourself/);
  });

  it('refuses strangers, new friends, new accounts, low levels, blocks and other age groups', async () => {
    const { a, b } = await pair();
    const stranger = await db.user();
    await rejects(db.rpc(a, 'gift_points', [stranger, 10, randomUUID(), '']), /only between friends/);
    await rejects(db.rpc(a, 'gift_points', [a, 10, randomUUID(), '']), /yourself/);
    await db.admin(`update friendships set created_at = now() where user_id in ($1, $2)`, [a, b]);
    await rejects(db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']), /friends for a day/);
    await db.admin(`update friendships set created_at = now() - interval '2 days' where user_id in ($1, $2)`, [a, b]);
    await db.admin(`update profiles set created_at = now() where id = $1`, [b]);
    await rejects(db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']), /few days/);
    await db.admin(`update profiles set created_at = now() - interval '10 days' where id = $1`, [b]);
    await db.admin(`update coin_wallets set xp = 0 where user_id = $1`, [a]);
    await rejects(db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']), /level 2/);
    await db.admin(`update coin_wallets set xp = 400 where user_id = $1`, [a]);
    await db.rpc(b, 'update_my_profile', [{ privacy: { gifts: 'nobody' } }]);
    await rejects(db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']), /isn’t accepting/);
    await db.rpc(b, 'update_my_profile', [{ privacy: { gifts: 'friends' } }]);
    await db.admin(`update profiles set age_group = 'adult' where id = $1`, [b]);
    await rejects(db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']), /only between friends/);
    expect(await points(a)).toBe(400);
  });
});

describe('item gifts and wishlists', () => {
  it('gives only unplaced items and fulfils the wishlist', async () => {
    const { a, b } = await pair();
    await db.admin(`insert into user_inventory (user_id, item_id, quantity_owned) values ($1, 'loveseat', 2)`, [a]);
    await db.admin(`update user_houses set layout = jsonb_set(layout, '{objects}', '[{"item":"loveseat","x":1,"y":1,"level":0}]') where user_id = $1`, [a]);
    await db.rpc(b, 'set_wishlist_item', ['loveseat', true]);
    const wl = await db.rows<{ item_id: string }>(a, 'get_wishlist', [b]);
    expect(wl.map((w) => w.item_id)).toEqual(['loveseat']);
    await rejects(db.rpc(a, 'gift_item', [b, 'loveseat', 2, randomUUID(), '']), /not placed/);
    await db.rpc(a, 'gift_item', [b, 'loveseat', 1, randomUUID(), 'For your reading nook']);
    expect(await qty(a, 'loveseat')).toBe(1);
    expect(await qty(b, 'loveseat')).toBe(1);
    expect(await db.rows(b, 'get_wishlist', [b])).toHaveLength(0);
    // strangers can't peek at wishlists
    const stranger = await db.user();
    await rejects(db.rows(stranger, 'get_wishlist', [b]), /shared with friends/);
  });

  it('refuses upgrades, paint and companions, and items you don’t own', async () => {
    const { a, b } = await pair();
    await rejects(db.rpc(a, 'gift_item', [b, 'paint-cream', 1, randomUUID(), '']), /can’t be gifted/);
    await rejects(db.rpc(a, 'gift_item', [b, 'companion-dog', 1, randomUUID(), '']), /can’t be gifted/);
    await rejects(db.rpc(a, 'gift_item', [b, 'loveseat', 1, randomUUID(), '']), /insufficient items/);
    await rejects(db.rpc(b, 'set_wishlist_item', ['companion-fox', true]), /can’t be gifted/);
  });

  it('is idempotent and limited per day', async () => {
    const { a, b } = await pair();
    await db.admin(`insert into user_inventory (user_id, item_id, quantity_owned) values ($1, 'stepping-stones', 20)`, [a]);
    const req = randomUUID();
    await db.rpc(a, 'gift_item', [b, 'stepping-stones', 5, req, '']);
    await db.rpc(a, 'gift_item', [b, 'stepping-stones', 5, req, '']);
    expect(await qty(b, 'stepping-stones')).toBe(5);
    await db.rpc(a, 'gift_item', [b, 'stepping-stones', 5, randomUUID(), '']);
    await rejects(db.rpc(a, 'gift_item', [b, 'stepping-stones', 1, randomUUID(), '']), /all the item gifts/);
    expect(await qty(a, 'stepping-stones')).toBe(10);
    expect(await qty(b, 'stepping-stones')).toBe(10);
  });

  it('gift history is private to sender and recipient', async () => {
    const { a, b } = await pair();
    await db.rpc(a, 'gift_points', [b, 10, randomUUID(), '']);
    const eve = await db.user();
    expect(await db.as(eve, `select * from gifts where sender = $1`, [a])).toHaveLength(0);
    expect((await db.rows(b, 'list_my_gifts')).length).toBeGreaterThan(0);
    await rejects(db.as(a, `insert into gifts (id, sender, recipient, kind, points) values (gen_random_uuid(), $1, $2, 'points', 99)`, [b, a]), /permission denied/);
  });
});
