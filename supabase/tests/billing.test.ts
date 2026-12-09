/** StudyLand Plus (migration 0020): entitlements are server-side, enforced, and never destructive. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'price_test_month' where id = 'plus-monthly'`);
  await db.admin(`update public.billing_plans set provider_price_id = 'price_test_year' where id = 'plus-yearly'`);
});

/** What the verified webhook does, as the service role. */
async function subscribe(u: string, opts: { status?: string; days?: number; price?: string; sub?: string; at?: string } = {}) {
  const end = new Date(Date.now() + (opts.days ?? 30) * 86400_000).toISOString();
  await db.admin(`set role service_role`);
  try {
    await db.admin(`select public.billing_upsert_subscription($1, $2, $3, $4, now(), $5, false, null, null, false, $6)`, [
      u,
      opts.sub ?? `sub_${u.slice(0, 8)}`,
      opts.price ?? 'price_test_month',
      opts.status ?? 'active',
      end,
      opts.at ?? new Date().toISOString(),
    ]);
  } finally {
    await db.admin(`reset role`);
  }
}

async function give(u: string, points: number) {
  await db.admin(`update public.coin_wallets set points = $2, xp = 10000 where user_id = $1`, [u, points]);
}

describe('entitlements', () => {
  it('new accounts are free; my_entitlements says so', async () => {
    const u = await db.user({ age: 'adult' });
    const e = await db.rpc<Record<string, unknown>>(u, 'my_entitlements');
    expect(e.plus).toBe(false);
    expect(e.plan).toBe('free');
    expect(e.lapsed).toBe(false);
    expect(e.can_checkout).toBe(true);
  });

  it('teens and children cannot start a checkout', async () => {
    const t = await db.user({ age: 'teen' });
    expect((await db.rpc<Record<string, unknown>>(t, 'my_entitlements')).can_checkout).toBe(false);
  });

  it('a client cannot write its own subscription or call the webhook function', async () => {
    const u = await db.user({ age: 'adult' });
    await rejects(
      db.as(u, `insert into public.subscriptions (user_id, provider_subscription_id, plan_id, status, current_period_end) values ($1, 'x', 'plus-monthly', 'active', now() + interval '1 year')`, [u]),
      /permission denied|row-level security/,
    );
    await rejects(
      db.as(u, `select public.billing_upsert_subscription($1, 'sub_x', 'price_test_month', 'active', now(), now() + interval '1 year', false, null, null, false, now())`, [u]),
      /permission denied/,
    );
    await rejects(db.as(u, `select public.has_plus($1)`, [u]), /permission denied/);
    expect((await db.rpc<Record<string, unknown>>(u, 'my_entitlements')).plus).toBe(false);
  });

  it('an active subscription grants Plus; others cannot see it', async () => {
    const u = await db.user({ age: 'adult' });
    const other = await db.user({ age: 'adult' });
    await subscribe(u);
    const e = await db.rpc<Record<string, unknown>>(u, 'my_entitlements');
    expect(e.plus).toBe(true);
    expect(e.plan).toBe('plus-monthly');
    expect(await db.as(other, `select * from public.subscriptions where user_id = $1`, [u])).toEqual([]);
  });

  it('a stale event never overwrites a newer state', async () => {
    const u = await db.user({ age: 'adult' });
    await subscribe(u, { status: 'canceled', at: new Date().toISOString(), days: -1 });
    await subscribe(u, { status: 'active', at: new Date(Date.now() - 3600_000).toISOString() });
    expect((await db.rpc<Record<string, unknown>>(u, 'my_entitlements')).plus).toBe(false);
  });

  it('past_due keeps Plus during the grace period only', async () => {
    const a = await db.user({ age: 'adult' });
    const b = await db.user({ age: 'adult' });
    await subscribe(a, { status: 'past_due', days: -1 });
    await subscribe(b, { status: 'past_due', days: -5 });
    expect((await db.rpc<Record<string, unknown>>(a, 'my_entitlements')).plus).toBe(true);
    expect((await db.rpc<Record<string, unknown>>(b, 'my_entitlements')).plus).toBe(false);
  });
});

