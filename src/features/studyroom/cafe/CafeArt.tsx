/**
 * Original isometric art for the café study room, drawn with the shared
 * primitives (src/assets/draw) so it matches the rest of StudyLand: light from
 * the upper left, warm tinted outlines, flat fills with one highlight. Larger
 * furniture (sofa, armchair, barista counter, bookcases, lamps, plants) is
 * rendered from the CC0 Kenney Furniture Kit by tools/sprites, in the same
 * camera and palette.
 *
 * The café is a whole room, not a diorama: the floor and walls run past every
 * screen edge (the camera never shows their ends) and the walls are tall enough
 * that the top of the screen is always wall.
 *
 * Moods change the light, not the furniture: day, golden hour, night and rain
 * share one room. Every moving thing here (clouds, rain, steam, dust, lamp
 * flicker, sway, string lights) is CSS-animated and stops under
 * prefers-reduced-motion.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { Box, Cyl, FaceX, FaceY, Shadow, Top, iso, pts, shade, tol } from '@/assets/draw';
import { CAFE_D, CAFE_W, FURNITURE, WALL_H, type CafeSeat } from './layout';

export type CafeMood = 'day' | 'golden' | 'night' | 'rain';

/** the floor and walls are drawn this far past the furnished room */
const EXT = 7;
const FW = CAFE_W + EXT;
const FD = CAFE_D + EXT;

/* ───────── palette ───────── */
export const BASE_C = {
  oak: '#dcae7c',
  oakL: '#e9c497',
  oakD: '#c38d5a',
  walnut: '#8f5f3f',
  walnutL: '#a8744f',
  walnutD: '#6f4630',
  wall: '#f3e5cd',
  wallShade: '#e9d6b6',
  wainscot: '#7fa88f',
  wainscotD: '#678f78',
  wainscotL: '#93b9a2',
  frame: '#4b6f5e',
  cream: '#fff8ec',
  marble: '#f2ebdf',
  linen: '#efe2c9',
  rug: '#c97f6a',
  rugD: '#a9634f',
  rugEdge: '#f0dfc0',
  sage: '#7fa88f',
  terracotta: '#d98e68',
  leaf: '#5f9e6e',
  leafL: '#86c08a',
  leafD: '#3f7a55',
  brass: '#d6a94f',
  brassD: '#a97f34',
  lampGlow: '#ffd98a',
  cushion: '#7fa88f',
  tile: '#f6efe2',
  ink: '#3e4a43',
};

export type CafePalette = typeof BASE_C;
/** The room's palette. Study places (src/features/studyroom/themes.ts) override parts of it. */
const PalCtx = createContext<CafePalette>(BASE_C);
export const CafePaletteProvider = PalCtx.Provider;
export const usePal = () => useContext(PalCtx);
/** Kept for older imports: the base café palette. */
export const C = BASE_C;

const SKY: Record<CafeMood, [string, string, string]> = {
  day: ['#9fd3f0', '#cfeaf6', '#f4f9ef'],
  golden: ['#f4a77e', '#fbcf9b', '#fff0cf'],
  night: ['#18233f', '#25335a', '#3b4a72'],
  rain: ['#7f95a3', '#a1b3bc', '#c3cfd0'],
};

/**
 * Room light per mood: a wash over the whole scene (multiply), sunlight strength
 * and slant (tiles travelled per px of window height), and lamp strength.
 */
export const MOOD_LIGHT: Record<CafeMood, { wash: string; washOpacity: number; sun: number; slant: number; lamps: number; sunColor: string; vignette: number }> = {
  day: { wash: '#f3d9b5', washOpacity: 0.1, sun: 0.55, slant: 1 / 46, lamps: 0, sunColor: '#fff3cf', vignette: 0.2 },
  golden: { wash: '#ffb97f', washOpacity: 0.2, sun: 0.75, slant: 1 / 30, lamps: 0.45, sunColor: '#ffd59a', vignette: 0.26 },
  night: { wash: '#232a57', washOpacity: 0.56, sun: 0, slant: 1 / 40, lamps: 1, sunColor: '#fff', vignette: 0.46 },
  rain: { wash: '#7f94aa', washOpacity: 0.3, sun: 0, slant: 1 / 40, lamps: 0.7, sunColor: '#fff', vignette: 0.34 },
};

