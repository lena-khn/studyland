/**
 * The doll rig: one shared skeleton for every avatar and every outfit.
 *
 *   root ─ body (bob, lean, sway)
 *          ├─ legL / legR       (hip pivots)
 *          ├─ armL / armR       (shoulder pivots; hand slot at the tip)
 *          └─ neck → head       (nod, tilt, turn)
 *
 * Poses are target joint angles tuned for chibi proportions (short arms reach
 * a table only when it is at chest height, legs fold straight forward when
 * sitting, hands meet in front of the chest when holding a book). Motion is
 * layered on top procedurally (breathing, walk cycle, typing taps, page turns,
 * sips) and every joint eases toward its target, so switching activity is a
 * smooth transition, never a snap.
 */
import type { Expression } from '@/assets/characters';

export type DollPose =
  | 'idle'
  | 'walk'
  | 'type'
  | 'write'
  | 'read'
  | 'sip'
  | 'think'
  | 'wave'
  | 'sleep'
  | 'stretch'
  | 'cheer'
  | 'garden'
  | 'cook'
  | 'build'
  | 'pet'
  | 'relax';

export const DOLL_POSES: DollPose[] = ['idle', 'walk', 'wave', 'type', 'write', 'read', 'sip', 'think', 'relax', 'stretch', 'sleep', 'cheer', 'garden', 'cook', 'build', 'pet'];

export type Emotion = 'happy' | 'focus' | 'curious' | 'sleepy' | 'excited' | 'relaxed' | 'surprised' | 'celebrate';
export const EMOTIONS: Emotion[] = ['happy', 'focus', 'curious', 'sleepy', 'excited', 'relaxed', 'surprised', 'celebrate'];

export type Held = 'none' | 'pencil' | 'mug' | 'book' | 'can' | 'pan' | 'hammer';

export interface Joints {
  bodyY: number;
  lean: number; // + forward
  sway: number; // side roll
  turn: number; // body yaw
  headX: number; // + nod down
  headZ: number; // tilt
  headY: number; // look left/right
  armLX: number; // − forward
  armLZ: number; // + outward
  armRX: number;
  armRZ: number; // − outward
  legLX: number; // − forward
  legRX: number;
  hand: number; // free channel: page flip / tool swing 0..1
}

export const ZERO: Joints = { bodyY: 0, lean: 0, sway: 0, turn: 0, headX: 0, headZ: 0, headY: 0, armLX: 0, armLZ: 0.12, armRX: 0, armRZ: -0.12, legLX: 0, legRX: 0, hand: 0 };

export interface Face {
  /** eye openness 0..1.2 */
  open: number;
  /** eye shape mode */
  eyes: 'open' | 'arc' | 'closed' | 'wink';
  mouth: 'v' | 'smile' | 'open' | 'o' | 'flat' | 'grin';
  /** brow raise (+ up) and inner-angle (+ worried / − focused) */
  brow: number;
  browTilt: number;
  blush: number;
  /** where the pupils' highlights sit: look direction (−1..1) */
  lookX: number;
  lookY: number;
  sparkle: boolean;
}

export function heldFor(pose: DollPose, seated: boolean): { right: Held; left: Held; table: 'laptop' | 'notebook' | 'none' } {
  switch (pose) {
    case 'type':
      return { right: 'none', left: 'none', table: 'laptop' };
    case 'write':
      return { right: 'pencil', left: 'none', table: 'notebook' };
    case 'read':
      return { right: 'none', left: 'book', table: 'none' };
    case 'sip':
      return { right: 'mug', left: 'none', table: 'none' };
    case 'garden':
      return { right: 'can', left: 'none', table: 'none' };
    case 'cook':
      return { right: 'pan', left: 'none', table: 'none' };
    case 'build':
      return { right: 'hammer', left: 'none', table: 'none' };
    default:
      return { right: 'none', left: 'none', table: seated ? 'none' : 'none' };
  }
}

