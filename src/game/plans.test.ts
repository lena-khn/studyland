import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALWAYS_FREE, FREE_ENTITLEMENTS, LIMITS, PLANS, PLUS_CONTENT, canUse, isPlus, keepIfOffline, perMonth, yearlySavingPct, type Entitlements } from './plans';
import { CATALOG } from '@/engine/catalog';
import { FURNITURE } from '@/assets/furniture';
import { PAINT } from '@/assets/structure';
import { ROOF_COLORS, ROOF_STYLES } from '@/assets/roofs';
import { FACADE_PATTERN } from '@/assets/facade';
import { STUDY_PLACES } from '@/features/studyroom/themes';
import { COATS } from '@/features/plus/coats';
import { BUILTIN_PRESETS, PLUS_PRESETS } from '@/stores/sound';
import { ACCESS, allowance, allowanceLabel, freeLimit, rule, type FeatureId } from './access';
import { COMPARE, PLUS_HIGHLIGHTS } from './plans';
import { LIMIT_COPY } from '@/features/plus/previews';
import { countRooms, placedCounts } from '@/engine/layout';
import { getItem } from '@/engine/catalog';
import { STARTER_ROOM } from '@/features/house/starterRoom';
import { freeHouse, plusHouse } from '@/features/house/demo';
import { DEFAULT_AVATAR } from '@/assets/characters';
import { SOUNDS } from '@/lib/audio';

import { BAGS, COMPANIONS, EXPRESSIONS, GLASSES, HAIR_STYLES, HATS, OUTFITS } from '@/assets/characters';
import { SCENE_ACTIVITIES } from '@/features/focus/scene/activities';

const migration = readFileSync('supabase/migrations/0020_subscriptions.sql', 'utf8') + readFileSync('supabase/migrations/0021_paddle_billing.sql', 'utf8') + readFileSync('supabase/migrations/0023_exterior_studio.sql', 'utf8') + readFileSync('supabase/migrations/0026_feature_access.sql', 'utf8') + readFileSync('supabase/migrations/0028_launch_plus.sql', 'utf8');

describe('plans', () => {
  it('prices are the configured proposals and the yearly saving is computed, not invented', () => {
    expect(PLANS.free.amount).toBe(0);
    expect(PLANS['plus-monthly'].amount).toBe(399);
    expect(PLANS['plus-yearly'].amount).toBe(2999);
    expect(yearlySavingPct()).toBe(37);
    expect(perMonth(PLANS['plus-yearly'])).toBe(250);
    for (const p of Object.values(PLANS)) expect(p.renewal.length).toBeGreaterThan(10);
  });
  it('the database seeds the same prices', () => {
    // only where nothing is on sale yet: a live plan's price changes together with its Paddle price
    expect(migration).toMatch(/set amount_cents = 399 where id = 'plus-monthly' and provider_price_id is null/);
    expect(migration).toMatch(/set amount_cents = 2999 where id = 'plus-yearly' and provider_price_id is null/);
  });
  it('free users can use everything that is not Plus', () => {
    expect(canUse(FREE_ENTITLEMENTS, 'item', 'sofa')).toBe(true);
    expect(canUse(FREE_ENTITLEMENTS, 'environment', 'library')).toBe(true);
    expect(canUse(FREE_ENTITLEMENTS, 'item', 'plus-velvet-sofa')).toBe(false);
    expect(canUse({ plus: true }, 'item', 'plus-velvet-sofa')).toBe(true);
  });
  it('safety, privacy, studying and accessibility are never gated', () => {
    for (const f of ALWAYS_FREE) expect(isPlus('feature', f), f).toBe(false);
    // hosting limits as specified: 6 on Free, 12 with Plus (joining a friend's room is never limited by plan)
    expect(LIMITS.free.roomCapacity).toBe(6);
    expect(LIMITS.plus.roomCapacity).toBe(12);
    expect(migration).toMatch(/case when has_plus\(u\) then 12 else 6 end/);
  });
});

