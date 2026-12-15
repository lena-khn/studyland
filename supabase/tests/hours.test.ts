import { describe, expect, it } from 'vitest';
import { createDb } from './harness';
import { stepFromMinutes, unlockHours } from '../../src/game/config';

/**
 * Hours studied replaced XP and levels (migration 0025). `coin_wallets.xp` now holds counted
 * study minutes, and `level_from_xp()` turns them into an unlock step.
 */
describe('hours studied unlocks', () => {
  it('the server and the client agree on the unlock steps', async () => {
    const db = await createDb();
    for (const m of [0, 119, 120, 299, 300, 599, 600, 3600, 7200, 7300]) {
      const [r] = await db.admin<{ step: number }>('select public.level_from_xp($1) as step', [m]);
      expect(r.step).toBe(stepFromMinutes(m));
    }
    for (const s of [1, 2, 3, 5, 8, 10, 14]) {
      const [r] = await db.admin<{ h: number }>('select public.unlock_hours($1) as h', [s]);
      expect(r.h).toBe(unlockHours(s));
    }
  });

  it('only counted focus minutes add study time', async () => {
    const db = await createDb();
    const u = await db.user();
    const studied = async () => (await db.admin<{ xp: number }>('select xp from coin_wallets where user_id = $1', [u]))[0].xp;
    const session = async (id: string, minutes: number) => {
      await db.rpc(u, 'start_focus_session', [id, 'focus', 50, null, null]);
      // pretend the session started `minutes` ago on the server clock
      await db.admin(`update focus_sessions set started_at = now() - make_interval(mins => $2) where user_id = $1 and client_id = $3`, [u, minutes, id]);
      await db.rpc(u, 'complete_focus_session', [id, minutes]);
    };
    await session('short', 7);
    expect(await studied()).toBe(0);
    await session('real', 25);
    expect(await studied()).toBe(25);
    await db.rpc(u, 'reward_task_completion', ['task-1']);
    expect(await studied()).toBe(25); // tasks give points, never time
  });

  it('a gated item unlocks once enough hours are studied', async () => {
    const db = await createDb();
    const u = await db.user();
    const [item] = await db.admin<{ id: string; price: number }>(
      `select id, price from item_catalog where min_level = 2 and active and not is_premium and requires_item is null order by price limit 1`,
    );
    await db.admin('update coin_wallets set points = 1000 where user_id = $1', [u]);
    await expect(db.rpc(u, 'purchase_item', [item.id, 1, crypto.randomUUID()])).rejects.toThrow(/level requirement/);
    await db.admin('update coin_wallets set xp = $2 where user_id = $1', [u, unlockHours(2) * 60]);
    await db.rpc(u, 'purchase_item', [item.id, 1, crypto.randomUUID()]);
    const [owned] = await db.admin<{ n: number }>('select quantity_owned as n from user_inventory where user_id = $1 and item_id = $2', [u, item.id]);
    expect(owned.n).toBe(1);
  });

  it('drops the house-score achievement', async () => {
    const db = await createDb();
    const rows = await db.admin(`select 1 from achievement_catalog where id = 'dream-home'`);
    expect(rows).toHaveLength(0);
  });
});
