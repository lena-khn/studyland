/** Limited-access freemium (migration 0026): limits and free uses are counted by the database, once, for good. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, rejects, type Db } from './harness';
import { ACCESS, type FeatureId } from '../../src/game/access';
import { countRooms } from '../../src/engine/layout';
import { emptyHouse, type HouseLayout } from '../../src/engine/types';

let db: Db;
beforeAll(async () => {
  db = await createDb();
  await db.admin(`update public.billing_plans set provider_price_id = 'pri_test_month' where id = 'plus-monthly'`);
});

type Access = { plus: boolean; features: Record<FeatureId, { limit: number | null; used: number; keys: Record<string, number> | null; refs: Record<string, string> | null; resets_at: string | null }> };
const access = (u: string) => db.rpc<Access>(u, 'my_feature_access');
const begin = (u: string, f: FeatureId, ref: string, key: string | null = null) => db.rpc<Access>(u, 'feature_begin', [f, ref, key]);
const end = (u: string, f: FeatureId, ref: string, gaveUp: boolean) => db.rpc<Access>(u, 'feature_end', [f, ref, gaveUp]);
const used = async (u: string, f: FeatureId) => (await access(u)).features[f].used;
const adult = () => db.user({ age: 'adult' });

let v = 0;
/** What the Paddle webhook does once a subscription is verified. */
async function setPlus(u: string, on: boolean) {
  const end = new Date(Date.now() + (on ? 30 : -1) * 86400_000).toISOString();
  await db.admin(`select public.billing_save_subscription($1, $2, 'ctm_x', 'pri_test_month', $3, 'month', $4, $5, null, null, null, null, false, $6)`, [
    u, `sub_${u}`, on ? 'active' : 'canceled', new Date(Date.now() - 86400_000 * 31).toISOString(), end, new Date(Date.now() + ++v * 1000).toISOString(),
  ]);
}
async function rich(u: string) {
  await db.admin(`update public.coin_wallets set points = 100000, xp = 100000 where user_id = $1`, [u]);
}

describe('the registry', () => {
  it('the app and the database agree on every limit', async () => {
    const rows = await db.admin<{ feature_id: string; tier: string; free_limit: number | null; plus_limit: number | null; period: string; per_key: boolean; grace_min: number | null; counted: string | null }>(`select * from public.feature_limits`);
    const limited = ACCESS.filter((r) => r.period);
    expect(rows.map((r) => r.feature_id).sort()).toEqual(limited.map((r) => r.id).sort());
    for (const r of limited) {
      const s = rows.find((x) => x.feature_id === r.id)!;
      expect([s.tier, s.free_limit, s.plus_limit, s.period, s.per_key, s.grace_min, s.counted], r.id).toEqual([r.tier, r.free, r.plus, r.period, !!r.perKey, r.graceMin ?? null, r.counted ?? null]);
    }
  });

  it('a limit can be changed in the database and takes effect at once', async () => {
    const u = await adult();
    for (const n of [1, 2, 3]) await begin(u, 'companion-outings', `o${n}`);
    await db.admin(`update public.feature_limits set free_limit = 4 where feature_id = 'companion-outings'`);
    await begin(u, 'companion-outings', 'o4');
    await rejects(begin(u, 'companion-outings', 'o5'), /limit reached: companion-outings/);
    await db.admin(`update public.feature_limits set free_limit = 3 where feature_id = 'companion-outings'`);
  });
});

