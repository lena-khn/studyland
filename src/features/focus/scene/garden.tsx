/**
 * The garden, told as a little film that runs for the length of a session.
 *
 *   0.00 – 0.08  till    the companion rakes along the bed, turning the soil
 *   0.08 – 0.20  sow     stops at each spot and drops a seed into a dimple
 *   0.20 – 0.32  water   walks the row with the can; the soil darkens
 *   0.32 – 0.92  grow    sprouts → stems → leaves; it tends, waters once more
 *   0.85 – 1.00  bud     buds swell, tinted with the colour to come
 *   done                 every flower opens in turn; butterflies settle
 *
 * The companion works from *behind* the bed, facing you, so you watch its face
 * while it works and the garden sits in the foreground. Everything is driven
 * by session progress `p`, so leaving and coming back shows the right moment.
 *
 * Units match the other props: the companion is ~0.4 tall, y = 0 is the ground.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { lumpGeometry, roundedBox, taperedTube } from '@/features/doll/geom';
import { mat } from '@/features/doll/materials';
import type { SceneMode } from './Diorama';
import { Pop, Sparkle, V, clamp01, matDS, once, useLoop } from './kit';
import type { ScenePalette } from './palette';
import type { PropsState } from './props';

/* ───────────── timing ───────────── */

const TILL: [number, number] = [0.004, 0.08];
const SOW: [number, number] = [0.085, 0.2];
const WATER: [number, number] = [0.205, 0.32];
const TEND: [number, number] = [0.6, 0.68];
const GROW_FROM = 0.33;
const GROW_SPAN = 0.5;

/** Spots along the bed, in work-space x (the work group is scaled ×1.12). */
const BED_X = 0.06;
const SPOTS = [-0.3, -0.15, 0, 0.15, 0.3].map((x) => BED_X + x);
const WORK_SCALE = 1.12;
const BED_Z = 0.07;

type Species = 'cosmos' | 'tulip' | 'allium';
const PLANTS: Array<{ sp: Species; h: number; lean: number; color: (pal: ScenePalette) => string }> = [
  // tall at the ends, low in the middle: the row frames the companion's face
  { sp: 'allium', h: 0.21, lean: -0.06, color: () => '#bfaed3' },
  { sp: 'cosmos', h: 0.13, lean: -0.04, color: (p) => p.bloom[0] },
  { sp: 'tulip', h: 0.075, lean: 0.01, color: (p) => p.bloom[1] },
  { sp: 'cosmos', h: 0.12, lean: 0.05, color: () => '#f6f0e6' },
  { sp: 'tulip', h: 0.19, lean: 0.06, color: () => '#e9a98f' },
];

const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const within = (p: number, [a, b]: [number, number]) => p >= a && p < b;
/** Progress through a phase, as (spot index, fraction through that spot's slot). */
function slot(p: number, [a, b]: [number, number]) {
  const u = clamp01((p - a) / (b - a)) * SPOTS.length;
  const i = Math.min(SPOTS.length - 1, Math.floor(u));
  return { i, f: u - i };
}
/** The moment within a phase when spot i's action happens. */
const beat = ([a, b]: [number, number], i: number, f = 0.35) => a + ((i + f) / SPOTS.length) * (b - a);
const plantQ = (p: number, i: number) => clamp01((p - (GROW_FROM + i * 0.025)) / GROW_SPAN);

export type GardenTool = 'none' | 'rake' | 'seeds' | 'can';

/** Where the companion should be, and what it's holding, at progress p. */
export function gardenTrack(p: number, mode: SceneMode): { x: number; z: number; tool: GardenTool } {
  const r = rawTrack(p, mode);
  // stand so the tool (not the companion) is over the spot
  return { ...r, x: r.x - REACH[r.tool] };
}

/** How far to the companion's right each tool reaches, in world units. */
const REACH: Record<GardenTool, number> = { none: 0, rake: 0.07, seeds: 0.11, can: 0.27 };

