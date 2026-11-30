/**
 * StudyLand town illustrations: civic buildings, cottages, trees, street props
 * and water features, drawn with the shared isometric primitives so the town
 * shares the projection, tinted outlines and upper-left light of player houses
 * (docs/ASSET_STYLE_GUIDE.md). Everything here is pure, prop-driven SVG — the
 * world composes and memoises it in TownWorld.
 */
import { memo, type ReactNode } from 'react';
import { Ball, Box, Cyl, FaceX, FaceY, Shadow, Top, iso, pts, shade, tol } from '@/assets/draw';

/* ───────── shared bits ───────── */
const GLASS = '#bfe6f5';
const GLASS_HI = '#e9f8fd';
const WOOD = '#d9a77c';
const WALNUT = '#b98458';

/** Simple framed window in face space (u, v from the top of the wall). */
function Win({ u, v, w = 16, h = 18, arch, curtain }: { u: number; v: number; w?: number; h?: number; arch?: boolean; curtain?: string }) {
  const r = arch ? w / 2 : 3;
  return (
    <g>
      <rect x={u - 1.5} y={v - 1.5} width={w + 3} height={h + 3} rx={r + 1} fill="#fffaf3" {...tol('#fffaf3', 0.6)} />
      <rect x={u} y={v} width={w} height={h} rx={r} fill={GLASS} />
      <path d={`M${u + 3} ${v + h - 4} l${w * 0.45} ${-h * 0.55}`} stroke={GLASS_HI} strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
      <path d={`M${u + w / 2} ${v} v${h} M${u} ${v + h / 2 + (arch ? 2 : 0)} h${w}`} stroke="#fffaf3" strokeWidth={1.4} />
      {curtain && <path d={`M${u} ${v + 1} q${w * 0.2} ${h * 0.4} 0 ${h * 0.8} z M${u + w} ${v + 1} q${-w * 0.2} ${h * 0.4} 0 ${h * 0.8} z`} fill={curtain} opacity={0.9} />}
      <rect x={u - 2} y={v + h} width={w + 4} height={2.5} rx={1} fill={shade('#fffaf3', -0.08)} />
    </g>
  );
}

function Door({ u, v, w = 15, h = 26, c }: { u: number; v: number; w?: number; h?: number; c: string }) {
  return (
    <g>
      <rect x={u - 2} y={v - 2} width={w + 4} height={h + 2} rx={w / 2 + 2} fill="#fffaf3" {...tol('#fffaf3', 0.6)} />
      <rect x={u} y={v} width={w} height={h} rx={w / 2} fill={c} {...tol(c)} />
      <path d={`M${u + w / 2} ${v + 2} v${h - 2}`} stroke={shade(c, -0.25)} strokeOpacity={0.4} />
      <circle cx={u + w - 3.5} cy={v + h * 0.6} r={1.3} fill="#f2bd4b" />
    </g>
  );
}

