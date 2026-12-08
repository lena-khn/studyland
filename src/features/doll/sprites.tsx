/**
 * 3D dolls and companions inside 2D isometric scenes.
 *
 * A hidden renderer (one WebGL context, no DOM) photographs each look from the
 * exact isometric angle the SVG scenes use (2:1 projection, 64×32 px tiles)
 * as a short seamless loop, packs the frames into one strip and hands back an
 * object URL. <DollSprite> / <CritterSprite> drop that strip into the SVG, so
 * the scene's existing depth sorting keeps chairs, tables and people layered
 * correctly. While a strip is being made, the caller's fallback (or the
 * person's previous strip) shows instead, so nobody ever blinks out.
 *
 * Rendering is on demand: the studio sleeps when its queue is empty.
 */
import { createRoot, extend, useFrame, useThree, type ReconcilerRoot } from '@react-three/fiber';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import * as THREE from 'three';
import type { AvatarConfig } from '@/assets/characters';
import { CRITTER_LOOPS, Critter, type CritterMood3D } from './Critter';
import { Doll } from './Doll';
import { SPRITE_LOOPS, type DollPose } from './rig';
import { SoftEnvironment, StudioLights } from './Stage';

/* ── projection ── */
// engine/iso: +x tile → (32, 16) px. An orthographic camera at 45° azimuth and 30° elevation
// reproduces that 2:1 projection exactly; one world unit along x is 32/√½ = 45.25 scene px.
const ISO_PX_PER_UNIT = 32 / Math.SQRT1_2;
/** dolls are drawn larger than one tile per unit, like the 2D avatars they replace */
export const DOLL_TILE_SCALE = 1.45;
const FW = 200;
const FH = 232;
const ZOOM = 166; // sprite px per world unit
const TARGET_Y = 0.47;
const CAM_DIR = new THREE.Vector3(Math.cos(Math.PI / 6) * Math.SQRT1_2, Math.sin(Math.PI / 6), Math.cos(Math.PI / 6) * Math.SQRT1_2);
/** companions are cropped from the lower middle of the frame */
const CRIT = { w: 120, h: 104 };

export interface Sheet {
  key?: string;
  url: string;
  n: number;
  w: number;
  h: number;
  /** where the feet are (sprite px) */
  ax: number;
  ay: number;
  L: number;
  fade: boolean;
}

type Job =
  | { kind: 'doll'; key: string; prio: number; cfg: AvatarConfig; pose: DollPose; seated: boolean; sofa: boolean; dir: number }
  | { kind: 'critter'; key: string; prio: number; species: string; color?: string; mood: CritterMood3D; dir: number };

const sheets = new Map<string, Sheet>();
/** The newest ready strip per character (look + sitting/standing), shared by every
 *  sprite of that character, so a remount never drops back to the 2D drawing. */
const recent = new Map<string, Sheet>();
const identityOf = (job: Job) => (job.kind === 'doll' ? `d|${stable(job.cfg)}|${job.seated ? 1 : 0}` : `c|${job.species}|${job.color ?? ''}`);
const listeners = new Map<string, Set<() => void>>();
let queue: Job[] = [];
const queued = new Set<string>();
let kick: (() => void) | null = null;
let root: ReconcilerRoot<HTMLCanvasElement> | null = null;

function notify(key: string) {
  listeners.get(key)?.forEach((f) => f());
}
function subscribe(key: string, fn: () => void) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(fn);
  return () => set!.delete(fn);
}

function enqueue(job: Job) {
  if (sheets.has(job.key)) return;
  if (queued.has(job.key)) {
    const q = queue.find((j) => j.key === job.key);
    if (q && q.prio < job.prio) q.prio = job.prio;
  } else {
    queued.add(job.key);
    queue.push(job);
  }
  queue.sort((a, b) => b.prio - a.prio);
  boot();
  kick?.();
}

function boot() {
  if (root || typeof document === 'undefined') return;
  // <Canvas> registers three's classes itself; a bare root has to do it
  extend(THREE as unknown as Parameters<typeof extend>[0]);
  const canvas = document.createElement('canvas');
  root = createRoot(canvas);
  root.configure({
    gl: { preserveDrawingBuffer: true, alpha: true, antialias: true },
    size: { width: FW, height: FH, top: 0, left: 0 },
    dpr: 1,
    orthographic: true,
    frameloop: 'demand',
    camera: { zoom: ZOOM, near: 0.1, far: 60, position: [CAM_DIR.x * 20, TARGET_Y + CAM_DIR.y * 20, CAM_DIR.z * 20] },
  });
  root.render(<Studio />);
}

interface Live {
  job: Job | null;
  frame: number;
  ticks: number;
  sheet: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  anchor: [number, number];
}

function loopOf(job: Job) {
  return job.kind === 'doll' ? SPRITE_LOOPS[job.pose] : CRITTER_LOOPS[job.mood];
}

