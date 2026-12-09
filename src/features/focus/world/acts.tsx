/**
 * The nine little films, drawn in the landing's ink language.
 *
 * Every piece is plain SVG in the landing's 1600 × 900 world, with flat fills
 * from the landing palette; the `lw-ink` pass on the <Stage> gives every shape
 * its comic contour, so nothing here draws an outline by hand. Shapes that
 * should stay soft (shadows, wet soil, glows) carry an `opacity` attribute,
 * which the ink pass skips.
 *
 * Each piece reads the session progress `p` (0 → 1) and shows the stage of the
 * work that matches it: seeds become flowers, vegetables become soup, a blank
 * canvas becomes a landscape. New parts spring in (`Pop`), growing parts scale
 * on a spring (`Grow`). Origin of every piece is its footing on the ground.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Butterfly, Coin, PAL, Sparkle } from '@/pages/public/landing/art';
import type { SceneActivity } from '@/features/focus/scene/activities';
import type { Mood } from '@/assets/characters';

export type WorldMode = 'idle' | 'focus' | 'paused' | 'short' | 'long' | 'done';
export interface ActProps {
  p: number;
  done: boolean;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

/** A part that springs into the picture once `on` turns true (and stays). */
export function Pop({ on, delay = 0, origin = '50% 100%', children }: { on: boolean; delay?: number; origin?: string; children: ReactNode }) {
  return (
    <g className="fw-pop" data-on={on} style={{ transformOrigin: origin, transitionDelay: on ? `${delay}s` : '0s' } as CSSProperties}>
      {children}
    </g>
  );
}

/** A part that grows from its base (scale on a soft spring). */
function Grow({ k, axis = 'y', children }: { k: number; axis?: 'y' | 'both'; children: ReactNode }) {
  const s = Math.max(0.001, k);
  return (
    <g className="fw-grow" style={{ transform: axis === 'y' ? `scale(1, ${s})` : `scale(${s})` }}>
      {children}
    </g>
  );
}

const shadow = (rx: number, cx = 0) => <ellipse cx={cx} cy={4} rx={rx} ry={rx * 0.12} fill="#1d3a20" opacity={0.16} />;

/* ═════════════════════════ gardening ═════════════════════════ */

const SPOTS = [-104, -52, 0, 52, 104];
const BLOOMS: Array<{ kind: 'daisy' | 'tulip' | 'puff' | 'bell'; c: string; h: number }> = [
  { kind: 'tulip', c: PAL.coral, h: 92 },
  { kind: 'daisy', c: PAL.pink, h: 70 },
  { kind: 'puff', c: PAL.lavender, h: 58 },
  { kind: 'daisy', c: '#fff', h: 74 },
  { kind: 'tulip', c: PAL.gold, h: 96 },
];

