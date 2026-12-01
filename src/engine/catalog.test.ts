import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { CATALOG } from './catalog';
import { FURNITURE, WALL_DECOR } from '@/assets/furniture';

describe('catalog', () => {
  it('has unique ids', () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
  });
  it('has at least 30 furniture/decor items and 10 plants', () => {
    expect(CATALOG.filter((i) => ['furniture', 'kitchen', 'lighting', 'rug', 'decor', 'garden'].includes(i.category)).length).toBeGreaterThanOrEqual(30);
    expect(CATALOG.filter((i) => i.category === 'plant').length).toBeGreaterThanOrEqual(10);
  });
  it('every placeable object has an illustration', () => {
    for (const i of CATALOG) {
      if (['floor', 'outdoor', 'any', 'rug'].includes(i.placement) && i.category !== 'stairs') expect(FURNITURE[i.id], i.id).toBeTypeOf('function');
      if (i.placement === 'wall-decor') expect(WALL_DECOR[i.id], i.id).toBeTypeOf('function');
    }
  });
  it('is mirrored in the database seed (0004 plus later catch-up migrations)', () => {
    const dir = 'supabase/migrations';
    const seed = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => readFileSync(`${dir}/${f}`, 'utf8'))
      .join('\n');
    for (const i of CATALOG) expect(seed.includes(`('${i.id}'`), i.id).toBe(true);
  });
});
