/**
 * Development-only doll workbench (not routed in production builds): the two
 * base dolls from every camera angle, every pose and expression, and the
 * wardrobe. Used to inspect and refine the sculpt in the real renderer.
 */
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { DEFAULT_AVATAR, type AvatarConfig } from '@/assets/characters';
import { Doll } from '@/features/doll/Doll';
import { DOLL_POSES, EMOTIONS, type DollPose, type Emotion } from '@/features/doll/rig';
import { SoftEnvironment, StudioLights } from '@/features/doll/Stage';
import { heldFor } from '@/features/doll/rig';
import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { Critter, SPECIES, type CritterMood3D } from '@/features/doll/Critter';
import { mat } from '@/features/doll/materials';
import { Laptop, NotebookProp } from '@/features/doll/props3d';

/** The two base dolls: the reference look, and a boy-ish short-hair companion look. */
export const BASE_A: AvatarConfig = { ...DEFAULT_AVATAR, skin: '#ffe3cf', hair: 'bob', hairColor: '#2a2224', outfit: 'dress', outfitColor: '#9fc4ec', expression: 'smile', eyes: 'lashes' };
export const BASE_B: AvatarConfig = { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'short', hairColor: '#5b4036', outfit: 'hoodie', outfitColor: '#b9d8b5', bottom: 'pants', bottomColor: '#8098c0', expression: 'smile', eyes: 'round', shoes: 'sneakers' };

/** A stand-in chair and table at study-room proportions, to check hands and legs. */
function LabFurniture({ pose }: { pose: DollPose }) {
  const held = heldFor(pose, true);
  return (
    <group>
      <mesh position={[0, 0.215, -0.02]} castShadow receiveShadow material={mat('wood', '#d9a877')}>
        <boxGeometry args={[0.3, 0.05, 0.26]} />
      </mesh>
      <mesh position={[0, 0.39, -0.15]} castShadow material={mat('wood', '#d9a877')}>
        <boxGeometry args={[0.3, 0.3, 0.04]} />
      </mesh>
      <mesh position={[0, 0.305, 0.35]} castShadow receiveShadow material={mat('wood', '#e8c79f')}>
        <boxGeometry args={[0.9, 0.03, 0.5]} />
      </mesh>
      <group position={[0, 0.32, 0.19]}>
        {held.table === 'laptop' && (
          <group rotation={[0, Math.PI, 0]}>
            <Laptop />
          </group>
        )}
        {held.table === 'notebook' && <NotebookProp />}
      </group>
    </group>
  );
}

const ANGLES: Array<{ name: string; yaw: number; pitch: number }> = [
  { name: 'front', yaw: 0, pitch: 0.12 },
  { name: '¾', yaw: 0.7, pitch: 0.15 },
  { name: 'side', yaw: Math.PI / 2, pitch: 0.1 },
  { name: 'back', yaw: Math.PI, pitch: 0.12 },
  { name: 'iso', yaw: Math.PI / 4, pitch: 0.62 },
];

function View({ cfg, yaw, pitch, pose, emotion, seated, label, big }: { cfg: AvatarConfig; yaw: number; pitch: number; pose: DollPose; emotion: Emotion | null | undefined; seated: boolean; label: string; big?: boolean }) {
  const d = big ? 2.9 : 3.1;
  const pos: [number, number, number] = [Math.sin(yaw) * Math.cos(pitch) * d, 0.5 + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d];
  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-b from-[#fbf3ea] to-[#f1e3d4] ${big ? 'h-[62vh]' : 'aspect-[3/4]'}`}>
      <Canvas shadows dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }} camera={{ position: pos, fov: 24 }} onCreated={({ camera }) => camera.lookAt(0, 0.47, 0)}>
        <SoftEnvironment />
        <StudioLights />
        <group position={[0, seated ? 0.14 : 0, 0]}>
          <Doll cfg={cfg} pose={pose} emotion={emotion} seated={seated} seed={label.length * 13} />
        </group>
        {seated && <LabFurniture pose={pose} />}
        <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={1.6} blur={2.4} far={0.6} />
        <OrbitControls target={[0, 0.47, 0]} enablePan={false} />
      </Canvas>
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-white/70 px-1.5 text-[11px] font-bold text-ink/70">{label}</span>
    </div>
  );
}