/** Gable roof with its ridge running along x. */
function GableRoof({ x, y, w, d, h, c, wall, rise = 26, over = 0.14 }: { x: number; y: number; w: number; d: number; h: number; c: string; wall: string; rise?: number; over?: number }) {
  const r = h + rise;
  const o = over;
  const back = [iso(x - o, y - o, h), iso(x + w + o, y - o, h), iso(x + w + o, y + d / 2, r), iso(x - o, y + d / 2, r)];
  const front = [iso(x - o, y + d / 2, r), iso(x + w + o, y + d / 2, r), iso(x + w + o, y + d + o, h), iso(x - o, y + d + o, h)];
  const gable = [iso(x + w, y, h), iso(x + w, y + d / 2, r - 1), iso(x + w, y + d, h)];
  const rows = 4;
  return (
    <g>
      <polygon points={pts(back)} fill={shade(c, 0.18)} {...tol(c)} />
      <polygon points={pts(gable)} fill={shade(wall, -0.14)} {...tol(wall)} />
      <polygon points={pts(front)} fill={c} {...tol(c)} />
      {Array.from({ length: rows - 1 }).map((_, i) => {
        const t = (i + 1) / rows;
        const yy = y + d / 2 + (d / 2 + o) * t;
        const zz = r - (r - h) * t;
        return <polyline key={i} points={pts([iso(x - o, yy, zz), iso(x + w + o, yy, zz)])} stroke={shade(c, -0.45)} strokeOpacity={0.28} fill="none" />;
      })}
      <polyline points={pts([iso(x - o, y + d / 2, r), iso(x + w + o, y + d / 2, r)])} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Four-sided pyramid roof (towers, gazebos). */
function HipRoof({ x, y, w, d, h, c, rise = 30, over = 0.12 }: { x: number; y: number; w: number; d: number; h: number; c: string; rise?: number; over?: number }) {
  const o = over;
  const apex = iso(x + w / 2, y + d / 2, h + rise);
  const a = iso(x - o, y + d + o, h);
  const b = iso(x + w + o, y + d + o, h);
  const e = iso(x + w + o, y - o, h);
  return (
    <g>
      <polygon points={pts([a, b, apex])} fill={c} {...tol(c)} />
      <polygon points={pts([b, e, apex])} fill={shade(c, -0.14)} {...tol(c)} />
      <path d={`M${a[0]} ${a[1]} L${apex[0]} ${apex[1]}`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} />
    </g>
  );
}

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

/** Generic front-face windows + centred door. */
function Facade({ b, doorColor, arch, curtain }: { b: BuildingSpec; doorColor: string; arch?: boolean; curtain?: string }) {
  const cols = Math.round(b.w * 2);
  const doorCol = Math.floor(cols / 2);
  const tall = b.h > 62;
  return (
    <FaceY x={b.x} y={b.y + b.d} z={b.h}>
      {/* plinth + ambient band */}
      <rect x={0} y={b.h - 6} width={b.w * 32} height={6} fill={shade(b.wall, -0.18)} opacity={0.55} />
      {Array.from({ length: cols }).map((_, i) =>
        i === doorCol ? (
          <Door key={i} u={i * 16 + 0.5} v={b.h - 27} c={doorColor} />
        ) : (
          <g key={i}>
            <Win u={i * 16 + 2} v={b.h - 40} w={12} h={tall ? 18 : 15} arch={arch} curtain={curtain} />
            {tall && <Win u={i * 16 + 2} v={8} w={12} h={14} arch={arch} curtain={curtain} />}
          </g>
        ),
      )}
    </FaceY>
  );
}
function SideWindows({ b, arch }: { b: BuildingSpec; arch?: boolean }) {
  const cols = Math.max(1, Math.round(b.d * 1.5));
  const step = (b.d * 32) / cols;
  return (
    <FaceX x={b.x + b.w} y={b.y + b.d} z={b.h}>
      <rect x={0} y={b.h - 6} width={b.d * 32} height={6} fill={shade(b.wall, -0.3)} opacity={0.5} />
      {Array.from({ length: cols }).map((_, i) => (
        <g key={i}>
          <Win u={i * step + step / 2 - 7} v={b.h - 40} w={14} h={16} arch={arch} />
          {b.h > 62 && <Win u={i * step + step / 2 - 7} v={9} w={14} h={13} arch={arch} />}
        </g>
      ))}
    </FaceX>
  );
}

function Steps({ x, y, w, c = '#efe2cf' }: { x: number; y: number; w: number; c?: string }) {
  return (
    <g>
      <Box x={x} y={y} z={0} w={w} d={0.42} h={5} c={c} />
      <Box x={x + 0.1} y={y} z={5} w={w - 0.2} d={0.22} h={4} c={shade(c, 0.05)} />
    </g>
  );
}

function Flag({ x, y, z, c }: { x: number; y: number; z: number; c: string }) {
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <Cyl cx={x} cy={y} z={z} r={0.025} h={26} c="#e9e3da" />
      <g transform={`translate(${sx} ${sy - 26})`}>
        <path d="M0 0 q7 -3 14 1 t12 0 v10 q-6 -3 -12 0 t-14 -1z" fill={c} {...tol(c)} className="anim-sway" style={{ animationDuration: '5s' }} />
      </g>
    </g>
  );
}

function Planter({ x, y, c = '#f7a7bf' }: { x: number; y: number; c?: string }) {
  return (
    <g>
      <Box x={x} y={y} z={0} w={0.5} d={0.32} h={8} c={WOOD} />
      <Ball cx={x + 0.15} cy={y + 0.16} z={13} r={5} c="#86cf6c" />
      <Ball cx={x + 0.35} cy={y + 0.16} z={12} r={4.5} c="#9ddc7f" />
      <circle cx={iso(x + 0.15, y + 0.16, 16)[0]} cy={iso(x + 0.15, y + 0.16, 16)[1]} r={1.8} fill={c} />
      <circle cx={iso(x + 0.38, y + 0.2, 14)[0]} cy={iso(x + 0.38, y + 0.2, 14)[1]} r={1.8} fill="#ffd86b" />
    </g>
  );
}

function Awning({ x, y, w, z, c, drop = 10 }: { x: number; y: number; w: number; z: number; c: string; drop?: number }) {
  // sloping striped canopy sticking out of the +y face
  const a = iso(x, y, z);
  const b = iso(x + w, y, z);
  const c2 = iso(x + w, y + 0.38, z - drop);
  const d = iso(x, y + 0.38, z - drop);
  const stripes = Math.round(w * 6);
  return (
    <g>
      <polygon points={pts([a, b, c2, d])} fill="#fffaf3" {...tol(c)} />
      {Array.from({ length: stripes }).map((_, i) =>
        i % 2 ? null : (
          <polygon
            key={i}
            points={pts([iso(x + (w * i) / stripes, y, z), iso(x + (w * (i + 1)) / stripes, y, z), iso(x + (w * (i + 1)) / stripes, y + 0.38, z - drop), iso(x + (w * i) / stripes, y + 0.38, z - drop)])}
            fill={c}
          />
        ),
      )}
      <FaceY x={x} y={y + 0.38} z={z - drop}>
        <path d={`M0 0 ${Array.from({ length: stripes }).map(() => `q${(w * 32) / stripes / 2} 6 ${(w * 32) / stripes} 0`).join(' ')}`} fill={c} {...tol(c)} />
      </FaceY>
    </g>
  );
}

function CafeTable({ x, y, umbrella }: { x: number; y: number; umbrella?: string }) {
  const [ux, uy] = iso(x, y, 40);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.28} />
      <Cyl cx={x} cy={y} z={0} r={0.03} h={14} c="#c9b8a6" />
      <Cyl cx={x} cy={y} z={14} r={0.2} h={2} c="#fffaf3" />
      <Cyl cx={x - 0.08} cy={y - 0.04} z={16} r={0.04} h={4} c="#f5b9cc" />
      {umbrella && (
        <g>
          <Cyl cx={x} cy={y} z={16} r={0.02} h={24} c="#e9e3da" />
          <path d={`M${ux - 20} ${uy + 6} Q${ux} ${uy - 14} ${ux + 20} ${uy + 6} q-5 -3 -10 0 q-5 -3 -10 0 q-5 -3 -10 0 q-5 -3 -10 0z`} fill={umbrella} {...tol(umbrella)} />
          <path d={`M${ux - 10} ${uy + 3} Q${ux - 3} ${uy - 8} ${ux} ${uy - 5}`} stroke="#fff" strokeOpacity={0.6} fill="none" />
        </g>
      )}
    </g>
  );
}

