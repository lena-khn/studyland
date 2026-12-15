/** Exterior Studio: wall materials, roof colours and decorations must be owned to be saved (migration 0023). */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const layout = (extra: Record<string, unknown>) => JSON.stringify({ version: 1, land: 6, floors: {}, walls: {}, roofs: {}, objects: [], paint: 'paint-cream', ...extra });

describe('exterior unlocks', () => {
  it('gives every new player lap siding', async () => {
    const u = await db.user();
    const rows = await db.admin<{ item_id: string }>(`select item_id from user_inventory where user_id = $1 order by item_id`, [u]);
    expect(rows.map((r) => r.item_id)).toEqual(expect.arrayContaining(['facade-siding', 'paint-cream']));
  });

  it('refuses a layout using a wall material, roof colour or decoration you do not own', async () => {
    const u = await db.user();
    await rejects(db.rpc(u, 'save_house', [layout({ facade: 'facade-brick' })]), /facade not owned/);
    await rejects(db.rpc(u, 'save_house', [layout({ roofColor: 'roofc-sage' })]), /roofcolor not owned/);
    await rejects(db.rpc(u, 'save_house', [layout({ decor: ['decor-chimney'] })]), /exdecor not owned/);
    await rejects(db.rpc(u, 'save_house', [layout({ roofColor: 'facade-brick' })]), /unknown roofcolor/);
  });

  it('saves once they are bought, and free siding needs nothing', async () => {
    const u = await db.user();
    await db.admin(`update coin_wallets set points = 500 where user_id = $1`, [u]);
    for (const id of ['facade-plaster', 'roofc-sage', 'decor-chimney']) await db.rpc(u, 'purchase_item', [id, 1, crypto.randomUUID()]);
    await db.rpc(u, 'save_house', [layout({ facade: 'facade-plaster', roofColor: 'roofc-sage', decor: ['decor-chimney'] })]);
    await db.rpc(u, 'save_house', [layout({ facade: 'facade-siding' })]);
    const [row] = await db.admin<{ layout: { facade: string } }>(`select layout from user_houses where user_id = $1`, [u]);
    expect(row.layout.facade).toBe('facade-siding');
  });

  it('sells each exterior unlock only once', async () => {
    const u = await db.user();
    await db.admin(`update coin_wallets set points = 500 where user_id = $1`, [u]);
    await db.rpc(u, 'purchase_item', ['roofc-cream', 1, crypto.randomUUID()]);
    await rejects(db.rpc(u, 'purchase_item', ['roofc-cream', 1, crypto.randomUUID()]), /already owned/);
  });
});