/** All companions with the two base dolls, to check they share one universe. */
function Pets({ mood }: { mood: CritterMood3D }) {
  return (
    <div className="h-[86vh] overflow-hidden rounded-xl bg-gradient-to-b from-[#fbf3ea] to-[#f1e3d4]">
      <Canvas shadows dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }} camera={{ position: [0, 1.6, 4.6], fov: 30 }} onCreated={({ camera }) => camera.lookAt(0, 0.35, 0)}>
        <SoftEnvironment />
        <StudioLights />
        <group position={[-1.5, 0, -0.3]}>
          <Doll cfg={BASE_A} pose="wave" seed={3} />
        </group>
        <group position={[1.5, 0, -0.3]}>
          <Doll cfg={BASE_B} pose="idle" seed={9} />
        </group>
        {SPECIES.map((sp, i) => (
          <group key={sp} position={[((i % 5) - 2) * 0.55, 0, i < 5 ? -0.2 : 0.45]} rotation={[0, ((i % 5) - 2) * -0.12, 0]}>
            <Critter kind={sp} mood={mood} seed={i * 7} />
            <Html position={[0, -0.04, 0.2]} center>
              <span className="rounded bg-white/80 px-1 text-[10px] font-bold text-ink/70">{sp}</span>
            </Html>
          </group>
        ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <shadowMaterial opacity={0.12} />
        </mesh>
      </Canvas>
    </div>
  );
}

/** Every pose at once, in one canvas, from the café's isometric camera. */
function Sheet({ cfg, seated, emotion }: { cfg: AvatarConfig; seated: boolean; emotion: Emotion | null | undefined }) {
  const cols = 6;
  return (
    <div className="h-[86vh] overflow-hidden rounded-xl bg-gradient-to-b from-[#fbf3ea] to-[#f1e3d4]">
      <Canvas shadows orthographic dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }} camera={{ position: [6, 6.2, 6], zoom: 150, near: 0.1, far: 50 }} onCreated={({ camera }) => camera.lookAt(0, 0.3, 0)}>
        <SoftEnvironment />
        <StudioLights />
        {DOLL_POSES.map((p, i) => {
          const x = (i % cols) - (cols - 1) / 2;
          const z = Math.floor(i / cols) - 1;
          return (
            <group key={p} position={[x * 1.05 - z * 0.3, 0, z * 1.15 + x * 0.3]}>
              <group position={[0, seated ? 0.14 : 0, 0]}>
                <Doll cfg={cfg} pose={p} emotion={emotion} seated={seated} seed={i * 31} />
              </group>
              {seated && <LabFurniture pose={p} />}
              <Html position={[0, -0.05, 0.4]} center>
                <span className="rounded bg-white/80 px-1 text-[10px] font-bold text-ink/70">{p}</span>
              </Html>
            </group>
          );
        })}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <shadowMaterial opacity={0.12} />
        </mesh>
      </Canvas>
    </div>
  );
}

/** The real avatar editor with local state (no account needed in development). */
function EditorCheck() {
  const [cfg, setCfg] = useState<AvatarConfig>(BASE_A);
  return (
    <div className="mx-auto max-w-5xl rounded-xl bg-[#fffaf3] p-4">
      <AvatarEditor value={cfg} onChange={setCfg} />
    </div>
  );
}

export default function DollLab() {
  const [sheet, setSheet] = useState(() => new URLSearchParams(location.search).has('sheet'));
  const q = new URLSearchParams(location.search);
  const [pose, setPose] = useState<DollPose>(() => (q.get('pose') as DollPose) ?? 'idle');
  const [emotion, setEmotion] = useState<Emotion | null | undefined>(() => (q.get('emotion') as Emotion) ?? undefined);
  const [seated, setSeated] = useState(() => new URLSearchParams(location.search).has('seated'));
  const [which, setWhich] = useState<'A' | 'B'>(() => (new URLSearchParams(location.search).get('base') === 'B' ? 'B' : 'A'));
  const [angle, setAngle] = useState(() => Number(q.get('angle') ?? 0));
  const cfg = which === 'A' ? BASE_A : BASE_B;
  const btn = (on: boolean) => `rounded px-2 py-1 ${on ? 'bg-ink text-white' : 'bg-ink/10'}`;
  return (
    <div className="min-h-screen bg-[#f7efe6] p-3 text-xs font-bold text-ink">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="rounded bg-danger px-2 py-1 text-white">DEV ONLY · doll lab</span>
        {(['A', 'B'] as const).map((w) => (
          <button key={w} className={btn(which === w)} onClick={() => setWhich(w)}>
            Base {w}
          </button>
        ))}
        <button className={btn(sheet)} onClick={() => setSheet((s) => !s)}>
          all poses
        </button>
        <button className={btn(seated)} onClick={() => setSeated((s) => !s)}>
          seated
        </button>
        {ANGLES.map((a, i) => (
          <button key={a.name} className={btn(angle === i)} onClick={() => setAngle(i)}>
            {a.name}
          </button>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap gap-1">
        {DOLL_POSES.map((p) => (
          <button key={p} className={btn(pose === p)} onClick={() => setPose(p)}>
            {p}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-1">
        <button className={btn(emotion === undefined)} onClick={() => setEmotion(undefined)}>
          auto
        </button>
        {EMOTIONS.map((e) => (
          <button key={e} className={btn(emotion === e)} onClick={() => setEmotion(e)}>
            {e}
          </button>
        ))}
      </div>
      {q.has('editor') ? (
        <EditorCheck />
      ) : q.has('pets') ? (
        <Pets mood={(q.get('mood') as CritterMood3D) ?? 'idle'} />
      ) : sheet ? (
        <Sheet cfg={cfg} seated={seated} emotion={emotion} />
      ) : (
        <>
      <View key={`big${angle}${which}`} big cfg={cfg} yaw={ANGLES[angle].yaw} pitch={ANGLES[angle].pitch} pose={pose} emotion={emotion} seated={seated} label={ANGLES[angle].name} />
      {q.has('thumbs') && <div className="mt-2 grid grid-cols-5 gap-2">
        {ANGLES.map((a) => (
          <View key={a.name + which} cfg={cfg} yaw={a.yaw} pitch={a.pitch} pose={pose} emotion={emotion} seated={seated} label={a.name} />
        ))}
      </div>}
        </>
      )}
    </div>
  );
}
