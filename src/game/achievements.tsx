/** Original achievement collection + badge illustrations. Progress never resets. */
import { ol } from '@/assets/draw';
import { shade } from '@/engine/iso';

export interface AchContext {
  focusSessions: number;
  breaks: number;
  tasksDone: number;
  purchases: number;
  floorTiles: number;
  walls: number;
  roofs: number;
  furniture: number;
  plantsGarden: number;
  upperTiles: number;
  landExpanded: boolean;
  balancedDay: boolean;
  dailyGoalMet: boolean;
  together: number;
  communityPosts: number;
  returnedAfterBreak: boolean;
  houseScore: number;
  avatarCustomized: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  points: number;
  progress: (c: AchContext) => [number, number];
  color: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-steps', title: 'First Steps', desc: 'Complete your first focus session.', points: 10, color: '#f5b9cc', progress: (c) => [c.focusSessions, 1] },
  { id: 'first-task', title: 'Ticked Off', desc: 'Complete your first task.', points: 5, color: '#b9d8b5', progress: (c) => [c.tasksDone, 1] },
  { id: 'groundbreaking', title: 'Groundbreaking', desc: 'Lay your very first floor tile.', points: 5, color: '#ffe5a3', progress: (c) => [c.floorTiles, 1] },
  { id: 'cozy-beginning', title: 'Cozy Beginning', desc: 'Buy your first item.', points: 5, color: '#ffd8c2', progress: (c) => [c.purchases, 1] },
  { id: 'four-walls', title: 'Four Walls', desc: 'Build four wall pieces.', points: 10, color: '#d8c9f1', progress: (c) => [c.walls, 4] },
  { id: 'roof-overhead', title: 'Roof Over Your Head', desc: 'Place your first roof tile.', points: 10, color: '#ef9db7', progress: (c) => [c.roofs, 1] },
  { id: 'interior-designer', title: 'Interior Designer', desc: 'Decorate with five pieces of furniture.', points: 15, color: '#bfdff0', progress: (c) => [c.furniture, 5] },
  { id: 'little-gardener', title: 'Little Gardener', desc: 'Grow five plants or garden pieces.', points: 15, color: '#9fcf97', progress: (c) => [c.plantsGarden, 5] },
  { id: 'moving-up', title: 'Moving On Up', desc: 'Build a floor on your second storey.', points: 25, color: '#c7a4e6', progress: (c) => [c.upperTiles, 1] },
  { id: 'room-to-grow', title: 'Room to Grow', desc: 'Expand your land for the first time.', points: 20, color: '#a8d69c', progress: (c) => [c.landExpanded ? 1 : 0, 1] },
  { id: 'balanced-day', title: 'Balanced Day', desc: 'Focus and take a proper break on the same day.', points: 10, color: '#ffe5a3', progress: (c) => [c.balancedDay ? 1 : 0, 1] },
  { id: 'goal-getter', title: 'Goal Getter', desc: 'Reach your personal daily focus goal.', points: 15, color: '#f5b9cc', progress: (c) => [c.dailyGoalMet ? 1 : 0, 1] },
  { id: 'bookworm', title: 'Bookworm', desc: 'Complete ten focus sessions.', points: 20, color: '#d9a77c', progress: (c) => [c.focusSessions, 10] },
  { id: 'organized-mind', title: 'Organized Mind', desc: 'Complete five tasks.', points: 15, color: '#b9d8b5', progress: (c) => [c.tasksDone, 5] },
  { id: 'friendly-face', title: 'Friendly Face', desc: 'Finish a study session with friends.', points: 20, color: '#ffd8c2', progress: (c) => [c.together, 1] },
  { id: 'town-regular', title: 'Town Regular', desc: 'Share your first post in the community.', points: 10, color: '#d8c9f1', progress: (c) => [c.communityPosts, 1] },
  { id: 'fresh-start', title: 'Fresh Start', desc: 'Come back after a few days off. Rest is part of the journey!', points: 5, color: '#bfe6d6', progress: (c) => [c.returnedAfterBreak ? 1 : 0, 1] },
  { id: 'looking-good', title: 'Looking Good', desc: 'Customize your avatar.', points: 5, color: '#f7c1d3', progress: (c) => [c.avatarCustomized ? 1 : 0, 1] },
  { id: 'dream-home', title: 'Dream Home', desc: 'Grow your house score to 300.', points: 50, color: '#ef9db7', progress: (c) => [c.houseScore, 300] },
];

