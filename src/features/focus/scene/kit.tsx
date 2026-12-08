/**
 * Shared 3D helpers for the Focus scenes: cached geometry/materials, springy
 * pop-in, a per-session animation clock and the finishing twinkle.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mat } from '@/features/doll/materials';

const memo = new Map<string, unknown>();
export function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Double-sided variant for open shapes (bowls, tins, buckets) so you can see inside them. */
export function matDS(kind: Parameters<typeof mat>[0], color: string) {
  return once(`ds:${kind}:${color}`, () => {
    const m = mat(kind, color).clone();
    m.side = THREE.DoubleSide;
    return m;
  });
}
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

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
export function useLoop(running: boolean, reduced: boolean, fn: (t: number, dt: number) => void) {
  const t = useRef(0);
  useFrame((_, dt) => {
    if (running && !reduced) t.current += Math.min(dt, 0.05);
    fn(t.current, dt);
  });
}


/** A soft four-point twinkle that marks a finished piece. */
export function Sparkle({ show, reduced, position }: { show: boolean; reduced: boolean; position: [number, number, number] }) {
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
