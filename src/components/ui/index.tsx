import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE, REDUCED, SPRING, sheet, tr, useReducedMotion, veil } from '@/lib/motion';
import { PointCoin } from '@/components/brand';
import { cn } from '@/lib/utils';
import { LoadingCritter, SproutPot } from '@/components/illustrations';
import { CameoBack, CameoFront, EDGE, type CameoSpec } from '@/world/cameos';
import { PandaArt } from '@/world/mascots';

/* ───────── Button ─────────
 * Reference grammar (ponpon-mania.com): the one primary action is a solid ink pill with cream text;
 * secondary actions are ink-outlined pills; labels are heavy and lowercase. Hover lifts with a tiny
 * tilt, press squashes. Colour fills (leaf/sun/danger) are kept for meaning, not decoration.
 */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'leaf' | 'soft' | 'sun';
// Hover lifts with a tiny tilt and the hard drop grows; press lands the button on its own shadow.
const LIFT = 'hover:-translate-x-px hover:-translate-y-0.5 hover:-rotate-1 active:translate-x-[2px] active:translate-y-[3px] active:rotate-0';
// The landing's comic button: ink contour + hard offset ink drop.
const INKED = 'shadow-[0_0_0_var(--sl-line)_var(--sl-outline),var(--sl-drop-sm)] hover:shadow-[0_0_0_var(--sl-line)_var(--sl-outline),4px_5px_0_var(--sl-outline)] active:shadow-[0_0_0_var(--sl-line)_var(--sl-outline)]';
const VARIANTS: Record<Variant, string> = {
  primary: `bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)] hover:shadow-[4px_5px_0_color-mix(in_srgb,var(--sl-honey)_85%,var(--sl-outline))] active:shadow-none hover:bg-inkfill-2 ${LIFT}`,
  secondary: `bg-card text-ink ${INKED} hover:bg-card2 ${LIFT}`,
  ghost: 'text-ink hover:shadow-[inset_0_0_0_1.5px_var(--sl-ink)] active:scale-[.96] aria-pressed:shadow-[inset_0_0_0_1.5px_var(--sl-ink)]',
  danger: `bg-pop-tomato text-white ${INKED} hover:brightness-95 ${LIFT}`,
  leaf: `bg-accent-soft text-accent-ink ${INKED} hover:bg-[color-mix(in_srgb,var(--sl-accent-soft)_80%,var(--sl-accent))] ${LIFT}`,
  soft: 'bg-ink/[0.06] text-ink hover:bg-ink/[0.1] active:scale-[.96] aria-pressed:bg-inkfill aria-pressed:text-on-ink',
  sun: `bg-[var(--sl-honey)] text-[#1d2a24] ${INKED} hover:brightness-[1.03] ${LIFT}`,
};
// Heights follow Fitts's Law: 36 / 44 / 52px — every target is at least 36px, primary actions 44px+.
const SIZES = { sm: 'h-9 px-4 text-sm gap-1.5', md: 'h-11 px-5 gap-2', lg: 'h-[3.25rem] px-7 text-lead gap-2.5', icon: 'h-11 w-11 justify-center' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof SIZES;
  /** Shows a small spinner, keeps the label width and blocks repeat clicks. */
  loading?: boolean;
  /** Keep the label's own casing (names, proper nouns). Labels are lowercase by default. */
  keepCase?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', className, type = 'button', loading, keepCase, disabled, children, ...p }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-display font-bold tracking-[-0.01em] transition-[transform,box-shadow,background-color,filter,color] duration-200 ease-[cubic-bezier(.3,1.4,.6,1)] motion-reduce:transform-none',
        !keepCase && 'lowercase',
        'disabled:pointer-events-none',
        disabled && !loading && 'opacity-40 shadow-none saturate-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...p}
    >
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-[inherit]">{children}</span>
          <span className="absolute inset-0 grid place-items-center" aria-hidden>
            <Dots />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
});

