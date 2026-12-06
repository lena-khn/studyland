/**
 * The illustrated StudyLand town, as one SVG <g>. Split into memoised layers so
 * panning, zooming and walking never re-render the scenery:
 *   GroundLayer  – flat land, roads, water, sand, plots (never changes)
 *   ObjectLayer  – depth-sorted buildings, residents' homes, trees, props and NPC townsfolk
 *   players      – real people online (rendered by TownPage, see Players.tsx)
 *   lighting     – time-of-day light sources (lighting.tsx)
 *   LabelLayer   – signs and name tags, always on top
 * Ambient life (NPC walkers, ducks, butterflies, the train, shimmer) is pure CSS animation.
 */
import { memo, useMemo, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Box, FaceX, Top, iso, shade } from '@/assets/draw';
import { MaterialDefs } from '@/assets/structure';
import { HouseScene } from '@/engine/HouseScene';
import type { HouseLayout } from '@/engine/types';
import { AVENUES, BEACH_Y, CREEK_X, NEIGHBORHOODS, PLOTS, PLOT_SIZE, RAIL_X, SEA_Y, TOWN_D, TOWN_W, tileKind } from '@/game/town';
import { JUNCTIONS, ROADS, roadClearance, screenPath, topPath, type Road } from './roads';
import {
  Boat,
  Bridge,
  Building,
  Bush,
  ButterflyFlock,
  Cottage,
  Court,
  Duck,
  FlowerPatch,
  Fountain,
  Gazebo,
  Lighthouse,
  Mailbox,
  ParkBench,
  Playground,
  PlotGround,
  PlotHedge,
  PlotSign,
  Pond,
  SandCastle,
  StreetLight,
  Train,
  Tree,
  Umbrella,
} from './art';
import { depthSort, seeded, type DepthItem } from './depth';
import { FaceSprite, Sprite, hasSprite, type SpriteName } from '@/assets/sprites';
import { BEACH, BUILDINGS, IDLERS, LANDMARKS, PARK, SCENERY, STREET_LIGHTS, WALKERS, buildingBounds } from './layout';
import { Villager } from './villagers';
import { cn } from '@/lib/utils';
import type { DayPhase } from '@/world/daynight';

/** World bounds in screen units (for the SVG viewBox and camera clamping). */
export const TOWN_VIEWBOX = { x: -TOWN_D * 32 - 60, y: -170, w: (TOWN_W + TOWN_D) * 32 + 120, h: (TOWN_W + TOWN_D) * 16 + 230 };

/** Plot homes: six distinct architectures (rendered sprites, see tools/sprites). */
const HOME_SPRITES: SpriteName[] = ['home/cottage-rose', 'home/twostory-sky', 'home/cottage-peach', 'home/victorian-lilac', 'home/cabin-sage', 'home/garden-butter'];

const COTTAGE_COLORS = [
  { wall: '#fff1dc', roof: '#f7a7bf' },
  { wall: '#e9f5ff', roof: '#8eaad0' },
  { wall: '#fff6d6', roof: '#e5896f' },
  { wall: '#f1e9ff', roof: '#b9a2e3' },
  { wall: '#effbea', roof: '#79c99e' },
];

const activate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};

/* ───────── ground ───────── */
const rndGround = seeded(20261206);
/** Soft patches of lighter / deeper grass so the land never reads as one flat colour. */
const GRASS_PATCHES = Array.from({ length: 70 }, () => ({
  x: rndGround() * TOWN_W,
  y: rndGround() * (BEACH_Y - 0.5),
  rx: 1.2 + rndGround() * 2.4,
  ry: 0.9 + rndGround() * 1.6,
  c: ['#a8e38b', '#94d577', '#b3e799', '#8ccd70'][Math.floor(rndGround() * 4)],
  o: 0.35 + rndGround() * 0.3,
}));
/** Wildflower meadows (kept off roads, water and rails). */
const MEADOWS = Array.from({ length: 26 }, () => ({ x: 0.6 + rndGround() * (TOWN_W - 1.2), y: 0.6 + rndGround() * (BEACH_Y - 1.6), r: 0.7 + rndGround() * 0.7, seed: rndGround() })).filter(
  (m) => roadClearance(m.x, m.y) > m.r * 0.6 && tileKind(Math.floor(m.x), Math.floor(m.y)) !== 'water' && Math.abs(m.x - RAIL_X - 0.5) > 1.2,
);
/** Gentle grassy mounds in the quiet corners: [x, y, rx, ry]. */
const MOUNDS: Array<[number, number, number, number]> = [
  [2.6, 1.6, 2.3, 1.5],
  [36.2, 2.2, 1.8, 1.3],
  [1.6, 23.6, 1.6, 1.1],
  [35.8, 23.2, 1.9, 1.2],
  [17.2, 1.0, 1.6, 0.8],
];
/** The creek meanders inside its channel (CREEK_X … CREEK_X + 2), so walkability is unchanged. */
const bankL = (y: number) => CREEK_X + 0.2 * (1 + Math.sin(y * 0.55));
const bankR = (y: number) => CREEK_X + 2 - 0.2 * (1 + Math.sin(y * 0.55 + 2.1));
const CREEK_YS = Array.from({ length: SEA_Y * 2 + 1 }, (_, i) => i / 2);
const bankPath = (off: number) => {
  const left = CREEK_YS.map((y) => `${((bankL(y) - off) * 32).toFixed(1)},${(y * 32).toFixed(1)}`);
  const right = [...CREEK_YS].reverse().map((y) => `${((bankR(y) + off) * 32).toFixed(1)},${(y * 32).toFixed(1)}`);
  return `M${left.join(' L')} L${right.join(' L')} Z`;
};
const creekMid = `M${CREEK_YS.map((y) => `${(((bankL(y) + bankR(y)) / 2 + 0.1) * 32).toFixed(1)},${(y * 32).toFixed(1)}`).join(' L')}`;
const SHORE_EDGE = `M0 ${(BEACH_Y * 32 - 6).toFixed(1)} ${Array.from({ length: TOWN_W }, (_, i) => `q16 ${i % 2 ? 7 : -7} 32 0`).join(' ')}`;
const SHORE = `${SHORE_EDGE} V${SEA_Y * 32} H0 Z`;

