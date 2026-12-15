/**
 * Skies & seasons over My Land: a change of weather or season you pick, on top of the real time of day.
 * Seasons are a light grade plus something in the air; nothing on your lot is moved or replaced.
 *
 * A choice lasts until you go back to today's sky or close StudyLand (it isn't saved), and swapping
 * back to one you already opened this visit doesn't use another free try.
 */
import { create } from 'zustand';

export type WeatherId = 'rain' | 'snow' | 'mist' | 'stars';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type SkyId = WeatherId | SeasonId;
export type Particle = 'rain' | 'snow' | 'mist' | 'stars' | 'petals' | 'leaves' | 'pollen';

export interface Sky {
  id: SkyId;
  kind: 'weather' | 'season';
  name: string;
  blurb: string;
  air: Particle;
  /** CSS filter over the whole lot */
  grade: string;
  /** a wash of colour over the lot (soft light) */
  wash?: string;
  /** swatch: sky, hill */
  swatch: [string, string];
}

export const SKIES: Sky[] = [
  { id: 'rain', kind: 'weather', name: 'Soft rain', blurb: 'Good weather for staying in.', air: 'rain', grade: 'saturate(.78) brightness(.92) contrast(.98)', swatch: ['#b7c6cf', '#8fa893'] },
  { id: 'snow', kind: 'weather', name: 'Snowfall', blurb: 'Quiet, all the way down.', air: 'snow', grade: 'saturate(.7) brightness(1.04)', wash: '#dbe8f2', swatch: ['#cfdde8', '#e8eff2'] },
  { id: 'mist', kind: 'weather', name: 'Morning mist', blurb: 'The garden wakes up slowly.', air: 'mist', grade: 'saturate(.72) brightness(1.05) contrast(.92)', swatch: ['#dfe6df', '#b4c8b2'] },
  { id: 'stars', kind: 'weather', name: 'Shooting stars', blurb: 'Make a wish between chapters.', air: 'stars', grade: 'saturate(.85) brightness(.58) hue-rotate(12deg)', wash: '#5a68a0', swatch: ['#3d4a78', '#4e6a66'] },
  { id: 'spring', kind: 'season', name: 'Spring', blurb: 'Blossom on the breeze.', air: 'petals', grade: 'saturate(1.04) brightness(1.04) hue-rotate(6deg)', wash: '#f8dbe3', swatch: ['#f6dfe4', '#a9cf8f'] },
  { id: 'summer', kind: 'season', name: 'Summer', blurb: 'Long light and warm grass.', air: 'pollen', grade: 'saturate(1.12) brightness(1.05) sepia(.14)', wash: '#ffe2a0', swatch: ['#ffe7b0', '#9cc46d'] },
  { id: 'autumn', kind: 'season', name: 'Autumn', blurb: 'Leaves, and an excuse for tea.', air: 'leaves', grade: 'sepia(.5) saturate(1.3) hue-rotate(-16deg)', wash: '#f0b478', swatch: ['#f1d9b8', '#cf9350'] },
  { id: 'winter', kind: 'season', name: 'Winter', blurb: 'Frost on the lawn, lamps lit early.', air: 'snow', grade: 'saturate(.28) brightness(1.2) contrast(.94)', wash: '#cfe0ee', swatch: ['#d6e2ec', '#f2f6f8'] },
];
export const skyById = (id: SkyId | null) => SKIES.find((s) => s.id === id) ?? null;

interface SkyState {
  current: SkyId | null;
  /** opened this visit: free to switch back to */
  opened: SkyId[];
  show: (id: SkyId) => void;
  clear: () => void;
}
export const useSky = create<SkyState>()((set, get) => ({
  current: null,
  opened: [],
  show: (id) => set({ current: id, opened: [...new Set([...get().opened, id])] }),
  clear: () => set({ current: null }),
}));
