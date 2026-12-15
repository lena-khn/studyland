# Paddle sandbox test

Proves the one thing the automated tests can't: that a checkout in Paddle really unlocks Plus. No real money moves.

Never paste API keys into a chat or commit them. You type them into `.env.sandbox` yourself (git ignores it).

## The quick way (no second Supabase project)

The local backend runs the real billing functions against Paddle's real sandbox.

1. Sign up or sign in at <https://sandbox-vendors.paddle.com>.
2. **Checkout → Checkout configuration:** default payment link `https://studyland-beige.vercel.app`. (Not localhost:
   Paddle doesn't allow it. Checkout still opens on your own computer.)
3. **Developer tools → Authentication:** make a *client-side token* and an *API key*. The key needs read and write for
   products, prices, customers, transactions, subscriptions, adjustments and customer portal sessions, and read for
   notifications.
4. In `.env.sandbox`, fill in `VITE_PADDLE_CLIENT_TOKEN` (`test_…`) and `PADDLE_API_KEY` (`pdl_sdbx_…`).
5. `npm run local-backend` in one terminal and `npm run dev -- --mode sandbox --port 5191 --strictPort` in another.
   The product and both launch prices are made for you the first time.

Accounts: see `tools/local-backend/README.md`. Cards (any name, future date and code): pays `4242 4242 4242 4242`, asks
for 3-D Secure `4000 0038 0000 0446`, declined `4000 0000 0000 0002`, pays once then fails on renewal `4000 0027 6000 3184`.

Dashboard actions without the dashboard, for `free-tester`:
`http://localhost:54400/test/paddle?u=free&do=` then `cancel-now`, `refund` (approved within ten minutes in sandbox),
`renew-soon`, `replay`, `hooks-off`, `hooks-on`, `reconcile` or `hooks` (what arrived so far).

This leaves one thing unproven: the same functions *deployed* on Supabase, receiving Paddle's own webhook calls. The
full way below covers that.

## The full way

**Use a separate Supabase project.** The current one holds the live Paddle keys,
and function secrets are per project, so testing there would mean switching off live billing.

### Set up (once)

1. **Paddle:** make an account at <https://sandbox-vendors.paddle.com>. Catalog → Products → *StudyLand Plus*
   with two prices: $3.99 monthly and $29.99 yearly.
2. **Paddle:** Checkout → Checkout configuration → default payment link: `https://studyland-beige.vercel.app`
   (Paddle doesn't accept localhost here; checkout still opens on your own computer).
3. **Supabase:** create a new project called *StudyLand test*, then, from this folder:

   ```powershell
   npx supabase link --project-ref YOUR_TEST_PROJECT_REF
   ```
   ```powershell
   npx supabase db push
   ```

   `link` changes which project later commands touch. Link back to the live one when you finish.
4. Put your `pro_…` and `pri_…` ids into `setup.sql` and run it in the test project's SQL editor.
   It stops by itself if you are in the live project.
5. Create `.env.sandbox` next to `package.json` (it is ignored by git):

   ```
   VITE_SUPABASE_URL=https://YOUR_TEST_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=…
   VITE_PADDLE_CLIENT_TOKEN=test_…
   VITE_PADDLE_ENV=sandbox
   VITE_SITE_URL=http://localhost:5191
   ```
6. **Paddle:** Developer tools → Notifications → new destination
   `https://YOUR_TEST_PROJECT_REF.supabase.co/functions/v1/billing-webhook`, with the events listed in
   `docs/BILLING.md` (Sandbox setup, step 7).
7. In the test project's dashboard, Edge Functions → Secrets, add:
   `PADDLE_ENV=sandbox`, `PADDLE_API_KEY` (`pdl_sdbx_…`), `PADDLE_WEBHOOK_SECRET` (`pdl_ntfset_…`),
   `BILLING_CRON_SECRET` (any long random text), `SITE_URL=http://localhost:5191`.
8. Deploy the functions:

   ```powershell
   npx supabase functions deploy billing-checkout billing-manage
   ```
   ```powershell
   npx supabase functions deploy billing-webhook billing-reconcile --no-verify-jwt
   ```
9. Check it all:

   ```powershell
   node tools/paddle-sandbox/check.mjs
   ```

### Test

Run the app with `npm run dev -- --mode sandbox --port 5191 --strictPort`. Make two adult accounts: one
stays Free, one buys. Card `4242 4242 4242 4242`, any future date, any CVC.

| # | Do | Expect |
|---|---|---|
| 1 | Free: use 3 skies, then a 4th | Paywall; nothing unlocks |
| 2 | Open checkout and close it | "Nothing was charged"; still Free |
| 3 | Pay with a declined test card (Paddle lists them) | Paddle shows the decline; still Free |
| 4 | Pay monthly with 4242 | "Checking with the bank", then welcome; the 4th sky opens |
| 5 | Same account in a second browser | Plus is there too |
| 6 | Try every lock: piano, fox, third storey, beret, 4th room, Tokyo room | All open |
| 7 | Settings → Subscription → cancel | Plus stays, with an end date |
| 8 | Paddle dashboard: cancel immediately | Locks return; piano, fox and rooms are still there |
| 9 | Buy yearly with another account, then refund in full in Paddle | Plus ends, everything stays |
| 10 | Paddle → Notifications → replay an event | Nothing changes twice |
| 11 | The second account, untouched | Still Free, still counting its own tries |

Payments are ready for production when all eleven pass.
