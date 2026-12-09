/**
 * The ground of the StudyLand world: one palette for Town, My Land and Build,
 * so a lot in My Land is the same grass as the lot it occupies in Town.
 *
 * Tuned (Dec 2026) from the earlier pale lime toward the landing page's
 * mid-greens, a little calmer: meadow, not highlighter. Change it here only.
 */
export const GROUND = {
  grass: '#8fc873',
  blade: '#78b25f',
  dot: '#a6d68a',
  lawn: '#a3d784',
  lawnAlt: '#98cf79',
  edge: '#6ea862',
  hedge: '#6ea862',
  hedgeTop: '#7cb86e',
  /** the deeper green of banks, drips and shore grass */
  bank: '#7cba66',
} as const;
