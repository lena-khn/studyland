/**
 * Original procedural SVG art for the community: illustrated empty states, club emblems and
 * the collaborative building projects (each grows through five stages). Same ink stroke and
 * pastel palette as components/illustrations.tsx.
 */
import type { ReactNode } from 'react';
import type { ClubColor, ClubEmblem, ProjectKind } from '@/services/community';

const INK = '#1d2a24'; // the landing's comic ink (see .sl-inked)
const s = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export const CLUB_TINT: Record<ClubColor, string> = {
  mint: '#dfe7d9',
  pink: '#ecd6d2',
  sky: '#d5e3e6',
  butter: '#f2e4bb',
  lav: '#e2deea',
  peach: '#f0dccb',
};

/* ───────── empty states ───────── */
export type EmptyKind = 'mailbox' | 'bench' | 'clubhouse' | 'noticeboard' | 'gift' | 'friends' | 'gallery';

function Ground({ children }: { children: ReactNode }) {
  return (
    <>
      <ellipse cx={60} cy={96} rx={46} ry={9} fill="#dfe7d9" {...s} strokeOpacity={0.35} />
      {children}
      <path d="M22 94 q3 -7 6 0 M92 95 q3 -6 6 0" fill="none" {...s} stroke="#57ad82" />
    </>
  );
}

