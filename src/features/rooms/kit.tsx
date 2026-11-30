/**
 * Study-room construction kit: the diorama shell (floating island, floor,
 * back walls, windows with little outdoor views) plus room-only props drawn
 * with the shared isometric primitives. Rooms are described as data in
 * ./scenes.tsx and rendered by <RoomScene> in ./RoomScene.tsx.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Ball, Box, Cyl, FaceX, FaceY, Shadow, Top, iso, pts, shade, tol } from '@/assets/draw';
import type { VillagerLook } from '@/features/town/layout';
import type { VillagerPose } from '@/features/town/villagers';

/* ───────── room description types ───────── */
export type FloorPattern = 'planks' | 'checker' | 'carpet' | 'grass' | 'deck' | 'stone' | 'herring';
export type WallPattern = 'plain' | 'stripe' | 'dots' | 'wainscot' | 'brick' | 'logs' | 'glass' | 'stars' | 'panel';
export type View = 'garden' | 'sea' | 'forest' | 'city' | 'country' | 'night' | 'meadow';

export interface WallStyle {
  color: string;
  pattern?: WallPattern;
  accent?: string;
}
export interface WindowSpec {
  wall: 'back' | 'left';
  at: number;
  span?: number;
  view: View;
  shape?: 'square' | 'arch' | 'round';
  curtain?: string;
  /** slowly scrolling scenery (train) */
  moving?: boolean;
}
export interface DecorSpec {
  wall: 'back' | 'left';
  at: number;
  /** catalog wall-decor id (rendered with WallDecorArt) or a custom face drawing (32×H face space, 0 at the top) */
  item?: string;
  color?: number;
  draw?: ReactNode;
}
export interface ItemSpec {
  item: string;
  x: number;
  y: number;
  rot?: 0 | 1;
  color?: number;
}
export interface PropSpec {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  node: ReactNode;
  /** flat props (rugs, blankets) are drawn under everything else */
  flat?: boolean;
  /** depth tie-break nudge (things resting on furniture) */
  bias?: number;
}
export interface SeatSpec {
  x: number;
  y: number;
  /** height the character sits at (chair seat / cushion) */
  z?: number;
  /** what this seat is for — decides the pose for focusing members */
  act?: 'desk' | 'read' | 'chat';
}
export interface NpcSpec {
  look: VillagerLook;
  x: number;
  y: number;
  z?: number;
  pose: VillagerPose;
  scale?: number;
}
export interface RoomSpec {
  w: number;
  d: number;
  floor: { color: string; pattern: FloorPattern; accent?: string };
  /** back (y = 0) and left (x = 0) walls; omit for open-air spaces */
  walls?: { back?: WallStyle; left?: WallStyle; height?: number };
  island: 'grass' | 'sand' | 'stone' | 'roof';
  backdrop?: ReactNode;
  windows?: WindowSpec[];
  decor?: DecorSpec[];
  items?: ItemSpec[];
  props?: PropSpec[];
  /** member seats, in assignment order (first member → first seat) */
  seats: SeatSpec[];
  npcs?: NpcSpec[];
  pet?: { x: number; y: number };
  ambient?: Array<'butterflies' | 'gulls' | 'leaves'>;
}

export const WALL_T = 0.2;

/* ───────── floor ───────── */
export function FloorPatternDef({ id, floor }: { id: string; floor: RoomSpec['floor'] }) {
  const c = floor.color;
  const a = floor.accent ?? shade(c, -0.08);
  const line = shade(c, -0.4);
  switch (floor.pattern) {
    case 'planks':
      return (
        <pattern id={id} width={32} height={16} patternUnits="userSpaceOnUse">
          <rect width={32} height={16} fill={c} />
          <rect y={8} width={32} height={8} fill={a} opacity={0.5} />
          <path d="M0 8 H32 M0 16 H32 M12 0 v8 M28 8 v8" stroke={line} strokeOpacity={0.28} strokeWidth={0.8} />
        </pattern>
      );
    case 'herring':
      return (
        <pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse">
          <rect width={16} height={16} fill={c} />
          <path d="M0 8 L8 0 M8 16 L16 8 M0 8 L8 16 M8 0 L16 8" stroke={line} strokeOpacity={0.25} strokeWidth={0.8} />
          <path d="M8 0 L16 8 L8 16 Z" fill={a} opacity={0.35} />
        </pattern>
      );
    case 'deck':
      return (
        <pattern id={id} width={32} height={10} patternUnits="userSpaceOnUse">
          <rect width={32} height={10} fill={c} />
          <path d="M0 10 H32 M20 0 v10" stroke={line} strokeOpacity={0.3} strokeWidth={0.9} />
          <circle cx={3} cy={5} r={0.7} fill={line} opacity={0.4} />
        </pattern>
      );
    case 'checker':
      return (
        <pattern id={id} width={32} height={32} patternUnits="userSpaceOnUse">
          <rect width={32} height={32} fill={c} />
          <rect width={16} height={16} fill={a} />
          <rect x={16} y={16} width={16} height={16} fill={a} />
        </pattern>
      );
    case 'carpet':
      return (
        <pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse">
          <rect width={16} height={16} fill={c} />
          <circle cx={4} cy={4} r={1.2} fill={a} />
          <circle cx={12} cy={12} r={1.2} fill={a} />
        </pattern>
      );
    case 'stone':
      return (
        <pattern id={id} width={32} height={32} patternUnits="userSpaceOnUse">
          <rect width={32} height={32} fill={shade(c, -0.1)} />
          <rect x={1} y={1} width={14} height={14} rx={3} fill={c} />
          <rect x={17} y={1} width={14} height={14} rx={3} fill={a} />
          <rect x={1} y={17} width={14} height={14} rx={3} fill={a} />
          <rect x={17} y={17} width={14} height={14} rx={3} fill={c} />
        </pattern>
      );
    case 'grass':
    default:
      return (
        <pattern id={id} width={64} height={64} patternUnits="userSpaceOnUse">
          <rect width={64} height={64} fill={c} />
          <rect width={32} height={32} fill={a} />
          <rect x={32} y={32} width={32} height={32} fill={a} />
          <path d="M10 22 l2 -5 l2 5 M44 50 l2 -5 l2 5 M40 14 l2 -4 l2 4" stroke={shade(c, -0.25)} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        </pattern>
      );
  }
}

