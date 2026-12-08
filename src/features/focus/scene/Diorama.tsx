/**
 * The 3D part of the Focus scene: your companion and the work in front of it,
 * lit to match the time of day and composited over the illustrated backdrop.
 *
 * - The camera drifts a touch with the cursor (true 3D parallax on top of the
 *   2D layers) and the companion's head follows the pointer.
 * - Tap the companion: a hop with squash & stretch on take-off and landing.
 * - At the end of a session it does a few happy hops; on breaks it sips tea
 *   (short) or curls up for a nap (long).
 */
import { ContactShadows } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Critter, PetCushion, type CritterMood3D } from '@/features/doll/Critter';
import { SoftEnvironment } from '@/features/doll/Stage';
import type { SceneActivity } from './activities';
import type { ScenePalette } from './palette';
import type { Gaze } from './pointer';
import { GardenHeld, gardenTrack } from './garden';
import { CookingHeld, cookingTrack } from './cooking';
import { ACTIVITY_PROPS, MugProp, STAGING } from './props';

/** fitW: half-width of the scene (world units) that must stay in frame on narrow screens */
type Cam = { y: number; z: number; zNarrow: number; look: number; x: number; fitW?: number };
const DEFAULT_CAM: Cam = { y: 0.62, z: 3.25, zNarrow: 4.0, look: 0.24, x: 0.04 };

/**
 * Activities that move the companion around during the session (a walking
 * track, a tool in its paws) and frame the camera to suit.
 */
const CHOREO: Partial<Record<SceneActivity, { track: (p: number, mode: SceneMode) => { x: number; z: number }; Held: (s: { p: number; mode: SceneMode; reduced: boolean }) => JSX.Element; cam: Cam; turn: number }>> = {
  gardening: { track: gardenTrack, Held: GardenHeld, cam: { y: 0.95, z: 2.6, zNarrow: 3.7, look: 0.17, x: 0.06, fitW: 0.62 }, turn: 0 },
  cooking: { track: cookingTrack, Held: CookingHeld, cam: { y: 1.04, z: 2.25, zNarrow: 3.7, look: 0.17, x: 0.03, fitW: 0.7 }, turn: 0 },
};

export type SceneMode = 'idle' | 'focus' | 'paused' | 'short' | 'long' | 'done';

interface Props {
  kind: string;
  activity: SceneActivity;
  mode: SceneMode;
  p: number;
  pal: ScenePalette;
  gaze: Gaze;
  reduced: boolean;
  low: boolean;
  /** bumps each time the companion is poked from outside (keyboard) */
  pokeSignal: number;
  onPoke: (x?: number, y?: number) => void;
}

function Lights({ pal, low }: { pal: ScenePalette; low: boolean }) {
  const L = pal.light;
  return (
    <>
      <hemisphereLight args={[L.sky, L.ground, L.ambI]} />
      <directionalLight
        position={[1.6, 2.8, 2.2]}
        intensity={L.keyI}
        color={L.key}
        castShadow={!low}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={1}
        shadow-camera-bottom={-0.4}
        shadow-bias={-0.0004}
        shadow-radius={6}
      />
      <directionalLight position={[-2, 1.2, 1]} intensity={L.fillI} color={L.fill} />
      {/* cool rim from behind separates the companion from the painted scene */}
      <directionalLight position={[-0.5, 1.6, -2.4]} intensity={pal.night ? 0.8 : 0.9} color={pal.night ? '#8f9bd6' : '#fff4e2'} />
    </>
  );
}

