/**
 * UI pieces in the onboarding art direction: the green pill button with its
 * two rolling knobs, the white pill input with a NEXT bubble, the vertical
 * step rail, coral outlined headings and twinkling sparkles.
 */
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export function WorldTitle({ children, className, as: As = 'h1' }: { children: ReactNode; className?: string; as?: 'h1' | 'h2' }) {
  return <As className={cn('sl-world-title text-balance text-center text-[2.1rem] sm:text-[2.6rem] lg:text-[3.1rem]', className)}>{children}</As>;
}

export function WorldBody({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('mx-auto max-w-md text-balance text-center text-[1.05rem] font-semibold leading-snug text-[#3f4a44] sm:text-lg', className)}>{children}</p>;
}

/** Four-point twinkle used around important elements. */
export function Sparkle({ className, size = 18, delay = 0, color = '#ffd84a' }: { className?: string; size?: number; delay?: number; color?: string }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size} className={cn('m-sparkle pointer-events-none absolute', className)} style={{ animationDelay: `${delay}s` }} aria-hidden>
      <path d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10Z" fill={color} />
    </svg>
  );
}

/** A short radial burst of sparkles — re-mount (change `key`) to replay. */
export function SparkBurst({ className }: { className?: string }) {
  const dirs = [
    [-60, -50],
    [0, -74],
    [60, -50],
    [74, 6],
    [-74, 6],
    [-40, 44],
    [40, 44],
  ];
  return (
    <span className={cn('pointer-events-none absolute', className)} aria-hidden>
      {dirs.map(([x, y], i) => (
        <svg key={i} viewBox="-10 -10 20 20" width={16} height={16} className="m-burst absolute -left-2 -top-2" style={{ ['--bx' as string]: `${x}px`, ['--by' as string]: `${y}px`, animationDelay: `${i * 0.03}s` }}>
          <path d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10Z" fill={i % 2 ? '#ffd84a' : '#ffffff'} />
        </svg>
      ))}
    </span>
  );
}

/** The green pill with knobs at both ends (onboarding "Let's Get Started"). */
export const WorldButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { size?: 'md' | 'lg' }>(function WorldButton({ className, children, size = 'lg', type = 'button', ...p }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'group relative inline-flex select-none items-center justify-center rounded-full border-[3px] border-[#2b8a43] bg-[#38a853] font-display font-bold text-white',
        'shadow-[0_5px_0_#22733a,0_14px_24px_-10px_rgba(34,115,58,.55)] transition-[transform,box-shadow,filter] duration-150 ease-out',
        'hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_7px_0_#22733a,0_18px_26px_-10px_rgba(34,115,58,.55)]',
        'active:translate-y-[4px] active:shadow-[0_1px_0_#22733a,0_6px_12px_-8px_rgba(34,115,58,.5)]',
        'disabled:pointer-events-none disabled:opacity-55',
        size === 'lg' ? 'h-[3.6rem] min-w-[17rem] px-16 text-[1.05rem]' : 'h-12 min-w-[12rem] px-14 text-base',
        className,
      )}
      {...p}
    >
      <span aria-hidden className={cn('absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#1f7a37] shadow-[inset_0_-3px_0_rgba(0,0,0,.12),inset_0_3px_0_rgba(255,255,255,.12)] transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:rotate-180', size === 'lg' ? 'h-10 w-10' : 'h-8 w-8')} />
      <span aria-hidden className={cn('absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#1f7a37] shadow-[inset_0_-3px_0_rgba(0,0,0,.12),inset_0_3px_0_rgba(255,255,255,.12)] transition-transform duration-300 ease-out group-hover:-translate-x-1 group-hover:-rotate-180', size === 'lg' ? 'h-10 w-10' : 'h-8 w-8')} />
      <span className="relative inline-flex items-center gap-2 drop-shadow-[0_1px_0_rgba(0,0,0,.12)]">{children}</span>
    </button>
  );
});

