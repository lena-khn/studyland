/**
 * Session progress as a growing vine — the one explicit progress mark on the
 * Focus page. The stem draws itself along a gentle curve, a leaf unfurls at
 * every eighth of the session, and the bud at the end opens when it's done.
 * Reads the same in every scene (it's what StudyLand is about: things grow).
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

const D = 'M6 16 C 38 6, 70 26, 102 16 S 166 6, 198 16 S 236 24, 252 15';
const LEAVES = 7;

export function Vine({ p, ink, soft, accent, bloom, reduced, className }: { p: number; ink: string; soft: string; accent: string; bloom: boolean; reduced: boolean; className?: string }) {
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
  return (
    <svg viewBox="0 0 262 32" width={262} height={32} className={className} aria-hidden overflow="visible">
      {/* the trellis it will grow along */}
      <path d={D} fill="none" stroke={soft} strokeWidth={1.5} strokeLinecap="round" strokeDasharray="0.5 5" opacity={0.7} />
      <path ref={path} d={D} fill="none" stroke={ink} strokeWidth={2.25} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: 1 - k, transition: reduced ? undefined : 'stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)' }} />
      {pts.map((l, i) => {
        const on = k >= (i + 1) / (LEAVES + 1);
        const side = i % 2 ? 1 : -1;
        return (
          <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.a + side * 50})`}>
            <motion.path
              d="M0 0 C 2.5 -3.4, 8 -4, 11 0 C 8 4, 2.5 3.4, 0 0 Z"
              fill={ink}
              initial={false}
              animate={{ scale: on ? 1 : 0, opacity: on ? 0.9 : 0 }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 14 }}
              style={{ transformOrigin: 'left center', transformBox: 'fill-box' }}
            />
          </g>
        );
      })}
      {/* bud → flower */}
      <g transform="translate(254 15)">
        <motion.g initial={false} animate={{ scale: bloom ? 1 : 0, rotate: bloom ? 0 : -90 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 12, delay: 0.5 }} style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
          {Array.from({ length: 5 }, (_, i) => (
            <ellipse key={i} cx={0} cy={-5.2} rx={3.4} ry={5} fill={accent} transform={`rotate(${i * 72})`} />
          ))}
          <circle r={2.6} fill="#e2b25a" />
        </motion.g>
        <motion.ellipse rx={3} ry={4.2} fill={k > 0.85 ? accent : soft} initial={false} animate={{ scale: bloom ? 0 : 0.6 + 0.4 * Math.max(0, (k - 0.6) / 0.4), opacity: bloom ? 0 : 1 }} transition={{ duration: reduced ? 0 : 0.5 }} style={{ transformOrigin: 'center', transformBox: 'fill-box' }} />
      </g>
    </svg>
  );
}
