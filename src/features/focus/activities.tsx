/**
 * What your companion is busy with during a focus session.
 *
 * Every activity has five stages that follow the session's progress
 * (0 = just starting … 3 = nearly there, 4 = finished!), so a cooking
 * companion really does go from ingredients to a little cake. Breaks get
 * their own calm scenes (a snack, or a nap on long breaks).
 *
 * Coordinates: the work area's origin (0,0) is where things rest on the
 * table/ground, to the right of the companion. Flat fills, no outlines —
 * same style as the world art.
 */
import type { ReactNode } from 'react';
import { Companion, type CompanionKind, type Mood } from '@/assets/characters';

export type ActivityId = 'baking' | 'cooking' | 'building' | 'gardening' | 'reading' | 'painting' | 'decorating' | 'fishing' | 'knitting' | 'studying';

export const ACTIVITIES: Array<{ id: ActivityId; label: string; busy: string; done: string }> = [
  { id: 'baking', label: 'Baking', busy: 'Busy baking…', done: 'The cake is ready.' },
  { id: 'cooking', label: 'Cooking', busy: 'Busy cooking…', done: 'Soup’s ready.' },
  { id: 'building', label: 'Building', busy: 'Busy building…', done: 'A new birdhouse.' },
  { id: 'gardening', label: 'Gardening', busy: 'Busy gardening…', done: 'In bloom.' },
  { id: 'reading', label: 'Reading', busy: 'Busy reading…', done: 'Another book finished.' },
  { id: 'painting', label: 'Painting', busy: 'Busy painting…', done: 'A finished painting.' },
  { id: 'decorating', label: 'Decorating', busy: 'Busy decorating…', done: 'The room feels new.' },
  { id: 'fishing', label: 'Fishing', busy: 'Busy fishing…', done: 'Caught one.' },
  { id: 'knitting', label: 'Knitting', busy: 'Busy knitting…', done: 'A new scarf.' },
  { id: 'studying', label: 'Studying', busy: 'Busy studying…', done: 'Nicely done.' },
];
export const activityById = (id: string) => ACTIVITIES.find((a) => a.id === id) ?? ACTIVITIES[0];

const WOOD = '#d9a46c';
const WOOD_D = '#b9834f';
const CREAM = '#fff8ea';

function Table({ w = 110 }: { w?: number }) {
  return (
    <g>
      <ellipse cx={0} cy={36} rx={w * 0.55} ry={6} fill="#8a6b4a" opacity={0.12} />
      <rect x={-w / 2} y={0} width={w} height={9} rx={4} fill={WOOD} />
      <rect x={-w / 2 + 8} y={8} width={7} height={28} rx={3} fill={WOOD_D} />
      <rect x={w / 2 - 15} y={8} width={7} height={28} rx={3} fill={WOOD_D} />
    </g>
  );
}

