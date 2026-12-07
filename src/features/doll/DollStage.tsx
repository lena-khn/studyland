/**
 * Doll views for the app's UI:
 *  - <DollStage>: a live, drag-to-turn 3D preview (avatar editor, profile).
 *  - <DollThumbProvider> + <DollThumb>: option tiles. One hidden renderer
 *    photographs each requested look in turn and caches the image, so a grid
 *    of thirty tiles costs one WebGL context, not thirty.
 */
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { AvatarConfig } from '@/assets/characters';
import { cn } from '@/lib/utils';
import { Doll } from './Doll';
import { mat } from './materials';
import type { DollPose, Emotion } from './rig';
import { SoftEnvironment, StudioLights } from './Stage';

export function DollStage({ cfg, pose = 'idle', seated = false, emotion, className, label = 'Avatar preview', night = false }: { cfg: AvatarConfig; pose?: DollPose; seated?: boolean; emotion?: Emotion | null; className?: string; label?: string; night?: boolean }) {
  return (
    <div role="img" aria-label={label} className={cn('relative overflow-hidden rounded-card', night ? 'bg-gradient-to-b from-[#2b3550] to-[#46506e]' : 'bg-gradient-to-b from-[#fbf3ea] to-[#efdfcf]', className)}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0.55, 0.78, 2.7], fov: 26 }} onCreated={({ camera }) => camera.lookAt(0, 0.45, 0)}>
        <SoftEnvironment intensity={night ? 0.2 : 0.4} />
        <StudioLights />
        <group position={[0, seated ? 0.14 : 0, 0]}>
          <Doll cfg={cfg} pose={pose} seated={seated} emotion={emotion} seed={11} />
        </group>
        {seated && (
          <mesh position={[0, 0.2, -0.02]} material={mat('knit', '#f2c4a8')} castShadow receiveShadow>
            <cylinderGeometry args={[0.15, 0.16, 0.08, 32]} />
          </mesh>
        )}
        <ContactShadows position={[0, 0, 0]} opacity={0.32} scale={1.6} blur={2.6} far={0.6} />
        <OrbitControls target={[0, 0.45, 0]} enablePan={false} enableZoom={false} minPolarAngle={0.9} maxPolarAngle={1.75} rotateSpeed={0.6} />
      </Canvas>
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-bold text-muted/80">Drag to turn</span>
    </div>
  );
}

/* ───────── thumbnails ───────── */

export type ThumbFrame = 'head' | 'face' | 'body' | 'feet' | 'full';
const FRAMES: Record<ThumbFrame, { pos: [number, number, number]; at: [number, number, number]; fov: number }> = {
  head: { pos: [0.5, 0.8, 2.1], at: [0, 0.62, 0], fov: 24 },
  face: { pos: [0.18, 0.56, 1.4], at: [0, 0.52, 0], fov: 20 },
  body: { pos: [0.45, 0.45, 1.9], at: [0, 0.3, 0], fov: 26 },
  feet: { pos: [0.35, 0.22, 1.1], at: [0, 0.07, 0], fov: 22 },
  full: { pos: [0.5, 0.7, 2.5], at: [0, 0.45, 0], fov: 26 },
};

interface Req {
  key: string;
  cfg: AvatarConfig;
  frame: ThumbFrame;
}

const shots = new Map<string, string>();
type Ctx = { request: (r: Req) => void; version: number };
const ThumbCtx = createContext<Ctx | null>(null);

function Shooter({ req, onDone }: { req: Req; onDone: (url: string) => void }) {
  const { gl, scene, camera } = useThree();
  const frames = useRef(0);
  useEffect(() => {
    const f = FRAMES[req.frame];
    camera.position.set(...f.pos);
    (camera as THREE.PerspectiveCamera).fov = f.fov;
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    camera.lookAt(...f.at);
    frames.current = 0;
  }, [req, camera]);
  useFrame(() => {
    frames.current++;
    if (frames.current === 4) {
      gl.render(scene, camera);
      onDone(gl.domElement.toDataURL('image/png'));
    }
  });
  return <Doll key={req.key} cfg={req.cfg} pose="idle" seed={1} shadows={false} />;
}

export function DollThumbProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Req[]>([]);
  const [version, setVersion] = useState(0);
  const pending = useRef(new Set<string>());
  const request = useCallback((r: Req) => {
    if (shots.has(r.key) || pending.current.has(r.key)) return;
    pending.current.add(r.key);
    setQueue((q) => [...q, r]);
  }, []);
  const done = useCallback((url: string) => {
    setQueue((q) => {
      const [first, ...rest] = q;
      if (first) {
        shots.set(first.key, url);
        pending.current.delete(first.key);
      }
      return rest;
    });
    setVersion((v) => v + 1);
  }, []);
  return (
    <ThumbCtx.Provider value={{ request, version }}>
      {children}
      {queue.length > 0 && (
        <div aria-hidden className="pointer-events-none fixed -left-[2000px] top-0 h-[200px] w-[200px]">
          <Canvas dpr={1} gl={{ preserveDrawingBuffer: true, alpha: true }} camera={{ fov: 24 }}>
            <SoftEnvironment />
            <StudioLights shadows={false} />
            <Shooter req={queue[0]} onDone={done} />
          </Canvas>
        </div>
      )}
    </ThumbCtx.Provider>
  );
}

function thumbKey(cfg: AvatarConfig, frame: ThumbFrame) {
  return frame + ':' + JSON.stringify(cfg, Object.keys(cfg).sort());
}

/** A cached 3D photo of a look. Falls back to a soft placeholder while it develops. */
export function DollThumb({ cfg, frame = 'full', className }: { cfg: AvatarConfig; frame?: ThumbFrame; className?: string }) {
  const ctx = useContext(ThumbCtx);
  const key = thumbKey(cfg, frame);
  useEffect(() => {
    ctx?.request({ key, cfg, frame });
  }, [ctx, key, cfg, frame]);
  const url = shots.get(key);
  return url ? <img src={url} alt="" className={cn('h-full w-full object-contain', className)} draggable={false} /> : <span className={cn('block h-full w-full animate-pulse rounded-full bg-ink/[0.05]', className)} />;
}
