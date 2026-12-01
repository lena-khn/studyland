import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ShieldCheck } from 'lucide-react';
import { NavIcon } from '@/components/illustrations';
import { CloudGate } from '@/features/social/CloudGate';
import { moderation } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { Button, Card, EmptyState, Input, PageHeader, Pill, SectionTitle, Spinner } from '@/components/ui';

export default function ModerationPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader mascot={{ who: 'panda', prop: 'shield' }}
        art={<ShieldCheck size={36} className="text-leaf" />}
        title="Moderation"
        subtitle="Human review of reports — thank you for keeping the town kind."
      />
      <CloudGate feature="Moderation tools">
        <Inner />
      </CloudGate>
    </div>
  );
}

function Inner() {
  const role = useAuth((s) => s.role);
  const [queue, setQueue] = useState<Awaited<ReturnType<typeof moderation.queue>> | null>(null);
  const [log, setLog] = useState<Awaited<ReturnType<typeof moderation.log>>>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const load = () => {
    moderation.queue().then(setQueue).catch((e) => setErr(e.message));
    moderation.log().then(setLog).catch(() => undefined);
  };
  useEffect(() => {
    if (role !== 'member') load();
  }, [role]);
  if (role === 'member') return <EmptyState title="Moderators only" body="This page is available to StudyLand moderators. Thank you for keeping the town kind by reporting anything that worries you." />;
  if (err) return <EmptyState title="Couldn’t load the queue" body={err} />;
  if (!queue)
    return (
      <Card className="py-10">
        <Spinner label="Loading reports" />
      </Card>
    );
  const act = async (id: string, action: Parameters<typeof moderation.act>[1], target: string | null) => {
    try {
      await moderation.act(id, action, target, notes[id] ?? '');
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <>
      <Card>
        <SectionTitle icon={<NavIcon name="bell" size={30} />}>Open reports ({queue.length})</SectionTitle>
        {queue.length === 0 ? (
          <p className="rounded-2xl bg-bg2 px-4 py-4 text-center font-bold text-muted">Inbox zero. The town is peaceful.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {queue.map((r) => (
              <li key={r.report_id} className="rounded-[1.4rem] bg-card2 p-4 ring-1 ring-line/70">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={r.reasons.join(", ") === 'underage_safety' ? 'danger' : 'pink'}>{r.reasons.join(", ").replace('_', ' ')}</Pill>
                  <Pill>{r.target_type}</Pill>
                  <span className="text-xs text-muted">{formatDistanceToNow(new Date(r.first_at), { addSuffix: true })}</span>
                </div>
                {r.details && <p className="mt-2 rounded-xl bg-white px-3 py-2 text-sm shadow-soft">{r.details}</p>}
                <p className="mt-1 break-all text-xs text-muted">Target: {r.target_id}</p>
                <Input className="mt-3 bg-card py-2" placeholder="Moderator note (internal)" aria-label="Moderator note" value={notes[r.report_id] ?? ''} onChange={(e) => setNotes({ ...notes, [r.report_id]: e.target.value })} />
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.target_type === 'post' && (
                    <Button size="sm" variant="danger" onClick={() => act(r.report_id, 'hide_post', r.target_id)}>
                      Hide post
                    </Button>
                  )}
                  {r.target_user && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => act(r.report_id, 'warn_user', r.target_user)}>
                        Warn user
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => act(r.report_id, 'suspend_user', r.target_user)}>
                        Suspend from community
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => act(r.report_id, 'dismiss', null)}>
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <SectionTitle icon={<NavIcon name="planner" size={30} />}>Recent actions</SectionTitle>
        {log.length === 0 ? (
          <p className="rounded-2xl bg-bg2 px-4 py-3 text-sm text-muted">No actions yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {log.map((a) => (
              <li key={a.id} className="flex justify-between gap-2 rounded-2xl bg-bg2 px-3 py-2">
                <span className="font-bold">{a.action.replace('_', ' ')}</span>
                <span className="truncate text-muted">{a.note}</span>
                <span className="shrink-0 text-xs text-muted">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