/* ───────── defs ───────── */
export function FloorDefs({ uid }: { uid: string }) {
  const C = usePal();
  return (
    <defs>
      {/* herringbone oak in top-plane space (32 px per tile): planks 8×16 */}
      <pattern id={`${uid}-floor`} width={16} height={16} patternUnits="userSpaceOnUse">
        <rect width={16} height={16} fill={C.oak} />
        <path d="M0 0 L8 8 L8 16 L0 8Z" fill={C.oakL} opacity={0.5} />
        <path d="M8 8 L16 0 L16 8 L8 16Z" fill={C.oakD} opacity={0.22} />
        <path d="M0 0 L8 8 L16 0 M0 8 L8 16 L16 8 M8 8 V16 M0 0 V8 M16 0 V8" stroke={C.walnut} strokeOpacity={0.2} strokeWidth={0.5} fill="none" />
      </pattern>
      {/* slow tone variation so the floor doesn't read as a repeated tile */}
      <pattern id={`${uid}-floorvar`} width={112} height={80} patternUnits="userSpaceOnUse">
        <path d="M8 8 l8 8 v16 l-8 -8Z M56 40 l8 8 v16 l-8 -8Z M88 0 l8 8 v16 l-8 -8Z" fill={C.walnut} opacity={0.16} />
        <path d="M32 24 l8 -8 v16 l-8 8Z M72 56 l8 -8 v16 l-8 8Z M104 32 l8 -8 v16 l-8 8Z" fill="#fff" opacity={0.14} />
      </pattern>
      <pattern id={`${uid}-wall`} width={6} height={6} patternUnits="userSpaceOnUse">
        <rect width={6} height={6} fill={C.wall} />
        <circle cx={1.5} cy={2} r={0.35} fill={C.wallShade} opacity={0.6} />
        <circle cx={4.5} cy={4.6} r={0.3} fill="#fff" opacity={0.5} />
      </pattern>
      <pattern id={`${uid}-tile`} width={12} height={6} patternUnits="userSpaceOnUse">
        <rect width={12} height={6} fill={C.tile} />
        <path d="M0 5.6 H12 M6 0 V2.8 M0 2.8 H12 M0 2.8 V5.6 M12 2.8 V5.6" stroke="#d9cdb8" strokeWidth={0.5} />
      </pattern>
      <linearGradient id={`${uid}-wallshade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6b4a30" stopOpacity={0.16} />
        <stop offset="0.45" stopColor="#6b4a30" stopOpacity={0} />
      </linearGradient>
      {/* ambient occlusion where floor meets wall (top-plane gradient, dark at the wall) */}
      <linearGradient id={`${uid}-aoY`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a2f1c" stopOpacity={0.24} />
        <stop offset="1" stopColor="#4a2f1c" stopOpacity={0} />
      </linearGradient>
      <linearGradient id={`${uid}-aoX`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#4a2f1c" stopOpacity={0.2} />
        <stop offset="1" stopColor="#4a2f1c" stopOpacity={0} />
      </linearGradient>
      <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff1c4" stopOpacity={0.55} />
        <stop offset="0.7" stopColor="#fff1c4" stopOpacity={0.2} />
        <stop offset="1" stopColor="#fff1c4" stopOpacity={0} />
      </linearGradient>
      <linearGradient id={`${uid}-beamGold`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffc777" stopOpacity={0.75} />
        <stop offset="0.7" stopColor="#ffbf6b" stopOpacity={0.3} />
        <stop offset="1" stopColor="#ffbf6b" stopOpacity={0} />
      </linearGradient>
      <linearGradient id={`${uid}-shaft`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff6d8" stopOpacity={0.55} />
        <stop offset="1" stopColor="#fff6d8" stopOpacity={0} />
      </linearGradient>
      <radialGradient id={`${uid}-glow`}>
        <stop offset="0" stopColor="#ffd88a" stopOpacity={0.62} />
        <stop offset="0.22" stopColor="#ffcf7a" stopOpacity={0.4} />
        <stop offset="0.55" stopColor="#ffbf66" stopOpacity={0.12} />
        <stop offset="1" stopColor="#ffb85c" stopOpacity={0} />
      </radialGradient>
      <radialGradient id={`${uid}-pool`}>
        <stop offset="0" stopColor="#ffd690" stopOpacity={0.6} />
        <stop offset="0.5" stopColor="#ffcc80" stopOpacity={0.22} />
        <stop offset="1" stopColor="#ffc574" stopOpacity={0} />
      </radialGradient>
      <pattern id={`${uid}-rug`} width={24} height={24} patternUnits="userSpaceOnUse">
        <rect width={24} height={24} fill={C.rug} />
        <path d="M12 3 L21 12 L12 21 L3 12Z" fill="none" stroke={C.rugEdge} strokeOpacity={0.55} strokeWidth={1} />
        <path d="M12 8 L16 12 L12 16 L8 12Z" fill={C.rugD} opacity={0.6} />
        <circle cx={0} cy={0} r={1.4} fill={C.rugEdge} opacity={0.6} />
        <circle cx={24} cy={24} r={1.4} fill={C.rugEdge} opacity={0.6} />
      </pattern>
    </defs>
  );
}

/* ───────── floor ───────── */
/** The café floor, running past every screen edge: herringbone oak, tone variation and wall occlusion. */
export function Floor({ uid }: { uid: string }) {
  return (
    <Top x={0} y={0} z={0}>
      <rect width={FW * 32} height={FD * 32} fill={`url(#${uid}-floor)`} />
      <rect width={FW * 32} height={FD * 32} fill={`url(#${uid}-floorvar)`} />
      <rect width={FW * 32} height={28} fill={`url(#${uid}-aoY)`} />
      <rect width={28} height={FD * 32} fill={`url(#${uid}-aoX)`} />
    </Top>
  );
}

/** Rugs: a big kilim under the communal table, a round sage rug in the lounge, a runner at the door. */
export function Rugs({ uid }: { uid: string }) {
  const C = usePal();
  const { LONG, COFFEE } = FURNITURE;
  const x0 = LONG.x0 - 0.9;
  const y0 = LONG.y0 - 1.35;
  const w = LONG.x1 - LONG.x0 + 1.8;
  const d = LONG.y1 - LONG.y0 + 2.7;
  const lx = COFFEE.x + COFFEE.w / 2;
  const ly = COFFEE.y + COFFEE.d / 2 - 0.2;
  return (
    <g pointerEvents="none">
      <Top x={x0} y={y0} z={0.4}>
        <rect x={1.5} y={2} width={w * 32} height={d * 32} rx={3} fill="#4a2f1c" opacity={0.12} />
        <rect width={w * 32} height={d * 32} rx={3} fill={C.rugEdge} />
        <rect x={5} y={5} width={w * 32 - 10} height={d * 32 - 10} rx={2} fill={`url(#${uid}-rug)`} />
        <rect x={9} y={9} width={w * 32 - 18} height={d * 32 - 18} rx={1.5} fill="none" stroke={C.rugEdge} strokeWidth={1.6} opacity={0.85} />
        <rect x={13} y={13} width={w * 32 - 26} height={d * 32 - 26} rx={1} fill="none" stroke={C.rugD} strokeWidth={1} opacity={0.8} />
        {Array.from({ length: Math.floor((d * 32) / 5) }).map((_, i) => (
          <path key={i} d={`M0 ${3 + i * 5} h-3.5 M${w * 32} ${3 + i * 5} h3.5`} stroke={C.rugEdge} strokeWidth={1.2} strokeLinecap="round" />
        ))}
      </Top>
      <Top x={lx} y={ly} z={0.4}>
        <ellipse cx={1.5} cy={2} rx={62} ry={58} fill="#4a2f1c" opacity={0.1} />
        <ellipse rx={62} ry={58} fill={C.linen} />
        <ellipse rx={57} ry={53} fill={C.sage} />
        <ellipse rx={44} ry={40} fill="none" stroke={C.linen} strokeWidth={2} opacity={0.8} />
        <ellipse rx={30} ry={27} fill="none" stroke="#6a937c" strokeWidth={5} opacity={0.6} />
      </Top>
      <Top x={0.25} y={11.75} z={0.4}>
        <rect width={2.2 * 32} height={1.75 * 32} rx={3} fill="#8a6f5c" />
        <rect x={3} y={3} width={2.2 * 32 - 6} height={1.75 * 32 - 6} rx={2} fill="none" stroke={C.rugEdge} strokeWidth={1} strokeDasharray="3 2" opacity={0.7} />
      </Top>
    </g>
  );
}

/* ───────── what's outside: one scenery per study place ───────── */
export interface SceneTheme {
  view: 'town' | 'city' | 'garden' | 'sea' | 'mountains' | 'sakura' | 'countryside' | 'stars' | 'forest' | 'campus';
  weather: 'rain' | 'snow' | 'petals' | null;
  moving?: boolean;
}
const SceneCtx = createContext<SceneTheme>({ view: 'town', weather: null });
export const SceneThemeProvider = SceneCtx.Provider;
export const useSceneTheme = () => useContext(SceneCtx);

/** Hills / skyline / sea in a window (face px, w×h), drawn for the mood. */
function Scenery({ w, h, mood, rain }: { w: number; h: number; mood: CafeMood; rain: boolean }) {
  const C = usePal();
  const T = useSceneTheme();
  const night = mood === 'night';
  const gold = mood === 'golden';
  const pick = (d: string, g: string, n: string, r: string) => (night ? n : rain ? r : gold ? g : d);
  const hill = pick('#a9cfa4', '#d9b48a', '#2e3f63', '#8ea39d');
  const tree = (cx: number, cy: number, r: number, c: string) => <circle cx={cx} cy={cy} r={r} fill={c} />;
  switch (T.view) {
    case 'city': {
      // a Tokyo side street: tall narrow buildings, lit windows, small neon signs
      const neon = ['#ff8fa3', '#8fd3ff', '#ffd27a', '#b3f0c0'];
      return (
        <g>
          {Array.from({ length: Math.ceil(w / 16) + 1 }).map((_, i) => {
            const x = i * 16 - 4;
            const bh = h * (0.45 + ((i * 37) % 30) / 100);
            const c = pick('#d8d2c8', '#e0c2a8', '#232b45', '#9aa3a8');
            return (
              <g key={i}>
                <rect x={x} y={h - bh} width={15} height={bh} fill={i % 2 ? shade(c, -0.06) : c} />
                {Array.from({ length: Math.floor(bh / 9) }).map((__, j) => (
                  <rect key={j} x={x + 3 + (j % 2) * 5} y={h - bh + 4 + j * 9} width={3} height={3.4} fill={night || rain ? '#ffd98a' : '#f6efe2'} opacity={(i * 7 + j * 3) % 5 ? 0.85 : 0.25} />
                ))}
                {i % 3 === 1 && (
                  <g className="cafe-flicker">
                    <rect x={x + 10} y={h - bh * 0.7} width={4} height={14} rx={1} fill={neon[i % 4]} opacity={night || rain ? 0.95 : 0.55} />
                    {(night || rain) && <rect x={x + 7} y={h - bh * 0.7 - 3} width={10} height={20} rx={4} fill={neon[i % 4]} opacity={0.18} />}
                  </g>
                )}
              </g>
            );
          })}
          {/* wet street glow */}
          <rect y={h * 0.92} width={w} height={h * 0.08} fill={night || rain ? '#3a3f58' : '#b9b5ad'} />
          {(night || rain) && <rect y={h * 0.92} width={w} height={h * 0.08} fill="#ffb37a" opacity={0.12} />}
        </g>
      );
    }
    case 'garden':
      // inside glass: big leaves pressed close to the pane
      return (
        <g>
          <path d={`M0 ${h * 0.72} Q${w * 0.4} ${h * 0.6} ${w} ${h * 0.7} V${h} H0Z`} fill={hill} />
          {Array.from({ length: Math.ceil(w / 14) }).map((_, i) => {
            const x = i * 14 + 4;
            const y = h * (0.62 + ((i * 13) % 20) / 100);
            const c = night ? '#22384a' : i % 2 ? C.leafD : C.leaf;
            return <path key={i} className="anim-sway" style={{ transformOrigin: `${x}px ${h}px`, animationDelay: `${-i * 0.6}s` }} d={`M${x} ${h} Q${x - 8} ${y + 10} ${x} ${y} Q${x + 8} ${y + 10} ${x} ${h}Z`} fill={c} opacity={0.95} />;
          })}
          {!night && [0.25, 0.7].map((f, i) => <circle key={i} cx={w * f} cy={h * 0.68} r={2.2} fill={i ? '#f2c6d2' : '#ffe3a0'} />)}
        </g>
      );
    case 'sea': {
      const sea = pick('#8fc3d6', '#e7b98d', '#22355a', '#8ea6ad');
      return (
        <g>
          <rect y={h * 0.6} width={w} height={h * 0.4} fill={sea} />
          <rect y={h * 0.6} width={w} height={1.2} fill="#fff" opacity={night ? 0.15 : 0.5} />
          {[0.68, 0.76, 0.86].map((f, i) => (
            <path key={i} d={`M0 ${h * f} q${w / 8} -2 ${w / 4} 0 t${w / 4} 0 t${w / 4} 0 t${w / 4} 0`} stroke="#fff" strokeOpacity={night ? 0.12 : 0.4} strokeWidth={0.8} fill="none" className="anim-sway" style={{ animationDelay: `${-i}s` }} />
          ))}
          {/* a sailboat and a far lighthouse */}
          <g className="cafe-clouds" style={{ ['--cafe-w' as string]: `${w * 0.5}px`, animationDuration: '160s' }}>
            <path d={`M${w * 0.2} ${h * 0.6} l6 -12 v12Z`} fill="#fffaf0" />
            <path d={`M${w * 0.2 - 3} ${h * 0.6} h12 l-2 3 h-8Z`} fill={C.walnut} />
          </g>
          <rect x={w * 0.82} y={h * 0.44} width={4} height={h * 0.16} fill="#f5efe4" />
          <rect x={w * 0.82} y={h * 0.5} width={4} height={2.5} fill="#c97f6a" />
          {night && <circle cx={w * 0.82 + 2} cy={h * 0.44} r={6} fill="#ffe3a0" opacity={0.45} className="cafe-flicker" />}
          <path d={`M${w * 0.7} ${h * 0.6} q${w * 0.15} -10 ${w * 0.3} -4 V${h * 0.6}Z`} fill={hill} />
        </g>
      );
    }
    case 'mountains': {
      const far = pick('#b8c9d6', '#e2b79a', '#2a3757', '#a4b0b5');
      const near = pick('#8fae94', '#c99a74', '#1f2b45', '#83968f');
      const snow = T.weather === 'snow';
      return (
        <g>
          <path d={`M0 ${h * 0.62} L${w * 0.22} ${h * 0.3} L${w * 0.42} ${h * 0.55} L${w * 0.62} ${h * 0.22} L${w * 0.85} ${h * 0.5} L${w} ${h * 0.36} V${h} H0Z`} fill={far} />
          <path d={`M${w * 0.16} ${h * 0.36} L${w * 0.22} ${h * 0.3} L${w * 0.28} ${h * 0.37} L${w * 0.24} ${h * 0.35}Z M${w * 0.55} ${h * 0.3} L${w * 0.62} ${h * 0.22} L${w * 0.69} ${h * 0.31} L${w * 0.64} ${h * 0.29}Z`} fill="#fffaf3" opacity={night ? 0.5 : 0.95} />
          <path d={`M0 ${h * 0.8} Q${w * 0.3} ${h * 0.66} ${w * 0.6} ${h * 0.76} T${w} ${h * 0.72} V${h} H0Z`} fill={snow ? pick('#eef2f2', '#f2e3d6', '#3a4766', '#d9dfe0') : near} />
          {Array.from({ length: Math.ceil(w / 12) }).map((_, i) => {
            const x = i * 12 + 3;
            const y = h * (0.76 + ((i * 11) % 10) / 100);
            return <path key={i} d={`M${x} ${y - 14} l6 14 h-12Z`} fill={night ? '#16213a' : '#4f7a5f'} />;
          })}
        </g>
      );
    }
    case 'forest':
      return (
        <g>
          <path d={`M0 ${h * 0.7} Q${w * 0.5} ${h * 0.6} ${w} ${h * 0.7} V${h} H0Z`} fill={hill} />
          {Array.from({ length: Math.ceil(w / 10) }).map((_, i) => {
            const x = i * 10 + 2;
            const y = h * (0.5 + ((i * 17) % 22) / 100);
            return <path key={i} d={`M${x} ${y} l7 ${h - y} h-14Z`} fill={night ? '#17243a' : i % 2 ? '#4f7a5f' : '#5f8a6a'} />;
          })}
        </g>
      );
    case 'sakura':
      return (
        <g>
          <path d={`M0 ${h * 0.74} Q${w * 0.5} ${h * 0.64} ${w} ${h * 0.74} V${h} H0Z`} fill={pick('#b9d3a8', '#d9b48a', '#2e3f63', '#9fb3a2')} />
          {[0.15, 0.5, 0.85].map((f, i) => (
            <g key={i} className="anim-sway-lg" style={{ transformOrigin: `${w * f}px ${h}px`, animationDelay: `${-i * 2}s` }}>
              <path d={`M${w * f} ${h} V${h * 0.62}`} stroke={night ? '#2a2530' : '#7a5a4a'} strokeWidth={3} />
              {tree(w * f - 8, h * 0.56, 11, night ? '#5a4a66' : '#f3c6d3')}
              {tree(w * f + 7, h * 0.52, 12, night ? '#634f70' : '#f7d6df')}
              {tree(w * f, h * 0.46, 10, night ? '#6b5678' : '#efb7c8')}
            </g>
          ))}
          {/* paper lanterns on a line */}
          <path d={`M0 ${h * 0.3} Q${w / 2} ${h * 0.38} ${w} ${h * 0.3}`} stroke={night ? '#544' : '#8a6a5a'} strokeWidth={0.6} fill="none" />
          {[0.2, 0.45, 0.7].map((f, i) => (
            <ellipse key={i} cx={w * f} cy={h * 0.36} rx={3} ry={4} fill="#f7c27a" opacity={night ? 1 : 0.8} className={night ? 'cafe-flicker' : undefined} />
          ))}
        </g>
      );
    case 'countryside':
      // the train: fields and telegraph poles scroll past
      return (
        <g>
          <path d={`M0 ${h * 0.62} Q${w * 0.3} ${h * 0.54} ${w * 0.6} ${h * 0.6} T${w} ${h * 0.56} V${h} H0Z`} fill={pick('#b9cfa0', '#d6b07f', '#25344f', '#97a89a')} />
          <g className={T.moving ? 'cafe-scroll' : undefined} style={{ ['--cafe-w' as string]: `${w}px` }}>
            {[0, -w].map((off) => (
              <g key={off} transform={`translate(${off} 0)`}>
                <rect y={h * 0.76} width={w} height={h * 0.24} fill={pick('#9cc08a', '#c9a46a', '#1d2a42', '#86998a')} />
                {Array.from({ length: 4 }).map((_, i) => (
                  <path key={i} d={`M0 ${h * (0.8 + i * 0.05)} H${w}`} stroke={night ? '#2a3a55' : '#e8d9a6'} strokeOpacity={0.6} strokeWidth={1.4} />
                ))}
                {[0.1, 0.6].map((f, i) => (
                  <g key={i}>
                    <path d={`M${w * f} ${h * 0.78} V${h * 0.42} M${w * f - 5} ${h * 0.46} h10`} stroke={night ? '#141c2e' : '#6b5a4a'} strokeWidth={1.4} />
                    {tree(w * f + w * 0.2, h * 0.7, 8, night ? '#1b2840' : C.leafD)}
                  </g>
                ))}
                {night && <rect x={w * 0.42} y={h * 0.66} width={3} height={3} fill="#ffd98a" />}
              </g>
            ))}
          </g>
        </g>
      );
    case 'stars':
      return (
        <g>
          <circle cx={w * 0.3} cy={h * 0.3} r={9} fill="#fdf3c8" opacity={0.95} />
          <circle cx={w * 0.3 + 4} cy={h * 0.3 - 3} r={8} fill={SKY.night[0]} />
          {Array.from({ length: Math.round(w / 6) }).map((_, i) => (
            <circle key={i} cx={(i * 31) % w} cy={4 + ((i * 19) % (h * 0.7))} r={i % 4 ? 0.6 : 1.2} fill="#fff" className="anim-twinkle" style={{ animationDelay: `${-i * 0.5}s` }} />
          ))}
          <path d={`M0 ${h * 0.86} Q${w * 0.5} ${h * 0.76} ${w} ${h * 0.86} V${h} H0Z`} fill="#1d2947" />
        </g>
      );
    case 'campus':
      return (
        <g>
          <path d={`M0 ${h * 0.72} Q${w * 0.4} ${h * 0.64} ${w} ${h * 0.7} V${h} H0Z`} fill={hill} />
          <rect x={w * 0.15} y={h * 0.44} width={w * 0.7} height={h * 0.34} fill={pick('#c98f74', '#d49a74', '#3a3552', '#a48a7e')} />
          <path d={`M${w * 0.1} ${h * 0.45} L${w * 0.5} ${h * 0.3} L${w * 0.9} ${h * 0.45}Z`} fill={pick('#6f7f8a', '#8a6f5f', '#1d2440', '#6a7378')} />
          {Array.from({ length: 6 }).map((_, i) => (
            <rect key={i} x={w * (0.2 + i * 0.1)} y={h * 0.52} width={w * 0.05} height={h * 0.1} rx={w * 0.025} fill={night ? '#ffd98a' : '#f6efe2'} opacity={night ? 0.9 : 0.7} />
          ))}
          <rect x={w * 0.47} y={h * 0.2} width={w * 0.06} height={h * 0.12} fill={pick('#c98f74', '#d49a74', '#3a3552', '#a48a7e')} />
          <circle cx={w * 0.5} cy={h * 0.25} r={w * 0.02} fill="#fffaf0" />
          {tree(w * 0.08, h * 0.8, 12, night ? '#1c2a42' : C.leafD)}
          {tree(w * 0.92, h * 0.82, 10, night ? '#22324b' : C.leaf)}
        </g>
      );
    default:
      return (
        <g>
          <path d={`M0 ${h * 0.7} Q${w * 0.3} ${h * 0.56} ${w * 0.55} ${h * 0.66} T${w} ${h * 0.6} V${h} H0Z`} fill={night ? '#2e3f63' : rain ? '#8ea39d' : mood === 'golden' ? '#d9b48a' : '#a9cfa4'} />
          {Array.from({ length: Math.ceil(w / 20) }).map((_, i) => {
            const x = 4 + i * 20;
            const hh = 12 + ((i * 7) % 10);
            return (
              <g key={i}>
                <rect x={x} y={h * 0.8 - hh} width={13} height={hh + 30} fill={night ? '#26355a' : rain ? '#c9ccc4' : '#efdcc4'} />
                <path d={`M${x - 2} ${h * 0.8 - hh} l8.5 -6 l8.5 6Z`} fill={night ? '#1d2947' : ['#c97f6a', '#7fa88f', '#d9a874'][i % 3]} />
                <rect x={x + 4} y={h * 0.8 - hh + 5} width={4} height={4} fill={night ? '#ffd98a' : '#fff8ec'} opacity={night ? 0.95 : 0.6} />
              </g>
            );
          })}
          <g className="anim-sway-lg" style={{ transformOrigin: `${w * 0.15}px ${h}px` }}>
            <circle cx={w * 0.1} cy={h * 0.84} r={16} fill={night ? '#1c2a42' : C.leafD} />
            <circle cx={w * 0.2} cy={h * 0.9} r={12} fill={night ? '#22324b' : C.leaf} />
          </g>
        </g>
      );
  }
}

/* ───────── windows ───────── */
function WindowView({ w, h, mood, uid, k }: { w: number; h: number; mood: CafeMood; uid: string; k: string }) {
  const [top, mid, low] = SKY[mood];
  const id = `${uid}-sky-${k}`;
  const T = useSceneTheme();
  const night = mood === 'night';
  const rain = mood === 'rain' || T.weather === 'rain';
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.6" stopColor={mid} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#${id})`} />
      {mood === 'day' && <circle cx={w * 0.78} cy={h * 0.18} r={12} fill="#fff7d6" opacity={0.85} />}
      {mood === 'golden' && <circle cx={w * 0.25} cy={h * 0.6} r={16} fill="#ffe3a8" opacity={0.95} />}
      {night && (
        <g>
          <circle cx={w * 0.7} cy={h * 0.16} r={7} fill="#fdf3c8" />
          <circle cx={w * 0.7 + 3} cy={h * 0.16 - 2} r={6} fill={top} />
          {Array.from({ length: Math.max(4, Math.round(w / 9)) }).map((_, i) => (
            <circle key={i} cx={(i * 37) % w} cy={5 + ((i * 23) % (h * 0.45))} r={i % 3 ? 0.7 : 1.1} fill="#fff" className="anim-twinkle" style={{ animationDelay: `${-i * 0.7}s` }} />
          ))}
        </g>
      )}
      {!night && (
        <g className="cafe-clouds" style={{ ['--cafe-w' as string]: `${w}px` }}>
          {[0, -w].map((off) => (
            <g key={off} transform={`translate(${off} 0)`} fill="#fff" opacity={rain ? 0.5 : 0.8}>
              <ellipse cx={w * 0.22} cy={h * 0.24} rx={15} ry={5} />
              <ellipse cx={w * 0.22 + 9} cy={h * 0.21} rx={9} ry={5} />
              <ellipse cx={w * 0.68} cy={h * 0.12} rx={18} ry={5} />
            </g>
          ))}
        </g>
      )}
      <Scenery w={w} h={h} mood={mood} rain={rain} />
      {(mood === 'day' || mood === 'golden') && (
        <g className="cafe-bird" style={{ ['--cafe-w' as string]: `${w + 40}px` }}>
          <path d="M-20 18 q4 -4 8 0 q4 -4 8 0" stroke="#4a5a63" strokeWidth={1.2} fill="none" strokeLinecap="round" className="anim-flap" />
        </g>
      )}
      {rain && (
        <g className="cafe-rain" stroke="#eef6fb" strokeWidth={0.8} strokeLinecap="round" opacity={0.7}>
          {Array.from({ length: Math.round(w / 3) }).map((_, i) => (
            <path key={i} d={`M${(i * 13.7) % w} ${((i * 31) % h) - h} l-2.4 9`} />
          ))}
          {Array.from({ length: Math.round(w / 3) }).map((_, i) => (
            <path key={`b${i}`} d={`M${(i * 13.7 + 6) % w} ${(i * 31 + 17) % h} l-2.4 9`} />
          ))}
        </g>
      )}
      {T.weather === 'snow' && (
        <g className="cafe-snow" fill="#fff" opacity={0.9}>
          {Array.from({ length: Math.round(w / 4) }).map((_, i) => (
            <circle key={i} cx={(i * 17.3) % w} cy={((i * 29) % (h * 2)) - h} r={i % 3 ? 0.9 : 1.4} />
          ))}
        </g>
      )}
      {T.weather === 'petals' && (
        <g className="cafe-petals" fill="#f3c6d3" opacity={0.95}>
          {Array.from({ length: Math.round(w / 7) }).map((_, i) => (
            <ellipse key={i} cx={(i * 23.7) % w} cy={((i * 37) % (h * 2)) - h} rx={1.5} ry={0.8} transform={`rotate(${(i * 47) % 180} ${(i * 23.7) % w} ${((i * 37) % (h * 2)) - h})`} />
          ))}
        </g>
      )}
      {/* glass: sheen, and on rainy days drops running down the pane */}
      <path d={`M${w * 0.06} ${h} L${w * 0.3} 0 H${w * 0.4} L${w * 0.16} ${h}Z`} fill="#fff" opacity={night ? 0.04 : 0.16} />
      {rain && (
        <g fill="#f3f8fb" opacity={0.7}>
          {Array.from({ length: Math.round(w / 6) }).map((_, i) => (
            <g key={i} className="cafe-drip" style={{ animationDelay: `${-i * 1.3}s`, animationDuration: `${5 + (i % 4)}s` }}>
              <ellipse cx={(i * 29) % w} cy={(i * 41) % h} rx={0.9} ry={1.3} />
              <path d={`M${(i * 29) % w} ${((i * 41) % h) - 1} v-5`} stroke="#f3f8fb" strokeWidth={0.5} opacity={0.6} />
            </g>
          ))}
        </g>
      )}
      {night && <rect width={w} height={h} fill="#0d1430" opacity={0.15} />}
    </g>
  );
}

/** Arched, paned window on a wall face (face-local px; top-left of the opening at 0,0). */
export function ArchedWindow({ w, h, mood, uid, k, cols = 2, sill = true }: { w: number; h: number; mood: CafeMood; uid: string; k: string; cols?: number; sill?: boolean }) {
  const C = usePal();
  const r = w / 2;
  const open = `M0 ${h} V${r} A${r} ${r} 0 0 1 ${w} ${r} V${h}Z`;
  const outer = `M-5 ${h + 2} V${r} A${r + 5} ${r + 5} 0 0 1 ${w + 5} ${r} V${h + 2}Z`;
  const clip = `${uid}-wclip-${k}`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <path d={open} />
        </clipPath>
      </defs>
      <path d={outer} fill={C.frame} {...tol(C.frame, 0.5)} />
      <g clipPath={`url(#${clip})`}>
        <WindowView w={w} h={h} mood={mood} uid={uid} k={k} />
        {/* mullions, transom and the fan of the arch */}
        {Array.from({ length: cols - 1 }).map((_, i) => (
          <rect key={i} x={((i + 1) * w) / cols - 1.3} y={0} width={2.6} height={h} fill={C.frame} />
        ))}
        <rect x={0} y={r - 1.3} width={w} height={2.6} fill={C.frame} />
        <rect x={0} y={r + (h - r) * 0.5 - 1} width={w} height={2} fill={C.frame} opacity={0.9} />
        <path d={`M${r} ${r} L${r * 0.3} ${r * 0.35} M${r} ${r} L${r} 0 M${r} ${r} L${r * 1.7} ${r * 0.35}`} stroke={C.frame} strokeWidth={2} />
      </g>
      {/* inner reveal: the wall's thickness catches light on the left, shade on the right */}
      <path d={`M0 ${h} V${r} A${r} ${r} 0 0 1 ${w * 0.15} ${r * 0.48} L${w * 0.15 + 3} ${r * 0.5 + 3} V${h}Z`} fill="#fff" opacity={0.06} />
      {sill && <rect x={-9} y={h + 1} width={w + 18} height={5} rx={1.5} fill={C.oakL} {...tol(C.oak, 0.5)} />}
      {sill && <rect x={-9} y={h + 5} width={w + 18} height={2.5} fill={C.walnut} opacity={0.25} />}
    </g>
  );
}

