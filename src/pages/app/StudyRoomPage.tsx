/**
 * A live study room. Everyone sees the same focus/break phase (derived from the server's
 * session start time), sits in the illustrated room with their own avatar and pet, can send
 * reactions and (in private rooms) chat. Each client sends a heartbeat every 30 s; the server
 * credits only continuous presence during focus phases and grants the together bonus from
 * that, so points can't be claimed by the client. Leaving is always free.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Coffee, Copy, Hand, Heart, Link2, LogOut, MessageCircle, PartyPopper, Play, Settings2, Square, Star, UserMinus, UserPlus, WifiOff } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { friends, rooms, type FriendEntry, type RoomPerson, type RoomSession, type SessionSummaryRow, type StudyRoom } from '@/services/social';
import { CloudGate } from '@/features/social/CloudGate';
import { EnvironmentScene, STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { Sky } from '@/features/house/HouseStage';
import { Button, Card, EmptyState, Modal, ProgressRing, Select, Spinner } from '@/components/ui';
import { Confetti } from '@/components/illustrations';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useTimer } from '@/stores/timer';
import { startTimer } from '@/features/engine';
import { DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { isBreak } from '@/game/timer';
import { timeOfDay, useNow } from '@/lib/hooks';
import { cn, formatDuration } from '@/lib/utils';
import { Logo } from '@/components/brand';
import { ChatPanel } from '@/features/community/ChatPanel';
import { roomPhase, sessionMinutes } from '@/features/community/rules';
import { EmptyArt } from '@/features/community/art';
import { AvatarWithStatus, Notice, STATUS_LABEL } from '@/features/community/bits';

const HEARTBEAT_MS = 30_000;
const REACTIONS = [
  { id: 'wave', label: 'Wave', icon: <Hand size={18} /> },
  { id: 'cheer', label: 'Cheer', icon: <PartyPopper size={18} /> },
  { id: 'heart', label: 'Heart', icon: <Heart size={18} /> },
  { id: 'coffee', label: 'Break soon?', icon: <Coffee size={18} /> },
  { id: 'star', label: 'Great job', icon: <Star size={18} /> },
];

export default function StudyRoomPage() {
  return (
    <CloudGate feature="Study rooms">
      <Room />
    </CloudGate>
  );
}

type Status = 'focusing' | 'break' | 'available';
interface Live {
  user_id: string;
  status: Status;
}
const petOf = (c: unknown): { kind: CompanionKind; accessory?: string } | null => {
  const p = c as { kind?: CompanionKind; accessory?: string } | null;
  return p?.kind ? { kind: p.kind, accessory: p.accessory } : null;
};

function Room() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const me = useAuth((s) => s.user!.id);
  const ageGroup = useGame((s) => (s.profile.ageGroup === 'adult' ? 'adult' : 'teen'));
  const active = useTimer((s) => s.active);
  const [room, setRoom] = useState<StudyRoom | null | undefined>(undefined);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [people, setPeople] = useState<RoomPerson[]>([]);
  const [live, setLive] = useState<Record<string, Live>>({});
  const [conn, setConn] = useState<'connecting' | 'live' | 'lost'>('connecting');
  const [offset, setOffset] = useState(0);
  const [bubbles, setBubbles] = useState<Array<{ id: number; from: string; reaction: string }>>([]);
  const [reactionCount, setReactionCount] = useState(0);
  const [mySeconds, setMySeconds] = useState(0);
  const [chatOpen, setChatOpen] = useState(true);
  const [chatId, setChatId] = useState<string | null>(null);
  const [invite, setInvite] = useState(false);
  const [settings, setSettings] = useState(false);
  const [summary, setSummary] = useState<{ rows: SessionSummaryRow[]; minutes: number; points: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const celebrated = useRef<string | null>(null);
  const now = useNow(1000);
  const serverNow = now + offset;

  const myStatus: Status = active?.running ? (isBreak(active.mode) ? 'break' : 'focusing') : 'available';
  const phase = session ? roomPhase(session, serverNow) : null;
  const sharedStatus: Status = phase?.phase === 'focus' ? 'focusing' : phase?.phase === 'break' ? 'break' : myStatus;
  const isHost = room?.owner === me;

  const load = useCallback(async () => {
    try {
      const r = await rooms.get(id);
      setRoom(r.room);
      setSession(r.session);
      if (r.room) setPeople(await rooms.people(id));
    } catch (e) {
      setErr((e as Error).message);
      setRoom(null);
    }
  }, [id]);

  useEffect(() => {
    void load();
    rooms.serverNow().then(setOffset).catch(() => undefined);
  }, [load]);

  // chat for private rooms
  useEffect(() => {
    if (room && !room.is_public && room.chat_enabled) rooms.openChat(room.id).then(setChatId).catch(() => setChatId(null));
    else setChatId(null);
  }, [room]);

  // realtime: presence for instant seat updates, broadcast for reactions and session changes
  const statusRef = useRef(sharedStatus);
  statusRef.current = sharedStatus;
  useEffect(() => {
    if (!room) return;
    const ch = rooms.channel(room, ageGroup);
    chRef.current = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState<Live>();
      const next: Record<string, Live> = {};
      Object.entries(st).forEach(([k, v]) => {
        const p = v[v.length - 1];
        if (p && p.user_id === k) next[k] = { user_id: k, status: p.status === 'focusing' || p.status === 'break' ? p.status : 'available' };
      });
      setLive(next);
    })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (typeof payload?.from !== 'string' || !REACTIONS.some((r) => r.id === payload.reaction)) return;
        const b = { id: Math.random(), from: payload.from as string, reaction: payload.reaction as string };
        setBubbles((x) => [...x.slice(-8), b]);
        setReactionCount((n) => n + 1);
        window.setTimeout(() => setBubbles((x) => x.filter((y) => y.id !== b.id)), 3500);
      })
      .on('broadcast', { event: 'session' }, () => void load())
      .on('broadcast', { event: 'members' }, () => void load())
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          setConn('live');
          void ch.track({ user_id: me, status: statusRef.current });
          void load();
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setConn('lost');
      });
    const back = () => {
      setConn('connecting');
      void load();
    };
    window.addEventListener('online', back);
    return () => {
      window.removeEventListener('online', back);
      void ch.untrack();
      void ch.unsubscribe();
      chRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id, ageGroup]);

  useEffect(() => {
    if (conn === 'live') void chRef.current?.track({ user_id: me, status: sharedStatus });
  }, [sharedStatus, conn, me]);

  // server heartbeat (verified minutes)
  const roomId = room?.id;
  useEffect(() => {
    if (!roomId) return;
    let dead = false;
    const beat = () =>
      rooms
        .heartbeat(roomId, statusRef.current)
        .then((r) => !dead && setMySeconds(r.focus_seconds ?? 0))
        .catch(() => undefined);
    void beat();
    const t = window.setInterval(beat, HEARTBEAT_MS);
    const vis = () => document.visibilityState === 'visible' && void beat();
    document.addEventListener('visibilitychange', vis);
    return () => {
      dead = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [roomId, session?.id]);

  // end of session: claim the verified reward and celebrate together
  const phaseName = phase?.phase;
  useEffect(() => {
    if (!session || phaseName !== 'done' || celebrated.current === session.id) return;
    if (Date.now() + offset - new Date(session.started_at).getTime() > (session.duration_min + 10) * 60_000) return; // an old session
    celebrated.current = session.id;
    void (async () => {
      await rooms.heartbeat(id, 'available').catch(() => undefined);
      const r = await rooms.claim(session.id).catch(() => null);
      const rows = await rooms.summary(session.id).catch(() => [] as SessionSummaryRow[]);
      if (r?.wallet) {
        const g = useGame.getState();
        useGame.setState({ wallet: { ...g.wallet, points: r.wallet.points, xp: r.wallet.xp } });
      }
      if (rows.length) setSummary({ rows, minutes: r?.minutes ?? 0, points: r?.points ?? 0 });
    })();
  }, [phaseName, session, offset, id]);

  const startShared = async (focus: number, brk: number, cycles: number) => {
    try {
      const s = await rooms.startTimer(id, focus, brk, cycles);
      setSession(s);
      celebrated.current = null;
      void chRef.current?.send({ type: 'broadcast', event: 'session', payload: {} });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const focusAlong = () => {
    if (!phase || phase.phase !== 'focus') return;
    useTimer.getState().setMeta({ customMin: Math.max(1, Math.round((phase.phaseLeftMs / 60000) * 10) / 10), label: room?.name ?? 'Study room', location: room?.environment ?? 'cafe' });
    startTimer('custom');
  };
  const react = (reaction: string) => void chRef.current?.send({ type: 'broadcast', event: 'reaction', payload: { from: me, reaction } });
  const leave = async () => {
    const r = await rooms.leave(id).catch(() => null);
    void chRef.current?.send({ type: 'broadcast', event: 'members', payload: {} });
    if (r && r.minutes > 0) {
      const rows = session ? await rooms.summary(session.id).catch(() => [] as SessionSummaryRow[]) : [];
      celebrated.current = 'left';
      setSummary({ rows, minutes: r.minutes, points: r.points });
    } else nav('/app/community/rooms');
  };

  const seated = useMemo(() => {
    const here = people.filter((p) => p.here || live[p.user_id] || p.user_id === me);
    return here.map((p) => {
      const st = live[p.user_id]?.status ?? (p.status === 'away' ? 'available' : p.status);
      return {
        cfg: { ...DEFAULT_AVATAR, ...((p.avatar as AvatarConfig) ?? {}) },
        pose: st === 'focusing' ? ('study' as const) : st === 'break' ? ('eat' as const) : ('sit' as const),
        label: p.user_id === me ? 'You' : p.display_name,
        status: st,
        pet: petOf(p.companion),
      };
    });
  }, [people, live, me]);

  if (room === undefined) return <Spinner label="Opening the study room" />;
  if (room === null)
    return (
      <EmptyState
        art={<EmptyArt kind="bench" />}
        title="Room unavailable"
        body={err ?? 'This room doesn’t exist or you’re not a member.'}
        action={
          <Link to="/app/community/rooms">
            <Button>Back to the lobby</Button>
          </Link>
        }
      />
    );
  const env = STUDY_ENVIRONMENTS.find((e) => e.id === room.environment);
  const presentCount = Object.keys(live).length || seated.length;

  return (
    <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1fr_330px]">
      <div className="flex flex-col gap-3">
        <div className="sl-surface flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl">{room.name}</h1>
            <p className="text-sm text-muted">
              {env?.name} · {room.is_public ? 'Public space' : 'Private room'} · {presentCount} here
            </p>
          </div>
          <div className="flex gap-2">
            {!room.is_public && (
              <Button variant="secondary" size="sm" onClick={() => setInvite(true)}>
                <UserPlus size={15} /> Invite
              </Button>
            )}
            {isHost && !room.is_public && (
              <Button variant="soft" size="sm" onClick={() => setSettings(true)} aria-label="Room settings">
                <Settings2 size={15} />
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={leave}>
              <LogOut size={15} /> Leave
            </Button>
          </div>
        </div>
        {conn !== 'live' && (
          <Notice>
            <WifiOff size={15} className="mr-1 inline" /> {conn === 'connecting' ? 'Connecting to the room…' : 'Connection lost. Reconnecting; your minutes keep counting when you’re back.'}
          </Notice>
        )}
        <div className="relative overflow-hidden rounded-blob border-2 border-line shadow-soft">
          <Sky tod={timeOfDay()} weather="clear" className="h-[46vh] min-h-80">
            <EnvironmentScene id={room.environment} avatars={seated} />
          </Sky>
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-wrap justify-center gap-2" aria-live="polite">
            {bubbles.map((b) => {
              const r = REACTIONS.find((x) => x.id === b.reaction);
              const who = b.from === me ? 'You' : (people.find((p) => p.user_id === b.from)?.display_name ?? 'Someone');
              return (
                <span key={b.id} className="anim-pop flex items-center gap-1 rounded-full bg-card px-3 py-1 text-sm font-bold shadow-soft">
                  {r?.icon} {who}
                </span>
              );
            })}
          </div>
          {phase && phase.phase !== 'done' && (
            <div className={cn('absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-extrabold shadow-soft', phase.phase === 'focus' ? 'bg-mint' : 'bg-sky')}>
              {phase.phase === 'focus' ? 'Focus' : 'Break'} · {formatDuration(phase.phaseLeftMs)}
            </div>
          )}
        </div>
        <div className="sl-surface flex flex-wrap items-center justify-center gap-2 p-2.5">
          {REACTIONS.map((r) => (
            <Button key={r.id} size="sm" variant="soft" onClick={() => react(r.id)} aria-label={r.label} title={r.label}>
              {r.icon}
            </Button>
          ))}
        </div>
        {chatId && (
          <section className="sl-surface p-3">
            <button className="flex w-full items-center gap-2 font-display text-lg" onClick={() => setChatOpen((o) => !o)} aria-expanded={chatOpen}>
              <MessageCircle size={18} className="text-leaf" /> Room chat
              <span className="flex-1" />
              {chatOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {chatOpen && (
              <ChatPanel
                className="mt-2"
                compact
                conversationId={chatId}
                people={Object.fromEntries(people.map((p) => [p.user_id, { name: p.display_name }]))}
                placeholder={phase?.phase === 'focus' ? 'Quiet focus time. Save it for the break?' : 'Say something kind'}
                emptyHint="Chat stays in this room."
              />
            )}
          </section>
        )}
      </div>
      <aside className="flex flex-col gap-4">
        <Card className="flex flex-col items-center gap-3">
          {phase && phase.phase !== 'done' ? (
            <>
              <ProgressRing value={phase.progress} size={170} color={phase.phase === 'focus' ? 'var(--sl-green)' : 'var(--sl-sky-strong)'}>
                <div className="text-center">
                  <div className="text-3xl font-black tabular-nums">{formatDuration(phase.phaseLeftMs)}</div>
                  <div className="text-xs font-extrabold uppercase text-muted">
                    {phase.phase === 'focus' ? 'Focus' : 'Break'} {phase.cycles > 1 ? `${phase.cycle}/${phase.cycles}` : ''}
                  </div>
                </div>
              </ProgressRing>
              <p className="text-center text-xs font-bold text-muted">Verified together: {Math.floor(mySeconds / 60)} min</p>
              {phase.phase === 'focus' && !active && (
                <Button size="sm" variant="secondary" onClick={focusAlong}>
                  <Play size={14} /> Also run my own timer
                </Button>
              )}
              {(isHost || session?.started_by === me) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    rooms
                      .endSession(id)
                      .then(() => chRef.current?.send({ type: 'broadcast', event: 'session', payload: {} }))
                      .then(load)
                      .catch((e) => setErr(e.message))
                  }
                >
                  <Square size={13} /> End for everyone
                </Button>
              )}
            </>
          ) : (
            <StartPanel defaults={{ focus: room.focus_min ?? 25, brk: room.break_min ?? 5 }} onStart={startShared} />
          )}
        </Card>
        <Card>
          <h2 className="mb-2 font-display text-lg">In this room</h2>
          <ul className="flex flex-col gap-1.5">
            {people.map((p) => {
              const here: Live | undefined = live[p.user_id];
              const st: Status | 'away' = here ? here.status : p.here ? p.status : 'away';
              return (
                <li key={p.user_id} className="flex items-center gap-2 text-sm">
                  <AvatarWithStatus cfg={p.avatar} status={st === 'away' ? null : (st as Status)} size={30} />
                  <span className="min-w-0 flex-1 truncate font-bold">
                    {p.user_id === me ? 'You' : p.display_name}
                    {p.role === 'owner' && <span className="ml-1 text-xs text-muted">host</span>}
                  </span>
                  <span className="text-xs text-muted">{STATUS_LABEL[st] ?? 'Away'}</span>
                  {isHost && p.user_id !== me && !room.is_public && (
                    <button
                      className="text-muted hover:text-danger"
                      aria-label={`Remove ${p.display_name}`}
                      onClick={async () => {
                        await rooms.removeMember(id, p.user_id).catch((e) => setErr(e.message));
                        void chRef.current?.send({ type: 'broadcast', event: 'members', payload: {} });
                        void load();
                      }}
                    >
                      <UserMinus size={15} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {err && <p className="mt-2 text-sm font-bold text-danger">{err}</p>}
        </Card>
      </aside>
      {!room.is_public && <InviteDialog open={invite} onClose={() => setInvite(false)} roomId={id} isHost={isHost} memberIds={people.map((p) => p.user_id)} />}
      {isHost && <RoomSettings open={settings} onClose={() => setSettings(false)} room={room} onSaved={load} />}
      <Modal
        open={!!summary}
        onClose={() => {
          setSummary(null);
          if (celebrated.current === 'left') nav('/app/community/rooms');
        }}
        title="Session complete!"
      >
        {summary && (
          <div className="relative flex flex-col items-center gap-3 text-center">
            <Confetti />
            <p className="font-display text-2xl">
              {summary.minutes} min together{summary.points > 0 ? ` · +${summary.points} points` : ''}
            </p>
            {summary.points === 0 && <p className="text-sm text-muted">Points come after 10 verified minutes with someone else studying too.</p>}
            {reactionCount > 0 && <p className="text-sm font-bold text-muted">{reactionCount} kind reactions shared</p>}
            <ul className="flex w-full flex-col gap-1.5">
              {summary.rows.map((r) => (
                <li key={r.user_id} className={cn('flex items-center gap-2 rounded-control px-3 py-1.5', r.is_me ? 'bg-mint' : 'bg-bg2')}>
                  <AvatarWithStatus cfg={r.avatar} size={30} />
                  <span className="flex-1 text-left font-bold">{r.is_me ? 'You' : r.display_name}</span>
                  <span className="text-sm font-extrabold tabular-nums">{r.minutes} min</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>
    </div>
  );
}

function StartPanel({ defaults, onStart }: { defaults: { focus: number; brk: number }; onStart: (f: number, b: number, c: number) => void }) {
  const [focus, setFocus] = useState(defaults.focus);
  const [brk, setBrk] = useState(defaults.brk);
  const [cycles, setCycles] = useState(2);
  return (
    <div className="flex w-full flex-col gap-2">
      <h2 className="font-display text-lg">Start a shared timer</h2>
      <div className="grid grid-cols-3 gap-2 text-xs font-bold">
        <label className="flex flex-col gap-1">
          Focus
          <Select value={focus} onChange={(e) => setFocus(Number(e.target.value))}>
            {[15, 25, 30, 45, 50, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          Break
          <Select value={brk} onChange={(e) => setBrk(Number(e.target.value))}>
            {[3, 5, 10, 15].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          Rounds
          <Select value={cycles} onChange={(e) => setCycles(Number(e.target.value))}>
            {[1, 2, 3, 4].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <Button onClick={() => onStart(focus, brk, cycles)}>
        <Play size={15} /> Start · {sessionMinutes(focus, brk, cycles)} min
      </Button>
      <p className="text-xs text-muted">Everyone in the room follows the same timer. Leaving early is fine.</p>
    </div>
  );
}

function RoomSettings({ open, onClose, room, onSaved }: { open: boolean; onClose: () => void; room: StudyRoom; onSaved: () => void }) {
  const [env, setEnv] = useState(room.environment);
  const [chat, setChat] = useState(room.chat_enabled ?? true);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} title="Room settings">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-bold">
          Place
          <Select value={env} onChange={(e) => setEnv(e.target.value)}>
            {STUDY_ENVIRONMENTS.filter((e) => e.id !== 'home').map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={chat} onChange={(e) => setChat(e.target.checked)} /> Room chat on
        </label>
        {err && <Notice tone="danger">{err}</Notice>}
        <Button
          onClick={async () => {
            try {
              await rooms.update(room.id, { environment: env, chat });
              onSaved();
              onClose();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          Save
        </Button>
      </div>
    </Modal>
  );
}

function InviteDialog({ open, onClose, roomId, isHost, memberIds }: { open: boolean; onClose: () => void; roomId: string; isHost: boolean; memberIds: string[] }) {
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [hours, setHours] = useState(72);
  const [uses, setUses] = useState(5);
  const [link, setLink] = useState<string | null>(null);
  const [links, setLinks] = useState<Awaited<ReturnType<typeof rooms.invites>>>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useCallback(() => rooms.invites(roomId).then(setLinks).catch(() => undefined), [roomId]);
  useEffect(() => {
    if (!open) return;
    friends.list().then(setList).catch(() => setList([]));
    if (isHost) void refresh();
  }, [open, isHost, refresh]);
  const candidates = list?.filter((f) => !memberIds.includes(f.id)) ?? [];
  return (
    <Modal open={open} onClose={onClose} title="Invite to this room">
      <div className="flex flex-col gap-4">
        <section>
          <h3 className="mb-1.5 font-display text-lg">Friends</h3>
          {list === null ? (
            <Spinner label="Loading friends" />
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted">All your friends are already here.</p>
          ) : (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {candidates.map((f) => (
                <li key={f.id} className="flex items-center gap-2 rounded-control p-1.5">
                  <AvatarWithStatus cfg={f.avatar} status={f.status} size={32} />
                  <span className="flex-1 font-bold">{f.display_name}</span>
                  <Button
                    size="sm"
                    variant={sent[f.id] ? 'leaf' : 'secondary'}
                    disabled={sent[f.id]}
                    onClick={() =>
                      rooms
                        .inviteFriend(roomId, f.id)
                        .then(() => setSent((s) => ({ ...s, [f.id]: true })))
                        .catch((e) => setErr(e.message))
                    }
                  >
                    {sent[f.id] ? 'Invited' : 'Invite'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {isHost && (
          <section className="flex flex-col gap-2">
            <h3 className="font-display text-lg">Share link</h3>
            <div className="grid grid-cols-2 gap-2 text-sm font-bold">
              <Select value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label="Expires after">
                <option value={24}>1 day</option>
                <option value={72}>3 days</option>
                <option value={168}>7 days</option>
              </Select>
              <Select value={uses} onChange={(e) => setUses(Number(e.target.value))} aria-label="Max uses">
                {[1, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} use{n > 1 ? 's' : ''}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  const token = await rooms.invite(roomId, hours, uses);
                  setLink(`${location.origin}/join/${token}`);
                  void refresh();
                } catch (e) {
                  setErr((e as Error).message);
                }
              }}
            >
              <Link2 size={15} /> Create link
            </Button>
            {link && (
              <div className="flex items-center gap-2 rounded-2xl bg-ink/5 p-2">
                <input readOnly value={link} className="min-w-0 flex-1 bg-transparent px-2 text-sm" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
                <Button size="sm" variant="soft" onClick={() => navigator.clipboard?.writeText(link)}>
                  <Copy size={14} /> Copy
                </Button>
              </div>
            )}
            {links.length > 0 && (
              <ul className="flex flex-col gap-1 text-xs">
                {links.map((i) => {
                  const expired = new Date(i.expires_at).getTime() < Date.now();
                  return (
                    <li key={i.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink/5 px-3 py-1.5">
                      <span>
                        {i.uses}/{i.max_uses} used · {i.revoked ? 'revoked' : expired ? 'expired' : `until ${new Date(i.expires_at).toLocaleDateString()}`}
                      </span>
                      {!i.revoked && !expired && (
                        <button className="font-bold text-danger" onClick={() => rooms.revoke(i.id).then(refresh)}>
                          Revoke
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-muted">Only share links with people you know. Links work only for your age group.</p>
          </section>
        )}
        {err && <Notice tone="danger">{err}</Notice>}
      </div>
    </Modal>
  );
}

export function JoinInvite() {
  const { token = '' } = useParams();
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const onboarded = useGame((s) => s.profile.onboarded);
  const nav = useNavigate();
  const [state, setState] = useState<'idle' | 'joining' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const valid = /^[A-Za-z0-9_-]{20,80}$/.test(token);
  useEffect(() => {
    if (!user || !valid || state !== 'idle') return;
    setState('joining');
    rooms
      .join(token)
      .then((roomId) => nav(onboarded ? `/app/study/${roomId}` : '/onboarding', { replace: true }))
      .catch((e) => {
        setMsg(e.message);
        setState('error');
      });
  }, [user, token, valid, state, nav, onboarded]);
  return (
    <div className="sl-paper grid min-h-dvh place-items-center p-6">
      <Card className="max-w-md text-center">
        <Logo className="mb-4 justify-center" />
        <CloudGate feature="Study room invitations">
          {!valid ? (
            <>
              <h1 className="mb-2 text-2xl">Invalid invitation</h1>
              <p className="text-muted">This link looks incomplete. Ask your friend to send it again.</p>
            </>
          ) : state === 'error' ? (
            <>
              <h1 className="mb-2 text-2xl">{/expired/i.test(msg) ? 'Invitation expired' : 'Invitation unavailable'}</h1>
              <p className="text-muted">{msg}</p>
              <Link to="/app/community/rooms">
                <Button className="mt-4">Go to the lobby</Button>
              </Link>
            </>
          ) : (
            <Spinner label={ready ? 'Joining the study room' : 'Checking your account'} />
          )}
        </CloudGate>
      </Card>
    </div>
  );
}
