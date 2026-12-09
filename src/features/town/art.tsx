/**
 * StudyLand town illustrations: civic buildings, cottages, trees, street props
 * and water features, drawn with the shared isometric primitives so the town
 * shares the projection, tinted outlines and upper-left light of player houses
 * (docs/ASSET_STYLE_GUIDE.md). Everything here is pure, prop-driven SVG — the
 * world composes and memoises it in TownWorld. Architectural parts (windows,
 * roofs, signage) live in ./artKit.
 */
import { GROUND } from '@/world/palette';
import { memo, type ReactNode } from 'react';
import { Ball, Box, Cyl, FaceX, FaceY, Shadow, Top, iso, pts, shade, tol } from '@/assets/draw';
import {
  ATTIC,
  Chimney,
  Column,
  CONSERVATORY,
  Dome,
  Door,
  Dormer,
  FrontGable,
  GableRoof,
  Garland,
  GLASS,
  GLASS_HI,
  Glyph as Glyph2,
  GOLD,
  HipRoof,
  INK,
  IRON,
  LAMP,
  Plaque,
  PotPlant,
  Railing,
  STONE,
  TRIM,
  WALNUT,
  Walls,
  WallLamp,
  WallTex,
  Win,
  WOOD,
  scallops,
} from './artKit';
import { Sprite, hasSprite, type SpriteName } from '@/assets/sprites';

const WATER = '#9fd8f0';
const f = (n: number) => n.toFixed(1);

/* ───────── civic buildings ───────── */
export type BuildingKind = 'library' | 'cafe' | 'community' | 'shop' | 'office' | 'university' | 'greenhouse' | 'station' | 'showcase' | 'beachcafe';

export interface BuildingSpec {
  id: string;
  name: string;
  kind: BuildingKind;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  wall: string;
  roof: string;
  route: string;
  desc: string;
}

function Steps({ x, y, w, c = '#efe2cf', d = 0.42 }: { x: number; y: number; w: number; c?: string; d?: number }) {
  return (
    <g>
      <Box x={x} y={y} z={0} w={w} d={d} h={5} c={c} />
      <Box x={x + 0.1} y={y} z={5} w={w - 0.2} d={d * 0.52} h={4} c={shade(c, 0.05)} />
    </g>
  );
}

function Flag({ x, y, z, c, pole = 26 }: { x: number; y: number; z: number; c: string; pole?: number }) {
  const [sx, sy] = iso(x, y, z + pole);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.025} h={pole} c="#e9e3da" />
      <circle cx={sx} cy={sy - 1.5} r={1.8} fill={GOLD} {...tol(GOLD)} />
      <g transform={`translate(${f(sx)} ${f(sy)})`}>
        <path d="M0 0 q7 -3 14 1 t12 0 v10 q-6 -3 -12 0 t-14 -1z" fill={c} {...tol(c)} className="anim-sway" style={{ animationDuration: '5s' }} />
        <path d="M2 3 q6 -2 11 1" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Planter({ x, y, c = '#f7a7bf' }: { x: number; y: number; c?: string }) {
  const [a, b] = iso(x + 0.15, y + 0.16, 16);
  const [cx2, cy2] = iso(x + 0.38, y + 0.2, 14);
  return (
    <g>
      <Box x={x} y={y} z={0} w={0.5} d={0.32} h={8} c={WOOD} />
      <FaceY x={x} y={y + 0.32} z={8}>
        <path d="M0 3h16M0 6h16" stroke={shade(WOOD, -0.5)} strokeOpacity={0.2} strokeWidth={0.7} />
      </FaceY>
      <Ball cx={x + 0.15} cy={y + 0.16} z={13} r={5} c="#86cf6c" />
      <Ball cx={x + 0.35} cy={y + 0.16} z={12} r={4.5} c="#9ddc7f" />
      <circle cx={a} cy={b} r={1.9} fill={c} />
      <circle cx={a + 4} cy={b + 3} r={1.5} fill={c} />
      <circle cx={cx2} cy={cy2} r={1.8} fill="#ffd86b" />
    </g>
  );
}

function Awning({ x, y, w, z, c, drop = 10, depth = 0.38 }: { x: number; y: number; w: number; z: number; c: string; drop?: number; depth?: number }) {
  // sloping striped canopy sticking out of the +y face, with a scalloped valance
  const a = iso(x, y, z);
  const b = iso(x + w, y, z);
  const c2 = iso(x + w, y + depth, z - drop);
  const d = iso(x, y + depth, z - drop);
  const stripes = Math.round(w * 6);
  const sw = (w * 32) / stripes;
  return (
    <g>
      <polygon points={pts([a, b, c2, d])} fill="#fffaf3" {...tol(c)} />
      {Array.from({ length: stripes }).map((_, i) =>
        i % 2 ? null : (
          <polygon
            key={i}
            points={pts([iso(x + (w * i) / stripes, y, z), iso(x + (w * (i + 1)) / stripes, y, z), iso(x + (w * (i + 1)) / stripes, y + depth, z - drop), iso(x + (w * i) / stripes, y + depth, z - drop)])}
            fill={c}
          />
        ),
      )}
      {/* side cheek */}
      <polygon points={pts([b, c2, iso(x + w, y, z - drop + 2)])} fill={shade(c, -0.15)} {...tol(c, 0.6)} />
      <FaceY x={x} y={y + depth} z={z - drop}>
        <rect x={0} y={-1} width={w * 32} height={3} fill={shade(c, -0.12)} />
        {Array.from({ length: stripes }).map((_, i) => (
          <path key={i} d={`M${f(i * sw)} 2q${f(sw / 2)} 6 ${f(sw)} 0z`} fill={i % 2 ? '#fffaf3' : c} {...tol(c, 0.5)} />
        ))}
      </FaceY>
      <polyline points={pts([a, b])} stroke={shade(c, -0.3)} strokeOpacity={0.5} strokeWidth={1.4} />
    </g>
  );
}

function CafeTable({ x, y, z = 0, umbrella, cloth = '#fffaf3' }: { x: number; y: number; z?: number; umbrella?: string; cloth?: string }) {
  const [ux, uy] = iso(x, y, z + 40);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.28} z={z} />
      {[-1, 1].map((s) => (
        <g key={s}>
          <Box x={x + s * 0.24 - 0.05} y={y + 0.1} z={z} w={0.1} d={0.1} h={8} c={WALNUT} noOutline />
          <Box x={x + s * 0.24 - 0.08} y={y + 0.06} z={z + 8} w={0.16} d={0.16} h={2} c={s < 0 ? '#f7a7bf' : '#a8dcb6'} />
        </g>
      ))}
      <Cyl cx={x} cy={y} z={z} r={0.03} h={14} c="#c9b8a6" />
      <Cyl cx={x} cy={y} z={z + 14} r={0.2} h={2} c={cloth} />
      <Cyl cx={x - 0.08} cy={y - 0.04} z={z + 16} r={0.04} h={4} c="#f5b9cc" />
      <circle cx={iso(x + 0.07, y + 0.03, z + 18)[0]} cy={iso(x + 0.07, y + 0.03, z + 18)[1]} r={1.6} fill="#e0ad7c" />
      {umbrella && (
        <g>
          <Cyl cx={x} cy={y} z={z + 16} r={0.02} h={24} c="#e9e3da" />
          <path d={`M${ux - 20} ${uy + 6} Q${ux} ${uy - 14} ${ux + 20} ${uy + 6} q-5 -3 -10 0 q-5 -3 -10 0 q-5 -3 -10 0 q-5 -3 -10 0z`} fill={umbrella} {...tol(umbrella)} />
          <path d={`M${ux} ${uy - 4} L${ux - 10} ${uy + 3} M${ux} ${uy - 4} L${ux + 10} ${uy + 3}`} stroke={shade(umbrella, -0.3)} strokeOpacity={0.4} strokeWidth={0.8} />
          <path d={`M${ux - 10} ${uy + 3} Q${ux - 3} ${uy - 8} ${ux} ${uy - 5}`} stroke="#fff" strokeOpacity={0.6} fill="none" />
          <circle cx={ux} cy={uy - 5} r={1.5} fill={shade(umbrella, -0.2)} />
        </g>
      )}
    </g>
  );
}

/** Lamp post for building forecourts (shorter than the street lights). */
function PostLamp({ x, y, h = 26 }: { x: number; y: number; h?: number }) {
  const [sx, sy] = iso(x, y, h);
  return (
    <g>
      <Cyl cx={x} cy={y} z={0} r={0.05} h={4} c={IRON} />
      <Cyl cx={x} cy={y} z={4} r={0.025} h={h - 4} c={IRON} />
      <path d={`M${f(sx - 4)} ${f(sy - 1)}h8l-1.4 -3h-5.2z`} fill={IRON} />
      <rect x={sx - 2.8} y={sy - 1} width={5.6} height={6} rx={1} fill={LAMP} stroke={IRON} strokeWidth={0.8} />
      <circle cx={sx} cy={sy - 5} r={1} fill={IRON} />
    </g>
  );
}

/* ── Public Library: classical portico, stone, cupola ── */
function Library({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const yF = y + d;
  const p0 = x + 1.2;
  const p1 = x + 3.4;
  const pd = 0.42;
  const yP = yF + pd;
  const mid = (p0 + p1) / 2;
  const cols = [p0 + 0.14, p0 + 0.7, p1 - 0.7, p1 - 0.14];
  const pedTop = h + 14;
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="stone"
        quoins={TRIM}
        side={[14, 44, 74].map((u) => (
          <Win key={u} u={u} v={12} w={14} h={30} arch books />
        ))}
      >
        <Win u={10} v={12} w={15} h={33} arch books />
        <Win u={W - 25} v={12} w={15} h={33} arch books />
        <Door u={W / 2 - 9} v={h - 9 - 30} w={18} h={30} c="#8fc1a9" double />
        <WallLamp u={42} v={h - 40} />
        <WallLamp u={86} v={h - 40} />
      </Walls>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={30} vent="rose" />
      {/* cupola */}
      <Box x={x + w / 2 - 0.22} y={y + d / 2 - 0.22} z={h + 24} w={0.44} d={0.44} h={15} c={TRIM} />
      <FaceY x={x + w / 2 - 0.22} y={y + d / 2 + 0.22} z={h + 39}>
        <Win u={4.5} v={3} w={5} h={9} arch sill={false} glass={ATTIC} />
      </FaceY>
      <FaceX x={x + w / 2 + 0.22} y={y + d / 2 + 0.22} z={h + 39}>
        <Win u={4.5} v={3} w={5} h={9} arch sill={false} glass={ATTIC} />
      </FaceX>
      <Dome cx={x + w / 2} cy={y + d / 2} z={h + 39} r={0.3} c={roof} />
      {/* portico */}
      <Steps x={p0 - 0.1} y={yF} w={p1 - p0 + 0.2} d={pd} />
      {cols.map((cx) => (
        <Column key={cx} cx={cx} cy={yF + 0.3} z={9} h={h - 14 - 9} />
      ))}
      <Box x={p0} y={yF} z={h - 14} w={p1 - p0} d={pd + 0.02} h={9} c={TRIM} />
      <FaceY x={p0} y={yP + 0.02} z={h - 5}>
        {Array.from({ length: Math.floor(((p1 - p0) * 32) / 6) }).map((_, i) => (
          <rect key={i} x={2 + i * 6} y={1} width={3} height={2.4} fill={shade(TRIM, -0.1)} />
        ))}
        <path d={`M0 5.5h${(p1 - p0) * 32}`} stroke={shade(TRIM, -0.4)} strokeOpacity={0.3} />
      </FaceY>
      <polygon points={pts([iso(p0, yP, h - 5), iso(mid, yP, pedTop), iso(mid, yF, pedTop), iso(p0, yF, h - 5)])} fill={shade(roof, 0.14)} {...tol(roof)} />
      <polygon points={pts([iso(mid, yP, pedTop), iso(p1, yP, h - 5), iso(p1, yF, h - 5), iso(mid, yF, pedTop)])} fill={shade(roof, -0.1)} {...tol(roof)} />
      <polygon points={pts([iso(p0, yP, h - 5), iso(mid, yP, pedTop), iso(p1, yP, h - 5)])} fill={TRIM} {...tol(TRIM, 0.6)} />
      <FaceY x={p0} y={yP} z={h - 5}>
        <path d={`M6 -2 L${(p1 - p0) * 16} -16 L${(p1 - p0) * 32 - 6} -2Z`} fill="none" stroke={shade(TRIM, -0.35)} strokeOpacity={0.4} strokeWidth={0.9} />
        <g transform={`translate(${(p1 - p0) * 16} -7)`}>
          <Glyph2 k="book" c="#57ad82" />
        </g>
      </FaceY>
      <polyline points={pts([iso(p0 - 0.04, yP + 0.02, h - 5), iso(mid, yP + 0.02, pedTop + 1.5), iso(p1 + 0.04, yP + 0.02, h - 5)])} stroke={shade(roof, -0.1)} strokeWidth={2.4} fill="none" strokeLinejoin="round" />
      <PotPlant x={x + 0.55} y={yF + 0.25} tall leaf="#76c27a" />
      <PotPlant x={x + w - 0.4} y={yF + 0.25} tall leaf="#76c27a" />
    </g>
  );
}

/* ── University: central pavilion with crest, dormers, bell tower, ivy ── */
function Ivy({ u, v, h, flip }: { u: number; v: number; h: number; flip?: boolean }) {
  const s = flip ? -1 : 1;
  const leaves: ReactNode[] = [];
  for (let i = 0; i < h / 5; i++) {
    const vv = v + h - i * 5;
    const spread = 3 + Math.sin(i * 1.7) * 3 + (h / 5 - i) * 0.5;
    leaves.push(<circle key={`a${i}`} cx={u + s * spread} cy={vv} r={3} fill={i % 2 ? '#76c27a' : '#86cf6c'} />);
    if (i % 2 === 0) leaves.push(<circle key={`b${i}`} cx={u + s * (spread + 5)} cy={vv + 2} r={2.4} fill="#9ddc7f" />);
  }
  return <g opacity={0.95}>{leaves}</g>;
}