/* ───────── wall details ───────── */
function Frame({ w, h, children, c: cIn, mat: matIn }: { w: number; h: number; children: ReactNode; c?: string; mat?: string }) {
  const C = usePal();
  const c = cIn ?? C.walnut;
  const mat = matIn ?? C.cream;
  return (
    <g>
      <rect x={1} y={2} width={w + 4} height={h + 4} fill="#3b2a1f" opacity={0.12} transform="translate(-2 -2)" />
      <rect x={-2} y={-2} width={w + 4} height={h + 4} rx={1} fill={c} {...tol(c, 0.5)} />
      <rect width={w} height={h} fill={mat} />
      {children}
    </g>
  );
}

/** Botanical print: a single stem with leaves, in a cream mat. */
function Botanical({ w, h, hue: hueIn }: { w: number; h: number; hue?: string }) {
  const C = usePal();
  const hue = hueIn ?? C.leaf;
  return (
    <Frame w={w} h={h}>
      <path d={`M${w / 2} ${h - 4} C${w / 2 - 2} ${h * 0.6} ${w / 2 + 2} ${h * 0.35} ${w / 2} 5`} stroke={shade(hue, -0.2)} strokeWidth={0.8} fill="none" />
      {[0.3, 0.45, 0.6, 0.75].map((t, i) => (
        <ellipse key={t} cx={w / 2 + (i % 2 ? 3 : -3)} cy={h * t} rx={3.2} ry={1.6} fill={i % 2 ? hue : shade(hue, 0.15)} transform={`rotate(${i % 2 ? -30 : 30} ${w / 2 + (i % 2 ? 3 : -3)} ${h * t})`} />
      ))}
    </Frame>
  );
}

