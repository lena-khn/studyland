/** Study clubs: browse, create, join; a club page with chat, members, building project and events. */
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Crown, Hammer, LogOut, Plus, Search, Shield, UserMinus, UserPlus, Users } from 'lucide-react';
import { clubs, type Club, type ClubColor, type ClubEmblem, type ClubMember, type ClubProject, type ProjectKind } from '@/services/community';
import { friends, type FriendEntry } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Confirm, EmptyState, Input, Modal, ProgressBar, Select, Spinner, Textarea } from '@/components/ui';
import { ChatPanel } from '@/features/community/ChatPanel';
import { EventsCard } from '@/features/community/Events';
import { ClubEmblemArt, CLUB_TINT, EmptyArt, ProjectArt, PROJECTS } from '@/features/community/art';
import { CommunityEmpty } from '@/features/community/Empty';
import { AvatarWithStatus, Notice, Panel, UserLink } from '@/features/community/bits';
import { projectStage, requestId } from '@/features/community/rules';
import { cn } from '@/lib/utils';

const EMBLEMS: ClubEmblem[] = ['sprout', 'book', 'star', 'moon', 'flask', 'palette', 'music', 'globe'];
const COLORS: ClubColor[] = ['mint', 'pink', 'sky', 'butter', 'lav', 'peach'];