/** Floating garden island + the room's floor slab. */
export function Island({ spec, floorFill }: { spec: RoomSpec; floorFill: string }) {
  const { w, d } = spec;
  const top = { grass: '#9ddc7f', sand: '#f8e6b8', stone: '#e9e1d6', roof: '#dcd3c7' }[spec.island];
  const side = { grass: '#d9a66f', sand: '#e8c98f', stone: '#c9bcab', roof: '#c4b7a6' }[spec.island];
  const m = 0.45;
  const [cx, cy] = iso(w / 2, d / 2, -24);
  const flowers = spec.island === 'grass';
  return (
    <g>
      <ellipse cx={cx} cy={cy + 26} rx={(w + d) * 22} ry={(w + d) * 8} fill="#2f4a3a" opacity={0.09} />
      <Box x={-m} y={-m} z={-20} w={w + m * 2} d={d + m * 2} h={14} c={side} top={top} />
      {/* soil roots peeking out of the island */}
      <FaceY x={-m} y={d + m} z={-6}>
        {Array.from({ length: Math.round(w + m * 2) }).map((_, i) => (
          <path key={i} d={`M${i * 32 + 10} 14 q4 6 0 10`} stroke={shade(side, -0.3)} strokeOpacity={0.35} fill="none" />
        ))}
      </FaceY>
      <Box x={0} y={0} z={-6} w={w} d={d} h={6} c={shade(spec.floor.color, -0.12)} top={spec.floor.color} />
      <Top x={0} y={0} z={0.05}>
        <rect width={w * 32} height={d * 32} fill={floorFill} />
        {/* ambient occlusion along the back walls */}
        {spec.walls?.back && <rect width={w * 32} height={6} fill="#2f4a3a" opacity={0.08} />}
        {spec.walls?.left && <rect width={6} height={d * 32} fill="#2f4a3a" opacity={0.08} />}
      </Top>
      {flowers && (
        <Top x={0} y={0} z={-5.9}>
          {Array.from({ length: Math.round(w * 2) }).map((_, i) => (
            <g key={`f${i}`} transform={`translate(${i * 16 + 6} ${d * 32 + 8 + (i % 2) * 4})`}>
              <circle r={2.4} fill={['#f7a7bf', '#ffd86b', '#fff', '#c6b3f2'][i % 4]} />
              <circle r={0.9} fill="#f2bd4b" />
            </g>
          ))}
          {Array.from({ length: Math.round(d * 2) }).map((_, i) => (
            <g key={`g${i}`} transform={`translate(${w * 32 + 8 + (i % 2) * 4} ${i * 16 + 6})`}>
              <circle r={2.4} fill={['#fff', '#f7a7bf', '#c6b3f2', '#ffd86b'][i % 4]} />
              <circle r={0.9} fill="#f2bd4b" />
            </g>
          ))}
        </Top>
      )}
    </g>
  );
}

/* ───────── walls ───────── */
function WallFace({ len, h, style }: { len: number; h: number; style: WallStyle }) {
  const W = len * 32;
  const c = style.color;
  const a = style.accent ?? shade(c, -0.08);
  const line = shade(c, -0.45);
  switch (style.pattern) {
    case 'stripe':
      return (
        <g>
          {Array.from({ length: len * 4 }).map((_, i) => (i % 2 ? <rect key={i} x={i * 8} y={0} width={8} height={h} fill={a} opacity={0.6} /> : null))}
          <rect x={0} y={h - 30} width={W} height={30} fill={shade(c, -0.06)} />
          <rect x={0} y={h - 31} width={W} height={3} fill="#fffaf3" />
        </g>
      );
    case 'dots':
      return (
        <g>
          {Array.from({ length: len * 3 }).map((_, i) =>
            Array.from({ length: Math.floor(h / 14) }).map((__, j) => <circle key={`${i}-${j}`} cx={i * 10.7 + (j % 2) * 5 + 3} cy={j * 14 + 7} r={1.6} fill={a} />),
          )}
          <rect x={0} y={h - 8} width={W} height={8} fill="#fffaf3" opacity={0.8} />
        </g>
      );
    case 'wainscot':
    case 'panel':
      return (
        <g>
          <rect x={0} y={h - 36} width={W} height={36} fill={a} />
          {Array.from({ length: len * 2 }).map((_, i) => (
            <rect key={i} x={i * 16 + 3} y={h - 31} width={10} height={24} rx={2} fill="none" stroke={line} strokeOpacity={0.25} />
          ))}
          <rect x={0} y={h - 38} width={W} height={3} fill={shade(a, 0.25)} />
          {style.pattern === 'panel' &&
            Array.from({ length: len }).map((_, i) => <path key={`p${i}`} d={`M${i * 32 + 16} 6 v${h - 48}`} stroke={line} strokeOpacity={0.12} />)}
        </g>
      );
    case 'brick':
      return (
        <g>
          {Array.from({ length: Math.ceil(h / 8) }).map((_, r) =>
            Array.from({ length: len * 2 + 1 }).map((__, k) => (
              <rect key={`${r}-${k}`} x={k * 16 - (r % 2) * 8 + 1} y={r * 8 + 1} width={14} height={6} rx={1.5} fill={(r + k) % 3 ? a : shade(c, 0.08)} opacity={0.7} />
            )),
          )}
        </g>
      );
    case 'logs':
      return (
        <g>
          {Array.from({ length: Math.ceil(h / 12) }).map((_, r) => (
            <g key={r}>
              <rect x={0} y={r * 12} width={W} height={11} rx={5.5} fill={r % 2 ? a : c} />
              <path d={`M4 ${r * 12 + 4} h${W - 8}`} stroke="#fff" strokeOpacity={0.18} />
              <path d={`M0 ${r * 12 + 11.5} h${W}`} stroke={line} strokeOpacity={0.35} />
            </g>
          ))}
        </g>
      );
    case 'glass':
      return (
        <g>
          {Array.from({ length: len * 2 + 1 }).map((_, i) => (
            <rect key={i} x={i * 16 - 1.5} y={0} width={3} height={h} fill="#fffaf3" />
          ))}
          {[h * 0.33, h * 0.66].map((y) => (
            <rect key={y} x={0} y={y} width={W} height={3} fill="#fffaf3" />
          ))}
          {Array.from({ length: len }).map((_, i) => (
            <path key={`h${i}`} d={`M${i * 32 + 4} ${h * 0.3} l10 -14`} stroke="#fff" strokeWidth={2.5} strokeLinecap="round" opacity={0.7} />
          ))}
        </g>
      );
    case 'stars':
      return (
        <g>
          {Array.from({ length: len * 2 }).map((_, i) =>
            Array.from({ length: Math.floor(h / 22) }).map((__, j) => (
              <path key={`${i}-${j}`} transform={`translate(${i * 16 + 8 + (j % 2) * 6} ${j * 22 + 10})`} d="M0 -3.5 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1z" fill={a} />
            )),
          )}
          <rect x={0} y={h - 8} width={W} height={8} fill="#fffaf3" opacity={0.7} />
        </g>
      );
    default:
      return <rect x={0} y={h - 8} width={W} height={8} fill="#fffaf3" opacity={0.75} />;
  }
}