export const Building = memo(function Building({ b }: { b: BuildingSpec }) {
  const { x, y, w, d, h, wall, roof } = b;
  let body: ReactNode;
  switch (b.kind) {
    case 'greenhouse': {
      const ribs = Math.round(w * 3);
      body = (
        <g>
          <Box x={x} y={y} z={0} w={w} d={d} h={8} c="#e8d8c4" />
          <Box x={x} y={y} z={8} w={w} d={d} h={h - 8} c="#cfeaf5" top="#e9f8fd" />
          <FaceY x={x} y={y + d} z={h}>
            {Array.from({ length: ribs + 1 }).map((_, i) => (
              <line key={i} x1={(i * w * 32) / ribs} y1={0} x2={(i * w * 32) / ribs} y2={h - 8} stroke="#fff" strokeWidth={2} />
            ))}
            <line x1={0} y1={(h - 8) / 2} x2={w * 32} y2={(h - 8) / 2} stroke="#fff" strokeWidth={1.5} />
            {Array.from({ length: ribs }).map((_, i) => (
              <g key={`p${i}`} transform={`translate(${(i + 0.5) * ((w * 32) / ribs)} ${h - 10})`}>
                <circle cy={-7} r={7} fill={i % 2 ? '#86cf6c' : '#9ddc7f'} opacity={0.9} />
                {i % 3 === 0 && <circle cx={3} cy={-10} r={2.2} fill="#f7a7bf" />}
              </g>
            ))}
            <Door u={w * 16 - 8} v={h - 30} c="#a8dcb6" />
          </FaceY>
          <FaceX x={x + w} y={y + d} z={h}>
            {Array.from({ length: Math.round(d * 3) + 1 }).map((_, i) => (
              <line key={i} x1={(i * d * 32) / Math.round(d * 3)} y1={0} x2={(i * d * 32) / Math.round(d * 3)} y2={h - 8} stroke="#fff" strokeWidth={2} />
            ))}
          </FaceX>
          {/* glass barrel roof */}
          <GableRoof x={x} y={y} w={w} d={d} h={h} c="#d6f0f7" wall="#cfeaf5" rise={22} over={0.06} />
          <Cyl cx={x + w / 2} cy={y + d / 2} z={h + 18} r={0.3} h={14} c="#e9f8fd" />
          <Ball cx={x + w / 2} cy={y + d / 2} z={h + 36} r={5} c="#f2bd4b" />
          <Planter x={x + 0.2} y={y + d + 0.15} />
          <Planter x={x + w - 0.7} y={y + d + 0.15} c="#c6b3f2" />
        </g>
      );
      break;
    }
    case 'station': {
      body = (
        <g>
          <Box x={x} y={y} z={0} w={w} d={d} h={h} c={wall} />
          <Facade b={b} doorColor="#8fc1a9" arch />
          <SideWindows b={b} arch />
          <HipRoof x={x} y={y} w={w} d={d} h={h} c={roof} rise={26} />
          {/* clock turret */}
          <Box x={x + w / 2 - 0.35} y={y + d / 2 - 0.35} z={h + 12} w={0.7} d={0.7} h={22} c="#fff6e9" />
          <FaceY x={x + w / 2 - 0.35} y={y + d / 2 + 0.35} z={h + 34}>
            <circle cx={11} cy={10} r={7} fill="#fffaf3" {...tol('#fffaf3')} />
            <path d="M11 10 v-4 M11 10 l3 2" stroke="#59483f" strokeWidth={1.2} strokeLinecap="round" />
          </FaceY>
          <HipRoof x={x + w / 2 - 0.35} y={y + d / 2 - 0.35} w={0.7} d={0.7} h={h + 34} c={roof} rise={16} />
          {/* platform canopy toward the railway */}
          <Box x={x + w} y={y} z={0} w={1.4} d={d} h={4} c="#efe2cf" />
          {[0.3, d - 0.3].map((yy) => (
            <Cyl key={yy} cx={x + w + 1.1} cy={y + yy} z={4} r={0.05} h={34} c="#fffaf3" />
          ))}
          <Box x={x + w} y={y - 0.1} z={38} w={1.5} d={d + 0.2} h={4} c={roof} />
        </g>
      );
      break;
    }
    case 'university': {
      body = (
        <g>
          <Box x={x} y={y} z={0} w={w} d={d} h={h} c={wall} />
          <Facade b={b} doorColor="#8eaad0" arch />
          <SideWindows b={b} arch />
          <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={30} />
          {/* bell tower */}
          <Box x={x + w / 2 - 0.5} y={y + 0.3} z={h} w={1} d={1} h={52} c={wall} />
          <FaceY x={x + w / 2 - 0.5} y={y + 1.3} z={h + 52}>
            <circle cx={16} cy={14} r={9} fill="#fffaf3" {...tol('#fffaf3')} />
            <path d="M16 14 v-6 M16 14 l4 3" stroke="#59483f" strokeWidth={1.4} strokeLinecap="round" />
            <rect x={9} y={28} width={14} height={16} rx={7} fill={GLASS} {...tol(GLASS)} />
          </FaceY>
          <HipRoof x={x + w / 2 - 0.5} y={y + 0.3} w={1} d={1} h={h + 52} c={roof} rise={30} />
          <Flag x={x + w / 2} y={y + 0.8} z={h + 82} c="#f7a7bf" />
          <Steps x={x + w / 2 - 0.8} y={y + d} w={1.6} />
          {/* banners */}
          <FaceY x={x} y={y + d} z={h}>
            <rect x={6} y={10} width={8} height={22} rx={2} fill="#f7a7bf" {...tol('#f7a7bf')} />
            <rect x={w * 32 - 14} y={10} width={8} height={22} rx={2} fill="#9fd3f0" {...tol('#9fd3f0')} />
          </FaceY>
        </g>
      );
      break;
    }
    default: {
      const doorColor = { library: '#8fc1a9', cafe: '#ef6f86', community: '#9d86e0', shop: '#e5896f', office: '#f2bd4b', showcase: '#e98aa9', beachcafe: '#6cb9d8' }[b.kind] ?? '#8fc1a9';
      const stilts = b.kind === 'beachcafe';
      const base = stilts ? 10 : 0;
      const bb = stilts ? { ...b, h: h - base } : b;
      body = (
        <g>
          {stilts &&
            [
              [0.15, 0.15],
              [w - 0.15, 0.15],
              [0.15, d - 0.15],
              [w - 0.15, d - 0.15],
            ].map(([sx, sy], i) => <Box key={i} x={x + sx - 0.06} y={y + sy - 0.06} z={0} w={0.12} d={0.12} h={base} c={WALNUT} />)}
          {stilts && <Box x={x - 0.2} y={y - 0.2} z={base - 3} w={w + 0.4} d={d + 0.6} h={3} c={WOOD} />}
          <g transform={stilts ? `translate(0 ${-base})` : undefined}>
            <Box x={x} y={y} z={0} w={w} d={d} h={bb.h} c={wall} />
            <Facade b={bb} doorColor={doorColor} arch={b.kind === 'library' || b.kind === 'showcase'} curtain={b.kind === 'cafe' || b.kind === 'beachcafe' ? '#f7a7bf' : undefined} />
            <SideWindows b={bb} arch={b.kind === 'library'} />
            {b.kind === 'library' && (
              <FaceY x={x} y={y + d} z={bb.h}>
                {/* columns & pediment */}
                {[0.18, 0.42, 0.58, 0.82].map((t) => (
                  <rect key={t} x={w * 32 * t - 3} y={12} width={6} height={bb.h - 18} rx={2} fill="#fffaf3" {...tol('#fffaf3', 0.55)} />
                ))}
                <path d={`M${w * 8} 12 L${w * 16} 0 L${w * 24} 12z`} fill="#fffaf3" {...tol('#fffaf3', 0.6)} />
                {/* open-book emblem */}
                <path d={`M${w * 16 - 7} 9 q3.5 -3 7 0 q3.5 -3 7 0 v-0 l0 0`} fill="none" stroke="#57ad82" strokeWidth={1.6} strokeLinecap="round" />
              </FaceY>
            )}
            {b.kind === 'showcase' && (
              <FaceY x={x} y={y + d} z={bb.h}>
                {[0.2, 0.8].map((t) => (
                  <rect key={t} x={w * 32 * t - 3} y={8} width={6} height={bb.h - 14} rx={2} fill="#fffaf3" {...tol('#fffaf3', 0.55)} />
                ))}
                <path d={`M${w * 16} 3 l2.5 5 5.5 .8 -4 3.8 1 5.4 -5 -2.6 -5 2.6 1 -5.4 -4 -3.8 5.5 -.8z`} fill="#f2bd4b" {...tol('#f2bd4b')} />
              </FaceY>
            )}
            {b.kind === 'shop' && (
              <FaceY x={x} y={y + d} z={bb.h}>
                {/* display window with a tiny sofa and lamp */}
                <rect x={6} y={bb.h - 38} width={w * 32 * 0.4} height={28} rx={4} fill={GLASS} {...tol(GLASS)} />
                <rect x={12} y={bb.h - 22} width={22} height={8} rx={3} fill="#f7a7bf" />
                <rect x={10} y={bb.h - 26} width={26} height={6} rx={3} fill={shade('#f7a7bf', 0.2)} />
                <path d={`M${w * 32 * 0.4 - 4} ${bb.h - 14} v-14 m-4 0 h8 l-2 -5 h-4z`} stroke="#b98458" strokeWidth={1.2} fill="#ffd86b" />
              </FaceY>
            )}
            {(b.kind === 'cafe' || b.kind === 'shop' || b.kind === 'beachcafe') && (
              <Awning x={x} y={y + d} w={w} z={bb.h - 12} c={b.kind === 'shop' ? '#ffbf98' : b.kind === 'beachcafe' ? '#9fd3f0' : '#ef6f86'} />
            )}
            {b.kind === 'community' ? (
              <g>
                <GableRoof x={x} y={y} w={w} d={d} h={bb.h} c={roof} wall={wall} rise={28} />
                <Box x={x + w / 2 - 0.4} y={y + d / 2 - 0.4} z={bb.h + 14} w={0.8} d={0.8} h={26} c="#fffaf3" />
                <FaceY x={x + w / 2 - 0.4} y={y + d / 2 + 0.4} z={bb.h + 40}>
                  <circle cx={12.8} cy={11} r={7.5} fill="#fff6e9" {...tol('#fff6e9')} />
                  <path d="M12.8 11 v-5 M12.8 11 l3 2" stroke="#59483f" strokeWidth={1.2} strokeLinecap="round" />
                </FaceY>
                <HipRoof x={x + w / 2 - 0.4} y={y + d / 2 - 0.4} w={0.8} d={0.8} h={bb.h + 40} c={roof} rise={20} />
              </g>
            ) : b.kind === 'office' ? (
              <g>
                <Box x={x - 0.08} y={y - 0.08} z={bb.h} w={w + 0.16} d={d + 0.16} h={5} c={roof} />
                {/* scaffold + hard-hat sign */}
                {[0.2, 1.2].map((t) => (
                  <Box key={t} x={x + w + 0.1} y={y + t} z={0} w={0.06} d={0.06} h={bb.h + 16} c="#f2bd4b" />
                ))}
                <Box x={x + w + 0.08} y={y + 0.15} z={bb.h - 6} w={0.1} d={1.2} h={3} c={WOOD} />
                <Box x={x + w + 0.08} y={y + 0.15} z={22} w={0.1} d={1.2} h={3} c={WOOD} />
                <FaceY x={x} y={y + d} z={bb.h}>
                  <path d={`M${w * 16 - 12} 10 a12 9 0 0 1 24 0 h4 v3 h-32 v-3z`} fill="#ffd86b" {...tol('#ffd86b')} />
                </FaceY>
              </g>
            ) : b.kind === 'beachcafe' ? (
              <HipRoof x={x} y={y} w={w} d={d} h={bb.h} c={roof} rise={22} over={0.25} />
            ) : (
              <GableRoof x={x} y={y} w={w} d={d} h={bb.h} c={roof} wall={wall} rise={b.kind === 'library' ? 30 : 24} />
            )}
            {b.kind === 'cafe' && (
              <g>
                {/* chimney with a lazy curl of steam */}
                <Box x={x + w - 0.7} y={y + 0.4} z={bb.h + 6} w={0.35} d={0.35} h={22} c="#e8a27f" />
                <g transform={`translate(${iso(x + w - 0.52, y + 0.58, bb.h + 30).join(' ')})`}>
                  <path d="M0 0 q-4 -6 0 -10 q4 -5 0 -10" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} className="anim-steam" style={{ animationDuration: '4.5s' }} />
                </g>
              </g>
            )}
            {(b.kind === 'showcase' || b.kind === 'community') && <Flag x={x + 0.3} y={y + d / 2} z={bb.h + (b.kind === 'showcase' ? 22 : 18)} c={b.kind === 'showcase' ? '#f7a7bf' : '#a8dcb6'} />}
          </g>
          {(b.kind === 'library' || b.kind === 'showcase' || b.kind === 'community') && <Steps x={x + w / 2 - 0.7} y={y + d} w={1.4} />}
          {b.kind === 'cafe' && (
            <g>
              <CafeTable x={x + 0.5} y={y + d + 0.8} umbrella="#f7a7bf" />
              <CafeTable x={x + w - 0.5} y={y + d + 0.8} umbrella="#a8dcb6" />
            </g>
          )}
          {b.kind === 'beachcafe' && <CafeTable x={x + w + 0.6} y={y + d - 0.4} umbrella="#ffd86b" />}
          {b.kind === 'shop' && <Planter x={x + w - 0.6} y={y + d + 0.1} c="#ffbf98" />}
          {b.kind === 'office' && (
            <g>
              {[0.4, 0.9].map((t) => (
                <g key={t}>
                  <Shadow cx={x + t} cy={y + d + 0.5} r={0.12} />
                  <path
                    d={`M${iso(x + t, y + d + 0.5, 0)[0] - 4} ${iso(x + t, y + d + 0.5, 0)[1]} l4 -12 l4 12z`}
                    fill="#ffbf98"
                    {...tol('#ffbf98')}
                  />
                  <path d={`M${iso(x + t, y + d + 0.5, 0)[0] - 2.4} ${iso(x + t, y + d + 0.5, 0)[1] - 5} h4.8`} stroke="#fff" strokeWidth={1.6} />
                </g>
              ))}
              <Box x={x + w - 0.7} y={y + d + 0.2} z={0} w={0.5} d={0.35} h={6} c="#ef9a7a" />
              <Box x={x + w - 0.62} y={y + d + 0.25} z={6} w={0.34} d={0.25} h={5} c="#e8a27f" />
            </g>
          )}
        </g>
      );
    }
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
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={1} />
      <Box x={x} y={y} z={0} w={w} d={d} h={h} c={wall} />
      <FaceY x={x} y={y + d} z={h}>
        <rect x={0} y={h - 5} width={w * 32} height={5} fill={shade(wall, -0.2)} opacity={0.5} />
        <Door u={w * 16 - 8} v={h - 25} w={14} h={24} c={door} />
        <Win u={6} v={h - 31} w={11} h={12} curtain="#f7a7bf" />
        <Win u={w * 32 - 17} v={h - 31} w={11} h={12} curtain="#f7a7bf" />
        <ellipse cx={11} cy={h - 2} rx={6} ry={3} fill="#86cf6c" />
        <circle cx={9} cy={h - 4} r={1.6} fill="#f7a7bf" />
      </FaceY>
      <FaceX x={x + w} y={y + d} z={h}>
        <Win u={d * 16 - 6} v={h - 30} w={12} h={12} />
      </FaceX>
      <Box x={x + w - 0.5} y={y + 0.25} z={h + 6} w={0.28} d={0.28} h={22} c="#e8a27f" />
      <GableRoof x={x} y={y} w={w} d={d} h={h} c={roof} wall={wall} rise={24} over={0.16} />
    </g>
  );
});