function University({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const D = d * 32;
  const yF = y + d;
  const px = x + 1.6;
  const pw = 1.4;
  const ph = h + 6;
  const tower = { x: x + w / 2 - 0.5, y: y + 0.3 };
  const roofP = { y, d, h, rise: 30 };
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="stone"
        quoins="#f1e1cc"
        side={
          <g>
            {[0, 1, 2, 3].map((i) => (
              <g key={i}>
                <Win u={i * 35 + 11.5} v={12} w={12} h={16} arch />
                <Win u={i * 35 + 11.5} v={h - 36} w={12} h={18} />
              </g>
            ))}
            <Ivy u={D - 4} v={18} h={44} flip />
          </g>
        }
      >
        {[4, 22, 108, 128].map((u) => (
          <g key={u}>
            <Win u={u} v={12} w={12} h={16} arch />
            <Win u={u} v={h - 36} w={12} h={18} />
          </g>
        ))}
        <rect x={36} y={8} width={7} height={22} rx={1.5} fill="#f7a7bf" {...tol('#f7a7bf')} />
        <path d="M36 30 l3.5 -4 l3.5 4" fill={wall} />
        <rect x={99} y={8} width={7} height={22} rx={1.5} fill="#9fd3f0" {...tol('#9fd3f0')} />
        <path d="M99 30 l3.5 -4 l3.5 4" fill={wall} />
        <Ivy u={2} v={22} h={40} />
      </Walls>
      {/* bell tower (behind the ridge) */}
      <Box x={tower.x} y={tower.y} z={h} w={1} d={1} h={52} c={wall} />
      <FaceY x={tower.x} y={tower.y + 1} z={h + 52}>
        <WallTex kind="stone" w={32} h={52} c={wall} to={52} />
        <circle cx={16} cy={13} r={9} fill={TRIM} {...tol(TRIM)} />
        {Array.from({ length: 12 }).map((_, i) => (
          <circle key={i} cx={16 + Math.sin((i * Math.PI) / 6) * 7} cy={13 - Math.cos((i * Math.PI) / 6) * 7} r={0.6} fill={INK} />
        ))}
        <path d="M16 13 v-5.5 M16 13 l4 2.5" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
        <path d="M8 46 V33 A8 8 0 0 1 24 33 V46Z" fill={shade(wall, -0.45)} />
        <path d="M12.5 41 q0 -7 3.5 -7 q3.5 0 3.5 7z" fill={GOLD} {...tol(GOLD)} />
        <circle cx={16} cy={42} r={1.2} fill={shade(GOLD, -0.3)} />
      </FaceY>
      <FaceX x={tower.x + 1} y={tower.y + 1} z={h + 52}>
        <WallTex kind="stone" w={32} h={52} c={shade(wall, -0.1)} to={52} />
        <path d="M8 46 V33 A8 8 0 0 1 24 33 V46Z" fill={shade(wall, -0.5)} />
        <circle cx={16} cy={13} r={7} fill={TRIM} {...tol(TRIM)} />
        <path d="M16 13 v-4.5 M16 13 l3 2" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
      </FaceX>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={30} vent="round" />
      <Box x={tower.x - 0.06} y={tower.y - 0.06} z={h + 52} w={1.12} d={1.12} h={4} c={TRIM} />
      <HipRoof x={tower.x} y={tower.y} w={1} d={1} h={h + 56} c={roof} rise={32} rows={3} />
      <Flag x={tower.x + 0.5} y={tower.y + 0.5} z={h + 86} c="#f7a7bf" />
      <Dormer x0={x + 0.4} roof={roofP} wall={wall} c={roof} at={0.5} />
      <Dormer x0={x + w - 1.1} roof={roofP} wall={wall} c={roof} at={0.5} />
      {/* entrance pavilion */}
      <Walls x={px} y={yF - 0.1} w={pw} d={0.3} h={ph} c={wall} tex="stone" quoins="#f1e1cc">
        <Win u={pw * 16 - 7} v={10} w={14} h={18} arch />
        <Door u={pw * 16 - 10} v={ph - 4 - 31} w={20} h={31} c="#8eaad0" double glass />
        <WallLamp u={6} v={ph - 32} />
        <WallLamp u={pw * 32 - 6} v={ph - 32} />
      </Walls>
      <FrontGable x={px} y={yF - 0.1} w={pw} d={0.3} h={ph} c={roof} wall={wall} rise={26} vent="none">
        <g transform={`translate(${pw * 16} -9)`}>
          <path d="M-8 -6 h16 v6 q0 6 -8 9 q-8 -3 -8 -9z" fill="#8eaad0" {...tol('#8eaad0')} />
          <g transform="translate(0 -1)">
            <Glyph2 k="cap" c="#fffaf3" s={0.75} />
          </g>
        </g>
      </FrontGable>
      <Box x={px + 0.25} y={yF + 0.2} z={0} w={pw - 0.5} d={0.24} h={4} c="#efe2cf" />
      <PostLamp x={px + 0.1} y={yF + 0.36} />
      <PostLamp x={px + pw - 0.1} y={yF + 0.36} />
    </g>
  );
}

/* ── Study Café: shopfront, scalloped awning, dormer, cup sign, string lights ── */
function Cafe({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const yF = y + d;
  const roofP = { y, d, h, rise: 24 };
  const [ax, ay] = iso(x + w / 2 + 0.55, yF + 0.62, 0);
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="siding"
        side={
          <g>
            <Win u={14} v={16} w={16} h={18} curtain="#f7a7bf" box={['#ef6f86', '#fff', '#ffd86b']} />
            <Win u={56} v={16} w={16} h={18} curtain="#f7a7bf" box={['#fff', '#ef6f86', '#c6b3f2']} />
          </g>
        }
      >
        {/* display window with cakes */}
        <Win u={6} v={19} w={30} h={21} curtain="#fffaf3" />
        <g>
          {[12, 21, 30].map((u, i) => (
            <g key={u}>
              <rect x={u - 3.5} y={35} width={7} height={1.4} fill="#fff" />
              <path d={`M${u - 3} 35 v-3.5 q3 -2 6 0 v3.5z`} fill={['#f7a7bf', '#ffd86b', '#c6b3f2'][i]} {...tol('#f7a7bf', 0.5)} />
              <circle cx={u} cy={30.5} r={1.1} fill="#ef6f86" />
            </g>
          ))}
        </g>
        <Door u={W / 2 - 7.5} v={h - 30} w={15} h={29} c="#ef6f86" glass />
        <Win u={62} v={19} w={28} h={21} curtain="#f7a7bf" />
        <WallLamp u={W / 2 + 12} v={h - 34} />
      </Walls>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={24} vent="round" />
      <Dormer x0={x + 0.45} roof={roofP} wall={wall} c={roof} at={0.48} curtain="#f7a7bf" />
      <Chimney x={x + w - 0.75} y={y + 0.45} z={h + 6} h={24} c="#e8a27f" />
      <g transform={`translate(${iso(x + w - 0.59, y + 0.61, h + 36).join(' ')})`}>
        <path d="M0 0 q-4 -6 0 -10 q4 -5 0 -10" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} className="anim-steam" style={{ animationDuration: '4.5s' }} />
      </g>
      {/* round cup sign on the roof */}
      <FaceY x={x} y={yF + 0.12} z={h}>
        <path d={`M${W - 34} 0 v-6 M${W - 12} 0 v-6`} stroke={IRON} strokeWidth={1.4} />
        <Plaque u={W - 40} v={-24} w={34} h={19} k="cup" shape="oval" c={TRIM} ink="#ef6f86" />
      </FaceY>
      <Awning x={x + 0.08} y={yF} w={w - 0.16} z={h - 6} c="#ef6f86" drop={9} />
      {/* terrace */}
      <CafeTable x={x + 0.5} y={yF + 0.8} umbrella="#f7a7bf" />
      <CafeTable x={x + w - 0.5} y={yF + 0.8} umbrella="#a8dcb6" />
      <Garland a={iso(x + 0.5, yF + 0.8, 38)} b={iso(x + w - 0.5, yF + 0.8, 38)} sag={9} kind="lights" />
      {/* chalkboard A-frame */}
      <g>
        <path d={`M${ax - 5} ${ay} l3 -17 M${ax + 5} ${ay} l-3 -17`} stroke={WALNUT} strokeWidth={1.6} strokeLinecap="round" />
        <rect x={ax - 6} y={ay - 18} width={12} height={14} rx={1.5} fill="#5d7f6e" stroke={WALNUT} strokeWidth={1.4} />
        <path d={`M${ax - 3.5} ${ay - 14}h7M${ax - 3.5} ${ay - 11}h5`} stroke="#fff" strokeOpacity={0.8} strokeWidth={0.8} strokeLinecap="round" />
        <path d={`M${ax} ${ay - 5.5} c-2.5 -1.6 -2 -3.6 -0.6 -3.4 c0.3 0 0.5 0.3 0.6 0.6 c0.1 -0.3 0.3 -0.6 0.6 -0.6 c1.4 -0.2 1.9 1.8 -0.6 3.4z`} fill="#f7a7bf" />
      </g>
      <PotPlant x={x + w / 2 - 0.42} y={yF + 0.2} bloom="#f7a7bf" />
    </g>
  );
}

/* ── Community Hall: board-and-batten, veranda with bunting, clock cupola ── */
function CommunityHall({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const D = d * 32;
  const yF = y + d;
  const pz = h - 12; // porch roof at the wall
  const pe = h - 19; // porch roof at the eave
  const py = yF + 0.44;
  const posts = Array.from({ length: 6 }, (_, i) => x + 0.32 + (i * (w - 0.64)) / 5);
  const shutter = '#a8dcb6';
  const cup = { x: x + w / 2 - 0.4, y: y + d / 2 - 0.4 };
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="boards"
        side={
          <g>
            {[18, 54, 90].map((u) => (
              <Win key={u} u={u} v={18} w={14} h={20} shutter={shutter} curtain="#fff" />
            ))}
            {/* notice board */}
            <rect x={D - 22} y={22} width={18} height={16} rx={1.5} fill="#e0b98a" {...tol('#e0b98a')} />
            <rect x={D - 20} y={24} width={6} height={7} fill="#fffaf3" transform={`rotate(-6 ${D - 17} 27)`} />
            <rect x={D - 13} y={25} width={6} height={5} fill="#f7a7bf" />
            <rect x={D - 16} y={31} width={7} height={5} fill="#9fd3f0" />
          </g>
        }
      >
        {[12, 38, 95, 121].map((u) => (
          <Win key={u} u={u} v={20} w={14} h={18} shutter={shutter} curtain="#fff" />
        ))}
        <Door u={W / 2 - 10} v={h - 5 - 30} w={20} h={30} c="#9d86e0" double glass />
      </Walls>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={28} vent="rose" />
      {/* clock cupola with weathervane */}
      <Box x={cup.x} y={cup.y} z={h + 14} w={0.8} d={0.8} h={26} c={TRIM} />
      <FaceY x={cup.x} y={cup.y + 0.8} z={h + 40}>
        <circle cx={12.8} cy={9} r={7.5} fill="#fff6e9" {...tol('#fff6e9')} />
        {[0, 3, 6, 9].map((i) => (
          <circle key={i} cx={12.8 + Math.sin((i * Math.PI) / 6) * 5.6} cy={9 - Math.cos((i * Math.PI) / 6) * 5.6} r={0.6} fill={INK} />
        ))}
        <path d="M12.8 9 v-5 M12.8 9 l3 2" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
        <path d="M5 20h15.6M5 23h15.6" stroke={shade(TRIM, -0.4)} strokeOpacity={0.45} strokeWidth={1.2} />
      </FaceY>
      <FaceX x={cup.x + 0.8} y={cup.y + 0.8} z={h + 40}>
        <path d="M5 6h15.6M5 9h15.6M5 12h15.6M5 15h15.6M5 18h15.6M5 21h15.6" stroke={shade(TRIM, -0.4)} strokeOpacity={0.45} strokeWidth={1.2} />
      </FaceX>
      <HipRoof x={cup.x} y={cup.y} w={0.8} d={0.8} h={h + 40} c={roof} rise={20} rows={2} />
      <g transform={`translate(${iso(cup.x + 0.4, cup.y + 0.4, h + 60).join(' ')})`}>
        <path d="M0 0 v-10" stroke={IRON} strokeWidth={1.2} />
        <path d="M-7 -8 h12 l-2 -2 m2 2 l-2 2 M-7 -8 l-2 -2 m2 2 l-2 2" stroke={GOLD} strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <path d="M-2 -13 q2 -4 5 -2 l-1 2 q2 0 2 2 h-6z" fill={GOLD} {...tol(GOLD)} />
      </g>
      <Flag x={x + 0.3} y={y + d / 2} z={h + 18} c="#a8dcb6" />
      {/* veranda */}
      <Box x={x + 0.2} y={yF} z={0} w={w - 0.4} d={0.44} h={5} c={WOOD} />
      <Top x={x + 0.2} y={yF} z={5.1}>
        {Array.from({ length: Math.round((w - 0.4) * 4) }).map((_, i) => (
          <line key={i} x1={i * 8} y1={0} x2={i * 8} y2={14} stroke={shade(WOOD, -0.5)} strokeOpacity={0.25} />
        ))}
      </Top>
      {posts.map((px, i) => (
        <g key={i}>
          <Box x={px - 0.035} y={yF + 0.33} z={5} w={0.07} d={0.07} h={pe - 5} c={TRIM} />
          <path
            d={`M${f(iso(px, yF + 0.36, pe - 1)[0] - 6)} ${f(iso(px, yF + 0.36, pe - 1)[1] - 3)} q6 0 6 6 q0 -6 6 -6`}
            stroke={TRIM}
            strokeWidth={1.6}
            fill="none"
          />
        </g>
      ))}
      <FaceY x={x + 0.2} y={yF + 0.38} z={5}>
        <Railing u={2} v={0} w={(w / 2 - 0.75) * 32} h={11} />
        <Railing u={(w / 2 + 0.35) * 32} v={0} w={(w / 2 - 0.75) * 32} h={11} />
      </FaceY>
      <polygon points={pts([iso(x + 0.12, yF, pz), iso(x + w - 0.12, yF, pz), iso(x + w - 0.12, py, pe), iso(x + 0.12, py, pe)])} fill={roof} {...tol(roof)} />
      {[0.4, 0.8].map((t) => {
        const p0 = iso(x + 0.12, yF + 0.44 * t, pz - 7 * t);
        const p1 = iso(x + w - 0.12, yF + 0.44 * t, pz - 7 * t);
        return <path key={t} d={scallops(p0, p1, Math.round((w - 0.24) * 4.5), 2.2)} stroke={shade(roof, -0.45)} strokeOpacity={0.3} strokeWidth={0.9} fill="none" />;
      })}
      <polygon points={pts([iso(x + 0.12, py, pe), iso(x + w - 0.12, py, pe), iso(x + w - 0.12, py, pe - 3), iso(x + 0.12, py, pe - 3)])} fill={shade(roof, -0.2)} {...tol(roof, 0.6)} />
      <polygon points={pts([iso(x + w - 0.12, yF, pz), iso(x + w - 0.12, py, pe), iso(x + w - 0.12, py, pe - 3), iso(x + w - 0.12, yF, pz - 3)])} fill={shade(roof, -0.3)} />
      <Garland a={iso(x + 0.15, py, pe - 3)} b={iso(x + w - 0.15, py, pe - 3)} sag={6} colors={['#f7a7bf', '#ffd86b', '#a8dcb6', '#c6b3f2', '#9fd3f0']} />
      <PotPlant x={x + w / 2 - 0.55} y={yF + 0.22} bloom="#c6b3f2" />
      <PotPlant x={x + w / 2 + 0.55} y={yF + 0.22} bloom="#f7a7bf" />
    </g>
  );
}

