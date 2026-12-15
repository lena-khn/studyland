/** The billing Edge Functions themselves, from "Get Plus" to a refund. See functions-host.ts for what is real. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Db } from './harness';
import { CRON, FakePaddle, SECRET, startFunctions } from './functions-host';
import { signForTest } from '../functions/_shared/paddle-core';

const OLD = 'pri_01oldmonthly0000000000000';
const MONTH = 'pri_01newmonthly0000000000000';
const YEAR = 'pri_01newyearly00000000000000';
let db: Db;
let paddle: FakePaddle;
let fn: Awaited<ReturnType<typeof startFunctions>>;
let ev = 0;

beforeAll(async () => {
  db = await createDb();
  // a project that sold at the old price first, then moved to the launch price
  await db.admin(`update public.billing_plans set amount_cents = 499, provider_price_id = $1 where id = 'plus-monthly'`, [OLD]);
  await db.admin(`select public.billing_set_price('plus-monthly', 399, $1)`, [MONTH]);
  await db.admin(`select public.billing_set_price('plus-yearly', 2999, $1)`, [YEAR]);
  paddle = new FakePaddle({ [OLD]: { interval: 'month', cents: 499 }, [MONTH]: { interval: 'month', cents: 399 }, [YEAR]: { interval: 'year', cents: 2999 } });
  fn = await startFunctions(db, paddle);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
beforeEach(() => void (paddle.down = false));
afterAll(() => vi.unstubAllGlobals());

type Ent = { plus: boolean; paid: boolean; plan: string; status: string; cancel_at_period_end: boolean };
const ent = (u: string) => db.rpc<Ent>(u, 'my_entitlements');
const adult = () => db.user({ age: 'adult' });
async function hook(type: string, data: object, o: { id?: string; sig?: string } = {}) {
  const raw = JSON.stringify({ event_id: o.id ?? `evt_${++ev}`, event_type: type, occurred_at: new Date().toISOString(), data });
  const r = await fn.webhook(new Request('http://fn', { method: 'POST', headers: { 'Paddle-Signature': o.sig ?? (await signForTest(raw, SECRET)) }, body: raw }));
  return `${r.status} ${await r.text()}`;
}
/** Buys like the app does: checkout, pay in the overlay, confirm. */
async function subscribe(u: string, plan = 'plus-monthly') {
  const { transactionId } = await fn.buy(u, plan);
  const sub = paddle.pay(transactionId!);
  expect(await fn.act(u, 'confirm', { transactionId })).toMatchObject({ status: 200, confirmed: true });
  return { sub, txn: transactionId! };
}
const money = (u: string) => db.admin<{ id: string; amount_cents: number; status: string }>(`select id, amount_cents, status from public.billing_invoices where user_id = $1 order by created_at`, [u]);

describe('buying', () => {
  it('monthly and yearly, at the launch price', async () => {
    for (const [plan, price, cents] of [['plus-monthly', MONTH, 399], ['plus-yearly', YEAR, 2999]] as const) {
      const u = await adult();
      const { txn } = await subscribe(u, plan);
      expect((paddle.txns.get(txn)!.items as Array<{ price_id: string }>)[0].price_id).toBe(price);
      expect(await ent(u)).toMatchObject({ plus: true, paid: true, plan, status: 'active' });
      expect(await money(u)).toMatchObject([{ amount_cents: cents, status: 'completed' }]);
    }
  });
  it('opening or closing checkout unlocks nothing, and neither does claiming to have paid', async () => {
    const u = await adult();
    const { transactionId } = await fn.buy(u, 'plus-monthly');
    expect(await fn.act(u, 'confirm', { transactionId })).toMatchObject({ confirmed: false });
    expect((await ent(u)).plus).toBe(false);
  });
  it('a payment can’t be claimed by someone else', async () => {
    const [a, b] = [await adult(), await adult()];
    const { transactionId } = await fn.buy(a, 'plus-monthly');
    paddle.pay(transactionId!);
    await fn.buy(b, 'plus-monthly');
    expect(await fn.act(b, 'confirm', { transactionId })).toMatchObject({ status: 403 });
    expect((await ent(b)).plus).toBe(false);
  });
  it('is for signed-in adults who don’t already pay', async () => {
    expect((await fn.buy(null, 'plus-monthly')).status).toBe(401);
    expect((await fn.buy(await db.user({ age: 'teen' }), 'plus-monthly')).status).toBe(403);
    const u = await adult();
    expect((await fn.buy(u, 'free')).status).toBe(400);
    await subscribe(u);
    expect((await fn.buy(u, 'plus-yearly')).status).toBe(409);
  });
  it('someone on the free week can buy, and pays for a full period', async () => {
    const u = await adult();
    await db.admin(`insert into public.plus_trials (user_id, ends_at) values ($1, now() + interval '3 days')`, [u]);
    expect(await ent(u)).toMatchObject({ plus: true, paid: false, status: 'trial' });
    const { transactionId } = await fn.buy(u, 'plus-monthly');
    // not paid yet: having Plus from the week must not look like a finished payment
    expect(await fn.act(u, 'confirm', { transactionId })).toMatchObject({ confirmed: false });
    paddle.pay(transactionId!);
    expect(await fn.act(u, 'confirm', { transactionId })).toMatchObject({ confirmed: true });
    expect(await ent(u)).toMatchObject({ paid: true, status: 'active' });
  });
  it('the webhook alone is enough when the buyer closes the tab', async () => {
    const u = await adult();
    const { transactionId } = await fn.buy(u, 'plus-monthly');
    paddle.pay(transactionId!);
    expect(await hook('transaction.completed', paddle.txns.get(transactionId!)!)).toBe('200 ok');
    expect((await ent(u)).paid).toBe(true);
  });
});