function RoadStroke({ road }: { road: Road }) {
  const d = topPath(road.pts);
  const w = road.width * 32;
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  if (road.kind === 'road')
    return (
      <g>
        <path d={d} stroke="#7cc66a" strokeOpacity={0.35} strokeWidth={w + 9} {...line} />
        <path d={d} stroke="#e2d1b5" strokeWidth={w + 5} {...line} />
        <path d={d} stroke="url(#tw-cobble)" strokeWidth={w} {...line} />
      </g>
    );
  if (road.kind === 'lane')
    return (
      <g>
        <path d={d} stroke="#86cf6c" strokeOpacity={0.4} strokeWidth={w + 6} {...line} />
        <path d={d} stroke="#e6d6bd" strokeWidth={w + 2} {...line} />
        <path d={d} stroke="url(#tw-gravel)" strokeWidth={w} {...line} />
      </g>
    );
  if (road.kind === 'footpath')
    return (
      <g>
        <path d={d} stroke="#b9dc98" strokeOpacity={0.8} strokeWidth={w + 2} {...line} />
        <path d={d} stroke="#efe4d2" strokeWidth={w * 0.75} strokeDasharray="1 11" {...line} />
      </g>
    );
  return (
    <g>
      <path d={d} stroke="#c99a6c" strokeWidth={w + 2} fill="none" />
      <path d={d} stroke="#e3bd8f" strokeWidth={w} fill="none" />
      <path d={d} stroke="#b98458" strokeWidth={w} strokeDasharray="1.2 4.6" fill="none" />
    </g>
  );
}

