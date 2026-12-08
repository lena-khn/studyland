/**
 * <Critter> — the companion animals, sculpted in the same language as the
 * dolls: an oversized soft head, a tiny round body, stubby paws, glossy domed
 * eyes with two highlights, blush and satin/plush materials. One shared
 * builder; each species is a small spec (ears, muzzle, markings, tail).
 *
 * Moods: idle (breathing, ear flicks, blinks), walk (a little waddle-hop),
 * sit, sleep (curled, eyes closed, slow breathing), play / happy (bounces).
 */
import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { lumpGeometry, radial, roundedBox, taperedTube } from './geom';
import { blushTexture, mat, shade } from './materials';
import { blinkAt } from './rig';

export type Species = 'panda' | 'llama' | 'bunny' | 'cat' | 'bear' | 'capybara' | 'duck' | 'frog' | 'fox' | 'hamster' | 'dog' | 'penguin';
export const SPECIES: Species[] = ['panda', 'llama', 'bunny', 'cat', 'bear', 'capybara', 'duck', 'frog', 'fox', 'hamster'];
export type CritterMood3D = 'idle' | 'walk' | 'sit' | 'sleep' | 'play' | 'happy' | 'work';

/** Seamless sprite loops per mood (all motion terms repeat within L). */
export const CRITTER_LOOPS: Record<CritterMood3D, { L: number; N: number }> = {
  idle: { L: (2 * Math.PI) / 0.55, N: 12 },
  sit: { L: (2 * Math.PI) / 0.55, N: 12 },
  sleep: { L: (2 * Math.PI) / 0.55, N: 10 },
  walk: { L: (2 * Math.PI) / 9, N: 8 },
  play: { L: (2 * Math.PI) / 5, N: 8 },
  happy: { L: (2 * Math.PI) / 5, N: 8 },
  work: { L: (2 * Math.PI) / 3, N: 8 },
};

type Ears = 'round' | 'cat' | 'fox' | 'bunny' | 'llama' | 'floppy' | 'tiny' | 'none';
type Muzzle = 'soft' | 'snout' | 'beak' | 'none';
type Tail = 'none' | 'ball' | 'curl' | 'bushy' | 'tuft' | 'stub';

interface Spec {
  fur: string;
  belly: string;
  accent?: string; // ears/limbs/markings
  head: [number, number, number];
  body: [number, number, number];
  ears: Ears;
  muzzle: Muzzle;
  tail: Tail;
  eyeU: number;
  eyeV: number;
  eyeR: number;
  neck?: number;
  patches?: boolean; // panda eye patches
  topper?: 'yuzu' | 'tuft' | 'leaf' | 'wool';
  /** a long blunt snout (capybara) */
  blunt?: boolean;
  froggy?: boolean;
  wool?: boolean;
}

