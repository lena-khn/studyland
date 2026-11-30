/**
 * The illustrated StudyLand town, as one SVG <g>. Split into memoised layers so
 * panning, zooming and hovering never re-render the scenery:
 *   GroundLayer  – flat land, roads, water, sand, plots (never changes)
 *   ObjectLayer  – depth-sorted buildings, homes, trees, props and villagers
 *   LabelLayer   – signs and name tags, always on top
 * Ambient life (walkers, ducks, butterflies, shimmer) is pure CSS animation.
 */
import { memo, useMemo, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Avatar, type AvatarConfig } from '@/assets/characters';
import { Box, Top, iso, shade } from '@/assets/draw';
import { MaterialDefs } from '@/assets/structure';
import { HouseScene } from '@/engine/HouseScene';
import type { HouseLayout } from '@/engine/types';
import { AVENUES, BEACH_Y, CREEK_X, NEIGHBORHOODS, PLOTS, PLOT_SIZE, RAIL_X, SEA_Y, STREETS, TOWN_D, TOWN_W } from '@/game/town';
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
import { depthSort, type DepthItem } from './depth';
import { BEACH, BUILDINGS, IDLERS, PARK, SCENERY, STREET_LIGHTS, WALKERS, buildingBounds } from './layout';
import { Villager } from './villagers';

export interface TownFriend {
  id: string;
  display_name: string;
  plot_id?: number | null;
}

