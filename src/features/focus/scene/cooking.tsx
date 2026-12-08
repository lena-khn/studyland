/**
 * Cooking, told as a little film that runs for the length of a session.
 *
 *   0.00 – 0.06  gather   vegetables hop from the basket onto the board
 *   0.06 – 0.30  chop     one at a time, sliced into a neat pile
 *   0.30 – 0.42  into the pot, pile by pile; the burner glows on
 *   0.42 – 0.86  simmer   stirring; the broth deepens, bubbles, steams;
 *                         a taste from a spoon around two-thirds through
 *   0.86 – 1.00  season   a pinch of herbs; two bowls set out, bread sliced
 *   done                  soup ladled into the bowls, garnished, steaming
 *
 * Like the garden, the companion works from behind the counter, facing you,
 * walking between the board and the stove, with the tool it needs in its paw.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { lumpGeometry, roundedBox } from '@/features/doll/geom';
import { mat } from '@/features/doll/materials';
import type { SceneMode } from './Diorama';
import { Pop, Sparkle, V, clamp01, matDS, once, useLoop } from './kit';
import type { ScenePalette } from './palette';
import type { PropsState } from './props';

/* ───────────── timing & layout ───────────── */

const GATHER: [number, number] = [0.004, 0.06];
const CHOP: [number, number] = [0.06, 0.3];
const ADD: [number, number] = [0.3, 0.42];
const STIR: [number, number] = [0.42, 0.86];
const TASTE: [number, number] = [0.62, 0.68];
const SEASON: [number, number] = [0.86, 0.95];
const WORK_SCALE = 1.12;

const TOP = 0.1; // counter top: low enough that its face and paws show
const BOARD = { x: -0.13, z: 0.05 };
const BOARD_TOP = TOP + 0.016;
const POT = { x: 0.23, z: 0.02 };
const POT_BASE = TOP + 0.014;
const BOWLS = [V(0.4, 0, 0.13), V(0.06, 0, 0.15)];

type Veg = 'carrot' | 'tomato' | 'leek' | 'mushroom';
const VEG: Array<{ kind: Veg; color: string }> = [
  { kind: 'carrot', color: '#e0925c' },
  { kind: 'leek', color: '#a9c29a' },
  { kind: 'tomato', color: '#d9766a' },
  { kind: 'mushroom', color: '#dcc7a6' },
];
const vegX = (i: number) => BOARD.x - 0.075 + i * 0.05;

const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const within = (p: number, [a, b]: [number, number]) => p >= a && p < b;
const span = (p: number, [a, b]: [number, number]) => clamp01((p - a) / (b - a));
/** Progress through vegetable i's turn at the board (0…1). */
const chopOf = (p: number, i: number) => clamp01(span(p, CHOP) * VEG.length - i);
const addAt = (i: number) => ADD[0] + ((i + 0.3) / VEG.length) * (ADD[1] - ADD[0]);
const gatherAt = (i: number) => GATHER[0] + ((i + 0.2) / VEG.length) * (GATHER[1] - GATHER[0]);

export type CookTool = 'none' | 'knife' | 'ladle' | 'spoon';

/** Where the companion should be, and what it's holding, at progress p. */
export function cookingTrack(p: number, mode: SceneMode): { x: number; z: number; tool: CookTool } {
  const z = -0.3;
  const at = (x: number, tool: CookTool, reach: number) => ({ x: x * WORK_SCALE - reach, z, tool });
  if (mode === 'done' || mode === 'idle') return at(0.02, 'none', 0);
  if (p < CHOP[0]) return at(BOARD.x, 'none', 0);
  if (within(p, CHOP)) {
    // step along the board from one vegetable to the next
    const u = span(p, CHOP) * VEG.length;
    const i = Math.min(VEG.length - 1, Math.floor(u));
    const f = u - i;
    const x = vegX(i) + (vegX(Math.min(VEG.length - 1, i + 1)) - vegX(i)) * smoothstep(0.82, 1, f);
    return at(x, 'knife', 0.1);
  }
  if (within(p, ADD)) return at((BOARD.x + POT.x) / 2, 'none', 0);
  // stands beside the pot (not behind it) so you can see it stir
  if (within(p, TASTE)) return at(POT.x, 'spoon', 0.22);
  if (within(p, STIR)) return at(POT.x, 'ladle', 0.22);
  return at(POT.x, 'none', 0.24);
}