/** Camera eases with the cursor; frames a little wider on narrow screens. */
function Rig({ gaze, reduced, cam }: { gaze: Gaze; reduced: boolean; cam: Cam }) {
  const { camera, size } = useThree();
  const cur = useRef({ x: 0, y: 0 });
  useFrame((_, dt) => {
    const narrow = size.width / size.height < 1.1;
    const k = 1 - Math.exp(-dt * 2.2);
    cur.current.x += ((reduced ? 0 : gaze.current.x) - cur.current.x) * k;
    cur.current.y += ((reduced ? 0 : gaze.current.y) - cur.current.y) * k;
    const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360;
    const fit = cam.fitW ? cam.fitW / (Math.tan(fov) * (size.width / size.height)) : 0;
    const z = cam.fitW ? Math.max(cam.z, fit) : narrow ? cam.zNarrow : cam.z;
    // keep the same downward angle when pulling back
    const y = cam.fitW ? cam.look + (cam.y - cam.look) * (z / cam.z) : cam.y;
    camera.position.set(cam.x + cur.current.x * 0.16, y + cur.current.y * 0.06, z);
    camera.lookAt(cam.x, cam.look, 0);
  });
  return null;
}

function moodFor(mode: SceneMode): CritterMood3D {
  switch (mode) {
    case 'focus':
      return 'work';
    case 'paused':
      return 'sit';
    case 'short':
      return 'sit';
    case 'long':
      return 'sleep';
    case 'done':
      return 'happy';
    default:
      return 'idle';
  }
}