describe('free uses', () => {
  it.each(ACCESS.filter((r) => r.counted === 'begin' && !r.perKey).map((r) => [r.id, r.free!] as const))('%s: %i, then Plus', async (id, n) => {
    const u = await adult();
    for (let i = 0; i < n; i++) await begin(u, id as FeatureId, `ref-${i}`);
    expect(await used(u, id as FeatureId)).toBe(n);
    await rejects(begin(u, id as FeatureId, 'one-more'), new RegExp(`limit reached: ${id}`));
    await setPlus(u, true);
    await begin(u, id as FeatureId, 'with-plus');
    expect((await access(u)).features[id as FeatureId].limit).toBe(null);
  });

  it('a retry of the same use is counted once', async () => {
    const u = await adult();
    for (let i = 0; i < 4; i++) await begin(u, 'custom-weather', 'same');
    expect(await used(u, 'custom-weather')).toBe(1);
  });

  it('many requests at once never spend more than the allowance', async () => {
    const u = await adult();
    const r = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => begin(u, 'custom-weather', `tap-${i}`)));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(3);
    expect(await used(u, 'custom-weather')).toBe(3);
  });

  it('a finished use cannot be started again under the same name', async () => {
    const u = await adult();
    await begin(u, 'focus-activities', 's1');
    await end(u, 'focus-activities', 's1', false);
    await rejects(begin(u, 'focus-activities', 's1'), /limit reached/);
  });

  it('stopping early gives it back; stopping late does not', async () => {
    const u = await adult();
    await begin(u, 'focus-activities', 'early');
    await end(u, 'focus-activities', 'early', true);
    expect(await used(u, 'focus-activities')).toBe(0);
    await begin(u, 'focus-activities', 'late');
    await db.admin(`update public.feature_uses set started_at = now() - interval '6 minutes' where user_id = $1 and ref = 'late'`, [u]);
    await end(u, 'focus-activities', 'late', true);
    expect(await used(u, 'focus-activities')).toBe(1);
  });

  it('giving back is limited, so start-stop is not an endless trial', async () => {
    const u = await adult();
    for (let i = 0; i < 5; i++) {
      await begin(u, 'custom-weather', `g${i}`);
      await end(u, 'custom-weather', `g${i}`, true);
    }
    await begin(u, 'custom-weather', 'g6');
    await end(u, 'custom-weather', 'g6', true);
    expect(await used(u, 'custom-weather')).toBe(1);
  });

  it('each season has its own try', async () => {
    const u = await adult();
    for (const s of ['spring', 'summer', 'autumn', 'winter']) await begin(u, 'seasons', `v-${s}`, s);
    await rejects(begin(u, 'seasons', 'again', 'winter'), /limit reached: seasons/);
    await rejects(begin(u, 'seasons', 'x', 'monsoon'), /unknown key/);
    expect((await access(u)).features.seasons.keys).toEqual({ spring: 1, summer: 1, autumn: 1, winter: 1 });
  });

  it('a report or preview you opened stays open', async () => {
    const u = await adult();
    await begin(u, 'focus-report', 'report');
    await db.admin(`update public.feature_uses set started_at = now() - interval '40 days' where user_id = $1`, [u]);
    const a = await begin(u, 'focus-report', 'report');
    expect(a.features['focus-report'].used).toBe(1);
    expect(Object.keys(a.features['focus-report'].refs!)).toEqual(['report']);
  });
});

describe('a client cannot get around it', () => {
  it('cannot write the ledger or the limits, or read someone else’s', async () => {
    const u = await adult();
    const other = await adult();
    await begin(u, 'custom-weather', 'a');
    await rejects(db.as(u, `delete from public.feature_uses where user_id = $1`, [u]), /permission denied/);
    await rejects(db.as(u, `update public.feature_uses set status = 'released' where user_id = $1`, [u]), /permission denied/);
    await rejects(db.as(u, `insert into public.feature_uses (user_id, feature_id, ref) values ($1, 'custom-weather', 'b')`, [u]), /permission denied/);
    await rejects(db.as(u, `update public.feature_limits set free_limit = 99`), /permission denied/);
    expect(await db.as(other, `select * from public.feature_uses`)).toEqual([]);
    for (const call of [`settle_use('${u}', 'custom-weather', 'a', true)`, `record_use('${other}', 'custom-weather', 'a', null)`, `require_allowance('${u}', 'custom-weather')`, `store_house('${u}', '{}')`, `feature_cap('${other}', 'land-blocks')`])
      await rejects(db.as(u, `select public.${call}`), /permission denied/);
  });

  it('signed-out visitors cannot start a trial', async () => {
    await rejects(db.as(null, `select public.feature_begin('custom-weather', 'x', null)`), /permission denied/);
  });

  it('features the database counts itself cannot be started or given back by the app', async () => {
    const u = await adult();
    await rejects(begin(u, 'host-sessions', 'x'), /unknown feature/);
    await rejects(end(u, 'study-places', 'x', true), /unknown feature/);
  });
});

