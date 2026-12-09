// POST { plan: 'plus-monthly' | 'plus-yearly' } → { url } of a hosted checkout page.
// The checkout page collects payment; Plus is granted only later, by billing-webhook,
// after the provider confirms the subscription. Nothing here unlocks anything.
import { BillingError, admin, customerFor, handle, json, requireUser, site, stripe } from '../_shared/billing.ts';

Deno.serve(
  handle(async (req) => {
    const user = await requireUser(req);
    const { plan } = (await req.json().catch(() => ({}))) as { plan?: string };
    const db = admin();

    // purchase protections: adults only (teens ask a parent/guardian to subscribe from their own account)
    const { data: prof } = await db.from('profiles').select('age_group').eq('id', user.id).maybeSingle();
    const { data: minAge } = await db.from('billing_settings').select('value').eq('key', 'min_checkout_age_group').maybeSingle();
    if (prof?.age_group !== (minAge?.value ?? 'adult')) {
      throw new BillingError('age', 'Subscriptions can only be bought by an adult account holder.', 403);
    }

    const { data: row } = await db.from('billing_plans').select('id, provider_price_id, active').eq('id', plan ?? '').maybeSingle();
    if (!row || !row.active || !row.provider_price_id || row.id === 'free') throw new BillingError('plan', 'That plan isn’t available.', 400);

    // already subscribed → manage instead of buying twice
    const { data: ent } = await db.rpc('has_plus', { u: user.id });
    if (ent === true) throw new BillingError('already', 'You already have StudyLand Plus. Change plans from your subscription page.', 409);

    const { client: s, live } = await stripe(db);
    const customer = await customerFor(db, s, user.id, user.email, live);
    const session = await s.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: [{ price: row.provider_price_id, quantity: 1 }],
      subscription_data: { metadata: { user_id: user.id, plan: row.id } },
      metadata: { user_id: user.id, plan: row.id },
      allow_promotion_codes: false,
      billing_address_collection: 'auto',
      automatic_tax: { enabled: Deno.env.get('BILLING_AUTOMATIC_TAX') === 'true' },
      consent_collection: { terms_of_service: 'required' },
      custom_text: {
        terms_of_service_acceptance: { message: `Plus renews automatically until you cancel. Cancel any time from Settings → Subscription; Plus stays until the end of the period you paid for. [Terms](${site()}/terms)` },
      },
      success_url: `${site()}/app/plus/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site()}/app/plus/canceled`,
    });
    await db.from('billing_checkouts').insert({ user_id: user.id, plan_id: row.id, session_id: session.id, livemode: live });
    return json({ url: session.url, livemode: live });
  }),
);
