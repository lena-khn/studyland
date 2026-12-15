/**
 * A shared home: up to four friends, one house, furnished with what each of them earned.
 * The database owns every rule (see migration 0029); this screen refreshes often and always redraws
 * from its answer, so two people decorating at once see the same house.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Check, LogOut, RotateCw, Undo2, X } from 'lucide-react';
import { HouseScene, type GridEvent } from '@/engine/HouseScene';
import { CATALOG, getItem } from '@/engine/catalog';
import { ItemThumb } from '@/assets/registry';
import { AvatarPortrait, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { PointCoin } from '@/components/brand';
import { Button, Card, Confirm, EmptyState, Input, Modal, Skeleton } from '@/components/ui';
import { FeaturePreview } from '@/features/plus/previews';
import { HOME_MILESTONES, sharedLayout, sharedZone, type SharedItem } from '@/game/sharedHome';
import { formatStudyTime, stepFromMinutes } from '@/game/config';
import { friends, type FriendEntry } from '@/services/social';
import { NeedsPlus, sharedHomes, type HomeLogEntry, type MyHomes, type SharedHome } from '@/services/sharedHomes';
import { cloud } from '@/services/cloud';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { openLimit, useHasPlus } from '@/stores/plus';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { cn } from '@/lib/utils';

const REFRESH = 6000;
const GROUPS = [
  { id: 'furniture', name: 'Furniture', has: ['furniture', 'kitchen'] },
  { id: 'cosy', name: 'Cosy things', has: ['lighting', 'rug', 'plant', 'decor'] },
  { id: 'garden', name: 'Garden', has: ['garden'] },
] as const;

export default function SharedHomeTab() {
  const [mine, setMine] = useState<MyHomes | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(
    () =>
      sharedHomes
        .mine()
        .then((m) => {
          setMine(m);
          setErr(null);
          setCurrent((c) => (c && m.homes.some((h) => h.id === c) ? c : m.homes[0]?.id ?? null));
        })
        .catch((e: Error) => setErr(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  if (err) return <EmptyState title="The house is out of reach" body={err} action={<Button onClick={load}>Try again</Button>} />;
  if (!mine) return <Skeleton className="h-96 w-full" />;
  return (
    <div className="flex flex-col gap-5">
      {mine.invites.map((i) => (
        <Card key={i.id} className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <b>{i.from}</b> has a bedroom for you at <b>{i.name}</b>.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => sharedHomes.respond(i.id, true).then(() => (setCurrent(i.id), load())).catch((e: Error) => setErr(e.message))}>
              Move in
            </Button>
            <Button size="sm" variant="secondary" onClick={() => sharedHomes.respond(i.id, false).then(load).catch(load)}>
              No, thanks
            </Button>
          </div>
        </Card>
      ))}
      {mine.homes.length > 1 && (
        <div role="group" aria-label="Your shared homes" className="flex flex-wrap gap-2">
          {mine.homes.map((h) => (
            <button key={h.id} type="button" aria-pressed={h.id === current} onClick={() => setCurrent(h.id)} className={cn('min-h-11 rounded-full px-4 font-semibold', h.id === current ? 'bg-inkfill text-[var(--sl-card)]' : 'bg-bg2')}>
              {h.name}
            </button>
          ))}
        </div>
      )}
      {current ? <Home key={current} id={current} onGone={load} /> : <OpenOne onOpened={load} />}
    </div>
  );
}

/** No home yet: what it is, and the way in. Free members see that being invited is enough. */
function OpenOne({ onOpened }: { onOpened: () => void }) {
  const plus = useHasPlus();
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (!plus) return openLimit('shared-homes', { title: 'A home to share' });
    setBusy(true);
    try {
      await sharedHomes.open(name.trim() || 'Our house');
      onOpened();
    } catch (e) {
      if (e instanceof NeedsPlus) openLimit('shared-homes', { title: 'A home to share' });
      else setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="grid gap-6 overflow-hidden p-0 md:grid-cols-[1.2fr_1fr]">
      <FeaturePreview feature="house-rooms" className="min-h-64" />
      <div className="flex flex-col justify-center gap-4 p-6">
        <h2 className="text-2xl">One house, a few good friends</h2>
        <p>Everyone gets a bedroom. The living room and garden belong to all of you, and the hours you each study fill the house together.</p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void open();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Name your house" aria-label="House name" className="min-w-40 flex-1" />
          <Button type="submit" loading={busy}>
            Open a home
          </Button>
        </form>
        {err && <p role="alert" className="text-sm font-semibold text-danger">{err}</p>}
        <p className="text-sm text-muted">One person with Plus opens it. Friends they invite live there for free.</p>
      </div>
    </Card>
  );
}

