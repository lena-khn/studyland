/** A sample house used on the landing page to illustrate construction (clearly labelled as an example). */
import { emptyHouse, type HouseLayout, type PlacedObject } from '@/engine/types';

let i = 0;
const o = (item: string, level: number, x: number, y: number, extra: Partial<PlacedObject> = {}): PlacedObject => ({ id: `demo${i++}`, item, level, x, y, rot: 0, color: 0, ...extra });

export function demoStages(): HouseLayout[] {
  const land = emptyHouse(8);
  const floors = structuredClone(land);
  for (let x = 1; x < 6; x++) for (let y = 1; y < 5; y++) floors.floors[`0:${x},${y}`] = { m: x < 4 ? 'floor-oak' : 'floor-pink-tile' };
  ['0:2,5', '0:2,6', '0:2,7'].forEach((k) => (floors.floors[k] = { m: 'path-stone' }));

  const walls = structuredClone(floors);
  for (let x = 1; x < 6; x++) {
    walls.walls[`0:h:${x},1`] = { m: x < 4 ? 'wall-peach-stripe' : 'wall-sage-leaf' };
    walls.walls[`0:h:${x},5`] = { m: 'wall-cream' };
  }
  for (let y = 1; y < 5; y++) {
    walls.walls[`0:v:1,${y}`] = { m: 'wall-peach-stripe' };
    walls.walls[`0:v:6,${y}`] = { m: 'wall-cream' };
    walls.walls[`0:v:4,${y}`] = { m: 'wall-sage-leaf' };
  }
  walls.walls['0:v:4,2'].open = 'door-arch';
  walls.walls['0:h:2,1'].open = 'window-curtain';
  walls.walls['0:v:1,3'].open = 'window-arch';
  walls.walls['0:h:2,5'].open = 'door-wood';
  walls.walls['0:h:5,5'].open = 'window-square';

  const furnished = structuredClone(walls);
  furnished.objects.push(
    o('desk-laptop', 0, 1, 1),
    o('chair', 0, 2, 2),
    o('bookshelf', 0, 3, 1),
    o('sofa', 0, 1, 3, { rot: 1 }),
    o('rug-round', 0, 2, 2),
    o('plant-monstera', 0, 3, 4),
    o('floor-lamp', 0, 1, 4),
    o('fridge', 0, 5, 1),
    o('stove', 0, 4, 1),
    o('dining-table', 0, 4, 3, { color: 1 }),
    o('poster', 0, 1, 2, { wall: '0:v:1,2' }),
    o('clock', 0, 4, 1, { wall: '0:h:4,1' }),
    o('tree', 0, 7, 1),
    o('flower-bed', 0, 6, 6),
    o('flower-bed', 0, 5, 6, { color: 1 }),
    o('garden-bench', 0, 0, 6),
    o('mailbox', 0, 1, 7),
    o('bush', 0, 7, 6),
  );

  const upstairs = structuredClone(furnished);
  upstairs.paint = 'paint-pink';
  for (let x = 1; x < 4; x++) for (let y = 1; y < 5; y++) upstairs.floors[`1:${x},${y}`] = { m: 'floor-lav-carpet' };
  for (let x = 1; x < 4; x++) {
    upstairs.walls[`1:h:${x},1`] = { m: 'wall-lav-star' };
    upstairs.walls[`1:h:${x},5`] = { m: 'wall-railing' };
  }
  for (let y = 1; y < 5; y++) {
    upstairs.walls[`1:v:1,${y}`] = { m: 'wall-lav-star' };
    upstairs.walls[`1:v:4,${y}`] = { m: 'wall-railing' };
  }
  upstairs.walls['1:h:2,1'].open = 'window-round';
  upstairs.objects.push(o('bed', 1, 1, 2), o('wardrobe', 1, 3, 1), o('nightstand', 1, 2, 1), o('rug-heart', 1, 2, 3), o('plant-fern', 1, 3, 4), o('string-lights', 1, 1, 1, { wall: '1:h:1,1' }));
  for (let x = 4; x < 6; x++) for (let y = 1; y < 5; y++) upstairs.roofs[`0:${x},${y}`] = { m: 'roof-terracotta' };
  for (let x = 1; x < 4; x++) for (let y = 1; y < 5; y++) upstairs.roofs[`1:${x},${y}`] = { m: 'roof-pink' };
  return [land, floors, walls, furnished, upstairs];
}

