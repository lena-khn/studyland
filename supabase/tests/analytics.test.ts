/** Migration 0030: what analytics may and may not record, and who can read it. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';
import { EVENTS } from '../../src/services/analytics';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});
const on = (v: boolean) => db.admin(`update public.billing_settings set value = $1 where key = 'analytics_enabled'`, [String(v)]);
const track = (u: string | null, name: string, visit: string | null = null, feature: string | null = null) => db.as(u, `select public.track_event($1, $2, $3, null)`, [name, visit, feature]);
const count = async () => Number((await db.admin<{ n: number }>(`select count(*) n from public.app_events`))[0].n);

describe('analytics', () => {
  it('records nothing until it is switched on', async () => {
    await track(null, 'landing-viewed', 'v1');
    expect(await count()).toBe(0);
    await on(true);
  });
  it('knows every event the app sends', async () => {
    const u = await db.user({ age: 'adult' });
    for (const e of EVENTS) await track(u, e);
    expect(await count()).toBe(EVENTS.length);
  });
  it('drops unknown events, free text and anything about under-13s', async () => {
    const before = await count();
    await track(await db.user({ age: 'child' }), 'app-opened');
    await track(null, 'typed: my diary', 'v2');
    expect(await count()).toBe(before);
    await track(null, 'upgrade-opened', 'v2', 'My Secret Note!');
    expect((await db.admin<{ feature: string | null }>(`select feature from public.app_events where visit = 'v2'`))[0].feature).toBeNull();
  });
  it('a runaway client is capped', async () => {
    for (let i = 0; i < 130; i++) await track(null, 'landing-viewed', 'loop');
    expect((await db.admin(`select 1 from public.app_events where visit = 'loop'`)).length).toBe(120);
  });
  it('only admins see totals, and nobody sees single events', async () => {
    const u = await db.user({ age: 'adult' });
    await rejects(db.rpc(u, 'analytics_report', [30]), /admins only/);
    await rejects(db.as(u, `select * from public.app_events`), /permission denied/);
    await db.admin(`update public.profiles set role = 'admin' where id = $1`, [u]);
    const r = await db.rpc<{ active: { month: number }; retention: unknown[]; mrr_cents: number; funnel: Record<string, number> }>(u, 'analytics_report', [30]);
    expect(r.retention).toHaveLength(3);
    expect(r.active.month).toBeGreaterThan(0);
    expect(r.funnel['landing-viewed']).toBeGreaterThan(0);
  });
  it('revenue counts live subscriptions only, at the price each person pays', async () => {
    await db.admin(`update public.billing_plans set provider_price_id = 'pri_m', amount_cents = 399 where id = 'plus-monthly'`);
    await db.admin(`update public.billing_plans set provider_price_id = 'pri_y', amount_cents = 2999 where id = 'plus-yearly'`);
    const save = async (price: string, interval: string, live: boolean) => {
      const u = await db.user({ age: 'adult' });
      await db.admin(`select public.billing_save_subscription($1, $2, 'c', $3, 'active', $4, now(), now() + interval '30 days', null, null, null, null, $5, now())`, [u, `s_${u}`, price, interval, live]);
    };
    await save('pri_m', 'month', true);
    await save('pri_y', 'year', true);
    await save('pri_m', 'month', false); // sandbox
    const a = await db.user({ age: 'adult' });
    await db.admin(`update public.profiles set role = 'admin' where id = $1`, [a]);
    const r = await db.rpc<{ paying: number; mrr_cents: number }>(a, 'analytics_report', [30]);
    expect(r).toMatchObject({ paying: 2, mrr_cents: Math.round(399 + 2999 / 12) });
  });
});
