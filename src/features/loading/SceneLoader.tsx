/**
 * Lightweight loaders for moving around inside StudyLand.
 *
 * The first load shows the panda badge (BootLoader); a public page that is
 * still downloading shows the same badge as an overlay. Inside the app, a page
 * that still has to download shows one small, quiet vignette in the content
 * area (the sidebar and top bar stay put), and only after a short delay, so
 * cached pages never flash anything:
 *
 *   land  → My Land: a sprout pushes up on a tiny island
 *   town  → Town: the llama walks while little houses scroll past
 *   focus → Focus: the panda reads on its cushion
 *   room  → study rooms: friends pop in around the table
 *   page  → anything else: the island sprout
 *
 * Town and My Land are the two big environments, so switching into either
 * also lets a soft cloud veil drift across, like walking from one to the other.
 */
import type { ReactNode } from 'react';
import { Llama, PandaReading } from '@/world/mascots';
import { C } from './art';
import './loading.css';

export type SceneKind = 'land' | 'town' | 'focus' | 'room' | 'page';

export function sceneFor(path: string): SceneKind {
  if (path.startsWith('/app/town')) return 'town';
  if (path.startsWith('/app/focus')) return 'focus';
  if (path.startsWith('/app/study') || path.startsWith('/join') || path === '/app/community' || path.startsWith('/app/community/rooms')) return 'room';
  if (path === '/app' || path === '/app/' || /^\/app\/(build|upgrades|companions|avatar)/.test(path)) return 'land';
  return 'page';
}

const LABEL: Record<SceneKind, string> = {
  land: 'Opening My Land',
  town: 'Walking into town',
  focus: 'Clearing your desk',
  room: 'Joining the study room',
  page: 'One moment',
};

export function SceneLoader({ kind = 'page', label, overlay, compact, delay = 0.18 }: { kind?: SceneKind; label?: string; overlay?: boolean; compact?: boolean; delay?: number }) {
  const text = label ?? LABEL[kind];
  return (
    <div className={`sc-wrap ${overlay ? 'is-overlay' : ''} ${compact ? 'is-compact' : ''}`} role="status" aria-live="polite" style={{ ['--sc-delay' as string]: `${delay}s` }}>
      {(kind === 'town' || kind === 'land') && !overlay && !compact && <Veil />}
      {overlay ? (
        <>
          <img src="/icon.svg" alt="" className="sc-badge" />
          <span className="sr-only">{text}</span>
        </>
      ) : (
      <div className="sc-in">
        {kind === 'town' ? <Town /> : kind === 'focus' ? <Focus /> : kind === 'room' ? <Room /> : <Sprout />}
        <span className="sc-label">
          {text}
          <span className="sc-dots" aria-hidden>
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </span>
      </div>
      )}
    </div>
  );
}

function Art({ vb, children }: { vb: string; children: ReactNode }) {
  return (
    <svg viewBox={vb} className="sc-art" aria-hidden>
      {children}
    </svg>
  );
}

function MiniIsland() {
  return (
    <g>
      <path d="M-82 4 A82 22 0 0 0 82 4 C76 26 50 42 30 54 C16 62 8 74 0 74 C-10 72 -22 60 -36 52 C-56 40 -78 26 -82 4Z" fill={C.earth} />
      <path d="M20 22 C44 20 66 14 80 8 C74 28 52 42 30 54 C20 60 12 70 6 72 C12 54 16 38 20 22Z" fill={C.earthShade} />
      <path d="M-84 0 A84 22 0 0 0 84 0 L83 8 A83 24 0 0 1 -83 8Z" fill={C.grassLip} />
      <ellipse cx={0} cy={0} rx={84} ry={21} fill={C.grassTop} />
      <ellipse cx={-12} cy={-4} rx={60} ry={12} fill={C.grassLight} opacity={0.55} />
    </g>
  );
}