/* ── Furniture Shop: brick, curved false front with chair sign, display windows ── */
function Display({ u, v, w, h, kind }: { u: number; v: number; w: number; h: number; kind: 'sofa' | 'armchair' }) {
  return (
    <g>
      <rect x={u - 2.5} y={v - 2.5} width={w + 5} height={h + 5} rx={3} fill={TRIM} {...tol(TRIM, 0.6)} />
      <rect x={u} y={v} width={w} height={h} rx={2} fill={GLASS} />
      <path d={`M${u} ${v + 6}h${w}M${u + w / 3} ${v}v6M${u + (2 * w) / 3} ${v}v6`} stroke={TRIM} strokeWidth={1.3} />
      {kind === 'sofa' ? (
        <g>
          <rect x={u + 4} y={v + h - 11} width={20} height={7} rx={3} fill="#f7a7bf" {...tol('#f7a7bf', 0.6)} />
          <rect x={u + 3} y={v + h - 15} width={22} height={6} rx={3} fill={shade('#f7a7bf', 0.25)} {...tol('#f7a7bf', 0.6)} />
          <path d={`M${u + w - 7} ${v + h - 3}v-12`} stroke={WALNUT} strokeWidth={1.2} />
          <path d={`M${u + w - 11} ${v + h - 15}h8l-2 -5h-4z`} fill="#ffd86b" {...tol('#ffd86b', 0.6)} />
        </g>
      ) : (
        <g>
          <path d={`M${u + 5} ${v + h - 4}v-9a3 3 0 0 1 6 0v3h6v-3a3 3 0 0 1 6 0v9z`} fill="#c6b3f2" {...tol('#c6b3f2', 0.6)} />
          <path d={`M${u + 9} ${v + h - 10}v-6q5 -3 10 0v6`} fill={shade('#c6b3f2', 0.2)} {...tol('#c6b3f2', 0.6)} />
          <path d={`M${u + w - 8} ${v + h - 3}l-1.5 -5h5l-1.5 5z`} fill="#e8a27f" />
          <circle cx={u + w - 6.5} cy={v + h - 11} r={4} fill="#86cf6c" />
        </g>
      )}
      <path d={`M${u + 2} ${v + h - 2}l${w * 0.35} ${-h * 0.6}`} stroke={GLASS_HI} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      <rect x={u - 3.5} y={v + h + 1.5} width={w + 7} height={2.8} rx={1} fill={shade(TRIM, -0.08)} {...tol(TRIM, 0.55)} />
    </g>
  );
}

function FurnitureShop({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const yF = y + d;
  const front = `M0 0V-12H16V-18H36Q40 -18 42 -22Q${W / 2} -44 ${W - 42} -22Q${W - 40} -18 ${W - 36} -18H${W - 16}V-12H${W}V0Z`;
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="brick"
        side={
          <g>
            <Win u={18} v={16} w={16} h={18} box={['#ffbf98', '#fff', '#f7a7bf']} />
            <Win u={62} v={16} w={16} h={18} box={['#fff', '#ffbf98', '#ffd86b']} />
          </g>
        }
      >
        <Display u={6} v={22} w={38} h={24} kind="sofa" />
        <Display u={W - 44} v={22} w={38} h={24} kind="armchair" />
        <Door u={W / 2 - 8} v={h - 31} w={16} h={30} c="#e5896f" glass />
      </Walls>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={24} vent="louver" />
      <Chimney x={x + 0.5} y={y + 0.45} z={h + 4} h={22} c={shade(wall, -0.12)} />
      {/* false front parapet */}
      <FaceY x={x} y={yF + 0.02} z={h}>
        <path d={front} fill={wall} {...tol(wall)} />
        <WallTex kind="brick" w={W} h={0} c={wall} from={-40} to={0} />
        <path d={front.replace(/V0Z$/, '')} transform="translate(0 0)" stroke={TRIM} strokeWidth={2.6} fill="none" strokeLinejoin="round" />
        <circle cx={16} cy={-21} r={2.6} fill={GOLD} {...tol(GOLD)} />
        <circle cx={W - 16} cy={-21} r={2.6} fill={GOLD} {...tol(GOLD)} />
        <Plaque u={W / 2 - 21} v={-30} w={42} h={20} k="chair" c={TRIM} ink="#e5896f" />
        <rect x={0} y={-3} width={W} height={3} fill={shade(wall, -0.3)} opacity={0.25} />
      </FaceY>
      <polygon points={pts([iso(x + w, yF + 0.02, h), iso(x + w, yF + 0.02, h + 12), iso(x + w, yF - 0.1, h + 12), iso(x + w, yF - 0.1, h)])} fill={shade(wall, -0.18)} {...tol(wall)} />
      <Awning x={x} y={yF} w={w} z={h - 12} c="#ffbf98" drop={8} />
      <Planter x={x + w - 0.6} y={yF + 0.05} c="#ffbf98" />
      <Planter x={x + 0.1} y={yF + 0.05} c="#f7a7bf" />
    </g>
  );
}

/* ── Construction Office: flat roof, tower crane, blueprint window, hazard barrier ── */
function ConstructionOffice({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const yF = y + d;
  const mast = { x: x + 0.3, y: y + 0.3, s: 0.24 };
  const top = h + 6 + 78;
  const zig = (len: number, hh: number, step = 8) => {
    let p = `M0 ${hh}`;
    for (let v = hh; v > 0; v -= step) p += `L${(len * ((hh - v) / step)) % 2 === 0 ? len : 0} ${Math.max(0, v - step)}`;
    return p;
  };
  const jibY = mast.y + mast.s / 2 - 0.06;
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="plaster"
        side={
          <g>
            <Win u={14} v={12} w={14} h={16} />
            <Win u={44} v={12} w={14} h={16} />
          </g>
        }
      >
        <Win u={8} v={12} w={30} h={20} />
        <g transform="rotate(-4 23 22)">
          <rect x={13} y={15} width={20} height={14} fill="#8fb7da" {...tol('#8fb7da', 0.6)} />
          <path d="M15 19h16M15 23h16M19 16v12M27 16v12" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.6} />
          <path d="M16 26 l5 -6 l4 3 l5 -5" stroke="#fff" strokeWidth={0.9} fill="none" />
        </g>
        <Plaque u={W - 37} v={3} w={26} h={12} k="hammer" c="#ffd86b" ink={INK} />
        <Door u={W - 32} v={h - 30} w={16} h={29} c={GOLD} glass />
        <WallLamp u={W - 8} v={h - 30} />
      </Walls>
      {/* flat roof with parapet */}
      <Box x={x - 0.08} y={y - 0.08} z={h} w={w + 0.16} d={d + 0.16} h={6} c={roof} top={shade(STONE, -0.08)} />
      <Top x={x + 0.08} y={y + 0.08} z={h + 6.2}>
        <rect width={(w - 0.16) * 32} height={(d - 0.16) * 32} rx={3} fill={shade(STONE, -0.14)} />
      </Top>
      <Box x={x + w - 0.8} y={y + 0.3} z={h + 6} w={0.45} d={0.4} h={9} c="#d8d2ca" />
      {/* tower crane */}
      <Box x={mast.x} y={mast.y} z={h + 6} w={mast.s} d={mast.s} h={78} c={GOLD} />
      <FaceY x={mast.x} y={mast.y + mast.s} z={top}>
        <path d={zig(mast.s * 32, 78)} stroke={shade(GOLD, -0.4)} strokeOpacity={0.6} strokeWidth={0.9} fill="none" />
      </FaceY>
      <FaceX x={mast.x + mast.s} y={mast.y + mast.s} z={top}>
        <path d={zig(mast.s * 32, 78)} stroke={shade(GOLD, -0.45)} strokeOpacity={0.6} strokeWidth={0.9} fill="none" />
      </FaceX>
      <Box x={x - 0.75} y={jibY - 0.04} z={top + 8} w={0.42} d={0.2} h={10} c="#cfc6ba" />
      <Box x={x - 0.75} y={jibY} z={top + 4} w={w + 1.5} d={0.12} h={4} c={GOLD} />
      <Box x={mast.x - 0.08} y={mast.y - 0.04} z={top} w={0.38} d={0.34} h={12} c="#ffbf98" />
      <FaceY x={mast.x - 0.08} y={mast.y + 0.3} z={top + 12}>
        <rect x={2} y={2} width={8} height={6} rx={1} fill={GLASS} />
      </FaceY>
      <path d={`M${iso(mast.x + 0.12, jibY, top + 8)[0]} ${iso(mast.x + 0.12, jibY, top + 22)[1]} L${iso(x - 0.6, jibY, top + 8).join(' ')} M${iso(mast.x + 0.12, jibY, top + 22).join(' ')} L${iso(x + w + 0.6, jibY, top + 8).join(' ')}`} stroke={IRON} strokeWidth={0.9} />
      <path d={`M${iso(mast.x + 0.12, jibY, top + 8).join(' ')} V${iso(mast.x + 0.12, jibY, top + 24)[1]}`} stroke={GOLD} strokeWidth={2} />
      <g className="anim-sway" style={{ animationDuration: '6s', transformBox: 'fill-box', transformOrigin: 'top center' }}>
        <path d={`M${iso(x + w - 0.1, jibY + 0.06, top + 4).join(' ')} V${iso(x + w - 0.1, jibY + 0.06, h + 34)[1]}`} stroke={INK} strokeOpacity={0.7} strokeWidth={0.8} />
        <Box x={x + w - 0.3} y={jibY - 0.1} z={h + 26} w={0.42} d={0.3} h={6} c="#ef9a7a" />
        <Box x={x + w - 0.3} y={jibY - 0.1} z={h + 24} w={0.42} d={0.3} h={2} c={WOOD} />
      </g>
      {/* scaffold on the side */}
      {[0.2, 1.1, 2.0].map((t) => (
        <Box key={t} x={x + w + 0.12} y={y + t} z={0} w={0.05} d={0.05} h={h + 14} c={GOLD} />
      ))}
      {[h - 8, 20].map((z) => (
        <g key={z}>
          <Box x={x + w + 0.04} y={y + 0.12} z={z} w={0.22} d={1.98} h={3} c={WOOD} />
          <Box x={x + w + 0.15} y={y + 0.12} z={z + 3} w={0.03} d={1.98} h={6} c={GOLD} noOutline />
        </g>
      ))}
      <path d={`M${iso(x + w + 0.15, y + 0.2, 20).join(' ')} L${iso(x + w + 0.15, y + 1.1, h - 8).join(' ')} M${iso(x + w + 0.15, y + 1.1, 20).join(' ')} L${iso(x + w + 0.15, y + 2.0, h - 8).join(' ')}`} stroke={shade(GOLD, -0.3)} strokeWidth={1} />
      {/* yard: hazard barrier, cones, bricks */}
      {[x + 0.35, x + 1.35].map((px) => (
        <Box key={px} x={px} y={yF + 0.5} z={0} w={0.06} d={0.06} h={14} c={IRON} />
      ))}
      <Box x={x + 0.3} y={yF + 0.47} z={10} w={1.15} d={0.06} h={5} c="#fffaf3" />
      <FaceY x={x + 0.3} y={yF + 0.53} z={15}>
        {Array.from({ length: 6 }).map((_, i) => (
          <path key={i} d={`M${i * 6.2} 5 l3 -5 h3.2 l-3 5z`} fill={GOLD} />
        ))}
      </FaceY>
      {[1.75, 2.2].map((t) => {
        const [cx, cy] = iso(x + t, yF + 0.55, 0);
        return (
          <g key={t}>
            <Shadow cx={x + t} cy={yF + 0.55} r={0.12} />
            <path d={`M${cx - 5} ${cy} h10 l-1 -1.5 h-8z`} fill="#ef9a7a" />
            <path d={`M${cx - 4} ${cy - 1.5} l4 -12 l4 12z`} fill="#ffbf98" {...tol('#ffbf98')} />
            <path d={`M${cx - 2.4} ${cy - 6} h4.8`} stroke="#fff" strokeWidth={1.6} />
          </g>
        );
      })}
      <Box x={x + w - 0.75} y={yF + 0.15} z={0} w={0.5} d={0.35} h={3} c={WOOD} />
      <Box x={x + w - 0.72} y={yF + 0.18} z={3} w={0.44} d={0.29} h={8} c="#ef9a7a" />
      <FaceY x={x + w - 0.72} y={yF + 0.47} z={11}>
        <path d="M0 2.7h14M0 5.4h14M4 0v2.7M10 0v2.7M7 2.7v2.7M4 5.4v2.6M10 5.4v2.6" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.6} />
      </FaceY>
    </g>
  );
}

/* ── Botanical Garden: Victorian conservatory with a glass dome ── */
function Foliage({ w, h }: { w: number; h: number }) {
  // plants seen through the front glass (face space; v from top of the glass)
  const out: ReactNode[] = [];
  for (let u = 8; u < w - 4; u += 22) {
    const k = Math.round(u / 22);
    if (k % 2 === 0) {
      out.push(
        <g key={u}>
          <path d={`M${u} ${h} v-${h * 0.55}`} stroke={WALNUT} strokeWidth={2} />
          {[-1, 1].map((s) => (
            <path key={s} d={`M${u} ${h * 0.45} q${s * 7} -5 ${s * 13} 2 q${-s * 7} -1 ${-s * 13} -2z M${u} ${h * 0.45} q${s * 5} -8 ${s * 8} -10 q${-s * 2} 6 ${-s * 8} 10z`} fill={s < 0 ? '#57ad82' : '#62b98b'} />
          ))}
        </g>,
      );
    } else {
      out.push(
        <g key={u}>
          <circle cx={u - 3} cy={h - 7} r={7} fill="#86cf6c" />
          <circle cx={u + 4} cy={h - 5} r={6} fill="#76c27a" />
          <circle cx={u - 1} cy={h - 12} r={2} fill={k % 3 ? '#f7a7bf' : '#ffd86b'} />
          <circle cx={u + 5} cy={h - 9} r={1.7} fill="#fff" />
        </g>,
      );
    }
  }
  // hanging vines
  for (let u = 14; u < w - 4; u += 30) {
    out.push(<path key={`v${u}`} d={`M${u} 0 q-2 4 0 8 q2 4 0 8`} stroke="#57ad82" strokeWidth={1.4} fill="none" />);
    out.push(<circle key={`vl${u}`} cx={u + 1.5} cy={10} r={1.8} fill="#86cf6c" />);
  }
  return <g opacity={0.85}>{out}</g>;
}

