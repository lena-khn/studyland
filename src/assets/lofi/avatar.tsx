/**
 * StudyLand avatars — Dusk Lofi line (the approved direction).
 *
 * A three-quarter figure about 4.3 heads tall, built from drawn bezier
 * silhouettes rather than primitives: sloped shoulders, tapered jointed arms
 * with real elbows and full-size hands, shaped trouser legs with knees,
 * shoes with a toe, sole and heel. Standing weight sits on the near leg.
 * Lines are a deeper tint of each shape's own colour; form shadow is a soft
 * violet; a warm light catches the upper left.
 *
 * Drawing space: ~211 units tall, feet at y = 199, facing the viewer's right.
 * `LofiAvatar` maps it onto the app's avatar frame (feet on y = 0, ~58 tall,
 * seated lap at y ≈ −9.6, desk hands at y ≈ −11) so every scene, chair and
 * desk keeps working. Arms are jointed (shoulder → elbow → wrist) and every
 * pose is a pair of joint angles, so motion bends at the joints.
 */
import type { ReactNode } from 'react';
import type { AvatarConfig, Pose } from '../plush/config';
import { look, type Look } from '../slice/avatar';
import { Anim, Hi, Ln, Part, Sh, Tween, mix, ring, scallop, useRender } from './kit';

const FEET = 199;
const FIG_H = 211;
const FRAME_H = 58;
const K = FRAME_H / FIG_H;
/** seated: thighs sit 42 units lower than in the concept so the lap lands at frame y ≈ −9.6 */
const SIT_UP = 58;

const seedOf = (t: string) => [...t].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);

/* ═════════════════════════ arm poses ═════════════════════════ */

type Hold = 'none' | 'book' | 'mug' | 'cookie' | 'pencil' | 'spatula' | 'can' | 'hammer' | 'brush' | 'ball';
interface ArmA {
  u: number; // shoulder angle (svg rotate, 0 = hanging down)
  f: number; // elbow angle relative to the upper arm
  au?: number[]; // shoulder keyframes (offsets)
  af?: number[]; // elbow keyframes (offsets)
  dur?: number;
  begin?: number;
  kt?: number[];
  grip?: boolean;
  front?: boolean; // far arm drawn in front of the body (raised)
}
interface PoseDef {
  sit: boolean;
  near: ArmA;
  far: ArmA;
  hold?: Hold;
  face?: 'down' | 'joy' | 'closed' | 'up';
  tilt?: number;
  lean?: number;
  hop?: boolean;
}

const HANG_N: ArmA = { u: 6, f: -10, af: [0, -3, 0], dur: 6.5 };
const HANG_F: ArmA = { u: -4, f: 6 };
const LAP_N: ArmA = { u: -20, f: -45 };
const LAP_F: ArmA = { u: -16, f: -50 };
const DESK_N: ArmA = { u: -28, f: -62 };
const DESK_F: ArmA = { u: -24, f: -66 };

const POSES: Record<Pose, PoseDef> = {
  stand: { sit: false, near: HANG_N, far: HANG_F },
  walk: { sit: false, near: HANG_N, far: HANG_F },
  happy: { sit: false, near: HANG_N, far: HANG_F, face: 'joy', hop: true },
  proud: { sit: false, near: { u: 35, f: -100 }, far: { u: -35, f: 80 }, tilt: -4 },
  wave: { sit: false, near: HANG_N, far: { u: -150, f: -20, af: [0, -22, 0, 14, 0], dur: 1.5, front: true }, tilt: -4 },
  cheer: { sit: false, near: { u: 165, f: 10, au: [0, -8, 0], dur: 0.8 }, far: { u: -165, f: -10, au: [0, 8, 0], dur: 0.8, begin: 0.1, front: true }, face: 'joy', hop: true },
  wake: { sit: false, near: { u: 170, f: 6, au: [0, -10, 0], dur: 3.2 }, far: { u: -170, f: -6, au: [0, 10, 0], dur: 3.2, front: true }, face: 'closed', tilt: -6 },
  read: { sit: false, near: { u: -25, f: -115, grip: true }, far: { u: 15, f: -147, grip: true }, hold: 'book', face: 'down', tilt: 7 },
  eat: { sit: false, near: { u: -20, f: -78, af: [0, 0, -50, -50, 0], kt: [0, 0.55, 0.65, 0.85, 1], dur: 6, grip: true }, far: HANG_F, hold: 'cookie' },
  sleep: { sit: false, near: { u: -10, f: -85 }, far: { u: 10, f: -95 }, face: 'closed', tilt: 9 },
  cook: { sit: false, near: { u: -20, f: -75, af: [0, -12, 0], dur: 1.2, grip: true }, far: { u: -10, f: -80 }, hold: 'spatula', face: 'down', tilt: 4 },
  garden: { sit: false, near: { u: -24, f: -60, au: [0, -6, 0], dur: 2.4, grip: true }, far: HANG_F, hold: 'can', face: 'down', tilt: 5 },
  build: { sit: false, near: { u: -60, f: -60, af: [0, 40, 0], kt: [0, 0.7, 1], dur: 0.9, grip: true }, far: { u: -10, f: -80 }, hold: 'hammer', tilt: 3 },
  paint: { sit: false, near: { u: -40, f: -70, af: [0, -14, 6, 0], dur: 2.2, grip: true }, far: { u: -10, f: -60 }, hold: 'brush', tilt: -3 },
  play: { sit: false, near: { u: -30, f: -50, af: [0, -16, 0], dur: 1.1, grip: true }, far: HANG_F, hold: 'ball', face: 'joy' },
  sit: { sit: true, near: LAP_N, far: LAP_F },
  relax: { sit: true, near: LAP_N, far: LAP_F, face: 'closed', lean: -4 },
  study: { sit: true, near: { ...DESK_N, grip: true, af: [0, 4, -2, 0], dur: 1.4 }, far: DESK_F, hold: 'pencil', face: 'down', tilt: 5, lean: 3 },
  write: { sit: true, near: { ...DESK_N, grip: true, af: [0, 3, -2, 0], dur: 0.9 }, far: DESK_F, hold: 'pencil', face: 'down', tilt: 7, lean: 3 },
  type: { sit: true, near: { ...DESK_N, af: [0, 3, 0], dur: 0.36 }, far: { ...DESK_F, af: [0, 3, 0], dur: 0.36, begin: 0.18 }, face: 'down', tilt: 4, lean: 3 },
  think: { sit: true, near: { u: -40, f: -125 }, far: LAP_F, face: 'up', tilt: -6 },
};

/* ═════════════════════════ limbs ═════════════════════════ */

const UPPER = 29;
const FORE = 27;
const SHOULDER_N: [number, number] = [-20, 65];
const SHOULDER_F: [number, number] = [17, 63];

/** A tapered limb segment pointing down from (0,0), slightly fuller near the top. */
function taper(len: number, w0: number, w1: number) {
  const a = w0 / 2;
  const b = w1 / 2;
  return `M${-a} 0 C${-a * 1.08} ${len * 0.35} ${-b * 1.04} ${len * 0.75} ${-b} ${len} A${b} ${b * 0.9} 0 0 0 ${b} ${len} C${b * 1.04} ${len * 0.75} ${a * 1.02} ${len * 0.35} ${a} 0 A${a} ${a * 0.85} 0 0 0 ${-a} 0Z`;
}

/** Hand, wrist at (0,0), fingers pointing down the forearm. */
function Hand({ c, grip, flip }: { c: string; grip?: boolean; flip?: boolean }) {
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      {grip ? (
        <>
          <Part d="M-5 -1 C-7.4 4 -6.6 10.6 -2.4 12.4 C1.8 14 6.4 11.4 6.6 7 C6.8 3.6 5.6 0.6 4.6 -1Z" c={c} lw={2} />
          <Ln d="M-2 6.6 Q1 8.2 4 6.6 M-3 9.6 Q0 11 3 9.8" c={c} w={1.2} o={0.6} />
        </>
      ) : (
        <>
          <Part d="M-5 -1 C-7 5 -6.4 12 -3 16 C-0.6 18.6 3 18.4 4.6 15.6 C5.8 13 5.6 9.6 4.8 7 C6.8 6.6 8.4 4.8 7.6 2.6 L5 -1.4Z" c={c} lw={2} />
          <Ln d="M-2.6 12.6 Q-0.6 14.6 2 13.6 M3.6 5.6 Q5.2 4.6 6 2.8" c={c} w={1.2} o={0.6} />
        </>
      )}
    </g>
  );
}