/** Three bouncing dots — the loading mark used inside controls. */
export function Dots({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="sl-dot h-1.5 w-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

/* ───────── Card ───────── */
export function Card({ className, children, as: As = 'div', ...p }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn('sl-surface p-5', className)} {...p}>
      {children}
    </As>
  );
}

export function SectionTitle({ children, action, icon }: { children: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="flex items-center gap-2 text-lg">
        {icon}
        {children}
      </h2>
      {action}
    </div>
  );
}

/** Page header painted straight onto the world: a big friendly title, an optional art badge, actions,
 *  and a mascot peeking over the top edge of the first panel below, holding something that fits the page. */
export function PageHeader({ title, subtitle, art, actions, className, mascot }: { title: ReactNode; subtitle?: ReactNode; art?: ReactNode; actions?: ReactNode; className?: string; mascot?: CameoSpec }) {
  const clip = useId().replace(/:/g, '');
  return (
    // No container: the landing's ink title with a honey drop and a cream contour, so it reads on any sky.
    // Fewer boxes, more world.
    <header className={cn('relative isolate mb-6 flex flex-wrap items-end gap-x-4 gap-y-3 px-1 pt-2', className)}>
      {art && <div className="relative hidden h-12 w-12 shrink-0 place-items-center rounded-tile bg-card shadow-[0_0_0_var(--sl-line)_var(--sl-outline),var(--sl-drop-sm)] sm:grid">{art}</div>}
      <div className="relative min-w-0 flex-1 max-sm:basis-[calc(100%-4.5rem)] sm:min-w-[18rem]">
        <h1 className="sl-world-title text-left text-display leading-none md:text-hero">{title}</h1>
        {subtitle && <p className="sl-world-sub mt-1.5 max-w-2xl text-small leading-snug">{subtitle}</p>}
      </div>
      {mascot && (
        // The svg's sign edge (y = EDGE) lines up with the top of the panel below (header margin = 1.5rem);
        // the body under the edge is clipped away so it reads as standing behind that panel.
        <div className="pointer-events-none relative hidden w-[118px] self-stretch sm:block md:w-[145px]" aria-hidden>
          <svg viewBox="-120 -235 240 165" className="sl-inked absolute bottom-[calc(-1.5rem-8px)] right-0 h-[76px] overflow-visible md:bottom-[calc(-1.5rem-11px)] md:h-[100px]">
            <defs>
              <clipPath id={clip}>
                <rect x={-140} y={-260} width={280} height={260 + EDGE} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
              <CameoBack spec={mascot} />
            </g>
            <CameoFront spec={mascot} />
          </svg>
        </div>
      )}
      {actions && <div className="relative flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/* ───────── Form fields ─────────
 * Cream wells with a soft ink hairline; focus draws the full ink outline (the same line as a selected tab).
 * States: hover darkens the hairline · focus ink outline + halo · aria-invalid tomato · disabled faded.
 */
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: (id: string, describedBy?: string) => ReactNode; className?: string }) {
  const id = useId();
  const msg = `${id}-msg`;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {children(id, hint || error ? msg : undefined)}
      {hint && !error && (
        <p id={msg} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={msg} className="text-xs font-bold text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
const inputCls = cn(
  'w-full rounded-[0.9rem] bg-card2 px-4 py-2.5 text-ink placeholder:text-muted/70 outline-none focus-visible:outline-none',
  'shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--sl-ink)_14%,transparent)] hover:shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--sl-ink)_28%,transparent)]',
  'focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--sl-ink),0_0_0_4px_color-mix(in_srgb,var(--sl-ink)_8%,transparent)]',
  'aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--sl-danger)] disabled:cursor-not-allowed disabled:opacity-50',
  'transition-[box-shadow,background-color] duration-150',
);
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(inputCls, 'min-h-24 resize-y', className)} {...p} />;
});
const CHEVRON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231d2320' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";
export function Select({ className, style, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(inputCls, 'sl-select cursor-pointer appearance-none bg-[length:14px] bg-[position:right_0.9rem_center] bg-no-repeat pr-9 font-semibold', className)} style={{ backgroundImage: CHEVRON, ...style }} {...p} />;
}

/** Search box: magnifier, clear button, Escape clears. */
export const SearchField = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string; onChange: (v: string) => void; label: string }>(function SearchField({ value, onChange, label, className, placeholder, ...p }, ref) {
  return (
    <div className={cn('relative', className)}>
      <Search size={16} strokeWidth={2.5} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        ref={ref}
        type="search"
        aria-label={label}
        value={value}
        placeholder={placeholder ?? 'search…'}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation();
            onChange('');
          }
        }}
        className={cn(inputCls, 'rounded-full pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden')}
        {...p}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-inkfill hover:text-on-ink">
          <X size={14} strokeWidth={2.75} />
        </button>
      )}
    </div>
  );
});

