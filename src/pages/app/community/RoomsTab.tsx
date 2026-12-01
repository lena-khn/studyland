/** Study room lobby: invitations, live rooms, my rooms, public spaces, create or join by link. */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Link2, Plus, Users, X } from 'lucide-react';
import { rooms, type LobbyRoom } from '@/services/social';
import { EnvironmentScene, STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { roomPhase } from '@/features/community/rules';
import { EmptyArt } from '@/features/community/art';
import { Notice, Panel } from '@/features/community/bits';
import { Button, EmptyState, Input, Modal, Select, Spinner } from '@/components/ui';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';

const ROOM_ENVS = STUDY_ENVIRONMENTS.filter((e) => e.id !== 'home');

export default function RoomsTab() {
  const nav = useNavigate();
  const [list, setList] = useState<LobbyRoom[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [joinLink, setJoinLink] = useState('');
  const load = useCallback(() => {
    rooms
      .lobby()
      .then((l) => {
        setList(l);
        setErr(null);
      })
      .catch((e) => setErr((e as Error).message));
  }, []);
  useEffect(() => {
    load();
    const id = window.setInterval(load, 30_000);
    return () => window.clearInterval(id);
  }, [load]);

  const enter = async (r: LobbyRoom) => {
    try {
      if (r.is_public && !r.mine) await rooms.joinPublic(r.id);
      nav(`/app/study/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const invites = list?.filter((r) => r.invited_by) ?? [];
  const mine = list?.filter((r) => r.mine && !r.is_public) ?? [];
  const spaces = list?.filter((r) => r.is_public) ?? [];

  return (
    <div className="flex flex-col gap-4">
      {err && <Notice tone="danger">{err}</Notice>}
      {invites.length > 0 && (
        <Panel title="Invitations">
          <ul className="flex flex-col gap-2">
            {invites.map((r) => (
              <li key={r.id} className="anim-rise flex flex-wrap items-center gap-3 rounded-[1.3rem] bg-butter/60 p-3">
                <span className="min-w-[10rem] flex-1">
                  <span className="font-display text-[1.05rem] font-semibold">{r.name}</span>
                  <span className="block text-xs font-bold text-muted">from {r.invited_by}</span>
                </span>
                <Button
                  size="sm"
                  onClick={async () => {
                    try {
                      await rooms.respondInvite(r.id, true);
                      nav(`/app/study/${r.id}`);
                    } catch (e) {
                      setErr((e as Error).message);
                    }
                  }}
                >
                  <Check size={14} /> Join
                </Button>
                <Button size="sm" variant="ghost" onClick={() => rooms.respondInvite(r.id, false).then(load)} aria-label="Decline">
                  <X size={14} />
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel
        title="My rooms"
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> New room
          </Button>
        }
      >
        {list === null ? (
          <Spinner label="Opening the lobby" />
        ) : mine.length === 0 ? (
          <EmptyState art={<EmptyArt kind="bench" />} title="No rooms yet" body="Make one and invite friends." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((r) => (
              <RoomCard key={r.id} r={r} onEnter={() => enter(r)} />
            ))}
          </ul>
        )}
        <form
          className="flex flex-wrap items-center gap-2 rounded-[1.1rem] bg-bg2 p-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const token = joinLink.trim().split('/join/').pop()?.split(/[?#]/)[0] ?? '';
            if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return setErr('That doesn’t look like an invite link.');
            try {
              const id = await rooms.join(token);
              nav(`/app/study/${id}`);
            } catch (er) {
              setErr((er as Error).message);
            }
          }}
        >
          <Link2 size={16} className="ml-1 text-muted" />
          <Input value={joinLink} onChange={(e) => setJoinLink(e.target.value)} placeholder="Paste an invite link" aria-label="Invite link" className="min-w-[12rem] flex-1 py-1.5" />
          <Button size="sm" type="submit" variant="secondary" disabled={!joinLink.trim()}>
            Join
          </Button>
        </form>
      </Panel>
      <Panel title="Public spaces">
        <p className="-mt-1 text-xs text-muted">Moderated. Avatars, timer and reactions only, no chat.</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {spaces.map((r) => (
            <RoomCard key={r.id} r={r} onEnter={() => enter(r)} />
          ))}
        </ul>
      </Panel>
      <CreateRoom open={creating} onClose={() => setCreating(false)} onCreated={(id) => nav(`/app/study/${id}`)} />
    </div>
  );
}

function RoomCard({ r, onEnter }: { r: LobbyRoom; onEnter: () => void }) {
  const now = useNow(1000);
  const phase =
    r.session_id && r.session_started_at
      ? roomPhase({ started_at: r.session_started_at, duration_min: r.session_duration ?? 25, focus_min: r.session_focus, break_min: r.session_break ?? 0, cycles: r.session_cycles ?? 1 }, now)
      : null;
  const live = phase && phase.phase !== 'done';
  return (
    <li>
      <button onClick={onEnter} className="group flex w-full flex-col overflow-hidden rounded-[1.4rem] bg-bg2 text-left transition-transform duration-200 hover:-translate-y-1 hover:shadow-lift">
        <div className="relative h-28 bg-gradient-to-b from-sky/60 to-mint/50">
          <EnvironmentScene id={r.environment} avatars={[]} />
          {live && (
            <span className={cn('absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-extrabold', phase.phase === 'focus' ? 'bg-mint' : 'bg-sky')}>
              {phase.phase === 'focus' ? 'Focusing' : 'Break'} · {Math.ceil(phase.phaseLeftMs / 60000)} min
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 p-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-[1.02rem] font-semibold">{r.name}</span>
            <span className="block truncate text-xs text-muted">
              {r.focus_min}/{r.break_min} min{r.owner_name && !r.is_public ? ` · ${r.owner_name}` : ''}
            </span>
          </span>
          <span className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold', r.here_now ? 'bg-mint' : 'bg-ink/[0.06] text-muted')}>
            <Users size={12} /> {r.here_now}
          </span>
        </div>
        {r.friends_here > 0 && <span className="-mt-2 px-3 pb-2 text-xs font-bold text-leaf">{r.friends_here} friend{r.friends_here > 1 ? 's' : ''} here</span>}
      </button>
    </li>
  );
}

function CreateRoom({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [env, setEnv] = useState('library');
  const [focus, setFocus] = useState(25);
  const [brk, setBrk] = useState(5);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="New study room" wide>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            onCreated(await rooms.create(name.trim() || 'Study room', env, focus, brk));
          } catch (er) {
            setErr((er as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Room name" aria-label="Room name" />
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ROOM_ENVS.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setEnv(e.id)} aria-pressed={env === e.id} className={cn('flex w-full flex-col overflow-hidden rounded-[1.1rem] text-left text-xs font-bold transition', env === e.id ? 'ring-[3px] ring-[#38a853]' : 'ring-1 ring-line hover:-translate-y-0.5')}>
                <span className="h-16 bg-gradient-to-b from-sky/60 to-mint/50">
                  <EnvironmentScene id={e.id} avatars={[]} />
                </span>
                <span className="truncate bg-card px-2 py-1">{e.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm font-bold">
            Focus
            <Select value={focus} onChange={(e) => setFocus(Number(e.target.value))}>
              {[15, 25, 30, 45, 50, 60, 90].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Break
            <Select value={brk} onChange={(e) => setBrk(Number(e.target.value))}>
              {[3, 5, 10, 15].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </Select>
          </label>
        </div>
        {err && <Notice tone="danger">{err}</Notice>}
        <Button type="submit" disabled={busy}>
          Create room
        </Button>
      </form>
    </Modal>
  );
}
