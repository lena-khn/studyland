-- Companion family refresh: five new species join the catalog.
-- Additive only: existing companions, prices and owned items are untouched.
-- The art for every species lives client-side in src/assets/critters.tsx;
-- profiles.companion stays an opaque jsonb ({kind, name, accessory}).
begin;

insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item) values
  ('companion-panda', 'Bao the Panda', 'companion', 0, 'none', true, 1, null),
  ('companion-hamster', 'Nibbles the Hamster', 'companion', 60, 'none', true, 1, null),
  ('companion-frog', 'Mossy the Frog', 'companion', 90, 'none', true, 1, null),
  ('companion-llama', 'Lulu the Llama', 'companion', 140, 'none', true, 1, null),
  ('companion-capybara', 'Yuzu the Capybara', 'companion', 160, 'none', true, 1, null)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, placement = excluded.placement, one_time = excluded.one_time, min_level = excluded.min_level, requires_item = excluded.requires_item;

commit;
