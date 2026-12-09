// POST { action } for the signed-in user's own subscription:
//   'cancel'  → cancel at the end of the paid period (Plus stays until then)
//   'resume'  → undo a pending cancellation
//   'switch'  → { plan } change between monthly and yearly (prorated by the provider)
//   'restore' → re-read subscriptions from the provider and save them ("restore purchases")
//   'portal'  → { url } of the provider's billing portal (payment method, invoices)
// Every change is re-read from the provider and saved, so the page shows the provider's truth.
import { BillingError, admin, handle, json, requireUser, saveSubscription, site, stripe } from '../_shared/billing.ts';

Deno.serve(
  handle(async (req) => {
    const user = await requireUser(req);
    const body = (await req.json().catch(() => ({}))) as { action?: string; plan?: string };
    const db = admin();
    const { client: s } = await stripe(db);
    const { data: cust } = await db.from('billing_customers').select('customer_id').eq('user_id', user.id).maybeSingle();

    if (body.action === 'restore') {
      if (!cust) return json({ restored: 0 });
      const subs = await s.subscriptions.list({ customer: cust.customer_id, status: 'all', limit: 10 });
      for (const sub of subs.data) await saveSubscription(db, sub, Math.floor(Date.now() / 1000));
      return json({ restored: subs.data.length });
    }

    if (body.action === 'portal') {
      if (!cust) throw new BillingError('none', 'There’s no billing account yet.', 404);
      const p = await s.billingPortal.sessions.create({ customer: cust.customer_id, return_url: `${site()}/app/settings/subscription` });
      return json({ url: p.url });
    }

    const { data: row } = await db
      .from('subscriptions')
      .select('provider_subscription_id, status')
      .eq('user_id', user.id)
      .in('status', ['active', 'trialing', 'past_due'])
      .order('current_period_end', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row) throw new BillingError('none', 'You don’t have an active subscription.', 404);
    const id = row.provider_subscription_id as string;

    let sub;
    if (body.action === 'cancel') sub = await s.subscriptions.update(id, { cancel_at_period_end: true });
    else if (body.action === 'resume') sub = await s.subscriptions.update(id, { cancel_at_period_end: false });
    else if (body.action === 'switch') {
      const { data: plan } = await db.from('billing_plans').select('provider_price_id').eq('id', body.plan ?? '').eq('active', true).maybeSingle();
      if (!plan?.provider_price_id) throw new BillingError('plan', 'That plan isn’t available.');
      const current = await s.subscriptions.retrieve(id);
      sub = await s.subscriptions.update(id, {
        items: [{ id: current.items.data[0].id, price: plan.provider_price_id }],
        proration_behavior: 'create_prorations',
        cancel_at_period_end: false,
      });
    } else throw new BillingError('action', 'Unknown action.');

    await saveSubscription(db, sub, Math.floor(Date.now() / 1000));
    return json({ ok: true });
  }),
);