function Studio() {
  const { gl, scene, camera, invalidate } = useThree();
  const [cur, setCur] = useState<{ job: Job; frame: number } | null>(null);
  const live = useRef<Live>({ job: null, frame: 0, ticks: 0, sheet: null, ctx: null, anchor: [FW / 2, FH * 0.75] });

  useEffect(() => {
    camera.lookAt(0, TARGET_Y, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const p = new THREE.Vector3(0, 0, 0).project(camera);
    live.current.anchor = [((p.x + 1) / 2) * FW, ((1 - p.y) / 2) * FH];
    kick = invalidate;
    invalidate();
    return () => {
      kick = null;
    };
  }, [camera, invalidate]);

  useFrame(() => {
    const s = live.current;
    if (!s.job) {
      const next = queue.shift();
      if (!next) return;
      s.job = next;
      s.frame = 0;
      s.ticks = 0;
      const n = loopOf(next).N;
      const [cw, ch] = next.kind === 'doll' ? [FW, FH] : [CRIT.w, CRIT.h];
      s.sheet = document.createElement('canvas');
      s.sheet.width = cw * n;
      s.sheet.height = ch;
      s.ctx = s.sheet.getContext('2d');
      setCur({ job: next, frame: 0 });
      invalidate();
      return;
    }
    s.ticks++;
    if (s.ticks < 3) {
      invalidate();
      return;
    }
    const job = s.job;
    const loop = loopOf(job);
    gl.render(scene, camera);
    const [ax, ay] = s.anchor;
    if (job.kind === 'doll') s.ctx!.drawImage(gl.domElement, 0, 0, FW, FH, s.frame * FW, 0, FW, FH);
    else s.ctx!.drawImage(gl.domElement, ax - CRIT.w / 2, ay - CRIT.h * 0.8, CRIT.w, CRIT.h, s.frame * CRIT.w, 0, CRIT.w, CRIT.h);
    s.ticks = 0;
    if (s.frame + 1 < loop.N) {
      s.frame++;
      setCur({ job, frame: s.frame });
      invalidate();
      return;
    }
    const canvas = s.sheet!;
    s.job = null;
    s.sheet = null;
    s.ctx = null;
    setCur(null);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const doll = job.kind === 'doll';
      const url = URL.createObjectURL(blob);
      // decode first, so swapping strips never shows an empty frame
      const pre = new Image();
      pre.src = url;
      await pre.decode().catch(() => undefined);
      const ready: Sheet = {
        key: job.key,
        url,
        n: loop.N,
        w: doll ? FW : CRIT.w,
        h: doll ? FH : CRIT.h,
        ax: doll ? ax : CRIT.w / 2,
        ay: doll ? ay : CRIT.h * 0.8,
        L: loop.L,
        fade: loop.L / loop.N > 0.15,
      };
      sheets.set(job.key, ready);
      recent.set(identityOf(job), ready);
      queued.delete(job.key);
      notify(job.key);
    });
    invalidate();
  });

  const job = cur?.job;
  const t = job ? (cur!.frame * loopOf(job).L) / loopOf(job).N : 0;
  return (
    <>
      <SoftEnvironment />
      <StudioLights shadows={false} />
      {job && (
        <group rotation={[0, job.dir, 0]}>
          {job.kind === 'doll' ? (
            <Doll key={job.key} cfg={job.cfg} pose={job.pose} seated={job.seated} sofa={job.sofa} fixedTime={t} shadows={false} seed={1} />
          ) : (
            <Critter key={job.key} kind={job.species} mood={job.mood} color={job.color} fixedTime={t} shadows={false} seed={1} />
          )}
        </group>
      )}
    </>
  );
}

/* ── one shared ticker for every sprite on screen ── */
const tickers = new Set<(now: number) => void>();
let raf = 0;
function loop(now: number) {
  tickers.forEach((f) => f(now));
  raf = tickers.size ? requestAnimationFrame(loop) : 0;
}
function onTick(f: (now: number) => void) {
  tickers.add(f);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => void tickers.delete(f);
}

/** Scene px per sprite px at scale 1. */
const SCENE_PER_PX = ISO_PX_PER_UNIT / ZOOM;

function SheetImage({ sheet, scale, phase }: { sheet: Sheet; scale: number; phase: number }) {
  const a = useRef<SVGSVGElement>(null);
  const b = useRef<SVGSVGElement>(null);
  useEffect(
    () =>
      onTick((now) => {
        const f = ((((now / 1000 + phase) % sheet.L) + sheet.L) % sheet.L) / sheet.L * sheet.n;
        const i = Math.floor(f) % sheet.n;
        const j = (i + 1) % sheet.n;
        a.current?.setAttribute('viewBox', `${i * sheet.w} 0 ${sheet.w} ${sheet.h}`);
        if (b.current) {
          b.current.setAttribute('viewBox', `${j * sheet.w} 0 ${sheet.w} ${sheet.h}`);
          b.current.style.opacity = sheet.fade ? (f - Math.floor(f)).toFixed(3) : '0';
        }
      }),
    [sheet, phase],
  );
  const s = scale * SCENE_PER_PX;
  const img = <image href={sheet.url} width={sheet.w * sheet.n} height={sheet.h} />;
  return (
    <g transform={`translate(${(-sheet.ax * s).toFixed(2)} ${(-sheet.ay * s).toFixed(2)})`} pointerEvents="none" data-sprite={import.meta.env.DEV ? sheet.key : undefined}>
      <svg ref={a} width={sheet.w * s} height={sheet.h * s} viewBox={`0 0 ${sheet.w} ${sheet.h}`} overflow="hidden">
        {img}
      </svg>
      <svg ref={b} width={sheet.w * s} height={sheet.h * s} viewBox={`0 0 ${sheet.w} ${sheet.h}`} overflow="hidden" style={{ opacity: 0 }}>
        {img}
      </svg>
    </g>
  );
}

