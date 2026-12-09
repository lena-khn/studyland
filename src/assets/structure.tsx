/** Construction pieces: floor tiles, walls, fences, doors, windows, roofs and stairs. */
import { Box, FaceX, FaceY, Top, pts, shade, iso, tol } from './draw';
import { LEVEL_H, SLAB, WALL_H } from '@/engine/iso';
import type { Pt } from '@/engine/iso';
import type { RoofPiece, WallPiece } from '@/engine/types';

export const floorTop = (L: number) => L * LEVEL_H + SLAB;

export const PAINT: Record<string, string> = {
  'paint-cream': '#fff1dc',
  'paint-pink': '#f8cbd8',
  'paint-peach': '#ffd5bf',
  'paint-mint': '#cdeedd',
  'paint-lav': '#e2d5f6',
  'paint-sky': '#cfe6f3',
  // StudyLand Plus
  'plus-paint-forest': '#c9d6c3',
  'plus-paint-dusk': '#e3cfd3',
};

export const FLOOR_BASE: Record<string, string> = {
  'floor-oak': '#f0c99a',
  'floor-walnut': '#c99a72',
  'floor-pink-tile': '#fbd9e3',
  'floor-mint-tile': '#d3efe3',
  'floor-lav-carpet': '#e3d8f6',
  'floor-cream-carpet': '#fff1df',
  'floor-herringbone': '#e9bf8f',
  'path-stone': '#b8dca9',
  'path-deck': '#e6bd92',
  'path-flowers': '#b8dca9',
};
export const WALL_BASE: Record<string, string> = {
  'wall-cream': '#fff3e1',
  'wall-peach-stripe': '#ffe1cf',
  'wall-pink-dots': '#fde0e8',
  'wall-sage-leaf': '#e3f0dc',
  'wall-lav-star': '#e9e0f8',
  'wall-wood': '#e8c39c',
  'wall-brick': '#f1c3b5',
  'wall-fence': '#fffaf3',
  'wall-railing': '#fff6ee',
};
export const ROOF_BASE: Record<string, string> = {
  'roof-terracotta': '#e5896f',
  'roof-pink': '#ef9db7',
  'roof-mint': '#8fcdb2',
  'roof-lav': '#b9a2e3',
  'roof-slate': '#8eaad0',
  'roof-flat': '#e8dccd',
};

const AO = '#5c3e3a';

/** Planks pattern body (32×16, two rows) shared by oak & walnut. */
function Planks({ base, alt, light, seam, joints }: { base: string; alt: string; light: string; seam: string; joints: [number, number] }) {
  const [j1, j2] = joints;
  return (
    <>
      <rect width={32} height={16} fill={base} />
      <rect y={8} width={32} height={8} fill={alt} />
      <rect x={j1} width={32 - j1} height={8} fill={light} />
      <rect y={8} width={j2} height={8} fill={light} />
      <path d={`M0 7.7 H32 M0 15.7 H32 M${j1} 0 V8 M${j2} 8 V16`} stroke={seam} strokeOpacity={0.6} strokeWidth={0.8} />
      <path d={`M2 3.4 q5 -1.2 10 0 M${j1 + 3} 5 q5 1 ${Math.min(12, 28 - j1)} 0 M${j2 + 3} 11.5 q6 -1 ${Math.min(14, 28 - j2)} 0 M1 13 q2 0.8 ${Math.max(2, j2 - 4)} 0`} stroke={seam} strokeOpacity={0.28} strokeWidth={0.5} fill="none" />
      <path d="M0 0.5 H32 M0 8.5 H32" stroke="#fff" strokeOpacity={0.28} strokeWidth={0.6} />
    </>
  );
}