/** The companion with spring physics for hops, squash and stretch. */
function Companion({ kind, mode, gaze, reduced, pokeSignal, onPoke, at, turn, held }: { kind: string; mode: SceneMode; gaze: Gaze; reduced: boolean; pokeSignal: number; onPoke: (x?: number, y?: number) => void; at: [number, number, number]; turn: number; held?: React.ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const st = useRef({ y: 0, vy: 0, sq: 0, vsq: 0, turn, x: at[0], z: at[2], vx: 0, vz: 0 });
  const [happy, setHappy] = useState(false);
  const [walking, setWalking] = useState(false);
  const walkingRef = useRef(false);

  const hop = (power = 1.25) => {
    const s = st.current;
    if (reduced || s.y > 0.001) return;
    s.vsq = -7; // crouch first
    window.setTimeout(() => {
      s.vy = power;
      s.vsq = 9; // stretch on take-off
    }, 90);
  };

  useEffect(() => {
    if (!pokeSignal) return;
    hop();
    setHappy(true);
    const t = window.setTimeout(() => setHappy(false), 1400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pokeSignal]);

  // three celebratory hops when a session completes
  useEffect(() => {
    if (mode !== 'done' || reduced) return;
    const ids = [200, 900, 1600].map((ms, i) => window.setTimeout(() => hop(1.1 + i * 0.12), ms));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, reduced]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.033);
    const s = st.current;
    // jump
    if (s.y > 0 || s.vy > 0) {
      s.vy -= 6.5 * dt;
      s.y += s.vy * dt;
      if (s.y <= 0) {
        s.y = 0;
        s.vy = 0;
        s.vsq = -6; // land: squash
      }
    }
    // squash spring
    const f = -320 * s.sq - 14 * s.vsq;
    s.vsq += f * dt;
    s.sq += s.vsq * dt;
    const k = Math.max(-0.22, Math.min(0.22, s.sq * 0.06));
    if (body.current) {
      body.current.position.y = s.y;
      body.current.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6);
    }
    // walk to where the work is: a soft spring with a speed limit, so it strolls
    if (reduced) {
      s.x = at[0];
      s.z = at[2];
      s.vx = s.vz = 0;
    } else {
      for (const ax of ['x', 'z'] as const) {
        const v = ax === 'x' ? 'vx' : 'vz';
        const goal = ax === 'x' ? at[0] : at[2];
        s[v] += (24 * (goal - s[ax]) - 9 * s[v]) * dt;
        s[v] = Math.max(-0.32, Math.min(0.32, s[v]));
        s[ax] += s[v] * dt;
      }
    }
    const moving = Math.hypot(s.vx, s.vz) > 0.035;
    if (moving !== walkingRef.current) {
      walkingRef.current = moving;
      setWalking(moving);
    }
    // turn toward the work while busy, toward you otherwise; glance where it is going
    const base = mode === 'focus' ? turn : mode === 'long' ? 0.2 : turn * 0.3;
    const want = moving ? Math.sign(s.vx) * 0.75 : base;
    s.turn += (want - s.turn) * (1 - Math.exp(-dt * 5));
    if (root.current) {
      root.current.rotation.y = s.turn;
      root.current.position.set(s.x, at[1], s.z);
    }
  });

  return (
    <group ref={root} position={[st.current.x, at[1], st.current.z]} scale={0.8}>
      <group
        ref={body}
        onPointerDown={(e) => {
          e.stopPropagation();
          onPoke(e.nativeEvent.clientX, e.nativeEvent.clientY);
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <Critter kind={kind} mood={happy && mode !== 'long' ? 'happy' : walking && mode === 'focus' ? 'walk' : moodFor(mode)} gaze={gaze} seed={5} />
        {held}
      </group>
    </group>
  );
}

function BreakProps({ mode, pal, reduced }: { mode: SceneMode; pal: ScenePalette; reduced: boolean }) {
  if (mode === 'short')
    return (
      <group position={[0.1, 0.13, 0.14]} scale={1.35}>
        <MugProp color={pal.night ? '#c9c0d8' : '#efe7da'} steam={!reduced} />
      </group>
    );
  if (mode === 'long')
    return (
      <group>
        <group position={[0, 0, 0]} scale={1.35}>
          <PetCushion color={pal.night ? '#6a6176' : '#d9c3b0'} />
        </group>
      </group>
    );
  return null;
}

function Scene({ kind, activity, mode, p, pal, gaze, reduced, low, pokeSignal, onPoke }: Props) {
  const Work = ACTIVITY_PROPS[activity];
  const stage = STAGING[activity];
  const choreo = CHOREO[activity];
  const resting = mode === 'short' || mode === 'long';
  const tracked = choreo && !resting ? choreo.track(p, mode) : null;
  const home: [number, number, number] = tracked ? [tracked.x, stage.at[1], tracked.z] : stage.at;
  // on breaks the companion steps away from the work: centre stage, facing you
  const at: [number, number, number] = resting ? [stage.at[0] - 0.02, mode === 'long' ? 0.03 : stage.at[1], stage.at[2] + 0.12] : home;
  const Held = choreo?.Held;
  return (
    <>
      <SoftEnvironment intensity={pal.night ? 0.18 : 0.36} />
      <Lights pal={pal} low={low} />
      <Rig gaze={gaze} reduced={reduced} cam={choreo?.cam ?? DEFAULT_CAM} />
      <group position={[0, 0, 0]}>
        <group visible={!resting || mode === 'short'} scale={resting ? 1 : 1.12} position={resting ? [0.35, 0, -0.25] : [0, 0, 0]}>
          <Work p={p} done={mode === 'done'} running={mode === 'focus'} reduced={reduced} pal={pal} />
        </group>
        {resting && (
          <group position={[at[0], 0, at[2]]}>
            <BreakProps mode={mode} pal={pal} reduced={reduced} />
          </group>
        )}
        <Companion kind={kind} mode={mode} gaze={gaze} reduced={reduced} pokeSignal={pokeSignal} onPoke={onPoke} at={at} turn={resting ? 0 : (choreo?.turn ?? stage.turn)} held={Held && !resting ? <Held p={p} mode={mode} reduced={reduced} /> : null} />
      </group>
      <ContactShadows position={[0, 0.001, 0]} opacity={pal.night ? 0.5 : 0.34} scale={2.4} blur={2.4} far={0.8} resolution={low ? 256 : 512} color={pal.night ? '#0d0f1a' : '#4a3a2a'} frames={reduced ? 1 : Infinity} />
    </>
  );
}

export const Diorama = memo(function Diorama(props: Props) {
  return (
    <Canvas
      dpr={props.low ? 1 : [1, 1.75]}
      shadows={!props.low}
      gl={{ alpha: true, antialias: true, powerPreference: props.low ? 'low-power' : 'high-performance' }}
      camera={{ position: [0, 0.5, 2.45], fov: 22, near: 0.1, far: 20 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      style={{ touchAction: 'pan-y' }}
    >
      <Scene {...props} />
    </Canvas>
  );
});