function Prop({ hold, L }: { hold: Hold; L: Look }) {
  switch (hold) {
    case 'cookie':
      return (
        <g transform="translate(2 10)">
          <Part d="M-7 0 C-7 -4 -3 -7 0 -7 C4 -7 7 -4 7 0 C7 4 4 7 0 7 C-4 7 -7 4 -7 0Z" c="#d9a66e" lw={1.6}>
            <circle cx={-2} cy={-2} r={1.2} fill="#6a4632" />
            <circle cx={3} cy={1} r={1.2} fill="#6a4632" />
            <circle cx={-1} cy={3} r={1} fill="#6a4632" />
          </Part>
        </g>
      );
    case 'mug':
      return (
        <g transform="translate(2 4)">
          <Part d="M-6 -6 L7 -6 L6.4 9 C6.4 11 -5.4 11 -5.4 9Z" c="#e9b072" lw={1.6} />
          <path d="M7 -2 C12 -2 12 5 6.6 5" stroke={mix('#e9b072', '#2a2140', 0.55)} strokeWidth={1.6} fill="none" />
        </g>
      );
    case 'pencil':
      return (
        <g transform="translate(2 8) rotate(-35)">
          <Part d="M-1.6 -10 L1.6 -10 L1.6 6 L0 10 L-1.6 6Z" c="#e9b072" lw={1.2} />
        </g>
      );
    case 'spatula':
      return (
        <g transform="translate(1 6) rotate(-70)">
          <Part d="M-1.4 -4 L1.4 -4 L1.4 14 L-1.4 14Z" c="#8a6a5a" lw={1.2} />
          <Part d="M-5 14 L5 14 L4.4 24 L-4.4 24Z" c="#c9c6cf" lw={1.4} />
        </g>
      );
    case 'can':
      return (
        <g transform="translate(4 12)">
          <Part d="M-8 -6 L8 -6 L7 10 L-7 10Z" c="#8fa89b" lw={1.6} />
          <path d="M7 2 L18 -6" stroke={mix('#8fa89b', '#2a2140', 0.55)} strokeWidth={3} strokeLinecap="round" />
          <g fill="#a9c8e8">
            <circle cx={20} cy={-2} r={1}>
              <Tween attr="opacity" v={[0, 1, 0]} dur={1.2} />
            </circle>
            <circle cx={22} cy={3} r={1}>
              <Tween attr="opacity" v={[0, 1, 0]} dur={1.2} begin={-0.6} />
            </circle>
          </g>
        </g>
      );
    case 'hammer':
      return (
        <g transform="translate(1 6) rotate(-90)">
          <Part d="M-1.6 -6 L1.6 -6 L1.6 16 L-1.6 16Z" c="#a8806a" lw={1.2} />
          <Part d="M-6 16 L6 16 L6 22 L-6 22Z" c="#6a6a78" lw={1.4} />
        </g>
      );
    case 'brush':
      return (
        <g transform="translate(1 6) rotate(-60)">
          <Part d="M-1.2 -6 L1.2 -6 L1.2 12 L-1.2 12Z" c="#b08a72" lw={1.2} />
          <Part d="M-2 12 L2 12 L1 18 L-1 18Z" c={L.top} lw={1.2} />
        </g>
      );
    case 'ball':
      return (
        <g transform="translate(2 12)">
          <Part d="M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0Z" c="#d7a3a2" lw={1.6}>
            <Ln d="M-8 0 Q0 4 8 0 M0 -8 Q-4 0 0 8" c="#d7a3a2" w={1.2} />
          </Part>
        </g>
      );
    default:
      return null;
  }
}

function sleeveOf(L: Look) {
  if (L.outfit === 'varsity' || L.outfit === 'overalls') return L.inner === '#f2ede4' && L.outfit === 'varsity' ? mix(L.top, '#ffffff', 0.55) : L.inner;
  return L.top;
}

