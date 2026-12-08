/**
 * One continuous illustrated world, seen through a moving camera.
 *
 * The landscape is a panorama of ZONES laid out left → right. Each parallax
 * layer (clouds, far hills, mid hills, ground, foreground) is split into one
 * segment per zone, and only the segments near the camera are mounted, so
 * the world can be long without costing memory. A single MotionValue (`cam`)
 * drives every layer; deeper layers move less, which gives real depth when
 * the camera pans from one zone to the next.
 *
 * Terrain is a pure function of x, so neighbouring segments join seamlessly.
 * Each zone adds its own features (trees, flower beds, a river, cottages…),
 * all in the same flat, rounded StudyLand style as the onboarding artwork.
 */
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react';
import { cn } from '@/lib/utils';

/* ───────── zones ───────── */
export const ZONES = ['meadow', 'garden', 'forest', 'riverside', 'village', 'orchard', 'plot'] as const;
export type ZoneId = (typeof ZONES)[number];
export const zoneIndex = (z: ZoneId) => ZONES.indexOf(z);

export type SkyPhase = 'morning' | 'day' | 'golden' | 'sunset' | 'night' | 'dawn';

const Z = 1800; // zone width in ground units
const H = 1000; // world height in units

/* ───────── deterministic helpers ───────── */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TerrainSpec {
  base: number;
  waves: Array<[amp: number, period: number, phase: number]>;
}
const terrainY = (t: TerrainSpec, x: number) => t.waves.reduce((y, [a, p, ph]) => y + a * Math.sin(x / p + ph), t.base);

