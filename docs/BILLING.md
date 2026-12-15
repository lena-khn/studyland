# StudyLand Plus: billing (Paddle Billing)

Since Dec 2026 StudyLand is a **limited-access freemium**: studying is free and unlimited, Free
includes a starter home and a few free tries of most Plus features, and Plus opens the rest. Plus
never changes Study Points, hours studied, rewards or rankings.

## Limits and free tries (migration 0026)

| What | Where |
|---|---|
| Every feature, its tier and its limits | `src/game/access.ts`, mirrored by the `feature_limits` table. **The database wins**; a test fails if they differ. |
| Which pieces are Plus | `PLUS_CONTENT` in `src/game/plans.ts`, mirrored by `plus_content` and `item_catalog.is_premium` |
| The ledger of free uses | `feature_uses`: unique per user + feature + ref, counted under a per-user lock, readable by its owner, writable by nobody |
| What the app calls | `my_feature_access()`, `feature_begin()`, `feature_end()` via `src/services/access.ts`; `startUse`, `endUse` and `withinLimit` in `src/stores/plus.ts` |
| Tests | `supabase/tests/access.test.ts`, `supabase/tests/webhook.test.ts`, `src/game/plans.test.ts` |

Change a limit with `update feature_limits set free_limit = 5 where feature_id = 'custom-weather';` and
change the default in `access.ts` to match.

- **Enforced by the database:** hosted sessions, Plus places, rooms, land, storeys, collections,
  companions, coats, wardrobe, saved designs, clubs.
- **Counted by the database, drawn on the device:** focus activities, skies and seasons, outings,
  exterior previews, restyle and duplicate, the focus report. A modified client could draw these
  anyway; it would change nothing for anyone else.