function Greenhouse({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h } = b;
  const W = w * 32;
  const D = d * 32;
  const yF = y + d;
  const knee = 10;
  const gh = h - knee;
  const ribs = (len: number) => Array.from({ length: Math.round(len / 10.6) + 1 }, (_, i) => (i * len) / Math.round(len / 10.6));
  const vx = x + w / 2 - 0.42;
  const roofGlass = CONSERVATORY; // glows with the walls at night
  return (
    <g>
      <Walls x={x} y={y} w={w} d={d} h={knee} c="#e8d8c4" tex="brick" plinth={false} />
      <Box x={x} y={y} z={knee} w={w} d={d} h={gh} c={CONSERVATORY} top={GLASS_HI} />
      <FaceY x={x} y={yF} z={h}>
        <Foliage w={W} h={gh} />
        {ribs(W).map((u) => (
          <line key={u} x1={u} y1={0} x2={u} y2={gh} stroke="#fff" strokeWidth={1.8} />
        ))}
        <line x1={0} y1={gh * 0.38} x2={W} y2={gh * 0.38} stroke="#fff" strokeWidth={1.5} />
        <line x1={0} y1={gh - 1} x2={W} y2={gh - 1} stroke="#fff" strokeWidth={2.2} />
        {/* climbing roses on the knee wall */}
        {[6, 30, 90, 116].map((u) => (
          <g key={u}>
            <path d={`M${u} ${gh + 10} q-3 -6 1 -12 q3 -5 0 -9`} stroke="#57ad82" strokeWidth={1.2} fill="none" />
            <circle cx={u + 1} cy={gh + 2} r={2.2} fill="#f7a7bf" />
            <circle cx={u - 1.5} cy={gh - 6} r={1.8} fill="#ef6f86" />
            <circle cx={u + 2.5} cy={gh - 2} r={1.6} fill="#86cf6c" />
          </g>
        ))}
      </FaceY>
      <FaceX x={x + w} y={yF} z={h}>
        <Foliage w={D} h={gh} />
        {ribs(D).map((u) => (
          <line key={u} x1={u} y1={0} x2={u} y2={gh} stroke="#fff" strokeWidth={1.8} />
        ))}
        <line x1={0} y1={gh * 0.38} x2={D} y2={gh * 0.38} stroke="#fff" strokeWidth={1.5} />
      </FaceX>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roofGlass} wall={CONSERVATORY} rise={22} over={0.06} glass />
      {/* central dome */}
      <Cyl cx={x + w / 2} cy={y + d / 2} z={h + 14} r={0.55} h={10} c={CONSERVATORY} top={roofGlass} />
      <Dome cx={x + w / 2} cy={y + d / 2} z={h + 24} r={0.55} c={roofGlass} tall={0.8} />
      {/* entrance vestibule */}
      <Box x={vx} y={yF - 0.02} z={0} w={0.84} d={0.3} h={32} c={CONSERVATORY} />
      <FaceY x={vx} y={yF + 0.28} z={32}>
        <Door u={5.4} v={4} w={16} h={27} c="#a8dcb6" glass fan={false} />
        <line x1={0.8} y1={0} x2={0.8} y2={32} stroke="#fff" strokeWidth={1.8} />
        <line x1={26} y1={0} x2={26} y2={32} stroke="#fff" strokeWidth={1.8} />
      </FaceY>
      <FrontGable x={vx} y={yF - 0.06} w={0.84} d={0.34} h={32} c={roofGlass} wall={CONSERVATORY} rise={13} vent="none">
        <g transform="translate(13.4 -4.6)">
          <Glyph2 k="leaf" c="#57ad82" s={0.55} />
        </g>
      </FrontGable>
      <Planter x={x + 0.2} y={yF + 0.05} />
      <Planter x={x + w - 0.7} y={yF + 0.05} c="#c6b3f2" />
    </g>
  );
}

/* ── Town Hall Showcase: clock tower with dome, balcony, flagpoles, carpet ── */
function FlagPole({ x, y, h, c }: { x: number; y: number; h: number; c: string }) {
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.1} />
      <Cyl cx={x} cy={y} z={0} r={0.06} h={3} c={STONE} />
      <Flag x={x} y={y} z={3} c={c} pole={h} />
    </g>
  );
}

function Showcase({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const yF = y + d;
  const t = { x: x + w / 2 - 0.5, y: yF - 0.85, w: 1, d: 0.97 };
  const th = h + 38;
  const tF = t.y + t.d;
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="stone"
        quoins="#f3e4d4"
        side={
          <g>
            {[16, 52].map((u) => (
              <g key={u}>
                <Win u={u} v={10} w={14} h={18} arch />
                <Win u={u} v={h - 32} w={14} h={18} arch curtain="#f7a7bf" />
              </g>
            ))}
          </g>
        }
      >
        {[8, 30, 84, 106].map((u) => (
          <g key={u}>
            <Win u={u} v={10} w={14} h={18} arch />
            <Win u={u} v={h - 32} w={14} h={18} arch curtain="#f7a7bf" />
          </g>
        ))}
        {[26, 48, 80, 102].map((u) => (
          <rect key={u} x={u - 1.5} y={6} width={3} height={h - 13} fill={shade(wall, -0.06)} {...tol(wall, 0.3)} />
        ))}
      </Walls>
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={22} over={0.1} vent="round" />
      {/* tower */}
      <Walls x={t.x} y={t.y} w={t.w} d={t.d} h={th} c={wall} tex="stone" quoins="#f3e4d4">
        <Door u={7} v={th - 9 - 30} w={18} h={30} c="#e98aa9" double glass />
        <Win u={9} v={th - 64} w={14} h={18} arch />
        <g transform={`translate(16 ${th - 76})`}>
          <Glyph2 k="star" c={GOLD} s={0.9} />
        </g>
        <circle cx={16} cy={22} r={10} fill={TRIM} {...tol(TRIM)} />
        {Array.from({ length: 12 }).map((_, i) => (
          <circle key={i} cx={16 + Math.sin((i * Math.PI) / 6) * 8} cy={22 - Math.cos((i * Math.PI) / 6) * 8} r={0.65} fill={INK} />
        ))}
        <path d="M16 22 v-6 M16 22 l4.4 2.6" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
      </Walls>
      {/* balcony */}
      <Box x={t.x - 0.08} y={tF} z={h - 36} w={t.w + 0.16} d={0.22} h={3} c={TRIM} />
      <FaceY x={t.x - 0.08} y={tF + 0.22} z={h - 33}>
        <Railing u={0} v={0} w={(t.w + 0.16) * 32} h={9} />
      </FaceY>
      <Box x={t.x - 0.06} y={t.y - 0.06} z={th} w={t.w + 0.12} d={t.d + 0.12} h={4} c={TRIM} />
      <Cyl cx={t.x + 0.5} cy={t.y + 0.48} z={th + 4} r={0.36} h={10} c={TRIM} />
      {[-0.22, 0, 0.22].map((k) => {
        const [sx, sy] = iso(t.x + 0.5 + k, t.y + 0.48 + 0.36, th + 12);
        return <rect key={k} x={sx - 1.6} y={sy} width={3.2} height={6} rx={1.6} fill={ATTIC} />;
      })}
      <Dome cx={t.x + 0.5} cy={t.y + 0.48} z={th + 14} r={0.4} c={roof} />
      {/* steps with a carpet */}
      <Box x={t.x - 0.12} y={tF} z={0} w={t.w + 0.24} d={0.3} h={5} c="#efe2cf" />
      <Box x={t.x - 0.04} y={tF} z={5} w={t.w + 0.08} d={0.15} h={4} c={shade('#efe2cf', 0.05)} />
      <Top x={t.x + 0.25} y={tF} z={9.1}>
        <rect width={16} height={4.8} fill="#ef6f86" />
      </Top>
      <Top x={t.x + 0.25} y={tF + 0.15} z={5.1}>
        <rect width={16} height={4.8} fill="#ef6f86" />
      </Top>
      <FaceY x={t.x + 0.25} y={tF + 0.3} z={5}>
        <rect width={16} height={5} fill={shade('#ef6f86', -0.1)} />
      </FaceY>
      <FlagPole x={x + 0.3} y={yF + 0.3} h={46} c="#f7a7bf" />
      <FlagPole x={x + w - 0.3} y={yF + 0.3} h={46} c="#9fd3f0" />
      <PotPlant x={t.x - 0.3} y={tF + 0.18} tall leaf="#76c27a" bloom="#f7a7bf" />
      <PotPlant x={t.x + t.w + 0.3} y={tF + 0.18} tall leaf="#76c27a" bloom="#f7a7bf" />
    </g>
  );
}

