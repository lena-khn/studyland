import { ArrowRight } from 'lucide-react';
/**
 * UI pieces in the onboarding art direction: the green pill button with its
 * two rolling knobs, the white pill input with a NEXT bubble, the vertical
 * step rail, coral outlined headings and twinkling sparkles.
 */
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export function WorldTitle({ children, className, as: As = 'h1' }: { children: ReactNode; className?: string; as?: 'h1' | 'h2' }) {
  return <As className={cn('sl-world-title text-balance text-center text-[2.1rem] sm:text-hero lg:text-[3.1rem]', className)}>{children}</As>;
}

export function WorldBody({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('sl-world-sub mx-auto max-w-md text-balance text-center text-lead font-medium leading-snug text-ink [text-shadow:0_0_14px_rgba(250,248,242,.9),0_0_3px_rgba(250,248,242,.95)] sm:text-lg', className)}>{children}</p>;
}

/** Four-point twinkle used around important elements. */
export function Sparkle({ className, size = 18, delay = 0, color = '#f3d889' }: { className?: string; size?: number; delay?: number; color?: string }) {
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
          <path d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10Z" fill={i % 2 ? '#f3d889' : '#ffffff'} />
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
        'group relative inline-flex select-none items-center justify-center rounded-full border-[3px] border-[#1d2a24] bg-[#3f9a34] font-display font-semibold text-[#fff8ec]',
        'shadow-[4px_6px_0_#1d2a24] transition-[transform,box-shadow,filter] duration-150 ease-[cubic-bezier(.3,1.4,.6,1)]',
        'hover:-translate-x-px hover:-translate-y-0.5 hover:-rotate-1 hover:shadow-[5px_8px_0_#1d2a24]',
        'active:translate-x-[3px] active:translate-y-[5px] active:rotate-0 active:shadow-[1px_1px_0_#1d2a24]',
        'disabled:pointer-events-none disabled:opacity-55',
        size === 'lg' ? 'h-[3.6rem] min-w-[17rem] px-10 text-[1.15rem]' : 'h-12 min-w-[12rem] px-9 text-lead',
        className,
      )}
      {...p}
    >
      {/* soft top sheen instead of decorative caps; the arrow says "onward" and nudges on hover */}
      <span className="relative inline-flex items-center gap-2">
        {children}
        <ArrowRight aria-hidden size={size === 'lg' ? 20 : 18} strokeWidth={3} className="transition-transform duration-200 ease-out group-hover:translate-x-1" />
      </span>
    </button>
  );
});

/** White pill input with a green offset shadow and a round NEXT bubble. */
export const PillInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { onNext: () => void; nextLabel?: string; invalid?: boolean }>(function PillInput({ onNext, nextLabel = 'Next', invalid, className, ...p }, ref) {
  return (
    <form
      className={cn('relative flex h-14 w-full max-w-[29rem] items-center rounded-[0.875rem] border border-line bg-card pl-5 pr-2 shadow-[var(--sl-drop)] transition-[box-shadow] focus-within:shadow-[0_0_0_3px_rgba(56,84,71,.18),var(--sl-drop)]', invalid && 'animate-[sl-wiggle_.45s_ease-in-out]', className)}
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <input ref={ref} className="h-full min-w-0 flex-1 rounded-full bg-transparent font-medium text-ink outline-none placeholder:text-[#9aa29c] focus-visible:outline-none" {...p} />
      <button type="submit" className="h-10 shrink-0 rounded-control bg-accent px-4 text-sm font-semibold text-[#faf8f2] transition-colors hover:bg-[#2f483c]">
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
      <span className="absolute left-1/2 top-[14px] w-[2px] -translate-x-1/2 rounded-full bg-[#303832]/15" style={{ height: gap * (count - 1) }} />
      <motion.span
        className="absolute left-1/2 top-[14px] w-[2px] -translate-x-1/2 rounded-full bg-accent"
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
              className="block h-4 w-4 rounded-full border border-line shadow-[0_0_0_3px_#faf8f2]"
              initial={false}
              animate={{ backgroundColor: state === 'next' ? '#faf8f2' : state === 'now' ? '#f3d889' : '#385447', scale: state === 'now' ? 1.25 : 1 }}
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
        'relative flex flex-col items-center rounded-card border border-line bg-card text-ink transition-[transform,box-shadow,background-color] duration-200 ease-out',
        on ? 'bg-accent-soft shadow-[0_0_0_2px_var(--sl-accent),var(--sl-drop)]' : 'shadow-[var(--sl-drop-sm)] hover:-translate-y-0.5 hover:shadow-[var(--sl-drop)]',
        className,
      )}
    >
      {on && (
        <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border-2 border-[#faf8f2] bg-accent text-[#faf8f2]" aria-hidden>
          <svg viewBox="0 0 16 16" width={12} height={12}>
            <path d="M3 8.5 L6.5 12 L13 4.5" stroke="currentColor" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      {children}
    </button>
  );
}