describe('webhooks', () => {
  it('unsigned and forged messages are refused and leave no trace', async () => {
    const before = await db.admin(`select 1 from public.billing_events`);
    const u = await adult();
    const forged = { id: 'sub_x', status: 'active', customer_id: 'ctm_x', custom_data: { user_id: u } };
    expect(await hook('subscription.created', forged, { sig: 'ts=1;h1=ab' })).toMatch(/^400/);
    expect(await hook('subscription.created', forged, { sig: await signForTest('other body', SECRET) })).toMatch(/^400/);
    expect((await db.admin(`select 1 from public.billing_events`)).length).toBe(before.length);
    expect((await ent(u)).plus).toBe(false);
  });
  it('the same event twice changes nothing', async () => {
    const u = await adult();
    const { sub } = await subscribe(u);
    const t = paddle.renew(sub.id);
    expect(await hook('transaction.completed', t, { id: 'evt_same' })).toBe('200 ok');
    expect(await hook('transaction.completed', t, { id: 'evt_same' })).toBe('200 ok (duplicate)');
    expect(await money(u)).toHaveLength(2);
  });
  it('when Paddle is down the event is asked for again, then works', async () => {
    const u = await adult();
    const { transactionId } = await fn.buy(u, 'plus-monthly');
    const sub = paddle.pay(transactionId!);
    paddle.down = true;
    expect(await hook('subscription.created', sub, { id: 'evt_retry' })).toBe('500 retry');
    expect((await ent(u)).plus).toBe(false);
    paddle.down = false;
    expect(await hook('subscription.created', sub, { id: 'evt_retry' })).toBe('200 ok');
    expect((await ent(u)).plus).toBe(true);
  });
});