/** Fenced plot lawn (drawn flat under everything). */
export function PlotGround({ x, y, size, color, mine, owned }: { x: number; y: number; size: number; color: string; mine: boolean; owned: boolean }) {
  return (
    <Top x={x} y={y} z={0.8}>
      <rect width={size * 32} height={size * 32} rx={10} fill={mine ? '#c3ecb0' : '#b6e49e'} />
      <rect x={3} y={3} width={size * 32 - 6} height={size * 32 - 6} rx={8} fill="none" stroke={color} strokeWidth={mine ? 3 : 2} strokeDasharray={mine || owned ? undefined : '6 5'} opacity={0.9} />
      {/* stepping stones to the front */}
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={size * 16 + (i % 2) * 4} cy={size * 32 - 8 - i * 9} rx={5} ry={4} fill="#efe2cf" />
      ))}
    </Top>
  );
}

/** Low hedge segments along the back and left sides of a plot. */
export function PlotHedge({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g>
      <Box x={x + 0.1} y={y} z={0} w={size - 0.2} d={0.2} h={7} c="#7fc77a" />
      <Box x={x} y={y + 0.1} z={0} w={0.2} d={size - 0.2} h={7} c="#7fc77a" />
    </g>
  );
}

export function PlotSign({ x, y, label }: { x: number; y: number; label: string }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.12} />
      <rect x={sx - 1.2} y={sy - 22} width={2.4} height={22} fill={WALNUT} />
      <rect x={sx - 17} y={sy - 33} width={34} height={14} rx={5} fill="#fffaf3" {...tol(WOOD)} />
      <text x={sx} y={sy - 23} fontSize={7.5} textAnchor="middle" fontWeight={800} fill="#6b786f">
        {label}
      </text>
      {/* a hopeful sprout */}
      <g transform={`translate(${iso(x + 0.8, y - 0.6, 0).join(' ')})`}>
        <path d="M0 0 v-7" stroke="#57ad82" strokeWidth={1.6} />
        <path d="M0 -6 q-5 -1 -6 -5 q5 0 6 5z M0 -7 q4 -3 7 -2 q-2 4 -7 2z" fill="#86cf6c" />
      </g>
    </g>
  );
}

