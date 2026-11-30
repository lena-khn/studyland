import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Check, Flag, Home, Search, UserMinus, UserPlus, X } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { MiniAvatar } from '@/features/social/FriendsStudying';
import { useTownPresence } from '@/features/social/presence';
import { friends, report, type PublicProfile } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { Button, Card, Confirm, EmptyState, Input, Modal, PageHeader, SectionTitle, Select, Spinner, Textarea } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { cn } from '@/lib/utils';
import { HouseScene } from '@/engine/HouseScene';
import type { HouseLayout } from '@/engine/types';

export default function FriendsPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader mascot={{ who: 'llama', prop: 'heart' }}
        title="Friends"
        subtitle="Study buddies make the garden cozier. Friends can visit your house (if you allow it), see your voluntary study status and join your study rooms."
        art={<NavIcon name="friends" size={40} />}
      />
      <CloudGate feature="Friends">
        <FriendsInner />
      </CloudGate>
    </div>
  );
}

export function ReportDialog({ target, onClose }: { target: { type: 'user' | 'post' | 'house' | 'room'; id: string; userId?: string; label: string } | null; onClose: () => void }) {
  const [reason, setReason] = useState('harassment');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  return (
    <Modal open={!!target} onClose={onClose} title={`Report ${target?.label ?? ''}`}>
      {state === 'sent' ? (
        <div className="flex flex-col items-center gap-2 rounded-[1.4rem] bg-mint/60 p-5 text-center">
          <NavIcon name="companion" size={48} />
          <p className="font-bold">Thank you. Our moderators will review this. You can also block this person at any time.</p>
        </div>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await report(target!, reason, details);
              setState('sent');
            } catch (er) {
              setMsg((er as Error).message);
              setState('error');
            }
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Reason
            <Select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="harassment">Bullying or harassment</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="personal_info">Sharing personal information</option>
              <option value="spam">Spam</option>
              <option value="underage_safety">Safety concern involving a minor</option>
              <option value="other">Something else</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Details (optional)
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />
          </label>
          {state === 'error' && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-bold text-danger">{msg}</p>}
          <Button type="submit">Send report</Button>
        </form>
      )}
    </Modal>
  );
}

const STATUS = {
  focusing: { label: 'Focusing', chip: 'bg-mint', dot: 'bg-[var(--sl-green-edge)]' },
  break: { label: 'On a break', chip: 'bg-sky', dot: 'bg-[var(--sl-sky-strong)]' },
  available: { label: 'Available', chip: 'bg-butter', dot: 'bg-[var(--sl-yellow-strong)]' },
} as const;

/** Soft pastel backdrops so every friend card feels like its own little character. */
const FRIEND_TINTS = ['bg-lav/70', 'bg-peach/70', 'bg-sky/70', 'bg-pink/60', 'bg-mint/80', 'bg-butter/70'];
const tintFor = (id: string) => FRIEND_TINTS[Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0) % FRIEND_TINTS.length];

function Badge({ name, tint }: { name: NavIconName; tint: string }) {
  return (
    <span className={cn('grid h-10 w-10 place-items-center rounded-[0.9rem]', tint)}>
      <NavIcon name={name} size={28} />
    </span>
  );
}

