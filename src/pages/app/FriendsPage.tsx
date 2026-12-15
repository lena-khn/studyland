/**
 * Friends: username search, requests, friends with live status, and per-friend actions
 * (profile, message, gift, visit, mute, remove, block, report). Gifts & wishlist live in a
 * second tab.
 */
import { featureOn } from '@/game/features';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import { Ban, Check, Flag, Gift, Heart, Home, MessageCircle, MoreHorizontal, Search, UserMinus, UserPlus, Volume2, VolumeX, X } from 'lucide-react';
import { friends, type FriendEntry, type SearchResult } from '@/services/social';
import { gifts, messages, type GiftRecord } from '@/services/community';
import { useAuth } from '@/stores/auth';
import { useSettings } from '@/stores/settings';
import { Button, Confirm, EmptyState, Input, Modal, Spinner, Tabs } from '@/components/ui';
import { HouseScene } from '@/engine/HouseScene';
import { CATALOG } from '@/engine/catalog';
import { ItemThumb } from '@/assets/registry';
import type { HouseLayout } from '@/engine/types';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { GiftDialog, isGiftableItem } from '@/features/community/GiftDialog';
import { EmptyArt } from '@/features/community/art';
import { CommunityEmpty } from '@/features/community/Empty';
import { AvatarWithStatus, Notice, Panel, STATUS_CHIP, STATUS_LABEL, UserLink } from '@/features/community/bits';
import { cn } from '@/lib/utils';

export { ReportDialog } from '@/features/community/ReportDialog';

export default function FriendsTab() {
  const [params, setParams] = useSearchParams();
  const tab = featureOn('gifting') && params.get('tab') === 'gifts' ? 'gifts' : 'friends';
  if (!featureOn('gifting')) return <FriendsInner />;
  return (
    <div className="flex flex-col gap-4">
      <Tabs
        label="Friends sections"
        value={tab}
        onChange={(t) => setParams(t === 'gifts' ? { tab: 'gifts' } : {}, { replace: true })}
        tabs={[
          { id: 'friends', label: 'Friends' },
          { id: 'gifts', label: 'Gifts & wishlist' },
        ]}
      />
      {tab === 'friends' ? <FriendsInner /> : <GiftsInner />}
    </div>
  );
}

