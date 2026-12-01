import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Coffee, Copy, Hand, Heart, Link2, LogOut, PartyPopper, Play, Star, UserMinus, WifiOff } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { rooms, type RoomSession, type StudyRoom } from '@/services/social';
import { CloudGate } from '@/features/social/CloudGate';
import { EnvironmentScene, STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { Sky } from '@/features/house/HouseStage';
import { Button, Card, EmptyState, Modal, SectionTitle, Select, Spinner } from '@/components/ui';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useTimer } from '@/stores/timer';
import { startTimer } from '@/features/engine';
import { DEFAULT_AVATAR, type AvatarConfig } from '@/assets/characters';
import { isBreak } from '@/game/timer';
import { timeOfDay, useNow } from '@/lib/hooks';
import { formatDuration } from '@/lib/utils';
import { ECONOMY } from '@/game/config';
import { Logo } from '@/components/brand';

type Status = 'focusing' | 'break' | 'available';
interface Peer {
  user_id: string;
  name: string;
  avatar: AvatarConfig;
  status: Status;
}
const REACTIONS = [
  { id: 'wave', label: 'Wave', icon: <Hand size={18} /> },
  { id: 'cheer', label: 'Cheer', icon: <PartyPopper size={18} /> },
  { id: 'heart', label: 'Heart', icon: <Heart size={18} /> },
  { id: 'coffee', label: 'Coffee break?', icon: <Coffee size={18} /> },
  { id: 'star', label: 'Great job', icon: <Star size={18} /> },
];

export default function StudyRoomPage() {
  return (
    <CloudGate feature="Study rooms">
      <Room />
    </CloudGate>
  );
}

