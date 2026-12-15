/** StudyLand Plus (migrations 0020 + 0021, Paddle): entitlements are server-side, enforced, and never destructive. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_test_month' where id = 'plus-monthly'`);
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_test_year' where id = 'plus-yearly'`);
});

type SubOpts = { status?: string; days?: number; price?: string; sub?: string; at?: string; scheduled?: 'cancel' | 'pause' | null; startDays?: number };

/** What the verified webhook / server re-read does, as the service role. */
async function subscribe(u: string, opts: SubOpts = {}) {
  const end = new Date(Date.now() + (opts.days ?? 30) * 86400_000).toISOString();
  const start = new Date(Date.now() + (opts.startDays ?? (opts.days ?? 30) - 30) * 86400_000).toISOString();
  return asService(
    `select public.billing_save_subscription($1, $2, 'ctm_x', $3, $4, 'month', $5, $6, $7, null, null, null, false, $8) as r`,
    [u, opts.sub ?? `sub_${u.slice(0, 8)}`, opts.price ?? 'pri_test_month', opts.status ?? 'active', start, end,
     opts.scheduled ? JSON.stringify({ action: opts.scheduled, effective_at: end }) : null, opts.at ?? new Date().toISOString()],
  );
}

async function asService(sql: string, params: unknown[] = []) {
  await db.admin(`set role service_role`);
  try {
    return await db.admin<{ r: string }>(sql, params);
  } finally {
    await db.admin(`reset role`);
  }
}

