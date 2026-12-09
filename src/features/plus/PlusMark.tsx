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

/** The mark on a small paper disc, for the corner of thumbnails and cards. */
export function PlusBadge({ className, size = 22, label = 'StudyLand Plus' }: { className?: string; size?: number; label?: string }) {
  return (
    <span
      className={cn('pointer-events-none inline-grid place-items-center rounded-full bg-card', className)}
      style={{ width: size, height: size, boxShadow: '0 0 0 1.5px var(--sl-outline), 1px 1.5px 0 var(--sl-outline)' }}
      title={label}
    >
      <PlusStar size={size - 8} title={label} />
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
