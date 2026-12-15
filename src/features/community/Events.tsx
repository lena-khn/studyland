/**
 * Community events: study marathons, focus sprints, reading hours and garden festivals.
 * Progress is the server's sum of participants' verified focus minutes in the event window.
 */
import { useCallback, useEffect, useState } from 'react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { BookOpen, CalendarPlus, Check, Flower2, Footprints, Plus, Timer, X, type LucideIcon } from 'lucide-react';
import { events, type CommunityEvent, type EventKind } from '@/services/community';
import { useAuth } from '@/stores/auth';
import { Button, Input, Modal, ProgressBar, Select, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import { EmptyArt } from './art';
import { Notice, Panel } from './bits';

export const EVENT_KINDS: Record<EventKind, { label: string; tint: string; glyph: LucideIcon }> = {
  'study-marathon': { label: 'Study marathon', tint: 'bg-mint', glyph: Footprints },
  'focus-sprint': { label: 'Focus sprint', tint: 'bg-card2', glyph: Timer },
  'reading-hour': { label: 'Reading hour', tint: 'bg-card2', glyph: BookOpen },
  'garden-festival': { label: 'Garden festival', tint: 'bg-card2', glyph: Flower2 },
};

export function useEvents(clubId?: string | null) {
  const [list, setList] = useState<CommunityEvent[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    events
      .list(clubId)
      .then((l) => {
        setList(l);
        setErr(null);
      })
      .catch((e) => setErr((e as Error).message));
  }, [clubId]);
  useEffect(() => {
    load();
    const id = window.setInterval(load, 60_000);
    return () => window.clearInterval(id);
  }, [load]);
  return { list, err, load };
}

export function EventRow({ e, onChange }: { e: CommunityEvent; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const k = EVENT_KINDS[e.kind];
  const now = Date.now();
  const when = e.live ? `ends ${formatDistanceToNowStrict(new Date(e.ends_at), { addSuffix: true })}` : new Date(e.starts_at).getTime() > now ? `${format(new Date(e.starts_at), 'EEE d MMM · HH:mm')}` : 'finished';
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      setErr(null);
      onChange();
    } catch (er) {
      setErr((er as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className={cn('flex flex-col gap-2 rounded-tile p-3', e.live ? 'bg-[color-mix(in_srgb,var(--sl-mint)_45%,var(--sl-card))] ring-1 ring-[var(--sl-green)]' : 'bg-bg2')}>
      <div className="flex items-start gap-2.5">
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-tile text-accent-ink', k.tint)} aria-hidden>
          <k.glyph size={18} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lead font-semibold leading-tight">{e.title}</p>
          <p className="text-xs font-bold text-muted">
            {e.live && <span className="mr-1 rounded-full bg-accent px-1.5 py-px text-[10px] text-white">LIVE</span>}
            {k.label}
            {e.club_name ? ` · ${e.club_name}` : ''} · {when}
          </p>
        </div>
        {e.ends_at > new Date().toISOString() && (
          <Button size="sm" variant={e.joined ? 'leaf' : 'secondary'} disabled={busy} onClick={() => run(() => events.join(e.id, !e.joined))} aria-pressed={e.joined}>
            {e.joined ? (
              <>
                <Check size={14} /> Joined
              </>
            ) : (
              'Join'
            )}
          </Button>
        )}
      </div>
      {e.description && <p className="text-sm text-muted">{e.description}</p>}
      {e.goal_minutes > 0 && <ProgressBar value={Math.min(1, e.minutes / e.goal_minutes)} tone="sage" label={`${e.minutes} of ${e.goal_minutes} minutes`} />}
      <p className="flex flex-wrap gap-x-3 text-xs font-bold text-muted">
        <span>{e.participants} joined</span>
        <span>
          {e.minutes} min together{e.goal_minutes ? ` / ${e.goal_minutes}` : ''}
        </span>
        {e.joined && <span className="text-leaf">You: {e.my_minutes} min</span>}
        {e.can_manage && (
          <button className="ml-auto text-danger" disabled={busy} onClick={() => run(() => events.cancel(e.id))}>
            <X size={12} className="inline" /> Cancel event
          </button>
        )}
      </p>
      {err && <p className="text-xs font-bold text-danger">{err}</p>}
    </li>
  );
}

export function EventsCard({ clubId, canCreate, title = 'Happening soon', compact }: { clubId?: string | null; canCreate?: boolean; title?: string; compact?: boolean }) {
  const { list, err, load } = useEvents(clubId);
  const role = useAuth((s) => s.role);
  const [creating, setCreating] = useState(false);
  const mayCreate = canCreate ?? (!clubId && (role === 'moderator' || role === 'admin'));
  const shown = compact ? (list ?? []).slice(0, 3) : (list ?? []);
  return (
    <Panel
      title={title}
      action={
        mayCreate ? (
          <Button size="sm" variant="soft" onClick={() => setCreating(true)} aria-label="New event">
            <Plus size={14} /> Event
          </Button>
        ) : undefined
      }
    >
      {err && <Notice tone="danger">{err}</Notice>}
      {list === null ? (
        <p className="text-sm text-muted">Loading events…</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-1 py-2 text-center">
          <EmptyArt kind="noticeboard" size={96} />
          <p className="text-sm font-bold text-muted">No events yet</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((e) => (
            <EventRow key={e.id} e={e} onChange={load} />
          ))}
        </ul>
      )}
      {mayCreate && <NewEventDialog open={creating} onClose={() => setCreating(false)} clubId={clubId ?? null} onCreated={load} />}
    </Panel>
  );
}

function NewEventDialog({ open, onClose, clubId, onCreated }: { open: boolean; onClose: () => void; clubId: string | null; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<EventKind>('study-marathon');
  const [desc, setDesc] = useState('');
  const [start, setStart] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    d.setMinutes(0, 0, 0);
    return format(d, "yyyy-MM-dd'T'HH:mm");
  });
  const [hours, setHours] = useState(2);
  const [goal, setGoal] = useState(300);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={clubId ? 'New club event' : 'New community event'}>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const starts = new Date(start);
            await events.create({ title, description: desc, kind, starts, ends: new Date(starts.getTime() + hours * 3600_000), goal, clubId });
            onCreated();
            onClose();
            setTitle('');
            setDesc('');
          } catch (er) {
            setErr((er as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-bold">
          Title
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required minLength={3} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm font-bold">
            Kind
            <Select value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
              {Object.entries(EVENT_KINDS).map(([id, k]) => (
                <option key={id} value={id}>
                  {k.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Starts
            <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Lasts (hours)
            <Select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
              {[1, 2, 3, 6, 12, 24, 48, 72, 168].map((h) => (
                <option key={h} value={h}>
                  {h < 24 ? `${h} h` : `${h / 24} day${h > 24 ? 's' : ''}`}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Group goal (minutes)
            <Input type="number" min={0} max={100000} step={30} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Description
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={400} />
        </label>
        {err && <Notice tone="danger">{err}</Notice>}
        <Button type="submit" disabled={busy || title.trim().length < 3}>
          <CalendarPlus size={16} /> Create event
        </Button>
      </form>
    </Modal>
  );
}