function rawTrack(p: number, mode: SceneMode): { x: number; z: number; tool: GardenTool } {
  const z = -0.29;
  const centre = (BED_X - 0.02) * WORK_SCALE;
  if (mode === 'done' || mode === 'idle') return { x: centre, z, tool: 'none' };
  const walk = (phase: [number, number], reverse = false) => {
    const { i, f } = slot(p, phase);
    const order = reverse ? [...SPOTS].reverse() : SPOTS;
    const from = order[i];
    const to = order[Math.min(order.length - 1, i + 1)];
    // hold at each spot for most of its slot, then step to the next
    return (from + (to - from) * smoothstep(0.62, 1, f)) * WORK_SCALE;
  };
  if (p < TILL[0]) return { x: SPOTS[0] * WORK_SCALE, z, tool: 'rake' };
  if (within(p, TILL)) {
    // raking is one continuous sweep along the row
    const u = clamp01((p - TILL[0]) / (TILL[1] - TILL[0]));
    return { x: (SPOTS[0] + (SPOTS[4] - SPOTS[0]) * u) * WORK_SCALE, z, tool: 'rake' };
  }
  if (p < SOW[0]) return { x: SPOTS[4] * WORK_SCALE, z, tool: 'seeds' };
  if (within(p, SOW)) return { x: walk(SOW, true), z, tool: 'seeds' };
  if (p < WATER[0]) return { x: SPOTS[0] * WORK_SCALE, z, tool: 'can' };
  if (within(p, WATER)) return { x: walk(WATER), z, tool: 'can' };
  if (within(p, TEND)) return { x: walk(TEND, true), z, tool: 'can' };
  return { x: centre, z, tool: 'none' };
}

/* ───────────── geometry ───────────── */

/**
 * A leaf or petal as a smooth curved blade: lies along +x from the stem,
 * folded up a little along the midrib and curled at the tip.
 */
function blade(len: number, wid: number, curl: number, fold: number, shape = 0.8) {
  const N = 12;
  const M = 5;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let a = 0; a <= N; a++) {
    const u = a / N;
    const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, shape)), 0.85);
    for (let b = 0; b <= M; b++) {
      const v = (b / M) * 2 - 1;
      pos.push(u * len, curl * len * u * u + Math.abs(v) * w * fold, v * w);
    }
  }
  for (let a = 0; a < N; a++)
    for (let b = 0; b < M; b++) {
      const i = a * (M + 1) + b;
      idx.push(i, i + M + 1, i + 1, i + 1, i + M + 1, i + M + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const G = () =>
  once('garden:geo', () => {
    const plank = roundedBox(0.84, 0.085, 0.032, 0.01, 3);
    const side = roundedBox(0.032, 0.085, 0.3, 0.01, 3);
    const post = roundedBox(0.044, 0.105, 0.044, 0.012, 3);
    const soil = roundedBox(0.79, 0.04, 0.25, 0.02, 3);
    const clod = lumpGeometry(1, 0.035, 0);
    const leaf = blade(0.058, 0.026, 0.32, 0.4, 0.65);
    const cotyledon = blade(0.026, 0.012, 0.2, 0.25, 0.6);
    const petalCosmos = blade(0.042, 0.014, -0.15, 0.25, 0.7);
    const petalTulip = blade(0.05, 0.022, -0.25, 0.55, 0.9);
    const stems = PLANTS.map((pl, i) =>
      taperedTube(
        [V(0, 0, 0), V(pl.lean * 0.3, pl.h * 0.35, 0.006 * (i % 2 ? 1 : -1)), V(pl.lean * 0.8, pl.h * 0.7, 0), V(pl.lean, pl.h, 0.01)],
        (t) => 0.0058 - t * 0.0024,
        24,
        8,
      ),
    );
    return { plank, side, post, soil, clod, leaf, cotyledon, petalCosmos, petalTulip, stems };
  });

/* ───────────── the bed ───────────── */

function Bed({ pal, p }: { pal: ScenePalette; p: number }) {
  const g = G();
  const wood = mat('wood', pal.wood);
  const dark = mat('wood', pal.woodDark);
  // the turned strip grows along the bed as it's raked
  const tilled = clamp01((p - TILL[0]) / (TILL[1] - TILL[0]));
  const clods = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: -0.37 + ((i * 0.618) % 1) * 0.74, z: -0.1 + ((i * 0.37) % 1) * 0.2, s: 0.009 + ((i * 7) % 5) * 0.0018, r: i })), []);
  return (
    <group position={[BED_X, 0, BED_Z]}>
      <mesh geometry={g.plank} material={wood} position={[0, 0.0425, 0.135]} castShadow receiveShadow />
      <mesh geometry={g.plank} material={wood} position={[0, 0.0425, -0.135]} castShadow receiveShadow />
      <mesh geometry={g.side} material={wood} position={[-0.405, 0.0425, 0]} castShadow receiveShadow />
      <mesh geometry={g.side} material={wood} position={[0.405, 0.0425, 0]} castShadow receiveShadow />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} geometry={g.post} material={dark} position={[sx * 0.405, 0.052, sz * 0.135]} castShadow />))}
      {/* a seam along the front plank */}
      <mesh material={dark} position={[0, 0.043, 0.152]} scale={[0.8, 0.003, 0.002]}>
        <boxGeometry />
      </mesh>
      <mesh geometry={g.soil} material={mat('rubber', '#8a705c')} position={[0, 0.056, 0]} receiveShadow />
      {/* turned soil: darker, lumpier, appears behind the rake */}
      <mesh material={mat('rubber', '#6e5646')} position={[-0.385 + 0.385 * tilled, 0.0765, 0]} scale={[Math.max(0.001, 0.77 * tilled), 0.003, 0.22]} receiveShadow>
        <boxGeometry />
      </mesh>
      {clods.map((c) => (
        <mesh key={c.r} geometry={g.clod} material={mat('rubber', c.r % 3 ? '#6b5444' : '#7d6452')} position={[c.x, 0.078, c.z]} scale={[c.s, c.s * 0.6, c.s]} visible={(c.x + 0.385) / 0.77 < tilled} castShadow />
      ))}
    </group>
  );
}

