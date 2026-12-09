// Scheduled safety net for missed or failed webhooks. Re-reads from Paddle:
//   1. every subscription that could currently grant Plus, or whose period just turned over,
//      or that hasn't been synced for a day (billing_due_for_reconcile);
//   2. the entities of webhook events that failed and were never processed;
//   3. pending checkouts that were paid but never confirmed.
// Abandoned checkouts older than a day are marked abandoned.
//
// Deploy with `--no-verify-jwt` and call it on a schedule (pg_cron + pg_net, or any cron) with
// header `x-billing-cron: <BILLING_CRON_SECRET>`. See docs/BILLING.md.
import { admin, paddle, saveTransaction, syncSubscription } from '../_shared/billing.ts';
import type { PaddleTransaction } from '../_shared/paddle-core.ts';

function sameSecret(a: string | null, b: string | undefined) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  if (!sameSecret(req.headers.get('x-billing-cron'), Deno.env.get('BILLING_CRON_SECRET'))) return new Response('forbidden', { status: 403 });
  const db = admin();
  const p = await paddle(db);
  const out = { subscriptions: 0, events: 0, checkouts: 0, errors: 0 };

  const { data: due } = await db.rpc('billing_due_for_reconcile', { p_limit: 300 });
  for (const r of (due ?? []) as Array<{ provider_subscription_id: string; user_id: string }>) {
    try {
      await syncSubscription(db, p, r.provider_subscription_id, r.user_id);
      out.subscriptions++;
    } catch (e) {
      out.errors++;
      console.warn('reconcile sub', r.provider_subscription_id, (e as Error).message);
    }
  }

  const { data: failed } = await db.from('billing_events').select('event_id, type, entity_id, attempts').is('processed_at', null).lt('attempts', 8).order('received_at').limit(100);
  for (const ev of failed ?? []) {
    try {
      if (ev.entity_id?.startsWith('sub_')) await syncSubscription(db, p, ev.entity_id);
      else if (ev.entity_id?.startsWith('txn_')) {
        const t = await p.get<PaddleTransaction>(`/transactions/${ev.entity_id}`);
        await saveTransaction(db, t, ev.type === 'transaction.payment_failed');
        if (t.subscription_id) await syncSubscription(db, p, t.subscription_id);
      }
      // adjustments are re-delivered by Paddle; their subscriptions are covered by step 1
      await db.from('billing_events').update({ processed_at: new Date().toISOString(), error: null }).eq('event_id', ev.event_id);
      out.events++;
    } catch (e) {
      out.errors++;
      await db.from('billing_events').update({ attempts: (ev.attempts ?? 0) + 1, error: String((e as Error).message).slice(0, 500) }).eq('event_id', ev.event_id);
    }
  }

  const { data: pending } = await db.from('billing_checkouts').select('id, user_id, transaction_id, created_at').eq('status', 'pending').not('transaction_id', 'is', null).limit(100);
  for (const c of pending ?? []) {
    try {
      const t = await p.get<PaddleTransaction>(`/transactions/${c.transaction_id}`);
      if (['paid', 'completed'].includes(t.status)) {
        await saveTransaction(db, t);
        if (t.subscription_id) await syncSubscription(db, p, t.subscription_id, c.user_id);
        out.checkouts++;
      } else if (Date.parse(c.created_at) < Date.now() - 86400_000) {
        await db.from('billing_checkouts').update({ status: 'abandoned', updated_at: new Date().toISOString() }).eq('id', c.id);
      }
    } catch (e) {
      out.errors++;
      console.warn('reconcile checkout', c.transaction_id, (e as Error).message);
    }
  }

  return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
});
