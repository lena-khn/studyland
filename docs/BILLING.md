# StudyLand Plus: billing setup

Free stays complete. Plus adds Plus places, the Atelier and Wisteria Garden collections,
companion coats, Plus sound collections, Progress → Insights and 18-person rooms.

## Where things live

| What | Where |
|---|---|
| Plans, prices, Plus content, limits (one source) | `src/game/plans.ts` (mirrored by `billing_plans` / `plus_content`) |
| Schema, entitlements, enforcement | `supabase/migrations/0020_subscriptions.sql` |
| Checkout, manage (cancel/resume/switch/restore/portal), webhook | `supabase/functions/billing-*` |
| Paywall, Plus mark, pages | `src/features/plus/`, `src/pages/app/PlusPages.tsx` |
| Tests | `supabase/tests/billing.test.ts`, `src/game/plans.test.ts` |

`has_plus(u)` in the database is the only entitlement check. Only the webhook (service role,
after verifying the provider signature) writes subscriptions. The client never grants Plus.
When Plus ends nothing is deleted: owned Plus items, rooms in Plus places and coats are kept.

## Test mode (safe to set up now)

1. Apply migration `0020_subscriptions.sql`.
2. Create a Stripe account, stay in **test mode**, create two recurring prices ($4.99/month, $39.99/year).
3. `update billing_plans set provider_price_id = 'price_…' where id = 'plus-monthly';` (and yearly).
4. `supabase secrets set STRIPE_SECRET_KEY=sk_test_… STRIPE_WEBHOOK_SECRET=whsec_… SITE_URL=https://…`
5. `supabase functions deploy billing-checkout billing-manage` and
   `supabase functions deploy billing-webhook --no-verify-jwt`.
6. Point a Stripe webhook at `…/functions/v1/billing-webhook` with: `checkout.session.completed`,
   `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`, `invoice.finalized`.
7. Test with an adult account and Stripe's test card `4242 4242 4242 4242`.

## Live payments are locked

A live key is refused unless **both** `BILLING_ALLOW_LIVE=true` is set as a function secret
**and** `billing_settings.live_enabled = 'true'` in the database. Do not flip either until the
pricing, provider, merchant eligibility, tax handling and billing terms are approved.

## Provider choice (to confirm before going live)

Stripe is implemented (card fees vary by country; the seller handles sales tax/VAT, optionally via
Stripe Tax). If the business's country isn't supported by Stripe, or you'd rather not handle tax,
a merchant of record (Paddle, ~5% + 50¢; Stripe Managed Payments) handles tax and disputes for a
higher fee; the provider code is isolated in `supabase/functions/` so it can be swapped.
Check each provider's current pricing and country list for your location before choosing.

## Age protections

Checkout is adults only (checked in the UI and again in `billing-checkout`). Teens see the
invitation with a note to ask a parent or guardian; under-13s never see Plus.