/** The face each activity naturally wears. */
export function emotionFor(pose: DollPose): Emotion | null {
  switch (pose) {
    case 'type':
    case 'write':
    case 'read':
      return 'focus';
    case 'sip':
    case 'relax':
    case 'stretch':
      return 'relaxed';
    case 'think':
      return 'curious';
    case 'sleep':
      return 'sleepy';
    case 'cheer':
      return 'celebrate';
    case 'wave':
    case 'walk':
    case 'garden':
    case 'cook':
    case 'pet':
      return 'happy';
    case 'build':
      return 'excited';
    default:
      return null;
  }
}

export function faceFor(emotion: Emotion | null, base: Expression): Face {
  const f: Face = { open: 1, eyes: 'open', mouth: 'v', brow: 0, browTilt: 0, blush: 0.55, lookX: 0, lookY: 0, sparkle: false };
  if (!emotion) {
    switch (base) {
      case 'grin':
        return { ...f, mouth: 'grin', blush: 0.7 };
      case 'calm':
        return { ...f, open: 0.86, mouth: 'smile', blush: 0.45 };
      case 'wink':
        return { ...f, eyes: 'wink', mouth: 'smile', blush: 0.65 };
      case 'joy':
        return { ...f, eyes: 'arc', mouth: 'open', blush: 0.8 };
      case 'shy':
        return { ...f, open: 0.9, mouth: 'flat', blush: 1, lookY: -0.5, lookX: 0.3, brow: 0.02, browTilt: 0.15 };
      default:
        return f;
    }
  }
  switch (emotion) {
    case 'happy':
      return { ...f, mouth: base === 'grin' ? 'grin' : 'smile', blush: 0.7, brow: 0.01 };
    case 'focus':
      return { ...f, open: 0.8, mouth: 'flat', brow: -0.004, browTilt: -0.07, blush: 0.45, lookY: -0.6 };
    case 'curious':
      return { ...f, open: 1.06, mouth: 'o', brow: 0.025, browTilt: 0.1, lookX: 0.5, lookY: 0.55, blush: 0.5 };
    case 'sleepy':
      return { ...f, eyes: 'closed', mouth: 'o', brow: -0.005, blush: 0.6 };
    case 'excited':
      return { ...f, open: 1.12, mouth: 'grin', brow: 0.02, blush: 0.85, sparkle: true };
    case 'relaxed':
      return { ...f, eyes: 'arc', mouth: 'smile', blush: 0.65 };
    case 'surprised':
      return { ...f, open: 1.18, mouth: 'o', brow: 0.035, blush: 0.5 };
    case 'celebrate':
      return { ...f, eyes: 'arc', mouth: 'open', brow: 0.02, blush: 0.95, sparkle: true };
  }
}

const s = Math.sin;
/** Breathing, and the slow sway every idle-ish pose uses (one sixth of it), so loops are seamless. */
const BREATH = 2.1;
const SLOW = BREATH / 6;

/**
 * Seamless loop length (s) and frame count for pre-rendered sprite strips of
 * each pose. Every motion term in posePose repeats within its loop.
 */
export const SPRITE_LOOPS: Record<DollPose, { L: number; N: number }> = {
  idle: { L: (2 * Math.PI) / SLOW, N: 12 },
  relax: { L: (2 * Math.PI) / SLOW, N: 12 },
  think: { L: (2 * Math.PI) / SLOW, N: 12 },
  sleep: { L: (2 * Math.PI) / SLOW, N: 10 },
  stretch: { L: (2 * Math.PI) / SLOW, N: 12 },
  walk: { L: (2 * Math.PI) / 8.2, N: 8 },
  type: { L: (2 * Math.PI) / 7.5, N: 8 },
  write: { L: (2 * Math.PI) / 4.5, N: 10 },
  read: { L: 7, N: 14 },
  sip: { L: 9, N: 16 },
  wave: { L: (2 * Math.PI) / 4.5, N: 10 },
  cheer: { L: (2 * Math.PI) / 6, N: 8 },
  garden: { L: (2 * Math.PI) / 1.6, N: 12 },
  cook: { L: Math.PI, N: 12 },
  build: { L: (2 * Math.PI) / 7, N: 8 },
  pet: { L: (2 * Math.PI) / 5, N: 8 },
};

/**
 * Target joints for a pose at time t (seconds). `seated` changes legs and
 * lets arms rest on a table at shoulder height; `sofa` leans back.
 */