/** Small landscape print: hills and a sun. */
function Landscape({ w, h }: { w: number; h: number }) {
  const C = usePal();
  return (
    <Frame w={w} h={h} c={C.oakD}>
      <rect width={w} height={h} fill="#f6e3c4" />
      <circle cx={w * 0.7} cy={h * 0.35} r={h * 0.14} fill="#f2a77e" />
      <path d={`M0 ${h * 0.75} Q${w * 0.35} ${h * 0.45} ${w * 0.6} ${h * 0.7} T${w} ${h * 0.62} V${h} H0Z`} fill={C.sage} />
      <path d={`M0 ${h * 0.85} Q${w * 0.4} ${h * 0.7} ${w} ${h * 0.86} V${h} H0Z`} fill={C.wainscotD} />
    </Frame>
  );
}

function WallClock() {
  const C = usePal();
  return (
    <g>
      <circle r={12} fill={C.cream} stroke={C.walnut} strokeWidth={2.6} />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={Math.sin(a) * 9} cy={-Math.cos(a) * 9} r={i % 3 ? 0.4 : 0.8} fill="#4a3b2c" />;
      })}
      <path d="M0 0 V-6.5 M0 0 L4.5 2" stroke="#4a3b2c" strokeWidth={1.2} strokeLinecap="round" />
      <circle r={1} fill={C.brass} />
    </g>
  );
}

/** Wall sconce: a brass arm and a cream shade. */
function Sconce({ on }: { on: number }) {
  const C = usePal();
  return (
    <g>
      <rect x={-2.5} y={0} width={5} height={7} rx={1.2} fill={C.brass} />
      <path d="M0 3 q6 0 7 -6" stroke={C.brassD} strokeWidth={1.3} fill="none" />
      <path d="M2 -4 h10 l-2 -9 h-6Z" fill={on > 0.5 ? '#fff1c7' : '#f4e2bd'} {...tol('#e9cf98', 0.6)} />
    </g>
  );
}

/** Open shelf with cups, jars and a trailing plant. */
function CupShelf({ w, plant }: { w: number; plant?: boolean }) {
  const C = usePal();
  const cups = ['#fff8ec', '#f7c7d3', '#cfe7d6', '#ffe3a1', '#fff8ec', '#bfdff0'];
  return (
    <g>
      <rect x={0} y={0} width={w} height={4} rx={1} fill={C.walnutL} {...tol(C.walnut, 0.5)} />
      <rect x={0} y={4} width={w} height={2} fill="#3b2a1f" opacity={0.12} />
      {[8, w - 10].map((x) => (
        <path key={x} d={`M${x} 4 l3 6`} stroke={C.walnutD} strokeWidth={1.4} />
      ))}
      {Array.from({ length: Math.floor((w - 14) / 11) }).map((_, i) => {
        const x = 6 + i * 11;
        const c = cups[i % cups.length];
        return i % 3 === 2 ? (
          <g key={i}>
            <rect x={x} y={-11} width={7} height={11} rx={1.5} fill="#e8eef0" opacity={0.85} {...tol('#cfd8da', 0.5)} />
            <rect x={x + 0.8} y={-6} width={5.4} height={5.4} rx={1} fill={['#c97f6a', '#b98458', '#e6c27a'][i % 3]} opacity={0.8} />
            <rect x={x + 0.6} y={-13} width={5.8} height={2.4} rx={0.8} fill={C.walnut} />
          </g>
        ) : (
          <g key={i}>
            <path d={`M${x} -7 h7 v5 q0 2 -2 2 h-3 q-2 0 -2 -2Z`} fill={c} {...tol(c, 0.5)} />
            <path d={`M${x + 7} -5.5 a1.8 1.8 0 0 1 0 3.2`} stroke={shade(c, -0.25)} strokeWidth={0.9} fill="none" />
          </g>
        );
      })}
      {plant && (
        <g className="anim-sway" style={{ transformOrigin: `${w - 8}px 0px` }}>
          <path d={`M${w - 12} -8 h9 l-1.5 8 h-6Z`} fill={C.terracotta} {...tol(C.terracotta, 0.5)} />
          <path d={`M${w - 8} 0 C${w - 10} 12 ${w - 4} 20 ${w - 8} 32`} stroke={C.leafD} strokeWidth={0.9} fill="none" />
          {[6, 12, 18, 24, 30].map((y, i) => (
            <ellipse key={y} cx={w - 8 + (i % 2 ? 2.6 : -2.6)} cy={y} rx={2.8} ry={1.7} fill={i % 2 ? C.leafL : C.leaf} transform={`rotate(${i % 2 ? 30 : -30} ${w - 8 + (i % 2 ? 2.6 : -2.6)} ${y})`} />
          ))}
        </g>
      )}
    </g>
  );
}

/** Chalkboard menu above the barista counter. */
function MenuBoard({ w, h }: { w: number; h: number }) {
  const C = usePal();
  const items = [0.58, 0.44, 0.66, 0.5];
  return (
    <g>
      <rect x={-4} y={-4} width={w + 8} height={h + 8} rx={2} fill={C.walnut} {...tol(C.walnut, 0.5)} />
      <rect width={w} height={h} rx={1} fill="#36463f" />
      <rect width={w} height={h} rx={1} fill="#fff" opacity={0.03} />
      <text x={w / 2} y={15} textAnchor="middle" fontSize={9} fontWeight={700} fill="#f6ecd8" style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.04em' }}>
        study café
      </text>
      <path d={`M${w / 2 - 22} 20 h44`} stroke="#f6ecd8" strokeOpacity={0.4} strokeWidth={0.6} />
      {items.map((len, i) => (
        <g key={i} transform={`translate(10 ${30 + i * 10})`}>
          <path d={`M0 0 h${(w - 40) * len}`} stroke="#f6ecd8" strokeOpacity={0.7} strokeWidth={1.1} strokeLinecap="round" strokeDasharray={i % 2 ? '6 2 10 2' : '9 2 5 2'} />
          <path d={`M${w - 30} 0 h10`} stroke="#ffd98a" strokeOpacity={0.85} strokeWidth={1.1} strokeLinecap="round" />
        </g>
      ))}
      {/* a little chalk cup doodle */}
      <g transform={`translate(${w - 20} ${h - 14})`} stroke="#f6ecd8" strokeOpacity={0.6} strokeWidth={0.8} fill="none">
        <path d="M-5 0 h10 v4 q0 3 -3 3 h-4 q-3 0 -3 -3Z M5 1.5 a2 2 0 0 1 0 3.5 M-2 -2 q-1 -2 0 -4 M1.5 -2 q-1 -2 0 -4" />
      </g>
    </g>
  );
}

