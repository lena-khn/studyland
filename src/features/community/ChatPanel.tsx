/**
 * A realtime conversation: private messages, room chat or club chat (same server table and
 * rules). Newest-last list with "earlier messages" paging, optimistic sending with an
 * idempotent client id, live inserts through Realtime, and a catch-up fetch after any
 * reconnect so nothing is missed.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { Flag, Send, Trash2, WifiOff } from 'lucide-react';
import { messages, MESSAGE_PAGE, type Message } from '@/services/community';
import { useAuth } from '@/stores/auth';
import { Button, Input, Spinner } from '@/components/ui';
import { checkCommunityText, cleanText, issueMessage } from '@/lib/sanitize';
import { cn } from '@/lib/utils';
import { mergeMessages, requestId } from './rules';
import { ReportDialog, type ReportTargetWithLabel } from './ReportDialog';

export interface ChatPeople {
  [userId: string]: { name: string };
}

export function ChatPanel({
  conversationId,
  people,
  canSend = true,
  disabledHint,
  placeholder = 'Write something kind',
  className,
  compact,
  onActivity,
  emptyHint = 'No messages yet. Say hello!',
}: {
  conversationId: string;
  people: ChatPeople;
  canSend?: boolean;
  disabledHint?: string;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  onActivity?: () => void;
  emptyHint?: string;
}) {
  const me = useAuth((s) => s.user!.id);
  const [list, setList] = useState<Message[] | null>(null);
  const [more, setMore] = useState(true);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [live, setLive] = useState<'connecting' | 'live' | 'lost'>('connecting');
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const listRef = useRef<Message[]>([]);
  listRef.current = list ?? [];

  // Callers usually pass an inline `onActivity`; keep it in a ref so a new function on every
  // parent render never restarts the conversation (that reset the list, dropped the live
  // channel and showed "Reconnecting…" in a loop).
  const activity = useRef(onActivity);
  activity.current = onActivity;
  const markRead = useCallback(
    () =>
      void messages
        .markRead(conversationId)
        .then(() => activity.current?.())
        .catch(() => undefined),
    [conversationId],
  );
  const [attempt, setAttempt] = useState(0);
  const [loadErr, setLoadErr] = useState(false);

  // first page + realtime (once per conversation, or when retrying)
  useEffect(() => {
    let dead = false;
    setList(null);
    setMore(true);
    setLoadErr(false);
    setLive('connecting');
    messages
      .page(conversationId)
      .then((rows) => {
        if (dead) return;
        setList(rows.reverse());
        setMore(rows.length >= MESSAGE_PAGE);
        markRead();
      })
      .catch((e) => {
        if (dead) return;
        setLoadErr(true);
        setErr((e as Error).message);
      });
    let wasLost = false;
    const off = messages.subscribe(
      conversationId,
      (m) => {
        if (dead) return;
        setList((l) => mergeMessages(l ?? [], [m]));
        if (m.sender !== me) markRead();
      },
      (s) => {
        // a channel we already closed reports CLOSED: that is not a lost connection
        if (dead) return;
        setLive(s);
        if (s === 'lost') wasLost = true;
        // back online: fetch anything that arrived while we were away
        if (s === 'live' && wasLost) {
          wasLost = false;
          const last = listRef.current.filter((x) => !x.id.startsWith('tmp:')).at(-1);
          if (last) void messages.since(conversationId, last.created_at).then((rows) => setList((l) => mergeMessages(l ?? [], rows)));
        }
      },
    );
    return () => {
      dead = true;
      off();
    };
  }, [conversationId, me, markRead, attempt]);

  // keep pinned to the bottom unless the reader scrolled up
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [list]);

  const loadEarlier = async () => {
    const first = listRef.current.find((m) => !m.id.startsWith('tmp:'));
    if (!first) return;
    const el = scroller.current;
    const h = el?.scrollHeight ?? 0;
    const rows = await messages.page(conversationId, first.created_at).catch(() => []);
    setMore(rows.length >= MESSAGE_PAGE);
    stick.current = false;
    setList((l) => mergeMessages(l ?? [], rows));
    requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - h));
  };

  const send = async (text: string, clientId: string) => {
    const tmp: Message = { id: `tmp:${clientId}`, conversation_id: conversationId, sender: me, client_id: clientId, body: text, hidden: false, deleted: false, created_at: new Date().toISOString() };
    stick.current = true;
    setList((l) => mergeMessages(l ?? [], [tmp]));
    try {
      const m = await messages.send(conversationId, text, clientId);
      setList((l) => mergeMessages(l ?? [], [m]));
      setErr(null);
    } catch (e) {
      setList((l) => (l ?? []).filter((x) => x.id !== tmp.id));
      setBody(text);
      setErr((e as Error).message);
    }
  };

  const submit = () => {
    const text = cleanText(body, 500);
    const issue = checkCommunityText(text, 500);
    if (issue) return setErr(issueMessage[issue]);
    setBody('');
    void send(text, requestId());
  };

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {live === 'lost' && (
        <p className="mb-2 flex items-center gap-2 rounded-control bg-card2 px-3 py-1.5 text-xs ring-1 ring-line" role="status">
          <WifiOff size={14} /> Reconnecting… messages will catch up.
        </p>
      )}
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className={cn('flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1', compact ? 'max-h-72' : 'max-h-[55vh]')}
        aria-live="polite"
      >
        {list === null && loadErr ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <p className="text-sm text-muted">The conversation didn’t open.</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setErr(null);
                setAttempt((a) => a + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : list === null ? (
          <div className="py-6">
            <Spinner label="Opening the conversation" />
          </div>
        ) : (
          <>
            {more && list.length >= MESSAGE_PAGE && (
              <button onClick={loadEarlier} className="mx-auto mb-1 rounded-full bg-ink/[0.05] px-3 py-1 text-xs font-extrabold text-muted hover:bg-ink/[0.09]">
                Earlier messages
              </button>
            )}
            {list.length === 0 && <p className="m-auto py-6 text-center text-sm text-muted">{emptyHint}</p>}
            {list.map((m, i) => {
              const mine = m.sender === me;
              const prev = list[i - 1];
              const showName = !mine && (!prev || prev.sender !== m.sender);
              const pending = m.id.startsWith('tmp:');
              return (
                <div key={m.id} className={cn('group flex max-w-[85%] flex-col', mine ? 'items-end self-end' : 'items-start self-start')}>
                  {showName && <span className="px-2 text-[11px] font-extrabold text-muted">{people[m.sender]?.name ?? 'Member'}</span>}
                  <div className="flex items-center gap-1">
                    {mine && !pending && !m.deleted && (
                      <button className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100" aria-label="Delete message" onClick={() => void messages.remove(m.id).catch(() => undefined)}>
                        <Trash2 size={13} className="text-muted" />
                      </button>
                    )}
                    <p
                      className={cn(
                        'anim-rise whitespace-pre-wrap break-words rounded-control px-3 py-1.5 text-small leading-snug',
                        mine ? 'rounded-br-md bg-mint' : 'rounded-bl-md bg-card2 shadow-soft',
                        pending && 'opacity-60',
                        (m.deleted || m.hidden) && 'italic text-muted',
                      )}
                      title={formatDistanceToNowStrict(new Date(m.created_at), { addSuffix: true })}
                    >
                      {m.deleted ? 'Message deleted' : m.hidden ? 'Hidden by a moderator' : m.body}
                    </p>
                    {!mine && !m.deleted && (
                      <button className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100" aria-label="Report message" onClick={() => setRep({ type: 'message', id: m.id, label: 'message' })}>
                        <Flag size={13} className="text-muted" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
      {canSend ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} placeholder={placeholder} aria-label="Message" className="min-w-0 flex-1 py-2" />
          <Button type="submit" size="icon" disabled={!body.trim()} aria-label="Send">
            <Send size={16} />
          </Button>
        </form>
      ) : (
        <p className="mt-2 rounded-xl bg-ink/[0.04] px-3 py-2 text-center text-xs font-bold text-muted">{disabledHint ?? 'Messages are off here.'}</p>
      )}
      {err && (
        <p className="mt-1.5 text-xs font-bold text-danger" role="alert">
          {err}
        </p>
      )}
      <ReportDialog target={rep} onClose={() => setRep(null)} />
    </div>
  );
}