function Garden({ p, done }: ActProps) {
  const tilled = p > 0.02 || done;
  return (
    <g>
      {shadow(178)}
      {/* raised bed */}
      <path d="M-166 0 V-40 H166 V0 Z" fill={PAL.wood} />
      <path d="M-166 -40 H166 V-30 H-166 Z" fill={PAL.woodLight} />
      <path d="M-60 -28 V0 M60 -28 V0" stroke={PAL.woodDeep} strokeWidth={4} opacity={0.35} />
      {/* soil: rough clods, then raked into rows */}
      <path d="M-156 -40 C-120 -58 -60 -62 0 -60 C60 -62 120 -58 156 -40 Z" fill="#9a6440" />
      <g className="fw-fade" style={{ opacity: tilled ? 0 : 1 }}>
        {[-120, -70, -20, 40, 96, 130].map((x, i) => (
          <circle key={x} cx={x} cy={-50 - (i % 2) * 4} r={7 + (i % 3) * 2} fill="#b07a52" />
        ))}
      </g>
      <g className="fw-fade" style={{ opacity: tilled ? 0.55 : 0 }}>
        <path d="M-132 -47 Q0 -60 132 -47 M-110 -53 Q0 -64 110 -53" stroke="#6f4528" strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
      {SPOTS.map((x, i) => {
        const seed = p > 0.09 + i * 0.022 || done;
        const wet = p > 0.21 + i * 0.022 || done;
        const g = done ? 1 : span(p, 0.33 + i * 0.025, 0.8 + i * 0.02);
        const b = BLOOMS[i];
        const bloom = done || p > 0.93;
        return (
          <g key={x} transform={`translate(${x} ${-56 - Math.abs(x) * 0.05})`}>
            <g className="fw-fade" style={{ opacity: wet ? 1 : 0 }}>
              <ellipse cx={0} cy={2} rx={20} ry={5} fill="#5d3820" opacity={0.45} />
            </g>
            <Pop on={seed && g < 0.05}>
              <ellipse cx={0} cy={-2} rx={4.5} ry={3.4} fill="#6b4a2e" />
            </Pop>
            {/* stem draws up from the soil, leaves unfurl, then the bud and flower */}
            <Pop on={g > 0}>
              <Grow k={g}>
                <path d={`M-2 0 C-4 ${-b.h * 0.4} 3 ${-b.h * 0.7} 0 ${-b.h} L4 ${-b.h} C7 ${-b.h * 0.7} 0 ${-b.h * 0.4} 2 0 Z`} fill="#3f9e3a" />
              </Grow>
            </Pop>
            <g transform={`translate(0 ${-b.h * 0.32 * Math.max(0.2, g)})`}>
              <Pop on={g > 0.18} origin="100% 100%">
                <path d="M0 0 C-10 -2 -18 -10 -20 -18 C-8 -16 -2 -10 0 0 Z" fill="#5cbf4a" />
              </Pop>
            </g>
            <g transform={`translate(0 ${-b.h * 0.55 * Math.max(0.2, g)})`}>
              <Pop on={g > 0.42} origin="0% 100%">
                <path d="M2 0 C12 -2 20 -10 22 -18 C10 -16 4 -10 2 0 Z" fill="#6fcf55" />
              </Pop>
            </g>
            <g transform={`translate(2 ${-b.h * g})`}>
              <Pop on={g > 0.78 && !bloom} origin="50% 100%">
                <path d="M0 2 C-7 -2 -6 -12 0 -18 C6 -12 7 -2 0 2 Z" fill={b.c === '#fff' ? '#e9f2d8' : b.c} />
              </Pop>
              <Pop on={bloom} delay={i * 0.12} origin="50% 50%">
                <g transform="translate(0 -6) scale(2)">
                  <FlowerHead kind={b.kind} c={b.c} />
                </g>
              </Pop>
            </g>
          </g>
        );
      })}
      {/* seed packet and a little sign */}
      <g transform="translate(196 0) rotate(6)">
        <path d="M-16 0 V-46 H16 V0 Z" fill="#fff8ec" />
        <path d="M-16 -46 H16 V-38 H-16 Z" fill={PAL.coral} />
        <circle cx={0} cy={-22} r={8} fill={PAL.pink} />
        <circle cx={0} cy={-22} r={3.2} fill={PAL.gold} />
      </g>
      {done && (
        <>
          <Butterfly x={-60} y={-150} color={PAL.gold} s={1.4} />
          <Butterfly x={80} y={-170} color={PAL.pink} path="b" delay={2} s={1.2} />
        </>
      )}
    </g>
  );
}

function FlowerHead({ kind, c }: { kind: 'daisy' | 'tulip' | 'puff' | 'bell'; c: string }) {
  if (kind === 'tulip') return <path d="M-8 -2 C-10 -12 -6 -18 -4 -16 L0 -10 L4 -16 C6 -18 10 -12 8 -2 Q0 4 -8 -2z" fill={c} />;
  if (kind === 'bell') return <path d="M-7 2 C-8 -10 8 -10 7 2 L4 0 L1 3 L-2 0 Z" fill={c} />;
  if (kind === 'puff')
    return (
      <>
        <circle r={8} fill={c} />
        <circle cx={-2.5} cy={-2.5} r={3.4} fill="#fff" opacity={0.45} />
      </>
    );
  return (
    <>
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <ellipse key={r} cx={0} cy={-7} rx={4.6} ry={7.5} fill={c} transform={`rotate(${r})`} />
      ))}
      <circle r={4.6} fill={PAL.gold} />
    </>
  );
}

/* ═════════════════════════ cooking ═════════════════════════ */

const VEG = [
  { c: '#ff8a3d', top: '#5cbf4a', shape: 'carrot' },
  { c: PAL.coral, top: '#3f9e3a', shape: 'tomato' },
  { c: '#c9e88a', top: '#5cbf4a', shape: 'leek' },
  { c: '#f2dcc0', top: '#b9784c', shape: 'mushroom' },
] as const;

function Table({ w = 360, h = 112, children }: { w?: number; h?: number; children?: ReactNode }) {
  return (
    <g>
      {shadow(w * 0.52)}
      <rect x={-w / 2 + 18} y={-h + 14} width={12} height={h - 14} rx={4} fill={PAL.woodDeep} />
      <rect x={w / 2 - 30} y={-h + 14} width={12} height={h - 14} rx={4} fill={PAL.woodDeep} />
      <rect x={-w / 2} y={-h} width={w} height={20} rx={8} fill={PAL.wood} />
      <rect x={-w / 2} y={-h} width={w} height={7} rx={3.5} fill={PAL.woodLight} />
      <g transform={`translate(0 ${-h})`}>{children}</g>
    </g>
  );
}