/** Outdoor view seen through a window, drawn inside (x, y, w, h). */
function WindowView({ x, y, w, h, view, moving }: { x: number; y: number; w: number; h: number; view: View; moving?: boolean }) {
  const sky = view === 'night' ? '#8f9fd8' : view === 'sea' ? '#bfe9fb' : '#c9eefb';
  const hill = { garden: '#9ddc7f', forest: '#6dbd74', city: '#b8e3a4', country: '#a8dc8a', meadow: '#b2e69a', sea: '#7cc6e6', night: '#7f8fc6' }[view];
  const scenery = (ox: number) => (
    <g transform={`translate(${ox} 0)`}>
      {view === 'sea' ? (
        <g>
          <rect x={x} y={y + h * 0.6} width={w * 2} height={h * 0.4} fill="#7cc6e6" />
          <path d={`M${x + 4} ${y + h * 0.75} q4 -3 8 0 M${x + w * 0.6} ${y + h * 0.85} q4 -3 8 0`} stroke="#fff" strokeWidth={1.4} fill="none" />
          <path d={`M${x + w * 0.7} ${y + h * 0.6} l3 -9 l4 9z`} fill="#fffaf3" />
        </g>
      ) : view === 'night' ? (
        <g>
          {[0.2, 0.5, 0.8, 0.35, 0.65].map((t, i) => (
            <circle key={i} cx={x + w * t} cy={y + h * (0.15 + (i % 3) * 0.15)} r={1.1} fill="#fff" className="anim-twinkle" style={{ animationDelay: `${i * 0.5}s` }} />
          ))}
          <circle cx={x + w * 0.7} cy={y + h * 0.28} r={4} fill="#fff6d6" />
          <path d={`M${x} ${y + h} q${w * 0.3} -${h * 0.3} ${w * 0.6} -${h * 0.15} t${w * 0.8} 0 V${y + h}z`} fill={hill} />
        </g>
      ) : (
        <g>
          <path d={`M${x - 2} ${y + h} q${w * 0.3} -${h * 0.45} ${w * 0.6} -${h * 0.3} t${w * 0.9} -${h * 0.05} V${y + h}z`} fill={shade(hill, 0.15)} />
          <path d={`M${x - 2} ${y + h} q${w * 0.4} -${h * 0.25} ${w * 1.1} -${h * 0.12} V${y + h}z`} fill={hill} />
          {(view === 'forest' || view === 'garden' || view === 'country') &&
            [0.18, 0.62, 0.95].map((t, i) =>
              view === 'forest' ? (
                <path key={i} d={`M${x + w * t - 6} ${y + h * 0.78} l6 -${h * 0.38} l6 ${h * 0.38}z`} fill={i % 2 ? '#57ad82' : '#62b98b'} />
              ) : (
                <g key={i}>
                  <rect x={x + w * t - 1} y={y + h * 0.62} width={2} height={h * 0.16} fill="#b98458" />
                  <circle cx={x + w * t} cy={y + h * 0.58} r={w * 0.12} fill={i === 1 && view === 'garden' ? '#f7b9cf' : '#86cf6c'} />
                </g>
              ),
            )}
          {view === 'city' &&
            [0.1, 0.42, 0.7].map((t, i) => (
              <g key={i}>
                <rect x={x + w * t} y={y + h * (0.42 + (i % 2) * 0.1)} width={w * 0.22} height={h} fill={['#f8cbd8', '#fff1dc', '#cfe6f3'][i]} />
                <path d={`M${x + w * t - 1} ${y + h * (0.42 + (i % 2) * 0.1)} l${w * 0.12} -6 l${w * 0.12} 6z`} fill={['#ef9db7', '#e5896f', '#8eaad0'][i]} />
              </g>
            ))}
          {view === 'country' && <rect x={x + w * 0.3} y={y + h * 0.82} width={w * 0.5} height={h * 0.18} fill="#f7da7a" opacity={0.8} />}
        </g>
      )}
    </g>
  );
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={sky} />
      {view !== 'night' && (
        <g opacity={0.95}>
          <ellipse cx={x + w * 0.3} cy={y + h * 0.22} rx={w * 0.16} ry={h * 0.06} fill="#fff" />
          <ellipse cx={x + w * 0.4} cy={y + h * 0.19} rx={w * 0.1} ry={h * 0.06} fill="#fff" />
        </g>
      )}
      {moving ? (
        <g className="rm-scroll" style={{ '--rm-w': `${-w}px` } as CSSProperties}>
          {scenery(0)}
          {scenery(w)}
        </g>
      ) : (
        scenery(0)
      )}
    </g>
  );
}