describe('living with a subscription', () => {
  it('an early member renews at the old price, sees it, and only changes price by switching', async () => {
    const u = await adult();
    const { sub } = await subscribe(u);
    paddle.change(sub.id, { items: [{ price: { id: OLD, billing_cycle: { interval: 'month', frequency: 1 } } }] });
    expect(await hook('transaction.completed', paddle.renew(sub.id))).toBe('200 ok');
    const b = async () => (await db.rpc<{ subscription: { agreed_amount: number; earlier_price: boolean } }>(u, 'my_billing')).subscription;
    expect(await b()).toMatchObject({ agreed_amount: 499, earlier_price: true });
    expect((await ent(u)).paid).toBe(true);
    expect(await fn.act(u, 'switch', { plan: 'plus-yearly' })).toMatchObject({ status: 200 });
    expect(await b()).toMatchObject({ agreed_amount: 2999, earlier_price: false });
    expect((await ent(u)).plan).toBe('plus-yearly');
  });
  it('cancel keeps Plus to the end of the period; changing your mind undoes it', async () => {
    const u = await adult();
    await subscribe(u);
    expect((await fn.act(u, 'cancel')).status).toBe(200);
    expect(await ent(u)).toMatchObject({ plus: true, status: 'scheduled_cancel', cancel_at_period_end: true });
    expect((await fn.act(u, 'resume')).status).toBe(200);
    expect(await ent(u)).toMatchObject({ status: 'active', cancel_at_period_end: false });
  });
  it('cancelled for good: Plus ends, what they bought stays, and they can come back', async () => {
    const u = await adult();
    const { sub } = await subscribe(u);
    await db.admin(`update public.coin_wallets set points = 500 where user_id = $1`, [u]);
    await db.rpc(u, 'purchase_item', ['plus-globe', 1, crypto.randomUUID()]);
    paddle.change(sub.id, { status: 'canceled', canceled_at: new Date().toISOString(), current_billing_period: null, next_billed_at: null });
    expect(await hook('subscription.canceled', paddle.subs.get(sub.id)!)).toBe('200 ok');
    expect(await ent(u)).toMatchObject({ plus: false, status: 'canceled' });
    expect(await db.admin(`select 1 from public.user_inventory where user_id = $1 and item_id = 'plus-globe'`, [u])).toHaveLength(1);
    await subscribe(u, 'plus-yearly');
    expect(await ent(u)).toMatchObject({ plus: true, plan: 'plus-yearly', status: 'active' });
  });
  it('a failed renewal: grace first, then Plus stops, then a successful retry brings it back', async () => {
    const u = await adult();
    const { sub } = await subscribe(u);
    const ended = (days: number) => ({ status: 'past_due', current_billing_period: { starts_at: new Date(Date.now() - (30 + days) * 864e5).toISOString(), ends_at: new Date(Date.now() - days * 864e5).toISOString() } });
    paddle.change(sub.id, ended(1));
    await hook('subscription.past_due', paddle.subs.get(sub.id)!);
    expect(await ent(u)).toMatchObject({ plus: true, status: 'past_due' });
    expect((await fn.buy(u, 'plus-monthly')).status).toBe(409); // fix the card, don't buy twice
    paddle.change(sub.id, ended(5));
    await hook('subscription.updated', paddle.subs.get(sub.id)!);
    expect((await ent(u)).plus).toBe(false);
    await hook('transaction.completed', paddle.renew(sub.id));
    expect(await ent(u)).toMatchObject({ plus: true, status: 'active' });
  });
  it('a full refund ends Plus, a partial one doesn’t', async () => {
    const adj = (sub: { id: string; customer_id?: unknown }, txn: string, type: 'full' | 'partial', cents: string) => ({ id: `adj_${++ev}`, action: 'refund', type, transaction_id: txn, subscription_id: sub.id, customer_id: sub.customer_id, status: 'approved', currency_code: 'USD', totals: { total: cents } });
    const a = await adult();
    const one = await subscribe(a);
    expect(await hook('adjustment.updated', adj(one.sub, one.txn, 'partial', '100'))).toBe('200 ok');
    expect((await ent(a)).plus).toBe(true);
    const b = await adult();
    const two = await subscribe(b, 'plus-yearly');
    expect(await hook('adjustment.updated', adj(two.sub, two.txn, 'full', '2999'))).toBe('200 ok');
    expect(await ent(b)).toMatchObject({ plus: false, status: 'refunded' });
  });
  it('the portal, invoices and restore are for the owner only', async () => {
    const [a, b] = [await adult(), await adult()];
    const { txn } = await subscribe(a);
    expect((await fn.act(a, 'portal')).url).toMatch(/^https:/);
    expect((await fn.act(a, 'invoice', { transactionId: txn })).url).toMatch(/^https:/);
    expect((await fn.act(b, 'invoice', { transactionId: txn })).status).toBe(404);
    expect((await fn.act(b, 'portal')).status).toBe(404);
    expect((await fn.act(b, 'cancel')).status).toBe(404);
    await db.admin(`delete from public.subscriptions where user_id = $1`, [a]);
    expect(await fn.act(a, 'restore')).toMatchObject({ restored: 1 });
    expect((await ent(a)).paid).toBe(true);
  });
});

describe('the safety net', () => {
  const run = (secret: string) => fn.reconcile(new Request('http://fn', { method: 'POST', headers: { 'x-billing-cron': secret } }));
  it('needs its secret', async () => {
    expect((await run('guess')).status).toBe(403);
  });
  it('finds a payment and a renewal whose webhooks never arrived', async () => {
    const [buyer, member] = [await adult(), await adult()];
    const { transactionId } = await fn.buy(buyer, 'plus-monthly');
    paddle.pay(transactionId!);
    const { sub } = await subscribe(member);
    await db.admin(`update public.subscriptions set current_period_end = now() - interval '1 hour' where user_id = $1`, [member]);
    expect((await ent(member)).plus).toBe(false);
    paddle.renew(sub.id);
    expect((await run(CRON)).status).toBe(200);
    expect((await ent(buyer)).paid).toBe(true);
    expect((await ent(member)).paid).toBe(true);
  });
});

describe('the live lock', () => {
  it('live keys are refused unless everything says live on purpose', async () => {
    const u = await adult();
    const before = { ...fn.vars };
    fn.vars.PADDLE_API_KEY = 'pdl_live_apikey_x';
    expect((await fn.buy(u, 'plus-monthly')).error).toBe('not_configured');
    fn.vars.PADDLE_ENV = 'production';
    expect((await fn.buy(u, 'plus-monthly')).error).toBe('live_locked');
    fn.vars.BILLING_ALLOW_LIVE = 'true';
    expect((await fn.buy(u, 'plus-monthly')).error).toBe('live_locked'); // the database still says no
    Object.assign(fn.vars, before);
    delete fn.vars.BILLING_ALLOW_LIVE;
  });
});