/* ── Train Station: brick, clock turret, cast-iron platform canopy ── */
function Station({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const W = w * 32;
  const yF = y + d;
  const cx = x + w; // platform starts here
  const cw = 1.4;
  const cz0 = 42;
  const cz1 = 36;
  const posts = Array.from({ length: 4 }, (_, i) => y + 0.35 + (i * (d - 0.7)) / 3);
  const tur = { x: x + w / 2 - 0.35, y: y + d / 2 - 0.35 };
  // the layout's dark cocoa roof, lifted a step so the shingle rows and hips read
  const tile = shade(roof, 0.2);
  return (
    <g>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="brick"
        quoins={TRIM}
        side={
          <g>
            {[10, 38, 94, 122].map((u) => (
              <Win key={u} u={u} v={14} w={14} h={22} arch />
            ))}
            <Door u={66} v={h - 31} w={16} h={30} c="#8fc1a9" glass />
            {/* timetable */}
            <rect x={84} y={20} width={8} height={12} rx={1} fill="#5d7f6e" {...tol('#5d7f6e')} />
            <path d="M85.5 23h5M85.5 26h5M85.5 29h3" stroke="#ffd86b" strokeWidth={0.8} />
          </g>
        }
      >
        <Win u={8} v={14} w={14} h={22} arch />
        <Win u={W - 22} v={14} w={14} h={22} arch />
        <Door u={W / 2 - 10} v={h - 31} w={20} h={30} c="#8fc1a9" double glass />
        <WallLamp u={W / 2 - 17} v={h - 30} />
        <WallLamp u={W / 2 + 17} v={h - 30} />
      </Walls>
      <HipRoof x={x} y={y} w={w} d={d} h={h} c={tile} rise={26} rows={5} />
      <FaceY x={x} y={yF + 0.12} z={h}>
        <Plaque u={W / 2 - 16} v={-14} w={32} h={14} k="train" c="#fffaf3" ink="#5d7f6e" shape="ribbon" />
      </FaceY>
      {/* clock turret */}
      <Box x={tur.x} y={tur.y} z={h + 12} w={0.7} d={0.7} h={22} c="#fff6e9" />
      <FaceY x={tur.x} y={tur.y + 0.7} z={h + 34}>
        <circle cx={11.2} cy={9} r={7} fill={TRIM} {...tol(TRIM)} />
        {[0, 3, 6, 9].map((i) => (
          <circle key={i} cx={11.2 + Math.sin((i * Math.PI) / 6) * 5.2} cy={9 - Math.cos((i * Math.PI) / 6) * 5.2} r={0.6} fill={INK} />
        ))}
        <path d="M11.2 9 v-4 M11.2 9 l3 2" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
      </FaceY>
      <FaceX x={tur.x + 0.7} y={tur.y + 0.7} z={h + 34}>
        <path d="M4 5h14M4 8h14M4 11h14M4 14h14" stroke={shade('#fff6e9', -0.4)} strokeOpacity={0.45} strokeWidth={1.2} />
      </FaceX>
      <HipRoof x={tur.x} y={tur.y} w={0.7} d={0.7} h={h + 34} c={tile} rise={16} rows={2} />
      <path d={`M${iso(tur.x + 0.35, tur.y + 0.35, h + 50).join(' ')} v-8`} stroke={IRON} strokeWidth={1.2} />
      <circle cx={iso(tur.x + 0.35, tur.y + 0.35, h + 58)[0]} cy={iso(tur.x + 0.35, tur.y + 0.35, h + 58)[1]} r={2} fill={GOLD} />
      {/* platform */}
      <Box x={cx} y={y} z={0} w={cw} d={d} h={4} c="#efe2cf" />
      <Top x={cx} y={y} z={4.1}>
        {Array.from({ length: Math.round(d * 2) }).map((_, i) => (
          <line key={i} x1={0} y1={i * 16} x2={cw * 32} y2={i * 16} stroke={shade('#efe2cf', -0.4)} strokeOpacity={0.2} />
        ))}
        <rect x={cw * 32 - 6} y={0} width={3} height={d * 32} fill="#ffd86b" />
      </Top>
      {/* bench + luggage cart */}
      <ParkBench x={cx + 0.12} y={y + 1.5} alongY />
      <Box x={cx + 0.45} y={y + 3.2} z={4} w={0.36} d={0.6} h={3} c={IRON} />
      <Box x={cx + 0.47} y={y + 3.24} z={7} w={0.3} d={0.26} h={8} c="#ef9a7a" />
      <Box x={cx + 0.49} y={y + 3.52} z={7} w={0.26} d={0.24} h={6} c="#9fd3f0" />
      <Box x={cx + 0.5} y={y + 3.3} z={15} w={0.22} d={0.18} h={5} c="#ffd86b" />
      {/* canopy */}
      {posts.map((py, i) => (
        <g key={i}>
          <Cyl cx={cx + cw - 0.3} cy={py} z={4} r={0.045} h={cz1 - 4} c={IRON} />
          <path d={`M${f(iso(cx + cw - 0.3, py, cz1 - 9)[0])} ${f(iso(cx + cw - 0.3, py, cz1 - 9)[1])} q-4 -3 -10 -9`} stroke={IRON} strokeWidth={1.3} fill="none" />
        </g>
      ))}
      {[posts[0] + 0.6, posts[2] + 0.6].map((py) => {
        const [lx, ly] = iso(cx + 0.7, py, cz1 - 2);
        return (
          <g key={py}>
            <path d={`M${f(lx)} ${f(ly)} v7`} stroke={IRON} strokeWidth={0.9} />
            <path d={`M${f(lx - 3.4)} ${f(ly + 7)} h6.8 l-1.2 -2.4 h-4.4z`} fill={IRON} />
            <rect x={lx - 2.4} y={ly + 7} width={4.8} height={5} rx={1} fill={LAMP} stroke={IRON} strokeWidth={0.7} />
          </g>
        );
      })}
      <polygon points={pts([iso(cx, y - 0.1, cz0), iso(cx + cw + 0.05, y - 0.1, cz1), iso(cx + cw + 0.05, yF + 0.1, cz1), iso(cx, yF + 0.1, cz0)])} fill={shade(roof, 0.12)} {...tol(roof)} />
      {Array.from({ length: Math.round(d * 2.5) }).map((_, i) => {
        const yy = y - 0.1 + ((d + 0.2) * (i + 0.5)) / Math.round(d * 2.5);
        return <polyline key={i} points={pts([iso(cx, yy, cz0), iso(cx + cw + 0.05, yy, cz1)])} stroke={shade(roof, -0.4)} strokeOpacity={0.25} strokeWidth={0.8} />;
      })}
      <FaceX x={cx + cw + 0.05} y={yF + 0.1} z={cz1}>
        <rect x={0} y={0} width={(d + 0.2) * 32} height={3.5} fill={shade(roof, -0.1)} {...tol(roof, 0.6)} />
        {Array.from({ length: Math.round(((d + 0.2) * 32) / 6) }).map((_, i) => (
          <path key={i} d={`M${i * 6} 3.5 l3 5 l3 -5z`} fill={TRIM} stroke={shade(TRIM, -0.4)} strokeOpacity={0.45} strokeWidth={0.6} />
        ))}
      </FaceX>
      <polygon points={pts([iso(cx, yF + 0.1, cz0), iso(cx + cw + 0.05, yF + 0.1, cz1), iso(cx + cw + 0.05, yF + 0.1, cz1 - 3.5), iso(cx, yF + 0.1, cz0 - 3.5)])} fill={shade(roof, -0.05)} {...tol(roof, 0.6)} />
      {/* hanging platform clock */}
      <g transform={`translate(${iso(cx + 0.85, y + d / 2, cz1 - 9).join(' ')})`}>
        <path d="M0 -6 v3" stroke={IRON} strokeWidth={1} />
        <Glyph2 k="clock" c={IRON} s={0.85} />
      </g>
    </g>
  );
}

/* ── Beach Café: stilted surf shack, tasselled roof, surfboards, life ring ── */
function BeachCafe({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  const base = 10;
  const wh = h - base;
  const W = w * 32;
  const yF = y + d;
  const deck = { x: x - 0.15, y: y - 0.15, w: w + 0.75, d: d + 0.42 };
  const legs: Array<[number, number]> = [
    [deck.x + 0.08, deck.y + 0.08],
    [deck.x + deck.w - 0.15, deck.y + 0.08],
    [deck.x + 0.08, deck.y + deck.d - 0.15],
    [deck.x + w * 0.55, deck.y + deck.d - 0.15],
    [deck.x + deck.w - 0.15, deck.y + deck.d - 0.15],
  ];
  return (
    <g>
      {legs.map(([lx, ly], i) => (
        <Box key={i} x={lx} y={ly} z={0} w={0.1} d={0.1} h={base - 3} c={WALNUT} />
      ))}
      <Box x={deck.x} y={deck.y} z={base - 3} w={deck.w} d={deck.d} h={3} c={WOOD} />
      <Top x={deck.x} y={deck.y} z={base + 0.1}>
        {Array.from({ length: Math.round(deck.w * 4) }).map((_, i) => (
          <line key={i} x1={i * 8} y1={0} x2={i * 8} y2={deck.d * 32} stroke={shade(WOOD, -0.5)} strokeOpacity={0.22} />
        ))}
      </Top>
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={wh}
        z={base}
        c={wall}
        tex="plank"
        plinth={false}
        side={
          <g>
            <Plaque u={6} v={6} w={22} h={13} k="shell" c="#fff3c4" ink="#e98aa9" shape="oval" />
            <circle cx={40} cy={18} r={6.5} fill="none" stroke="#fffaf3" strokeWidth={3.6} />
            <circle cx={40} cy={18} r={6.5} fill="none" stroke="#ef6f86" strokeWidth={3.6} strokeDasharray="3.4 6.8" />
            <circle cx={40} cy={18} r={8.4} fill="none" stroke={shade('#fffaf3', -0.4)} strokeOpacity={0.4} strokeWidth={0.6} />
          </g>
        }
      >
        {/* serving hatch */}
        <rect x={6} y={10} width={48} height={15} rx={2} fill={TRIM} {...tol(TRIM, 0.6)} />
        <rect x={8} y={12} width={44} height={11} rx={1.5} fill={GLASS} />
        {[13, 19, 25, 37, 43].map((u, i) => (
          <path key={u} d={`M${u} 22 v-3.4 h3.4 v3.4z`} fill={['#f7a7bf', '#ffd86b', '#fff', '#a8dcb6', '#f7a7bf'][i]} />
        ))}
        <path d="M30 22 v-6 h4 v6z" fill="#fff3c4" />
        <rect x={4} y={24} width={52} height={4} rx={1.2} fill={WOOD} {...tol(WOOD)} />
        <Door u={W - 26} v={wh - 28} w={15} h={27} c="#6cb9d8" glass />
      </Walls>
      <Awning x={x + 0.12} y={yF} w={1.75} z={h - 8} c="#9fd3f0" drop={8} depth={0.34} />
      <HipRoof x={x} y={y} w={w} d={d} h={h} c={roof} rise={22} over={0.25} rows={3} fringe="#f6dca0" />
      <Garland a={iso(x - 0.2, yF + 0.25, h - 6)} b={iso(x + w + 0.25, yF + 0.25, h - 6)} sag={5} kind="lights" />
      {/* surfboards against the side wall */}
      {[
        [y + 0.35, '#ffd86b', -10],
        [y + 0.75, '#9fd3f0', -4],
      ].map(([py, c, rot], i) => {
        const [sx, sy] = iso(x + w + 0.1, py as number, base + 18);
        return (
          <g key={i} transform={`rotate(${rot} ${sx} ${sy + 16})`}>
            <ellipse cx={sx} cy={sy} rx={4.2} ry={17} fill={c as string} {...tol(c as string)} />
            <path d={`M${sx} ${sy - 15} V${sy + 15}`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.1} />
          </g>
        );
      })}
      {/* rope railing on the front edge */}
      {Array.from({ length: 5 }).map((_, i) => {
        const px = deck.x + 0.05 + (i * (deck.w - 0.1)) / 4;
        return <Box key={i} x={px} y={deck.y + deck.d - 0.08} z={base} w={0.06} d={0.06} h={12} c={WALNUT} />;
      })}
      {Array.from({ length: 4 }).map((_, i) => {
        const p0 = iso(deck.x + 0.08 + (i * (deck.w - 0.1)) / 4, deck.y + deck.d - 0.05, base + 11);
        const p1 = iso(deck.x + 0.08 + ((i + 1) * (deck.w - 0.1)) / 4, deck.y + deck.d - 0.05, base + 11);
        return <path key={i} d={`M${f(p0[0])} ${f(p0[1])} Q${f((p0[0] + p1[0]) / 2)} ${f((p0[1] + p1[1]) / 2 + 5)} ${f(p1[0])} ${f(p1[1])}`} stroke="#e0c9a6" strokeWidth={1.4} fill="none" />;
      })}
      <CafeTable x={x + w + 0.32} y={y + 0.55} z={base} umbrella="#ffd86b" />
    </g>
  );
}

export const Building = memo(function Building({ b }: { b: BuildingSpec }) {
  const { x, y, w, d } = b;
  // rendered architecture (tools/sprites) — falls back to the procedural drawing
  const sprite = `town/${b.kind}`;
  if (hasSprite(sprite)) return <Sprite name={sprite} x={x} y={y} />;
  let body: ReactNode;
  switch (b.kind) {
    case 'library':
      body = <Library b={b} />;
      break;
    case 'university':
      body = <University b={b} />;
      break;
    case 'cafe':
      body = <Cafe b={b} />;
      break;
    case 'community':
      body = <CommunityHall b={b} />;
      break;
    case 'shop':
      body = <FurnitureShop b={b} />;
      break;
    case 'office':
      body = <ConstructionOffice b={b} />;
      break;
    case 'greenhouse':
      body = <Greenhouse b={b} />;
      break;
    case 'showcase':
      body = <Showcase b={b} />;
      break;
    case 'station':
      body = <Station b={b} />;
      break;
    case 'beachcafe':
      body = <BeachCafe b={b} />;
      break;
  }
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={Math.max(w, d) * 0.62} />
      {body}
    </g>
  );
});

/* ───────── homes ───────── */
export const Cottage = memo(function Cottage({ x, y, wall, roof, door = '#8fc1a9', w = 1.7, d = 1.5 }: { x: number; y: number; wall: string; roof: string; door?: string; w?: number; d?: number }) {
  const h = 38;
  const W = w * 32;
  const D = d * 32;
  const yF = y + d;
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={1} />
      <Walls
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        c={wall}
        tex="siding"
        side={<Win u={D / 2 - 6} v={9} w={12} h={13} shutter={shade(roof, 0.1)} curtain="#fff" />}
      >
        <Door u={W / 2 - 7} v={h - 24} w={14} h={23} c={door} />
        <Win u={5} v={10} w={11} h={12} curtain="#f7a7bf" box={['#f7a7bf', '#ffd86b']} />
        <Win u={W - 16} v={10} w={11} h={12} curtain="#f7a7bf" box={['#c6b3f2', '#fff']} />
        <WallLamp u={W / 2 + 11} v={h - 26} />
      </Walls>
      <Chimney x={x + w - 0.5} y={y + 0.25} z={h + 6} h={22} s={0.28} />
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={24} over={0.16} vent="round" rows={4} />
      <Box x={x + w / 2 - 0.3} y={yF} z={0} w={0.6} d={0.16} h={3} c={STONE} />
      <Ball cx={x + 0.12} cy={yF + 0.1} z={5} r={5.5} c="#86cf6c" />
      <circle cx={iso(x + 0.12, yF + 0.1, 8)[0] - 1} cy={iso(x + 0.12, yF + 0.1, 8)[1]} r={1.5} fill="#f7a7bf" />
      <circle cx={iso(x + 0.12, yF + 0.1, 8)[0] + 2.5} cy={iso(x + 0.12, yF + 0.1, 8)[1] + 2} r={1.3} fill="#fff" />
    </g>
  );
});

/** Fenced plot lawn (drawn flat under everything). */
export function PlotGround({ x, y, size, color, mine, owned }: { x: number; y: number; size: number; color: string; mine: boolean; owned: boolean }) {
  return (
    <Top x={x} y={y} z={0.8}>
      <rect width={size * 32} height={size * 32} rx={10} fill={mine ? GROUND.lawn : GROUND.lawnAlt} />
      <rect x={3} y={3} width={size * 32 - 6} height={size * 32 - 6} rx={8} fill="none" stroke={color} strokeWidth={mine ? 3 : 2} strokeDasharray={mine || owned ? undefined : '6 5'} opacity={0.9} />
      {/* stepping stones to the front */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse cx={size * 16 + (i % 2) * 4} cy={size * 32 - 7 - i * 9} rx={5} ry={4} fill={shade('#efe2cf', -0.12)} />
          <ellipse cx={size * 16 + (i % 2) * 4} cy={size * 32 - 8 - i * 9} rx={5} ry={4} fill="#efe2cf" />
        </g>
      ))}
    </Top>
  );
}

/** Low clipped hedge along the back and left sides of a plot. */
export function PlotHedge({ x, y, size }: { x: number; y: number; size: number }) {
  const n = Math.round(size * 2.4);
  return (
    <g>
      <Box x={x + 0.1} y={y} z={0} w={size - 0.2} d={0.2} h={7} c={GROUND.hedge} />
      {Array.from({ length: n }).map((_, i) => {
        const [sx, sy] = iso(x + 0.2 + ((size - 0.4) * (i + 0.5)) / n, y + 0.1, 8);
        return <path key={`b${i}`} d={`M${f(sx - 6)} ${f(sy + 1)}a6 4 0 0 1 12 0`} fill={GROUND.hedgeTop} />;
      })}
      <Box x={x} y={y + 0.1} z={0} w={0.2} d={size - 0.2} h={7} c={GROUND.hedge} />
      {Array.from({ length: n }).map((_, i) => {
        const [sx, sy] = iso(x + 0.1, y + 0.2 + ((size - 0.4) * (i + 0.5)) / n, 8);
        return <path key={`l${i}`} d={`M${f(sx - 6)} ${f(sy + 1)}a6 4 0 0 1 12 0`} fill={GROUND.hedgeTop} />;
      })}
    </g>
  );
}

export function PlotSign({ x, y, label }: { x: number; y: number; label: string }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.12} />
      <rect x={sx - 1.2} y={sy - 22} width={2.4} height={22} fill={WALNUT} />
      {/* a blank wooden board: the plot reads as free without another floating label */}
      <rect x={sx - 9} y={sy - 30} width={18} height={10} rx={2} fill="#e9d6b6" {...tol(WOOD)} aria-label={label} />
      <path d={`M${sx - 6} ${sy - 25.5} h12`} stroke="#c9b08a" strokeWidth={0.8} />
      {/* a hopeful sprout */}
      <g transform={`translate(${iso(x + 0.8, y - 0.6, 0).join(' ')})`}>
        <path d="M0 0 v-7" stroke="#57ad82" strokeWidth={1.6} />
        <path d="M0 -6 q-5 -1 -6 -5 q5 0 6 5z M0 -7 q4 -3 7 -2 q-2 4 -7 2z" fill="#86cf6c" />
      </g>
    </g>
  );
}

export function Mailbox({ x, y, c = '#f7a7bf' }: { x: number; y: number; c?: string }) {
  const [fx, fy] = iso(x + 0.1, y, 24);
  return (
    <g>
      <Box x={x - 0.03} y={y - 0.03} z={0} w={0.06} d={0.06} h={16} c={WALNUT} />
      <Box x={x - 0.12} y={y - 0.08} z={16} w={0.24} d={0.16} h={7} c={c} />
      <Cyl cx={x} cy={y} z={22} r={0.085} h={2} c={shade(c, 0.1)} />
      <FaceY x={x - 0.12} y={y + 0.08} z={23}>
        <rect x={2} y={2} width={4} height={1.2} rx={0.6} fill={shade(c, -0.4)} opacity={0.5} />
      </FaceY>
      <rect x={fx} y={fy - 6} width={1.5} height={7} fill={IRON} />
      <rect x={fx} y={fy - 6} width={4.5} height={3} rx={0.6} fill="#ef6f86" />
    </g>
  );
}

/* ───────── nature ───────── */
/** Screen-space foliage puff with a lit highlight (matches `Ball`). */
function Puff({ x, y, r, c }: { x: number; y: number; r: number; c: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={c} {...tol(c)} />
      <circle cx={x - r * 0.33} cy={y - r * 0.35} r={r * 0.42} fill={shade(c, 0.28)} opacity={0.7} />
      {r > 5 && <path d={`M${f(x - r * 0.62)} ${f(y - r * 0.1)}a${f(r * 0.65)} ${f(r * 0.65)} 0 0 1 ${f(r * 0.5)} ${f(-r * 0.5)}`} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1} strokeLinecap="round" />}
    </g>
  );
}