describe('study rooms', () => {
  const room = (u: string, env: string) => db.rpc<string>(u, 'create_study_room', ['Room', env, 25, 5]);
  const start = async (u: string, r: string) => (await db.rec<{ id: string }>(u, 'start_room_timer', [r, 25, 5, 1])).id;
  /** pretend the session ran its course */
  const pass = (s: string) => db.admin(`update public.study_room_sessions set started_at = started_at - interval '3 hours' where id = $1`, [s]);

  it('three hosted sessions a week, and a new week refills them', async () => {
    const u = await adult();
    const r = await room(u, 'cafe');
    for (let i = 0; i < 3; i++) await pass(await start(u, r));
    await rejects(start(u, r), /limit reached: host-sessions/);
    const a = (await access(u)).features['host-sessions'];
    expect(a.used).toBe(3);
    expect(Date.parse(a.resets_at!)).toBeGreaterThan(Date.now());
    await db.admin(`update public.feature_uses set started_at = started_at - interval '7 days' where user_id = $1`, [u]);
    expect(await used(u, 'host-sessions')).toBe(0);
    await start(u, r);
  });

  it('pressing start twice is one session', async () => {
    const u = await adult();
    const r = await room(u, 'cafe');
    expect(await start(u, r)).toBe(await start(u, r));
    expect(await used(u, 'host-sessions')).toBe(1);
  });

  it('ending in the first minutes gives the session back', async () => {
    const u = await adult();
    const r = await room(u, 'tokyo-rain');
    await start(u, r);
    await db.rpc(u, 'end_room_session', [r]);
    expect(await used(u, 'host-sessions')).toBe(0);
    expect(await used(u, 'study-places')).toBe(0);
  });

  it('three sessions in Plus places, ever; opening a room there costs nothing', async () => {
    const u = await adult();
    const r = await room(u, 'tokyo-rain');
    expect(await used(u, 'study-places')).toBe(0);
    for (let i = 0; i < 3; i++) {
      await pass(await start(u, r));
      await db.admin(`update public.feature_uses set started_at = started_at - interval '7 days' where user_id = $1`, [u]); // weekly refills, places don't
    }
    await rejects(start(u, r), /limit reached: study-places/);
    await rejects(room(u, 'winter-lodge'), /limit reached: study-places/);
    // the same room goes on in a free place
    await db.rpc(u, 'update_room', [r, null, 'cafe', null, null, null]);
    await start(u, r);
  });

  it('a running session cannot be moved into a Plus place to dodge the count', async () => {
    const u = await adult();
    const r = await room(u, 'cafe');
    await start(u, r);
    await rejects(db.rpc(u, 'update_room', [r, null, 'tokyo-rain', null, null, null]), /finish session first/);
  });

  it('joining is never counted, and Plus hosts are never limited', async () => {
    const host = await adult();
    const friend = await adult();
    await setPlus(host, true);
    const r = await room(host, 'tokyo-rain');
    await db.befriend(host, friend);
    await db.rpc(host, 'invite_friend_to_room', [r, friend]);
    await db.rpc(friend, 'respond_room_invite', [r, true]);
    for (let i = 0; i < 5; i++) await pass(await start(host, r));
    expect(await used(friend, 'host-sessions')).toBe(0);
    expect(await used(host, 'host-sessions')).toBe(0);
  });
});

/** `n` closed 1×1 rooms in a row, with shared walls. */
function row(n: number): HouseLayout {
  const h = emptyHouse(6);
  for (let x = 0; x < n; x++) {
    h.floors[`0:${x},0`] = { m: 'floor-oak' };
    h.walls[`0:h:${x},0`] = { m: 'wall-cream' };
    h.walls[`0:h:${x},1`] = { m: 'wall-cream' };
    h.walls[`0:v:${x},0`] = { m: 'wall-cream' };
  }
  h.walls[`0:v:${n},0`] = { m: 'wall-cream' };
  return h;
}