describe('Plus content is enforced by the database', () => {
  it('free users cannot buy Plus items; Plus users can, with Study Points', async () => {
    const u = await db.user({ age: 'adult' });
    await give(u, 1000);
    await rejects(db.rpc(u, 'purchase_item', ['plus-velvet-sofa', 1, crypto.randomUUID()]), /plus required/);
    // free items are unchanged
    await db.rpc(u, 'purchase_item', ['sofa', 1, crypto.randomUUID()]);
    await subscribe(u);
    const w = await db.rpc<{ points: number }>(u, 'purchase_item', ['plus-velvet-sofa', 1, crypto.randomUUID()]);
    expect(w.points).toBe(1000 - 70 - 110);
  });

  it('when Plus ends, owned Plus items stay owned', async () => {
    const u = await db.user({ age: 'adult' });
    await give(u, 1000);
    await subscribe(u, { sub: `sub_end_${u.slice(0, 6)}` });
    await db.rpc(u, 'purchase_item', ['plus-globe', 1, crypto.randomUUID()]);
    await subscribe(u, { sub: `sub_end_${u.slice(0, 6)}`, status: 'canceled', days: -1, at: new Date(Date.now() + 1000).toISOString() });
    const e = await db.rpc<Record<string, unknown>>(u, 'my_entitlements');
    expect(e.plus).toBe(false);
    expect(e.lapsed).toBe(true);
    const inv = await db.as<{ quantity_owned: number }>(u, `select quantity_owned from public.user_inventory where item_id = 'plus-globe'`);
    expect(inv[0].quantity_owned).toBe(1);
  });

  it('Plus places need Plus to choose, and invited free friends can join', async () => {
    const host = await db.user({ age: 'adult' });
    const friend = await db.user({ age: 'adult' });
    await rejects(db.rpc(host, 'create_study_room', ['Tokyo', 'tokyo-rain', 25, 5]), /plus required/);
    await subscribe(host);
    const room = await db.rpc<string>(host, 'create_study_room', ['Tokyo', 'tokyo-rain', 25, 5]);
    await db.befriend(host, friend);
    await db.rpc(host, 'invite_friend_to_room', [room, friend]);
    await db.rpc(friend, 'respond_room_invite', [room, true]);
    const n = await db.as<{ n: number }>(host, `select count(*)::int as n from public.study_room_members where room_id = $1`, [room]);
    expect(n[0].n).toBe(2);
  });

  it('capacity: 12 on Free, 18 with Plus; free places stay free', async () => {
    const free = await db.user({ age: 'adult' });
    const r1 = await db.rpc<string>(free, 'create_study_room', ['Lib', 'library', 25, 5, '', 'invite', 18, null]);
    expect((await db.admin<{ max_members: number }>(`select max_members from public.study_rooms where id = $1`, [r1]))[0].max_members).toBe(12);
    const plus = await db.user({ age: 'adult' });
    await subscribe(plus);
    const r2 = await db.rpc<string>(plus, 'create_study_room', ['Big', 'cafe', 25, 5, '', 'invite', 18, null]);
    expect((await db.admin<{ max_members: number }>(`select max_members from public.study_rooms where id = $1`, [r2]))[0].max_members).toBe(18);
  });

  it('companion coats: a Plus coat is dropped for free users, kept after Plus ends', async () => {
    const u = await db.user({ age: 'adult' });
    await db.rpc(u, 'update_my_profile', [{ companion: { kind: 'cat', coat: 'coat-midnight' } }]);
    let c = await db.admin<{ c: Record<string, string> }>(`select companion as c from public.profiles where id = $1`, [u]);
    expect(c[0].c.coat).toBeUndefined();
    await subscribe(u, { sub: `sub_coat_${u.slice(0, 6)}` });
    await db.rpc(u, 'update_my_profile', [{ companion: { kind: 'cat', coat: 'coat-midnight' } }]);
    await subscribe(u, { sub: `sub_coat_${u.slice(0, 6)}`, status: 'canceled', days: -1, at: new Date(Date.now() + 1000).toISOString() });
    await db.rpc(u, 'update_my_profile', [{ companion: { kind: 'cat', coat: 'coat-midnight', accessory: 'bow' } }]);
    c = await db.admin<{ c: Record<string, string> }>(`select companion as c from public.profiles where id = $1`, [u]);
    expect(c[0].c.coat).toBe('coat-midnight');
  });
});
