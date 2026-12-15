/** Migration 0028: price history, the card-free Plus week, pals and points per minute. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';
import { LAUNCH } from '../../src/game/pricing';
import { focusReward } from '../../src/game/economy';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});
type Ent = { plus: boolean; paid: boolean; plan: string; status: string; period_end: string | null; trial: { days: number; ends_at: string | null; blocked: string | null } };
const ent = (u: string) => db.rpc<Ent>(u, 'my_entitlements');
const adult = () => db.user({ age: 'adult' });
const iso = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
let v = 0;
const sub = (u: string, price: string, status = 'active', days = 30) =>
  db.admin(`select public.billing_save_subscription($1, $2, 'ctm_x', $3, $4, 'month', $5, $6, null, null, null, null, false, $7)`, [u, `sub_${u}`, price, status, iso(days - 30), iso(days), iso(++v / 864e5)]);
const study = async (u: string, minutes = 25) => {
  const id = crypto.randomUUID();
  await db.admin(`insert into public.focus_sessions (user_id, client_id, mode, planned_minutes, started_at) values ($1, $2, 'focus', $3, $4)`, [u, id, minutes, iso(-(minutes + 1) / 1440)]);
  return db.rpc<{ points: number }>(u, 'complete_focus_session', [id, minutes]);
};

describe('prices', () => {
  it('a project with nothing on sale starts at the launch price', async () => {
    const r = await db.admin<{ id: string; amount_cents: number }>(`select id, amount_cents from public.billing_plans where id <> 'free' order by sort`);
    expect(r.map((x) => x.amount_cents)).toEqual([LAUNCH.monthly, LAUNCH.yearly]);
  });

  it('earlier subscribers keep renewing at the price they agreed to', async () => {
    await db.admin(`update public.billing_plans set amount_cents = 499, provider_price_id = 'pri_old' where id = 'plus-monthly'`);
    const early = await adult();
    await sub(early, 'pri_old');
    await db.admin(`select public.billing_set_price('plus-monthly', 399, 'pri_new')`);
    await sub(early, 'pri_old', 'active', 60); // the next renewal, after the price changed
    expect((await ent(early)).paid).toBe(true);
    const b = await db.rpc<{ subscription: { agreed_amount: number; earlier_price: boolean } }>(early, 'my_billing');
    expect(b.subscription).toMatchObject({ agreed_amount: 499, earlier_price: true });

    const fresh = await adult();
    await sub(fresh, 'pri_new');
    const f = await db.rpc<{ subscription: { agreed_amount: number; earlier_price: boolean } }>(fresh, 'my_billing');
    expect(f.subscription).toMatchObject({ agreed_amount: 399, earlier_price: false });
  });

  it('an unknown price still grants nothing, and one price id never means two prices', async () => {
    const u = await adult();
    await rejects(sub(u, 'pri_never_sold'), /unknown price/);
    await rejects(db.admin(`select public.billing_set_price('plus-monthly', 299, 'pri_new')`), /already stands for another price/);
  });

  it('members cannot set prices', async () => {
    const u = await adult();
    await rejects(db.as(u, `select public.billing_set_price('plus-monthly', 100, 'pri_hack')`), /permission denied/);
    await rejects(db.as(u, `select * from public.billing_prices`), /permission denied/);
  });
});

describe('the card-free Plus week', () => {
  it('comes after a first real session, runs seven days, and never counts as paid', async () => {
    const u = await adult();
    expect((await ent(u)).trial.blocked).toBe('study-first');
    await rejects(db.rpc(u, 'start_plus_trial'), /study-first/);
    await study(u);
    const e = await db.rpc<Ent>(u, 'start_plus_trial');
    expect(e).toMatchObject({ plus: true, paid: false, plan: 'free', status: 'trial' });
    const days = (Date.parse(e.trial.ends_at!) - Date.now()) / 864e5;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
  });

  it('starts once, ends by itself, and keeps everything made during it', async () => {
    const u = await adult();
    await study(u);
    await db.admin(`update public.coin_wallets set points = 5000 where user_id = $1`, [u]);
    await db.rpc(u, 'start_plus_trial');
    await db.rpc(u, 'start_plus_trial'); // a second tab: same week, not another
    expect((await db.admin(`select * from public.plus_trials where user_id = $1`, [u])).length).toBe(1);
    await db.rpc(u, 'purchase_item', ['plus-globe', 1, crypto.randomUUID()]);
    await db.admin(`update public.plus_trials set ends_at = now() - interval '1 minute' where user_id = $1`, [u]);
    expect(await ent(u)).toMatchObject({ plus: false, paid: false, status: 'none' });
    expect((await ent(u)).trial.blocked).toBe('used');
    await rejects(db.rpc(u, 'start_plus_trial'), /used/);
    await rejects(db.rpc(u, 'purchase_item', ['plus-globe', 1, crypto.randomUUID()]), /plus required/);
    const inv = await db.admin<{ n: number }>(`select quantity_owned n from public.user_inventory where user_id = $1 and item_id = 'plus-globe'`, [u]);
    expect(inv[0].n).toBe(1);
  });

  it('someone on the week can still subscribe, and paying takes over', async () => {
    const u = await adult();
    await study(u);
    await db.rpc(u, 'start_plus_trial');
    expect((await db.admin<{ p: boolean }>(`select public.has_paid_plus($1) p`, [u]))[0].p).toBe(false); // what checkout asks
    await sub(u, 'pri_new');
    expect(await ent(u)).toMatchObject({ plus: true, paid: true, status: 'active', plan: 'plus-monthly' });
  });

  it('is not for under-13s, past subscribers, or when switched off', async () => {
    const kid = await db.user({ age: 'child' });
    await study(kid);
    await rejects(db.rpc(kid, 'start_plus_trial'), /age/);
    const past = await adult();
    await study(past);
    await sub(past, 'pri_new', 'canceled', -1);
    await rejects(db.rpc(past, 'start_plus_trial'), /subscribed/);
    const u = await adult();
    await study(u);
    await db.admin(`update public.billing_settings set value = 'false' where key = 'trial_enabled'`);
    await rejects(db.rpc(u, 'start_plus_trial'), /off/);
    await db.admin(`update public.billing_settings set value = 'true' where key = 'trial_enabled'`);
  });

  it('cannot be granted or extended from the app', async () => {
    const u = await adult();
    await rejects(db.as(u, `insert into public.plus_trials (user_id, ends_at) values ($1, now() + interval '9 years')`, [u]), /permission denied/);
  });
});

describe('pals', () => {
  const pals = async (u: string, list: unknown[]) => {
    await db.rpc(u, 'update_my_profile', [JSON.stringify({ companion: { kind: 'cat', name: 'Mochi', pals: list } })]);
    return (await db.admin<{ p: Array<{ kind: string }> }>(`select companion->'pals' p from public.profiles where id = $1`, [u]))[0].p.map((x) => x.kind);
  };
  it('Free has one; Plus up to three; nobody is sent away when Plus ends', async () => {
    const u = await adult();
    await db.rpc(u, 'update_my_profile', [JSON.stringify({ companion: { kind: 'cat', name: 'Mochi' } })]);
    await db.admin(`insert into public.user_inventory (user_id, item_id, quantity_owned) values ($1, 'companion-fox', 1), ($1, 'companion-dog', 1), ($1, 'companion-bear', 1)`, [u]);
    expect(await pals(u, [{ kind: 'fox' }])).toEqual([]);
    await sub(u, 'pri_new');
    expect(await pals(u, [{ kind: 'fox' }, { kind: 'fox' }, { kind: 'llama' }, { kind: 'dog' }, { kind: 'bear' }])).toEqual(['fox', 'dog']);
    await sub(u, 'pri_new', 'canceled', -1);
    expect(await pals(u, [{ kind: 'fox' }, { kind: 'dog' }])).toEqual(['fox', 'dog']);
    expect(await pals(u, [{ kind: 'fox' }, { kind: 'bear' }])).toEqual(['fox']);
  });
});

describe('the companion book', () => {
  it('still saves with all 14 companions, the longest names and thousands of hours', async () => {
    const u = await adult();
    const kinds = ['cat', 'bunny', 'panda', 'llama', 'capybara', 'duckling', 'bear', 'fox', 'frog', 'hamster', 'penguin', 'dog', 'star', 'cloud'];
    const name = 'Ünïcödé Ñamé 12345678'.slice(0, 20);
    const book = Object.fromEntries(kinds.map((k) => [k, [name, 599999]]));
    const pal = (kind: string) => ({ kind, name, accessory: 'scarf', coat: 'coat-midnight' });
    await db.rpc(u, 'update_my_profile', [JSON.stringify({ companion: { kind: 'cat', name, accessory: 'scarf', coat: 'coat-midnight', book, pals: [pal('fox'), pal('dog')] } })]);
    const c = (await db.admin<{ c: { book?: Record<string, unknown> } | null }>(`select companion c from public.profiles where id = $1`, [u]))[0].c;
    expect(Object.keys(c?.book ?? {})).toHaveLength(14);
  });
});

describe('points', () => {
  it.each([5, 10, 15, 20, 25, 50, 90])('the app and the server agree on a %i minute session', async (m) => {
    const u = await adult();
    const before = (await db.admin<{ points: number }>(`select points from public.coin_wallets where user_id = $1`, [u]))[0].points;
    expect((await study(u, m)).points - before).toBe(focusReward(m).points);
  });
});