const GroundLayer = memo(function GroundLayer() {
  const W = TOWN_W;
  return (
    <g>
      <defs>
        <pattern id="tw-grass" width={48} height={48} patternUnits="userSpaceOnUse">
          <rect width={48} height={48} fill="#9ddc7f" />
          <path d="M8 18 l1.6 -4 l1.6 4 M30 40 l1.6 -4 l1.6 4 M38 12 l1.2 -3 l1.2 3" stroke="#83c96c" strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <circle cx={22} cy={8} r={1.2} fill="#b6e79c" />
          <circle cx={6} cy={36} r={1} fill="#b6e79c" />
        </pattern>
        <pattern id="tw-cobble" width={16} height={16} patternUnits="userSpaceOnUse">
          <rect width={16} height={16} fill="#eadbc3" />
          <rect x={0.8} y={0.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
          <rect x={8.6} y={0.8} width={6.6} height={6.4} rx={2.2} fill="#f3e7d3" />
          <rect x={-3.2} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f3e7d3" />
          <rect x={4.6} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
          <rect x={12.6} y={8.8} width={6.6} height={6.4} rx={2.2} fill="#f6ecdb" />
          <path d="M1.8 2 h3 M9.6 2 h3 M5.6 10 h3" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
        </pattern>
        <pattern id="tw-gravel" width={12} height={12} patternUnits="userSpaceOnUse">
          <rect width={12} height={12} fill="#efe2cf" />
          <circle cx={3} cy={3} r={1} fill="#e0cfb4" />
          <circle cx={9} cy={7} r={0.9} fill="#e0cfb4" />
          <circle cx={5} cy={10} r={0.7} fill="#fff7ea" />
        </pattern>
        <pattern id="tw-sand" width={24} height={24} patternUnits="userSpaceOnUse">
          <rect width={24} height={24} fill="#f8e6b8" />
          <circle cx={5} cy={7} r={1} fill="#e8cf95" />
          <circle cx={17} cy={18} r={1} fill="#e8cf95" />
          <circle cx={13} cy={4} r={0.7} fill="#fff6dc" />
          <path d="M19 9 q1.4 -1.4 2.8 0" stroke="#e8cf95" strokeWidth={0.8} fill="none" />
        </pattern>
        <radialGradient id="tw-mound" cx="38%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#c2eca6" />
          <stop offset="55%" stopColor="#a6e188" />
          <stop offset="100%" stopColor="#8fd173" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* floating land slab + sea */}
      <ellipse cx={iso(TOWN_W / 2, TOWN_D / 2)[0]} cy={iso(TOWN_W / 2, TOWN_D / 2)[1] + 70} rx={(TOWN_W + TOWN_D) * 18} ry={(TOWN_W + TOWN_D) * 7} fill="#2f4a3a" opacity={0.08} />
      <Box x={0} y={0} z={-28} w={W} d={SEA_Y} h={28} c="#d9a66f" top="#9ddc7f" />
      <Box x={0} y={SEA_Y} z={-28} w={W} d={TOWN_D - SEA_Y} h={22} c="#7cc6e6" top="#9fd8f0" />
      {/* soil strata and grass drips on the island's edge */}
      <FaceX x={W} y={SEA_Y} z={0}>
        <path d={`M0 12 H${SEA_Y * 32} M0 20 H${SEA_Y * 32}`} stroke="#c08955" strokeOpacity={0.35} strokeWidth={1.4} strokeDasharray="18 9 6 9" />
        <path d={`M0 0 H${SEA_Y * 32} V3 ${Array.from({ length: SEA_Y * 2 }, (_, i) => `q-8 ${i % 3 ? 6 : 9} -16 0`).join(' ')} Z`} fill="#86cf6c" />
      </FaceX>
      <Top x={0} y={0} z={0.2}>
        <rect width={W * 32} height={SEA_Y * 32} fill="url(#tw-grass)" />
        {GRASS_PATCHES.map((g, i) => (
          <ellipse key={i} cx={g.x * 32} cy={g.y * 32} rx={g.rx * 32} ry={g.ry * 32} fill={g.c} opacity={g.o} />
        ))}
        {MOUNDS.map(([x, y, rx, ry], i) => (
          <g key={`m${i}`}>
            <ellipse cx={x * 32 + 10} cy={y * 32 + 10} rx={rx * 32} ry={ry * 32} fill="#6fbb5e" opacity={0.22} />
            <ellipse cx={x * 32} cy={y * 32} rx={rx * 32} ry={ry * 32} fill="url(#tw-mound)" />
          </g>
        ))}
        {MEADOWS.map((m, i) => (
          <g key={`md${i}`}>
            <ellipse cx={m.x * 32} cy={m.y * 32} rx={m.r * 32} ry={m.r * 24} fill="#b4e597" opacity={0.6} />
            {Array.from({ length: 9 }, (_, k) => {
              const a = (k / 9) * Math.PI * 2 + m.seed * 6;
              const rr = (0.25 + ((k * 37 + Math.floor(m.seed * 100)) % 10) / 14) * m.r * 26;
              return <circle key={k} cx={m.x * 32 + Math.cos(a) * rr} cy={m.y * 32 + Math.sin(a) * rr * 0.75} r={1.6} fill={['#f7a7bf', '#fff', '#ffd86b', '#c6b3f2'][(k + i) % 4]} />;
            })}
          </g>
        ))}
        {/* sand & a soft, wavy shoreline */}
        <path d={SHORE} fill="url(#tw-sand)" />
        <path d={SHORE_EDGE} stroke="#e9d4a1" strokeWidth={2} fill="none" opacity={0.7} />
        {/* railway: ballast, sleepers, rails */}
        <rect x={RAIL_X * 32 - 3} y={0} width={38} height={BEACH_Y * 32 - 8} rx={6} fill="#e3d8c6" />
        <rect x={RAIL_X * 32} y={0} width={32} height={BEACH_Y * 32 - 8} fill="#d6c7ae" />
        {Array.from({ length: BEACH_Y * 2 - 1 }).map((_, i) => (
          <rect key={i} x={RAIL_X * 32 + 4} y={i * 16 + 4} width={24} height={5} rx={1.5} fill="#b98458" />
        ))}
        <path d={`M${RAIL_X * 32 + 10} 0 V${BEACH_Y * 32 - 8} M${RAIL_X * 32 + 22} 0 V${BEACH_Y * 32 - 8}`} stroke="#8a9a92" strokeWidth={2.2} />
        {/* meandering creek: muddy banks, water, a lighter current */}
        <path d={bankPath(0.22)} fill="#c9a77d" opacity={0.5} />
        <path d={bankPath(0.06)} fill="#7fc9e8" />
        <path d={bankPath(0)} fill="#8fd6f2" />
        <path d={creekMid} stroke="#a9e2f6" strokeWidth={18} fill="none" strokeLinecap="round" />
        {CREEK_YS.map((y, i) => (
          <g key={`pb${i}`}>
            <ellipse cx={(bankL(y) - 0.12) * 32 + (i % 3)} cy={y * 32 + 6} rx={3 + (i % 2)} ry={2.2} fill={i % 3 ? '#efe7dc' : '#ddd1bf'} />
            <ellipse cx={(bankR(y) + 0.12) * 32 - (i % 2)} cy={y * 32 + 13} rx={2.6 + ((i + 1) % 2)} ry={2} fill={i % 2 ? '#efe7dc' : '#ddd1bf'} />
          </g>
        ))}
        {/* footpaths & boardwalks, then lanes, then the cobbled roads with round junction aprons */}
        {ROADS.filter((r) => r.kind === 'footpath' || r.kind === 'boardwalk').map((r) => (
          <RoadStroke key={r.id} road={r} />
        ))}
        {ROADS.filter((r) => r.kind === 'lane').map((r) => (
          <RoadStroke key={r.id} road={r} />
        ))}
        {JUNCTIONS.map(([x, y]) => (
          <circle key={`jk${x},${y}`} cx={x * 32} cy={y * 32} r={27} fill="#e2d1b5" />
        ))}
        {ROADS.filter((r) => r.kind === 'road').map((r) => (
          <RoadStroke key={r.id} road={r} />
        ))}
        {JUNCTIONS.map(([x, y]) => (
          <circle key={`jc${x},${y}`} cx={x * 32} cy={y * 32} r={24} fill="url(#tw-cobble)" />
        ))}
        <circle cx={PARK.plaza.x * 32} cy={PARK.plaza.y * 32} r={PARK.plaza.r * 32 + 3} fill="#e2d1b5" />
        <circle cx={PARK.plaza.x * 32} cy={PARK.plaza.y * 32} r={PARK.plaza.r * 32} fill="#f1e4cf" />
        <circle cx={PARK.plaza.x * 32} cy={PARK.plaza.y * 32} r={PARK.plaza.r * 32 - 10} fill="none" stroke="#e0cfb4" strokeWidth={2} strokeDasharray="5 6" />
      </Top>
      {/* water shimmer (slow) */}
      <Top x={0} y={0} z={0.4}>
        {Array.from({ length: 14 }).map((_, i) => (
          <path key={i} d={`M${((bankL(i * 2.2) + bankR(i * 2.2)) / 2) * 32 - 12 + (i % 3) * 10} ${i * 70 + 20} q4 6 0 12`} stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" className="anim-shimmer" style={{ animationDelay: `${(i % 5) * 0.7}s`, animationDuration: '4s' }} />
        ))}
      </Top>
      {/* reeds along the creek banks */}
      {CREEK_YS.filter((_, i) => i % 5 === 2).map((y, i) => {
        const [rx, ry] = iso(i % 2 ? bankR(y) + 0.05 : bankL(y) - 0.05, y, 0);
        return (
          <g key={`reed${i}`} transform={`translate(${rx.toFixed(1)} ${ry.toFixed(1)})`}>
            <g className="anim-sway" style={{ animationDelay: `${i * -0.6}s` }}>
              <path d="M-3 0 q-1 -7 -2 -12 M0 0 q0 -9 1 -15 M3 0 q1 -6 3 -10" stroke="#6fb46a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
              <ellipse cx={1} cy={-15} rx={1.3} ry={3} fill="#a8775a" />
            </g>
          </g>
        );
      })}
      <Top x={0} y={SEA_Y} z={-5.8}>
        <rect y={-9} width={TOWN_W * 32} height={8} fill="#e9cf98" opacity={0.6} />
        <path d={`M0 -2 ${Array.from({ length: TOWN_W * 2 }).map(() => 'q8 6 16 0').join(' ')} V-6 H0Z`} fill="#fff" opacity={0.8} />
        {Array.from({ length: 26 }).map((_, i) => (
          <path key={i} d={`M${(i * 97) % (TOWN_W * 32)} ${20 + ((i * 37) % 60)} q8 -5 16 0 t16 0`} stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" className="anim-shimmer" style={{ animationDelay: `${(i % 6) * 0.6}s`, animationDuration: '5s' }} />
        ))}
      </Top>
      {/* bridges where the avenues cross the creek */}
      {AVENUES.map((y) => (
        <Bridge key={y} x={CREEK_X} y={y} len={2} />
      ))}
      {/* pier */}
      <Box x={BEACH.pier.x} y={BEACH.pier.y} z={2} w={1} d={BEACH.pier.len} h={4} c="#d9a77c" />
      {Array.from({ length: 5 }).map((_, i) => (
        <Box key={i} x={BEACH.pier.x + (i % 2 ? 0.82 : 0.04)} y={BEACH.pier.y + 0.8 + i * 0.85} z={-12} w={0.14} d={0.14} h={20} c="#b98458" />
      ))}
      {/* plot lawns */}
      {PLOTS.map((p) => {
        const nb = NEIGHBORHOODS.find((n) => n.id === p.neighborhood)!;
        return <PlotGround key={p.id} x={p.x} y={p.y} size={PLOT_SIZE} color={nb.color} mine={false} owned />;
      })}
      <Pond {...PARK.pond} />
      {SCENERY.flowers.map((f, i) => (
        <FlowerPatch key={i} {...f} />
      ))}
    </g>
  );
});

