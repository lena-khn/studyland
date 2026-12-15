/**
 * The café study room as data: a whole café rather than a diorama. The room is
 * larger than any screen; the camera (camera.ts) frames part of it and never
 * shows past its walls or floor.
 *
 * Zones (tile coords; x runs along the window wall y = 0, y along the door wall x = 0):
 *   back-left   barista counter                     (x 0.4–4.9)
 *   back        window bar with three stools        (x 5.4–10.6)
 *   back-right  bookcases, then the reading lounge  (x 11.2–19)
 *   centre      the long communal table, 6 chairs
 *   left        two café tables by the side window
 *   front-left  a reading nook with two armchairs, then the entrance: door, coat rack, bench
 *
 * The 18 chairs' order matches the server's seat numbers 0–17 (room_seat_count,
 * migration 0019). The first ones are the friendliest: the communal table.
 *
 * Facing uses the four floor directions; +x / +y face the camera (front view),
 * −x / −y face away (seen from behind).
 */
import { findPath, makeGrid, smooth, type Grid, type Pt } from '@/features/town/pathing';

export type Facing = '+x' | '+y' | '-x' | '-y';
export type SeatKind = 'chair' | 'stool' | 'armchair' | 'sofa';

export interface CafeSeat {
  /** where the person sits (tile coords) */
  x: number;
  y: number;
  /** height of the seat's top surface in px */
  z: number;
  facing: Facing;
  kind: SeatKind;
  /** where the person steps in from (an aisle point next to the chair) */
  approach: Pt;
  /** where a laptop / mug rests in front of them, or null */
  table: { x: number; y: number; z: number } | null;
  /** where their companion settles */
  pet: Pt;
  label: string;
  /** which table group the seat belongs to (props are drawn with that table) */
  group: 'long' | 'bar' | 'lounge' | 'roundA' | 'roundB' | 'nook';
}

/** furnished room size */
export const CAFE_W = 21;
export const CAFE_D = 17;
/** wall height (px). Walls are tall so the top of the screen is always wall, never void. */
export const WALL_H = 300;
/** people come in through the door in the left wall, near the front */
export const DOOR: Pt = [0.6, 12.6];
export const OUTSIDE: Pt = [-0.8, 12.6];

const LONG = { x0: 5.2, x1: 10.2, y0: 4.4, y1: 5.75, h: 34 };
const BAR = { x0: 5.4, x1: 10.6, y0: 0.12, y1: 0.78, h: 46 };
const ROUND_A = { cx: 2.4, cy: 4.9, r: 0.55, h: 30 };
const ROUND_B = { cx: 2.4, cy: 8.4, r: 0.55, h: 30 };
/** upholstered footprints (origin = back corner): the sofa faces +y and the armchair +x, both toward the coffee table */
const SOFA = { x: 15.1, y: 1.2, w: 2.17, d: 0.91 };
const ARMCHAIR = { x: 13.75, y: 2.7, w: 0.91, d: 1.08 };
const COFFEE = { x: 15.25, y: 2.75, w: 1.72, d: 1.04, h: 18 };
const BARISTA = { x: 0.4, y: 0, w: 4.47, d: 1.17, h: 46 };
/** the reading nook by the door: an armchair facing +y, one facing +x, and a little marble table */
const NOOK = { ay: { x: 4.3, y: 9.9, w: 1.08, d: 0.91 }, ax: { x: 3.2, y: 11.0, w: 0.91, d: 1.08 }, table: { cx: 4.9, cy: 11.5, r: 0.36, h: 24 } };

export const FURNITURE = { LONG, BAR, ROUND_A, ROUND_B, SOFA, ARMCHAIR, COFFEE, BARISTA, NOOK };

