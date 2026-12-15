/**
 * Launch scope (Phase 1 of the Dec 2026 product audit, docs/audit/STUDYLAND_AUDIT.md).
 *
 * Features switched off here are hidden, not deleted: their routes redirect, their
 * links disappear, and their code and database stay intact. Turn one back on by
 * flipping it to `true`, or turn all of them on for a build with
 * `VITE_ALL_FEATURES=1` (useful for reviewing post-launch work).
 */
const ALL = import.meta.env.VITE_ALL_FEATURES === '1';

export const FEATURES = {
  /** the shared Town map and live multiplayer town */
  town: ALL || false,
  /** community discussion corners (posts, polls, prompts) */
  discussions: ALL || false,
  /** study clubs, club events and club building projects */
  clubs: ALL || false,
  /** direct messages between friends */
  messages: ALL || false,
  /** gifting Study Points and items */
  gifting: ALL || false,
  /** shared homes: one house for up to four friends. Needs migration 0029 and a live two-account test first. `VITE_SHARED_HOMES=1` turns on just this. */
  sharedHomes: ALL || import.meta.env.VITE_SHARED_HOMES === '1',
  /** the public houses & gardens gallery */
  showcases: ALL || false,
} as const;

export type FeatureId = keyof typeof FEATURES;
export const featureOn = (id: FeatureId) => FEATURES[id];