/** A darker patch of soil that spreads as the spot is watered. */
function WetPatch({ wet }: { wet: number }) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b2a20', transparent: true, opacity: 0, roughness: 0.6, depthWrite: false }), []);
  const cur = useRef(wet);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    cur.current += (wet - cur.current) * Math.min(1, dt * 1.6);
    m.opacity = 0.8 * cur.current;
    if (ref.current) ref.current.scale.set(0.025 + 0.05 * cur.current, 0.02 + 0.04 * cur.current, 1);
  });
  return (
    <mesh ref={ref} material={m} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0795, 0]}>
      <circleGeometry args={[1, 28]} />
    </mesh>
  );
}

/** A seed that falls from the companion's paw into its dimple. */
function Seed({ at, p, reduced }: { at: number; p: number; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({ y: p >= at ? 0 : 0.16, vy: 0, landed: p >= at });
  useFrame((_, dtRaw) => {
    const o = ref.current;
    if (!o) return;
    const dt = Math.min(dtRaw, 0.033);
    const s = st.current;
    const due = p >= at;
    o.visible = due;
    if (!due) {
      s.y = 0.16;
      s.vy = 0;
      s.landed = false;
      return;
    }
    if (reduced) s.y = 0;
    else if (!s.landed) {
      s.vy -= 2.6 * dt;
      s.y += s.vy * dt;
      if (s.y <= 0) {
        s.y = 0;
        s.vy = Math.abs(s.vy) > 0.15 ? -s.vy * 0.25 : 0;
        if (!s.vy) s.landed = true;
      }
    }
    o.position.y = 0.084 + s.y;
  });
  return (
    <group ref={ref}>
      <mesh material={mat('lacquer', '#c9a46c')} scale={[0.0065, 0.0048, 0.0048]} rotation={[0, 0.6, 0.4]} castShadow>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    </group>
  );
}

/* ───────────── plants ───────────── */

/**
 * Petals that open on a spring when the session ends. Before then they're a
 * closed bud whose size follows growth.
 */
function Flower({ sp, color, bud, open, reduced, delay }: { sp: Species; color: string; bud: number; open: boolean; reduced: boolean; delay: number }) {
  const g = G();
  const petals = useRef<THREE.Group>(null);
  const budRef = useRef<THREE.Group>(null);
  const st = useRef({ a: open ? 1 : 0, v: 0, wait: 0 });
  const was = useRef(open);
  useEffect(() => {
    if (open && !was.current) st.current.wait = delay;
    was.current = open;
  }, [open, delay]);
  const n = sp === 'cosmos' ? 8 : sp === 'tulip' ? 6 : 22;
  const closedTilt = sp === 'tulip' ? 1.5 : 1.42;
  const openTilt = sp === 'tulip' ? 0.78 : 0.12;
  // bud colour: green, blushing toward the flower as it swells
  const budColor = useMemo(() => new THREE.Color('#93ad86').lerp(new THREE.Color(color), 0.55).getStyle(), [color]);
  const allium = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        // even points on a sphere (golden spiral)
        const y = 1 - (i / (n - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = i * 2.39996;
        return new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
      }),
    [n],
  );
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.033);
    const s = st.current;
    const target = open ? 1 : 0;
    if (reduced) s.a = target;
    else if (s.wait > 0) s.wait -= dt;
    else {
      const f = 60 * (target - s.a) - 7 * s.v;
      s.v += f * dt;
      s.a += s.v * dt;
    }
    const o = petals.current;
    if (!o) return;
    const a = s.a;
    if (sp === 'allium') {
      o.children.forEach((c, i) => {
        const d = allium[i];
        const k = 0.022 * (0.55 + 0.45 * a);
        c.position.set(d.x * k, d.y * k, d.z * k);
        c.scale.setScalar(0.0055 + 0.003 * Math.max(0, a));
      });
    } else {
      o.children.forEach((c) => {
        c.rotation.z = closedTilt + (openTilt - closedTilt) * a;
      });
    }
    o.scale.setScalar(sp === 'allium' ? 0.35 + 0.65 * Math.max(bud, Math.min(1.15, a)) : Math.max(0.001, Math.min(1.15, a)));
    o.visible = sp === 'allium' || a > 0.01;
    // the closed bud gives way as the petals come out
    if (budRef.current) {
      const b = sp === 'allium' ? 0 : (0.4 + 0.6 * bud) * Math.max(0, 1 - a * 1.6);
      budRef.current.scale.setScalar(Math.max(0.001, b));
      budRef.current.visible = b > 0.01;
    }
  });
  const petalM = matDS('cloth', color);
  const budM = matDS('cloth', budColor);
  return (
    <group>
      {sp !== 'allium' && (
        <group ref={budRef}>
          {/* a closed teardrop bud with two green sepals */}
          <mesh material={budM} position={[0, 0.012, 0]} scale={[0.011, 0.02, 0.011]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
          <mesh geometry={g.cotyledon} material={matDS('leaf', '#86a47c')} rotation={[0, 0.4, 1.0]} scale={0.7} />
          <mesh geometry={g.cotyledon} material={matDS('leaf', '#86a47c')} rotation={[0, Math.PI + 0.4, 1.0]} scale={0.7} />
        </group>
      )}
      <group ref={petals}>
        {sp === 'allium'
          ? allium.map((_, i) => <mesh key={i} material={open ? mat('cloth', color) : mat('cloth', budColor)} geometry={once('allium-dot', () => new THREE.SphereGeometry(1, 8, 6))} />)
          : Array.from({ length: n }, (_, i) => (
              <group key={i} rotation={[0, (i / n) * Math.PI * 2 + (sp === 'tulip' ? 0.3 : 0), 0]}>
                <mesh geometry={sp === 'tulip' ? g.petalTulip : g.petalCosmos} material={open ? petalM : budM} castShadow />
              </group>
            ))}
      </group>
      {sp === 'cosmos' && open && (
        <Pop show reduced={reduced} delay={delay + 0.25}>
          <mesh material={mat('cloth', '#e2b25a')} scale={[0.009, 0.006, 0.009]} position={[0, 0.004, 0]}>
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
        </Pop>
      )}
    </group>
  );
}