const longSeat = (x: number, far: boolean, i: number): CafeSeat => ({
  x,
  y: far ? 3.95 : 6.2,
  z: 21,
  facing: far ? '+y' : '-y',
  kind: 'chair',
  approach: [x, far ? 3.1 : 7.05],
  table: { x, y: far ? 4.75 : 5.4, z: LONG.h },
  pet: [x + 0.5, far ? 3.7 : 6.5],
  label: `Communal table, ${far ? 'window side' : 'room side'} ${i}`,
  group: 'long',
});
const stool = (x: number, i: number): CafeSeat => ({
  x,
  y: 1.25,
  z: 27,
  facing: '-y',
  kind: 'stool',
  approach: [x, 2.05],
  table: { x, y: 0.5, z: BAR.h },
  pet: [x + 0.55, 1.55],
  label: `Window bar ${i}`,
  group: 'bar',
});
const roundSeats = (t: typeof ROUND_A, name: string, group: 'roundA' | 'roundB'): CafeSeat[] => [
  {
    x: t.cx,
    y: t.cy - 0.8,
    z: 21,
    facing: '+y',
    kind: 'chair',
    approach: [t.cx + 0.85, t.cy - 0.8],
    table: { x: t.cx, y: t.cy - 0.2, z: t.h },
    pet: [t.cx + 0.6, t.cy - 1.1],
    label: `${name}, window side`,
    group,
  },
  {
    x: t.cx - 0.8,
    y: t.cy,
    z: 21,
    facing: '+x',
    kind: 'chair',
    approach: [t.cx - 0.8, t.cy + 0.85],
    table: { x: t.cx - 0.2, y: t.cy, z: t.h },
    pet: [t.cx - 1.05, t.cy + 0.55],
    label: `${name}, wall side`,
    group,
  },
];

/** Chair order = server seat numbers. */
export const CAFE_SEATS: CafeSeat[] = [
  longSeat(5.95, true, 1),
  longSeat(7.7, true, 2),
  longSeat(9.45, true, 3),
  longSeat(5.95, false, 4),
  longSeat(7.7, false, 5),
  longSeat(9.45, false, 6),
  stool(6.35, 1),
  stool(8.0, 2),
  stool(9.65, 3),
  {
    x: SOFA.x + 0.62,
    y: SOFA.y + 0.5,
    z: 17,
    facing: '+y',
    kind: 'sofa',
    approach: [SOFA.x + 0.62, 2.45],
    table: { x: COFFEE.x + 0.45, y: COFFEE.y + 0.4, z: COFFEE.h },
    pet: [SOFA.x - 0.25, 2.2],
    label: 'Reading lounge, sofa left',
    group: 'lounge',
  },
  {
    x: SOFA.x + 1.55,
    y: SOFA.y + 0.5,
    z: 17,
    facing: '+y',
    kind: 'sofa',
    approach: [SOFA.x + 1.55, 2.45],
    table: { x: COFFEE.x + 1.3, y: COFFEE.y + 0.4, z: COFFEE.h },
    pet: [SOFA.x + 2.45, 2.25],
    label: 'Reading lounge, sofa right',
    group: 'lounge',
  },
  {
    x: ARMCHAIR.x + 0.5,
    y: ARMCHAIR.y + 0.55,
    z: 17,
    facing: '+x',
    kind: 'armchair',
    approach: [ARMCHAIR.x + 0.5, ARMCHAIR.y + 1.5],
    table: { x: COFFEE.x + 0.25, y: COFFEE.y + 0.55, z: COFFEE.h },
    pet: [ARMCHAIR.x + 0.4, ARMCHAIR.y + 1.45],
    label: 'Reading lounge, armchair',
    group: 'lounge',
  },
  ...roundSeats(ROUND_A, 'Café table by the window', 'roundA'),
  ...roundSeats(ROUND_B, 'Café table by the shelves', 'roundB'),
  {
    x: NOOK.ay.x + 0.54,
    y: NOOK.ay.y + 0.5,
    z: 17,
    facing: '+y',
    kind: 'armchair',
    approach: [NOOK.ay.x + 1.65, NOOK.ay.y + 0.55],
    table: { x: NOOK.table.cx - 0.05, y: NOOK.table.cy - 0.15, z: NOOK.table.h },
    pet: [NOOK.ay.x + 1.35, NOOK.ay.y + 0.15],
    label: 'Reading nook by the door, armchair',
    group: 'nook',
  },
  {
    x: NOOK.ax.x + 0.5,
    y: NOOK.ax.y + 0.55,
    z: 17,
    facing: '+x',
    kind: 'armchair',
    approach: [NOOK.ax.x + 0.5, NOOK.ax.y + 1.6],
    table: { x: NOOK.table.cx - 0.15, y: NOOK.table.cy + 0.05, z: NOOK.table.h },
    pet: [NOOK.ax.x + 0.2, NOOK.ax.y + 1.4],
    label: 'Reading nook by the door, wing chair',
    group: 'nook',
  },
];