/** One jointed arm. Forearm (and hand) first, the upper arm over the elbow — reads as a sleeve fold. */
function Arm({ L, a, at, side, hold }: { L: Look; a: ArmA; at: [number, number]; side: 'near' | 'far'; hold?: Hold }) {
  const bare = L.outfit === 'tee';
  const sleeve = sleeveOf(L);
  const c = side === 'far' ? mix(sleeve, '#000000', 0.06) : sleeve;
  const skin = side === 'far' ? mix(L.skin, '#000000', 0.05) : L.skin;
  const fore = bare ? skin : c;
  const wS = bare ? 8 : 12;
  const wE = bare ? 6.6 : 10;
  const wW = bare ? 5.6 : 8.6;
  const cuff = L.outfit === 'sweater' || L.outfit === 'hoodie' || L.outfit === 'varsity' ? mix(c, '#000000', 0.08) : L.outfit === 'pajamas' ? mix(L.top, '#ffffff', 0.3) : c;
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${a.u})`}>
      {a.au && <Anim type="rotate" v={a.au} dur={a.dur ?? 1} begin={a.begin} kt={a.kt} />}
      <g transform={`translate(0 ${UPPER - 2}) rotate(${a.f})`}>
        {a.af && <Anim type="rotate" v={a.af} dur={a.dur ?? 1} begin={a.begin} kt={a.kt} />}
        <Part d={taper(FORE, wE, wW)} c={fore}>
          <Sh d={`M${wE * 0.12} 0 L${wE} 0 L${wW} ${FORE + 4} L${wW * 0.1} ${FORE + 4}Z`} k={side === 'far' ? 1.3 : 1} />
        </Part>
        {!bare && <Part d={`M${-wW / 2 - 0.4} ${FORE - 5} L${wW / 2 + 0.4} ${FORE - 5} L${wW / 2 + 0.2} ${FORE + 0.6} L${-wW / 2 - 0.2} ${FORE + 0.6}Z`} c={cuff} lw={1.6} />}
        <g transform={`translate(0 ${FORE - 0.5})`}>
          <Hand c={skin} grip={a.grip} flip={side === 'far'} />
          {hold && hold !== 'none' && hold !== 'book' && <Prop hold={hold} L={L} />}
        </g>
      </g>
      <Part d={taper(UPPER, wS, wE)} c={bare ? skin : c}>
        <Sh d={`M${wS * 0.15} 0 L${wS} 0 L${wE} ${UPPER + 4} L${wE * 0.15} ${UPPER + 4}Z`} k={side === 'far' ? 1.3 : 1} />
        {side === 'near' && <Hi d={`M${-wS * 0.42} 3 C${-wS * 0.5} 10 ${-wE * 0.5} 18 ${-wE * 0.4} 24 C${-wE * 0.2} 18 ${-wS * 0.2} 10 ${-wS * 0.2} 3Z`} />}
      </Part>
      {bare && (
        <Part d={`M${-wS / 2 - 2} -2 C${-wS / 2 - 3} 6 ${-wS / 2 - 2.4} 11 ${-wS / 2 - 1.6} 13 L${wS / 2 + 1.6} 13 C${wS / 2 + 2.4} 11 ${wS / 2 + 3} 6 ${wS / 2 + 2} -2Z`} c={c} lw={1.8} />
      )}
    </g>
  );
}

function Book() {
  return (
    <g transform="translate(12 70) rotate(-8)">
      <Part d="M-15 -8 L0 -4 L16 -10 L16 8 L0 14 L-15 10Z" c="#9c8fc4" lw={1.8} />
      <Part d="M-13 -7 L0 -3 L0 11.6 L-13 8Z" c="#f6f1ea" lw={1.3}>
        <Ln d="M-11 -3 L-2 -0.4 M-11 0.6 L-2 3.2 M-11 4.2 L-4 6.4" c="#d8cfc4" w={1} o={0.9} />
      </Part>
      <Part d="M0 -3 L14 -8.4 L14 6 L0 11.6Z" c="#fbf7f1" lw={1.3}>
        <Ln d="M2 -0.6 L12 -4.4 M2 3 L12 -0.8 M2 6.6 L9 4" c="#d8cfc4" w={1} o={0.9} />
      </Part>
      <g>
        <Anim type="scale" v={['1 1', '1 1', '-1 1', '-1 1']} kt={[0, 0.86, 0.94, 1]} dur={8} />
        <path d="M0 -3 L14 -8.4 L14 6 L0 11.6Z" fill="#fffdf8" stroke="#c9bfd0" strokeWidth={0.9} opacity={0}>
          <Tween attr="opacity" v={[0, 0, 1, 1, 0]} kt={[0, 0.85, 0.87, 0.95, 0.97]} dur={8} />
        </path>
      </g>
    </g>
  );
}

/* ═════════════════════════ head ═════════════════════════ */

const FACE = 'M-19 22 C-20 6 -8 -2 3 -2 C16 -2 24 9 23 23 C23 34 18 43 8 47 C2 49 -6 48 -11 44 C-17 39 -19 31 -19 22Z';
const EAR = 'M-18 24 C-24 22 -25 32 -21 35 C-19 36 -17 34 -17 32Z';

function Face({ L, mode, seed }: { L: Look; mode?: PoseDef['face']; seed: number }) {
  const ink = L.eyeC;
  const lip = mix(L.skin, '#5a2a3a', 0.38);
  const brow = mix(L.hairC, '#1a1220', 0.35);
  const dn = mode === 'down';
  const up = mode === 'up';
  const ey = dn ? 30 : up ? 28 : 29;
  const blinkB = -(seed % 50) / 10;
  const arcClosed = (x: number, w: number) => <path d={`M${x - w} ${ey} Q${x} ${ey + 2.6} ${x + w} ${ey}`} stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" />;
  const arcJoy = (x: number, w: number) => <path d={`M${x - w} ${ey + 1.2} Q${x} ${ey - 2.8} ${x + w} ${ey + 1.2}`} stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" />;
  const open = (x: number, rx: number, far: boolean) => {
    const ry = dn ? 2.4 : L.eyes === 'gentle' ? 3 : L.expr === 'shy' ? 3 : 3.6;
    const dx = up ? 0.6 : 0;
    const dy = up ? -0.6 : 0;
    return (
      <g>
        <ellipse cx={x + dx} cy={ey + dy + (dn ? 0.8 : 0)} rx={rx} ry={ry} fill={ink}>
          <Tween attr="ry" v={[ry, ry, ry * 0.12, ry]} kt={[0, 0.95, 0.975, 1]} dur={5.2 + (seed % 9) / 10} begin={blinkB} />
        </ellipse>
        {!dn && <circle cx={x + dx + rx * 0.35} cy={ey + dy - ry * 0.35} r={rx * (L.eyes === 'sparkle' ? 0.5 : 0.4)} fill="#fff" />}
        {!dn && L.eyes === 'sparkle' && <circle cx={x + dx - rx * 0.35} cy={ey + dy + ry * 0.4} r={rx * 0.22} fill="#fff" opacity={0.85} />}
        {L.eyes !== 'round' && <path d={`M${x - rx * 1.55} ${ey - ry * (dn ? 0.4 : 0.75)} Q${x} ${ey - ry * (dn ? 0.9 : 1.45)} ${x + rx * 1.55} ${ey - ry * (dn ? 0.5 : 0.9)}`} stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />}
        {L.eyes === 'lashes' && !far && <path d={`M${x - rx * 1.5} ${ey - ry * 0.8} l-1.8 -1.4`} stroke={ink} strokeWidth={1.3} strokeLinecap="round" />}
        {L.eyes === 'lashes' && far && <path d={`M${x + rx * 1.5} ${ey - ry * 0.95} l1.8 -1.6`} stroke={ink} strokeWidth={1.3} strokeLinecap="round" />}
        {L.eyes === 'gentle' && <path d={`M${x - rx} ${ey + ry + 1} Q${x} ${ey + ry + 1.8} ${x + rx} ${ey + ry + 1}`} stroke={ink} strokeWidth={0.9} fill="none" opacity={0.5} />}
      </g>
    );
  };
  const closed = mode === 'closed' || L.expr === 'calm';
  const joy = mode === 'joy' || L.expr === 'joy';
  const eyes = closed ? (
    <>
      {arcClosed(0, 3.2)}
      {arcClosed(14, 2.6)}
    </>
  ) : joy ? (
    <>
      {arcJoy(0, 3.2)}
      {arcJoy(14, 2.6)}
    </>
  ) : L.expr === 'wink' ? (
    <>
      {open(0, 2.6, false)}
      {arcJoy(14, 2.6)}
    </>
  ) : (
    <>
      {open(0, 2.6, false)}
      {open(14, 2.2, true)}
    </>
  );
  const grin = L.expr === 'grin' || joy;
  const mouth = grin ? (
    <path d="M7.6 39.6 Q11.4 40.6 15.4 39.2 Q14.6 44.6 11.2 44.8 Q8 44.6 7.6 39.6Z" fill="#8a4a50" stroke={lip} strokeWidth={1.1} strokeLinejoin="round" />
  ) : L.expr === 'shy' ? (
    <path d="M9.6 41 Q11.2 42 12.8 40.8" stroke={lip} strokeWidth={1.5} fill="none" strokeLinecap="round" />
  ) : (
    <path d="M8.6 40.4 Q11.4 42.8 14.4 40.2" stroke={lip} strokeWidth={1.6} fill="none" strokeLinecap="round" />
  );
  return (
    <g>
      <path d={`M-4.5 ${21.5 - (up ? 1 : 0)} Q-1 19.6 3 21 M11 20.8 Q14 19.6 16.6 21`} stroke={brow} strokeWidth={1.6} fill="none" strokeLinecap="round" opacity={0.9} />
      {eyes}
      <path d="M19.2 31 Q20.6 34 18.4 35.6" stroke={lip} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      {mouth}
      <ellipse cx={-1.5} cy={37} rx={4.2} ry={2.2} fill="#e0787a" opacity={L.expr === 'shy' ? 0.42 : 0.22} />
      <ellipse cx={18.8} cy={37} rx={2.6} ry={2} fill="#e0787a" opacity={L.expr === 'shy' ? 0.4 : 0.2} />
    </g>
  );
}

/* ───────── hair ───────── */

function hairBack(L: Look): ReactNode {
  const c = L.hairC;
  const strand = (d: string) => <Ln d={d} c={c} />;
  switch (L.hair) {
    case 'long':
      return (
        <Part d="M-22 10 C-28 -6 -14 -14 2 -13 C20 -12 29 2 27 20 C26 40 28 58 24 76 C14 82 -12 82 -24 76 C-28 60 -26 36 -22 10Z" c={c}>
          <Sh d="M-30 40 L40 40 L40 90 L-30 90Z" k={1.1} />
          {strand('M-16 48 Q-18 62 -15 76 M16 52 Q18 64 16 74')}
        </Part>
      );
    case 'wavy':
      return (
        <Part d={scallop([[-22, 10], [-27, 28], [-25, 44], [-28, 60], [-22, 76], [-6, 80], [10, 80], [24, 74], [26, 58], [25, 42], [28, 26], [26, 8], [14, -10], [-8, -12]], -0.22)} c={c}>
          <Sh d="M-30 40 L40 40 L40 90 L-30 90Z" k={1.1} />
        </Part>
      );
    case 'bob':
      return <Part d="M-24 12 C-28 -6 -12 -14 3 -13 C20 -12 29 0 27 16 C27 30 28 42 25 50 C16 54 -10 54 -22 50 C-27 40 -27 24 -24 12Z" c={c}><Sh d="M-30 36 L40 36 L40 60 L-30 60Z" /></Part>;
    case 'curly':
      return <Part d={scallop(ring(2, 16, 30, 29, 15, 0.2), -0.42)} c={c}><Sh d="M8 -14 C30 -4 36 30 18 48 L40 50 L40 -20Z" /></Part>;
    case 'pony':
      return (
        <g>
          <Part d="M-24 6 C-36 10 -39 30 -33 48 C-31 54 -24 53 -24 46 C-26 34 -24 20 -19 11Z" c={c}>
            <Sh d="M-30 30 L-20 30 L-20 56 L-36 56Z" />
          </Part>
          <Part d="M-21 14 C-24 -4 -10 -12 4 -12 C18 -12 27 -2 26 14 C24 22 18 26 8 26 L-18 30Z" c={c} />
          <Part d="M-25 3 C-23 1 -19 2 -18 5 C-18 8 -22 10 -24 8Z" c={L.top} lw={1.6} />
        </g>
      );
    case 'buns':
      return (
        <g>
          <Part d={scallop(ring(-12, -10, 9, 8.4, 9), -0.4)} c={c} />
          <Part d={scallop(ring(15, -12, 9, 8.4, 9), -0.4)} c={c} />
          <Part d="M-21 14 C-24 -2 -10 -11 4 -11 C18 -11 27 -1 26 14 C24 24 16 28 8 28 L-18 32Z" c={c} />
        </g>
      );
    case 'puffs':
      return (
        <g>
          <Part d={scallop(ring(-22, 2, 11, 10.4, 10), -0.42)} c={c} />
          <Part d={scallop(ring(24, 0, 10, 9.6, 10), -0.42)} c={c} />
          <Part d="M-21 14 C-24 -2 -10 -11 4 -11 C18 -11 27 -1 26 14 C24 24 16 28 8 28 L-18 32Z" c={c} />
        </g>
      );
    case 'braids':
      return <Part d="M-21 14 C-24 -2 -10 -12 4 -12 C18 -12 27 -2 26 14 C24 24 16 28 8 28 L-18 32Z" c={c} />;
    case 'hijab':
      return (
        <Part d="M-26 10 C-30 -10 -12 -16 4 -15 C22 -14 31 -2 29 18 C28 36 30 52 34 66 C18 74 -14 74 -30 66 C-30 46 -28 28 -26 10Z" c={c}>
          <Sh d="M10 -16 C30 -4 32 40 36 70 L44 70 L44 -20Z" />
        </Part>
      );
    case 'curtain':
      return <Part d="M-22 14 C-26 -4 -12 -14 4 -13 C20 -12 28 0 27 18 C26 30 22 36 16 38 L-20 40 C-23 32 -23 22 -22 14Z" c={c} />;
    case 'messy':
      return <Part d="M-22 14 C-26 -4 -12 -14 4 -13 C20 -12 28 0 27 16 C25 26 20 30 14 30 L-18 36 C-22 30 -22 22 -22 14Z" c={c} />;
    default:
      return <Part d="M-21 16 C-24 0 -10 -10 4 -10 C18 -10 27 0 26 14 C24 24 16 28 8 28 L-18 34 C-21 28 -21 22 -21 16Z" c={c} />;
  }
}

function hairFront(L: Look): ReactNode {
  const c = L.hairC;
  const shine = (d: string) => <Hi d={d} k={0.7} />;
  const sideLock = <Part d="M21 14 C26 22 26 38 23 52 C22 56 20 56 19 52 C21 40 21 26 18 16Z" c={c} />;
  const longBangs = (
    <Part d="M-21 26 C-24 4 -10 -9 4 -9 C19 -9 28 3 26 22 C22 14 18 10 13 9 C10 15 4 18 -3 17 C-6 15 -7 13 -8 11 C-11 16 -14 20 -15 28 C-17 25 -19 25 -21 26Z" c={c}>
      {shine('M-10 -2 C-4 -6 4 -6 8 -5 C2 -3 -4 0 -8 3Z')}
    </Part>
  );
  switch (L.hair) {
    case 'long':
    case 'wavy':
      return (
        <g>
          {longBangs}
          {sideLock}
        </g>
      );
    case 'bob':
      return (
        <g>
          <Part d="M-22 30 C-25 6 -10 -9 4 -9 C19 -9 28 3 26 22 C21 19 14 18 8 18 C2 18 -6 17 -12 16 C-16 20 -19 25 -20 32Z" c={c}>
            {shine('M-10 -2 C-4 -6 4 -6 8 -5 C2 -3 -4 0 -8 3Z')}
          </Part>
          <Part d="M22 14 C27 24 27 40 24 50 C22 52 19 50 20 46 C22 36 21 26 18 16Z" c={c} />
        </g>
      );
    case 'curly':
      return (
        <Part d={scallop([[-21, 26], [-22, 12], [-16, 2], [-8, -4], [2, -6], [12, -4], [20, 2], [25, 12], [25, 22], [19, 15], [12, 13], [4, 15], [-4, 14], [-12, 18], [-17, 22]], -0.32)} c={c}>
          {shine('M-8 0 C-2 -3 6 -3 10 -2 C4 0 -2 2 -6 4Z')}
        </Part>
      );
    case 'buns':
    case 'puffs':
    case 'braids':
    case 'pony':
      return (
        <Part d="M-21 26 C-24 4 -10 -9 4 -9 C19 -9 28 3 26 20 C22 15 16 12 10 12 C6 13 2 15 -2 15 C-8 14 -12 16 -15 21 C-17 23 -19 24 -21 26Z" c={c}>
          {shine('M-10 -2 C-4 -6 4 -6 8 -5 C2 -3 -4 0 -8 3Z')}
          {L.hair === 'braids' && <Ln d="M3 -9 L4 12" c={c} />}
        </Part>
      );
    case 'messy':
      return (
        <g>
          <Part d="M-21 26 C-25 6 -12 -10 4 -10 C20 -10 29 2 26 20 Q24 15 21 17 Q20 11 15 13 Q12 8 7 12 Q3 7 -1 12 Q-6 9 -9 14 Q-13 14 -15 20 Q-18 22 -21 26Z" c={c}>
            {shine('M-8 -3 C-2 -7 6 -7 10 -6 C4 -3 -2 -1 -6 1Z')}
          </Part>
          <Ln d="M-6 -9 Q-2 -16 4 -11 M8 -10 Q13 -15 15 -8" c={c} w={2} o={1} />
        </g>
      );
    case 'curtain':
      return (
        <Part d="M-21 28 C-25 4 -10 -10 4 -10 C20 -10 28 2 26 24 C24 16 20 10 14 8 C10 12 6 14 4 16 C2 12 -4 8 -10 9 C-16 12 -18 20 -19 30Z" c={c}>
          {shine('M-10 -3 C-4 -7 4 -7 8 -6 C2 -4 -4 -1 -8 2Z')}
        </Part>
      );
    case 'hijab':
      return null;
    default:
      return (
        <Part d="M-21 26 C-25 4 -10 -10 4 -10 C20 -10 28 2 26 18 C23 12 18 9 12 10 C6 11 0 9 -6 12 C-12 14 -16 19 -18 27 C-19 26 -20 26 -21 26Z" c={c}>
          {shine('M-8 -3 C-2 -7 6 -7 10 -6 C4 -3 -2 -1 -6 1Z')}
        </Part>
      );
  }
}

/** Hair that falls in front of the shoulders (braids). */
function hairOverBody(L: Look): ReactNode {
  if (L.hair !== 'braids') return null;
  const c = L.hairC;
  const braid = (x: number, y0: number, n: number, k: string) => (
    <g key={k}>
      {Array.from({ length: n }, (_, i) => (
        <Part key={i} d={`M${x - 4.4} ${y0 + i * 7} C${x - 5} ${y0 + i * 7 + 5} ${x + 5} ${y0 + i * 7 + 5} ${x + 4.4} ${y0 + i * 7} C${x + 3} ${y0 + i * 7 - 3} ${x - 3} ${y0 + i * 7 - 3} ${x - 4.4} ${y0 + i * 7}Z`} c={c} lw={1.8} />
      ))}
      <Part d={`M${x - 2.4} ${y0 + n * 7 - 1} L${x + 2.4} ${y0 + n * 7 - 1} L${x + 3} ${y0 + n * 7 + 6} L${x - 3} ${y0 + n * 7 + 6}Z`} c={c} lw={1.6} />
      <circle cx={x} cy={y0 + n * 7 - 1.6} r={2} fill={L.top} stroke={mix(L.top, '#2a2140', 0.55)} strokeWidth={1} />
    </g>
  );
  return (
    <g>
      {braid(-17, 34, 6, 'bl')}
      {braid(22, 32, 5, 'br')}
    </g>
  );
}

function Hijab({ L }: { L: Look }) {
  const c = L.hairC;
  return (
    <path
      d="M-24 18 C-27 -4 -10 -14 4 -14 C20 -14 30 -2 28 20 C27 34 24 44 20 52 L30 64 C14 70 -12 70 -26 64 L-18 52 C-22 42 -24 30 -24 18Z M-15 22 C-15 8 -6 2 4 2 C15 2 21 10 20 24 C19 35 14 43 6 46 C-2 47 -10 42 -13 34 C-15 30 -15 26 -15 22Z"
      fillRule="evenodd"
      fill={c}
      stroke={mix(c, '#2a2140', 0.55)}
      strokeWidth={2.6}
      strokeLinejoin="round"
    />
  );
}

function HeadWear({ L }: { L: Look }) {
  const out: ReactNode[] = [];
  const hc = L.hatC;
  if (L.hat === 'beanie')
    out.push(
      <g key="beanie">
        <Part d="M-22 12 C-24 -6 -8 -17 4 -17 C18 -17 29 -7 27 10 C18 6 -12 6 -22 12Z" c={hc}>
          <Sh d="M14 -16 C24 -10 28 0 27 10 L34 10 L34 -20Z" />
        </Part>
        <Part d="M-23.5 11 C-12 4.6 16 4 28 9.4 L28.6 16 C16 10.6 -12 11.4 -23 18Z" c={mix(hc, '#000000', 0.08)}>
          <Ln d="M-18 10 L-17.6 16 M-12 8.6 L-11.6 14.4 M-6 7.6 L-5.8 13.4 M0 7 L0 12.8 M6 7 L6 12.6 M12 7.4 L12 13 M18 8 L18 13.6 M23.6 8.8 L23.6 14.6" c={hc} o={0.6} />
        </Part>
      </g>,
    );
  if (L.hat === 'cap')
    out.push(
      <g key="cap">
        <Part d="M-22 12 C-24 -8 -8 -16 4 -16 C18 -16 28 -6 27 10 C16 6 -12 6 -22 12Z" c={hc}>
          <Sh d="M14 -16 C24 -10 28 0 27 10 L34 10 L34 -20Z" />
          <Ln d="M4 -16 L6 8" c={hc} />
        </Part>
        <Part d="M14 8 C22 5 34 7 39 12 C33 15 22 14 12 12Z" c={mix(hc, '#000000', 0.08)} />
      </g>,
    );
  if (L.hat === 'sunhat')
    out.push(
      <g key="sun">
        <Part d="M-18 6 C-20 -10 -6 -18 4 -18 C16 -18 26 -10 24 6Z" c={hc} />
        <Part d="M-40 12 C-30 4 32 2 44 10 C46 15 36 18 4 18 C-28 18 -42 17 -40 12Z" c={hc}>
          <Sh d="M-40 14 C-20 18 30 18 46 12 L46 20 L-40 20Z" />
        </Part>
        <Part d="M-18 4 C-8 8 14 8 24 4 L24 8 C14 12 -8 12 -18 8Z" c={mix(hc, '#7a4a3a', 0.3)} lw={1.6} />
      </g>,
    );
  if (L.hat === 'beret')
    out.push(
      <g key="beret">
        <Part d="M-24 6 C-27 -10 -4 -19 14 -15 C27 -12 33 -2 27 5 C10 9 -10 9 -24 6Z" c={hc}>
          <Sh d="M10 -16 C26 -12 32 -2 28 6 L36 6 L36 -20Z" />
        </Part>
        <path d="M4 -16 l1 -4" stroke={mix(hc, '#2a2140', 0.55)} strokeWidth={2.2} strokeLinecap="round" />
      </g>,
    );
  if (L.hat === 'bucket')
    out.push(
      <g key="bucket">
        <Part d="M-20 10 C-21 -8 -8 -16 4 -16 C16 -16 26 -8 25 10Z" c={hc}>
          <Sh d="M14 -16 C24 -10 26 0 25 10 L32 10 L32 -20Z" />
        </Part>
        <Part d="M-30 14 C-26 6 30 4 34 12 L38 20 C20 16 -16 16 -34 22Z" c={mix(hc, '#000000', 0.06)} />
      </g>,
    );
  if (L.acc === 'bow')
    out.push(
      <g key="bow" transform="translate(-12 0)">
        <Part d="M0 0 C-6 -6 -12 -4 -11 1 C-10 6 -5 5 0 0Z" c="#d7a3a2" lw={1.6} />
        <Part d="M0 0 C6 -6 12 -4 11 1 C10 6 5 5 0 0Z" c="#d7a3a2" lw={1.6} />
        <circle r={2} fill={mix('#d7a3a2', '#2a2140', 0.2)} />
      </g>,
    );
  if (L.acc === 'flower')
    out.push(
      <g key="fl" transform="translate(-14 4)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx={0} cy={-3} rx={2.2} ry={3.2} fill="#f4eee8" stroke={mix('#f4eee8', '#2a2140', 0.5)} strokeWidth={0.9} transform={`rotate(${a})`} />
        ))}
        <circle r={1.8} fill="#e9b072" />
      </g>,
    );
  if (L.acc === 'sprout')
    out.push(
      <g key="sp" transform="translate(4 -11)">
        <path d="M0 0 L0 -8" stroke="#6f8a80" strokeWidth={1.8} strokeLinecap="round" />
        <Part d="M0 -8 C-4 -14 -10 -12 -9 -8 C-6 -6 -3 -6 0 -8Z" c="#8fa89b" lw={1.4} />
        <Part d="M0 -8 C4 -14 10 -12 9 -8 C6 -6 3 -6 0 -8Z" c="#8fa89b" lw={1.4} />
      </g>,
    );
  if (L.acc === 'headphones')
    out.push(
      <g key="hp">
        <path d="M-19 26 C-22 2 -8 -14 4 -14 C18 -14 28 0 25 24" stroke="#4a4a5a" strokeWidth={3.6} fill="none" strokeLinecap="round" />
        <Part d="M-25 22 C-25 18 -15 18 -15 22 L-15 34 C-15 38 -25 38 -25 34Z" c="#5a5a6a" />
        <Part d="M22 20 C22 17 28 17 28 20 L28 30 C28 33 22 33 22 30Z" c="#4a4a5a" lw={1.8} />
      </g>,
    );
  if (L.glasses !== 'none') {
    const ink = '#3a3048';
    const lens =
      L.glasses === 'square'
        ? ['M-6 23.6 L6 23.6 L6 33 L-6 33Z', 'M10.6 23.6 L18.6 23.6 L18.6 32.6 L10.6 32.6Z']
        : L.glasses === 'heart'
          ? ['M0 33 C-8 28 -7 22 -3.4 22.6 C-1.6 23 -0.4 24.4 0 25.6 C0.4 24.4 1.6 23 3.4 22.6 C7 22 8 28 0 33Z', 'M14.6 32.6 C9 28 9.6 22.4 12.4 22.8 C13.6 23 14.4 24.2 14.6 25.4 C14.8 24.2 15.6 23 16.8 22.8 C19.6 22.4 20.2 28 14.6 32.6Z']
          : ['M-6 26 C-6 23 -2 22.4 2 22.6 C5.6 22.8 6.4 25 6 28.6 C5.6 32 3 33.6 0 33.4 C-4 33 -6.4 30 -6 26Z', 'M10.4 26 C10.6 23.2 13 22.6 15.6 22.8 C18 23 18.8 25 18.4 28.6 C18 31.8 16.4 33.2 14 33 C11.4 32.8 10.2 30 10.4 26Z'];
    out.push(
      <g key="gl" fill="none" stroke={ink} strokeWidth={1.7}>
        {lens.map((d) => (
          <path key={d} d={d} fill="#ffffff" fillOpacity={0.18} />
        ))}
        <path d="M6 26.4 Q8.2 25 10.4 26.4 M-6 26.6 L-17 25" />
      </g>,
    );
  }
  return <>{out}</>;
}

function Head({ L, mode, seed, tilt = 0 }: { L: Look; mode?: PoseDef['face']; seed: number; tilt?: number }) {
  const R = useRender();
  const hs = R.headScale;
  return (
    <g transform={`translate(2 47) scale(${hs}) rotate(${tilt}) translate(-2 -47)`}>
      {L.hair !== 'hijab' && <Part d={EAR} c={L.skin} lw={R.lw * 0.85} />}
      <Part d={FACE} c={L.skin}>
        <Sh d="M14 -4 C26 10 26 34 10 48 L30 50 L30 -6Z" k={0.7} />
        <Sh d="M-20 -4 L30 -4 L30 9 C14 4 -6 4 -20 12Z" k={0.5} />
      </Part>
      <Face L={L} mode={mode} seed={seed} />
      {L.hair === 'hijab' ? <Hijab L={L} /> : hairFront(L)}
      <HeadWear L={L} />
    </g>
  );
}

function HeadBack({ L, tilt = 0 }: { L: Look; tilt?: number }) {
  const hs = useRender().headScale;
  return <g transform={`translate(2 47) scale(${hs}) rotate(${tilt}) translate(-2 -47)`}>{hairBack(L)}</g>;
}

/* ═════════════════════════ torso ═════════════════════════ */

const TORSO = 'M-7 55 C-15 56 -23 59 -26 66 C-29 77 -27 93 -24 107 C-23 112 -20 114 -15 114 L17 115 C21 115 23 112 23 107 C24 92 25 76 22 65 C19 58 13 55 7 55Z';
const TORSO_BIG = 'M-8 54 C-17 55 -26 59 -29 67 C-32 80 -30 98 -28 116 C-27 121 -23 123 -18 123 L20 124 C24 124 27 121 27 116 C28 98 28 78 25 66 C22 58 14 54 7 54Z';

function Top({ L, sitting }: { L: Look; sitting: boolean }) {
  const o = L.outfit;
  const big = o === 'sweater' || o === 'hoodie';
  const d = big ? TORSO_BIG : TORSO;
  const hem = big ? 118 : 110;
  const c = o === 'overalls' ? L.inner : L.top;
  return (
    <g>
      <Part d={d} c={c}>
        <Sh d="M12 54 C21 60 27 72 27 90 C27 104 25 114 20 126 L34 126 L34 50Z" />
        <Sh d={`M-34 ${hem - 6} C-10 ${hem - 2} 10 ${hem - 2} 34 ${hem - 6} L34 130 L-34 130Z`} k={0.6} />
        <Hi d="M-22 64 C-18 60 -12 58 -8 58 C-14 62 -18 66 -20 72Z" />
        <Ln d="M-19 82 Q-15 87 -17 93 M14 86 Q11 90 13 96" c={c} />
        {o === 'cardigan' && (
          <>
            <Part d="M-5 56 C-1 60 4 60 8 56 C7 72 6 92 7 115 L-1 115 C-2 92 -3 72 -5 56Z" c={L.inner} lw={1.6} />
            {[70, 84, 98].map((y) => (
              <circle key={y} cx={-2.6} cy={y} r={1.6} fill={mix(c, '#2a2140', 0.5)} />
            ))}
            <Part d="M-21 92 L-11 92.8 L-11.2 102 L-21 101.2Z" c={c} lw={1.6} />
            <Ln d={`M-26 ${hem - 3} C-10 ${hem} 10 ${hem + 1} 25 ${hem - 2}`} c={c} />
          </>
        )}
        {o === 'sweater' && (
          <>
            <Ln d="M-14 70 C-11 80 -16 90 -13 102 M11 70 C14 80 9 90 12 102" c={c} w={2} o={0.5} />
            <Ln d={`M-30 ${hem - 1} C-12 ${hem + 2} 10 ${hem + 3} 28 ${hem}`} c={c} />
          </>
        )}
        {o === 'hoodie' && (
          <>
            <Part d="M-14 96 C-8 94 8 95 14 96 L17 112 L-16 111Z" c={c} lw={1.6}>
              <Sh d="M10 92 L20 92 L20 112 L12 112Z" />
            </Part>
            <Ln d="M-1 60 Q-2 70 -2.6 78 M7 60 Q7.6 68 7.4 76" c={c} w={1.6} o={1} />
            <Ln d={`M-30 ${hem - 1} C-12 ${hem + 2} 10 ${hem + 3} 28 ${hem}`} c={c} />
          </>
        )}
        {(o === 'denim' || o === 'varsity') && (
          <>
            <Part d="M-6 56 C-2 60 4 60 8 56 L9 115 L-4 115Z" c={L.inner} lw={1.6} />
            {o === 'denim' && <Part d="M-18 70 L-9 70.6 L-9.4 78 L-18 77.4Z" c={c} lw={1.6} />}
            {o === 'denim' && <Ln d="M-24 104 L-5 105 M-17 72 L-17 77" c={mix(c, '#e9b072', 0.6)} w={1} o={0.9} />}
            <Ln d="M-4 60 L-4 114 M9 60 L9 114" c={c} w={1.8} o={0.9} />
            {o === 'varsity' && (
              <>
                <Part d={`M-25 ${hem - 4} C-10 ${hem - 1} 10 ${hem} 23 ${hem - 3} L23 ${hem + 3} C10 ${hem + 6} -10 ${hem + 5} -24 ${hem + 2}Z`} c={mix(c, '#000000', 0.1)} lw={1.4} />
                <text x={-19} y={84} fontSize={14} fontFamily="Georgia, serif" fontWeight={700} fill={L.inner} stroke={mix(L.inner, '#2a2140', 0.5)} strokeWidth={0.6}>
                  S
                </text>
              </>
            )}
          </>
        )}
        {o === 'pajamas' && (
          <>
            <Ln d="M3 58 L4 114" c={c} w={1.6} o={0.9} />
            {[70, 84, 98].map((y) => (
              <circle key={y} cx={5.6} cy={y} r={1.4} fill={mix(c, '#ffffff', 0.5)} stroke={mix(c, '#2a2140', 0.5)} strokeWidth={0.8} />
            ))}
            <Part d="M-7 55 L-13 59 L-3 66 L2 58Z" c={mix(c, '#ffffff', 0.3)} lw={1.4} />
            <Part d="M8 55 L13.6 58.6 L7 66 L4 58Z" c={mix(c, '#ffffff', 0.3)} lw={1.4} />
            {[[-14, 76], [12, 94], [-8, 104], [16, 70]].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r={1.6} fill={mix(c, '#ffffff', 0.55)} />
            ))}
          </>
        )}
        {o === 'tee' && <Ln d="M-7 56 C-3 62 4 62 8 56" c={c} w={1.6} o={0.9} />}
        {o === 'dress' && (
          <>
            <Part d="M-8 55 L-1 64 L6 55 L3 54 L-1 60 L-5 54Z" c={mix(c, '#ffffff', 0.4)} lw={1.4} />
            <Ln d="M-24 104 C-10 107 10 108 23 105" c={c} />
          </>
        )}
        {o === 'overalls' && (
          <>
            <Part d="M-14 76 L16 77 L18 116 L-18 115Z" c={L.bottomC}>
              <Part d="M-6 82 L8 82.4 L8 94 L-6 93.6Z" c={L.bottomC} lw={1.4} />
              <Sh d="M10 76 L20 76 L20 116 L12 116Z" />
            </Part>
            <Part d="M-20 58 L-15 58 L-11 78 L-15 78Z" c={L.bottomC} lw={1.4} />
            <Part d="M12 57 L16 57 L16 78 L12 78Z" c={L.bottomC} lw={1.4} />
            <circle cx={-12.6} cy={77} r={1.6} fill="#e9b072" />
            <circle cx={14} cy={77.4} r={1.6} fill="#e9b072" />
          </>
        )}
      </Part>
      {o === 'varsity' && <Part d="M-9 54 C-5 61 6 61 9 54 C6 52 -6 52 -9 54Z" c={mix(c, '#000000', 0.1)} lw={1.6} />}
      {(o === 'denim' || o === 'varsity') && (
        <>
          <Part d="M-7 55 L-13 59 L-5 74 L-3.6 60Z" c={c} lw={1.6} />
          <Part d="M8 55 L13.6 58.6 L9 70 L8 60Z" c={c} lw={1.6} />
        </>
      )}
      {o === 'sweater' && <Part d="M-9 54 C-5 62 6 62 9 54 C6 52 -6 52 -9 54Z" c={mix(c, '#000000', 0.06)} lw={1.6} />}
      {sitting && null}
    </g>
  );
}

function Hood({ L }: { L: Look }) {
  if (L.outfit !== 'hoodie') return null;
  return (
    <Part d="M-17 57 C-21 46 -8 41 2 43 C14 43 22 47 19 58 C12 53 -6 53 -17 57Z" c={mix(L.top, '#000000', 0.05)}>
      <Sh d="M-20 50 C-8 46 8 46 22 50 L22 60 L-20 60Z" k={1.4} />
    </Part>
  );
}

function Scarf({ L }: { L: Look }) {
  const c = '#c98f86';
  return (
    <g>
      <Part d="M-12 52 C-8 61 10 61 14 52 L15 59 C9 67 -8 67 -14 59Z" c={c}>
        <Ln d="M-6 56 L-6 64 M2 57 L2 65 M9 56 L9 63" c={c} o={0.5} />
      </Part>
      <Part d="M4 62 L10 86 L2 87 L-1 64Z" c={mix(c, '#000000', 0.06)}>
        <Ln d="M3 84 L3 88 M6 84 L6 88" c={c} />
      </Part>
      {L.bag === 'none' && null}
    </g>
  );
}

/* ═════════════════════════ bags ═════════════════════════ */

function BagBehind({ L }: { L: Look }) {
  if (L.bag !== 'backpack') return null;
  return (
    <Part d="M-22 62 C-34 62 -40 74 -40 90 C-40 102 -38 110 -32 112 L-20 112Z" c={L.bagC}>
      <Sh d="M-30 100 L-18 100 L-18 114 L-34 114Z" />
      <Ln d="M-36 92 L-24 92" c={L.bagC} />
    </Part>
  );
}

function BagStraps({ L }: { L: Look }) {
  const ink = mix(L.bagC, '#2a2140', 0.55);
  if (L.bag === 'backpack') return <path d="M-14 57 C-16 70 -19 84 -21 96" stroke={L.bagC} strokeWidth={4.4} fill="none" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 0.6px ${ink})` }} />;
  if (L.bag === 'satchel')
    return (
      <g>
        <path d="M-14 57 L20 106" stroke={ink} strokeWidth={5.6} strokeLinecap="round" />
        <path d="M-14 57 L20 106" stroke={L.bagC} strokeWidth={3.4} strokeLinecap="round" />
        <Part d="M12 100 L34 98 L36 118 L14 120Z" c={L.bagC}>
          <Part d="M12 100 L34 98 L34.6 107 L12.6 109Z" c={mix(L.bagC, '#000000', 0.08)} lw={1.6} />
          <circle cx={24} cy={108} r={1.4} fill="#e9b072" />
        </Part>
      </g>
    );
  if (L.bag === 'tote')
    return (
      <g>
        <path d="M-15 58 L-28 102" stroke={ink} strokeWidth={4.6} strokeLinecap="round" />
        <path d="M-15 58 L-28 102" stroke={L.bagC} strokeWidth={2.6} strokeLinecap="round" />
        <Part d="M-40 100 L-16 99 L-14 126 L-42 127Z" c={L.bagC}>
          <Sh d="M-22 99 L-12 99 L-12 128 L-20 128Z" />
          <Ln d="M-34 108 Q-28 112 -22 108" c={L.bagC} />
        </Part>
      </g>
    );
  return null;
}