function FriendsInner() {
  const me = useAuth((s) => s.user!.id);
  const discoverable = useSettings((s) => s.privacy.discoverable);
  const nav = useNavigate();
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const [reqs, setReqs] = useState<Awaited<ReturnType<typeof friends.requests>>>([]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; tone: 'mint' | 'danger' } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'remove' | 'block'; f: { id: string; display_name: string } } | null>(null);
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const [gift, setGift] = useState<{ id: string; name: string } | null>(null);
  const [visit, setVisit] = useState<{ id: string; name: string; layout: HouseLayout | null } | null>(null);

  const refresh = useCallback(() => {
    friends.list().then(setList).catch((e) => setMsg({ text: e.message, tone: 'danger' }));
    friends.requests().then(setReqs).catch(() => undefined);
  }, []);
  useEffect(() => {
    refresh();
    const id = window.setInterval(() => friends.list().then(setList).catch(() => undefined), 60_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setMsg({ text: ok, tone: 'mint' });
      refresh();
      if (results) setResults(await friends.search(q).catch(() => results));
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: 'danger' });
    }
  };
  const incoming = reqs.filter((r) => r.to_user === me);
  const outgoing = reqs.filter((r) => r.from_user === me);
  const online = list?.filter((f) => f.status).length ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        {incoming.length > 0 && (
          <Panel title="Friend requests">
            <ul className="flex flex-col gap-2">
              {incoming.map((r) => (
                <li key={r.id} className="anim-rise flex flex-wrap items-center gap-3 rounded-tile bg-card p-3 ring-1 ring-line">
                  <AvatarWithStatus cfg={r.from?.avatar} size={42} />
                  <span className="min-w-[8rem] flex-1">
                    {r.from && <UserLink id={r.from.id} name={r.from.display_name} className="font-display text-lead font-semibold" />}
                    <span className="block text-xs text-muted">@{r.from?.username}</span>
                  </span>
                  <Button size="sm" onClick={() => run(() => friends.respond(r.id, true), 'You’re now friends!')}>
                    <Check size={14} /> Accept
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => run(() => friends.respond(r.id, false), 'Request declined.')} aria-label="Decline">
                    <X size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => r.from && setRep({ type: 'user', id: r.from.id, label: r.from.display_name })} aria-label="Report">
                    <Flag size={14} />
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title={<>Friends {list && list.length > 0 && <span className="ml-1 rounded-md bg-ink/[0.06] px-2 py-0.5 text-sm font-medium">{list.length}</span>}</>} action={online > 0 ? <span className="text-sm font-extrabold text-leaf">{online} online</span> : undefined}>
          {list === null ? (
            <Spinner label="Gathering your friends" />
          ) : list.length === 0 ? (
            <CommunityEmpty kind="friends" />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {list.map((f) => (
                <FriendCard
                  key={f.id}
                  f={f}
                  onMessage={async () => {
                    try {
                      const c = await messages.openDirect(f.id);
                      nav(`/app/community/messages/${c}`);
                    } catch (e) {
                      setMsg({ text: (e as Error).message, tone: 'danger' });
                    }
                  }}
                  onGift={() => setGift({ id: f.id, name: f.display_name })}
                  onVisit={async () => {
                    const h = await friends.visitHouse(f.id).catch(() => null);
                    setVisit({ id: f.id, name: f.display_name, layout: h?.layout ?? null });
                  }}
                  onMute={() => run(() => friends.mute(f.id, !f.muted), f.muted ? 'Unmuted.' : 'Muted. They won’t know.')}
                  onRemove={() => setConfirm({ kind: 'remove', f })}
                  onBlock={() => setConfirm({ kind: 'block', f })}
                  onReport={() => setRep({ type: 'user', id: f.id, label: f.display_name })}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <aside className="flex flex-col gap-4">
        <Panel title="Find friends">
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setResults(await friends.search(q));
              } catch (er) {
                setMsg({ text: (er as Error).message, tone: 'danger' });
              }
            }}
          >
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="username" aria-label="Username" maxLength={21} className="py-2" />
            <Button type="submit" size="icon" aria-label="Search">
              <Search size={16} />
            </Button>
          </form>
          {results && (
            <ul className="flex flex-col gap-1.5">
              {results.length === 0 && <li className="rounded-control bg-bg2 px-3 py-2 text-sm text-muted">Nobody found.</li>}
              {results.map((p) => (
                <li key={p.id} className="anim-rise flex items-center gap-2 rounded-control bg-bg2 p-2">
                  <AvatarWithStatus cfg={p.avatar} size={36} />
                  <span className="min-w-0 flex-1">
                    <UserLink id={p.id} name={p.display_name} className="block truncate" />
                    <span className="block truncate text-xs text-muted">@{p.username}</span>
                  </span>
                  {p.relationship === 'none' && (
                    <Button size="sm" onClick={() => run(() => friends.request(p.id), 'Request sent!')} aria-label={`Add ${p.display_name}`}>
                      <UserPlus size={14} />
                    </Button>
                  )}
                  {p.relationship === 'requested' && <span className="text-xs font-bold text-muted">Sent</span>}
                  {p.relationship === 'incoming' && (
                    <Button size="sm" onClick={() => run(() => friends.request(p.id), 'You’re now friends!')}>
                      <Check size={14} />
                    </Button>
                  )}
                  {p.relationship === 'friend' && <span className="text-xs font-bold text-leaf">Friends</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">You’re {discoverable ? 'findable by partial username' : 'only findable by your exact username'}.</p>
        </Panel>
        {outgoing.length > 0 && (
          <Panel title="Waiting for a reply">
            <ul className="flex flex-col gap-1.5">
              {outgoing.map((r) => (
                <li key={r.id} className="flex items-center gap-2 rounded-control bg-bg2 p-2">
                  <AvatarWithStatus cfg={r.to?.avatar} size={32} />
                  <span className="flex-1 truncate text-sm font-bold">{r.to?.display_name}</span>
                  <Button size="sm" variant="ghost" onClick={() => run(() => friends.cancel(r.id), 'Request cancelled.')}>
                    Cancel
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </aside>
      <Confirm
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && run(() => (confirm.kind === 'remove' ? friends.remove(confirm.f.id) : friends.block(confirm.f.id)), confirm.kind === 'remove' ? 'Friend removed.' : 'Blocked.')}
        title={confirm?.kind === 'block' ? `Block ${confirm?.f.display_name}?` : `Remove ${confirm?.f.display_name}?`}
        body={confirm?.kind === 'block' ? 'They can’t find you, message you, send requests, join your rooms or see your house. They aren’t told.' : 'You can be friends again later.'}
        confirmLabel={confirm?.kind === 'block' ? 'Block' : 'Remove'}
        danger
      />
      <ReportDialog target={rep} onClose={() => setRep(null)} onBlock={rep ? () => void run(() => friends.block(rep.id), 'Blocked.') : undefined} />
      <GiftDialog friend={gift} onClose={() => setGift(null)} />
      <Modal open={!!visit} onClose={() => setVisit(null)} title={visit ? `${visit.name}’s house` : ''} wide>
        {visit?.layout ? (
          <>
            <div className="overflow-hidden rounded-card bg-gradient-to-b from-sky/70 to-mint/70 p-2">
              <HouseScene house={visit.layout} interactive={false} className="h-80 w-full" />
            </div>
            <HouseReactions ownerId={visit.id} />
          </>
        ) : (
          <EmptyState art={<EmptyArt kind="clubhouse" />} title="The door is closed for now" body="This house isn’t shared with friends." />
        )}
      </Modal>
    </div>
  );
}

function FriendCard({
  f,
  onMessage,
  onGift,
  onVisit,
  onMute,
  onRemove,
  onBlock,
  onReport,
}: {
  f: FriendEntry;
  onMessage: () => void;
  onGift: () => void;
  onVisit: () => void;
  onMute: () => void;
  onRemove: () => void;
  onBlock: () => void;
  onReport: () => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <li className="group relative flex flex-col gap-2.5 rounded-card bg-bg2 p-3 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center gap-3">
        <AvatarWithStatus cfg={f.avatar} status={f.status} size={52} />
        <div className="min-w-0 flex-1">
          <UserLink id={f.id} name={f.display_name} className="block truncate font-display text-[1.08rem] font-semibold" />
          <span className={cn('mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold', f.status ? STATUS_CHIP[f.status] : 'bg-ink/[0.06] text-muted')}>
            {f.status ? STATUS_LABEL[f.status] : f.last_seen ? `Seen ${formatDistanceToNowStrict(new Date(f.last_seen), { addSuffix: true })}` : 'Offline'}
          </span>
          {f.muted && <VolumeX size={14} className="ml-1 inline text-muted" aria-label="Muted" />}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {featureOn('messages') && (
          <Button size="sm" variant="secondary" onClick={onMessage} disabled={!f.can_message} title={f.can_message ? 'Message' : 'Messages are off'} aria-label={`Message ${f.display_name}`}>
            <MessageCircle size={14} />
          </Button>
        )}
        {featureOn('gifting') && (
          <Button size="sm" variant="secondary" onClick={onGift} aria-label={`Send ${f.display_name} a gift`}>
            <Gift size={14} />
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={onVisit} aria-label={`Visit ${f.display_name}’s house`}>
          <Home size={14} />
        </Button>
        <span className="flex-1" />
        <Button size="sm" variant="ghost" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="More">
          <MoreHorizontal size={16} />
        </Button>
      </div>
      {menu && (
        <div className="anim-pop absolute bottom-12 right-3 z-10 flex flex-col overflow-hidden rounded-control bg-card p-1 shadow-lift ring-1 ring-line" onMouseLeave={() => setMenu(false)}>
          {[
            { label: f.muted ? 'Unmute' : 'Mute', icon: f.muted ? <Volume2 size={14} /> : <VolumeX size={14} />, fn: onMute },
            { label: 'Remove friend', icon: <UserMinus size={14} />, fn: onRemove },
            { label: 'Block', icon: <Ban size={14} />, fn: onBlock },
            { label: 'Report', icon: <Flag size={14} />, fn: onReport },
          ].map((a) => (
            <button
              key={a.label}
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-bold hover:bg-ink/[0.05]"
              onClick={() => {
                setMenu(false);
                a.fn();
              }}
            >
              {a.icon} {a.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function HouseReactions({ ownerId }: { ownerId: string }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-tile bg-card2 p-3 ring-1 ring-line">
      {['cozy', 'creative', 'lovely-garden', 'dreamy'].map((r) => (
        <Button key={r} size="sm" variant={sent === r ? 'leaf' : 'secondary'} className="capitalize" onClick={() => friends.reactHouse(ownerId, r).then(() => setSent(r)).catch(() => setSent('error'))}>
          {r.replace('-', ' ')}
        </Button>
      ))}
      {sent === 'error' && <span className="text-sm font-bold text-danger">Couldn’t send.</span>}
    </div>
  );
}

/* ───────── gifts & wishlist ───────── */
function GiftsInner() {
  const me = useAuth((s) => s.user!.id);
  const [history, setHistory] = useState<GiftRecord[] | null>(null);
  const [wish, setWish] = useState<string[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const loadWish = useCallback(() => gifts.wishlist(me).then((w) => setWish(w.map((x) => x.item_id))).catch((e) => setErr(e.message)), [me]);
  useEffect(() => {
    gifts.history().then(setHistory).catch((e) => setErr(e.message));
    void loadWish();
  }, [loadWish]);
  const options = useMemo(() => CATALOG.filter((i) => !i.retired && isGiftableItem(i.id) && !wish?.includes(i.id) && i.name.toLowerCase().includes(q.toLowerCase())).slice(0, 40), [wish, q]);
  const toggle = async (id: string, on: boolean) => {
    try {
      await gifts.setWish(id, on);
      setErr(null);
      void loadWish();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="My wishlist" action={<Button size="sm" variant="soft" onClick={() => setPicking(true)}><Heart size={14} /> Add</Button>}>
        {err && <Notice tone="danger">{err}</Notice>}
        {wish === null ? (
          <Spinner label="Loading" />
        ) : wish.length === 0 ? (
          <EmptyState art={<EmptyArt kind="gift" />} title="Nothing wished for yet" body="Friends can see your wishlist when picking a gift." />
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {wish.map((id) => (
              <li key={id} className="relative flex flex-col items-center gap-1 rounded-control bg-bg2 p-2 text-center text-xs font-bold">
                <ItemThumb itemId={id} size={52} />
                <span className="line-clamp-2">{CATALOG.find((c) => c.id === id)?.name ?? id}</span>
                <button className="absolute right-1 top-1 text-muted hover:text-danger" aria-label="Remove from wishlist" onClick={() => toggle(id, false)}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Gifts">
        {history === null ? (
          <Spinner label="Loading" />
        ) : history.length === 0 ? (
          <CommunityEmpty kind="gifts" action={null} />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {history.map((g) => (
              <li key={g.id} className="flex items-center gap-2.5 rounded-control bg-bg2 px-3 py-2 text-sm">
                {g.kind === 'item' && g.item_id ? <ItemThumb itemId={g.item_id} size={34} /> : <Gift size={20} className="text-[#e5577f]" />}
                <span className="min-w-0 flex-1">
                  <span className="font-bold">
                    {g.direction === 'sent' ? 'To' : 'From'} {g.other_name ?? 'someone'}
                  </span>{' '}
                  · {g.kind === 'points' ? `${g.points} points` : `${CATALOG.find((c) => c.id === g.item_id)?.name ?? g.item_id}${g.quantity > 1 ? ` ×${g.quantity}` : ''}`}
                  {g.note && <span className="block truncate text-xs text-muted">“{g.note}”</span>}
                </span>
                <span className="text-xs text-muted">{formatDistanceToNowStrict(new Date(g.created_at), { addSuffix: true })}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">Gifted points never count towards study stats or rankings.</p>
      </Panel>
      <Modal open={picking} onClose={() => setPicking(false)} title="Add to my wishlist" wide>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items" aria-label="Search items" className="mb-3" />
        <ul className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
          {options.map((i) => (
            <li key={i.id}>
              <button className="flex w-full flex-col items-center gap-1 rounded-control bg-bg2 p-2 text-center text-xs font-bold transition hover:bg-mint" onClick={() => toggle(i.id, true)}>
                <ItemThumb itemId={i.id} size={56} />
                <span className="line-clamp-2">{i.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
