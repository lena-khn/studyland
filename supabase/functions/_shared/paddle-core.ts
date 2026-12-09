// Paddle Billing: the pure parts (no Deno, no network), shared by the Edge Functions and the tests.
//
// * verifyPaddleSignature: checks the `Paddle-Signature` header (ts=…;h1=…) against the RAW body,
//   with Web Crypto HMAC-SHA256 and a constant-time compare. Several h1 values are allowed while
//   a secret is being rotated.
// * toSubscriptionArgs / toTransactionArgs / toAdjustmentArgs: map Paddle objects to the arguments
//   of the service-role SQL writers (billing_save_subscription, …).
// * PADDLE_EVENTS: the event types we subscribe to, and what each one makes us do.

export interface PaddleSubscription {
  id: string;
  status: 'active' | 'canceled' | 'past_due' | 'paused' | 'trialing';
  customer_id: string;
  custom_data?: Record<string, unknown> | null;
  items: Array<{ price: { id: string; billing_cycle?: { interval: string; frequency: number } | null } }>;
  billing_cycle?: { interval: string; frequency: number } | null;
  current_billing_period?: { starts_at: string; ends_at: string } | null;
  scheduled_change?: { action: 'cancel' | 'pause' | 'resume'; effective_at: string; resume_at?: string | null } | null;
  canceled_at?: string | null;
  paused_at?: string | null;
  next_billed_at?: string | null;
  started_at?: string | null;
  updated_at: string;
}

export interface PaddleTransaction {
  id: string;
  status: 'draft' | 'ready' | 'billed' | 'paid' | 'completed' | 'canceled' | 'past_due';
  customer_id: string | null;
  subscription_id: string | null;
  custom_data?: Record<string, unknown> | null;
  currency_code: string;
  origin?: string | null;
  invoice_number?: string | null;
  billing_period?: { starts_at: string; ends_at: string } | null;
  details?: { totals?: { grand_total?: string; total?: string; tax?: string } | null } | null;
  created_at: string;
  updated_at?: string;
}

export interface PaddleAdjustment {
  id: string;
  action: 'refund' | 'credit' | 'chargeback' | 'chargeback_reverse' | 'chargeback_warning' | 'credit_reverse';
  type?: 'full' | 'partial' | null;
  transaction_id: string;
  subscription_id: string | null;
  customer_id: string;
  reason?: string | null;
  status: 'pending_approval' | 'approved' | 'rejected' | 'reversed';
  currency_code: string;
  totals?: { total?: string; currency_code?: string } | null;
}

export interface PaddleEvent<T = unknown> {
  event_id: string;
  event_type: string;
  occurred_at: string;
  notification_id?: string;
  data: T;
}

/* ───────────────────────── signature ───────────────────────── */

export function parseSignatureHeader(header: string | null | undefined): { ts: number; h1: string[] } | null {
  if (!header) return null;
  let ts = NaN;
  const h1: string[] = [];
  for (const part of header.split(';')) {
    const [k, v] = part.split('=', 2).map((x) => x?.trim());
    if (!k || !v) continue;
    if (k === 'ts') ts = Number(v);
    else if (k === 'h1' && /^[0-9a-f]+$/i.test(v)) h1.push(v.toLowerCase());
  }
  if (!Number.isFinite(ts) || !h1.length) return null;
  return { ts, h1 };
}

const enc = new TextEncoder();

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export type SignatureResult = { ok: true } | { ok: false; reason: 'missing' | 'malformed' | 'expired' | 'mismatch' };

/**
 * Verify a Paddle webhook. `raw` must be the exact request body text (never re-serialized JSON).
 * `toleranceSec` bounds replays of old deliveries; duplicates inside it are caught by event id.
 */
export async function verifyPaddleSignature(raw: string, header: string | null | undefined, secret: string | undefined, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 300): Promise<SignatureResult> {
  if (!header || !secret) return { ok: false, reason: 'missing' };
  const parsed = parseSignatureHeader(header);
  if (!parsed) return { ok: false, reason: 'malformed' };
  if (Math.abs(nowSec - parsed.ts) > toleranceSec) return { ok: false, reason: 'expired' };
  const expected = await hmacHex(secret, `${parsed.ts}:${raw}`);
  return parsed.h1.some((h) => safeEqual(h, expected)) ? { ok: true } : { ok: false, reason: 'mismatch' };
}

