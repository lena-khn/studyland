/**
 * Together home: live study first.
 *
 * Everything here is real data — the server lobby (rooms I can see, who is present right now,
 * running sessions), the people actually in each live room (their own avatars), my friends'
 * online status and pending invitations. Nothing is padded with sample people: an empty
 * section says so plainly and offers the one useful next step.
 *
 * Order follows what someone came to do: answer an invitation → join a live room (friends'
 * first) → start a session / invite someone → see who's around → the rest of the commons.
 * Every room opens the one shared study café (/app/study/:id) — there is no second room.
 */
import { featureOn } from '@/game/features';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Check, Link2, Lock, Plus, ShieldCheck, UserPlus, X } from 'lucide-react';
import { friends, rooms, type FriendEntry, type LobbyRoom, type RoomAccess, type RoomPerson } from '@/services/social';
import type { Seated } from '@/features/focus/environments';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { isPlusPlace, studyPlace } from '@/features/studyroom/themes';
import { PlusBadge } from '@/features/plus/PlusMark';
import { ACCESS_LABEL, RoomForm } from '@/features/studyroom/RoomForm';
import { roomPhase, type PhaseInfo } from '@/features/community/rules';
import { AvatarWithStatus, Notice, STATUS_LABEL } from '@/features/community/bits';
import { EmptyArt, type EmptyKind } from '@/features/community/art';
import { DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { Button, Input, Modal, Spinner } from '@/components/ui';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';

const POLL_MS = 20_000;
const ease = [0.2, 0.8, 0.3, 1] as const;

function phaseOf(r: LobbyRoom, now: number): PhaseInfo | null {
  if (!r.session_id || !r.session_started_at) return null;
  const p = roomPhase(
    { started_at: r.session_started_at, duration_min: r.session_duration ?? 25, focus_min: r.session_focus, break_min: r.session_break ?? 0, cycles: r.session_cycles ?? 1, paused_at: r.session_paused_at, paused_sec: r.session_paused_sec ?? 0 },
    now,
  );
  return p.phase === 'done' ? null : p;
}

const envName = (id: string) => studyPlace(id)?.name ?? 'Study room';

/** The people actually in a room, drawn into its preview (seated, studying when the session is in focus). */
function seatedFrom(people: RoomPerson[] | undefined, phase: PhaseInfo | null): Seated[] {
  return (people ?? [])
    .filter((p) => p.here)
    .slice(0, 8)
    .map((p) => ({
      cfg: { ...DEFAULT_AVATAR, ...((p.avatar as Partial<AvatarConfig>) ?? {}) },
      pose: phase?.phase === 'focus' && !phase.paused ? 'study' : 'sit',
      label: p.display_name,
      status: p.status,
      pet: (p.companion as { kind?: CompanionKind; accessory?: string; coat?: string } | null)?.kind ? (p.companion as { kind: CompanionKind; accessory?: string; coat?: string }) : null,
    }));
}

/** Who is inside, as a little row of faces along the bottom of the place art. */
function InsideFaces({ seated }: { seated: Seated[] }) {
  if (!seated.length) return null;
  return (
    <span className="absolute bottom-2.5 left-3 flex -space-x-2" aria-label={`${seated.length} inside`}>
      {seated.slice(0, 5).map((p, i) => (
        <span key={i} className="rounded-full bg-card ring-2 ring-[var(--sl-card)]" title={p.label}>
          <AvatarWithStatus cfg={p.cfg} size={26} />
        </span>
      ))}
    </span>
  );
}

export default function RoomsTab() {
  const nav = useNavigate();
  const [list, setList] = useState<LobbyRoom[] | null>(null);
  const [mates, setMates] = useState<FriendEntry[] | null>(null);
  const [people, setPeople] = useState<Record<string, RoomPerson[]>>({});
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ invite?: FriendEntry | 'pick' } | null>(null);
  const [joining, setJoining] = useState(false);
  const now = useNow(1000);

  const load = useCallback(() => {
    rooms
      .lobby()
      .then((l) => {
        setList(l);
        setErr(null);
      })
      .catch((e) => setErr((e as Error).message));
    friends
      .list()
      .then(setMates)
      .catch(() => setMates([]));
  }, []);
  useEffect(() => {
    load();
    const id = window.setInterval(load, POLL_MS);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [load]);

  const enter = async (r: LobbyRoom) => {
    try {
      if (r.is_public && !r.mine) await rooms.joinPublic(r.id);
      else if (r.open_to_me) await rooms.joinOpen(r.id);
      nav(`/app/study/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const answer = async (r: LobbyRoom, accept: boolean) => {
    try {
      await rooms.respondInvite(r.id, accept);
      if (accept) nav(`/app/study/${r.id}`);
      else load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const groups = useMemo(() => {
    const all = list ?? [];
    const invites = all.filter((r) => r.invited_by);
    const rest = all.filter((r) => !r.invited_by);
    const isLive = (r: LobbyRoom) => r.here_now > 0 || !!phaseOf(r, now);
    // live rooms first; friends' rooms first within them
    const live = rest.filter(isLive).sort((a, b) => b.friends_here - a.friends_here || b.here_now - a.here_now);
    const mine = rest.filter((r) => r.mine && !r.is_public && !isLive(r));
    const open = rest.filter((r) => r.open_to_me && !isLive(r));
    const spaces = rest.filter((r) => r.is_public && !isLive(r));
    return { invites, live, mine, open, spaces };
    // `now` only matters at minute granularity for grouping
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, Math.floor(now / 30_000)]);

  // who is actually in each live room (best effort: the server decides what we may see)
  const liveIds = groups.live.slice(0, 7).map((r) => `${r.id}:${r.here_now}`).join(',');
  useEffect(() => {
    let alive = true;
    groups.live.slice(0, 7).forEach((r) => {
      if (!r.here_now) return;
      rooms
        .people(r.id)
        .then((ps) => alive && setPeople((m) => ({ ...m, [r.id]: ps })))
        .catch(() => undefined);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveIds]);

  const online = (mates ?? []).filter((f) => f.status);
  const studying = online.filter((f) => f.status === 'focusing' || f.status === 'break');
  const [featured, ...moreLive] = groups.live;
  const hereTotal = groups.live.reduce((n, r) => n + r.here_now, 0);

  return (
    <div className="flex flex-col gap-12 pb-6">
      {err && <Notice tone="danger">{err}</Notice>}

      {/* Invitations: the one warm accent on the page — someone is waiting for you. */}
      {groups.invites.length > 0 && (
        <section aria-labelledby="inv-h" className="flex flex-col gap-2">
          <h2 id="inv-h" className="sr-only">
            Invitations
          </h2>
          {groups.invites.map((r) => {
            const p = phaseOf(r, now);
            return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease }} className="sl-surface relative flex flex-wrap items-center gap-4 p-2.5 pr-4">
                <span aria-hidden className="sl-sticker absolute -top-3 left-5 rotate-[-3deg] bg-terra px-2.5 py-0.5 text-[11px] text-white">seat saved</span>
                <div className="sl-room-frame relative h-16 w-24 shrink-0 overflow-hidden rounded-[0.9rem]">
                  <PlaceVignette place={r.environment} />
                </div>
                <div className="min-w-[12rem] flex-1">
                  <p className="font-display text-lead leading-tight">
                    {r.invited_by} saved you a seat at <span className="italic">{r.name}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-ink/60">
                    {r.here_now > 0 ? `${r.here_now} studying now` : 'Nobody inside yet'}
                    {p ? ` · ${p.paused ? 'Paused' : p.phase === 'focus' ? 'Focus' : 'Break'} · ${Math.ceil(p.phaseLeftMs / 60000)} min left` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => answer(r, false)} aria-label={`Decline invitation to ${r.name}`}>
                    <X size={15} /> Not now
                  </Button>
                  <Button size="sm" onClick={() => answer(r, true)}>
                    <Check size={15} /> Take the seat
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}

      {/* Live now — the main attraction */}
      <section aria-labelledby="live-h">
        <Heading id="live-h" title="Live now" live={groups.live.length > 0} meta={list && groups.live.length > 0 ? `${groups.live.length} room${groups.live.length > 1 ? 's' : ''} · ${hereTotal} studying` : undefined} />
        {list === null ? (
          <Skeleton />
        ) : !featured ? (
          <QuietCafe onStart={() => setCreating({})} />
        ) : (
          <div className="flex flex-col gap-6">
            <FeaturedRoom r={featured} phase={phaseOf(featured, now)} people={people[featured.id]} onEnter={() => enter(featured)} />
            {moreLive.length > 0 && (
              <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                {moreLive.map((r, i) => (
                  <RoomTile key={r.id} r={r} i={i} phase={phaseOf(r, now)} people={people[r.id]} onEnter={() => enter(r)} />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Start / invite */}
      <section aria-labelledby="start-h" className="sl-surface relative grid items-center gap-6 overflow-hidden !rounded-sheet px-6 py-7 md:grid-cols-[1fr_auto] md:px-10">
        <TableArt className="pointer-events-none absolute -right-6 bottom-0 h-full w-auto opacity-90 max-md:hidden" />
        <div className="relative max-w-md">
          <h2 id="start-h" className="sl-display text-[2.1rem] md:text-[2.5rem]">
            Pull up a <span className="sl-mark">chair</span>.
          </h2>
          <p className="mt-3 text-[0.98rem] text-ink/75">Open a room in the café, pick a timer, and save seats for the people you want there.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => setCreating({})}>
              <Plus size={16} /> Start a session
            </Button>
            <Button variant="secondary" onClick={() => setCreating({ invite: 'pick' })}>
              <UserPlus size={16} /> Invite a friend
            </Button>
            <button onClick={() => setJoining(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink/70 hover:text-ink">
              <Link2 size={15} /> I have a link
            </button>
          </div>
        </div>
        <div className="md:w-56" />
      </section>

      {/* Friends right now */}
      <section aria-labelledby="fr-h">
        <Heading id="fr-h" title="Friends around" meta={mates && online.length ? `${online.length} online · ${studying.length} studying` : undefined} />
        {mates === null ? (
          <Skeleton short />
        ) : mates.length === 0 ? (
          <Quiet>
            Your friends will show up here.{' '}
            <Link to="/app/community/friends" className="font-semibold text-accent underline-offset-2 hover:underline">
              Find friends
            </Link>
          </Quiet>
        ) : online.length === 0 ? (
          <Quiet>Nobody’s online right now. Invitations still reach them for when they’re back.</Quiet>
        ) : (
          <ul className="sl-noscrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            {online.map((f, i) => (
              <motion.li key={f.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.45, ease }} className="group relative w-[7.25rem] shrink-0">
                <Link to={`/app/community/u/${f.id}`} className="flex flex-col items-center gap-1.5 rounded-[1.4rem] px-2 pb-2.5 pt-3 text-center transition-colors hover:bg-card">
                  <span className="transition-transform duration-300 ease-[cubic-bezier(.3,1.4,.6,1)] group-hover:-translate-y-1 group-hover:rotate-[-3deg]">
                    <AvatarWithStatus cfg={f.avatar} status={f.status} size={56} />
                  </span>
                  <span className="w-full truncate text-sm font-medium">{f.display_name}</span>
                  <span className="text-[11px] text-muted">{STATUS_LABEL[f.status ?? 'away']}</span>
                </Link>
                <button
                  onClick={() => setCreating({ invite: f })}
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-card text-accent opacity-0 shadow-[var(--sl-surface-ring)] transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={`Start a session with ${f.display_name}`}
                  title={`Study with ${f.display_name}`}
                >
                  <Plus size={14} />
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      {list && groups.mine.length > 0 && (
        <section aria-labelledby="mine-h">
          <Heading id="mine-h" title="Your rooms" meta="Private" />
          <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {groups.mine.map((r, i) => (
              <RoomTile key={r.id} r={r} i={i} phase={null} onEnter={() => enter(r)} />
            ))}
          </ul>
        </section>
      )}

      {list && groups.open.length > 0 && (
        <section aria-labelledby="open-h">
          <Heading id="open-h" title="Open to you" meta="Friends’ rooms you can walk into" />
          <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {groups.open.map((r, i) => (
              <RoomTile key={r.id} r={r} i={i} phase={null} onEnter={() => enter(r)} />
            ))}
          </ul>
        </section>
      )}

      {list && groups.spaces.length > 0 && (
        <section aria-labelledby="pub-h">
          <Heading
            id="pub-h"
            title="Public rooms"
            meta={
              <span className="inline-flex items-center gap-1">
                <ShieldCheck size={13} /> Moderated · avatars, timer and reactions only
              </span>
            }
          />
          <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {groups.spaces.map((r, i) => (
              <RoomTile key={r.id} r={r} i={i} phase={null} compact onEnter={() => enter(r)} />
            ))}
          </ul>
        </section>
      )}

      {/* the rest of the commons */}
      {AROUND.length > 0 && (
      <section aria-labelledby="around-h">
        <Heading id="around-h" title="Around the commons" />
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
          {AROUND.map((a, i) => (
            <motion.li key={a.to} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: i * 0.05, duration: 0.5, ease }}>
              <Link to={a.to} className="group flex flex-col items-start gap-1 rounded-[1.4rem] p-3 transition-colors hover:bg-card">
                <span className="-ml-1 transition-transform duration-500 ease-[cubic-bezier(.3,1.4,.6,1)] group-hover:-translate-y-1 group-hover:rotate-[-4deg]">
                  <EmptyArt kind={a.art} size={84} />
                </span>
                <span className="flex items-center gap-1 font-display text-[1.05rem] leading-tight">
                  {a.label}
                  <ArrowUpRight size={14} className="text-muted opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" />
                </span>
                <span className="text-xs text-muted">{a.meta}</span>
              </Link>
            </motion.li>
          ))}
        </ul>
      </section>
      )}

      <CreateRoom
        open={!!creating}
        invite={creating?.invite}
        friends={mates ?? []}
        onClose={() => setCreating(null)}
        onCreated={(id, inviteMore) => nav(`/app/study/${id}${inviteMore ? '?invite=1' : ''}`)}
      />
      <JoinByLink open={joining} onClose={() => setJoining(false)} onJoined={(id) => nav(`/app/study/${id}`)} />
    </div>
  );
}

const AROUND: Array<{ to: string; label: string; meta: string; art: EmptyKind }> = [
  featureOn('discussions') && { to: '/app/community/posts', label: 'Discussions', meta: 'Questions, wins, study tips', art: 'noticeboard' as EmptyKind },
  featureOn('messages') && { to: '/app/community/messages', label: 'Messages', meta: 'Just you and a friend', art: 'mailbox' as EmptyKind },
  featureOn('clubs') && { to: '/app/community/clubs', label: 'Study clubs', meta: 'Small groups, shared goals', art: 'clubhouse' as EmptyKind },
  featureOn('showcases') && { to: '/app/community/showcases', label: 'Houses & gardens', meta: 'Homes people chose to share', art: 'gallery' as EmptyKind },
  featureOn('gifting') && { to: '/app/community/friends?tab=gifts', label: 'Gifts & points', meta: 'Send something to a friend', art: 'gift' as EmptyKind },
].filter((a): a is { to: string; label: string; meta: string; art: EmptyKind } => !!a);

function Heading({ id, title, meta, live }: { id: string; title: string; meta?: ReactNode; live?: boolean }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="sl-display flex items-center gap-3 text-[1.85rem] md:text-[2.1rem]">
        {live && (
          <span className="relative grid h-2.5 w-2.5 place-items-center" aria-hidden>
            <span className="absolute h-2.5 w-2.5 animate-ping rounded-full bg-terra/50 [animation-duration:2.4s]" />
            <span className="h-2 w-2 rounded-full bg-terra" />
          </span>
        )}
        {title}
      </h2>
      {meta && <span className="text-[13px] text-muted">{meta}</span>}
    </div>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return <p className="max-w-xl text-[0.95rem] text-muted">{children}</p>;
}

function Skeleton({ short }: { short?: boolean }) {
  return (
    <div aria-hidden className={cn('sl-skeleton rounded-sheet', short ? 'h-28' : 'h-[19rem]')}>
      <span className="sr-only">
        <Spinner />
      </span>
    </div>
  );
}

function statusOf(r: LobbyRoom, phase: PhaseInfo | null) {
  if (phase) return { label: phase.paused ? 'Paused' : phase.phase === 'focus' ? 'Focusing' : 'On a break', mins: phase.paused ? null : Math.ceil(phase.phaseLeftMs / 60000), tone: phase.paused ? 'bg-ink/40' : phase.phase === 'break' ? 'bg-[var(--sl-sky-strong)]' : 'bg-terra' };
  if (r.here_now > 0) return { label: 'Settling in', mins: null, tone: 'bg-accent' };
  return null;
}

/** People in a room as overlapping faces (real avatars), then a count of the rest. */
function Faces({ people, here, size = 30 }: { people?: RoomPerson[]; here: number; size?: number }) {
  const shown = (people ?? []).filter((p) => p.here).slice(0, 5);
  const rest = Math.max(0, here - shown.length);
  if (!shown.length && !here) return null;
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <span key={p.user_id} className="rounded-full ring-[2.5px] ring-[var(--sl-outline)]" style={{ marginLeft: i ? -size * 0.32 : 0, zIndex: 10 - i }} title={p.display_name}>
          <AvatarWithStatus cfg={p.avatar} size={size} />
        </span>
      ))}
      {rest > 0 && <span className="ml-2 text-xs font-semibold tabular-nums text-muted">+{rest}</span>}
    </span>
  );
}

function FeaturedRoom({ r, phase, people, onEnter }: { r: LobbyRoom; phase: PhaseInfo | null; people?: RoomPerson[]; onEnter: () => void }) {
  const st = statusOf(r, phase);
  const cap = r.max_members ?? (r.is_public ? null : 8);
  return (
    <motion.article initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="group grid items-center gap-6 md:grid-cols-[1.45fr_1fr]">
      <button onClick={onEnter} className="sl-room-frame relative block aspect-[16/9] w-full overflow-hidden rounded-[2.2rem_2.2rem_2.2rem_0.9rem] text-left" aria-label={`Join ${r.name}`}>
        <div className="absolute inset-0  transition-transform duration-[900ms] ease-[cubic-bezier(.2,.8,.3,1)] group-hover:scale-[1.04]">
          <PlaceVignette place={r.environment} />
          <InsideFaces seated={seatedFrom(people, phase)} />
          {isPlusPlace(r.environment) && <PlusBadge className="absolute bottom-2.5 right-2.5" />}
        </div>
        {st && (
          <span className="sl-sticker absolute left-4 top-4 rotate-[-2deg] px-3 py-1 text-xs">
            <span className={cn('h-2 w-2 rounded-full', st.tone)} />
            {st.label}
            {st.mins != null && <span className="font-normal tabular-nums text-muted">{st.mins} min left</span>}
          </span>
        )}
      </button>
      <div className="flex flex-col items-start gap-3">
        <p className="text-[13px] text-muted">
          {r.subject ? `${r.subject} · ` : ''}
          {envName(r.environment)}
          {r.owner_name && !r.is_public ? ` · hosted by ${r.owner_name}` : ''}
        </p>
        <h3 className="sl-display text-[2.3rem] md:text-[2.6rem]">{r.name}</h3>
        <div className="flex items-center gap-3">
          <Faces people={people} here={r.here_now} size={34} />
          <span className="text-[13px] text-muted tabular-nums">
            {r.here_now} here{cap ? ` · ${cap} seats` : ''}
            {r.friends_here > 0 && <span className="font-medium text-accent"> · {r.friends_here} friend{r.friends_here > 1 ? 's' : ''}</span>}
          </span>
        </div>
        <Button className="mt-2" onClick={onEnter}>
          Join the table <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </motion.article>
  );
}

function RoomTile({ r, i, phase, people, onEnter, compact }: { r: LobbyRoom; i: number; phase: PhaseInfo | null; people?: RoomPerson[]; onEnter: () => void; compact?: boolean }) {
  const cap = r.max_members ?? 8;
  const full = !r.is_public && r.member_count >= cap && !r.mine;
  const st = statusOf(r, phase);
  return (
    <motion.li initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }} transition={{ delay: (i % 3) * 0.06, duration: 0.5, ease }}>
      <button onClick={onEnter} disabled={full} className="group flex w-full flex-col gap-3 text-left disabled:opacity-60 [&:hover_.sl-room-frame]:-translate-y-0.5 [&:hover_.sl-room-frame]:rotate-[-.6deg]">
        <div className={cn('sl-room-frame relative w-full overflow-hidden rounded-[1.6rem_1.6rem_1.6rem_0.7rem]', compact ? 'aspect-[4/3]' : 'aspect-[16/10]')}>
          <div className="absolute inset-0  transition-transform duration-700 ease-[cubic-bezier(.2,.8,.3,1)] group-hover:scale-[1.04]">
            <PlaceVignette place={r.environment} />
          <InsideFaces seated={seatedFrom(people, phase)} />
          {isPlusPlace(r.environment) && <PlusBadge className="absolute bottom-2.5 right-2.5" />}
          </div>
          {st && (
            <span className="sl-sticker absolute left-3 top-3 rotate-[-2deg] px-2.5 py-0.5 text-[11px]">
              <span className={cn('h-1.5 w-1.5 rounded-full', st.tone)} />
              {st.label}
              {st.mins != null && <span className="font-normal tabular-nums text-muted">{st.mins}m</span>}
            </span>
          )}
          {!r.is_public && r.access === 'invite' && (
            <span className="sl-sticker absolute right-3 top-3 grid h-6 w-6 place-items-center !gap-0 text-ink" title="Invite only">
              <Lock size={11} />
            </span>
          )}
        </div>
        <div className="flex items-start gap-3 px-1">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-[1.12rem] font-bold leading-tight tracking-[-0.015em]">{r.name}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">
              {r.subject ? `${r.subject} · ` : ''}
              {envName(r.environment)}
              {r.open_to_me && r.access ? ` · ${ACCESS_LABEL[r.access as RoomAccess]}` : ''}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
            <Faces people={people} here={r.here_now} size={22} />
            {!people && <span className="text-xs tabular-nums text-muted">{r.here_now ? `${r.here_now} here` : full ? 'Full' : 'Empty'}</span>}
          </span>
        </div>
      </button>
    </motion.li>
  );
}

/** Nobody is studying in a room right now: say so, warmly, and offer to open one. */
function QuietCafe({ onStart }: { onStart: () => void }) {
  return (
    <div className="sl-surface flex flex-col items-start gap-5 !rounded-sheet p-6 md:flex-row md:items-center md:p-8">
      <div className="sl-room-frame relative aspect-[16/9] w-full max-w-[22rem] shrink-0 overflow-hidden rounded-[1.6rem_1.6rem_1.6rem_0.7rem]">
        <PlaceVignette place="cafe" />
      </div>
      <div className="max-w-sm">
        <p className="sl-display text-[1.8rem]">The café is <span className="sl-mark">quiet</span>.</p>
        <p className="mt-1.5 text-[0.95rem] text-muted">No rooms are running right now. Open one and the timer starts when you’re ready — friends can join any time.</p>
        <Button className="mt-4" onClick={onStart}>
          <Plus size={16} /> Start a session
        </Button>
      </div>
    </div>
  );
}

/** A long table with empty chairs — the "pull up a chair" picture (no people: the seats are for yours). */
function TableArt({ className }: { className?: string }) {
  const l = { stroke: '#1d2a24', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const chair = (x: number, flip = false) => (
    <g transform={`translate(${x} 128)${flip ? ' scale(-1 1)' : ''}`}>
      <path d="M-12 0 v24 M10 0 v24" stroke="#a87a4f" strokeWidth={3} strokeLinecap="round" />
      <path d="M-14 -2 h26 l-2 5 h-22z" fill="#c99a6a" {...l} />
      <path d="M-12 -2 v-30 q0 -5 5 -5 h12 q5 0 5 5 v30" fill="none" stroke="#a87a4f" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 300 170" className={cn('sl-inked', className)} aria-hidden>
      <ellipse cx={170} cy={164} rx={120} ry={6} fill="#2b3a32" opacity={0.08} />
      {chair(92)}
      {chair(152)}
      {chair(212)}
      <path d="M70 120 v40 M270 120 v40" stroke="#a87a4f" strokeWidth={4} strokeLinecap="round" />
      <rect x={56} y={110} width={228} height={11} rx={4} fill="#c99a6a" {...l} />
      <path d="M90 110 v-12 h16 v12z" fill="#fffcf6" {...l} />
      <path d="M96 94 q-3 -6 1 -10" fill="none" stroke="#c9bfb0" strokeWidth={1.4} strokeLinecap="round" className="cm-steam" />
      <rect x={196} y={102} width={30} height={8} rx={2} fill="#9fb8c9" {...l} />
      <rect x={200} y={96} width={24} height={7} rx={2} fill="#c98a6b" {...l} />
      <g transform="translate(250 112)">
        <path d="M-9 -2 h18 l-3 14 h-12z" fill="#c98a6b" {...l} />
        <path d="M0 -2 C-2 -16 -10 -22 -14 -26 M0 -2 C2 -18 8 -24 14 -28 M0 -4 V-32" fill="none" stroke="#7c9a72" strokeWidth={2} strokeLinecap="round" />
        <ellipse cx={-13} cy={-25} rx={6} ry={3.2} transform="rotate(-30 -13 -25)" fill="#9ab88f" />
        <ellipse cx={13} cy={-27} rx={6} ry={3.2} transform="rotate(30 13 -27)" fill="#87a77c" />
        <ellipse cx={0} cy={-33} rx={6} ry={3.2} fill="#9ab88f" />
      </g>
    </svg>
  );
}

function JoinByLink({ open, onClose, onJoined }: { open: boolean; onClose: () => void; onJoined: (id: string) => void }) {
  const [link, setLink] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Join with an invite link">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const token = link.trim().split('/join/').pop()?.split(/[?#]/)[0] ?? '';
          if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return setErr('That doesn’t look like a StudyLand invite link.');
          setBusy(true);
          try {
            onJoined(await rooms.join(token));
          } catch (er) {
            setErr((er as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…/join/…" aria-label="Invite link" autoFocus />
        {err && <Notice tone="danger">{err}</Notice>}
        <Button type="submit" loading={busy} disabled={!link.trim()}>
          Join room
        </Button>
      </form>
    </Modal>
  );
}

/**
 * Create a room in the shared café. With `invite`, the chosen friend gets a real invitation
 * (server-side, the same one the in-room Invite dialog sends) as soon as the room exists;
 * with 'pick', you choose who first; otherwise the room's Invite dialog opens on arrival.
 */
function CreateRoom({ open, invite, friends: mates, onClose, onCreated }: { open: boolean; invite?: FriendEntry | 'pick'; friends: FriendEntry[]; onClose: () => void; onCreated: (id: string, inviteMore: boolean) => void }) {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [env, setEnv] = useState('cafe');
  const [access, setAccess] = useState<RoomAccess>('invite');
  const [capacity, setCapacity] = useState(8);
  const [ambience, setAmbience] = useState('cafe');
  const [focus, setFocus] = useState(25);
  const [brk, setBrk] = useState(5);
  const [guests, setGuests] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setErr(null);
    setGuests(invite && invite !== 'pick' ? [invite.id] : []);
    if (invite && invite !== 'pick' && !name) setName(`Studying with ${invite.display_name}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invite]);
  const picking = invite === 'pick' || guests.length > 0;
  return (
    <Modal open={open} onClose={onClose} title={invite && invite !== 'pick' ? `Study with ${invite.display_name}` : 'Start a study session'} wide>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const id = await rooms.create({ name: name.trim() || 'Study room', environment: env, focus, break: brk, subject: subject.trim(), access, capacity, ambience });
            // real invitations, sent before you walk in; a failed one is reported in the room's Invite dialog
            const sent = await Promise.allSettled(guests.map((g) => rooms.inviteFriend(id, g)));
            onCreated(id, guests.length === 0 || sent.some((s) => s.status === 'rejected'));
          } catch (er) {
            setErr((er as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <RoomForm {...{ name, setName, subject, setSubject, env, setEnv, access, setAccess, capacity, setCapacity, ambience, setAmbience, focus, setFocus, brk, setBrk }} />
        {picking && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-bold">Save seats for</legend>
            {mates.length === 0 ? (
              <p className="text-sm text-muted">Add friends first — you can also share an invite link from inside the room.</p>
            ) : (
              <ul className="sl-noscrollbar flex gap-1.5 overflow-x-auto pb-1">
                {mates.map((f) => {
                  const on = guests.includes(f.id);
                  return (
                    <li key={f.id}>
                      <button type="button" onClick={() => setGuests((g) => (on ? g.filter((x) => x !== f.id) : [...g, f.id].slice(0, Math.max(1, capacity - 1))))} aria-pressed={on} className={cn('flex w-20 flex-col items-center gap-1 rounded-[1rem] px-1 py-2 text-center text-xs transition-colors', on ? 'bg-accent-soft ring-2 ring-[var(--sl-outline)] shadow-[0_0_0_6px_var(--sl-honey)]' : 'hover:bg-ink/[0.04]')}>
                        <AvatarWithStatus cfg={f.avatar} status={f.status} size={40} />
                        <span className="w-full truncate font-medium">{f.display_name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </fieldset>
        )}
        {err && <Notice tone="danger">{err}</Notice>}
        <Button type="submit" loading={busy}>
          {guests.length ? `Open the room and invite ${guests.length}` : 'Open the room'}
        </Button>
      </form>
    </Modal>
  );
}
