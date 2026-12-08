/**
 * The work in front of your companion, built up as the session goes on.
 *
 * Every activity takes the session progress `p` (0…1) and grows its piece in
 * small, visible steps: seeds → sprouts → blooms, batter → sponge → cake, a
 * blank canvas → a finished landscape. New pieces arrive with a springy pop
 * (squash & stretch) rather than appearing. `done` means the session finished.
 *
 * Units: the companion is about 0.5 tall; y = 0 is the ground.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { BookProp, MugProp, NotebookProp } from '@/features/doll/props3d';
import { lumpGeometry, roundedBox, taperedTube } from '@/features/doll/geom';
import { mat } from '@/features/doll/materials';
import type { SceneActivity } from './activities';
import type { ScenePalette } from './palette';

export interface PropsState {
  p: number;
  done: boolean;
  running: boolean;
  reduced: boolean;
  pal: ScenePalette;
}

const memo = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Double-sided variant for open shapes (bowls, tins, buckets) so you can see inside them. */
function matDS(kind: Parameters<typeof mat>[0], color: string) {
  return once(`ds:${kind}:${color}`, () => {
    const m = mat(kind, color).clone();
    m.side = THREE.DoubleSide;
    return m;
  });
}
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/* ───────────── motion helpers ───────────── */

/**
 * Springs its children from nothing to full size when `show` turns on, with a
 * squash on landing. Stays put (no animation) under Reduce motion.
 */
export function Pop({ show, children, delay = 0, reduced, position, rotation, scale = 1 }: { show: boolean; children: ReactNode; delay?: number; reduced: boolean; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const g = useRef<THREE.Group>(null);
  const st = useRef({ s: show ? 1 : 0, v: 0, wait: 0 });
  const was = useRef(show);
  useEffect(() => {
    if (show && !was.current) st.current.wait = delay;
    was.current = show;
  }, [show, delay]);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const s = st.current;
    const target = show ? 1 : 0;
    if (reduced) s.s = target;
    else if (s.wait > 0) s.wait -= dt;
    else {
      const f = 220 * (target - s.s) - 13 * s.v;
      s.v += f * Math.min(dt, 0.033);
      s.s += s.v * Math.min(dt, 0.033);
    }
    const k = Math.max(0, s.s);
    // stretch on the way up, squash as it settles
    const sq = reduced ? 0 : Math.max(-0.25, Math.min(0.25, s.v * 0.02));
    o.scale.set(k * scale * (1 - sq * 0.5), k * scale * (1 + sq), k * scale * (1 - sq * 0.5));
    o.visible = k > 0.002;
  });
  return (
    <group position={position} rotation={rotation}>
      <group ref={g}>{children}</group>
    </group>
  );
}

/** Runs `fn(t)` every frame while the session runs (and once otherwise). */
function useLoop(running: boolean, reduced: boolean, fn: (t: number, dt: number) => void) {
  const t = useRef(0);
  useFrame((_, dt) => {
    if (running && !reduced) t.current += Math.min(dt, 0.05);
    fn(t.current, dt);
  });
}

/* ───────────── shared furniture ───────────── */

function Table({ w = 0.5, d = 0.26, h = 0.17, top, leg }: { w?: number; d?: number; h?: number; top: string; leg: string }) {
  const g = once(`table${w}${d}${h}`, () => ({ top: roundedBox(w, 0.024, d, 0.01, 3), leg: roundedBox(0.026, h, 0.026, 0.008, 2) }));
  return (
    <group>
      <mesh geometry={g.top} material={mat('wood', top)} position={[0, h, 0]} castShadow receiveShadow />
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} geometry={g.leg} material={mat('wood', leg)} position={[x * (w / 2 - 0.04), h / 2, z * (d / 2 - 0.04)]} castShadow />
      ))}
    </group>
  );
}

function Lamp({ on, pal }: { on: boolean; pal: ScenePalette }) {
  const g = once('lamp', () => ({
    base: new THREE.CylinderGeometry(0.035, 0.04, 0.012, 24),
    arm: taperedTube([V(0, 0, 0), V(0.01, 0.09, 0), V(0.045, 0.14, 0)], () => 0.004, 16, 8),
    shade: new THREE.ConeGeometry(0.04, 0.05, 24, 1, true),
  }));
  return (
    <group>
      <mesh geometry={g.base} material={mat('lacquer', '#7d9a86')} position={[0, 0.006, 0]} castShadow />
      <mesh geometry={g.arm} material={mat('lacquer', '#7d9a86')} />
      <group position={[0.05, 0.135, 0]} rotation={[0, 0, -0.5]}>
        <mesh geometry={g.shade} material={mat('lacquer', '#7d9a86')} castShadow />
        <mesh position={[0, -0.018, 0]} material={on ? mat('emissive', '#ffd98f') : mat('ceramic', '#fff6df')}>
          <sphereGeometry args={[0.014, 16, 12]} />
        </mesh>
      </group>
      {on && <pointLight position={[0.06, 0.1, 0.04]} intensity={pal.light.lamp * 0.25} distance={1.4} decay={2} color={pal.glow} />}
    </group>
  );
}

function Lantern({ pal }: { pal: ScenePalette }) {
  return (
    <group>
      <mesh material={mat('lacquer', '#5f6b62')} position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.03, 0.034, 0.024, 16]} />
      </mesh>
      <mesh material={mat('emissive', '#ffcf7d')} position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.05, 16]} />
      </mesh>
      <mesh material={mat('lacquer', '#5f6b62')} position={[0, 0.085, 0]}>
        <coneGeometry args={[0.034, 0.03, 16]} />
      </mesh>
      <pointLight position={[0, 0.06, 0.02]} intensity={pal.light.lamp * 0.3} distance={1.6} decay={2} color={pal.glow} />
    </group>
  );
}

