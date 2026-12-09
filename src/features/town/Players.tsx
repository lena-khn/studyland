/**
 * Real people walking around town, each with their own avatar and companion.
 *
 * React renders a player only when they join, leave, change pose or emote.
 * Movement runs in a single requestAnimationFrame loop that writes transforms
 * straight to the DOM, interpolating along the shared walk path (see
 * pathing.ts / multiplayer.ts), so 20+ walkers stay cheap.
 *
 * Pets trail their owner along the same path and settle beside them; at night
 * an idle pet curls up asleep.
 */
import { memo, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Avatar, Companion, type Pose } from '@/assets/characters';
import { iso } from '@/engine/iso';
import { pathLength, pointAt, type Pt } from './pathing';
import { WALK_SPEED, type EmoteEvent, type Motion, type PlayerSnapshot } from './multiplayer';

const PET_LAG = 0.65; // tiles behind the owner
const PET_OFFSET: Pt = [0.42, 0.3];

export interface PlayerEntry {
  snap: PlayerSnapshot;
  isMe: boolean;
  leaving?: boolean;
  /** friends get a softer pink tag */
  friend?: boolean;
}

interface Props {
  players: PlayerEntry[];
  motions: MutableRefObject<Map<string, Motion>>;
  emotes: EmoteEvent[];
  night: boolean;
  onSelect: (id: string) => void;
  /** fired once when a walk finishes (for re-publishing presence) */
  onArrive: (id: string, at: Pt, then: Motion['then']) => void;
  /** called every frame with my position (camera follow) */
  onMyPosition?: (x: number, y: number) => void;
}

function positions(snap: PlayerSnapshot, m: Motion | undefined, now: number) {
  if (!m) {
    return { x: snap.x, y: snap.y, px: snap.x + PET_OFFSET[0], py: snap.y + PET_OFFSET[1], left: false, walking: false, petWalking: false, done: true };
  }
  const d = ((now - m.t0) / 1000) * WALK_SPEED;
  const p = pointAt(m.path, d);
  const end = m.path[m.path.length - 1];
  const petPath: Pt[] = [...m.path, [end[0] + PET_OFFSET[0], end[1] + PET_OFFSET[1]]];
  const pd = d - PET_LAG;
  const pp = pointAt(petPath, Math.max(0, pd));
  const petDone = pd >= pathLength(petPath);
  return { x: p.x, y: p.y, px: pp.x, py: pp.y, left: p.dx - p.dy < 0, walking: !p.done, petWalking: !petDone && pd > 0, done: p.done && petDone };
}

