/**
 * StudyLand companions — one family, one skeleton.
 *
 * Art direction: the shared kit (./plush/kit.tsx), restyled to match the
 * slice-of-life people: flat muted fills with one step of shading, one warm
 * charcoal outline, small solid eyes, a faint cheek, chibi proportions (the
 * animals stay cute; the people are the grown-ups). Every species
 * shares the same body, feet, arms and face layout — only ears, markings,
 * snout, tail and one signature item change — so the whole cast reads as one
 * illustrated universe.
 *
 * Coordinates: origin on the ground between the feet, y grows downward, the
 * figure is ~190 units tall. Every moving part is its own <g> so CSS (`c-*` /
 * `m-*` classes in index.css) can animate it; all of it pauses for reduced
 * motion.
 */
import { useId, type CSSProperties, type ReactNode } from 'react';
import { GlossEye, NOINK, Stitch, line, outline, useSheen } from './plush/kit';

/** Line scale: companions are drawn ≈ 6.3× the avatar frame. */
const K = 6.3;
const ol = (c: string, op = 1) => outline(c, op, K);

export type CritterKind =
  | 'cat' | 'bunny' | 'panda' | 'llama' | 'capybara' | 'duckling' | 'bear' | 'fox' | 'frog' | 'hamster'
  | 'penguin' | 'dog' | 'star' | 'cloud';
export type CritterMood = 'idle' | 'happy' | 'focus' | 'break' | 'sleep' | 'cheer' | 'walk' | 'wake' | 'eat' | 'read' | 'wave' | 'play' | 'cook' | 'garden' | 'build' | 'paint';

const INK = '#3a2b28';
const CHEEK = '#d9947f';
const WHITE = '#fffdf9';

interface Spec {
  base: string;
  shade: string;
  belly: string;
  feet: string;
  arms?: string;
  inner?: string;
  /** Body built from fluffy scallops (llama). */
  fluffy?: boolean;
  /** Snack held when eating. */
  snack: 'cookie' | 'carrot' | 'bamboo' | 'seed' | 'leaf' | 'berry';
}

const SPECS: Record<CritterKind, Spec> = {
  cat: { base: '#ffc99c', shade: '#f2ad80', belly: '#fff3e6', feet: '#fff3e6', inner: '#f7b0a6', snack: 'cookie' },
  bunny: { base: '#fffaf3', shade: '#ecdfd2', belly: '#ffffff', feet: '#ffffff', inner: '#f9b8c4', snack: 'carrot' },
  panda: { base: WHITE, shade: '#e8e4dd', belly: '#ffffff', feet: '#2d2b2e', arms: '#2d2b2e', snack: 'bamboo' },
  llama: { base: '#fdf3e2', shade: '#ecd8b8', belly: '#fffaf1', feet: '#7c5242', inner: '#f7b9aa', fluffy: true, snack: 'leaf' },
  capybara: { base: '#c99b6c', shade: '#b0835a', belly: '#d9b289', feet: '#8f6847', snack: 'leaf' },
  duckling: { base: '#ffe27a', shade: '#f5c64c', belly: '#fff0b0', feet: '#f59a3c', snack: 'berry' },
  bear: { base: '#cf9a6c', shade: '#b98257', belly: '#f3dcc0', feet: '#f3dcc0', inner: '#f3c4a6', snack: 'cookie' },
  fox: { base: '#f69a57', shade: '#e07c3d', belly: '#fff6ec', feet: '#5b3a33', arms: '#5b3a33', inner: '#fff0e2', snack: 'berry' },
  frog: { base: '#93d47d', shade: '#72bb5f', belly: '#e9f7cf', feet: '#93d47d', snack: 'berry' },
  hamster: { base: '#f7bd7c', shade: '#e8a15f', belly: '#fff7ec', feet: '#ffd9cf', inner: '#f9b8b0', snack: 'seed' },
  penguin: { base: '#55689a', shade: '#44567f', belly: '#ffffff', feet: '#f6a03d', snack: 'berry' },
  dog: { base: '#f4d4a6', shade: '#e3b985', belly: '#fff7ea', feet: '#fff7ea', inner: '#c98e5a', snack: 'cookie' },
  star: { base: '#ffd860', shade: '#f3b93b', belly: '#ffe89a', feet: '#ffd860', snack: 'berry' },
  cloud: { base: '#f8fbff', shade: '#dce7f5', belly: '#ffffff', feet: '#f8fbff', snack: 'berry' },
};

/* Calm the species colours at load: less candy, a touch of warm grey (pandas stay black and white). */
{
  const hx = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const out = (a: number[]) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const calmC = (c: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
    const [r, g, b] = hx(c);
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const d = [r + (l - r) * 0.34, g + (l - g) * 0.34, b + (l - b) * 0.34];
    return out(d.map((v, i) => v + ([230, 223, 210][i] - v) * 0.08));
  };
  for (const s of Object.values(SPECS)) {
    for (const k of ['base', 'shade', 'belly', 'feet', 'arms', 'inner'] as const) {
      const v = s[k];
      if (v) s[k] = calmC(v);
    }
  }
}

