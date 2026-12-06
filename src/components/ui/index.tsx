import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LoadingCritter, SproutPot } from '@/components/illustrations';
import { CameoBack, CameoFront, EDGE, type CameoSpec } from '@/world/cameos';
import { PandaArt } from '@/world/mascots';

/* ───────── Button ─────────
 * Chunky, tactile game buttons: a soft 3D "edge" that presses down on click.
 */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'leaf' | 'soft' | 'sun';
// Every raised button shares one physics: a 4px edge that compresses to 1px when pressed.
const RAISED = 'hover:-translate-y-px active:translate-y-[3px]';
const VARIANTS: Record<Variant, string> = {
  primary: `bg-accent text-white shadow-[0_4px_0_0_var(--sl-accent-edge)] hover:brightness-110 active:shadow-[0_1px_0_0_var(--sl-accent-edge)] ${RAISED}`,
  secondary: `bg-card text-ink ring-1 ring-line shadow-[0_4px_0_0_var(--sl-border)] hover:bg-accent-wash active:shadow-[0_1px_0_0_var(--sl-border)] ${RAISED}`,
  ghost: 'text-ink hover:bg-ink/[0.06] active:bg-ink/[0.1]',
  danger: `bg-danger text-white shadow-[0_4px_0_0_#a83e55] active:shadow-[0_1px_0_0_#a83e55] ${RAISED}`,
  leaf: `bg-accent-soft text-accent-ink shadow-[0_4px_0_0_#b8dfb4] active:shadow-[0_1px_0_0_#b8dfb4] ${RAISED}`,
  soft: 'bg-ink/[0.05] text-ink hover:bg-ink/[0.09] active:bg-ink/[0.13]',
  sun: `bg-butter text-ink shadow-[0_4px_0_0_var(--sl-yellow-strong)] active:shadow-[0_1px_0_0_var(--sl-yellow-strong)] ${RAISED}`,
};
// Heights follow Fitts's Law: 36 / 44 / 56px — every target is at least 36px, primary actions 44px+.
const SIZES = { sm: 'h-9 px-3.5 text-sm rounded-control gap-1.5', md: 'h-11 px-5 rounded-control gap-2', lg: 'h-14 px-7 text-lead rounded-tile gap-2.5', icon: 'h-11 w-11 rounded-control justify-center' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof SIZES;
  /** Shows a small spinner, keeps the label width and blocks repeat clicks. */
  loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', className, type = 'button', loading, disabled, children, ...p }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'relative inline-flex select-none items-center justify-center whitespace-nowrap font-extrabold transition-[transform,box-shadow,background-color,filter] duration-150 ease-out',
        'disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none disabled:saturate-50',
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
            <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-current border-r-transparent opacity-80" />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
});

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
    // No container: the title is white-outlined so it reads on any sky, and only the one-line subtitle
    // gets a small solid caption. Fewer boxes, more world.
    <header className={cn('relative isolate mb-6 flex flex-wrap items-end gap-x-4 gap-y-3 px-1 pt-2', className)}>
      {art && <div className="relative grid h-14 w-14 shrink-0 -rotate-3 place-items-center rounded-tile bg-card shadow-[var(--sl-surface-ring),var(--sl-float)] md:h-16 md:w-16">{art}</div>}
      <div className="relative min-w-0 flex-1 max-sm:basis-[calc(100%-4.5rem)] sm:min-w-[18rem]">
        <h1 className="sl-world-title text-left text-display leading-none md:text-hero">{title}</h1>
        {subtitle && <p className="mt-2 w-fit max-w-2xl rounded-full bg-card/95 px-3 py-1 text-small font-bold leading-snug text-muted shadow-[var(--sl-surface-ring)]">{subtitle}</p>}
      </div>
      {mascot && (
        // The svg's sign edge (y = EDGE) lines up with the top of the panel below (header margin = 1.5rem);
        // the body under the edge is clipped away so it reads as standing behind that panel.
        <div className="pointer-events-none relative hidden w-[118px] self-stretch sm:block md:w-[145px]" aria-hidden>
          <svg viewBox="-120 -235 240 165" className="absolute bottom-[calc(-1.5rem-8px)] right-0 h-[76px] overflow-visible md:bottom-[calc(-1.5rem-11px)] md:h-[100px]">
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

/* ───────── Form fields ───────── */
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {children(id)}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs font-bold text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
const inputCls = 'w-full rounded-control border-2 border-line bg-card2 px-4 py-2.5 text-ink placeholder:text-muted/70 outline-none focus-visible:outline-none focus:border-brand focus:bg-card focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--sl-green)_18%,transparent)] transition-[border-color,background-color,box-shadow] duration-150';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(inputCls, 'min-h-24 resize-y', className)} {...p} />;
});
export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(inputCls, 'appearance-none bg-[length:14px] bg-[position:right_0.9rem_center] bg-no-repeat pr-9', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b786f' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...p}
    />
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-2">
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
        onClick={() => onChange(!checked)}
        className={cn('relative h-8 w-14 shrink-0 rounded-full transition-colors', checked ? 'bg-brand shadow-[inset_0_-2px_0_var(--sl-green-edge)]' : 'bg-ink/10')}
      >
        <span className={cn('absolute top-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_4px_rgba(57,71,62,.25)] transition-all', checked ? 'left-[1.6rem]' : 'left-1')} />
        <span className="sr-only">{checked ? 'On' : 'Off'}</span>
      </button>
    </div>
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
      className={cn('h-2 w-full cursor-pointer appearance-none rounded-full bg-ink/10 accent-[var(--sl-green)]', className)}
    />
  );
}