export function EmptyArt({ kind, size = 120 }: { kind: EmptyKind; size?: number }) {
  return (
    <svg viewBox="0 0 120 108" width={size} height={(size * 108) / 120} aria-hidden className="anim-rise">
      <Ground>
        {kind === 'mailbox' && (
          <g>
            <rect x={56} y={58} width={6} height={36} fill="#e0ad7c" {...s} />
            <path d="M36 44 q0 -14 16 -14 h22 q14 0 14 14 v18 h-52 z" fill="#ecd6d2" {...s} />
            <path d="M52 30 q14 0 14 14 v18" fill="none" {...s} />
            <rect x={78} y={34} width={4} height={16} fill="#e5577f" {...s} />
            <path d="M82 34 h9 v6 h-9" fill="#e5577f" {...s} />
            <rect x={40} y={47} width={20} height={11} rx={2} fill="#fffaf3" {...s} />
            <path d="M40 48 l10 6 l10 -6" fill="none" {...s} />
            <circle cx={30} cy={30} r={3} fill="#f2e4bb" {...s} className="anim-twinkle" />
          </g>
        )}
        {kind === 'bench' && (
          <g>
            <rect x={26} y={62} width={68} height={7} rx={3} fill="#e0ad7c" {...s} />
            <rect x={26} y={50} width={68} height={7} rx={3} fill="#e0ad7c" {...s} />
            <path d="M32 69 v24 M88 69 v24 M34 57 v5 M86 57 v5" {...s} />
            <rect x={46} y={56} width={14} height={6} rx={1.5} fill="#d5e3e6" {...s} />
            <path d="M68 62 v-6 h8 v6" fill="#fffaf3" {...s} />
            <path d="M72 54 q-2 -3 0 -6 M75 54 q2 -3 0 -6" fill="none" {...s} strokeOpacity={0.4} />
          </g>
        )}
        {kind === 'clubhouse' && (
          <g>
            <rect x={30} y={50} width={60} height={44} fill="#fff4e3" {...s} />
            <path d="M24 52 L60 24 L96 52 z" fill="#f2a582" {...s} />
            <rect x={53} y={70} width={14} height={24} rx={6} fill="#c99b6d" {...s} />
            <rect x={36} y={60} width={11} height={11} fill="#bce7f5" {...s} />
            <rect x={73} y={60} width={11} height={11} fill="#bce7f5" {...s} />
            <path d="M60 24 v-12 l10 4 l-10 4" fill="#f2e4bb" {...s} />
          </g>
        )}
        {kind === 'noticeboard' && (
          <g>
            <rect x={36} y={66} width={5} height={28} fill="#c99b6d" {...s} />
            <rect x={79} y={66} width={5} height={28} fill="#c99b6d" {...s} />
            <rect x={28} y={28} width={64} height={42} rx={4} fill="#e0ad7c" {...s} />
            <rect x={34} y={34} width={22} height={16} rx={2} fill="#fffaf3" {...s} transform="rotate(-4 45 42)" />
            <rect x={62} y={36} width={22} height={13} rx={2} fill="#f2e4bb" {...s} transform="rotate(5 73 42)" />
            <rect x={44} y={52} width={26} height={13} rx={2} fill="#dfe7d9" {...s} />
            <circle cx={45} cy={35} r={1.8} fill="#e5577f" />
            <circle cx={73} cy={37} r={1.8} fill="#e5577f" />
            <circle cx={57} cy={53} r={1.8} fill="#e5577f" />
          </g>
        )}
        {kind === 'gift' && (
          <g>
            <rect x={36} y={52} width={48} height={40} rx={4} fill="#e2deea" {...s} />
            <rect x={32} y={42} width={56} height={13} rx={3} fill="#c6b3f2" {...s} />
            <rect x={56} y={42} width={8} height={50} fill="#ecd6d2" {...s} />
            <path d="M60 42 q-14 -16 -18 -4 q4 6 18 4 q14 2 18 -4 q-4 -12 -18 4" fill="#ecd6d2" {...s} />
            <circle cx={92} cy={34} r={2.5} fill="#f2e4bb" {...s} className="anim-twinkle" />
          </g>
        )}
        {kind === 'friends' && (
          <g>
            <circle cx={46} cy={58} r={14} fill="#f0dccb" {...s} />
            <circle cx={76} cy={58} r={14} fill="#ecd6d2" {...s} />
            <path d="M32 94 q0 -20 14 -20 q14 0 14 20 M62 94 q0 -20 14 -20 q14 0 14 20" fill="#d5e3e6" {...s} />
            <circle cx={42} cy={57} r={1.4} fill={INK} />
            <circle cx={50} cy={57} r={1.4} fill={INK} />
            <circle cx={72} cy={57} r={1.4} fill={INK} />
            <circle cx={80} cy={57} r={1.4} fill={INK} />
            <path d="M43 62 q3 3 6 0 M73 62 q3 3 6 0" fill="none" {...s} />
            <path d="M61 34 q-5 -6 -9 -2 q-3 4 9 12 q12 -8 9 -12 q-4 -4 -9 2" fill="#e5577f" {...s} className="anim-bob" />
          </g>
        )}
        {kind === 'gallery' && (
          <g>
            <rect x={22} y={34} width={36} height={30} rx={3} fill="#fffaf3" {...s} />
            <path d="M27 58 l9 -10 l7 6 l5 -4 l6 8 z" fill="#dfe7d9" {...s} />
            <rect x={64} y={40} width={34} height={28} rx={3} fill="#fffaf3" {...s} />
            <path d="M70 62 l8 -12 l8 12 z" fill="#f2a582" {...s} />
            <rect x={74} y={56} width={8} height={6} fill="#fff4e3" {...s} />
            <rect x={56} y={70} width={8} height={24} fill="#c99b6d" {...s} />
          </g>
        )}
      </Ground>
    </svg>
  );
}

