/**
 * Discussions: the commons' noticeboard.
 *
 * Ten illustrated corners (plus announcements), a "today at the commons" band with the daily
 * prompt and today's poll, the StudyLand team's pinned notes, then the live feed with sticker
 * reactions and threaded replies. Everything with a number on it is real: answers are posts
 * that reference a prompt, poll results are real votes, reactions are real people. Official
 * content is always signed "StudyLand team" and never posted under a user account.
 *
 * Development and preview builds can show labelled example conversations (features/community/
 * demo.ts) so the page can be reviewed without an account. Production never does.
 *
 * Live: new posts arrive over Supabase realtime (a pill instead of a jump when you've scrolled).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ArrowRight, ArrowUp, ChevronDown, Flag, Home, MessageCircle, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { FriendsStudying, MiniAvatar } from '@/features/social/FriendsStudying';
import { community, rooms, starters, PAGE_SIZE, type Channel, type LobbyRoom, type Post, type Starter } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Input, Spinner, Tabs, Textarea, Select } from '@/components/ui';
import { HouseScene } from '@/engine/HouseScene';
import { checkCommunityText, cleanText, issueMessage } from '@/lib/sanitize';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { EventsCard } from '@/features/community/Events';
import { CommunityEmpty } from '@/features/community/Empty';
import { Notice, Panel, UserLink } from '@/features/community/bits';
import { CORNER_HELLO, CornerMark, MAIN_CORNERS } from '@/features/community/corners';
import { QUICK_STICKERS, STICKERS, Sticker, StickerBurst, WinBloom, type StickerId } from '@/features/community/stickers';
import { demoCommunity, demoRequested, demoStarters, isDemoPost } from '@/features/community/demo';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { studyPlace } from '@/features/studyroom/themes';
import { roomPhase } from '@/features/community/rules';
import { LlamaArt, PandaArt } from '@/world/mascots';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import '@/features/community/community.css';

/* ───────── data source: the real backend, or labelled examples in dev/preview ───────── */
type Api = { community: typeof community; starters: typeof starters; demo: boolean; me: string };
const ApiCtx = createContext<Api | null>(null);
const useApi = () => useContext(ApiCtx)!;

const HIDDEN_KEY = 'sl-commons-hidden-notes';
const readHidden = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
  } catch {
    return [];
  }
};

/** Same prompt for everyone all day; a new one tomorrow. */
function promptOfTheDay(list: Starter[], now = new Date()) {
  const prompts = list.filter((s) => s.kind === 'prompt').sort((a, b) => a.sort - b.sort);
  if (!prompts.length) return null;
  const day = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86_400_000);
  return prompts[day % prompts.length];
}

export default function FeedTab() {
  const user = useAuth((s) => s.user);
  const demo = demoRequested(!!user);
  const api = useMemo<Api>(() => (demo ? { community: demoCommunity, starters: demoStarters, demo, me: 'me' } : { community, starters, demo, me: user?.id ?? '' }), [demo, user?.id]);
  return (
    <ApiCtx.Provider value={api}>
      <Feed />
    </ApiCtx.Provider>
  );
}

