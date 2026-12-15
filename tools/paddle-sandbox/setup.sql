-- Paddle SANDBOX setup. Run in the SQL editor of the TEST Supabase project only, after `supabase db push`.
-- Replace the three placeholders with the ids from https://sandbox-vendors.paddle.com first.

do $$ begin
  if exists (select 1 from public.billing_settings where key = 'live_enabled' and value = 'true') then
    raise exception 'This project has live payments switched on. You are in the wrong project: stop.';
  end if;
end $$;

update public.billing_plans set provider_price_id = 'pri_REPLACE_MONTHLY', provider_product_id = 'pro_REPLACE' where id = 'plus-monthly';
update public.billing_plans set provider_price_id = 'pri_REPLACE_YEARLY', provider_product_id = 'pro_REPLACE' where id = 'plus-yearly';
insert into public.billing_settings (key, value) values ('environment', 'sandbox'), ('live_enabled', 'false')
  on conflict (key) do update set value = excluded.value;

-- Expect: two plans with your sandbox price ids, and 16 limits.
select id, amount_cents, provider_price_id from public.billing_plans order by sort;
select count(*) as limits from public.feature_limits;