function Cooking({ p, done }: ActProps) {
  const boil = done || p > 0.42;
  const soup = done ? 1 : span(p, 0.3, 0.86);
  return (
    <Table>
      {/* cutting board with vegetables: whole → sliced → into the pot */}
      <g transform="translate(-92 0)">
        <rect x={-74} y={-10} width={148} height={12} rx={6} fill="#e8c98c" />
        {VEG.map((v, i) => {
          const cut = done || p > 0.07 + i * 0.055;
          const gone = done || p > 0.31 + i * 0.03;
          const x = -48 + i * 32;
          return (
            <g key={i} transform={`translate(${x} -10)`}>
              <Pop on={!cut}>
                <VegWhole v={v} />
              </Pop>
              <Pop on={cut && !gone} delay={0.05}>
                {[-8, 0, 8].map((dx) => (
                  <ellipse key={dx} cx={dx} cy={-5} rx={5} ry={4} fill={v.c} />
                ))}
              </Pop>
            </g>
          );
        })}
        {/* knife resting on the board */}
        <g transform="translate(58 -14) rotate(-8)">
          <path d="M-30 0 H6 C10 0 12 -4 10 -8 L-30 -6 Z" fill="#dfe8ee" />
          <rect x={6} y={-6} width={24} height={7} rx={3.5} fill={PAL.woodDeep} />
        </g>
      </g>
      {/* little stove and the soup pot */}
      <g transform="translate(96 0)">
        <rect x={-58} y={-18} width={116} height={18} rx={6} fill="#5f7078" />
        <g className="fw-fade" style={{ opacity: boil ? 1 : 0.25 }}>
          {[-24, 0, 24].map((x, i) => (
            <path key={x} className="fw-flicker" style={{ animationDelay: `${-i * 0.3}s` }} d={`M${x} -18 c-6 -6 -2 -14 0 -18 c2 4 6 12 0 18z`} fill="#ffb03a" />
          ))}
        </g>
        <g transform="translate(0 -26)">
          <path d="M-62 -78 H62 L56 -6 C54 2 46 6 38 6 H-38 C-46 6 -54 2 -56 -6 Z" fill={PAL.coral} />
          <path d="M-62 -78 H62 V-66 H-62 Z" fill="#ff8f84" />
          <rect x={-80} y={-70} width={20} height={9} rx={4.5} fill="#e0574b" />
          <rect x={60} y={-70} width={20} height={9} rx={4.5} fill="#e0574b" />
          {/* soup: pale broth to rich orange */}
          <ellipse cx={0} cy={-78} rx={58} ry={9} fill={mix('#f2e2b8', '#f29a4a', soup)} />
          {boil &&
            [-30, -6, 20, 36].map((x, i) => (
              <circle key={x} className="fw-bubble" style={{ animationDelay: `${-i * 0.55}s` }} cx={x} cy={-80} r={4 + (i % 2) * 2} fill="#ffd29a" />
            ))}
          {(boil || done) &&
            [0, 1.1, 2.2].map((d, i) => (
              <path key={i} d={`M${-22 + i * 22} -96 c-8 -12 8 -20 0 -34`} stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.85} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
            ))}
        </g>
      </g>
      {/* done: a bowl of soup and a crusty roll */}
      <g transform="translate(-60 0)">
        <Pop on={done} delay={0.3}>
          <path d="M-40 -34 H40 C38 -10 24 0 0 0 C-24 0 -38 -10 -40 -34 Z" fill="#fff8ec" />
          <ellipse cx={0} cy={-34} rx={40} ry={7} fill="#f29a4a" />
          <circle cx={-12} cy={-35} r={4} fill="#5cbf4a" />
          <circle cx={10} cy={-33} r={3.4} fill="#ff8a3d" />
          {[0, 1.3].map((d, i) => (
            <path key={i} d={`M${-8 + i * 16} -46 c-6 -10 6 -16 0 -28`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.85} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
          ))}
        </Pop>
      </g>
    </Table>
  );
}

function VegWhole({ v }: { v: (typeof VEG)[number] }) {
  if (v.shape === 'carrot')
    return (
      <g transform="rotate(-70)">
        <path d="M0 -6 C14 -6 30 -2 34 0 C30 2 14 6 0 6 C-4 4 -4 -4 0 -6Z" fill={v.c} />
        <path d="M-2 0 C-10 -8 -14 -6 -16 -10 C-10 -10 -6 -6 -2 0Z M-2 0 C-10 6 -14 4 -16 8 C-10 8 -6 4 -2 0Z" fill={v.top} />
      </g>
    );
  if (v.shape === 'tomato')
    return (
      <g>
        <circle cx={0} cy={-11} r={11} fill={v.c} />
        <path d="M-6 -21 L0 -18 L6 -21 L2 -23 Z" fill={v.top} />
        <circle cx={-4} cy={-14} r={3} fill="#fff" opacity={0.5} />
      </g>
    );
  if (v.shape === 'leek')
    return (
      <g>
        <rect x={-5} y={-34} width={10} height={34} rx={5} fill="#f6f9ec" />
        <path d="M-5 -30 C-12 -44 -10 -52 -6 -54 C-4 -46 0 -40 0 -30Z M5 -30 C12 -44 10 -52 6 -54 C4 -46 0 -40 0 -30Z" fill={v.top} />
      </g>
    );
  return (
    <g>
      <rect x={-4} y={-12} width={8} height={12} rx={3} fill="#fff8ec" />
      <path d="M-13 -10 C-13 -24 13 -24 13 -10 Z" fill={v.top} />
    </g>
  );
}