/* ───────── NPC townsfolk ───────── */
// Townsfolk are NPCs: they never have name tags (real people always do) and say so on hover.
function WalkerNode({ w }: { w: (typeof WALKERS)[number] }) {
  // follows the winding road with a CSS motion path (there and back)
  const style = { offsetPath: `path("${screenPath(w.route)}")`, offsetRotate: '0deg', animationDuration: `${w.dur}s`, animationDelay: `${w.delay}s` } as CSSProperties;
  return (
    <g>
      <title>Townsfolk (NPC)</title>
      <g className="tw-walk" style={style}>
        <g className="anim-bob" style={{ animationDuration: '0.9s' }}>
          <Villager look={w.look} pose="walk" scale={w.look.type === 'avatar' ? 0.72 : 0.95} />
        </g>
      </g>
    </g>
  );
}

/* ───────── viewport culling for detailed houses ───────── */
// TownPage publishes which plots are on screen; only those render the full HouseScene.
let visiblePlots = new Set<number>(PLOTS.map((p) => p.id));
const plotListeners = new Set<() => void>();
export const plotVisibility = {
  set(ids: Set<number>) {
    const same = ids.size === visiblePlots.size && [...ids].every((i) => visiblePlots.has(i));
    if (same) return;
    visiblePlots = ids;
    plotListeners.forEach((l) => l());
  },
};
function usePlotVisible(id: number) {
  return useSyncExternalStore(
    (l) => {
      plotListeners.add(l);
      return () => plotListeners.delete(l);
    },
    () => visiblePlots.has(id),
  );
}