/** World bounds in screen units (for the SVG viewBox and camera clamping). */
export const TOWN_VIEWBOX = { x: -TOWN_D * 32 - 60, y: -170, w: (TOWN_W + TOWN_D) * 32 + 120, h: (TOWN_W + TOWN_D) * 16 + 230 };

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
const GroundLayer = memo(function GroundLayer() {
  const W = TOWN_W;
  const roadFill = 'url(#tw-cobble)';
  return (
    <g>
      <defs>
        <pattern id="tw-grass" width={64} height={64} patternUnits="userSpaceOnUse">
          <rect width={64} height={64} fill="#9ddc7f" />
          <rect width={32} height={32} fill="#a5e086" />
          <rect x={32} y={32} width={32} height={32} fill="#a5e086" />
          <path d="M10 22 l2 -5 l2 5 M44 50 l2 -5 l2 5" stroke="#7cc66a" strokeWidth={1.2} fill="none" strokeLinecap="round" />
        </pattern>
        <pattern id="tw-cobble" width={16} height={16} patternUnits="userSpaceOnUse">
          <rect width={16} height={16} fill="#f1e4cf" />
          <rect x={1} y={1} width={6.5} height={6.5} rx={2} fill="#f7eddc" />
          <rect x={9} y={9} width={6.5} height={6.5} rx={2} fill="#f7eddc" />
        </pattern>
        <pattern id="tw-sand" width={24} height={24} patternUnits="userSpaceOnUse">
          <rect width={24} height={24} fill="#f8e6b8" />
          <circle cx={5} cy={7} r={1} fill="#e8cf95" />
          <circle cx={17} cy={18} r={1} fill="#e8cf95" />
        </pattern>
      </defs>
      {/* floating land slab + sea */}
      <ellipse cx={iso(TOWN_W / 2, TOWN_D / 2)[0]} cy={iso(TOWN_W / 2, TOWN_D / 2)[1] + 70} rx={(TOWN_W + TOWN_D) * 18} ry={(TOWN_W + TOWN_D) * 7} fill="#2f4a3a" opacity={0.08} />
      <Box x={0} y={0} z={-28} w={W} d={SEA_Y} h={28} c="#d9a66f" top="#9ddc7f" />
      <Box x={0} y={SEA_Y} z={-28} w={W} d={TOWN_D - SEA_Y} h={22} c="#7cc6e6" top="#9fd8f0" />
      <Top x={0} y={0} z={0.2}>
        <rect width={W * 32} height={SEA_Y * 32} fill="url(#tw-grass)" />
        {/* sand & foam */}
        <rect y={BEACH_Y * 32 - 10} width={W * 32} height={(SEA_Y - BEACH_Y) * 32 + 10} rx={12} fill="url(#tw-sand)" />
        {/* roads */}
        {AVENUES.map((y) => (
          <g key={`a${y}`}>
            <rect x={0} y={y * 32 - 2} width={W * 32} height={36} fill="#e6d6bd" />
            <rect x={0} y={y * 32} width={W * 32} height={32} fill={roadFill} />
          </g>
        ))}
        {STREETS.map((x) => (
          <g key={`s${x}`}>
            <rect x={x * 32 - 2} y={0} width={36} height={BEACH_Y * 32 - 8} fill="#e6d6bd" />
            <rect x={x * 32} y={0} width={32} height={BEACH_Y * 32 - 8} fill={roadFill} />
          </g>
        ))}
        {/* garden walk along the south homes + park path */}
        <rect x={0} y={25.75 * 32} width={W * 32} height={16} rx={8} fill="#efe2cf" />
        <path d={`M${12 * 32} ${15.2 * 32} C ${15 * 32} ${14.6 * 32}, ${18 * 32} ${15.6 * 32}, ${23 * 32} ${15 * 32}`} stroke="#efe2cf" strokeWidth={14} fill="none" strokeLinecap="round" />
        <circle cx={PARK.plaza.x * 32} cy={PARK.plaza.y * 32} r={PARK.plaza.r * 32} fill="#f1e4cf" />
        <circle cx={PARK.plaza.x * 32} cy={PARK.plaza.y * 32} r={PARK.plaza.r * 32 - 10} fill="none" stroke="#e0cfb4" strokeWidth={2} strokeDasharray="5 6" />
        {/* railway */}
        <rect x={RAIL_X * 32} y={0} width={32} height={BEACH_Y * 32 - 8} fill="#dccbb3" />
        {Array.from({ length: BEACH_Y * 2 - 1 }).map((_, i) => (
          <rect key={i} x={RAIL_X * 32 + 4} y={i * 16 + 4} width={24} height={5} rx={1.5} fill="#b98458" />
        ))}
        <path d={`M${RAIL_X * 32 + 10} 0 V${BEACH_Y * 32 - 8} M${RAIL_X * 32 + 22} 0 V${BEACH_Y * 32 - 8}`} stroke="#8a9a92" strokeWidth={2.2} />
        {/* creek */}
        <rect x={CREEK_X * 32 - 6} y={-2} width={76} height={SEA_Y * 32 + 2} fill="#c9a77d" opacity={0.45} />
        <rect x={CREEK_X * 32 - 2} y={0} width={68} height={SEA_Y * 32} fill="#8fd6f2" />
        <rect x={CREEK_X * 32 + 18} y={0} width={20} height={SEA_Y * 32} fill="#a9e2f6" />
      </Top>
      {/* water shimmer (slow) */}
      <Top x={0} y={0} z={0.4}>
        {Array.from({ length: 14 }).map((_, i) => (
          <path key={i} d={`M${CREEK_X * 32 + 12 + (i % 3) * 14} ${i * 70 + 20} q4 6 0 12`} stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" className="anim-shimmer" style={{ animationDelay: `${(i % 5) * 0.7}s`, animationDuration: '4s' }} />
        ))}
      </Top>
      <Top x={0} y={SEA_Y} z={-5.8}>
        <rect y={-6} width={TOWN_W * 32} height={10} fill="#fff" opacity={0.7} rx={5} />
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

/* ───────── characters ───────── */
function WalkerNode({ w }: { w: (typeof WALKERS)[number] }) {
  const [sx, sy] = iso(w.from[0], w.from[1], 0);
  const [ex, ey] = iso(w.to[0], w.to[1], 0);
  const style = { '--dx': `${ex - sx}px`, '--dy': `${ey - sy}px`, animationDuration: `${w.dur}s`, animationDelay: `${w.delay}s` } as CSSProperties;
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g className="tw-walk" style={style}>
        <g className="anim-bob" style={{ animationDuration: '0.9s' }}>
          <Villager look={w.look} pose="walk" scale={w.look.type === 'avatar' ? 0.72 : 0.95} />
        </g>
      </g>
    </g>
  );
}

/* ───────── homes on plots ───────── */
interface PlotsProps {
  house: HouseLayout;
  avatar: AvatarConfig;
  myPlotId: number;
  friends: TownFriend[];
  onGo: (route: string) => void;
  onFriend: (f: TownFriend) => void;
}

function plotItems({ house, avatar, myPlotId, friends, onGo, onFriend }: PlotsProps): DepthItem[] {
  return PLOTS.map((p, i) => {
    const isMine = p.id === myPlotId;
    const friend = friends.find((f) => f.plot_id === p.id);
    const cx = p.x + PLOT_SIZE / 2;
    const cy = p.y + PLOT_SIZE / 2;
    const [sx, sy] = iso(cx, cy, 0);
    let node: ReactNode;
    if (isMine) {
      node = (
        <g role="link" tabIndex={0} aria-label="Your house — open it" className="tw-hit" onClick={() => onGo('/app')} onKeyDown={activate(() => onGo('/app'))}>
          <g className="tw-body">
            <Top x={p.x} y={p.y} z={1}>
              <rect x={3} y={3} width={PLOT_SIZE * 32 - 6} height={PLOT_SIZE * 32 - 6} rx={8} fill="#c3ecb0" stroke="#57ad82" strokeWidth={3} />
            </Top>
            <PlotHedge x={p.x} y={p.y} size={PLOT_SIZE} />
            <g transform={`translate(${sx - 70} ${sy - 112})`}>
              <HouseScene house={house} view="exterior" interactive={false} fit="content" className="" width={140} height={130} />
            </g>
            <Mailbox x={p.x + PLOT_SIZE - 0.3} y={p.y + PLOT_SIZE - 0.35} c="#a8dcb6" />
            <g transform={`translate(${iso(p.x + PLOT_SIZE - 0.75, p.y + PLOT_SIZE - 0.3, 0).join(' ')})`}>
              <g className="anim-bob">
                <Avatar cfg={avatar} pose="wave" scale={0.75} />
              </g>
            </g>
          </g>
        </g>
      );
    } else if (friend) {
      const col = COTTAGE_COLORS[i % COTTAGE_COLORS.length];
      node = (
        <g role="button" tabIndex={0} aria-label={`Visit ${friend.display_name}'s house`} className="tw-hit" onClick={() => onFriend(friend)} onKeyDown={activate(() => onFriend(friend))}>
          <g className="tw-body">
            <PlotHedge x={p.x} y={p.y} size={PLOT_SIZE} />
            <Cottage x={p.x + 0.55} y={p.y + 0.55} wall={col.wall} roof={col.roof} />
            <Mailbox x={p.x + PLOT_SIZE - 0.3} y={p.y + PLOT_SIZE - 0.35} />
            <Bush x={p.x + 0.45} y={p.y + PLOT_SIZE - 0.4} flowers="#f7a7bf" />
          </g>
        </g>
      );
    } else {
      node = (
        <g aria-hidden>
          <PlotHedge x={p.x} y={p.y} size={PLOT_SIZE} />
          <PlotSign x={p.x + PLOT_SIZE / 2} y={p.y + PLOT_SIZE / 2 + 0.3} label={`Plot ${p.id}`} />
          <Bush x={p.x + 0.5} y={p.y + 0.6} />
        </g>
      );
    }
    return { id: `plot${p.id}`, x0: p.x, x1: p.x + PLOT_SIZE, y0: p.y, y1: p.y + PLOT_SIZE, node };
  });
}

/* ───────── static scenery items ───────── */
function sceneryItems(onGo: (route: string) => void, onHover: (id: string | null) => void): DepthItem[] {
  const items: DepthItem[] = [];
  BUILDINGS.forEach((b) => {
    const r = buildingBounds(b);
    items.push({
      id: b.id,
      ...r,
      node: (
        <g
          role="link"
          tabIndex={0}
          aria-label={`${b.name}: ${b.desc}`}
          className="tw-hit"
          onClick={() => onGo(b.route)}
          onKeyDown={activate(() => onGo(b.route))}
          onPointerEnter={() => onHover(b.id)}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover(b.id)}
          onBlur={() => onHover(null)}
        >
          <g className="tw-body">
            <Building b={b} />
          </g>
        </g>
      ),
    });
  });
  SCENERY.trees.forEach((t, i) => items.push({ id: `t${i}`, x0: t.x - 0.3, x1: t.x + 0.3, y0: t.y - 0.3, y1: t.y + 0.3, node: <Tree {...t} /> }));
  SCENERY.bushes.forEach((b, i) => items.push({ id: `b${i}`, x0: b.x - 0.25, x1: b.x + 0.25, y0: b.y - 0.25, y1: b.y + 0.25, node: <Bush {...b} /> }));
  STREET_LIGHTS.forEach(([x, y], i) => items.push({ id: `l${i}`, x0: x - 0.1, x1: x + 0.1, y0: y - 0.1, y1: y + 0.1, node: <StreetLight x={x} y={y} /> }));
  PARK.benches.forEach((b, i) =>
    items.push({ id: `bench${i}`, x0: b.x, x1: b.x + (b.alongY ? 0.3 : 0.9), y0: b.y, y1: b.y + (b.alongY ? 0.9 : 0.3), node: <ParkBench {...b} /> }),
  );
  // the fountain plaza is the town square: it opens the showcase
  items.push({
    id: 'fountain',
    x0: PARK.plaza.x - 0.9,
    x1: PARK.plaza.x + 0.9,
    y0: PARK.plaza.y - 0.9,
    y1: PARK.plaza.y + 0.9,
    node: (
      <g role="link" tabIndex={0} aria-label="Town square fountain — see the community showcase" className="tw-hit" onClick={() => onGo('/app/showcase')} onKeyDown={activate(() => onGo('/app/showcase'))}>
        <g className="tw-body">
          <Fountain x={PARK.plaza.x} y={PARK.plaza.y} />
        </g>
      </g>
    ),
  });
  items.push({ id: 'gazebo', x0: PARK.gazebo.x, x1: PARK.gazebo.x + 1.6, y0: PARK.gazebo.y, y1: PARK.gazebo.y + 1.6, node: <Gazebo {...PARK.gazebo} /> });
  items.push({ id: 'playground', x0: PARK.playground.x, x1: PARK.playground.x + 3, y0: PARK.playground.y, y1: PARK.playground.y + 2, node: <Playground {...PARK.playground} /> });
  items.push({ id: 'court', x0: PARK.court.x + PARK.court.w - 0.4, x1: PARK.court.x + PARK.court.w, y0: PARK.court.y + 0.9, y1: PARK.court.y + 1.6, node: <Court {...PARK.court} /> });
  items.push({ id: 'train', x0: RAIL_X, x1: RAIL_X + 0.9, y0: 11, y1: 15.6, node: <Train x={RAIL_X + 0.05} y={11} /> });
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
          <g className="anim-breathe">
            <Villager look={v.look} pose={v.pose} scale={v.look.type === 'avatar' ? 0.72 : 0.95} />
          </g>
        </g>
      ),
    });
  });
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
  playerName: string;
  onHover: (id: string | null) => void;
}