export type TreeKind = 'round' | 'blossom' | 'pine' | 'fruit' | 'birch' | 'oak' | 'tallpine' | 'autumn' | 'palm';
export const Tree = memo(function Tree({ x, y, kind = 'round', s = 1 }: { x: number; y: number; kind?: TreeKind; s?: number }) {
  const delay = `${((x * 7 + y * 3) % 5) * 0.7}s`;
  const sprite = `nature/tree-${kind}`;
  if (hasSprite(sprite))
    return (
      <Sprite name={sprite} x={x} y={y} s={s} className="anim-sway tw-tree" delay={delay} />
    );
  const [bx, by] = iso(x, y, 0);
  if (kind === 'pine') {
    const tiers = [
      { c: '#4f9f78', half: 22, base: 8 },
      { c: '#57ad82', half: 18, base: 21 },
      { c: '#62b98b', half: 14, base: 33 },
      { c: '#76c79a', half: 10, base: 44 },
    ];
    return (
      <g>
        <Shadow cx={x} cy={y} r={0.34 * s} />
        <Cyl cx={x} cy={y} z={0} r={0.06} h={12 * s} c={WALNUT} />
        <g className="anim-sway" style={{ animationDelay: delay, animationDuration: '6s' }}>
          {tiers.map((t, i) => {
            const half = t.half * s;
            const base = by - t.base * s;
            const apex = base - (22 - i * 2) * s;
            const n = 4 + (3 - i);
            const bottom = scallops([bx + half, base], [bx - half, base], n, 3.2 * s);
            return (
              <g key={i}>
                <path d={`M${f(bx)} ${f(apex)} L${f(bx + half)} ${f(base)} ${bottom.replace(/^M[^q]+/, '')} Z`} fill={t.c} {...tol(t.c)} />
                <path d={`M${f(bx)} ${f(apex)} L${f(bx + half)} ${f(base)} L${f(bx + half * 0.15)} ${f(base + 2)}Z`} fill={shade(t.c, -0.2)} opacity={0.35} />
                <path d={`M${f(bx - 2)} ${f(apex + 5)} l${f(-half * 0.45)} ${f((base - apex) * 0.55)}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      </g>
    );
  }
  const leaf = kind === 'blossom' ? '#f7b9cf' : kind === 'birch' ? '#a8dc8a' : kind === 'fruit' ? '#7fcb74' : '#86cf6c';
  const trunk = kind === 'birch' ? '#f1e6d6' : WALNUT;
  const th = 26 * s;
  const tw = (kind === 'birch' ? 3 : 4) * s;
  const puffs: Array<[number, number, number, number]> =
    kind === 'birch'
      ? [
          [-9, -36, 9, -0.06],
          [8, -42, 10, -0.02],
          [-3, -50, 10, 0.02],
          [6, -56, 8, 0.05],
          [-8, -46, 7, 0.04],
        ]
      : [
          [-11, -33, 11, -0.1],
          [11, -34, 11, -0.12],
          [-13, -44, 11, -0.04],
          [12, -46, 12, -0.06],
          [0, -54, 14, 0.02],
          [-4, -42, 13, 0.04],
          [6, -40, 9, 0],
        ];
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.38 * s} />
      {kind === 'blossom' &&
        [
          [-14, 4],
          [10, 6],
          [16, -2],
          [-6, 9],
        ].map(([dx, dy], i) => <ellipse key={i} cx={bx + dx * s} cy={by + dy * s * 0.5} rx={1.6} ry={1} fill="#f7b9cf" opacity={0.9} />)}
      <path
        d={`M${f(bx - tw - 2 * s)} ${f(by + 1)} q${f(2 * s)} -1 ${f(2 * s)} ${f(-5 * s)} V${f(by - th)} h${f(2 * tw)} V${f(by - 4 * s)} q0 ${f(4 * s)} ${f(2.4 * s)} ${f(5 * s)}Z`}
        fill={trunk}
        {...tol(trunk)}
      />
      <path d={`M${f(bx + tw * 0.2)} ${f(by - th)} V${f(by - 2)}`} stroke={shade(trunk, -0.2)} strokeOpacity={0.5} strokeWidth={tw * 0.9} />
      {kind === 'birch' &&
        [6, 12, 18, 23].map((v, i) => <path key={v} d={`M${f(bx - tw + (i % 2) * 2)} ${f(by - v * s)} h${f(tw * 0.9)}`} stroke="#59483f" strokeOpacity={0.55} strokeWidth={1.1} strokeLinecap="round" />)}
      <path d={`M${f(bx)} ${f(by - th * 0.7)} q${f(4 * s)} ${f(-3 * s)} ${f(8 * s)} ${f(-10 * s)}`} stroke={trunk} strokeWidth={2.2 * s} fill="none" strokeLinecap="round" />
      <g className="anim-sway" style={{ animationDelay: delay, animationDuration: '5.5s' }}>
        {puffs.map(([dx, dz, r, k], i) => (
          <Puff key={i} x={bx + dx * s} y={by + dz * s} r={r * s} c={shade(leaf, k)} />
        ))}
        <path d={`M${f(bx - 16 * s)} ${f(by - 30 * s)} q${f(16 * s)} ${f(8 * s)} ${f(32 * s)} 0`} stroke={shade(leaf, -0.35)} strokeOpacity={0.25} strokeWidth={2} fill="none" strokeLinecap="round" />
        {kind !== 'blossom' &&
          [
            [-8, -50],
            [9, -44],
            [-14, -38],
          ].map(([dx, dz], i) => <path key={`l${i}`} d={`M${f(bx + dx * s)} ${f(by + dz * s)} l1.6 1.8 l1.8 -2.2`} stroke={shade(leaf, -0.35)} strokeOpacity={0.5} strokeWidth={0.9} fill="none" strokeLinecap="round" />)}
        {kind === 'fruit' &&
          [
            [-8, -38],
            [9, -46],
            [-2, -56],
            [11, -34],
            [-14, -46],
          ].map(([dx, dz], i) => (
            <g key={i}>
              <circle cx={bx + dx * s} cy={by + dz * s} r={2.6 * s} fill="#ef6f86" {...tol('#ef6f86', 0.5)} />
              <circle cx={bx + dx * s - 0.8} cy={by + dz * s - 0.9} r={0.8 * s} fill="#fff" opacity={0.7} />
              <path d={`M${f(bx + dx * s)} ${f(by + (dz - 2.4) * s)} q1.5 -1.5 3 -0.6`} stroke="#57ad82" strokeWidth={1} fill="none" />
            </g>
          ))}
        {kind === 'blossom' &&
          [
            [-8, -40],
            [7, -48],
            [-2, -58],
            [10, -36],
            [-13, -48],
            [3, -44],
          ].map(([dx, dz], i) => (
            <g key={i} transform={`translate(${f(bx + dx * s)} ${f(by + dz * s)})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 1.7} cy={Math.sin((a * Math.PI) / 180) * 1.7} r={1.3} fill="#fff" />
              ))}
              <circle r={0.9} fill="#ef6f86" />
            </g>
          ))}
      </g>
    </g>
  );
});

export function Bush({ x, y, flowers }: { x: number; y: number; flowers?: string }) {
  const sprite: SpriteName = flowers ? 'nature/bush-flower' : 'nature/bush';
  if (hasSprite(sprite)) return <Sprite name={sprite} x={x} y={y} />;
  const [sx, sy] = iso(x, y, 6);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.24} />
      <Ball cx={x - 0.1} cy={y + 0.06} z={5} r={6.5} c="#6fbb73" />
      <Ball cx={x + 0.12} cy={y - 0.02} z={6} r={7} c="#7cc672" />
      <Ball cx={x} cy={y} z={10} r={7} c="#86cf6c" />
      <path d={`M${f(sx - 4)} ${f(sy + 1)} l1.4 1.6 l1.6 -2`} stroke="#57ad82" strokeOpacity={0.6} strokeWidth={0.9} fill="none" strokeLinecap="round" />
      {flowers &&
        [
          [-5, -5],
          [3, -9],
          [7, -2],
          [-1, 0],
        ].map(([dx, dy], i) => (
          <g key={i} transform={`translate(${f(sx + dx)} ${f(sy + dy)})`}>
            {[0, 90, 180, 270].map((a) => (
              <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 1.3} cy={Math.sin((a * Math.PI) / 180) * 1.3} r={1.1} fill={flowers} />
            ))}
            <circle r={0.7} fill={flowers === '#ffd86b' ? '#ef9a7a' : '#ffd86b'} />
          </g>
        ))}
    </g>
  );
}

export function FlowerPatch({ x, y, colors }: { x: number; y: number; colors: string[] }) {
  return (
    <g>
      <Top x={x} y={y} z={1}>
        <rect x={-2} y={-2} width={44} height={26} rx={12} fill="#e9dcc8" />
        <rect width={40} height={22} rx={10} fill="#c99a68" opacity={0.6} />
        {[4, 12, 20, 28, 36].map((u) => (
          <ellipse key={u} cx={u} cy={-1} rx={3} ry={1.6} fill="#f6efe3" />
        ))}
      </Top>
      {Array.from({ length: 9 }).map((_, i) => {
        const [sx, sy] = iso(x + 0.15 + (i % 5) * 0.24, y + 0.18 + Math.floor(i / 5) * 0.32 + (i % 2) * 0.06, 1);
        const c = colors[i % colors.length];
        return (
          <g key={i}>
            <path d={`M${f(sx)} ${f(sy)} v-6`} stroke="#57ad82" strokeWidth={1.1} />
            <path d={`M${f(sx)} ${f(sy - 2)} q-3 -1 -3.4 -3.4 q2.6 0.4 3.4 3.4z`} fill="#76c27a" />
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={sx + Math.cos((a * Math.PI) / 180) * 1.7} cy={sy - 7 + Math.sin((a * Math.PI) / 180) * 1.5} r={1.35} fill={c} />
            ))}
            <circle cx={sx} cy={sy - 7} r={0.9} fill="#ffd86b" />
          </g>
        );
      })}
    </g>
  );
}

export function StreetLight({ x, y }: { x: number; y: number }) {
  if (hasSprite('prop/lantern')) {
    const [lx, ly] = iso(x, y, 34);
    return (
      <g>
        <Sprite name="prop/lantern" x={x} y={y} />
        <circle cx={lx} cy={ly} r={8} fill="#fff4c2" opacity={0.3} className="anim-glow" />
      </g>
    );
  }
  const [sx, sy] = iso(x, y, 44);
  const basket = Math.round(x * 2 + y) % 3 === 0;
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.12} />
      <Cyl cx={x} cy={y} z={0} r={0.09} h={4} c="#5f7a6d" />
      <Cyl cx={x} cy={y} z={4} r={0.065} h={5} c={IRON} />
      <Cyl cx={x} cy={y} z={9} r={0.036} h={31} c={IRON} />
      <Cyl cx={x} cy={y} z={22} r={0.05} h={2} c="#5f7a6d" />
      <Cyl cx={x} cy={y} z={38} r={0.06} h={2} c="#5f7a6d" />
      <path d={`M${f(sx)} ${f(sy + 10)} q8 -2 9 -10 M${f(sx)} ${f(sy + 10)} q-8 -2 -9 -10`} stroke={IRON} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <circle cx={sx + 9} cy={sy} r={1.1} fill={IRON} />
      <circle cx={sx - 9} cy={sy} r={1.1} fill={IRON} />
      <circle cx={sx} cy={sy} r={10} fill="#fff4c2" opacity={0.35} className="anim-glow" />
      <path d={`M${f(sx - 3.4)} ${f(sy + 5)} h6.8 l-1 -1.6 h-4.8z`} fill="#5f7a6d" />
      <path d={`M${f(sx - 4.2)} ${f(sy - 5)} h8.4 l-1.2 9.2 h-6z`} fill={LAMP} stroke="#5f7a6d" strokeWidth={1} strokeLinejoin="round" />
      <path d={`M${f(sx)} ${f(sy - 5)} v9.2`} stroke="#5f7a6d" strokeWidth={0.7} />
      <path d={`M${f(sx - 6)} ${f(sy - 5)} h12 l-3 -4 h-6z`} fill="#5f7a6d" {...tol('#5f7a6d')} />
      <path d={`M${f(sx - 2)} ${f(sy - 8.6)} h2`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} strokeLinecap="round" />
      <circle cx={sx} cy={sy - 10.5} r={1.5} fill="#5f7a6d" />
      {basket && (
        <g>
          <path d={`M${f(sx + 9)} ${f(sy)} v5`} stroke={IRON} strokeWidth={0.7} />
          <circle cx={sx + 7} cy={sy + 6} r={2.6} fill="#86cf6c" />
          <circle cx={sx + 11} cy={sy + 6} r={2.6} fill="#76c27a" />
          <path d={`M${f(sx + 4.6)} ${f(sy + 7)} h9 a4.5 3.5 0 0 1 -9 0z`} fill={WALNUT} />
          <circle cx={sx + 6} cy={sy + 4.4} r={1.2} fill="#f7a7bf" />
          <circle cx={sx + 10.5} cy={sy + 4} r={1.1} fill="#fff" />
          <path d={`M${f(sx + 6)} ${f(sy + 9)} q-1 3 0 5 M${f(sx + 12)} ${f(sy + 9)} q1 2 0 4`} stroke="#57ad82" strokeWidth={0.9} fill="none" />
        </g>
      )}
    </g>
  );
}

export function ParkBench({ x, y, alongY }: { x: number; y: number; alongY?: boolean }) {
  if (hasSprite('prop/bench')) return alongY ? <Sprite name="prop/bench-y" x={x + 0.15} y={y + 0.45} /> : <Sprite name="prop/bench" x={x + 0.45} y={y + 0.15} />;
  const w = alongY ? 0.3 : 0.9;
  const d = alongY ? 0.9 : 0.3;
  const ends: Array<[number, number]> = alongY
    ? [
        [x, y + 0.04],
        [x, y + d - 0.1],
      ]
    : [
        [x + 0.04, y],
        [x + w - 0.1, y],
      ];
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={0.4} />
      {ends.map(([ex, ey], i) =>
        alongY ? (
          <g key={i}>
            <Box x={ex + 0.22} y={ey} z={0} w={0.05} d={0.06} h={9} c={IRON} />
            <Box x={ex} y={ey} z={0} w={0.05} d={0.06} h={21} c={IRON} />
          </g>
        ) : (
          <g key={i}>
            <Box x={ex} y={ey + 0.22} z={0} w={0.06} d={0.05} h={9} c={IRON} />
            <Box x={ex} y={ey} z={0} w={0.06} d={0.05} h={21} c={IRON} />
          </g>
        ),
      )}
      {[0, 1, 2].map((i) =>
        alongY ? (
          <Box key={i} x={x + 0.04 + i * 0.09} y={y} z={9} w={0.075} d={d} h={2.2} c={i % 2 ? shade(WOOD, -0.05) : WOOD} />
        ) : (
          <Box key={i} x={x} y={y + 0.04 + i * 0.09} z={9} w={w} d={0.075} h={2.2} c={i % 2 ? shade(WOOD, -0.05) : WOOD} />
        ),
      )}
      {[13, 17.5].map((z) => (alongY ? <Box key={z} x={x + 0.01} y={y} z={z} w={0.05} d={d} h={3} c={WOOD} /> : <Box key={z} x={x} y={y + 0.01} z={z} w={w} d={0.05} h={3} c={WOOD} />))}
      {ends.map(([ex, ey], i) => (alongY ? <Box key={`a${i}`} x={ex} y={ey} z={12} w={0.28} d={0.06} h={1.6} c={IRON} /> : <Box key={`a${i}`} x={ex} y={ey} z={12} w={0.06} d={0.28} h={1.6} c={IRON} />))}
    </g>
  );
}