const ICONS: Record<string, React.ReactNode> = {
  'first-steps': <path d="M-6 6 q-2 -8 2 -12 q4 4 0 12z M4 2 q-2 -8 2 -12 q4 4 0 12z" fill="#fffaf3" {...ol} />,
  'first-task': <path d="M-8 0 l5 6 11 -12" stroke="#fffaf3" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  groundbreaking: <path d="M0 -10 L12 -4 L0 2 L-12 -4 Z M-12 -4 v4 L0 6 L12 0 v-4" fill="#fffaf3" {...ol} />,
  'cozy-beginning': <path d="M-9 -2 h18 l-2 10 h-14 z M-5 -2 q5 -10 10 0" fill="#fffaf3" {...ol} />,
  'four-walls': <path d="M-10 8 V-4 L0 -10 L10 -4 V8 Z M-3 8 v-7 h6 v7" fill="#fffaf3" {...ol} />,
  'roof-overhead': <path d="M-12 2 L0 -10 L12 2 Z M-8 2 v8 h16 v-8" fill="#fffaf3" {...ol} />,
  'interior-designer': <path d="M-10 4 v-6 q0 -4 4 -4 h12 q4 0 4 4 v6 z M-10 4 v4 M10 4 v4" fill="#fffaf3" {...ol} />,
  'little-gardener': <path d="M0 10 V-2 M0 0 q-10 -2 -8 -10 q8 0 8 10 M0 -2 q10 -2 8 -10 q-8 0 -8 10" fill="#fffaf3" {...ol} />,
  'moving-up': <path d="M-10 8 h5 v-5 h5 v-5 h5 v-5 h5" stroke="#fffaf3" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  'room-to-grow': <path d="M-12 0 L0 -7 L12 0 L0 7 Z M-2 -2 l2 -6 2 6" fill="#fffaf3" {...ol} />,
  'balanced-day': <path d="M-8 4 a8 8 0 1 1 0 0.1 M2 -4 a6 6 0 1 0 6 8 a7 7 0 0 1 -6 -8" fill="#fffaf3" {...ol} />,
  'goal-getter': (
    <g fill="none" stroke="#fffaf3" strokeWidth={2.5}>
      <circle r={9} />
      <circle r={4.5} />
      <circle r={1} fill="#fffaf3" />
    </g>
  ),
  bookworm: <path d="M-11 -6 l11 3 11 -3 v12 l-11 3 -11 -3 z M0 -3 v12" fill="#fffaf3" {...ol} />,
  'organized-mind': <path d="M-8 -9 h16 v18 h-16 z M-4 -4 h8 M-4 0 h8 M-4 4 h5" fill="#fffaf3" {...ol} />,
  'friendly-face': (
    <g fill="#fffaf3" {...ol}>
      <circle cx={-5} cy={-1} r={6} />
      <circle cx={6} cy={1} r={6} />
    </g>
  ),
  'town-regular': <path d="M-10 -8 h20 v12 h-12 l-6 5 v-5 h-2 z" fill="#fffaf3" {...ol} />,
  'fresh-start': <path d="M0 -10 a10 10 0 1 1 -10 10 M0 -10 l-4 -3 M0 -10 l-3 4" stroke="#fffaf3" strokeWidth={3} fill="none" strokeLinecap="round" />,
  'looking-good': <path d="M0 -8 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1z" fill="#fffaf3" {...ol} />,
  'dream-home': <path d="M-12 10 V-2 L-4 -8 L4 -2 V-8 h4 V2 L12 -2 V10 Z" fill="#fffaf3" {...ol} />,
};

const LOCK_RIM = '#eee7dc';
const LOCK_FACE = '#f8f4ed';
const GOLD = '#f2bd4b';

