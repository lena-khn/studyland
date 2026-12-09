/**
 * The café study room, live and full screen. The café is a whole room larger
 * than the screen; a camera frames it edge to edge (drag to look around, wheel
 * or pinch to zoom) and never shows past its walls.
 *
 * Everyone in the room is drawn with their own avatar and companion at the
 * chair the server gave them. When someone arrives or changes chairs, every
 * client animates the same walk from the door (or their old chair); when they
 * leave, they walk out. Names appear on hover or tap (or always, if the viewer
 * turns that on). Chairs only become targets while the viewer is choosing one.
 *
 * Poses are derived from shared state only (the session phase, each person's
 * chosen activity and the server clock), so all clients show the same thing.
 */
import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Avatar, Companion, PlushDefs, type AvatarConfig, type CompanionKind, type Mood, type Pose } from '@/assets/characters';
import { iso } from '@/assets/draw';
import { Sprite } from '@/assets/sprites';
import { depthSort, type DepthItem } from '@/features/town/depth';
import type { Pt } from '@/features/town/pathing';
import { cn } from '@/lib/utils';
import {
  BookPile,
  C,
  CAFE_CSS,
  CakeDome,
  ChairBack,
  ChairBase,
  ChalkSign,
  Floor,
  FloorDefs,
  Ladder,
  Laptop,
  LightPool,
  LongTable,
  MOOD_LIGHT,
  Mug,
  Notebook,
  Pendant,
  RoundTable,
  Rugs,
  SunPatches,
  SunShafts,
  TablePlant,
  UmbrellaStand,
  Walls,
  WindowBar,
  type CafeMood,
  BASE_C,
  CafePaletteProvider,
  SceneThemeProvider,
} from './cafe/CafeArt';
import { studyPlace } from './themes';
import { useCafeCamera, type CameraApi } from './cafe/camera';
import { CAFE_SEATS, DOOR, FURNITURE, OUTSIDE, STANDING, routeToDoor, routeToSeat, type CafeSeat } from './cafe/layout';
import { hashString, viewFor, viewForSeat, walkAt, walkDuration } from './motion';
import { CritterSprite, DOLL_TILE_SCALE, DollSprite, yawFor } from '@/features/doll/sprites';
import type { CritterMood3D } from '@/features/doll/Critter';
import type { DollPose } from '@/features/doll/rig';
import { BODY } from '@/features/doll/parts';
import { REACTION_ART, type ReactionId } from './reactions';

export type StudyActivity = 'write' | 'type' | 'read' | 'sip' | 'think';
export type ScenePhase = 'focus' | 'break' | 'idle';

export interface ScenePerson {
  id: string;
  cfg: AvatarConfig;
  label: string;
  isMe: boolean;
  /** server-assigned chair, or null while waiting for one */
  seat: number | null;
  activity: StudyActivity;
  pet: { kind: CompanionKind; accessory?: string; coat?: string } | null;
  /** when they came into the room (ms since epoch); newer than the scene's `since` → they walk in */
  enteredAt?: number;
}

export interface SceneSay {
  key: number;
  from: string;
  text: string;
}

export interface SceneReaction {
  key: number;
  from: string;
  kind: ReactionId;
}

interface Motion {
  seat: number | null;
  /** current walk (tile path + start time), if moving */
  path: Pt[] | null;
  t0: number;
  /** last resting position */
  at: Pt;
  leaving?: boolean;
  person: ScenePerson;
}

const ACTIVITY_LABEL: Record<StudyActivity, string> = { write: 'Writing notes', type: 'On their laptop', read: 'Reading', sip: 'Sipping tea', think: 'Thinking' };
const AVATAR_SCALE = 0.95;

/** Pose for a seated person, the same on every client for the same clock. */
export function seatedPose(p: ScenePerson, phase: ScenePhase, clockMs: number): { pose: Pose; snack?: 'mug' } {
  const h = hashString(p.id);
  const t = clockMs / 1000 + (h % 97);
  if (phase === 'break') {
    // stretch, sip, relax: a slow cycle
    const k = Math.floor(t / 14) % 4;
    return k === 0 ? { pose: 'wake' } : k === 2 ? { pose: 'eat', snack: 'mug' } : { pose: 'sit' };
  }
  if (phase === 'idle') return Math.floor(t / 20) % 3 === 1 ? { pose: 'eat', snack: 'mug' } : { pose: 'sit' };
  // focusing: the chosen activity, with a short "thinking" pause now and then
  if (p.activity !== 'think' && t % 70 < 4) return { pose: 'think' };
  switch (p.activity) {
    case 'type':
      return { pose: 'type' };
    case 'read':
      return { pose: 'read' };
    case 'sip':
      return { pose: 'eat', snack: 'mug' };
    case 'think':
      return { pose: t % 30 < 22 ? 'think' : 'write' };
    default:
      return { pose: 'write' };
  }
}

