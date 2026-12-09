/**
 * Shared presentation bits for the Shop (market stall) and Inventory (wooden
 * chest): price chips, ownership pills, color swatches, category chips and the
 * small original illustrations used in their headers.
 */
import type { ReactNode } from 'react';
import { PointCoin } from '@/components/brand';
import type { Category } from '@/engine/catalog';
import { cn } from '@/lib/utils';

/** Soft display-well colour per aisle, so the shelves read as different corners of the shop. */
export const CATEGORY_TINT: Record<Category, string> = {
  furniture: '#fde9d9',
  kitchen: '#fff3cc',
  plant: '#e3f4dd',
  lighting: '#fff6d8',
  rug: '#ece5fb',
  decor: '#fde4ec',
  garden: '#e3f4dd',
  floor: '#f6ecdc',
  wall: '#f6ecdc',
  opening: '#e1f2fa',
  roof: '#fde9d9',
  stairs: '#f6ecdc',
  paint: '#ece5fb',
  facade: '#f6ecdc',
  roofcolor: '#fde9d9',
  exdecor: '#e3f4dd',
  upgrade: '#e1f2fa',
};

/** Scalloped striped awning that tops the shop "stall" panel. */
export function StallAwning({ className, stripes = ['#f9bdd1', '#fffaf3'] }: { className?: string; stripes?: [string, string] }) {
  const n = 14;
  const w = 100 / n;
  return (
    <svg viewBox="0 0 100 12" preserveAspectRatio="none" className={cn('block h-7 w-full', className)} aria-hidden>
      {Array.from({ length: n }).map((_, i) => (
        <path
          key={i}
          d={`M${i * w} 0 H${(i + 1) * w} V7 A${w / 2} 4.5 0 0 1 ${i * w} 7 Z`}
          fill={stripes[i % 2]}
          stroke="#39473e"
          strokeOpacity={0.18}
          strokeWidth={0.4}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** Little market stall used as a decorative header illustration. */
export function MarketStallArt({ size = 120 }: { size?: number }) {
  const o = { stroke: '#39473e', strokeOpacity: 0.85, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden>
      <ellipse cx={60} cy={93} rx={46} ry={5} fill="#2f4a3a" fillOpacity={0.12} />
      <path d="M22 40 V90 M98 40 V90" {...o} strokeWidth={3.2} stroke="#b98458" strokeOpacity={1} />
      <path d="M22 40 V90 M98 40 V90" fill="none" {...o} strokeOpacity={0.35} />
      <rect x={16} y={62} width={88} height={22} rx={5} fill="#e0ad7c" {...o} />
      <path d="M20 68 h80" stroke="#6b5246" strokeOpacity={0.3} strokeWidth={1.2} />
      {/* goods on the counter */}
      <circle cx={34} cy={56} r={6.5} fill="#ffd86b" {...o} />
      <path d="M31 53 l2 -1" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.4} strokeLinecap="round" />
      <path d="M48 62 v-12 h12 v12" fill="#a8dcb6" {...o} />
      <path d="M54 50 v-4 m0 0 c-3 -1 -4 -4 -3 -5 c2 0 3.5 2 3 5z" fill="#79c99e" {...o} strokeWidth={1.3} />
      <rect x={68} y={50} width={16} height={12} rx={3} fill="#c6b3f2" {...o} />
      <path d="M71 53 h6" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.4} strokeLinecap="round" />
      <circle cx={92} cy={57} r={5} fill="#ffbf98" {...o} />
      {/* awning */}
      <path d="M12 22 L60 8 L108 22 V34 H12 Z" fill="#fffaf3" {...o} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${12 + i * 16} 34 v-12 h8 v12 a4 4 0 0 1 -8 0z`} fill="#f7a7bf" {...o} strokeWidth={1.2} />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={`w${i}`} d={`M${20 + i * 16} 34 v-12 h8 v12 a4 4 0 0 1 -8 0z`} fill="#fffaf3" {...o} strokeWidth={1.2} />
      ))}
      <path d="M12 22 L60 8 L108 22" fill="none" {...o} />
      <circle cx={60} cy={8} r={3.2} fill="#ffd86b" {...o} strokeWidth={1.2} />
    </svg>
  );
}

/** Wooden treasure chest for the Inventory header. */
export function ChestArt({ size = 110 }: { size?: number }) {
  const o = { stroke: '#6b5246', strokeOpacity: 0.8, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 110 90" width={size} height={(size * 90) / 110} aria-hidden>
      <ellipse cx={55} cy={84} rx={40} ry={5} fill="#2f4a3a" fillOpacity={0.12} />
      {/* open lid */}
      <path d="M18 34 Q18 10 55 10 Q92 10 92 34 Z" fill="#e0ad7c" {...o} />
      <path d="M28 22 Q34 15 46 14" stroke="#fff" strokeOpacity={0.6} strokeWidth={2} fill="none" strokeLinecap="round" />
      <path d="M52 10 V34 M58 10 V34" {...o} strokeOpacity={0.5} />
      {/* treasures peeking out */}
      <circle cx={38} cy={36} r={7} fill="#ffd86b" {...o} />
      <path d="M50 38 v-10 h10 v10" fill="#a8dcb6" {...o} />
      <path d="M55 28 v-3 c-3 -1 -4 -4 -3 -5 c2 0 3.5 2 3 5" fill="#79c99e" {...o} strokeWidth={1.2} />
      <circle cx={72} cy={36} r={6} fill="#f7a7bf" {...o} />
      {/* body */}
      <rect x={14} y={38} width={82} height={42} rx={8} fill="#b98458" {...o} />
      <path d="M18 52 H92 M18 66 H92" stroke="#6b5246" strokeOpacity={0.3} strokeWidth={1.2} />
      <path d="M30 38 V80 M80 38 V80" stroke="#f2bd4b" strokeWidth={4} />
      <path d="M30 38 V80 M80 38 V80" {...o} strokeOpacity={0.3} strokeWidth={1} />
      <rect x={47} y={44} width={16} height={16} rx={4} fill="#ffd86b" {...o} />
      <circle cx={55} cy={51} r={2} fill="#6b5246" fillOpacity={0.7} />
      <path d="M20 44 q2 -3 6 -3" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Butter-yellow coin chip used for every price. */
export function PriceChip({ price, suffix, size = 'md', className }: { price: number; suffix?: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-butter font-display font-semibold text-ink shadow-[inset_0_-2px_0_rgba(242,189,75,.55)]',
        size === 'sm' && 'px-2 py-0.5 text-sm',
        size === 'md' && 'px-2.5 py-1 text-base',
        size === 'lg' && 'px-3.5 py-1.5 text-xl',
        className,
      )}
    >
      <PointCoin size={size === 'lg' ? 24 : size === 'sm' ? 15 : 18} />
      {price}
      {suffix && <span className="font-sans text-xs font-bold text-muted">{suffix}</span>}
    </span>
  );
}

export type OwnershipTone = 'owned' | 'available' | 'locked' | 'equipped';
const PILL_TONES: Record<OwnershipTone, string> = {
  owned: 'bg-mint text-leaf',
  equipped: 'bg-mint text-leaf',
  available: 'bg-ink/[0.05] text-muted',
  locked: 'bg-lav/70 text-ink/80',
};
export function OwnershipPill({ tone, children, className }: { tone: OwnershipTone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold', PILL_TONES[tone], className)}>{children}</span>;
}

/** Color-variant swatches. Interactive when `onPick` is given (changes the preview only). */
export function Swatches({ colors, value = 0, onPick, label, size = 18 }: { colors: string[]; value?: number; onPick?: (i: number) => void; label: string; size?: number }) {
  if (colors.length < 2) return null;
  return (
    <div className="flex items-center justify-center gap-1.5" role={onPick ? 'radiogroup' : undefined} aria-label={label}>
      {colors.map((c, i) =>
        onPick ? (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`Color ${i + 1}`}
            onClick={() => onPick(i)}
            className={cn('rounded-full ring-2 transition-transform hover:scale-110', value === i ? 'ring-ink/60 ring-offset-2 ring-offset-card' : 'ring-white')}
            style={{ width: size, height: size, background: c, boxShadow: 'inset 0 -2px 0 rgba(57,71,62,.18)' }}
          />
        ) : (
          <span key={i} className="rounded-full ring-2 ring-white" style={{ width: size, height: size, background: c, boxShadow: 'inset 0 -2px 0 rgba(57,71,62,.18)' }} aria-hidden />
        ),
      )}
    </div>
  );
}

/** Row of chunky category chips (one accent color per section). */
export function CategoryChips<T extends string>({ value, onChange, options, label, tone = 'bg-pink' }: { value: T; onChange: (v: T) => void; options: Array<{ id: T; label: string }>; label: string; tone?: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange(c.id)}
          aria-pressed={value === c.id}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-all',
            value === c.id ? cn(tone, 'text-ink shadow-[inset_0_-3px_0_rgba(57,71,62,.12)]') : 'bg-ink/[0.05] text-muted hover:-translate-y-0.5 hover:text-ink',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