function WindowArt({ w: win, len, h, clipId }: { w: WindowSpec; len: number; h: number; clipId: string }) {
  const span = win.span ?? 1;
  const u0 = (win.wall === 'left' ? len - win.at - span : win.at) * 32 + 4;
  const ww = span * 32 - 8;
  const top = Math.max(10, h - 78);
  const wh = Math.min(48, h - top - 26);
  const shape = win.shape ?? 'square';
  const r = shape === 'arch' ? ww / 2 : shape === 'round' ? Math.min(ww, wh) / 2 : 4;
  const frame = '#fffaf3';
  const round = shape === 'round';
  const fx = round ? u0 + ww / 2 - wh / 2 : u0;
  const fw = round ? wh : ww;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x={fx} y={top} width={fw} height={wh} rx={r} />
        </clipPath>
      </defs>
      <rect x={fx - 3} y={top - 3} width={fw + 6} height={wh + 6} rx={r + 3} fill={frame} {...tol(frame, 0.6)} />
      <g clipPath={`url(#${clipId})`}>
        <WindowView x={fx} y={top} w={fw} h={wh} view={win.view} moving={win.moving} />
        <path d={`M${fx + 4} ${top + wh - 6} l${fw * 0.4} ${-wh * 0.5}`} stroke="#fff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
      </g>
      {!round && <path d={`M${fx + fw / 2} ${top} v${wh} M${fx} ${top + wh / 2 + (shape === 'arch' ? 4 : 0)} h${fw}`} stroke={frame} strokeWidth={2.2} />}
      {win.curtain && (
        <g>
          <path d={`M${fx - 4} ${top - 5} q${fw * 0.18} ${wh * 0.5} ${fw * 0.08} ${wh + 8} h-6 z`} fill={win.curtain} {...tol(win.curtain)} />
          <path d={`M${fx + fw + 4} ${top - 5} q${-fw * 0.18} ${wh * 0.5} ${-fw * 0.08} ${wh + 8} h6 z`} fill={win.curtain} {...tol(win.curtain)} />
        </g>
      )}
      {/* sill with a sprout */}
      <rect x={fx - 5} y={top + wh + 2} width={fw + 10} height={4} rx={2} fill={shade(frame, -0.08)} {...tol(frame, 0.5)} />
      {span > 0 && !round && (
        <g transform={`translate(${fx + fw - 8} ${top + wh + 2})`}>
          <path d="M-3 0 h6 l-1 -5 h-4z" fill="#e8a27f" />
          <path d="M0 -5 q-4 -4 -2 -8 M0 -5 q4 -3 3 -7" stroke="#57ad82" strokeWidth={1.4} fill="none" />
        </g>
      )}
    </g>
  );
}

export function Walls({ spec, uid, decorNode }: { spec: RoomSpec; uid: string; decorNode: (d: DecorSpec) => ReactNode }) {
  const walls = spec.walls;
  if (!walls) return null;
  const H = walls.height ?? 96;
  const { w, d } = spec;
  const wins = spec.windows ?? [];
  const decor = spec.decor ?? [];
  const glassOpacity = (s?: WallStyle) => (s?.pattern === 'glass' ? 0.5 : 1);
  return (
    <g>
      {walls.left && (
        <g>
          <g opacity={glassOpacity(walls.left)}>
            <Box x={0} y={0} z={0} w={WALL_T} d={d} h={H} c={walls.left.color} />
          </g>
          <FaceX x={WALL_T} y={d} z={H}>
            <WallFace len={d} h={H} style={walls.left} />
            {wins
              .filter((x) => x.wall === 'left')
              .map((x, i) => (
                <WindowArt key={i} w={x} len={d} h={H} clipId={`${uid}wl${i}`} />
              ))}
          </FaceX>
          {decor
            .filter((x) => x.wall === 'left')
            .map((x, i) => (
              <FaceX key={i} x={WALL_T} y={x.at + 1} z={H}>
                {decorNode(x)}
              </FaceX>
            ))}
        </g>
      )}
      {walls.back && (
        <g>
          <g opacity={glassOpacity(walls.back)}>
            <Box x={0} y={0} z={0} w={w} d={WALL_T} h={H} c={walls.back.color} />
          </g>
          <FaceY x={0} y={WALL_T} z={H}>
            <WallFace len={w} h={H} style={walls.back} />
            {wins
              .filter((x) => x.wall === 'back')
              .map((x, i) => (
                <WindowArt key={i} w={x} len={w} h={H} clipId={`${uid}wb${i}`} />
              ))}
          </FaceY>
          {decor
            .filter((x) => x.wall === 'back')
            .map((x, i) => (
              <FaceY key={i} x={x.at} y={WALL_T} z={H}>
                {decorNode(x)}
              </FaceY>
            ))}
        </g>
      )}
    </g>
  );
}