function Plant({ i, q, open, reduced, pal }: { i: number; q: number; open: boolean; reduced: boolean; pal: ScenePalette }) {
  const g = G();
  const spec = PLANTS[i];
  const sway = useRef<THREE.Group>(null);
  const stem = useRef<THREE.Mesh>(null);
  const grown = useRef(q);
  const leafM = matDS('leaf', '#86a47c');
  const leafM2 = matDS('leaf', '#9bb58b');
  const stemM = mat('leaf', '#7c9a72');
  useFrame((st, dt) => {
    // ease toward the target so growth reads as growth, never a jump
    grown.current += (q - grown.current) * (reduced ? 1 : Math.min(1, dt * 1.2));
    const k = grown.current;
    if (stem.current) {
      const h = 0.08 + 0.92 * smoothstep(0, 0.85, k);
      stem.current.scale.set(1, Math.max(0.001, h), 1);
      stem.current.visible = k > 0.04;
    }
    if (sway.current && !reduced) {
      const t = st.clock.elapsedTime;
      sway.current.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.045 + Math.sin(t * 2.7 + i) * 0.012;
      sway.current.rotation.x = Math.sin(t * 0.9 + i * 2.3) * 0.03;
    }
  });
  const hs = 0.08 + 0.92 * smoothstep(0, 0.85, q);
  const top = V(spec.lean * hs, spec.h * hs, 0.01);
  const leaves = [
    { at: 0.28, y: 0.3, ry: 0.5, show: 0.22 },
    { at: 0.42, y: 0.48, ry: Math.PI + 0.4, show: 0.4 },
    { at: 0.6, y: 0.64, ry: 1.9, show: 0.58 },
  ];
  return (
    <group>
      {/* the first two seed leaves, low on the stem */}
      <Pop show={q > 0.01} reduced={reduced} position={[0, 0.083, 0]}>
        <mesh geometry={g.cotyledon} material={leafM2} rotation={[0, 0.3, 0.35]} />
        <mesh geometry={g.cotyledon} material={leafM2} rotation={[0, Math.PI + 0.3, 0.35]} />
      </Pop>
      <group ref={sway} position={[0, 0.08, 0]}>
        <mesh ref={stem} geometry={g.stems[i]} material={stemM} castShadow />
        {leaves.map((l, k) => (
          <Pop key={k} show={q > l.show} reduced={reduced} position={[spec.lean * hs * l.y, spec.h * hs * l.y, 0]} rotation={[0, l.ry + i, 0.42]} scale={k === 2 ? 0.8 : 1}>
            <mesh geometry={g.leaf} material={k % 2 ? leafM : leafM2} castShadow />
          </Pop>
        ))}
        <group position={top} rotation={[0.42, 0, -spec.lean * 2]}>
          <Pop show={q > 0.76 || open} reduced={reduced}>
            <Flower sp={spec.sp} color={spec.color(pal)} bud={smoothstep(0.76, 1, q)} open={open} reduced={reduced} delay={0.35 + i * 0.32} />
          </Pop>
        </group>
      </group>
    </group>
  );
}