/** Switch: ink track when on; the knob springs across and stretches while pressed. */
export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  const id = useId();
  const reduced = useReducedMotion();
  return (
    <div className={cn('flex items-center justify-between gap-4 py-2', disabled && 'opacity-50')}>
      <div>
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('group relative flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200', checked ? 'justify-end bg-inkfill' : 'justify-start bg-ink/[0.13] hover:bg-ink/20')}
      >
        <motion.span layout transition={tr(reduced, SPRING.snappy)} className={cn('block h-6 w-6 rounded-full shadow-[0_2px_4px_rgba(20,26,22,.25)] transition-[width] duration-150 group-active:w-7', checked ? 'bg-on-ink' : 'bg-white')} />
        <span className="sr-only">{checked ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

/** Checkbox with an ink fill and a tick that draws itself. Wraps a real <input type=checkbox>. */
export function Checkbox({ checked, onChange, label, description, disabled, className, size = 'md' }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean; className?: string; size?: 'sm' | 'md' }) {
  const reduced = useReducedMotion();
  const box = size === 'sm' ? 'h-4 w-4 rounded-[5px]' : 'h-5 w-5 rounded-[6px]';
  return (
    <label className={cn('group inline-flex cursor-pointer items-start gap-2.5 text-sm font-semibold', disabled && 'cursor-not-allowed opacity-50', className)}>
      <span className="relative mt-0.5 grid shrink-0 place-items-center">
        <input type="checkbox" className="peer absolute inset-0 m-0 cursor-[inherit] opacity-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span
          aria-hidden
          className={cn(
            box,
            'grid place-items-center transition-[background-color,box-shadow,transform] duration-150 group-active:scale-90 peer-focus-visible:outline peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-inkfill',
            checked ? 'bg-inkfill text-on-ink' : 'bg-card shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--sl-ink)_40%,transparent)] group-hover:shadow-[inset_0_0_0_1.5px_var(--sl-ink)]',
          )}
        >
          <svg viewBox="0 0 16 16" className="h-[80%] w-[80%]" fill="none">
            <motion.path d="M3.5 8.5 6.6 11.4 12.5 4.8" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={reduced ? REDUCED : { duration: 0.22, ease: EASE.out }} />
          </svg>
        </span>
      </span>
      <span className="min-w-0">
        {label}
        {description && <span className="block text-xs font-normal text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Slider({ value, onChange, min = 0, max = 1, step = 0.01, label, className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; className?: string }) {
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={cn('sl-range w-full cursor-pointer', className)}
      style={{ ['--v' as string]: `${((value - min) / (max - min || 1)) * 100}%` }}
    />
  );
}

/* ───────── Pills, tabs ───────── */
type Tone = 'neutral' | 'pink' | 'sage' | 'lav' | 'butter' | 'danger' | 'ink' | 'orange' | 'peri';
const TONES: Record<Tone, string> = {
  neutral: 'bg-ink/[0.07]',
  pink: 'bg-pink',
  sage: 'bg-mint',
  lav: 'bg-lav',
  butter: 'bg-butter',
  danger: 'bg-danger/15 text-danger',
  ink: 'bg-inkfill text-on-ink',
  orange: 'bg-pop-orange text-[#1d2320]',
  peri: 'bg-pop-peri text-[#1d2320]',
};
export function Pill({ children, className, tone = 'neutral' }: { children: ReactNode; className?: string; tone?: Tone }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', TONES[tone], className)}>{children}</span>;
}

/**
 * Tabs: plain heavy lowercase words; the selected one wears the tilted ink outline that slides
 * between tabs (the reference site's nav). Arrow keys / Home / End move selection (roving tabindex).
 */
export function Tabs<T extends string>({ value, onChange, tabs, className, label }: { value: T; onChange: (v: T) => void; tabs: Array<{ id: T; label: ReactNode }>; className?: string; label: string }) {
  const group = useId();
  const reduced = useReducedMotion();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const cur = tabs.findIndex((t) => t.id === value);
  const move = (i: number) => {
    const n = (i + tabs.length) % tabs.length;
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  };
  const KEYS: Record<string, (i: number) => number> = { ArrowRight: (i) => i + 1, ArrowDown: (i) => i + 1, ArrowLeft: (i) => i - 1, ArrowUp: (i) => i - 1, Home: () => 0, End: () => tabs.length - 1 };
  return (
    <div role="tablist" aria-label={label} className={cn('inline-flex flex-wrap items-center gap-0.5 rounded-full p-1', className)}>
      {tabs.map((t, i) => {
        const on = value === t.id;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            aria-selected={on}
            tabIndex={on || (cur < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              const k = KEYS[e.key];
              if (!k) return;
              e.preventDefault();
              move(k(i));
            }}
            className={cn('sl-label relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition-colors duration-200', on ? 'text-ink' : 'text-muted hover:text-ink')}
          >
            {on && <motion.span layoutId={`tab-${group}`} className="sl-select-mark" style={{ rotate: -2.5 }} transition={tr(reduced, SPRING.settle)} />}
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────── Modal (accessible dialog) ─────────
 * Rises as a sheet on phones, settles in place on larger screens, leaves faster than it arrives.
 * Focus is trapped, Escape closes, focus returns to the trigger, the page behind stops scrolling.
 */
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  /** Celebration layout: the title is for screen readers, the content is the headline. */
  hero?: boolean;
}
export function Modal(props: ModalProps) {
  return createPortal(<AnimatePresence>{props.open && <ModalBody key="modal" {...props} />}</AnimatePresence>, document.body);
}
function ModalBody({ onClose, title, children, wide, footer, hero }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduced = useReducedMotion();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])') ?? []).filter((x) => !x.hasAttribute('disabled'));
    (focusables().find((x) => !x.dataset.close) ?? focusables()[0])?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);
  return (
    <motion.div
      variants={veil(reduced)}
      initial="hidden"
      animate="shown"
      exit="gone"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1d2320]/45 p-3 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        variants={sheet(reduced)}
        className={cn('relative max-h-[90vh] w-full overflow-auto rounded-sheet bg-bg p-6 shadow-[0_30px_70px_-30px_rgba(20,26,22,.55)] sl-scroll', wide ? 'max-w-3xl' : 'max-w-md', hero && 'overflow-x-hidden pt-0')}
      >
        <div className={cn('flex items-start justify-between gap-4', hero ? 'absolute right-4 top-4 z-10' : 'mb-4')}>
          <h2 id={titleId} className={cn('text-title leading-tight', hero && 'sr-only')}>
            {title}
          </h2>
          <button data-close onClick={onClose} aria-label="Close dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink transition-[background-color,color,transform] duration-150 hover:rotate-90 hover:bg-inkfill hover:text-on-ink active:scale-90 motion-reduce:hover:rotate-0">
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </motion.div>
    </motion.div>
  );
}

export function Confirm({ open, onClose, onConfirm, title, body, confirmLabel = 'Confirm', danger }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; confirmLabel?: string; danger?: boolean }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-muted">{body}</div>
    </Modal>
  );
}

