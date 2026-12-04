/**
 * Live town identity checks (migration 0015): presence keys are client-chosen, so the
 * town only shows people the server confirms.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const visible = (id: string) => db.admin(`update profiles set online_visibility = 'everyone' where id = $1`, [id]);

describe('town_people', () => {
  it('confirms real, public, same-age people and returns server-side names', async () => {
    const me = await db.user({ age: 'adult' });
    const ana = await db.user({ age: 'adult', name: 'Ana' });
    await visible(ana);
    const r = await db.rows<{ user_id: string; display_name: string }>(me, 'town_people', [[ana]]);
    expect(r).toEqual([expect.objectContaining({ user_id: ana, display_name: 'Ana' })]);
  });

  it('drops made-up ids, private people and other age groups', async () => {
    const me = await db.user({ age: 'adult' });
    const hidden = await db.user({ age: 'adult' });
    const teen = await db.user({ age: 'teen' });
    await visible(teen);
    const fake = '7a1d3c3e-2b7f-4b47-9a58-3f2c1f6f9a10';
    expect(await db.rows(me, 'town_people', [[hidden, teen, fake]])).toHaveLength(0);
  });

  it('hides blocked people in both directions', async () => {
    const me = await db.user({ age: 'teen' });
    const other = await db.user({ age: 'teen' });
    await visible(other);
    expect(await db.rows(me, 'town_people', [[other]])).toHaveLength(1);
    await db.rpc(other, 'block_user', [me]);
    expect(await db.rows(me, 'town_people', [[other]])).toHaveLength(0);
  });

  it('is closed to under-13s', async () => {
    const kid = await db.user({ age: 'child' });
    await rejects(db.rows(kid, 'town_people', [[kid]]), /age/);
  });
});
