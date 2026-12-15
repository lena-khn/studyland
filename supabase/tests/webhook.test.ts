/** A Paddle webhook, end to end: signature → mapping → database → unlocked, and locked again. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';
import { signForTest, toSubscriptionArgs, userIdFrom, verifyPaddleSignature, type PaddleSubscription } from '../functions/_shared/paddle-core';

const SECRET = 'pdl_ntfset_test';
let db: Db;
let v = 0;
beforeAll(async () => {
  db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_test_month' where id = 'plus-monthly'`);
});

const iso = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();
const sky = (u: string, ref: string) => db.rpc(u, 'feature_begin', ['custom-weather', ref, null]);

function event(u: string, over: Partial<PaddleSubscription> = {}) {
  v += 1;
  const data: PaddleSubscription = {
    id: `sub_wh_${u}`,
    status: 'active',
    customer_id: 'ctm_1',
    custom_data: { user_id: u },
    items: [{ price: { id: 'pri_test_month' } }],
    billing_cycle: { interval: 'month', frequency: 1 },
    current_billing_period: { starts_at: iso(-1), ends_at: iso(29) },
    updated_at: new Date(Date.now() + v * 1000).toISOString(),
    ...over,
  };
  return { event_id: `evt_${v}`, event_type: 'subscription.updated', occurred_at: iso(0), data };
}

/** The steps billing-webhook runs, minus the call back to Paddle's own API. */
async function deliver(body: object, header?: string) {
  const raw = JSON.stringify(body);
  const check = await verifyPaddleSignature(raw, header ?? (await signForTest(raw, SECRET)), SECRET);
  if (!check.ok) return check.reason;
  const sub = (JSON.parse(raw) as { data: PaddleSubscription }).data;
  const args = Object.entries(toSubscriptionArgs(sub, userIdFrom(sub)!, false));
  await db.admin(
    `select public.billing_save_subscription(${args.map(([k], i) => `${k} => $${i + 1}`).join(', ')})`,
    args.map(([, x]) => (x && typeof x === 'object' ? JSON.stringify(x) : x)),
  );
  return 'saved';
}

describe('Paddle webhook → Plus', () => {
  it('unlocks on a genuine payment, ignores a forged one, and locks when it is cancelled', async () => {
    const u = await db.user({ age: 'adult' });
    for (const n of [1, 2, 3]) await sky(u, `w${n}`);
    expect(await deliver(event(u), `ts=${Math.floor(Date.now() / 1000)};h1=${'a'.repeat(64)}`)).toBe('mismatch');
    await rejects(sky(u, 'w4'), /limit reached/);

    expect(await deliver(event(u))).toBe('saved');
    await sky(u, 'w4');

    // cancelled for the end of the period: everything stays until then
    await deliver(event(u, { scheduled_change: { action: 'cancel', effective_at: iso(29) } }));
    await sky(u, 'w5');

    await deliver(event(u, { status: 'canceled', canceled_at: iso(0), current_billing_period: null }));
    await rejects(sky(u, 'w6'), /limit reached/);
  });

  it('locks by itself when the paid period runs out, even if no webhook ever arrives', async () => {
    const u = await db.user({ age: 'adult' });
    await deliver(event(u, { current_billing_period: { starts_at: iso(-31), ends_at: iso(-1) } }));
    expect((await db.rpc<{ plus: boolean }>(u, 'my_feature_access')).plus).toBe(false);
  });
});