function PlotHouse({ plotId, layout, fallback }: { plotId: number; layout: HouseLayout; fallback: ReactNode }) {
  const p = PLOTS.find((q) => q.id === plotId)!;
  const visible = usePlotVisible(plotId);
  const [sx, sy] = iso(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE / 2, 0);
  if (!visible) return <>{fallback}</>;
  return (
    <g transform={`translate(${sx - 70} ${sy - 112})`}>
      <HouseScene house={layout} view="exterior" interactive={false} fit="content" className="" width={140} height={130} />
    </g>
  );
}

/* ───────── homes on plots ───────── */
export interface PlotHome {
  /** whose home: 'me', a resident, or an anonymous (private) home */
  kind: 'me' | 'resident' | 'private';
  name?: string | null;
  layout?: HouseLayout | null;
  featured?: boolean;
  friend?: boolean;
}

interface PlotsProps {
  homes: Record<number, PlotHome | undefined>;
  onHome: (plotId: number) => void;
}

function plotItems({ homes, onHome }: PlotsProps): DepthItem[] {
  return PLOTS.map((p, i) => {
    const home = homes[p.id];
    let node: ReactNode;
    if (home) {
      const col = COTTAGE_COLORS[i % COTTAGE_COLORS.length];
      const homeSprite = HOME_SPRITES[i % HOME_SPRITES.length];
      const cottage = hasSprite(homeSprite) ? <Sprite name={homeSprite} x={p.x + 0.5} y={p.y + 0.35} /> : <Cottage x={p.x + 0.55} y={p.y + 0.4} wall={col.wall} roof={col.roof} />;
      const label = home.kind === 'me' ? 'Your house' : home.kind === 'private' ? 'A neighbour’s house (private)' : `${home.name ?? 'Neighbour'}’s house`;
      node = (
        <g data-hit role="button" tabIndex={0} aria-label={label} className="tw-hit" onClick={() => onHome(p.id)} onKeyDown={activate(() => onHome(p.id))}>
          <g className="tw-body">
            {home.kind === 'me' && (
              <Top x={p.x} y={p.y} z={1}>
                <rect x={3} y={3} width={PLOT_SIZE * 32 - 6} height={PLOT_SIZE * 32 - 6} rx={8} fill="#c3ecb0" stroke="#57ad82" strokeWidth={3} />
              </Top>
            )}
            <PlotHedge x={p.x} y={p.y} size={PLOT_SIZE} />
            {home.layout && Object.keys(home.layout.floors ?? {}).length > 0 ? <PlotHouse plotId={p.id} layout={home.layout} fallback={cottage} /> : cottage}
            <Mailbox x={p.x + PLOT_SIZE - 0.3} y={p.y + PLOT_SIZE - 0.35} c={home.kind === 'me' ? '#a8dcb6' : home.friend ? '#f7a7bf' : '#e8d8c4'} />
            {home.kind !== 'me' && <Bush x={p.x + 0.45} y={p.y + PLOT_SIZE - 0.4} flowers={home.featured ? '#ffd86b' : '#f7a7bf'} />}
          </g>
        </g>
      );
    } else {
      node = (
        <g aria-hidden>
          <PlotHedge x={p.x} y={p.y} size={PLOT_SIZE} />
          {/* a levelled foundation with lumber waiting: clearly free, never an empty lawn */}
          {hasSprite('home/stage-foundation') && <Sprite name="home/stage-foundation" x={p.x + 0.45} y={p.y + 0.3} />}
          <PlotSign x={p.x + PLOT_SIZE / 2} y={p.y + PLOT_SIZE / 2 + 0.3} label="Open plot" />
          <Bush x={p.x + 0.5} y={p.y + 0.6} />
        </g>
      );
    }
    // keep the house footprint behind the walkable front row
    return { id: `plot${p.id}`, x0: p.x, x1: p.x + PLOT_SIZE, y0: p.y, y1: p.y + PLOT_SIZE - 0.9, node };
  });
}

