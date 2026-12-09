/**
 * The StudyLand Plus mark: a small rounded star with a leaf, drawn in the
 * landing's ink hand. It is the only premium indicator in the app: no
 * "PREMIUM" labels, no gold gradients. Put it in a corner of a thumbnail or
 * after a name, once.
 */
import { cn } from '@/lib/utils';

export function PlusStar({ size = 16, className, title = 'StudyLand Plus' }: { size?: number; className?: string; title?: string | null }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn('shrink-0', className)} role={title ? 'img' : undefined} aria-label={title ?? undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      {/* a soft five-point star with rounded tips */}
      <path
        d="M12 2.6c.6 0 1 .3 1.3.9l2.1 4.3 4.7.7c1.3.2 1.8 1.8.9 2.7l-3.4 3.3.8 4.7c.2 1.3-1.1 2.3-2.3 1.7L12 18.6l-4.2 2.2c-1.2.6-2.5-.4-2.3-1.7l.8-4.7-3.4-3.3c-.9-.9-.4-2.5.9-2.7l4.7-.7 2.1-4.3c.3-.6.8-.9 1.4-.9Z"
        fill="var(--sl-honey)"
        stroke="var(--sl-ink)"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M8.6 9.4c.9-.4 1.8-.6 2.6-.6" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      {/* a sprig: StudyLand grows things */}
      <path d="M15.6 15.6c1.9-.2 3.2.5 4 1.9-1.8.4-3.2-.2-4-1.9Z" fill="#7fa88f" stroke="var(--sl-ink)" strokeWidth={1.1} strokeLinejoin="round" />
    </svg>
  );
}

/** A small hand-drawn padlock in the same ink line as the star. */
export function LockGlyph({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={cn('shrink-0', className)} aria-hidden>
      <path d="M5 7V5.2a3 3 0 0 1 6 0V7" fill="none" stroke="var(--sl-ink)" strokeWidth={1.7} strokeLinecap="round" />
      <rect x="3" y="6.6" width="10" height="7.6" rx="2.2" fill="var(--sl-card)" stroke="var(--sl-ink)" strokeWidth={1.6} />
      <circle cx="8" cy="10.1" r="1.15" fill="var(--sl-ink)" />
    </svg>
  );
}

/**
 * The mark on a small paper disc, for the corner of thumbnails and cards.
 * `locked` adds a padlock tag: this is Plus and you can preview it but not use it yet.
 * Without `locked` it just says "this is from Plus" (owned, or you have Plus).
 */
export function PlusBadge({ className, size = 22, label, locked = false }: { className?: string; size?: number; label?: string; locked?: boolean }) {
  const text = label ?? (locked ? 'StudyLand Plus, locked: preview only' : 'StudyLand Plus');
  if (locked)
    return (
      <span
        className={cn('pointer-events-none inline-flex items-center gap-0.5 rounded-full bg-card pl-[3px] pr-[5px]', className)}
        style={{ height: size, boxShadow: '0 0 0 1.5px var(--sl-outline), 1px 1.5px 0 var(--sl-outline)' }}
        title={text}
        role="img"
        aria-label={text}
      >
        <PlusStar size={size - 8} title={null} />
        <LockGlyph size={size - 9} />
      </span>
    );
  return (
    <span
      className={cn('pointer-events-none inline-grid place-items-center rounded-full bg-card', className)}
      style={{ width: size, height: size, boxShadow: '0 0 0 1.5px var(--sl-outline), 1px 1.5px 0 var(--sl-outline)' }}
      title={text}
    >
      <PlusStar size={size - 8} title={text} />
    </span>
  );
}

/** Inline "locked" note after a name: star + lock, for lists and rows. */
export function PlusLockInline({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5 align-[-2px]', className)} role="img" aria-label="StudyLand Plus, locked">
      <PlusStar size={13} title={null} />
      <LockGlyph size={11} />
    </span>
  );
}

/** "StudyLand Plus" wordmark used in headings: the star, then the name. */
export function PlusWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-display font-bold tracking-tight', className)}>
      <PlusStar size={18} title={null} />
      <span>
        StudyLand <span className="sl-mark">Plus</span>
      </span>
    </span>
  );
}