/* ───────── walking ───────── */
// Pathing runs on a half-tile grid: furniture footprints (plus a little clearance) are blocked.
const RES = 2;
type Rect = [number, number, number, number];
export const BLOCKED: Rect[] = [
  [BARISTA.x, BARISTA.x + BARISTA.w, 0, BARISTA.d + 0.05],
  [BAR.x0, BAR.x1, 0, BAR.y1 + 0.05],
  [LONG.x0 - 0.05, LONG.x1 + 0.05, LONG.y0 - 0.05, LONG.y1 + 0.05],
  [ROUND_A.cx - ROUND_A.r, ROUND_A.cx + ROUND_A.r, ROUND_A.cy - ROUND_A.r, ROUND_A.cy + ROUND_A.r],
  [ROUND_B.cx - ROUND_B.r, ROUND_B.cx + ROUND_B.r, ROUND_B.cy - ROUND_B.r, ROUND_B.cy + ROUND_B.r],
  [11.1, 14.0, 0, 0.72], // bookcases
  [SOFA.x, SOFA.x + SOFA.w, SOFA.y - 0.1, SOFA.y + SOFA.d - 0.1],
  [ARMCHAIR.x, ARMCHAIR.x + ARMCHAIR.w - 0.2, ARMCHAIR.y, ARMCHAIR.y + ARMCHAIR.d],
  [NOOK.ay.x, NOOK.ay.x + NOOK.ay.w, NOOK.ay.y, NOOK.ay.y + NOOK.ay.d - 0.1],
  [NOOK.ax.x, NOOK.ax.x + NOOK.ax.w - 0.1, NOOK.ax.y, NOOK.ax.y + NOOK.ax.d],
  [NOOK.table.cx - NOOK.table.r, NOOK.table.cx + NOOK.table.r, NOOK.table.cy - NOOK.table.r, NOOK.table.cy + NOOK.table.r],
  [COFFEE.x, COFFEE.x + COFFEE.w, COFFEE.y, COFFEE.y + COFFEE.d],
  [17.4, 18.1, 1.0, 1.6], // side table
  [0, 0.75, 0.9, 1.9], // plant under the side window
  [0, 0.7, 10.6, 11.3], // coat rack by the door
  [0, 0.9, 14.0, 15.6], // entrance bench
  [11.8, 13.0, 8.4, 9.0], // low bookcase
  [19.7, 21, 0, 1.2], // corner plant
  [13.0, 13.8, 8.3, 9.1], // plant by the low bookcase
  [18.2, 19.0, 4.0, 4.8], // lounge plant
  [12.95, 13.5, 1.95, 2.55], // lounge floor lamp
  [0.6, 1.3, 9.5, 10.1], // floor lamp by the second café table
  [0, 0.7, 9.95, 10.6], // umbrella stand
  [1.4, 2.2, 15.2, 16.0], // chalkboard sign
  [0, 0.9, 16.0, 16.8], // plant by the bench
];

/** Where people wait when they haven't got a chair yet: the open floor in front of the tables. */
export const STANDING: Pt[] = [
  [4.2, 8.6],
  [5.4, 9.2],
  [6.7, 8.8],
  [8.0, 9.3],
  [9.3, 8.7],
  [10.6, 9.2],
];

export const CAFE_GRID: Grid = makeGrid(CAFE_W * RES, CAFE_D * RES, (gx, gy) => {
  const x = (gx + 0.5) / RES;
  const y = (gy + 0.5) / RES;
  return !BLOCKED.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
});

/** A walking route from `from` to a seat (approach point, then into the chair). */
export function routeToSeat(from: Pt, seat: CafeSeat): Pt[] {
  const scaled = findPath(CAFE_GRID, [from[0] * RES, from[1] * RES], [seat.approach[0] * RES, seat.approach[1] * RES]);
  const mid = scaled ? smooth(CAFE_GRID, scaled).map(([x, y]) => [x / RES, y / RES] as Pt) : [from, seat.approach];
  mid[0] = from;
  const all: Pt[] = [...mid, seat.approach, [seat.x, seat.y]];
  return all.filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.02);
}

/** A route out of the room through the door. */
export function routeToDoor(from: Pt, seat?: CafeSeat): Pt[] {
  const start: Pt = seat ? seat.approach : from;
  const scaled = findPath(CAFE_GRID, [start[0] * RES, start[1] * RES], [DOOR[0] * RES, DOOR[1] * RES]);
  const mid = scaled ? smooth(CAFE_GRID, scaled).map(([x, y]) => [x / RES, y / RES] as Pt) : [start, DOOR];
  mid[0] = start;
  return [...(seat ? [from] : []), ...mid, DOOR, OUTSIDE];
}