const SPECS: Record<Species, Spec> = {
  panda: { fur: '#fbf8f2', belly: '#fbf8f2', accent: '#2e2a2e', head: [0.17, 0.15, 0.15], body: [0.12, 0.11, 0.105], ears: 'round', muzzle: 'soft', tail: 'ball', eyeU: 0.42, eyeV: -0.08, eyeR: 0.032, patches: true },
  llama: { fur: '#fbf1e1', belly: '#fffaf1', accent: '#f2c9a5', head: [0.13, 0.135, 0.135], body: [0.12, 0.115, 0.13], ears: 'llama', muzzle: 'snout', tail: 'tuft', eyeU: 0.45, eyeV: 0.02, eyeR: 0.029, neck: 0.15, wool: true, topper: 'wool' },
  bunny: { fur: '#fffaf3', belly: '#fffaf3', accent: '#ffc4cf', head: [0.16, 0.145, 0.145], body: [0.115, 0.105, 0.1], ears: 'bunny', muzzle: 'soft', tail: 'ball', eyeU: 0.44, eyeV: -0.06, eyeR: 0.031 },
  cat: { fur: '#ffc99c', belly: '#fff4e6', accent: '#f4a874', head: [0.17, 0.145, 0.15], body: [0.11, 0.105, 0.105], ears: 'cat', muzzle: 'soft', tail: 'curl', eyeU: 0.45, eyeV: -0.06, eyeR: 0.033 },
  bear: { fur: '#cf9a6c', belly: '#f3d6b5', accent: '#b9805a', head: [0.17, 0.15, 0.15], body: [0.125, 0.115, 0.11], ears: 'round', muzzle: 'snout', tail: 'ball', eyeU: 0.42, eyeV: -0.04, eyeR: 0.03 },
  capybara: { fur: '#c99b6c', belly: '#d9b38a', accent: '#a87a52', head: [0.15, 0.125, 0.16], body: [0.135, 0.105, 0.145], ears: 'tiny', muzzle: 'snout', tail: 'none', eyeU: 0.55, eyeV: 0.2, eyeR: 0.024, topper: 'yuzu', blunt: true },
  duck: { fur: '#ffe27a', belly: '#fff2b8', accent: '#ff9f43', head: [0.15, 0.14, 0.14], body: [0.12, 0.105, 0.115], ears: 'none', muzzle: 'beak', tail: 'tuft', eyeU: 0.42, eyeV: 0.0, eyeR: 0.03, topper: 'tuft' },
  frog: { fur: '#93d47d', belly: '#e6f5c9', accent: '#6fb85d', head: [0.18, 0.12, 0.15], body: [0.12, 0.1, 0.11], ears: 'none', muzzle: 'none', tail: 'none', eyeU: 0.5, eyeV: 0.55, eyeR: 0.035, froggy: true, topper: 'leaf' },
  fox: { fur: '#f69a57', belly: '#fff4e6', accent: '#4a3436', head: [0.165, 0.145, 0.15], body: [0.11, 0.105, 0.105], ears: 'fox', muzzle: 'snout', tail: 'bushy', eyeU: 0.45, eyeV: -0.03, eyeR: 0.03 },
  hamster: { fur: '#f7bd7c', belly: '#fff4e6', accent: '#e9a35f', head: [0.165, 0.14, 0.15], body: [0.13, 0.12, 0.12], ears: 'tiny', muzzle: 'soft', tail: 'none', eyeU: 0.44, eyeV: -0.02, eyeR: 0.028 },
  dog: { fur: '#f4d4a6', belly: '#fff6e8', accent: '#c58f5d', head: [0.17, 0.15, 0.15], body: [0.115, 0.11, 0.11], ears: 'floppy', muzzle: 'snout', tail: 'stub', eyeU: 0.43, eyeV: -0.04, eyeR: 0.031 },
  penguin: { fur: '#55689a', belly: '#fffaf3', accent: '#ffb347', head: [0.16, 0.15, 0.15], body: [0.13, 0.12, 0.12], ears: 'none', muzzle: 'beak', tail: 'none', eyeU: 0.38, eyeV: -0.02, eyeR: 0.028 },
};

const KIND_ALIAS: Record<string, Species> = { duckling: 'duck', star: 'duck', cloud: 'bunny' };
export function speciesOf(kind: string): Species {
  return (SPECS as Record<string, Spec>)[kind] ? (kind as Species) : KIND_ALIAS[kind] ?? 'cat';
}

const memo2 = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!memo2.has(key)) memo2.set(key, make());
  return memo2.get(key) as T;
}

/** Superellipsoid surface radius for (a, b, c). */
const ellR = (a: number, b: number, c: number, d: THREE.Vector3, n = 2.2) => Math.pow(Math.abs(d.x / a) ** n + Math.abs(d.y / b) ** n + Math.abs(d.z / c) ** n, -1 / n);
function surf(a: number, b: number, c: number, u: number, v: number, lift = 0) {
  const d = new THREE.Vector3(Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v));
  return d.multiplyScalar(ellR(a, b, c, d) + lift);
}

