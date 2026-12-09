import { cn } from '@/lib/utils';

/* ═════════════════════════ The StudyLand logo ═════════════════════════
 * One mark everywhere: Bao the panda's face in an ink disc (the landing
 * page's logo), with the lowercase "studyland" wordmark in Bricolage. The
 * icon-only version is the disc alone. Same art, proportions and colours as
 * public/icon.svg (favicon) and public/og-image.png (social previews).
 */

export const BRAND_INK = '#1d2a24';
export const BRAND_PAPER = '#fff8ec';

export type Face = 'look' | 'blink' | 'grin' | 'cool' | 'wink' | 'lookL';

/** The panda face, drawn in a 100×100 box centred on (0,0). */
export function PandaFace({ face }: { face: Face }) {
  const ink = BRAND_INK;
  const lx = face === 'lookL' ? -3 : face === 'look' ? 2 : 0;
  const eye = (cx: number, closed: boolean) =>
    closed ? (
      <path d={`M${cx - 5} 2 q5 4 10 0`} stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    ) : (
      <>
        <circle cx={cx + lx} cy={1} r={3.6} fill="#fff" />
        <circle cx={cx + lx + 1} cy={0} r={1.2} fill={ink} />
      </>
    );
  return (
    <g>
      {/* ears */}
      <circle cx={-27} cy={-27} r={13} fill={ink} />
      <circle cx={27} cy={-27} r={13} fill={ink} />
      <circle cx={-27} cy={-27} r={13} fill="none" stroke={BRAND_PAPER} strokeWidth={2.5} />
      <circle cx={27} cy={-27} r={13} fill="none" stroke={BRAND_PAPER} strokeWidth={2.5} />
      {/* head */}
      <ellipse cx={0} cy={0} rx={40} ry={36} fill={BRAND_PAPER} />
      {/* eye patches */}
      <ellipse cx={-15} cy={0} rx={10} ry={12} transform="rotate(-25 -15 0)" fill={ink} />
      <ellipse cx={15} cy={0} rx={10} ry={12} transform="rotate(25 15 0)" fill={ink} />
      {face === 'cool' ? (
        <g>
          <path d="M-30 -6 h60 v4 h-4 q0 14 -12 14 q-10 0 -12 -12 h-4 q-2 12 -12 12 q-12 0 -12 -14 h-4z" fill={ink} />
          <path d="M-22 -2 l6 0 M8 -2 l6 0" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        </g>
      ) : (
        <>
          {eye(-15, face === 'blink' || face === 'grin')}
          {eye(15, face === 'blink' || face === 'wink' || face === 'grin')}
        </>
      )}
      {/* cheeks */}
      <ellipse cx={-27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      <ellipse cx={27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      {/* nose + mouth */}
      <ellipse cx={0} cy={12} rx={4} ry={2.8} fill={ink} />
      {face === 'grin' || face === 'cool' ? (
        <path d="M-7 17 q7 9 14 0 z" fill={ink} />
      ) : (
        <path d="M-6 17 q3 3 6 0 q3 3 6 0" stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

/**
 * Icon-only logo: the panda in its ink disc. `size` is the disc diameter in
 * px. On dark surfaces the disc keeps a paper edge (`ring`, automatic in dark mode).
 */
export function LogoMark({ size = 38, face = 'look', ring = false, className }: { size?: number; face?: Face; ring?: boolean; className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={cn('shrink-0', className)} aria-hidden>
      {/* the paper ring shows on dark surfaces (tone="paper", or dark mode via .sl-logo-ring) */}
      <circle r={47} fill={BRAND_INK} className={ring ? undefined : 'sl-logo-ring'} stroke={ring ? BRAND_PAPER : 'none'} strokeWidth={6} />
      <g transform="translate(0 6) scale(0.86)">
        <PandaFace face={face} />
      </g>
    </svg>
  );
}

const SIZES = { sm: { mark: 30, text: 'text-lg', gap: 'gap-2' }, md: { mark: 40, text: 'text-xl', gap: 'gap-2.5' }, lg: { mark: 56, text: 'text-[1.7rem]', gap: 'gap-3' } } as const;

/**
 * Full logo: mark + lowercase "studyland" wordmark. `compact` drops the
 * wordmark (icon-only). `tone="paper"` sets the wordmark in cream for dark
 * surfaces; the mark itself never changes colour.
 */
export function Logo({ className, compact, size = 'md', tone = 'ink', face, markClassName, wordClassName }: { className?: string; compact?: boolean; size?: keyof typeof SIZES; tone?: 'ink' | 'paper'; face?: Face; markClassName?: string; wordClassName?: string }) {
  const z = SIZES[size];
  return (
    <span className={cn('inline-flex items-center', z.gap, className)}>
      <LogoMark size={z.mark} face={face} ring={tone === 'paper'} className={markClassName} />
      {!compact && (
        <span className={cn('font-display font-semibold leading-none tracking-tight', z.text, tone === 'paper' ? 'text-[#fff8ec]' : 'text-[#1d2a24] dark:text-[#f6efe2]', wordClassName)}>
          studyland
        </span>
      )}
    </span>
  );
}

/** Study Point coin — an original leaf-and-star token. */
export function PointCoin({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
      <circle cx={12} cy={12} r={10.5} fill="#ffd97a" stroke="#c99a3e" strokeWidth={1.5} />
      <circle cx={12} cy={12} r={7.5} fill="#ffe7a6" stroke="#e0b452" strokeWidth={1} strokeDasharray="2 1.5" />
      <path d="M12 6.5 l1.6 3.3 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5z" fill="#fff6d6" stroke="#c99a3e" strokeWidth={0.8} strokeLinejoin="round" />
    </svg>
  );
}

export function XpLeaf({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
      <path d="M5 19 C 4 9 11 4 20 4 C 20 13 15 20 5 19 Z" fill="#b9e0ae" stroke="#6f9e6a" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M6 18 C 10 13 13 10 17 7" stroke="#6f9e6a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </svg>
  );
}