/** White pill input with a green offset shadow and a round NEXT bubble. */
export const PillInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { onNext: () => void; nextLabel?: string; invalid?: boolean }>(function PillInput({ onNext, nextLabel = 'Next', invalid, className, ...p }, ref) {
  return (
    <form
      className={cn('relative flex h-[3.9rem] w-full max-w-[29rem] items-center rounded-full border-[3px] border-[#38a853] bg-white pl-6 pr-2 shadow-[5px_6px_0_#38a853] transition-transform focus-within:-translate-y-0.5', invalid && 'animate-[sl-wiggle_.45s_ease-in-out]', className)}
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <input ref={ref} className="h-full min-w-0 flex-1 rounded-full bg-transparent font-semibold text-[#2f3a33] outline-none placeholder:text-[#a9b0ab] focus-visible:outline-none" {...p} />
      <button type="submit" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#2c9a4b] text-[0.62rem] font-black uppercase tracking-wider text-white shadow-[inset_0_-3px_0_rgba(0,0,0,.15)] transition-transform hover:scale-105 active:scale-95">
        {nextLabel}
      </button>
    </form>
  );
});

/** Vertical progress dots on the right edge, joined by a track that fills in. */
export function StepRail({ count, index, labels, onJump }: { count: number; index: number; labels: string[]; onJump?: (i: number) => void }) {
  const gap = 40;
  return (
    <nav aria-label={`Step ${index + 1} of ${count}: ${labels[index]}`} className="pointer-events-auto relative flex flex-col items-center" style={{ height: gap * (count - 1) + 28 }}>
      <span className="absolute left-1/2 top-[14px] w-[5px] -translate-x-1/2 rounded-full bg-[#d4d6d4]" style={{ height: gap * (count - 1) }} />
      <motion.span
        className="absolute left-1/2 top-[14px] w-[5px] -translate-x-1/2 rounded-full bg-[#2c9a4b]"
        initial={false}
        animate={{ height: gap * Math.max(0, index) }}
        transition={{ duration: 0.9, ease: [0.6, 0, 0.3, 1] }}
      />
      {Array.from({ length: count }, (_, i) => {
        const state = i < index ? 'done' : i === index ? 'now' : 'next';
        return (
          <button
            key={i}
            type="button"
            title={labels[i]}
            aria-label={labels[i]}
            aria-current={state === 'now' ? 'step' : undefined}
            disabled={!onJump || i >= index}
            onClick={() => onJump?.(i)}
            className="absolute left-1/2 -translate-x-1/2 disabled:cursor-default"
            style={{ top: i * gap }}
          >
            <motion.span
              className="block h-7 w-7 rounded-full border-[3px] border-white shadow-[0_2px_6px_rgba(40,70,50,.25)]"
              initial={false}
              animate={{ backgroundColor: state === 'next' ? '#c9cbc9' : '#2c9a4b', scale: state === 'now' ? 1.12 : 1 }}
              transition={{ duration: 0.45, delay: state === 'now' ? 0.5 : 0 }}
            />
          </button>
        );
      })}
    </nav>
  );
}

/** Rounded white option tile used for onboarding choices. */
export function OptionTile({ on, onClick, children, className, role = 'radio' }: { on: boolean; onClick: () => void; children: ReactNode; className?: string; role?: 'radio' | 'checkbox' }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-center rounded-[1.6rem] border-[3px] bg-white/95 text-[#2f3a33] transition-[transform,box-shadow,border-color] duration-200 ease-out',
        on ? 'border-[#38a853] shadow-[4px_5px_0_#38a853]' : 'border-white shadow-[0_6px_16px_-8px_rgba(40,70,50,.35)] hover:-translate-y-1 hover:shadow-[0_12px_22px_-10px_rgba(40,70,50,.4)]',
        className,
      )}
    >
      {on && (
        <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border-[3px] border-white bg-[#2c9a4b] text-white shadow" aria-hidden>
          <svg viewBox="0 0 16 16" width={12} height={12}>
            <path d="M3 8.5 L6.5 12 L13 4.5" stroke="currentColor" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      {children}
    </button>
  );
}