/** Smooth filled ridge between x0 and x1 (Catmull-Rom → cubic Bézier). */
function ridgePath(t: TerrainSpec, x0: number, x1: number, step = 45) {
  const pts: Array<[number, number]> = [];
  for (let x = x0 - step; x <= x1 + step * 2.01; x += step) pts.push([x, terrainY(t, x)]);
  let d = `M${pts[1][0].toFixed(1)} ${pts[1][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
const fillBelow = (ridge: string, x0: number, x1: number) => `${ridge} L${x1 + 50} ${H + 20} L${x0 - 50} ${H + 20}Z`;

const FAR: TerrainSpec = { base: 520, waves: [[34, 210, 0.4], [16, 90, 1.7]] };
const MID: TerrainSpec = { base: 618, waves: [[30, 260, 2.1], [12, 110, 0.2]] };
const GROUND: TerrainSpec = { base: 742, waves: [[20, 330, 1.2], [8, 140, 2.6]] };

export type Palette = typeof PAL;
const PAL = {
  far: '#a9dd8c',
  farTree: '#79c46c',
  mid: '#6cc163',
  midShade: '#5db45a',
  ground: '#84d56c',
  groundLight: '#95dd78',
  trunk: '#8a5a3c',
  treeDark: '#3f9f4c',
  tree: '#55b65a',
  treeLight: '#6cc666',
  pine: '#3c9a58',
  pineLight: '#4fae66',
  blossom: '#f6a8c2',
  blossomLight: '#fbc9da',
  path: '#f1dcb0',
  pathEdge: '#e3c690',
  water: '#7fd0f0',
  waterDeep: '#5fbde6',
};

/** Night is its own palette (moonlit blues and teals), not a darkened day. */
const PAL_NIGHT: Palette = {
  far: '#3e5f80',
  farTree: '#35577a',
  mid: '#356a70',
  midShade: '#2f5f66',
  ground: '#3f7b63',
  groundLight: '#4a8a6c',
  trunk: '#4d3b3c',
  treeDark: '#23524f',
  tree: '#2e665b',
  treeLight: '#3b7865',
  pine: '#204c48',
  pineLight: '#2b5d55',
  blossom: '#9a6f99',
  blossomLight: '#b78bb0',
  path: '#a6a08a',
  pathEdge: '#8f8a76',
  water: '#4577a8',
  waterDeep: '#365f90',
};
const PalCtx = createContext<{ P: Palette; night: boolean }>({ P: PAL, night: false });
const usePal = () => useContext(PalCtx);

/* ───────── small art pieces (all in world units) ───────── */
function RoundTree({ x, y, s = 1, kind = 'round', sway = false }: { x: number; y: number; s?: number; kind?: 'round' | 'tall' | 'pine' | 'blossom' | 'fruit'; sway?: boolean }) {
  const { P, night } = usePal();
  void night;
  const crown = (() => {
    switch (kind) {
      case 'pine':
        return (
          <>
            <path d="M0 -190 C 24 -150 46 -110 52 -70 C 30 -60 -30 -60 -52 -70 C -46 -110 -24 -150 0 -190Z" fill={P.pine} />
            <path d="M0 -190 C 14 -160 26 -128 30 -98 C 14 -92 -6 -94 -16 -100 C -10 -136 -6 -160 0 -190Z" fill={P.pineLight} opacity={0.8} />
          </>
        );
      case 'tall':
        return (
          <>
            <ellipse cx={0} cy={-128} rx={40} ry={72} fill={P.treeDark} />
            <ellipse cx={-8} cy={-142} rx={28} ry={52} fill={P.tree} />
          </>
        );
      default: {
        const dark = kind === 'blossom' ? '#ee93b2' : P.treeDark;
        const mid = kind === 'blossom' ? P.blossom : P.tree;
        const light = kind === 'blossom' ? P.blossomLight : P.treeLight;
        return (
          <>
            <circle cx={-30} cy={-96} r={36} fill={dark} />
            <circle cx={30} cy={-96} r={36} fill={dark} />
            <circle cx={0} cy={-128} r={46} fill={mid} />
            <circle cx={-6} cy={-148} r={26} fill={light} />
            {kind === 'fruit' && [[-30, -96], [22, -112], [6, -84], [-12, -134], [34, -88]].map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r={6.5} fill="#ffa04d" />)}
            {kind === 'blossom' && [[-26, -100], [20, -120], [32, -92], [-8, -150]].map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r={5} fill="#fff" opacity={0.85} />)}
          </>
        );
      }
    }
  })();
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={44} ry={7} fill="#1f5a2e" opacity={0.12} />
      <path d="M-7 2 C-6 -30 -7 -60 -4 -90 h8 C7 -60 6 -30 7 2Z" fill={P.trunk} />
      {kind !== 'pine' && kind !== 'tall' && (
        <path d="M-2 -52 L-22 -74 M2 -62 L20 -84" stroke={P.trunk} strokeWidth={5} strokeLinecap="round" />
      )}
      <g className={sway ? 'w-sway' : undefined}>{crown}</g>
    </g>
  );
}

function Shrub({ x, y, s = 1, c: cIn, c2: c2In }: { x: number; y: number; s?: number; c?: string; c2?: string }) {
  const { P, night } = usePal();
  const c = night ? P.treeDark : (cIn ?? P.treeDark);
  const c2 = night ? P.tree : (c2In ?? P.tree);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx={-26} cy={-14} r={24} fill={c} />
      <circle cx={6} cy={-26} r={32} fill={c2} />
      <circle cx={36} cy={-12} r={22} fill={c} />
      <rect x={-50} y={-16} width={108} height={18} rx={9} fill={c} />
    </g>
  );
}

function Daisy({ x, y, s = 1, c = '#ffffff', core = '#ffd34d' }: { x: number; y: number; s?: number; c?: string; core?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={0} cy={-6} rx={4.4} ry={6} fill={c} transform={`rotate(${a})`} />
      ))}
      <circle r={3.6} fill={core} />
    </g>
  );
}

function Tulip({ x, y, c }: { x: number; y: number; c: string }) {
  const { P, night } = usePal();
  void night;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0 v-22" stroke={P.treeDark} strokeWidth={3} strokeLinecap="round" />
      <path d="M0 -10 q-10 -2 -12 -12 q8 2 12 8" fill={P.tree} />
      <path d="M-8 -26 q0 -12 8 -14 q8 2 8 14 q-8 6 -16 0z" fill={c} />
      <path d="M-2 -38 l2 8 l2 -8" fill={c} />
    </g>
  );
}

function Cottage({ x, y, s = 1, roof = '#f28b74', wall = '#fff3df', smoke = false }: { x: number; y: number; s?: number; roof?: string; wall?: string; smoke?: boolean }) {
  const { night } = usePal();
  void night;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={70} ry={8} fill="#1f5a2e" opacity={0.12} />
      <rect x={-50} y={-70} width={100} height={72} rx={6} fill={night ? '#c9c3d6' : wall} />
      <rect x={-50} y={-14} width={100} height={16} rx={4} fill="#e9d3b4" />
      <rect x={24} y={-120} width={16} height={36} rx={3} fill="#c9876a" />
      {smoke && [0, 1, 2].map((i) => <circle key={i} cx={32} cy={-128} r={8} fill="#fff" opacity={0.8} className="w-smoke" style={{ animationDelay: `${i * -1.3}s` }} />)}
      <path d="M-64 -64 L0 -122 L64 -64 Q66 -58 60 -58 L-60 -58 Q-66 -58 -64 -64Z" fill={roof} opacity={night ? 0.7 : 1} />
      <path d="M-46 -72 L0 -112" stroke="#fff" strokeOpacity={0.28} strokeWidth={6} strokeLinecap="round" />
      <rect x={-12} y={-40} width={24} height={42} rx={11} fill="#6cc58f" />
      <circle cx={6} cy={-18} r={2} fill="#2f6b4a" />
      {night && <ellipse cx={0} cy={-40} rx={70} ry={34} fill="#ffd98a" opacity={0.16} className="w-glow" />}
      <rect x={-40} y={-50} width={20} height={18} rx={4} fill={night ? '#ffd970' : '#bfe7f6'} />
      <rect x={22} y={-50} width={20} height={18} rx={4} fill={night ? '#ffe590' : '#ffe9a8'} />
      <path d="M-30 -50 v18 M-40 -41 h20" stroke={wall} strokeWidth={2.4} />
    </g>
  );
}

function Fence({ x, y, n, gap = 34 }: { x: number; y: number; n: number; gap?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-6} y={-30} width={gap * (n - 1) + 12} height={7} rx={3} fill="#f3e2c4" />
      <rect x={-6} y={-16} width={gap * (n - 1) + 12} height={7} rx={3} fill="#f3e2c4" />
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${i * gap - 6} 2 V-38 l6 -8 l6 8 V2Z`} fill="#fff8ec" />
      ))}
    </g>
  );
}

