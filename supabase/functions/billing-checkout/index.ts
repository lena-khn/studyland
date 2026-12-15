// POST { plan: 'plus-monthly' | 'plus-yearly' } → { transactionId, environment }
//
// Creates a Paddle transaction for the signed-in adult, tied to their Paddle customer and tagged
// with their user id. The app opens Paddle Checkout (Paddle.js overlay) with that transaction id;
// prices, tax and currency are Paddle's. Nothing here unlocks anything: Plus is granted only once
// the subscription is confirmed by Paddle (verified webhook, or a server-side re-read in
// billing-manage `confirm`).
import { BillingError, admin, customerFor, handle, json, paddle, requireUser } from '../_shared/billing.ts';

Deno.serve(
  handle(async (req) => {
    const user = await requireUser(req);
    const { plan } = (await req.json().catch(() => ({}))) as { plan?: string };
    const db = admin();

    // purchase protections: adults only (teens ask a parent/guardian, who subscribes from their own account)
    const { data: prof } = await db.from('profiles').select('age_group').eq('id', user.id).maybeSingle();
    const { data: minAge } = await db.from('billing_settings').select('value').eq('key', 'min_checkout_age_group').maybeSingle();
    if (prof?.age_group !== (minAge?.value ?? 'adult')) throw new BillingError('age', 'Subscriptions can only be bought by an adult account holder.', 403);

    const { data: row } = await db.from('billing_plans').select('id, provider_price_id, active').eq('id', plan ?? '').maybeSingle();
    if (!row || !row.active || !row.provider_price_id || row.id === 'free') throw new BillingError('plan', 'That plan isn’t available yet.', 400);

    // already subscribed (or paused / past due) → manage instead of buying twice
    // (the card-free Plus week doesn't count: someone on it must be able to subscribe)
    const { data: ent } = await db.rpc('has_paid_plus', { u: user.id });
    if (ent === true) throw new BillingError('already', 'You already have StudyLand Plus. Change plans from Settings → Subscription.', 409);
    const { data: open } = await db.from('subscriptions').select('status').eq('user_id', user.id).in('status', ['paused', 'past_due']).limit(1);
    if (open?.length) throw new BillingError('already', 'You have a subscription that needs attention. Open Settings → Subscription to resume it or update your card.', 409);

    // a little rate limit: at most 10 checkout attempts an hour
    const { count } = await db.from('billing_checkouts').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gt('created_at', new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= 10) throw new BillingError('rate', 'Too many checkout attempts. Try again in a little while.', 429);

    const p = await paddle(db);
    const customer = await customerFor(db, p, user.id, user.email);
    const txn = await p.post<{ id: string }>('/transactions', {
      items: [{ price_id: row.provider_price_id, quantity: 1 }],
      customer_id: customer,
      collection_mode: 'automatic',
      custom_data: { user_id: user.id, plan: row.id },
    });
    await db.from('billing_checkouts').insert({ user_id: user.id, plan_id: row.id, session_id: txn.id, transaction_id: txn.id, livemode: p.live, status: 'pending' });
    return json({ transactionId: txn.id, environment: p.live ? 'production' : 'sandbox' });
  }),
);
