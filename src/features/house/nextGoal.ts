import { CATALOG, getItem } from '@/engine/catalog';
import { blockPrice, expansionCandidates, purchasedCount } from '@/engine/land';
import { placedCounts } from '@/engine/layout';
import type { HouseLayout } from '@/engine/types';
import { meetsRequirement } from '@/stores/game';

export interface NextGoal {
  label: string;
  cost: number;
  progress: number; // 0..1 of points toward it
  to: string;
  kind: 'land' | 'item' | 'build';
}

/**
 * A gentle "what your points are growing toward" suggestion, used on the
 * dashboard and the reward dialog. Prefers the next land block when one is
 * available, otherwise something new for the house.
 */
export function nextGoal(house: HouseLayout, owned: Record<string, number>, points: number, studyMin: number): NextGoal {
  const floors = Object.keys(house.floors).length;
  if (floors === 0) {
    const c = (getItem('floor-oak')?.price ?? 2) * 9;
    return { label: 'The floor of your first room', cost: c, progress: Math.min(1, points / c), to: '/app/build', kind: 'build' };
  }
  if (expansionCandidates(house, studyMin).length > 0) {
    const c = blockPrice(purchasedCount(house));
    if (points < c * 3) return { label: 'Your next patch of land', cost: c, progress: Math.min(1, points / c), to: '/app/build?tool=land', kind: 'land' };
  }
  const placed = placedCounts(house);
  const wish = CATALOG.filter(
    (i) => ['furniture', 'plant', 'lighting', 'decor', 'garden', 'kitchen'].includes(i.category) && !i.retired && !(owned[i.id] ?? 0) && !placed[i.id] && meetsRequirement(i.id, owned, studyMin).ok && i.price > points,
  ).sort((a, b) => a.price - b.price)[0];
  if (wish) return { label: wish.name, cost: wish.price, progress: Math.min(1, points / wish.price), to: '/app/build', kind: 'item' };
  return { label: 'Something lovely for your home', cost: points, progress: 1, to: '/app/build', kind: 'item' };
}