/** Soft steam: three translucent puffs rising and fading. */
function Steam({ on, reduced, scale = 1 }: { on: boolean; reduced: boolean; scale?: number }) {
  const refs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const m = useMemo(() => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })), []);
  useFrame((st) => {
    refs.forEach((r, i) => {
      if (!r.current) return;
      const t = ((reduced ? 0.4 : st.clock.elapsedTime * 0.45) + i / 3) % 1;
      r.current.position.set(Math.sin(t * 6 + i) * 0.012, t * 0.14 * scale, 0);
      r.current.scale.setScalar((0.012 + t * 0.022) * scale);
      m[i].opacity = on ? Math.sin(t * Math.PI) * 0.45 : 0;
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

/** A soft four-point twinkle that marks a finished piece. */
function Sparkle({ show, reduced, position }: { show: boolean; reduced: boolean; position: [number, number, number] }) {
  const g = useRef<THREE.Group>(null);
  const geo = once('spark', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 1);
    s.quadraticCurveTo(0.12, 0.12, 1, 0);
    s.quadraticCurveTo(0.12, -0.12, 0, -1);
    s.quadraticCurveTo(-0.12, -0.12, -1, 0);
    s.quadraticCurveTo(-0.12, 0.12, 0, 1);
    return new THREE.ShapeGeometry(s, 8);
  });
  useFrame((st) => {
    if (!g.current) return;
    const t = st.clock.elapsedTime;
    g.current.children.forEach((c, i) => {
      const k = reduced ? 0.8 : 0.5 + 0.5 * Math.sin(t * 2.4 + i * 2.1);
      c.scale.setScalar(0.018 * k);
      c.rotation.z = reduced ? 0 : t * 0.6 + i;
    });
  });
  if (!show) return null;
  return (
    <group ref={g} position={position}>
      {[
        [0, 0, 0],
        [0.07, -0.05, 0.02],
        [-0.06, -0.03, 0.03],
      ].map((p, i) => (
        <mesh key={i} geometry={geo} material={mat('shine', i === 1 ? '#fff6d8' : '#ffe39a')} position={p as [number, number, number]} />
      ))}
    </group>
  );
}

/* ───────────── the nine pieces of work ───────────── */

function Studying({ p, done, running, reduced, pal }: PropsState) {
  const pencil = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (pencil.current) {
      pencil.current.position.x = -0.01 + Math.sin(t * 5) * 0.012;
      pencil.current.rotation.z = 0.5 + Math.sin(t * 10) * 0.08;
    }
  });
  const pages = Math.floor(p * 6);
  return (
    <group>
      <Table w={0.62} d={0.3} h={0.17} top={pal.wood} leg={pal.woodDark} />
      <group position={[0, 0.182, 0]}>
        <group position={[-0.04, 0, 0.03]} rotation={[0, 0.12, 0]} scale={1.15}>
          <NotebookProp color={pal.night ? '#8c90b2' : '#b9c7b5'} />
        </group>
        <group ref={pencil} position={[-0.01, 0.02, 0.05]}>
          <mesh material={mat('lacquer', '#e3c37a')} rotation={[Math.PI / 2.4, 0, 0.5]}>
            <cylinderGeometry args={[0.005, 0.005, 0.08, 6]} />
          </mesh>
        </group>
        {/* the finished pages pile up beside */}
        {Array.from({ length: 6 }, (_, i) => (
          <Pop key={i} show={i < pages || done} reduced={reduced} position={[0.17, 0.004 + i * 0.006, 0.02]} rotation={[0, (i % 2 ? 0.08 : -0.06), 0]}>
            <mesh material={mat('plain', i % 2 ? '#fffaf0' : '#f6efe0')}>
              <boxGeometry args={[0.085, 0.005, 0.11]} />
            </mesh>
          </Pop>
        ))}
        <Pop show={done} reduced={reduced} position={[0.17, 0.05, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <Star />
        </Pop>
        <group position={[-0.24, 0, -0.06]}>
          <Lamp on={pal.night || pal.light.lamp > 0} pal={pal} />
        </group>
        <group position={[0.26, 0, -0.07]} scale={1.1}>
          <MugProp color="#efe7da" steam={running && !reduced} />
        </group>
      </group>
      <Sparkle show={done} reduced={reduced} position={[0.17, 0.3, 0.05]} />
    </group>
  );
}

function Star() {
  const g = once('star', () => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.018 : 0.04;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 });
    geo.center();
    return geo;
  });
  return <mesh geometry={g} material={mat('lacquer', '#e6b85c')} castShadow />;
}

function Reading({ p, done, running, reduced, pal }: PropsState) {
  const page = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (!page.current) return;
    // a page turns every few seconds
    const c = (t % 7) / 7;
    const flip = c > 0.85 ? (c - 0.85) / 0.15 : 0;
    page.current.rotation.y = -Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * flip));
  });
  const read = Math.min(4, Math.floor(p * 5));
  const colors = ['#9fb1c4', '#cfa79a', '#a7b99f', '#d9c48f'];
  return (
    <group>
      {/* picnic blanket */}
      <mesh geometry={once('blanket', () => roundedBox(0.8, 0.012, 0.46, 0.006, 2))} material={mat('cloth', pal.night ? '#5d5f78' : '#e7d6c3')} position={[0.08, 0.006, 0.02]} receiveShadow />
      <mesh geometry={once('blanketB', () => roundedBox(0.72, 0.004, 0.38, 0.003, 2))} material={mat('cloth', pal.night ? '#6c6d88' : '#d7a99a')} position={[0.08, 0.014, 0.02]} receiveShadow />
      <group position={[0, 0.2, 0.15]} rotation={[-0.75, 0, 0]} scale={1.2}>
        <BookProp ref={page} color={pal.night ? '#7f84a8' : '#a7b99f'} />
      </group>
      {/* finished books stack up */}
      {colors.map((c, i) => (
        <Pop key={i} show={i < read || done} reduced={reduced} position={[0.3, 0.03 + i * 0.026, 0.05]} rotation={[0, i % 2 ? 0.2 : -0.15, 0]}>
          <mesh geometry={once('rbook', () => roundedBox(0.12, 0.024, 0.085, 0.005, 2))} material={mat('cloth', c)} castShadow />
          <mesh position={[0.004, 0, 0]} material={mat('plain', '#fbf5e8')}>
            <boxGeometry args={[0.112, 0.018, 0.078]} />
          </mesh>
        </Pop>
      ))}
      <group position={[0.3, 0.012, -0.12]} scale={1.1}>
        <MugProp color="#efe7da" steam={running && !reduced} />
      </group>
      {pal.night && (
        <group position={[-0.3, 0.012, -0.08]}>
          <Lantern pal={pal} />
        </group>
      )}
      <Sparkle show={done} reduced={reduced} position={[0.3, 0.2, 0.08]} />
    </group>
  );
}

