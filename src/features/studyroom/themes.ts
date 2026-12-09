/**
 * Study places. Every place, free or Plus, is the same full-screen room engine
 * (StudyScene + cafe/CafeArt + cafe/layout), so seating, walking, timers and
 * avatars work identically everywhere. A place changes what the room is made
 * of and what is outside: palette, window scenery, weather and default light.
 *
 * One shared asset system: the furniture, characters and companions are the
 * same pieces in every place, only lit and coloured for it.
 *
 * Ids are saved in study_rooms.environment and never renamed. Plus places are
 * listed in src/game/plans.ts (PLUS_CONTENT.environment) and plus_content.
 */
import type { CafeMood, CafePalette } from './cafe/CafeArt';
import { isPlus } from '@/game/plans';

export type SceneryKind = 'town' | 'city' | 'garden' | 'sea' | 'mountains' | 'sakura' | 'countryside' | 'stars' | 'forest' | 'campus';
export type Weather = 'rain' | 'snow' | 'petals' | null;

export interface StudyPlace {
  id: string;
  name: string;
  blurb: string;
  view: SceneryKind;
  /** falling outside the windows regardless of the light */
  weather: Weather;
  /** how 'auto' lighting behaves here */
  light: 'clock' | 'night' | 'rain' | 'golden';
  /** suggested ambience mix id (RoomForm AMBIENCES) */
  ambience: string;
  pal: Partial<CafePalette>;
  /** moving scenery (the train) */
  moving?: boolean;
  /** the one thing that says "this place" in previews */
  motif: 'plant' | 'books' | 'fire' | 'lantern' | 'board' | 'telescope' | 'fern' | 'shell' | 'luggage';
}

/* palettes: each a small, muted shift of the café's own colours */
const WALNUT_ROOM = { oak: '#b88a62', oakL: '#c99d74', oakD: '#9c7049', wall: '#eadcc6', wallShade: '#dccab0' };