/** A swag of string lights along a wall face. */
function StringLights({ len, glow, sag = 8, step = 20, k }: { len: number; glow: number; sag?: number; step?: number; k: string }) {
  const n = Math.floor(len / step);
  const d = `M0 0 ${Array.from({ length: n }, (_, i) => `Q${i * step + step / 2} ${sag * 2} ${(i + 1) * step} 0`).join(' ')}`;
  return (
    <g pointerEvents="none">
      <path d={d} stroke="#5b4a3a" strokeWidth={0.7} fill="none" opacity={0.7} />
      {Array.from({ length: n * 2 }).map((_, i) => {
        const seg = Math.floor(i / 2);
        const t = i % 2 ? 0.7 : 0.3;
        const x = seg * step + t * step;
        const y = 2 * (1 - t) * t * sag * 2 + 1.5;
        const c = ['#ffe3a1', '#ffd0b5', '#fff1c7'][i % 3];
        return (
          <g key={`${k}${i}`}>
            {glow > 0.3 && <circle cx={x} cy={y + 1} r={5} fill={c} opacity={glow * 0.35} className="cafe-twinkle" style={{ animationDelay: `${-i * 0.37}s` }} />}
            <ellipse cx={x} cy={y + 1} rx={1.3} ry={1.8} fill={glow > 0.3 ? c : '#f1e4cc'} stroke="#8a7256" strokeWidth={0.3} />
          </g>
        );
      })}
    </g>
  );
}

/** A macramé hanger with a trailing plant, hung from the ceiling (face-local, hook at 0,0). */
function HangingPlant({ drop = 40 }: { drop?: number }) {
  const C = usePal();
  return (
    <g className="anim-sway" style={{ transformOrigin: '0px 0px' }}>
      <path d={`M0 0 L-6 ${drop} M0 0 L6 ${drop} M0 0 V${drop}`} stroke="#e6d6b8" strokeWidth={0.7} />
      <path d={`M-8 ${drop} h16 l-2 9 q-6 3 -12 0Z`} fill={C.terracotta} {...tol(C.terracotta, 0.5)} />
      <ellipse cx={0} cy={drop - 1} rx={10} ry={5} fill={C.leaf} />
      <ellipse cx={-4} cy={drop - 3} rx={5} ry={3} fill={C.leafL} />
      {[-7, -2, 4, 8].map((x, i) => (
        <g key={x}>
          <path d={`M${x} ${drop + 4} C${x - 2} ${drop + 14} ${x + 2} ${drop + 20} ${x} ${drop + 24 + i * 4}`} stroke={C.leafD} strokeWidth={0.8} fill="none" />
          {[10, 16, 22].map((y, j) => (
            <ellipse key={y} cx={x + (j % 2 ? 1.8 : -1.8)} cy={drop + y + i} rx={2.2} ry={1.4} fill={j % 2 ? C.leafL : C.leaf} />
          ))}
        </g>
      ))}
    </g>
  );
}

/** Wainscot panels, chair rail and baseboard across a wall face of length `L` px. */
function Wainscot({ L, H, tone = 0 }: { L: number; H: number; tone?: number }) {
  const C = usePal();
  const wh = 62;
  return (
    <g>
      <rect y={H - wh} width={L} height={wh} fill={shade(C.wainscot, tone)} />
      {Array.from({ length: Math.ceil(L / 24) }).map((_, i) => (
        <g key={i}>
          <rect x={i * 24 + 3} y={H - wh + 9} width={18} height={wh - 20} rx={1} fill="none" stroke={C.wainscotD} strokeWidth={1} opacity={0.7} />
          <path d={`M${i * 24 + 4} ${H - wh + 10} h16`} stroke={C.wainscotL} strokeWidth={0.8} opacity={0.7} />
        </g>
      ))}
      <rect y={H - wh - 4} width={L} height={5} fill={C.oakD} />
      <rect y={H - wh - 4} width={L} height={1.5} fill="#fff" opacity={0.3} />
      <rect y={H - 7} width={L} height={7} fill={shade(C.wainscotD, -0.1)} />
    </g>
  );
}

/** Crown moulding at the top of a wall face. */
function Cornice({ L }: { L: number }) {
  const C = usePal();
  return (
    <g>
      <rect width={L} height={10} fill={C.cream} />
      <rect y={10} width={L} height={3} fill={C.oakL} />
      <rect y={13} width={L} height={2} fill="#6b4a30" opacity={0.15} />
    </g>
  );
}

/** The two walls, running past the screen: windows, the barista wall, a gallery wall and the door. */
export function Walls({ mood, uid, lamps }: { mood: CafeMood; uid: string; lamps: number }) {
  const C = usePal();
  const H = WALL_H;
  const v = (z: number) => H - z; // face-local y for a height
  const BL = FW * 32;
  const LL = FD * 32;
  const u = (y: number) => (FD - y) * 32; // left wall: face-local x for a tile y
  return (
    <g>
      {/* ── back wall (y = 0) ── */}
      <FaceY x={0} y={0} z={H}>
        <rect width={BL} height={H} fill={`url(#${uid}-wall)`} />
        <rect width={BL} height={H} fill={`url(#${uid}-wallshade)`} />
        <Cornice L={BL} />
        <Wainscot L={BL} H={H} />
        {/* barista wall: tiled backsplash, shelves, the menu, a clock */}
        <rect x={0.3 * 32} y={v(120)} width={4.7 * 32} height={74} fill={`url(#${uid}-tile)`} />
        <rect x={0.3 * 32} y={v(120)} width={4.7 * 32} height={2} fill={C.oakD} opacity={0.6} />
        <g transform={`translate(${0.55 * 32} ${v(142)})`}>
          <CupShelf w={2.1 * 32} />
        </g>
        <g transform={`translate(${2.85 * 32} ${v(142)})`}>
          <CupShelf w={1.9 * 32} plant />
        </g>
        <g transform={`translate(${0.9 * 32} ${v(268)})`}>
          <MenuBoard w={3.4 * 32} h={84} />
        </g>
        {/* three tall arched windows over the window bar */}
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${(5.7 + i * 1.62) * 32} ${v(258)})`}>
            <ArchedWindow w={1.42 * 32} h={258 - 66} mood={mood} uid={uid} k={`b${i}`} />
          </g>
        ))}
        <g transform={`translate(${5.45 * 32} ${v(276)})`}>
          <StringLights len={5.1 * 32} glow={lamps} k="s1" />
        </g>
        {/* above the bookcases: prints and the clock */}
        <g transform={`translate(${11.45 * 32} ${v(250)})`}>
          <Botanical w={22} h={30} />
        </g>
        <g transform={`translate(${12.35 * 32} ${v(238)})`}>
          <WallClock />
        </g>
        <g transform={`translate(${13.0 * 32} ${v(252)})`}>
          <Botanical w={18} h={26} hue={C.terracotta} />
        </g>
        {/* the lounge's big window, with a hanging plant */}
        <g transform={`translate(${14.75 * 32} ${v(262)})`}>
          <ArchedWindow w={3.3 * 32} h={262 - 78} mood={mood} uid={uid} k="lounge" cols={3} />
        </g>
        <g transform={`translate(${14.4 * 32} ${v(300)})`}>
          <HangingPlant drop={58} />
        </g>
        <g transform={`translate(${18.35 * 32} ${v(300)})`}>
          <HangingPlant drop={38} />
        </g>
        <g transform={`translate(${18.75 * 32} ${v(212)})`}>
          <Landscape w={40} h={30} />
        </g>
        <g transform={`translate(${19.4 * 32} ${v(160)})`}>
          <Sconce on={lamps} />
        </g>
        {/* the wall continues past the screen */}
        <g transform={`translate(${21.5 * 32} ${v(250)})`}>
          <ArchedWindow w={1.6 * 32} h={250 - 80} mood={mood} uid={uid} k="far" />
        </g>
      </FaceY>
      {/* ── left wall (x = 0); face-local x runs from the far front toward the back ── */}
      <FaceX x={0} y={FD} z={H}>
        <rect width={LL} height={H} fill={`url(#${uid}-wall)`} />
        <rect width={LL} height={H} fill="#6b4a30" opacity={0.07} />
        <rect width={LL} height={H} fill={`url(#${uid}-wallshade)`} />
        <Cornice L={LL} />
        <Wainscot L={LL} H={H} tone={-0.05} />
        {/* side window behind the first café table */}
        <g transform={`translate(${u(6.55)} ${v(250)})`}>
          <ArchedWindow w={3.4 * 32} h={250 - 80} mood={mood} uid={uid} k="side" cols={3} />
        </g>
        {/* gallery wall behind the second café table */}
        <g transform={`translate(${u(9.75)} ${v(212)})`}>
          <Landscape w={46} h={34} />
        </g>
        <g transform={`translate(${u(8.15)} ${v(222)})`}>
          <Botanical w={20} h={28} hue={C.sage} />
        </g>
        <g transform={`translate(${u(7.45)} ${v(204)})`}>
          <Botanical w={16} h={22} hue={C.terracotta} />
        </g>
        <g transform={`translate(${u(9.7)} ${v(150)})`}>
          <CupShelf w={2.2 * 32} plant />
        </g>
        <g transform={`translate(${u(7.1)} ${v(168)})`}>
          <Sconce on={lamps} />
        </g>
        {/* the front door: arched, glazed, with a transom and a little bell */}
        <g transform={`translate(${u(13.5)} ${v(170)})`}>
          <path d="M-6 170 V40 A41 41 0 0 1 76 40 V170Z" fill={C.walnut} {...tol(C.walnut, 0.5)} />
          <path d="M0 170 V42 A35 35 0 0 1 70 42 V170Z" fill={C.frame} />
          <g clipPath={`url(#${uid}-door)`}>
            <defs>
              <clipPath id={`${uid}-door`}>
                <path d="M5 165 V44 A30 30 0 0 1 65 44 V165Z" />
              </clipPath>
            </defs>
            <WindowView w={70} h={170} mood={mood} uid={uid} k="door" />
          </g>
          <path d="M35 14 V165 M5 60 H65 M5 110 H65" stroke={C.frame} strokeWidth={3} />
          <rect x={40} y={112} width={3} height={14} rx={1.4} fill={C.brass} />
          <rect x={-6} y={163} width={82} height={7} fill={C.walnutD} />
          <g transform="translate(35 4)">
            <path d="M0 -10 V-4" stroke={C.brassD} strokeWidth={0.8} />
            <path d="M-3.5 2 q0 -6 3.5 -6 q3.5 0 3.5 6Z" fill={C.brass} />
          </g>
        </g>
        <g transform={`translate(${u(13.8)} ${v(254)})`}>
          <StringLights len={1.3 * 32} glow={lamps} sag={5} step={14} k="s2" />
        </g>
        {/* a small window over the entrance bench */}
        <g transform={`translate(${u(16.3)} ${v(230)})`}>
          <ArchedWindow w={1.7 * 32} h={230 - 110} mood={mood} uid={uid} k="bench" />
        </g>
        <g transform={`translate(${u(17.6)} ${v(205)})`}>
          <Botanical w={22} h={30} />
        </g>
      </FaceX>
    </g>
  );
}

