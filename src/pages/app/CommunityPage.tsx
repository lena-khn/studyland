import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { BookHeart, Flag, Heart, Home, MessageCircle, Pin, Search, Send, ShieldCheck, Sparkles, Star, Trash2, X } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { MiniAvatar } from '@/features/social/FriendsStudying';
import { community, type Channel, type Post } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, Card, EmptyState, Input, PageHeader, Textarea, Pill, Spinner } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { HouseScene } from '@/engine/HouseScene';
import { checkCommunityText, cleanText, issueMessage } from '@/lib/sanitize';
import { ReportDialog } from './FriendsPage';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { channelIcon } from '@/features/community/channelArt';
import { cn } from '@/lib/utils';

const REACTIONS = [
  { id: 'heart', icon: <Heart size={15} className="text-[#e58aab]" />, label: 'Love', on: 'bg-pink' },
  { id: 'star', icon: <Star size={15} className="text-[#e0a92e]" />, label: 'Inspiring', on: 'bg-butter' },
  { id: 'sparkle', icon: <Sparkles size={15} className="text-[#9d86e0]" />, label: 'Cheer', on: 'bg-lav' },
];

export default function CommunityPage() {
  const ageGroup = useGame((s) => s.profile.ageGroup);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader mascot={{ who: 'panda', prop: 'bubble' }}
        art={<NavIcon name="community" size={40} />}
        title="Community Center"
        subtitle="A kind little town square for motivation, tips and house showcases. Moderated, with no private messages, links or personal contact details."
        actions={
          <Link to="/guidelines">
            <Button variant="secondary" size="sm">
              <BookHeart size={16} /> Community guidelines
            </Button>
          </Link>
        }
      />
      <CloudGate feature="The community">
        {ageGroup === 'child' ? (
          <EmptyState title="The community is for ages 13 and up" body="Everything else in StudyLand is yours to enjoy — your house, focus timer, planner and achievements." />
        ) : (
          <Inner />
        )}
      </CloudGate>
    </div>
  );
}

function Inner() {
  const { slug } = useParams();
  const nav = useNavigate();
  const role = useAuth((s) => s.role);
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    community.channels().then(setChannels).catch((e) => setErr(e.message));
  }, []);
  if (err) return <EmptyState title="Couldn’t load the community" body={err} />;
  if (!channels)
    return (
      <Card className="py-10">
        <Spinner label="Opening the community center" />
      </Card>
    );
  const current = channels.find((c) => c.slug === slug) ?? channels[0];
  return (
    <div className="grid gap-5 md:grid-cols-[260px_1fr]">
      <nav aria-label="Channels">
        <Card className="flex gap-1.5 overflow-x-auto p-2.5 sl-noscrollbar md:flex-col md:overflow-visible">
          <p className="hidden px-2 pb-1 pt-1 font-display text-sm font-semibold text-muted md:block">Discussion corners</p>
          {channels.map((c) => {
            const on = c.id === current?.id;
            return (
              <button
                key={c.id}
                onClick={() => nav(`/app/community/${c.slug}`)}
                aria-current={on}
                className={cn(
                  'group flex shrink-0 items-center gap-2.5 rounded-[1.1rem] py-1.5 pl-1.5 pr-3 text-left text-sm font-extrabold transition-all duration-150',
                  on ? 'bg-pink text-ink shadow-[inset_0_-3px_0_rgba(229,138,171,.35)]' : 'text-muted hover:bg-ink/[0.04] hover:text-ink',
                )}
              >
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110', on ? 'bg-white' : 'bg-pink/40')}>
                  <NavIcon name={channelIcon(c.slug)} size={26} />
                </span>
                <span className="truncate">{c.name}</span>
              </button>
            );
          })}
          {(role === 'moderator' || role === 'admin') && (
            <Link to="/app/moderation" className="flex shrink-0 items-center gap-2.5 rounded-[1.1rem] px-3 py-2 text-sm font-extrabold text-leaf hover:bg-ink/[0.04] md:mt-1">
              <ShieldCheck size={18} /> Moderation
            </Link>
          )}
        </Card>
      </nav>
      {current && <ChannelView key={current.id} channel={current} />}
    </div>
  );
}