const sentence = (l: HomeLogEntry) => {
  const who = l.who ?? 'Someone';
  const what = l.detail ? getItem(l.detail)?.name ?? l.detail : '';
  switch (l.action) {
    case 'opened': return `${who} opened the house`;
    case 'joined': return `${who} moved in`;
    case 'left': return `${who} moved out`;
    case 'removed': return `${who} was asked to move out`;
    case 'placed': return `${who} added ${what}`;
    case 'moved': return `${who} moved ${what}`;
    case 'took': return `${who} took ${what} home`;
    case 'goal': return `${who} set the weekly goal to ${formatStudyTime(Number(l.detail))}`;
    case 'owner': return `${who} looks after the house now`;
    case 'renamed': return `${who} renamed the house ${l.detail}`;
  }
};

function Home({ id, onGone }: { id: string; onGone: () => void }) {
  const me = useAuth((s) => s.user!.id);
  const points = useGame((s) => s.wallet.points);
  const studyMin = useGame((s) => s.wallet.studyMin);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const plus = useHasPlus();
  const [home, setHome] = useState<SharedHome | null>(null);
  const [view, setView] = useState<'interior' | 'exterior'>('interior');
  const [picked, setPicked] = useState<{ item: string; rot: 0 | 1; color: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [group, setGroup] = useState<(typeof GROUPS)[number]['id']>('furniture');
  const [inviting, setInviting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState<{ id: string; name: string } | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      setHome(await sharedHomes.get(id));
    } catch {
      onGone(); // removed, or the home closed
    }
  }, [id, onGone]);
  useEffect(() => {
    void load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && !busy.current && void load(), REFRESH);
    return () => window.clearInterval(t);
  }, [load]);

  /** Run one change, then show what the server says is true now, whether it worked or not. */
  const act = async (fn: () => Promise<unknown>, spent = false) => {
    if (busy.current) return false;
    busy.current = true;
    setMsg(null);
    let ok = true;
    try {
      await fn();
    } catch (e) {
      ok = false;
      if (e instanceof NeedsPlus) openLimit('shared-homes', { title: 'This one needs Plus' });
      else setMsg((e as Error).message);
    }
    busy.current = false;
    await load();
    if (spent && ok) {
      const st = await cloud.pull();
      if (st) useGame.setState((g) => ({ wallet: { ...g.wallet, points: st.points }, owned: { ...g.owned, ...st.owned } }));
    }
    return ok;
  };

  const layout = useMemo(() => (home ? sharedLayout(home.items) : null), [home]);
  const mySlot = home?.members.find((m) => m.id === me)?.slot;
  const self = home?.members.find((m) => m.id === me);
  const avatar = useMemo(() => (self ? { cfg: (self.avatar as AvatarConfig) ?? DEFAULT_AVATAR, pose: 'stand' as const } : null), [self?.avatar]); // eslint-disable-line react-hooks/exhaustive-deps
  const crew = useMemo(() => (home?.members ?? []).map((m) => m.companion as { kind: CompanionKind; accessory?: string; coat?: string } | null).filter((c): c is NonNullable<typeof c> => !!c?.kind).map((c) => ({ kind: c.kind, accessory: c.accessory, coat: c.coat, mood: 'idle' as const })), [JSON.stringify(home?.members.map((m) => m.companion))]); // eslint-disable-line react-hooks/exhaustive-deps
  const pals = useMemo(() => crew.slice(1).filter((c, i, all) => c.kind !== crew[0]?.kind && all.findIndex((x) => x.kind === c.kind) === i), [crew]);

  if (!home || !layout) return <Skeleton className="h-96 w-full" />;

  const piece = home.items.find((i) => i.id === selected) ?? null;
  const ghostItem = picked ?? (moving && piece ? { item: piece.item, rot: piece.rot, color: piece.color } : null);
  const allowed = (x: number, y: number) => {
    const z = sharedZone(Math.floor(x), Math.floor(y));
    return z !== 'out' && (!z.startsWith('bed') || z === `bed${mySlot}`);
  };

  const onGrid = (e: GridEvent) => {
    if (e.kind === 'leave') return setAt(null);
    const x = Math.floor(e.x);
    const y = Math.floor(e.y);
    if (e.kind === 'move') return setAt({ x, y });
    if (e.kind !== 'up') return;
    if (picked) {
      const item: Omit<SharedItem, 'by'> = { id: crypto.randomUUID(), item: picked.item, x, y, rot: picked.rot, color: picked.color };
      void act(() => sharedHomes.place(id, item), true).then((ok) => ok && setPicked(null));
      return;
    }
    if (moving && piece) {
      void act(() => sharedHomes.move({ id: piece.id, x, y, rot: piece.rot })).then((ok) => ok && setMoving(false));
      return;
    }
    const on = (tx: number, ty: number) =>
      [...home.items].reverse().find((i) => {
        const s = getItem(i.item)?.size ?? [1, 1];
        const [w, d] = i.rot ? [s[1], s[0]] : s;
        return tx >= i.x && tx < i.x + w && ty >= i.y && ty < i.y + d;
      });
    // furniture stands up from its tile, so a tap on its top half lands on the floor behind it
    const hit = on(x, y) ?? on(x + 1, y + 1) ?? on(x + 1, y) ?? on(x, y + 1) ?? on(x + 2, y + 2);
    setSelected(hit?.id ?? null);
  };

  const week = home.members.reduce((s, m) => s + m.week, 0);
  const total = home.members.reduce((s, m) => s + m.total, 0);
  const next = HOME_MILESTONES.find((m) => total < m.min);
  const owner = home.owner === me;
  const list = CATALOG.filter((c) => (GROUPS.find((g) => g.id === group)!.has as readonly string[]).includes(c.category) && ['floor', 'outdoor', 'any', 'rug'].includes(c.placement) && !c.retired && (plus || !c.plus));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl">{home.name}</h2>
          <p className="text-muted">
            {formatStudyTime(total)} studied here together.{next ? ` “${next.name}” at ${formatStudyTime(next.min)}.` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          {owner && home.members.length < 4 && (
            <Button onClick={() => (home.can_invite ? setInviting(true) : openLimit('shared-homes', { title: 'Invite someone new' }))}>Invite a friend</Button>
          )}
          <Button variant="ghost" onClick={() => setLeaving(true)}>
            <LogOut size={16} /> Move out
          </Button>
        </div>
      </div>

      <div className="relative h-[24rem] overflow-hidden rounded-sheet bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#dcebc8_100%)] shadow-[0_0_0_2px_var(--sl-outline)] md:h-[32rem]">
        <HouseScene
          house={layout}
          view={view}
          level={0}
          fit="land"
          setting="flat"
          avatar={avatar}
          companion={crew[0] ?? null}
          pals={pals}
          reducedMotion={reduced}
          selectedId={selected}
          showGrid={!!ghostItem}
          onGrid={view === 'interior' ? onGrid : undefined}
          ghost={ghostItem && at ? { object: { item: ghostItem.item, L: 0, x: at.x, y: at.y, rot: ghostItem.rot, color: ghostItem.color, ok: allowed(at.x, at.y) } } : null}
          className="h-full w-full"
          ariaLabel={`${home.name}, shared by ${home.members.map((m) => m.name).join(', ')}`}
        />
        <div role="group" aria-label="View" className="sl-surface absolute right-3 top-3 flex gap-1 !rounded-full p-1">
          {(['interior', 'exterior'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn('min-h-9 rounded-full px-3 text-sm font-semibold', view === v && 'bg-mint')}>
              {v === 'interior' ? 'Inside' : 'Outside'}
            </button>
          ))}
        </div>
        {(picked || piece) && (
          <div className="sl-surface absolute inset-x-3 bottom-3 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center justify-center gap-2 px-4 py-2" role="status">
            {picked ? (
              <>
                <span className="text-sm font-semibold">Tap where {getItem(picked.item)?.name} goes</span>
                <Button size="sm" variant="secondary" onClick={() => setPicked({ ...picked, rot: picked.rot ? 0 : 1 })}><RotateCw size={14} /> Turn</Button>
                <Button size="sm" variant="ghost" onClick={() => setPicked(null)}><X size={14} /> Cancel</Button>
              </>
            ) : moving ? (
              <>
                <span className="text-sm font-semibold">Tap its new spot</span>
                <Button size="sm" variant="ghost" onClick={() => setMoving(false)}><X size={14} /> Cancel</Button>
              </>
            ) : (
              piece && (
                <>
                  <span className="text-sm">
                    <b>{getItem(piece.item)?.name}</b> from {piece.by === me ? 'you' : home.members.find((m) => m.id === piece.by)?.name ?? 'a friend'}
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setMoving(true)}>Move</Button>
                  <Button size="sm" variant="secondary" onClick={() => act(() => sharedHomes.move({ id: piece.id, x: piece.x, y: piece.y, rot: piece.rot ? 0 : 1 }))}><RotateCw size={14} /> Turn</Button>
                  {piece.by === me && <Button size="sm" variant="ghost" onClick={() => act(() => sharedHomes.take(piece.id), true).then(() => setSelected(null))}><Undo2 size={14} /> Take it home</Button>}
                </>
              )
            )}
          </div>
        )}
      </div>
      {msg && <p role="alert" className="-mt-2 font-semibold text-danger">{msg}</p>}

      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Kind of piece" className="flex flex-wrap gap-1.5">
              {GROUPS.map((g) => (
                <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className={cn('min-h-10 rounded-full px-3.5 text-sm font-semibold', group === g.id ? 'bg-inkfill text-[var(--sl-card)]' : 'bg-bg2')}>
                  {g.name}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-1 font-semibold tabular-nums"><PointCoin size={18} /> {points.toLocaleString()}</span>
          </div>
          <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">
            {list.map((c) => {
              const locked = (c.requires?.level ?? 0) > stepFromMinutes(studyMin);
              return (
                <li key={c.id}>
                  <button type="button" disabled={locked || points < c.price} aria-pressed={picked?.item === c.id} onClick={() => (setPicked({ item: c.id, rot: 0, color: 0 }), setSelected(null), setMoving(false), setView('interior'))} className={cn('flex h-full w-full flex-col items-center gap-1 rounded-tile p-2 text-center transition-colors disabled:opacity-45', picked?.item === c.id ? 'bg-[color-mix(in_srgb,var(--sl-honey)_40%,var(--sl-card))] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-bg2 hover:bg-ink/10')}>
                    <ItemThumb itemId={c.id} size={64} className="h-14 w-auto" />
                    <span className="text-[12.5px] font-semibold leading-tight">{c.name}</span>
                    <span className="flex items-center gap-1 text-[12.5px] tabular-nums"><PointCoin size={13} /> {c.price}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted">Your bedroom, the living room and the garden are yours to furnish. A piece you add stays yours: take it home whenever you like.</p>
        </Card>

        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg">This week</h3>
              <span className="text-sm tabular-nums">{formatStudyTime(week)} of {formatStudyTime(home.goal_min)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label="Weekly goal" aria-valuemin={0} aria-valuemax={home.goal_min} aria-valuenow={Math.min(week, home.goal_min)}>
              <div className="h-full rounded-full bg-[var(--sl-green-deep)] transition-[width] duration-700" style={{ width: `${Math.min(100, (week / home.goal_min) * 100)}%` }} />
            </div>
            {week >= home.goal_min && <p className="flex items-center gap-1.5 text-sm font-semibold"><Check size={15} strokeWidth={3} /> You did it, all of you.</p>}
            <ul className="flex flex-col gap-2">
              {home.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3">
                  <AvatarPortrait cfg={(m.avatar as AvatarConfig) ?? DEFAULT_AVATAR} className="h-10 w-10 shrink-0" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{m.id === me ? 'You' : m.name}</span>
                  {(m.companion as { kind?: CompanionKind } | null)?.kind && (
                    <svg viewBox="-20 -36 40 40" width={30} height={30} aria-hidden><Companion kind={(m.companion as { kind: CompanionKind }).kind} mood="idle" /></svg>
                  )}
                  <span className="text-sm tabular-nums text-muted">{formatStudyTime(m.week)}</span>
                  {owner && m.id !== me && (
                    <button type="button" aria-label={`Ask ${m.name} to move out`} onClick={() => setAsking({ id: m.id, name: m.name })} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-ink/10"><X size={15} /></button>
                  )}
                </li>
              ))}
              {home.invited.map((i) => <li key={i.id} className="pl-[3.25rem] text-sm text-muted">{i.name} has been invited</li>)}
            </ul>
            {owner && (
              <label className="flex items-center justify-between gap-3 border-t border-line pt-3 text-sm font-semibold">
                Weekly goal
                <select value={home.goal_min} onChange={(e) => act(() => sharedHomes.update(id, { goal: Number(e.target.value) }))} className="min-h-10 rounded-full bg-bg2 px-3">
                  {[...new Set([120, 300, 600, 900, 1500, home.goal_min])].sort((a, b) => a - b).map((g) => <option key={g} value={g}>{formatStudyTime(g)}</option>)}
                </select>
              </label>
            )}
          </Card>
          <Card>
            <h3 className="mb-2 text-lg">House diary</h3>
            <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto text-sm">
              {home.log.map((l, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{sentence(l)}</span>
                  <time className="shrink-0 text-muted">{formatDistanceToNow(new Date(l.at))}</time>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {inviting && <InviteDialog home={home} onClose={() => setInviting(false)} onInvite={(u) => act(() => sharedHomes.invite(id, u))} />}
      <Confirm open={leaving} onClose={() => setLeaving(false)} onConfirm={() => sharedHomes.leave(id).then(onGone).catch((e: Error) => setMsg(e.message)).finally(() => setLeaving(false))} title={`Move out of ${home.name}?`} confirmLabel="Move out" body={`Everything you added goes back to your own storage.${owner && home.members.length > 1 ? ' The friend who has lived here longest will look after the house.' : home.members.length === 1 ? ' You’re the last one here, so the house closes.' : ''}`} />
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={() => asking && act(() => sharedHomes.remove(id, asking.id)).then(() => setAsking(null))} title={`Ask ${asking?.name ?? ''} to move out?`} confirmLabel="Ask them to move out" body="Everything they added goes back to their own storage, and their study time stays theirs." />
    </div>
  );
}

function InviteDialog({ home, onClose, onInvite }: { home: SharedHome; onClose: () => void; onInvite: (user: string) => Promise<boolean> }) {
  const [list, setList] = useState<FriendEntry[] | null>(null);
  useEffect(() => {
    friends.list().then(setList).catch(() => setList([]));
  }, []);
  const taken = new Set([...home.members.map((m) => m.id), ...home.invited.map((i) => i.id)]);
  return (
    <Modal open onClose={onClose} title="Invite a friend">
      {!list ? <Skeleton className="h-32 w-full" /> : !list.length ? (
        <p>Add a friend first, then you can offer them a bedroom.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((f) => (
            <li key={f.id} className="flex items-center gap-3">
              <AvatarPortrait cfg={(f.avatar as AvatarConfig) ?? DEFAULT_AVATAR} className="h-11 w-11 shrink-0" />
              <span className="min-w-0 flex-1 truncate font-semibold">{f.display_name}</span>
              <Button size="sm" variant="secondary" disabled={taken.has(f.id)} onClick={() => onInvite(f.id)}>
                {taken.has(f.id) ? 'Invited' : 'Invite'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-muted">They don’t need Plus. Only people living here can see inside.</p>
    </Modal>
  );
}