/* ───────────── butterflies ───────────── */

function wingGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.2, 0.9, 0.95, 1.05, 1, 0.55);
  s.bezierCurveTo(1.04, 0.2, 0.6, 0.05, 0.45, 0.02);
  s.bezierCurveTo(0.8, -0.15, 0.75, -0.75, 0.38, -0.7);
  s.bezierCurveTo(0.15, -0.65, 0.05, -0.3, 0, 0);
  return new THREE.ShapeGeometry(s, 10);
}

/**
 * A butterfly that loops lazily over the bed, or settles on a flower head and
 * slowly opens and closes its wings.
 */
function Butterfly({ color, seed, land, reduced }: { color: string; seed: number; land: THREE.Vector3 | null; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const wl = useRef<THREE.Group>(null);
  const wr = useRef<THREE.Group>(null);
  const pos = useRef(new THREE.Vector3(BED_X + (seed % 2 ? 0.7 : -0.7), 0.5, 0.2));
  const geo = once('wing', wingGeometry);
  const m = matDS('cloth', color);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((st, dtRaw) => {
    const o = ref.current;
    if (!o) return;
    const dt = Math.min(dtRaw, 0.033);
    const t = st.clock.elapsedTime * (reduced ? 0 : 1) + seed * 10;
    if (land) tmp.copy(land).add(V(0, 0.012, 0));
    else tmp.set(BED_X + Math.sin(t * 0.37) * 0.42, 0.3 + Math.sin(t * 0.71) * 0.06 + Math.sin(t * 2.3) * 0.015, BED_Z + Math.cos(t * 0.29) * 0.18);
    const prev = pos.current.clone();
    pos.current.lerp(tmp, Math.min(1, dt * (land ? 1.6 : 2.2)));
    o.position.copy(pos.current);
    const vel = pos.current.clone().sub(prev);
    if (vel.lengthSq() > 1e-9) o.rotation.y += (Math.atan2(vel.x, vel.z) - o.rotation.y) * 0.08;
    const settled = land && pos.current.distanceTo(tmp) < 0.01;
    const flap = settled ? 0.5 + 0.45 * Math.sin(t * 1.6) : 0.35 + 0.9 * Math.abs(Math.sin(t * 13));
    if (wl.current) wl.current.rotation.z = flap;
    if (wr.current) wr.current.rotation.z = -flap;
  });
  return (
    <group ref={ref} scale={0.036}>
      <group rotation={[-0.3, 0, 0]}>
        <mesh material={mat('cloth', '#5a4a40')} scale={[0.09, 0.09, 0.5]}>
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
        <group ref={wl} rotation={[0, 0, 0.6]}>
          <mesh geometry={geo} material={m} rotation={[-Math.PI / 2, 0, Math.PI / 2]} />
        </group>
        <group ref={wr} rotation={[0, 0, -0.6]}>
          <mesh geometry={geo} material={m} rotation={[-Math.PI / 2, 0, Math.PI / 2]} scale={[-1, 1, 1]} />
        </group>
      </group>
    </group>
  );
}

/* ───────────── set dressing ───────────── */

function Pot({ pal }: { pal: ScenePalette }) {
  const g = G();
  return (
    <group position={[0.64, 0, 0.16]} rotation={[0, -0.4, 0]}>
      <mesh material={mat('ceramic', '#c98f6e')} position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.036, 0.08, 24]} />
      </mesh>
      <mesh material={mat('ceramic', '#bd8263')} position={[0, 0.083, 0]} castShadow>
        <torusGeometry args={[0.05, 0.008, 8, 28]} />
      </mesh>
      <mesh material={mat('rubber', '#6e5646')} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.046, 24]} />
      </mesh>
      {/* a herb that's already doing well */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} geometry={g.leaf} material={matDS('leaf', i % 2 ? '#8aa680' : '#a1b991')} position={[0, 0.085, 0]} rotation={[0, (i / 7) * Math.PI * 2, 0.75 + (i % 3) * 0.12]} scale={0.9} castShadow />
      ))}
      <mesh material={mat('leaf', pal.night ? '#5e7258' : '#7c9a72')} position={[0, 0.08, 0]} scale={0.6}>
        <sphereGeometry args={[0.03, 10, 8]} />
      </mesh>
    </group>
  );
}