describe('Plus content is real and in sync', () => {
  it('every Plus item is in the catalog, marked plus, and drawn', () => {
    for (const id of PLUS_CONTENT.item) {
      const it = CATALOG.find((i) => i.id === id);
      expect(it, id).toBeTruthy();
      expect(it!.plus, id).toBe(true);
      if (it!.category === 'paint') expect(PAINT[id], id).toBeTruthy();
      else if (it!.category === 'roof') expect(ROOF_STYLES[id], id).toBeTruthy();
      else if (it!.category === 'roofcolor') expect(ROOF_COLORS[id], id).toBeTruthy();
      else if (it!.category === 'facade') expect(FACADE_PATTERN[id], id).toBeTruthy();
      else if (it!.category === 'exdecor' || it!.category === 'upgrade') expect(it!.name).toBeTruthy();
      else if (FURNITURE[id]) expect(FURNITURE[id], id).toBeTypeOf('function');
      else expect(['floor-tile', 'wall-piece', 'opening', 'wall-decor'], id).toContain(it!.placement); // drawn as structure or on a wall
    }
    expect(CATALOG.filter((x) => x.plus).length).toBe(PLUS_CONTENT.item.length);
  });
  it('every Plus place, coat and sound exists', () => {
    for (const id of PLUS_CONTENT.environment) expect(STUDY_PLACES.some((p) => p.id === id), id).toBe(true);
    for (const id of PLUS_CONTENT.coat) expect(COATS.some((c) => c.id === id), id).toBe(true);
    for (const id of PLUS_CONTENT.sound) expect(PLUS_PRESETS.some((p) => p.id === id) || SOUNDS.some((s) => s.id === id), id).toBe(true);
  });
  it('every gated companion, activity and wardrobe piece exists, and Free keeps a real choice', () => {
    const exists: Record<string, readonly string[]> = {
      companion: COMPANIONS.map((c) => c.kind),
      activity: SCENE_ACTIVITIES.map((a) => a.id),
      hair: HAIR_STYLES,
      outfit: OUTFITS,
      hat: HATS,
      glasses: GLASSES,
      bag: BAGS,
      expression: EXPRESSIONS,
    };
    for (const [kind, all] of Object.entries(exists)) {
      const gated = PLUS_CONTENT[kind as keyof typeof PLUS_CONTENT];
      for (const id of gated) expect(all, `${kind}:${id}`).toContain(id);
      // Free always keeps a real choice (activities and starter companions are checked exactly below)
      if (kind !== 'activity') expect(all.filter((x) => !gated.includes(x)).length, kind).toBeGreaterThanOrEqual(2);
    }
    // the specified free set: three focus activities, the free starter companions
    expect(SCENE_ACTIVITIES.filter((a) => !isPlus('activity', a.id)).map((a) => a.id).sort()).toEqual(['baking', 'reading', 'studying']);
    for (const k of ['cat', 'bunny', 'panda']) expect(isPlus('companion', k)).toBe(false);
  });
  it('the 12 free places are still free', () => {
    const free = STUDY_PLACES.filter((p) => !isPlus('environment', p.id)).map((p) => p.id);
    for (const id of ['cafe', 'rainy-cafe', 'library', 'classroom', 'campus', 'rooftop', 'forest', 'train', 'beach', 'park', 'greenhouse', 'space']) expect(free).toContain(id);
  });
  it('the database lists exactly the same Plus content', () => {
    for (const [kind, ids] of Object.entries(PLUS_CONTENT)) for (const id of ids) expect(migration.includes(`('${kind}', '${id}')`), `${kind}:${id}`).toBe(true);
  });
});

