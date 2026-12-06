-- Village Garden collection: 16 outdoor décor items whose art is rendered from
-- CC0 Kenney 3D kits (tools/sprites, docs/ASSET_LICENSES.md).
-- Additive only: new catalog rows; existing items, prices and inventories are untouched.
begin;

insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item) values
  ('tree-pine', 'Cozy Pine', 'garden', 34, 'outdoor', false, 1, null),
  ('tree-oak', 'Shady Oak', 'garden', 38, 'outdoor', false, 1, null),
  ('tree-sakura', 'Sakura Tree', 'garden', 48, 'outdoor', false, 1, null),
  ('tree-autumn', 'Maple in Autumn', 'garden', 40, 'outdoor', false, 1, null),
  ('tree-birch', 'Silver Birch', 'garden', 34, 'outdoor', false, 1, null),
  ('garden-lantern', 'Iron Garden Lantern', 'garden', 26, 'outdoor', false, 1, null),
  ('market-stall', 'Market Stall', 'garden', 60, 'outdoor', false, 2, null),
  ('flower-cart', 'Flower Cart', 'garden', 44, 'outdoor', false, 1, null),
  ('log-pile', 'Firewood Pile', 'garden', 14, 'outdoor', false, 1, null),
  ('mossy-stump', 'Mushroom Stump', 'garden', 16, 'outdoor', false, 1, null),
  ('garden-rocks', 'Garden Rocks', 'garden', 10, 'outdoor', false, 1, null),
  ('garden-planter', 'Big Garden Planter', 'garden', 28, 'outdoor', false, 1, null),
  ('campfire', 'Campfire Ring', 'garden', 30, 'outdoor', false, 1, null),
  ('camp-tent', 'Camping Tent', 'garden', 70, 'outdoor', false, 2, null),
  ('pumpkin-patch', 'Pumpkin Patch', 'garden', 18, 'outdoor', false, 1, null),
  ('hedge-row', 'Hedge Row', 'garden', 22, 'outdoor', false, 1, null)
on conflict (id) do nothing;

commit;