function Sprout() {
  return (
    <Art vb="-110 -120 220 200">
      <g className="sc-bob">
        <MiniIsland />
        <path d="M-14 2 Q-7 -5 0 -5 Q7 -5 14 2Z" fill={C.earthShade} />
        <g className="sc-grow">
          <path d="M0 -2 C-3 -24 4 -40 1 -62" stroke={C.leaf} strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d="M1 -40 C7 -50 19 -52 27 -45 C19 -38 7 -37 1 -40Z" fill={C.leaf} />
          <path d="M0 -28 C-6 -37 -17 -39 -25 -33 C-17 -26 -6 -25 0 -28Z" fill={C.leafLight} />
          <g transform="translate(1 -66)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx={0} cy={-5} rx={3.8} ry={5.4} fill={C.pink} transform={`rotate(${a})`} />
            ))}
            <circle r={3} fill={C.gold} />
          </g>
        </g>
      </g>
    </Art>
  );
}

function House({ x, c, roof, s = 1 }: { x: number; c: string; roof: string; s?: number }) {
  return (
    <g transform={`translate(${x} 0) scale(${s})`}>
      <rect x={-16} y={-26} width={32} height={26} rx={3} fill={c} />
      <path d="M-20 -24 L0 -44 L20 -24Z" fill={roof} />
      <rect x={-4} y={-14} width={8} height={14} rx={2} fill="#8f5634" />
      <rect x={-12} y={-20} width={6} height={6} rx={1.5} fill="#fff4cf" />
    </g>
  );
}

function Town() {
  const strip = (dx: number) => (
    <g transform={`translate(${dx} 0)`}>
      <House x={20} c="#ffe3cf" roof={C.coral} />
      <circle cx={58} cy={-18} r={14} fill={C.leaf} />
      <rect x={56} y={-6} width={4} height={8} fill={C.trunk} />
      <House x={96} c="#d8ecff" roof="#6f86b3" s={1.15} />
      <House x={146} c="#fff4cf" roof={C.leafDark} s={0.9} />
      <circle cx={182} cy={-14} r={11} fill={C.leafLight} />
      <rect x={181} y={-4} width={3} height={6} fill={C.trunk} />
    </g>
  );
  return (
    <Art vb="-110 -150 220 170">
      <defs>
        <clipPath id="sc-town-clip">
          <rect x={-108} y={-150} width={216} height={170} rx={20} />
        </clipPath>
      </defs>
      <g clipPath="url(#sc-town-clip)">
        <g transform="translate(-110 -6)">
          <g className="sc-strip" style={{ ['--d' as string]: '9s' }}>
            {strip(0)}
            {strip(200)}
          </g>
        </g>
        <rect x={-120} y={-6} width={240} height={30} fill="#f6e2b3" />
        <path d="M-120 -6 H120" stroke={C.grassLip} strokeWidth={5} />
      </g>
      <g transform="translate(-4 4) scale(0.42)">
        <Llama mood="walk" sparks={false} />
      </g>
    </Art>
  );
}

function Focus() {
  return (
    <Art vb="-130 -210 260 230">
      <PandaReading />
    </Art>
  );
}

