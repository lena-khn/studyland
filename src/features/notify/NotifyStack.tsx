/**
 * The notification stack: small paper cards in the landing's ink style, each
 * with your companion peeking out of a porthole and doing something that fits
 * the moment (a hop, a wave, a slow breath, a stretch, a little bloom).
 *
 * Placement: bottom-right on wide screens (above the floating timer), just above the dock on phones. It
 * never sits over a countdown: after every change it measures itself against
 * every `[role="timer"]` on the page and moves to the other side if they meet.
 * Cards leave on their own only while the tab is visible and not hovered.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Coffee, Flag, Mail, Moon, Pause, Play, Sparkles, Users, X, type LucideIcon } from 'lucide-react';
import { Companion } from '@/assets/characters';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { PointCoin } from '@/components/brand';
import { cn } from '@/lib/utils';
import { useNotify, type Note, type NoteIcon } from './store';
import './notify.css';

const ICONS: Record<Exclude<NoteIcon, 'coin'>, LucideIcon> = { play: Play, pause: Pause, sparkle: Sparkles, coffee: Coffee, moon: Moon, bell: Bell, mail: Mail, users: Users, flag: Flag };

type Side = 'left' | 'right';

export function NotifyStack() {
  const notes = useNotify((s) => s.notes);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const ref = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side>('right');
  const flipped = useRef<unknown>(null);

  // keep clear of any countdown on screen (one flip per change, so it can't ping-pong)
  useLayoutEffect(() => {
    const check = () => {
      const el = ref.current;
      if (!el || !notes.length || flipped.current === notes) return;
      const box = el.getBoundingClientRect();
      const hits = (r: DOMRect) => r.width > 0 && !(r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom);
      const timers = [...document.querySelectorAll<HTMLElement>('[role="timer"]')].filter((t) => !el.contains(t));
      if (timers.some((t) => hits(t.getBoundingClientRect()))) {
        flipped.current = notes;
        setSide((s) => (s === 'left' ? 'right' : 'left'));
      }
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [notes]);

  return (
    <div
      ref={ref}
      className={cn('sl-notes pointer-events-none fixed z-[70] flex flex-col-reverse gap-2.5', side === 'left' ? 'sl-notes-left' : 'sl-notes-right')}
      role="region"
      aria-label="Notifications"
    >
      <AnimatePresence initial={false}>
        {/* a card replaced within its group (pause → resume) keeps its slot and just changes */}
        {[...notes].reverse().map((n) => (
          <Card key={n.group ?? n.id} note={n} reduced={reduced} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Card({ note, reduced }: { note: Note; reduced: boolean }) {
  const dismiss = useNotify((s) => s.dismiss);
  const companion = useGame((s) => s.companion);
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useRef(note.ttl);
  const bar = useRef<HTMLSpanElement>(null);

  // the countdown to leaving runs only while you can see it
  useEffect(() => {
    left.current = note.ttl;
  }, [note.ttl, note.key]);
  useEffect(() => {
    if (note.sticky) return;
    let last = performance.now();
    const iv = window.setInterval(() => {
      const t = performance.now();
      const dt = t - last;
      last = t;
      if (hover || document.visibilityState !== 'visible') return;
      left.current -= dt;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, left.current / note.ttl)})`;
      if (left.current <= 0) dismiss(note.id);
    }, 100);
    return () => window.clearInterval(iv);
  }, [hover, note.sticky, note.ttl, note.id, dismiss]);

  const Icon = note.icon === 'coin' ? null : ICONS[note.icon];
  const spring = { type: 'spring' as const, stiffness: 520, damping: 17, mass: 0.8 };

  return (
    <motion.div
      layout={!reduced}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 46, scale: 0.55, rotate: -7 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, rotate: 0, transition: { ...spring, opacity: { duration: 0.12 } } }}
      exit={reduced ? { opacity: 0, transition: { duration: 0.12 } } : { opacity: 0, scale: 0.7, y: 18, rotate: 5, transition: { duration: 0.24, ease: [0.55, 0, 0.75, 0.2] } }}
      className="sl-note pointer-events-auto"
      data-tone={note.tone}
      role={note.actions ? 'alertdialog' : 'status'}
      aria-live={note.actions ? undefined : 'polite'}
      aria-label={note.actions ? note.title : undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <span className="sl-note-buddy" aria-hidden>
        <svg viewBox="-20 -34 40 38" width={50} height={48} className="overflow-visible">
          <g key={note.key} className={reduced ? undefined : `sl-buddy-${note.motion ?? 'hop'}`}>
            <Companion kind={companion.kind} mood={note.mood} accessory={companion.accessory} />
          </g>
          {note.motion === 'bloom' && !reduced && <Bloom />}
        </svg>
      </span>
      <motion.span key={note.key} className="min-w-0 flex-1 py-0.5" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 30 }}>
        <span className="sl-note-title">
          <span className="sl-note-icon" aria-hidden>
            {Icon ? <Icon size={13} strokeWidth={2.6} /> : <PointCoin size={15} />}
          </span>
          <span className="min-w-0">{note.title}</span>
        </span>
        {note.body && <span className="sl-note-body">{note.body}</span>}
        {note.actions && (
          <span className="mt-2 flex gap-1.5">
            {note.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                disabled={busy}
                className={cn('sl-note-btn', a.primary && 'is-primary')}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await a.run();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {a.label}
              </button>
            ))}
          </span>
        )}
      </motion.span>
      <button type="button" className="sl-note-x" onClick={() => dismiss(note.id)} aria-label={`Dismiss: ${note.title}`}>
        <X size={14} strokeWidth={2.8} />
      </button>
      {!note.sticky && <span ref={bar} className="sl-note-bar" aria-hidden />}
    </motion.div>
  );
}

/** Three little flowers that pop open around the companion when a session completes. */
function Bloom() {
  const petals: Array<[number, number, string, number]> = [
    [-17, -20, '#ffb3c7', 0.15],
    [16, -26, '#ffd23f', 0.3],
    [18, -6, '#b9a4ff', 0.45],
  ];
  return (
    <g>
      {petals.map(([x, y, c, d], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className="sl-bloom" style={{ animationDelay: `${d}s` }}>
            {[0, 72, 144, 216, 288].map((r) => (
              <ellipse key={r} cx={0} cy={-2.6} rx={1.9} ry={2.8} fill={c} stroke="#1d2a24" strokeWidth={0.6} transform={`rotate(${r})`} />
            ))}
            <circle r={1.5} fill="#fff8ec" stroke="#1d2a24" strokeWidth={0.6} />
          </g>
        </g>
      ))}
    </g>
  );
}