function Plant({ q, bloom, color, reduced, seed }: { q: number; bloom: boolean; color: string; reduced: boolean; seed: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    if (g.current && !reduced) g.current.rotation.z = Math.sin(st.clock.elapsedTime * 1.3 + seed) * 0.05;
  });
  const h = 0.02 + 0.12 * clamp01(q);
  const leaf = once('leaf', () => {
    const l = lumpGeometry(1, 0, 0);
    l.scale(0.024, 0.006, 0.012);
    l.translate(0.022, 0, 0);
    return l;
  });
  const petal = once('petal', () => {
    const l = lumpGeometry(1, 0, 0);
    l.scale(0.016, 0.006, 0.011);
    l.translate(0.016, 0, 0);
    return l;
  });
  return (
    <group>
      <Pop show={q > 0} reduced={reduced}>
        <mesh material={mat('rubber', '#7a5f4c')} scale={[0.03, 0.012, 0.03]}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
      </Pop>
      <group ref={g}>
        <mesh material={mat('leaf', '#7f9e7c')} position={[0, h / 2, 0]} scale={[1, q > 0.05 ? 1 : 0.001, 1]}>
          <cylinderGeometry args={[0.004, 0.005, h, 8]} />
        </mesh>
        <Pop show={q > 0.3} reduced={reduced} position={[0, h * 0.45, 0]} rotation={[0, 0.4, 0.3]}>
          <mesh geometry={leaf} material={mat('leaf', '#8fae86')} />
        </Pop>
        <Pop show={q > 0.45} reduced={reduced} position={[0, h * 0.65, 0]} rotation={[0, Math.PI - 0.3, 0.35]}>
          <mesh geometry={leaf} material={mat('leaf', '#7f9e7c')} />
        </Pop>
        <Pop show={q > 0.7} reduced={reduced} position={[0, h, 0]}>
          <mesh material={mat('cloth', bloom ? '#f2d58b' : '#9db68f')} scale={bloom ? 0.011 : 0.014}>
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
          <Pop show={bloom} reduced={reduced}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <mesh key={i} geometry={petal} material={mat('cloth', color)} rotation={[0, (i / 6) * Math.PI * 2, 0.25]} />
            ))}
          </Pop>
        </Pop>
      </group>
    </group>
  );
}

function Gardening({ p, done, running, reduced, pal }: PropsState) {
  const can = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const pouring = running && p > 0.12 && p < 0.9;
  useLoop(running, reduced, (t) => {
    if (can.current) can.current.rotation.z += ((pouring ? -0.55 - Math.sin(t * 2) * 0.08 : 0) - can.current.rotation.z) * 0.08;
    if (drops.current) {
      drops.current.visible = pouring && !reduced;
      drops.current.children.forEach((d, i) => {
        const k = (t * 1.6 + i / 4) % 1;
        d.position.set(0.12 + k * 0.03, -k * 0.11, (i % 2) * 0.01);
      });
    }
  });
  const colors = [pal.bloom[0], pal.bloom[1], '#c9b8d8', pal.bloom[0], pal.bloom[1]];
  const box = once('bed', () => roundedBox(0.52, 0.07, 0.2, 0.012, 3));
  const soil = once('soil', () => roundedBox(0.48, 0.02, 0.16, 0.008, 2));
  return (
    <group>
      <group position={[0.2, 0, 0]}>
        <mesh geometry={box} material={mat('wood', pal.wood)} position={[0, 0.035, 0]} castShadow receiveShadow />
        <mesh geometry={soil} material={mat('rubber', '#6f5747')} position={[0, 0.066, 0]} receiveShadow />
        {colors.map((c, i) => {
          const start = i * 0.11;
          const q = done ? 1 : clamp01((p - start) / 0.45);
          return (
            <group key={i} position={[-0.19 + i * 0.095, 0.074, (i % 2 ? 0.03 : -0.025)]} scale={1.35}>
              <Plant q={q} bloom={done || q >= 1} color={c} reduced={reduced} seed={i * 1.7} />
            </group>
          );
        })}
      </group>
      {/* the watering can, held at the companion's side */}
      <group ref={can} position={[-0.06, 0.13, 0.13]}>
        <mesh material={mat('lacquer', '#8fb0b4')} castShadow>
          <cylinderGeometry args={[0.03, 0.034, 0.05, 20]} />
        </mesh>
        <mesh geometry={once('spout', () => taperedTube([V(0.02, -0.01, 0), V(0.06, 0.01, 0), V(0.095, 0.03, 0)], (t) => 0.006 + t * 0.003, 12, 8))} material={mat('lacquer', '#8fb0b4')} />
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.012, 0.03, 0]} material={mat('lacquer', '#77999e')}>
          <torusGeometry args={[0.022, 0.004, 8, 20, Math.PI]} />
        </mesh>
        <group ref={drops}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} material={mat('glass', '#cfe6f0')} scale={0.006}>
              <sphereGeometry args={[1, 8, 6]} />
            </mesh>
          ))}
        </group>
      </group>
      <Sparkle show={done} reduced={reduced} position={[0.2, 0.32, 0.05]} />
    </group>
  );
}

function Veg({ kind }: { kind: number }) {
  if (kind === 0)
    return (
      <group rotation={[0, 0, Math.PI / 2]}>
        <mesh material={mat('lacquer', '#e0925c')}>
          <coneGeometry args={[0.012, 0.06, 12]} />
        </mesh>
        <mesh position={[0, 0.034, 0]} material={mat('leaf', '#7f9e7c')} scale={[0.008, 0.012, 0.008]}>
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
      </group>
    );
  if (kind === 1)
    return (
      <mesh material={mat('lacquer', '#d9766a')} scale={[0.022, 0.019, 0.022]}>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
    );
  return (
    <group>
      <mesh material={mat('ceramic', '#efe3cf')} position={[0, -0.006, 0]}>
        <cylinderGeometry args={[0.007, 0.008, 0.02, 10]} />
      </mesh>
      <mesh material={mat('cloth', '#c9a585')} position={[0, 0.006, 0]} scale={[0.02, 0.011, 0.02]}>
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
    </group>
  );
}