/* ───────── room props ───────── */
export function Mug({ x, y, z, c = '#fffaf3', steam = true }: { x: number; y: number; z: number; c?: string; steam?: boolean }) {
  const [sx, sy] = iso(x, y, z + 7);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.06} h={7} c={c} top="#b98458" />
      <path d={`M${iso(x + 0.06, y, z + 5).join(' ')} a2.4 2.4 0 1 1 0 -0.1`} fill="none" stroke={shade(c, -0.3)} strokeWidth={1} />
      {steam && <path d={`M${sx} ${sy - 2} q-3 -4 0 -7 q3 -3 0 -7`} stroke="#fff" strokeWidth={1.6} fill="none" strokeLinecap="round" className="anim-steam" style={{ animationDuration: '4s' }} />}
    </g>
  );
}

export function BookStack({ x, y, z, n = 3 }: { x: number; y: number; z: number; n?: number }) {
  const cols = ['#ef6f86', '#57ad82', '#9fd3f0', '#ffd86b', '#c6b3f2'];
  return (
    <g>
      {Array.from({ length: n }).map((_, i) => (
        <Box key={i} x={x - 0.12 + (i % 2) * 0.03} y={y - 0.09} z={z + i * 3} w={0.26} d={0.18} h={3} c={cols[(i + Math.round(x * 3)) % cols.length]} top="#fffaf3" />
      ))}
    </g>
  );
}

export function Laptop({ x, y, z, c = '#c6b3f2' }: { x: number; y: number; z: number; c?: string }) {
  return (
    <g>
      <Box x={x - 0.16} y={y - 0.1} z={z} w={0.32} d={0.22} h={1.5} c={c} />
      <FaceY x={x - 0.15} y={y - 0.09} z={z + 15}>
        <rect x={0} y={0} width={9.6} height={14} rx={1.5} fill={c} {...tol(c)} />
        <rect x={1.2} y={1.2} width={7.2} height={10} rx={1} fill="#e9f8fd" />
        <path d="M2.5 4 h4 M2.5 6.5 h3" stroke="#9fb6e0" strokeWidth={0.8} />
      </FaceY>
    </g>
  );
}

export function TableLamp({ x, y, z, c = '#57ad82' }: { x: number; y: number; z: number; c?: string }) {
  const [sx, sy] = iso(x, y, z + 20);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.07} h={2} c="#f2bd4b" />
      <Cyl cx={x} cy={y} z={z + 2} r={0.015} h={14} c="#f2bd4b" />
      <path d={`M${sx - 9} ${sy + 5} q9 -12 18 0 z`} fill={c} {...tol(c)} />
      <ellipse cx={sx} cy={sy + 6} rx={13} ry={5} fill="#fff4c2" opacity={0.55} className="anim-glow" />
    </g>
  );
}

/** Low study table (library / train / cabin), w × d tiles at (x, y). */
export function StudyTable({ x, y, w, d, c = '#e0ad7c', h = 30 }: { x: number; y: number; w: number; d: number; c?: string; h?: number }) {
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={Math.max(w, d) * 0.5} />
      {[
        [0.1, 0.1],
        [w - 0.18, 0.1],
        [0.1, d - 0.18],
        [w - 0.18, d - 0.18],
      ].map(([a, b], i) => (
        <Box key={i} x={x + a} y={y + b} z={0} w={0.08} d={0.08} h={h - 4} c={shade(c, -0.12)} />
      ))}
      <Box x={x} y={y} z={h - 4} w={w} d={d} h={4} c={c} />
    </g>
  );
}