/** Lerp two hex colours. */
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

/* ═════════════════════════ studying ═════════════════════════ */

function Studying({ p, done }: ActProps) {
  const pages = done ? 6 : Math.floor(p * 6.5);
  return (
    <Table w={340}>
      {/* lamp */}
      <g transform="translate(118 0)">
        <path d="M-20 0 h40 l-6 -8 h-28z" fill="#6c8f7c" />
        <path d="M0 -8 L10 -80 L-22 -108" stroke="#6c8f7c" strokeWidth={7} fill="none" strokeLinecap="round" />
        <path d="M-50 -122 l46 10 -12 32 -50 -8z" fill={PAL.gold} />
        <path d="M-58 -94 L-120 0 H10 Z" fill="#fff1a8" opacity={0.22} />
      </g>
      {/* finished pages stack up, one per eighth of the session */}
      <g transform="translate(-104 0)">
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={`translate(${(i % 2) * 4 - 2} ${-4 - i * 6}) rotate(${(i % 3) - 1})`}>
            <Pop on={i < pages} origin="50% 50%">
              <rect x={-42} y={-6} width={84} height={7} rx={2} fill={i % 2 ? '#fffaf0' : '#fff3da'} />
            </Pop>
          </g>
        ))}
        <g transform={`translate(0 ${-14 - pages * 6})`}>
          <Pop on={done} delay={0.4} origin="50% 50%">
            <Sparkle x={0} y={-8} s={1.6} color={PAL.gold} className="lw-twinkle" />
          </Pop>
        </g>
      </g>
      {/* open notebook where the writing happens */}
      <g transform="translate(-4 -4)">
        <path d="M-56 0 L52 0 L60 -14 L-48 -14 Z" fill="#fffaf0" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${-40 + i * 2} ${-3 - i * 2.8} h${Math.round(70 * clamp(p * 6.5 - pages - i * 0.2 + 0.4))}`} stroke="#7fa6c7" strokeWidth={1.8} />
        ))}
      </g>
      {/* mug */}
      <g transform="translate(60 0)">
        <path d="M-14 0 V-30 H14 V0 Z" fill="#fff" />
        <path d="M14 -24 a9 9 0 0 1 0 16" stroke="#fff" strokeWidth={5} fill="none" />
        <rect x={-14} y={-30} width={28} height={6} fill="#ffd6e2" />
        {[0, 1.1].map((d, i) => (
          <path key={i} d={`M${-4 + i * 8} -36 c-5 -8 5 -12 0 -20`} stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.85} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
        ))}
      </g>
    </Table>
  );
}

/* ═════════════════════════ reading ═════════════════════════ */

const SPINES = ['#5ab4f0', PAL.coral, PAL.lavender, '#7cc46b', PAL.gold];
function Reading({ p, done }: ActProps) {
  const read = done ? 5 : Math.floor(p * 5.4);
  return (
    <g>
      {/* picnic blanket */}
      {shadow(170)}
      <path d="M-170 0 L-140 -28 H150 L176 0 Z" fill="#ff9cc2" />
      {[-110, -50, 10, 70, 130].map((x) => (
        <path key={x} d={`M${x} 0 L${x + 14} -28 H${x + 34} L${x + 22} 0 Z`} fill="#fff8ec" />
      ))}
      {/* books finished so far, stacked beside you */}
      <g transform="translate(100 -14)">
        {SPINES.map((c, i) => (
          <g key={i} transform={`translate(${(i % 2) * 6 - 3} ${-i * 16}) rotate(${((i * 37) % 7) - 3})`}>
            <Pop on={i < read} origin="50% 100%">
              <rect x={-38} y={-16} width={76} height={16} rx={3} fill={c} />
              <rect x={-30} y={-12} width={8} height={8} rx={1.5} fill="#fff8ec" opacity={0.75} />
            </Pop>
          </g>
        ))}
      </g>
      {/* tea and an apple */}
      <g transform="translate(-110 -12)">
        <path d="M-12 0 V-22 H12 V0 Z" fill="#fff" />
        <rect x={-12} y={-22} width={24} height={5} fill="#b9e3f7" />
        <circle cx={34} cy={-9} r={9} fill={PAL.coral} />
        <path d="M34 -18 q2 -6 6 -6" stroke="#3f9e3a" strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
      {done && <Sparkle x={100} y={-110} s={1.8} color={PAL.gold} className="lw-twinkle" />}
    </g>
  );
}

/* ═════════════════════════ baking ═════════════════════════ */

function Baking({ p, done }: ActProps) {
  const inOven = !done && p > 0.3;
  const rise = done ? 1 : span(p, 0.34, 0.84);
  const mixing = !done && p <= 0.3;
  return (
    <g>
      {/* brick oven */}
      <g transform="translate(110 0)">
        {shadow(110)}
        <path d="M-100 0 V-90 C-100 -170 100 -170 100 -90 V0 Z" fill="#e98a5a" />
        <path d="M-100 -90 C-100 -170 100 -170 100 -90 C80 -150 -80 -150 -100 -90 Z" fill="#f2a273" />
        {[[-70, -40], [-30, -20], [20, -46], [60, -24], [-50, -100], [40, -110]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width={26} height={11} rx={3} fill="#d97648" />
        ))}
        <path d="M-50 -10 V-56 C-50 -96 50 -96 50 -56 V-10 Z" fill="#3a2b28" />
        <g className="fw-fade" style={{ opacity: inOven ? 1 : 0.15 }}>
          <path d="M-50 -10 V-56 C-50 -96 50 -96 50 -56 V-10 Z" fill="#ff9a3a" opacity={0.5} />
          {[-24, 0, 22].map((x, i) => (
            <path key={x} className="fw-flicker" style={{ animationDelay: `${-i * 0.3}s` }} d={`M${x} -10 c-8 -8 -2 -18 0 -24 c2 6 8 16 0 24z`} fill="#ffc93c" />
          ))}
        </g>
        {/* the cake rising behind the oven mouth */}
        <Pop on={inOven}>
          <g transform="translate(0 -12)">
            <rect x={-26} y={-8} width={52} height={8} rx={2} fill="#9aa8ae" />
            <g transform="translate(0 -8)">
              <Grow k={0.25 + rise * 0.75}>
                <path d="M-24 0 V-28 C-24 -40 24 -40 24 -28 V0 Z" fill="#f6cf8a" />
              </Grow>
            </g>
          </g>
        </Pop>
        <rect x={-14} y={-210} width={28} height={50} rx={4} fill="#c96a46" />
        <g transform="translate(0 -214)">
          {[0, 1.4].map((d, i) => (
            <path key={i} d={`M${-4 + i * 8} 0 c-8 -12 8 -18 0 -32`} stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.75} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
          ))}
        </g>
      </g>
      {/* the baking table: flour, eggs and a rolling pin around the mixing bowl, later the cake */}
      <g transform="translate(-130 0)">
        <Table w={230} h={88}>
          {/* a tea towel hanging over the front edge */}
          <path d="M-96 0 H-58 V26 Q-77 32 -96 26 Z" fill="#f5e6c8" />
          <path d="M-96 8 H-58 M-96 16 H-58" stroke={PAL.coral} strokeWidth={2.5} opacity={0.7} />
          {/* flour sack */}
          <g transform="translate(-84 0)">
            <path d="M-18 0 C-22 -18 -18 -40 -10 -46 L10 -46 C18 -40 22 -18 18 0 Z" fill="#f3ead8" />
            <path d="M-12 -46 Q0 -54 12 -46 L8 -40 Q0 -44 -8 -40 Z" fill="#e2d3b6" />
            <path d="M-8 -22 h16" stroke="#c9b38a" strokeWidth={3} strokeLinecap="round" />
            <ellipse cx={14} cy={-2} rx={9} ry={3} fill="#fffaf0" />
          </g>
          <Pop on={!done}>
            <g>
              {/* two eggs and a rolling pin */}
              <ellipse cx={62} cy={-7} rx={6} ry={7.5} fill="#fff5e4" />
              <ellipse cx={75} cy={-6} rx={5.5} ry={7} fill="#f6dfc0" />
              <g transform="translate(70 -4) rotate(-6)">
                <rect x={-34} y={-5} width={68} height={10} rx={5} fill="#e8c493" />
                <rect x={-46} y={-3} width={14} height={6} rx={3} fill={PAL.woodDeep} />
                <rect x={32} y={-3} width={14} height={6} rx={3} fill={PAL.woodDeep} />
              </g>
              {/* the bowl: batter swirling, a balloon whisk working in it */}
              <g transform="translate(-6 0)">
                <path d="M-44 -38 H44 C42 -12 26 0 0 0 C-26 0 -42 -12 -44 -38 Z" fill="#b9e3f7" />
                <path d="M-36 -26 C-24 -10 24 -10 36 -26" stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.55} />
                <ellipse cx={0} cy={-38} rx={44} ry={8} fill="#9fd2ea" />
                <ellipse cx={0} cy={-37} rx={38} ry={6} fill={p > 0.3 ? '#efe6dc' : '#f6e2b3'} />
                <path className={mixing ? 'fw-whisk' : undefined} d="M-18 -37 q10 -5 20 0 q8 4 14 -1" stroke="#e7c98d" strokeWidth={2.4} fill="none" strokeLinecap="round" />
                <g className={mixing ? 'fw-whisk' : undefined}>
                  {/* handle */}
                  <path d="M10 -44 L30 -96" stroke="#c98f5a" strokeWidth={6} strokeLinecap="round" />
                  {/* wire loops meeting at the handle */}
                  {[-7, 0, 7].map((o) => (
                    <path key={o} d={`M10 -44 C${2 + o} -40 ${o - 2} -30 ${2 + o * 0.4} -28 C${8 + o * 0.6} -27 ${14 + o} -36 10 -44`} stroke="#9fb0b8" strokeWidth={2} fill="none" />
                  ))}
                </g>
                {mixing && [0, 1].map((i) => <circle key={i} className="fw-bubble" style={{ animationDelay: `${-i * 0.7}s` }} cx={-14 + i * 22} cy={-46} r={2.2} fill="#fffaf0" />)}
              </g>
            </g>
          </Pop>
          <Pop on={done} delay={0.3}>
            <g>
              <rect x={-36} y={-8} width={72} height={8} rx={4} fill="#fff8ec" />
              <path d="M-30 -8 V-44 H30 V-8 Z" fill="#f6cf8a" />
              <path d="M-30 -44 H30 V-34 C24 -28 20 -36 14 -30 C8 -24 4 -34 -2 -28 C-8 -22 -14 -32 -20 -28 C-26 -24 -28 -32 -30 -30 Z" fill="#fff" />
              <path d="M-30 -26 H30 V-20 H-30 Z" fill={PAL.pink} />
              <circle cx={0} cy={-50} r={7} fill={PAL.coral} />
              <path d="M0 -57 l3 -5" stroke="#3f9e3a" strokeWidth={3} strokeLinecap="round" />
            </g>
          </Pop>
        </Table>
      </g>
    </g>
  );
}

/* ═════════════════════════ painting ═════════════════════════ */

function Painting({ p, done }: ActProps) {
  const at = (t: number) => done || p > t;
  return (
    <g transform="translate(30 0)">
      {shadow(80)}
      {/* easel */}
      <path d="M-54 0 L-14 -230 H-2 L-40 0 Z M54 0 L14 -230 H2 L40 0 Z" fill={PAL.wood} />
      <path d="M-6 -150 H6 L10 0 H-2 Z" fill={PAL.woodDeep} />
      <rect x={-78} y={-82} width={156} height={10} rx={4} fill={PAL.woodLight} />
      {/* canvas, painted layer by layer */}
      <g transform="translate(0 -84)">
        <rect x={-74} y={-128} width={148} height={124} rx={3} fill="#fffdf6" />
        <svg x={-70} y={-124} width={140} height={116} viewBox="0 0 140 116" overflow="hidden">
          <g className="fw-fade" style={{ opacity: at(0.06) ? 1 : 0 }}>
            <rect width={140} height={116} fill="#9fdcf7" opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.42) ? 1 : 0 }}>
            <circle cx={104} cy={30} r={14} fill={PAL.gold} opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.2) ? 1 : 0 }}>
            <path d="M0 74 C30 54 60 62 80 70 C100 60 124 56 140 64 V116 H0 Z" fill={PAL.farHill} opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.32) ? 1 : 0 }}>
            <path d="M0 92 C40 76 90 80 140 90 V116 H0 Z" fill={PAL.nearHill} opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.55) ? 1 : 0 }}>
            <circle cx={34} cy={66} r={12} fill="#45a63c" opacity={0.95} />
            <rect x={32} y={72} width={4} height={12} fill={PAL.trunk} opacity={0.95} />
            <circle cx={58} cy={62} r={9} fill="#45a63c" opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.7) ? 1 : 0 }}>
            <path d="M88 84 V70 L98 62 L108 70 V84 Z" fill="#fff8ec" opacity={0.95} />
            <path d="M86 71 L98 60 L110 71 Z" fill={PAL.coral} opacity={0.95} />
          </g>
          <g className="fw-fade" style={{ opacity: at(0.84) ? 1 : 0 }}>
            {[14, 44, 76, 120].map((x, i) => (
              <circle key={x} cx={x} cy={102 - (i % 2) * 4} r={3.4} fill={[PAL.pink, PAL.gold, '#fff', PAL.lavender][i]} opacity={0.95} />
            ))}
            <path d="M16 30 q4 -4 8 0 q4 -4 8 0" stroke="#35505c" strokeWidth={1.6} fill="none" opacity={0.9} />
          </g>
        </svg>
      </g>
      {/* palette on the ground with paint pots */}
      <g transform="translate(110 -2)">
        <path d="M-30 0 C-40 -16 -20 -28 4 -26 C26 -24 34 -10 22 -2 C14 4 0 -6 -6 0 Z" fill="#e8c98c" />
        {[PAL.coral, PAL.gold, '#5ab4f0', '#5cbf4a'].map((c, i) => (
          <circle key={c} cx={-16 + i * 11} cy={-14 + (i % 2) * 5} r={4.4} fill={c} />
        ))}
      </g>
      {done && (
        <g transform="translate(0 -230)">
          <Sparkle x={-90} y={0} s={1.5} color={PAL.gold} className="lw-twinkle" />
          <Sparkle x={92} y={30} s={1.1} color="#fff" className="lw-twinkle" style={{ animationDelay: '-1s' }} />
        </g>
      )}
    </g>
  );
}

/* ═════════════════════════ building ═════════════════════════ */

function Building({ p, done }: ActProps) {
  const at = (t: number) => done || p > t;
  return (
    <g transform="translate(40 0)">
      {shadow(110)}
      {/* plank pile shrinks as the birdhouse grows */}
      <g transform="translate(-100 0)">
        {[0, 1, 2, 3].map((i) => (
          <Pop key={i} on={!at(0.12 + i * 0.16)}>
            <rect x={-38 + (i % 2) * 4} y={-12 - i * 11} width={76} height={11} rx={3} fill={i % 2 ? PAL.woodLight : PAL.wood} />
          </Pop>
        ))}
      </g>
      {/* post */}
      <Pop on={at(0.02)}>
        <rect x={-8} y={-150} width={16} height={150} rx={4} fill={PAL.woodDeep} />
      </Pop>
      <g transform="translate(0 -150)">
        <Pop on={at(0.14)}>
          <rect x={-44} y={-10} width={88} height={12} rx={3} fill={PAL.wood} />
        </Pop>
        <Pop on={at(0.3)} delay={0.05}>
          <path d="M-36 -10 V-82 H36 V-10 Z" fill="#7fc8f0" />
          <path d="M-36 -10 V-82 H-26 V-10 Z" fill="#a9dcf6" />
        </Pop>
        <Pop on={at(0.5)} origin="50% 100%">
          <path d="M-52 -76 L0 -126 L52 -76 L44 -70 L0 -112 L-44 -70 Z" fill={PAL.coral} />
          <path d="M-44 -70 L0 -112 L44 -70 Z" fill="#7fc8f0" />
        </Pop>
        <Pop on={at(0.66)} origin="50% 50%">
          <circle cx={0} cy={-50} r={12} fill="#3a2b28" />
          <rect x={-14} y={-28} width={28} height={5} rx={2.5} fill={PAL.wood} />
        </Pop>
        <Pop on={at(0.82)} origin="0% 100%">
          <path d="M30 -112 V-146" stroke={PAL.woodDeep} strokeWidth={3} />
          <path d="M30 -146 L52 -140 L30 -132 Z" fill={PAL.gold} />
        </Pop>
        {/* the first guest */}
        <g transform="translate(-6 -34)">
          <Pop on={done} delay={0.8} origin="50% 100%">
            <g className="lw-hop">
              <ellipse cx={0} cy={-8} rx={11} ry={9} fill={PAL.gold} />
              <circle cx={-4} cy={-15} r={7} fill={PAL.gold} />
              <path d="M-11 -15 l-5 1.5 5 1.5z" fill="#f0a92a" />
              <circle cx={-6} cy={-16} r={1.4} fill="#1d2a24" />
            </g>
          </Pop>
        </g>
      </g>
      {/* hammer and nails */}
      <g transform="translate(90 -4) rotate(-12)">
        <rect x={-24} y={-5} width={40} height={8} rx={4} fill={PAL.wood} />
        <rect x={14} y={-12} width={12} height={20} rx={3} fill="#8a9aa3" />
      </g>
    </g>
  );
}

/* ═════════════════════════ knitting ═════════════════════════ */

const STRIPES = [PAL.coral, '#fff8ec', PAL.gold, '#fff8ec', '#5ab4f0', '#fff8ec', PAL.pink, '#fff8ec', '#7cc46b', '#fff8ec'];
function Knitting({ p, done }: ActProps) {
  const rows = done ? STRIPES.length : Math.floor(p * (STRIPES.length + 0.5));
  return (
    <g>
      {/* a little clothes line where the scarf hangs as it grows */}
      <g transform="translate(40 0)">
        {shadow(120)}
        <rect x={-110} y={-200} width={10} height={200} rx={4} fill={PAL.woodDeep} />
        <rect x={100} y={-200} width={10} height={200} rx={4} fill={PAL.woodDeep} />
        <path d="M-104 -192 Q0 -170 104 -192" stroke="#5d4a3f" strokeWidth={3} fill="none" />
        <g transform="translate(-30 -182)">
          {STRIPES.map((c, i) => (
            <g key={i} transform={`translate(0 ${i * 15})`}>
              <Pop on={i < rows} origin="50% 0%">
                <rect x={0} y={0} width={44} height={16} rx={3} fill={c} />
              </Pop>
            </g>
          ))}
          <g transform={`translate(0 ${rows * 15})`}>
            <Pop on={done} delay={0.4} origin="50% 0%">
              {[4, 14, 24, 34].map((x) => (
                <rect key={x} x={x} y={0} width={5} height={16} rx={2.5} fill={PAL.coral} />
              ))}
            </Pop>
          </g>
          <rect x={-4} y={-10} width={10} height={16} rx={2} fill={PAL.gold} />
          <rect x={38} y={-10} width={10} height={16} rx={2} fill={PAL.gold} />
        </g>
      </g>
      {/* yarn basket */}
      <g transform="translate(-120 0)">
        <path d="M-42 0 L-48 -40 H48 L42 0 Z" fill={PAL.wood} />
        <path d="M-48 -40 H48 V-32 H-48 Z" fill={PAL.woodLight} />
        {[[-24, PAL.coral], [4, '#5ab4f0'], [28, PAL.gold], [-8, PAL.pink]].map(([x, c], i) => (
          <circle key={i} cx={x as number} cy={i === 3 ? -62 : -46} r={i === 3 ? 13 : 15} fill={c as string} />
        ))}
        <path d="M18 -50 C60 -60 80 -120 110 -160" stroke={PAL.coral} strokeWidth={2.4} fill="none" />
      </g>
    </g>
  );
}

/* ═════════════════════════ fishing ═════════════════════════ */

function Fishing({ p, done }: ActProps) {
  const fish = done ? 3 : Math.floor(p * 3.3);
  return (
    <g>
      {/* pond in front of a little jetty */}
      <ellipse cx={60} cy={6} rx={230} ry={34} fill="#2fa3d8" />
      <ellipse cx={60} cy={0} rx={220} ry={28} fill={PAL.water} />
      <ellipse cx={20} cy={-6} rx={80} ry={6} fill="#a9e6fa" opacity={0.7} />
      <g className="lw-ripple">
        <ellipse cx={150} cy={-2} rx={22} ry={5} fill="none" stroke="#fff" strokeWidth={2.4} opacity={0.8} />
      </g>
      {/* bobber */}
      <g transform="translate(150 -6)">
        <g className="lw-bob">
          <circle r={7} fill={PAL.coral} />
          <path d="M-7 0 A7 7 0 0 0 7 0 Z" fill="#fff" />
        </g>
      </g>
      {/* rod leaning on the jetty, line to the bobber */}
      <path d="M-40 -60 L120 -170" stroke={PAL.woodDeep} strokeWidth={6} strokeLinecap="round" />
      <path d="M120 -170 Q150 -90 150 -12" stroke="#fff" strokeWidth={1.6} fill="none" opacity={0.9} />
      {/* jetty */}
      <path d="M-200 -40 H-20 V-28 H-200 Z" fill={PAL.woodLight} />
      {[-180, -110, -40].map((x) => (
        <rect key={x} x={x} y={-30} width={12} height={44} rx={3} fill={PAL.woodDeep} />
      ))}
      {/* bucket fills with today's catch */}
      <g transform="translate(-62 -40)">
        <path d="M-24 0 L-28 -40 H28 L24 0 Z" fill="#8a9aa3" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${-12 + i * 12} -40) rotate(${-70 + i * 20})`}>
            <Pop on={i < fish} origin="50% 100%">
              <path d="M0 0 C6 -6 18 -6 22 0 C18 6 6 6 0 0 Z M0 0 L-8 -6 V6 Z" fill={['#ffb03a', '#5ab4f0', PAL.pink][i]} />
            </Pop>
          </g>
        ))}
      </g>
      {done && (
        <g transform="translate(40 -60)">
          <g className="lw-hop">
          <path d="M0 0 C14 -16 44 -16 56 0 C44 16 14 16 0 0 Z M0 0 L-18 -14 V14 Z" fill="#ffb03a" />
          <circle cx={42} cy={-3} r={2.4} fill="#1d2a24" />
          <Sparkle x={70} y={-30} s={1.2} color={PAL.gold} className="lw-twinkle" />
          </g>
        </g>
      )}
    </g>
  );
}