/* ───────── static scenery items ───────── */
function sceneryItems(phase: DayPhase, onBuilding: (id: string) => void, onBench: (i: number) => void, onHover: (id: string | null) => void): DepthItem[] {
  const items: DepthItem[] = [];
  const night = phase === 'night';
  const select = (id: string, label: string, child: ReactNode) => (
    <g
      data-hit
      role="button"
      tabIndex={0}
      aria-label={label}
      className="tw-hit"
      onClick={() => onBuilding(id)}
      onKeyDown={activate(() => onBuilding(id))}
      onPointerEnter={() => onHover(id)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(null)}
    >
      <g className="tw-body">{child}</g>
    </g>
  );
  BUILDINGS.forEach((b) => {
    const r = buildingBounds(b);
    items.push({ id: b.id, ...r, node: select(b.id, `${b.name}: ${b.desc}`, <Building b={b} />) });
  });
  SCENERY.trees.forEach((t, i) => items.push({ id: `t${i}`, x0: t.x - 0.3, x1: t.x + 0.3, y0: t.y - 0.3, y1: t.y + 0.3, node: <Tree {...t} /> }));
  SCENERY.bushes.forEach((b, i) => items.push({ id: `b${i}`, x0: b.x - 0.25, x1: b.x + 0.25, y0: b.y - 0.25, y1: b.y + 0.25, node: <Bush {...b} /> }));
  STREET_LIGHTS.forEach(([x, y], i) => items.push({ id: `l${i}`, x0: x - 0.1, x1: x + 0.1, y0: y - 0.1, y1: y + 0.1, node: <StreetLight x={x} y={y} /> }));
  PARK.benches.forEach((b, i) =>
    items.push({
      id: `bench${i}`,
      x0: b.x,
      x1: b.x + (b.alongY ? 0.3 : 0.9),
      y0: b.y,
      y1: b.y + (b.alongY ? 0.9 : 0.3),
      node: (
        <g data-hit role="button" tabIndex={0} aria-label="Park bench: sit down" className="tw-hit" onClick={() => onBench(i)} onKeyDown={activate(() => onBench(i))}>
          <g className="tw-body">
            <ParkBench {...b} />
          </g>
        </g>
      ),
    }),
  );
  // landmarks & set-dressing (rendered sprites)
  const W = LANDMARKS.windmill;
  items.push({
    id: 'windmill',
    x0: W.x,
    x1: W.x + 1,
    y0: W.y,
    y1: W.y + 1,
    node: (
      <g>
        <Sprite name="landmark/windmill" x={W.x} y={W.y} />
        <FaceSprite name="landmark/windmill-sails" x={W.x + 0.5} y={W.y + 1.08} z={98} className="anim-spin" />
      </g>
    ),
  });
  const M = LANDMARKS.watermill;
  items.push({ id: 'watermill', x0: M.x, x1: M.x + 1.6, y0: M.y, y1: M.y + 1, node: <Sprite name="landmark/watermill" x={M.x} y={M.y} /> });
  LANDMARKS.stalls.forEach((t, i) => items.push({ id: `stall${i}`, x0: t.x - 0.5, x1: t.x + 0.5, y0: t.y - 0.4, y1: t.y + 0.4, node: <Sprite name={t.kind} x={t.x} y={t.y} /> }));
  LANDMARKS.carts.forEach((t, i) => items.push({ id: `cart${i}`, x0: t.x - 0.4, x1: t.x + 0.4, y0: t.y - 0.3, y1: t.y + 0.3, node: <Sprite name="prop/cart" x={t.x} y={t.y} /> }));
  LANDMARKS.rocks.forEach(([x, y], i) => items.push({ id: `rock${i}`, x0: x - 0.3, x1: x + 0.3, y0: y - 0.3, y1: y + 0.3, node: <Sprite name="nature/rock" x={x} y={y} /> }));
  LANDMARKS.stumps.forEach(([x, y], i) => items.push({ id: `stump${i}`, x0: x - 0.2, x1: x + 0.2, y0: y - 0.2, y1: y + 0.2, node: <Sprite name="nature/stump" x={x} y={y} /> }));
  LANDMARKS.lilies.forEach(([x, y], i) => items.push({ id: `lily${i}`, x0: x - 0.1, x1: x + 0.1, y0: y - 0.1, y1: y + 0.1, bias: -0.5, node: <Sprite name="nature/lily" x={x} y={y} /> }));
  items.push({ id: 'canoe', x0: LANDMARKS.canoe.x - 0.4, x1: LANDMARKS.canoe.x + 0.4, y0: LANDMARKS.canoe.y - 0.2, y1: LANDMARKS.canoe.y + 0.2, node: <Sprite name="nature/canoe" x={LANDMARKS.canoe.x} y={LANDMARKS.canoe.y} /> });
  items.push({ id: 'fountain', x0: PARK.plaza.x - 0.9, x1: PARK.plaza.x + 0.9, y0: PARK.plaza.y - 0.9, y1: PARK.plaza.y + 0.9, node: select('fountain', 'Town square fountain', <Fountain x={PARK.plaza.x} y={PARK.plaza.y} />) });
  items.push({ id: 'gazebo', x0: PARK.gazebo.x, x1: PARK.gazebo.x + 1.6, y0: PARK.gazebo.y, y1: PARK.gazebo.y + 1.6, node: select('gazebo', 'Study gazebo: public study rooms', <Gazebo {...PARK.gazebo} />) });
  items.push({ id: 'playground', x0: PARK.playground.x, x1: PARK.playground.x + 3, y0: PARK.playground.y, y1: PARK.playground.y + 2, node: select('playground', 'Playground', <Playground {...PARK.playground} />) });
  items.push({ id: 'court', x0: PARK.court.x + PARK.court.w - 0.4, x1: PARK.court.x + PARK.court.w, y0: PARK.court.y + 0.9, y1: PARK.court.y + 1.6, node: <Court {...PARK.court} /> });
  items.push({ id: 'train', x0: RAIL_X, x1: RAIL_X + 0.9, y0: 11, y1: 15.6, node: <g className="tw-train"><Train x={RAIL_X + 0.05} y={11} /></g> });
  BEACH.umbrellas.forEach((u, i) => items.push({ id: `u${i}`, x0: u.x - 0.3, x1: u.x + 0.3, y0: u.y - 0.1, y1: u.y + 0.9, node: <Umbrella {...u} /> }));
  items.push({ id: 'castle', x0: BEACH.castle.x, x1: BEACH.castle.x + 0.4, y0: BEACH.castle.y, y1: BEACH.castle.y + 0.4, node: <SandCastle {...BEACH.castle} /> });
  items.push({ id: 'lighthouse', x0: BEACH.lighthouse.x - 0.4, x1: BEACH.lighthouse.x + 0.4, y0: BEACH.lighthouse.y - 0.4, y1: BEACH.lighthouse.y + 0.4, node: <Lighthouse {...BEACH.lighthouse} /> });
  items.push({ id: 'boat', x0: BEACH.boat.x - 0.5, x1: BEACH.boat.x + 0.5, y0: BEACH.boat.y - 0.3, y1: BEACH.boat.y + 0.3, node: <Boat {...BEACH.boat} /> });
  items.push({
    id: 'ducks',
    x0: PARK.pond.x + 1.5,
    x1: PARK.pond.x + 3.6,
    y0: PARK.pond.y + 1.2,
    y1: PARK.pond.y + 2.4,
    node: (
      <g>
        <Duck x={PARK.pond.x + 1.8} y={PARK.pond.y + 1.6} />
        <Duck x={PARK.pond.x + 2.6} y={PARK.pond.y + 2.1} delay={-1.5} />
        <Duck x={PARK.pond.x + 3.3} y={PARK.pond.y + 1.4} delay={-2.6} />
      </g>
    ),
  });
  IDLERS.forEach((v) => {
    // at night the human townsfolk have gone home and the animals doze off
    if (night && v.look.type === 'avatar') return;
    const [sx, sy] = iso(v.x, v.y, v.z ?? 0);
    items.push({
      id: v.id,
      x0: v.x - 0.2,
      x1: v.x + 0.2,
      y0: v.y - 0.2,
      y1: v.y + 0.2,
      bias: 0.2,
      node: (
        <g transform={`translate(${sx} ${sy})`}>
          <title>Townsfolk (NPC)</title>
          <g className="anim-breathe">
            <Villager look={v.look} pose={night ? 'nap' : v.pose} scale={v.look.type === 'avatar' ? 0.72 : 0.95} />
          </g>
        </g>
      ),
    });
  });
  if (!night)
    WALKERS.forEach((w) =>
      items.push({
        id: w.id,
        x0: Math.min(w.from[0], w.to[0]) - 0.2,
        x1: Math.max(w.from[0], w.to[0]) + 0.2,
        y0: Math.min(w.from[1], w.to[1]) - 0.2,
        y1: Math.max(w.from[1], w.to[1]) + 0.2,
        node: <WalkerNode w={w} />,
      }),
    );
  return items;
}