export function Chalkboard({ len, h, lines = 'study' }: { len: number; h: number; lines?: 'study' | 'menu' }) {
  const W = len * 32 - 12;
  const top = Math.max(10, h - 82);
  const bh = 44;
  const board = lines === 'menu' ? '#5f7a6d' : '#6f9e86';
  return (
    <g>
      <rect x={6 - 3} y={top - 3} width={W + 6} height={bh + 6} rx={4} fill="#d9a77c" {...tol('#d9a77c')} />
      <rect x={6} y={top} width={W} height={bh} rx={2} fill={board} />
      {lines === 'menu' ? (
        <g stroke="#fffaf3" strokeWidth={1.3} strokeLinecap="round" opacity={0.9} fill="none">
          <path d={`M14 ${top + 9} h${W * 0.35}`} strokeWidth={2} />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M14 ${top + 17 + i * 6.5} h${W * 0.45} M${W - 14} ${top + 17 + i * 6.5} h6`} />
          ))}
          <circle cx={W - 18} cy={top + 10} r={4} stroke="#f7a7bf" />
        </g>
      ) : (
        <g stroke="#fffaf3" strokeWidth={1.3} strokeLinecap="round" opacity={0.9} fill="none">
          <path d={`M14 ${top + 10} q6 -5 12 0 t12 0`} />
          <path d={`M14 ${top + 20} h${W * 0.3} M14 ${top + 27} h${W * 0.22} M14 ${top + 34} h${W * 0.26}`} />
          <path d={`M${W * 0.55} ${top + 34} l8 -12 l8 8 l8 -14`} stroke="#ffd86b" />
          <circle cx={W * 0.86} cy={top + 13} r={5} stroke="#f7a7bf" />
          <path d={`M${W * 0.86 - 2} ${top + 13} l1.6 1.6 l3 -3.5`} stroke="#f7a7bf" />
        </g>
      )}
      <rect x={10} y={top + bh} width={W - 8} height={3} rx={1.5} fill="#c08955" />
      <rect x={18} y={top + bh - 2} width={6} height={2} rx={1} fill="#fffaf3" />
    </g>
  );
}

export function Globe({ x, y, z }: { x: number; y: number; z: number }) {
  const [sx, sy] = iso(x, y, z + 16);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.08} h={3} c="#b98458" />
      <path d={`M${sx} ${sy + 12} v-4`} stroke="#b98458" strokeWidth={1.6} />
      <circle cx={sx} cy={sy} r={8} fill="#9fd3f0" {...tol('#9fd3f0')} />
      <path d={`M${sx - 5} ${sy - 3} q3 -3 5 0 q1 3 -2 4z M${sx + 1} ${sy + 3} q4 -1 4 2 q-3 2 -4 -2z`} fill="#86cf6c" />
      <path d={`M${sx - 9} ${sy + 3} a9 9 0 0 0 16 -8`} stroke="#f2bd4b" strokeWidth={1.2} fill="none" />
    </g>
  );
}

export function EspressoMachine({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g>
      <Box x={x - 0.22} y={y - 0.16} z={z} w={0.44} d={0.32} h={18} c="#e9e3f1" />
      <FaceY x={x - 0.22} y={y + 0.16} z={z + 18}>
        <rect x={3} y={4} width={8} height={5} rx={2} fill="#fffaf3" />
        <circle cx={7} cy={13} r={1.4} fill="#ef6f86" />
      </FaceY>
      <Cyl cx={x + 0.1} cy={y + 0.05} z={z + 18} r={0.05} h={6} c="#f2bd4b" />
      <Mug x={x} y={y + 0.12} z={z} c="#f7a7bf" />
    </g>
  );
}

export function CakeStand({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.02} h={10} c="#e9e3da" />
      <Cyl cx={x} cy={y} z={z + 10} r={0.2} h={1.5} c="#fffaf3" />
      <Cyl cx={x} cy={y} z={z + 11.5} r={0.13} h={8} c="#f7b9cf" top="#fff6e9" />
      <Ball cx={x} cy={y} z={z + 22} r={2.4} c="#ef6f86" />
      <Cyl cx={x + 0.12} cy={y + 0.16} z={z} r={0.07} h={4} c="#ffd86b" top="#fff6e9" />
    </g>
  );
}

/** Cushioned double seat for the train carriage, facing the viewer. */
export function TrainSeat({ x, y, c = '#8fc1a9' }: { x: number; y: number; c?: string }) {
  return (
    <g>
      <Shadow cx={x + 0.5} cy={y + 0.35} r={0.5} />
      <Box x={x} y={y} z={0} w={1} d={0.6} h={14} c={shade(c, -0.12)} />
      <Box x={x} y={y - 0.05} z={14} w={1} d={0.16} h={34} c={c} />
      <Box x={x + 0.04} y={y + 0.12} z={14} w={0.92} d={0.46} h={5} c={shade(c, 0.12)} />
      <Box x={x} y={y - 0.06} z={48} w={1} d={0.18} h={5} c="#fffaf3" />
    </g>
  );
}

export function Blanket({ x, y, w, d, c }: { x: number; y: number; w: number; d: number; c: string }) {
  return (
    <Top x={x} y={y} z={0.6}>
      <rect width={w * 32} height={d * 32} rx={4} fill={c} {...tol(c)} />
      {Array.from({ length: Math.round(w * 4) }).map((_, i) => (i % 2 ? <rect key={i} x={i * 8} y={0} width={8} height={d * 32} fill="#fffaf3" opacity={0.6} /> : null))}
      {Array.from({ length: Math.round(d * 4) }).map((_, i) => (i % 2 ? <rect key={`r${i}`} x={0} y={i * 8} width={w * 32} height={8} fill="#fffaf3" opacity={0.35} /> : null))}
    </Top>
  );
}

export function Rug({ x, y, w, d, c, round }: { x: number; y: number; w: number; d: number; c: string; round?: boolean }) {
  return (
    <Top x={x} y={y} z={0.4}>
      {round ? (
        <g>
          <ellipse cx={w * 16} cy={d * 16} rx={w * 16} ry={d * 16} fill={c} {...tol(c)} />
          <ellipse cx={w * 16} cy={d * 16} rx={w * 16 - 7} ry={d * 16 - 7} fill="none" stroke="#fffaf3" strokeWidth={2} strokeDasharray="4 4" opacity={0.85} />
        </g>
      ) : (
        <g>
          <rect width={w * 32} height={d * 32} rx={6} fill={c} {...tol(c)} />
          <rect x={6} y={6} width={w * 32 - 12} height={d * 32 - 12} rx={4} fill="none" stroke="#fffaf3" strokeWidth={2} opacity={0.8} />
          <rect x={12} y={12} width={w * 32 - 24} height={d * 32 - 24} rx={3} fill={shade(c, 0.15)} />
        </g>
      )}
    </Top>
  );
}

export function Cushion({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.3} />
      <Cyl cx={x} cy={y} z={0} r={0.28} h={6} c={c} />
      <path d={`M${iso(x - 0.15, y, 6).join(' ')} L${iso(x + 0.15, y, 6).join(' ')}`} stroke={shade(c, -0.3)} strokeOpacity={0.4} />
    </g>
  );
}

export function Telescope({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 30);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.3} />
      <path d={`M${iso(x - 0.2, y + 0.2, 0).join(' ')} L${sx} ${sy} L${iso(x + 0.2, y + 0.2, 0).join(' ')} M${sx} ${sy} L${iso(x, y - 0.25, 0).join(' ')}`} stroke="#b98458" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <g transform={`translate(${sx} ${sy}) rotate(-32)`}>
        <rect x={-14} y={-5} width={30} height={10} rx={4} fill="#c6b3f2" {...tol('#c6b3f2')} />
        <rect x={14} y={-6.5} width={6} height={13} rx={2} fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M-10 -3 h20" stroke="#fff" strokeOpacity={0.6} />
      </g>
    </g>
  );
}

export function PottingBench({ x, y, w = 2 }: { x: number; y: number; w?: number }) {
  const sprout = (i: number) => {
    const px = x + 0.25 + i * 0.4;
    const py = y + 0.3;
    const [sx, sy] = iso(px, py, 34);
    return (
      <g key={i}>
        <Cyl cx={px} cy={py} z={26} r={0.1} h={8} c="#e8a27f" top="#8b6a55" />
        <path d={`M${sx} ${sy} v-6`} stroke="#57ad82" strokeWidth={1.4} />
        <path d={`M${sx} ${sy - 5} q-5 -2 -6 -6 q5 0 6 6z M${sx} ${sy - 6} q4 -4 7 -3 q-2 4 -7 3z`} fill={i % 2 ? '#86cf6c' : '#9ddc7f'} />
        {i % 3 === 1 && <circle cx={sx + 2} cy={sy - 9} r={2} fill="#f7a7bf" />}
      </g>
    );
  };
  return (
    <g>
      <StudyTable x={x} y={y} w={w} d={0.62} c="#e0ad7c" h={26} />
      <Box x={x + 0.1} y={y + 0.1} z={8} w={w - 0.2} d={0.45} h={2} c="#c08955" />
      {Array.from({ length: Math.round(w * 2.4) }).map((_, i) => sprout(i))}
    </g>
  );
}

export function WateringCan({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 8);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.14} />
      <Cyl cx={x} cy={y} z={0} r={0.1} h={10} c="#9fd3f0" />
      <path d={`M${sx + 5} ${sy} l8 -7`} stroke="#9fd3f0" strokeWidth={2.4} strokeLinecap="round" />
      <path d={`M${sx - 4} ${sy - 6} q4 -7 8 0`} stroke="#6cb9d8" strokeWidth={1.4} fill="none" />
    </g>
  );
}

export function StringLights({ a, b, z, sag = 14 }: { a: [number, number]; b: [number, number]; z: number; sag?: number }) {
  const [x1, y1] = iso(a[0], a[1], z);
  const [x2, y2] = iso(b[0], b[1], z);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sag;
  const bulbs = 7;
  return (
    <g>
      <path d={`M${x1} ${y1} Q${mx} ${my + sag} ${x2} ${y2}`} stroke="#8a776c" strokeWidth={0.9} fill="none" />
      {Array.from({ length: bulbs }).map((_, i) => {
        const t = (i + 1) / (bulbs + 1);
        const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
        const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (my + sag) + t * t * y2;
        return (
          <g key={i}>
            <circle cx={x} cy={y + 3} r={5} fill="#fff4c2" opacity={0.35} className="anim-glow" style={{ animationDelay: `${i * 0.4}s` }} />
            <circle cx={x} cy={y + 3} r={2.2} fill={['#ffd86b', '#f7a7bf', '#a8dcb6', '#9fd3f0'][i % 4]} />
          </g>
        );
      })}
    </g>
  );
}

export function Pole({ x, y, h = 70 }: { x: number; y: number; h?: number }) {
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.08} />
      <Cyl cx={x} cy={y} z={0} r={0.035} h={h} c="#b98458" />
    </g>
  );
}

export function Parasol({ x, y, c, z = 0 }: { x: number; y: number; c: string; z?: number }) {
  const [ux, uy] = iso(x, y, z + 58);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.025} h={58} c="#e9e3da" />
      <path d={`M${ux - 30} ${uy + 10} Q${ux} ${uy - 18} ${ux + 30} ${uy + 10} q-7.5 -4 -15 0 q-7.5 -4 -15 0 q-7.5 -4 -15 0 q-7.5 -4 -15 0z`} fill={c} {...tol(c)} />
      <path d={`M${ux - 14} ${uy + 4} Q${ux - 4} ${uy - 10} ${ux} ${uy - 7}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1.4} fill="none" />
    </g>
  );
}

export function Surfboard({ x, y, c = '#f7a7bf' }: { x: number; y: number; c?: string }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g transform={`translate(${sx} ${sy}) rotate(-8)`}>
      <ellipse cx={0} cy={-26} rx={7} ry={27} fill={c} {...tol(c)} />
      <path d="M0 -50 v46" stroke="#fffaf3" strokeWidth={2} />
    </g>
  );
}