/** Shift a hex colour lighter (+) or darker (−). */
function tone(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Scalloped (fluffy) ellipse outline, built from outward arcs. */
export function fluffPath(cx: number, cy: number, rx: number, ry: number, n: number, bulge = 0.62) {
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as const;
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i % n];
    const [px, py] = pts[i - 1];
    const r = Math.hypot(x - px, y - py) * bulge;
    d += ` A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

const LLAMA_BODY = fluffPath(0, -52, 47, 47, 12);
const LLAMA_BODY_HI = fluffPath(-3, -55, 44, 44, 12);
const LLAMA_KNOT = fluffPath(-2, -186, 30, 18, 9, 0.7);
const LLAMA_KNOT_SH = fluffPath(0, -183, 30, 17, 9, 0.7);
const CLOUD_SH = fluffPath(2, -84, 72, 58, 11, 0.66);
const CLOUD = fluffPath(-2, -88, 68, 55, 11, 0.66);

function starPath(cx: number, cy: number, R: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r : R;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  });
  // rounded star: quadratic curves through each point
  let d = '';
  for (let i = 0; i < 10; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % 10];
    const mx = (x + nx) / 2;
    const my = (y + ny) / 2;
    d += i === 0 ? `M${mx.toFixed(1)} ${my.toFixed(1)}` : '';
    const [nnx, nny] = pts[(i + 2) % 10];
    d += ` Q${nx.toFixed(1)} ${ny.toFixed(1)} ${((nx + nnx) / 2).toFixed(1)} ${((ny + nny) / 2).toFixed(1)}`;
  }
  return `${d}Z`;
}
const STAR_SH = starPath(3, -86, 84, 46);
const STAR = starPath(0, -90, 80, 44);

/* ───────────────────────── face ───────────────────────── */

type EyeStyle = 'open' | 'happy' | 'down' | 'closed' | 'relaxed' | 'squint' | 'sleepy';

function eyeStyle(mood: CritterMood, kind: CritterKind): EyeStyle {
  switch (mood) {
    case 'happy':
    case 'cheer':
    case 'play':
      return 'happy';
    case 'focus':
    case 'read':
      return 'down';
    case 'sleep':
      return 'closed';
    case 'break':
    case 'eat':
      return 'relaxed';
    case 'wake':
      return 'squint';
    case 'cook':
    case 'paint':
      return 'relaxed';
    default:
      return kind === 'capybara' ? 'sleepy' : 'open';
  }
}

function Eye({ x, y, style, r = 1, light = false }: { x: number; y: number; style: EyeStyle; r?: number; light?: boolean }) {
  const ink = light ? '#fff' : INK;
  const sw = 4 * r;
  switch (style) {
    case 'happy':
      return <path d={`M${x - 7 * r} ${y + 2 * r} q${7 * r} ${-10 * r} ${14 * r} 0`} stroke={ink} strokeWidth={sw} fill="none" strokeLinecap="round" />;
    case 'closed':
      return <path d={`M${x - 7 * r} ${y} q${7 * r} ${7 * r} ${14 * r} 0`} stroke={ink} strokeWidth={sw * 0.9} fill="none" strokeLinecap="round" />;
    case 'relaxed':
      return <path d={`M${x - 7 * r} ${y + 1} q${7 * r} ${5 * r} ${14 * r} 0`} stroke={ink} strokeWidth={sw} fill="none" strokeLinecap="round" />;
    case 'squint':
      return <path d={`M${x - 7 * r} ${y - 3 * r} l${12 * r} ${3.5 * r} l${-12 * r} ${3.5 * r}`} stroke={ink} strokeWidth={sw * 0.85} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    case 'down':
      return (
        <g>
          <path d={`M${x - 6.4 * r} ${y} A${6.4 * r} ${6.4 * r} 0 0 0 ${x + 6.4 * r} ${y} Z`} fill={light ? '#fff' : INK} />
          {light ? <circle cx={x} cy={y + 2.6 * r} r={2.6 * r} fill="#2d2b2e" /> : <circle cx={x + 2.2 * r} cy={y + 1.8 * r} r={1.4 * r} fill="#fff" />}
        </g>
      );
    case 'sleepy':
      return (
        <g className="m-blink">
          <ellipse cx={x} cy={y + 1.5 * r} rx={6 * r} ry={5.4 * r} fill={INK} />
          <path d={`M${x - 8 * r} ${y - 0.5 * r} h${16 * r}`} stroke={SPECS.capybara.base} strokeWidth={5 * r} strokeLinecap="round" />
          <path d={`M${x - 7 * r} ${y + 1.6 * r} h${14 * r}`} stroke={INK} strokeWidth={2.4 * r} strokeLinecap="round" />
          <circle cx={x + 2 * r} cy={y + 3 * r} r={1.4 * r} fill="#fff" />
        </g>
      );
    default:
      return (
        <g className="m-blink">
          {light ? (
            <>
              <ellipse cx={x + 0.6 * r} cy={y + 0.4 * r} rx={3.4 * r} ry={4.4 * r} fill="#f4efe6" />
              <ellipse cx={x + 0.8 * r} cy={y + 0.6 * r} rx={2.4 * r} ry={3.2 * r} fill="#2b2422" />
              <circle cx={x + 1.6 * r} cy={y - 0.6 * r} r={0.8 * r} fill="#fff" opacity={0.8} />
            </>
          ) : (
            <GlossEye x={x} y={y} s={2.9 * r} ry={2.62} iris="#2b2023" />
          )}
        </g>
      );
  }
}

type MouthStyle = 'w' | 'open' | 'flat' | 'o' | 'chew' | 'yawn' | 'smile';
function mouthFor(mood: CritterMood): MouthStyle {
  switch (mood) {
    case 'happy':
    case 'cheer':
    case 'play':
      return 'open';
    case 'focus':
    case 'read':
    case 'build':
      return 'flat';
    case 'cook':
    case 'garden':
    case 'paint':
      return 'smile';
    case 'sleep':
      return 'o';
    case 'eat':
      return 'chew';
    case 'wake':
      return 'yawn';
    case 'wave':
    case 'break':
      return 'smile';
    default:
      return 'w';
  }
}

function Mouth({ x, y, style, s = 1 }: { x: number; y: number; style: MouthStyle; s?: number }) {
  switch (style) {
    case 'open':
      return (
        <g>
          <path d={`M${x - 7 * s} ${y - 2} Q${x} ${y + 10 * s} ${x + 7 * s} ${y - 2} Z`} fill="#7a463c" />
        </g>
      );
    case 'smile':
      return <path d={`M${x - 7 * s} ${y - 1} q${7 * s} ${7 * s} ${14 * s} 0`} stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />;
    case 'flat':
      return <path d={`M${x - 4 * s} ${y + 1} q${4 * s} ${2 * s} ${8 * s} 0`} stroke={INK} strokeWidth={2.4} fill="none" strokeLinecap="round" />;
    case 'o':
      return <ellipse cx={x} cy={y + 2} rx={3 * s} ry={3.6 * s} fill="#7a463c" opacity={0.85} />;
    case 'yawn':
      return (
        <g className="c-yawn">
          <ellipse cx={x} cy={y + 3} rx={6.5 * s} ry={8 * s} fill="#7a463c" />
          <ellipse cx={x} cy={y + 7.5 * s} rx={4 * s} ry={2.6 * s} fill="#c98a80" />
        </g>
      );
    case 'chew':
      return (
        <g className="c-chew">
          <path d={`M${x - 6 * s} ${y} q${3 * s} ${4 * s} ${6 * s} 0 q${3 * s} ${4 * s} ${6 * s} 0`} stroke={INK} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    default:
      return <path d={`M${x - 6 * s} ${y} q${3 * s} ${4 * s} ${6 * s} 0 q${3 * s} ${4 * s} ${6 * s} 0`} stroke={INK} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  }
}

function Cheeks({ y, dx = 40, x = -2, r = 1 }: { y: number; dx?: number; x?: number; r?: number }) {
  return (
    <g>
      <g fill={CHEEK} opacity={0.26}>
        <ellipse cx={x - dx} cy={y} rx={9 * r} ry={5.6 * r} />
        <ellipse cx={x + dx} cy={y} rx={9 * r} ry={5.6 * r} />
      </g>
    </g>
  );
}

/* ───────────────────────── props ───────────────────────── */

function Book({ tint = '#7cc46b', turning }: { tint?: string; turning?: boolean }) {
  return (
    <g transform="translate(-2 -64) scale(1.3)">
      <path d="M-30 -14 Q-15 -20 0 -12 Q15 -20 30 -14 L30 10 Q15 4 0 12 Q-15 4 -30 10 Z" fill={tint} />
      <path d="M-27 -15 Q-14 -20 0 -13 L0 9 Q-14 2 -27 7 Z" fill="#fffaf0" />
      <path d="M27 -15 Q14 -20 0 -13 L0 9 Q14 2 27 7 Z" fill="#f6eedf" />
      <g stroke="#d8ccb8" strokeWidth={1.8} strokeLinecap="round">
        <path d="M-21 -9 q8 -2 15 1 M-21 -3 q8 -2 15 1 M-21 3 q6 -1 11 1" />
        <path d="M6 -8 q8 -3 15 -1 M6 -2 q8 -3 15 -1" />
      </g>
      {turning && <path className="m-page" d="M0 -13 Q10 -18 22 -14 L22 6 Q10 2 0 9 Z" fill="#fffdf6" />}
    </g>
  );
}

function Mug() {
  return (
    <g transform="translate(-2 -66) scale(1.25)">
      <rect x={-13} y={-12} width={24} height={24} rx={6} fill="#f7a7bf" />
      <rect x={-13} y={-12} width={24} height={6} rx={3} fill="#fbd0dd" />
      <path d="M11 -5 a7 7 0 0 1 0 12" stroke="#e98aa9" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d="M-1 0 l2 -3 2 3 -2 3z" fill="#fff" opacity={0.85} />
      <g className="c-steam" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.9}>
        <path d="M-6 -18 q-4 -5 0 -10 q4 -5 0 -10" />
        <path d="M4 -16 q-4 -5 0 -10" />
      </g>
    </g>
  );
}

function Snack({ kind }: { kind: Spec['snack'] }) {
  const t = 'translate(-2 -68) scale(1.3)';
  switch (kind) {
    case 'carrot':
      return (
        <g transform={`${t} rotate(-20)`}>
          <path d="M-5 -14 Q0 -18 5 -14 L1 16 Q0 19 -1 16 Z" fill="#f7964a" />
          <path d="M-4 -6 h4 M-2 2 h4 M-3 9 h3" stroke="#e0782f" strokeWidth={1.6} strokeLinecap="round" />
          <path d="M0 -15 q-6 -8 -3 -13 M0 -15 q2 -9 6 -11" stroke="#6fbf5e" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bamboo':
      return (
        <g transform={`${t} rotate(-14)`}>
          <rect x={-4} y={-22} width={8} height={40} rx={4} fill="#9ccf6a" />
          <path d="M-4 -6 h8 M-4 8 h8" stroke="#79b24c" strokeWidth={2} />
          <ellipse cx={10} cy={-20} rx={10} ry={4.4} fill="#7cc46b" transform="rotate(-30 10 -20)" />
        </g>
      );
    case 'seed':
      return (
        <g transform={t}>
          <ellipse rx={7} ry={11} fill="#5b4a3f" />
          <path d="M-2.4 -8 v16 M2.4 -8 v16" stroke="#e9dccb" strokeWidth={1.6} strokeLinecap="round" />
        </g>
      );
    case 'leaf':
      return (
        <g transform={`${t} rotate(-25)`}>
          <path d="M0 14 Q-14 0 0 -16 Q14 0 0 14Z" fill="#8bd06f" />
          <path d="M0 13 V-12" stroke="#5fae4a" strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    case 'berry':
      return (
        <g transform={t}>
          <path d="M0 -9 C9 -9 12 -2 10 4 C8 11 2 14 0 14 C-2 14 -8 11 -10 4 C-12 -2 -9 -9 0 -9Z" fill="#f2697a" />
          <path d="M-5 -10 l5 4 5 -4 -2 -3 -3 2 -3 -2z" fill="#6fbf5e" />
          {[[-4, 0], [3, -1], [0, 6], [5, 6], [-5, 7]].map(([sx, sy], i) => (
            <ellipse key={i} cx={sx} cy={sy} rx={0.9} ry={1.4} fill="#ffe4a0" />
          ))}
        </g>
      );
    default:
      return (
        <g transform={t}>
          <circle r={13} fill="#e3a868" />
          <circle r={10.5} fill="#efbc7e" />
          {[[-4, -4], [4, -2], [-1, 5], [5, 5]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={2} fill="#6b4a3a" />
          ))}
        </g>
      );
  }
}

function CookPot() {
  return (
    <g transform="translate(-2 -62) scale(1.25)">
      <path d="M-16 -6 H16 Q16 14 0 14 Q-16 14 -16 -6Z" fill="#9ed8f7" />
      <path d="M-16 -6 H16 Q16 0 15 3 H-15 Q-16 0 -16 -6Z" fill="#c4e8fa" />
      <ellipse cx={0} cy={-6} rx={16} ry={4} fill="#fffaf0" />
      <path d="M6 -6 L14 -22" stroke="#b98458" strokeWidth={3.2} strokeLinecap="round" />
      <g className="c-steam" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.9}>
        <path d="M-7 -12 q-3 -4 0 -8 q3 -4 0 -8" />
        <path d="M0 -12 q-3 -4 0 -8" />
      </g>
    </g>
  );
}

function WateringCan() {
  return (
    <g>
      <g transform="translate(-2 -64) rotate(14) scale(1.2)">
        <path d="M-14 -10 H8 V10 Q8 13 5 13 H-11 Q-14 13 -14 10Z" fill="#8fd18a" />
        <path d="M8 -4 L24 -14" stroke="#6fbf5e" strokeWidth={4.4} strokeLinecap="round" />
        <ellipse cx={25} cy={-15} rx={4} ry={2.6} fill="#6fbf5e" transform="rotate(-30 25 -15)" />
        <path d="M-12 -10 q9 -12 18 0" stroke="#6fbf5e" strokeWidth={3} fill="none" />
        <ellipse cx={-6} cy={-2} rx={4} ry={2} fill="#fff" opacity={0.35} />
      </g>
      <g className="c-drop" fill="#9ed8f7">
        <path d="M36 -84 q4 6 0 9 q-4 -3 0 -9z" />
        <path d="M42 -70 q4 6 0 9 q-4 -3 0 -9z" />
      </g>
      <g transform="translate(56 0)">
        <path d="M-12 -16 H12 L9 0 H-9Z" fill="#d98a5f" />
        <rect x={-13} y={-19} width={26} height={5} rx={2} fill="#e9a173" />
        <g className="m-sprout">
          <path d="M0 -18 v-12" stroke="#57ad82" strokeWidth={3} strokeLinecap="round" />
          <ellipse cx={-6} cy={-30} rx={7} ry={3.6} fill="#8fd18a" transform="rotate(-25 -6 -30)" />
          <ellipse cx={6} cy={-32} rx={7} ry={3.6} fill="#8fd18a" transform="rotate(25 6 -32)" />
        </g>
      </g>
    </g>
  );
}

function Hammer() {
  return (
    <g>
      <g className="anim-hammer">
        <path d="M60 -90 L70 -112" stroke="#b98458" strokeWidth={5} strokeLinecap="round" />
        <rect x={60} y={-122} width={22} height={10} rx={3} fill="#7c8a80" transform="rotate(-24 71 -117)" />
      </g>
      <g transform="translate(-58 0)">
        <rect x={-20} y={-10} width={40} height={10} rx={2} fill="#e0b17a" />
        <rect x={-16} y={-20} width={32} height={10} rx={2} fill="#c9935e" />
      </g>
      <Sparkle x={84} y={-96} s={0.8} d={0.4} />
    </g>
  );
}

function PaintKit() {
  return (
    <g>
      <g transform="translate(-26 -60)">
        <ellipse rx={18} ry={11} fill="#f3d6a6" />
        <circle cx={6} cy={4} r={3.4} fill="#e6c08a" />
        {[['#f78fa7', -9, -3], ['#9ed8f7', -1, -6], ['#ffd86b', 8, -3], ['#8fd18a', -6, 4]].map(([c, cx, cy]) => (
          <circle key={c as string} cx={cx as number} cy={cy as number} r={3.2} fill={c as string} />
        ))}
      </g>
      <g className="m-wave-r">
        <path d="M60 -90 L72 -110" stroke="#b98458" strokeWidth={4} strokeLinecap="round" />
        <path d="M70 -108 L76 -120" stroke="#f78fa7" strokeWidth={5} strokeLinecap="round" />
      </g>
      <g transform="translate(64 0)">
        <path d="M-16 0 L-6 -66 M16 0 L6 -66" stroke="#b98458" strokeWidth={3.4} strokeLinecap="round" />
        <rect x={-18} y={-62} width={36} height={30} rx={3} fill="#fffaf0" />
        <path d="M-12 -40 q8 -12 14 -3 q6 9 11 -3" stroke="#8fd18a" strokeWidth={4} fill="none" strokeLinecap="round" />
        <circle cx={7} cy={-52} r={4.4} fill="#ffd86b" />
        <path d="M-18 -32 H18" stroke="#b98458" strokeWidth={4} />
      </g>
    </g>
  );
}

function Ball() {
  return (
    <g className="c-ball" transform="translate(58 -14)">
      <circle r={14} fill="#9ed8f7" />
      <path d="M-14 0 a14 14 0 0 0 28 0 Z" fill="#f7a7bf" />
      <path d="M-13 -5 Q0 -1 13 -5" stroke="#fff" strokeWidth={3} fill="none" />
      <circle cx={-5} cy={-7} r={3} fill="#fff" opacity={0.7} />
    </g>
  );
}

function Zzz() {
  return (
    <g className="c-zzz" fill="#8fa6d6" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={700}>
      <text x={48} y={-170} fontSize={22}>z</text>
      <text x={64} y={-192} fontSize={16} opacity={0.75}>z</text>
    </g>
  );
}

function Sparkle({ x, y, s = 1, c = '#ffcf3f', d = 0 }: { x: number; y: number; s?: number; c?: string; d?: number }) {
  return (
    <path
      className="m-sparkle"
      style={{ animationDelay: `${-d}s`, transformBox: 'fill-box' } as CSSProperties}
      d={`M${x} ${y - 9 * s} Q${x + 1.6 * s} ${y - 1.6 * s} ${x + 9 * s} ${y} Q${x + 1.6 * s} ${y + 1.6 * s} ${x} ${y + 9 * s} Q${x - 1.6 * s} ${y + 1.6 * s} ${x - 9 * s} ${y} Q${x - 1.6 * s} ${y - 1.6 * s} ${x} ${y - 9 * s}Z`}
      fill={c}
    />
  );
}

function Heart({ x, y, d = 0 }: { x: number; y: number; d?: number }) {
  return (
    <path
      className="c-heart"
      style={{ animationDelay: `${-d}s` }}
      d={`M${x} ${y + 6} C${x - 12} ${y - 2} ${x - 8} ${y - 12} ${x} ${y - 6} C${x + 8} ${y - 12} ${x + 12} ${y - 2} ${x} ${y + 6}Z`}
      fill="#f78fa7"
    />
  );
}

/* ───────────────────────── accessories ───────────────────────── */

function Accessory({ kind, accessory, headTop }: { kind: CritterKind; accessory?: string; headTop: number }) {
  if (!accessory || accessory === 'none') return null;
  if (accessory === 'scarf') {
    return (
      <g>
        <path d="M-44 -84 Q-2 -70 40 -84 L42 -70 Q-2 -54 -46 -70 Z" fill="#f4735d" />
        <path d="M-44 -76 Q-2 -62 41 -76" stroke="#dc5a47" strokeWidth={2.4} fill="none" opacity={0.55} />
        <g className="m-scarf">
          <path d="M18 -70 L34 -72 L38 -42 Q38 -37 33 -37 L24 -37 Q19 -37 19 -42 Z" fill="#dc5a47" />
          <path d="M22 -50 h14" stroke="#f4735d" strokeWidth={3} strokeLinecap="round" />
        </g>
      </g>
    );
  }
  if (accessory === 'hat') {
    const y = headTop + (kind === 'frog' ? 6 : 12);
    return (
      <g transform={`translate(-2 ${y}) rotate(-8)`}>
        <ellipse cx={0} cy={6} rx={40} ry={9} fill="#e7b964" />
        <path d="M-24 6 Q-24 -24 0 -24 Q24 -24 24 6 Z" fill="#f3cf7d" />
        <path d="M-24 0 Q0 6 24 0 L24 6 Q0 12 -24 6Z" fill="#f4735d" />
        <ellipse cx={-6} cy={-16} rx={8} ry={4} fill="#fff" opacity={0.35} />
      </g>
    );
  }
  if (accessory === 'bow') {
    const x = kind === 'bunny' || kind === 'llama' ? -26 : 32;
    const y = headTop + 22;
    return (
      <g transform={`translate(${x} ${y}) rotate(-12)`}>
        <path d="M0 0 L-17 -10 Q-22 0 -17 10 Z" fill="#f78fa7" />
        <path d="M0 0 L17 -10 Q22 0 17 10 Z" fill="#f78fa7" />
        <path d="M0 0 L-12 -6 Q-15 0 -12 6 Z M0 0 L12 -6 Q15 0 12 6 Z" fill="#fbb6c7" />
        <circle r={5.6} fill="#e9708e" />
      </g>
    );
  }
  return null;
}

/* ───────────────────────── species parts ───────────────────────── */

/** Parts drawn BEHIND the head (ears that stick out the back, tails). */
function BackParts({ kind, s, mood }: { kind: CritterKind; s: Spec; mood: CritterMood }) {
  const wag = mood === 'happy' || mood === 'cheer' || mood === 'play' || mood === 'wave';
  const tailCls = wag ? 'c-wag' : 'm-tail';
  switch (kind) {
    case 'cat':
      return (
        <g className={tailCls} style={{ transformOrigin: '0% 100%' } as CSSProperties}>
          <path d="M34 -24 C66 -22 74 -56 58 -78 C52 -86 44 -80 50 -72 C60 -58 54 -38 34 -38 Z" fill={s.shade} {...ol(s.base)} />
          <path d="M52 -76 C48 -82 54 -88 60 -80" stroke={tone(s.shade, -0.12)} strokeWidth={5} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'fox':
      return (
        <g className={tailCls} style={{ transformOrigin: '0% 100%' } as CSSProperties}>
          <path d="M30 -22 C70 -12 92 -46 80 -86 C76 -98 64 -100 60 -88 C70 -64 58 -42 30 -40 Z" fill={s.shade} {...ol(s.base)} />
          <path d="M78 -86 C76 -98 64 -100 60 -88 C62 -82 66 -76 68 -70 C74 -72 80 -78 78 -86Z" fill={WHITE} />
        </g>
      );
    case 'dog':
      return (
        <g className={wag ? 'c-wag' : 'm-tail'} style={{ transformOrigin: '0% 100%' } as CSSProperties}>
          <path d="M36 -30 Q58 -36 60 -60" stroke={line(s.base)} strokeWidth={13 + 9} fill="none" strokeLinecap="round" />
          <path d="M36 -30 Q58 -36 60 -60" stroke={s.shade} strokeWidth={13} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bunny':
      return <circle cx={40} cy={-26} r={13} fill={WHITE} {...ol(s.base)} />;
    case 'bear':
    case 'panda':
    case 'hamster':
      return <circle cx={40} cy={-24} r={9} fill={kind === 'panda' ? s.arms : s.shade} {...ol(kind === 'panda' ? s.arms! : s.base)} />;
    case 'llama':
      return <path d={fluffPath(42, -40, 13, 15, 6, 0.7)} fill={s.shade} className="m-tail" {...ol(s.base)} />;
    case 'duckling':
      return <path d="M36 -40 L56 -50 L50 -30 Z" fill={s.shade} {...ol(s.base)} />;
    default:
      return null;
  }
}

/** Ears & headwear behind the head shape. */
function Ears({ kind, s, top }: { kind: CritterKind; s: Spec; top: number }) {
  switch (kind) {
    case 'cat':
      return (
        <>
          <g className="m-ear m-ear-far">
            <path d={`M-58 ${top + 30} L-50 ${top - 18} Q-46 ${top - 24} -40 ${top - 18} L-12 ${top + 6} Z`} fill={s.shade} {...ol(s.base)} />
            <path d={`M-48 ${top + 20} L-46 ${top - 6} L-26 ${top + 8} Z`} fill={s.inner} />
          </g>
          <g className="m-ear">
            <path d={`M54 ${top + 30} L46 ${top - 18} Q42 ${top - 24} 36 ${top - 18} L8 ${top + 6} Z`} fill={s.base} {...ol(s.base)} />
            <path d={`M44 ${top + 20} L42 ${top - 6} L22 ${top + 8} Z`} fill={s.inner} />
          </g>
        </>
      );
    case 'fox':
      return (
        <>
          <g className="m-ear m-ear-far">
            <path d={`M-60 ${top + 32} L-52 ${top - 26} Q-48 ${top - 32} -42 ${top - 24} L-10 ${top + 8} Z`} fill={s.shade} {...ol(s.base)} />
            <path d={`M-52 ${top - 26} Q-48 ${top - 32} -42 ${top - 24} L-36 ${top - 14} Q-46 ${top - 14} -53 ${top - 12}Z`} fill="#5b3a33" />
            <path d={`M-50 ${top + 20} L-47 ${top - 6} L-26 ${top + 10} Z`} fill={s.inner} />
          </g>
          <g className="m-ear">
            <path d={`M56 ${top + 32} L48 ${top - 26} Q44 ${top - 32} 38 ${top - 24} L6 ${top + 8} Z`} fill={s.base} {...ol(s.base)} />
            <path d={`M48 ${top - 26} Q44 ${top - 32} 38 ${top - 24} L32 ${top - 14} Q42 ${top - 14} 49 ${top - 12}Z`} fill="#5b3a33" />
            <path d={`M46 ${top + 20} L43 ${top - 6} L22 ${top + 10} Z`} fill={s.inner} />
          </g>
        </>
      );
    case 'bunny':
      return (
        <>
          <g className="m-ear m-ear-far">
            <ellipse cx={-26} cy={top - 22} rx={14} ry={38} fill={s.shade} transform={`rotate(-12 -26 ${top - 22})`} {...ol(s.base)} />
            <ellipse cx={-26} cy={top - 20} rx={7} ry={28} fill={s.inner} transform={`rotate(-12 -26 ${top - 20})`} />
          </g>
          <g className="m-ear">
            <path d={`M14 ${top + 8} C8 ${top - 30} 20 ${top - 60} 36 ${top - 56} C50 ${top - 52} 50 ${top - 30} 44 ${top - 22} C40 ${top - 14} 34 ${top} 30 ${top + 10} Z`} fill={s.base} {...ol(s.base)} />
            <path d={`M22 ${top + 2} C18 ${top - 26} 26 ${top - 48} 35 ${top - 46} C42 ${top - 44} 42 ${top - 30} 38 ${top - 24} C34 ${top - 16} 30 ${top - 6} 28 ${top + 4} Z`} fill={s.inner} />
          </g>
        </>
      );
    case 'llama':
      return (
        <>
          <g className="m-ear m-ear-far">
            <ellipse cx={-36} cy={top - 8} rx={11} ry={26} fill={s.shade} transform={`rotate(-20 -36 ${top - 8})`} {...ol(s.base)} />
            <ellipse cx={-35} cy={top - 6} rx={5.5} ry={16} fill={s.inner} transform={`rotate(-20 -35 ${top - 6})`} />
          </g>
          <g className="m-ear">
            <ellipse cx={32} cy={top - 10} rx={11} ry={26} fill={s.base} transform={`rotate(18 32 ${top - 10})`} {...ol(s.base)} />
            <ellipse cx={31} cy={top - 8} rx={5.5} ry={16} fill={s.inner} transform={`rotate(18 31 ${top - 8})`} />
          </g>
        </>
      );
    case 'bear':
    case 'hamster':
    case 'panda': {
      const r = kind === 'hamster' ? 14 : 19;
      const ox = kind === 'hamster' ? 40 : 46;
      const c = kind === 'panda' ? s.arms! : s.shade;
      const inner = kind === 'panda' ? tone(s.arms!, 0.14) : s.inner!;
      return (
        <>
          <g className="m-ear m-ear-far">
            <circle cx={-ox - 2} cy={top + 10} r={r} fill={c} {...ol(kind === 'panda' ? c : s.base)} />
            <circle cx={-ox - 2} cy={top + 11} r={r * 0.5} fill={inner} />
          </g>
          <g className="m-ear">
            <circle cx={ox - 2} cy={top + 10} r={r} fill={kind === 'panda' ? c : s.base} {...ol(kind === 'panda' ? c : s.base)} />
            <circle cx={ox - 2} cy={top + 11} r={r * 0.5} fill={inner} />
          </g>
        </>
      );
    }
    case 'capybara':
      return (
        <>
          <ellipse cx={-46} cy={top + 8} rx={11} ry={9} fill={s.shade} {...ol(s.base)} />
          <ellipse cx={42} cy={top + 8} rx={11} ry={9} fill={s.shade} {...ol(s.base)} />
          <ellipse cx={42} cy={top + 9} rx={5} ry={4} fill="#8f6847" />
          <ellipse cx={-46} cy={top + 9} rx={5} ry={4} fill="#8f6847" />
        </>
      );
    case 'dog':
      return null; // floppy ears are drawn in front of the head
    default:
      return null;
  }
}

/** Markings, snouts and signature items drawn ON the head, under the eyes. */
function FaceMarks({ kind, s, cy }: { kind: CritterKind; s: Spec; cy: number }) {
  switch (kind) {
    case 'cat':
      return (
        <g stroke={s.shade} strokeWidth={5} strokeLinecap="round">
          <path d={`M-2 ${cy - 46} v12`} />
          <path d={`M-14 ${cy - 44} l3 10`} />
          <path d={`M10 ${cy - 44} l-3 10`} />
        </g>
      );
    case 'fox':
      return <path d={`M-62 ${cy + 4} C-40 ${cy - 6} -18 ${cy + 4} -2 ${cy + 18} C14 ${cy + 4} 36 ${cy - 6} 58 ${cy + 4} C52 ${cy + 40} 24 ${cy + 50} -2 ${cy + 50} C-28 ${cy + 50} -56 ${cy + 40} -62 ${cy + 4}Z`} fill={s.belly} />;
    case 'panda':
      return (
        <g fill={s.arms}>
          <ellipse cx={-24} cy={cy + 4} rx={14} ry={17} transform={`rotate(28 -24 ${cy + 4})`} />
          <ellipse cx={20} cy={cy + 4} rx={14} ry={17} transform={`rotate(-28 20 ${cy + 4})`} />
        </g>
      );
    case 'bear':
      return <ellipse cx={-2} cy={cy + 24} rx={24} ry={17} fill={s.belly} />;
    case 'dog':
      return (
        <g>
          <ellipse cx={18} cy={cy + 2} rx={16} ry={14} fill={s.inner} opacity={0.55} />
          <ellipse cx={-2} cy={cy + 24} rx={22} ry={15} fill={s.belly} />
        </g>
      );
    case 'hamster':
      return (
        <g>
          <path d={`M-70 ${cy - 4} C-50 ${cy - 16} -26 ${cy - 10} -2 ${cy - 2} C22 ${cy - 10} 46 ${cy - 16} 66 ${cy - 4} L66 ${cy + 60} L-70 ${cy + 60}Z`} fill={s.belly} />
          <ellipse cx={-2} cy={cy - 34} rx={8} ry={14} fill={tone(s.base, 0.25)} opacity={0.7} />
        </g>
      );
    case 'llama':
      return <ellipse cx={-2} cy={cy + 22} rx={22} ry={14} fill={s.belly} />;
    case 'capybara':
      return (
        <g>
          <rect x={-34} y={cy + 4} width={64} height={40} rx={20} fill={tone(s.base, -0.08)} />
          <ellipse cx={-12} cy={cy + 16} rx={3.6} ry={2.6} fill="#5b3f2c" />
          <ellipse cx={8} cy={cy + 16} rx={3.6} ry={2.6} fill="#5b3f2c" />
        </g>
      );
    case 'penguin':
      return <path d={`M-2 ${cy - 30} C-24 ${cy - 46} -60 ${cy - 30} -52 ${cy + 12} C-46 ${cy + 44} 42 ${cy + 44} 48 ${cy + 12} C56 ${cy - 30} 20 ${cy - 46} -2 ${cy - 30}Z`} fill={WHITE} />;
    case 'frog':
      return null;
    default:
      return null;
  }
}

function Nose({ kind, x, y }: { kind: CritterKind; x: number; y: number }) {
  switch (kind) {
    case 'duckling':
      return (
        <g>
          <ellipse cx={x} cy={y + 2} rx={15} ry={8} fill="#f59a3c" />
          <ellipse cx={x} cy={y - 1} rx={14} ry={6} fill="#ffb455" />
          <ellipse cx={x - 4} cy={y - 3} rx={3} ry={1.4} fill="#fff" opacity={0.5} />
        </g>
      );
    case 'penguin':
      return <path d={`M${x - 8} ${y - 3} Q${x} ${y - 7} ${x + 8} ${y - 3} L${x} ${y + 6} Z`} fill="#f6a03d" />;
    case 'frog':
    case 'star':
    case 'cloud':
    case 'capybara':
      return null;
    case 'cat':
    case 'bunny':
    case 'hamster':
    case 'fox':
      return <path d={`M${x - 4} ${y - 2} h8 l-4 4.4z`} fill={kind === 'fox' ? '#3a2b28' : '#e98a96'} strokeLinejoin="round" stroke={kind === 'fox' ? '#3a2b28' : '#e98a96'} strokeWidth={2} />;
    default:
      return <ellipse cx={x} cy={y} rx={6.6} ry={4.6} fill={kind === 'llama' ? '#7c5242' : '#3a2b28'} />;
  }
}

/** Items that sit on top of the head (drawn last, over ears). */
function HeadTop({ kind, top }: { kind: CritterKind; top: number }) {
  switch (kind) {
    case 'panda':
      return (
        <g className="m-sprout">
          <path d={`M-2 ${top + 4} q-2 -12 2 -21`} stroke="#4f9c3f" strokeWidth={3.4} fill="none" strokeLinecap="round" />
          <ellipse cx={-11} cy={top - 17} rx={10} ry={5.6} fill="#78c95a" transform={`rotate(-28 -11 ${top - 17})`} />
          <ellipse cx={9} cy={top - 21} rx={11} ry={6} fill="#78c95a" transform={`rotate(24 9 ${top - 21})`} />
        </g>
      );
    case 'capybara':
      return (
        <g transform={`translate(4 ${top - 6})`}>
          <circle r={15} fill="#ffc23d" />
          <circle cx={-4} cy={-4} r={5} fill="#ffe08a" opacity={0.8} />
          <path d="M0 -15 q6 -8 14 -6 q-4 8 -14 6z" fill="#78c95a" />
          {[[-6, 5], [5, 4], [0, -2]].map(([dx, dy], i) => (
            <circle key={i} cx={dx} cy={dy} r={1} fill="#e5a12a" />
          ))}
        </g>
      );
    case 'duckling':
      return (
        <g>
          <path d={`M-30 ${top + 22} L-24 ${top + 4} L-14 ${top + 14} L-4 ${top - 2} L6 ${top + 12} L16 ${top} L22 ${top + 14} L30 ${top + 6} L34 ${top + 24} Q0 ${top + 12} -30 ${top + 22}Z`} fill="#fffaf0" />
          <path d={`M-30 ${top + 22} Q0 ${top + 12} 34 ${top + 24}`} stroke="#ead9c0" strokeWidth={3} fill="none" />
        </g>
      );
    case 'llama':
      return (
        <g>
          <path d={LLAMA_KNOT_SH} fill={SPECS.llama.shade} />
          <path d={LLAMA_KNOT} fill={SPECS.llama.base} />
        </g>
      );
    case 'frog':
      return null;
    default:
      return null;
  }
}

/* ───────────────────────── arms ───────────────────────── */

type ArmPose = 'rest' | 'hold' | 'wave' | 'up' | 'swing' | 'tool';
function armPose(mood: CritterMood): ArmPose {
  switch (mood) {
    case 'focus':
    case 'read':
    case 'break':
    case 'eat':
    case 'cook':
    case 'garden':
      return 'hold';
    case 'build':
    case 'paint':
      return 'tool';
    case 'wave':
      return 'wave';
    case 'cheer':
    case 'wake':
      return 'up';
    case 'walk':
      return 'swing';
    default:
      return 'rest';
  }
}

function Limb({ from, to, c, w }: { from: [number, number]; to: [number, number]; c: string; w: number }) {
  return (
    <g>
      <path d={`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`} stroke={line(c)} strokeWidth={w + 9} strokeLinecap="round" />
      <path d={`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`} stroke={c} strokeWidth={w} strokeLinecap="round" />
      <circle cx={to[0]} cy={to[1]} r={w * 0.36} fill="#fff" opacity={0.18} />
    </g>
  );
}

function Arms({ pose, c, cFar, kind }: { pose: ArmPose; c: string; cFar: string; kind: CritterKind }) {
  const flipper = kind === 'penguin' || kind === 'duckling';
  const rx = flipper ? 10 : 11.5;
  const ry = flipper ? 20 : 15;
  const w = flipper ? 19 : 22;
  if (pose === 'hold') {
    return (
      <g>
        <Limb from={[-38, -60]} to={[-24, -66]} c={cFar} w={w} />
        <Limb from={[34, -60]} to={[20, -66]} c={c} w={w} />
      </g>
    );
  }
  if (pose === 'up') {
    return (
      <g>
        <g className="c-arm-l">
          <Limb from={[-34, -72]} to={[-64, -108]} c={cFar} w={w} />
        </g>
        <g className="c-arm-r">
          <Limb from={[30, -72]} to={[60, -108]} c={c} w={w} />
        </g>
      </g>
    );
  }
  if (pose === 'tool') {
    return (
      <g>
        <Limb from={[-38, -60]} to={[-26, -64]} c={cFar} w={w} />
        <Limb from={[32, -70]} to={[60, -90]} c={c} w={w} />
      </g>
    );
  }
  if (pose === 'wave') {
    return (
      <g>
        <ellipse cx={-45} cy={-54} rx={rx} ry={ry} fill={cFar} transform="rotate(22 -45 -54)" {...ol(c)} />
        <g className="m-wave-r">
          <Limb from={[32, -70]} to={[66, -104]} c={c} w={w} />
        </g>
      </g>
    );
  }
  const cls = pose === 'swing' ? 'm-leg' : undefined;
  return (
    <g>
      <g className={cls} style={{ animationDelay: '-0.35s' }}>
        <ellipse cx={-45} cy={-54} rx={rx} ry={ry} fill={cFar} transform="rotate(22 -45 -54)" {...ol(c)} />
      </g>
      <g className={cls}>
        <ellipse cx={41} cy={-54} rx={rx} ry={ry} fill={c} transform="rotate(-22 41 -54)" {...ol(c)} />
      </g>
    </g>
  );
}

/* ───────────────────────── the critter ───────────────────────── */

export function Critter({ kind, mood = 'idle', color, accessory }: { kind: CritterKind; mood?: CritterMood; color?: string; accessory?: string }) {
  const base = SPECS[kind] ?? SPECS.cat;
  // a panda's coat colours its markings (deep enough that it still reads as a panda); everyone else's colours their fur
  const s: Spec = !color ? base : kind === 'panda' ? { ...base, arms: tone(color, -0.3), feet: tone(color, -0.3) } : { ...base, base: color, shade: tone(color, -0.12) };
  if (kind === 'star' || kind === 'cloud') return <Floaty kind={kind} s={s} mood={mood} accessory={accessory} />;

  const clip = `cr${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const sheen = useSheen();
  const walking = mood === 'walk';
  const pose = armPose(mood);
  const eyes = eyeStyle(mood, kind);
  const mouth = mouthFor(mood);
  const armC = s.arms ?? s.base;
  const armFar = s.arms ? tone(s.arms, -0.05) : s.shade;

  // head geometry (frog & capybara are wider and flatter)
  const wide = kind === 'frog' || kind === 'capybara';
  const hcx = -2;
  const hcy = kind === 'frog' ? -124 : -130;
  const hrx = wide ? 66 : kind === 'llama' ? 54 : kind === 'hamster' ? 64 : 61;
  const hry = kind === 'frog' ? 46 : kind === 'capybara' ? 50 : 52;
  const top = hcy - hry; // top of head
  const eyeY = kind === 'frog' ? top - 4 : kind === 'capybara' ? hcy - 12 : hcy + 6;
  const eyeDx = kind === 'frog' ? 30 : kind === 'llama' ? 18 : 22;
  const noseY = kind === 'duckling' || kind === 'penguin' ? hcy + 20 : kind === 'capybara' ? hcy + 18 : hcy + 19;
  const mouthY = kind === 'duckling' || kind === 'penguin' ? hcy + 32 : kind === 'frog' ? hcy + 14 : kind === 'capybara' ? hcy + 34 : hcy + 26;

  const mover =
    mood === 'cheer' || mood === 'play' ? 'c-bounce' : mood === 'happy' ? 'c-wiggle' : walking ? 'm-walk-bob' : mood === 'wake' ? 'c-stretch' : undefined;
  const breath = mood === 'sleep' ? 'c-snooze' : 'm-breathe';
  const headCls = mood === 'sleep' ? 'c-nod' : mood === 'focus' || mood === 'read' || mood === 'build' || mood === 'paint' ? 'm-read-head' : mood === 'eat' ? 'c-munch' : 'm-head';

  return (
    <g className={NOINK}>
      {sheen.defs}
      <ellipse cx={0} cy={2} rx={58} ry={9} fill="#2f4a3a" opacity={0.13} />
      {mood === 'play' && <Ball />}
      <g className={mover}>
        <g className={breath}>
          <BackParts kind={kind} s={s} mood={mood} />
          {/* feet */}
          <g className={walking ? 'm-leg' : undefined} style={{ animationDelay: '-0.35s' }}>
            <ellipse cx={-24} cy={-9} rx={kind === 'frog' ? 21 : 17} ry={11} fill={tone(s.feet, -0.06)} {...ol(s.feet)} />
          </g>
          <g className={walking ? 'm-leg' : undefined}>
            <ellipse cx={22} cy={-9} rx={kind === 'frog' ? 21 : 17} ry={11} fill={s.feet} {...ol(s.feet)} />
            <ellipse cx={18} cy={-13} rx={7} ry={3} fill="#fff" opacity={0.3} />
          </g>
          {/* body */}
          {s.fluffy ? (
            <>
              <path d={LLAMA_BODY} fill={s.shade} {...ol(s.base)} />
              <path d={LLAMA_BODY_HI} fill={s.base} />
              <path d={LLAMA_BODY} fill={sheen.body} pointerEvents="none" />
            </>
          ) : (
            <>
              <ellipse cx={0} cy={-50} rx={48} ry={46} fill={s.shade} {...ol(s.base)} />
              <ellipse cx={-3} cy={-53} rx={45} ry={44} fill={s.base} />
              <ellipse cx={0} cy={-50} rx={48} ry={46} fill={sheen.body} pointerEvents="none" />
            </>
          )}
          <ellipse cx={-3} cy={-42} rx={kind === 'penguin' ? 32 : 27} ry={kind === 'penguin' ? 32 : 25} fill={s.belly} />
          <Stitch d={kind === 'penguin' ? 'M-31 -42 a28 28 0 1 0 56 0 a28 28 0 1 0 -56 0' : 'M-27 -42 a24 22 0 1 0 48 0 a24 22 0 1 0 -48 0'} c={s.belly === '#ffffff' || s.belly === WHITE ? s.shade : s.belly} k={K} opacity={0.55} />
          <Arms pose={pose} c={armC} cFar={armFar} kind={kind} />

          {/* head */}
          <g className={headCls}>
            <Ears kind={kind} s={s} top={top} />
            {kind === 'frog' && (
              <g>
                <circle cx={hcx - eyeDx + 3} cy={top + 2} r={22} fill={s.shade} {...ol(s.base)} />
                <circle cx={hcx + eyeDx + 3} cy={top + 2} r={22} fill={s.shade} {...ol(s.base)} />
                <circle cx={hcx - eyeDx} cy={top} r={21} fill={s.base} />
                <circle cx={hcx + eyeDx} cy={top} r={21} fill={s.base} />
              </g>
            )}
            {kind === 'capybara' ? (
              <>
                <rect x={hcx - hrx + 4} y={top + 3} width={hrx * 2} height={hry * 2} rx={hry * 0.86} fill={s.shade} {...ol(s.base)} />
                <rect x={hcx - hrx} y={top} width={hrx * 2} height={hry * 2 - 2} rx={hry * 0.86} fill={s.base} />
                <rect x={hcx - hrx} y={top} width={hrx * 2 + 4} height={hry * 2 + 3} rx={hry * 0.86} fill={sheen.head} pointerEvents="none" />
              </>
            ) : (
              <>
                <ellipse cx={hcx + 3} cy={hcy + 3} rx={hrx} ry={hry} fill={s.shade} {...ol(s.base)} />
                <ellipse cx={hcx} cy={hcy} rx={hrx - 1} ry={hry - 2} fill={s.base} />
                <ellipse cx={hcx + 1.5} cy={hcy + 1.5} rx={hrx} ry={hry} fill={sheen.head} pointerEvents="none" />
              </>
            )}
            {/* soft top highlight */}
            <path d={`M${hcx - hrx * 0.62} ${hcy - hry * 0.52} Q${hcx - hrx * 0.2} ${hcy - hry * 0.92} ${hcx + hrx * 0.2} ${hcy - hry * 0.86}`} stroke="#fff" strokeOpacity={0.22} strokeWidth={6} strokeLinecap="round" fill="none" />
            <defs>
              <clipPath id={clip}>
                {kind === 'capybara' ? <rect x={hcx - hrx} y={top} width={hrx * 2} height={hry * 2 - 2} rx={hry * 0.86} /> : <ellipse cx={hcx} cy={hcy} rx={hrx - 1} ry={hry - 2} />}
              </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
              <FaceMarks kind={kind} s={s} cy={hcy} />
            </g>
            {kind === 'frog' && (
              <g>
                <circle cx={hcx - eyeDx} cy={top} r={13} fill="#fff" />
                <circle cx={hcx + eyeDx} cy={top} r={13} fill="#fff" />
              </g>
            )}
            {kind === 'dog' && (
              <g>
                <g className="m-ear m-ear-far">
                  <path d={`M-48 ${top + 14} C-74 ${top + 16} -78 ${top + 66} -60 ${top + 78} C-50 ${top + 84} -40 ${top + 60} -36 ${top + 30} Z`} fill={s.inner} {...ol(s.inner!)} />
                </g>
                <g className="m-ear">
                  <path d={`M44 ${top + 14} C70 ${top + 16} 74 ${top + 66} 56 ${top + 78} C46 ${top + 84} 36 ${top + 60} 32 ${top + 30} Z`} fill={s.inner} {...ol(s.inner!)} />
                </g>
              </g>
            )}
            <Eye x={hcx - eyeDx} y={eyeY} style={eyes} r={kind === 'frog' ? 0.9 : 1} light={kind === 'panda'} />
            <Eye x={hcx + eyeDx} y={eyeY} style={eyes} r={kind === 'frog' ? 0.9 : 1} light={kind === 'panda'} />
            <Nose kind={kind} x={hcx} y={noseY} />
            {kind === 'frog' ? (
              mouth === 'open' ? (
                <Mouth x={hcx} y={mouthY} style="open" s={1.3} />
              ) : (
                <path d={`M${hcx - 22} ${mouthY - 2} Q${hcx} ${mouthY + 12} ${hcx + 22} ${mouthY - 2}`} stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
              )
            ) : kind === 'duckling' || kind === 'penguin' ? (
              mouth === 'yawn' || mouth === 'o' ? <Mouth x={hcx} y={mouthY} style={mouth} s={0.8} /> : null
            ) : (
              <Mouth x={hcx} y={mouthY} style={mouth} />
            )}
            {kind === 'cat' && (
              <g stroke={tone(s.shade, -0.1)} strokeWidth={2} strokeLinecap="round" opacity={0.7}>
                <path d={`M${hcx - 46} ${noseY + 2} h-14 M${hcx - 46} ${noseY + 9} l-13 4`} />
                <path d={`M${hcx + 46} ${noseY + 2} h14 M${hcx + 46} ${noseY + 9} l13 4`} />
              </g>
            )}
            <Cheeks y={kind === 'frog' ? hcy + 4 : eyeY + 16} dx={kind === 'frog' ? 42 : kind === 'llama' ? 32 : 40} />
            <HeadTop kind={kind} top={top} />
            <Accessory kind={kind} accessory={accessory} headTop={kind === 'frog' ? top - 20 : top} />
          </g>

          {/* held props, in front of everything */}
          {(mood === 'focus' || mood === 'read') && <Book tint={mood === 'read' ? '#9d86d6' : '#7cc46b'} turning={mood === 'read'} />}
          {mood === 'break' && <Mug />}
          {mood === 'eat' && <Snack kind={s.snack} />}
          {mood === 'cook' && <CookPot />}
          {mood === 'garden' && <WateringCan />}
          {mood === 'build' && <Hammer />}
          {mood === 'paint' && <PaintKit />}
          {pose === 'hold' && (
            <g>
              <ellipse cx={-26} cy={-62} rx={9} ry={8} fill={armFar} {...ol(armC)} />
              <ellipse cx={22} cy={-62} rx={9} ry={8} fill={armC} {...ol(armC)} />
            </g>
          )}
          {pose === 'tool' && <ellipse cx={-26} cy={-62} rx={9} ry={8} fill={armFar} {...ol(armC)} />}
        </g>
      </g>
      {mood === 'sleep' && <Zzz />}
      {mood === 'happy' && (
        <g>
          <Heart x={-62} y={-172} />
          <Heart x={66} y={-150} d={1.2} />
        </g>
      )}
      {(mood === 'cheer' || mood === 'play') && (
        <g>
          <Sparkle x={-72} y={-170} s={1.3} />
          <Sparkle x={74} y={-182} s={1} c="#f78fa7" d={1} />
          <Sparkle x={-60} y={-120} s={0.8} c="#9ed8f7" d={1.8} />
        </g>
      )}
    </g>
  );
}

/** Star and cloud: floating friends with the same face language. */
function Floaty({ kind, s, mood, accessory }: { kind: 'star' | 'cloud'; s: Spec; mood: CritterMood; accessory?: string }) {
  const eyes = eyeStyle(mood, kind);
  const mouth = mouthFor(mood);
  const cy = -88;
  const sheen = useSheen();
  return (
    <g className={NOINK}>
      {sheen.defs}
      <ellipse cx={0} cy={2} rx={36} ry={6} fill="#2f4a3a" opacity={0.09} />
      <g className={mood === 'cheer' || mood === 'play' ? 'c-bounce' : 'c-float'}>
        <g className={mood === 'sleep' ? 'c-snooze' : 'm-breathe'}>
          {kind === 'star' ? (
            <>
              <path d={STAR_SH} fill={s.shade} {...ol(s.base)} />
              <path d={STAR} fill={s.base} />
              <path d={STAR_SH} fill={sheen.body} pointerEvents="none" />
              <path d="M-30 -132 Q-12 -150 6 -146" stroke="#fff" strokeOpacity={0.5} strokeWidth={7} strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <path d={CLOUD_SH} fill={s.shade} {...ol(s.shade)} />
              <path d={CLOUD} fill={s.base} />
              <path d={CLOUD_SH} fill={sheen.body} pointerEvents="none" />
              <path d="M-40 -126 Q-20 -140 0 -136" stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" />
            </>
          )}
          <Eye x={-20} y={cy} style={eyes} />
          <Eye x={18} y={cy} style={eyes} />
          <Mouth x={-1} y={cy + 18} style={mouth} />
          <Cheeks y={cy + 12} dx={34} x={-1} />
          {(mood === 'focus' || mood === 'read') && <g transform="translate(0 -6)"><Book tint={mood === 'read' ? '#9d86d6' : '#7cc46b'} turning={mood === 'read'} /></g>}
          {mood === 'break' && <g transform="translate(0 -8)"><Mug /></g>}
          {kind === 'cloud' && mood === 'idle' && (
            <path className="c-drop" d="M30 -30 q6 9 0 13 q-6 -4 0 -13z" fill="#9ed8f7" />
          )}
          <Accessory kind={kind} accessory={accessory} headTop={kind === 'star' ? -150 : -140} />
        </g>
      </g>
      {mood === 'sleep' && <Zzz />}
      {(mood === 'cheer' || mood === 'happy') && (
        <g>
          <Sparkle x={-66} y={-150} s={1.2} />
          <Sparkle x={64} y={-160} s={1} c="#f78fa7" d={1} />
        </g>
      )}
    </g>
  );
}

/** Standalone portrait (own <svg>), sized by width. */
export function CritterArt({ kind, mood, accessory, color, size = 120, className, style, label }: { kind: CritterKind; mood?: CritterMood; accessory?: string; color?: string; size?: number; className?: string; style?: CSSProperties; label?: ReactNode }) {
  return (
    <svg viewBox="-96 -262 192 274" width={size} height={(size * 274) / 192} className={className} style={style} role={label ? 'img' : undefined} aria-label={typeof label === 'string' ? label : undefined} aria-hidden={label ? undefined : true}>
      <Critter kind={kind} mood={mood} accessory={accessory} color={color} />
    </svg>
  );
}