- **App only:** the 7-day charts (the history is the person's own and always exportable) and
  ambient sounds.

Not built, so never shown or sold: more than one property, vacation worlds. Study clubs have a limit,
but the feature itself is still hidden (`src/game/features.ts`).

**Rolling out 0026:** apply 0024, 0025 and 0026 together with the matching app build. Existing accounts
keep everything they own. Guests from before the change can still bring what they earned into a new
account for 60 days (`billing_settings.legacy_guest_import_until`).

| Plan | Price | Paddle |
|---|---|---|
| StudyLand Free | $0 | — |
| StudyLand Plus Monthly | $3.99 / month | a recurring price on the Plus product |
| StudyLand Plus Yearly | $29.99 / year | a recurring price on the Plus product |

Prices shown in the app come from Paddle (`Paddle.PricePreview`): local currency and tax for the
visitor. Without Paddle configured the app shows the USD proposal from `src/game/plans.ts`.

## Moving production to the launch price ($3.99 / $29.99)

**Done on 15 December 2026.** Live prices: monthly `pri_01m9v4ptzgkysfg2ytd9jysama`, yearly
`pri_01m9v4qwy4ykanb9n8d16xy7gv`. The $4.99 / $39.99 prices stay active in Paddle and in `billing_prices`; leave them.
The steps below are how to change a price next time.

1. In Paddle, **create two new prices** on the Plus product. Don't edit the existing ones: people are, or may be,
   subscribed to them. (Paddle's docs we could reach don't say what editing does to existing subscriptions.)
2. Apply 0028, then run both lines together:
   ```sql
   select billing_set_price('plus-monthly', 399, 'pri_NEW_MONTHLY');
   select billing_set_price('plus-yearly', 2999, 'pri_NEW_YEARLY');
   ```
   The amount and the Paddle price change in one step, and the old price ids stay in `billing_prices`. **Never update
   `provider_price_id` without 0028 in place:** renewals at the old price would fail with "unknown price" and paying
   members would lose Plus.
3. Check `/pricing` in a private window, and one sandbox checkout.

Existing members keep their agreed price, see it in Settings → Subscription, and only move if they switch plan.

**Regional prices** are country overrides on the same Paddle price; Paddle then quotes and charges them without
any app change. The proposals are in `src/game/pricing.ts` (`paddleOverrides()` prints the request body). GBP, EUR and
INR are in Paddle's currency list. PKR and BDT were not in the part we could read, so Pakistan and Bangladesh
need a USD amount. Confirm with `GET /currencies`. Tax and minimum charges per country are not checked.

## The card-free Plus week (migration 0028)

A row in `plus_trials` with an end date, not a subscription: no card, nothing to cancel, nothing that can charge.
One per account, after one counted focus session, never for under-13s or anyone who has subscribed before.
Settings (in `billing_settings`): `trial_enabled`, `trial_days`, `trial_min_sessions`.
`has_plus()` includes the week; `has_paid_plus()` doesn't, and is what checkout asks, so someone on the week can
still subscribe. Expiry shows in the app within 15 minutes, or when the tab is next opened; the database stops at once.

## Permanent purchases

Prices are drafted in `src/game/pricing.ts` (`ONE_TIME`) with `ONE_TIME_PURCHASES_ENABLED = false`. Nothing else is
built: no checkout, no ownership record. Needs your approval first.

## Where things live

| What | Where |
|---|---|
| Plans, Plus content registry, limits, downgrade policy (one source) | `src/game/plans.ts` (mirrored by `billing_plans` / `plus_content`) |
| Schema, entitlements, enforcement | `supabase/migrations/0020_subscriptions.sql`, `0021_paddle_billing.sql` |
| Paddle signature check + mapping (pure, tested) | `supabase/functions/_shared/paddle-core.ts` |
| Paddle API client, live lock | `supabase/functions/_shared/billing.ts` |
| Checkout / manage / webhook / reconcile | `supabase/functions/billing-*` |
| Paddle.js (overlay checkout, localized prices) | `src/services/paddle.ts`, `src/services/billing.ts` |
| Paywall, lock marks, checkout flow + welcome animation | `src/features/plus/` |
| Pricing page (app `/app/plus`, site `/pricing`), Billing & subscription settings | `src/pages/app/PlusPages.tsx` |
| Tests | `supabase/tests/billing.test.ts`, `supabase/functions/_shared/paddle-core.test.ts`, `src/game/plans.test.ts` |

## How access is decided

- `has_plus(u)` in the database is the **only** entitlement check. It is used by
  `purchase_item` (Plus furniture, paints, companion species), `create_study_room` /
  `update_room` (Plus places, 6 vs 12 people), and the triggers on `profiles` (Plus coats,
  wardrobe pieces, companion species). A modified client, a direct API call or a forged
  `update_my_profile` cannot get around it.
- Subscriptions are written only by service-role functions: `billing_save_subscription`,
  `billing_save_transaction`, `billing_save_adjustment`. Clients have `select` on their own rows
  and nothing else (RLS + revoked grants; tested).
- A successful Paddle checkout in the browser grants nothing. The app calls `billing-manage
  confirm`, which re-reads the transaction **from Paddle's API**, checks it belongs to the caller's
  Paddle customer, and saves the subscription. The webhook does the same independently.
  Whichever lands first unlocks Plus; Supabase Realtime tells every open device.
- Purely local, client-drawn cosmetics (focus activity animations, sound volumes) are locked in
  the UI and reset by the downgrade policy; everything that is saved or seen by others is
  enforced by the database.

### Subscription states

| Paddle / local | Plus? | What the app shows |
|---|---|---|
| no subscription | no | Free |
| checkout paid, not yet confirmed | no | `checkout_pending` (“confirming your payment”) |
| `trialing` | yes | Trial (if trials are enabled later) |
| `active` | yes | Active, renews on … |
| `active` + scheduled change `cancel` | yes, until period end | Cancelled, ends on … · keep plus |
| `past_due` | yes, for `past_due_grace_days` (3) after period end | Payment needs attention · update payment method |
| `paused` | no | Paused · resume |
| `canceled` | no | Ended (history kept) |
| period over without renewal | no | Ended |
| approved full refund / chargeback of the current period | no (until a later paid period) | Refunded |

### When Plus ends (fair downgrade)

Nothing is deleted. Houses, placed and owned Plus furniture, saved designs, outfits, companions,
coats and rooms in Plus places stay exactly as they are. New Plus choices need Plus again
(switching away from a Plus piece and back counts as a new choice). Per-session choices (focus
activity, Plus sounds in the mixer) fall back to free ones at the next session. Rooms hosted for
more than 6 people keep their size.

## Sandbox setup (do this first)

1. Apply migrations `0020` and `0021` (`supabase db push`).
2. Create a **sandbox** account at <https://sandbox-vendors.paddle.com>.
3. Catalog → Products: create **StudyLand Plus** with two prices: $3.99 monthly and $29.99
   yearly (tax mode: as your account default). Note the `pri_…` ids.
4. In the SQL editor:
   ```sql
   update billing_plans set provider_price_id = 'pri_…', provider_product_id = 'pro_…' where id = 'plus-monthly';
   update billing_plans set provider_price_id = 'pri_…', provider_product_id = 'pro_…' where id = 'plus-yearly';
   ```
5. Checkout → Checkout settings: set a **default payment link** (e.g. `https://your-site/app/plus`)
   and add your domain. Paddle.js overlay checkout needs both.
6. Developer tools → Authentication: create a **server API key** (permissions: customers r/w,
   transactions r/w, subscriptions r/w, customer portal sessions write, adjustments read) and a
   **client-side token**.
7. Developer tools → Notifications: new destination → URL
   `https://<project>.functions.supabase.co/billing-webhook`, events: `transaction.completed`,
   `transaction.paid`, `transaction.payment_failed`, `transaction.past_due`,
   `subscription.created`, `subscription.activated`, `subscription.updated`,
   `subscription.trialing`, `subscription.past_due`, `subscription.paused`,
   `subscription.resumed`, `subscription.canceled`, `adjustment.created`, `adjustment.updated`.
   Copy its secret key.
8. Function secrets (never in the frontend):
   ```sh
   supabase secrets set PADDLE_ENV=sandbox PADDLE_API_KEY=pdl_sdbx_apikey_… PADDLE_WEBHOOK_SECRET=pdl_ntfset_… \
     BILLING_CRON_SECRET=$(openssl rand -hex 24) SITE_URL=https://your-site
   supabase functions deploy billing-checkout billing-manage
   supabase functions deploy billing-webhook --no-verify-jwt
   supabase functions deploy billing-reconcile --no-verify-jwt
   ```
9. Frontend env (`.env` / hosting): `VITE_PADDLE_CLIENT_TOKEN=test_…`, `VITE_PADDLE_ENV=sandbox`.
10. Schedule the reconciler (every 30 minutes), e.g. with pg_cron + pg_net:
    ```sql
    select cron.schedule('billing-reconcile', '*/30 * * * *', $$
      select net.http_post(url := 'https://<project>.functions.supabase.co/billing-reconcile',
        headers := jsonb_build_object('x-billing-cron', '<BILLING_CRON_SECRET>'));
    $$);
    ```

### Test accounts and the sandbox test plan

Create two **adult** accounts: `free-tester@…` and `plus-tester@…` (subscribe the second one with
a sandbox card). Use `4242 4242 4242 4242` with any future expiry and any CVC for a successful
payment; take the declined and 3-D Secure card numbers from Paddle's current test-card list
(<https://developer.paddle.com/concepts/payment-methods/credit-debit-card>).

| Check | How |
|---|---|
| Free can't use Plus | as free-tester: Plus furniture/places/wardrobe/companions/activities show the lock and open the paywall; `select purchase_item('plus-velvet-sofa',1,gen_random_uuid())` via the REST API fails with `plus required` |
| Monthly / yearly checkout | paywall → pick plan → Paddle overlay → test card → “Checking with the bank…” → welcome → back to the item, unlocked |
| Declined card | a declining test card: overlay shows the decline; nothing unlocks |
| Checkout closed | close the overlay: “Checkout closed. Nothing was charged.” |
| Cancellation | Settings → Subscription → cancel: status “Cancelled, ends on …”; Plus stays |
| Expiry | Paddle sandbox: cancel immediately (or let the period end): Plus ends, everything stays |
| Renewal | Paddle sandbox: “Bill now” / advance the subscription: new transaction in history, new renewal date |
| Past due / failed renewal | update the payment method to a declining card and bill now: “Payment needs attention” |
| Pause / resume | pause in Paddle: status Paused, no Plus; Resume in Settings |
| Refund | Paddle → Transactions → refund full: status Refunded, Plus off for that period; partial refund keeps Plus |
| Duplicate webhooks | Paddle → Notifications → replay an event: logged as `ok (duplicate)` |
| Direct API | as free-tester with the anon key + user JWT: `insert into subscriptions` and `update subscriptions` are refused |
| Restore / multi-device | sign in on a second browser: Plus is there; “Restore purchases” re-reads from Paddle |

The database half of this table is automated in `supabase/tests/billing.test.ts` (`npm test`).

## Live catalog (created 2026-12-09)

Created in the live Paddle account (business "Covered.ai"), tax category *Standard digital goods*,
custom data `app = studyland`, max quantity 1 per price.

| Plan | Paddle id |
|---|---|
| Product: StudyLand Plus | `pro_01m9dsrhq6crw8ftcp3gyhj8t1` |
| StudyLand Plus Monthly, $4.99 / month (retired 15 Dec 2026) | `pri_01m9dssp0par05nrmykz50segp` |
| StudyLand Plus Yearly, $39.99 / year (retired 15 Dec 2026) | `pri_01m9dst7kx918ascttaez9jjhe` |

Point the **production** database at them (SQL editor):

```sql
update billing_plans set provider_price_id = 'pri_01m9dssp0par05nrmykz50segp', provider_product_id = 'pro_01m9dsrhq6crw8ftcp3gyhj8t1' where id = 'plus-monthly';
update billing_plans set provider_price_id = 'pri_01m9dst7kx918ascttaez9jjhe', provider_product_id = 'pro_01m9dsrhq6crw8ftcp3gyhj8t1' where id = 'plus-yearly';
```

Website approval: `studyland-beige.vercel.app` is approved for checkout and Apple Pay (2026-12-09).
Client-side token: "StudyLand web app" (`live_…322ec`), set as `VITE_PADDLE_CLIENT_TOKEN` with
`VITE_PADDLE_ENV=production` in `.env` and in the Vercel project's environment variables.

### Production setup status (2026-12-09, project `fqvunsbuoxookthifnqp`)

- Migrations 0018, 0019, 0020, 0021 and 0023 applied; 0001–0017 recorded as already applied.
  0022 (community starters) deliberately **not** applied yet.
- Edge Functions deployed: `billing-checkout`, `billing-manage`, `billing-webhook` (no JWT),
  `billing-reconcile` (no JWT).
- Function secrets set: `PADDLE_ENV=production`, `SITE_URL=https://studyland-beige.vercel.app`,
  `BILLING_CRON_SECRET`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` (set by the owner) and
  `BILLING_ALLOW_LIVE=true`.
- `billing_plans` points at the live price ids above. **Live payments enabled 2026-12-09**
  (`billing_settings.live_enabled = 'true'`, `environment = 'production'`).
- Paddle notification destination: `https://fqvunsbuoxookthifnqp.supabase.co/functions/v1/billing-webhook`
  (14 events, platform + simulation).
- Reconciler cron (step 10) not scheduled yet.

## Going live (production)

Live payments are locked three ways. Do not unlock until Paddle has **approved the merchant
account and domain**, and every row of the sandbox test plan has been run:

1. Repeat steps 3–7 in the live dashboard (<https://vendors.paddle.com>), with live price ids,
   a live API key (`pdl_live_apikey_…`), a live client token (`live_…`) and a live notification
   destination.
2. `supabase secrets set PADDLE_ENV=production PADDLE_API_KEY=pdl_live_… PADDLE_WEBHOOK_SECRET=… BILLING_ALLOW_LIVE=true`
3. `update billing_settings set value = 'true' where key = 'live_enabled';`
4. Frontend: `VITE_PADDLE_CLIENT_TOKEN=live_…`, `VITE_PADDLE_ENV=production`.

Paddle's go-live checklist (<https://developer.paddle.com/build/go-live-checklist>) also asks
for: website with pricing (`/pricing`), terms with the Merchant-of-Record notice (`/terms`),
refund policy (`/refunds`) and privacy policy (`/privacy`): the templates are in
`src/pages/public/LegalPage.tsx` and **must be reviewed and completed by the operator**.

## Age protections

Checkout is adults only (checked in the UI and again in `billing-checkout`). Teens see the
invitation with a note to ask a parent or guardian; under-13s never see Plus.