function Lantern({ x, y, glow }: { x: number; y: number; glow: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-3} y={-110} width={6} height={112} rx={3} fill="#6b5446" />
      <path d="M-3 -108 q16 -4 24 8" stroke="#6b5446" strokeWidth={4} fill="none" strokeLinecap="round" />
      <rect x={13} y={-100} width={16} height={22} rx={5} fill="#ffe08a" />
      <circle cx={21} cy={-89} r={glow ? 36 : 0} fill="#ffe7a0" opacity={0.35} className="w-glow" />
    </g>
  );
}

/* ───────── layer definitions ───────── */
type Pass = 'back' | 'front';
interface LayerDef {
  id: string;
  depth: number;
  /** terrain, drawn behind every segment's features */
  terrain?: (x0: number, x1: number, P: Palette) => ReactNode;
  features?: (zone: ZoneId | 'edge', x0: number, w: number, k: number, night: boolean, P: Palette) => ReactNode;
}

const zoneAt = (k: number): ZoneId | 'edge' => (k >= 0 && k < ZONES.length ? ZONES[k] : 'edge');

const LAYERS: LayerDef[] = [
  {
    id: 'far',
    depth: 0.32,
    terrain: (x0, x1, P) => <path d={fillBelow(ridgePath(FAR, x0, x1, 60), x0, x1)} fill={P.far} />,
    features: (zone, x0, w, k) => {
      const r = rng(k * 31 + 7);
      const n = zone === 'forest' ? 6 : 2;
      return Array.from({ length: n }, (_, i) => {
        const x = x0 + w * ((i + 0.3 + r() * 0.5) / n);
        return <RoundTree key={i} x={x} y={terrainY(FAR, x) + 14} s={0.32 + r() * 0.08} kind={zone === 'forest' ? 'pine' : 'round'} />;
      });
    },
  },
  {
    id: 'mid',
    depth: 0.6,
    terrain: (x0, x1, P) => (
      <>
        <path d={fillBelow(ridgePath(MID, x0, x1), x0, x1)} fill={P.mid} />
        <path d={ridgePath(MID, x0, x1)} stroke="#fff" strokeOpacity={0.16} strokeWidth={5} fill="none" />
      </>
    ),
    features: (zone, x0, w, k, night, P) => {
      const r = rng(k * 53 + 11);
      const at = (f: number) => x0 + w * f;
      const yOn = (x: number, d = 8) => terrainY(MID, x) + d;
      switch (zone) {
        case 'meadow':
          return (
            <>
              <RoundTree x={at(0.14)} y={yOn(at(0.14), 14)} s={0.72} sway />
              <RoundTree x={at(0.82)} y={yOn(at(0.82), 10)} s={0.6} />
              <RoundTree x={at(0.9)} y={yOn(at(0.9), 18)} s={0.5} />
              <Shrub x={at(0.44)} y={yOn(at(0.44), 60)} s={0.5} />
            </>
          );
        case 'garden':
          return (
            <>
              <RoundTree x={at(0.2)} y={yOn(at(0.2), 12)} s={0.7} kind="blossom" sway />
              <RoundTree x={at(0.78)} y={yOn(at(0.78), 10)} s={0.6} kind="blossom" />
              <Cottage x={at(0.55)} y={yOn(at(0.55), 4)} s={0.5} roof="#f6a8c2" />
            </>
          );
        case 'forest':
          return Array.from({ length: 9 }, (_, i) => {
            const x = at((i + 0.2 + r() * 0.5) / 9);
            return <RoundTree key={i} x={x} y={yOn(x, 14 + r() * 16)} s={0.6 + r() * 0.3} kind={i % 3 === 1 ? 'tall' : 'pine'} sway={i % 4 === 0} />;
          });
        case 'riverside':
          return (
            <>
              <path d={`M${at(0.3)} ${yOn(at(0.3), 18)} q${w * 0.2} -14 ${w * 0.42} 0 q-${w * 0.2} 22 -${w * 0.42} 0z`} fill={P.water} />
              <RoundTree x={at(0.12)} y={yOn(at(0.12), 12)} s={0.66} kind="tall" />
              <RoundTree x={at(0.86)} y={yOn(at(0.86), 12)} s={0.64} sway />
            </>
          );
        case 'village':
          return (
            <>
              <Cottage x={at(0.24)} y={yOn(at(0.24), 6)} s={0.62} roof="#f28b74" smoke={!night} />
              <Cottage x={at(0.48)} y={yOn(at(0.48), 2)} s={0.5} roof="#7ab8e8" />
              <Cottage x={at(0.72)} y={yOn(at(0.72), 8)} s={0.58} roof="#f6c35b" smoke={!night} />
              <RoundTree x={at(0.06)} y={yOn(at(0.06), 10)} s={0.6} />
              <RoundTree x={at(0.92)} y={yOn(at(0.92), 14)} s={0.56} />
            </>
          );
        case 'orchard':
          return Array.from({ length: 5 }, (_, i) => {
            const x = at(0.1 + i * 0.2);
            return <RoundTree key={i} x={x} y={yOn(x, 12)} s={0.56} kind="fruit" sway={i === 2} />;
          });
        case 'plot':
          return (
            <>
              <RoundTree x={at(0.1)} y={yOn(at(0.1), 12)} s={0.62} sway />
              <RoundTree x={at(0.88)} y={yOn(at(0.88), 12)} s={0.6} kind="blossom" />
              <Cottage x={at(0.72)} y={yOn(at(0.72), 4)} s={0.42} roof="#9d86e0" />
            </>
          );
        default:
          return <RoundTree x={at(0.5)} y={yOn(at(0.5), 12)} s={0.6} />;
      }
    },
  },
  {
    id: 'ground',
    depth: 1,
    terrain: (x0, x1, P) => (
      <>
        <path d={fillBelow(ridgePath(GROUND, x0, x1), x0, x1)} fill={P.ground} />
        <path d={fillBelow(ridgePath({ base: 860, waves: [[14, 260, 0.5]] }, x0, x1), x0, x1)} fill={P.groundLight} opacity={0.6} />
        <path d={ridgePath(GROUND, x0, x1)} stroke="#fff" strokeOpacity={0.22} strokeWidth={5} fill="none" />
      </>
    ),
    features: (zone, x0, w, k, night, P) => {
      const r = rng(k * 97 + 3);
      const at = (f: number) => x0 + w * f;
      const daisies = (n: number, colors = ['#ffffff']) =>
        Array.from({ length: n }, (_, i) => {
          const x = x0 + r() * w;
          const y = 800 + r() * 170;
          return <Daisy key={`d${i}`} x={x} y={y} s={0.9 + r() * 0.6} c={colors[i % colors.length]} />;
        });
      const tufts = Array.from({ length: 10 }, (_, i) => {
        const x = x0 + r() * w;
        const y = 790 + r() * 190;
        return <path key={`t${i}`} d={`M${x} ${y} l5 -14 l4 12 l5 -16 l4 18`} stroke="#5fb35a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.6} />;
      });
      const center = at(0.5);
      switch (zone) {
        case 'meadow':
          return (
            <>
              {tufts}
              <Shrub x={center + 40} y={870} s={0.5} c="#3aa955" c2="#4dbb5e" />
              {daisies(9)}
            </>
          );
        case 'garden':
          return (
            <>
              {tufts}
              <Fence x={at(0.2)} y={812} n={6} />
              <Fence x={at(0.66)} y={808} n={5} />
              {Array.from({ length: 16 }, (_, i) => (
                <Tulip key={i} x={at(0.08 + i * 0.056)} y={884 + (i % 3) * 22} c={['#f47f9b', '#ffcf4a', '#b79cf2', '#ff9f6e'][i % 4]} />
              ))}
              {daisies(8, ['#ffffff', '#ffd0e0'])}
            </>
          );
        case 'forest': {
          const p = `M${center - 140} ${H + 10} C ${center - 60} 900 ${center + 90} 860 ${center + 30} 790 C ${center - 10} 770 ${center + 20} 755 ${center + 40} 752`;
          return (
            <>
              <path d={`${p} C ${center + 70} 756 ${center + 60} 772 ${center + 70} 792 C ${center + 170} 860 ${center + 70} 920 ${center + 140} ${H + 10}Z`} fill={P.path} />
              {tufts}
              <RoundTree x={at(0.1)} y={812} s={1.05} kind="pine" sway />
              <RoundTree x={at(0.9)} y={818} s={1.1} kind="pine" />
              <RoundTree x={at(0.22)} y={790} s={0.8} kind="tall" />
              <RoundTree x={at(0.78)} y={794} s={0.78} kind="tall" sway />
              {[at(0.3), at(0.68)].map((x, i) => (
                <g key={i} transform={`translate(${x} ${900 + i * 20})`}>
                  <rect x={-4} y={-14} width={8} height={14} rx={3} fill="#fff3df" />
                  <path d="M-14 -12 q14 -18 28 0z" fill="#f47f6b" />
                  <circle cx={-4} cy={-17} r={2.2} fill="#fff" />
                </g>
              ))}
            </>
          );
        }
        case 'riverside': {
          const rv = `M${at(0.1)} ${H + 10} C ${at(0.3)} 900 ${at(0.24)} 830 ${at(0.48)} 790 C ${at(0.6)} 770 ${at(0.7)} 762 ${at(0.78)} 750 L ${at(0.84)} 752 C ${at(0.78)} 774 ${at(0.7)} 800 ${at(0.62)} 830 C ${at(0.5)} 880 ${at(0.56)} 940 ${at(0.52)} ${H + 10}Z`;
          return (
            <>
              <path d={rv} fill={P.waterDeep} />
              <path d={rv} fill={P.water} transform="translate(0 -6)" />
              {[0.26, 0.42, 0.55, 0.36].map((f, i) => (
                <path key={i} d={`M${at(f)} ${930 - i * 40} h${40 - i * 6}`} stroke="#fff" strokeWidth={5} strokeLinecap="round" className="w-shimmer" style={{ animationDelay: `${i * -0.8}s` }} />
              ))}
              {tufts}
              {[at(0.6), at(0.66), at(0.2)].map((x, i) => (
                <g key={i} transform={`translate(${x} ${940 - i * 30})`}>
                  <path d="M0 0 v-46 M8 0 v-56 M-8 0 v-38" stroke="#4f9c3f" strokeWidth={4} strokeLinecap="round" />
                  <ellipse cx={8} cy={-62} rx={4} ry={10} fill="#a5704a" />
                </g>
              ))}
              <ellipse cx={at(0.72)} cy={880} rx={26} ry={12} fill="#c9d3cf" />
              <ellipse cx={at(0.74)} cy={876} rx={20} ry={9} fill="#dfe6e2" />
              {daisies(5)}
            </>
          );
        }
        case 'village':
          return (
            <>
              <path d={`M${center - 220} ${H + 10} C ${center - 120} 880 ${center - 30} 820 ${center} 770 L ${center + 40} 770 C ${center + 30} 820 ${center + 90} 880 ${center + 220} ${H + 10}Z`} fill={P.path} />
              {Array.from({ length: 8 }, (_, i) => (
                <ellipse key={i} cx={center + (i % 2 ? 30 : -24) + (i - 4) * 4} cy={800 + i * 26} rx={14 + i * 1.6} ry={6 + i * 0.6} fill={P.pathEdge} opacity={0.7} />
              ))}
              {tufts}
              <Lantern x={center - 180} y={850} glow={night} />
              <Lantern x={center + 200} y={856} glow={night} />
              <Fence x={at(0.08)} y={830} n={5} />
              <Fence x={at(0.76)} y={834} n={5} />
              {daisies(6, ['#ffffff', '#ffe066'])}
            </>
          );
        case 'orchard':
          return (
            <>
              {tufts}
              {[at(0.14), at(0.84)].map((x, i) => (
                <g key={i} transform={`translate(${x} ${870 + i * 14})`}>
                  <ellipse cx={0} cy={4} rx={46} ry={8} fill="#1f5a2e" opacity={0.12} />
                  <rect x={-40} y={-44} width={80} height={46} rx={18} fill="#f3cf6f" />
                  <path d="M-30 -30 h60 M-32 -14 h64" stroke="#e2b552" strokeWidth={4} strokeLinecap="round" />
                </g>
              ))}
              <RoundTree x={at(0.3)} y={808} s={0.9} kind="fruit" sway />
              <RoundTree x={at(0.7)} y={812} s={0.86} kind="fruit" />
              {daisies(8, ['#ffffff', '#ffe066', '#ff9f7a'])}
            </>
          );
        case 'plot':
          return (
            <>
              {tufts}
              <Fence x={at(0.14)} y={846} n={4} />
              <Fence x={at(0.74)} y={846} n={4} />
              <Lantern x={at(0.3)} y={870} glow={night} />
              <Lantern x={at(0.7)} y={870} glow={night} />
              <g transform={`translate(${at(0.62)} 930)`}>
                <rect x={-4} y={-70} width={8} height={72} rx={3} fill="#8a5a3c" />
                <rect x={-46} y={-78} width={92} height={34} rx={9} fill="#f3d7a8" />
                <path d="M-30 -61 h60" stroke="#c99d67" strokeWidth={4} strokeLinecap="round" />
              </g>
              {daisies(7)}
            </>
          );
        default:
          return (
            <>
              {tufts}
              {daisies(5)}
            </>
          );
      }
    },
  },
  {
    id: 'fore',
    depth: 1.35,
    features: (zone, x0, w, k, _night, P) => {
      void P;
      const at = (f: number) => x0 + w * f;
      const r = rng(k * 13 + 5);
      const deep = _night ? '#1f4a45' : zone === 'forest' ? '#2c8a45' : '#2f9a49';
      const light = _night ? '#28584f' : zone === 'forest' ? '#369a50' : '#3aa955';
      return (
        <>
          <Shrub x={at(0.13)} y={1010} s={2.3 + r() * 0.3} c={deep} c2={light} />
          <Shrub x={at(0.9)} y={1016} s={2.1 + r() * 0.3} c={deep} c2={light} />
          {zone === 'garden' && <Tulip x={at(0.2)} y={968} c="#f47f9b" />}
        </>
      );
    },
  },
];