/* ───────────── geometry ───────────── */

const G = () =>
  once('cook:geo', () => {
    const potProfile = [
      [0, 0],
      [0.095, 0],
      [0.108, 0.012],
      [0.11, 0.06],
      [0.118, 0.068],
      [0.11, 0.071],
      [0.102, 0.062],
      [0.1, 0.014],
      [0, 0.014],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bowlProfile = [
      [0, 0],
      [0.026, 0],
      [0.03, 0.004],
      [0.05, 0.03],
      [0.054, 0.04],
      [0.05, 0.041],
      [0.045, 0.032],
      [0.024, 0.012],
      [0, 0.012],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const basketProfile = [
      [0, 0],
      [0.06, 0],
      [0.075, 0.05],
      [0.08, 0.055],
      [0.072, 0.055],
      [0.066, 0.05],
      [0.054, 0.008],
      [0, 0.008],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return {
      top: roundedBox(0.98, 0.032, 0.34, 0.012, 3),
      body: roundedBox(0.94, TOP - 0.03, 0.3, 0.014, 3),
      door: roundedBox(0.2, TOP - 0.06, 0.008, 0.006, 2),
      board: roundedBox(0.26, 0.016, 0.14, 0.008, 3),
      pot: new THREE.LatheGeometry(potProfile, 40),
      bowl: new THREE.LatheGeometry(bowlProfile, 32),
      basket: new THREE.LatheGeometry(basketProfile, 28),
      loaf: lumpGeometry(1, 0.03, 0),
      dot: new THREE.SphereGeometry(1, 10, 8),
      disc: new THREE.CylinderGeometry(1, 1, 1, 18),
    };
  });

/* ───────────── vegetables, whole and sliced ───────────── */

function Whole({ kind, color }: { kind: Veg; color: string }) {
  const g = G();
  switch (kind) {
    case 'carrot':
      return (
        <group rotation={[0, 0.3, Math.PI / 2]}>
          <mesh material={mat('lacquer', color)} position={[0, 0, 0]} castShadow>
            <coneGeometry args={[0.013, 0.08, 14]} />
          </mesh>
          {[-0.5, 0, 0.5].map((a) => (
            <mesh key={a} material={mat('leaf', '#8aa680')} position={[0, 0.048, 0]} rotation={[a, 0, a * 0.5]} scale={[0.004, 0.02, 0.004]}>
              <sphereGeometry args={[1, 6, 6]} />
            </mesh>
          ))}
        </group>
      );
    case 'leek':
      return (
        <group rotation={[0, -0.25, Math.PI / 2]}>
          <mesh material={mat('cloth', '#eef0e2')} position={[0, -0.02, 0]} castShadow>
            <cylinderGeometry args={[0.011, 0.012, 0.05, 14]} />
          </mesh>
          <mesh material={mat('leaf', color)} position={[0, 0.025, 0]} castShadow>
            <cylinderGeometry args={[0.013, 0.011, 0.045, 14]} />
          </mesh>
        </group>
      );
    case 'tomato':
      return (
        <group position={[0, 0.006, 0]}>
          <mesh geometry={g.dot} material={mat('lacquer', color)} scale={[0.022, 0.019, 0.022]} castShadow />
          <mesh material={mat('leaf', '#7f9e7c')} position={[0, 0.019, 0]} scale={[0.008, 0.003, 0.008]}>
            <sphereGeometry args={[1, 8, 6]} />
          </mesh>
        </group>
      );
    default:
      return (
        <group>
          <mesh material={mat('ceramic', '#efe3cf')} position={[0, -0.002, 0]}>
            <cylinderGeometry args={[0.008, 0.009, 0.022, 12]} />
          </mesh>
          <mesh material={mat('cloth', color)} position={[0, 0.01, 0]} scale={[0.024, 0.014, 0.024]} castShadow>
            <sphereGeometry args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      );
  }
}

/** One cut piece. */
function Piece({ kind, color, k }: { kind: Veg; color: string; k: number }) {
  const g = G();
  const rot: [number, number, number] = [((k * 1.3) % 1) * 0.5 - 0.25, k * 1.7, ((k * 0.7) % 1) * 0.5 - 0.25];
  if (kind === 'tomato')
    return <mesh geometry={g.dot} material={mat('lacquer', color)} scale={[0.009, 0.006, 0.007]} rotation={rot} castShadow />;
  if (kind === 'mushroom')
    return (
      <mesh material={matDS('cloth', color)} scale={0.011} rotation={[Math.PI / 2, k, 0]} castShadow>
        <circleGeometry args={[1, 12, 0, Math.PI]} />
      </mesh>
    );
  return <mesh geometry={g.disc} material={mat(kind === 'carrot' ? 'lacquer' : 'leaf', color)} scale={[kind === 'carrot' ? 0.011 : 0.012, 0.004, kind === 'carrot' ? 0.011 : 0.012]} rotation={rot} castShadow />;
}

/**
 * A pile of cut pieces that sits on the board until its moment, then leaps
 * in an arc into the pot.
 */
function Leap({ at, p, done, reduced, from, to, children }: { at: number; p: number; done: boolean; reduced: boolean; from: THREE.Vector3; to: THREE.Vector3; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(p >= at || done ? 1 : 0);
  useFrame((_, dt) => {
    const o = ref.current;
    if (!o) return;
    const goal = p >= at || done ? 1 : 0;
    if (reduced) t.current = goal;
    else t.current = goal > t.current ? Math.min(1, t.current + dt / 0.8) : goal;
    const k = t.current;
    const e = k * k * (3 - 2 * k);
    o.position.lerpVectors(from, to, e);
    o.position.y += Math.sin(k * Math.PI) * 0.16;
    o.rotation.z = e * 2.4;
    o.scale.setScalar(1 - e * 0.35);
    o.visible = k < 0.97;
  });
  return <group ref={ref}>{children}</group>;
}

function Vegetable({ i, p, done, reduced }: { i: number; p: number; done: boolean; reduced: boolean }) {
  const { kind, color } = VEG[i];
  const c = done ? 1 : chopOf(p, i);
  const n = Math.round(c * 6);
  const x = vegX(i);
  const arrived = done || p >= gatherAt(i);
  return (
    <>
      {/* hops from the basket onto the back of the board */}
      <Leap at={gatherAt(i)} p={p} done={done} reduced={reduced} from={V(-0.42, TOP + 0.06, -0.06)} to={V(x, BOARD_TOP + 0.012, 0.015)}>
        <Whole kind={kind} color={color} />
      </Leap>
      {arrived && c < 1 && (
        <group position={[x, BOARD_TOP + 0.012, 0.015]} scale={[1 - c * 0.85, 1, 1]}>
          <Whole kind={kind} color={color} />
        </group>
      )}
      {/* the pile in front, growing a slice at a time, until it goes in the pot */}
      <Leap at={addAt(i)} p={p} done={done} reduced={reduced} from={V(x, BOARD_TOP + 0.004, 0.08)} to={V(POT.x, POT_BASE + 0.06, POT.z)}>
        {Array.from({ length: 6 }, (_, k) => (
          <Pop key={k} show={k < n} reduced={reduced} position={[((k % 3) - 1) * 0.011, Math.floor(k / 3) * 0.006, ((k % 2) - 0.5) * 0.012]}>
            <Piece kind={kind} color={color} k={k + i * 6} />
          </Pop>
        ))}
      </Leap>
    </>
  );
}

/* ───────────── the pot ───────────── */

const BROTH = new THREE.Color('#eadcb4');
const RICH = new THREE.Color('#e0975c');

function Pot({ p, done, running, reduced, pal }: PropsState) {
  const g = G();
  const surface = useRef<THREE.Mesh>(null);
  const bits = useRef<THREE.Group>(null);
  const bubbles = useRef<THREE.Group>(null);
  const soupM = useMemo(() => new THREE.MeshStandardMaterial({ color: BROTH.clone(), roughness: 0.35 }), []);
  const added = VEG.map((_, i) => done || p >= addAt(i) + 0.012);
  const level = 0.032 + 0.005 * added.filter(Boolean).length;
  const simmer = done ? 1 : smoothstep(STIR[0], STIR[1], p);
  const hot = running && p >= ADD[0];
  useLoop(running, reduced, (t, dt) => {
    soupM.color.lerpColors(BROTH, RICH, simmer);
    if (surface.current) surface.current.position.y += (level - surface.current.position.y) * Math.min(1, dt * 3);
    // the bits drift round with the stirring
    if (bits.current) bits.current.rotation.y = t * (hot && p >= STIR[0] ? 1.6 : 0.15);
    if (bubbles.current)
      bubbles.current.children.forEach((b, i) => {
        const k = (t * 0.7 + i * 0.37) % 1;
        b.scale.setScalar(hot && !reduced ? Math.sin(k * Math.PI) * 0.007 * (0.5 + simmer) : 0.0001);
      });
  });
  const seasoned = done || p >= SEASON[0] + 0.02;
  return (
    <group position={[POT.x, 0, POT.z]}>
      {/* a little cast-iron burner on the counter */}
      <mesh material={mat('metal', '#3e3a3a')} position={[0, TOP + 0.007, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.115, 0.014, 32]} />
      </mesh>
      <mesh material={mat('emissive', '#f1a35a')} position={[0, TOP + 0.0145, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={hot ? 1 : 0.0001}>
        <ringGeometry args={[0.07, 0.085, 32]} />
      </mesh>
      {hot && <pointLight position={[0, TOP + 0.04, 0.08]} color="#f4a865" intensity={0.25} distance={0.6} decay={2} />}
      <group position={[0, POT_BASE, 0]}>
        <mesh geometry={g.pot} material={matDS('lacquer', pal.night ? '#6f8576' : '#7f9a86')} castShadow receiveShadow />
        {/* handles */}
        {[-1, 1].map((s) => (
          <mesh key={s} material={mat('lacquer', '#6b8573')} position={[s * 0.122, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.014, 0.005, 8, 16, Math.PI]} />
          </mesh>
        ))}
        <mesh ref={surface} material={soupM} position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.104, 32]} />
        </mesh>
        <group ref={bits}>
          {VEG.flatMap((v, i) =>
            [0, 1, 2].map((k) => {
              const a = i * 1.6 + k * 2.1;
              const r = 0.025 + ((i + k) % 3) * 0.02;
              return (
                <group key={`${i}${k}`} position={[Math.cos(a) * r, level + 0.003, Math.sin(a) * r]} visible={added[i]}>
                  <Piece kind={v.kind} color={v.color} k={k} />
                </group>
              );
            }),
          )}
          {/* herbs on top once seasoned */}
          {Array.from({ length: 9 }, (_, k) => (
            <Pop key={k} show={seasoned} reduced={reduced} delay={k * 0.08} position={[Math.cos(k * 2.3) * (0.02 + (k % 3) * 0.022), level + 0.004, Math.sin(k * 2.3) * (0.02 + (k % 3) * 0.022)]}>
              <mesh geometry={G().dot} material={mat('leaf', '#6f9168')} scale={[0.004, 0.0015, 0.004]} />
            </Pop>
          ))}
        </group>
        <group ref={bubbles} position={[0, level + 0.002, 0]}>
          {Array.from({ length: 6 }, (_, k) => (
            <mesh key={k} geometry={G().dot} material={mat('shine', '#f6ead0')} position={[Math.cos(k * 1.9) * 0.05, 0, Math.sin(k * 1.9) * 0.05]} />
          ))}
        </group>
        <group position={[0, 0.07, 0]}>
          <Steam on={(hot && p >= STIR[0]) || done} reduced={reduced} scale={0.8 + simmer * 0.7} />
        </group>
      </group>
    </group>
  );
}

function Steam({ on, reduced, scale = 1 }: { on: boolean; reduced: boolean; scale?: number }) {
  const refs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const m = useMemo(() => refs.map(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const fade = useRef(0);
  useFrame((st, dt) => {
    fade.current += ((on ? 1 : 0) - fade.current) * Math.min(1, dt * 1.5);
    refs.forEach((r, i) => {
      if (!r.current) return;
      const t = ((reduced ? 0.4 : st.clock.elapsedTime * 0.32) + i / refs.length) % 1;
      r.current.position.set(Math.sin(t * 5 + i * 1.7) * 0.02, t * 0.2 * scale, Math.cos(t * 4 + i) * 0.01);
      r.current.scale.setScalar((0.014 + t * 0.03) * scale);
      m[i].opacity = Math.sin(t * Math.PI) * 0.38 * fade.current;
    });
  });
  return (
    <group>
      {refs.map((r, i) => (
        <mesh key={i} ref={r} material={m[i]}>
          <sphereGeometry args={[1, 12, 10]} />
        </mesh>
      ))}
    </group>
  );
}

/* ───────────── counter & set dressing ───────────── */

function Counter({ pal }: { pal: ScenePalette }) {
  const g = G();
  const paint = mat('ceramic', pal.night ? '#c8c2b5' : '#ece4d4');
  return (
    <group position={[0.02, 0, 0.03]}>
      <mesh geometry={g.body} material={paint} position={[0, (TOP - 0.03) / 2, 0]} castShadow receiveShadow />
      {[-0.33, -0.11, 0.11, 0.33].map((x) => (
        <group key={x} position={[x, (TOP - 0.03) / 2, 0.152]}>
          <mesh geometry={g.door} material={mat('ceramic', pal.night ? '#bdb7aa' : '#e3dac8')} />
          <mesh material={mat('metal', '#b59a6e')} position={[x < 0 ? 0.07 : -0.07, 0.02, 0.008]}>
            <sphereGeometry args={[0.007, 10, 8]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={g.top} material={mat('wood', pal.wood)} position={[0, TOP - 0.016, 0]} castShadow receiveShadow />
    </group>
  );
}

function Basket({ pal }: { pal: ScenePalette }) {
  const g = G();
  return (
    <group position={[-0.42, TOP, -0.06]}>
      <mesh geometry={g.basket} material={matDS('wood', pal.woodDark)} castShadow />
      <mesh material={mat('wood', pal.woodDark)} position={[0, 0.055, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.07, 0.005, 6, 24, Math.PI]} />
      </mesh>
      {/* a cloth tucked in, and some greens peeking out */}
      <mesh material={mat('cloth', '#d9c3a2')} position={[0, 0.045, 0]} scale={[0.06, 0.012, 0.06]}>
        <sphereGeometry args={[1, 14, 8]} />
      </mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} material={mat('leaf', k === 1 ? '#8aa680' : '#9bb58b')} position={[-0.02 + k * 0.02, 0.07, -0.01]} rotation={[0.2, k, (k - 1) * 0.4]} scale={[0.008, 0.03, 0.008]}>
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Bowl({ at, fill, reduced, steam, delay }: { at: THREE.Vector3; fill: boolean; reduced: boolean; steam: boolean; delay: number }) {
  const g = G();
  const soup = useRef<THREE.Group>(null);
  const k = useRef(fill ? 1 : 0);
  const wait = useRef(0);
  const was = useRef(fill);
  useEffect(() => {
    if (fill && !was.current) wait.current = delay;
    was.current = fill;
  }, [fill, delay]);
  useFrame((_, dt) => {
    if (wait.current > 0) return void (wait.current -= dt);
    k.current = reduced ? (fill ? 1 : 0) : fill ? Math.min(1, k.current + dt / 0.9) : 0;
    if (soup.current) {
      soup.current.visible = k.current > 0.01;
      soup.current.position.y = 0.014 + 0.02 * k.current;
      soup.current.scale.setScalar(0.6 + 0.4 * k.current);
    }
  });
  return (
    <group position={[at.x, TOP, at.z]}>
      <mesh material={mat('cloth', '#c9d4c3')} position={[0, 0.0015, 0]} rotation={[-Math.PI / 2, 0, 0.3]}>
        <planeGeometry args={[0.12, 0.12]} />
      </mesh>
      <mesh geometry={g.bowl} material={matDS('ceramic', '#f3ede2')} position={[0, 0.002, 0]} castShadow receiveShadow />
      <group ref={soup}>
        <mesh material={mat('lacquer', '#e0975c')} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.044, 24]} />
        </mesh>
        {[0, 1, 2, 3].map((j) => (
          <group key={j} position={[Math.cos(j * 1.7) * 0.02, 0.002, Math.sin(j * 1.7) * 0.02]}>
            <Piece kind={VEG[j].kind} color={VEG[j].color} k={j} />
          </group>
        ))}
        <mesh geometry={G().dot} material={mat('leaf', '#6f9168')} position={[0.006, 0.004, -0.004]} scale={[0.009, 0.003, 0.006]} rotation={[0, 0.6, 0]} />
      </group>
      <group position={[0, 0.05, 0]}>
        <Steam on={steam} reduced={reduced} scale={0.55} />
      </group>
    </group>
  );
}

function Bread({ show, reduced }: { show: boolean; reduced: boolean }) {
  const g = G();
  return (
    <Pop show={show} reduced={reduced} position={[BOARD.x - 0.02, BOARD_TOP, BOARD.z + 0.01]}>
      <mesh geometry={g.loaf} material={mat('cloth', '#cf9b63')} position={[-0.02, 0.022, 0]} scale={[0.05, 0.025, 0.032]} castShadow />
      {[0, 1].map((k) => (
        <group key={k} position={[0.045 + k * 0.016, 0.02, 0]} rotation={[0, 0, -0.25 - k * 0.1]}>
          <mesh material={mat('cloth', '#f1e2c2')} scale={[0.004, 0.022, 0.03]} castShadow>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        </group>
      ))}
    </Pop>
  );
}

/* ───────────── what the companion carries ───────────── */

// companion-local space (drawn at ×0.8): counter top ≈ 0.16 up, board/pot ≈ 0.38 ahead
function Stick({ a, b, r, material }: { a: THREE.Vector3; b: THREE.Vector3; r: number; material: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a);
    return { pos: a.clone().add(b).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} material={material} castShadow>
      <cylinderGeometry args={[r, r, len, 10]} />
    </mesh>
  );
}

const LADLE_PAW = V(0, 0, 0);
const LADLE_HEAD = V(0.13, -0.1, 0.24);
const SPOON_A = V(0, 0, 0);
const SPOON_B = V(-0.05, 0.1, 0.05);

export function CookingHeld({ p, mode, reduced }: { p: number; mode: SceneMode; reduced: boolean }) {
  const { tool } = cookingTrack(p, mode);
  const knife = useRef<THREE.Group>(null);
  const ladle = useRef<THREE.Group>(null);
  const working = mode === 'focus';
  // chop only while there's something left on the board in front of it
  const i = Math.min(VEG.length - 1, Math.floor(span(p, CHOP) * VEG.length));
  const chopping = working && within(p, CHOP) && chopOf(p, i) < 0.82;
  useLoop(working, reduced, (t) => {
    if (knife.current) {
      const k = chopping && !reduced ? Math.max(0, Math.sin(t * 7)) : 0;
      knife.current.position.y = 0.2 + k * 0.035;
      knife.current.rotation.z = -0.08 - k * 0.3;
    }
    if (ladle.current) {
      // a slow circle round the pot
      const s = reduced ? 0 : t * 1.6;
      ladle.current.rotation.set(Math.sin(s) * 0.12, Math.cos(s) * 0.18, 0);
    }
  });
  return (
    <group>
      {tool === 'knife' && (
        <group ref={knife} position={[0.17, 0.2, 0.42]}>
          {/* held sideways, flat of the blade toward you: handle in the paw, tip over the board */}
          <mesh material={mat('wood', '#7a5a43')} position={[0.03, 0.006, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.009, 0.01, 0.055, 10]} />
          </mesh>
          <mesh material={mat('metal', '#c6ccc9')} position={[-0.045, -0.004, 0]} castShadow>
            <boxGeometry args={[0.095, 0.034, 0.004]} />
          </mesh>
          <mesh material={mat('metal', '#e4e8e6')} position={[-0.045, -0.02, 0.0025]}>
            <boxGeometry args={[0.095, 0.004, 0.001]} />
          </mesh>
        </group>
      )}
      {tool === 'ladle' && (
        <group ref={ladle} position={[0.14, 0.3, 0.16]}>
          <Stick a={LADLE_PAW} b={LADLE_HEAD} r={0.006} material={mat('wood', '#c9a17a')} />
          <mesh material={matDS('wood', '#c9a17a')} position={LADLE_HEAD} castShadow>
            <sphereGeometry args={[0.022, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          </mesh>
        </group>
      )}
      {tool === 'spoon' && (
        // a taste: spoon raised to its mouth
        <group position={[0.12, 0.27, 0.15]}>
          <Stick a={SPOON_A} b={SPOON_B} r={0.005} material={mat('wood', '#c9a17a')} />
          <mesh material={mat('wood', '#c9a17a')} position={SPOON_B} scale={[0.016, 0.006, 0.02]}>
            <sphereGeometry args={[1, 12, 8]} />
          </mesh>
          <mesh material={mat('lacquer', '#e0975c')} position={[SPOON_B.x, SPOON_B.y + 0.004, SPOON_B.z]} scale={[0.011, 0.002, 0.014]}>
            <sphereGeometry args={[1, 10, 6]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/* ───────────── the whole kitchen counter ───────────── */

export function Cooking(s: PropsState) {
  const { p, done, reduced, pal } = s;
  const g = G();
  const setOut = done || p >= SEASON[0] + 0.04;
  return (
    <group>
      <Counter pal={pal} />
      <Basket pal={pal} />
      <mesh geometry={g.board} material={mat('wood', '#d9b98f')} position={[BOARD.x, TOP + 0.008, BOARD.z]} castShadow receiveShadow />
      {VEG.map((_, i) => (
        <Vegetable key={i} i={i} p={p} done={done} reduced={reduced} />
      ))}
      <Pot {...s} />
      {/* salt jar and a sprig of herbs */}
      <group position={[0.47, TOP, -0.07]}>
        <mesh material={mat('ceramic', '#dfe6e3')} position={[0, 0.03, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.024, 0.06, 18]} />
        </mesh>
        <mesh material={mat('wood', pal.woodDark)} position={[0, 0.064, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.01, 18]} />
        </mesh>
      </group>
      {BOWLS.map((b, k) => (
        <Pop key={k} show={setOut} reduced={reduced} delay={k * 0.15}>
          <Bowl at={b} fill={done} reduced={reduced} steam={done} delay={0.4 + k * 0.5} />
        </Pop>
      ))}
      <Bread show={setOut} reduced={reduced} />
      <Sparkle show={done} reduced={reduced} position={[0.24, 0.42, 0.1]} />
    </group>
  );
}