function SeedPacket() {
  return (
    <group position={[-0.5, 0, 0.27]} rotation={[-0.25, 0.35, 0.04]}>
      <mesh material={mat('cloth', '#efe6d4')} position={[0, 0.045, 0]} castShadow>
        <boxGeometry args={[0.06, 0.085, 0.006]} />
      </mesh>
      <mesh material={mat('cloth', '#e8b9a8')} position={[0, 0.05, 0.0035]}>
        <circleGeometry args={[0.016, 16]} />
      </mesh>
      <mesh material={mat('cloth', '#93ad86')} position={[0, 0.026, 0.0035]}>
        <planeGeometry args={[0.044, 0.008]} />
      </mesh>
    </group>
  );
}

function Tufts({ pal }: { pal: ScenePalette }) {
  const spots = useMemo(() => [-0.48, -0.42, 0.5, 0.56, -0.2, 0.22, 0.05].map((x, i) => ({ x, z: i > 3 ? 0.27 : 0.1 + (i % 2) * 0.12, s: 0.7 + (i % 3) * 0.2 })), []);
  const blade1 = once('tuft', () => taperedTube([V(0, 0, 0), V(0.004, 0.03, 0), V(0.014, 0.05, 0)], (t) => 0.004 * (1 - t), 8, 5));
  return (
    <>
      {spots.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} geometry={blade1} material={mat('leaf', k % 2 ? pal.near : pal.fg)} rotation={[0, k * 1.3, (k - 2) * 0.18]} />
          ))}
        </group>
      ))}
    </>
  );
}