export function Mailbox({ x, y, c = '#f7a7bf' }: { x: number; y: number; c?: string }) {
  return (
    <g>
      <Box x={x - 0.03} y={y - 0.03} z={0} w={0.06} d={0.06} h={16} c={WALNUT} />
      <Box x={x - 0.12} y={y - 0.08} z={16} w={0.24} d={0.16} h={8} c={c} />
      <rect x={iso(x + 0.1, y, 24)[0]} y={iso(x + 0.1, y, 24)[1] - 6} width={1.5} height={6} fill="#ef6f86" />
    </g>
  );
}

/* ───────── nature ───────── */
export type TreeKind = 'round' | 'blossom' | 'pine' | 'fruit' | 'birch';
export const Tree = memo(function Tree({ x, y, kind = 'round', s = 1 }: { x: number; y: number; kind?: TreeKind; s?: number }) {
  const delay = `${((x * 7 + y * 3) % 5) * 0.7}s`;
  if (kind === 'pine') {
    const [sx, sy] = iso(x, y, 0);
    return (
      <g>
        <Shadow cx={x} cy={y} r={0.32 * s} />
        <Cyl cx={x} cy={y} z={0} r={0.06} h={12 * s} c={WALNUT} />
        <g className="anim-sway" style={{ animationDelay: delay, animationDuration: '6s' }}>
          {[0, 1, 2].map((i) => {
            const base = sy - (10 + i * 16) * s;
            const half = (20 - i * 5) * s;
            const c = ['#57ad82', '#62b98b', '#76c79a'][i];
            return <path key={i} d={`M${sx - half} ${base} Q${sx} ${base + 6 * s} ${sx + half} ${base} L${sx} ${base - 26 * s}Z`} fill={c} {...tol(c)} />;
          })}
          <path d={`M${sx - 6 * s} ${sy - 46 * s} l5 -8`} stroke="#fff" strokeOpacity={0.55} strokeLinecap="round" />
        </g>
      </g>
    );
  }
  const leaf = kind === 'blossom' ? '#f7b9cf' : kind === 'birch' ? '#a8dc8a' : kind === 'fruit' ? '#7fcb74' : '#86cf6c';
  const trunk = kind === 'birch' ? '#f1e6d6' : WALNUT;
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.36 * s} />
      <Cyl cx={x} cy={y} z={0} r={0.07 * s} h={26 * s} c={trunk} />
      <g className="anim-sway" style={{ animationDelay: delay, animationDuration: '5.5s' }}>
        <Ball cx={x - 0.12} cy={y + 0.1} z={32 * s} r={12 * s} c={shade(leaf, -0.08)} />
        <Ball cx={x + 0.14} cy={y - 0.05} z={36 * s} r={12 * s} c={shade(leaf, -0.04)} />
        <Ball cx={x} cy={y} z={46 * s} r={14 * s} c={leaf} />
        {(kind === 'fruit' || kind === 'blossom') &&
          [
            [-6, -40],
            [7, -48],
            [-2, -56],
            [9, -36],
          ].map(([dx, dz], i) => {
            const [sx, sy] = iso(x, y, 0);
            return <circle key={i} cx={sx + dx * s} cy={sy + dz * s} r={2.2 * s} fill={kind === 'fruit' ? '#ef6f86' : '#fff'} opacity={0.95} />;
          })}
      </g>
    </g>
  );
});

