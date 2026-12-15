// POST { action, … } for the signed-in user's own subscription. Every change is made at Paddle and
// then re-read from Paddle and saved, so the app always shows Paddle's truth.
//
//   'confirm' { transactionId } → after Paddle Checkout reports success: re-read the transaction
//             server-side, check it is this user's and paid, and save its subscription. This is the
//             fast path; the webhook does the same thing independently.
//   'cancel'  → cancel at the end of the paid period (Plus stays until then)
//   'resume'  → undo a scheduled cancellation, or resume a paused subscription
//   'switch'  { plan } → move between monthly and yearly (prorated by Paddle)
//   'restore' → re-read every subscription for this customer from Paddle ("restore purchases")
//   'portal'  → { url, urls } of the Paddle customer portal (payment method, invoices, cancel)
//   'invoice' { transactionId } → { url } a short-lived PDF invoice link for one of your payments
import { BillingError, admin, handle, json, paddle, requireUser, saveTransaction, syncSubscription } from '../_shared/billing.ts';
import type { PaddleSubscription, PaddleTransaction } from '../_shared/paddle-core.ts';

const TXN = /^txn_[a-z0-9]+$/i;

Deno.serve(
  handle(async (req) => {
    const user = await requireUser(req);
    const body = (await req.json().catch(() => ({}))) as { action?: string; plan?: string; transactionId?: string };
    const db = admin();
    const p = await paddle(db);
    const { data: cust } = await db.from('billing_customers').select('customer_id').eq('user_id', user.id).maybeSingle();

    if (body.action === 'confirm') {
      if (!body.transactionId || !TXN.test(body.transactionId)) throw new BillingError('txn', 'Unknown payment.');
      const { data: mine } = await db.from('billing_checkouts').select('id').eq('user_id', user.id).eq('transaction_id', body.transactionId).maybeSingle();
      const t = await p.get<PaddleTransaction>(`/transactions/${body.transactionId}`);
      // it must be ours: started by this user, for this user's Paddle customer
      if (!mine || !cust || t.customer_id !== cust.customer_id) throw new BillingError('owner', 'That payment belongs to another account.', 403);
      await saveTransaction(db, t);
      if (!['paid', 'completed'].includes(t.status) || !t.subscription_id) return json({ confirmed: false, status: t.status });
      const { result } = await syncSubscription(db, p, t.subscription_id, user.id);
      const { data: plus } = await db.rpc('has_paid_plus', { u: user.id });
      return json({ confirmed: plus === true, result });
    }

    if (body.action === 'restore') {
      if (!cust) return json({ restored: 0 });
      const subs = await p.get<PaddleSubscription[]>(`/subscriptions?customer_id=${encodeURIComponent(cust.customer_id)}&per_page=20`);
      for (const s of subs) await syncSubscription(db, p, s.id, user.id);
      const txns = await p.get<PaddleTransaction[]>(`/transactions?customer_id=${encodeURIComponent(cust.customer_id)}&status=completed,past_due&per_page=30`);
      for (const t of txns) await saveTransaction(db, t, t.status === 'past_due');
      return json({ restored: subs.length });
    }

    if (body.action === 'invoice') {
      if (!body.transactionId || !TXN.test(body.transactionId)) throw new BillingError('txn', 'Unknown payment.');
      const { data: row } = await db.from('billing_invoices').select('id').eq('id', body.transactionId).eq('user_id', user.id).maybeSingle();
      if (!row) throw new BillingError('txn', 'Unknown payment.', 404);
      const inv = await p.get<{ url: string }>(`/transactions/${body.transactionId}/invoice`);
      return json({ url: inv.url });
    }

    const { data: subs } = await db
      .from('subscriptions')
      .select('provider_subscription_id, status, scheduled_change')
      .eq('user_id', user.id)
      .in('status', ['active', 'trialing', 'past_due', 'paused'])
      .order('current_period_end', { ascending: false, nullsFirst: false })
      .limit(1);
    const row = subs?.[0];

    if (body.action === 'portal') {
      if (!cust) throw new BillingError('none', 'There’s no billing account yet.', 404);
      const session = await p.post<{ urls: { general: { overview: string }; subscriptions: Array<{ id: string; cancel_subscription: string; update_subscription_payment_method: string }> } }>(
        `/customers/${encodeURIComponent(cust.customer_id)}/portal-sessions`,
        row ? { subscription_ids: [row.provider_subscription_id] } : {},
      );
      const s = session.urls.subscriptions?.[0];
      return json({ url: session.urls.general.overview, paymentMethodUrl: s?.update_subscription_payment_method ?? null, cancelUrl: s?.cancel_subscription ?? null });
    }

    if (!row) throw new BillingError('none', 'You don’t have an active subscription.', 404);
    const id = encodeURIComponent(row.provider_subscription_id as string);

    if (body.action === 'cancel') {
      await p.post(`/subscriptions/${id}/cancel`, { effective_from: 'next_billing_period' });
    } else if (body.action === 'resume') {
      if (row.status === 'paused') await p.post(`/subscriptions/${id}/resume`, { effective_from: 'immediately' });
      else await p.patch(`/subscriptions/${id}`, { scheduled_change: null });
    } else if (body.action === 'switch') {
      if (row.status !== 'active' && row.status !== 'trialing') throw new BillingError('state', 'Sort out the subscription first, then switch.');
      const { data: plan } = await db.from('billing_plans').select('provider_price_id').eq('id', body.plan ?? '').eq('active', true).neq('id', 'free').maybeSingle();
      if (!plan?.provider_price_id) throw new BillingError('plan', 'That plan isn’t available.');
      await p.patch(`/subscriptions/${id}`, {
        items: [{ price_id: plan.provider_price_id, quantity: 1 }],
        proration_billing_mode: 'prorated_immediately',
        scheduled_change: null,
      });
    } else throw new BillingError('action', 'Unknown action.');

    await syncSubscription(db, p, row.provider_subscription_id as string, user.id);
    return json({ ok: true });
  }),
);