const ObjectLayer = memo(function ObjectLayer(p: WorldProps) {
  const { house, avatar, myPlotId, friends, onGo, onFriend, onHover } = p;
  const scenery = useMemo(() => sceneryItems(onGo, onHover), [onGo, onHover]);
  const sorted = useMemo(
    () => depthSort([...scenery, ...plotItems({ house, avatar, myPlotId, friends, onGo, onFriend })]),
    [scenery, house, avatar, myPlotId, friends, onGo, onFriend],
  );
  return (
    <g>
      {sorted.map((d) => (
        <g key={d.id}>{d.node}</g>
      ))}
    </g>
  );
});

function Tag({ x, y, text, tone = '#fffaf3', ring = '#e9dccb', size = 9.5 }: { x: number; y: number; text: string; tone?: string; ring?: string; size?: number }) {
  const w = text.length * size * 0.58 + 18;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-size - 2} width={w} height={size * 2 + 2} rx={size + 1} fill={tone} stroke={ring} strokeWidth={1.5} />
      <text textAnchor="middle" y={size * 0.38} fontSize={size} fontWeight={800} fill="#39473e" style={{ fontFamily: 'var(--font-display)' }}>
        {text}
      </text>
    </g>
  );
}

const LabelLayer = memo(function LabelLayer({ myPlotId, friends, playerName }: { myPlotId: number; friends: TownFriend[]; playerName: string }) {
  return (
    <g pointerEvents="none" aria-hidden>
      {BUILDINGS.map((b) => {
        const r = buildingBounds(b);
        const [sx, sy] = iso(b.x + b.w / 2, r.y1, 0);
        return <Tag key={b.id} x={sx} y={sy + 12} text={b.name} ring="#a8dcb6" />;
      })}
      {NEIGHBORHOODS.map((n) => {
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
        const isMine = p.id === myPlotId;
        const friend = friends.find((f) => f.plot_id === p.id);
        if (!isMine && !friend) return null;
        const [sx, sy] = iso(p.x + PLOT_SIZE, p.y + PLOT_SIZE, 0);
        const text = isMine ? (playerName ? `${playerName.slice(0, 12)}’s home` : 'Your home') : friend!.display_name.slice(0, 14);
        return <Tag key={p.id} x={sx - 30} y={sy + 4} text={text} tone={isMine ? '#f9bdd1' : '#fffaf3'} ring={isMine ? '#e58aab' : '#e9dccb'} size={9} />;
      })}
    </g>
  );
});