export function posePose(pose: DollPose, t: number, seated: boolean, sofa: boolean): Joints {
  const j: Joints = { ...ZERO };
  const breathe = s(t * BREATH);
  j.bodyY = 0.004 * breathe;
  j.headX = 0.02 * s(t * BREATH + 0.6);
  if (seated) {
    j.legLX = -1.5 + 0.06 * s(t * SLOW);
    j.legRX = -1.5 + 0.06 * s(t * SLOW + 2.2); // dangling feet swing a little
    if (sofa) j.lean = -0.12;
  }
  switch (pose) {
    case 'walk': {
      const w = t * 8.2;
      j.legLX = 0.62 * s(w);
      j.legRX = -0.62 * s(w);
      j.armLX = -0.55 * s(w);
      j.armRX = 0.55 * s(w);
      j.armLZ = 0.18;
      j.armRZ = -0.18;
      j.bodyY = 0.018 * Math.abs(s(w));
      j.sway = 0.05 * s(w);
      j.lean = 0.05;
      j.headZ = -0.03 * s(w);
      break;
    }
    case 'type': {
      j.lean = 0.12;
      j.headX = 0.22 + 0.02 * s(t * SLOW);
      const arm = seated ? -0.92 : -1.25;
      j.armLX = arm + 0.07 * Math.max(0, s(t * 15));
      j.armRX = arm + 0.07 * Math.max(0, s(t * 15 + Math.PI));
      j.armLZ = -0.3;
      j.armRZ = 0.3;
      break;
    }
    case 'write': {
      j.lean = 0.14;
      j.headX = 0.28;
      j.headZ = 0.1;
      j.armRX = (seated ? -0.86 : -1.2) + 0.04 * s(t * 9);
      j.armRZ = 0.24 + 0.06 * s(t * 4.5);
      j.armLX = seated ? -0.9 : -1.2;
      j.armLZ = -0.42;
      j.hand = 0.5 + 0.5 * s(t * 9);
      break;
    }
    case 'read': {
      j.lean = 0.06;
      j.headX = 0.2;
      j.armLX = -1.15;
      j.armLZ = -0.5;
      j.armRX = -1.15;
      j.armRZ = 0.5;
      // a page turn every ~7 s: the right hand sweeps across
      const cyc = (t % 7) / 7;
      const flip = cyc > 0.82 ? s(((cyc - 0.82) / 0.18) * Math.PI) : 0;
      j.armRZ += 0.25 * flip;
      j.hand = cyc > 0.82 ? (cyc - 0.82) / 0.18 : 0;
      j.headY = -0.06 * flip;
      break;
    }
    case 'sip': {
      // a slow cycle: hold, lift to the mouth, sip, lower
      const cyc = (t % 9) / 9;
      const up = cyc < 0.15 ? 0 : cyc < 0.3 ? (cyc - 0.15) / 0.15 : cyc < 0.6 ? 1 : cyc < 0.75 ? 1 - (cyc - 0.6) / 0.15 : 0;
      const e = up * up * (3 - 2 * up);
      j.armRX = (seated ? -0.85 : -1.0) - 1.35 * e;
      j.armRZ = 0.3 + 0.14 * e;
      j.armLX = seated ? -0.85 : -0.2;
      j.armLZ = seated ? -0.4 : 0.1;
      j.headX = 0.08 - 0.2 * e;
      j.lean = -0.04 * e;
      break;
    }
    case 'think': {
      j.armRX = -2.15;
      j.armRZ = 0.55;
      j.armLX = seated ? -0.85 : -0.35;
      j.armLZ = seated ? -0.45 : -0.3;
      j.headZ = 0.14 + 0.03 * s(t * SLOW);
      j.headX = -0.06;
      j.headY = 0.08 * s(t * SLOW + 1);
      break;
    }
    case 'wave': {
      // chibi arms are shorter than the head is tall: wave beside the cheek, not overhead
      j.armRX = -2.05;
      j.armRZ = -0.95 + 0.38 * s(t * 9);
      j.headZ = 0.1;
      j.sway = 0.03 * s(t * 4.5);
      break;
    }
    case 'sleep': {
      if (seated) {
        j.lean = 0.5;
        j.headX = 0.42;
        j.headZ = 0.35;
        j.armLX = -1.15;
        j.armLZ = -0.7;
        j.armRX = -1.15;
        j.armRZ = 0.7;
      } else {
        j.headX = 0.3;
        j.headZ = 0.2;
      }
      j.bodyY = 0.008 * s(t * SLOW);
      break;
    }
    case 'stretch': {
      const k = 0.5 + 0.5 * s(t * SLOW);
      j.armLX = -0.45;
      j.armRX = -0.45;
      j.armLZ = 2.05 + 0.2 * k;
      j.armRZ = -2.05 - 0.2 * k;
      j.lean = -0.1 * k;
      j.headX = -0.18 * k;
      j.bodyY = 0.01 * k;
      break;
    }
    case 'cheer': {
      const h = Math.abs(s(t * 6));
      j.bodyY = seated ? 0.01 * h : 0.07 * h;
      j.armLX = -0.6;
      j.armRX = -0.6;
      j.armLZ = 2.0 + 0.25 * s(t * 12);
      j.armRZ = -2.0 - 0.25 * s(t * 12);
      j.headX = -0.1;
      j.legLX = seated ? j.legLX : -0.2 * h;
      j.legRX = seated ? j.legRX : -0.2 * h;
      break;
    }
    case 'garden': {
      j.lean = 0.12;
      j.headX = 0.25;
      j.armRX = -0.95;
      j.armRZ = 0.1;
      j.hand = 0.5 + 0.5 * s(t * 1.6);
      j.armLX = -0.3;
      j.armLZ = 0.25;
      break;
    }
    case 'cook': {
      j.armRX = -1.25 + 0.15 * Math.max(0, s(t * 4));
      j.armRZ = 0.12;
      j.armLX = -1.1 + 0.08 * s(t * 6);
      j.armLZ = -0.3 + 0.12 * s(t * 6);
      j.headX = 0.2;
      j.hand = Math.max(0, s(t * 4));
      break;
    }
    case 'build': {
      const hit = Math.pow(0.5 + 0.5 * s(t * 7), 3);
      j.armRX = -2.4 + 1.5 * hit;
      j.armRZ = 0.12;
      j.armLX = -0.9;
      j.armLZ = -0.3;
      j.lean = 0.12;
      j.headX = 0.25;
      break;
    }
    case 'pet': {
      j.lean = 0.3;
      j.headX = 0.32;
      j.armRX = -0.85 + 0.12 * s(t * 5);
      j.armRZ = 0.15;
      j.armLX = -0.5;
      j.armLZ = 0.1;
      break;
    }
    case 'relax': {
      j.lean = seated ? -0.16 : 0;
      j.headZ = 0.12 + 0.03 * s(t * SLOW);
      j.armLZ = 0.32;
      j.armRZ = -0.32;
      j.armLX = seated ? -0.5 : 0;
      j.armRX = seated ? -0.5 : 0;
      break;
    }
    default: {
      // idle: a gentle look-around and weight shift
      j.headY = 0.12 * s(t * SLOW);
      j.headZ = 0.04 * s(t * SLOW + 1);
      j.sway = 0.015 * s(t * BREATH);
      if (seated) {
        j.armLX = -0.78;
        j.armRX = -0.78;
        j.armLZ = -0.2;
        j.armRZ = 0.2;
      }
    }
  }
  return j;
}

/** Ease current joints toward targets (frame-rate independent). */
export function easeJoints(cur: Joints, target: Joints, dt: number, rate = 9) {
  const k = 1 - Math.exp(-dt * rate);
  for (const key of Object.keys(cur) as Array<keyof Joints>) cur[key] += (target[key] - cur[key]) * k;
}

/** Deterministic blink schedule per doll: returns eyelid closure 0..1. */
export function blinkAt(t: number, seed: number) {
  const period = 3.2 + (seed % 23) / 10;
  const ph = (t + (seed % 97) * 0.37) % period;
  const d = 0.16;
  if (ph > d) {
    // an occasional double blink
    if (seed % 3 === 0 && ph > 0.28 && ph < 0.28 + d) return Math.sin(((ph - 0.28) / d) * Math.PI);
    return 0;
  }
  return Math.sin((ph / d) * Math.PI);
}
