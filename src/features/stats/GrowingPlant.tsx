/**
 * "Growing plant" progress motif for Statistics. Original art following
 * docs/ASSET_STYLE_GUIDE.md (UI icon rules): rounded ink outline #39473e @85%,
 * flat pastel fills, one highlight per surface, light from the upper-left.
 * The plant grows a taller stem, more leaves and finally a bloom as `value`
 * goes from 0 to 1. Purely decorative — pair it with a text label.
 */
const INK = '#39473e';
const o = { stroke: INK, strokeOpacity: 0.85, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export function GrowingPlant({ value, size = 96, bloom = '#f7a7bf' }: { value: number; size?: number; bloom?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const stemTop = 60 - v * 40; // y of the stem tip (pot rim at 62)
  const leaves = [0.12, 0.35, 0.6, 0.85].filter((t) => v >= t);
  return (
    <svg viewBox="0 0 80 100" width={size} height={(size * 100) / 80} aria-hidden className="shrink-0 overflow-visible">
      <ellipse cx={40} cy={95} rx={22} ry={3.5} fill="#2f4a3a" opacity={0.12} />
      {/* stem */}
      {v > 0.02 && <path d={`M40 64 C 38 ${(64 + stemTop) / 2} 42 ${(64 + stemTop) / 2} 40 ${stemTop}`} fill="none" stroke="#57ad82" strokeWidth={3} strokeLinecap="round" className="transition-all duration-700" />}
      {/* leaves alternate sides up the stem */}
      {leaves.map((t, i) => {
        const y = 62 - (t / 1) * (62 - stemTop) * 0.92 - 2;
        const left = i % 2 === 0;
        return (
          <g key={t} className="anim-grow">
            <path
              d={left ? `M40 ${y} C 32 ${y - 2} 24 ${y - 8} 22 ${y - 14} C 30 ${y - 15} 38 ${y - 9} 40 ${y} Z` : `M40 ${y} C 48 ${y - 2} 56 ${y - 8} 58 ${y - 14} C 50 ${y - 15} 42 ${y - 9} 40 ${y} Z`}
              fill="#9ddc7f"
              {...o}
              strokeWidth={1.3}
            />
            <path d={left ? `M38 ${y - 2} Q 31 ${y - 6} 26 ${y - 12}` : `M42 ${y - 2} Q 49 ${y - 6} 54 ${y - 12}`} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={1} strokeLinecap="round" />
          </g>
        );
      })}
      {/* bud / bloom */}
      {v >= 1 ? (
        <g className="anim-grow">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={40} cy={stemTop - 7} rx={4.5} ry={7} fill={bloom} {...o} strokeWidth={1.2} transform={`rotate(${a} 40 ${stemTop})`} />
          ))}
          <circle cx={40} cy={stemTop} r={4} fill="#ffe08a" {...o} strokeWidth={1.2} />
        </g>
      ) : v > 0.02 ? (
        <circle cx={40} cy={stemTop - 2} r={3.2} fill="#c9ebcb" {...o} strokeWidth={1.2} />
      ) : (
        <path d="M37 61 q3 -6 6 0" fill="#c98f5f" {...o} strokeWidth={1.2} />
      )}
      {/* pot */}
      <path d="M22 62 h36 l-4 30 a3 3 0 0 1 -3 2.5 h-22 a3 3 0 0 1 -3 -2.5 Z" fill="#f2a98a" {...o} />
      <rect x={19} y={58} width={42} height={9} rx={4} fill="#ffbf98" {...o} />
      <path d="M24 61.5 h12" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M27 72 v12" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

/** Seven little sprouts for the week — one per day, taller the more you focused. Rest days stay as calm seeds. */
export function SproutRow({ days }: { days: Array<{ label: string; minutes: number }> }) {
  const max = Math.max(30, ...days.map((d) => d.minutes));
  return (
    <ul className="flex items-end justify-between gap-1" aria-label="Focus minutes in the last seven days">
      {days.map((d) => {
        const h = d.minutes === 0 ? 0 : 8 + (d.minutes / max) * 34;
        return (
          <li key={d.label} className="flex flex-1 flex-col items-center gap-1" aria-label={`${d.label}: ${d.minutes} minutes`}>
            <svg viewBox="0 0 24 56" width={24} height={56} aria-hidden className="overflow-visible">
              {h > 0 ? (
                <g className="anim-sway">
                  <path d={`M12 48 V${48 - h}`} stroke="#57ad82" strokeWidth={2.4} strokeLinecap="round" />
                  <path d={`M12 ${48 - h + 4} C 7 ${48 - h + 3} 4 ${48 - h - 1} 4 ${48 - h - 4} C 9 ${48 - h - 4} 12 ${48 - h} 12 ${48 - h + 4} Z`} fill="#9ddc7f" {...o} strokeWidth={1.1} />
                  <path d={`M12 ${48 - h + 2} C 17 ${48 - h + 1} 20 ${48 - h - 3} 20 ${48 - h - 6} C 15 ${48 - h - 6} 12 ${48 - h - 2} 12 ${48 - h + 2} Z`} fill="#9ddc7f" {...o} strokeWidth={1.1} />
                </g>
              ) : (
                <ellipse cx={12} cy={46} rx={2.6} ry={2} fill="#c98f5f" {...o} strokeWidth={1} />
              )}
              <path d="M3 48 q9 -4 18 0 v2 h-18 z" fill="#d9a66f" {...o} strokeWidth={1.1} />
            </svg>
            <span className="text-xs font-bold text-muted">{d.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