/** A vegetable that hops from the board into the pot when its moment comes. */
function Hopper({ at, p, done, reduced, from, to, kind }: { at: number; p: number; done: boolean; reduced: boolean; from: THREE.Vector3; to: THREE.Vector3; kind: number }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(p >= at || done ? 1 : 0);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const goal = p >= at || done ? 1 : 0;
    if (reduced) t.current = goal;
    else t.current = goal > t.current ? Math.min(1, t.current + dt / 0.75) : goal;
    const k = t.current;
    o.position.lerpVectors(from, to, k);
    o.position.y += Math.sin(k * Math.PI) * 0.14;
    o.rotation.z = k * Math.PI * 2;
    o.visible = k < 0.98;
  });
  return (
    <group ref={g}>
      <Veg kind={kind} />
    </group>
  );
}

function Cooking({ p, done, running, reduced, pal }: PropsState) {
  const ladle = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (ladle.current) ladle.current.rotation.y = t * 2.2;
  });
  const pot = once('pot', () =>
    new THREE.LatheGeometry(
      [V(0, 0, 0), V(0.07, 0, 0), V(0.08, 0.012, 0), V(0.082, 0.07, 0), V(0.088, 0.078, 0), V(0.08, 0.08, 0), V(0.074, 0.072, 0), V(0.0, 0.07, 0)].map((v) => new THREE.Vector2(v.x, v.y)),
      32,
    ),
  );
  const board = once('board', () => roundedBox(0.2, 0.014, 0.12, 0.006, 2));
  const level = 0.02 + 0.04 * clamp01(p * 1.3);
  return (
    <group>
      {/* little enamel stove */}
      <mesh geometry={once('stove', () => roundedBox(0.3, 0.17, 0.24, 0.02, 3))} material={mat('ceramic', pal.night ? '#c9c5bd' : '#efe8da')} position={[0.18, 0.085, 0]} castShadow receiveShadow />
      <mesh material={mat('lacquer', '#3f3b3c')} position={[0.18, 0.08, 0.121]}>
        <boxGeometry args={[0.18, 0.08, 0.004]} />
      </mesh>
      <mesh material={mat('emissive', '#f1a35a')} position={[0.18, 0.074, 0.124]} scale={[1, running ? 1 : 0.001, 1]}>
        <boxGeometry args={[0.12, 0.012, 0.002]} />
      </mesh>
      <group position={[0.18, 0.17, 0]}>
        <mesh geometry={pot} material={matDS('lacquer', '#7f9a86')} castShadow />
        <mesh material={mat('lacquer', '#e3a86c')} position={[0, level, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.074, 28]} />
        </mesh>
        <group ref={ladle}>
          <group position={[0.03, 0.06, 0]} rotation={[0, 0, -0.35]}>
            <mesh material={mat('wood', pal.wood)}>
              <cylinderGeometry args={[0.005, 0.005, 0.16, 8]} />
            </mesh>
          </group>
        </group>
        <group position={[0, 0.08, 0]}>
          <Steam on={p > 0.12 || done} reduced={reduced} />
        </group>
      </group>
      {/* the chopping board and what goes in */}
      <group position={[-0.02, 0, 0.2]}>
        <mesh geometry={board} material={mat('wood', pal.wood)} position={[0, 0.007, 0]} receiveShadow castShadow />
      </group>
      {[0, 1, 2].map((k) => (
        <Hopper key={k} kind={k} at={0.18 + k * 0.25} p={p} done={done} reduced={reduced} from={V(-0.08 + k * 0.06, 0.032, 0.2)} to={V(0.18, 0.24, 0)} />
      ))}
      <Pop show={done} reduced={reduced} position={[-0.02, 0.014, 0.2]}>
        <mesh geometry={once('bowl', () => new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2))} material={matDS('ceramic', '#f2ebe0')} position={[0, 0.045, 0]} />
        <mesh material={mat('lacquer', '#e3a86c')} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.04, 24]} />
        </mesh>
      </Pop>
      <Sparkle show={done} reduced={reduced} position={[0.02, 0.22, 0.22]} />
    </group>
  );
}