/** <defs> with all material patterns. Rendered once per scene. */
export function MaterialDefs({ idPrefix = '' }: { idPrefix?: string }) {
  const p = (id: string) => `${idPrefix}${id}`;
  return (
    <defs>
      {/* floors — 32×32 tile space */}
      <pattern id={p('pat-floor-oak')} width={32} height={16} patternUnits="userSpaceOnUse">
        <Planks base="#f0c99a" alt="#ecc28f" light="#f4d2a7" seam="#b98458" joints={[14, 6]} />
      </pattern>
      <pattern id={p('pat-floor-walnut')} width={32} height={16} patternUnits="userSpaceOnUse">
        <Planks base="#c99a72" alt="#c3926a" light="#d0a37c" seam="#8a5e3f" joints={[21, 11]} />
      </pattern>
      <pattern id={p('pat-floor-pink-tile')} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill="#fff1f5" />
        <rect width={8} height={8} fill="#f8cbd8" />
        <rect x={8} y={8} width={8} height={8} fill="#f8cbd8" />
        <path d="M0 0.3 H16 M0 8 H16 M0.3 0 V16 M8 0 V16" stroke="#e3aebd" strokeOpacity={0.7} strokeWidth={0.6} />
        <path d="M1.6 2 h3 M9.6 10 h3 M9.6 2 h2 M1.6 10 h2" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
      </pattern>
      <pattern id={p('pat-floor-mint-tile')} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill="#e3f4ec" />
        <rect x={0.6} y={0.6} width={6.8} height={6.8} rx={1.2} fill="#c6eadb" />
        <rect x={8.6} y={0.6} width={6.8} height={6.8} rx={1.2} fill="#d6f1e5" />
        <rect x={0.6} y={8.6} width={6.8} height={6.8} rx={1.2} fill="#d6f1e5" />
        <rect x={8.6} y={8.6} width={6.8} height={6.8} rx={1.2} fill="#c6eadb" />
        <path d="M1.8 2 h2.6 M9.8 10 h2.6" stroke="#fff" strokeOpacity={0.75} strokeWidth={0.8} strokeLinecap="round" />
      </pattern>
      <pattern id={p('pat-floor-lav-carpet')} width={8} height={8} patternUnits="userSpaceOnUse">
        <rect width={8} height={8} fill="#e3d8f6" />
        <path d="M0.8 3.2 l1 -1.3 1 1.3 M4.8 7.2 l1 -1.3 1 1.3" stroke="#cbbaec" strokeWidth={0.7} fill="none" strokeLinecap="round" />
        <circle cx={6} cy={2} r={0.6} fill="#f1ebfb" />
      </pattern>
      <pattern id={p('pat-floor-cream-carpet')} width={8} height={8} patternUnits="userSpaceOnUse">
        <rect width={8} height={8} fill="#fff1df" />
        <circle cx={2} cy={2} r={1.1} fill="none" stroke="#f1dbbf" strokeWidth={0.6} />
        <circle cx={6} cy={6} r={1.1} fill="none" stroke="#f1dbbf" strokeWidth={0.6} />
        <circle cx={6} cy={2} r={0.5} fill="#fffaf2" />
      </pattern>
      <pattern id={p('pat-floor-herringbone')} width={16} height={8} patternUnits="userSpaceOnUse">
        <rect width={16} height={8} fill="#e6ba88" />
        <polygon points="0,0 8,4 16,0 16,4 8,8 0,4" fill="#efc99c" />
        <path d="M0 0 L8 4 L16 0 M0 4 L8 8 L16 4 M8 0 V8 M0.3 0 V8" stroke="#b98458" strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
        <path d="M2 1.6 l3 1.5 M11 1.6 l3 -1.5" stroke="#fff" strokeOpacity={0.3} strokeWidth={0.5} />
      </pattern>
      <pattern id={p('pat-path-stone')} width={32} height={32} patternUnits="userSpaceOnUse">
        <rect width={32} height={32} fill="#b8dca9" />
        <path d="M5 13 q1 -2 2 0 M27 10 q1 -2 2 0 M13 29 q1 -2 2 0 M25 30 q1 -1.6 2 0" stroke="#8fc480" strokeWidth={0.7} fill="none" />
        <path d={STONES} fill="#cbbca9" transform="translate(0.6 1)" />
        <path d={STONES} fill="#efe7dc" stroke="#bfae98" strokeWidth={0.6} />
        <path d="M4.5 4.6 q2 -2 5 -1.2 M16 3.6 q3 -1.5 6 -0.3 M9.5 14.6 q3 -1.6 6 -0.2 M22 16 q3 -2 6 -0.4 M4 25.6 q2 -1.4 4 -0.4 M17.5 26.6 q2 -0.8 4.5 0" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} fill="none" strokeLinecap="round" />
        <circle cx={13} cy={10.5} r={0.9} fill="#fff6e9" />
      </pattern>
      <pattern id={p('pat-path-deck')} width={32} height={32} patternUnits="userSpaceOnUse">
        <rect width={32} height={10.67} fill="#e6bd92" />
        <rect y={10.67} width={32} height={10.67} fill="#eac59d" />
        <rect y={21.33} width={32} height={10.67} fill="#e1b689" />
        <path d="M0 10.3 H32 M0 21 H32 M0 31.6 H32 M18 10.67 V21.33" stroke="#a8794f" strokeOpacity={0.7} strokeWidth={0.9} />
        <path d="M3 4 q7 -1 14 0 M20 7 q5 0.8 9 0 M4 16 q6 1 11 0 M22 15 q4 -0.8 8 0 M8 26 q8 -1 16 0" stroke="#b98458" strokeOpacity={0.3} strokeWidth={0.5} fill="none" />
        <path d="M2 2.5 v1 M30 2.5 v1 M2 13 v1 M16 13 v1 M20 13 v1 M30 13 v1 M2 24 v1 M30 24 v1" stroke="#8a5e3f" strokeWidth={1} strokeLinecap="round" />
        <path d="M0 0.6 H32 M0 11.2 H32 M0 21.9 H32" stroke="#fff" strokeOpacity={0.3} strokeWidth={0.6} />
      </pattern>
      <pattern id={p('pat-path-flowers')} width={32} height={32} patternUnits="userSpaceOnUse">
        <rect width={32} height={32} fill="#b8dca9" />
        <ellipse cx={10} cy={22} rx={7} ry={4} fill="#c6e4b6" />
        <ellipse cx={25} cy={9} rx={6} ry={3.5} fill="#c6e4b6" />
        <path d="M3 13 l-0.6 -2.4 M4 13 l0.4 -2.6 M16 18 l-0.5 -2.2 M17 18 l0.6 -2.4 M28 21 l-0.4 -2.4 M8 31 l0.4 -2.4 M21 30 l-0.5 -2.3" stroke="#86c276" strokeWidth={0.7} strokeLinecap="round" />
        <path d="M14 8 a1.2 1.2 0 1 1 0.1 0 M15.6 9.2 a1.2 1.2 0 1 1 0.1 0 M13.4 9.8 a1.2 1.2 0 1 1 0.1 0" fill="#8fc77f" />
        {(
          [
            [6, 6, '#f5b9cc'],
            [21, 13, '#fff6e9'],
            [11, 22, '#ffe5a3'],
            [26, 26, '#d8c9f1'],
            [27, 3, '#f5b9cc'],
          ] as Array<[number, number, string]>
        ).map(([x, y, c], i) => (
          <g key={i}>
            <path d={`M${x} ${y - 1.6} a1.3 1.3 0 1 1 0.1 0 M${x + 1.6} ${y} a1.3 1.3 0 1 1 0.1 0 M${x} ${y + 1.6} a1.3 1.3 0 1 1 0.1 0 M${x - 1.6} ${y} a1.3 1.3 0 1 1 0.1 0`} fill={c} stroke={shade(c, -0.4)} strokeOpacity={0.35} strokeWidth={0.4} />
            <circle cx={x} cy={y} r={0.9} fill="#f3c86b" />
          </g>
        ))}
      </pattern>
      {/* walls — 32 wide, 96 tall face space */}
      <pattern id={p('pat-wall-cream')} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill="#fff3e1" />
        <path d="M3 4 h0.8 M11 6 h0.8 M7 12 h0.8 M14 14 h0.8" stroke="#f1dfc6" strokeWidth={0.8} strokeLinecap="round" />
      </pattern>
      <pattern id={p('pat-wall-peach-stripe')} width={8} height={8} patternUnits="userSpaceOnUse">
        <rect width={8} height={8} fill="#fff0e4" />
        <rect width={4} height={8} fill="#ffd8c2" />
        <path d="M6 0 V8" stroke="#ffcfb5" strokeWidth={0.5} />
        <circle cx={2} cy={4} r={0.6} fill="#fff" opacity={0.7} />
      </pattern>
      <pattern id={p('pat-wall-pink-dots')} width={12} height={12} patternUnits="userSpaceOnUse">
        <rect width={12} height={12} fill="#fde0e8" />
        <circle cx={3.4} cy={3.5} r={1.7} fill="#f6c6d4" />
        <circle cx={9.4} cy={9.5} r={1.7} fill="#f6c6d4" />
        <circle cx={3} cy={3} r={1.7} fill="#fff" />
        <circle cx={9} cy={9} r={1.7} fill="#fff" />
      </pattern>
      <pattern id={p('pat-wall-sage-leaf')} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill="#e7f2e1" />
        <path d="M3 9 q2 -3 3 -7 M11 16 q2 -3 3 -7" stroke="#9fc79a" strokeWidth={0.6} fill="none" />
        <path d="M4.3 6 q-3 -0.5 -3 -3 q3 0.2 3 3 Z M5.4 4 q2.6 -0.6 3 -3 q-2.8 0.2 -3 3 Z M12.3 13 q-3 -0.5 -3 -3 q3 0.2 3 3 Z M13.4 11 q2.6 -0.6 3 -3 q-2.8 0.2 -3 3 Z" fill="#b9d8b5" />
      </pattern>
      <pattern id={p('pat-wall-lav-star')} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill="#ece4fa" />
        <path d="M5 2 l1 2.2 2.3 .3 -1.7 1.6 .4 2.3 -2-1.1 -2 1.1 .4-2.3 -1.7-1.6 2.3-.3z" fill="#fff6c9" stroke="#e6d48f" strokeOpacity={0.5} strokeWidth={0.4} />
        <path d="M13 9.5 a2.6 2.6 0 1 0 1.8 4.4 a2 2 0 1 1 -1.8 -4.4 Z" fill="#dccdf5" />
        <circle cx={10} cy={4} r={0.6} fill="#c9b6ee" />
        <circle cx={3} cy={13} r={0.6} fill="#fff" />
      </pattern>
      <pattern id={p('pat-wall-wood')} width={16} height={96} patternUnits="userSpaceOnUse">
        <rect width={8} height={96} fill="#e8c39c" />
        <rect x={8} width={8} height={96} fill="#e3bb91" />
        <path d="M7.7 0 V96 M15.7 0 V96" stroke="#b98458" strokeOpacity={0.55} strokeWidth={0.8} />
        <path d="M3 10 q-1 14 0 28 q1 12 0 24 M11 30 q1 16 0 34 M5 70 q-0.6 8 0 18" stroke="#c9956a" strokeOpacity={0.35} strokeWidth={0.5} fill="none" />
        <path d="M0.8 0 V96 M8.8 0 V96" stroke="#fff" strokeOpacity={0.22} strokeWidth={0.6} />
        <circle cx={4} cy={5} r={0.6} fill="#9c6c4a" />
        <circle cx={12} cy={5} r={0.6} fill="#9c6c4a" />
      </pattern>
      <pattern id={p('pat-wall-brick')} width={16} height={8} patternUnits="userSpaceOnUse">
        <rect width={16} height={8} fill="#f8e1d8" />
        <rect x={0.5} y={0.5} width={15} height={3} rx={1} fill="#efb9a9" />
        <rect x={-7.5} y={4.5} width={15} height={3} rx={1} fill="#e9ad9c" />
        <rect x={8.5} y={4.5} width={15} height={3} rx={1} fill="#f2c1b2" />
        <path d="M1.5 1.1 h5 M9.5 5.1 h4" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.5} />
      </pattern>
      <pattern id={p('pat-siding')} width={32} height={12} patternUnits="userSpaceOnUse">
        <path d="M0 11.4 H32" stroke="#5c3e3a" strokeOpacity={0.1} strokeWidth={1.1} />
        <path d="M0 0.6 H32" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.7} />
      </pattern>
      <pattern id={p('pat-grid')} width={32} height={32} patternUnits="userSpaceOnUse">
        <path d="M0 0 H32 V32" fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.8} strokeDasharray="3 3" />
      </pattern>
      <radialGradient id={p('glow')}>
        <stop offset="0" stopColor="#fff6c9" stopOpacity={0.8} />
        <stop offset="1" stopColor="#fff6c9" stopOpacity={0} />
      </radialGradient>
    </defs>
  );
}

