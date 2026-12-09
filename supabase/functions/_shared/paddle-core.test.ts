import { describe, expect, it } from 'vitest';
import {
  isHandled,
  keyEnvironment,
  parseSignatureHeader,
  signForTest,
  toAdjustmentArgs,
  toSubscriptionArgs,
  toTransactionArgs,
  userIdFrom,
  verifyPaddleSignature,
  type PaddleSubscription,
} from './paddle-core';

const SECRET = 'pdl_ntfset_test_secret';
const body = JSON.stringify({ event_id: 'evt_01', event_type: 'subscription.activated', data: { id: 'sub_01' } });
const now = 1_765_000_000;

describe('Paddle-Signature', () => {
  it('accepts the exact raw body', async () => {
    const h = await signForTest(body, SECRET, now);
    expect(await verifyPaddleSignature(body, h, SECRET, now)).toEqual({ ok: true });
  });
  it('rejects a tampered body, even by one character or re-serialised JSON', async () => {
    const h = await signForTest(body, SECRET, now);
    expect((await verifyPaddleSignature(body.replace('sub_01', 'sub_02'), h, SECRET, now)).ok).toBe(false);
    expect((await verifyPaddleSignature(JSON.stringify(JSON.parse(body), null, 1), h, SECRET, now)).ok).toBe(false);
  });
  it('rejects the wrong secret, a missing header and garbage', async () => {
    const h = await signForTest(body, 'other', now);
    expect(await verifyPaddleSignature(body, h, SECRET, now)).toEqual({ ok: false, reason: 'mismatch' });
    expect(await verifyPaddleSignature(body, null, SECRET, now)).toEqual({ ok: false, reason: 'missing' });
    expect(await verifyPaddleSignature(body, 'h1=zz', SECRET, now)).toEqual({ ok: false, reason: 'malformed' });
    expect(await verifyPaddleSignature(body, 'ts=1', undefined, now)).toEqual({ ok: false, reason: 'missing' });
  });
  it('rejects old deliveries (replay window)', async () => {
    const h = await signForTest(body, SECRET, now - 3600);
    expect(await verifyPaddleSignature(body, h, SECRET, now)).toEqual({ ok: false, reason: 'expired' });
  });
  it('accepts any h1 during secret rotation', async () => {
    const good = (await signForTest(body, SECRET, now)).split('h1=')[1];
    expect(parseSignatureHeader(`ts=${now};h1=${'0'.repeat(64)};h1=${good}`)?.h1).toHaveLength(2);
    expect((await verifyPaddleSignature(body, `ts=${now};h1=${'0'.repeat(64)};h1=${good}`, SECRET, now)).ok).toBe(true);
  });
});

describe('mapping', () => {
  const uid = '6f1c1c2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f';
  const sub: PaddleSubscription = {
    id: 'sub_01',
    status: 'active',
    customer_id: 'ctm_01',
    custom_data: { user_id: uid },
    items: [{ price: { id: 'pri_month', billing_cycle: { interval: 'month', frequency: 1 } } }],
    current_billing_period: { starts_at: '2026-12-01T00:00:00Z', ends_at: '2027-01-01T00:00:00Z' },
    scheduled_change: { action: 'cancel', effective_at: '2027-01-01T00:00:00Z' },
    updated_at: '2026-12-09T10:00:00Z',
  };
  it('reads the user only from a well-formed custom_data.user_id', () => {
    expect(userIdFrom(sub)).toBe(uid);
    expect(userIdFrom({ custom_data: { user_id: "x' or 1=1" } })).toBeNull();
    expect(userIdFrom({})).toBeNull();
  });
  it('maps a subscription, including a scheduled cancellation and the version stamp', () => {
    const a = toSubscriptionArgs(sub, uid, false);
    expect(a.p_price).toBe('pri_month');
    expect(a.p_interval).toBe('month');
    expect(a.p_scheduled_change).toEqual({ action: 'cancel', effective_at: '2027-01-01T00:00:00Z' });
    expect(a.p_version).toBe('2026-12-09T10:00:00Z');
  });
  it('maps transactions in the smallest currency unit, and failed ones as failed', () => {
    const t = toTransactionArgs(
      { id: 'txn_01', status: 'completed', customer_id: 'ctm_01', subscription_id: 'sub_01', currency_code: 'EUR', details: { totals: { grand_total: '499', tax: '80' } }, created_at: '2026-12-01T00:00:00Z' },
      uid,
    );
    expect(t.p_amount).toBe(499);
    expect(t.p_tax).toBe(80);
    expect(toTransactionArgs({ id: 'txn_02', status: 'past_due', customer_id: null, subscription_id: null, currency_code: 'USD', created_at: '' }, uid, true).p_status).toBe('payment_failed');
  });
  it('maps refunds', () => {
    const a = toAdjustmentArgs({ id: 'adj_01', action: 'refund', type: 'full', transaction_id: 'txn_01', subscription_id: 'sub_01', customer_id: 'ctm_01', status: 'approved', currency_code: 'USD', totals: { total: '499' } }, uid);
    expect(a.p_amount).toBe(499);
    expect(a.p_type).toBe('full');
  });
  it('knows its events and key environments', () => {
    for (const e of ['transaction.completed', 'transaction.payment_failed', 'subscription.created', 'subscription.activated', 'subscription.updated', 'subscription.past_due', 'subscription.paused', 'subscription.resumed', 'subscription.canceled', 'adjustment.created', 'adjustment.updated'])
      expect(isHandled(e), e).toBe(true);
    expect(isHandled('customer.updated')).toBe(false);
    expect(keyEnvironment('pdl_sdbx_apikey_x')).toBe('sandbox');
    expect(keyEnvironment('pdl_live_apikey_x')).toBe('production');
  });
});