export function Bush({ x, y, flowers }: { x: number; y: number; flowers?: string }) {
  const [sx, sy] = iso(x, y, 6);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.22} />
      <Ball cx={x - 0.08} cy={y + 0.05} z={6} r={7} c="#76c27a" />
      <Ball cx={x + 0.1} cy={y - 0.04} z={7} r={7.5} c="#86cf6c" />
      {flowers && [-4, 3, 6].map((dx, i) => <circle key={i} cx={sx + dx} cy={sy - 4 + (i % 2) * 4} r={1.8} fill={flowers} />)}
    </g>
  );
}

export function FlowerPatch({ x, y, colors }: { x: number; y: number; colors: string[] }) {
  return (
    <Top x={x} y={y} z={1}>
      <rect width={40} height={22} rx={10} fill="#d9a66f" opacity={0.5} />
      {Array.from({ length: 9 }).map((_, i) => (
        <g key={i} transform={`translate(${5 + (i % 5) * 7.5} ${5 + Math.floor(i / 5) * 9 + (i % 2) * 2})`}>
          <circle r={2.6} fill={colors[i % colors.length]} />
          <circle r={1} fill="#ffd86b" />
        </g>
      ))}
    </Top>
  );
}

export function StreetLight({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 44);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.1} />
      <Cyl cx={x} cy={y} z={0} r={0.045} h={42} c="#6f8a7d" />
      <Cyl cx={x} cy={y} z={0} r={0.08} h={5} c="#6f8a7d" />
      <circle cx={sx} cy={sy} r={10} fill="#fff4c2" opacity={0.35} className="anim-glow" />
      <path d={`M${sx - 5} ${sy - 2} h10 l-2 -6 h-6z`} fill="#5f7a6d" {...tol('#5f7a6d')} />
      <circle cx={sx} cy={sy + 1} r={3.2} fill="#ffe680" />
    </g>
  );
}