/* ═════════════════════════ registry ═════════════════════════ */

interface ActDef {
  Piece: (p: ActProps) => ReactNode;
  /** what the companion does while you focus */
  mood: Mood;
  /** companion stands left of the piece by this much (world units) */
  dx: number;
  /** companion footing lifted (sitting on a jetty, etc.) */
  lift?: number;
}

export const ACTS: Record<SceneActivity, ActDef> = {
  gardening: { Piece: Garden, mood: 'garden', dx: -250 },
  cooking: { Piece: Cooking, mood: 'cook', dx: -270 },
  studying: { Piece: Studying, mood: 'focus', dx: -250 },
  reading: { Piece: Reading, mood: 'read', dx: -40 },
  baking: { Piece: Baking, mood: 'cook', dx: -300 },
  painting: { Piece: Painting, mood: 'paint', dx: -150 },
  building: { Piece: Building, mood: 'build', dx: -200 },
  knitting: { Piece: Knitting, mood: 'focus', dx: -250 },
  fishing: { Piece: Fishing, mood: 'idle', dx: -150, lift: 40 },
};

export function moodFor(act: SceneActivity, mode: WorldMode): Mood {
  if (mode === 'done') return 'cheer';
  if (mode === 'short') return 'break';
  if (mode === 'long') return 'sleep';
  if (mode === 'idle') return 'wave';
  if (mode === 'paused') return 'idle';
  return ACTS[act].mood;
}

export { Coin };