function headGeo(sp: Species) {
  const s = SPECS[sp];
  return once(`ch:${sp}`, () =>
    radial((d) => {
      const [a, b, c] = s.head;
      let r = ellR(a, b, c, d);
      // chubby cheeks, low on the face
      r *= 1 + 0.08 * Math.exp(-((d.y + 0.35) ** 2) / 0.05) * Math.max(0, d.z);
      if (sp === 'hamster') r *= 1 + 0.12 * Math.exp(-((d.y + 0.3) ** 2) / 0.04) * Math.pow(Math.abs(d.x), 1.5);
      if (s.froggy) r *= 1 + 0.06 * Math.max(0, -d.y);
      if (s.wool) r *= 1 + 0.03 * Math.pow(Math.abs(Math.sin(d.x * 14) * Math.sin(d.y * 13) * Math.sin(d.z * 14 + 1)), 0.5) * Math.max(0, d.y + 0.2);
      return r;
    }, 72, 54),
  );
}

function bodyGeo(sp: Species) {
  const s = SPECS[sp];
  return once(`cb:${sp}`, () => {
    const g = radial((d) => {
      const [a, b, c] = s.body;
      let r = ellR(a, b, c, d, 2.1);
      r *= 1 - 0.1 * Math.max(0, d.y) ** 2; // narrower shoulders, pear shape
      if (s.wool) r *= 1 + 0.05 * Math.pow(Math.abs(Math.sin(d.x * 12) * Math.sin(d.y * 11 + 2) * Math.sin(d.z * 12)), 0.5);
      return r;
    }, 48, 36);
    return g;
  });
}

function earGeos(sp: Species) {
  const s = SPECS[sp];
  return once(`ce:${sp}`, (): { outer: THREE.BufferGeometry; inner?: THREE.BufferGeometry; pos: [number, number, number]; rot: [number, number, number] } | null => {
    const [a, b] = s.head;
    switch (s.ears) {
      case 'round': {
        const outer = lumpGeometry(1, 0, 0);
        outer.scale(0.055, 0.052, 0.03);
        const inner = lumpGeometry(1, 0, 0);
        inner.scale(0.032, 0.03, 0.015);
        inner.translate(0, -0.004, 0.018);
        return { outer, inner, pos: [a * 0.72, b * 0.86, -0.01], rot: [0, 0, -0.35] };
      }
      case 'tiny': {
        const outer = lumpGeometry(1, 0, 0);
        outer.scale(0.03, 0.026, 0.018);
        const inner = lumpGeometry(1, 0, 0);
        inner.scale(0.018, 0.015, 0.008);
        inner.translate(0, 0, 0.012);
        return { outer, inner, pos: [a * 0.72, b * 0.88, -0.02], rot: [0, 0.3, -0.4] };
      }
      case 'cat':
      case 'fox': {
        const big = s.ears === 'fox' ? 1.25 : 1;
        const cone = new THREE.ConeGeometry(0.05 * big, 0.085 * big, 24, 6);
        // soften the tip and puff the base so it reads plush, not geometric
        const p = cone.attributes.position as THREE.BufferAttribute;
        const v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const t = (v.y + 0.0425 * big) / (0.085 * big);
          const k = 1 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.2));
          p.setXYZ(i, v.x * k, v.y - 0.01 * t * t, v.z * k * 0.55);
        }
        cone.computeVertexNormals();
        const inner = new THREE.ConeGeometry(0.03 * big, 0.06 * big, 16);
        inner.scale(1, 1, 0.3);
        inner.translate(0, -0.008, 0.016);
        return { outer: cone, inner, pos: [a * 0.62, b * 0.95, -0.01], rot: [-0.1, 0, -0.38] };
      }
      case 'bunny': {
        const outer = lumpGeometry(1, 0, 0);
        outer.scale(0.04, 0.12, 0.025);
        outer.translate(0, 0.1, 0);
        const inner = lumpGeometry(1, 0, 0);
        inner.scale(0.022, 0.09, 0.01);
        inner.translate(0, 0.1, 0.017);
        return { outer, inner, pos: [a * 0.42, b * 0.8, -0.01], rot: [-0.15, 0, -0.18] };
      }
      case 'llama': {
        const outer = lumpGeometry(1, 0, 0);
        outer.scale(0.024, 0.075, 0.02);
        outer.rotateZ(0.25);
        outer.translate(0, 0.06, 0);
        const inner = lumpGeometry(1, 0, 0);
        inner.scale(0.013, 0.05, 0.008);
        inner.translate(0, 0.055, 0.013);
        return { outer, inner, pos: [a * 0.6, b * 0.82, -0.02], rot: [0, 0.2, -0.45] };
      }
      case 'floppy': {
        const outer = lumpGeometry(1, 0, 0);
        outer.scale(0.04, 0.075, 0.022);
        outer.translate(0, -0.05, 0);
        return { outer, pos: [a * 0.85, b * 0.6, -0.01], rot: [0, 0.2, 0.35] };
      }
      default:
        return null;
    }
  });
}

