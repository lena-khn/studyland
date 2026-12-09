-- Exterior Studio: separate exterior categories that combine freely.
-- * Roof styles stay per-tile materials (category 'roof', bought per piece).
-- * New one-time, house-wide unlocks: wall materials ('facade'), roof colours ('roofcolor')
--   and architectural decorations ('exdecor'), stored in the layout as
--   layout.facade, layout.roofColor and layout.decor[].
-- * Doors and windows carry their colour variant in walls[k].oc (cosmetic, no validation needed).
-- Mirrors src/engine/catalog.ts and src/game/plans.ts.

-- ───────────────────────── catalog ─────────────────────────
-- existing roof tiles become distinct styles (same ids, so every placed roof keeps working)
update public.item_catalog set name = 'Terracotta Barrel Tile' where id = 'roof-terracotta';
update public.item_catalog set name = 'Sage Standing Seam' where id = 'roof-mint';
update public.item_catalog set name = 'Cottage Pink Scallop' where id = 'roof-pink';
update public.item_catalog set name = 'Charcoal Slate' where id = 'roof-slate';
update public.item_catalog set name = 'Lilac Scallop Roof', active = false where id = 'roof-lav';

insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item) values
  ('roof-shake', 'Cedar Shake Shingles', 'roof', 4, 'roof', false, 1, null),
  ('roof-ceramic', 'Blue Glazed Ceramic', 'roof', 4, 'roof', false, 1, null),
  ('roof-red', 'Classic Red Clay', 'roof', 3, 'roof', false, 1, null),
  ('roof-cream', 'Cream Pantile', 'roof', 4, 'roof', false, 1, null),
  ('roof-moss', 'Botanical Moss Roof', 'roof', 5, 'roof', false, 2, null),
  ('facade-siding', 'Lap Siding', 'facade', 0, 'none', true, 1, null),
  ('facade-plaster', 'Smooth Plaster', 'facade', 35, 'none', true, 1, null),
  ('facade-board', 'Board & Batten', 'facade', 35, 'none', true, 1, null),
  ('facade-brick', 'Old Brick', 'facade', 50, 'none', true, 1, null),
  ('facade-stone', 'Fieldstone', 'facade', 60, 'none', true, 2, null),
  ('facade-timber', 'Timber Frame', 'facade', 60, 'none', true, 2, null),
  ('roofc-terracotta', 'Terracotta', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-sage', 'Sage Green', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-pink', 'Cottage Pink', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-charcoal', 'Dark Charcoal', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-cedar', 'Natural Cedar', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-blue', 'Ceramic Blue', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-red', 'Classic Red', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-cream', 'Cream', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-moss', 'Moss', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-indigo', 'Ink Indigo', 'roofcolor', 30, 'none', true, 1, null),
  ('roofc-plum', 'Victorian Plum', 'roofcolor', 30, 'none', true, 1, null),
  ('decor-chimney', 'Brick Chimney', 'exdecor', 30, 'none', true, 1, null),
  ('decor-shutters', 'Window Shutters', 'exdecor', 30, 'none', true, 1, null),
  ('decor-ivy', 'Climbing Ivy', 'exdecor', 20, 'none', true, 1, null),
  ('decor-lantern', 'Porch Lanterns', 'exdecor', 20, 'none', true, 1, null),
  ('decor-weathervane', 'Rooster Weathervane', 'exdecor', 25, 'none', true, 1, null)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price,
  placement = excluded.placement, one_time = excluded.one_time, min_level = excluded.min_level;

-- StudyLand Plus exterior pieces (bought with Study Points by Plus members)
insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item, is_premium) values
  ('plus-roof-kawara', 'Kawara Temple Roof', 'roof', 6, 'roof', false, 1, null, true),
  ('plus-roof-victorian', 'Victorian Fish-Scale Roof', 'roof', 6, 'roof', false, 1, null, true),
  ('plus-facade-shingle', 'Cedar Shingle Siding', 'facade', 45, 'none', true, 1, null, true),
  ('plus-roofc-verdigris', 'Copper Verdigris', 'roofcolor', 40, 'none', true, 1, null, true),
  ('plus-decor-trim', 'Gingerbread Trim', 'exdecor', 40, 'none', true, 1, null, true)
on conflict (id) do update set is_premium = true, name = excluded.name, price = excluded.price;

insert into public.plus_content (kind, id) values
  ('item', 'plus-roof-kawara'), ('item', 'plus-roof-victorian'), ('item', 'plus-facade-shingle'),
  ('item', 'plus-roofc-verdigris'), ('item', 'plus-decor-trim')
on conflict do nothing;

-- ───────────────────────── starter siding ─────────────────────────
insert into public.user_inventory (user_id, item_id, quantity_owned)
  select user_id, 'facade-siding', 1 from public.user_inventory where item_id = 'paint-cream'
on conflict do nothing;

-- new players get lap siding together with their starter cream paint
create or replace function public.grant_starter_facade() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.item_id = 'paint-cream' then
    insert into user_inventory (user_id, item_id, quantity_owned) values (new.user_id, 'facade-siding', 1) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists grant_starter_facade on public.user_inventory;
create trigger grant_starter_facade after insert on public.user_inventory
  for each row execute function public.grant_starter_facade();

-- ───────────────────────── validation ─────────────────────────
-- A saved layout may only use exterior unlocks the player owns (free ones need no ownership).
create or replace function public.check_exterior_owned(u uuid, p_item text, p_category text) returns void
language plpgsql stable security definer set search_path = public as $$
declare it item_catalog;
begin
  if p_item is null then return; end if;
  select * into it from item_catalog where id = p_item;
  if not found or it.category <> p_category then raise exception 'unknown %', p_category; end if;
  if it.price > 0 and not exists (select 1 from user_inventory where user_id = u and item_id = p_item and quantity_owned > 0) then
    raise exception '% not owned: %', p_category, p_item;
  end if;
end $$;

create or replace function public.validate_house_exterior() returns trigger
language plpgsql security definer set search_path = public as $$
declare d text;
begin
  if new.layout is null then return new; end if;
  perform check_exterior_owned(new.user_id, new.layout->>'facade', 'facade');
  perform check_exterior_owned(new.user_id, new.layout->>'roofColor', 'roofcolor');
  if jsonb_typeof(new.layout->'decor') = 'array' then
    if jsonb_array_length(new.layout->'decor') > 12 then raise exception 'too many decorations'; end if;
    for d in select jsonb_array_elements_text(new.layout->'decor') loop
      perform check_exterior_owned(new.user_id, d, 'exdecor');
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists validate_house_exterior on public.user_houses;
create trigger validate_house_exterior before insert or update of layout on public.user_houses
  for each row execute function public.validate_house_exterior();

-- gifting: exterior unlocks are house-wide and cannot be gifted (same as paint)
-- (gift_item in 0012 already refuses every one_time item)
