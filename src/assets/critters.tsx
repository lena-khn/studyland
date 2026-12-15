/**
 * StudyLand companions, drawn in the same "slice of life" line as the people.
 *
 * Same warm dark-brown outline, flat muted fills with one crisp cel shadow,
 * small dot eyes and a faint cheek. Animals have animal anatomy: mammals sit
 * on their haunches with front legs planted, walk on four legs, and lie down
 * in a loaf to sleep; birds stand and waddle; the frog squats and hops; the
 * llama kushes with its legs folded. Front legs are jointed limbs drawn in
 * two passes (outline, then fill) exactly like the people's arms, so a paw
 * can wave, hold a book or a mug without seams.
 *
 * Coordinates: drawn in "pet units" (a sitting cat ≈ 115 tall, feet on y = 0),
 * then scaled by S so the exported <Critter> keeps the old frame (~200 tall)
 * every caller already positions. Motion is SMIL and is skipped for reduced
 * motion.
 */
import type { CSSProperties, ReactNode } from 'react';
import { bumpy, dark, desat, mix, sm, sym, type P } from './slice/geom';

export type CritterKind =
  | 'cat' | 'bunny' | 'panda' | 'llama' | 'capybara' | 'duckling' | 'bear' | 'fox' | 'frog' | 'hamster'
  | 'penguin' | 'dog' | 'star' | 'cloud';
export type CritterMood = 'idle' | 'happy' | 'focus' | 'break' | 'sleep' | 'cheer' | 'walk' | 'wake' | 'eat' | 'read' | 'wave' | 'play' | 'cook' | 'garden' | 'build' | 'paint';

const S = 1.72;
/** facial lines and small details: a deep muted plum, not black */
const LINE = '#3f3548';
const LW = 2.4;
const SHADE = 0.2;
const SHADE_C = '#3c2f5c';
/** Dusk Lofi: every outline is a deeper tint of its own fill */
const ink = (fill: string) => (fill.startsWith('#') ? mix(fill, '#2a2140', 0.55) : LINE);
const CHEEK = '#d9947f';

/* ───────── primitives ───────── */

const F = (d: string, fill: string, o?: { sw?: number; k?: string | number; op?: number }) => (
  <path key={o?.k} d={d} fill={fill} stroke={ink(fill)} strokeWidth={o?.sw ?? LW} strokeLinejoin="round" strokeLinecap="round" opacity={o?.op} />
);
const Sh = (d: string, s = 1, k?: string | number) => <path key={k} d={d} fill={SHADE_C} opacity={SHADE * s} pointerEvents="none" />;
const Ln = (d: string, o = 0.6, k?: string | number, sw = 2.4, c = LINE) => <path key={k} d={d} fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" opacity={o} />;
const E = (cx: number, cy: number, rx: number, ry: number, fill: string, k?: string | number, sw?: number) => <ellipse key={k} cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke={ink(fill)} strokeWidth={sw ?? LW} />;