describe('house', () => {
  const materials = async (u: string) => {
    await rich(u);
    await db.rpc(u, 'purchase_item', ['floor-oak', 50, crypto.randomUUID()]);
    await db.rpc(u, 'purchase_item', ['wall-cream', 50, crypto.randomUUID()]);
  };

  it('the app and the database count rooms the same way', async () => {
    const open = row(3);
    delete open.walls['0:h:1,0'];
    const fenced = row(2);
    fenced.walls['0:v:1,0'] = { m: 'wall-fence' };
    const merged = row(3);
    delete merged.walls['0:v:1,0'];
    const door = row(2);
    door.walls['0:v:1,0'] = { m: 'wall-cream', open: 'door-wood' };
    const path = row(2);
    path.floors['0:1,0'] = { m: 'path-stone' };
    const upstairs = row(2);
    upstairs.floors['1:0,0'] = { m: 'floor-oak' };
    const cases: Array<[HouseLayout, number]> = [[emptyHouse(6), 0], [row(1), 1], [row(5), 5], [open, 2], [fenced, 1], [merged, 2], [door, 2], [path, 1], [upstairs, 2]];
    for (const [h, n] of cases) {
      expect(countRooms(h)).toBe(n);
      expect((await db.admin<{ n: number }>(`select public.count_rooms($1) as n`, [JSON.stringify(h)]))[0].n).toBe(n);
    }
  });

  it('three rooms on Free; a bigger house from before stays editable', async () => {
    const u = await adult();
    await materials(u);
    await db.rpc(u, 'save_house', [JSON.stringify(row(3))]);
    await rejects(db.rpc(u, 'save_house', [JSON.stringify(row(4))]), /limit reached: house-rooms/);
    await setPlus(u, true);
    await db.rpc(u, 'save_house', [JSON.stringify(row(5))]);
    await setPlus(u, false);
    expect((await access(u)).plus).toBe(false);
    await db.rpc(u, 'save_house', [JSON.stringify({ ...row(5), objects: [] })]);
    await rejects(db.rpc(u, 'save_house', [JSON.stringify(row(6))]), /limit reached: house-rooms/);
    // knocking a room down by accident can always be undone
    await db.rpc(u, 'save_house', [JSON.stringify(row(2))]);
    await db.rpc(u, 'save_house', [JSON.stringify(row(5))]);
    expect((await access(u)).features['house-rooms'].limit).toBe(5);
  });

  it('three extra patches of land on Free, counted across purchases', async () => {
    const u = await adult();
    await rich(u);
    const buy = (b: string[]) => db.rpc(u, 'purchase_land_blocks', [b, crypto.randomUUID()]);
    await rejects(buy(['3,0', '3,1', '3,2', '0,3']), /limit reached: land-blocks/);
    await buy(['3,0', '3,1']);
    await rejects(buy(['3,2', '0,3']), /limit reached/);
    await buy(['3,2']);
    const before = await db.admin<{ points: number }>(`select points from public.coin_wallets where user_id = $1`, [u]);
    await rejects(buy(['0,3']), /limit reached/);
    expect(await db.admin(`select points from public.coin_wallets where user_id = $1`, [u])).toEqual(before);
    await setPlus(u, true);
    await buy(['0,3', '1,3']);
    await setPlus(u, false);
    expect(await used(u, 'land-blocks')).toBe(5); // kept
  });

  it('one saved design on Free, twenty with Plus, none lost afterwards', async () => {
    const u = await adult();
    const save = (n: string) => db.rpc<string>(u, 'save_house_design', [n, JSON.stringify(emptyHouse(6))]);
    const first = await save('Cottage');
    await rejects(save('Second'), /limit reached: design-presets/);
    await setPlus(u, true);
    await save('Second');
    await setPlus(u, false);
    expect(await db.as(u, `select id from public.house_designs`)).toHaveLength(2);
    const other = await adult();
    await db.rpc(other, 'delete_house_design', [first]);
    expect(await db.as(u, `select id from public.house_designs`)).toHaveLength(2);
    await rejects(db.rpc(other, 'save_house_design', ['Forged', JSON.stringify(row(2))]), /not owned/);
  });

  it('extra storeys and the wider collections are Plus; what is owned stays', async () => {
    const u = await adult();
    await rich(u);
    const buy = (id: string) => db.rpc(u, 'purchase_item', [id, 1, crypto.randomUUID()]);
    for (const id of ['permit-floor-2', 'piano', 'fountain', 'facade-brick', 'plus-koi-pond']) await rejects(buy(id), /plus required/);
    await buy('desk');
    await setPlus(u, true);
    await buy('piano');
    await setPlus(u, false);
    await rejects(buy('piano'), /plus required/);
    expect(await db.as(u, `select quantity_owned as n from public.user_inventory where item_id = 'piano'`)).toEqual([{ n: 1 }]);
  });
});

describe('companions', () => {
  const pick = (u: string, kind: string) => db.rpc(u, 'update_my_profile', [JSON.stringify({ companion: { kind, name: 'X', accessory: 'none' } })]);
  const kind = async (u: string) => (await db.admin<{ k: string }>(`select companion->>'kind' as k from public.profiles where id = $1`, [u]))[0].k;

  it('the first one is yours for good; the rest come with Plus and stay after it', async () => {
    const u = await adult();
    await rich(u);
    await pick(u, 'panda');
    expect(await used(u, 'companions')).toBe(1);
    await pick(u, 'bunny');
    expect(await kind(u)).toBe('panda');
    await rejects(db.rpc(u, 'purchase_item', ['companion-dog', 1, crypto.randomUUID()]), /plus required/);
    await setPlus(u, true);
    await db.rpc(u, 'purchase_item', ['companion-dog', 1, crypto.randomUUID()]);
    await setPlus(u, false);
    await pick(u, 'dog');
    expect(await kind(u)).toBe('dog');
    await pick(u, 'panda');
    expect(await kind(u)).toBe('panda');
  });

  it('a Plus species cannot be forged as a starter', async () => {
    const u = await adult();
    await pick(u, 'fox');
    expect(await kind(u)).toBe('cat');
  });
});

