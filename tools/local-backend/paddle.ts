/**
 * Real Paddle SANDBOX for the local backend: the actual Edge Functions from supabase/functions, the local
 * database, and Paddle's sandbox API. Switched on by PADDLE_API_KEY in .env.sandbox; refuses anything that
 * isn't a sandbox key, so it can never charge or touch the live account.
 *
 * Paddle can't call a webhook on this computer, so its event stream is read instead and every event is signed
 * and handed to the real billing-webhook function, exactly as Paddle would send it.
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import type { Db } from '../../supabase/tests/harness';
import { useDatabase } from '../../supabase/tests/functions-db';
import { signForTest } from '../../supabase/functions/_shared/paddle-core';
import { LAUNCH } from '../../src/game/pricing';

const API = 'https://sandbox-api.paddle.com';
type Handler = (req: Request) => Promise<Response>;
type Entity = { id: string; [k: string]: unknown };

function sandboxKey(): string | null {
  let key = '';
  try {
    key = /^PADDLE_API_KEY=(.*)$/m.exec(readFileSync('.env.sandbox', 'utf8'))?.[1]?.trim() ?? '';
  } catch {
    return null;
  }
  if (!key) return null;
  if (!key.startsWith('pdl_sdbx_')) throw new Error('PADDLE_API_KEY in .env.sandbox is not a sandbox key (pdl_sdbx_…). Stopped: this tool never uses a live key.');
  return key;
}

export async function startPaddle(db: Db, site: string) {
  const key = sandboxKey();
  if (!key) return null;
  const secret = `local_${randomBytes(16).toString('hex')}`;
  const cron = randomBytes(16).toString('hex');
  const vars: Record<string, string> = {
    SUPABASE_URL: 'http://local', SUPABASE_ANON_KEY: 'local', SUPABASE_SERVICE_ROLE_KEY: 'local',
    PADDLE_ENV: 'sandbox', PADDLE_API_KEY: key, PADDLE_WEBHOOK_SECRET: secret, BILLING_CRON_SECRET: cron, SITE_URL: site,
  };
  let last: Handler | null = null;
  Object.assign(globalThis, { Deno: { env: { get: (k: string) => vars[k] }, serve: (h: Handler) => void (last = h) } });
  useDatabase(db);

  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Paddle-Version': '1' }, body: body ? JSON.stringify(body) : undefined });
    const j = (await r.json().catch(() => ({}))) as { data?: T; error?: { code: string; detail: string } };
    if (!r.ok) throw new Error(`Paddle sandbox: ${method} ${path.split('?')[0]} → ${r.status} ${j.error?.code ?? ''} ${j.error?.detail ?? ''}`);
    return j.data as T;
  };

  // the product and its two launch prices: found if an earlier run made them, created if not
  const tag = { app: 'studyland', set: 'launch' };
  const products = await call<Entity[]>('GET', '/products?status=active&per_page=200');
  const product = products.find((p) => (p.custom_data as typeof tag | null)?.set === tag.set) ?? (await call<Entity>('POST', '/products', { name: 'StudyLand Plus', tax_category: 'standard', custom_data: tag }));
  const prices = await call<Entity[]>('GET', `/prices?product_id=${product.id}&status=active&per_page=200`);
  const price = async (interval: 'month' | 'year', cents: number) =>
    prices.find((p) => (p.billing_cycle as { interval: string } | null)?.interval === interval && (p.unit_price as { amount: string }).amount === String(cents)) ??
    (await call<Entity>('POST', '/prices', { product_id: product.id, description: `Plus, every ${interval}`, unit_price: { amount: String(cents), currency_code: 'USD' }, billing_cycle: { interval, frequency: 1 }, quantity: { minimum: 1, maximum: 1 }, custom_data: tag }));
  const month = await price('month', LAUNCH.monthly);
  const year = await price('year', LAUNCH.yearly);
  await db.admin(`select public.billing_set_price('plus-monthly', $1, $2)`, [LAUNCH.monthly, month.id]);
  await db.admin(`select public.billing_set_price('plus-yearly', $1, $2)`, [LAUNCH.yearly, year.id]);

  const fns: Record<string, Handler> = {};
  const load = async (name: string, mod: () => Promise<unknown>) => {
    last = null;
    await mod();
    fns[name] = last!;
  };
  await load('billing-checkout', () => import('../../supabase/functions/billing-checkout/index'));
  await load('billing-manage', () => import('../../supabase/functions/billing-manage/index'));
  await load('billing-webhook', () => import('../../supabase/functions/billing-webhook/index'));
  await load('billing-reconcile', () => import('../../supabase/functions/billing-reconcile/index'));

  // ── webhooks ──
  type Ev = { event_id: string; event_type: string; data: Entity };
  let after = (await call<Ev[]>('GET', '/events?per_page=1'))[0]?.event_id;
  const hooks: string[] = [];
  let stopped = false; // lets a test see what happens when webhooks don't arrive
  const deliver = async (e: Ev) => {
    const raw = JSON.stringify(e);
    const r = await fns['billing-webhook'](new Request('http://local', { method: 'POST', headers: { 'Paddle-Signature': await signForTest(raw, secret) }, body: raw }));
    const line = `${e.event_type} ${e.data.id} → ${r.status} ${await r.text()}`;
    hooks.push(line);
    console.log('webhook', line);
    return r.status < 500;
  };
  const poll = async () => {
    try {
      if (!stopped) {
        const list = await call<Ev[]>('GET', `/events?order_by=id[ASC]&per_page=50${after ? `&after=${after}` : ''}`);
        for (const e of list) {
          if (!(await deliver(e))) break; // like Paddle: the same event comes again
          after = e.event_id;
        }
      }
    } catch (e) {
      console.warn((e as Error).message);
    }
    setTimeout(poll, 4000);
  };
  void poll();

  /** Things a person would do in Paddle's dashboard. `sub` and `txn` are the tester's newest ones. */
  async function dashboard(what: string, userId: string): Promise<unknown> {
    const [s] = await db.admin<{ id: string }>(`select provider_subscription_id id from public.subscriptions where user_id = $1 order by created_at desc limit 1`, [userId]);
    const [t] = await db.admin<{ id: string }>(`select id from public.billing_invoices where user_id = $1 and status in ('completed', 'paid') order by created_at desc limit 1`, [userId]);
    switch (what) {
      case 'cancel-now':
        return call('POST', `/subscriptions/${s.id}/cancel`, { effective_from: 'immediately' });
      case 'refund': {
        const txn = await call<{ details: { line_items: Entity[] } }>('GET', `/transactions/${t.id}`);
        return call('POST', '/adjustments', { action: 'refund', transaction_id: t.id, reason: 'sandbox test', items: txn.details.line_items.map((l) => ({ item_id: l.id, type: 'full' })) });
      }
      case 'renew-soon':
        return call('PATCH', `/subscriptions/${s.id}`, { next_billed_at: new Date(Date.now() + 31 * 60_000).toISOString(), proration_billing_mode: 'do_not_bill' });
      case 'hooks-off':
      case 'hooks-on':
        stopped = what === 'hooks-off';
        return { stopped };
      case 'reconcile':
        return (await fns['billing-reconcile'](new Request('http://local', { method: 'POST', headers: { 'x-billing-cron': cron } }))).json();
      case 'replay': {
        const e = (await call<Ev[]>('GET', '/events?per_page=1'))[0];
        return { again: await deliver(e), last: hooks.at(-1) };
      }
      default:
        throw new Error(`unknown: ${what}`);
    }
  }
  console.log(`Paddle sandbox ready: ${product.id}, monthly ${month.id}, yearly ${year.id}`);
  return { fns, hooks, dashboard };
}