/* ───────── club emblems ───────── */
const EMBLEM: Record<ClubEmblem, ReactNode> = {
  sprout: <path d="M24 34 v-10 M24 26 q-9 0 -10 -9 q9 0 10 9 q1 -10 11 -10 q0 10 -11 10" fill="#79c99e" {...s} />,
  book: (
    <g>
      <path d="M12 16 q6 -3 12 1 v19 q-6 -4 -12 -1 z" fill="#fffaf3" {...s} />
      <path d="M36 16 q-6 -3 -12 1 v19 q6 -4 12 -1 z" fill="#fffaf3" {...s} />
    </g>
  ),
  star: <path d="M24 10 l4 9 l10 1 l-7.5 6.5 l2.5 10 l-9 -5.5 l-9 5.5 l2.5 -10 l-7.5 -6.5 l10 -1 z" fill="#f2e4bb" {...s} />,
  moon: <path d="M29 11 a13 13 0 1 0 8 21 a11 11 0 1 1 -8 -21 z" fill="#fff4cf" {...s} />,
  flask: (
    <g>
      <path d="M20 11 h8 M21 11 v9 l-8 13 q-1 3 2 3 h18 q3 0 2 -3 l-8 -13 v-9" fill="#fffaf3" {...s} />
      <path d="M16 30 h16 l2 3 q1 3 -2 3 h-16 q-3 0 -2 -3 z" fill="#d5e3e6" />
    </g>
  ),
  palette: (
    <g>
      <path d="M24 10 q15 0 15 13 q0 6 -6 6 h-4 q-4 0 -2 5 q1 4 -4 4 q-14 0 -14 -14 q0 -14 15 -14 z" fill="#f0dccb" {...s} />
      <circle cx={18} cy={18} r={2.4} fill="#e5577f" />
      <circle cx={26} cy={16} r={2.4} fill="#79c99e" />
      <circle cx={32} cy={21} r={2.4} fill="#6fb6d8" />
    </g>
  ),
  music: <path d="M19 33 a4 3.5 0 1 1 -1 -3 v-17 l14 -3 v18 a4 3.5 0 1 1 -1 -3 v-11 l-12 2.5" fill="#e2deea" {...s} />,
  globe: (
    <g>
      <circle cx={24} cy={23} r={12} fill="#d5e3e6" {...s} />
      <path d="M17 15 q4 3 2 7 q-3 2 -1 6 M28 13 q-2 4 2 6 q4 0 4 4 M27 33 q0 -4 4 -5" fill="none" {...s} stroke="#57ad82" />
    </g>
  ),
};

export function ClubEmblemArt({ emblem, color, size = 48, className }: { emblem: ClubEmblem; color: ClubColor; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden>
      <rect x={2} y={2} width={44} height={44} rx={14} fill={CLUB_TINT[color]} {...s} strokeOpacity={0.3} />
      {EMBLEM[emblem]}
    </svg>
  );
}

/* ───────── collaborative building projects ───────── */
export const PROJECTS: Array<{ kind: ProjectKind; name: string; goal: number; blurb: string }> = [
  { kind: 'flower-garden', name: 'Flower garden', goal: 300, blurb: 'Raised beds full of blooms' },
  { kind: 'gazebo', name: 'Gazebo', goal: 500, blurb: 'A shady spot for study picnics' },
  { kind: 'fountain', name: 'Fountain', goal: 800, blurb: 'A splashing stone fountain' },
  { kind: 'library-nook', name: 'Library nook', goal: 1000, blurb: 'A tiny library with a reading porch' },
  { kind: 'lighthouse', name: 'Lighthouse', goal: 1500, blurb: 'A striped beacon over the bay' },
];

