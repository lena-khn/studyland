/**
 * The player's land: a softly raised grassy plot (any shape, built from 2×2
 * blocks) sitting in a wider meadow, with mowing stripes, a soil rim, natural
 * details (tufts, clover, flowers, pebbles), and — in Build Mode — the
 * construction grid and purchasable neighbouring blocks.
 */
import { unlockHours } from '@/game/config';
import { memo, useId, useMemo } from 'react';
import { BLOCK, blockKey, landBounds, ownedBlocks, parseBlockKey, type BlockKey } from './land';
import { HALF_H, HALF_W, iso } from './iso';
import type { HouseLayout } from './types';
import { FaceX, FaceY, Top } from '@/assets/draw';

const GRASS = '#9ccb7f';
const GRASS_ALT = '#94c477';
const GRASS_EDGE = '#73a862';
const SOIL = '#c99a6a';
const SOIL_DARK = '#b0804f';
const RIM = 12;

/** Deterministic hash → [0,1). */
export function hash01(x: number, y: number, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const LandDefs = memo(function LandDefs() {
  return (
    <defs>
      {/* soft mowing stripes (one tile wide) */}
      <pattern id="sl-grass-stripes" width={64} height={64} patternUnits="userSpaceOnUse">
        <rect width={64} height={64} fill={GRASS} />
        <rect width={32} height={64} fill={GRASS_ALT} />
      </pattern>
      {/* hand-placed blade speckles and light patches, layered over the stripes */}
      <pattern id="sl-grass-blades" width={96} height={96} patternUnits="userSpaceOnUse">
        {BLADES.map(([x, y], i) => (
          <path key={i} d={`M${x} ${y} q1.2 -3 0.4 -5.5 M${x + 3} ${y + 1} q0.2 -3 1.6 -4.6`} stroke={i % 3 ? '#b2d996' : '#82b56b'} strokeWidth={1.3} strokeLinecap="round" fill="none" opacity={0.85} />
        ))}
        {PATCHES.map(([x, y], i) => (
          <ellipse key={`l${i}`} cx={x} cy={y} rx={6} ry={4} fill="#c0e0a6" opacity={0.45} />
        ))}
      </pattern>
      <radialGradient id="sl-meadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#bcdca2" stopOpacity={0.6} />
        <stop offset="62%" stopColor="#c8e2b0" stopOpacity={0.35} />
        <stop offset="100%" stopColor="#d8ecc6" stopOpacity={0} />
      </radialGradient>
      <pattern id="sl-build-grid" width={32} height={32} patternUnits="userSpaceOnUse">
        <rect width={32} height={32} fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={1} />
        <circle cx={0} cy={0} r={1.6} fill="#ffffff" opacity={0.9} />
      </pattern>
    </defs>
  );
});

/** Meadow + decorative scenery around the plot (drawn first, below everything). */
export const Meadow = memo(function Meadow({ house, scenery = true }: { house: Pick<HouseLayout, 'land' | 'plots'>; scenery?: boolean }) {
  const b = landBounds(house);
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const span = Math.max(b.x1 - b.x0, b.y1 - b.y0) + 10;
  const [sx, sy] = iso(cx, cy, -RIM);
  const trees = useMemo(() => {
    if (!scenery) return [];
    const out: Array<{ x: number; y: number; kind: number; s: number }> = [];
    const ring = 3.5;
    const pts: Array<[number, number]> = [
      [b.x0 - ring, b.y0 + 1],
      [b.x0 + 1, b.y0 - ring],
      [b.x1 - 1, b.y0 - ring - 0.5],
      [b.x1 + ring - 1, b.y0 + 2],
      [b.x0 - ring - 0.5, b.y1 - 2],
      [b.x0 - 2, b.y0 - 2.5],
      [b.x1 + 1.5, b.y0 - 1.5],
    ];
    pts.forEach(([x, y], i) => out.push({ x, y, kind: i % 3, s: 0.85 + hash01(i, 3) * 0.35 }));
    return out;
  }, [b.x0, b.x1, b.y0, b.y1, scenery]);
  return (
    <g pointerEvents="none">
      {scenery && <ellipse cx={sx} cy={sy} rx={span * HALF_W * 1.05} ry={span * HALF_H * 1.05} fill="url(#sl-meadow)" />}
      {trees.map((t, i) => (
        <g key={i} className="sl-islet" style={{ animationDelay: `${-i * 1.7}s`, animationDuration: `${6.5 + (i % 3)}s` }}>
          <SceneryTree x={t.x} y={t.y} kind={t.kind} s={t.s} />
        </g>
      ))}
    </g>
  );
});

/** A tiny floating grass islet (soil underside, rounded grass lip) that scenery stands on. */
function Islet({ w = 26 }: { w?: number }) {
  const h = w / 2;
  return (
    <g>
      <path d={`M${-w} 0 L0 ${h} L${w} 0 L${w * 0.55} ${h + 9} Q0 ${h + 22} ${-w * 0.55} ${h + 9} Z`} fill="#c08955" />
      <path d={`M0 ${h} L${w} 0 L${w * 0.55} ${h + 9} Q${w * 0.2} ${h + 17} 0 ${h + 17} Z`} fill="#a9744a" />
      <path d={`M${-w * 0.3} ${h + 8} q4 3 8 1 M${w * 0.2} ${h + 6} q3 2 6 0`} stroke="#8a5a3c" strokeOpacity={0.5} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <path d={`M${-w} 0 L0 ${-h} L${w} 0 L0 ${h} Z`} fill="#8fd176" />
      <path d={`M${-w} 0 L0 ${h} L${w} 0 v3 L0 ${h + 3} L${-w} 3 Z`} fill="#6fbf5e" />
      <path d={`M${-w * 0.5} ${-h * 0.35} L0 ${-h * 0.8}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />
      <path d={`M${w * 0.35} ${h * 0.05} q0.8 -3 0 -5 M${w * 0.42} ${h * 0.1} q0.6 -2.6 1.8 -4`} stroke="#5aaa4c" strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  );
}

function SceneryTree({ x, y, kind, s }: { x: number; y: number; kind: number; s: number }) {
  const [sx, sy] = iso(x, y, -RIM);
  if (kind === 2)
    return (
      <g transform={`translate(${sx} ${sy}) scale(${s})`} opacity={0.95}>
        <Islet w={26} />
        <ellipse cx={0} cy={2} rx={18} ry={6} fill="#2f4a3a" opacity={0.12} />
        <circle cx={-10} cy={-8} r={11} fill="#4fae55" />
        <circle cx={8} cy={-10} r={13} fill="#62bd62" />
        <circle cx={-2} cy={-16} r={9} fill="#9ad987" />
        <circle cx={-6} cy={-18} r={3} fill="#fff" opacity={0.35} />
        <circle cx={10} cy={-6} r={2.2} fill="#ff9fc0" />
        <circle cx={-12} cy={-4} r={2} fill="#ffe066" />
      </g>
    );
  const light = kind === 0 ? '#6cc666' : '#62bd74';
  const dark = kind === 0 ? '#45a54f' : '#3f9a60';
  return (
    <g transform={`translate(${sx} ${sy}) scale(${s})`}>
      <Islet w={24} />
      <ellipse cx={0} cy={2} rx={14} ry={5} fill="#2f4a3a" opacity={0.14} />
      <path d="M-4 2 C -3 -12 -4 -22 -2 -30 h4 C 4 -22 3 -12 4 2Z" fill="#8a5a3c" />
      <path d="M-1 -18 L-9 -27 M1 -22 L8 -31" stroke="#8a5a3c" strokeWidth={2.4} strokeLinecap="round" />
      <g className="anim-sway" style={{ animationDuration: `${5 + kind}s` }}>
        <circle cx={-12} cy={-38} r={15} fill={dark} />
        <circle cx={12} cy={-40} r={16} fill={dark} />
        <circle cx={0} cy={-55} r={19} fill={light} />
        <circle cx={-4} cy={-62} r={9} fill="#fff" opacity={0.18} />
        {kind === 0 && (
          <>
            <circle cx={-8} cy={-40} r={2.6} fill="#ff7d7d" />
            <circle cx={10} cy={-50} r={2.6} fill="#ff7d7d" />
          </>
        )}
      </g>
    </g>
  );
}

const BLADES = [
  [8, 12], [30, 6], [52, 20], [78, 10], [16, 40], [44, 46], [70, 36], [88, 58], [10, 70], [36, 78], [60, 66], [82, 86], [24, 92], [56, 90],
];
const PATCHES = [
  [22, 24], [66, 52], [40, 62], [86, 26],
];
const hashNum = (a: number, b: number) => hash01(a, b, 9);
/** Rounded grass lip hanging over the soil rim (in face space, width w). */
function lipPath(w: number) {
  let d = `M0 0 H${w} V3`;
  const n = Math.round(w / 8);
  for (let i = n; i > 0; i--) {
    const x0 = (i / n) * w;
    const x1 = ((i - 1) / n) * w;
    d += ` Q${(x0 + x1) / 2} ${i % 2 ? 7.5 : 6} ${x1} 3`;
  }
  return `${d}Z`;
}

/**
 * The underside of the floating plot (screen space, below the rim): a moss-fringed topsoil
 * band, warm soil strata, then cooler rock narrowing to a craggy tip, with roots and a few
 * stones hanging beneath. Lit from the upper left; the right face falls into shade.
 */
function IslandBelly({ house }: { house: Pick<HouseLayout, 'land' | 'plots'> }) {
  const clip = useId();
  const b = landBounds(house);
  const [lx, ly] = iso(b.x0, b.y1, -RIM);
  const [bx, by] = iso(b.x1, b.y1, -RIM);
  const [rx, ry] = iso(b.x1, b.y0, -RIM);
  const span = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const depth = Math.min(120, 46 + span * 4.5);
  const ax = bx + (rx - lx) * 0.02;
  const ay = by + depth;
  const wl = bx - lx;
  const wr = rx - bx;
  // a lumpy outline: shoulders under each rim corner, a few bulges, a craggy tip
  const outline = [
    `M${lx} ${ly}`,
    `C${lx + wl * 0.02} ${ly + depth * 0.22} ${lx + wl * 0.14} ${ly + depth * 0.34} ${lx + wl * 0.24} ${ly + depth * 0.4}`,
    `S${lx + wl * 0.42} ${ly + depth * 0.62} ${ax - wl * 0.3} ${ay - depth * 0.18}`,
    `S${ax - wl * 0.12} ${ay - depth * 0.02} ${ax - 7} ${ay + 4}`,
    `L${ax - 2} ${ay + 14} L${ax + 4} ${ay + 5}`,
    `C${ax + wr * 0.14} ${ay - depth * 0.06} ${ax + wr * 0.3} ${ay - depth * 0.2} ${ax + wr * 0.46} ${ay - depth * 0.3}`,
    `S${rx - wr * 0.12} ${ry + depth * 0.36} ${rx - wr * 0.04} ${ry + depth * 0.2}`,
    `C${rx} ${ry + depth * 0.1} ${rx} ${ry + 4} ${rx} ${ry}`,
    `L${bx} ${by} Z`,
  ].join(' ');
  // the shaded right half (from the front corner down to the tip)
  const shade = `M${bx} ${by} L${rx} ${ry} L${rx} ${ay + 30} L${ax + 2} ${ay + 30} L${ax + 1} ${by + depth * 0.3} Z`;
  // strata follow the rim, sagging towards the tip
  const band = (t: number) => {
    const yl = ly + depth * t * 0.62;
    const yr = ry + depth * t * 0.62;
    const yb = by + depth * t;
    return `M${lx - 4} ${yl} Q${(lx + bx) / 2} ${(yl + yb) / 2 + depth * 0.05} ${bx} ${yb} Q${(rx + bx) / 2} ${(yr + yb) / 2 + depth * 0.05} ${rx + 4} ${yr}`;
  };
  const bandFill = (t0: number) => `${band(t0)} L${rx + 4} ${ay + 40} L${lx - 4} ${ay + 40} Z`;
  // moss drips hanging from the rim, deterministic
  const drips = useMemo(() => {
    const out: Array<{ x: number; y: number; h: number }> = [];
    const n = Math.max(6, Math.round((rx - lx) / 22));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const onLeft = t < wl / (rx - lx);
      const x = lx + (rx - lx) * t;
      const y = onLeft ? ly + (by - ly) * ((x - lx) / wl) : by + (ry - by) * ((x - bx) / wr);
      out.push({ x, y, h: 4 + hash01(i, 7, 3) * 9 });
    }
    return out;
  }, [lx, ly, bx, by, rx, ry, wl, wr]);
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clip}>
          <path d={outline} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <path d={outline} fill="#a87749" />
        {/* deeper soil, then cool rock towards the tip */}
        <path d={bandFill(0.34)} fill="#946640" />
        <path d={bandFill(0.62)} fill="#8b7d70" />
        <path d={bandFill(0.84)} fill="#7c6f64" />
        {/* light from the upper left; the right face falls into shade */}
        <path d={shade} fill="#3d2a1c" opacity={0.26} />
        {/* ambient occlusion right under the grass rim */}
        <path d={band(0.06)} stroke="#4a3122" strokeOpacity={0.3} strokeWidth={7} fill="none" />
        <path d={band(0.34)} stroke="#6b4628" strokeOpacity={0.35} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d={band(0.62)} stroke="#5d5249" strokeOpacity={0.35} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        {/* embedded pebbles and a couple of rock facets */}
        {[0.2, 0.42, 0.66, 0.84].map((t, i) => (
          <ellipse key={i} cx={lx + wl * (0.18 + t * 0.72)} cy={ly + (by - ly) * (0.18 + t * 0.72) + depth * (0.2 + (i % 2) * 0.16)} rx={4.2 - i * 0.5} ry={2.5 - i * 0.25} fill="#d9b88c" opacity={0.75} />
        ))}
        <path d={`M${ax - wl * 0.2} ${ay - depth * 0.16} l${wl * 0.08} ${-depth * 0.08} l${wl * 0.07} ${depth * 0.1} Z`} fill="#a39588" opacity={0.7} />
        <path d={`M${ax + wr * 0.12} ${ay - depth * 0.12} l${wr * 0.07} ${-depth * 0.06} l${wr * 0.04} ${depth * 0.09} Z`} fill="#6b6057" opacity={0.6} />
      </g>
      {/* a soft lit edge along the left silhouette */}
      <path d={`M${lx + 2} ${ly + 3} C${lx + wl * 0.04} ${ly + depth * 0.24} ${lx + wl * 0.14} ${ly + depth * 0.36} ${lx + wl * 0.24} ${ly + depth * 0.42}`} stroke="#e0b989" strokeOpacity={0.55} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {/* moss fringe */}
      {drips.map((d, i) => (
        <path key={i} d={`M${d.x - 5} ${d.y + 1} q2 ${d.h} 5 ${d.h} q3 0 5 ${-d.h} Z`} fill={i % 3 ? '#6f9e5c' : '#5f8c50'} />
      ))}
      {/* roots */}
      <path d={`M${ax - wl * 0.16} ${ay - depth * 0.2} q-4 12 1 20 q4 7 -2 14`} stroke="#5d3e26" strokeOpacity={0.7} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <path d={`M${ax + wr * 0.22} ${ay - depth * 0.24} q5 10 1 18`} stroke="#5d3e26" strokeOpacity={0.6} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <path d={`M${lx + wl * 0.34} ${ly + depth * 0.5} q-3 8 0 13`} stroke="#5d3e26" strokeOpacity={0.5} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      {/* stones drifting beneath, as if they crumbled off long ago */}
      <g className="sl-islet" style={{ animationDuration: '7.5s' }}>
        <path d={`M${ax - 10} ${ay + 30} l6 -5 l7 2 l1 6 l-7 4 Z`} fill="#857769" />
        <path d={`M${ax - 4} ${ay + 25} l7 2 l1 6 l-7 4 Z`} fill="#6a5e54" opacity={0.7} />
      </g>
      <g className="sl-islet" style={{ animationDuration: '9s', animationDelay: '-3s' }}>
        <path d={`M${ax + wr * 0.3} ${ay + 12} l4 -3 l4 1 l1 4 l-5 3 Z`} fill="#8f8172" />
      </g>
    </g>
  );
}

/** The raised grass plot itself. */
export const LandPlot = memo(function LandPlot({ house, fresh = [] }: { house: Pick<HouseLayout, 'land' | 'plots'>; fresh?: BlockKey[] }) {
  const blocks = ownedBlocks(house);
  const set = new Set(blocks);
  const freshSet = new Set(fresh);
  const parsed = blocks.map(parseBlockKey);
  // painter's order for side faces: back to front
  const sorted = [...parsed].sort((a, b) => a.bx + a.by - (b.bx + b.by));
  const S = BLOCK * 32;
  // boundary segments in Top space (for the soft outline)
  const edges: string[] = [];
  const backEdges: string[] = [];
  for (const { bx, by } of parsed) {
    const x = bx * S;
    const y = by * S;
    if (!set.has(blockKey(bx, by - 1))) backEdges.push(`M${x} ${y}h${S}`);
    if (!set.has(blockKey(bx - 1, by))) backEdges.push(`M${x} ${y}v${S}`);
    if (!set.has(blockKey(bx, by - 1))) edges.push(`M${x} ${y}h${S}`);
    if (!set.has(blockKey(bx, by + 1))) edges.push(`M${x} ${y + S}h${S}`);
    if (!set.has(blockKey(bx - 1, by))) edges.push(`M${x} ${y}v${S}`);
    if (!set.has(blockKey(bx + 1, by))) edges.push(`M${x + S} ${y}v${S}`);
  }
  return (
    <g pointerEvents="none">
      <IslandBelly house={house} />
      {/* soil rim on exposed front faces */}
      {sorted.map(({ bx, by }) => {
        const k = blockKey(bx, by);
        const cls = freshSet.has(k) ? 'anim-grow' : undefined;
        return (
          <g key={`s${k}`} className={cls}>
            {!set.has(blockKey(bx, by + 1)) && (
              <FaceY x={bx * BLOCK} y={(by + 1) * BLOCK} z={0}>
                <rect width={S} height={RIM} rx={2} fill={SOIL} />
                <rect y={RIM - 3.5} width={S} height={3.5} fill={SOIL_DARK} opacity={0.55} />
                <ellipse cx={14 + hashNum(bx, by) * 30} cy={8.4} rx={2.4} ry={1.4} fill="#efd2a8" />
                <ellipse cx={46} cy={7.2} rx={1.6} ry={1} fill="#b98250" />
                <path d={lipPath(S)} fill={GRASS_EDGE} />
              </FaceY>
            )}
            {!set.has(blockKey(bx + 1, by)) && (
              <FaceX x={(bx + 1) * BLOCK} y={(by + 1) * BLOCK} z={0}>
                <rect width={S} height={RIM} rx={2} fill={SOIL_DARK} />
                <rect y={RIM - 3.5} width={S} height={3.5} fill="#a9743f" opacity={0.6} />
                <ellipse cx={20 + hashNum(by, bx) * 26} cy={8} rx={2.2} ry={1.3} fill="#d9b080" />
                <path d={lipPath(S)} fill="#62995a" />
              </FaceX>
            )}
          </g>
        );
      })}
      <Top x={0} y={0} z={0}>
        {parsed.map(({ bx, by }) => {
          const k = blockKey(bx, by);
          return (
            <g key={k} className={freshSet.has(k) ? 'anim-grow' : undefined}>
              <rect x={bx * S - 0.4} y={by * S - 0.4} width={S + 0.8} height={S + 0.8} fill="url(#sl-grass-stripes)" />
              <rect x={bx * S - 0.4} y={by * S - 0.4} width={S + 0.8} height={S + 0.8} fill="url(#sl-grass-blades)" />
            </g>
          );
        })}
        {/* sunlit back edges, soft shade along every edge */}
        <path d={backEdges.join('')} stroke="#d2ebb8" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.65} />
        <path d={edges.join('')} stroke={GRASS_EDGE} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.45} />
      </Top>
      {fresh.map((k) => {
        const { bx, by } = parseBlockKey(k);
        const [sx, sy] = iso(bx * BLOCK + 1, by * BLOCK + 1, 0);
        return (
          <g key={`f${k}`} transform={`translate(${sx} ${sy})`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <path
                key={i}
                d="M0 -5 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z"
                fill={i % 2 ? '#fff6a8' : '#ffffff'}
                className="anim-sparkle"
                style={{ animationDelay: `${0.15 + i * 0.12}s` }}
                transform={`translate(${Math.cos(i * 1.3) * 20} ${Math.sin(i * 1.3) * 10 - 6})`}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
});

/** Grass tufts, clover, flowers and pebbles on owned tiles with nothing built on them. */
export const GroundDetails = memo(function GroundDetails({ house, occupied }: { house: Pick<HouseLayout, 'land' | 'plots'>; occupied: Set<string> }) {
  const items: JSX.Element[] = [];
  for (const k of ownedBlocks(house)) {
    const { bx, by } = parseBlockKey(k);
    for (let i = 0; i < BLOCK; i++)
      for (let j = 0; j < BLOCK; j++) {
        const x = bx * BLOCK + i;
        const y = by * BLOCK + j;
        if (occupied.has(`${x},${y}`)) continue;
        const r = hash01(x, y);
        const ox = 0.25 + hash01(x, y, 1) * 0.5;
        const oy = 0.25 + hash01(x, y, 2) * 0.5;
        const [sx, sy] = iso(x + ox, y + oy, 0);
        if (r < 0.32) {
          items.push(
            <g key={`t${x},${y}`} transform={`translate(${sx} ${sy})`}>
              <path d="M-4 0 q-1 -5 1 -8 q1 4 1.6 8z" fill="#6cbf5f" />
              <path d="M-1 0 q0 -7 2.4 -10 q0.6 5 0.4 10z" fill="#7fcd68" />
              <path d="M2 0 q1.4 -4 4 -6 q-0.6 3 -1.4 6z" fill="#6cbf5f" />
            </g>,
          );
        } else if (r < 0.44) {
          const c = ['#ffffff', '#ff9fc0', '#ffe066', '#c7a6ff'][Math.floor(hash01(x, y, 3) * 4)];
          items.push(
            <g key={`f${x},${y}`} transform={`translate(${sx} ${sy})`}>
              <g className={r < 0.38 ? 'anim-sway' : undefined} style={{ animationDelay: `${hash01(x, y, 4) * 3}s` }}>
                <path d="M0 0 v-7" stroke="#5aa851" strokeWidth={1.3} strokeLinecap="round" />
                <path d="M0 -3 q-3.4 -0.6 -4 -3 q3 0 4 2" fill="#6cbf5f" />
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse key={a} cx={0} cy={-10.4} rx={1.5} ry={2.2} fill={c} transform={`rotate(${a} 0 -8)`} />
                ))}
                <circle cx={0} cy={-8} r={1.3} fill="#ffcf4a" />
              </g>
            </g>,
          );
        } else if (r < 0.5) {
          items.push(
            <g key={`c${x},${y}`} transform={`translate(${sx} ${sy})`}>
              <ellipse cx={-2} cy={0} rx={2.4} ry={1.3} fill="#7cc56b" />
              <ellipse cx={2} cy={0} rx={2.4} ry={1.3} fill="#7cc56b" />
              <ellipse cx={0} cy={-1.3} rx={2.4} ry={1.3} fill="#86cf75" />
            </g>,
          );
        } else if (r < 0.54) {
          items.push(
            hash01(x, y, 5) < 0.5 ? (
              <g key={`p${x},${y}`}>
                <ellipse cx={sx} cy={sy + 0.6} rx={3} ry={1.4} fill="#5aa851" opacity={0.35} />
                <ellipse cx={sx} cy={sy} rx={2.6} ry={1.6} fill="#f1ece2" />
                <ellipse cx={sx - 0.6} cy={sy - 0.5} rx={1.1} ry={0.6} fill="#fff" />
              </g>
            ) : (
              <g key={`m${x},${y}`} transform={`translate(${sx} ${sy})`}>
                <rect x={-1.1} y={-3.4} width={2.2} height={3.4} rx={1} fill="#fff6e6" />
                <path d="M-3.6 -3 q3.6 -5 7.2 0z" fill="#f47f6b" />
                <circle cx={-1} cy={-4.4} r={0.7} fill="#fff" />
              </g>
            ),
          );
        }
      }
  }
  return <g pointerEvents="none">{items}</g>;
});

/** Build Mode grid over owned land only. */
export const BuildGrid = memo(function BuildGrid({ house }: { house: Pick<HouseLayout, 'land' | 'plots'> }) {
  const S = BLOCK * 32;
  return (
    <g pointerEvents="none" opacity={0.85}>
      <Top x={0} y={0} z={0.3}>
        {ownedBlocks(house).map((k) => {
          const { bx, by } = parseBlockKey(k);
          return <rect key={k} x={bx * S} y={by * S} width={S} height={S} fill="url(#sl-build-grid)" />;
        })}
      </Top>
    </g>
  );
});

export interface ExpansionOverlay {
  candidates: BlockKey[];
  locked: BlockKey[];
  /** unlock step of the next land tier (shown as hours studied) */
  lockedLevel?: number;
  selected: BlockKey[];
  nextPrice: number;
  hover?: BlockKey | null;
}

/** Purchasable neighbouring blocks: dashed outline, lock and price; selection shows a grass preview. */
export function ExpansionLayer({ o, z = -RIM + 0.5 }: { o: ExpansionOverlay; z?: number }) {
  const S = BLOCK * 32;
  const sel = new Set(o.selected);
  return (
    <g pointerEvents="none">
      <Top x={0} y={0} z={z}>
        {o.locked.map((k) => {
          const { bx, by } = parseBlockKey(k);
          return <rect key={`l${k}`} x={bx * S + 3} y={by * S + 3} width={S - 6} height={S - 6} rx={8} fill="#ffffff" fillOpacity={0.12} stroke="#ffffff" strokeOpacity={0.55} strokeDasharray="3 5" strokeWidth={1.4} />;
        })}
        {o.candidates.map((k) => {
          const { bx, by } = parseBlockKey(k);
          const on = sel.has(k);
          const hov = o.hover === k;
          return (
            <rect
              key={`c${k}`}
              x={bx * S + 3}
              y={by * S + 3}
              width={S - 6}
              height={S - 6}
              rx={8}
              fill={on ? GRASS : '#ffffff'}
              fillOpacity={on ? 0.9 : hov ? 0.45 : 0.28}
              stroke={on ? '#357f58' : '#ffffff'}
              strokeWidth={on ? 2.2 : 1.8}
              strokeDasharray={on ? undefined : '6 5'}
            />
          );
        })}
      </Top>
      {o.candidates.map((k) => {
        const { bx, by } = parseBlockKey(k);
        const [sx, sy] = iso(bx * BLOCK + 1, by * BLOCK + 1, z - 0.5);
        const on = sel.has(k);
        return (
          <g key={`p${k}`} transform={`translate(${sx} ${sy - 4})`} className={on ? 'anim-pop' : undefined}>
            <rect x={-19} y={-9} width={38} height={18} rx={9} fill={on ? '#357f58' : '#ffffff'} stroke="#2f4a3a" strokeOpacity={0.25} />
            {on ? (
              <path d="M-5 0 l3.4 3.4 6.6 -6.8" stroke="#fff" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <>
                <g transform="translate(-11 0)">
                  <rect x={-3.6} y={-1.6} width={7.2} height={5.6} rx={1.4} fill="#f2bd4b" stroke="#8a6420" strokeWidth={0.8} />
                  <path d="M-2.2 -1.6 v-1.6 a2.2 2.2 0 0 1 4.4 0 v1.6" stroke="#8a6420" strokeWidth={1.1} fill="none" />
                </g>
                <text x={4} y={3.6} textAnchor="middle" fontSize={10} fontWeight={900} fill="#39473e" fontFamily="Figtree Variable, sans-serif">
                  {o.nextPrice}
                </text>
              </>
            )}
          </g>
        );
      })}
      {o.locked.slice(0, 40).map((k) => {
        const { bx, by } = parseBlockKey(k);
        const [sx, sy] = iso(bx * BLOCK + 1, by * BLOCK + 1, z - 0.5);
        return (
          <g key={`ll${k}`} transform={`translate(${sx} ${sy - 2})`} opacity={0.85}>
            <rect x={-17} y={-8} width={34} height={16} rx={8} fill="#ffffff" fillOpacity={0.75} />
            <text x={0} y={3.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#6b786f" fontFamily="Figtree Variable, sans-serif">
              {o.lockedLevel ? `${unlockHours(o.lockedLevel)} h` : 'Locked'}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Fluttering butterflies above the plot (hidden during focus via .sl-ambient). */
export const LandCreatures = memo(function LandCreatures({ house }: { house: Pick<HouseLayout, 'land' | 'plots'> }) {
  const b = landBounds(house);
  const [ax, ay] = iso(b.x0 + 1, b.y1 - 1.5, 40);
  const [cx, cy] = iso(b.x1 - 1.5, b.y0 + 1, 55);
  return (
    <g className="sl-ambient sl-butterflies" pointerEvents="none">
      <g className="anim-fly-a">
        <Fly x={ax} y={ay} c="#ff9fc0" />
      </g>
      <g className="anim-fly-b" style={{ animationDelay: '-4s' }}>
        <Fly x={cx} y={cy} c="#ffd76a" />
      </g>
    </g>
  );
});

function Fly({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="anim-flutter">
        <path d="M0 0 c-5 -6 -9 -3 -7 1 c-3 3 0 6 4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
        <path d="M0 0 c5 -6 9 -3 7 1 c3 3 0 6 -4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
      </g>
      <ellipse cx={0} cy={1} rx={0.9} ry={3} fill="#39473e" opacity={0.8} />
    </g>
  );
}
