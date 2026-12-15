/**
 * Runs the real billing Edge Functions in a test: the files in supabase/functions, unchanged, on top of the
 * migrations in PGlite. Two things are stand-ins: supabase-js (./functions-db) and Paddle's
 * HTTP API (FakePaddle).
 */
import { vi } from 'vitest';
import type { Db } from './harness';
import { useDatabase } from './functions-db';

/* ───────────────────────── Paddle ───────────────────────── */
type Obj = Record<string, unknown> & { id: string };
const DAY = 86400_000;
const at = (ms: number) => new Date(ms).toISOString();

/** Enough of Paddle Billing to buy, renew, fail, switch, cancel and refund. Time moves with `tick`. */
export class FakePaddle {
  customers = new Map<string, Obj>();
  txns = new Map<string, Obj>();
  subs = new Map<string, Obj>();
  calls: string[] = [];
  down = false;
  private n = 0;
  private now = Date.now();
  constructor(private prices: Record<string, { interval: 'month' | 'year'; cents: number }>) {}
  private id = (p: string) => `${p}_01test${String(++this.n).padStart(8, '0')}`;
  /** each change gets a later `updated_at`, as Paddle's do */
  private stamp = () => at((this.now += 1000));
  private line(price: string) {
    return [{ price: { id: price, billing_cycle: { interval: this.prices[price].interval, frequency: 1 } }, quantity: 1 }];
  }
  private period(price: string, from = Date.now()) {
    return { starts_at: at(from), ends_at: at(from + (this.prices[price].interval === 'year' ? 365 : 30) * DAY) };
  }

  /** The buyer pays in the overlay: the transaction completes and a subscription starts. */
  pay(txnId: string) {
    const t = this.txns.get(txnId)!;
    const price = (t.items as Array<{ price_id: string }>)[0].price_id;
    const period = this.period(price);
    const sub: Obj = {
      id: this.id('sub'), status: 'active', customer_id: t.customer_id, custom_data: t.custom_data, items: this.line(price), billing_cycle: { interval: this.prices[price].interval, frequency: 1 },
      current_billing_period: period, scheduled_change: null, canceled_at: null, paused_at: null, next_billed_at: period.ends_at, updated_at: this.stamp(),
    };
    this.subs.set(sub.id, sub);
    Object.assign(t, { status: 'completed', subscription_id: sub.id, billing_period: period, invoice_number: `T-${this.n}`, details: { totals: { grand_total: String(this.prices[price].cents), tax: '0' } }, updated_at: this.stamp() });
    return sub;
  }
  /** The next payment goes through, at whatever price the subscription is on. */
  renew(subId: string, from = Date.now()) {
    const s = this.subs.get(subId)!;
    const price = (s.items as Array<{ price: { id: string } }>)[0].price.id;
    const period = this.period(price, from);
    Object.assign(s, { status: 'active', current_billing_period: period, next_billed_at: period.ends_at, updated_at: this.stamp() });
    const t: Obj = { id: this.id('txn'), status: 'completed', customer_id: s.customer_id, subscription_id: s.id, custom_data: null, currency_code: 'USD', origin: 'subscription_recurring', billing_period: period, invoice_number: `R-${this.n}`, details: { totals: { grand_total: String(this.prices[price].cents), tax: '0' } }, created_at: this.stamp() };
    this.txns.set(t.id, t);
    return t;
  }
  change(subId: string, patch: Record<string, unknown>) {
    return Object.assign(this.subs.get(subId)!, patch, { updated_at: this.stamp() });
  }