describe('guest progress from before the change', () => {
  const payload = { points: 10, owned: { piano: 1, desk: 1, 'plus-koi-pond': 1 }, house: emptyHouse(6), sessions: [], achievements: [], profile: {} };
  const items = async (u: string) => (await db.as<{ item_id: string }>(u, `select item_id from public.user_inventory where item_id in ('piano', 'desk', 'plus-koi-pond') order by 1`)).map((r) => r.item_id);

  it('brings earned pieces along for 60 days, never Plus exclusives', async () => {
    const u = await adult();
    await db.rpc(u, 'import_guest_progress', [JSON.stringify(payload)]);
    expect(await items(u)).toEqual(['desk', 'piano']);
  });

  it('after that, only free pieces', async () => {
    await db.admin(`update public.billing_settings set value = '2020-01-01' where key = 'legacy_guest_import_until'`);
    const u = await adult();
    await db.rpc(u, 'import_guest_progress', [JSON.stringify(payload)]);
    expect(await items(u)).toEqual(['desk']);
  });
});

describe('study clubs', () => {
  it('one clubhouse on Free', async () => {
    const u = await adult();
    const make = (n: string) => db.rpc(u, 'create_club', [n, '', 'book', 'mint', 'invite']);
    await make('Night owls');
    await rejects(make('Early birds'), /limit reached: study-clubs/);
    await setPlus(u, true);
    await make('Early birds');
  });
});

describe('the whole journey: Free → paid → ended', () => {
  it('every single Plus piece is locked, opens when the payment is confirmed, and locks again for new purchases', async () => {
    const u = await adult();
    await rich(u);
    await db.rpc(u, 'update_my_profile', [JSON.stringify({ companion: { kind: 'cat', name: 'M' } })]);
    const items = await db.admin<{ id: string; one_time: boolean }>(`select id, one_time from public.item_catalog where is_premium and active order by (id = 'permit-floor-3'), id`);
    expect(items.length).toBeGreaterThan(100);
    const buy = (id: string) => db.rpc(u, 'purchase_item', [id, 1, crypto.randomUUID()]);
    const look = async (kind: string, id: string) => {
      await db.rpc(u, 'update_my_profile', [JSON.stringify({ avatar: { [kind]: id } })]);
      return (await db.admin<{ v: string | null }>(`select avatar->>$2 as v from public.profiles where id = $1`, [u, kind]))[0].v === id;
    };
    const wardrobe = await db.admin<{ kind: string; id: string }>(`select kind, id from public.plus_content where kind in ('hair', 'outfit', 'hat', 'glasses', 'bag', 'expression')`);

    for (const i of items) await rejects(buy(i.id), i.id === 'companion-cat' ? /plus required|already owned/ : /plus required/);
    for (const w of wardrobe) expect(await look(w.kind, w.id), w.id).toBe(false);

    await setPlus(u, true); // what the verified Paddle webhook does
    expect((await db.rpc<{ plus: boolean }>(u, 'my_entitlements')).plus).toBe(true);
    const a = await access(u);
    for (const [id, f] of Object.entries(a.features)) if (!['design-presets', 'active-companions', 'shared-homes', 'study-clubs'].includes(id)) expect(f.limit, id).toBe(null);
    for (const i of items) if (i.id !== 'companion-cat') await buy(i.id);
    for (const w of wardrobe) expect(await look(w.kind, w.id), w.id).toBe(true);

    await setPlus(u, false);
    await db.rpc(u, 'update_my_profile', [JSON.stringify({ avatar: { hair: 'bob' } })]);
    for (const w of wardrobe) expect(await look(w.kind, w.id), w.id).toBe(false);
    for (const i of items.filter((x) => !x.one_time)) await rejects(buy(i.id), /plus required/);
    // and everything bought meanwhile is still there
    const [{ n }] = await db.admin<{ n: number }>(`select count(*)::int as n from public.user_inventory i join public.item_catalog c on c.id = i.item_id where i.user_id = $1 and c.is_premium and i.quantity_owned > 0`, [u]);
    expect(n).toBe(items.length);
  });
});