/* ───────── Pills, tabs ───────── */
export function Pill({ children, className, tone = 'neutral' }: { children: ReactNode; className?: string; tone?: 'neutral' | 'pink' | 'sage' | 'lav' | 'butter' | 'danger' }) {
  const tones = { neutral: 'bg-ink/[0.06]', pink: 'bg-pink', sage: 'bg-mint', lav: 'bg-lav', butter: 'bg-butter', danger: 'bg-danger/15 text-danger' };
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold', tones[tone], className)}>{children}</span>;
}

export function Tabs<T extends string>({ value, onChange, tabs, className, label }: { value: T; onChange: (v: T) => void; tabs: Array<{ id: T; label: ReactNode }>; className?: string; label: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn('sl-hud inline-flex flex-wrap gap-1 rounded-full p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn('shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-[background-color,color,box-shadow] duration-200', value === t.id ? 'bg-accent text-white shadow-[inset_0_-2px_0_var(--sl-accent-edge)]' : 'text-muted hover:bg-accent-wash hover:text-ink dark:hover:bg-ink/10')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ───────── Modal (accessible dialog) ───────── */
export function Modal({ open, onClose, title, children, wide, footer, hero }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode; /** Celebration layout: the title is for screen readers, the content is the headline. */ hero?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])') ?? []).filter((x) => !x.hasAttribute('disabled'));
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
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
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="sl-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#23362b]/35 p-3 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn('sl-sheet relative max-h-[90vh] w-full overflow-auto rounded-sheet bg-bg p-6 shadow-lift ring-1 ring-line sl-scroll', wide ? 'max-w-3xl' : 'max-w-md', hero && 'overflow-x-hidden pt-0')}>
        <div className={cn('flex items-start justify-between gap-4', hero ? 'absolute right-4 top-4 z-10' : 'mb-4')}>
          <h2 id={titleId} className={cn('text-title leading-tight', hero && 'sr-only')}>
            {title}
          </h2>
          <button onClick={onClose} aria-label="Close dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-muted shadow-soft ring-1 ring-line transition hover:rotate-90 hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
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
export function ProgressBar({ value, className, tone = 'pink', label }: { value: number; className?: string; tone?: 'pink' | 'sage' | 'lav' | 'butter'; label: string }) {
  const tones = { pink: 'bg-brand', sage: 'bg-brand', lav: 'bg-[var(--sl-lav-strong)]', butter: 'bg-[var(--sl-yellow-strong)]' };
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={cn('h-3.5 w-full overflow-hidden rounded-full bg-ink/[0.08] p-[2px] shadow-[inset_0_1px_2px_rgba(57,71,62,.12)]', className)} role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cn('h-full min-w-[10px] rounded-full transition-[width] duration-700', tones[tone], pct === 0 && 'opacity-0')}
        style={{ width: `${pct}%`, backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,.45) 0 40%, transparent 40%)' }}
      />
    </div>
  );
}

export function ProgressRing({ value, size = 220, stroke = 14, children, color = 'var(--sl-green)' }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--sl-border)" strokeWidth={stroke} fill="none" />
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

/* ───────── Empty state ───────── */
export function EmptyState({ title, body, action, art }: { title: string; body?: ReactNode; action?: ReactNode; art?: ReactNode }) {
  return (
    <div className="sl-surface flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
      <div className="mb-1">{art ?? <PandaArt mood="peek" sparks={false} className="h-24 w-auto" />}</div>
      <h3 className="text-xl">{title}</h3>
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
      <span className="font-display text-sm font-semibold">{label}…</span>
    </div>
  );
}
