/** Private messages between friends: conversation list + live thread. */
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import { ArrowLeft, Ban, Flag, PenSquare, VolumeX } from 'lucide-react';
import { messages, type ConversationSummary } from '@/services/community';
import { friends, type FriendEntry } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { ChatPanel } from '@/features/community/ChatPanel';
import { useCommunityBadges } from '@/features/community/CommunityLive';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { EmptyArt } from '@/features/community/art';
import { CommunityEmpty } from '@/features/community/Empty';
import { AvatarWithStatus, Notice, UserLink } from '@/features/community/bits';
import { Button, Confirm, EmptyState, Modal, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';

export default function MessagesTab() {
  const { id } = useParams();
  const me = useAuth((s) => s.user!.id);
  const nav = useNavigate();
  const refreshBadge = useCommunityBadges((s) => s.refresh);
  const [list, setList] = useState<ConversationSummary[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const load = useCallback(() => {
    messages
      .conversations()
      .then((l) => {
        setList(l);
        setErr(null);
      })
      .catch((e) => setErr((e as Error).message));
  }, []);
  useEffect(() => {
    load();
    const id2 = window.setInterval(load, 45_000);
    return () => window.clearInterval(id2);
  }, [load]);
  // the badge store refreshes on every incoming message; follow it to keep the list fresh
  const unread = useCommunityBadges((s) => s.unreadMessages);
  useEffect(() => {
    load();
  }, [unread, load]);

  const current = list?.find((c) => c.id === id) ?? null;

  return (
    <div className="grid min-h-[60vh] gap-4 md:grid-cols-[300px_1fr]">
      <section className={cn('sl-surface flex flex-col gap-2 p-3', id && 'hidden md:flex')} aria-label="Conversations">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-lg">Messages</h2>
          <Button size="sm" variant="soft" onClick={() => setPicking(true)} aria-label="New message">
            <PenSquare size={15} />
          </Button>
        </div>
        {err && <Notice tone="danger">{err}</Notice>}
        {list === null ? (
          <Spinner label="Opening your mailbox" />
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center py-4 text-center">
            <EmptyArt kind="mailbox" size={110} />
            <p className="text-sm font-bold text-muted">No messages yet</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/app/community/messages/${c.id}`}
                  className={cn('flex items-center gap-2.5 rounded-control p-2 transition', c.id === id ? 'bg-mint' : 'hover:bg-ink/[0.04]', c.muted && 'opacity-60')}
                >
                  <AvatarWithStatus cfg={c.other_avatar} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 font-extrabold">
                      <span className="truncate">{c.other_name}</span>
                      {c.muted && <VolumeX size={12} className="shrink-0 text-muted" />}
                    </span>
                    <span className={cn('block truncate text-xs', c.unread ? 'font-extrabold text-ink' : 'text-muted')}>
                      {c.last_sender === me ? 'You: ' : ''}
                      {c.last_body ?? 'Say hello'}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-bold text-muted">{formatDistanceToNowStrict(new Date(c.last_at))}</span>
                    {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#e5577f] px-1 text-[10px] font-black text-white">{c.unread}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-auto px-1 text-[11px] text-muted">Private messages are only between friends. Never share contact details.</p>
      </section>
      <section className={cn('sl-surface flex min-h-[60vh] flex-col p-3', !id && 'hidden md:flex')}>
        {!id ? (
          <CommunityEmpty kind="messages" title="Pick a conversation" body="Or start a new one with a friend." action={<Button size="sm" onClick={() => setPicking(true)}>New message</Button>} />
        ) : list === null ? (
          <Spinner label="Opening" />
        ) : !current ? (
          <EmptyState art={<EmptyArt kind="mailbox" />} title="Conversation unavailable" action={<Button variant="secondary" onClick={() => nav('/app/community/messages')}>Back</Button>} />
        ) : (
          <Thread key={current.id} c={current} onChanged={() => {
            load();
            refreshBadge();
          }} />
        )}
      </section>
      <NewMessage open={picking} onClose={() => setPicking(false)} />
    </div>
  );
}

function Thread({ c, onChanged }: { c: ConversationSummary; onChanged: () => void }) {
  const nav = useNavigate();
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const [block, setBlock] = useState(false);
  return (
    <>
      <header className="mb-2 flex items-center gap-2 border-b border-line pb-2">
        <Button size="icon" variant="ghost" className="md:hidden" onClick={() => nav('/app/community/messages')} aria-label="Back">
          <ArrowLeft size={18} />
        </Button>
        <AvatarWithStatus cfg={c.other_avatar} size={38} />
        <UserLink id={c.other_id} name={c.other_name} className="flex-1 truncate font-display text-lg" />
        <Button size="sm" variant="ghost" onClick={() => friends.mute(c.other_id, !c.muted).then(onChanged)} aria-label={c.muted ? 'Unmute' : 'Mute'} aria-pressed={c.muted}>
          <VolumeX size={15} />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setRep({ type: 'user', id: c.other_id, label: c.other_name })} aria-label="Report">
          <Flag size={15} />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setBlock(true)} aria-label="Block">
          <Ban size={15} />
        </Button>
      </header>
      <ChatPanel
        conversationId={c.id}
        people={{ [c.other_id]: { name: c.other_name } }}
        canSend={c.can_send}
        disabledHint="You can’t message each other right now."
        onActivity={onChanged}
        className="flex-1"
      />
      <ReportDialog target={rep} onClose={() => setRep(null)} onBlock={() => setBlock(true)} />
      <Confirm
        open={block}
        onClose={() => setBlock(false)}
        onConfirm={() =>
          friends.block(c.other_id).then(() => {
            onChanged();
            nav('/app/community/messages');
          })
        }
        title={`Block ${c.other_name}?`}
        body="They can’t message you, find you or see your house. They aren’t told."
        confirmLabel="Block"
        danger
      />
    </>
  );
}

function NewMessage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (open) friends.list().then(setList).catch((e) => setErr(e.message));
  }, [open]);
  const ok = list?.filter((f) => f.can_message) ?? [];
  return (
    <Modal open={open} onClose={onClose} title="New message">
      {err && <Notice tone="danger">{err}</Notice>}
      {list === null ? (
        <Spinner label="Loading friends" />
      ) : ok.length === 0 ? (
        <EmptyState art={<EmptyArt kind="friends" />} title="No one to message yet" body="You can message friends who allow messages." action={<Link to="/app/community/friends"><Button variant="secondary" onClick={onClose}>Find friends</Button></Link>} />
      ) : (
        <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
          {ok.map((f) => (
            <li key={f.id}>
              <button
                className="flex w-full items-center gap-2.5 rounded-control p-2 text-left hover:bg-mint/60"
                onClick={async () => {
                  try {
                    const c = await messages.openDirect(f.id);
                    onClose();
                    nav(`/app/community/messages/${c}`);
                  } catch (e) {
                    setErr((e as Error).message);
                  }
                }}
              >
                <AvatarWithStatus cfg={f.avatar} status={f.status} size={38} />
                <span className="font-extrabold">{f.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