/* ───────────── what the companion carries ───────────── */

// companion-local space (it is drawn at ×0.8): soil top is ~0.11 up, ~0.3 ahead
const RAKE_PAW = V(0.17, 0.24, 0.12);
const RAKE_HEAD = V(0.1, 0.125, 0.36);

/** A rod from a to b. */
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

/**
 * Rendered inside the companion (so it follows every step and hop). Local
 * space: the companion faces +z, the bed is in front of it.
 */
export function GardenHeld({ p, mode, reduced }: { p: number; mode: SceneMode; reduced: boolean }) {
  const { tool } = gardenTrack(p, mode);
  const rake = useRef<THREE.Group>(null);
  const can = useRef<THREE.Group>(null);
  const pouch = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const working = mode === 'focus';
  const pouring = tool === 'can' && working && (within(p, WATER) ? slot(p, WATER).f < 0.62 : slot(p, TEND).f < 0.62);
  const shaking = tool === 'seeds' && working && Math.abs(slot(p, SOW).f - 0.3) < 0.12;
  useLoop(working, reduced, (t) => {
    if (rake.current) {
      // pull the rake through the soil in slow strokes
      const k = working && !reduced ? Math.sin(t * 2.4) : 0;
      rake.current.position.z = k * 0.045;
      rake.current.position.y = Math.max(0, -k) * 0.012;
    }
    if (can.current) can.current.rotation.x += ((pouring ? 0.7 + Math.sin(t * 2) * 0.06 : 0.05) - can.current.rotation.x) * 0.08;
    if (pouch.current) pouch.current.rotation.x += ((shaking ? 0.9 + Math.sin(t * 14) * 0.12 : 0.15) - pouch.current.rotation.x) * 0.12;
    if (drops.current) {
      drops.current.visible = pouring && !reduced;
      drops.current.children.forEach((d, i) => {
        const k = (t * 1.5 + i / 6) % 1;
        d.position.set(((i % 3) - 1) * 0.005, -k * 0.13, 0.03 * k);
        d.scale.setScalar(0.0045 * (1 - k * 0.35));
      });
    }
  });
  return (
    <group>
      {tool === 'rake' && (
        <group ref={rake}>
          {/* handle: from the paw down and forward to the head on the soil */}
          <Stick a={RAKE_PAW} b={RAKE_HEAD} r={0.007} material={mat('wood', '#c9a17a')} />
          <group position={RAKE_HEAD}>
            <mesh material={mat('metal', '#8f9a96')} castShadow>
              <boxGeometry args={[0.13, 0.014, 0.014]} />
            </mesh>
            {Array.from({ length: 8 }, (_, i) => (
              <mesh key={i} material={mat('metal', '#8f9a96')} position={[-0.056 + i * 0.016, -0.014, 0.004]}>
                <boxGeometry args={[0.005, 0.024, 0.005]} />
              </mesh>
            ))}
          </group>
        </group>
      )}
      {tool === 'seeds' && (
        <group ref={pouch} position={[0.15, 0.2, 0.2]}>
          <mesh material={mat('cloth', '#d9c3a2')} scale={[0.04, 0.045, 0.032]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
          <mesh material={mat('cloth', '#b99b76')} position={[0, 0.04, 0]}>
            <torusGeometry args={[0.018, 0.005, 6, 16]} />
          </mesh>
        </group>
      )}
      {tool === 'can' && (
        <group position={[0.21, 0.17, 0.15]} rotation={[0, 1.05, 0]} scale={1.35}>
        <group ref={can}>
          <mesh material={matDS('lacquer', '#8fb0b4')} castShadow>
            <cylinderGeometry args={[0.042, 0.048, 0.075, 24]} />
          </mesh>
          <mesh material={mat('lacquer', '#7d9ea2')} position={[0, 0.0375, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.042, 24]} />
          </mesh>
          <mesh geometry={once('can-spout', () => taperedTube([V(0, -0.02, 0.035), V(0, 0.01, 0.08), V(0, 0.04, 0.125)], (t) => 0.007 + t * 0.003, 12, 8))} material={mat('lacquer', '#8fb0b4')} />
          <mesh material={mat('lacquer', '#7d9ea2')} position={[0, 0.045, 0.128]} rotation={[0.9, 0, 0]}>
            <cylinderGeometry args={[0.014, 0.009, 0.01, 14]} />
          </mesh>
          <mesh material={mat('lacquer', '#7d9ea2')} position={[0, 0.04, -0.01]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.03, 0.005, 8, 24, Math.PI]} />
          </mesh>
          <group ref={drops} position={[0, 0.04, 0.132]}>
            {Array.from({ length: 9 }, (_, i) => (
              <mesh key={i} material={mat('shine', '#d6ebf2')}>
                <sphereGeometry args={[1, 8, 6]} />
              </mesh>
            ))}
          </group>
        </group>
        </group>
      )}
    </group>
  );
}