/* ───────── Progress ───────── */
export function ProgressBar({ value, className, tone = 'pink', label }: { value: number; className?: string; tone?: 'pink' | 'sage' | 'lav' | 'butter' | 'ink'; label: string }) {
  const tones = { pink: 'bg-brand', sage: 'bg-brand', lav: 'bg-[var(--sl-lav-strong)]', butter: 'bg-[var(--sl-yellow-strong)]', ink: 'bg-inkfill' };
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={cn('h-2.5 w-full overflow-hidden rounded-full bg-ink/[0.08]', className)} role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full min-w-[10px] rounded-full transition-[width] duration-700 ease-[cubic-bezier(.3,1.2,.5,1)]', tones[tone], pct === 0 && 'opacity-0')} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 220, stroke = 6, children, color = 'var(--sl-accent)' }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="color-mix(in srgb, var(--sl-text) 9%, transparent)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          style={{ transition: 'stroke-dashoffset 0.5s linear' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ───────── Empty, loading ───────── */
export function EmptyState({ title, body, action, art }: { title: string; body?: ReactNode; action?: ReactNode; art?: ReactNode }) {
  return (
    <div className="sl-surface flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
      <div className="mb-1">{art ?? <PandaArt mood="peek" sparks={false} className="sl-inked h-24 w-auto" />}</div>
      <h3 className="text-title">{title}</h3>
      {body && <p className="max-w-sm text-balance text-sm leading-relaxed text-muted">{body}</p>}
      {action}
    </div>
  );
}

export function SproutArt({ size = 96 }: { size?: number }) {
  return <SproutPot size={size} />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 text-muted">
      <LoadingCritter />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

/** Placeholder block shown while content loads. Shape it with className (h-*, w-*, rounded-*). */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('sl-skeleton block rounded-control', className)} />;
}