function Baking({ p, done, running, reduced, pal }: PropsState) {
  const whisk = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (whisk.current) {
      whisk.current.rotation.y = t * 7;
      whisk.current.position.x = Math.sin(t * 3.5) * 0.012;
    }
  });
  const mixing = p < 0.34 && !done;
  const rising = p >= 0.34 && p < 0.67 && !done;
  const cake = p >= 0.67 || done;
  const rise = clamp01((p - 0.34) / 0.3);
  const berries = done ? 5 : Math.floor(clamp01((p - 0.72) / 0.26) * 5);
  const bowl = once('mixbowl', () => new THREE.SphereGeometry(0.075, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
  return (
    <group>
      <Table w={0.64} d={0.3} h={0.17} top={pal.wood} leg={pal.woodDark} />
      <group position={[0, 0.182, 0.02]}>
        <Pop show={mixing} reduced={reduced} position={[0.02, 0, 0]}>
          <mesh geometry={bowl} material={matDS('ceramic', '#e9ede6')} position={[0, 0.075, 0]} castShadow />
          <mesh material={mat('cloth', '#f3e2bd')} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.066, 24]} />
          </mesh>
          <group ref={whisk} position={[0, 0.09, 0]} rotation={[0, 0, 0.3]}>
            <mesh material={mat('metal', '#c7cccf')} position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.004, 0.004, 0.08, 8]} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <mesh key={i} material={mat('metal', '#c7cccf')} position={[0, -0.012, 0]} rotation={[0, (i * Math.PI) / 3, 0]} scale={[1, 1.5, 1]}>
                <torusGeometry args={[0.014, 0.0015, 6, 16]} />
              </mesh>
            ))}
          </group>
        </Pop>
        <Pop show={rising} reduced={reduced} position={[0.02, 0, 0]}>
          <mesh material={matDS('metal', '#b9bfc2')} position={[0, 0.025, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.075, 0.05, 32, 1, true]} />
          </mesh>
          <mesh material={mat('cloth', '#e8c58e')} position={[0, 0.01 + rise * 0.04, 0]} scale={[0.074, 0.02 + rise * 0.03, 0.074]}>
            <sphereGeometry args={[1, 24, 12]} />
          </mesh>
        </Pop>
        <Pop show={cake} reduced={reduced} position={[0.02, 0, 0]}>
          <mesh material={mat('ceramic', '#f4efe6')} position={[0, 0.004, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.008, 32]} />
          </mesh>
          <mesh material={mat('cloth', '#e2b27c')} position={[0, 0.038, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.06, 32]} />
          </mesh>
          <mesh geometry={once('frost', () => lumpGeometry(0.08, 0.03, 0))} material={mat('ceramic', '#fbf3ec')} position={[0, 0.07, 0]} scale={[1, 0.28, 1]} />
          {Array.from({ length: 5 }, (_, i) => (
            <Pop key={i} show={i < berries} reduced={reduced} position={[Math.cos((i / 5) * Math.PI * 2) * 0.045, 0.09, Math.sin((i / 5) * Math.PI * 2) * 0.045]}>
              <mesh material={mat('lacquer', '#c9645e')} scale={0.011}>
                <sphereGeometry args={[1, 12, 10]} />
              </mesh>
            </Pop>
          ))}
          <Pop show={done} reduced={reduced} position={[0, 0.09, 0]}>
            <mesh material={mat('lacquer', '#b8a9d4')} position={[0, 0.025, 0]}>
              <cylinderGeometry args={[0.004, 0.004, 0.05, 8]} />
            </mesh>
            <mesh material={mat('emissive', '#ffcd7a')} position={[0, 0.058, 0]} scale={[0.006, 0.011, 0.006]}>
              <sphereGeometry args={[1, 10, 8]} />
            </mesh>
            <pointLight position={[0, 0.07, 0.02]} intensity={0.25 + pal.light.lamp * 0.1} distance={0.8} decay={2} color="#ffcd7a" />
          </Pop>
        </Pop>
        <group position={[0.02, 0.06, 0]}>
          <Steam on={rising && running} reduced={reduced} scale={0.8} />
        </group>
        {/* flour, eggs, a rolling pin */}
        <mesh geometry={once('flour', () => roundedBox(0.06, 0.08, 0.04, 0.012, 3))} material={mat('cloth', '#efe6d4')} position={[-0.2, 0.04, -0.05]} rotation={[0, 0.3, 0.05]} castShadow />
        {[0, 1].map((i) => (
          <mesh key={i} material={mat('ceramic', '#f6ecde')} position={[-0.12 + i * 0.035, 0.018, 0.07]} scale={[0.015, 0.02, 0.015]} castShadow>
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
        ))}
        <mesh material={mat('wood', pal.wood)} position={[0.2, 0.012, 0.06]} rotation={[0, 0.4, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 0.14, 12]} />
        </mesh>
      </group>
      <Sparkle show={done} reduced={reduced} position={[0.04, 0.38, 0.05]} />
    </group>
  );
}