interface WorldProps extends PlotsProps {
  phase: DayPhase;
  /** plot ids whose owners are asleep at home (a little “zzz” above the roof) */
  sleeping: number[];
  /** hide the static street labels when the neighbourhood name is shown elsewhere */
  streetLabels: boolean;
  onBuilding: (id: string) => void;
  onBench: (i: number) => void;
  onHover: (id: string | null) => void;
  /** live players, rendered above the scenery */
  players?: ReactNode;
  /** lighting for the current phase, rendered above everything but labels */
  lighting?: ReactNode;
}

const ObjectLayer = memo(function ObjectLayer({ homes, phase, onHome, onBuilding, onBench, onHover }: Pick<WorldProps, 'homes' | 'phase' | 'onHome' | 'onBuilding' | 'onBench' | 'onHover'>) {
  const scenery = useMemo(() => sceneryItems(phase, onBuilding, onBench, onHover), [phase, onBuilding, onBench, onHover]);
  const sorted = useMemo(() => depthSort([...scenery, ...plotItems({ homes, onHome })]), [scenery, homes, onHome]);
  return (
    <g>
      {sorted.map((d) => (
        <g key={d.id}>{d.node}</g>
      ))}
    </g>
  );
});

function Tag({ x, y, text, tone = '#fffaf3', ring = '#e9dccb', size = 9.5, star }: { x: number; y: number; text: string; tone?: string; ring?: string; size?: number; star?: boolean }) {
  const w = text.length * size * 0.58 + 18 + (star ? 12 : 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-size - 2} width={w} height={size * 2 + 2} rx={size + 1} fill={tone} stroke={ring} strokeWidth={1.5} />
      {star && <path transform={`translate(${-w / 2 + 11} ${-1}) scale(0.5)`} d="M0 -9 L2.6 -3 L9 -2.6 L4 1.6 L5.6 8 L0 4.6 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -3Z" fill="#f5c542" />}
      <text x={star ? 6 : 0} textAnchor="middle" y={size * 0.38} fontSize={size} fontWeight={800} fill="#39473e" style={{ fontFamily: 'var(--font-display)' }}>
        {text}
      </text>
    </g>
  );
}