function Head({ kind }: { kind: 'panda' | 'llama' | 'kid' }) {
  if (kind === 'panda')
    return (
      <g>
        <circle cx={-15} cy={-40} r={8} fill={C.pandaBlack} />
        <circle cx={15} cy={-40} r={8} fill={C.pandaBlack} />
        <ellipse cx={0} cy={-24} rx={21} ry={19} fill={C.pandaWhite} />
        <ellipse cx={-8} cy={-24} rx={5} ry={6.5} fill={C.pandaBlack} transform="rotate(28 -8 -24)" />
        <ellipse cx={8} cy={-24} rx={5} ry={6.5} fill={C.pandaBlack} transform="rotate(-28 8 -24)" />
        <circle cx={-8} cy={-25} r={1.8} fill="#fff" />
        <circle cx={8} cy={-25} r={1.8} fill="#fff" />
        <ellipse cx={0} cy={-17} rx={2.6} ry={1.8} fill={C.pandaBlack} />
      </g>
    );
  if (kind === 'llama')
    return (
      <g>
        <ellipse cx={-10} cy={-50} rx={4.5} ry={11} fill="#f2e0c4" transform="rotate(-14 -10 -50)" />
        <ellipse cx={10} cy={-50} rx={4.5} ry={11} fill="#fdf3e2" transform="rotate(14 10 -50)" />
        <ellipse cx={0} cy={-26} rx={19} ry={18} fill="#fdf3e2" />
        <ellipse cx={0} cy={-42} rx={11} ry={7} fill="#fdf3e2" />
        <ellipse cx={0} cy={-19} rx={10} ry={6.5} fill="#fffaf1" />
        <circle cx={-7} cy={-29} r={2.2} fill="#3a2b28" />
        <circle cx={7} cy={-29} r={2.2} fill="#3a2b28" />
        <ellipse cx={-12} cy={-21} rx={3.6} ry={2.2} fill={C.cheek} />
        <ellipse cx={12} cy={-21} rx={3.6} ry={2.2} fill={C.cheek} />
      </g>
    );
  return (
    <g>
      <ellipse cx={0} cy={-24} rx={18} ry={18} fill="#ffe3cf" />
      <path d="M-19 -24 C-20 -44 20 -44 19 -24 C14 -34 -6 -36 -19 -24Z" fill="#5b4036" />
      <circle cx={-6} cy={-22} r={2} fill="#3a2b28" />
      <circle cx={6} cy={-22} r={2} fill="#3a2b28" />
      <path d="M-3 -15 q3 3 6 0" stroke="#3a2b28" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <ellipse cx={-11} cy={-16} rx={3.4} ry={2} fill={C.cheek} />
      <ellipse cx={11} cy={-16} rx={3.4} ry={2} fill={C.cheek} />
    </g>
  );
}

function Room() {
  const seats: Array<{ x: number; kind: 'panda' | 'llama' | 'kid'; d: string }> = [
    { x: -56, kind: 'llama', d: '0s' },
    { x: 0, kind: 'kid', d: '0.35s' },
    { x: 56, kind: 'panda', d: '0.7s' },
  ];
  return (
    <Art vb="-110 -110 220 140">
      {/* warm lamp light */}
      <ellipse cx={0} cy={-6} rx={100} ry={44} fill="#ffe9a8" opacity={0.35} />
      {seats.map((s) => (
        <g key={s.x} transform={`translate(${s.x} 0)`}>
          <g className="sc-pop" style={{ animationDelay: s.d }}>
            <Head kind={s.kind} />
          </g>
        </g>
      ))}
      {/* the table, books and a little lamp */}
      <rect x={-96} y={-2} width={192} height={14} rx={7} fill="#b9784c" />
      <rect x={-96} y={-2} width={192} height={5} rx={2.5} fill="#d89a66" />
      <rect x={-70} y={-10} width={26} height={8} rx={2} fill={C.coral} />
      <rect x={-14} y={-9} width={28} height={7} rx={2} fill="#5ab4f0" />
      <rect x={44} y={-10} width={24} height={8} rx={2} fill={C.gold} />
      <path d="M86 -2 v-26 M78 -30 h16 l-4 -10 h-8z" stroke="#8f5634" strokeWidth={3} fill={C.gold} strokeLinejoin="round" />
    </Art>
  );
}

function Veil() {
  return (
    <div className="sc-veil" aria-hidden>
      <div style={{ top: '18%', left: '0%' }}>
        <svg viewBox="0 0 210 96" style={{ width: '100%' }}>
          <g fill="#fff" opacity={0.9}>
            <circle cx={46} cy={62} r={28} />
            <circle cx={86} cy={46} r={38} />
            <circle cx={132} cy={52} r={32} />
            <circle cx={168} cy={66} r={22} />
            <rect x={40} y={60} width={134} height={28} rx={14} />
          </g>
        </svg>
      </div>
      <div style={{ top: '52%', left: '40%', animationDelay: '0.15s' }}>
        <svg viewBox="0 0 210 96" style={{ width: '100%' }}>
          <g fill="#fff" opacity={0.75}>
            <circle cx={46} cy={62} r={28} />
            <circle cx={86} cy={46} r={38} />
            <circle cx={132} cy={52} r={32} />
            <rect x={40} y={60} width={110} height={28} rx={14} />
          </g>
        </svg>
      </div>
    </div>
  );
}