/** The canvas paints itself in layers as the session goes. */
function usePainting(p: number, done: boolean, pal: ScenePalette) {
  const steps = done ? 20 : Math.floor(p * 20);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 200;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  useEffect(() => {
    const g = canvas.getContext('2d')!;
    const k = steps / 20;
    g.fillStyle = '#fbf7ee';
    g.fillRect(0, 0, 256, 200);
    const a = (from: number, to: number) => clamp01((k - from) / (to - from));
    // sky wash
    g.globalAlpha = a(0, 0.25);
    const sky = g.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#b9cdd6');
    sky.addColorStop(1, '#f1dcc0');
    g.fillStyle = sky;
    g.fillRect(8, 8, 240, 130 * Math.max(0.2, a(0, 0.25)));
    // sun
    g.globalAlpha = a(0.25, 0.4);
    g.fillStyle = '#f2c98b';
    g.beginPath();
    g.arc(180, 62, 20, 0, Math.PI * 2);
    g.fill();
    // hills
    g.globalAlpha = a(0.35, 0.6);
    g.fillStyle = '#a8bba6';
    g.beginPath();
    g.moveTo(8, 130);
    g.bezierCurveTo(60, 90, 120, 100, 160, 118);
    g.bezierCurveTo(200, 100, 230, 104, 248, 112);
    g.lineTo(248, 192);
    g.lineTo(8, 192);
    g.fill();
    g.globalAlpha = a(0.5, 0.75);
    g.fillStyle = '#86a083';
    g.beginPath();
    g.moveTo(8, 160);
    g.bezierCurveTo(80, 128, 170, 140, 248, 150);
    g.lineTo(248, 192);
    g.lineTo(8, 192);
    g.fill();
    // a tree and some flowers
    g.globalAlpha = a(0.7, 0.9);
    g.fillStyle = '#8c7462';
    g.fillRect(58, 118, 6, 26);
    g.fillStyle = '#6f8f6c';
    g.beginPath();
    g.arc(61, 108, 20, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = a(0.85, 1);
    ['#e3a99b', '#efd28f', '#ffffff'].forEach((c, i) => {
      for (let j = 0; j < 5; j++) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(30 + j * 46 + i * 12, 172 + ((j + i) % 3) * 6, 4, 0, Math.PI * 2);
        g.fill();
      }
    });
    g.globalAlpha = 1;
    tex.needsUpdate = true;
  }, [steps, canvas, tex, pal]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function Painting({ p, done, running, reduced, pal }: PropsState) {
  const brush = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (brush.current) {
      brush.current.position.x = 0.015 * Math.sin(t * 4);
      brush.current.position.y = 0.012 * Math.sin(t * 8);
    }
  });
  const tex = usePainting(p, done, pal);
  const leg = once('easelLeg', () => roundedBox(0.016, 0.5, 0.016, 0.006, 2));
  return (
    <group>
      <group position={[0.2, 0, -0.02]} rotation={[0, -0.35, 0]}>
        <mesh geometry={leg} material={mat('wood', pal.wood)} position={[-0.1, 0.24, 0.02]} rotation={[0.08, 0, -0.18]} castShadow />
        <mesh geometry={leg} material={mat('wood', pal.wood)} position={[0.1, 0.24, 0.02]} rotation={[0.08, 0, 0.18]} castShadow />
        <mesh geometry={leg} material={mat('wood', pal.woodDark)} position={[0, 0.23, -0.09]} rotation={[-0.35, 0, 0]} />
        <mesh material={mat('wood', pal.wood)} position={[0, 0.17, 0.045]}>
          <boxGeometry args={[0.26, 0.016, 0.03]} />
        </mesh>
        <group position={[0, 0.3, 0.05]} rotation={[-0.1, 0, 0]}>
          <mesh geometry={once('canvasBox', () => roundedBox(0.25, 0.2, 0.014, 0.004, 2))} material={mat('wood', done ? '#cfa35c' : '#efe7d6')} castShadow />
          <mesh position={[0, 0, 0.0075]}>
            <planeGeometry args={[0.232, 0.182]} />
            <meshStandardMaterial map={tex} roughness={0.85} />
          </mesh>
        </group>
      </group>
      {/* the companion's brush and a little palette on a stool */}
      <group ref={brush}>
        <group position={[0.02, 0.2, 0.12]} rotation={[0.3, 0, -0.9]}>
          <mesh material={mat('wood', pal.woodDark)}>
            <cylinderGeometry args={[0.004, 0.003, 0.1, 8]} />
          </mesh>
          <mesh position={[0, 0.055, 0]} material={mat('cloth', '#c9645e')} scale={[0.006, 0.012, 0.006]}>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        </group>
      </group>
      <group position={[-0.34, 0, 0.08]}>
        {/* a little three-legged stool */}
        <mesh material={mat('wood', pal.wood)} position={[0, 0.112, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.016, 24]} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} material={mat('wood', pal.woodDark)} position={[Math.cos((i / 3) * Math.PI * 2) * 0.034, 0.052, Math.sin((i / 3) * Math.PI * 2) * 0.034]} rotation={[Math.sin((i / 3) * Math.PI * 2) * 0.18, 0, -Math.cos((i / 3) * Math.PI * 2) * 0.18]} castShadow>
            <cylinderGeometry args={[0.006, 0.007, 0.11, 8]} />
          </mesh>
        ))}
        <mesh geometry={once('palette', () => roundedBox(0.12, 0.008, 0.08, 0.004, 2))} material={mat('wood', '#d9b88a')} position={[0, 0.124, 0]} rotation={[0, 0.4, 0]} />
        {['#c9645e', '#e3c37a', '#8fb0b4', '#a7b99f', '#fbf3ec'].map((c, i) => (
          <mesh key={c} material={mat('lacquer', c)} position={[-0.04 + i * 0.02, 0.13, (i % 2 ? 0.012 : -0.012)]} scale={[0.008, 0.004, 0.008]}>
            <sphereGeometry args={[1, 10, 6]} />
          </mesh>
        ))}
      </group>
      <Sparkle show={done} reduced={reduced} position={[0.25, 0.48, 0.1]} />
    </group>
  );
}

function Bird({ reduced }: { reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    if (g.current && !reduced) g.current.rotation.z = Math.max(0, Math.sin(st.clock.elapsedTime * 2.5)) ** 8 * 0.4;
  });
  return (
    <group ref={g}>
      <mesh material={mat('cloth', '#9fb1c4')} scale={[0.024, 0.02, 0.02]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      <mesh material={mat('cloth', '#9fb1c4')} position={[0.018, 0.018, 0]} scale={0.014}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      <mesh material={mat('lacquer', '#e3b26a')} position={[0.032, 0.017, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.004, 0.01, 8]} />
      </mesh>
      <mesh material={mat('eye', '#211a1f')} position={[0.026, 0.022, 0.008]} scale={0.0025}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
      <mesh material={mat('cloth', '#f1e7d4')} position={[0.004, 0.0, 0.014]} scale={[0.014, 0.012, 0.006]}>
        <sphereGeometry args={[1, 12, 8]} />
      </mesh>
    </group>
  );
}