const STONES =
  'M3 4 Q6 1 10 3 Q13 5 11 9 Q8 12 4 10 Q1 8 3 4Z M15 3 Q19 1 23 3 Q25 6 22 8 Q18 10 15 8 Q13 6 15 3Z M8 14 Q13 12 17 15 Q19 19 15 22 Q10 24 7 21 Q5 17 8 14Z M21 15 Q26 12 29 16 Q31 20 27 23 Q22 24 20 20 Q19 17 21 15Z M3 25 Q7 23 10 26 Q11 29 7 30 Q3 31 2 28Z M16 26 Q20 25 24 27 Q25 30 21 31 Q17 31 15 29Z';

const fillFor = (id: string, base: Record<string, string>, prefix = '') =>
  id === 'wall-fence' || id === 'wall-railing' ? base[id] : `url(#${prefix}pat-${id})`;

/* ───────── floors ───────── */
export function FloorTileView({
  L,
  x,
  y,
  m,
  sideLeft,
  sideRight,
  outdoor,
  className,
}: {
  L: number;
  x: number;
  y: number;
  m: string;
  sideLeft: boolean;
  sideRight: boolean;
  outdoor: boolean;
  className?: string;
}) {
  if (outdoor) {
    return (
      <g className={className}>
        <Top x={x} y={y} z={1}>
          <rect width={32} height={32} fill={`url(#pat-${m})`} />
        </Top>
      </g>
    );
  }
  const z0 = floorTop(L) - SLAB;
  const edge = L === 0 ? '#e9d9c4' : '#f3e4d2';
  return (
    <g className={className}>
      {sideLeft && (
        <g>
          <polygon points={pts([iso(x, y + 1, z0 + SLAB), iso(x + 1, y + 1, z0 + SLAB), iso(x + 1, y + 1, z0), iso(x, y + 1, z0)])} fill={edge} {...tol(edge, 0.55)} />
          <path d={`M${iso(x, y + 1, z0 + SLAB - 1.2).join(',')} L${iso(x + 1, y + 1, z0 + SLAB - 1.2).join(',')}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} />
        </g>
      )}
      {sideRight && (
        <polygon points={pts([iso(x + 1, y, z0 + SLAB), iso(x + 1, y + 1, z0 + SLAB), iso(x + 1, y + 1, z0), iso(x + 1, y, z0)])} fill={shade(edge, -0.12)} {...tol(edge, 0.55)} />
      )}
      <Top x={x} y={y} z={z0 + SLAB}>
        <rect width={32} height={32} fill={`url(#pat-${m})`} />
      </Top>
    </g>
  );
}

/* ───────── openings (drawn in 32×H wall-face space) ───────── */
const GLASS_IN = '#cfeaf5';
const GLASS_OUT = '#ffe9b3';
const TRIM = '#fffaf3';

function FlowerBox({ y, c }: { y: number; c: string }) {
  return (
    <g>
      <path d={`M7 ${y - 1} q-2 -5 1 -6 M12 ${y - 1} q0 -6 3 -6 M20 ${y - 1} q1 -5 4 -5 M25 ${y - 1} q2 -4 0 -6`} stroke="#6fae6a" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <path d={`M6 ${y - 3} a2.2 2.2 0 1 1 0.1 0 M15 ${y - 6} a2.4 2.4 0 1 1 0.1 0 M24 ${y - 5} a2.2 2.2 0 1 1 0.1 0`} fill={c} {...tol(c, 0.6)} strokeWidth={0.6} />
      <path d={`M10 ${y - 2} a2 1.4 0 1 1 0.1 0 M20 ${y - 2} a2 1.4 0 1 1 0.1 0`} fill="#8fcf86" />
      <rect x={4} y={y} width={24} height={6} rx={1.5} fill="#d9a77c" {...tol('#d9a77c')} />
      <path d={`M5.5 ${y + 3} H26.5`} stroke="#9c6c4a" strokeOpacity={0.35} strokeWidth={0.6} />
    </g>
  );
}

function Opening({ id, color, H, interior }: { id: string; color: string; H: number; interior: boolean }) {
  const glass = interior ? GLASS_IN : GLASS_OUT;
  const shine = <path d="M10 28 l5 -4 M10 32 l2.5 -2" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.2} strokeLinecap="round" />;
  switch (id) {
    case 'door-wood': {
      const t = H - 70;
      return (
        <g>
          <rect x={4.5} y={t} width={23} height={70} rx={2} fill={TRIM} {...tol('#e8d6c0')} />
          <rect x={7.5} y={t + 3} width={17} height={67} rx={1.5} fill={color} {...tol(color)} />
          <path d={`M10 ${t + 6} h12 v10 h-12 Z`} fill={glass} {...tol(color, 0.6)} strokeWidth={0.8} />
          <path d={`M16 ${t + 6} v10 M10 ${t + 11} h12`} stroke={color} strokeWidth={1} />
          <rect x={10} y={t + 20} width={12} height={20} rx={1.5} fill={shade(color, 0.12)} {...tol(color, 0.55)} strokeWidth={0.7} />
          <rect x={10} y={t + 44} width={12} height={21} rx={1.5} fill={shade(color, 0.12)} {...tol(color, 0.55)} strokeWidth={0.7} />
          <path d={`M8.6 ${t + 5} V${H - 2}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1} strokeLinecap="round" />
          <circle cx={21.5} cy={t + 41} r={1.7} fill="#f2bd4b" {...tol('#f2bd4b')} strokeWidth={0.6} />
          {!interior && (
            <g>
              <circle cx={16} cy={t + 29} r={4.2} fill="none" stroke="#6fae6a" strokeWidth={2.2} />
              <path d={`M14 ${t + 33} l2 -1.4 2 1.4 -0.6 2.2 M16 ${t + 31.6} l-1.6 2.6`} fill="#ef6f86" stroke="#ef6f86" strokeWidth={0.8} />
            </g>
          )}
        </g>
      );
    }
    case 'door-arch': {
      const t = H - 70;
      return (
        <g>
          <path d={`M4 ${H} V${t + 12} a12 12 0 0 1 24 0 V${H} Z`} fill={TRIM} {...tol('#e8d6c0')} />
          <path d={`M7 ${H} V${t + 13} a9 9 0 0 1 18 0 V${H} Z`} fill={color} {...tol(color)} />
          <path d={`M11.5 ${t + 6} V${H - 2} M16 ${t + 4} V${H - 2} M20.5 ${t + 6} V${H - 2}`} stroke={shade(color, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} />
          <path d={`M10 ${t + 20} V${t + 14} a6 6 0 0 1 12 0 V${t + 20} Z`} fill={glass} {...tol(color, 0.7)} strokeWidth={0.8} />
          <path d={`M16 ${t + 8} V${t + 20}`} stroke={color} strokeWidth={1} />
          <path d={`M7 ${t + 28} h7 M7 ${t + 56} h7`} stroke="#6b5246" strokeOpacity={0.75} strokeWidth={1.6} strokeLinecap="round" />
          <circle cx={22} cy={t + 42} r={1.7} fill="#f2bd4b" {...tol('#f2bd4b')} strokeWidth={0.6} />
          <path d={`M8.4 ${t + 14} V${H - 2}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
          {!interior && (
            <g>
              <path d={`M3 ${H - 2} q-2 -20 2 -40 q3 -16 11 -20 q8 3 12 18 M5 ${H - 30} q-3 -2 -2 -5 M27 ${t + 14} q3 0 3 3`} stroke="#6fae6a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
              <path d={`M4 ${H - 46} q-3 -3 0 -5 q3 2 0 5 Z M8 ${t + 6} q-1 -4 3 -4 q0 3 -3 4 Z M25 ${t + 4} q0 -4 3 -3 q0 3 -3 3 Z M3 ${H - 20} q-3 -2 -1 -5 q3 2 1 5 Z`} fill="#8fcf86" {...tol('#8fcf86')} strokeWidth={0.6} />
              <path d={`M6 ${H - 38} a1.8 1.8 0 1 1 0.1 0 M16 ${t - 1} a1.8 1.8 0 1 1 0.1 0 M27 ${t + 9} a1.6 1.6 0 1 1 0.1 0`} fill="#f5b9cc" {...tol('#f5b9cc')} strokeWidth={0.6} />
            </g>
          )}
        </g>
      );
    }
    case 'window-square':
      return (
        <g>
          <rect x={4} y={20} width={24} height={29} rx={2} fill={color} {...tol(color)} />
          <rect x={7} y={23} width={18} height={23} rx={1} fill={glass} {...tol(color, 0.5)} strokeWidth={0.6} />
          {interior && <path d="M15 31 a3 3 0 0 1 5 -1 a2.4 2.4 0 0 1 2 4 h-8 a2 2 0 0 1 1 -3 Z" fill="#fff" opacity={0.85} />}
          <path d="M16 23 V46 M7 34.5 H25" stroke={color} strokeWidth={2} />
          {shine}
          <rect x={2.5} y={48} width={27} height={3.2} rx={1} fill={TRIM} {...tol('#e8d6c0')} />
          {interior ? <SillSprout /> : <FlowerBox y={51.5} c="#f5b9cc" />}
        </g>
      );
    case 'window-arch':
      return (
        <g>
          <path d="M4 55 V30 a12 12 0 0 1 24 0 V55 Z" fill={color} {...tol(color)} />
          <path d="M7 52 V30 a9 9 0 0 1 18 0 V52 Z" fill={glass} {...tol(color, 0.5)} strokeWidth={0.6} />
          <path d="M16 21 V52 M7 37 H25 M9.5 24.5 L16 30 L22.5 24.5" stroke={color} strokeWidth={1.6} fill="none" />
          <path d="M14 18.5 h4 l-0.6 3.4 h-2.8 Z" fill={TRIM} {...tol('#e8d6c0')} />
          {shine}
          <rect x={2.5} y={54} width={27} height={3.2} rx={1} fill={TRIM} {...tol('#e8d6c0')} />
          {interior ? <SillSprout y={54} /> : <FlowerBox y={57.5} c="#d8c9f1" />}
        </g>
      );
    case 'window-round':
      return (
        <g>
          <circle cx={16} cy={36} r={11.5} fill={color} {...tol(color)} />
          <circle cx={16} cy={36} r={8} fill={glass} {...tol(color, 0.6)} strokeWidth={0.7} />
          <path d="M16 28 V44 M8 36 H24" stroke={color} strokeWidth={1.2} />
          <path d="M16 25.6 v0.1 M26.4 36 h-0.1 M16 46.4 v-0.1 M5.6 36 h0.1 M23.4 28.6 l-0.1 0.1 M8.6 28.6 l0.1 0.1 M23.4 43.4 l-0.1 -0.1 M8.6 43.4 l0.1 -0.1" stroke={shade(color, -0.4)} strokeWidth={1.6} strokeLinecap="round" />
          <path d="M11 32 a6 6 0 0 1 4 -3" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'window-curtain':
      return (
        <g>
          <rect x={6} y={22} width={20} height={27} rx={2} fill={TRIM} {...tol('#e8d6c0')} />
          <rect x={8} y={24} width={16} height={23} fill={glass} />
          <path d="M16 24 V47 M8 35 H24" stroke={TRIM} strokeWidth={1.6} />
          <path d="M10 28 l4 -3" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.2} strokeLinecap="round" />
          <path d="M2.5 20 q3 9 0.5 17 q4 3 7.5 -1 q-1.5 -8 0 -16 Z" fill={color} {...tol(color)} />
          <path d="M3 37 q2 6 -0.5 13 h6.5 q-2.5 -6 1 -13.5 Z" fill={color} {...tol(color)} />
          <path d="M29.5 20 q-3 9 -0.5 17 q-4 3 -7.5 -1 q1.5 -8 0 -16 Z" fill={color} {...tol(color)} />
          <path d="M29 37 q-2 6 0.5 13 h-6.5 q2.5 -6 -1 -13.5 Z" fill={color} {...tol(color)} />
          <path d="M5 22 q0.5 7 -0.5 13 M7.5 22 q1 6 0 12 M27 22 q-0.5 7 0.5 13 M24.5 22 q-1 6 0 12" stroke={shade(color, -0.45)} strokeOpacity={0.35} strokeWidth={0.6} fill="none" />
          <path d="M3 36 h7 M22 36 h7" stroke="#f2bd4b" strokeWidth={1.4} strokeLinecap="round" />
          <rect x={1.5} y={18} width={29} height={2.6} rx={1.3} fill="#c9a46a" {...tol('#c9a46a')} />
          <circle cx={1.8} cy={19.3} r={1.8} fill="#c9a46a" />
          <circle cx={30.2} cy={19.3} r={1.8} fill="#c9a46a" />
          {!interior && <FlowerBox y={50} c={shade(color, -0.1)} />}
        </g>
      );
    default:
      return null;
  }
}

function SillSprout({ y = 48 }: { y?: number }) {
  return (
    <g>
      <path d={`M21 ${y} h6 l-0.8 -4.5 h-4.4 Z`} fill="#e8a27f" {...tol('#e8a27f')} strokeWidth={0.7} />
      <path d={`M24 ${y - 4.5} v-3 M24 ${y - 7} q-3 0 -3.6 -2.6 q3 -0.2 3.6 2.6 Z M24 ${y - 6.6} q2.8 -0.4 3.4 -3 q-2.8 0 -3.4 3 Z`} fill="#8fcf86" stroke="#57ad82" strokeWidth={0.6} />
    </g>
  );
}

/* ───────── walls ───────── */
export function WallView({
  L,
  dir,
  x,
  y,
  piece,
  height,
  interior,
  paint,
  openColor,
  ghost,
  children,
}: {
  L: number;
  dir: 'h' | 'v';
  x: number;
  y: number;
  piece: WallPiece;
  height: number;
  interior: boolean;
  paint: string;
  openColor?: string;
  ghost?: 'ok' | 'bad';
  children?: React.ReactNode; // decor drawn on face
}) {
  const z0 = floorTop(L);
  const T = 0.1;
  const low = piece.m === 'wall-fence' || piece.m === 'wall-railing';
  const zBase = piece.m === 'wall-fence' && L === 0 ? 0 : z0;
  const tint = ghost ? (ghost === 'ok' ? '#9fe0a0' : '#f28b8b') : undefined;
  const opacity = ghost ? 0.75 : 1;

  if (low) {
    const H = piece.m === 'wall-fence' ? 22 : 24;
    const c = tint ?? WALL_BASE[piece.m];
    const Face = dir === 'h' ? FaceY : FaceX;
    const fy = dir === 'h' ? y : y + 1;
    const s = tol(tint ?? '#e8d6c0');
    return (
      <g opacity={opacity}>
        <Face x={x} y={fy} z={zBase + H}>
          {piece.m === 'wall-fence' ? (
            <>
              {!tint && <path d={`M1 ${H} q1 -4 2 -1 q0.6 -3 1.6 0 M15 ${H} q1 -3 2 0 M27 ${H} q0.6 -4 2 -1 q0.8 -2 1.4 0.6`} stroke="#7fbe72" strokeWidth={1} fill="none" strokeLinecap="round" />}
              <path d={`M0 7 H32 V10.5 H0 Z M0 15 H32 V18.5 H0 Z`} fill={shade(c, -0.1)} {...s} strokeWidth={0.7} />
              <path d={[2.5, 10.5, 18.5, 26.5].map((px) => `M${px} ${H} V4 Q${px + 2.5} -0.5 ${px + 5} 4 V${H} Z`).join(' ')} fill={c} {...s} strokeWidth={0.8} />
              <path d={[3.6, 11.6, 19.6, 27.6].map((px) => `M${px} ${H - 2} V5`).join(' ')} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
              <path d={[5, 13, 21, 29].map((px) => `M${px} 9 v0.1 M${px} 17 v0.1`).join(' ')} stroke="#a08876" strokeWidth={1.1} strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d={[3, 11, 19, 27].map((px) => `M${px} 5 q-2 4 0 7.5 q2.4 4 0 7.5 h3.4 q-2.4 -3.5 0 -7.5 q2 -3.5 0 -7.5 Z`).join(' ')} fill={c} {...s} strokeWidth={0.6} />
              <path d={[3.6, 11.6, 19.6, 27.6].map((px) => `M${px} 7 q-1 2.5 0 5`).join(' ')} stroke="#fff" strokeOpacity={0.8} strokeWidth={0.7} fill="none" strokeLinecap="round" />
              <rect x={0} y={H - 3} width={32} height={3} fill={shade(c, -0.08)} {...s} strokeWidth={0.6} />
              <rect x={-0.5} y={0} width={33} height={5} rx={2.2} fill={tint ?? '#e7c39c'} {...tol(tint ?? '#e7c39c')} strokeWidth={0.8} />
              <path d="M1.5 1.4 H30.5" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} strokeLinecap="round" />
            </>
          )}
        </Face>
      </g>
    );
  }

  const ext = PAINT[paint] ?? PAINT['paint-cream'];
  const faceFill = tint ?? (interior ? fillFor(piece.m, WALL_BASE) : ext);
  const solid = tint ?? (interior ? WALL_BASE[piece.m] ?? '#fff3e1' : ext);
  const capColor = tint ?? '#fff8ef';
  const showOpen = piece.open && height >= WALL_H * 0.9;
  const tall = height > 30;

  const faceContent = (
    <>
      <rect width={32} height={height} fill={faceFill} />
      {!tint && !interior && <rect width={32} height={height} fill="url(#pat-siding)" />}
      {!tint && <rect width={32} height={3} fill={AO} opacity={0.07} />}
      {!tint && interior && tall && (
        <g>
          <rect y={height - 8} width={32} height={8} fill="#fffaf3" />
          <path d={`M0 ${height - 8} H32`} stroke="#c9ab8e" strokeOpacity={0.7} strokeWidth={1} />
          <path d={`M0 ${height - 6.6} H32`} stroke="#fff" strokeOpacity={0.9} strokeWidth={0.8} />
          <rect y={height - 1.6} width={32} height={1.6} fill={AO} opacity={0.12} />
        </g>
      )}
      {!tint && !interior && tall && L === 0 && (
        <g>
          <rect y={height - 6} width={32} height={6} fill={shade(ext, -0.12)} />
          <path d={`M0 ${height - 6} H32 M10 ${height - 6} V${height} M24 ${height - 6} V${height}`} stroke={shade(ext, -0.45)} strokeOpacity={0.3} strokeWidth={0.7} />
        </g>
      )}
      {showOpen && <Opening id={piece.open!} color={openColor ?? '#fff1dc'} H={height} interior={interior} />}
      {!showOpen && tall && children}
      <rect width={32} height={height} fill="none" {...tol(solid, 0.35)} />
    </>
  );

  // ambient occlusion on the floor where an interior wall meets it
  const aoStrip = !tint && interior && (
    <Top x={x} y={y} z={z0 + 0.3}>
      {dir === 'h' ? <rect width={32} height={4} fill={AO} opacity={0.09} /> : <rect width={4} height={32} fill={AO} opacity={0.09} />}
    </Top>
  );
  const endFill = shade(solid, -0.15);

  if (dir === 'h') {
    const cap = [iso(x, y - T, z0 + height), iso(x + 1, y - T, z0 + height), iso(x + 1, y, z0 + height), iso(x, y, z0 + height)];
    return (
      <g opacity={opacity}>
        {aoStrip}
        <FaceY x={x} y={y} z={z0 + height}>
          {faceContent}
        </FaceY>
        <polygon points={pts(cap)} fill={capColor} {...tol('#e8d6c0')} />
        {!tint && <path d={`M${cap[3].join(',')} L${cap[2].join(',')}`} transform="translate(0 0.8)" stroke="#fff" strokeOpacity={0.8} strokeWidth={0.8} />}
        <polygon points={pts([iso(x + 1, y - T, z0 + height), iso(x + 1, y, z0 + height), iso(x + 1, y, z0), iso(x + 1, y - T, z0)])} fill={endFill} {...tol(solid, 0.5)} />
      </g>
    );
  }
  const cap = [iso(x - T, y, z0 + height), iso(x, y, z0 + height), iso(x, y + 1, z0 + height), iso(x - T, y + 1, z0 + height)];
  return (
    <g opacity={opacity}>
      {aoStrip}
      <FaceX x={x} y={y + 1} z={z0 + height}>
        {faceContent}
      </FaceX>
      <polygon points={pts(cap)} fill={capColor} {...tol('#e8d6c0')} />
      {!tint && <path d={`M${cap[1].join(',')} L${cap[2].join(',')}`} transform="translate(0 0.8)" stroke="#fff" strokeOpacity={0.8} strokeWidth={0.8} />}
      <polygon points={pts([iso(x - T, y + 1, z0 + height), iso(x, y + 1, z0 + height), iso(x, y + 1, z0), iso(x - T, y + 1, z0)])} fill={shade(solid, -0.05)} {...tol(solid, 0.5)} />
    </g>
  );
}

/* ───────── roofs ───────── */
const sp = (p: Pt) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
/**
 * Roof tiles that sit side by side across the ridge direction merge into one
 * continuous gable: `span` is the [start, end) run (in tiles) the tile belongs to.
 */
export function RoofView({
  L,
  x,
  y,
  piece,
  paint,
  openEnd,
  ghost,
  span,
}: {
  L: number;
  x: number;
  y: number;
  piece: RoofPiece;
  paint: string;
  openEnd: boolean; // draw visible gable end
  ghost?: 'ok' | 'bad';
  span?: [number, number];
}) {
  const ze = floorTop(L) + WALL_H;
  const base = ghost ? (ghost === 'ok' ? '#9fe0a0' : '#f28b8b') : ROOF_BASE[piece.m] ?? '#e5896f';
  const ext = PAINT[paint] ?? '#fff1dc';
  const op = ghost ? 0.7 : 1;
  if (piece.m === 'roof-flat') {
    const o = 0.04;
    return (
      <g opacity={op}>
        <Box x={x - o} y={y - o} z={ze} w={1 + 2 * o} d={1 + 2 * o} h={6} c={base} top={shade(base, 0.25)} />
        {!ghost && (
          <Top x={x} y={y} z={ze + 6}>
            <rect x={2.5} y={2.5} width={27} height={27} rx={2} fill={shade(base, 0.32)} {...tol(base, 0.35)} />
            <path d="M2.5 16 H29.5 M16 2.5 V29.5" stroke={shade(base, -0.4)} strokeOpacity={0.25} strokeWidth={0.7} />
            <circle cx={26} cy={26} r={1.4} fill={shade(base, -0.3)} />
          </Top>
        )}
      </g>
    );
  }
  const rot = piece.rot ?? 0;
  const [a0, a1] = span ?? (rot ? [x, x + 1] : [y, y + 1]);
  const width = a1 - a0;
  const R = Math.min(20 + 16 * width, 74);
  const mid = (a0 + a1) / 2;
  const hAt = (a: number) => ze + R * (1 - Math.abs(2 * (a - mid)) / width);
  const ov = 0.08; // eave overhang
  // tile-local coordinate along the slope axis
  const s0 = rot ? x : y;
  const s1 = s0 + 1;
  const cuts = [s0, ...(mid > s0 && mid < s1 ? [mid] : []), s1];
  const P = (along: number, across: number, z: number) => (rot ? iso(along, across, z) : iso(across, along, z));
  const c0 = rot ? y : x;
  const c1 = c0 + 1;
  const line = shade(base, -0.45);
  const quads = [] as React.ReactNode[];
  for (let i = 0; i < cuts.length - 1; i++) {
    let p = cuts[i];
    let q = cuts[i + 1];
    const atA0 = p === a0;
    const atA1 = q === a1;
    const zp = hAt(p) - (atA0 ? 4 : 0);
    const zq = hAt(q) - (atA1 ? 4 : 0);
    if (atA0) p -= ov;
    if (atA1) q += ov;
    const back = (p + q) / 2 < mid; // plane sloping away from the viewer
    const pts4 = [P(p, c0, zp), P(p, c1, zp), P(q, c1, zq), P(q, c0, zq)];
    const fill = back ? shade(base, 0.12) : rot ? shade(base, -0.08) : base;
    quads.push(<polygon key={i} points={pts(pts4)} fill={fill} {...tol(base, 0.45)} />);
    if (ghost) continue;
    // scalloped shingle courses, aligned on an absolute 0.2-tile grid so neighbours line up
    const zAt = (a: number) => zp + ((zq - zp) * (a - p)) / (q - p);
    const toward = back ? -1 : 1; // eave direction along the slope
    let d = '';
    const step = 0.2;
    for (let a = Math.ceil((p - a0) / step + 1e-6) * step + a0; a < q - 1e-6; a += step) {
      if (Math.abs(a - mid) < 0.02) continue;
      for (let j = 0; j < 4; j++) {
        const ca = c0 + j / 4;
        const cb = ca + 0.25;
        const da = 0.07 * toward;
        if (j === 0) d += `M${sp(P(a, ca, zAt(a)))} `;
        d += `Q${sp(P(a + da, (ca + cb) / 2, zAt(a + da)))} ${sp(P(a, cb, zAt(a)))} `;
      }
    }
    if (d) quads.push(<path key={`s${i}`} d={d} fill="none" stroke={line} strokeOpacity={0.4} strokeWidth={0.8} />);
    // highlight along the upper (ridge-side) edge of the lit plane
    if (!back) {
      const hp = P(p + 0.03, c0 + 0.08, zAt(p + 0.03));
      const hq = P(p + 0.03, c1 - 0.08, zAt(p + 0.03));
      if (!atA0) quads.push(<path key={`h${i}`} d={`M${sp(hp)} L${sp(hq)}`} stroke="#fff" strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" />);
    }
    // fascia board along the front eave
    if (atA1) {
      quads.push(<polygon key={`f${i}`} points={pts([P(q, c0, zq), P(q, c1, zq), P(q, c1, zq - 3), P(q, c0, zq - 3)])} fill={shade(base, -0.28)} {...tol(base, 0.45)} />);
    }
  }
  // ridge cap
  let ridge: React.ReactNode = null;
  if (!ghost && mid >= s0 && mid < s1) {
    const r0 = P(mid, c0 - 0.02, hAt(mid) + 1);
    const r1 = P(mid, c1 + 0.02, hAt(mid) + 1);
    const d = `M${sp(r0)} L${sp(r1)}`;
    ridge = (
      <g>
        <path d={d} stroke={shade(base, -0.4)} strokeOpacity={0.7} strokeWidth={4.6} strokeLinecap="round" />
        <path d={d} stroke={shade(base, 0.18)} strokeWidth={2.8} strokeLinecap="round" />
      </g>
    );
  }
  // visible gable end (only drawn once per column, on the first tile of the run)
  let gable: React.ReactNode = null;
  if (openEnd && s1 === a1) {
    const cEnd = c1;
    const G = (a: number, z: number) => (rot ? iso(a, cEnd, z) : iso(cEnd, a, z));
    const tri = [G(a0, ze), G(mid, ze + R - 2), G(a1, ze)];
    const siding = [0.3, 0.58]
      .map((t) => {
        const zz = ze + (R - 2) * t;
        const da = (width / 2) * t;
        return `M${sp(G(a0 + da + 0.04, zz))} L${sp(G(a1 - da - 0.04, zz))}`;
      })
      .join(' ');
    const vc = G(mid, ze + (R - 2) * 0.42);
    gable = (
      <g>
        <polygon points={pts(tri)} fill={ext} {...tol(ext)} />
        {!ghost && (
          <g>
            <path d={siding} stroke={AO} strokeOpacity={0.1} strokeWidth={1} />
            <polyline points={pts(tri)} transform="translate(0 1.6)" fill="none" stroke={TRIM} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={vc[0]} cy={vc[1]} r={5} fill={GLASS_OUT} {...tol('#c9a46a', 0.7)} strokeWidth={1.6} />
            <path d={`M${vc[0]} ${vc[1] - 5} v10 M${vc[0] - 5} ${vc[1]} h10`} stroke={TRIM} strokeWidth={1} />
          </g>
        )}
      </g>
    );
  }
  return (
    <g opacity={op}>
      {quads}
      {ridge}
      {gable}
    </g>
  );
}

/* ───────── stairs (1×2 footprint rising toward y=0) ───────── */
export function StairsArt({ m, L }: { m: string; L: number }) {
  const N = 8;
  const rise = LEVEL_H / N;
  const carpet = m === 'stairs-pink';
  const tread = carpet ? '#f6e6d2' : '#e2b48a';
  const side = carpet ? '#fff3e6' : '#cf9f72';
  const runner = '#ef9fb8';
  void L;
  const rail = '#b98458';
  return (
    <g>
      {Array.from({ length: N }).map((_, k) => {
        const i = N - 1 - k;
        const y0 = 2 - (i + 1) * 0.25;
        const z = (i + 1) * rise;
        return (
          <g key={i}>
            <Box x={0.05} y={y0} z={0} w={0.9} d={0.25} h={z} c={side} top={tread} />
            {carpet ? (
              <g>
                <Top x={0.28} y={y0} z={z + 0.2}>
                  <rect width={14} height={8} fill={runner} />
                  <path d="M1.2 0 V8 M12.8 0 V8" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} />
                </Top>
                <FaceY x={0.28} y={y0 + 0.25} z={z}>
                  <rect width={14} height={rise} fill={shade(runner, -0.06)} {...tol(runner, 0.4)} />
                  <path d={`M-1 ${rise - 0.8} H15`} stroke="#f2bd4b" strokeWidth={1.2} strokeLinecap="round" />
                </FaceY>
              </g>
            ) : (
              <path d={`M${iso(0.05, y0 + 0.25, z - 1.2).join(',')} L${iso(0.95, y0 + 0.25, z - 1.2).join(',')}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} />
            )}
          </g>
        );
      })}
      {/* stringer detail on the +x side */}
      <path d={`M${iso(0.95, 2, 3).join(',')} L${iso(0.95, 0.05, LEVEL_H - 6).join(',')}`} stroke={shade(side, -0.4)} strokeOpacity={0.3} strokeWidth={0.8} />
      {/* railing along +x side: balusters, newel posts and a chunky handrail */}
      <path
        d={Array.from({ length: N })
          .map((_, i) => {
            const [bx, by] = iso(0.9, 2 - (i + 0.5) * 0.25, (i + 1) * rise);
            return `M${bx.toFixed(1)},${by.toFixed(1)} v-21`;
          })
          .join(' ')}
        stroke={TRIM}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Box x={0.85} y={1.84} z={0} w={0.1} d={0.1} h={rise + 30} c={rail} />
      <path d={`M${iso(0.9, 1.88, rise + 27).join(',')} L${iso(0.9, 0.08, LEVEL_H + 22).join(',')}`} stroke={shade(rail, -0.4)} strokeOpacity={0.7} strokeWidth={4.6} strokeLinecap="round" />
      <path d={`M${iso(0.9, 1.88, rise + 27).join(',')} L${iso(0.9, 0.08, LEVEL_H + 22).join(',')}`} stroke={rail} strokeWidth={3} strokeLinecap="round" />
      <path d={`M${iso(0.9, 1.8, rise + 28).join(',')} L${iso(0.9, 0.2, LEVEL_H + 22).join(',')}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={0.8} strokeLinecap="round" transform="translate(0 -0.8)" />
    </g>
  );
}