function FriendsInner() {
  const me = useAuth((s) => s.user!.id);
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const discoverable = useSettings((s) => s.privacy.discoverable);
  const peers = useTownPresence();
  const [list, setList] = useState<PublicProfile[] | null>(null);
  const [reqs, setReqs] = useState<Awaited<ReturnType<typeof friends.requests>>>([]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PublicProfile[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'remove' | 'block'; p: PublicProfile } | null>(null);
  const [rep, setRep] = useState<{ type: 'user'; id: string; userId: string; label: string } | null>(null);
  const [visit, setVisit] = useState<{ name: string; layout: HouseLayout | null; error?: string } | null>(null);

  const refresh = () => {
    friends.list().then(setList).catch((e) => setMsg(e.message));
    friends.requests().then(setReqs).catch(() => undefined);
  };
  useEffect(refresh, []);

  if (ageGroup === 'child')
    return <EmptyState title="Friends are switched off for under-13 accounts" body="You can still build, study and use every personal feature. Ask a parent or guardian if you have questions." />;

  const incoming = reqs.filter((r) => r.to_user === me);
  const outgoing = reqs.filter((r) => r.from_user === me);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setMsg(ok);
      refresh();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <>
      {msg && (
        <p className="anim-rise rounded-[1.25rem] bg-butter px-4 py-3 font-bold shadow-soft" role="status">
          {msg}
        </p>
      )}
      <Card className="p-6">
        <SectionTitle icon={<Badge name="town" tint="bg-sky" />}>Find friends by username</SectionTitle>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              setResults(await friends.search(q));
            } catch (er) {
              setMsg((er as Error).message);
            }
          }}
        >
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="exact or partial username" aria-label="Username" maxLength={20} />
          <Button type="submit">
            <Search size={16} /> Search
          </Button>
        </form>
        <p className="mt-2.5 text-sm text-muted">
          Only people who turned on “Findable by username” appear. You are {discoverable ? 'findable' : 'not findable'} — change this in <Link to="/app/settings" className="font-bold underline">Privacy settings</Link>.
        </p>
        {results && (
          <ul className="mt-4 flex flex-col gap-2">
            {results.length === 0 && <li className="rounded-[1.2rem] bg-bg2 px-4 py-3 text-muted">No one found with that name — double-check the spelling?</li>}
            {results.map((p) => (
              <li key={p.id} className="anim-rise flex items-center gap-3 rounded-[1.2rem] bg-bg2 p-2.5 pr-3">
                <MiniAvatar cfg={p.avatar} size={42} />
                <span className="flex-1 font-bold">
                  {p.display_name} <span className="text-sm text-muted">@{p.username}</span>
                </span>
                <Button size="sm" onClick={() => run(() => friends.request(p.id), 'Friend request sent!')}>
                  <UserPlus size={14} /> Add
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {(incoming.length > 0 || outgoing.length > 0) && (
        <Card className="p-6">
          <SectionTitle icon={<Badge name="bell" tint="bg-peach" />}>Requests</SectionTitle>
          <ul className="flex flex-col gap-2">
            {incoming.map((r) => (
              <li key={r.id} className="anim-rise flex flex-wrap items-center gap-3 rounded-[1.3rem] bg-peach/45 p-3">
                <MiniAvatar cfg={r.from?.avatar} size={44} />
                <span className="min-w-[10rem] flex-1 font-bold">
                  <span className="font-display text-[1.05rem] font-semibold">{r.from?.display_name}</span> would love to be friends
                </span>
                <Button size="sm" onClick={() => run(() => friends.respond(r.id, true), 'You’re now friends!')}>
                  <Check size={14} /> Accept
                </Button>
                <Button size="sm" variant="secondary" onClick={() => run(() => friends.respond(r.id, false), 'Request declined.')}>
                  <X size={14} /> Decline
                </Button>
              </li>
            ))}
            {outgoing.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-[1.3rem] bg-bg2 p-2.5">
                <MiniAvatar cfg={r.to?.avatar} size={34} />
                <span className="flex-1 text-muted">
                  Waiting for <span className="font-bold text-ink">{r.to?.display_name}</span> to say hi back
                </span>
                <Button size="sm" variant="ghost" onClick={() => run(() => friends.cancel(r.id), 'Request cancelled.')}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="p-6">
        <SectionTitle icon={<Badge name="friends" tint="bg-lav" />} action={list && list.length > 0 ? <span className="rounded-full bg-lav px-3 py-1 text-sm font-extrabold">{list.length}</span> : undefined}>
          Your friends
        </SectionTitle>
        {list === null ? (
          <div className="py-6">
            <Spinner label="Gathering your friends" />
          </div>
        ) : list.length === 0 ? (
          <EmptyState title="No friends yet — that’s okay!" body="Search by username or share a study room invite link with someone you know. Gardens grow one seed at a time." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((f) => {
              const p = peers[f.id];
              const st = p ? STATUS[p.status] : null;
              return (
                <li key={f.id} className="group flex flex-col gap-3 rounded-[1.5rem] bg-bg2 p-3 transition-transform duration-200 hover:-translate-y-1">
                  <div className="flex items-center gap-3">
                    <span className={cn('relative grid h-16 w-16 shrink-0 place-items-center rounded-[1.2rem] transition-transform group-hover:-rotate-3', tintFor(f.id))}>
                      <MiniAvatar cfg={f.avatar} size={52} />
                      <span className={cn('absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full ring-[3px] ring-white', st ? st.dot : 'bg-ink/20')} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[1.1rem] font-semibold">{f.display_name}</p>
                      <span className={cn('mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-sm font-extrabold', st ? st.chip : 'bg-ink/[0.06] text-muted')}>
                        {st ? st.label : 'Offline or status hidden'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        const h = await friends.visitHouse(f.id);
                        setVisit({ name: f.display_name, layout: h?.layout ?? null, error: h ? undefined : 'This house isn’t shared with friends.' });
                      } catch (e) {
                        setVisit({ name: f.display_name, layout: null, error: (e as Error).message });
                      }
                    }}
                  >
                    <Home size={14} /> Visit
                  </Button>
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: 'remove', p: f })} aria-label={`Remove ${f.display_name}`}>
                    <UserMinus size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: 'block', p: f })} aria-label={`Block ${f.display_name}`}>
                    <Ban size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setRep({ type: 'user', id: f.id, userId: f.id, label: f.display_name })} aria-label={`Report ${f.display_name}`}>
                    <Flag size={14} />
                  </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Confirm
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && run(() => (confirm.kind === 'remove' ? friends.remove(confirm.p.id) : friends.block(confirm.p.id)), confirm.kind === 'remove' ? 'Friend removed.' : 'User blocked.')}
        title={confirm?.kind === 'block' ? `Block ${confirm?.p.display_name}?` : `Remove ${confirm?.p.display_name}?`}
        body={confirm?.kind === 'block' ? 'They won’t be able to find you, send requests, join your rooms or see your house. They are not notified.' : 'You can always become friends again later.'}
        confirmLabel={confirm?.kind === 'block' ? 'Block' : 'Remove'}
        danger
      />
      <ReportDialog target={rep} onClose={() => setRep(null)} />
      <Modal open={!!visit} onClose={() => setVisit(null)} title={visit ? `${visit.name}’s house` : ''} wide>
        {visit?.layout ? (
          <div className="overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-sky/70 to-mint/70 p-2">
            <HouseScene house={visit.layout} interactive={false} className="h-80 w-full" />
          </div>
        ) : (
          <EmptyState title="The door is closed for now" body={visit?.error} />
        )}
        {visit?.layout && visit && <HouseReactions ownerName={visit.name} list={list} />}
      </Modal>
    </>
  );
}

function HouseReactions({ ownerName, list }: { ownerName: string; list: PublicProfile[] | null }) {
  const owner = list?.find((f) => f.display_name === ownerName);
  const [sent, setSent] = useState<string | null>(null);
  if (!owner) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[1.3rem] bg-pink/35 p-3">
      <span className="font-bold">Leave a kind reaction:</span>
      {['cozy', 'creative', 'lovely-garden', 'dreamy'].map((r) => (
        <Button key={r} size="sm" variant="secondary" className="capitalize" disabled={!!sent} onClick={() => friends.reactHouse(owner.id, r).then(() => setSent(r)).catch(() => setSent('error'))}>
          {r.replace('-', ' ')}
        </Button>
      ))}
      {sent && <span className="font-bold text-muted">{sent === 'error' ? 'Couldn’t send.' : 'Sent!'}</span>}
    </div>
  );
}