function Building({ p, done, running, reduced, pal }: PropsState) {
  const hammer = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (hammer.current) hammer.current.rotation.z = -0.2 + Math.max(0, Math.sin(t * 5)) * 0.9;
  });
  const painted = p > 0.86 || done;
  const raw = pal.night ? '#a08a74' : '#e2c39b';
  const paint = '#9fb59c';
  const wall = mat('wood', painted ? paint : raw);
  const roof = mat('wood', painted ? '#b97f6a' : pal.wood);
  const plank = once('plank', () => roundedBox(0.16, 0.012, 0.12, 0.004, 2));
  const side = once('side', () => roundedBox(0.012, 0.1, 0.1, 0.003, 2));
  const front = once('front', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.07, 0);
    s.lineTo(0.07, 0);
    s.lineTo(0.07, 0.1);
    s.lineTo(0, 0.16);
    s.lineTo(-0.07, 0.1);
    s.lineTo(-0.07, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0.085, 0.022, 0, Math.PI * 2, false);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
    return g;
  });
  const roofG = once('roof', () => roundedBox(0.11, 0.012, 0.15, 0.004, 2));
  return (
    <group>
      {/* sawhorse bench */}
      <group position={[0.2, 0, 0]}>
        <mesh geometry={once('benchTop', () => roundedBox(0.4, 0.03, 0.14, 0.008, 2))} material={mat('wood', pal.wood)} position={[0, 0.15, 0]} castShadow receiveShadow />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.15, 0, 0]}>
            <mesh material={mat('wood', pal.woodDark)} position={[0, 0.075, 0.04]} rotation={[0.25, 0, 0]}>
              <boxGeometry args={[0.02, 0.16, 0.02]} />
            </mesh>
            <mesh material={mat('wood', pal.woodDark)} position={[0, 0.075, -0.04]} rotation={[-0.25, 0, 0]}>
              <boxGeometry args={[0.02, 0.16, 0.02]} />
            </mesh>
          </group>
        ))}
        <group position={[0.02, 0.166, 0]}>
          <Pop show reduced={reduced}>
            <mesh geometry={plank} material={wall} position={[0, 0.006, 0]} castShadow />
          </Pop>
          <Pop show={p > 0.18 || done} reduced={reduced} position={[-0.065, 0.062, 0]}>
            <mesh geometry={side} material={wall} castShadow />
          </Pop>
          <Pop show={p > 0.3 || done} reduced={reduced} position={[0.065, 0.062, 0]}>
            <mesh geometry={side} material={wall} castShadow />
          </Pop>
          <Pop show={p > 0.42 || done} reduced={reduced} position={[0, 0.012, 0.048]}>
            <mesh geometry={front} material={wall} castShadow />
            <mesh material={mat('wood', pal.woodDark)} position={[0, 0.045, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.003, 0.003, 0.04, 6]} />
            </mesh>
          </Pop>
          <Pop show={p > 0.58 || done} reduced={reduced} position={[-0.038, 0.142, 0]} rotation={[0, 0, 0.72]}>
            <mesh geometry={roofG} material={roof} castShadow />
          </Pop>
          <Pop show={p > 0.72 || done} reduced={reduced} position={[0.038, 0.142, 0]} rotation={[0, 0, -0.72]}>
            <mesh geometry={roofG} material={roof} castShadow />
          </Pop>
          <Pop show={done} reduced={reduced} position={[0.01, 0.2, 0]} delay={0.4}>
            <Bird reduced={reduced} />
          </Pop>
        </group>
        {/* spare planks, used up as the house goes together */}
        {[0, 1, 2].map((i) => (
          <Pop key={i} show={p < 0.3 + i * 0.25 && !done} reduced={reduced} position={[-0.32 + i * 0.02, 0.008 + i * 0.013, 0.12]} rotation={[0, 0.3 - i * 0.2, 0]}>
            <mesh geometry={once('spare', () => roundedBox(0.18, 0.012, 0.05, 0.004, 2))} material={mat('wood', raw)} castShadow />
          </Pop>
        ))}
      </group>
      <group ref={hammer} position={[0.04, 0.17, 0.12]}>
        <mesh material={mat('wood', pal.woodDark)} position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.005, 0.006, 0.08, 8]} />
        </mesh>
        <mesh material={mat('metal', '#8f9599')} position={[0.085, 0, 0]}>
          <boxGeometry args={[0.014, 0.036, 0.014]} />
        </mesh>
      </group>
      {pal.night && (
        <group position={[-0.36, 0, -0.06]}>
          <Lantern pal={pal} />
        </group>
      )}
      <Sparkle show={done} reduced={reduced} position={[0.24, 0.46, 0.06]} />
    </group>
  );
}

function Knitting({ p, done, running, reduced, pal }: PropsState) {
  const needles = useRef<THREE.Group>(null);
  useLoop(running, reduced, (t) => {
    if (needles.current) {
      needles.current.children[0].rotation.z = 0.7 + Math.sin(t * 8) * 0.12;
      needles.current.children[1].rotation.z = -0.7 - Math.sin(t * 8 + 1) * 0.12;
    }
  });
  const rows = done ? 14 : 1 + Math.floor(p * 13);
  const stripes = ['#c98f84', '#efe3cf', '#9fb59c'];
  const seg = once('scarfSeg', () => roundedBox(0.085, 0.024, 0.014, 0.006, 2));
  return (
    <group>
      {/* pouf the companion sits on */}
      <mesh geometry={once('pouf', () => lumpGeometry(0.12, 0.08, 0))} material={mat('knit', pal.night ? '#6a6176' : '#d7c4b0')} position={[-0.05, 0.045, -0.04]} scale={[1.1, 0.4, 1]} receiveShadow castShadow />
      <group ref={needles} position={[-0.05, 0.25, 0.16]}>
        {[0, 1].map((i) => (
          <mesh key={i} material={mat('wood', '#d9b88a')} rotation={[0.3, 0, i ? -0.7 : 0.7]}>
            <cylinderGeometry args={[0.003, 0.003, 0.14, 6]} />
          </mesh>
        ))}
      </group>
      {/* the scarf hangs from the needles, row by row, and pools on the floor */}
      {Array.from({ length: 14 }, (_, i) => {
        const hang = Math.min(i, 8);
        const lay = Math.max(0, i - 8);
        const y = 0.225 - hang * 0.024;
        const z = 0.17 + lay * 0.024;
        return (
          <Pop key={i} show={i < rows} reduced={reduced} position={[-0.05, lay > 0 ? 0.012 : y, lay > 0 ? z : 0.17]} rotation={[lay > 0 ? -Math.PI / 2 : 0, 0, 0]}>
            <mesh geometry={seg} material={mat('knit', stripes[Math.floor(i / 2) % 3])} castShadow />
          </Pop>
        );
      })}
      <Pop show={done} reduced={reduced} position={[-0.05, 0.012, 0.17 + 6 * 0.024 + 0.02]}>
        {[-0.03, -0.01, 0.01, 0.03].map((x) => (
          <mesh key={x} material={mat('knit', '#c98f84')} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.03, 6]} />
          </mesh>
        ))}
      </Pop>
      {/* yarn ball, getting smaller */}
      <group position={[0.24, 0, 0.1]}>
        <mesh geometry={once('yarn', () => lumpGeometry(0.05, 0.12, 0.05))} material={mat('knit', '#c98f84')} position={[0, 0.05 * (1 - p * 0.45), 0]} scale={1 - p * 0.45} castShadow />
        <mesh material={mat('knit', '#efe3cf')} position={[0.09, 0.03, -0.05]} scale={0.75} castShadow>
          <sphereGeometry args={[0.04, 20, 14]} />
        </mesh>
      </group>
      {/* a basket */}
      <mesh material={matDS('wood', pal.wood)} position={[0.33, 0.04, -0.1]} castShadow>
        <cylinderGeometry args={[0.07, 0.06, 0.08, 24, 1, true]} />
      </mesh>
      <Sparkle show={done} reduced={reduced} position={[-0.02, 0.36, 0.2]} />
    </group>
  );
}