function useSheet(key: string, make: () => Job) {
  const sheet = useSyncExternalStore(
    (fn) => subscribe(key, fn),
    () => sheets.get(key),
  );
  const makeRef = useRef(make);
  makeRef.current = make;
  useEffect(() => {
    if (!sheets.has(key)) enqueue(makeRef.current());
  }, [key]);
  return sheet;
}

/** Keep showing the last ready strip while the next one develops. */
function useLatest(sheet: Sheet | undefined, identity: string) {
  const last = useRef<Sheet | undefined>(undefined);
  if (sheet) last.current = sheet;
  return sheet ?? last.current ?? recent.get(identity);
}

/** Queue the strips a character is likely to need next (low priority), so turning,
 *  standing up or walking off swaps to a ready 3D strip instead of waiting. */
function prewarm(jobs: Job[]) {
  for (const j of jobs) if (!sheets.has(j.key) && !queued.has(j.key)) enqueue(j);
}
const AXES = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
const dollKey = (cfg: AvatarConfig, pose: DollPose, seated: boolean, sofa: boolean, dir: number) => `d|${stable(cfg)}|${pose}|${seated ? 1 : 0}|${sofa ? 1 : 0}|${dir.toFixed(2)}`;

const stable = (cfg: AvatarConfig) => JSON.stringify(cfg, Object.keys(cfg).sort());

/** Tile-space heading (dx, dy) → world yaw for the sprite camera (tile x → world x, tile y → world z). */
export function yawFor(dx: number, dy: number) {
  return Math.atan2(dx, dy);
}
/** Snap a yaw to the four tile axes, so each look needs at most four strips. */
export function snapYaw(yaw: number) {
  const q = Math.round(yaw / (Math.PI / 2));
  return ((q % 4) + 4) % 4 * (Math.PI / 2);
}

export function DollSprite({
  cfg,
  pose,
  seated = false,
  sofa = false,
  yaw,
  scale = 1,
  prio = 1,
  phase = 0,
  fallback,
}: {
  cfg: AvatarConfig;
  pose: DollPose;
  seated?: boolean;
  sofa?: boolean;
  /** world yaw (radians); snapped to the four tile axes */
  yaw: number;
  scale?: number;
  prio?: number;
  phase?: number;
  fallback?: ReactNode;
}) {
  const dir = snapYaw(yaw);
  const look = stable(cfg);
  const key = dollKey(cfg, pose, seated, sofa, dir);
  const sheet = useLatest(
    useSheet(key, () => ({ kind: 'doll', key, prio, cfg, pose, seated, sofa, dir })),
    `d|${look}|${seated ? 1 : 0}`,
  );
  const ready = !!sheet;
  useEffect(() => {
    if (!ready) return;
    // anyone may get up and walk off: have their standing strips (four walk
    // directions, idle facing two) ready before they need them
    prewarm([
      ...AXES.map((d): Job => ({ kind: 'doll', key: dollKey(cfg, 'walk', false, false, d), prio: 0, cfg, pose: 'walk', seated: false, sofa: false, dir: d })),
      ...AXES.slice(0, 2).map((d): Job => ({ kind: 'doll', key: dollKey(cfg, 'idle', false, false, d), prio: 0, cfg, pose: 'idle', seated: false, sofa: false, dir: d })),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, look]);
  if (!sheet) return <>{fallback}</>;
  return <SheetImage sheet={sheet} scale={DOLL_TILE_SCALE * scale} phase={phase} />;
}

export function CritterSprite({ kind, color, mood, yaw, scale = 1, prio = 0, phase = 0, fallback }: { kind: string; color?: string; mood: CritterMood3D; yaw: number; scale?: number; prio?: number; phase?: number; fallback?: ReactNode }) {
  const dir = snapYaw(yaw);
  const key = `c|${kind}|${color ?? ''}|${mood}|${dir.toFixed(2)}`;
  const sheet = useLatest(
    useSheet(key, () => ({ kind: 'critter', key, prio, species: kind, color, mood, dir })),
    `c|${kind}|${color ?? ''}`,
  );
  if (!sheet) return <>{fallback}</>;
  return <SheetImage sheet={sheet} scale={DOLL_TILE_SCALE * scale} phase={phase} />;
}
