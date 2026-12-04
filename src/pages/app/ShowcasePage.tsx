import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Check, Heart, Upload } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { MiniAvatar } from '@/features/social/FriendsStudying';
import { showcase, type ShowcaseEntry } from '@/services/social';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { HouseScene } from '@/engine/HouseScene';
import { Button, Card, EmptyState, Input, PageHeader, SectionTitle, Spinner } from '@/components/ui';
import { NavIcon, Sprig } from '@/components/illustrations';
import { friends } from '@/services/social';
import { cleanText, checkCommunityText, issueMessage } from '@/lib/sanitize';
import { CATEGORIES, factChips, layoutFacts, type ShowcaseCategory } from '@/features/showcase/categories';
import { cn } from '@/lib/utils';

export default function ShowcasePage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader mascot={{ who: 'llama', prop: 'frame' }}
        art={<NavIcon name="showcase" size={40} />}
        title="Town Showcase"
        subtitle="A sunny, opt-in gallery of neighbors’ homes — never ranked."
      />
      <CloudGate feature="The Town Showcase">
        <Inner />
      </CloudGate>
    </div>
  );
}

/** The Showcases tab inside the Community hub (the hub provides the header and cloud gate). */
export function ShowcasesTab() {
  return <Inner />;
}

function Inner() {
  const house = useGame((s) => s.house);
  const privacy = useSettings((s) => s.privacy);
  const setPrivacy = useSettings((s) => s.setPrivacy);
  const [cat, setCat] = useState<ShowcaseCategory>('new');
  const def = CATEGORIES.find((c) => c.id === cat)!;
  const sort = def.server;
  const [list, setList] = useState<ShowcaseEntry[] | null>(null);
  const [ranking, setRanking] = useState<Awaited<ReturnType<typeof showcase.ranking>> | null>(null);
  const [title, setTitle] = useState('My cozy home');
  const [msg, setMsg] = useState<string | null>(null);
  const [reacted, setReacted] = useState<Record<string, boolean>>({});
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    setList(null);
    showcase
      .list(sort, 0, friendsOnly)
      .then((l) => {
        setList(l);
        setMore(l.length >= 24);
      })
      .catch((e) => setMsg(e.message));
  }, [sort, friendsOnly]);
  const loadMore = () =>
    showcase
      .list(sort, list?.length ?? 0, friendsOnly)
      .then((l) => {
        setList((x) => [...(x ?? []), ...l.filter((r) => !x?.some((y) => y.user_id === r.user_id))]);
        setMore(l.length >= 24);
      })
      .catch((e) => setMsg(e.message));
  useEffect(() => {
    showcase.ranking().then(setRanking).catch(() => setRanking([]));
  }, []);

  const shown = useMemo(() => {
    if (!list) return null;
    const rows = list.map((e) => ({ e, f: layoutFacts(e.layout) }));
    return def.sort ? [...rows].sort(def.sort) : rows;
  }, [list, def]);

  const publish = async () => {
    const t = cleanText(title, 60);
    const issue = checkCommunityText(t, 60);
    if (issue) return setMsg(issueMessage[issue]);
    try {
      if (!privacy.showcaseOptIn) setPrivacy({ showcaseOptIn: true });
      await showcase.publish(house, t);
      setMsg('Your house is in the showcase!');
      showcase.list(sort).then(setList);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <label className="flex items-center gap-2 self-start rounded-full bg-card px-3 py-1.5 text-sm font-extrabold shadow-soft">
          <input type="checkbox" checked={friendsOnly} onChange={(e) => setFriendsOnly(e.target.checked)} /> Friends’ houses only
        </label>
        <div role="tablist" aria-label="Showcase categories" className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = c.id === cat;
            return (
              <button
                key={c.id}
                role="tab"
                aria-selected={on}
                onClick={() => setCat(c.id)}
                className={cn(
                  'group flex items-center gap-2 rounded-2xl py-1.5 pl-1.5 pr-4 text-sm font-extrabold transition-all duration-150',
                  on ? 'bg-peach text-ink shadow-[0_4px_0_0_#f0b48c]' : 'bg-card text-muted shadow-soft ring-1 ring-line/70 hover:-translate-y-0.5 hover:text-ink',
                )}
              >
                <span className={cn('grid h-8 w-8 place-items-center rounded-xl transition-transform group-hover:-rotate-6', on ? 'bg-white' : 'bg-peach/50')}>
                  <NavIcon name={c.icon} size={24} />
                </span>
                {c.label}
              </button>
            );
          })}
        </div>
        <p className="-mt-1 px-1 text-sm text-muted">{def.blurb}</p>
        {msg && (
          <p className="rounded-2xl bg-butter px-4 py-2.5 text-sm font-bold shadow-soft" role="status">
            {msg}
          </p>
        )}
        {shown === null ? (
          <Card className="py-10">
            <Spinner label="Touring the neighborhood" />
          </Card>
        ) : shown.length === 0 ? (
          <EmptyState title="No houses shared yet" body="Be the first to show off your home — big or small! Every cozy corner counts." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {shown.map(({ e, f }, i) => (
              <li key={e.user_id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <Card className="group flex h-full flex-col gap-3 p-3 transition-transform duration-200 hover:-translate-y-1 hover:rotate-[-0.4deg] hover:shadow-lift">
                  <div className="relative overflow-hidden rounded-[1.35rem] bg-sky/60">
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 rounded-b-[1.35rem] bg-mint/70" aria-hidden />
                    <HouseScene house={e.layout} view="exterior" interactive={false} fit="content" ariaLabel={`${e.display_name}'s home`} className="relative h-56 w-full" />
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {factChips(f).map((c) => (
                      <span key={c} className="rounded-full bg-peach/60 px-2.5 py-0.5 text-xs font-extrabold">
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center gap-2.5 px-1 pb-1">
                    <MiniAvatar cfg={e.avatar} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[1.05rem] font-semibold">{e.display_name}</p>
                      <p className="text-xs text-muted">Updated {formatDistanceToNow(new Date(e.updated_at), { addSuffix: true })}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={reacted[e.user_id] ? 'primary' : 'secondary'}
                      disabled={reacted[e.user_id]}
                      onClick={() => friends.reactHouse(e.user_id, 'love').then(() => setReacted((r) => ({ ...r, [e.user_id]: true }))).catch((er) => setMsg(er.message))}
                      aria-label={`Love ${e.display_name}'s house`}
                      className="group/heart"
                    >
                      <Heart size={15} className={cn('text-[#e58aab] transition-transform group-hover/heart:scale-125', reacted[e.user_id] && 'fill-current')} /> {e.reactions + (reacted[e.user_id] ? 1 : 0)}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {more && (
          <Button variant="secondary" className="self-center" onClick={loadMore}>
            Show more houses
          </Button>
        )}
      </div>

      <aside className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <SectionTitle icon={<NavIcon name="home" size={30} />}>Share your house</SectionTitle>
          <p className="-mt-2 text-sm text-muted">Only your house layout, display name and avatar are shown. Sharing is always optional.</p>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} aria-label="Showcase title" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={publish} className="flex-1">
              <Upload size={16} /> {privacy.showcaseOptIn ? 'Update my entry' : 'Opt in & share'}
            </Button>
            {privacy.showcaseOptIn && (
              <Button variant="ghost" onClick={() => showcase.unpublish().then(() => { setPrivacy({ showcaseOptIn: false }); setMsg('Removed from the showcase.'); showcase.list(sort).then(setList); })}>
                Remove
              </Button>
            )}
          </div>
        </Card>

        <Milestones />

        <Card>
          <SectionTitle icon={<NavIcon name="achievements" size={30} />}>Balanced week board</SectionTitle>
          <p className="mb-3 text-sm text-muted">
            Opt-in. Uses only <b>capped</b> points from focus sessions, breaks and tasks this week — so studying longer than a healthy day never helps. {privacy.rankingOptIn ? 'You’re participating.' : <Link to="/app/settings" className="font-bold text-leaf underline">Join in settings.</Link>}
          </p>
          {ranking === null ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : ranking.length === 0 ? (
            <p className="rounded-2xl bg-bg2 px-3 py-3 text-sm text-muted">No participants yet this week.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {ranking.map((r, i) => (
                <li key={r.user_id} className={cn('flex items-center gap-2 rounded-2xl px-2 py-1.5 text-sm', i < 3 ? 'bg-butter/60' : 'bg-ink/[0.03]')}>
                  <span className="w-5 text-right font-display font-semibold text-muted">{i + 1}</span>
                  <MiniAvatar cfg={r.avatar} size={30} />
                  <span className="flex-1 truncate font-bold">{r.display_name}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-extrabold shadow-soft">{r.points}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </aside>
    </div>
  );
}

/** The visitor's own friendly building milestones — derived from their local house only. */
function Milestones() {
  const house = useGame((s) => s.house);
  const f = layoutFacts(house);
  const items = [
    { label: 'First cozy room', done: f.indoorTiles > 0 },
    { label: 'Ten cozy things', done: f.furniture >= 10 },
    { label: 'Five green touches', done: f.plants + f.garden >= 5 },
    { label: 'A second storey', done: f.storeys >= 2 },
    { label: 'Twenty different pieces', done: f.variety >= 20 },
  ];
  return (
    <Card className="relative overflow-hidden bg-bg2">
      <Sprig className="pointer-events-none absolute -right-2 -top-1 h-14 w-14 opacity-70" />
      <SectionTitle icon={<NavIcon name="land" size={30} />}>Your milestones</SectionTitle>
      <p className="-mt-2 mb-3 text-sm text-muted">Little building moments worth celebrating. A little progress is still progress.</p>
      <ul className="flex flex-col gap-1.5">
        {items.map((m) => (
          <li key={m.label} className={cn('flex items-center gap-2 rounded-2xl px-3 py-1.5 text-sm font-bold', m.done ? 'bg-white shadow-soft' : 'text-muted')}>
            <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full', m.done ? 'bg-brand text-white' : 'bg-ink/[0.07]')} aria-hidden>
              {m.done && <Check size={14} strokeWidth={3} />}
            </span>
            {m.label}
            <span className="sr-only">{m.done ? '(reached)' : '(not yet)'}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