/**
 * Daylight through the windows: bright patches on the floor (under the
 * furniture) and soft shafts in the air (over it). Sunlight comes from the back
 * left, so the patches fall toward the front and a little to the right.
 */
export function SunPatches({ uid, mood }: { uid: string; mood: CafeMood }) {
  const L = MOOD_LIGHT[mood];
  if (L.sun <= 0) return null;
  const k = L.slant;
  const beam = mood === 'golden' ? 'beamGold' : 'beam';
  const back = (xa: number, xb: number, z0: number, z1: number, key: string) => {
    const y0 = z0 * k;
    const y1 = z1 * k * 0.85;
    const sx = 0.32;
    const poly = [iso(xa + sx * y0, y0, 0.5), iso(xb + sx * y0, y0, 0.5), iso(xb + sx * y1, y1, 0.5), iso(xa + sx * y1, y1, 0.5)];
    return <polygon key={key} points={pts(poly)} fill={`url(#${uid}-${beam})`} />;
  };
  const side = (ya: number, yb: number, z0: number, z1: number, key: string) => {
    const x0 = z0 * k * 0.7;
    const x1 = z1 * k * 0.6;
    const sy = 0.45;
    const poly = [iso(x0, ya + sy * x0, 0.5), iso(x0, yb + sy * x0, 0.5), iso(x1, yb + sy * x1, 0.5), iso(x1, ya + sy * x1, 0.5)];
    return <polygon key={key} points={pts(poly)} fill={`url(#${uid}-${beam})`} />;
  };
  return (
    <g className="cafe-sun" style={{ opacity: L.sun * (mood === 'golden' ? 0.8 : 0.5) }} pointerEvents="none">
      {[0, 1, 2].map((i) => back(5.7 + i * 1.62, 5.7 + i * 1.62 + 1.42, 66, 258, `b${i}`))}
      {back(14.75, 18.05, 78, 262, 'l')}
      {side(3.15, 6.55, 80, 250, 's')}
    </g>
  );
}

/** Shafts of light in the air, with dust drifting through them. Drawn over the furniture. */
export function SunShafts({ uid, mood }: { uid: string; mood: CafeMood }) {
  const L = MOOD_LIGHT[mood];
  if (L.sun <= 0) return null;
  const k = L.slant;
  const shaft = (xa: number, xb: number, z1: number, key: string) => {
    const y1 = z1 * k * 0.85;
    const sx = 0.32;
    const poly = [iso(xa, 0.02, z1), iso(xb, 0.02, z1), iso(xb + sx * y1, y1, 0), iso(xa + sx * y1, y1, 0)];
    return <polygon key={key} points={pts(poly)} fill={`url(#${uid}-shaft)`} />;
  };
  return (
    <g style={{ opacity: L.sun * 0.2, mixBlendMode: 'screen' }} pointerEvents="none" className="cafe-sun">
      {[0, 1, 2].map((i) => shaft(5.7 + i * 1.62, 5.7 + i * 1.62 + 1.42, 240, `b${i}`))}
      {shaft(14.75, 18.05, 250, 'l')}
      {Array.from({ length: 18 }).map((_, i) => {
        const [x, y] = iso(6 + ((i * 0.83) % 12), 0.8 + ((i * 0.71) % 3.2), 40 + ((i * 17) % 130));
        return <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.2} fill="#fff8dc" className="cafe-dust" style={{ animationDelay: `${-i * 1.7}s`, animationDuration: `${10 + (i % 5)}s` }} />;
      })}
    </g>
  );
}

/* ───────── furniture ───────── */
/** The window bar: a slatted walnut front, oak top and a brass foot rail. */
export function WindowBar() {
  const C = usePal();
  const { x0, x1, y0, y1, h } = FURNITURE.BAR;
  return (
    <g>
      <Box x={x0} y={y0} z={0} w={x1 - x0} d={y1 - y0 - 0.1} h={h - 5} c={C.walnut} />
      <FaceY x={x0} y={y1 - 0.1} z={h - 5}>
        {Array.from({ length: Math.floor(((x1 - x0) * 32) / 6) }).map((_, i) => (
          <path key={i} d={`M${i * 6 + 3} 3 V${h - 9}`} stroke={C.walnutD} strokeWidth={0.8} opacity={0.55} />
        ))}
      </FaceY>
      <polygon points={pts([iso(x0, y1 + 0.02, 10), iso(x1, y1 + 0.02, 10), iso(x1, y1 + 0.02, 12.5), iso(x0, y1 + 0.02, 12.5)])} fill={C.brass} />
      <Box x={x0 - 0.06} y={y0 - 0.02} z={h - 5} w={x1 - x0 + 0.12} d={y1 - y0 + 0.08} h={5} c={C.oak} top={C.oakL} />
    </g>
  );
}

/** The communal table: a thick oak top on trestle legs, with a linen runner. */
export function LongTable() {
  const C = usePal();
  const { x0, x1, y0, y1, h } = FURNITURE.LONG;
  const my = (y0 + y1) / 2;
  return (
    <g>
      <Shadow cx={(x0 + x1) / 2} cy={my + 0.15} r={2} />
      {[x0 + 0.35, x1 - 0.45].map((x) => (
        <g key={x}>
          <Box x={x} y={y0 + 0.15} z={0} w={0.1} d={y1 - y0 - 0.3} h={4} c={C.walnutD} />
          <Box x={x + 0.02} y={my - 0.05} z={3} w={0.07} d={0.1} h={h - 9} c={C.walnut} />
        </g>
      ))}
      <Box x={x0 + 0.4} y={my - 0.04} z={12} w={x1 - x0 - 0.8} d={0.08} h={3} c={C.walnutD} />
      <Box x={x0} y={y0} z={h - 6} w={x1 - x0} d={y1 - y0} h={6} c={C.oakD} top={C.oakL} />
      <Top x={x0} y={y0} z={h + 0.1}>
        {[9, 21, 33].map((vv) => (
          <path key={vv} d={`M6 ${vv} q${(x1 - x0) * 8} -2 ${(x1 - x0) * 32 - 12} 1`} stroke={C.oakD} strokeOpacity={0.3} strokeWidth={0.7} fill="none" />
        ))}
        <rect x={10} y={(y1 - y0) * 16 - 7} width={(x1 - x0) * 32 - 20} height={14} fill={C.linen} opacity={0.95} />
        <path d={`M10 ${(y1 - y0) * 16 - 5} h${(x1 - x0) * 32 - 20} M10 ${(y1 - y0) * 16 + 5} h${(x1 - x0) * 32 - 20}`} stroke={C.terracotta} strokeWidth={0.8} opacity={0.5} />
      </Top>
    </g>
  );
}

/** Bistro table: cast-iron pedestal and a marble top. */
export function RoundTable({ cx, cy, r, h }: { cx: number; cy: number; r: number; h: number }) {
  const C = usePal();
  return (
    <g>
      <Shadow cx={cx} cy={cy} r={r + 0.12} />
      <Cyl cx={cx} cy={cy} z={0} r={0.24} h={2.5} c="#4a4440" />
      <Cyl cx={cx} cy={cy} z={2} r={0.05} h={h - 6} c="#4a4440" />
      <Cyl cx={cx} cy={cy} z={h - 4} r={r} h={4} c="#d9cdb8" top={C.marble} />
    </g>
  );
}

/** Pendant lamp hanging from the ceiling; the cord runs up past the top of the screen. */
export function Pendant({ x, y, uid, glow, drop = 60 }: { x: number; y: number; uid: string; glow: number; drop?: number }) {
  const C = usePal();
  const z = WALL_H - drop;
  const [sx, sy] = iso(x, y, z);
  const [, topY] = iso(x, y, WALL_H + 200);
  return (
    <g pointerEvents="none">
      <path d={`M${sx} ${topY} V${sy - 11}`} stroke="#3e342c" strokeWidth={0.9} opacity={0.7} />
      {glow > 0 && <circle cx={sx} cy={sy + 8} r={52} fill={`url(#${uid}-glow)`} opacity={glow * 0.55} className="cafe-flicker" style={{ mixBlendMode: 'screen', animationDelay: `${-x}s` }} />}
      <rect x={sx - 2.5} y={sy - 13} width={5} height={4} rx={1} fill={C.brass} />
      <path d={`M${sx - 13} ${sy + 2} Q${sx - 12} ${sy - 10} ${sx} ${sy - 10} Q${sx + 12} ${sy - 10} ${sx + 13} ${sy + 2}Z`} fill={C.frame} {...tol(C.frame, 0.5)} />
      <path d={`M${sx - 9} ${sy - 5} Q${sx - 4} ${sy - 9} ${sx + 1} ${sy - 9}`} stroke="#fff" strokeOpacity={0.25} strokeWidth={1.1} fill="none" />
      <ellipse cx={sx} cy={sy + 2} rx={13} ry={3.2} fill={glow > 0.3 ? '#fff1c7' : '#f0dcb0'} />
      <circle cx={sx} cy={sy + 3} r={3.2} fill="#fffbe9" opacity={0.35 + glow * 0.65} />
    </g>
  );
}

/** A warm light pool on the floor or table under a lamp. */
export function LightPool({ x, y, z = 0, r, uid, k }: { x: number; y: number; z?: number; r: number; uid: string; k: number }) {
  if (k <= 0) return null;
  const [sx, sy] = iso(x, y, z);
  return <ellipse cx={sx} cy={sy} rx={r * 32 * 1.4} ry={r * 32 * 0.7} fill={`url(#${uid}-pool)`} opacity={k} style={{ mixBlendMode: 'screen' }} pointerEvents="none" />;
}