export default function ClubsTab() {
  const nav = useNavigate();
  const [list, setList] = useState<Club[] | null>(null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(
    (search = '') =>
      clubs
        .list(search)
        .then((l) => {
          setList(l);
          setErr(null);
        })
        .catch((e) => setErr((e as Error).message)),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const mine = list?.filter((c) => c.is_member || c.invited) ?? [];
  const others = list?.filter((c) => !c.is_member && !c.invited) ?? [];
  return (
    <div className="flex flex-col gap-4">
      {err && <Notice tone="danger">{err}</Notice>}
      <Panel
        title="My clubs"
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} /> New club
          </Button>
        }
      >
        {list === null ? (
          <Spinner label="Finding clubs" />
        ) : mine.length === 0 ? (
          <CommunityEmpty kind="clubs" body="Clubs are small groups that study, build and plan together. Start one, or join one below." action={null} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((c) => (
              <ClubCard key={c.id} c={c} onOpen={() => nav(`/app/community/clubs/${c.id}`)} />
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Discover">
        <form
          className="relative max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void load(q);
          }}
        >
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clubs" aria-label="Search clubs" className="py-2 pl-9" />
        </form>
        {list !== null && others.length === 0 ? (
          <p className="text-sm text-muted">No other open clubs right now.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((c) => (
              <ClubCard key={c.id} c={c} onOpen={() => nav(`/app/community/clubs/${c.id}`)} />
            ))}
          </ul>
        )}
      </Panel>
      <CreateClub open={creating} onClose={() => setCreating(false)} onCreated={(id) => nav(`/app/community/clubs/${id}`)} />
    </div>
  );
}

function ClubCard({ c, onOpen }: { c: Club; onOpen: () => void }) {
  return (
    <li>
      <button onClick={onOpen} className="flex w-full flex-col gap-2 rounded-card p-3 text-left transition-transform duration-200 hover:-translate-y-1 hover:shadow-lift" style={{ background: `${CLUB_TINT[c.color]}66` }}>
        <span className="flex items-center gap-2.5">
          <ClubEmblemArt emblem={c.emblem} color={c.color} size={46} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-lead font-semibold">{c.name}</span>
            <span className="flex items-center gap-1 text-xs font-bold text-muted">
              <Users size={12} /> {c.members} · {c.week_minutes} min this week
            </span>
          </span>
          {c.invited && <span className="rounded-md bg-terra-soft px-2 py-0.5 text-[11px] font-semibold text-terra">Invited</span>}
          {c.my_role === 'owner' && <Crown size={15} className="text-[#e0a92e]" aria-label="You host this club" />}
        </span>
        {c.description && <span className="line-clamp-2 text-sm text-muted">{c.description}</span>}
        {c.active_project && c.project_goal ? (
          <ProgressBar value={(c.project_progress ?? 0) / c.project_goal} tone="sage" label={`${c.active_project}: ${c.project_progress} of ${c.project_goal}`} />
        ) : null}
      </button>
    </li>
  );
}

function CreateClub({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [emblem, setEmblem] = useState<ClubEmblem>('sprout');
  const [color, setColor] = useState<ClubColor>('mint');
  const [visibility, setVisibility] = useState<'open' | 'invite'>('open');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="New study club">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            onCreated(await clubs.create({ name, description: desc, emblem, color, visibility }));
          } catch (er) {
            setErr((er as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Club name" aria-label="Club name" required minLength={3} />
        <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={280} placeholder="What do you study together?" aria-label="Description" />
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Emblem">
          {EMBLEMS.map((em) => (
            <button type="button" key={em} onClick={() => setEmblem(em)} aria-pressed={emblem === em} aria-label={em} className={cn('rounded-[14px] transition', emblem === em ? 'ring-2 ring-[var(--sl-outline)] shadow-[0_0_0_6px_var(--sl-honey)]' : 'opacity-70 hover:opacity-100')}>
              <ClubEmblemArt emblem={em} color={color} size={44} />
            </button>
          ))}
        </div>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Colour">
          {COLORS.map((c) => (
            <button type="button" key={c} onClick={() => setColor(c)} aria-pressed={color === c} aria-label={c} className={cn('h-8 w-8 rounded-full ring-1 ring-line transition', color === c && 'ring-2 ring-[var(--sl-outline)] shadow-[0_0_0_6px_var(--sl-honey)]')} style={{ background: CLUB_TINT[c] }} />
          ))}
        </div>
        <Select value={visibility} onChange={(e) => setVisibility(e.target.value as 'open' | 'invite')} aria-label="Who can join">
          <option value="open">Anyone can join</option>
          <option value="invite">Invite only</option>
        </Select>
        {err && <Notice tone="danger">{err}</Notice>}
        <Button type="submit" disabled={busy || name.trim().length < 3}>
          Create club
        </Button>
      </form>
    </Modal>
  );
}

/* ───────── a single club ───────── */
export function ClubPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const me = useAuth((s) => s.user!.id);
  const [club, setClub] = useState<Club | null | undefined>(undefined);
  const [roster, setRoster] = useState<ClubMember[]>([]);
  const [projects, setProjects] = useState<ClubProject[]>([]);
  const [chat, setChat] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tone: 'mint' | 'danger' } | null>(null);
  const [inviting, setInviting] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const load = useCallback(async () => {
    const all = await clubs.list('', false).catch(() => [] as Club[]);
    const c = all.find((x) => x.id === id) ?? null;
    setClub(c);
    if (c?.is_member) {
      clubs.roster(id).then(setRoster).catch(() => undefined);
      clubs.openChat(id).then(setChat).catch(() => undefined);
    }
    if (c) clubs.projects(id).then(setProjects).catch(() => undefined);
  }, [id]);
  useEffect(() => {
    void load();
    return clubs.subscribeProjects(id, () => clubs.projects(id).then(setProjects).catch(() => undefined));
  }, [load, id]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) setMsg({ text: ok, tone: 'mint' });
      await load();
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: 'danger' });
    }
  };

  if (club === undefined) return <Spinner label="Opening the clubhouse" />;
  if (club === null) return <EmptyState art={<EmptyArt kind="clubhouse" />} title="Club unavailable" action={<Link to="/app/community/clubs"><Button variant="secondary">All clubs</Button></Link>} />;
  const host = club.my_role === 'owner' || club.my_role === 'officer';
  const active = projects.find((p) => !p.completed_at) ?? null;
  const finished = projects.filter((p) => p.completed_at);

  return (
    <div className="flex flex-col gap-4">
      <header className="sl-surface flex flex-wrap items-center gap-3 p-4" style={{ background: `color-mix(in srgb, ${CLUB_TINT[club.color]} 45%, var(--sl-card))` }}>
        <ClubEmblemArt emblem={club.emblem} color={club.color} size={64} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl leading-tight">{club.name}</h2>
          <p className="text-sm text-muted">
            {club.members} members · {club.week_minutes} min studied this week · {club.visibility === 'open' ? 'Open' : 'Invite only'}
          </p>
          {club.description && <p className="mt-1 text-sm">{club.description}</p>}
        </div>
        {club.is_member ? (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setInviting(true)}>
              <UserPlus size={14} /> Invite
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setLeaving(true)}>
              <LogOut size={14} /> Leave
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            {(club.visibility === 'open' || club.invited) && (
              <Button onClick={() => run(() => clubs.join(id), 'Welcome to the club!')}>
                <Check size={16} /> Join club
              </Button>
            )}
            {club.invited && (
              <Button variant="ghost" onClick={() => run(() => clubs.declineInvite(id)).then(() => nav('/app/community/clubs'))}>
                Decline
              </Button>
            )}
          </div>
        )}
      </header>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-4">
          <ProjectPanel club={club} active={active} host={host} onChange={() => clubs.projects(id).then(setProjects)} />
          {finished.length > 0 && (
            <Panel title="Built together">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {finished.map((p) => (
                  <li key={p.id} className="flex flex-col items-center rounded-tile bg-bg2 p-2 text-center">
                    <ProjectArt kind={p.kind} stage={4} size={140} />
                    <span className="text-sm font-extrabold">{p.title}</span>
                    <span className="text-xs text-muted">{p.contributors} helpers</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {club.is_member && chat && (
            <Panel title="Club chat">
              <ChatPanel conversationId={chat} people={Object.fromEntries(roster.map((r) => [r.user_id, { name: r.display_name }]))} emptyHint="Say hi to your club!" />
            </Panel>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <EventsCard clubId={id} canCreate={host} title="Club events" />
          {club.is_member && (
            <Panel title="Members">
              <ul className="flex flex-col gap-1.5">
                {roster.map((m) => (
                  <li key={m.user_id} className="flex items-center gap-2 rounded-control px-1 py-1">
                    <AvatarWithStatus cfg={m.avatar} size={34} />
                    <span className="min-w-0 flex-1">
                      <UserLink id={m.user_id} name={m.user_id === me ? 'You' : m.display_name} className="block truncate text-sm" />
                      <span className="text-xs text-muted">{m.week_minutes != null ? `${m.week_minutes} min this week` : ''}</span>
                    </span>
                    {m.role === 'owner' && <Crown size={14} className="text-[#e0a92e]" aria-label="Host" />}
                    {m.role === 'officer' && <Shield size={14} className="text-leaf" aria-label="Officer" />}
                    {club.my_role === 'owner' && m.user_id !== me && (
                      <Button size="sm" variant="ghost" onClick={() => run(() => clubs.manage(id, m.user_id, m.role === 'officer' ? 'demote' : 'promote'))} aria-label={m.role === 'officer' ? 'Make member' : 'Make officer'}>
                        <Shield size={13} />
                      </Button>
                    )}
                    {host && m.user_id !== me && m.role !== 'owner' && (club.my_role === 'owner' || m.role === 'member') && (
                      <Button size="sm" variant="ghost" onClick={() => run(() => clubs.manage(id, m.user_id, 'remove'), 'Removed from the club.')} aria-label={`Remove ${m.display_name}`}>
                        <UserMinus size={13} />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
      <InviteToClub open={inviting} onClose={() => setInviting(false)} clubId={id} memberIds={roster.map((r) => r.user_id)} />
      <Confirm open={leaving} onClose={() => setLeaving(false)} onConfirm={() => run(() => clubs.leave(id)).then(() => nav('/app/community/clubs'))} title={`Leave ${club.name}?`} body="Points you chipped in stay in the club’s projects." confirmLabel="Leave" danger />
    </div>
  );
}

function ProjectPanel({ club, active, host, onChange }: { club: Club; active: ClubProject | null; host: boolean; onChange: () => void }) {
  const points = useGame((s) => s.wallet.points);
  const [kind, setKind] = useState<ProjectKind>('flower-garden');
  const [amount, setAmount] = useState(10);
  const [req, setReq] = useState(requestId);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!active)
    return (
      <Panel title="Building project" icon={<Hammer size={18} className="text-leaf" />}>
        <div className="flex flex-col items-center gap-2 text-center">
          <ProjectArt kind={kind} stage={0} size={200} />
          {host ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Select value={kind} onChange={(e) => setKind(e.target.value as ProjectKind)} aria-label="Project" className="w-auto">
                {PROJECTS.map((p) => (
                  <option key={p.kind} value={p.kind}>
                    {p.name} · {p.goal} pts
                  </option>
                ))}
              </Select>
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await clubs.startProject(club.id, kind, PROJECTS.find((p) => p.kind === kind)!.name);
                    onChange();
                  } catch (e) {
                    setErr((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Start building
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted">No project yet. Club hosts can start one.</p>
          )}
          {err && <Notice tone="danger">{err}</Notice>}
        </div>
      </Panel>
    );
  const stage = projectStage(active.progress, active.goal);
  return (
    <Panel title={active.title} icon={<Hammer size={18} className="text-leaf" />}>
      <div className="flex flex-col items-center gap-3">
        <ProjectArt kind={active.kind} stage={stage} size={260} />
        <div className="w-full max-w-md">
          <ProgressBar value={active.progress / active.goal} tone="sage" label={`${active.progress} of ${active.goal} points`} />
          <p className="mt-1 text-center text-xs font-bold text-muted">
            {active.progress} / {active.goal} · {active.contributors} helpers · you gave {active.my_points}
          </p>
        </div>
        {club.is_member && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[5, 10, 25, 50].map((n) => (
              <Button key={n} size="sm" variant={amount === n ? 'sun' : 'soft'} onClick={() => setAmount(n)} aria-pressed={amount === n}>
                {n}
              </Button>
            ))}
            <Button
              disabled={busy || points < Math.min(amount, active.goal - active.progress)}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await clubs.contribute(active.id, amount, req);
                  const g = useGame.getState();
                  useGame.setState({ wallet: { ...g.wallet, points: r.wallet.points } });
                  setReq(requestId());
                  setErr(null);
                  onChange();
                } catch (e) {
                  setErr((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Hammer size={15} /> Chip in
            </Button>
          </div>
        )}
        {err && <Notice tone="danger">{err}</Notice>}
      </div>
    </Panel>
  );
}

function InviteToClub({ open, onClose, clubId, memberIds }: { open: boolean; onClose: () => void; clubId: string; memberIds: string[] }) {
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (open) friends.list().then(setList).catch((e) => setErr(e.message));
  }, [open]);
  const candidates = list?.filter((f) => !memberIds.includes(f.id)) ?? [];
  return (
    <Modal open={open} onClose={onClose} title="Invite friends">
      {err && <Notice tone="danger">{err}</Notice>}
      {list === null ? (
        <Spinner label="Loading friends" />
      ) : candidates.length === 0 ? (
        <EmptyState art={<EmptyArt kind="friends" />} title="Everyone’s already here" />
      ) : (
        <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
          {candidates.map((f) => (
            <li key={f.id} className="flex items-center gap-2.5 rounded-control p-2">
              <AvatarWithStatus cfg={f.avatar} status={f.status} size={36} />
              <span className="flex-1 font-extrabold">{f.display_name}</span>
              <Button
                size="sm"
                variant={sent[f.id] ? 'leaf' : 'secondary'}
                disabled={sent[f.id]}
                onClick={() =>
                  clubs
                    .invite(clubId, f.id)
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
    </Modal>
  );
}
