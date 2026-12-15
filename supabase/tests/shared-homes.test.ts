/** Migration 0029: who may open, enter, furnish and leave a shared home. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';
import { SHARED_LAND, sharedZone } from '../../src/game/sharedHome';

let db: Db;
let host: string, free: string, third: string, stranger: string;
beforeAll(async () => {
  db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_m' where id = 'plus-monthly'`);
  [host, free, third, stranger] = await Promise.all(['Host', 'Free', 'Third', 'Stranger'].map((name) => db.user({ age: 'adult', name })));
  for (const u of [host, free, third, stranger]) await db.admin(`update public.coin_wallets set points = 1000 where user_id = $1`, [u]);
  await db.befriend(host, free);
  await db.befriend(host, third);
  await plus(host, true);
});
let v = 0;
const plus = (u: string, on: boolean) =>
  db.admin(`select public.billing_save_subscription($1, $2, 'c', 'pri_m', $3, 'month', now() - interval '1 day', $4, null, null, null, null, false, $5)`, [
    u, `s_${u}`, on ? 'active' : 'canceled', new Date(Date.now() + (on ? 30 : -1) * 864e5).toISOString(), new Date(Date.now() + ++v * 1000).toISOString(),
  ]);
type State = { owner: string; can_invite: boolean; members: Array<{ id: string; slot: number; total: number; week: number }>; items: Array<{ id: string; item: string; x: number; y: number; by: string }>; log: Array<{ action: string }> };
const state = (u: string, h: string) => db.rpc<State>(u, 'shared_home_state', [h]);
const points = async (u: string) => (await db.admin<{ p: number }>(`select points p from public.coin_wallets where user_id = $1`, [u]))[0].p;
const owns = async (u: string, i: string) => Number((await db.admin<{ n: number }>(`select coalesce(sum(quantity_owned), 0) n from public.user_inventory where user_id = $1 and item_id = $2`, [u, i]))[0].n);
const place = async (u: string, h: string, item: string, x: number, y: number, id = crypto.randomUUID()) => (await db.rpc(u, 'place_shared_item', [h, id, item, x, y, 0, 0]), id);
async function open(...guests: string[]) {
  await db.admin(`delete from public.shared_homes`);
  const h = await db.rpc<string>(host, 'create_shared_home', ['Maple House']);
  for (const g of guests) {
    await db.rpc(host, 'invite_to_shared_home', [h, g]);
    await db.rpc(g, 'respond_shared_home', [h, true]);
  }
  return h;
}

describe('shared homes', () => {
  it('the app and the database agree on every tile', async () => {
    for (let x = -1; x <= SHARED_LAND.w; x++)
      for (let y = -1; y <= SHARED_LAND.d; y++) expect((await db.admin<{ z: string }>(`select public.shared_zone($1, $2) z`, [x, y]))[0].z, `${x},${y}`).toBe(sharedZone(x, y));
  });

  it('opening needs Plus; being invited does not', async () => {
    await db.admin(`delete from public.shared_homes`);
    await rejects(db.rpc(free, 'create_shared_home', ['Mine']), /plus required/);
    const h = await open(free);
    expect((await state(free, h)).members.map((m) => m.id)).toEqual([host, free]);
    await place(free, h, 'armchair', 2, 5);
    await rejects(db.rpc(host, 'create_shared_home', ['Second']), /already look after/);
  });

  it('strangers and uninvited friends can’t look inside, join or touch anything', async () => {
    const h = await open(free);
    const id = await place(host, h, 'armchair', 2, 5);
    for (const u of [stranger, third]) {
      await rejects(state(u, h), /not a member/);
      await rejects(db.rpc(u, 'respond_shared_home', [h, true]), /no invitation/);
      await rejects(place(u, h, 'armchair', 4, 5), /not a member/);
      await rejects(db.rpc(u, 'move_shared_item', [id, 4, 5, 0]), /not a member/);
      await rejects(db.rpc(u, 'take_shared_item', [id]), /not your item/);
    }
    await rejects(db.as(stranger, `select * from public.shared_homes`), /permission denied/);
    await rejects(db.as(free, `delete from public.shared_home_items`), /permission denied/);
    await rejects(db.rpc(host, 'invite_to_shared_home', [h, stranger]), /friends only/);
    await rejects(db.rpc(free, 'invite_to_shared_home', [h, third]), /only the owner/);
  });

  it('bedrooms are private to furnish; common rooms are shared; pieces stay their buyer’s', async () => {
    const h = await open(free);
    await rejects(place(free, h, 'armchair', 1, 1), /not your room/); // the host's bedroom
    await place(free, h, 'armchair', 4, 1);
    const sofa = await place(host, h, 'armchair', 2, 5);
    await db.rpc(free, 'move_shared_item', [sofa, 3, 5, 0]); // rearranging the living room together is fine
    await rejects(db.rpc(free, 'move_shared_item', [sofa, 5, 2, 0]), /not your item/); // carrying it off is not
    await rejects(db.rpc(free, 'take_shared_item', [sofa]), /not your item/);
    await rejects(place(host, h, 'armchair', 3, 5), /spot taken/);
    await rejects(place(host, h, 'flower-bed', 2, 4), /outdoors only/);
    await rejects(place(host, h, 'armchair', 0, 0), /indoors only/);
    await rejects(place(host, h, 'armchair', 40, 2), /does not fit/);
    await place(host, h, 'flower-bed', 0, 8);
  });

  it('points are spent once, and a piece taken back goes to your own storage', async () => {
    const h = await open(free);
    const before = await points(free);
    const id = crypto.randomUUID();
    await place(free, h, 'armchair', 2, 5, id);
    await place(free, h, 'armchair', 2, 5, id); // a retry after a dropped connection
    expect(before - (await points(free))).toBe(45);
    const had = await owns(free, 'armchair');
    await db.rpc(free, 'take_shared_item', [id]);
    await db.rpc(free, 'take_shared_item', [id]);
    expect((await owns(free, 'armchair')) - had).toBe(1);
  });

  it('two people placing in the same spot at the same moment: one wins', async () => {
    const h = await open(free);
    const r = await Promise.allSettled([place(host, h, 'armchair', 3, 5), place(free, h, 'armchair', 3, 5)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((await state(host, h)).items).toHaveLength(1);
  });

  it('contributions are real focus minutes since moving in', async () => {
    const h = await open(free);
    const add = (min: number, when: string) => db.admin(`insert into public.focus_sessions (user_id, client_id, mode, started_at, completed_at, minutes, rewarded) values ($1, $2, 'focus', now(), ${when}, $3, true)`, [free, crypto.randomUUID(), min]);
    await add(25, 'now()');
    await add(5, 'now()'); // too short to count
    await add(50, `now() - interval '30 days'`); // before moving in
    expect((await state(host, h)).members.find((m) => m.id === free)).toMatchObject({ total: 25, week: 25 });
  });

  it('when the owner’s Plus ends the home stays open; only inviting waits', async () => {
    const h = await open(free);
    await plus(host, false);
    expect((await state(free, h)).members).toHaveLength(2);
    expect((await state(host, h)).can_invite).toBe(false);
    await place(host, h, 'armchair', 2, 5);
    await rejects(db.rpc(host, 'invite_to_shared_home', [h, third]), /plus required/);
    await plus(host, true);
  });

  it('leaving: your pieces come with you, the home passes on, the last one out closes it', async () => {
    const h = await open(free, third);
    await place(host, h, 'armchair', 2, 5);
    await place(free, h, 'armchair', 4, 5);
    const had = await owns(host, 'armchair');
    await db.rpc(host, 'leave_shared_home', [h]);
    expect((await owns(host, 'armchair')) - had).toBe(1);
    const s = await state(free, h);
    expect(s.owner).toBe(free);
    expect(s.items.map((i) => i.by)).toEqual([free]);
    await rejects(state(host, h), /not a member/);
    await db.rpc(free, 'remove_from_shared_home', [h, third]);
    await rejects(state(third, h), /not a member/);
    await db.rpc(free, 'leave_shared_home', [h]);
    expect(await db.admin(`select * from public.shared_homes`)).toEqual([]);
  });

  it('a block made after the invitation still counts, and the fifth person has no bed', async () => {
    const h = await open(free, third);
    const extra = await Promise.all([1, 2].map(() => db.user({ age: 'adult' })));
    for (const e of extra) await db.befriend(host, e);
    await db.rpc(host, 'invite_to_shared_home', [h, extra[0]]);
    await rejects(db.rpc(host, 'invite_to_shared_home', [h, extra[1]]), /every bedroom/);
    await db.rpc(free, 'block_user', [extra[0]]);
    await rejects(db.rpc(extra[0], 'respond_shared_home', [h, true]), /blocked/);
  });

  it('deleting the owner’s account leaves the home to the others', async () => {
    const owner = await db.user({ age: 'adult' });
    const pal = await db.user({ age: 'adult' });
    await db.befriend(owner, pal);
    await plus(owner, true);
    const h = await db.rpc<string>(owner, 'create_shared_home', ['Old house']);
    await db.rpc(owner, 'invite_to_shared_home', [h, pal]);
    await db.rpc(pal, 'respond_shared_home', [h, true]);
    await db.admin(`delete from auth.users where id = $1`, [owner]);
    expect(await state(pal, h)).toMatchObject({ owner: pal });
  });
});