/** 2D pose names → the 3D doll's poses. */
const DOLL_POSE: Record<Pose, DollPose> = {
  stand: 'idle',
  walk: 'walk',
  wave: 'wave',
  cheer: 'cheer',
  play: 'cheer',
  read: 'read',
  study: 'write',
  write: 'write',
  type: 'type',
  eat: 'sip',
  think: 'think',
  sit: 'relax',
  sleep: 'sleep',
  wake: 'stretch',
  cook: 'cook',
  garden: 'garden',
  build: 'build',
  paint: 'write',
};
const PET_MOOD: Partial<Record<Mood, CritterMood3D>> = { sleep: 'sleep', walk: 'walk', happy: 'happy', cheer: 'happy', play: 'play', read: 'sit', focus: 'sit', break: 'sit' };
const petMood3D = (m: Mood): CritterMood3D => PET_MOOD[m] ?? 'idle';
const SEAT_YAW: Record<CafeSeat['facing'], number> = { '+y': 0, '+x': Math.PI / 2, '-y': Math.PI, '-x': -Math.PI / 2 };
/** hips sit on the seat: lift of the doll's hip joint above its feet, in scene px */
const HIP_PX = BODY.hipY * DOLL_TILE_SCALE * AVATAR_SCALE * Math.cos(Math.PI / 6) * (32 / Math.SQRT1_2);
const phaseOf = (id: string) => (hashString(id) % 1000) / 97;

function companionMood(p: ScenePerson, phase: ScenePhase, clockMs: number): Mood {
  const h = hashString(p.id + 'pet');
  // during focus most companions doze beside the chair; a few keep watch or read along
  if (phase === 'focus') return h % 4 === 0 ? 'read' : h % 4 === 1 ? 'focus' : 'sleep';
  if (phase === 'break') return Math.floor(clockMs / 9000 + h) % 2 ? 'happy' : 'play';
  return h % 2 ? 'idle' : 'sleep';
}

/** A quiet label above a character: name, and their activity when selected. */
function NameTag({ label, me, detail }: { label: string; me: boolean; detail?: string }) {
  const text = label.length > 16 ? `${label.slice(0, 15)}…` : label;
  const w = Math.max(26, Math.max(text.length * 4.1, detail ? detail.length * 3.3 : 0) + (me ? 15 : 10));
  const h = detail ? 18 : 11.5;
  return (
    <g className="cafe-tag" pointerEvents="none">
      <path d={`M${-w / 2 + 3} ${-h} h${w - 6} a3 3 0 0 1 3 3 v${h - 6} a3 3 0 0 1 -3 3 h${-w / 2 + 5.5} l-2.5 2.6 l-2.5 -2.6 h${-w / 2 + 5.5} a3 3 0 0 1 -3 -3 v${-(h - 6)} a3 3 0 0 1 3 -3Z`} fill="#2b2622" fillOpacity={0.82} />
      {me && <circle cx={-w / 2 + 6} cy={-h + 5.8} r={1.7} fill="#f2c46b" />}
      <text x={me ? 2.5 : 0} y={-h + 8.1} textAnchor="middle" fontSize={6.2} fontWeight={700} fill="#fbf3e4" style={{ fontFamily: 'var(--font-sans)', letterSpacing: '0.01em' }}>
        {text}
      </text>
      {detail && (
        <text x={0} y={-h + 15.2} textAnchor="middle" fontSize={4.9} fontWeight={600} fill="#fbf3e4" fillOpacity={0.7} style={{ fontFamily: 'var(--font-sans)' }}>
          {detail}
        </text>
      )}
    </g>
  );
}

function ReactionBubble({ kind }: { kind: ReactionId }) {
  return (
    <g pointerEvents="none">
      <g className="cafe-react">
        <path d="M-11 -23 h22 a6 6 0 0 1 6 6 v9 a6 6 0 0 1 -6 6 h-7 l-4 4.5 l-4 -4.5 h-7 a6 6 0 0 1 -6 -6 v-9 a6 6 0 0 1 6 -6Z" fill="#fffaf3" stroke="#e3d4b8" strokeWidth={0.8} />
        <g transform="translate(0 -12.5)">{REACTION_ART[kind]}</g>
      </g>
    </g>
  );
}

/** A quick-chat speech bubble. Width follows the text; the tail points at the head. */
function SayBubble({ text, me }: { text: string; me: boolean }) {
  const w = Math.min(130, Math.max(34, text.length * 3.55 + 14));
  const h = 15;
  return (
    <g pointerEvents="none">
      <g className="cafe-react">
        <path
          d={`M${-w / 2 + 6} ${-h - 6} h${w - 12} a6 6 0 0 1 6 6 v${h - 12} a6 6 0 0 1 -6 6 h${-(w / 2 - 10)} l-4 4.5 l-4 -4.5 h${-(w / 2 - 10)} a6 6 0 0 1 -6 -6 v${-(h - 12)} a6 6 0 0 1 6 -6Z`}
          fill={me ? '#e6f5df' : '#fffaf3'}
          stroke={me ? '#a9d8a8' : '#e3d4b8'}
          strokeWidth={0.8}
        />
        <text x={0} y={-h / 2 - 3.6} textAnchor="middle" fontSize={6.6} fontWeight={800} fill={me ? '#1f5e33' : '#39473e'} style={{ fontFamily: 'var(--font-sans)' }}>
          {text}
        </text>
      </g>
    </g>
  );
}