const CHAIR = { w: 0.5, seatZ: 16 };
const CHAIR_C = BASE_C.walnut;

/** Seat + legs of a chair or stool centred at (x, y). (Sofa and armchairs are <Couch>.) */
export function ChairBase({ seat }: { seat: CafeSeat }) {
  const C = usePal();
  const { x, y } = seat;
  if (seat.kind === 'stool') {
    return (
      <g>
        <Shadow cx={x} cy={y} r={0.24} />
        {[
          [-0.12, -0.12],
          [0.08, -0.12],
          [-0.12, 0.08],
          [0.08, 0.08],
        ].map(([dx, dy]) => (
          <Box key={`${dx}${dy}`} x={x + dx} y={y + dy} z={0} w={0.04} d={0.04} h={seat.z - 4} c={CHAIR_C} noOutline />
        ))}
        <Cyl cx={x} cy={y} z={9} r={0.17} h={1.5} c={C.brass} />
        <Cyl cx={x} cy={y} z={seat.z - 5} r={0.21} h={5} c={C.walnutL} top={C.sage} />
      </g>
    );
  }
  if (seat.kind !== 'chair') return null;
  const h = CHAIR.w / 2;
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.32} />
      {[
        [x - h + 0.04, y - h + 0.04],
        [x + h - 0.1, y - h + 0.04],
        [x - h + 0.04, y + h - 0.1],
        [x + h - 0.1, y + h - 0.1],
      ].map(([lx, ly]) => (
        <Box key={`${lx}${ly}`} x={lx} y={ly} z={0} w={0.06} d={0.06} h={CHAIR.seatZ} c={CHAIR_C} />
      ))}
      <Box x={x - h} y={y - h} z={CHAIR.seatZ} w={CHAIR.w} d={CHAIR.w} h={3} c={CHAIR_C} top={shade(CHAIR_C, 0.2)} />
      <Cyl cx={x} cy={y} z={CHAIR.seatZ + 3} r={0.21} h={2} c={shade(C.cushion, -0.05)} top={C.cushion} />
    </g>
  );
}

/** The backrest, on the side opposite to where the chair faces: two posts, a curved rail and spindles. */
export function ChairBack({ seat }: { seat: CafeSeat }) {
  const { x, y, facing } = seat;
  if (seat.kind !== 'chair') return null;
  const h = CHAIR.w / 2;
  const t = 0.06;
  const z = CHAIR.seatZ + 3;
  const H = 25;
  const r =
    facing === '+y'
      ? { x: x - h, y: y - h, w: CHAIR.w, d: t }
      : facing === '-y'
        ? { x: x - h, y: y + h - t, w: CHAIR.w, d: t }
        : facing === '+x'
          ? { x: x - h, y: y - h, w: t, d: CHAIR.w }
          : { x: x + h - t, y: y - h, w: t, d: CHAIR.w };
  const along = facing === '+y' || facing === '-y';
  const post = (i: number) => ({ x: along ? r.x + i * (r.w - 0.06) : r.x, y: along ? r.y : r.y + i * (r.d - 0.06), w: along ? 0.06 : r.w, d: along ? r.d : 0.06 });
  return (
    <g>
      <Box {...post(0)} z={z} h={H} c={CHAIR_C} />
      <Box {...post(1)} z={z} h={H} c={CHAIR_C} />
      {[0.33, 0.66].map((f) => (
        <Box key={f} x={along ? r.x + r.w * f - 0.02 : r.x} y={along ? r.y : r.y + r.d * f - 0.02} z={z} w={along ? 0.04 : r.w} d={along ? r.d : 0.04} h={H - 7} c={shade(CHAIR_C, 0.06)} noOutline />
      ))}
      <Box x={r.x} y={r.y} z={z + H - 7} w={r.w} d={r.d} h={7} c={CHAIR_C} top={shade(CHAIR_C, 0.25)} />
    </g>
  );
}

/* ───────── upholstered seats ───────── */
const COUCH_C = '#e7a590';
const PILLOW_C = '#f2cf86';

/**
 * A sofa or armchair filling the footprint (x, y, w, d), its seat opening toward
 * `facing` (the backrest sits on the opposite side). Seat top is at z 17, where
 * CAFE_SEATS put their sitters.
 */
export function Couch({ x, y, w, d, facing, c = COUCH_C, pillow = false }: { x: number; y: number; w: number; d: number; facing: '+x' | '+y'; c?: string; pillow?: boolean }) {
  const C = usePal();
  // local axes: u runs along the backrest, v from the backrest toward the front
  const W = facing === '+y' ? w : d;
  const D = facing === '+y' ? d : w;
  const at = (u: number, v: number, uw: number, vd: number) =>
    facing === '+y' ? { x: x + u, y: y + v, w: uw, d: vd } : { x: x + v, y: y + u, w: vd, d: uw };
  const ARM = 0.18;
  const BACK = 0.24;
  const LEG = 0.07;
  const inner = W - 2 * ARM;
  const cushions = inner > 1 ? 2 : 1;
  const cw = inner / cushions;
  const top = shade(c, 0.16);
  return (
    <g>
      {Array.from({ length: Math.max(1, Math.round(W)) }).map((_, i, a) => {
        const p = at((W * (i + 0.5)) / a.length, D / 2, 0, 0);
        return <Shadow key={i} cx={p.x} cy={p.y} r={Math.min(W / a.length, D) * 0.62} />;
      })}
      {[
        [0.03, 0.03],
        [W - LEG - 0.03, 0.03],
        [0.03, D - LEG - 0.03],
        [W - LEG - 0.03, D - LEG - 0.03],
      ].map(([u, v]) => (
        <Box key={`${u}${v}`} {...at(u, v, LEG, LEG)} z={0} h={4} c={C.walnut} />
      ))}
      <Box {...at(0, 0, W, D)} z={4} h={9} c={shade(c, -0.04)} />
      <Box {...at(0, 0, W, BACK)} z={13} h={20} c={c} top={top} />
      <Box {...at(0, BACK - 0.02, ARM, D - BACK + 0.02)} z={13} h={9} c={c} top={top} />
      {Array.from({ length: cushions }).map((_, i) => (
        <Box key={i} {...at(ARM + i * cw + 0.01, BACK, cw - 0.02, D - BACK - 0.02)} z={13} h={4} c={shade(c, 0.04)} top={shade(c, 0.24)} />
      ))}
      {pillow && <Box {...at(ARM + 0.06, BACK, 0.34, 0.1)} z={17} h={11} c={PILLOW_C} />}
      <Box {...at(W - ARM, BACK - 0.02, ARM, D - BACK + 0.02)} z={13} h={9} c={c} top={top} />
    </g>
  );
}

/* ───────── little things on tables ───────── */
export function Mug({ x, y, z, c = C.cream, steam = true }: { x: number; y: number; z: number; c?: string; steam?: boolean }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <ellipse cx={sx} cy={sy} rx={5} ry={2.2} fill="#3b2a1f" opacity={0.12} />
      <ellipse cx={sx} cy={sy - 0.5} rx={5.4} ry={2} fill={C.cream} {...tol(C.cream, 0.4)} />
      <path d={`M${sx + 3.4} ${sy - 7} a2.3 2.3 0 1 1 0 4`} stroke={shade(c, -0.25)} strokeWidth={1.1} fill="none" />
      <path d={`M${sx - 3.4} ${sy - 9} V${sy - 2} q3.4 2 6.8 0 V${sy - 9}Z`} fill={c} {...tol(c, 0.5)} />
      <ellipse cx={sx} cy={sy - 9} rx={3.4} ry={1.3} fill="#7a4e33" />
      <ellipse cx={sx - 0.6} cy={sy - 9.2} rx={1.4} ry={0.5} fill="#c99a6e" opacity={0.7} />
      {steam && (
        <g stroke="#fff" strokeWidth={1} fill="none" strokeLinecap="round" opacity={0.75}>
          <path d={`M${sx - 1.2} ${sy - 12} q-2 -3 0 -6 q2 -3 0 -6`} className="anim-steam" />
          <path d={`M${sx + 1.4} ${sy - 12} q-2 -3 0 -6 q2 -3 0 -6`} className="anim-steam" style={{ animationDelay: '-1.3s' }} />
        </g>
      )}
    </g>
  );
}

/** Laptop with its lid toward the person; from behind we see the lid and its logo, from the front the glowing screen. */
export function Laptop({ x, y, z, facing, c = '#c9ced6', glow = 0 }: { x: number; y: number; z: number; facing: CafeSeat['facing']; c?: string; glow?: number }) {
  const along = facing === '+y' || facing === '-y';
  const w = along ? 0.36 : 0.26;
  const d = along ? 0.26 : 0.36;
  const lidSide = facing === '+y' ? { x: x - w / 2, y: y + d / 2 - 0.03, w, d: 0.03 } : facing === '-y' ? { x: x - w / 2, y: y - d / 2, w, d: 0.03 } : facing === '+x' ? { x: x + w / 2 - 0.03, y: y - d / 2, w: 0.03, d } : { x: x - w / 2, y: y - d / 2, w: 0.03, d };
  const screenSeen = facing === '-y' || facing === '-x';
  const [lx, ly] = iso(x + (facing === '+x' ? w / 2 : 0), y + (facing === '+y' ? d / 2 : 0), z + 9);
  return (
    <g>
      <Box x={x - w / 2} y={y - d / 2} z={z} w={w} d={d} h={1.4} c={c} />
      <Box {...lidSide} z={z + 1.4} h={13} c={screenSeen ? '#33404f' : shade(c, -0.04)} top={c} />
      {screenSeen && glow > 0 && <circle cx={lx} cy={ly} r={12} fill="#cfe6ff" opacity={0.18 + glow * 0.2} style={{ mixBlendMode: 'screen' }} />}
      {!screenSeen && <circle cx={lx} cy={ly} r={1.3} fill="#fff" opacity={0.7} />}
    </g>
  );
}

export function Notebook({ x, y, z, c = '#f2d3a6' }: { x: number; y: number; z: number; c?: string }) {
  const C = usePal();
  return (
    <Top x={x - 0.17} y={y - 0.13} z={z + 0.6}>
      <rect x={0.6} y={0.8} width={11} height={8.5} rx={0.8} fill="#3b2a1f" opacity={0.12} />
      <rect width={11} height={8.5} rx={0.8} fill={c} {...tol(c, 0.5)} />
      <rect x={1} y={0.8} width={4.4} height={6.9} fill={C.cream} />
      <rect x={5.6} y={0.8} width={4.4} height={6.9} fill={C.cream} />
      <path d="M1.8 2.5 h3 M1.8 3.9 h2.6 M1.8 5.3 h3 M6.4 2.5 h2.8 M6.4 3.9 h2" stroke="#8a968d" strokeWidth={0.35} />
    </Top>
  );
}