function Room() {
  const { id = '' } = useParams();
  const me = useAuth((s) => s.user!);
  const profile = useGame((s) => s.profile);
  const avatar = useGame((s) => s.avatar);
  const active = useTimer((s) => s.active);
  const summary = useTimer((s) => s.summary);
  const reward = useGame((s) => s.reward);
  const nav = useNavigate();
  const [room, setRoom] = useState<StudyRoom | null | undefined>(undefined);
  const [members, setMembers] = useState<Array<{ user_id: string; role: string; profile: { display_name: string } }>>([]);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [conn, setConn] = useState<'connecting' | 'live' | 'lost'>('connecting');
  const [offset, setOffset] = useState(0);
  const [bubbles, setBubbles] = useState<Array<{ id: number; from: string; reaction: string }>>([]);
  const [invite, setInvite] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const togetherSession = useRef<{ timerId: string; roomSession: string } | null>(null);
  const now = useNow(1000);

  const status: Status = active?.running ? (isBreak(active.mode) ? 'break' : 'focusing') : 'available';
  const isOwner = room?.owner === me.id;

  const load = () =>
    rooms
      .get(id)
      .then((r) => {
        setRoom(r.room);
        setSession(r.session);
        if (r.room) void rooms.people(id).then((ps) => setMembers(ps.map((x) => ({ user_id: x.user_id, role: x.role, profile: { display_name: x.display_name } })))).catch(() => undefined);
      })
      .catch((e) => {
        setErr(e.message);
        setRoom(null);
      });

  useEffect(() => {
    load();
    rooms.serverNow().then(setOffset).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!room) return;
    const ch = rooms.channel(room, profile.ageGroup === 'adult' ? 'adult' : 'teen');
    chRef.current = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState<Peer>();
      const next: Record<string, Peer> = {};
      Object.entries(st).forEach(([k, v]) => v[0] && (next[k] = v[0]));
      setPeers(next);
    })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        const b = { id: Math.random(), from: payload.from as string, reaction: payload.reaction as string };
        setBubbles((x) => [...x.slice(-8), b]);
        window.setTimeout(() => setBubbles((x) => x.filter((y) => y.id !== b.id)), 3500);
      })
      .on('broadcast', { event: 'session' }, () => load())
      .on('broadcast', { event: 'members' }, () => load())
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          setConn('live');
          ch.track({ user_id: me.id, name: profile.displayName, avatar, status });
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setConn('lost');
      });
    return () => {
      void ch.untrack();
      void ch.unsubscribe();
      chRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id]);

  // keep presence status fresh
  useEffect(() => {
    if (conn === 'live') chRef.current?.track({ user_id: me.id, name: profile.displayName, avatar, status });
  }, [status, conn, me.id, profile.displayName, avatar]);

  // reconnect on network return
  useEffect(() => {
    const on = () => {
      setConn('connecting');
      chRef.current?.subscribe();
      load();
    };
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // collaborative reward when a synced focus completes
  useEffect(() => {
    const t = togetherSession.current;
    if (!summary || !t || summary.id !== t.timerId || summary.kind !== 'focus') return;
    if (Object.keys(peers).length >= 2 && summary.durationMs >= ECONOMY.focus.shortMinutes * 60000) {
      reward({ key: `together:${t.roomSession}`, kind: 'together', points: ECONOMY.together.points, xp: ECONOMY.together.xp, label: 'Studied together' });
      useTimer.setState({ history: useTimer.getState().history.map((h) => (h.id === summary.id ? { ...h, together: true } : h)) });
    }
    togetherSession.current = null;
  }, [summary, peers, reward]);

  const serverNow = now + offset;
  const sessionEnd = session ? new Date(session.started_at).getTime() + session.duration_min * 60000 : 0;
  const sessionLive = session && serverNow < sessionEnd;

  const startSynced = async (min: number) => {
    try {
      const s = await rooms.startSynced(id, min);
      setSession(s);
      chRef.current?.send({ type: 'broadcast', event: 'session', payload: {} });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const focusAlong = () => {
    if (!session) return;
    const remainingMin = Math.max(1, (sessionEnd - serverNow) / 60000);
    useTimer.getState().setMeta({ customMin: Math.round(remainingMin * 10) / 10, label: room?.name ?? 'Study room', location: room?.environment ?? 'cafe' });
    const t = startTimer('custom');
    togetherSession.current = { timerId: t.id, roomSession: session.id };
  };
  const react = (reaction: string) => chRef.current?.send({ type: 'broadcast', event: 'reaction', payload: { from: me.id, reaction } });

  const seated = useMemo(() => {
    const list = Object.values(peers);
    if (!list.find((p) => p.user_id === me.id)) list.unshift({ user_id: me.id, name: profile.displayName, avatar, status });
    return list.map((p) => ({ cfg: { ...DEFAULT_AVATAR, ...(p.avatar ?? {}) }, pose: p.status === 'focusing' ? ('study' as const) : p.status === 'break' ? ('sit' as const) : ('stand' as const), label: p.user_id === me.id ? 'You' : p.name || 'Friend', status: p.status }));
  }, [peers, me.id, profile.displayName, avatar, status]);

  if (room === undefined) return <Spinner label="Opening the study room" />;
  if (room === null) return <EmptyState title="Room unavailable" body={err ?? 'This room doesn’t exist or you’re not a member.'} action={<Link to="/app/focus"><Button>Back to focus</Button></Link>} />;
  const env = STUDY_ENVIRONMENTS.find((e) => e.id === room.environment);

  return (
    <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl">{room.name}</h1>
            <p className="text-sm text-muted">
              {env?.name} · {room.is_public ? 'Public moderated space' : 'Private room'}
            </p>
          </div>
          <div className="flex gap-2">
            {isOwner && !room.is_public && (
              <Button variant="secondary" onClick={() => setInvite(true)}>
                <Link2 size={16} /> Invite
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={async () => {
                await rooms.leave(id).catch(() => null);
                chRef.current?.send({ type: 'broadcast', event: 'members', payload: {} });
                nav('/app/focus');
              }}
            >
              <LogOut size={16} /> Leave
            </Button>
          </div>
        </div>
        {conn !== 'live' && (
          <div className="flex items-center gap-2 rounded-2xl bg-butter px-4 py-2 text-sm font-bold" role="status">
            <WifiOff size={16} /> {conn === 'connecting' ? 'Connecting to the room…' : 'Connection lost — trying to reconnect. Your own timer keeps running.'}
          </div>
        )}
        <div className="relative overflow-hidden rounded-blob border-2 border-line shadow-soft">
          <Sky tod={timeOfDay()} weather="clear" className="h-[48vh] min-h-80">
            <EnvironmentScene id={room.environment} avatars={seated} />
          </Sky>
          <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-wrap justify-center gap-2" aria-live="polite">
            {bubbles.map((b) => {
              const r = REACTIONS.find((x) => x.id === b.reaction);
              const who = b.from === me.id ? 'You' : peers[b.from]?.name || 'Someone';
              return (
                <span key={b.id} className="anim-pop flex items-center gap-1 rounded-full bg-card px-3 py-1 text-sm font-bold shadow-soft">
                  {r?.icon} {who}: {r?.label}
                </span>
              );
            })}
          </div>
        </div>
        <Card className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-sm font-bold">Send a friendly reaction:</span>
          {REACTIONS.map((r) => (
            <Button key={r.id} size="sm" variant="soft" onClick={() => react(r.id)} aria-label={r.label}>
              {r.icon}
              <span className="hidden sm:inline">{r.label}</span>
            </Button>
          ))}
        </Card>
      </div>
      <aside className="flex flex-col gap-4">
        <Card>
          <SectionTitle>Synced timer</SectionTitle>
          {sessionLive ? (
            <div className="flex flex-col items-center gap-3">
              <div className="text-5xl font-black tabular-nums">{formatDuration(sessionEnd - serverNow)}</div>
              <p className="text-center text-sm text-muted">Everyone’s countdown uses the server clock, so you all finish together.</p>
              {active ? <p className="text-sm font-bold">Your timer is running — great!</p> : <Button onClick={focusAlong}><Play size={16} /> Focus along</Button>}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">Start a shared session — anyone in the room can join. Or just run your own timer independently.</p>
              <div className="flex flex-wrap gap-2">
                {[25, 45, 50].map((m) => (
                  <Button key={m} size="sm" onClick={() => startSynced(m)}>
                    {m} min
                  </Button>
                ))}
              </div>
              <Link to="/app/focus" className="text-sm font-bold text-rose">
                Use my own timer →
              </Link>
            </div>
          )}
        </Card>
        <Card>
          <SectionTitle>In this room</SectionTitle>
          <ul className="flex flex-col gap-2">
            {members.map((m) => {
              const p = peers[m.user_id];
              return (
                <li key={m.user_id} className="flex items-center gap-2 text-sm">
                  <span className={`h-2.5 w-2.5 rounded-full ${p ? (p.status === 'focusing' ? 'bg-rose' : p.status === 'break' ? 'bg-[#f3c86b]' : 'bg-leaf') : 'bg-ink/20'}`} aria-hidden />
                  <span className="flex-1 truncate font-bold">
                    {m.user_id === me.id ? 'You' : m.profile?.display_name}
                    {m.role === 'owner' && <span className="ml-1 text-xs text-muted">(host)</span>}
                  </span>
                  <span className="text-xs text-muted">{p ? { focusing: 'Focusing', break: 'Taking a break', available: 'Available' }[p.status] : 'Offline'}</span>
                  {isOwner && m.user_id !== me.id && (
                    <button
                      className="text-muted hover:text-danger"
                      aria-label={`Remove ${m.profile?.display_name}`}
                      onClick={async () => {
                        await rooms.removeMember(id, m.user_id).catch((e) => setErr(e.message));
                        chRef.current?.send({ type: 'broadcast', event: 'members', payload: {} });
                        load();
                      }}
                    >
                      <UserMinus size={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {err && <p className="mt-2 text-sm font-bold text-danger">{err}</p>}
        </Card>
      </aside>
      {isOwner && <InviteDialog open={invite} onClose={() => setInvite(false)} roomId={id} />}
    </div>
  );
}

function InviteDialog({ open, onClose, roomId }: { open: boolean; onClose: () => void; roomId: string }) {
  const [hours, setHours] = useState(72);
  const [uses, setUses] = useState(5);
  const [link, setLink] = useState<string | null>(null);
  const [list, setList] = useState<Awaited<ReturnType<typeof rooms.invites>>>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = () => rooms.invites(roomId).then(setList).catch(() => undefined);
  useEffect(() => {
    if (open) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Invite friends">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-bold">
            Expires after
            <Select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
              <option value={24}>1 day</option>
              <option value={72}>3 days</option>
              <option value={168}>7 days</option>
            </Select>
          </label>
          <label className="text-sm font-bold">
            Max uses
            <Select value={uses} onChange={(e) => setUses(Number(e.target.value))}>
              {[1, 3, 5, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <Button
          onClick={async () => {
            try {
              const token = await rooms.invite(roomId, hours, uses);
              setLink(`${location.origin}/join/${token}`);
              refresh();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          Create secure link
        </Button>
        {link && (
          <div className="flex items-center gap-2 rounded-2xl bg-ink/5 p-2">
            <input readOnly value={link} className="min-w-0 flex-1 bg-transparent px-2 text-sm" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
            <Button size="sm" variant="soft" onClick={() => navigator.clipboard?.writeText(link)}>
              <Copy size={14} /> Copy
            </Button>
          </div>
        )}
        <p className="text-xs text-muted">Only share links with people you know. The full link is shown once; we store only a hash of it.</p>
        {list.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {list.map((i) => {
              const expired = new Date(i.expires_at).getTime() < Date.now();
              return (
                <li key={i.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink/5 px-3 py-1.5">
                  <span>
                    {i.uses}/{i.max_uses} used · {i.revoked ? 'revoked' : expired ? 'expired' : `expires ${new Date(i.expires_at).toLocaleDateString()}`}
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
        {err && <p className="text-sm font-bold text-danger">{err}</p>}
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
              <Link to="/app/focus">
                <Button className="mt-4">Go to my focus room</Button>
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