export const PlayersLayer = memo(function PlayersLayer({ players, motions, emotes, night, onSelect, onArrive, onMyPosition }: Props) {
  const bodies = useRef(new Map<string, SVGGElement>());
  const pets = useRef(new Map<string, SVGGElement>());
  const flips = useRef(new Map<string, SVGGElement>());
  const [walking, setWalking] = useState<Record<string, boolean>>({});
  const walkingRef = useRef(walking);
  walkingRef.current = walking;
  const arrived = useRef(new Set<Motion>());
  const playersRef = useRef(players);
  playersRef.current = players;
  const cb = useRef({ onArrive, onMyPosition });
  cb.current = { onArrive, onMyPosition };

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      let changed: Record<string, boolean> | null = null;
      for (const { snap, isMe } of playersRef.current) {
        const m = motions.current.get(snap.id);
        const p = positions(snap, m, now);
        const body = bodies.current.get(snap.id);
        const pet = pets.current.get(snap.id);
        const flip = flips.current.get(snap.id);
        if (body) {
          const [sx, sy] = iso(p.x, p.y, 0);
          body.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
        }
        if (pet) {
          const [px, py] = iso(p.px, p.py, 0);
          pet.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
        }
        if (flip && p.walking) flip.setAttribute('transform', p.left ? 'scale(-1 1)' : '');
        const w = p.walking || p.petWalking;
        if (!!walkingRef.current[snap.id] !== w) (changed ??= { ...walkingRef.current })[snap.id] = w;
        if (m && p.done && !arrived.current.has(m)) {
          arrived.current.add(m);
          const end = m.path[m.path.length - 1];
          cb.current.onArrive(snap.id, end, m.then);
        }
        if (isMe) cb.current.onMyPosition?.(p.x, p.y);
      }
      if (changed) {
        walkingRef.current = changed;
        setWalking(changed);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motions]);

  // painter's order by where people are standing (good enough between renders)
  const sorted = [...players].sort((a, b) => a.snap.x + a.snap.y - (b.snap.x + b.snap.y));
  const now = performance.now();

  return (
    <g>
      <style>{PLAYER_CSS}</style>
      {sorted.map(({ snap, isMe, leaving, friend }) => {
        const isWalking = !!walking[snap.id];
        const m = motions.current.get(snap.id);
        const busy = !m || arrived.current.has(m);
        const emote = emotes.find((e) => e.id === snap.id && now - e.at < 2800);
        const pose: Pose = isWalking && !busy ? 'walk' : emote?.emote === 'wave' ? 'wave' : emote?.emote === 'cheer' ? 'cheer' : snap.action === 'sit' ? 'sit' : snap.action === 'study' ? 'read' : snap.action === 'wave' ? 'wave' : 'stand';
        const petMood = isWalking ? 'walk' : night ? 'sleep' : emote ? 'happy' : 'idle';
        const p0 = positions(snap, m, now);
        const [bx, by] = iso(p0.x, p0.y, 0);
        const [px, py] = iso(p0.px, p0.py, 0);
        return (
          <g key={snap.id} className={leaving ? 'pl-leave' : 'pl-enter'}>
            {snap.pet && (
              <g
                ref={(el) => {
                  if (el) pets.current.set(snap.id, el);
                  else pets.current.delete(snap.id);
                }}
                transform={`translate(${px} ${py})`}
                pointerEvents="none"
              >
                <ellipse rx={9} ry={3.5} fill="#2f4a3a" opacity={0.14} />
                <g transform="scale(0.62)" className={isWalking ? 'pl-hop' : undefined}>
                  <Companion kind={snap.pet.kind} mood={petMood} accessory={snap.pet.accessory} coat={snap.pet.coat} />
                </g>
                {petMood === 'sleep' && <Zzz x={8} y={-18} />}
              </g>
            )}
            <g
              ref={(el) => {
                if (el) bodies.current.set(snap.id, el);
                else bodies.current.delete(snap.id);
              }}
              transform={`translate(${bx} ${by})`}
              data-hit
              role="button"
              tabIndex={0}
              aria-label={isMe ? 'You' : `${snap.name}${snap.username ? ` (@${snap.username})` : ''}, ${STATUS_LABEL[snap.status]}`}
              className="tw-hit"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(snap.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(snap.id);
                }
              }}
            >
              <ellipse rx={11} ry={4.5} fill="#2f4a3a" opacity={0.16} />
              {isMe && <ellipse rx={15} ry={6.5} fill="none" stroke="#fff" strokeWidth={2} opacity={0.85} className="pl-ring" />}
              <g
                ref={(el) => {
                  if (el) flips.current.set(snap.id, el);
                  else flips.current.delete(snap.id);
                }}
              >
                <g className={isWalking ? 'pl-step' : 'anim-breathe'}>
                  <Avatar cfg={snap.avatar} pose={pose} scale={0.72} />
                </g>
              </g>
              <NameTag name={isMe ? 'You' : snap.name} me={isMe} friend={friend} status={snap.status} />
              {emote && <EmoteBubble key={emote.at} emote={emote.emote} />}
            </g>
          </g>
        );
      })}
    </g>
  );
});

const STATUS_LABEL: Record<PlayerSnapshot['status'], string> = { exploring: 'exploring', focusing: 'focusing', break: 'on a break', resting: 'resting' };

function NameTag({ name, me, friend, status }: { name: string; me: boolean; friend?: boolean; status: PlayerSnapshot['status'] }) {
  const size = 8.5;
  const text = name.slice(0, 16);
  const w = text.length * size * 0.6 + 26;
  const fill = me ? '#f9bdd1' : friend ? '#ffe3ec' : '#fffaf3';
  const ring = me ? '#e58aab' : friend ? '#f3b3c8' : '#d9ccb8';
  const dot = status === 'focusing' ? 'var(--sl-accent-bright)' : status === 'break' ? '#6cb9d8' : '#f2bd4b';
  return (
    <g transform="translate(0 -66)" pointerEvents="none">
      <rect x={-w / 2} y={-size - 2} width={w} height={size * 2 + 2} rx={size + 1} fill={fill} stroke={ring} strokeWidth={1.4} />
      <circle cx={-w / 2 + 9} cy={-1} r={3} fill={dot} />
      {status === 'focusing' && <path d={`M${w / 2 - 12} -5 h4 q2 0 2 2 v6 q0 -2 -2 -2 h-4z M${w / 2 - 4} -5 h-4`} fill="#7cc46b" />}
      <text x={4} textAnchor="middle" y={size * 0.36} fontSize={size} fontWeight={800} fill="#39473e" style={{ fontFamily: 'var(--font-display)' }}>
        {text}
      </text>
    </g>
  );
}

function Zzz({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="#9fb6e0" fontSize={7} fontWeight={900} style={{ fontFamily: 'var(--font-display)' }}>
      <text className="anim-zzz">z</text>
      <text x={5} y={-6} fontSize={9} className="anim-zzz" style={{ animationDelay: '0.8s' }}>
        z
      </text>
    </g>
  );
}