/** For tests and local tooling: the header Paddle would send for this body. */
export async function signForTest(raw: string, secret: string, ts = Math.floor(Date.now() / 1000)) {
  return `ts=${ts};h1=${await hmacHex(secret, `${ts}:${raw}`)}`;
}

/* ───────────────────────── mapping ───────────────────────── */

const cents = (v: string | number | null | undefined) => {
  const n = typeof v === 'number' ? v : Number.parseInt(v ?? '0', 10);
  return Number.isFinite(n) ? n : 0;
};

/** The StudyLand user a Paddle object belongs to, from the custom data we set at checkout. */
export function userIdFrom(obj: { custom_data?: Record<string, unknown> | null } | null | undefined): string | null {
  const v = obj?.custom_data?.['user_id'];
  return typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

export function toSubscriptionArgs(sub: PaddleSubscription, userId: string, livemode: boolean) {
  const price = sub.items?.[0]?.price;
  const cycle = sub.billing_cycle ?? price?.billing_cycle ?? null;
  return {
    p_user: userId,
    p_provider_sub: sub.id,
    p_customer: sub.customer_id,
    p_price: price?.id ?? '',
    p_status: sub.status,
    p_interval: cycle?.interval ?? null,
    p_period_start: sub.current_billing_period?.starts_at ?? null,
    p_period_end: sub.current_billing_period?.ends_at ?? null,
    p_scheduled_change: sub.scheduled_change ? { action: sub.scheduled_change.action, effective_at: sub.scheduled_change.effective_at } : null,
    p_canceled_at: sub.canceled_at ?? null,
    p_paused_at: sub.paused_at ?? null,
    p_next_billed_at: sub.next_billed_at ?? null,
    p_livemode: livemode,
    p_version: sub.updated_at,
  };
}

/** Paddle transaction → billing history row. Only money-relevant statuses are kept. */
export function toTransactionArgs(t: PaddleTransaction, userId: string, failed = false) {
  const totals = t.details?.totals ?? {};
  return {
    p_id: t.id,
    p_user: userId,
    p_provider_sub: t.subscription_id,
    p_status: failed ? 'payment_failed' : t.status,
    p_amount: cents(totals.grand_total ?? totals.total),
    p_tax: totals.tax != null ? cents(totals.tax) : null,
    p_currency: t.currency_code,
    p_period_start: t.billing_period?.starts_at ?? null,
    p_period_end: t.billing_period?.ends_at ?? null,
    p_invoice_number: t.invoice_number ?? null,
    p_origin: t.origin ?? null,
    p_created_at: t.created_at,
  };
}

export function toAdjustmentArgs(a: PaddleAdjustment, userId: string | null) {
  return {
    p_id: a.id,
    p_user: userId,
    p_txn: a.transaction_id,
    p_provider_sub: a.subscription_id,
    p_action: a.action,
    p_type: a.type ?? null,
    p_status: a.status,
    p_amount: cents(a.totals?.total),
    p_currency: a.totals?.currency_code ?? a.currency_code,
    p_reason: a.reason ?? null,
  };
}

/** Which kind of Paddle entity an event carries, and whether we act on it. */
export const PADDLE_EVENTS = {
  'subscription.created': 'subscription',
  'subscription.activated': 'subscription',
  'subscription.updated': 'subscription',
  'subscription.trialing': 'subscription',
  'subscription.past_due': 'subscription',
  'subscription.paused': 'subscription',
  'subscription.resumed': 'subscription',
  'subscription.canceled': 'subscription',
  'transaction.completed': 'transaction',
  'transaction.paid': 'transaction',
  'transaction.payment_failed': 'transaction',
  'transaction.past_due': 'transaction',
  'adjustment.created': 'adjustment',
  'adjustment.updated': 'adjustment',
} as const;

export type HandledEvent = keyof typeof PADDLE_EVENTS;
export const isHandled = (t: string): t is HandledEvent => t in PADDLE_EVENTS;

/** Paddle API keys say which environment they belong to. */
export function keyEnvironment(key: string): 'sandbox' | 'production' | 'unknown' {
  if (key.startsWith('pdl_sdbx_')) return 'sandbox';
  if (key.startsWith('pdl_live_')) return 'production';
  return 'unknown';
}