/* ═════════════════════════ legs ═════════════════════════ */

function shoeLight(c: string) {
  return parseInt(c.slice(1), 16) > 0xb0b0b0;
}

function Shoe({ L, d, sole, kind }: { L: Look; d: string; sole: string; kind: 'near' | 'far' }) {
  const c = kind === 'far' ? mix(L.shoeC, '#000000', 0.06) : L.shoeC;
  return (
    <g>
      <Part d={d} c={c}>
        <Sh d="M-80 194 L80 194 L80 210 L-80 210Z" k={1.2} />
        <Hi d="M-16 188 C-12 186.6 -8 187 -6 188.6 C-10 189 -13 190 -15 191Z" />
        <Ln d={sole} c={c} w={shoeLight(c) ? 2 : 1.4} o={shoeLight(c) ? 0.9 : 0.6} />
      </Part>
    </g>
  );
}

const SHOES = {
  near: { d: 'M-18.5 185 C-20.5 191 -19 198 -13 199 L1 199 C5 199 7 196 5 193 C2 190 -3 189 -5 185Z', sole: 'M-19.4 194.6 C-14 198.4 -2 199 5.4 196.6' },
  far: { d: 'M13 181 C12 187 14 192 19 193 L31 192 C34 191 34 187 31 185 C28 184 26 183 25 180Z', sole: 'M13 189.6 C18 192.4 26 192.4 33 190' },
};

