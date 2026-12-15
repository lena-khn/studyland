import { describe, expect, it } from 'vitest';
import { blockPrice, canBuyBlocks, expansionCandidates, landArea, landBounds, ownsTile, quote, squareBlocks, tierBundle, withBlocks } from './land';
import { emptyHouse } from './types';
import { canPlaceFloor, canPlaceObject, canPlaceWall } from './layout';
import { unlockHours } from '@/game/config';

const lvl = (n: number) => unlockHours(n) * 60; // study minutes that reach unlock step n

describe('land blocks', () => {
  it('new players start with an empty 6×6 plot', () => {
    const h = emptyHouse();
    expect(landArea(h)).toBe(36);
    expect(landBounds(h)).toEqual({ x0: 0, y0: 0, x1: 6, y1: 6 });
    expect(Object.keys(h.floors)).toHaveLength(0);
  });

  it('legacy square plots keep all their tiles', () => {
    const legacy = { ...emptyHouse(), land: 10, plots: undefined };
    expect(ownsTile(legacy, 9, 9)).toBe(true);
    expect(ownsTile(legacy, 10, 0)).toBe(false);
    expect(squareBlocks(10)).toHaveLength(25);
  });

  it('only allows adjacent, unowned, de-duplicated blocks', () => {
    const h = emptyHouse();
    expect(canBuyBlocks(h, ['3,0'], lvl(2)).ok).toBe(true); // touches 2,0
    expect(canBuyBlocks(h, ['0,0'], lvl(2)).ok).toBe(false); // already owned
    expect(canBuyBlocks(h, ['5,0'], lvl(20)).ok).toBe(false); // disconnected
    expect(canBuyBlocks(h, ['3,0', '3,0'], lvl(2)).ok).toBe(false); // twice
    expect(canBuyBlocks(h, ['4,0', '3,0'], lvl(20)).ok).toBe(true); // connected via the purchase itself
    expect(canBuyBlocks(h, ['-1,1'], lvl(2)).ok).toBe(true); // can grow in negative directions
    expect(canBuyBlocks(h, ['3,3'], lvl(2)).ok).toBe(false); // diagonal only
  });

  it('caps the plot span by milestone tier', () => {
    const h = emptyHouse();
    // level 1 = Starter Plot (6×6): nothing beyond the starter square
    expect(expansionCandidates(h, 0)).toHaveLength(0);
    // level 2 = Small Property (8×8)
    expect(canBuyBlocks(h, ['3,0'], lvl(2)).ok).toBe(true);
    expect(canBuyBlocks(h, ['3,0', '4,0'], lvl(2)).ok).toBe(false);
    expect(expansionCandidates(h, lvl(2)).length).toBeGreaterThan(0);
  });

  it('prices blocks progressively and discounts bundles', () => {
    expect(blockPrice(0)).toBe(50);
    expect(blockPrice(7)).toBeLessThanOrEqual(100);
    expect(blockPrice(8)).toBe(100);
    expect(blockPrice(39)).toBeLessThanOrEqual(200);
    expect(blockPrice(1000)).toBe(300);
    const h = emptyHouse();
    expect(quote(h, 1).total).toBe(50);
    const q = quote(h, 4);
    expect(q.discount).toBeGreaterThan(0);
    expect(q.total).toBe(q.before - q.discount);
  });

  it('milestone bundle fills the tier square around the plot', () => {
    const h = emptyHouse();
    const b = tierBundle(h, 8)!;
    expect(b).toHaveLength(7); // 16 − 9
    const grown = withBlocks(h, b);
    expect(landArea(grown)).toBe(64);
    expect(canBuyBlocks(h, b, lvl(2)).ok).toBe(true);
  });

  it('construction respects irregular owned land', () => {
    const h = withBlocks(emptyHouse(), ['-1,0']);
    expect(canPlaceFloor(h, 0, -2, 0, 'floor-oak', 1).ok).toBe(true);
    expect(canPlaceFloor(h, 0, -2, 2, 'floor-oak', 1).ok).toBe(false); // block -1,1 not owned
    expect(canPlaceFloor(h, 0, 6, 0, 'floor-oak', 1).ok).toBe(false);
    expect(canPlaceObject(h, 'desk', 0, -2, 0, 0, 1).ok).toBe(false); // indoor furniture needs a floor
    expect(canPlaceObject(h, 'tree', 0, -2, 1, 0, 1).ok).toBe(true); // garden on new grass
    expect(canPlaceObject(h, 'tree', 0, -2, 2, 0, 1).ok).toBe(false); // unowned
    expect(canPlaceWall(h, 0, 'v', -2, 0, 'wall-fence', 1).ok).toBe(true); // fence on the new edge
  });
});