/** Things each sitter has in front of them: laptop, notebook, mug. */
function sitterProps(seat: CafeSeat, person: ScenePerson, phase: ScenePhase, key: string): ReactNode[] {
  const t = seat.table;
  if (!t) return [];
  const out: ReactNode[] = [];
  const side = seat.facing === '+y' || seat.facing === '-y' ? [0.2, 0] : [0, 0.2];
  if (phase === 'focus' && person.activity === 'type') out.push(<Laptop key={`${key}lt`} x={t.x} y={t.y} z={t.z} facing={seat.facing} />);
  if (phase === 'focus' && person.activity === 'write') out.push(<Notebook key={`${key}nb`} x={t.x - side[0] * 0.5} y={t.y - side[1] * 0.5} z={t.z} />);
  if (person.activity !== 'sip' || phase !== 'focus') out.push(<Mug key={`${key}mg`} x={t.x + side[0] * 1.5} y={t.y + side[1] * 1.5} z={t.z} c={['#fff8ec', '#f7c7d3', '#cfe7d6', '#ffe3a1'][hashString(person.id) % 4]} steam={phase !== 'idle'} />);
  return out;
}

export interface StudySceneProps {
  people: ScenePerson[];
  phase: ScenePhase;
  mood: CafeMood;
  /** server clock (ms), for poses that change over time */
  clock: number;
  reactions: SceneReaction[];
  /** quick-chat bubbles over people's heads */
  says?: SceneSay[];
  /** show free chairs and let the user pick one */
  choosing: boolean;
  onSeat?: (seat: number) => void;
  /** always show everyone's name (otherwise on hover / tap) */
  showNames?: boolean;
  /** when I entered (ms since epoch): anyone arriving later walks in through the door */
  since: number;
  className?: string;
  /** receives zoom controls for the HUD */
  onCamera?: (api: CameraApi) => void;
  /** study place id (src/features/studyroom/themes.ts); defaults to the café */
  place?: string;
}

function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion')));
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setR(mq.matches || document.documentElement.classList.contains('reduce-motion'));
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}

/** Static scenery that never changes during a visit (per mood): drawn once. */
function useScenery(uid: string, mood: CafeMood) {
  const light = MOOD_LIGHT[mood];
  const lamps = light.lamps;
  const back = useMemo(
    () => (
      <g aria-hidden>
        <FloorDefs uid={uid} />
        <PlushDefs />
        <Floor uid={uid} />
        <Walls mood={mood} uid={uid} lamps={lamps} />
        <SunPatches uid={uid} mood={mood} />
        <Rugs uid={uid} />
        {/* warm pools of lamplight on the floor */}
        <LightPool x={7.7} y={5.1} r={3.2} uid={uid} k={lamps * 0.55} />
        <LightPool x={2.4} y={4.9} r={1.5} uid={uid} k={lamps * 0.5} />
        <LightPool x={2.4} y={8.4} r={1.5} uid={uid} k={lamps * 0.5} />
        <LightPool x={15.6} y={2.8} r={2.4} uid={uid} k={lamps * 0.6} />
        <LightPool x={4.6} y={11.0} r={1.6} uid={uid} k={lamps * 0.5} />
      </g>
    ),
    [uid, mood, lamps],
  );
  const items = useMemo(() => {
    const out: DepthItem[] = [];
    const add = (id: string, x0: number, x1: number, y0: number, y1: number, node: ReactNode, bias = 0) => out.push({ id, x0, x1, y0, y1, node, bias });
    const { BARISTA } = FURNITURE;
    add(
      'barista',
      BARISTA.x,
      BARISTA.x + BARISTA.w,
      0,
      BARISTA.d,
      <g>
        <Sprite name="cafe/barista" x={BARISTA.x} y={0} />
        <CakeDome x={2.75} y={0.95} z={BARISTA.h} />
      </g>,
    );
    add(
      'bookcases',
      11.15,
      13.95,
      0,
      0.7,
      <g>
        <Sprite name="cafe/bookcase" x={11.15} y={0} />
        <Ladder x={13.6} y={0} />
      </g>,
    );
    add('side-table', 17.4, 18.1, 1.0, 1.6, <Sprite name="cafe/side-table" x={17.42} y={1.02} />);
    add('lamp-lounge', 12.95, 13.5, 1.95, 2.55, <Sprite name="cafe/floor-lamp" x={13.22} y={2.25} />);
    add('lamp-wall', 0.6, 1.3, 9.5, 10.1, <Sprite name="cafe/floor-lamp" x={0.95} y={9.8} />);
    add('plant-corner-l', 0.1, 0.75, 1.0, 1.8, <Sprite name="cafe/plant-tall" x={0.42} y={1.4} />);
    add('plant-corner-r', 19.8, 20.8, 0.2, 1.1, <Sprite name="cafe/plant-big" x={20.3} y={0.65} />);
    add('plant-bar', 10.6, 11.1, 0.15, 0.6, <Sprite name="cafe/plant-mid" x={10.86} y={0.38} />);
    add('plant-lounge', 18.2, 19.0, 4.0, 4.8, <Sprite name="cafe/plant-big" x={18.6} y={4.4} />);
    add('plant-front', 13.0, 13.8, 8.3, 9.1, <Sprite name="cafe/plant-big" x={13.4} y={8.7} />);
    add('plant-bench', 0.1, 0.9, 16.0, 16.8, <Sprite name="cafe/plant-tall" x={0.5} y={16.4} />);
    add(
      'low-shelf',
      11.8,
      12.85,
      8.4,
      9.0,
      <g>
        <Sprite name="cafe/bookcase-low" x={11.8} y={8.4} />
        <Sprite name="cafe/radio" x={11.95} y={8.45} z={41} />
      </g>,
    );
    add('coat-rack', 0.1, 0.6, 10.7, 11.2, <Sprite name="cafe/coat-rack" x={0.35} y={10.95} />);
    add('umbrellas', 0.15, 0.65, 10.05, 10.55, <UmbrellaStand x={0.4} y={10.3} wet={mood === 'rain'} />);
    add('bench', 0.15, 0.65, 14.3, 15.3, <Sprite name="cafe/bench" x={0.15} y={14.3} />);
    add('sign', 1.5, 2.1, 15.3, 15.9, <ChalkSign x={1.8} y={15.6} />);
    return out;
  }, [mood]);
  return { back, items };
}