function ChannelView({ channel }: { channel: Channel }) {
  const me = useAuth((s) => s.user!.id);
  const role = useAuth((s) => s.role);
  const house = useGame((s) => s.house);
  const achievements = useGame((s) => s.achievements);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [q, setQ] = useState('');
  const [body, setBody] = useState('');
  const [attach, setAttach] = useState<'none' | 'house' | string>('none');
  const [err, setErr] = useState<string | null>(null);
  const [thread, setThread] = useState<Post | null>(null);
  const [rep, setRep] = useState<{ type: 'post'; id: string; userId: string; label: string } | null>(null);
  const canPost = !channel.read_only || role !== 'member';

  const load = useCallback(() => {
    community.posts(channel.id, q).then(setPosts).catch((e) => setErr(e.message));
  }, [channel.id, q]);
  useEffect(() => {
    load();
    return community.subscribe(channel.id, load);
  }, [load, channel.id]);

  const submit = async () => {
    const text = cleanText(body, 1000);
    const issue = checkCommunityText(text);
    if (issue) return setErr(issueMessage[issue]);
    try {
      const kind = attach === 'house' ? 'showcase' : attach !== 'none' ? 'achievement' : 'post';
      await community.create(channel.id, text, { kind, attachment: attach === 'house' ? { house } : attach !== 'none' ? { achievement: attach } : null });
      const s = useGame.getState();
      useGame.setState({ wallet: { ...s.wallet, keys: { ...s.wallet.keys, 'community:first-post': true } } });
      setBody('');
      setAttach('none');
      setErr(null);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="relative overflow-hidden bg-pink/30 p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[1.2rem] bg-white shadow-soft">
            <NavIcon name={channelIcon(channel.slug)} size={38} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.4rem] leading-tight">{channel.name}</h2>
            <p className="text-muted">{channel.description}</p>
          </div>
        </div>
        <label className="relative mt-4 block">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this channel" aria-label="Search posts" className="bg-card py-2 pl-10" />
        </label>
      </Card>
      {canPost ? (
        <Card className="flex flex-col gap-3 p-4">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder={channel.slug === 'house-showcase' ? 'Tell everyone about your house!' : 'Share something kind or helpful…'} aria-label="New post" />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={attach === 'house' ? 'leaf' : 'soft'} onClick={() => setAttach(attach === 'house' ? 'none' : 'house')} aria-pressed={attach === 'house'}>
              <Home size={14} /> Attach my house
            </Button>
            {Object.keys(achievements).length > 0 && (
              <select className="h-9 rounded-xl bg-ink/[0.05] px-3 text-sm font-bold text-ink outline-none hover:bg-ink/[0.09]" value={attach !== 'none' && attach !== 'house' ? attach : ''} onChange={(e) => setAttach(e.target.value || 'none')} aria-label="Attach achievement">
                <option value="">Attach achievement…</option>
                {Object.keys(achievements).map((id) => (
                  <option key={id} value={id}>
                    {ACHIEVEMENTS.find((a) => a.id === id)?.title}
                  </option>
                ))}
              </select>
            )}
            <span className="ml-auto text-xs font-bold text-muted">{body.length}/1000</span>
            <Button size="sm" onClick={submit} disabled={!body.trim()}>
              <Send size={14} /> Post
            </Button>
          </div>
          {err && (
            <p className="rounded-2xl bg-danger/10 px-3 py-2 text-sm font-bold text-danger" role="alert">
              {err}
            </p>
          )}
        </Card>
      ) : (
        <p className="rounded-2xl bg-butter/70 px-4 py-2.5 text-sm font-bold">This channel is for official announcements.</p>
      )}
      {posts === null ? (
        <Card className="py-8">
          <Spinner label="Loading posts" />
        </Card>
      ) : posts.length === 0 ? (
        <EmptyState title="It’s quiet here" body="Be the first to say something kind — a little hello can brighten someone’s study day." />
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} me={me} onReply={() => setThread(p)} onReport={() => setRep({ type: 'post', id: p.id, userId: p.author, label: 'post' })} onChange={load} />
          ))}
        </ul>
      )}
      {thread && <Thread post={thread} channel={channel} onClose={() => setThread(null)} />}
      <ReportDialog target={rep} onClose={() => setRep(null)} />
    </div>
  );
}

