/**
 * Walking maths for the study room. A walk is a polyline in tile space plus the
 * time it started; every client animates the same walk locally, so nothing is
 * streamed while people move.
 */
import type { Pt } from '@/features/town/pathing';
import type { Facing } from './cafe/layout';

export const WALK_SPEED = 1.7; // tiles per second

export interface Walk {
  path: Pt[];
  /** performance.now() when the walk began */
  t0: number;
}

export function walkLength(path: Pt[]) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

export const walkDuration = (path: Pt[]) => (walkLength(path) / WALK_SPEED) * 1000;

/** Where a walker is `ms` after starting, which way they're heading, and whether they've arrived. */
export function walkAt(path: Pt[], ms: number): { pos: Pt; dir: Pt; done: boolean } {
  if (path.length < 2) return { pos: path[0] ?? [0, 0], dir: [0, 1], done: true };
  let d = Math.max(0, (ms / 1000) * WALK_SPEED);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = seg > 0 ? [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg] : [0, 1];
    if (d <= seg) return { pos: [a[0] + dir[0] * d, a[1] + dir[1] * d], dir, done: false };
    d -= seg;
  }
  const a = path[path.length - 2];
  const b = path[path.length - 1];
  const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { pos: b, dir: [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg], done: true };
}

/**
 * How to draw someone heading in tile direction `dir`: moving towards the camera
 * shows their front, moving away shows their back; left/right follows the screen.
 */
export function viewFor(dir: Pt): { view: 'front' | 'back'; facing: 'left' | 'right' } {
  const screenX = dir[0] - dir[1];
  const towardCamera = dir[0] + dir[1] > -0.05;
  return { view: towardCamera ? 'front' : 'back', facing: screenX < 0 ? 'left' : 'right' };
}

/** How a seated person is drawn for each chair direction. */
export function viewForSeat(f: Facing): { view: 'front' | 'back'; facing: 'left' | 'right' } {
  switch (f) {
    case '+x':
      return { view: 'front', facing: 'right' };
    case '+y':
      return { view: 'front', facing: 'left' };
    case '-x':
      return { view: 'back', facing: 'left' };
    default:
      return { view: 'back', facing: 'right' };
  }
}

/** Stable small hash of a string (to vary idle timing per person, the same on every client). */
export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