export function BookPile({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g>
      {['#c97f6a', '#7fa88f', '#e6c27a'].map((c, i) => (
        <Box key={c} x={x - 0.13 + i * 0.02} y={y - 0.09 - i * 0.01} z={z + i * 3} w={0.26 - i * 0.02} d={0.18} h={3} c={c} />
      ))}
    </g>
  );
}

/** A tiny potted succulent for tables. */
export function TablePlant({ x, y, z }: { x: number; y: number; z: number }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <path d={`M${sx - 3.4} ${sy - 6} h6.8 l-1 6 q-2.4 1.2 -4.8 0Z`} fill={C.terracotta} {...tol(C.terracotta, 0.5)} />
      <ellipse cx={sx - 2} cy={sy - 8} rx={2.4} ry={3.4} fill={C.leaf} transform={`rotate(-20 ${sx - 2} ${sy - 8})`} />
      <ellipse cx={sx + 2} cy={sy - 8.5} rx={2.2} ry={3.6} fill={C.leafL} transform={`rotate(18 ${sx + 2} ${sy - 8.5})`} />
      <ellipse cx={sx} cy={sy - 10} rx={1.8} ry={3.2} fill={C.leaf} />
    </g>
  );
}

export function CakePlate({ x, y, z }: { x: number; y: number; z: number }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <ellipse cx={sx} cy={sy} rx={7} ry={3} fill={C.cream} {...tol(C.cream, 0.5)} />
      <path d={`M${sx - 4} ${sy - 1} l4 -6 l4 6Z`} fill="#f7d9a8" />
      <path d={`M${sx - 4} ${sy - 1} l4 -6 l1 1.4 l-3.4 4.6Z`} fill="#f7a7bf" />
      <circle cx={sx} cy={sy - 7.4} r={1.2} fill="#e5546b" />
    </g>
  );
}

/** A glass cake dome on the barista counter. */
export function CakeDome({ x, y, z }: { x: number; y: number; z: number }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, z);
  return (
    <g>
      <rect x={sx - 1} y={sy - 4} width={2} height={4} fill={C.brass} />
      <ellipse cx={sx} cy={sy - 4} rx={9} ry={3.2} fill={C.cream} {...tol(C.cream, 0.5)} />
      <path d={`M${sx - 6} ${sy - 5} v-4 h12 v4Z`} fill="#f2c98f" />
      <path d={`M${sx - 6} ${sy - 9} h12`} stroke="#fff" strokeWidth={1.4} />
      <path d={`M${sx - 8} ${sy - 4.5} Q${sx - 8} ${sy - 18} ${sx} ${sy - 18} Q${sx + 8} ${sy - 18} ${sx + 8} ${sy - 4.5}`} fill="#e8f4f7" opacity={0.35} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} />
      <circle cx={sx} cy={sy - 19} r={1.3} fill={C.brass} />
    </g>
  );
}

/** A ladder leaning on the bookcases. */
export function Ladder({ x, y }: { x: number; y: number }) {
  const C = usePal();
  const [ax, ay] = iso(x, y + 0.7, 0);
  const [bx, by] = iso(x - 0.15, y + 0.1, 118);
  return (
    <g stroke={C.walnut} strokeWidth={2} strokeLinecap="round">
      <path d={`M${ax - 6} ${ay} L${bx - 6} ${by} M${ax + 6} ${ay} L${bx + 6} ${by}`} />
      {Array.from({ length: 8 }).map((_, i) => {
        const t = (i + 1) / 9;
        const xx = ax + (bx - ax) * t;
        const yy = ay + (by - ay) * t;
        return <path key={i} d={`M${xx - 6} ${yy} h12`} strokeWidth={1.4} />;
      })}
    </g>
  );
}

/** Umbrella stand by the door (dripping umbrellas on rainy days). */
export function UmbrellaStand({ x, y, wet }: { x: number; y: number; wet: boolean }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, 0);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.2} />
      <path d={`M${sx - 4} ${sy - 30} L${sx - 1} ${sy - 52} M${sx + 3} ${sy - 30} L${sx + 6} ${sy - 48}`} stroke="#4a3b2c" strokeWidth={1.2} />
      <path d={`M${sx - 4} ${sy - 30} q-6 -10 -2 -16 q3 4 4 16Z`} fill="#c97f6a" />
      <path d={`M${sx + 3} ${sy - 30} q-3 -10 2 -14 q4 5 0 14Z`} fill={C.sage} />
      <path d={`M${sx - 6} ${sy - 28} h12 v24 q-6 3 -12 0Z`} fill={C.brass} {...tol(C.brass, 0.5)} />
      {wet && <ellipse cx={sx + 2} cy={sy + 1} rx={9} ry={3} fill="#a9c3d3" opacity={0.45} />}
    </g>
  );
}

/** A-frame chalkboard sign by the entrance. */
export function ChalkSign({ x, y }: { x: number; y: number }) {
  const C = usePal();
  const [sx, sy] = iso(x, y, 0);
  return (
    <g>
      <Shadow cx={x} cy={y} r={0.3} />
      <path d={`M${sx - 9} ${sy} L${sx - 5} ${sy - 36} H${sx + 5} L${sx + 9} ${sy}`} fill="none" stroke={C.walnut} strokeWidth={2.2} strokeLinejoin="round" />
      <path d={`M${sx - 7.4} ${sy - 4} L${sx - 4.4} ${sy - 33} H${sx + 4.4} L${sx + 7.4} ${sy - 4}Z`} fill="#36463f" />
      <path d={`M${sx - 3} ${sy - 26} h6 M${sx - 4} ${sy - 20} h8 M${sx - 3.4} ${sy - 14} h5`} stroke="#f6ecd8" strokeWidth={0.9} strokeLinecap="round" opacity={0.8} />
      <circle cx={sx + 2} cy={sy - 9} r={1.4} fill="#f7a7bf" opacity={0.9} />
    </g>
  );
}

export const CAFE_CSS = `
@keyframes cafe-clouds { from { transform: translateX(0); } to { transform: translateX(var(--cafe-w)); } }
.cafe-clouds { animation: cafe-clouds 110s linear infinite; }
@keyframes cafe-bird { 0%, 72% { transform: translate(0, 0); opacity: 0; } 74% { opacity: 1; } 96% { opacity: 1; } 100% { transform: translate(var(--cafe-w), -10px); opacity: 0; } }
.cafe-bird { animation: cafe-bird 34s linear infinite; }
@keyframes cafe-rain { from { transform: translateY(0); } to { transform: translateY(100%); } }
.cafe-rain { animation: cafe-rain .9s linear infinite; transform-box: fill-box; }
@keyframes cafe-fall { from { transform: translateY(0); } to { transform: translateY(50%); } }
.cafe-snow { animation: cafe-fall 14s linear infinite; transform-box: fill-box; }
.cafe-petals { animation: cafe-fall 18s linear infinite; transform-box: fill-box; }
@keyframes cafe-scroll { from { transform: translateX(0); } to { transform: translateX(var(--cafe-w)); } }
.cafe-scroll { animation: cafe-scroll 9s linear infinite; }
@keyframes cafe-drip { 0%, 60% { transform: translateY(0); opacity: .75; } 100% { transform: translateY(22px); opacity: 0; } }
.cafe-drip { animation: cafe-drip 6s ease-in infinite; transform-box: fill-box; }
@keyframes cafe-dust { 0% { transform: translate(0, 0); opacity: 0; } 20%, 80% { opacity: .9; } 100% { transform: translate(14px, -22px); opacity: 0; } }
.cafe-dust { animation: cafe-dust 10s ease-in-out infinite; transform-box: fill-box; }
@keyframes cafe-sun { 0%, 100% { opacity: 1; } 50% { opacity: .78; } }
.cafe-sun > * { animation: cafe-sun 46s ease-in-out infinite; }
@keyframes cafe-flicker { 0%, 100% { opacity: 1; } 46% { opacity: .9; } 50% { opacity: 1; } 54% { opacity: .94; } }
.cafe-flicker { animation: cafe-flicker 7s ease-in-out infinite; }
@keyframes cafe-twinkle { 0%, 100% { opacity: .35; } 50% { opacity: .55; } }
.cafe-twinkle { animation: cafe-twinkle 3.6s ease-in-out infinite; }
@keyframes cafe-walkbob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2px); } }
.cafe-walkbob { animation: cafe-walkbob .42s ease-in-out infinite; }
@keyframes cafe-react { 0% { transform: translateY(6px) scale(.7); opacity: 0; } 14% { transform: translateY(0) scale(1.04); opacity: 1; } 22% { transform: scale(1); } 80% { opacity: 1; } 100% { transform: translateY(-14px); opacity: 0; } }
.cafe-react { animation: cafe-react 3.2s cubic-bezier(.2,.7,.3,1) forwards; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes cafe-seat-glow { 0%, 100% { opacity: .55; } 50% { opacity: .95; } }
.cafe-seat-glow { animation: cafe-seat-glow 2.4s ease-in-out infinite; }
@keyframes cafe-tag { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
.cafe-tag { animation: cafe-tag .18s ease-out both; transform-box: fill-box; }
@keyframes cafe-page { 0%, 86%, 100% { transform: scaleX(1); } 92% { transform: scaleX(-1); } }
.cafe-page { animation: cafe-page 9s ease-in-out infinite; transform-box: fill-box; transform-origin: 0% 50%; }
@media (prefers-reduced-motion: reduce) {
  .cafe-snow, .cafe-petals, .cafe-scroll, .cafe-clouds, .cafe-bird, .cafe-rain, .cafe-drip, .cafe-dust, .cafe-sun > *, .cafe-flicker, .cafe-twinkle, .cafe-walkbob, .cafe-seat-glow, .cafe-tag, .cafe-page, .cafe-react { animation: none !important; }
  .cafe-bird, .cafe-dust { opacity: 0; }
}
.reduce-motion .cafe-clouds, .reduce-motion .cafe-bird, .reduce-motion .cafe-rain, .reduce-motion .cafe-drip, .reduce-motion .cafe-dust,
.reduce-motion .cafe-sun > *, .reduce-motion .cafe-flicker, .reduce-motion .cafe-twinkle, .reduce-motion .cafe-walkbob, .reduce-motion .cafe-seat-glow,
.reduce-motion .cafe-tag, .reduce-motion .cafe-page, .reduce-motion .cafe-react { animation: none !important; }
`;
