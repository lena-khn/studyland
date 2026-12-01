import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Notebook-style section tabs: little paper tabs that peek out above the
 * planner "page". Same a11y contract as the shared <Tabs> (role=tablist/tab,
 * aria-selected), just dressed as colored index tabs.
 */
export function NotebookTabs<T extends string>({
  value,
  onChange,
  tabs,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: Array<{ id: T; label: ReactNode; tint: string; icon?: ReactNode }>;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn('sl-noscrollbar flex items-end gap-1.5 overflow-x-auto px-3 pt-2', className)}>
      {tabs.map((t) => {
        const on = value === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 rounded-t-[1.1rem] px-4 font-display text-[0.95rem] font-semibold transition-[transform,background-color,color] duration-200 ease-out',
              on ? 'z-10 bg-card pb-3 pt-2.5 text-ink shadow-[0_-6px_14px_-10px_rgba(57,71,62,.45)]' : 'mt-1.5 bg-bg2 pb-2 pt-2 text-ink/65 hover:-translate-y-0.5 hover:text-ink',
            )}
          >
            <span aria-hidden className="h-2.5 w-2.5 rounded-full ring-2 ring-white/80" style={{ background: t.tint }} />
            {t.icon}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** A notebook "page": white card with a spiral binding down the left edge and faint ruled lines. */
export function NotebookPage({ children, className, ruled }: { children: ReactNode; className?: string; ruled?: boolean }) {
  return (
    <div
      className={cn('relative rounded-[1.75rem] bg-card p-5 pl-9 shadow-soft ring-1 ring-line/60 md:p-6 md:pl-11', className)}
      style={
        ruled
          ? { backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 31px, color-mix(in srgb, var(--sl-sky) 55%, transparent) 31px 32px)' }
          : undefined
      }
    >
      <Spiral />
      {children}
    </div>
  );
}

function Spiral() {
  return (
    <div aria-hidden className="pointer-events-none absolute bottom-6 left-2.5 top-6 flex flex-col justify-around md:left-3.5">
      {Array.from({ length: 7 }).map((_, i) => (
        <span key={i} className="block h-2.5 w-4 rounded-full bg-bg2 ring-2 ring-[color-mix(in_srgb,var(--sl-text)_22%,transparent)]" />
      ))}
    </div>
  );
}

/** Small washi-tape strip used as a decorative label on notebook cards. */
export function Washi({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn('absolute -top-2 left-6 h-4 w-14 -rotate-3 rounded-sm opacity-90', className)} style={{ background: color }} />;
}