/* ───────── Small inline pieces ───────── */
/** Keyboard key hint. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn('inline-grid h-5 min-w-5 place-items-center rounded-[6px] bg-card px-1 font-sans text-[11px] font-bold text-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--sl-ink)_22%,transparent),0_1px_0_color-mix(in_srgb,var(--sl-ink)_22%,transparent)]', className)}>{children}</kbd>;
}

/** Currency indicator: coin + amount. `delta` shows a signed change (+12 / −40) in green or tomato. */
export function Currency({ amount, delta, size = 'md', className, label = 'Study Points' }: { amount: number; delta?: boolean; size?: 'sm' | 'md'; className?: string; label?: string }) {
  const sign = delta ? (amount > 0 ? '+' : amount < 0 ? '−' : '') : '';
  const n = (delta ? Math.abs(amount) : amount).toLocaleString();
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full font-display font-bold tabular-nums', size === 'sm' ? 'text-sm' : 'text-base', delta && (amount < 0 ? 'text-danger' : 'text-accent'), className)} aria-label={`${sign}${n} ${label}`}>
      <PointCoin size={size === 'sm' ? 16 : 20} />
      <span aria-hidden>
        {sign}
        {n}
      </span>
    </span>
  );
}

/** Inline message block. Info is neutral; success/warn/danger use one flat colour field each. */
export function Notice({ tone = 'info', title, children, action, className }: { tone?: 'info' | 'success' | 'warn' | 'danger'; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  const tones = { info: 'bg-ink/[0.05]', success: 'bg-accent-soft text-accent-ink', warn: 'bg-butter', danger: 'bg-danger/12 text-danger' };
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-tile px-4 py-3 text-sm', tones[tone], className)}>
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5 opacity-85')}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export { Popover, Menu, ContextMenu, Tooltip, Toolbar, type MenuItem } from './overlay';