export function Fountain({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 0);
  const [tx, ty] = iso(x, y, 37);
  const [bx2, by2] = iso(x, y, 28);
  const rx = 0.95 * 32 * Math.SQRT2;
  const ry = 0.95 * 16 * Math.SQRT2;
  const urx = 0.44 * 32 * Math.SQRT2;
  const ury = 0.44 * 16 * Math.SQRT2;
  return (
    <g>
      <Shadow cx={x} cy={y} r={1.05} />
      <Cyl cx={x} cy={y} z={0} r={0.95} h={9} c="#e9e3f1" top={WATER} />
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (Math.PI * (i + 0.5)) / 9;
        const px = sx - Math.cos(a) * rx;
        const py = sy + Math.sin(a) * ry;
        return <path key={i} d={`M${f(px)} ${f(py - 8)} v7`} stroke={shade('#e9e3f1', -0.4)} strokeOpacity={0.25} strokeWidth={0.9} />;
      })}
      <path d={`M${f(sx - rx)} ${f(sy - 9)} A${f(rx)} ${f(ry)} 0 0 0 ${f(sx + rx)} ${f(sy - 9)}`} stroke="#f6f1fa" strokeWidth={3.4} fill="none" />
      <ellipse cx={sx} cy={sy - 9} rx={rx - 4} ry={ry - 2} fill="#b6e4f5" opacity={0.65} />
      <g transform={`translate(${iso(x, y, 9).join(' ')})`}>
        <ellipse rx={26} ry={13} fill="none" stroke="#fff" strokeWidth={1.5} className="anim-ripple" style={{ animationDuration: '4.5s' }} />
        <ellipse rx={20} ry={10} fill="none" stroke="#fff" strokeWidth={1.2} className="anim-ripple" style={{ animationDuration: '4.5s', animationDelay: '-2.2s' }} />
      </g>
      {/* water curtain from the upper bowl */}
      {[-0.8, -0.45, 0, 0.45, 0.8].map((k) => (
        <path key={k} d={`M${f(bx2 + k * urx)} ${f(by2 + ury * Math.sqrt(1 - k * k) - 1)} q${f(k * 6)} 8 ${f(k * 9)} 18`} stroke="#d6f2fb" strokeWidth={1.6} fill="none" strokeLinecap="round" opacity={0.85} className="anim-shimmer" style={{ animationDelay: `${k}s` }} />
      ))}
      <Cyl cx={x} cy={y} z={9} r={0.15} h={15} c="#efe7f6" />
      <path d={`M${f(sx - 2)} ${f(sy - 22)} v12`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1} />
      <path d={`M${f(bx2 - urx)} ${f(by2 - 1)} Q${f(bx2)} ${f(by2 + ury + 9)} ${f(bx2 + urx)} ${f(by2 - 1)}Z`} fill="#e3dcef" {...tol('#e3dcef')} />
      <Cyl cx={x} cy={y} z={24} r={0.44} h={4} c="#efe7f6" top={WATER} />
      <path d={scallops([bx2 - urx, by2], [bx2 + urx, by2], 7, 3)} stroke="#f6f1fa" strokeWidth={1.4} fill="none" />
      <Cyl cx={x} cy={y} z={28} r={0.06} h={7} c="#efe7f6" />
      <circle cx={tx} cy={ty} r={3} fill="#f6f1fa" {...tol('#e3dcef')} />
      <path d={`M${tx} ${ty - 2} q-8 -12 -14 6 M${tx} ${ty - 2} q8 -12 14 6 M${tx} ${ty - 2} v-10`} stroke="#d6f2fb" strokeWidth={2.4} fill="none" strokeLinecap="round" className="anim-shimmer" />
      <circle cx={sx + 14} cy={sy - 4} r={1.2} fill={GOLD} opacity={0.9} />
      <circle cx={sx - 10} cy={sy - 2} r={1} fill={GOLD} opacity={0.8} />
    </g>
  );
}

export function Gazebo({ x, y }: { x: number; y: number }) {
  const posts: Array<[number, number]> = [
    [0.25, 0.25],
    [1.35, 0.25],
    [0.25, 1.35],
    [1.35, 1.35],
  ];
  return (
    <g>
      <Shadow cx={x + 0.8} cy={y + 0.8} r={0.9} />
      <Cyl cx={x + 0.8} cy={y + 0.8} z={0} r={0.78} h={5} c={STONE} top="#fffaf3" />
      {posts.map(([a, b], i) => (
        <Box key={i} x={x + a - 0.04} y={y + b - 0.04} z={5} w={0.08} d={0.08} h={34} c="#fffaf3" />
      ))}
      {/* lattice rails on the two visible sides */}
      <FaceY x={x + 0.25} y={y + 1.35} z={5}>
        <Railing u={2} v={0} w={33} h={10} />
      </FaceY>
      <FaceX x={x + 1.35} y={y + 1.35} z={5}>
        <Railing u={2} v={0} w={33} h={10} />
      </FaceX>
      {[
        [x + 0.25, y + 1.35, x + 1.35, y + 1.35],
        [x + 1.35, y + 1.35, x + 1.35, y + 0.25],
      ].map(([a, b2, c, d2], i) => {
        const p0 = iso(a, b2, 39);
        const p1 = iso(c, d2, 39);
        return <path key={i} d={scallops(p0, p1, 4, 5)} stroke="#fffaf3" strokeWidth={1.8} fill="none" />;
      })}
      <HipRoof x={x + 0.1} y={y + 0.1} w={1.4} d={1.4} h={39} c="#f7a7bf" rise={24} over={0.12} rows={3} />
      <circle cx={iso(x + 0.8, y + 0.8, 69)[0]} cy={iso(x + 0.8, y + 0.8, 69)[1]} r={2.6} fill={GOLD} {...tol(GOLD)} />
      <Garland a={iso(x + 0.21, y + 1.39, 37)} b={iso(x + 1.39, y + 1.39, 37)} sag={4} kind="lights" />
    </g>
  );
}

export function Playground({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <rect width={96} height={64} rx={14} fill="#f6e3c6" />
        <rect x={3} y={3} width={90} height={58} rx={12} fill="none" stroke="#e8cfa6" strokeWidth={2} strokeDasharray="2 4" />
      </Top>
      {/* slide tower */}
      {[
        [0.3, 0.3],
        [0.74, 0.3],
        [0.3, 0.74],
        [0.74, 0.74],
      ].map(([a, b], i) => (
        <Box key={i} x={x + a} y={y + b} z={0} w={0.06} d={0.06} h={34} c="#9fd3f0" />
      ))}
      <Box x={x + 0.28} y={y + 0.28} z={20} w={0.54} d={0.54} h={4} c={WOOD} />
      <HipRoof x={x + 0.28} y={y + 0.28} w={0.54} d={0.54} h={34} c="#ef6f86" rise={12} over={0.06} rows={1} />
      <polygon points={pts([iso(x + 0.8, y + 0.38, 24), iso(x + 0.8, y + 0.72, 24), iso(x + 1.8, y + 0.72, 2), iso(x + 1.8, y + 0.38, 2)])} fill="#ffd86b" {...tol('#ffd86b')} />
      <polyline points={pts([iso(x + 0.8, y + 0.72, 27), iso(x + 1.8, y + 0.72, 5)])} stroke="#f2bd4b" strokeWidth={2.4} strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} x={x + 0.3} y={y + 0.82} z={4 + i * 5} w={0.5} d={0.04} h={1.6} c={WOOD} noOutline />
      ))}
      {/* swing */}
      <Box x={x + 2.2} y={y + 0.4} z={0} w={0.06} d={0.06} h={30} c="#ef6f86" />
      <Box x={x + 2.2} y={y + 1.5} z={0} w={0.06} d={0.06} h={30} c="#ef6f86" />
      <Box x={x + 2.2} y={y + 0.4} z={30} w={0.06} d={1.16} h={3} c="#ef6f86" />
      <g className="anim-sway" style={{ animationDuration: '4s', transformBox: 'fill-box', transformOrigin: 'top center' }}>
        <path d={`M${iso(x + 2.23, y + 0.8, 30).join(' ')} V${iso(x + 2.23, y + 0.8, 10)[1]} M${iso(x + 2.23, y + 1.1, 30).join(' ')} V${iso(x + 2.23, y + 1.1, 10)[1]}`} stroke="#8a776c" strokeWidth={0.8} />
        <Box x={x + 2.13} y={y + 0.75} z={9} w={0.25} d={0.42} h={2} c={WOOD} />
      </g>
      {/* sandbox */}
      <Box x={x + 0.3} y={y + 1.2} z={0} w={0.8} d={0.6} h={4} c={WOOD} top="#f8e6b8" />
      <Ball cx={x + 0.7} cy={y + 1.5} z={5} r={3} c={GOLD} />
      <path d={`M${iso(x + 0.5, y + 1.45, 5)[0]} ${iso(x + 0.5, y + 1.45, 5)[1]} l-2 -6 h4z`} fill="#9fd3f0" {...tol('#9fd3f0')} />
    </g>
  );
}

export function Court({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <rect width={w * 32} height={d * 32} rx={6} fill="#9fd3f0" />
        <rect x={6} y={6} width={w * 32 - 12} height={d * 32 - 12} rx={3} fill="#a9d9f2" stroke="#fff" strokeWidth={2} />
        <line x1={w * 16} y1={6} x2={w * 16} y2={d * 32 - 6} stroke="#fff" strokeWidth={2} />
        <circle cx={w * 16} cy={d * 16} r={12} fill="none" stroke="#fff" strokeWidth={2} />
        <path d={`M${w * 32 - 6} ${d * 16 - 14} h-16 v28 h16`} fill="none" stroke="#fff" strokeWidth={2} />
      </Top>
      {/* hoop */}
      <Box x={x + w - 0.3} y={y + d / 2 - 0.04} z={0} w={0.08} d={0.08} h={40} c={IRON} />
      <Box x={x + w - 0.36} y={y + d / 2 - 0.3} z={36} w={0.06} d={0.6} h={16} c="#fffaf3" />
      <FaceX x={x + w - 0.3} y={y + d / 2 + 0.3} z={52}>
        <rect x={5} y={4} width={9} height={7} fill="none" stroke="#ef6f86" strokeWidth={1.2} />
      </FaceX>
      <ellipse cx={iso(x + w - 0.48, y + d / 2, 38)[0]} cy={iso(x + w - 0.48, y + d / 2, 38)[1]} rx={6} ry={2.4} fill="none" stroke="#ef6f86" strokeWidth={1.4} />
      <Ball cx={x + 0.9} cy={y + d - 0.5} z={4} r={3.4} c="#ffbf98" />
    </g>
  );
}

export function Pond({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  const stones = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    return [w * 16 + Math.cos(a) * (w * 16 + 1), d * 16 + Math.sin(a) * (d * 16 + 1), 3 + ((i * 7) % 3)] as const;
  });
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <ellipse cx={w * 16} cy={d * 16} rx={w * 16} ry={d * 16} fill="#c9a77d" opacity={0.5} />
        <ellipse cx={w * 16} cy={d * 16} rx={w * 16 - 3} ry={d * 16 - 3} fill="#8fd6f2" />
        <ellipse cx={w * 16 - 6} cy={d * 16 - 4} rx={w * 10} ry={d * 9} fill="#a9e2f6" />
        {stones.map(([sx, sy, r], i) => (
          <g key={`st${i}`}>
            <ellipse cx={sx} cy={sy + 0.8} rx={r + 0.5} ry={r * 0.8 + 0.4} fill="#cfc3b2" />
            <ellipse cx={sx} cy={sy} rx={r} ry={r * 0.8} fill={i % 3 ? '#efe7dc' : '#e2d7c6'} />
          </g>
        ))}
        {[
          [0.3, 0.4],
          [0.62, 0.7],
          [0.75, 0.3],
        ].map(([a, b], i) => (
          <g key={i} transform={`translate(${w * 32 * a} ${d * 32 * b})`}>
            <circle r={5} fill="#76c27a" />
            <path d="M0 0 l5 -2 l0 3z" fill="#a9e2f6" />
            <path d="M0 0 l-3 -2 M0 0 l-2 3" stroke="#57ad82" strokeWidth={0.6} />
            {i === 1 && <circle cx={1} cy={-1} r={2} fill="#f7b9cf" />}
          </g>
        ))}
        {[
          [0.2, 0.62],
          [0.55, 0.25],
        ].map(([a, b], i) => (
          <path key={`s${i}`} d={`M${w * 32 * a} ${d * 32 * b} q5 -3 10 0 t10 0`} stroke="#fff" strokeWidth={1.6} fill="none" className="anim-shimmer" style={{ animationDelay: `${i * 1.3}s` }} />
        ))}
      </Top>
      {/* reeds */}
      {[
        [x + 0.2, y + d * 0.5],
        [x + w * 0.5, y + 0.15],
        [x + w - 0.3, y + d * 0.35],
      ].map(([a, b], i) => {
        const [sx, sy] = iso(a, b, 0);
        return (
          <g key={i} className="anim-sway" style={{ animationDuration: '6s', animationDelay: `${i}s` }}>
            <path d={`M${sx} ${sy} v-14 M${sx + 3} ${sy} v-11 M${sx - 3} ${sy} v-9`} stroke="#57ad82" strokeWidth={1.6} strokeLinecap="round" />
            <path d={`M${sx - 1} ${sy} q-6 -4 -7 -10 M${sx + 2} ${sy} q6 -3 8 -8`} stroke="#76c27a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
            <rect x={sx - 1.6} y={sy - 19} width={3.2} height={7} rx={1.6} fill={WALNUT} />
            <rect x={sx + 1.6} y={sy - 15} width={2.8} height={6} rx={1.4} fill={WALNUT} />
          </g>
        );
      })}
    </g>
  );
}

export function Duck({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  const [sx, sy] = iso(x, y, 1);
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g className="anim-bob" style={{ animationDuration: '4s', animationDelay: `${delay}s` }}>
        <ellipse cx={0} cy={0} rx={8} ry={2} fill="#fff" opacity={0.35} />
        <ellipse cx={0} cy={-3} rx={6} ry={3.6} fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M-6 -3.4 q-3 -2 -2 -4 q2 1 3 2z" fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M-2 -4.6 q3 -1.5 5 0.6" stroke={shade('#fffaf3', -0.35)} strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
        <circle cx={4} cy={-8} r={3} fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M6.5 -8 l3 0.8 -3 1z" fill={GOLD} />
        <circle cx={4.6} cy={-8.6} r={0.7} fill="#39473e" />
        <circle cx={3} cy={-7} r={0.9} fill="#f7a8b8" opacity={0.6} />
      </g>
    </g>
  );
}