export const STUDY_PLACES: StudyPlace[] = [
  // ── free ──
  { id: 'cafe', name: 'Garden café', blurb: 'Warm drinks and soft chatter', view: 'town', weather: null, light: 'clock', ambience: 'cafe', motif: 'plant', pal: {} },
  { id: 'rainy-cafe', name: 'Rainy window café', blurb: 'Rain on the glass, warm lamps inside', view: 'town', weather: 'rain', light: 'rain', ambience: 'rain', motif: 'plant', pal: {} },
  { id: 'library', name: 'Cozy library', blurb: 'Quiet shelves, golden lamps', view: 'town', weather: null, light: 'clock', ambience: 'quiet', motif: 'books', pal: { ...WALNUT_ROOM, wainscot: '#6f8a7c', wainscotD: '#5c7768', wainscotL: '#84a090', frame: '#4b5f56', rug: '#9a6b5a', rugD: '#7d5444' } },
  { id: 'classroom', name: 'Classroom', blurb: 'Neat desks and a ticking clock', view: 'campus', weather: null, light: 'clock', ambience: 'quiet', motif: 'board', pal: { wall: '#f1ead9', wallShade: '#e4dac4', wainscot: '#8aa3b3', wainscotD: '#768f9f', wainscotL: '#9fb6c4', frame: '#56707f', rug: '#8aa3b3', rugD: '#6f8898' } },
  { id: 'campus', name: 'University campus', blurb: 'Old bricks and a sunny lawn', view: 'campus', weather: null, light: 'clock', ambience: 'nature', motif: 'books', pal: { wall: '#efe0cc', wallShade: '#e1ceb4', wainscot: '#9a5d4a', wainscotD: '#834c3b', wainscotL: '#ad7260', frame: '#6a4034', rug: '#7f8f6a', rugD: '#677556' } },
  { id: 'rooftop', name: 'Rooftop garden', blurb: 'Fairy lights above the town', view: 'town', weather: null, light: 'golden', ambience: 'nature', motif: 'lantern', pal: { wall: '#f2e8d8', wainscot: '#8aae8a', wainscotD: '#749975', wainscotL: '#a0c09f' } },
  { id: 'forest', name: 'Forest cabin', blurb: 'A crackling fire among the pines', view: 'forest', weather: null, light: 'clock', ambience: 'fireplace', motif: 'fire', pal: { ...WALNUT_ROOM, wainscot: '#7a5a42', wainscotD: '#664934', wainscotL: '#8e6c52', frame: '#4d3a2c', rug: '#a35f4c', rugD: '#874c3c' } },
  { id: 'train', name: 'Train carriage', blurb: 'Rolling past the countryside', view: 'countryside', weather: null, light: 'clock', ambience: 'quiet', moving: true, motif: 'luggage', pal: { wall: '#ece2cf', wainscot: '#6c7f6a', wainscotD: '#5a6d58', wainscotL: '#80937d', frame: '#3f4d3f', rug: '#8c5a5a', rugD: '#734848' } },
  { id: 'beach', name: 'Beach café', blurb: 'Waves and sea breeze', view: 'sea', weather: null, light: 'clock', ambience: 'nature', motif: 'shell', pal: { wall: '#f5ede0', wallShade: '#e9dcc8', wainscot: '#7fa6b5', wainscotD: '#6a90a0', wainscotL: '#95b9c7', frame: '#4f7180', rug: '#d0a17a', rugD: '#b6865f' } },
  { id: 'park', name: 'Park pavilion', blurb: 'Benches, ducklings and dappled shade', view: 'garden', weather: null, light: 'clock', ambience: 'nature', motif: 'fern', pal: {} },
  { id: 'greenhouse', name: 'Greenhouse', blurb: 'Leafy, warm and quietly green', view: 'garden', weather: null, light: 'clock', ambience: 'nature', motif: 'fern', pal: { wall: '#eef0e2', wallShade: '#dfe3cf', wainscot: '#6f9a7a', wainscotD: '#5c8667', wainscotL: '#85ae8f' } },
  { id: 'space', name: 'Starlight observatory', blurb: 'Telescopes and twinkling stars', view: 'stars', weather: null, light: 'night', ambience: 'quiet', motif: 'telescope', pal: { wall: '#e9e4f2', wallShade: '#d9d2e8', wainscot: '#6f6a96', wainscotD: '#5d5884', wainscotL: '#847fa9', frame: '#3f3b63', rug: '#7d6fa8', rugD: '#665a8e' } },

  // ── StudyLand Plus ──
  { id: 'tokyo-rain', name: 'Rainy Tokyo café', blurb: 'Neon on wet streets, a warm counter inside', view: 'city', weather: 'rain', light: 'night', ambience: 'rain', motif: 'lantern', pal: { ...WALNUT_ROOM, wainscot: '#4f5f63', wainscotD: '#414f53', wainscotL: '#627378', frame: '#2f3a3d', rug: '#8c4f4f', rugD: '#733f3f', cushion: '#c9775f' } },
  { id: 'botanical', name: 'Botanical greenhouse', blurb: 'Glass, ferns and slow drips of mist', view: 'garden', weather: null, light: 'clock', ambience: 'nature', motif: 'fern', pal: { wall: '#e8efe3', wallShade: '#d6e1cf', wainscot: '#5f8a6a', wainscotD: '#4e7758', wainscotL: '#76a080', frame: '#3d5c46', rug: '#b38f63', rugD: '#97764e', tile: '#eef3ea' } },
  { id: 'midnight-library', name: 'Midnight library', blurb: 'Green lamps, deep shelves, a sleeping town', view: 'town', weather: null, light: 'night', ambience: 'quiet', motif: 'books', pal: { oak: '#8f6a4c', oakL: '#a07a5a', oakD: '#76563c', wall: '#d9cdb8', wallShade: '#c8baa2', wainscot: '#3f5a4e', wainscotD: '#334a40', wainscotL: '#506c5f', frame: '#2b3d35', rug: '#7d3f3f', rugD: '#653131', lampGlow: '#ffe3a0' } },
  { id: 'mountain-cabin', name: 'Mountain cabin', blurb: 'Peaks at the window, wool on the chairs', view: 'mountains', weather: null, light: 'clock', ambience: 'fireplace', motif: 'fire', pal: { ...WALNUT_ROOM, wainscot: '#8a6a4f', wainscotD: '#74573f', wainscotL: '#9e7e62', frame: '#4d3a2c', rug: '#9b4f45', rugD: '#7f3f37' } },
  { id: 'sakura-garden', name: 'Cherry blossom garden', blurb: 'Petals drifting past paper lanterns', view: 'sakura', weather: 'petals', light: 'clock', ambience: 'nature', motif: 'lantern', pal: { wall: '#f6ece6', wallShade: '#ecdcd3', wainscot: '#b98a8a', wainscotD: '#a07474', wainscotL: '#cc9f9f', frame: '#6f4c4c', rug: '#c4a07a', rugD: '#a8855f' } },
  { id: 'bookstore', name: 'Vintage bookstore', blurb: 'Creaky floors and a bell over the door', view: 'town', weather: null, light: 'golden', ambience: 'cafe', motif: 'books', pal: { ...WALNUT_ROOM, wainscot: '#7a4f3f', wainscotD: '#664032', wainscotL: '#8d6252', frame: '#4a2f26', rug: '#5f7a6a', rugD: '#4d6656' } },
  { id: 'seaside-cafe', name: 'Seaside café', blurb: 'Sails on the horizon, salt on the glass', view: 'sea', weather: null, light: 'clock', ambience: 'nature', motif: 'shell', pal: { wall: '#f4efe6', wallShade: '#e6ddd0', wainscot: '#5f8aa0', wainscotD: '#4f778c', wainscotL: '#7aa2b6', frame: '#3b5a6b', rug: '#c99a6a', rugD: '#ad7f52', cushion: '#d9a46a' } },
  { id: 'winter-lodge', name: 'Cozy winter lodge', blurb: 'Snow outside, cocoa and a crackling fire', view: 'mountains', weather: 'snow', light: 'golden', ambience: 'fireplace', motif: 'fire', pal: { ...WALNUT_ROOM, wall: '#efe6d8', wainscot: '#7d4f45', wainscotD: '#683f37', wainscotL: '#92635a', frame: '#4a2f28', rug: '#3f5f56', rugD: '#334e47', cushion: '#b5524a' } },
  { id: 'night-train', name: 'Study train carriage', blurb: 'Lamplit tables rolling through the night', view: 'countryside', weather: null, light: 'night', ambience: 'rain', moving: true, motif: 'luggage', pal: { oak: '#a3785a', oakL: '#b48a6a', oakD: '#8a6246', wall: '#e3d6c0', wainscot: '#5b3f3f', wainscotD: '#4b3333', wainscotL: '#6e4f4f', frame: '#2f2222', rug: '#3f4f6a', rugD: '#334056' } },
];

