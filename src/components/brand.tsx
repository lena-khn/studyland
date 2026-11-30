import { cn } from '@/lib/utils';

/** Logo mark: a tiny floating island with a sprouting cottage. */
export function LogoMark({ size = 38 }: { size?: number }) {
  const o = { stroke: '#39473e', strokeOpacity: 0.85, strokeWidth: 1.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <path d="M24 33 L43 22.5 L24 12 L5 22.5 Z" fill="#a8dc9c" {...o} />
      <path d="M5 22.5 v3.5 L24 37.5 L43 26 v-3.5 L24 33 Z" fill="#e2b17f" {...o} />
      <path d="M14 38 q10 8 20 0 l-10 4z" fill="#c98f5f" {...o} />
      <path d="M15 25 V17.5 L24 22 V30 Z" fill="#fff6e6" {...o} />
      <path d="M24 30 V22 L33 17.5 V25 Z" fill="#ffe1cf" {...o} />
      <path d="M13 18.5 L22 8.5 L35 16.5 L24 22.5 Z" fill="#f7a7bf" {...o} />
      <path d="M17.5 14.8 L22 9.8 L27 12.8" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <path d="M27.4 24.4 l3 -1.6 v3.2 l-3 1.6z" fill="#bce7f5" stroke="#39473e" strokeOpacity={0.6} strokeWidth={1} />
      <path d="M38 19 v-5" stroke="#57ad82" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M38 15.5 c-3 -1 -4 -4 -3 -5 c2 0 3.5 2 3 5z M38 14 c2.5 -1.5 5 -1 5 0 c-1 1.5 -3 2 -5 0z" fill="#79c99e" {...o} strokeWidth={1.1} />
      <circle cx={8.5} cy={12} r={2.2} fill="#ffe49a" {...o} strokeWidth={1.1} />
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-[1.4rem] font-semibold tracking-tight">
          Study<span className="text-leaf">Land</span>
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
