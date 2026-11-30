/**
 * The StudyLand world backdrop: sky, sun, drifting clouds, rolling hills,
 * rounded trees, bushes, flowers, a distant cottage, butterflies and birds.
 *
 * One component, used everywhere (landing, auth, onboarding, app shell, error
 * pages) so every screen feels like part of the same illustrated universe.
 * Pure SVG + CSS animations; creatures carry `.sl-ambient` so they rest during
 * focus sessions, and everything is static with reduced motion.
 */
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Bird, CloudArt } from '@/components/illustrations';

export type LandTheme = 'meadow' | 'forest' | 'riverside' | 'blossom' | 'countryside';

interface ThemePalette {
  far: string;
  mid: string;
  near: string;
  tree: string;
  treeLight: string;
  flowers: string[];
  water?: boolean;
  blossom?: boolean;
  fields?: boolean;
}

export const THEME_PALETTES: Record<LandTheme, ThemePalette> = {
  meadow: { far: '#bfe6a8', mid: '#9fdb87', near: '#84cf6c', tree: '#5fb866', treeLight: '#86d07f', flowers: ['#ff9fc0', '#ffe066', '#ffffff', '#c7a6ff'] },
  forest: { far: '#a9d8a0', mid: '#86c98a', near: '#6dbd74', tree: '#3f9f62', treeLight: '#5fb877', flowers: ['#ffe066', '#ffffff', '#ffb37a'] },
  riverside: { far: '#c3e8ac', mid: '#a2dc8c', near: '#86cf72', tree: '#58b36a', treeLight: '#7fcb7d', flowers: ['#9fd8ff', '#ffffff', '#ffe066'], water: true },
  blossom: { far: '#d3ecb4', mid: '#b2e09a', near: '#95d47f', tree: '#f4a3c0', treeLight: '#fbc6d8', flowers: ['#ff9fc0', '#ffffff', '#ffd0e0'], blossom: true },
  countryside: { far: '#d9eba6', mid: '#bfe08b', near: '#a3d471', tree: '#6cbb5f', treeLight: '#93d07c', flowers: ['#ffe066', '#ff9f7a', '#ffffff'], fields: true },
};

const SKY = {
  day: 'linear-gradient(180deg, #7ccdf2 0%, #a9def6 38%, #d8f1f8 68%, #f3fbf4 100%)',
  sunset: 'linear-gradient(180deg, #8fb7ee 0%, #f5b7cd 45%, #ffd9b8 75%, #fff3df 100%)',
  night: 'linear-gradient(180deg, #2f3d6b 0%, #4a5d92 50%, #7d8fb8 100%)',
};

export function GardenBackdrop({
  variant = 'full',
  theme = 'meadow',
  className,
  children,
  creatures = true,
  tod,
}: {
  /** full: big hills (welcome screens) · app: low hills behind floating panels · sky: sky only */
  variant?: 'full' | 'app' | 'sky';
  theme?: LandTheme;
  className?: string;
  children?: ReactNode;
  creatures?: boolean;
  tod?: 'day' | 'sunset' | 'night';
}) {
  // Welcome screens default to a sunny day; the app shell passes the real time of day.
  const t = tod ?? 'day';
  const p = THEME_PALETTES[theme];
  const hillH = variant === 'full' ? '46%' : variant === 'app' ? '30%' : '0%';
  return (
    <div className={cn('relative isolate overflow-clip', className)}>
      <div className="absolute inset-0 -z-10" aria-hidden style={{ background: SKY[t] }}>
        {/* sun / moon */}
        {t === 'night' ? (
          <>
            <div className="absolute right-[9%] top-[7%] h-14 w-14 rounded-full bg-[#fff6d6] shadow-[0_0_50px_14px_rgba(255,246,214,0.35)]" />
            {Array.from({ length: 40 }).map((_, i) => (
              <span key={i} className="anim-twinkle absolute h-1 w-1 rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 45}%`, animationDelay: `${(i % 7) * 0.4}s` }} />
            ))}
          </>
        ) : (
          <div className="absolute right-[7%] top-[5%] h-24 w-24">
            <div className="anim-glow absolute -inset-10 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,240,170,0.75) 0%, rgba(255,240,170,0) 68%)' }} />
            <div className="absolute inset-3 rounded-full bg-[#ffe680] shadow-[inset_-6px_-8px_0_rgba(242,189,75,0.45)]" />
          </div>
        )}
        {/* clouds */}
        {t !== 'night' && (
          <>
            <CloudArt className="anim-drift absolute top-[7%]" width={170} style={{ animationDuration: '140s', animationDelay: '-20s' }} />
            <CloudArt className="anim-drift absolute top-[17%] opacity-90" width={120} style={{ animationDuration: '180s', animationDelay: '-95s' }} />
            <CloudArt className="anim-drift absolute top-[3%] opacity-80" width={90} style={{ animationDuration: '210s', animationDelay: '-150s' }} />
          </>
        )}
        {/* birds */}
        {creatures && t !== 'night' && (
          <div className="sl-ambient pointer-events-none absolute inset-x-0 top-[14%]">
            <Bird className="anim-bird absolute" style={{ animationDelay: '-6s' }} />
            <Bird className="anim-bird absolute top-4 scale-75" style={{ animationDelay: '-7.2s' }} />
          </div>
        )}
        {variant !== 'sky' && <Hills p={p} height={hillH} night={t === 'night'} creatures={creatures} full={variant === 'full'} />}
      </div>
      {children}
    </div>
  );
}