const BY_ID: Record<string, StudyPlace> = Object.fromEntries(STUDY_PLACES.map((p) => [p.id, p]));
/** 'home' and unknown ids are the café. */
export const studyPlace = (id: string | null | undefined): StudyPlace => BY_ID[id ?? ''] ?? BY_ID.cafe;
export const isPlusPlace = (id: string) => isPlus('environment', id);
export const FREE_PLACES = STUDY_PLACES.filter((p) => !isPlusPlace(p.id));
export const PLUS_PLACES = STUDY_PLACES.filter((p) => isPlusPlace(p.id));

/** The light a place is shown in on previews (its best side, not the viewer's clock). */
export function signatureMood(id: string): CafeMood {
  const p = studyPlace(id);
  return p.light === 'night' ? 'night' : p.light === 'rain' ? 'rain' : p.light === 'golden' ? 'golden' : 'day';
}

/** The room light for a place at a time, unless the host pinned one. */
export function placeMood(id: string, d = new Date(), pinned: 'auto' | CafeMood = 'auto'): CafeMood {
  if (pinned !== 'auto') return pinned;
  const p = studyPlace(id);
  const h = d.getHours();
  const night = h < 6 || h >= 20;
  if (p.light === 'night') return 'night';
  if (night) return 'night';
  if (p.light === 'rain') return 'rain';
  if (p.light === 'golden') return h >= 14 ? 'golden' : 'day';
  return h >= 17 ? 'golden' : 'day';
}
