// Provider → StudyLand. The ONLY way a subscription is written.
// Deploy with `supabase functions deploy billing-webhook --no-verify-jwt` (the provider has no
// Supabase JWT); authenticity comes from the Stripe signature, checked before anything else.
import Stripe from 'https://esm.sh/stripe@17.7.0?target=deno';
import { admin, saveSubscription, stripe, userForCustomer } from '../_shared/billing.ts';

const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  const sig = req.headers.get('Stripe-Signature');
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!sig || !secret) return new Response('unsigned', { status: 400 });
  const raw = await req.text();
  const db = admin();

  let event: Stripe.Event;
  let s: Stripe;
  try {
    s = (await stripe(db)).client;
    event = await s.webhooks.constructEventAsync(raw, sig, secret, undefined, cryptoProvider);
  } catch (e) {
    console.warn('rejected webhook', (e as Error).message);
    return new Response('bad signature', { status: 400 });
  }

  // idempotency: each event id is processed once
  const { error: dup } = await db.from('billing_events').insert({ event_id: event.id, type: event.type, livemode: event.livemode });
  if (dup) {
    const { data } = await db.from('billing_events').select('processed_at').eq('event_id', event.id).maybeSingle();
    if (data?.processed_at) return new Response('ok (duplicate)', { status: 200 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const cs = event.data.object as Stripe.Checkout.Session;
        if (cs.mode === 'subscription' && cs.subscription) {
          const sub = await s.subscriptions.retrieve(String(cs.subscription));
          await saveSubscription(db, sub, event.created);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed': {
        // re-read the live object so out-of-order events converge on the current state
        const sub = await s.subscriptions.retrieve((event.data.object as Stripe.Subscription).id);
        await saveSubscription(db, sub, event.created);
        break;
      }
      case 'invoice.paid':
      case 'invoice.payment_failed':
      case 'invoice.finalized': {
        const inv = event.data.object as Stripe.Invoice;
        const userId = await userForCustomer(db, String(inv.customer));
        if (userId) {
          await db.from('billing_invoices').upsert({
            id: inv.id,
            user_id: userId,
            provider_subscription_id: typeof inv.subscription === 'string' ? inv.subscription : (inv.subscription?.id ?? null),
            amount_cents: inv.amount_paid || inv.amount_due,
            currency: inv.currency,
            status: event.type === 'invoice.payment_failed' ? 'failed' : (inv.status ?? 'open'),
            period_start: inv.period_start ? new Date(inv.period_start * 1000).toISOString() : null,
            period_end: inv.period_end ? new Date(inv.period_end * 1000).toISOString() : null,
            hosted_url: inv.hosted_invoice_url ?? null,
            pdf_url: inv.invoice_pdf ?? null,
          });
        }
        break;
      }
      default:
        break;
    }
    await db.from('billing_events').update({ processed_at: new Date().toISOString(), error: null }).eq('event_id', event.id);
    return new Response('ok', { status: 200 });
  } catch (e) {
    await db.from('billing_events').update({ error: String((e as Error).message).slice(0, 500) }).eq('event_id', event.id);
    console.error(e);
    // non-2xx → the provider retries later
    return new Response('retry', { status: 500 });
  }
});