function Fish({ color = '#b9c4cc', s = 1 }: { color?: string; s?: number }) {
  return (
    <group scale={s}>
      <mesh material={mat('lacquer', color)} scale={[0.04, 0.018, 0.012]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      <mesh material={mat('lacquer', color)} position={[-0.045, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]}>
        <coneGeometry args={[0.016, 0.022, 3]} />
      </mesh>
      <mesh material={mat('eye', '#211a1f')} position={[0.026, 0.005, 0.009]} scale={0.003}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
    </group>
  );
}

function Fishing({ p, done, running, reduced, pal }: PropsState) {
  const bob = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const leap = useRef<THREE.Group>(null);
  const leapT = useRef(done ? 1 : 0);
  const caught = done ? 3 : Math.min(3, Math.floor(p * 3.6));
  const ringM = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), []);
  useFrame((st, dt) => {
    const t = reduced ? 0 : st.clock.elapsedTime;
    if (bob.current) bob.current.position.y = -0.005 + Math.sin(t * 2.2) * 0.006 - (running ? Math.max(0, Math.sin(t * 0.7)) ** 30 * 0.02 : 0);
    if (ring.current) {
      const k = (t * 0.5) % 1;
      ring.current.scale.setScalar(0.02 + k * 0.08);
      ringM.opacity = (1 - k) * 0.45;
    }
    // the big one leaps into the bucket when the session ends
    if (leap.current) {
      if (done && !reduced) leapT.current = Math.min(1, leapT.current + dt / 1.2);
      else leapT.current = done ? 1 : 0;
      const k = leapT.current;
      const a = V(0.5, -0.02, 0.18);
      const b = V(-0.4, 0.1, 0.08);
      leap.current.position.lerpVectors(a, b, k);
      leap.current.position.y += Math.sin(k * Math.PI) * 0.35;
      leap.current.rotation.z = Math.PI * 0.5 - k * Math.PI * 1.2;
      leap.current.visible = done && k < 1;
    }
  });
  const rod = once('rod', () => taperedTube([V(0, 0, 0), V(0.18, 0.2, 0), V(0.42, 0.34, 0.02)], (t) => 0.006 - t * 0.004, 24, 8));
  const plank = once('jetty', () => roundedBox(0.16, 0.02, 1.5, 0.006, 2));
  return (
    <group>
      {/* the jetty */}
      {[-0.5, -0.33, -0.16, 0.01].map((x) => (
        <mesh key={x} geometry={plank} material={mat('wood', pal.wood)} position={[x, -0.01, 0.45]} receiveShadow castShadow />
      ))}
      {[-0.56, 0.07].flatMap((x) => [-0.26, 0.3, 0.86].map((z) => (
        <mesh key={`${x}${z}`} material={mat('wood', pal.woodDark)} position={[x, -0.05, z]}>
          <cylinderGeometry args={[0.018, 0.018, 0.1, 12]} />
        </mesh>
      )))}
      {/* rod, line and float */}
      <group position={[0.02, 0.14, 0.1]}>
        <mesh geometry={rod} material={mat('wood', pal.woodDark)} />
        <mesh material={mat('plain', '#e9e4d8')} position={[0.45, 0.16, 0.05]} rotation={[0.1, 0, 0.12]}>
          <cylinderGeometry args={[0.0012, 0.0012, 0.36, 4]} />
        </mesh>
      </group>
      <group ref={bob} position={[0.5, 0, 0.18]}>
        <mesh material={mat('lacquer', '#d9766a')} position={[0, 0.008, 0]} scale={[0.012, 0.01, 0.012]}>
          <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh material={mat('lacquer', '#fbf3ec')} position={[0, 0.006, 0]} rotation={[Math.PI, 0, 0]} scale={[0.012, 0.012, 0.012]}>
          <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <mesh ref={ring} material={ringM} position={[0.5, -0.004, 0.18]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1, 32]} />
      </mesh>
      {/* bucket of the day's catch */}
      <group position={[-0.4, 0, 0.08]}>
        <mesh material={matDS('lacquer', '#8fa4a8')} position={[0, 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.05, 0.09, 24, 1, true]} />
        </mesh>
        <mesh material={mat('lacquer', '#7a9094')} position={[0, 0.002, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.004, 24]} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <Pop key={i} show={i < caught} reduced={reduced} position={[-0.02 + i * 0.02, 0.09, (i % 2 ? 0.01 : -0.01)]} rotation={[0, i * 0.8, Math.PI / 2 - 0.3]}>
            <Fish s={0.8} color={i === 1 ? '#c9a585' : '#b9c4cc'} />
          </Pop>
        ))}
      </group>
      <group ref={leap} visible={false}>
        <Fish s={1.6} color="#d9a67a" />
      </group>
      {pal.night && (
        <group position={[0.06, 0, -0.2]}>
          <Lantern pal={pal} />
        </group>
      )}
      <Sparkle show={done} reduced={reduced} position={[-0.4, 0.26, 0.1]} />
    </group>
  );
}

export const ACTIVITY_PROPS: Record<SceneActivity, (s: PropsState) => JSX.Element> = {
  studying: Studying,
  reading: Reading,
  gardening: Gardening,
  cooking: Cooking,
  baking: Baking,
  painting: Painting,
  building: Building,
  knitting: Knitting,
  fishing: Fishing,
};

/** Where the companion stands for each activity, and which way it faces. */
export const STAGING: Record<SceneActivity, { at: [number, number, number]; turn: number; seat?: number }> = {
  studying: { at: [0.0, 0, -0.18], turn: 0 },
  reading: { at: [-0.03, 0.012, -0.02], turn: 0.1 },
  gardening: { at: [-0.22, 0, 0.04], turn: 0.45 },
  cooking: { at: [-0.18, 0, 0.04], turn: 0.5 },
  baking: { at: [0.0, 0, -0.18], turn: 0 },
  painting: { at: [-0.12, 0, 0.06], turn: 0.55 },
  building: { at: [-0.18, 0, 0.06], turn: 0.5 },
  knitting: { at: [-0.05, 0.075, -0.04], turn: 0 },
  fishing: { at: [-0.18, 0, -0.02], turn: 0.6 },
};

export { MugProp };