function tailGeo(sp: Species) {
  const s = SPECS[sp];
  return once(`ct:${sp}`, (): THREE.BufferGeometry | null => {
    const [, , c] = s.body;
    switch (s.tail) {
      case 'ball': {
        const g = lumpGeometry(0.038, 0, 0.08);
        g.translate(0, 0.07, -c - 0.01);
        return g;
      }
      case 'curl':
        return taperedTube(
          [new THREE.Vector3(0, 0.05, -c + 0.01), new THREE.Vector3(0.01, 0.07, -c - 0.06), new THREE.Vector3(0.03, 0.15, -c - 0.07), new THREE.Vector3(0.06, 0.19, -c - 0.03)],
          (t) => 0.022 * (1 - 0.35 * t),
          28,
          12,
        );
      case 'bushy': {
        const g = lumpGeometry(1, 0, 0);
        g.scale(0.05, 0.05, 0.1);
        g.rotateX(-0.7);
        g.translate(0, 0.1, -c - 0.06);
        return g;
      }
      case 'tuft': {
        const g = lumpGeometry(1, 0, 0);
        g.scale(0.03, 0.035, 0.03);
        g.translate(0, 0.08, -c - 0.005);
        return g;
      }
      case 'stub': {
        const g = taperedTube([new THREE.Vector3(0, 0.07, -c + 0.01), new THREE.Vector3(0, 0.1, -c - 0.03), new THREE.Vector3(0, 0.13, -c - 0.04)], (t) => 0.018 * (1 - 0.4 * t), 16, 10);
        return g;
      }
      default:
        return null;
    }
  });
}

export interface CritterProps {
  kind: string;
  mood?: CritterMood3D;
  color?: string;
  seed?: number;
  shadows?: boolean;
  /** render the exact pose at this time (sprite frames) */
  fixedTime?: number;
  /** Where to look, -1..1 on each axis (screen space, +y = up). Read every frame, so pass a stable mutable ref. */
  gaze?: { current: { x: number; y: number } };
}