/** Pastel rooftops/skyline drawn behind an open-air room (beyond the back edge). */
export function Skyline({ w }: { w: number }) {
  const houses = Array.from({ length: Math.round(w) + 2 });
  return (
    <g opacity={0.95}>
      {houses.map((_, i) => {
        const x = -1 + i;
        const h = 30 + ((i * 37) % 4) * 14;
        const c = ['#f8cbd8', '#fff1dc', '#cfe6f3', '#e2d5f6', '#d4eef7'][i % 5];
        const r = ['#ef9db7', '#e5896f', '#8eaad0', '#b9a2e3', '#79c99e'][i % 5];
        return (
          <g key={i}>
            <Box x={x} y={-2.2} z={-10} w={0.9} d={0.9} h={h} c={c} />
            <FaceY x={x} y={-1.3} z={h - 10}>
              <rect x={7} y={8} width={6} height={7} rx={1.5} fill="#bfe6f5" />
              <rect x={17} y={8} width={6} height={7} rx={1.5} fill="#bfe6f5" />
            </FaceY>
            <polygon points={pts([iso(x - 0.05, -2.25, h - 10), iso(x + 0.95, -2.25, h - 10), iso(x + 0.95, -1.75, h + 6), iso(x - 0.05, -1.75, h + 6)])} fill={shade(r, 0.15)} {...tol(r)} />
            <polygon points={pts([iso(x - 0.05, -1.75, h + 6), iso(x + 0.95, -1.75, h + 6), iso(x + 0.95, -1.25, h - 10), iso(x - 0.05, -1.25, h - 10)])} fill={r} {...tol(r)} />
          </g>
        );
      })}
    </g>
  );
}