const StudySceneInner = memo(function StudySceneInner({ people, phase, mood, clock, reactions, says = [], choosing, onSeat, showNames = false, since, className, onCamera }: StudySceneProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const light = MOOD_LIGHT[mood];
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const camera = useCafeCamera(box, svg, reduced);
  useEffect(() => onCamera?.(camera), [camera, onCamera]);
  const motions = useRef<Map<string, Motion>>(new Map());
  const [, setFrame] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hoverSeat, setHoverSeat] = useState<number | null>(null);
  const { back, items: staticItems } = useScenery(uid, mood);

  // Reconcile people → motions: arrivals walk in, seat changes walk over, departures walk out.
  useEffect(() => {
    const now = performance.now();
    const m = motions.current;
    const ids = new Set(people.map((p) => p.id));
    const standAt = (id: string) => STANDING[hashString(id) % STANDING.length];
    for (const p of people) {
      const cur = m.get(p.id);
      const target = p.seat != null ? CAFE_SEATS[p.seat] : null;
      if (!cur) {
        // people already here when I arrived are simply seated; newcomers (and I) walk in
        const fresh = !reduced && (p.isMe || (p.enteredAt ?? 0) > since);
        if (target) m.set(p.id, { seat: p.seat, path: fresh ? routeToSeat(OUTSIDE, target) : null, t0: now, at: [target.x, target.y], person: p });
        else m.set(p.id, { seat: null, path: fresh ? [OUTSIDE, DOOR, standAt(p.id)] : null, t0: now, at: standAt(p.id), person: p });
        continue;
      }
      cur.person = p;
      cur.leaving = false;
      if (cur.seat !== p.seat) {
        const from = cur.path ? walkAt(cur.path, now - cur.t0).pos : cur.at;
        const prevSeat = cur.seat != null ? CAFE_SEATS[cur.seat] : null;
        if (target) {
          const start: Pt[] = prevSeat ? [from, prevSeat.approach] : [from];
          const route = routeToSeat(start[start.length - 1], target);
          cur.path = reduced ? null : [...start.slice(0, -1), ...route];
          cur.at = [target.x, target.y];
        } else {
          const spot = standAt(p.id);
          cur.path = reduced ? null : [from, ...(prevSeat ? [prevSeat.approach] : []), spot];
          cur.at = spot;
        }
        cur.seat = p.seat;
        cur.t0 = now;
      }
    }
    for (const [id, cur] of m) {
      if (ids.has(id) || cur.leaving) continue;
      if (reduced) {
        m.delete(id);
        continue;
      }
      const from = cur.path ? walkAt(cur.path, now - cur.t0).pos : cur.at;
      cur.leaving = true;
      cur.path = routeToDoor(from, cur.seat != null ? CAFE_SEATS[cur.seat] : undefined);
      cur.t0 = now;
      cur.seat = null;
    }
    setFrame((f) => f + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people]);

  // Animate (~30 fps) only while someone is walking.
  const anyMoving = [...motions.current.values()].some((c) => c.path);
  useEffect(() => {
    if (!anyMoving) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      const m = motions.current;
      let moving = false;
      for (const [id, cur] of m) {
        if (!cur.path) continue;
        if (t - cur.t0 >= walkDuration(cur.path)) {
          cur.path = null;
          if (cur.leaving) m.delete(id);
        } else moving = true;
      }
      if (!moving || t - last > 33) {
        last = t;
        setFrame((f) => f + 1);
      }
      if (moving) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anyMoving]);

  // leaving choosing mode clears the seat hover
  useEffect(() => {
    if (!choosing) setHoverSeat(null);
  }, [choosing]);

  const now = performance.now();
  const states = [...motions.current.entries()].map(([id, cur]) => {
    if (cur.path) {
      const w = walkAt(cur.path, now - cur.t0);
      return { id, cur, pos: w.pos, walking: !w.done, dir: w.dir };
    }
    return { id, cur, pos: cur.at, walking: false, dir: [0, 1] as Pt };
  });
  const seatedBy = new Map<number, { person: ScenePerson; arrived: boolean }>();
  states.forEach((s) => {
    if (s.cur.seat != null && !s.cur.leaving) seatedBy.set(s.cur.seat, { person: s.cur.person, arrived: !s.walking });
  });
  const reactionFor = new Map<string, SceneReaction>();
  reactions.forEach((r) => reactionFor.set(r.from, r));
  const sayFor = new Map<string, SceneSay>();
  says.forEach((m) => sayFor.set(m.from, m));

  // ── dynamic: tables (with props), chairs (with sitters), walkers ──
  const sittersIn = (group: CafeSeat['group']) =>
    CAFE_SEATS.map((seat, i) => ({ seat, i, s: seatedBy.get(i) }))
      .filter((x) => x.s?.arrived && x.seat.group === group)
      .flatMap((x) => sitterProps(x.seat, x.s!.person, phase, `s${x.i}`));

  const sitterNode = (seat: CafeSeat, i: number) => {
    const s = seatedBy.get(i);
    const sitting = s?.arrived ? s.person : null;
    if (!sitting) return { person: null as ReactNode, pet: null as ReactNode };
    const { pose, snack } = seatedPose(sitting, phase, clock);
    const v = viewForSeat(seat.facing);
    const [sx, sy] = iso(seat.x, seat.y, seat.z - HIP_PX);
    const [fx, fy] = iso(seat.x, seat.y, seat.z - 9.5);
    const person = (
      <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
        <DollSprite
          cfg={sitting.cfg}
          pose={DOLL_POSE[pose]}
          seated
          sofa={seat.kind === 'sofa' || seat.kind === 'armchair'}
          yaw={SEAT_YAW[seat.facing]}
          scale={AVATAR_SCALE}
          prio={sitting.isMe ? 3 : 2}
          phase={phaseOf(sitting.id)}
          fallback={
            <g transform={`translate(${(fx - sx).toFixed(1)} ${(fy - sy).toFixed(1)})`}>
              <Avatar cfg={sitting.cfg} pose={pose} snack={snack} seated view={v.view} facing={v.facing} scale={AVATAR_SCALE} plush />
            </g>
          }
        />
      </g>
    );
    let pet: ReactNode = null;
    if (sitting.pet) {
      const [px, py] = iso(seat.pet[0], seat.pet[1], 0);
      const mood = companionMood(sitting, phase, clock);
      pet = (
        <g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
          <CritterSprite
            kind={sitting.pet.kind}
            mood={petMood3D(mood)}
            yaw={hashString(sitting.id) % 2 ? 0 : Math.PI / 2}
            scale={AVATAR_SCALE}
            phase={phaseOf(sitting.id + 'pet')}
            fallback={
              <g transform="scale(0.5)">
                <Companion kind={sitting.pet.kind} mood={mood} accessory={sitting.pet.accessory} coat={sitting.pet.coat} />
              </g>
            }
          />
        </g>
      );
    }
    return { person, pet };
  };

  const dyn: DepthItem[] = [];
  const { LONG, BAR, ROUND_A, ROUND_B, SOFA, ARMCHAIR, COFFEE, NOOK } = FURNITURE;
  dyn.push({
    id: 'bar',
    x0: BAR.x0,
    x1: BAR.x1,
    y0: BAR.y0,
    y1: BAR.y1,
    node: (
      <g>
        <WindowBar />
        <TablePlant x={8.0} y={0.45} z={BAR.h} />
        {sittersIn('bar')}
      </g>
    ),
  });
  dyn.push({
    id: 'long',
    x0: LONG.x0,
    x1: LONG.x1,
    y0: LONG.y0,
    y1: LONG.y1,
    node: (
      <g>
        <LongTable />
        <TablePlant x={7.7} y={5.05} z={LONG.h} />
        <BookPile x={5.45} y={5.05} z={LONG.h} />
        <TablePlant x={10.0} y={4.95} z={LONG.h} />
        {sittersIn('long')}
      </g>
    ),
  });
  for (const [t, g] of [
    [ROUND_A, 'roundA'],
    [ROUND_B, 'roundB'],
  ] as const) {
    dyn.push({
      id: g,
      x0: t.cx - t.r,
      x1: t.cx + t.r,
      y0: t.cy - t.r,
      y1: t.cy + t.r,
      node: (
        <g>
          <RoundTable {...t} />
          <TablePlant x={t.cx + 0.2} y={t.cy + 0.15} z={t.h} />
          {sittersIn(g)}
        </g>
      ),
    });
  }
  // lounge: the coffee table with mugs; sofa and armchair carry their sitters
  dyn.push({ id: 'coffee', x0: COFFEE.x, x1: COFFEE.x + COFFEE.w, y0: COFFEE.y, y1: COFFEE.y + COFFEE.d, node: <g><Sprite name="cafe/coffee-table" x={COFFEE.x} y={COFFEE.y} />{sittersIn('lounge')}</g> });
  // upholstered pieces (sprites) carry their sitters, drawn on the cushion
  const inside = (r: { x: number; y: number; w: number; d: number }) => CAFE_SEATS.map((s, i) => ({ s, i })).filter(({ s }) => s.kind !== 'chair' && s.kind !== 'stool' && s.x > r.x && s.x < r.x + r.w && s.y > r.y && s.y < r.y + r.d);
  for (const [id, sprite, r] of [
    ['sofa', 'cafe/sofa', SOFA],
    ['armchair', 'cafe/armchair', ARMCHAIR],
    ['nook-y', 'cafe/armchair-y', NOOK.ay],
    ['nook-x', 'cafe/armchair-mustard', NOOK.ax],
  ] as const) {
    dyn.push({
      id,
      x0: r.x,
      x1: r.x + r.w,
      y0: r.y,
      y1: r.y + r.d,
      node: (
        <g>
          <Sprite name={sprite} x={r.x} y={r.y} />
          {inside(r).map(({ s, i }) => (
            <g key={i}>{sitterNode(s, i).person}</g>
          ))}
        </g>
      ),
    });
  }
  const T = NOOK.table;
  dyn.push({
    id: 'nook-table',
    x0: T.cx - T.r,
    x1: T.cx + T.r,
    y0: T.cy - T.r,
    y1: T.cy + T.r,
    node: (
      <g>
        <RoundTable {...T} />
        <BookPile x={T.cx + 0.12} y={T.cy + 0.1} z={T.h} />
        {sittersIn('nook')}
      </g>
    ),
  });

  CAFE_SEATS.forEach((seat, i) => {
    const { person, pet } = sitterNode(seat, i);
    if (seat.kind === 'chair' || seat.kind === 'stool') {
      const half = 0.27;
      const back = viewForSeat(seat.facing).view === 'back';
      dyn.push({
        id: `seat${i}`,
        x0: seat.x - half,
        x1: seat.x + half,
        y0: seat.y - half,
        y1: seat.y + half,
        bias: 0.05,
        node: (
          <g>
            {!back && <ChairBack seat={seat} />}
            <ChairBase seat={seat} />
            {person}
            {back && <ChairBack seat={seat} />}
          </g>
        ),
      });
    }
    if (pet) dyn.push({ id: `pet${i}`, x0: seat.pet[0] - 0.15, x1: seat.pet[0] + 0.15, y0: seat.pet[1] - 0.15, y1: seat.pet[1] + 0.15, bias: 0.1, node: pet });
  });

  states.forEach(({ id, cur, pos, walking, dir }) => {
    if (!walking && cur.seat != null) return; // drawn in their chair
    const p = cur.person;
    const v = walking ? viewFor(dir) : { view: 'front' as const, facing: (hashString(id) % 2 ? 'left' : 'right') as 'left' | 'right' };
    // standing still: face the room (towards the camera); walking: face the way they go
    const yaw = walking ? yawFor(dir[0], dir[1]) : hashString(id) % 2 ? 0 : Math.PI / 2;
    const [sx, sy] = iso(pos[0], pos[1], 0);
    const [ox, oy] = [dir[0] * -0.4, dir[1] * -0.4];
    const [px, py] = iso(pos[0] + ox + 0.25, pos[1] + oy + 0.1, 0);
    dyn.push({
      id: `walk-${id}`,
      x0: pos[0] - 0.18,
      x1: pos[0] + 0.18,
      y0: pos[1] - 0.18,
      y1: pos[1] + 0.18,
      bias: 0.2,
      node: (
        <g>
          {p.pet && (
            <g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
              <CritterSprite
                kind={p.pet.kind}
                mood={walking ? 'walk' : 'idle'}
                yaw={yaw}
                scale={AVATAR_SCALE}
                prio={2}
                phase={phaseOf(id + 'pet')}
                fallback={
                  <g transform="scale(0.5)">
                    <Companion kind={p.pet.kind} mood={walking ? 'walk' : 'idle'} accessory={p.pet.accessory} coat={p.pet.coat} />
                  </g>
                }
              />
            </g>
          )}
          <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
            <ellipse cx={0} cy={0} rx={12} ry={5} fill="#3b2a22" opacity={0.12} />
            <DollSprite
              cfg={p.cfg}
              pose={walking ? 'walk' : 'idle'}
              yaw={yaw}
              scale={AVATAR_SCALE}
              prio={3}
              phase={phaseOf(id)}
              fallback={
                <g className={walking ? 'cafe-walkbob' : undefined}>
                  <Avatar cfg={p.cfg} pose={walking ? 'walk' : 'stand'} view={v.view} facing={v.facing} scale={AVATAR_SCALE} plush />
                </g>
              }
            />
          </g>
        </g>
      ),
    });
  });

  const sorted = depthSort([...staticItems, ...dyn]);

  // ── overlays: name labels, reactions and person hit areas float above everything ──
  const overlays: ReactNode[] = [];
  const hits: ReactNode[] = [];
  states.forEach(({ id, cur, pos, walking }) => {
    if (cur.leaving) return;
    const p = cur.person;
    const seated = !walking && cur.seat != null;
    const seat = seated ? CAFE_SEATS[cur.seat!] : null;
    const base = seat ? iso(seat.x, seat.y, seat.z - 9.5) : iso(pos[0], pos[1], 0);
    const headTop = seat ? 50 : 60;
    const [hx, hy] = [base[0], base[1] - headTop * AVATAR_SCALE];
    const r = reactionFor.get(id);
    const say = sayFor.get(id);
    const show = showNames || hovered === id || selected === id;
    const lift = show ? -14 : -2;
    overlays.push(
      <g key={id} transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)})`}>
        {show && <NameTag label={p.isMe ? 'You' : p.label} me={p.isMe} detail={selected === id && phase === 'focus' ? ACTIVITY_LABEL[p.activity] : undefined} />}
        {say && (
          <g transform={`translate(0 ${lift})`}>
            <SayBubble key={say.key} text={say.text} me={p.isMe} />
          </g>
        )}
        {r && (
          <g transform={`translate(0 ${lift - (say ? 23 : 0)})`}>
            <ReactionBubble key={r.key} kind={r.kind} />
          </g>
        )}
      </g>,
    );
    if (!choosing)
      hits.push(
        <rect
          key={id}
          x={base[0] - 13}
          y={hy + 2}
          width={26}
          height={base[1] - hy - 2}
          rx={8}
          fill="transparent"
          className="cursor-pointer"
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(id)}
          onPointerLeave={() => setHovered((h) => (h === id ? null : h))}
          onClick={(e) => {
            e.stopPropagation();
            setSelected((s) => (s === id ? null : id));
          }}
        >
          <title>{p.isMe ? 'You' : p.label}</title>
        </rect>,
      );
  });

  // chairs are targets only while choosing: a soft glow on each free chair
  const seatHits = choosing
    ? CAFE_SEATS.map((seat, i) => {
        const s = seatedBy.get(i);
        const mine = s?.person.isMe;
        if (s && !mine) return null;
        const [tx, ty] = iso(seat.x, seat.y, seat.z);
        const hot = hoverSeat === i;
        const rx = seat.kind === 'sofa' || seat.kind === 'armchair' ? 17 : 13;
        return (
          <g
            key={i}
            role="button"
            tabIndex={mine ? -1 : 0}
            aria-label={mine ? `${seat.label}: your seat` : `Sit at ${seat.label}`}
            aria-disabled={mine || undefined}
            className={mine ? 'cursor-default outline-none' : 'cursor-pointer outline-none'}
            onPointerEnter={() => setHoverSeat(i)}
            onPointerLeave={() => setHoverSeat((h) => (h === i ? null : h))}
            onFocus={() => setHoverSeat(i)}
            onBlur={() => setHoverSeat((h) => (h === i ? null : h))}
            onClick={(e) => {
              e.stopPropagation();
              if (!mine) onSeat?.(i);
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !mine) {
                e.preventDefault();
                onSeat?.(i);
              }
            }}
          >
            <title>{mine ? 'Your seat' : `Sit here: ${seat.label}`}</title>
            <path d={`M${tx - 18} ${ty + 8} h36 v-62 h-36Z`} fill="transparent" />
            {!mine && (
              <g pointerEvents="none">
                <ellipse cx={tx} cy={ty} rx={rx + 5} ry={(rx + 5) / 2} fill="#fff4d2" opacity={hot ? 0.55 : 0.28} className={hot ? undefined : 'cafe-seat-glow'} />
                <ellipse cx={tx} cy={ty} rx={rx} ry={rx / 2} fill="none" stroke="#fffaf0" strokeWidth={hot ? 1.6 : 1.1} opacity={0.95} />
                <g transform={`translate(${tx} ${ty - 22})`} opacity={hot ? 1 : 0.9}>
                  <circle r={hot ? 7 : 5.5} fill="#2b2622" fillOpacity={0.8} />
                  <path d={hot ? 'M-3 0 h6 M0 -3 v6' : 'M-2.2 0 h4.4 M0 -2.2 v4.4'} stroke="#fbf3e4" strokeWidth={1.2} strokeLinecap="round" />
                </g>
              </g>
            )}
            {mine && <ellipse cx={tx} cy={ty} rx={rx} ry={rx / 2} fill="none" stroke="#f2c46b" strokeWidth={1.2} strokeDasharray="3 2.5" pointerEvents="none" />}
          </g>
        );
      })
    : null;

  const lamps = light.lamps;
  const glowAt = (x: number, y: number, z: number, r: number, k: string, strength = 1) => {
    const [sx, sy] = iso(x, y, z);
    return <circle key={k} cx={sx} cy={sy} r={r} fill={`url(#${uid}-glow)`} opacity={Math.min(1, lamps * 0.75 * strength)} className="cafe-flicker" style={{ mixBlendMode: 'screen', animationDelay: `${-x * 1.3}s` }} />;
  };
  const seatedCount = [...seatedBy.values()].filter((s) => s.arrived).length;

  return (
    <div
      ref={box}
      className={cn('relative h-full w-full touch-none select-none overflow-hidden data-[dragging]:cursor-grabbing', className)}
      style={{ background: '#e9d3ad', cursor: choosing ? 'default' : 'grab' }}
      onClick={() => setSelected(null)}
    >
      <svg ref={svg} className="block h-full w-full" viewBox="-300 -100 800 500" preserveAspectRatio="xMidYMid slice" role="group" aria-label={`The study café. ${seatedCount} ${seatedCount === 1 ? 'person' : 'people'} seated.${choosing ? ' Choose a free chair.' : ''}`}>
        <style>{CAFE_CSS}</style>
        {back}
        <g aria-hidden>
          {sorted.map((d) => (
            <g key={d.id}>{d.node}</g>
          ))}
        </g>
        <SunShafts uid={uid} mood={mood} />
        {/* the mood's light over everything, then warm lamps shining through it */}
        {light.washOpacity > 0 && <rect x={-4000} y={-4000} width={8000} height={8000} fill={light.wash} opacity={light.washOpacity} style={{ mixBlendMode: 'multiply' }} pointerEvents="none" />}
        <g pointerEvents="none" aria-hidden>
          {lamps > 0 && [
            glowAt(7.7, 5.1, 40, 110, 'p-long'),
            glowAt(2.4, 4.9, 36, 66, 'p-a'),
            glowAt(2.4, 8.4, 36, 66, 'p-b'),
            glowAt(4.9, 11.5, 30, 60, 'p-nook'),
            glowAt(13.22, 2.25, 96, 70, 'l-floor'),
            glowAt(17.7, 1.3, 62, 46, 'l-side'),
            glowAt(0.95, 9.8, 96, 60, 'l-wall'),
            glowAt(2.6, 0.4, 150, 80, 'p-barista', 0.7),
          ]}
          {[6.0, 7.7, 9.4].map((x) => (
            <Pendant key={x} x={x} y={5.05} uid={uid} glow={lamps} drop={214} />
          ))}
          <Pendant x={2.4} y={4.9} uid={uid} glow={lamps} drop={218} />
          <Pendant x={2.4} y={8.4} uid={uid} glow={lamps} drop={218} />
          <Pendant x={4.9} y={11.5} uid={uid} glow={lamps} drop={222} />
          <Pendant x={1.6} y={0.55} uid={uid} glow={lamps} drop={135} />
          <Pendant x={3.7} y={0.55} uid={uid} glow={lamps} drop={135} />
        </g>
        <g>{overlays}</g>
        <g>{hits}</g>
        {seatHits && <g role="group" aria-label="Free chairs">{seatHits}</g>}
      </svg>
      {/* depth: a soft vignette, stronger at night */}
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse 75% 70% at 50% 52%, transparent 55%, rgba(40, 24, 12, ${light.vignette}) 100%)` }} aria-hidden />
    </div>
  );
});

export { C as CAFE_COLORS };

/**
 * The live study room for any place: the same room, seating and motion, with
 * the place's palette, window scenery and weather.
 */
export const StudyScene = memo(function StudyScene({ place, ...props }: StudySceneProps) {
  const p = studyPlace(place);
  const pal = useMemo(() => ({ ...BASE_C, ...p.pal }), [p]);
  const theme = useMemo(() => ({ view: p.view, weather: p.weather, moving: p.moving }), [p]);
  return (
    <CafePaletteProvider value={pal}>
      <SceneThemeProvider value={theme}>
        <StudySceneInner {...props} />
      </SceneThemeProvider>
    </CafePaletteProvider>
  );
});
