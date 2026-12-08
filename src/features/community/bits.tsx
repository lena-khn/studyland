import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MiniAvatar } from '@/features/social/FriendsStudying';
import { cn } from '@/lib/utils';

export type OnlineStatus = 'focusing' | 'break' | 'available' | 'away' | null | undefined;

export const STATUS_LABEL: Record<string, string> = { focusing: 'Focusing', break: 'On a break', available: 'Available', away: 'Away' };
export const STATUS_DOT: Record<string, string> = {
  focusing: 'bg-terra',
  break: 'bg-[var(--sl-sky-strong)]',
  available: 'bg-accent-bright',
  away: 'bg-ink/20',
};
export const STATUS_CHIP: Record<string, string> = { focusing: 'bg-terra-soft', break: 'bg-sky', available: 'bg-accent-soft', away: 'bg-ink/[0.06] text-muted' };

export function AvatarWithStatus({ cfg, status, size = 40 }: { cfg: unknown; status?: OnlineStatus; size?: number }) {
  return (
    <span className="relative shrink-0">
      <MiniAvatar cfg={cfg} size={size} />
      {status !== undefined && <span className={cn('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card', status ? STATUS_DOT[status] : 'bg-ink/20')} aria-hidden />}
    </span>
  );
}

/** A person's name that opens their profile. */
export function UserLink({ id, name, className }: { id: string; name: string; className?: string }) {
  return (
    <Link to={`/app/community/u/${id}`} className={cn('font-semibold hover:underline decoration-1 underline-offset-2', className)}>
      {name}
    </Link>
  );
}

/** Rounded section on the garden backdrop. */
export function Panel({ title, action, children, className, icon }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <section className={cn('sl-surface flex flex-col gap-3 p-4 md:p-5', className)}>
      {(title || action) && (
        <div className="flex items-center gap-2">
          {icon}
          {title && <h2 className="flex-1 font-display text-[1.15rem] leading-tight">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ children, tone = 'butter' }: { children: ReactNode; tone?: 'butter' | 'mint' | 'danger' }) {
  return (
    <p className={cn('anim-rise rounded-control px-4 py-2.5 text-sm', tone === 'butter' ? 'bg-card2 ring-1 ring-line' : tone === 'mint' ? 'bg-accent-soft text-accent-ink' : 'bg-danger/10 text-danger')} role={tone === 'danger' ? 'alert' : 'status'}>
      {children}
    </p>
  );
}