function Hills({ p, height, night, creatures, full }: { p: ThemePalette; height: string; night: boolean; creatures: boolean; full: boolean }) {
  const dim = night ? 'brightness(0.62) saturate(0.8)' : undefined;
  return (
    <div className="absolute inset-x-0 bottom-0" style={{ height, filter: dim }}>
      <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        {/* far hills */}
        <path d="M0 210 C 160 120 330 150 470 190 C 620 230 760 120 940 140 C 1110 160 1260 110 1440 170 V420 H0Z" fill={p.far} />
        {/* distant trees on far hill */}
        {[120, 180, 640, 700, 1180, 1240, 1300].map((x, i) => (
          <g key={x} transform={`translate(${x} ${190 - (i % 3) * 14})`}>
            <rect x={-2.5} y={-6} width={5} height={16} rx={2} fill="#a57a55" opacity={0.6} />
            <circle cx={0} cy={-14} r={14 + (i % 2) * 4} fill={p.tree} opacity={0.55} />
          </g>
        ))}
        {/* distant cottage */}
        <g transform="translate(1020 150)" opacity={0.85}>
          <rect x={-16} y={-14} width={32} height={22} rx={3} fill="#fff3df" />
          <path d="M-22 -12 L0 -32 L22 -12Z" fill="#f59ab5" />
          <rect x={-4} y={-4} width={8} height={12} rx={2} fill="#6cc58f" />
          <rect x={7} y={-10} width={6} height={6} rx={1.5} fill="#bce7f5" />
        </g>
        {p.fields && (
          <g opacity={0.7}>
            <path d="M260 230 C 420 200 560 220 700 250 L 660 300 C 520 270 400 262 240 290Z" fill="#f7da7a" />
            <path d="M720 250 C 860 220 1000 230 1120 250 L 1100 300 C 980 285 860 290 700 300Z" fill="#c5e48a" />
          </g>
        )}
        {/* mid hills */}
        <path d="M0 280 C 200 210 380 230 560 270 C 720 305 880 230 1060 230 C 1220 230 1340 260 1440 250 V420 H0Z" fill={p.mid} />
        {p.water && (
          <g>
            <path d="M-20 360 C 200 320 420 345 640 330 C 860 315 1080 340 1460 300 L1460 340 C 1080 380 860 352 640 368 C 420 384 200 360 -20 400Z" fill="#8fd6f2" />
            <path d="M120 352 h70 M520 344 h90 M960 330 h60 M1240 320 h80" stroke="#fff" strokeWidth={4} strokeLinecap="round" className="anim-shimmer" />
          </g>
        )}
        {/* near hill */}
        <path d="M0 340 C 240 290 460 320 720 345 C 960 370 1180 300 1440 320 V420 H0Z" fill={p.near} />
        {/* soft highlight ridge */}
        <path d="M0 340 C 240 290 460 320 720 345 C 960 370 1180 300 1440 320" fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={4} />
        {/* rounded trees */}
        {(full ? [70, 260, 1170, 1370] : [40, 1400]).map((x, i) => (
          <Tree key={x} x={x} y={i % 2 ? 330 : 320} s={full ? 1.15 - (i % 2) * 0.2 : 0.9} p={p} />
        ))}
        {/* bushes */}
        {[180, 520, 880, 1270].map((x, i) => (
          <g key={x} transform={`translate(${x} ${336 + (i % 2) * 8})`}>
            <circle cx={-18} cy={-8} r={18} fill={p.tree} />
            <circle cx={6} cy={-16} r={22} fill={p.treeLight} />
            <circle cx={26} cy={-6} r={16} fill={p.tree} />
            <circle cx={0} cy={-24} r={7} fill="#fff" opacity={0.25} />
            {p.blossom && [-12, 8, 22].map((dx) => <circle key={dx} cx={dx} cy={-14} r={3} fill="#fff" opacity={0.8} />)}
          </g>
        ))}
        {/* flowers */}
        {Array.from({ length: full ? 46 : 28 }).map((_, i) => {
          const x = (i * 131) % 1440;
          const y = 368 + ((i * 53) % 46);
          const c = p.flowers[i % p.flowers.length];
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className={i % 3 === 0 ? 'anim-sway' : undefined} style={{ animationDelay: `${(i % 5) * 0.5}s` }}>
                <path d="M0 0 v-10" stroke="#4e9d58" strokeWidth={2} strokeLinecap="round" />
                {[0, 72, 144, 216, 288].map((a) => (
                  <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 4} cy={-12 + Math.sin((a * Math.PI) / 180) * 4} r={3.4} fill={c} />
                ))}
                <circle cx={0} cy={-12} r={2.4} fill="#ffcf4a" />
              </g>
            </g>
          );
        })}
        {/* grass tufts */}
        {Array.from({ length: 30 }).map((_, i) => (
          <path key={`g${i}`} d={`M${(i * 97) % 1440} ${404 - (i % 4) * 6} l4 -10 l3 9 l4 -12 l3 13`} fill="none" stroke="#4e9d58" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      {creatures && !night && (
        <svg className="sl-ambient pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <g className="anim-fly-a" style={{ animationDelay: '-3s' } as CSSProperties}>
            <ButterflyG x={330} y={250} c="#ff9fc0" />
          </g>
          <g className="anim-fly-b">
            <ButterflyG x={1090} y={230} c="#ffd76a" />
          </g>
          {full && (
            <g className="anim-fly-a" style={{ animationDelay: '-8s', animationDuration: '17s' } as CSSProperties}>
              <ButterflyG x={760} y={280} c="#b9a4ff" />
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

function ButterflyG({ x, y, c }: { x: number; y: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.6)`}>
      <g className="anim-flutter">
        <path d="M0 0 c-5 -6 -9 -3 -7 1 c-3 3 0 6 4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
        <path d="M0 0 c5 -6 9 -3 7 1 c3 3 0 6 -4 3z" fill={c} stroke="#39473e" strokeOpacity={0.55} strokeWidth={0.7} />
      </g>
      <ellipse cx={0} cy={1} rx={0.9} ry={3} fill="#39473e" opacity={0.8} />
    </g>
  );
}

function Tree({ x, y, s, p }: { x: number; y: number; s: number; p: ThemePalette }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={4} rx={40} ry={8} fill="#000" opacity={0.08} />
      <path d="M-7 4 C -6 -20 -8 -40 -4 -56 h8 C 8 -40 6 -20 7 4Z" fill="#b07d55" />
      <g className="anim-sway" style={{ animationDuration: '6s' }}>
        <circle cx={-24} cy={-64} r={28} fill={p.tree} />
        <circle cx={22} cy={-66} r={30} fill={p.tree} />
        <circle cx={0} cy={-92} r={34} fill={p.treeLight} />
        <circle cx={-12} cy={-104} r={12} fill="#fff" opacity={0.22} />
        {p.blossom &&
          [
            [-20, -70],
            [14, -84],
            [26, -60],
            [-4, -110],
            [-30, -88],
          ].map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r={4} fill="#fff" opacity={0.85} />)}
        {!p.blossom &&
          [
            [-18, -60],
            [20, -78],
          ].map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r={4} fill="#ff8f8f" />)}
      </g>
    </g>
  );
}