/** Little hand-drawn emote icons (no emoji, so they match the illustration style). */
export function EmoteIcon({ emote, size = 16 }: { emote: string; size?: number }) {
  const s = size / 16;
  const body = (() => {
    switch (emote) {
      case 'heart':
        return <path d="M8 13.5 C2 9.5 1.5 6.5 3 4.6 C4.6 2.7 7 3.4 8 5.2 C9 3.4 11.4 2.7 13 4.6 C14.5 6.5 14 9.5 8 13.5Z" fill="#f2849f" />;
      case 'sparkle':
        return (
          <g fill="#f5c542">
            <path d="M8 1.5 L9.4 6.6 L14.5 8 L9.4 9.4 L8 14.5 L6.6 9.4 L1.5 8 L6.6 6.6Z" />
            <circle cx={13} cy={3} r={1.2} fill="#b9a6f0" />
          </g>
        );
      case 'laugh':
        return (
          <g>
            <circle cx={8} cy={8} r={6.5} fill="#ffd86b" />
            <path d="M4.8 6.8 q1 -1.2 2 0 M9.2 6.8 q1 -1.2 2 0" stroke="#6b5246" strokeWidth={1.1} fill="none" strokeLinecap="round" />
            <path d="M4.8 9 q3.2 4.2 6.4 0z" fill="#e5577f" />
          </g>
        );
      case 'cheer':
        return (
          <g>
            <path d="M3 13 L6 4 L12 10Z" fill="#f7a7bf" />
            <circle cx={11} cy={3.5} r={1.3} fill="#7cc46b" />
            <circle cx={13.5} cy={7} r={1.1} fill="#6cb9d8" />
            <circle cx={9} cy={1.8} r={1} fill="#f5c542" />
          </g>
        );
      case 'sleepy':
        return (
          <g fill="#8eaad0" fontWeight={900} style={{ fontFamily: 'var(--font-display)' }}>
            <text x={2} y={13} fontSize={9}>
              z
            </text>
            <text x={8} y={8} fontSize={7}>
              z
            </text>
          </g>
        );
      case 'book':
        return (
          <g>
            <path d="M2 4 q3 -1.5 6 0 v9 q-3 -1.5 -6 0z" fill="#9fd3a6" />
            <path d="M14 4 q-3 -1.5 -6 0 v9 q3 -1.5 6 0z" fill="#7cc46b" />
          </g>
        );
      case 'coffee':
        return (
          <g>
            <path d="M3 6 h8 v4.5 q0 3 -4 3 q-4 0 -4 -3z" fill="#f2a07b" />
            <path d="M11 7.2 q3 0 2.4 2.4 q-.5 1.6 -2.6 1.4" stroke="#f2a07b" strokeWidth={1.4} fill="none" />
            <path d="M5.5 4.5 q-1 -1.5 0 -3 M8.5 4.5 q-1 -1.5 0 -3" stroke="#c9b8a6" strokeWidth={1} fill="none" strokeLinecap="round" />
          </g>
        );
      default: // wave
        return (
          <g>
            <path d="M5 14 q-3 -3 -2.4 -6.5 l1 -3 q.6 -1 1.4 -.3 l.6 3 l.3 -5.2 q.5 -1.2 1.5 0 l.3 5 l.6 -5.6 q.6 -1.1 1.5 0 l.1 5.8 l1 -3.8 q.7 -1 1.4 .2 l-.4 6 q-.6 3.4 -4 4.4z" fill="#ffd8b8" stroke="#d9a77c" strokeWidth={0.8} />
            <path d="M13 2 q1.6 1.2 1.6 3 M1.5 4 q-.6 1.4 .2 3" stroke="#a8dcb6" strokeWidth={1} fill="none" strokeLinecap="round" />
          </g>
        );
    }
  })();
  return <g transform={`scale(${s})`}>{body}</g>;
}

function EmoteBubble({ emote }: { emote: string }) {
  return (
    <g transform="translate(14 -82)" className="pl-pop" pointerEvents="none">
      <path d="M-13 -13 h26 q5 0 5 5 v12 q0 5 -5 5 h-14 l-6 5 l1 -5 h-7 q-5 0 -5 -5 v-12 q0 -5 5 -5z" fill="#fffdf6" stroke="#e9dccb" strokeWidth={1.3} />
      <g transform="translate(-8 -10)">
        <EmoteIcon emote={emote} />
      </g>
    </g>
  );
}

const PLAYER_CSS = `
.pl-enter { animation: pl-in .5s cubic-bezier(.2,.8,.3,1.2) both; }
.pl-leave { animation: pl-out .65s ease forwards; pointer-events: none; }
@keyframes pl-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes pl-out { to { opacity: 0; } }
.pl-step { animation: m-walk-bob .5s ease-in-out infinite; }
.pl-hop { animation: m-walk-bob .42s ease-in-out infinite; }
.pl-pop { animation: sl-pop .35s ease both; transform-box: fill-box; transform-origin: 30% 100%; }
.pl-ring { animation: sl-shimmer 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .pl-step, .pl-hop, .pl-ring { animation: none !important; } }
`;
