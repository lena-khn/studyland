/**
 * A small, living window into a study place: its wall, wainscot and floor,
 * one arched window with the place's real scenery and weather (rain, snow,
 * petals, a passing train), a lamp and a steaming cup. Drawn with the same
 * pieces as the full room, so the preview is honest about what you get.
 */
import { useId, useMemo } from 'react';
import { ArchedWindow, BASE_C, CAFE_CSS, CafePaletteProvider, SceneThemeProvider, type CafeMood } from './cafe/CafeArt';
import { signatureMood, studyPlace, type StudyPlace } from './themes';
import { cn } from '@/lib/utils';

export function PlaceVignette({ place, mood, className, label }: { place: string; mood?: CafeMood; className?: string; label?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const p = studyPlace(place);
  const m = mood ?? signatureMood(place);
  const pal = useMemo(() => ({ ...BASE_C, ...p.pal }), [p]);
  const theme = useMemo(() => ({ view: p.view, weather: p.weather, moving: p.moving }), [p]);
  const night = m === 'night';
  return (
    <CafePaletteProvider value={pal}>
      <SceneThemeProvider value={theme}>
        <svg viewBox="0 0 200 124" className={cn('block h-full w-full', className)} preserveAspectRatio="xMidYMid slice" role="img" aria-label={label ?? `${p.name}: ${p.blurb}`}>
          <style>{CAFE_CSS}</style>
          {/* wall, wainscot, floor */}
          <rect width={200} height={124} fill={pal.wall} />
          <rect y={0} width={200} height={10} fill={pal.wallShade} opacity={0.7} />
          <rect y={82} width={200} height={26} fill={pal.wainscot} />
          <rect y={82} width={200} height={2.5} fill={pal.wainscotL} />
          {[20, 60, 100, 140, 180].map((x) => (
            <rect key={x} x={x - 14} y={88} width={28} height={15} rx={1.5} fill={pal.wainscotD} opacity={0.5} />
          ))}
          <rect y={106} width={200} height={18} fill={pal.oak} />
          <rect y={106} width={200} height={2} fill={pal.oakD} opacity={0.6} />
          {/* the window */}
          <g transform="translate(70 12)">
            <ArchedWindow w={60} h={66} mood={m} uid={uid} k="v" cols={2} />
          </g>
          {/* string lights */}
          <path d="M8 16 Q48 30 88 16 M112 16 Q152 30 192 16" stroke={pal.walnut} strokeWidth={0.6} fill="none" opacity={0.6} />
          {[18, 34, 50, 66, 78, 122, 138, 154, 170, 184].map((x, i) => (
            <circle key={x} cx={x} cy={16 + Math.sin(((x % 100) / 80) * Math.PI) * 9} r={1.6} fill={pal.lampGlow} opacity={night ? 1 : 0.7} className="cafe-twinkle" style={{ animationDelay: `${-i * 0.4}s` }} />
          ))}
          {/* a table with a cup, a book and a lamp pool */}
          <ellipse cx={156} cy={102} rx={30} ry={6} fill={pal.lampGlow} opacity={night ? 0.35 : 0.12} />
          <rect x={134} y={88} width={44} height={4} rx={1.5} fill={pal.oakL} />
          <rect x={153} y={92} width={6} height={16} fill={pal.walnut} />
          <rect x={140} y={83} width={12} height={5} rx={0.8} fill="#8ea4c8" />
          <g transform="translate(164 80)">
            <rect width={7} height={8} rx={1.4} fill={pal.cream} stroke={pal.walnutD} strokeOpacity={0.4} strokeWidth={0.5} />
            <path d="M7 2 q3 0 3 3 q0 3 -3 3" stroke={pal.cream} strokeWidth={1.2} fill="none" />
            <path className="cafe-flicker" d="M2 -2 q-2 -4 0 -7 M5 -2 q2 -4 0 -7" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          </g>
          {/* the place's motif, on the left */}
          <g transform="translate(26 106)">
            <Motif kind={p.motif} pal={pal} night={night} />
          </g>
          {/* night wash */}
          {night && <rect width={200} height={124} fill="#2e2852" opacity={0.26} style={{ mixBlendMode: 'multiply' }} />}
        </svg>
      </SceneThemeProvider>
    </CafePaletteProvider>
  );
}

type Pal = typeof BASE_C;
const ol = (c: string) => ({ stroke: c, strokeOpacity: 0.55, strokeWidth: 0.7, strokeLinejoin: 'round' as const });

/** Small signature props, standing on the floor line (0,0 = floor at centre). */
function Motif({ kind, pal, night }: { kind: StudyPlace['motif']; pal: Pal; night: boolean }) {
  switch (kind) {
    case 'books':
      return (
        <g>
          <rect x={-18} y={-74} width={36} height={74} rx={1.5} fill={pal.walnut} {...ol(pal.walnutD)} />
          {[-62, -44, -26, -8].map((y, r) => (
            <g key={y}>
              <rect x={-15} y={y - 14} width={30} height={14} fill={pal.walnutD} opacity={0.55} />
              {Array.from({ length: 6 }).map((_, i) => (
                <rect key={i} x={-14 + i * 4.7} y={y - 12 + ((i + r) % 3)} width={3.8} height={12 - ((i + r) % 3)} rx={0.5} fill={['#c98f84', '#7fa88f', '#e0b866', '#8ea4c8', '#b39bc9', '#d9a074'][(i + r) % 6]} />
              ))}
            </g>
          ))}
        </g>
      );
    case 'fire':
      return (
        <g>
          <rect x={-20} y={-36} width={40} height={36} rx={2} fill="#c98f7a" {...ol('#8a5a4a')} />
          <rect x={-23} y={-40} width={46} height={5} rx={1.5} fill={pal.walnut} />
          <path d="M-11 0 V-22 Q0 -30 11 -22 V0Z" fill="#3a2a24" />
          <g className="cafe-flicker">
            <path d="M-7 -2 Q-8 -12 -2 -17 Q-1 -10 2 -13 Q7 -8 6 -2Z" fill="#f0a24a" />
            <path d="M-3 -2 Q-3 -8 0 -11 Q2 -6 3 -2Z" fill="#ffe08a" />
          </g>
          <ellipse cx={0} cy={2} rx={26} ry={4} fill="#ffb070" opacity={night ? 0.4 : 0.15} />
        </g>
      );
    case 'lantern':
      return (
        <g>
          <path d="M0 0 V-60" stroke={pal.walnut} strokeWidth={1.6} />
          {[-56, -40].map((y, i) => (
            <g key={y} className="cafe-flicker" style={{ animationDelay: `${-i}s` }}>
              <ellipse cx={i ? -7 : 7} cy={y + 8} rx={7} ry={9} fill="#f4b46a" opacity={night ? 1 : 0.9} {...ol('#9a5a3a')} />
              <path d={`M${i ? -14 : 0} ${y + 8} h14`} stroke="#fff" strokeOpacity={0.4} strokeWidth={0.6} />
              {night && <ellipse cx={i ? -7 : 7} cy={y + 8} rx={14} ry={14} fill="#ffcf8a" opacity={0.25} />}
            </g>
          ))}
          <path d="M-6 0 h12 l-2 -8 h-8Z" fill={pal.terracotta} />
        </g>
      );
    case 'fern':
      return (
        <g className="anim-sway" style={{ transformOrigin: '0px 0px' }}>
          <path d="M-9 0 h18 l-3 -12 h-12Z" fill={pal.terracotta} {...ol('#8a4f3a')} />
          {[-60, -30, 0, 30, 60].map((a, i) => (
            <path key={a} transform={`rotate(${a} 0 -12)`} d="M0 -12 C-6 -26 -4 -40 0 -48 C4 -40 6 -26 0 -12Z" fill={i % 2 ? pal.leafD : pal.leaf} />
          ))}
        </g>
      );
    case 'board':
      return (
        <g>
          <rect x={-22} y={-62} width={44} height={30} rx={1.5} fill="#3f5a4e" stroke={pal.walnut} strokeWidth={2.5} />
          <path d="M-16 -54 h18 M-16 -48 h26 M-16 -42 h12" stroke="#f2efe6" strokeWidth={1} strokeLinecap="round" opacity={0.85} />
          <path d="M-18 0 V-32 M18 0 V-32" stroke={pal.walnut} strokeWidth={2} />
        </g>
      );
    case 'telescope':
      return (
        <g>
          <path d="M-10 0 L0 -22 L10 0 M0 -22 V0" stroke={pal.walnutD} strokeWidth={1.6} fill="none" />
          <g transform="rotate(-32 0 -24)">
            <rect x={-6} y={-28} width={34} height={8} rx={3} fill="#c9b48a" {...ol('#7a6a4a')} />
            <rect x={24} y={-29} width={6} height={10} rx={2} fill={pal.brass} />
          </g>
        </g>
      );
    case 'shell':
      return (
        <g>
          <rect x={-16} y={-30} width={32} height={30} rx={2} fill="#e8dcc6" {...ol('#9a8a6a')} />
          <path d="M-10 -14 q10 -16 20 0 Z" fill="#f2b9a8" {...ol('#b37a6a')} />
          <path d="M-6 -14 l6 -10 l6 10" stroke="#b37a6a" strokeWidth={0.6} fill="none" />
          <rect x={-12} y={-46} width={24} height={16} rx={2} fill="#8fc3d6" stroke={pal.walnut} strokeWidth={1.6} />
          <path d="M-10 -36 q5 -3 10 0 t10 0" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
        </g>
      );
    case 'luggage':
      return (
        <g>
          <rect x={-18} y={-22} width={36} height={22} rx={3} fill="#8a5a46" {...ol('#5a3a2a')} />
          <rect x={-12} y={-38} width={26} height={16} rx={3} fill="#c9a06a" {...ol('#7a5a3a')} />
          <path d="M-5 -38 v-4 h8 v4" stroke="#5a3a2a" strokeWidth={1.4} fill="none" />
          <rect x={-18} y={-12} width={36} height={2} fill="#5a3a2a" opacity={0.5} />
        </g>
      );
    default:
      return (
        <g className="anim-sway" style={{ transformOrigin: '0px 0px' }}>
          <path d="M-7 0 h14 l-2 -10 h-10Z" fill={pal.terracotta} />
          <path d="M0 -10 C-10 -18 -12 -30 -4 -36 C-2 -26 0 -18 0 -10 C2 -20 8 -30 14 -28 C10 -20 4 -14 0 -10Z" fill={pal.leaf} />
        </g>
      );
  }
}