function ShoeDetail({ L, side }: { L: Look; side: 'near' | 'far' }) {
  const c = L.shoeC;
  const n = side === 'near';
  if (L.shoe === 'boots') return <Part d={n ? 'M-18 172 L-5 172 L-5 188 L-18 188Z' : 'M13 168 L24.6 166.6 L25.4 182 L14 184Z'} c={mix(c, '#000000', n ? 0 : 0.06)} lw={2} />;
  if (L.shoe === 'maryjanes') return <Ln d={n ? 'M-17 189 Q-10 186 -4 188.6' : 'M14 184.6 Q20 182 25 183.6'} c={c} w={1.8} o={1} />;
  if (L.shoe === 'sneakers') return <Ln d={n ? 'M-11 188 l3 -0.6 M-9 190.6 l3 -0.6' : 'M18 184 l3 -0.6 M20 186.4 l3 -0.6'} c={c} w={1.3} o={0.8} />;
  if (L.shoe === 'slippers') return <Ln d={n ? 'M-18 190 Q-10 186 -2 190' : 'M14 186 Q20 182 28 186'} c={c} w={2.4} o={0.4} />;
  return <Ln d={n ? 'M-12 189.6 L-4 189' : 'M18 185.4 L25 184.6'} c={c} w={1.4} o={0.8} />;
}