/** Rounded rosette star (soft tips via quadratic curves) for the bigger (20+ point) achievements. */
function starPath(points: number, outer: number, inner: number) {
  const pt = (i: number) => {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  };
  const lerp = (a: readonly [number, number], b: readonly [number, number], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const f = (n: number) => n.toFixed(2);
  const n = points * 2;
  let d = '';
  for (let i = 0; i < n; i++) {
    const cur = pt(i);
    const prev = pt((i - 1 + n) % n);
    const next = pt((i + 1) % n);
    const t = i % 2 === 0 ? 0.28 : 0.18;
    const a = lerp(cur, prev, t);
    const b = lerp(cur, next, t);
    d += `${i === 0 ? 'M' : 'L'}${f(a[0])} ${f(a[1])} Q${f(cur[0])} ${f(cur[1])} ${f(b[0])} ${f(b[1])} `;
  }
  return d + 'Z';
}

function Sparkle({ x, y, r = 3.2 }: { x: number; y: number; r?: number }) {
  return (
    <path
      d={`M${x} ${y - r} Q${x + r * 0.25} ${y - r * 0.25} ${x + r} ${y} Q${x + r * 0.25} ${y + r * 0.25} ${x} ${y + r} Q${x - r * 0.25} ${y + r * 0.25} ${x - r} ${y} Q${x - r * 0.25} ${y - r * 0.25} ${x} ${y - r}Z`}
      fill="#fff6c9"
      stroke={shade(GOLD, -0.45)}
      strokeOpacity={0.7}
      strokeWidth={0.9}
      strokeLinejoin="round"
    />
  );
}

/**
 * Collectible badge (style guide §4–5): chunky rounded medal or rosette star,
 * outline tinted from the fill, one upper-left highlight, flat pastel colors.
 * Small achievements get a scalloped medal with ribbon tails; big ones (20+
 * bonus points) get a star rosette with sparkles. Locked badges are a soft
 * paper silhouette with a tiny padlock — inviting, never "failed".
 */
export function AchievementBadge({ id, unlocked, size = 72 }: { id: string; unlocked: boolean; size?: number }) {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  const base = def?.color ?? '#f5b9cc';
  const rim = unlocked ? base : LOCK_RIM;
  const face = unlocked ? shade(base, 0.35) : LOCK_FACE;
  const line = unlocked ? shade(base, -0.45) : '#b9ab9c';
  const big = (def?.points ?? 0) >= 20;
  const ribbon = unlocked ? shade(base, -0.12) : '#e4dccf';
  const o = { stroke: line, strokeOpacity: unlocked ? 0.75 : 0.6, strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const scallops = Array.from({ length: 12 }).map((_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [Math.cos(a) * 24, Math.sin(a) * 24 - 3] as const;
  });
  return (
    <svg viewBox="-36 -36 72 72" width={size} height={size} role="img" aria-label={`${def?.title ?? id}${unlocked ? '' : ' (locked)'}`}>
      {/* contact shadow */}
      <ellipse cx={0} cy={31} rx={17} ry={3} fill="#2f4a3a" fillOpacity={0.12} />
      {!big && (
        <g>
          <path d="M-12 12 L-17 31 L-11 27.5 L-7 32 L-3 14 Z" fill={ribbon} {...o} />
          <path d="M12 12 L17 31 L11 27.5 L7 32 L3 14 Z" fill={ribbon} {...o} />
        </g>
      )}
      {big ? (
        <path d={starPath(9, 31, 24.5)} transform="translate(0 -3)" fill={rim} {...o} />
      ) : (
        <g>
          {scallops.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={7} fill={rim} {...o} />
          ))}
          <circle cx={0} cy={-3} r={24} fill={rim} />
        </g>
      )}
      <circle cx={0} cy={-3} r={18.5} fill={face} {...o} strokeDasharray={unlocked ? undefined : '3 2.5'} />
      {/* single upper-left highlight */}
      <path d="M-13 -11 A15 15 0 0 1 -3 -18" fill="none" stroke="#ffffff" strokeOpacity={unlocked ? 0.75 : 0.5} strokeWidth={2.6} strokeLinecap="round" />
      <g transform="translate(0 -3) scale(1.05)" opacity={unlocked ? 1 : 0.35}>
        {ICONS[id]}
      </g>
      {unlocked && big && (
        <g>
          <Sparkle x={-27} y={-25} />
          <Sparkle x={28} y={-18} r={2.4} />
        </g>
      )}
      {!unlocked && (
        <g transform="translate(17 15)">
          <circle r={8.5} fill="#ffffff" stroke="#b9ab9c" strokeWidth={1.2} />
          <path d="M-2.6 -0.5 v-2.2 a2.6 2.6 0 0 1 5.2 0 v2.2" stroke="#8a7b6c" strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <rect x={-4.2} y={-1} width={8.4} height={6} rx={1.6} fill="#ffe08a" stroke="#8a7b6c" strokeWidth={1.1} />
        </g>
      )}
    </svg>
  );
}
