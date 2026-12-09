/**
 * Keeps the Plus mirror in step with the server: on sign-in / sign-out, when
 * the tab comes back, and every 15 minutes (so an expiry shows without a
 * reload). Mounts the single paywall, and shows a quiet note for a Plus thing
 * someone picked during focus, once the session is over.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/stores/auth';
import { usePlus } from '@/stores/plus';
import { useTimer } from '@/stores/timer';
// the invitation (with its room art) downloads only when it is first opened
const Paywall = lazy(() => import('./Paywall').then((m) => ({ default: m.Paywall })));

export function PlusSync() {
  const user = useAuth((s) => s.user?.id);
  const refresh = usePlus((s) => s.refresh);
  const running = useTimer((s) => !!s.active?.running);
  useEffect(() => {
    refresh();
    const vis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', vis);
    const t = window.setInterval(refresh, 15 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      window.clearInterval(t);
    };
  }, [user, refresh]);
  // a choice deferred during focus is offered again only when the person returns to it;
  // we just forget it once focus ends so it never pops up on its own
  useEffect(() => {
    if (!running) usePlus.setState({ deferred: null });
  }, [running]);
  const open = usePlus((s) => !!s.paywall);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (open) setSeen(true);
  }, [open]);
  return seen ? (
    <Suspense fallback={null}>
      <Paywall />
    </Suspense>
  ) : null;
}