const LabelLayer = memo(function LabelLayer({ homes, sleeping, streetLabels }: Pick<WorldProps, 'homes' | 'sleeping' | 'streetLabels'>) {
  return (
    <g pointerEvents="none" aria-hidden>
      {BUILDINGS.map((b) => {
        const r = buildingBounds(b);
        const [sx, sy] = iso(b.x + b.w / 2, r.y1, 0);
        return <Tag key={b.id} x={sx} y={sy + 12} text={b.name} ring="#a8dcb6" />;
      })}
      {streetLabels &&
        NEIGHBORHOODS.map((n) => {
          const ps = PLOTS.filter((p) => p.neighborhood === n.id);
          const [sx, sy] = iso(ps[0].x - 0.2, ps[0].y - 0.6, 0);
          return (
            <g key={n.id} transform={`translate(${sx} ${sy})`}>
              <text fontSize={13} fontWeight={700} fill={shade(n.color, -0.45)} stroke="#fffaf3" strokeWidth={4} paintOrder="stroke" style={{ fontFamily: 'var(--font-display)' }}>
                {n.name}
              </text>
            </g>
          );
        })}
      {PLOTS.map((p) => {
        const h = homes[p.id];
        if (!h || h.kind === 'private') return null;
        const [sx, sy] = iso(p.x + PLOT_SIZE, p.y + PLOT_SIZE, 0);
        const text = h.kind === 'me' ? 'Your home' : `${(h.name ?? 'Neighbour').slice(0, 14)}`;
        return <Tag key={p.id} x={sx - 30} y={sy + 4} text={text} tone={h.kind === 'me' ? '#f9bdd1' : h.friend ? '#ffe3ec' : '#fffaf3'} ring={h.kind === 'me' ? '#e58aab' : h.friend ? '#f3b3c8' : '#e9dccb'} size={9} star={h.featured} />;
      })}
      {sleeping.map((id) => {
        const p = PLOTS.find((q) => q.id === id);
        if (!p) return null;
        const [sx, sy] = iso(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE / 2, 120);
        return (
          <g key={`z${id}`} transform={`translate(${sx} ${sy})`} fill="#c9d6f5" fontWeight={900} style={{ fontFamily: 'var(--font-display)' }}>
            <text fontSize={12} className="anim-zzz">
              z
            </text>
            <text x={9} y={-10} fontSize={16} className="anim-zzz" style={{ animationDelay: '0.9s' }}>
              z
            </text>
          </g>
        );
      })}
    </g>
  );
});

const AmbientLayer = memo(function AmbientLayer({ phase }: { phase: DayPhase }) {
  if (phase === 'night') return null;
  return (
    <g pointerEvents="none">
      <ButterflyFlock x={16} y={13} colors={['#f7a7bf', '#ffd86b']} />
      <ButterflyFlock x={3} y={24} colors={['#c6b3f2']} />
      <ButterflyFlock x={30} y={12.5} colors={['#9fd3f0', '#f7a7bf']} />
      {phase !== 'sunset' && <ButterflyFlock x={8} y={13.5} colors={['#ffd86b']} />}
    </g>
  );
});

const TOWN_CSS = `
.tw-walk { animation-name: tw-walk; animation-timing-function: linear; animation-iteration-count: infinite; }
@keyframes tw-walk { 0% { offset-distance: 0%; } 46%, 50% { offset-distance: 100%; } 96%, 100% { offset-distance: 0%; } }
.tw-train { animation: tw-train 42s ease-in-out infinite; }
@keyframes tw-train { 0%, 18% { transform: translate(0, 0); } 45%, 62% { transform: translate(${9 * 32}px, -${9 * 16}px); } 90%, 100% { transform: translate(0, 0); } }
.tw-hit { cursor: pointer; outline: none; }
.tw-hit .tw-body { transition: filter .2s ease; }
.tw-hit:hover .tw-body, .tw-hit:focus-visible .tw-body { filter: brightness(1.06) drop-shadow(0 0 5px #fff6c9) drop-shadow(0 0 2px #fff); }
@media (prefers-reduced-motion: reduce) { .tw-walk, .tw-train { animation: none !important; } }
`;

/** The whole town. Pure and memoised: only data changes re-render objects. */
export const TownWorld = memo(function TownWorld(p: WorldProps) {
  return (
    <g>
      <style>{TOWN_CSS}</style>
      <MaterialDefs />
      <g className={cn('tw-grade', `tw-${p.phase}`)}>
        <GroundLayer />
        <ObjectLayer homes={p.homes} phase={p.phase} onHome={p.onHome} onBuilding={p.onBuilding} onBench={p.onBench} onHover={p.onHover} />
        <AmbientLayer phase={p.phase} />
        {p.players}
      </g>
      {p.lighting}
      <LabelLayer homes={p.homes} sleeping={p.sleeping} streetLabels={p.streetLabels} />
    </g>
  );
});

/** Screen position (world units) of a tile point, for camera focus. */
export function worldPoint(x: number, y: number, z = 40) {
  const [sx, sy] = iso(x, y, z);
  return { x: sx, y: sy };
}

/** Screen position (world units) of a plot's centre, for camera focus. */
export function plotCentre(plotId: number) {
  const p = PLOTS.find((q) => q.id === plotId) ?? PLOTS[0];
  return worldPoint(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE / 2);
}