function LegsStand({ L, walking }: { L: Look; walking?: boolean }) {
  const b = L.bottom;
  const bc = L.bottomC;
  const skirtish = b === 'skirt' || b === 'dress';
  const shorts = b === 'shorts';
  const wide = b === 'wide';
  const shoes = (
    <>
      <Shoe L={L} kind="far" d={SHOES.far.d} sole={SHOES.far.sole} />
      <ShoeDetail L={L} side="far" />
      <Shoe L={L} kind="near" d={SHOES.near.d} sole={SHOES.near.sole} />
      <ShoeDetail L={L} side="near" />
    </>
  );
  if (skirtish || shorts) {
    const top = shorts ? 132 : 142;
    return (
      <g>
        <Part d={`M6 ${top + 4} C9 160 12 172 14 185 L21 183 C20 170 18 158 16 ${top + 3}Z`} c={mix(L.skin, '#000000', 0.06)} />
        <Part d="M12.6 175 L20 174 L21 183 L14 185Z" c={L.inner} lw={1.6} />
        <Part d={`M-17 ${top} C-17 160 -16 176 -15 189 L-7 189 C-7 175 -7 160 -6 ${top + 2}Z`} c={L.skin}>
          <Sh d="M-10 130 C-9 160 -9 176 -8 190 L0 190 L0 130Z" />
        </Part>
        <Part d="M-15.6 178 L-7 178 L-7 189 L-15 189Z" c={L.inner} lw={1.6} />
        {shoes}
        {shorts ? (
          <Part d="M-22 106 L22 108 L25 134 L4 136 L1 124 L-2 136 L-22 134Z" c={bc}>
            <Sh d="M10 106 L28 106 L28 138 L12 138Z" />
            <Ln d="M0 109 L1 122" c={bc} />
          </Part>
        ) : (
          <Part d={b === 'dress' ? 'M-23 100 L22 102 C27 118 30 134 32 148 C14 153 -14 153 -30 147 C-28 132 -25 116 -23 100Z' : 'M-21 104 L21 106 C25 120 28 134 30 146 C14 151 -14 151 -28 145 C-26 132 -24 118 -21 104Z'} c={bc}>
            <Sh d="M10 100 C16 120 20 136 22 152 L36 152 L36 96Z" />
            <Hi d="M-20 108 C-22 120 -24 132 -25 142 L-22 142 C-21 130 -19 118 -17 108Z" />
            {b === 'skirt' ? <Ln d="M-12 108 L-17 147 M-3 108 L-5 149.6 M6 108 L8 149.6 M14 108 L20 148" c={bc} /> : <Ln d="M-8 112 Q-12 130 -14 148 M10 112 Q14 130 18 148" c={bc} />}
            {walking && null}
          </Part>
        )}
      </g>
    );
  }
  const near = wide ? 'M-21 110 C-23 130 -23 160 -22 190 L-3 190 C-3 168 -2 140 1 118Z' : 'M-21 110 C-22 128 -20 146 -18 158 C-17 170 -17 180 -17 189 L-5 189 C-5 179 -5 168 -6 156 C-6 142 -3 128 1 118Z';
  const farL = wide ? 'M0 118 C4 140 8 165 11 186 L28 184 C27 160 24 135 22 112Z' : 'M0 118 C4 130 7 142 9 152 C10 164 12 175 14 185 L25 183 C24 172 23 162 22 152 C21 138 22 124 22 112Z';
  return (
    <g>
      <Part d={farL} c={mix(bc, '#000000', 0.08)}>
        <Ln d={wide ? 'M8 140 Q12 150 12 166' : 'M10 150 Q14 153 20 151'} c={bc} />
      </Part>
      {shoes}
      <Part d={near} c={bc}>
        <Sh d="M-8 116 C-6 140 -6 164 -4 192 L4 192 L4 116Z" />
        <Hi d="M-20 116 C-21 130 -20 146 -18 156 L-16 156 C-17 144 -18 130 -17 116Z" />
        <Ln d={wide ? 'M-12 124 L-12 188' : 'M-16 154 Q-12 156.4 -8 154 M-17 180 Q-11 182 -6 180'} c={bc} />
        {b === 'cargo' && <Part d="M-22 140 L-12 140 L-12 152 L-22 152Z" c={bc} lw={1.6} />}
        {b === 'pajamas' && <Ln d="M-20 130 L-18 186" c={mix(bc, '#ffffff', 0.5)} w={1.4} o={0.8} />}
      </Part>
      {b === 'cargo' && <Part d="M12 142 L20 141 L21 152 L13 153Z" c={mix(bc, '#000000', 0.08)} lw={1.6} />}
      <Part d="M-22 106 L22 108 L23 118 C12 123 -10 123 -22 117Z" c={bc}>
        <Ln d="M0 109 L1 120" c={bc} />
      </Part>
    </g>
  );
}