function Feed() {
  const api = useApi();
  const { slug } = useParams();
  const nav = useNavigate();
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [notes, setNotes] = useState<Starter[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [answering, setAnswering] = useState<Starter | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const loadNotes = useCallback(() => {
    api.starters
      .list()
      .then(setNotes)
      // starters arrive with migration 0022; an older project simply shows none
      .catch(() => setNotes([]));
  }, [api]);
  useEffect(() => {
    api.community.channels().then(setChannels).catch((e) => setErr(e.message));
    loadNotes();
  }, [api, loadNotes]);

  if (err) return <CommunityEmpty kind="posts" title="Couldn’t open the noticeboard" body={err} />;
  if (!channels)
    return (
      <div className="sl-surface py-10">
        <Spinner label="Opening the commons" />
      </div>
    );
  const current = slug ? (channels.find((c) => c.slug === slug) ?? null) : null;
  const answer = (s: Starter) => {
    setAnswering(s);
    const target = channels.find((c) => c.slug === s.channel_slug);
    if (target && current && target.id !== current.id) nav(`/app/community/c/${target.slug}`);
    requestAnimationFrame(() => {
      composerRef.current?.focus();
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {api.demo && (
        <p className="sl-sticker self-start px-3 py-1.5 text-[13px]" role="note">
          Preview: example conversations, not real people. Nothing you post here is sent anywhere.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-[218px_minmax(0,1fr)_290px]">
        <CornerRail channels={channels} current={current} />
        <div className="flex min-w-0 flex-col gap-4">
          {current ? <CornerHeader channel={current} /> : <TodayBand notes={notes} onAnswer={answer} onVoted={loadNotes} />}
          <TeamNotes notes={notes} channel={current} />
          {current && <CornerStarters notes={notes.filter((n) => n.channel_slug === current.slug)} onAnswer={answer} onVoted={loadNotes} />}
          <FeedColumn key={current?.id ?? 'all'} channel={current} channels={channels} notes={notes} answering={answering} setAnswering={setAnswering} composerRef={composerRef} onPosted={loadNotes} />
        </div>
        <aside className="flex flex-col gap-4">
          <LiveRooms />
          {!api.demo && <EventsCard compact />}
          {!api.demo && (
            <Panel title="Friends right now">
              <FriendsStudying />
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ───────── corners ───────── */

function CornerRail({ channels, current }: { channels: Channel[]; current: Channel | null }) {
  const nav = useNavigate();
  const main = MAIN_CORNERS.map((s) => channels.find((c) => c.slug === s)).filter(Boolean) as Channel[];
  const news = channels.find((c) => c.slug === 'announcements');
  // anything else the server lists (older corners, or new ones the client doesn't know yet)
  const more = channels.filter((c) => c.slug !== 'announcements' && !MAIN_CORNERS.includes(c.slug));
  const [open, setOpen] = useState(() => more.some((c) => c.id === current?.id));
  const go = (c: Channel | null) => nav(c ? `/app/community/c/${c.slug}` : '/app/community/posts');
  return (
    <nav aria-label="Corners" className="sl-noscrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0">
      <p className="sl-eyebrow mb-1 hidden lg:flex">corners</p>
      <CornerButton on={!current} label="Everything" slug={null} onClick={() => go(null)} />
      {news && <CornerButton on={news.id === current?.id} label="Announcements" slug="announcements" onClick={() => go(news)} />}
      <span className="mx-1 my-1.5 hidden h-px bg-line lg:block" aria-hidden />
      {main.map((c) => (
        <CornerButton key={c.id} on={c.id === current?.id} label={c.name} slug={c.slug} onClick={() => go(c)} />
      ))}
      {more.length > 0 && (
        <div className="contents lg:block">
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="hidden items-center gap-1 px-2 py-2 text-xs font-bold text-muted hover:text-ink lg:flex">
            <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} /> More corners
          </button>
          {(open || window.innerWidth < 1024) && more.map((c) => <CornerButton key={c.id} on={c.id === current?.id} label={c.name} slug={c.slug} onClick={() => go(c)} quiet />)}
        </div>
      )}
    </nav>
  );
}

function CornerButton({ on, label, slug, onClick, quiet }: { on: boolean; label: string; slug: string | null; onClick: () => void; quiet?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-current={on}
      className={cn(
        'relative flex shrink-0 items-center gap-2.5 rounded-control py-1 pl-1 pr-3 text-left text-[14px] font-bold transition-colors duration-150',
        on ? 'bg-card text-ink shadow-[0_0_0_1.5px_var(--sl-outline)]' : 'text-ink/70 hover:bg-ink/[0.04] hover:text-ink',
        quiet && !on && 'text-muted',
      )}
    >
      <CornerMark slug={slug} size={quiet ? 28 : 34} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function CornerHeader({ channel }: { channel: Channel }) {
  return (
    <header className="flex items-center gap-4 px-1 pt-1">
      <CornerMark slug={channel.slug} size={64} className="anim-pop" />
      <div className="min-w-0">
        <h2 className="sl-display text-[1.9rem] leading-none md:text-[2.2rem]">{channel.name}</h2>
        <p className="mt-1.5 text-[15px] text-ink/75">{CORNER_HELLO[channel.slug] ?? channel.description}</p>
      </div>
    </header>
  );
}

/* ───────── official content ───────── */

/** The StudyLand team's signature: never a user account, always labelled. */
function TeamByline({ kind }: { kind: Starter['kind'] }) {
  const label = kind === 'announcement' ? 'Announcement' : kind === 'guide' ? 'Community guide' : kind === 'poll' ? 'Poll' : kind === 'prompt' ? 'Conversation starter' : 'Welcome';
  return (
    <p className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-on-ink" aria-hidden>
        <svg viewBox="0 0 16 16" width={12} height={12}>
          <path d="M8 13 v-5 M8 9 q-4 0 -5 -4 q4 0 5 3 M8 8 q4 0 5 -4 q-4 0 -5 3" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="text-ink">StudyLand team</span>
      <span aria-hidden>·</span>
      <span>{label}</span>
    </p>
  );
}

function TodayBand({ notes, onAnswer, onVoted }: { notes: Starter[]; onAnswer: (s: Starter) => void; onVoted: () => void }) {
  const prompt = promptOfTheDay(notes);
  const poll = notes.find((n) => n.kind === 'poll' && n.channel_slug === 'general') ?? notes.find((n) => n.kind === 'poll');
  if (!prompt && !poll) return null;
  return (
    <section aria-label="Today at the commons" className="grid gap-4 2xl:grid-cols-[1.15fr_1fr]">
      {prompt && (
        <article className="sl-surface relative flex min-h-[210px] flex-col overflow-hidden p-5 pr-32 sm:pr-44">
          <p className="sl-eyebrow mb-3">
            <span className="sl-eyebrow-n" aria-hidden>
              ✦
            </span>
            today’s prompt
          </p>
          <h3 className="sl-display text-[1.55rem] leading-[1.05] md:text-[1.75rem]">{prompt.title}</h3>
          <p className="mt-2 max-w-[38ch] text-[14.5px] leading-snug text-ink/75">{prompt.body}</p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
            <Button size="sm" onClick={() => onAnswer(prompt)}>
              Answer <ArrowRight size={14} />
            </Button>
            <span className="text-[13px] font-semibold text-muted">{prompt.answers ? `${prompt.answers} ${prompt.answers === 1 ? 'answer' : 'answers'} so far` : 'Be the first to answer'}</span>
          </div>
          {/* the panda leans in to listen */}
          <div aria-hidden className="pointer-events-none absolute -bottom-3 -right-4 w-[8.5rem] md:w-[10rem]">
            <div className="cc-breathe">
              <PandaArt mood="peek" sparks={false} bush className="sl-inked h-auto w-full" />
            </div>
          </div>
        </article>
      )}
      {poll && <PollCard poll={poll} onVoted={onVoted} mascot />}
    </section>
  );
}

function PollCard({ poll, onVoted, mascot }: { poll: Starter; onVoted: () => void; mascot?: boolean }) {
  const api = useApi();
  const [mine, setMine] = useState<number | null>(poll.my_vote);
  const [counts, setCounts] = useState<Record<string, number>>(poll.poll_counts ?? {});
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setMine(poll.my_vote);
    setCounts(poll.poll_counts ?? {});
  }, [poll]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const vote = async (i: number) => {
    if (mine === i) return;
    const prev = { mine, counts };
    const next = { ...counts };
    if (mine !== null) next[mine] = Math.max(0, (next[mine] ?? 1) - 1);
    next[i] = (next[i] ?? 0) + 1;
    setMine(i);
    setCounts(next);
    try {
      await api.starters.vote(poll.id, i);
      setErr(null);
      onVoted();
    } catch (e) {
      setMine(prev.mine);
      setCounts(prev.counts);
      setErr((e as Error).message);
    }
  };
  return (
    <article className="sl-surface relative flex flex-col gap-3 overflow-hidden p-5">
      <TeamByline kind="poll" />
      <div className={cn(mascot && 'pr-16')}>
        <h3 className="font-display text-[1.2rem] font-semibold leading-tight">{poll.title}</h3>
        <p className="mt-1 text-sm text-muted">{poll.body}</p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {(poll.poll_options ?? []).map((o, i) => {
          const n = counts[i] ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          const picked = mine === i;
          return (
            <li key={o}>
              <button
                onClick={() => vote(i)}
                aria-pressed={picked}
                className={cn('relative flex w-full items-center gap-2 overflow-hidden rounded-control px-3 py-2 text-left text-sm font-semibold transition-shadow', picked ? 'shadow-[0_0_0_1.5px_var(--sl-outline)]' : 'bg-card2 hover:shadow-[0_0_0_1px_var(--sl-border)]')}
              >
                {mine !== null && <span key={`${n}-${total}`} aria-hidden className={cn('cp-bar absolute inset-y-0 left-0', picked ? 'bg-[var(--sl-yellow)]' : 'bg-accent-wash')} style={{ width: `${pct}%` }} />}
                <span className="relative flex-1">{o}</span>
                {mine !== null && <span className="relative tabular-nums text-muted">{pct}%</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs font-semibold text-muted">{mine === null ? 'Tap an answer to see the results.' : `${total} ${total === 1 ? 'vote' : 'votes'} · you can change yours`}</p>
      {err && <Notice tone="danger">{err}</Notice>}
      {mascot && (
        <div aria-hidden className="pointer-events-none absolute right-2 top-3 w-16">
          <LlamaArt mood="idle" className="sl-inked h-auto w-full" />
        </div>
      )}
    </article>
  );
}

/** Pinned welcome and guides from the team; each can be tucked away (remembered on this device). */
function TeamNotes({ notes, channel }: { notes: Starter[]; channel: Channel | null }) {
  const [hidden, setHidden] = useState(readHidden);
  const show = notes.filter(
    (n) => !hidden.includes(n.id) && (channel ? n.channel_slug === channel.slug && (n.kind === 'announcement' || n.kind === 'guide' || n.kind === 'welcome') : n.pinned),
  );
  if (!show.length) return null;
  const hide = (id: string) => {
    const next = [...hidden, id];
    setHidden(next);
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
  };
  return (
    <section aria-label="From the StudyLand team" className="flex flex-col gap-3">
      {show.map((n) => (
        <article key={n.id} className="sl-surface anim-rise flex gap-3 p-4">
          <div className="min-w-0 flex-1">
            <TeamByline kind={n.kind} />
            <h3 className="mt-2 font-display text-[1.12rem] font-semibold leading-tight">{n.title}</h3>
            <p className="mt-1 text-[14.5px] leading-relaxed text-ink/80">{n.body}</p>
            {n.kind === 'guide' && (
              <Link to="/guidelines" className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-accent-ink hover:underline">
                Read the full guidelines <ArrowRight size={13} />
              </Link>
            )}
          </div>
          <button onClick={() => hide(n.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/[0.05] hover:text-ink" aria-label={`Tuck away “${n.title}”`}>
            <X size={15} />
          </button>
        </article>
      ))}
    </section>
  );
}

function CornerStarters({ notes, onAnswer, onVoted }: { notes: Starter[]; onAnswer: (s: Starter) => void; onVoted: () => void }) {
  const prompts = notes.filter((n) => n.kind === 'prompt');
  const polls = notes.filter((n) => n.kind === 'poll');
  if (!prompts.length && !polls.length) return null;
  return (
    <section aria-label="Conversation starters" className="grid gap-3 md:grid-cols-2">
      {prompts.map((p) => (
        <article key={p.id} className="sl-surface flex flex-col gap-2 p-4">
          <TeamByline kind="prompt" />
          <h3 className="font-display text-[1.12rem] font-semibold leading-tight">{p.title}</h3>
          <p className="text-sm text-ink/75">{p.body}</p>
          <div className="mt-auto flex items-center gap-3 pt-1">
            <Button size="sm" variant="secondary" onClick={() => onAnswer(p)}>
              Answer
            </Button>
            <span className="text-xs font-semibold text-muted">{p.answers ? `${p.answers} ${p.answers === 1 ? 'answer' : 'answers'}` : 'No answers yet'}</span>
          </div>
        </article>
      ))}
      {polls.map((p) => (
        <PollCard key={p.id} poll={p} onVoted={onVoted} />
      ))}
    </section>
  );
}

/* ───────── live rooms: the commons' main attraction, always one glance away ───────── */

function LiveRooms() {
  const api = useApi();
  const now = useNow(15_000);
  const [list, setList] = useState<LobbyRoom[] | null>(null);
  useEffect(() => {
    if (api.demo) return setList([]);
    let alive = true;
    const load = () =>
      rooms
        .lobby()
        .then((r) => alive && setList(r))
        .catch(() => alive && setList([]));
    void load();
    const id = window.setInterval(load, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [api.demo]);
  const live = (list ?? []).filter((r) => r.here_now > 0).sort((a, b) => b.friends_here - a.friends_here || b.here_now - a.here_now);
  const people = live.reduce((n, r) => n + r.here_now, 0);
  const top = live[0];
  const phase = top?.session_started_at
    ? roomPhase({ started_at: top.session_started_at, duration_min: top.session_duration ?? 25, focus_min: top.session_focus, break_min: top.session_break ?? 0, cycles: top.session_cycles ?? 1, paused_at: top.session_paused_at, paused_sec: top.session_paused_sec ?? 0 }, now)
    : null;
  return (
    <section className="sl-surface flex flex-col overflow-hidden">
      <Link to={top ? `/app/study/${top.id}` : '/app/community'} className="group relative block aspect-[16/10] overflow-hidden">
        <PlaceVignette place={top?.environment ?? 'rainy-cafe'} className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
        {top && (
          <span className="sl-sticker absolute left-3 top-3 px-2.5 py-1 text-xs">
            <span className="h-2 w-2 rounded-full bg-terra" aria-hidden /> Live
          </span>
        )}
      </Link>
      <div className="flex flex-col gap-2 p-4">
        <p className="sl-eyebrow">study rooms</p>
        {list === null ? (
          <p className="text-sm text-muted">Looking in the windows…</p>
        ) : top ? (
          <>
            <h3 className="font-display text-[1.1rem] font-semibold leading-tight">
              {top.name}
              <span className="block text-sm font-medium text-muted">
                {studyPlace(top.environment)?.name}
                {top.subject ? ` · ${top.subject}` : ''}
              </span>
            </h3>
            <p className="text-sm text-ink/80">
              {top.here_now} studying here
              {phase && phase.phase !== 'done' && ` · ${phase.phase === 'focus' ? 'focus' : 'break'}, ${Math.max(1, Math.ceil(phase.phaseLeftMs / 60_000))} min left`}
              {live.length > 1 && ` · ${people} across ${live.length} rooms`}
            </p>
            <div className="flex gap-2 pt-1">
              <Link to={`/app/study/${top.id}`} className="flex-1">
                <Button size="sm" className="w-full">
                  Join
                </Button>
              </Link>
              <Link to="/app/community">
                <Button size="sm" variant="secondary">
                  All rooms
                </Button>
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-ink/80">No one is studying in a room right now. Open one and others can join you.</p>
            <Link to="/app/community">
              <Button size="sm" variant="secondary" className="w-full">
                <Plus size={14} /> Start a study room
              </Button>
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

/* ───────── the feed ───────── */

function FeedColumn({
  channel,
  channels,
  notes,
  answering,
  setAnswering,
  composerRef,
  onPosted,
}: {
  channel: Channel | null;
  channels: Channel[];
  notes: Starter[];
  answering: Starter | null;
  setAnswering: (s: Starter | null) => void;
  composerRef: React.RefObject<HTMLTextAreaElement>;
  onPosted: () => void;
}) {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<'all' | 'friends'>('all');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const [justPosted, setJustPosted] = useState<string | null>(null);
  const openPost = params.get('post');
  const titleOf = useCallback((id?: string) => notes.find((n) => n.id === id)?.title, [notes]);

  const load = useCallback(async () => {
    try {
      const rows = await api.community.feed({ channelId: channel?.id ?? null, scope, search });
      setPosts(rows);
      setMore(rows.length >= PAGE_SIZE);
      setFresh(false);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
      setPosts((p) => p ?? []);
    }
  }, [api, channel?.id, scope, search]);

  useEffect(() => {
    setPosts(null);
    void load();
  }, [load]);

  // live: new posts show a pill instead of jumping the list around
  useEffect(
    () =>
      api.community.subscribe(channel?.id ?? null, () => {
        if (window.scrollY < 200) void load();
        else setFresh(true);
      }),
    [api, channel?.id, load],
  );

  const loadMore = async () => {
    const last = posts?.[posts.length - 1];
    if (!last) return;
    const rows = await api.community.feed({ channelId: channel?.id ?? null, scope, search, before: last.created_at }).catch(() => []);
    setPosts((p) => [...(p ?? []), ...rows.filter((r) => !p?.some((x) => x.id === r.id))]);
    setMore(rows.length >= PAGE_SIZE);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Composer
        channel={channel}
        channels={channels}
        answering={answering}
        clearAnswering={() => setAnswering(null)}
        inputRef={composerRef}
        onPosted={(id) => {
          setJustPosted(id);
          onPosted();
          void load();
        }}
      />
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!api.demo && (
          <Tabs
            label="Whose posts"
            value={scope}
            onChange={setScope}
            tabs={[
              { id: 'all', label: 'Everyone' },
              { id: 'friends', label: 'Friends' },
            ]}
          />
        )}
        <form
          className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts" aria-label="Search posts" className="py-2 pl-9" />
        </form>
      </div>
      {fresh && (
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            void load();
          }}
          className="anim-pop sticky top-20 z-10 mx-auto flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-on-ink shadow-lift"
        >
          <ArrowUp size={14} /> New posts
        </button>
      )}
      {err && <Notice tone="danger">{err}</Notice>}
      {posts === null ? (
        <div className="sl-surface py-8">
          <Spinner label="Reading the noticeboard" />
        </div>
      ) : posts.length === 0 ? (
        search ? (
          <CommunityEmpty kind="posts" title="Nothing matches that search" body="Try another word, or browse a corner instead." />
        ) : scope === 'friends' ? (
          <CommunityEmpty kind="friends" title="Your friends haven’t posted yet" body="When they share something, it shows up here first." />
        ) : (
          <CommunityEmpty
            kind="posts"
            title={channel ? `${channel.name} is waiting for its first post` : 'The noticeboard is waiting for its first post'}
            body="Say hello, answer today’s prompt, or share a small win. Kind words only."
            action={
              <Button size="sm" onClick={() => composerRef.current?.focus()}>
                Write the first post
              </Button>
            }
          />
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              showChannel={!channel}
              promptTitle={titleOf(p.attachment?.prompt)}
              fresh={p.id === justPosted}
              threadOpen={openPost === p.id}
              onToggleThread={() => {
                const next = new URLSearchParams(params);
                if (openPost === p.id) next.delete('post');
                else next.set('post', p.id);
                setParams(next, { replace: true });
              }}
              onReport={(t) => setRep(t)}
              onChange={load}
            />
          ))}
        </ul>
      )}
      {more && (
        <Button variant="secondary" className="mx-auto" onClick={loadMore}>
          Show older posts
        </Button>
      )}
      <ReportDialog target={rep} onClose={() => setRep(null)} />
    </div>
  );
}

function Composer({
  channel,
  channels,
  answering,
  clearAnswering,
  inputRef,
  onPosted,
}: {
  channel: Channel | null;
  channels: Channel[];
  answering: Starter | null;
  clearAnswering: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onPosted: (id: string) => void;
}) {
  const api = useApi();
  const role = useAuth((s) => s.role);
  const house = useGame((s) => s.house);
  const avatar = useGame((s) => s.avatar);
  const achievements = useGame((s) => s.achievements);
  const writable = channels.filter((c) => !c.read_only || role !== 'member');
  const [target, setTarget] = useState(channel?.id ?? writable.find((c) => c.slug === 'general')?.id ?? writable[0]?.id ?? '');
  const [body, setBody] = useState('');
  const [attach, setAttach] = useState<'none' | 'house' | string>('none');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // answering a prompt posts in that prompt's corner
  const promptChannel = answering ? channels.find((c) => c.slug === answering.channel_slug) : undefined;
  if (channel && channel.read_only && role === 'member') return <Notice>Only the StudyLand team posts here. Replies and ideas are welcome in Suggestions & feedback.</Notice>;

  const submit = async () => {
    const text = cleanText(body, 1000);
    const issue = checkCommunityText(text);
    if (issue) return setErr(issueMessage[issue]);
    setBusy(true);
    try {
      const kind = attach === 'house' ? 'showcase' : attach !== 'none' ? 'achievement' : 'post';
      const attachment = attach === 'house' ? { house } : attach !== 'none' ? { achievement: attach } : answering ? { prompt: answering.id } : null;
      const id = await api.community.create(promptChannel?.id ?? channel?.id ?? target, text, { kind, attachment });
      if (!api.demo) {
        const s = useGame.getState();
        useGame.setState({ wallet: { ...s.wallet, keys: { ...s.wallet.keys, 'community:first-post': true } } });
      }
      setBody('');
      setAttach('none');
      setErr(null);
      clearAnswering();
      onPosted(id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sl-surface flex flex-col gap-2.5 p-4">
      <div className="flex items-start gap-3">
        <span className="hidden sm:block">
          <MiniAvatar cfg={avatar} size={40} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {answering && (
            <p className="flex items-center gap-2 self-start rounded-full bg-[var(--sl-yellow)] py-1 pl-3 pr-1 text-[13px] font-semibold">
              Answering: {answering.title}
              <button onClick={clearAnswering} className="grid h-6 w-6 place-items-center rounded-full hover:bg-ink/10" aria-label="Stop answering this prompt">
                <X size={13} />
              </button>
            </p>
          )}
          <Textarea
            ref={inputRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            placeholder={answering ? 'Write your answer…' : 'Share something kind or helpful…'}
            aria-label="New post"
            className="min-h-20"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!channel && !answering && (
          <Select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Post in" className="h-9 w-auto py-1 text-sm">
            {writable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {!api.demo && (
          <Button size="sm" variant={attach === 'house' ? 'leaf' : 'soft'} onClick={() => setAttach(attach === 'house' ? 'none' : 'house')} aria-pressed={attach === 'house'}>
            <Home size={14} /> My house
          </Button>
        )}
        {!api.demo && Object.keys(achievements).length > 0 && (
          <select className="h-9 rounded-xl bg-ink/[0.05] px-3 text-sm font-bold text-ink outline-none hover:bg-ink/[0.09]" value={attach !== 'none' && attach !== 'house' ? attach : ''} onChange={(e) => setAttach(e.target.value || 'none')} aria-label="Attach achievement">
            <option value="">Badge…</option>
            {Object.keys(achievements).map((id) => (
              <option key={id} value={id}>
                {ACHIEVEMENTS.find((a) => a.id === id)?.title}
              </option>
            ))}
          </select>
        )}
        <span className="ml-auto text-xs font-bold text-muted">{body.length}/1000</span>
        <Button size="sm" onClick={submit} disabled={!body.trim() || busy}>
          <Send size={14} /> Post
        </Button>
      </div>
      {err && <Notice tone="danger">{err}</Notice>}
    </div>
  );
}

function ExampleTag() {
  return <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-muted">Example</span>;
}

function PostCard({
  post,
  showChannel,
  promptTitle,
  fresh,
  threadOpen,
  onToggleThread,
  onReport,
  onChange,
  nested,
}: {
  post: Post;
  showChannel?: boolean;
  promptTitle?: string;
  fresh?: boolean;
  threadOpen?: boolean;
  onToggleThread?: () => void;
  onReport: (t: ReportTargetWithLabel) => void;
  onChange: () => void;
  nested?: boolean;
}) {
  const api = useApi();
  const [local, setLocal] = useState(post);
  const [drawer, setDrawer] = useState(false);
  const [burst, setBurst] = useState<{ id: StickerId; k: number } | null>(null);
  useEffect(() => setLocal(post), [post]);
  const example = isDemoPost(local);
  const ach = local.attachment?.achievement ? ACHIEVEMENTS.find((a) => a.id === local.attachment?.achievement) : undefined;
  const isWin = local.kind === 'achievement' || local.attachment?.prompt === 'small-wins-club' || local.channel_slug === 'achievements';
  const toggle = async (r: StickerId) => {
    const mine = local.my_reactions.includes(r);
    if (!mine) setBurst({ id: r, k: Date.now() });
    setDrawer(false);
    setLocal((p) => ({ ...p, my_reactions: mine ? p.my_reactions.filter((x) => x !== r) : [...p.my_reactions, r], reactions: { ...p.reactions, [r]: Math.max(0, (p.reactions[r] ?? 0) + (mine ? -1 : 1)) } }));
    await api.community.react(local.id, r).catch(() => setLocal(post));
  };
  // quick stickers, plus any other sticker someone has already used on this post
  const shown = [...QUICK_STICKERS, ...STICKERS.map((x) => x.id).filter((id) => !QUICK_STICKERS.includes(id) && (local.reactions[id] ?? 0) > 0)];
  const mine = local.author === api.me;
  return (
    <li className={cn(fresh ? 'anim-pop' : 'anim-rise')}>
      <article className={cn('flex flex-col gap-3 p-4', nested ? 'rounded-tile bg-bg2' : 'sl-surface')}>
        <header className="flex items-center gap-2.5">
          <MiniAvatar cfg={local.author_avatar} size={nested ? 32 : 40} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2">
              {example || mine ? <span className="font-display text-lead font-semibold">{local.author_name}</span> : <UserLink id={local.author} name={local.author_name} className="font-display text-lead font-semibold" />}
              {example && <ExampleTag />}
            </p>
            <p className="text-xs text-muted">
              {formatDistanceToNow(new Date(local.created_at), { addSuffix: true })}
              {showChannel && !nested && ` · ${local.channel_name}`}
            </p>
          </div>
          {isWin && !nested && <WinBloom />}
          {local.pinned && <span className="sl-sticker px-2 py-0.5 text-[11px]">Pinned</span>}
        </header>
        {promptTitle && !nested && (
          <p className="-mb-1 flex items-center gap-1.5 self-start text-[12.5px] font-semibold text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--sl-yellow-strong)]" aria-hidden /> Answering · {promptTitle}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words leading-relaxed">{local.body}</p>
        {local.attachment?.house && (
          <div className="relative overflow-hidden rounded-tile bg-sky/60">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-mint/70" aria-hidden />
            <HouseScene house={local.attachment.house} view="exterior" interactive={false} fit="content" className="relative h-56 w-full" />
          </div>
        )}
        {local.attachment?.achievement && (
          <div className="flex items-center gap-3 rounded-tile bg-card2 p-2.5 ring-1 ring-line">
            <AchievementBadge id={local.attachment.achievement} unlocked size={48} />
            <p className="font-display text-lg font-semibold leading-tight">{ach?.title}</p>
          </div>
        )}
        <footer className="relative flex flex-wrap items-center gap-1.5">
          {shown.map((id) => {
            const n = local.reactions[id] ?? 0;
            const on = local.my_reactions.includes(id);
            const label = STICKERS.find((x) => x.id === id)!.label;
            return (
              <span key={id} className="relative">
                <button
                  onClick={() => toggle(id)}
                  aria-pressed={on}
                  aria-label={`${label} (${n})`}
                  title={label}
                  className={cn('cs-pill flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition-transform duration-150 hover:-translate-y-0.5 active:scale-95', on ? 'bg-card shadow-[0_0_0_1.5px_var(--sl-outline)]' : 'bg-ink/[0.05] hover:bg-ink/[0.08]')}
                >
                  <Sticker id={id} size={18} /> {n || ''}
                </button>
                {burst?.id === id && <StickerBurst key={burst.k} id={id} onDone={() => setBurst(null)} />}
              </span>
            );
          })}
          <span className="relative">
            <button onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} aria-label="More stickers" className="grid h-8 w-8 place-items-center rounded-full bg-ink/[0.05] text-muted hover:bg-ink/[0.08] hover:text-ink">
              <Plus size={15} />
            </button>
            {drawer && (
              <span role="menu" className="cs-drawer absolute bottom-full left-0 z-20 mb-2 flex gap-1 rounded-full bg-card p-1.5 shadow-[0_0_0_1.5px_var(--sl-outline),var(--sl-drop-sm)]">
                {STICKERS.map((st) => (
                  <button key={st.id} role="menuitem" onClick={() => toggle(st.id)} title={st.label} aria-label={st.label} className="grid h-9 w-9 place-items-center rounded-full transition-transform hover:-translate-y-0.5 hover:bg-ink/[0.05] active:scale-90">
                    <Sticker id={st.id} size={22} />
                  </button>
                ))}
              </span>
            )}
          </span>
          {onToggleThread && (
            <Button size="sm" variant={threadOpen ? 'leaf' : 'ghost'} onClick={onToggleThread} aria-expanded={threadOpen}>
              <MessageCircle size={14} /> {local.reply_count || ''}
              <span className="sr-only">replies</span>
            </Button>
          )}
          <span className="ml-auto flex gap-1">
            {mine ? (
              <Button size="sm" variant="ghost" onClick={() => api.community.remove(local.id).then(onChange)} aria-label="Delete my post">
                <Trash2 size={14} />
              </Button>
            ) : (
              !example && (
                <Button size="sm" variant="ghost" onClick={() => onReport({ type: 'post', id: local.id, label: nested ? 'reply' : 'post' })} aria-label="Report post">
                  <Flag size={14} />
                </Button>
              )
            )}
          </span>
        </footer>
        {threadOpen && <Thread post={local} onReport={onReport} onReplied={onChange} />}
      </article>
    </li>
  );
}

function Thread({ post, onReport, onReplied }: { post: Post; onReport: (t: ReportTargetWithLabel) => void; onReplied: () => void }) {
  const api = useApi();
  const [replies, setReplies] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api.community
        .feed({ channelId: post.channel_id, parentId: post.id, limit: 30 })
        .then((r) => {
          setReplies(r);
          setMore(r.length >= 30);
        })
        .catch((e) => setErr(e.message)),
    [api, post.channel_id, post.id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const later = async () => {
    const last = replies?.[replies.length - 1];
    if (!last) return;
    const r = await api.community.feed({ channelId: post.channel_id, parentId: post.id, before: last.created_at, limit: 30 }).catch(() => []);
    setReplies((x) => [...(x ?? []), ...r]);
    setMore(r.length >= 30);
  };
  return (
    <div className="flex flex-col gap-2 border-l-2 border-ink/15 pl-3">
      {replies === null ? (
        <Spinner label="Loading replies" />
      ) : replies.length === 0 ? (
        <p className="py-1 text-sm text-muted">No replies yet. A kind word goes a long way.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {replies.map((r) => (
            <PostCard key={r.id} post={r} nested onReport={onReport} onChange={load} />
          ))}
        </ul>
      )}
      {more && (
        <button className="self-start text-xs font-bold text-accent-ink" onClick={later}>
          More replies
        </button>
      )}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const text = cleanText(body, 600);
          const issue = checkCommunityText(text, 600);
          if (issue) return setErr(issueMessage[issue]);
          try {
            await api.community.create(post.channel_id, text, { parentId: post.id });
            setBody('');
            setErr(null);
            void load();
            onReplied();
          } catch (er) {
            setErr((er as Error).message);
          }
        }}
      >
        <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} placeholder="Write a kind reply" aria-label="Reply" className="py-2" />
        <Button type="submit" size="icon" disabled={!body.trim()} aria-label="Send reply">
          <Send size={15} />
        </Button>
      </form>
      {err && <p className="text-xs font-bold text-danger">{err}</p>}
    </div>
  );
}

