import { useEffect, useState } from 'react';
import { CloudGate } from './CloudGate';
import { friends, type FriendEntry } from '@/services/social';
import { useTownPresence } from './presence';
import { Avatar, DEFAULT_AVATAR, type AvatarConfig } from '@/assets/characters';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function MiniAvatar({ cfg, size = 36 }: { cfg?: unknown; size?: number }) {
  const c = (cfg && typeof cfg === 'object' ? { ...DEFAULT_AVATAR, ...(cfg as AvatarConfig) } : DEFAULT_AVATAR) as AvatarConfig;
  return (
    <svg viewBox="-15 -63.5 30 30" width={size} height={size} className="shrink-0 rounded-full bg-peach ring-2 ring-white shadow-[0_2px_6px_-2px_rgba(57,71,62,.35)]" aria-hidden>
      <Avatar cfg={c} />
    </svg>
  );
}

const LABEL = { focusing: 'Focusing', break: 'On a break', available: 'Available' } as const;
const CHIP = { focusing: 'bg-mint', break: 'bg-sky', available: 'bg-butter' } as const;
const DOT = { focusing: 'bg-[var(--sl-green-edge)]', break: 'bg-[var(--sl-sky-strong)]', available: 'bg-[var(--sl-yellow-strong)]' } as const;

function Inner() {
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const peers = useTownPresence();
  useEffect(() => {
    friends.list().then(setList).catch(() => setList([]));
  }, []);
  if (!list) return <p className="text-sm text-muted">Gathering your friends…</p>;
  if (!list.length)
    return (
      <p className="rounded-control bg-bg2 px-4 py-3 text-sm text-muted">
        Studying is cozier together.{' '}
        <Link to="/app/community/friends" className="font-extrabold text-leaf underline decoration-2 underline-offset-2">
          Find friends
        </Link>{' '}
        to see who’s focusing.
      </p>
    );
  return (
    <ul className="flex flex-col gap-1.5">
      {list.map((f) => {
        // friends-visible status from the server, or the public community presence
        const st = f.status ?? peers[f.id]?.status ?? null;
        const p = st ? { status: st } : null;
        return (
          <li key={f.id} className="flex items-center gap-2.5 rounded-control px-1.5 py-1 transition hover:bg-bg2">
            <span className="relative">
              <MiniAvatar cfg={f.avatar} size={38} />
              <span className={cn('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white', p ? DOT[p.status] : 'bg-ink/20')} aria-hidden />
            </span>
            <span className="flex-1 truncate font-extrabold">{f.display_name}</span>
            <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-extrabold', p ? CHIP[p.status] : 'bg-ink/[0.06] text-muted')}>{p ? LABEL[p.status] : 'Offline'}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function FriendsStudying() {
  return (
    <CloudGate feature="Friends" compact>
      <Inner />
    </CloudGate>
  );
}