export function ParkBench({ x, y, alongY }: { x: number; y: number; alongY?: boolean }) {
  const w = alongY ? 0.3 : 0.9;
  const d = alongY ? 0.9 : 0.3;
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + d / 2} r={0.4} />
      <Box x={x + 0.05} y={y + 0.05} z={0} w={0.06} d={0.06} h={9} c={WALNUT} />
      <Box x={x + w - 0.11} y={y + d - 0.11} z={0} w={0.06} d={0.06} h={9} c={WALNUT} />
      <Box x={x} y={y} z={9} w={w} d={d} h={3} c={WOOD} />
      {alongY ? <Box x={x} y={y} z={12} w={0.06} d={d} h={9} c={WOOD} /> : <Box x={x} y={y} z={12} w={w} d={0.06} h={9} c={WOOD} />}
    </g>
  );
}

export function Fountain({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 30);
  return (
    <g>
      <Shadow cx={x} cy={y} r={1} />
      <Cyl cx={x} cy={y} z={0} r={0.9} h={9} c="#e9e3f1" top="#9fd8f0" />
      <g transform={`translate(${iso(x, y, 9).join(' ')})`}>
        <ellipse rx={26} ry={13} fill="none" stroke="#fff" strokeWidth={1.5} className="anim-ripple" style={{ animationDuration: '4.5s' }} />
      </g>
      <Cyl cx={x} cy={y} z={9} r={0.14} h={14} c="#efe7f6" />
      <Cyl cx={x} cy={y} z={23} r={0.36} h={4} c="#e9e3f1" top="#9fd8f0" />
      <path d={`M${sx} ${sy + 2} q-8 -12 -14 6 M${sx} ${sy + 2} q8 -12 14 6 M${sx} ${sy + 2} v-10`} stroke="#d6f2fb" strokeWidth={2.4} fill="none" strokeLinecap="round" className="anim-shimmer" />
    </g>
  );
}

export function Gazebo({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Shadow cx={x + 0.8} cy={y + 0.8} r={0.9} />
      <Cyl cx={x + 0.8} cy={y + 0.8} z={0} r={0.75} h={5} c="#fffaf3" />
      {[
        [0.25, 0.25],
        [1.35, 0.25],
        [0.25, 1.35],
        [1.35, 1.35],
      ].map(([a, b], i) => (
        <Box key={i} x={x + a - 0.04} y={y + b - 0.04} z={5} w={0.08} d={0.08} h={34} c="#fffaf3" />
      ))}
      <HipRoof x={x + 0.1} y={y + 0.1} w={1.4} d={1.4} h={39} c="#f7a7bf" rise={22} over={0.12} />
    </g>
  );
}

export function Playground({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <rect width={96} height={64} rx={14} fill="#f6e3c6" />
      </Top>
      {/* slide */}
      <Box x={x + 0.3} y={y + 0.3} z={0} w={0.5} d={0.5} h={24} c="#9fd3f0" />
      <polygon points={pts([iso(x + 0.8, y + 0.35, 24), iso(x + 0.8, y + 0.75, 24), iso(x + 1.8, y + 0.75, 2), iso(x + 1.8, y + 0.35, 2)])} fill="#ffd86b" {...tol('#ffd86b')} />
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
      <Ball cx={x + 0.7} cy={y + 1.5} z={5} r={3} c="#f2bd4b" />
    </g>
  );
}

export function Court({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <rect width={w * 32} height={d * 32} rx={6} fill="#9fd3f0" />
        <rect x={6} y={6} width={w * 32 - 12} height={d * 32 - 12} rx={3} fill="none" stroke="#fff" strokeWidth={2} />
        <line x1={w * 16} y1={6} x2={w * 16} y2={d * 32 - 6} stroke="#fff" strokeWidth={2} />
        <circle cx={w * 16} cy={d * 16} r={12} fill="none" stroke="#fff" strokeWidth={2} />
      </Top>
      {/* hoop */}
      <Box x={x + w - 0.3} y={y + d / 2 - 0.04} z={0} w={0.08} d={0.08} h={40} c="#6f8a7d" />
      <Box x={x + w - 0.36} y={y + d / 2 - 0.3} z={36} w={0.06} d={0.6} h={16} c="#fffaf3" />
      <Ball cx={x + 0.9} cy={y + d - 0.5} z={4} r={3.4} c="#ffbf98" />
    </g>
  );
}