/* ───────────── the whole garden ───────────── */

export function Gardening({ p, done, running, reduced, pal }: PropsState) {
  const landings = useMemo(
    () =>
      [0, 1, 3].map((i) => {
        const pl = PLANTS[i];
        return V(SPOTS[i] + pl.lean, 0.08 + pl.h + 0.03, BED_Z + 0.03);
      }),
    [],
  );
  // a single visitor while things grow, three once it's all in bloom
  const flutter = !pal.night && (done || (running && p > 0.5));
  return (
    <group>
      <Bed pal={pal} p={done ? 1 : p} />
      <Tufts pal={pal} />
      <Pot pal={pal} />
      <SeedPacket />
      {SPOTS.map((x, i) => {
        const dimple = done || p >= beat(TILL, i, 0.5);
        const sown = done || p >= beat(SOW, SPOTS.length - 1 - i, 0.3);
        const wet = done ? 1 : p >= WATER[0] ? smoothstep(beat(WATER, i, 0.05), beat(WATER, i, 0.6), p) : 0;
        return (
          <group key={i} position={[x, 0, BED_Z]}>
            {/* a small mound with a dimple where the seed goes */}
            <Pop show={dimple} reduced={reduced} position={[0, 0.079, 0]}>
              <mesh geometry={G().clod} material={mat('rubber', '#6b5444')} scale={[0.03, 0.009, 0.026]} receiveShadow />
            </Pop>
            <WetPatch wet={wet} />
            {sown && plantQ(p, i) < 0.05 && !done && <Seed at={beat(SOW, SPOTS.length - 1 - i, 0.3)} p={p} reduced={reduced} />}
            <Plant i={i} q={done ? 1 : plantQ(p, i)} open={done} reduced={reduced} pal={pal} />
          </group>
        );
      })}
      {flutter && <Butterfly color="#f3dfa6" seed={1} land={done ? landings[0] : null} reduced={reduced} />}
      {flutter && done && <Butterfly color="#f6f1e8" seed={2} land={landings[1]} reduced={reduced} />}
      {flutter && done && <Butterfly color="#e7b7a6" seed={3} land={landings[2]} reduced={reduced} />}
      <Sparkle show={done} reduced={reduced} position={[BED_X + 0.1, 0.42, 0.08]} />
    </group>
  );
}
