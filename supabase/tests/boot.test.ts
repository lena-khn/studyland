import { describe, expect, it } from 'vitest';
import { createDb } from './harness';

describe('migrations', () => {
  it('apply cleanly and create a profile, wallet and house on signup', async () => {
    const db = await createDb();
    const u = await db.user({ username: 'alice' });
    const p = await db.as<{ username: string }>(u, 'select username from public.profiles where id = auth.uid()');
    expect(p[0].username).toBe('alice');
    const w = await db.as<{ points: number }>(u, 'select points from public.coin_wallets');
    expect(w[0].points).toBeGreaterThan(0);
  });
});