export function Pond({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  return (
    <g>
      <Top x={x} y={y} z={0.9}>
        <ellipse cx={w * 16} cy={d * 16} rx={w * 16} ry={d * 16} fill="#c9a77d" opacity={0.5} />
        <ellipse cx={w * 16} cy={d * 16} rx={w * 16 - 3} ry={d * 16 - 3} fill="#8fd6f2" />
        <ellipse cx={w * 16 - 6} cy={d * 16 - 4} rx={w * 10} ry={d * 9} fill="#a9e2f6" />
        {[
          [0.3, 0.4],
          [0.62, 0.7],
          [0.75, 0.3],
        ].map(([a, b], i) => (
          <g key={i} transform={`translate(${w * 32 * a} ${d * 32 * b})`}>
            <circle r={5} fill="#76c27a" />
            <path d="M0 0 l5 -2 l0 3z" fill="#a9e2f6" />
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
      ].map(([a, b], i) => {
        const [sx, sy] = iso(a, b, 0);
        return (
          <g key={i} className="anim-sway" style={{ animationDuration: '6s', animationDelay: `${i}s` }}>
            <path d={`M${sx} ${sy} v-14 M${sx + 3} ${sy} v-11 M${sx - 3} ${sy} v-9`} stroke="#57ad82" strokeWidth={1.6} strokeLinecap="round" />
            <rect x={sx - 1.6} y={sy - 19} width={3.2} height={7} rx={1.6} fill="#b98458" />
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
        <ellipse cx={0} cy={-3} rx={6} ry={3.6} fill="#fffaf3" {...tol('#fffaf3')} />
        <circle cx={4} cy={-8} r={3} fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M6.5 -8 l3 0.8 -3 1z" fill="#f2bd4b" />
        <circle cx={4.6} cy={-8.6} r={0.7} fill="#39473e" />
      </g>
    </g>
  );
}

export function Boat({ x, y }: { x: number; y: number }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g className="anim-bob" style={{ animationDuration: '5s' }}>
        <path d="M-22 -6 q22 14 44 0 l-4 -6 h-36z" fill="#f7a7bf" {...tol('#f7a7bf')} />
        <path d="M-17 -9 h34" stroke="#fff" strokeWidth={1.6} />
        <path d="M0 -12 v-30" stroke={WALNUT} strokeWidth={1.8} />
        <path d="M1 -40 q14 12 2 26 z" fill="#fffaf3" {...tol('#fffaf3')} />
        <path d="M-1 -36 q-10 9 -2 20 z" fill="#ffd86b" {...tol('#ffd86b')} />
      </g>
    </g>
  );
}

export function Lighthouse({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.5} />
      <Cyl cx={x} cy={y} z={0} r={0.42} h={8} c="#e8d8c4" />
      <Cyl cx={x} cy={y} z={8} r={0.3} h={18} c="#fffaf3" />
      <Cyl cx={x} cy={y} z={26} r={0.28} h={14} c="#ef6f86" />
      <Cyl cx={x} cy={y} z={40} r={0.26} h={14} c="#fffaf3" />
      <Cyl cx={x} cy={y} z={54} r={0.2} h={10} c="#ffe680" />
      <circle cx={iso(x, y, 60)[0]} cy={iso(x, y, 60)[1]} r={12} fill="#fff4c2" opacity={0.4} className="anim-glow" />
      <HipRoof x={x - 0.24} y={y - 0.24} w={0.48} d={0.48} h={64} c="#ef6f86" rise={12} over={0.05} />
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
      </Top>
      <Cyl cx={x} cy={y} z={0} r={0.02} h={34} c="#e9e3da" />
      <path d={`M${ux - 22} ${uy + 7} Q${ux} ${uy - 14} ${ux + 22} ${uy + 7}z`} fill={c} {...tol(c)} />
      <path d={`M${ux - 8} ${uy + 6} Q${ux - 2} ${uy - 10} ${ux} ${uy - 3.5} Q${ux + 2} ${uy - 10} ${ux + 8} ${uy + 6}`} fill="#fff" opacity={0.7} />
    </g>
  );
}

export function SandCastle({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Box x={x} y={y} z={0} w={0.4} d={0.4} h={8} c="#f1cf94" />
      <Cyl cx={x + 0.05} cy={y + 0.05} z={8} r={0.08} h={7} c="#f1cf94" />
      <Cyl cx={x + 0.35} cy={y + 0.35} z={8} r={0.08} h={7} c="#f1cf94" />
      <path d={`M${iso(x + 0.05, y + 0.05, 15).join(' ')} v-8 l6 2 -6 2`} stroke="#b98458" fill="#ef6f86" strokeWidth={0.8} />
    </g>
  );
}

export function Bridge({ x, y, len }: { x: number; y: number; len: number }) {
  // planks running along x across the creek at avenue y
  return (
    <g>
      <Box x={x - 0.1} y={y - 0.05} z={1} w={len + 0.2} d={1.1} h={5} c={WOOD} />
      <Top x={x - 0.1} y={y - 0.05} z={6.1}>
        {Array.from({ length: Math.round((len + 0.2) * 4) }).map((_, i) => (
          <line key={i} x1={i * 8} y1={0} x2={i * 8} y2={35} stroke={WALNUT} strokeOpacity={0.4} />
        ))}
      </Top>
      {[y - 0.02, y + 0.98].map((yy) => (
        <g key={yy}>
          {Array.from({ length: Math.round(len) + 2 }).map((_, i) => (
            <Box key={i} x={x - 0.1 + i * ((len + 0.12) / (Math.round(len) + 1))} y={yy} z={6} w={0.08} d={0.08} h={12} c={WALNUT} />
          ))}
          <Box x={x - 0.1} y={yy} z={16} w={len + 0.2} d={0.08} h={3} c={WOOD} />
        </g>
      ))}
    </g>
  );
}

export function Train({ x, y }: { x: number; y: number }) {
  const cars = [
    { c: '#9fd3f0', h: 26 },
    { c: '#f7a7bf', h: 24 },
    { c: '#ffd86b', h: 24 },
  ];
  return (
    <g>
      {cars
        .map((car, i) => ({ ...car, yy: y + i * 1.5 }))
        .reverse()
        .map((car, i) => (
          <g key={i}>
            <Shadow cx={x + 0.4} cy={car.yy + 0.7} r={0.7} />
            <Box x={x + 0.05} y={car.yy} z={3} w={0.7} d={1.35} h={car.h} c={car.c} />
            <FaceX x={x + 0.75} y={car.yy + 1.35} z={car.h + 3}>
              {[0, 1, 2].map((k) => (
                <rect key={k} x={6 + k * 13} y={5} width={9} height={8} rx={2} fill={GLASS} {...tol(GLASS)} />
              ))}
              <rect x={0} y={car.h - 6} width={43} height={3} fill="#fff" opacity={0.6} />
            </FaceX>
            <Box x={x} y={car.yy - 0.05} z={car.h + 3} w={0.8} d={1.45} h={3} c={shade(car.c, -0.15)} />
          </g>
        ))}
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