  handle(method: string, path: string, body: Record<string, unknown>): { status: number; json: unknown } {
    this.calls.push(`${method} ${path}`);
    const ok = (data: unknown) => ({ status: 200, json: { data } });
    const no = (status: number, code: string, detail: string) => ({ status, json: { error: { code, detail } } });
    if (this.down) return no(503, 'service_unavailable', 'try later');
    const [, kind, id, action] = path.split('?')[0].split('/');
    if (kind === 'customers' && method === 'POST' && action === 'portal-sessions')
      return ok({ urls: { general: { overview: 'https://sandbox-customer-portal.paddle.com/x' }, subscriptions: ((body.subscription_ids as string[]) ?? []).map((s) => ({ id: s, cancel_subscription: 'https://p/c', update_subscription_payment_method: 'https://p/u' })) } });
    if (kind === 'customers' && method === 'POST') {
      const same = [...this.customers.values()].find((c) => c.email === body.email);
      if (same) return no(409, 'customer_already_exists', `customer email conflicts with customer of id ${same.id}`);
      const c: Obj = { id: this.id('ctm'), ...body };
      this.customers.set(c.id, c);
      return ok(c);
    }
    if (kind === 'transactions' && method === 'POST') {
      const price = (body.items as Array<{ price_id: string }>)[0].price_id;
      if (!this.prices[price]) return no(404, 'entity_not_found', price);
      const t: Obj = { id: this.id('txn'), status: 'ready', subscription_id: null, currency_code: 'USD', origin: 'api', created_at: this.stamp(), ...body };
      this.txns.set(t.id, t);
      return ok(t);
    }
    if (kind === 'transactions' && id) return action === 'invoice' ? ok({ url: 'https://paddle.test/invoice.pdf' }) : this.txns.has(id) ? ok(this.txns.get(id)) : no(404, 'entity_not_found', id);
    if (kind === 'subscriptions' && !id) return ok([...this.subs.values()].filter((s) => path.includes(s.customer_id as string)));
    if (kind === 'transactions') return ok([...this.txns.values()].filter((t) => path.includes(t.customer_id as string) && t.status === 'completed'));
    const s = this.subs.get(id);
    if (!s) return no(404, 'entity_not_found', id);
    if (method === 'GET') return ok(s);
    if (action === 'cancel') return ok(this.change(id, { scheduled_change: { action: 'cancel', effective_at: (s.current_billing_period as { ends_at: string }).ends_at }, next_billed_at: null }));
    if (action === 'resume') return ok(this.change(id, { status: 'active', paused_at: null }));
    if (method === 'PATCH') {
      const items = body.items as Array<{ price_id: string }> | undefined;
      const extra = items ? { items: this.line(items[0].price_id), billing_cycle: { interval: this.prices[items[0].price_id].interval, frequency: 1 }, current_billing_period: this.period(items[0].price_id) } : {};
      return ok(this.change(id, { ...('scheduled_change' in body ? { scheduled_change: null } : {}), ...extra }));
    }
    return no(405, 'method', method);
  }
}

/* ───────────────────────── host ───────────────────────── */
type Handler = (req: Request) => Promise<Response>;
export const SECRET = 'pdl_ntfset_test';
export const CRON = 'cron-secret-for-tests';

export async function startFunctions(database: Db, paddle: FakePaddle, env: Record<string, string> = {}) {
  useDatabase(database);
  const vars: Record<string, string> = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', PADDLE_ENV: 'sandbox', PADDLE_API_KEY: 'pdl_sdbx_apikey_test', PADDLE_WEBHOOK_SECRET: SECRET, BILLING_CRON_SECRET: CRON, SITE_URL: 'http://localhost:5191', ...env };
  let last: Handler | null = null;
  vi.stubGlobal('Deno', { env: { get: (k: string) => vars[k] }, serve: (h: Handler) => void (last = h) });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const u = new URL(url);
    if (u.host !== 'sandbox-api.paddle.com') throw new Error(`the test tried to reach ${u.host}`);
    const r = paddle.handle(init.method ?? 'GET', u.pathname + u.search, init.body ? JSON.parse(String(init.body)) : {});
    return new Response(JSON.stringify(r.json), { status: r.status });
  });
  const load = async (name: string): Promise<Handler> => {
    last = null;
    vi.resetModules();
    await import(`../functions/${name}/index.ts`);
    return last!;
  };
  const fns = { checkout: await load('billing-checkout'), manage: await load('billing-manage'), webhook: await load('billing-webhook'), reconcile: await load('billing-reconcile') };
  const post = async (h: Handler, user: string | null, body: unknown) => {
    const r = await h(new Request('http://fn', { method: 'POST', headers: user ? { Authorization: `Bearer ${user}` } : {}, body: JSON.stringify(body) }));
    return { status: r.status, ...((await r.json()) as Record<string, unknown>) } as { status: number; message?: string; error?: string; transactionId?: string; confirmed?: boolean; url?: string; restored?: number };
  };
  return { ...fns, vars, buy: (u: string | null, plan: string) => post(fns.checkout, u, { plan }), act: (u: string | null, action: string, more: object = {}) => post(fns.manage, u, { action, ...more }) };
}