function Scaffold({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g opacity={0.9}>
      <path d={`M${x} ${y + h} v${-h} M${x + w} ${y + h} v${-h} M${x} ${y} h${w} M${x} ${y + h / 2} h${w} M${x} ${y + h} L${x + w} ${y} M${x} ${y} L${x + w} ${y + h / 2}`} fill="none" stroke="#c99b6d" strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

function Plot({ stage }: { stage: number }) {
  return (
    <g>
      <ellipse cx={80} cy={112} rx={66} ry={14} fill="#dfe7d9" {...s} strokeOpacity={0.4} />
      <ellipse cx={80} cy={110} rx={44} ry={8} fill={stage === 0 ? '#e9d3b4' : '#e6dccd'} {...s} strokeOpacity={0.5} />
      {stage === 0 && (
        <g>
          <path d="M44 110 v-10 M116 110 v-10 M44 102 h72" fill="none" stroke="#c99b6d" strokeWidth={1.6} strokeDasharray="3 3" />
          <rect x={72} y={78} width={18} height={12} rx={2} fill="#fffaf3" {...s} />
          <path d="M81 90 v20" {...s} />
          <path d="M76 84 h8" {...s} strokeOpacity={0.5} />
        </g>
      )}
    </g>
  );
}

function Flowers({ show }: { show: boolean }) {
  if (!show) return null;
  const f = [
    [30, 112, '#ecd6d2'],
    [40, 116, '#f2e4bb'],
    [122, 114, '#e2deea'],
    [132, 110, '#ecd6d2'],
    [114, 118, '#f0dccb'],
  ] as const;
  return (
    <g className="anim-rise">
      {f.map(([x, y, c], i) => (
        <g key={i}>
          <path d={`M${x} ${y} v-6`} stroke="#57ad82" strokeWidth={1.6} />
          <circle cx={x} cy={y - 7} r={3.2} fill={c} {...s} strokeWidth={1.2} />
        </g>
      ))}
      <path d="M58 30 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 z" fill="#f2e4bb" {...s} strokeWidth={1.1} className="anim-twinkle" />
    </g>
  );
}

function Building({ kind, stage }: { kind: ProjectKind; stage: number }) {
  switch (kind) {
    case 'flower-garden':
      return (
        <g>
          {stage >= 1 && <rect x={40} y={96} width={80} height={12} rx={3} fill="#e0ad7c" {...s} />}
          {stage >= 2 && <rect x={52} y={84} width={56} height={12} rx={3} fill="#c99b6d" {...s} />}
          {stage >= 2 && <path d="M44 96 q6 -5 12 0 M64 96 q6 -5 12 0 M84 96 q6 -5 12 0 M104 96 q6 -5 12 0" fill="#79c99e" {...s} />}
          {stage >= 3 &&
            [58, 70, 82, 94, 104].map((x, i) => (
              <g key={x}>
                <path d={`M${x} 84 v-10`} stroke="#57ad82" strokeWidth={1.6} />
                <circle cx={x} cy={72} r={4.5} fill={['#ecd6d2', '#f2e4bb', '#e2deea', '#f0dccb', '#ecd6d2'][i]} {...s} />
              </g>
            ))}
          {stage >= 4 && <path d="M120 60 q8 -8 14 0 q-6 2 -7 10 q-1 -8 -7 -10" fill="#ecd6d2" {...s} className="anim-bob" />}
          {stage === 1 && <Scaffold x={56} y={76} w={48} h={20} />}
        </g>
      );
    case 'gazebo':
      return (
        <g>
          {stage >= 1 && <path d="M40 104 l40 -10 l40 10 l-40 10 z" fill="#e0ad7c" {...s} />}
          {stage >= 2 && <path d="M48 102 v-34 M64 99 v-34 M96 99 v-34 M112 102 v-34" stroke="#fffaf3" strokeWidth={4} strokeLinecap="round" />}
          {stage >= 2 && <path d="M48 102 v-34 M64 99 v-34 M96 99 v-34 M112 102 v-34" fill="none" {...s} strokeWidth={1} />}
          {stage >= 3 && <path d="M38 70 L80 38 L122 70 q-42 10 -84 0 z" fill="#f2a582" {...s} />}
          {stage >= 3 && <path d="M80 38 v-8" {...s} />}
          {stage >= 4 && <path d="M44 72 q9 6 18 0 q9 6 18 0 q9 6 18 0 q9 6 18 0" fill="none" stroke="#ecd6d2" strokeWidth={3} strokeLinecap="round" />}
          {stage >= 1 && stage < 3 && <Scaffold x={52} y={52} w={56} h={44} />}
        </g>
      );
    case 'fountain':
      return (
        <g>
          {stage >= 1 && <ellipse cx={80} cy={100} rx={40} ry={10} fill="#d8d3c8" {...s} />}
          {stage >= 2 && <ellipse cx={80} cy={96} rx={32} ry={7} fill={stage >= 4 ? '#d5e3e6' : '#e6e1d6'} {...s} />}
          {stage >= 2 && <rect x={74} y={66} width={12} height={30} rx={3} fill="#d8d3c8" {...s} />}
          {stage >= 3 && <ellipse cx={80} cy={66} rx={20} ry={5} fill={stage >= 4 ? '#d5e3e6' : '#e6e1d6'} {...s} />}
          {stage >= 3 && <rect x={77} y={48} width={6} height={18} rx={2} fill="#d8d3c8" {...s} />}
          {stage >= 4 && (
            <g className="anim-bob">
              <path d="M80 46 q-14 4 -16 18 M80 46 q14 4 16 18 M80 44 q-4 -10 0 -14 q4 4 0 14" fill="none" stroke="#6fb6d8" strokeWidth={2} strokeLinecap="round" />
            </g>
          )}
          {stage === 1 && <Scaffold x={62} y={70} w={36} h={26} />}
        </g>
      );
    case 'library-nook':
      return (
        <g>
          {stage >= 1 && <rect x={42} y={98} width={76} height={10} rx={2} fill="#d8d3c8" {...s} />}
          {stage >= 2 && <rect x={48} y={62} width={64} height={36} fill="#fff4e3" {...s} />}
          {stage >= 2 && <rect x={73} y={76} width={14} height={22} rx={6} fill="#c99b6d" {...s} />}
          {stage >= 3 && <path d="M42 64 L80 38 L118 64 z" fill="#9d86e0" {...s} />}
          {stage >= 3 && <rect x={54} y={70} width={12} height={12} fill="#bce7f5" {...s} />}
          {stage >= 3 && <rect x={94} y={70} width={12} height={12} fill="#bce7f5" {...s} />}
          {stage >= 4 && (
            <g>
              <rect x={62} y={50} width={36} height={9} rx={2} fill="#fffaf3" {...s} />
              <path d="M68 54.5 h24" {...s} strokeOpacity={0.4} />
              <path d="M54 76 h12 M94 76 h12" stroke="#ffe680" strokeWidth={2} />
            </g>
          )}
          {stage >= 1 && stage < 3 && <Scaffold x={50} y={48} w={60} h={50} />}
        </g>
      );
    case 'lighthouse':
      return (
        <g>
          {stage >= 1 && <path d="M54 108 q26 -14 52 0 z" fill="#d8d3c8" {...s} />}
          {stage >= 2 && <path d="M66 102 l6 -52 h16 l6 52 z" fill="#fffaf3" {...s} />}
          {stage >= 2 && <path d="M67.5 90 l25 0 l-1 -10 l-23 0 z M69.4 70 l21.2 0 l-1 -9 l-19.2 0 z" fill="#f2a582" />}
          {stage >= 3 && <rect x={70} y={36} width={20} height={14} rx={2} fill={stage >= 4 ? '#ffe680' : '#bce7f5'} {...s} />}
          {stage >= 3 && <path d="M66 36 L80 24 L94 36 z" fill="#e5577f" {...s} />}
          {stage >= 4 && <path d="M90 42 l30 -8 v16 z M70 42 l-30 -8 v16 z" fill="#ffe680" opacity={0.45} className="anim-twinkle" />}
          {stage >= 1 && stage < 3 && <Scaffold x={62} y={40} w={36} h={62} />}
        </g>
      );
  }
}

export function ProjectArt({ kind, stage, className, size = 220 }: { kind: ProjectKind; stage: 0 | 1 | 2 | 3 | 4; className?: string; size?: number }) {
  const label = PROJECTS.find((p) => p.kind === kind)?.name ?? 'Project';
  return (
    <svg viewBox="0 0 160 128" width={size} height={(size * 128) / 160} className={className} role="img" aria-label={`${label}: ${['just planned', 'foundations laid', 'walls going up', 'nearly finished', 'finished'][stage]}`}>
      <Plot stage={stage} />
      <Building kind={kind} stage={stage} />
      <Flowers show={stage >= 4} />
    </svg>
  );
}