const ent = (u: string) => db.rpc<Record<string, unknown>>(u, 'my_entitlements');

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
      db.as(u, `select public.billing_save_subscription($1, 'sub_x', 'ctm', 'pri_test_month', 'active', 'month', now(), now() + interval '1 year', null, null, null, null, false, now())`, [u]),
      /permission denied/,
    );
    await rejects(db.as(u, `select public.billing_save_adjustment('adj', $1, 'txn', 'sub', 'refund', 'full', 'approved', 1, 'USD', null)`, [u]), /permission denied/);
    await rejects(db.as(u, `update public.subscriptions set status = 'active' where user_id = $1`, [u]), /permission denied|row-level security/);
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
    // Free hosts may try Plus places three times (access.test.ts); here the tries are used up
    for (const r of ['a', 'b', 'c']) await db.admin(`insert into public.feature_uses (user_id, feature_id, ref) values ($1, 'study-places', $2)`, [host, r]);
    await rejects(db.rpc(host, 'create_study_room', ['Tokyo', 'tokyo-rain', 25, 5]), /limit reached: study-places/);
    await subscribe(host);
    const room = await db.rpc<string>(host, 'create_study_room', ['Tokyo', 'tokyo-rain', 25, 5]);
    await db.befriend(host, friend);
    await db.rpc(host, 'invite_friend_to_room', [room, friend]);
    await db.rpc(friend, 'respond_room_invite', [room, true]);
    const n = await db.as<{ n: number }>(host, `select count(*)::int as n from public.study_room_members where room_id = $1`, [room]);
    expect(n[0].n).toBe(2);
  });

  it('capacity: 6 on Free, 12 with Plus; free places stay free; a lapsed host keeps a bigger room', async () => {
    const free = await db.user({ age: 'adult' });
    const r1 = await db.rpc<string>(free, 'create_study_room', ['Lib', 'library', 25, 5, '', 'invite', 18, null]);
    const cap = async (r: string) => (await db.admin<{ max_members: number }>(`select max_members from public.study_rooms where id = $1`, [r]))[0].max_members;
    expect(await cap(r1)).toBe(6);
    const plus = await db.user({ age: 'adult' });
    const sub = `sub_cap_${plus.slice(0, 6)}`;
    await subscribe(plus, { sub });
    const r2 = await db.rpc<string>(plus, 'create_study_room', ['Big', 'cafe', 25, 5, '', 'invite', 18, null]);
    expect(await cap(r2)).toBe(12);
    await subscribe(plus, { sub, status: 'canceled', days: -1, at: new Date(Date.now() + 1000).toISOString() });
    await db.rpc(plus, 'update_room', [r2, 'Big', null, 25, 5, true, null, null, 12, null]);
    expect(await cap(r2)).toBe(12);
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

describe('subscription lifecycle (Paddle)', () => {
  it('a scheduled cancellation keeps Plus until the period ends, then expires', async () => {
    const u = await db.user({ age: 'adult' });
    const sub = `sub_sc_${u.slice(0, 6)}`;
    await subscribe(u, { sub, scheduled: 'cancel', days: 10 });
    let e = await ent(u);
    expect(e.plus).toBe(true);
    expect(e.status).toBe('scheduled_cancel');
    expect(e.cancel_at_period_end).toBe(true);
    await subscribe(u, { sub, status: 'canceled', days: -1, at: new Date(Date.now() + 1000).toISOString() });
    e = await ent(u);
    expect(e.plus).toBe(false);
    expect(e.status).toBe('canceled');
    expect(e.lapsed).toBe(true);
  });

  it('paused subscriptions grant nothing; resuming restores Plus', async () => {
    const u = await db.user({ age: 'adult' });
    const sub = `sub_pz_${u.slice(0, 6)}`;
    await subscribe(u, { sub, status: 'paused' });
    expect((await ent(u)).status).toBe('paused');
    expect((await ent(u)).plus).toBe(false);
    await subscribe(u, { sub, status: 'active', at: new Date(Date.now() + 1000).toISOString() });
    expect((await ent(u)).plus).toBe(true);
  });

  it('an unknown price is refused (a foreign Paddle product never grants Plus)', async () => {
    const u = await db.user({ age: 'adult' });
    await rejects(subscribe(u, { price: 'pri_someone_else' }), /unknown price/);
    expect((await ent(u)).plus).toBe(false);
  });

  it('one subscription id can never move to a second user', async () => {
    const a = await db.user({ age: 'adult' });
    const b = await db.user({ age: 'adult' });
    await subscribe(a, { sub: `sub_own_${a.slice(0, 6)}` });
    await rejects(subscribe(b, { sub: `sub_own_${a.slice(0, 6)}`, at: new Date(Date.now() + 5000).toISOString() }), /another user/);
    expect((await ent(b)).plus).toBe(false);
  });

  it('a full approved refund revokes Plus for that period; a partial or pending one does not', async () => {
    const u = await db.user({ age: 'adult' });
    const sub = `sub_rf_${u.slice(0, 6)}`;
    await subscribe(u, { sub });
    const txn = `txn_${u.slice(0, 8)}`;
    await asService(`select public.billing_save_transaction($1, $2, $3, 'completed', 499, 0, 'USD', now() - interval '1 day', now() + interval '29 days', 'INV-1', 'web', now())`, [txn, u, sub]);
    await asService(`select public.billing_save_adjustment('adj_p_' || $1, $2, $1, $3, 'refund', 'partial', 'approved', 100, 'USD', 'goodwill')`, [txn, u, sub]);
    expect((await ent(u)).plus).toBe(true);
    await asService(`select public.billing_save_adjustment('adj_f_' || $1, $2, $1, $3, 'refund', 'full', 'pending_approval', 499, 'USD', null)`, [txn, u, sub]);
    expect((await ent(u)).plus).toBe(true);
    const r = await asService(`select public.billing_save_adjustment('adj_f_' || $1, $2, $1, $3, 'refund', 'full', 'approved', 499, 'USD', null) as r`, [txn, u, sub]);
    expect(r[0].r).toBe('revoked');
    const e = await ent(u);
    expect(e.plus).toBe(false);
    expect(e.status).toBe('refunded');
    const inv = await db.as<{ status: string }>(u, `select status from public.billing_invoices where id = $1`, [txn]);
    expect(inv[0].status).toBe('refunded');
    // a later, paid period gives Plus back
    await subscribe(u, { sub, startDays: 1, days: 31, at: new Date(Date.now() + 5000).toISOString() });
    expect((await ent(u)).plus).toBe(true);
  });

  it('a late failed-payment event never turns a completed payment back into failed', async () => {
    const u = await db.user({ age: 'adult' });
    const txn = `txn_late_${u.slice(0, 6)}`;
    await asService(`select public.billing_save_transaction($1, $2, null, 'completed', 499, 0, 'USD', null, null, null, 'web', now())`, [txn, u]);
    await asService(`select public.billing_save_transaction($1, $2, null, 'payment_failed', 499, 0, 'USD', null, null, null, 'web', now())`, [txn, u]);
    expect((await db.as<{ status: string }>(u, `select status from public.billing_invoices where id = $1`, [txn]))[0].status).toBe('completed');
  });

  it('checkout pending shows only after the buyer finished paying, and never grants Plus', async () => {
    const u = await db.user({ age: 'adult' });
    await db.admin(`insert into public.billing_checkouts (user_id, plan_id, transaction_id) values ($1, 'plus-monthly', $2)`, [u, `txn_pend_${u.slice(0, 6)}`]);
    expect((await ent(u)).status).toBe('none');
    await db.rpc(u, 'mark_checkout_paid', [`txn_pend_${u.slice(0, 6)}`]);
    const e = await ent(u);
    expect(e.status).toBe('checkout_pending');
    expect(e.plus).toBe(false);
    await subscribe(u);
    expect((await ent(u)).status).toBe('active');
  });
});

describe('wardrobe and companions are enforced by the database', () => {
  it('Plus avatar pieces are refused on Free, kept after Plus ends', async () => {
    const u = await db.user({ age: 'adult' });
    const look = (a: Record<string, string>) => db.rpc(u, 'update_my_profile', [{ avatar: { hair: 'bob', outfit: 'hoodie', ...a } }]);
    const now = async () => (await db.admin<{ a: Record<string, string> }>(`select avatar as a from public.profiles where id = $1`, [u]))[0].a;
    await look({});
    await look({ hair: 'buns', hat: 'beret' });
    expect((await now()).hair).toBe('bob');
    expect((await now()).hat).toBeUndefined();
    const sub = `sub_av_${u.slice(0, 6)}`;
    await subscribe(u, { sub });
    await look({ hair: 'buns', hat: 'beret' });
    expect((await now()).hair).toBe('buns');
    await subscribe(u, { sub, status: 'canceled', days: -1, at: new Date(Date.now() + 1000).toISOString() });
    await look({ hair: 'buns', hat: 'beret', outfit: 'pajamas' });
    const a = await now();
    expect(a.hair).toBe('buns');
    expect(a.hat).toBe('beret');
    expect(a.outfit).toBe('hoodie');
    const mirror = await db.admin<{ c: Record<string, string> }>(`select config as c from public.avatars where user_id = $1`, [u]);
    expect(mirror[0].c.outfit).toBe('hoodie');
  });

  it('Plus companion species need Plus to adopt or switch to', async () => {
    const u = await db.user({ age: 'adult' });
    await give(u, 1000);
    await rejects(db.rpc(u, 'purchase_item', ['companion-fox', 1, crypto.randomUUID()]), /plus required/);
    await db.rpc(u, 'update_my_profile', [{ companion: { kind: 'fox' } }]);
    const c = await db.admin<{ c: Record<string, string> }>(`select companion as c from public.profiles where id = $1`, [u]);
    expect(c[0].c.kind).not.toBe('fox');
    // since 0026 every companion after the starter is adopted with Plus
    await rejects(db.rpc(u, 'purchase_item', ['companion-hamster', 1, crypto.randomUUID()]), /plus required/);
  });
});
