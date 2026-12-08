/**
 * Session progress as a growing vine, inked like the landing art.
 *
 * A dotted trellis shows the whole session; the green stem (with its ink
 * contour) draws itself along it, a leaf springs open at every eighth, and the
 * bud at the end swells and opens into a flower when the session is done.
 * Small round seeds after it count the rounds until the long break.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

const D = 'M8 20 C 40 8, 72 32, 104 20 S 168 8, 200 20 S 238 30, 254 19';
const LEAVES = 7;
const INK = '#1d2a24';

export function Vine({ p, bloom, reduced, night, className }: { p: number; bloom: boolean; reduced: boolean; night?: boolean; className?: string }) {
  const path = useRef<SVGPathElement>(null);
  const [pts, setPts] = useState<Array<{ x: number; y: number; a: number }>>([]);
  useLayoutEffect(() => {
    const el = path.current;
    if (!el) return;
    const L = el.getTotalLength();
    setPts(
      Array.from({ length: LEAVES }, (_, i) => {
        const at = ((i + 1) / (LEAVES + 1)) * L;
        const a = el.getPointAtLength(at);
        const b = el.getPointAtLength(Math.min(L, at + 1));
        return { x: a.x, y: a.y, a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
      }),
    );
  }, []);
  const k = Math.max(0, Math.min(1, p));
  const dash = { strokeDashoffset: 1 - k, transition: reduced ? undefined : 'stroke-dashoffset .9s cubic-bezier(.22,1,.36,1)' };
  const spring = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 380, damping: 13 };
  return (
    <svg viewBox="0 0 270 40" className={className} aria-hidden overflow="visible">
      {/* the trellis it will grow along */}
      <path d={D} fill="none" stroke={night ? '#fff8ec' : INK} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="0.5 7" opacity={0.55} />
      <path ref={path} d={D} fill="none" stroke={INK} strokeWidth={8.5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={dash} />
      <path d={D} fill="none" stroke="#5cbf4a" strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={dash} />
      {pts.map((l, i) => {
        const on = k >= (i + 1) / (LEAVES + 1);
        const side = i % 2 ? 1 : -1;
        return (
          <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.a + side * 55})`}>
            <motion.path
              d="M0 0 C 3 -5, 11 -6, 15 0 C 11 6, 3 5, 0 0 Z"
              fill={i % 3 === 1 ? '#86d966' : '#5cbf4a'}
              stroke={INK}
              strokeWidth={2}
              strokeLinejoin="round"
              initial={false}
              animate={{ scale: on ? 1 : 0 }}
              transition={spring}
              style={{ transformOrigin: 'left center', transformBox: 'fill-box' }}
            />
          </g>
        );
      })}
      {/* bud → flower */}
      <g transform="translate(257 18)">
        <motion.g initial={false} animate={{ scale: bloom ? 1 : 0, rotate: bloom ? 0 : -120 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 11, delay: 0.5 }} style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={i} cx={0} cy={-7.5} rx={4.6} ry={7.2} fill="#ff9cc2" stroke={INK} strokeWidth={2} transform={`rotate(${i * 60})`} />
          ))}
          <circle r={4.6} fill="#ffc93c" stroke={INK} strokeWidth={2} />
        </motion.g>
        <motion.path
          d="M0 6 C-7 2 -6 -8 0 -13 C6 -8 7 2 0 6 Z"
          fill={k > 0.85 ? '#ff9cc2' : '#b8e98e'}
          stroke={INK}
          strokeWidth={2}
          initial={false}
          animate={{ scale: bloom ? 0 : 0.55 + 0.45 * Math.max(0, (k - 0.6) / 0.4) }}
          transition={{ duration: reduced ? 0 : 0.5 }}
          style={{ transformOrigin: '50% 100%', transformBox: 'fill-box' }}
        />
      </g>
    </svg>
  );
}

/** Rounds until the long break, as little seeds that fill in. */
export function Seeds({ n, done, night }: { n: number; done: number; night?: boolean }) {
  return (
    <span className="flex items-center gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className="block h-[10px] w-[10px] rounded-full transition-colors duration-500"
          style={{ background: i < done ? 'var(--sl-honey)' : night ? 'rgba(255,248,236,.25)' : 'var(--sl-card)', boxShadow: '0 0 0 var(--sl-line) var(--sl-outline)' }}
        />
      ))}
    </span>
  );
}