/** Seated legs (lap at frame y ≈ −9.6): thighs forward on the seat, short shins, feet flat. */
function LegsSit({ L }: { L: Look }) {
  const b = L.bottom;
  const bc = L.bottomC;
  const skirtish = b === 'skirt' || b === 'dress';
  const bareShin = skirtish || b === 'shorts';
  const shin = bareShin ? L.skin : bc;
  const y = 42; // offset from the concept's seated legs
  return (
    <g>
      <Part d={`M28 ${134 + y - 4} C30 ${150 + y - 14} 32 ${158 + y - 14} 32 ${182 + y - 30} L42 ${180 + y - 30} C42 ${166 + y - 22} 41 ${150 + y - 12} 39 ${132 + y - 4}Z`} c={mix(shin, '#000000', 0.1)} />
      <Shoe L={L} kind="far" d="M30 148 C29 154 31 158 35 159 L46 158 C49 157 49 153 46 152 C43 151 41 150 41 147Z" sole="M30 156 C35 158.6 41 158.6 48 156.6" />
      <Part d={`M-4 ${122 + y} L30 ${122 + y} C36 ${122 + y} 39 ${126 + y} 38 ${132 + y} L34 ${136 + y} L0 ${132 + y}Z`} c={mix(bc, '#000000', 0.1)} />
      <Part d={`M18 ${140 + y - 4} C19 ${156 + y - 16} 19 ${172 + y - 26} 19 ${186 + y - 34} L30 ${186 + y - 34} C30 ${172 + y - 26} 31 ${156 + y - 16} 31 ${138 + y - 4}Z`} c={shin}>
        <Sh d="M25 170 L34 170 L34 200 L26 200Z" />
      </Part>
      {bareShin && <Part d={`M19 ${186 + y - 40} L30 ${186 + y - 40} L30 ${186 + y - 34} L19 ${186 + y - 34}Z`} c={L.inner} lw={1.6} />}
      <Shoe L={L} kind="near" d="M17 191 C16 195 18 198.6 23 199 L36 199 C39 198.6 40 195 37 193.6 C34 192.6 31 192 30 189Z" sole="M16.6 196.6 C22 198.6 30 199 38.6 197.6" />
      <Part
        d={
          skirtish
            ? `M-22 ${118 + y} L22 ${120 + y} C28 ${122 + y} 36 ${126 + y} 38 ${134 + y} C38 ${142 + y} 32 ${146 + y} 24 ${146 + y} L-14 ${144 + y} C-22 ${140 + y} -24 ${130 + y} -22 ${118 + y}Z`
            : `M-22 ${120 + y} C-22 ${132 + y} -18 ${140 + y} -10 ${142 + y} L20 ${143 + y} C26 ${143 + y} 31 ${140 + y} 31 ${134 + y} C31 ${128 + y} 27 ${124 + y} 20 ${124 + y} L-6 ${122 + y}Z`
        }
        c={bc}
      >
        <Sh d={`M-30 ${138 + y} C-10 ${142 + y} 10 ${144 + y} 40 ${142 + y} L40 ${150 + y} L-30 ${150 + y}Z`} />
        <Hi d={`M-16 ${122 + y} C0 ${124 + y} 14 ${125 + y} 24 ${126 + y} C14 ${127.4 + y} 0 ${127.4 + y} -16 ${126 + y}Z`} />
        {b === 'skirt' ? <Ln d={`M-6 ${124 + y} L-8 ${143 + y} M6 ${124 + y} L6 ${144 + y} M16 ${125 + y} L20 ${145 + y}`} c={bc} /> : <Ln d={`M14 ${130 + y} Q20 ${134 + y} 26 ${132 + y}`} c={bc} />}
      </Part>
    </g>
  );
}