function reducedMotion() {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
const SPL = '.45 0 .55 1';
function Anim({ type, v, dur, begin = 0, kt }: { type: 'rotate' | 'translate' | 'scale'; v: (number | string)[]; dur: number; begin?: number; kt?: number[] }) {
  const keyTimes = kt ?? v.map((_, i) => i / (v.length - 1));
  return (
    <animateTransform
      attributeName="transform"
      type={type}
      additive="sum"
      values={v.join(';')}
      keyTimes={keyTimes.join(';')}
      calcMode="spline"
      keySplines={Array(v.length - 1).fill(SPL).join(';')}
      dur={`${dur}s`}
      begin={`${begin}s`}
      repeatCount="indefinite"
    />
  );
}

/** Stable small number per species, so a crowd doesn't blink in unison. */
const seedOf = (k: string) => [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) & 0xffff;

/* ───────── species ───────── */

type Form = 'sit' | 'bird' | 'frog' | 'llama' | 'float';
type Ears = 'cat' | 'fox' | 'bunny' | 'bear' | 'dog' | 'hamster' | 'capy' | 'llama' | 'none';
type Tail = 'cat' | 'fox' | 'dog' | 'none';
interface Spec {
  form: Form;
  base: string;
  belly: string;
  /** paws, ears and markings that differ from the fur */
  mark?: string;
  inner?: string;
  muzzle?: string;
  ears: Ears;
  tail: Tail;
  /** head half-width / half-height */
  hw: number;
  hh: number;
  snack: 'cookie' | 'carrot' | 'bamboo' | 'seed' | 'leaf' | 'berry';
}

const SPECS: Record<CritterKind, Spec> = {
  cat: { form: 'sit', base: '#d6a37c', belly: '#f1e7d8', inner: '#d7a294', muzzle: '#f1e7d8', ears: 'cat', tail: 'cat', hw: 27, hh: 22, snack: 'cookie' },
  bunny: { form: 'sit', base: '#e9e3d9', belly: '#f6f2ea', inner: '#d9b0ae', ears: 'bunny', tail: 'none', hw: 25, hh: 23, snack: 'carrot' },
  panda: { form: 'sit', base: '#f1eee7', belly: '#f1eee7', mark: '#3c3a38', ears: 'bear', tail: 'none', hw: 28, hh: 23, snack: 'bamboo' },
  llama: { form: 'llama', base: '#ebe1ce', belly: '#f4eee2', inner: '#d6aa9c', ears: 'llama', tail: 'none', hw: 14, hh: 16, snack: 'leaf' },
  capybara: { form: 'sit', base: '#a9855f', belly: '#bf9c76', muzzle: '#8c6b4c', ears: 'capy', tail: 'none', hw: 26, hh: 21, snack: 'leaf' },
  duckling: { form: 'bird', base: '#e8d08b', belly: '#f1e2ad', mark: '#d6965a', ears: 'none', tail: 'none', hw: 20, hh: 19, snack: 'berry' },
  bear: { form: 'sit', base: '#a8846a', belly: '#d9c1a4', muzzle: '#d9c1a4', inner: '#c9a488', ears: 'bear', tail: 'none', hw: 28, hh: 23, snack: 'cookie' },
  fox: { form: 'sit', base: '#cf8c5e', belly: '#f2ebe0', mark: '#5b4038', inner: '#f2ebe0', muzzle: '#f2ebe0', ears: 'fox', tail: 'fox', hw: 27, hh: 21, snack: 'berry' },
  frog: { form: 'frog', base: '#9fb98a', belly: '#e4e8cf', ears: 'none', tail: 'none', hw: 30, hh: 18, snack: 'berry' },
  hamster: { form: 'sit', base: '#d8ab79', belly: '#f3e8d8', inner: '#d9a99a', muzzle: '#f3e8d8', ears: 'hamster', tail: 'none', hw: 29, hh: 23, snack: 'seed' },
  penguin: { form: 'bird', base: '#56627a', belly: '#f2eee6', mark: '#d6965a', ears: 'none', tail: 'none', hw: 22, hh: 20, snack: 'berry' },
  dog: { form: 'sit', base: '#e0c39b', belly: '#f4ebdd', mark: '#a47c5a', muzzle: '#f4ebdd', ears: 'dog', tail: 'dog', hw: 27, hh: 22, snack: 'cookie' },
  star: { form: 'float', base: '#e9cd7f', belly: '#f2e0a6', ears: 'none', tail: 'none', hw: 0, hh: 0, snack: 'berry' },
  cloud: { form: 'float', base: '#eef1f2', belly: '#ffffff', ears: 'none', tail: 'none', hw: 0, hh: 0, snack: 'berry' },
};

/** A coat recolours the fur (a panda's coat recolours its markings). */
function withCoat(kind: CritterKind, s: Spec, color?: string): Spec {
  if (!color) return s;
  const c = mix(desat(color, 0.25), '#e6dfd2', 0.08);
  if (kind === 'panda') return { ...s, mark: dark(c, 0.35) };
  return { ...s, base: c, belly: mix(c, '#fbf8f2', 0.62), muzzle: s.muzzle ? mix(c, '#fbf8f2', 0.62) : undefined };
}

/* ───────── moods → body language ───────── */

type Eyes = 'open' | 'happy' | 'down' | 'closed' | 'soft';
type Mouth = 'w' | 'smile' | 'open' | 'o' | 'none' | 'munch';
function faceFor(mood: CritterMood): { eyes: Eyes; mouth: Mouth } {
  switch (mood) {
    case 'happy':
    case 'wave':
      return { eyes: 'happy', mouth: 'smile' };
    case 'cheer':
    case 'play':
      return { eyes: 'happy', mouth: 'open' };
    case 'sleep':
      return { eyes: 'closed', mouth: 'none' };
    case 'wake':
      return { eyes: 'closed', mouth: 'o' };
    case 'focus':
    case 'read':
    case 'cook':
    case 'garden':
    case 'build':
    case 'paint':
      return { eyes: 'down', mouth: 'w' };
    case 'break':
      return { eyes: 'soft', mouth: 'w' };
    case 'eat':
      return { eyes: 'happy', mouth: 'munch' };
    default:
      return { eyes: 'open', mouth: 'w' };
  }
}

interface LimbPose {
  a1: number;
  a2: number;
  anim?: { up?: number[]; fore?: number[]; dur: number; begin?: number };
}
const L_DOWN: LimbPose = { a1: 3, a2: 0 };
const L_HOLD: LimbPose = { a1: 14, a2: -112 };
function limbsFor(mood: CritterMood): { l: LimbPose; r: LimbPose; raised: boolean } {
  switch (mood) {
    case 'focus':
    case 'read':
    case 'break':
    case 'eat':
      return { l: L_HOLD, r: mood === 'eat' ? { a1: 18, a2: -128, anim: { fore: [0, -10, 0], dur: 1.1 } } : L_HOLD, raised: false };
    case 'wave':
      return { l: L_DOWN, r: { a1: 128, a2: 160, anim: { fore: [0, 22, 0, 22, 0], dur: 1.5 } }, raised: true };
    case 'cheer':
      return { l: { a1: 140, a2: 166, anim: { up: [0, 10, 0], dur: 0.8 } }, r: { a1: 140, a2: 166, anim: { up: [0, 10, 0], dur: 0.8 } }, raised: true };
    case 'wake':
      return { l: { a1: 166, a2: 176, anim: { up: [0, 8, 0], dur: 3 } }, r: { a1: 166, a2: 176, anim: { up: [0, 8, 0], dur: 3 } }, raised: true };
    case 'cook':
    case 'garden':
    case 'paint':
      return { l: L_DOWN, r: { a1: 26, a2: -30, anim: { fore: [0, -12, 0], dur: mood === 'cook' ? 1.2 : 2.2 } }, raised: false };
    case 'build':
      return { l: L_DOWN, r: { a1: 40, a2: 70, anim: { fore: [0, -50, 0], dur: 0.8 } }, raised: false };
    case 'play':
      return { l: L_DOWN, r: { a1: 22, a2: 34, anim: { up: [0, 14, 0], fore: [0, 20, 0], dur: 1.1 } }, raised: false };
    default:
      return { l: L_DOWN, r: L_DOWN, raised: false };
  }
}

/* ───────── limbs (two passes: outline, then fill) ───────── */

function Limb({ x, y, a, len1, len2, w, c, paw, motion, mirror }: { x: number; y: number; a: LimbPose; len1: number; len2: number; w: number; c: string; paw: ReactNode; motion: boolean; mirror: boolean }) {
  const pass = (line: boolean) => (
    <g transform={`translate(${x} ${y}) rotate(${-a.a1})`}>
      {motion && a.anim?.up && <Anim type="rotate" v={a.anim.up.map((v) => -v)} dur={a.anim.dur} begin={a.anim.begin} />}
      <path d={`M0 0 L0 ${len1}`} stroke={line ? ink(c) : c} strokeWidth={line ? w + 2 * LW : w} strokeLinecap="round" />
      <g transform={`translate(0 ${len1}) rotate(${-(a.a2 - a.a1)})`}>
        {motion && a.anim?.fore && <Anim type="rotate" v={a.anim.fore.map((v) => -v)} dur={a.anim.dur} begin={a.anim.begin} />}
        <path d={`M0 0 L0 ${len2}`} stroke={line ? ink(c) : c} strokeWidth={line ? w * 0.96 + 2 * LW : w * 0.96} strokeLinecap="round" />
        {!line && <g transform={`translate(0 ${len2})`}>{paw}</g>}
      </g>
    </g>
  );
  return (
    <g transform={mirror ? 'scale(-1 1)' : undefined}>
      {pass(true)}
      {pass(false)}
    </g>
  );
}

function Paw({ c, toes = true, w = 7.4 }: { c: string; toes?: boolean; w?: number }) {
  return (
    <g>
      {E(0, 1, w, w * 0.7, c)}
      {toes && Ln(`M-2.2 ${1 + w * 0.2} l0 ${w * 0.4} M2.2 ${1 + w * 0.2} l0 ${w * 0.4}`, 0.4, 't', 1.6)}
    </g>
  );
}

/* ───────── face ───────── */

function Face({ k, eyes, mouth, motion, ex = 10.5, ey = 2, light = false }: { k: CritterKind; eyes: Eyes; mouth: Mouth; motion: boolean; ex?: number; ey?: number; light?: boolean }) {
  const ink = light ? '#f4f1ea' : '#2b211d';
  const seed = seedOf(k);
  const eye = (x: number) => {
    if (eyes === 'happy') return <path key={x} d={`M${x - 3.6} ${ey + 1} q3.6 -4.6 7.2 0`} stroke={ink} strokeWidth={2.4} fill="none" strokeLinecap="round" />;
    if (eyes === 'closed') return <path key={x} d={`M${x - 3.6} ${ey} q3.6 3.6 7.2 0`} stroke={ink} strokeWidth={2.4} fill="none" strokeLinecap="round" />;
    const ry = eyes === 'down' ? 2.9 : eyes === 'soft' ? 2.2 : 3.6;
    const dy = eyes === 'down' ? 1.4 : 0;
    return (
      <g key={x} transform={`translate(${x} ${ey + dy})`}>
        <g>
          {motion && eyes === 'open' && <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.1;1 1" keyTimes="0;0.94;0.96;1" dur={`${4.4 + (seed % 9) / 5}s`} begin={`${-(seed % 41) / 10}s`} repeatCount="indefinite" />}
          <ellipse cx={0} cy={0} rx={2.9} ry={ry} fill={ink} />
          {eyes === 'open' && !light && <circle cx={0.9} cy={-1.3} r={0.9} fill="#fff" opacity={0.85} />}
        </g>
        {eyes === 'soft' && <path d={`M-3.8 ${-ry - 0.4} q3.8 -1.2 7.6 0`} stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />}
      </g>
    );
  };
  const my = ey + 9;
  let m: ReactNode = null;
  if (mouth === 'w') m = <path d={`M-3.6 ${my} q1.8 2.4 3.6 0 q1.8 2.4 3.6 0`} stroke={LINE} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  else if (mouth === 'smile') m = <path d={`M-3.4 ${my} q3.4 3.6 6.8 0`} stroke={LINE} strokeWidth={1.9} fill="none" strokeLinecap="round" />;
  else if (mouth === 'open') m = <path d={`M-3.6 ${my - 0.4} q3.6 1 7.2 0 q-1 4.6 -3.6 4.6 q-2.6 0 -3.6 -4.6Z`} fill="#7a463c" stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />;
  else if (mouth === 'o') m = <ellipse cx={0} cy={my + 1} rx={2.4} ry={3} fill="#7a463c" stroke={LINE} strokeWidth={1.4} />;
  else if (mouth === 'munch')
    m = (
      <ellipse cx={0} cy={my + 0.6} rx={2.6} ry={1.6} fill="#7a463c" stroke={LINE} strokeWidth={1.2}>
        {motion && <animate attributeName="ry" values="1.6;0.4;1.6" dur="0.55s" repeatCount="indefinite" />}
      </ellipse>
    );
  const beak = k === 'duckling' || k === 'penguin' || k === 'frog';
  return (
    <g>
      {eye(-ex)}
      {eye(ex)}
      {!beak && <Nose k={k} y={ey + 5.6} />}
      {!beak && m}
      <ellipse cx={-ex - 4} cy={ey + 6} rx={4.6} ry={2.4} fill={CHEEK} opacity={0.24} />
      <ellipse cx={ex + 4} cy={ey + 6} rx={4.6} ry={2.4} fill={CHEEK} opacity={0.24} />
    </g>
  );
}

function Nose({ k, y }: { k: CritterKind; y: number }) {
  if (k === 'capybara') return null;
  const c = k === 'cat' || k === 'bunny' || k === 'hamster' ? '#b9776c' : k === 'llama' ? '#8a6656' : '#3a302c';
  const big = k === 'dog' || k === 'bear' || k === 'panda' || k === 'fox';
  return big ? (
    <path d={`M-3.4 ${y - 1.8} q3.4 -1 6.8 0 q-0.8 3.2 -3.4 3.6 q-2.6 -0.4 -3.4 -3.6Z`} fill={c} stroke={LINE} strokeWidth={1.2} strokeLinejoin="round" />
  ) : (
    <path d={`M-2 ${y - 1.2} h4 l-2 2.4Z`} fill={c} stroke={LINE} strokeWidth={1} strokeLinejoin="round" />
  );
}

/* ───────── heads (centred on 0,0) ───────── */

function Ears({ k, s, motion, back }: { k: CritterKind; s: Spec; motion: boolean; back: boolean }) {
  const { hw, hh } = s;
  const twitch = (child: ReactNode, x: number, y: number, side: number) => (
    <g key={side} transform={`translate(${x} ${y})`}>
      {motion && side > 0 && <Anim type="rotate" v={[0, 0, 12, 0, 0]} kt={[0, 0.86, 0.9, 0.95, 1]} dur={5.6} begin={-(seedOf(k) % 30) / 10} />}
      {child}
    </g>
  );
  const mark = s.mark ?? s.base;
  switch (s.ears) {
    case 'cat':
    case 'fox': {
      if (!back) return null;
      const big = s.ears === 'fox' ? 1.22 : 1;
      return (
        <g>
          {[-1, 1].map((side) =>
            twitch(
              <g transform={`scale(${side} 1) rotate(14)`}>
                {F(sm([[-9 * big, 4, 1], [-2 * big, -17 * big, 1], [9 * big, 4, 1]], true, 0.12), s.base)}
                {F(sm([[-5 * big, 2, 1], [-1.6 * big, -11 * big, 1], [5 * big, 2, 1]], true, 0.12), s.inner!, { sw: 0 })}
                {s.ears === 'fox' && F(sm([[-4.4 * big, -6 * big, 1], [-2 * big, -17 * big, 1], [1.2 * big, -6.6 * big, 1]], true, 0.12), s.mark!, { sw: 0 })}
              </g>,
              side * hw * 0.62,
              -hh * 0.72,
              side,
            ),
          )}
        </g>
      );
    }
    case 'bunny': {
      if (!back) return null;
      return (
        <g>
          {[-1, 1].map((side) =>
            twitch(
              <g transform={`rotate(${side * 8 + (side > 0 ? 18 : 0)})`}>
                {F(sm([[-6, 2], [-7.4, -22], [0, -40], [7.4, -22], [6, 2]]), s.base)}
                {F(sm([[-3, 0], [-3.8, -20], [0, -33], [3.8, -20], [3, 0]]), s.inner!, { sw: 0 })}
              </g>,
              side * 9,
              -hh * 0.8,
              side,
            ),
          )}
        </g>
      );
    }
    case 'bear':
    case 'hamster': {
      if (!back) return null;
      const r = s.ears === 'hamster' ? 6.6 : 8.4;
      return (
        <g>
          {[-1, 1].map((side) =>
            twitch(
              <g>
                {E(0, 0, r, r, mark)}
                {s.ears === 'hamster' || k === 'bear' ? <ellipse cx={0} cy={0.8} rx={r * 0.55} ry={r * 0.55} fill={s.inner ?? dark(mark, 0.1)} /> : null}
              </g>,
              side * hw * 0.72,
              -hh * 0.74,
              side,
            ),
          )}
        </g>
      );
    }
    case 'capy':
      if (!back) return null;
      return <g>{[-1, 1].map((side) => twitch(E(0, 0, 4.6, 3.8, dark(s.base, 0.08)), side * hw * 0.7, -hh * 0.82, side))}</g>;
    case 'dog': {
      if (back) return null;
      return (
        <g>
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${side * hw * 0.84} ${-hh * 0.42}) scale(${side} 1)`}>
              {motion && <Anim type="rotate" v={[0, 6, 0]} dur={3.2} begin={side * 0.4} />}
              {F(sm([[-2, -4], [6, -4], [9, 8], [7, 20], [1, 22], [-3, 12]]), s.mark!)}
            </g>
          ))}
        </g>
      );
    }
    case 'llama': {
      if (!back) return null;
      return (
        <g>
          {[-1, 1].map((side) =>
            twitch(
              <g transform={`rotate(${side * 24})`}>
                {F(sm([[-3.6, 2], [-4.2, -10], [0, -19], [4.2, -10], [3.6, 2]]), s.base)}
                {F(sm([[-1.6, 0], [-2, -9], [0, -14], [2, -9], [1.6, 0]]), s.inner!, { sw: 0 })}
              </g>,
              side * hw * 0.7,
              -hh * 0.72,
              side,
            ),
          )}
        </g>
      );
    }
    default:
      return null;
  }
}

function HeadShape({ k, s }: { k: CritterKind; s: Spec }) {
  const { hw, hh } = s;
  switch (k) {
    case 'cat':
      // cheek fluff gives the cat its wider jaw
      return F(sm([[-hw, -2], [-hw * 0.82, -hh * 0.72], [0, -hh], [hw * 0.82, -hh * 0.72], [hw, -2], [hw + 2.6, 7, 1], [hw * 0.72, 12], [0, hh * 0.86], [-hw * 0.72, 12], [-hw - 2.6, 7, 1]]), s.base);
    case 'fox':
      return F(sm([[-hw, -3], [-hw * 0.8, -hh * 0.78], [0, -hh], [hw * 0.8, -hh * 0.78], [hw, -3], [hw + 4, 8, 1], [hw * 0.5, 13], [0, hh * 0.96, 1], [-hw * 0.5, 13], [-hw - 4, 8, 1]]), s.base);
    case 'capybara':
      return F(sm([[-hw, -hh * 0.2], [-hw * 0.86, -hh * 0.9], [0, -hh], [hw * 0.86, -hh * 0.9], [hw, -hh * 0.2], [hw * 0.98, hh * 0.6], [hw * 0.7, hh], [-hw * 0.7, hh], [-hw * 0.98, hh * 0.6]]), s.base);
    case 'hamster':
      return F(sm([[-hw, 0], [-hw * 0.84, -hh * 0.74], [0, -hh], [hw * 0.84, -hh * 0.74], [hw, 0], [hw + 2, 9], [hw * 0.6, hh * 0.82], [0, hh * 0.9], [-hw * 0.6, hh * 0.82], [-hw - 2, 9]]), s.base);
    case 'llama':
      return F(sm([[-hw, -hh * 0.3], [-hw * 0.8, -hh * 0.9], [0, -hh], [hw * 0.8, -hh * 0.9], [hw, -hh * 0.3], [hw * 0.92, hh * 0.5], [hw * 0.62, hh], [-hw * 0.62, hh], [-hw * 0.92, hh * 0.5]]), s.base);
    default:
      return E(0, 0, hw, hh, s.base);
  }
}

function HeadMarks({ k, s }: { k: CritterKind; s: Spec }) {
  const { hw, hh } = s;
  switch (k) {
    case 'cat':
      return (
        <g>
          {F(sm([[-8, 7], [-4, 2.6], [0, 4], [4, 2.6], [8, 7], [6, 13], [0, 15.4], [-6, 13]]), s.muzzle!, { sw: 0 })}
          {Ln('M0 -19 l0 6 M-5 -18 l1 5 M5 -18 l-1 5', 0.45, 'st', 2, dark(s.base, 0.35))}
          {Ln(`M${-hw + 3} 6 l-8 -1 M${-hw + 3} 9.6 l-7.6 2 M${hw - 3} 6 l8 -1 M${hw - 3} 9.6 l7.6 2`, 0.4, 'wh', 1.2)}
        </g>
      );
    case 'fox':
      return F(sm([[-hw - 3, 6, 1], [-hw * 0.5, 2], [-4, 4.4], [0, 3], [4, 4.4], [hw * 0.5, 2], [hw + 3, 6, 1], [hw * 0.5, 13], [0, hh * 0.96, 1], [-hw * 0.5, 13]]), s.muzzle!, { sw: 0 });
    case 'dog':
    case 'bear':
      return F(sm([[-9, 6], [-6, 2], [0, 1], [6, 2], [9, 6], [7.6, 12.4], [0, 15], [-7.6, 12.4]]), s.muzzle!, { sw: 1.6 });
    case 'hamster':
      return F(sm([[-10, 4], [0, 1], [10, 4], [12, 11], [0, hh * 0.9], [-12, 11]]), s.muzzle!, { sw: 0 });
    case 'panda':
      return (
        <g>
          {[-1, 1].map((side) => (
            <ellipse key={side} cx={side * 10.4} cy={2.2} rx={6.4} ry={8.4} transform={`rotate(${side * -26} ${side * 10.4} 2.2)`} fill={s.mark} />
          ))}
        </g>
      );
    case 'capybara':
      return (
        <g>
          {F(sm([[-hw * 0.78, 4], [0, 2], [hw * 0.78, 4], [hw * 0.72, hh * 0.98], [-hw * 0.72, hh * 0.98]]), s.muzzle!, { sw: 1.6 })}
          <ellipse cx={-5} cy={9} rx={1.8} ry={1.2} fill="#3a2e28" />
          <ellipse cx={5} cy={9} rx={1.8} ry={1.2} fill="#3a2e28" />
          {Ln(`M-4 ${hh * 0.74} q4 2 8 0`, 0.6, 'm', 1.8)}
        </g>
      );
    case 'llama':
      return F(sm([[-hw * 0.72, 3], [0, 1.4], [hw * 0.72, 3], [hw * 0.62, hh], [-hw * 0.62, hh]]), s.belly, { sw: 1.4 });
    default:
      return null;
  }
}

function HeadTop({ k, s }: { k: CritterKind; s: Spec }) {
  if (k === 'capybara')
    return (
      <g transform={`translate(4 ${-s.hh - 4})`}>
        {E(0, 0, 6.4, 5.8, '#e2b15a')}
        {F('M0 -5.8 C1 -9 4 -10 6.4 -9 C5 -6.6 3 -5.8 0 -5.8Z', '#8fa684', { sw: 1.6 })}
      </g>
    );
  if (k === 'llama') return <g>{F(sm(bumpy(0, -s.hh - 1, 11, 6.4, 10, 0.1)), s.base, { sw: 3 })}</g>;
  if (k === 'panda')
    return (
      <g transform={`translate(1 ${-s.hh + 1})`}>
        {Ln('M0 0 q-0.6 -5 1 -9', 1, 'st', 2.2, '#6f8c62')}
        {F('M1 -8 C-3 -12 -9 -11 -11 -8 C-7 -5 -2 -6 1 -8Z', '#93ab83', { sw: 1.8 })}
        {F('M1 -9 C4 -14 10 -14 12 -11 C9 -7 4 -7 1 -9Z', '#93ab83', { sw: 1.8 })}
      </g>
    );
  if (k === 'duckling') return <g>{Ln(`M-1 ${-s.hh + 1} q-2 -6 2 -9 M2 ${-s.hh + 1} q2 -5 5 -6`, 1, 'tuft', 2.6, dark(s.base, 0.3))}</g>;
  return null;
}

function Head({ k, s, eyes, mouth, motion, accessory }: { k: CritterKind; s: Spec; eyes: Eyes; mouth: Mouth; motion: boolean; accessory?: string }) {
  return (
    <g>
      <Ears k={k} s={s} motion={motion} back />
      <HeadShape k={k} s={s} />
      {/* one cel shadow down the right of the face */}
      <path d={sm([[s.hw * 0.45, -s.hh * 0.9], [s.hw * 0.95, -s.hh * 0.3], [s.hw, s.hh * 0.2], [s.hw * 0.6, s.hh * 0.85], [s.hw * 0.68, s.hh * 0.2], [s.hw * 0.72, -s.hh * 0.4]])} fill={SHADE_C} opacity={SHADE * 0.8} />
      <HeadMarks k={k} s={s} />
      <Face k={k} eyes={eyes} mouth={mouth} motion={motion} light={k === 'panda'} ex={k === 'llama' ? 7 : k === 'capybara' ? 12 : 10.5} ey={k === 'capybara' ? -5 : k === 'llama' ? -2 : 2} />
      <Ears k={k} s={s} motion={motion} back={false} />
      <HeadTop k={k} s={s} />
      <HeadAccessory k={k} s={s} accessory={accessory} />
    </g>
  );
}

function HeadAccessory({ k, s, accessory }: { k: CritterKind; s: Spec; accessory?: string }) {
  if (accessory === 'bow') {
    const x = k === 'bunny' || k === 'llama' ? -s.hw * 0.6 : s.hw * 0.62;
    return (
      <g transform={`translate(${x} ${-s.hh * 0.72}) rotate(-12)`}>
        {F('M0 0 L-8 -5 Q-10 0 -8 5 Z', '#c7978f', { sw: 2 })}
        {F('M0 0 L8 -5 Q10 0 8 5 Z', '#c7978f', { sw: 2 })}
        <circle r={2.4} fill="#a87a73" stroke={LINE} strokeWidth={1.6} />
      </g>
    );
  }
  if (accessory === 'hat') {
    return (
      <g transform={`translate(-1 ${-s.hh * 0.86}) rotate(-6)`}>
        {F(sm([[-s.hw * 0.95, 1], [0, -2], [s.hw * 0.95, 1], [0, 4.6]]), '#d9c49a')}
        {F(sm([[-s.hw * 0.56, 0, 1], [-s.hw * 0.5, -10], [0, -13], [s.hw * 0.5, -10], [s.hw * 0.56, 0, 1]]), '#e4d2aa')}
        {F(sm([[-s.hw * 0.56, -3, 1], [s.hw * 0.56, -3, 1], [s.hw * 0.56, 0, 1], [-s.hw * 0.56, 0, 1]]), '#b98a7a', { sw: 1.8 })}
      </g>
    );
  }
  return null;
}

function Scarf({ y, w }: { y: number; w: number }) {
  const c = '#b98a7a';
  return (
    <g transform={`translate(0 ${y})`}>
      {F(sm([[-w, -3], [0, 1.6], [w, -3], [w + 0.6, 3], [0, 7], [-w - 0.6, 3]]), c)}
      {F(sm([[3, 3, 1], [9, 2.6, 1], [10, 16, 1], [4, 16.4, 1]]), dark(c, 0.06), { sw: 2.6 })}
    </g>
  );
}

/* ───────── held props (pet units, held at the chest) ───────── */

function Prop({ mood, s }: { mood: CritterMood; s: Spec }) {
  switch (mood) {
    case 'focus':
    case 'read':
      return (
        <g transform="translate(0 -38)">
          {F(sm([[-13, -1, 1], [0, 1.4, 1], [13, -1, 1], [13, 11, 1], [0, 13, 1], [-13, 11, 1]]), mood === 'read' ? '#f1eadc' : '#eef0e6', { sw: 2.6 })}
          {Ln('M0 1.4 L0 13', 0.6, 'sp', 1.8)}
          {Ln('M-10 4 h7 M-10 7 h7 M3 4.6 h7 M3 7.6 h7', 0.28, 'ln', 1.4)}
        </g>
      );
    case 'break':
      return (
        <g transform="translate(0 -36)">
          {F(sm([[-6, -6, 1], [6, -6, 1], [5.4, 6, 1], [-5.4, 6, 1]]), '#e9e0d1', { sw: 2.6 })}
          {Ln('M6 -3 q4.4 1 0 6', 0.9, 'h', 2.4)}
          {Ln('M-2 -10 q-2 -3 0 -6 M2 -11 q2 -3 0 -6', 0.3, 'st', 1.6)}
        </g>
      );
    case 'eat':
      return (
        <g transform="translate(0 -40)">
          <Snack kind={s.snack} />
        </g>
      );
    case 'play':
      return (
        <g transform="translate(34 -8)">
          {E(0, 0, 7.4, 7.4, '#c9a19b', 'b', 2.6)}
          {Ln('M-7 0 q7 -4 14 0 M0 -7 q-3 7 0 14', 0.4, 'sm', 1.6)}
        </g>
      );
    case 'cook':
      return (
        <g transform="translate(-24 0)">
          {F(sm([[-11, -13, 1], [11, -13, 1], [9, 0, 1], [-9, 0, 1]]), '#8b908b', { sw: 2.8 })}
          {Ln('M-6 -17 q-2 -3 0 -6 M2 -18 q2 -3 0 -6', 0.3, 'st', 1.6)}
        </g>
      );
    case 'garden':
      return (
        <g transform="translate(-26 0)">
          {F(sm([[-7, -9, 1], [7, -9, 1], [5.4, 0, 1], [-5.4, 0, 1]]), '#c08b6e', { sw: 2.6 })}
          {Ln('M0 -9 v-7', 0.9, 's', 2, '#6f8c62')}
          {F('M0 -15 C-5 -19 -9 -17 -9 -15 C-6 -13 -3 -13 0 -15Z', '#93ab83', { sw: 1.6 })}
          {F('M0 -16 C4 -21 9 -19 9 -17 C6 -14 3 -14 0 -16Z', '#93ab83', { sw: 1.6 })}
        </g>
      );
    case 'paint':
      return (
        <g transform="translate(-27 0)">
          {Ln('M-7 0 L-2 -28 M7 0 L2 -28', 0.9, 'e', 2.6)}
          {F(sm([[-10, -30, 1], [10, -30, 1], [10, -14, 1], [-10, -14, 1]]), '#f4efe4', { sw: 2.6 })}
          <path d="M-7 -20 q4 -5 7 -2 q3 3 6 -2" stroke="#9fb39a" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

function Snack({ kind }: { kind: Spec['snack'] }) {
  switch (kind) {
    case 'carrot':
      return (
        <g transform="rotate(-30)">
          {F(sm([[-3.4, -8, 1], [3.4, -8, 1], [0, 9, 1]]), '#d4925c', { sw: 2.2 })}
          {Ln('M-2 -8 l-2 -5 M0 -8 l0 -6 M2 -8 l2 -5', 0.9, 'lv', 2, '#6f8c62')}
        </g>
      );
    case 'bamboo':
      return (
        <g transform="rotate(-20)">
          {F(sm([[-2.6, -12, 1], [2.6, -12, 1], [2.6, 12, 1], [-2.6, 12, 1]]), '#a9bf86', { sw: 2.2 })}
          {Ln('M-2.6 -3 h5.2 M-2.6 6 h5.2', 0.6, 'j', 1.6)}
        </g>
      );
    case 'leaf':
      return F('M0 8 C-9 2 -8 -8 0 -10 C8 -8 9 2 0 8Z', '#93ab83', { sw: 2.2 });
    case 'seed':
      return F(sm([[0, -6], [4, 0], [0, 7], [-4, 0]]), '#cdb48f', { sw: 2.2 });
    case 'berry':
      return (
        <g>
          {E(0, 1, 5.6, 5.6, '#b77c86', 'b', 2.2)}
          {Ln('M0 -4 l-2 -3 M0 -4 l2 -3', 0.9, 'st', 1.8, '#6f8c62')}
        </g>
      );
    default:
      return (
        <g>
          {E(0, 0, 7.4, 7.4, '#c9a27a', 'c', 2.4)}
          <circle cx={-2.4} cy={-1.6} r={1.2} fill="#6a4a3a" />
          <circle cx={2.4} cy={1.8} r={1.2} fill="#6a4a3a" />
        </g>
      );
  }
}

/* ───────── tails ───────── */

function TailBehind({ s, wag, motion, y = -10 }: { s: Spec; wag: boolean; motion: boolean; y?: number }) {
  if (s.tail === 'none' || s.tail === 'fox') return null;
  const anim = motion && <Anim type="rotate" v={wag ? [-14, 14, -14] : [-5, 6, -5]} dur={wag ? 0.5 : 3.4} />;
  if (s.tail === 'cat') {
    const d = 'M0 0 C14 -2 24 -12 22 -28 C21 -36 26 -40 30 -36';
    return (
      <g transform={`translate(18 ${y})`}>
        {anim}
        <path d={d} stroke={ink(s.base)} strokeWidth={8 + 2 * LW} fill="none" strokeLinecap="round" />
        <path d={d} stroke={s.base} strokeWidth={8} fill="none" strokeLinecap="round" />
        <path d="M24.5 -30 C24 -35 27 -38.5 30 -36" stroke={dark(s.base, 0.3)} strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.6} />
      </g>
    );
  }
  // dog: a short upturned wagging tail
  const d = 'M0 0 C8 -4 14 -12 14 -22';
  return (
    <g transform={`translate(20 ${y})`}>
      {anim}
      <path d={d} stroke={ink(s.base)} strokeWidth={8 + 2 * LW} fill="none" strokeLinecap="round" />
      <path d={d} stroke={s.base} strokeWidth={8} fill="none" strokeLinecap="round" />
    </g>
  );
}

function FoxTail({ s, motion, wag }: { s: Spec; motion: boolean; wag: boolean }) {
  return (
    <g transform="translate(26 -6)">
      {motion && <Anim type="rotate" v={wag ? [-6, 6, -6] : [-2, 3, -2]} dur={wag ? 0.7 : 3.6} />}
      {F(sm([[-8, 2], [4, -10], [18, -16], [30, -10], [32, 0], [22, 6], [6, 7]]), s.base)}
      {F(sm([[22, -12, 1], [30, -10], [32, 0], [26, 4, 1], [27, -4]]), s.belly, { sw: 0 })}
      {Sh(sm([[-6, 3], [10, 2], [24, 4], [22, 6], [6, 7]]), 1)}
    </g>
  );
}

/* ───────── forms ───────── */

interface FormProps {
  k: CritterKind;
  s: Spec;
  mood: CritterMood;
  motion: boolean;
  accessory?: string;
}

/** Mammals: seated on the haunches, front legs planted. */
function Sitting({ k, s, mood, motion, accessory }: FormProps) {
  const { eyes, mouth } = faceFor(mood);
  const limbs = limbsFor(mood);
  const wag = mood === 'happy' || mood === 'cheer' || mood === 'play' || mood === 'wave';
  const round = k === 'hamster' || k === 'bunny';
  const bw = k === 'capybara' ? 30 : round ? 29 : 25;
  const body = sm(
    sym([
      [-11, -60],
      [-bw + 6, -50],
      [-bw + 2, -36],
      [-bw - 1, -18],
      [-bw, -5],
      [-bw + 6, -0.5, 1],
    ]),
  );
  const legC = k === 'panda' || k === 'fox' ? s.mark! : s.base;
  const pawC = k === 'panda' || k === 'fox' ? s.mark! : k === 'dog' || k === 'cat' ? s.belly : s.base;
  const headY = k === 'hamster' ? -64 : k === 'capybara' ? -70 : -74;
  const legLen = k === 'hamster' ? 9 : 18;
  const head = (
    <g transform={`translate(0 ${headY})`}>
      {motion && mood === 'idle' && <Anim type="rotate" v={[0, -3, 0, 2.4, 0]} dur={7.2} begin={-(seedOf(k) % 50) / 10} />}
      {motion && (mood === 'focus' || mood === 'read') && <Anim type="translate" v={['0 0', '0 1.6', '0 0']} dur={3.6} />}
      {motion && mood === 'eat' && <Anim type="translate" v={['0 0', '0 2.4', '0 0']} dur={1.1} />}
      <Head k={k} s={s} eyes={eyes} mouth={mouth} motion={motion} accessory={accessory} />
    </g>
  );
  // Resting front legs plant lower and wider so the chest and belly show
  // between them; holding/raised poses keep the higher shoulder they need.
  const rest = !limbs.raised && !(mood === 'focus' || mood === 'read' || mood === 'eat' || mood === 'break');
  // a panda lounges: short, thick arms resting on its belly instead of propping it up
  const lounge = k === 'panda' && rest;
  const arm = (side: 'l' | 'r') =>
    lounge ? (
      <Limb key={side} x={14} y={-40} a={side === 'l' ? { a1: 22, a2: -42 } : { a1: 22, a2: -52, anim: motion ? { fore: [0, -6, 0], dur: 4.8 } : undefined }} len1={12} len2={10} w={10} c={legC} motion={motion} mirror={side === 'l'} paw={<Paw c={pawC} w={7} toes={false} />} />
    ) : (
    <Limb key={side} x={k === 'hamster' ? (rest ? 11 : 9.5) : rest ? 13 : 11} y={k === 'hamster' ? (rest ? -26 : -46) : rest ? -33 : -42} a={side === 'l' ? limbs.l : limbs.r} len1={rest ? (k === 'hamster' ? 9 : 13.5) : legLen} len2={rest ? (k === 'hamster' ? 8.5 : 12.5) : legLen - 1} w={k === 'hamster' ? 7.4 : 8.2} c={legC} motion={motion} mirror={side === 'l'} paw={<Paw c={pawC} w={k === 'hamster' ? 5 : 6.4} toes={k !== 'hamster'} />} />
  );
  const holdsSmall = k === 'hamster' && (mood === 'focus' || mood === 'read' || mood === 'eat' || mood === 'break');
  const holding = mood === 'focus' || mood === 'read' || mood === 'eat' || mood === 'break';
  const prop = (
    <g transform={holdsSmall ? 'translate(0 8) scale(0.72)' : undefined}>
      <Prop mood={mood} s={s} />
    </g>
  );
  return (
    <g>
      <TailBehind s={s} wag={wag} motion={motion} />
      {F(body, s.base)}
      {F(sm([[-13, -54], [0, -58], [13, -54], [16, -32], [12, -8], [0, -4], [-12, -8], [-16, -32]]), s.belly, { sw: 0 })}
      {Sh(sm([[10, -56], [bw - 6, -50], [bw - 2, -36], [bw + 1, -18], [bw, -5], [bw - 6, -0.5, 1], [14, -2, 1], [15, -30]]), 1)}
      {k === 'panda' && [-1, 1].map((side) => F(sm([[side * (bw - 2), -44], [side * 13, -58], [side * 7, -57], [side * 9, -44], [side * 12, -34, 1], [side * (bw - 4), -34, 1]]), s.mark!, { k: `pb${side}` }))}
      {/* haunches */}
      {[-1, 1].map((side) => (
        <g key={side}>
          {E(side * (bw - 4), -15, 12.6, 15, k === 'panda' ? s.mark! : s.base)}
          {side > 0 && <ellipse cx={bw - 1} cy={-13} rx={7} ry={11} fill={SHADE_C} opacity={SHADE} />}
          {E(side * (bw - 0.5), -4.6, 7.4, 4.4, k === 'panda' ? s.mark! : pawC)}
        </g>
      ))}
      {s.tail === 'fox' && <FoxTail s={s} motion={motion} wag={wag} />}
      {accessory === 'scarf' && <Scarf y={-54} w={18} />}
      {!limbs.raised && head}
      {!holding && prop}
      {arm('l')}
      {arm('r')}
      {holding && prop}
      {/* paws curl over what they hold */}
      {holding && k !== 'hamster' && [-1, 1].map((side) => E(side * (mood === 'break' ? 7.6 : mood === 'eat' ? 6.4 : 11), mood === 'break' ? -31 : mood === 'eat' ? -35 : -27.5, 5.4, 4.2, pawC, `hp${side}`, 3))}
      {limbs.raised && head}
    </g>
  );
}

/** Mammals lying down to sleep: a loaf, head resting on the front paws, tail wrapped round. */
function Lying({ k, s, motion, accessory }: FormProps) {
  const pawC = k === 'panda' || k === 'fox' ? s.mark! : k === 'dog' || k === 'cat' ? s.belly : s.base;
  return (
    <g>
      <g>
        {motion && <Anim type="scale" v={['1 1', '1.015 1.04', '1 1']} dur={5} />}
        {F(sm([[-40, -10], [-34, -26], [-14, -34], [14, -34], [34, -26], [40, -10], [36, -0.5, 1], [-36, -0.5, 1]]), s.base)}
        {Sh(sm([[10, -33], [34, -26], [40, -10], [36, -0.5, 1], [16, -0.5, 1], [22, -18]]), 1)}
        {[-1, 1].map((side) => E(side * 31, -12, 11, 11, k === 'panda' ? s.mark! : s.base, side))}
      </g>
      {s.tail !== 'none' && (
        <g>
          <path d="M36 -4 C30 3 -6 4 -22 1" stroke={ink(s.base)} strokeWidth={(s.tail === 'fox' ? 12 : 8) + 2 * LW} fill="none" strokeLinecap="round" />
          <path d="M36 -4 C30 3 -6 4 -22 1" stroke={s.base} strokeWidth={s.tail === 'fox' ? 12 : 8} fill="none" strokeLinecap="round" />
          {s.tail === 'fox' && <path d="M-12 2.6 L-22 1" stroke={s.belly} strokeWidth={12} strokeLinecap="round" />}
        </g>
      )}
      {E(-10, -6, 8.6, 5.6, pawC, 'pl')}
      {E(10, -6, 8.6, 5.6, pawC, 'pr')}
      <g transform="translate(0 -26) rotate(-6)">
        {motion && <Anim type="translate" v={['0 0', '0 0.8', '0 0']} dur={5} />}
        <Head k={k} s={s} eyes="closed" mouth="none" motion={motion} accessory={accessory} />
      </g>
    </g>
  );
}

/** Mammals walking: body in profile (heading right), face turned to the viewer,
 *  diagonal leg pairs swinging from the hip with the lifting foot clearing the
 *  ground, a body bob on each footfall and the tail trailing behind. */
function Walking({ k, s, motion, accessory }: FormProps) {
  const legC = k === 'panda' || k === 'fox' ? s.mark! : s.base;
  const T = 0.72;
  const leg = (x: number, near: boolean, phase: 0 | 1) => {
    const c = near ? legC : dark(legC, 0.14);
    const pc = dark(c, 0.06);
    const swing = phase ? [16, -16, 16] : [-16, 16, -16];
    const lift = phase ? ['0 0', '0 -3.4', '0 0', '0 0', '0 0'] : ['0 0', '0 0', '0 0', '0 -3.4', '0 0'];
    return (
      <g key={`${x}${near}`} transform={`translate(${x} -27)`}>
        {motion && <Anim type="translate" v={lift} kt={[0, 0.25, 0.5, 0.75, 1]} dur={T} />}
        <g>
          {motion && <Anim type="rotate" v={swing} dur={T} />}
          <path d="M0 0 L0 20" stroke={ink(c)} strokeWidth={9 + 2 * LW} strokeLinecap="round" />
          <path d="M0 0 L0 20" stroke={c} strokeWidth={9} strokeLinecap="round" />
          <g transform="translate(1.5 21)">
            {F(sm([[-5, 3, 1], [-5, -2], [0, -4], [6, -2], [7, 3, 1]]), pc, { sw: 2.8 })}
            {Ln('M1.5 0.6 l0 2.2 M4.2 0.6 l0 2.2', 0.35, 't', 1.4)}
          </g>
        </g>
      </g>
    );
  };
  const body = sm([[-31, -31], [-25, -43], [-6, -46], [14, -44], [27, -36], [26, -24], [12, -19], [-10, -19], [-27, -21]]);
  return (
    <g>
      {E(-1, -1, 30, 4, 'rgba(59,47,41,.12)', 'shadow', 0)}
      {leg(-14, false, 0)}
      {leg(18, false, 1)}
      {leg(-20, true, 1)}
      {leg(12, true, 0)}
      <g>
        {motion && <Anim type="translate" v={['0 0', '0 -1.6', '0 0', '0 -1.6', '0 0']} dur={T} />}
        {s.tail === 'fox' ? (
          <g transform="translate(-6 -30) scale(-1 1) rotate(-8)"><FoxTail s={s} motion={motion} wag /></g>
        ) : (
          <g transform="translate(-12 0) scale(-1 1)"><TailBehind s={s} wag motion={motion} y={-36} /></g>
        )}
        {s.tail === 'none' && E(-31, -34, 6, 5.4, s.belly, 'puff')}
        {F(body, s.base)}
        {F(sm([[-22, -22], [-4, -27], [16, -26], [24, -24], [12, -19.5], [-10, -19.5]]), s.belly, { sw: 0 })}
        {k === 'panda' && F(sm([[8, -44], [20, -42], [26, -34], [24, -24], [10, -21], [6, -32]]), s.mark!, { sw: 0 })}
        {Sh(sm([[-30, -30], [-10, -24], [14, -24], [26, -26], [12, -19], [-10, -19], [-27, -21]]), 1)}
      </g>
      {accessory === 'scarf' && <g transform="translate(20 0)"><Scarf y={-46} w={13} /></g>}
      <g transform="translate(22 -58) scale(.9)">
        {motion && <Anim type="translate" v={['0 0', '0 1.4', '0 0', '0 1.4', '0 0']} dur={T} />}
        {motion && <Anim type="rotate" v={[-2, 2, -2]} dur={T * 2} />}
        <Head k={k} s={s} eyes="open" mouth="smile" motion={motion} accessory={accessory} />
      </g>
    </g>
  );
}

/** Birds: an upright egg on two feet with wing-flippers; walking is a waddle. */
function Bird({ k, s, mood, motion, accessory }: FormProps) {
  const { eyes, mouth } = faceFor(mood);
  const limbs = limbsFor(mood);
  const penguin = k === 'penguin';
  const sleeping = mood === 'sleep';
  const walking = mood === 'walk';
  const ry = penguin ? 36 : 28;
  const cy = penguin ? -38 : -32;
  const feet = (
    <g>
      {[-1, 1].map((side) => (
        <g key={side}>
          {motion && walking && <Anim type="translate" v={side < 0 ? ['0 0', '0 -3', '0 0', '0 0', '0 0'] : ['0 0', '0 0', '0 0', '0 -3', '0 0']} kt={[0, 0.25, 0.5, 0.75, 1]} dur={0.8} />}
          {F(sm([[side * 3, -4], [side * 15, -3.4], [side * 16, -0.4, 1], [side * 2, -0.4, 1]]), s.mark!, { sw: 2.8 })}
        </g>
      ))}
    </g>
  );
  const wing = (side: 'l' | 'r') => (
    <Limb key={side} x={penguin ? 23 : 19} y={penguin ? -36 : -42} a={side === 'l' ? limbs.l : limbs.r} len1={penguin ? 10 : 10} len2={penguin ? 10 : 9} w={penguin ? 7.4 : 8} c={dark(s.base, 0.06)} motion={motion} mirror={side === 'l'} paw={<g />} />
  );
  return (
    <g>
      {feet}
      <g>
        {motion && walking && <Anim type="rotate" v={[-6, 6, -6]} dur={0.8} />}
        {motion && !walking && <Anim type="translate" v={['0 0', '0 -0.8', '0 0']} dur={sleeping ? 5 : 3.6} />}
        {mood === 'cheer' && motion && <Anim type="translate" v={['0 0', '0 -7', '0 0', '0 0']} kt={[0, 0.35, 0.7, 1]} dur={0.8} />}
        {E(0, cy, 26, ry, s.base, 'body')}
        {penguin ? F(sm([[-15, cy - 18], [0, cy - 24], [15, cy - 18], [19, cy + 8], [12, cy + ry - 4], [0, cy + ry - 1], [-12, cy + ry - 4], [-19, cy + 8]]), s.belly, { sw: 0 }) : E(0, cy + 8, 17, 18, s.belly, 'belly', 0)}
        <path d={sm([[12, cy - ry + 6], [24, cy - 10], [24, cy + 12], [14, cy + ry - 4], [18, cy + 4]])} fill={SHADE_C} opacity={SHADE} />
        <Prop mood={mood} s={s} />
        {wing('l')}
        {wing('r')}
        <g transform={`translate(0 ${penguin ? cy - 14 : -62})`}>
          {motion && sleeping && <Anim type="rotate" v={[8, 10, 8]} dur={5} />}
          {!penguin && E(0, 0, s.hw, s.hh, s.base, 'head')}
          {penguin && F(sm([[-15, 4], [-10, -6], [-4, -3], [0, -6], [4, -3], [10, -6], [15, 4], [10, 13], [0, 15], [-10, 13]]), s.belly, { sw: 0 })}
          {!penguin && <path d={sm([[s.hw * 0.4, -s.hh * 0.9], [s.hw, -2], [s.hw * 0.5, s.hh * 0.9], [s.hw * 0.7, 0]])} fill={SHADE_C} opacity={SHADE * 0.8} />}
          <Face k={k} eyes={sleeping ? 'closed' : eyes} mouth={mouth} motion={motion} ex={penguin ? 7.4 : 8} ey={penguin ? 1 : 0} />
          <g transform="translate(0 6)">
            {F(sm(penguin ? [[-4, 0], [0, -1.4], [4, 0], [0, 4.4, 1]] : [[-7, 0], [0, -2.6], [7, 0], [5, 3.4], [0, 4.4], [-5, 3.4]]), s.mark!, { sw: 2 })}
            {(mouth === 'open' || mouth === 'o') && !penguin && Ln('M-6 1.4 q6 2.4 12 0', 0.6, 'b', 1.4)}
          </g>
          <HeadTop k={k} s={s} />
          <HeadAccessory k={k} s={s} accessory={accessory} />
        </g>
        {accessory === 'scarf' && <Scarf y={penguin ? -58 : -46} w={16} />}
      </g>
    </g>
  );
}

/** The frog: a squat body, folded hind legs, eyes on top; it hops instead of walking. */
function Frog({ k, s, mood, motion, accessory }: FormProps) {
  const { eyes, mouth } = faceFor(mood);
  const limbs = limbsFor(mood);
  const hop = mood === 'walk' || mood === 'cheer';
  return (
    <g>
      {[-1, 1].map((side) => (
        <g key={side}>
          {E(side * 26, -11, 13, 10, s.base)}
          {F(sm([[side * 22, -4], [side * 40, -4], [side * 43, -0.4, 1], [side * 20, -0.4, 1]]), s.base, { sw: 3 })}
        </g>
      ))}
      <g>
        {motion && hop && <Anim type="translate" v={['0 0', '0 -9', '0 0', '0 0']} kt={[0, 0.35, 0.7, 1]} dur={0.9} />}
        {motion && !hop && <Anim type="scale" v={['1 1', '1.02 0.98', '1 1']} dur={mood === 'sleep' ? 5 : 3.2} />}
        {E(0, -22, 30, 21, s.base, 'b')}
        {E(0, -16, 18, 13, s.belly, 'bl', 0)}
        <path d={sm([[14, -40], [30, -24], [26, -6], [18, -4], [22, -22]])} fill={SHADE_C} opacity={SHADE} />
        <Prop mood={mood} s={s} />
        {[-1, 1].map((side) => (
          <Limb key={side} x={13} y={-20} a={side < 0 ? limbs.l : limbs.r} len1={9} len2={10} w={8} c={s.base} motion={motion} mirror={side < 0} paw={<Paw c={s.base} w={5.4} />} />
        ))}
        <g transform="translate(0 -40)">
          {[-1, 1].map((side) => E(side * 13, -6, 9.4, 9, s.base, `e${side}`))}
          {E(0, 2, 28, 13, s.base, 'hd')}
          {[-1, 1].map((side) => (
            <ellipse key={side} cx={side * 13} cy={-5} rx={6} ry={6} fill="#f4f1ea" />
          ))}
          <Face k={k} eyes={mood === 'sleep' ? 'closed' : eyes} mouth={mouth} motion={motion} ex={13} ey={-5} />
          {mouth !== 'open' ? Ln('M-12 6 q12 7 24 0', 0.8, 'm', 2.2) : <path d="M-10 5 q10 3 20 0 q-3 7 -10 7 q-7 0 -10 -7Z" fill="#7a463c" stroke={LINE} strokeWidth={1.6} />}
          <HeadAccessory k={k} s={{ ...s, hh: 18 }} accessory={accessory} />
        </g>
      </g>
    </g>
  );
}

/** The llama: kushed with its legs folded, long neck, topknot and its scarf. Stands up to walk. */
function LlamaForm({ k, s, mood, motion, accessory }: FormProps) {
  const { eyes, mouth } = faceFor(mood);
  const walking = mood === 'walk';
  const sleeping = mood === 'sleep';
  const lift = walking ? 18 : 0;
  const fleece = (cx: number, cy: number, rx: number, ry: number, n: number) => sm(bumpy(cx, cy, rx, ry, n, 0.05));
  return (
    <g>
      {walking &&
        [-1, 1].flatMap((side) =>
          [false, true].map((front) => {
            const x = side * (front ? 11 : 20);
            const c = front ? s.base : dark(s.base, 0.1);
            const first = (side < 0) === front;
            return (
              <g key={`${side}${front}`}>
                {motion && <Anim type="translate" v={first ? ['0 0', '0 -4', '0 0', '0 0', '0 0'] : ['0 0', '0 0', '0 0', '0 -4', '0 0']} kt={[0, 0.25, 0.5, 0.75, 1]} dur={0.9} />}
                <path d={`M${x} -24 L${x} -4`} stroke={ink(c)} strokeWidth={8 + 2 * LW} strokeLinecap="round" />
                <path d={`M${x} -24 L${x} -4`} stroke={c} strokeWidth={8} strokeLinecap="round" />
                {E(x, -3, 5, 3.4, '#7c5d4c')}
              </g>
            );
          }),
        )}
      <g transform={`translate(0 ${-lift})`}>
        {motion && <Anim type="translate" v={['0 0', walking ? '0 -1.4' : '0 -0.7', '0 0']} dur={walking ? 0.45 : sleeping ? 5 : 3.8} />}
        {F(fleece(0, -22, 38, 21, 18), s.base)}
        <path d={sm([[14, -40], [36, -26], [34, -8], [14, -3], [22, -20]])} fill={SHADE_C} opacity={SHADE} />
        {!walking && [-1, 1].map((side) => E(side * 15, -3, 5.6, 3.6, '#7c5d4c', side))}
        <Prop mood={mood === 'focus' || mood === 'read' || mood === 'break' || mood === 'eat' || mood === 'play' ? mood : 'idle'} s={s} />
        <g transform={sleeping ? 'translate(-4 16) rotate(-8)' : undefined}>
          {F(sm([[-11, -34, 1], [-11.5, -52], [-9, -70], [7, -71], [11, -54], [12, -34, 1]]), s.base)}
          <path d={sm([[4, -70], [11, -54], [12, -36], [7, -36], [7, -54]])} fill={SHADE_C} opacity={SHADE * 0.8} />
          {F(fleece(0, -40, 11, 5, 10), s.base, { sw: 0 })}
          {(!accessory || accessory === 'none' || accessory === 'scarf') && <Scarf y={-44} w={12} />}
          <g transform="translate(0 -78)">
            {motion && mood === 'idle' && <Anim type="rotate" v={[0, -4, 0, 3, 0]} dur={7} />}
            {motion && (mood === 'wave' || mood === 'happy') && <Anim type="rotate" v={[0, -8, 0, 8, 0]} dur={1.6} />}
            <Head k={k} s={s} eyes={sleeping ? 'closed' : eyes} mouth={mouth} motion={motion} accessory={accessory === 'scarf' ? undefined : accessory} />
          </g>
        </g>
      </g>
    </g>
  );
}

function starPath(cx: number, cy: number, R: number, r: number) {
  const pts: P[] = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r : R;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)] as P;
  });
  return sm(pts, true, 0.12);
}

/** Star and cloud: little spirits that float, in the same line. */
function Floaty({ k, s, mood, motion, accessory }: FormProps) {
  const { eyes, mouth } = faceFor(mood);
  const cy = -46;
  return (
    <g>
      <g>
        {motion && <Anim type="translate" v={['0 0', '0 -4', '0 0']} dur={mood === 'sleep' ? 5 : 3.2} />}
        {k === 'star' ? (
          <>
            {F(starPath(0, cy, 34, 18), s.base)}
            <path d={starPath(4, cy + 4, 26, 13)} fill={SHADE_C} opacity={SHADE * 0.7} />
          </>
        ) : (
          <>
            {F(sm(bumpy(0, cy, 34, 24, 16, 0.12)), s.base)}
            <path d={sm([[-28, cy + 10], [0, cy + 16], [28, cy + 10], [22, cy + 22], [0, cy + 26], [-22, cy + 22]])} fill={SHADE_C} opacity={SHADE * 0.6} />
          </>
        )}
        <g transform={`translate(0 ${cy - 2})`}>
          <Face k={k} eyes={eyes} mouth={mouth} motion={motion} ex={9} ey={0} />
          <HeadAccessory k={k} s={{ ...s, hw: 20, hh: 26 }} accessory={accessory} />
        </g>
        <g transform="translate(0 -6) scale(0.8)">
          <Prop mood={mood} s={s} />
        </g>
      </g>
      {mood === 'idle' && k === 'cloud' && motion && (
        <path d="M18 -12 q3 5 0 7 q-3 -2 0 -7z" fill="#aec7d4" stroke={LINE} strokeWidth={1.4}>
          <animateTransform attributeName="transform" type="translate" values="0 0;0 10" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0" dur="1.8s" repeatCount="indefinite" />
        </path>
      )}
    </g>
  );
}

function Effects({ mood, motion }: { mood: CritterMood; motion: boolean }) {
  if (mood === 'sleep') {
    return (
      <g fill="none" stroke="#8c8a9c" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
        <path d="M30 -62 h8 l-8 9 h8" />
        <path d="M42 -78 h6 l-6 7 h6">{motion && <animate attributeName="opacity" values="0;1;0" dur="3s" repeatCount="indefinite" />}</path>
      </g>
    );
  }
  if (mood === 'cheer' || mood === 'happy') {
    const star = (x: number, y: number, r: number, d: number) => (
      <path key={x} d={`M${x} ${y - r} C${x + r * 0.15} ${y - r * 0.15} ${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y} C${x + r * 0.15} ${y + r * 0.15} ${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r} C${x - r * 0.15} ${y + r * 0.15} ${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y} C${x - r * 0.15} ${y - r * 0.15} ${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r}Z`} fill="#e3c77f">
        {motion && <animate attributeName="opacity" values="0.2;1;0.2" dur="2s" begin={`${d}s`} repeatCount="indefinite" />}
      </path>
    );
    return <g>{[star(-38, -96, 6, 0), star(40, -104, 4.6, -0.7)]}</g>;
  }
  return null;
}

/* ───────── the companion ───────── */

export function Critter({ kind, mood = 'idle', color, accessory }: { kind: CritterKind; mood?: CritterMood; color?: string; accessory?: string }) {
  const k: CritterKind = SPECS[kind] ? kind : 'cat';
  const s = withCoat(k, SPECS[k], color);
  const motion = !reducedMotion();
  const p: FormProps = { k, s, mood, motion, accessory };
  let body: ReactNode;
  if (s.form === 'float') body = <Floaty {...p} />;
  else if (s.form === 'bird') body = <Bird {...p} />;
  else if (s.form === 'frog') body = <Frog {...p} />;
  else if (s.form === 'llama') body = <LlamaForm {...p} />;
  else if (mood === 'sleep') body = <Lying {...p} />;
  else if (mood === 'walk') body = <Walking {...p} />;
  else body = <Sitting {...p} />;
  const hop = motion && (mood === 'cheer' || mood === 'happy') && s.form === 'sit';
  const breathe = motion && s.form === 'sit' && mood !== 'sleep' && mood !== 'walk';
  return (
    <g transform={`scale(${S})`} data-critter={k} className="sl-noink">
      <ellipse cx={0} cy={0.6} rx={s.form === 'float' ? 22 : mood === 'sleep' ? 42 : 34} ry={4.4} fill={SHADE_C} opacity={s.form === 'float' ? 0.07 : 0.12} />
      <g>
        {hop && <Anim type="translate" v={mood === 'cheer' ? ['0 0', '0 -8', '0 0', '0 0'] : ['0 0', '0 -2.4', '0 0']} kt={mood === 'cheer' ? [0, 0.35, 0.7, 1] : undefined} dur={mood === 'cheer' ? 0.8 : 1.2} />}
        {breathe && <Anim type="translate" v={['0 0', '0 -0.6', '0 0']} dur={3.8} begin={-(seedOf(k) % 30) / 10} />}
        {body}
      </g>
      <Effects mood={mood} motion={motion} />
    </g>
  );
}

/** Standalone portrait (own <svg>), sized by width. */
export function CritterArt({ kind, mood, accessory, color, size = 120, className, style, label }: { kind: CritterKind; mood?: CritterMood; accessory?: string; color?: string; size?: number; className?: string; style?: CSSProperties; label?: ReactNode }) {
  return (
    <svg viewBox="-96 -262 192 274" width={size} height={(size * 274) / 192} className={className} style={style} role={label ? 'img' : undefined} aria-label={typeof label === 'string' ? label : undefined} aria-hidden={label ? undefined : true}>
      <Critter kind={kind} mood={mood} accessory={accessory} color={color} />
    </svg>
  );
}

/** Scalloped (fluffy) ellipse outline, built from outward arcs. Kept for older scene code. */
export function fluffPath(cx: number, cy: number, rx: number, ry: number, n: number, bulge = 0.62) {
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as const;
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i % n];
    const [px, py] = pts[i - 1];
    const r = Math.hypot(x - px, y - py) * bulge;
    d += ` A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}
