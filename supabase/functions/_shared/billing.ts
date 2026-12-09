// Shared helpers for the billing Edge Functions (Deno), Paddle Billing.
//
// Secrets (set with `supabase secrets set …`, never in the frontend):
//   PADDLE_API_KEY          server API key. pdl_sdbx_apikey_… in sandbox; pdl_live_apikey_… only after approval.
//   PADDLE_WEBHOOK_SECRET   the notification destination's secret key (pdl_ntfset_…).
//   PADDLE_ENV              'sandbox' (default) or 'production'.
//   BILLING_ALLOW_LIVE      must be "true" AND billing_settings.live_enabled = 'true' for production.
//   BILLING_CRON_SECRET     shared secret for billing-reconcile (scheduled job).
//   SITE_URL                e.g. https://studyland.app (CORS origin and portal return links).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
//
// The browser only ever gets: a transaction id to open Paddle Checkout with (plus Paddle's public
// client-side token, which the frontend has on its own), and short-lived portal / invoice URLs.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { keyEnvironment, toSubscriptionArgs, toTransactionArgs, userIdFrom, type PaddleSubscription, type PaddleTransaction } from './paddle-core.ts';

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export class BillingError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function admin(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
}

/** The signed-in user behind the request (verified by Supabase Auth). */
export async function requireUser(req: Request) {
  const auth = req.headers.get('Authorization');
  if (!auth) throw new BillingError('auth', 'Sign in first.', 401);
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new BillingError('auth', 'Sign in first.', 401);
  return data.user;
}

export const site = () => (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '');

/* ───────────────────────── Paddle API ───────────────────────── */

export interface Paddle {
  live: boolean;
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
}

export class PaddleApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public detail: string,
  ) {
    super(`paddle ${status} ${code}: ${detail}`);
  }
}

/**
 * Paddle client with the live-payments lock: production is refused unless the operator enabled it in
 * BOTH the function secrets (PADDLE_ENV=production, BILLING_ALLOW_LIVE=true) and the database
 * (billing_settings.live_enabled = 'true'), and the key is a live key.
 */
export async function paddle(db: SupabaseClient): Promise<Paddle> {
  const key = Deno.env.get('PADDLE_API_KEY');
  if (!key) throw new BillingError('not_configured', 'Payments are not set up yet.', 503);
  const env = Deno.env.get('PADDLE_ENV') === 'production' ? 'production' : 'sandbox';
  const keyEnv = keyEnvironment(key);
  if (keyEnv !== 'unknown' && keyEnv !== env) throw new BillingError('not_configured', 'Payment keys and environment don’t match.', 503);
  const live = env === 'production';
  if (live) {
    const { data } = await db.from('billing_settings').select('value').eq('key', 'live_enabled').maybeSingle();
    if (Deno.env.get('BILLING_ALLOW_LIVE') !== 'true' || data?.value !== 'true') throw new BillingError('live_locked', 'Live payments are not enabled yet.', 503);
  }
  const base = live ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Paddle-Version': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const j = (await r.json().catch(() => ({}))) as { data?: T; error?: { code?: string; detail?: string } };
    if (!r.ok) throw new PaddleApiError(r.status, j.error?.code ?? 'error', j.error?.detail ?? r.statusText);
    return j.data as T;
  }
  return {
    live,
    get: (p) => call('GET', p),
    post: (p, b) => call('POST', p, b),
    patch: (p, b) => call('PATCH', p, b),
  };
}

/** Find or create the Paddle customer for a user (one per user, reused across devices). */
export async function customerFor(db: SupabaseClient, p: Paddle, userId: string, email: string | undefined) {
  const { data } = await db.from('billing_customers').select('customer_id').eq('user_id', userId).maybeSingle();
  if (data?.customer_id) return data.customer_id as string;
  if (!email) throw new BillingError('email', 'Your account needs an email address to subscribe.', 400);
  let id: string;
  try {
    const c = await p.post<{ id: string }>('/customers', { email, custom_data: { user_id: userId } });
    id = c.id;
  } catch (e) {
    // the email already has a Paddle customer (e.g. an earlier attempt): reuse it
    if (e instanceof PaddleApiError && e.code === 'customer_already_exists') {
      const m = /ctm_[a-z0-9]+/i.exec(e.detail);
      if (!m) throw e;
      id = m[0];
    } else throw e;
  }
  // the customer id must never be shared between two StudyLand accounts
  const { error } = await db.from('billing_customers').insert({ user_id: userId, provider: 'paddle', customer_id: id, livemode: p.live });
  if (error) throw new BillingError('customer', 'That email is already used for billing by another StudyLand account. Contact support.', 409);
  return id;
}

export async function userForCustomer(db: SupabaseClient, customerId: string | null | undefined) {
  if (!customerId) return null;
  const { data } = await db.from('billing_customers').select('user_id').eq('customer_id', customerId).maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
}

/**
 * The owner of a Paddle object. The customer → user link we stored is authoritative; custom_data
 * (set by us at checkout) is only accepted when it agrees with it or no link exists yet.
 */
export async function ownerOf(db: SupabaseClient, obj: { customer_id?: string | null; custom_data?: Record<string, unknown> | null }) {
  const byCustomer = await userForCustomer(db, obj.customer_id);
  const byData = userIdFrom(obj);
  if (byCustomer) return byCustomer;
  return byData;
}

/** Re-read a subscription from Paddle and save it. The only path that grants Plus. */
export async function syncSubscription(db: SupabaseClient, p: Paddle, subscriptionId: string, knownUser?: string) {
  const sub = await p.get<PaddleSubscription>(`/subscriptions/${encodeURIComponent(subscriptionId)}`);
  const user = knownUser ?? (await ownerOf(db, sub));
  if (!user) throw new Error(`no StudyLand user for subscription ${sub.id}`);
  if (knownUser) {
    const owner = await ownerOf(db, sub);
    if (owner && owner !== knownUser) throw new BillingError('owner', 'That subscription belongs to another account.', 403);
  }
  const { data, error } = await db.rpc('billing_save_subscription', toSubscriptionArgs(sub, user, p.live));
  if (error) throw error;
  return { sub, user, result: data as 'saved' | 'stale' };
}

export async function saveTransaction(db: SupabaseClient, t: PaddleTransaction, failed = false) {
  const user = await ownerOf(db, t);
  if (!user) return null;
  const { error } = await db.rpc('billing_save_transaction', toTransactionArgs(t, user, failed));
  if (error) throw error;
  return user;
}

export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof BillingError) return json({ error: e.code, message: e.message }, e.status);
      console.error(e);
      return json({ error: 'server', message: 'Something went wrong on our side. You have not been charged.' }, 500);
    }
  };
}