/* ═════════════════════════ assembly ═════════════════════════ */

function Upper({ L, P, seed, sitting }: { L: Look; P: PoseDef; seed: number; sitting: boolean }) {
  const tilt = P.tilt ?? 0;
  const farFront = !!P.far.front;
  const book = P.hold === 'book';
  const b = -(seed % 40) / 10;
  return (
    <g>
      <Anim type="translate" v={['0 0', '0 -0.8', '0 0']} dur={4.2} begin={b} />
      <HeadBack L={L} tilt={tilt} />
      <BagBehind L={L} />
      {!farFront && <Arm L={L} a={P.far} at={SHOULDER_F} side="far" hold={P.far.grip ? undefined : undefined} />}
      <Part d="M-7 34 C-7 48 -7 54 -8 60 L8 60 C7 54 6 48 6 36Z" c={L.skin}>
        <Sh d="M-10 34 C-6 48 4 50 10 42 L10 34Z" k={1.6} />
      </Part>
      <Top L={L} sitting={sitting} />
      <Hood L={L} />
      {L.acc === 'scarf' && <Scarf L={L} />}
      {hairOverBody(L)}
      <BagStraps L={L} />
      {farFront && <Arm L={L} a={P.far} at={SHOULDER_F} side="far" />}
      <g>
        {P.hop && null}
        <Head L={L} mode={P.face} seed={seed} tilt={tilt} />
      </g>
      {book && <Book />}
      <Arm L={L} a={P.near} at={SHOULDER_N} side="near" hold={P.hold} />
    </g>
  );
}

export interface LofiAvatarProps {
  cfg: AvatarConfig;
  pose?: Pose;
  scale?: number;
  facing?: 'left' | 'right';
  seated?: boolean;
  snack?: 'cookie' | 'mug';
}

/** The avatar in the app's frame: feet on y = 0, ~58 units tall. */
export function LofiAvatar({ cfg, pose = 'stand', scale = 1, facing, seated, snack = 'cookie' }: LofiAvatarProps) {
  const R = useRender();
  const L = look(cfg);
  const base = POSES[pose] ?? POSES.stand;
  const sitting = base.sit || !!seated;
  let P: PoseDef = base;
  if (pose === 'eat' && snack === 'mug') P = { ...base, hold: 'mug' };
  if (sitting && !base.sit) {
    // forced to sit: keep the gesture's arms unless they hang (then rest them on the lap)
    P = { ...P, near: P.near === HANG_N ? LAP_N : P.near, far: P.far === HANG_F ? LAP_F : P.far, hop: false };
  }
  const seed = seedOf(`${cfg.skin}${cfg.hair}${cfg.hairColor}${cfg.outfit}${cfg.outfitColor}`);
  const [bx, by] = sitting ? [1, 1] : R.body;
  const flip = facing === 'left' ? -1 : 1;
  const k = K * scale;
  const bodyT = `translate(0 ${FEET}) scale(${bx} ${by}) translate(0 ${-FEET})`;
  const neckUp = sitting ? 0 : -(FEET - 50) * (by - 1);
  const hop = P.hop ? <Anim type="translate" v={['0 0', '0 -8', '0 0', '0 0']} kt={[0, 0.35, 0.7, 1]} dur={0.9} /> : null;
  return (
    <g transform={`scale(${(k * flip).toFixed(4)} ${k.toFixed(4)}) translate(0 ${-FEET})`} data-avatar="lofi" className="sl-noink">
      <ellipse cx={sitting ? 12 : 4} cy={FEET - 1} rx={sitting ? 34 : 30} ry={4.4} fill={R.shadeC} opacity={0.14} />
      {sitting ? (
        <g>
          <LegsSit L={L} />
          <g transform={`translate(0 ${SIT_UP}) rotate(${P.lean ?? 0} 0 110)`}>
            <Upper L={L} P={P} seed={seed} sitting />
          </g>
        </g>
      ) : (
        <g>
          {hop}
          <g transform={bodyT}>
            <LegsStand L={L} walking={pose === 'walk'} />
          </g>
          <g transform={bodyT}>
            <g transform={`translate(0 ${neckUp / by})`}>
              <Upper L={L} P={P} seed={seed} sitting={false} />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}