/* ───────── segments ───────── */
const Segment = memo(function Segment({ layer, k, pass, s, night }: { layer: LayerDef; k: number; pass: Pass; s: number; night: boolean }) {
  const sw = layer.depth * Z;
  const x0 = k * sw;
  const P = night ? PAL_NIGHT : PAL;
  const content = pass === 'back' ? layer.terrain?.(x0, x0 + sw, P) : layer.features?.(zoneAt(k), x0, sw, k, night, P);
  if (!content) return null;
  return (
    <svg
      // features get the landing's ink line (a touch finer so panels in front keep the heavier contour);
      // tiled terrain stays un-inked, or every segment seam would draw a vertical line
      className={pass === 'back' ? 'absolute top-0 h-full overflow-visible' : 'sl-inked sl-inked-fine absolute top-0 h-full overflow-visible'}
      style={{ left: x0 * s, width: sw * s + 1 }}
      viewBox={`${x0} 0 ${sw} ${H}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <PalCtx.Provider value={{ P, night }}>{content}</PalCtx.Provider>
    </svg>
  );
});

function Layer({ layer, cam, w, s, night }: { layer: LayerDef; cam: MotionValue<number>; w: number; s: number; night: boolean }) {
  const sw = layer.depth * Z;
  const half = w / 2 / s;
  const range = (c: number) => [Math.floor((sw * (c + 0.5) - half) / sw) - 1, Math.floor((sw * (c + 0.5) + half) / sw) + 1] as const;
  const [[kMin, kMax], setRange] = useState(() => range(cam.get()));
  useMotionValueEvent(cam, 'change', (c) => {
    const [a, b] = range(c);
    if (a !== kMin || b !== kMax) setRange([a, b]);
  });
  useEffect(() => setRange(range(cam.get())), [w, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = useTransform(cam, (c) => w / 2 - sw * (c + 0.5) * s);
  const ks = [];
  for (let k = kMin; k <= kMax; k++) ks.push(k);
  return (
    <motion.div className="absolute inset-0 will-change-transform" style={{ x }}>
      {ks.map((k) => (
        <Segment key={`b${k}`} layer={layer} k={k} pass="back" s={s} night={night} />
      ))}
      {ks.map((k) => (
        <Segment key={`f${k}`} layer={layer} k={k} pass="front" s={s} night={night} />
      ))}
    </motion.div>
  );
}

/* ───────── sky ───────── */
const SKIES: Record<SkyPhase, string> = {
  morning: 'linear-gradient(180deg, #6fc0ef 0%, #9fd6f4 32%, #f8e6b8 58%, #fff3d4 70%)',
  day: 'linear-gradient(180deg, #6cc4f0 0%, #8fd3f4 30%, #c4e9f6 52%, #eaf7f0 66%)',
  golden: 'linear-gradient(180deg, #78b9ee 0%, #a9d2f0 30%, #f9dfb0 56%, #fff0cf 68%)',
  sunset: 'linear-gradient(180deg, #7a8fd8 0%, #c79ad4 26%, #f7a9a0 46%, #ffc98e 60%, #ffe2b0 70%)',
  night: 'linear-gradient(180deg, #1d2754 0%, #2e3a74 34%, #4b5a96 56%, #7181b4 70%)',
  dawn: 'linear-gradient(180deg, #8cb8ee 0%, #c8c4ec 28%, #ffc9c0 48%, #ffe4b8 62%, #fff4dc 72%)',
};
const TINT: Record<SkyPhase, { c: string; o: number }> = {
  morning: { c: '#ffd9a0', o: 0.1 },
  day: { c: '#ffffff', o: 0 },
  golden: { c: '#ffc070', o: 0.16 },
  sunset: { c: '#ff8f6a', o: 0.24 },
  night: { c: '#3a4a8a', o: 0.22 },
  dawn: { c: '#ffb3a6', o: 0.14 },
};

function Cloud({ w, className, style }: { w: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 260 120" width={w} className={className} style={style} aria-hidden>
      <path d="M30 104 a34 34 0 0 1 10 -66 a46 46 0 0 1 84 -16 a40 40 0 0 1 70 18 a34 34 0 0 1 36 64 z" fill="#e3f1f8" />
      <path d="M30 98 a34 34 0 0 1 10 -66 a46 46 0 0 1 84 -16 a40 40 0 0 1 70 18 a34 34 0 0 1 36 64 z" fill="#fff" />
    </svg>
  );
}

/** Clouds sit near the top; they wrap around so the sky never runs out while panning. */
const CLOUDS = [
  { x: -0.06, y: -0.04, w: 0.24, d: 1 },
  { x: 0.43, y: 0.02, w: 0.2, d: 0.8 },
  { x: 0.93, y: -0.05, w: 0.2, d: 1.1 },
  { x: 0.22, y: 0.15, w: 0.1, d: 0.6 },
  { x: 0.7, y: 0.12, w: 0.12, d: 0.7 },
];

function CloudLayer({ cam, w, h, phase }: { cam: MotionValue<number>; w: number; h: number; phase: SkyPhase }) {
  return (
    <div className="pointer-events-none absolute inset-0" style={{ opacity: phase === 'night' ? 0.18 : 1, transition: 'opacity 1.6s ease' }}>
      {CLOUDS.map((c, i) => (
        <CloudItem key={i} c={c} cam={cam} w={w} h={h} i={i} />
      ))}
    </div>
  );
}
function CloudItem({ c, cam, w, h, i }: { c: (typeof CLOUDS)[number]; cam: MotionValue<number>; w: number; h: number; i: number }) {
  const cw = Math.max(110, Math.min(c.w * w, 0.42 * h));
  const span = w + cw * 2;
  const x = useTransform(cam, (v) => {
    const raw = c.x * w - v * 0.14 * w * c.d + cw;
    return (((raw % span) + span) % span) - cw;
  });
  return (
    <motion.div className="absolute" style={{ x, top: `${c.y * 100}%` }}>
      <div className="w-cloud" style={{ animationDuration: `${38 + i * 9}s`, animationDelay: `${-i * 7}s` }}>
        <Cloud w={cw} />
      </div>
    </motion.div>
  );
}

function Sky({ phase }: { phase: SkyPhase }) {
  return (
    <div className="absolute inset-0" aria-hidden>
      {(Object.keys(SKIES) as SkyPhase[]).map((p) => (
        <div key={p} className="absolute inset-0" style={{ background: SKIES[p], opacity: p === phase ? 1 : 0, transition: 'opacity 1.8s ease' }} />
      ))}
      {/* horizon glow (behind the headings, like the onboarding art) */}
      <div
        className="w-glow absolute left-1/2 top-[50%] h-[70vh] w-[90vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background: `radial-gradient(closest-side, ${phase === 'night' ? 'rgba(180,190,255,.18)' : phase === 'sunset' ? 'rgba(255,214,150,.9)' : 'rgba(255,250,214,.95)'} 0%, rgba(255,250,214,0) 100%)`,
          transition: 'background 1.8s ease',
        }}
      />
      {/* sun / moon */}
      <motion.div
        className="absolute h-[11vh] w-[11vh] rounded-full"
        initial={false}
        animate={
          phase === 'sunset'
            ? { left: '68%', top: '40%', opacity: 1, backgroundColor: '#ffb36b' }
            : phase === 'morning'
              ? { left: '18%', top: '30%', opacity: 1, backgroundColor: '#ffe7a0' }
            : phase === 'dawn'
              ? { left: '46%', top: '40%', opacity: 1, backgroundColor: '#ffd27f' }
              : phase === 'golden'
                ? { left: '72%', top: '22%', opacity: 1, backgroundColor: '#ffe38a' }
                : { left: '74%', top: '60%', opacity: 0, backgroundColor: '#ffe38a' }
        }
        transition={{ duration: 1.8, ease: [0.4, 0, 0.2, 1] }}
        style={{ boxShadow: '0 0 60px 24px rgba(255,225,150,.45)' }}
      />
      <motion.div
        className="absolute right-[12%] h-[8vh] w-[8vh] rounded-full bg-[#fff4cf]"
        initial={false}
        animate={{ top: phase === 'night' ? '9%' : '-15%', opacity: phase === 'night' ? 1 : 0 }}
        transition={{ duration: 1.8, ease: [0.4, 0, 0.2, 1] }}
        style={{ boxShadow: '0 0 50px 16px rgba(255,244,207,.35), inset -10px -6px 0 rgba(230,214,160,.6)' }}
      />
      <div className="absolute inset-x-0 top-0 h-1/2" style={{ opacity: phase === 'night' ? 1 : 0, transition: 'opacity 1.8s ease' }}>
        {Array.from({ length: 46 }, (_, i) => (
          <span key={i} className="w-twinkle absolute rounded-full bg-white" style={{ left: `${(i * 37.7) % 100}%`, top: `${(i * 23.3) % 92}%`, width: i % 5 ? 2 : 3, height: i % 5 ? 2 : 3, animationDelay: `${(i % 9) * -0.5}s` }} />
        ))}
      </div>
    </div>
  );
}

/* ───────── creatures (DOM, screen-space) ───────── */
function Butterfly({ c, className, style }: { c: string; className: string; style?: CSSProperties }) {
  return (
    <div className={cn('absolute', className)} style={style}>
      <svg viewBox="-12 -10 24 20" width={26} height={22} aria-hidden>
        <g className="w-flutter">
          <path d="M0 0 c-6 -8 -12 -4 -9 1 c-4 4 0 8 5 4z" fill={c} />
          <path d="M0 0 c6 -8 12 -4 9 1 c4 4 0 8 -5 4z" fill={c} />
        </g>
        <ellipse cx={0} cy={1} rx={1.1} ry={4} fill="#4a3b35" />
      </svg>
    </div>
  );
}

export function Fireflies() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="w-firefly absolute h-1.5 w-1.5 rounded-full bg-[#fff2a6]"
          style={{ left: `${(i * 41) % 100}%`, top: `${20 + ((i * 29) % 70)}%`, animationDelay: `${(i % 7) * -0.9}s`, boxShadow: '0 0 10px 4px rgba(255,236,140,.55)' }}
        />
      ))}
    </div>
  );
}

/* ───────── the scene ───────── */
export interface WorldSceneProps {
  /** Camera position in zones (fractions allowed). */
  zone: number;
  phase?: SkyPhase;
  /** Fraction of the container height used by the landscape (sky fills the rest). */
  land?: number;
  reduced?: boolean;
  creatures?: boolean;
  className?: string;
  /** Pan duration in seconds per zone travelled. */
  speed?: number;
  onSettle?: () => void;
  /** Screen-space overlays drawn above the landscape but below the light tint. */
  stage?: ReactNode;
  children?: ReactNode;
}

export function WorldScene({ zone, phase = 'day', land = 1, reduced = false, creatures = true, className, speed = 1.7, onSettle, stage, children }: WorldSceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: typeof window === 'undefined' ? 1280 : window.innerWidth, h: typeof window === 'undefined' ? 800 : window.innerHeight });
  const cam = useMotionValue(zone);
  const settle = useRef(onSettle);
  settle.current = onSettle;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const from = cam.get();
    if (reduced || Math.abs(from - zone) < 0.001) {
      cam.set(zone);
      settle.current?.();
      return;
    }
    const dist = Math.abs(from - zone);
    const ctl = animate(cam, zone, { duration: Math.min(3, speed * (0.55 + 0.45 * Math.min(dist, 3))), ease: [0.62, 0, 0.3, 1], onComplete: () => settle.current?.() });
    return () => ctl.stop();
  }, [zone, reduced, speed, cam]);

  const landH = size.h * land;
  const s = landH / H;
  const night = phase === 'night';
  const tint = TINT[phase];
  const horizonPct = (1 - land) * 100 + land * 45;

  return (
    <div ref={ref} className={cn(/\b(fixed|absolute)\b/.test(className ?? '') ? '' : 'relative', 'isolate overflow-clip', className)}>
      <div className="absolute inset-0 -z-10" aria-hidden>
        <Sky phase={phase} />
        <CloudLayer cam={cam} w={size.w} h={size.h} phase={phase} />
        <div className="absolute inset-x-0 bottom-0" style={{ height: landH }}>
          {LAYERS.map((l) => (
            <Layer key={l.id} layer={l} cam={cam} w={size.w} s={s} night={night} />
          ))}
        </div>
        {creatures && !night && !reduced && (
          <div className="w-ambient pointer-events-none absolute inset-x-0 bottom-0" style={{ height: landH * 0.5 }}>
            <Butterfly c="#ff9fc0" className="w-fly-a left-[24%] top-[20%]" />
            <Butterfly c="#ffd76a" className="w-fly-b left-[68%] top-[34%]" style={{ animationDelay: '-4s' }} />
            <Butterfly c="#b9a4ff" className="w-fly-a left-[48%] top-[52%]" style={{ animationDelay: '-9s', animationDuration: '19s' }} />
          </div>
        )}
        {stage}
        {/* time-of-day light over the land (sky keeps its own colours) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: tint.c,
            opacity: tint.o,
            mixBlendMode: 'multiply',
            transition: 'opacity 1.8s ease, background-color 1.8s ease',
            maskImage: `linear-gradient(to bottom, transparent ${horizonPct - 8}%, black ${horizonPct + 6}%)`,
            WebkitMaskImage: `linear-gradient(to bottom, transparent ${horizonPct - 8}%, black ${horizonPct + 6}%)`,
          }}
        />
        {night && creatures && <Fireflies />}
      </div>
      {children}
    </div>
  );
}

/** Convenience: returns true once the camera has stopped at the current zone. */
export function useSettled(zone: number) {
  const [settled, setSettled] = useState(true);
  const prev = useRef(zone);
  useEffect(() => {
    if (prev.current !== zone) {
      setSettled(false);
      prev.current = zone;
    }
  }, [zone]);
  return useMemo(() => ({ settled, onSettle: () => setSettled(true) }), [settled]);
}