export function Boat({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g className="anim-bob" style={{ animationDuration: '5s' }}>
        <ellipse cx={0} cy={0} rx={26} ry={4} fill="#fff" opacity={0.35} />
        <path d="M-22 -6 q22 14 44 0 l-4 -6 h-36z" fill="#f7a7bf" {...tol('#f7a7bf')} />
        <path d="M-20 -3 q20 10 40 0" stroke="#fffaf3" strokeWidth={1.6} fill="none" />
        <path d="M-17 -9 h34" stroke="#fff" strokeWidth={1.6} />
        <path d="M0 -12 v-30" stroke={WALNUT} strokeWidth={1.8} />
        <path d="M1 -40 q14 12 2 26 z" fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M-1 -36 q-10 9 -2 20 z" fill="#ffd86b" {...tol('#ffd86b')} />
        <path d="M0 -42 l6 1.6 -6 1.6z" fill="#ef6f86" />
      </g>
    </g>
  );
}

export function Lighthouse({ x, y }: { x: number; y: number }) {
  const [gx, gy] = iso(x, y, 54);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.5} />
      <Cyl cx={x} cy={y} z={0} r={0.42} h={8} c="#e8d8c4" />
      <Cyl cx={x} cy={y} z={8} r={0.3} h={18} c="#fffaf3" />
      <Cyl cx={x} cy={y} z={26} r={0.28} h={14} c="#ef6f86" />
      <Cyl cx={x} cy={y} z={40} r={0.26} h={14} c="#fffaf3" />
      <FaceY x={x - 0.08} y={y + 0.3} z={24}>
        <path d="M0 14 V6 a3.6 3.6 0 0 1 7.2 0 V14z" fill="#8fc1a9" {...tol('#8fc1a9')} />
      </FaceY>
      {[33, 47].map((z) => {
        const [wx, wy] = iso(x + 0.12, y + 0.22, z);
        return <rect key={z} x={wx - 1.8} y={wy - 3} width={3.6} height={5.4} rx={1.8} fill={GLASS} {...tol(GLASS, 0.5)} />;
      })}
      <Cyl cx={x} cy={y} z={54} r={0.32} h={2} c="#e9e3da" />
      <path d={`M${gx - 14} ${gy - 1} a14 7 0 0 0 28 0`} stroke={IRON} strokeWidth={0.8} fill="none" />
      {[-12, -6, 0, 6, 12].map((dx) => (
        <path key={dx} d={`M${gx + dx} ${gy + Math.sqrt(1 - (dx / 14) ** 2) * 7 - 1} v-5`} stroke={IRON} strokeWidth={0.8} />
      ))}
      <path d={`M${gx - 14} ${gy - 6} a14 7 0 0 0 28 0`} stroke={IRON} strokeWidth={1} fill="none" />
      <Cyl cx={x} cy={y} z={56} r={0.2} h={10} c={LAMP} />
      <circle cx={iso(x, y, 61)[0]} cy={iso(x, y, 61)[1]} r={12} fill="#fff4c2" opacity={0.4} className="anim-glow" />
      <HipRoof x={x - 0.24} y={y - 0.24} w={0.48} d={0.48} h={66} c="#ef6f86" rise={12} over={0.05} rows={1} />
      <circle cx={iso(x, y, 80)[0]} cy={iso(x, y, 80)[1]} r={1.8} fill={GOLD} />
    </g>
  );
}

export function Umbrella({ x, y, c }: { x: number; y: number; c: string }) {
  const [ux, uy] = iso(x, y, 34);
  return (
    <g>
      <Top x={x - 0.3} y={y + 0.1} z={1}>
        <rect width={18} height={28} rx={3} fill={shade(c, 0.35)} />
        <path d="M0 8 h18 M0 16 h18" stroke="#fff" strokeWidth={2} />
        <rect x={2} y={1} width={14} height={5} rx={2.5} fill="#fff" opacity={0.75} />
      </Top>
      <Cyl cx={x} cy={y} z={0} r={0.02} h={34} c="#e9e3da" />
      <path d={`M${ux - 22} ${uy + 7} Q${ux} ${uy - 14} ${ux + 22} ${uy + 7} q-5.5 -3 -11 0 q-5.5 -3 -11 0 q-5.5 -3 -11 0 q-5.5 -3 -11 0z`} fill={c} {...tol(c)} />
      <path d={`M${ux - 11} ${uy + 4} Q${ux - 4} ${uy - 9} ${ux} ${uy - 3.5} Q${ux + 4} ${uy - 9} ${ux + 11} ${uy + 4} q-5.5 -3 -11 0 q-5.5 -3 -11 0z`} fill="#fff" opacity={0.7} />
      <circle cx={ux} cy={uy - 3.6} r={1.6} fill={shade(c, -0.25)} />
    </g>
  );
}

export function SandCastle({ x, y }: { x: number; y: number }) {
  const sand = '#f1cf94';
  return (
    <g>
      <Shadow cx={x + 0.2} cy={y + 0.2} r={0.32} />
      <Box x={x} y={y} z={0} w={0.4} d={0.4} h={8} c={sand} />
      <FaceY x={x} y={y + 0.4} z={8}>
        <path d="M5.2 8 v-4 a1.6 1.6 0 0 1 3.2 0 v4z" fill={shade(sand, -0.3)} />
        <path d="M0 0 h2 v2 h2 v-2 h2 v2 h2 v-2 h2 v2 h2 v-2 h1" stroke={shade(sand, -0.3)} strokeOpacity={0.4} strokeWidth={0.6} fill="none" />
      </FaceY>
      {[
        [0.05, 0.05],
        [0.35, 0.35],
        [0.35, 0.05],
      ].map(([a, b], i) => (
        <Cyl key={i} cx={x + a} cy={y + b} z={8} r={0.08} h={7 + (i === 2 ? 3 : 0)} c={sand} />
      ))}
      <path d={`M${iso(x + 0.05, y + 0.05, 15).join(' ')} v-8 l6 2 -6 2`} stroke={WALNUT} fill="#ef6f86" strokeWidth={0.8} />
      <path d={`M${iso(x + 0.35, y + 0.05, 18).join(' ')} v-6 l5 1.5 -5 1.5`} stroke={WALNUT} fill="#9fd3f0" strokeWidth={0.8} />
      <g transform={`translate(${iso(x + 0.7, y + 0.3, 0).join(' ')})`}>
        <path d="M-3 0 l3 -5 l3 5z" fill="#f7a7bf" {...tol('#f7a7bf')} />
      </g>
    </g>
  );
}

export function Bridge({ x, y, len }: { x: number; y: number; len: number }) {
  // planks running along x across the creek at avenue y
  const n = Math.round(len) + 2;
  const at = (i: number) => x - 0.1 + i * ((len + 0.12) / (n - 1));
  return (
    <g>
      {/* timber arch on the visible side */}
      <FaceY x={x - 0.1} y={y + 1.05} z={6}>
        <path d={`M0 16 Q${(len + 0.2) * 16} -6 ${(len + 0.2) * 32} 16`} stroke={WALNUT} strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <path d={`M${(len + 0.2) * 8} 6 v-1 M${(len + 0.2) * 16} 2 v-2 M${(len + 0.2) * 24} 6 v-1`} stroke={WALNUT} strokeWidth={2} />
      </FaceY>
      <Box x={x - 0.1} y={y - 0.05} z={1} w={len + 0.2} d={1.1} h={5} c={WOOD} />
      <Top x={x - 0.1} y={y - 0.05} z={6.1}>
        {Array.from({ length: Math.round((len + 0.2) * 4) }).map((_, i) => (
          <g key={i}>
            <line x1={i * 8} y1={0} x2={i * 8} y2={35} stroke={WALNUT} strokeOpacity={0.4} />
            <circle cx={i * 8 + 4} cy={3} r={0.6} fill={WALNUT} opacity={0.5} />
            <circle cx={i * 8 + 4} cy={32} r={0.6} fill={WALNUT} opacity={0.5} />
          </g>
        ))}
      </Top>
      {[y - 0.02, y + 0.98].map((yy) => (
        <g key={yy}>
          {Array.from({ length: n }).map((_, i) => (
            <g key={i}>
              <Box x={at(i)} y={yy} z={6} w={0.08} d={0.08} h={13} c={WALNUT} />
              <Box x={at(i) - 0.02} y={yy - 0.02} z={19} w={0.12} d={0.12} h={2} c={shade(WALNUT, -0.1)} noOutline />
            </g>
          ))}
          <Box x={x - 0.1} y={yy} z={16} w={len + 0.2} d={0.08} h={3} c={WOOD} />
          <Box x={x - 0.1} y={yy} z={10} w={len + 0.2} d={0.06} h={2} c={WOOD} />
        </g>
      ))}
      {/* lanterns on the front corner posts */}
      {[at(0), at(n - 1)].map((px) => {
        const [lx, ly] = iso(px + 0.04, y + 1.02, 21);
        return (
          <g key={px}>
            <path d={`M${f(lx - 3.4)} ${f(ly - 6)} h6.8 l-1.2 -2.4 h-4.4z`} fill={IRON} />
            <rect x={lx - 2.4} y={ly - 6} width={4.8} height={6} rx={1} fill={LAMP} stroke={IRON} strokeWidth={0.7} />
          </g>
        );
      })}
    </g>
  );
}

export function Train({ x, y }: { x: number; y: number }) {
  const cars = [
    { c: '#9fd3f0', h: 26 },
    { c: '#f7a7bf', h: 24 },
    { c: '#ffd86b', h: 24 },
  ];
  const wheels = (len: number) => (
    <g>
      {[7, 15, len - 15, len - 7].map((u) => (
        <g key={u}>
          <circle cx={u} cy={2} r={3.6} fill="#59483f" />
          <circle cx={u} cy={2} r={1.4} fill="#c9b8a6" />
        </g>
      ))}
      <path d={`M7 2 H15 M${len - 15} 2 H${len - 7}`} stroke="#c9b8a6" strokeWidth={1.2} />
    </g>
  );
  return (
    <g>
      {cars
        .map((car, i) => ({ ...car, yy: y + i * 1.5, i }))
        .reverse()
        .map((car) => {
          const loco = car.i === 0;
          const len = 1.35 * 32;
          return (
            <g key={car.i}>
              <Shadow cx={x + 0.4} cy={car.yy + 0.7} r={0.7} />
              <Box x={x + 0.1} y={car.yy + 0.05} z={1} w={0.6} d={1.25} h={4} c="#6f7f78" />
              <FaceX x={x + 0.7} y={car.yy + 1.3} z={5}>
                {wheels(1.25 * 32)}
              </FaceX>
              {car.i < 2 && <Box x={x + 0.35} y={car.yy + 1.3} z={6} w={0.1} d={0.25} h={3} c={IRON} />}
              {loco ? (
                <g>
                  {/* boiler + cab */}
                  <Box x={x + 0.1} y={car.yy + 0.02} z={5} w={0.6} d={0.8} h={14} c={car.c} />
                  <FaceX x={x + 0.7} y={car.yy + 0.82} z={19}>
                    <path d="M4 3h18M4 9h18" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} />
                    <circle cx={6} cy={6} r={1} fill={GOLD} />
                    <circle cx={20} cy={6} r={1} fill={GOLD} />
                  </FaceX>
                  <Cyl cx={x + 0.4} cy={car.yy + 0.2} z={19} r={0.09} h={11} c="#6f7f78" />
                  <Cyl cx={x + 0.4} cy={car.yy + 0.2} z={28} r={0.13} h={3} c="#59483f" />
                  <Ball cx={x + 0.4} cy={car.yy + 0.55} z={22} r={3.6} c={GOLD} />
                  <g transform={`translate(${iso(x + 0.4, car.yy + 0.2, 34).join(' ')})`}>
                    <path d="M0 0 q-4 -6 0 -10 q4 -5 0 -10" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" fill="none" opacity={0.75} className="anim-steam" style={{ animationDuration: '3s' }} />
                  </g>
                  <Box x={x + 0.05} y={car.yy + 0.82} z={5} w={0.7} d={0.5} h={car.h} c={shade(car.c, -0.08)} />
                  <FaceX x={x + 0.75} y={car.yy + 1.32} z={car.h + 5}>
                    <rect x={3} y={4} width={9} height={8} rx={2} fill={GLASS} {...tol(GLASS)} />
                  </FaceX>
                  <FaceY x={x + 0.05} y={car.yy + 1.32} z={car.h + 5}>
                    <rect x={5} y={4} width={12} height={8} rx={2} fill={GLASS} {...tol(GLASS)} />
                    <rect x={3} y={car.h - 9} width={16} height={2.4} fill="#fff" opacity={0.6} />
                  </FaceY>
                  <Box x={x} y={car.yy + 0.76} z={car.h + 5} w={0.8} d={0.62} h={3} c="#6f7f78" />
                  <Cyl cx={x + 0.4} cy={car.yy + 0.06} z={14} r={0.06} h={3} c={LAMP} />
                </g>
              ) : (
                <g>
                  <Box x={x + 0.05} y={car.yy} z={5} w={0.7} d={1.35} h={car.h - 2} c={car.c} />
                  <FaceX x={x + 0.75} y={car.yy + 1.35} z={car.h + 3}>
                    {[0, 1, 2].map((k) => (
                      <g key={k}>
                        <rect x={5 + k * 13} y={4} width={10} height={9} rx={2.4} fill={TRIM} {...tol(TRIM, 0.5)} />
                        <rect x={6 + k * 13} y={5} width={8} height={7} rx={1.8} fill={GLASS} />
                        <path d={`M${6 + k * 13} 5.6 q2 3 0 6`} fill="#fff" opacity={0.8} />
                      </g>
                    ))}
                    <rect x={0} y={car.h - 9} width={len} height={2.4} fill="#fff" opacity={0.6} />
                  </FaceX>
                  <FaceY x={x + 0.05} y={car.yy + 1.35} z={car.h + 3}>
                    <rect x={6} y={4} width={10} height={car.h - 7} rx={2} fill={shade(car.c, -0.12)} {...tol(car.c)} />
                    <rect x={8} y={6} width={6} height={5} rx={1} fill={GLASS} />
                  </FaceY>
                  <Box x={x} y={car.yy - 0.05} z={car.h + 3} w={0.8} d={1.45} h={3} c={shade(car.c, -0.15)} />
                  <Box x={x + 0.3} y={car.yy + 0.5} z={car.h + 6} w={0.2} d={0.3} h={2} c={shade(car.c, -0.25)} />
                </g>
              )}
            </g>
          );
        })}
    </g>
  );
}

/* ───────── butterflies (flying creatures: .sl-ambient) ───────── */
export function ButterflyFlock({ x, y, colors }: { x: number; y: number; colors: string[] }) {
  const [sx, sy] = iso(x, y, 40);
  return (
    <g className="sl-ambient" aria-hidden>
      {colors.map((c, i) => (
        <g key={i} className={i % 2 ? 'anim-fly-b' : 'anim-fly-a'} style={{ animationDelay: `${-i * 3.5}s`, animationDuration: `${16 + i * 5}s` }}>
          <g transform={`translate(${sx + i * 30} ${sy - i * 12}) scale(1.3)`}>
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