const AmbientLayer = memo(function AmbientLayer() {
  return (
    <g pointerEvents="none">
      <ButterflyFlock x={16} y={13} colors={['#f7a7bf', '#ffd86b']} />
      <ButterflyFlock x={3} y={24} colors={['#c6b3f2']} />
      <ButterflyFlock x={30} y={12.5} colors={['#9fd3f0', '#f7a7bf']} />
    </g>
  );
});

const TOWN_CSS = `
.tw-walk { animation-name: tw-walk; animation-timing-function: linear; animation-iteration-count: infinite; }
@keyframes tw-walk { 0% { transform: translate(0,0); } 46% { transform: translate(var(--dx), var(--dy)); } 50% { transform: translate(var(--dx), var(--dy)); } 96% { transform: translate(0,0); } 100% { transform: translate(0,0); } }
.tw-hit { cursor: pointer; outline: none; }
.tw-hit .tw-body { transition: filter .2s ease; }
.tw-hit:hover .tw-body, .tw-hit:focus-visible .tw-body { filter: brightness(1.06) drop-shadow(0 0 5px #fff6c9) drop-shadow(0 0 2px #fff); }
@media (prefers-reduced-motion: reduce) { .tw-walk { animation: none !important; } }
`;

/** The whole town. Pure and memoised: only plot/friend changes re-render objects. */
export const TownWorld = memo(function TownWorld(p: WorldProps) {
  return (
    <g>
      <style>{TOWN_CSS}</style>
      <MaterialDefs />
      <GroundLayer />
      <ObjectLayer {...p} />
      <AmbientLayer />
      <LabelLayer myPlotId={p.myPlotId} friends={p.friends} playerName={p.playerName} />
    </g>
  );
});

/** Screen position (world units) of a plot's centre, for camera focus. */
export function plotCentre(plotId: number) {
  const p = PLOTS.find((q) => q.id === plotId) ?? PLOTS[0];
  const [x, y] = iso(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE / 2, 40);
  return { x, y };
}
