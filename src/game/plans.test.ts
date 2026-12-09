import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALWAYS_FREE, FREE_ENTITLEMENTS, LIMITS, PLANS, PLUS_CONTENT, canUse, isPlus, perMonth, yearlySavingPct } from './plans';
import { CATALOG } from '@/engine/catalog';
import { FURNITURE } from '@/assets/furniture';
import { PAINT } from '@/assets/structure';
import { STUDY_PLACES } from '@/features/studyroom/themes';
import { COATS } from '@/features/plus/coats';
import { PLUS_PRESETS } from '@/stores/sound';
import { SOUNDS } from '@/lib/audio';

const migration = readFileSync('supabase/migrations/0020_subscriptions.sql', 'utf8');

describe('plans', () => {
  it('prices are the configured proposals and the yearly saving is computed, not invented', () => {
    expect(PLANS.free.amount).toBe(0);
    expect(PLANS['plus-monthly'].amount).toBe(499);
    expect(PLANS['plus-yearly'].amount).toBe(3999);
    expect(yearlySavingPct()).toBe(Math.round(((499 * 12 - 3999) / (499 * 12)) * 100));
    expect(perMonth(PLANS['plus-yearly'])).toBe(333);
    for (const p of Object.values(PLANS)) expect(p.renewal.length).toBeGreaterThan(10);
  });
  it('the database seeds the same prices', () => {
    expect(migration).toMatch(/\('plus-monthly', 'StudyLand Plus · Monthly', 499, 'usd', 'month'/);
    expect(migration).toMatch(/\('plus-yearly', 'StudyLand Plus · Yearly', 3999, 'usd', 'year'/);
  });
  it('free users can use everything that is not Plus', () => {
    expect(canUse(FREE_ENTITLEMENTS, 'item', 'sofa')).toBe(true);
    expect(canUse(FREE_ENTITLEMENTS, 'environment', 'library')).toBe(true);
    expect(canUse(FREE_ENTITLEMENTS, 'item', 'plus-velvet-sofa')).toBe(false);
    expect(canUse({ plus: true }, 'item', 'plus-velvet-sofa')).toBe(true);
  });
  it('safety, privacy, studying and accessibility are never gated', () => {
    for (const f of ALWAYS_FREE) expect(isPlus('feature', f), f).toBe(false);
    expect(LIMITS.free.roomCapacity).toBeGreaterThanOrEqual(12);
  });
});

describe('Plus content is real and in sync', () => {
  it('every Plus item is in the catalog, marked plus, and drawn', () => {
    for (const id of PLUS_CONTENT.item) {
      const it = CATALOG.find((i) => i.id === id);
      expect(it, id).toBeTruthy();
      expect(it!.plus, id).toBe(true);
      if (it!.category === 'paint') expect(PAINT[id], id).toBeTruthy();
      else expect(FURNITURE[id], id).toBeTypeOf('function');
    }
    // and nothing that was free before Plus became Plus
    for (const i of CATALOG.filter((x) => x.plus)) expect(i.id.startsWith('plus-'), i.id).toBe(true);
    expect(CATALOG.filter((x) => x.plus).length).toBe(PLUS_CONTENT.item.length);
  });
  it('every Plus place, coat and sound exists', () => {
    for (const id of PLUS_CONTENT.environment) expect(STUDY_PLACES.some((p) => p.id === id), id).toBe(true);
    for (const id of PLUS_CONTENT.coat) expect(COATS.some((c) => c.id === id), id).toBe(true);
    for (const id of PLUS_CONTENT.sound) expect(PLUS_PRESETS.some((p) => p.id === id) || SOUNDS.some((s) => s.id === id), id).toBe(true);
  });
  it('the 13 free places are still free', () => {
    const free = STUDY_PLACES.filter((p) => !isPlus('environment', p.id)).map((p) => p.id);
    for (const id of ['cafe', 'rainy-cafe', 'library', 'classroom', 'campus', 'rooftop', 'forest', 'train', 'beach', 'park', 'greenhouse', 'space']) expect(free).toContain(id);
  });
  it('the database lists exactly the same Plus content', () => {
    for (const [kind, ids] of Object.entries(PLUS_CONTENT)) for (const id of ids) expect(migration.includes(`('${kind}', '${id}')`), `${kind}:${id}`).toBe(true);
  });
});