export const Critter = memo(function Critter({ kind, mood = 'idle', color, seed = 3, shadows = true, fixedTime, gaze }: CritterProps) {
  const sp = speciesOf(kind);
  const s = SPECS[sp];
  const fur = color && !s.patches ? color : s.fur;
  const [ha, hb, hc] = s.head;
  const [ba, bb, bc] = s.body;
  const headY = bb * 2 + (s.neck ?? 0) + hb * 0.72;

  const root = useRef<THREE.Group | null>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const earL = useRef<THREE.Group>(null);
  const earR = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const arcs = useRef<THREE.Group>(null);
  const feet = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const paws = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const fixedRef = useRef(fixedTime);
  fixedRef.current = fixedTime;

  const furM = mat('cloth', fur);
  const bellyM = mat('cloth', s.patches ? '#fbf8f2' : s.belly);
  const accentM = mat('cloth', s.accent ?? shade(fur, -0.08));
  const innerM = mat('cloth', s.ears === 'bunny' || s.ears === 'cat' ? '#ffc4cf' : shade(fur, -0.05));
  const eyeM = mat('eye', '#211a1f');
  const white = mat('shine', '#ffffff');
  const noseM = mat('lacquer', sp === 'bunny' || sp === 'cat' || sp === 'hamster' ? '#f08a9c' : '#3a2c2e');
  const blushM = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff8fa0', map: blushTexture(), transparent: true, depthWrite: false, opacity: 0.55 }), []);

  const geo = useMemo(() => {
    const eyeP = (side: number) => surf(ha, hb, hc, side * s.eyeU, s.eyeV, s.froggy ? 0.02 : -0.004);
    const eye = new THREE.SphereGeometry(1, 28, 20);
    eye.scale(s.eyeR, s.eyeR * 1.15, s.eyeR * 0.55);
    const hl = new THREE.SphereGeometry(s.eyeR * 0.32, 12, 8);
    const hl2 = new THREE.SphereGeometry(s.eyeR * 0.15, 10, 6);
    const arc = new THREE.TorusGeometry(s.eyeR * 0.85, s.eyeR * 0.16, 6, 18, Math.PI);
    const muzzleP = surf(ha, hb, hc, 0, -0.32, -0.012);
    const blushP = (side: number) => surf(ha, hb, hc, side * 0.7, -0.3, 0.002);
    return { eyeP, eye, hl, hl2, arc, muzzleP, blushP };
  }, [sp, ha, hb, hc, s.eyeU, s.eyeV, s.eyeR, s.froggy]);

  const ears = earGeos(sp);
  const tailG = tailGeo(sp);

  useFrame((st, dt) => {
    const fixed = fixedRef.current != null;
    const t = fixed ? fixedRef.current! : st.clock.elapsedTime + (seed % 100) * 0.31;
    const m = moodRef.current;
    const k = fixed ? 0.5 : 1 - Math.exp(-Math.min(dt, 0.1) * 8);
    const b = bodyRef.current;
    const h = headRef.current;
    if (!b || !h) return;
    let y = 0.004 * Math.sin(t * 2.2);
    let sq = 1 + 0.015 * Math.sin(t * 2.2);
    let hx = 0.03 * Math.sin(t * 1.1);
    let hz = 0.05 * Math.sin(t * 0.55);
    let lie = 0;
    if (m === 'walk') {
      y = 0.03 * Math.abs(Math.sin(t * 9));
      sq = 1 - 0.05 * Math.cos(t * 18);
      hz = 0.08 * Math.sin(t * 9);
      feet.forEach((f, i) => f.current && (f.current.rotation.x = 0.6 * Math.sin(t * 9 + i * Math.PI)));
    } else feet.forEach((f) => f.current && (f.current.rotation.x *= fixed ? 0 : 0.9));
    if (m === 'play' || m === 'happy') {
      y = (m === 'play' ? 0.06 : 0.03) * Math.abs(Math.sin(t * 5));
      hz = 0.15 * Math.sin(t * 5);
    }
    if (m === 'sleep') {
      y = -0.02 + 0.004 * Math.sin(t * 1.1);
      sq = 1 + 0.03 * Math.sin(t * 1.1);
      hx = 0.35;
      hz = 0.25;
      lie = 1;
    }
    if (m === 'sit') {
      y = -0.012;
      hx = 0.06 * Math.sin(t * 0.55);
    }
    // busy with something in front of them: head bowed, small rhythmic bob, paws taking turns
    if (m === 'work') {
      y = 0.005 * Math.abs(Math.sin(t * 3));
      sq = 1 + 0.02 * Math.sin(t * 6);
      hx = 0.22 + 0.04 * Math.sin(t * 3);
      hz = 0.06 * Math.sin(t * 0.8);
    }
    paws.forEach((pw, i) => {
      if (!pw.current) return;
      const busy = m === 'work' ? Math.max(0, Math.sin(t * 6 + i * Math.PI)) : 0;
      const ty = bb * 1.05 + busy * 0.022;
      const tz = bc * 0.62 + busy * 0.02;
      pw.current.position.y += (ty - pw.current.position.y) * (fixed ? 1 : Math.min(1, k * 3));
      pw.current.position.z += (tz - pw.current.position.z) * (fixed ? 1 : Math.min(1, k * 3));
    });
    // follow the cursor a little (never while asleep)
    const g = gaze?.current;
    const gy = g && m !== 'sleep' ? g.x * (m === 'work' ? 0.25 : 0.55) : 0;
    if (g && m !== 'sleep') hx -= g.y * (m === 'work' ? 0.1 : 0.22);
    h.rotation.y += (gy - h.rotation.y) * (fixed ? 1 : k);
    b.position.y += (y - b.position.y) * k * 2;
    b.scale.y = sq;
    b.scale.x = b.scale.z = 1 + (1 - sq) * 0.5;
    const kk = fixed ? 1 : k;
    h.rotation.x += (hx - h.rotation.x) * kk;
    h.rotation.z += (hz - h.rotation.z) * kk;
    if (root.current) root.current.rotation.x += (lie * 0.12 - root.current.rotation.x) * kk;
    // ear flicks every few seconds
    const flick = fixed ? 0 : Math.max(0, Math.sin(t * 0.9 + seed)) ** 24;
    if (earL.current) earL.current.rotation.z = -0.15 * flick - (m === 'sleep' ? 0.25 : 0);
    if (earR.current) earR.current.rotation.z = 0.15 * flick + (m === 'sleep' ? 0.25 : 0);
    if (tail.current) tail.current.rotation.y = (m === 'happy' || m === 'play' ? 0.5 : 0.18) * Math.sin(t * (m === 'happy' || m === 'play' ? 10 : 2.2));
    // eyes: blink, or closed arcs when asleep / happy
    const closed = m === 'sleep' || m === 'happy';
    const bl = closed ? 1 : fixed ? 0 : blinkAt(t, seed);
    if (eyes.current) {
      eyes.current.visible = !closed;
      eyes.current.children.forEach((c) => (c.scale.y = Math.max(0.08, 1 - bl)));
    }
    if (arcs.current) {
      arcs.current.visible = closed;
      arcs.current.children.forEach((c) => c.children[0] && (c.children[0].rotation.z = m === 'sleep' ? Math.PI : 0));
    }
  });

  const cast = (o: THREE.Object3D | null) => o?.traverse((c) => ((c as THREE.Mesh).isMesh ? (c.castShadow = shadows) : null));

  return (
    <group ref={(o) => { root.current = o; cast(o); }}>
      <group ref={bodyRef}>
        {/* body */}
        <mesh geometry={bodyGeo(sp)} material={furM} position={[0, bb, 0]} />
        <mesh position={[0, bb * 0.92, bc * 0.55]} material={bellyM} scale={[ba * 0.62, bb * 0.72, bc * 0.5]}>
          <sphereGeometry args={[1, 24, 18]} />
        </mesh>
        {/* paws & feet */}
        {[1, -1].map((side, i) => (
          <group key={side}>
            <mesh ref={paws[i]} position={[side * ba * 0.62, bb * 1.05, bc * 0.62]} material={s.patches ? accentM : furM} scale={[0.028, 0.034, 0.028]}>
              <sphereGeometry args={[1, 16, 12]} />
            </mesh>
            <group ref={feet[i]} position={[side * ba * 0.48, 0.03, 0.02]}>
              <mesh position={[0, -0.006, 0.02]} material={s.patches ? accentM : s.muzzle === 'beak' ? mat('cloth', s.accent!) : furM} scale={[0.034, 0.024, 0.042]}>
                <sphereGeometry args={[1, 16, 12]} />
              </mesh>
            </group>
          </group>
        ))}
        {tailG && (
          <group ref={tail} position={[0, 0, 0]}>
            <mesh geometry={tailG} material={s.tail === 'bushy' ? furM : s.tail === 'tuft' && s.wool ? bellyM : furM} />
            {s.tail === 'bushy' && (
              <mesh position={[0, 0.15, -bc - 0.13]} material={bellyM} scale={[0.03, 0.03, 0.035]}>
                <sphereGeometry args={[1, 14, 10]} />
              </mesh>
            )}
          </group>
        )}
        {s.neck && (
          <mesh position={[0, bb * 2 + s.neck * 0.3, 0.02]} material={furM}>
            <cylinderGeometry args={[0.055, 0.075, s.neck * 1.4, 20]} />
          </mesh>
        )}
        {sp === 'llama' && (
          <mesh position={[0, bb * 2 - 0.005, 0.01]} rotation={[Math.PI / 2, 0, 0]} material={mat('knit', '#f4735d')}>
            <torusGeometry args={[0.072, 0.022, 10, 28]} />
          </mesh>
        )}

        {/* head */}
        <group ref={headRef} position={[0, headY, 0.01]}>
          <mesh geometry={headGeo(sp)} material={furM} />
          {s.patches &&
            [1, -1].map((side) => {
              const p = geo.eyeP(side);
              return (
                <mesh key={side} position={[p.x * 0.97, p.y - 0.006, p.z * 0.97]} rotation={[0, side * 0.45, side * -0.5]} material={accentM} scale={[s.eyeR * 1.55, s.eyeR * 1.9, s.eyeR * 0.6]}>
                  <sphereGeometry args={[1, 20, 14]} />
                </mesh>
              );
            })}
          {ears &&
            [1, -1].map((side) => (
              <group key={side} ref={side === 1 ? earL : earR} position={[side * ears.pos[0], ears.pos[1], ears.pos[2]]}>
                <group rotation={[ears.rot[0], side * ears.rot[1], side * ears.rot[2]]}>
                  <mesh geometry={ears.outer} material={s.patches || sp === 'fox' ? (sp === 'fox' ? furM : accentM) : furM} />
                  {ears.inner && <mesh geometry={ears.inner} material={sp === 'fox' ? mat('cloth', '#fff4e6') : innerM} />}
                </group>
              </group>
            ))}
          {/* muzzle */}
          {(s.muzzle === 'soft' || s.muzzle === 'snout') && (
            <group position={geo.muzzleP}>
              <mesh material={s.muzzle === 'snout' && sp !== 'fox' ? mat('cloth', s.belly) : bellyM} scale={s.blunt ? [0.09, 0.07, 0.075] : s.muzzle === 'snout' ? [0.06, 0.042, 0.04] : [0.045, 0.032, 0.025]}>
                <sphereGeometry args={[1, 20, 14]} />
              </mesh>
              <mesh position={[0, s.blunt ? 0.03 : s.muzzle === 'snout' ? 0.018 : 0.014, s.blunt ? 0.07 : s.muzzle === 'snout' ? 0.036 : 0.022]} material={noseM} scale={s.blunt ? [0.024, 0.01, 0.01] : [0.014, 0.009, 0.008]}>
                <sphereGeometry args={[1, 14, 10]} />
              </mesh>
            </group>
          )}
          {s.muzzle === 'beak' && (
            <group position={geo.muzzleP}>
              <mesh material={mat('lacquer', s.accent!)} position={[0, 0.01, 0.012]} scale={[0.045, 0.018, 0.035]}>
                <sphereGeometry args={[1, 20, 12]} />
              </mesh>
            </group>
          )}
          {s.froggy && (
            <mesh position={[0, -0.02, hc * 0.97]} rotation={[0, 0, Math.PI]} material={mat('lacquer', '#3d5a35')}>
              <torusGeometry args={[0.05, 0.005, 6, 20, Math.PI]} />
            </mesh>
          )}
          {/* eyes */}
          <group ref={eyes}>
            {[1, -1].map((side) => {
              const p = geo.eyeP(side);
              return (
                <group key={side} position={p} onUpdate={(g) => g.lookAt(p.clone().multiplyScalar(2))}>
                  <mesh geometry={geo.eye} material={eyeM} />
                  <mesh geometry={geo.hl} material={white} position={[s.eyeR * 0.38, s.eyeR * 0.42, s.eyeR * 0.45]} />
                  <mesh geometry={geo.hl2} material={white} position={[-s.eyeR * 0.4, -s.eyeR * 0.45, s.eyeR * 0.45]} />
                </group>
              );
            })}
          </group>
          {s.froggy &&
            [1, -1].map((side) => {
              const p = geo.eyeP(side);
              return (
                <mesh key={side} position={[p.x, p.y - 0.004, p.z - 0.018]} material={furM} scale={[0.048, 0.044, 0.04]}>
                  <sphereGeometry args={[1, 18, 14]} />
                </mesh>
              );
            })}
          <group ref={arcs} visible={false}>
            {[1, -1].map((side) => {
              const p = geo.eyeP(side);
              return (
                <group key={side} position={p} onUpdate={(g) => g.lookAt(p.clone().multiplyScalar(2))}>
                  <mesh geometry={geo.arc} material={mat('lacquer', '#2a1f24')} position={[0, 0, s.eyeR * 0.2]} />
                </group>
              );
            })}
          </group>
          {[1, -1].map((side) => {
            const p = geo.blushP(side);
            return (
              <mesh key={side} position={p} onUpdate={(m) => m.lookAt(p.clone().multiplyScalar(2))} material={blushM} renderOrder={2}>
                <circleGeometry args={[0.03, 20]} />
              </mesh>
            );
          })}
          {/* toppers */}
          {s.topper === 'yuzu' && (
            <group position={[0, hb * 0.98, 0]}>
              <mesh position={[0, 0.035, 0]} material={mat('lacquer', '#ffb43a')}>
                <sphereGeometry args={[0.04, 20, 14]} />
              </mesh>
              <mesh position={[0.012, 0.078, 0]} rotation={[0, 0, -0.6]} material={mat('leaf', '#79b85f')} scale={[0.022, 0.008, 0.012]}>
                <sphereGeometry args={[1, 12, 8]} />
              </mesh>
            </group>
          )}
          {s.topper === 'tuft' && (
            <mesh geometry={once('tuft', () => taperedTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.005, 0.03, 0), new THREE.Vector3(0.025, 0.045, 0)], (t) => 0.01 * (1 - t) + 0.001, 12, 8))} position={[0, hb * 0.95, 0]} material={furM} />
          )}
          {s.topper === 'wool' && (
            <mesh geometry={once('woolTop', () => lumpGeometry(0.06, 0, 0.12))} position={[0, hb * 0.92, 0.01]} scale={[1, 0.7, 1]} material={bellyM} />
          )}
          {s.topper === 'leaf' && (
            <mesh position={[0.03, hb + 0.005, 0]} rotation={[0, 0, -0.3]} material={mat('leaf', '#5ea84d')} scale={[0.04, 0.01, 0.028]}>
              <sphereGeometry args={[1, 14, 8]} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
});

/** A little cushion/bed for sleeping companions (used in rooms). */
export function PetCushion({ color = '#f6d6c8' }: { color?: string }) {
  const g = once('cushion', () => roundedBox(0.3, 0.05, 0.26, 0.024, 4));
  return <mesh geometry={g} material={mat('knit', color)} position={[0, 0.025, 0]} receiveShadow castShadow />;
}