export const STAGE_LABELS = ['Empty land', 'First floors', 'Walls, doors & windows', 'Furniture & garden', 'A second storey & roof'];

/* ───── Free and Plus, side by side (pricing page and paywall). Every piece is real and placeable. ───── */

/** A complete home from the free starter collection: one storey, two rooms. */
export function freeHouse(): HouseLayout {
  const h = emptyHouse(8);
  for (let x = 1; x < 6; x++) for (let y = 1; y < 5; y++) h.floors[`0:${x},${y}`] = { m: x < 4 ? 'floor-oak' : 'floor-mint-tile' };
  ['0:2,5', '0:2,6', '0:2,7'].forEach((k) => (h.floors[k] = { m: 'path-stone' }));
  for (let x = 1; x < 6; x++) {
    h.walls[`0:h:${x},1`] = { m: 'wall-cream' };
    h.walls[`0:h:${x},5`] = { m: 'wall-cream' };
  }
  for (let y = 1; y < 5; y++) for (const x of [1, 4, 6]) h.walls[`0:v:${x},${y}`] = { m: 'wall-cream' };
  h.walls['0:v:4,2'].open = 'door-wood';
  h.walls['0:h:2,5'].open = 'door-wood';
  h.walls['0:h:4,5'].open = 'window-square';
  h.walls['0:v:6,2'].open = 'window-square';
  h.walls['0:v:6,3'].open = 'window-square';
  for (let x = 1; x < 6; x++) for (let y = 1; y < 5; y++) h.roofs[`0:${x},${y}`] = { m: 'roof-terracotta' };
  h.objects.push(o('tree', 0, 7, 1), o('flower-bed', 0, 5, 6), o('bush', 0, 7, 6), o('mailbox', 0, 1, 7), o('garden-bench', 0, 3, 6));
  return h;
}

/** The same cottage, grown with Plus: three storeys, a Plus roof and facade, and a Wisteria garden. */
export function plusHouse(): HouseLayout {
  const h = freeHouse();
  h.objects = [];
  h.paint = 'plus-paint-dusk';
  h.facade = 'facade-timber';
  h.decor = ['plus-decor-trim', 'decor-ivy', 'decor-lantern'];
  h.roofs = {};
  const storey = (L: number, x1: number) => {
    for (let x = 1; x < x1; x++) for (let y = 1; y < 5; y++) h.floors[`${L}:${x},${y}`] = { m: 'floor-herringbone' };
    for (let x = 1; x < x1; x++) {
      h.walls[`${L}:h:${x},1`] = { m: 'wall-lav-star' };
      h.walls[`${L}:h:${x},5`] = { m: 'wall-lav-star' };
    }
    for (let y = 1; y < 5; y++) for (const x of [1, x1]) h.walls[`${L}:v:${x},${y}`] = { m: 'wall-lav-star' };
    h.walls[`${L}:h:2,5`].open = 'window-arch';
    h.walls[`${L}:v:${x1},2`].open = 'window-arch';
    h.walls[`${L}:v:${x1},3`].open = 'window-round';
  };
  storey(1, 6);
  storey(2, 4);
  h.walls['0:h:2,5'].open = 'door-arch';
  h.walls['0:h:4,5'].open = 'window-arch';
  h.walls['1:h:4,5'].open = 'window-arch';
  for (let y = 1; y < 5; y++) {
    for (let x = 1; x < 4; x++) h.roofs[`2:${x},${y}`] = { m: 'plus-roof-victorian' };
    for (let x = 4; x < 6; x++) h.roofs[`1:${x},${y}`] = { m: 'plus-roof-victorian' };
  }
  h.objects.push(o('tree-sakura', 0, 7, 1), o('plus-koi-pond', 0, 5, 6), o('plus-garden-arbor', 0, 1, 6), o('plus-garden-lanterns', 0, 3, 6), o('plus-topiary', 0, 0, 5), o('plus-topiary', 0, 0, 3), o('flower-cart', 0, 7, 4));
  return h;
}
