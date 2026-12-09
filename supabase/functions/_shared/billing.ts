// Shared helpers for the billing Edge Functions (Deno).
//
// Secrets (set with `supabase secrets set …`, never in the frontend):
//   STRIPE_SECRET_KEY        sk_test_… while testing. sk_live_… only after approval.
//   STRIPE_WEBHOOK_SECRET    whsec_… for the billing-webhook endpoint.
//   BILLING_ALLOW_LIVE       must be "true" AND billing_settings.live_enabled = 'true' for live keys.
//   SITE_URL                 e.g. https://studyland.app (return URLs after checkout/portal).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import Stripe from 'https://esm.sh/stripe@17.7.0?target=deno';
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export class BillingError extends Error {
  constructor(public code: string, message: string, public status = 400) {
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

/**
 * Stripe client with the live-mode lock: a live key is refused unless the operator enabled
 * live billing in BOTH the function secrets and the database.
 */
export async function stripe(db: SupabaseClient) {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new BillingError('not_configured', 'Payments are not set up yet.', 503);
  const live = key.startsWith('sk_live_') || key.startsWith('rk_live_');
  if (live) {
    const { data } = await db.from('billing_settings').select('value').eq('key', 'live_enabled').maybeSingle();
    if (Deno.env.get('BILLING_ALLOW_LIVE') !== 'true' || data?.value !== 'true') {
      throw new BillingError('live_locked', 'Live payments are not enabled yet.', 503);
    }
  }
  return { client: new Stripe(key, { apiVersion: '2024-12-18.acacia', httpClient: Stripe.createFetchHttpClient() }), live };
}

export const site = () => (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '');

/** Find or create the provider customer for a user. */
export async function customerFor(db: SupabaseClient, s: Stripe, userId: string, email: string | undefined, live: boolean) {
  const { data } = await db.from('billing_customers').select('customer_id').eq('user_id', userId).maybeSingle();
  if (data?.customer_id) return data.customer_id as string;
  const c = await s.customers.create({ email, metadata: { user_id: userId } }, { idempotencyKey: `customer:${userId}` });
  await db.from('billing_customers').insert({ user_id: userId, customer_id: c.id, livemode: live });
  return c.id;
}

const ts = (sec: number | null | undefined) => (sec ? new Date(sec * 1000).toISOString() : null);

/** Write a provider subscription into our table (the only path that grants Plus). */
export async function saveSubscription(db: SupabaseClient, sub: Stripe.Subscription, eventAt: number) {
  const userId = (sub.metadata?.user_id as string | undefined) ?? (await userForCustomer(db, String(sub.customer)));
  if (!userId) throw new Error(`no user for customer ${sub.customer}`);
  const item = sub.items.data[0];
  // Stripe moved the period onto items in newer API versions; read either.
  const start = (item as unknown as { current_period_start?: number }).current_period_start ?? (sub as unknown as { current_period_start?: number }).current_period_start;
  const end = (item as unknown as { current_period_end?: number }).current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
  const { error } = await db.rpc('billing_upsert_subscription', {
    p_user: userId,
    p_provider_sub: sub.id,
    p_price: item.price.id,
    p_status: sub.status,
    p_period_start: ts(start),
    p_period_end: ts(end),
    p_cancel_at_period_end: sub.cancel_at_period_end,
    p_canceled_at: ts(sub.canceled_at),
    p_ended_at: ts(sub.ended_at),
    p_livemode: sub.livemode,
    p_event_at: new Date(eventAt * 1000).toISOString(),
  });
  if (error) throw error;
}

export async function userForCustomer(db: SupabaseClient, customerId: string) {
  const { data } = await db.from('billing_customers').select('user_id').eq('customer_id', customerId).maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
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
