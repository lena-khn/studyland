import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { CheckCheck, Settings, Trash2 } from 'lucide-react';
import { useGame, type NotifType } from '@/stores/game';
import { Button, PageHeader } from '@/components/ui';
import { CommunityEmpty } from '@/features/community/Empty';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { cn } from '@/lib/utils';

/** Each notification kind gets an illustrated icon on a soft tint (one family per kind). */
const KIND: Record<NotifType, { icon: NavIconName; tint: string }> = {
  session: { icon: 'focus', tint: 'bg-butter' },
  break: { icon: 'companion', tint: 'bg-sky' },
  deadline: { icon: 'planner', tint: 'bg-mint' },
  exam: { icon: 'planner', tint: 'bg-lav' },
  achievement: { icon: 'achievements', tint: 'bg-butter' },
  friend: { icon: 'friends', tint: 'bg-lav' },
  unlock: { icon: 'shop', tint: 'bg-pink' },
  weekly: { icon: 'stats', tint: 'bg-sky' },
  system: { icon: 'bell', tint: 'bg-peach' },
};

export default function NotificationsPage() {
  const list = useGame((s) => s.notifications);
  const markAll = useGame((s) => s.markAllRead);
  const markRead = useGame((s) => s.markRead);
  const clear = useGame((s) => s.clearNotification);
  const clearRead = useGame((s) => s.clearRead);
  const unread = list.filter((n) => !n.read).length;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader mascot={{ who: 'panda', prop: 'letter' }}
        title="Notifications"
        subtitle={unread ? `${unread} gentle little ${unread === 1 ? 'update' : 'updates'} waiting for you.` : 'Gentle updates only. You choose exactly what you hear about.'}
        art={<NavIcon name="bell" size={40} />}
        actions={
          <>
            <Button variant="secondary" onClick={markAll} disabled={!list.some((n) => !n.read)}>
              <CheckCheck size={16} /> Mark all read
            </Button>
            {list.some((n) => n.read) && (
              <Button variant="soft" onClick={clearRead}>
                <Trash2 size={16} /> Clear read
              </Button>
            )}
            <Link to="/app/settings#notifications">
              <Button variant="soft">
                <Settings size={16} /> Preferences
              </Button>
            </Link>
          </>
        }
      />
      {list.length === 0 ? (
        <CommunityEmpty kind="notifications" />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((n) => {
            const k = KIND[n.type] ?? KIND.system;
            return (
              <li key={n.id} className="anim-rise">
                <div
                  className={cn(
                    'group flex items-start gap-4 rounded-card bg-card p-4 shadow-soft transition-transform duration-200 hover:-translate-y-0.5',
                    !n.read && 'ring-2 ring-brand/50',
                  )}
                >
                  <span className={cn('relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-transform group-hover:-rotate-6', k.tint)}>
                    <NavIcon name={k.icon} size={30} />
                    {!n.read && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-brand ring-2 ring-white" aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lead font-semibold leading-snug">
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.title}
                    </p>
                    {n.body && <p className="mt-0.5 text-muted">{n.body}</p>}
                    <p className="mt-1.5 text-sm font-bold text-muted">{formatDistanceToNow(n.at, { addSuffix: true })}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {n.link && (
                      <Link to={n.link} onClick={() => markRead([n.id])} aria-label={`Open: ${n.title}`} className="rounded-xl bg-mint px-3 py-1.5 text-sm font-extrabold text-ink shadow-[0_3px_0_#9fd3a6] transition hover:-translate-y-px">
                        Open
                      </Link>
                    )}
                    <button onClick={() => clear(n.id)} className="grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:bg-danger/10 hover:text-danger" aria-label={`Delete: ${n.title}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