function Steam({ x, y, n = 2 }: { x: number; y: number; n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${x + i * 9 - (n - 1) * 4.5} ${y} q-4 -6 0 -12 q4 -6 0 -12`} stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.9} className="anim-steam" style={{ animationDelay: `${i * -1.1}s` }} />
      ))}
    </>
  );
}

function Sparkles({ pts }: { pts: Array<[number, number]> }) {
  return (
    <>
      {pts.map(([x, y], i) => (
        <path key={i} d="M0 -7 C0.8 -2 2 -0.8 7 0 C2 0.8 0.8 2 0 7 C-0.8 2 -2 0.8 -7 0 C-2 -0.8 -0.8 -2 0 -7Z" fill={i % 2 ? '#fff' : '#ffd84a'} transform={`translate(${x} ${y})`} className="m-spark" style={{ animationDelay: `${i * -0.7}s` }} />
      ))}
    </>
  );
}

/* ───────── the ten activities ───────── */
const ART: Record<ActivityId, (s: number) => ReactNode> = {
  baking: (s) => (
    <g>
      <Table />
      {s === 0 && (
        <g>
          <path d="M-40 0 q2 -26 6 -28 h16 q4 2 6 28z" fill="#f3ead8" />
          <path d="M-36 -18 h24" stroke="#d9cdb4" strokeWidth={3} />
          <ellipse cx={8} cy={-5} rx={7} ry={9} fill="#fff6e6" />
          <ellipse cx={22} cy={-5} rx={7} ry={9} fill="#fbe8cf" />
          <path d="M30 0 q0 -14 14 -14 q14 0 14 14z" fill="#e5f3f7" />
        </g>
      )}
      {s === 1 && (
        <g>
          <path d="M-30 0 q0 -22 30 -22 q30 0 30 22z" fill="#e5f3f7" />
          <ellipse cx={0} cy={-20} rx={26} ry={5} fill="#f6dfae" />
          <g className="anim-wiggle" style={{ animationIterationCount: 'infinite', animationDuration: '0.8s' }}>
            <path d="M4 -22 l14 -30" stroke="#9aa59e" strokeWidth={3} strokeLinecap="round" />
            <ellipse cx={3} cy={-20} rx={5} ry={8} fill="none" stroke="#9aa59e" strokeWidth={2} />
          </g>
        </g>
      )}
      {s === 2 && (
        <g>
          <rect x={-26} y={-16} width={52} height={16} rx={4} fill="#c7ccd0" />
          <path d="M-22 -16 q22 -8 44 0z" fill="#f6dfae" />
        </g>
      )}
      {s >= 3 && (
        <g>
          <ellipse cx={0} cy={0} rx={34} ry={5} fill="#fff" />
          <rect x={-24} y={-26} width={48} height={26} rx={8} fill="#c98a54" />
          {s === 3 && <Steam x={0} y={-30} n={3} />}
          {s === 4 && (
            <g>
              <path d="M-24 -18 q0 -10 10 -10 h28 q10 0 10 10 q-6 6 -10 0 q-6 6 -12 0 q-6 6 -12 0 q-6 6 -14 0z" fill="#fff3f6" />
              <circle cx={-8} cy={-32} r={5} fill="#f4626f" />
              <circle cx={10} cy={-31} r={5} fill="#f4626f" />
              <rect x={-1.5} y={-48} width={3} height={14} rx={1.5} fill="#9d86e0" />
              <path d="M0 -50 q-4 -6 0 -10 q4 4 0 10z" fill="#ffb347" className="anim-glow" />
              <Sparkles pts={[[-36, -40], [34, -48], [40, -14]]} />
            </g>
          )}
        </g>
      )}
    </g>
  ),
  cooking: (s) => (
    <g>
      <Table />
      {s <= 1 && (
        <g>
          <rect x={-40} y={-8} width={56} height={8} rx={3} fill="#e8c497" />
          {s === 0 ? (
            <g>
              <path d="M-30 -10 l22 -6 l2 5 z" fill="#ff9a4a" />
              <path d="M-8 -16 l6 -6 m-4 7 l7 -3" stroke="#5aa851" strokeWidth={2.4} strokeLinecap="round" />
              <circle cx={8} cy={-15} r={7} fill="#f4626f" />
            </g>
          ) : (
            <g>
              {[-30, -22, -14].map((x) => (
                <ellipse key={x} cx={x} cy={-11} rx={3.6} ry={2.6} fill="#ff9a4a" />
              ))}
              {[-4, 4].map((x) => (
                <ellipse key={x} cx={x} cy={-11} rx={3.6} ry={2.6} fill="#f4626f" />
              ))}
              <g className="anim-wiggle" style={{ animationIterationCount: 'infinite', animationDuration: '0.6s' }}>
                <path d="M14 -12 l22 -14" stroke="#9aa59e" strokeWidth={4} strokeLinecap="round" />
                <path d="M30 -22 l10 -6" stroke={WOOD_D} strokeWidth={5} strokeLinecap="round" />
              </g>
            </g>
          )}
          <path d="M26 0 v-6 h24 v6z" fill="#7d8a84" />
        </g>
      )}
      {(s === 2 || s === 3) && (
        <g>
          <rect x={-32} y={-6} width={64} height={6} rx={3} fill="#7d8a84" />
          <path d="M-24 -6 v-22 q0 -4 4 -4 h40 q4 0 4 4 v22z" fill="#f4735d" />
          <rect x={-28} y={-34} width={56} height={6} rx={3} fill="#dc5a47" />
          <circle cx={0} cy={-38} r={4} fill="#dc5a47" />
          <Steam x={0} y={-44} n={s === 3 ? 3 : 2} />
          <path d="M-36 -24 h8 M28 -24 h8" stroke="#dc5a47" strokeWidth={4} strokeLinecap="round" />
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M-28 -20 q0 20 28 20 q28 0 28 -20z" fill="#fff" />
          <ellipse cx={0} cy={-20} rx={28} ry={6} fill="#ffb86b" />
          <circle cx={-8} cy={-21} r={3} fill="#ff9a4a" />
          <circle cx={6} cy={-20} r={3} fill="#7cc46b" />
          <path d="M-4 -30 c-6 -5 -6 -11 -2 -11 c1 0 2 1 2 2 c0 -1 1 -2 2 -2 c4 0 4 6 -2 11z" fill="#f58ba8" className="anim-steam" />
          <Sparkles pts={[[-36, -36], [34, -40]]} />
        </g>
      )}
    </g>
  ),
  building: (s) => (
    <g>
      <ellipse cx={0} cy={4} rx={56} ry={7} fill="#8a6b4a" opacity={0.14} />
      {s === 0 &&
        [0, 1, 2].map((i) => <rect key={i} x={-34 + i * 4} y={-8 - i * 7} width={56} height={7} rx={2} fill={i % 2 ? WOOD : WOOD_D} />)}
      {s >= 1 && <rect x={-30} y={-8} width={60} height={8} rx={2} fill={WOOD_D} />}
      {s >= 2 && <rect x={-24} y={-44} width={48} height={36} rx={3} fill="#ffe9b3" />}
      {s >= 2 && <circle cx={0} cy={-28} r={7} fill="#7a5a44" />}
      {s >= 3 && <path d="M-32 -42 L0 -66 L32 -42z" fill="#f4735d" />}
      {s === 1 && (
        <g className="anim-hammer" style={{ transformOrigin: '30px -10px' }}>
          <rect x={26} y={-34} width={5} height={26} rx={2} fill={WOOD_D} />
          <rect x={20} y={-40} width={18} height={8} rx={2} fill="#9aa59e" />
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M0 -66 v-18" stroke="#7a5a44" strokeWidth={2.4} />
          <path d="M0 -84 l14 4 l-14 4z" fill="#7cc46b" />
          <path d="M-6 -20 h12" stroke={WOOD_D} strokeWidth={3} strokeLinecap="round" />
          <Sparkles pts={[[-42, -60], [40, -70], [44, -20]]} />
        </g>
      )}
      {s < 4 && s > 0 && <rect x={-50} y={-6} width={16} height={6} rx={2} fill={WOOD} />}
    </g>
  ),
  gardening: (s) => (
    <g>
      <ellipse cx={0} cy={4} rx={46} ry={6} fill="#8a6b4a" opacity={0.14} />
      <path d="M-20 -26 h40 l-6 26 h-28z" fill="#e08a62" />
      <rect x={-23} y={-30} width={46} height={7} rx={3} fill="#ec9b72" />
      <ellipse cx={0} cy={-29} rx={18} ry={3} fill="#7a5a44" />
      {s >= 1 && <path d={`M0 -30 v${-[0, 10, 22, 32, 38][s]}`} stroke="#5aa851" strokeWidth={3} strokeLinecap="round" />}
      {s >= 1 && <ellipse cx={-6} cy={-40} rx={7} ry={3.6} fill="#7cc95b" transform="rotate(-30 -6 -40)" />}
      {s >= 2 && <ellipse cx={7} cy={-48} rx={8} ry={4} fill="#7cc95b" transform="rotate(28 7 -48)" />}
      {s === 3 && <ellipse cx={0} cy={-64} rx={5} ry={7} fill="#f6a8c2" />}
      {s === 4 && (
        <g>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={0} cy={-78} rx={6} ry={9} fill="#f58ba8" transform={`rotate(${a} 0 -68)`} />
          ))}
          <circle cx={0} cy={-68} r={6} fill="#ffd84a" />
          <Sparkles pts={[[-34, -76], [32, -84]]} />
        </g>
      )}
      {s < 4 && (
        <g transform="translate(40 -4)">
          <path d="M-12 -18 h18 v18 h-18z" fill="#6cb9d8" />
          <path d="M6 -14 l14 -10" stroke="#6cb9d8" strokeWidth={4} strokeLinecap="round" />
          {s > 0 && <path d="M20 -26 q-6 6 -10 14" stroke="#b3e3f6" strokeWidth={2} strokeDasharray="2 4" fill="none" />}
        </g>
      )}
    </g>
  ),
  reading: (s) => (
    <g>
      <Table />
      {s === 0 && (
        <g>
          <rect x={-24} y={-10} width={48} height={10} rx={2} fill="#7cc46b" />
          <rect x={-20} y={-20} width={44} height={10} rx={2} fill="#f4735d" />
          <rect x={-22} y={-30} width={46} height={10} rx={2} fill="#ffd36e" />
        </g>
      )}
      {s >= 1 && (
        <g>
          <path d="M-34 -4 Q-17 -14 0 -4 Q17 -14 34 -4 L34 0 Q17 -9 0 0 Q-17 -9 -34 0Z" fill="#5ea852" />
          <path d="M-32 -6 Q-16 -15 0 -6 L0 -2 Q-16 -11 -32 -2Z" fill={CREAM} />
          <path d="M32 -6 Q16 -15 0 -6 L0 -2 Q16 -11 32 -2Z" fill="#fff3df" />
          <g className="m-page">
            <path d="M0 -6 Q16 -15 30 -7 L30 -3 Q16 -11 0 -2Z" fill={CREAM} />
          </g>
          {Array.from({ length: Math.min(s, 3) }, (_, i) => (
            <rect key={i} x={40} y={-8 - i * 8} width={22} height={8} rx={2} fill={['#f4735d', '#ffd36e', '#9d86e0'][i]} />
          ))}
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M-6 -20 v-14 h12 v14 l-6 -4z" fill="#f58ba8" />
          <Sparkles pts={[[-30, -30], [36, -46]]} />
        </g>
      )}
    </g>
  ),
  painting: (s) => (
    <g>
      <ellipse cx={0} cy={4} rx={40} ry={6} fill="#8a6b4a" opacity={0.14} />
      <path d="M-22 0 L-6 -80 M22 0 L6 -80 M0 -10 V0" stroke={WOOD_D} strokeWidth={4} strokeLinecap="round" />
      <rect x={-30} y={-84} width={60} height={52} rx={3} fill={s === 4 ? '#c98f5f' : '#fff'} />
      <g>
        <rect x={-26} y={-80} width={52} height={44} fill="#fffdf8" />
        {s >= 1 && <rect x={-26} y={-80} width={52} height={26} fill="#b3e3f6" />}
        {s >= 2 && <path d="M-26 -36 V-50 Q-12 -62 2 -52 Q14 -60 26 -50 V-36Z" fill="#7cc46b" />}
        {s >= 3 && <circle cx={14} cy={-68} r={6} fill="#ffd84a" />}
        {s >= 3 && (
          <g>
            <rect x={-14} y={-52} width={2.4} height={8} fill="#8a5a3c" />
            <circle cx={-13} cy={-56} r={6} fill="#4fae55" />
          </g>
        )}
      </g>
      <rect x={-30} y={-34} width={60} height={4} rx={2} fill={WOOD_D} />
      {s < 4 && (
        <g transform="translate(-40 -50)" className="anim-wiggle" style={{ animationIterationCount: 'infinite', animationDuration: '1.4s' }}>
          <path d="M0 0 l-12 14" stroke={WOOD_D} strokeWidth={3} strokeLinecap="round" />
          <path d="M1 -1 l4 -5" stroke={['#b3e3f6', '#6cb9d8', '#7cc46b', '#ffd84a'][s]} strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M-8 -30 l8 10 l8 -10" fill="#f58ba8" />
          <circle cx={0} cy={-30} r={4} fill="#f4626f" />
          <Sparkles pts={[[-40, -84], [40, -76], [42, -30]]} />
        </g>
      )}
    </g>
  ),
  decorating: (s) => (
    <g>
      <rect x={-60} y={-104} width={120} height={98} rx={12} fill="#f6e7cf" />
      <path d="M-60 -20 h120" stroke="#ecd8b6" strokeWidth={3} />
      <rect x={-48} y={-50} width={96} height={7} rx={3} fill={WOOD} />
      <path d="M-40 -43 l6 10 M40 -43 l-6 10" stroke={WOOD_D} strokeWidth={4} strokeLinecap="round" />
      {s >= 1 && (
        <g transform="translate(-30 -50)">
          <path d="M-7 0 h14 l-2 -12 h-10z" fill="#e08a62" />
          <ellipse cx={-4} cy={-16} rx={6} ry={4} fill="#7cc95b" transform="rotate(-30 -4 -16)" />
          <ellipse cx={5} cy={-19} rx={7} ry={4} fill="#7cc95b" transform="rotate(30 5 -19)" />
        </g>
      )}
      {s >= 2 && (
        <g transform="translate(0 -50)">
          <rect x={-12} y={-26} width={24} height={26} rx={2} fill="#c98f5f" />
          <rect x={-8} y={-22} width={16} height={18} fill="#ffe9f0" />
          <path d="M-4 -12 c-4 -3 -4 -7 -1 -7 c1 0 1 1 1 1 c0 0 0 -1 1 -1 c3 0 3 4 -1 7z" fill="#f58ba8" />
        </g>
      )}
      {s >= 3 && (
        <g transform="translate(30 -50)">
          <rect x={-2} y={-18} width={4} height={18} fill="#9aa59e" />
          <path d="M-10 -18 h20 l-5 -12 h-10z" fill="#ffe08a" />
          {s === 4 && <ellipse cx={0} cy={-10} rx={18} ry={14} fill="#ffe7a0" opacity={0.35} className="anim-glow" />}
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M-50 -80 q25 14 50 0 q25 14 50 0" stroke="#9aa59e" strokeWidth={1.4} fill="none" />
          {[-40, -24, -8, 8, 24, 40].map((x, i) => (
            <path key={x} d={`M${x} ${-76 + (i % 2) * 2} l-5 9 h10z`} fill={['#f58ba8', '#ffd84a', '#7cc46b', '#b3e3f6'][i % 4]} />
          ))}
          <Sparkles pts={[[-44, -20], [46, -30]]} />
        </g>
      )}
      <rect x={-56} y={-8} width={112} height={8} rx={3} fill="#f0e2c8" />
    </g>
  ),
  fishing: (s) => (
    <g>
      <ellipse cx={20} cy={0} rx={58} ry={14} fill="#7fd0f0" />
      <ellipse cx={20} cy={-2} rx={50} ry={10} fill="#a6e0f6" />
      <path d="M-4 -2 h18 M30 4 h14" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" className="w-shimmer" />
      {s < 4 && (
        <g>
          <path d="M-56 -30 Q-10 -90 30 -54" stroke={WOOD_D} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d={`M30 -54 L30 ${s >= 2 ? -4 : -6}`} stroke="#fff" strokeWidth={1} />
          <g className={s >= 2 ? 'anim-wiggle' : 'anim-bob'} style={{ animationIterationCount: 'infinite' }}>
            <circle cx={30} cy={s >= 2 ? -2 : -6} r={4} fill="#f4626f" />
          </g>
          {s >= 2 && <ellipse cx={30} cy={0} rx={12} ry={3} fill="none" stroke="#fff" strokeWidth={1.4} className="anim-ripple" />}
          {s === 3 && (
            <g transform="translate(46 -26) rotate(-30)" className="anim-bob">
              <ellipse cx={0} cy={0} rx={12} ry={6} fill="#ffb347" />
              <path d="M10 0 l8 -6 v12z" fill="#ffb347" />
              <circle cx={-6} cy={-1} r={1.4} fill="#4a3b35" />
            </g>
          )}
        </g>
      )}
      {s === 4 && (
        <g transform="translate(-30 -2)">
          <path d="M-16 -24 h32 l-4 24 h-24z" fill="#9aa59e" />
          <ellipse cx={0} cy={-24} rx={16} ry={4} fill="#7fd0f0" />
          <g transform="translate(0 -32) rotate(-20)">
            <ellipse cx={0} cy={0} rx={12} ry={6} fill="#ffb347" />
            <path d="M10 0 l8 -6 v12z" fill="#ffb347" />
            <circle cx={-6} cy={-1} r={1.4} fill="#4a3b35" />
          </g>
          <Sparkles pts={[[-20, -52], [24, -48]]} />
        </g>
      )}
    </g>
  ),
  knitting: (s) => {
    const len = [0, 18, 34, 50, 62][s];
    return (
      <g>
        <ellipse cx={20} cy={4} rx={44} ry={6} fill="#8a6b4a" opacity={0.12} />
        <circle cx={38} cy={-12} r={14} fill="#9d86e0" />
        <path d="M28 -18 q10 6 20 0 M27 -10 q11 7 22 0" stroke="#b9a6f0" strokeWidth={2} fill="none" />
        {len > 0 && (
          <g>
            <rect x={-30} y={-40} width={24} height={len} rx={5} fill="#f4735d" />
            {Array.from({ length: Math.floor(len / 12) }, (_, i) => (
              <rect key={i} x={-30} y={-36 + i * 12} width={24} height={4} fill="#ffd36e" />
            ))}
            {s === 4 && <path d="M-27 22 v8 M-21 22 v8 M-15 22 v8 M-9 22 v8" stroke="#f4735d" strokeWidth={2.4} strokeLinecap="round" />}
          </g>
        )}
        {s < 4 && (
          <g className="anim-wiggle" style={{ animationIterationCount: 'infinite', animationDuration: '0.9s' }}>
            <path d="M-40 -50 l34 14 M-2 -52 l-30 18" stroke="#c98f5f" strokeWidth={3} strokeLinecap="round" />
          </g>
        )}
        <path d={`M24 -12 Q0 ${-30 + len / 2} -18 ${-40 + len}`} stroke="#9d86e0" strokeWidth={1.6} fill="none" />
        {s === 4 && <Sparkles pts={[[-44, -50], [4, -56]]} />}
      </g>
    );
  },
  studying: (s) => (
    <g>
      <Table />
      <rect x={-30} y={-8} width={52} height={8} rx={2} fill="#fffdf8" />
      <path d="M-30 -8 h52 l-4 -34 h-44z" fill="#fffdf8" />
      <path d="M-30 -8 l-4 -34" stroke="#b3e3f6" strokeWidth={3} />
      {Array.from({ length: [0, 2, 4, 6, 6][s] }, (_, i) => (
        <path key={i} d={`M-26 ${-36 + i * 5} h${i % 2 ? 30 : 38}`} stroke="#9aa5c0" strokeWidth={1.6} strokeLinecap="round" />
      ))}
      {s >= 2 &&
        [0, 1].map((i) => <path key={i} d={`M12 ${-35 + i * 10} l2 2 l4 -5`} stroke="#5aa851" strokeWidth={2} fill="none" strokeLinecap="round" />)}
      {s < 4 && (
        <g className="anim-wiggle" style={{ animationIterationCount: 'infinite', animationDuration: '0.7s' }}>
          <path d="M28 -14 l12 -26" stroke="#ffd36e" strokeWidth={5} strokeLinecap="round" />
          <path d="M28 -14 l-1 4" stroke="#4a3b35" strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
      {s === 4 && (
        <g>
          <path d="M-4 -58 L2 -46 L16 -45 L5 -37 L9 -24 L-4 -31 L-17 -24 L-13 -37 L-24 -45 L-10 -46Z" fill="#ffd84a" />
          <Sparkles pts={[[-36, -56], [30, -60]]} />
        </g>
      )}
      <rect x={40} y={-18} width={10} height={18} rx={3} fill="#b3e3f6" />
    </g>
  ),
};

/** What your companion does alongside each activity (anything else: studies). */
const ACTIVITY_MOOD: Partial<Record<ActivityId, Mood>> = {
  baking: 'cook',
  cooking: 'cook',
  gardening: 'garden',
  building: 'build',
  decorating: 'build',
  painting: 'paint',
  reading: 'read',
};

export function activityStage(progress: number, finished: boolean) {
  if (finished) return 4;
  return Math.max(0, Math.min(3, Math.floor(progress * 4)));
}

/**
 * The focus scene: your own companion on the left, their activity on the right.
 * Drawn inside a viewBox of "-130 -120 260 175".
 */
export function FocusScene({ kind, accessory, activity, stage, mode, running }: { kind: CompanionKind; accessory?: string; activity: ActivityId; stage: number; mode: 'idle' | 'focus' | 'short' | 'long'; running: boolean }) {
  const resting = mode === 'short' || mode === 'long';
  const mood: Mood = resting ? (mode === 'long' ? 'sleep' : 'break') : stage === 4 ? 'cheer' : running ? (ACTIVITY_MOOD[activity] ?? 'focus') : 'idle';
  return (
    <g>
      <RoomBackdrop resting={mode === 'long'} />
      {/* floor */}
      <ellipse cx={0} cy={46} rx={130} ry={16} fill="#f3e6cc" />
      <g transform="translate(-50 40) scale(2.9)">
        <ellipse cx={0} cy={1} rx={15} ry={3.4} fill="#8a6b4a" opacity={0.14} />
        <g className={stage === 4 ? 'anim-hop' : undefined}>
          <Companion kind={kind} mood={mood} accessory={accessory} />
        </g>
      </g>
      {resting ? (
        mode === 'short' ? (
          <g transform="translate(52 6)">
            <Table w={80} />
            <rect x={-12} y={-20} width={20} height={20} rx={5} fill="#f4735d" />
            <path d="M8 -15 a6 6 0 0 1 0 11" stroke="#f4735d" strokeWidth={3.4} fill="none" />
            <ellipse cx={-2} cy={-20} rx={9} ry={2.6} fill="#8a5a3c" />
            <Steam x={-2} y={-26} />
            <circle cx={20} cy={-4} r={7} fill="#d9a46c" />
            {[[-2, -2], [2, 2], [-1, 3]].map(([a, b], i) => (
              <circle key={i} cx={20 + a} cy={-4 + b} r={1.2} fill="#6b4a33" />
            ))}
          </g>
        ) : (
          <g transform="translate(-58 40)">
            <ellipse cx={30} cy={-2} rx={24} ry={8} fill="#fff" />
            <path d="M-50 4 q50 -30 100 0z" fill="#b3e3f6" opacity={0.85} />
            <g transform="translate(40 -90)">
              {['z', 'z', 'Z'].map((t, i) => (
                <text key={i} x={i * 12} y={-i * 12} fontSize={14 + i * 4} fontWeight={800} fill="#9d86e0" className="anim-zzz" style={{ animationDelay: `${i * 0.6}s` }}>
                  {t}
                </text>
              ))}
            </g>
          </g>
        )
      ) : (
        <g transform="translate(58 14) scale(1.12)">{ART[activity](stage)}</g>
      )}
    </g>
  );
}

/** Quiet room behind the companion: a window onto the real sky, a shelf and a hanging plant. */
function RoomBackdrop({ resting }: { resting: boolean }) {
  const h = new Date().getHours();
  const night = h >= 20 || h < 6;
  const dusk = !night && (h >= 17 || h < 8);
  const sky = night ? ['#2e3a74', '#56649e'] : dusk ? ['#f7b98a', '#fde2b8'] : ['#9fd8f2', '#d9f1fb'];
  const ink = '#8a6b4a';
  return (
    <g aria-hidden>
      <defs>
        <linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
        <clipPath id="fs-glass">
          <rect x={-34} y={-92} width={68} height={56} rx={10} />
        </clipPath>
      </defs>
      {/* wall wash + skirting line */}
      <ellipse cx={0} cy={-30} rx={150} ry={90} fill="#fbf0dc" opacity={0.7} />
      {/* window */}
      <rect x={-39} y={-97} width={78} height={66} rx={14} fill="#f1dfbf" />
      <g clipPath="url(#fs-glass)">
        <rect x={-34} y={-92} width={68} height={56} fill="url(#fs-sky)" />
        {night ? (
          <>
            <circle cx={16} cy={-76} r={7} fill="#fff6d6" />
            <circle cx={19} cy={-78} r={6} fill={sky[0]} />
            {[[-22, -80], [-8, -70], [-18, -56], [4, -84], [24, -54]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={1.1} fill="#fff" className="anim-twinkle" style={{ animationDelay: `${i * 0.7}s` }} />
            ))}
          </>
        ) : (
          <>
            <circle cx={18} cy={-76} r={8} fill={dusk ? '#ffd27a' : '#fff4b8'} />
            <g className="w-cloud" style={{ animationDuration: '26s' }}>
              <path d="M-40 -58 q4 -9 13 -6 q4 -8 13 -3 q8 -2 9 6 q5 1 4 6 h-40 q-3 -2 1 -3z" fill="#fff" opacity={0.95} />
            </g>
          </>
        )}
        {/* far hills */}
        <path d="M-40 -40 q20 -12 40 -6 q22 -10 42 2 v12 h-82z" fill={night ? '#3b5a55' : '#a6d98e'} />
      </g>
      <path d="M0 -92 V-36 M-34 -64 H34" stroke="#f1dfbf" strokeWidth={4} />
      <rect x={-44} y={-34} width={88} height={6} rx={3} fill="#e6cfa6" />
      {resting && <path d="M-36 -92 q8 30 -2 56 h-6 v-56z M36 -92 q-8 30 2 56 h6 v-56z" fill="#c9b8ef" opacity={0.9} />}
      {/* little shelf with a pot, right */}
      <rect x={70} y={-66} width={44} height={4} rx={2} fill="#d9b88a" />
      <path d="M78 -66 h12 l-2 -10 h-8z" fill="#f4a27a" />
      <path d="M84 -76 q-6 -10 -1 -16 q4 6 1 16 M84 -76 q7 -8 12 -6 q-3 6 -12 6" fill="#7cc46b" />
      <rect x={96} y={-80} width={6} height={14} rx={1.5} fill="#b3e3f6" />
      <rect x={103} y={-78} width={6} height={12} rx={1.5} fill="#f9bdd1" />
      {/* hanging plant, left */}
      <path d="M-96 -106 V-70" stroke={ink} strokeOpacity={0.35} strokeWidth={1.2} />
      <g className="anim-sway" style={{ animationDuration: '6s' }}>
        <path d="M-106 -70 h20 l-3 10 h-14z" fill="#f2c27a" />
        <path d="M-102 -60 q-4 10 -2 20 M-96 -60 q0 12 2 22 M-90 -60 q4 8 2 16" stroke="#57ad82" strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <circle cx={-104} cy={-42} r={2.4} fill="#7cc46b" />
        <circle cx={-94} cy={-38} r={2.4} fill="#7cc46b" />
        <circle cx={-88} cy={-44} r={2.2} fill="#7cc46b" />
      </g>
    </g>
  );
}

/** Small picker icon: the activity's finished piece. */
export function ActivityIcon({ id, size = 40 }: { id: ActivityId; size?: number }) {
  return (
    <svg viewBox="-60 -95 120 120" width={size} height={size} aria-hidden>
      {ART[id](4)}
    </svg>
  );
}
