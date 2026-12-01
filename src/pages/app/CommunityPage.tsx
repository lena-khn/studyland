/**
 * Community feed: every corner at once or one channel, everyone or friends only, with
 * cursor pagination, live "new posts" updates, reactions and threaded replies.
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ArrowUp, Flag, Home, MessageCircle, Pin, Search, Send, Sparkles, Star, Heart, Trash2 } from 'lucide-react';
import { FriendsStudying, MiniAvatar } from '@/features/social/FriendsStudying';
import { community, PAGE_SIZE, type Channel, type Post } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Card, EmptyState, Input, Pill, Spinner, Tabs, Textarea, Select } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { HouseScene } from '@/engine/HouseScene';
import { checkCommunityText, cleanText, issueMessage } from '@/lib/sanitize';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { channelIcon } from '@/features/community/channelArt';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { EventsCard } from '@/features/community/Events';
import { EmptyArt } from '@/features/community/art';
import { Notice, Panel, UserLink } from '@/features/community/bits';
import { cn } from '@/lib/utils';

const REACTIONS = [
  { id: 'heart', icon: <Heart size={15} className="text-[#e58aab]" />, label: 'Love', on: 'bg-pink' },
  { id: 'star', icon: <Star size={15} className="text-[#e0a92e]" />, label: 'Inspiring', on: 'bg-butter' },
  { id: 'sparkle', icon: <Sparkles size={15} className="text-[#9d86e0]" />, label: 'Cheer', on: 'bg-lav' },
];

export default function FeedTab() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    community.channels().then(setChannels).catch((e) => setErr(e.message));
  }, []);
  if (err) return <EmptyState art={<EmptyArt kind="noticeboard" />} title="Couldn’t load the community" body={err} />;
  if (!channels)
    return (
      <Card className="py-10">
        <Spinner label="Opening the community" />
      </Card>
    );
  const current = slug ? (channels.find((c) => c.slug === slug) ?? null) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[230px_1fr_290px]">
      <nav aria-label="Corners" className="sl-surface sl-noscrollbar flex gap-1.5 overflow-x-auto p-2.5 lg:flex-col lg:self-start lg:overflow-visible">
        <CornerButton on={!current} label="Everything" icon="community" onClick={() => nav('/app/community')} />
        {channels.map((c) => (
          <CornerButton key={c.id} on={c.id === current?.id} label={c.name} icon={channelIcon(c.slug)} onClick={() => nav(`/app/community/c/${c.slug}`)} />
        ))}
      </nav>
      <FeedColumn key={current?.id ?? 'all'} channel={current} channels={channels} />
      <aside className="flex flex-col gap-4">
        <EventsCard compact />
        <Panel title="Friends right now">
          <FriendsStudying />
        </Panel>
      </aside>
    </div>
  );
}

function CornerButton({ on, label, icon, onClick }: { on: boolean; label: string; icon: Parameters<typeof NavIcon>[0]['name']; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-current={on}
      className={cn(
        'group flex shrink-0 items-center gap-2.5 rounded-[1.1rem] py-1.5 pl-1.5 pr-3 text-left text-sm font-extrabold transition-all duration-150',
        on ? 'bg-pink text-ink shadow-[inset_0_-3px_0_rgba(229,138,171,.35)]' : 'text-muted hover:bg-ink/[0.04] hover:text-ink',
      )}
    >
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:-rotate-6', on ? 'bg-white' : 'bg-pink/40')}>
        <NavIcon name={icon} size={26} />
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function FeedColumn({ channel, channels }: { channel: Channel | null; channels: Channel[] }) {
  const me = useAuth((s) => s.user!.id);
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<'all' | 'friends'>('all');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const openPost = params.get('post');

  const load = useCallback(async () => {
    try {
      const rows = await community.feed({ channelId: channel?.id ?? null, scope, search });
      setPosts(rows);
      setMore(rows.length >= PAGE_SIZE);
      setFresh(false);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
      setPosts((p) => p ?? []);
    }
  }, [channel?.id, scope, search]);

  useEffect(() => {
    setPosts(null);
    void load();
  }, [load]);

  // live: new posts show a pill instead of jumping the list around
  useEffect(
    () =>
      community.subscribe(channel?.id ?? null, () => {
        if (window.scrollY < 200) void load();
        else setFresh(true);
      }),
    [channel?.id, load],
  );

  const loadMore = async () => {
    const last = posts?.[posts.length - 1];
    if (!last) return;
    const rows = await community.feed({ channelId: channel?.id ?? null, scope, search, before: last.created_at }).catch(() => []);
    setPosts((p) => [...(p ?? []), ...rows.filter((r) => !p?.some((x) => x.id === r.id))]);
    setMore(rows.length >= PAGE_SIZE);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {channel && (
        <div className="sl-surface flex items-center gap-3 p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[1.1rem] bg-pink/40">
            <NavIcon name={channelIcon(channel.slug)} size={34} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[1.3rem] leading-tight">{channel.name}</h2>
            <p className="text-sm text-muted">{channel.description}</p>
          </div>
        </div>
      )}
      <Composer channel={channel} channels={channels} onPosted={load} />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          label="Whose posts"
          value={scope}
          onChange={setScope}
          tabs={[
            { id: 'all', label: 'Everyone' },
            { id: 'friends', label: 'Friends' },
          ]}
        />
        <form
          className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search posts" className="py-2 pl-9" />
        </form>
      </div>
      {fresh && (
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            void load();
          }}
          className="anim-pop sticky top-20 z-10 mx-auto flex items-center gap-1.5 rounded-full bg-[#38a853] px-4 py-1.5 text-sm font-extrabold text-white shadow-lift"
        >
          <ArrowUp size={14} /> New posts
        </button>
      )}
      {err && <Notice tone="danger">{err}</Notice>}
      {posts === null ? (
        <Card className="py-8">
          <Spinner label="Loading posts" />
        </Card>
      ) : posts.length === 0 ? (
        <EmptyState art={<EmptyArt kind="noticeboard" />} title={scope === 'friends' ? 'Your friends are quiet' : 'It’s quiet here'} body={search ? 'Nothing matches that search.' : 'Say something kind to start.'} />
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              me={me}
              showChannel={!channel}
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

function Composer({ channel, channels, onPosted }: { channel: Channel | null; channels: Channel[]; onPosted: () => void }) {
  const role = useAuth((s) => s.role);
  const house = useGame((s) => s.house);
  const achievements = useGame((s) => s.achievements);
  const writable = channels.filter((c) => !c.read_only || role !== 'member');
  const [target, setTarget] = useState(channel?.id ?? writable.find((c) => c.slug === 'general')?.id ?? writable[0]?.id ?? '');
  const [body, setBody] = useState('');
  const [attach, setAttach] = useState<'none' | 'house' | string>('none');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (channel && channel.read_only && role === 'member') return <Notice>Official news only here.</Notice>;

  const submit = async () => {
    const text = cleanText(body, 1000);
    const issue = checkCommunityText(text);
    if (issue) return setErr(issueMessage[issue]);
    setBusy(true);
    try {
      const kind = attach === 'house' ? 'showcase' : attach !== 'none' ? 'achievement' : 'post';
      await community.create(channel?.id ?? target, text, { kind, attachment: attach === 'house' ? { house } : attach !== 'none' ? { achievement: attach } : null });
      const s = useGame.getState();
      useGame.setState({ wallet: { ...s.wallet, keys: { ...s.wallet.keys, 'community:first-post': true } } });
      setBody('');
      setAttach('none');
      setErr(null);
      onPosted();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sl-surface flex flex-col gap-2.5 p-4">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Share something kind or helpful…" aria-label="New post" className="min-h-20" />
      <div className="flex flex-wrap items-center gap-2">
        {!channel && (
          <Select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Post in" className="h-9 w-auto py-1 text-sm">
            {writable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        <Button size="sm" variant={attach === 'house' ? 'leaf' : 'soft'} onClick={() => setAttach(attach === 'house' ? 'none' : 'house')} aria-pressed={attach === 'house'}>
          <Home size={14} /> My house
        </Button>
        {Object.keys(achievements).length > 0 && (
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

function PostCard({
  post,
  me,
  showChannel,
  threadOpen,
  onToggleThread,
  onReport,
  onChange,
  nested,
}: {
  post: Post;
  me: string;
  showChannel?: boolean;
  threadOpen?: boolean;
  onToggleThread?: () => void;
  onReport: (t: ReportTargetWithLabel) => void;
  onChange: () => void;
  nested?: boolean;
}) {
  const [local, setLocal] = useState(post);
  useEffect(() => setLocal(post), [post]);
  const ach = local.attachment?.achievement ? ACHIEVEMENTS.find((a) => a.id === local.attachment?.achievement) : undefined;
  const toggle = async (r: string) => {
    const mine = local.my_reactions.includes(r);
    setLocal((p) => ({ ...p, my_reactions: mine ? p.my_reactions.filter((x) => x !== r) : [...p.my_reactions, r], reactions: { ...p.reactions, [r]: Math.max(0, (p.reactions[r] ?? 0) + (mine ? -1 : 1)) } }));
    await community.react(local.id, r).catch(() => setLocal(post));
  };
  return (
    <li className="anim-rise">
      <article className={cn('flex flex-col gap-3 p-4', nested ? 'rounded-[1.25rem] bg-bg2' : 'sl-surface', local.pinned && !nested && 'ring-2 ring-[#f2bd4b]/70')}>
        <header className="flex items-center gap-2.5">
          <MiniAvatar cfg={local.author_avatar} size={nested ? 32 : 40} />
          <div className="min-w-0 flex-1">
            <UserLink id={local.author} name={local.author_name} className="font-display text-[1.02rem] font-semibold" />
            <p className="text-xs text-muted">
              {formatDistanceToNow(new Date(local.created_at), { addSuffix: true })}
              {showChannel && !nested && ` · ${local.channel_name}`}
            </p>
          </div>
          {local.pinned && (
            <Pill tone="butter">
              <Pin size={12} /> Pinned
            </Pill>
          )}
        </header>
        <p className="whitespace-pre-wrap break-words leading-relaxed">{local.body}</p>
        {local.attachment?.house && (
          <div className="relative overflow-hidden rounded-[1.35rem] bg-sky/60">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-mint/70" aria-hidden />
            <HouseScene house={local.attachment.house} view="exterior" interactive={false} fit="content" className="relative h-56 w-full" />
          </div>
        )}
        {local.attachment?.achievement && (
          <div className="flex items-center gap-3 rounded-[1.25rem] bg-butter/50 p-2.5">
            <AchievementBadge id={local.attachment.achievement} unlocked size={48} />
            <p className="font-display text-lg font-semibold leading-tight">{ach?.title}</p>
          </div>
        )}
        <footer className="flex flex-wrap items-center gap-1.5">
          {REACTIONS.map((r) => {
            const n = local.reactions[r.id] ?? 0;
            const mine = local.my_reactions.includes(r.id);
            return (
              <button
                key={r.id}
                onClick={() => toggle(r.id)}
                aria-pressed={mine}
                aria-label={`${r.label} (${n})`}
                className={cn('flex h-8 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition-transform duration-150 hover:-translate-y-0.5 active:scale-95', mine ? `${r.on} shadow-[inset_0_-2px_0_rgba(57,71,62,.12)]` : 'bg-ink/[0.05] hover:bg-ink/[0.08]')}
              >
                {r.icon} {n || ''}
              </button>
            );
          })}
          {onToggleThread && (
            <Button size="sm" variant={threadOpen ? 'leaf' : 'ghost'} onClick={onToggleThread} aria-expanded={threadOpen}>
              <MessageCircle size={14} /> {local.reply_count || ''}
              <span className="sr-only">replies</span>
            </Button>
          )}
          <span className="ml-auto flex gap-1">
            {local.author === me ? (
              <Button size="sm" variant="ghost" onClick={() => community.remove(local.id).then(onChange)} aria-label="Delete my post">
                <Trash2 size={14} />
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => onReport({ type: 'post', id: local.id, label: nested ? 'reply' : 'post' })} aria-label="Report post">
                <Flag size={14} />
              </Button>
            )}
          </span>
        </footer>
        {threadOpen && <Thread post={local} onReport={onReport} onReplied={onChange} />}
      </article>
    </li>
  );
}

function Thread({ post, onReport, onReplied }: { post: Post; onReport: (t: ReportTargetWithLabel) => void; onReplied: () => void }) {
  const me = useAuth((s) => s.user!.id);
  const [replies, setReplies] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(
    () =>
      community
        .feed({ channelId: post.channel_id, parentId: post.id, limit: 30 })
        .then((r) => {
          setReplies(r);
          setMore(r.length >= 30);
        })
        .catch((e) => setErr(e.message)),
    [post.channel_id, post.id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const later = async () => {
    const last = replies?.[replies.length - 1];
    if (!last) return;
    const r = await community.feed({ channelId: post.channel_id, parentId: post.id, before: last.created_at, limit: 30 }).catch(() => []);
    setReplies((x) => [...(x ?? []), ...r]);
    setMore(r.length >= 30);
  };
  return (
    <div className="flex flex-col gap-2 border-l-4 border-pink/60 pl-3">
      {replies === null ? (
        <Spinner label="Loading replies" />
      ) : (
        <ul className="flex flex-col gap-2">
          {replies.map((r) => (
            <PostCard key={r.id} post={r} me={me} nested onReport={onReport} onChange={load} />
          ))}
        </ul>
      )}
      {more && (
        <button className="self-start text-xs font-extrabold text-leaf" onClick={later}>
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
            await community.create(post.channel_id, text, { parentId: post.id });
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
