// Paddle → StudyLand. Deploy with `supabase functions deploy billing-webhook --no-verify-jwt`
// (Paddle has no Supabase JWT); authenticity comes from the Paddle-Signature header, checked
// against the RAW body before anything is parsed or stored.
//
// * Each event id is processed once (billing_events). A replay of a processed event is a 200 no-op;
//   a previously failed one is retried.
// * Subscription events re-read the subscription from Paddle's API, so delayed and out-of-order
//   events converge on Paddle's current state; billing_save_subscription also ignores older
//   versions (Paddle `updated_at`).
// * Errors return 500 so Paddle retries; billing-reconcile catches anything that never arrives.
import { admin, ownerOf, paddle, saveTransaction, syncSubscription } from '../_shared/billing.ts';
import { PADDLE_EVENTS, isHandled, toAdjustmentArgs, verifyPaddleSignature, type PaddleAdjustment, type PaddleEvent, type PaddleTransaction } from '../_shared/paddle-core.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  const raw = await req.text();
  const check = await verifyPaddleSignature(raw, req.headers.get('Paddle-Signature'), Deno.env.get('PADDLE_WEBHOOK_SECRET'));
  if (!check.ok) {
    console.warn('rejected webhook:', check.reason);
    return new Response('bad signature', { status: 400 });
  }

  let event: PaddleEvent<Record<string, unknown>>;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response('bad body', { status: 400 });
  }
  if (!event?.event_id || !event.event_type) return new Response('bad body', { status: 400 });
  const db = admin();
  const entity = typeof event.data?.id === 'string' ? (event.data.id as string) : null;

  // idempotency: insert first; a processed duplicate stops here
  const { error: dup } = await db.from('billing_events').insert({
    provider: 'paddle',
    event_id: event.event_id,
    type: event.event_type,
    occurred_at: event.occurred_at,
    entity_id: entity,
    livemode: Deno.env.get('PADDLE_ENV') === 'production',
  });
  if (dup) {
    const { data } = await db.from('billing_events').select('processed_at').eq('provider', 'paddle').eq('event_id', event.event_id).maybeSingle();
    if (data?.processed_at) return new Response('ok (duplicate)', { status: 200 });
  }
  if (!isHandled(event.event_type)) {
    await db.from('billing_events').update({ processed_at: new Date().toISOString() }).eq('provider', 'paddle').eq('event_id', event.event_id);
    return new Response('ok (ignored)', { status: 200 });
  }

  try {
    const p = await paddle(db);
    const kind = PADDLE_EVENTS[event.event_type];
    if (kind === 'subscription') {
      await syncSubscription(db, p, entity!);
    } else if (kind === 'transaction') {
      const t = event.data as unknown as PaddleTransaction;
      const failed = event.event_type === 'transaction.payment_failed' || event.event_type === 'transaction.past_due';
      await saveTransaction(db, t, failed);
      // a completed payment (first or renewal) moves the subscription period: re-read it
      if (!failed && t.subscription_id) await syncSubscription(db, p, t.subscription_id).catch((e) => console.warn('sync after txn', e));
    } else if (kind === 'adjustment') {
      const a = event.data as unknown as PaddleAdjustment;
      const user = await ownerOf(db, { customer_id: a.customer_id });
      const { error } = await db.rpc('billing_save_adjustment', toAdjustmentArgs(a, user));
      if (error) throw error;
      // keep Paddle's own subscription state in step too (a refund may come with a cancellation)
      if (a.subscription_id) await syncSubscription(db, p, a.subscription_id).catch((e) => console.warn('sync after adjustment', e));
    }
    await db.from('billing_events').update({ processed_at: new Date().toISOString(), error: null }).eq('provider', 'paddle').eq('event_id', event.event_id);
    return new Response('ok', { status: 200 });
  } catch (e) {
    await db
      .from('billing_events')
      .update({ error: String((e as Error).message).slice(0, 500) })
      .eq('provider', 'paddle')
      .eq('event_id', event.event_id);
    console.error(e);
    return new Response('retry', { status: 500 });
  }
});
