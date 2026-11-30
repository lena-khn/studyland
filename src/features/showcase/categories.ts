import type { NavIconName } from '@/components/illustrations';
import type { ShowcaseEntry } from '@/services/social';
import type { HouseLayout } from '@/engine/types';
import { houseStats } from '@/engine/layout';
import { landArea } from '@/engine/land';

/**
 * Town Showcase categories. The server only knows three sorts
 * ('newest' | 'favorites' | 'biggest'); every other category is a friendly
 * client-side sort of the entries the server returns, derived from the
 * shared layout itself (houseStats / landArea). Nothing here measures how
 * long anyone studied.
 */
export type ShowcaseCategory = 'largest' | 'creative' | 'gardens' | 'interiors' | 'favorites' | 'new';
export type ServerSort = 'biggest' | 'favorites' | 'newest';

export interface LayoutFacts {
  area: number;
  indoorTiles: number;
  storeys: number;
  furniture: number;
  plants: number;
  garden: number;
  variety: number;
  score: number;
}

const EMPTY: LayoutFacts = { area: 0, indoorTiles: 0, storeys: 0, furniture: 0, plants: 0, garden: 0, variety: 0, score: 0 };

/** Safe stats for a layout that came from someone else's device (may be an older shape). */
export function layoutFacts(h: HouseLayout | null | undefined): LayoutFacts {
  if (!h) return EMPTY;
  try {
    const st = houseStats(h);
    return {
      area: landArea(h),
      indoorTiles: st.indoorTiles,
      storeys: st.storeys,
      furniture: st.furniture,
      plants: st.plants,
      garden: st.garden,
      variety: new Set((h.objects ?? []).map((o) => o.item)).size,
      score: st.score,
    };
  } catch {
    return EMPTY;
  }
}

export interface CategoryDef {
  id: ShowcaseCategory;
  label: string;
  icon: NavIconName;
  blurb: string;
  server: ServerSort;
  /** Client-side ordering; undefined keeps the server's order. */
  sort?: (a: { e: ShowcaseEntry; f: LayoutFacts }, b: { e: ShowcaseEntry; f: LayoutFacts }) => number;
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'new', label: 'New builders', icon: 'build', server: 'newest', blurb: 'Freshly shared and recently updated homes. Every builder starts somewhere!' },
  { id: 'favorites', label: 'Community favorites', icon: 'friends', server: 'favorites', blurb: 'The homes neighbors sent the most love to.' },
  {
    id: 'largest',
    label: 'Largest properties',
    icon: 'land',
    server: 'biggest',
    blurb: 'Roomy plots and grand villas — a fun building milestone, not a measure of effort.',
    sort: (a, b) => b.f.area - a.f.area || b.f.indoorTiles - a.f.indoorTiles,
  },
  {
    id: 'creative',
    label: 'Most creative',
    icon: 'showcase',
    server: 'newest',
    blurb: 'Homes using the widest variety of pieces. A friendly sort of recent entries.',
    sort: (a, b) => b.f.variety - a.f.variety,
  },
  {
    id: 'gardens',
    label: 'Beautiful gardens',
    icon: 'home',
    server: 'newest',
    blurb: 'Most plants and garden touches. A friendly sort of recent entries.',
    sort: (a, b) => b.f.plants + b.f.garden - (a.f.plants + a.f.garden),
  },
  {
    id: 'interiors',
    label: 'Best interiors',
    icon: 'inventory',
    server: 'newest',
    blurb: 'Cozy, well-furnished rooms. A friendly sort of recent entries.',
    sort: (a, b) => b.f.furniture - a.f.furniture,
  },
];

/** Small friendly highlight chips for a layout — celebrations, never rankings of effort. */
export function factChips(f: LayoutFacts): string[] {
  const out: string[] = [];
  if (f.storeys > 1) out.push(`${f.storeys} storeys`);
  if (f.plants + f.garden > 0) out.push(`${f.plants + f.garden} green touches`);
  if (f.furniture > 0) out.push(`${f.furniture} cozy things`);
  if (out.length < 3 && f.area > 0) out.push(`${f.area} tiles of land`);
  return out.slice(0, 3);
}
