/**
 * Fictional town data. Plots are virtual and never relate to real-world locations.
 *
 * The town is a 40 × 34 tile isometric map (x → lower-right, y → lower-left on
 * screen). Two avenues and two streets split it into a 3 × 3 grid of blocks;
 * a creek runs down the east side into the sea at the southern beach.
 */
export const NEIGHBORHOODS = [
  { id: 'maple', name: 'Maple Lane', vibe: 'Leafy and calm, near the library', color: '#f2a07b' },
  { id: 'peony', name: 'Peony Path', vibe: 'Flower gardens and a little café', color: '#f5b9cc' },
  { id: 'clover', name: 'Clover Hill', vibe: 'Sunny slopes beside the park', color: '#9fcf97' },
  { id: 'harbor', name: 'Seashell Harbor', vibe: 'Sea breeze and the beach café', color: '#9fc6e0' },
];

/** Size of the town map in tiles. */
export const TOWN_W = 40;
export const TOWN_D = 34;
/** Each residential plot is a 3 × 3 tile garden; (x, y) is its back corner. */
export const PLOT_SIZE = 3;

/** 12 residential plots (ids 1–12, three per neighborhood, in NEIGHBORHOODS order). */
export const PLOTS = Array.from({ length: 12 }).map((_, i) => ({
  id: i + 1,
  neighborhood: NEIGHBORHOODS[Math.floor(i / 3)].id,
  x: [0.5, 4, 7.5, 0.5, 4, 7.5, 12.5, 16, 19.5, 27.5, 31, 34.5][i],
  y: [15, 15, 15, 21, 21, 21, 21, 21, 21, 21, 21, 21][i],
}));

/** Horizontal avenues (constant y) and vertical streets (constant x), 1 tile wide. */
export const AVENUES = [9, 19];
export const STREETS = [11, 23];
/** Creek tiles: x ∈ [CREEK_X, CREEK_X + 2), from the north edge down to the sea. */
export const CREEK_X = 25;
/** First beach row and first sea row. */
export const BEACH_Y = 28;
export const SEA_Y = 31;
/** Railway runs along x = RAIL_X. */
export const RAIL_X = 38;

export type TileKind = 'grass' | 'road' | 'water' | 'sand' | 'sea' | 'bridge' | 'rail';

export function tileKind(x: number, y: number): TileKind {
  if (y >= SEA_Y) return 'sea';
  const creek = x >= CREEK_X && x < CREEK_X + 2;
  if (creek) return AVENUES.includes(y) ? 'bridge' : 'water';
  if (y >= BEACH_Y) return 'sand';
  if (x === RAIL_X) return 'rail';
  if (AVENUES.includes(y) || STREETS.includes(x)) return 'road';
  return 'grass';
}