/** Sea + horizon behind the beach café. */
export function SeaBackdrop({ w, d }: { w: number; d: number }) {
  return (
    <g>
      <Top x={-1.5} y={-4} z={-14}>
        <rect width={(w + 3) * 32} height={4 * 32 - 4} rx={10} fill="#8fd6f2" />
        {Array.from({ length: 10 }).map((_, i) => (
          <path key={i} d={`M${20 + i * 26} ${18 + (i % 3) * 30} q6 -4 12 0 t12 0`} stroke="#fff" strokeWidth={2} fill="none" className="anim-shimmer" style={{ animationDelay: `${i * 0.5}s`, animationDuration: '5s' }} />
        ))}
      </Top>
      <Top x={-4} y={-1.5} z={-14}>
        <rect width={4 * 32 - 18} height={(d + 3) * 32} rx={10} fill="#8fd6f2" />
        {Array.from({ length: 6 }).map((_, i) => (
          <path key={i} d={`M${16 + (i % 2) * 40} ${30 + i * 34} q6 -4 12 0 t12 0`} stroke="#fff" strokeWidth={2} fill="none" className="anim-shimmer" style={{ animationDelay: `${i * 0.7}s`, animationDuration: '5s' }} />
        ))}
      </Top>
      {/* a sailing boat on the horizon */}
      <g transform={`translate(${iso(w * 0.6, -3.2, -12).join(' ')})`}>
        <g className="anim-bob" style={{ animationDuration: '6s' }}>
          <path d="M-12 0 q12 7 24 0 l-3 -4 h-18z" fill="#f7a7bf" {...tol('#f7a7bf')} />
          <path d="M0 -4 v-18 q9 7 2 18z" fill="#fffaf3" {...tol('#fffaf3')} />
        </g>
      </g>
    </g>
  );
}

/** Forest edge behind open-air or cabin rooms. */
export function TreeLine({ w, d }: { w: number; d: number }) {
  const spots: Array<[number, number, number]> = [];
  for (let i = 0; i < w + 1; i++) spots.push([i - 0.2, -1.4 - (i % 2) * 0.4, 0.9 + (i % 3) * 0.12]);
  for (let j = 0; j < d; j++) spots.push([-1.4 - (j % 2) * 0.4, j + 0.3, 0.9 + (j % 3) * 0.12]);
  return (
    <g>
      {spots.map(([x, y, s], i) => {
        const [sx, sy] = iso(x, y, -8);
        return (
          <g key={i} className="anim-sway" style={{ animationDuration: '7s', animationDelay: `${i * 0.4}s` }}>
            {[0, 1, 2].map((k) => {
              const base = sy - (12 + k * 18) * s;
              const half = (24 - k * 6) * s;
              const c = ['#57ad82', '#62b98b', '#76c79a'][k];
              return <path key={k} d={`M${sx - half} ${base} Q${sx} ${base + 6} ${sx + half} ${base} L${sx} ${base - 30 * s}Z`} fill={c} {...tol(c)} />;
            })}
          </g>
        );
      })}
    </g>
  );
}

export function Duckling({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  const [sx, sy] = iso(x, y, 1);
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g className="anim-bob" style={{ animationDuration: '4.5s', animationDelay: `${delay}s` }}>
        <ellipse cx={0} cy={-3} rx={5.5} ry={3.4} fill="#fffaf3" {...tol('#fffaf3')} />
        <circle cx={3.6} cy={-7.5} r={2.8} fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M6 -7.6 l2.8 0.8 -2.8 1z" fill="#f2bd4b" />
        <circle cx={4.2} cy={-8.2} r={0.6} fill="#39473e" />
      </g>
    </g>
  );
}

export function Ball3({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.1} />
      <Ball cx={x} cy={y} z={4} r={4} c={c} />
    </g>
  );
}

export function Butterflies({ cx, cy, colors }: { cx: number; cy: number; colors: string[] }) {
  return (
    <g className="sl-ambient" aria-hidden pointerEvents="none">
      {colors.map((c, i) => (
        <g key={i} className={i % 2 ? 'anim-fly-b' : 'anim-fly-a'} style={{ animationDelay: `${-i * 4}s`, animationDuration: `${18 + i * 6}s` }}>
          <g transform={`translate(${cx + i * 50} ${cy - i * 20})`}>
            <g className="anim-flutter">
              <path d="M0 0 c-5 -6 -9 -3 -7 1 c-3 3 0 6 4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
              <path d="M0 0 c5 -6 9 -3 7 1 c3 3 0 6 -4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
            </g>
            <ellipse cx={0} cy={1} rx={0.9} ry={3} fill="#39473e" opacity={0.8} />
          </g>
        </g>
      ))}
    </g>
  );
}

export function Gulls({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g className="sl-ambient" aria-hidden pointerEvents="none">
      {[0, 1].map((i) => (
        <g key={i} className="anim-fly-b" style={{ animationDuration: `${24 + i * 8}s`, animationDelay: `${-i * 6}s` }}>
          <g transform={`translate(${cx + i * 60} ${cy + i * 14})`}>
            <g className="anim-flap" style={{ animationDuration: '1.4s' }}>
              <path d="M-9 0 q4 -5 9 0 q5 -5 9 0" stroke="#6f8a7d" strokeWidth={1.8} fill="none" strokeLinecap="round" />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

export { Cyl };