function PostCard({ post, me, onReply, onReport, onChange, nested }: { post: Post; me: string; onReply?: () => void; onReport: () => void; onChange: () => void; nested?: boolean }) {
  const counts = REACTIONS.map((r) => ({ ...r, n: post.reactions?.filter((x) => x.reaction === r.id).length ?? 0, mine: post.reactions?.some((x) => x.reaction === r.id && x.user_id === me) }));
  const ach = post.attachment?.achievement ? ACHIEVEMENTS.find((a) => a.id === post.attachment?.achievement) : undefined;
  return (
    <li className="anim-rise">
      <Card className={cn('flex flex-col gap-3 p-4 transition-shadow duration-200 hover:shadow-lift', post.pinned && 'bg-butter/25 ring-2 ring-[#f2bd4b]/70', nested && 'bg-card2 shadow-none')}>
        <div className="flex items-center gap-2.5">
          <MiniAvatar cfg={post.profile?.avatar} size={nested ? 34 : 42} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[1.05rem] font-semibold">{post.profile?.display_name ?? 'Member'}</p>
            <p className="text-xs text-muted">{formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}</p>
          </div>
          {post.pinned && (
            <Pill tone="butter">
              <Pin size={12} /> Pinned
            </Pill>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words leading-relaxed">{post.body}</p>
        {post.attachment?.house && (
          <div className="relative overflow-hidden rounded-[1.35rem] bg-sky/60">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-mint/70" aria-hidden />
            <HouseScene house={post.attachment.house} view="exterior" interactive={false} fit="content" className="relative h-56 w-full" />
          </div>
        )}
        {post.attachment?.achievement && (
          <div className="flex items-center gap-3 rounded-[1.25rem] bg-butter/50 p-2.5">
            <AchievementBadge id={post.attachment.achievement} unlocked size={52} />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Achievement unlocked</p>
              <p className="font-display text-lg font-semibold leading-tight">{ach?.title}</p>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {counts.map((r) => (
            <button
              key={r.id}
              onClick={() => community.react(post.id, r.id).then(onChange)}
              aria-pressed={r.mine}
              aria-label={`${r.label} (${r.n})`}
              className={cn('flex h-8 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition-transform duration-150 hover:-translate-y-0.5 active:scale-95', r.mine ? `${r.on} shadow-[inset_0_-2px_0_rgba(57,71,62,.12)]` : 'bg-ink/[0.05] hover:bg-ink/[0.08]')}
            >
              {r.icon} {r.n || ''}
            </button>
          ))}
          {onReply && (
            <Button size="sm" variant="ghost" onClick={onReply}>
              <MessageCircle size={14} /> Replies{post.reply_count ? ` (${post.reply_count})` : ''}
            </Button>
          )}
          <span className="ml-auto flex gap-1">
            {post.author === me ? (
              <Button size="sm" variant="ghost" onClick={() => community.remove(post.id).then(onChange)} aria-label="Delete my post">
                <Trash2 size={14} />
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={onReport} aria-label="Report post">
                <Flag size={14} />
              </Button>
            )}
          </span>
        </div>
      </Card>
    </li>
  );
}

function Thread({ post, channel, onClose }: { post: Post; channel: Channel; onClose: () => void }) {
  const me = useAuth((s) => s.user!.id);
  const [replies, setReplies] = useState<Post[] | null>(null);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [rep, setRep] = useState<{ type: 'post'; id: string; userId: string; label: string } | null>(null);
  const load = useCallback(() => community.posts(channel.id, undefined, post.id).then(setReplies).catch((e) => setErr(e.message)), [channel.id, post.id]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <Card className="flex flex-col gap-3 ring-2 ring-pink">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg">
          <MessageCircle size={18} className="text-[#e58aab]" /> Replies to {post.profile?.display_name ?? 'Member'}
        </h3>
        <Button size="sm" variant="ghost" onClick={onClose}>
          <X size={14} /> Close
        </Button>
      </div>
      {replies === null ? (
        <Spinner label="Loading replies" />
      ) : replies.length === 0 ? (
        <p className="rounded-2xl bg-bg2 px-4 py-3 text-sm text-muted">No replies yet — be the first friendly voice.</p>
      ) : (
        <ul className="flex flex-col gap-2 border-l-4 border-pink/60 pl-3">
          {replies.map((r) => (
            <PostCard key={r.id} post={r} me={me} nested onReport={() => setRep({ type: 'post', id: r.id, userId: r.author, label: 'reply' })} onChange={load} />
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const text = cleanText(body, 600);
          const issue = checkCommunityText(text, 600);
          if (issue) return setErr(issueMessage[issue]);
          try {
            await community.create(channel.id, text, { parentId: post.id });
            setBody('');
            setErr(null);
            load();
          } catch (er) {
            setErr((er as Error).message);
          }
        }}
      >
        <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} placeholder="Write a kind reply" aria-label="Reply" />
        <Button type="submit" disabled={!body.trim()}>
          <Send size={14} /> Reply
        </Button>
      </form>
      {err && <p className="text-sm font-bold text-danger">{err}</p>}
      <ReportDialog target={rep} onClose={() => setRep(null)} />
    </Card>
  );
}