describe('the free starter collection is a complete home', () => {
  const freeIds = CATALOG.filter((i) => !i.plus && !i.retired);
  it.each([['floor', 4], ['wall', 4], ['roof', 4], ['opening', 3], ['furniture', 15], ['kitchen', 4], ['lighting', 2], ['rug', 2], ['plant', 4], ['garden', 8], ['paint', 3], ['facade', 3], ['roofcolor', 3]] as const)('%s: at least %i', (cat, n) => {
    expect(freeIds.filter((i) => i.category === cat).length).toBeGreaterThanOrEqual(n);
  });
  it('the guided first room and the free cottage on the pricing page use only free pieces', () => {
    for (const id of [STARTER_ROOM.floor, STARTER_ROOM.wall, STARTER_ROOM.door, STARTER_ROOM.roof]) expect(isPlus('item', id), id).toBe(false);
    for (const id of Object.keys(placedCounts(freeHouse()))) expect(isPlus('item', id), id).toBe(false);
    expect(countRooms(freeHouse())).toBeLessThanOrEqual(freeLimit('house-rooms'));
  });
  it('everything shown in the Plus cottage exists', () => {
    const h = plusHouse();
    for (const id of [...Object.keys(placedCounts(h)), h.paint, h.facade!, ...h.decor!]) expect(getItem(id), id).toBeTruthy();
  });
  it('a new avatar only wears free pieces', () => {
    for (const k of ['hair', 'outfit', 'hat', 'glasses', 'bag', 'expression'] as const) expect(isPlus(k, DEFAULT_AVATAR[k] as string | undefined), k).toBe(false);
  });
  it('three sounds are free and a ready mix uses only those', () => {
    const free = SOUNDS.filter((s) => !isPlus('sound', s.id)).map((s) => s.id);
    expect(free).toHaveLength(freeLimit('ambient-sounds'));
    expect(BUILTIN_PRESETS.some((p) => Object.keys(p.volumes).every((id) => free.includes(id as never)))).toBe(true);
  });
});

describe('the feature registry', () => {
  it('puts every feature in one tier, with limits that match it', () => {
    expect(new Set(ACCESS.map((r) => r.id)).size).toBe(ACCESS.length);
    for (const r of ACCESS) {
      if (r.tier === 'unlimited') expect([r.free, r.plus], r.id).toEqual([null, null]);
      if (r.tier === 'trial-once') expect(r.free, r.id).toBe(1);
      if (r.tier === 'trial-three') expect(r.free, r.id).toBe(3);
      if (r.tier === 'plus') expect(r.free, r.id).toBe(0);
    }
  });
  it('never advertises something that is not built', () => {
    const sold = JSON.stringify([COMPARE, PLUS_HIGHLIGHTS, LIMIT_COPY]).toLowerCase();
    expect(ACCESS.filter((r) => r.planned).map((r) => r.id)).toEqual(['properties', 'vacation-worlds']);
    for (const w of ['vacation', 'propert', 'island', 'clubhouse is', 'worlds']) expect(sold).not.toContain(w);
  });
  it('says what is left in plain words', () => {
    const say = (id: FeatureId, used: number, key?: string) => allowanceLabel(id, allowance(id, { limit: rule(id).free, used, keys: key ? { [key]: used } : undefined }, false, key));
    expect(say('focus-activities', 0)).toBe('3 free sessions available');
    expect(say('focus-activities', 1)).toBe('2 of 3 trials remaining');
    expect(say('focus-activities', 2)).toBe('1 free session remaining');
    expect(say('focus-activities', 3)).toBe('Trial completed');
    expect(say('custom-weather', 0)).toBe('3 free skies available');
    expect(say('seasons', 0, 'winter')).toBe('1 free visit available');
    expect(say('host-sessions', 1)).toBe('2 of 3 left this week');
    expect(say('host-sessions', 3)).toBe('None left this week');
    expect(allowanceLabel('custom-weather', allowance('custom-weather', undefined, true))).toBe('');
  });
});

describe('keepIfOffline', () => {
  const NOW = 1_000_000;
  const member = { ...FREE_ENTITLEMENTS, plus: true, plan: 'plus-monthly', status: 'active', periodEnd: NOW + 1000, source: 'server' } as const;
  const failed = { ...FREE_ENTITLEMENTS, source: 'offline' } as const;
  it('keeps a paying member on Plus when a re-check fails', () => {
    expect(keepIfOffline<Entitlements>(member, failed, NOW).plus).toBe(true);
  });
  it('never past the time that was paid for', () => {
    expect(keepIfOffline<Entitlements>(member, failed, NOW + 1000).plus).toBe(false);
    expect(keepIfOffline<Entitlements>({ ...member, status: 'past_due', graceUntil: NOW + 5000 }, failed, NOW + 2000).plus).toBe(true);
  });
  it('always believes an answer from the server', () => {
    expect(keepIfOffline<Entitlements>(member, { ...FREE_ENTITLEMENTS, source: 'server', status: 'refunded' }, NOW).plus).toBe(false);
  });
});
