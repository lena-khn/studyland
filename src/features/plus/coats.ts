/**
 * Companion coats: StudyLand Plus editions of your companion. A coat is a fur
 * colour drawn by the same companion art (2D and 3D), so every companion can
 * wear any coat and nothing new has to be learnt about them.
 */
export interface Coat {
  id: string;
  name: string;
  color: string;
  blurb: string;
}

export const COATS: Coat[] = [
  { id: 'coat-midnight', name: 'Midnight', color: '#5d6788', blurb: 'For night owls and late chapters.' },
  { id: 'coat-snow', name: 'Snowdrift', color: '#f4f6f8', blurb: 'Soft as the first snow.' },
  { id: 'coat-sakura', name: 'Sakura', color: '#f2c3cf', blurb: 'Blossom pink, all year long.' },
  { id: 'coat-moss', name: 'Moss', color: '#a9bf92', blurb: 'Forest-floor green.' },
  { id: 'coat-honey', name: 'Honey', color: '#e9c27a', blurb: 'Warm as late-afternoon light.' },
  { id: 'coat-dusk', name: 'Dusk', color: '#c7a6c4', blurb: 'The lilac just after sunset.' },
];

const BY_ID = Object.fromEntries(COATS.map((c) => [c.id, c]));
/** Fur colour for a companion's coat, or undefined for its natural colours. */
export const coatColor = (id: string | null | undefined) => (id ? BY_ID[id]?.color : undefined);
export const coatById = (id: string | null | undefined) => (id ? BY_ID[id] : undefined);
